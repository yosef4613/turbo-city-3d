// הנמל — הפעלה מלאה (מכונה 82, r5-port). נקרא מ-traffic/transit.js. מחבר את פנקס המכולות (sim.js) לאוניות (PORT.fleet,
// PORT.ship), לעגורני הרציף (city/landmarks.js מצייר, לפי PORT.cranes[k].st), לרכבת המשא (traffic/train.js), ולמשאיות הכביש (road.js).
// רחוק מהשחקן — חישוב בלבד, בצעדים של 4, בלי ציור. המסמך: docs/v2/r5-port.md
import { PORT } from '../../shared/portstate.js';
import { heightAt } from '../../shared/terrain.js';
import { createPortSim, TRAILER_MID, TRAILER_Y } from './sim.js';
import { createRoad } from './road.js';
import { createView } from './view.js';
import { createShift } from './shift.js';
import { createFerry } from './ferry.js';
import { createLife } from './life.js';
import { createImports } from './imports.js';
import { CENTER, CROSS, RAIL_H, BOX_H } from './plan.js';

export function createPort(E, group, freight) {
  const { ctx } = E;
  const rng = ctx.rng('port');
  const groundAt = (x, z) => heightAt(x, z);
  // הגובה שעליו נוסעים בעיר: כביש, מדרכה או סיפון של גשר
  const roadAt = (x, z) => { const h = heightAt(x, z), C = ctx.api('city'), r = C && C.heightOnRoad ? C.heightOnRoad(x, z) : null; return typeof r === 'number' && r > h - 0.5 ? r : h; };
  const T0 = freight ? freight.terms[0] : null, T1 = freight ? freight.terms[1] : null;
  const rail = freight ? { x: T0.x, z: T0.z, y: T0.y, h: RAIL_H, air: { x: T1.x, y: T1.y, z: T1.z }, airCrane: null, groundAt, wagonMatrix: freight.wagonMatrix, wagonPos: freight.wagonPos } : { h: RAIL_H, y: 0, air: { x: 1e9, y: 0, z: 1e9 }, groundAt, wagonMatrix: () => false };
  const pl = { x: 0, z: 0, half: 0 };
  let plOk = false, focus = { x: 0, z: 0 };
  const crossClear = () => {
    if (plOk && Math.abs(pl.x - 1300) < 9 && Math.abs(pl.z - CROSS.z) < 34) return false;
    const A = E.agents;
    for (let i = 0; i < A.length; i++) { const a = A[i]; if (Math.abs(a.x - 1300) < 9) { const dz = a.z - CROSS.z, to = -Math.cos(a.h) * a.v * dz < 0; if (Math.abs(dz) < 9 || (to && Math.abs(dz) < 14 + a.v * 4)) return false; } }
    return true;
  };
  const events = [];
  const sim = createPortSim({ rng, groundAt, rail: freight ? rail : null, crossClear, playerAt: () => (plOk ? pl : null) });
  const road = createRoad(E, sim, { groundAt, roadAt, playerAt: () => (plOk ? pl : null), log: (t, what) => { events.push([Math.round(sim.S.t), t.id, what]); if (events.length > 40) events.shift(); if (what === 'delivered') PORT.delivered = (PORT.delivered || 0) + 1; } });
  const view = createView({ ctx, group, sim, road, far: E.far, rail });
  PORT.trucks = true;
  const shift = PORT.shift = createShift({ ctx, sim, road, groundAt }); // משמרות השחקן (missions/jobs/port.js)
  const ferry = createFerry(E); // המעבורת לאי
  const life = createLife({ ctx, group, sim, road, groundAt, far: E.far }); // שערים, מלגזות, עובדים, חבלים וצליל
  const imports = createImports({ ctx, sim, road, roadAt, crossClear }); // מגרש היבוא (r9-import)
  view.extra.push(shift, ferry.extra, road.drops, life.extra, imports.extra);

  // ---------- הרכבת: הקרונות הם מחזיקים בפנקס; בשדה התעופה עגורן שני פורק ----------
  const W = sim.S.wagons;
  let air = null;
  const pileAir = [];
  if (freight) {
    const st = { at: false, y: 0, want: 0, ready: (i) => freight.aligned(i) };
    sim.setTrain(st);
    air = rail.airCrane = { x: T1.x, y: T1.y + 9.2, z: T1.z, vx: 0, vy: 0, lat: 9.7, w: 0, ph: 0, i: -1, cargo: null };
    freight.setControl({
      // נהיגה בקטר (m49): העגורן באמצע הרמה — לא זזים. fill — כל הקרונות טעונים
      busy: (isPort) => (isPort ? !!(sim.rail && sim.rail.cargo) && sim.wagonPending.size > 0 && freight.aligned(st.want) : !!air && air.ph >= 2 && air.ph <= 3),
      fill(n) { for (let i = 0; i < W.length; i++) { if (i < n && !W[i]) { const u = sim.makeUnit('40'); W[i] = u; u.busy = true; sim.stage(u, 'train'); } else if (i >= n && W[i]) W[i] = kill(W[i]); } },
      loaded: () => W.reduce((n, u) => n + (u ? 1 : 0), 0),
      // בכל צעד בתחנה: מחזיר את הקרון שצריך להיות מתחת לעגורן, או -1 כשאפשר לצאת
      station(isPort, dwell) {
        st.at = isPort; st.y = T0.y + 1.33;
        if (isPort) {
          const next = W.findIndex((u) => !u);
          if (next < 0 && !sim.rail.job) return -1;
          if (dwell > 240 && W.some(Boolean) && !sim.wagonPending.size) return -1; // לא מחכים לנצח
          return sim.wagonPending.size ? st.want : Math.max(0, next);
        }
        for (let i = 0; i < W.length; i++) if (W[i] && !W[i].fixed) return i;
        return air.cargo || air.ph ? Math.max(0, air.i) : -1;
      },
    });
    for (let i = 0; i < W.length; i++) { const u = sim.makeUnit('40'); W[i] = u; u.busy = true; sim.stage(u, 'train'); }
    W[2] = kill(W[2]); W[3] = kill(W[3]); // מתחילה בנמל, חצי טעונה — העגורן ממשיך
  }
  function kill(u) { sim.kill(u); return null; }
  function airStep(dt) {
    const c = air, go = (k, to, v) => { const d = to - c[k], s = v * dt; if (Math.abs(d) <= s) { c[k] = to; return true; } c[k] += Math.sign(d) * s; return false; };
    const top = T1.y + 9.2, deck = T1.y + 1.33 + BOX_H;
    const at = freight.at() === T1.id;
    const tier = pileAir.length, gy = groundAt(T1.x, T1.z + c.side * 9.7) + 0.05;
    if (c.ph === 0) { go('y', top, 2.2); if (at) { const i = W.findIndex(Boolean); if (i >= 0) { c.i = i; c.ph = 1; } } } else if (c.ph === 1) { if (go('lat', 0, 2) && freight.aligned(c.i)) c.ph = 2; } else if (c.ph === 2) { if (go('y', deck, 2.4)) { c.w += dt; if (c.w > 1) { c.w = 0; c.cargo = W[c.i]; W[c.i] = null; if (c.cargo) { c.cargo.wagon = 0; sim.stage(c.cargo, 'rail'); } c.ph = 3; } } } else if (c.ph === 3) { if (go('y', top, 2.4)) c.ph = 4; } else if (c.ph === 4) { if (go('lat', tier % 2 ? 12.6 : 9.7, 2)) c.ph = 5; } else if (c.ph === 5) {
      const y = gy + Math.floor(tier / 2) * 2.62;
      if (go('y', y + BOX_H, 2.4)) { c.w += dt; if (c.w > 1) { c.w = 0; const u = c.cargo; c.cargo = null; if (u) { u.x = T1.x; u.z = T1.z + c.side * c.lat; u.y = y; u.h = Math.PI / 2; sim.stage(u, 'airport'); pileAir.push(u); } c.ph = 0; } }
    }
    c.x = T1.x; c.z = T1.z + c.side * c.lat;
    if (c.cargo) { const u = c.cargo; u.x = c.x; u.z = c.z; u.y = c.y - BOX_H; u.h = Math.PI / 2; }
    // המכולות שנפרקו נכנסות למחסן המטען כשאיש לא מסתכל
    if (pileAir.length && c.ph === 0 && (pileAir.length > 5 || !at) && ((focus.x - T1.x) ** 2 + (focus.z - T1.z) ** 2 > 260 * 260 || !E.visible(T1.x, T1.z))) while (pileAir.length > (at ? 0 : 1)) sim.kill(pileAir.shift());
  }
  if (air) air.side = T1.side;

  // ---------- עגורני הרציף ----------
  let stsN = 0;
  function bindSts() { // landmarks.js רושם את המיקומים בבניית העיר
    const P = PORT.cranes;
    while (stsN < P.length && P[stsN]) { P[stsN].st = sim.addSts({ k: stsN, z: P[stsN].z, y0: P[stsN].y0 }); stsN++; }
  }
  let acc = 0, near = true, skip = 0, ferT = 0, ferN = 0;

  // ---------- צעד גס עם החלקה (r8-light) ----------
  // כשאף גורר ומנוף לא עד SMOOTH_R מ' מהשחקן: צעד אחד של 6 צעדים (10 בשנייה) מחושב מראש, ובצעדים שאחריו כל מה שזז מוזז בקו ישר מהמקום
  // הקודם אל החדש. בסוף כל 6 המקום המוצג הוא בדיוק המחושב, ורק שם עוברים בין שני הקצבים — לכן אין קפיצה. אותה עבודה באותו זמן.
  const SMOOTH_R = 60, SMOOTH_N = 6, MOVE = [], FIELDS = 5; // MOVE: { o, p0, p1 } לכל גורר ומנוף
  let sub = 0, subN = 0; // sub — כמה צעדים עברו מתוך subN; 0 — מחשבים עכשיו
  const isTr = (o) => o.R !== undefined && o.th !== undefined;
  const read = (o, b) => { b[0] = o.x; b[1] = o.z; if (isTr(o)) { b[2] = o.h; b[3] = o.th; b[4] = o.gy; } else { b[2] = o.y; b[3] = o.a === undefined ? 0 : o.a; b[4] = o.b === undefined ? 0 : o.b; } };
  const _w = new Float64Array(FIELDS);
  function write(o, b) {
    o.x = b[0]; o.z = b[1]; const u = o.cargo;
    if (isTr(o)) {
      o.h = b[2]; o.th = b[3]; o.gy = b[4];
      if (u) { const s = Math.sin(o.th), c = Math.cos(o.th); u.x = o.x - s * TRAILER_MID; u.z = o.z + c * TRAILER_MID; u.y = o.gy + TRAILER_Y; u.h = o.th; }
    } else {
      o.y = b[2]; if (o.a !== undefined) { o.a = b[3]; o.b = b[4]; }
      if (u) { u.x = o.x; u.z = o.z; u.y = o.y - BOX_H; }
    }
  }
  function collect() { MOVE.length = 0; for (const t of sim.S.tractors) MOVE.push(t); for (const c of sim.S.cranes) MOVE.push(c); if (air) MOVE.push(air); for (let i = 0; i < MOVE.length; i++) { const o = MOVE[i], q = o.sm || (o.sm = { p0: new Float64Array(FIELDS), p1: new Float64Array(FIELDS) }); read(o, q.p0); } }
  function show(k) { // k — 0..1 בין המקום הקודם לחדש
    for (let i = 0; i < MOVE.length; i++) {
      const o = MOVE[i], a = o.sm.p0, b = o.sm.p1;
      for (let j = 0; j < FIELDS; j++) { let d = b[j] - a[j]; if (j > 1 && j < 4 && isTr(o)) d = Math.atan2(Math.sin(d), Math.cos(d)); _w[j] = k === 1 ? b[j] : a[j] + d * k; }
      write(o, _w);
    }
  }
  function calm() {
    if (shift.drawing() || PORT.ferry) return false;
    const R = SMOOTH_R + 14, near2 = (o) => (o.x - focus.x) ** 2 + (o.z - focus.z) ** 2 < R * R; // 14 — הנגרר, ומה שנוסע בעשירית שנייה
    for (const t of sim.S.tractors) if (near2(t)) return false;
    for (const c of sim.S.cranes) if (c.manual || near2(c)) return false;
    return true;
  }
  const pp = {};
  function update(dt, f) {
    focus = f;
    plOk = false;
    const d = Math.hypot(f.x - CENTER.x, f.z - CENTER.z);
    if (d < 700) { const Pl = ctx.api('player'); const p = Pl && Pl.positionInto ? Pl.positionInto(pp) : Pl && Pl.position ? Pl.position() : null; if (p && Number.isFinite(p.x)) { pl.x = p.x; pl.z = p.z; pl.half = f.mode === 'drive' ? 2.2 : 0; plOk = true; } } else if (f.ok) { pl.x = f.x; pl.z = f.z; pl.half = 0; plOk = true; }
    if (stsN < 4) bindSts();
    PORT.docked = !!(PORT.ship ? PORT.ship.docked : PORT.docked);
    shift.step(dt);
    // המעבורת רחוקה: פעם ב-8 צעדים, עם הזמן שהצטבר
    ferT += dt; if (ferry.near() || ++ferN >= 8) { ferry.update(ferT, f); ferT = 0; ferN = 0; }
    life.step(dt, d, f, plOk ? pl : null); imports.step(dt, plOk ? pl : null);
    near = d < 850 || shift.drawing() > 0;
    road.step(dt, f, near);
    acc += dt;
    // רחוק: צעד אחד מכל 32, באורך 8 צעדים (רבע מהירות) — החצר עובדת לאט (אף אחד לא רואה), והמשאיות מקבלות מכולה מהערימה מיד (road.js)
    if (!near) { if (++skip < 32) return; skip = 0; acc = dt * 8; }
    // 700–850 מ': אותו קצב עבודה, אבל צעד אחד מכל ארבעה. מרחוק לא רואים, וזה חוסך זמן וזבל זיכרון
    else if (d > 700 && !shift.drawing() && ++skip % 4) return;
    if (sub) { // בין שני צעדים גסים: רק החלקה
      acc = 0; show(++sub >= subN ? 1 : sub / subN); if (sub >= subN) sub = 0;
      return;
    }
    let h = acc; acc = 0;
    const coarse = near && d <= 700 && calm();
    if (coarse) { h = dt * SMOOTH_N; collect(); }
    if (PORT.fleet) sim.shipLoads(PORT.fleet);
    sim.setShip(PORT.ship || null);
    sim.step(h);
    if (air) { for (let i = 0; i < W.length; i++) if (W[i]) W[i].wagon = i + 1; airStep(h); }
    PORT.lifts = sim.S.stats.sts;
    let mv = 0; for (const c of sim.sts) mv += c.job ? 1 : 0;
    PORT.craneMoves += mv;
    PORT.picked = sim.S.stats.sts;
    if (coarse) { for (let i = 0; i < MOVE.length; i++) read(MOVE[i], MOVE[i].sm.p1); sub = 1; subN = SMOOTH_N; show(1 / SMOOTH_N); }
  }
  const CAM = { t: 0 };
  function frame(cam, alpha, real, night) { CAM.t += 1; life.frame(cam, real || 1 / 60, night); view.frame(cam, alpha, real || 1 / 60); if (CAM.t % 30 === 1) view.night(night); }
  return {
    sim, road, ferry, life, imports, update, frame, view, rail, events, shift,
    yardCars() { const l = road.yardCars(); ferry.yardCars(l); return l; },
    haulAcc: road.acc, onDrop: road.onDrop,
    // הגוררים שחוצים את רחוב הרציף — מכשול לתנועה
    obstacles(add) { road.rigs.obstacles(add); if ((focus.x - 1300) ** 2 + (focus.z - 3033) ** 2 > 420 * 420) return; for (const t of sim.S.tractors) if (t.z > 3020 && t.x > 1284 && t.x < 1324) { const m = 6; add(t, t.x - Math.sin(t.th) * m, t.z + Math.cos(t.th) * m, t.th, t.v, 16, 2.6); } },
    // קיר לשחקן ברגל (כמו קרונות הרכבת)
    near(x, z, r, out) {
      if (road.rigs.list.length) { const P = ctx.api('player'); road.rigs.near(x, z, r, out, P && P.vehicle ? P.vehicle() : null); }
      if ((x - CENTER.x) ** 2 + (z - CENTER.z) ** 2 > 420 * 420) return;
      life.near(x, z, r, out); imports.near(x, z, r, out);
      for (const t of sim.S.tractors) { const mx = t.x - Math.sin(t.th) * 5, mz = t.z + Math.cos(t.th) * 5; if ((mx - x) ** 2 + (mz - z) ** 2 < (r + 9) ** 2) out.push({ x: mx, y: t.gy, z: mz, heading: t.th, len: 15.5, w: 2.6, h: 3.4, side: t.v > 0.5, v: t.v }); }
    },
    find: sim.find,
    snapshot: () => ({ t: Math.round(sim.S.t), stats: { ...sim.S.stats }, stack: sim.count(), buf: sim.S.buf.length, wagons: W.map((u) => (u ? u.boxes[0].num : null)), tractors: sim.S.tractors.map((t) => [Math.round(t.x), Math.round(t.z), t.cargo ? 1 : 0, Math.round(t.wait)]), sts: sim.sts.map((c) => (c.job ? c.ph : -1)), road: road.ready() ? road.snapshot() : null, dests: road.dests.map((d) => d.D.id), events: events.slice(-6) }),
    dispose() { if (PORT.shift === shift) PORT.shift = null; road.dispose(); ferry.dispose(); imports.dispose(); life.dispose(); view.dispose(); },
  };
}

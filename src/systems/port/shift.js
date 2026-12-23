// הנמל — משמרות השחקן: החיבור בין העבודה (missions/jobs/port.js) לפנקס המכולות (sim.js), לציור (view.js) וליעדים (road.js).
// כל דבר קורה בעולם: המנוף שהשחקן מפעיל הוא אחד ממנופי הנמל, ומבצע את אותן עבודות שהתור שלו היה עושה לבד; המכולה שעל
// המשאית היא רשומה מהפנקס; המשטחים נשארים איפה שהונחו. ביטול בכל רגע: המנוף חוזר לאוטומט באמצע אותה עבודה (c.job / c.ph),
// ומכולה שעוד לא הגיעה לשחקן חוזרת לערימה. בלי מצב שנשמר בקובץ השמירה — המשמרת עצמה לא נשמרת.
//   PORT.shift = { haul(), crane(kind, k), fork(spec), scan(n), aim(o, d), pads, busyShip(), view hooks }
import * as THREE from 'three';
import * as M from './mesh.js';
import { ROWS, BAYS, BAY_Z, BAY_D, TIERS, RTG, RTG_ZONE, LANE_OUT, BOX_H, bayZ } from './plan.js';
import { TRAILER_Y } from './sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DECK = M.CONT_DECK;
export const PAD_COL = { go: new THREE.Color('#ffc814'), ok: new THREE.Color('#38d26a'), bad: new THREE.Color('#ff5a3c') };

// ---------- צורות קטנות (קופסאות עם הצללה לפי הפאה) לשכבה המשותפת — בלי קריאת ציור משלהן ----------
function boxesGeo(list) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [w, h, l, x, y, z, hex, ry = 0] of list) {
    const g = new THREE.BoxGeometry(w, h, l).toNonIndexed();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const p = g.attributes.position, n = g.attributes.normal;
    c.set(hex);
    for (let i = 0; i < p.count; i++) {
      const ny = n.getY(i), k = ny > 0.5 ? 1 : ny < -0.5 ? 0.45 : Math.abs(n.getX(i)) > 0.5 ? 0.84 : 0.72;
      P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), ny, n.getZ(i)); C.push(c.r * k, c.g * k, c.b * k);
    }
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const rim = (w, l, t = 0.16, h = 0.04) => [[t, h, l, -w / 2, 0, 0, '#fff'], [t, h, l, w / 2, 0, 0, '#fff'], [w + t, h, t, 0, 0, -l / 2, '#fff'], [w + t, h, t, 0, 0, l / 2, '#fff']];
const arrow = (z, s = 1) => [[0.22 * s, 0.04, 2 * s, 0, 0, z + 0.4 * s, '#fff'], [0.22 * s, 0.04, 1.2 * s, -0.36 * s, 0, z - 0.62 * s, '#fff', -0.72], [0.22 * s, 0.04, 1.2 * s, 0.36 * s, 0, z - 0.62 * s, '#fff', 0.72]];
const PALLET = { w: 1.04, l: 1.2, h: 0.15 };
const SHAPES = {
  padTruck: { lit: 1, g: () => boxesGeo([...rim(3.3, 9.4), ...arrow(0, 1.2)]) },
  padPallet: { lit: 1, g: () => boxesGeo([...rim(1.5, 1.7, 0.12), ...arrow(-0.05, 0.42)]) },
  frame12: { lit: 1, g: () => boxesGeo(rim(2.52, 12.27, 0.14, 0.1)) },
  frame6: { lit: 1, g: () => boxesGeo(rim(2.52, 6.14, 0.14, 0.1)) },
  pallet: { g: () => { const L = []; for (const x of [-0.46, 0, 0.46]) L.push([0.09, 0.11, 1.2, x, 0.055, 0, '#8d6a42']); for (let i = 0; i < 7; i++) L.push([1.04, 0.03, 0.13, 0, 0.128, -0.53 + i * 0.177, i % 2 ? '#b18a58' : '#a37d4e']); return boxesGeo(L); } },
  goods0: { tint: 0, g: () => { const L = []; for (let y = 0; y < 3; y++) for (const x of [-0.245, 0.245]) for (const z of [-0.375, 0, 0.375]) L.push([0.475, 0.31, 0.36, x + ((y * 3 + z * 8) % 2) * 0.006, 0.15 + 0.16 + y * 0.325, z, (y + (z > 0 ? 1 : 0)) % 2 ? '#c59a63' : '#b98c55']); for (const z of [-0.2, 0.22]) L.push([1.0, 0.99, 0.03, 0, 0.645, z, '#e9ecec']); return boxesGeo(L); } },
  goods1: { tint: 0, g: () => { const L = []; for (let y = 0; y < 4; y++) for (const s of [-1, 1]) L.push(y % 2 ? [0.46, 0.2, 1.06, s * 0.245, 0.255 + y * 0.205, 0, '#dcd6c6', s * 0.02] : [0.98, 0.2, 0.52, 0, 0.255 + y * 0.205, s * 0.275, '#cfc7b3', s * 0.02]); L.push([0.4, 0.012, 0.5, 0, 0.98, 0, '#2f7fd1']); return boxesGeo(L); } },
};

export function createShift({ ctx, sim, road, groundAt }) {
  const V = () => ctx.api('vehicles');
  const S = sim.S;
  const ids = {};
  let built = false;               // לכל היותר צורה חדשה אחת בפריים
  const draws = new Set();         // מי שמצייר עכשיו (haul / crane / fork / unload) — רק בזמן משמרת
  const shape = (K, name) => {
    if (ids[name] !== undefined) return ids[name];
    if (built) return -1;
    built = true;
    const d = SHAPES[name] || null, g = d ? d.g() : name === 'fork' ? M.forklift() : name === 'mast' ? M.forkliftMast() : M.forks();
    ids[name] = K.F.shape([{ g, tint: d && d.lit ? 1 : 0, glow: d && d.lit ? 4 : 0 }, g.userData && g.userData.lamps ? { g: g.userData.lamps, glow: 1 } : null]);
    g.dispose();
    return ids[name];
  };
  const sfx = (id, x, y, z, volume = 0.8) => { try { ctx.api('audio').play(id, { volume, pos: { x, y, z } }); } catch { /* */ } };

  // ---------- מכולות על הדרך: פריקה במחסן (דלת) — מלגזת מכולות יוצאת מהדלת, לוקחת, ונסוגה פנימה ----------
  // n — המרחק של המלגזה ממרכז המכולה, up — ראש התופסן ביחס לראש המכולה שעל המשאית
  const EXT = 4.2, GRAB = EXT + 2.4;
  const UK = [[0, 21, 0.9], [5.5, GRAB, 0.9], [7.4, GRAB, 0], [8.6, GRAB, 0], [10.6, GRAB, 1], [12.6, GRAB + 3.2, 1], [14.4, GRAB + 3.6, -1.0], [19.5, 23, -1.0]];
  let un = null;
  function unloadStart(D, t) {
    const zc = D.face + DOOR_Z, u = { D, t: 0, truck: t, box: null, x: D.d1, z: 0, h: Math.PI, ext: EXT, gy: 0, top: 0, bx: D.d1, bz: 0, zc };
    un = u; draws.add(drawUnload);
    return u;
  }
  function unloadStep(dt) {
    const u = un;
    if (!u) return;
    u.t += dt;
    let i = 0; while (i < UK.length - 2 && UK[i + 1][0] <= u.t) i++;
    const a = UK[i], b = UK[i + 1], f = clamp((u.t - a[0]) / (b[0] - a[0]), 0, 1), e = f * f * (3 - 2 * f);
    const n = a[1] + (b[1] - a[1]) * e, up = a[2] + (b[2] - a[2]) * e;
    u.z = u.zc - n; u.bz = u.z + GRAB; u.gy = groundAt(u.x, Math.max(u.z, u.D.face + 1)); u.top = DECK.y + 2.59 + up;
    if (!u.box && u.t > 8 && u.t < 9 && u.truck && u.truck.cargo) {
      u.box = u.truck.cargo; u.truck.cargo = null; u.box.truck = null; u.truck = null;
      sim.stage(u.box, 'stacker'); sfx('clank', u.x, 3, u.zc);
    }
    if (u.box) { const q = u.box; q.x = u.bx; q.z = u.bz; q.h = u.h + Math.PI / 2; q.y = u.gy + u.top - 2.59; }
    if (u.t >= 19.5) { if (u.box) sim.kill(u.box); un = null; draws.delete(drawUnload); }
  }
  function drawUnload(K) {
    if (!un) return;
    K.stacker(un);
    K.put(K.sh.door, un.D.d1, groundAt(un.D.d1, un.D.face + 1), un.D.face + 0.14, 0, undefined, 1.5, 1.12, 1); // הדלת הרחבה פתוחה
  }
  const DOOR_Z = 6.4; // מרכז המשאית מקיר המחסן

  // ---------- הובלה: המשאית של השחקן ----------
  function haul() {
    const t = { id: 'player', vid: null, x: 0, z: 0, h: 0, v: 0, cargo: null };
    let req = null, dest = null, box = null, L = null, pad = null, leg = null, held = null;
    const _v = {};
    const okAt = (q, lat = 0.95, lon = 1.1, ang = 0.17) => {
      const dx = t.x - q.x, dz = t.z - q.z, fx = Math.sin(q.h), fz = -Math.cos(q.h);
      const al = dx * fx + dz * fz, la = -dx * fz + dz * fx, da = wrap(t.h - q.h);
      return { al, la, da, d: Math.hypot(dx, dz), ok: Math.abs(la) < lat && Math.abs(al) < lon && Math.abs(da) < ang, v: Math.abs(t.v) };
    };
    const stopAt = () => ({ x: LANE_OUT, z: req.z - DECK.z, h: 0 });
    const destStop = () => {
      const D = dest.D;
      return D.kind === 'yard' ? { x: D.x, z: D.z, h: Math.atan2(D.ux, -D.uz) } : { x: D.d1 - DECK.z, z: D.face + DOOR_Z, h: -Math.PI / 2 };
    };
    const api = {
      t, get box() { return box; }, get dest() { return dest ? dest.D : null; }, get req() { return !!req; }, get loading() { return !!L; },
      dests: () => (road.ready() ? road.dests.map((d) => ({ id: d.D.id, name: d.D.name, go: d.go.s1 - d.go.s0, back: d.back.s1 - d.back.s0 })) : []),
      /** הזמנה: מכולה אמיתית מהערימה (ננעלת עד שנטענת או מבוטלת) → { num, ci } | null */
      order(id) {
        if (req) return box;
        dest = road.dests.find((d) => d.D.id === id) || road.dests[0];
        if (!dest) return null;
        req = sim.requestRoad();
        const f = req && sim.find(req.num);
        box = f ? f.b : null;
        return box;
      },
      bind(vid) { t.vid = vid; },
      stopAt, destStop, at: okAt,
      pad(q) { pad = q; },
      /** המנוף מתחיל להביא את המכולה; מניח רק כשהמשאית עומדת על הסימון */
      load() {
        if (L || !req) return;
        const q = stopAt();
        L = { cell: null };
        const me = L, y0 = groundAt(LANE_OUT, q.z) + DECK.y;
        req.load({
          get x() { return me.cell ? me.cell.x : t.x - Math.sin(t.h) * DECK.z; },
          get z() { return me.cell ? me.cell.z : t.z + Math.cos(t.h) * DECK.z; },
          get y() { return me.cell ? sim.cellY(me.cell, me.cell.us.length) : y0; },
          ready: () => !!me.cell || (okAt(q).ok && Math.abs(t.v) < 0.12),
          got(u) {
            if (me.cell) { me.cell.rsv--; sim.place(u, me.cell); return; } // בוטל בדרך — המכולה חזרה לערימה
            t.cargo = u; u.truck = t; req = null; L = null; sfx('clank', t.x, 2, t.z);
          },
        });
      },
      /** פריקה ביעד: המשאית נעצרת בדיוק על המקום, ומלגזת המכולות לוקחת. מחזיר false כשהמקום עוד תפוס */
      unload() {
        if (leg) return true;
        const D = dest.D;
        if (D.kind === 'yard') { const st = dest.leg.st; if (!st || st.t >= 0) return false; st.t = 0; st.truck = t; leg = { st }; } else { if (un) return false; leg = { un: unloadStart(D, t) }; }
        held = { t: 0, x: t.x, z: t.z, h: t.h, q: destStop() };
        return true;
      },
      /** 'work' | 'done' */
      unloading() {
        if (!leg) return null;
        if (t.cargo) return 'work';
        const T = leg.st ? leg.st.t : leg.un.t;
        if (T < 12.4 && T >= 0) return 'work'; // עד שהמלגזה התרחקה עם המכולה
        if (held) { held = null; V().carry(t.vid, null); }
        return 'done';
      },
      step(dt) {
        const v = t.vid ? V().getInto(t.vid, _v) : null;
        if (v) { t.x = v.x; t.z = v.z; t.h = v.heading; t.v = v.speed || 0; }
        if (held && v) { // עומדים בזמן הפריקה: מתיישרים בעדינות על המקום המדויק
          held.t = Math.min(1.6, held.t + dt);
          const k = held.t / 1.6, e = k * k * (3 - 2 * k), q = held.q;
          V().carry(t.vid, { x: held.x + (q.x - held.x) * e, z: held.z + (q.z - held.z) * e, heading: held.h + wrap(q.h - held.h) * e, speed: 0 }, dt);
        }
        const u = t.cargo;
        if (u) { u.x = t.x - Math.sin(t.h) * DECK.z; u.z = t.z + Math.cos(t.h) * DECK.z; u.h = t.h; u.y = groundAt(t.x, t.z) + DECK.y; }
      },
      /** סוף / ביטול בכל מצב: הכול חוזר לפנקס */
      end() {
        draws.delete(draw);
        if (held) { held = null; try { V().carry(t.vid, null); } catch { /* */ } }
        if (req && !L) req.cancel();
        if (L && !t.cargo) { // המנוף כבר בדרך עם המכולה (או אל המכולה): מניח אותה במקום פנוי בערימה
          const z = box && box.u ? box.u.z : bayZ(2), b = clamp(Math.round((z - BAY_Z) / BAY_D), 0, BAYS - 1);
          L.cell = freeCell(RTG_ZONE.find((q) => b >= q[0] && b <= q[1]));
          L.cell.rsv++;
          for (const c of sim.rtg) if (c.cargo && c.cargo.boxes.includes(box) && c.ph > 4) { c.ph = 4; c.w = 0; } // קודם מעלים, ואז נוסעים
        }
        if (leg && leg.st && leg.st.truck === t) leg.st.truck = null;
        if (leg && leg.un && leg.un.truck === t) leg.un.truck = null;
        if (t.cargo) { t.cargo.truck = null; sim.kill(t.cargo); t.cargo = null; }
        req = null; L = null; leg = null;
      },
      snapshot: () => ({ num: box ? box.num : null, cargo: t.cargo ? t.cargo.boxes[0].num : null, req: !!req, loading: !!L, dest: dest ? dest.D.id : null }),
    };
    const _o = new THREE.Matrix4(), _u = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1);
    function draw(K) {
      if (pad) K.put(shape(K, 'padTruck'), pad.x, groundAt(pad.x, pad.z) + 0.1, pad.z, pad.h, pad.ok ? PAD_COL.ok : PAD_COL.go);
      if (!t.vid || !t.cargo) return;
      const o = V().object3d(t.vid);
      if (!o) return;
      _o.compose(o.position, o.quaternion, _s); _u.makeTranslation(0, DECK.y, DECK.z).premultiply(_o);
      for (const b of t.cargo.boxes) K.drawBox(b, _u);
    }
    draw.at = () => t;
    draws.add(draw);
    return api;
  }
  function freeCell(zone) { // כמו sim.freeCell, ותמיד מוצא (הנמוך ביותר) — לא משאירים מכולה באוויר
    const c = sim.freeCell(zone);
    if (c) return c;
    let best = null;
    for (let b = zone[0]; b <= zone[1]; b++) for (const q of S.cells[b]) if (!q.lock && (!best || q.us.length + q.rsv < best.us.length + best.rsv)) best = q;
    return best || S.cells[zone[0]][0];
  }

  // ---------- מנוף ביד השחקן ----------
  const lenOf = (u) => (u && u.boxes.length === 1 && u.boxes[0].len < 9 ? 6.06 : 12.19);
  // הגובה הגבוה ביותר מתחת למלבן (x ± hx, z ± hz): מכולות, נגררים, משאיות, סיפון. skip — היחידה שעל התופסן
  function floorAt(x, z, hx, hz, skip) {
    let y = groundAt(x, z) + 0.02;
    const hit = (bx, bz, wx, wz, top) => { if (top > y && Math.abs(bx - x) < hx + wx && Math.abs(bz - z) < hz + wz) y = top; };
    if (x > ROWS[0] - 5 && x < ROWS[3] + 5) for (let b = 0; b < BAYS; b++) {
      if (Math.abs(BAY_Z + b * BAY_D - z) > 13) continue;
      for (const c of S.cells[b]) for (const u of c.us) if (u !== skip) for (const q of u.boxes) hit(u.x, u.z + q.oz, 1.22, q.len / 2, u.y + BOX_H);
    }
    for (const t of S.tractors) {
      if (Math.abs(t.x - x) > 14 || Math.abs(t.z - z) > 22) continue;
      const c = Math.abs(Math.cos(t.th)), s = Math.abs(Math.sin(t.th)), g = t.gy || 0;
      hit(t.x - Math.sin(t.th) * 5.55, t.z + Math.cos(t.th) * 5.55, 1.2 * c + 6.2 * s, 6.2 * c + 1.2 * s, g + TRAILER_Y + (t.cargo && t.cargo !== skip ? BOX_H : 0));
      hit(t.x + Math.sin(t.h) * 2.6, t.z - Math.cos(t.h) * 2.6, 1.2 * c + 1.5 * s, 1.5 * c + 1.2 * s, g + 3.1);
    }
    if (road.ready()) for (const t of road.trucks) {
      if (t.hid || Math.abs(t.x - x) > 9 || Math.abs(t.z - z) > 14) continue;
      const c = Math.abs(Math.cos(t.h)), s = Math.abs(Math.sin(t.h)), g = groundAt(t.x, t.z);
      hit(t.x - Math.sin(t.h) * DECK.z, t.z + Math.cos(t.h) * DECK.z, 1.2 * c + 3 * s, 3 * c + 1.2 * s, g + DECK.y + (t.cargo && t.cargo !== skip ? BOX_H : 0));
      hit(t.x + Math.sin(t.h) * 3.2, t.z - Math.cos(t.h) * 3.2, 1.2 * c + s, c + 1.2 * s, g + 3);
    }
    const sh = S.ship && S.ship.sh, load = sh && S.loads.get(sh);
    if (load && load.length) {
      const B = (sh.obj && sh.obj.userData.info && sh.obj.userData.info.B) || 24;
      if (Math.abs(x - sh.x) < B / 2 + hx) {
        let on = false, top = 0;
        for (let i = 0; i < load.length; i++) {
          const sl = sh.obj.userData.liveSlots[i], p = sim.shipPoint(sl);
          top = Math.max(top, p.y + BOX_H);
          if (Math.abs(p.x - x) < 0.75 && Math.abs(p.z - z) < 1.5) { on = true; const q = load[i] && load[i] !== skip ? p.y + BOX_H : p.y; if (q > y) y = q; }
        }
        if (!on && top > y) y = top; // מסביב למקומות החיים עומדות מכולות קבועות
      }
    }
    return y;
  }
  // ציר ביד: המהירות נשלטת, התאוצה מוגבלת כמו באוטומט
  function drive(c, k, want, acc, dt) { const vk = 'v' + k; c[vk] += clamp(want - c[vk], -acc * dt, acc * dt); return c[vk] * dt; }

  /** kind: 'rtg' | 'sts'. כל העבודות — של הפנקס: מה שהתור של המנוף היה עושה לבד, וכשאין — סידור הערימה */
  function crane(kind, k) {
    const c = kind === 'sts' ? sim.sts[k] : sim.rtg[k];
    if (!c) return null;
    let idle = 0, bump = 0, bumpT = 0, snap = null, on = false, ended = false;
    const lim = kind === 'rtg' ? { a0: bayZ(c.zone[0]) - 3.4, a1: bayZ(c.zone[1]) + 3.4, b0: 1221.6, b1: 1242.4 } : { a0: c.z0 - 6, a1: c.z0 + 6, b0: 1166, b1: 1217 };
    const railY = kind === 'rtg' ? sim.gy + RTG.h : c.y0 + 30;
    const half = () => lenOf(c.cargo || (c.job && c.job.u)) / 2;
    const from = (u) => { const s = u.stage; return s === 'tractor' ? 'מהגורר' : s === 'ship' ? 'מהאונייה' : 'מהערימה'; };
    const bayOf = (z) => Math.round((z - BAY_Z) / BAY_D) + 1;
    function label(j) {
      const u = j.u, b = u.boxes[0], P = j.from(), src = from(u);
      j.txt = { num: b.num, ci: b.ci, twin: u.boxes.length > 1, from: src === 'מהערימה' ? `${src}, מפרץ ${bayOf(P.a)}` : src, to: j.own ? `למפרץ ${bayOf(j.to().a)}` : src === 'מהגורר' ? `לערימה, מפרץ ${bayOf(j.to().a)}` : src === 'מהאונייה' ? 'לגורר שמתחת' : j.tr ? 'לגורר' : 'למשאית' };
    }
    function restack() { // סידור הערימה: מכולה עליונה למפרץ נמוך יותר — כדי לפנות את מי שמתחתיה
      let best = null, bs = -1e9;
      const Z = c.zone;
      for (let b = Z[0]; b <= Z[1]; b++) for (const q of S.cells[b]) {
        if (q.us.length < 2 || q.lock || q.rsv || q.us[q.us.length - 1].busy) continue;
        const sc = q.us.length * 3 - Math.abs(q.z - c.a) * 0.08;
        if (sc > bs) { bs = sc; best = q; }
      }
      if (!best) return null;
      let dst = null; bs = 1e9;
      for (let b = Z[0]; b <= Z[1]; b++) for (const q of S.cells[b]) {
        if (q === best || q.lock || q.us.length + q.rsv >= TIERS - 1) continue;
        const d = Math.abs(q.b - best.b), sc = (q.us.length + q.rsv) * 2 + Math.abs(d - 1) + (q.k === best.k ? 1.5 : 0);
        if (sc < bs) { bs = sc; dst = q; }
      }
      if (!dst) return null;
      const u = best.us[best.us.length - 1];
      best.lock = true; u.busy = true; dst.rsv++;
      return {
        u, own: true, from: () => ({ a: best.z, b: best.x, y: u.y }), ready: () => true,
        take: () => { best.us.pop(); best.lock = false; u.cell = null; return u; },
        to: () => ({ a: dst.z, b: dst.x, y: sim.cellY(dst, dst.us.length), x: dst.x, z: dst.z }), dropReady: () => true,
        put: (q) => { dst.rsv--; q.busy = false; sim.place(q, dst); },
      };
    }
    const api = {
      c, kind, k, get on() { return on; }, railY,
      /** הסולם: ברגל המזרחית של מנוף החצר; ברגל היבשה של עגורן הרציף */
      ladder: () => (kind === 'rtg' ? { x: RTG.cx + RTG.span / 2 + 1.7, z: c.a } : { x: 1218.2, z: c.z0 + 9 }),
      hold(v) { if (on || !!v === c.manual) return; if (v) { c.manual = true; ended = false; } else release(); }, // השחקן ליד הסולם — המנוף עוצר במקום
      take() { on = true; ended = false; c.manual = true; c.open = true; idle = 0; snap = null; c.va = c.vb = c.vy = 0; if (c.job) label(c.job); draws.add(draw); },
      leave() { if (!on && !c.manual) return; on = false; draws.delete(draw); release(); },
      /** צעד: inp.f / inp.r — קדימה וימינה כמו שרואים מהתא, inp.y — הרמה (1) והורדה (‎-1) */
      step(inp, dt) {
        if (!on) return;
        bumpT -= dt;
        // העבודה הבאה: מהתור של המנוף (גורר שעומד במקום / משאית), ואם אין — סידור הערימה
        if (!c.job) {
          idle += dt;
          const i = c.queue.findIndex((q) => (q.tr ? !!(q.tr.stop && q.tr.stop.here) : !q.can || q.can()));
          if (i >= 0) c.job = c.queue.splice(i, 1)[0]; else if (kind === 'rtg' && idle > 2.2) c.job = restack();
          if (c.job) { c.ph = 0; c.w = 0; idle = 0; label(c.job); sfx('ding', c.x, railY, c.z, 0.5); }
        } else if (!c.job.txt) label(c.job);
        const P = target(), low = c.y - (c.cargo ? BOX_H : 0);
        const near = P ? Math.max(0, c.y - (P.y + BOX_H)) : 9;
        // כמו שרואים מהתא: מנוף חצר פונה צפונה (‎-Z), עגורן רציף פונה לים (‎-X)
        const wa = kind === 'rtg' ? -inp.f : -inp.r, wb = kind === 'rtg' ? inp.r : -inp.f;
        const aid = (w, d, vmax) => (w ? w * vmax * (Math.abs(d) < 1.6 && Math.sign(d) === Math.sign(w) ? 0.35 : 1) : P && Math.abs(d) < 0.8 ? clamp(d * 1.6, -0.45, 0.45) : 0); // קרוב ליעד — לאט, ויישור עדין לבד
        let da = 0, db = 0;
        if (snap) { snap.t += dt; const e = Math.min(1, dt * 7); c.a += (snap.a - c.a) * e; c.b += (snap.b - c.b) * e; c.va = c.vb = 0; if (snap.t > 0.5) snap = null; } else {
          da = drive(c, 'a', aid(wa, P ? P.a - c.a : 0, Math.min(3.4, c.sa)), Math.min(1.3, c.aa * 1.4), dt); db = drive(c, 'b', aid(wb, P ? P.b - c.b : 0, Math.min(4, c.sb)), c.ab * 1.4, dt);
        }
        const hz = half(), f0 = floorAt(c.b, c.a, 1.22, hz, c.cargo);
        const block = (a, b, vk) => { const f = floorAt(b, a, 1.22, hz, c.cargo); if (f > low + 0.04 && f > f0 + 0.04) { if (Math.abs(c[vk]) > 0.5 && bumpT <= 0) { bump++; bumpT = 1.2; sfx('clank', c.x, c.y, c.z); } c[vk] = 0; return true; } return false; };
        if (da) { const a = clamp(c.a + da, lim.a0, lim.a1); if (!block(a, c.b, 'va')) c.a = a; }
        if (db) { const b = clamp(c.b + db, lim.b0, lim.b1); if (!block(c.a, b, 'vb')) c.b = b; }
        const floor = floorAt(c.b, c.a, 1.22, hz, c.cargo) + (c.cargo ? BOX_H : 0), gap = c.y - floor;
        const sy = Math.min(4, c.sy), vy = inp.y > 0 ? sy : inp.y < 0 ? -Math.min(sy, 0.5 + Math.max(0, gap) * 1.1) : 0; // קרוב למטה — מאט
        const dy = drive(c, 'y', vy, c.ay * 1.6, dt);
        if (dy) { let y = c.y + dy; if (y > c.travel) { y = c.travel; c.vy = 0; } if (y < floor) { if (c.vy < -1.5) sfx('land', c.x, c.y, c.z, 0.5); y = floor; c.vy = 0; } c.y = y; }
        api.near = near;
      },
      /** המצב מול היעד — למד שעל המסך */
      state() {
        const P = target(), j = c.job;
        if (!P) return { job: null, cargo: !!c.cargo, wait: true };
        const da = P.a - c.a, db = P.b - c.b, dy = c.y - (P.y + BOX_H);
        const seat = Math.abs(dy) < 0.14, al = Math.abs(da) < 0.32 && Math.abs(db) < 0.3;
        const ready = c.cargo ? j.dropReady() : j.ready();
        // f / r — כמה צריך לזוז קדימה וימינה, כמו שרואים מהתא
        return { job: j.txt, cargo: !!c.cargo, f: kind === 'rtg' ? -da : -db, r: kind === 'rtg' ? db : -da, dy, al, seat, ready, ok: al && seat && ready, wait: !ready };
      },
      /** F: נעילה / שחרור, רק כשהתופסן באמת יושב על המכולה (או המכולה על המקום). → 'lock' | 'release' | סיבה */
      act() {
        const q = api.state();
        if (!q.job) return 'none';
        if (!q.al) return 'align';
        if (!q.ready) return 'wait';
        if (!q.seat) return 'low';
        const j = c.job, P = target();
        if (!c.cargo) {
          const u = j.take(); c.cargo = u; u.held = c; sim.face(u, c.h); sim.stage(u, c.kind); c.ph = 4; c.w = 0; snap = { a: P.a, b: P.b, t: 0 };
          sfx('clank', c.x, c.y, c.z); return 'lock';
        }
        const u = c.cargo;
        c.cargo = null; u.held = null; u.x = P.x ?? P.b; u.z = P.z ?? P.a; u.y = P.y;
        j.put(u); c.moves++; S.jobsDone++; c.job = null; c.ph = 0; c.w = 0;
        sfx('clank', c.x, c.y, c.z); return 'release';
      },
      bumps: () => bump,
      left: () => (kind !== 'sts' ? 99 : shipLeft(c)),
      /** מבט מהתא: 0 — אלכסון, 1 — ישר למטה, 2 — מבחוץ */
      cam(mode) {
        const fx = kind === 'rtg' ? 0 : -1, fz = kind === 'rtg' ? -1 : 0, y = c.y - 1;
        const at = (back, h, side = 0) => ({ x: c.x - fx * back - fz * side, y: h, z: c.z - fz * back + fx * side });
        if (mode === 1) { const p = at(0.7, railY - 0.9), d = Math.max(4, p.y - y); return { ...p, lx: c.x, ly: y, lz: c.z, fov: clamp((2 * Math.atan(9.5 / d) * 180) / Math.PI, 30, 74) }; }
        if (mode === 2) { const p = at(kind === 'rtg' ? 21 : 26, kind === 'rtg' ? sim.gy + 11 : c.y0 + 17, kind === 'rtg' ? 11 : -13); return { ...p, lx: c.x, ly: (c.y + sim.gy + 2) / 2, lz: c.z, fov: 55 }; }
        const h = kind === 'rtg' ? railY - 2.6 : Math.max(railY - 3, 0) - Math.max(0, railY - 3 - c.y - 13) * 0.55; // בעגורן הגבוה המבט מתקרב כשהתופסן יורד (כמו מצלמת התופסן בתא אמיתי)
        const p = at(kind === 'rtg' ? 8.2 : 9.5, h), d = Math.hypot(p.y - y, 8);
        return { ...p, lx: c.x + fx * 0.8, ly: y, lz: c.z + fz * 0.8, fov: clamp((2 * Math.atan(9.2 / d) * 180) / Math.PI, 40, 66) };
      },
      snapshot: () => ({ kind, k, on, manual: c.manual, ph: c.ph, a: +c.a.toFixed(2), b: +c.b.toFixed(2), y: +c.y.toFixed(2), cargo: c.cargo ? c.cargo.boxes[0].num : null, job: c.job ? c.job.txt || true : null, moves: c.moves, queue: c.queue.length }),
    };
    const target = () => (c.job ? (c.cargo ? c.job.to() : c.job.from()) : null);
    function release() { // חזרה לאוטומט מכל מצב: עם מכולה — מעלים וממשיכים להנחה; בלי — מתחילים את אותה עבודה מההתחלה
      if (ended) return;
      ended = true;
      c.manual = false; c.open = false; c.w = 0;
      if (c.job) c.ph = c.cargo ? 4 : 0;
    }
    function draw(K) {
      const P = target();
      if (!P) return;
      const q = api.state(), id = shape(K, lenOf(c.cargo || c.job.u) > 9 ? 'frame12' : 'frame6');
      K.put(id, P.b, P.y + (c.cargo ? 0.06 : BOX_H + 0.06), P.a, 0, q.ok || (q.al && q.ready) ? PAD_COL.ok : PAD_COL.go);
    }
    draw.at = () => c;
    return api;
  }
  // כמה מכולות נשארו לעגורן הזה על הסיפון, וכמה זמן האונייה עוד כאן
  function shipLeft(c) {
    const sh = S.ship && S.ship.docked && S.ship.sh, load = sh && S.loads.get(sh);
    let n = c.cargo ? 1 : 0;
    if (load) for (const u of load) if (u && u !== c.cargo) { const p = sim.shipPoint(u.slot); if (Math.abs(p.z - c.z0) < 4) n++; }
    return n;
  }
  function bestSts(need) {
    const sh = S.ship && S.ship.docked && S.ship.sh, ph = sh && sh.phases && sh.phases[sh.ph];
    if (!ph || ph.t - sh.t < 50 + need * 65) return -1;
    let best = -1, bn = need - 1;
    for (let k = 0; k < sim.sts.length; k++) { const n = shipLeft(sim.sts[k]); if (n > bn) { bn = n; best = k; } }
    return best;
  }

  // ---------- מלגזה ----------
  // נקודת הייחוס — הסרן הקדמי (‎z=-0.78 מהמרכז); ההיגוי בגלגלים האחוריים, ולכן היא מסתובבת כמעט במקום
  const FA = 0.78, WB = 1.64, HEEL = 1.36, FORK_UP = 0.32;
  function fork({ start, items, drops }) {
    const f = { x: start.x, z: start.z, h: start.h, v: 0, st: 0, y: 0.06, up: false, load: null, vid: null, bumps: 0 };
    const P = items.map((q, i) => ({ i, x: q.x, z: q.z, h: q.h, y: 0, kind: i % 2, done: false, from: { ...q } }));
    const D = drops.map((q) => ({ ...q, by: null }));
    let bt = 0, near = [], nx = 1e9, nz = 1e9, stuck = 0;
    // מקומי (ימינה, קדימה) של נקודה ביחס למלגזה
    const loc = (x, z) => { const dx = x - f.x, dz = z - f.z, s = Math.sin(f.h), c = Math.cos(f.h); return [dx * c + dz * s, dx * s - dz * c]; };
    const tine = 1.42 + PALLET.l / 2 - 0.02; // מרכז המשטח כשהוא צמוד למרכב
    function aim(q) { const [r, a] = loc(q.x, q.z); let da = wrap(q.h - f.h); da = Math.abs(da) > Math.PI / 2 ? wrap(da + Math.PI) : da; return { r, a, da, in: Math.abs(r) < 0.23 && Math.abs(da) < 0.22, seat: a < tine + 0.32 && a > tine - 0.2 }; }
    const solids = () => { if (Math.hypot(f.x - nx, f.z - nz) > 2) { nx = f.x; nz = f.z; near = (ctx.api('city').collidersNear(f.x, f.z, 7) || []).map((b) => [b.minX, b.maxX, b.minZ, b.maxZ]); } return near; };
    function hits(x, z, h) { // גוף המלגזה (שלוש נקודות לאורך) ומשטחים אחרים
      const s = Math.sin(h), c = Math.cos(h);
      for (const [al, r] of [[0.7, 0.55], [-0.3, 0.58], [-0.95, 0.58], [f.load ? 2.1 : 1.6, 0.42]]) {
        const px = x + s * al, pz = z - c * al;
        for (const b of solids()) { const dx = Math.max(b[0] - px, 0, px - b[1]), dz = Math.max(b[2] - pz, 0, pz - b[3]); if (dx * dx + dz * dz < r * r) return true; }
      }
      for (const q of P) {
        if (q === f.load) continue;
        const dx = q.x - x, dz = q.z - z, r = dx * c + dz * s, a = dx * s - dz * c;
        if (a < -2.2 || a > 3.6 || Math.abs(r) > 1.3) continue;
        const g = aim(q), low = f.y < 0.1 && !f.load;
        if (a > 0 && low && g.in) { if (a < tine - 0.05) return true; continue; } // השיניים נכנסות למשטח, עד המרכב
        const front = f.load ? 2.65 : 2.5;
        if (Math.abs(r) < 1.02 && a > -1.9 && a < front + 0.55) return true;
      }
      return false;
    }
    const api = {
      f, items: P, drops: D, tine,
      bind(v) { f.vid = v; },
      pose: () => ({ x: f.x, z: f.z, heading: f.h, speed: f.v, lift: 0.36 }),
      step(inp, dt) {
        bt -= dt;
        const g0 = !f.load && api.next(), g1 = g0 && aim(g0), slow = (g1 && g1.a > 0 && g1.a < 4 && Math.abs(g1.r) < 1.2) || (f.load && api.drop() && Math.hypot(api.drop().x - f.load.x, api.drop().z - f.load.z) < 2.6); // ליד המשטח והסימון — לאט
        const vm = slow ? 1.5 : f.load ? 3.6 : 4.6;
        const want = inp.f > 0 ? vm : inp.f < 0 ? -3.2 : 0, brake = inp.brake || (want && Math.sign(want) !== Math.sign(f.v) && Math.abs(f.v) > 0.1);
        f.v += clamp((inp.brake ? 0 : want) - f.v, -(brake ? 7 : 2.6) * dt, (brake ? 7 : 2.6) * dt);
        const sm = 0.95 / (1 + Math.abs(f.v) * 0.5), sr = inp.r ? 1.5 : 3;
        f.st += clamp(inp.r * sm - f.st, -sr * dt, sr * dt);
        const w = (f.v * Math.tan(f.st)) / WB;
        if (f.v || w) {
          // הסרן הקדמי נע ישר קדימה; המרכז אחריו
          const ax = f.x + Math.sin(f.h) * FA + Math.sin(f.h) * f.v * dt, az = f.z - Math.cos(f.h) * FA - Math.cos(f.h) * f.v * dt;
          const h = wrap(f.h + w * dt), x = ax - Math.sin(h) * FA, z = az + Math.cos(h) * FA;
          if (!hits(x, z, h) || hits(f.x, f.z, f.h)) { f.x = x; f.z = z; f.h = h; stuck = 0; } else { if (Math.abs(f.v) > 1.3 && bt <= 0) { f.bumps++; bt = 1; sfx('bump', f.x, 1, f.z, 0.7); } f.v = 0; stuck += dt; }
        }
        // השיניים
        const ty = f.up ? FORK_UP : 0.06, dy = clamp(ty - f.y, -0.42 * dt, 0.42 * dt);
        if (dy) {
          f.y += dy;
          if (dy > 0 && !f.load && f.y > 0.1) for (const q of P) { const g = aim(q); if (g.in && g.seat) { f.load = q; f.off = { r: g.r, a: g.a, h: wrap(q.h - f.h) }; for (const d of D) if (d.by === q) d.by = null; q.done = false; sfx('pickup', q.x, 1, q.z); break; } }
          if (dy < 0 && f.load && f.y < 0.08) { const q = f.load; f.load = null; q.y = 0; sfx('place', q.x, 0.5, q.z); for (const d of D) if (!d.by && Math.hypot(d.x - q.x, d.z - q.z) < 0.7) { d.by = q; q.done = true; } }
        }
        const q = f.load;
        if (q) { const k = Math.exp(-3 * dt); f.off.r *= k; f.off.h = Math.abs(f.off.h) > 1.6 ? Math.sign(f.off.h) * (Math.PI - (Math.PI - Math.abs(f.off.h)) * k) : f.off.h * k; const s = Math.sin(f.h), c = Math.cos(f.h); q.x = f.x + c * f.off.r + s * f.off.a; q.z = f.z + s * f.off.r - c * f.off.a; q.h = wrap(f.h + f.off.h); q.y = Math.max(0, f.y - 0.08); }
      },
      toggle() { f.up = !f.up; sfx('motor', f.x, 1, f.z, 0.5); return f.up; },
      /** המשטח הבא (הקרוב מבין אלה שעוד לא במקום), והמקום הפנוי הקרוב אליו */
      next() { let b = null, bd = 1e9; for (const q of P) if (!q.done && q !== f.load) { const d = Math.hypot(q.x - f.x, q.z - f.z); if (d < bd) { bd = d; b = q; } } return b; },
      drop() { let b = null, bd = 1e9; for (const d of D) if (!d.by) { const q = Math.hypot(d.x - f.x, d.z - f.z); if (q < bd) { bd = q; b = d; } } return b; },
      aim, count: () => P.reduce((n, q) => n + (q.done ? 1 : 0), 0),
      end() { draws.delete(draw); },
      snapshot: () => ({ x: +f.x.toFixed(2), z: +f.z.toFixed(2), h: +f.h.toFixed(3), y: +f.y.toFixed(2), up: f.up, load: f.load ? f.load.i : null, done: api.count(), bumps: f.bumps }),
    };
    function draw(K) {
      const g = groundAt(f.x, f.z) + 0.07;
      K.put(shape(K, 'fork'), f.x, g, f.z, f.h); K.put(shape(K, 'mast'), f.x, g, f.z, f.h); K.put(shape(K, 'forks'), f.x, g + f.y - 0.03, f.z, f.h);
      const w = shape(K, 'pallet'), a = shape(K, 'goods0'), b = shape(K, 'goods1');
      for (const q of P) { const y = groundAt(q.x, q.z) + 0.07 + q.y; K.put(w, q.x, y, q.z, q.h); K.put(q.kind ? b : a, q.x, y, q.z, q.h); }
      const pd = shape(K, 'padPallet'), nx2 = !f.load && api.next(), dr = f.load && api.drop();
      if (nx2) K.put(pd, nx2.x, groundAt(nx2.x, nx2.z) + 0.1, nx2.z, nx2.h, aim(nx2).in && aim(nx2).seat ? PAD_COL.ok : PAD_COL.go, 1.12, 1, 1.12);
      for (const d of D) if (!d.by) K.put(pd, d.x, groundAt(d.x, d.z) + 0.1, d.z, d.h, dr === d && Math.hypot(d.x - f.load.x, d.z - f.load.z) < 0.7 ? PAD_COL.ok : PAD_COL.go);
    }
    draw.at = () => f;
    draws.add(draw);
    return api;
  }

  // ---------- ספירה ----------
  // רק הקומה התחתונה של השורות החיצוניות (רואים את המספר מהנתיב, והמנופים לא מזיזים אותה באמצע)
  function countable() {
    const out = [];
    for (const r of S.cells) for (const c of r) if (c.us.length && (c.k === 0 || c.k === ROWS.length - 1)) for (const b of c.us[0].boxes) out.push({ b, c, x: c.x, z: c.z + b.oz, side: c.k === 0 ? -1 : 1 });
    return out;
  }
  function scan(n, rnd) {
    const pool = countable(), pick = [];
    while (pick.length < n && pool.length) { // מפוזרות: לא שתיים באותו מפרץ באותו צד
      const q = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      if (pick.some((p) => p.side === q.side && Math.abs(p.z - q.z) < 9) && pool.length > 6) continue;
      pick.push(q);
    }
    let hot = null;
    const api = {
      list: pick.sort((a, b) => a.side - b.side || a.z - b.z).map((q) => ({ num: q.b.num, ci: q.b.ci, len: q.b.len, x: q.x, z: q.z, side: q.side, box: q.b, got: false })),
      /** על מה מסתכלים: קרן אופקית מהעיניים. → { b, x, z, side, d } | null */
      aim(x, z, dx, dz) {
        let best = null, bd = 7.5;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        for (const q of countable()) {
          if (Math.abs(q.z - z) > 14) continue;
          const face = q.x + q.side * 1.22;
          if ((x - face) * q.side < 0) continue; // בצד הלא נכון של הערימה
          if (dx * q.side > -0.25) continue;
          const t = (face - x) / dx, hz = z + dz * t;
          if (t > 0 && t < bd && Math.abs(hz - q.z) < q.b.len / 2) { bd = t; best = { ...q, d: t }; }
        }
        hot = best;
        return best;
      },
      end() { draws.delete(draw); },
    };
    function draw(K) {
      for (const q of api.list) if (q.got) K.put(shape(K, q.len > 9 ? 'frame12' : 'frame6'), q.x, sim.gy + BOX_H, q.z, 0, PAD_COL.ok);
      if (hot && !api.list.some((q) => q.got && q.box === hot.b)) { const id = shape(K, hot.b.len > 9 ? 'frame12' : 'frame6'); K.put(id, hot.x, sim.gy + 0.09, hot.z, 0, PAD_COL.go); K.put(id, hot.x, sim.gy + BOX_H, hot.z, 0, PAD_COL.go); }
    }
    draw.at = () => ({ x: RTG.cx, z: bayZ(5) });
    draws.add(draw);
    return api;
  }

  return {
    sim, haul, crane, fork, scan, countable, bestSts,
    nearRtg: (z) => sim.rtg.reduce((b, c, i) => (Math.abs(c.a - z) < Math.abs(sim.rtg[b].a - z) ? i : b), 0), // מנוף החצר הקרוב
    ready: () => road.ready(),
    step(dt) { unloadStep(dt); },
    // view.js: מצייר בזמן משמרת בלבד; far — צריך לצייר גם כשהנמל רחוק (המכולה על המשאית של השחקן)
    active: (d2) => { if (!draws.size) return false; for (const d of draws) { const p = d === drawUnload ? un && { x: un.x, z: un.zc } : d.at && d.at(); if (p && d2(p.x, p.z) < 500 * 500) return true; } return false; },
    draw(K) { built = false; for (const d of draws) d(K); },
    drawing: () => draws.size,
  };
}

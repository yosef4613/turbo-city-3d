// שירותי הקרקע — הסימולציה (קוד טהור, בלי three). דטרמיניסטי: רק dt וזרם ctx.rng('airport-ground').
// מחובר ל-ops.js: לכל מטוס שעוצר בעמדה (docking / חונה בהתחלה) נפתח "סבב" עם לוח זמנים (plan.js); הכלים יוצאים
// מחניון הכלים (מערב הרחבה), נוסעים בכביש השירות ובמסדרונות, עובדים ליד המטוס, וחוזרים. המטוס יכול לצאת (undock)
// רק כשהסבב גמור (ready) והגורר מחובר (pushReady). בזמן הדחיפה הגורר צמוד לגלגל האף.
// מה שהשחקן רואה: מכוון עם מקלות, סדים וקונוסים, מסוע עם מזוודות שעולות ויורדות, רכבות עגלות שמתמלאות ומתרוקנות
// ונכנסות לדלת הכבודה בטרמינל, מכלית עם צינור לכנף, משאית קייטרינג שהתא שלה מתרומם לדלת, מדרגות ואוטובוס (עם
// נוסעים שיורדים ועולים) בעמדות המרוחקות, יחידת חשמל עם כבל, גורר שדוחף לאחור, ועובדים באפודים זוהרים.
import { filletPath, sampleAt, standOriginZ } from '../layout.js';
import { planFor, VEH, shapeOf } from './plan.js';

const TAU = Math.PI * 2;
const wrapA = (a) => ((a % TAU) + TAU) % TAU;
const dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const r1 = (x) => Math.round(x * 10) / 10;
const WALK = 1.7;           // מהירות הליכה של עובד (074: G77_WALK = 1.74 מ'/שנ׳)
const CAD = 2.2;            // שנ׳ למזוודה (S15BAG.cad)
const BELT_T = 3.4;         // שנ׳ על המסוע
const CART_CAP = 12;        // מזוודות בעגלה (מוצגות כערימה)
export const BAG_COLORS = ['#c2333a', '#2f7fbf', '#2e9e3e', '#e8b92b', '#7a4f9e', '#d9822b', '#3b3f46', '#1f8a8a'];

export function createGroundSim({ layout, rng, emit }) {
  const L = layout;
  const rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const ZR = L.taxi.z - L.taxi.w / 2 - 7;
  const C = {
    ZR, zFace: L.terminal.zFace,
    gate: { x: L.terminal.x0 - 8, z: ZR },
    bagDoor: { x: L.terminal.x0 + 8, z: L.terminal.zFace + 0.4 },
    busStop: { x: L.terminal.x1 - 5, z: L.terminal.zFace + 3 },
    eastX: L.apron.x1 - 4,
  };
  const vehicles = [];     // כלים פעילים
  const workers = [];      // עובדים ונוסעים
  const tas = new Map();   // plane.id → סבב
  const seen = new Map();  // plane.id → השלב הקודם
  let serial = 0, simT = 0, lastPlanes = [];
  const stats = { playerJobs: 0, turnarounds: 0, bagsDown: 0, bagsUp: 0, fuelled: 0, catered: 0, pushes: 0, paxDown: 0, paxUp: 0, bagTrainsIn: 0, conflicts: 0 };

  // ---------- חניון הכלים (מערב הרחבה, בין עמדות המטען לטרמינל): כלים חונים כשהם לא בעבודה ----------
  const DEPOT = (() => {
    const x0 = L.terminal.x0 - 34, z0 = L.terminal.zFace + 9;
    const list = [];
    const row = (z, kinds, dx) => { let x = x0; for (const k of kinds) { list.push({ kind: k, x, z, h: Math.PI, busy: 0 }); x += dx; } };
    row(z0 + 5.5, ['fuel', 'fuel', 'fuel', 'cater', 'cater', 'cater', 'stairs', 'stairs'], 3.6);
    row(z0 + 19, ['belt', 'belt', 'belt', 'belt', 'gpu', 'gpu', 'gpu', 'push', 'push'], 3.3);
    row(z0 + 34, ['train', 'train', 'train', 'train', 'train', 'push'], 4.4);
    return list;
  })();
  const idleBus = { kind: 'bus', x: C.busStop.x, z: C.busStop.z, h: Math.PI / 2, busy: 0 };
  function takeSlot(kind) { const s = DEPOT.find((q) => q.kind === kind && !q.busy); if (s) s.busy = 1; return s || null; }
  function freeSlot(s) { if (s) s.busy = 0; }

  // ---------- נתיבים ----------
  function mkPath(pts, r) {
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.15) P.push([p[0], p[1]]); }
    if (P.length < 2) P.push([P[0][0] + 0.01, P[0][1]]);
    return filletPath(P, r || 5, 1);
  }
  const legsOf = (list) => list.map((g) => ({ path: mkPath(g.pts, g.r), rev: !!g.rev }));

  // ---------- כלי ----------
  function newVehicle(kind, ta, sv, opts = {}) {
    const v = {
      id: 'GV' + (++serial), kind, ta, sv, legs: [], li: 0, s: 0, v: 0, x: 0, z: 0, h: 0,
      state: 'idle', t: 0, vmax: (VEH[kind] || VEH.tug).v || 6, scale: sv && sv.scale ? sv.scale : 1,
      blocked: 0, slot: null, anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: [], load: 0, ...opts,
    };
    if (kind === 'train') v.carts = [0, 0];
    vehicles.push(v);
    return v;
  }
  function drive(v, legs, then) {
    v.legs = legs; v.li = 0; v.s = 0; v.state = 'drive'; v.then = then;
    const P = legs[0].path, q = P[0];
    v.x = q.x; v.z = q.z; v.h = legs[0].rev ? wrapA(q.h + Math.PI) : q.h;
    if (v.kind === 'train') v.trail = buildTrail(legs);
  }
  // רכבת: כל הנתיב רציף אחד (בלי רוורס) — העגלות דוגמות מאחור על אותו נתיב
  function buildTrail(legs) {
    const out = [];
    // התחלה: 12 מ' ישרים מאחורי נקודת היציאה (כדי שהעגלות יופיעו מאחור)
    const p0 = legs[0].path[0];
    const bx = -Math.sin(p0.h), bz = Math.cos(p0.h);
    for (let k = 12; k > 0; k -= 2) out.push({ x: p0.x + bx * k, z: p0.z + bz * k, h: p0.h, s: 0 });
    for (const g of legs) for (const q of g.path) out.push({ x: q.x, z: q.z, h: q.h, s: 0 });
    for (let i = 1; i < out.length; i++) out[i].s = out[i - 1].s + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
    return { pts: out, s0: 12 };
  }
  const _q = {}, _q2 = {};
  function stepDrive(v, dt, planes) {
    const g = v.legs[v.li], P = g.path, end = P[P.length - 1].s;
    // מהירות: עצירה בסוף הקטע, האטה בפניות, ו-2.5 מ'/שנ׳ ב-12 המטרים האחרונים של הנסיעה
    let vt = g.rev ? 2.2 : v.vmax;
    const last = v.li === v.legs.length - 1;
    const a = sampleAt(P, v.s, _q).h, b = sampleAt(P, Math.min(end, v.s + 8), _q2).h;
    const turn = Math.abs(dAng(a, b));
    if (turn > 0.25) vt = Math.min(vt, 3); else if (turn > 0.08) vt = Math.min(vt, 4.5);
    if (last && end - v.s < 14 && !g.rev) vt = Math.min(vt, 2.5);
    vt = Math.min(vt, Math.sqrt(Math.max(0, 2 * 1.4 * (end - v.s - 0.05))));
    // מכשולים: מטוס בתנועה קרוב, או כלי אחר ממש מלפנים (אחרי 8 שנ׳ חסום — ממשיכים, כדי לא להיתקע)
    const hb = g.rev ? v.h + Math.PI : v.h;
    const fx = Math.sin(hb), fz = -Math.cos(hb);
    let block = false;
    // מטוס בתנועה על הקרקע: לא נכנסים לתחום שלו (המלבן של המטוס + שוליים). מי שכבר בשוליים — ממשיך רק אם הדרך
    // שלו לא נכנסת למטוס עצמו; ואם הוא תקוע בשוליים (המטוס מחכה לו) — נסוג לאחור לאורך הנתיב עד שהשוליים פנויים
    let backOff = false;
    for (const p of planes) {
      if (p.phase === 'parked' || p.phase === 'docking' || p.phase === 'gone' || p.y - L.ground > 8) continue;
      if (v.kind === 'push' && v.ta && v.ta.plane === p) continue;
      if (inPlaneBox(p, v.x, v.z, 5)) {
        if (inPlaneBox(p, v.x + fx * 6, v.z + fz * 6, 1)) { block = true; if (v.blocked > 3) backOff = true; break; }
        continue;
      }
      // r9-planes: מטוס שנדחף לאחור — עוצרים לפני השטח שהזנב יגיע אליו בשניות הקרובות (מי שכבר עובר שם — ממשיך ויוצא)
      if (p.phase === 'pushback' && !inPlaneBox(p, v.x, v.z, 2, TAIL) && (inPlaneBox(p, v.x + fx * 7, v.z + fz * 7, 2, TAIL) || inPlaneBox(p, v.x + fx * 14, v.z + fz * 14, 2, TAIL))) { block = true; break; }
      if (inPlaneBox(p, v.x + fx * 7, v.z + fz * 7, 5) || inPlaneBox(p, v.x + fx * 14, v.z + fz * 14, 5)) { block = true; break; }
    }
    if (!block && v.blocked < 8) for (const o of vehicles) {
      if (o === v || o.state === 'gone') continue;
      const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const need = ((VEH[v.kind] || VEH.tug).L + (VEH[o.kind] || VEH.tug).L) * 0.5 + 2.5;
      if (ahead > 0.5 && ahead < need && side < 2.2) { block = true; break; }
    }
    if (block) { vt = 0; v.blocked += dt; } else v.blocked = Math.max(0, v.blocked - dt * 0.5);
    if (backOff) { v.v = 0; v.s = Math.max(0, v.s - 1.2 * dt); const q = sampleAt(P, v.s, _q); v.x = q.x; v.z = q.z; if (v.trail) v.ts = Math.max(0, (v.ts || 0) - 1.2 * dt); return; }
    v.v = vt > v.v ? Math.min(vt, v.v + 1.4 * dt) : Math.max(vt, v.v - 2.2 * dt);
    v.s += v.v * dt;
    const q = sampleAt(P, v.s, _q);
    v.x = q.x; v.z = q.z; v.h = g.rev ? wrapA(q.h + Math.PI) : q.h;
    if (v.trail) v.ts = (v.ts || 0) + v.v * dt;
    if (v.s >= end - 0.06 && v.v < 0.15) {
      if (v.li < v.legs.length - 1) { v.li++; v.s = 0; v.v = 0; }
      else { v.state = 'arrived'; v.v = 0; const f = v.then; v.then = null; if (f) f(v); }
    }
  }
  const TAIL = 14;
  function inPlaneBox(p, x, z, m, tail = 0) {
    const S = shapeOf(p.type), ch = Math.cos(p.heading), sh = Math.sin(p.heading);
    const dx = x - p.nx, dz = z - p.nz, lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch;
    return Math.abs(lx) < S.H + m && lz > S.nz - m && lz < S.nz + S.L + m + tail;
  }
  // r9-planes: האם המטוס, עד סוף הדחיפה, עובר ממש ליד הכלי — לפי הגוף, הכנף והזנב האמיתיים ולא לפי המלבן הרחב.
  // כלי שנסוג עד תחילת הדרך שלו ועומד בפינת המלבן, מחוץ לכל אלה: המטוס ממשיך ראשון. בלי זה שניהם מחכים זה לזה לנצח
  const _w = {};
  function sweeps(p, v) {
    if (p.phase !== 'pushback' || !p.path) return true;
    const S = shapeOf(p.type), end = p.path[p.path.length - 1].s, m = (VEH[v.kind] || VEH.tug).L * (v.scale || 1) / 2 + 1.5;
    for (let k = p.s; ; k = Math.min(end, k + 1.5)) {
      const q = sampleAt(p.path, k, _w), h = q.h + Math.PI, ch = Math.cos(h), sh = Math.sin(h), dx = v.x - (q.x + sh * p.info.mainZ), dz = v.z - (q.z - ch * p.info.mainZ);
      const lx = Math.abs(dx * ch + dz * sh), lz = -dx * sh + dz * ch;
      if (lx < S.R + m && lz > S.nz - m && lz < S.nz + S.L + m) return true;
      if (lx < S.H + m) { const w = Math.min(lx, S.H); if (lz > S.LE(w) - m && lz < S.TE(w) + m) return true; }
      if (lx < S.H * 0.45 + m && lz > S.nz + S.L * 0.78 && lz < S.nz + S.L + m) return true;
      if (k >= end) return false;
    }
  }
  /** ops: האם הדרך של המטוס פנויה מכלים (לדחיפה ולכניסה לעמדה) — כלי בתוך המלבן שלו (חוץ מהגורר שלו) עוצר אותו */
  function clearFor(p) {
    for (const v of vehicles) {
      if (v.state === 'gone' || v.state === 'work' || v.state === 'hooked') continue;
      if (v.kind === 'push' && v.ta && v.ta.plane === p) continue;
      if (v.state === 'drive' && v.v < 0.05 && v.blocked > 20 && !sweeps(p, v)) continue;
      if (inPlaneBox(p, v.x, v.z, 1.5)) return false;
    }
    return true;
  }
  // העגלות של רכבת: לאורך הנתיב מאחורי הטרקטור
  function cartPoses(v, out) {
    out.length = 0;
    if (!v.trail) { // עומדת (חונה בחניון / הופיעה במקום)
      const bx = -Math.sin(v.h), bz = Math.cos(v.h);
      for (let k = 0; k < v.carts.length; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); out.push({ x: v.x + bx * d, z: v.z + bz * d, h: v.h }); }
      return out;
    }
    const T = v.trail, s = T.s0 + (v.ts || 0);
    for (let k = 0; k < v.carts.length; k++) {
      const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap);
      const q = sampleAt(T.pts, Math.max(0, s - d), {});
      out.push({ x: q.x, z: q.z, h: q.h });
    }
    return out;
  }

  // ---------- עובד ----------
  function newWorker(role, x, z, opts = {}) {
    const w = { id: 'GW' + (++serial), role, x, z, y: 0, h: 0, pose: 'stand', path: null, s: 0, t: 0, ph: rand() * 6, gone: false, ...opts };
    workers.push(w);
    return w;
  }
  function walkTo(w, pts, then) {
    const P = [[w.x, w.z], ...pts];
    w.path = mkPath(P, 1.2); w.s = 0; w.pose = 'walk'; w.then = then;
  }
  function stepWorker(w, dt) {
    w.t += dt;
    if (w.follow) { const f = w.follow(w); if (f === false) w.follow = null; }
    if (w.path) {
      const end = w.path[w.path.length - 1].s;
      w.s = Math.min(end, w.s + (w.speed || WALK) * dt);
      const q = sampleAt(w.path, w.s, _q);
      w.x = q.x; w.z = q.z; w.h = q.h;
      if (w.s >= end - 0.01) { w.path = null; w.pose = w.after || 'stand'; w.after = null; const f = w.then; w.then = null; if (f) f(w); }
    }
  }

  // ---------- הסבב ----------
  function begin(p, elapsed) {
    const s = p.stand; if (!s) return;
    const oz = standOriginZ(s, p.type);
    const P = planFor(s, p.type, oz, C);
    const ta = { plane: p, id: p.id, stand: s, type: p.type, P, t: 0, items: P.items.map((q) => ({ ...q, on: false })), events: [], done: {}, ready: false,
      bags: { down: 0, up: 0, nDown: 0, nUp: 0 }, veh: {}, workers: [], pushReq: false, push: null, gone: false };
    tas.set(p.id, ta);
    stats.turnarounds++;
    const pc = pending.get(p.id);
    if (pc) { pending.delete(p.id); ta.player = { name: pc.name, kind: pc.kind }; if (PJ && PJ.plane === p) { PJ.ta = ta; PJ.wait = false; { const q = P.svc[pc.name].pos; PJ.target = { x: q.x, z: q.z, h: q.h }; } PJ.veh.ta = ta; PJ.veh.sv = P.svc[pc.name]; } }
    const nB = 14 + Math.floor(rand() * 10);   // מזוודות (n+n: אותה כמות יורדת ועולה)
    ta.bags.nDown = nB; ta.bags.nUp = nB;
    // לוח הזמנים
    const ev = (at, fn) => ta.events.push({ at, fn });
    ev(1.5, () => rampAgent(ta, 'place'));
    for (const [name, sv] of Object.entries(P.svc)) {
      if (name === 'push' || sv.at == null) continue;
      // היציאה מתוזמנת כך שהכלי יגיע בערך בזמן (הנסיעה מהחניון לוקחת זמן)
      const len = (sv.arrive.pts.length > 1 ? estLen(sv.arrive.pts) : 0);
      const lead = Math.min(sv.at, len / ((VEH[sv.kind] || VEH.tug).v * 0.8));
      ev(sv.at - lead, () => dispatch(ta, name, sv));
    }
    ta.events.sort((a, b) => a.at - b.at);
    // מטוס שכבר חונה בהתחלה: הסבב מתחיל באמצע — מה שכבר היה צריך לעבוד, מופיע במקום ועובד
    if (elapsed > 0) {
      ta.t = elapsed;
      for (const it of ta.items) it.on = true;
      ta.events = ta.events.filter((e) => e.at > elapsed);
      for (const [name, sv] of Object.entries(P.svc)) {
        if (name === 'push' || sv.at == null) continue;
        if (elapsed >= sv.at && elapsed < sv.end - 4) placeWorking(ta, name, sv, elapsed);
        else if (elapsed >= sv.at - 30 && elapsed < sv.at) ta.events.push({ at: elapsed + 0.5, fn: () => dispatch(ta, name, sv) });
        if (elapsed >= sv.end) ta.done[name] = true;
      }
      ta.events.sort((a, b) => a.at - b.at);
      // המזוודות שכבר ירדו/עלו
      const U = P.svc.unload, Ld = P.svc.load;
      if (U && elapsed > U.end) ta.bags.down = ta.bags.nDown;
      if (Ld && elapsed > Ld.end) ta.bags.up = ta.bags.nUp;
    }
  }
  const estLen = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };

  function dispatch(ta, name, sv) {
    if (ta.gone || ta.veh[name] || ta.done[name]) return;
    if (ta.player && ta.player.name === name) return;   // השחקן עושה את השירות הזה (עבודת שירותי קרקע)
    const kind = sv.kind;
    let slot = null;
    if (kind === 'bus') { idleBus.busy++; }
    else if (!(name === 'load')) slot = takeSlot(kind);
    const v = newVehicle(kind, ta, sv, { name, slot });
    ta.veh[name] = v;
    if (name === 'load') { v.carts = [CART_CAP, Math.max(0, ta.bags.nUp - CART_CAP)]; }
    drive(v, legsOf([sv.arrive]), () => startWork(ta, name, v));
  }
  // מצב התחלתי: הכלי כבר במקום ועובד
  function placeWorking(ta, name, sv, elapsed) {
    const kind = sv.kind;
    const slot = kind === 'bus' ? (idleBus.busy++, null) : name === 'load' ? null : takeSlot(kind);
    const v = newVehicle(kind, ta, sv, { name, slot });
    ta.veh[name] = v;
    v.x = sv.pos.x; v.z = sv.pos.z; v.h = sv.pos.h;
    if (kind === 'train') {
      const into = elapsed - sv.at;
      if (name === 'unload') { const n = Math.min(ta.bags.nDown, Math.floor(Math.max(0, into - 8) / CAD)); ta.bags.down = n; v.carts = [Math.min(CART_CAP, n), Math.max(0, n - CART_CAP)]; }
      else { const n = Math.min(ta.bags.nUp, Math.floor(Math.max(0, into - 8) / CAD)); ta.bags.up = n; const left = ta.bags.nUp - n; v.carts = [Math.min(CART_CAP, left), Math.max(0, left - CART_CAP)]; }
    }
    startWork(ta, name, v, true);
  }
  function startWork(ta, name, v, instant) {
    if (ta.gone) { leave(ta, name, v); return; }
    v.state = 'work'; v.t = 0; v.trail = null;
    const sv = v.sv;
    v.x = sv.pos.x; v.z = sv.pos.z; v.h = sv.pos.h;
    if (instant) { v.anim.lift = 1; v.anim.ramp = 1; v.anim.hose = 1; v.anim.doors = 1; }
    // העובדים של הכלי (יורדים מהתא)
    const side = (dx, dz) => { const c = Math.cos(v.h), s = Math.sin(v.h); return [v.x + dx * c - dz * s, v.z + dx * s + dz * c]; };
    // המדרגות הגיעו (מהחניון — דרך ארוכה): אוטובוס ההגעה מחכה להן, וזמן הירידה של הנוסעים נספר מעכשיו
    if (name === 'stairs' && !instant && ta.P.svc.busIn && !ta.done.busIn) ta.P.svc.busIn.end = Math.max(ta.P.svc.busIn.end, ta.t + 60);
    if (v.kind === 'fuel') { const [x, z] = side(-1.9, -VEH.fuel.L * v.scale / 2 + 2.6); v.crew = [newWorker('fuel', x, z, { h: v.h + Math.PI / 2 })]; }
    else if (v.kind === 'cater') { v.crew = [newWorker('cater', v.x, v.z, { attach: v, ax: 0, az: -3.6, h: v.h })]; }
    else if (v.kind === 'belt') {
      const [x, z] = side(1.6, VEH.belt.L / 2 - 0.8);
      v.crew = [newWorker('loader', x, z, { h: v.h + Math.PI / 2 }), newWorker('loader', v.x, v.z, { attach: v, ax: 0.25, az: -VEH.belt.L / 2 + 0.6, onRamp: true, h: v.h })];
    } else if (v.kind === 'train' && sv.hand) {
      const H = sv.hold, d0 = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2, cx = v.x - Math.sin(v.h) * d0, cz = v.z + Math.cos(v.h) * d0;
      v.crew = [newWorker('loader', (cx + H.x) / 2 + 0.6, (cz + H.z) / 2, { h: 1.5 * Math.PI })];
    } else if (v.kind === 'gpu') { const [x, z] = side(-1.4, 0.4); v.crew = [newWorker('ground', x, z, { h: 0 })]; }
    else v.crew = [];
  }
  function leave(ta, name, v) {
    for (const w of v.crew || []) w.gone = true;
    v.crew = [];
    v.state = 'leave'; v.anim.hose = 0;
    const sv = v.sv;
    if (v.kind === 'push' || !sv.leave) { v.state = 'gone'; return; }
    drive(v, legsOf(sv.leave), () => {
      v.state = 'gone';
      if (sv.toDoor) { stats.bagTrainsIn++; emit && emit('airport:bags', { stand: ta.stand.id, plane: ta.id, n: ta.bags.down, dir: 'in', gate: ta.stand.gate || (ta.stand.cargo ? null : 8) }); }  // gate — לסרט הכבודה בטרמינל (המרוחקות → כמו שער 8; מטען — null)
    });
  }

  // ---------- איש הרחבה: סדים וקונוסים ----------
  function rampAgent(ta, mode) {
    const P = ta.P, D = P.staffDoor;
    const w = newWorker('ground', D.x, D.z, { speed: mode === 'place' ? WALK : 2.4 });
    ta.workers.push(w);
    const seq = mode === 'place' ? P.order : P.order.slice().reverse().concat([0, 1]);
    let i = 0;
    const next = () => {
      if (ta.gone && mode === 'place') { walkTo(w, [[D.x, D.z]], () => { w.gone = true; }); return; }
      if (i >= seq.length) {
        if (mode === 'place') walkTo(w, [[D.x, D.z]], () => { w.gone = true; });
        else { ta.cleared = true; w.pose = 'stand'; ta.headset = w; stats.clearWait = Math.round(simT - (ta.tReq || simT)); }
        return;
      }
      const it = ta.items[seq[i++]];
      // ניגשים מבחוץ (לא מתחת לגוף): לנקודה במרחק 0.7 מ' מהפריט
      walkTo(w, [[it.x + (it.x > ta.P.o[0] ? 0.7 : -0.7), it.z]], () => { it.on = mode === 'place'; w.pose = 'bend'; w.t = 0; setTimeoutW(w, 1.2, next); });
    };
    next();
  }
  function setTimeoutW(w, dt, fn) { w.wait = dt; w.waitFn = fn; }

  // ---------- המכוון ----------
  function marshalFor(p) {
    const s = p.stand, oz = standOriginZ(s, p.type);
    const P = planFor(s, p.type, oz, C);
    const w = newWorker('marshal', P.staffDoor.x, P.staffDoor.z, { plane: p });
    walkTo(w, [[P.marshal.x + 1.5, P.marshal.z + 0.5], [P.marshal.x, P.marshal.z]], () => { w.h = Math.PI; w.pose = 'wave'; });
    w.after = 'wave';
    w.home = P.staffDoor; w.noseChock = [P.items[0], P.items[1]];
    return w;
  }

  // ---------- עדכון ----------
  const marshals = new Map();
  function update(dt, planes) {
    simT += dt;
    // שינויי שלב במטוסים
    for (const p of planes) {
      const prev = seen.get(p.id);
      if (prev !== p.phase) {
        seen.set(p.id, p.phase);
        if (p.phase === 'docking' && p.stand) begin(p, 0);
        else if (p.phase === 'parked' && prev === undefined && p.stand) begin(p, p.t);
        if (p.phase === 'undock') onUndock(p);
        if (p.phase === 'start') onPushEnd(p);
      }
      // המכוון: כשהמטוס מתקרב לעמדה (פחות מ-170 מ' בנתיב)
      if (p.phase === 'taxi_in' && p.stand && !marshals.has(p.id) && p.path) {
        const left = p.path[p.path.length - 1].s - p.s;
        if (left < 170) marshals.set(p.id, marshalFor(p));
      }
    }
    // המכוון: שלבי הסימון
    for (const [id, w] of marshals) {
      const p = w.plane;
      if (w.gone) { marshals.delete(id); continue; }
      if (w.stage === 'chock' || w.stage === 'home') continue;
      if (p.phase === 'taxi_in' && p.path) { const left = p.path[p.path.length - 1].s - p.s; if (!w.path) w.pose = left < 14 ? 'slow' : 'wave'; }
      else if (p.phase === 'docking' || p.phase === 'parked') {
        if (!w.stopT) { w.stopT = simT; w.pose = 'stop'; }
        if (simT - w.stopT > 2.5 && !w.path) {
          w.stage = 'chock';
          const c = w.noseChock[0];
          walkTo(w, [[c.x + 0.8, c.z - 1.2], [c.x + 0.7, c.z]], () => {
            const ta = tas.get(p.id); if (ta) { ta.items[0].on = true; ta.items[1].on = true; }
            w.pose = 'bend'; setTimeoutW(w, 1.5, () => { w.stage = 'home'; walkTo(w, [[w.x + 1.5, w.z - 3], [w.home.x, w.home.z]], () => { w.gone = true; }); });
          });
        }
      } else if (p.phase === 'gone' || !p.stand) { w.gone = true; }
    }
    for (const ta of tas.values()) stepTA(ta, dt);
    for (const v of vehicles) {
      // r9-planes: המטוס שלו הוסר באמצע דחיפה (תחילת משמרת במגדל) — הגורר לא נשאר על הציר וחוסם את כולם
      if (v.kind === 'push' && (v.state === 'push' || v.state === 'hooked' || v.state === 'pivot') && v.ta && v.ta.plane.phase === 'gone') { v.state = 'gone'; continue; }
      if (v.state === 'drive' || v.state === 'leave') { if (v.legs.length && v.state !== 'gone') stepDrive(v, dt, planes); }
      else if (v.state === 'work') stepWork(v, dt);
      else if (v.state === 'push') stepPush(v, dt);
      else if (v.state === 'pivot') stepPivot(v, dt);
    }
    for (const w of workers) {
      if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0) { w.wait = 0; const f = w.waitFn; w.waitFn = null; w.pose = 'stand'; if (f) f(w); } }
      stepWorker(w, dt);
      if (w.attach) { const v = w.attach; const c = Math.cos(v.h), s = Math.sin(v.h); w.x = v.x + w.ax * c - w.az * s; w.z = v.z + w.ax * s + w.az * c; w.h = v.h; if (v.kind === 'cater') w.az = boxZ(v) - 2.45; w.y = w.onRamp ? rampTop(v) : v.kind === 'cater' ? liftY(v) + 1.27 : 0; if (v.state === 'gone' || v.state === 'leave') w.gone = true; }
    }
    // מנקים
    for (let i = vehicles.length - 1; i >= 0; i--) {
      const v = vehicles[i];
      if (v.state === 'gone') { freeSlot(v.slot); if (v.kind === 'bus') idleBus.busy = Math.max(0, idleBus.busy - 1); if (v.ta && v.ta.veh[v.name] === v) v.ta.veh[v.name] = null; vehicles.splice(i, 1); }
    }
    for (let i = workers.length - 1; i >= 0; i--) if (workers[i].gone) workers.splice(i, 1);
    for (const ta of tas.values()) if (ta.gone && !Object.values(ta.veh).some(Boolean) && !ta.workers.some((w) => !w.gone)) tas.delete(ta.id);
  }

  function stepTA(ta, dt) {
    if (ta.gone) return;
    const p = ta.plane;
    if (p.phase === 'parked' || p.phase === 'docking') ta.t += dt;
    while (ta.events.length && ta.events[0].at <= ta.t) ta.events.shift().fn();
    // סיום עבודה של כל כלי לפי הלוח (המזוודות — כשהעגלה התמלאה/התרוקנה)
    // הרשימה קבועה לכל סבב (planFor) — Object.entries פעם אחת, לא בכל צעד
    const E = ta.svcE || (ta.svcE = Object.entries(ta.P.svc));
    for (let i = 0; i < E.length; i++) {
      const name = E[i][0], sv = E[i][1];
      const v = ta.veh[name];
      if (!v || v.state !== 'work' || sv.end == null) continue;
      let done = ta.t >= sv.end;
      if (name === 'unload') done = done && ta.bags.down >= ta.bags.nDown;
      if (name === 'load') done = ta.bags.up >= ta.bags.nUp && ta.t >= sv.at + 10;
      if (v.kind === 'bus') done = done && v.pax != null && v.sent >= v.pax;   // מחכים שכל הנוסעים ירדו/עלו
      if (name === 'belt') done = done && (ta.done.load || ta.t > sv.end + 40) && !(ta.veh.load && ta.veh.load.state === 'work');
      if (!done) continue;
      if (v.kind === 'cater' || v.kind === 'belt') {   // קודם מורידים את התא / המסוע
        if (!v.lowering) { v.lowering = true; continue; }
        if ((v.kind === 'cater' ? v.anim.lift : v.anim.ramp) > 0.001) continue;
      }
      {
        ta.done[name] = true;
        if (name === 'fuel') stats.fuelled++;
        if (name === 'cater') stats.catered++;
        leave(ta, name, v);
      }
    }
    // מוכן לדחיפה: כל השירותים גמרו (חוץ מחשמל) והזמן עבר
    if (!ta.ready) {
      let busy = false;
      for (let i = 0; i < E.length && !busy; i++) { const n = E[i][0]; busy = n !== 'push' && n !== 'gpu' && E[i][1].at != null && !ta.done[n]; }
      if (!busy && ta.t >= ta.P.S.dwell - 10) ta.ready = true;
    }
  }
  const liftY = (v) => v.anim.lift * (v.sv.lift || 0);
  // תא הקייטרינג: מאחורי תא הנהג; כשהוא מעל גובה התא (‎> 1 מ') הוא נשלף קדימה עד שהבמה נוגעת בדלת
  const boxZ = (v) => { const k = Math.max(0, Math.min(1, (liftY(v) - 1.05) / Math.max(0.05, (v.sv.lift || 0) - 1.05))); return 0.95 - 2.25 * k * k * (3 - 2 * k); };
  function rampAngle(v) { const top = (v.sv.sill || 2) - 0.95; return Math.asin(Math.min(0.6, Math.max(0, top) / (VEH.belt.L - 0.3))); }
  const rampTop = (v) => 0.95 + Math.sin(rampAngle(v) * v.anim.ramp) * (VEH.belt.L - 0.6);

  function stepWork(v, dt) {
    v.t += dt;
    const ta = v.ta, sv = v.sv;
    const up = (k, rate) => { v.anim[k] = v.lowering ? Math.max(0, v.anim[k] - rate * dt) : Math.min(1, v.anim[k] + rate * dt); };
    if (v.kind === 'belt') up('ramp', 0.3);
    else if (v.kind === 'cater') { if (v.t > 2 || v.lowering) up('lift', 0.13); }
    else if (v.kind === 'fuel') { if (v.t > 6) v.anim.hose = Math.min(1, v.anim.hose + dt / 4); }
    else if (v.kind === 'stairs') up('lift', 0.5);
    else if (v.kind === 'gpu') { if (v.t > 3) v.anim.hose = Math.min(1, v.anim.hose + dt / 3); }
    else if (v.kind === 'bus') stepBus(v, dt);
    else if (v.kind === 'train') stepBags(v, dt);
    void ta; void sv;
  }
  // המזוודות: פריקה — מהבטן במורד המסוע אל העגלה; העמסה — מהעגלה במעלה המסוע אל הבטן (או ביד באזוריים)
  function stepBags(v, dt) {
    const ta = v.ta, belt = ta.veh.belt, hand = v.sv.hand;
    const beltOk = hand || (belt && belt.state === 'work' && belt.anim.ramp >= 0.99 && !belt.lowering);
    if (!beltOk || v.t < 3) return;
    v.bt = (v.bt || 0) + dt;
    const flight = hand ? 1.2 : BELT_T;
    if (v.name === 'unload') {
      // מזוודה יוצאת מהבטן כל CAD שניות; מגיעה לעגלה אחרי flight
      if (!v.flying) v.flying = [];
      if (ta.bags.down + v.flying.length < ta.bags.nDown && v.bt >= CAD) { v.bt = 0; v.flying.push({ t: 0, c: Math.floor(rand() * BAG_COLORS.length) }); }
      for (const b of v.flying) b.t += dt;
      while (v.flying.length && v.flying[0].t >= flight + 0.6) {
        v.flying.shift(); ta.bags.down++; stats.bagsDown++;
        const k = v.carts[0] < CART_CAP ? 0 : 1; v.carts[k]++;
      }
    } else {
      if (!v.flying) v.flying = [];
      const left = v.carts[0] + v.carts[1];
      if (left > 0 && v.bt >= CAD) { v.bt = 0; const k = v.carts[1] > 0 ? 1 : 0; v.carts[k]--; v.flying.push({ t: 0, c: Math.floor(rand() * BAG_COLORS.length) }); }
      for (const b of v.flying) b.t += dt;
      while (v.flying.length && v.flying[0].t >= flight + 0.6) { v.flying.shift(); ta.bags.up++; stats.bagsUp++; }
    }
  }
  // האוטובוס: נוסעים יורדים במדרגות והולכים לאוטובוס (הגעה), או מהאוטובוס במעלה המדרגות (יציאה)
  function stepBus(v, dt) {
    const ta = v.ta, st = ta.veh.stairs;
    v.anim.doors = Math.min(1, v.anim.doors + dt / 1.5);
    if (!st || st.state !== 'work' || st.anim.lift < 0.99) return;
    if (v.pax == null) { v.pax = 8 + Math.floor(rand() * 7); v.sent = 0; v.pt = 0; }
    v.pt += dt;
    if (v.sent < v.pax && v.pt >= 1.4 && ta.t < v.sv.end - 12) {
      v.pt = 0; v.sent++;
      const D = st.sv.door, foot = { x: st.x - Math.sin(st.h) * (VEH.stairs.L / 2 + 0.6), z: st.z + Math.cos(st.h) * (VEH.stairs.L / 2 + 0.6) };
      const B = v.sv.door;
      if (v.sv.dir === 'in') {
        const w = newWorker('pax', D.x - 0.4, D.z, { y: D.y, look: v.sent });
        walkTo(w, [[foot.x, foot.z], [B.x, B.z]], () => { w.gone = true; stats.paxDown++; });
        w.stairs = { x0: D.x, x1: foot.x, y0: D.y };
      } else {
        const w = newWorker('pax', B.x, B.z, { look: v.sent + 20 });
        walkTo(w, [[foot.x, foot.z], [D.x - 0.4, D.z]], () => { w.gone = true; stats.paxUp++; });
        w.stairs = { x0: D.x, x1: foot.x, y0: D.y };
      }
    }
  }

  // ---------- הדחיפה ----------
  /** ops: המטוס נבחר להמראה — שולחים גורר (מחזיר true אם צריך לחכות לו) */
  function requestPush(p) {
    const ta = tas.get(p.id);
    if (!ta || ta.pushReq) return !!ta;
    ta.pushReq = true; ta.tReq = simT;
    if (ta.player && ta.player.name === 'push') { rampAgent(ta, 'clear'); return true; }   // הגורר — של השחקן
    sendTug(ta);
    // איש הרחבה אוסף את הסדים והקונוסים (אחרון — סד האף)
    rampAgent(ta, 'clear');
    return true;
  }
  function sendTug(ta) {
    const sv = ta.P.svc.push;
    const slot = takeSlot('push');
    const v = newVehicle('push', ta, sv, { name: 'push', slot });
    ta.veh.push = v; ta.push = v;
    drive(v, legsOf([sv.arrive]), () => { v.state = 'pivot'; v.t = 0; v.p0 = { x: v.x, z: v.z, h: v.h }; });
  }
  function stepPivot(v, dt) {
    v.t += dt;
    const k = Math.min(1, v.t / 4), e = k * k * (3 - 2 * k), P = v.sv.pos, a = v.p0;
    v.x = a.x + (P.x - a.x) * e; v.z = a.z + (P.z - a.z) * e - Math.sin(Math.PI * e) * 0.8;
    v.h = wrapA(a.h + dAng(a.h, P.h) * e);
    if (k >= 1) { v.state = 'hooked'; v.t = 0; if (v.ta) stats.hookWait = Math.round(simT - v.ta.tReq); }
  }
  /** ops: הגורר מחובר והסדים נאספו — אפשר להתחיל */
  function pushReady(p) {
    const ta = tas.get(p.id);
    if (!ta) return true;
    if (ta.player && ta.player.name === 'push') return !!(PJ && PJ.ta === ta && PJ.phase === 'hooked' && ta.cleared);
    return !!(ta.push && ta.push.state === 'hooked' && ta.cleared);
  }
  function ready(p) { const ta = tas.get(p.id); return !ta || ta.ready; }
  /** לוח הטיסות: בעוד כמה שניות הסבב בעמדה צפוי להיגמר (0 — מוכן) */
  function readyIn(p) { const ta = tas.get(p.id); if (!ta || ta.ready) return 0; return Math.max(5, ta.P.S.dwell - ta.t); }
  function onUndock(p) {
    const ta = tas.get(p.id); if (!ta) return;
    // מי שעוד ליד המטוס — יוצא (חשמל, ומה שלא סיים)
    for (const [name, v] of Object.entries(ta.veh)) if (v && name !== 'push' && (v.state === 'work')) { ta.done[name] = true; leave(ta, name, v); }
    for (const it of ta.items) it.on = false;
    if (ta.push && (ta.push.state === 'hooked' || ta.push.state === 'pivot' || ta.push.state === 'drive')) { const v = ta.push; v.state = 'push'; v.legs = []; }
    // איש עם אוזניות הולך ליד האף בזמן הדחיפה
    const w = ta.headset;
    if (w && !w.gone) w.follow = (me) => {
      const v = PJ && PJ.ta === ta && PJ.kind === 'push' ? PJ.veh : ta.push; if (!v || (v.state !== 'push' && !v.player)) return false;
      const c = Math.cos(v.h), s = Math.sin(v.h);
      me.x = v.x + 2.6 * c + 1.0 * s; me.z = v.z + 2.6 * s - 1.0 * c; me.h = v.h; me.pose = p.phase === 'pushback' && p.v > 0.1 ? 'walk' : 'stand';
      return true;
    };
  }
  function stepPush(v, dt) {
    const p = v.ta.plane;
    v.t += dt;
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    if (!v.detach) {
      v.x = p.nx + fx * v.sv.off; v.z = p.nz + fz * v.sv.off; v.h = wrapA(p.heading + Math.PI);
      return;
    }
    // ניתוק: רוורס 5 מ' (הרחק מהמטוס), סיבוב במקום, ונסיעה צפונה אל כביש השירות ומשם לחניון
    v.dt2 = (v.dt2 || 0) + dt;
    if (v.dt2 < 3) { const sp = 1.6 * Math.min(1, v.dt2); v.x += fx * sp * dt; v.z += fz * sp * dt; return; }
    if (!v.legs.length) {
      v.state = 'pivot2';
      const x0 = v.x, z0 = v.z;
      v.legs = legsOf([{ pts: [[x0, z0 - 1], [x0, ZR], [C.gate.x - 6, ZR]], r: 5 }]);
      v.p0 = { x: x0, z: z0, h: v.h };
      v.t = 0;
      stats.pushes++;
    }
  }
  function onPushEnd(p) {
    const ta0 = tas.get(p.id);
    // המטוס יצא בלי הגורר של השחקן (הדחיפה כבר התחילה לפני שלקחו את העבודה) — לא נחשב שהוא דחף
    if (ta0 && PJ && PJ.ta === ta0 && PJ.kind === 'push') { if (PJ.phase === 'hooked') { PJ.phase = 'done'; stats.playerJobs++; } else PJ.phase = 'lost'; stats.pushes++; ta0.gone = true; const w = ta0.headset; if (w && !w.gone) { w.follow = null; walkTo(w, [[w.x, ZR - 2], [ta0.P.staffDoor.x, ta0.P.staffDoor.z]], () => { w.gone = true; }); } return; }
    const ta = ta0; if (!ta || !ta.push) return;
    ta.push.detach = true;
    const w = ta.headset;
    if (w && !w.gone) { w.follow = null; const D = ta.P.staffDoor; setTimeoutW(w, 4, () => walkTo(w, [[w.x, ZR - 2], [D.x + 2, ZR - 2], [D.x, D.z]], () => { w.gone = true; })); }
    ta.gone = true;   // העמדה התפנתה
  }
  // סיבוב במקום אחרי הניתוק, ואז נסיעה
  const _pivot2 = (v, dt) => {
    v.t += dt;
    const k = Math.min(1, v.t / 3), a = v.p0, q = v.legs[0].path[0];
    v.h = wrapA(a.h + dAng(a.h, q.h) * k);
    if (k >= 1) { v.state = 'leave'; v.li = 0; v.s = 0; v.v = 0; v.then = () => { v.state = 'gone'; }; }
  };

  // ---------- עבודת "שירותי קרקע": השחקן נוהג באחד הכלים ----------
  // claim(kind) — בוחר מטוס אמיתי שצריך עכשיו את השירות ושומר אותו לשחקן (הכלי האוטומטי לא נשלח):
  //   'fuel' — לתדלק (המכלית מול הכנף), 'bags' — לפרוק מזוודות לעגלות ולהביא לדלת הכבודה, 'push' — לדחוף מטוס מהשער.
  // player(pose) — בכל צעד מהמשימה: { x, z, h, v } של הרכב של השחקן; מחזיר { phase, pct, target, pose? }.
  //   phase: 'drive' (לנסוע ליעד) → 'work' (תדלוק / פריקה) → 'deliver' (מזוודות לדלת) / 'wait' (הגורר מחכה לאישור)
  //   → 'hooked' (הגורר צמוד לגלגל האף — pose: איפה הרכב צריך להיות) → 'done'.  release() — ביטול (הכלי האוטומטי חוזר לעבודה).
  let PJ = null;
  const pending = new Map();   // plane.id → { name, kind } — שירות שהשחקן לקח למטוס שעוד לא הגיע לעמדה
  const KIND_OF = { fuel: 'fuel', bags: 'train', push: 'push' };
  // opts.now — רק מה שקורה בקרוב: מטוס חונה, או כזה שכבר נוחת / מסיע לעמדה (עד ~2.5 דקות; לא אחד שעוד בגישה).
  //   r8-story-c: "רק חונה" השאיר לשחקן כמעט תמיד דחיפה — מטוס מגיע כל ~5.5 דקות, והכלי האוטומטי יוצא אליו מיד
  const onRoad = (v) => v.state === 'drive' && v.z > ZR - 4;   // הכלי האוטומטי עוד בכביש השירות — אפשר להחזיר אותו לחניון
  function claim(kind, opts) {
    if (PJ) release();
    const name = kind === 'bags' ? 'unload' : kind;
    let best = null;
    for (const ta of tas.values()) {
      if (ta.gone || ta.player || ta.done[name]) continue;
      const p = ta.plane;
      if (kind === 'push') {
        if (p.phase !== 'parked' || !ta.ready) continue;
        if (ta.push && ta.push.state !== 'drive' && ta.push.state !== 'pivot' && ta.push.state !== 'hooked') continue;
        const sc = (ta.pushReq ? 1e6 : 0) + p.t;   // מי שכבר ממתין לגורר — קודם
        if (!best || sc > best.sc) best = { ta, sc };
        continue;
      }
      const sv = ta.P.svc[name]; if (!sv || (ta.veh[name] && !onRoad(ta.veh[name]))) continue;
      if (p.phase !== 'parked' && p.phase !== 'docking') continue;
      const wait = sv.at - ta.t;              // עוד כמה שנ׳ השירות מתחיל
      if (wait < -20 || wait > 260) continue;
      const sc = -Math.abs(wait - 60);
      if (!best || sc > best.sc) best = { ta, sc };
    }
    // אין מטוס חונה שצריך את השירות עכשיו — מטוס שבדרך לעמדה (בגישה / בהסעה): השחקן מחכה לו ליד העמדה
    if (!best && kind !== 'push' && lastPlanes) {
      const soon = opts && opts.now ? ['flare', 'rollout', 'taxi_in'] : ['approach', 'flare', 'rollout', 'taxi_in'];
      let arr = null;
      for (const p of lastPlanes) {
        if (!p.stand || tas.has(p.id) || !soon.includes(p.phase)) continue;
        if (pending.has(p.id)) continue;
        const P0 = planFor(p.stand, p.type, standOriginZ(p.stand, p.type), C);
        if (!P0.svc[name]) continue;
        const sc = p.phase === 'taxi_in' ? 3 : p.phase === 'approach' ? 1 : 2;
        if (!arr || sc > arr.sc) arr = { p, P0, sc };
      }
      if (!arr) return null;
      const sv0 = arr.P0.svc[name], pos0 = sv0.pos;
      pending.set(arr.p.id, { name, kind });
      PJ = { kind, name, ta: null, plane: arr.p, phase: 'drive', t: 0, target: { ...(sv0.wait || { x: pos0.x, z: pos0.z, h: pos0.h }) }, veh: null, trail: [], pct: 0, wait: true };
      PJ.veh = { id: 'GP' + (++serial), kind: KIND_OF[kind], player: true, ta: null, sv: sv0, name, legs: [], x: pos0.x, z: pos0.z, h: pos0.h, v: 0, state: 'player', anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: kind === 'bags' ? [0, 0] : [], scale: sv0.scale || 1, crew: [], t: 0 };
      const s0 = arr.p.stand;
      return { kind, plane: arr.p.id, type: arr.p.type, stand: s0.id, standName: s0.name, gate: s0.gate || null, target: { ...PJ.target }, arriving: true,
        door: { x: C.bagDoor.x, z: C.bagDoor.z + 3 }, depot: { x: C.gate.x, z: C.gate.z - 18, h: Math.PI } };
    }
    if (!best) return null;
    const ta = best.ta, sv = ta.P.svc[name];
    // הכלי האוטומטי שכבר בדרך — חוזר לחניון דרך כביש השירות
    const old = ta.veh[name]; if (old) { if (kind === 'push') ta.push = null; ta.veh[name] = null; old.ta = null; old.state = 'leave'; drive(old, legsOf([{ pts: [[old.x, old.z], [old.x, ZR], [C.gate.x - 6, ZR]], r: 4 }]), () => { old.state = 'gone'; }); }
    ta.player = { name, kind };
    // דחיפה: הסדים והקונוסים נאספים כבר עכשיו, ולא רק כשהמגדל בוחר את המטוס — השחקן לא מחכה מחובר
    if (kind === 'push' && !ta.pushReq) { ta.pushReq = true; ta.tReq = simT; rampAgent(ta, 'clear'); }
    const pos = sv.pos;
    PJ = { kind, name, ta, phase: kind === 'push' && !ta.pushReq ? 'drive' : 'drive', t: 0, target: { x: pos.x, z: pos.z, h: pos.h }, veh: null, trail: [], pct: 0 };
    const veh = { id: 'GP' + (++serial), kind: KIND_OF[kind], player: true, ta, sv, name, legs: [], x: pos.x, z: pos.z, h: pos.h, v: 0, state: 'player', anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: kind === 'bags' ? [0, 0] : [], scale: sv.scale || 1, crew: [], t: 0 };
    PJ.veh = veh;
    const s = ta.stand;
    return { kind, plane: ta.id, type: ta.type, stand: s.id, standName: s.name, gate: s.gate || null, target: { ...PJ.target },
      door: { x: C.bagDoor.x, z: C.bagDoor.z + 3 }, depot: { x: C.gate.x, z: C.gate.z - 18, h: Math.PI } };
  }
  function release() {
    if (!PJ) return;
    if (PJ.plane) pending.delete(PJ.plane.id);
    const ta = PJ.ta;
    if (ta && ta.player) {
      ta.player = null;
      // השירות לא נעשה — הכלי האוטומטי יוצא מיד (אם עוד צריך)
      if (!ta.gone && !ta.done[PJ.name] && PJ.name !== 'push') { const sv = ta.P.svc[PJ.name]; if (sv) dispatch(ta, PJ.name, sv); }
      else if (!ta.gone && PJ.name === 'push' && ta.pushReq && !ta.push && ta.plane.phase === 'parked') sendTug(ta);   // השחקן ויתר — גורר אוטומטי בא במקומו
      if (PJ.name === 'unload' && PJ.veh && PJ.veh.carts) { /* המזוודות שכבר ירדו נשארות */ }
    }
    PJ = null;
  }
  function stepPlayer(pose, dt) {
    if (!PJ) return null;
    const P = PJ, v = P.veh, ta = P.ta;
    P.t += dt;
    if (pose && P.phase !== 'hooked') {
      v.x = pose.x; v.z = pose.z; v.h = pose.h; v.v = pose.v || 0;
      // עקבות (לעגלות שנגררות אחרי הטרקטור)
      const last = P.trail[P.trail.length - 1];
      if (!last || Math.hypot(last.x - v.x, last.z - v.z) > 0.4) { P.trail.push({ x: v.x, z: v.z, h: v.h, s: last ? last.s + Math.hypot(last.x - v.x, last.z - v.z) : 0 }); if (P.trail.length > 200) P.trail.shift(); }
      v.trail = { pts: P.trail, s0: 0 }; v.ts = P.trail.length ? P.trail[P.trail.length - 1].s : 0;
    }
    if (!ta) {   // המטוס עוד בדרך לעמדה — מחכים לו (הזמן לא רץ)
      if (!P.plane || P.plane.phase === 'gone' || !P.plane.stand) { P.phase = 'done'; P.lost = true; return { phase: 'lost', pct: 0, target: P.target, plane: P.plane ? P.plane.id : null, planePhase: 'gone', wait: true }; }
      return { phase: P.phase, pct: 0, target: P.target, pose: null, plane: P.plane.id, planePhase: P.plane.phase, wait: true };
    }
    const near = (r, ang) => Math.hypot(v.x - P.target.x, v.z - P.target.z) < r && Math.abs(v.v) < 1.2 && (ang == null || Math.abs(dAng(v.h, P.target.h)) < ang);
    if (P.kind === 'fuel') {
      if (P.phase === 'drive' && near(4, 0.5)) { P.phase = 'work'; P.t = 0; v.state = 'work'; }
      if (P.phase === 'work') {
        if (!near(5.5)) { P.phase = 'drive'; v.anim.hose = 0; v.state = 'player'; }
        else { if (P.t > 3) v.anim.hose = Math.min(1, v.anim.hose + dt / 3); P.pct = Math.min(1, P.t / 24); if (P.pct >= 1) { P.phase = 'done'; v.anim.hose = 0; ta.done.fuel = true; stats.fuelled++; stats.playerJobs++; ta.player = null; } }
      }
    } else if (P.kind === 'bags') {
      if (P.phase === 'drive' && near(4.5)) { P.phase = 'work'; P.t = 0; v.state = 'work'; v.t = 0; v.name = 'unload'; v.sv = ta.P.svc.unload; }
      if (P.phase === 'work') {
        if (!near(6)) { P.phase = 'drive'; v.state = 'player'; }
        else {
          v.t += dt; stepBags(v, dt);
          P.pct = ta.bags.nDown ? ta.bags.down / ta.bags.nDown : 1;
          if (ta.bags.down >= ta.bags.nDown && !(v.flying && v.flying.length)) { P.phase = 'deliver'; v.state = 'player'; ta.done.unload = true; P.target = { x: C.bagDoor.x, z: C.bagDoor.z + 3, h: 0 }; }
        }
      }
      if (P.phase === 'deliver' && Math.hypot(v.x - P.target.x, v.z - P.target.z) < 9) {
        P.phase = 'done'; stats.bagTrainsIn++; stats.playerJobs++; ta.player = null; v.carts = [0, 0];
        emit && emit('airport:bags', { stand: ta.stand.id, plane: ta.id, n: ta.bags.down, dir: 'in', gate: ta.stand.gate || (ta.stand.cargo ? null : 8), player: true });
      }
    } else if (P.kind === 'push') {
      const p = ta.plane;
      const pp = ta.P.svc.push;
      if (P.phase === 'drive' && near(3, 0.6)) { P.phase = 'hooked'; v.state = 'player'; }
      if (P.phase === 'hooked') {
        const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
        v.x = p.nx + fx * pp.off; v.z = p.nz + fz * pp.off; v.h = wrapA(p.heading + Math.PI);
        P.pose = { x: v.x, z: v.z, h: v.h };
      }
      P.pct = p.phase === 'pushback' ? 0.5 : p.phase === 'start' ? 1 : P.phase === 'hooked' ? 0.1 : 0;
    }
    return { phase: P.phase, pct: P.pct, target: P.target, pose: P.pose || null, plane: ta.id, planePhase: ta.plane.phase, wait: false };   // המטוס בעמדה — אפשר להתחיל
  }

  // ---------- ציור: מה יש בעולם עכשיו ----------
  const _carts = [];
  /** visit(cb): cb(type, data) לכל דבר שצריך לצייר. type: 'veh' | 'cart' | 'item' | 'worker' | 'bag' | 'hose' */
  function visit(cb) {
    // חונים בחניון
    for (const s of DEPOT) if (!s.busy) {
      if (s.kind === 'train') { cb('veh', { kind: 'tug', x: s.x, z: s.z, h: s.h }); const bx = -Math.sin(s.h), bz = Math.cos(s.h); for (let k = 0; k < 2; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); cb('cart', { x: s.x + bx * d, z: s.z + bz * d, h: s.h, load: 0 }); } }
      else cb('veh', { kind: s.kind, x: s.x, z: s.z, h: s.h, anim: null, scale: 1 });
    }
    if (!idleBus.busy) cb('veh', { kind: 'bus', x: idleBus.x, z: idleBus.z, h: idleBus.h, anim: null, scale: 1 });
    const list = PJ && PJ.veh && PJ.phase !== 'done' ? [...vehicles, PJ.veh] : vehicles;
    for (const v of list) {
      if (v.state === 'gone') continue;
      if (v.kind === 'train') {
        cb('veh', { kind: 'tug', x: v.x, z: v.z, h: v.h });
        cartPoses(v, _carts);
        for (let k = 0; k < _carts.length; k++) cb('cart', { x: _carts[k].x, z: _carts[k].z, h: _carts[k].h, load: v.carts[k] });
        if (v.flying) for (const b of v.flying) cb('bag', bagPos(v, b, _carts));
      } else {
        cb('veh', { kind: v.kind, x: v.x, z: v.z, h: v.h, anim: v.anim, scale: v.scale, v });
        if (v.kind === 'fuel' && v.anim.hose > 0) {
          const c = Math.cos(v.h), s = Math.sin(v.h), R = v.sv.reel;
          const a = { x: v.x + R.lx * c - R.lz * s, y: 1.05, z: v.z + R.lx * s + R.lz * c };
          cb('hose', { a, b: v.sv.panel, k: v.anim.hose, sag: 0.6, kind: 'fuel' });
        }
        if (v.kind === 'gpu' && v.anim.hose > 0) { const c = Math.cos(v.h), s = Math.sin(v.h); cb('hose', { a: { x: v.x - (-1.5) * s, y: 0.9, z: v.z + (-1.5) * c }, b: v.sv.plug, k: v.anim.hose, sag: 0.9, kind: 'cable' }); }
      }
    }
    for (const ta of tas.values()) for (const it of ta.items) if (it.on) cb('item', it);
    for (const w of workers) if (!w.gone) cb('worker', workerPose(w));
  }
  function bagPos(v, b, carts) {
    const ta = v.ta, hand = v.sv.hand;
    const flight = hand ? 1.2 : BELT_T;
    // u: 0 בראש המסוע (בטן) → 1 ברגל. פריקה: במורד ואז לעגלה; העמסה: מהעגלה לרגל (0.6 שנ׳) ואז במעלה
    const u = v.name === 'load' ? 1 - Math.max(0, Math.min(1, (b.t - 0.6) / flight)) : Math.min(1, b.t / flight);
    const toCart = b.t > flight ? Math.min(1, (b.t - flight) / 0.6) : 0;
    let x, y, z;
    if (hand) {
      const H = v.sv.hold, c0 = carts[0] || { x: v.x, z: v.z };
      const t = v.name === 'load' ? (b.t > 0.6 ? Math.min(1, (b.t - 0.6) / flight) : 0) : Math.min(1, b.t / flight);
      const from = v.name === 'load' ? c0 : H, to = v.name === 'load' ? H : c0;
      x = from.x + (to.x - from.x) * t; z = from.z + (to.z - from.z) * t; y = (from.y || 1.2) + ((to.y || 1.2) - (from.y || 1.2)) * t + Math.sin(Math.PI * t) * 0.7;
      return { x, y, z, h: 0, c: b.c };
    }
    const belt = ta.veh.belt;
    if (!belt) return { x: v.x, y: -50, z: v.z, h: 0, c: b.c };
    const c = Math.cos(belt.h), s = Math.sin(belt.h);
    const ang = rampAngle(belt) * belt.anim.ramp;
    // המסוע: מהרגל (אחורי הכלי, z מקומי ‎+L/2) אל הראש (‎-L/2)
    const foot = VEH.belt.L / 2 - 0.2, len = VEH.belt.L - 0.6;
    const along = foot - (1 - u) * len * Math.cos(ang);
    const yy = 0.95 + (1 - u) * len * Math.sin(ang) + 0.25;
    x = belt.x - along * s; z = belt.z + along * c; y = yy;
    // מהרגל אל העגלה הקרובה
    const pre = v.name === 'load' ? (b.t < 0.6 ? 1 - b.t / 0.6 : 0) : toCart;
    if (pre > 0 && carts[0]) { const q = carts[0]; x += (q.x - x) * pre; z += (q.z - z) * pre; y += (1.2 - y) * pre + Math.sin(Math.PI * pre) * 0.5; }
    return { x, y, z, h: belt.h, c: b.c };
  }
  function workerPose(w) {
    let y = w.y || 0;
    if (w.stairs && w.pose === 'walk') {   // על המדרגות: הגובה יורד/עולה בין הדלת לרגל המדרגות
      const S = w.stairs, k = Math.max(0, Math.min(1, (w.x - S.x1) / ((S.x0 - S.x1) || 1)));
      y = S.y0 * k;
    }
    return { role: w.role, x: w.x, y, z: w.z, h: w.h, pose: w.pose, t: w.t + w.ph, look: w.look || 0 };
  }

  return {
    update(dt, planes) {
      lastPlanes = planes;
      update(dt, planes);
      for (const v of vehicles) if (v.state === 'pivot2') _pivot2(v, dt);
    },
    ready, readyIn, requestPush, pushReady, clearFor, visit, C, depot: DEPOT,
    job: { claim, release, step: stepPlayer, active: () => (PJ ? { kind: PJ.kind, phase: PJ.phase, plane: PJ.ta ? PJ.ta.id : PJ.plane.id, pct: PJ.pct, target: { ...PJ.target }, planePhase: (PJ.ta ? PJ.ta.plane : PJ.plane).phase } : null),
      hooked: () => (PJ && PJ.kind === 'push' && PJ.phase === 'hooked' && PJ.ta.cleared && PJ.ta.plane.phase === 'parked' ? PJ.ta.plane : null),
      /** המטוס p בדרך, והשחקן (me) מחכה לו במקום המסומן מחוץ לכנף — לא עוצרים בגללו */
      expects: (p, me) => !!(PJ && !PJ.ta && PJ.plane === p && Math.hypot(me.x - PJ.target.x, me.z - PJ.target.z) < 7),
      prefer: (p) => !!(PJ && PJ.kind === 'push' && PJ.ta.plane === p) },
    rampAngle, liftY, boxZ,
    counts() {
      const by = {};
      for (const v of vehicles) by[v.kind] = (by[v.kind] || 0) + 1;
      return { vehicles: vehicles.length, workers: workers.length, by, turnarounds: tas.size };
    },
    snapshot() {
      return {
        stats: { ...stats },
        active: vehicles.map((v) => [v.kind, v.state, r1(v.x), r1(v.z)]),
        stands: [...tas.values()].map((ta) => ({ stand: ta.stand.id, plane: ta.id, t: r1(ta.t), ready: ta.ready, done: Object.keys(ta.done).sort(), bags: [ta.bags.down, ta.bags.up, ta.bags.nDown], items: ta.items.filter((i) => i.on).length })),
        workers: workers.length,
      };
    },
    /** לבדיקות: כלים שנכנסו לתוך גוף של מטוס על הקרקע, או (כלים גבוהים) מתחת לכנף שלו — רשימת הפרות */
    audit(planes = lastPlanes) {
      const bad = [];
      const TALL = { fuel: 1, cater: 1, stairs: 1, bus: 1 };
      for (const v of vehicles) {
        if (v.state === 'gone') continue;
        const V = VEH[v.kind] || VEH.tug, hl = V.L * (v.scale || 1) / 2 - 0.15, hw = V.W / 2 - 0.1;
        const c = Math.cos(v.h), s = Math.sin(v.h);
        const pts = [];
        for (const [a, b] of [[0, 0], [hw, hl], [-hw, hl], [hw, -hl], [-hw, -hl], [0, hl], [0, -hl], [hw, 0], [-hw, 0]]) pts.push([v.x + a * c - b * s, v.z + a * s + b * c]);
        for (const p of planes) {
          if (p.phase === 'gone' || p.y - L.ground > 4) continue;
          const S = shapeOf(p.type), ch = Math.cos(p.heading), sh = Math.sin(p.heading);
          for (const [x, z] of pts) {
            const dx = x - p.nx, dz = z - p.nz, lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch;
            let hit = null;
            if (Math.abs(lx) < S.R - 0.05 && lz > S.nz + 0.3 && lz < S.nz + S.L - 0.5) hit = 'גוף';
            else if (TALL[v.kind] && Math.abs(lx) > S.R && Math.abs(lx) < S.H && lz > S.LE(lx) + 0.2 && lz < S.TE(lx) - 0.2 && !S.E.high && S.wingY(lx) < 4.5) hit = 'כנף';
            if (hit) { bad.push({ v: v.kind + ':' + (v.name || ''), state: v.state, plane: p.id, phase: p.phase, hit, x: r1(x), z: r1(z) }); break; }
          }
        }
      }
      return bad;
    },
    /** לבדיקות: כל הכלים והעובדים עם המיקום */
    debug() {
      return {
        vehicles: vehicles.map((v) => ({ id: v.id, kind: v.kind, name: v.name, state: v.state, x: v.x, z: v.z, h: v.h, stand: v.ta ? v.ta.stand.id : null, L: (VEH[v.kind] || VEH.tug).L * (v.scale || 1), W: (VEH[v.kind] || VEH.tug).W, anim: { ...v.anim }, carts: v.carts.slice(), flying: v.flying ? v.flying.length : 0 })),
        workers: workers.map((w) => ({ role: w.role, x: w.x, z: w.z, y: w.y || 0, pose: w.pose })),
        items: [...tas.values()].reduce((n, ta) => n + ta.items.filter((i) => i.on).length, 0),
      };
    },
  };
}

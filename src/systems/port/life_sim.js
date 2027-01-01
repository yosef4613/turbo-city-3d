// החיים בנמל — החישוב בלבד, בלי THREE (גם ל-tests/port/life.mjs ב-node): המחסומים בשערים, המלגזות, והעובדים.
// הציור והצליל — life.js, הדגמים — life_mesh.js, מה שעומד במקום — city/portyard.js. רץ רק כשהשחקן ליד הנמל (life.js).
import { GATES, SOUTH } from './plan.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- המחסומים ----------
/** הציר של המוט (מצפון לנתיב), אורך המוט, והגובה */
export const ARM = { y: 1.02, len: (g) => 2 * g.hw + 0.15, z: (g) => g.z - g.hw - 0.4 };
/** הרמזור: כמה מצפון לציר המוט, וגובה המרכז שלו */
export const LIGHT = { dz: 0.55, y: 2.5 };
/** הביתנים: אחד לכל שער, ואחד משותף לשני השערים הדרומיים (ביניהם). דרומית לכל נתיב נשאר פנוי — שם חותכים הנגררים */
export const BOOTHS = [
  { id: 'in', x: 1285, z: ARM.z(GATES[0]) - 1.75 }, { id: 'out', x: 1285, z: ARM.z(GATES[1]) - 1.75 }, { id: 's', x: 1285, z: (SOUTH.zin + SOUTH.zout) / 2 + 0.05 },
];
const OPEN_S = 1.25, CLOSE_S = 2.4, HOLD = 1.2, SEE = 31;

/** משאית t צריכה את השער g פתוח? מהרגע שהיא מתקרבת (עוד מהפנייה ברחוב) ועד שהזנב עבר */
export function wantsGate(g, t) {
  if (t.hid || t.mode === 'go' || t.mode === 'back') return false; // בכביש — עוד לא פונה לנמל
  const L = t.len || 8.4, s = (t.x - g.x) * g.dir, dz = Math.abs(t.z - g.z);
  if (s > L + 1 || s < -SEE) return false;
  return dz < (s < -8 && g.dir < 0 ? 13 : 3.4); // נכנסים: מגיעים מהרחוב, מהצד
}
function createGates(road) {
  const gates = GATES.map((g) => ({ g, a: 0, hold: 0, want: false }));
  let px = NaN, pz = 0, vx = 0, vz = 0;
  return {
    gates,
    step(dt, car, snap) {
      // רכב השחקן: לפי המהירות שלו — איפה הוא יהיה בשתיים וחצי השניות הקרובות
      if (car) { if (px === px && dt > 0) { const k = Math.min(1, dt * 8); vx += ((car.x - px) / dt - vx) * k; vz += ((car.z - pz) / dt - vz) * k; if (vx * vx + vz * vz > 6400) vx = vz = 0; } px = car.x; pz = car.z; } else { px = NaN; vx = vz = 0; }
      const T = road.trucks;
      for (const q of gates) {
        const g = q.g;
        let want = false;
        for (let i = 0; i < T.length && !want; i++) want = wantsGate(g, T[i]);
        if (car && !want) for (let s = 0; s <= 2.5; s += 0.25) if (Math.abs(car.x + vx * s - g.x) < 7.5 && Math.abs(car.z + vz * s - g.z) < g.hw + 2) { want = true; break; }
        q.want = want;
        if (want) q.hold = HOLD; else if (q.hold > 0) q.hold -= dt;
        const up = q.hold > 0;
        q.a = snap ? (up ? 1 : 0) : clamp(q.a + (up ? dt / OPEN_S : -dt / CLOSE_S), 0, 1);
      }
    },
  };
}

// ---------- המלגזות: בין שתי עמדות של משטחים ברצועה הפנויה ממזרח לגושי המכולות. תמיד עמוסות — מביאה אחד ומחזירה אחר ----------
// ראשית המלגזה = הסרן הקדמי (הזנב מתנדנד בפנייה); העמדות ממזרח, והמלגזה ניגשת אליהן כשהיא פונה מזרחה.
export const FK = { X0: 1278.6, inn: 1.6, R: 2.8, load: 1.08, tail: 1.95, hw: 0.62 };
const Xa = FK.X0 - FK.inn, XL = Xa - FK.R;
/** המלגזות: שלוש עמדות בכל קצה [z, גובה]. כל אחת ברצועה משלה, רחוק מנתיבי המשאיות (z 2597.5,
 *  2767.5 ו-2974), מהמגרש של משמרת המלגזה (missions/jobs/port.js FORK: x 1248–1286.5, z 2684–2766) ומהמנוף של m27 (z 2790–2802) */
export const RUNS = [
  { a: [[2611, 0], [2613.2, 1.1], [2615.4, 0]], b: [[2660, 0], [2662.2, 1.1], [2664.4, 0]] },
  { a: [[2816, 0], [2818.2, 1.1], [2820.4, 0]], b: [[2866, 1.1], [2868.2, 0], [2870.4, 0]] },
  { a: [[2889.6, 0], [2891.8, 1.1], [2894, 0]], b: [[2944, 0], [2946.2, 1.1], [2948.4, 0]] },
];
export const PALLET_X = FK.X0 + FK.load;
function createForklifts() {
  const list = RUNS.map((r, i) => {
    const side = (q, k0) => q.map(([z, y], k) => ({ z, y, pal: k === k0 ? null : { x: PALLET_X, y, z, h: Math.PI / 2, kind: (i * 2 + k + k0) % 3, t: k } }));
    const f = { i, A: side(r.a, 0), B: side(r.b, 1), pals: [], from: null, to: null, atA: i % 2 === 0, d: 1, ph: 0, u: 0, w: 0, v: 0, x: FK.X0, z: 0, h: Math.PI / 2, fork: 0.15, pal: null, drop: false, stop: false, back: false };
    for (const s of [...f.A, ...f.B]) if (s.pal) f.pals.push(s.pal);
    f.from = f.atA ? f.A[0] : f.B[1]; f.z = f.from.z; next(f);
    return f;
  });
  function oldest(S) { let b = null; for (const s of S) if (s.pal && (!b || s.pal.t < b.pal.t)) b = s; return b; }
  function empty(S) { for (const s of S) if (!s.pal) return s; return null; }
  /** היעד הבא: עם משטח — עמדה ריקה בקצה השני; בלי — המשטח הוותיק בקצה הזה. d — לאן החרטום פונה בקטע הישר (1 דרומה) */
  function next(f) {
    f.drop = !!f.pal;
    if (f.drop) f.atA = !f.atA;
    f.to = (f.drop ? empty : oldest)(f.atA ? f.A : f.B); f.d = f.atA ? -1 : 1;
    f.ph = 0; f.u = 0; f.w = 0;
  }
  let clock = 10;
  const lenOf = (f) => (f.ph === 0 || f.ph === 4 ? FK.inn : f.ph === 1 || f.ph === 3 ? FK.R * Math.PI / 2 : Math.abs(f.to.z - f.from.z));
  function pose(f) {
    const L = lenOf(f) || 1, t = f.u / L, d = f.d;
    if (f.ph === 0) { f.x = FK.X0 - f.u; f.z = f.from.z; f.h = Math.PI / 2; f.back = true; } else if (f.ph === 1 || f.ph === 3) {
      const th = (f.ph === 1 ? t : 1 - t) * Math.PI / 2, zc = (f.ph === 1 ? f.from.z : f.to.z) - d * FK.R;
      f.x = Xa - FK.R * Math.sin(th); f.z = zc + d * FK.R * Math.cos(th); f.h = Math.PI / 2 + d * th; f.back = f.ph === 1;
    } else if (f.ph === 2) { f.x = XL; f.z = f.from.z + (f.to.z - f.from.z) * t - d * FK.R; f.h = d > 0 ? Math.PI : 0; f.back = (f.to.z - f.from.z) * d < 0; } else { f.x = Xa + (f.ph === 4 ? f.u : FK.inn); f.z = f.to.z; f.h = Math.PI / 2; f.back = false; }
  }
  for (const f of list) pose(f);
  const forkTo = (f, y, dt) => { const d = y - f.fork, s = 0.55 * dt; if (Math.abs(d) <= s) { f.fork = y; return true; } f.fork += Math.sign(d) * s; return false; };
  const high = (f) => f.to.y + (f.drop ? 0.22 : 0.06); // גובה השיניים בכניסה לעמדה
  // השחקן (ברגל או ברכב) בדרך: לפי כיוון הנסיעה, או צמוד לדופן
  function blocked(f, pl) {
    if (!pl) return false;
    const s = f.back ? -1 : 1, fx = Math.sin(f.h), fz = -Math.cos(f.h), cx = f.x - fx * 0.3, cz = f.z - fz * 0.3, dx = pl.x - cx, dz = pl.z - cz;
    const al = (dx * fx + dz * fz) * s, la = Math.abs(dz * fx - dx * fz), pad = pl.half || 0;
    return (al > -1.6 && al < 6.4 + pad && la < 1.7 + pad) || dx * dx + dz * dz < (2.7 + pad) ** 2;
  }
  function step(f, dt, pl) {
    f.stop = blocked(f, pl);
    const mv = f.ph < 5, busy = f.pal ? 0.28 : 0.15;
    let vm = f.ph === 2 ? (f.back ? 1.6 : 2.9) : f.ph === 0 || f.ph === 4 ? 0.9 : 1.5;
    if (f.stop) vm = 0;
    let go = true;
    if (f.ph === 1 || f.ph === 2) forkTo(f, busy, f.stop ? 0 : dt);
    else if (f.ph === 3) { if (f.u > lenOf(f) * 0.6) forkTo(f, high(f), dt); } else if (f.ph === 4) go = forkTo(f, high(f), dt); // נכנסים רק כשהשיניים בגובה
    if (mv) {
      const left = lenOf(f) - f.u;
      if (f.ph === 2 || f.ph === 4) vm = Math.min(vm, 0.35 + left * 0.8);
      if (!go) vm = 0;
      f.v += clamp(vm - f.v, -3.2 * dt, 1.1 * dt); if (f.v < 0) f.v = 0;
      f.u += f.v * dt;
      while (f.ph < 5 && f.u >= lenOf(f)) { f.u -= lenOf(f); f.ph++; }
      if (f.ph === 5) { f.u = 0; f.w = 0; f.v = 0; }
      pose(f);
    } else { // מרימים או מניחים
      f.v = 0; f.w += dt;
      if (f.w > 0.5) {
        const stow = f.to;
        if (!f.drop) { if (!f.pal) { f.pal = stow.pal; stow.pal = null; } if (forkTo(f, stow.y + 0.22, dt)) { f.from = stow; next(f); } } else if (forkTo(f, stow.y + 0.06, dt) && f.w > 1) {
          const p = f.pal; f.pal = null; p.x = PALLET_X; p.z = stow.z; p.y = stow.y; p.h = Math.PI / 2; p.t = ++clock; stow.pal = p; f.from = stow; next(f);
        }
      }
    }
    if (f.pal) { const p = f.pal; p.x = f.x + Math.sin(f.h) * FK.load; p.z = f.z - Math.cos(f.h) * FK.load; p.y = f.fork - 0.06; p.h = f.h; }
  }
  return { list, step(dt, pl) { for (const f of list) step(f, dt, pl); } };
}

// ---------- העובדים ----------
const W = -Math.PI / 2, E = Math.PI / 2, S = 0, N = Math.PI; // yaw 0 = דרומה (‎+Z)
/** מקומות: [תפקיד, x, z, yaw, box — המלבן שמותר לזוז בו הצידה [x0,x1,z0,z1]] */
export const POSTS = [
  ['moor', 1196.4, 2612.4, W, [1195.8, 1200, 2606, 2618]], ['moor', 1196.5, 2636.6, W, [1195.8, 1200, 2630, 2642]], ['moor', 1196.4, 2753.6, W, [1195.8, 1200, 2747, 2760]], ['moor', 1196.5, 2780.4, W, [1195.8, 1200, 2774, 2787]],
  ['guard', BOOTHS[0].x + 2.1, BOOTHS[0].z, S, null], ['guard', BOOTHS[1].x - 2.1, BOOTHS[1].z, S, null], ['guard', BOOTHS[2].x + 2.1, BOOTHS[2].z, E, null],
  ['fuel', 1255.2, 2970.6, S, [1252, 1256.5, 2970, 2971.3]], ['cars', 1278.6, 3001.5, W, [1277.4, 1280.4, 2997, 3009]], ['store', 1284.2, 2880.2, W, [1282, 1285.6, 2875, 2885]],
  // מגרש היבוא (r9-import): מכוון ליד הרמפה, סדרן ברחבה הדרומית, ורשם ליד הביתן
  ['cars', 1199.2, 2929.6, S, [1197.6, 1201, 2927, 2930.8]], ['cars', 1411.4, 3062.2, W, [1409.6, 1413.6, 3060.9, 3064]], ['cars', 1399.2, 2871.4, S, [1398.2, 1400.4, 2869.5, 2873.5]],
  // המסחריות, המשאיות והאוטובוסים (r9-import-heavy): סדרן ליד הביתן של כל מגרש
  ['cars', 1351, 2864.2, W, [1350.5, 1351.6, 2862.8, 2867]], ['cars', 1351, 2938.2, W, [1350.5, 1351.6, 2934.5, 2940]], ['cars', 1351, 2980.2, W, [1350.5, 1351.6, 2977.6, 2983.6]],
];
/** מסלולי ההולכים: הלוך ושוב על קו ישר ובטוח [x, z0, z1, מהירות, עוצר כל כמה מטרים (0 — לא)] */
export const WALKS = [['walk', 1198, 2592, 2799, 1.25, 0], ['walk', 1233.1, 2807, 2962, 1.2, 0], ['survey', 1250.5, 2606, 2681, 0.95, 17],
  ['survey', 1339.4, 2946, 3010, 0.9, 9], ['survey', 1350.5, 2874, 2918, 0.9, 7.2]]; // בודקים עם לוח רשימות לאורך שורות המשאיות והמסחריות (r9-import-heavy)
function createMen(sim) {
  const men = [];
  const add = (role, x, z, yaw, box) => { const m = { role, x, z, hx: x, hz: z, yaw, yaw0: yaw, box, ox: 0, oz: 0, pose: 0, amp: 0, ph: 0, clip: role === 'survey' || role === 'cars', k: men.length, w: 0, dir: 1, halt: 0, c: null }; men.push(m); return m; };
  for (const p of POSTS) add(...p);
  for (const p of WALKS) { const m = add(p[0], p[1], p[2] + (p[3] - p[2]) * 0.35, S, null); m.walk = p; m.v = 0; m.next = p[5] ? m.z + p[5] : 0; m.ph = m.k; }
  let nS = 0;
  const turn = (m, to, dt) => { m.yaw += wrap(to - m.yaw) * Math.min(1, dt * 5); };
  return {
    men,
    step(dt, pl, ship) {
      while (nS < sim.sts.length) { const c = sim.sts[nS++], m = add('signal', 1199.7, c.z0 + 13, E, [1196.5, 1200.2, c.z0 + 9.8, c.z0 + 16]); m.c = c; }
      for (const m of men) {
        const dx = pl ? m.x - pl.x : 0, dz = pl ? m.z - pl.z : 0, d2 = pl ? dx * dx + dz * dz : 1e9, car = pl && pl.half > 0;
        if (m.walk) {
          const [, x, z0, z1, v, every] = m.walk;
          // רכב או אדם על המסלול לפניו — נעצר ומחכה
          const stop = d2 < (car ? 36 : 3.2) && (dz * m.dir < 0.4 || d2 < 9) && Math.abs(dx) < (car ? 4 : 1.1);
          if (m.w > 0) m.w -= dt;
          const go = !stop && m.w <= 0;
          m.v += clamp((go ? v : 0) - m.v, -4 * dt, 2 * dt);
          m.z += m.dir * m.v * dt; m.ph += m.v * dt * 4.6; m.amp = Math.min(0.9, m.v * 0.75);
          if ((m.z >= z1 && m.dir > 0) || (m.z <= z0 && m.dir < 0)) { m.dir = -m.dir; m.w = 5; if (every) m.next = m.z + m.dir * every; }
          if (every && (m.z - m.next) * m.dir >= 0) { m.next += m.dir * every; m.w = 9; }
          m.x = x; m.pose = m.clip && m.v < 0.1 ? 3 : 0;
          turn(m, m.v < 0.15 && m.w > 0 && every ? E : m.dir > 0 ? S : N, dt);
          continue;
        }
        // עומד במקומו: רכב של השחקן קרוב — צעד הצידה ממנו, בתוך המלבן שלו, וחוזר אחר כך
        let ax = 0, az = 0;
        if (car && m.box && d2 < 49) { const l = Math.sqrt(d2) || 1; ax = (dx / l) * 2.6; az = (dz / l) * 2.6; }
        const tx = m.box ? clamp(m.hx + ax, m.box[0], m.box[1]) : m.hx, tz = m.box ? clamp(m.hz + az, m.box[2], m.box[3]) : m.hz, ex = tx - m.x, ez = tz - m.z, l = Math.hypot(ex, ez), s = Math.min(l, 1.9 * dt);
        if (l > 0.02) { m.x += (ex / l) * s; m.z += (ez / l) * s; m.ph += s * 4.6; m.amp = 0.8; turn(m, Math.atan2(ex, ez), dt); m.pose = 0; continue; }
        m.amp = 0; m.pose = m.clip ? 3 : 0;
        if (m.c) { // מכוון: מסתכל אל התופסן, ומסמן ביד כשהוא יורד
          const c = m.c, on = c.job || c.cargo;
          turn(m, on ? Math.atan2(c.x - m.x, c.z - m.z) : m.yaw0, dt);
          m.pose = on && (c.ph === 1 || c.ph === 5) ? 4 : on && c.ph === 2 ? 2 : 0;
        } else if (m.role === 'moor') { // אונייה מתקרבת — מניפים ידיים; אחרת מסתכלים לאורך הרציף
          turn(m, ship ? W : W + (m.k % 2 ? 1.1 : -1.1), dt); m.pose = ship === 2 && m.k % 2 ? 2 : 0;
        } else turn(m, m.yaw0, dt);
      }
    },
  };
}

/** road: { trucks }, sim: { sts } */
export function createLifeSim({ road, sim }) {
  const G = createGates(road), Fk = createForklifts(), M = createMen(sim);
  return {
    gates: G.gates, forks: Fk.list, men: M.men,
    /** pl — השחקן { x, z, half (0 = ברגל) } או null; ship — 0 אין, 1 קשורה, 2 נכנסת או יוצאת; snap — התעוררות: המחסומים קופצים למצב הנכון */
    step(dt, pl, ship = 0, snap = false) { G.step(dt, pl && pl.half > 0 ? pl : null, snap); Fk.step(dt, pl); M.step(dt, pl, ship); },
  };
}

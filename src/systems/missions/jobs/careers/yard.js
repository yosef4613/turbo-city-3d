// חצר המחסן: מאחורי שני מחסני התעשייה שליד הנמל, על שפת המים — מחוץ לגדר הנמל (מכונה 82 בונה בפנים).
// נבנית רק כשמתחילים עבודה של מחסן או לוגיסטיקה, ונמחקת בסופה. כל הקבוע — רשת אחת (קריאת ציור אחת).
//   מבנה המחסן עם שלושה רציפי טעינה (מערב) · שורת מדפים בגובה עם גגון (צפון) · עמדת שילוח ושולחן · שביל כניסה בין המחסנים · מעקה בצד המים.
//   const Y = createYard(E, K) → { site (ל-forklift.js), spots, docks, bounds, addTruck(), person(), cone(), build() , step(dt), dispose() }
import * as THREE from 'three';
import { SLABS } from '../../../../shared/pads.js';
import { addFx, removeFx, sceneGroup, makePerson, LOOKS, headingOf } from '../fx.js';
import { addSolid, putPallet } from './depot_kit.js';

export const YARD = { x0: 1094, x1: 1166, z0: 2523, z1: 2563, cx: 1130, cz: 2543 };
export const GATE = { x: 1190.5, z: 2505.5 }; // פי השביל, בין שני המחסנים
export const WAY = [[1196, 2496], [1190.5, 2505], [1177, 2526], [1166, 2539]]; // מהרחוב אל החצר
const RACK = { x0: 1105, bay: 1.95, n: 6, z: 2526.95, front: 2527.5, lv: [0, 1.65, 3.2] };
const BAY = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
export const SLOT_NAMES = BAY.flatMap((b) => [1, 2, 3].map((l) => b + l));
export const DOCK = { x: 1100.5, h: 1.3, z: [2537.5, 2544, 2550.5] };
const INK = '#23262b';

export function yardY(E) { const h = E.api('world').heightAt(YARD.cx, YARD.cz); return (Number.isFinite(h) ? h : 2.6) + 0.05; }

export function createYard(E, K) {
  const G = yardY(E), root = sceneGroup(E, 'depot-yard'), site = { root, ground: G, pallets: [], nooks: [], solids: [] };
  const boxes = [], people = [], jobs = [], extra = [];
  let truck = null, dead = false;
  const solid = (x0, x1, z0, z1, h, y = G) => { const s = addSolid(E, x0, x1, z0, z1, y, h); boxes.push(s); return s; };
  const slab = { x0: YARD.x0, z0: YARD.z0, x1: YARD.x1, z1: YARD.z1, y: G };
  SLABS.push(slab);

  function ground(g) {
    const shade = ['#b9b8b2', '#c1c0ba', '#b3b2ac', '#bdbcb5'], N = 4;
    for (let x = YARD.x0, i = 0; x < YARD.x1; x += N, i++) for (let z = YARD.z0, j = 0; z < YARD.z1; z += N, j++) g.quad([x, G, z + N], [x + N, G, z + N], [x + N, G, z], [x, G, z], { cell: 'concrete', col: shade[(i * 7 + j * 3) % 4] });
    // השביל אל הרחוב
    const y = G - 0.015, q = (a, b, c, d) => g.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], { cell: 'concrete', col: '#a9a8a2' });
    q([1166, 2547], [1183.2, 2530], [1170.3, 2521], [1166, 2523]); q([1183.2, 2530], [1195, 2507.4], [1187.2, 2502.4], [1170.3, 2521]); q([1195, 2507.4], [1199.5, 2500.5], [1192, 2495.5], [1187.2, 2502.4]);
    // סימונים צבועים
    const line = (x0, z0, x1, z1, col = '#f2b81e', w = 0.13) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = ((x1 - x0) / L) * w / 2, uz = ((z1 - z0) / L) * w / 2; g.quad([x0 - uz, G + 0.012, z0 + ux], [x1 - uz, G + 0.012, z1 + ux], [x1 + uz, G + 0.012, z1 - ux], [x0 + uz, G + 0.012, z0 - ux], { col }); };
    line(1104, 2531.4, 1140, 2531.4); line(1104, 2529.2, 1140, 2529.2);
    for (let i = 0; i <= 6; i++) line(1120.5 + i * 3 - 1.5, 2535.8, 1120.5 + i * 3 - 1.5, 2544.2, '#f4f4f0', 0.1);
    line(1119, 2540, 1137, 2540, '#f4f4f0', 0.1);
    for (const z of DOCK.z) { line(DOCK.x, z - 1.75, DOCK.x + 11, z - 1.75); line(DOCK.x, z + 1.75, DOCK.x + 11, z + 1.75); }
    for (const x of [1150, 1160]) g.quad([x + 1, G + 0.013, 2537.4], [x + 1, G + 0.013, 2535.4], [x - 1, G + 0.013, 2535.4], [x - 1, G + 0.013, 2537.4], { cell: 'arrow', col: '#f4f4f0' });
  }
  function rack(g) {
    const D = 1.1, z0 = RACK.z - D / 2, z1 = RACK.z + D / 2, X = (i) => RACK.x0 + i * RACK.bay, H = 4.7;
    for (let i = 0; i <= RACK.n; i++) {
      for (const z of [z0, z1]) g.box(X(i), G, z, 0.1, H, 0.1, { col: '#2563a8', ao: 0.4 });
      for (let k = 0; k < 4; k++) g.strut([X(i), G + 0.3 + k * 1.1, k % 2 ? z0 : z1], [X(i), G + 1.4 + k * 1.1, k % 2 ? z1 : z0], 0.022, { col: '#3a78bd', ends: false });
      g.box(X(i), G, z1 + 0.16, 0.2, 0.42, 0.14, { cell: 'hazard', ao: 0.2 }); // מגן עמוד
      site.solids.push({ x: X(i), z: RACK.z, h: 0, hw: 0.05, hl: D / 2, y0: G, y1: G + H });
    }
    for (let l = 0; l < 3; l++) for (let i = 0; i < RACK.n; i++) {
      const x = X(i) + RACK.bay / 2, y = G + RACK.lv[l], n = BAY[i] + (l + 1);
      if (l) {
        for (const z of [z0, z1]) g.box(x, y - 0.13, z, RACK.bay - 0.1, 0.12, 0.06, { col: '#ef7d1a', ao: 0, skip: '' });
        for (const q of [-0.5, 0, 0.5]) g.box(x + q, y - 0.05, RACK.z, 0.07, 0.04, D - 0.06, { col: '#9aa3ab', ao: 0, skip: '' });
        site.solids.push({ x, z: RACK.z, h: 0, hw: RACK.bay / 2 - 0.05, hl: D / 2 - 0.02, y0: y - 0.13, y1: y - 0.005 });
      }
      const ly = l ? y - 0.15 : G + RACK.lv[1] - 0.43; // התווית: על הקורה; של הקומה התחתונה — לוחית תלויה מתחת לקורה הראשונה
      const lx = l ? x : x, c = { cell: K.label(n) }; g.quad([lx - 0.3, ly, z1 + 0.045], [lx + 0.3, ly, z1 + 0.045], [lx + 0.3, ly + 0.17, z1 + 0.045], [lx - 0.3, ly + 0.17, z1 + 0.045], c);
      site.nooks.push({ id: n, label: 'מדף ' + n, x, y, z: RACK.z, h: 0, kind: 'rack', pal: null });
    }
    // גגון, ושלט גדול בחזית
    const a = X(0) - 0.5, b = X(RACK.n) + 0.5, W = b - a;
    for (let x = a; x < b - 0.1; x += W / 6) { const e = x + W / 6; g.quad([x, G + 5.35, z1 + 1.0], [e, G + 5.35, z1 + 1.0], [e, G + 5.85, z0 - 0.7], [x, G + 5.85, z0 - 0.7], { cell: 'corr', col: '#5d8fc4' }); g.quad([x, G + 5.83, z0 - 0.7], [e, G + 5.83, z0 - 0.7], [e, G + 5.33, z1 + 1.0], [x, G + 5.33, z1 + 1.0], { cell: 'corr', col: '#33506e' }); g.quad([x, G, z0 - 0.62], [e, G, z0 - 0.62], [e, G + 5.8, z0 - 0.62], [x, G + 5.8, z0 - 0.62], { cell: 'corr', col: '#aebccb', f: [0.5, 0.5, 0.92, 0.92] }); g.quad([e, G, z0 - 0.66], [x, G, z0 - 0.66], [x, G + 5.8, z0 - 0.66], [e, G + 5.8, z0 - 0.66], { cell: 'corr', col: '#8fa0b2', f: [0.6, 0.6, 1, 1] }); }
    for (const x of [a + 0.1, b - 0.1]) g.box(x, G, z0 - 0.5, 0.16, 5.7, 0.16, { col: INK, ao: 0.2 });
    g.box((a + b) / 2, G + 4.95, z1 + 1.0, W, 0.42, 0.08, { col: '#15345a', skip: '' }); g.quad([(a + b) / 2 - 2.6, G + 4.86, z1 + 1.06], [(a + b) / 2 + 2.6, G + 4.86, z1 + 1.06], [(a + b) / 2 + 2.6, G + 5.77, z1 + 1.06], [(a + b) / 2 - 2.6, G + 5.77, z1 + 1.06], { cell: 'sign1' });
    solid(X(0) - 0.1, X(RACK.n) + 0.1, z0 - 0.7, RACK.front - 0.14, 5);
  }
  function dock(g) {
    const x0 = 1089.5, x1 = 1095, X = DOCK.x, z0 = 2532.5, z1 = 2555.5, H = 6.2, Y = G + DOCK.h;
    // גוף המחסן: קירות פח, פס בהיר, רצועת חלונות וגג
    const wall = (p, u, n, top = H) => { const L = Math.hypot(u[0], u[2]); for (let i = 0; i < n; i++) { const a = [p[0] + (u[0] * i) / n, p[1], p[2] + (u[2] * i) / n], v = [u[0] / n, 0, u[2] / n]; g.quad(a, [a[0] + v[0], a[1], a[2] + v[2]], [a[0] + v[0], a[1] + top, a[2] + v[2]], [a[0], a[1] + top, a[2]], { cell: 'corr', col: '#d5dbe1', f: [0.55, 0.55, 1, 1] }); } void L; };
    wall([x1, G, z1], [0, 0, z0 - z1], 10); wall([x0, G, z1], [x1 - x0, 0, 0], 3); wall([x1, G, z0], [x0 - x1, 0, 0], 3); wall([x0, G, z0], [0, 0, z1 - z0], 8);
    g.quad([x0 - 0.3, G + H, z1 + 0.3], [x1 + 0.3, G + H, z1 + 0.3], [x1 + 0.3, G + H + 0.35, z0 - 0.3], [x0 - 0.3, G + H + 0.35, z0 - 0.3], { cell: 'corr', col: '#6f7f8f' });
    g.box(x1 + 0.03, G + H - 0.55, (z0 + z1) / 2, 0.1, 0.6, z1 - z0 + 0.3, { col: '#c8401f', ao: 0, skip: '' });
    g.quad([x1 + 0.1, G + 4.95, z1 - 1], [x1 + 0.1, G + 4.95, z1 - 7.4], [x1 + 0.1, G + 6.1, z1 - 7.4], [x1 + 0.1, G + 6.1, z1 - 1], { cell: 'sign4' });
    // הבמה
    g.box((x1 + X) / 2, G, (z0 + z1) / 2, X - x1, DOCK.h, z1 - z0, { cell: 'concrete', col: '#a6a59e', topCol: '#c4c3bc', ao: 0.45, tile: 3 });
    g.quad([X + 0.006, Y - 0.24, z1], [X + 0.006, Y - 0.24, z0], [X + 0.006, Y - 0.02, z0], [X + 0.006, Y - 0.02, z1], { cell: 'hazard', uv: [0, 0, 1, 1] });
    DOCK.z.forEach((z, i) => {
      g.quad([x1 + 0.05, Y, z + 1.7], [x1 + 0.05, Y, z - 1.7], [x1 + 0.05, Y + 3.0, z - 1.7], [x1 + 0.05, Y + 3.0, z + 1.7], { cell: 'shutter', col: '#7fa3c4', f: [0.75, 0.75, 1, 1] });
      for (const s of [-1, 1]) { g.box(x1 + 0.1, Y, z + s * 1.8, 0.2, 3.1, 0.2, { cell: 'hazard', ao: 0.2 }); g.box(X + 0.09, Y - 0.62, z + s * 1.0, 0.18, 0.5, 0.36, { col: '#1b1c1e', ao: 0.3, skip: '' }); }
      g.box(x1 + 0.12, Y + 3.1, z, 0.24, 0.4, 3.8, { col: INK, skip: '' });
      g.quad([x1 + 0.25, Y + 3.13, z + 0.7], [x1 + 0.25, Y + 3.13, z - 0.7], [x1 + 0.25, Y + 3.5, z - 0.7], [x1 + 0.25, Y + 3.5, z + 0.7], { cell: K.label('רציף ' + (i + 1)) });
      g.quad([X + 0.012, Y - 0.98, z + 0.55], [X + 0.012, Y - 0.98, z - 0.55], [X + 0.012, Y - 0.68, z - 0.55], [X + 0.012, Y - 0.68, z + 0.55], { cell: K.label('רציף ' + (i + 1)) });
    });
    for (let i = 0; i < 6; i++) g.box(X - 0.7 - i * 0.0, G + DOCK.h - (i + 1) * 0.217, z1 + 0.15 + i * 0.3, 1.3, 0.217, 0.3, { cell: 'concrete', col: '#b5b4ad', ao: 0 }); // מדרגות
    solid(x0, X, z0, z1, DOCK.h + 0.1); solid(x0, x1, z0, z1, H);
  }
  function office(g) {
    const x0 = 1146, x1 = 1152.2, z0 = 2524.4, z1 = 2527, H = 2.75, w = x1 - x0;
    g.box((x0 + x1) / 2, G, (z0 + z1) / 2, w, H, z1 - z0, { cell: 'corr', col: '#e8ecef', ao: 0.35, tile: 2.1 }); g.box((x0 + x1) / 2, G + H, (z0 + z1) / 2, w + 0.5, 0.14, z1 - z0 + 0.8, { col: '#1c5c43', ao: 0, skip: '' });
    g.quad([x0 + 0.5, G, z1 + 0.02], [x0 + 1.45, G, z1 + 0.02], [x0 + 1.45, G + 2.1, z1 + 0.02], [x0 + 0.5, G + 2.1, z1 + 0.02], { col: '#1c5c43' }); g.box(x0 + 1.3, G + 1.0, z1 + 0.05, 0.05, 0.12, 0.05, { col: '#e9edf0', skip: '' });
    g.quad([x0 + 2.0, G + 1.0, z1 + 0.02], [x1 - 0.5, G + 1.0, z1 + 0.02], [x1 - 0.5, G + 2.05, z1 + 0.02], [x0 + 2.0, G + 2.05, z1 + 0.02], { cell: 'window' });
    g.quad([x0 + 1.2, G + H + 0.14, z1 + 0.4], [x1 - 1.2, G + H + 0.14, z1 + 0.4], [x1 - 1.2, G + H + 0.86, z1 + 0.4], [x0 + 1.2, G + H + 0.86, z1 + 0.4], { cell: 'sign3' });
    solid(x0, x1, z0, z1, H);
    // שולחן אריזה
    const tx = 1142.6, tz = 2528.4; g.box(tx, G + 0.86, tz, 2.4, 0.07, 1.0, { cell: 'plank', skip: '' }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(tx + a * 1.1, G, tz + b * 0.42, 0.07, 0.86, 0.07, { col: INK }); g.box(tx, G + 0.25, tz, 2.2, 0.04, 0.85, { col: '#9aa3ab', skip: '' });
    g.cyl(tx + 0.95, G + 0.93, tz - 0.2, 0.11, 0.11, 0.14, 10, { col: '#c9a26f' }); g.box(tx + 0.5, G + 0.93, tz - 0.25, 0.3, 0.03, 0.22, { col: INK, skip: '' });
    solid(tx - 1.2, tx + 1.2, tz - 0.5, tz + 0.5, 1);
  }
  function edges(g) {
    // צד המים: מחסומי בטון ומעקה
    for (let x = YARD.x0 + 1.5; x < YARD.x1 - 1; x += 3) { g.box(x, G, YARD.z1 - 0.7, 2.9, 0.22, 0.62, { cell: 'concrete', col: '#cfcdc6', ao: 0.3 }); g.box(x, G + 0.22, YARD.z1 - 0.7, 2.9, 0.46, 0.26, { cell: 'concrete', col: '#d8d6cf', ao: 0 }); if (((x - YARD.x0) / 3 | 0) % 2) g.quad([x - 1.4, G + 0.36, YARD.z1 - 0.835], [x - 1.4, G + 0.56, YARD.z1 - 0.835], [x + 1.4, G + 0.56, YARD.z1 - 0.835], [x + 1.4, G + 0.36, YARD.z1 - 0.835], { cell: 'hazard', uv: [0, 0, 1, 1] }); }
    for (let x = YARD.x0 + 1; x < YARD.x1; x += 5) g.box(x, G + 0.6, YARD.z1 - 0.7, 0.06, 0.65, 0.06, { col: '#e9edf0', ao: 0 });
    for (const y of [0.92, 1.22]) g.strut([YARD.x0 + 1, G + y, YARD.z1 - 0.7], [YARD.x1 - 1, G + y, YARD.z1 - 0.7], 0.025, { col: '#e9edf0' });
    solid(YARD.x0, YARD.x1, YARD.z1 - 1.0, YARD.z1 - 0.4, 1.2);
    // שער הכניסה
    const a = [1186.6, 2504.4], b = [1194.2, 2509.2]; for (const p of [a, b]) { g.box(p[0], G, p[1], 0.32, 5.6, 0.32, { col: '#f2b81e', ao: 0.3 }); solid(p[0] - 0.2, p[0] + 0.2, p[1] - 0.2, p[1] + 0.2, 5); }
    const u = [b[0] - a[0], b[1] - a[1]], P = (t, y, o = 0) => [a[0] + u[0] * t + (o * u[1]) / 9, G + y, a[1] + u[1] * t - (o * u[0]) / 9];
    g.strut(P(0, 5.45), P(1, 5.45), 0.09, { col: INK }); g.strut(P(0, 4.45), P(1, 4.45), 0.06, { col: INK });
    g.quad(P(0.94, 4.5, 0.14), P(0.06, 4.5, 0.14), P(0.06, 5.45, 0.14), P(0.94, 5.45, 0.14), { cell: 'sign2' }); g.quad(P(0.06, 4.5, -0.14), P(0.94, 4.5, -0.14), P(0.94, 5.45, -0.14), P(0.06, 5.45, -0.14), { cell: 'sign2' });
    // תורני תאורה, חביות וערימת משטחים ריקים
    for (const [x, z] of [[1102.8, 2530.2], [1141, 2560.6], [1163.5, 2526]]) { g.cyl(x, G, z, 0.13, 0.08, 8.4, 8, { col: '#8f989f' }); g.box(x, G + 8.3, z, 1.5, 0.14, 0.4, { col: INK, skip: '' }); g.box(x, G + 8.26, z, 1.4, 0.05, 0.32, { col: '#fff6d8', ao: 0, skip: '' }); solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 8); }
    for (let i = 0; i < 7; i++) g.box(1161.4 + (i % 2) * 0.05, G + i * 0.14, 2531 + (i % 3) * 0.03, 1.1, 0.12, 1.1, { cell: 'wood', col: i % 2 ? '#f3e3c8' : '#e2cba4', ao: 0.4, skip: 'b' }); solid(1160.8, 1162, 2530.4, 2531.6, 1);
    for (const [x, z, c] of [[1154, 2526.2, '#2d72b8'], [1154.65, 2525.8, '#2d72b8'], [1154.4, 2526.8, '#c92f2a']]) g.cyl(x, G, z, 0.3, 0.3, 0.88, 12, { col: c, capCol: '#dfe4e8' }); solid(1153.6, 1155, 2525.4, 2527.2, 0.9);
  }
  let base = null;
  const parts = [ground, rack, dock, office, edges];
  function finish(g) { base = new THREE.Mesh(g.build(), K.mat); base.name = 'depot-yard-base'; base.receiveShadow = true; base.castShadow = false; base.userData.own = [base.geometry]; root.add(base); }
  const g0 = K.geo();

  // ---------- משאית המשטח (עבודת המחסן): מרכז, כיוון הקבינה h ----------
  function addTruck(x, z, h) {
    const g = K.geo(), dk = 1.05, L0 = -1.95, L1 = 4.25;
    g.box(0, 0.55, 0.45, 0.9, 0.28, 7.4, { col: INK, skip: '' });
    g.box(0, dk - 0.16, (L0 + L1) / 2, 2.4, 0.15, L1 - L0, { col: '#8d959c', ao: 0, skip: '' }); g.quad([-1.18, dk, L1], [1.18, dk, L1], [1.18, dk, L0], [-1.18, dk, L0], { cell: 'wood', col: '#e9d3ab' });
    for (const s of [-1, 1]) { g.box(s * 1.2, dk - 0.17, (L0 + L1) / 2, 0.05, 0.16, L1 - L0, { col: '#2d72b8', ao: 0, skip: '' }); for (let k = 0; k < 5; k++) g.box(s * 1.232, dk - 0.13, L0 + 0.6 + k * 1.28, 0.01, 0.07, 0.4, { col: k % 2 ? '#fff' : '#d5201f', ao: 0, skip: '' }); g.box(s * 0.95, 0.5, 0.35, 0.36, 0.4, 1.3, { col: '#4a5159', skip: '' }); }
    g.box(0, dk, L0 + 0.03, 2.36, 1.3, 0.06, { cell: 'grille', col: '#cfd5da', ao: 0, skip: '' });
    // הקבינה: חרטום מעוגל מעט, שמשות, דלתות ומראות
    const c0 = -4.2, c1 = -2.15, w = 2.3, Y = { col: '#2d72b8' }, P = [[c1, 0.55], [c1, 2.75], [c1 - 0.25, 2.95], [c0 + 0.62, 2.95], [c0 + 0.28, 2.05], [c0 + 0.02, 1.6], [c0, 0.55]];
    for (let i = 0; i < P.length - 1; i++) { const [za, ya] = P[i], [zb, yb] = P[i + 1], wd = i === 3; g.quad([w / 2, ya, za], [-w / 2, ya, za], [-w / 2, yb, zb], [w / 2, yb, zb], { ...(wd ? { col: '#1d2a36' } : Y), f: i === 0 ? [0.55, 0.55, 1, 1] : [1, 1, 0.9, 0.9] }); }
    for (const s of [-1, 1]) {
      const V = (p) => [s * w / 2, p[1], p[0]], ci = [s * w / 2, 1.5, -3.1]; for (let i = 0; i < P.length; i++) { const a = V(P[i]), b = V(P[(i + 1) % P.length]); g.quad(ci, s > 0 ? b : a, s > 0 ? a : b, ci, { ...Y, f: [1, a[1] < 1 ? 0.6 : 1, b[1] < 1 ? 0.6 : 1, 1] }); }
      const sx = s * (w / 2 + 0.012), win = [[sx, 1.72, -3.62], [sx, 1.72, -2.5], [sx, 2.62, -2.5], [sx, 2.62, -3.36]]; g.quad(...(s > 0 ? [win[1], win[0], win[3], win[2]] : win), { col: '#1d2a36' });
      g.box(s * (w / 2 + 0.01), 1.45, -2.75, 0.02, 0.05, 0.2, { col: '#e9edf0', skip: '' }); g.box(s * (w / 2 + 0.2), 1.75, -3.75, 0.1, 0.5, 0.22, { col: INK, skip: '' }); g.box(s * 0.85, 0.85, c0 - 0.02, 0.36, 0.2, 0.06, { col: '#fdf7dc', ao: 0, skip: '' }); g.box(s * 1.0, 0.62, L1 + 0.02, 0.3, 0.14, 0.05, { col: '#d5201f', ao: 0, skip: '' });
    }
    g.box(0, 0.42, c0 - 0.04, 2.32, 0.3, 0.16, { col: '#e9edf0', skip: '' }); g.box(0, 1.0, c0 - 0.005, 1.5, 0.42, 0.03, { cell: 'grille', ao: 0, skip: '' });
    const wheel = (zz, xs) => { for (const s of [-1, 1]) for (const q of xs) { const gx = s * q; for (let i = 0; i < 14; i++) { const t0 = (i / 14) * 6.2832, t1 = ((i + 1) / 14) * 6.2832, r = 0.46, R = (t, o, k = r) => [gx + o, 0.46 + Math.cos(t) * k, zz + Math.sin(t) * k]; g.quad(R(t1, -0.13), R(t1, 0.13), R(t0, 0.13), R(t0, -0.13), { col: '#1b1c1e' }); const e = s * 0.13, c = [gx + e, 0.46, zz]; for (const [k, col, o] of [[0.46, '#1b1c1e', 0], [0.29, '#c3cad0', 0.008 * s], [0.2, '#8d959c', 0.014 * s], [0.09, '#2d72b8', 0.03 * s]]) { const a = R(t0, e + o, k), b = R(t1, e + o, k), m = [c[0] + o, c[1], c[2]]; g.quad(m, s > 0 ? a : b, s > 0 ? b : a, m, { col }); } } } };
    wheel(-3.25, [1.02]); wheel(2.0, [1.0]); wheel(3.15, [1.0]);
    const m = new THREE.Mesh(g.build(), K.mat); m.name = 'depot-truck'; m.castShadow = m.receiveShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.userData.own = [m.geometry]; grp.position.set(x, G, z); grp.rotation.y = -h; root.add(grp);
    const W = (lx, lz) => ({ x: x + lx * Math.cos(h) - lz * Math.sin(h), z: z + lx * Math.sin(h) + lz * Math.cos(h) });
    const nooks = [];
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const p = W(s * 0.6, -1.15 + k * 1.42); nooks.push({ id: `T${s < 0 ? 'A' : 'B'}${k + 1}`, label: 'משאית', x: p.x, z: p.z, y: G + dk, h: h + (s < 0 ? Math.PI / 2 : -Math.PI / 2), kind: 'deck', pal: null }); }
    site.nooks.push(...nooks);
    const c = W(0, (L0 + L1) / 2), deckS = { x: c.x, z: c.z, h, hw: 1.2, hl: (L1 - L0) / 2, y0: G + 0.4, y1: G + dk - 0.005 }, hd = W(0, L0), cab = W(0, -3.2);
    const ss = [deckS, { x: hd.x, z: hd.z, h, hw: 1.2, hl: 0.06, y0: G, y1: G + dk + 1.3 }, { x: cab.x, z: cab.z, h, hw: 1.15, hl: 1.05, y0: G, y1: G + 3 }]; site.solids.push(...ss);
    const a = W(-1.0, -4.2), b = W(1.0, L1), bx = solid(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z), 1.3);
    truck = {
      grp, nooks, x, z, h, gone: false, t: 0,
      // נוסעת: המשטחים עולים איתה, וההתנגשות יורדת
      leave() {
        truck.gone = true; truck.t = 0; bx.remove(); for (const q of ss) { const i = site.solids.indexOf(q); if (i >= 0) site.solids.splice(i, 1); }
        for (const s of nooks) { const i = site.nooks.indexOf(s); if (i >= 0) site.nooks.splice(i, 1); if (s.pal) { grp.attach(s.pal.mesh); s.pal.gone = true; } }
        truck.path = [[x, z], [x + 9, z], [1166, 2545], [1177, 2529], [1190.5, 2506], [1196, 2496]]; truck.s = 0; truck.v = 0;
      },
      frame(dt) {
        if (!truck.gone || !grp.visible) return;
        truck.v = Math.min(6, truck.v + dt * 1.6); truck.s += truck.v * dt;
        const p = along(truck.path, truck.s), q = along(truck.path, truck.s + 3.6);
        const h1 = headingOf(q.x - p.x, q.z - p.z); grp.position.set(p.x, G, p.z); grp.rotation.y = -h1; if (p.end) grp.visible = false;
      },
    };
    return truck;
  }
  function along(P, s) { for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s <= L) return { x: P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * s) / L, z: P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * s) / L }; s -= L; } const n = P.length, L = Math.hypot(P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]); return { x: P[n - 1][0] + ((P[n - 1][0] - P[n - 2][0]) * s) / L, z: P[n - 1][1] + ((P[n - 1][1] - P[n - 2][1]) * s) / L, end: true }; }

  // ---------- עובד ----------
  function person(x, z, h, look = 'worker', seed = 5) {
    const o = { x, z, h, P: null, st: 'stand' };
    people.push(o);
    makePerson(LOOKS[look] || LOOKS.worker, seed).then((P) => { if (!P) return; if (dead) { P.dispose(); return; } o.P = P; P.root.name = 'depot-person'; root.add(P.root); o.place(); P.set(o.st); });
    o.place = () => { if (o.P) { o.P.root.position.set(o.x, G, o.z); o.P.root.rotation.y = -o.h; } };
    o.set = (s) => { o.st = s; if (o.P) o.P.set(s); };
    return o;
  }
  // ---------- קונוסים (מבחן המלגזה): נפילה כשנוגעים ----------
  function cones(list) {
    const g = K.geo(); g.box(0, 0, 0, 0.42, 0.04, 0.42, { col: INK, ao: 0, skip: 'b' }); g.cyl(0, 0.04, 0, 0.16, 0.03, 0.66, 10, { col: '#ff6a1a', ao: 0.15 }); g.cyl(0, 0.3, 0, 0.112, 0.082, 0.16, 10, { col: '#fff', cap: false, ao: 0 });
    const m = new THREE.InstancedMesh(g.build(), K.mat, list.length), o = new THREE.Object3D(); m.name = 'depot-cones'; m.castShadow = true; m.frustumCulled = false; m.userData.own = [m.geometry]; root.add(m);
    const C = list.map(([x, z]) => ({ x, z, down: 0, dir: 0 }));
    const put = (i) => { const c = C[i], q = Math.min(1, c.down); o.position.set(c.x + Math.sin(c.dir) * q * 0.5, G + 0.12 * q, c.z - Math.cos(c.dir) * q * 0.5); o.rotation.set(-1.45 * q, -c.dir, 0, 'YXZ'); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; };
    C.forEach((c, i) => put(i));
    extra.push((dt) => C.forEach((c, i) => { if (c.down > 0 && c.down < 1) { c.down = Math.min(1, c.down + dt * 4); put(i); } }));
    return { list: C, hit(i, dir) { if (C[i].down) return false; C[i].down = 0.01; C[i].dir = dir; return true; } };
  }
  const fx = addFx({ frame(dt) { for (const o of people) if (o.P) o.P.update(dt); if (truck) truck.frame(dt); for (const f of extra) f(dt); } });

  return {
    site, root, G, solid, person, addTruck, cones, get truck() { return truck; },
    bounds: { x0: 1102.6, x1: 1163.5, z0: 2528.4, z1: 2559.6 },
    /** שלב בנייה אחד (לא הכול בפריים אחד) → true כשגמרנו */
    build(all) { do { const f = parts.shift(); if (f) f(g0); else if (!base) finish(g0); } while (all && !base); return !!base; },
    ready: () => !!base,
    addPallet(p) { site.pallets.push(p); if (p.nookId) { const s = site.nooks.find((q) => q.id === p.nookId); if (s) { s.pal = p; p.nook = s; p.x = s.x; p.y = s.y; p.z = s.z; } } else if (!p.y) p.y = G; putPallet(p); root.add(p.mesh); (root.userData.own || (root.userData.own = [])).push(p.mesh.geometry); return p; },
    nook: (id) => site.nooks.find((s) => s.id === id) || null,
    dispose() {
      if (dead) return;
      dead = true; removeFx(fx);
      const i = SLABS.indexOf(slab); if (i >= 0) SLABS.splice(i, 1);
      for (const b of boxes) b.remove(); for (const o of people) if (o.P) o.P.dispose();
      root.userData.dispose();
    },
  };
}

// מוזיאון המדע — האולם העגול: קיר תוף, פס חלונות, כיפת זכוכית עם צלעות, רצפה עם טבעות, מבואה, ריהוט, ואור אפוי משלו.
// הערכה יודעת חדר מלבני; כאן ציירנו עיגול בתוך חדר 57×58.5 בלי קירות (noWall), ורשמנו התנגשות לאורך התוף. צירי הערכה: פנימה = ‎-z.
import { m, KIND } from './kit_mat.js';
import * as D from './museum_data.js';
import * as Art from './museum_art.js';
import { EXHIBITS, SIGNS } from './museum_text.js';
import { art, pt, M } from './civic_build.js';
import { hoop } from './museum_rig.js';

export const C = { x: -D.CENTER.x || 0, z: -D.CENTER.z }, R0 = D.RADIUS, H0 = D.DRUM_H, DOME = 10.5;
const TAU = Math.PI * 2, rad = (d) => (d * Math.PI) / 180, hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** זווית מהכניסה, לכיוון ימין של הנכנס (כמו polar בתוכנית) → נקודה בערכה */
export const P2 = (deg, r) => ({ x: C.x + r * Math.sin(rad(deg)), z: C.z + r * Math.cos(rad(deg)) });
const NSEG = 96, DA = 360 / NSEG, DOOR_X = R0 * Math.sin(rad(DA)), DOOR_H = 3.3;

export const X = {
  cream: m('plaster', '#fffaee', { glow: 0.24 }), white: m('plaster', '#ffffff', { glow: 0.12 }), teal: m('slats', '#3a93b4', { scale: 1.4 }), tealF: m('plaster', '#2c86a8'), tealD: m('plaster', '#1f6680'), navy: m('carpet', '#23406e'), navyD: m('carpet', '#1a3158'), gold: m('metal', '#f2c14a', { gloss: 0.7 }), goldF: m('flat', '#f5b700'), rim: m('flat', '#ffe3a0', { glow: 1 }), cool: m('flat', '#eaf6ff', { glow: 1 }),
  floor: m('terrazzo', '#efe5d0', { gloss: 0.3 }), floorT: m('terrazzo', '#6db4cc', { gloss: 0.3 }), floorD: m('terrazzo', '#d9c8a2', { gloss: 0.3 }), rib: m('flat', '#ffffff', { glow: 0.55 }), ribS: m('flat', '#e4eef4', { glow: 0.45 }), win: m('flat', '#ffffff', { kind: KIND.window }), oak: m('veneer', '#d9a368', { gloss: 0.3 }), oakD: m('veneer', '#a8703f', { gloss: 0.25 }), steel: m('metal', '#c9d1d6', { gloss: 0.6 }), dark: m('flat', '#39505c'),
};
const TINT = { levers: '#f0a468', gears: '#58b2cf', electric: '#f0c33c', water: '#5cb4ea', bridges: '#a9bd62', engine: '#ee7d6c', light: '#9a7fe0', workshop: '#5fc48a' };
export const tintOf = (id) => TINT[id] || '#6fa8d0';

// משטח סיבוב סביב מרכז האולם: prof = [[r, y], …]; הפנים בצד ימין של כיוון ההתקדמות פנימה/למטה (קיר שעולה — פונה למרכז; רצפה מבפנים החוצה — פונה למעלה)
function sweep(g, prof, mt, o = {}) {
  const n = o.n || NSEG, d0 = o.a0 ?? 0, d1 = o.a1 ?? 360; let v = o.v || 0;
  for (let k = 0; k < prof.length - 1; k++) {
    const [ra, ya] = prof[k], [rb, yb] = prof[k + 1], dr = rb - ra, dy = yb - ya, L = Math.hypot(dr, dy) || 1e-6, nr = -dy / L, ny = dr / L, mm = Array.isArray(mt) ? mt[k] : mt; if (!mm) { v += L; continue; }
    const ao = o.ao ? o.ao[k] : 1, rows = [];
    for (let i = 0; i <= n; i++) { const a = rad(d0 + ((d1 - d0) * i) / n), s = Math.sin(a), c = Math.cos(a), u = a * Math.max(ra, rb); rows.push([g.v(C.x + ra * s, ya, C.z + ra * c, nr * s, ny, nr * c, u, v, mm, Array.isArray(ao) ? ao[0] : ao, 1), g.v(C.x + rb * s, yb, C.z + rb * c, nr * s, ny, nr * c, u, v + L, mm, Array.isArray(ao) ? ao[1] : ao, 1)]); }
    for (let i = 0; i < n; i++) { if (o.skip && o.skip(d0 + ((d1 - d0) * (i + 0.5)) / n, k)) continue; const [a, b] = rows[i], [c, d] = rows[i + 1]; g.tri(a, d, c); g.tri(a, b, d); }
    v += L;
  }
}
const isDoor = (deg) => { const a = ((deg % 360) + 540) % 360 - 180; return Math.abs(a) < DA; };

export function hall(K) {
  K.put([0, 0, 0], 0, 0, 0, (g) => { walls(g); dome(g); floor(g); porch(g); rings(g); });
  // התנגשות: 48 קטעים לאורך התוף (חוץ מהדלת), וצדי המבואה
  const n = 48, w = (TAU * (R0 + 0.3)) / n / 2 + 0.05;
  for (let i = 0; i < n; i++) { const deg = ((i + 0.5) * 360) / n, a = rad(deg); if (deg < 8 || deg > 352) continue; const p = P2(deg, R0 + 0.32); K.solid(p.x, p.z, w * 2, 0.6, -a, 7, { noShadow: true }); }
  for (const s of [-1, 1]) { K.solid(s * (DOOR_X + 1.25), -1.05, 2.4, 1.7, 0, 7, { noShadow: true }); K.solid(s * (DOOR_X + 0.32), -0.6, 0.6, 1.3, 0, 7, { noShadow: true }); }
  for (let i = 0; i < 120; i++) { const deg = i * 3; if (isDoor(deg)) continue; const p = P2(deg, R0 - 0.15); K.shadow(p.x, p.z, 1.6, 0.5, -rad(deg), 0.3); }
  titles(K); podiums(K); bollards(K);
}

function walls(g) {
  const s = { skip: isDoor }, r = R0;
  sweep(g, [[r - 0.05, 0], [r - 0.05, 0.16], [r, 0.16]], X.tealD, { ...s, ao: [0.7, 1] });
  sweep(g, [[r, 0.16], [r, 1.2]], X.teal, { ...s, ao: [[0.75, 1]] });
  sweep(g, [[r, 1.2], [r - 0.07, 1.2], [r - 0.07, 1.32], [r, 1.32]], X.oak, { ...s, ao: [0.7, 1, 1.0] });
  sweep(g, [[r, 1.32], [r, DOOR_H]], X.cream, s); sweep(g, [[r, DOOR_H], [r, 4.62]], X.cream, { v: DOOR_H - 1.32 });
  sweep(g, [[r, 4.62], [r - 0.16, 4.62], [r - 0.16, 4.76], [r + 0.12, 4.76]], X.white, { ao: [0.7, 1, 1] });
  sweep(g, [[r + 0.12, 4.76], [r + 0.12, 6.3]], X.win);
  sweep(g, [[r + 0.12, 6.3], [r - 0.12, 6.3], [r - 0.12, 6.46]], X.white, { ao: [0.7, 1] });
  // כרכוב עם אור נסתר
  sweep(g, [[r - 0.12, 6.46], [r - 0.5, 6.72], [r - 0.5, H0 + 0.02]], [X.white, X.gold], { ao: [0.9, 1] }); sweep(g, [[r - 0.5, H0 + 0.02], [r + 0.2, H0 + 0.02]], X.rim);
  // עמודונים של פס החלונות
  for (let i = 0; i < NSEG; i++) { const a = rad(i * DA), big = i % 4 === 0, p = { x: C.x + (r + 0.02) * Math.sin(a), z: C.z + (r + 0.02) * Math.cos(a) }; g.at(p.x, p.z, -a); g.box(0, 4.76, 0, big ? 0.3 : 0.09, 1.56, big ? 0.24 : 0.14, big ? X.white : X.ribS, { noTop: true, ao: 1 }); }
  // פילסטרים מהרצפה עד הכרכוב, כל 15 מעלות, מלבד מאחורי התצוגות והדלת
  for (let i = 0; i < 24; i++) { const deg = i * 15 + 7.5; if (Math.abs(((deg + 180) % 360) - 180) < 5) continue; if (D.EXHIBIT_PLAN && Object.values(D.EXHIBIT_PLAN).some((e) => e.deg != null && Math.abs(e.deg - deg) < panelHalf(e) + 1.2)) continue; const a = rad(deg), p = P2(deg, r - 0.05); g.at(p.x, p.z, -a); g.box(0, 0, 0, 0.62, 4.62, 0.26, X.white, { noTop: true }); g.box(0, 0, 0, 0.74, 0.22, 0.34, X.tealD); g.box(0, 4.34, 0, 0.74, 0.28, 0.34, X.gold, { bottom: true, noTop: true }); }
  g.at(0, 0, 0);
}
// עמודוני אור צבעוניים לאורך השטיח: מובילים את העין אל המרכז
function bollards(K) { const ids = Object.keys(TINT); [22.6, 20, 17.4].forEach((r, i) => { for (const s of [-1, 1]) { const x = s * 2.25, z = C.z + r, t = TINT[ids[(i * 2 + (s > 0)) % 8]]; K.put({ x, z, yaw: 0 }, 0.4, 0.4, 1.2, (g) => { g.cyl(0, 0, 0, 0.24, 0.22, 0.1, X.dark, 18); g.cyl(0, 0.1, 0, 0.13, 0.13, 0.78, X.white, 18, { noTop: true }); g.cyl(0, 0.88, 0, 0.17, 0.17, 0.05, X.gold, 18); g.cyl(0, 0.93, 0, 0.13, 0.13, 0.2, m('flat', t, { glow: 0.95 }), 18, { noTop: true }); g.ball(0, 1.13, 0, 0.13, 0.13, 0.13, m('flat', t, { glow: 0.95 }), 16, 10); }, { a: 0.5 }); } }); }
// ארבעה מוצגים על במות עגולות בין התצוגות: טלסקופ, גלובוס, מגנט ענק ומטוטלת
function podiums(K) {
  const B = (deg, tint, draw, r = 1.05) => { const p = P2(deg, 17.2), yaw = -rad(deg) + Math.PI; K.put({ ...p, yaw }, r * 1.75, r * 1.75, 1.2, (g) => { g.cyl(0, 0, 0, r + 0.12, r + 0.12, 0.08, X.dark, 28); g.cyl(0, 0.08, 0, r, r, 0.26, X.white, 28); g.cyl(0, 0.16, 0, r + 0.02, r + 0.02, 0.1, m('plaster', tint), 28, { noTop: true }); hoop(g, 0, 0.35, 0, r - 0.06, 0.02, X.rim, 28); draw(g); }); };
  const wh = m('plaster', '#ffffff'), red = m('flat', '#f0523e', { gloss: 0.4 }), blue = m('flat', '#5a9cf0', { gloss: 0.4 });
  B(62.5, '#58b2cf', (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; g.rod([Math.cos(a) * 0.62, 0.34, Math.sin(a) * 0.62], [0, 1.45, 0], 0.045, X.oak, 6); } g.ball(0, 1.5, 0, 0.14, 0.14, 0.14, X.gold, 12, 8); const a = [0.15, 1.18, -0.7], b = [-0.1, 2.35, 1.15], at = (t) => a.map((v, i) => v + (b[i] - v) * t); g.rod(a, at(0.12), 0.07, X.dark, 12); g.rod(at(0.1), at(0.6), 0.13, wh, 16); g.rod(at(0.58), at(0.94), 0.19, X.tealF, 16); g.rod(at(0.92), b, 0.22, X.gold, 18); });
  B(132.5, '#f0c33c', (g) => { g.cyl(0, 0.34, 0, 0.4, 0.3, 0.12, X.oakD, 20); g.cyl(0, 0.46, 0, 0.06, 0.06, 0.4, X.gold, 10); const y = 1.62, r = 0.72; g.ball(0, y, 0, r, r, r, m('flat', '#58b0ee', { gloss: 0.5 }), 26, 18); for (const [a, e, w, h] of [[0.3, 0.35, 0.34, 0.3], [0.7, -0.25, 0.22, 0.36], [2.2, 0.5, 0.42, 0.26], [2.9, 0.1, 0.24, 0.3], [4.1, 0.45, 0.4, 0.3], [4.7, -0.3, 0.2, 0.3], [5.4, 0.2, 0.22, 0.24]]) g.ball(Math.sin(a) * Math.cos(e) * r * 0.86, y + Math.sin(e) * r * 0.86, Math.cos(a) * Math.cos(e) * r * 0.86, w * 0.62, h * 0.62, w * 0.62, m('flat', '#7ccb74'), 12, 8); for (let i = 0; i < 20; i++) { const t0 = -1.9 + i * 0.19, t1 = t0 + 0.19, q = (t) => [Math.sin(t) * 0.86 * 0.92 + 0.0, y - Math.cos(t) * 0.86, Math.sin(t) * 0.86 * 0.39]; g.rod(q(t0), q(t1), 0.035, X.gold, 6); } });
  B(227.5, '#ee7d6c', (g) => { const q = (t) => [Math.cos(t) * 0.52, 1.5 + Math.sin(t) * 0.52, 0]; for (let i = 0; i < 14; i++) g.rod(q((i / 14) * Math.PI), q(((i + 1) / 14) * Math.PI), 0.19, i < 7 ? blue : red, 12); for (const [s, c] of [[1, blue], [-1, red]]) { g.rod([s * 0.52, 1.52, 0], [s * 0.52, 0.86, 0], 0.19, c, 12); g.rod([s * 0.52, 0.86, 0], [s * 0.52, 0.6, 0], 0.192, X.steel, 12); } for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.2 + (i % 7) * 0.09; g.rod([Math.cos(a) * r, 0.35, Math.sin(a) * r * 0.7], [Math.cos(a) * r * 0.9, 0.42 + (i % 3) * 0.05, Math.sin(a) * r * 0.6], 0.012, X.dark, 4); } });
  B(297.5, '#5fc48a', (g) => { for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) g.rod([s * 0.72, 0.34, z], [s * 0.55, 2.05, 0], 0.04, X.gold, 6); g.rod([-0.62, 2.05, 0], [0.62, 2.05, 0], 0.05, X.gold, 8); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.26, k = i === 4 ? 0.42 : 0; g.rod([x, 2.05, 0], [x + k, 0.95 + k * 0.25, 0], 0.01, X.dark, 4); g.ball(x + k, 0.85 + k * 0.25, 0, 0.128, 0.128, 0.128, [red, X.goldF, m('flat', '#5fc48a', { gloss: 0.5 }), blue, m('flat', '#a878d8', { gloss: 0.5 })][i], 16, 12); } });
}
const panelHalf = (e) => ((e.box.w / 2 + 0.9) / R0) * (180 / Math.PI);
// לוח צבעוני על הקיר מאחורי כל תצוגה, עם מסגרת זהב ושם גדול
function rings(g) {
  for (const e of Object.values(D.EXHIBIT_PLAN)) {
    if (e.deg == null) continue; const h = panelHalf(e), c = tintOf(e.id), o = { a0: e.deg - h, a1: e.deg + h, n: Math.max(4, Math.round((h * 2) / DA) * 2) }, r = R0 - 0.06;
    sweep(g, [[r, 1.34], [r, 4.6]], m('plaster', c), o);
    for (const [y0, y1] of [[1.34, 1.42], [4.5, 4.6]]) sweep(g, [[r - 0.05, y0], [r - 0.05, y1], [r, y1]], X.gold, o);
    for (const s of [-1, 1]) { const a = e.deg + s * h, p = P2(a, r); g.at(p.x, p.z, -rad(a)); g.box(0, 1.34, 0, 0.14, 3.26, 0.16, X.gold, { noTop: true }); } g.at(0, 0, 0);
    // שטיח צבעוני מתחת לתצוגה: רצועה קשתית עם שוליים
    const w = ((e.box.w / 2 + 1.1) / D.CENTER.z) * (180 / Math.PI) * 1.28, q = { a0: e.deg - w, a1: e.deg + w, n: 14 }, rc = Math.hypot(e.box.x - D.CENTER.x, e.box.z - D.CENTER.z), r1 = Math.min(R0 - 1.7, rc + e.box.d / 2 + 0.7), r0 = rc - e.box.d / 2 - 3;
    sweep(g, [[r0, 0.014], [r1, 0.014]], m('carpet', c), q); sweep(g, [[r0, 0.017], [r0 + 0.14, 0.017]], X.goldF, q); sweep(g, [[r1 - 0.14, 0.017], [r1, 0.017]], X.goldF, q);
    for (const s of [0, 1]) { const da = 0.36, o2 = s ? { a0: e.deg + w - da, a1: e.deg + w, n: 1 } : { a0: e.deg - w, a1: e.deg - w + da, n: 1 }; sweep(g, [[r0, 0.018], [r1, 0.018]], X.goldF, o2); }
    // טבעת אור תלויה מעל התצוגה
    const lp = P2(e.deg, rc - 0.9), lr = Math.min(2.3, e.box.w * 0.3), ly = 5.15; hoop(g, lp.x, ly, lp.z, lr, 0.06, m('plaster', c), 28); hoop(g, lp.x, ly - 0.055, lp.z, lr, 0.042, X.cool, 28, 'xz', 0, TAU, 4);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + rad(e.deg), top = P2(e.deg, rc - 0.9); g.rod([lp.x + Math.cos(a) * lr, ly, lp.z + Math.sin(a) * lr], [top.x, ly + 2.1, top.z], 0.012, X.dark, 4); } const an = domeAt(rc - 0.9); g.rod([lp.x, ly + 2.1, lp.z], [lp.x, an, lp.z], 0.014, X.dark, 4);
  }
}
const domeAt = (r) => H0 + DOME * Math.sqrt(Math.max(0, 1 - (r / (R0 + 0.05)) ** 2));
const RIBS = 24, LAT = [0, 16, 31, 45, 58, 70, 80];
function dome(g) {
  const r = R0 + 0.05, P = (t) => [r * Math.cos(rad(t)), H0 + DOME * Math.sin(rad(t))], pts = []; for (let t = 0; t <= 80; t += 5) pts.push(P(t));
  // אגן הזהב למעלה, שממנו תלוי מודל כוכבי הלכת
  const top = P(80); sweep(g, [top, [1.9, top[1] - 0.35], [0, top[1] - 0.5]], [X.gold, X.tealF], { n: 24 });
  for (let i = 0; i < RIBS; i++) { const a = (i / RIBS) * TAU, s = Math.sin(a), c = Math.cos(a), big = i % 2 === 0; for (let t = 0; t < 80; t += 8) { const [r0, y0] = P(t), [r1, y1] = P(t + 8); g.rod([C.x + s * (r0 - 0.12), y0 - 0.06, C.z + c * (r0 - 0.12)], [C.x + s * (r1 - 0.12), y1 - 0.1, C.z + c * (r1 - 0.12)], big ? 0.16 : 0.07, big ? X.rib : X.ribS, big ? 6 : 4); } }
  for (const t of LAT.slice(1)) { const [rr, y] = P(t); hoop(g, C.x, y - 0.12, C.z, rr - 0.15, t === 80 ? 0.24 : 0.09, t === 80 ? X.gold : X.rib, 48, 'xz', 0, TAU, 5); }
}
function floor(g) {
  const F = (r0, r1, y, mt, o) => sweep(g, [[r0, y], [r1, y]], mt, o);
  F(R0 - 1.35, R0, 0.012, X.floorT); F(R0 - 1.47, R0 - 1.35, 0.013, X.goldF); F(12.6, 15.2, 0.012, X.floorT, { n: 64 }); F(12.48, 12.6, 0.013, X.goldF, { n: 64 }); F(15.2, 15.32, 0.013, X.goldF, { n: 64 });
  // קרניים כהות בין הטבעות
  for (let i = 0; i < 24; i++) F(6.9, 12.48, 0.012, X.floorD, { a0: i * 15 + 2.5, a1: i * 15 + 7.5, n: 1 });
  // שביל צבעוני מהטבעת אל כל תצוגה
  for (const e of Object.values(D.EXHIBIT_PLAN)) { if (e.deg == null) continue; const rc = Math.hypot(e.box.x - D.CENTER.x, e.box.z - D.CENTER.z) - e.box.d / 2 - 3, c = m('terrazzo', tintOf(e.id), { gloss: 0.3 }); F(6.9, 12.48, 0.0135, c, { a0: e.deg - 5, a1: e.deg + 5, n: 3 }); F(15.32, rc, 0.0135, c, { a0: e.deg - 3.4, a1: e.deg + 3.4, n: 3 }); for (const r of [13.1, 13.9]) for (const s of [-1, 1]) { const a = rad(e.deg), q = (x, y) => [C.x + Math.sin(a) * (r + y) + Math.cos(a) * x, 0.0165, C.z + Math.cos(a) * (r + y) - Math.sin(a) * x], A = [q(0, 0.75), q(s * 0.6, 0.15), q(s * 0.6, -0.15), q(0, 0.45)]; g.quad(...(s > 0 ? A : [A[0], A[3], A[2], A[1]]), [0, 1, 0], X.white, [[0, 0], [0, 0], [0, 0], [0, 0]]); } }
  // שטיח הלילה: עיגול כחול עם כוכבים ומסלולים
  F(0, 6.2, 0.014, X.navy, { n: 48 }); F(6.05, 6.2, 0.017, X.goldF, { n: 48 }); F(5.7, 5.78, 0.017, X.goldF, { n: 48 }); F(3.35, 3.4, 0.017, X.goldF, { n: 40 }); F(0, 2.6, 0.016, X.navyD, { n: 32 });
  const star = (x, z, R, y, mt, k = 8, t = 0) => { for (let i = 0; i < k; i++) { const a = (i / k) * TAU + t, b = a + Math.PI / k, c = a - Math.PI / k, q = R * (i % 2 ? 0.62 : 1), i0 = 0.3 * R; g.quad([x, y, z], [x + Math.sin(c) * i0, y, z + Math.cos(c) * i0], [x + Math.sin(a) * q, y, z + Math.cos(a) * q], [x + Math.sin(b) * i0, y, z + Math.cos(b) * i0], [0, 1, 0], mt, [[0, 0], [0, 0], [0, 0], [0, 0]]); } };
  star(C.x, C.z, 2.3, 0.019, X.goldF); const wh = m('flat', '#e8f1ff'); for (let i = 0; i < 46; i++) { const a = hash(i) * TAU, r = 2.8 + hash(i + 50) * 2.8; star(C.x + Math.sin(a) * r, C.z + Math.cos(a) * r, 0.05 + hash(i + 90) * 0.12, 0.018, wh, 4, hash(i + 7) * 2); }
}
// המבואה: מהדלת (z=0) עד התוף
function porch(g) {
  const x = DOOR_X, z1 = C.z + R0 * Math.cos(rad(DA)) - 0.05, W = X.tealF, L = -z1;
  for (const s of [-1, 1]) { const xs = s * x, a = s < 0 ? [[xs, 0, 0], [xs, 0, z1], [xs, DOOR_H, z1], [xs, DOOR_H, 0]] : [[xs, 0, z1], [xs, 0, 0], [xs, DOOR_H, 0], [xs, DOOR_H, z1]]; g.quad(...a, [-s, 0, 0], W, [[0, 0], [L, 0], [L, DOOR_H], [0, DOOR_H]], [0.8, 0.8, 1, 1]); g.box(s * (x - 0.02), 0, z1 - 0.02, 0.32, DOOR_H + 0.16, 0.34, X.white, { bev: 0.02 }); g.box(s * (x - 0.02), 0, z1 - 0.04, 0.4, 0.3, 0.42, X.tealD); }
  g.flat(-x, z1, x, 0, DOOR_H, X.white, false); g.flat(-x * 0.7, z1 + 0.3, x * 0.7, -0.35, DOOR_H - 0.01, X.cool, false); g.box(0, DOOR_H, z1 - 0.02, 2 * x + 0.32, 0.3, 0.34, X.white, { bottom: true, bev: 0.02 }); g.box(0, DOOR_H + 0.3, z1 - 0.05, 2 * x + 0.5, 0.08, 0.42, X.gold, { bottom: true });

  g.flat(-x, z1, x, 0, 0.013, X.floorT, true);
}
// שם גדול על הלוח שמאחורי כל תצוגה
function titles(K) {
  for (const e of Object.values(D.EXHIBIT_PLAN)) { if (e.deg == null) continue; const p = P2(e.deg, R0 - 0.13), tall = e.box.h > 3, w = Math.min(tall ? 4.4 : 6, e.box.w + 0.8), h = w * 0.207, q = { ...p, yaw: -rad(e.deg) }; art(K, q, 4.4 - h, w, h, (g, W, H) => titleArt(g, W, H, e.id), { key: 'title_' + e.id, px: 300, out: 0.02 }); }
}
function titleArt(g, w, h, id) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = Art.COLORS[id]; g.fillRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); g.fillStyle = '#ffd766'; g.fillRect(w * 0.3, h * 0.84, w * 0.4, h * 0.04); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; let fs = h * 0.6; g.font = `900 ${fs}px ${Art.FONT}`; const t = g.measureText(EXHIBITS[id].name).width; if (t > w * 0.9) { fs *= (w * 0.9) / t; g.font = `900 ${fs}px ${Art.FONT}`; } g.fillText(EXHIBITS[id].name, w / 2, h * 0.46); }

/** השמיים שמעל זכוכית הכיפה: רשת אחת עם שיידר קטן — כחול, עננים שטים, ובלילה כוכבים. כיוון המבט קובע, כמו בחוץ */
export function skyDome(THREE, U) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const x = hash(i) * 256, y = hash(i + 40) * 256, n = 7; for (let k = 0; k < n; k++) { const px = x + (hash(i * 9 + k) - 0.5) * 62, py = y + (hash(i * 7 + k + 3) - 0.5) * 20, r = 9 + hash(i + k * 5) * 17; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const q = g.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); q.addColorStop(0, 'rgba(90,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r); } } }
  for (let i = 0; i < 150; i++) { const v = 110 + hash(i + 200) * 145; g.fillStyle = `rgb(0,${v | 0},0)`; g.fillRect((hash(i + 300) * 256) | 0, (hash(i + 500) * 256) | 0, 1 + (hash(i + 700) > 0.85), 1 + (hash(i + 700) > 0.85)); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace; const r = R0 + 0.05, P = []; for (let i = 0; i <= 16; i++) { const t = rad(i * 5); P.push(new THREE.Vector2(r * Math.cos(t), H0 + DOME * Math.sin(t))); }
  const geo = new THREE.LatheGeometry(P, 48), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); mat.fog = false; mat.name = 'museum-sky';
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uSky: { value: tex }, uCamL: U.uCamL, uExp: U.uExp, uDay: U.uDay, uTimeR: U.uTimeR, uC: { value: new THREE.Vector3(C.x, 0, C.z) } }); sh.vertexShader = 'uniform vec3 uC; varying vec3 vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position + uC;');
    sh.fragmentShader = 'uniform sampler2D uSky; uniform vec3 uCamL; uniform float uExp; uniform float uDay; uniform float uTimeR; varying vec3 vS;\n' + sh.fragmentShader.replace('#include <color_fragment>', `vec3 d = normalize(vS - uCamL); float e = max(d.y, 0.0); vec2 q = d.xz / (d.y + 0.35); float cl = texture2D(uSky, q * 0.42 + vec2(uTimeR * 0.0012, 0.0)).r; cl = smoothstep(0.3, 0.95, cl) * smoothstep(0.02, 0.25, e);
  vec3 day = mix(vec3(0.42, 0.72, 1.0), vec3(0.06, 0.28, 0.80), smoothstep(0.0, 0.9, e)); day = mix(day, vec3(1.05), cl * 0.85); float sun = max(0.0, dot(d, normalize(vec3(0.33, 0.82, -0.46)))); day += vec3(1.0, 0.85, 0.55) * pow(sun, 60.0) * 0.6;
  vec3 ni = mix(vec3(0.05, 0.075, 0.17), vec3(0.010, 0.018, 0.055), smoothstep(0.0, 0.7, e)); ni += texture2D(uSky, q * 0.8).g * vec3(0.9, 0.95, 1.1) * step(0.35, texture2D(uSky, q * 0.8).g) * (1.0 - cl);
  diffuseColor.rgb = mix(ni, day, uDay) * uExp;`); };
  mat.customProgramCacheKey = () => 'museum-sky-1'; const me = new THREE.Mesh(geo, mat); me.name = 'museum-sky'; me.position.set(C.x, 0, C.z); me.frustumCulled = false; me.userData.free = () => { tex.dispose(); geo.dispose(); mat.dispose(); }; return me;
}
/** נורות: כתם חזק על כל תצוגה, עיגול במרכז ובכניסה. הערכה אופה אותן לטקסטורת האור */
export const LAMPS = [
  ...Object.values(D.EXHIBIT_PLAN).filter((e) => e.deg != null).flatMap((e) => { const rc = Math.hypot(e.box.x - D.CENTER.x, e.box.z - D.CENTER.z), k = e.id === 'light' ? 0.35 : 1, s = (e.box.w * 0.3 / rc) * 57.3; return [-1, 0, 1].map((i) => ({ ...P2(e.deg + i * s, rc - 0.8), w: 0.7, d: 0.7, round: true, power: 1.05 * k, range: 4.6 })); }),
  ...[0, 60, 120, 180, 240, 300].map((a) => ({ ...P2(a, 5.2), w: 0.6, d: 0.6, round: true, power: 0.75, range: 5 })), { ...P2(0, 0), w: 2.2, d: 2.2, round: true, power: 1, range: 6 },
  { x: 0, z: -4.5, w: 1.6, d: 1.6, round: true, power: 0.9, range: 5.5 }, { ...P2(17, 24), w: 0.6, d: 0.6, round: true, power: 0.8, range: 4 }, { ...P2(-17, 24), w: 0.6, d: 0.6, round: true, power: 0.8, range: 4 }, { ...P2(180, 21.5), w: 1, d: 1, round: true, power: 1, range: 5 },
];

/** אחרי האפייה: אור היום נכנס דרך הכיפה — כתם שמש גדול עם צל הצלעות, הצללה לאורך התוף, ותא חשוך לתצוגת האור */
export function paintLight(S) {
  const L = S.light; if (!L) return; const im = L.tex.image, d = im.data, W = im.width, H = im.height, r = L.rect, sx = C.x - 3.5, sz = C.z + 4, SR = 12.5, e = D.EXHIBIT_PLAN.light.box, lp = pt(e.x, e.z, e.ry), cs = Math.cos(lp.yaw), sn = Math.sin(lp.yaw);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = (j * W + i) * 4, x = r.x + (i + 0.5) / (W * r.z), z = r.y + (j + 0.5) / (H * r.w), dx = x - C.x, dz = z - C.z, q = Math.hypot(dx, dz);
    let day = 0.56, lamp = 1; if (q > R0) { day = 0.5; } else { const k = Math.max(0, (q - R0 + 2.4) / 2.4); lamp = 1 - 0.12 * k * k; }
    const ux = x - sx, uz = z - sz, u = Math.hypot(ux, uz) / SR;
    if (u < 1.04) { const a = Math.atan2(ux, uz) / (TAU / RIBS), f = Math.abs(a - Math.round(a)) * (TAU / RIBS) * u * SR, rib = Math.min(1, Math.max(0, (f - 0.12) / 0.2)); let ring = 1; for (const t of LAT) ring = Math.min(ring, Math.max(0, (Math.abs(u - Math.cos(rad(t))) * SR - 0.1) / 0.18)); const edge = Math.min(1, Math.max(0, (1.04 - u) / 0.05)); day += edge * 0.4 * (0.35 + 0.65 * Math.min(rib, ring, 1)) * (u < Math.cos(rad(80)) ? 0.3 : 1); }
    const lx = (x - lp.x) * cs + (z - lp.z) * sn, lz = -(x - lp.x) * sn + (z - lp.z) * cs, b = Math.max(Math.abs(lx) - e.w / 2, Math.abs(lz + 0.1) - e.d / 2); if (b < 0.25) { const k = Math.min(1, Math.max(0, (0.25 - b) / 0.5)); day *= 1 - 0.78 * k; lamp *= 1 - 0.42 * k; }
    d[o] = Math.min(255, d[o] * lamp); d[o + 1] = Math.round(Math.max(0, Math.min(1, day)) * 255);
  }
  L.tex.needsUpdate = true;
}

// ---------- ריהוט האולם ----------
const post = (K, p, w, h, y, draw, o = {}) => { K.put(p, p.w, p.d, p.h, (g) => { for (const s of w > 1.3 ? [-1, 1] : [0]) { g.box(s * (w / 2 - 0.12), 0, 0.05, 0.1, y + (o.back ? h : 0.1), 0.1, X.dark); g.cyl(s * (w / 2 - 0.12), 0, 0.05, 0.26, 0.24, 0.05, X.dark, 16); } g.box(0, y - 0.07, 0, w + 0.14, h + 0.14, 0.09, o.frame || X.gold, { bottom: true, bev: 0.02, ao: 1 }); g.box(0, y - 0.03, -0.04, w + 0.04, h + 0.06, 0.03, X.white, { bottom: true, ao: 1 }); }); if (draw) art(K, p, y, w, h, draw, { out: 0.058, key: o.key, px: o.px }); };
const live = (K, p, w, h, y, id, draw, fps = 1, px = 360, out = 0.062) => { const f = K.pt(p, 0, -out); K.screen({ x: f.x, z: f.z, y, w, h, yaw: p.yaw, px, fps, id, draw }); };
export const FURN = {
  curved_bench(K, p) { // ספסל קשתי: רדיוס 4.5 סביב המרכז
    const deg = (Math.atan2(p.x - C.x, p.z - C.z) * 180) / Math.PI, h = 17.6, o = { a0: deg - h, a1: deg + h, n: 10 }, r = Math.hypot(p.x - C.x, p.z - C.z), blue = m('leather', '#4f7fd0');
    K.put([0, 0, 0], 0, 0, 0, (g) => { sweep(g, [[r + 0.24, 0.02], [r + 0.24, 0.34]].reverse(), X.oakD, o); sweep(g, [[r - 0.24, 0.02], [r - 0.24, 0.34]], X.oakD, o); sweep(g, [[r - 0.3, 0.34], [r - 0.3, 0.45], [r - 0.26, 0.48], [r + 0.26, 0.48], [r + 0.3, 0.45], [r + 0.3, 0.34]], [blue, blue, blue, blue, blue], o); for (const s of [-1, 1]) { const q = P2(deg + s * h, r); g.at(q.x, q.z, -rad(deg + s * h) + Math.PI / 2); g.box(0, 0, 0, 0.62, 0.52, 0.08, X.oak, { bev: 0.02 }); } g.at(0, 0, 0); });
    for (const i of [-1, 0, 1]) { const q = P2(deg + i * 11.6, r); K.solid(q.x, q.z, 0.95, 0.6, -rad(deg + i * 11.6), 0.5, { a: 0.5 }); }
  },
  planet_console(K, p, q, R) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0, 1.4, 0.12, 0.6, X.dark); g.box(0, 0.12, 0.04, 1.2, 0.72, 0.44, X.tealF, { bev: 0.03 }); g.box(0, 0.84, 0, 1.4, 0.08, 0.6, X.gold, { bev: 0.02, bottom: true }); g.box(0, 0.92, 0.14, 1.12, 0.84, 0.1, X.dark, { bev: 0.02 }); ['#5cb4ea', '#f5b700', '#ee7d6c'].forEach((c, i) => g.cyl(-0.32 + i * 0.32, 0.92, -0.14, 0.08, 0.07, 0.06, m('flat', c, { glow: 0.5 }), 14)); }); live(K, p, 1.02, 0.73, 0.98, 'planets', (g, w, h, t, r) => Art.planetScreen(g, w, h, { sel: r && r.museum ? r.museum.x.planets.sel : null }), 2, 320, -0.085); void q; void R; },
  sign_post(K, p, q) { const [name, st] = q.art, S = Art.SIZES[name]; if (S.live) { post(K, p, 1.05, 1.33, 0.75, null); live(K, p, 1.05, 1.33, 0.75, 'card', (g, w, h, t, R) => S.fn(g, w, h, { stamps: (R && R.museum && R.museum.stamps) || {} }), 0.5, 360); return; } const h = name === 'museumMap' ? 1.86 : 0.76, w = (h * S.w) / S.h; post(K, p, w, h, name === 'museumMap' ? 0.62 : 0.95, (g, W, H) => S.fn(g, W, H, st), { key: 'a_' + name + (st.id || ''), px: Math.round(S.w * 0.8), back: true }); },
  hanging_sign(K, p) { K.put(p, 0, 0, 0, (g) => { g.box(0, 3.72, 0.03, 5.2, 1.2, 0.1, X.gold, { bottom: true, bev: 0.02 }); for (const s of [-1, 1]) g.rod([s * 2.3, 4.9, 0], [s * 2.3, 9.6, 0], 0.02, X.dark, 4); }); art(K, p, 3.8, 5, 1.05, Art.entranceSign, { out: 0.035, key: 'entrance', px: 560 }); const b = { ...p, yaw: p.yaw + Math.PI }; art(K, b, 3.8, 5, 1.05, (g, w, h) => { g.fillStyle = '#0e2430'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd98a'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.56}px ${Art.FONT}`; g.fillText(SIGNS.door, w / 2, h * 0.52); }, { out: 0.095, key: 'exit', px: 320 }); },
  reception_desk(K, p, q) {
    const c = q.id === 'prize_desk' ? '#f0bf4a' : '#3a93b4', t = m('slats', c, { scale: 1.2 });
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0, p.w - 0.1, 0.1, p.d - 0.12, X.dark); g.box(0, 0.1, 0, p.w - 0.06, p.h - 0.17, p.d - 0.08, t, { bev: 0.02 }); g.box(0, p.h - 0.07, 0, p.w + 0.1, 0.07, p.d + 0.1, X.white, { bev: 0.02, bottom: true }); g.box(0, 0.12, -p.d / 2 + 0.02, p.w - 0.1, 0.035, 0.03, X.rim, { bottom: true });
      if (q.id === 'prize_desk') { for (const [i, k] of [[-1, '#5cb4ea'], [0, '#ee7d6c'], [1, '#5fc48a']]) { g.cyl(i * 0.45 + 0.5, p.h, 0.05, 0.1, 0.12, 0.05, X.oakD, 12); g.cyl(i * 0.45 + 0.5, p.h + 0.05, 0.05, 0.03, 0.05, 0.14, X.gold, 10); g.ball(i * 0.45 + 0.5, p.h + 0.27, 0.05, 0.1, 0.1, 0.1, m('flat', k, { gloss: 0.6 }), 12, 8); } } else { g.box(0.9, p.h, 0.1, 0.5, 0.3, 0.06, X.dark, { bev: 0.02 }); g.box(-0.9, p.h, -0.1, 0.34, 0.05, 0.46, M.paper); g.cyl(-0.3, p.h, 0, 0.06, 0.07, 0.12, m('flat', '#ee7d6c'), 10); } });
    art(K, p, 0.36, 1.7, 0.57, Art[q.art[0]], { out: p.d / 2 - 0.03, key: q.art[0], px: 256 });
  },
  office_chair(K, p) { K.chair(p, { kind: 'office', color: '#4f7fd0' }); },
  bench(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (let i = 0; i < 4; i++) g.box(0, 0.4, -0.2 + i * 0.135, p.w, 0.055, 0.115, X.oak, { bottom: true, bev: 0.012 }); for (const s of [-1, 1]) { g.box(s * (p.w / 2 - 0.25), 0, 0, 0.1, 0.4, 0.44, X.tealD); } }); },
  plant(K, p, q) { K.plant(p, { s: q.h / 1.25, n: 22, pot: '#f0bf4a' }); },
  screen(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.02, 3, 2.6, 0.12, X.tealF, { bev: 0.02 }); g.box(0, 0.5, -0.04, 2.6, 1.96, 0.05, X.gold, { bottom: true, bev: 0.015 }); for (const s of [-1, 1]) g.box(s * 1.35, 0, 0, 0.12, 0.08, 0.7, X.dark); }); live(K, p, 2.44, 1.83, 0.565, 'cert', (g, w, h, t, R) => (R && R.museum && R.museum.prize ? Art.certificate(g, w, h, { prize: true }) : certWait(g, w, h, R)), 0.5, 384, 0.075); },
  poster(K, p, q) { K.put(p, 0, 0, 0, (g) => g.box(0, p.y - 0.05, 0.0, p.w + 0.1, p.h + 0.1, 0.05, X.oakD, { bottom: true, bev: 0.012 })); art(K, p, p.y, p.w, p.h, (g, w, h) => Art.poster(g, w, h, q.art[1]), { out: 0.034, key: 'poster' + q.art[1].i, px: 230 }); },
  round_rug() {}, rug(K) { // השטיח שמוביל מהכניסה אל המרכז
    K.put([0, 0, 0], 0, 0, 0, (g) => { const z0 = -2.6, z1 = C.z + 6.5, w = 1.7; g.flat(-w, z1, w, z0, 0.018, m('carpet', '#3a93b4'), true); for (const s of [-1, 1]) g.flat(s > 0 ? w - 0.16 : -w, z1, s > 0 ? w : -w + 0.16, z0, 0.021, X.goldF, true); for (let i = 0; i < 9; i++) { const z = z0 - 1.2 - i * 2.15; for (const s of [-1, 1]) g.quad(...(s < 0 ? [[0, 0.022, z - 0.9], [-0.42, 0.022, z], [-0.42, 0.022, z + 0.24], [0, 0.022, z - 0.66]] : [[0, 0.022, z - 0.9], [0, 0.022, z - 0.66], [0.42, 0.022, z + 0.24], [0.42, 0.022, z]]), [0, 1, 0], m('flat', '#8fd0e6'), [[0, 0], [0, 0], [0, 0], [0, 0]]); } });
  },
};
function certWait(g, w, h, R) { const n = R && R.museum ? Object.keys(R.museum.stamps).length : 0; g.fillStyle = '#12324a'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd98a'; g.font = `900 ${h * 0.13}px ${Art.FONT}`; g.fillText('תעודת חוקר צעיר', w / 2, h * 0.2); g.fillStyle = '#e8f4fa'; g.font = `600 ${h * 0.075}px ${Art.FONT}`; g.fillText(n >= 9 ? 'גשו לדוכן לקבל אותה' : 'מחכה כאן למי שאסף תשע חותמות', w / 2, h * 0.36); for (let i = 0; i < 9; i++) { const x = w * (0.86 - (i % 9) * 0.09), y = h * 0.62; g.beginPath(); g.arc(x, y, w * 0.034, 0, 7); g.fillStyle = i < n ? '#f5b700' : '#2b536c'; g.fill(); } g.fillStyle = '#9fd0e6'; g.font = `800 ${h * 0.08}px ${Art.FONT}`; g.fillText(n + ' מתוך 9', w / 2, h * 0.83); }

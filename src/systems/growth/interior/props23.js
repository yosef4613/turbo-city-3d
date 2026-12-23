// פנים מוסך טורבו — החפצים של שלבים 2 ו-3 (r4-gfx-inside2): כל חפץ בצורה שלו (לא קופסה), ממוזג לרשת החדר דרך K. בלי קריאות ציור נוספות
// (חוץ מרשת אחת לכל שלב — flush, ומיריעות שקופות — sheet).
// מערכת הצירים של חפץ: P(lx, lz). בכל החפצים החזית (מגירות, מסך, דלת) פונה ל-‎-lz: ‏yaw=0 — אל הכניסה; yaw=π/2 — אל ‎-x; ‏yaw=-π/2 — אל +x; ‏yaw=π — אל העומק.
// חפצי קיר מקבלים את הנקודה על הקיר עצמו. גלגלים וצינורות (גופי סיבוב שוכבים) — רק בכפולות של 90°.
import * as THREE from 'three';
import { Geo, col } from '../../city/geo.js';
import { buildCar } from '../../vehicles/mesh_car.js';
import { SURF, markKind } from '../../../shared/interior_surf.js';
import { carInfo } from './cars.js';

const P2 = Math.PI * 2, CH = '#c9ced2', STEEL = '#8d959b', DARK = '#23262a', RUB = '#1b1d20', RED = '#b3261e', YEL = '#F5B700', WHITE = '#eef0ee';

// ---------- רשת נוספת אחת לשלב ----------
// גופי סיבוב שוכבים (ב-K.lathe סדר הקודקודים שלהם הפוך, והפאות הקדמיות נעלמות — לכן כאן), הרכב המפורק ונייר המיסוך. flush(K) — פעם אחת בסוף הבנייה
const EX = new WeakMap();
const ex = (K) => { let g = EX.get(K); if (!g) EX.set(K, (g = new Geo(16384))); return g; };
export function flush(K) {
  const g = EX.get(K); if (!g || !g.count) return;
  const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true })); m.name = 'garage-props'; m.renderOrder = 1; m.matrixAutoUpdate = false; K.moving(m, () => {}); EX.delete(K);
}
function lyingLathe(G, x, y, z, prof, seg, c, axis, mat) {
  const n0 = G.count, base = col(c), X = axis === 'x', T = (r, h, a) => { const p = Math.cos(a) * r, q = Math.sin(a) * r; return X ? [h, p, q] : [q, p, h]; };
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, h0, c0] = prof[i], [r1, h1] = prof[i + 1], cl = c0 ? col(c0) : base, dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * P2, a1 = ((k + 1) / seg) * P2, V = (r, h, a) => { const p = T(r, h, a), n = T(dh / l, -dr / l, a); G.v(x + p[0], y + p[1], z + p[2], n[0], n[1], n[2], cl[0], cl[1], cl[2], 0, 0, 0, 0, 0, 0); };
      const tri = (a, b, d) => { if (X) { V(...a); V(...b); V(...d); } else { V(...a); V(...d); V(...b); } }, A0 = [r0, h0, a0], A1 = [r0, h0, a1], B0 = [r1, h1, a0], B1 = [r1, h1, a1];
      if (r0 > 0.002) tri(A0, A1, B1); if (r1 > 0.002) tri(A0, B1, B0);
    }
  }
  markKind(G, n0, SURF[mat] ?? 0);
}

// ---------- מסגרת מקומית ----------
export function frame(K, x, z, yaw = 0, y0 = 0) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), al = Math.abs(cs) > 0.5;
  const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  const f = {
    K, P, yaw, face: yaw + Math.PI,
    // תיבה; מדבקה דקה (עומק עד 12 מ"מ, מעל 30 ס"מ) — רק הפנים הקדמיות: 2 משולשים במקום 12
    b(lx, y, lz, w, d, h, c, mat = 'paint', o) { if (d <= 0.012 && y0 + y >= 0.3) return f.q(lx, y, lz + (o && o.back ? d / 2 : -d / 2), w, h, c, mat, o && o.back); const [px, pz] = P(lx, lz); K.box(px, y0 + y, pz, w, d, h, c, { yaw, mat, noAO: !(o && o.ao), ...o }); },
    q(lx, y, lz, w, h, c, mat = 'paint', back = false) { const s = back ? -1 : 1, a = P(lx + s * w / 2, lz), b = P(lx - s * w / 2, lz); K.wall(a[0], a[1], b[0], b[1], y0 + y, y0 + y + h, c, { mat, solid: false, full: [500, 1000, 500, 1000] }); },
    r(ax, ay, az, bx, by, bz, t, c, mat = 'metal') { const a = P(ax, az), b = P(bx, bz); K.beam(a[0], y0 + ay, a[1], b[0], y0 + by, b[1], t, c, { mat }); },
    path(pts, t, c, mat) { for (let i = 0; i + 1 < pts.length; i++) f.r(...pts[i], ...pts[i + 1], t, c, mat); },
    // גוף סיבוב: axis — בלי (עומד), 'x' או 'z' מקומיים
    l(lx, y, lz, prof, seg, c, mat = 'paint', axis, o) {
      const [px, pz] = P(lx, lz); let ax, s = 1;
      if (axis) { const q = axis === 'x' ? (al ? ['x', cs] : ['z', -sn]) : (al ? ['z', cs] : ['x', sn]); ax = q[0]; s = q[1]; }
      const pr = s >= 0 ? prof : prof.map((p, i) => [p[0], -p[1], i ? prof[i - 1][2] : undefined]).reverse();
      if (ax) lyingLathe(ex(K), px, y0 + y, pz, pr, seg, c, ax, mat); else K.lathe(px, y0 + y, pz, pr, seg, c, { mat, noAO: true, ...o });
    },
    sign(lx, y, lz, w, h, draw, em = [0.5, 0.6], px = 256) { const [a, b] = P(lx, lz); K.sign(a, y0 + y, b, w, h, draw, yaw + Math.PI, em, px); },
    col(w, d, lx = 0, lz = 0) { const [a, b] = P(lx, lz); K.col.box(a, b, (al ? w : d) / 2, (al ? d : w) / 2); },
    caster(lx, lz, r = 0.055) { f.b(lx, 0, lz, 0.035, r * 1.9, r * 1.8, RUB, 'rubber'); f.b(lx, r, lz, 0.055, 0.05, r + 0.02, STEEL, 'metal'); },
  };
  return f;
}
const cylP = (r, h, r1 = r) => [[0.001, 0], [r, 0], [r1, h], [0.001, h]];
const canP = (r, h) => [[r, 0], [r, h], [r * 0.9, h + 0.008], [0.001, h + 0.008]];

// ---------- רכב וגלגלים ----------
export function tireLP(f, lx, y, lz, r = 0.33, w = 0.22, axis = 'x', rim = 0, seg = 12) {
  const q = w / 2, o = axis ? 0 : q;
  f.l(lx, y, lz, [[r * 0.6, o - q], [r * 0.9, o - q], [r, o - q * 0.55], [r, o + q * 0.55], [r * 0.9, o + q], [r * 0.6, o + q]], seg, '#26282b', 'rubber', axis);
  if (rim) f.l(lx, y, lz, [[0.001, o - q * 0.5], [r * 0.2, o - q * 0.55], [r * 0.5, o - q * 0.3], [r * 0.62, o - q * 0.95]], 10, '#b9c0c5', 'chrome', axis);
}
// חישוק סגסוגת על קיר (פונה לחזית): שפה מבריקה, צלחת כהה, חישורים וטבור
export function alloy(f, lx, y, lz, r, n = 5, c = '#d5dadd') {
  f.l(lx, y, lz, [[0.001, -0.02, '#2a2e32'], [r * 0.8, -0.02, c], [r * 0.86, -0.1, c], [r, -0.1, c]], 12, c, 'carpaint', 'z');
  for (let k = 0; k < n; k++) { const a = k / n * P2 + 0.3; f.r(lx + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1, lz - 0.075, lx + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, lz - 0.085, r * (n > 6 ? 0.1 : 0.17), c, 'carpaint'); }
  f.l(lx, y, lz, [[0.001, -0.115], [r * 0.17, -0.11], [r * 0.2, -0.06]], 8, c, 'chrome', 'z');
}
// מנוע V: גוש, אגן שמן, ראשים, מכסי שסתומים, סעפת יניקה, גלגלות ורצועה, אלטרנטור, סעפות פליטה. (lx,y,lz) — מרכז התחתית
export function engine(f, lx, y, lz, c = RED) {
  f.b(lx, y, lz, 0.28, 0.46, 0.14, '#2f3338', 'metal'); f.b(lx, y + 0.14, lz, 0.38, 0.6, 0.2, '#747d84', 'metal');
  for (const s of [-1, 1]) {
    f.b(lx + s * 0.17, y + 0.32, lz, 0.2, 0.58, 0.11, '#99a1a7', 'metal'); f.b(lx + s * 0.18, y + 0.43, lz, 0.17, 0.54, 0.07, c, 'carpaint');
    for (let k = 0; k < 3; k++) { f.r(lx + s * 0.26, y + 0.36, lz - 0.18 + k * 0.18, lx + s * 0.35, y + 0.24, lz - 0.14 + k * 0.17, 0.045, '#7a4a30', 'metal'); f.b(lx + s * 0.18, y + 0.5, lz - 0.18 + k * 0.18, 0.04, 0.04, 0.03, RUB, 'rubber'); }
    f.r(lx + s * 0.35, y + 0.24, lz - 0.22, lx + s * 0.35, y + 0.2, lz + 0.34, 0.06, '#7a4a30', 'metal');
  }
  f.b(lx, y + 0.36, lz + 0.02, 0.16, 0.42, 0.14, CH, 'metal'); f.l(lx, y + 0.5, lz + 0.02, [[0.13, 0], [0.13, 0.07], [0.05, 0.09], [0.001, 0.09]], 12, '#c8312b', 'carpaint');
  const pul = (dx, dy, r) => f.l(lx + dx, y + dy, lz - 0.3, [[0.001, -0.07], [r, -0.07], [r, -0.02], [r * 0.4, 0]], 10, CH, 'chrome', 'z');
  pul(0, 0.12, 0.1); pul(0.17, 0.32, 0.06); pul(-0.17, 0.3, 0.07);
  f.path([[-0.1, 0.12], [-0.24, 0.3], [-0.17, 0.375], [0.17, 0.385], [0.23, 0.3], [0.1, 0.1], [-0.02, 0.02], [-0.1, 0.12]].map(([a, b]) => [lx + a, y + b, lz - 0.345]), 0.022, RUB, 'rubber');
  f.l(lx - 0.25, y + 0.24, lz - 0.2, [[0.001, -0.08], [0.075, -0.07], [0.075, 0.08], [0.001, 0.08]], 8, STEEL, 'metal', 'z');
}
export function engineStand(K, x, z, yaw = 0, c = RED) {
  const f = frame(K, x, z, yaw);
  f.b(0, 0.1, 0.1, 0.08, 1.05, 0.08, '#2f5f96', 'carpaint', { ao: 1 }); f.b(0, 0.1, 0.62, 0.86, 0.08, 0.08, '#2f5f96', 'carpaint'); f.b(0, 0.1, -0.42, 0.5, 0.08, 0.08, '#2f5f96', 'carpaint');
  for (const s of [-1, 1]) { f.caster(s * 0.4, 0.62); f.caster(s * 0.22, -0.42); }
  f.b(0, 0.18, 0.55, 0.1, 0.1, 0.82, '#2f5f96', 'carpaint'); f.r(0, 0.2, 0.05, 0, 0.7, 0.5, 0.06, '#2f5f96', 'carpaint'); f.b(0, 0.76, 0.47, 0.3, 0.06, 0.3, STEEL, 'metal'); f.r(0.05, 0.95, 0.6, 0.5, 0.95, 0.62, 0.03, CH, 'chrome');
  engine(f, 0, 0.62, 0.1, c); f.col(0.9, 1.2); K.stain(x, z, 0.55, 0.5); K.part('engine');
}
// מנוף מנוע: רגליים על גלגלים, תורן, זרוע, בוכנה הידראולית, שרשרת ומנוע תלוי
export function hoist(K, x, z, yaw = 0, o = {}) {
  const f = frame(K, x, z, yaw), c = o.c || '#e0601f';
  for (const s of [-1, 1]) { f.r(s * 0.3, 0.14, 0.45, s * 0.46, 0.14, -1.15, 0.08, c, 'carpaint'); f.caster(s * 0.46, -1.12, 0.07); f.caster(s * 0.3, 0.45, 0.07); f.r(s * 0.3, 0.16, 0.4, 0, 0.95, 0.42, 0.05, c, 'carpaint'); }
  f.b(0, 0.1, 0.45, 0.74, 0.1, 0.09, c, 'carpaint', { ao: 1 }); f.b(0, 0.18, 0.45, 0.11, 0.12, 1.5, c, 'carpaint');
  f.r(0, 1.64, 0.5, 0, 2.0, -0.72, 0.1, c, 'carpaint'); f.r(0, 1.92, -0.45, 0, 2.06, -0.95, 0.07, '#2b2f33', 'metal');
  f.r(0, 0.7, 0.38, 0, 1.3, 0.1, 0.09, '#23262a', 'metal'); f.r(0, 1.3, 0.1, 0, 1.78, -0.02, 0.045, CH, 'chrome'); f.r(0.06, 0.75, 0.4, 0.3, 1.15, 0.62, 0.025, CH, 'chrome');
  for (let k = 0; k < 7; k++) f.b(0, 1.95 - k * 0.075, -0.95, k % 2 ? 0.055 : 0.02, k % 2 ? 0.02 : 0.055, 0.085, '#8d959b', 'metal');
  f.path([[0, 1.43, -0.95], [0.05, 1.37, -0.95], [0.03, 1.3, -0.95], [-0.05, 1.33, -0.95]], 0.03, '#c8312b', 'carpaint');
  if (o.engine !== false) { engine(f, 0, 0.62, -0.95, o.ec || '#2f6fb0'); for (const s of [-1, 1]) f.r(0, 1.32, -0.95, s * 0.16, 1.12, -0.95 + s * 0.2, 0.025, '#8d959b', 'metal'); }
  f.col(1.0, 1.7, 0, -0.35); { const [a, b] = f.P(0, -0.9); K.stain(a, b, 0.6, 0.45); } K.part('enginehoist');
}
// רכב מפורק: בלי גלגלים, על ארבעה מגבהים, מכסה פתוח, בלי דלת אחת (רואים מושבים והגה), דיסקי בלם חשופים. רשת אחת
export function strippedCar(K, x, z, yaw, color, o = {}) {
  const type = o.type || 'sedan', info = carInfo(type), M = buildCar(info, 1), lift = 0.3, g0 = K.carGeo(color, { type, hood: true }), P = g0.attributes.position.array, q = g0.attributes.aPar.array, n = g0.attributes.position.count;
  const keep = [], dz0 = -info.len * 0.12, dz1 = info.len * 0.075;
  for (let i = 0; i < n; i += 3) {
    let wheel = false;
    for (const w of M.wheels || []) { let all = true; for (let k = i; k < i + 3 && all; k++) { const dx = P[k * 3] - w.x, dy = P[k * 3 + 1] - w.y, dz = P[k * 3 + 2] - w.z; if (Math.abs(dx) > info.tw * 0.75 + 0.02 || dy * dy + dz * dz > info.r * info.r * 1.03 || (Math.abs(q[k * 4] - 5) > 0.5 && Math.abs(q[k * 4] - 10) > 0.5)) all = false; } if (all) { wheel = true; break; } }
    if (wheel) continue;
    // הדלת הקדמית בצד s: משולשים בצד הרכב בתחום הדלת
    const cx = (P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3, cy = (P[i * 3 + 1] + P[i * 3 + 4] + P[i * 3 + 7]) / 3, cz = (P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3;
    if (o.door && cx * o.door > info.w * 0.36 && cz > dz0 && cz < dz1 && cy > info.r * 0.9 && cy < info.h * 0.93) continue;
    keep.push(i);
  }
  { const G = ex(K), A = g0.attributes, cs = Math.cos(yaw), sn = Math.sin(yaw), ga = (at, i) => [at.getX(i), at.getY(i), at.getZ(i)];
    for (const t of keep) for (let i = t; i < t + 3; i++) { const p = ga(A.position, i), nn = ga(A.normal, i), c = ga(A.color, i); G.v(x + p[0] * cs + p[2] * sn, p[1] + lift, z - p[0] * sn + p[2] * cs, nn[0] * cs + nn[2] * sn, nn[1], -nn[0] * sn + nn[2] * cs, c[0], c[1], c[2], A.aFac.getX(i), A.aFac.getY(i), q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); } }
  g0.dispose();
  const f = frame(K, x, z, yaw);
  for (const w of M.wheels || []) { const s = Math.sign(w.x); // דיסק, קליפר, טבור
    f.l(w.x - s * 0.02, w.y + lift, w.z, [[0.001, -0.05], [0.07, -0.05], [0.075, -0.015], [0.16, -0.015], [0.16, 0.015], [0.075, 0.015], [0.07, 0.05], [0.001, 0.05]], 12, '#9aa1a6', 'chrome', 'x'); f.b(w.x - s * 0.02, w.y + lift + 0.06, w.z + 0.1, 0.09, 0.12, 0.13, '#c8312b', 'carpaint'); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stand(f, sx * info.w * 0.3, sz * info.len * 0.2, info.r * 0.62 + lift);
  if (o.door) { // פנים הרכב מבעד לפתח: רצפה, מושב, הגה, לוח מחוונים
    const s = o.door, y = lift + info.r * 0.8, w = info.w;
    f.b(0, y, (dz0 + dz1) / 2, w * 0.78, dz1 - dz0 + 0.7, 0.05, '#2b2d30', 'carpet'); f.b(-s * w * 0.36, y, 0, 0.04, dz1 - dz0 + 0.5, 0.42, '#3a3d42', 'leather');
    for (const e of [-1, 1]) { f.b(e * w * 0.2, y + 0.05, dz1 - 0.28, 0.46, 0.46, 0.16, '#4a3f38', 'leather'); f.b(e * w * 0.2, y + 0.16, dz1 + 0.0, 0.44, 0.12, 0.5, '#54483f', 'leather'); }
    f.b(0, y + 0.22, dz0 - 0.02, w * 0.74, 0.24, 0.24, '#26292d', 'leather'); f.l(s * w * 0.2, y + 0.42, dz0 + 0.2, [[0.15, -0.012], [0.17, -0.012], [0.17, 0.012], [0.15, 0.012]], 12, RUB, 'rubber', 'z');
  }
  K.col.box(x, z, Math.abs(Math.cos(yaw)) > 0.5 ? info.w / 2 : info.len / 2, Math.abs(Math.cos(yaw)) > 0.5 ? info.len / 2 : info.w / 2); K.stain(x, z, 1.5, 0.35); K.part('stripped');
  return info;
}
// מגבה (ג'ק סטנד): שלוש רגליים, שן ואוכף
export function stand(f, lx, lz, h = 0.42, c = '#e0a020') {
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.r(lx + a * 0.13, 0.01, lz + b * 0.13, lx + a * 0.03, h * 0.72, lz + b * 0.03, 0.035, c, 'carpaint');
  f.b(lx, 0.02, lz, 0.28, 0.28, 0.02, c, 'carpaint', { ao: 1 }); f.b(lx, h * 0.6, lz, 0.05, 0.05, h * 0.36, STEEL, 'metal'); f.b(lx, h - 0.03, lz, 0.1, 0.12, 0.03, STEEL, 'metal');
}
// דלת, כנף, פגוש ואגזוז תלויים על הקיר
export function bodyPanels(K, x, y, z, yaw, c) {
  const f = frame(K, x, z, yaw, y);
  f.b(0, 0, -0.07, 1.05, 0.08, 0.52, c, 'carpaint'); f.b(0, 0.18, -0.115, 1.0, 0.02, 0.035, '#1b1d20', 'rubber'); f.b(0.34, 0.36, -0.125, 0.17, 0.03, 0.035, CH, 'chrome'); f.b(0.02, 0.52, -0.05, 0.92, 0.02, 0.4, '#1a262e', 'glass');
  f.path([[-0.52, 0.5, -0.07], [-0.2, 0.95, -0.07], [0.5, 0.95, -0.07], [0.52, 0.5, -0.07]], 0.055, c, 'carpaint');
  for (const s of [-0.35, 0.35]) f.r(s, 0.98, 0, s, 0.98, -0.12, 0.03, STEEL, 'metal');
  // כנף: קשת גלגל מעל פס
  const X = 1.35, A = []; for (let k = 0; k <= 7; k++) { const a = Math.PI * k / 7; A.push([X - Math.cos(a) * 0.36, 0.08 + Math.sin(a) * 0.36, -0.06]); }
  f.path(A, 0.075, c, 'carpaint'); f.b(X, 0.42, -0.05, 0.98, 0.06, 0.2, c, 'carpaint'); f.b(X - 0.43, 0.08, -0.05, 0.13, 0.06, 0.36, c, 'carpaint'); f.b(X + 0.43, 0.08, -0.05, 0.13, 0.06, 0.36, c, 'carpaint'); f.b(X + 0.38, 0.48, -0.09, 0.16, 0.03, 0.08, '#e8a030', 'glass');
}
export function exhausts(K, x, y, z, yaw) {
  const f = frame(K, x, z, yaw, y);
  f.b(0, 1.0, -0.03, 1.5, 0.06, 0.06, '#5a4028', 'wood');
  for (let i = 0; i < 3; i++) { const X = -0.5 + i * 0.5; f.l(X, 0.35, -0.12, [[0.03, -0.0], [0.09, 0.04], [0.09, 0.42], [0.03, 0.46]], 10, i % 2 ? STEEL : '#7f8890', 'chrome'); f.path([[X, 0.8, -0.12], [X, 0.96, -0.1], [X, 1.0, -0.04]], 0.05, STEEL, 'chrome'); f.path([[X, 0.36, -0.12], [X, 0.12, -0.12], [X + 0.1, 0.0, -0.12]], 0.05, STEEL, 'chrome'); }
}

// ---------- מכונות ----------
export function trolley(K, x, z, yaw = 0, c = RED) {
  const f = frame(K, x, z, yaw);
  f.b(0, 0.13, 0, 0.76, 0.46, 0.73, c, 'carpaint', { ao: 1 });
  let y = 0.17; for (const h of [0.2, 0.15, 0.1, 0.1, 0.08]) { f.b(0, y, -0.235, 0.7, 0.02, h - 0.015, c, 'carpaint'); f.b(0, y + h - 0.045, -0.255, 0.6, 0.025, 0.022, CH, 'chrome'); y += h; }
  f.b(0, 0.86, 0, 0.8, 0.5, 0.03, DARK, 'rubber'); f.b(0, 0.89, 0.24, 0.8, 0.02, 0.04, c, 'carpaint');
  for (const s of [-1, 1]) { f.b(s * 0.39, 0.89, 0, 0.02, 0.5, 0.04, c, 'carpaint'); f.caster(s * 0.31, -0.17, 0.06); f.caster(s * 0.31, 0.17, 0.06); f.r(0.38, 0.8, s * 0.17, 0.48, 0.84, s * 0.17, 0.025, CH, 'chrome'); }
  f.r(0.48, 0.84, -0.19, 0.48, 0.84, 0.19, 0.03, CH, 'chrome');
  f.b(-0.2, 0.89, 0.06, 0.28, 0.2, 0.06, '#c8312b', 'paint'); f.b(-0.2, 0.95, 0.06, 0.24, 0.16, 0.012, CH, 'chrome'); f.r(0.02, 0.9, -0.12, 0.26, 0.9, -0.06, 0.022, CH, 'chrome'); f.r(0.0, 0.9, -0.04, 0.22, 0.9, 0.04, 0.02, CH, 'chrome');
  f.l(0.25, 0.89, 0.14, canP(0.035, 0.17), 8, '#2f6fb0', 'carpaint'); f.b(-0.16, 0.89, -0.14, 0.2, 0.12, 0.03, '#c9402f', 'fabric');
  f.col(0.8, 0.5); K.part('trolley');
}
export function tireChanger(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw), c = RED;
  f.b(0, 0.04, 0, 0.72, 0.78, 0.56, '#4a525a', 'carpaint', { ao: 1 }); f.b(0, 0.52, 0, 0.78, 0.84, 0.05, c, 'carpaint'); f.b(0, 0.24, -0.4, 0.5, 0.02, 0.2, c, 'carpaint');
  for (let k = 0; k < 3; k++) f.r(-0.18 + k * 0.18, 0.1, -0.38, -0.18 + k * 0.18, 0.05, -0.56, 0.06, CH, 'metal');
  f.l(0, 0.57, -0.04, [[0.1, 0], [0.1, 0.1], [0.27, 0.1], [0.27, 0.13], [0.001, 0.13]], 14, CH, 'chrome');
  for (let k = 0; k < 4; k++) { const a = k * P2 / 4 + 0.4; f.b(Math.cos(a) * 0.2, 0.7, -0.04 + Math.sin(a) * 0.2, 0.07, 0.07, 0.05, DARK, 'metal'); }
  tireLP(f, 0, 0.76, -0.04, 0.33, 0.22, null, 0, 14); f.l(0, 0.76, -0.04, [[0.2, 0.02], [0.2, 0.2], [0.17, 0.17], [0.05, 0.1], [0.001, 0.1]], 12, '#c3c9cd', 'chrome');
  // עמוד, זרוע וראש ברווז
  f.b(0, 0.1, 0.45, 0.2, 0.16, 1.62, c, 'carpaint'); f.b(0, 1.7, 0.1, 0.12, 0.85, 0.11, DARK, 'metal'); f.b(0, 1.05, -0.24, 0.05, 0.05, 0.86, CH, 'chrome'); f.r(0, 1.05, -0.24, 0.06, 0.98, -0.18, 0.07, STEEL, 'metal'); f.r(0.02, 1.85, -0.3, 0.2, 1.85, -0.34, 0.035, RUB, 'rubber');
  // לוחץ השפה בצד: זרוע מעוקלת וכרית
  f.path([[0.36, 0.35, 0.3], [0.62, 0.4, 0.28], [0.7, 0.38, -0.05], [0.6, 0.32, -0.26]], 0.07, c, 'carpaint'); f.b(0.5, 0.14, -0.2, 0.05, 0.3, 0.36, RUB, 'rubber'); f.b(0.38, 0.1, -0.2, 0.03, 0.34, 0.42, RUB, 'rubber');
  f.l(-0.22, 1.3, 0.36, [[0.001, -0.03, WHITE], [0.07, -0.03, DARK], [0.08, 0.0, DARK]], 10, WHITE, 'paint', 'z'); f.path([[-0.22, 1.24, 0.38], [-0.34, 0.95, 0.32], [-0.38, 0.6, 0.2]], 0.02, RUB, 'rubber'); f.l(-0.5, 0.05, 0.3, [[0.001, 0], [0.12, 0.02], [0.12, 0.5], [0.05, 0.56], [0.001, 0.56]], 10, '#28609a', 'carpaint');
  f.col(1.1, 1.0); K.part('tirechanger');
}
export function balancer(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw), c = '#28609a';
  f.b(0.1, 0.04, 0.1, 0.8, 0.5, 0.78, c, 'carpaint', { ao: 1 }); f.b(0.1, 0.0, 0.1, 0.7, 0.42, 0.05, DARK, 'rubber'); f.b(0.1, 0.82, 0.1, 0.86, 0.56, 0.05, DARK, 'paint'); f.b(0.1, 0.3, -0.16, 0.6, 0.015, 0.26, '#e6ebee', 'paint');
  for (let k = 0; k < 7; k++) { f.b(-0.2 + k * 0.1, 0.87, -0.05, 0.08, 0.14, 0.03, k % 2 ? STEEL : '#5f676d', 'metal'); }
  f.b(0.1, 0.87, 0.3, 0.12, 0.08, 0.34, STEEL, 'metal'); f.b(0.1, 1.16, 0.28, 0.66, 0.07, 0.42, '#1d2126', 'paint'); f.b(0.1, 1.2, 0.24, 0.58, 0.012, 0.34, '#1c5f86', 'glow');
  f.b(-0.04, 1.3, 0.232, 0.16, 0.01, 0.12, '#ffd34d', 'glow'); f.b(0.24, 1.3, 0.232, 0.16, 0.01, 0.12, '#6fe08c', 'glow'); for (let k = 0; k < 4; k++) f.b(-0.08 + k * 0.12, 1.23, 0.232, 0.06, 0.01, 0.03, WHITE, 'glow');
  f.l(-0.42, 0.72, 0.05, [[0.001, -0.42], [0.025, -0.42], [0.025, 0.2], [0.001, 0.2]], 8, CH, 'chrome', 'x'); tireLP(f, -0.62, 0.72, 0.05, 0.34, 0.22, 'x', 1, 16); f.l(-0.82, 0.72, 0.05, [[0.001, -0.05], [0.06, -0.05], [0.09, 0.03], [0.001, 0.03]], 8, '#c8312b', 'carpaint', 'x');
  // מגן גלגל (קשת פח)
  for (let k = 0; k < 5; k++) { const a = -0.35 + k * 0.5, b = a + 0.5, R = 0.44; f.r(-0.62, 0.72 + Math.sin(a + 0.6) * R, 0.05 + Math.cos(a + 0.6) * R, -0.62, 0.72 + Math.sin(b + 0.6) * R, 0.05 + Math.cos(b + 0.6) * R, 0.03, c, 'carpaint'); for (const s of [-0.13, 0.13]) f.r(-0.62 + s, 0.72 + Math.sin(a + 0.6) * R, 0.05 + Math.cos(a + 0.6) * R, -0.62 + s, 0.72 + Math.sin(b + 0.6) * R, 0.05 + Math.cos(b + 0.6) * R, 0.05, c, 'carpaint'); }
  f.col(1.5, 0.8, -0.2, 0.05); K.part('balancer');
}
export function compressor(K, x, z, yaw = 0, c = '#28609a') {
  const f = frame(K, x, z, yaw);
  f.l(0, 0.42, 0, [[0.001, -0.72], [0.16, -0.68], [0.26, -0.56], [0.26, 0.56], [0.16, 0.68], [0.001, 0.72]], 14, c, 'carpaint', 'x');
  for (const s of [-1, 1]) for (const d of [-1, 1]) f.r(s * 0.45, 0.28, d * 0.12, s * 0.48, 0, d * 0.22, 0.05, DARK, 'metal');
  K.stain(x, z, 0.75, 0.7); f.b(0, 0.67, 0, 0.95, 0.34, 0.03, DARK, 'metal');
  f.l(0.27, 0.86, 0, [[0.001, -0.2], [0.13, -0.19], [0.13, 0.17], [0.09, 0.2], [0.001, 0.2]], 12, '#4a525a', 'carpaint', 'x');
  f.b(-0.26, 0.7, 0, 0.26, 0.26, 0.16, '#5f676d', 'metal'); for (let k = 0; k < 5; k++) f.b(-0.26, 0.87 + k * 0.045, 0, 0.24, 0.24, 0.022, STEEL, 'metal'); f.b(-0.26, 1.09, 0, 0.2, 0.2, 0.06, c, 'carpaint');
  f.b(0.0, 0.7, -0.2, 0.9, 0.05, 0.42, '#c8312b', 'carpaint'); for (let k = 0; k < 6; k++) f.b(-0.3 + k * 0.12, 0.76, -0.23, 0.05, 0.012, 0.3, DARK, 'paint');
  f.l(0.52, 0.82, -0.06, [[0.001, -0.03, WHITE], [0.05, -0.03, DARK], [0.055, 0.0, DARK]], 10, WHITE, 'paint', 'z'); f.path([[-0.15, 1.1, 0.05], [0.0, 1.18, 0.1], [0.5, 0.95, 0.08], [0.55, 0.62, 0.05]], 0.03, '#b5793a', 'chrome');
  f.col(1.5, 0.6); K.part('compressor');
}
// גליל צינור אוויר על קיר (או תלוי): תוף, צינור מלופף, צינור יורד עם אקדח אוויר
export function hoseReel(K, x, y, z, yaw, c = '#e0601f') {
  const f = frame(K, x, z, yaw, y);
  f.b(0, -0.1, -0.03, 0.3, 0.06, 0.3, DARK, 'metal'); for (const s of [-1, 1]) { f.b(s * 0.12, -0.02, -0.2, 0.02, 0.34, 0.12, DARK, 'metal'); f.l(s * 0.1, 0.02, -0.28, [[0.001, -0.012], [0.25, -0.012], [0.25, 0.012], [0.001, 0.012]], 11, '#3a434b', 'carpaint', 'x'); }
  f.l(0, 0.02, -0.28, [[0.2, -0.09], [0.215, -0.045], [0.2, 0], [0.215, 0.045], [0.2, 0.09]], 9, c, 'rubber', 'x');
  const d = Math.min(y - 0.9, 1.5); f.path([[0, -0.18, -0.36], [0.02, -d * 0.6, -0.4], [0.08, -d, -0.36], [0.16, -d * 0.92, -0.3]], 0.028, c, 'rubber'); f.b(0.17, -d * 0.92, -0.29, 0.05, 0.05, 0.12, CH, 'chrome');
}
export function extinguisher(K, x, z, yaw, y = 0.75) {
  const f = frame(K, x, z, yaw, y);
  f.b(0, 0.1, -0.015, 0.12, 0.03, 0.42, '#7d858d', 'metal'); f.l(0, 0, -0.12, [[0.08, 0], [0.085, 0.42], [0.05, 0.5], [0.028, 0.52], [0.028, 0.56]], 9, '#c8201a', 'carpaint');
  f.b(0, 0.17, -0.2, 0.09, 0.01, 0.16, WHITE, 'paint'); f.r(0, 0.56, -0.08, 0, 0.6, -0.24, 0.03, RUB, 'metal'); f.r(0, 0.6, -0.08, 0, 0.66, -0.22, 0.025, RUB, 'metal'); f.path([[0.02, 0.55, -0.12], [0.12, 0.5, -0.12], [0.13, 0.2, -0.13], [0.11, 0.08, -0.14]], 0.028, RUB, 'rubber');
  f.b(0, 0.85, -0.02, 0.26, 0.02, 0.26, '#c8201a', 'paint'); f.b(0, 0.9, -0.035, 0.07, 0.01, 0.14, WHITE, 'paint'); f.b(0, 1.04, -0.035, 0.04, 0.01, 0.03, WHITE, 'paint'); f.b(0.055, 1.0, -0.035, 0.05, 0.01, 0.025, WHITE, 'paint');
}
export function elecPanel(K, x, z, yaw, y = 1.0, H = 4) {
  const f = frame(K, x, z, yaw, y);
  f.b(0, 0, -0.1, 0.72, 0.2, 1.05, '#9aa3a9', 'carpaint'); f.b(-0.0, 0.04, -0.21, 0.64, 0.02, 0.97, '#aab2b8', 'carpaint'); f.b(0.27, 0.45, -0.235, 0.04, 0.03, 0.16, RUB, 'rubber'); f.b(-0.33, 0.2, -0.215, 0.02, 0.03, 0.1, DARK, 'metal'); f.b(-0.33, 0.75, -0.215, 0.02, 0.03, 0.1, DARK, 'metal');
  f.path([[-0.13, 0.55, -0.23], [0.13, 0.55, -0.23], [0, 0.78, -0.23], [-0.13, 0.55, -0.23]], 0.025, RUB, 'paint'); f.b(0, 0.57, -0.226, 0.13, 0.01, 0.07, YEL, 'paint'); f.b(0, 0.64, -0.226, 0.06, 0.01, 0.07, YEL, 'paint'); f.path([[0.02, 0.71, -0.235], [-0.02, 0.65, -0.235], [0.02, 0.65, -0.235], [-0.01, 0.58, -0.235]], 0.014, RUB, 'paint');
  ['#38e06a', '#ffb020', '#ff4a3a'].forEach((c, i) => f.b(-0.16 + i * 0.12, 0.9, -0.225, 0.04, 0.02, 0.04, c, 'glow'));
  for (const s of [-0.24, -0.1, 0.12]) f.b(s, 1.05, -0.05, 0.05, 0.05, Math.max(0.2, H - y - 1.05), '#8a9298', 'metal');
}
export function drum(K, x, z, c = '#28609a', o = {}) {
  const f = frame(K, x, z, o.yaw || 0);
  K.lathe(x, 0, z, [[0.285, 0], [0.285, 0.29], [0.3, 0.31], [0.285, 0.33], [0.285, 0.58], [0.3, 0.6], [0.285, 0.62], [0.29, 0.88], [0.265, 0.88], [0.26, 0.85], [0.001, 0.85]], 14, c, { mat: 'carpaint' });
  f.b(0, 0.38, -0.28, 0.26, 0.02, 0.16, '#efe9d8', 'paint'); f.b(0, 0.47, -0.292, 0.2, 0.01, 0.035, '#c8312b', 'paint'); f.b(0.12, 0.85, 0.12, 0.05, 0.05, 0.025, CH, 'chrome');
  if (o.pump) { f.l(-0.08, 0.85, -0.08, [[0.03, 0], [0.03, 0.34], [0.06, 0.36], [0.06, 0.5], [0.001, 0.5]], 8, '#c8312b', 'carpaint'); f.path([[-0.08, 1.29, -0.12], [-0.08, 1.3, -0.3], [-0.08, 1.18, -0.36]], 0.04, CH, 'chrome'); f.path([[-0.02, 1.28, -0.08], [0.1, 1.28, -0.08], [0.1, 1.44, -0.08], [0.2, 1.44, -0.08]], 0.028, CH, 'chrome'); f.path([[-0.08, 1.18, -0.36], [0.0, 0.9, -0.42], [0.1, 0.6, -0.36]], 0.03, RUB, 'rubber'); }
  K.col.box(x, z, 0.3, 0.3);
}
// חביות שוכבות על מעמד עם ברזים ומגש טפטוף
export function drumRack(K, x, z, yaw = 0, cs = ['#2f6fb0', '#3f8f5a', '#e0a020']) {
  const f = frame(K, x, z, yaw), W = cs.length * 0.66;
  cs.forEach((c, i) => { const X = -W / 2 + 0.33 + i * 0.66; f.l(X, 0.86, 0.05, [[0.001, -0.42], [0.27, -0.42], [0.285, -0.44], [0.285, -0.14], [0.3, -0.12], [0.285, -0.1], [0.285, 0.44], [0.001, 0.42]], 14, c, 'carpaint', 'z'); f.path([[X, 0.66, -0.38], [X, 0.66, -0.48], [X, 0.58, -0.5]], 0.04, '#c9a24a', 'chrome'); f.b(X, 0.7, -0.45, 0.1, 0.02, 0.02, '#c8312b', 'carpaint'); f.b(X, 0.9, -0.385, 0.22, 0.012, 0.13, '#efe9d8', 'paint'); f.l(X, 0.09, -0.42, [[0.1, 0], [0.13, 0.2], [0.115, 0.2], [0.09, 0.02], [0.001, 0.02]], 8, DARK, 'metal'); });
  for (const s of [-1, 1]) for (const d of [-0.3, 0.38]) f.b(s * (W / 2 - 0.03), 0, d, 0.06, 0.06, 0.62, DARK, 'metal'); for (const d of [-0.3, 0.38]) f.b(0, 0.55, d, W, 0.06, 0.07, DARK, 'metal');
  f.b(0, 0.02, -0.38, W, 0.4, 0.06, '#4a525a', 'metal', { ao: 1 }); f.col(W, 1.05, 0, -0.05); K.part('oil');
}
// מתלה צמיגים: עמודים, זוגות מסילות, צמיגים עומדים
export function tireRack(K, x, z, w, yaw = 0, rows = 3) {
  const f = frame(K, x, z, yaw), st = 0.76, sp = 0.28, n = Math.floor((w - 0.15) / sp);
  for (const s of [-1, 0, 1]) { if (!s && w < 3) continue; for (const d of [-0.22, 0.22]) f.b(s * (w / 2 - 0.02), 0, d, 0.05, 0.05, rows * st + 0.1, '#2f5f96', 'carpaint', { ao: 1 }); for (let r = 0; r <= rows; r++) f.b(s * (w / 2 - 0.02), Math.min(rows * st, 0.12 + r * st), 0, 0.04, 0.44, 0.05, '#2f5f96', 'carpaint'); }
  for (let r = 0; r < rows; r++) {
    for (const d of [-0.17, 0.17]) f.b(0, 0.12 + r * st, d, w, 0.045, 0.045, '#e0701f', 'carpaint');
    for (let i = 0; i < n; i++) { if ((i * 7 + r * 5) % 13 === 4) continue; const X = -w / 2 + 0.2 + i * sp, q = 0.1, R = 0.31 + (r % 2) * 0.02, Y = 0.12 + r * st + 0.02 + Math.sqrt(R * R - 0.17 * 0.17), c = i % 2 ? '#33373b' : '#24272a'; f.l(X, Y, 0, [[R * 0.62, -q, '#3d4247'], [R * 0.9, -q, '#4a5056'], [R, -q * 0.55, c], [R, q * 0.55, '#4a5056'], [R * 0.9, q]], 9, c, 'rubber', 'x'); if (i % 4 === 1) f.b(X, Y + R * 0.96, -0.02, 0.09, 0.06, 0.03, i % 8 === 1 ? YEL : WHITE, 'paint'); }
  }
  f.col(w, 0.6); K.part('tirerack');
}

// ---------- מחסן ----------
const LAB = ['#c8312b', '#2f6fb0', '#e0a020', '#3f8f5a', '#30343a'];
export function carton(f, lx, y, lz, w, d, h, s = 0) { f.b(lx, y, lz, w, d, h, s % 3 ? '#c49a5a' : '#b98f55', 'card'); const lw = Math.min(0.2, w * 0.55); f.b(lx + w * 0.12, y + h * 0.3, lz - d / 2 - 0.004, lw, 0.008, h * 0.42, '#f1efe6', 'paint'); f.b(lx + w * 0.12, y + h * 0.56, lz - d / 2 - 0.009, lw * 0.96, 0.006, h * 0.13, LAB[s % 5], 'paint'); }
export function partsShelf(K, x, z, w, d, h, n, yaw = 0, seed = 0) {
  const f = frame(K, x, z, yaw), nb = Math.max(1, Math.round(w / 1.8)), bw = w / nb, st = (h - 0.12) / n;
  for (let i = 0; i <= nb; i++) for (const s of [-1, 1]) f.b(-w / 2 + i * bw, 0, s * (d / 2 - 0.02), 0.05, 0.04, h, '#2c5c8c', 'carpaint', s < 0 ? { ao: 1 } : undefined);
  for (let r = 0; r < n; r++) {
    const y = 0.1 + r * st, m = st - 0.1;
    f.b(0, y, 0, w, d - 0.04, 0.03, '#b9bfc4', 'metal'); f.b(0, y - 0.035, -d / 2 + 0.01, w, 0.03, 0.075, '#e0701f', 'carpaint');
    for (let k = 0; k < nb; k++) f.b(-w / 2 + (k + 0.3) * bw, y - 0.025, -d / 2 - 0.008, 0.12, 0.006, 0.055, '#f1efe6', 'paint');
    for (let i = 0; i < nb * 3; i++) {
      const cw = bw / 3, X = -w / 2 + (i + 0.5) * cw, Y = y + 0.03, k = (i * 5 + r * 3 + seed) % 11, q = i * 3 + r + seed;
      if (k < 4) { const ch = m * (0.55 + (k % 3) * 0.2); carton(f, X, Y, -0.02, cw * 0.86, d * 0.78, ch, q); if (k === 0 && m - ch > 0.12) carton(f, X - 0.04, Y + ch, 0, cw * 0.6, d * 0.6, m - ch - 0.02, q + 2); }
      else if (k === 4) for (let e = 0; e < 3; e++) f.l(X - cw * 0.3 + e * cw * 0.3, Y, -d * 0.22, [[0.065, 0], [0.065, 0.17], [0.001, 0.17]], 7, ['#e07a1f', '#2f6fb0', '#efefea'][q % 3], 'carpaint'); // מסנני שמן
      else if (k === 5) f.l(X, Y, -0.02, [[0.17, 0], [0.17, 0.05], [0.155, 0.055], [0.17, 0.06], [0.17, 0.11], [0.08, 0.11], [0.001, 0.16]], 9, '#8d959b', 'chrome'); // דיסקי בלם
      else if (k === 6 || k === 9) { const c = ['#2f6fb0', '#c8312b', '#e0a020'][q % 3]; f.b(X, Y, 0.0, cw * 0.84, d * 0.8, 0.13, c, 'paint'); f.b(X, Y + 0.13, 0.02, cw * 0.7, d * 0.62, 0.02, '#5f676d', 'metal'); f.b(X, Y + 0.02, -d * 0.4 - 0.004, cw * 0.4, 0.006, 0.05, '#f1efe6', 'paint'); } // ארגז פלסטיק
      else if (k === 7) for (let e = 0; e < 3; e++) { const bx = X - cw * 0.3 + e * cw * 0.3, c = ['#1d1f22', '#c8312b', '#d9b52c'][q % 3]; f.b(bx, Y, -d * 0.2, 0.13, 0.09, 0.2, c, 'carpaint'); f.b(bx + 0.03, Y + 0.2, -d * 0.2, 0.045, 0.045, 0.045, YEL, 'paint'); f.b(bx, Y + 0.05, -d * 0.2 - 0.048, 0.1, 0.006, 0.1, '#f1efe6', 'paint'); } // בקבוקי שמן
      else if (k === 8) f.l(X, Y, 0, [[0.17, 0, '#e07a1f'], [0.17, 0.07, '#e8e2cf'], [0.165, 0.075, '#e8e2cf'], [0.165, 0.14, '#e8e2cf'], [0.1, 0.14, '#7a6a50'], [0.09, 0.05]], 9, '#e8e2cf', 'fabric'); // מסנני אוויר
      else if (k === 10) { f.b(X, Y, -0.05, 0.24, 0.17, 0.17, '#1d2126', 'paint'); f.b(X, Y + 0.17, -0.05, 0.22, 0.15, 0.015, '#c8312b', 'paint'); f.b(X, Y + 0.05, -0.14, 0.16, 0.006, 0.07, YEL, 'paint'); } // מצבר
    }
  }
  f.b(0, h - 0.04, 0, w, d, 0.03, '#b9bfc4', 'metal'); f.col(w, d); K.part('shelf');
}
// רצועות ואטמים תלויים על ווים
export function belts(K, x, y, z, w, yaw) {
  const f = frame(K, x, z, yaw, y), n = Math.floor(w / 0.24);
  f.b(0, 0, -0.02, w + 0.1, 0.04, 0.1, '#5a4028', 'wood');
  for (let i = 0; i < n; i++) { const X = -w / 2 + 0.12 + i * 0.24, L = 0.42 + ((i * 5) % 4) * 0.13, R = 0.07 + (i % 3) * 0.015, pt = []; f.r(X, 0.05, -0.03, X, 0.06, -0.12, 0.02, CH, 'chrome');
    for (let k = 0; k <= 8; k++) { const a = k / 8 * P2 + Math.PI / 2, up = Math.sin(a) > 0; pt.push([X + Math.cos(a) * R * (up ? 0.6 : 1), Math.sin(a) * R + (up ? 0 : -L) + 0.0 - (up ? 0.02 : 0), -0.08]); } f.path(pt, 0.022, i % 4 === 3 ? '#a8542a' : RUB, 'rubber'); }
}
export function binders(f, lx, y, lz, n, w = 0.07) { for (let i = 0; i < n; i++) { const c = LAB[(i * 3) % 5]; f.b(lx + i * (w + 0.005), y, lz, w, 0.26, 0.31, c, 'paint'); f.b(lx + i * (w + 0.005), y + 0.13, lz - 0.133, w * 0.7, 0.006, 0.12, '#f4f2ea', 'paint'); } }

// ---------- משרד, המתנה, קיר ----------
export function monitor(f, lx, y, lz, s = 1, w = 0.52) { // s=1 — המסך פונה לחזית (‎-lz)
  f.b(lx, y, lz, 0.22, 0.16, 0.015, DARK, 'metal'); f.b(lx, y + 0.01, lz + s * 0.03, 0.05, 0.03, 0.14, DARK, 'metal'); f.b(lx, y + 0.12, lz, w, 0.03, w * 0.62, '#1a1d21', 'paint'); const bk = { back: s < 0 }; f.b(lx, y + 0.14, lz - s * 0.017, w - 0.04, 0.006, w * 0.62 - 0.05, '#1d5f8c', 'glow', bk);
  f.b(lx, y + 0.12 + w * 0.5, lz - s * 0.021, w - 0.06, 0.004, 0.035, '#dbe9f2', 'glow', bk); for (let k = 0; k < 3; k++) f.b(lx - s * w * 0.12 + (k % 2) * 0.03, y + 0.18 + k * 0.05, lz - s * 0.021, w * 0.55, 0.004, 0.018, k === 1 ? '#F5B700' : '#8fd0ee', 'glow', bk);
}
export function chairPC(K, x, z, yaw = 0, c = '#26303a') {
  const f = frame(K, x, z, yaw);
  for (let k = 0; k < 5; k++) { const a = k / 5 * P2; f.r(0, 0.1, 0, Math.cos(a) * 0.28, 0.06, Math.sin(a) * 0.28, 0.04, DARK, 'metal'); f.b(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28, 0.05, 0.05, 0.06, RUB, 'rubber'); }
  K.stain(x, z, 0.4, 0.55); f.b(0, 0.1, 0, 0.05, 0.05, 0.34, CH, 'chrome'); f.b(0, 0.43, 0, 0.48, 0.46, 0.09, c, 'fabric'); f.r(0, 0.45, 0.2, 0, 0.72, 0.27, 0.05, DARK, 'metal'); f.b(0, 0.62, 0.26, 0.44, 0.07, 0.5, c, 'fabric');
  for (const s of [-1, 1]) { f.b(s * 0.27, 0.64, 0.02, 0.05, 0.28, 0.03, RUB, 'rubber'); f.b(s * 0.27, 0.48, 0.05, 0.03, 0.04, 0.16, DARK, 'metal'); }
}
// שולחן משרד; yaw — הצד של היושב הוא החזית (‎-lz). מסך, מקלדת, עכבר, מחשב, תיקיות, מנורה, טלפון, ספל, ניירות
export function officeDesk(K, x, z, yaw = 0, w = 1.7, o = {}) {
  const f = frame(K, x, z, yaw), y = 0.75, q = w / 2;
  f.b(0, 0.71, 0, w, 0.78, 0.04, o.top || '#b98a55', 'wood'); f.b(-q + 0.03, 0, 0, 0.04, 0.72, 0.71, '#e6e8e8', 'paint', { ao: 1 }); f.b(0, 0.28, 0.33, w - 0.1, 0.03, 0.42, '#e6e8e8', 'paint');
  f.b(q - 0.24, 0.02, 0, 0.44, 0.7, 0.69, '#e6e8e8', 'paint', { ao: 1 }); for (let k = 0; k < 3; k++) { f.b(q - 0.24, 0.06 + k * 0.22, -0.355, 0.4, 0.015, 0.2, '#f2f3f2', 'paint'); f.b(q - 0.24, 0.17 + k * 0.22, -0.37, 0.14, 0.02, 0.02, CH, 'chrome'); }
  monitor(f, 0, y, 0.12, 1, 0.56); f.b(0, y, -0.18, 0.42, 0.14, 0.02, '#2a2d31', 'paint'); for (let k = 0; k < 3; k++) f.b(0, y + 0.02, -0.22 + k * 0.04, 0.38, 0.025, 0.006, '#8d959b', 'paint'); f.b(0.29, y, -0.18, 0.06, 0.1, 0.025, '#2a2d31', 'paint');
  f.b(-q + 0.22, 0.04, 0.08, 0.18, 0.42, 0.42, '#23262a', 'paint'); f.b(-q + 0.22, 0.36, -0.135, 0.03, 0.01, 0.02, '#38e06a', 'glow');
  binders(f, -q + 0.1, y, 0.22, Math.min(5, Math.floor((w - 0.9) / 0.15)));
  f.l(q - 0.14, y, 0.22, [[0.08, 0], [0.08, 0.015], [0.012, 0.02], [0.012, 0.3]], 8, DARK, 'metal'); f.path([[q - 0.14, y + 0.3, 0.22], [q - 0.22, y + 0.46, 0.08]], 0.02, DARK, 'metal'); f.l(q - 0.25, y + 0.38, 0.04, [[0.09, 0], [0.03, 0.09], [0.001, 0.09]], 10, '#c8312b', 'carpaint'); f.l(q - 0.25, y + 0.385, 0.04, [[0.001, 0], [0.08, 0]], 8, '#fff0c8', 'glow');
  f.b(q - 0.42, y, -0.12, 0.22, 0.3, 0.02, '#f7f5ee', 'paint'); f.b(q - 0.4, y + 0.02, -0.1, 0.21, 0.29, 0.008, '#fdfcf6', 'paint'); f.r(q - 0.48, y + 0.034, -0.2, q - 0.36, y + 0.034, -0.08, 0.012, '#2f6fb0', 'paint');
  f.l(-0.42, y, -0.14, [[0.035, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.02], [0.001, 0.02]], 8, o.mug || '#c8312b', 'carpaint');
  f.col(w, 0.8); K.part('desk');
}
export function fileCabinet(K, x, z, yaw = 0, n = 4, c = '#8b969d') {
  const f = frame(K, x, z, yaw), h = n * 0.32; f.b(0, 0.02, 0, 0.46, 0.55, h, c, 'carpaint', { ao: 1 });
  for (let k = 0; k < n; k++) { f.b(0, 0.05 + k * 0.32, -0.28, 0.42, 0.015, 0.28, c, 'carpaint'); f.b(0, 0.2 + k * 0.32, -0.3, 0.14, 0.03, 0.025, CH, 'chrome'); f.b(0, 0.25 + k * 0.32, -0.292, 0.12, 0.006, 0.05, '#f4f2ea', 'paint'); }
  binders(f, -0.17, h + 0.02, 0, 4); f.col(0.46, 0.55);
}
export function waitChairs(K, x, z, yaw, n, c = '#28609a') {
  const f = frame(K, x, z, yaw), w = n * 0.58;
  f.b(0, 0.34, 0.02, w, 0.06, 0.05, DARK, 'metal'); for (const s of [-1, 1]) { const X = s * (w / 2 - 0.3); f.b(X, 0, 0.02, 0.05, 0.05, 0.34, CH, 'chrome'); f.b(X, 0, 0, 0.05, 0.52, 0.035, CH, 'chrome', { ao: 1 }); }
  for (let i = 0; i < n; i++) { const X = -w / 2 + 0.29 + i * 0.58; f.b(X, 0.4, -0.02, 0.5, 0.47, 0.06, c, 'leather'); f.b(X, 0.46, -0.03, 0.42, 0.38, 0.025, c, 'fabric'); f.r(X, 0.42, 0.21, X, 0.56, 0.24, 0.06, DARK, 'metal'); f.b(X, 0.52, 0.25, 0.5, 0.05, 0.42, c, 'leather'); f.b(X, 0.56, 0.215, 0.4, 0.03, 0.32, c, 'fabric'); }
  for (let i = 0; i <= n; i++) { const X = -w / 2 + i * 0.58; f.b(X, 0.62, 0.02, 0.05, 0.36, 0.03, RUB, 'rubber'); f.b(X, 0.38, 0.12, 0.03, 0.03, 0.25, CH, 'chrome'); }
  f.col(w, 0.6); K.stain(...f.P(0, 0), 0.7, 0.4); K.part('waiting');
}
export function coffee(K, f, lx, y, lz) {
  f.b(lx, y, lz, 0.4, 0.42, 0.05, DARK, 'metal'); f.b(lx, y + 0.05, lz + 0.1, 0.4, 0.22, 0.42, '#2a2d31', 'carpaint'); f.b(lx, y + 0.34, lz - 0.04, 0.4, 0.34, 0.15, '#c8312b', 'carpaint'); f.b(lx, y + 0.37, lz - 0.215, 0.2, 0.012, 0.08, '#8fd0ee', 'glow');
  for (const s of [-1, 1]) { f.b(lx + s * 0.07, y + 0.27, lz - 0.1, 0.03, 0.05, 0.07, CH, 'chrome'); f.b(lx + s * 0.15, y + 0.39, lz - 0.215, 0.035, 0.012, 0.035, s > 0 ? '#38e06a' : '#ffb020', 'glow'); }
  f.b(lx, y + 0.05, lz - 0.12, 0.34, 0.16, 0.012, CH, 'chrome'); f.l(lx, y + 0.062, lz - 0.1, [[0.03, 0], [0.04, 0.08], [0.034, 0.08], [0.028, 0.06], [0.001, 0.06]], 8, WHITE, 'paint'); f.l(lx - 0.1, y + 0.49, lz + 0.05, [[0.07, 0], [0.09, 0.16], [0.001, 0.16]], 8, '#4a3220', 'glass');
  for (let k = 0; k < 3; k++) f.l(lx + 0.29, y + k * 0.05, lz - 0.05, [[0.03, 0], [0.042, 0.09], [0.001, 0.09]], 8, WHITE, 'paint');
}
export function cabinetRun(K, x, z, yaw, w, o = {}) { // ארון תחתון עם דלתות, משטח ומדף צוקל
  const f = frame(K, x, z, yaw), n = Math.max(1, Math.round(w / 0.55)), cw = w / n, c = o.c || '#dfe3e2';
  f.b(0, 0.08, 0, w, 0.56, 0.78, c, 'paint', { ao: 1 }); f.b(0, 0, 0.03, w - 0.04, 0.48, 0.08, DARK, 'paint'); f.b(0, 0.86, -0.01, w + 0.04, 0.62, 0.045, o.top || '#4a4f55', o.topMat || 'marble');
  for (let i = 0; i < n; i++) { f.b(-w / 2 + (i + 0.5) * cw, 0.11, -0.285, cw - 0.025, 0.02, 0.72, o.door || c, 'paint'); f.b(-w / 2 + (i + 0.5) * cw + (i % 2 ? -1 : 1) * (cw * 0.38), 0.55, -0.305, 0.02, 0.02, 0.2, CH, 'chrome'); }
  f.col(w, 0.6); return f;
}
export function waterCooler(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw); f.b(0, 0, 0, 0.34, 0.34, 0.98, WHITE, 'carpaint', { ao: 1 }); f.b(0, 0.62, -0.165, 0.28, 0.03, 0.26, '#4a525a', 'paint'); f.b(0, 0.6, -0.2, 0.26, 0.1, 0.02, CH, 'metal');
  for (const s of [-1, 1]) { f.b(s * 0.07, 0.78, -0.2, 0.035, 0.05, 0.05, s < 0 ? '#c8312b' : '#2f6fb0', 'paint'); }
  f.l(0, 0.98, 0, [[0.06, 0], [0.13, 0.06], [0.135, 0.1], [0.125, 0.14], [0.135, 0.18], [0.135, 0.36], [0.09, 0.42], [0.001, 0.43]], 12, '#6fb4dc', 'glass'); f.l(0.2, 0.7, 0, [[0.035, 0], [0.035, 0.3], [0.001, 0.3]], 8, '#e6ebee', 'paint'); f.col(0.4, 0.4);
}
export function plant(K, x, z, s = 1, kind = 'bush', pot = '#b5623a') {
  const f = frame(K, x, z, 0); K.lathe(x, 0, z, [[0.15 * s, 0], [0.21 * s, 0.34 * s], [0.235 * s, 0.35 * s], [0.235 * s, 0.42 * s], [0.2 * s, 0.42 * s], [0.19 * s, 0.38 * s], [0.001, 0.38 * s]], 12, pot, { mat: 'stone' });
  f.l(0, 0.385 * s, 0, [[0.18 * s, 0], [0.001, 0.01]], 8, '#3a2a1e', 'carpet');
  if (kind === 'snake') for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.03 + (k % 4) * 0.035; f.l(Math.cos(a) * r * s, 0.38 * s, Math.sin(a) * r * s, [[0.022 * s, 0], [0.034 * s, (0.3 + (k % 3) * 0.1) * s], [0.001, (0.62 + (k * 7 % 5) * 0.09) * s]], 4, k % 2 ? '#4a7f42' : '#6f9a4a', 'leaf'); }
  else { f.r(0, 0.38 * s, 0, 0.03, 0.95 * s, 0.02, 0.05 * s, '#5a4632', 'wood'); for (const [a, b, c, r, cl] of [[0, 0.85, 0, 0.27, '#3f7f3c'], [0.18, 1.08, 0.08, 0.22, '#4f9a47'], [-0.17, 1.12, -0.06, 0.23, '#458a40'], [0.02, 1.36, 0.02, 0.22, '#5aa650'], [0.05, 0.98, -0.2, 0.18, '#4a8f44']]) f.l(a * s, b * s, c * s, [[0.001, -r * 0.8 * s], [r * 0.75 * s, -r * 0.5 * s], [r * s, 0], [r * 0.7 * s, r * 0.55 * s], [0.001, r * 0.8 * s]], 7, cl, 'leaf'); }
  K.col.box(x, z, 0.22 * s, 0.22 * s);
}
export function clock(K, x, y, z, yaw) {
  const f = frame(K, x, z, yaw, y); f.l(0, 0, 0, [[0.001, -0.03, '#f7f6f0'], [0.22, -0.03, DARK], [0.235, -0.05, DARK], [0.26, -0.04, DARK], [0.26, 0, DARK]], 20, DARK, 'paint', 'z');
  for (let k = 0; k < 12; k++) { const a = k / 12 * P2; f.b(Math.sin(a) * 0.18, Math.cos(a) * 0.18 - 0.012, -0.034, k % 3 ? 0.012 : 0.022, 0.004, k % 3 ? 0.024 : 0.03, DARK, 'paint'); }
  f.r(0, 0, -0.04, -0.09, 0.06, -0.04, 0.018, DARK, 'paint'); f.r(0, 0, -0.045, 0.1, 0.12, -0.045, 0.013, DARK, 'paint');
}
// לוח מודעות: שעם עם פתקים, מסגרת עץ. notes: [[כותרת, שורות…]…]
export function notices(K, x, y, z, w, h, yaw, title, notes) {
  const f = frame(K, x, z, yaw, y);
  f.sign(0, 0, -0.03, w, h, (g, W, H) => {
    g.fillStyle = '#c29a62'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(90,55,20,.22)' : 'rgba(255,230,180,.2)'; g.fillRect((i * 97.3) % W, (i * 53.7) % H, 3, 2); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3416'; g.fillRect(0, 0, W, H * 0.14); g.fillStyle = '#ffe9b0'; g.font = `800 ${H * 0.1}px Rubik, Arial`; g.fillText(title, W / 2, H * 0.075);
    const n = notes.length, cols = Math.min(n, w / h > 1.7 ? 4 : 3), rows = Math.ceil(n / cols), cw = W / cols, rh = (H * 0.84) / rows;
    notes.forEach((t, i) => { const cx = W - (i % cols + 0.5) * cw, cy = H * 0.16 + (Math.floor(i / cols) + 0.5) * rh; g.save(); g.translate(cx, cy); g.rotate(((i * 37) % 7 - 3) * 0.015);
      const a = cw * 0.84, b = rh * 0.84; g.fillStyle = 'rgba(40,20,0,.3)'; g.fillRect(-a / 2 + 3, -b / 2 + 4, a, b); g.fillStyle = ['#fffdf3', '#fff3a8', '#dff0ff', '#ffe0d6', '#e6f7dc'][i % 5]; g.fillRect(-a / 2, -b / 2, a, b);
      const fs = Math.min(b * 0.2, a * 0.15); g.fillStyle = '#1d2733'; g.font = `800 ${fs}px Rubik, Arial`; g.fillText(t[0], 0, -b * 0.26); g.font = `500 ${fs * 0.72}px Rubik, Arial`; t.slice(1).forEach((s, k) => g.fillText(s, 0, -b * 0.02 + k * fs * 0.95));
      g.fillStyle = ['#c8312b', '#2f6fb0', '#e0a020'][i % 3]; g.beginPath(); g.arc(0, -b * 0.44, Math.max(3, fs * 0.22), 0, 7); g.fill(); g.restore(); });
  }, [0.55, 0.6], 512);
  f.b(0, 0, -0.012, w, 0.02, h, '#8a6238', 'wood'); for (const s of [0, 1]) f.b(0, s * h - 0.03, -0.03, w + 0.1, 0.05, 0.06, '#6b4a30', 'wood'); for (const s of [-1, 1]) f.b(s * (w / 2 + 0.02), 0, -0.03, 0.06, 0.05, h, '#6b4a30', 'wood');
}
// תא הצבע: קיר מסננים (מסגרות לבנות, בד), עמודי אור, פחיות, אקדח
export function filterWall(K, x, y, z, w, h, yaw, nx, ny) {
  const f = frame(K, x, z, yaw, y), cw = w / nx, ch = h / ny;
  f.b(0, 0, -0.02, w, 0.04, h, '#b9b79a', 'fabric'); for (let i = 0; i <= nx; i++) f.b(-w / 2 + i * cw, 0, -0.05, 0.05, 0.05, h, '#f4f6f6', 'carpaint'); for (let j = 0; j <= ny; j++) f.b(0, j * ch - 0.025, -0.055, w, 0.05, 0.05, '#f4f6f6', 'carpaint');
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 1; k < 4; k++) f.b(-w / 2 + (i + k / 4) * cw, j * ch + 0.04, -0.045, 0.03, 0.02, ch - 0.09, '#a3a288', 'fabric');
}
export function lightPillar(K, x, z, yaw, h = 2.6, y = 0.6) { const f = frame(K, x, z, yaw, y); f.b(0, 0, -0.05, 0.5, 0.1, h, '#e8ecee', 'carpaint'); for (const s of [-0.13, 0, 0.13]) f.b(s, 0.08, -0.105, 0.05, 0.02, h - 0.16, '#fbffff', 'glow'); }
const PAINTS = ['#c8312b', '#1f5fd1', '#e0a020', '#3f8f5a', '#efefea', '#e07a1f', '#23262a', '#7a4aa8', '#2aa0b0'];
export function paintShelf(K, x, z, yaw, w = 0.9, n = 4) {
  const f = frame(K, x, z, yaw), h = 0.2 + n * 0.42; for (const s of [-1, 1]) f.b(s * (w / 2), 0, 0, 0.04, 0.36, h, '#8d959b', 'metal', { ao: 1 });
  for (let r = 0; r < n; r++) { const y = 0.1 + r * 0.42; f.b(0, y, 0, w, 0.36, 0.03, '#b9bfc4', 'metal'); const m = Math.floor(w / 0.2); for (let i = 0; i < m; i++) { if ((i + r * 2) % 6 === 5) continue; const X = -w / 2 + 0.11 + i * 0.2, c = PAINTS[(i * 2 + r * 3) % 9], big = (i + r) % 3; f.l(X, y + 0.03, -0.04, [[0.08, 0], [0.08, big ? 0.17 : 0.24, c], [0.001, big ? 0.175 : 0.245]], 8, '#c3c9cd', 'chrome'); f.b(X, y + 0.07, -0.122, 0.09, 0.006, 0.08, c, 'paint'); } }
  f.col(w, 0.4);
}
export function sprayGun(f, lx, y, lz, hose = '#28609a') {
  f.r(lx, y, lz, lx, y + 0.02, lz - 0.17, 0.04, CH, 'chrome'); f.r(lx, y, lz, lx, y - 0.14, lz + 0.03, 0.035, CH, 'chrome'); f.l(lx, y + 0.03, lz - 0.06, [[0.015, 0], [0.05, 0.05], [0.05, 0.13], [0.001, 0.14]], 8, '#d8dde0', 'chrome'); f.r(lx, y - 0.01, lz - 0.05, lx, y - 0.09, lz - 0.03, 0.015, STEEL, 'metal');
  f.path([[lx, y - 0.14, lz + 0.03], [lx + 0.05, y - 0.5, lz - 0.02], [lx + 0.15, y - 0.8, lz - 0.05], [lx + 0.3, y - 0.45, lz + 0.03], [lx + 0.35, y + 0.2, lz + 0.05]], 0.022, hose, 'rubber');
}
// מיסוך רכב לצבע: נייר על השמשות ועל הגלגלים, סרט כחול
export function maskCar(K, x, z, yaw, type) {
  const info = carInfo(type), M = buildCar(info, 1), f = frame(K, x, z, yaw);
  for (const w of M.wheels || []) { const s = Math.sign(w.x), X = w.x + s * (info.tw * 0.5 + 0.02); f.l(X, w.y, w.z, s > 0 ? [[info.r * 1.02, -0.08], [info.r * 1.02, 0.01], [0.001, 0.05]] : [[0.001, -0.05], [info.r * 1.02, -0.01], [info.r * 1.02, 0.08]], 12, '#dfe6ea', 'fabric', 'x'); }
  // נייר על הזכוכיות: אותם משולשים, מעט בחוץ
  const A = M.glass.attributes, P = A.position.array, N = A.normal.array, T = A.aTint && A.aTint.array, n = A.position.count, G = ex(K), n0 = G.count, c = col('#cdb98c'), cs = Math.cos(yaw), sn = Math.sin(yaw);
  for (let i = 0; i < n; i += 3) { if (T && T[i] < 0.5) continue; for (let k = i * 3; k < i * 3 + 9; k += 3) { const e = 0.012, px = P[k] + N[k] * e, pz = P[k + 2] + N[k + 2] * e; G.v(x + px * cs + pz * sn, P[k + 1] + N[k + 1] * e, z - px * sn + pz * cs, N[k] * cs + N[k + 2] * sn, N[k + 1], -N[k] * sn + N[k + 2] * cs, c[0], c[1], c[2], 0, 0, 0, 0, 0, 0); } }
  markKind(G, n0, SURF.fabric);
}
// יריעות שקופות: גג זכוכית אופקי / וילון ניילון — רשת אחת לכל קריאה. quads: [[a,b,c,d]…] נקודות
export function sheet(K, quads, color = '#d6ecf6', opacity = 0.2) {
  const p = []; for (const [a, b, c, d] of quads) p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 3; m.name = 'garage-sheet'; K.moving(m, () => {});
}

// ---------- תקרה וקירות ----------
export function ibeam(K, ax, az, bx, bz, y, h = 0.34, c = '#7f8a92') {
  const X = Math.abs(bx - ax) > Math.abs(bz - az), L = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2, b = (w, yy, hh) => K.box(x, yy, z, X ? L : w, X ? w : L, hh, c, { mat: 'metal', bottom: true, noAO: true });
  b(0.24, y, 0.04); b(0.07, y + 0.04, h - 0.04);
}
export function duct(K, ax, az, bx, bz, y, r = 0.24, c = '#b4bcc2') { // תעלת אוויר עגולה עם אוגנים ופתחים
  const X = Math.abs(bx - ax) > Math.abs(bz - az), L = X ? bx - ax : bz - az, n = Math.max(1, Math.round(L / 2.4)), pr = []; for (let i = 0; i <= n; i++) { const h = L * i / n; if (i) pr.push([r, h - 0.05]); if (i && i < n) pr.push([r * 1.08, h - 0.02], [r * 1.08, h + 0.02]); if (i < n) pr.push([r, h + (i ? 0.05 : 0)]); }
  lyingLathe(ex(K), ax, y, az, pr, 9, c, X ? 'x' : 'z', 'metal');
  for (let i = 0; i < n; i++) { const h = L * (i + 0.5) / n; K.box(ax + (X ? h : 0), y - r - 0.03, az + (X ? 0 : h), X ? 0.5 : 0.26, X ? 0.26 : 0.5, 0.06, '#4a525a', { mat: 'metal', bottom: true, noAO: true }); }
}
export function pipe(K, pts, t = 0.06, c = '#b5793a', mat = 'metal') { for (let i = 0; i + 1 < pts.length; i++) K.beam(...pts[i], ...pts[i + 1], t, c, { mat }); }
// חיפוי תחתון של קיר (אריחים/בלוקים) עם פס עליון; ds — פתחים לאורך הקיר [[מ, עד]…]. צלע: front/back/left/right של חדר
export function dado(K, side, k, lo, hi, h, c, mat, cap, ds = []) {
  let s0 = lo; const cuts = [...ds.map((d) => [Math.min(...d), Math.max(...d)]).sort((a, b) => a[0] - b[0]), [hi, hi]], e = 0.012;
  for (const [a, b] of cuts) {
    if (a - s0 > 0.05) {
      if (side === 'front') K.wall(s0, k + e, a, k + e, 0, h, c, { solid: false, mat }); if (side === 'back') K.wall(a, k - e, s0, k - e, 0, h, c, { solid: false, mat });
      if (side === 'left') K.wall(k + e, a, k + e, s0, 0, h, c, { solid: false, mat }); if (side === 'right') K.wall(k - e, s0, k - e, a, 0, h, c, { solid: false, mat });
      const m = (s0 + a) / 2, L = a - s0, X = side === 'front' || side === 'back'; const q = k + (side === 'front' || side === 'left' ? 0.036 : -0.036); K.box(X ? m : q, h, X ? q : m, X ? L : 0.06, X ? 0.06 : L, 0.05, cap, { mat: 'carpaint', noAO: true }); K.box(X ? m : q, 0, X ? q : m, X ? L : 0.05, X ? 0.05 : L, 0.1, '#30363b', { mat: 'rubber', noAO: true });
    }
    s0 = b;
  }
}

// ---------- חילוץ ----------
export function cone(K, x, z, s = 1) { K.box(x, 0, z, 0.36 * s, 0.36 * s, 0.04, '#23262a', { mat: 'rubber' }); K.lathe(x, 0.04, z, [[0.14 * s, 0], [0.105 * s, 0.2 * s, '#f4f4f0'], [0.075 * s, 0.36 * s, '#e8601a'], [0.03 * s, 0.6 * s], [0.001, 0.6 * s]], 10, '#e8601a', { mat: 'paint', noAO: true }); }
export function helmet(f, lx, y, lz, c = YEL) {
  f.l(lx, y, lz, [[0.15, 0], [0.145, 0.06], [0.115, 0.13], [0.05, 0.17], [0.001, 0.175]], 10, c, 'carpaint'); f.b(lx, y, lz - 0.14, 0.2, 0.12, 0.02, c, 'carpaint'); f.b(lx, y + 0.07, lz, 0.035, 0.27, 0.105, c, 'carpaint'); f.b(lx, y + 0.06, lz - 0.145, 0.06, 0.04, 0.05, '#fff2c0', 'glow');
}
export function vest(f, lx, y, lz, c = '#f0c419', c2 = '#e8601a') { // אפוד זוהר על קולב
  f.path([[lx, y + 0.7, lz - 0.02], [lx, y + 0.63, lz - 0.05]], 0.02, CH, 'chrome'); f.r(lx - 0.18, y + 0.56, lz - 0.06, lx, y + 0.63, lz - 0.06, 0.03, '#5a4028', 'wood'); f.r(lx + 0.18, y + 0.56, lz - 0.06, lx, y + 0.63, lz - 0.06, 0.03, '#5a4028', 'wood');
  f.b(lx, y, lz - 0.07, 0.42, 0.1, 0.44, c, 'fabric'); for (const s of [-1, 1]) f.b(lx + s * 0.14, y + 0.44, lz - 0.07, 0.12, 0.09, 0.13, c, 'fabric'); f.b(lx, y, lz - 0.123, 0.02, 0.01, 0.44, DARK, 'paint');
  for (const h of [0.1, 0.24]) { f.b(lx, y + h, lz - 0.07, 0.43, 0.115, 0.055, '#e9eef0', 'chrome'); f.b(lx, y + h - 0.02, lz - 0.07, 0.427, 0.112, 0.095, c2, 'fabric'); }
}
export function chain(f, lx, y0, lz, n, hook = true) { for (let k = 0; k < n; k++) f.b(lx, y0 - k * 0.085, lz, k % 2 ? 0.075 : 0.025, k % 2 ? 0.025 : 0.075, 0.105, '#79828a', 'metal'); if (hook) towHook(f, lx, y0 - n * 0.085, lz); }
export function towHook(f, lx, y, lz, c = '#c8312b', s = 1) { f.path([[0, 0.02], [0, -0.1], [0.07, -0.17], [0.05, -0.27], [-0.05, -0.29], [-0.1, -0.2]].map(([a, b]) => [lx + a * s, y + b * s, lz]), 0.045 * s, c, 'carpaint'); f.r(lx - 0.09 * s, y - 0.2 * s, lz, lx, y - 0.1 * s, lz, 0.02 * s, CH, 'chrome'); }
export function cableDrum(K, x, z, yaw = 0, c = '#c8312b') {
  const f = frame(K, x, z, yaw), R = 0.46, fl = (h) => [[0.001, h - 0.03], [R, h - 0.03], [R, h + 0.03], [0.001, h + 0.03]];
  for (const s of [-0.26, 0.26]) { f.l(s, 0.62, 0, fl(0), 16, c, 'carpaint', 'x'); for (const d of [-1, 1]) f.r(s * 1.25, 0, d * 0.38, s * 1.25, 0.62, 0, 0.07, DARK, 'metal'); }
  f.l(0, 0.62, 0, [[0.36, -0.23], [0.38, -0.19], [0.36, -0.15], [0.38, -0.11], [0.36, -0.07], [0.38, -0.03], [0.36, 0.01], [0.38, 0.05], [0.36, 0.09], [0.38, 0.13], [0.36, 0.17], [0.36, 0.23]], 12, '#9aa3a9', 'chrome', 'x'); f.b(0, 0.6, 0, 0.8, 0.06, 0.05, CH, 'chrome'); f.r(0.4, 0.62, 0, 0.4, 0.85, 0, 0.03, CH, 'chrome');
  f.path([[0.1, 0.3, -0.24], [0.12, 0.05, -0.55], [0.22, 0.03, -0.8]], 0.03, '#9aa3a9', 'chrome'); f.r(0.22, 0.03, -0.8, 0.3, 0.03, -0.92, 0.05, '#c8312b', 'carpaint');
  f.col(0.85, 0.85); K.stain(x, z, 0.65, 0.6);
}
export function coil(f, lx, y, lz, r, c, t = 0.05, n = 3) { // חבל/כבל/רצועה מגולגלים על וו (פונה לחזית)
  f.r(lx, y + r * 0.95, lz, lx, y + r * 0.98, lz - 0.16, 0.03, CH, 'chrome');
  for (let q = 0; q < n; q++) { const R = r * (1 - q * 0.07), pt = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * P2 + q * 0.3; pt.push([lx + Math.sin(a) * R * 0.86, y - r * q * 0.03 + Math.cos(a) * R, lz - 0.05 - q * t * 0.9]); } f.path(pt, t, c, 'fabric'); } f.b(lx, y - r * 0.2, lz - 0.05 - t, t * 2.4, t * n * 1.2, r * 0.35, DARK, 'fabric');
}
export function stretcher(K, x, y, z, yaw = 0, o = {}) {
  const f = frame(K, x, z, yaw, y), c = o.c || '#e8601a', leg = o.legs; for (const s of [-1, 1]) f.r(-1.02, 0, s * 0.27, 1.02, 0, s * 0.27, 0.045, CH, 'chrome');
  f.b(0, -0.01, 0, 1.75, 0.5, 0.05, c, 'fabric'); f.b(-0.68, 0.04, 0, 0.36, 0.42, 0.08, WHITE, 'fabric'); for (const p of [-0.2, 0.25, 0.65]) { f.b(p, 0.0, 0, 0.07, 0.56, 0.06, DARK, 'fabric'); f.b(p, 0.06, 0, 0.09, 0.07, 0.015, '#c8312b', 'carpaint'); }
  if (o.blanket) f.b(0.35, 0.04, 0, 0.9, 0.46, 0.05, '#2f6fb0', 'fabric');
  if (leg) { for (const s of [-1, 1]) { f.r(-0.75, 0, s * 0.27, 0.55, -y + 0.12, s * 0.25, 0.04, STEEL, 'metal'); f.r(0.75, 0, s * 0.27, -0.55, -y + 0.12, s * 0.25, 0.04, STEEL, 'metal'); for (const e of [-0.55, 0.55]) f.l(e, -y + 0.08, s * 0.25, [[0.001, -0.02], [0.08, -0.02], [0.08, 0.02], [0.001, 0.02]], 8, RUB, 'rubber', 'z'); } f.col(2, 0.6); K.stain(x, z, 0.7, 0.55); }
}
export function floodlight(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw); for (let k = 0; k < 3; k++) { const a = k / 3 * P2 + 0.5; f.r(Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42, 0, 0.7, 0, 0.035, YEL, 'carpaint'); } f.b(0, 0.5, 0, 0.04, 0.04, 1.35, CH, 'chrome'); f.b(0, 1.82, 0, 0.8, 0.05, 0.05, YEL, 'carpaint');
  for (const s of [-1, 1]) { f.b(s * 0.24, 1.88, -0.02, 0.36, 0.14, 0.26, YEL, 'carpaint'); f.b(s * 0.24, 1.9, -0.095, 0.31, 0.02, 0.21, '#fff6d8', 'glow'); } K.stain(x, z, 0.5, 0.4); K.col.box(x, z, 0.25, 0.25);
}
// מפסק הידראולי ("לסתות החיים") על עגלה עם משאבה וצינורות
export function spreader(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw); f.b(0, 0.3, 0, 1.2, 0.62, 0.05, '#3a434b', 'metal', { ao: 1 }); f.b(0, 0.75, 0, 1.2, 0.62, 0.04, '#3a434b', 'metal'); for (const a of [-1, 1]) for (const b of [-1, 1]) { f.b(a * 0.57, 0.12, b * 0.28, 0.04, 0.04, 0.68, '#3a434b', 'metal'); f.caster(a * 0.57, b * 0.28, 0.07); }
  f.l(-0.05, 0.9, 0, [[0.001, -0.28], [0.08, -0.26], [0.09, 0.1], [0.06, 0.16], [0.001, 0.16]], 10, '#c8312b', 'carpaint', 'x'); f.path([[-0.2, 0.92, -0.08], [-0.2, 1.1, -0.08], [-0.2, 1.1, 0.08], [-0.2, 0.92, 0.08]], 0.035, RUB, 'rubber');
  for (const s of [-1, 1]) f.path([[0.1, 0.9, s * 0.03], [0.3, 0.9, s * 0.14], [0.56, 0.9, s * 0.05]], 0.055, CH, 'chrome');
  f.b(-0.3, 0.35, 0, 0.42, 0.4, 0.3, '#c8312b', 'carpaint'); f.b(-0.3, 0.65, 0, 0.3, 0.26, 0.06, DARK, 'metal'); f.path([[-0.3, 0.95, 0.05], [-0.5, 0.8, 0.2], [-0.48, 0.45, 0.24], [-0.3, 0.45, 0.2]], 0.03, '#e0a020', 'rubber');
  for (let k = 0; k < 2; k++) f.l(0.2 + k * 0.24, 0.35, 0, [[0.09, 0], [0.09, 0.24], [0.04, 0.32], [0.001, 0.33]], 8, k ? '#2f6fb0' : YEL, 'carpaint'); f.col(1.25, 0.7);
}
export function bunk(K, x, z, yaw = 0) { // מיטת קומתיים (הראש ב-‎-lx)
  const f = frame(K, x, z, yaw), c = '#4a5763';
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.b(a * 0.98, 0, b * 0.42, 0.05, 0.05, 1.85, c, 'carpaint', { ao: 1 });
  for (const y of [0.32, 1.3]) { f.b(0, y, 0, 2.0, 0.88, 0.07, c, 'carpaint'); f.b(0, y + 0.07, 0, 1.92, 0.82, 0.14, '#e9e6dc', 'fabric'); f.b(0.28, y + 0.13, 0, 1.36, 0.85, 0.1, y < 1 ? '#28609a' : '#9c3a2e', 'fabric'); f.b(-0.4, y + 0.205, 0, 0.16, 0.84, 0.035, '#f4f2ea', 'fabric'); f.b(-0.74, y + 0.2, 0, 0.36, 0.56, 0.1, '#f7f6f0', 'fabric'); }
  for (const y of [1.62, 1.8]) for (const a of [-1, 1]) f.b(a * 0.98, y, 0, 0.035, 0.84, 0.035, c, 'carpaint'); f.b(0.0, 1.66, 0.42, 1.9, 0.03, 0.03, c, 'carpaint');
  for (let k = 0; k < 4; k++) f.b(0.72, 0.4 + k * 0.27, -0.46, 0.34, 0.03, 0.03, CH, 'chrome'); for (const s of [0.55, 0.89]) f.b(s, 0.1, -0.46, 0.03, 0.03, 1.5, c, 'carpaint'); f.col(2.05, 0.92);
}
export function sofa(K, x, z, len, yaw, c = '#2f5a8a', pil = '#e0a020') {
  const f = frame(K, x, z, yaw), n = Math.max(2, Math.round(len / 0.85)), cw = (len - 0.36) / n; // הגב ב-‎-lz (כמו הספה הישנה)
  f.b(0, 0.1, 0, len, 0.84, 0.2, c, 'leather', { ao: 1 }); f.b(0, 0.3, -0.33, len - 0.1, 0.2, 0.55, c, 'leather'); for (const s of [-1, 1]) { f.b(s * (len / 2 - 0.09), 0.28, 0.02, 0.18, 0.82, 0.32, c, 'leather'); for (const d of [-0.34, 0.34]) f.b(s * (len / 2 - 0.12), 0, d, 0.06, 0.06, 0.1, '#5a4028', 'wood'); }
  for (let i = 0; i < n; i++) { const X = -len / 2 + 0.18 + (i + 0.5) * cw; f.b(X, 0.3, 0.09, cw - 0.02, 0.64, 0.15, c, 'fabric'); f.b(X, 0.45, -0.18, cw - 0.03, 0.16, 0.38, c, 'fabric'); } f.b(-len / 2 + 0.42, 0.46, -0.06, 0.36, 0.13, 0.32, pil, 'fabric'); f.col(len, 0.9);
}
export function locker(K, x, z, yaw, n, c = '#4d6f8f') {
  const f = frame(K, x, z, yaw), w = n * 0.42; f.b(0, 0.06, 0, w, 0.5, 1.9, '#3d4a55', 'carpaint', { ao: 1 }); f.b(0, 0, 0.02, w - 0.04, 0.44, 0.06, DARK, 'paint');
  for (let i = 0; i < n; i++) { const X = -w / 2 + (i + 0.5) * 0.42; f.b(X, 0.09, -0.26, 0.395, 0.02, 1.84, c, 'carpaint'); for (let k = 0; k < 4; k++) { f.b(X, 1.62 + k * 0.045, -0.272, 0.22, 0.008, 0.016, DARK, 'paint'); if (k < 3) f.b(X, 0.2 + k * 0.045, -0.272, 0.22, 0.008, 0.016, DARK, 'paint'); } f.b(X, 1.42, -0.272, 0.2, 0.008, 0.07, '#f4f2ea', 'paint'); f.b(X + 0.14, 0.95, -0.285, 0.03, 0.03, 0.13, CH, 'chrome'); }
  f.col(w, 0.55); return f;
}

// ---------- תחנת החילוץ — עוד חפצים ----------
// כמה תיבות (חלק נע) ברשת אחת: [w, h, d, x, y, z, צבע, סיבוב y, סיבוב z]
export function mergeBoxes(list) {
  const P = [], N = [], C = [], c = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), R = new THREE.Quaternion(), T = new THREE.Vector3();
  for (const [w, h, d, x, y, z, cl, ry = 0, rz = 0] of list) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.applyMatrix4(M.compose(T.set(x, y, z), R.setFromEuler(E.set(0, ry, rz)), S)); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(cl); for (let i = 0; i < 36; i++) C.push(c.r, c.g, c.b); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.2 }));
}
// ג'ק עגלה: גוף נמוך על גלגלים, זרוע עם צלחת, ידית ארוכה
export function floorJack(K, x, z, yaw = 0, c = '#c8312b') {
  const f = frame(K, x, z, yaw); for (const s of [-1, 1]) { f.b(s * 0.12, 0.06, 0, 0.04, 0.72, 0.13, c, 'carpaint', { ao: 1 }); for (const d of [-0.3, 0.3]) f.l(s * 0.16, 0.06, d, [[0.001, -0.025], [0.06, -0.025], [0.06, 0.025], [0.001, 0.025]], 8, RUB, 'metal', 'x'); }
  f.r(0, 0.14, 0.15, 0, 0.26, -0.28, 0.09, c, 'carpaint'); f.l(0, 0.29, -0.3, cylP(0.07, 0.03), 8, STEEL, 'metal'); f.l(0, 0.1, 0.1, [[0.001, -0.16], [0.05, -0.16], [0.05, 0.16], [0.001, 0.16]], 8, CH, 'chrome', 'z'); f.r(0, 0.16, 0.3, 0, 0.95, 0.8, 0.035, CH, 'chrome'); f.r(0, 0.86, 0.74, 0, 0.98, 0.82, 0.055, RUB, 'rubber'); f.col(0.4, 0.8);
}
export function jerry(f, lx, lz, c = '#c8312b') { f.b(lx, 0, lz, 0.34, 0.17, 0.4, c, 'carpaint', { ao: 1 }); f.path([[lx - 0.12, 0.4, lz], [lx - 0.1, 0.47, lz], [lx + 0.06, 0.47, lz], [lx + 0.08, 0.4, lz]], 0.03, c, 'carpaint'); f.r(lx + 0.12, 0.38, lz, lx + 0.18, 0.46, lz, 0.05, YEL, 'paint'); f.r(lx - 0.12, 0.08, lz - 0.09, lx + 0.12, 0.32, lz - 0.09, 0.02, '#8e2018', 'carpaint'); f.r(lx + 0.12, 0.08, lz - 0.09, lx - 0.12, 0.32, lz - 0.09, 0.02, '#8e2018', 'carpaint'); }
// ארון עזרה ראשונה / תיק: צלב אדום
export function firstAid(f, lx, y, lz, w = 1.1, h = 1.3) {
  f.b(lx, y, lz - 0.12, w, 0.24, h, '#f4f4f1', 'carpaint'); for (const s of [-1, 1]) { f.b(lx + s * w * 0.25, y + 0.03, lz - 0.25, w * 0.48, 0.02, h - 0.06, '#fafaf8', 'carpaint'); f.b(lx + s * 0.05, y + h * 0.42, lz - 0.275, 0.02, 0.03, 0.18, CH, 'chrome'); }
  f.b(lx, y + h * 0.66, lz - 0.268, 0.4, 0.008, 0.13, '#c8201a', 'glow'); f.b(lx, y + h * 0.66 - 0.135, lz - 0.269, 0.13, 0.008, 0.4, '#c8201a', 'glow');
}
export function rescueBag(f, lx, lz, c = '#e8601a', y = 0) { f.b(lx, y, lz, 0.5, 0.3, 0.32, c, 'fabric', { ao: 1 }); f.b(lx, y + 0.05, lz - 0.17, 0.34, 0.05, 0.17, c, 'fabric'); f.b(lx, y + 0.2, lz, 0.51, 0.31, 0.035, '#e9eef0', 'chrome'); f.b(lx, y + 0.31, lz, 0.36, 0.2, 0.04, DARK, 'fabric'); f.b(lx, y + 0.1, lz - 0.2, 0.13, 0.01, 0.04, WHITE); f.b(lx, y + 0.055, lz - 0.2, 0.04, 0.01, 0.13, WHITE); }
export function boots(f, lx, y, lz, c = RUB) { for (const s of [-0.055, 0.055]) { f.b(lx + s, y, lz - 0.05, 0.085, 0.24, 0.08, c, 'rubber'); f.b(lx + s, y + 0.08, lz + 0.02, 0.09, 0.11, 0.26, c, 'rubber'); f.b(lx + s, y + 0.27, lz + 0.02, 0.095, 0.115, 0.04, YEL, 'rubber'); } }
export function radio(f, lx, y, lz) { // בסיס קשר: תיבה עם מסך ושנאים, מיקרופון, אנטנה
  f.b(lx, y, lz, 0.42, 0.26, 0.17, '#2a2d30', 'metal'); f.b(lx - 0.07, y + 0.08, lz - 0.135, 0.18, 0.006, 0.06, '#ffb84a', 'glow'); f.l(lx + 0.12, y + 0.1, lz - 0.13, [[0.001, -0.025], [0.03, -0.025], [0.03, 0]], 8, CH, 'chrome', 'z'); for (let k = 0; k < 4; k++) f.b(lx - 0.14 + k * 0.05, y + 0.03, lz - 0.135, 0.03, 0.006, 0.02, k ? WHITE : '#38e06a', 'glow');
  f.r(lx + 0.17, y + 0.17, lz + 0.08, lx + 0.17, y + 0.75, lz + 0.1, 0.014, RUB, 'metal'); f.path([[lx - 0.1, y + 0.05, lz - 0.14], [lx - 0.12, y + 0.02, lz - 0.24], [lx - 0.02, y + 0.03, lz - 0.28]], 0.016, RUB, 'rubber'); f.b(lx + 0.02, y, lz - 0.28, 0.07, 0.1, 0.04, RUB);
}
export function fridge(K, x, z, yaw = 0) {
  const f = frame(K, x, z, yaw); f.b(0, 0.04, 0.02, 0.78, 0.68, 1.88, '#dfe4e6', 'carpaint', { ao: 1 }); f.b(0, 0.07, -0.335, 0.76, 0.05, 1.16, '#eef1f2', 'carpaint'); f.b(0, 1.26, -0.335, 0.76, 0.05, 0.63, '#eef1f2', 'carpaint'); f.b(-0.31, 0.75, -0.385, 0.03, 0.04, 0.42, CH, 'chrome'); f.b(-0.31, 1.32, -0.385, 0.03, 0.04, 0.32, CH, 'chrome');
  f.b(0.1, 1.45, -0.368, 0.18, 0.006, 0.22, '#fff3a8'); f.b(0.18, 1.0, -0.368, 0.14, 0.006, 0.14, '#dff0ff'); f.b(-0.05, 1.66, -0.368, 0.05, 0.006, 0.05, RED); f.col(0.8, 0.75);
}
export function sink(f, lx, y, lz) { f.b(lx, y - 0.005, lz, 0.5, 0.38, 0.012, '#7a848b', 'metal'); f.b(lx, y + 0.005, lz, 0.56, 0.02, 0.014, CH, 'chrome'); f.path([[lx, y, lz + 0.2], [lx, y + 0.26, lz + 0.2], [lx, y + 0.28, lz + 0.05], [lx, y + 0.22, lz + 0.03]], 0.03, CH, 'chrome'); }
export function diner(K, x, z, yaw = 0, c = '#28609a') { // כיסא פשוט: רגלי מתכת, מושב וגב
  const f = frame(K, x, z, yaw); for (const a of [-1, 1]) { f.r(a * 0.18, 0, -0.18, a * 0.17, 0.44, -0.16, 0.03, CH, 'chrome'); f.r(a * 0.18, 0, 0.2, a * 0.17, 0.88, 0.2, 0.03, CH, 'chrome'); } f.b(0, 0.43, 0, 0.42, 0.42, 0.05, c, 'leather'); f.b(0, 0.62, 0.2, 0.4, 0.04, 0.27, c, 'leather'); K.stain(x, z, 0.35, 0.5);
}
// סיכה אדומה זוהרת על המפה (מהבהבת)
export function pin() { return new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshBasicMaterial({ color: '#ff3a2a' })); }

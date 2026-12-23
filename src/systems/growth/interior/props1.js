// הסדנה הישנה של זאב — חפצים (r4-gfx-inside2). כל חפץ בנוי מחלקים קטנים בחומרים שונים (עץ, מתכת, גומי, בד) על כלי הערכה K.
// yaw=0: הפנים אל ‎-z (אל הדלת). P(lx, lz) — נקודה מקומית → חדר.
const frame = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; };
const kit = (K, x, z, yaw) => {
  const P = frame(x, z, yaw);
  return {
    P,
    b: (lx, y, lz, w, d, h, c, mat, o) => { const [px, pz] = P(lx, lz); K.box(px, y, pz, w, d, h, c, { yaw, mat, ...o }); },
    r: (ax, ay, az, bx, by, bz, t, c, mat) => { const a = P(ax, az), b = P(bx, bz); K.beam(a[0], ay, a[1], b[0], by, b[1], t, c, { mat }); },
    l: (lx, y, lz, prof, n, c, mat, o) => { const [px, pz] = P(lx, lz); K.lathe(px, y, pz, prof, n, c, { mat, ...o }); },
  };
};

// חבית שמן: צלעות, שפה, מכסה, ומדבקה
export function drum(K, x, z, c, pump = false) {
  K.lathe(x, 0, z, [[0.28, 0], [0.295, 0.02], [0.285, 0.04], [0.285, 0.28], [0.3, 0.3], [0.285, 0.32], [0.285, 0.58], [0.3, 0.6], [0.285, 0.62], [0.285, 0.85], [0.298, 0.87], [0.298, 0.89], [0.27, 0.89], [0.27, 0.865], [0.001, 0.865]], 16, c, { mat: 'carpaint' });
  K.cyl(x + 0.14, 0.865, z, 0.035, 0.035, 0.03, 8, '#c9ced2', { metal: true });
  if (pump) { K.cyl(x - 0.08, 0.86, z, 0.03, 0.03, 0.5, 8, '#8d959b', { metal: true }); K.beam(x - 0.08, 1.34, z, x - 0.3, 1.28, z - 0.05, 0.035, '#8d959b', { mat: 'metal' }); K.beam(x - 0.08, 1.2, z, x + 0.12, 1.42, z, 0.022, '#c8312b', { mat: 'paint' }); }
  K.col.box(x, z, 0.3, 0.3);
}
// ג'ק עגלה: גוף נמוך אדום, גלגלי פלדה, זרוע וידית ארוכה
export function trolleyJack(K, x, z, yaw = 0) {
  const { b, r } = kit(K, x, z, yaw);
  for (const s of [-1, 1]) { b(s * 0.13, 0.05, 0, 0.04, 0.62, 0.12, '#b3261e', 'carpaint'); for (const t of [-0.26, 0.26]) b(s * 0.17, 0.01, t, 0.05, 0.11, 0.11, '#5c646b', 'metal'); }
  b(0, 0.05, 0.12, 0.22, 0.3, 0.09, '#b3261e', 'carpaint'); r(0, 0.12, 0.1, 0, 0.27, -0.24, 0.07, '#8a1c18', 'carpaint'); b(0, 0.27, -0.26, 0.13, 0.13, 0.03, '#22262a', 'rubber');
  r(0, 0.16, 0.24, 0, 0.86, 0.86, 0.03, '#c9ced2', 'chrome'); r(0, 0.78, 0.79, 0, 0.92, 0.91, 0.045, '#22262a', 'rubber');
}
// עגלת כלים עם גלגלים ומגירות; למעלה כלים פזורים
export function toolCart(K, x, z, yaw = 0, c = '#b3261e') {
  const { b, r, P } = kit(K, x, z, yaw);
  b(0, 0.13, 0, 0.72, 0.46, 0.76, c, 'carpaint'); b(0, 0.89, 0, 0.78, 0.52, 0.035, '#22262a', 'rubber');
  for (let i = 0; i < 5; i++) { b(0, 0.17 + i * 0.14, -0.236, 0.66, 0.012, 0.125, c, 'carpaint'); b(0, 0.255 + i * 0.14, -0.25, 0.5, 0.02, 0.02, '#c9ced2', 'chrome'); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * 0.29, 0, t * 0.17, 0.05, 0.12, 0.12, '#1b1d20', 'rubber');
  r(-0.42, 0.8, -0.18, -0.42, 0.8, 0.18, 0.028, '#c9ced2', 'chrome');
  b(-0.15, 0.925, 0.05, 0.05, 0.28, 0.02, '#c9ced2', 'chrome'); b(0.05, 0.925, -0.05, 0.22, 0.04, 0.025, '#c9ced2', 'chrome'); b(0.2, 0.925, 0.1, 0.16, 0.1, 0.09, '#1f5fd1', 'carpaint'); b(-0.02, 0.925, 0.16, 0.24, 0.12, 0.012, '#b8a88a', 'fabric');
  const [px, pz] = P(0, 0); K.col.box(px, pz, 0.42, 0.3);
}
// מנוע על סטנד: רגלי צינור על גלגלים, גוש, ראש, צינורות פליטה, מאוורר ורצועה
export function engineStand(K, x, z, yaw = 0) {
  const { b, r, l, P } = kit(K, x, z, yaw);
  for (const s of [-1, 1]) { r(s * 0.34, 0.08, -0.42, s * 0.34, 0.08, 0.42, 0.06, '#d9a91c', 'carpaint'); for (const t of [-0.42, 0.42]) b(s * 0.34, 0, t, 0.05, 0.09, 0.09, '#1b1d20', 'rubber'); }
  r(-0.34, 0.08, 0.36, 0.34, 0.08, 0.36, 0.06, '#d9a91c', 'carpaint'); r(0, 0.08, 0.36, 0, 0.95, 0.36, 0.08, '#d9a91c', 'carpaint'); b(0, 0.82, 0.28, 0.3, 0.05, 0.24, '#30343a', 'metal');
  b(0, 0.66, -0.02, 0.42, 0.56, 0.34, '#7d858b', 'metal'); b(0, 0.55, -0.02, 0.34, 0.5, 0.12, '#30343a', 'metal'); b(0, 1.0, -0.02, 0.34, 0.54, 0.13, '#a3abb0', 'metal'); b(0, 1.13, -0.02, 0.2, 0.5, 0.06, '#b3261e', 'carpaint');
  for (let i = 0; i < 4; i++) { r(0.19, 1.03, -0.2 + i * 0.13, 0.33, 0.95, -0.2 + i * 0.13, 0.045, '#8a5a3a', 'metal'); r(-0.19, 1.05, -0.2 + i * 0.13, -0.34, 1.12, -0.2 + i * 0.13, 0.045, '#c9ced2', 'chrome'); r(0.02, 1.19, -0.2 + i * 0.13, -0.18, 1.2, -0.2 + i * 0.13, 0.014, '#1f5fd1', 'rubber'); }
  r(0.33, 0.95, -0.22, 0.33, 0.9, 0.24, 0.07, '#8a5a3a', 'metal'); r(-0.34, 1.13, -0.22, -0.34, 1.13, 0.22, 0.07, '#c9ced2', 'chrome');
  l(0, 0.78, -0.33, [[0.001, -0.03], [0.13, -0.03], [0.13, 0.02], [0.001, 0.02]], 12, '#22262a', 'rubber', { axis: Math.abs(Math.cos(yaw)) > 0.7 ? 'z' : 'x' }); l(0.12, 1.0, -0.33, [[0.001, -0.03], [0.07, -0.03], [0.07, 0.02], [0.001, 0.02]], 10, '#c9ced2', 'chrome', { axis: Math.abs(Math.cos(yaw)) > 0.7 ? 'z' : 'x' });
  const [px, pz] = P(0, 0); K.col.box(px, pz, 0.42, 0.45);
}
// מטף עם שלט, ארון חשמל עם צינורות, ארגז עזרה ראשונה — על קיר. (nx,nz) — הכיוון החוצה מהקיר
export function extinguisher(K, x, y, z, nx, nz) {
  K.lathe(x + nx * 0.09, y, z + nz * 0.09, [[0.07, 0], [0.078, 0.03], [0.078, 0.4], [0.05, 0.47], [0.025, 0.5], [0.025, 0.55]], 12, '#c8211b', { mat: 'carpaint' });
  K.beam(x + nx * 0.09, y + 0.56, z + nz * 0.09, x + nx * 0.2 + nz * 0.04, y + 0.6, z + nz * 0.2 + nx * 0.04, 0.025, '#22262a', { mat: 'rubber' }); K.beam(x + nx * 0.1 + nz * 0.06, y + 0.5, z + nz * 0.1 + nx * 0.06, x + nx * 0.12 + nz * 0.1, y + 0.12, z + nz * 0.12 + nx * 0.1, 0.022, '#22262a', { mat: 'rubber' });
  K.box(x + nx * 0.01, y + 0.75, z + nz * 0.01, nz ? 0.22 : 0.012, nz ? 0.012 : 0.22, 0.22, '#c8211b', { mat: 'paint' }); K.box(x + nx * 0.018, y + 0.8, z + nz * 0.018, nz ? 0.05 : 0.012, nz ? 0.012 : 0.05, 0.12, '#f4f1ea', { mat: 'paint' });
}
export function electricPanel(K, x, y, z, nx, nz, top = 5.6) {
  const w = (a, b) => (nz ? [a, b] : [b, a]);
  { const [bw, bd] = w(0.62, 0.16); K.box(x + nx * 0.08, y, z + nz * 0.08, bw, bd, 0.85, '#8b949a', { metal: true }); }
  { const [bw, bd] = w(0.54, 0.012); K.box(x + nx * 0.165, y + 0.04, z + nz * 0.165, bw, bd, 0.77, '#a5adb2', { metal: true }); }
  for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) { const t = -0.18 + k * 0.072, [bw, bd] = w(0.045, 0.03); K.box(x + nx * 0.18 + (nz ? t : 0), y + 0.3 + i * 0.22, z + nz * 0.18 + (nz ? 0 : t), bw, bd, 0.1, k === 4 ? '#c8312b' : '#22262a', { mat: 'rubber' }); }
  for (const t of [-0.18, 0, 0.18]) K.beam(x + nx * 0.05 + (nz ? t : 0), y + 0.85, z + nz * 0.05 + (nz ? 0 : t), x + nx * 0.05 + (nz ? t : 0), top, z + nz * 0.05 + (nz ? 0 : t), 0.035, '#8b949a', { metal: true });
}
// ספת עור ישנה עם כפתורים ותפרים, שולחן קפה מצמיג
export function oldSofa(K, x, z, yaw, len = 1.9, c = '#6a3a22') {
  const { b, P } = kit(K, x, z, yaw), n = Math.round(len / 0.62);
  b(0, 0.1, 0, len, 0.82, 0.2, c, 'leather'); b(0, 0.3, 0.34, len - 0.3, 0.2, 0.52, c, 'leather');
  for (const s of [-1, 1]) { b(s * (len / 2 - 0.1), 0.1, -0.02, 0.2, 0.84, 0.5, c, 'leather'); b(s * (len / 2 - 0.1), 0.6, -0.02, 0.24, 0.88, 0.07, c, 'leather'); for (const t of [-0.32, 0.32]) b(s * (len / 2 - 0.1), 0, t, 0.06, 0.06, 0.1, '#3a2414', 'wood'); }
  const cw = (len - 0.42) / n; for (let i = 0; i < n; i++) { const t = -len / 2 + 0.21 + cw * (i + 0.5); b(t, 0.3, -0.08, cw - 0.015, 0.64, 0.15, c, 'leather'); b(t, 0.46, 0.2, cw - 0.015, 0.14, 0.38, c, 'leather'); for (const q of [-0.12, 0.12]) b(t + q, 0.64, 0.127, 0.025, 0.012, 0.025, '#3a2414', 'leather'); }
  const [px, pz] = P(0, 0), side = Math.abs(Math.sin(yaw)) > 0.7; K.col.box(px, pz, side ? 0.45 : len / 2, side ? len / 2 : 0.45);
}
export function tireTable(K, x, z) { for (let i = 0; i < 2; i++) K.tire(x, i * 0.2, z, 0.36, 0.2); K.cyl(x, 0.4, z, 0.38, 0.38, 0.03, 20, '#8a6238', { mat: 'wood' }); K.cyl(x - 0.1, 0.43, z + 0.05, 0.035, 0.04, 0.09, 10, '#f3efe4', { mat: 'carpaint' }); K.box(x + 0.12, 0.43, z - 0.05, 0.22, 0.3, 0.015, '#dfe4e6', { yaw: 0.4 }); K.col.box(x, z, 0.38, 0.38); }
// משאבת דלק ישנה (פריט אספנות של זאב)
export function fuelPump(K, x, z, yaw = 0) {
  const { b, r, l, P } = kit(K, x, z, yaw);
  b(0, 0, 0, 0.62, 0.5, 0.12, '#30343a', 'metal'); b(0, 0.12, 0, 0.54, 0.42, 1.25, '#c8312b', 'carpaint'); b(0, 1.37, 0, 0.58, 0.44, 0.06, '#e9e3d6', 'carpaint'); b(0, 1.43, 0, 0.5, 0.36, 0.1, '#c8312b', 'carpaint');
  b(0, 0.82, -0.215, 0.42, 0.012, 0.36, '#f1ead6', 'carpaint'); for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) b(-0.12 + k * 0.08, 0.92 + i * 0.13, -0.225, 0.06, 0.012, 0.09, '#1b1d20', 'glass');
  b(0, 0.4, -0.215, 0.4, 0.012, 0.3, '#e9e3d6', 'carpaint'); l(0, 1.53, 0, [[0.05, 0], [0.13, 0.03], [0.17, 0.14], [0.13, 0.26], [0.001, 0.3]], 14, '#f3ead0', 'marble');
  b(0.3, 0.85, 0, 0.08, 0.1, 0.24, '#22262a', 'rubber'); r(0.33, 0.95, 0, 0.37, 1.15, -0.1, 0.035, '#c9ced2', 'chrome'); r(0.33, 0.85, 0.02, 0.4, 0.3, -0.04, 0.03, '#1b1d20', 'rubber'); r(0.4, 0.3, -0.04, 0.28, 0.2, 0.02, 0.03, '#1b1d20', 'rubber');
  const [px, pz] = P(0, 0); K.col.box(px, pz, 0.36, 0.3);
}
// מטאטא ודלי, ארגזי עץ, מיטת גלגלים למכונאי, מאוורר תעשייתי
export function broomBucket(K, x, z) { K.beam(x, 0.1, z, x + 0.05, 1.5, z + 0.22, 0.028, '#a5794a', { mat: 'wood' }); K.box(x, 0.02, z, 0.34, 0.07, 0.12, '#b3261e', { mat: 'fabric' }); K.lathe(x - 0.42, 0, z + 0.05, [[0.12, 0], [0.16, 0.28], [0.17, 0.28], [0.17, 0.3], [0.15, 0.3], [0.12, 0.06], [0.001, 0.06]], 14, '#8d959b', { mat: 'metal' }); }
export function crate(K, x, y, z, s = 0.5, yaw = 0) { const { b } = kit(K, x, z, yaw), c = '#a5794a'; b(0, y + 0.02, 0, s - 0.05, s - 0.05, s - 0.06, '#7a5230', 'wood'); for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { b(0, y + 0.01 + i * s / 4, q * (s / 2 - 0.01), s, 0.02, s / 4 - 0.02, c, 'wood'); b(q * (s / 2 - 0.01), y + 0.01 + i * s / 4, 0, 0.02, s, s / 4 - 0.02, c, 'wood'); } for (const p of [-1, 1]) for (const q of [-1, 1]) b(p * (s / 2 - 0.03), y, q * (s / 2 + 0.005), 0.05, 0.02, s, '#8a6238', 'wood'); }
export function creeper(K, x, z, yaw = 0) { const { b } = kit(K, x, z, yaw); b(0, 0.06, 0, 0.46, 1.0, 0.03, '#1f4f7a', 'leather'); b(0, 0.09, 0.38, 0.34, 0.2, 0.05, '#22262a', 'leather'); for (const s of [-1, 1]) for (const t of [-0.42, 0, 0.42]) b(s * 0.2, 0, t, 0.04, 0.05, 0.06, '#1b1d20', 'rubber'); }
export function drumFan(K, x, z, yaw = 0) { const { b, r } = kit(K, x, z, yaw); for (const s of [-1, 1]) r(s * 0.34, 0.03, 0.14, s * 0.3, 0.62, 0, 0.035, '#30343a', 'metal'); r(-0.34, 0.03, 0.14, 0.34, 0.03, 0.14, 0.035, '#30343a', 'metal'); r(-0.34, 0.03, -0.18, 0.34, 0.03, -0.18, 0.035, '#30343a', 'metal'); const n = 14; for (let i = 0; i < n; i++) { const a = i / n * 6.283, e = (i + 1) / n * 6.283; for (const t of [-0.09, 0.09]) r(Math.cos(a) * 0.34, 0.62 + Math.sin(a) * 0.34, t, Math.cos(e) * 0.34, 0.62 + Math.sin(e) * 0.34, t, 0.035, '#d9a91c', 'carpaint'); r(0, 0.62, -0.09, Math.cos(a) * 0.33, 0.62 + Math.sin(a) * 0.33, -0.09, 0.009, '#c9ced2', 'chrome'); } for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; r(Math.cos(a) * 0.06, 0.62 + Math.sin(a) * 0.06, 0, Math.cos(a) * 0.29, 0.62 + Math.sin(a) * 0.29, 0.03, 0.09, '#5c646b', 'metal'); } b(0, 0.55, 0.05, 0.14, 0.12, 0.14, '#30343a', 'metal'); }
// חלון ישן עם מסגרת וסורג, גבוה בקיר צד. side — ‎-1: הקיר ב-x קטן (האור נכנס ל-‎+x), ‏1: להפך
export function sideWindow(K, x, z, w, y0, y1, side) {
  const o = -side, X = x + o * 0.03;
  K.box(x + o * 0.015, y0, z, 0.02, w, y1 - y0, '#ffffff', { mat: 'sky', noAO: true });
  const F = '#4a5a50'; for (const e of [-1, 1]) K.box(X + o * 0.02, y0 - 0.06, z + e * (w / 2 + 0.03), 0.09, 0.08, y1 - y0 + 0.12, F, { mat: 'paint' });
  for (const y of [y0 - 0.06, y1]) K.box(X + o * 0.02, y, z, 0.1, w + 0.12, 0.07, F, { mat: 'paint' }); K.box(X + o * 0.06, y0 - 0.1, z, 0.2, w + 0.24, 0.05, '#c9c0aa', { mat: 'concrete' });
  const n = Math.round(w / 0.5), m = Math.round((y1 - y0) / 0.5); for (let i = 1; i < n; i++) K.box(X + o * 0.01, y0, z - w / 2 + (i * w) / n, 0.035, 0.03, y1 - y0, F, { mat: 'paint' }); for (let i = 1; i < m; i++) K.box(X + o * 0.01, y0 + (i * (y1 - y0)) / m, z, 0.035, w, 0.03, F, { mat: 'paint' });
  K.day(x, z + (o > 0 ? -w / 2 : w / 2), x, z + (o > 0 ? w / 2 : -w / 2), o, 0, { depth: 3.2, I: 0.28, sun: 0.75, sill: y0 * 0.55, len: (y1 - y0) * 0.95, skew: o > 0 ? 0.3 : -0.3 });
}
// מסבך פלדה: שתי קורות ואלכסונים
export function truss(K, x0, x1, y, z, c = '#4e555c') {
  K.box((x0 + x1) / 2, y, z, x1 - x0, 0.12, 0.1, c, { metal: true }); K.box((x0 + x1) / 2, y - 0.62, z, x1 - x0, 0.1, 0.08, c, { metal: true });
  const n = Math.round((x1 - x0) / 1.35), d = (x1 - x0) / n; for (let i = 0; i < n; i++) K.beam(x0 + i * d, i % 2 ? y : y - 0.58, z, x0 + (i + 1) * d, i % 2 ? y - 0.58 : y, z, 0.055, c, { metal: true });
}
// מנורת פח תלויה: אהיל בצורת פעמון, נורה, כבל
export function pendant(K, x, y, z, top, c = '#2f5d4a', I = 11, r = 9, s = 1) {
  K.beam(x, top, z, x, y + 0.3 * s, z, 0.018, '#1b1d20', { mat: 'rubber' });
  K.lathe(x, y, z, [[0.36 * s, 0], [0.34 * s, 0.05 * s], [0.2 * s, 0.16 * s], [0.08 * s, 0.22 * s], [0.06 * s, 0.32 * s], [0.001, 0.33 * s]], 14, c, { mat: 'carpaint', noAO: true });
  K.lathe(x, y, z, [[0.001, 0.12 * s], [0.18 * s, 0.13 * s], [0.34 * s, 0.045 * s]], 14, '#efe6cc', { mat: 'glow', noAO: true });
  K.lathe(x, y - 0.02 * s, z, [[0.001, 0], [0.05 * s, 0.03 * s], [0.055 * s, 0.09 * s], [0.03 * s, 0.14 * s]], 8, '#ffffff', { mat: 'glow', noAO: true });
  K.light(x, y, z, { w: 0.3 * s, d: 0.3 * s, I: 0.35 + I * 0.045, r });
}

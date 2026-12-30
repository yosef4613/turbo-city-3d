// החפצים של אירועי הרחוב (r8-life): אלונקה, ארנק, כבלים, מכסה מנוע פתוח, פח בוער ולהבות, סילון מים. באותו חומר ובאותו אטלס של
// אירועי העסקים (economy/live_props.js) — בלי תוכנית שיידר חדשה. כל חפץ — רשת אחת, רק בזמן האירוע.
import { builder, propMaterial, crateMesh, cratesMesh, CRATE } from '../economy/live_props.js';

export { crateMesh, cratesMesh, CRATE, propMaterial };
const named = (B, n, sh) => B.mesh('life-' + n, sh);

/** האלונקה: האורך לאורך z, המשטח בגובה BED */
export const BED = 0.62;
export function stretcherMesh() {
  const B = builder();
  B.box(0, BED - 0.10, 0, 0.56, 0.10, 1.92, 'white', 'white');
  B.box(0, BED, -0.72, 0.44, 0.07, 0.34, 'white');
  for (const s of [-1, 1]) { B.box(s * 0.30, BED - 0.09, 0, 0.035, 0.04, 2.46, 'dark'); for (const z of [-0.62, 0.62]) { B.box(s * 0.24, 0.09, z, 0.035, BED - 0.18, 0.035, 'metal'); B.tube(s * 0.24, 0, z, 0.05, 0.05, 0.09, 'dark', 6); } }
  B.box(0, 0.24, 0, 0.44, 0.03, 1.24, 'metal');
  return named(B, 'stretcher');
}
/** שמיכה אדומה על מי ששוכב */
export const blanketMesh = () => named(builder().box(0, 0, 0, 0.60, 0.20, 1.02, 'red'), 'blanket');
export const walletMesh = () => named(builder().box(0, 0, 0, 0.17, 0.035, 0.12, 'leather').box(0.02, 0.035, 0.01, 0.15, 0.012, 0.10, 'white'), 'wallet');
/** משולש אזהרה וקונוס מאחורי רכב תקוע */
export const conesMesh = (L) => { const B = builder(); for (const q of L) B.at(q.x, q.y, q.z, q.h || 0).box(0, 0, 0, 0.36, 0.04, 0.36, 'cone').tube(0, 0.04, 0, 0.14, 0.03, 0.5, 'cone'); return named(B, 'cones'); };
/** מכסה מנוע פתוח: לוח נטוי על מוט. w — רוחב, d — אורך; הציר (האחורי) בראשית, והמכסה פונה אל ‎-z */
export function hoodMesh(w, d, up = 0.95) {
  const B = builder(), c = Math.cos(up), s = Math.sin(up), W = w / 2;
  B.quad([-W, 0, 0], [W, 0, 0], [W, d * s, -d * c], [-W, d * s, -d * c], [0, c, s], 'metal');
  B.quad([W, -0.02, 0], [-W, -0.02, 0], [-W, d * s - 0.02, -d * c], [W, d * s - 0.02, -d * c], [0, -c, -s], 'dark');
  B.box(0, -0.06, -d * 0.52, w * 0.86, 0.05, d * 0.72, 'dark'); B.box(-0.16, -0.01, -d * 0.5, 0.34, 0.12, 0.3, 'metal'); B.box(0.36, -0.01, -d * 0.36, 0.26, 0.15, 0.2, 'red', 'dark');
  B.box(W * 0.8, 0, -d * c * 0.8, 0.02, d * s * 0.8, 0.02, 'metal');
  return named(B, 'hood');
}
/** כבלים לאורך נקודות (מסביב לרכב, לא דרכו), אדום ושחור זה ליד זה; כל קטע תלוי מעט */
export function cableMesh(pts, sag = 0.2) {
  const B = builder(); for (let i = 0; i + 1 < pts.length; i++) hang(B, pts[i], pts[i + 1], sag * Math.min(1, Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z) / 3));
  return named(B, 'cable');
}
function hang(B, a, b, sag) {
  const n = 9, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
  for (const [o, cell] of [[-0.07, 'red'], [0.07, 'dark']]) {
    let P = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = [a.x + dx * t + nx * o, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + dz * t + nz * o];
      if (P) { const w = 0.018; for (const s of [1, -1]) { B.quad([P[0] - nx * w, P[1], P[2] - nz * w], [P[0] + nx * w, P[1], P[2] + nz * w], [q[0] + nx * w, q[1], q[2] + nz * w], [q[0] - nx * w, q[1], q[2] - nz * w], [0, s, 0], cell); B.quad([P[0], P[1] - w, P[2]], [q[0], q[1] - w, q[2]], [q[0], q[1] + w, q[2]], [P[0], P[1] + w, P[2]], [nx * s, 0, nz * s], cell); } }
      P = q;
    }
  }
}
/** פח בוער: גוף הפח מפוחם. flamesMesh — הלהבות (שלושה לוחות מצטלבים), מוזזות ומשתנות בגודל בכל פריים */
export const binMesh = () => named(builder().tube(0, 0, 0, 0.27, 0.31, 0.82, 'dark', 12).tube(0, 0.70, 0, 0.32, 0.33, 0.08, 'metal', 12), 'bin');
export function flamesMesh() {
  const B = builder();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI, c = Math.cos(a) * 0.42, s = Math.sin(a) * 0.42, n = [Math.sin(a), 0, -Math.cos(a)]; for (const k of [1, -1]) B.quad([-c, 0, -s], [c, 0, s], [c, 1.05, s], [-c, 1.05, -s], [n[0] * k, 0, n[2] * k], 'flame', 1.9); }
  return named(B, 'flames');
}
/** עשן מעל האש: עננים מצוירים על לוחות מצטלבים, גדלים כלפי מעלה (הקוד מרים ומחזיר אותם) */
export function smokeMesh() {
  const B = builder();
  for (let k = 0; k < 4; k++) {
    const y = k * 0.42, r = 0.26 + k * 0.15, x = Math.sin(k * 2.1) * 0.16, z = Math.cos(k * 1.7) * 0.16;
    for (let i = 0; i < 3; i++) { const a = k * 0.8 + i * Math.PI / 3, c = Math.cos(a) * r, q = Math.sin(a) * r, n = [Math.sin(a), 0, -Math.cos(a)]; for (const e of [1, -1]) B.quad([x - c, y, z - q], [x + c, y, z + q], [x + c, y + 2 * r, z + q], [x - c, y + 2 * r, z - q], [n[0] * e, 0, n[2] * e], 'smoke', 0.10); }
  }
  return named(B, 'smoke');
}
/** סילון מים מ-(0,0,0) קדימה (‎-z) למרחק d, נוחת בגובה y1 */
export function sprayMesh(d, y1) {
  const B = builder(), n = 10; let P = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = [0, y1 * t + 0.55 * 4 * t * (1 - t), -d * t], w = 0.035 + 0.13 * t;
    if (P) for (const s of [1, -1]) { B.quad([-P[3], P[1], P[2]], [P[3], P[1], P[2]], [w, q[1], q[2]], [-w, q[1], q[2]], [0, s, 0], 'bucket', 0.12); B.quad([0, P[1] - P[3], P[2]], [0, q[1] - w, q[2]], [0, q[1] + w, q[2]], [0, P[1] + P[3], P[2]], [s, 0, 0], 'bucket', 0.12); }
    P = [...q, w];
  }
  return named(B, 'spray');
}
/** שקית קניות נייר */
export const bagMesh = () => named(builder().box(0, -0.19, 0, 0.30, 0.38, 0.19, 'top', 'white').box(-0.05, 0.19, 0, 0.09, 0.09, 0.08, 'bucket').box(0.08, 0.19, 0.02, 0.08, 0.06, 0.08, 'red'), 'bag');

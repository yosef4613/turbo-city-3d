// אזור התובלה (189): המעמיס ודלת המטען. צבעי קודקודים, לשכבה המשותפת (farcars), עם הבונה של הנמל (port/mesh.js · mk).
import { mk, C } from '../../../port/mesh.js';
import { PLANE_INFO } from '../layout.js';

/** המעמיס: החזית (‎-Z) אל המטוס, ראשית במרכז על הקרקע. שלדה, ארבעה זוגות גלגלים, מנוע, ועמדת מפעיל עם סולם */
export function loaderBody() {
  const b = mk();
  for (const s of [-1, 1]) {
    b.box(s * 1.55 - 0.2, s * 1.55 + 0.2, 0.42, 0.82, -5.3, 5.2, C.yellow, { ao: 0.7 });
    for (const z of [-4.3, -3.2, 3.3, 4.4]) b.wheel(s * 1.5, 0.42, z, 0.42, 0.42, 9);
    b.cyl(s * 1.52, 0.1, -5.05, 0.09, 0.5, 'y', C.grey, 6); b.box(s * 1.52 - 0.2, s * 1.52 + 0.2, 0, 0.1, -5.25, -4.85, C.dark); // רגלי ייצוב
    b.lamp('z+', 5.21, s * 1.45 - 0.2, s * 1.45 + 0.2, 0.52, 0.72, C.tail);
  }
  b.box(-1.5, 1.5, 0.45, 0.7, -5.3, -4.9, C.yellowD); b.box(-1.5, 1.5, 0.45, 0.7, 4.8, 5.2, C.yellowD); b.box(-1.3, 1.3, 0.3, 0.85, -1.2, 1.2, C.dark, { ao: 0.6 }); // קורות, מנוע
  b.hazard('z+', 5.2, -1.3, 1.3, 0.46, 0.7, 8); b.hazard('z-', -5.3, -1.3, 1.3, 0.46, 0.7, 8);
  // עמדת המפעיל: מרפסת בצד שמאל, ליד החזית
  b.box(-2.75, -1.95, 1.9, 2.0, -5.1, -3.5, C.steel); for (const [x, z] of [[-2.7, -5.05], [-2.0, -5.05], [-2.7, -3.55], [-2.0, -3.55]]) b.box(x - 0.04, x + 0.04, 0.5, 3.05, z - 0.04, z + 0.04, C.yellow, { skip: 'tb' });
  for (const y of [2.5, 3.02]) { b.beam([-2.7, y, -5.05], [-2.7, y, -3.55], 0.05, 0.05, C.yellow); b.beam([-2.7, y, -5.05], [-2.0, y, -5.05], 0.05, 0.05, C.yellow); }
  b.box(-2.68, -2.3, 2.0, 2.95, -5.0, -4.75, C.white); b.plate('z+', -4.745, -2.64, -2.34, 2.5, 2.88, '#38d1a0'); b.ladder(-2.76, -4.1, -3.6, 0.4, 1.95, 0.32, C.steel, -1);
  b.cyl(-2.35, 3.05, -5.0, 0.1, 0.2, 'y', C.amber, 6);
  return b.build('air-loader');
}
/** המשטח של המעמיס: הראש ב-y=0. גלילים, מעצורים ושפה צהובה */
export function loaderDeck() {
  const b = mk(); b.flat = true;
  b.box(-1.75, 1.75, -0.34, -0.06, -5.45, 5.45, C.yellow); b.box(-1.5, 1.5, -0.06, -0.03, -5.4, 5.4, C.deck);
  for (let z = -5.2; z <= 5.21; z += 0.4) b.box(-1.45, 1.45, -0.05, 0, z - 0.07, z + 0.07, z * 10 % 8 ? C.grey : C.off, { skip: 'blr' });
  for (const s of [-1, 1]) { b.box(s * 1.66 - 0.08, s * 1.66 + 0.08, -0.06, 0.14, -5.45, 5.45, C.yellowD); b.hazard(s > 0 ? 'z+' : 'z-', s * 5.45, -1.7, 1.7, -0.33, -0.08, 9); }
  return b.build('air-deck');
}
/** המספריים, בגובה 1 מ' (נמתחים ב-scale.y): שני זוגות זרועות צולבות */
export function scissor() {
  const b = mk(); b.flat = true;
  for (const s of [-1, 1]) for (const z of [-2.5, 2.5]) { b.beam([s * 1.25, 0, z - 2.1], [s * 1.25, 1, z + 2.1], 0.14, 0.16, C.steel); b.beam([s * 1.08, 0, z + 2.1], [s * 1.08, 1, z - 2.1], 0.14, 0.16, C.grey); }
  return b.build('air-scissor');
}
// דלת המטען בצד שמאל של הגוף (מוטה כמו העקומה של הגוף). הציר למעלה; ראשית: ציר הגוף, גובה הקרקע, מרכז הדלת. החוצה: ‎-X
const I = PLANE_INFO['AC-CG-01'], RX = I.fw / 2, RY = I.fh / 2, CY = I.zb + RY, A0 = Math.asin((0.42 * I.fh - RY - 0.02) / RY), A1 = Math.asin(Math.min(0.95, (0.42 * I.fh - RY + 3.0) / RY)), HW = 1.75, N = 7;
const arc = (k, off, out = []) => { const a = A0 + (A1 - A0) * k / N; out[0] = -(RX + off) * Math.cos(a); out[1] = CY + (RY + off) * Math.sin(a); return out; };
/** הציר של הדלת (x, y), והזווית הפתוחה */
export const HINGE = arc(N, 0.05), DOOR_OPEN = 2.5;
/** הפתח: חלל כהה, רצפה ומסגרת */
export function cargoHole() {
  const b = mk(); b.flat = true;
  for (let k = 0; k < N; k++) { const p = arc(k, 0.035), q = arc(k + 1, 0.035); b.quad([p[0], p[1], -HW], [p[0], p[1], HW], [q[0], q[1], HW], [q[0], q[1], -HW], k < 1 ? '#2b2f33' : k > N - 2 ? '#3d3a30' : '#0d1013'); for (const s of [-1, 1]) { const a = s * HW, c = s * (HW + 0.09); if (s > 0) b.quad([p[0], p[1], a], [p[0], p[1], c], [q[0], q[1], c], [q[0], q[1], a], C.yellowD); else b.quad([p[0], p[1], c], [p[0], p[1], a], [q[0], q[1], a], [q[0], q[1], c], C.yellowD); } }
  return b.build('cargo-hole');
}
/** הכנף של הדלת, ביחס לציר: סגורה — יושבת בדיוק על הפתח; z — ציר הסיבוב */
export function cargoDoor() {
  const b = mk(); b.flat = true; const P = (k, off) => { const q = arc(k, off); return [q[0] - HINGE[0], q[1] - HINGE[1]]; };
  for (let k = 0; k < N; k++) {
    const o0 = P(k, 0.07), o1 = P(k + 1, 0.07), i0 = P(k, -0.1), i1 = P(k + 1, -0.1);
    b.quad([o0[0], o0[1], -HW], [o0[0], o0[1], HW], [o1[0], o1[1], HW], [o1[0], o1[1], -HW], C.white);
    b.quad([i0[0], i0[1], HW], [i0[0], i0[1], -HW], [i1[0], i1[1], -HW], [i1[0], i1[1], HW], k % 2 ? '#9aa27a' : '#8a926c');
    for (const s of [-1, 1]) { const z = s * HW; if (s > 0) b.quad([o0[0], o0[1], z], [i0[0], i0[1], z], [i1[0], i1[1], z], [o1[0], o1[1], z], C.off); else b.quad([i0[0], i0[1], z], [o0[0], o0[1], z], [o1[0], o1[1], z], [i1[0], i1[1], z], C.off); }
  }
  const a = P(0, 0.07), c = P(0, -0.1); b.quad([c[0], c[1], -HW], [c[0], c[1], HW], [a[0], a[1], HW], [a[0], a[1], -HW], C.red);
  return b.build('cargo-door');
}

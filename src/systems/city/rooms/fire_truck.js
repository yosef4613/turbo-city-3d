// תחנת הכיבוי — הרכבים: כבאית סולם, כבאית מים וטנדר הצלה, מצוירים בגאומטריה של הערכה (RoomGeo), והמדבקות שלהם (קנבס אחד קטן לכולם).
// המרחב המקומי: החזית אל ‎-z, y מהרצפה, x לרוחב. כל רכב הוא "חפץ נייד" (K.prop) — כך כבאית יכולה באמת לצאת מהשער.
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { expMat, FONT } from './kit_signs.js';

const RED = m('flat', '#c4231c', { gloss: 0.75 }), RED2 = m('flat', '#9d1a15', { gloss: 0.5 }), WHITE = m('flat', '#f3f2ec', { gloss: 0.6 }), DARK = m('flat', '#1b1f24', { gloss: 0.2 }), BLACK = m('flat', '#0b0d0f'), TIRE = m('flat', '#22252a'), CHROME = m('metal', '#eef1f3', { gloss: 1 }), ALU = m('metal', '#c3cad0', { gloss: 0.6 }), ROLL = m('roller', '#dfe3e6', { gloss: 0.45 }), GLASS = m('flat', '#22343f', { gloss: 1 }), GLASS2 = m('flat', '#6d8fa0', { gloss: 1 }), YEL = m('flat', '#e8ee3c', { glow: 0.35 }), REFL = m('flat', '#f4f6f4', { glow: 0.3 }), LAMP = m('flat', '#fff6dc', { glow: 0.75 }), AMBER = m('flat', '#ff9a2a', { glow: 0.45 }), TAIL = m('flat', '#e0261c', { glow: 0.5 }), HOSE = m('fabric', '#d8c79a'), HOSER = m('fabric', '#b5382c'), YB = m('flat', '#e3b21f', { gloss: 0.3 }), HAZ = m('hazard', '#ffffff', { scale: 0.7 });

/** מרובע חופשי: הסדר והנורמל נקבעים לפי הכיוון החוצה (out) */
export function face(g, a, b, c, d, out, mt, ao = 1, tint = 1) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (Math.hypot(...n) < 1e-7) n = [w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]];
  const L = Math.hypot(...n) || 1; n = n.map((q) => q / L); let P = [a, b, c, d], A = Array.isArray(ao) ? ao : [ao, ao, ao, ao]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) { P = [a, d, c, b]; A = [A[0], A[3], A[2], A[1]]; n = n.map((q) => -q); }
  const ax = Math.abs(n[0]) > 0.7 ? [2, 1] : Math.abs(n[1]) > 0.7 ? [0, 2] : [0, 1]; g.quad(P[0], P[1], P[2], P[3], n, mt, P.map((q) => [q[ax[0]], q[ax[1]]]), A, tint);
}
/** גוף סיבוב סביב ציר x (גלגלים, גלילי צינור): prof = [[x, r, חומר של המקטע שאחריו]…] משמאל לימין */
export function latheX(g, cx, cy, cz, prof, seg = 16) {
  for (let i = 0; i < prof.length - 1; i++) {
    const [x0, r0, mt] = prof[i], [x1, r1] = prof[i + 1], L = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / L, nr = (x1 - x0) / L, ring = [];
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), ao = 0.78 + 0.22 * (c * 0.5 + 0.5); ring.push([g.v(cx + x0, cy + c * r0, cz + s * r0, nx, nr * c, nr * s, a * r0, x0, mt, ao, 1), g.v(cx + x1, cy + c * r1, cz + s * r1, nx, nr * c, nr * s, a * r1, x1, mt, ao, 1)]); }
    for (let k = 0; k < seg; k++) { const [a, b] = ring[k], [c, d] = ring[k + 1]; g.tri(a, c, d); g.tri(a, d, b); }
  }
}
/** טבעת (צינור מגולגל, מסגרת עגולה): axis 'x' | 'y' | 'z' */
export function ring(g, x, y, z, R, r, mt, axis = 'x', seg = 16, sides = 5) {
  const p = (a, b) => { const c = Math.cos(a), s = Math.sin(a), q = R + Math.cos(b) * r, h = Math.sin(b) * r; return axis === 'x' ? [x + h, y + c * q, z + s * q] : axis === 'y' ? [x + c * q, y + h, z + s * q] : [x + c * q, y + s * q, z + h]; };
  const c0 = (a) => p(a, 0).map((v, i) => v - [x, y, z][i]).map((v) => v / (R + r) * R);
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = (i / seg) * 6.28319, a2 = ((i + 1) / seg) * 6.28319, b = (j / sides) * 6.28319, b2 = ((j + 1) / sides) * 6.28319, A = p(a, b), B = p(a2, b), C = p(a2, b2), D = p(a, b2), o = c0((a + a2) / 2), mid = [(A[0] + C[0]) / 2 - x - o[0], (A[1] + C[1]) / 2 - y - o[1], (A[2] + C[2]) / 2 - z - o[2]]; face(g, A, B, C, D, mid, mt); }
}
function wheel(g, x, z, r, w, dual) {
  const s = Math.sign(x), h = w / 2, tw = dual ? w * 1.9 : w, cx = x - s * (tw - w) / 2, o = s * tw / 2, seg = 18;
  latheX(g, cx, r, z, [[-tw / 2, r * 0.5, TIRE], [-tw / 2, r * 0.94, TIRE], [-tw / 2 + 0.04, r, TIRE], [tw / 2 - 0.04, r, TIRE], [tw / 2, r * 0.94, TIRE], [tw / 2, r * 0.5, TIRE]], seg);
  // חישוק: מתכת, טבור אדום וברגים
  const rim = s > 0 ? [[o - 0.02, r * 0.62, CHROME], [o + 0.012, r * 0.56, ALU], [o - 0.05, r * 0.4, ALU], [o - 0.02, r * 0.2, RED], [o + 0.03, r * 0.17, RED], [o + 0.03, 0.001, RED]] : [[o - 0.03, 0.001, RED], [o - 0.03, r * 0.17, RED], [o + 0.02, r * 0.2, ALU], [o + 0.05, r * 0.4, ALU], [o - 0.012, r * 0.56, CHROME], [o + 0.02, r * 0.62, CHROME]];
  latheX(g, cx, r, z, rim, seg); for (let k = 0; k < 8; k++) { const a = k * 0.7854; g.box(cx + o - s * 0.015, r + Math.cos(a) * r * 0.3 - 0.015, z + Math.sin(a) * r * 0.3, 0.05, 0.03, 0.03, CHROME); } void h;
}
/** בית גלגל: ממלא את הפינות סביב הקשת, עד גובה top */
function arch(g, x, z, r, top, mt, half) {
  const s = Math.sign(x), cy = 0.5, n = 10; g.box(x - s * 0.42, 0.42, z, 0.8, top - 0.42, half * 2, BLACK, { noTop: true });
  const Y = (q) => cy + Math.sqrt(Math.max(0, r * r - q * q));
  for (let k = 0; k < n; k++) { const a = -half + (2 * half * k) / n, b = -half + (2 * half * (k + 1)) / n, ya = Math.abs(a) >= r ? 0.42 : Y(a), yb = Math.abs(b) >= r ? 0.42 : Y(b); face(g, [x, ya, z + a], [x, yb, z + b], [x, top, z + b], [x, top, z + a], [s, 0, 0], mt); face(g, [x + s * 0.025, ya, z + a], [x + s * 0.025, yb, z + b], [x + s * 0.025, yb + 0.06, z + b], [x + s * 0.025, ya + 0.06, z + a], [s, 0, 0], DARK); face(g, [x + s * 0.025, ya, z + a], [x + s * 0.025, yb, z + b], [x - s * 0.3, yb, z + b], [x - s * 0.3, ya, z + a], [0, -1, 0], DARK); }
}
const lightDisc = (g, x, y, z, r, mt) => { const seg = 12; for (let k = 0; k < seg; k++) { const a = (k / seg) * 6.2832, b = ((k + 1) / seg) * 6.2832; face(g, [x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], [x, y, z], [0, 0, -1], mt); } };

// תא נהג וצוות של כבאית: ‎z מ-‎-4.2 עד ‎-1.35
function cab(g) {
  const X = 1.23, zf = -4.2, zb = -1.35;
  for (const s of [-1, 1]) arch(g, s * X, -2.8, 0.62, 1.3, RED, 0.68);
  g.box(0, 0.42, (zf - 3.48) / 2, X * 2, 0.88, -3.48 - zf, RED, { noTop: true }); g.box(0, 0.42, (-2.12 + zb) / 2, X * 2, 0.88, zb + 2.12, RED, { noTop: true }); g.box(0, 1.3, (zf + zb) / 2, X * 2, 0.34, zb - zf, RED, { noTop: true, ao: 1 });
  // גוף החלונות והשמשה הנטויה
  g.box(0, 1.64, (-3.86 + zb) / 2, X * 2 - 0.06, 0.82, zb + 3.86, RED, { noTop: true, ao: 1 });
  const y0 = 1.64, y1 = 2.46, a = zf + 0.01, b = -3.88, w0 = X - 0.03, w1 = X - 0.05;
  face(g, [-w0, y0, a], [w0, y0, a], [w1, y1, b], [-w1, y1, b], [0, 0.3, -1], RED); face(g, [-w0 + 0.11, y0 + 0.05, a + 0.005], [w0 - 0.11, y0 + 0.05, a + 0.005], [w1 - 0.11, y1 - 0.07, b + 0.012], [-w1 + 0.11, y1 - 0.07, b + 0.012], [0, 0.3, -1], GLASS);
  // השתקפות שמיים אלכסונית על השמשה
  const wp = (u, v, e) => [u, y0 + 0.05 + v * (y1 - y0 - 0.12), a + (b - a) * (0.06 + v * 0.85) - e]; face(g, wp(-1.0, 0.02, 0.02), wp(-0.62, 0.02, 0.02), wp(-0.1, 0.98, 0.02), wp(-0.55, 0.98, 0.02), [0, 0.3, -1], GLASS2); face(g, wp(0.25, 0.02, 0.02), wp(0.36, 0.02, 0.02), wp(0.82, 0.98, 0.02), wp(0.7, 0.98, 0.02), [0, 0.3, -1], GLASS2);
  g.rod(wp(0, 0, 0.02), wp(0, 1, 0.02), 0.025, DARK, 4); for (const s of [-1, 1]) g.rod(wp(s * 0.55, 0, 0.04), wp(s * 0.12, 0.5, 0.04), 0.012, BLACK, 4);
  for (const s of [-1, 1]) {
    face(g, [s * w0, y0, a], [s * w0, y0, -3.86], [s * w0, y1, -3.86], [s * w1, y1, b], [s, 0, 0], RED);
    const x = s * (X - 0.02); for (const [p, q] of [[-3.8, -2.98], [-2.55, -1.55]]) { face(g, [x, 1.7, p], [x, 1.7, q], [x, 2.38, q], [x, 2.38, p === -3.8 ? -3.68 : p], [s, 0, 0], GLASS, [0.7, 0.7, 1, 1]); face(g, [x + s * 0.004, 1.72, q - 0.5], [x + s * 0.004, 1.72, q - 0.32], [x + s * 0.004, 2.36, q - 0.08], [x + s * 0.004, 2.36, q - 0.26], [s, 0, 0], GLASS2); }
    for (const z of [-3.86, -2.9, -2.62, -1.46]) g.box(s * (X + 0.004), z < -2 && z > -3.5 ? 1.32 : 0.62, z, 0.012, z < -2 && z > -3.5 ? 1.1 : 1.8, 0.016, RED2, { noTop: true }); // קווי הדלתות
    for (const z of [-3.12, -1.72]) g.box(s * (X + 0.03), 1.48, z, 0.05, 0.05, 0.2, CHROME, { bottom: true });
    for (const z of [-1.72]) { g.box(s * (X - 0.02), 0.3, z, 0.22, 0.05, 0.6, ALU, { bottom: true }); }
    g.box(s * (X - 0.02), 0.3, -3.75, 0.22, 0.05, 0.42, ALU, { bottom: true });
    g.rod([s * X, 2.3, -3.95], [s * 1.46, 2.3, -4.12], 0.02, DARK, 4); g.rod([s * X, 1.75, -3.98], [s * 1.46, 1.75, -4.12], 0.02, DARK, 4); g.box(s * 1.47, 1.74, -4.13, 0.17, 0.54, 0.08, DARK, { bev: 0.02, bottom: true, back: GLASS2 });
    g.box(s * (X + 0.006), 1.13, (zf + -3.5) / 2, 0.008, 0.1, 0.66, YEL); g.box(s * (X + 0.006), 1.36, -2.78, 0.008, 0.1, 2.74, YEL);
    g.rod([s * (X + 0.05), 1.75, -1.42], [s * (X + 0.05), 2.35, -1.42], 0.018, CHROME, 5);
  }
  g.box(0, 2.46, (-3.98 + zb) / 2, X * 2 - 0.02, 0.17, zb + 3.98, WHITE, { bev: 0.07, ao: 1 }); g.box(0, 2.44, -4.03, X * 2 - 0.2, 0.08, 0.16, DARK, { bottom: true });
  // חזית: גריל, פנסים, פגוש עם פסי אזהרה, כננת
  g.box(0, 0.86, zf - 0.02, 1.35, 0.66, 0.05, DARK); for (let i = 0; i < 6; i++) g.box(0, 0.91 + i * 0.1, zf - 0.055, 1.3, 0.035, 0.04, CHROME, { bottom: true }); g.box(0, 0.84, zf - 0.03, 1.42, 0.03, 0.07, CHROME); g.box(0, 1.52, zf - 0.03, 1.42, 0.03, 0.07, CHROME);
  for (const s of [-1, 1]) { g.box(s * 0.95, 0.86, zf - 0.025, 0.46, 0.5, 0.06, CHROME, { bev: 0.02 }); lightDisc(g, s * 0.95, 1.2, zf - 0.06, 0.13, LAMP); lightDisc(g, s * 0.95, 0.99, zf - 0.06, 0.09, AMBER); lightDisc(g, s * 0.75, 0.6, zf - 0.262, 0.08, LAMP); }
  g.box(0, 0.4, zf - 0.13, X * 2 + 0.04, 0.38, 0.26, WHITE, { bev: 0.03, front: HAZ, bottom: true }); g.box(0, 0.78, zf - 0.13, 0.7, 0.05, 0.22, ALU); g.box(0, 0.44, zf - 0.28, 0.42, 0.2, 0.05, DARK); g.rod([-0.1, 0.54, zf - 0.31], [0.1, 0.54, zf - 0.31], 0.035, CHROME, 6);
  // סרגל האורות על הגג: בסיס, ועדשות שמהבהבות באזעקה (kind 2)
  g.box(0, 2.63, -3.55, 1.95, 0.05, 0.34, DARK); g.box(0, 2.68, -3.55, 0.34, 0.15, 0.3, WHITE, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(s * 0.36, 2.68, -3.55, 0.36, 0.16, 0.3, m('flat', '#d8281e', { glow: 1, kind: 2, gloss: 0.8 }), { bev: 0.03 }); g.box(s * 0.74, 2.68, -3.55, 0.38, 0.16, 0.3, m('flat', '#2f6fe0', { glow: 1, kind: 2, gloss: 0.8 }), { bev: 0.03 }); }
  for (const s of [-1, 1]) latheX(g, s * 0.62, 2.74, -2.7, [[-0.05, 0.03, CHROME], [0.05, 0.03, CHROME]], 6); g.rod([0.8, 2.72, -3.15], [0.8, 2.72, -2.5], 0.035, CHROME, 6); g.rod([0.95, 2.72, -3.15], [0.95, 2.72, -2.6], 0.03, CHROME, 6);
}
// תאי הציוד: גוף חלול; כל תא נסגר בתריס גלילה. open — [צד, מספר תא] שמשאירים פתוח (התריס שלו הוא חפץ נפרד)
const BAYS = [[-1.14, 0.14, 1.16], [0.24, 1.52, 1.16], [1.62, 3.04, 1.4], [3.14, 4.1, 1.16]];
export const SHUTTER = { w: 1.28, h: 1.26, z: 0.88, y: 1.16, x: 1.2 };
function body(g, o) {
  const X = 1.23, z0 = -1.22, z1 = 4.2, yT = 2.42;
  g.box(0, 0.42, (z0 - 1.35) / 2 - 0.02, 2.2, 1.95, 0.2, DARK, { noTop: true });
  g.box(0, 0.5, (z0 + z1) / 2, 1.0, yT - 0.5, z1 - z0 - 0.06, m('metal', '#9aa3aa')); g.box(0, yT, (z0 + z1) / 2, X * 2, 0.24, z1 - z0, RED, { bev: 0.03, bottom: true, top: ALU });
  for (const s of [-1, 1]) {
    arch(g, s * X, 2.33, 0.62, 1.4, RED, 0.7); g.box(s * 0.86, 0.42, (z0 + 1.63) / 2, 0.74, 0.66, 1.63 - z0, RED, { bottom: true }); g.box(s * 0.86, 0.42, (3.03 + z1) / 2, 0.74, 0.66, z1 - 3.03, RED, { bottom: true });
    for (const z of [-1.18, 0.19, 1.57, 3.09, 4.15]) g.box(s * 0.86, 1.08, z, 0.74, yT - 1.08, 0.09, RED, { noTop: true, ao: 1 });
    g.box(s * 0.86, 1.08, (z0 + 1.63) / 2, 0.74, 0.08, 1.63 - z0, RED, { top: ALU, ao: 1 }); g.box(s * 0.86, 1.08, (3.03 + z1) / 2, 0.74, 0.08, z1 - 3.03, RED, { top: ALU, ao: 1 });
    g.box(s * (X + 0.006), 1.0, (z0 + 1.6) / 2, 0.01, 0.1, 1.6 - z0, YEL); g.box(s * (X + 0.006), 1.0, (3.06 + z1) / 2, 0.01, 0.1, z1 - 3.06, YEL); g.box(s * (X + 0.006), 0.86, (z0 + 1.6) / 2, 0.01, 0.05, 1.6 - z0, REFL); g.box(s * (X + 0.006), 2.45, (z0 + z1) / 2, 0.01, 0.03, z1 - z0, REFL);
    for (const z of [-0.5, 0.88]) { g.box(s * (X + 0.004), 0.5, z, 0.012, 0.3, 1.1, RED2, { bev: 0.004 }); g.box(s * (X + 0.02), 0.64, z, 0.03, 0.03, 0.14, CHROME); }
    BAYS.forEach(([a, b, y], i) => {
      const w = b - a, c = (a + b) / 2, open = o.open && o.open[0] === s && o.open[1] === i;
      if (!open) { const x = s * (X - 0.035); face(g, [x, y, a], [x, y, b], [x, yT, b], [x, yT, a], [s, 0, 0], ROLL, [0.86, 0.86, 1, 1]); g.box(s * (X - 0.01), y + 0.03, c, 0.03, 0.05, w * 0.7, CHROME, { bottom: true }); }
      else { // תא פתוח: מדף, צינורות מגולגלים, זרנוקים וכלים
        const x = s * 0.9; g.box(x, 1.72, c, 0.62, 0.03, w, ALU, { bottom: true }); g.box(x, yT - 0.05, c, 0.5, 0.02, w * 0.8, m('flat', '#fff6dc', { glow: 0.9 }), { bottom: true });
        for (let k = 0; k < 3; k++) for (const R of [0.19, 0.14, 0.09]) ring(g, x + s * 0.05, 1.38, a + 0.26 + k * 0.4, R, 0.026, k === 1 ? HOSER : HOSE, 'x', 12, 4);
        for (let k = 0; k < 3; k++) { g.cyl(x, 1.75, a + 0.2 + k * 0.24, 0.085, 0.085, 0.4, k === 1 ? RED : YB, 10); g.ball(x, 2.15, a + 0.2 + k * 0.24, 0.085, 0.05, 0.085, k === 1 ? RED : YB, 10, 4); g.cyl(x, 2.18, a + 0.2 + k * 0.24, 0.025, 0.025, 0.07, CHROME, 6); }
        g.box(x, 1.75, b - 0.26, 0.36, 0.22, 0.34, m('flat', '#e8641c'), { bev: 0.03 }); g.box(x, 1.97, b - 0.26, 0.05, 0.05, 0.24, DARK); g.box(x, 2.04, b - 0.26, 0.05, 0.03, 0.3, DARK, { bottom: true });
      }
    });
  }
  // מאחור: תריס, פסי אזהרה, פנסים, מדרגה ומאחז
  g.box(0, 0.42, z1 - 0.03, X * 2 - 0.02, 0.7, 0.08, WHITE, { back: HAZ }); for (const s of [-1, 1]) { g.box(s * 0.98, 1.12, z1 - 0.02, 0.48, 1.32, 0.08, WHITE, { back: HAZ }); for (const [y, mt] of [[0.62, TAIL], [0.82, AMBER], [2.2, TAIL]]) g.box(s * 1.08, y, z1 + 0.03, 0.2, 0.15, 0.05, mt, { bev: 0.01 }); g.rod([s * 0.68, 1.2, z1 + 0.08], [s * 0.68, 2.6, z1 + 0.08], 0.018, CHROME, 5); }
  face(g, [-0.72, 1.12, z1 + 0.012], [0.72, 1.12, z1 + 0.012], [0.72, 2.42, z1 + 0.012], [-0.72, 2.42, z1 + 0.012], [0, 0, 1], ROLL); g.box(0, 1.15, z1 + 0.03, 0.9, 0.05, 0.03, CHROME); g.box(0, 0.36, z1 + 0.16, 2.3, 0.06, 0.36, ALU, { bottom: true });
  // מעקה הגג
  for (const s of [-1, 1]) { g.rod([s * 1.16, 2.86, z0 + 0.1], [s * 1.16, 2.86, z1 - 0.1], 0.018, CHROME, 5); for (let k = 0; k <= 5; k++) { const z = z0 + 0.1 + ((z1 - z0 - 0.2) * k) / 5; g.rod([s * 1.16, 2.64, z], [s * 1.16, 2.86, z], 0.014, CHROME, 4); } }
}
function ladderSet(g) {
  // צריח וסולם על הגג: שני קטעים מסורגים וסל בקצה
  g.cyl(0, 2.66, 3.0, 0.72, 0.68, 0.2, DARK, 18); g.cyl(0, 2.86, 3.0, 0.5, 0.46, 0.1, RED, 16); for (const s of [-1, 1]) g.box(s * 0.5, 2.9, 3.05, 0.1, 0.4, 0.7, RED, { bev: 0.02 }); g.box(0.82, 2.9, 3.1, 0.34, 0.36, 0.4, DARK, { bev: 0.03 }); g.rod([0, 2.95, 2.7], [0, 3.05, 1.3], 0.06, CHROME, 8);
  const sec = (hw, y, za, zb, h) => { const mt = m('metal', '#e9edef', { gloss: 0.6 }); for (const s of [-1, 1]) { g.box(s * hw, y, (za + zb) / 2, 0.055, 0.06, zb - za, mt, { bottom: true }); g.box(s * hw, y + h, (za + zb) / 2, 0.045, 0.045, zb - za, mt, { bottom: true }); const n = Math.round((zb - za) / 0.62); for (let k = 0; k < n; k++) { const z = za + ((zb - za) * k) / n, d = (zb - za) / n; g.rod([s * hw, y + 0.05, z], [s * hw, y + h, z + d / 2], 0.014, mt, 3); g.rod([s * hw, y + h, z + d / 2], [s * hw, y + 0.05, z + d], 0.014, mt, 3); } } const r = Math.round((zb - za) / 0.34); for (let k = 0; k <= r; k++) g.box(0, y + 0.01, za + ((zb - za) * k) / r, hw * 2, 0.035, 0.035, k % 4 ? mt : YB, { bottom: true }); };
  sec(0.44, 3.02, -4.2, 3.5, 0.3); sec(0.34, 3.1, -4.9, 2.4, 0.26);
  const zb = -4.95; g.box(0, 2.86, zb, 1.05, 0.06, 0.62, ALU, { bottom: true }); for (const s of [-1, 1]) for (const q of [-1, 1]) g.rod([s * 0.5, 2.9, zb + q * 0.29], [s * 0.5, 3.62, zb + q * 0.29], 0.018, CHROME, 5); for (const y of [3.25, 3.62]) { for (const q of [-1, 1]) g.rod([-0.5, y, zb + q * 0.29], [0.5, y, zb + q * 0.29], 0.018, CHROME, 5); for (const s of [-1, 1]) g.rod([s * 0.5, y, zb - 0.29], [s * 0.5, y, zb + 0.29], 0.018, CHROME, 5); } g.box(0, 2.92, zb - 0.3, 1.0, 0.3, 0.03, RED, { bottom: true, front: HAZ });
}
function pumpSet(g) {
  // תותח מים, גלגלות צינור, סולם צד, ארגזים וצינורות שאיבה
  g.cyl(0, 2.66, -0.7, 0.2, 0.16, 0.22, RED, 12); g.ball(0, 2.98, -0.7, 0.14, 0.14, 0.14, CHROME, 10, 6); g.rod([0, 2.98, -0.7], [0, 3.22, -1.55], 0.055, CHROME, 8); g.rod([0, 3.2, -1.5], [0, 3.27, -1.75], 0.075, DARK, 8); ring(g, 0, 2.98, -0.45, 0.14, 0.015, RED, 'z', 12, 4);
  for (const z of [0.9, 1.75]) { latheX(g, 0, 3.0, z, [[-0.5, 0.001, RED], [-0.5, 0.34, RED], [-0.46, 0.34, RED], [-0.46, 0.27, HOSER], [0.46, 0.27, RED], [0.46, 0.34, RED], [0.5, 0.34, RED], [0.5, 0.001, RED]], 16); for (let k = 0; k < 7; k++) latheX(g, -0.4 + k * 0.133, 3.0, z, [[-0.05, 0.27, HOSER], [0, 0.295, HOSER], [0.05, 0.27, HOSER]], 14); for (const s of [-1, 1]) g.box(s * 0.56, 2.66, z, 0.06, 0.36, 0.1, DARK); }
  g.box(-0.55, 2.66, 3.2, 0.9, 0.34, 1.5, ALU, { bev: 0.03 }); g.box(0.6, 2.66, 3.2, 0.8, 0.26, 1.5, RED2, { bev: 0.03 });
  for (const y of [2.72, 3.05]) g.rod([0.98, y, -1.0], [0.98, y, 3.9], 0.024, ALU, 5); for (let k = 0; k <= 13; k++) g.rod([0.98, 2.72, -0.9 + k * 0.36], [0.98, 3.05, -0.9 + k * 0.36], 0.014, ALU, 4);
  g.rod([-0.98, 2.76, -1.0], [-0.98, 2.76, 2.2], 0.07, DARK, 8); g.rod([-0.82, 2.76, -1.0], [-0.82, 2.76, 2.2], 0.07, DARK, 8);
}
/** כבאית: kind 'ladder' | 'pump'; open: [צד, תא] */
export function truck(g, o = {}) {
  g.box(0, 0.46, 0, 1.2, 0.3, 8.1, DARK, { bottom: true });
  for (const s of [-1, 1]) { wheel(g, s * 1.06, -2.8, 0.5, 0.32); wheel(g, s * 1.06, 2.33, 0.5, 0.3, true); }
  cab(g); body(g, o); if (o.kind === 'ladder') ladderSet(g); else pumpSet(g);
}
/** תריס הגלילה של התא הפתוח (חפץ נייד; הראשית בתחתית התריס) */
export function shutter(g) { const h = SHUTTER.h; for (const s of [-1, 1]) face(g, [0, 0, -0.64], [0, 0, 0.64], [0, h, 0.64], [0, h, -0.64], [s, 0, 0], ROLL); g.box(0, 0.03, 0, 0.05, 0.05, 0.9, CHROME, { bottom: true }); }
/** אורות דולקים (שני מופעים שמתחלפים): 0 — אדום וימין, 1 — כחול ושמאל; כולל פנסי הדרך */
export function flash(g, k) {
  const R = m('flat', '#ff4a38', { glow: 1 }), B = m('flat', '#5a9dff', { glow: 1 }), W = m('flat', '#fffbe8', { glow: 1 });
  for (const s of [-1, 1]) g.box(s * (k ? 0.74 : 0.36), 2.67, -3.55, 0.41, 0.19, 0.33, k ? B : R, { bev: 0.03 });
  const s = k ? 1 : -1; lightDisc(g, s * 0.95, 1.2, -4.27, 0.15, W); lightDisc(g, s * 0.75, 0.6, -4.47, 0.1, W); g.box(s * 1.08, 2.18, 4.25, 0.22, 0.18, 0.04, k ? B : R); g.box(s * 1.24, 2.46, 0.4, 0.05, 0.12, 0.3, k ? B : R); g.box(s * 1.24, 2.46, 3.6, 0.05, 0.12, 0.3, k ? R : B);
}
/** טנדר הצלה 4×4 עם ארגז פתוח */
export function pickup(g) {
  const X = 0.96, zf = -2.5, zb = 2.5, r = 0.4; g.box(0, 0.38, 0, 1.5, 0.2, 4.7, DARK, { bottom: true });
  for (const z of [-1.55, 1.5]) for (const s of [-1, 1]) { wheel(g, s * 0.82, z, r, 0.27); const x = s * X, n = 8, h = 0.52, rr = 0.48; g.box(s * 0.62, 0.38, z, 0.6, 0.5, h * 2, BLACK); const Y = (q) => 0.42 + Math.sqrt(Math.max(0, rr * rr - q * q)); for (let k = 0; k < n; k++) { const a = -h + (2 * h * k) / n, b = -h + (2 * h * (k + 1)) / n, ya = Math.abs(a) >= rr ? 0.4 : Y(a), yb = Math.abs(b) >= rr ? 0.4 : Y(b); face(g, [x, ya, z + a], [x, yb, z + b], [x, 0.94, z + b], [x, 0.94, z + a], [s, 0, 0], RED); g.box(s * (X + 0.02), (ya + yb) / 2 - 0.02, z + (a + b) / 2, 0.06, 0.07, (2 * h) / n + 0.03, DARK, { bottom: true }); } }
  for (const [a, b] of [[zf, -2.07], [-1.03, 0.98], [2.02, zb]]) g.box(0, 0.4, (a + b) / 2, X * 2, 0.54, b - a, RED, { noTop: true, bottom: true });
  g.box(0, 0.94, (zf - 1.0) / 2, X * 2, 0.14, -1.0 - zf, RED, { bev: 0.05, ao: 1 }); g.box(0, 0.94, -0.18, X * 2, 0.12, 1.66, RED, { ao: 1 });
  // תא: שמשות נטויות
  const y0 = 1.06, y1 = 1.68, F = [[-1.12, -0.62], [0.66, 0.5]], w0 = X - 0.04, w1 = X - 0.16;
  face(g, [-w0, y0, F[0][0]], [w0, y0, F[0][0]], [w1, y1, F[0][1]], [-w1, y1, F[0][1]], [0, 0.5, -1], GLASS); face(g, [-0.5, y0, F[0][0] - 0.012], [-0.2, y0, F[0][0] - 0.012], [0.12, y1, F[0][1] - 0.012], [-0.2, y1, F[0][1] - 0.012], [0, 0.5, -1], GLASS2); face(g, [-w0, y0, F[1][0]], [w0, y0, F[1][0]], [w1, y1, F[1][1]], [-w1, y1, F[1][1]], [0, 0.2, 1], GLASS);
  for (const s of [-1, 1]) { face(g, [s * w0, y0, F[0][0]], [s * w0, y0, F[1][0]], [s * w1, y1, F[1][1]], [s * w1, y1, F[0][1]], [s, 0.2, 0], GLASS); const p = (z, y) => { const v = (y - y0) / (y1 - y0); return [s * (w0 + (w1 - w0) * v + 0.012), y, z]; }; g.rod(p(F[0][0], y0), p(F[0][1], y1), 0.035, RED, 4); g.rod(p(-0.2, y0), p(-0.18, y1), 0.04, RED, 4); g.rod(p(F[1][0], y0), p(F[1][1], y1), 0.05, RED, 4); for (const z of [-0.95, -0.2, 0.62]) g.box(s * (X + 0.003), 0.5, z, 0.01, 0.52, 0.014, RED2); for (const z of [-0.36, 0.46]) g.box(s * (X + 0.025), 0.9, z, 0.03, 0.035, 0.14, CHROME); g.box(s * (X + 0.005), 0.72, 0, 0.01, 0.09, 1.9, YEL); g.box(s * (X + 0.14), 1.08, -0.95, 0.2, 0.17, 0.08, DARK, { bev: 0.02, bottom: true }); }
  g.box(0, y1 - 0.01, -0.06, w1 * 2 + 0.06, 0.07, 1.2, WHITE, { bev: 0.03, bottom: true }); g.box(0, 1.74, -0.1, 1.2, 0.05, 0.24, DARK); for (const s of [-1, 1]) g.box(s * 0.36, 1.79, -0.1, 0.44, 0.11, 0.22, m('flat', s > 0 ? '#2f6fe0' : '#d8281e', { glow: 1, kind: 2, gloss: 0.8 }), { bev: 0.02 });
  // ארגז
  g.box(0, 0.62, 1.62, X * 2 - 0.1, 0.05, 1.8, DARK); for (const s of [-1, 1]) { g.box(s * (X - 0.05), 0.94, 1.62, 0.1, 0.18, 1.76, RED, { bev: 0.02 }); } g.box(0, 0.6, 0.78, X * 2, 0.62, 0.08, RED); g.box(0, 0.6, zb - 0.04, X * 2, 0.52, 0.09, RED, { back: RED }); for (const s of [-1, 1]) g.box(s * 0.82, 0.72, zb + 0.01, 0.16, 0.3, 0.04, TAIL); g.box(0, 0.44, zb + 0.06, X * 2, 0.16, 0.16, ALU, { bottom: true, back: HAZ });
  // חזית
  g.box(0, 0.66, zf - 0.02, 1.0, 0.26, 0.05, DARK); for (let i = 0; i < 3; i++) g.box(0, 0.7 + i * 0.075, zf - 0.05, 0.96, 0.025, 0.03, CHROME, { bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.74, 0.66, zf - 0.02, 0.36, 0.24, 0.06, CHROME, { bev: 0.02 }); lightDisc(g, s * 0.74, 0.78, zf - 0.055, 0.095, LAMP); } g.box(0, 0.4, zf - 0.1, X * 2 + 0.04, 0.22, 0.22, ALU, { bev: 0.03, bottom: true }); for (const s of [-1, 1]) g.rod([s * 0.4, 0.5, zf - 0.2], [s * 0.4, 1.02, zf - 0.14], 0.03, DARK, 6); g.rod([-0.4, 1.02, zf - 0.14], [0.4, 1.02, zf - 0.14], 0.03, DARK, 6);
}

// ---------- המדבקות: קנבס אחד, חומר אחד; לכל רכב רשת קטנה שנוסעת איתו ----------
const CELLS = { title: [0, 0, 512, 72], num1: [0, 76, 128, 72], num2: [132, 76, 128, 72], num3: [264, 76, 128, 72], city: [0, 152, 300, 52], plate: [304, 152, 200, 48], emblem: [396, 76, 72, 72], help: [0, 208, 300, 44] };
export function createDecals(U) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const T = (k, t, c, fs, bg) => { const [x, y, w, h] = CELLS[k]; if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); } g.font = `900 ${fs}px ${FONT}`; g.fillStyle = c; g.fillText(t, x + w / 2, y + h / 2 + 2, w - 8); };
  T('title', 'כבאות והצלה', '#ffffff', 66); T('num1', '101', '#ffffff', 64); T('num2', '102', '#ffffff', 64); T('num3', '105', '#ffffff', 64); T('city', 'טורבו סיטי', '#ffffff', 46); T('plate', '102-73-119', '#151515', 34, '#f2c81e'); T('help', 'שומרים מרחק — ונוסעים בזהירות', '#ffffff', 26);
  { const [x, y, w] = CELLS.emblem, c = x + w / 2, d = y + w / 2; g.fillStyle = '#f2c81e'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927, r = i % 2 ? 26 : 35; g.lineTo(c + Math.sin(a) * r, d - Math.cos(a) * r); } g.closePath(); g.fill(); g.fillStyle = '#a81d16'; g.beginPath(); g.arc(c, d, 22, 0, 6.3); g.fill(); g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(c, d - 17); g.quadraticCurveTo(c + 15, d, c + 8, d + 14); g.lineTo(c - 8, d + 14); g.quadraticCurveTo(c - 15, d + 2, c - 4, d - 4); g.quadraticCurveTo(c - 4, d - 10, c, d - 17); g.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.45 }); mat.color.setScalar(0.82); mat.fog = false; expMat(mat, U);
  const made = []; // הרכבים נשארים בין כניסות (keep) — ביציאה המדבקות יורדות מהם, אחרת כל כניסה מוסיפה שכבה
  return {
    /** list: [תא, צד 'l'|'r'|'f'|'b', x, y, z, רוחב] — מרכז המדבקה */
    make(list, layer) {
      const P = [], UV = [], I = []; for (const [k, side, x, y, z, w] of list) { const c = CELLS[k], h = (w * c[3]) / c[2], n = P.length / 3, rt = side === 'f' ? [-1, 0] : side === 'b' ? [1, 0] : side === 'r' ? [0, -1] : [0, 1]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(x + (rt[0] * a * w) / 2, y + (b * h) / 2, z + (rt[1] * a * w) / 2); const u0 = c[0] / 512, u1 = (c[0] + c[2]) / 512, v0 = 1 - (c[1] + c[3]) / 256, v1 = 1 - c[1] / 256; UV.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); ge.setIndex(I); const me = new THREE.Mesh(ge, mat); made.push(me); me.name = 'fire-decals'; me.layers.set(layer); me.castShadow = me.receiveShadow = false; me.userData.shadow = false; me.userData.tcShadowSet = true; return me;
    },
    dispose() { for (const q of made) { q.removeFromParent(); q.geometry.dispose(); } made.length = 0; mat.dispose(); tex.dispose(); },
  };
}

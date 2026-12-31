// רכב אמיתי בתוך ציור (קנבס): אותם משולשים של הדגם שנוסע בעיר, מוטלים עם עומק לכל פיקסל ומוצללים. למקום שאין מאחוריו עומק:
// הפתחים של המוסך הישן (city/growth/art.js), המוסך שמאחורי התריס ב-m02 וחלון הראווה ב-m09. מצויר פעם אחת, לתוך האטלס או הטקסטורה.
import { carSoup } from '../../growth/interior/cars.js';
import { SURF } from '../../../shared/interior_surf.js';

const OUT = new Uint8ClampedArray(1025); for (let i = 0; i <= 1024; i++) { const v = i / 1024; OUT[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
/**
 * view(x, y, z) → [X, Y, קרבה] בקנבס: x ימינה, y למעלה, z פנימה (הרחק מהצופה); קרבה — גדול יותר = קרוב יותר, ליניארי על המסך.
 * at — [x, y, z] של מרכז הרכב על הקרקע, yaw — 0: החרטום אל הצופה. eye — מאיפה מסתכלים. warm — צבע האור, dim — עוצמה
 */
export function paintCar(g, type, color, view, { at = [0, 0, 0], yaw = 0, eye = [0, 1.6, -40], warm = [1, 1, 1], dim = 1 } = {}) {
  const S = carSoup(type, color), c = Math.cos(yaw), s = Math.sin(yaw), n = S.n, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), C = new Float32Array(n * 3);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { // חרטום הדגם ב-‎-z. ההצללה לכל קודקוד: אור מהתקרה, מעט מהצופה, וברק על הצבע ועל הזכוכית
    const px = S.p[i * 3], py = S.p[i * 3 + 1], pz = -S.p[i * 3 + 2], ax = at[0] - px * c - pz * s, ay = at[1] + py, az = at[2] + px * s - pz * c, r = view(ax, ay, az);
    X[i] = r[0]; Y[i] = r[1]; Z[i] = r[2]; x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[1]);
    const qx = S.no[i * 3], ny = S.no[i * 3 + 1], qz = -S.no[i * 3 + 2], nx = -qx * c - qz * s, nz = qx * s - qz * c, vx = eye[0] - ax, vy = eye[1] - ay, vz = eye[2] - az, l = Math.hypot(vx, vy, vz) || 1, f = Math.abs((nx * vx + ny * vy + nz * vz) / l);
    const k = S.k[i], glass = k === SURF.glass, lamp = glass && S.c[i * 3] + S.c[i * 3 + 1] > 0.9, up = Math.max(0, ny);
    const e = lamp ? 1.05 : (0.36 + 0.6 * up + 0.36 * f) * dim, sp = k === SURF.carpaint ? (up ** 4 * 0.14 + (1 - f) ** 3 * 0.12) * dim : glass && !lamp ? (0.03 + 0.16 * up) * dim : 0;
    for (let j = 0; j < 3; j++) C[i * 3 + j] = (S.c[i * 3 + j] * e + sp) * warm[j];
  }
  const m = g.getTransform(), K = Math.min(2 * Math.hypot(m.a, m.b), 1400 / (x1 - x0)), W = Math.ceil((x1 - x0) * K) + 2, H = Math.ceil((y1 - y0) * K) + 2;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const q = cv.getContext('2d'), I = q.createImageData(W, H), D = I.data, B = new Float32Array(W * H).fill(-1e9);
  for (let i = 0; i < n; i += 3) {
    const ax = (X[i] - x0) * K, ay = (Y[i] - y0) * K, bx = (X[i + 1] - x0) * K, by = (Y[i + 1] - y0) * K, dx = (X[i + 2] - x0) * K, dy = (Y[i + 2] - y0) * K, A = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
    if (Math.abs(A) < 1e-4) continue;
    const u0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx) - 0.5)), u1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, dx) + 0.5)), v0 = Math.max(0, Math.ceil(Math.min(ay, by, dy) - 0.5)), v1 = Math.min(H - 1, Math.floor(Math.max(ay, by, dy) + 0.5));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      const w1 = ((u - ax) * (dy - ay) - (dx - ax) * (v - ay)) / A, w2 = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / A, w0 = 1 - w1 - w2; if (w0 < -1e-3 || w1 < -1e-3 || w2 < -1e-3) continue;
      const z = Z[i] * w0 + Z[i + 1] * w1 + Z[i + 2] * w2, o = v * W + u; if (z <= B[o]) continue; B[o] = z;
      for (let j = 0; j < 3; j++) D[o * 4 + j] = OUT[Math.min(1024, Math.max(0, (C[i * 3 + j] * w0 + C[i * 3 + 3 + j] * w1 + C[i * 3 + 6 + j] * w2) * 1024)) | 0];
      D[o * 4 + 3] = 255;
    }
  }
  q.putImageData(I, 0, 0); g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(cv, x0, y0, W / K, H / K); g.restore();
}
/** צל רך מתחת לרכב, על הרצפה של אותו view */
export function carShade(g, view, [x, y, z], w, l, a = 0.4) { for (const [k, o] of [[1.16, 0.3], [1.04, 0.45], [0.9, 0.6]]) { g.fillStyle = `rgba(10,12,14,${a * o})`; g.beginPath(); for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.2832, q = view(x + Math.sign(Math.cos(t)) * Math.sqrt(Math.abs(Math.cos(t))) * w * k * 0.5, y, z + Math.sign(Math.sin(t)) * Math.sqrt(Math.abs(Math.sin(t))) * l * k * 0.5); g.lineTo(q[0], q[1]); } g.fill(); } }
/** חדר שרואים דרך פתח ברוחב W ובגובה H (מטרים), מעומק D של הצופה ובגובה עין E, על קנבס w×h → view */
export const roomView = (w, h, W, H, D = 7, E = 1.65) => (x, y, z) => { const s = D / (D + z); return [w / 2 + x * s * (w / W), h - (E / H) * h - (y - E) * s * (h / H), s]; };

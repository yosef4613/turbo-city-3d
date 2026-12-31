// תא מטען קדמי (r9-cars-c): לרכבים שהמנוע שלהם מאחור. המכסה הקדמי נחתך בקו של trunk_plan.js (front) ומסומן כמו כל מכסה (קוד 6), ומתחתיו
// אגן אמיתי בין הגלגלים: שפה בצבע הרכב, אטם, מדף, דפנות, רצפה. אותן רשתות, רק ברמה הקרובה.
import { lin } from './geo.js';
import { surf } from './body.js';
import { read, write } from './mesh_doors.js';
import { TRUNK } from './trunk_plan.js';

const PAINT = { c: [1, 1, 1], m: 1 }, RUB = { c: lin('#141518'), mr: [0, 0.8] }, WALL = { c: lin('#35322e'), mr: [0, 0.95], g: 900 }, FLOOR = { c: lin('#45413b'), mr: [0, 0.95], g: 900 }, LAMP = { c: lin('#f4efe4'), mr: [0, 0.4], g: 900 }; // 900 — מואר בלילה (materials.js, קוד 9)
const AO = 15, lerp = (a, b, t) => a + (b - a) * t;

/** cut — החותך של mesh_trunk.js */
export function finishFront(S, q, B, K, cut) {
  const h = q.L / 2, z = (d) => d - h, D = B.detail, M = B.shell, sf = surf(S), lid = [];
  // המישור שמתחת לפח המכסה: מעליו — המכסה; מתחתיו — קשתות, תחתית ותא הנוסעים
  const N = 12; let under = 0.05; const line = (d) => lerp(q.y0, q.y1, (d - q.d0) / (q.d1 - q.d0));
  for (let i = 0; i <= N; i++) { const d = lerp(q.d0, q.d1, i / N); for (const k of [0, 0.5, 1]) under = Math.max(under, line(d) - sf.topY(d, q.xAt(d) * k) + 0.025); }
  const R = [{ code: TRUNK, F: [(r) => r[2] - z(q.d0), (r) => z(q.d1) - r[2], (r) => q.xAt(r[2] + h) - r[0], (r) => q.xAt(r[2] + h) + r[0], (r) => r[1] - line(r[2] + h) + under] }];
  const to = K ? K.from : D.n;
  cut(M, 0, M.n, R, (g) => g === 0, (c) => c, lid);
  cut(D, 0, to, R, (g) => g < 100, (c, g) => g + 100 * c);
  cut(B.lights, 0, B.lights.n, R, (g) => g < 100, (c, g) => g + 100 * c);
  // הצד הפנימי של המכסה
  for (const i of lid) {
    const P = [0, 1, 2].map((j) => { const r = read(M, i + j); for (let k = 0; k < 3; k++) { r[k] -= r[3 + k] * 0.022; r[3 + k] = -r[3 + k]; } r[AO] = 0.6; return r; });
    if (M.n + 3 > M.cap) M._grow(M.n + 3); const at = M.n; M.n += 3; [P[0], P[2], P[1]].forEach((r, j) => write(M, at + j, r));
  }
  // קו הפתח מסביב, נגד כיוון השעון: קדימה (משמאל לימין), ימין לאחור, מאחור, שמאל לפנים
  const ring = [], ns = 7, nx = 4;
  for (let i = 0; i < nx; i++) ring.push([lerp(-1, 1, i / nx) * q.xAt(q.d0), q.d0]);
  for (let i = 0; i < ns; i++) { const d = lerp(q.d0, q.d1, i / ns); ring.push([q.xAt(d), d]); }
  for (let i = 0; i < nx; i++) ring.push([lerp(1, -1, i / nx) * q.xAt(q.d1), q.d1]);
  for (let i = 0; i < ns; i++) { const d = lerp(q.d1, q.d0, i / ns); ring.push([-q.xAt(d), d]); }
  const top = ring.map(([x, d]) => [x, sf.topY(d, Math.abs(x)), z(d)]), n = ring.length, cz = z((q.d0 + q.d1) / 2);
  const face = (T, a, b, c, d, at, w, g, ao = 1) => { // w — הכיוון שאליו הפאה פונה
    const u = [0, 1, 2].map((k) => c[k] - a[k]), v = [0, 1, 2].map((k) => d[k] - b[k]); let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m); if (l < 1e-7) return;
    const f = m[0] * w[0] + m[1] * w[1] + m[2] * w[2] < 0 ? -1 : 1; m = m.map((x) => (x / l) * f); const A = { ...at, g: T === D ? (at.g || 0) + 100 * g : g };
    for (const p of f > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) T.vert(p[0], p[1], p[2], m[0], m[1], m[2], A, p[2] * 6, p[1] * 6, ao);
  };
  // הטבעות: שפת הפח · 4.5 ס"מ מתחתיה · המדף פנימה, בין הגלגלים · הרצפה
  const shelf = Math.min(...top.map((p) => p[1])) - 0.06, zi0 = z(q.dW), zi1 = z(q.d1) - 0.1;
  const down = top.map((p) => [p[0], p[1] - 0.045, p[2]]), inX = (x) => Math.sign(x) * Math.min(Math.abs(x) * 0.94, q.xIn), inZ = (v) => Math.max(zi0, Math.min(zi1, v));
  const tub = down.map((p) => [inX(p[0]), Math.max(shelf, p[1] - 0.05), inZ(p[2])]), bot = tub.map((p) => [p[0], q.floor, p[2]]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, c = [-(top[i][0] + top[j][0]) / 2, 0, cz - (top[i][2] + top[j][2]) / 2], out = [-c[0], 0, -c[2]];
    face(M, top[i], top[j], [top[j][0], top[j][1] - 0.022, top[j][2]], [top[i][0], top[i][1] - 0.022, top[i][2]], PAINT, out, TRUNK, 0.6);
    face(M, top[i], top[j], down[j], down[i], PAINT, c, 0, 0.7);
    face(D, down[i], down[j], tub[j], tub[i], RUB, [0, 1, 0], 0);
    face(D, tub[i], tub[j], bot[j], bot[i], WALL, c, 0);
  }
  const s = (x, y, d) => [x, y, d], x1 = Math.min(q.xIn, q.xAt(q.d1) * 0.94), x0 = Math.min(q.xIn, q.xAt(q.d0) * 0.94);
  face(D, s(-x0, q.floor, zi0), s(x0, q.floor, zi0), s(x1, q.floor, zi1), s(-x1, q.floor, zi1), FLOOR, [0, 1, 0], 0);
  face(D, s(-x0 * 0.8, q.floor + 0.004, zi0 + 0.07), s(x0 * 0.8, q.floor + 0.004, zi0 + 0.07), s(x1 * 0.8, q.floor + 0.004, zi1 - 0.06), s(-x1 * 0.8, q.floor + 0.004, zi1 - 0.06), { c: lin('#544f48'), mr: [0, 0.95], g: 900 }, [0, 1, 0], 0); // שטיח
  const yl = shelf - 0.05; face(D, s(-0.05, yl, zi1 - 0.006), s(0.05, yl, zi1 - 0.006), s(0.05, yl + 0.025, zi1 - 0.006), s(-0.05, yl + 0.025, zi1 - 0.006), LAMP, [0, 0, -1], 0); // נורה
}

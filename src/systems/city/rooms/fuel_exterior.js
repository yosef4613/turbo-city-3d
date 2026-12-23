// תחנות הדלק מבחוץ: רחבה סלולה, חלונות ראווה מצוירים (במקום מרקם של מדף צפוף שנראה כרעש), ובמדרון (תחנה 2, הגבעות)
// החנות יושבת על מרפסת אבן עם מדרגות ומעקה, כדי שהגבעה לא תכסה את החלונות. נקרא מ-landmarks.js (gas) ומ-fuel.place.js.
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { normRing } from '../buildings.js';

const PL = [K.PLAIN, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], PAV = [K.PAVERS, 0, 3, 0], ASHLAR = [K.ASHLAR, 0, 1, 0], MARK = [K.MARK, 0, 3, 0];
const TERRACE = 3.2, STEP = 0.32;

/** המידות של התחנה: P(o, s) — o מ' מחזית החנות אל המשאבות, s מ' לרוחב (0 = הדלת). floor — רצפת החנות. raised — החנות על מרפסת */
export function fuelSite(poly, H) {
  const ring = normRing(poly), len = (a, c) => Math.hypot(c[0] - a[0], c[1] - a[1]);
  let A = ring[0], B = ring[1], D = ring[3]; if (len(ring[0], ring[1]) < len(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
  const Lx = len(A, B), Lz = len(A, D), ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
  const P = (o, s) => { const u = Lx * 0.67 - o, v = Lz * 0.5 + s; return [A[0] + ux * u + vx * v, A[1] + uz * u + vz * v]; };
  const h = [[-0.3, -0.4], [-0.3, 0.4], [0, -0.4], [0, 0.4]].map(([a, b]) => H(...P(a * Lx, b * Lz))), hi = Math.max(...h), lo = Math.min(...h);
  const y0 = H(A[0] + (ux * Lx + vx * Lz) / 2, A[1] + (uz * Lx + vz * Lz) / 2), raised = hi - lo > 1.2;
  return { A, Lx, Lz, ux, uz, vx, vz, P, y0, raised, floor: raised ? hi - 0.2 : y0, low: lo, ang: Math.atan2(uz, ux) };
}

// חלון ראווה: צורות גדולות ונקיות שנקראות גם ממרחק — מקרר משקאות, גונדולה, מדף אחורי, מבצע ומנורות
function drawWindow(g, w, h, side) {
  const R = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f6efdc'); q.addColorStop(1, '#d9ccb0'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  R('#fbf8ef', 0, 0, 1, 0.13); for (const x of [0.12, 0.44, 0.76]) R('#ffffff', x, 0.045, 0.14, 0.035);
  R('#c2b193', 0, 0.84, 1, 0.16); R('#b3a184', 0, 0.84, 1, 0.02); R('#123f63', 0, 0.13, 1, 0.055); R('#f5b700', 0, 0.185, 1, 0.014);
  const X = side > 0 ? (x, a) => x : (x, a) => 1 - x - a, B = (c, x, y, a, b) => R(c, X(x, a), y, a, b);
  // מקרר משקאות
  B('#12344f', 0.05, 0.24, 0.27, 0.62); for (let d = 0; d < 2; d++) { B('#dff1f8', 0.062 + d * 0.127, 0.3, 0.118, 0.53); for (let r = 0; r < 3; r++) { for (let i = 0; i < 4; i++) { const x = 0.071 + d * 0.127 + i * 0.026, y = 0.345 + r * 0.165; B(['#d9402f', '#2f8f57', '#f0a22a', '#2f6fb5'][(i + r + d) % 4], x, y + 0.03, 0.019, 0.095); B('#f6f6f2', x + 0.006, y, 0.007, 0.03); } B('#8fa9b8', 0.062 + d * 0.127, 0.47 + r * 0.165, 0.118, 0.008); } }
  // מדף אחורי ומוצרים גדולים
  B('#8a5a33', 0.37, 0.27, 0.36, 0.36); for (let r = 0; r < 2; r++) { B('#a9774a', 0.38, 0.285 + r * 0.17, 0.34, 0.155); for (let i = 0; i < 6; i++) B(['#c8312b', '#f5b700', '#2f8e99', '#e8e2d4', '#e07a24', '#3d7a45'][(i * 2 + r) % 6], 0.39 + i * 0.056, 0.325 + r * 0.17, 0.044, 0.112); }
  // גונדולה מקדימה
  B('#123f63', 0.35, 0.6, 0.4, 0.25); B('#f5b700', 0.35, 0.6, 0.4, 0.022); for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) B(['#f0a22a', '#d9402f', '#f4efe2', '#3f9b57', '#2f6fb5'][(i + r * 2) % 5], 0.362 + i * 0.055, 0.638 + r * 0.105, 0.045, 0.085);
  // מבצע
  B('#c8312b', 0.79, 0.27, 0.16, 0.42); const cx = X(0.79, 0.16) * w + 0.08 * w; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${h * 0.12}px Rubik, Heebo, Arial`; g.fillText('קפה', cx, 0.38 * h); g.fillStyle = '#ffe08a'; g.font = `900 ${h * 0.14}px Rubik, Heebo, Arial`; g.fillText('₪22', cx, 0.54 * h);
  // השתקפות עדינה בזכוכית
  g.fillStyle = 'rgba(255,255,255,.10)'; for (const x of [0.2, 0.62]) { g.beginPath(); g.moveTo(x * w, 0); g.lineTo((x + 0.1) * w, 0); g.lineTo((x - 0.08) * w, h); g.lineTo((x - 0.18) * w, h); g.fill(); }
}

export function buildFuelSite(env, S, board, id) {
  const { P, Lx, Lz, floor: Y } = S, H = env.H, [mx, mz] = P(0, 0), g = env.geo(mx, mz, 'walls'), gr = env.geo(mx, mz, 'ground');
  const p3 = (o, s, y) => { const p = P(o, s); return [p[0], y, p[1]]; }, on = (o, s, d) => { const p = P(o, s); return [p[0], H(p[0], p[1]) + d, p[1]]; };
  const Q0 = [0, 0], quad = (G, a, b, c, d, k, par, nx, ny, nz, fa = Q0, fb = Q0, fc = Q0, fd = Q0) => { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2]; const n = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz; if (n >= 0) G.quadAuto(a, b, c, d, k, par, fa, fb, fc, fd); else G.quadAuto(a, d, c, b, k, par, fa, fd, fc, fb); };
  const up = (G, a, b, c, d, k, par) => quad(G, a, b, c, d, k, par, 0, 1, 0), hw = Lz * 0.4;
  const box = (o, s, y, a, b, h, c, par = PL) => { const p = P(o, s); g.box(p[0], y, p[1], a, b, h, S.ang, col(c), par); };
  // הרחבה: בטון שנצמד לקרקע, משולי המגרש ועד המדרכה, עם אבן שפה בשלושת הצדדים שאינם הכביש
  const o0 = -Lx * 0.33 - 0.6, o1 = Lx * 0.67 + 0.6, s0 = -Lz / 2 - 0.6, s1 = Lz / 2 + 3.4, no = Math.round((o1 - o0) / 2.2), ns = Math.round((s1 - s0) / 2.2);
  for (let i = 0; i < no; i++) for (let j = 0; j < ns; j++) { const a = o0 + ((o1 - o0) * i) / no, b = o0 + ((o1 - o0) * (i + 1)) / no, c = s0 + ((s1 - s0) * j) / ns, d = s0 + ((s1 - s0) * (j + 1)) / ns; up(gr, on(a, c, 0.06), on(b, c, 0.06), on(b, d, 0.06), on(a, d, 0.06), col('#9b9c99'), CONC); }
  const curb = (a, b, c, d, nx) => { const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 2.2)), T = (k, w, e) => on(a + ((c - a) * k) / n + nx[0] * w, b + ((d - b) * k) / n + nx[1] * w, e); for (let k = 0; k < n; k++) { up(gr, T(k, 0, 0.16), T(k + 1, 0, 0.16), T(k + 1, 0.28, 0.16), T(k, 0.28, 0.16), col('#d2cdc0'), CONC); const N = P(nx[0], nx[1]), Z = P(0, 0), m = [N[0] - Z[0], N[1] - Z[1]]; for (const [w, f] of [[0, -1], [0.28, 1]]) quad(gr, T(k, w, -0.2), T(k + 1, w, -0.2), T(k + 1, w, 0.16), T(k, w, 0.16), col('#b9b4a8'), CONC, m[0] * f, 0, m[1] * f); } };
  curb(o0, s0, o1, s0, [0, -1]); curb(o0, s0, o0, s1, [-1, 0]); curb(o1, s0, o1, s1, [1, 0]);
  // סימון ליד המשאבות: מלבן צהוב לכל עמדה
  const mk = env.geo(mx, mz, 'marks'), line = (a, b, c, d) => { const L = Math.hypot(c - a, d - b), wx = (-(d - b) / L) * 0.06, wz = ((c - a) / L) * 0.06; up(mk, on(a + wx, b + wz, 0.085), on(c + wx, d + wz, 0.085), on(c - wx, d - wz, 0.085), on(a - wx, b - wz, 0.085), col('#e9b41c'), MARK); };
  const oc = Lx * 0.31; for (const t of [-0.25, 0.25]) for (const e of [-1, 1]) { const s = t * Lz + e * 0.75, f = s + e * 2.1; line(oc - 2.6, s, oc - 2.6, f); line(oc + 2.6, s, oc + 2.6, f); line(oc - 2.6, f, oc + 2.6, f); }
  // חלונות הראווה: מסגרת כהה, תמונה באטלס השלטים, אדן ועמודונים
  if (board) for (const sd of [-1, 1]) {
    const a = 1.75, b = hw - 0.45, w = b - a, m = sd * (a + w / 2), [x, z] = P(0.14, m), cell = board.cell(768, 384, (c, cw, ch) => drawWindow(c, cw, ch, sd), 512);
    box(0.05, m, Y + 0.45, 0.12, w + 0.2, 2.72, '#22303c'); board.add(cell, new THREE.PlaneGeometry(w, 2.5), x, Y + 0.56 + 1.25, z, Math.atan2(-S.ux, -S.uz), [0.34, 0.62]);
    box(0.17, m, Y + 0.36, 0.3, w + 0.36, 0.12, '#e9e4da'); for (const k of [-0.5, 0, 0.5]) box(0.16, m + k * w, Y + 0.48, 0.1, 0.09, 2.66, '#e9e4da');
  }
  if (!S.raised) return;
  // המרפסת: רצפת אבן בגובה החנות, קיר תומך, מדרגות מול הדלת ומעקה שעוצר אנשים ורכב
  const T = TERRACE, st = col('#cfc3a8'), sk = col('#b8a988'), Z = P(0, 0), N = P(1, 0), M = P(0, 1), n = [N[0] - Z[0], N[1] - Z[1]], v = [M[0] - Z[0], M[1] - Z[1]];
  up(g, p3(-0.1, -hw - 0.3, Y + 0.02), p3(T, -hw - 0.3, Y + 0.02), p3(T, hw, Y + 0.02), p3(-0.1, hw, Y + 0.02), st, PAV);
  const fall = (o, s) => { const p = P(o, s); return Math.min(Y - 0.05, H(p[0], p[1])) - 0.5; }, seg = 8;
  for (let i = 0; i < seg; i++) { const a = -hw - 0.3 + ((2 * hw + 0.3) * i) / seg, b = -hw - 0.3 + ((2 * hw + 0.3) * (i + 1)) / seg; quad(g, p3(T, a, fall(T, a)), p3(T, b, fall(T, b)), p3(T, b, Y + 0.02), p3(T, a, Y + 0.02), sk, ASHLAR, n[0], 0, n[1], [a, fall(T, a) - Y], [b, fall(T, b) - Y], [b, 0], [a, 0]); }
  quad(g, p3(0, hw, fall(0, hw)), p3(T, hw, fall(T, hw)), p3(T, hw, Y + 0.02), p3(0, hw, Y + 0.02), sk, ASHLAR, v[0], 0, v[1], [0, fall(0, hw) - Y], [T, fall(T, hw) - Y], [T, 0], [0, 0]);
  box(T - 0.06, 0, Y - 0.1, 0.3, 2 * hw + 0.1, 0.13, '#e2d8c0');
  // המדרגות
  let k = 4, end = 0, drop = 0; for (; k < 14; k++) { end = T + k * STEP; const p = P(end, 0); drop = Y - H(p[0], p[1]) - 0.06; if (drop / k <= 0.175) break; }
  for (let i = 0; i < k; i++) { const y = Y - (drop * (i + 1)) / k, a = T + i * STEP; box(a + STEP / 2, 0, y - 1.0, STEP + 0.02, 3.0, 1.0, i % 2 ? '#d8cdb4' : '#cfc3a8'); }
  // סיפון להליכה: רצועות קצרות (הקצה המעוגל שלהן לא יוצא מהמרפסת), ורמפה לאורך המדרגות
  for (let s = -hw + 0.4; s <= hw - 0.5; s += 0.95) { const a = P(0.3, s), b = P(T - 0.6, s); env.addDeck({ ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya: Y + 0.02, yb: Y + 0.02, w: 0.62, ext: false }); }
  { const L = end - T; for (const s of [-0.95, 0, 0.95]) { const a = P(T - 0.1, s), b = P(end - 0.35, s); env.addDeck({ ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya: Y + 0.02, yb: Y - (drop * (L - 0.35)) / L, w: 0.52, ext: false }); } }
  // מעקה
  let c = 0; const rail = (o, s, q, r) => { const L = Math.hypot(q - o, r - s), m = Math.max(1, Math.round(L / 1.3)); for (let i = 0; i <= m; i++) box(o + ((q - o) * i) / m, s + ((r - s) * i) / m, Y, 0.07, 0.07, 1.02, '#22303c'); for (const y of [0.52, 1.0]) { const a = p3(o, s, Y + y), b = p3(q, r, Y + y); g.beam(a[0], a[1], a[2], b[0], b[1], b[2], y > 0.9 ? 0.09 : 0.05, col(y > 0.9 ? '#f5b700' : '#22303c'), PL); }
    const nb = Math.ceil(L / 0.5); for (let i = 0; i <= nb; i++) { const p = P(o + ((q - o) * i) / nb, s + ((r - s) * i) / nb); env.addCollider({ minX: p[0] - 0.14, maxX: p[0] + 0.14, minZ: p[1] - 0.14, maxZ: p[1] + 0.14, h: 1.05, id: 'fuel-rail-' + id + '-' + c++, rail: true, y0: Y - 2.6, y1: Y + 1.05 }); } };
  rail(T - 0.12, -hw + 1.6, T - 0.12, -1.65); rail(T - 0.12, 1.65, T - 0.12, hw - 0.12); rail(T - 0.12, hw - 0.12, 0.2, hw - 0.12);
  for (const s of [-1.55, 1.55]) { const a = p3(T, s, Y + 1), b = p3(end, s, Y - drop + 1); g.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.08, col('#f5b700'), PL); box(end, s, Y - drop - 0.3, 0.07, 0.07, 1.3, '#22303c'); }
}

// (r9-depots) הדרגה הרחוקה (מ-36 מ') של האוטובוסים והמשאיות החונים: פס חלונות, שמשות, גלגלים, ארגז לבן, מכל, משטח — 40–90 מרובעים בצבע לכל
// קודקוד, ברשת התפאורה המשותפת (0 קריאות ציור). קודם זו הייתה צללית בצבע אחד, ומרחוק נראתה כמו קופסה. קדימה = −z.
// המידות והתכונות (feat) באות מ-vehicles/specs.js, והקבינה מהחתכים האפויים — דגם שמשתנה נכנס לבד (tools/bake_parked.mjs).
import { col } from '../geo.js';
import { K } from '../materials.js';
import { mkInfo } from '../../vehicles/specs.js';

const PAINT = [K.CARPAINT, 0, 3, 0], GLASS = [K.CARGLASS, 0, 3, 0], PL = [K.PLAIN, 0, 3, 0], g3 = (v) => [v, v, v], GL = [0.010, 0.013, 0.017], W1 = g3(1);
const RUB = g3(0.014), HUB = g3(0.34), FR = g3(0.03), DARK = g3(0.016), HEAD = g3(0.72), TAIL = col('#A3130F'), WHITE = col('#eceeed'), GREY = col('#a9afb3'), NAVY = col('#1b3a66'), AMB = col('#e7a21a'), WIN = [0.022, 0.027, 0.035], WOOD = col('#b98f58'), YEL = col('#f5b700');

/** b — Fb · c — CARS[type] · S — החתכים הנקיים (parked_kinds.js sections) */
/** cell(name) — [u0, v0, u1, v1] של כיתוב באטלס התפאורה */
export function heavyFar(b, type, c, S, cell) {
  const I = mkInfo(type), F = I.ds.feat || [], L2 = c.L / 2, W2 = c.W / 2, turbo = type.startsWith('turbo'), has = (f) => F.includes(f), P = { par: PAINT };
  const box = (x, y, z, w, h, d, k, faces, o) => b.box(x, y, z, w, h, d, k, faces, o);
  // מרובע על דופן: צד s, מ-z0 עד z1, מ-y0 עד y1
  const side = (x, z0, z1, y0, y1, k, par = PL) => { for (const s of [1, -1]) b.q([s * x, y0, z0], [s * x, y0, z1], [s * x, y1, z1], [s * x, y1, z0], [s, 0, 0], k, null, par); };
  // כיתוב על שתי הדפנות (נקרא מימין לשמאל לשני הכיוונים)
  const logo = (name, x, zc, y0, w, h) => { const q = cell(name); for (const s of [1, -1]) b.q([s * x, y0, zc + (s * w) / 2], [s * x, y0, zc - (s * w) / 2], [s * x, y0 + h, zc - (s * w) / 2], [s * x, y0 + h, zc + (s * w) / 2], [s, 0, 0], W1, q, PL); };
  const end = (e, z, x, y0, y1, k, par = PL, x0 = -x) => b.q([x0, y0, z], [x, y0, z], [x, y1, z], [x0, y1, z], [0, 0, e], k, null, par);
  const plate = (e, z, y0, y1) => b.q([-e * 0.27, y0, z], [e * 0.27, y0, z], [e * 0.27, y1, z], [-e * 0.27, y1, z], [0, 0, e], W1, cell('plate'), PL, [[77, 0], [77, 0], [77, 0], [77, 0]]); // 77 — PLF: המספר של המופע, או מסגרת ריקה ברכב יבוא
  const wheel = (z) => { for (const s of [1, -1]) { const r = I.r, X = s * (W2 + 0.012), Q = (R, x, k) => { const a = R * 0.414, q = (y0, w0, y1, w1) => b.q([x, r + y0, z - w0], [x, r + y0, z + w0], [x, r + y1, z + w1], [x, r + y1, z - w1], [s, 0, 0], k); q(-R, a, -a, R); q(-a, R, a, R); q(a, R, R, a); }; Q(r, X, RUB); Q(r * 0.56, X + s * 0.012, HUB); } };
  const zf = c.wh[0][2], zr = c.wh[2][2], tan = I.tandem || (I.spec && I.spec.tandem) || 0; wheel(zf); if (tan) { wheel(zr - tan / 2); wheel(zr + tan / 2); } else wheel(zr);
  b.q([-W2, 0.025, -L2 + 0.1], [W2, 0.025, -L2 + 0.1], [W2, 0.025, L2 - 0.1], [-W2, 0.025, L2 - 0.1], [0, 1, 0], g3(0.012)); // צל מגע

  if (I.kind === 'bus') {
    const y0 = 0.32, yb = 1.08, yw = c.H - 0.1, yt = c.H - 0.02, zF = -L2, zB = L2, zs = -L2 + 0.36, roof = turbo ? YEL : WHITE, rp = turbo ? PAINT : PL, rk = turbo ? W1 : roof;
    side(W2, zs, zB - 0.1, y0, yb, W1, PAINT); side(W2, zs, zB - 0.1, yb, yw, GL, GLASS); side(W2, zs, zB - 0.1, yw, yt, rk, rp); // גוף, פס חלונות, שפת הגג
    for (let i = 1; i < 7; i++) { const z = zs + ((zB - 0.1 - zs) * i) / 7; side(W2 + 0.006, z - 0.045, z + 0.045, yb, yw, g3(0.055)); } // עמודונים
    side(W2 + 0.008, zs + 0.25, zs + 1.35, 0.42, yb, GL, GLASS); // הדלת הקדמית
    b.q([-W2, yt, zs], [W2, yt, zs], [W2, yt, zB - 0.1], [-W2, yt, zB - 0.1], [0, 1, 0], rk, null, rp);
    if (turbo) logo('turbo', W2 + 0.014, -0.4, 1.2, 3.4, 1.3);
    // חזית: פגוש בצבע, שמשה גדולה, שלט הקו; אחור: חלון, פנסים
    for (const s of [1, -1]) b.q([s * W2, y0, zs], [s * (W2 - 0.1), y0, zF], [s * (W2 - 0.1), yt - 0.2, zF + 0.12], [s * W2, yt, zs], [s, 0, -0.5], WIN, null, PL);
    end(-1, zF, W2 - 0.1, y0, 0.98, W1, PAINT); b.q([-W2 + 0.1, 0.98, zF], [W2 - 0.1, 0.98, zF], [W2 - 0.1, yt - 0.2, zF + 0.12], [-W2 + 0.1, yt - 0.2, zF + 0.12], [0, 0, -1], WIN, null, PL); b.q([-W2 + 0.1, yt - 0.2, zF + 0.12], [W2 - 0.1, yt - 0.2, zF + 0.12], [W2, yt, zs], [-W2, yt, zs], [0, 0.6, -0.6], rk, null, rp);
    for (const s of [1, -1]) { end(-1, zF - 0.015, s > 0 ? W2 - 0.14 : -W2 + 0.56, 0.6, 0.82, HEAD, PL, s > 0 ? W2 - 0.56 : -W2 + 0.14); end(1, zB - 0.085, s > 0 ? W2 - 0.08 : -W2 + 0.34, 0.85, 1.25, TAIL, PL, s > 0 ? W2 - 0.34 : -W2 + 0.08); }
    plate(-1, zF - 0.015, 0.46, 0.58); end(1, zB - 0.1, W2, y0, yb, W1, PAINT); end(1, zB - 0.1, W2, yb, yt, turbo ? DARK : WHITE); plate(1, zB - 0.085, 0.6, 0.72);
    return;
  }
  // ---------- הקבינה: מהחתכים, עד סוף החלון ----------
  let n = 0; for (let i = 0; i < S.length; i++) if (S[i].win) n = i; const C = S.slice(0, Math.min(S.length, n + 2)), v = (s, x, y, z) => [s * x, y, z], zc = C[C.length - 1].z, sleeper = has('tractor') ? S.filter((s) => s.z > zc && s.t > c.H * 0.7) : [];
  C.push(...sleeper);
  for (let i = 0; i + 1 < C.length; i++) {
    const p = C[i], q = C[i + 1], win = p.win && q.win;
    for (const s of [1, -1]) { b.q(v(s, p.x0, p.b, p.z), v(s, q.x0, q.b, q.z), v(s, q.x0, q.be, q.z), v(s, p.x0, p.be, p.z), [s, 0, 0], W1, null, PAINT); if (p.win || q.win) b.q(v(s, p.x0, p.be, p.z), v(s, q.x0, q.be, q.z), v(s, q.x1, q.w, q.z), v(s, p.x1, p.w, p.z), [s, 0.12, 0], win ? GL : W1, null, win ? GLASS : PAINT); if (p.t - p.w > 0.12 || q.t - q.w > 0.12) b.q(v(s, p.x1, p.w, p.z), v(s, q.x1, q.w, q.z), v(s, q.x2, q.t, q.z), v(s, p.x2, p.t, p.z), [s, 0.3, 0], W1, null, PAINT); }
    const lo = Math.min(p.t, q.t), hi = Math.max(p.t, q.t), sl = (q.t - p.t) / Math.max(0.05, q.z - p.z), ws = sl > 0.7 && lo > 1.4 && lo < 2.55; void hi;
    b.q(v(-1, p.x2, p.t, p.z), v(1, p.x2, p.t, p.z), v(1, q.x2, q.t, q.z), v(-1, q.x2, q.t, q.z), ws ? [0, 0.3, -1] : [0, 1, -Math.max(0, sl)], ws ? WIN : W1, null, ws ? PL : PAINT);
  }
  const f = C[0], bk = C[C.length - 1]; end(-1, f.z, f.x0, f.b, f.t, W1, PAINT); end(-1, f.z - 0.014, f.x0 * 0.5, 0.74, Math.min(1.3, f.t - 0.12), DARK); end(-1, f.z - 0.012, f.x0, f.b, f.b + 0.3, DARK); end(1, bk.z, bk.x0, bk.b, bk.t, W1, PAINT); for (const s of [1, -1]) end(-1, f.z - 0.02, s > 0 ? f.x0 - 0.05 : -f.x0 + 0.42, 0.78, 0.98, HEAD, PL, s > 0 ? f.x0 - 0.42 : -f.x0 + 0.05); plate(-1, f.z - 0.02, 0.42, 0.54);
  // ---------- מה שמאחורי הקבינה ----------
  const z0 = bk.z + 0.12, z1 = L2 - 0.03, zm = (z0 + z1) / 2, len = z1 - z0, tail = (y, z = z1) => { for (const s of [1, -1]) end(1, z + 0.015, s > 0 ? W2 - 0.12 : -W2 + 0.48, y, y + 0.16, TAIL, PL, s > 0 ? W2 - 0.48 : -W2 + 0.12); };
  const frame = (y) => { box(0, 0.55, zm, 1.1, y - 0.55, len, FR, 'blrt'); }, slab = (y, h, k, top) => box(0, y, zm, c.W, h, len, k, 'fblrt', { top });
  if (has('cargoBox')) { const y = 0.98; frame(y); box(0, y, zm, c.W, c.H - y, len, WHITE, 'fblrt'); if (turbo) { logo('turbo', W2 + 0.012, zm, 1.35, 3.2, 1.6); } else { for (const s of [1, -1]) { const X = s * (W2 + 0.012), q = (a, w, k, par) => b.q([X, 1.35, a], [X, 1.35, a + w], [X, 2.9, a + w + 0.6], [X, 2.9, a + 0.6], [s, 0, 0], k, null, par); q(z0 + 1.55, 0.22, AMB, PL); q(z0 + 1.95, 2.0, NAVY, PL); q(z0 + 4.1, 0.26, W1, PAINT); } } end(1, z1 + 0.012, 0.02, y + 0.1, c.H - 0.1, g3(0.2)); tail(0.75); }
  else if (has('tanker')) { frame(0.95); const R = 1.2, y = 1.78, k = 8, a = (i) => ((i + 0.5) / k) * Math.PI * 2, p = (i, z, m = 1) => [Math.sin(a(i)) * R * m, y + Math.cos(a(i)) * R * 0.92 * m, z]; for (let i = 0; i < k; i++) { const m = a(i) + Math.PI / k, N = [Math.sin(m), Math.cos(m), 0]; b.q(p(i, z0 + 0.35), p(i + 1, z0 + 0.35), p(i + 1, z1 - 0.3), p(i, z1 - 0.3), N, WHITE); b.q(p(i, z1 - 0.3), p(i + 1, z1 - 0.3), p(i + 1, z1, 0.4), p(i, z1, 0.4), [N[0] * 0.5, N[1] * 0.5, 0.8], WHITE); b.q(p(i, z0 + 0.35), p(i + 1, z0 + 0.35), p(i + 1, z0 + 0.1, 0.4), p(i, z0 + 0.1, 0.4), [N[0] * 0.5, N[1] * 0.5, -0.8], WHITE); } box(0, y + R * 0.86, zm, 0.8, 0.1, len - 1, GREY, 'fblrt'); side(1.135, z0 + 0.5, z1 - 0.5, 1.33, 1.42, col('#c8472d')); side(1.135, z0 + 0.5, z1 - 0.5, 1.2, 1.28, NAVY); logo(turbo ? 'turbo' : 'fuel', 1.19, zm, 1.55, turbo ? 1.4 : 2.8, 0.7); tail(0.72); }
  else if (has('dropside')) { frame(1.0); slab(1.0, 0.14, GREY); box(0, 1.14, z0 + 0.05, c.W, 0.75, 0.08, GREY, 'fblrt'); for (const s of [1, -1]) box(s * (W2 - 0.04), 1.14, zm, 0.07, 0.42, len, GREY, 'lrt'); box(0, 1.14, z1 - 0.04, c.W, 0.42, 0.07, GREY, 'fbt'); b.q([-W2 + 0.1, 1.15, z0 + 0.1], [W2 - 0.1, 1.15, z0 + 0.1], [W2 - 0.1, 1.15, z1 - 0.1], [-W2 + 0.1, 1.15, z1 - 0.1], [0, 1, 0], WOOD); tail(0.72); }
  else if (has('carrier')) { // שני סיפונים, עמודים, וארבע מכוניות
    frame(0.8); slab(0.8, 0.1, GREY); box(0, 2.3, zm, c.W, 0.1, len, GREY, 'fblrtu'); for (const z of [z0 + 0.15, zm, z1 - 0.15]) for (const s of [1, -1]) box(s * (W2 - 0.07), 0.9, z, 0.13, 1.45, 0.16, W1, 'fblr', P); side(W2 + 0.01, z0, z1, 2.28, 2.42, W1, PAINT); const K4 = [[0.92, -1, '#eef0ee'], [0.92, 1, '#c8312b'], [2.42, -1, '#2f7fd1'], [2.42, 1, '#f5b700']]; for (const [y, e, k] of K4) { const z = zm + e * len * 0.245, l = len * 0.44; box(0, y + 0.16, z, 1.72, 0.55, l, col(k), 'fblrt'); box(0, y + 0.71, z + 0.12, 1.5, 0.46, l * 0.55, GL, 'fblr', { taper: 0.14 }); box(0, y + 1.16, z + 0.12, 1.24, 0.04, l * 0.55 - 0.26, col(k), 'lrt'); for (const w of [-0.31, 0.31]) side(0.87, z + l * w - 0.28, z + l * w + 0.28, y, y + 0.52, RUB); } tail(0.6); }
  else if (has('flatdeck')) { frame(1.0); slab(1.0, 0.12, GREY, g3(0.42)); box(0, 1.12, z0 + 0.05, c.W * 0.92, 0.55, 0.1, GREY, 'fbt'); side(W2 + 0.01, z0, z1, 0.86, 1.0, W1, PAINT); tail(0.8); }
  else { box(0, 0.62, zm, 0.95, has('tractor') ? 0.3 : 0.38, len, FR, 'blrt'); if (has('tractor')) { box(0, 0.98, zr, 0.95, 0.16, 1, DARK, 'fblrt'); for (const s of [1, -1]) box(s * (W2 - 0.27), 0.42, zm - len * 0.32, 0.5, 0.55, 1, GREY, 'fblrt'); } else for (const z of [z0 + 0.2, zm, z1 - 0.2]) box(0, 0.86, z, 2.42, 0.18, 0.2, FR, 'fblrt'); for (const w of tan ? [zr - tan / 2, zr + tan / 2] : [zr]) for (const s of [1, -1]) box(s * (W2 - 0.26), I.r * 2 + 0.06, w, 0.5, 0.04, 0.95, DARK, 'lrt'); tail(0.62); }
}

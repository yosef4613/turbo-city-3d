// אזור התובלה (r10-cargo) — הכלים המשותפים: צבעים, קופסאות לפי גבולות, אפיית האור של הפנים, שלטים, התנגשויות, וציוד שחוזר
// (משטח, מכל אווירי, משטח מטען עם רשת, עגלה). הכול בגאומטריית אריח אחד ובאטלס השלטים של העיר: אפס קריאות ציור.
import * as THREE from 'three';
import { col, mixCol, hash1 } from '../../geo.js';
import { K } from '../../materials.js';
import { FONT } from '../../brands.js';
import { CARGO } from '../../../../shared/airfield_ext.js';

export const PL = [K.PLAIN, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], LIT = [K.INDOOR, 1, 3, 0] /* מנורה או מסך בפנים: דולק תמיד, לא נאפה */, LAMP = [K.LAMP, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], MET = [K.METAL, 0, 3, 0], ASP = [K.ASPHALT, 0, 3, 0], CON = [K.CONCRETE, 0, 3, 0], CUR = (seed, h) => [K.CURTAIN, seed, h, 1];
export const C = {
  white: col('#EEF0EE'), off: col('#D5D9D9'), shell: col('#DCE2E5'), navy: col('#123C6B'), blue: col('#1F6FB0'), sky: col('#62B5E5'), yellow: col('#F0B818'), amber: col('#F5A623'), black: col('#1C1E20'), dark: col('#33383C'), steel: col('#8C9298'), steelL: col('#B9C0C5'),
  red: col('#C8312B'), green: col('#2F7D5B'), greenL: col('#4FA36E'), orange: col('#E2661A'), conc: col('#B8B3AA'), concD: col('#8F8B83'), asph: col('#3A3E42'), asphL: col('#474C51'), roof: col('#C9CFD2'), glass: col('#9CC6DA'), lamp: col('#FFF6E0'), cool: col('#F4F8FF'),
  wood: col('#A97F4D'), woodD: col('#7D5B35'), crate: col('#C39A63'), wrap: col('#B9CDD6'), teal: col('#2A8A94'), alu: col('#C6CDD2'), aluD: col('#9AA3AA'), epoxy: col('#AEB6BA'), line: col('#EDEDE6', 1.02),
};
const CARD = ['#C39A63', '#B58A54', '#CDA673', '#B9CDD6', '#8FB0BF', '#D5D9D9', '#2A8A94', '#C8472D', '#E8B93A', '#3F6FA8'].map((h) => col(h));
export const pick = (n) => CARD[Math.floor(hash1(n) * CARD.length)];
export { mixCol, hash1, col, K };

export function makeKit(env0, G) {
  const H = CARGO.hall, AX = (H.x0 + H.x1) / 2, AZ = (H.z0 + H.z1) / 2;
  // הכול נרשם באריח של המסוף: סימונים ופרטים נעלמים יחד, לפי המרחק ממנו
  const geo = (ly) => env0.geo(AX, AZ, ly), walls = geo('walls'), ground = geo('ground'), marks = geo('marks'), board = env0.signBoard;
  const kit = { env: env0, G, walls, ground, marks, yT: G + 0.1, yM: G + 0.145, colliders: 0 };
  /** קופסה לפי גבולות: x0..x1, y0..y1 (מעל G), z0..z1 */
  kit.bx = (g, x0, x1, y0, y1, z0, z1, c, par = PL, o) => g.box((x0 + x1) / 2, G + y0, (z0 + z1) / 2, x1 - x0, z1 - z0, y1 - y0, 0, c, par, o);
  /** התנגשות לפי גבולות; גם רכב (rail) */
  kit.solid = (id, x0, x1, z0, z1, y1 = 3, y0 = -0.5) => { kit.colliders++; env0.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id: 'cargo-' + id, y0: G + y0, y1: G + y1, rail: true }, null); };
  /** קיר דק באלכסון (מצולע מדויק להולך הרגל, קופסאות לרכב) */
  kit.solidRing = (id, R, y1 = 3) => { const X = R.map((p) => p[0]), Z = R.map((p) => p[1]); kit.colliders++; env0.addCollider({ minX: Math.min(...X), maxX: Math.max(...X), minZ: Math.min(...Z), maxZ: Math.max(...Z), h: y1 + 0.5, id: 'cargo-' + id, y0: G - 0.5, y1: G + y1, exact: true }, R); };
  kit.deck = (ax, az, bx, bz, ya, yb, w) => env0.addDeck({ ei: -1, ax, az, bx, bz, ya: G + ya, yb: G + yb, w, ext: false, park: true });
  // ---------- שלטים ----------
  const txt = (g, s, x, y, size, c, w = 900, max = 1e9) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > max); g.fillText(s, x, y); };
  kit.txt = txt;
  kit.cell = (w, h, draw, max = 512) => (board ? board.cell(w, h, draw, max) : null);
  kit.plate = (cell, w, h, x, y, z, yaw, em = [0.14, 0.9]) => { if (board && cell != null) board.add(cell, new THREE.PlaneGeometry(w, h), x, G + y, z, yaw, em); };
  kit.title = (main, sub, bg = '#123C6B', fg = '#ffffff', ac = '#F5B700', w = 1024, h = 160, max = 512) => kit.cell(w, h, (g, W, Q) => { g.fillStyle = bg; g.fillRect(0, 0, W, Q); g.fillStyle = ac; g.fillRect(0, Q * 0.92, W, Q * 0.08); txt(g, main, W / 2, Q * (sub ? 0.37 : 0.49), Q * (sub ? 0.5 : 0.62), fg, 900, W * 0.92); if (sub) txt(g, sub, W / 2, Q * 0.73, Q * 0.24, ac, 700, W * 0.92); }, max);
  const nums = new Map();
  kit.num = (n, bg = '#123C6B', fg = '#ffffff') => { const k = n + bg; if (!nums.has(k)) nums.set(k, kit.cell(128, 128, (g, W) => { g.fillStyle = bg; g.fillRect(0, 0, W, W); txt(g, String(n), W / 2, W / 2 + 6, 96, fg); }, 96)); return nums.get(k); };
  /** שלט בטיחות: סמל ומילים */
  kit.safety = (kind, s, w = 320, h = 160) => kit.cell(w, h, (g, W, Q) => {
    const bg = { warn: '#F0B818', must: '#1F6FB0', no: '#F3F4F1', exit: '#2F7D5B' }[kind], fg = kind === 'warn' || kind === 'no' ? '#1C1E20' : '#ffffff'; g.fillStyle = bg; g.fillRect(0, 0, W, Q); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, Q - 12);
    const cx = W - Q * 0.5, cy = Q / 2, r = Q * 0.3; if (kind === 'warn') { g.fillStyle = fg; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.8); g.lineTo(cx - r, cy + r * 0.8); g.fill(); txt(g, '!', cx, cy + r * 0.2, r * 1.25, bg); }
    else if (kind === 'no') { g.strokeStyle = '#C8312B'; g.lineWidth = Q * 0.09; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.stroke(); }
    else if (kind === 'exit') { g.fillStyle = fg; g.beginPath(); g.moveTo(cx + r, cy - r * 0.35); g.lineTo(cx, cy - r * 0.35); g.lineTo(cx, cy - r * 0.9); g.lineTo(cx - r, cy); g.lineTo(cx, cy + r * 0.9); g.lineTo(cx, cy + r * 0.35); g.lineTo(cx + r, cy + r * 0.35); g.fill(); }
    else { g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy + r * 0.15, r * 0.55, Math.PI, 0); g.fill(); g.fillRect(cx - r * 0.72, cy + r * 0.13, r * 1.44, r * 0.18); }
    txt(g, s, (W - Q * 0.9) / 2 + 6, Q / 2 + 4, Q * 0.34, fg, 900, W - Q * 1.08);
  }, 256);
  return kit;
}

/** אפיית האור בתוך האולם: כל מה שנוסף ל-g מהקודקוד from הופך לפנים מוארים (K.INDOOR) — בהיר מלמעלה, כהה יותר ליד הרצפה ובצל. ‏flat — קיר גדול, בלי מעבר לפי גובה */
export function bake(g, from, G, flat = false) {
  const c = g.c, n = g.n, q = g.q, p = g.p;
  for (let i = from; i < g.count; i++) {
    const t = q[i * 4]; if ((t !== K.PLAIN && t !== K.INDOOR) || q[i * 4 + 1] === 1) continue;
    const ny = n[i * 3 + 1], ax = Math.abs(n[i * 3]), h = p[i * 3 + 1] - G;
    const f = (ny > 0.5 ? 0.98 : ny < -0.5 ? 0.42 : (0.6 + 0.2 * ax) * (flat ? 0.97 : 0.74 + (flat ? 0 : 0.26) * Math.min(1, Math.max(0, h) / 2.4)) * (h > 9 && !flat ? 0.9 : 1));
    c[i * 3] *= f; c[i * 3 + 1] *= f; c[i * 3 + 2] *= f; q[i * 4] = K.INDOOR;
  }
}

/** גאומטריה של three (position, normal, color) אל תוך אריח: ראשית ב-(x, y, z), מסובבת לפי heading */
export function addGeometry(g, src, x, y, z, h) {
  const P = src.attributes.position, N = src.attributes.normal, Q = src.attributes.color, c = Math.cos(h), s = Math.sin(h);
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getZ(i), na = N.getX(i), nb = N.getZ(i); g.v(x + a * c - b * s, y + P.getY(i), z + a * s + b * c, na * c - nb * s, N.getY(i), na * s + nb * c, Q.getX(i), Q.getY(i), Q.getZ(i), 0, 0, K.PLAIN, 0, 3, 0); }
}

// ---------- ציוד. y — הגובה בעולם של מה שעומדים עליו, a — זווית ----------
/** משטח עץ עם סחורה: 1.2 × 1.0, גובה הסחורה h */
export function pallet(g, x, y, z, a, seed, h = 1.2, k = 1) {
  const c = pick(seed), w = 1.2 * k; g.box(x, y, z, w, 1.0, 0.14, a, C.woodD, PL, { topCol: C.wood });
  g.box(x, y + 0.14, z, w * 0.94, 0.94, h, a, c, PL, { topCol: mixCol(c, C.white, 0.25) }); if (seed % 3 === 0) g.box(x, y + 0.14 + h * 0.45, z, w * 0.955, 0.955, 0.08, a, mixCol(c, C.black, 0.35), PL, { noTop: true });
}
/** מכל אווירי קטן (2.0 × 1.53, גובה 1.63) עם הפינה החתוכה למטה, ופס בצבע החברה */
export function uld(g, x, y, z, a, tint) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, h, v) => [x + u * c - v * s, y + h, z + u * s + v * c], d = 0.765, A = C.alu, D = C.aluD, L = -0.78, R = 0.78, X = 1.22, h1 = 0.5, top = 1.63;
  g.box(x, y, z, 1.56, 1.53, 0.07, a, C.steel, PL);
  for (const e of [1, -1]) { const v = d * e, f = [P(L, 0.07, v), P(R, 0.07, v), P(X, h1, v), P(X, top, v), P(L, top, v)], t = (i, j, k2, cc) => (e > 0 ? g.triAuto(f[i], f[j], f[k2], cc, PL) : g.triAuto(f[k2], f[j], f[i], cc, PL)); t(0, 1, 2, A); t(0, 2, 3, A); t(0, 3, 4, A); const b = [P(L, 0.95, v + 0.008 * e), P(X, 0.95, v + 0.008 * e), P(X, 1.28, v + 0.008 * e), P(L, 1.28, v + 0.008 * e)]; if (e > 0) g.quadAuto(...b, tint, PL); else g.quadAuto(b[1], b[0], b[3], b[2], tint, PL); for (const u of [-0.76, 0.2, 1.16]) { const q = P(u, 0.1, v + 0.01 * e); g.box(q[0], q[1] + (u > 1 ? 0.42 : 0), q[2], 0.06, 0.03, u > 1 ? 1.1 : 1.5, a, D, PL, { noTop: true }); } }
  g.quadAuto(P(R, 0.07, d), P(R, 0.07, -d), P(X, h1, -d), P(X, h1, d), D, PL); g.quadAuto(P(X, h1, d), P(X, h1, -d), P(X, top, -d), P(X, top, d), A, PL); g.quadAuto(P(L, 0.07, -d), P(L, 0.07, d), P(L, top, d), P(L, top, -d), A, PL); g.quadAuto(P(L, top, d), P(X, top, d), P(X, top, -d), P(L, top, -d), C.white, PL);
}
/** משטח אלומיניום גדול (3.18 × 2.44) עם ארגזים ורשת קשורה */
export function netted(g, x, y, z, a, seed, h = 1.9) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], NET = C.line; g.box(x, y, z, 3.18, 2.44, 0.05, a, C.alu, PL);
  const h1 = 0.05 + h * 0.55, top = 0.05 + h, B = (u, w, d, y0, y1, n) => { const p = P(u, 0), k = pick(n); g.box(p[0], y + y0, p[1], w, d, y1 - y0, a, k, PL, { topCol: mixCol(k, C.white, 0.2) }); };
  B(-0.74, 1.42, 2.14, 0.05, h1, seed); B(0.74, 1.42, 2.14, 0.05, h1, seed + 1); B(0, 2.3, 1.76, h1, top, seed + 2);
  // הרשת: רצועות דקות צמודות לפאות
  const o = 0.014, w = 0.028, face = (hu, hv, y0, y1, side, n) => { const along = side < 2, e = side % 2 ? 1 : -1, L = along ? hu : hv, D = (along ? hv : hu) + o, Q = (t, yy) => { const p = along ? P(t, e * D) : P(e * D, t); return [p[0], y + yy, p[1]]; }, q = (t0, t1, a0, a1) => { if ((along ? e : -e) > 0) g.quadAuto(Q(t0, a0), Q(t1, a0), Q(t1, a1), Q(t0, a1), NET, PL); else g.quadAuto(Q(t1, a0), Q(t0, a0), Q(t0, a1), Q(t1, a1), NET, PL); }; for (let i = 0; i < n; i++) { const t = -L + (2 * L * (i + 0.5)) / n; q(t - w, t + w, y0, y1); } q(-L, L, (y0 + y1) / 2 - w, (y0 + y1) / 2 + w); };
  for (let k = 0; k < 4; k++) { face(1.45, 1.07, 0.05, h1, k, k < 2 ? 5 : 4); face(1.15, 0.88, h1, top, k, k < 2 ? 4 : 3); }
  const T = (u0, v0, u1, v1) => { const q = (u, v) => { const p = P(u, v); return [p[0], y + top + o, p[1]]; }; g.quadAuto(q(u0, v1), q(u1, v1), q(u1, v0), q(u0, v0), NET, PL); }; for (const u of [-0.86, -0.29, 0.29, 0.86]) T(u - w, -0.88, u + w, 0.88); for (const v of [-0.59, 0, 0.59]) T(-1.15, v - w, 1.15, v + w);
}
/** עגלת מטען נמוכה עם גלגיליות, יצול קדמי. ‏w — 3.3 (למשטח) או 2.0 (למכל) */
export function dolly(g, x, y, z, a, w = 3.3) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, z + u * s + v * c]; g.box(x, y + 0.36, z, w, 1.7, 0.12, a, C.steel, PL); for (const e of [-1, 1]) { const p = P(0, e * 0.85); g.box(p[0], y + 0.34, p[1], w, 0.08, 0.2, a, C.yellow, PL); }
  for (const e of [-1, 1]) for (const f of [-1, 1]) { const p = P(e * (w / 2 - 0.45), f * 0.62); g.box(p[0], y, p[1], 0.44, 0.16, 0.44, a, C.black, PL, { noTop: true }); } const p = P(w / 2 + 0.55, 0); g.box(p[0], y + 0.3, p[1], 1.1, 0.09, 0.08, a, C.dark, PL);
  for (let i = 0; i < 5; i++) { const q = P(-w / 2 + (w * (i + 0.5)) / 5, 0); g.box(q[0], y + 0.48, q[1], 0.1, 1.5, 0.04, a, C.steelL, PL); }
}
export function cone(g, x, y, z) { g.box(x, y, z, 0.42, 0.42, 0.04, 0, C.black, PL); g.cyl(x, y + 0.04, z, 0.17, 0.03, 0.62, 7, C.orange, PL); g.cyl(x, y + 0.3, z, 0.112, 0.08, 0.14, 7, C.white, PL, { noTop: true }); }

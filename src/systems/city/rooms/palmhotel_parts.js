// מלון הדקל — החלקים שאין בערכה: קשתות, דקל גבוה, נברשת, אקווריום עם דגים, ונוף מצויר של הלגונה והבריכה לפי שעת המשחק.
// הכול בחומרים של הערכה (kit_mat) ובמסכים שלה — בלי חומר או שיידר חדש.
import { m as km } from './kit_mat.js';

// הצבע נשמר בבית אחד, וקצוות משופעים מוארים ב-6% — לבן מלא "מתגלגל" לשחור. לכן כל צבע (חוץ מזוהר) נחתך ל-0xee
const cut = (c) => '#' + [1, 3, 5].map((i) => Math.min(238, parseInt(c.slice(i, i + 2), 16)).toString(16).padStart(2, '0')).join('');
export const m = (t, c = '#ffffff', o = null) => km(t, o && o.glow >= 0.8 ? c : cut(c), o);
export const C = {
  gold: m('metal', '#b98f4c', { gloss: 0.95 }), goldF: m('flat', '#bb9354', { gloss: 0.8 }), turq: m('flat', '#3c8781', { gloss: 0.4 }), turqD: m('flat', '#25524f', { gloss: 0.4 }), turqM: m('marble', '#5b9d96', { gloss: 0.8 }),
  sand: m('plaster', '#e3d4b8'), cream: m('marble', '#ebdfca', { gloss: 0.5 }), stone: m('marble', '#cdbb9b', { gloss: 0.5 }), white: m('flat', '#ecebe5', { gloss: 0.3 }), wal: m('veneer', '#5f4330', { gloss: 0.3 }), oak: m('veneer', '#a58562', { gloss: 0.3 }), dark: m('flat', '#23292e'),
  warm: m('flat', '#ffe0a0', { glow: 1 }), globe: m('flat', '#fff0cf', { glow: 1 }), chrome: m('metal', '#e0e4e7', { gloss: 0.9 }),
};
/** שטיח חלק עם מסגרת כפולה */
export const rug = (K, x, z, w, d, c = '#3d6f6d', b = '#c4a673') => { K.G.at(0, 0, 0, 0); [[0, b], [0.1, c], [0.2, b], [0.24, c]].forEach(([e, q], i) => K.G.flat(x - w / 2 + e, z - d / 2 + e, x + w / 2 - e, z + d / 2 - e, 0.012 + i * 0.003, m('carpet', q), true)); };
/** חלון ויטראז' מופשט (גלים, קרניים ומעוינים) בתוך חלון של הערכה */
export const stained = (K, p, w, h, y, v = 0) => K.sign({ x: p.x, z: p.z, y, w, h, yaw: p.yaw, glow: 1, px: 190, key: 'palm-glass' + v, draw: (g, W, H) => {
  const cs = ['#2f8f9a', '#e2b65a', '#7fc3bd', '#b8564e', '#3a5f94', '#f0dfae', '#4f9a6a']; g.fillStyle = '#1c2226'; g.fillRect(0, 0, W, H); const nx = 5, ny = 9, a = W / nx, b = H / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = i * a, y0 = j * b, k = (Math.abs(i - 2) + (j + v) * 2) % cs.length; [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]].forEach(([p0, q0, p1, q1], n) => { g.fillStyle = cs[(k + n * 2) % cs.length]; g.beginPath(); g.moveTo(x + a / 2, y0 + b / 2); g.lineTo(x + p0 * a, y0 + q0 * b); g.lineTo(x + p1 * a, y0 + q1 * b); g.closePath(); g.fill(); g.strokeStyle = '#1c2226'; g.lineWidth = 2.2; g.stroke(); }); }
  g.fillStyle = '#f3e2ac'; g.strokeStyle = '#1c2226'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H * 0.3, W * 0.24, 0, 6.3); g.fill(); g.stroke(); for (let i = 0; i < 12; i++) { const t = i * 0.5236; g.beginPath(); g.moveTo(W / 2, H * 0.3); g.lineTo(W / 2 + Math.cos(t) * W * 0.24, H * 0.3 + Math.sin(t) * W * 0.24); g.stroke(); } g.fillStyle = '#d99a3c'; g.beginPath(); g.arc(W / 2, H * 0.3, W * 0.08, 0, 6.3); g.fill(); g.stroke();
} });
/** מרובע דו־צדדי (עלים, סנפירים) */
export function dbl(g, a, b, c, d, n, mt, tint = 1) { const uv = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]; g.quad(a, b, c, d, n, mt, uv, 1, tint); g.quad(d, c, b, a, [-n[0], -n[1], -n[2]], mt, uv, 1, tint * 0.86); }

/** קשת: לוח קיר מ-x0 עד x1 (מקומי), פתח מקושת שמתחיל ב-spring ועולה rise, ועד top. z — מרכז, dep — עובי. trim — פס זהב על השפה */
export function arch(g, x0, x1, spring, rise, top, z, dep, mat, o = {}) {
  const n = o.seg || 14, a = (x1 - x0) / 2, cx = (x0 + x1) / 2, P = []; for (let i = 0; i <= n; i++) { const t = Math.PI - (i / n) * Math.PI; P.push([cx + Math.cos(t) * a, spring + Math.sin(t) * rise]); }
  const f = z - dep / 2, b = z + dep / 2, inn = o.inner || mat;
  for (let i = 0; i < n; i++) {
    const [xa, ya] = P[i], [xb, yb] = P[i + 1], L = Math.hypot(xb - xa, yb - ya) || 1;
    g.quad([xb, yb, f], [xa, ya, f], [xa, top, f], [xb, top, f], [0, 0, -1], mat, [[xb, yb], [xa, ya], [xa, top], [xb, top]]);
    g.quad([xa, ya, b], [xb, yb, b], [xb, top, b], [xa, top, b], [0, 0, 1], mat, [[xa, ya], [xb, yb], [xb, top], [xa, top]]);
    g.quad([xa, ya, f], [xb, yb, f], [xb, yb, b], [xa, ya, b], [(yb - ya) / L, -(xb - xa) / L, 0], inn, [[0, i * 0.3], [0, i * 0.3 + 0.3], [dep, i * 0.3 + 0.3], [dep, i * 0.3]], 0.9);
    if (o.trim) for (const s of o.back === false ? [f - 0.015] : [f - 0.015, b + 0.015]) g.rod([xa, ya, s], [xb, yb, s], o.tr || 0.045, o.trim, 5);
  }
}

/** דקל בעציץ: h — גובה הכתר, r — אורך הכפות */
export function palmTree(K, x, z, o = {}) {
  const h = o.h || 3.6, r = o.r || 1.5, nf = o.n || 11, seed = (x * 7.3 + z * 3.1) % 6.28, pr = o.pot || 0.44;
  return K.put([x, z, seed], pr * 2, pr * 2, 0.7, (g) => {
    g.cyl(0, 0, 0, pr * 0.78, pr, 0.58, C.stone, 18, { top: m('concrete', '#4a3626') }); g.cyl(0, 0.44, 0, pr * 1.0, pr * 1.06, 0.12, C.turqM, 18, { noTop: true }); g.cyl(0, 0.56, 0, pr * 1.06, pr * 1.06, 0.03, C.gold, 18, { noTop: true }); g.cyl(0, 0, 0, pr * 0.84, pr * 0.8, 0.07, C.gold, 18);
    const bark = m('slats', '#8f7354'), bark2 = m('flat', '#6a523a'), S = 8, bend = o.bend ?? 0.22, px = (t) => Math.sin(t * 1.5) * bend; // גזע עם טבעות
    for (let i = 0; i < S; i++) { const t0 = i / S, y0 = 0.52 + (h - 0.52) * t0, y1 = 0.52 + (h - 0.52) * ((i + 1) / S), w = 0.13 - 0.045 * t0; g.cyl(px(t0 + 0.5 / S), y0, 0, w, w * 0.86, y1 - y0, bark, 9, { noTop: true }); g.cyl(px(t0 + 0.5 / S), y1 - 0.05, 0, w * 1.02, w * 1.16, 0.05, bark2, 9); }
    const tx = px(1), greens = ['#4a7345', '#5b8350', '#3a603b', '#6a8d55'].map((c) => m('flat', c, { gloss: 0.12 })), rib = m('flat', '#8aa04c');
    for (let q = 0; q < 6; q++) { const a = q * 1.05; g.ball(tx + Math.cos(a) * 0.13, h - 0.12, Math.sin(a) * 0.13, 0.055, 0.07, 0.055, m('flat', '#a8642a'), 6, 4); }
    for (let f = 0; f < nf; f++) {
      const a = f * 2.39996, up = 0.28 + 0.75 * ((f * 5) % nf) / nf, c = Math.cos(a), s = Math.sin(a), R = r * (0.86 + 0.2 * ((f * 3) % 5) / 5), mt = greens[f % 4], at = (t) => [tx + c * R * t * (1 - 0.12 * t), h + R * (up * 1.25 * t - 1.05 * t * t), s * R * t * (1 - 0.12 * t)];
      let p = at(0); for (let k = 1; k <= 5; k++) { const q = at(k / 5); g.rod(p, q, 0.014 * (1.2 - k / 6), rib, 4); p = q; }
      for (let k = 1; k <= 9; k++) { // עלעלים בשני הצדדים, נוטים החוצה ולמטה
        const t = k / 9.4, b0 = at(t - 0.055), b1 = at(t + 0.03), L = R * 0.36 * Math.sin(Math.min(1, t * 1.25 + 0.12) * 2.6), dr = L * 0.42;
        for (const e of [-1, 1]) { const ex = -s * e * L * 0.82 + c * L * 0.55, ez = c * e * L * 0.82 + s * L * 0.55; dbl(g, b0, b1, [b1[0] + ex, b1[1] - dr, b1[2] + ez], [b1[0] + ex * 0.96 - c * 0.02, b1[1] - dr - 0.01, b1[2] + ez * 0.96 - s * 0.02], [0, 1, 0], mt, 0.72 + 0.3 * t); }
      }
    }
  }, { a: 0.5 });
}

/** נברשת: שתי טבעות זהב עם כדורי אור, תלויה מהתקרה */
export function chandelier(K, x, y, z, r, top) {
  K.put([x, z, 0], 0, 0, 0, (g) => {
    g.cyl(0, top - 0.06, 0, 0.16, 0.2, 0.06, C.gold, 12); g.rod([0, y + 0.75, 0], [0, top, 0], 0.018, C.gold, 5); g.ball(0, y + 0.72, 0, 0.1, 0.14, 0.1, C.gold, 10, 6);
    for (const [R, dy, n, b] of [[r, 0, 12, 0.095], [r * 0.55, -0.32, 7, 0.085]]) {
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832, c = ((i + 1) / 20) * 6.2832; g.rod([Math.cos(a) * R, y + dy, Math.sin(a) * R], [Math.cos(c) * R, y + dy, Math.sin(c) * R], 0.032, C.gold, 5); }
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, X = Math.cos(a) * R, Z = Math.sin(a) * R; g.cyl(X, y + dy + 0.02, Z, 0.03, 0.055, 0.06, C.gold, 7); g.ball(X, y + dy + 0.15, Z, b, b, b, C.globe, 9, 6); }
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.4; g.rod([Math.cos(a) * R, y + dy, Math.sin(a) * R], [0, y + 0.66, 0], 0.01, C.gold, 4); }
    }
    g.ball(0, y - 0.38, 0, 0.16, 0.2, 0.16, C.globe, 10, 7); g.rod([0, y - 0.3, 0], [0, y + 0.7, 0], 0.012, C.gold, 4);
  });
}

/** דלתות מעלית על קיר (מקום מ-K.wall) */
export function liftDoor(K, p, o = {}) {
  K.put(p, 0, 0, 0, (g) => {
    const st = m('metal', o.color || '#c2ad82', { gloss: 0.9 }); g.box(0, 0, 0, 1.5, 2.45, 0.1, C.turqM); g.box(0, 0, -0.03, 1.24, 2.26, 0.1, C.gold); for (const s of [-1, 1]) { g.box(s * 0.275, 0.02, -0.07, 0.54, 2.16, 0.05, st, { bev: 0.01 }); g.box(s * 0.275, 0.9, -0.1, 0.3, 0.5, 0.01, C.turqD); g.box(s * 0.275, 0.94, -0.107, 0.24, 0.42, 0.01, st); }
    g.box(0, 2.24, -0.06, 0.5, 0.15, 0.06, C.dark, { bottom: true }); g.box(0, 2.28, -0.095, 0.3, 0.07, 0.01, C.warm); g.box(0.92, 1.05, -0.02, 0.12, 0.26, 0.04, C.gold, { bev: 0.01 }); g.cyl(0.92, 1.14, -0.045, 0.025, 0.025, 0.05, C.warm, 8);
  });
}

// ---------- האקווריום ----------
export const TANK = { x0: -4.4, x1: 4.4, y0: 0.8, y1: 3.95, z0: -21.88, z1: -20.5 };
const FISH = [ // מין, מסלול: מרכז x,y,z · רוחב · עומק · מהירות · פאזה · גודל
  ['clown', -2.1, 1.75, -21.05, 1.5, 0.3, 0.5, 0, 0.15], ['tang', 1.6, 2.5, -21.15, 2.2, 0.35, 0.36, 2, 0.19], ['gold', 0.2, 3.15, -21.2, 3.2, 0.32, 0.3, 4, 0.2], ['school', -0.6, 2.1, -21.4, 2.9, 0.3, 0.42, 1, 0.1],
  ['school2', 1.4, 3.35, -21.35, 2.4, 0.3, 0.38, 5, 0.09], ['angel', -2.6, 2.75, -21.1, 1.2, 0.25, 0.28, 3, 0.2], ['big', 0.4, 1.7, -21.45, 3.1, 0.2, 0.17, 2.5, 0.34],
];
const G4 = { glow: 0.42 };
function fishGeo(g, kind, s) {
  const one = (ox, oy, oz, k, body, fin, o = {}) => {
    const B = m('flat', body, G4), F = m('flat', fin, G4), q = (x, y, z) => [ox + x * k, oy + y * k, oz + z * k], tall = o.tall || 0.55; // הראש אל ‎-z
    g.ball(ox, oy, oz, 0.24 * k, tall * k, 1.0 * k, B, 10, 7);
    dbl(g, q(0, 0, 0.85), q(0, 0.12, 0.9), q(0, 0.62, 1.62), q(0, 0.1, 1.38), [1, 0, 0], F); dbl(g, q(0, 0, 0.85), q(0, -0.12, 0.9), q(0, -0.62, 1.62), q(0, -0.1, 1.38), [1, 0, 0], F); // זנב
    dbl(g, q(0, tall * 0.82, -0.5), q(0, tall * 0.8, 0.55), q(0, tall * (o.fin || 1.5), 0.75), q(0, tall * (o.fin || 1.5) * 1.02, 0.1), [1, 0, 0], F); dbl(g, q(0, -tall * 0.82, -0.1), q(0, -tall * 0.75, 0.6), q(0, -tall * (o.fin || 1.45), 0.8), q(0, -tall * (o.fin || 1.45), 0.35), [1, 0, 0], F);
    for (const e of [-1, 1]) { dbl(g, q(e * 0.2, -0.05, -0.25), q(e * 0.2, -0.22, -0.05), q(e * 0.52, -0.3, 0.3), q(e * 0.5, -0.12, 0.25), [0, 1, 0], F); g.ball(ox + e * 0.17 * k, oy + 0.12 * k, oz - 0.68 * k, 0.07 * k, 0.1 * k, 0.1 * k, m('flat', '#f7f7f2', G4), 6, 4); g.ball(ox + e * 0.21 * k, oy + 0.12 * k, oz - 0.7 * k, 0.05 * k, 0.06 * k, 0.06 * k, C.dark, 6, 4); }
    for (const [z, w] of o.bands || []) { const c = Math.sqrt(Math.max(0, 1 - z * z)); g.ball(ox, oy, oz + z * k, 0.24 * k * c * 1.07, tall * k * c * 1.05, w * k, m('flat', o.band || '#ffffff', G4), 10, 5); }
  };
  if (kind === 'clown') { one(0, 0, 0, s, '#f2701d', '#f2701d', { bands: [[-0.48, 0.09], [0.12, 0.1], [0.72, 0.07]] }); one(0.12, -0.2, 0.5, s * 0.8, '#f2701d', '#f2701d', { bands: [[-0.48, 0.09], [0.12, 0.1]] }); }
  else if (kind === 'tang') one(0, 0, 0, s, '#2456c8', '#f5cf2f', { tall: 0.66, bands: [[-0.2, 0.06]], band: '#101c4a' });
  else if (kind === 'gold') one(0, 0, 0, s, '#f7c93b', '#f2a51d', { tall: 0.6 });
  else if (kind === 'angel') one(0, 0, 0, s, '#f3efe0', '#e8c65a', { tall: 0.8, fin: 1.9, bands: [[-0.4, 0.07], [0.25, 0.09]], band: '#22303c' });
  else if (kind === 'big') one(0, 0, 0, s, '#3d8f86', '#1f6b70', { tall: 0.5, bands: [[-0.1, 0.06], [0.4, 0.05]], band: '#bfe6cf' });
  else { const c = kind === 'school' ? ['#bfe9f2', '#7fc4dc'] : ['#ff8f7a', '#ffc2a6']; for (const [x, y, z] of [[0, 0, 0], [0.1, 0.2, 0.42], [-0.12, -0.17, 0.36], [0.05, 0.05, 0.85], [-0.08, 0.3, 1.0], [0.1, -0.22, 0.95]]) one(x, y, z, s, c[0], c[1], { tall: 0.42 }); }
}
export function aquarium(K) {
  const T = TANK, w = T.x1 - T.x0, cz = (T.z0 + T.z1) / 2, d = T.z1 - T.z0;
  K.put([0, 0, 0], 0, 0, 0, (g) => {
    g.box(0, 0.1, cz, w + 0.7, T.y0 - 0.2, d + 0.3, C.cream, { back: m('slats', '#3c8781', { gloss: 0.3 }) }); g.box(0, 0, cz, w + 0.6, 0.1, d + 0.22, C.goldF); g.box(0, T.y0 - 0.1, cz, w + 0.84, 0.1, d + 0.46, C.cream, { bev: 0.03 }); g.box(0, T.y0 - 0.14, cz, w + 0.74, 0.04, d + 0.36, C.goldF, { bottom: true });
    g.box(0, T.y1, cz, w + 0.8, 0.22, d + 0.34, C.cream, { bottom: true, bev: 0.03 }); g.box(0, T.y1 - 0.02, T.z1 + 0.03, w, 0.05, 0.06, m('flat', '#d8fbff', { glow: 1 }), { bottom: true }); for (const s of [-1, 1]) g.box(s * (w / 2 + 0.16), T.y0, cz, 0.32, T.y1 - T.y0, d + 0.2, C.cream); for (const s of [-1, 1]) g.box(s * (w / 2 + 0.02), T.y0, T.z1 + 0.08, 0.06, T.y1 - T.y0, 0.06, C.gold);
    // המים: רצפת חול, צדדים וגג בכחול זוהר
    const wat = m('flat', '#1b6480', { glow: 0.5 }), top = m('flat', '#8fd2dc', { glow: 0.75 }), sand = m('plaster', '#efd9a4', { glow: 0.4 });
    for (const s of [-1, 1]) { const x = s * (w / 2 - 0.01), a = s < 0 ? [T.z1, T.z0] : [T.z0, T.z1]; g.quad([x, T.y0, a[0]], [x, T.y0, a[1]], [x, T.y1, a[1]], [x, T.y1, a[0]], [-s, 0, 0], wat, [[0, 0], [1, 0], [1, 3], [0, 3]]); }
    g.flat(T.x0, T.z0, T.x1, T.z1, T.y1 - 0.03, top, false); for (let i = 0; i < 22; i++) { const x0 = T.x0 + (i * w) / 22, x1 = T.x0 + ((i + 1) * w) / 22, y = (k) => T.y0 + 0.1 + 0.09 * Math.sin(k * 1.1) + 0.05 * Math.sin(k * 2.7), a = y(i), b = y(i + 1); g.quad([x0, a, T.z1], [x1, b, T.z1], [x1, b + 0.16, T.z0], [x0, a + 0.16, T.z0], [0, 1, 0.1], sand, [[x0, 0], [x1, 0], [x1, 1.4], [x0, 1.4]]); g.quad([x0, T.y0, T.z1 - 0.01], [x1, T.y0, T.z1 - 0.01], [x1, b, T.z1 - 0.01], [x0, a, T.z1 - 0.01], [0, 0, 1], sand, [[x0, 0], [x1, 0], [x1, 0.2], [x0, 0.2]]); }
    // סלעים, אלמוגים ואצות
    const rock = m('stone', '#7d7a86', { glow: 0.22, scale: 0.5 }), R = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
    [[-3.5, 0.55, 0.5], [-2.9, 0.34, 0.3], [-1.0, 0.3, 0.24], [2.5, 0.62, 0.62], [3.3, 0.44, 0.4], [3.75, 0.7, 0.9], [0.9, 0.24, 0.2], [-3.95, 0.4, 0.85]].forEach(([x, r, h], i) => g.ball(x, T.y0 + 0.12 + h * 0.3, T.z0 + 0.45 + (i % 3) * 0.12, r, h, 0.34, rock, 9, 6));
    const coral = (x, z, y, c, s, n) => { const mt = m('flat', c, { glow: 0.5 }); for (let i = 0; i < n; i++) { const a = i * 2.4, l = s * (0.7 + R(i + x) * 0.6), p = [x, y, z], q = [x + Math.cos(a) * l * 0.35, y + l * 0.6, z + Math.sin(a) * 0.12], e = [q[0] + Math.cos(a) * l * 0.28, q[1] + l * 0.5, q[2]], f = [q[0] - Math.cos(a + 1) * l * 0.2, q[1] + l * 0.42, q[2] + 0.05]; g.rod(p, q, 0.035 * s + 0.012, mt, 5); g.rod(q, e, 0.026 * s + 0.01, mt, 5); g.rod(q, f, 0.024 * s + 0.01, mt, 5); g.ball(...e, 0.04 * s + 0.012, 0.04 * s + 0.012, 0.04 * s + 0.012, mt, 6, 4); g.ball(...f, 0.036 * s + 0.012, 0.036 * s + 0.012, 0.036 * s + 0.012, mt, 6, 4); } };
    coral(-3.2, -21.2, 1.25, '#ff6f7d', 0.95, 7); coral(-2.5, -20.95, 0.92, '#ffb03a', 0.6, 6); coral(2.6, -21.25, 1.4, '#c86be0', 0.8, 7); coral(3.5, -20.95, 1.1, '#ff8a4a', 0.9, 7); coral(1.0, -21.0, 0.95, '#ff6f9f', 0.55, 6); coral(-0.9, -21.1, 1.0, '#7ee0a8', 0.6, 6);
    for (const [x, z, h, n] of [[-1.8, -21.5, 1.7, 7], [0.2, -21.6, 1.2, 6], [1.8, -21.6, 2.0, 7], [4.1, -21.3, 1.5, 5], [-4.1, -21.1, 1.9, 5]]) for (let i = 0; i < n; i++) { const mt = m('flat', i % 2 ? '#3fae5c' : '#66c65a', { glow: 0.35 }), ox = x + (i - n / 2) * 0.075, H = h * (0.6 + R(i * 3 + x) * 0.45); let p = [ox, T.y0 + 0.12]; for (let k = 1; k <= 5; k++) { const t = k / 5, q = [ox + Math.sin(t * 4 + i) * 0.09 * t * 2, T.y0 + 0.12 + H * t], ww = 0.034 * (1.1 - t); g.quad([p[0] - ww, p[1], z], [p[0] + ww, p[1], z], [q[0] + ww * 0.8, q[1], z], [q[0] - ww * 0.8, q[1], z], [0, 0, 1], mt, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 1, 0.7 + t * 0.4); p = q; } }
    g.box(-0.1, T.y0 + 0.1, -21.35, 0.5, 0.3, 0.34, m('veneer', '#7a4a26', { glow: 0.2 }), { bev: 0.08 }); g.box(-0.1, T.y0 + 0.24, -21.35, 0.52, 0.04, 0.36, m('flat', '#e8bb4a', { glow: 0.5 })); // תיבת אוצר קטנה
  });
  K.solid(0, cz, w + 0.8, d + 0.4, 0, 4, {});
  K.sign({ x: 0, z: T.z0 + 0.02, y: T.y0, w, h: T.y1 - T.y0, yaw: Math.PI, glow: 1, px: 900, key: 'palm-tank', draw: reef });
  K.glass(0, T.y0, T.z1 + 0.06, w, T.y1 - T.y0, 0);
  FISH.forEach((f, i) => K.prop('fish' + i, [f[1], f[3], Math.PI / 2], (g) => fishGeo(g, f[0], f[8]), { y: f[2] }));
  for (const [i, x] of [[0, -3.4], [1, 2.1]]) K.prop('bub' + i, [x, -21.2, 0], (g) => { const b = m('flat', '#e8fdff', { glow: 0.8 }); for (let k = 0; k < 9; k++) g.ball(Math.sin(k * 2.3) * 0.08, k * 0.32, Math.cos(k * 1.7) * 0.06, 0.02 + (k % 3) * 0.009, 0.02 + (k % 3) * 0.009, 0.02 + (k % 3) * 0.009, b, 6, 4); }, { y: T.y0 + 0.15 });
}
/** תנועת הדגים (בכל פריים, רק כשהם נראים). feed — 0..1 כמה הם נמשכים אל האוכל */
export function swim(R, t, feed) {
  if (!R.props.fish0 || !R.props.fish0.visible) return;
  FISH.forEach((f, i) => {
    const p = R.props['fish' + i], w = f[6] * (1 + feed * 0.9), a = (p.userData.a = (p.userData.a ?? f[7]) + w * Math.min(0.1, Math.max(0, t - (p.userData.t ?? t)))); p.userData.t = t;
    const sx = f[4] * (1 - feed * 0.72), cx = f[1] * (1 - feed * 0.85), x = cx + Math.cos(a) * sx, z = f[3] + Math.sin(a) * f[5], vx = -Math.sin(a) * sx, vz = Math.cos(a) * f[5];
    p.position.set(Math.max(-3.9, Math.min(3.9, x)), f[2] + Math.sin(a * 1.7 + i) * 0.16 + (3.3 - f[2]) * feed * (f[0] === 'big' ? 0.35 : 0.8), z); p.rotation.y = -(Math.atan2(vx, -vz) + Math.sin(t * 7 + i * 2) * 0.13);
  });
  for (let i = 0; i < 2; i++) R.props['bub' + i].position.y = TANK.y0 + 0.12 + ((t * 0.42 + i * 0.13) % 0.32);
}
function reef(g, w, h) {
  const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#7fd0da'); l.addColorStop(0.25, '#3a93aa'); l.addColorStop(0.7, '#1c5f80'); l.addColorStop(1, '#123f5c'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { const x = w * (0.04 + i * 0.12), k = 0.05 + (i % 3) * 0.03; const q = g.createLinearGradient(0, 0, 0, h * 0.85); q.addColorStop(0, `rgba(225,255,255,${0.12 + k})`); q.addColorStop(1, 'rgba(225,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * k, 0); g.lineTo(x + w * (k + 0.09), h); g.lineTo(x + w * 0.03, h); g.fill(); }
  for (const [c, y, s] of [['rgba(12,86,122,.55)', 0.66, 3.1], ['rgba(8,62,94,.7)', 0.79, 5.3]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (y + 0.07 * Math.sin((x / w) * 6.3 * s + y * 9) * Math.sin((x / w) * 11 + 1))); g.lineTo(w, h); g.fill(); }
  g.fillStyle = 'rgba(200,240,250,.35)'; for (let i = 0; i < 26; i++) { const x = w * (0.18 + 0.022 * i + 0.02 * Math.sin(i * 5)), y = h * (0.33 + 0.06 * Math.sin(i * 1.7)); g.beginPath(); g.ellipse(x, y, 7, 2.6, 0, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 12, y - 3); g.lineTo(x + 12, y + 3); g.fill(); }
}

// ---------- הנוף: שלושה לוחות סביב החלון, מצוירים לפי שעת המשחק ----------
const HALF = 0.655; // חצי זווית של לוח (37.5°)
// הערכה מציירת מחדש מסך רק עד 14 מ' ממרכזו; נוף רואים גם מקצה האולם, ולכן אחרי הבנייה המרחק נמדד מ-near — הנקודה שממנה מביטים
const VIEWS = [];
const view = (K, near, o) => { VIEWS.push({ d: K.screen({ ...o, fps: 0.04, id: 'view' }), near }); };
/** ב-start: עוברים למרחק מנקודת המבט */
export function viewsReady() { for (const { d, near } of VIEWS.splice(0)) { d.x = near[0]; d.z = near[1]; } }
/** kind: 'lagoon' (מקומה גבוהה: האי, הגשר האדום והעיר) | 'pool' (מהקרקע: הבריכה, השמשיות והלגונה) */
export function panorama(K, { x, z, yaw, r, y0, h, kind, near, px = 560 }) {
  for (const i of [-1, 0, 1]) { const a = yaw + i * 2 * HALF; view(K, near, { x: x + Math.sin(a) * r, z: z - Math.cos(a) * r, y: y0, w: 2 * r * Math.tan(HALF) + 0.04, h, yaw: a + Math.PI, px, draw: vista(kind, i * 2 * HALF, (1.6 - y0) / h, HALF) }); }
}
/** לוח נוף אחד ושטוח מאחורי קיר חלונות: x,z — אמצע הלוח, yaw — כיוון המבט החוצה, dist — מאיזה מרחק הפרספקטיבה נכונה */
export function outlook(K, { x, z, yaw, w, y0 = -0.6, h = 6, kind = 'court', c = 0, dist = 7, near, px = 900 }) { view(K, near, { x, z, y: y0, w, h, yaw: yaw + Math.PI, px, draw: vista(kind, c, (1.6 - y0) / h, Math.atan(w / 2 / dist)) }); }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`, hx = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const rnd = (i) => { const v = Math.sin(i * 91.17 + 3.1) * 43758.5453; return v - Math.floor(v); };
function vista(kind, c, eye, HALF) {
  return (g, w, h, t, R) => {
    const tod = R && R.tod ? R.tod() : 12, N = tod < 5 || tod > 20 ? 1 : tod < 6.6 ? (6.6 - tod) / 1.6 : tod > 18.4 ? (tod - 18.4) / 1.6 : 0, S = Math.max(0, 1 - Math.abs(tod - 18.6) / 1.5, 1 - Math.abs(tod - 6.2) / 1.2);
    const k = w / 2 / Math.tan(HALF), hy = h * (1 - eye), X = (az) => w / 2 + Math.tan(az - c) * k, Y = (el, az = c) => hy - (Math.tan(el) * k) / Math.max(0.2, Math.cos(az - c)), see = (az, m2 = 0.12) => Math.abs(az - c) < HALF + m2;
    const T = (day, dusk, night) => mix(mix(hx(day), hx(dusk), S * 0.8), hx(night), N), px = (el, az) => (el * k) / Math.max(0.2, Math.cos(az - c)), lit = (az, el, col, r) => { if (N < 0.25 || !see(az)) return; g.fillStyle = col; g.globalAlpha = Math.min(1, N * 1.3); g.beginPath(); g.arc(X(az), Y(el, az), r, 0, 6.3); g.fill(); g.globalAlpha = 1; };
    const poly = (P, col) => { g.fillStyle = col; g.beginPath(); P.forEach(([a, e], i) => (i ? g.lineTo(X(a), Y(e, a)) : g.moveTo(X(a), Y(e, a)))); g.closePath(); g.fill(); };
    // שמיים, כוכבים, שמש או ירח, עננים
    let q = g.createLinearGradient(0, 0, 0, hy); q.addColorStop(0, rgb(T('#3f93d8', '#4a6fa8', '#070d22'))); q.addColorStop(0.6, rgb(T('#8cc8ee', '#f0a878', '#101b38'))); q.addColorStop(1, rgb(T('#dff1f8', '#ffd59a', '#22304e'))); g.fillStyle = q; g.fillRect(0, 0, w, hy + 2);
    if (N > 0.4) { g.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) { g.globalAlpha = N * (0.3 + rnd(i) * 0.6); g.fillRect(rnd(i + c * 9) * w, rnd(i * 3 + 1) * hy * 0.8, 1.6, 1.6); } g.globalAlpha = 1; }
    { const az = N > 0.5 ? 0.62 : -0.55, el = N > 0.5 ? 0.42 : S > 0.2 ? 0.09 : 0.62; if (see(az, 0.4) && Math.abs(az - c) < 1.2) { const x = X(az), y = Y(el, az), rr = k * (N > 0.5 ? 0.028 : 0.034), G = g.createRadialGradient(x, y, 0, x, y, rr * 9); G.addColorStop(0, N > 0.5 ? 'rgba(210,225,255,.35)' : 'rgba(255,240,190,.75)'); G.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = G; g.fillRect(x - rr * 9, y - rr * 9, rr * 18, rr * 18); g.fillStyle = N > 0.5 ? '#eef3ff' : '#fff8dc'; g.beginPath(); g.arc(x, y, rr, 0, 6.3); g.fill(); } }
    for (let i = 0; i < 9; i++) { const az = -1.8 + i * 0.44, el = 0.2 + rnd(i) * 0.26; if (!see(az, 0.45) || Math.abs(az - c) > 1.25) continue; for (let j = 0; j < 6; j++) { g.fillStyle = rgb(T('#ffffff', '#ffd9c0', '#2a3654'), 0.34); g.beginPath(); g.ellipse(X(az) + (j - 2.5) * k * 0.05, Y(el, az) - Math.sin(j) * k * 0.012, k * (0.05 + rnd(i * 7 + j) * 0.035), k * (0.016 + rnd(j + i) * 0.012), 0, 0, 6.3); g.fill(); } }
    // העיר ממול: שני קווי בניינים, ומגדל הרקיע
    for (const [row, col0, hi, n] of [[0, T('#a9c0d2', '#c69a96', '#1a2440'), 0.085, 74], [1, T('#8ba6bb', '#a67d84', '#131b33'), 0.055, 90]]) for (let i = 0; i < n; i++) { const az = -1.95 + (i / n) * 3.0, ww = 0.03 + rnd(i * 5 + row) * 0.022, H = hi * (0.35 + rnd(i * 3 + row * 50) * (0.35 + 0.65 * Math.exp(-((az + 0.35) ** 2) * 5))); if (!see(az, 0.06)) continue; const x0 = X(az), x1 = X(az + ww), y = Y(H, az); g.fillStyle = rgb(mix(col0, [255, 255, 255], (i % 4) * 0.035 * (1 - N))); g.fillRect(x0, y, x1 - x0 + 1, hy - y + 2); if (N > 0.3) { g.fillStyle = `rgba(255,214,138,${0.75 * N})`; for (let u = x0 + 2; u < x1 - 2; u += 4) for (let v = y + 3; v < hy - 2; v += 5) if (rnd(u * 7 + v * 3 + i) > 0.62) g.fillRect(u, v, 1.7, 2); } else { g.fillStyle = 'rgba(255,255,255,.14)'; for (let v = y + 3; v < hy - 2; v += 5) g.fillRect(x0 + 1.5, v, x1 - x0 - 3, 1.4); } }
    { const a = -0.38, col = rgb(T('#7e9cb6', '#94707c', '#17213c')); poly([[a - 0.017, 0], [a - 0.011, 0.12], [a - 0.006, 0.175], [a - 0.0012, 0.2], [a, 0.235], [a + 0.0012, 0.2], [a + 0.006, 0.175], [a + 0.011, 0.12], [a + 0.017, 0]], col); lit(a, 0.236, '#ff6a5a', 2.6); for (let i = 1; i < 12; i++) lit(a, 0.014 * i, '#ffe2a0', 1.5); }
    // המים
    q = g.createLinearGradient(0, hy, 0, h); q.addColorStop(0, rgb(T('#76aec0', '#d79a86', '#16233f'))); q.addColorStop(0.18, rgb(T('#3f98a8', '#7d8fa6', '#12243f'))); q.addColorStop(1, rgb(T('#48a3a0', '#4b8d95', '#0c2436'))); g.fillStyle = q; g.fillRect(0, hy, w, h - hy);
    for (let i = 0; i < 90; i++) { const d = Math.pow(rnd(i + 11), 2.2), y = hy + 3 + d * (h - hy) * 0.8, x = rnd(i * 5 + c * 3) * w, l = 8 + d * 46; g.fillStyle = `rgba(255,255,255,${(0.1 + 0.18 * (1 - d)) * (1 - N * 0.55)})`; g.fillRect(x, y, l, 1 + d * 2.2); }
    // הגשר האדום
    { const red = rgb(T('#cf3b2c', '#a83a34', '#4a1c20')), a0 = 0.42, a1 = 1.28, D = (a) => 0.02 + 0.016 * Math.sin(((a - a0) / (a1 - a0)) * Math.PI), tw = [0.63, 1.06], line = (P, lw) => { g.strokeStyle = red; g.lineWidth = lw; g.beginPath(); let on = false; for (const [a, e] of P) { if (Math.abs(a - c) > 1.1) { on = false; continue; } if (on) g.lineTo(X(a), Y(e, a)); else g.moveTo(X(a), Y(e, a)); on = true; } g.stroke(); };
      const A = []; for (let i = 0; i <= 40; i++) A.push(a0 + ((a1 - a0) * i) / 40); line(A.map((a) => [a, D(a)]), k * 0.008); const cab = (a) => (a < tw[0] ? 0.125 * ((a - a0) / (tw[0] - a0)) ** 1.4 + 0.02 : a > tw[1] ? 0.125 * ((a1 - a) / (a1 - tw[1])) ** 1.4 + 0.02 : 0.045 + 0.1 * ((a - (tw[0] + tw[1]) / 2) / ((tw[1] - tw[0]) / 2)) ** 2); line(A.map((a) => [a, cab(a)]), k * 0.0045); for (const a of A) if (see(a)) { g.fillStyle = red; g.fillRect(X(a), Y(cab(a), a), 1.2, Y(D(a), a) - Y(cab(a), a)); }
      for (const a of tw) if (see(a)) { g.fillStyle = red; for (const s of [-1, 1]) g.fillRect(X(a) + s * k * 0.009 - k * 0.003, Y(0.152, a), k * 0.006, Y(-0.004, a) - Y(0.152, a)); for (const e of [0.06, 0.1, 0.145]) g.fillRect(X(a) - k * 0.011, Y(e, a), k * 0.022, k * 0.006); lit(a, 0.156, '#ff5a4a', 2.4); } for (let i = 1; i < 40; i += 2) lit(A[i], D(A[i]) + 0.006, '#ffd890', 1.6); }
    // סירות מפרש
    for (const [a, e, s] of [[-0.72, -0.022, 0.03], [0.2, -0.03, 0.036], [0.95, -0.05, 0.05], [-1.25, -0.035, 0.036]]) if (see(a)) { const x = X(a), y = Y(e, a), z = k * s; g.fillStyle = rgb(T('#ffffff', '#ffe6cf', '#5a6684')); g.beginPath(); g.moveTo(x, y - z); g.lineTo(x, y - z * 0.1); g.lineTo(x + z * 0.45, y - z * 0.1); g.fill(); g.beginPath(); g.moveTo(x - z * 0.06, y - z * 0.85); g.lineTo(x - z * 0.06, y - z * 0.1); g.lineTo(x - z * 0.32, y - z * 0.1); g.fill(); g.fillStyle = rgb(T('#1d3e66', '#2c3a58', '#0c1424')); g.fillRect(x - z * 0.36, y - z * 0.08, z * 0.85, z * 0.12); }
    const tree = (az, e, H) => { const x = X(az), y = Y(e, az), L = px(H, az), tr = rgb(T('#9a7a52', '#7d5c48', '#1c1c28')); g.strokeStyle = tr; g.lineWidth = Math.max(1, L * 0.055); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.05, y - L * 0.5, x + L * 0.02, y - L * 0.8); g.stroke(); g.lineWidth = Math.max(1, L * 0.045); for (let i = 0; i < 9; i++) { const a = Math.PI * (1.06 - (i / 8) * 1.12), dx = Math.cos(a), dy = Math.sin(a); g.strokeStyle = rgb(mix(T('#4c7d48', '#4d6b3c', '#10231f'), [255, 255, 200], (i % 3) * 0.06 * (1 - N))); g.beginPath(); g.moveTo(x + L * 0.02, y - L * 0.8); g.quadraticCurveTo(x + dx * L * 0.26, y - L * (0.86 + dy * 0.2), x + dx * L * 0.42, y - L * (0.62 + dy * 0.2)); g.stroke(); } };
    if (kind === 'lagoon') {
      // האי מלמעלה: כפות הדקל — רצועות חול עם וילות, גינות ומזחים, והשדרה באמצע
      const strip = (e, th, s, seed) => { for (const side of [-1, 1]) { const P = [], Q = []; for (let i = 0; i <= 24; i++) { const a = side * (0.05 + (i / 24) * 1.5), en = Math.min(1, (24 - i) / 3), cur = e * (1 - 0.32 * (i / 24) ** 2); P.push([a, cur + th * 0.5 * en]); Q.push([a, cur - th * 0.5 * en]); } const E = [...P, ...Q.reverse()].filter(([a]) => Math.abs(a - c) < 1.25); if (E.length < 4) continue; poly(E.map(([a, v]) => [a, v - th * 0.16]), rgb(T('#8fcfc6', '#8cb0a8', '#15344a'), 0.8)); poly(E, rgb(T('#decaa0', '#d8b08a', '#2c2f42')));
        for (let i = 1; i < 23; i++) { const a = side * (0.07 + (i / 24) * 1.46), cur = e * (1 - 0.32 * (i / 24) ** 2); if (!see(a, 0.08)) continue; const x = X(a), y = Y(cur, a), z = px(s, a), wall = rgb(T(['#fbf3e4', '#f6dcc4', '#f3ead6'][i % 3], '#e8c0a0', '#39405a')), roof = rgb(T(i % 2 ? '#3c8f89' : '#c07c5c', '#a8705c', '#17324a')); if (i % 4 === 0) { g.fillStyle = rgb(T('#6c9a58', '#6f7f48', '#12281f')); g.beginPath(); g.ellipse(x, y, z * 0.7, z * 0.24, 0, 0, 6.3); g.fill(); tree(a, cur, s * 1.5); continue; } g.fillStyle = 'rgba(20,50,60,.18)'; g.fillRect(x - z * 0.5, y, z * 1.2, z * 0.16); g.fillStyle = wall; g.fillRect(x - z * 0.5, y - z * 0.5, z, z * 0.55); g.fillStyle = roof; g.beginPath(); g.moveTo(x - z * 0.58, y - z * 0.48); g.lineTo(x - z * 0.3, y - z * 0.82); g.lineTo(x + z * 0.3, y - z * 0.82); g.lineTo(x + z * 0.58, y - z * 0.48); g.fill(); g.fillStyle = N > 0.3 ? `rgba(255,214,130,${N})` : 'rgba(60,110,130,.7)'; for (const u of [-0.3, 0.02, 0.28]) g.fillRect(x + u * z, y - z * 0.32, z * 0.13, z * 0.18); if (rnd(i + seed) > 0.55) { g.fillStyle = rgb(T('#3fc9dc', '#4fa9b8', '#1f6f86')); g.fillRect(x - z * 0.25, y + z * 0.12, z * 0.5, z * 0.13); } } } };
      strip(-0.075, 0.016, 0.022, 1); strip(-0.125, 0.026, 0.034, 2); strip(-0.205, 0.04, 0.052, 3); strip(-0.33, 0.062, 0.08, 4);
      { const L = [], Q = []; for (let i = 0; i <= 12; i++) { const e = -0.045 - (i / 12) ** 1.5 * 0.55; L.push([-0.012 + e * 0.16, e]); Q.push([0.012 - e * 0.16, e]); } if (Math.abs(c) < 0.9) { poly([...L.map(([a, e]) => [a * 1.6, e]), ...Q.slice().reverse().map(([a, e]) => [a * 1.6, e])], rgb(T('#8caa72', '#8a9058', '#182b26'))); poly([...L, ...Q.slice().reverse()], rgb(T('#8d959b', '#8a7a78', '#20263a'))); for (let i = 0; i < 9; i++) { const e = -0.07 - (i / 9) ** 1.5 * 0.5, o = 0.018 - e * 0.21; for (const s of [-1, 1]) { tree(s * o, e, 0.028 - e * 0.16); lit(s * o * 0.8, e + 0.02 - e * 0.06, '#ffe0a0', 1.5 - e * 6); } } } }
      // מתחת: הרחבה והבריכה של המלון
      poly([[-1.2 + (c < -0.5 ? -0.9 : 0), -0.5], [1.2 + (c > 0.5 ? 0.9 : 0), -0.5], [1.2 + (c > 0.5 ? 0.9 : 0), -1.1], [-1.2 + (c < -0.5 ? -0.9 : 0), -1.1]].map(([a, e]) => [Math.max(c - 1.1, Math.min(c + 1.1, a)), e]), rgb(T('#ead9bf', '#d6b08e', '#2b2c40'))); if (Math.abs(c) < 0.9) { poly([[-0.75, -0.53], [-0.2, -0.53], [-0.24, -0.68], [-0.9, -0.68]], rgb(T('#fbf3e2', '#eecfae', '#4a4a5c'))); poly([[-0.72, -0.545], [-0.22, -0.545], [-0.26, -0.665], [-0.86, -0.665]], rgb(T('#2fcfe0', '#4fb9c4', '#2a93ad'))); }
      for (const a of [-1.0, -0.12, 0.3, 0.62, 0.9, 1.4, -1.5]) if (see(a, 0.2)) tree(a, -0.56 - rnd(a * 9) * 0.05, 0.17);
    } else if (kind === 'court') {
      // הרחבה שלפני המלון: ריצוף, המזרקה, גדרות חיות, דקלים, ומעבר לדרך הטבעת — הלגונה והעיר
      const A = (a) => Math.max(c - 1.25, Math.min(c + 1.25, a)), band = (e0, e1, col) => poly([[A(-9), e0], [A(9), e0], [A(9), e1], [A(-9), e1]], col); band(-0.032, -0.044, rgb(T('#cbb893', '#c9a283', '#2b2d40'))); band(-0.044, -0.062, rgb(T('#8a9096', '#867a7a', '#20263a'))); band(-0.062, -1.2, rgb(T('#d6c4a8', '#cfa98a', '#31334a')));
      g.strokeStyle = 'rgba(110,80,50,.18)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { const y = Y(-0.066 - (i / 16) ** 2 * 0.7); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let i = -30; i <= 30; i++) { g.beginPath(); g.moveTo(w / 2 + i * k * 0.012, Y(-0.064)); g.lineTo(w / 2 + i * k * 0.19, h * 1.1); g.stroke(); }
      for (const [a0, a1] of [[-1.15, -0.5], [0.5, 1.15]]) if (see((a0 + a1) / 2, 0.4)) { poly([[a0, -0.05], [a1, -0.05], [a1, -0.098], [a0, -0.098]], rgb(T('#58804a', '#5d6b40', '#13281f'))); for (let i = 0; i < 26; i++) { const a = a0 + ((a1 - a0) * i) / 26, e = -0.052 - rnd(i) * 0.012; g.fillStyle = rgb(T(['#d86a80', '#e0b060', '#ece6dc'][i % 3], '#b07060', '#2a3040')); g.beginPath(); g.arc(X(a), Y(e, a), px(0.0055, a), 0, 6.3); g.fill(); } }
      if (see(0, 0.3)) { const x = X(0), y = Y(-0.12, 0), z = k * 0.2, st = rgb(T('#e9dcc4', '#dcb898', '#565a70')), wt = rgb(T('#7cc3cc', '#8fb4b8', '#3f8fa8')); const el = (yy, r, q, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, yy, r, q, 0, 0, 6.3); g.fill(); }; el(y + z * 0.12, z, z * 0.17, st); el(y, z, z * 0.17, st); el(y, z * 0.92, z * 0.14, wt); g.fillStyle = st; g.fillRect(x - z * 0.08, y - z * 0.42, z * 0.16, z * 0.45); el(y - z * 0.42, z * 0.44, z * 0.085, st); el(y - z * 0.435, z * 0.39, z * 0.06, wt); g.fillStyle = st; g.fillRect(x - z * 0.045, y - z * 0.72, z * 0.09, z * 0.3); el(y - z * 0.72, z * 0.2, z * 0.045, st); g.strokeStyle = 'rgba(240,252,255,.75)'; g.lineWidth = Math.max(1.4, z * 0.022); for (let i = 0; i < 10; i++) { const u = -0.86 + (i / 9) * 1.72; g.beginPath(); g.moveTo(x + u * z, y); g.quadraticCurveTo(x + u * z * 0.72, y - z * 0.62, x + u * z * 0.4, y - z * 0.4); g.stroke(); } g.beginPath(); g.moveTo(x, y - z * 0.72); g.lineTo(x, y - z * 0.98); g.stroke(); }
      for (const [a, e, H] of [[-0.95, -0.09, 0.36], [-0.42, -0.07, 0.27], [0.42, -0.07, 0.27], [0.95, -0.09, 0.36], [-1.4, -0.1, 0.4], [1.4, -0.1, 0.4], [1.9, -0.09, 0.35]]) if (see(a, 0.3) && Math.abs(a - c) < 1.25) tree(a, e, H); for (const a of [-0.68, 0.68, 1.65]) if (see(a)) { g.fillStyle = rgb(T('#3c5058', '#4a4648', '#141a28')); g.fillRect(X(a) - 1.2, Y(0.13, a), 2.4, Y(-0.075, a) - Y(0.13, a)); lit(a, 0.135, '#ffe3a8', 7); }
    } else {
      const pave = rgb(T('#dccbb0', '#d3ae8e', '#33344a')), pool = rgb(T('#45b3c4', '#4fb8c6', '#2a9ab8')), W1 = (a) => Math.max(c - 1.15, Math.min(c + 1.15, a));
      poly([[W1(-9), -0.05], [W1(9), -0.05], [W1(9), -1.0], [W1(-9), -1.0]], pave); g.strokeStyle = 'rgba(120,90,60,.16)'; g.lineWidth = 1; for (let i = 0; i < 14; i++) { const e = -0.055 - (i / 14) ** 2 * 0.6; g.beginPath(); g.moveTo(0, Y(e)); g.lineTo(w, Y(e)); g.stroke(); }
      poly([[-0.74, -0.066], [0.7, -0.066], [0.86, -0.17], [-0.95, -0.17]].map(([a, e]) => [W1(a), e]), rgb(T('#fffaf0', '#f3dcc4', '#595b70'))); poly([[-0.71, -0.071], [0.67, -0.071], [0.82, -0.16], [-0.9, -0.16]].map(([a, e]) => [W1(a), e]), pool); for (let i = 0; i < 40; i++) { const a = -0.8 + rnd(i) * 1.55, e = -0.078 - rnd(i * 3 + 2) * 0.074; if (see(a)) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X(a), Y(e, a), 10 + rnd(i * 2) * 26, 1.6); } }
      for (let i = 0; i < 34; i++) { const a = -1.9 + i * 0.115; if (see(a)) { g.fillStyle = rgb(T('#d9a441', '#b98444', '#5a4a34')); g.fillRect(X(a), Y(-0.018, a), 2, px(0.034, a)); } } g.fillStyle = rgb(T('#d9a441', '#b98444', '#5a4a34')); g.fillRect(0, Y(-0.018), w, 2.4);
      for (const [a, e, s, col] of [[-1.1, -0.2, 1.25, '#1fa39b'], [-0.62, -0.19, 1.1, '#f08a5d'], [-0.2, -0.2, 1.15, '#1fa39b'], [0.24, -0.19, 1.1, '#f3e6c8'], [0.66, -0.2, 1.2, '#f08a5d'], [1.15, -0.2, 1.25, '#1fa39b'], [1.6, -0.2, 1.2, '#f3e6c8'], [-1.6, -0.2, 1.2, '#f3e6c8']]) if (see(a, 0.2) && Math.abs(a - c) < 1.1) { const x = X(a), y = Y(e, a), z = px(0.1 * s, a); g.fillStyle = 'rgba(30,40,50,.16)'; g.beginPath(); g.ellipse(x, y + z * 0.1, z * 0.95, z * 0.16, 0, 0, 6.3); g.fill(); for (const u of [-1, 1]) { g.fillStyle = rgb(T('#ffffff', '#f6dcc6', '#6a6c80')); g.fillRect(x + u * z * 0.62 - z * 0.34, y - z * 0.14, z * 0.68, z * 0.12); g.beginPath(); g.moveTo(x + u * z * 0.92, y - z * 0.14); g.lineTo(x + u * z * 1.1, y - z * 0.46); g.lineTo(x + u * z * 1.02, y - z * 0.48); g.lineTo(x + u * z * 0.8, y - z * 0.14); g.fill(); } g.fillStyle = '#4a4a4a'; g.fillRect(x - z * 0.02, y - z * 1.5, z * 0.045, z * 1.5); const cc = rgb(T(col, '#d08a66', '#24384c')), cw = rgb(T('#fffaf0', '#f4d8bc', '#56607a')); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? cw : cc; g.beginPath(); g.moveTo(x, y - z * 1.72); g.lineTo(x + (-1 + i / 3) * z, y - z * 1.26); g.lineTo(x + (-1 + (i + 1) / 3) * z, y - z * 1.26); g.fill(); } }
      for (const [a, e, H] of [[-1.38, -0.12, 0.42], [-0.86, -0.1, 0.36], [0.45, -0.075, 0.28], [0.92, -0.11, 0.4], [1.42, -0.12, 0.42], [-0.05, -0.066, 0.24]]) if (see(a, 0.3) && Math.abs(a - c) < 1.1) tree(a, e, H);
    }
  };
}

// צורות עזר לחנויות המזון של סבב 5: שוק · חווה · קיוסק · סופר · מאפייה · ספרים (לא חדר — אין export default, ולכן לא נרשם).
// כל צורה פונה ל-‎-z ונמדדת במטרים. ליד כל אחת — כמה משולשים היא עולה: חדר שלם עד 7,000.
import { row, goodsUV, rr, vol } from '../goods.js';
import { shade } from '../geom.js';
import { text } from '../labels.js';
import { face } from './food_parts.js';

// ---------- סחורה (שתי שורות חדשות באטלס) ----------
/** תוצרת במבט מלמעלה: 8 תאים מלאים (עגבניות, מלפפונים, תפוזים, חצילים, לימונים, תפוחים ירוקים, תפוחי אדמה, תפוחים אדומים) */
export const PRODUCE = [['#dc3a2c', '#ff8a70', 0], ['#3f8f3a', '#8ed06a', 1], ['#f0821c', '#ffc070', 0], ['#4d2559', '#8d5aa0', 2], ['#f2c524', '#fff0a0', 0], ['#86bd3e', '#d6f09a', 0], ['#b08355', '#dcb98c', 2], ['#b81f28', '#f0705a', 0]];
row('produce', (g, w, h, r) => {
  const n = 8, cw = w / n;
  for (let i = 0; i < n; i++) {
    const [c, l, t] = PRODUCE[i], x0 = i * cw; g.save(); g.beginPath(); g.rect(x0, 0, cw, h); g.clip(); g.fillStyle = shadeHex(c, 0.34); g.fillRect(x0, 0, cw, h);
    const R = t === 1 ? 11 : t === 2 ? 11 : 9.5, sx = t === 1 ? 14 : t === 2 ? 15 : 16, sy = t === 1 ? 9 : 14;
    for (let y = -4, j = 0; y < h + 12; y += sy, j++) for (let x = x0 - 6; x < x0 + cw + 12; x += sx) {
      const px = x + (j % 2) * sx * 0.5 + (r() - 0.5) * 3, py = y + (r() - 0.5) * 3;
      g.save(); g.translate(px, py); g.rotate(t ? (r() - 0.5) * 1.1 : 0); const rx = t === 1 ? 14 : R, ry = t === 1 ? 5.2 : t === 2 ? 8 : R;
      g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(1.5, 2.5, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = r() < 0.3 ? shadeHex(c, 0.84) : c; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
      g.fillStyle = l; g.beginPath(); g.ellipse(-rx * 0.3, -ry * 0.35, rx * 0.36, ry * 0.3, 0, 0, 7); g.fill();
      if (i === 0 || i === 7 || i === 5) { g.fillStyle = i === 0 ? '#3f8f3a' : '#5a3a1c'; g.fillRect(-1.5, -2, 4, 4); }
      g.restore();
    }
    g.restore();
  }
});
/** עיתונים וירחונים מלפנים: כותרת, תמונת נוף או רכב, שורות טקסט (בלי אנשים) */
row('press', (g, w, h, r) => {
  const C = [['#ffffff', '#17191c'], ['#1f5aa6', '#ffe14a'], ['#c8281e', '#ffffff'], ['#f2c230', '#17191c'], ['#2f8a4c', '#ffffff'], ['#ffffff', '#c8281e'], ['#5a2f7a', '#ffd0f0'], ['#e9701e', '#ffffff'], ['#0f8a94', '#ffffff']];
  for (let i = 0; i < 9; i++) {
    const x = 2 + i * 56.8, ww = 53, y = 5 + (i % 3) * 3, hh = h - y, [a, b] = C[i], news = a === '#ffffff';
    g.fillStyle = a; g.fillRect(x, y, ww, hh); g.fillStyle = b;
    if (news) { g.fillRect(x + 4, y + 4, ww - 8, 13); g.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) g.fillRect(x + 8 + k * 8, y + 7, 5, 7); } else for (let k = 0; k < 5; k++) g.fillRect(x + 5 + k * 9, y + 5, 6, 12);
    const py = y + 21, ph = news ? 26 : 40, q = g.createLinearGradient(0, py, 0, py + ph); q.addColorStop(0, ['#6fb4e8', '#ffb45a', '#8fd0c0'][i % 3]); q.addColorStop(1, ['#dff0f8', '#ffe8b0', '#e8f4d0'][i % 3]); g.fillStyle = q; g.fillRect(x + 4, py, ww - 8, ph);
    if (i % 3 === 0) { g.fillStyle = '#3f7a45'; g.beginPath(); g.moveTo(x + 4, py + ph); g.lineTo(x + 18, py + ph * 0.35); g.lineTo(x + 30, py + ph * 0.7); g.lineTo(x + 40, py + ph * 0.45); g.lineTo(x + ww - 4, py + ph); g.fill(); } else if (i % 3 === 1) { g.fillStyle = '#c8281e'; rr(g, x + 8, py + ph * 0.55, ww - 16, ph * 0.26, 4); g.fill(); rr(g, x + 16, py + ph * 0.36, ww - 32, ph * 0.26, 4); g.fill(); g.fillStyle = '#17191c'; for (const k of [15, ww - 15]) { g.beginPath(); g.arc(x + k, py + ph * 0.82, 5, 0, 7); g.fill(); } } else { g.fillStyle = '#8a5a30'; for (let k = 0; k < 5; k++) g.fillRect(x + 7 + k * 8, py + ph * (0.75 - (k * 7 % 5) * 0.11), 7, ph); }
    g.fillStyle = news ? '#5a5f66' : b; for (let k = py + ph + 5; k < h - 5; k += 6) { g.fillRect(x + 5, k, (ww - 10) * 0.45, 2.4); g.fillRect(x + 5 + (ww - 10) * 0.55, k, (ww - 10) * (0.3 + r() * 0.15), 2.4); }
    vol(g, x, y, ww, hh, 0.3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + ww - 1.5, y, 1.5, hh);
  }
});
function shadeHex(c, k) { const n = parseInt(c.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// ---------- אור ----------
/** מילוי אחיד לכל החדר: רשת צפופה של כתמים רחבים — בלי תפרים ובלי פינות חשוכות */
export function fill(K, i = 0.26, c = [1, 0.93, 0.8], z0 = 0.9) {
  const nx = Math.max(2, Math.round(K.W / 2.7)), nz = Math.max(2, Math.round((K.D - z0) / 2.7)), sx = K.W / nx, sz = (K.D - z0) / nz;
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) K.light(-K.W / 2 + sx * (a + 0.5), z0 + sz * (b + 0.5), 2.7, i, c);
}
/** מחרוזת נורות בין שתי נקודות (n נורות, 22 לכל אחת) */
export function bulbs(K, a, b, sag, n, o = {}) {
  const { geo, S } = K, P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { geo.rod(P(i / n), P((i + 1) / n), 0.012, '#1a1c1f', S.plain, { seg: 3 }); const p = P((i + 0.5) / n); geo.ball(p[0], p[1] - 0.075, p[2], o.r || 0.062, o.colors ? o.colors[i % o.colors.length] : '#ffdf9a', S.lamp, { seg: 5, rings: 3 }); }
  const m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2)); for (let i = 0; i < m; i++) { const p = P((i + 0.5) / m); K.light(p[0], p[2], 1.5, o.i == null ? 0.3 : o.i, [1, 0.8, 0.5]); }
}

/** שרשרת דגלונים משולשים (2 לכל אחד) */
export function pennants(K, a, b, sag, n, C) {
  const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t], L = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / L, nz = -(b[0] - a[0]) / L;
  for (let i = 0; i < n; i++) { const p = P((i + 0.08) / n), q = P((i + 0.92) / n), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.27, (p[2] + q[2]) / 2]; for (const s of [-1, 1]) face(K.geo, p, q, m, m, [nx * s, 0, nz * s], C[i % C.length], K.S.fabric, [1, 1, 0.85, 0.85]); }
}
/** קש מפוזר: כתם לא סדיר וקשים בודדים (כ-9 ועוד 2 לכל קש) */
export function straw(K, x, z, r, n = 14) {
  const { geo, S } = K, m = 9, y = 0.008, P = (i) => { const a = i / m * Math.PI * 2, q = r * (0.7 + 0.3 * Math.sin(i * 2.4 + x * 3)); return [x + Math.cos(a) * q * 1.25, y, z + Math.sin(a) * q]; }, h = K.H / 16;
  for (let i = 0; i < m; i++) face(geo, [x, y, z], P(i), P((i + 1) % m), P((i + 1) % m), [0, 1, 0], '#c9a75c', S.carpet, h);
  for (let i = 0; i < n; i++) { const a = K.rnd() * 6.28, q = r * (0.5 + K.rnd() * 0.95), px = x + Math.cos(a) * q * 1.25, pz = z + Math.sin(a) * q, t = K.rnd() * 3.14, dx = Math.cos(t) * 0.11, dz = Math.sin(t) * 0.11; face(geo, [px - dx, 0.013, pz - dz], [px + dx, 0.013, pz + dz], [px + dx + dz * 0.13, 0.013, pz + dz - dx * 0.13], [px - dx + dz * 0.13, 0.013, pz - dz - dx * 0.13], [0, 1, 0], i % 2 ? '#ecca6c' : '#c89c44', S.carpet, h); }
}

// ---------- תוצרת ----------
/** ערימת תוצרת משופעת: מ-(y0, z0) קדימה־למטה אל (y1, z1) מאחור־למעלה. i — סוג (PRODUCE), balls — כמה פרות תלת־ממדיים מעל (20 לכל אחד) */
export function heap(K, x0, x1, y0, z0, y1, z1, i, balls = 4) {
  const { geo, S } = K, m = goodsUV('produce', i / 8 + 0.004, (i + 1) / 8 - 0.004), ym = (y0 + y1) / 2 + 0.07, zm = (z0 + z1) / 2 - 0.04, vm = (m[1] + m[3]) / 2, up = [0, 0.8, -0.6];
  geo.quad([x1, y0, z0], [x0, y0, z0], [x0, ym, zm], [x1, ym, zm], up, '#ffffff', S.card, [0.72, 0.72, 1, 1], { uv: [m[0], m[1], m[2], vm] });
  geo.quad([x1, ym, zm], [x0, ym, zm], [x0, y1, z1], [x1, y1, z1], up, '#ffffff', S.card, [1, 1, 0.94, 0.94], { uv: [m[0], vm, m[2], m[3]] });
  const [c, , t] = PRODUCE[i], w = x1 - x0, r = t === 1 ? 0.036 : 0.05;
  for (let k = 0; k < balls; k++) { const u = balls === 1 ? 0.5 : (k + 0.5) / balls, q = 0.42 + (k % 2) * 0.32; geo.ball(x0 + w * (0.08 + u * 0.84), y0 + (y1 - y0) * q + 0.045, z0 + (z1 - z0) * q, r, shade(c, 1.06), S.gloss, { seg: 5, rings: 2, half: true, sx: t === 1 ? 2.4 : t === 2 ? 1.5 : 1.1, sy: 1.25 }); }
}
/** תג מחיר על יתד */
export function tag(K, x, y, z, c = '#ffe14a', ink = '#c8281e', s = 1) { const { geo, S } = K; geo.box(x - 0.006, y - 0.12 * s, z, x + 0.006, y, z + 0.01, '#3a3a3a', S.plain, { skip: 'kb' }); geo.box(x - 0.08 * s, y, z - 0.004, x + 0.08 * s, y + 0.11 * s, z + 0.008, c, S.plain); geo.box(x - 0.045 * s, y + 0.035 * s, z - 0.008, x + 0.045 * s, y + 0.075 * s, z - 0.004, ink, S.plain, { skip: 'kltrb' }); }
/** שק פתוח מלא בקונוס (כ-75) */
export function sack(K, x, y, z, r, h, fillC, o = {}) {
  const { geo, S } = K, c = o.c || '#d9c39a', n = 9;
  geo.cyl(x, y, z, r * 1.04, h, c, S.fabric, { seg: n, r2: r * 0.94, caps: '', aoB: 0.55 }); geo.cyl(x, y + h - 0.03, z, r * 1.06, 0.07, shade(c, 1.14), S.fabric, { seg: n, r2: r * 1.0, caps: '', aoB: 0.85 });
  geo.cyl(x, y + h - 0.02, z, r * 0.99, o.cone == null ? r * 0.95 : o.cone, fillC, S.plain, { seg: n, r2: 0.012, caps: '', aoB: 0.62, aoT: 1 });
  if (o.scoop) { geo.rod([x + r * 0.2, y + h + r * 0.4, z - r * 0.3], [x + r * 0.75, y + h + r * 1.0, z - r * 0.45], 0.014, '#c3c9ce', S.metal, { seg: 4 }); }
}
/** מאזניים תלויים: חוגה וקערה (כ-110) */
export function hangScale(K, x, z, y = 2.05, top = null, c = '#d2352b') {
  const { geo, S, COL } = K;
  if (top) geo.rod([x, y + 0.38, z], [x, top, z], 0.014, COL.steel, S.metal, { seg: 3 });
  geo.box(x - 0.19, y, z - 0.07, x + 0.19, y + 0.38, z + 0.07, c, S.gloss); K.card('clock', x, y + 0.015, z - 0.085, 0.35, 0.35);
  for (const s of [-1, 1]) geo.rod([x, y - 0.02, z], [x + s * 0.2, y - 0.38, z], 0.01, COL.steel, S.metal, { seg: 3 }); geo.cyl(x, y - 0.47, z, 0.1, 0.1, '#d5dbe0', S.chrome, { seg: 10, r2: 0.25, top: '#9aa2a9' });
}
/** ארגז עץ מוטה לתצוגה, מלא תוצרת (כ-45 ועוד הפרות). הגב ב-z, הפנים ב-z-d */
export function tilted(K, x, y, z, w, d, i, o = {}) {
  const { geo, S } = K, c = o.c || '#c08a50', h0 = o.h0 || 0.16, h1 = o.h1 || 0.46, x0 = x - w / 2, x1 = x + w / 2, zf = z - d;
  geo.box(x0, y, zf, x1, y + h0, zf + 0.025, c, S.wood); geo.box(x0 - 0.002, y + h0 * 0.44, zf - 0.004, x1 + 0.002, y + h0 * 0.56, zf, shade(c, 0.45), S.plain, { skip: 'kltrb' });
  for (const s of [-1, 1]) { const X = s < 0 ? x0 : x1; face(geo, [X, y, zf], [X, y, z], [X, y + h1, z], [X, y + h0, zf], [s, 0, 0], shade(c, 0.86), S.wood, [0.65, 0.65, 1, 1]); }
  heap(K, x0 + 0.02, x1 - 0.02, y + h0 - 0.02, zf + 0.03, y + h1 + 0.02, z - 0.01, i, o.balls == null ? 3 : o.balls);
}
// ---------- לחם ----------
export const CRUST = ['#c8803a', '#b06a2a', '#d99a4e', '#96561f'];
/** כיכר עגולה עם חתך (כ-40) */
export function boule(K, x, y, z, r, c = CRUST[0], rings = 3) { const { geo, S } = K; geo.ball(x, y, z, r, c, S.plain, { seg: 8, rings, half: true, sy: 0.78 }); for (const q of [-0.3, 0.3]) geo.quad([x + r * 0.62, y + r * 0.72, z + r * q - 0.02], [x - r * 0.62, y + r * 0.72, z + r * q - 0.02], [x - r * 0.62, y + r * 0.74, z + r * q + 0.02], [x + r * 0.62, y + r * 0.74, z + r * q + 0.02], [0, 1, -0.2], '#f4d9a6', S.plain); }
/** חלה קלועה לאורך x (כ-120) */
export function challah(K, x, y, z, L, c = '#b8692a') { const n = 5, P = [0.62, 0.92, 1, 0.92, 0.62]; for (let i = 0; i < n; i++) K.geo.ball(x + (i - 2) * L * 0.19, y, z + (i % 2 ? 0.02 : -0.02), L * 0.17 * P[i], i % 2 ? shade(c, 1.22) : c, K.S.gloss, { seg: 6, rings: 2, half: true, sx: 1.05, sy: 1.05, sz: 1.15 }); }
/** סל נצרים (כ-60); y — התחתית */
export function basket(K, x, y, z, r, h, c = '#a5763c', o = {}) { const { geo, S } = K, n = o.seg || 10; geo.cyl(x, y, z, r * 0.8, h, c, S.fabric, { seg: n, r2: r, caps: '', aoB: 0.55 }); geo.cyl(x, y + h * 0.42, z, r * 0.905, h * 0.12, shade(c, 0.66), S.fabric, { seg: n, caps: '', aoB: 0.9 }); geo.cyl(x, y + h - 0.045, z, r * 1.03, 0.055, shade(c, 1.2), S.fabric, { seg: n, caps: '', aoB: 0.9 }); geo.cyl(x, y + h * 0.7, z, r * 0.92, 0.004, shade(c, 0.36), S.plain, { seg: n }); }
/** סל עם באגטים עומדים (כ-60 ועוד 26 לכל באגט) */
export function baguettes(K, x, y, z, r, h, n = 6, o = {}) {
  basket(K, x, y, z, r, h, o.c); const { geo, S } = K;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.4, q = i % 3 === 2 ? 0.25 : 0.62, bx = x + Math.cos(a) * r * q, bz = z + Math.sin(a) * r * q, L = (o.L || 0.62) * (0.9 + (i % 3) * 0.08), tx = bx + Math.cos(a) * r * 0.42, tz = bz + Math.sin(a) * r * 0.42, c = CRUST[(i * 2 + 1) % 3]; geo.rod([bx, y + h * 0.5, bz], [tx, y + h * 0.5 + L, tz], 0.042, c, S.plain, { seg: 5 }); geo.ball(tx, y + h * 0.5 + L, tz, 0.042, shade(c, 1.1), S.plain, { seg: 5, rings: 2, half: true, sy: 1.4 }); }
}
/** שק קמח סגור ועומד (כ-70) */
export function flour(K, x, y, z, s = 1, label = null, c = '#efe6d2') { const { geo, S } = K; geo.cyl(x, y, z, 0.24 * s, 0.5 * s, c, S.fabric, { seg: 8, r2: 0.22 * s, caps: '', aoB: 0.55 }); geo.cyl(x, y + 0.5 * s, z, 0.22 * s, 0.14 * s, c, S.fabric, { seg: 8, r2: 0.07 * s, caps: '' }); geo.cyl(x, y + 0.62 * s, z, 0.06 * s, 0.1 * s, shade(c, 0.94), S.fabric, { seg: 6, r2: 0.12 * s, top: shade(c, 0.7) }); geo.cyl(x, y + 0.61 * s, z, 0.068 * s, 0.03, '#b5502f', S.plain, { seg: 6, caps: '' }); if (label) K.sign(label, x, y + 0.14 * s, z - 0.247 * s, 0.26 * s, 0.26 * s, 0.1); else geo.box(x - 0.11 * s, y + 0.2 * s, z - 0.248 * s, x + 0.11 * s, y + 0.34 * s, z - 0.2 * s, '#b5502f', S.plain, { skip: 'k' }); }
// ---------- חווה ----------
/** חבילת קש (כ-34) */
export function hay(K, x, y, z, w = 0.95, h = 0.42, d = 0.5, rot = 0) { K.at(x, z, rot, () => { const { geo, S } = K, c = '#dcb452'; geo.box(-w / 2, y, -d / 2, w / 2, y + h, d / 2, c, S.fabric, { top: '#ecca6c', aoB: 0.66 }); for (const s of [-0.26, 0.26]) geo.box(s * w - 0.014, y - 0.002, -d / 2 - 0.008, s * w + 0.014, y + h + 0.008, d / 2 + 0.008, '#8a5a24', S.plain, { skip: 'lrb' }); }); }
/** כד חלב (כ-110) */
export function milkCan(K, x, y, z, s = 1, c = '#b4bec5') { const { geo, S } = K; geo.cyl(x, y, z, 0.17 * s, 0.4 * s, c, S.metal, { seg: 10, caps: '', aoB: 0.6 }); geo.cyl(x, y + 0.06 * s, z, 0.176 * s, 0.03 * s, shade(c, 0.7), S.metal, { seg: 10, caps: '' }); geo.cyl(x, y + 0.4 * s, z, 0.17 * s, 0.1 * s, c, S.metal, { seg: 10, r2: 0.1 * s, caps: '' }); geo.cyl(x, y + 0.5 * s, z, 0.1 * s, 0.09 * s, shade(c, 0.86), S.metal, { seg: 10, caps: '' }); geo.cyl(x, y + 0.58 * s, z, 0.125 * s, 0.045 * s, shade(c, 1.12), S.metal, { seg: 10 }); }
/** צנצנת ריבה עם מכסה בד (כ-40) */
export function jam(K, x, y, z, c, lid = '#c8281e', s = 1) { const { geo, S } = K; geo.cyl(x, y, z, 0.055 * s, 0.12 * s, c, S.gloss, { seg: 7, caps: '' }); geo.cyl(x, y + 0.115 * s, z, 0.072 * s, 0.035 * s, lid, S.fabric, { seg: 7, r2: 0.05 * s }); geo.box(x - 0.03 * s, y + 0.03 * s, z - 0.059 * s, x + 0.03 * s, y + 0.085 * s, z - 0.05 * s, '#f7efdc', S.plain, { skip: 'k' }); }
/** גלגל עגלה עם חישורים, פונה ל-‎-z (כ-150) */
export function wheel(K, x, y, z, R, c = '#8a4a22') { const { geo, S } = K, n = 12, P = (i, r) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }; for (let i = 0; i < n; i++) geo.rod(P(i, R), P(i + 1, R), 0.032, c, S.wood, { seg: 4 }); for (let i = 0; i < n; i += 2) geo.rod([x, y, z], P(i, R), 0.02, shade(c, 1.2), S.wood, { seg: 3 }); geo.box(x - 0.055, y - 0.055, z - 0.06, x + 0.055, y + 0.055, z + 0.03, shade(c, 0.7), S.wood); }
/** דלעת (כ-70) */
export function pumpkin(K, x, y, z, r, c = '#e8761e') { const { geo, S } = K; geo.ball(x, y + r * 0.7, z, r, c, S.gloss, { seg: 9, rings: 4, sy: 0.72 }); geo.cyl(x, y + r * 1.32, z, r * 0.13, r * 0.3, '#5a7a2c', S.plain, { seg: 5, r2: r * 0.08 }); }
/** תרנגולת (כ-110) */
export function hen(K, x, y, z, rot = 0, c = '#b5642c') { K.at(x, z, rot, () => { const { geo, S } = K; geo.ball(0, y + 0.13, 0, 0.125, c, S.fabric, { seg: 7, rings: 4, sz: 1.35, sy: 0.95 }); geo.ball(0, y + 0.29, -0.13, 0.058, shade(c, 1.12), S.fabric, { seg: 6, rings: 3 }); geo.rod([0, y + 0.17, -0.11], [0, y + 0.29, -0.13], 0.045, c, S.fabric, { seg: 5 }); geo.box(-0.012, y + 0.32, -0.17, 0.012, y + 0.385, -0.09, '#d2281e', S.gloss); geo.box(-0.014, y + 0.27, -0.215, 0.014, y + 0.295, -0.18, '#f2b02a', S.gloss, { skip: 'k' }); geo.rod([0, y + 0.17, 0.12], [0, y + 0.33, 0.21], 0.05, shade(c, 0.6), S.fabric, { seg: 5 }); }); }
/** כלי גינה תלוי, הידית למעלה: 'rake' | 'spade' | 'fork' | 'hoe' (כ-40) */
export function gardenTool(K, x, kind, y0 = 0.9, z = -0.07) {
  const { geo, S } = K, m = '#8a939b'; geo.rod([x, y0 + 0.2, z], [x, y0 + 1.4, z], 0.018, '#c08a4a', S.wood, { seg: 4 });
  if (kind === 'spade') { geo.box(x - 0.1, y0 - 0.06, z - 0.012, x + 0.1, y0 + 0.24, z + 0.012, m, S.metal, { skip: '' }); geo.box(x - 0.07, y0 + 1.38, z - 0.016, x + 0.07, y0 + 1.42, z + 0.016, '#c08a4a', S.wood, { skip: '' }); } else if (kind === 'hoe') geo.box(x - 0.02, y0 + 0.12, z - 0.22, x + 0.14, y0 + 0.2, z, m, S.metal, { skip: '' });
  else { const n = kind === 'rake' ? 7 : 4, w = kind === 'rake' ? 0.4 : 0.2, L = kind === 'rake' ? 0.1 : 0.32, c = kind === 'rake' ? '#c8392b' : m; geo.box(x - w / 2, y0 + 0.2, z - 0.014, x + w / 2, y0 + 0.235, z + 0.014, c, S.metal, { skip: '' }); for (let i = 0; i < n; i++) { const q = x - w / 2 + 0.012 + (w - 0.024) * i / (n - 1); geo.box(q - 0.008, y0 + 0.2 - L, z - 0.008, q + 0.008, y0 + 0.2, z + 0.008, c, S.metal, { skip: 'k' }); } }
}
// ---------- סופר ----------
/** עגלת קניות: פונה ל-‎-z, הידית מאחור (כ-220). c — צבע הידית; lite — בשורה מקוננת, בלי הסורגים הדקים (כ-150) */
export function trolley(K, x, z, rot, c = '#f2b705', goods = 0, lite = false) {
  K.at(x, z, rot, () => {
    const { geo, S } = K, m = '#c3cad0', R = (a, b, r = 0.011) => geo.rod(a, b, r, m, S.chrome, { seg: 3 }), A = [[-0.2, 0.52, -0.42], [0.2, 0.52, -0.42], [0.24, 0.48, 0.32], [-0.24, 0.48, 0.32]], B = [[-0.25, 0.86, -0.48], [0.25, 0.86, -0.48], [0.29, 0.98, 0.36], [-0.29, 0.98, 0.36]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; R(B[i], B[j], 0.015); R(A[i], A[j]); R(A[i], B[i], 0.014); for (const t of lite ? [] : i % 2 ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.67]) { const q = (P) => P[i].map((v, k) => v + (P[j][k] - v) * t); R(q(A), q(B), 0.008); } const q = (k) => A[k].map((v, d) => (v + B[k][d]) / 2); R(q(i), q(j), 0.008); }
    geo.quad([0.2, 0.52, 0.32], [-0.2, 0.52, 0.32], [-0.2, 0.52, -0.42], [0.2, 0.52, -0.42], [0, 1, 0], '#8a939b', S.metal, 0.8);
    geo.rod([-0.3, 1.0, 0.4], [0.3, 1.0, 0.4], 0.022, c, S.gloss, { seg: 5 }); for (const s of [-1, 1]) { R([s * 0.24, 0.5, 0.32], [s * 0.23, 0.14, 0.34], 0.014); R([s * 0.23, 0.14, 0.34], [s * 0.2, 0.14, -0.4], 0.014); for (const q of [-0.4, 0.34]) geo.box(s * 0.215 - 0.02, 0, q - 0.05, s * 0.215 + 0.02, 0.11, q + 0.05, '#1a1c1f', S.gloss, { skip: 'b' }); }
    if (goods) { geo.box(-0.15, 0.53, -0.3, 0.05, 0.8, -0.05, '#2f80c8', S.gloss); geo.box(0.02, 0.53, -0.02, 0.17, 0.74, 0.2, '#e9701e', S.gloss); geo.ball(-0.09, 0.62, 0.12, 0.1, '#3f8f3a', S.leaf, { seg: 6, rings: 3 }); }
    K.shadow(-0.26, -0.44, 0.26, 0.4, 0.4);
  });
}
/** ערימת ספרים שוכבים (10 לכל ספר) */
export function stack(K, x, y, z, n, o = {}) { const { geo, S } = K, C = ['#7c1f2b', '#1f4d7a', '#2c6b46', '#b98a2f', '#d9d2c2', '#4f2e63', '#a3502a']; for (let i = 0; i < n; i++) { const h = 0.032 + (i * 7 % 3) * 0.008, q = ((i * 5) % 3 - 1) * 0.014, w = (o.w || 0.2) * (0.9 + (i * 3 % 4) * 0.05); geo.box(x - w / 2 + q, y, z - 0.13, x + w / 2 + q, y + h - 0.003, z + 0.13, C[(i * 3 + (o.k || 0)) % 7], S.gloss); y += h; } return y; }
/** תא טקסט באטלס השלטים: רקע, מסגרת, כותרת (ושורה שנייה) */
export function plaque(K, name, w, h, bg, fg, main, o = {}) { K.label(name, w, h, (g, a, b) => { g.fillStyle = bg; g.fillRect(0, 0, a, b); if (o.rim) { g.strokeStyle = o.rim; g.lineWidth = o.lw || 7; g.strokeRect(4, 4, a - 8, b - 8); } text(g, main, a / 2, b * (o.sub ? 0.38 : 0.53), a * 0.86, b * (o.sub ? 0.46 : o.k || 0.62), fg, 'center', 900); if (o.sub) text(g, o.sub, a / 2, b * 0.76, a * 0.86, b * 0.26, o.subC || fg, 'center', 700); }); return name; }
/** השלט של המותג על לוח עם מסגרת; y — התחתית. מחזיר את הגובה */
export function brand(K, name, y, h, maxW, o = {}) { const q = K.labels.ratio(name), w = Math.min(maxW, h * q), hh = w / q, { geo, S } = K, z = o.z == null ? -0.08 : o.z, b = o.b == null ? 0.07 : o.b; geo.box(-w / 2 - b, y - b, z, w / 2 + b, y + hh + b, z + 0.07, o.c || '#3a2416', o.k == null ? S.wood : o.k, { skip: '' }); K.sign(name, 0, y, z - 0.008, w, hh, o.e == null ? 0.8 : o.e); return hh; }
// ---------- מאפייה וספרים ----------
/** תנור אבן עם קשת, אש, עצי הסקה וארובת נחושת. רוחב 2.6, הגב ב-z=0 (כ-420) */
export function oven(K) {
  const { geo, S } = K, z = -1.0, r = 0.56, ys = 1.42, n = 9, st = '#d6c7a8';
  geo.box(-1.3, 0, z, 1.3, 2.32, 0, '#b8623f', S.brick); geo.box(-1.38, 2.32, z - 0.07, 1.38, 2.42, 0, st, S.marble, { skip: '' }); geo.box(-1.38, 0, z - 0.05, 1.38, 0.1, 0, '#7a4630', S.brick);
  const b = [0.95, 0.7], t = [0.5, 0.42]; for (const s of [-1, 1]) face(geo, [s * b[0], 2.42, z + 0.05], [s * b[0], 2.42, 0], [s * t[0], K.H, 0], [s * t[0], K.H, z + 0.45], [s, 0.2, 0], '#a8562a', S.metal, 0.85); face(geo, [-b[0], 2.42, z + 0.05], [b[0], 2.42, z + 0.05], [t[0], K.H, z + 0.45], [-t[0], K.H, z + 0.45], [0, 0.2, -1], '#c46a34', S.metal, [1, 1, 0.8, 0.8]);
  for (const q of [0.12, 0.7]) { const m = (k) => b[0] + (t[0] - b[0]) * k, zz = z + 0.05 + 0.4 * q, y = 2.42 + (K.H - 2.42) * q; geo.box(-m(q) - 0.01, y, zz - 0.015, m(q) + 0.01, y + 0.05, zz + 0.05, '#8a4420', S.metal, { skip: 'k' }); }
  // הפתח: חצי עיגול על מלבן — חלל כהה, גחלים ולהבות
  const P = (i, R) => { const a = Math.PI * i / n; return [Math.cos(a) * R, ys + Math.sin(a) * R]; };
  const half = (R, y0, zz, c, k, e) => { K.panel(0, y0, zz, R * 2, ys - y0, c, k, { e }); for (let i = 0; i < n; i++) { const p = P(i, R), q = P(i + 1, R); face(geo, [0, ys, zz], [p[0], p[1], zz], [q[0], q[1], zz], [q[0], q[1], zz], [0, 0, -1], c, k, 1, { e }); } };
  half(r, 1.12, z - 0.012, '#3a0f04', S.glow, 30); half(r * 0.78, 1.12, z - 0.016, '#9a2c06', S.glow, 40);
  for (const [x, w, h, c, d] of [[-0.24, 0.3, 0.4, '#ff6a12', 0], [0.2, 0.34, 0.52, '#ff6a12', 0], [-0.02, 0.36, 0.62, '#ff7c1a', 0], [-0.12, 0.2, 0.36, '#ffc23a', 1], [0.13, 0.2, 0.42, '#ffc23a', 1], [0.02, 0.13, 0.26, '#fff0a0', 2]]) { const zz = z - 0.022 - d * 0.006, y = 1.15; face(geo, [x - w / 2, y + h * 0.28, zz], [x, y, zz], [x + w / 2, y + h * 0.28, zz], [x + w * 0.08, y + h, zz], [0, 0, -1], c, S.lamp); }
  for (const [x, a] of [[-0.12, 0.05], [0.14, -0.06]]) geo.rod([x - 0.3, 1.165 + a, z - 0.05], [x + 0.3, 1.165 - a, z - 0.05], 0.045, '#4a2412', S.wood, { seg: 5 });
  for (let i = 0; i < n; i++) { const g = 0.02, a0 = Math.PI * (i + g) / n, a1 = Math.PI * (i + 1 - g) / n, R1 = r + 0.21, c = i === 4 ? '#e9dcc0' : shade(st, i % 2 ? 1.12 : 1.03), q = (a, R, zz) => [Math.cos(a) * R, ys + Math.sin(a) * R, zz], zf = z - 0.07; face(geo, q(a0, r, zf), q(a0, R1, zf), q(a1, R1, zf), q(a1, r, zf), [0, 0, -1], c, S.plaster); face(geo, q(a0, r, zf), q(a1, r, zf), q(a1, r, z), q(a0, r, z), [0, -1, 0], shade(c, 0.6), S.plaster); face(geo, q(a0, R1, zf), q(a1, R1, zf), q(a1, R1, z), q(a0, R1, z), [0, 1, 0], c, S.plaster); }
  for (const s of [-1, 1]) geo.box(s * r, 1.12, z - 0.07, s * (r + 0.21), ys, z, shade(st, 0.97), S.plaster); geo.box(-0.95, 1.02, z - 0.24, 0.95, 1.12, z, '#e6dcc8', S.marble, { skip: 'k' });
  geo.box(-0.62, 0.16, z - 0.014, 0.62, 0.74, z, '#1c100a', S.plain, { skip: 'k' }); for (let i = 0; i < 11; i++) { const x = -0.5 + (i % 6) * 0.2 + (i > 5 ? 0.1 : 0), y = i > 5 ? 0.42 : 0.25, m = 6, R = 0.092; for (let k = 0; k < m; k += 2) { const p = (j) => [x + Math.cos(j / m * 6.283) * R, y + Math.sin(j / m * 6.283) * R, z - 0.022]; face(geo, [x, y, z - 0.022], p(k), p(k + 1), p(k + 2), [0, 0, -1], i % 3 ? '#c49058' : '#a8743e', S.wood); } }
  geo.rod([1.12, 0.05, z - 0.28], [1.24, 1.8, z - 0.04], 0.022, '#c08a4a', S.wood, { seg: 4 }); geo.box(1.1, 1.72, z - 0.08, 1.42, 2.1, z - 0.055, '#d9a866', S.wood);
  K.solid(-1.38, z - 0.24, 1.38, 0, 2.2); K.light(0, z - 0.55, 1.3, 1.0, [1, 0.5, 0.18]); K.light(0, z - 1.5, 1.7, 0.4, [1, 0.62, 0.3]);
}
/** גלובוס רצפה על מעמד עץ (כ-330) */
export function globe(K, x, z, R = 0.32) {
  const { geo, S } = K, y = 0.86, wd = '#6e3f20';
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; geo.rod([x + Math.cos(a) * 0.3, 0, z + Math.sin(a) * 0.3], [x + Math.cos(a) * (R + 0.05), y, z + Math.sin(a) * (R + 0.05)], 0.026, wd, S.wood, { seg: 4 }); } geo.torus(x, 0.28, z, 0.29, 0.016, wd, S.wood, { seg: 9, tube: 3 }); geo.torus(x, y, z, R + 0.055, 0.03, wd, S.wood, { seg: 14, tube: 4 });
  geo.ball(x, y + 0.03, z, R, '#2f7fb8', S.gloss, { seg: 12, rings: 8 });
  for (const [a, e, q, sx] of [[-1.3, 0.5, 0.5, 1.2], [-1.9, 0.05, 0.4, 0.8], [-0.6, 0.3, 0.42, 1], [-2.6, 0.65, 0.45, 1.3], [0.4, 0.55, 0.5, 1]]) geo.ball(x + Math.cos(a) * Math.cos(e) * R * 0.62, y + 0.03 + Math.sin(e) * R * 0.62, z + Math.sin(a) * Math.cos(e) * R * 0.62, R * q, e > 0.4 ? '#5f9a4a' : '#d9b45a', S.gloss, { seg: 7, rings: 5, sx });
  geo.ball(x, y + R + 0.06, z, 0.03, '#d9a93a', S.gloss, { seg: 5, rings: 3 }); K.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.1);
}
/** מתקן מסתובב: ארבעה פנים של שורות על ציר (כ-130). rows — שם שורה */
export function spinner(K, x, z, rows, c = '#2a2e33', rot = 0.35, top = null) {
  K.at(x, z, rot, () => { const { geo, S } = K; geo.cyl(0, 0, 0, 0.3, 0.05, c, S.metal, { seg: 10 }); geo.cyl(0, 0.05, 0, 0.03, 1.75, '#b9c0c6', S.chrome, { seg: 5, caps: '' }); for (let k = 0; k < 4; k++) K.at(0, 0, k * Math.PI / 2, () => { for (let i = 0; i < 4; i++) { const y = 0.24 + i * 0.37; geo.box(-0.24, y - 0.02, -0.29, 0.24, y, -0.2, c, S.metal, { skip: 'k' }); K.row(rows[(i + k) % rows.length], -0.23, 0.23, y, -0.25, { sc: 0.86, deep: 0 }); } K.panel(0, 0.2, -0.2, 0.42, 1.5, shade(c, 1.5), S.gloss); }); geo.cyl(0, 1.76, 0, 0.3, 0.05, c, S.gloss, { seg: 10 }); K.solid(-0.3, -0.3, 0.3, 0.3, 1.7); if (top) for (const s of [0, Math.PI]) K.at(0, 0, s, () => { geo.box(-0.34, 1.8, -0.02, 0.34, 2.02, 0, c, S.gloss, { skip: 'k' }); K.sign(top, 0, 1.82, -0.025, 0.63, 0.18, 0.6); }); });
}

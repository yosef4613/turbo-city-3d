// בתי הכנסת בשכונות והישיבה מבפנים (r8-shuls) — הרהיטים, העיטורים והאנשים המשותפים. כל בית הוא קובץ קטן (shul_market, shul_old, shul_fresh, shul_yeshiva) שמרכיב מהם מקום משלו;
// הסדר היומי, התפילה והפעולות: shul_day.js.
// כבוד המקום: בלי אף מילה של תפילה או פסוק (הספרים, הפרוכת והלוחות — עיטור בלבד), בלי שמות קדושים, ובלי שום צורה שנראית כצלב. עזרת הנשים — יציע סגור בסורג אטום, בלי דמויות.
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { star, menorah } from '../../../shared/shuls.js';

export const GOLD = m('metal', '#d9a441', { gloss: 0.9 }), GLOW = m('flat', '#ffe3a8', { glow: 1, kind: 4 }), FLAME = m('flat', '#ffb347', { glow: 1 }), PAGE = m('paper', '#f2ead6');
const PI = Math.PI;

// ---------- צורות ----------
/** חצי עיגול מלא במישור שפונה אל ‎-z המקומי */
export function half(g, x, y, z, r, mt, n = 14, ao = 1) { for (let i = 0; i < n; i++) { const a = (i / n) * PI, b = ((i + 1) / n) * PI; g.quad([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x, y, z], [x, y, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], [0, 0, -1], mt, [[Math.cos(a) * r, Math.sin(a) * r], [0, 0], [0, 0], [Math.cos(b) * r, Math.sin(b) * r]], ao); } }
/** קשת (טבעת) בעובי, פונה אל ‎-z: r0 פנימי, r1 חיצוני, d — עומק אחורה; a0..a1 */
export function arch(g, x, y, z, r0, r1, d, mt, n = 14, a0 = 0, a1 = PI) {
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, C = [Math.cos(a), Math.cos(b)], S = [Math.sin(a), Math.sin(b)], P = (k, r, q = 0) => [x + C[k] * r, y + S[k] * r, z + q], mx = (C[0] + C[1]) / 2, my = (S[0] + S[1]) / 2, u = (r) => r * a, w = (r) => r * b;
    g.quad(P(0, r1), P(0, r0), P(1, r0), P(1, r1), [0, 0, -1], mt, [[u(r1), 0], [u(r1), r1 - r0], [w(r1), r1 - r0], [w(r1), 0]], 1);
    g.quad(P(0, r1, d), P(0, r1), P(1, r1), P(1, r1, d), [mx, my, 0], mt, [[u(r1), 0], [u(r1), d], [w(r1), d], [w(r1), 0]], 0.95, 1.05);
    g.quad(P(0, r0), P(0, r0, d), P(1, r0, d), P(1, r0), [-mx, -my, 0], mt, [[u(r0), 0], [u(r0), d], [w(r0), d], [w(r0), 0]], 0.72);
  }
}
const book = (g, x, y, z, c, w = 0.17, d = 0.24, h = 0.045) => { g.box(x, y, z, w, h, d, m('leather', c)); g.box(x + 0.006, y + 0.007, z - 0.004, w, h - 0.014, d - 0.016, PAGE, { noTop: true }); };
/** ספר פתוח (חלק, בלי כתב): שני עמודים */
const open = (g, x, y, z) => { g.box(x, y, z, 0.38, 0.016, 0.25, m('leather', '#5a2f22')); for (const s of [-1, 1]) { g.box(x + s * 0.09, y + 0.014, z, 0.17, 0.018, 0.23, PAGE); for (let i = 0; i < 4; i++) g.box(x + s * 0.09, y + 0.0322, z - 0.075 + i * 0.045, 0.12, 0.001, 0.012, m('flat', '#a99f8a')); } };
const COVER = ['#6b2a22', '#23405f', '#2f5540', '#5a3a1f', '#3b2a4a', '#7a4a1f'];

// ---------- העיטורים (קנבס) ----------
/** פרוכת: קטיפה בקפלים, מסגרת זהב, מנורה ומגן דוד */
export const parochet = (c0, c1, kind = 'menorah') => (g, w, h) => {
  const L = g.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 14; i++) L.addColorStop(i / 14, i % 2 ? c1 : c0); g.fillStyle = L; g.fillRect(0, 0, w, h);
  const G = '#e6b85a'; g.strokeStyle = G; g.lineWidth = w * 0.016; g.strokeRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12); g.lineWidth = w * 0.007; g.strokeRect(w * 0.095, w * 0.095, w * 0.81, h - w * 0.19);
  g.lineWidth = w * 0.012; g.beginPath(); g.moveTo(w * 0.2, h * 0.78); g.lineTo(w * 0.2, h * 0.42); g.arc(w / 2, h * 0.42, w * 0.3, PI, 0); g.lineTo(w * 0.8, h * 0.78); g.stroke();
  if (kind === 'menorah') { menorah(g, w / 2, h * 0.76, w * 0.46, '#ffd98a'); g.strokeStyle = G; star(g, w / 2, h * 0.17, w * 0.085); } else { star(g, w / 2, h * 0.45, w * 0.2); g.lineWidth = w * 0.01; for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; g.beginPath(); g.arc(w / 2 + Math.cos(a) * w * 0.27, h * 0.45 + Math.sin(a) * w * 0.27, w * 0.03, 0, 6.3); g.stroke(); } }
  g.fillStyle = G; for (let x = w * 0.07; x < w * 0.93; x += w * 0.035) g.fillRect(x, h * 0.925, w * 0.017, h * 0.055); g.fillRect(w * 0.05, h * 0.905, w * 0.9, h * 0.012);
};
/** ויטראז' של חלון קשת: שמיים, גבעות ועיטור; night — חשוך בחוץ */
export const stained = (pal, k, night) => (g, w, h) => {
  g.clearRect(0, 0, w, h); const r = w / 2; g.beginPath(); g.moveTo(0, h); g.lineTo(0, r); g.arc(r, r, r, PI, 0); g.lineTo(w, h); g.closePath(); g.save(); g.clip();
  const nx = 5, ny = Math.round((h / w) * nx); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = (((k % 2 ? i : nx - 1 - i) + j + k) % pal.length); /* פסים באלכסון: אף פעם לא נוצרת צורת פלוס */ g.fillStyle = pal[q]; g.fillRect((w * i) / nx, (h * j) / ny, w / nx + 1, h / ny + 1); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo((w * (i + 0.5)) / nx, (h * j) / ny); g.lineTo((w * (i + 1)) / nx, (h * (j + 0.5)) / ny); g.lineTo((w * (i + 0.5)) / nx, (h * (j + 1)) / ny); g.lineTo((w * i) / nx, (h * (j + 0.5)) / ny); g.fill(); }
  g.strokeStyle = '#3a3a40'; g.lineWidth = w * 0.014; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { g.beginPath(); g.moveTo((w * (i + 0.5)) / nx, (h * j) / ny); g.lineTo((w * (i + 1)) / nx, (h * (j + 0.5)) / ny); g.lineTo((w * (i + 0.5)) / nx, (h * (j + 1)) / ny); g.lineTo((w * i) / nx, (h * (j + 0.5)) / ny); g.closePath(); g.stroke(); }
  const cy = r * 1.05; g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(r, cy, r * 0.62, 0, 6.3); g.fill(); g.strokeStyle = '#2f5f9a'; star(g, r, cy, r * 0.44, r * 0.075); g.strokeStyle = '#3a3a40'; g.lineWidth = w * 0.02; g.beginPath(); g.arc(r, cy, r * 0.62, 0, 6.3); g.stroke();
  if (night) { g.fillStyle = 'rgba(12,16,34,.66)'; g.fillRect(0, 0, w, h); } g.restore();
};
export const PALS = { warm: ['#f2c14e', '#e88d3a', '#f6dfa0', '#c7522a', '#7fb3d5', '#f4e8c1'], blue: ['#5fa8d3', '#1b6ca8', '#bfe0ee', '#2a9d8f', '#f2d16b', '#8ecae6'], green: ['#8fbf6a', '#f2d16b', '#4f9d69', '#e9f0c9', '#5fa8d3', '#f0a04b'] };
/** לוח הזמנים — מסך חי: השעה, התפילות של היום, והבאה מסומנת */
export const zmanim = (title, rows, next) => (g, w, h, t, R) => {
  const tod = R && R.tod ? R.tod() : 12, L = rows(), n = next(tod); g.fillStyle = '#3f2817'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7efdd'; g.fillRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
  g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#4a2f1a'; const F = (b, s) => { g.font = `${b} ${s}px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif`; };
  F(800, w * 0.085); g.fillText(title, w / 2, h * 0.09); F(600, w * 0.06); g.fillStyle = '#8a5a33'; const mm = Math.floor((tod % 1) * 60); g.fillText('השעה ' + Math.floor(tod) + ':' + String(mm).padStart(2, '0'), w / 2, h * 0.17);
  g.strokeStyle = '#c79a4a'; g.lineWidth = w * 0.008; g.beginPath(); g.moveTo(w * 0.1, h * 0.215); g.lineTo(w * 0.9, h * 0.215); g.stroke(); const rh = Math.min(h * 0.1, (h * 0.74) / Math.max(1, L.length));
  L.forEach((q, i) => { const y = h * 0.225 + rh * (i + 0.55), on = q === n || (n && q.name === n.name && q.at === n.at); if (on) { g.fillStyle = '#f0cf86'; g.fillRect(w * 0.07, y - rh * 0.46, w * 0.86, rh * 0.92); } g.fillStyle = q.head ? '#8a5a33' : '#33261a'; F(on || q.head ? 800 : 600, rh * 0.58); g.textAlign = 'right'; g.fillText(q.name, w * 0.89, y); g.textAlign = 'left'; g.fillText(q.time || '', w * 0.11, y); });
};

// ---------- הרהיטים ----------
/** ארון קודש על הקיר שמול הכניסה (עומד על z של הקיר), עם מדרגות, עמודים, קשת, פרוכת ונר תמיד. T — ערכת צבעים. מחזיר front — מקום העמידה לפניו */
export function ark(K, x, z, T, o = {}) {
  const w = o.w || 3, h = o.h || 4.6, d = 0.85, wd = m(T.tex || 'veneer', T.wood, { gloss: 0.4 }), w2 = m(T.tex || 'veneer', T.wood2, { gloss: 0.4 }), st = m('marble', T.step || '#e6dcc6'), hw = w * 0.31, ys = h * 0.6;
  K.put([x, z + d / 2 + 0.1, PI], w, d, h, (g) => {
    for (let i = 0; i < 3; i++) { const q = 0.55 * (3 - i); g.box(0, i * 0.14, -d / 2 - q / 2 + 0.3, w + 0.5 - i * 0.3, 0.14, d + q - 0.1, st, { bev: 0.015 }); }
    g.box(0, 0.42, d * 0.16, w, h - 0.42 - w * 0.16, d * 0.68, wd); g.box(0, 0.42, -0.02, w + 0.1, 0.32, d, w2, { bev: 0.02 });
    // הגומחה, הקשת והכותרת
    const zf = -d * 0.18 - 0.01; g.plane(0, 0.74, zf, hw * 2, ys - 0.74, m('flat', T.inner || '#2a1d14')); half(g, 0, ys, zf, hw, m('flat', T.inner || '#2a1d14')); arch(g, 0, ys, zf - 0.12, hw, hw + 0.2, 0.12, GOLD, 18); arch(g, 0, ys, zf - 0.05, hw + 0.2, hw + 0.34, 0.05, w2, 18);
    for (const s of [-1, 1]) {
      const cx = s * (w / 2 - 0.24); g.cyl(cx, 0.74, -d / 2 + 0.12, 0.15, 0.13, ys - 0.5, m('marble', T.col || '#efe6d2'), 16); g.cyl(cx, 0.72, -d / 2 + 0.12, 0.2, 0.17, 0.14, GOLD, 16); g.cyl(cx, ys + 0.2, -d / 2 + 0.12, 0.15, 0.22, 0.2, GOLD, 16);
      g.box(s * (hw + 0.1), 0.74, zf - 0.08, 0.1, ys - 0.74, 0.1, GOLD); g.ball(cx, h - w * 0.16 + 0.42, 0.02, 0.15, 0.15, 0.15, GOLD, 12, 8); g.box(cx, h - w * 0.16 + 0.1, 0.02, 0.42, 0.18, 0.42, w2, { bev: 0.03 });
    }
    g.box(0, ys + hw + 0.3, -d * 0.12, w + 0.12, 0.2, d * 0.86, w2, { bev: 0.03, bottom: true }); g.box(0, ys + hw + 0.5, -d * 0.12, w + 0.28, 0.07, d, GOLD, { bottom: true });
    // הראש: קשת עם קרניים ושני לוחות חלקים
    const yt = ys + hw + 0.57, R = w * 0.3; half(g, 0, yt, zf - 0.06, R, wd, 16); arch(g, 0, yt, zf - 0.14, R, R + 0.11, 0.3, GOLD, 16);
    for (const s of [-1, 1]) { g.box(s * 0.17, yt + 0.12, zf - 0.13, 0.3, R * 0.44, 0.07, m('marble', '#f7f1e2')); half(g, s * 0.17, yt + 0.12 + R * 0.44, zf - 0.166, 0.15, m('marble', '#f7f1e2'), 10); }
  }, { a: 0.6 });
  const pw = hw * 2 - 0.02, ph = ys - 0.8 + hw * 0.55; K.sign({ x, z: z + d * 0.86, y: 0.8, w: pw, h: ph, yaw: PI, px: 300, draw: parochet(T.par[0], T.par[1], T.motif) });
  // נר תמיד: שרשרת, כוס זהב ואור
  const yl = ys + hw - 0.35 + (o.lamp || 0), zl = z + d + 0.75; K.put([x, zl, 0], 0, 0, 0, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([Math.cos(a) * 0.1, yl + 0.2, Math.sin(a) * 0.1], [0, yl + 0.95, 0], 0.007, GOLD, 4); } g.rod([0, yl + 0.95, 0], [0, K.R.h, 0], 0.008, GOLD, 4); g.cyl(0, yl, 0, 0.05, 0.13, 0.2, GOLD, 12, { bottom: true }); g.ball(0, yl + 0.23, 0, 0.055, 0.09, 0.055, FLAME, 8, 6); });
  return { front: { x, z: z + d + 2.0, yaw: 0 }, x, z };
}
/** עמוד התפילה (לחזן): דוכן עם לוח משופע, מנורת עמוד קטנה. הפנים של העומד — אל הארון */
export function amud(K, x, z, T, yaw = 0) {
  const w = m(T.tex || 'veneer', T.wood, { gloss: 0.4 }), w2 = m(T.tex || 'veneer', T.wood2);
  const r = K.put([x, z, yaw], 0.86, 0.5, 1.2, (g) => { g.box(0, 0, 0, 0.86, 0.1, 0.5, w2, { bev: 0.02 }); g.box(0, 0.1, 0, 0.72, 0.92, 0.38, w); g.box(0, 1.02, 0, 0.86, 0.05, 0.5, w2, { bev: 0.015, bottom: true }); g.quad([-0.38, 1.08, 0.22], [0.38, 1.08, 0.22], [0.38, 1.22, -0.2], [-0.38, 1.22, -0.2], [0, 0.95, 0.31], m('fabric', T.cloth), [[0, 0], [0.76, 0], [0.76, 0.45], [0, 0.45]], 1); g.box(0, 1.07, -0.2, 0.76, 0.16, 0.03, w2); open(g, 0, 1.15, 0.0); for (const s of [-1, 1]) { g.cyl(s * 0.36, 1.07, -0.2, 0.022, 0.016, 0.3, GOLD, 8); g.ball(s * 0.36, 1.41, -0.2, 0.05, 0.06, 0.05, GLOW, 8, 6); } g.box(0, 0.3, 0.195, 0.4, 0.5, 0.01, w2); });
  r.stand = K.pt(r, 0, 0.62); return r;
}
/** בימה: משטח מוגבה עם מעקה פתוח מצד ומצד, שולחן הקריאה במפה */
export function bimah(K, x, z, T, o = {}) {
  const w = o.w || 2.6, d = o.d || 2.5, H = 0.3, fl = m('wood', T.floor || '#8a5a33'), w1 = m(T.tex || 'veneer', T.wood, { gloss: 0.4 }), w2 = m(T.tex || 'veneer', T.wood2);
  K.put([x, z, 0], w, d, H + 1, (g) => {
    g.box(0, 0, 0, w + 0.3, H / 2, d + 0.3, m('marble', T.step || '#e6dcc6'), { bev: 0.02 }); g.box(0, H / 2, 0, w, H / 2, d, w2, { top: fl, bev: 0.015 });
    for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.06), H + 0.86, 0, 0.1, 0.07, d - 0.1, w1, { bottom: true, bev: 0.02 }); for (let i = 0; i <= 8; i++) { const q = -d / 2 + 0.1 + ((d - 0.2) * i) / 8; if (i % 4 === 0) { g.box(s * (w / 2 - 0.06), H, q, 0.13, 1.02, 0.13, w1, { bev: 0.02 }); g.ball(s * (w / 2 - 0.06), H + 1.09, q, 0.085, 0.085, 0.085, GOLD, 10, 7); } else { g.cyl(s * (w / 2 - 0.06), H, q, 0.028, 0.028, 0.45, w1, 7, { noTop: true }); g.cyl(s * (w / 2 - 0.06), H + 0.45, q, 0.028, 0.045, 0.42, w1, 7, { noTop: true }); } } }
    g.box(0, H, -0.25, 1.5, 0.86, 0.72, w1, { bev: 0.02 }); g.box(0, H + 0.86, -0.25, 1.66, 0.05, 0.86, w2, { bottom: true }); g.box(0, H + 0.9, -0.25, 1.62, 0.02, 0.84, m('fabric', T.cloth)); for (const s of [-1, 1]) g.plane(0, H + 0.46, -0.25 + s * 0.43 * (s > 0 ? 1 : 1), 1.62, 0.46, m('fabric', T.cloth)); g.box(0, H + 0.44, -0.69, 1.62, 0.03, 0.01, GOLD);
  });
  K.sign({ x, z: z - 0.25 - 0.45, y: H + 0.5, w: 0.44, h: 0.38, yaw: 0, px: 128, key: 'shul-star-' + T.cloth, draw: (g, a, b) => { g.fillStyle = T.cloth; g.fillRect(0, 0, a, b); g.strokeStyle = '#e6b85a'; star(g, a / 2, b / 2, b * 0.4, b * 0.06); } });
  return { x, z, front: { x, z: z + d / 2 + 0.7, yaw: 0 } };
}
/** שורת ספסל: הפנים לכיוון yaw, ומאחורי המשענת — לוח ספרים לשורה שמאחור (back). desk — גם לוח לפני השורה הראשונה. מחזיר seats[] ו-stand[] */
export function pew(K, x, z, yaw, w, T, o = {}) {
  const wd = m(T.tex || 'veneer', T.wood, { gloss: 0.35 }), w2 = m(T.tex || 'veneer', T.wood2), n = o.n || Math.max(2, Math.floor(w / 0.72)), seed = Math.abs(Math.round(x * 7 + z * 13));
  const r = K.put([x, z, yaw], w, 0.5, 0.95, (g) => {
    for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.03), 0, 0.02, 0.06, 0.92, 0.5, w2, { bev: 0.02 }); } g.box(0, 0.4, -0.02, w - 0.1, 0.05, 0.46, wd, { bottom: true, bev: 0.012 }); if (T.pad) g.box(0, 0.45, -0.03, w - 0.16, 0.035, 0.4, m('fabric', T.pad), { bev: 0.012 }); g.box(0, 0.45, 0.22, w - 0.1, 0.48, 0.045, wd); g.box(0, 0.1, 0.16, w - 0.1, 0.28, 0.03, w2);
    if (o.back !== false) { g.quad([-w / 2 + 0.04, 0.93, 0.56], [w / 2 - 0.04, 0.93, 0.56], [w / 2 - 0.04, 1.0, 0.22], [-w / 2 + 0.04, 1.0, 0.22], [0, 0.98, 0.2], wd, [[0, 0], [w, 0], [w, 0.35], [0, 0.35]], 1); g.box(0, 0.9, 0.555, w - 0.08, 0.05, 0.025, w2, { bottom: true }); g.quad([w / 2 - 0.04, 0.92, 0.56], [-w / 2 + 0.04, 0.92, 0.56], [-w / 2 + 0.04, 0.96, 0.22], [w / 2 - 0.04, 0.96, 0.22], [0, -1, 0], w2, [[0, 0], [w, 0], [w, 0.3], [0, 0.3]], 0.7); g.box(0, 0.5, 0.38, w - 0.12, 0.02, 0.28, w2, { bottom: true }); for (let i = 0; i < n; i++) if ((i * 5 + seed) % 3) book(g, -w / 2 + 0.36 + (i * (w - 0.7)) / Math.max(1, n - 1), 0.955, 0.39, COVER[(i + seed) % 6]); }
    if (o.desk) { g.box(0, 0, -0.98, w, 0.9, 0.05, wd); g.quad([-w / 2, 0.92, -0.64], [w / 2, 0.92, -0.64], [w / 2, 1.0, -0.98], [-w / 2, 1.0, -0.98], [0, 0.98, 0.2], wd, [[0, 0], [w, 0], [w, 0.35], [0, 0.35]], 1); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.03), 0, -0.82, 0.06, 0.93, 0.34, w2); }
  });
  if (o.back !== false) { const q = K.pt(r, 0, 0.4); K.solid(q.x, q.z, w, 0.32, yaw, 1, { a: 0.35 }); } if (o.desk) { const q = K.pt(r, 0, -0.82); K.solid(q.x, q.z, w, 0.36, yaw, 1, { a: 0.35 }); }
  r.seats = []; r.stand = []; for (let i = 0; i < n; i++) { const u = -w / 2 + 0.36 + (i * (w - 0.72)) / (n - 1); r.seats.push({ ...K.pt(r, u, -0.02), sit: true }); r.stand.push(K.pt(r, u, -0.42)); } return r;
}
/** גוף הסטנדר: ארונית מלאה. לא עמוד עם מדף — הצללית שלו מהצד נראתה כמו צלב */
export const standBody = (g, w, w2, H) => { g.box(0, 0, 0, 0.5, 0.07, 0.42, w2, { bev: 0.02 }); g.box(0, 0.07, 0, 0.42, H - 0.12, 0.32, w, { noTop: true }); g.box(0, H * 0.42, -0.165, 0.34, H * 0.42, 0.012, w2, { ao: 1 }); g.box(0, 0.16, -0.165, 0.34, H * 0.2, 0.012, w2, { ao: 1 }); g.box(0, 0.16, 0.165, 0.34, H - 0.34, 0.012, w2, { ao: 1 }); g.box(0, H - 0.05, 0, 0.5, 0.06, 0.38, w2, { bottom: true, bev: 0.01 }); };
/** סטנדר: דוכן לימוד עם ספר פתוח. העומד/היושב — בצד ‎+z המקומי */
export function shtender(K, x, z, yaw, T, o = {}) {
  const w = m(T.tex || 'veneer', o.color || T.wood, { gloss: 0.35 }), w2 = m(T.tex || 'veneer', T.wood2), H = o.low ? 0.84 : 1.08;
  const r = K.put([x, z, yaw], 0.56, 0.44, H + 0.12, (g) => { standBody(g, w, w2, H); g.quad([-0.28, H, 0.2], [0.28, H, 0.2], [0.28, H + 0.13, -0.2], [-0.28, H + 0.13, -0.2], [0, 0.95, 0.31], w, [[0, 0], [0.56, 0], [0.56, 0.42], [0, 0.42]], 1); g.quad([0.28, H - 0.03, 0.2], [-0.28, H - 0.03, 0.2], [-0.28, H + 0.1, -0.2], [0.28, H + 0.1, -0.2], [0, -1, 0], w2, [[0, 0], [0.56, 0], [0.56, 0.4], [0, 0.4]], 0.7); g.box(0, H - 0.02, 0.205, 0.56, 0.05, 0.02, w2, { bottom: true }); if (!o.bare) open(g, 0, H + 0.06, 0.01); });
  r.stand = K.pt(r, 0, 0.55); return r;
}
/** שולחן לימוד עם ספרים פתוחים וספסלים/כיסאות משני הצדדים (w לאורך x של yaw) */
export function studyTable(K, x, z, yaw, T, o = {}) {
  const w = o.w || 2.4, n = o.n || 2, r = K.table([x, z, yaw], { w, d: o.d || 0.95, chairs: n, color: T.wood, legs: T.wood2, chairKind: 'wood', chairColor: T.chair });
  K.put([x, z, yaw], 0, 0, 0, (g) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = -w / 2 + (w * (i + 0.5)) / n; g.at(...((p) => [p.x, p.z, p.yaw])(K.pt([x, z, yaw], u, s * 0.24, s < 0 ? PI : 0)), 0); open(g, 0, 0.752, 0); } g.at(x, z, yaw, 0); for (let i = 0; i < 3; i++) book(g, (i - 1) * 0.02, 0.752 + i * 0.046, 0.02, COVER[(i + n) % 6]); });
  return r;
}
/** ארון ספרים גבוה לאורך קיר, עם כרכוב */
export function bookcase(K, p, w, h, T, o = {}) { const r = K.shelf(p, { w, h, d: 0.36, kind: 'books', color: T.wood, n: Math.round(h / 0.42), ...o }); K.put(p, 0, 0, 0, (g) => { g.box(0, h, 0, w + 0.08, 0.09, 0.44, m('veneer', T.wood2), { bev: 0.02, bottom: true }); }); return r; }
/** חלון ויטראז' מקושת על קיר: מקום מ-K.wall, רוחב, תחתית וגובה כולל */
export function window_(K, p, w, y, h, pal, k, night, T = {}) {
  const r = w / 2, st = m('marble', T.frame || '#e9dfc9'); K.put(p, 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * (r + 0.09), y, 0, 0.18, h - r, 0.16, st, { ao: 1 }); arch(g, 0, y + h - r, -0.08, r, r + 0.18, 0.16, st, 14); g.box(0, y - 0.1, -0.04, w + 0.56, 0.1, 0.26, st, { bottom: true, ao: 1 }); });
  const f = K.pt(p, 0, -0.012); K.sign({ x: f.x, z: f.z, y, w, h, yaw: p.yaw, px: 176, glow: night ? 0 : 1, key: 'shul-win-' + PALS[pal][0] + k + (night ? 'n' : 'd') + Math.round((h / w) * 10), draw: stained(PALS[pal], k, night) });
}
/** שטיח חלק עם מסגרת */
export function runner(K, x, z, w, d, c, edge) { const g = K.G; g.at(0, 0, 0, 0); g.flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.012, m('carpet', edge), true); g.flat(x - w / 2 + 0.09, z - d / 2 + 0.09, x + w / 2 - 0.09, z + d / 2 - 0.09, 0.016, m('carpet', c), true); g.flat(x - w / 2 + 0.2, z - d / 2 + 0.2, x + w / 2 - 0.2, z + d / 2 - 0.2, 0.019, m('carpet', edge), true); g.flat(x - w / 2 + 0.23, z - d / 2 + 0.23, x + w / 2 - 0.23, z + d / 2 - 0.23, 0.022, m('carpet', c), true); }
/** נברשת: טבעת זהב עם נורות */
export function chandelier(K, x, z, y, r = 0.8, n = 10, T = {}) {
  K.put([x, z, 0], 0, 0, 0, (g) => { const mt = T.lampM || GOLD; g.rod([0, y + 0.5, 0], [0, K.R.h, 0], 0.014, mt, 5); g.ball(0, y + 0.42, 0, 0.1, 0.14, 0.1, mt, 10, 7); g.cyl(0, y - 0.12, 0, 0.03, 0.09, 0.5, mt, 10); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, P = [Math.cos(a) * r, y, Math.sin(a) * r], Q = [Math.cos(b) * r, y, Math.sin(b) * r]; g.rod(P, Q, 0.026, mt, 5); if (i % 2 === 0) g.rod([0, y + 0.36, 0], [P[0], y + 0.02, P[2]], 0.012, mt, 4); g.cyl(P[0], y, P[2], 0.05, 0.035, 0.05, mt, 8); g.cyl(P[0], y + 0.05, P[2], 0.018, 0.018, 0.12, m('flat', '#fbf6e8'), 6); g.ball(P[0], y + 0.21, P[2], 0.034, 0.055, 0.034, GLOW, 7, 5); } });
  return { x, z, y, w: 0.4, d: 0.4, hide: true, power: 1.15, range: 5.2 };
}
/** עזרת הנשים: יציע סגור. ריצפה בולטת מהקיר s, סורג עץ אטום מהרצפה שלו עד למעלה (מאחוריו וילון) — רואים אור רך, ולא רואים פנימה */
export function gallery(K, x0, x1, z, dep, y, top, T, o = {}) {
  const w1 = m(T.tex || 'veneer', T.wood, { gloss: 0.3 }), w2 = m(T.tex || 'veneer', T.wood2), W = x1 - x0, zf = z - dep;
  K.put([(x0 + x1) / 2, zf, 0], 0, 0, 0, (g) => {
    g.box(0, y, dep / 2, W, 0.28, dep, m('plaster', T.wall || '#efe5d0'), { bottom: true, front: w1 }); g.box(0, y + 0.28, 0.03, W, 0.62, 0.08, w1, { bev: 0.02 }); g.box(0, y + 0.88, 0.02, W, 0.08, 0.16, w2, { bottom: true, bev: 0.02 }); g.box(0, top - 0.12, 0.03, W, 0.12, 0.14, w2, { bottom: true });
    g.plane(0, y + 0.95, 0.1, W, top - y - 1.05, m('fabric', T.curtain || '#e9dcc0', { glow: 0.12 })); const n = Math.max(1, Math.round(W / 1.5)), a0 = y + 0.96, H = top - 0.12 - a0;
    for (let i = 0; i <= n; i++) g.box(-W / 2 + 0.05 + ((W - 0.1) * i) / n, y + 0.28, 0, 0.1, top - y - 0.3, 0.12, w2);
    for (let i = 0; i < n; i++) { const c = -W / 2 + 0.05 + ((W - 0.1) * (i + 0.5)) / n, cw = (W - 0.1) / n - 0.1, q = 0.2; for (let u = -H; u < cw; u += q) for (const s of [1, -1]) { let xa = u, ya = 0, xb = u + H, yb = H; if (xa < 0) { ya = -xa; xa = 0; } if (xb > cw) { yb -= xb - cw; xb = cw; } if (yb - ya < 0.05) continue; const X = (v) => c + s * (v - cw / 2); g.rod([X(xa), a0 + ya, 0.05 + s * 0.008], [X(xb), a0 + yb, 0.05 + s * 0.008], 0.013, w1, 3); } } // סורג באלכסון
    for (const u of o.posts || []) { g.cyl(u, 0, 0.12, 0.13, 0.11, y, m('marble', T.col || '#efe6d2'), 14); g.cyl(u, 0, 0.12, 0.18, 0.15, 0.16, GOLD, 14); g.cyl(u, y - 0.18, 0.12, 0.12, 0.19, 0.18, GOLD, 14); }
  });
  for (const u of o.posts || []) K.solid((x0 + x1) / 2 + u, zf + 0.12, 0.3, 0.3, 0, 3);
}
/** קופת צדקה על עמוד: קופת נחושת עם חריץ */
export function tzedaka(K, x, z, yaw, T) {
  const r = K.put([x, z, yaw], 0.42, 0.36, 1.25, (g) => { g.box(0, 0, 0, 0.42, 0.06, 0.36, m('veneer', T.wood2), { bev: 0.02 }); g.cyl(0, 0.06, 0, 0.09, 0.07, 0.78, m('veneer', T.wood), 12); g.box(0, 0.84, 0, 0.4, 0.05, 0.34, m('veneer', T.wood2), { bev: 0.015, bottom: true }); g.box(0, 0.89, 0, 0.3, 0.3, 0.24, m('metal', '#c98a4a', { gloss: 0.8 }), { bev: 0.03 }); g.box(0, 1.19, 0, 0.13, 0.012, 0.025, m('flat', '#1c140d')); g.cyl(0, 0.98, -0.125, 0.03, 0.03, 0.05, GOLD, 8); });
  K.sign({ x: K.pt(r, 0, -0.128).x, z: K.pt(r, 0, -0.128).z, y: 1.03, w: 0.24, h: 0.1, yaw, text: 'צדקה', bg: '#7a4a22', fg: '#ffe2a6', px: 128 }); return r;
}
/** כיור נטילה עם כלי */
export function washing(K, p, T, w = 1.2) { return K.put(p, w, 0.5, 0.95, (g) => { g.box(0, 0, 0.03, w, 0.82, 0.44, m('marble', T.step || '#e6dcc6')); g.box(0, 0.82, 0, w + 0.06, 0.08, 0.52, m('marble', '#f3ecdc'), { bev: 0.02 }); g.box(0, 0.895, -0.02, w * 0.8, 0.012, 0.32, m('flat', '#a9b9bf', { gloss: 0.7 })); g.box(0, 0.9, 0.25, w, 0.75, 0.03, m('tile', T.tile || '#cfe0dd')); for (const s of w > 0.9 ? [-0.3, 0.3] : [0]) { g.rod([s, 1.25, 0.24], [s, 1.25, 0.06], 0.016, GOLD, 6); g.rod([s, 1.25, 0.06], [s, 1.18, 0.06], 0.014, GOLD, 6); } g.cyl(0, 0.9, 0.1, 0.05, 0.06, 0.13, m('metal', '#c98a4a', { gloss: 0.85 }), 12); for (const s of [-1, 1]) g.rod([s * 0.055, 1.0, 0.1], [s * 0.1, 0.95, 0.1], 0.008, m('metal', '#c98a4a'), 5); }); }
/** חפצים ניידים: ערמת ספרים, מגש, תיבת סידורים */
export const pile = (n, s = 0) => (g) => { for (let i = 0; i < n; i++) book(g, (i % 2) * 0.012, i * 0.047, (i % 3) * 0.01, COVER[(i + s) % 6]); };
export const row = (n, s = 0) => (g) => { for (let i = 0; i < n; i++) { const h = 0.23 + ((i * 7 + s) % 4) * 0.012; g.box(-n * 0.025 + i * 0.05, 0, 0, 0.046, h, 0.17, m('leather', COVER[(i + s) % 6]), { ao: 1 }); g.box(-n * 0.025 + i * 0.05, h * 0.7, -0.087, 0.036, 0.012, 0.003, GOLD); } };
export { book, open, COVER };

// ---------- האנשים (גברים, בחורים וילדים בלבד) ----------
const SK = ['#cf9f80', '#c99673', '#e0b494', '#b98462', '#d8a988', '#e6c0a0'], HR = ['#2e241d', '#1e1713', '#4a3a2e', '#6b5440'];
const P = (id, age, o) => { const n = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0, old = age > 58, hair = old ? '#c9c5bd' : HR[n % 4]; return { id: 'shul-' + id, height: 1.7 + (n % 9) / 80, age, skin: SK[n % 6], build: { width: 0.97 + (n % 5) / 40, belly: age > 40 ? 0.3 : 0.05, shoulders: 1 }, hair: { style: old ? 'receding' : 'short', color: hair }, beard: { style: 'full', color: hair }, glasses: null, face: { jaw: 1, nose: ['straight', 'round', 'big'][n % 3], cheeks: 0.45, wrinkles: Math.max(0, (age - 38) / 45) }, anim: { posture: old ? 0.3 : 0.06, energy: 0.35, gesture: 'calm' }, ...o }; };
const SUIT = (main = '#1b1c21') => ({ top: 'suit', shirt: '#f6f5f0', main, trousers: '#1a1b20', trim: main, shoes: '#111214' }), SHIRT = { top: 'shirt', shirt: '#f6f5f0', main: '#f6f5f0', trousers: '#1c1d23', trim: '#1c1d23', shoes: '#111214' };
export const LOOKS = {
  shamash: P('shamash', 66, { outfit: { top: 'vest', shirt: '#f3f0e6', main: '#33363f', trousers: '#23252c', trim: '#33363f', shoes: '#1a1512' }, accessories: ['kippah', 'peyot'], build: { width: 1.04, belly: 0.5, shoulders: 1 } }),
  rav: P('rav', 72, { outfit: SUIT(), accessories: ['hat', 'peyot'], glasses: { style: 'round', color: '#2a2a2a' } }),
  avrech: P('avrech', 33, { outfit: SUIT(), accessories: ['hat', 'peyot'] }), avrech2: P('avrech2', 38, { outfit: SUIT('#20242e'), accessories: ['hat'], glasses: { style: 'rect', color: '#2a2a2a' } }), abba: P('abba', 44, { outfit: SUIT('#22252d'), accessories: ['kippah', 'tzitzit'] }),
  baal: P('baal', 52, { outfit: { ...SUIT('#4b4238'), trousers: '#2c2a28' }, accessories: ['kippah'], beard: { style: 'short', color: '#6a6058' } }), saba: P('saba', 76, { outfit: SUIT('#2a2623'), accessories: ['hat'] }),
  bochur: P('bochur', 19, { outfit: SHIRT, accessories: ['kippah', 'peyot', 'tzitzit'], beard: { style: 'none', color: '#2e241d' } }), bochur2: P('bochur2', 21, { outfit: SHIRT, accessories: ['kippah', 'tzitzit'], beard: { style: 'stubble', color: '#4a3a2e' }, glasses: { style: 'round', color: '#22262c' } }), bochur3: P('bochur3', 20, { outfit: SUIT('#1d2027'), accessories: ['hat', 'peyot'], beard: { style: 'none', color: '#1e1713' } }),
  yeled: P('yeled', 10, { height: 1.36, build: { width: 0.9, belly: 0, shoulders: 0.9 }, outfit: { ...SHIRT, trousers: '#26304a' }, accessories: ['kippah', 'peyot', 'tzitzit'], beard: { style: 'none', color: '#2e241d' }, anim: { posture: 0, energy: 0.8, gesture: 'lively' } }),
  cook: P('cook', 48, { outfit: { top: 'shirt', shirt: '#fbfbf8', main: '#fbfbf8', trousers: '#3a404b', trim: '#c8372d', shoes: '#1c1c1e' }, accessories: ['kippah', 'rag'], build: { width: 1.08, belly: 0.55, shoulders: 1 } }),
};

/** טלית על הכתפיים והגב (שחרית): רשת קטנה אחת לכל העטופים. מרחב הדמות: הפנים אל ‎-z */
let TG = null, TM = null;
export function tallit() {
  if (!TG) {
    const pos = [], nor = [], col = [], idx = [], NU = 16, V = [[1.55, 0.09, 0.09], [1.47, 0.27, 0.16], [1.2, 0.33, 0.21], [0.98, 0.335, 0.225], [0.93, 0.337, 0.228], [0.9, 0.338, 0.23], [0.85, 0.34, 0.232], [0.81, 0.341, 0.234], [0.72, 0.343, 0.238]], c0 = new THREE.Color('#f3efe4'), c1 = new THREE.Color('#23262e');
    for (let j = 0; j + 1 < V.length; j++) { const c = j === 3 || j === 5 ? c1 : c0, b = pos.length / 3; for (const q of [V[j], V[j + 1]]) for (let i = 0; i <= NU; i++) { const a = (0.06 + (i / NU) * 0.88) * PI * 2 - PI / 2, k = 1 + 0.05 * Math.sin(i * 2.3), x = Math.cos(a), z = Math.sin(a), s = 0.8 + 0.2 * Math.sin(i * 2.3 + 1.2); pos.push(x * q[1] * k, q[0], z * q[2] * k + 0.01); nor.push(x, 0.25, z); col.push(c.r * s, c.g * s, c.b * s); } for (let i = 0; i < NU; i++) { const p = b + i, r = b + NU + 1 + i; idx.push(p, p + 1, r + 1, p, r + 1, r); } }
    TG = new THREE.BufferGeometry(); TG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); TG.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); TG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); TG.setIndex(idx); TM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); TM.fog = false; TM.name = 'shul-tallit';
  }
  const me = new THREE.Mesh(TG, TM); me.name = 'shul-tallit'; return me;
}

// החווה — הציורים של אטלס השלטים: שלטי המבנים, שלטי החלקות, לוח המחירים, וכרטיסי העלים של העצים. הכול בקנבס, בלי קובצי תמונה.
import { brandBitmap, drawBrandBitmap, drawLogo, FONT } from '../city/brands.js';
import { hash1 } from '../city/geo.js';

const DEEP = '#263e17', CREAM = '#f3e7cd', GOLD = '#f2c53d', RED = '#a3281f';
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function txt(g, s, x, y, size, max, color, { w = 900, stroke = null, sw = 0.14, align = 'center' } = {}) {
  g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.font = `${w} ${size}px ${FONT}`;
  const m = g.measureText(s).width; if (m > max) g.font = `${w} ${(size * max) / m}px ${FONT}`;
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = size * sw; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}
// הלוגו (וקטורי, מאות מסלולים) מצויר פעם אחת ב-Worker ומודבק מוקטן; אם עוד לא מוכן — ציור ישיר
const LW = 300, LH = 251;
export const loadLogo = () => brandBitmap('farmmarket', 'logo', LW, LH) || Promise.resolve(false);
function logo(g, x, y, w, h) { const s = Math.min(w / LW, h / LH); g.save(); g.translate(x + (w - LW * s) / 2, y + (h - LH * s) / 2); g.scale(s, s); if (!drawBrandBitmap(g, 'farmmarket', 'logo', 0, 0, LW, LH)) drawLogo(g, 'farmmarket', 0, 0, LW, LH); g.restore(); }
// לוחות עץ אופקיים עם סיבים
function planks(g, w, h, base, n = 4) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${hash1(i * 7 + n) > 0.5 ? '255,235,200' : '30,14,4'},${0.05 + hash1(i * 3 + 1) * 0.09})`; g.fillRect(0, (i * h) / n, w, h / n);
    g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(0, (i * h) / n, w, Math.max(1, h * 0.012));
    g.strokeStyle = 'rgba(30,14,4,.16)'; g.lineWidth = Math.max(1, h * 0.006);
    for (let k = 0; k < 5; k++) { const y = ((i + 0.15 + k * 0.17) * h) / n; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + h * 0.02 * (hash1(i + k * 9) - 0.5), w * 0.6, y - h * 0.02, w, y); g.stroke(); }
  }
}
const frame = (g, w, h, c, t = 0.05) => { g.strokeStyle = c; g.lineWidth = h * t; const i = h * t * 1.1; rr(g, i, i, w - 2 * i, h - 2 * i, h * 0.08); g.stroke(); };

// שלט הקשת של השער
export const gate = (g, w, h) => {
  planks(g, w, h, '#6d4526', 5); frame(g, w, h, GOLD, 0.045);
  for (const s of [0.1, 0.9]) sprig(g, w * s, h * 0.52, h * 0.3, s < 0.5 ? 1 : -1);
  txt(g, 'חוות טורבו', w / 2, h * 0.53, h * 0.66, w * 0.68, '#fff3d2', { stroke: '#2c1809', sw: 0.12 });
};
// שיבולת חיטה
function sprig(g, x, y, r, s) {
  g.strokeStyle = GOLD; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(x - s * r * 0.35, y + r); g.quadraticCurveTo(x, y, x + s * r * 0.1, y - r * 0.9); g.stroke();
  g.fillStyle = GOLD; for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { g.save(); g.translate(x + s * r * (0.02 + i * 0.02), y + r * (0.35 - i * 0.28)); g.rotate(e * 0.7); g.beginPath(); g.ellipse(0, -r * 0.16, r * 0.085, r * 0.2, 0, 0, 7); g.fill(); g.restore(); }
}
// חנות התוצרת: הלוגו מימין, השם והסיסמה
export const shop = (sub = 'ישר מהשדה · תוצרת טרייה כל יום') => (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.fillStyle = DEEP; g.fillRect(0, h * 0.86, w, h * 0.14); frame(g, w, h, DEEP, 0.045);
  const s = h * 0.74; logo(g, w - s * 1.32, h * 0.08, s * 1.2, s);
  const x = (w - s * 1.3) / 2 + w * 0.012, mw = w - s * 1.5;
  txt(g, 'חנות התוצרת של החווה', x, h * 0.34, h * 0.34, mw, DEEP); txt(g, sub, x, h * 0.66, h * 0.17, mw * 0.94, '#8c6a12', { w: 700 });
};
export const logoOnly = (g, w, h) => { g.fillStyle = CREAM; g.fillRect(0, 0, w, h); frame(g, w, h, DEEP, 0.03); logo(g, w * 0.08, h * 0.08, w * 0.84, h * 0.84); };
export const wood = (title, sub = '', o = {}) => (g, w, h) => {
  planks(g, w, h, o.bg || '#7a5230', o.n || 3); frame(g, w, h, o.frame || '#f3e7cd', 0.05);
  txt(g, title, w / 2, sub ? h * 0.38 : h * 0.53, h * (sub ? 0.42 : 0.56), w * 0.88, o.fg || '#fff3d2', { stroke: 'rgba(30,14,4,.75)' });
  if (sub) txt(g, sub, w / 2, h * 0.74, h * 0.22, w * 0.86, '#f2d58a', { w: 700 });
};
export const panel = (title, sub, bg = DEEP, fg = '#ffffff') => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); frame(g, w, h, GOLD, 0.04);
  txt(g, title, w / 2, sub ? h * 0.38 : h * 0.53, h * (sub ? 0.44 : 0.6), w * 0.88, fg); if (sub) txt(g, sub, w / 2, h * 0.75, h * 0.22, w * 0.86, GOLD, { w: 700 });
};
// שלט חלקה: שם החלקה על לוח בהיר עם פס בצבע הגידול
export const plot = (name, color) => (g, w, h) => {
  g.fillStyle = '#f6ecd4'; g.fillRect(0, 0, w, h); g.fillStyle = color; g.fillRect(0, h * 0.8, w, h * 0.2); g.strokeStyle = '#5b3d22'; g.lineWidth = h * 0.07; g.strokeRect(h * 0.035, h * 0.035, w - h * 0.07, h - h * 0.07);
  txt(g, name, w / 2, h * 0.43, h * 0.46, w * 0.88, '#3a2412', { w: 800 });
};
// "בבעלות יוסף"
export const owned = (g, w, h) => {
  g.fillStyle = '#c8231a'; rr(g, 0, 0, w, h, h * 0.18); g.fill(); g.strokeStyle = GOLD; g.lineWidth = h * 0.06; rr(g, h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.13); g.stroke();
  txt(g, 'בבעלות יוסף', w / 2, h * 0.54, h * 0.56, w * 0.86, '#fff6da');
};
// לוח המחירים: crops — מתוך data/farm/farm.json (פונקציה: הנתונים אולי עוד בדרך)
export const prices = (get) => (g, w, h) => {
  g.fillStyle = '#23302a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5f35'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.025, h * 0.025, w - h * 0.05, h - h * 0.05);
  txt(g, 'מחירון היום', w / 2, h * 0.13, h * 0.12, w * 0.7, GOLD);
  const list = get() || [], half = Math.ceil(list.length / 2);
  list.forEach((c, i) => {
    const cl = i < half ? 1 : 0, x1 = w * (cl ? 0.95 : 0.47), x0 = w * (cl ? 0.54 : 0.06), y = h * (0.27 + (i % half) * (0.66 / half));
    txt(g, c.name, x1, y, h * 0.085, w * 0.25, '#f4efe2', { w: 700, align: 'right' }); g.direction = 'rtl'; txt(g, `${c.price} ₪`, x0, y, h * 0.085, w * 0.14, '#ffd977', { w: 700, align: 'left' });
  });
};
export const seeds = (list) => (g, w, h) => {
  const n = list.length; g.fillStyle = '#efe3c6'; g.fillRect(0, 0, w, h);
  list.forEach((c, i) => { const x = (i * w) / n, q = w / n; g.fillStyle = c[1]; g.fillRect(x + q * 0.06, h * 0.05, q * 0.88, h * 0.9); g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(x + q * 0.06, h * 0.1, q * 0.88, h * 0.3); txt(g, c[0], x + q / 2, h * 0.26, h * 0.2, q * 0.8, '#2d2417'); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x + q / 2, h * 0.68, q * 0.26, 0, 7); g.fill(); g.fillStyle = c[2] || c[1]; g.beginPath(); g.arc(x + q / 2, h * 0.68, q * 0.19, 0, 7); g.fill(); });
};
// כרטיס עלים (רקע שקוף, alphaTest): tone 0 — צל (תחתית הצמרת) · 1 — אמצע · 2 — שמש
export const leaves = (tone, seed = 1) => (g, w, h) => {
  const T = [['#2d4822', '#375627', '#243c1b'], ['#466b30', '#547b3a', '#3a5c29'], ['#5f8540', '#739a4c', '#507537']][tone];
  g.clearRect(0, 0, w, h);
  const R = w * 0.47;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 120; i++) {
    const s = seed * 991 + pass * 131 + i, a = hash1(s) * 6.283, q = Math.sqrt(hash1(s + 7000)) * R * (pass === 0 ? 0.9 : pass === 1 ? 0.74 : 0.55), L = w * (0.062 + hash1(s + 9000) * 0.036), x = w / 2 + Math.cos(a) * q, y = h / 2 + Math.sin(a) * q, t = a + (hash1(s + 3) - 0.5) * 1.6;
    g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = pass === 0 ? T[2] : pass === 1 ? T[0] : T[hash1(s + 5) > 0.5 ? 1 : 0];
    g.beginPath(); g.moveTo(-L * 0.5, 0); g.quadraticCurveTo(0, -L * 0.42, L * 0.62, 0); g.quadraticCurveTo(0, L * 0.42, -L * 0.5, 0); g.fill();
    g.strokeStyle = 'rgba(230,255,190,.22)'; g.lineWidth = w * 0.004; g.beginPath(); g.moveTo(-L * 0.4, 0); g.lineTo(L * 0.5, 0); g.stroke(); g.restore();
  }
};
// ציצת עשב: גבעולים מהקרקע
export const grass = (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = w * (0.2 + hash1(i * 3) * 0.6), t = (x / w - 0.5) * 1.1 + (hash1(i * 5) - 0.5) * 0.5, L = h * (0.5 + hash1(i * 7) * 0.45), b = w * 0.028; g.fillStyle = ['#4f6a2c', '#65803a', '#7f9148', '#3f5a26'][i % 4]; g.beginPath(); g.moveTo(x - b, h); g.quadraticCurveTo(x + t * w * 0.1, h - L * 0.6, x + t * w * 0.36, h - L); g.quadraticCurveTo(x + t * w * 0.14 + b, h - L * 0.5, x + b, h); g.fill(); } };

// הפרסומות שעל האוטובוסים והמשאיות: ציור נקי בקוד — רקע בצבע המותג, שם גדול, שורת משנה קריאה ואיור פשוט של המוצר.
// בלי דמויות ובלי תמונות מפוענחות (הציור המקורי היה מטושטש, שורת המשנה נחתכה, והיו בו רכבים עם גלגלים שלא יושבים על האמיתיים).
import { say, ink } from './text.js';

const T2 = Math.PI * 2;
// איורים ביחידות [-1..1]. a — צבע ההדגשה, l — בהיר, d — הרקע
const line = (g, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
const path = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, T2); };
const box = (g, x, y, w, h, r = 0.08) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
const ICON = {
  basket(g, a, l) { g.fillStyle = '#e2483a'; disc(g, -0.32, -0.22, 0.27); g.fill(); g.fillStyle = '#7cc04a'; disc(g, 0.08, -0.34, 0.27); g.fill(); g.fillStyle = '#f39a2e'; disc(g, 0.42, -0.2, 0.25); g.fill(); g.fillStyle = l; path(g, [[-0.85, -0.12], [0.85, -0.12], [0.62, 0.72], [-0.62, 0.72]]); g.fill(); line(g, a, 0.09); for (const x of [-0.36, 0, 0.36]) { g.beginPath(); g.moveTo(x * 1.15, 0.06); g.lineTo(x * 0.9, 0.55); g.stroke(); } },
  cup(g, a, l) { g.fillStyle = l; path(g, [[-0.62, -0.2], [0.42, -0.2], [0.3, 0.55], [-0.5, 0.55]]); g.fill(); line(g, l, 0.13); g.beginPath(); g.arc(0.46, 0.08, 0.22, -1.4, 1.7); g.stroke(); g.fillStyle = l; box(g, -0.8, 0.64, 1.4, 0.1, 0.05); g.fill(); line(g, a, 0.1); for (const x of [-0.36, -0.08, 0.2]) { g.beginPath(); g.moveTo(x, -0.36); g.bezierCurveTo(x + 0.16, -0.5, x - 0.14, -0.64, x + 0.04, -0.82); g.stroke(); } },
  fish(g, a, l, d) { g.fillStyle = a; g.beginPath(); g.moveTo(-0.8, 0); g.quadraticCurveTo(-0.2, -0.62, 0.42, 0); g.quadraticCurveTo(-0.2, 0.62, -0.8, 0); g.fill(); path(g, [[0.32, 0], [0.86, -0.4], [0.72, 0], [0.86, 0.4]]); g.fill(); g.fillStyle = l; disc(g, -0.46, -0.08, 0.1); g.fill(); g.fillStyle = d; disc(g, -0.47, -0.08, 0.05); g.fill(); line(g, l, 0.05); g.beginPath(); g.arc(-0.45, 0, 0.36, -0.6, 0.6); g.stroke(); },
  bag(g, a, l) { line(g, l, 0.1); g.beginPath(); g.arc(0.02, -0.28, 0.3, Math.PI, 0); g.stroke(); g.fillStyle = a; path(g, [[-0.6, -0.28], [0.64, -0.28], [0.74, 0.78], [-0.7, 0.78]]); g.fill(); g.fillStyle = l; box(g, -0.3, 0.1, 0.64, 0.12, 0.05); g.fill(); box(g, -0.2, 0.32, 0.44, 0.1, 0.05); g.fill(); },
  shoe(g, a, l) { g.fillStyle = a; g.beginPath(); g.moveTo(-0.78, -0.4); g.lineTo(-0.22, -0.4); g.quadraticCurveTo(0.05, 0.02, 0.62, 0.08); g.quadraticCurveTo(0.9, 0.14, 0.86, 0.38); g.lineTo(-0.78, 0.38); g.closePath(); g.fill(); g.fillStyle = l; box(g, -0.84, 0.38, 1.74, 0.16, 0.07); g.fill(); line(g, l, 0.06); for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(-0.2 + k * 0.17, -0.2 + k * 0.12); g.lineTo(-0.02 + k * 0.17, -0.34 + k * 0.12); g.stroke(); } },
  flower(g, a, l) { line(g, '#6fbf5a', 0.1); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 0.88); g.stroke(); g.fillStyle = '#6fbf5a'; g.beginPath(); g.ellipse(0.24, 0.56, 0.26, 0.11, -0.6, 0, T2); g.fill(); g.fillStyle = a; for (let k = 0; k < 6; k++) { const t = k / 6 * T2; disc(g, Math.cos(t) * 0.36, -0.24 + Math.sin(t) * 0.36, 0.25); g.fill(); } g.fillStyle = '#ffd54a'; disc(g, 0, -0.24, 0.2); g.fill(); void l; },
  phone(g, a, l, d) { g.fillStyle = l; box(g, -0.4, -0.84, 0.8, 1.68, 0.14); g.fill(); g.fillStyle = d; box(g, -0.31, -0.66, 0.62, 1.2, 0.05); g.fill(); g.fillStyle = a; for (let k = 0; k < 4; k++) { box(g, -0.24 + k * 0.13, 0.28 - k * 0.17, 0.09, 0.12 + k * 0.17, 0.02); g.fill(); } g.fillStyle = d; disc(g, 0, 0.69, 0.06); g.fill(); },
  book(g, a, l) { g.fillStyle = a; path(g, [[-0.88, -0.44], [0, -0.28], [0.88, -0.44], [0.88, 0.56], [0, 0.72], [-0.88, 0.56]]); g.fill(); g.fillStyle = l; path(g, [[-0.78, -0.56], [-0.04, -0.34], [-0.04, 0.58], [-0.78, 0.42]]); g.fill(); path(g, [[0.78, -0.56], [0.04, -0.34], [0.04, 0.58], [0.78, 0.42]]); g.fill(); line(g, a, 0.045); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(s * 0.18, -0.12 + k * 0.2); g.lineTo(s * 0.64, -0.24 + k * 0.2); g.stroke(); } },
  glasses(g, a, l) { line(g, a, 0.12); for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,255,255,0.22)'; disc(g, s * 0.44, 0, 0.35); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, -0.02, 0.12, Math.PI, 0); g.stroke(); line(g, l, 0.06); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.44 - 0.16, 0.02); g.lineTo(s * 0.44 + 0.02, -0.16); g.stroke(); } },
  gift(g, a, l) { g.fillStyle = l; box(g, -0.62, -0.1, 1.24, 0.9); g.fill(); g.fillStyle = a; box(g, -0.74, -0.34, 1.48, 0.28, 0.05); g.fill(); g.fillRect(-0.11, -0.3, 0.22, 1.1); line(g, a, 0.11); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.24, -0.52, 0.23, 0.15, s * 0.5, 0, T2); g.stroke(); } },
  cone(g, a, l) { g.fillStyle = '#e0a45c'; path(g, [[-0.42, -0.02], [0.42, -0.02], [0, 0.92]]); g.fill(); g.fillStyle = l; disc(g, -0.24, -0.2, 0.32); g.fill(); g.fillStyle = a; disc(g, 0.26, -0.2, 0.32); g.fill(); g.fillStyle = '#ff9db0'; disc(g, 0, -0.54, 0.32); g.fill(); },
  plate(g, a, l, d) { g.fillStyle = l; disc(g, 0, 0, 0.52); g.fill(); line(g, d, 0.04); disc(g, 0, 0, 0.34); g.stroke(); line(g, a, 0.1); g.beginPath(); g.moveTo(-0.76, -0.7); g.lineTo(-0.76, 0.76); g.stroke(); g.beginPath(); g.moveTo(0.76, 0.76); g.lineTo(0.76, -0.7); g.stroke(); line(g, a, 0.07); for (const x of [-0.9, -0.62]) { g.beginPath(); g.moveTo(x, -0.72); g.lineTo(x, -0.36); g.lineTo(-0.76, -0.22); g.stroke(); } },
  tools(g, a, l) { g.save(); g.rotate(0.7); g.fillStyle = l; box(g, -0.09, -0.4, 0.18, 1.3, 0.07); g.fill(); g.fillStyle = a; box(g, -0.4, -0.76, 0.86, 0.38, 0.07); g.fill(); g.restore(); g.save(); g.rotate(-0.7); g.fillStyle = l; box(g, -0.08, -0.4, 0.16, 1.24, 0.07); g.fill(); line(g, l, 0.17); g.beginPath(); g.arc(0, -0.62, 0.24, 0.9, T2 / 2 - 0.9 + Math.PI); g.stroke(); g.restore(); },
  leaf(g, a, l) { g.fillStyle = '#8fd06a'; g.beginPath(); g.moveTo(-0.7, 0.62); g.quadraticCurveTo(-0.82, -0.62, 0.74, -0.74); g.quadraticCurveTo(0.72, 0.72, -0.7, 0.62); g.fill(); line(g, l, 0.08); g.beginPath(); g.moveTo(-0.86, 0.82); g.quadraticCurveTo(-0.3, 0.1, 0.4, -0.42); g.stroke(); void a; },
  drop(g, a, l) { g.fillStyle = a; g.beginPath(); g.moveTo(0, -0.88); g.bezierCurveTo(0.24, -0.4, 0.62, -0.06, 0.62, 0.3); g.arc(0, 0.3, 0.62, 0, Math.PI); g.bezierCurveTo(-0.62, -0.06, -0.24, -0.4, 0, -0.88); g.fill(); line(g, l, 0.11); g.beginPath(); g.arc(0, 0.3, 0.38, 1.8, 3); g.stroke(); },
  coins(g, a, l, d) { for (const [x, y, r] of [[-0.3, 0.3, 0.46], [0.36, 0.42, 0.36], [0.16, -0.32, 0.46]]) { g.fillStyle = a; disc(g, x, y, r); g.fill(); line(g, d, 0.05); disc(g, x, y, r * 0.76); g.stroke(); } void l; },
  bottle(g, a, l) { g.fillStyle = a; box(g, -0.13, -0.88, 0.26, 0.5, 0.05); g.fill(); box(g, -0.32, -0.42, 0.64, 1.28, 0.16); g.fill(); g.fillStyle = l; box(g, -0.32, -0.02, 0.64, 0.5, 0.02); g.fill(); g.fillStyle = a; for (const [x, y] of [[-0.1, 0.14], [0.1, 0.14], [0, 0.3]]) { disc(g, x, y, 0.09); g.fill(); } },
  envelope(g, a, l, d) { g.fillStyle = l; box(g, -0.86, -0.54, 1.72, 1.1, 0.07); g.fill(); line(g, d, 0.07); path(g, [[-0.8, -0.46], [0, 0.18], [0.8, -0.46]], false); g.stroke(); g.fillStyle = a; disc(g, 0, 0.2, 0.17); g.fill(); },
  scissors(g, a, l) { line(g, l, 0.12); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.34, -0.86); g.lineTo(-s * 0.26, 0.3); g.stroke(); } line(g, a, 0.12); for (const s of [-1, 1]) { disc(g, s * 0.38, 0.55, 0.24); g.stroke(); } },
  bed(g, a, l) { g.fillStyle = a; box(g, -0.92, -0.5, 0.14, 1.16, 0.05); g.fill(); box(g, -0.86, 0.22, 1.76, 0.24, 0.05); g.fill(); box(g, 0.78, 0.2, 0.14, 0.46, 0.05); g.fill(); g.fillStyle = l; box(g, -0.7, -0.1, 0.46, 0.28, 0.12); g.fill(); box(g, -0.18, -0.1, 0.98, 0.3, 0.1); g.fill(); },
  ball(g, a, l, d) { g.fillStyle = l; disc(g, 0, 0, 0.74); g.fill(); g.fillStyle = a; path(g, [0, 1, 2, 3, 4].map((k) => [Math.sin(k / 5 * T2) * 0.29, -Math.cos(k / 5 * T2) * 0.29])); g.fill(); line(g, d, 0.06); for (let k = 0; k < 5; k++) { const s = Math.sin(k / 5 * T2), c = -Math.cos(k / 5 * T2); g.beginPath(); g.moveTo(s * 0.29, c * 0.29); g.lineTo(s * 0.7, c * 0.7); g.stroke(); } },
  crate(g, a, l, d) { g.fillStyle = a; box(g, -0.72, -0.56, 1.44, 1.28, 0.06); g.fill(); g.fillStyle = l; g.fillRect(-0.15, -0.56, 0.3, 0.52); line(g, d, 0.05); g.beginPath(); g.moveTo(-0.7, -0.04); g.lineTo(0.7, -0.04); g.stroke(); line(g, l, 0.07); for (const x of [0.3, 0.5]) { g.beginPath(); g.moveTo(x, 0.56); g.lineTo(x, 0.26); g.lineTo(x - 0.07, 0.35); g.moveTo(x, 0.26); g.lineTo(x + 0.07, 0.35); g.stroke(); } },
  ticket(g, a, l, d) { g.save(); g.rotate(-0.25); g.fillStyle = a; box(g, -0.86, -0.44, 1.72, 0.88, 0.1); g.fill(); g.fillStyle = d; for (const s of [-1, 1]) { disc(g, s * 0.86, 0, 0.15); g.fill(); } g.fillStyle = l; path(g, Array.from({ length: 10 }, (_, k) => { const t = k / 10 * T2, r = k % 2 ? 0.13 : 0.3; return [Math.sin(t) * r, -Math.cos(t) * r]; })); g.fill(); g.restore(); },
};
const BY_TYPE = {
  supermarket: 'basket', cafe: 'cup', fishing_shop: 'fish', mall: 'bag', shoes: 'shoe', florist: 'flower', phones: 'phone', bookshop: 'book', optician: 'glasses', department_store: 'gift', ice_cream: 'cone', restaurant: 'plate',
  hardware: 'tools', pharmacy: 'leaf', gas_station: 'drop', bank: 'coins', beverage_shop: 'bottle', post_office: 'envelope', haircut: 'scissors', cinema: 'ticket', hotel: 'bed', sports_center: 'ball', delivery_depot: 'crate',
};
function icon(g, b, x, y, r) {
  const c = b.colors; g.save(); g.translate(x, y); g.scale(r, r);
  (ICON[BY_TYPE[b.type]] || ICON.bag)(g, c.accent, c.light, c.deep); g.restore();
}
const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

/** שלט הצד (4:1). כל הטקסט ב-55% האמצעיים — כך אותו תא משמש גם לוח צר (בין דלתות האוטובוס) בלי לחתוך אותיות */
export function drawSide(g, w, h, b) {
  const c = b.colors, bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, mix(c.deep, 0.14)); bg.addColorStop(1, c.deep); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (const s of [-1, 1]) {
    g.save(); g.translate(w / 2, 0); g.scale(s, 1);
    g.fillStyle = mix(c.deep, 0.2); path(g, [[w * 0.3, 0], [w * 0.5, 0], [w * 0.5, h], [w * 0.26, h]]); g.fill();
    g.fillStyle = c.accent; path(g, [[w * 0.288, 0], [w * 0.303, 0], [w * 0.263, h], [w * 0.248, h]]); g.fill();
    g.restore();
    icon(g, b, w / 2 + s * w * 0.4, h * 0.5, h * 0.36);
  }
  const W = w * 0.48; // רוחב הטקסט
  say(g, b.name, w / 2, h * 0.36, W, h * 0.42, '#ffffff', 'center', 900);
  g.fillStyle = c.accent; g.fillRect(w / 2 - W * 0.3, h * 0.6, W * 0.6, h * 0.028);
  say(g, b.slogan, w / 2, h * 0.775, W, h * 0.2, mix(c.accent, 0.45), 'center', 800);
}
/** ארגז המשאית (יחס r, מצויר מתוח לתא 4:1): איור גדול מימין, שם ושורת משנה משמאלו */
export function drawTruck(g, W0, h, b, r = 2.8) {
  const w = h * r, c = b.colors; g.save(); g.scale(W0 / w, 1);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, mix(c.deep, 0.14)); bg.addColorStop(1, c.deep); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = mix(c.deep, 0.2); path(g, [[w * 0.72, 0], [w, 0], [w, h], [w * 0.66, h]]); g.fill();
  g.fillStyle = c.accent; path(g, [[w * 0.705, 0], [w * 0.725, 0], [w * 0.665, h], [w * 0.645, h]]); g.fill(); g.fillRect(0, h * 0.93, w, h * 0.07);
  icon(g, b, w * 0.85, h * 0.47, h * 0.34);
  say(g, b.name, w * 0.345, h * 0.34, w * 0.6, h * 0.36, '#ffffff', 'center', 900);
  g.fillStyle = c.accent; g.fillRect(w * 0.345 - w * 0.2, h * 0.56, w * 0.4, h * 0.026);
  say(g, b.slogan, w * 0.335, h * 0.74, w * 0.58, h * 0.17, mix(c.accent, 0.45), 'center', 800);
  g.restore();
}
/** השלט האחורי (4:5): איור, שם, ומה העסק מוכר */
export function drawRear(g, w, h, b) {
  const c = b.colors; g.fillStyle = c.deep; g.fillRect(0, 0, w, h); g.fillStyle = c.accent; g.fillRect(0, h * 0.76, w, h * 0.24);
  icon(g, b, w / 2, h * 0.27, w * 0.27);
  say(g, b.name, w / 2, h * 0.62, w * 0.9, h * 0.2, '#ffffff', 'center', 900);
  say(g, b.kind, w / 2, h * 0.885, w * 0.88, h * 0.15, ink(c.accent), 'center', 900);
}

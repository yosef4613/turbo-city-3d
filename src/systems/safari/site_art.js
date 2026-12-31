// ספארי טורבו — הציורים של אטלס השלטים: השער, שלטי האזורים (הצללית של החיה — מהדגם עצמו), הקיוסק, הקופה והמרפאה, עלים ועשב יבש.
import { FONT } from '../city/brands.js';
import { hash1 } from '../city/geo.js';
import { beast } from './silhouette.js';

const DEEP = '#2f2413', CREAM = '#f6e9c8', GOLD = '#f4b52c', GREEN = '#2f5a33', ORANGE = '#d8681f';
function txt(g, s, x, y, size, max, color, { w = 900, stroke = null, sw = 0.14, align = 'center' } = {}) {
  g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.font = `${w} ${size}px ${FONT}`;
  const m = g.measureText(s).width; if (m > max) g.font = `${w} ${(size * max) / m}px ${FONT}`;
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = size * sw; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}
function planks(g, w, h, base, n = 4) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${hash1(i * 7 + n) > 0.5 ? '255,235,200' : '30,14,4'},${0.05 + hash1(i * 3 + 1) * 0.09})`; g.fillRect(0, (i * h) / n, w, h / n);
    g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(0, (i * h) / n, w, Math.max(1, h * 0.012));
    g.strokeStyle = 'rgba(30,14,4,.16)'; g.lineWidth = Math.max(1, h * 0.006);
    for (let k = 0; k < 4; k++) { const y = ((i + 0.15 + 0.7 * hash1(i * 5 + k)) * h) / n; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4 * (hash1(k + i) - 0.5), w * 0.6, y - 4 * (hash1(k * 3 + i) - 0.5), w, y); g.stroke(); }
  }
}
const sunset = (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f7a13a'); q.addColorStop(0.6, '#f6c65e'); q.addColorStop(1, '#e98a34'); g.fillStyle = q; g.fillRect(0, 0, w, h); };
const frame = (g, w, h, c, t = 0.05) => { g.strokeStyle = c; g.lineWidth = h * t; g.strokeRect(h * t * 0.5, h * t * 0.5, w - h * t, h - h * t); };

// השער בחלקים (signs.paint): רקע, ואז כל חיה והכיתוב בצעד משלהם
export const gate = (g, w, h) => {
  sunset(g, w, h); g.fillStyle = 'rgba(255,240,190,.9)'; g.beginPath(); g.arc(w * 0.5, h * 0.62, h * 0.42, 0, 7); g.fill();
  g.fillStyle = DEEP; g.fillRect(0, h * 0.9, w, h * 0.1);
};
export const gateParts = [(g, w, h) => beast(g, 'elephant', w * 0.01, h * 0.24, w * 0.16, h * 0.68, DEEP), (g, w, h) => beast(g, 'lion', w * 0.83, h * 0.36, w * 0.16, h * 0.56, DEEP, true), (g, w, h) => {
  txt(g, 'ספארי טורבו', w * 0.5, h * 0.44, h * 0.66, w * 0.63, '#fff6dc', { stroke: DEEP, sw: 0.2 }); txt(g, 'נוסעים בין החיות', w * 0.5, h * 0.82, h * 0.16, w * 0.4, '#fff6dc', { stroke: DEEP, sw: 0.24 });
  frame(g, w, h, DEEP);
}];
export const zone = (kind, name) => (g, w, h) => { planks(g, w, h, '#8a6238', 5); g.fillStyle = CREAM; g.fillRect(w * 0.05, h * 0.07, w * 0.9, h * 0.62); beast(g, kind, w * 0.1, h * 0.11, w * 0.8, h * 0.55, DEEP); txt(g, name, w * 0.5, h * 0.845, h * 0.21, w * 0.86, '#fff3d2', { stroke: DEEP, sw: 0.18 }); };
export const board = (title, sub = '', bg = GREEN, fg = '#fff6dc') => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); frame(g, w, h, GOLD, 0.045); txt(g, title, w * 0.5, h * (sub ? 0.38 : 0.52), h * (sub ? 0.42 : 0.52), w * 0.9, fg); if (sub) txt(g, sub, w * 0.5, h * 0.75, h * 0.22, w * 0.9, GOLD, { w: 700 }); };
export const warn = (g, w, h) => { g.fillStyle = '#f2b51d'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, h * 0.86, w, h * 0.14); g.clip(); g.fillStyle = '#17130c'; for (let i = -1; i < 26; i++) { g.beginPath(); g.moveTo(i * h * 0.22, h); g.lineTo(i * h * 0.22 + h * 0.11, h); g.lineTo(i * h * 0.22 + h * 0.25, h * 0.86); g.lineTo(i * h * 0.22 + h * 0.14, h * 0.86); g.fill(); } g.restore(); beast(g, 'lion', w * 0.02, h * 0.16, w * 0.24, h * 0.62, '#17130c'); txt(g, 'אזור האריות', w * 0.63, h * 0.29, h * 0.34, w * 0.68, '#17130c'); txt(g, 'נשארים ברכב, חלונות סגורים', w * 0.63, h * 0.65, h * 0.22, w * 0.68, '#17130c', { w: 700 }); };
export const arrow = (text, left = true) => (g, w, h) => { planks(g, w, h, '#7a5530', 3); txt(g, text, w * (left ? 0.62 : 0.38), h * 0.52, h * 0.5, w * 0.62, '#fff3d2', { stroke: DEEP, sw: 0.14 }); g.fillStyle = GOLD; g.beginPath(); const x = left ? w * 0.05 : w * 0.95, d = left ? 1 : -1; g.moveTo(x, h * 0.5); g.lineTo(x + d * w * 0.13, h * 0.16); g.lineTo(x + d * w * 0.13, h * 0.36); g.lineTo(x + d * w * 0.24, h * 0.36); g.lineTo(x + d * w * 0.24, h * 0.64); g.lineTo(x + d * w * 0.13, h * 0.64); g.lineTo(x + d * w * 0.13, h * 0.84); g.fill(); };
// מפת הפארק ליד הקופה: המסלול, והחיה בכל אזור
export const logo = (img) => (g, w, h) => { const c = img(); if (c) { g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); return; } planks(g, w, h, '#7a5530', 5); txt(g, 'ספארי טורבו', w / 2, h / 2, h * 0.26, w * 0.86, '#fff3d2', { stroke: DEEP, sw: 0.14 }); };
export const map = (LOOP, HERDS, NAMES, B) => (g, w, h) => {
  g.fillStyle = '#e8d6a0'; g.fillRect(0, 0, w, h); const s = Math.min((w * 0.9) / (B.u1 - B.u0), (h * 0.78) / (B.v1 - 70)), X = (u) => w * 0.5 + (u - (B.u0 + B.u1) / 2) * s, Y = (v) => h * 0.17 + (v - 70) * s;
  g.lineJoin = 'round'; for (const [c, l] of [['#8a6a3c', 9], ['#f7ecc9', 6]]) { g.strokeStyle = c; g.lineWidth = l * s * 1.6; g.beginPath(); LOOP.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.closePath(); g.stroke(); }
};
// החלקים שמעל המפה: חיה אחת בכל צעד, ואז הכותרת
export const mapParts = (LOOP, HERDS, NAMES, B) => [...Object.entries(HERDS).filter(([k]) => k !== 'pavo').map(([k, L]) => (g, w, h) => {
  const s = Math.min((w * 0.9) / (B.u1 - B.u0), (h * 0.78) / (B.v1 - 70)), X = (u) => w * 0.5 + (u - (B.u0 + B.u1) / 2) * s, Y = (v) => h * 0.17 + (v - 70) * s;
  const M = L.filter((q) => !q.pack), u = M.reduce((a, q) => a + q.u, 0) / M.length, v = M.reduce((a, q) => a + q.v, 0) / M.length, z = 34 * s; beast(g, k, X(u) - z, Y(v) - z, z * 2, z * 1.5, DEEP); txt(g, NAMES[k], X(u), Y(v) + z * 0.75, 11 * s + 5, z * 3, DEEP, { w: 800 });
}), (g, w, h) => {
  txt(g, 'מפת הספארי', w * 0.5, h * 0.075, h * 0.085, w * 0.8, GREEN); frame(g, w, h, GREEN, 0.02);
}];
export const menu = (list) => (g, w, h) => { g.fillStyle = '#23301f'; g.fillRect(0, 0, w, h); txt(g, 'קיוסק הספארי', w * 0.5, h * 0.13, h * 0.15, w * 0.9, GOLD); list.forEach(([n, p], i) => { const y = h * (0.32 + i * 0.15); txt(g, n, w * 0.93, y, h * 0.1, w * 0.6, '#fff', { w: 700, align: 'right' }); g.direction = 'ltr'; g.textAlign = 'left'; g.fillStyle = GOLD; g.fillText(p + ' ₪', w * 0.07, y); }); frame(g, w, h, GOLD, 0.03); };
export const chart = (g, w, h) => { g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h); txt(g, 'מי שוקל כמה?', w * 0.5, h * 0.11, h * 0.12, w * 0.9, GREEN); [['elephant', '5,000 ק"ג'], ['giraffe', '1,000 ק"ג'], ['lion', '190 ק"ג'], ['gazelle', '25 ק"ג']].forEach(([k, t], i) => { const y = h * (0.22 + i * 0.19); beast(g, k, w * 0.56, y, w * 0.38, h * 0.16, '#5a4a34', true); txt(g, t, w * 0.28, y + h * 0.09, h * 0.09, w * 0.46, DEEP, { w: 700 }); }); frame(g, w, h, GREEN, 0.02); };
export const paw = (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a8a5a'; const e = (x, y, a, b) => { g.beginPath(); g.ellipse(x * w, y * h, a * w, b * h, 0, 0, 7); g.fill(); }; e(0.5, 0.64, 0.2, 0.17); e(0.24, 0.42, 0.08, 0.11); e(0.41, 0.27, 0.085, 0.12); e(0.59, 0.27, 0.085, 0.12); e(0.76, 0.42, 0.08, 0.11); frame(g, w, h, '#2a8a5a', 0.05); };
export const leaves = (tone, seed = 1) => (g, w, h) => { // צמרת שיטה: עלים קטנים וצפופים
  g.clearRect(0, 0, w, h); const C = [['#3c4a1e', '#4a5a26', '#586a2e'], ['#495a24', '#5a6c2e', '#6b7e38'], ['#586a2c', '#6b7e38', '#7f9146']][tone];
  for (let i = 0; i < 520; i++) { const a = hash1(i * 3 + seed) * 6.283, r = Math.sqrt(hash1(i * 7 + seed)) * 0.46, x = w * (0.5 + Math.cos(a) * r), y = h * (0.5 + Math.sin(a) * r), s = w * (0.02 + 0.016 * hash1(i * 11)); g.fillStyle = C[i % 3]; g.beginPath(); g.ellipse(x, y, s, s * 0.55, hash1(i * 13) * 3.1, 0, 7); g.fill(); }
};
export const dryGrass = (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 54; i++) { const x = w * (0.14 + hash1(i * 3) * 0.72), t = (x / w - 0.5) * 1.2 + (hash1(i * 5) - 0.5) * 0.5, L = h * (0.45 + 0.5 * hash1(i * 7)); g.strokeStyle = ['#a98440', '#8f6d30', '#bf9b52', '#86692f', '#7d7a36'][i % 5]; g.lineWidth = w * 0.013; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + t * L * 0.3, h - L * 0.6, x + t * L * 0.75, h - L); g.stroke(); } };
export const reeds = (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = w * (0.1 + hash1(i * 3) * 0.8), t = (hash1(i * 5) - 0.5) * 0.3, L = h * (0.55 + 0.42 * hash1(i * 7)); g.strokeStyle = ['#5f7a34', '#74903e', '#4c6a2c'][i % 3]; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h - L * 0.6, x + t * L, h - L); g.stroke(); if (i % 4 === 0) { g.strokeStyle = '#6b4526'; g.lineWidth = w * 0.045; g.beginPath(); g.moveTo(x + t * L, h - L); g.lineTo(x + t * L, h - L + h * 0.13); g.stroke(); } } };

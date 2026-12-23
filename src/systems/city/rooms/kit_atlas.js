// ערכת החדרים — הציור של שכבות האטלס (kit_mat.js): קנבס בלבד, בלי three ובלי document, כדי שירוץ ב-Worker
// (core/interior_jobs.js 'rooms.atlas'). קודם צויר בחוט הראשי בתחילת הנסיעה: שכבה אחת — עד 45 מ"ש במחשב חלש.
export const N = 256, LAYERS = 34;
const rng = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const g255 = (v) => { v = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${v},${v},${v})`; };

// ציור עם גלישה בקצוות (אריח חלק)
function wrapDot(g, x, y, r) { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox + r < 0 || x + ox - r > N || y + oy + r < 0 || y + oy - r > N) continue; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.3); g.fill(); } }
function noise(g, r, n, lo, hi, rad0, rad1, a) { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = g255(lo + (hi - lo) * r()); wrapDot(g, r() * N, r() * N, rad0 + (rad1 - rad0) * r()); } g.globalAlpha = 1; }
function base(g, v) { g.globalAlpha = 1; g.fillStyle = g255(v); g.fillRect(0, 0, N, N); }
function grid(g, nx, ny, w, v, a = 1) { g.globalAlpha = a; g.fillStyle = g255(v); for (let i = 0; i < nx; i++) g.fillRect((i * N) / nx, 0, w, N); for (let j = 0; j < ny; j++) g.fillRect(0, (j * N) / ny, N, w); g.globalAlpha = 1; }

const DRAW = [
  (g) => base(g, 255),
  (g, r) => { base(g, 244); noise(g, r, 260, 232, 255, 3, 16, 0.16); },                                   // טיח
  (g, r) => { base(g, 236); noise(g, r, 1500, 130, 255, 0.4, 1.35, 0.7); grid(g, 2, 2, 1.5, 150, 0.7); },    // טרצו
  (g, r) => { base(g, 250); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.globalAlpha = 0.5; g.fillStyle = g255(236 + r() * 19); g.fillRect(i * N / 6, j * N / 6, N / 6, N / 6); } grid(g, 6, 6, 2, 176, 0.9); }, // אריחים
  (g, r) => { base(g, 226); for (let j = 0; j < 8; j++) { const y = j * 32; g.fillStyle = g255(196 + r() * 50); g.globalAlpha = 0.6; g.fillRect(0, y, N, 32); for (let k = 0; k < 9; k++) { g.globalAlpha = 0.18; g.fillStyle = g255(120 + r() * 60); g.fillRect(0, y + r() * 30, N, 1 + r()); } g.globalAlpha = 0.85; g.fillStyle = g255(110); g.fillRect(0, y, N, 1.4); g.fillRect(((j * 97) % 256), y, 1.6, 32); } }, // לוחות עץ
  (g, r) => { base(g, 238); for (let k = 0; k < 70; k++) { g.globalAlpha = 0.12; g.fillStyle = g255(130 + r() * 90); const y = r() * N, h = 0.8 + r() * 2.4; g.fillRect(0, y, N, h); } }, // פורניר
  (g, r) => { base(g, 222); noise(g, r, 500, 180, 250, 4, 24, 0.12); noise(g, r, 200, 130, 170, 0.6, 1.6, 0.35); }, // בטון
  (g, r) => { base(g, 214); noise(g, r, 2600, 160, 255, 0.8, 1.8, 0.4); },                                    // שטיח
  (g, r) => { base(g, 246); noise(g, r, 700, 200, 225, 0.6, 1.1, 0.6); grid(g, 2, 2, 3, 190, 0.9); },         // תקרה אקוסטית
  (g, r) => { base(g, 232); for (let k = 0; k < 256; k++) { g.globalAlpha = 0.2; g.fillStyle = g255(190 + r() * 65); g.fillRect(0, k, N, 1); } }, // מתכת מוברשת
  (g, r) => { base(g, 224); for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { g.globalAlpha = 0.35; g.fillStyle = g255(((i + j) % 2 ? 190 : 250) - r() * 20); g.fillRect(i * 4, j * 4, 4, 4); } }, // אריג
  (g, r) => { base(g, 240); noise(g, r, 1100, 190, 255, 0.8, 2.2, 0.45); noise(g, r, 60, 200, 230, 14, 40, 0.1); }, // ויניל (בית חולים)
  (g, r) => { base(g, 232); noise(g, r, 90, 190, 250, 16, 60, 0.12); noise(g, r, 40, 120, 170, 1, 3, 0.2); }, // אפוקסי
  (g, r) => { base(g, 226); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { g.globalAlpha = 0.6; g.fillStyle = g255(200 + r() * 50); const o = j % 2 ? 64 : 0; g.fillRect(i * 128 + o, j * 64, 128, 64); if (o && i === 1) g.fillRect(i * 128 + o - 256, j * 64, 128, 64); g.globalAlpha = 0.9; g.fillStyle = g255(158); g.fillRect(0, j * 64, N, 2.5); g.fillRect((i * 128 + o) % 256, j * 64, 2.5, 64); } noise(g, r, 500, 170, 250, 0.8, 2.4, 0.3); }, // אבן
  (g, r) => { base(g, 246); g.lineCap = 'round'; for (let k = 0; k < 14; k++) { g.globalAlpha = 0.2; g.strokeStyle = g255(150 + r() * 50); g.lineWidth = 0.8 + r() * 2.4; let x = r() * N, y = r() * N; for (const ox of [-N, 0, N]) { g.beginPath(); g.moveTo(x + ox, y); let q = rng(k * 31 + 7), cx = x + ox, cy = y; for (let s = 0; s < 9; s++) { cx += 10 + q() * 26; cy += (q() - 0.5) * 34; g.lineTo(cx, cy); } g.stroke(); } } grid(g, 2, 2, 1.2, 190, 0.6); }, // שיש
  (g, r) => { base(g, 150); for (let k = 0; k < 420; k++) { g.globalAlpha = 0.75; g.fillStyle = g255(90 + r() * 165); const x = r() * N, y = r() * N, a = r() * 3.14; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 11, 4, 0, 0, 6.3); g.fill(); g.restore(); } }, // עלים
  (g, r) => { base(g, 60); const cs = ['#8c2f2a', '#23486e', '#2f6246', '#c79a3e', '#5b3a63', '#d8d2c2', '#3b3f47', '#a5572b']; for (let j = 0; j < 4; j++) { let x = 0; while (x < N) { const w = 6 + r() * 12, h = 42 + r() * 16; g.fillStyle = cs[Math.floor(r() * cs.length)]; g.fillRect(x, j * 64 + 62 - h, w - 1, h); g.globalAlpha = 0.55; g.fillStyle = '#e9d9a8'; g.fillRect(x + 1.5, j * 64 + 62 - h + 8, w - 4, 3); g.globalAlpha = 1; x += w; } g.fillStyle = '#6b4a30'; g.fillRect(0, j * 64 + 60, N, 4); } }, // ספרים
  (g) => { for (let j = 0; j < 8; j++) { const l = g.createLinearGradient(0, j * 32, 0, j * 32 + 32); l.addColorStop(0, g255(150)); l.addColorStop(0.2, g255(250)); l.addColorStop(0.8, g255(225)); l.addColorStop(1, g255(130)); g.fillStyle = l; g.fillRect(0, j * 32, N, 32); } }, // תריס גלילה
  (g) => { base(g, 236); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { g.strokeStyle = g255(120); g.lineWidth = 2; g.strokeRect(i * 128 + 3, j * 64 + 3, 122, 58); g.fillStyle = g255(110); g.fillRect(i * 128 + 46, j * 64 + 14, 36, 5); } }, // מגירות
  (g, r) => { base(g, 205); for (let k = 0; k < 26; k++) { g.save(); g.translate(r() * N, r() * N); g.rotate((r() - 0.5) * 0.3); g.fillStyle = ['#ffffff', '#fff6c8', '#dcebf7', '#f7dcd6'][k % 4]; g.fillRect(-18, -24, 36, 48); g.fillStyle = '#8a8f96'; for (let i = 0; i < 6; i++) g.fillRect(-13, -17 + i * 7, 26 * (0.5 + r() * 0.5), 1.6); g.fillStyle = '#c0392b'; g.fillRect(-1.5, -23, 3, 3); g.restore(); } }, // לוח מודעות
  (g, r) => { g.fillStyle = '#dcc7a0'; g.fillRect(0, 0, N, N); g.strokeStyle = '#8c2f2a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 32, y = j * 64 + 32; g.fillStyle = (i + j) % 2 ? '#b8860b' : '#8a5a4a'; g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 24, y); g.lineTo(x, y + 24); g.lineTo(x - 24, y); g.closePath(); g.fill(); g.fillStyle = '#f3e7cf'; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill(); } noise(g, r, 1200, 120, 255, 0.7, 1.4, 0.14); }, // שטיח מעוטר
  (g) => { base(g, 235); g.fillStyle = g255(70); for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { g.beginPath(); g.arc((i + 0.5) * 21.33, (j + 0.5) * 21.33, 3.4, 0, 6.3); g.fill(); } }, // לוח מחורר
  (g, r) => { base(g, 245); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { g.fillStyle = g255(138 + r() * 12); g.fillRect(i * 64, j * 64, 64, 64); } grid(g, 4, 4, 1.4, 160, 0.7); }, // שחמט
  (g, r) => { base(g, 214); const w = 32, L = 96; for (let i = -4; i < 12; i++) for (let j = -4; j < 12; j++) { const v = 188 + rng(((i + 16) % 8) * 13 + ((j + 16) % 8) * 57)() * 62; g.save(); g.translate(i * w * 2, j * w * 2); g.rotate(Math.PI / 4); g.fillStyle = g255(v); g.strokeStyle = g255(130); g.lineWidth = 1.4; g.fillRect(0, 0, L / 2.1, 22); g.strokeRect(0, 0, L / 2.1, 22); g.rotate(-Math.PI / 2); g.fillStyle = g255(v - 14); g.fillRect(-L / 2.1, 0, L / 2.1, 22); g.strokeRect(-L / 2.1, 0, L / 2.1, 22); g.restore(); } void r; }, // אדרת דג
  (g, r) => { base(g, 178); for (let j = 0; j < 12; j++) for (let i = 0; i < 5; i++) { const y = j * 21.33, x = i * 64 - (j % 2 ? 32 : 0); g.fillStyle = g255(196 + rng(((i % 4) + 4) * 7 + j * 31)() * 56); g.fillRect(x + 1.5, y + 1.5, 61, 18.3); } noise(g, r, 600, 160, 240, 0.7, 1.8, 0.25); }, // לבנים
  (g) => { for (let i = 0; i < 8; i++) { const l = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); l.addColorStop(0, g255(80)); l.addColorStop(0.15, g255(250)); l.addColorStop(0.75, g255(228)); l.addColorStop(1, g255(90)); g.fillStyle = l; g.fillRect(i * 32, 0, 32, N); } }, // פסי עץ אנכיים
  (g, r) => { base(g, 226); noise(g, r, 1500, 170, 255, 1, 3.4, 0.25); },                                       // עור
  (g) => { base(g, 200); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = i * 85.33, y = j * 85.33; const l = g.createLinearGradient(x, y, x + 85, y + 85); l.addColorStop(0, g255(255)); l.addColorStop(1, g255(168)); g.fillStyle = l; g.fillRect(x + 3, y + 3, 79, 79); } }, // ספוג אקוסטי
  (g) => { g.fillStyle = '#f2b705'; g.fillRect(0, 0, N, N); g.fillStyle = '#191a1c'; for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * 128, N); g.lineTo(k * 128 + 64, N); g.lineTo(k * 128 + 320, 0); g.lineTo(k * 128 + 256, 0); g.closePath(); g.fill(); } }, // פסי אזהרה
  (g, r) => { base(g, 200); for (let k = 0; k < 900; k++) { g.globalAlpha = 0.5; g.strokeStyle = g255(120 + r() * 135); g.lineWidth = 1.2; const x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y - 8); g.stroke(); } }, // דשא
  (g, r) => { base(g, 58); for (let j = 0; j < 8; j++) { g.fillStyle = g255(34); g.fillRect(6, j * 32 + 3, N - 12, 26); for (let i = 0; i < 14; i++) { g.fillStyle = ['#38d27a', '#38d27a', '#3aa0ff', '#ffb13a', '#2a2e33'][Math.floor(r() * 5)]; g.fillRect(16 + i * 11, j * 32 + 12, 5, 4); } g.fillStyle = g255(90); g.fillRect(180, j * 32 + 9, 60, 12); } }, // ארון שרתים / אלקטרוניקה
  (g, r) => { base(g, 236); const cs = ['#3b82c4', '#e5e9ec', '#d9534f', '#f0ad4e', '#5cb85c', '#8e6bbf', '#f6f3e8', '#2a9d8f']; for (let j = 0; j < 4; j++) { let x = 4; while (x < N - 10) { const w = 12 + r() * 12, h = 24 + r() * 26; g.fillStyle = cs[Math.floor(r() * cs.length)]; g.fillRect(x, j * 64 + 58 - h, w, h); g.fillStyle = '#fff'; g.fillRect(x + 1.5, j * 64 + 58 - h * 0.65, w - 3, h * 0.3); x += w + 3; } g.fillStyle = g255(150); g.fillRect(0, j * 64 + 58, N, 6); } }, // בקבוקים / קופסאות
  (g, r) => { g.fillStyle = '#123247'; g.fillRect(0, 0, N, N); g.fillStyle = '#1f5677'; g.fillRect(0, 0, N, 26); g.fillStyle = '#ffd27a'; g.fillRect(8, 8, 60, 10); g.fillStyle = '#0c2333'; g.fillRect(8, 36, 70, 210); for (let i = 0; i < 9; i++) { g.fillStyle = i === 2 ? '#3f9fd0' : '#24506b'; g.fillRect(14, 44 + i * 22, 58, 14); } for (let i = 0; i < 12; i++) { g.fillStyle = i % 4 ? '#8fc3dc' : '#e8f4fa'; g.fillRect(90, 42 + i * 12, 40 + r() * 100, 5); } for (let i = 0; i < 9; i++) { const h = 10 + r() * 40; g.fillStyle = ['#4dd08a', '#ffd27a', '#5cb8e6'][i % 3]; g.fillRect(92 + i * 17, 244 - h, 11, h); } }, // מסך מחשב
  (g, r) => { base(g, 60); for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { g.fillStyle = r() < 0.06 ? '#d9534f' : g255(118 + r() * 24); g.fillRect(i * 16 + 1.5, j * 32 + 3, 13, 26); } }, // מקשים
];

// כל השכבות → Uint8Array. steps — עוצר בין שכבות (yield)
export function* atlasSteps() {
  let cv; if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(N, N); else { cv = document.createElement('canvas'); cv.width = cv.height = N; }
  const g = cv.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(N * N * 4 * LAYERS);
  for (let i = 0; i < LAYERS; i++) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    (DRAW[i] || DRAW[0])(g, rng(i * 977 + 5));
    g.globalAlpha = 1;
    data.set(g.getImageData(0, 0, N, N).data, i * N * N * 4);
    yield;
  }
  return data;
}
export function atlasPixels() { const it = atlasSteps(); for (;;) { const r = it.next(); if (r.done) return r.value; } }

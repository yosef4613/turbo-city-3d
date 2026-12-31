// מטרו עבודות מתכת מבפנים: אולם ייצור (מכבש, שולחן חיתוך, מנוף עילי), תא ריתוך מאחורי וילון כתום, מחסן צינורות ולוחות, משרד עם חלון אל האולם, ותא הפחחות.
// המטרה: פחחות — הרכב האחרון של השחקן, אם הוא חונה ליד, עומד בתא בצורתו ובצבעו עם המכות שלו; בחצי ממחיר המוסך יורדים 60% מהנזק. את השאר (המכניקה) עושה המוסך.
// הכול כאן בצירי הערכה (docs/v2/rooms_kit.md). הלוגיקה של הפחחות: metal_tin.js
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { RoomGeo } from './kit_geo.js';
import { sheet, sheetStep } from './civic_build.js';
import { signArt } from './entrance_sign.js';
import { expoCar } from './expo_cars.js';
import { tinQuote, dentCar } from './metal_tin.js';

const PI = Math.PI, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
const STEEL = m('metal', '#c3c9ce', { gloss: 0.65 }), RAW = m('metal', '#8f979d', { gloss: 0.4 }), RUST = m('metal', '#8a5a44', { gloss: 0.15 }), DARK = m('flat', '#23282e'), BLACK = m('flat', '#15171a'), YEL = m('flat', '#f2b705', { gloss: 0.3 }), RED = m('flat', '#a8170c', { gloss: 0.4 }), GRN = m('metal', '#2f6b62', { gloss: 0.35 }), GRN2 = m('metal', '#234f49', { gloss: 0.3 }), CREAM = m('flat', '#ebdcc3'), HAZ = m('hazard', '#ffffff'), WOOD = m('veneer', '#9a6b42');
const HOT = m('flat', '#ffb24a', { glow: 1 }), WHITEHOT = m('flat', '#eaf6ff', { glow: 1 }), LAMP = m('flat', '#fff4dc', { glow: 1 }), GO = m('flat', '#2ecc71', { glow: 0.8 }), STOP = m('flat', '#e74c3c', { glow: 0.8 });

// ---------- צורות ----------
/** עיגול שטוח: ציר x או z, הפנים לכיוון dir */
function disc(g, x, y, z, r, ax, dir, mt, seg = 16) { const n = ax === 'x' ? [dir, 0, 0] : [0, 0, dir], P = (a) => (ax === 'x' ? [x, y + Math.cos(a) * r, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]); for (let i = 0; i < seg; i++) { const a = (i / seg) * 2 * PI, b = ((i + 1) / seg) * 2 * PI, [p, q] = dir > 0 ? [a, b] : [b, a], A = P(p), B = P(q), v = [[x, y, z], A, B].map((c) => g.v(c[0], c[1], c[2], n[0], n[1], n[2], c[ax === 'x' ? 2 : 0], c[1], mt, 1, 1)); g.tri(v[0], v[1], v[2]); } }
/** גליל שוכב (ציר x או z) עם שני קצוות */
function drum(g, x, y, z, r, len, ax, mt, cap = mt, seg = 16) { const h = len / 2; if (ax === 'x') g.rod([x - h, y, z], [x + h, y, z], r, mt, seg); else g.rod([x, y, z - h], [x, y, z + h], r, mt, seg); for (const s of [-1, 1]) disc(g, ax === 'x' ? x + s * h : x, y, ax === 'x' ? z : z + s * h, r, ax, s, cap, seg); }
/** סליל פלדה: גליל עבה עם חור וטבעות */
function coil(g, x, y, z, r, w, mt) { drum(g, x, y, z, r, w, 'z', mt, mt, 22); for (const s of [-1, 1]) { for (const k of [0.86, 0.68]) disc(g, x, y, z + s * (w / 2 + 0.004 + (1 - k) * 0.01), r * k, 'z', s, k > 0.8 ? RAW : STEEL, 22); disc(g, x, y, z + s * (w / 2 + 0.012), r * 0.42, 'z', s, BLACK, 18); } for (const q of [-w * 0.28, w * 0.28]) g.rod([x, y, z + q - 0.03], [x, y, z + q + 0.03], r + 0.008, DARK, 22); }
/** קורת I לאורך x */
const beamI = (g, x, y, z, L, h, w, mt) => { g.box(x, y, z, L, 0.05, w, mt, { bottom: true }); g.box(x, y + 0.05, z, L, h - 0.1, 0.05, mt); g.box(x, y + h - 0.05, z, L, 0.05, w, mt, { bottom: true }); };
/** גלגל שיניים שטוח בציור */
function gear(g, x, y, r, n, hole = 0.35) { g.beginPath(); for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * 2 * PI, q = i % 4 < 2 ? r : r * 0.78; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.moveTo(x + r * hole, y); g.arc(x, y, r * hole, 0, 2 * PI, true); }
const txt = (g, s, x, y, px, c, al = 'center', w = 800, max = 0) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.font = `${w} ${px}px ${F}`; if (max) { const t = g.measureText(s).width; if (t > max) g.font = `${w} ${(px * max) / t}px ${F}`; } g.fillStyle = c; g.fillText(s, x, y); };

// ---------- הלוחית של השחקן ----------
export const PLATES = ['יוסף', 'צוות טורבו', 'כאן חונה יוסף', 'הבית של יוסף'];
/** לוחית פלדה עם אותיות מוטבעות */
function plateArt(g, w, h, text) {
  g.fillStyle = '#6d4a2e'; g.fillRect(0, 0, w, h);
  const l = g.createLinearGradient(0, 0, w, h); for (const [k, c] of [[0, '#aeb6bc'], [0.35, '#e6eaed'], [0.55, '#b9c1c7'], [1, '#8d969d']]) l.addColorStop(k, c); g.fillStyle = l; g.fillRect(w * 0.025, h * 0.07, w * 0.95, h * 0.86);
  g.strokeStyle = 'rgba(40,46,52,.55)'; g.lineWidth = h * 0.02; g.strokeRect(w * 0.05, h * 0.14, w * 0.9, h * 0.72);
  g.fillStyle = '#59626a'; for (const x of [0.065, 0.935]) for (const y of [0.17, 0.83]) { g.beginPath(); g.arc(w * x, h * y, h * 0.03, 0, 7); g.fill(); }
  if (!text) { txt(g, 'כאן תהיה הלוחית שלך', w / 2, h / 2, h * 0.17, '#5b646c'); return; }
  txt(g, text, w / 2 + h * 0.018, h * 0.47 + h * 0.022, h * 0.42, 'rgba(255,255,255,.85)', 'center', 900, w * 0.8); txt(g, text, w / 2, h * 0.47, h * 0.42, '#2b3036', 'center', 900, w * 0.8);
  txt(g, 'מטרו עבודות מתכת', w / 2, h * 0.78, h * 0.09, '#4a535b', 'center', 600);
}
/** השרטוט במשרד: השער של הנמל, עם מידות */
function blueprint(g, w, h) {
  g.fillStyle = '#17486f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; for (let x = 0; x < w; x += w / 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += w / 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#e9f3fb'; g.lineWidth = Math.max(1.5, w * 0.003); const X = (k) => w * (0.12 + k * 0.76), Y = (k) => h * (0.2 + k * 0.52);
  for (const s of [0, 1]) { g.strokeRect(X(s * 0.93), Y(0), w * 0.05, h * 0.52); g.beginPath(); g.arc(X(s * 0.93) + w * 0.025, Y(0) - h * 0.03, h * 0.03, 0, 7); g.stroke(); }
  for (const s of [0, 1]) { const a = X(0.075 + s * 0.43), b = X(0.495 + s * 0.43), top = (x) => Y(0.3 - 0.22 * Math.sin(((x - X(0.075)) / (X(0.925) - X(0.075))) * PI)); g.beginPath(); g.moveTo(a, Y(0.95)); g.lineTo(b, Y(0.95)); g.moveTo(a, Y(0.6)); g.lineTo(b, Y(0.6)); for (let i = 0; i <= 8; i++) { const x = a + ((b - a) * i) / 8; g.moveTo(x, Y(0.95)); g.lineTo(x, top(x)); } g.stroke(); gear(g, (a + b) / 2, Y(0.6), h * 0.085, 12); g.stroke(); }
  g.beginPath(); g.moveTo(X(0), Y(1.12)); g.lineTo(X(1), Y(1.12)); for (const k of [0, 1]) { g.moveTo(X(k), Y(1.08)); g.lineTo(X(k), Y(1.16)); } g.stroke(); txt(g, '9.40 מ׳', w / 2, Y(1.19), h * 0.045, '#e9f3fb'); txt(g, 'שער לנמל · שתי כנפיים · פלדה 40×40', w * 0.5, h * 0.09, h * 0.05, '#ffe9a8'); txt(g, 'למדוד פעמיים, לחתוך פעם אחת', w * 0.5, h * 0.93, h * 0.042, '#bcd9ee', 'center', 600);
}

// ---------- המקומות של המכונות ----------
const PRESS = { x: -8.4, z: -17.6, up: 3.5, down: 1.36 }, CUT = { x: -9.6, z: -5.6, y: 0.98, w: 5.4, d: 2.5 }, CRANE = { a: -15, b: 2.6, z: -11.4, y: 4.0 }, CAR = { x: -24.2, z: -7.6, yaw: 0, y: 0.34 }, ARC = { x: 11.4, y: 1.06, z: -19.6 };
const stripe = (K, x0, z0, x1, z1, mt = HAZ) => K.G.flat(x0, z0, x1, z1, 0.014, mt, true);
const sparks = (n, r) => (g) => { for (let i = 0; i < n; i++) { const a = i * 2.4, k = 0.35 + ((i * 7) % 10) / 12, h = -0.15 + ((i * 5) % 9) / 11; g.rod([Math.cos(a) * r * k * 0.35, h * r * 0.2, Math.sin(a) * r * k * 0.35], [Math.cos(a) * r * k, h * r * 0.9, Math.sin(a) * r * k], 0.007, i % 3 ? HOT : WHITEHOT, 3); } g.ball(0, 0, 0, 0.045, 0.045, 0.045, WHITEHOT, 8, 5); };

function furnishHall(K, R0, place) {
  // רצפה מסומנת (שביל הליכה, אזור לכל מכונה), דגלים צבעוניים מהקורות, ולוח בטיחות (r9-inside)
  K.put([0, 0, 0], 0, 0, 0, (g) => { const W = m('epoxy', '#3f8a6a'), L = m('flat', '#f2c230', { gloss: 0.3 }), zone = (x, z, w, d, c) => { g.flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.006, L, true); g.flat(x - w / 2 + 0.12, z - d / 2 + 0.12, x + w / 2 - 0.12, z + d / 2 - 0.12, 0.01, m('epoxy', c), true); }; zone(PRESS.x, PRESS.z, 6.4, 4.6, '#a86a58'); zone(CUT.x, CUT.z, CUT.w + 2.2, CUT.d + 2.2, '#5f8f9a'); zone(1.6, -17.4, 5.0, 2.8, '#c9a45a'); g.flat(-1.1, -9.8, 1.1, -0.3, 0.012, W, true); for (const s of [-1, 1]) g.flat(s * 1.1 - 0.05, -9.8, s * 1.1 + 0.05, -0.3, 0.015, L, true); for (let i = 0; i < 5; i++) { const z = -1.4 - i * 1.9; g.flat(-0.28, z - 0.6, 0.28, z, 0.016, L, true); }
    for (let i = 0; i < 6; i++) { const x = -16.2 + i * 4.1, c = m('fabric', ['#c8312b', '#f2c230', '#2f7f8f'][i % 3]); g.rod([x - 0.75, 6.9, -11.2], [x + 0.75, 6.9, -11.2], 0.03, STEEL, 6); for (const s of [-1, 1]) { g.rod([x + s * 0.7, 6.9, -11.2], [x + s * 0.7, 9, -11.2], 0.008, DARK, 3); g.quad(...(s < 0 ? [[x + 0.65, 5.1, -11.2], [x - 0.65, 5.1, -11.2], [x - 0.65, 6.88, -11.2], [x + 0.65, 6.88, -11.2]] : [[x - 0.65, 5.1, -11.2], [x + 0.65, 5.1, -11.2], [x + 0.65, 6.88, -11.2], [x - 0.65, 6.88, -11.2]]), [0, 0, s], c, [[0, 0], [1.3, 0], [1.3, 1.8], [0, 1.8]]); for (let k = 0; k < 10; k++) { const q = (k / 10) * 2 * PI, t = ((k + 0.55) / 10) * 2 * PI, y = 6.05, z = -11.2 + s * 0.012; g.rod([x + Math.cos(q) * 0.36, y + Math.sin(q) * 0.36, z], [x + Math.cos(t) * 0.36, y + Math.sin(t) * 0.36, z], 0.035, m('flat', '#fbf3e0'), 5); } } } });
  const G = K.G; void R0;
  // ===== המכבש: ארבעה עמודים, כתר עם בוכנה, ומשטח שיורד (prop) =====
  K.put([PRESS.x, PRESS.z, PI], 4.8, 2.8, 7.6, (g) => {
    g.box(0, 0, 0, 4.8, 0.85, 2.8, GRN, { bev: 0.05 }); g.box(0, 0.1, -1.41, 4.4, 0.3, 0.02, HAZ); g.box(0, 0.85, 0, 3.5, 0.32, 1.9, RAW, { bev: 0.03 }); g.box(0, 1.17, 0, 2.6, 0.1, 1.4, STEEL);
    for (const x of [-2.05, 2.05]) for (const z of [-1.1, 1.1]) { g.cyl(x, 0.85, z, 0.19, 0.19, 4.5, STEEL, 14); g.cyl(x, 0.85, z, 0.3, 0.3, 0.16, DARK, 12); g.cyl(x, 5.1, z, 0.3, 0.3, 0.2, DARK, 12); }
    g.box(0, 5.25, 0, 5.0, 1.45, 3.0, GRN, { bev: 0.08, bottom: true }); g.box(0, 5.25, -1.51, 5.0, 0.16, 0.02, HAZ); g.cyl(0, 6.7, 0, 0.95, 0.85, 0.95, GRN2, 18); for (const x of [-1.5, 1.5]) g.cyl(x, 6.7, 0.5, 0.35, 0.35, 0.7, STEEL, 12);
    for (const s of [-1, 1]) g.rod([s * 2.3, 6.3, 0.9], [s * 2.3, 1.0, 1.45], 0.05, BLACK, 6);
  });
  K.sign({ x: PRESS.x, z: PRESS.z + 1.53, y: 5.62, w: 4.2, h: 0.95, yaw: PI, key: 'metal-press', px: 512, draw: (g, w, h) => { g.fillStyle = '#ebdcc3'; g.fillRect(0, 0, w, h); txt(g, 'גרשון · 400 טון', w * 0.5, h * 0.52, h * 0.62, '#860e06', 'center', 900, w * 0.92); } });
  K.prop('ram', [PRESS.x, PRESS.z, PI], (g) => { g.box(0, 0.12, 0, 3.7, 0.46, 2.1, RED, { bev: 0.04, bottom: true }); g.box(0, 0, 0, 2.5, 0.13, 1.3, STEEL, { bottom: true }); g.box(0, 0.22, -1.06, 3.5, 0.16, 0.02, HAZ); g.cyl(0, 0.58, 0, 0.5, 0.5, 3.25, STEEL, 18); for (const x of [-1.5, 1.5]) g.cyl(x, 0.58, 0.5, 0.16, 0.16, 3.25, STEEL, 12); }, { y: PRESS.up });
  K.prop('blank', [PRESS.x, PRESS.z, PI], (g) => { g.box(0, 0, 0, 1.5, 0.045, 0.75, STEEL, { bottom: true, bev: 0.008 }); }, { y: 1.275 });
  K.prop('stamped', [PRESS.x, PRESS.z, PI], (g) => { g.box(0, 0, 0, 1.5, 0.045, 0.75, STEEL, { bottom: true, bev: 0.008 }); for (let i = 0; i < 5; i++) g.box(-0.5 + i * 0.25, 0.045, 0, 0.14, 0.03, 0.4, RAW, { bev: 0.01 }); g.box(0, 0.045, 0.28, 1.3, 0.02, 0.03, RAW); g.box(0, 0.045, -0.28, 1.3, 0.02, 0.03, RAW); }, { y: 1.275 });
  K.put([-4.75, -15.3, PI * 0.78], 0.55, 0.5, 1.2, (g) => { g.box(0, 0, 0, 0.16, 0.95, 0.16, YEL); g.box(0, 0, 0, 0.5, 0.04, 0.45, DARK); g.box(0, 0.93, 0, 0.55, 0.3, 0.34, YEL, { bev: 0.04 }); g.cyl(-0.13, 1.23, 0, 0.075, 0.075, 0.06, GO, 12); g.cyl(0.13, 1.23, 0, 0.075, 0.075, 0.06, STOP, 12); });
  for (const [x0, z0, x1, z1] of [[-11.6, -15.65, -5.2, -15.47], [-11.6, -20.2, -11.42, -15.65], [-5.38, -20.2, -5.2, -15.65]]) stripe(K, x0, z0, x1, z1);
  // ערמות חלקים שיצאו מהמכבש
  for (const [x, n] of [[-13.4, 9], [-15.3, 5]]) K.put([x, -17.4, 0], 1.5, 1.1, n * 0.075 + 0.14, (g) => { for (const q of [-0.6, 0, 0.6]) g.box(q, 0, 0, 0.14, 0.12, 1.05, WOOD); for (let i = 0; i < n; i++) g.box((i % 2) * 0.03, 0.13 + i * 0.075, 0, 1.4, 0.05, 0.8, i % 2 ? STEEL : RAW, { bottom: true }); });

  // ===== שולחן החיתוך: אמבט מים, לוח פלדה חתוך, גשר נע וראש עם ניצוצות =====
  K.put([CUT.x, CUT.z, 0], CUT.w + 0.5, CUT.d + 0.5, 1.0, (g) => {
    g.box(0, 0, 0, CUT.w + 0.4, 0.78, CUT.d + 0.3, GRN2, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(0, 0.78, s * (CUT.d / 2 + 0.12), CUT.w + 0.5, 0.14, 0.12, YEL); } for (let i = 0; i < 22; i++) g.box(-CUT.w / 2 + 0.12 + (i * (CUT.w - 0.24)) / 21, 0.78, 0, 0.03, 0.12, CUT.d - 0.06, RAW);
    g.box(-0.1, 0.9, 0, CUT.w - 0.7, 0.035, CUT.d - 0.35, STEEL);
    g.box(-CUT.w / 2 - 0.1, 0.2, CUT.d / 2 + 0.17, 0.8, 0.3, 0.02, HAZ);
  });
  K.sign({ x: CUT.x - 0.1, z: CUT.z, y: 0.922, w: CUT.w - 0.74, h: CUT.d - 0.4, yaw: 0, flat: true, px: 900, key: 'metal-cut', draw: (g, w, h) => { g.fillStyle = '#a9b1b7'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2024'; gear(g, w * 0.16, h * 0.3, h * 0.23, 14); g.fill('evenodd'); gear(g, w * 0.36, h * 0.72, h * 0.2, 11); g.fill('evenodd'); gear(g, w * 0.15, h * 0.78, h * 0.15, 9); g.fill('evenodd'); g.fillRect(w * 0.33, h * 0.1, w * 0.17, h * 0.26); g.fillStyle = '#a9b1b7'; for (let i = 0; i < 3; i++) g.fillRect(w * (0.345 + i * 0.052), h * 0.15, w * 0.035, h * 0.16); g.fillStyle = '#1b2024'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * (0.55 + (i % 2) * 0.09), h * (0.62 + Math.floor(i / 2) * 0.24), h * 0.075, 0, 7); g.fill(); } g.strokeStyle = 'rgba(60,66,72,.5)'; g.setLineDash([w * 0.01, w * 0.008]); g.lineWidth = 3; gear(g, w * 0.8, h * 0.48, h * 0.36, 16); g.stroke(); } });
  K.prop('cutBridge', [CUT.x, CUT.z, 0], (g) => { for (const s of [-1, 1]) g.box(0, 0.92, s * (CUT.d / 2 + 0.12), 0.42, 0.5, 0.2, YEL, { bev: 0.03 }); g.box(0, 1.32, 0, 0.3, 0.26, CUT.d + 0.4, CREAM, { bev: 0.03, bottom: true }); g.box(0.16, 1.37, 0, 0.012, 0.14, CUT.d * 0.8, RED); });
  K.prop('cutHead', [CUT.x, CUT.z, 0], (g) => { g.box(-0.24, 1.2, 0, 0.2, 0.42, 0.24, DARK, { bev: 0.02, bottom: true }); g.cyl(-0.24, 1.0, 0, 0.02, 0.05, 0.22, STEEL, 8); g.rod([-0.24, 1.6, 0], [-0.05, 1.75, 0], 0.03, BLACK, 5); });
  K.prop('cutSpark', [CUT.x, CUT.z, 0], sparks(26, 0.5), { y: 0.95 });
  K.put([-5.7, -4.2, PI / 2], 0.7, 0.5, 1.3, (g) => { g.box(0, 0, 0, 0.6, 1.0, 0.4, GRN, { bev: 0.03 }); g.box(0, 1.0, 0, 0.7, 0.06, 0.48, DARK); });
  K.tv([-5.72, -4.2, PI / 2], { w: 0.8, h: 0.5, y: 1.1, id: 'cutTv', fps: 4, draw: (g, w, h, t, R) => { g.fillStyle = '#0c1f1c'; g.fillRect(0, 0, w, h); const k = R && R.mt ? R.mt.cut.k : 0; g.strokeStyle = '#2c6f63'; g.lineWidth = 3; gear(g, w * 0.3, h * 0.52, h * 0.3, 16); g.stroke(); g.fillStyle = '#ffb24a'; g.beginPath(); const a = k * 2 * PI; g.arc(w * 0.3 + Math.cos(a) * h * 0.28, h * 0.52 + Math.sin(a) * h * 0.28, h * 0.05, 0, 7); g.fill(); txt(g, 'שולחן חיתוך', w * 0.72, h * 0.25, h * 0.14, '#bfeee2'); txt(g, Math.round(k * 100) + '%', w * 0.72, h * 0.55, h * 0.26, '#ffd27a'); txt(g, 'גלגל שיניים 16', w * 0.72, h * 0.82, h * 0.11, '#7fc7b8'); } });

  // ===== המנוף העילי עם קורה =====
  G.at(0, 0, 0, 0); for (const z of [-22.55, -0.45]) { G.box(-6, 7.05, z, 25.8, 0.34, 0.24, YEL, { bottom: true }); for (let x = -18; x < 7; x += 4.8) G.box(x, 7.39, z, 0.14, 1.6, 0.14, DARK); }
  for (let x = -18; x < 7; x += 4.8) { G.box(x, 8.45, -11.5, 0.16, 0.2, 22.8, DARK, { bottom: true }); } // אגדי הגג
  K.prop('bridge', [0, -11.5, 0], (g) => { for (const x of [-0.4, 0.4]) g.box(x, 7.4, 0, 0.24, 0.5, 21.9, YEL, { bottom: true }); for (const z of [-10.95, 10.95]) g.box(0, 7.36, z, 1.5, 0.3, 0.36, DARK, { bottom: true }); g.box(0, 6.95, 0.1, 1.2, 0.5, 0.95, RED, { bev: 0.06, bottom: true }); g.ball(0.45, 6.92, 0.4, 0.09, 0.09, 0.09, HOT, 8, 6); });
  K.prop('load', [0, CRANE.z, 0], (g) => { beamI(g, 0, 0, 0, 6.2, 0.42, 0.3, RUST); for (const s of [-1, 1]) { g.rod([s * 1.7, 0.42, 0], [0, 1.6, 0], 0.025, DARK, 5); g.box(s * 1.7, -0.03, 0, 0.09, 0.48, 0.34, YEL, { bottom: true }); } g.box(0, 1.55, 0, 0.34, 0.34, 0.22, YEL, { bev: 0.05, bottom: true }); g.box(0, 1.62, -0.115, 0.3, 0.12, 0.01, HAZ); g.rod([0, 1.85, 0], [0, 2.98, 0], 0.03, DARK, 5); });
  K.put([4.3, -12.2, -PI / 2], 0.4, 0.4, 1.2, (g) => { g.box(0, 0, 0, 0.4, 0.04, 0.4, DARK); g.box(0, 0, 0, 0.1, 1.0, 0.1, STEEL); g.box(0, 0.95, 0, 0.3, 0.4, 0.16, YEL, { bev: 0.03 }); for (const [y, q] of [[1.24, GO], [1.13, STEEL], [1.02, STOP]]) g.cyl(0, y, -0.085, 0.035, 0.035, 0.03, q, 8); });
  // ===== סלילי פלדה =====
  K.put([1.2, -21.6, 0], 5.9, 1.5, 3, (g) => { for (let i = 0; i < 3; i++) { coil(g, -1.95 + i * 1.95, 0.98, 0, 0.93, 1.35, i === 1 ? RAW : STEEL); for (const s of [-1, 1]) g.box(-1.95 + i * 1.95 + s * 0.62, 0, 0, 0.25, 0.32, 1.3, WOOD); } for (let i = 0; i < 2; i++) coil(g, -0.98 + i * 1.95, 2.6, 0, 0.93, 1.35, i ? STEEL : RAW); });
  // קורות I שמחכות למנוף
  K.put([-14.6, -21.7, 0], 6.4, 1.5, 1.4, (g) => { for (const x of [-2.4, 0, 2.4]) g.box(x, 0, 0, 0.2, 0.16, 1.5, WOOD); for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) beamI(g, (i % 2) * 0.12, 0.16 + j * 0.4, -0.54 + i * 0.36 + j * 0.18, 6, 0.38, 0.28, (i + j) % 3 ? RUST : RAW); });
  // ===== מה שיצא מכאן לעיר: שער מעוטר על קיר הכניסה, ספסל, וגלגל שיניים ענק על כן =====
  K.put([-4.4, -0.55, 0], 3.4, 0.3, 2.6, (g) => { const b = m('metal', '#1f2c2a', { gloss: 0.5 }), go = m('metal', '#d0a24a', { gloss: 0.8 }); for (const s of [-1, 0, 1]) g.box(s * 1.6, 0, 0, 0.09, 2.3 + (s ? 0 : 0.3), 0.09, b); for (const y of [0.18, 1.1, 1.95]) g.box(0, y, 0, 3.2, 0.06, 0.05, b, { bottom: true }); for (let i = 1; i < 16; i++) if (i !== 8) { const x = -1.6 + i * 0.2, h = 2.05 + 0.35 * Math.sin((i / 16) * PI); g.rod([x, 0.1, 0], [x, h, 0], 0.018, b, 5); g.cyl(x, h, 0, 0.035, 0, 0.12, go, 6); } for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI, c = ((i + 1) / 14) * 2 * PI, q = 0.36; g.rod([s * 0.8 + Math.cos(a) * q, 1.53, 0], [s * 0.8 + Math.cos(a) * q, 1.53, 0], 0.001, go, 3); g.rod([s * 0.8 + Math.cos(a) * q, 1.53 + Math.sin(a) * q, -0.03], [s * 0.8 + Math.cos(c) * q, 1.53 + Math.sin(c) * q, -0.03], 0.024, go, 4); } });
  K.put([4.6, -2.3, -0.5], 1.9, 0.75, 0.9, (g) => { const b = m('metal', '#1f2c2a', { gloss: 0.5 }); for (const s of [-1, 1]) { g.box(s * 0.85, 0, 0, 0.06, 0.44, 0.55, b); g.rod([s * 0.85, 0.42, 0.24], [s * 0.85, 0.95, 0.34], 0.03, b, 6); g.box(s * 0.85, 0.62, -0.02, 0.06, 0.05, 0.5, b, { bottom: true }); } for (let i = 0; i < 4; i++) g.box(0, 0.42, -0.2 + i * 0.13, 1.8, 0.035, 0.1, WOOD, { bottom: true }); for (let i = 0; i < 2; i++) g.box(0, 0.66 + i * 0.16, 0.28 + i * 0.03, 1.8, 0.1, 0.035, WOOD, { bottom: true }); });
  K.put([4.6, -5.6, -PI / 2], 1.1, 1.1, 2.4, (g) => { g.box(0, 0, 0, 1.1, 0.5, 1.1, m('concrete', '#7d7a76'), { bev: 0.04 }); drum(g, 0, 1.42, 0, 0.74, 0.22, 'z', RAW, STEEL, 24); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; g.rod([Math.cos(a) * 0.72, 1.42 + Math.sin(a) * 0.72, 0], [Math.cos(a) * 0.93, 1.42 + Math.sin(a) * 0.93, 0], 0.1, RAW, 6); } for (const s of [-1, 1]) { disc(g, 0, 1.42, s * 0.118, 0.5, 'z', s, RED, 20); disc(g, 0, 1.42, s * 0.124, 0.2, 'z', s, BLACK, 14); } });
  // ===== קירות: הלוגו, שלטים ולוח הלוחיות =====
  K.sign({ x: -2.0, z: -22.85, y: 5.1, w: 6.4, h: 1.75, yaw: PI, key: 'metal-logo', px: 900, draw: signArt({ logo: place.logo, text: 'מטרו עבודות מתכת', sub: 'כל דבר שמחזיק, מחזיק בזכות בורג', bg: '#221b1a', fg: '#ebc7a3', ac: '#b3160b' }) });
  K.sign({ text: 'קסדה, כפפות, וסבלנות', x: -12.6, z: -0.13, y: 3.1, w: 5.2, h: 0.6, yaw: 0, bg: '#f2b705', fg: '#23282e' });
  K.sign({ text: '← פחחות רכב', x: -18.86, z: -9.7, y: 2.9, w: 2.4, h: 0.5, yaw: PI / 2, bg: '#860e06', fg: '#ffe9d2' }); K.sign({ text: 'פחחות רכב', x: -18.86, z: -6, y: 3.5, w: 4.2, h: 0.75, yaw: PI / 2, bg: '#860e06', fg: '#ffe9d2' });
  K.sign({ text: 'צינורות ולוחות', x: -18.86, z: -19, y: 3.4, w: 2.9, h: 0.5, yaw: PI / 2, bg: '#2f6b62' }); K.sign({ text: 'ריתוך · לא מסתכלים בלי מסכה', x: 6.86, z: -17, y: 3.55, w: 3.9, h: 0.5, yaw: -PI / 2, bg: '#23282e', fg: '#ffb24a' });
  K.sign({ text: 'לא עומדים מתחת לקורה', x: -2, z: -11.4, y: 0.001, w: 4.4, h: 0.5, yaw: 0, flat: true, bg: '#f2b705', fg: '#23282e' });
  for (const z of [-12.9, -9.9]) stripe(K, -18.5, z - 0.07, 6.5, z + 0.07, YEL);
  for (const x of [-1.7, 1.7]) stripe(K, x - 0.06, -9.8, x + 0.06, -0.4, YEL);
  // ארונות כלים, חביות, מטף
  // שולחן הרכבה עם גלגלי שיניים ומלחציים, משטחי לוחות שמחכים למכבש, ועגלת משטחים
  K.put([1.6, -17.4, 0], 3.6, 1.3, 1.4, (g) => { g.box(0, 0.84, 0, 3.6, 0.09, 1.3, WOOD, { bottom: true, bev: 0.01 }); for (const x of [-1.65, 1.65]) for (const z of [-0.52, 0.52]) g.box(x, 0, z, 0.12, 0.84, 0.12, GRN2); g.box(0, 0.24, 0, 3.3, 0.05, 1.0, GRN); for (let i = 0; i < 4; i++) g.box(-1.2 + i * 0.8, 0.29, 0, 0.55, 0.3, 0.7, [RED, YEL, GRN, DARK][i], { bev: 0.02 });
    drum(g, -1.1, 1.2, 0.1, 0.27, 0.12, 'z', RAW, STEEL, 16); drum(g, -0.55, 1.12, -0.2, 0.19, 0.1, 'z', STEEL, RAW, 14); g.cyl(0.2, 0.93, 0.1, 0.24, 0.24, 0.09, STEEL, 18); g.cyl(0.2, 1.02, 0.1, 0.1, 0.1, 0.14, RAW, 12); g.box(1.35, 0.93, -0.35, 0.32, 0.2, 0.24, GRN2, { bev: 0.03 }); g.box(1.2, 1.1, -0.35, 0.07, 0.13, 0.3, STEEL); g.box(1.42, 1.1, -0.35, 0.07, 0.13, 0.3, STEEL); g.rod([0.7, 0.96, 0.3], [1.1, 0.96, 0.1], 0.025, RED, 6); });
  K.put([-15.3, -2.1, 0], 2.6, 1.3, 1.0, (g) => { for (const s of [-1, 1]) { for (const q of [-0.45, 0, 0.45]) g.box(s * 0.68, 0, q, 1.2, 0.12, 0.12, WOOD); const n = s < 0 ? 9 : 6; for (let i = 0; i < n; i++) g.box(s * 0.68 + (i % 2) * 0.03, 0.13 + i * 0.06, 0, 1.15, 0.045, 1.15, i % 2 ? STEEL : RAW, { bottom: true }); g.box(s * 0.68, 0.13 + n * 0.06, 0, 0.06, 0.012, 1.18, YEL); } });
  K.put([-11.9, -1.7, 0.35], 0.75, 1.9, 1.25, (g) => { for (const x of [-0.2, 0.2]) g.box(x, 0.08, -0.3, 0.16, 0.06, 1.2, YEL, { bottom: true, bev: 0.01 }); g.box(0, 0.06, 0.42, 0.56, 0.5, 0.26, YEL, { bev: 0.04 }); g.cyl(0, 0.05, 0.62, 0.09, 0.09, 0.1, BLACK, 10); g.rod([0, 0.5, 0.5], [0, 1.15, 0.86], 0.028, DARK, 6); g.rod([-0.18, 1.15, 0.86], [0.18, 1.15, 0.86], 0.024, BLACK, 6); });
  K.shelf(K.wall('s', 2.2, 0.25), { kind: 'lockers', w: 2.4, h: 2.0, d: 0.45, color: '#7a2a18' });
  for (let i = 0; i < 3; i++) K.put([-17.9 + i * 0.75, -13.9, 0], 0.62, 0.62, 0.92, (g) => { g.cyl(0, 0, 0, 0.29, 0.29, 0.9, m('metal', ['#a8170c', '#2f6b62', '#f2b705'][i], { gloss: 0.4 }), 14, { top: DARK }); for (const y of [0.25, 0.6]) g.cyl(0, y, 0, 0.302, 0.302, 0.04, STEEL, 14); });
}

function furnishWeld(K) {
  // וילון פסים כתום בפתח, שני שולחנות, בלונים, מפוח ומסכות
  for (let i = 0; i < 15; i++) { const z = -18.95 + i * 0.27; if (i > 4 && i < 10) continue; K.G.at(0, 0, 0, 0); K.G.box(7.1, 0.25, z, 0.02, 2.75, 0.2, m('flat', '#c8551a', { gloss: 0.7 }), { bottom: true }); }
  const bench = (x, z, w) => K.put([x, z, 0], w, 1.0, 0.92, (g) => { g.box(0, 0.84, 0, w, 0.07, 1.0, RAW, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * (w / 2 - 0.08), 0, b * 0.42, 0.09, 0.84, 0.09, DARK); g.box(0, 0.25, 0, w - 0.2, 0.05, 0.8, DARK); });
  bench(ARC.x, -19.5, 2.4); bench(10.6, -13.6, 2.2);
  K.put([ARC.x, -19.6, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * 0.5, 0.91, 0, 0.07, 0.07, 0.8, RUST); g.box(0, 0.91, 0, 0.07, 0.75, 0.07, RUST); g.box(0, 0.93, 0, 1.0, 0.07, 0.07, RUST); });
  K.prop('arc', [ARC.x, ARC.z, 0], (g) => { g.ball(0, 0, 0, 0.09, 0.09, 0.09, WHITEHOT, 10, 7); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; g.rod([0, 0, 0], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0], 0.012, m('flat', '#8fd0ff', { glow: 1 }), 3); } }, { y: ARC.y });
  K.prop('arcSpark', [ARC.x, ARC.z, 0], sparks(20, 0.6), { y: ARC.y });
  // העבודה של השחקן: שתי צלעות של מסגרת, והתפר שזוהר
  K.put([10.6, -13.6, 0], 0, 0, 0, (g) => { g.box(-0.36, 0.91, 0, 0.7, 0.1, 0.12, RAW); g.box(0.36, 0.91, 0, 0.7, 0.1, 0.12, STEEL); g.cyl(-0.85, 0.91, 0.25, 0.06, 0.06, 0.2, RED, 10); });
  K.prop('seam', [10.6, -13.6, 0], (g) => { for (let i = 0; i < 6; i++) g.ball(0, 0.105, -0.05 + i * 0.02, 0.028, 0.018, 0.02, HOT, 6, 4); }, { y: 0.91 }); K.prop('mySpark', [10.6, -13.6, 0], sparks(20, 0.5), { y: 1.05 });
  K.put([13.4, -21.9, 0], 1.0, 0.6, 1.6, (g) => { for (const [x, c] of [[-0.25, '#2f6f9a'], [0.05, '#a8170c'], [0.35, '#4a535b']]) { g.cyl(x, 0.06, 0, 0.14, 0.14, 1.25, m('metal', c, { gloss: 0.5 }), 12); g.cyl(x, 1.31, 0, 0.13, 0.05, 0.14, m('metal', c), 12); g.cyl(x, 1.45, 0, 0.04, 0.04, 0.12, STEEL, 8); } g.box(0.05, 0.7, 0.18, 0.95, 0.05, 0.04, DARK); g.box(0.05, 0, 0, 1.0, 0.06, 0.5, DARK); });
  K.put([13.5, -17.2, -PI / 2], 0.9, 0.7, 1.2, (g) => { g.box(0, 0.12, 0, 0.8, 0.8, 0.6, YEL, { bev: 0.05 }); g.box(0, 0.6, -0.31, 0.5, 0.2, 0.02, DARK); for (const x of [-0.1, 0.1]) g.cyl(x, 0.68, -0.33, 0.035, 0.035, 0.03, x < 0 ? GO : STOP, 8); for (const x of [-0.3, 0.3]) g.cyl(x, 0, 0, 0.08, 0.08, 0.12, BLACK, 8); g.rod([0.3, 0.5, -0.32], [0.6, 0.05, -0.9], 0.025, BLACK, 5); });
  // מפוח עשן מעל השולחן
  K.put([ARC.x, -19.6, 0], 0, 0, 0, (g) => { g.cyl(0, 2.35, 0, 0.85, 0.3, 0.55, STEEL, 16, { noTop: true }); g.cyl(0, 2.34, 0, 0.8, 0.8, 0.02, DARK, 16, { bottom: true }); g.cyl(0, 2.9, 0, 0.28, 0.28, 1.6, STEEL, 12); });
  // מתלה מסכות
  K.put(K.wall('s', 3.2, 0.08), 2.6, 0.14, 2, (g) => { g.box(0, 1.55, 0, 2.6, 0.12, 0.06, WOOD, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -1.0 + i * 0.5; g.box(x, 1.2, -0.12, 0.24, 0.34, 0.2, i === 2 ? RED : DARK, { bev: 0.07, bottom: true }); g.box(x, 1.37, -0.225, 0.17, 0.08, 0.012, m('flat', '#1d5a3c', { gloss: 0.9 }), { bottom: true }); } });
  K.sign({ text: 'בלי מסכה — בלי הצצה', x: 10.5, z: -22.86, y: 2.5, w: 3.0, h: 0.5, yaw: PI, bg: '#23282e', fg: '#ffb24a' });
  K.put([8.2, -21.8, 0.3], 1.4, 1.0, 1.0, (g) => { for (let i = 0; i < 9; i++) g.rod([-0.6 + (i % 3) * 0.1, 0.08 + Math.floor(i / 3) * 0.16, -0.4 + (i % 3) * 0.3], [0.6, 0.08 + Math.floor(i / 3) * 0.16, -0.4 + (i % 3) * 0.3], 0.07, i % 2 ? RUST : RAW, 8); });
}

function furnishStore(K) {
  // מדף זרועות עם צינורות, לוחות עומדים, ושורת הצינורות שמנגנים
  K.put([-24, -21.7, PI], 8.2, 1.4, 3.3, (g) => { const cs = [RUST, STEEL, RAW, m('metal', '#b87a4a', { gloss: 0.6 })]; for (const x of [-3.4, -1.1, 1.1, 3.4]) { g.box(x, 0, 0.55, 0.16, 3.3, 0.16, GRN); for (let k = 0; k < 4; k++) g.box(x, 0.4 + k * 0.8, 0, 0.1, 0.1, 1.2, YEL, { bottom: true }); } for (let k = 0; k < 4; k++) { const r = 0.05 + (3 - k) * 0.028, n = Math.floor(0.95 / (r * 2.1)); for (let i = 0; i < n; i++) { const L = 7.4 - ((i * 13 + k * 7) % 5) * 0.35, y = 0.5 + k * 0.8 + r, z = -0.5 + i * r * 2.1, x = ((i * 5) % 3) * 0.1; g.rod([x - L / 2, y, z], [x + L / 2, y, z], r, cs[(k + (i % 4 === 0 ? 1 : 0)) % 4], 8); } } });
  K.put([-27.7, -18.2, PI / 2], 3.4, 1.3, 2.2, (g) => { g.box(0, 0, 0, 3.4, 0.14, 1.3, DARK); for (const x of [-1.4, 0, 1.4]) { g.rod([x, 0.1, 0.6], [x, 2.1, 0.1], 0.05, YEL, 6); g.rod([x, 0.1, -0.6], [x, 2.1, 0.1], 0.05, YEL, 6); } for (let i = 0; i < 6; i++) { const z = -0.18 - i * 0.07; g.box(0.1 * (i % 3), 0.14, z, 2.9 - (i % 2) * 0.4, 1.75 - (i % 3) * 0.15, 0.04, i % 3 === 1 ? RUST : i % 2 ? STEEL : RAW); } });
  K.put([-22.4, -15.5, 0], 3.0, 0.35, 2.4, (g) => { for (const s of [-1, 1]) g.box(s * 1.45, 0, 0, 0.09, 2.35, 0.09, GRN); g.box(0, 2.28, 0, 3.0, 0.09, 0.09, GRN, { bottom: true }); g.box(0, 0, 0, 3.0, 0.05, 0.35, DARK); });
  K.prop('pipes', [-22.4, -15.5, 0], (g) => { for (let i = 0; i < 7; i++) { const L = 1.75 - i * 0.15, x = 1.14 - i * 0.38; g.rod([x, 0, 0], [x, -0.16, 0], 0.006, BLACK, 3); g.cyl(x, -0.16 - L, 0, 0.055, 0.055, L, i % 2 ? STEEL : m('metal', '#d0a24a', { gloss: 0.8 }), 10); } }, { y: 2.28 }); // רשת אחת לכל השורה
  K.sign({ text: 'צינורות לפי אורך. ולפי צליל', x: -22.4, z: -15.13, y: 2.55, w: 2.9, h: 0.36, yaw: 0, bg: '#2f6b62' });
  // לוח פח דק תלוי — רעם
  K.put([-19.9, -21.6, -PI / 4], 0, 0, 0, (g) => { g.box(0, 2.5, 0, 1.5, 0.06, 0.06, YEL, { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.75, 0, 0, 0.07, 2.56, 0.07, YEL); }); K.solid(-19.9, -21.6, 1.6, 0.2, -PI / 4, 2);
  K.prop('thunder', [-19.9, -21.6, -PI / 4], (g) => g.box(0, -1.75, 0, 1.2, 1.75, 0.012, STEEL, { bottom: true }), { y: 2.45 });
}

function furnishOffice(K) {
  K.desk([10.6, -3.0, 0], { w: 2.0, color: '#7a4a30', body: '#5b3626', chair: '#7a2a18', lamp: true }); K.rug(10.6, -4.3, 3.2, 2.2, { color: '#d8a878' });
  for (const x of [9.6, 11.6]) K.chair([x, -5.3, PI], { kind: 'visitor', color: '#7a2a18' });
  K.shelf(K.wall('e', 3.2, 0.2), { kind: 'files', w: 1.8, h: 1.35 }); K.shelf(K.wall('e', 5.6, 0.2), { kind: 'books', w: 1.4, h: 2.0 });
  // שולחן שרטוט משופע
  K.put([12.4, -9.4, PI / 2], 1.7, 1.0, 1.1, (g) => { for (const s of [-1, 1]) { g.rod([s * 0.7, 0, 0.35], [s * 0.7, 0.95, -0.2], 0.035, WOOD, 6); g.rod([s * 0.7, 0, -0.35], [s * 0.7, 0.95, 0.3], 0.035, WOOD, 6); } g.quad([-0.85, 1.12, 0.45], [0.85, 1.12, 0.45], [0.85, 0.82, -0.5], [-0.85, 0.82, -0.5], [0, 0.95, -0.3], m('flat', '#17486f'), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([-0.85, 0.8, -0.5], [0.85, 0.8, -0.5], [0.85, 1.1, 0.45], [-0.85, 1.1, 0.45], [0, -0.95, 0.3], WOOD, [[0, 0], [1, 0], [1, 1], [0, 1]]); });
  K.picture(K.wall('e', -1.6, 0.03), { w: 1.9, h: 1.25, y: 1.4, key: 'metal-bp', draw: blueprint });
  // לוח הלוחיות: מה שנחתך כאן, ולמעלה הלוחית של השחקן
  K.tv(K.wall('s', 3.5, 0.04), { w: 2.4, h: 0.9, y: 1.75, id: 'plate', fps: 0.3, draw: (g, w, h, t, R) => plateArt(g, w, h, R && R.mem.plate) });
  ['ז׳ראר · שף', 'מגדלור 1', 'משפחת לוי'].forEach((s, i) => K.sign({ x: 12.6 - i * 1.15, z: -0.13, y: 1.25, w: 1.0, h: 0.36, yaw: 0, px: 220, key: 'mplate' + i, draw: (g, w, h) => plateArt(g, w, h, s) }));
  K.sign({ text: 'כל לוחית נחתכת פעם אחת', x: 10.5, z: -0.13, y: 2.78, w: 2.4, h: 0.32, yaw: 0, bg: '#860e06', fg: '#ffe9d2' });
  K.plant([7.7, -10.3, 0], { s: 1.1 }); K.cooler([13.6, -0.7, -PI / 2]);
}

function furnishBody(K) {
  // במה נמוכה עם פסי משיכה, קשת פסי אור (כך רואים כל שקע בפח), מגדל משיכה, קיר כלים ודלתות תלויות
  const { x: cx, z: cz } = CAR;
  K.put([cx, cz, 0], 0, 0, 0, (g) => { g.box(0, 0, 0, 3.0, 0.16, 6.4, GRN2, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(s * 0.75, 0.16, 0, 0.42, 0.1, 6.2, RAW, { bev: 0.01 }); g.box(s * 1.46, 0.02, 0, 0.02, 0.1, 6.2, HAZ); } });
  K.solid(cx, cz, 2.5, 6.0, 0, 1.4);
  K.put([cx, cz, 0], 0, 0, 0, (g) => { for (const z of [-2.4, 0, 2.4]) { g.box(-2.3, 0, z, 0.1, 3.1, 0.1, DARK); g.rod([-2.24, 0.9, z], [-2.24, 2.7, z], 0.028, LAMP, 5); g.rod([2.2, 3.15, z], [2.2, 4.6, z], 0.03, DARK, 5); g.box(0, 3.1, z, 4.7, 0.1, 0.1, DARK, { bottom: true }); for (const y of [-0.9, 0, 0.9]) g.box(y, 3.05, z, 0.75, 0.05, 0.07, LAMP, { bottom: true, noTop: true }); } });
  for (const z of [-2.4, 0, 2.4]) K.solid(cx - 2.3, cz + z, 0.14, 0.14, 0, 0.9, { a: 0.3 });
  K.put([cx + 1.0, cz - 4.7, PI], 0.9, 0.9, 2.2, (g) => { g.box(0, 0, 0, 0.9, 0.18, 0.9, YEL, { bev: 0.03 }); g.box(0, 0.18, 0.1, 0.24, 2.0, 0.24, YEL); g.cyl(0, 0.5, 0.36, 0.12, 0.12, 1.1, STEEL, 10); g.box(0, 1.2, -0.06, 0.2, 0.2, 0.1, DARK); for (let i = 0; i < 5; i++) g.ball(0, 1.28 - i * 0.05, -0.16 - i * 0.1, 0.035, 0.05, 0.05, STEEL, 6, 4); });
  // קיר הכלים: פטישים, כריות וכננות
  K.put(K.wall('w', 6.6, 0.06), 5.2, 0.14, 2.6, (g) => { g.box(0, 0.95, 0, 5.2, 1.7, 0.06, m('perf', '#dccfb8'), { bottom: true }); for (let i = 0; i < 12; i++) { const x = -2.35 + i * 0.4, l = 0.34 + ((i * 5) % 3) * 0.1; g.rod([x, 2.3 - l, -0.07], [x, 2.3, -0.07], 0.018, WOOD, 5); g.box(x, 2.28, -0.08, 0.2, 0.08, 0.09, i % 3 ? STEEL : DARK, { bev: 0.02, bottom: true }); if (i % 2) g.cyl(x, 1.2, -0.08, 0.1, 0.08, 0.1, STEEL, 10); else g.box(x, 1.18, -0.08, 0.16, 0.14, 0.08, i % 4 ? RAW : RED, { bev: 0.03, bottom: true }); } });
  K.put(K.wall('w', 6.6, 0.45), 5.0, 0.7, 0.92, (g) => { g.box(0, 0.84, 0, 5.0, 0.08, 0.7, WOOD, { bottom: true, bev: 0.01 }); for (const x of [-2.4, 0, 2.4]) g.box(x, 0, 0, 0.1, 0.84, 0.6, DARK); g.box(-1.6, 0.92, 0, 0.6, 0.3, 0.3, RED, { bev: 0.02 }); g.cyl(1.5, 0.92, 0, 0.16, 0.16, 0.24, STEEL, 12); });
  // דלתות ומכסים שמחכים לתורם
  for (const [u, c] of [[2.2, '#2f7fd1'], [4.0, '#c8312b'], [5.8, '#f5b700']]) K.put(K.wall('n', u, 0.16), 1.25, 0.3, 1.5, (g) => { const q = m('flat', c, { gloss: 0.8 }); g.box(0, 0.4, 0, 1.15, 0.62, 0.09, q, { bev: 0.03, bottom: true }); g.box(0, 1.02, 0, 0.07, 0.42, 0.06, q); for (const s of [-1, 1]) g.box(s * 0.52, 1.02, 0, 0.07, 0.42, 0.06, q); g.box(0, 1.42, 0, 1.1, 0.06, 0.06, q, { bottom: true }); g.box(-0.4, 0.86, -0.06, 0.18, 0.04, 0.03, STEEL, { bottom: true }); g.box(0, 0, 0, 1.2, 0.4, 0.3, DARK); });
  // פח האימון על כן
  K.put([-21.0, -13.3, -0.6], 0.9, 0.6, 1.2, (g) => { for (const s of [-1, 1]) g.box(s * 0.38, 0, 0, 0.07, 0.8, 0.45, DARK); g.box(0, 0.8, 0, 0.9, 0.05, 0.6, STEEL, { bev: 0.01 }); for (const [x, z] of [[-0.2, 0.05], [0.15, -0.1], [0.28, 0.12]]) g.cyl(x, 0.852, z, 0.07, 0.07, 0.003, RAW, 10); });
  K.prop('hammer', [-20.75, -13.3, 0.4], (g) => { g.rod([0, 0, 0.05], [0, 0, 0.42], 0.016, WOOD, 6); g.box(0, -0.03, 0, 0.2, 0.07, 0.07, STEEL, { bottom: true, bev: 0.01 }); }, { y: 0.9 });
  K.prop('hitSpark', [cx, cz, 0], sparks(14, 0.34), { y: 1 });
  K.tv(K.wall('s', 5.0, 0.04), { w: 2.6, h: 1.4, y: 1.5, id: 'tinTv', fps: 2, draw: (g, w, h, t, R) => { g.fillStyle = '#2a1a17'; g.fillRect(0, 0, w, h); txt(g, 'פחחות · על השולחן', w / 2, h * 0.13, h * 0.12, '#ffb27a'); const c = R && R.mt && R.mt.car; if (!c) return; txt(g, c.name, w / 2, h * 0.34, h * 0.17, '#fff', 'center', 800, w * 0.9); txt(g, 'נזק', w * 0.93, h * 0.58, h * 0.11, '#e6cdb8', 'right'); g.fillStyle = '#4a332c'; g.fillRect(w * 0.08, h * 0.51, w * 0.7, h * 0.14); g.fillStyle = c.show > 0.5 ? '#e74c3c' : c.show > 0.2 ? '#f2b705' : '#2ecc71'; g.fillRect(w * 0.08 + w * 0.7 * (1 - c.show), h * 0.51, w * 0.7 * c.show, h * 0.14); txt(g, c.mine ? `${Math.round(c.show * 100)}% · אצלנו חצי מחיר` : 'רכב של לקוח. שלך? תחנה ליד הכניסה', w / 2, h * 0.83, h * 0.105, '#ffe9d2', 'center', 700, w * 0.92); } });
  K.sign({ text: 'מיישרים פח. מנוע — אצל זאב', x: -24, z: -14.86, y: 3.3, w: 5.4, h: 0.6, yaw: PI, bg: '#860e06', fg: '#ffe9d2' });
}

const VOICES = {
  boss: ['גרשון זה המכבש. אני סתם המנהל. הוא יותר ותיק.', 'השער של הנמל? שלנו. המעקה בטיילת? שלנו. החריקה בדלת שלך? לא שלנו.', 'מתכת שומעת. תדבר אליה בכבוד ותכה בה חזק.'],
  cutter: ['השולחן חותך פלדה כמו חלה. רק אל תגיש אותה לשולחן.', 'גלגל שיניים 16. אם יוצאות 15 — קוראים לזה מבצע.'],
  welder: ['ריתוך טוב לא רואים. ריתוך רע שומעים. כשזה נופל.', 'המסכה? בלעדיה אני רואה כוכבים. ועוד לא ערב.'],
  tin: ['כל שקע הוא סיפור. ברוב הסיפורים יש עמוד שקפץ לכביש.', 'קודם מלטפים את הפח, אחר כך הפטיש. הוא נעלב מהר.', 'אני מיישר את מה שרואים. מה ששומעים — למוסך.'],
  clerk: ['הצעת מחיר? בכתב. הנחה? בעל פה.', 'פעם מישהו ביקש חנוכייה בגובה של בית. שלחנו לו הצעת מחיר. הוא הזמין שתיים.'],
  store: ['צינור דו, צינור רה… אל תצחק, זה כתוב בתעודת המשלוח.', 'חצי שעה חיפשתי צינור של שלושה מטר. עמדתי עליו.'],
};

export default (place) => ({
  id: place.id, style: 'garage',
  storeys: [{ id: 'g', y: 0, h: 4.6, rooms: [
    { id: 'hall', name: 'אולם הייצור', r: [-19, -23, 7, 0], h: 9, floor: m('epoxy', '#77706b'), wall: m('panel', '#dccdb4'), dado: m('concrete', '#a4614b'), dadoH: 2.4, rail: m('metal', '#b3160b'), base: null, ceil: m('metal', '#5f5b58'), lamps: [-16, -9.6, -3, 3.6].flatMap((x) => [-18, -11.5, -5].map((z) => ({ x, z, w: 0.95, d: 0.95, y: 8.1, round: true, power: 1.7, range: 6.5 }))), windows: [{ side: 'n', a: 1.5, b: 9, y0: 6.3, y1: 7.9 }, { side: 'n', a: 21, b: 25, y0: 6.3, y1: 7.9 }, { side: 's', n: 4, w: 3.4, y0: 5.4, y1: 7.4 }] },
    { id: 'weld', name: 'תא הריתוך', r: [7, -23, 14, -11], h: 4.6, light: 0.85, floor: m('concrete', '#827f7c'), wall: m('panel', '#9a8f86'), dado: m('concrete', '#6b4a3f'), dadoH: 1.2, base: null, ceil: m('metal', '#5b5652'), lamps: [{ x: 10.6, z: -13.4, w: 1.9, d: 0.25, y: 3.2, power: 1.6, range: 6 }, { x: 9.2, z: -19.5, w: 0.25, d: 1.9, y: 3.6, power: 1.3, range: 6 }] },
    { id: 'office', name: 'המשרד', r: [7, -11, 14, 0], h: 3.3, style: 'wood', dado: m('veneer', '#7a4a30'), glass: [{ side: 'w', a: 1.0, b: 7.2, y0: 1.0, y1: 2.6 }] },
    { id: 'body', name: 'הפחחות', r: [-29, -15, -19, 0], h: 4.6, floor: m('epoxy', '#9a9590'), wall: m('brick', '#e2d6c2'), dado: m('plaster', '#a4614b'), dadoH: 1.1, base: null, ceil: m('concrete', '#c9c3ba'), lamps: 'strip', lampStep: 3.6, windows: [{ side: 's', n: 2, y0: 2.4, y1: 3.8 }] },
    { id: 'store', name: 'צינורות ולוחות', r: [-29, -23, -19, -15], h: 4.6, floor: m('concrete', '#85817c'), wall: m('panel', '#a9b3ae'), base: m('hazard', '#ffffff'), ceil: m('metal', '#6b6763'), lamps: 'strip', lampStep: 4 },
  ], doors: [
    { at: [0, 0], w: 3.2, h: 3, kind: 'slide' }, { at: [-19, -6], w: 4.6, h: 3.4, kind: 'open' }, { at: [-19, -19], w: 3, h: 3.2, kind: 'open' }, { at: [7, -17], w: 4.1, h: 3.1, kind: 'open' }, { at: [7, -9.2], w: 1.2, sign: 'משרד', color: '#7a4a30' },
  ] }],
  furnish: { hall: (K, R) => furnishHall(K, R, place), weld: furnishWeld, store: furnishStore, office: furnishOffice, body: furnishBody },
  anchors: { metal_press: { room: 'hall', x: -4.4, z: -14.4, yaw: -PI / 4 }, metal_car: { room: 'body', x: CAR.x, z: CAR.z, yaw: 0 } },
  people: [
    { id: 'boss', role: 'worker', v: 2, room: 'hall', name: 'מטרו, בעל הבית', lines: VOICES.boss, roam: [[-3.4, -13.9, -PI / 2], [2.6, -8.6, 0], [-3.6, -8.0, -PI / 2]], wait: [6, 12] },
    { id: 'cutter', role: 'tech', v: 1, room: 'hall', at: [-5.0, -5.6, -PI / 2], name: 'יקי מהחיתוך', lines: VOICES.cutter },
    { id: 'hand', role: 'worker', v: 4, room: 'hall', roam: [[-13.6, -15.9, 0], [-16.2, -10.6, PI / 2], [-13.0, -8.4, PI]], wait: [4, 9], extra: true },
    { id: 'welder', role: 'firegear', v: 1, room: 'weld', at: [ARC.x, -18.6, 0], name: 'ברוך הרתך', lines: VOICES.welder },
    { id: 'tin', role: 'worker', v: 5, room: 'body', at: [CAR.x + 1.75, CAR.z - 1.0, -PI / 2], name: 'נחום הפחח', lines: VOICES.tin },
    { id: 'tin2', role: 'worker', v: 1, room: 'body', at: [-27.7, -6.4, -PI / 2], extra: true },
    { id: 'clerk', role: 'clerk', v: 2, room: 'office', at: { x: 10.6, z: -2.25, yaw: 0, sit: true }, do: 'type', name: 'זלמן מההצעות', lines: VOICES.clerk },
    { id: 'keeper', role: 'worker', v: 3, room: 'store', name: 'מחסנאי הצינורות', lines: VOICES.store, roam: [[-24.5, -18.4, 0], [-21.6, -18.6, PI], [-25.6, -17.0, -PI / 2]], wait: [5, 11] },
  ],
  actions: [
    { id: 'press', room: 'hall', at: [-4.5, -14.3], r: 1.5, text: (R) => (R.mem.plate ? 'להוריד את המכבש' : 'להוריד את המכבש — ולקבל לוחית שם'), sub: (R) => (R.mem.plate ? 'סתם בשביל הבום' : 'פעם אחת, על חשבון הבית'), when: (R) => !R.mt.press.mine, run: (R) => R.mt.pressIt() },
    { id: 'cut', room: 'hall', at: [-5.1, -3.2], r: 1.3, text: 'לכוון את ראש החיתוך', run: (R) => R.mt.cutIt() },
    { id: 'crane', room: 'hall', at: [3.7, -11.4], r: 1.5, text: 'להזיז את הקורה במנוף', run: (R) => { const C = R.mt.crane; C.to = C.to === CRANE.a ? CRANE.b : CRANE.a; C.wait = 0; R.sfx('crane', { volume: 0.4 }); return 'הקורה זזה. כל הראשים למטה!'; } },
    { id: 'gear', room: 'hall', at: [3.5, -5.6], r: 1.2, text: 'לבחון את גלגל השיניים', run: () => 'שלט קטן: "מהשעון של מגדל השעון. הוחלף אחרי 70 שנה. עוד עובד, רק מאחר".' },
    { id: 'weld', room: 'weld', at: [10.6, -14.8], r: 1.3, text: 'לרתך תפר בעצמך', run: (R) => R.mt.weldIt() },
    { id: 'mask', room: 'weld', at: [9.9, -17.9], r: 1.2, text: 'לחבוש מסכה ולהציץ בקשת', run: (R) => { R.shot({ x: 10.2, y: 1.6, z: -18.2, fov: 40 }, { x: ARC.x, y: ARC.y, z: ARC.z }, 4); R.say('welder', 'עכשיו מותר להסתכל. יפה, אה?'); } },
    { id: 'pipes', room: 'store', at: [-22.4, -16.7], r: 1.6, text: 'לנגן בצינורות', run: (R) => R.mt.tune() },
    { id: 'thunder', room: 'store', at: [-20.7, -20.7], r: 1.3, text: 'לנער את לוח הפח', run: (R) => { R.mt.shake = 1.6; R.sfx('thunder', { volume: 0.45 }); R.say('keeper', 'שוב סופה? חשבתי שאנחנו בפנים!'); } },
    { id: 'quote', room: 'office', at: [10.6, -4.6], r: 1.4, text: 'לבקש הצעת מחיר לפחחות', run: (R) => { const q = tinQuote(R); R.say('clerk', q.ok ? `${q.name}: במוסך ${q.full} שקל, אצלנו ${q.price}. נשאר ${Math.round(q.left * 100)}% למוסך.` : q.why, 6); } },
    { id: 'plans', room: 'office', at: [11.2, -9.4], r: 1.2, text: 'לראות את השרטוט', run: (R) => { sheet(R, { w: 1000, h: 640, draw: blueprint }); } },
    { id: 'myplate', room: 'office', at: [10.4, -1.0], r: 1.0, when: (R) => !!R.mem.plate, text: 'להסתכל על הלוחית שלך', run: (R) => { sheet(R, { w: 900, h: 340, draw: (g, w, h) => plateArt(g, w, h, R.mem.plate) }); } },
    { id: 'tin', room: 'body', at: [CAR.x + 2.0, CAR.z + 1.4], r: 1.9, text: (R) => { const q = tinQuote(R); return q.ok ? `ליישר את הפח של ${q.name} — ₪${q.price}` : 'פחחות: ליישר את הרכב שלך'; }, sub: (R) => { const q = tinQuote(R); return q.ok ? `חצי מחיר מהמוסך (₪${q.full})` : ''; }, when: (R) => !R.mt.job, run: (R) => R.mt.tin() },
    { id: 'practice', room: 'body', at: [-21.4, -12.3], r: 1.3, text: 'להכות בפטיש על פח האימון', run: (R) => { R.mt.hit = 0.5; R.sfx('clank', { volume: 0.5 }); R.mem.hits = (R.mem.hits || 0) + 1; return R.mem.hits % 5 === 0 ? 'חמש מכות, חמישה שקעים חדשים. נחום: "יש לך כישרון. הפוך"' : undefined; } },
  ],
  async start(R) {
    const P = R.props, call = R.call, hide = (id, h) => { const o = P[id]; if (o) { o.hidden = h; if (h) o.visible = false; } };
    const M = (R.mt = { press: { t: 0, y: PRESS.up, ph: 'idle', wait: 2, mine: null }, cut: { k: 0, on: true, fast: 0 }, crane: { x: -6, to: CRANE.b, wait: 0 }, shake: 0, hit: 0, note: 0, job: null, car: null, weld: 0, hide });
    hide('stamped', true); hide('seam', !R.mem.seam); hide('mySpark', true); hide('hitSpark', true);
    M.pressIt = () => {
      if (R.mem.plate) { M.press.wait = 0; M.press.mine = 'fun'; return; }
      R.menu('מה לכתוב על הלוחית?', PLATES.map((s) => ({ label: s, item: { verb: 'להטביע', art: { kind: 'plate2', t: s } }, run: () => { M.press.mine = s; M.press.wait = 0; M.press.ph = 'idle'; M.press.y = PRESS.up; hide('stamped', true); hide('blank', false); R.shot({ x: PRESS.x + 2.6, y: 2.9, z: PRESS.z + 5.4, fov: 46 }, { x: PRESS.x, y: 2.0, z: PRESS.z }, 4.6); } })));
    };
    M.cutIt = () => { M.cut.fast = 4; R.sfx('whoosh', { volume: 0.4 }); R.shot({ x: CUT.x + 2.6, y: 2.5, z: CUT.z + 3.2, fov: 46 }, { x: CUT.x + 1.1, y: 0.95, z: CUT.z }, 4); R.say('cutter', 'לאט, לאט… יופי! אפשר לאכול ארוחת בוקר על התפר הזה.'); };
    M.weldIt = () => { hide('mySpark', false); R.work(3, 'מרתך… יד יציבה', () => { hide('mySpark', true); hide('seam', false); R.mem.seam = (R.mem.seam || 0) + 1; R.sfx('ding'); R.say('welder', R.mem.seam === 1 ? 'תפר ראשון! עקום כמו רחוב בעיר העתיקה, אבל מחזיק.' : `תפר מספר ${R.mem.seam}. עוד מעט אתה מחליף אותי.`); }, { sfx: 'whoosh' }); };
    const TUNE = [0, 0, 4, 4, 5, 5, 4]; M.tune = () => { const i = TUNE[M.note % TUNE.length]; M.note++; M.ring = { t: 0.9 }; R.sfx('ding', { volume: 0.7, rate: [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888][i] }); if (M.note % 7 === 0) R.say('keeper', 'את השיר הזה אני מכיר! מאתמול. ומשלשום.'); };
    // ---------- הרכב בתא ----------
    M.place = () => {
      const q = tinQuote(R); if (M.mesh) { R.remove(M.mesh); M.mesh.geometry.dispose(); M.mesh = null; }
      const mk = (type, color) => { const g = new RoomGeo(9000); g.room('*'); expoCar(type, color).emit(g, m('flat', '#ffffff')); return new THREE.Mesh(g.build().geo, P.ram.material); };
      let me = null, mine = !!q.fits; if (mine) { try { me = mk(q.type, q.color || '#8a9096'); } catch { mine = false; } } if (!me) me = mk('polo', '#d9c08a');
      me.name = 'metal-car'; me.frustumCulled = false; M.dents = dentCar(me.geometry, mine ? q.damage : 0.55, mine ? String(q.vid).length + 3 : 5); M.mesh = R.add(me, { x: CAR.x, y: CAR.y, z: CAR.z, yaw: CAR.yaw, storey: 0 });
      M.car = { mine, name: mine ? q.name : 'הפולו של מר כהן', show: mine ? q.damage : 0.55 }; R.redraw('tinTv');
    };
    M.place();
    M.tin = () => {
      const q = tinQuote(R); if (!q.ok) { R.say('tin', q.why, 5); return; }
      R.menu(`${q.name}: ליישר את הפח ב-₪${q.price}? במוסך תיקון מלא עולה ₪${q.full}. הנזק ירד מ-${Math.round(q.damage * 100)}% ל-${Math.round(q.left * 100)}%`, [{ label: `ליישר — ₪${q.price}`, run: () => {
        const now = tinQuote(R); if (!now.ok || now.vid !== q.vid || !R.pay(now.price, 'tin')) return;
        // קודם הרכב מתוקן באמת, ואחר כך ההצגה: גם אם משימה קוטעת את הסצנה, מה ששולם נשאר
        call('vehicles', 'repair', now.vid); call('vehicles', 'setDamage', now.vid, now.left); R.mem.tin = { vid: now.vid, type: now.type, left: now.left }; R.mem.tins = (R.mem.tins || 0) + 1; R.emit('metal:tin', { vid: now.vid, price: now.price, left: now.left });
        M.job = { t: 0, n: 0, from: now.damage, to: now.left }; const T = R.people.get('tin'); if (T) T.anim.point(true);
        R.shot({ x: CAR.x + 3.9, y: 2.3, z: CAR.z + 4.2, fov: 50 }, { x: CAR.x, y: 0.95, z: CAR.z }, 6.2, () => { M.job = null; hide('hitSpark', true); if (T) T.anim.point(false); M.dents.set(0); R.sfx('level', { volume: 0.5 }); R.say('tin', `ישר כמו סרגל. נשאר ${Math.round(now.left * 100)}%, וזה כבר של זאב במוסך.`, 6); });
      } }]);
    };
  },
  step(R, dt) {
    const M = R.mt, P = R.props, t = R.t(); if (!M || !P.ram) return; sheetStep(R, false);
    // ---- המכבש: יורד מהר, לוחץ, עולה לאט ----
    const p = M.press; p.t += dt;
    if (p.ph === 'idle') { if ((p.wait -= dt) <= 0) { p.ph = 'down'; p.t = 0; M.hide('stamped', true); M.hide('blank', false); } }
    else if (p.ph === 'down') { const k = Math.min(1, p.t / 0.9); p.y = PRESS.up + (PRESS.down - PRESS.up) * k * k; if (k >= 1) { p.ph = 'hold'; p.t = 0; if (R.room() === 'hall' || p.mine) R.sfx('clank', { volume: p.mine ? 0.7 : 0.22 }); M.hide('blank', true); M.hide('stamped', false); } }
    else if (p.ph === 'hold') { if (p.t > 0.7) { p.ph = 'up'; p.t = 0; } }
    else if (p.ph === 'up') { const k = Math.min(1, p.t / 2.2); p.y = PRESS.down + (PRESS.up - PRESS.down) * k * k * (3 - 2 * k); if (k >= 1) { p.ph = 'idle'; p.wait = 3.2; if (p.mine) { const s = p.mine; p.mine = null; if (s !== 'fun' && !R.mem.plate) { R.mem.plate = s; R.redraw('plate'); R.sfx('ding'); sheet(R, { w: 900, h: 340, draw: (g, w, h) => plateArt(g, w, h, s), done: () => R.toast('הלוחית שלך תלויה במשרד, על הקיר ליד הכניסה', 'check', 5200) }); } } } }
    P.ram.position.y = p.y;
    // ---- שולחן החיתוך: מסלול של גלגל שיניים ----
    const c = M.cut; if (c.fast > 0) c.fast -= dt; c.k = (c.k + dt * (c.fast > 0 ? 0.16 : 0.045)) % 1; const a = c.k * 2 * PI, q = (Math.floor(c.k * 32) % 2 ? 0.8 : 1) * 0.72, x = CUT.x + 1.35 + Math.cos(a) * q, z = CUT.z + Math.sin(a) * q;
    P.cutBridge.position.x = x + 0.24; P.cutHead.position.set(x + 0.24, 0, z); P.cutSpark.position.set(x, 0.96, z); P.cutSpark.rotation.y = t * 23; P.cutSpark.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 31)));
    // ---- המנוף ----
    const C = M.crane; if (C.wait > 0) { C.wait -= dt; if (C.wait <= 0) C.to = C.to === CRANE.a ? CRANE.b : CRANE.a; } else { const d = C.to - C.x, v = Math.min(1.1, Math.abs(d) * 0.6 + 0.12); if (Math.abs(d) < 0.03) C.wait = 7; else C.x += Math.sign(d) * Math.min(Math.abs(d), v * dt); }
    P.bridge.position.x = C.x; P.load.position.set(C.x, CRANE.y, CRANE.z); P.load.rotation.z = Math.sin(t * 1.3) * 0.012; P.load.rotation.y = Math.sin(t * 0.7) * 0.03;
    // ---- ריתוך: מהבהב, עם הפסקות ----
    const on = Math.sin(t * 0.55) > -0.55, f = on ? 0.5 + 0.9 * Math.abs(Math.sin(t * 47) * Math.sin(t * 29)) : 0.001; P.arc.scale.setScalar(f); P.arc.rotation.z = t * 9; P.arcSpark.scale.setScalar(on ? 0.6 + f * 0.5 : 0.001); P.arcSpark.rotation.y = t * 19;
    if (P.mySpark.visible) { P.mySpark.rotation.y = t * 21; P.mySpark.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(t * 37))); }
    // ---- צינורות, פח ופטיש ----
    if (M.ring) { M.ring.t -= dt; P.pipes.rotation.x = Math.sin(t * 26) * 0.05 * Math.max(0, M.ring.t); if (M.ring.t <= 0) { P.pipes.rotation.x = 0; M.ring = null; } }
    if (M.shake > 0) { M.shake -= dt; P.thunder.rotation.x = Math.sin(t * 34) * 0.12 * Math.max(0, M.shake); }
    if (M.hit > 0) { M.hit -= dt; P.hammer.rotation.x = -Math.max(0, M.hit) * 1.4; }
    // ---- הפחחות: מכה, ניצוץ, והשקעים יוצאים ----
    const J = M.job; if (J) { J.t += dt; const k = Math.min(1, J.t / 5.4), n = Math.floor(J.t / 0.42); M.dents.set(1 - k); M.car.show = J.from + (J.to - J.from) * k; if (n > J.n && k < 1) { J.n = n; const s = M.dents.at(n); P.hitSpark.position.set(CAR.x + s[0], CAR.y + s[1], CAR.z + s[2]); R.sfx('clank', { volume: 0.4, rate: 0.9 + (n % 3) * 0.12 }); } const e = (J.t % 0.42) / 0.42; M.hide('hitSpark', e > 0.5); if (e <= 0.5) P.hitSpark.visible = true; P.hitSpark.scale.setScalar(0.5 + e * 1.6); P.hitSpark.rotation.y = J.n; }
  },
  stop(R) { if (R._sheet) R._sheet.close(true); if (R.mt && R.mt.mesh) R.mt.mesh.geometry.dispose(); },
});

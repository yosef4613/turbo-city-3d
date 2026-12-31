// לובי מלון: שיש, עמודים עם כותרות זהב, נברשת טבעות, קבלה ארוכה עם תאי מפתחות, מעליות מוזהבות, שטיח גדול ועגלת מזוודות.
import { S, shade } from '../kit.js';
import { text, menuBoard } from '../labels.js';
import { disc } from './garage.js';
import { Q } from './shapes_r1.js';
import { hand } from './taxi.js';   // וגם רושם את שורת 'keys' באטלס
import { tray, glass } from './shapes_stock.js';
import { plate } from './shapes_sit.js';

// הצבעים לפי המותג (o.brand): אותו לובי, אבל כל מלון נראה אחר. sea — צדפים, ציור ים ואקווריום (rooms/seahotel.js)
const THEMES = {
  hotel: { gold: '#d0a044', gold2: '#a87a2a', navy: '#1d2c52', ivory: '#efe4cf', wood: '#6b3f22', wood2: '#8f5a34', dark: '#4a2a18', slot: '#a56a3c', rug: '#7e1f2c', trim: '#c9a24e', base: '#8a5a3c', edge: '#6e4a34', chair: '#a8322c', sofa: '#1f5a50', mat: '#2a4a44', panel: ['#25602f', '#1f4f3a'], lift: '#5a3526' },
  hotel2: { gold: '#c98f5a', gold2: '#8f5f36', navy: '#26242e', ivory: '#ece6da', wood: '#3a3540', wood2: '#4c4656', dark: '#24212b', slot: '#7a7088', rug: '#2f6b66', trim: '#d9b48a', base: '#4c4656', edge: '#4a4552', chair: '#d08a2e', sofa: '#4a3560', mat: '#3a3648', panel: ['#2f6b66', '#285a57'], lift: '#33303c' },
  seahotel: { gold: '#d9c79a', gold2: '#a9976a', navy: '#1f6a8c', ivory: '#f4f6f2', wood: '#4f8fa3', wood2: '#a9d0d8', dark: '#2f6f86', slot: '#e8efee', rug: '#8cc8d4', trim: '#f2ead2', base: '#6fb0be', edge: '#7fb4c0', chair: '#ef8f6a', sofa: '#3f8fa8', mat: '#e3d3a6', panel: ['#f4f6f2', '#e6f0f0'], lift: '#3f7f95', sea: true },
  gan: { gold: '#c9b06a', gold2: '#8f7a3c', navy: '#1f4a34', ivory: '#eef2e0', wood: '#8a6a42', wood2: '#a98a5c', dark: '#3a4a2a', slot: '#b99a6a', rug: '#4f8a4a', trim: '#d8cf9a', base: '#7a8a5a', edge: '#5f7040', chair: '#d9823a', sofa: '#3f7a4a', mat: '#3a5a34', panel: ['#3f7a3a', '#2f5f34'], lift: '#4f6a3a' },
  maayan: { gold: '#b9c4cc', gold2: '#7f8e98', navy: '#1a4a6a', ivory: '#eef4f7', wood: '#4a5f70', wood2: '#6f8798', dark: '#24394a', slot: '#a9bcc8', rug: '#2f8fa8', trim: '#d5e2e8', base: '#5f7a8c', edge: '#4a6476', chair: '#2f6fa8', sofa: '#1f7f8a', mat: '#24506a', panel: ['#2f7f94', '#24687c'], lift: '#3a5568' },
};
let GOLD, GOLD2, NAVY, IVORY, WD, T = null;
/** צדף מניפה על הקיר: פונה ל-‎-z (24 משולשים) */
function shell(K, x, y, r, c) { const n = 6, P = (i, q, z) => { const a = Math.PI * (0.08 + 0.84 * i / n); return [x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, z]; }; for (let i = 0; i < n; i++) { Q(K, [x, y - r * 0.1, -0.05], P(i, 1, -0.05), P(i + 0.5, 1.06, -0.1), [x, y - r * 0.1, -0.06], [0, 0, -1], shade(c, 0.9), S.gloss); Q(K, [x, y - r * 0.1, -0.05], P(i + 0.5, 1.06, -0.1), P(i + 1, 1, -0.05), [x, y - r * 0.1, -0.06], [0, 0, -1], c, S.gloss); } K.box(x - r * 0.2, y - r * 0.2, -0.07, x + r * 0.2, y - r * 0.02, 0, shade(c, 0.86), S.gloss); }
/** ציור הים הגדול: שמש שוקעת, גלים, מפרשיות ושחפים */
function seaPainting(g, w, h) {
  const q = g.createLinearGradient(0, 0, 0, h * 0.56); q.addColorStop(0, '#5fb0dc'); q.addColorStop(0.7, '#cfe8ee'); q.addColorStop(1, '#ffe3b0'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(w * 0.68, h * 0.5, 34, 0, 7); g.fill();
  const C = ['#2f8fb4', '#2580a6', '#2f9fb5', '#4fb8c2', '#8fd6d2', '#efe0b4']; C.forEach((c, i) => { const y = h * (0.55 + i * 0.082); g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x / (26 + i * 7) + i * 2) * (2 + i * 1.6)); g.lineTo(w, h); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1 + i * 0.6; g.stroke(); });
  for (const [x, y, s, c] of [[w * 0.26, h * 0.63, 1.5, '#e2492f'], [w * 0.5, h * 0.57, 0.7, '#1f4f7c'], [w * 0.87, h * 0.61, 1.0, '#e8a52e']]) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 62 * s); g.lineTo(x + 34 * s, y - 8 * s); g.lineTo(x, y - 8 * s); g.fill(); g.fillStyle = '#e4eef0'; g.beginPath(); g.moveTo(x - 4 * s, y - 52 * s); g.lineTo(x - 28 * s, y - 8 * s); g.lineTo(x - 4 * s, y - 8 * s); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x - 34 * s, y - 4 * s); g.lineTo(x + 38 * s, y - 4 * s); g.lineTo(x + 24 * s, y + 10 * s); g.lineTo(x - 24 * s, y + 10 * s); g.fill(); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 3; for (const [x, y] of [[w * 0.42, 40], [w * 0.5, 62], [w * 0.14, 56]]) { g.beginPath(); g.arc(x - 9, y, 9, -2.6, -0.3); g.stroke(); g.beginPath(); g.arc(x + 9, y, 9, -2.8, -0.5); g.stroke(); }
}

function column(K, x, z) {
  const { geo } = K, H = K.H, seg = T.sea ? 12 : 14;
  geo.box(x - 0.42, 0, z - 0.42, x + 0.42, 0.34, z + 0.42, T.base, S.marble); geo.cyl(x, 0.34, z, 0.37, 0.10, GOLD, S.metal, { r2: 0.31, seg, caps: '' });
  geo.cyl(x, 0.44, z, 0.30, H - 1.12, '#e9dcc3', S.marble, { r2: 0.27, seg, caps: '', aoB: 0.75 }); geo.cyl(x, H - 0.68, z, 0.29, 0.08, GOLD, S.metal, { seg, caps: 'b' });
  geo.cyl(x, H - 0.60, z, 0.28, 0.28, GOLD, S.metal, { r2: 0.46, seg, caps: '' }); geo.box(x - 0.48, H - 0.32, z - 0.48, x + 0.48, H - 0.14, z + 0.48, IVORY, S.marble);
  K.solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 2);
}
function chandelier(K, x, z, y) {
  const { geo } = K; geo.cyl(x, K.H - 0.16, z, 0.34, 0.16, GOLD, S.metal, { r2: 0.42, seg: 12, caps: 'b' }); geo.rod([x, y + 0.2, z], [x, K.H, z], 0.03, GOLD, S.metal, { seg: 5 }); geo.ball(x, y + 0.05, z, 0.16, GOLD, S.metal, { seg: 8 }); 
  for (const [R, dy, n, r] of [[1.15, 0, 10, 0.12], [0.68, 0.42, 6, 0.11]]) {
    geo.torus(x, y + dy, z, R, 0.04, GOLD, S.metal, { seg: 20, tube: 4 });
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; geo.cyl(px, y + dy + 0.03, pz, 0.05, 0.10, GOLD, S.metal, { seg: 5, caps: '' }); geo.ball(px, y + dy + 0.21, pz, r, '#ffe9bd', S.lamp, { seg: 7, rings: 5 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; geo.rod([x + Math.cos(a) * R, y + dy, z + Math.sin(a) * R], [x, y + dy + 0.5, z], 0.014, GOLD, S.metal, { seg: 3 }); }
  }
  K.light(x, z, 3.6, 1.05, [1, 0.83, 0.56], 1.8, 1.8);
}
function luggageCart(K) {
  const { geo } = K, w = 0.56, d = 0.34; geo.box(-w, 0.20, -d, w, 0.27, d, GOLD, S.metal); geo.box(-w + 0.04, 0.27, -d + 0.04, w - 0.04, 0.29, d - 0.04, '#7a1f2b', S.carpet);
  for (const x of [-w + 0.08, w - 0.08]) { for (const z of [-d + 0.08, d - 0.08]) { geo.cyl(x, 0, z, 0.08, 0.2, '#1c1a18', S.plain, { seg: 6 }); } for (const s of [-1, 1]) geo.rod([x, 0.27, s * (d - 0.04)], [x, 1.55, s * (d - 0.04)], 0.024, GOLD, S.metal, { seg: 6 }); }
  for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, q = [Math.cos(a) * (w - 0.08), 1.55 + Math.sin(a) * 0.34, s * (d - 0.04)]; if (p) geo.rod(p, q, 0.024, GOLD, S.metal, { seg: 5 }); p = q; } } geo.rod([0, 1.88, -d], [0, 1.88, d], 0.022, GOLD, S.metal, { seg: 5 });
  const bag = (x, y, bw, bh, bd, c) => { geo.box(x - bw / 2, y, -bd / 2, x + bw / 2, y + bh, bd / 2, c, S.fabric); for (const t of [0.28, 0.72]) geo.box(x - bw / 2 + bw * t - 0.02, y - 0.002, -bd / 2 - 0.008, x - bw / 2 + bw * t + 0.02, y + bh + 0.006, bd / 2 + 0.008, '#e0c08a', S.plain); geo.box(x - 0.07, y + bh, -0.02, x + 0.07, y + bh + 0.05, 0.02, '#2a1c12', S.plain); };
  bag(-0.12, 0.29, 0.72, 0.42, 0.42, '#7a4522'); bag(0.06, 0.72, 0.62, 0.34, 0.38, '#26426b'); bag(-0.05, 1.07, 0.44, 0.26, 0.3, '#8a2430'); K.solid(-w, -d, w, d, 1.4);
}
function armchair(K, c) { const { geo } = K; geo.box(-0.42, 0.12, -0.38, 0.42, 0.42, 0.36, c, S.fabric); geo.box(-0.30, 0.42, -0.36, 0.30, 0.50, 0.18, shade(c, 1.2), S.fabric); geo.box(-0.42, 0.42, 0.18, 0.42, 1.02, 0.40, c, S.fabric); for (const s of [-1, 1]) geo.box(s * 0.42 - 0.09, 0.12, -0.40, s * 0.42 + 0.09, 0.66, 0.38, shade(c, 0.85), S.fabric); for (const s of [-1, 1]) geo.box(s * 0.40 - 0.03, 0, -0.34, s * 0.40 + 0.03, 0.12, -0.28, GOLD, S.metal); K.solid(-0.5, -0.4, 0.5, 0.4, 0.8); }

export default {
  id: 'hotel', W: 13, D: 12, H: 4.6,
  floor: ['#e2d3ba', S.stone, 12], wall: '#ecdcbf', back: '#ecdcbf', wains: { h: 1.15, c: '#7b4a2b', k: S.wood }, ceil: '#f3ead8', trim: '#4a2a18', frame: '#8a6424',
  build(K, o) {
    T = THEMES[o.brand] || THEMES.hotel; ({ gold: GOLD, gold2: GOLD2, navy: NAVY, ivory: IVORY, wood: WD } = T);
    const { geo } = K, W = K.W, D = K.D, H = K.H;
    // רצפה: מסגרת שיש כהה, ושטיח גדול עם שוליים ומדליון
    const bd = T.edge; for (const [a, b, c, d] of [[-W / 2 + 0.45, 0.5, W / 2 - 0.45, 0.85], [-W / 2 + 0.45, D - 0.8, W / 2 - 0.45, D - 0.45], [-W / 2 + 0.45, 0.85, -W / 2 + 0.8, D - 0.8], [W / 2 - 0.8, 0.85, W / 2 - 0.45, D - 0.8]]) K.floor(a, b, c, d, bd, S.stone, 60, H, 0.008);
    K.floor(-2.35, 1.9, 2.35, 8.1, T.trim, S.carpet, 0, H, 0.012); K.floor(-2.2, 2.05, 2.2, 7.95, NAVY, S.carpet, 0, H, 0.016); K.floor(-1.86, 2.4, 1.86, 7.6, T.trim, S.carpet, 0, H, 0.02); K.floor(-1.78, 2.48, 1.78, 7.52, T.rug, S.carpet, 0, H, 0.024);
    disc(K, 0, 0.028, 5.0, '+y', 1.45, T.trim, S.carpet, { seg: 24 }); disc(K, 0, 0.032, 5.0, '+y', 1.34, NAVY, S.carpet, { seg: 24 }); { // עיטור עגול: טבעות ורוזטה של עיגולים (r9-inside)
      const dot = (x, z, r, c, y) => disc(K, x, y, 5 + z, '+y', r, c, S.carpet, { seg: 20 }), ringOf = (n, R, r, c, y, o = 0) => { for (let i = 0; i < n; i++) { const a = (i + o) / n * Math.PI * 2; dot(Math.sin(a) * R, Math.cos(a) * R, r, c, y); } };
      ringOf(16, 1.17, 0.085, T.trim, 0.035); dot(0, 0, 0.98, T.trim, 0.035); dot(0, 0, 0.93, T.rug, 0.038); ringOf(12, 0.68, 0.19, T.trim, 0.041); ringOf(12, 0.68, 0.13, NAVY, 0.044); dot(0, 0, 0.5, T.trim, 0.047); dot(0, 0, 0.45, NAVY, 0.05); ringOf(8, 0.29, 0.1, '#e6cf96', 0.053); dot(0, 0, 0.15, T.trim, 0.053);
    }
    // כרכוב זהב, ותקרה עם שקעים
    for (const [a, b, c, d] of [[-W / 2, 0, -W / 2 + 0.16, D], [W / 2 - 0.16, 0, W / 2, D], [-W / 2, D - 0.16, W / 2, D]]) { geo.box(a, H - 0.42, b, c, H - 0.18, d, IVORY, S.plaster); geo.box(a, H - 0.48, b, c, H - 0.42, d, GOLD, S.metal); }
    for (const z of [3.2, 7.5]) geo.box(-W / 2, H - 0.16, z - 0.26, W / 2, H, z + 0.26, '#e4d4b5', S.plaster); for (const x of [-3.8, 3.8]) geo.box(x - 0.26, H - 0.155, 0, x + 0.26, H, D, '#e4d4b5', S.plaster);
    for (const s of [-1, 1]) { column(K, s * 3.45, 3.2); column(K, s * 4.15, 7.5); }
    chandelier(K, 0, 5.0, 3.42);

    // ---- הקבלה: קיר עץ, תאי מפתחות, שעון, דלפק שיש ארוך ----
    K.back(0, () => {
      geo.box(-3.0, 0, -0.10, 3.0, H - 0.5, 0, WD, S.wood); for (const x of [-3.0, 3.0]) geo.box(x - 0.14, 0, -0.18, x + 0.14, H - 0.5, 0, T.dark, S.wood); geo.box(-3.14, H - 0.62, -0.22, 3.14, H - 0.48, 0, GOLD, S.metal);
      // תאים: 4 שורות × 10
      const x0 = -2.3, x1 = 2.3, y0 = 1.30, rh = 0.35, n = 4, m = 11; geo.box(x0 - 0.08, y0 - 0.08, -0.42, x1 + 0.08, y0, -0.1, T.wood2, S.wood); geo.box(x0, y0, -0.12, x1, y0 + n * rh, -0.1, '#2a1a10', S.plain, { skip: 'k' });
      for (let i = 0; i <= n; i++) if (i) geo.box(x0 - 0.08, y0 + i * rh - 0.025, -0.42, x1 + 0.08, y0 + i * rh + 0.015, -0.1, T.slot, S.wood); for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m; geo.box(x - 0.018, y0, -0.41, x + 0.018, y0 + n * rh, -0.11, T.slot, S.wood, { skip: 'tbk' }); }
      for (let i = 0; i < n; i++) K.row('keys', x0 + 0.03, x1 - 0.03, y0 + i * rh + 0.01, -0.30, { sc: 0.86, deep: 0, jit: 0, u: (i * 0.21) % 0.6 }); K.led(x0, y0 + n * rh + 0.03, -0.3, x1, '#ffd58a', 1);
      const w = 4.0, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.07, 2.98, -0.16, w / 2 + 0.07, 3.12 + h, -0.08, GOLD2, S.metal); K.sign(o.logo, 0, 3.05, -0.165, w, h, 0.7); K.light(0, -0.8, 1.8, 0.85, [1, 0.8, 0.5], 4.4, 0);
    });
    K.at(0, D - 2.35, 0, () => {
      K.counter(5.4, { c: WD, top: '#f1e8d6', d: 0.8, h: 1.08, till: 1.5, wx: -0.4, r: 3.2, led: '#ffcf80' });
      for (let i = 0; i < 5; i++) { const x = -2.12 + i * 1.06; geo.box(x - 0.44, 0.20, -0.425, x + 0.44, 0.90, -0.40, T.wood2, S.wood, { skip: 'k' }); geo.box(x - 0.36, 0.28, -0.44, x + 0.36, 0.82, -0.42, T.panel[i % 2], S.marble, { skip: 'k' }); } geo.box(-2.74, 0.08, -0.45, 2.74, 0.16, -0.40, GOLD, S.metal);
      geo.cyl(-1.1, 1.13, -0.18, 0.10, 0.02, GOLD, S.metal, { seg: 10 }); geo.ball(-1.1, 1.15, -0.18, 0.085, GOLD, S.metal, { seg: 8, half: 1, rings: 3 }); geo.box(-0.25, 1.13, -0.28, 0.35, 1.16, 0.12, '#f7f2e4', S.plain); // פעמון וספר אורחים
      for (const x of [-2.35, 2.35]) { geo.cyl(x, 1.13, 0, 0.07, 0.34, GOLD, S.metal, { r2: 0.03, seg: 8 }); geo.cyl(x, 1.45, 0, 0.20, 0.24, '#ffe2a8', S.glow, { r2: 0.12, seg: 10, caps: '', e: 110 }); K.light(x, -0.2, 0.9, 0.5, [1, 0.8, 0.5]); }
      K.at(1.0, 0, 0, () => K.leafCard('leaf', 0, 1.2, 0, 0.55, 0.5, 0.2)); geo.cyl(1.0, 1.13, 0, 0.07, 0.18, '#f7f2e4', S.gloss, { r2: 0.10, seg: 8 });
      // ארוחת בוקר על מגש, ועיתוני הבוקר
      tray(K, -1.72, 1.13, -0.1, 0.52, 0.32, '#dfe4e8'); plate(K, -1.83, 1.15, -0.1, '#e0a94e', 0.12); geo.ball(-1.83, 1.18, -0.1, 0.055, '#b8682a', S.gloss, { seg: 5, rings: 2, half: true, sx: 1.4 }); glass(K, -1.62, 1.15, -0.02, '#f0962a'); geo.cyl(-1.57, 1.15, -0.16, 0.034, 0.06, '#ffffff', S.gloss, { seg: 7, r2: 0.045, top: '#3b2015' }); for (const [x, u] of [[-0.68, 0], [-0.62, 5], [1.92, 0], [1.98, 5]]) K.card('press', x, 1.13, u ? -0.12 : -0.18, 0.25, 0.33, { u0: (2 + u * 56.8) / 512, u1: (55 + u * 56.8) / 512, ao: 1 });
    });
    // מחירון ליד הקבלה: לילה בחדר (index.js · ACTS.night), ארוחת בוקר ועיתון
    K.label('hotel_rates', 320, 236, (g, w, h) => menuBoard(g, w, h, [['חדר ללילה', 120], ...o.items], { title: 'מחירון', bg: '#1d2430', frame: '#c9a24e', ac: '#f2d58a' }));
    K.left(9.1, () => { geo.box(-0.82, 1.42, -0.06, 0.82, 2.66, 0, GOLD, S.metal, { skip: 'k' }); K.sign('hotel_rates', 0, 1.47, -0.07, 1.54, 1.136, 0.55); K.light(0, -0.8, 1.2, 0.6, [1, 0.86, 0.62]); });
    // ---- שתי מעליות (מאחור משמאל) ----
    K.label('hotel_lift', 254, 120, (g, w, h) => { g.fillStyle = '#17120c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc04a'; g.beginPath(); g.moveTo(54, 26); g.lineTo(88, 90); g.lineTo(20, 90); g.fill(); text(g, '3', w - 74, h / 2 + 4, 100, 110, '#ffc04a', 'center', 900); });
    K.back(4.75, () => {
      geo.box(-1.55, 0, -0.10, 1.55, 3.2, 0, T.lift, S.marble); geo.box(-1.6, 3.2, -0.16, 1.6, 3.32, 0, GOLD, S.metal);
      for (const c of [-0.74, 0.74]) {
        geo.box(c - 0.62, 0, -0.16, c + 0.62, 2.48, -0.08, GOLD2, S.metal); geo.box(c - 0.52, 0.02, -0.168, c + 0.52, 2.38, -0.155, '#1c140c', S.plain, { skip: 'k' });
        for (const s of [-1, 1]) { geo.box(c + s * 0.262 - 0.252, 0.03, -0.185, c + s * 0.262 + 0.252, 2.37, -0.165, '#dcb055', S.metal, { skip: 'k', aoB: 0.8 }); for (const y of [0.32, 1.36]) geo.box(c + s * 0.262 - 0.16, y, -0.19, c + s * 0.262 + 0.16, y + 0.82, -0.184, '#b88a38', S.metal, { skip: 'k' }); }
        K.sign('hotel_lift', c, 2.56, -0.17, 0.72, 0.34, 0.95);
      }
      geo.box(-0.05, 1.05, -0.13, 0.05, 1.35, -0.09, GOLD, S.metal); geo.box(-0.025, 1.22, -0.14, 0.025, 1.27, -0.13, '#ffb040', S.glow, { e: 150 }); K.light(0, -0.9, 1.3, 0.8, [1, 0.84, 0.58], 2, 0);
    });
    // ---- פינת הכבוד מאחור מימין: אח ותמונה ----
    if (T.sea) K.back(-4.75, () => {
      geo.box(-1.35, 0, -0.62, 1.35, 0.72, 0, T.wood, S.wood); geo.box(-1.42, 0.72, -0.68, 1.42, 0.8, 0, IVORY, S.wood); geo.box(-1.3, 0.8, -0.1, 1.3, 1.62, -0.04, '#2f9fbe', S.glow, { e: 26 }); geo.box(-1.3, 0.8, -0.58, 1.3, 0.9, -0.1, '#ecd9a6', S.plain); geo.box(-1.38, 1.62, -0.64, 1.38, 1.72, 0, IVORY, S.wood); for (const s of [-1, 1]) for (const z of [-0.6, -0.08]) geo.box(s * 1.32 - 0.03, 0.8, z - 0.03, s * 1.32 + 0.03, 1.62, z + 0.03, IVORY, S.gloss, { skip: 'tb' }); K.glass.box(-1.3, 0.8, -0.604, 1.3, 1.62, -0.596, '#ffffff'); K.led(-1.25, 1.585, -0.5, 1.25, '#dff6ff', 1);
      for (const [x, y, z, r, c] of [[-0.85, 1.2, -0.4, 0.1, '#f0762a'], [-0.3, 1.42, -0.3, 0.075, '#f2c62e'], [0.25, 1.12, -0.42, 0.11, '#f0762a'], [0.75, 1.36, -0.32, 0.085, '#f1f3ef'], [0.95, 1.08, -0.45, 0.07, '#f2c62e'], [-0.55, 1.02, -0.28, 0.07, '#e0567a']]) { geo.ball(x, y, z, r, c, S.gloss, { seg: 6, rings: 3, sy: 0.62, sz: 0.4 }); Q(K, [x + r * 0.8, y, z], [x + r * 1.7, y + r * 0.55, z], [x + r * 1.7, y - r * 0.55, z], [x + r * 0.8, y, z], [0, 0, -1], c, S.gloss); geo.ball(x - r * 0.6, y + r * 0.14, z - r * 0.3, r * 0.15, '#14161a', S.plain, { seg: 4, rings: 2 }); }
      for (const [x, h, c] of [[-1.1, 0.5, '#3f9a5a'], [-0.98, 0.36, '#59b56a'], [0.5, 0.42, '#3f9a5a'], [1.12, 0.55, '#59b56a'], [-0.05, 0.3, '#e0567a']]) for (let i = 0; i < 3; i++) geo.rod([x + i * 0.05, 0.9, -0.22], [x + i * 0.05 + (i - 1) * 0.07, 0.9 + h * (1 - i * 0.14), -0.24], 0.018, c, S.gloss, { seg: 3 });
      K.label('hotel_sea', 508, 250, seaPainting); geo.box(-1.42, 2.0, -0.06, 1.42, 3.34, 0, IVORY, S.wood, { skip: 'k' }); K.sign('hotel_sea', 0, 2.06, -0.07, 2.48, 1.22, 0.45); K.solid(-1.45, -0.68, 1.45, 0, 1.4); K.light(0, -1.2, 1.5, 0.9, [0.8, 0.96, 1]);
    });
    else K.back(-4.75, () => {
      geo.box(-1.3, 0, -0.5, 1.3, 1.25, 0, '#f0e6d4', S.marble); geo.box(-1.45, 1.25, -0.6, 1.45, 1.38, 0, '#e2d3ba', S.marble); geo.box(-0.72, 0.08, -0.51, 0.72, 0.95, -0.49, '#17110d', S.plain); geo.box(-0.72, 0.95, -0.53, 0.72, 1.02, -0.5, GOLD, S.metal); for (const s of [-1, 1]) geo.box(s * 0.75 - 0.04, 0, -0.53, s * 0.75 + 0.04, 1.02, -0.5, GOLD, S.metal);
      for (let i = 0; i < 5; i++) { const x = -0.44 + i * 0.22, h = 0.34 + (i % 2) * 0.2 + (i === 2 ? 0.12 : 0); geo.quad([x + 0.15, 0.2, -0.52], [x - 0.15, 0.2, -0.52], [x - 0.01, 0.2 + h, -0.52], [x + 0.01, 0.2 + h, -0.52], [0, 0, -1], i % 2 ? '#ff7a1e' : '#ffb03a', S.glow, 1, { e: 170 }); } for (const s of [-0.24, 0.24]) geo.rod([s - 0.3, 0.15, -0.55], [s + 0.3, 0.17, -0.55], 0.06, '#4a2c1a', S.wood, { seg: 6 });
      K.picture('pic1', 2.35, 2.0, 1.4, -0.03); geo.box(-1.1, 1.6, -0.045, 1.1, 1.66, -0.02, GOLD, S.metal); K.solid(-1.45, -0.6, 1.45, 0, 1.4); K.light(0, -1.2, 1.5, 1.0, [1, 0.6, 0.28]);
    });
    // ---- פינות ישיבה ----
    const lounge = (x, z, f) => { K.floor(x - 1.35, z - 1.5, x + 1.35, z + 1.5, T.trim, S.carpet, 0, H, 0.012); K.floor(x - 1.25, z - 1.4, x + 1.25, z + 1.4, f, S.carpet, 0, H, 0.016); geo.cyl(x, 0.40, z, 0.5, 0.05, '#f1e8d6', S.marble, { seg: 16, caps: 'tb' }); geo.cyl(x, 0, z, 0.26, 0.40, GOLD, S.metal, { r2: 0.10, seg: 10, caps: '' }); K.solid(x - 0.42, z - 0.42, x + 0.42, z + 0.42, 0.4); geo.cyl(x + 0.1, 0.45, z, 0.06, 0.14, NAVY, S.gloss, { r2: 0.09, seg: 8 }); K.at(x + 0.1, z, 0.6, () => K.leafCard('leaf', 0, 0.55, 0, 0.42, 0.36, 0)); };
    lounge(4.95, 4.9, T.mat); lounge(-4.95, 4.9, T.mat);
    K.right(4.9, () => K.sofa(2.3, T.sofa, { sit: 0 }), 0.55); K.person(W / 2 - 0.62, 4.45, { kind: 'sit', act: 'phone', yaw: -Math.PI / 2 });
    K.at(4.75, 3.35, Math.PI, () => armchair(K, T.chair)); K.at(-4.75, 3.35, Math.PI, () => armchair(K, T.chair)); K.left(4.9, () => K.sofa(2.3, T.sofa, { sit: 0 }), 0.55); K.at(-4.75, 6.4, 0, () => armchair(K, T.chair));
    // תמונות ומנורות קיר
    for (const side of ['left', 'right']) { K[side](4.9, () => { if (T.sea) { for (const [x, y, r, c] of [[0, 2.15, 0.46, '#f7ead2'], [-0.95, 1.95, 0.3, '#f2b89a'], [0.95, 1.95, 0.3, '#f2d9a0']]) shell(K, x, y, r, c); } else K.picture(side === 'left' ? 'pic0' : 'pic2', 2.3, 1.7, 1.15); }); for (const z of [2.6, 7.2]) K[side](z, () => { geo.cyl(0, 2.05, -0.12, 0.04, 0.2, GOLD, S.metal, { seg: 6 }); geo.cyl(0, 2.22, -0.14, 0.15, 0.24, '#ffe2a8', S.glow, { r2: 0.09, seg: 10, caps: '', e: 130 }); K.light(0, -0.5, 1.1, 0.7, [1, 0.8, 0.5]); }); }
    // שעון עומד, עגלת מזוודות, צמחים גדולים, מתלה עיתונים
    K.at(2.95, 5.0, -0.5, () => luggageCart(K));
    K.right(8.9, () => { geo.box(-0.32, 0, -0.36, 0.32, 0.4, 0, T.dark, S.wood); geo.box(-0.25, 0.4, -0.3, 0.25, 1.6, 0, WD, S.wood); geo.box(-0.34, 1.6, -0.36, 0.34, 2.3, 0, T.dark, S.wood); geo.box(-0.38, 2.3, -0.4, 0.38, 2.42, 0, GOLD, S.metal); disc(K, 0, 1.95, -0.365, '-z', 0.27, GOLD, S.metal, { seg: 16 }); disc(K, 0, 1.95, -0.37, '-z', 0.23, '#fbf5e4', S.plain, { seg: 16 }); hand(K, 0, 1.95, -0.376, 5.2, 0.13, 0.018); hand(K, 0, 1.95, -0.378, 1.0, 0.2, 0.013); geo.box(-0.14, 0.6, -0.31, 0.14, 1.45, -0.3, '#1c120a', S.gloss, { skip: 'k' }); geo.rod([0, 1.4, -0.32], [0, 0.85, -0.32], 0.014, GOLD, S.metal, { seg: 4 }); disc(K, 0, 0.82, -0.325, '-z', 0.09, GOLD, S.metal, { seg: 10 }); K.solid(-0.38, -0.4, 0.38, 0, 2); });
    for (const [x, z, s, kd] of [[-W / 2 + 0.75, 1.35, 1.35, 'tree'], [W / 2 - 0.75, 1.35, 1.35, 'tree'], [-3.05, D - 0.75, 1.15, 'palm'], [W / 2 - 0.55, 10.1, 1.0, 'palm']]) K.at(x, z, 0, () => K.plant({ kind: kd, s, pot: kd === 'tree' ? '#e6d9c0' : NAVY }));
    // ---- תאורה ----
    for (const x of [-4.95, 4.95]) for (const z of [3.0, 5.6, 9.0]) K.lampPanel(x, z, 0.7, 0.7, { r: 2.0, i: 0.62, c: [1, 0.86, 0.62], frame: GOLD }); for (const z of [1.6, 8.6]) K.lampPanel(0, z, 0.8, 0.8, { r: 2.0, i: 0.6, c: [1, 0.86, 0.62], frame: GOLD });
    // ---- אנשים ----
    K.person(1.0, D - 3.65, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(3.3, 10.2, { yaw: Math.PI * 0.85, act: 'wait' }); K.person(-W / 2 + 0.62, 5.4, { kind: 'sit', act: 'chat', yaw: Math.PI / 2 });
  },
};

// "קול טורבו" מבפנים (מכונה 63) — הציורים בקנבס. חתימה אחת: fn(g, w, h, state). כל ציור מתוכנן במידה קבועה (SIZES) ונמתח לכל גודל.
// בלי three ובלי קובצי תמונה. הסמל — הציור של השלט שעל הגג (landmarks.js, safe('radio')). הגופן — כמו brands.js.
import { CERTS, WEEK, PHOTOS, PHOTO_EMPTY, SIGNS, SHELVES, CRATES, IDEAS, TICKER_IDLE, PEOPLE_TO, GREETINGS } from './radio_text.js';
import { ROOMS } from './radio_data.js';
import { rng, waveAt, vu } from './radio_logic.js';

export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const C = { night: '#0a141d', sky: '#62C8F4', gold: '#FFE08A', amber: '#f2a33a', red: '#ff3b2f', cream: '#fbf5e6', ink: '#22313a', teal: '#1f5563' };
const TAU = Math.PI * 2;

/* ---------- עזרים ---------- */
function base(g, w, h, W, H) { g.save(); g.scale(w / W, h / H); g.direction = 'rtl'; g.textBaseline = 'middle'; g.lineCap = 'round'; g.lineJoin = 'round'; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const box = (g, x, y, w, h, c, r = 0) => { g.fillStyle = c; if (r) { rr(g, x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const line = (g, pts, c, lw = 2) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const grad = (g, y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
/** שורה אחת שנכנסת לרוחב max */
function txt(g, s, x, y, size, c, { a = 'center', b = 700, max = 1e4, dir = 'rtl', it = false } = {}) {
  g.direction = dir; g.textAlign = a; g.fillStyle = c;
  do { g.font = `${it ? 'italic ' : ''}${b} ${size}px ${FONT}`; size--; } while (g.measureText(s).width > max && size > 8);
  g.fillText(s, x, y);
}
/** פסקה: שוברת שורות לפי רוחב, ומקטינה את הגופן עד שהכול נכנס. y — מרכז הפסקה */
function para(g, s, x, y, max, maxH, size, c, { a = 'center', b = 500, lh = 1.32, it = false } = {}) {
  let L; g.direction = 'rtl';
  for (; ; size--) {
    g.font = `${it ? 'italic ' : ''}${b} ${size}px ${FONT}`; L = ['']; 
    for (const word of String(s).split(' ')) { const t = L[L.length - 1] ? L[L.length - 1] + ' ' + word : word; if (g.measureText(t).width > max && L[L.length - 1]) L.push(word); else L[L.length - 1] = t; }
    if (L.length * size * lh <= maxH || size <= 9) break;
  }
  g.textAlign = a; g.fillStyle = c; L.forEach((t, i) => g.fillText(t, x, y + (i - (L.length - 1) / 2) * size * lh));
}
function waves(g, x, y, r, n, c, lw) { g.strokeStyle = c; g.lineWidth = lw; for (let k = 1; k <= n; k++) { g.beginPath(); g.arc(x, y, r * k, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(x, y, r * k, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); } }
function heart(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * 0.8); g.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.7, y - s * 1.1, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.5, y - s * 0.2, x, y + s * 0.8); g.fill(); }
function mic(g, x, y, s, c) { box(g, x - s * 0.32, y - s, s * 0.64, s * 1.15, c, s * 0.32); g.strokeStyle = c; g.lineWidth = s * 0.13; g.beginPath(); g.arc(x, y - s * 0.12, s * 0.58, 0.15, Math.PI - 0.15); g.stroke(); line(g, [[x, y + s * 0.48], [x, y + s * 0.85]], c, s * 0.13); line(g, [[x - s * 0.36, y + s * 0.88], [x + s * 0.36, y + s * 0.88]], c, s * 0.13); }
function note(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.38, -0.35, 0, TAU); g.fill(); line(g, [[x + s * 0.44, y - s * 0.1], [x + s * 0.44, y - s * 1.7]], c, s * 0.16); }

/* ---------- הסמל והשלטים ---------- */
/** סמל התחנה — אותו ציור כמו השלט שעל הגג */
export function logo(g, w, h) {
  base(g, w, h, 1024, 256);
  box(g, 0, 0, 1024, 256, C.night); box(g, 0, 234, 1024, 10, C.sky);
  txt(g, 'קול טורבו', 572, 124, 132, C.gold, { b: 900 });
  waves(g, 150, 128, 22, 3, C.sky, 12); dot(g, 150, 128, 12, C.gold);
  g.restore();
}
/** שלט "בשידור": state.on */
export function onAirSign(g, w, h, s = {}) {
  base(g, w, h, 384, 128); const on = !!s.on;
  box(g, 0, 0, 384, 128, '#15191c'); box(g, 6, 6, 372, 116, '#33393d', 16); 
  if (on) { const q = g.createRadialGradient(192, 60, 20, 192, 64, 210); q.addColorStop(0, '#ff6a52'); q.addColorStop(0.55, '#e8261b'); q.addColorStop(1, '#9d0f0b'); g.fillStyle = q; } else g.fillStyle = grad(g, 12, 116, '#4b2321', '#371917');
  rr(g, 12, 12, 360, 104, 12); g.fill();
  if (on) { g.shadowColor = '#fff2c9'; g.shadowBlur = 16; }
  txt(g, SIGNS.onAir, 178, 67, 70, on ? '#fffdf2' : '#8a5a55', { b: 900 }); 
  dot(g, 324, 64, 13, on ? '#fffdf2' : '#6d3a36'); g.shadowBlur = 0;
  box(g, 22, 18, 340, 14, on ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.05)', 7);
  g.restore();
}
export function doorSign(g, w, h, s = {}) {
  base(g, w, h, 256, 72); const r = ROOMS.find((x) => x.id === s.room) || ROOMS[0];
  box(g, 0, 0, 256, 72, C.teal, 10); g.strokeStyle = C.gold; g.lineWidth = 3; rr(g, 5, 5, 246, 62, 7); g.stroke();
  txt(g, r.name, 128, 38, 32, C.cream, { max: 224 }); g.restore();
}
export function ticker(g, w, h, s = {}) {
  base(g, w, h, 1024, 66); box(g, 0, 0, 1024, 66, '#0c0f10'); const t = s.text || TICKER_IDLE;
  txt(g, t, 1004 + (s.x || 0), 35, 38, '#ffb13d', { a: 'right', b: 700 });
  g.fillStyle = 'rgba(0,0,0,.38)'; for (let x = 0; x < 1024; x += 4) g.fillRect(x, 0, 1, 66); for (let y = 0; y < 66; y += 4) g.fillRect(0, y, 1024, 1);
  g.restore();
}

/* ---------- מסכים ---------- */
/** "עכשיו בשידור": state = nowView() + {t} */
export function nowScreen(g, w, h, s = {}) {
  base(g, w, h, 640, 362); const on = !!s.on, t = s.t || 0;
  g.fillStyle = grad(g, 0, 362, '#12303f', C.night); g.fillRect(0, 0, 640, 362);
  g.globalAlpha = 0.16; waves(g, 90, 200, 44, 5, C.sky, 9); g.globalAlpha = 1;
  box(g, 404, 26, 212, 50, on ? C.red : '#3b4a52', 25); dot(g, 588, 51, 9, on ? '#fff' : '#84949c'); txt(g, on ? SIGNS.now : SIGNS.idle, 494, 53, 25, on ? '#fff' : '#c4d0d5', { max: 160 });
  txt(g, SIGNS.freq, 28, 53, 30, C.gold, { a: 'left', dir: 'ltr', b: 800 });
  txt(g, s.kind && on ? s.kind : ' ', 612, 118, 26, C.sky, { a: 'right', b: 600 });
  para(g, s.title || SIGNS.idle, 612, 178, 570, 92, 46, '#fff', { a: 'right', b: 800, lh: 1.1 });
  txt(g, s.sub || SIGNS.idleSub, 612, 252, 27, '#a9c6d3', { a: 'right', b: 500, max: 570 });
  for (let i = 0; i < 44; i++) { const a = on ? 6 + 44 * Math.abs(Math.sin(i * 0.9 + t * 4) * Math.sin(i * 0.31 + t * 1.7)) : 4; box(g, 28 + i * 13.4, 338 - a, 8, a, i % 9 === 0 ? C.gold : C.sky, 3); }
  g.restore();
}
/** גל הקול בתא ההקלטה: state = recView() */
export function waveScreen(g, w, h, s = {}) {
  base(g, w, h, 512, 168); const ph = s.phase || 'idle', k = s.k || 0;
  box(g, 0, 0, 512, 168, '#071318'); g.strokeStyle = '#123842'; g.lineWidth = 1; for (let x = 0; x <= 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 168); g.stroke(); } for (let y = 8; y <= 168; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  if (ph === 'count') { dot(g, 256, 84, 66, '#0f3a47'); g.strokeStyle = C.gold; g.lineWidth = 8; g.beginPath(); g.arc(256, 84, 66, 0, TAU); g.stroke(); txt(g, String(s.count || 3), 256, 90, 96, C.gold, { b: 900 }); }
  else {
    const n = 64, live = ph === 'rec', show = ph === 'idle' || ph === 'prep' ? 0 : live ? k : 1;
    for (let i = 0; i < n; i++) { const f = i / n, a = f < show ? 58 * waveAt(s.text, i, n) : 1.5; const past = ph === 'play' && f > k; box(g, 500 - i * 7.6, 92 - a, 5, a * 2, live ? '#ff6d5a' : past ? '#2c6c7c' : '#57e0c0', 2); }
    if (live || ph === 'play') box(g, 502 - k * 486, 34, 3, 116, C.gold);
    const lab = { idle: 'המיקרופון מוכן', prep: 'מתכוננים…', rec: 'מקליט', play: 'השמעה חוזרת', review: 'לאשר או להקליט שוב?' }[ph];
    box(g, 0, 0, 512, 30, 'rgba(7,19,24,.8)'); txt(g, lab, live ? 480 : 500, 17, 21, live ? '#ff8a78' : '#c7f5e8', { a: 'right' }); if (live) dot(g, 494, 16, 7, C.red);
  }
  g.restore();
}
/** מדי עוצמה: state {t, live, gain} */
export function vuPair(g, w, h, s = {}) {
  base(g, w, h, 320, 128); box(g, 0, 0, 320, 128, '#20272b');
  for (let c = 0; c < 2; c++) {
    const x = 8 + c * 156, v = vu(s.t || 0, c, s.live, s.gain); box(g, x, 8, 148, 112, '#fff3cf', 8); const cx = x + 74, cy = 122;
    g.lineWidth = 7; g.strokeStyle = '#2f7a4f'; g.beginPath(); g.arc(cx, cy, 78, Math.PI * 1.2, Math.PI * 1.62); g.stroke(); g.strokeStyle = '#d23a2c'; g.beginPath(); g.arc(cx, cy, 78, Math.PI * 1.63, Math.PI * 1.8); g.stroke();
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.2 + 0.075 * i); line(g, [[cx + Math.cos(a) * 82, cy + Math.sin(a) * 82], [cx + Math.cos(a) * 90, cy + Math.sin(a) * 90]], '#3a3a34', 2); }
    const a = Math.PI * (1.2 + 0.6 * v); line(g, [[cx, cy], [cx + Math.cos(a) * 86, cy + Math.sin(a) * 86]], '#1c1c1c', 3); dot(g, cx, 118, 9, '#1c1c1c'); txt(g, 'VU', cx, 84, 17, '#5a4b2c', { dir: 'ltr' });
  }
  g.restore();
}
/** ארבעת מסכי הטכנאי: state.kind = spectrum / list / mast / weather */
export function techScreen(g, w, h, s = {}) {
  base(g, w, h, 320, 202); const t = s.t || 0; box(g, 0, 0, 320, 202, '#08161c'); box(g, 0, 0, 320, 30, '#12303a');
  const head = (x) => txt(g, x, 308, 17, 18, '#bfe9f6', { a: 'right' });
  if (s.kind === 'list') {
    head('הבא בתור'); const L = s.list || ['חדשות העיר', 'פודקאסט: סיפורי העיר', 'שיר', 'הפינה של שמואל'];
    L.slice(0, 4).forEach((x, i) => { box(g, 10, 40 + i * 40, 300, 34, i ? '#0f2a33' : '#1d5a4a', 6); dot(g, 294, 57 + i * 40, 5, i ? '#4b7380' : '#7dffc4'); txt(g, x, 280, 58 + i * 40, 19, i ? '#a9c6d3' : '#fff', { a: 'right', max: 262, b: i ? 500 : 700 }); });
  } else if (s.kind === 'mast') {
    head('האנטנה'); line(g, [[112, 188], [160, 62], [208, 188]], '#d8dcdf', 4); for (let i = 0; i < 4; i++) { const y = 92 + i * 30, d = (y - 62) * 0.38; line(g, [[160 - d, y], [160 + d, y]], i % 2 ? '#d8dcdf' : '#e0564c', 3); }
    if (s.on) waves(g, 160, 60, 18, 3, '#7dffc4', 4); dot(g, 160, 60, 6, s.on ? C.red : '#5a6b73'); txt(g, s.on ? 'משדרת' : 'ממתינה', 64, 178, 18, s.on ? '#7dffc4' : '#8fa3ab'); txt(g, '101.7', 262, 178, 20, C.gold, { dir: 'ltr' });
  } else if (s.kind === 'weather') {
    const k = s.weather || 'clear'; head('מזג האוויר לשידור'); const wet = k === 'rain' || k === 'storm';
    if (k === 'clear') { for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; line(g, [[160 + Math.cos(a) * 40, 102 + Math.sin(a) * 40], [160 + Math.cos(a) * 54, 102 + Math.sin(a) * 54]], C.gold, 6); } dot(g, 160, 102, 30, C.gold); }
    else { [[130, 100, 24], [160, 86, 32], [192, 100, 26]].forEach(([x, y, r]) => dot(g, x, y, r, k === 'storm' ? '#7b8b97' : '#cfdbe0')); box(g, 128, 98, 66, 27, k === 'storm' ? '#7b8b97' : '#cfdbe0', 13); if (wet) for (let i = 0; i < 5; i++) line(g, [[126 + i * 18, 134], [120 + i * 18, 150]], C.sky, 4); if (k === 'storm') poly(g, [[166, 118], [148, 146], [162, 146], [152, 170], [180, 138], [165, 138]], C.gold); if (k === 'fog') for (let i = 0; i < 3; i++) line(g, [[110, 136 + i * 11], [210, 136 + i * 11]], '#9fb4bd', 4); }
    txt(g, { clear: 'שמש', rain: 'גשם', storm: 'סערה', fog: 'ערפל', cloudy: 'מעונן' }[k] || 'נעים', 160, 186, 21, '#fff');
  } else {
    head('הצליל'); for (let i = 0; i < 20; i++) { const a = s.live ? 14 + 110 * Math.abs(Math.sin(i * 1.3 + t * 5) * Math.cos(i * 0.23 + t * 1.1)) * (1 - i / 34) : 5; g.fillStyle = grad(g, 60, 190, '#ff6d5a', '#57e0c0'); g.fillRect(14 + i * 14.8, 190 - a, 10, a); }
  }
  g.restore();
}
/** לוח הטלפון שעל שולחן השידור: state.lamps = [0..1 × 6] */
export function phonePanel(g, w, h, s = {}) {
  base(g, w, h, 384, 200); box(g, 0, 0, 384, 200, '#2a3237', 14); box(g, 8, 8, 368, 184, '#394449', 10); txt(g, 'קווי מאזינים', 192, 31, 23, C.cream);
  for (let i = 0; i < 6; i++) { const x = 326 - (i % 3) * 134, y = 82 + Math.floor(i / 3) * 70, v = (s.lamps || [])[i] || 0; box(g, x - 56, y - 28, 112, 56, '#20282c', 9); if (v > 0.5) { g.shadowColor = '#ff8a3c'; g.shadowBlur = 22; } box(g, x - 48, y - 21, 96, 42, v > 0.5 ? '#ff9a3c' : v > 0 ? '#8a5327' : '#5d6a70', 7); g.shadowBlur = 0; txt(g, String(i + 1), x, y + 1, 27, v > 0.5 ? '#3b1c00' : '#b9c5ca', { b: 800 }); }
  g.restore();
}
/** בורר התחנות בספרייה: state {name, freq, color} */
export function stationDial(g, w, h, s = {}) {
  base(g, w, h, 440, 320); g.fillStyle = grad(g, 0, 320, '#8a5a34', '#6a4226'); g.fillRect(0, 0, 440, 320); g.strokeStyle = '#c99a63'; g.lineWidth = 4; rr(g, 10, 10, 420, 300, 16); g.stroke();
  box(g, 28, 28, 384, 128, '#fff0c4', 10); g.direction = 'ltr'; for (let i = 0; i <= 40; i++) line(g, [[44 + i * 8.8, 44], [44 + i * 8.8, i % 5 ? 52 : 62]], '#6a4226', 2); for (let i = 0; i <= 4; i++) txt(g, String(88 + i * 5), 44 + i * 88, 76, 17, '#6a4226', { dir: 'ltr', a: i === 4 ? 'right' : i ? 'center' : 'left' });
  const f = clampF(+(s.freq || 101.7)), x = 44 + ((f - 88) / 20) * 352; box(g, x - 2, 38, 4, 52, C.red); txt(g, s.name || 'קול טורבו', 220, 122, 36, '#3c2413', { max: 360, b: 800 });
  for (let i = 0; i < 2; i++) { const cx = 100 + i * 240; dot(g, cx, 236, 48, '#3c2413'); dot(g, cx, 236, 40, '#d9b27a'); line(g, [[cx, 236], [cx + 22, 210]], '#3c2413', 7); } txt(g, 'תחנה', 340, 299, 16, '#ffe9c2'); txt(g, 'עוצמה', 100, 299, 16, '#ffe9c2');
  for (let i = 0; i < 5; i++) box(g, 176, 196 + i * 18, 88, 8, '#3c2413', 4); g.restore();
}
const clampF = (f) => Math.max(88, Math.min(108, f || 88));
/** שעון: state {h, m, s} ברדיאנים (בלי — רק הלוח); studio — שעון שניות של אולפן עם 60 נקודות */
export function clockFace(g, w, h, s = {}) {
  base(g, w, h, 256, 256); const st = !!s.studio; dot(g, 128, 128, 126, st ? '#15191c' : '#6b4a33'); dot(g, 128, 128, 114, st ? '#0a1014' : C.cream);
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU - Math.PI / 2, big = i % 5 === 0; if (st) dot(g, 128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102, big ? 5.5 : 3, s.s != null && (i / 60) * TAU <= s.s + 0.01 ? '#ff4a38' : big ? '#8f3a33' : '#4d2623'); else if (big) line(g, [[128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96], [128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106]], C.ink, 5); }
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * TAU - Math.PI / 2; txt(g, String(i), 128 + Math.cos(a) * 80, 130 + Math.sin(a) * 80, 27, st ? '#e9eef0' : C.ink); }
  if (!st) txt(g, 'קול טורבו', 128, 172, 16, '#a3632a'); const hand = (a, r, c, lw) => a != null && line(g, [[128, 128], [128 + Math.sin(a) * r, 128 - Math.cos(a) * r]], c, lw); hand(s.h, 50, st ? '#fff' : C.ink, 9); hand(s.m, 76, st ? '#fff' : C.ink, 6); if (s.h != null) dot(g, 128, 128, 9, C.amber); g.restore();
}

/* ---------- לוחות ---------- */
export function schedule(g, w, h) {
  base(g, w, h, 1024, 570); box(g, 0, 0, 1024, 570, '#f7f0df'); box(g, 0, 0, 1024, 74, C.teal); txt(g, WEEK.title, 996, 39, 40, C.gold, { a: 'right', b: 800 }); waves(g, 60, 37, 11, 2, C.sky, 5); dot(g, 60, 37, 6, C.gold);
  const X = (d) => 934 - (d + 1) * 128, col = { news: '#ffd98a', talk: '#a9dcef', seg: '#ffc2a8' }, y0 = 122, rh = 57;
  WEEK.days.forEach((d, i) => { if (i < 6) txt(g, d, X(i) + 64, 99, 25, C.ink, { b: 800 }); }); txt(g, WEEK.days[6], 77, 99, 25, C.ink, { b: 800 });
  WEEK.rows.forEach((r, k) => {
    const y = y0 + k * rh; txt(g, r.at, 978, y + 27, 24, C.teal, { b: 800, dir: 'ltr' });
    const cell = (d0, d1, s, c) => { const x = X(d1); box(g, x + 4, y + 3, (d1 - d0 + 1) * 128 - 8, rh - 7, c, 8); para(g, s, x + ((d1 - d0 + 1) * 128) / 2, y + rh / 2, (d1 - d0 + 1) * 128 - 16, rh - 9, d1 > d0 ? 25 : 21, C.ink, { b: 600, lh: 1.08 }); };
    if (r.all) { cell(0, r.friday === undefined ? 5 : 4, r.all, col[r.kind]); if (r.friday) cell(5, 5, r.friday, '#e6d9f5'); } else r.days.forEach((s, d) => cell(d, d, s, col[r.kind]));
  });
  g.fillStyle = grad(g, y0, 520, '#294a6a', '#14283d'); rr(g, 16, y0 + 3, 122, 392, 12); g.fill(); g.save(); g.translate(96, 321); g.rotate(Math.PI / 2); txt(g, WEEK.shabbat, 0, 0, 58, C.gold, { b: 800 }); txt(g, WEEK.shabbatSub, 0, 50, 24, '#cfe0ee', { b: 500 }); g.restore();
  for (const [x, y] of [[36, 146], [120, 150], [40, 496], [116, 500], [30, 170]]) dot(g, x, y, 2.5, C.gold);
  txt(g, WEEK.foot, 512, 546, 23, '#7a5a34', { max: 980, b: 600 }); g.restore();
}
/** לוח מחיק: state.ideas = מזהים */
export function whiteboard(g, w, h, s = {}) {
  base(g, w, h, 672, 336); box(g, 0, 0, 672, 336, '#fdfefe'); txt(g, 'רעיונות לתוכנית', 640, 38, 36, '#1c62a8', { a: 'right', b: 800 }); line(g, [[640, 62], [400, 66]], '#1c62a8', 4);
  const L = (s.ideas || []).map((id) => IDEAS.find((x) => x.id === id)).filter(Boolean), cs = ['#c0392b', '#1f7a4a', '#7a3fa0', '#c06a12'];
  for (let i = 0; i < 4; i++) { const y = 104 + i * 54; dot(g, 628, y, 6, L[i] ? cs[i] : '#c9d2d6'); if (L[i]) txt(g, L[i].name, 608, y + 1, 32, cs[i], { a: 'right', max: 330 }); else line(g, [[606, y + 12], [340, y + 12]], '#dfe6e9', 3); }
  g.save(); g.translate(150, 170); line(g, [[-90, 80], [-90, -90]], '#444', 3); line(g, [[-90, 80], [110, 80]], '#444', 3); line(g, [[-90, 60], [-40, 30], [0, 42], [40, -20], [100, -78]], '#c0392b', 5); poly(g, [[108, -88], [84, -76], [100, -60]], '#c0392b'); txt(g, 'מאזינים', 10, 106, 24, '#444'); txt(g, 'תה', -58, -60, 24, '#1f7a4a'); g.restore();
  txt(g, 'להביא עוגיות לישיבה!', 640, 312, 23, '#1f7a4a', { a: 'right', b: 600, it: true }); g.restore();
}
/** הברכות ששודרו: state.sent = [{to, greet}] */
export function cardsBoard(g, w, h, s = {}) {
  base(g, w, h, 616, 336); box(g, 0, 0, 616, 336, '#b98a58'); const R = rng(7); for (let i = 0; i < 420; i++) dot(g, R() * 616, R() * 336, 1.4, R() > 0.5 ? '#a87a4a' : '#c99b69'); g.strokeStyle = '#6b4a33'; g.lineWidth = 12; g.strokeRect(6, 6, 604, 324);
  box(g, 178, 18, 260, 44, C.cream, 6); txt(g, 'ברכות ששודרו', 308, 41, 28, C.teal, { b: 800 });
  const L = (s.sent || []).slice(-6), cs = ['#fff3b8', '#cdeefa', '#ffd2c2', '#dcf3cf', '#eaddf8', '#fff']; 
  if (!L.length) { g.save(); g.translate(308, 190); g.rotate(-0.03); box(g, -170, -50, 340, 100, '#fff3b8', 4); para(g, 'המקום הזה מחכה לברכה הראשונה', 0, 2, 300, 80, 30, C.ink, { b: 700 }); g.restore(); }
  L.forEach((q, i) => { const p = PEOPLE_TO.find((x) => x.id === q.to), n = GREETINGS.find((x) => x.id === q.greet); if (!p || !n) return; g.save(); g.translate(508 - (i % 3) * 200, 122 + Math.floor(i / 3) * 122); g.rotate((R() - 0.5) * 0.09); box(g, -88, -48, 176, 96, cs[i % 6], 4); dot(g, 0, -42, 7, C.red); txt(g, p.to, 0, -8, 23, C.ink, { max: 160, b: 800 }); txt(g, n.name, 0, 24, 22, '#8a4a24', { max: 160, b: 600 }); g.restore(); });
  g.restore();
}
/** הטקסט על המעמד בתא: state {text, words} */
export function greetingCard(g, w, h, s = {}) { base(g, w, h, 256, 200); box(g, 0, 0, 256, 200, '#fffdf4'); box(g, 0, 0, 256, 34, C.amber); txt(g, 'הברכה שלך', 128, 18, 21, '#3b2400'); para(g, s.text || 'בוחרים למי, בוחרים מה, ומדברים מהלב.', 128, 116, 228, 146, 25, C.ink, { b: 600 }); g.restore(); }
export function quizPoster(g, w, h) {
  base(g, w, h, 352, 256); g.fillStyle = grad(g, 0, 256, '#1f6a7c', '#123c49'); g.fillRect(0, 0, 352, 256); g.save(); g.globalAlpha = 0.14; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; poly(g, [[176, 128], [176 + Math.cos(a) * 300, 128 + Math.sin(a) * 300], [176 + Math.cos(a + 0.26) * 300, 128 + Math.sin(a + 0.26) * 300]], C.gold); } g.restore();
  txt(g, 'קול העיר', 176, 66, 62, C.gold, { b: 900 }); txt(g, 'חמש שאלות, חמישה נושאים', 176, 116, 25, '#fff', { b: 600, max: 320 });
  ['א', 'ב', 'ג', 'ד'].forEach((x, i) => { const cx = 296 - i * 80; dot(g, cx, 176, 31, '#0b2730'); dot(g, cx, 173, 27, ['#e5533f', '#f2a33a', '#3fa66b', '#3d8fd1'][i]); txt(g, x, cx, 175, 31, '#fff', { b: 800 }); }); txt(g, 'פרס פעם ביום', 176, 232, 22, C.gold); g.restore();
}

/* ---------- תוויות ---------- */
export function recordLabel(g, w, h, s = {}) {
  const P = [['#d8432f', '#ffe9c2'], ['#1f6f86', '#e7fbff'], ['#e2a02c', '#3b2400'], ['#5a4a9c', '#efe9ff'], ['#2f8a55', '#eafff2'], ['#26323a', '#FFE08A']], i = (s.i || 0) % P.length, [a, b] = P[i]; base(g, w, h, 192, 192); g.clearRect(0, 0, 192, 192); dot(g, 96, 96, 95, a);
  g.strokeStyle = b; g.lineWidth = 3; g.beginPath(); g.arc(96, 96, 86, 0, TAU); g.stroke(); if (i % 3 === 0) { g.lineWidth = 9; g.beginPath(); g.arc(96, 96, 72, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); } if (i % 3 === 1) for (let k = 0; k < 9; k++) { const q = (k / 16) * TAU; dot(g, 96 + Math.cos(q) * 76, 96 + Math.sin(q) * 76, 3, b); } if (i % 3 === 2) box(g, 14, 116, 164, 6, b, 3);
  txt(g, 'קול טורבו', 96, 40, 22, b, { b: 800, max: 116 }); txt(g, s.name || ['כביש פתוח', 'סיפורי העיר', 'רמזור ירוק', 'שקיעה על הטיילת', 'הדרך לאי', 'חדשות הבוקר'][i], 96, 70, 21, b, { max: 134, b: 700 }); txt(g, '33⅓', 96, 138, 18, b, { dir: 'ltr' }); dot(g, 96, 98, 7, '#0a0a0a'); g.restore();
}
export function shelfLabel(g, w, h, s = {}) { base(g, w, h, 256, 56); box(g, 0, 0, 256, 56, '#caa45c', 6); box(g, 5, 5, 246, 46, '#fffbea', 4); txt(g, SHELVES[(s.i || 0) % SHELVES.length], 128, 30, 26, '#4a3218', { max: 226 }); g.restore(); }
export function crateLabel(g, w, h, s = {}) { base(g, w, h, 256, 128); const i = (s.i || 0) % CRATES.length; box(g, 0, 0, 256, 128, i === 1 ? '#fff1ec' : '#f4ead2'); g.strokeStyle = i === 1 ? '#c8312b' : '#3a3a34'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 116); txt(g, SIGNS.freq, 20, 104, 17, '#7a6a4a', { a: 'left', dir: 'ltr' }); para(g, CRATES[i], 128, 54, 212, 72, 29, i === 1 ? '#c8312b' : '#2a2a26', { b: 800 }); waves(g, 218, 103, 6, 2, '#7a6a4a', 3); g.restore(); }

/* ---------- 12 התעודות ---------- */
const seal = (g, x, y, r, c, c2) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.2, c); } dot(g, x, y, r, c); g.strokeStyle = c2; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.76, 0, TAU); g.stroke(); };
const CERT = {
  license(g, c) { box(g, 0, 0, 360, 256, '#eef4f2'); g.strokeStyle = '#9cc4bf'; g.lineWidth = 1; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(180, 128, 60 + i * 6, 30 + i * 4, i * 0.12, 0, TAU); g.stroke(); } box(g, 26, 52, 308, 148, 'rgba(238,244,242,.88)', 10); g.strokeStyle = C.teal; g.lineWidth = 7; g.strokeRect(9, 9, 342, 238); g.lineWidth = 2; g.strokeRect(17, 17, 326, 222); txt(g, c.head, 180, 48, 34, C.teal, { b: 900 }); para(g, c.body, 180, 126, 290, 96, 21, C.ink); txt(g, '101.7', 296, 216, 28, '#b0541c', { b: 900, dir: 'ltr' }); txt(g, c.from, 176, 217, 17, C.teal, { max: 150 }); seal(g, 62, 208, 23, '#c8312b', '#ffd9c9'); mic(g, 62, 208, 12, '#ffd9c9'); },
  hospital(g, c) { box(g, 0, 0, 360, 256, '#fff'); box(g, 0, 0, 360, 66, '#58b7a5'); [['#ff7a6b', 40, 34], ['#ffd166', 72, 26], ['#fff', 100, 38]].forEach(([q, x, y]) => { line(g, [[x, y + 14], [x + 4, y + 34]], '#fff', 2); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, 12, 15, 0, 0, TAU); g.fill(); }); txt(g, c.head, 338, 35, 34, '#fff', { a: 'right', b: 800 }); para(g, c.body, 180, 126, 310, 100, 22, C.ink, { b: 600 }); heart(g, 46, 214, 18, '#ff7a6b'); txt(g, c.from + ' · מחלקת הילדים', 338, 220, 19, '#2f7f70', { a: 'right', max: 250 }); g.strokeStyle = '#58b7a5'; g.lineWidth = 6; g.strokeRect(3, 3, 354, 250); },
  knot(g, c) { g.fillStyle = grad(g, 0, 256, '#9a6b42', '#7d5230'); g.fillRect(0, 0, 360, 256); for (let i = 0; i < 9; i++) line(g, [[0, 18 + i * 29], [120, 14 + i * 29], [240, 24 + i * 29], [360, 18 + i * 29]], 'rgba(60,34,16,.25)', 2); box(g, 128, 22, 212, 212, '#fff7e2', 6); txt(g, c.head, 234, 52, 28, '#1d4a66', { b: 800, max: 196 }); para(g, c.body, 234, 130, 190, 112, 19, '#3b2a1a'); txt(g, c.from, 234, 214, 17, '#1d4a66', { max: 194 }); const rope = (f) => { g.lineCap = 'round'; for (const [q, lw] of [['#5a3d20', 17], ['#e2c48c', 12]]) { g.strokeStyle = q; g.lineWidth = lw; g.beginPath(); f(); g.stroke(); } }; rope(() => { g.moveTo(62, 10); g.bezierCurveTo(62, 80, 20, 90, 28, 124); g.bezierCurveTo(36, 156, 92, 150, 94, 118); g.bezierCurveTo(94, 90, 40, 96, 48, 130); }); rope(() => { g.moveTo(48, 130); g.bezierCurveTo(54, 168, 70, 190, 62, 246); }); },
  drawing(g, c) { box(g, 0, 0, 360, 256, '#fffef8'); g.globalAlpha = 0.95; line(g, [[8, 230], [100, 224], [200, 232], [352, 226]], '#5fb04a', 13); const sx = 40; dot(g, sx, 34, 20, '#ffd23c'); for (let i = 0; i < 7; i++) { const a = i * 0.42 - 0.5; line(g, [[sx + Math.cos(a) * 27, 34 + Math.sin(a) * 27], [sx + Math.cos(a) * 40, 34 + Math.sin(a) * 40]], '#ffb300', 4); }
    line(g, [[92, 170], [92, 214], [80, 226]], '#2b4c8c', 7); line(g, [[104, 170], [106, 214], [118, 226]], '#2b4c8c', 7); poly(g, [[74, 128], [122, 128], [128, 180], [70, 178]], '#3f7fd0'); line(g, [[76, 138], [46, 160]], '#f0c090', 7); line(g, [[120, 138], [154, 134]], '#f0c090', 7); mic(g, 162, 128, 14, '#666'); dot(g, 98, 96, 31, '#f7cfa0'); g.fillStyle = '#2b4c8c'; g.beginPath(); g.arc(98, 78, 21, Math.PI, TAU); g.fill(); g.strokeStyle = '#d8432f'; g.lineWidth = 9; g.beginPath(); g.arc(98, 92, 40, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); box(g, 44, 82, 22, 42, '#d8432f', 9); box(g, 130, 82, 22, 42, '#d8432f', 9); dot(g, 88, 94, 3.5, '#222'); dot(g, 109, 94, 3.5, '#222'); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.arc(98, 100, 13, 0.2, Math.PI - 0.2); g.stroke(); g.globalAlpha = 1;
    txt(g, c.head, 344, 40, 30, '#d8432f', { a: 'right', b: 800, max: 180, it: true }); para(g, c.body, 262, 128, 164, 134, 21, '#3a3f8c', { b: 700, it: true }); note(g, 24, 118, 13, '#7a3fa0'); note(g, 26, 196, 11, '#d8432f'); note(g, 152, 200, 12, '#7a3fa0'); },
  fire(g, c) { box(g, 0, 0, 360, 256, '#c8312b'); box(g, 14, 14, 332, 228, '#fff8ec', 4); for (let i = 0; i < 12; i++) poly(g, [[14 + i * 28, 14], [28 + i * 28, 14], [14 + i * 28, 28]], '#f2a33a'); txt(g, c.head, 220, 58, 32, '#c8312b', { b: 900, max: 230 }); para(g, c.body, 218, 128, 224, 94, 21, C.ink, { b: 600 }); txt(g, c.from, 326, 212, 19, '#c8312b', { a: 'right' }); g.fillStyle = grad(g, 80, 170, '#ffd257', '#c98a1c'); g.beginPath(); g.moveTo(34, 160); g.bezierCurveTo(48, 146, 40, 92, 62, 92); g.bezierCurveTo(84, 92, 76, 146, 90, 160); g.closePath(); g.fill(); box(g, 30, 158, 64, 9, '#c98a1c', 4); dot(g, 62, 174, 8, '#8a5a10'); dot(g, 62, 88, 6, '#8a5a10'); },
  choir(g, c) { g.fillStyle = grad(g, 0, 256, '#3b2d6e', '#241a49'); g.fillRect(0, 0, 360, 256); g.strokeStyle = C.gold; g.lineWidth = 3; rr(g, 10, 10, 340, 236, 18); g.stroke(); txt(g, c.head, 180, 44, 34, C.gold, { b: 900 }); for (let i = 0; i < 5; i++) line(g, [[28, 76 + i * 9], [332, 76 + i * 9]], 'rgba(255,255,255,.55)', 1.5); [[300, 108], [262, 94], [224, 104], [186, 90], [148, 99], [110, 86], [72, 95]].forEach(([x, y]) => note(g, x, y, 13, '#fff')); para(g, c.body, 180, 164, 300, 72, 21, '#fff', { b: 600 }); txt(g, c.from, 180, 222, 19, '#cbb8ff'); },
  bus(g, c) { box(g, 0, 0, 360, 256, '#d9e2e4'); box(g, 12, 12, 336, 232, '#ffcf3f', 10); for (let i = 0; i < 9; i++) { dot(g, 12, 30 + i * 25, 7, '#d9e2e4'); dot(g, 348, 30 + i * 25, 7, '#d9e2e4'); } txt(g, c.head, 180, 44, 34, '#23323a', { b: 900 }); box(g, 64, 70, 232, 62, '#1f6f86', 12); for (let i = 0; i < 5; i++) box(g, 76 + i * 44, 80, 34, 24, '#d9f3fb', 4); txt(g, '1', 282, 118, 20, '#fff', { b: 900 }); for (const x of [112, 248]) { dot(g, x, 134, 13, '#23323a'); dot(g, x, 134, 5, '#cfd8db'); } para(g, c.body, 180, 180, 290, 52, 20, '#23323a', { b: 600 }); txt(g, c.from, 180, 226, 18, '#6b4a00'); },
  quiet(g, c) { box(g, 0, 0, 360, 256, '#f3f4f4'); box(g, 0, 0, 10, 256, '#7c8c93'); txt(g, c.head, 336, 44, 34, '#4a5a62', { a: 'right', b: 400 }); line(g, [[24, 92], [336, 92]], '#b8c3c8', 2); g.save(); g.translate(76, 76); g.rotate(0.5); line(g, [[0, -14], [0, 18]], '#7c8c93', 2.5); dot(g, 0, -16, 6, '#d8432f'); g.restore(); para(g, c.body, 336, 146, 300, 80, 23, '#4a5a62', { a: 'right', b: 400 }); txt(g, c.from, 336, 222, 18, '#7c8c93', { a: 'right', b: 500 }); },
  police(g, c) { g.fillStyle = grad(g, 0, 256, '#1b4f9c', '#0f2f63'); g.fillRect(0, 0, 360, 256); box(g, 18, 74, 324, 166, '#fff', 6); txt(g, c.head, 334, 38, 30, '#fff', { a: 'right', b: 800, max: 236 }); g.fillStyle = '#e9c25a'; g.beginPath(); g.moveTo(46, 12); g.lineTo(76, 20); g.lineTo(74, 48); g.quadraticCurveTo(68, 62, 46, 70); g.quadraticCurveTo(24, 62, 18, 48); g.lineTo(16, 20); g.closePath(); g.fill(); g.strokeStyle = '#1b4f9c'; g.lineWidth = 4; g.beginPath(); g.arc(46, 38, 13, 0, TAU); g.stroke(); line(g, [[34, 36], [58, 36]], '#1b4f9c', 4); line(g, [[46, 38], [46, 50]], '#1b4f9c', 4); para(g, c.body, 180, 138, 292, 96, 23, C.ink, { b: 600 }); txt(g, c.from, 328, 216, 18, '#1b4f9c', { a: 'right' }); line(g, [[40, 222], [56, 204], [66, 224], [82, 200], [96, 220], [124, 212]], '#1b4f9c', 2.5); },
  baker(g, c) { box(g, 0, 0, 360, 256, '#f6dfb8'); g.setLineDash([8, 6]); g.strokeStyle = '#a5662c'; g.lineWidth = 3; rr(g, 9, 9, 342, 238, 14); g.stroke(); g.setLineDash([]); txt(g, c.head, 180, 40, 33, '#8a4316', { b: 900 }); for (let i = 0; i < 10; i++) { const x = 308 - (i % 5) * 64, y = 84 + Math.floor(i / 5) * 40; dot(g, x, y, 17, '#fff6e3'); g.fillStyle = '#c98237'; g.beginPath(); g.ellipse(x, y + 2, 13, 9, 0, 0, TAU); g.fill(); line(g, [[x - 5, y - 2], [x - 2, y + 4]], '#f6dfb8', 2); line(g, [[x + 3, y - 2], [x + 6, y + 4]], '#f6dfb8', 2); } para(g, c.body, 180, 180, 310, 62, 20, '#4a2a10', { b: 600 }); txt(g, c.from, 180, 228, 18, '#8a4316'); },
  letter(g, c) { box(g, 0, 0, 360, 256, '#cbb48c'); g.save(); g.translate(180, 130); g.rotate(-0.025); box(g, -158, -106, 316, 218, '#fffbe9'); for (let i = 0; i < 6; i++) line(g, [[-146, -40 + i * 27], [146, -40 + i * 27]], '#cfe0ee', 1.5); line(g, [[128, -106], [128, 112]], '#f0b8b0', 1.5); txt(g, 'לכבוד מרדכי,', 118, -62, 25, '#27408b', { a: 'right', it: true, b: 500 }); para(g, c.body, 0, 4, 236, 84, 28, '#27408b', { it: true, b: 600 }); txt(g, c.from, -128, 82, 25, '#27408b', { a: 'left', it: true, b: 600 }); g.restore(); g.save(); g.translate(180, 18); g.rotate(0.04); box(g, -44, -11, 88, 22, 'rgba(255,236,150,.85)'); g.restore(); },
  breath(g, c) { box(g, 0, 0, 360, 256, '#10262f'); g.strokeStyle = '#1d4350'; g.lineWidth = 1; for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(i * 21, 0); g.lineTo(i * 21, 256); g.stroke(); } for (let i = 0; i < 13; i++) { g.beginPath(); g.moveTo(0, i * 21); g.lineTo(360, i * 21); g.stroke(); } txt(g, c.head, 336, 40, 34, '#57e0c0', { a: 'right', b: 900 }); dot(g, 62, 74, 44, '#e9eef0'); dot(g, 62, 74, 37, '#10262f'); box(g, 55, 18, 14, 14, '#e9eef0', 3); txt(g, '41', 62, 76, 38, C.gold, { b: 900 }); for (const [y, k, q] of [[82, 0.95, '#ff6d5a'], [102, 0.34, '#4b7380'], [122, 0.22, '#4b7380']]) box(g, 336 - 200 * k, y - 6, 200 * k, 12, q, 6); para(g, c.body, 180, 174, 310, 62, 21, '#e4f4f0', { b: 500 }); txt(g, 'מדד וחתם: ' + c.from, 336, 230, 18, '#57e0c0', { a: 'right' }); },
};
/** תעודה: state.i (0..11) או state.id */
export function certificate(g, w, h, s = {}) { const c = CERTS.find((x) => x.id === s.id) || CERTS[(s.i || 0) % CERTS.length]; base(g, w, h, 360, 256); CERT[c.id](g, c); g.restore(); }

/* ---------- 12 התמונות מהעיר ---------- */
const sea = (g, y, a = '#3f8fb0', b = '#1d5673') => { g.fillStyle = grad(g, y, 150, a, b); g.fillRect(0, y, 240, 150 - y); };
const skyBg = (g, a, b) => { g.fillStyle = grad(g, 0, 150, a, b); g.fillRect(0, 0, 240, 150); };
const SCENE = {
  photo_lighthouse(g) { skyBg(g, '#5a4a9c', '#ffb066'); dot(g, 60, 92, 17, '#ffe9a8'); sea(g, 94, '#d98a63', '#4a4a7c'); g.fillStyle = '#39344f'; g.beginPath(); g.ellipse(170, 112, 62, 17, 0, Math.PI, TAU); g.fill(); poly(g, [[160, 98], [164, 38], [178, 38], [182, 98]], '#f4ecdf'); box(g, 162, 58, 18, 10, '#c8312b'); box(g, 161, 80, 20, 10, '#c8312b'); box(g, 163, 27, 16, 11, '#39344f'); poly(g, [[160, 28], [171, 17], [182, 28]], '#c8312b'); },
  photo_bridge(g) { skyBg(g, '#0a1230', '#24396b'); const R = rng(3); for (let i = 0; i < 34; i++) dot(g, R() * 240, R() * 70, 0.9, '#fff'); sea(g, 108, '#16294f', '#0a1230'); box(g, 0, 98, 240, 6, '#7f8ca8'); for (const x of [66, 174]) box(g, x - 4, 28, 8, 88, '#c3cde0'); const cab = (x0, x1) => { for (let i = 0; i <= 14; i++) { const k = i / 14, x = x0 + (x1 - x0) * k, y = 32 + 58 * (1 - (2 * k - 1) ** 2); line(g, [[x, y], [x, 98]], 'rgba(195,205,224,.4)', 1); dot(g, x, y, 2, C.gold); dot(g, x, 114 + (y - 32) * 0.3, 1.4, 'rgba(255,224,138,.5)'); } }; cab(66, 174); cab(-42, 66); cab(174, 282); },
  photo_market(g) { skyBg(g, '#ffe2b0', '#ffd08a'); box(g, 0, 22, 70, 100, '#c99a6b'); box(g, 170, 14, 70, 108, '#b98458'); for (const [x, y] of [[20, 44], [46, 44], [190, 40], [216, 40]]) box(g, x - 7, y - 10, 14, 22, '#6b4a33', 7); box(g, 0, 116, 240, 34, '#b89b78'); [[14, '#d8432f'], [92, '#2f8a55'], [168, '#1f6f86']].forEach(([x, c], k) => { for (let i = 0; i < 6; i++) poly(g, [[x + i * 10, 66], [x + 10 + i * 10, 66], [x + 11 + i * 10, 84], [x - 1 + i * 10, 84]], i % 2 ? '#fff' : c); box(g, x + 2, 104, 56, 22, '#8a5a34', 2); for (let i = 0; i < 7; i++) dot(g, x + 8 + i * 7.4, 102, 5, [['#ff9a2e', '#ffb84d'], ['#d8432f', '#7ab648'], ['#ffd23c', '#c0392b']][k][i % 2]); }); },
  photo_planes(g) { skyBg(g, '#6fb7e8', '#dff1fb'); box(g, 0, 122, 240, 28, '#6a7378'); for (let i = 0; i < 6; i++) box(g, 8 + i * 42, 134, 24, 3, '#fff'); g.save(); g.translate(126, 72); g.rotate(-0.28); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 68, 11, 0, 0, TAU); g.fill(); poly(g, [[-62, -4], [-76, -32], [-60, -32], [-40, -6]], '#1f6f86'); poly(g, [[4, 2], [-26, 32], [-12, 32], [30, 4]], '#cfd8dd'); for (let i = 0; i < 9; i++) dot(g, -34 + i * 9, -3, 2, '#3d6b86'); box(g, -4, 14, 16, 8, '#8a979d', 4); g.restore(); },
  photo_port(g) { skyBg(g, '#ffd9a0', '#ffeecb'); sea(g, 126, '#4d8aa0', '#2f6278'); for (const [x, k] of [[50, 1], [120, 1.12], [192, 0.94]]) { const y = 124 - 86 * k; for (const d of [-14, 14]) line(g, [[x + d, 126], [x + d * 0.6, y + 16]], '#c8562b', 5); line(g, [[x - 14, 100], [x + 14, 100]], '#c8562b', 3); line(g, [[x - 8, y + 16], [x + 8, y + 16], [x + 40, y]], '#c8562b', 5); line(g, [[x - 2, y - 6], [x + 38, y]], '#8a3a1c', 2); dot(g, x + 41, y, 5, '#c8562b'); dot(g, x + 42, y - 2, 1.4, '#fff'); } ['#1f6f86', '#d8432f', '#e2a02c', '#2f8a55', '#5a4a9c'].forEach((c, i) => box(g, 6 + i * 47, 114, 42, 14, c, 1)); },
  photo_stadium(g) { skyBg(g, '#1c2c4c', '#3f5d8a'); g.fillStyle = '#dfe6ea'; g.beginPath(); g.ellipse(120, 108, 104, 60, 0, Math.PI, TAU); g.fill(); for (let i = 0; i < 9; i++) box(g, 26 + i * 21.6, 80, 14, 28, '#ffd98a', 3); box(g, 0, 108, 240, 42, '#39434a'); [['#d8432f', 60], ['#3d8fd1', 124], ['#e2a02c', 186]].forEach(([c, x]) => { box(g, x - 22, 120, 44, 11, c, 5); box(g, x - 12, 112, 24, 11, c, 5); dot(g, x - 12, 132, 5, '#15191c'); dot(g, x + 12, 132, 5, '#15191c'); }); for (const x of [40, 200]) { g.globalAlpha = 0.2; poly(g, [[x, 108], [x - 30, 0], [x + 24, 0]], '#fff'); g.globalAlpha = 1; } },
  photo_marina(g) { skyBg(g, '#e0719a', '#ffc27a'); dot(g, 122, 88, 21, '#fff0b8'); sea(g, 90, '#d98a7a', '#5a4a7c'); [[40, 52], [84, 34], [150, 44], [200, 30]].forEach(([x, y]) => { line(g, [[x, 112], [x, y]], '#3a2a3c', 2.5); poly(g, [[x + 3, y + 6], [x + 3, 100], [x + 24, 100]], 'rgba(255,246,230,.9)'); poly(g, [[x - 20, 108], [x + 26, 108], [x + 18, 120], [x - 14, 120]], '#f7efe4'); }); for (let i = 0; i < 6; i++) line(g, [[106 + (i % 2) * 6, 98 + i * 8], [136 + (i % 2) * 6, 98 + i * 8]], 'rgba(255,240,184,.7)', 2); },
  photo_hall(g) { skyBg(g, '#8cc4e8', '#e9f5fb'); box(g, 0, 124, 240, 26, '#c9c0ae'); box(g, 30, 58, 180, 66, '#efe6d2'); poly(g, [[76, 58], [120, 30], [164, 58]], '#e0d3b6'); for (let i = 0; i < 6; i++) box(g, 78 + i * 15.6, 60, 7, 60, '#fffaf0', 2); for (const x of [38, 54, 176, 192]) { box(g, x, 72, 10, 16, '#5d7f93', 1); box(g, x, 98, 10, 16, '#5d7f93', 1); } box(g, 68, 118, 104, 8, '#d6c9ab'); for (const x of [42, 120, 198]) { const y = x === 120 ? 4 : 22; line(g, [[x, y], [x, y + 30]], '#6b6b66', 2); box(g, x - 22, y, 21, 12, x === 120 ? '#1f5563' : '#e2a02c', 1); } },
  photo_racetrack(g) { skyBg(g, '#9ad0ee', '#e6f5fb'); box(g, 0, 58, 240, 92, '#6fae4e'); poly(g, [[0, 150], [0, 112], [130, 66], [240, 62], [240, 82], [160, 96], [120, 150]], '#4d565b'); for (let i = 0; i < 7; i++) poly(g, [[i * 19, 111 - i * 6.6], [i * 19 + 19, 104.4 - i * 6.6], [i * 19 + 19, 109 - i * 6.6], [i * 19, 116 - i * 6.6]], i % 2 ? '#fff' : '#d8432f'); for (let i = 0; i < 5; i++) line(g, [[146 + i * 9, 74 + i * 5], [232, 66 + i * 6]], 'rgba(255,255,255,.75)', 2); g.save(); g.translate(98, 104); g.rotate(-0.24); box(g, -34, -9, 66, 16, '#d8432f', 7); box(g, -12, -19, 26, 14, '#2a3a44', 6); dot(g, -18, 9, 8, '#15191c'); dot(g, 20, 9, 8, '#15191c'); g.restore(); },
  photo_island(g) { skyBg(g, '#a9d9ea', '#f3fbfa'); g.fillStyle = '#6f9a5a'; g.beginPath(); g.ellipse(150, 80, 120, 30, 0, Math.PI, TAU); g.fill(); [[96, '#fff'], [124, '#ffd9a0'], [152, '#cdeefa'], [182, '#ffc2a8']].forEach(([x, c]) => { box(g, x, 60, 22, 22, c); poly(g, [[x - 3, 61], [x + 11, 48], [x + 25, 61]], '#c8562b'); box(g, x + 8, 70, 6, 12, '#4a6a78'); }); sea(g, 82, '#5fb4c4', '#2a7c92'); box(g, 60, 88, 150, 5, '#8a6a48'); [[40, 118, '#d8432f'], [112, 128, '#e2a02c'], [184, 116, '#1f6f86']].forEach(([x, y, c]) => { poly(g, [[x - 28, y - 8], [x + 28, y - 8], [x + 19, y + 6], [x - 20, y + 6]], c); box(g, x - 8, y - 22, 16, 14, '#fff', 2); line(g, [[x + 14, y - 8], [x + 14, y - 30]], '#5a4a3a', 2); }); },
  photo_fire(g) { skyBg(g, '#cfe6ef', '#f4fafc'); box(g, 0, 26, 240, 96, '#d9cbb4'); box(g, 46, 40, 150, 82, '#6d7a80', 3); box(g, 0, 120, 240, 30, '#8f9698'); box(g, 34, 66, 160, 52, '#d2261f', 7); box(g, 34, 92, 160, 6, '#fff'); box(g, 160, 72, 26, 18, '#cdeefa', 3); for (let i = 0; i < 3; i++) box(g, 46 + i * 34, 72, 28, 15, '#b01812', 2); line(g, [[44, 60], [172, 56]], '#e6eaec', 5); for (let i = 0; i < 10; i++) line(g, [[50 + i * 12, 56], [50 + i * 12, 63]], '#9aa5aa', 1.5); box(g, 164, 58, 18, 8, '#3d8fd1', 3); for (const x of [68, 164]) { dot(g, x, 120, 13, '#15191c'); dot(g, x, 120, 5, '#cfd8db'); } },
  photo_radio(g) { skyBg(g, '#3f8fd0', '#cfeaf8'); [[54, 40, 13], [70, 34, 16], [88, 41, 12], [186, 70, 12], [202, 64, 15]].forEach(([x, y, r]) => dot(g, x, y, r, '#fff')); const L = (k) => [88 + 34 * k, 150 - 140 * k], Q = (k) => [160 - 32 * k, 150 - 140 * k]; for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9, c = i % 2 ? '#fff' : '#d2261f'; line(g, [L(a), L(b)], c, 5); line(g, [Q(a), Q(b)], c, 5); line(g, [L(a), Q(b)], c, 2.5); line(g, [Q(a), L(b)], c, 2.5); } waves(g, 125, 14, 12, 3, C.gold, 3); dot(g, 125, 12, 4.5, C.red); },
};
/** תמונה ממוסגרת: state {i או id, on} */
export function photo(g, w, h, s = {}) {
  const p = PHOTOS.find((x) => x.id === s.id) || PHOTOS[(s.i || 0) % PHOTOS.length]; base(g, w, h, 264, 200); box(g, 0, 0, 264, 200, '#4a3324'); box(g, 6, 6, 252, 188, '#fdf9ef');
  g.save(); g.translate(12, 12); g.beginPath(); g.rect(0, 0, 240, 150); g.clip(); if (s.on === false) { box(g, 0, 0, 240, 150, '#e6dcc6'); g.save(); g.globalAlpha = 0.34; SCENE[p.id](g); g.restore(); g.globalAlpha = 0.4; box(g, 0, 0, 240, 150, '#c9a877'); g.globalAlpha = 1; box(g, 92, 54, 56, 38, 'rgba(74,51,36,.62)', 7); box(g, 108, 47, 22, 10, 'rgba(74,51,36,.62)', 4); dot(g, 120, 73, 12, '#efe4cd'); dot(g, 120, 73, 7, 'rgba(74,51,36,.8)'); } else SCENE[p.id](g); g.restore();
  txt(g, s.on === false ? PHOTO_EMPTY : p.name, 132, 179, 20, s.on === false ? '#9a9382' : '#4a3324', { max: 236 }); g.restore();
}

/* ---------- המידות לאטלס (פיקסלים). n — כמה תאים. live — מצויר מחדש בזמן אמת, בקנבס נפרד קטן ולא באטלס ---------- */
export const SIZES = {
  logo: { fn: logo, w: 512, h: 128, n: 1 }, onAirSign: { fn: onAirSign, w: 384, h: 128, n: 2 }, doorSign: { fn: doorSign, w: 192, h: 54, n: 7 },
  certificate: { fn: certificate, w: 360, h: 256, n: 12 }, schedule: { fn: schedule, w: 1024, h: 570, n: 1 }, photo: { fn: photo, w: 198, h: 150, n: 12 },
  quizPoster: { fn: quizPoster, w: 264, h: 192, n: 1 }, recordLabel: { fn: recordLabel, w: 128, h: 128, n: 6 }, shelfLabel: { fn: shelfLabel, w: 192, h: 42, n: 7 }, crateLabel: { fn: crateLabel, w: 192, h: 96, n: 4 }, clockFace: { fn: clockFace, w: 192, h: 192, n: 2 }, stationDial: { fn: stationDial, w: 330, h: 240, n: 1 },
  whiteboard: { fn: whiteboard, w: 504, h: 252, live: 'ideas' }, cardsBoard: { fn: cardsBoard, w: 462, h: 252, live: 'cards' }, greetingCard: { fn: greetingCard, w: 256, h: 200, live: 'rec' },
  nowScreen: { fn: nowScreen, w: 512, h: 290, live: 'now' }, waveScreen: { fn: waveScreen, w: 512, h: 168, live: 'rec' }, vuPair: { fn: vuPair, w: 320, h: 128, live: 'vu' }, techScreen: { fn: techScreen, w: 256, h: 162, live: 'vu' }, phonePanel: { fn: phonePanel, w: 256, h: 134, live: 'phones' }, ticker: { fn: ticker, w: 1024, h: 66, live: 'ticker' },
};

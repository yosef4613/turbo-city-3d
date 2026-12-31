// "המפה של אליקים ויוני" (פרק 9): 14 הציורים של מייסד העיר, הציורים הקטנים של יוני, והמפה הגדולה. קוד טהור: רק ציור על canvas,
// בלי three ובלי מערכות. המצב לא נשמר כאן: ציור נצבע כשהמשימה שלו הושלמה (missions.isDone), והקטנים — בדגל map9_small.
import { isWater } from './terrain.js';

/** הציורים לפי הסדר: המקום על הנייר (מוזז קצת, שלא יעלו זה על זה), הרמז (מה המייסד צייר) והשם שיוני כותב כשמגלים */
export const PICS = [
  { id: 'm43', x: 3080, z: 1080, hint: 'ארגזים קטנים על חוט, ואנשים בפנים', found: 'הרכבל' },
  { id: 'm44', x: 330, z: 1330, hint: 'עץ ששוכב בתוך הים', found: 'אי הדקל' },
  { id: 'm45', x: 3750, z: 2650, hint: 'סוס שהצוואר שלו יצא מהדף', found: 'הספארי' },
  { id: 'm46', x: 2667, z: 3189, hint: 'ארובה, ואנשים שמריחים את האוויר', found: 'מפעל השוקולד' },
  { id: 'm47', x: 1420, z: 1330, hint: 'שני סולמות, וקרש ביניהם', found: 'מגדלי התאומים' },
  { id: 'm48', x: 1950, z: 90, hint: 'רכב עם ארבע רגליים', found: 'האורוות' },
  { id: 'm49', x: 1310, z: 3000, hint: 'בית ארוך שרץ', found: 'רכבת הנמל' },
  { id: 'm50', x: 2330, z: 1560, hint: 'מים עומדים באמצע אגם', found: 'המזרקות' },
  { id: 'm51', x: 3620, z: 520, hint: 'מדרגות שיורדות אל עיגול כחול', found: 'מבצר הצוק' },
  { id: 'm52', x: 430, z: 2560, hint: 'ציפור גדולה, ומעליה דגים', found: 'הנשר' },
  { id: 'm53', x: 900, z: 2420, hint: 'בית עם חלונות עגולים, וגלים מתחת לדלת', found: 'כוכב הים' },
  { id: 'm54', x: 1700, z: 2130, hint: 'בתים בלילה, וכל חלון שמש קטנה', found: 'חברת החשמל' },
  { id: 'm55', x: 1950, z: 760, hint: 'כיסא, ואף אחד לא יושב עליו', found: 'הכיסא' },
  { id: 'm56', x: 1330, z: -900, hint: 'עיגול ריק', found: 'הבית' },
];
/** הציורים הקטנים של יוני: מגיעים, F, והציור נכנס למפה. x, z — המקום בעולם · p — המקום על הנייר, כשצפוף */
export const SMALL = [
  { id: 'museum', x: 2700, z: 1530, name: 'מוזיאון המדע' }, { id: 'expo', x: 3241, z: 3385, name: 'היכל התערוכות' }, { id: 'library', x: 2003, z: 1823, p: [1960, 1480], name: 'הספרייה' },
  { id: 'lookout', x: 2050, z: -762, name: 'מצפה הרכס' }, { id: 'community', x: 1417, z: 2421, p: [1700, 2560], name: 'המתנ״ס' }, { id: 'metal', x: 1289, z: 2468, p: [1200, 2600], name: 'מפעל המתכת' },
  { id: 'ice', x: 1885, z: 3256, name: 'מפעל הגלידה' }, { id: 'baylight', x: 546, z: 1068, name: 'פנס המפרץ' }, { id: 'tech', x: 2270, z: 1914, p: [2800, 1900], name: 'אופק טכנולוגיות' }, { id: 'summit', x: 3433, z: 536, p: [3250, 420], name: 'קפה הפסגה' },
];
/** ציור שהמשימה שלו עוד לא במשחק — לא בדף, לא במפה ולא בספירה */
export function onlyPics(has) { const l = PICS.filter((p) => has(p.id)); if (l.length) PICS.splice(0, PICS.length, ...l); }
export const picOf = (id) => PICS.find((p) => p.id === id) || null;

// ---------- הציורים: יחידות 0–100, קו דיו של זקן שמצייר מהר; צבע — העפרונות של יוני ----------
const C = { red: '#d9482f', blue: '#3b86c8', sky: '#a9d5ee', green: '#5aa148', gold: '#f0b429', brown: '#9a6a3c', grey: '#aab0b5', pink: '#e79ab0', dark: '#3a3f4a', cream: '#fff3cf' };
function pen(g, col) {
  const o = {
    fill(c) { if (col) { g.fillStyle = c; g.fill(); } return o; },
    ink() { g.stroke(); return o; },
    path(pts, close) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); return o; },
    curve(a, ...q) { g.beginPath(); g.moveTo(a[0], a[1]); for (const c of q) (c.length === 4 ? g.quadraticCurveTo(...c) : g.lineTo(...c)); return o; },
    oval(x, y, rx, ry = rx, a0 = 0, a1 = 6.2832) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a0, a1); return o; },
    box(x, y, w, h) { return o.path([[x, y + 0.8], [x + w, y], [x + w - 0.6, y + h], [x + 0.6, y + h - 0.6]], true); },
    wave(x, y, w, n, a = 3) { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) g.quadraticCurveTo(x + w * (i + 0.5) / n, y - a * (i % 2 ? -1 : 1) * 2, x + w * (i + 1) / n, y); return o; },
    man(x, y, h, c = C.blue) { o.oval(x, y - h * 0.86, h * 0.14).fill('#e8bd94').ink(); o.path([[x, y - h * 0.72], [x, y - h * 0.3]]).ink(); if (col) { g.save(); g.lineWidth = h * 0.2; g.strokeStyle = c; o.path([[x, y - h * 0.68], [x, y - h * 0.32]]).ink(); g.restore(); } o.path([[x - h * 0.2, y - h * 0.5], [x + h * 0.2, y - h * 0.54]]).ink(); o.path([[x - h * 0.14, y], [x, y - h * 0.3], [x + h * 0.14, y]]).ink(); return o; },
  };
  return o;
}
const ART = {
  m43(p) { p.curve([4, 22], [50, 40, 96, 16]).ink(); for (const [x, y, c] of [[24, 29, C.red], [54, 32, C.gold], [80, 24, C.blue]]) { p.path([[x, y], [x, y + 9]]).ink(); p.box(x - 8, y + 9, 16, 14).fill(c).ink(); p.oval(x - 3, y + 15, 2.4).fill(C.cream).ink(); p.oval(x + 3, y + 15, 2.4).fill(C.cream).ink(); } p.path([[2, 92], [28, 62], [46, 84], [70, 56], [98, 92]]).fill(C.green).ink(); },
  m44(p) { p.wave(4, 30, 92, 7).ink(); p.wave(8, 88, 84, 6).ink(); p.oval(48, 60, 42, 24).fill(C.sky).ink(); p.path([[82, 60], [24, 60]]).ink(); for (let i = 0; i < 6; i++) { const x = 30 + i * 8; p.curve([x + 6, 60], [x, 50, x - 5, 44]).ink(); p.curve([x + 6, 60], [x, 70, x - 5, 76]).ink(); } p.oval(18, 60, 3).fill(C.green).ink(); },
  m45(p) { p.oval(60, 62, 20, 11).fill(C.gold).ink(); p.path([[44, 57], [30, -4], [38, -4], [54, 53]]).fill(C.gold).ink(); for (const x of [46, 54, 66, 75]) p.path([[x, 71], [x + 1, 94]]).ink(); p.curve([80, 58], [88, 64, 86, 76]).ink(); for (const [x, y] of [[56, 60], [66, 65], [70, 57], [44, 40], [40, 22]]) p.oval(x, y, 3, 2.4).fill(C.brown).ink(); p.path([[4, 94], [96, 94]]).ink(); },
  m46(p) { p.box(26, 48, 52, 42).fill(C.red).ink(); p.box(60, 20, 11, 28).fill(C.brown).ink(); p.curve([65, 16], [54, 8, 66, 4], [78, 0, 72, -4]).ink(); p.box(46, 66, 12, 24).fill(C.brown).ink(); p.box(32, 56, 9, 9).fill(C.gold).ink(); p.man(12, 92, 26, C.green); p.man(88, 92, 26, C.blue); p.curve([16, 66], [24, 60, 20, 52]).ink(); },
  m47(p) { for (const x of [16, 66]) { p.box(x, 8, 18, 84).fill(C.sky).ink(); for (let y = 18; y < 90; y += 10) p.path([[x, y], [x + 18, y]]).ink(); } p.box(34, 40, 32, 6).fill(C.brown).ink(); p.man(50, 40, 17, C.red); },
  m48(p) { p.box(20, 40, 52, 22).fill(C.brown).ink(); p.path([[72, 44], [86, 22], [96, 28], [82, 58]]).fill(C.brown).ink(); for (const x of [26, 38, 56, 68]) { p.path([[x, 62], [x - 2, 88]]).ink(); p.oval(x - 2, 91, 4).ink(); } p.curve([20, 44], [8, 50, 10, 66]).ink(); p.path([[86, 22], [84, 14], [90, 20]]).ink(); p.oval(88, 31, 1.4).ink(); },
  m49(p) { for (const [x, c] of [[4, C.red], [35, C.gold], [66, C.blue]]) { p.box(x, 42, 27, 26).fill(c).ink(); p.box(x + 5, 48, 7, 8).fill(C.cream).ink(); p.box(x + 15, 48, 7, 8).fill(C.cream).ink(); p.oval(x + 7, 72, 5).fill(C.grey).ink(); p.oval(x + 20, 72, 5).fill(C.grey).ink(); } p.path([[31, 60], [35, 60]]).ink(); p.path([[62, 60], [66, 60]]).ink(); p.path([[0, 78], [100, 78]]).ink(); p.box(78, 30, 8, 12).fill(C.dark).ink(); p.curve([82, 26], [70, 18, 78, 10], [60, 8, 56, 14]).ink(); },
  m50(p) { p.oval(50, 80, 44, 12).fill(C.sky).ink(); for (const [x, h] of [[20, 34], [35, 56], [50, 74], [65, 56], [80, 34]]) { p.path([[x, 80], [x, 80 - h]]).ink(); p.curve([x, 80 - h], [x - 7, 78 - h, x - 8, 92 - h]).ink(); p.curve([x, 80 - h], [x + 7, 78 - h, x + 8, 92 - h]).ink(); } },
  m51(p) { for (let i = 0; i < 8; i++) p.path([[8 + i * 8, 14 + i * 8], [16 + i * 8, 14 + i * 8], [16 + i * 8, 22 + i * 8]]).ink(); p.path([[8, 14], [8, 90], [94, 90], [94, 40]]).ink(); p.oval(74, 82, 17, 7).fill(C.blue).ink(); p.path([[88, 6], [76, 74]]).ink(); p.path([[94, 10], [82, 74]]).ink(); },
  m52(p) { p.path([[28, 92], [32, 60], [42, 46], [58, 46], [68, 60], [72, 92]], true).fill(C.grey).ink(); p.oval(50, 40, 11).fill(C.grey).ink(); p.path([[60, 37], [72, 42], [60, 45]]).fill(C.gold).ink(); p.oval(53, 38, 1.5).ink(); p.curve([34, 60], [44, 72, 40, 90]).ink(); p.curve([66, 60], [56, 72, 60, 90]).ink(); for (const [x, y, c] of [[20, 14, C.red], [52, 10, C.gold], [80, 20, C.pink]]) { p.oval(x, y, 7, 4).fill(c).ink(); p.path([[x - 7, y], [x - 13, y - 4], [x - 13, y + 4]], true).fill(c).ink(); } },
  m53(p) { p.path([[8, 56], [92, 56], [80, 80], [20, 80]], true).fill(C.blue).ink(); p.box(26, 36, 48, 20).fill(C.cream).ink(); for (const x of [34, 50, 66]) p.oval(x, 46, 4.4).fill(C.sky).ink(); for (const x of [30, 44, 58, 72]) p.oval(x, 67, 3.4).fill(C.cream).ink(); p.box(46, 18, 10, 18).fill(C.red).ink(); p.wave(0, 86, 100, 8).ink(); },
  m54(p, g, col) { if (col) { g.fillStyle = '#27385c'; g.fillRect(2, 6, 96, 84); } for (const [x, y, w] of [[8, 42, 22], [36, 24, 26], [68, 50, 24]]) { p.box(x, y, w, 90 - y).fill('#5a6b8c').ink(); for (let a = x + 4; a < x + w - 5; a += 9) for (let b = y + 6; b < 84; b += 12) { p.oval(a + 2.5, b + 2.5, 3).fill(C.gold).ink(); for (let k = 0; k < 4; k++) { const q = k * 1.57 + 0.78; p.path([[a + 2.5 + Math.cos(q) * 3.6, b + 2.5 + Math.sin(q) * 3.6], [a + 2.5 + Math.cos(q) * 5, b + 2.5 + Math.sin(q) * 5]]).ink(); } } } },
  m55(p) { p.box(34, 10, 34, 40).fill(C.brown).ink(); p.path([[44, 12], [44, 48]]).ink(); p.path([[58, 12], [58, 48]]).ink(); p.path([[34, 50], [68, 50], [76, 60], [28, 60]], true).fill(C.gold).ink(); p.path([[30, 60], [28, 92]]).ink(); p.path([[74, 60], [76, 92]]).ink(); p.path([[40, 60], [41, 84]]).ink(); p.path([[64, 60], [63, 84]]).ink(); },
  m56(p, g, col) { p.oval(50, 50, 40).ink(); if (!col) return; p.box(34, 32, 32, 46).fill(C.blue).ink(); p.path([[34, 32], [22, 38], [22, 84], [34, 78]], true).fill(C.blue).ink(); g.fillStyle = 'rgba(240,180,41,.55)'; p.path([[36, 78], [64, 78], [82, 88], [18, 88]], true); g.fill(); p.box(38, 36, 25, 42).fill(C.gold).ink(); },
  museum(p) { p.oval(50, 70, 40, 40, 3.1416, 6.2832).fill(C.sky).ink(); p.path([[8, 70], [92, 70]]).ink(); p.oval(50, 46, 7).fill(C.gold).ink(); p.oval(50, 46, 20, 7).ink(); },
  expo(p) { p.path([[16, 62], [26, 46], [62, 46], [76, 60], [90, 64], [90, 76], [12, 76]], true).fill(C.red).ink(); p.oval(30, 77, 8).fill(C.dark).ink(); p.oval(72, 77, 8).fill(C.dark).ink(); },
  library(p) { for (const [x, h, c] of [[16, 60, C.red], [32, 52, C.gold], [46, 66, C.green], [62, 56, C.blue]]) p.box(x, 90 - h, 13, h).fill(c).ink(); p.path([[8, 90], [92, 90]]).ink(); },
  lookout(p) { p.path([[2, 90], [30, 40], [48, 66], [68, 24], [98, 90]], true).fill(C.green).ink(); p.man(68, 26, 20, C.red); },
  community(p) { p.curve([32, 90], [18, 60, 40, 44], [30, 34, 34, 26], [66, 26], [70, 34, 60, 44], [82, 60, 68, 90], [32, 90]).fill(C.pink).ink(); p.wave(34, 62, 32, 4, 2).ink(); },
  metal(p) { p.path([[14, 40], [70, 40], [86, 48], [60, 58], [60, 76], [74, 88], [26, 88], [40, 76], [40, 56], [22, 52]], true).fill(C.grey).ink(); p.path([[52, 30], [60, 12]]).ink(); p.path([[64, 32], [80, 20]]).ink(); p.path([[42, 30], [36, 14]]).ink(); },
  ice(p) { p.path([[34, 50], [66, 50], [50, 94]], true).fill(C.gold).ink(); p.oval(42, 40, 12).fill(C.pink).ink(); p.oval(58, 40, 12).fill(C.cream).ink(); p.oval(50, 24, 12).fill(C.brown).ink(); },
  baylight(p) { p.path([[38, 90], [44, 30], [58, 30], [64, 90]], true).fill(C.red).ink(); p.box(43, 16, 16, 14).fill(C.gold).ink(); p.path([[62, 20], [96, 8]]).ink(); p.path([[62, 27], [96, 34]]).ink(); p.wave(4, 92, 92, 7).ink(); },
  tech(p) { p.box(30, 34, 40, 34).fill(C.grey).ink(); p.oval(42, 48, 5).fill(C.sky).ink(); p.oval(58, 48, 5).fill(C.sky).ink(); p.path([[40, 60], [60, 60]]).ink(); p.path([[50, 34], [50, 18]]).ink(); p.oval(50, 15, 3).fill(C.red).ink(); p.path([[30, 50], [16, 64]]).ink(); p.path([[70, 50], [84, 36]]).ink(); },
  summit(p) { p.curve([26, 44], [28, 82, 50, 82], [72, 82, 74, 44], [26, 44]).fill(C.cream).ink(); p.oval(78, 56, 9).ink(); for (const x of [40, 52, 64]) p.curve([x, 38], [x - 6, 28, x, 22], [x + 6, 14, x, 8]).ink(); },
};
/** ציור אחד במלבן (x, y) בגודל s. color — הצבעים של יוני; בלי — דיו בלבד */
export function sketch(g, id, x, y, s, { color = false, ink = '#3b3026' } = {}) {
  if (!ART[id]) return; g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineWidth = 2.1; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = ink; ART[id](pen(g, color), g, color); g.restore();
}

// ---------- נייר ----------
function paper(g, w, h, a, b) {
  const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(120,84,40,.05)'; for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * w * 0.018, 0, 7); g.fill(); }
}
const text = (g, t, x, y, px, c, al = 'center') => { g.save(); g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `700 ${px}px Heebo, Assistant, sans-serif`; g.fillText(t, x, y); g.restore(); };
/** הדף של המייסד: 14 ציורים בדיו. done — מה שהתגלה (בצבע, עם שם); open — מה שאפשר לבדוק עכשיו (מסגרת). מחזיר את התיבות: [{id, x, y, w, h}] */
export function drawPage(g, w, h, { done = new Set(), open = [], pick = null } = {}) {
  paper(g, w, h, '#f3e7c8', '#dcc79a'); const cols = 5, cw = w / (cols + 0.4), ch = h / 3.24, out = [], s = Math.min(cw * 0.78, ch * 0.66);
  PICS.forEach((p, i) => {
    const row = (i / cols) | 0, n = Math.min(cols, PICS.length - row * cols), k = i - row * cols, x = w - (k + 0.2 + (cols - n) / 2) * cw - cw + (i % 3 - 1) * cw * 0.02, y = row * ch + ch * 0.1 + (i % 2) * ch * 0.05, d = done.has(p.id), o = open.includes(p.id);
    if (o) { g.save(); g.strokeStyle = pick === p.id ? '#d9482f' : '#b98a2e'; g.lineWidth = pick === p.id ? 4 : 2.5; g.setLineDash(pick === p.id ? [] : [9, 7]); g.strokeRect(x + cw * 0.03, y - ch * 0.02, cw * 0.94, ch * 0.92); g.restore(); }
    g.save(); g.globalAlpha = d || o ? 1 : 0.55; sketch(g, p.id, x + (cw - s) / 2, y + ch * 0.02, s, { color: d }); g.restore();
    if (d) text(g, p.found, x + cw / 2, y + ch * 0.79, Math.max(11, ch * 0.095), '#a5341f'); else if (o) { g.save(); g.fillStyle = '#d9482f'; g.beginPath(); g.arc(x + cw * 0.9, y + ch * 0.07, ch * 0.07, 0, 7); g.fill(); g.restore(); text(g, String(open.indexOf(p.id) + 1), x + cw * 0.9, y + ch * 0.075, ch * 0.09, '#fff'); }
    out.push({ id: p.id, x, y, w: cw, h: ch * 0.95 });
  });
  return out;
}
// ---------- המפה הגדולה ----------
const B = { x0: 0, z0: -1150, x1: 4050, z1: 3750 }; // תחום המפה בעולם
export const MAP_ASPECT = (B.x1 - B.x0) / (B.z1 - B.z0);
let sea = null; // תמונת הים, פעם אחת
function seaMask() {
  if (sea) return sea; const W = 162, H = 196, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = B.x0 + (i + 0.5) / W * (B.x1 - B.x0), z = B.z0 + (j + 0.5) / H * (B.z1 - B.z0), k = (j * W + i) * 4; if (isWater(x, z)) { im.data[k] = 120; im.data[k + 1] = 178; im.data[k + 2] = 208; im.data[k + 3] = 235; } }
  g.putImageData(im, 0, 0); return (sea = c);
}
/** המפה שעל קיר המוסך: done — המשימות שהושלמו, small — הציורים הקטנים (Set) */
export function drawMap(g, w, h, { done = new Set(), small = new Set(), title = true } = {}) {
  paper(g, w, h, '#fbf4e0', '#efe2bf'); g.imageSmoothingEnabled = true; g.drawImage(seaMask(), 0, 0, w, h); const X = (x) => (x - B.x0) / (B.x1 - B.x0) * w, Z = (z) => (z - B.z0) / (B.z1 - B.z0) * h, u = w / 100;
  g.save(); g.strokeStyle = 'rgba(150,104,58,.55)'; g.lineWidth = u * 0.55; g.setLineDash([u * 1.6, u * 1.1]); g.beginPath(); g.ellipse(X(2180), Z(1830), X(3400) - X(2180), Z(3250) - Z(1830), 0, 0, 7); g.moveTo(X(2050), Z(420)); g.bezierCurveTo(X(2300), Z(0), X(1700), Z(-400), X(1390), Z(-880)); g.stroke(); g.restore(); // הטבעת, והדרך צפונה
  g.save(); g.strokeStyle = '#7f9a5a'; g.lineWidth = u * 0.4; g.lineCap = 'round'; for (const [x, z] of [[1100, -500], [1300, -350], [2400, -300], [2600, -600], [900, -800], [3300, 200], [3650, 350]]) { g.beginPath(); g.moveTo(X(x) - u * 2, Z(z)); g.lineTo(X(x), Z(z) - u * 2.6); g.lineTo(X(x) + u * 2, Z(z)); g.stroke(); } g.restore();
  for (const p of SMALL) if (small.has(p.id)) { const [a, b] = p.p || [p.x, p.z]; sketch(g, p.id, X(a) - u * 3, Z(b) - u * 3, u * 6, { color: true }); }
  for (const p of PICS) { const d = done.has(p.id), s = u * (d ? 12 : 7); if (d) { sketch(g, p.id, X(p.x) - s / 2, Z(p.z) - s / 2, s, { color: true }); text(g, p.found, X(p.x), Z(p.z) + s * 0.58, u * 2, '#6b3a1d'); } else { g.save(); g.strokeStyle = 'rgba(107,58,29,.5)'; g.lineWidth = u * 0.3; g.setLineDash([u * 0.8, u * 0.7]); g.beginPath(); g.arc(X(p.x), Z(p.z), s * 0.42, 0, 7); g.stroke(); g.restore(); text(g, '?', X(p.x), Z(p.z), u * 3, 'rgba(107,58,29,.6)'); } }
  if (title) { text(g, 'המפה של אליקים ויוני', X(2700), Z(-980), u * 4.6, '#8a3a22'); }
}

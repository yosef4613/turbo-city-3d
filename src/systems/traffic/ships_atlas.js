// תנועה — האטלס של האוניות (סבב 4): חומר אחד לכל הצי, והכול מצויר בקוד: שמות, דגל, אורות, מכולות, הסמל של המשחק לארובה,
// ורצועות "trim" שחוזרות לרוחב (קומות מגורים עם חלונות, גשר פיקוד, מרפסות, מעקה, פח גלי של מכולות, סיפון) וציור הדופן של כל
// אונייה (לוחות פלדה, פס, צבע תחתית, נזילות חלודה, כיתוב גדול). מפת הזוהר (חלונות מוארים בלילה) — אותן קואורדינטות בחצי רזולוציה.
// 1024×2560 (צבע) + 512×1280 (זוהר).
import * as THREE from 'three';
import { createPatcher } from './airport/tex_patch.js';

export const CARGO_BRANDS = [
  { id: 'boxline', he: 'בוקסליין', en: 'BOXLINE', c: '#164f89' },
  { id: 'crateway', he: 'קרייטווי', en: 'CRATEWAY', c: '#c66723' },
  { id: 'pelicarga', he: 'פליקרגו', en: 'PELICARGA', c: '#075a62' },
  { id: 'swiftpak', he: 'סוויפטפאק', en: 'SWIFTPAK', c: '#ce293c' },
];
const FONT = "'Heebo','Arial Hebrew','Noto Sans Hebrew',Arial,sans-serif";
const W = 1024, H = 2560; // r5-port: ‏512 שורות נוספות למטה — דפנות (עוד 2 גדולות ו-4 קטנות) ועוד 6 שמות
// UV של מלבן באטלס (פיקסלים, y מלמעלה): [u0, v0 (למטה), u1, v1 (למעלה)]
const R = (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
// הרצועות: y, גובה בפיקסלים, וכמה מטרים יש ב-1024 פיקסלים לרוחב (m)
export const TRIM = {
  house: { y: 898, h: 92, m: 32 },   // קומת מגורים 2.8 מ': חלונות בודדים, דלתות, צל מתחת לסיפון שמעל
  bridge: { y: 994, h: 92, m: 28 },  // גשר פיקוד 3 מ': פס חלונות גדול
  balc: { y: 1090, h: 92, m: 38 },   // מרפסות של אוניית נוסעים 3 מ'
  prom: { y: 1186, h: 60, m: 40 },   // חלונות פנורמה (סלון, מעבורת)
  rail: { y: 1250, h: 44, m: 24 },   // מעקה 1.1 מ' (שקוף בין המוטות — alphaTest)
  deck: { y: 1362, h: 60, m: 24 },   // סיפון: לוחות, ריתוכים, כתמים
};
export const trimUV = (t) => { const r = TRIM[t]; return [1 - (r.y + r.h - 1) / H, 1 - (r.y + 1) / H, r.m]; }; // [v למטה, v למעלה, מטרים ליחידת u]
// כמה חלק הזכוכית מגובה הקומה (לשכבה הרחוקה, שמציירת פס חלונות פשוט)
export const TRIM_WIN = { house: [0.36, 0.66], bridge: [0.36, 0.82], balc: [0.3, 0.86], prom: [0.24, 0.78] };

let _seed = 1;
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };

// getRenderer — הלוגואים שמגיעים תוך כדי משחק עולים לכרטיס ברצועות (pump בכל פריים); בלעדיו (בדיקות) — העלאה מלאה
export function createShipAtlas({ getRenderer = null } = {}) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const em = document.createElement('canvas'); em.width = W / 2; em.height = H / 2;
  // קנבס בזיכרון הרגיל: העלאה חלקית לא קוראת אותו בחזרה מהכרטיס
  const g = cv.getContext('2d', { willReadFrequently: true }), ge = em.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  ge.setTransform(0.5, 0, 0, 0.5, 0, 0); // אותן קואורדינטות כמו g
  _seed = 4177;
  const names = new Map();
  const box = (c, x, y, w, h, st) => { c.fillStyle = st; c.fillRect(x, y, w, h); };
  const vgrad = (c, x, y, w, h, stops) => { const q = c.createLinearGradient(0, y, 0, y + h); for (const [t, k] of stops) q.addColorStop(t, k); c.fillStyle = q; c.fillRect(x, y, w, h); };

  // ---------- דגל ישראל ----------
  {
    const x = 0, y = 512, w = 128, h = 88;
    box(g, x, y, w, h, '#ffffff');
    g.fillStyle = '#0038b8'; g.fillRect(x, y + 9, w, 13); g.fillRect(x, y + h - 22, w, 13);
    g.strokeStyle = '#0038b8'; g.lineWidth = 4;
    const cx = x + w / 2, cy = y + h / 2, r = 17;
    for (const a0 of [-Math.PI / 2, Math.PI / 2]) {
      g.beginPath();
      for (let k = 0; k < 3; k++) { const a = a0 + (k * Math.PI * 2) / 3; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.stroke();
    }
  }
  // ---------- אורות ניווט ----------
  const LAMP = { red: '#ff2a1a', green: '#20ff60', white: '#fff6dc', amber: '#ffb020' };
  const lampUV = {};
  Object.keys(LAMP).forEach((k, i) => {
    const x = 128 + i * 64, y = 512;
    for (const c of [g, ge]) {
      const gr = c.createRadialGradient(x + 32, y + 32, 2, x + 32, y + 32, 31);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, LAMP[k]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(x, y, 64, 64);
    }
    lampUV[k] = R(x + 6, y + 6, 52, 52);
  });
  // פנס כחול מהבהב (משטרה, כיבוי), ומנחת מסוקים של היאכטה
  for (const c of [g, ge]) { const gr = c.createRadialGradient(160, 608, 3, 160, 608, 31); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#8fc4ff'); gr.addColorStop(0.55, '#1f6bff'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(128, 576, 64, 64); }
  lampUV.blue = R(134, 582, 52, 52);
  box(g, 192, 576, 64, 64, '#3f5f52'); g.strokeStyle = '#f2f2ee'; g.lineWidth = 4; g.beginPath(); g.arc(224, 608, 26, 0, 7); g.stroke(); box(g, 212, 594, 5, 28, '#f2f2ee'); box(g, 231, 594, 5, 28, '#f2f2ee'); box(g, 214, 605, 20, 5, '#f2f2ee');
  // r9-planes: תאים ליאכטות (ships_yacht_q.js) — שמשה במסגרת (המסגרת הלבנה היא העמוד בין שתי שמשות) ומי ג'קוזי
  {
    const x = 256, y = 576;
    for (const m of [0, 1]) { // שתי שמשות: 0 — חלקה עם רמז לפנים, 1 — עם ברק אלכסוני
      const X = x + m * 64; box(g, X, y, 64, 64, '#f4f6f6'); box(g, X + 3, y + 3, 58, 58, '#1b232b');
      vgrad(g, X + 5, y + 6, 54, 52, [[0, '#9cc3d8'], [0.22, '#6590aa'], [0.5, '#3a5f7a'], [0.8, '#22394b'], [1, '#2f4b5d']]);
      box(g, X + 5, y + 40, 54, 2, 'rgba(12,20,28,0.5)');
      if (m) { g.fillStyle = 'rgba(255,255,255,0.17)'; g.beginPath(); g.moveTo(X + 34, y + 6); g.lineTo(X + 54, y + 6); g.lineTo(X + 28, y + 58); g.lineTo(X + 8, y + 58); g.fill(); } else box(g, X + 40, y + 6, 12, 52, 'rgba(226,218,200,0.09)');
      vgrad(ge, X + 5, y + 6, 54, 52, [[0, '#d9a865'], [0.7, '#a87840'], [1, '#5a3d20']]);
    }
    const ball = (c, X, r, st) => { c.fillStyle = st; c.beginPath(); c.arc(X, y + 32, r, 0, 7); c.fill(); };
    ball(g, 480, 31, '#eef1f1'); { const q = g.createRadialGradient(480, y + 32, 3, 480, y + 32, 27); q.addColorStop(0, '#c6f2f4'); q.addColorStop(0.5, '#58c3d2'); q.addColorStop(1, '#2592ae'); ball(g, 480, 26, q); } for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 4 + (k * 7) % 19; box(g, 480 + Math.cos(a) * r, y + 32 + Math.sin(a) * r, 3, 2, 'rgba(255,255,255,0.75)'); }
  }
  box(g, 448, 512, 64, 64, '#ffffff'); // תא לבן: חלקים בצבע קודקודים בלבד
  // תא חלון: זכוכית עם השתקפות שמיים; בזוהר — אור חם
  vgrad(g, 384, 512, 64, 64, [[0, '#7f9fb8'], [0.45, '#34495c'], [1, '#1d2b38']]);
  box(ge, 384, 512, 64, 64, '#c89a58');
  // "PILOT" — לסירת הנתב
  g.clearRect(512, 512, 256, 64); box(g, 512, 512, 256, 64, 'rgba(60,72,82,0.34)');
  g.font = `900 46px ${FONT}`; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PILOT', 640, 546);
  // צמיג (מגן צד) וגלגל הצלה — עיגולים עם רקע שקוף
  {
    const ring = (x, y, r, w, col, hi) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = w * 0.3; g.strokeStyle = hi; g.beginPath(); g.arc(x - 1, y - 2, r, 3.4, 5.6); g.stroke(); };
    ring(544, 608, 20, 17, '#24282c', '#59626a');
    ring(608, 608, 21, 15, '#f0641e', '#ff9a5c');
    g.lineWidth = 15; g.strokeStyle = '#ffffff';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(608, 608, 21, k * Math.PI / 2 - 0.22, k * Math.PI / 2 + 0.22); g.stroke(); }
  }
  // דלתות של מכולה (קצה): ארבעה מוטות נעילה, ידיות, מסגרת
  {
    const x = 640, y = 576;
    box(g, x, y, 64, 64, '#d9d9d9');
    for (const k of [10, 22, 40, 52]) { box(g, x + k, y + 5, 3, 54, '#8d8d8d'); box(g, x + k + 3, y + 5, 1, 54, '#ffffff'); box(g, x + k - 2, y + 36, 7, 4, '#6d6d6d'); }
    box(g, x + 31, y + 4, 2, 56, '#5a5a5a');
    g.strokeStyle = '#6e6e6e'; g.lineWidth = 7; g.strokeRect(x + 2, y + 2, 60, 60);
    box(g, x + 36, y + 10, 18, 8, '#f6f6f6');
  }
  // ---------- הסמל של המשחק לארובה: עיגול זהב וכחול עם "T" לבן מהיר ----------
  {
    const cx = 832, cy = 576;
    g.save(); g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.fillStyle = '#f4b62c'; g.fill();
    g.beginPath(); g.arc(cx, cy, 50, 0, 7); g.fillStyle = '#12305c'; g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (const [i, p] of [[-34, -32], [40, -32], [35, -15], [12, -15], [0, 36], [-19, 36], [-8, -15], [-38, -15]].entries()) g[i ? 'lineTo' : 'moveTo'](cx + p[0], cy + p[1]);
    g.fill();
    g.fillStyle = '#f4b62c';
    for (const [x, y, w] of [[-36, -4, 24], [-32, 8, 18], [-28, 20, 12]]) g.fillRect(cx + x, cy + y, w, 5);
    g.restore();
  }
  // סמל גלים (אוניית הנוסעים והמעבורת)
  {
    const cx = 960, cy = 576;
    g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, 53, 0, 7); g.clip();
    box(g, cx - 60, cy - 60, 120, 120, '#f4b62c');
    for (const [dy, c] of [[-8, '#2f8fd0'], [12, '#1f6fb0'], [32, '#12305c']]) {
      g.fillStyle = c; g.beginPath(); g.moveTo(cx - 60, cy + 60);
      for (let k = -60; k <= 60; k += 4) g.lineTo(cx + k, cy + dy + Math.sin(k * 0.105 + dy) * 7);
      g.lineTo(cx + 60, cy + 60); g.fill();
    }
    g.restore();
  }

  // ---------- צד של מכולה לכל חברה ----------
  const brandUV = [];
  function paintBrand(c, b, x, y, logo) {
    box(c, x, y, 512, 128, b.c);
    // גלי פח: צל ואור לכל צלע
    for (let k = 10; k < 502; k += 16) { box(c, x + k, y + 8, 6, 112, 'rgba(0,0,0,0.20)'); box(c, x + k + 6, y + 8, 3, 112, 'rgba(255,255,255,0.16)'); }
    if (logo) {
      box(c, x + 18, y + 14, 100, 100, '#ffffff');
      try { logo(c, x + 22, y + 18, 92, 92); } catch { /* מתעלמים */ }
    }
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tx = logo ? x + 312 : x + 256;
    c.font = `900 56px ${FONT}`; c.fillText(b.en, tx, y + 52, logo ? 360 : 470);
    c.font = `700 26px ${FONT}`; c.direction = 'rtl'; c.fillText(b.he, tx, y + 98); c.direction = 'ltr';
    // מסגרת: קורות, עמודי פינה ויציקות
    c.strokeStyle = 'rgba(0,0,0,0.42)'; c.lineWidth = 8; c.strokeRect(x + 4, y + 4, 504, 120);
    for (const [px, py] of [[0, 0], [498, 0], [0, 114], [498, 114]]) box(c, x + px, y + py, 14, 14, 'rgba(0,0,0,0.5)');
  }
  CARGO_BRANDS.forEach((b, i) => { const x = (i % 2) * 512, y = 640 + Math.floor(i / 2) * 128; paintBrand(g, b, x, y, null); brandUV.push(R(x + 1, y + 1, 510, 126)); });

  // ---------- רצועות ----------
  const T = TRIM;
  const PAD = 3; // הרצועה נמרחת מעט למעלה ולמטה (מיפמאפ)
  // חלון: מסגרת, זכוכית עם השתקפות, ואולי אור בלילה
  const win = (x, y, w, h, lit, frame = '#c3cbd1') => {
    box(g, x - 2, y - 2, w + 4, h + 4, frame);
    vgrad(g, x, y, w, h, [[0, '#6f8da6'], [0.35, '#33485b'], [1, '#16222e']]);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(x + w * 0.5, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.35, y + h); g.lineTo(x + w * 0.05, y + h); g.fill();
    if (lit) { vgrad(ge, x, y, w, h, [[0, lit], [1, 'rgba(120,80,35,1)']]); }
  };
  const WARM = ['#ffd9a0', '#ffc676', '#fff0cf', '#e8b06a'];
  const litP = (p) => (rnd() < p ? WARM[Math.floor(rnd() * WARM.length)] : null);
  {
    const { y, h } = T.house;
    box(g, 0, y - PAD, W, h + PAD * 2, '#fbfbf8');
    vgrad(g, 0, y - PAD, W, 26, [[0, 'rgba(24,38,58,0.55)'], [1, 'rgba(24,38,58,0)']]);
    vgrad(g, 0, y + h - 16, W, 16 + PAD, [[0, 'rgba(40,50,60,0)'], [1, 'rgba(40,50,60,0.35)']]);
    for (let i = 0; i < 16; i++) {
      const x = i * 64 + 18;
      if (i % 8 === 5) { // דלת פלדה עם אשנב, ומנורה מעליה
        box(g, x - 1, y + 21, 30, 68, '#8e9aa2'); box(g, x + 2, y + 24, 24, 63, '#dfe5e6'); win(x + 8, y + 34, 12, 14, WARM[0]); box(g, x + 21, y + 58, 4, 5, '#59636a');
        const q = ge.createRadialGradient(x + 14, y + 16, 2, x + 14, y + 30, 46); q.addColorStop(0, 'rgba(255,214,150,0.9)'); q.addColorStop(1, 'rgba(255,190,110,0)'); ge.fillStyle = q; ge.fillRect(x - 34, y, 96, h);
      } else {
        win(x, y + 32, 28, 28, litP(0.55));
        if (rnd() < 0.3) vgrad(g, x + 4 + rnd() * 18, y + 63, 3, 24, [[0, 'rgba(150,84,40,0.45)'], [1, 'rgba(150,84,40,0)']]);
      }
    }
  }
  {
    const { y, h } = T.bridge;
    box(g, 0, y - PAD, W, h + PAD * 2, '#fbfbf8');
    vgrad(g, 0, y - PAD, W, 18, [[0, 'rgba(24,38,58,0.5)'], [1, 'rgba(24,38,58,0)']]);
    box(g, 0, y + 14, W, 50, '#2a343d');
    for (let i = 0; i < 20; i++) win(i * 51.2 + 4, y + 17, 43, 44, i % 3 ? 'rgba(150,170,150,0.5)' : 'rgba(255,205,130,0.75)', '#39454f');
    box(g, 0, y + 66, W, 3, '#b9c2c6'); vgrad(g, 0, y + 76, W, 16 + PAD, [[0, 'rgba(40,50,60,0)'], [1, 'rgba(40,50,60,0.3)']]);
  }
  {
    const { y, h } = T.balc; // כל תא: מחיצה, דלת זכוכית עם וילון, צל עמוק, מעקה זכוכית
    box(g, 0, y - PAD, W, h + PAD * 2, '#f7f8f8');
    for (let i = 0; i < 16; i++) {
      const x = i * 64;
      vgrad(g, x + 4, y + 11, 56, 80 + PAD, [[0, '#2c3a49'], [0.3, '#53677a'], [1, '#7d90a0']]);
      const lit = litP(0.6);
      win(x + 12, y + 24, 25, 46, lit, '#e6ecef');
      box(g, x + 41, y + 24, 13, 46, i % 3 ? '#cfd9df' : '#e8dcc4');
      if (lit) vgrad(ge, x + 4, y + 11, 56, 60, [[0, 'rgba(255,200,120,0.35)'], [1, 'rgba(255,190,100,0.12)']]);
      vgrad(g, x + 4, y + 62, 56, 30 + PAD, [[0, '#a9cbe0'], [1, '#5e8cab']]);
      box(g, x + 4, y + 59, 56, 4, '#ffffff'); box(g, x + 31, y + 62, 2, 30, '#d5e4ec');
    }
    vgrad(g, 0, y + 10, W, 12, [[0, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]);
  }
  {
    const { y, h } = T.prom;
    box(g, 0, y - PAD, W, h + PAD * 2, '#fbfbf8');
    vgrad(g, 0, y - PAD, W, 14, [[0, 'rgba(24,38,58,0.45)'], [1, 'rgba(24,38,58,0)']]);
    for (let i = 0; i < 16; i++) win(i * 64 + 6, y + 14, 52, 32, litP(0.85), '#aeb9c1');
  }
  {
    const { y, h } = T.rail;
    g.clearRect(0, y - 4, W, h + 8);
    box(g, 0, y - 4, W, h + 8, 'rgba(235,238,238,0.16)');
    g.fillStyle = '#f4f5f3';
    g.fillRect(0, y - 1, W, 7);
    for (const k of [15, 26, 36]) g.fillRect(0, y + k, W, 4);
    for (let x = 0; x < W; x += 64) g.fillRect(x, y, 6, h);
  }
  {
    // מכולות בלי חברה: [0..256] ו-[256..512] צדדים, [512..768] צד עם חלודה, [768..1024] גג
    const y = 1298, h = 60;
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      box(g, x, y - 1, 256, h + 2, '#e2e2e2');
      if (i < 3) for (let k = 7; k < 250; k += 8) { box(g, x + k, y + 4, 3, h - 8, '#a9a9a9'); box(g, x + k + 3, y + 4, 2, h - 8, '#ffffff'); }
      else for (let k = 6; k < 250; k += 12) { box(g, x + k, y + 4, 5, h - 8, '#c4c4c4'); box(g, x + k + 5, y + 4, 3, h - 8, '#fafafa'); }
      if (i === 0) { box(g, x + 14, y + 12, 46, 9, '#ffffff'); box(g, x + 186, y + 10, 52, 6, '#ffffff'); box(g, x + 200, y + 19, 38, 5, '#ffffff'); }
      if (i === 1) { box(g, x + 78, y + 18, 100, 22, '#ffffff'); for (let k = 0; k < 4; k++) box(g, x + 86 + k * 23, y + 23, 15, 12, '#9a9a9a'); }
      if (i === 2) for (let k = 0; k < 16; k++) vgrad(g, x + 10 + rnd() * 230, y + 6 + rnd() * 20, 2 + rnd() * 6, 28, [[0, 'rgba(120,66,34,0.75)'], [1, 'rgba(120,66,34,0)']]);
      if (i === 3) for (let k = 0; k < 7; k++) box(g, x + rnd() * 200, y + 6 + rnd() * 30, 30, 14, 'rgba(110,84,60,0.18)');
      g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 5; g.strokeRect(x + 2.5, y + 1.5, 251, h - 3);
      for (const [px, py] of [[0, 0], [247, 0], [0, h - 9], [247, h - 9]]) box(g, x + px, y + py, 9, 9, '#4a4a4a');
    }
  }
  {
    const { y, h } = T.deck;
    box(g, 0, y - PAD, W, h + PAD * 2, '#eeeeee');
    for (let k = 0; k < h; k += 7) box(g, 0, y + k, W, 1, 'rgba(0,0,0,0.13)');
    for (let x = 0; x < W; x += 128) box(g, x, y - PAD, 2, h + PAD * 2, 'rgba(0,0,0,0.22)');
    for (let k = 0; k < 26; k++) { const x = rnd() * 960, r = 8 + rnd() * 26; const q = g.createRadialGradient(x + r, y + 30, 1, x + r, y + 30, r); q.addColorStop(0, 'rgba(70,56,44,0.22)'); q.addColorStop(1, 'rgba(70,56,44,0)'); g.fillStyle = q; g.fillRect(x, y - PAD, r * 2, h + PAD * 2); }
  }

  // ---------- ציור הדופן: תא לכל אונייה ----------
  // big — 4 שורות של 1024×112 (אוניות גדולות), small — 8 תאים של 512×44. t=0 קו המים, t=1 שפת הסיפון
  let bigN = 0, smallN = 0;
  const hulls = new Map();
  function hull(key, big, o) {
    if (hulls.has(key)) return hulls.get(key);
    let x, y, w, h;
    if (big && bigN < 6) { x = 0; y = bigN < 4 ? 1424 + bigN * 112 : 2048 + (bigN - 4) * 112; bigN++; w = 1024; h = 112; } else if (!big && smallN < 12) { x = (smallN % 2) * 512; y = (smallN < 8 ? 1872 : 2096) + Math.floor(smallN++ / 2) * 44; w = 512; h = 44; } else return null;
    _seed = 991 + bigN * 77 + smallN * 131;
    const px = w / o.L, py = h / o.fb;
    box(g, x, y, w, h, o.hull);
    // לוחות פלדה: גוון שונה מעט לכל לוח, ותפרים
    const rowsN = big ? 4 : 2, pl = big ? 12 : 6;
    for (let r = 0; r < rowsN; r++) for (let q = 0; q < o.L / pl; q++) box(g, x + q * pl * px, y + (r * h) / rowsN, pl * px, h / rowsN, rnd() < 0.5 ? `rgba(255,255,255,${(rnd() * 0.055).toFixed(3)})` : `rgba(0,0,0,${(rnd() * 0.09).toFixed(3)})`);
    for (let r = 1; r < rowsN; r++) { box(g, x, y + (r * h) / rowsN, w, 1, 'rgba(0,0,0,0.20)'); box(g, x, y + (r * h) / rowsN + 1, w, 1, 'rgba(255,255,255,0.10)'); }
    // אור מלמעלה, כהה ליד המים
    vgrad(g, x, y, w, h, [[0, 'rgba(255,255,255,0.10)'], [0.35, 'rgba(255,255,255,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.24)']]);
    if (o.art) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); o.art(g, x, y, w, h, px, py, FONT); g.restore(); }
    // הפס העליון, וצל דק מתחתיו
    const sh = Math.max(3, o.stripeH * py);
    box(g, x, y, w, sh, o.stripe); box(g, x, y + sh, w, big ? 2 : 1, 'rgba(0,0,0,0.25)');
    // צבע התחתית: אדום, קו לבן דק (מלח), ושכבת אצות על קו המים
    const bh = Math.max(4, o.bootH * py);
    box(g, x, y + h - bh, w, bh, o.boot);
    box(g, x, y + h - bh - (big ? 2 : 1), w, big ? 2 : 1, 'rgba(245,245,240,0.85)');
    vgrad(g, x, y + h - bh * 0.75, w, bh * 0.75, [[0, 'rgba(70,84,48,0)'], [1, 'rgba(58,74,44,0.75)']]);
    // נזילות חלודה מפתחי הניקוז, ופסי מים
    const rust = o.rust == null ? 1 : o.rust;
    const nS = Math.round(((big ? 30 : 13)) * rust);
    for (let k = 0; k < nS; k++) {
      const sx = x + 6 + rnd() * (w - 14), sw = (big ? 1.5 : 1) + rnd() * (big ? 3 : 1.6), len = h * (0.2 + rnd() * 0.5), dk = rnd() < 0.7;
      box(g, sx - 1, y + sh + 2, sw + 2, big ? 3 : 2, 'rgba(20,20,20,0.6)');
      vgrad(g, sx, y + sh + 4, sw, len, dk ? [[0, 'rgba(166,86,38,0.78)'], [0.5, 'rgba(150,78,38,0.38)'], [1, 'rgba(150,78,38,0)']] : [[0, 'rgba(230,232,228,0.35)'], [1, 'rgba(230,232,228,0)']]);
    }
    for (let k = 0; k < nS * 0.7; k++) vgrad(g, x + rnd() * w, y + h - bh - h * 0.12, 3 + rnd() * 12, h * 0.12, [[0, 'rgba(150,84,42,0)'], [1, 'rgba(150,84,42,0.45)']]);
    // סימני שוקע ליד החרטום והירכתיים (סימטרי — כך שני הצדדים נראים נכון)
    if (big) for (const u of [0.05, 0.95]) for (let k = 0; k < 7; k++) box(g, x + u * w - 2, y + h - bh - 6 - k * h * 0.055, big ? 4 : 2, 2, 'rgba(255,255,255,0.9)');
    if (o.after) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); o.after(g, x, y, w, h, px, py, ge); g.restore(); }
    if (tex) { tex.needsUpdate = true; etex.needsUpdate = true; }
    const uv = R(x + 1, y + 1, w - 2, h - 2);
    hulls.set(key, uv);
    return uv;
  }

  let tex = null, etex = null;
  tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = true; tex.wrapS = THREE.RepeatWrapping;
  etex = new THREE.CanvasTexture(em);
  etex.colorSpace = THREE.SRGBColorSpace; etex.wrapS = THREE.RepeatWrapping;
  // ביום הפליטה כמעט כבויה (אחרת החלונות חומים באור יום); בלילה — night()
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.04, alphaTest: 0.45, vertexColors: true, roughness: 0.6, metalness: 0.05 });
  let nameN = 0, logoN = 0, patching = false;
  const patcher = getRenderer ? createPatcher(tex, getRenderer) : null;
  // רק שתי שורות החברות השתנו (1024×256): לא מעלים מחדש את כל האטלס (130 מ"ש בפריים אחד). עוד לא בכרטיס — העלאה מלאה
  function upload() {
    logoN = 0;
    if (patcher && patcher.queue(0, 640, W, 256)) patching = true; else tex.needsUpdate = true;
  }
  return {
    mat, tex, lampUV, brandUV, winUV: [416 / W, 1 - 544 / H], whiteUV: [480 / W, 1 - 544 / H], flagUV: R(2, 514, 124, 84), pilotUV: R(514, 514, 252, 60),
    winRect: R(386, 514, 60, 60), tireUV: R(513, 577, 62, 62), ringUV: R(577, 577, 62, 62), heliUV: R(193, 577, 62, 62), paneUV: [R(257, 577, 62, 62), R(321, 577, 62, 62)], spaUV: R(449, 577, 62, 62), doorUV: R(641, 577, 62, 62), emblemUV: R(769, 513, 126, 126), waveUV: R(897, 513, 126, 126),
    contUV: [0, 1, 2, 3].map((i) => R(i * 256 + 1, 1299, 254, 58)),
    trim: trimUV, hull,
    // תא שם (טקסט עברי, צבע). bg — צבע הדופן: רקע חצי שקוף (נחתך מקרוב), כך שהמיפמאפ של אותיות דקות לא "נאכל" ב-alphaTest מרחוק
    name(text, fg = '#ffffff', bg = null) {
      const key = text + '|' + fg + '|' + bg;
      if (names.has(key)) return names.get(key);
      if (nameN >= 22) return names.values().next().value; // (האטלס מלא — לא דורסים שם קיים)
      const i = nameN++, x = (i % 2) * 512, y = i < 16 ? Math.floor(i / 2) * 64 : 2364 + Math.floor((i - 16) / 2) * 64;
      g.clearRect(x, y, 512, 64);
      if (bg) { const c = new THREE.Color(bg); const q = (v) => Math.round(v * 255); const s = c.getRGB({}, THREE.SRGBColorSpace); box(g, x, y, 512, 64, `rgba(${q(s.r)},${q(s.g)},${q(s.b)},0.34)`); }
      g.font = `900 52px ${FONT}`; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(text, x + 256, y + 34, 500); g.direction = 'ltr';
      if (tex) tex.needsUpdate = true;
      const uv = R(x + 2, y + 2, 508, 60);
      names.set(key, uv);
      return uv;
    },
    // הלוגו האמיתי של חברת המטען (quarry/brands, החלק sign) — נטען מבחוץ, כאן רק מציירים. ההעלאה לכרטיס פעם אחת, אחרי
    // הרביעי (או flush) — לא ארבע פעמים
    drawLogo(i, fn) { const x = (i % 2) * 512, y = 640 + Math.floor(i / 2) * 128; paintBrand(g, CARGO_BRANDS[i], x, y, fn); if (++logoN === CARGO_BRANDS.length) upload(); },
    flush() { if (logoN) upload(); },
    // פעם בפריים: רצועה אחת, ואחרי האחרונה — המיפמפים
    pump() { if (!patching) return; if (patcher.pending()) patcher.pump(); else { patcher.mips(); patching = false; } },
    night(n) { mat.emissiveIntensity = n ? 2.0 : 0.04; },
  };
}

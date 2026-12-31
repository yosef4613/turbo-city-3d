// מדבקות על הרכב (r9-mygarage): איפה יש מקום על הפח (נמדד על הגוף של הדגם עצמו, כולל דגמים חדשים), והציור שלהן (sheet).
// הציור על הרכב — בתוך השיידר של הצבע ושל הזכוכית (materials.js · tcStick): אין רשת נוספת ואין קריאת ציור; רכב בלי מדבקות משלם בדיקה אחת.
// הכול בזיכרון אחד לרכב: קנבס 1024×768, שש משבצות (512×256), כל מדבקה מתוחה על כל המשבצת שלה והיחס חוזר על הפח.
//   המקומות עצמם: sticker_places.js (רץ ב-Worker, עם הבנייה, ולכן בקובץ נפרד בלי קנבס ובלי לוגואים).
//   layout(stk, places) → המשטחים לשיידר · sheet(stk) → { tex, use, drop } · STICKERS — הקטלוג למסך · drawSticker(g, w, h, q)
import * as THREE from 'three';
import { stickerText } from './tune.js';
import { turboLogo, turboEmblem, turboWord, TURBO } from '../../shared/turbo_mark.js';

export const SLOTS = 12, CW = 512, CH = 256;
const SCALE = [0, 0.42, 0.62, 0.84, 1.12];

/** המקומות שיש לדגם, בשמות של המסך: doors — שתי הדלתות יחד */
export const placeList = (P) => (P ? [...(P.doorL && P.doorR ? ['doors'] : []), 'hood', 'doorR', 'doorL', 'fenderR', 'fenderL', 'roof', 'trunk', 'rear'].filter((k) => k === 'doors' || P[k]) : []);

/** המשטחים לשיידר: [{ a: [x, y, z, קוד], b: [u, חצי רוחב], c: [v, חצי גובה] }]. הקוד: 1 + משבצת·2 + (1 בזכוכית) */
export function layout(stk, places) {
  const out = []; if (!stk || !places) return out;
  stk.forEach((q, i) => {
    const d = byId(q.k); if (!d) return; const ar = aspect(q, d);
    for (const p of q.p === 'doors' ? ['doorR', 'doorL'] : [q.p]) {
      const z = places[p]; if (!z || out.length >= SLOTS) continue; const fit = Math.min(z.w, z.h * ar) * SCALE[q.s || 2], hw = fit, hh = fit / ar, dx = (q.x || 0) * Math.max(0, z.w - hw * 0.4), dy = (q.y || 0) * Math.max(0, z.h - hh * 0.4), m = q.p === 'doors' && p === 'doorL' && (d.dir || q.x) ? -1 : 1; // חץ וברק: בשני הצדדים אל החרטום
      out.push({ a: [0, 1, 2].map((k) => z.c[k] + z.u[k] * dx * (q.p === 'doors' && p === 'doorL' ? -1 : 1) + z.v[k] * dy).concat(1 + i * 2 + (p === 'rear' ? 1 : 0)), b: [...z.u, hw * (q.f ? -1 : 1) * (d.dir ? m : 1)], c: [...z.v, hh] });
    }
  });
  return out;
}

// ---------- הקטלוג ----------
const poly = (g, w, h, P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.closePath(); };
const dark = (c, k = 0.5) => { const n = parseInt(c.slice(1), 16), f = (v) => Math.round(v * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }, light = (c, k = 0.45) => { const n = parseInt(c.slice(1), 16), f = (v) => Math.round(v + (255 - v) * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const lum = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }, edge = (c) => (lum(c) > 0.42 ? 'rgba(12,14,18,.92)' : 'rgba(245,246,244,.94)');
const ink = (g, c, w, e = true) => { g.lineJoin = 'round'; if (e) { g.strokeStyle = edge(c); g.lineWidth = w; g.stroke(); } g.fillStyle = c; g.fill(); };
const curve = (g, w, h, s) => { const p = new Path2D(s); g.save(); g.scale(w / 100, h / 100); return p; }; // נתיב ביחידות 0–100
function shape(s, o = {}) { return (g, w, h, c) => { const p = curve(g, w, h, s); g.lineJoin = 'round'; g.strokeStyle = edge(c); g.lineWidth = o.line || 3; if (!o.bare) g.stroke(p); g.fillStyle = c; g.fill(p, o.rule || 'nonzero'); if (o.in) { g.fillStyle = o.tone === 'dark' ? dark(c, 0.55) : light(c, 0.55); g.fill(new Path2D(o.in)); } if (o.cut) { g.fillStyle = edge(c); g.fill(new Path2D(o.cut)); } g.restore(); }; }
const FONT = '"Rubik","Heebo","Arial Hebrew","Arial Black",Arial,"DejaVu Sans",sans-serif';
function word(g, w, h, t, c, { skew = 0, k = 0.8, out = true, weight = 800 } = {}) { g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[א-ת]/.test(t) ? 'rtl' : 'ltr'; let px = h * k; g.font = `${weight} ${px}px ${FONT}`; const m = g.measureText(t).width; if (m > w * 0.9) { px *= (w * 0.9) / m; g.font = `${weight} ${px}px ${FONT}`; } g.translate(w / 2, h * 0.54); if (skew) g.transform(1, 0, -skew, 1, 0, 0); g.lineJoin = 'round'; if (out) { g.strokeStyle = edge(c); g.lineWidth = px * 0.13; g.strokeText(t, 0, 0); } g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); }
const number = (n, st) => (g, w, h, c) => { if (st === 'plate') { g.beginPath(); g.arc(w / 2, h / 2, h * 0.45, 0, 7); g.fillStyle = '#f4f4f0'; g.fill(); g.lineWidth = h * 0.045; g.strokeStyle = c; g.stroke(); word(g, w, h, n, '#14161a', { k: 0.62, out: false, weight: 900 }); } else if (st === 'box') { g.beginPath(); g.roundRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84, h * 0.12); g.fillStyle = c; g.fill(); word(g, w, h, n, lum(c) > 0.42 ? '#14161a' : '#f4f4f0', { k: 0.8, out: false, weight: 900, skew: 0.12 }); } else word(g, w, h, n, c, { k: 0.92, weight: 900, skew: 0.18 }); };
const bars = (L) => (g, w, h, c) => { for (const [y, t, a, k] of L) { g.globalAlpha = 1; g.fillStyle = k === 2 ? light(c, 0.5) : k === 3 ? dark(c, 0.5) : c; poly(g, w, h, [[a[0] + (1 - y) * 0.06, y], [a[1] + (1 - y) * 0.06, y], [a[1] + (1 - y - t) * 0.06, y + t], [a[0] + (1 - y - t) * 0.06, y + t]].map(([x, q]) => [Math.min(0.995, Math.max(0.005, x)), q])); g.fill(); } };
const flame = (tongues, seed) => (g, w, h, c) => { // לשונות אש אחורה, עם ליבה בהירה
  const p = (k, off) => { g.beginPath(); g.moveTo(0, h * (0.5 - 0.46 * k)); let y = 0.5 - 0.46 * k; const st = (0.92 * k) / tongues; for (let i = 0; i < tongues; i++) { const len = (0.55 + 0.42 * Math.abs(Math.sin(seed + i * 2.1))) * k + off; g.bezierCurveTo(w * len * 0.45, h * (y - 0.03), w * len * 0.7, h * (y + st * 0.9), w * Math.min(0.99, len), h * (y + st * 0.25)); g.bezierCurveTo(w * len * 0.72, h * (y + st * 1.1), w * len * 0.4, h * (y + st * 0.7), w * len * 0.32, h * (y + st)); y += st; } g.lineTo(0, h * (0.5 + 0.46 * k)); g.closePath(); };
  p(1, 0); ink(g, c, h * 0.022); p(0.72, 0); g.fillStyle = light(c, 0.42); g.fill(); p(0.42, 0); g.fillStyle = light(c, 0.8); g.fill(); };
const chev = (n, gap = 0.5) => (g, w, h, c) => { const s = 1 / (n + 0.9); for (let i = 0; i < n; i++) { const x = i * s; poly(g, w, h, [[x + s * 0.95, 0.04], [x + s * 0.95 + s * gap, 0.04], [x + s * gap, 0.5], [x + s * 0.95 + s * gap, 0.96], [x + s * 0.95, 0.96], [x + 0.004, 0.5]]); g.globalAlpha = 1 - i * (0.5 / n); g.fillStyle = c; g.fill(); } g.globalAlpha = 1; };
const S = (id, name, cat, ar, draw, o = {}) => ({ id, name, cat, ar, draw, tint: o.tint !== false, dir: !!o.dir, price: o.price || 90, brand: o.brand || null, c: o.c || null });
export const STICKER_CATS = [['bolt', 'ברקים'], ['flame', 'להבות'], ['stripe', 'פסים'], ['num', 'מספרים'], ['arrow', 'חצים'], ['shape', 'צורות'], ['animal', 'חיות'], ['turbo', 'טורבו'], ['biz', 'עסקים בעיר'], ['text', 'טקסט שלי']];
export const STICKERS = [
  S('bolt1', 'ברק', 'bolt', 2.6, shape('M2 52L46 8 41 38 98 30 50 92 57 60z', { in: 'M14 50L42 20 38 43 82 37 55 72 60 54z' }), { dir: 1, c: '#f5b700' }),
  S('bolt2', 'ברק כפול', 'bolt', 3, shape('M2 40L36 6 32 28 66 22 98 30 64 54 68 40 38 60 41 46zM18 78L52 56 49 72 90 64 58 96 61 82z', { line: 2.4 }), { dir: 1, c: '#2f7fd1' }),
  S('bolt3', 'ברק ארוך', 'bolt', 5, shape('M1 60L30 14 28 44 58 10 56 46 99 28 54 88 57 58 28 92 31 62z', { line: 3.4 }), { dir: 1, c: '#f1f1ee', price: 120 }),
  S('bolt4', 'סערה', 'bolt', 1.5, shape('M58 2L18 54 44 54 32 98 84 40 56 40 76 2z', { in: 'M58 10L30 48 52 48 44 78 72 45 50 45 67 10z' }), { c: '#f5b700' }),
  S('bolt5', 'סדק', 'bolt', 4, shape('M0 48L18 40 24 14 32 44 44 34 50 6 56 40 72 30 80 48 100 44 82 60 76 88 66 56 54 66 47 96 41 60 26 68 20 54z', { line: 2.4 }), { c: '#c8312b', price: 120 }),
  S('flame1', 'להבות', 'flame', 3.2, flame(4, 1), { dir: 1, c: '#e06a1a', price: 140 }), S('flame2', 'להבות ארוכות', 'flame', 5, flame(3, 2.4), { dir: 1, c: '#c8312b', price: 160 }), S('flame3', 'אש צפופה', 'flame', 2.4, flame(6, 4), { dir: 1, c: '#f5b700', price: 160 }),
  S('flame4', 'להבה', 'flame', 0.8, shape('M50 2C58 24 88 38 86 66 84 88 66 98 50 98 32 98 14 88 14 64 14 48 26 42 30 26 38 32 42 40 42 48 50 36 52 18 50 2z', { in: 'M50 46C54 58 68 64 67 78 66 90 58 95 50 95 41 95 33 89 33 77 33 68 40 66 42 58 46 60 47 63 47 67 50 61 51 54 50 46z' }), { c: '#e06a1a' }),
  S('flame5', 'זנב שביט', 'flame', 4.4, shape('M3 50C3 30 14 18 26 20 48 24 70 10 99 6 82 20 66 26 56 32 72 32 86 30 98 34 80 42 66 44 58 50 72 54 84 60 97 72 76 70 62 68 52 68 60 76 66 84 74 94 56 86 38 80 24 80 12 80 3 70 3 50z', { in: 'M10 50C10 38 16 32 24 34 34 38 40 42 38 50 40 58 34 64 24 66 16 66 10 62 10 50z' }), { dir: 1, c: '#2f7fd1', price: 140 }),
  S('str1', 'פס כפול', 'stripe', 7, bars([[0.1, 0.36, [0, 0.94]], [0.6, 0.18, [0, 0.94]]]), { c: '#f1f1ee' }), S('str2', 'פסי מירוץ', 'stripe', 5, bars([[0.04, 0.24, [0, 0.94]], [0.36, 0.24, [0.05, 0.94], 2], [0.68, 0.24, [0.1, 0.94]]]), { c: '#c8312b' }),
  S('str3', 'פס נמלט', 'stripe', 6, bars([[0.04, 0.16, [0, 0.94]], [0.26, 0.16, [0.08, 0.86]], [0.48, 0.16, [0.18, 0.76]], [0.7, 0.16, [0.3, 0.64]]]), { c: '#2f7fd1' }),
  S('str4', 'גל', 'stripe', 6, shape('M0 66C20 20 36 18 52 46 66 70 82 60 100 18 88 82 68 98 50 74 34 52 20 56 0 86z', { bare: 1, in: 'M0 92C20 62 34 60 48 82 66 106 86 90 98 46 88 98 66 112 47 92 33 76 18 78 0 98z' }), { c: '#1f8a70' }),
  S('str5', 'משבצות', 'stripe', 5, (g, w, h, c) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 15; x++) if ((x + y) % 2 === 0) { g.fillStyle = c; g.globalAlpha = 1 - x / 17; g.fillRect((x / 15) * w, (y / 3) * h, w / 15 + 0.5, h / 3 + 0.5); } g.globalAlpha = 1; }, { c: '#15181c' }),
  ...['1', '7', '8', '18', '26', '45', '77', '99', '770'].map((n) => S('num' + n, n, 'num', n.length === 1 ? 1 : n.length === 2 ? 1.3 : 1.7, number(n, 'open'), { c: '#f1f1ee', price: 80 })),
  S('nump7', '7 בעיגול', 'num', 1, number('7', 'plate'), { c: '#c8312b', price: 100 }), S('nump18', '18 בעיגול', 'num', 1, number('18', 'plate'), { c: '#2f7fd1', price: 100 }), S('numb26', '26 בלוח', 'num', 1.35, number('26', 'box'), { c: '#f5b700', price: 100 }), S('numb1', '1 בלוח', 'num', 1.1, number('1', 'box'), { c: '#c8312b', price: 100 }),
  S('arr1', 'חץ', 'arrow', 2.6, shape('M2 50L38 6 38 30 98 30 98 70 38 70 38 94z', { in: 'M12 50L33 24 33 38 92 38 92 50z' }), { dir: 1, c: '#c8312b' }), S('arr2', 'שברונים', 'arrow', 2.6, chev(3), { dir: 1, c: '#f5b700' }), S('arr3', 'שברונים ארוכים', 'arrow', 5, chev(7, 0.42), { dir: 1, c: '#f1f1ee', price: 120 }),
  S('arr4', 'חץ מהיר', 'arrow', 4, shape('M1 50L30 8 26 34 72 30 100 12 84 40 98 50 84 60 100 88 72 70 26 66 30 92z', { in: 'M10 50L24 28 22 42 78 40 84 50z' }), { dir: 1, c: '#2f7fd1' }), S('arr5', 'חיצי פינה', 'arrow', 1.3, shape('M4 4L58 4 40 20 40 38 56 56 40 72 22 56 20 38 4 58zM60 60L96 96 48 96 62 82z', {}), { c: '#15181c' }),
  S('shp1', 'כוכב', 'shape', 1, (g, w, h, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.47; g.lineTo(w / 2 + Math.cos(a) * r * w, h * 0.52 + Math.sin(a) * r * h); } g.closePath(); ink(g, c, h * 0.035); }, { c: '#f5b700' }),
  S('shp2', 'משושים', 'shape', 2.4, (g, w, h, c) => { for (const [x, y, r, k] of [[0.13, 0.3, 0.25, 0], [0.13, 0.76, 0.16, 1], [0.32, 0.55, 0.25, 0], [0.5, 0.3, 0.2, 1], [0.52, 0.76, 0.17, 0], [0.68, 0.5, 0.18, 0], [0.82, 0.3, 0.12, 1], [0.84, 0.66, 0.11, 0], [0.94, 0.48, 0.07, 1]]) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.lineTo(x * w + Math.cos(a) * r * h, y * h + Math.sin(a) * r * h); } g.closePath(); if (k) { g.strokeStyle = c; g.lineWidth = h * 0.035; g.stroke(); } else { g.fillStyle = c; g.fill(); } } }, { c: '#2aa6b8' }),
  S('shp3', 'משולשים', 'shape', 2.6, (g, w, h, c) => { for (const [x, y, s, k] of [[0.02, 0.08, 0.5, 0], [0.14, 0.52, 0.42, 1], [0.27, 0.1, 0.44, 2], [0.42, 0.5, 0.36, 0], [0.54, 0.16, 0.34, 1], [0.68, 0.5, 0.28, 2], [0.78, 0.24, 0.24, 0], [0.89, 0.5, 0.18, 1]]) { g.beginPath(); g.moveTo(x * w, y * h); g.lineTo(x * w + s * h, (y + s * 0.5) * h); g.lineTo(x * w, (y + s) * h); g.closePath(); g.fillStyle = k === 1 ? light(c, 0.45) : k === 2 ? dark(c, 0.6) : c; g.fill(); } }, { c: '#6b4c8a' }),
  S('shp4', 'מטרה', 'shape', 1, (g, w, h, c) => { for (const [r, k] of [[0.47, 0], [0.36, 1], [0.25, 0], [0.13, 1]]) { g.beginPath(); g.arc(w / 2, h / 2, r * h, 0, 7); g.fillStyle = k ? '#f4f4f0' : c; g.fill(); } }, { c: '#c8312b' }),
  S('shp5', 'כתר', 'shape', 1.4, shape('M6 84L2 24 28 50 50 8 72 50 98 24 94 84zM8 90h84v8H8z', { in: 'M14 76L11 44 30 62 50 26 70 62 89 44 86 76z' }), { c: '#d3a02c' }), S('shp6', 'שמש', 'shape', 1, (g, w, h, c) => { g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, r = i % 2 ? 0.31 : 0.48; g.lineTo(w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h); } g.closePath(); ink(g, c, h * 0.02); g.beginPath(); g.arc(w / 2, h / 2, h * 0.2, 0, 7); g.fillStyle = light(c, 0.6); g.fill(); }, { c: '#e06a1a' }),
  S('shp7', 'גלגל שיניים', 'shape', 1, (g, w, h, c) => { const T = 11, at = (r, a) => [w / 2 + Math.cos(a) * r * h, h / 2 + Math.sin(a) * r * h]; g.beginPath(); for (let i = 0; i < T; i++) { const a = (i / T) * Math.PI * 2, q = Math.PI / T; for (const [r, k] of [[0.36, -0.95], [0.47, -0.5], [0.47, 0.5], [0.36, 0.95]]) g.lineTo(...at(r, a + q * k)); } g.closePath(); g.moveTo(...at(0.17, 0)); g.arc(w / 2, h / 2, h * 0.17, 0, Math.PI * 2, true); ink(g, c, h * 0.025); }, { c: '#aeb4ba' }),
  S('ani1', 'נשר', 'animal', 2.6, shape('M50 24C56 16 64 18 67 25L61 28C61 34 60 38 58 42 70 36 86 24 99 6 96 26 88 42 76 54 82 53 86 51 91 48 82 64 70 72 58 74L66 92 54 84 50 96 46 84 34 92 42 74C30 72 18 64 9 48 14 51 18 53 24 54 12 42 4 26 1 6 14 24 30 36 42 42 40 32 42 26 50 24z', { line: 2.4, in: 'M50 48C56 50 66 48 74 42 68 54 60 62 50 64 40 62 32 54 26 42 34 48 44 50 50 48z', tone: 'dark' }), { c: '#d3a02c', price: 160 }),
  S('ani2', 'כריש', 'animal', 2.8, shape('M2 54C14 38 30 32 44 32 46 18 54 8 64 4 62 16 63 26 67 35 77 39 84 44 88 48 91 36 95 26 99 20 97 36 97 48 99 74 94 68 90 62 87 58 78 66 68 70 58 71 58 82 53 90 46 96 46 86 45 78 42 72 28 72 12 68 2 54z', { line: 2.2, in: 'M8 58C22 66 44 68 62 64 72 62 80 58 84 54 74 58 56 60 40 60 26 60 16 60 8 58z', cut: 'M17 47a2 3.500 0 1 0 .1 0zM30 42l2 14 2-14zM35 42l2 14 2-14z' }), { dir: 1, c: '#5d7f99', price: 140 }),
  S('ani3', 'אריה', 'animal', 1, (g, w, h, c) => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = (i * Math.PI) / 14, r = i % 2 ? 0.4 : 0.485; g.lineTo(w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = edge(c); g.lineWidth = h * 0.02; g.stroke(); g.fillStyle = dark(c, 0.58); g.fill(); const p = curve(g, w, h, 'M50 24C64 24 74 32 74 46 74 62 64 78 50 82 36 78 26 62 26 46 26 32 36 24 50 24zM28 32a8 8 0 1 1 9-8zM72 32a8 8 0 1 0-9-8z'); g.fillStyle = c; g.fill(p); g.fillStyle = '#1a1410'; g.fill(new Path2D('M36 44l10 3-3 4c-4 0-7-3-7-7zM64 44l-10 3 3 4c4 0 7-3 7-7zM43 60h14l-7 8zM49 67h2v6h-2zM40 76c4 0 8-2 10-5 2 3 6 5 10 5-3 3-8 3-10 1-2 2-7 2-10-1z')); g.restore(); }, { c: '#e0a83a', price: 160 }),
  S('ani4', 'זאב', 'animal', 1, shape('M50 98L34 84 26 66 8 58 16 40 12 4 34 22 50 18 66 22 88 4 84 40 92 58 74 66 66 84z', { in: 'M50 90L40 80 36 62 20 54 30 46 50 56 70 46 80 54 64 62 60 80z', cut: 'M28 42l14 5-3 6c-6 0-10-5-11-11zM72 42l-14 5 3 6c6 0 10-5 11-11zM43 74h14l-7 9z' }), { c: '#7d8a96', price: 140 }),
  S('ani5', 'כף רגל', 'animal', 1, (g, w, h, c) => { const e = (x, y, a, b, r) => { g.beginPath(); g.ellipse(x * w, y * h, a * w, b * h, r, 0, 7); ink(g, c, h * 0.02); }; e(0.2, 0.42, 0.095, 0.135, -0.35); e(0.39, 0.22, 0.1, 0.145, -0.1); e(0.61, 0.22, 0.1, 0.145, 0.1); e(0.8, 0.42, 0.095, 0.135, 0.35); const p = curve(g, w, h, 'M50 44C64 44 80 62 78 78 76 92 62 90 50 88 38 90 24 92 22 78 20 62 36 44 50 44z'); g.strokeStyle = edge(c); g.lineWidth = 2; g.stroke(p); g.fillStyle = c; g.fill(p); g.restore(); }, { c: '#15181c' }),
  S('ani6', 'דג', 'animal', 2, shape('M2 50C18 22 48 14 70 38L98 12C92 38 92 62 98 88L70 62C48 86 18 78 2 50z', { in: 'M10 52C26 70 48 72 66 56 50 62 28 62 10 52z', cut: 'M20 42a3 5 0 1 0 .1 0zM34 30c6 12 6 28 0 40 9-10 9-30 0-40z' }), { dir: 1, c: '#2aa6b8' }),
  S('ani7', 'צבי', 'animal', 0.9, shape('M50 98C40 90 36 78 36 66 28 66 20 60 16 52 24 50 32 52 38 56 36 50 34 46 30 44 16 38 10 24 12 6 16 12 18 18 21 22 20 14 21 8 23 2 27 14 30 26 38 34 42 38 44 42 45 48h10c1-6 3-10 7-14C70 26 73 14 77 2 79 8 80 14 79 22 82 18 84 12 88 6 90 24 84 38 70 44 66 46 64 50 62 56 68 52 76 50 84 52 80 60 72 66 64 66 64 78 60 90 50 98z', { cut: 'M41 62l5 2-1 4c-3 0-4-3-4-6zM59 62l-5 2 1 4c3 0 4-3 4-6zM45 84h10l-5 6z' }), { c: '#a8713a', price: 140 }),
  S('trb1', 'הלוגו של טורבו', 'turbo', 1.6, (g, w, h) => turboLogo(g, w * 0.02, h * 0.02, w * 0.96, h * 0.96), { tint: false }), S('trb2', 'הסמל של טורבו', 'turbo', 1, (g, w, h) => turboEmblem(g, w / 2, h / 2, h * 0.47), { tint: false }), S('trb3', 'TURBO', 'turbo', 3.6, (g, w, h, c) => word(g, w, h, 'TURBO', c, { skew: 0.22, k: 0.94, weight: 900 }), { c: '#f5b700' }), S('trb4', 'טורבו סיטי', 'turbo', 4.2, (g, w, h, c) => word(g, w, h, 'טורבו סיטי', c, { skew: 0.14, k: 0.9, weight: 900 }), { c: '#f1f1ee' }), S('trb5', 'צוות טורבו', 'turbo', 3.4, (g, w, h, c) => { g.beginPath(); g.roundRect(w * 0.01, h * 0.08, w * 0.98, h * 0.84, h * 0.2); g.fillStyle = TURBO.dark; g.fill(); g.lineWidth = h * 0.06; g.strokeStyle = c; g.stroke(); word(g, w, h, 'צוות טורבו', c, { k: 0.62, out: false }); }, { c: '#f5b700' }),
  ...[['fuel', 'דלק טורבו'], ['tools', 'ארגז הכלים'], ['cafe', 'קפה טורבו'], ['fishing', 'קרס וחכה'], ['shibolet', 'שיבולת'], ['antenna', 'אנטנה'], ['icecream', 'גלידת הכפר'], ['marina', 'המרינה'], ['rail', 'רכבת טורבו'], ['books', 'דף ועט'], ['tzmig', 'צמיג ועוד'], ['tikun', 'מסך שלם'], ['falafel', 'פלאפל הזהב'], ['safari', 'ספארי טורבו']].map(([id, name]) => S('biz_' + id, name, 'biz', 1.25, null, { tint: false, brand: id, price: 60 })),
  S('text', 'טקסט שלי', 'text', 3, (g, w, h, c, t) => word(g, w, h, t || 'הטקסט שלי', c, { k: 0.86, weight: 900 }), { c: '#f1f1ee', price: 120 }),
];
const IDX = new Map(STICKERS.map((s) => [s.id, s]));
export const byId = (id) => IDX.get(id) || null;
const aspect = (q, d) => (d.id === 'text' ? Math.max(1.1, Math.min(7, 0.62 * Math.max(2, stickerText(q.t || 'הטקסט שלי').length))) : d.ar);

// ---------- הציור ----------
// לוגו של עסק: מהמותגים שכבר בעיר (city/brands.js), נטען כשצריך. עד אז — השם שלו
let brands = null, brandsP = null; const logos = new Map(); // מותג → קנבס, או null כשנטען
const FILE = { tzmig: 1, tikun: 1, falafel: 1, safari: 1 };
function logoOf(id, ready) {
  if (logos.has(id)) return logos.get(id); logos.set(id, null);
  (brandsP || (brandsP = import('../city/brands.js').then((m) => (brands = m)))).then(async () => { await (FILE[id] ? brands.loadArt(id) : brands.loadFiles(['city_0.js', 'city_1.js', 'city_2.js'])); const c = document.createElement('canvas'); c.width = 400; c.height = 320; const g = c.getContext('2d'); if (!brands.drawLogo(g, id, 0, 0, 400, 320, 'contain')) { logos.delete(id); return; } logos.set(id, c); for (const f of waiting.splice(0)) f(); }).catch(() => { logos.delete(id); }); void ready; return null;
}
const waiting = [];
/** מצייר מדבקה אחת על w×h. מחזיר false כשהלוגו עוד נטען (onReady ייקרא) */
export function drawSticker(g, w, h, q, onReady = null) {
  const d = byId(q.k); if (!d) return true; const c = q.c || d.c || '#f1f1ee';
  if (!d.brand) { g.save(); d.draw(g, w, h, c, q.t); g.restore(); return true; }
  const im = logoOf(d.brand); if (im) { g.save(); g.beginPath(); g.roundRect(w * 0.01, h * 0.01, w * 0.98, h * 0.98, h * 0.1); g.clip(); g.drawImage(im, 0, 0, w, h); g.restore(); return true; }
  g.save(); g.beginPath(); g.roundRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96, h * 0.12); g.fillStyle = '#f4f2ea'; g.fill(); word(g, w, h, d.name, '#1c2733', { k: 0.4, out: false }); g.restore(); if (onReady) waiting.push(onReady); return false;
}
export const stickerAspect = (q) => { const d = byId(q.k); return d ? aspect(q, d) : 1; };

// ---------- הקנבס של רכב אחד: משותף לכל מי שמצייר אותו רכב (העולם, הצילומים) ----------
const sheets = new Map(); let blank = null;
export const noSheet = () => blank || (blank = Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true }));
export function sheet(stk) {
  const key = JSON.stringify(stk.map((q) => [q.k, q.c, q.t || ''])); let e = sheets.get(key); if (e) { e.n++; return e; }
  const cv = document.createElement('canvas'); cv.width = CW * 2; cv.height = CH * 3; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.premultiplyAlpha = true; tex.flipY = false; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const draw = () => { g.clearRect(0, 0, cv.width, cv.height); stk.forEach((q, i) => { const ar = stickerAspect(q), W = (CH - 16) * ar; g.save(); g.translate((i % 2) * CW + 8, Math.floor(i / 2) * CH + 8); g.scale((CW - 16) / W, 1); drawSticker(g, W, CH - 16, q, () => { if (e.n > 0) { draw(); tex.needsUpdate = true; } }); g.restore(); }); };
  e = { key, tex, n: 1, drop() { if (--e.n > 0) return; sheets.delete(key); tex.dispose(); } }; sheets.set(key, e); draw(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (e.n > 0) { draw(); tex.needsUpdate = true; } }); return e;
}

// ארכיון העירייה — ציורי הקנבס. חתימה אחת: draw(g, w, h, state). הציור ממלא את המלבן (0,0,w,h), בכל גודל.
// אין קובצי תמונה. המפות מצוירות מ-state.world (data/world, אחרי מיזוג החלקים).
// SHEET(world) — רשימת כל הציורים לגיליון תצוגה ולבדיקה · atlasPlan() — איפה כל ציור קטן יושב באטלס השלטים.
import { FONT } from './archive_font.js';
import { hand, handWidth } from './archive_hand.js';
import { TOPICS, TOPIC_IDS, DOCS, NEWSPAPER, CARDS, COOK_BOOK, LOG_PAGES, VISITORS, LABELS, SIGNS, SAFE, CERTIFICATE, COIN, POSTERS, SLIDES, SPARE_DRAWERS, TOP_BOXES, DEED_DRAWER } from './archive_text.js';
import { ROW_SIGNS, FACES, PALETTE as P } from './archive_data.js';

const TAU = Math.PI * 2;
const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- עזרים ----------
const font = (g, s, w = 700) => { g.font = `${w} ${Math.max(6, s).toFixed(1)}px ${FONT}`; };
function T(g, s, x, y, size, o = {}) { // טקסט בעברית; maxW — מקטין עד שנכנס
  g.save(); g.direction = o.ltr ? 'ltr' : 'rtl'; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.fillStyle = o.color || P.ink;
  font(g, size, o.weight); if (o.maxW) { const m = g.measureText(s).width; if (m > o.maxW) font(g, size * o.maxW / m, o.weight); }
  g.fillText(s, x, y); g.restore();
}
function wrap(text, maxW, measure) { const out = []; let cur = ''; for (const w of String(text).split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && measure(n) > maxW) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; }
// פסקאות בתוך מלבן: בוחר את הגודל הגדול ביותר שנכנס. style: print | hand
function block(g, paras, x, y, w, h, o = {}) {
  const isHand = o.style === 'hand', gap = o.gap ?? 0.45, lh = o.lh || (isHand ? 1.95 : 1.42);
  let size = o.max || 40, lines;
  for (; size > (o.min || 8); size -= 0.5) {
    if (!isHand) font(g, size, o.weight || 500);
    const m = isHand ? (s) => handWidth(s, size * 0.62) : (s) => g.measureText(s).width;
    lines = paras.map((p) => wrap(p, w, m));
    if (lines.reduce((a, l) => a + l.length, 0) * size * (isHand ? lh * 0.72 : lh) + (paras.length - 1) * gap * size <= h) break;
  }
  const step = size * (isHand ? lh * 0.72 : lh), used = lines.reduce((a, l) => a + l.length, 0) * step + (paras.length - 1) * gap * size; let cy = y + step * 0.72 + (o.middle ? Math.max(0, h - used) / 2 : 0), n = 0;
  const cx = o.align === 'center' ? x + w / 2 : x + w;
  for (const l of lines) { for (const s of l) { if (isHand) hand(g, s, cx, cy, size * 0.62, { color: o.color, align: o.align === 'center' ? 'center' : 'right', seed: n++ }); else T(g, s, cx, cy, size, { align: o.align === 'center' ? 'center' : 'right', base: 'alphabetic', weight: o.weight || 500, color: o.color }); cy += step; } cy += gap * size; }
  return { size, y: cy };
}
function paper(g, w, h, o = {}) {
  g.fillStyle = o.c || P.paper; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
  gr.addColorStop(0, 'rgba(120,80,30,0)'); gr.addColorStop(1, `rgba(120,80,30,${o.edge ?? 0.28})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const s = o.seed || 1, m = Math.min(w, h);
  for (let i = 0; i < (o.spots ?? 26); i++) { g.fillStyle = `rgba(110,72,28,${(0.03 + rnd(s + i) * 0.05).toFixed(3)})`; g.beginPath(); g.arc(rnd(s + i * 3 + 1) * w, rnd(s + i * 5 + 2) * h, m * (0.003 + rnd(s + i * 7) * 0.02), 0, TAU); g.fill(); }
}
const rule = (g, x0, y0, x1, y1, w = 2, c = P.ink, a = 1) => { g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
const frame = (g, x, y, w, h, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(x, y, w, h); };
function wood(g, w, h, c = P.oakDark) { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${i % 2 ? '255,215,160' : '20,8,0'},${(0.03 + rnd(i) * 0.05).toFixed(3)})`; g.fillRect(0, rnd(i + 40) * h, w, h * (0.01 + rnd(i + 80) * 0.05)); } }
function brass(g, x, y, w, h, r) { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, '#e8c878'); k.addColorStop(0.5, '#c79a3e'); k.addColorStop(1, '#8f6a24'); g.fillStyle = k; round(g, x, y, w, h, r); g.fill(); }
function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
// חותמת עגולה של הארכיון (ספר פתוח)
function stamp(g, cx, cy, r, text, c = 'rgba(150,40,30,0.75)', rot = -0.2) {
  g.save(); g.translate(cx, cy); g.rotate(rot); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.07;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.lineWidth = r * 0.03; g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU); g.stroke();
  g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(0, -r * 0.5); g.quadraticCurveTo(-r * 0.25, -r * 0.66, -r * 0.5, -r * 0.5); g.lineTo(-r * 0.5, -r * 0.12); g.quadraticCurveTo(-r * 0.25, -r * 0.28, 0, -r * 0.12); g.quadraticCurveTo(r * 0.25, -r * 0.28, r * 0.5, -r * 0.12); g.lineTo(r * 0.5, -r * 0.5); g.quadraticCurveTo(r * 0.25, -r * 0.66, 0, -r * 0.5); g.lineTo(0, -r * 0.12); g.stroke();
  T(g, text, 0, r * 0.28, r * 0.36, { color: c, weight: 800, maxW: r * 1.45 }); g.restore();
}
// הסמל של "הנשר": נשר מעל עוגן (אותה צורה כמו drawEagleStamp ב-missions/actions/props.js). בלי הסדק: הסדק שייך לחותמת העיר ולמשימה 25
export function eagle(g, cx, cy, r, c) {
  g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.07; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.84, 0, TAU); g.stroke();
  g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(cx, cy - r * 0.35); g.lineTo(cx, cy + r * 0.55); g.stroke(); g.beginPath(); g.arc(cx, cy + r * 0.2, r * 0.38, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.22, cy - r * 0.18); g.lineTo(cx + r * 0.22, cy - r * 0.18); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - r * 0.42); g.quadraticCurveTo(cx - r * 0.35, cy - r * 0.75, cx - r * 0.7, cy - r * 0.45); g.quadraticCurveTo(cx - r * 0.38, cy - r * 0.5, cx, cy - r * 0.3); g.quadraticCurveTo(cx + r * 0.38, cy - r * 0.5, cx + r * 0.7, cy - r * 0.45); g.quadraticCurveTo(cx + r * 0.35, cy - r * 0.75, cx, cy - r * 0.42); g.fill();
  g.beginPath(); g.arc(cx, cy - r * 0.5, r * 0.08, 0, TAU); g.fill(); g.restore();
}
function rose(g, cx, cy, r, c) { g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.05; g.beginPath(); g.arc(cx, cy, r * 0.62, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - Math.PI / 2, L = i % 2 ? r * 0.55 : r; for (const s of [1, -1]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.lineTo(cx + Math.cos(a + s * 0.4) * L * 0.28, cy + Math.sin(a + s * 0.4) * L * 0.28); g.closePath(); if (s > 0) g.fill(); else g.stroke(); } } T(g, 'צ', cx, cy - r * 1.25, r * 0.42, { color: c, weight: 800 }); g.restore(); }

// ---------- שלטים ----------
// שלט ראש השורה: שני נושאים, חץ לכל צד. state: {left, right, lit?: נושא דולק}
export function rowSign(g, w, h, s = {}) {
  let size = h * 0.46; const half = s.right ? w / 2 : w;
  for (const t of [s.left, s.right]) if (t) { font(g, size, 900); const m = g.measureText(TOPICS[t].name).width, a = half - h * 0.24; if (m > a) size *= a / m; } // אותו גודל לשני הצדדים
  wood(g, w, h); frame(g, h * 0.04, h * 0.04, w - h * 0.08, h * 0.92, h * 0.03, P.brass);
  const cell = (t, x0, x1, dir) => {
    const on = s.lit === t, cx = (x0 + x1) / 2, a = h * 0.09, ay = h * 0.79, L = (x1 - x0) * 0.2;
    if (on) { g.fillStyle = '#ffdf8a'; g.fillRect(x0, h * 0.07, x1 - x0, h * 0.86); }
    T(g, TOPICS[t].name, cx, h * 0.4, size, { color: on ? '#3a2208' : '#ffe9bd', weight: 900 });
    g.fillStyle = on ? '#8a3a12' : P.brass; g.fillRect(cx - L, ay - h * 0.02, L * 2, h * 0.04); // חץ: באיזה צד של השורה
    g.beginPath(); g.moveTo(cx + dir * (L + a * 1.5), ay); g.lineTo(cx + dir * L, ay - a); g.lineTo(cx + dir * L, ay + a); g.closePath(); g.fill();
  };
  if (!s.right) { cell(s.left, h * 0.07, w - h * 0.07, 1); return; }
  cell(s.left, h * 0.07, w / 2, -1); cell(s.right, w / 2, w - h * 0.07, 1); rule(g, w / 2, h * 0.07, w / 2, h * 0.93, h * 0.02, P.brass);
  g.fillStyle = P.brass; g.beginPath(); g.arc(w / 2, h * 0.79, h * 0.135, 0, TAU); g.fill(); T(g, String(FACES[s.left].row + 1), w / 2, h * 0.8, h * 0.2, { color: '#2e1c06', weight: 900, ltr: true });
}
// לוחית נושא על שפת המדף. state: {topic, lit}
export function topicPlate(g, w, h, s) { brass(g, 0, 0, w, h, h * 0.12); if (s.lit) { g.fillStyle = 'rgba(255,240,170,0.75)'; g.fillRect(0, 0, w, h); } frame(g, h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16, h * 0.03, '#5c3f10'); T(g, TOPICS[s.topic].name, w / 2, h * 0.53, h * 0.56, { color: '#2e1c06', weight: 800, maxW: w * 0.84 }); }
// שלט קטן: כותרת ושורה. state: {id} מתוך SIGNS
export function smallSign(g, w, h, s) {
  const q = SIGNS[s.id];
  if (q.lines) { paper(g, w, h, { c: '#f4ead0', spots: 8 }); frame(g, h * 0.03, h * 0.03, w - h * 0.06, h * 0.94, h * 0.02, P.oakDark); T(g, q.title, w / 2, h * 0.17, h * 0.16, { weight: 900, maxW: w * 0.86 }); rule(g, w * 0.2, h * 0.28, w * 0.8, h * 0.28, h * 0.01); q.lines.forEach((l, i) => T(g, l, w / 2, h * (0.42 + i * 0.18), h * 0.14, { weight: 600, maxW: w * 0.88 })); T(g, q.foot, w / 2, h * 0.84, h * 0.15, { weight: 900, color: P.red, maxW: w * 0.8 }); return; }
  wood(g, w, h, s.id === 'basement' ? '#3b352c' : P.oakDark); frame(g, h * 0.05, h * 0.05, w - h * 0.1, h * 0.9, h * 0.025, P.brass);
  T(g, q.title, w / 2, h * 0.39, h * 0.42, { color: '#ffe9bd', weight: 900, maxW: w * 0.88 }); T(g, q.sub, w / 2, h * 0.75, h * 0.2, { color: '#e6c98e', weight: 600, maxW: w * 0.88 });
}
// תווית של תיבה או תיק. state: {topic, i}
export function boxLabel(g, w, h, s) {
  const i = TOPIC_IDS.indexOf(s.topic) * 4 + s.i, tone = ['#f3e8cb', '#efe0ba', '#e9e4d2', '#f1dcc0'][i % 4]; paper(g, w, h, { c: tone, seed: i + 1, spots: 5, edge: 0.2 });
  const c = ['#8f2f22', '#2f4f6b', '#3f5c37', '#6a4a86'][(i * 7 + (i >> 2)) % 4]; g.fillStyle = c; g.fillRect(0, 0, w, h * 0.27); T(g, TOPICS[s.topic].name, w - h * 0.12, h * 0.145, h * 0.2, { color: '#fff4dc', weight: 700, align: 'right', maxW: w * 0.66 }); T(g, String(i + 101), h * 0.12, h * 0.145, h * 0.19, { color: '#fff4dc', weight: 700, align: 'left', ltr: true });
  const t = LABELS[s.topic][s.i]; const k = (i % 3) - 1;
  if (i % 2) { let z = h * 0.3; while (handWidth(t, z) > w * 0.9) z *= 0.96; hand(g, t, w / 2, h * 0.63 + z * 0.5, z, { align: 'center', color: '#33261a', seed: i }); } else T(g, t, w / 2, h * 0.63, h * 0.36, { weight: 800, color: '#33261a', maxW: w * 0.92 });
  if (k === 0) { g.fillStyle = 'rgba(90,55,20,0.18)'; g.beginPath(); g.arc(w * 0.12, h * 0.86, h * 0.2, 0, TAU); g.fill(); }
}
// מגירת קטלוג: 0..14 לפי הסדר, שתי האחרונות מיותרות. state: {i}
export function drawerLabel(g, w, h, s) { paper(g, w, h, { spots: 3, seed: s.i + 3, edge: 0.15 }); frame(g, h * 0.05, h * 0.05, w - h * 0.1, h * 0.9, h * 0.05, P.brass); const t = TOPIC_IDS[s.i]; T(g, t ? TOPICS[t].name : SPARE_DRAWERS[s.i - TOPIC_IDS.length], w / 2, h * 0.53, h * 0.5, { weight: 800, maxW: w * 0.84 }); }
// לוחית ותוויות של ארון המגירות של השטר. state: {i} — 0 = המגירה הנעולה
export function deedPlate(g, w, h, s) { if (!s.i) { brass(g, 0, 0, w, h, h * 0.1); T(g, DEED_DRAWER.plate, w / 2, h * 0.52, h * 0.42, { color: '#2e1c06', weight: 900, maxW: w * 0.88 }); } else { paper(g, w, h, { spots: 2, seed: s.i }); T(g, DEED_DRAWER.others[s.i - 1], w / 2, h * 0.52, h * 0.44, { weight: 700, maxW: w * 0.88 }); } }

// ---------- כרטיסים ----------
// כרטיס השאלה / כרטיס בחדר המפות. state: {card} מתוך CARDS
export function card(g, w, h, s) {
  const q = CARDS[s.card]; paper(g, w, h, { c: '#f5ecd4', seed: 9, spots: 9 }); g.fillStyle = s.card === 'maps' ? '#2f4f6b' : P.red; g.fillRect(0, 0, w, h * 0.2); T(g, q.head, w / 2, h * 0.105, h * 0.13, { color: '#fff4dc', weight: 800 });
  for (let i = 0; i < 4; i++) rule(g, w * 0.07, h * (0.42 + i * 0.16), w * 0.93, h * (0.42 + i * 0.16), 1, '#5f7f9f', 0.45);
  const big = q.text.length < 10; let z = h * (big ? 0.3 : 0.145), L; const fit = (p) => handWidth(p, z);
  for (;;) { L = wrap(q.text, w * 0.86, fit); if (L.length * z * 1.7 < h * 0.66 && L.every((l) => fit(l) <= w * 0.86)) break; z *= 0.96; }
  const st = z * 1.75, y0 = h * 0.6 - (L.length - 1) * st / 2; L.forEach((l, i) => hand(g, l, w / 2, y0 + i * st + z * 0.5, z, { align: 'center', color: '#23324a', seed: i }));
}
// כרטיס קטלוג לנושא. state: {topic}
export function catalogCard(g, w, h, s) {
  const q = TOPICS[s.topic]; paper(g, w, h, { c: '#f7f0dc', seed: 4, spots: 8 }); g.fillStyle = '#b5433a'; g.fillRect(w * 0.86, 0, 2, h);
  for (let i = 0; i < 6; i++) rule(g, 0, h * (0.36 + i * 0.1), w, h * (0.36 + i * 0.1), 1, '#6d8fb0', 0.4);
  T(g, q.name, w * 0.82, h * 0.17, h * 0.17, { align: 'right', weight: 900 }); T(g, s.topic === 'news' ? 'מדף הקיר' : 'שורה ' + (FACES[s.topic].row + 1), w * 0.06, h * 0.17, h * 0.1, { align: 'left', weight: 700, color: P.red });
  block(g, [q.card], w * 0.06, h * 0.3, w * 0.76, h * 0.52, { max: h * 0.105, weight: 600 }); g.fillStyle = '#d8c9a0'; g.beginPath(); g.arc(w / 2, h * 0.93, h * 0.035, 0, TAU); g.fill();
}

// ---------- ספרים ----------
// ספר שנשלף, או הכרך של הטבח. state: {topic, title} או {cook:true}
export function bookCover(g, w, h, s) {
  const i = s.cook ? 3 : TOPIC_IDS.indexOf(s.topic), c = s.cook ? '#6d3b22' : ['#2f4a5f', '#6b2f2a', '#3f5637', '#5c4a72', '#7a5426', '#2f5a58'][i % 6];
  g.fillStyle = c; g.fillRect(0, 0, w, h); for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(0,0,0,${(rnd(k + i) * 0.08).toFixed(3)})`; g.fillRect(rnd(k * 3 + i) * w, rnd(k * 5) * h, w * 0.12, h * 0.02); }
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(w * 0.93, 0, w * 0.07, h); const m = w * 0.06; frame(g, m, m, w * 0.93 - 2 * m, h - 2 * m, w * 0.012, '#d8b25a'); frame(g, m * 1.5, m * 1.5, w * 0.93 - 3 * m, h - 3 * m, w * 0.004, '#d8b25a');
  const cx = w * 0.465; block(g, [s.cook ? COOK_BOOK.title : s.title], w * 0.13, h * 0.2, w * 0.67, h * 0.42, { align: 'center', middle: true, max: h * 0.085, weight: 800, color: '#f4dfa6', lh: 1.3 });
  if (s.cook) { T(g, COOK_BOOK.sub, cx, h * 0.6, h * 0.042, { color: '#e9cf95', weight: 600, maxW: w * 0.66 }); g.strokeStyle = '#d8b25a'; g.lineWidth = w * 0.014; g.beginPath(); g.moveTo(cx - w * 0.16, h * 0.72); g.lineTo(cx - w * 0.13, h * 0.83); g.quadraticCurveTo(cx, h * 0.87, cx + w * 0.13, h * 0.83); g.lineTo(cx + w * 0.16, h * 0.72); g.closePath(); g.stroke(); for (const d of [-0.07, 0, 0.07]) { g.beginPath(); g.moveTo(cx + d * w, h * 0.7); g.quadraticCurveTo(cx + (d + 0.03) * w, h * 0.675, cx + d * w, h * 0.65); g.stroke(); } g.fillStyle = 'rgba(30,12,0,0.35)'; g.beginPath(); g.arc(w * 0.72, h * 0.88, w * 0.07, 0, TAU); g.fill(); } else { T(g, TOPICS[s.topic].name, cx, h * 0.8, h * 0.05, { color: '#e9cf95', weight: 700 }); rule(g, cx - w * 0.15, h * 0.74, cx + w * 0.15, h * 0.74, w * 0.006, '#d8b25a'); }
}
// עמוד של יומן "הנשר". state: {page: 0..4, line: ‎-1..2 — המשפט המודגש}
export function logbookPage(g, w, h, s = {}) {
  const n = Math.max(0, Math.min(LOG_PAGES.length - 1, s.page || 0)), q = LOG_PAGES[n], ink = '#3a2413'; paper(g, w, h, { c: '#ecdcb4', seed: 20 + n * 7, spots: 40, edge: 0.42 });
  if (q.kind === 'cover') {
    frame(g, w * 0.07, w * 0.07, w * 0.86, h - w * 0.14, w * 0.006, ink); hand(g, q.title, w / 2, h * 0.21, w * 0.075, { align: 'center', color: ink }); hand(g, q.name, w / 2, h * 0.35, w * 0.13, { align: 'center', color: ink });
    eagle(g, w / 2, h * 0.56, w * 0.16, 'rgba(120,45,30,0.85)'); q.lines.forEach((l, i) => { let z = w * 0.036; while (handWidth(l, z) > w * 0.76) z *= 0.97; hand(g, l, w / 2, h * (0.79 + i * 0.06), z, { align: 'center', color: ink, seed: i }); }); return;
  }
  g.fillStyle = 'rgba(60,30,10,0.16)'; g.fillRect(w * 0.97, 0, w * 0.03, h);
  if (q.kind === 'stubs') { // שאריות של דפים קרועים ליד הכריכה
    for (let k = 6; k >= 0; k--) { const x = w * (0.97 - 0.035 * k - 0.05); g.fillStyle = `rgb(${232 - k * 7},${214 - k * 8},${172 - k * 8})`; g.beginPath(); g.moveTo(w, 0); g.lineTo(x, 0); for (let i = 0; i <= 26; i++) g.lineTo(x + (rnd(k * 50 + i) - 0.5) * w * 0.045, h * i / 26); g.lineTo(w, h); g.closePath(); g.fill(); g.strokeStyle = 'rgba(80,50,20,0.35)'; g.lineWidth = 2; g.stroke(); }
    hand(g, q.lines[0], w * 0.36, h * 0.46, w * 0.052, { align: 'center', color: '#7d4a2c' }); rule(g, w * 0.1, h * 0.495, w * 0.62, h * 0.49, w * 0.004, '#7d4a2c'); return;
  }
  const last = q.kind === 'last'; hand(g, q.title, w * 0.89, h * 0.12, w * 0.056, { color: ink }); rule(g, w * 0.1, h * 0.15, w * 0.89, h * 0.147, w * 0.004, ink, 0.7);
  if (last) {
    let z = w * 0.05; while (Math.max(...q.lines.map((l) => handWidth(l, z))) > w * 0.8) z *= 0.98;
    q.lines.forEach((l, i) => { const y = h * (0.3 + i * 0.17), on = s.line === i, W = handWidth(l, z); if (on) { g.save(); g.fillStyle = 'rgba(255,214,70,0.62)'; round(g, w * 0.88 - W - w * 0.02, y - z * 1.6, W + w * 0.04, z * 2.3, z * 0.4); g.fill(); g.restore(); }
      hand(g, l, w * 0.88, y, z, { color: on ? '#1d0f04' : ink, seed: i + 3, pen: on ? 0.145 : 0.115 }); if (on) rule(g, w * 0.88 - W, y + z * 0.48, w * 0.88, y + z * 0.46, w * 0.006, P.red); });
    rose(g, w * 0.2, h * 0.82, w * 0.075, 'rgba(90,55,25,0.75)'); let fz = w * 0.034; hand(g, q.foot, w * 0.88, h * 0.83, fz, { color: '#6b4527' }); return;
  }
  block(g, q.lines, w * 0.1, h * 0.19, w * 0.79, h * 0.66, { style: 'hand', max: w * 0.075, color: ink, gap: 0.55 });
  g.strokeStyle = 'rgba(80,50,25,0.5)'; g.lineWidth = w * 0.004; g.beginPath(); for (let i = 0; i < 9; i++) { const x = w * (0.14 + i * 0.045); g.moveTo(x, h * 0.92); g.quadraticCurveTo(x + w * 0.0225, h * 0.9, x + w * 0.045, h * 0.92); } g.stroke(); T(g, String(n), w * 0.86, h * 0.92, w * 0.035, { weight: 500, color: '#7a5a38' });
}
// ספר המבקרים. state: {barak} — false: נייר סופג מכסה את השורה (עוד לא הגיע הזמן). focus: הדגשה
export function visitorsBook(g, w, h, s = {}) {
  paper(g, w, h, { c: '#f2e8cf', seed: 60, spots: 22 }); g.fillStyle = 'rgba(70,40,15,0.2)'; g.fillRect(w / 2 - w * 0.006, 0, w * 0.012, h * 0.0); T(g, 'ספר המבקרים', w / 2, h * 0.08, h * 0.075, { weight: 900 });
  const X = [0.965, 0.655, 0.29, 0.035], cols = ['שם', 'מה ביקש', 'מה קרה']; const y0 = h * 0.2, rh = h * 0.148; g.fillStyle = 'rgba(120,80,35,0.16)'; g.fillRect(w * X[3], h * 0.135, w * (X[0] - X[3]), h * 0.065); cols.forEach((c, i) => T(g, c, w * (X[i] + X[i + 1]) / 2, h * 0.17, h * 0.042, { weight: 800, color: '#6a4420' }));
  for (let i = 0; i <= VISITORS.length; i++) rule(g, w * X[3], y0 + i * rh, w * X[0], y0 + i * rh, 1.5, '#8a6a44', 0.7); for (const x of X) rule(g, w * x, h * 0.135, w * x, y0 + VISITORS.length * rh, 1.5, '#8a6a44', 0.7);
  VISITORS.forEach((v, r) => { const y = y0 + r * rh, hot = v.barak && s.barak && s.focus; if (hot) { g.fillStyle = 'rgba(255,214,70,0.5)'; g.fillRect(w * X[3], y, w * (X[0] - X[3]), rh); }
    [v.name, v.ask, v.note].forEach((t, i) => { const cw = w * (X[i] - X[i + 1]) - w * 0.024, inks = ['#26364f', '#3b2616', '#4a2f5c', '#2f4a30', '#26364f']; let z = h * (v.barak && !i ? 0.05 : 0.036); let L; for (;;) { L = wrap(t, cw, (p) => handWidth(p, z)); if (L.length * z * 1.75 <= rh * 0.92 && L.every((l) => handWidth(l, z) <= cw)) break; z *= 0.97; } const st = z * 1.75; L.forEach((l, k) => hand(g, l, w * X[i] - w * 0.012, y + rh / 2 + (k - (L.length - 1) / 2) * st + z * 0.5, z, { color: inks[r], seed: r * 5 + i, pen: v.barak && !i ? 0.13 : 0.11 })); });
    if (v.barak && !s.barak) { g.save(); g.translate(w * 0.5, y + rh / 2); g.rotate(-0.012); g.fillStyle = '#d79a94'; g.fillRect(-w * 0.485, -rh * 0.5, w * 0.97, rh); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(60,40,90,${(0.05 + rnd(k) * 0.1).toFixed(3)})`; g.beginPath(); g.arc((rnd(k + 3) - 0.5) * w * 0.9, (rnd(k + 9) - 0.5) * rh * 0.7, rh * (0.03 + rnd(k + 5) * 0.09), 0, TAU); g.fill(); } T(g, 'נייר סופג. הדיו עוד לא יבש', 0, 0, rh * 0.3, { color: '#6b2f2c', weight: 700 }); g.restore(); } });
}
// החתימה במבט קרוב
export function signature(g, w, h) { paper(g, w, h, { c: '#f2e8cf', seed: 61, spots: 10 }); rule(g, w * 0.08, h * 0.7, w * 0.92, h * 0.7, 2, '#8a6a44', 0.7); const v = VISITORS.find((q) => q.barak); let z = h * 0.3; while (handWidth(v.name, z) > w * 0.7) z *= 0.97; hand(g, v.name, w / 2, h * 0.62, z, { align: 'center', color: '#4a2f5c', pen: 0.14, seed: 2 }); g.strokeStyle = '#4a2f5c'; g.lineWidth = h * 0.02; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.72, h * 0.76); g.quadraticCurveTo(w * 0.45, h * 0.84, w * 0.25, h * 0.75); g.quadraticCurveTo(w * 0.2, h * 0.7, w * 0.3, h * 0.78); g.stroke(); T(g, v.ask, w / 2, h * 0.91, h * 0.075, { weight: 600, color: '#6a4420', maxW: w * 0.85 }); }

// ---------- מסמכים ----------
// state: {topic}
export function docPage(g, w, h, s) {
  const d = DOCS[s.topic], seed = TOPIC_IDS.indexOf(s.topic) * 11 + 70, isHand = d.style === 'hand'; paper(g, w, h, { c: isHand ? '#efe0b9' : '#f1e9d3', seed, spots: 34, edge: isHand ? 0.36 : 0.26 });
  T(g, 'ארכיון העירייה', w * 0.92, h * 0.05, w * 0.032, { align: 'right', weight: 700, color: '#7a5a38' }); T(g, 'תיק: ' + TOPICS[s.topic].name, w * 0.08, h * 0.05, w * 0.032, { align: 'left', weight: 700, color: '#7a5a38' }); rule(g, w * 0.08, h * 0.075, w * 0.92, h * 0.075, 1.5, '#7a5a38', 0.7);
  if (isHand) { let z = w * 0.06; while (handWidth(d.title, z) > w * 0.82) z *= 0.97; hand(g, d.title, w / 2, h * 0.165, z, { align: 'center', pen: 0.14 }); } else { T(g, d.title, w / 2, h * 0.14, w * 0.07, { weight: 900, maxW: w * 0.84 }); rule(g, w * 0.3, h * 0.185, w * 0.7, h * 0.185, w * 0.004); }
  block(g, d.text, w * 0.09, h * 0.215, w * 0.82, h * 0.61, { style: d.style, max: w * (isHand ? 0.066 : 0.05), color: isHand ? '#33221a' : '#2b1e14', gap: 0.7, weight: 500 }); stamp(g, w * 0.2, h * 0.905, w * 0.085, 'נבדק', undefined, -0.22);
  if (!isHand) rule(g, w * 0.62, h * 0.93, w * 0.9, h * 0.93, 1.5, '#7a5a38', 0.8);
}
// ספר הארכיון הפתוח שעל שולחן העיון (reading_stand)
export function openBook(g, w, h) {
  for (const k of [0, 1]) { g.save(); g.translate(k * w / 2, 0); paper(g, w / 2, h, { c: '#efe4c6', seed: 210 + k, spots: 6, edge: 0.3 }); if (k) T(g, 'ספר הארכיון', w * 0.25, h * 0.13, h * 0.1, { weight: 900, maxW: w * 0.42 }); for (let i = k ? 1 : 0; i < 8; i++) { let x = w * 0.45; const y = h * (0.14 + i * 0.1); for (let j = 0; x > w * 0.08 && j < 12; j++) { const L = w * (0.02 + rnd(i * 13 + j + k * 70) * 0.05); rule(g, x, y, Math.max(w * 0.05, x - L), y, h * 0.016, '#4a3320', 0.75); x -= L + w * 0.012; } } if (!k) stamp(g, w * 0.13, h * 0.8, h * 0.1, 'נבדק'); g.restore(); }
  const q = g.createLinearGradient(w * 0.42, 0, w * 0.58, 0); q.addColorStop(0, 'rgba(60,35,10,0)'); q.addColorStop(0.5, 'rgba(60,35,10,0.45)'); q.addColorStop(1, 'rgba(60,35,10,0)'); g.fillStyle = q; g.fillRect(w * 0.42, 0, w * 0.16, h);
}
export function newspaper(g, w, h) {
  const N = NEWSPAPER; paper(g, w, h, { c: '#ece6d2', seed: 200, spots: 30, edge: 0.22 }); const k = '#241d16'; T(g, N.name, w / 2, h * 0.075, w * 0.13, { weight: 900, color: k }); rule(g, w * 0.05, h * 0.13, w * 0.95, h * 0.13, 4, k); T(g, N.issue, w / 2, h * 0.151, w * 0.029, { weight: 600, color: k }); rule(g, w * 0.05, h * 0.172, w * 0.95, h * 0.172, 1.5, k);
  T(g, N.lead, w / 2, h * 0.22, w * 0.062, { weight: 900, color: k, maxW: w * 0.88 }); // תחריט: חזית של חנות
  const x = w * 0.06, y = h * 0.265, a = w * 0.4, b = h * 0.24; g.save(); g.strokeStyle = k; g.lineWidth = 2; frame(g, x, y, a, b, 2, k); for (let i = 0; i < 12; i++) rule(g, x, y + b * (0.02 + i * 0.025), x + a, y + b * (0.02 + i * 0.025), 0.8, k, 0.35); g.fillStyle = '#ece6d2'; g.fillRect(x + a * 0.14, y + b * 0.24, a * 0.72, b * 0.76); frame(g, x + a * 0.14, y + b * 0.24, a * 0.72, b * 0.76, 2.5, k); g.fillStyle = k; g.fillRect(x + a * 0.14, y + b * 0.24, a * 0.72, b * 0.16); T(g, 'כל מיני', x + a / 2, y + b * 0.325, b * 0.12, { color: '#ece6d2', weight: 900 }); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ece6d2' : k; g.fillRect(x + a * (0.14 + i * 0.12), y + b * 0.4, a * 0.12, b * 0.08); } frame(g, x + a * 0.2, y + b * 0.55, a * 0.26, b * 0.3, 2, k); frame(g, x + a * 0.56, y + b * 0.55, a * 0.2, b * 0.45, 2, k); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + a * (0.24 + i * 0.06), y + b * 0.8, a * 0.022, 0, TAU); g.stroke(); } g.restore();
  block(g, [N.leadText], w * 0.5, h * 0.26, w * 0.44, h * 0.25, { max: w * 0.036, color: k, weight: 500 }); rule(g, w * 0.05, h * 0.535, w * 0.95, h * 0.535, 2, k);
  N.items.forEach(([t, q], i) => { const X = w * (0.665 - i * 0.305), W = w * 0.275; if (i) rule(g, X + W + w * 0.015, h * 0.56, X + W + w * 0.015, h * 0.94, 1, k, 0.6); T(g, t, X + W / 2, h * 0.585, w * 0.042, { weight: 900, color: k, maxW: W }); block(g, [q], X, h * 0.615, W, h * 0.32, { max: w * 0.043, color: k, weight: 500 }); });
}

// ---------- הכספת ----------
export function safeNote(g, w, h) { const n = SAFE.note; paper(g, w, h, { c: '#f3e3a6', seed: 90, spots: 8, edge: 0.2 }); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(w * 0.36, 0, w * 0.28, h * 0.06); hand(g, n.head, w / 2, h * 0.19, w * 0.075, { align: 'center', pen: 0.14 }); let z = w * 0.056; while (Math.max(...n.lines.map((l) => handWidth(l, z))) > w * 0.84) z *= 0.97; n.lines.forEach((l, i) => hand(g, l, w * 0.92, h * (0.34 + i * 0.125), z, { seed: i, color: i ? '#6b2a1c' : undefined })); block(g, [n.foot], w * 0.08, h * 0.79, w * 0.84, h * 0.17, { style: 'hand', max: w * 0.062, color: '#5a4630' }); }
// החוגה: הספרה d נמצאת למעלה כשמסובבים ב-d×36° נגד כיוון השעון. state: {angle?} — לתצוגה על המסך (על המודל מסובבים את החוגה)
export function safeDial(g, w, h, s = {}) {
  const r = Math.min(w, h) / 2; g.save(); g.translate(w / 2, h / 2); g.rotate(-(s.angle || 0)); const k = g.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r); k.addColorStop(0, '#5b6168'); k.addColorStop(1, '#24282c'); g.fillStyle = k; g.beginPath(); g.arc(0, 0, r * 0.98, 0, TAU); g.fill(); g.strokeStyle = P.brass; g.lineWidth = r * 0.03; g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.stroke();
  for (let i = 0; i < 50; i++) { g.save(); g.rotate(i * TAU / 50); g.fillStyle = '#f2e6c4'; g.fillRect(-r * 0.008, -r * 0.92, r * 0.016, i % 5 ? r * 0.07 : r * 0.14); g.restore(); }
  for (let d = 0; d < 10; d++) { g.save(); g.rotate(d * TAU / 10); T(g, String(d), 0, -r * 0.62, r * 0.27, { color: '#fff6dc', weight: 800, ltr: true }); g.restore(); }
  const b = g.createRadialGradient(-r * 0.1, -r * 0.1, r * 0.04, 0, 0, r * 0.36); b.addColorStop(0, '#f4d98c'); b.addColorStop(1, '#8f6a24'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, r * 0.35, 0, TAU); g.fill(); g.strokeStyle = 'rgba(60,40,10,0.5)'; g.lineWidth = r * 0.012; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * TAU / 24); g.beginPath(); g.moveTo(0, -r * 0.34); g.lineTo(0, -r * 0.27); g.stroke(); g.restore(); } g.restore();
}
// לוח הכספת למסך: הפתק, שלושה חלונות, משוב. state: {set, marks, i, known:[bool×3]}
export function safePanel(g, w, h, s) {
  g.fillStyle = '#2a2f33'; g.fillRect(0, 0, w, h); frame(g, h * 0.03, h * 0.03, w - h * 0.06, h * 0.94, h * 0.012, P.brass); const C = { hit: '#69d28a', near: '#ffc857', far: '#ef8a75' };
  for (let k = 0; k < 3; k++) { const cw = w * 0.3, x = w * (0.98 - 0.32 * (k + 1)) + w * 0.01, on = s.i === k, m = s.marks[k]; g.fillStyle = on ? '#454d54' : '#363c41'; round(g, x, h * 0.09, cw, h * 0.82, h * 0.04); g.fill(); if (on) { g.strokeStyle = '#ffe08a'; g.lineWidth = h * 0.014; g.stroke(); }
    block(g, [SAFE.clues[k].ask], x + cw * 0.06, h * 0.12, cw * 0.88, h * 0.2, { align: 'center', middle: true, max: h * 0.085, color: '#f4e6c2', weight: 700, lh: 1.2 }); T(g, String(s.set[k]), x + cw / 2, h * 0.54, h * 0.34, { color: m ? C[m] : '#ffffff', weight: 900, ltr: true }); T(g, m ? SAFE.feel[m] : s.known?.[k] ? 'קראת את המסמך' : 'עוד לא נקבע', x + cw / 2, h * 0.82, h * 0.072, { color: m ? C[m] : '#c3c9cd', weight: 700, maxW: cw * 0.9 }); }
}
export function certificate(g, w, h) {
  const q = CERTIFICATE; paper(g, w, h, { c: '#f2e4bd', seed: 120, spots: 20, edge: 0.32 }); const m = w * 0.035; frame(g, m, m, w - 2 * m, h - 2 * m, w * 0.008, '#8a5a1c'); frame(g, m * 1.5, m * 1.5, w - 3 * m, h - 3 * m, w * 0.0025, '#8a5a1c');
  for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { g.fillStyle = '#8a5a1c'; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-w * 0.014, -w * 0.014, w * 0.028, w * 0.028); g.restore(); }
  T(g, q.title, w / 2, h * 0.155, h * 0.115, { weight: 900, color: '#6b3a10' }); rule(g, w * 0.34, h * 0.235, w * 0.66, h * 0.235, 3, '#8a5a1c'); block(g, q.text, w * 0.1, h * 0.26, w * 0.8, h * 0.37, { style: 'hand', align: 'center', max: h * 0.088, gap: 0.5 });
  q.signed.forEach((t, i) => { const x = w * [0.86, 0.715, 0.56, 0.375][i], y = h * (0.79 + (i % 2) * 0.03); hand(g, t, x, y, h * 0.034, { align: 'center', color: '#26364f', seed: i + 2 }); rule(g, x - w * 0.07, y + h * 0.03, x + w * 0.07, y + h * 0.03, 1.5, '#8a6a44', 0.8); });
  const tx = w * 0.165, ty = h * 0.745; g.strokeStyle = 'rgba(60,40,110,0.75)'; g.lineWidth = w * 0.0025; for (let i = 1; i < 7; i++) { g.beginPath(); g.ellipse(tx, ty, w * 0.0042 * i, w * 0.0058 * i, 0.2, 0, TAU * 0.93); g.stroke(); } q.thumb.forEach((t, i) => hand(g, t, tx, h * (0.858 + i * 0.05), h * 0.027, { align: 'center', color: '#4a3a70' }));
}
export function coin(g, w, h, s = {}) {
  const r = Math.min(w, h) * 0.48, cx = w / 2, cy = h / 2, d = '#6d4812'; const k = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r); k.addColorStop(0, '#fff0b8'); k.addColorStop(0.5, '#dfb04a'); k.addColorStop(1, '#9a6a1e'); g.fillStyle = k; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = d; g.lineWidth = r * 0.03; g.beginPath(); g.arc(cx, cy, r * 0.9, 0, TAU); g.stroke(); for (let i = 0; i < 48; i++) { const a = i * TAU / 48; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); g.lineTo(cx + Math.cos(a) * r * 0.99, cy + Math.sin(a) * r * 0.99); g.stroke(); }
  g.fillStyle = d; g.lineCap = 'round';
  if (s.side === 'back') { g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(cx - r * 0.5, cy + r * 0.12); g.quadraticCurveTo(cx - r * 0.58, cy - r * 0.38, cx, cy - r * 0.4); g.quadraticCurveTo(cx + r * 0.58, cy - r * 0.38, cx + r * 0.5, cy + r * 0.12); g.closePath(); g.stroke(); for (const x of [-0.24, 0, 0.24]) { g.beginPath(); g.moveTo(cx + (x - 0.06) * r, cy - r * 0.22); g.lineTo(cx + (x + 0.06) * r, cy - r * 0.02); g.stroke(); } T(g, COIN.back, cx, cy + r * 0.44, r * 0.3, { color: d, weight: 900, maxW: r * 1.3 }); } else { g.beginPath(); g.moveTo(cx - r * 0.55, cy + r * 0.05); g.lineTo(cx + r * 0.55, cy + r * 0.05); g.lineTo(cx + r * 0.36, cy + r * 0.25); g.lineTo(cx - r * 0.38, cy + r * 0.25); g.closePath(); g.fill(); g.lineWidth = r * 0.035; g.beginPath(); g.moveTo(cx, cy + r * 0.05); g.lineTo(cx, cy - r * 0.62); g.stroke(); g.beginPath(); g.moveTo(cx + r * 0.05, cy - r * 0.55); g.quadraticCurveTo(cx + r * 0.48, cy - r * 0.3, cx + r * 0.42, cy - r * 0.04); g.lineTo(cx + r * 0.05, cy - r * 0.04); g.closePath(); g.fill(); g.beginPath(); g.moveTo(cx - r * 0.05, cy - r * 0.45); g.quadraticCurveTo(cx - r * 0.38, cy - r * 0.25, cx - r * 0.36, cy - r * 0.04); g.lineTo(cx - r * 0.05, cy - r * 0.04); g.closePath(); g.fill(); T(g, COIN.front, cx, cy + r * 0.5, r * 0.24, { color: d, weight: 900, maxW: r * 1.34 }); }
}
// תיבה עליונה שנפתחה: כרטיס על המסך. state: {i}
export function topBoxCard(g, w, h, s) { const b = TOP_BOXES[s.i]; g.fillStyle = '#6f5a3e'; g.fillRect(0, 0, w, h); g.fillStyle = '#54432d'; g.fillRect(0, 0, w, h * 0.07); g.fillRect(0, h * 0.93, w, h * 0.07); g.save(); g.translate(w * 0.05, h * 0.11); paper(g, w * 0.9, h * 0.78, { seed: 130 + s.i, spots: 9 }); g.restore(); T(g, b.title, w / 2, h * 0.24, h * 0.12, { weight: 900, maxW: w * 0.8 }); rule(g, w * 0.3, h * 0.33, w * 0.7, h * 0.33, 2); block(g, [b.text], w * 0.1, h * 0.37, w * 0.8, h * 0.48, { align: 'center', middle: true, max: h * 0.095, weight: 600 }); }
// תווית לתיבה עליונה, על התיבה עצמה. state: {i}
export function topBoxLabel(g, w, h, s) { paper(g, w, h, { c: '#f3e8cb', seed: s.i + 140, spots: 4 }); frame(g, h * 0.06, h * 0.06, w - h * 0.12, h * 0.88, h * 0.03, P.red); const t = TOP_BOXES[s.i].label; let z = h * 0.36; while (handWidth(t, z) > w * 0.84) z *= 0.97; hand(g, t, w / 2, h * 0.54 + z * 0.5, z, { align: 'center', seed: s.i }); }
// מודעה מהמכבש. state: {i}
export function poster(g, w, h, s) { const q = POSTERS[s.i % POSTERS.length]; paper(g, w, h, { c: '#f3ecd6', seed: 150 + s.i, spots: 10, edge: 0.16 }); frame(g, w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, w * 0.014, '#211a14'); frame(g, w * 0.075, w * 0.075, w * 0.85, h - w * 0.15, w * 0.004, '#211a14'); T(g, q.head, w / 2, h * 0.19, h * 0.115, { weight: 900, color: '#211a14', maxW: w * 0.78 }); g.fillStyle = P.red; g.fillRect(w * 0.2, h * 0.285, w * 0.6, h * 0.014); block(g, [q.text], w * 0.12, h * 0.34, w * 0.76, h * 0.44, { align: 'center', middle: true, max: h * 0.095, weight: 800, color: '#211a14', lh: 1.35 }); T(g, q.foot, w / 2, h * 0.87, h * 0.052, { weight: 700, color: P.red, maxW: w * 0.7 }); }
// לוח השעון (המחוגים נפרדים, או state: {hour, minute} ברדיאנים מ-clockHands)
export function clockFace(g, w, h, s = {}) {
  const r = Math.min(w, h) / 2, cx = w / 2, cy = h / 2; g.fillStyle = P.oakDark; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.fillStyle = P.brass; g.beginPath(); g.arc(cx, cy, r * 0.92, 0, TAU); g.fill(); g.fillStyle = '#f7efd9'; g.beginPath(); g.arc(cx, cy, r * 0.87, 0, TAU); g.fill();
  for (let i = 0; i < 60; i++) { const a = i * TAU / 60, b = i % 5 ? 0.81 : 0.77; g.strokeStyle = P.ink; g.lineWidth = r * (i % 5 ? 0.008 : 0.02); g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 0.84, cy - Math.cos(a) * r * 0.84); g.lineTo(cx + Math.sin(a) * r * b, cy - Math.cos(a) * r * b); g.stroke(); }
  for (let i = 1; i <= 12; i++) { const a = i * TAU / 12; T(g, String(i), cx + Math.sin(a) * r * 0.64, cy - Math.cos(a) * r * 0.64, r * 0.19, { weight: 800, ltr: true, color: i === 6 ? P.red : P.ink }); } T(g, 'שש זה שש', cx, cy + r * 0.32, r * 0.1, { weight: 700, color: '#7a5a38' });
  if (s.hour !== undefined) { const m = (a, L, lw) => { g.strokeStyle = '#1f140b'; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - Math.sin(a) * r * 0.1, cy + Math.cos(a) * r * 0.1); g.lineTo(cx + Math.sin(a) * L, cy - Math.cos(a) * L); g.stroke(); }; m(s.hour, r * 0.42, r * 0.05); m(s.minute, r * 0.68, r * 0.03); } g.fillStyle = P.brass; g.beginPath(); g.arc(cx, cy, r * 0.045, 0, TAU); g.fill();
}

// ---------- המפות, מנתוני העולם ----------
const inside = (p, [x, z]) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const poly = (g, p, X, Z) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1])))); };
export const CITY_LABELS = [ // dx,dy — הזזה ביחידות של 1/100 מרוחב המפה
  { id: 'city_square', t: 'כיכר העיר', dx: 4.2, dy: -1.6, a: 'left' }, { id: 'archive', t: 'הארכיון', dx: 0, dy: 2.9, star: true }, { id: 'old_town_market', t: 'השוק', dx: 0, dy: -2.6 }, { id: 'marina', t: 'המרינה', dx: 0, dy: -2.8 }, { id: 'lighthouse', t: 'המגדלור', dx: 1, dy: 3.6 }, { id: 'port_gate', t: 'הנמל', dx: 1.8, dy: 0, a: 'left' }, { id: 'airport_terminal', t: 'הטרמינל', dx: 0, dy: 2.8 }, { id: 'hospital', t: 'בית החולים', dx: 0, dy: -2.8 }, { id: 'mall', t: 'הקניון', dx: 0, dy: -2.8 }, { id: 'hills_lookout', t: 'התצפית', dx: 0, dy: -2.8 }, { id: 'stadium', t: 'היכל התערוכות', dx: 0, dy: -2.8 }, { id: 'garage_turbo', t: 'המוסך של טורבו', dx: 0, dy: 2.8 }, { id: 'radio_station', t: 'קול טורבו', dx: 0, dy: 2.8 }, { id: 'police_hq', t: 'המשטרה', dx: 1.8, dy: 0.4, a: 'left' }, { id: 'science_museum', t: 'מוזיאון המדע', dx: 1.8, dy: 0.6, a: 'left' },
];
export const BAY_LABELS = [
  { id: 'lighthouse', t: 'המגדלור', dx: 0, dy: 5 }, { id: 'island_harbor', t: 'נמל הדייגים', dx: 0, dy: -4 }, { id: 'marina', t: 'המרינה', dx: 2.4, dy: -1.4, a: 'left' }, { id: 'promenade', t: 'הטיילת', dx: 2.6, dy: 0, a: 'left' }, { id: 'port_containers', t: 'הנמל', dx: 1, dy: 3.6 }, { id: 'old_town_market', t: 'השוק', dx: 0, dy: 3.6 }, { id: 'island_bridge', t: 'גשר האי', dx: 1.5, dy: 3.6 },
];
function mapBase(g, W, v, o) { // v: {x0,z0,k, w,h}
  const X = (x) => (x - v.x0) * v.k, Z = (z) => (z - v.z0) * v.k; g.save(); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip();
  g.fillStyle = o.land; g.fillRect(0, 0, v.w, v.h);
  if (o.areas) for (const a of W.areas) { const c = { park: '#b9c78f', sand: '#ecd9a2', plaza: '#dcc9a0', airfield: '#d3cbb2', yard: '#cbbda2' }[a.kind]; if (c) { poly(g, a.poly, X, Z); g.fillStyle = c; g.fill(); } }
  // קווי מים כמו בתחריט: פסים שהולכים ונחלשים מהחוף
  g.save(); poly(g, W.water.sea, X, Z); g.closePath(); g.fillStyle = o.sea; g.fill(); g.clip(); for (const [d, a] of [[90, 0.1], [60, 0.12], [34, 0.16], [14, 0.22]]) { g.strokeStyle = o.shore; g.globalAlpha = a; g.lineWidth = d * v.k * 2; poly(g, W.water.sea, X, Z); g.closePath(); g.stroke(); poly(g, W.water.island, X, Z); g.closePath(); g.stroke(); } g.restore();
  poly(g, W.water.island, X, Z); g.closePath(); g.fillStyle = o.land; g.fill(); poly(g, W.water.river, X, Z); g.closePath(); g.fillStyle = o.river || o.sea; g.fill();
  g.strokeStyle = o.line; g.lineWidth = Math.max(1.2, 5 * v.k); poly(g, W.water.sea, X, Z); g.stroke(); poly(g, W.water.island, X, Z); g.closePath(); g.stroke();
  if (o.areas) for (const a of W.areas) if (a.kind === 'pier' || a.kind === 'breakwater') { poly(g, a.poly, X, Z); g.fillStyle = '#a08a66'; g.fill(); }
  if (o.roads) { g.lineCap = 'round'; g.lineJoin = 'round'; for (const pass of [0, 1]) for (const [cls, wd, c] of [['dirt', 5, '#a88a5a'], ['lane', 7, '#a08057'], ['street', 9, '#94734a'], ['avenue', 17, '#7d5630'], ['highway', 24, '#8e3a26']]) { if (!pass && !['avenue', 'highway'].includes(cls)) continue; g.strokeStyle = pass ? c : '#f6ecd0'; g.lineWidth = pass ? Math.max(o.min || 0.7, wd * v.k * o.roads) : wd * v.k * o.roads + 2; g.beginPath(); for (const e of W.roads.edges) if (e.cls === cls) e.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.stroke(); } }
  return { X, Z };
}
function railLine(g, W, X, Z, k, c) { g.strokeStyle = c; g.lineWidth = k; poly(g, W.rail.loop, X, Z); g.closePath(); g.stroke(); g.save(); g.lineWidth = k * 2.6; g.setLineDash([k * 0.8, k * 3.4]); g.stroke(); g.restore(); }
function mapLabel(g, x, y, t, size, a = 'center', c = '#2b180a') { g.save(); g.direction = 'rtl'; g.textAlign = a; g.textBaseline = 'middle'; font(g, size, 800); g.lineJoin = 'round'; g.lineWidth = size * 0.3; g.strokeStyle = 'rgba(250,240,212,0.92)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); g.restore(); }
function places(g, W, L, X, Z, S, size) { for (const l of L) { const p = W.poi.find((q) => q.id === l.id); if (!p) continue; const x = X(p.x), y = Z(p.z); g.fillStyle = l.star ? P.red : '#3a2110'; g.beginPath(); g.arc(x, y, S * (l.star ? 0.0085 : 0.006), 0, TAU); g.fill(); g.strokeStyle = '#fbf1d6'; g.lineWidth = S * 0.002; g.stroke(); mapLabel(g, x + l.dx * S / 100, y + l.dy * S / 100, l.t, size, l.a, l.star ? P.red : undefined); } }
const MAPC = { land: '#eadcb4', sea: '#a9c4c2', shore: '#5d8a92', line: '#4b3a22' };
export function cityMap(g, w, h, s) {
  const W = s.world, S = Math.min(w, h), m = S * 0.035; g.fillStyle = P.oakDark; g.fillRect(0, 0, w, h); g.save(); g.translate(m, m); const vw = w - 2 * m, vh = h - 2 * m, k = Math.min(vw, vh) / 4000; const { X, Z } = mapBase(g, W, { x0: (4000 - vw / k) / 2, z0: (4000 - vh / k) / 2, k, w: vw, h: vh }, { ...MAPC, areas: true, roads: 1.25, min: 0.8 });
  railLine(g, W, X, Z, S * 0.0022, '#5a2a63'); places(g, W, CITY_LABELS, X, Z, S, S * 0.026);
  g.fillStyle = 'rgba(247,236,205,0.95)'; round(g, vw * 0.02, vh * 0.025, vw * 0.27, vh * 0.115, S * 0.012); g.fill(); g.strokeStyle = '#7a5426'; g.lineWidth = S * 0.003; g.stroke(); T(g, 'טורבו סיטי', vw * 0.155, vh * 0.068, S * 0.046, { weight: 900 }); T(g, 'מפת העיר והסביבה', vw * 0.155, vh * 0.114, S * 0.022, { weight: 600 });
  rose(g, vw * 0.09, vh * 0.86, S * 0.05, '#5b3d1c'); const L = 1000 * k, sx = vw * 0.18, sy = vh * 0.93; g.fillStyle = '#4b2f16'; g.fillRect(sx, sy, L, S * 0.006); g.fillStyle = '#f7eccd'; g.fillRect(sx + L / 4, sy + 1, L / 4, S * 0.006 - 2); g.fillRect(sx + L * 0.75, sy + 1, L / 4 - 1, S * 0.006 - 2); mapLabel(g, sx + L / 2, sy - S * 0.018, 'קילומטר אחד', S * 0.02); g.restore(); g.restore(); frame(g, m, m, w - 2 * m, h - 2 * m, S * 0.004, P.brass);
}
export function bayMap(g, w, h, s) {
  const W = s.world, S = Math.min(w, h) * 1.12, m = S * 0.03; g.fillStyle = P.oakDark; g.fillRect(0, 0, w, h); g.save(); g.translate(m, m); const vw = w - 2 * m, vh = h - 2 * m, k = vh / 2120; const x0 = 1560 - vw / k, z0 = 1010; const { X, Z } = mapBase(g, W, { x0, z0, k, w: vw, h: vh }, { ...MAPC, sea: '#9dbfc4', areas: true, roads: 0.9, min: 1 });
  g.save(); g.setLineDash([S * 0.012, S * 0.009]); g.lineWidth = S * 0.0035; g.strokeStyle = '#8e3a26'; for (const f of W.paths.ferry) { poly(g, f.pts, X, Z); g.stroke(); } g.strokeStyle = '#33566b'; for (const f of W.paths.ships) { if (f.kind !== 'cargo') continue; poly(g, f.pts, X, Z); g.stroke(); } g.restore();
  places(g, W, BAY_LABELS, X, Z, S, S * 0.034); mapLabel(g, X(480), Z(1390), 'המפרץ', S * 0.07, 'center', '#2f5a68'); mapLabel(g, X(400), Z(1895), 'האי', S * 0.042); mapLabel(g, X(140), Z(1610), 'קו המעבורת', S * 0.026, 'center', '#8e3a26'); rule(g, X(300), Z(1610), X(560), Z(1700), S * 0.002, '#8e3a26', 0.6); mapLabel(g, X(180), Z(2850), 'נתיב האוניות', S * 0.026, 'center', '#33566b');
  g.fillStyle = 'rgba(247,236,205,0.95)'; round(g, vw * 0.02, vh * 0.03, vw * 0.24, vh * 0.15, S * 0.012); g.fill(); g.strokeStyle = '#7a5426'; g.lineWidth = S * 0.003; g.stroke(); T(g, 'מפת המפרץ', vw * 0.14, vh * 0.083, S * 0.048, { weight: 900, maxW: vw * 0.21 }); T(g, 'לשימוש רב־חובלים וסקרנים', vw * 0.14, vh * 0.143, S * 0.024, { weight: 600, maxW: vw * 0.21 }); rose(g, vw * 0.1, vh * 0.42, S * 0.06, '#5b3d1c'); g.restore(); g.restore(); frame(g, m, m, w - 2 * m, h - 2 * m, S * 0.004, P.brass);
}
// שולחן האור: דף בסיס זוהר ועליו השקפים. state: {world, k:{rail,river,streets} 0..1}
export function lightTable(g, w, h, s) {
  const W = s.world, K = s.k || {}; g.fillStyle = '#eef6fb'; g.fillRect(0, 0, w, h); const k = h * 0.94 / 4000, ox = (w - 4000 * k) / 2, oy = h * 0.03, X = (x) => ox + x * k, Z = (z) => oy + z * k; g.strokeStyle = 'rgba(90,120,140,0.22)'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(X(i * 500), Z(0)); g.lineTo(X(i * 500), Z(4000)); g.moveTo(X(0), Z(i * 500)); g.lineTo(X(4000), Z(i * 500)); g.stroke(); }
  g.save(); g.beginPath(); g.rect(X(0), Z(0), 4000 * k, 4000 * k); g.clip(); g.strokeStyle = '#6d8798'; g.lineWidth = h * 0.004; poly(g, W.water.sea, X, Z); g.stroke(); poly(g, W.water.island, X, Z); g.closePath(); g.stroke();
  const layer = (id, f) => { if (!(K[id] > 0)) return; g.save(); g.globalAlpha = Math.min(1, K[id]); g.translate(0, (1 - K[id]) * h * 0.06); f(SLIDES[id].color); g.restore(); };
  layer('river', (c) => { poly(g, W.water.river, X, Z); g.closePath(); g.fillStyle = c; g.globalAlpha *= 0.55; g.fill(); }); layer('streets', (c) => { const old = W.districts.find((d) => d.id === 'oldtown').poly; g.strokeStyle = c; g.lineCap = 'round'; for (const [cls, lw] of [['street', 0.0022], ['lane', 0.0048]]) { g.lineWidth = h * lw; g.globalAlpha = K.streets * (cls === 'lane' ? 1 : 0.35); g.beginPath(); for (const e of W.roads.edges) { const isOld = e.cls === 'lane' && inside(old, e.pts[e.pts.length >> 1]); if (cls === 'lane' ? !isOld : isOld || e.cls === 'highway') continue; e.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); } g.stroke(); } g.globalAlpha = K.streets; g.setLineDash([h * 0.012, h * 0.008]); g.lineWidth = h * 0.0035; poly(g, old, X, Z); g.closePath(); g.stroke(); });
  layer('rail', (c) => { railLine(g, W, X, Z, h * 0.0045, c); for (const t of W.rail.stations) { g.fillStyle = '#fff'; g.strokeStyle = c; g.lineWidth = h * 0.006; g.beginPath(); g.arc(X(t.x), Z(t.z), h * 0.012, 0, TAU); g.fill(); g.stroke(); } }); g.restore();
  const side = ox - h * 0.03; ['rail', 'river', 'streets'].forEach((id, i) => { const q = SLIDES[id], y = h * (0.2 + i * 0.22), on = K[id] > 0.5; const bx = w - side * 0.95, bw = side * 0.9; g.fillStyle = on ? q.color : 'rgba(120,140,150,0.25)'; round(g, bx, y, bw, h * 0.13, h * 0.02); g.fill(); block(g, [q.name], bx + bw * 0.05, y + h * 0.012, bw * 0.9, h * 0.11, { align: 'center', middle: true, max: h * 0.055, weight: 800, color: on ? '#ffffff' : '#4a5c67', lh: 1.15 }); }); T(g, 'שולחן האור', side * 0.52, h * 0.1, h * 0.06, { weight: 900, color: '#3b5160', maxW: side * 0.9 }); block(g, ['מניחים שקף על שקף, ורואים איך העיר מתחברת'], side * 0.06, h * 0.16, side * 0.9, h * 0.5, { align: 'center', max: h * 0.042, weight: 600, color: '#4a5c67' });
}
// שקף יחיד, כמו שהוא מונח במגש. state: {id}
export function slideSheet(g, w, h, s) { const q = SLIDES[s.id]; g.fillStyle = '#e3eef4'; g.fillRect(0, 0, w, h); g.fillStyle = q.color; g.fillRect(0, 0, w, h * 0.3); T(g, q.name, w / 2, h * 0.16, h * 0.2, { color: '#fff', weight: 800, maxW: w * 0.92 }); g.strokeStyle = q.color; g.lineWidth = h * 0.03; g.beginPath(); if (s.id === 'rail') g.ellipse(w / 2, h * 0.65, w * 0.3, h * 0.22, 0, 0, TAU); else if (s.id === 'river') { g.moveTo(w * 0.92, h * 0.5); g.bezierCurveTo(w * 0.6, h * 0.4, w * 0.5, h * 0.95, w * 0.08, h * 0.75); } else for (let i = 0; i < 5; i++) { g.moveTo(w * (0.2 + i * 0.13), h * 0.42); g.lineTo(w * (0.24 + i * 0.13), h * 0.9); g.moveTo(w * 0.15, h * (0.46 + i * 0.1)); g.lineTo(w * 0.85, h * (0.44 + i * 0.1)); } g.stroke(); }

// ---------- אטלס השלטים ----------
export const ATLAS_ITEMS = [
  ['city_map', 640, 640, cityMap, {}], ['bay_map', 832, 624, bayMap, {}],
  ...ROW_SIGNS.map((r) => [r.id, r.right ? 448 : 314, 161, rowSign, { left: r.left, right: r.right }]),
  ...TOPIC_IDS.map((t) => ['plate_' + t, 240, 68, topicPlate, { topic: t }]),
  ...TOPIC_IDS.flatMap((t) => LABELS[t].map((_, i) => [`label_${t}_${i}`, 150, 74, boxLabel, { topic: t, i }])),
  ...TOP_BOXES.map((b, i) => ['top_' + b.id, 150, 74, topBoxLabel, { i }]),
  ...[...TOPIC_IDS, ...SPARE_DRAWERS].map((_, i) => ['drawer_' + i, 126, 46, drawerLabel, { i }]),
  ['sign_front', 512, 120, smallSign, { id: 'front' }], ['sign_hours', 288, 160, smallSign, { id: 'hours' }], ['sign_quiet', 264, 96, smallSign, { id: 'quiet' }], ['sign_maps', 320, 96, smallSign, { id: 'maps' }], ['sign_basement', 320, 96, smallSign, { id: 'basement' }], ['sign_catalog', 384, 96, smallSign, { id: 'catalog' }], ['sign_returns', 264, 96, smallSign, { id: 'returns' }], ['sign_ladder', 200, 80, smallSign, { id: 'ladder' }],
  ...['shipsFront', 'shipsBack', 'returned', 'maps'].map((c) => ['card_' + c, 240, 150, card, { card: c }]),
  ['deed_0', 200, 60, deedPlate, { i: 0 }], ['deed_1', 126, 46, deedPlate, { i: 1 }], ['deed_2', 126, 46, deedPlate, { i: 2 }], ['deed_3', 126, 46, deedPlate, { i: 3 }],
  ['clock', 256, 256, clockFace, {}], ['dial', 224, 224, safeDial, {}], ['safe_note', 190, 236, safeNote, {}], ['poster_0', 180, 256, poster, { i: 0 }], ['poster_1', 180, 256, poster, { i: 1 }], ['poster_2', 180, 256, poster, { i: 2 }],
  ['guest', 280, 210, visitorsBook, { barak: false }], ['cert', 280, 200, certificate, {}], ['coin_front', 96, 96, coin, {}], ['log_last', 180, 240, logbookPage, { page: 4, line: -1 }], ['log_cover', 180, 240, logbookPage, { page: 0 }], ['book_open', 256, 180, openBook, {}], ...['rail', 'river', 'streets'].map((id) => ['slide_' + id, 160, 110, slideSheet, { id }]),
];
// סידור במדפים לפי גובה; ריווח 4 פיקסלים נגד זליגה
export function atlasPlan(size = 2048, pad = 4) { const L = [...ATLAS_ITEMS].sort((a, b) => b[2] - a[2] || b[1] - a[1]), shelves = [], rects = {}; let top = 0; for (const [id, w, h] of L) { let s = shelves.find((q) => q.x + w + pad <= size && h + pad <= q.h); if (!s) { s = { x: 0, y: top, h: h + pad }; top += s.h; shelves.push(s); } rects[id] = { x: s.x, y: s.y, w, h }; s.x += w + pad; } return { w: size, h: top <= 1024 ? 1024 : top <= 2048 ? 2048 : top, used: top, rects }; }
// מצייר את כל האטלס. אפשר לפרוס על כמה פריימים: from/to — טווח בתוך ATLAS_ITEMS
export function drawAtlas(g, world, from = 0, to = ATLAS_ITEMS.length) { const { rects } = atlasPlan(); for (let i = from; i < Math.min(to, ATLAS_ITEMS.length); i++) { const [id, w, h, f, st] = ATLAS_ITEMS[i], r = rects[id]; g.save(); g.beginPath(); g.rect(r.x, r.y, w, h); g.clip(); g.translate(r.x, r.y); f(g, w, h, { ...st, world }); g.restore(); } }

// ---------- כל הציורים, לגיליון התצוגה ולבדיקה ----------
export const SHEET = (world) => [
  ...ATLAS_ITEMS.map(([name, w, h, draw, st]) => ({ name, w, h, draw, state: { ...st, world }, atlas: true })),
  { name: 'cityMap', w: 1100, h: 1100, draw: cityMap, state: { world } }, { name: 'bayMap', w: 1200, h: 900, draw: bayMap, state: { world } },
  { name: 'lightTable 0', w: 960, h: 640, draw: lightTable, state: { world, k: {} } }, { name: 'lightTable 3', w: 960, h: 640, draw: lightTable, state: { world, k: { rail: 1, river: 1, streets: 1 } } },
  ...LOG_PAGES.map((_, page) => ({ name: 'logbook ' + page, w: 750, h: 1000, draw: logbookPage, state: { page, line: -1 } })), { name: 'logbook line 1', w: 750, h: 1000, draw: logbookPage, state: { page: 4, line: 1 } },
  { name: 'visitors לפני', w: 1100, h: 800, draw: visitorsBook, state: { barak: false } }, { name: 'visitors אחרי', w: 1100, h: 800, draw: visitorsBook, state: { barak: true, focus: true } }, { name: 'signature', w: 800, h: 500, draw: signature, state: {} },
  ...Object.keys(DOCS).map((topic) => ({ name: 'doc ' + topic, w: 750, h: 1000, draw: docPage, state: { topic } })), { name: 'newspaper', w: 800, h: 1060, draw: newspaper, state: {} }, { name: 'open book', w: 640, h: 450, draw: openBook, state: {} },
  ...Object.keys(CARDS).map((c) => ({ name: 'card ' + c, w: 560, h: 350, draw: card, state: { card: c } })), ...['ships', 'recipes', 'news'].map((topic) => ({ name: 'catalog ' + topic, w: 640, h: 420, draw: catalogCard, state: { topic } })),
  { name: 'cook book', w: 540, h: 720, draw: bookCover, state: { cook: true } }, ...TOPIC_IDS.flatMap((topic) => TOPICS[topic].books.map((title, i) => ({ name: `book ${topic} ${i}`, w: 360, h: 480, draw: bookCover, state: { topic, title } }))),
  { name: 'certificate', w: 1000, h: 720, draw: certificate, state: {} }, { name: 'coin a', w: 360, h: 360, draw: coin, state: {} }, { name: 'coin b', w: 360, h: 360, draw: coin, state: { side: 'back' } }, { name: 'safeNote', w: 420, h: 520, draw: safeNote, state: {} }, { name: 'safeDial 2', w: 400, h: 400, draw: safeDial, state: { angle: 2 * TAU / 10 } }, { name: 'safePanel', w: 900, h: 420, draw: safePanel, state: { set: [2, 5, 0], marks: ['hit', 'near', null], i: 1, known: [true, false, true] } },
  { name: 'clock', w: 420, h: 420, draw: clockFace, state: { hour: (17.5 / 12) * TAU, minute: Math.PI } }, ...POSTERS.map((_, i) => ({ name: 'poster ' + i, w: 420, h: 600, draw: poster, state: { i } })), ...TOP_BOXES.map((_, i) => ({ name: 'topBox ' + i, w: 640, h: 400, draw: topBoxCard, state: { i } })), { name: 'rowSign lit', w: 896, h: 322, draw: rowSign, state: { left: 'ships', right: 'buildings', lit: 'ships' } },
];

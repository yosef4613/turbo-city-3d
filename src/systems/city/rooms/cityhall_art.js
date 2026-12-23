// העירייה (מכונה 63) — ציורי הקנבס. חתימה אחת: draw(g, w, h, state). הציור ממלא את המלבן (0,0,w,h) בכל גודל. בלי קובצי תמונה.
// סמל העיר הוא הלוגו של העירייה מהמשחק הקודם (quarry/brands, ‏cityhall/logo): מעבירים אותו ב-state.part, ואם חסר מצויר סמל חלופי.
// ATLAS_ITEMS / atlasPlan / drawAtlas — האטלס; SHEET(world, part) — כל הציורים לגיליון תצוגה ולבדיקה.
import { FONT } from './archive_font.js';
import { hand, handWidth } from './archive_hand.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import { SIGNS, SERVICES, HISTORY, EVENTS, DEED, CONTRACT, SPEECH, COUNCIL_TEXT, GUEST_BOOK, QUEUE_TEXT, WELCOME, MODEL_TEXT } from './cityhall_text.js';
import { PAL as P } from './cityhall_data.js';

const TAU = Math.PI * 2;
const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const loadEmblem = async () => (await import('../../../../quarry/brands/data/city_1.js')).default['cityhall/logo'];

/* ---------- עזרים ---------- */
const font = (g, s, w = 700) => { g.font = `${w} ${Math.max(6, s).toFixed(1)}px ${FONT}`; };
function T(g, s, x, y, size, o = {}) { // טקסט בעברית; maxW — מקטין עד שנכנס
  g.save(); g.direction = o.ltr ? 'ltr' : 'rtl'; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.fillStyle = o.color || P.ink;
  font(g, size, o.weight); if (o.maxW) { const m = g.measureText(s).width; if (m > o.maxW) font(g, size * o.maxW / m, o.weight); }
  g.fillText(s, x, y); g.restore();
}
function wrap(text, maxW, measure) { const out = []; let cur = ''; for (const w of String(text).split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && measure(n) > maxW) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; }
/** פסקאות בתוך מלבן: בוחר את הגודל הגדול ביותר שנכנס */
function block(g, paras, x, y, w, h, o = {}) {
  const lh = o.lh || 1.38, gap = o.gap ?? 0.4;
  let size = o.max || 40, lines;
  for (; ; size -= 0.5) {
    font(g, size, o.weight || 500);
    lines = paras.map((p) => wrap(p, w, (s) => g.measureText(s).width));
    if (size <= 4 || lines.reduce((a, l) => a + l.length, 0) * size * lh + (paras.length - 1) * gap * size <= h) break;
  }
  const used = lines.reduce((a, l) => a + l.length, 0) * size * lh + (paras.length - 1) * gap * size;
  let cy = y + size * lh * 0.5 + (o.middle ? Math.max(0, h - used) / 2 : 0);
  const cx = o.align === 'center' ? x + w / 2 : x + w;
  for (const l of lines) { for (const s of l) { T(g, s, cx, cy, size, { align: o.align === 'center' ? 'center' : 'right', weight: o.weight || 500, color: o.color }); cy += size * lh; } cy += gap * size; }
}
const fillR = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const strokeR = (g, c, lw, x, y, w, h) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(x, y, w, h); };
const rule = (g, x0, y0, x1, y1, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
function paper(g, w, h, o = {}) {
  fillR(g, o.c || P.paper, 0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
  gr.addColorStop(0, 'rgba(120,80,30,0)'); gr.addColorStop(1, `rgba(120,80,30,${o.edge ?? 0.25})`); fillR(g, gr, 0, 0, w, h);
  const s = o.seed || 1, m = Math.min(w, h);
  for (let i = 0; i < (o.spots ?? 18); i++) disc(g, rnd(s + i * 3 + 1) * w, rnd(s + i * 5 + 2) * h, m * (0.003 + rnd(s + i * 7) * 0.016), 'rgba(110,72,28,0.06)');
}
function gold(g, y, h) { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, '#f0d58a'); k.addColorStop(0.5, P.gold); k.addColorStop(1, '#8f6a24'); return k; }
function wood(g, w, h, c = P.woodDark) { fillR(g, c, 0, 0, w, h); for (let i = 0; i < 12; i++) fillR(g, `rgba(${i % 2 ? '255,215,160' : '20,8,0'},${(0.03 + rnd(i) * 0.05).toFixed(3)})`, 0, rnd(i + 40) * h, w, h * (0.01 + rnd(i + 80) * 0.04)); }

/* ---------- סמל העיר ---------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
function emblemArt(g, part, x, y, w, h) {
  if (part) { drawFine(g, part, x, y, w, h, 'contain', mk); return; }
  // חלופה: מגדלור וגלים בתוך קשת
  const s = Math.min(w, h), cx = x + w / 2, cy = y + h / 2;
  disc(g, cx, cy, s * 0.46, P.wine); g.strokeStyle = P.gold; g.lineWidth = s * 0.025; g.beginPath(); g.arc(cx, cy, s * 0.43, 0, TAU); g.stroke();
  poly(g, [[cx - s * 0.07, cy + s * 0.1], [cx - s * 0.04, cy - s * 0.2], [cx + s * 0.04, cy - s * 0.2], [cx + s * 0.07, cy + s * 0.1]], '#f4e6c2'); disc(g, cx, cy - s * 0.23, s * 0.045, P.gold);
  for (let i = 0; i < 3; i++) { g.strokeStyle = P.gold; g.lineWidth = s * 0.018; g.beginPath(); for (let k = 0; k <= 20; k++) { const px = cx - s * 0.24 + k * s * 0.024, py = cy + s * (0.14 + i * 0.05) + Math.sin(k * 0.95) * s * 0.012; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
  T(g, 'טורבו סיטי', cx, cy + s * 0.34, s * 0.085, { color: '#f4e6c2', weight: 900 });
}
/** state: {part, round} — round: מדליון עגול לרצפת השיש; בלי — לוח לקיר */
export function emblem(g, w, h, s = {}) {
  if (s.round) {
    const r = Math.min(w, h) / 2, cx = w / 2, cy = h / 2;
    fillR(g, P.marble, 0, 0, w, h); disc(g, cx, cy, r * 0.985, gold(g, cy - r, r * 2)); disc(g, cx, cy, r * 0.93, P.marbleDark);
    for (let i = 0; i < 32; i++) { const a = (i * TAU) / 32; poly(g, [[cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92], [cx + Math.cos(a + 0.098) * r * 0.82, cy + Math.sin(a + 0.098) * r * 0.82], [cx + Math.cos(a - 0.098) * r * 0.82, cy + Math.sin(a - 0.098) * r * 0.82]], i % 2 ? P.gold : P.marble); }
    disc(g, cx, cy, r * 0.82, gold(g, cy - r, r * 2)); disc(g, cx, cy, r * 0.79, '#49020c');
    g.save(); g.beginPath(); g.arc(cx, cy, r * 0.79, 0, TAU); g.clip(); emblemArt(g, s.part, cx - r * 0.77, cy - r * 0.64, r * 1.54, r * 1.26); g.restore();
    return;
  }
  fillR(g, '#49020c', 0, 0, w, h); emblemArt(g, s.part, w * 0.03, h * 0.03, w * 0.94, h * 0.94); strokeR(g, gold(g, 0, h), Math.min(w, h) * 0.03, 0, 0, w, h);
}

/* ---------- שלטים ---------- */
export function sign(g, w, h, s) {
  const q = SIGNS[s.id];
  wood(g, w, h); strokeR(g, P.brass, h * 0.035, h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
  T(g, q.title, w / 2, h * 0.39, h * 0.42, { color: '#ffe9bd', weight: 900, maxW: w * 0.86 }); T(g, q.sub, w / 2, h * 0.74, h * 0.2, { color: '#e6c98e', weight: 600, maxW: w * 0.86 });
}
export function welcome(g, w, h) {
  fillR(g, P.white, 0, 0, w, h); strokeR(g, gold(g, 0, h), h * 0.06, h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  T(g, WELCOME.title, w / 2, h * 0.4, h * 0.42, { color: P.wine, weight: 900, maxW: w * 0.9 }); T(g, WELCOME.sub, w / 2, h * 0.76, h * 0.2, { color: '#7a5a2a', maxW: w * 0.8 });
}
function icon(g, id, x, y, s, c) { // אייקון של שירות או לוח; מרכז (x,y), גודל s
  g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = s * 0.07; g.lineJoin = 'round'; g.lineCap = 'round';
  const L = (...p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); g.stroke(); };
  if (id === 'map') { L([-0.45, -0.32], [-0.15, -0.42], [0.15, -0.32], [0.45, -0.42], [0.45, 0.32], [0.15, 0.42], [-0.15, 0.32], [-0.45, 0.42], [-0.45, -0.32]); L([-0.15, -0.42], [-0.15, 0.32]); L([0.15, -0.32], [0.15, 0.42]); }
  else if (id === 'biz') { L([-0.4, 0.42], [-0.4, -0.05], [0.4, -0.05], [0.4, 0.42], [-0.4, 0.42]); L([-0.48, -0.05], [-0.36, -0.4], [0.36, -0.4], [0.48, -0.05]); L([-0.1, 0.42], [-0.1, 0.14], [0.12, 0.14], [0.12, 0.42]); }
  else if (id === 'permit') { g.beginPath(); g.arc(0, -0.08 * s, 0.34 * s, 0, TAU); g.stroke(); L([-0.14, -0.08], [-0.03, 0.04], [0.17, -0.2]); L([-0.18, 0.22], [-0.26, 0.48], [0, 0.34], [0.26, 0.48], [0.18, 0.22]); }
  else if (id === 'lost') { L([-0.42, -0.05], [0.42, -0.05], [0.34, 0.42], [-0.34, 0.42], [-0.42, -0.05]); g.beginPath(); g.arc(0, -0.28 * s, 0.14 * s, Math.PI, TAU * 1.15); g.stroke(); disc(g, 0, -0.1 * s, s * 0.04, c); }
  else if (id === 'ship') { poly(g, [[-0.45 * s, 0.15 * s], [0.45 * s, 0.15 * s], [0.28 * s, 0.4 * s], [-0.3 * s, 0.4 * s]], c); L([0, 0.15], [0, -0.45]); poly(g, [[0.03 * s, -0.42 * s], [0.38 * s, 0.05 * s], [0.03 * s, 0.05 * s]], c); poly(g, [[-0.05 * s, -0.3 * s], [-0.32 * s, 0.05 * s], [-0.05 * s, 0.05 * s]], c); }
  else if (id === 'crate') { L([-0.38, -0.34], [0.38, -0.34], [0.38, 0.4], [-0.38, 0.4], [-0.38, -0.34]); L([-0.38, -0.34], [0.38, 0.4]); L([0.38, -0.34], [-0.38, 0.4]); }
  else if (id === 'bridge') { L([-0.48, 0.1], [0.48, 0.1]); g.beginPath(); g.arc(0, 0.42 * s, 0.32 * s, Math.PI, TAU); g.stroke(); for (const k of [-0.4, -0.2, 0, 0.2, 0.4]) L([k, 0.1], [k, -0.14]); L([-0.48, -0.14], [0.48, -0.14]); }
  else if (id === 'lighthouse') { poly(g, [[-0.16 * s, 0.42 * s], [-0.09 * s, -0.2 * s], [0.09 * s, -0.2 * s], [0.16 * s, 0.42 * s]], c); disc(g, 0, -0.32 * s, s * 0.09, c); L([0.2, -0.34], [0.46, -0.42]); L([-0.2, -0.34], [-0.46, -0.42]); L([-0.45, 0.44], [0.45, 0.44]); }
  g.restore();
}
const SERVICE_COLOR = { map: '#1f4a6e', biz: '#2f5d3a', permit: '#7a2a5a', lost: '#8a5a14' };
export function counterSign(g, w, h, s) {
  const q = SERVICES.find((v) => v.id === s.id), c = SERVICE_COLOR[s.id];
  fillR(g, c, 0, 0, w, h); strokeR(g, P.gold, h * 0.04, h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  disc(g, w - h * 0.52, h * 0.5, h * 0.34, '#fff6de'); T(g, String(q.counter), w - h * 0.52, h * 0.52, h * 0.46, { color: c, weight: 900, ltr: true });
  icon(g, s.id, h * 0.48, h * 0.5, h * 0.55, '#ffe9bd');
  const x = h * 0.9, mw = w - h * 1.9;
  T(g, q.sign, x + mw / 2, h * 0.39, h * 0.34, { color: '#fff6de', weight: 900, maxW: mw }); T(g, q.sub, x + mw / 2, h * 0.72, h * 0.2, { color: '#ffe0a0', maxW: mw });
}
/** לוח התור. state: {view} — התוצאה של queueView */
export function queueBoard(g, w, h, s = {}) {
  const v = s.view || { now: 40, counter: 1, mine: null, ready: false, history: [] };
  fillR(g, '#0b1116', 0, 0, w, h); strokeR(g, '#3a4650', h * 0.035, 0, 0, w, h);
  const digit = (t, x, y, size, c) => T(g, String(t), x, y, size, { color: c, weight: 900, ltr: true });
  // ימין: המספר הנקרא. שמאל: הקודמים, ומה יש לכם ביד
  T(g, 'מספר', w * 0.84, h * 0.14, h * 0.1, { color: '#8fb6c8' }); digit(v.now, w * 0.84, h * 0.46, h * 0.44, v.ready ? '#7dff9a' : '#ffb020');
  T(g, 'דלפק', w * 0.56, h * 0.14, h * 0.1, { color: '#8fb6c8' }); digit(v.counter, w * 0.56, h * 0.46, h * 0.44, '#ffffff');
  rule(g, w * 0.415, h * 0.08, w * 0.415, h * 0.72, h * 0.008, '#2b3943'); rule(g, w * 0.7, h * 0.08, w * 0.7, h * 0.72, h * 0.008, '#2b3943');
  T(g, 'קודם', w * 0.21, h * 0.13, h * 0.09, { color: '#8fb6c8' });
  (v.history || []).forEach((r, i) => T(g, `${r.n}  ·  דלפק ${r.counter}`, w * 0.21, h * (0.29 + i * 0.17), h * 0.11, { color: '#5f7a88', maxW: w * 0.36 }));
  fillR(g, v.ready ? '#11492a' : '#152029', 0, h * 0.76, w, h * 0.24);
  const line = v.mine == null ? `${QUEUE_TEXT.take} · המכונה ליד הכניסה לאגף` : v.ready ? QUEUE_TEXT.ready.replace('{n}', v.mine).replace('{c}', v.mineCounter) : `המספר שלכם: ${v.mine} · דלפק ${v.mineCounter} · כבר מגיעים`;
  T(g, line, w / 2, h * 0.885, h * 0.11, { color: v.ready ? '#c9ffd6' : '#d8e8f0', weight: 800, maxW: w * 0.92 });
}
/** פתק מהמכונה. state: {n, counter} */
export function ticketSlip(g, w, h, s = {}) {
  paper(g, w, h, { c: '#fbf7ea', spots: 4, edge: 0.1 });
  T(g, 'עיריית טורבו סיטי', w / 2, h * 0.13, h * 0.085, { maxW: w * 0.9 }); T(g, String(s.n ?? 41), w / 2, h * 0.45, h * 0.4, { weight: 900, ltr: true });
  T(g, 'דלפק ' + (s.counter ?? 1), w / 2, h * 0.74, h * 0.13, { weight: 800 }); T(g, 'שמרו על הפתק', w / 2, h * 0.9, h * 0.075, { color: '#6a5a40' });
}

/* ---------- לוח אירועים, היסטוריה, הצבעות, ספר אורחים, דגל ---------- */
const pick = (list, flags = {}) => [...list].reverse().find((v) => !v.need || flags[v.need]);
export function events(g, w, h, s = {}) {
  const v = pick(EVENTS.versions, s.flags);
  wood(g, w, h, '#8a6a46'); const m = h * 0.045; g.save(); g.translate(m, m); const iw = w - 2 * m, ih = h - 2 * m;
  paper(g, iw, ih, { c: '#f7efd8', seed: 7, spots: 14 });
  fillR(g, P.wine, 0, 0, iw, ih * 0.25); T(g, EVENTS.title, iw / 2, ih * 0.07, ih * 0.062, { color: '#f4dfa6', maxW: iw * 0.9 }); T(g, v.head, iw / 2, ih * 0.175, ih * 0.11, { color: '#fff6de', weight: 900, maxW: iw * 0.92 });
  v.rows.forEach(([where, what], i) => {
    const y = ih * (0.34 + i * 0.165), c = ['#1f4a6e', '#2f5d3a', '#8a5a14', '#7a2a5a'][i % 4];
    fillR(g, c, iw * 0.76, y - ih * 0.055, iw * 0.2, ih * 0.11); T(g, where, iw * 0.86, y, ih * 0.058, { color: '#fff', weight: 800, maxW: iw * 0.18 });
    T(g, what, iw * 0.73, y, ih * 0.065, { align: 'right', maxW: iw * 0.69 }); rule(g, iw * 0.05, y + ih * 0.082, iw * 0.95, y + ih * 0.082, ih * 0.004, '#c9b98f');
  });
  g.restore();
}
export function history(g, w, h, s) {
  const q = HISTORY.find((x) => x.id === s.id), v = pick(q.versions, s.flags);
  paper(g, w, h, { c: '#f3ead2', seed: s.id.length * 7, spots: 12 }); strokeR(g, P.woodDark, h * 0.03, h * 0.015, h * 0.015, w - h * 0.03, h * 0.97);
  fillR(g, '#33513f', h * 0.05, h * 0.05, w - h * 0.1, h * 0.22); icon(g, q.icon, h * 0.17, h * 0.16, h * 0.17, '#f4dfa6');
  T(g, q.title, w / 2 + h * 0.1, h * 0.165, h * 0.13, { color: '#fff6de', weight: 900, maxW: w - h * 0.55 });
  block(g, v.text, w * 0.06, h * 0.31, w * 0.88, h * 0.64, { max: h * 0.095, middle: true, align: 'center', weight: 600 });
}
/** state: {rows} — boardRows(state) */
export function voteBoard(g, w, h, s = {}) {
  const rows = s.rows || [];
  wood(g, w, h, '#5a3b22'); fillR(g, '#1e3a2c', w * 0.035, h * 0.05, w * 0.93, h * 0.9);
  T(g, COUNCIL_TEXT.board, w / 2, h * 0.13, h * 0.1, { color: '#f4dfa6', weight: 900, maxW: w * 0.8 }); rule(g, w * 0.08, h * 0.21, w * 0.92, h * 0.21, h * 0.008, '#7f9a86');
  if (!rows.length) { T(g, COUNCIL_TEXT.empty, w / 2, h * 0.55, h * 0.085, { color: '#cfe0d2', maxW: w * 0.82 }); return; }
  rows.slice(-7).forEach((r, i) => {
    const y = h * (0.29 + i * 0.097);
    T(g, r.title, w * 0.92, y, h * 0.064, { color: '#f2f0e4', align: 'right', maxW: w * 0.52 });
    T(g, `${r.yes} : ${r.no}`, w * 0.33, y, h * 0.064, { color: '#cfe0d2', ltr: true });
    T(g, r.passed ? 'עברה' : 'נדחתה', w * 0.15, y, h * 0.064, { color: r.passed ? '#9dffb0' : '#ffa99a', weight: 900 });
  });
}
/** state: {entries} — guestEntries(state) */
export function guestBook(g, w, h, s = {}) {
  const E = s.entries || GUEST_BOOK.entries;
  fillR(g, P.woodDark, 0, 0, w, h); const m = h * 0.035; g.save(); g.translate(m, m); paper(g, w - 2 * m, h - 2 * m, { seed: 12, spots: 12 }); g.restore();
  rule(g, w / 2, m, w / 2, h - m, h * 0.01, 'rgba(120,80,30,0.45)');
  T(g, GUEST_BOOK.title, w * 0.74, h * 0.15, h * 0.09, { weight: 900, maxW: w * 0.4 });
  E.slice(-4).forEach(([who, text], i) => {
    const right = i < 2, x = right ? w * 0.54 : w * 0.05, y = h * (right ? 0.29 + i * 0.32 : 0.14 + (i - 2) * 0.4), bw = w * 0.41;
    block(g, [text], x, y, bw, h * 0.17, { max: h * 0.064, align: 'center', color: '#27324a' });
    let z = h * 0.085; while (handWidth(who, z) > bw * 0.9 && z > 6) z *= 0.95;
    hand(g, who, x + bw, y + h * 0.27, z, { color: '#5a2a18', seed: i });
  });
}
export function flag(g, w, h) {
  fillR(g, P.wine, 0, 0, w, h); fillR(g, gold(g, 0, h), 0, h * 0.06, w, h * 0.025); fillR(g, gold(g, 0, h), 0, h * 0.8, w, h * 0.025);
  // מגדלור על גלים: מה שרואים מרחוק. הסמל המלא — על הקירות
  disc(g, w / 2, h * 0.4, w * 0.36, '#f4e6c2'); icon(g, 'lighthouse', w / 2, h * 0.4, w * 0.56, P.wine);
  T(g, 'טורבו', w / 2, h * 0.63, w * 0.24, { color: '#f4e6c2', weight: 900 }); T(g, 'סיטי', w / 2, h * 0.73, w * 0.24, { color: '#f4e6c2', weight: 900 });
  g.fillStyle = P.gold; for (let i = 0; i < 9; i++) g.fillRect((i + 0.25) * (w / 9), h * 0.9, w / 18, h * 0.1);
}

/* ---------- השטר, החוזה, הנאום ---------- */
// חותם העיר: נשר מעל עוגן, עם הסדק הקטן בכנף (כמו ב-missions/actions/props.js ובארכיון)
export function seal(g, cx, cy, r, c = 'rgba(150,30,30,0.88)', label = DEED.seal) {
  g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.07; g.lineCap = 'round';
  for (const k of [1, 0.84]) { g.beginPath(); g.arc(cx, cy, r * k, 0, TAU); g.stroke(); }
  rule(g, cx, cy - r * 0.35, cx, cy + r * 0.42, r * 0.08, c); g.beginPath(); g.arc(cx, cy + r * 0.12, r * 0.33, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); rule(g, cx - r * 0.2, cy - r * 0.15, cx + r * 0.2, cy - r * 0.15, r * 0.08, c);
  g.beginPath(); g.moveTo(cx, cy - r * 0.42); g.quadraticCurveTo(cx - r * 0.35, cy - r * 0.72, cx - r * 0.66, cy - r * 0.42); g.quadraticCurveTo(cx - r * 0.36, cy - r * 0.48, cx, cy - r * 0.28); g.quadraticCurveTo(cx + r * 0.36, cy - r * 0.48, cx + r * 0.66, cy - r * 0.42); g.quadraticCurveTo(cx + r * 0.35, cy - r * 0.72, cx, cy - r * 0.42); g.fill();
  disc(g, cx, cy - r * 0.49, r * 0.08, c);
  rule(g, cx + r * 0.4, cy - r * 0.6, cx + r * 0.47, cy - r * 0.48, r * 0.035, '#f3ead2'); rule(g, cx + r * 0.47, cy - r * 0.48, cx + r * 0.43, cy - r * 0.4, r * 0.035, '#f3ead2');
  if (label) T(g, label, cx, cy + r * 0.62, r * 0.2, { color: c, weight: 800, maxW: r });
  g.restore();
}
/** state: {framed} — framed: במסגרת זהב על הקיר, עם לוחית */
export function deed(g, w, h, s = {}) {
  let x = 0, y = 0, pw = w, ph = h;
  if (s.framed) {
    fillR(g, gold(g, 0, h), 0, 0, w, h); strokeR(g, '#6b4d18', w * 0.014, w * 0.03, w * 0.03, w * 0.94, h - w * 0.06);
    fillR(g, '#3a2414', w * 0.065, w * 0.065, w * 0.87, h - w * 0.13);
    x = w * 0.095; y = w * 0.095; pw = w * 0.81; ph = h - w * 0.19 - h * 0.085;
    fillR(g, gold(g, y + ph + h * 0.012, h * 0.055), w * 0.16, y + ph + h * 0.012, w * 0.68, h * 0.055); T(g, DEED.plaque, w / 2, y + ph + h * 0.041, h * 0.03, { color: '#2e1c06', weight: 800, maxW: w * 0.65 });
  }
  g.save(); g.translate(x, y); paper(g, pw, ph, { c: '#ead9ae', seed: 33, spots: 24, edge: 0.38 });
  strokeR(g, '#7a5426', pw * 0.008, pw * 0.05, pw * 0.05, pw * 0.9, ph - pw * 0.1);
  T(g, DEED.title, pw / 2, ph * 0.14, pw * 0.13, { weight: 900, maxW: pw * 0.8 }); rule(g, pw * 0.25, ph * 0.21, pw * 0.75, ph * 0.21, pw * 0.006, '#7a5426');
  block(g, [DEED.text], pw * 0.11, ph * 0.24, pw * 0.78, ph * 0.43, { max: pw * 0.085, align: 'center', middle: true, weight: 700 });
  let z = pw * 0.085; while (handWidth(DEED.sign, z) > pw * 0.46) z *= 0.96;
  hand(g, DEED.sign, pw * 0.88, ph * 0.8, z, { color: '#3b2410', seed: 4 }); rule(g, pw * 0.46, ph * 0.83, pw * 0.9, ph * 0.83, pw * 0.004, '#7a5426');
  seal(g, pw * 0.25, ph * 0.79, pw * 0.14);
  g.restore();
}
function contractPage(g, w, h) {
  paper(g, w, h, { c: '#fbf8ee', seed: 44, spots: 4, edge: 0.1 });
  fillR(g, P.blue, 0, 0, w, h * 0.035);
  T(g, CONTRACT.title, w / 2, h * 0.12, w * 0.12, { weight: 900, color: '#14202e' });
  CONTRACT.parties.forEach((l, i) => T(g, l, w * 0.91, h * (0.21 + i * 0.055), w * 0.056, { align: 'right', weight: 800, maxW: w * 0.82 }));
  rule(g, w * 0.09, h * 0.315, w * 0.91, h * 0.315, w * 0.004, '#8a93a0');
  block(g, CONTRACT.clauses, w * 0.09, h * 0.34, w * 0.82, h * 0.42, { max: w * 0.055, color: '#1c242e' });
  CONTRACT.signs.forEach((l, i) => { const x = w * (i ? 0.29 : 0.71); rule(g, x - w * 0.17, h * 0.87, x + w * 0.17, h * 0.87, w * 0.004, '#333'); T(g, l, x, h * 0.915, w * 0.048, { color: '#444' }); });
  T(g, 'X', w * 0.86, h * 0.845, w * 0.07, { color: P.blue, ltr: true, weight: 900 });
}
/** state: {folder, torn, framed} — folder: תיק עור סגור (לפני שהמכירה ידועה) */
export function contract(g, w, h, s = {}) {
  if (s.folder && !s.torn) {
    wood(g, w, h, '#4a1c18'); strokeR(g, P.gold, w * 0.012, w * 0.06, w * 0.06, w * 0.88, h - w * 0.12);
    seal(g, w / 2, h * 0.34, w * 0.19, P.gold, '');
    T(g, CONTRACT.folder, w / 2, h * 0.63, w * 0.11, { color: '#f4dfa6', weight: 900, maxW: w * 0.78 }); T(g, CONTRACT.folderSub, w / 2, h * 0.73, w * 0.065, { color: '#e0c586', maxW: w * 0.7 });
    return;
  }
  if (!s.torn) { contractPage(g, w, h); return; }
  if (s.framed) { fillR(g, '#3a2414', 0, 0, w, h); strokeR(g, P.gold, h * 0.05, h * 0.025, h * 0.025, w - h * 0.05, h * 0.95); fillR(g, '#efe8d6', h * 0.08, h * 0.08, w - h * 0.16, h * 0.84); }
  else fillR(g, P.woodDark, 0, 0, w, h);
  // שני חצאים של אותו דף, עם קרע משונן ביניהם
  const pw = Math.min(w, h * 1.1) * (s.framed ? 0.62 : 0.62), ph = Math.min(h * (s.framed ? 0.78 : 0.92), pw * 1.32), teeth = 14;
  const edge = [...Array(teeth + 1).keys()].map((i) => [pw * (0.5 + (i % 2 ? 0.05 : -0.04) + (rnd(i + 5) - 0.5) * 0.05), (ph * i) / teeth]);
  for (const side of [-1, 1]) {
    g.save(); g.translate(w / 2 + side * w * 0.07, h / 2); g.rotate(side * 0.07); g.translate(-pw / 2, -ph / 2);
    g.beginPath(); if (side < 0) { g.moveTo(0, 0); edge.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(0, ph); } else { g.moveTo(pw, 0); edge.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(pw, ph); }
    g.closePath(); g.clip(); contractPage(g, pw, ph); g.restore();
  }
  g.save(); g.translate(w / 2, h / 2); g.rotate(-0.3); const c = 'rgba(178,30,24,0.9)', bw = w * 0.42, bh = h * 0.17;
  fillR(g, 'rgba(251,248,238,0.82)', -bw / 2, -bh / 2, bw, bh); strokeR(g, c, bh * 0.1, -bw / 2, -bh / 2, bw, bh); T(g, CONTRACT.torn, 0, bh * 0.04, bh * 0.72, { color: c, weight: 900 }); g.restore();
}
export function speech(g, w, h) {
  paper(g, w, h, { c: '#fdf9e8', seed: 55, spots: 8, edge: 0.12 });
  for (let y = h * 0.135; y < h; y += h * 0.0655) rule(g, 0, y, w, y, 1, 'rgba(80,130,190,0.22)');
  rule(g, w * 0.93, 0, w * 0.93, h, w * 0.003, 'rgba(200,60,50,0.4)');
  T(g, SPEECH.title, w * 0.9, h * 0.06, h * 0.042, { align: 'right', weight: 900, maxW: w * 0.82 });
  SPEECH.lines.forEach(([text, crossed, note], i) => {
    const y = h * (0.115 + i * 0.0655), x = w * (0.9 - (i % 3) * 0.012), size = h * 0.031, maxW = w * (note ? 0.52 : 0.82);
    g.save(); font(g, size, 500); const tw = Math.min(maxW, g.measureText(text).width); g.restore();
    T(g, text, x, y, size, { align: 'right', maxW, color: '#22293a' });
    if (crossed) { g.strokeStyle = i % 2 ? '#22293a' : '#a3281c'; g.lineWidth = h * 0.0035; g.beginPath(); for (let k = 0; k <= 12; k++) { const px = x - (tw * k) / 12, py = y + (k % 2 ? -1 : 1) * size * (0.1 + rnd(i * 13 + k) * 0.2); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
    if (note) { let z = h * 0.03; while (handWidth(note, z) > w * 0.25) z *= 0.95; hand(g, note, w * 0.31, y + h * 0.012, z, { color: '#a3281c', seed: i }); }
  });
  // שרבוט של מדרכה בתחתית
  for (let i = 0; i < 6; i++) strokeR(g, 'rgba(40,50,70,0.5)', 1.5, w * (0.08 + i * 0.055), h * 0.955 - (i % 2) * 3, w * 0.05, h * 0.022);
}

/* ---------- הדגם מלמעלה (לבחירת מקום, ולבדיקה מול המפה) ---------- state: {model, selected} */
export function modelTop(g, w, h, s) {
  const m = s.model, k = Math.min(w, h) / m.size, X = (mx) => w / 2 - mx * k, Y = (mz) => h / 2 - mz * k; // כמו שרואים מהעוגן: צפון למעלה, מזרח מימין
  fillR(g, m.palette[0], 0, 0, w, h);
  const P3 = m.positions, order = [...Array(m.triangles).keys()].map((i) => ({ i, y: (P3[i * 9 + 1] + P3[i * 9 + 4] + P3[i * 9 + 7]) / 3 })).sort((a, b) => a.y - b.y);
  for (const { i } of order) {
    const o = i * 9, p = [0, 3, 6].map((d) => [X(P3[o + d]), Y(P3[o + d + 2])]);
    if (Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) < 0.05) continue;
    const c = m.palette[m.colors[i]]; poly(g, p, c); g.strokeStyle = c; g.lineWidth = 0.6; g.stroke();
  }
  if (s.selected == null) return;
  m.places.forEach((p, i) => { if (i !== s.selected) disc(g, X(p.x), Y(p.z), w * 0.006, '#5a0d18'); });
  const p = m.places[s.selected], px = X(p.x), py = Y(p.z);
  disc(g, px, py, w * 0.03, 'rgba(255,230,90,0.45)'); disc(g, px, py, w * 0.012, '#ffcf1a');
  const bw = w * 0.5, bx = Math.max(w * 0.02, Math.min(w * 0.98 - bw, px - bw / 2)), by = py > h * 0.25 ? py - h * 0.14 : py + h * 0.05;
  fillR(g, 'rgba(30,16,6,0.9)', bx, by, bw, h * 0.095); T(g, p.name, bx + bw / 2, by + h * 0.033, h * 0.042, { color: '#ffe9bd', weight: 900, maxW: bw * 0.92 }); T(g, p.note, bx + bw / 2, by + h * 0.072, h * 0.026, { color: '#e6c98e', maxW: bw * 0.94 });
  T(g, MODEL_TEXT.title, w * 0.86, h * 0.04, h * 0.036, { weight: 900, maxW: w * 0.24 });
}

/* ---------- אטלס השלטים ---------- [מזהה, רוחב, גובה, ציור, מצב]. מה שחי (לוחות, מסכים) מצויר מחדש באותו מלבן */
export const ATLAS_ITEMS = [
  ['emblem_floor', 640, 640, emblem, { round: true }], ['emblem_wall', 512, 406, emblem, {}],
  ['welcome', 576, 128, welcome, {}],
  ...Object.keys(SIGNS).map((id) => ['sign_' + id, 384, 96, sign, { id }]),
  ...SERVICES.map((s) => ['counter_' + s.id, 384, 120, counterSign, { id: s.id }]),
  ['queue', 640, 184, queueBoard, {}],
  ...HISTORY.map((q) => ['history_' + q.id, 400, 280, history, { id: q.id }]),
  ['events', 576, 356, events, {}], ['vote', 480, 316, voteBoard, {}], ['guest', 320, 232, guestBook, {}],
  ['deed', 320, 420, deed, {}], ['deed_framed', 336, 440, deed, { framed: true }],
  ['contract', 300, 390, contract, {}], ['folder', 300, 390, contract, { folder: true }], ['torn', 300, 390, contract, { torn: true }], ['torn_framed', 280, 220, contract, { torn: true, framed: true }],
  ['speech', 300, 400, speech, {}], ['flag', 112, 320, flag, {}], ['ticket', 128, 160, ticketSlip, {}],
];
export function atlasPlan(size = 2048, pad = 4) {
  const L = [...ATLAS_ITEMS].sort((a, b) => b[2] - a[2] || b[1] - a[1]), shelves = [], rects = {};
  let top = 0;
  for (const [id, w, h] of L) {
    let s = shelves.find((q) => q.x + w + pad <= size && h + pad <= q.h);
    if (!s) { s = { x: 0, y: top, h: h + pad }; top += s.h; shelves.push(s); }
    rects[id] = { x: s.x, y: s.y, w, h }; s.x += w + pad;
  }
  return { w: size, h: top <= 1024 ? 1024 : top <= 2048 ? 2048 : top, used: top, rects };
}
/** מצייר את האטלס; from/to — טווח בתוך ATLAS_ITEMS, לפריסה על כמה פריימים. extra: {part, flags, view, rows, entries} */
export function drawAtlas(g, extra = {}, from = 0, to = ATLAS_ITEMS.length) {
  const { rects } = atlasPlan();
  for (let i = from; i < Math.min(to, ATLAS_ITEMS.length); i++) drawCell(g, ATLAS_ITEMS[i][0], extra, rects);
}
/** ציור מחדש של מלבן אחד (מסך או לוח שהשתנה) */
export function drawCell(g, id, extra = {}, rects = atlasPlan().rects) {
  const [, w, h, f, st] = ATLAS_ITEMS.find((a) => a[0] === id), r = rects[id];
  g.save(); g.beginPath(); g.rect(r.x, r.y, w, h); g.clip(); g.translate(r.x, r.y); f(g, w, h, { ...extra, ...st }); g.restore();
}

/* ---------- כל הציורים, לגיליון התצוגה ---------- */
export const SHEET = ({ part, model } = {}) => {
  const all = { island_saved: true };
  return [
    ...ATLAS_ITEMS.map(([name, w, h, draw, st]) => ({ name, w, h, draw, state: { part, ...st }, atlas: true })),
    ...[['saved', all], ['festival', { ...all, festival_open: true }], ['done', { ...all, festival_open: true, story_complete: true }]].map(([n, flags]) => ({ name: 'events ' + n, w: 640, h: 396, draw: events, state: { flags } })),
    ...[['legend', { legend_heard: true }], ['saved', all], ['done', { ...all, story_complete: true }]].map(([n, flags]) => ({ name: 'history light ' + n, w: 400, h: 280, draw: history, state: { id: 'light', flags } })),
    ...(model ? [{ name: 'modelTop', w: 900, h: 900, draw: modelTop, state: { model } }, { name: 'modelTop pick', w: 640, h: 640, draw: modelTop, state: { model, selected: 18 } }] : []),
  ];
};

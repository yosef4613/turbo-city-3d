// מסוף המעבורת — הציורים (סמל, לוח הפלגות, תפריט, מפות) והדברים ששני הצדדים חולקים: דגם המעבורת, תורן, גלגלי הצלה.
import { m } from './kit_mat.js';
import { FONT } from './kit_signs.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import FERRYB from '../../../../quarry/brands/data/city_2.js';
import { FARE, SIDES, calm, hm, live, open, sailings, ticketOf, when } from './ferry_link.js';

export const C = { navy: '#12314f', deep: '#05162c', copper: '#ad6e48', cream: '#f3e3c7', sea: '#2f86a6', orange: '#e8662e', rope: '#cdb487' };
export const NAVY = m('flat', C.navy, { gloss: 0.5 }), WHITE = m('flat', '#f5f3ec', { gloss: 0.4 }), COP = m('metal', '#c98a5a', { gloss: 0.9 }), ORG = m('flat', C.orange, { gloss: 0.5 }), ROPE = m('fabric', C.rope), STEEL = m('metal', '#c3c9ce', { gloss: 0.7 }), BLK = m('flat', '#16191d', { gloss: 0.4 }), LAMP = m('flat', '#fff0cc', { glow: 1 }), TEAK = m('wood', '#a87546'), DECK = m('wood', '#8f8468'), GLS = m('flat', '#27465a', { gloss: 0.95 });
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export function T(g, s, x, y, size, color, o = {}) { g.direction = 'rtl'; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = color; let f = size; g.font = `${o.weight || 800} ${f}px ${FONT}`; if (o.max) { const w = g.measureText(s).width; if (w > o.max) { f *= o.max / w; g.font = `${o.weight || 800} ${f}px ${FONT}`; } } g.fillText(s, x, y); }
export const logo = (g, w, h) => { g.fillStyle = '#021833'; g.fillRect(0, 0, w, h); drawFine(g, FERRYB['ferry/logo'], 0, 0, w, h, 'cover', mk); };
/** לוח ההפלגות מהצד הזה */
export const sailBoard = (from) => (g, w, h, t, R) => {
  g.fillStyle = '#0a1622'; g.fillRect(0, 0, w, h); g.fillStyle = C.navy; g.fillRect(0, 0, w, h * 0.19); T(g, 'הפלגות אל ' + SIDES[SIDES[from].to].name, w * 0.97, h * 0.1, h * 0.105, C.cream, { align: 'right', max: w * 0.7 }); T(g, hm(R.tod() * 60), w * 0.03, h * 0.1, h * 0.105, '#ffc04a', { align: 'left' });
  if (!open(R.ctx)) { T(g, 'השירות נפתח בקרוב', w / 2, h * 0.5, h * 0.15, '#ffc04a', { max: w * 0.9 }); T(g, 'בינתיים עוברים לעיר בגשר', w / 2, h * 0.7, h * 0.09, '#f6efdc', { max: w * 0.9 }); return; }
  if (!calm(R.ctx)) { T(g, 'הים סוער', w / 2, h * 0.42, h * 0.16, '#ff9a7a', { max: w * 0.9 }); T(g, 'מפליגים שוב כשיירגע', w / 2, h * 0.64, h * 0.1, '#f6efdc', { max: w * 0.9 }); return; }
  const L = live(R.ctx); if (L) { // המעבורת האמיתית: איפה היא, ומתי עולים
    const here = L.docked && L.side === from; T(g, here ? 'עכשיו ברציף — עולים' : L.docked ? 'עוגנת ב' + SIDES[SIDES[from].to].name.replace(/^ה/, '') : 'בדרך', w / 2, h * 0.38, h * 0.14, here ? '#7fe08a' : '#9fc3d6', { max: w * 0.92 });
    T(g, (here ? 'יוצאת ' : 'ההפלגה הבאה ') + when(R.ctx, from, R.tod()), w / 2, h * 0.62, h * 0.11, '#ffc04a', { max: w * 0.92 });
  } else sailings(from, R.tod()).forEach((s, i) => { const y = h * (0.29 + i * 0.145); g.fillStyle = i % 2 ? '#0f1f2e' : '#142a3c'; g.fillRect(0, y - h * 0.068, w, h * 0.136); T(g, hm(s.min), w * 0.94, y, h * 0.1, '#f6efdc', { align: 'right' }); T(g, i ? 'בזמן' : s.eta <= 12 ? 'עולים' : 'הבאה', w * 0.52, y, h * 0.085, i ? '#9fc3d6' : '#7fe08a'); T(g, 'בעוד ' + (s.eta < 60 ? s.eta + ' דק׳' : Math.floor(s.eta / 60) + ':' + String(s.eta % 60).padStart(2, '0') + ' שע׳'), w * 0.05, y, h * 0.085, '#ffc04a', { align: 'left' }); });
  const K = ticketOf(R.ctx); g.fillStyle = K ? '#1f5a3a' : '#33200f'; g.fillRect(0, h * 0.87, w, h * 0.13); T(g, K ? `יש כרטיס: ${SIDES[K.from].name} ← ${SIDES[K.to].name}` : `כרטיס ברגל ₪${FARE} · 00:30–05:30 לא מפליגים`, w / 2, h * 0.937, h * 0.07, K ? '#d8ffe0' : '#ffd9a0', { max: w * 0.95 });
};
/** המפרץ: הטיילת, האי והמסלול של המעבורת. mark — הצד שלנו */
export const bayMap = (mark) => { let bg = null; return (g, w, h, t, R) => {
  const W = R.world, B = [150, 700, 1450, 2350], k = Math.min(w / (B[2] - B[0]), h / (B[3] - B[1])), ox = (w - (B[2] - B[0]) * k) / 2 - B[0] * k, oy = (h - (B[3] - B[1]) * k) / 2 - B[1] * k, X = (x) => ox + x * k, Y = (z) => oy + z * k;
  if (!bg) { bg = mk(w, h); const c = bg.getContext('2d'); c.fillStyle = '#e8d9b2'; c.fillRect(0, 0, w, h); const ring = (q) => q && (q.poly || q.ring || q.pts || (Array.isArray(q) && Array.isArray(q[0]) ? q : null)), poly = (P, f) => { if (!P) return; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = '#8a6a3a'; c.lineWidth = 2; c.stroke(); }; poly(ring(W.water.sea), '#8fc3cf'); poly(ring(W.water.river), '#8fc3cf'); poly(ring(W.water.island), '#e8d9b2'); c.strokeStyle = 'rgba(120,80,40,.35)'; c.lineWidth = 1; for (const e of W.roads.edges) { c.beginPath(); e.pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.stroke(); } c.strokeStyle = 'rgba(40,80,110,.4)'; const rx = w * 0.14, ry = h * 0.82; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(a) * h * (i % 4 ? 0.06 : 0.1), ry + Math.sin(a) * h * (i % 4 ? 0.06 : 0.1)); c.stroke(); } T(c, 'צ', rx, ry - h * 0.125, h * 0.045, '#7a3a1a'); }
  g.drawImage(bg, 0, 0); const P = ((W.paths || {}).ferry || [])[0], L = P && (P.pts || P.path || (Array.isArray(P) ? P : null)); const A = { city: [894, 1232], isle: [516, 1855] };
  g.setLineDash([h * 0.02, h * 0.014]); g.strokeStyle = '#b03a1f'; g.lineWidth = h * 0.007; g.beginPath(); if (L && L.length > 2) L.forEach((p, i) => { const x = X(p[0] ?? p.x), y = Y(p[1] ?? p.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); else { g.moveTo(X(A.city[0]), Y(A.city[1])); g.quadraticCurveTo(X(520), Y(1400), X(A.isle[0]), Y(A.isle[1])); } g.stroke(); g.setLineDash([]);
  for (const id of ['city', 'isle']) { const [x, z] = A[id]; g.fillStyle = id === mark ? '#e8662e' : '#12314f'; g.beginPath(); g.arc(X(x), Y(z), h * (id === mark && t % 1 < 0.5 ? 0.024 : 0.018), 0, 7); g.fill(); T(g, SIDES[id].name, X(x) + (id === 'city' ? h * 0.12 : h * 0.02), Y(z) - h * 0.045, h * 0.05, '#4a2a12'); } T(g, 'מפת המפרץ', w / 2, h * 0.06, h * 0.07, '#4a2a12', { weight: 900 });
}; };
/** המעבורת בקטן (k — קנה מידה; אורך 45 מ' במציאות), החרטום אל ‎+x */
export function ferry(g, x0, y0, z0, k) {
  const b = (x, y, z, w, h, d, mt, o) => g.box(x0 + x * k, y0 + y * k, z0 + z * k, w * k, h * k, d * k, mt, o);
  b(-1, 0, 0, 40, 2.6, 13, NAVY, { bev: 0.6 * k }); b(20.5, 0.6, 0, 4, 2.2, 9, NAVY, { bev: 0.8 * k }); b(-1, 2.2, 0, 40.4, 0.5, 13.2, ORG); b(0, 2.6, 0, 44, 0.3, 12.6, DECK);
  for (const s of [-1, 1]) { b(0, 2.9, s * 5.6, 34, 2.6, 1.4, WHITE); for (let i = 0; i < 9; i++) b(-14 + i * 3.5, 3.7, s * 6.32, 2, 1, 0.1, GLS); }
  b(-2, 5.5, 0, 32, 0.4, 13, WHITE, { bottom: true }); b(-3, 5.9, 0, 24, 2.6, 10, WHITE, { bev: 0.3 * k }); for (const s of [-1, 1]) b(-3, 6.7, s * 5.02, 21, 1.1, 0.08, GLS); b(7, 8.5, 0, 6, 2.5, 8, WHITE, { bev: 0.3 * k }); b(9.9, 9.2, 0, 0.3, 1.3, 7.2, GLS); b(7, 11, 0, 7, 0.3, 9, ORG);
  g.cyl(x0 - 9 * k, y0 + 8.5 * k, z0, 1.5 * k, 1.2 * k, 4 * k, ORG, 10); g.cyl(x0 - 9 * k, y0 + 12 * k, z0, 1.24 * k, 1.2 * k, 0.8 * k, BLK, 10); g.rod([x0 + 6 * k, y0 + 11 * k, z0], [x0 + 6 * k, y0 + 16 * k, z0], 0.12 * k, STEEL, 4); for (let i = 0; i < 4; i++) b(-13 + i * 7, 2.9, 0, 4.2, 1.5, 2, [m('flat', '#c8372d'), m('flat', '#f2c230'), m('flat', '#3a7ab5'), WHITE][i], { bev: 0.4 * k });
}
/** גלגל הצלה על קיר: מקומי, פונה אל ‎-z */
export function lifebuoy(g, x, y, z, r = 0.36) { const n = 16; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832; g.rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(c) * r, y + Math.sin(c) * r, z], 0.075, i % 4 === 0 ? ORG : WHITE, 6); } }
export const coil = (g, x, y, z, r = 0.3, n = 4) => { for (let i = 0; i < n; i++) g.cyl(x, y + i * 0.06, z, r - i * 0.02, r - i * 0.02, 0.055, ROPE, 14); };

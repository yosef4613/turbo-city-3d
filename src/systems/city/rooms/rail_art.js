// תחנת הרכבת — הציורים: סמל הרכבת (מהמשחק הקודם), לוח היציאות החי, מפת הקו, מסך הקרון, מכונת הכרטיסים ולוח הבקרה. בלי קובצי תמונה.
import { FONT } from './kit_signs.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import RAILB from '../../../../quarry/brands/data/city_1.js';
import { departures, lineOf, trip } from './rail_logic.js';

export const C = { red: '#6d1620', redL: '#8f2430', navy: '#1d3148', cream: '#f3ead4', stone: '#d9c9a8', brass: '#c9a054', teal: '#1597AD', orange: '#F08A24', silver: '#DDE2E5', amber: '#ffc04a', green: '#7fe08a' };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export function T(g, s, x, y, size, color, o = {}) { g.direction = 'rtl'; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = color; let f = size; g.font = `${o.weight || 800} ${f}px ${FONT}`; if (o.max) { const w = g.measureText(s).width; if (w > o.max) { f *= o.max / w; g.font = `${o.weight || 800} ${f}px ${FONT}`; } } g.fillText(s, x, y); }
export const logo = (g, w, h) => { g.fillStyle = '#51050a'; g.fillRect(0, 0, w, h); drawFine(g, RAILB['rail/logo'], 0, 0, w, h, 'cover', mk); };
const hm = (tod, add = 0) => { const m = Math.floor(tod * 60 + add) % 1440, p = (n) => String(n).padStart(2, '0'); return p(Math.floor(m / 60)) + ':' + p(m % 60); };
/** שתי הרכבות האמיתיות שנוסעות עכשיו בעיר (traffic.trainsNear): [{dir, s, v, at (התחנה, אם היא עומדת)}]. נמדד פעם בחצי שנייה */
let TR = null, TRk = -1;
export const trains = (R) => {
  const k = Math.floor((R.ctx.clock.t || 0) * 2); if (TR && k === TRk) return TR; TRk = k; const L = lineOf(R.world), by = {}, q = {}; let cars = []; try { cars = R.api('traffic').trainsNear(2200, 2300, 4000, []) || []; } catch { /* */ }
  for (const c of cars) { const n = L.path.nearest(c.x, c.z); if (n.d > 5) continue; L.path.at(n.s, q); const dir = Math.sin(c.heading) * q.tx - Math.cos(c.heading) * q.tz > 0 ? 1 : -1; (by[dir] = by[dir] || []).push({ s: n.s, v: Math.abs(c.v || 0) }); }
  TR = Object.keys(by).map((d) => { const A = by[d], c = A[Math.floor(A.length / 2)], dir = +d, st = c.v < 0.1 ? L.st.find((s) => Math.abs(s.s - c.s) < 12) : null; return { dir, s: c.s, v: c.v, at: st || null }; }); return TR;
};

/** הלוח הגדול: כל שבעת היעדים. "יוצאת" — הקרון שברציף; "הבאה אחריה" — מתי הרכבת שנוסעת עכשיו בעיר תעצור כאן; משך הנסיעה והמחיר */
export const board = (id) => (g, w, h, t, R) => {
  g.fillStyle = '#0c0f14'; g.fillRect(0, 0, w, h); const hd = h * 0.15; g.fillStyle = C.red; g.fillRect(0, 0, w, hd); g.fillStyle = C.brass; g.fillRect(0, hd - h * 0.012, w, h * 0.012);
  T(g, 'יציאות', w * 0.985, hd * 0.5, hd * 0.66, C.cream, { align: 'right', weight: 900 }); T(g, hm(R.tod()), w * 0.015, hd * 0.5, hd * 0.66, C.amber, { align: 'left', weight: 900 });
  const X = { name: 0.975, plat: 0.585, now: 0.47, time: 0.325, dur: 0.18, fare: 0.055 }, y1 = hd + h * 0.045; for (const [k, s] of [['name', 'יעד'], ['plat', 'רציף'], ['now', 'יוצאת'], ['time', 'הבאה אחריה'], ['dur', 'נסיעה'], ['fare', 'מחיר']]) T(g, s, w * X[k], y1, h * 0.046, '#8d98a5', { align: k === 'name' ? 'right' : 'center', weight: 600 });
  const L = departures(R.world, id, trains(R), R.tod()), rh = (h - hd - h * 0.085) / 7;
  L.forEach((r, i) => { const y = hd + h * 0.085 + rh * (i + 0.5), mine = R.mem.ticket && R.mem.ticket.to === r.to; g.fillStyle = mine ? '#3b2f10' : i % 2 ? '#12161d' : '#191e27'; g.fillRect(0, y - rh / 2 + 1, w, rh - 2);
    T(g, r.name, w * X.name, y, rh * 0.62, mine ? '#ffe08a' : '#f6efdc', { align: 'right', max: w * 0.34 }); T(g, String(r.platform), w * X.plat, y, rh * 0.62, '#f6efdc'); if (t % 1.6 < 1.2 || !mine) T(g, 'ברציף', w * X.now, y, rh * 0.52, C.green);
    T(g, r.eta > 0 ? hm(R.tod(), r.eta) : 'עכשיו', w * X.time, y, rh * 0.58, C.amber); T(g, r.mins + ' דק׳', w * X.dur, y, rh * 0.52, '#cdd5dd'); T(g, '₪' + r.fare, w * X.fare, y, rh * 0.56, '#f6efdc'); });
};
// הטלה של הקו האמיתי למלבן
export function fit(world, w, h, pad) { const P = world.rail.loop; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of P) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); } const k = Math.min((w - pad * 2) / (c - a), (h - pad * 2) / (d - b)), ox = (w - (c - a) * k) / 2, oy = (h - (d - b) * k) / 2; return { k, X: (x) => ox + (x - a) * k, Y: (z) => oy + (z - b) * k }; }
/** מפת הקו: התחנות והרכבות האמיתיות. id — "אתם כאן" */
export const lineMap = (id, o = {}) => (g, w, h, t, R) => {
  const dark = !!o.dark, F = fit(R.world, w, h * 0.86, h * 0.14), dy = h * 0.12, L = lineOf(R.world); g.fillStyle = dark ? '#07131c' : C.cream; g.fillRect(0, 0, w, h);
  if (dark) { g.strokeStyle = 'rgba(90,170,200,.12)'; g.lineWidth = 1; for (let i = 1; i < 16; i++) { g.beginPath(); g.moveTo((w * i) / 16, 0); g.lineTo((w * i) / 16, h); g.moveTo(0, (h * i) / 16); g.lineTo(w, (h * i) / 16); g.stroke(); } }
  g.fillStyle = dark ? '#0d2636' : C.red; g.fillRect(0, 0, w, h * 0.11); T(g, o.title || 'קו העיר — שמונה תחנות', w / 2, h * 0.058, h * 0.07, dark ? '#bfe9f5' : C.cream, { max: w * 0.92 });
  g.lineJoin = 'round'; for (const [lw, c] of [[h * 0.034, dark ? '#0f3b4c' : '#ffffff'], [h * 0.02, dark ? '#25a9c4' : C.red]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); R.world.rail.loop.forEach(([x, z], i) => (i ? g.lineTo(F.X(x), F.Y(z) + dy) : g.moveTo(F.X(x), F.Y(z) + dy))); g.closePath(); g.stroke(); }
  for (const s of L.st) { const x = F.X(s.x), y = F.Y(s.z) + dy, me = s.id === id, tg = R.mem.ticket && R.mem.ticket.to === s.id; g.fillStyle = tg && t % 1 < 0.6 ? C.amber : me ? C.orange : dark ? '#d8f4fb' : '#ffffff'; g.strokeStyle = dark ? '#07131c' : C.navy; g.lineWidth = h * 0.009; g.beginPath(); g.arc(x, y, h * (me ? 0.026 : 0.019), 0, 7); g.fill(); g.stroke(); const lf = x < w / 2; T(g, s.short, x + (lf ? h * 0.045 : -h * 0.045), y + (s.id === 'st_center' ? -h * 0.05 : s.id === 'st_mall' ? h * 0.05 : 0), h * 0.048, dark ? '#cfeaf2' : C.navy, { align: lf ? 'left' : 'right', max: w * 0.36, weight: me || tg ? 900 : 700 }); }
  const p = {}; for (const q of trains(R) || []) { L.path.at(q.s, p); g.fillStyle = q.dir > 0 ? C.orange : C.teal; g.strokeStyle = '#fff'; g.lineWidth = h * 0.006; g.beginPath(); g.arc(F.X(p.x), F.Y(p.z) + dy, h * 0.016, 0, 7); g.fill(); g.stroke(); }
};
/** המסך שבקרון: הקטע שנוסעים בו, הרכבת מתקדמת, והתחנה הבאה */
export const carScreen = (g, w, h, t, R) => {
  g.fillStyle = '#0a1a24'; g.fillRect(0, 0, w, h); const q = R.ride, L = lineOf(R.world), name = (id) => L.st[L.idx.get(id)].short;
  if (!q) { T(g, 'רכבת טורבו סיטי', w / 2, h * 0.3, h * 0.2, C.cream, { max: w * 0.9 }); T(g, R.mem.ticket ? 'יוצאים אל: ' + name(R.mem.ticket.to) : 'קו העיר · 8 תחנות', w / 2, h * 0.64, h * 0.15, C.amber, { max: w * 0.9 }); return; }
  const S = [q.trip.from, ...q.trip.via, q.trip.to], u = Math.min(1, q.s / q.trip.dist), x = (k) => w * (0.88 - 0.76 * k); T(g, u > 0.97 ? 'הגענו: ' + name(q.trip.to) : 'היעד: ' + name(q.trip.to), w / 2, h * 0.2, h * 0.18, C.cream, { max: w * 0.92 });
  const y = h * 0.6; g.strokeStyle = '#274656'; g.lineWidth = h * 0.05; g.beginPath(); g.moveTo(x(0), y); g.lineTo(x(1), y); g.stroke(); g.strokeStyle = C.orange; g.beginPath(); g.moveTo(x(0), y); g.lineTo(x(u), y); g.stroke();
  S.forEach((id, i) => { const k = i / (S.length - 1); g.fillStyle = k <= u ? C.orange : '#cfe3ea'; g.beginPath(); g.arc(x(k), y, h * 0.05, 0, 7); g.fill(); T(g, name(id), x(k), y + h * (i % 2 ? 0.17 : 0.28), h * 0.1, '#d7e8ee', { weight: 700, max: w * 0.3 }); }); g.fillStyle = '#fff'; g.beginPath(); g.arc(x(u), y, h * 0.07, 0, 7); g.fill();
  T(g, Math.round(q.v * 3.6) + ' קמ״ש', w * 0.03, h * 0.42, h * 0.1, C.amber, { align: 'left' });
};
export const machine = (g, w, h, t, R) => { g.fillStyle = '#10212c'; g.fillRect(0, 0, w, h); T(g, 'כרטיסים', w / 2, h * 0.14, h * 0.15, C.cream); const K = R.mem.ticket; if (K) { T(g, 'נסיעה טובה!', w / 2, h * 0.5, h * 0.16, C.green); T(g, lineOf(R.world).st[lineOf(R.world).idx.get(K.to)].short, w / 2, h * 0.74, h * 0.14, C.amber, { max: w * 0.9 }); return; } for (let i = 0; i < 6; i++) { g.fillStyle = i === Math.floor(t) % 6 ? C.orange : C.teal; g.fillRect(w * (0.08 + (i % 2) * 0.44), h * (0.28 + Math.floor(i / 2) * 0.22), w * 0.4, h * 0.17); T(g, '₪' + (14 + (i % 4) * 4), w * (0.28 + (i % 2) * 0.44), h * (0.37 + Math.floor(i / 2) * 0.22), h * 0.11, '#fff'); } };
/** לוח הבקרה: שתי הרכבות, מהירות ותחנה הבאה */
export const control = (g, w, h, t, R) => { g.fillStyle = '#08131a'; g.fillRect(0, 0, w, h); T(g, 'רכבות על הקו', w / 2, h * 0.12, h * 0.12, '#bfe9f5'); const L = lineOf(R.world); (trains(R) || []).forEach((q, i) => { const y = h * (0.36 + i * 0.32), ahead = (s) => (((q.dir > 0 ? s.s - q.s : q.s - s.s) % L.L) + L.L) % L.L, n = q.at || L.st.slice().sort((a, b) => ahead(a) - ahead(b))[0]; g.fillStyle = i ? C.teal : C.orange; g.fillRect(w * 0.93, y - h * 0.1, w * 0.03, h * 0.2); T(g, (q.at ? 'עומדת: ' : 'הבאה: ') + (n ? n.short : ''), w * 0.9, y - h * 0.05, h * 0.1, '#f0f6f8', { align: 'right', max: w * 0.72 }); T(g, Math.round(q.v * 3.6) + ' קמ״ש', w * 0.9, y + h * 0.07, h * 0.085, C.amber, { align: 'right' }); g.fillStyle = q.at ? '#e8453a' : '#4ade80'; g.beginPath(); g.arc(w * 0.09, y, h * 0.05, 0, 7); g.fill(); }); void t; };
export function poster(k) { return (g, w, h) => {
  const P = [['#f0c58c', '#d8743c', 'הטיילת', 'יורדים בתחנת העיר העתיקה'], ['#9fd3ea', '#2f7f9f', 'יום שלם בשדה', 'תחנת הטרמינל · מטוסים מקרוב'], ['#bfe0a8', '#3f7a42', 'פיקניק בפארק', 'תחנת הפארק · דשא, אגם, צל']][k % 3], l = g.createLinearGradient(0, 0, 0, h * 0.7); l.addColorStop(0, P[0]); l.addColorStop(1, '#fff6e2'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w * 0.74, h * 0.2, w * 0.1, 0, 7); g.fill(); g.fillStyle = P[1]; g.beginPath(); g.moveTo(0, h * 0.52); for (let i = 0; i <= 20; i++) g.lineTo((w * i) / 20, h * (0.5 - 0.07 * Math.sin(i * 0.7 + k * 2))); g.lineTo(w, h * 0.72); g.lineTo(0, h * 0.72); g.fill();
  g.fillStyle = C.navy; g.fillRect(0, h * 0.6, w, h * 0.02); g.fillStyle = C.teal; g.beginPath(); g.roundRect(w * 0.1, h * 0.5, w * 0.62, h * 0.1, h * 0.03); g.fill(); g.fillStyle = C.orange; g.fillRect(w * 0.1, h * 0.565, w * 0.62, h * 0.012); g.fillStyle = '#e9f6fb'; for (let i = 0; i < 5; i++) g.fillRect(w * (0.14 + i * 0.105), h * 0.52, w * 0.08, h * 0.032); g.fillStyle = C.red; g.fillRect(0, h * 0.72, w, h * 0.28); T(g, P[2], w / 2, h * 0.81, h * 0.1, C.cream, { max: w * 0.9, weight: 900 }); T(g, P[3], w / 2, h * 0.92, h * 0.045, '#e8d6b0', { max: w * 0.9, weight: 600 }); }; }
export const tripText = (R, from, to) => { const t = trip(R.world, from, to); return `${t.mins} דק׳ · ${t.stops === 1 ? 'תחנה אחת' : t.stops + ' תחנות'}`; };

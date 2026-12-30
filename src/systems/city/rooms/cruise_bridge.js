// "כוכב הים" — גשר הפיקוד (r7-cruise): חלון פנורמה אל החרטום והעיר, ההגה, מכשירים חיים, כנפי הגשר, וחדר המפות עם המדרגות לסיפון העליון.
import { m, C, WALLS, hoop, disc, painting, lift, sconce, armchair, lamp, rose, panels } from './cruise_parts.js';
import { ROOM, STAIR3, FL, Y0 } from './cruise_plan.js';
import { takeHelm, scope, menu } from './cruise_sail.js';
import * as SHIP from './cruise_sail_plan.js';
import { FONT } from './kit_signs.js';
import { cruiseTour } from '../../port/routes.js';

const P = Math.PI, E = P / 2, W = { ...WALLS.navy, wall: m('veneer', '#a96f42', { gloss: 0.3 }), dado: m('veneer', '#7a4a2a', { gloss: 0.4 }), dadoH: 0.98, rail: null, ceil: m('acoustic', '#e9ecec') };
const PANEL = m('metal', '#2b3a49', { gloss: 0.35 }), PANELT = m('flat', '#1f2b37', { gloss: 0.3 }), GRN = m('flat', '#5fe08a', { glow: 0.9 }), AMB = m('flat', '#ffb347', { glow: 0.9 }), RED = m('flat', '#ff5a4a', { glow: 0.8 }), BLU = m('flat', '#6fc7ff', { glow: 0.85 });
export const S = {};
export const rooms = {
  bridge: { id: 'bridge', name: 'גשר הפיקוד', r: ROOM.bridge, h: 2.9, ...W, floor: m('carpet', '#27405e'), also: ['bow'], light: 1.15, frameDark: true, lamps: [...[-10, -6, -2, 2, 6, 10].map((x) => lamp(x, -27.6)), ...[-8, 0, 8].map((x) => lamp(x, -31.6, { power: 0.5 }))],
    windows: [{ side: 'n', a: 0.35, b: 25.65, y0: 0.9, y1: 2.58 }, { side: 'e', a: 0.5, b: 5.4, y0: 0.9, y1: 2.58 }, { side: 'w', a: 2.2, b: 7.1, y0: 0.9, y1: 2.58 }] },
  bhall: { id: 'bhall', name: 'חדר המפות', r: ROOM.bhall, h: 3.2, ...W, floor: m('carpet', '#27405e'), light: 1.3, ceilHole: STAIR3.r, link: 'house', lamps: [lamp(-2.8, -23.5), lamp(-0.4, -23.5), lamp(-2.8, -19.5), lamp(0.6, -19.1), { x: -1.6, z: -21.7, y: 2.1, w: 1.5, d: 0.3, power: 1.1, range: 2.6, color: '#ffe0a8' }] },
  bow: { id: 'bow', name: 'החרטום', r: ROOM.bow, h: 2.9, ...W, floor: null, ceil: null, noWall: 'nswe', sky: true, lamps: 'none', light: 0.5 },
};

// ---------- מסכים חיים ----------
const gfx = (g, w, h, bg = '#07131d') => { g.fillStyle = bg; g.fillRect(0, 0, w, h); };
const txt = (g, s, x, y, px, c, al = 'center') => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.font = `700 ${px}px ${FONT}`; g.fillStyle = c; g.fillText(s, x, y); };
function radar(g, w, h, t) {
  gfx(g, w, h, '#03110c'); const x = w / 2, y = h / 2, r = h * 0.45, s = SHIP.ship(); g.strokeStyle = '#1d6b45'; g.lineWidth = 2; for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i * P / 6; g.beginPath(); g.moveTo(x + Math.sin(a) * r * 0.93, y - Math.cos(a) * r * 0.93); g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); g.stroke(); }
  const a = t * 1.6; for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(80,255,150,${0.22 * (1 - i / 18)})`; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - i * 0.05 - 0.05, a - i * 0.05); g.fill(); }
  const F = s && s.obj ? SHIP.neighbours() : []; for (const o of F) { const dx = o.x - s.x, dz = o.z - s.z, c = Math.cos(-s.h), q = Math.sin(-s.h), X = dx * c - dz * q, Z = dx * q + dz * c, k = r / 900; if (Math.hypot(X, Z) > 900) continue; g.fillStyle = '#9dffc2'; g.beginPath(); g.arc(x + X * k, y + Z * k, 4, 0, 7); g.fill(); }
  g.fillStyle = '#ffe28a'; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 5, y + 6); g.lineTo(x - 5, y + 6); g.fill(); txt(g, 'מכ״ם', w - 40, 20, 20, '#7ff0ac');
}
function gauges(g, w, h) {
  gfx(g, w, h); const s = SHIP.ship(), v = s ? (s.vs || 0) * 1.944 : 0, hd = s ? ((((s.h * 180) / P) % 360) + 360) % 360 : 0; const dial = (x, k, a, l, n) => { const y = h * 0.52, r = h * 0.33; g.strokeStyle = '#2d5a78'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, P * 0.75, P * 2.25); g.stroke(); g.strokeStyle = '#6fd0ff'; g.beginPath(); g.arc(x, y, r, P * 0.75, P * (0.75 + 1.5 * Math.min(1, k))); g.stroke(); txt(g, a, x, y, h * 0.2, '#ffffff'); txt(g, l, x, h * 0.9, h * 0.1, '#8fb6cc'); void n; };
  dial(w * 0.2, v / 22, v.toFixed(1), 'קשרים'); dial(w * 0.5, hd / 360, String(Math.round(hd)).padStart(3, '0'), 'כיוון'); dial(w * 0.8, 0.5 + (s ? (s.rud || 0) * 0.3 + (s.psi || 0) : 0), s && s.rud ? (s.rud > 0 ? 'ימינה' : 'שמאלה') : 'ישר', 'הגה');
}
// מפת הניווט: הים והיבשה האמיתיים (נדגמים פעם אחת), המסלול, והמקום שלנו עכשיו
let SEA = null; const CB = { x0: -60, z0: 1620, k: 14 }; // k — מטרים לתא
function chart(g, w, h, t, R) {
  const nx = 100, nz = 56, sx = w / nx, sz = h / nz;
  if (!SEA) { const W = R && R.api('world'); if (!W || !W.isWater) return; SEA = document.createElement('canvas'); SEA.width = nx; SEA.height = nz; const c = SEA.getContext('2d'); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = CB.x0 + (i + 0.5) * CB.k, z = CB.z0 + (j + 0.5) * CB.k, q = W.isWater(x, z); c.fillStyle = q ? (j % 7 === 0 || i % 7 === 0 ? '#1a5a80' : '#164f74') : W.heightAt(x, z) < 1.2 ? '#d9c48c' : '#5d8a5a'; c.fillRect(i, j, 1, 1); } }
  g.imageSmoothingEnabled = true; g.drawImage(SEA, 0, 0, w, h); const X = (x) => ((x - CB.x0) / CB.k) * sx, Y = (z) => ((z - CB.z0) / CB.k) * sz;
  g.strokeStyle = '#ffd98a'; g.lineWidth = 2.5; g.setLineDash([8, 6]); g.beginPath(); cruiseTour().forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(X(208), Y(2050), 5, 0, 7); g.fill(); txt(g, 'המגדלור', X(208), Y(2050) - 15, 15, '#eaf4fb');
  const s = SHIP.ship(); if (s) { g.save(); g.translate(X(s.x), Y(s.z)); g.rotate(s.h); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -13); g.lineTo(6, 9); g.lineTo(-6, 9); g.fill(); g.restore(); g.strokeStyle = '#ffd23e'; g.lineWidth = 2; g.beginPath(); g.arc(X(s.x), Y(s.z), 16 + Math.sin(t * 3) * 3, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(5,14,22,.72)'; g.fillRect(0, 0, w, h * 0.13); txt(g, SHIP.state() === 'tour' ? 'הפלגה מול העיר' : 'כוכב הים ברציף', w / 2, h * 0.07, h * 0.085, '#ffe2a6');
}

// ---------- רהיטים ----------
/** עמדת פיקוד: ארון, משטח משופע עם מסכים וכפתורים. w — רוחב; scr — ציורי המסכים */
function console_(K, p, w, scr = [], seed = 1) {
  const r = K.put(p, w, 0.86, 1.05, (g) => { // הפנים (אל העומד) ב-‎-z
    g.box(0, 0, 0.1, w, 0.78, 0.6, PANEL, { bev: 0.02 }); g.box(0, 0, 0.06, w - 0.1, 0.08, 0.6, C.dark); g.box(0, 0.78, 0.03, w, 0.05, 0.84, C.woodD, { bev: 0.012 }); g.quad([w / 2, 0.83, -0.3], [-w / 2, 0.83, -0.3], [-w / 2, 1.06, 0.3], [w / 2, 1.06, 0.3], [0, 0.93, -0.36], PANELT, [[0, 0], [w, 0], [w, 0.6], [0, 0.6]]); g.box(0, 0.83, 0.36, w, 0.24, 0.12, PANEL); g.rod([-w / 2 + 0.05, 0.86, -0.39], [w / 2 - 0.05, 0.86, -0.39], 0.018, C.brass, 6);
    const n = Math.round(w / 0.085), sl = (z) => 0.835 + ((z + 0.3) / 0.6) * 0.23; for (let i = 0; i < n; i++) for (const z of [-0.24, -0.17]) { const q = (i * 7 + seed * 3 + (z < -0.2 ? 5 : 0)) % 11; if (q > 7) continue; const x = -w / 2 + 0.06 + i * 0.085; g.box(x, sl(z), z, 0.045, 0.022, 0.04, q < 1 ? RED : q < 3 ? AMB : q < 5 ? GRN : q < 6 ? BLU : m('flat', '#c9d2d8'), { ao: 1 }); }
    for (const s of [-1, 1]) if (w > 1.6) { g.rod([s * w * 0.42, sl(0.08), 0.08], [s * w * 0.42, sl(0.08) + 0.12, 0.02], 0.012, C.steel, 6); g.ball(s * w * 0.42, sl(0.08) + 0.13, 0.02, 0.026, 0.026, 0.026, C.dark, 8, 6); }
  });
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw); scr.forEach((d, i) => { const x = -w / 2 + (w * (i + 0.5)) / scr.length, z = 0.24, sw = Math.min(0.86, w / scr.length - 0.12); K.put(r, 0, 0, 0, (g) => { g.box(x, 0.98, z + 0.04, sw + 0.05, sw * 0.56 + 0.05, 0.05, C.dark, { ao: 1, bottom: true }); }); const f = { x: r.x + x * c - (z + 0.005) * s, z: r.z + x * s + (z + 0.005) * c }; K.screen({ x: f.x, z: f.z, y: 1.0, w: sw, h: sw * 0.56, yaw: r.yaw, px: 384, fps: d.fps || 2, draw: d.draw }); });
  return r;
}
const helmChair = (K, p) => K.put(p, 0.7, 0.72, 1.3, (g) => { g.cyl(0, 0, 0, 0.27, 0.24, 0.04, C.steel, 18); g.cyl(0, 0.04, 0, 0.055, 0.055, 0.56, C.steel, 10); g.box(0, 0.6, 0, 0.6, 0.14, 0.58, C.leather, { bev: 0.05 }); g.box(0, 0.72, 0.26, 0.58, 0.68, 0.13, C.leather, { bev: 0.06 }); g.box(0, 1.4, 0.27, 0.36, 0.16, 0.1, C.leather, { bev: 0.04 }); for (const s of [-1, 1]) { g.box(s * 0.33, 0.8, 0, 0.08, 0.06, 0.46, C.woodD, { bev: 0.015 }); g.rod([s * 0.33, 0.62, 0.18], [s * 0.33, 0.8, 0.18], 0.016, C.steel, 5); } hoop(g, 0, 0.25, 0, 0.23, 0.014, C.steel, 16); });
/** גלגל ההגה: 8 ידיות, סביב הראשית, במישור xy */
function wheelGeo(g) {
  const R = 0.44, n = 32; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P, b = ((i + 1) / n) * 2 * P; g.rod([Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0], 0.03, C.wood, 7); g.rod([Math.cos(a) * R, Math.sin(a) * R, 0.026], [Math.cos(b) * R, Math.sin(b) * R, 0.026], 0.012, C.brass, 5); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * P + P / 8, c = Math.cos(a), s = Math.sin(a); g.rod([c * 0.07, s * 0.07, 0], [c * R, s * R, 0], 0.018, C.woodL, 6); g.rod([c * R, s * R, 0], [c * (R + 0.19), s * (R + 0.19), 0], 0.021, C.woodD, 7); g.ball(c * (R + 0.2), s * (R + 0.2), 0, 0.026, 0.026, 0.026, C.brass, 8, 6); }
  g.ball(0, 0, 0, 0.09, 0.09, 0.05, C.brass, 14, 8);
}
const telegraph = (K, x, z) => K.put([x, z, 0], 0.4, 0.4, 1.2, (g) => { g.cyl(0, 0, 0, 0.17, 0.13, 0.06, C.brassD, 18); g.cyl(0, 0.06, 0, 0.06, 0.05, 0.8, C.brass, 12); g.rod([-0.085, 1.04, 0], [0.085, 1.04, 0], 0.19, C.brass, 24); for (const s of [-1, 1]) { g.rod([s * 0.086, 1.04, 0], [s * 0.094, 1.04, 0], 0.165, C.white, 24); g.rod([s * 0.1, 1.04, 0], [s * 0.1, 1.3, 0.06], 0.014, C.brass, 6); g.ball(s * 0.1, 1.31, 0.063, 0.03, 0.03, 0.03, C.woodD, 8, 6); for (let i = 0; i < 6; i++) { const a = i * 0.8 - 1.2; g.box(s * 0.096, 1.04 + Math.cos(a) * 0.12 - 0.012, Math.sin(a) * 0.12, 0.006, 0.024, 0.02, i % 2 ? C.navy : m('flat', '#b23a2c')); } } }, { a: 0.4 });
const bigScope = (K, x, z, yaw) => K.put([x, z, yaw], 0.36, 0.36, 1.4, (g) => { g.cyl(0, 0, 0, 0.17, 0.12, 0.04, C.steel, 16); g.cyl(0, 0.04, 0, 0.045, 0.035, 1.2, C.steel, 10); g.box(0, 1.24, 0, 0.1, 0.08, 0.12, C.dark); for (const s of [-1, 1]) { g.rod([s * 0.075, 1.4, 0.2], [s * 0.075, 1.4, -0.22], 0.055, C.navyD, 12); g.rod([s * 0.075, 1.4, -0.22], [s * 0.075, 1.4, -0.27], 0.068, C.brass, 12); g.rod([s * 0.075, 1.4, 0.2], [s * 0.075, 1.4, 0.27], 0.034, C.dark, 10); } }, { a: 0.35 });

function bridge(K) {
  const g = K.G, cz = -31.95;
  // העמדות לאורך החלון (פונות אל מי שעומד מדרום להן), וההגה באמצע
  const F = P; console_(K, [-3.3, cz, F], 3.0, [{ draw: radar, fps: 10 }, { draw: gauges, fps: 5 }], 1); console_(K, [3.3, cz, F], 3.0, [{ draw: gauges, fps: 5 }, { draw: chart, fps: 1 }], 4); console_(K, [-7.4, cz, F], 2.4, [{ draw: chart, fps: 1 }], 7); console_(K, [7.4, cz, F], 2.4, [{ draw: radar, fps: 10 }], 9);
  K.put([0, -31.35, F], 1.0, 0.8, 1.3, (q) => { q.box(0, 0, 0.1, 0.62, 0.86, 0.5, C.woodD, { bev: 0.03 }); q.box(0, 0.86, 0.1, 0.7, 0.05, 0.58, C.brass, { bev: 0.015 }); q.cyl(0, 0.91, 0.16, 0.17, 0.15, 0.1, C.brass, 20); q.cyl(0, 1.01, 0.16, 0.145, 0.145, 0.012, C.white, 20); q.rod([0, 1.03, 0.05], [0, 1.03, 0.27], 0.007, m('flat', '#c23a2c'), 4); for (const s of [-1, 1]) for (const y of [0.14, 0.72]) q.box(s * 0.24, y, -0.158, 0.09, 0.03, 0.012, C.brass); q.box(0, 0.78, -0.2, 0.12, 0.12, 0.2, C.brass); });
  K.prop('cruise_wheel', [0, -30.92, 0], wheelGeo, { y: 0.86 });
  disc(g, 0, 0.014, -29.7, 0, 0.95, C.teak, true, 28); disc(g, 0, 0.02, -29.7, 0.95, 1.02, C.brass, true, 28);
  telegraph(K, -1.05, -30.9); telegraph(K, 1.05, -30.9); const h1 = helmChair(K, [-3.3, -30.55, 0]), h2 = helmChair(K, [3.3, -30.55, 0]); S.chair = h1; void h2;
  // לוח המכשירים שמעל החלון
  g.at(0, 0, 0, 0); g.box(0, 2.56, -32.72, 21, 0.32, 0.34, PANEL, { bottom: true, ao: 1 }); for (let i = 0; i < 9; i++) { const x = -8.8 + i * 2.2; g.rod([x, 2.72, -32.54], [x, 2.72, -32.5], 0.125, C.brass, 20); g.rod([x, 2.72, -32.51], [x, 2.72, -32.49], 0.108, C.white, 20); const a = 0.7 + i * 0.9; g.rod([x, 2.72, -32.485], [x + Math.cos(a) * 0.08, 2.72 + Math.sin(a) * 0.08, -32.485], 0.007, m('flat', '#c23a2c'), 4); for (const s of [0.45, 0.62, 0.79]) g.box(x + s, 2.69, -32.54, 0.06, 0.06, 0.03, [GRN, AMB, BLU][(i + Math.round(s * 10)) % 3]); }
  // כנפי הגשר: עמדת תמרון ומשקפת גדולה
  for (const s of [-1, 1]) { console_(K, [s * 12.45, -31.7, -s * E], 1.3, [], s + 3); bigScope(K, s * 11.7, -29.2, s * E); }
  // הקיר האחורי: עמדת קשר, ארון דגלים, פינת קפה, שעונים, תמונה
  console_(K, [-8.2, -25.95, 0], 2.6, [{ draw: (c, w, h, t) => { gfx(c, w, h); txt(c, 'קשר ימי', w / 2, h * 0.2, h * 0.13, '#8fd0ff'); c.strokeStyle = '#5fe08a'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = h * 0.55 + Math.sin(i * 0.7 + t * 6) * Math.sin(i * 0.13 + t) * h * 0.17; if (i) c.lineTo((w * i) / 60, y); else c.moveTo(0, y); } c.stroke(); txt(c, 'ערוץ 16 פתוח', w / 2, h * 0.88, h * 0.1, '#d7e6ef'); }, fps: 6 }, { draw: (c, w, h, t, R) => { gfx(c, w, h, '#0c2136'); const T0 = R && R.tod ? R.tod() : 12; txt(c, 'יומן האונייה', w / 2, h * 0.16, h * 0.13, '#ffe2a6'); ['השעה ' + String(Math.floor(T0)).padStart(2, '0') + ':' + String(Math.floor((T0 % 1) * 60)).padStart(2, '0'), 'ים שקט, ראות טובה', SHIP.state() === 'tour' ? 'בהפלגה מול העיר' : 'קשורים לרציף'].forEach((q, i) => txt(c, q, w - 24, h * (0.42 + i * 0.2), h * 0.11, '#dfeaf2', 'right')); }, fps: 1 }], 5);
  const o = K.chair([-8.2, -27, P], { kind: 'office', color: '#23364a' }); S.radio = o && o.seat;
  K.put([-4.6, -25.72, 0], 2.4, 0.4, 2.2, (q) => { q.box(0, 0, 0, 2.4, 2.2, 0.4, C.wood, { bev: 0.02 }); const cs = ['#c23a2c', '#f0c23a', '#2a5fa8', '#f4f1e8', '#1c232b', '#2f8a5a']; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const x = -1.02 + i * 0.29, y = 0.2 + j * 0.38; q.box(x, y, -0.19, 0.25, 0.32, 0.04, C.woodD, { ao: 1 }); q.rod([x - 0.08, y + 0.12, -0.2], [x + 0.08, y + 0.12, -0.2], 0.05, m('fabric', cs[(i * 3 + j * 2) % 6]), 8); q.rod([x - 0.08, y + 0.21, -0.2], [x + 0.08, y + 0.21, -0.2], 0.045, m('fabric', cs[(i + j * 3 + 1) % 6]), 8); } });
  K.put([5.2, -25.8, 0], 2.6, 0.6, 0.95, (q) => { q.box(0, 0, 0, 2.6, 0.9, 0.56, C.wood, { bev: 0.015 }); q.box(0, 0.9, -0.01, 2.66, 0.04, 0.62, C.marbleN); for (let i = 0; i < 4; i++) { q.box(-0.98 + i * 0.65, 0.1, -0.29, 0.58, 0.7, 0.015, C.woodD); q.box(-0.98 + i * 0.65 + 0.2, 0.45, -0.305, 0.03, 0.12, 0.02, C.brass); } q.box(-0.8, 0.94, 0.02, 0.34, 0.42, 0.34, C.steel, { bev: 0.03 }); q.box(-0.8, 1.02, -0.16, 0.2, 0.16, 0.02, C.dark); q.cyl(-0.8, 0.95, -0.2, 0.04, 0.045, 0.09, C.white, 10); for (let i = 0; i < 5; i++) q.cyl(0.1 + i * 0.14, 0.94, 0.02 + (i % 2) * 0.12, 0.04, 0.045, 0.09, i % 2 ? C.white : C.navy, 10); q.cyl(1.0, 0.94, 0, 0.17, 0.2, 0.03, C.brass, 18); for (let i = 0; i < 6; i++) q.ball(1.0 + Math.cos(i) * 0.09, 1.0, Math.sin(i) * 0.09, 0.05, 0.035, 0.05, m('flat', '#c98a4a'), 8, 5); });
  painting(K, K.wall('s', 7.9, 0.02), 1.7, 0.85, 1.55, 'chart', '#8a5a33'); for (const [u, t] of [[3.1, 0], [4.2, 2]]) K.clock(K.wall('s', u, 0.03), { y: 1.9 }); void t0; sconce(K, K.wall('s', 11.3, 0.03), 1.9); sconce(K, K.wall('s', 14.9, 0.03), 1.9);
  K.sign({ text: 'גשר הפיקוד', x: -1, z: -25.52, y: 2.42, w: 1.7, h: 0.28, yaw: 0, bg: '#16355f', fg: '#ffe2a6' });
  K.put([10.3, -25.76, 0], 0, 0, 0, (q) => { q.box(0, 0.3, 0, 1.9, 1.9, 0.05, C.woodD, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -0.72 + i * 0.36; q.rod([x, 2.0, -0.04], [x, 1.92, -0.07], 0.012, C.brass, 5); q.box(x, 0.9, -0.1, 0.27, 1.02, 0.12, i % 2 ? m('fabric', '#e8873a') : C.navyF, { bev: 0.04, bottom: true }); for (const y of [1.05, 1.4]) q.box(x, y, -0.165, 0.27, 0.04, 0.005, C.white); } });
}
const t0 = 0;

function bhall(K) {
  K.G.flat(-3.9, -24.7, 1.9, -18.5, 0.012, m('carpet', '#c5a262'), true); K.G.flat(-3.8, -24.6, 1.8, -18.6, 0.016, m('carpet', '#1d3a5f'), true);
  const t = K.put([-1.6, -21.7, 0], 2.7, 1.5, 0.95, (g) => { g.box(0, 0.86, 0, 2.7, 0.06, 1.5, C.wood, { bev: 0.015, bottom: true }); g.box(0, 0.62, 0, 2.5, 0.24, 1.32, C.woodD); for (let i = 0; i < 4; i++) g.box(-0.93 + i * 0.62, 0.66, -0.665, 0.56, 0.16, 0.02, C.wood); for (let i = 0; i < 4; i++) g.box(-0.93 + i * 0.62, 0.73, -0.68, 0.1, 0.02, 0.02, C.brass); for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) g.cyl(x, 0, z, 0.05, 0.07, 0.62, C.woodD, 10); g.cyl(1.0, 0.92, 0.45, 0.09, 0.08, 0.05, C.brass, 16); g.cyl(1.0, 0.97, 0.45, 0.075, 0.075, 0.01, C.white, 16); g.box(-1.0, 0.92, 0.5, 0.36, 0.05, 0.24, C.leatherN, { bev: 0.01 }); g.rod([0.4, 0.94, 0.5], [0.75, 0.94, 0.58], 0.008, C.brass, 4); g.rod([0.4, 0.94, 0.5], [0.72, 0.94, 0.4], 0.008, C.brass, 4); });
  K.sign({ flat: true, x: t.x - 0.05, z: t.z - 0.1, y: 0.915, w: 2.1, h: 1.05, yaw: 0, px: 420, key: 'cruise-chart', draw: (g, w, h) => { g.fillStyle = '#efe2c2'; g.fillRect(0, 0, w, h); g.fillStyle = '#a9cbd2'; g.fillRect(w * 0.04, h * 0.06, w * 0.62, h * 0.88); g.fillStyle = '#d9c08a'; g.beginPath(); g.moveTo(w * 0.66, h * 0.06); g.bezierCurveTo(w * 0.56, h * 0.3, w * 0.7, h * 0.5, w * 0.58, h * 0.94); g.lineTo(w * 0.96, h * 0.94); g.lineTo(w * 0.96, h * 0.06); g.fill(); g.beginPath(); g.ellipse(w * 0.32, h * 0.33, w * 0.1, h * 0.13, 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,70,100,.35)'; for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(w * i / 10, 0); g.lineTo(w * i / 10, h); g.moveTo(0, h * i / 10); g.lineTo(w, h * i / 10); g.stroke(); } g.strokeStyle = '#b3392b'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(w * 0.62, h * 0.42); g.bezierCurveTo(w * 0.5, h * 0.75, w * 0.1, h * 0.95, w * 0.12, h * 0.66); g.bezierCurveTo(w * 0.2, h * 0.5, w * 0.5, h * 0.68, w * 0.61, h * 0.45); g.stroke(); g.setLineDash([]); rose(g, w * 0.84, h * 0.76, h * 0.16, '#1d3f6e', '#b98a3a'); } });
  for (const [x, z, y] of [[-1.6, -20.5, P], [-2.5, -23, 0], [-0.7, -23, 0]]) { const r = K.chair([x, z, y + P], { kind: 'wood', wood: '#6b4226', color: '#1d4274' }); (S.map = S.map || []).push(r.seat); }
  lift(K, K.wall('s', 7.1, 0.02), 'מעלית'); K.shelf(K.wall('w', 2.1, 0.2), { w: 2.4, h: 2.2, kind: 'books', color: '#7a4a2a' }); painting(K, K.wall('w', 5.4, 0.02), 1.6, 1.0, 1.4, 'lighthouse'); painting(K, K.wall('s', 4.5, 0.02), 1.3, 0.9, 1.5, 'sail');
  const b = K.put([-4.1, -18.7, E], 1.4, 0.55, 0.45, (g) => { g.box(0, 0, 0, 1.4, 0.38, 0.5, C.wood); g.box(0, 0.38, 0, 1.4, 0.1, 0.54, C.navyF, { bev: 0.03 }); }); S.bench = { x: b.x, z: b.z, yaw: b.yaw, sit: true };
  K.put([0.4, -17.9, 0], 0.4, 0.4, 1.4, (g) => { g.box(0, 0, 0, 0.36, 0.9, 0.36, C.woodD, { bev: 0.02 }); g.rod([-0.14, 0.9, 0], [-0.14, 1.5, 0], 0.016, C.brass, 6); g.rod([0.14, 0.9, 0], [0.14, 1.5, 0], 0.016, C.brass, 6); g.rod([-0.14, 1.5, 0], [0.14, 1.5, 0], 0.018, C.brass, 6); g.cyl(0, 1.16, 0, 0.14, 0.06, 0.2, C.brass, 18); g.ball(0, 1.36, 0, 0.06, 0.05, 0.06, C.brass, 10, 6); g.rod([0, 1.17, 0], [0, 1.08, 0], 0.012, C.brassD, 5); });
}
// ---------- החרטום, כפי שרואים אותו מלמעלה ----------
function bow(K) {
  const g = K.G, y0 = 7.5 - Y0 - FL.bridge, n = 20, zA = -34, zB = -75.6, hw = (t) => 11.7 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), 0.62), yd = (t) => y0 + 1.8 * t * t, z = (t) => zA + (zB - zA) * t, teak = m('wood', '#c49b6c', { gloss: 0.05 }), wh = m('flat', '#f4f3ee');
  g.at(0, 0, 0, 0);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, A = hw(a), B = hw(b), ya = yd(a), yb = yd(b), za = z(a), zb = z(b); g.quad([-A, ya, za], [A, ya, za], [B, yb, zb], [-B, yb, zb], [0, 1, 0], teak, [[-A, za], [A, za], [B, zb], [-B, zb]]);
    for (const s of [-1, 1]) { const p = [s * A, ya, za], q = [s * B, yb, zb], H = 1.25, U = (v) => [v[0], v[1] + H, v[2]], uv = [[0, 0], [2, 0], [2, 1.2], [0, 1.2]]; if (s > 0) { g.quad(p, q, U(q), U(p), [-0.9, 0, 0.3], wh, uv); g.quad(q, p, U(p), U(q), [0.9, 0, -0.3], wh, uv); } else { g.quad(q, p, U(p), U(q), [0.9, 0, 0.3], wh, uv); g.quad(p, q, U(q), U(p), [-0.9, 0, -0.3], wh, uv); } g.rod(U(p), U(q), 0.09, C.woodD, 5); } }
  for (let i = 0; i < 5; i++) { const zf = -45 + i * 2.4, top = 10.5 + 3 * i - Y0 - FL.bridge - 0.05, w = i ? 22.6 : 20.6; g.box(0, top - 3, (zf - 33.05) / 2, w, 3, -33.05 - zf, wh, { top: m('wood', '#d2ae80', { gloss: 0.05 }), ao: 1 }); g.box(0, top - 2.1, zf - 0.02, w - 1.2, 1.1, 0.05, C.navyD, { ao: 1 }); g.rod([-w / 2, top + 0.95, zf + 0.15], [w / 2, top + 0.95, zf + 0.15], 0.05, C.woodD, 5); for (let k = 0; k <= 12; k++) g.rod([-w / 2 + (w * k) / 12, top, zf + 0.15], [-w / 2 + (w * k) / 12, top + 0.95, zf + 0.15], 0.025, C.white, 4); }
  const T = (zz) => (zz - zA) / (zB - zA); for (const s of [-1, 1]) { const zz = -59, y = yd(T(zz)); g.box(s * 2.3, y, zz, 1.5, 0.5, 1.8, C.navy); g.rod([s * 2.3 - 0.8, y + 0.75, zz], [s * 2.3 + 0.8, y + 0.75, zz], 0.42, C.steel, 12); for (const q of [-0.8, 0.8]) g.rod([s * 2.3 + q - 0.05, y + 0.75, zz], [s * 2.3 + q + 0.05, y + 0.75, zz], 0.6, C.navy, 14); g.rod([s * 2.3, y + 0.5, zz - 1], [s * 1.3, y + 0.25, zz - 7], 0.11, C.dark, 6); for (const b of [-52, -56, -64]) { const k = yd(T(b)); for (const o of [-0.35, 0.35]) g.cyl(s * (hw(T(b)) - 1.2), k, b + o, 0.17, 0.2, 0.55, C.dark, 9); } }
  { const y = yd(T(-66)); g.cyl(0, y, -66, 0.32, 0.12, 14.4, C.white, 10); for (const [h, w] of [[9.6, 1.9], [11.2, 1.4], [12.6, 0.9]]) { g.rod([-w, y + h, -66], [w, y + h, -66], 0.06, C.white, 5); for (const s of [-1, 1]) g.rod([s * w, y + h, -66], [0, y + h + 1.1, -66], 0.02, C.dark, 3); } g.ball(0, y + 14.6, -66, 0.2, 0.24, 0.2, C.globe, 8, 6); for (const s of [-1, 1]) g.rod([0, y + 13.4, -66], [s * 7.4, y - 0.6, -54], 0.03, C.dark, 3); g.quad([0.03, y + 12.2, -65.9], [0.03, y + 12.2, -64.3], [0.03, y + 13.2, -64.3], [0.03, y + 13.2, -65.9], [1, 0, 0], m('fabric', '#1b4f82'), [[0, 0], [1.6, 0], [1.6, 1], [0, 1]]); g.quad([-0.03, y + 12.2, -64.3], [-0.03, y + 12.2, -65.9], [-0.03, y + 13.2, -65.9], [-0.03, y + 13.2, -64.3], [-1, 0, 0], m('fabric', '#1b4f82'), [[0, 0], [1.6, 0], [1.6, 1], [0, 1]]); g.box(0, y, -66, 1.2, 0.7, 1.2, C.navy); }
  K.sign({ flat: true, x: 0, z: -51.5, y: yd(T(-51.5)) + 0.12, w: 8.5, h: 8.5, yaw: 0, px: 300, key: 'cruise-bowrose', draw: (c, w) => { c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fillStyle = '#c49b6c'; c.fill(); c.lineWidth = w * 0.03; c.strokeStyle = '#f4f3ee'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.46, 0, 7); c.stroke(); rose(c, w / 2, w / 2, w * 0.4, '#1d3f6e', '#f4f3ee'); } });
}
export const furnish = { bridge, bhall, bow };
void panels; void armchair;
export const people = () => [
  { id: 'br_captain', char: 'cruise_captain', look: LOOK, room: 'bridge', at: [1.9, -29.2, -0.5], name: 'רב החובל', title: 'כוכב הים' },
  { id: 'br_mate', role: 'pilot', v: 2, room: 'bridge', roam: [[-7.4, -30.7, 0], [-3.4, -29.3, 0], [-8.3, -28.2, P]], wait: [7, 14], name: 'הקצין הראשון', lines: ['ים שקט, רוח קלה מהמערב. יום מושלם', 'המכ״ם רואה כל סירה עד הגשר הגדול', 'קפה? רק אחרי הקשירה. ככה למדתי מרב החובל'] },
  { id: 'br_radio', role: 'pilot', v: 2, seat: true, room: 'bridge', at: S.radio || [-8.2, -27, P], do: 'type', name: 'קצין הקשר', lines: ['הנמל אומר שהדרך פנויה', 'הסירה הכחולה שוב שרה בקשר. מישהו צריך לספר לה שהמיקרופון פתוח'], extra: true },
];
const LOOK = { id: 'cruise-captain', height: 1.8, age: 60, skin: '#cf9f80', build: { width: 1.05, belly: 0.3, shoulders: 1.06 }, hair: { style: 'short', color: '#d9d6cf' }, beard: { style: 'full', color: '#e6e3dc', length: 0.9 }, glasses: null, face: { jaw: 1.02, nose: 'straight', cheeks: 0.55, wrinkles: 0.55 }, outfit: { top: 'captain_jacket', shirt: '#ffffff', main: '#f2f1ec', trousers: '#f2f1ec', trim: '#d6b25a', shoes: '#f0efe9' }, accessories: ['captain_hat'], anim: { posture: 0.02, energy: 0.35, gesture: 'calm' } };
const TALK = ['ברוך הבא לגשר. מפה רואים את כל העיר, ואת כל מי שרץ לאוטובוס', 'ארבעים שנה בים, ועדיין כל זריחה מפתיעה אותי', 'אונייה גדולה היא כמו סבא: זזה לאט, ועוצרת עוד יותר לאט'];
export const actions = [
  { id: 'wheel', room: 'bridge', at: [0, -29.7], r: 1.1, first: true, text: 'לאחוז בהגה', sub: () => (SHIP.state() === 'tour' ? 'מכוונים את האונייה' : 'רק כשמפליגים'), when: () => true, run: (R) => takeHelm(R) },
  { id: 'captain', room: 'bridge', at: [1.9, -29.2], r: 1.7, text: 'לדבר עם רב החובל', run: (R) => { const k = (R.mem.cap = (R.mem.cap ?? -1) + 1) % TALK.length; R.say('br_captain', TALK[k], 4.2); R.after(1.4, () => menu(R, 'רב החובל')); } },
  { id: 'horn', room: 'bridge', at: [-5.2, -30.9], r: 0.9, text: 'למשוך בחבל הצופר', run: (R) => { R.sfx('shipHorn', { volume: 0.7 }); return 'טוּוּוּוּט! השחפים על הרציף קפצו'; } },
  ...[-1, 1].map((s) => ({ id: s < 0 ? 'scope-w' : 'scope-e', room: 'bridge', at: [s * 11.3, -29.2], r: 1.1, text: 'להביט במשקפת', run: (R) => scope(R, s * 13.4, FL.bridge + 1.6, -29.2, s * E - s * 0.35) })),
  { id: 'chart', room: 'bhall', at: [-1.6, -20.2], r: 1.3, text: 'להסתכל במפה', run: () => 'הקו האדום הוא המסלול שלנו: מהרציף מערבה, מול האי, סיבוב ליד המגדלור, ובחזרה' },
  { id: 'bell', room: 'bhall', at: [0.4, -18.7], r: 0.9, text: 'לצלצל בפעמון', run: (R) => { R.sfx('ding', { volume: 0.8 }); return 'שני צלצולים: הכול בסדר על הסיפון'; } },
];
export function start() {}
export function step() {}

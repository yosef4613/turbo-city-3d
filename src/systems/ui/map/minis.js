// המקומות המפורסמים כדמות תלת־ממדית קטנה (r8-map). כל פונקציה בונה את המקום במטרים סביב (0,0), מהמידות ומהצבעים שהעיר
// מציירת בפועל (city/skytower, landmarks.js, synagogue/layout.js, fortress, house8). אותה פונקציה — פעמיים: במידה אמיתית
// בתוך המשבצת (painter.js), ומוגדלת כדמות שהמפה המלאה מציגה במקום סמל (sprites).
import { createKit, TAU } from './kit.js';
import { SKY, wingLengths, wingDir, tierY, toWorld as skyW, lakeRing } from '../../city/skytower/layout.js';
import { SYN } from '../../city/synagogue/layout.js';
import { FORT, RIM, TOWERS } from '../../../shared/fortress.js';

const GOLD = '#f2b92c', GLOW = '#ffd98a';
const cy = (a) => Math.cos(a), sy = (a) => Math.sin(a);

// מגדל הרקיע: תוכנית Y, הנסיגות בספירלה, הצריח — והאגם עם המזרקות לרגליו
function skyTower(K, o = {}) {
  const lens = wingLengths(), N = SKY.tiers, ang = SKY.ang, rot = (v, s) => [v * cy(ang) + s * sy(ang), -v * sy(ang) + s * cy(ang)];
  const L = (t, i) => (Array.isArray(lens[t]) ? lens[t][i] : SKY.L0 - ((SKY.L0 - SKY.Lmin) * t) / N);
  const step = o.big ? 3 : 1;
  for (let i = 0; i < 3; i++) {
    const [dv, ds] = wingDir(i), w = SKY.W * 0.92;
    for (let t = 0; t < N; t += step) {
      const l = L(t, i), y0 = tierY(t), y1 = tierY(Math.min(N, t + step)), c = rot(dv * l / 2, ds * l / 2), a = Math.atan2(rot(dv, ds)[1], rot(dv, ds)[0]);
      K.box(c[0], c[1], l, w, y0, y1, t % 6 === 5 ? '#5b7690' : '#8fb2cf', '#c3d5e4', a, { bias: t * 0.02, line: 'rgba(45,75,110,.35)', glow: t % 2 ? '#c9b98a' : '#8fa0b8' });
    }
  }
  let y = SKY.Hb;
  for (const [r, h] of SKY.core) { K.cyl(0, 0, r, r, y, y + h, '#a9c3d8', '#dbe7f0', 10, { bias: 30, glow: '#d9c48e' }); y += h; }
  K.cyl(0, 0, SKY.spire[0] * (o.big ? 1.6 : 1), 0.4, y, y + SKY.spire[2], '#eef4f8', null, 6, { bias: 60, glow: '#fff3cf' });
}
function skyLake(K, g, night) {
  const at = (v) => { const [x, z] = skyW(v[0], v[1]); return K.proj(x - o0[0], 0, z - o0[1]); }, p = lakeRing(3).map(at), q = lakeRing(0).map(at);
  const path = (r) => { g.beginPath(); r.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); };
  path(p); g.fillStyle = night ? '#6f6a5c' : '#f1e7cf'; g.fill();
  path(q); g.fillStyle = night ? '#1f5f96' : '#2fb4d6'; g.fill();
}
const o0 = skyW(SKY.T[0], SKY.T[1]);
function skyFountains(K) {
  const jet = (v, s, h) => { const [x, z] = skyW(v, s), X = x - o0[0], Z = z - o0[1]; for (const a of [-0.5, 0, 0.5]) K.line([X, 0, Z], [X + a * h * 0.28, h, Z], 1.5, '#ffffff', { glow: '#bfe6ff', bias: h * 0.2 }); };
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; jet(cy(a) * 12, 13 + sy(a) * 12, 16); }
  jet(0, 13, 34); for (let i = -2; i <= 2; i++) jet(i * 7, 52, 20 - Math.abs(i) * 3);
}

function lighthouse(K, o = {}) {
  const H = 34, r0 = o.big ? 6.2 : 6;
  K.cyl(0, 0, r0 + 2.4, r0 + 1.6, 0, 3, '#d9c7a3', '#e9dcc0', 16);
  for (let k = 0; k < 6; k++) K.cyl(0, 0, r0 * (1 - 0.32 * k / 6), r0 * (1 - 0.32 * (k + 1) / 6), 3 + ((H - 9) * k) / 6, 3 + ((H - 9) * (k + 1)) / 6, k === 5 || (o.big && k % 2) ? '#d8352c' : '#fbf8f0', null, 16, { bias: k });
  K.cyl(0, 0, r0 * 0.68 + 1.4, r0 * 0.68 + 1.4, H - 6, H - 5.2, '#30363c', '#4a525a', 16, { bias: 8 });
  K.cyl(0, 0, r0 * 0.5, r0 * 0.5, H - 5.2, H - 2.2, '#9fd0e0', null, 12, { bias: 9, glow: '#fff2b8' });
  K.cyl(0, 0, r0 * 0.68, 0.2, H - 2.2, H + 1.6, '#c23a2c', null, 12, { bias: 10 });
}

function fortress(K) {
  const ca = FORT.ax, sa = FORT.az, W = (a, b) => [ca * a - sa * b, sa * a + ca * b];
  const rim = RIM.map((p) => W(p[0], p[1])), out = RIM.map((p) => W(p[0] * 1.32, p[1] * 1.45));
  K.prism(out, -26, 0, '#c9a878', null, { top: rim, all: false });
  K.face(rim.map((p) => [p[0], 0, p[1]]), '#ecd2a0', { bias: -20 });
  // החומה עם השיניים, והמגדלים
  for (let i = 0; i < RIM.length; i++) {
    const a = W(...RIM[i].map((v) => v * 0.97)), b = W(...RIM[(i + 1) % RIM.length].map((v) => v * 0.97)), n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    K.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]), 2.2, 0, 5, '#dcae70', '#f6dcac', ang);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; K.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2.4, 2.4, 5, 7, '#e8bd80', '#fae3b8', ang, { bias: 1 }); }
  }
  for (const [a, b] of TOWERS) { const [x, z] = W(a, b); K.box(x, z, 9, 9, 0, 13, '#d9a766', '#f6dcac', Math.atan2(sa, ca), { bias: 3, glow: '#a8793f' }); }
  { const [x, z] = W(-56, 2); K.box(x, z, 11, 11, 0, 17, '#e2b373', '#fbe6bd', Math.atan2(sa, ca), { bias: 4 }); }
  { const [x, z] = W(-16, 22); K.box(x, z, 38, 18, 0, 5, '#d8ab6c', '#c9774a', Math.atan2(sa, ca)); }
  { const [x, z] = W(21, 19); K.box(x, z, 14, 14, 0, 6, '#e8c48c', '#b9583a', Math.atan2(sa, ca)); }
}

function wheel(K, o = {}) {
  const R = 31, y = 38, a = 0.09, P = (t, r, d) => [cy(a) * cy(t) * r - sy(a) * d, y + sy(t) * r, sy(a) * cy(t) * r + cy(a) * d];
  K.box(0, 0, 26, 15, 0, 3, '#cfd6dc', '#eef1f3', a);
  for (const s of [-1, 1]) for (const d of [-6, 6]) K.line([cy(a) * s * 15, 0, d], [0, y, d * 0.4], 2.2, '#f4f6f8', { bias: d });
  for (const d of [-1.6, 1.6]) for (let i = 0; i < 36; i++) K.line(P((i / 36) * TAU, R, d), P(((i + 1) / 36) * TAU, R, d), 1.5, '#ffffff', { bias: d, glow: '#ffe2a0' });
  for (let i = 0; i < 12; i++) K.line([0, y, 0], P((i / 12) * TAU, R, 0), 0.6, '#c6d3dc');
  const cols = ['#e5483d', '#f2b92c', '#2f9fd8', '#3bb273', '#f07f2e', '#9a63c9'];
  for (let i = 0; i < 12; i++) { const p = P((i / 12) * TAU + 0.13, R + 1.5, 0), s = o.big ? 3.6 : 3; K.box(p[0], p[2], s * 1.5, s * 1.5, p[1] - s, p[1] + s, cols[i % 6], cols[i % 6], a, { bias: 6, glow: '#ffcf7a' }); }
}

function synagogue(K) {
  const a = -SYN.ang, R = (v, s) => [v * cy(a) - s * sy(a), v * sy(a) + s * cy(a)], S = '#efdcb0', T = '#fbf0d2', b = (v0, v1, s0, s1, y0, y1, c = S, t = T, o) => { const p = R((v0 + v1) / 2, (s0 + s1) / 2); K.box(p[0], p[1], v1 - v0, s1 - s0, y0, y1, c, t, a, o); };
  const { hall, wing, portico, podium, stairs } = SYN, F = podium.h;
  b(-podium.v, podium.v, podium.s0, podium.s1, 0, F, '#e2cd9c', '#f3e6c4', { bias: -30 });
  for (let k = 0; k < 5; k++) b(-stairs.v, stairs.v, stairs.s0 + k * 2.6, stairs.s0 + (k + 1) * 2.6, 0, F - (k + 1) * 1.1, '#dcc794', '#f5ead0');
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b(s > 0 ? wing.v0 : -wing.v1 + k * 4, s > 0 ? wing.v1 - k * 4 : -wing.v0, wing.s0, wing.s1, F, F + wing.h - 10 + k * 5, S, T);
  b(-hall.v, hall.v, hall.s0, hall.s1, F, F + hall.h, S, '#e7d6aa', { glow: '#c39a4e' });
  // המעקה המשונן, מגדלי הפינה והכדורים המוזהבים
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const q = hall.s0 + 4 + i * 8, v = -hall.v + 4 + i * 6.5; b(s * hall.v - 1.6, s * hall.v + 1.6, q - 2.2, q + 2.2, F + hall.h, F + hall.h + 5, S, T); b(v - 1.9, v + 1.9, s * hall.s1 - 1.6, s * hall.s1 + 1.6, F + hall.h, F + hall.h + 5, S, T); }
  for (const s of [-1, 1]) for (const q of [hall.s0, hall.s1]) {
    b(s * hall.v - 4.6, s * hall.v + 4.6, q - 4.6, q + 4.6, F, F + 39.5, '#f5e4bc', '#fff6de', { bias: 4 });
    const p = R(s * hall.v, q); K.dome(p[0], p[1], 3.6, F + 39.5, 6, GOLD, 12, 4, { bias: 12, glow: '#ffd65c' });
  }
  b(-portico.v, portico.v, portico.s0, portico.s1, F, F + portico.h, '#f7e8c3', '#fff6de', { bias: 6 });
  for (const v of [-13, 0, 13]) b(v - 4.4, v + 4.4, portico.s1, portico.s1 + 0.4, F, F + 15, '#7a5a36', null, { bias: 14, glow: GLOW });
}

function garage(K, o = {}) {
  const a = -0.09, W = '#f6f4ee', P = (u, v) => [u * cy(a) - v * sy(a), u * sy(a) + v * cy(a)], b = (u, v, w, d, y0, y1, c, t, q) => { const p = P(u, v); K.box(p[0], p[1], w, d, y0, y1, c, t, a, q); };
  b(0, 0, 22, 18, 0, 7.5, W, '#cfd6da', { glow: '#8a7a58' });
  for (let k = 0; k < 3; k++) { const q = (u, v, y) => { const r = P(-1 + u, -5 + k * 4.6 + v); return [r[0], y, r[1]]; }; K.face([q(-9.4, 2.2, 7.5), q(9.4, 2.2, 7.5), q(9.4, 2.2, 11), q(-9.4, 2.2, 11)], '#79b7d6', { bias: 4, glow: GLOW }); K.face([q(-9.4, 2.2, 11), q(9.4, 2.2, 11), q(9.4, -2.2, 7.5), q(-9.4, -2.2, 7.5)], '#aeb9c0', { bias: 3 }); }
  b(8.3, 6.3, 5.6, 5.6, 0, 11.6, '#2b3a46', '#f5b700', { bias: 6 });
  for (const u of [-6.6, 0.6]) { b(u, 9.1, 5.4, 0.3, 0, 4.7, '#aeb4ba', null, { bias: 9, glow: GLOW }); b(u, 9.2, 5.8, 0.4, 4.7, 5.2, '#f5b700', null, { bias: 9 }); }
  b(-1.6, 9.3, 18.5, 0.4, 5.6, 6.5, '#38bdf8', null, { bias: 10, flat: true, glow: '#62d8ff' });
  if (o.big) { b(-3, 9.6, 12, 0.6, 7.6, 12.2, '#0a141d', '#f5b700', { bias: 14 }); b(-3, 10, 9.4, 0.3, 8.8, 11, '#f5b700', null, { bias: 16, glow: '#ffd23c' }); }
}

function home(K) {
  K.box(0, 0, 26, 24, 0, 0.6, '#cfe6a0', '#a8d268');
  K.box(7, 5.5, 9, 5.5, 0.6, 1, '#f5ecd8', '#f5ecd8'); K.box(7, 5.5, 7.6, 4.2, 1, 1.1, '#3cc4e0', '#3cc4e0', 0, { bias: 4, glow: '#4cc3ea' });
  K.box(-4, -2.5, 13, 11, 0.6, 6.6, '#fbf7ee', '#fbf7ee', 0, { glow: '#8f8064' });
  K.roof(-4, -2.5, 15, 13, 6.6, 4.4, '#d3593a');
  K.box(6.6, -3.6, 8.6, 8, 0.6, 4.2, '#f1e6d0', '#f1e6d0'); K.roof(6.6, -3.6, 10, 9.4, 4.2, 2.8, '#c64f34');
  for (const x of [-8, -4, 0]) K.box(x, 3.1, 2, 0.3, 3.2, 5.2, '#6db7dc', null, 0, { bias: 6, glow: GLOW });
  K.box(6.6, 0.6, 5, 0.3, 0.6, 3.2, '#8b5a33', null, 0, { bias: 6 });
  for (const [x, z] of [[-11, 8], [11, -9], [-11.5, -8]]) { K.cyl(x, z, 0.5, 0.5, 0.6, 2.4, '#80583a', null, 6); K.dome(x, z, 2.4, 2.2, 3.6, '#4f9a3c', 9, 3); }
}

function farm(K) {
  K.box(0, 0, 17, 24, 0, 6.5, '#b8402f', '#b8402f'); K.roof(0, 0, 25, 18, 6.5, 5, '#8c3a2b', Math.PI / 2, true);
  K.box(0, 12.2, 6, 0.4, 0, 5.4, '#fdf3e2', null, 0, { bias: 4 });
  K.cyl(-14, 2, 3, 3, 0, 13, '#c9d0d4', null, 12); K.dome(-14, 2, 3, 13, 2.6, '#e7ecee', 12, 3);
  const y = 15; for (const [a, b] of [[-1.6, 0], [1.6, 0], [0, 1.6]]) K.line([19 + a, 0, 4 + b], [19, y, 4], 0.8, '#8a6a48');
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.line([19, y, 5], [19 + cy(a) * 6, y + sy(a) * 6, 5], 1.5, '#f7f3ea', { bias: 5 }); }
}

function twins(K) { for (const [x, z] of [[-21, 1.3], [21, -1.3]]) { const r = K.ring(x, z, 13.4, 8, 0.4); K.prism(r, 0, 232, '#6f9cc4', '#cfe0ec', { line: 'rgba(40,70,110,.3)', glow: '#a99d78' }); K.prism(K.ring(x, z, 9, 8, 0.4), 232, 250, '#8fb6d6', '#dfeaf2', { bias: 10 }); K.cyl(x, z, 1, 0.3, 250, 262, '#eef3f6', null, 6, { bias: 14 }); } K.box(0, 0, 30, 6, 118, 126, '#dfe8ee', '#f4f8fa', -0.06, { bias: 6, glow: GLOW }); }
function sail(K) {
  K.cyl(0, 0, 33, 30, 0, 2, '#e9d9ae', '#f3e6c0', 20); const n = 12;
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, w = (t) => 24 * Math.pow(1 - t, 0.62) + 2; const y0 = 2 + t0 * 140, y1 = 2 + t1 * 140; K.face([[-10, y0, 6], [-10 + w(t0), y0, 10], [-10 + w(t1), y1, 10], [-10, y1, 6]], i % 2 ? '#f8fbfd' : '#dceaf3', { bias: i, glow: i % 2 ? '#d8c48f' : '#7f93b5' }); }
  K.line([-10, 2, 7], [-10, 168, 7], 2.4, '#f2b92c', { bias: 20 });
}
function dome(K) { K.cyl(0, 0, 22, 22, 0, 8, '#e8ecef', '#f7f9fa', 20); K.dome(0, 0, 20, 8, 22, '#8fc4dc', 18, 6, { line: 'rgba(255,255,255,.7)', glow: '#7fa6c0' }); }
function clock(K) { K.box(0, 0, 11, 11, 0, 2, '#e2d2ac', '#f0e4c6'); K.box(0, 0, 9, 9, 2, 31, '#e7cf9c', '#f3e2ba'); K.cyl(0, 4.7, 0, 0, 0, 0, '#fff', null, 3); K.box(0, 4.7, 5, 0.3, 24, 29, '#fffdf4', null, 0, { bias: 6, glow: '#ffefb8' }); K.line([0, 26.5, 5.2], [0, 28.6, 5.2], 0.6, '#222', { bias: 8 }); K.line([0, 26.5, 5.2], [1.5, 26.5, 5.2], 0.6, '#222', { bias: 8 }); K.box(0, 0, 11, 11, 31, 32.4, '#d9bd86', '#f0dcae', 0, { bias: 4 }); K.box(0, 0, 7.4, 7.4, 32.4, 38, '#e7cf9c', null, 0, { bias: 6 }); K.prism(K.rect(0, 0, 9, 9), 38, 46, '#b9523a', null, { top: K.rect(0, 0, 0.2, 0.2), bias: 8 }); }
function bayLight(K) { K.cyl(0, 0, 9, 9, 0, 1.4, '#d9c7a3', '#efe2c4', 16); for (let k = 0; k < 6; k++) K.cyl(0, 0, 5.4 - k * 0.35, 5.05 - k * 0.35, 1.4 + k * 4.8, 1.4 + (k + 1) * 4.8, k % 2 ? '#f07f2e' : '#fdfaf2', null, 14, { bias: k }); K.cyl(0, 0, 6.2, 6.2, 30, 31, '#33404a', '#55636e', 14, { bias: 8 }); K.cyl(0, 0, 2.8, 2.8, 31, 35, '#a8dbe8', null, 10, { bias: 9, glow: '#fff2b8' }); K.dome(0, 0, 3.4, 35, 3.6, '#e06a1a', 12, 3, { bias: 10 }); }
function palmHotel(K) { for (let k = 0; k < 7; k++) { const a = Math.PI * (0.08 + 0.12 * k); K.box(cy(a) * 26, -sy(a) * 26 + 12, 12, 9, 0, 34, k % 2 ? '#f3dcb8' : '#eccfa2', '#fff1d8', a + Math.PI / 2, { glow: '#a98f5e' }); } K.box(0, 14, 20, 9, 0.2, 0.6, '#36c0dc', '#36c0dc', 0, { glow: '#3fb2dd' }); }

// (אי הדקל — בלי דמות: האי עצמו, עם הווילות והמזחים, נראה כמו שהוא בכל זום)
// id של המקום (world.poi) → [בונה, גובה המבנה במטרים (לגודל הדמות), חצי רוחב, חצי עומק]
export const MINIS = {
  sky_tower: { fn: skyTower, h: 484, r: 34, south: 118, at: () => o0, sprite: { h: 300, hw: 78, hd: 70, k: 0.62 }, under: skyLake, over: skyFountains, tall: true },
  lighthouse: { fn: lighthouse, h: 36, r: 9, sprite: { h: 37, hw: 12, hd: 10, k: 0.95 } },
  fortress: { fn: fortress, h: 17, r: 80, sprite: { h: 20, hw: 84, hd: 62, k: 1.4 }, at: () => [FORT.x, FORT.z] },
  beach_wheel: { fn: wheel, h: 72, r: 33, sprite: { h: 74, hw: 36, hd: 10, k: 0.95 }, at: () => [880, 1452] },
  great_synagogue: { fn: synagogue, h: 52, r: 52, south: 74, sprite: { h: 54, hw: 54, hd: 66, k: 0.8 }, at: () => SYN.C },
  garage_turbo: { fn: garage, h: 12, r: 12, sprite: { h: 13, hw: 13, hd: 11, k: 0.85 }, at: () => [1415, 2195.4] },
  player_home: { fn: home, h: 11, r: 14, sprite: { h: 11, hw: 14, hd: 13, k: 0.85 } },
  turbo_farm: { fn: farm, h: 18, r: 20, sprite: { h: 21, hw: 24, hd: 13, k: 0.85 }, only: true },
  twin_towers: { fn: twins, h: 262, r: 34, sprite: { h: 262, hw: 44, hd: 20, k: 0.36 }, at: () => [1650, 1316], tall: true },
  sail_hotel: { fn: sail, h: 168, r: 32, sprite: { h: 168, hw: 38, hd: 34, k: 0.6 }, at: () => [778, 1700] },
  science_museum: { fn: dome, h: 30, r: 22, sprite: { h: 31, hw: 24, hd: 22, k: 0.8 }, at: () => [2715, 1566] },
  clock_tower: { fn: clock, h: 46, r: 8, sprite: { h: 47, hw: 9, hd: 8, k: 0.9 } },
  bay_light: { fn: bayLight, h: 38, r: 9, sprite: { h: 39, hw: 12, hd: 10, k: 0.95 } },
  palm_hotel: { fn: palmHotel, h: 34, r: 32, sprite: { h: 35, hw: 38, hd: 28, k: 0.8 } },
};

/** הדמות המוגדלת של מקום: { cv, w, h, ax, ay, real } — הקנבס, ונקודת העיגון (הבסיס) בתוכו. H — גובה התמונה בפיקסלים */
export function drawSprite(id, world, H, night, makeCanvas) {
  const M = MINIS[id];
  if (!M) return null;
  const q = M.sprite, zk = 0.55, up = q.h * q.k, tall = up + q.hd * zk * 2, pad = 5, s = Math.min((H - 2 * pad) / tall, (H * 1.25 - 2 * pad) / (q.hw * 2));
  const w = Math.ceil(q.hw * 2 * s + 2 * pad), h = Math.ceil(tall * s + 2 * pad), ax = w / 2, ay = pad + (up + q.hd * zk) * s;
  const cv = makeCanvas(w, h), g = cv.getContext('2d');
  const proj = (x, y, z) => [ax + x * s, ay + (z * zk - y * q.k) * s]; proj.s = s; proj.z = zk;
  // צל רך על הקרקע
  { g.save(); g.translate(ax, ay + q.hd * zk * s * 0.06); g.scale(1, zk); const r = Math.min(w / 2 - 1, Math.max(q.hw, q.hd) * s * 1.02), gr = g.createRadialGradient(0, 0, r * 0.5, 0, 0, r); gr.addColorStop(0, 'rgba(10,20,40,.42)'); gr.addColorStop(1, 'rgba(10,20,40,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); }
  const K = createKit(g, proj, 0.6);
  if (M.under) M.under(K, g, night);
  M.fn(K, { big: true }, g, world, night);
  if (M.over) M.over(K);
  K.flush(night);
  return { cv, w, h, ax, ay, at: M.at ? M.at() : null, real: Math.max(M.r * 2, M.h * 0.36) }; // real — הגודל במטרים במשבצת עצמה: כשהוא גדול מספיק, הדמות מיותרת
}

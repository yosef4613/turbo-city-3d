// אופק טכנולוגיות — החלקים שזזים: רכב חתוך ומודפס (מהבונים של הרכבים במשחק — expo_cars.js), זרוע רובוט, רחפן, והציורים של המסכים.
import { m } from './kit_mat.js';
import { expoCar, emit } from './expo_cars.js';
import { mkInfo } from '../../vehicles/specs.js';

export const PI = Math.PI, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
export const C = { white: m('flat', '#eef2f5', { gloss: 0.6 }), pane: m('panel', '#dfe6ea', { gloss: 0.3 }), ink: m('flat', '#1b262e', { gloss: 0.5 }), steel: m('metal', '#c3ccd2', { gloss: 0.8 }), gun: m('metal', '#4a5761', { gloss: 0.6 }), org: m('flat', '#f07a24', { gloss: 0.5 }), orgG: m('flat', '#ff8a34', { glow: 1 }), cy: m('flat', '#5fe3f0', { glow: 1 }), cyD: m('flat', '#2ec4d6', { gloss: 0.5 }), black: m('flat', '#0d1216', { gloss: 0.5 }), cop: m('metal', '#d27a3a', { gloss: 0.9 }), grn: m('flat', '#6fe08a', { glow: 0.9 }), rub: m('flat', '#191c1f', { gloss: 0.15 }) };
export const CUBES = [['אדום', '#d9402f'], ['כתום', '#f07a24'], ['צהוב', '#f5c72e'], ['ירוק', '#3f9b57'], ['כחול', '#2f7fd1'], ['סגול', '#7a55b8']];
const FLAT = m('flat', '#ffffff');

export const txt = (g, t, x, y, s, c, w = 700, al = 'center', max) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `${w} ${s}px ${F}`; g.fillText(t, x, y, max); };
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** טבעת ממוטות: axis 'y' שוכבת, 'z' עומדת מול הצופה */
export function ring(g, x, y, z, r, th, mt, n = 28, axis = 'y', yaw = 0) { const P = (a) => (axis === 'y' ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x + Math.cos(a) * r * Math.cos(yaw), y + Math.sin(a) * r, z + Math.cos(a) * r * Math.sin(yaw)]); for (let i = 0; i < n; i++) g.rod(P((i / n) * 2 * PI), P(((i + 1) / n) * 2 * PI), th, mt, 6); }
/** דיסק עומד שהציר שלו x; s — לאיזה צד הפנים */
function diskX(g, x, y, z, r, s, mt, n = 18) { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, A = [x, y + Math.sin(a) * r, z + Math.cos(a) * r], B = [x, y + Math.sin(b) * r, z + Math.cos(b) * r], O = [x, y, z]; g.quad(O, ...(s > 0 ? [B, A] : [A, B]), O, [s, 0, 0], mt, uv); g.quad(O, ...(s > 0 ? [A, B] : [B, A]), O, [s, 0, 0], mt, uv); } }

// ---------- הרכב החשמלי החתוך: הצד השמאלי שלם, הצד הימני פתוח — סוללה, מנועים, מהפך ומושבים ----------
const info = (id) => mkInfo(id);
export const EV = () => { const i = info('ev'); return { r: i.r, zF: -(i.wb || 2.9) / 2, zR: (i.wb || 2.9) / 2, x: (i.w || 1.85) / 2 - 0.13 }; };
export function evCut(g) {
  const o = expoCar('ev', '#e9eef2', { lod: 'far' }).parts.body, K = { p: [], n: [], c: [], g: [], a: [] }, cut = 0.03;
  for (let t = 0; t < o.g.length; t += 3) { let ok = true; for (let j = 0; j < 3; j++) if (o.p[(t + j) * 3] > cut) ok = false; if (!ok) continue; for (const [seq, s] of [[[0, 1, 2], 1], [[0, 2, 1], -1]]) for (const j of seq) { const k = t + j; K.p.push(o.p[k * 3], o.p[k * 3 + 1], o.p[k * 3 + 2]); K.n.push(s * o.n[k * 3], s * o.n[k * 3 + 1], s * o.n[k * 3 + 2]); if (s > 0) K.c.push(o.c[k * 3], o.c[k * 3 + 1], o.c[k * 3 + 2]); else K.c.push(118, 126, 132); K.g.push(s > 0 ? o.g[k] : 40); K.a.push(s > 0 ? o.a[k] : 0.8); } }
  emit(g, FLAT, K); const E = EV(), y = 0.2, L = E.zR - E.zF;
  g.box(0.24, y, 0, 1.0, 0.05, L - 0.72, C.gun, { bottom: true }); // מגש הסוללה, ועליו התאים
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) g.box(-0.08 + j * 0.31, y + 0.05, E.zF + 0.52 + ((L - 1.04) * (i + 0.5)) / 12, 0.27, 0.13, ((L - 1.04) / 12) * 0.8, j === 2 ? (i % 3 === 2 ? C.org : C.cyD) : C.steel, { bev: 0.015 });
  g.box(0.3, y + 0.19, 0, 1.0, 0.025, L - 0.8, C.ink); // רצפת הנוסעים
  for (const [z, s] of [[E.zF, 1], [E.zR, -1]]) { // מנוע, סלילי נחושת, ציר, קפיץ וכבל כתום מהסוללה
    g.rod([0.02, E.r, z], [0.5, E.r, z], 0.17, C.steel, 16); diskX(g, 0.5, E.r, z, 0.17, 1, C.gun); for (let i = 0; i < 5; i++) g.rod([0.08 + i * 0.085, E.r, z], [0.125 + i * 0.085, E.r, z], 0.178, C.cop, 16); diskX(g, 0.505, E.r, z, 0.09, 1, C.cop); g.rod([0.5, E.r, z], [E.x, E.r, z], 0.035, C.steel, 8);
    g.rod([0.2, E.r + 0.17, z], [0.2, E.r + 0.14, z + s * 0.45], 0.028, C.org, 7); g.rod([0.2, E.r + 0.14, z + s * 0.45], [0.2, y + 0.16, z + s * 0.62], 0.028, C.org, 7); for (let i = 0; i < 6; i++) g.box(0.62, E.r + 0.12 + i * 0.05, z, 0.13, 0.022, 0.13, i % 2 ? C.org : C.gun, { bottom: true });
  }
  g.box(0.36, E.r + 0.2, E.zF - 0.32, 0.5, 0.2, 0.4, C.white, { bev: 0.03 }); g.box(0.36, E.r + 0.4, E.zF - 0.32, 0.3, 0.02, 0.2, C.cy);
  const seat = m('leather', '#f07a24'); for (const z of [-0.12, 0.85]) { g.box(0.36, y + 0.21, z, 0.48, 0.24, 0.5, seat, { bev: 0.05 }); g.box(0.36, y + 0.42, z + 0.27, 0.48, 0.58, 0.13, seat, { bev: 0.05 }); g.box(0.36, y + 1.0, z + 0.27, 0.26, 0.15, 0.09, C.ink, { bev: 0.03 }); }
  g.box(0.2, 0.72, -0.86, 0.9, 0.1, 0.22, C.ink, { bottom: true, bev: 0.03 }); g.box(0.04, 0.83, -0.8, 0.34, 0.2, 0.03, m('screen', '#ffffff', { glow: 0.9 }), { bottom: true });
  g.box(cut, 0.16, 0, 0.018, 0.05, L + 0.8, C.orgG, { bottom: true }); // קו החיתוך
}
export function wheel(g) { const r = EV().r, w = 0.2; g.rod([-w / 2, 0, 0], [w / 2, 0, 0], r, C.rub, 24); diskX(g, w / 2, 0, 0, r, 1, C.rub, 24); diskX(g, -w / 2, 0, 0, r, -1, C.rub, 24); diskX(g, w / 2 + 0.006, 0, 0, r * 0.72, 1, C.steel, 24); for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; g.rod([w / 2 + 0.012, 0, 0], [w / 2 + 0.012, Math.sin(a) * r * 0.66, Math.cos(a) * r * 0.66], 0.035, i ? C.ink : C.orgG, 5); } diskX(g, w / 2 + 0.05, 0, 0, 0.05, 1, C.org, 12); }

// ---------- המדפסת: הרכב של השחקן, חתוך לשכבות אופקיות, מלמטה למעלה ----------
export const LAYERS = 26, MODEL_L = 1.7;
/** כותב את הרכב ל-g לפי שכבות; מחזיר {ends: כמה אינדקסים עד סוף כל שכבה, h, w, name} */
export function printCar(g, type) {
  let id = type, inf = info(type); if (!inf || inf.kind === 'boat') { id = 'sedan'; inf = info('sedan'); } const o = expoCar(id, '#ffffff', { lod: 'far' }).parts.body, k = MODEL_L / inf.len; let top = 0; for (let i = 1; i < o.p.length; i += 3) top = Math.max(top, o.p[i]); const H = top * k, step = H / LAYERS, bins = Array.from({ length: LAYERS }, () => []);
  for (let t = 0; t < o.g.length; t += 3) { const V = [0, 1, 2].map((j) => { const q = (t + j) * 3; return [o.p[q] * k, o.p[q + 1] * k, o.p[q + 2] * k, o.n[q], o.n[q + 1], o.n[q + 2]]; }), dark = o.c[t * 3] + o.c[t * 3 + 1] + o.c[t * 3 + 2] < 210, a = Math.max(0, Math.floor(Math.min(V[0][1], V[1][1], V[2][1]) / step)), b = Math.min(LAYERS - 1, Math.floor(Math.max(V[0][1], V[1][1], V[2][1]) / step - 1e-6)); for (let s = a; s <= Math.max(a, b); s++) { let P = V; if (a < b) { P = clip(P, s * step, 1); P = clip(P, (s + 1) * step, -1); } if (P.length > 2) bins[Math.min(LAYERS - 1, s)].push([P, dark]); } }
  const A = [m('flat', '#f07a24', { gloss: 0.35 }), m('flat', '#dd6817', { gloss: 0.35 })], D = [m('flat', '#a9460f', { gloss: 0.5 }), m('flat', '#96400f', { gloss: 0.5 })], IN = m('flat', '#7a3510'), ends = [], start = g.cur.length;
  bins.forEach((L, s) => { for (const [P, dark] of L) { const mt = (dark ? D : A)[s % 2], f = P.map((p) => g.v(p[0], p[1], p[2], p[3], p[4], p[5], 0, 0, mt, 1, 1)), bk = dark ? null : P.map((p) => g.v(p[0], p[1], p[2], -p[3], -p[4], -p[5], 0, 0, IN, 0.8, 1)); for (let i = 1; i + 1 < P.length; i++) { g.tri(f[0], f[i], f[i + 1]); if (bk) g.tri(bk[0], bk[i + 1], bk[i]); } } ends.push(g.cur.length - start); });
  return { ends, h: H, w: inf.w * k, name: inf.name, id };
}
function clip(P, y, s) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[1] - y) * s, db = (b[1] - y) * s; if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push(a.map((v, j) => v + (b[j] - v) * t)); } } return out; }

// ---------- זרוע הרובוט: בסיס מסתובב, כתף, מרפק ותפסן ----------
export const ARM = { h: 0.95, L1: 1.28, L2: 1.2, grip: 0.42 };
export const armParts = {
  base(g) { g.cyl(0, 0, 0, 0.46, 0.4, 0.22, C.ink, 20); g.cyl(0, 0.22, 0, 0.36, 0.3, 0.5, C.org, 20); g.cyl(0, 0.24, 0, 0.37, 0.37, 0.05, C.cy, 20); for (const s of [-1, 1]) g.box(s * 0.24, 0.55, 0, 0.12, 0.58, 0.4, C.org, { bev: 0.05 }); g.rod([-0.36, ARM.h, 0], [0.36, ARM.h, 0], 0.15, C.ink, 16); for (const s of [-1, 1]) diskX(g, s * 0.36, ARM.h, 0, 0.15, s, C.steel, 16); },
  upper(g) { g.box(0, 0, 0, 0.26, ARM.L1, 0.3, C.org, { bev: 0.04, bottom: true }); for (const s of [-1, 1]) g.box(s * 0.135, 0.2, 0, 0.012, ARM.L1 - 0.45, 0.12, C.white, { bottom: true }); g.rod([-0.2, ARM.L1, 0], [0.2, ARM.L1, 0], 0.13, C.ink, 16); for (const s of [-1, 1]) diskX(g, s * 0.2, ARM.L1, 0, 0.13, s, C.steel, 16); g.rod([0.17, 0.15, 0.17], [0.17, ARM.L1 - 0.1, 0.17], 0.028, C.black, 6); },
  fore(g) { g.box(0, 0.02, 0, 0.2, ARM.L2 - 0.06, 0.22, C.org, { bev: 0.03, bottom: true }); g.box(0, 0.35, -0.115, 0.1, 0.5, 0.012, C.cy, { bottom: true }); g.rod([-0.13, ARM.L2, 0], [0.13, ARM.L2, 0], 0.09, C.ink, 14); for (const s of [-1, 1]) diskX(g, s * 0.13, ARM.L2, 0, 0.09, s, C.steel, 14); },
  grip(g) { g.cyl(0, -0.16, 0, 0.07, 0.07, 0.16, C.steel, 12, { bottom: true }); g.box(0, -0.22, 0, 0.36, 0.07, 0.14, C.ink, { bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.155, -ARM.grip - 0.02, 0, 0.03, 0.22, 0.1, C.steel, { bottom: true }); g.box(s * 0.135, -ARM.grip - 0.02, 0, 0.012, 0.1, 0.09, C.org, { bottom: true }); } },
};
/** זוויות: r — מרחק אופקי של פרק היד מהציר, y — הגובה שלו מעל הבסיס → [כתף, מרפק] (סיבוב קדימה, אל ‎-z) */
export function ik(r, y) { const dy = y - ARM.h, d = Math.min(ARM.L1 + ARM.L2 - 0.01, Math.max(0.35, Math.hypot(r, dy))), a = Math.atan2(r, dy), cs = (v) => Math.acos(Math.max(-1, Math.min(1, v))), A = cs((ARM.L1 ** 2 + d * d - ARM.L2 ** 2) / (2 * ARM.L1 * d)), B = cs((ARM.L1 ** 2 + ARM.L2 ** 2 - d * d) / (2 * ARM.L1 * ARM.L2)); return [a - A, PI - B]; }

// ---------- הרחפן ----------
export const ROT = [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]];
export function drone(g) { g.ball(0, 0.02, 0, 0.23, 0.1, 0.3, C.white, 16, 9); g.ball(0, 0.07, 0.02, 0.15, 0.07, 0.2, C.ink, 14, 8); for (const [x, z] of ROT) { g.rod([x * 0.25, 0.02, z * 0.25], [x, 0.06, z], 0.026, C.gun, 7); g.cyl(x, 0.02, z, 0.05, 0.045, 0.1, C.org, 12, { bottom: true }); g.ball(x, 0.01, z, 0.022, 0.022, 0.022, z < 0 ? C.cy : C.orgG, 7, 5); ring(g, x, 0.1, z, 0.25, 0.012, C.white, 18); } g.ball(0, -0.09, -0.16, 0.075, 0.075, 0.075, C.black, 12, 8); g.ball(0, -0.09, -0.225, 0.03, 0.03, 0.02, C.cy, 8, 5); for (const s of [-1, 1]) { g.rod([s * 0.12, -0.05, 0], [s * 0.2, -0.2, 0], 0.012, C.gun, 5); g.rod([s * 0.2, -0.2, -0.2], [s * 0.2, -0.2, 0.2], 0.014, C.gun, 5); } g.box(0, 0.0, -0.31, 0.18, 0.02, 0.02, C.cy, { bottom: true }); }
export function rotor(g) { for (let i = 0; i < 2; i++) { const a = i * PI, x = Math.cos(a), z = Math.sin(a); for (const s of [1, -1]) g.quad([0, 0, 0], ...(s > 0 ? [[x * 0.22 - z * 0.03, 0.01, z * 0.22 + x * 0.03], [x * 0.22 + z * 0.03, 0, z * 0.22 - x * 0.03]] : [[x * 0.22 + z * 0.03, 0, z * 0.22 - x * 0.03], [x * 0.22 - z * 0.03, 0.01, z * 0.22 + x * 0.03]]), [0, 0, 0], [0, s, 0], C.gun, uv); } g.cyl(0, -0.01, 0, 0.02, 0.02, 0.03, C.ink, 8); }

// ---------- מסכים וציורים ----------
/** הסמל: שמש מעל קו האופק */
export function mark(g, x, y, r, a = '#f07a24', b = '#5fe3f0') { g.fillStyle = a; g.beginPath(); g.arc(x, y, r, PI, 0); g.fill(); g.strokeStyle = b; g.lineWidth = r * 0.14; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - r * (1.4 - i * 0.35), y + r * (0.2 + i * 0.28)); g.lineTo(x + r * (1.4 - i * 0.35), y + r * (0.2 + i * 0.28)); g.stroke(); } }
export function bigScreen(g, w, h, t, title, sub) { const l = g.createLinearGradient(0, 0, 0, h * 0.62); l.addColorStop(0, '#081a26'); l.addColorStop(1, '#1e6076'); g.fillStyle = l; g.fillRect(0, 0, w, h); const hy = h * 0.62, sy = hy - h * 0.06 * (1 + Math.sin(t * 0.25)); const s = g.createRadialGradient(w / 2, sy, 4, w / 2, sy, h * 0.5); s.addColorStop(0, '#ffd49a'); s.addColorStop(0.35, '#f07a24'); s.addColorStop(1, 'rgba(240,122,36,0)'); g.fillStyle = s; g.fillRect(0, 0, w, hy); g.fillStyle = '#ffe3b8'; g.beginPath(); g.arc(w / 2, sy, h * 0.17, 0, 7); g.fill(); g.fillStyle = '#061118'; g.fillRect(0, hy, w, h - hy); g.strokeStyle = '#2ec4d6'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const k = ((i + (t * 0.35) % 1) / 9) ** 2, y = hy + (h - hy) * k; g.globalAlpha = 0.25 + k * 0.7; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = 0.8; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(w / 2 + i * w * 0.03, hy); g.lineTo(w / 2 + i * w * 0.16, h); g.stroke(); } g.globalAlpha = 1; txt(g, title, w / 2, h * 0.16, h * 0.15, '#f4fbff', 900); if (sub) txt(g, sub, w / 2, h * 0.88, h * 0.085, '#ffd9a0', 700); }

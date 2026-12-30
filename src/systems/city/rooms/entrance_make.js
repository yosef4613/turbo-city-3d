// הכניסות של 12 המקומות החדשים (r8-rooms): מבניין ודלת → מקום של ערכת החדרים, עם שלט קיר ולוגו מצויר בקוד. נטען עם העיר, ולכן קצר.
import { wallSign, OVER_CANOPY, brandLogo } from './entrance_sign.js';

const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif', T2 = Math.PI * 2;
const ring = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, T2); g.fill(); };
/** לוגו: (g, x, y, w, h) → true. מצויר סביב מרכז, u = חצי המידה הקטנה */
const mark = (f) => (g, x, y, w, h) => { g.save(); g.translate(x + w / 2, y + h / 2); const u = Math.min(w, h) / 2; g.scale(u, u); f(g); g.restore(); return true; };
export const LOGO = {
  // גחלת: תנור עם קשת ולחם
  ember: mark((g) => { g.fillStyle = '#7a2f16'; g.beginPath(); g.arc(0, 0.05, 0.86, Math.PI, 0); g.lineTo(0.86, 0.8); g.lineTo(-0.86, 0.8); g.fill(); g.fillStyle = '#ffb347'; g.beginPath(); g.arc(0, 0.2, 0.58, Math.PI, 0); g.lineTo(0.58, 0.62); g.lineTo(-0.58, 0.62); g.fill(); g.fillStyle = '#b5651d'; g.beginPath(); g.ellipse(0, 0.42, 0.46, 0.22, 0, 0, T2); g.fill(); g.strokeStyle = '#f6d9a0'; g.lineWidth = 0.06; for (const q of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(q - 0.06, 0.54); g.lineTo(q + 0.08, 0.3); g.stroke(); } }),
  // אות וצבע: א׳ בתוך טיפת דיו
  ink: mark((g) => { for (const [x, y, c] of [[-0.3, 0.18, '#19a7d8'], [0.3, 0.18, '#e0357b'], [0, -0.3, '#f5c518']]) { g.globalAlpha = 0.92; ring(g, x, y, 0.52, c); } g.globalAlpha = 1; g.fillStyle = '#17181c'; g.font = `900 1.05px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('א', 0, 0.06); }),
  cube: mark((g) => { const p = (c, a) => { g.fillStyle = c; g.beginPath(); a.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill(); }; p('#8a4b26', [[0, -0.85], [0.78, -0.45], [0, -0.05], [-0.78, -0.45]]); p('#4b2412', [[-0.78, -0.45], [0, -0.05], [0, 0.85], [-0.78, 0.45]]); p('#66331a', [[0.78, -0.45], [0, -0.05], [0, 0.85], [0.78, 0.45]]); g.strokeStyle = '#f0c27a'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.39, -0.25); g.lineTo(0.39, -0.65); g.moveTo(0.39, -0.25); g.lineTo(-0.39, -0.65); g.stroke(); }),
  oak: mark((g) => { ring(g, 0, 0, 0.86, '#c99657'); for (const [r, c] of [[0.7, '#a8743a'], [0.62, '#d3a366'], [0.44, '#a8743a'], [0.37, '#d9ad74'], [0.18, '#8a5a2b']]) ring(g, 0.05, 0.02, r, c); g.strokeStyle = '#3b2412'; g.lineWidth = 0.1; g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * T2, r = i % 2 ? 0.8 : 0.95; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); }),
  stop: mark((g) => { g.fillStyle = '#e2231a'; g.fillRect(-0.12, -0.98, 0.24, 0.2); ring(g, 0, 0.08, 0.84, '#17181c'); ring(g, 0, 0.08, 0.68, '#f4f2ea'); g.fillStyle = '#e2231a'; g.beginPath(); g.moveTo(0, 0.08); g.arc(0, 0.08, 0.6, -Math.PI / 2, 0.5); g.fill(); g.strokeStyle = '#17181c'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, 0.08); g.lineTo(0.28, -0.35); g.stroke(); }),
  bus: mark((g) => { g.fillStyle = '#1d5fa8'; g.beginPath(); g.roundRect(-0.85, -0.62, 1.7, 1.1, 0.16); g.fill(); g.fillStyle = '#dff1fb'; for (let i = 0; i < 4; i++) g.fillRect(-0.74 + i * 0.38, -0.46, 0.31, 0.42); g.fillStyle = '#f5b700'; g.fillRect(-0.85, 0.08, 1.7, 0.12); for (const x of [-0.45, 0.45]) { ring(g, x, 0.5, 0.21, '#17181c'); ring(g, x, 0.5, 0.09, '#cfd6db'); } }),
};

/** signed: true — השלט כבר תלוי על הבניין. o: {bid, i | near | t (הצלע), sign: {w, h, y, u, out, text, sub, bg, fg, fg2, ac}, logo: שם מותג מ-quarry או פונקציה, door: {…}, ועוד שדות המקום} */
export function front({ world, H, edgeDoor, env }, o) {
  const b = (world.buildings || []).find((q) => q.id === o.bid); if (!b) return null;
  const d = edgeDoor(b.poly, { i: o.i, near: o.near, t: o.t, out: o.out ?? 2.1 }), logo = typeof o.logo === 'function' ? o.logo : brandLogo(env, o.logo), S = o.sign;
  if (!o.signed) wallSign(env, d, { w: 7.4, h: 1.55, y: OVER_CANOPY, out: 2.6, logo, ...S });
  const { bid, i, near, t, out, sign, signed, door, room = 'hall', at = [0, -1.8], ...pl } = o; void bid; void i; void near; void t; void out; void sign; void signed;
  return { ...pl, logo, sign: { logo, ...S }, x: d.wx, z: d.wz, y: H(d.x, d.z), doors: [{ id: 'main', ...d, kind: 'glass', view: 'lobby', w: 4.4, ...door, to: { room, at, yaw: 0 } }] };
}

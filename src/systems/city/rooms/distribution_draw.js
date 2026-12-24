// מרכז ההפצה — הציורים (מסכים, שלטים, תוויות) והגאומטריה המיוחדת: מסוע, ספירלה, כלובים, מדפים, טנדר.
import { m } from './kit_mat.js';
export const PI = Math.PI, F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
export const DEEP = '#36091d', ORG = '#de6715', SAND = '#f0d4ab';
export const BLK = m('flat', '#17191c', { gloss: 0.3 }), RUB = m('flat', '#24272b', { gloss: 0.12 }), STEEL = m('metal', '#c3c9ce', { gloss: 0.7 }), IRON = m('metal', '#4b545c', { gloss: 0.4 }), OR = m('metal', '#de6715', { gloss: 0.35 }), WINE = m('metal', '#6a1a34', { gloss: 0.35 }), WHITE = m('flat', '#f4f1ea'), WOOD = m('veneer', '#c39a63'), HAZ = m('hazard', '#ffffff'), LAMP = m('flat', '#fff2d0', { glow: 1 }), GREEN = m('flat', '#54e08a', { glow: 1 }), REDL = m('flat', '#ff4a35', { glow: 1 }), GLASS = m('flat', '#22323e', { gloss: 0.95 });
export const CARD = ['#c89a62', '#b98a55', '#d6ad78', '#a87d4e', '#cfa56d'];

export const txt = (g, s, x, y, px, c, o = {}) => { g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = o.a || 'center'; g.fillStyle = c; g.font = `${o.w || 800} ${px}px ${F}`; g.fillText(s, x, y, o.max); };
/** מרובע שפונה לכיוון n — סדר הפינות מתוקן לבד */
export function face(g, a, b, c, d, n, mt, uv, ao = 1) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2], U = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
  if (k >= 0) g.quad(a, b, c, d, n, mt, U, ao); else g.quad(a, d, c, b, n, mt, [U[0], U[3], U[2], U[1]], ao);
}
/** גלגל: ציר לאורך z */
export function wheel(g, x, y, z, r, w) {
  g.rod([x, y, z - w / 2], [x, y, z + w / 2], r, BLK, 12);
  for (const s of [-1, 1]) for (const [R, mt, e] of [[r, BLK, 0], [r * 0.58, STEEL, 0.006]]) { const zz = z + s * (w / 2 + e), c = g.v(x, y, zz, 0, 0, s, 0, 0, mt, 1, 1), f = g.n; for (let i = 0; i <= 18; i++) { const a = (i / 18) * PI * 2; g.v(x + Math.cos(a) * R, y + Math.sin(a) * R, zz, 0, 0, s, Math.cos(a) * R, Math.sin(a) * R, mt, 1, 1); } for (let i = 0; i < 18; i++) if (s > 0) g.tri(c, f + i, f + i + 1); else g.tri(c, f + i + 1, f + i); }
}

// ---------- הלולאה: אצטדיון של שני ישרים ושני חצאי עיגול ----------
export const LOOP = { cx: -5, cz: -16, a: 7.1, r: 3.4, y: 1.02, w: 0.92 };
LOOP.L = LOOP.a * 4 + PI * 2 * LOOP.r;
/** מיקום לאורך הלולאה: s במטרים. מתחיל בקצה המערבי של הישר הדרומי ונוסע מזרחה */
export function loopAt(s, o = {}) {
  const { cx, cz, a, r, L } = LOOP, A = a * 2, C = PI * r; s = ((s % L) + L) % L;
  if (s < A) { o.x = cx - a + s; o.z = cz + r; o.yaw = PI / 2; } else if (s < A + C) { const t = (s - A) / r; o.x = cx + a + Math.sin(t) * r; o.z = cz + Math.cos(t) * r; o.yaw = PI / 2 - t; } else if (s < A * 2 + C) { o.x = cx + a - (s - A - C); o.z = cz - r; o.yaw = -PI / 2; } else { const t = (s - A * 2 - C) / r; o.x = cx - a - Math.sin(t) * r; o.z = cz - Math.cos(t) * r; o.yaw = -PI / 2 - t; }
  return o;
}
export function loopBody(g) {
  const N = 56, { L, y, w } = LOOP, P = [];
  for (let i = 0; i <= N; i++) { const p = loopAt((i / N) * L), n = [-Math.cos(p.yaw), -Math.sin(p.yaw)]; P.push({ x: p.x, z: p.z, nx: n[0], nz: n[1] }); }
  const at = (p, o, h) => [p.x + p.nx * o, h, p.z + p.nz * o];
  for (let i = 0; i < N; i++) {
    const p = P[i], q = P[i + 1], u = L / N, uv = (h0, h1) => [[i * u, h0], [i * u + u, h0], [i * u + u, h1], [i * u, h1]], mid = [(p.nx + q.nx) / 2, 0, (p.nz + q.nz) / 2];
    face(g, at(p, -w / 2, y - 0.1), at(q, -w / 2, y - 0.1), at(q, w / 2, y - 0.1), at(p, w / 2, y - 0.1), [0, 1, 0], RUB, uv(0, w));
    for (const s of [-1, 1]) { const o = s * (w / 2 + 0.09), n = mid.map((v) => v * s), back = mid.map((v) => -v * s); face(g, at(p, o, 0.62), at(q, o, 0.62), at(q, o, y + 0.06), at(p, o, y + 0.06), n, i % 6 < 3 ? OR : WINE, uv(0.62, y)); face(g, at(p, o - s * 0.09, y - 0.1), at(q, o - s * 0.09, y - 0.1), at(q, o - s * 0.09, y + 0.06), at(p, o - s * 0.09, y + 0.06), back, STEEL, uv(0, 0.16)); face(g, at(p, o - s * 0.09, y + 0.06), at(q, o - s * 0.09, y + 0.06), at(q, o, y + 0.06), at(p, o, y + 0.06), [0, 1, 0], STEEL, uv(0, 0.1)); }
    if (i % 4 === 0) for (const s of [-1, 1]) g.rod(at(p, s * w * 0.42, 0), at(p, s * w * 0.42, 0.7), 0.045, IRON, 6);
  }
}

// ---------- הספירלה ----------
export const HELIX = { x: -5, z: -16, r0: 0.62, r1: 1.62, top: 5.45, low: 1.5, turns: 2.5 };
export function helixAt(t, o = {}) { const { x, z, r0, r1, top, low, turns } = HELIX, a = PI / 2 - t * turns * PI * 2, R = (r0 + r1) / 2; o.x = x + Math.sin(a) * R; o.z = z - Math.cos(a) * R; o.y = top + (low - top) * t; o.yaw = a - PI / 2; return o; }
export function helixBody(g) {
  const N = 50, { x, z, r0, r1, top, low, turns } = HELIX, slab = m('metal', '#e8ecee', { gloss: 0.6 }), under = m('metal', '#b9561a', { gloss: 0.2 });
  g.cyl(x, 0, z, 0.2, 0.2, top + 1.0, OR, 14); g.cyl(x, 0, z, 0.55, 0.5, 0.12, IRON, 16);
  const P = (i, r, dy) => { const t = i / N, a = PI / 2 - t * turns * PI * 2; return [x + Math.sin(a) * r, top + (low - top) * t + dy, z - Math.cos(a) * r]; }, D = (i, s) => { const a = PI / 2 - ((i + 0.5) / N) * turns * PI * 2; return [Math.sin(a) * s, 0, -Math.cos(a) * s]; };
  for (let i = 0; i < N; i++) { const uv = [[0, i * 0.4], [1, i * 0.4], [1, i * 0.4 + 0.4], [0, i * 0.4 + 0.4]]; face(g, P(i, r0, 0), P(i, r1, 0), P(i + 1, r1, 0), P(i + 1, r0, 0), [0, 1, 0], slab, uv); face(g, P(i, r0, -0.05), P(i, r1, -0.05), P(i + 1, r1, -0.05), P(i + 1, r0, -0.05), [0, -1, 0], under, uv, 0.8); face(g, P(i, r1, -0.12), P(i + 1, r1, -0.12), P(i + 1, r1, 0.3), P(i, r1, 0.3), D(i, 1), i % 10 < 5 ? OR : WINE, uv); face(g, P(i, r1 - 0.02, 0), P(i + 1, r1 - 0.02, 0), P(i + 1, r1 - 0.02, 0.3), P(i, r1 - 0.02, 0.3), D(i, -1), slab, uv); if (i % 6 === 0) { const a = P(i, r0, -0.03); g.rod([x, a[1], z], a, 0.03, IRON, 4); } }
}

// ---------- כלוב על גלגלים (רשת), פתוח מלמעלה ----------
export function cage(g, w, d, h, c = IRON) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(x * (w / 2 - 0.03), 0.12, z * (d / 2 - 0.03), 0.045, h - 0.12, 0.045, c); g.cyl(x * (w / 2 - 0.1), 0, z * (d / 2 - 0.1), 0.05, 0.05, 0.12, BLK, 5, { noTop: true }); }
  g.box(0, 0.12, 0, w, 0.05, d, STEEL, { bottom: true });
  for (const y of [0.52, h - 0.04]) { for (const z of [-1, 1]) if (!(z > 0 && y > 0.6)) g.box(0, y, z * (d / 2 - 0.03), w, 0.03, 0.02, c, { bottom: true }); for (const x of [-1, 1]) g.box(x * (w / 2 - 0.03), y, 0, 0.02, 0.03, d, c, { bottom: true }); }
  const n = Math.round(w / 0.32); for (let i = 1; i < n; i++) g.box(-w / 2 + (w * i) / n, 0.16, d / 2 - 0.03, 0.012, 0.64, 0.012, c, { noTop: true });
  const k = Math.round(d / 0.36); for (const s of [-1, 1]) for (let i = 1; i < k; i++) g.box(s * (w / 2 - 0.03), 0.16, -d / 2 + (d * i) / k, 0.012, h - 0.2, 0.012, c, { noTop: true });
}
export const carton = (g, x, y, z, w, h, d, k, tape = '#e8dcc0') => { const c = m('flat', CARD[k % CARD.length]); g.box(x, y, z, w, h, d, c, { ao: 0.9 }); if (tape) g.box(x, y + 0.004, z, 0.055, h, d + 0.008, m('flat', tape), { ao: 0.95 }); };

// ---------- מדף משטחים גבוה ----------
export function pallets(g, bays, lv, o = {}) {
  const bw = 2.5, d = 1.05, lh = o.lh || 1.62, W = bays * bw, post = m('metal', '#2f5f8a', { gloss: 0.35 }), H = lh * lv + 0.5; let q = o.seed || 3;
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) { g.box(-W / 2 + i * bw, 0, s * (d / 2 - 0.05), 0.09, H, 0.08, post, { noTop: true }); if (s > 0) for (let k = 0; k < lv; k++) g.rod([-W / 2 + i * bw, k * lh + 0.2, -d / 2 + 0.05], [-W / 2 + i * bw, k * lh + 1.3, d / 2 - 0.05], 0.018, post, 4); }
  for (let l = 0; l < lv; l++) {
    const y = l * lh + (l ? 0.12 : 0); if (l) for (const s of [-1, 1]) g.box(0, y - 0.12, s * (d / 2 - 0.05), W, 0.12, 0.05, OR, { bottom: true });
    for (let i = 0; i < bays; i++) for (const s of [-1, 1]) {
      q = (q * 73 + 41) % 997; const x = -W / 2 + (i + 0.5) * bw + s * 0.58; if (q % 9 === 0) continue;
      g.box(x, y, 0, 1.02, 0.12, 0.95, WOOD, { bottom: l > 0 }); const kind = q % 4, hh = 0.45 + (q % 5) * 0.14;
      if (kind === 0) { carton(g, x, y + 0.12, 0, 0.96, hh + 0.3, 0.88, q, '#de6715'); if (l > 2) continue; } else if (kind === 1) { for (const e of [-1, 1]) carton(g, x + e * 0.24, y + 0.12, 0, 0.45, 0.5, 0.85, q + e, null); carton(g, x - 0.1, y + 0.62, 0, 0.6, 0.36, 0.7, q + 2, '#2f7f9f'); }
      else if (kind === 2) { g.box(x, y + 0.12, 0, 0.94, hh + 0.24, 0.86, m('flat', ['#2f5f8a', '#7a8790', '#3f7a55'][q % 3], { gloss: 0.3 }), { bev: 0.02 }); g.box(x, y + 0.3, -0.435, 0.4, 0.22, 0.004, WHITE); } else { for (const e of [-1, 0, 1]) carton(g, x + e * 0.31, y + 0.12, 0, 0.3, 0.34 + ((q + e + 1) % 3) * 0.13, 0.82, q + e + 1, null); }
    }
  }
  for (const s of [-1, 1]) g.box(s * (W / 2 + 0.1), 0, 0, 0.08, 0.5, d + 0.1, HAZ);
}

// ---------- הטנדר: x — לאורך, האף ב-‎+x, הדלתות האחוריות פתוחות ----------
export function van(g) {
  const B = m('flat', '#f3efe6', { gloss: 0.5 }), O = m('flat', ORG, { gloss: 0.5 }), IN = m('flat', '#c9cfd3');
  g.box(0.2, 0.32, 0, 6.2, 0.34, 1.9, BLK, { bottom: true }); g.box(-1.0, 0.62, 0, 4.0, 0.06, 2.0, WOOD);
  for (const s of [-1, 1]) { g.box(-1.0, 0.62, s * 1.0, 4.0, 1.95, 0.05, B); g.box(-1.0, 0.68, s * 0.97, 3.96, 1.86, 0.02, IN); g.box(-1.0, 0.72, s * 1.03, 4.02, 0.22, 0.02, O); }
  g.box(-1.0, 2.52, 0, 4.02, 0.08, 2.06, B, { bottom: true, bev: 0.03 }); g.box(1.0, 0.62, 0, 0.06, 1.95, 2.0, IN); g.box(-1.0, 2.5, 0, 3.4, 0.03, 0.12, LAMP, { bottom: true });
  for (const s of [-1, 1]) { g.box(-3.02, 0.64, s * 1.5, 0.06, 1.9, 0.98, B); g.box(-3.06, 1.2, s * 1.5, 0.02, 0.5, 0.6, O); g.box(-3.02, 0.72, s * 0.96, 0.05, 0.24, 0.1, REDL); }
  g.box(2.1, 0.6, 0, 2.1, 0.75, 2.0, B, { bev: 0.05 }); g.box(1.75, 1.35, 0, 1.4, 0.95, 1.94, B, { bev: 0.16 }); g.box(1.8, 1.42, 0, 1.1, 0.6, 1.98, GLASS); g.box(2.47, 1.36, 0, 0.05, 0.72, 1.74, GLASS); g.box(2.8, 1.33, 0, 0.7, 0.08, 1.9, B, { bev: 0.04 });
  g.box(3.17, 0.62, 0, 0.04, 0.34, 1.2, BLK); g.box(3.2, 0.38, 0, 0.16, 0.24, 2.0, IRON, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(3.17, 0.86, s * 0.78, 0.05, 0.22, 0.34, LAMP); g.box(2.3, 1.45, s * 1.12, 0.1, 0.32, 0.18, BLK, { bottom: true }); g.box(2.0, 0.98, s * 1.012, 0.2, 0.04, 0.02, IRON, { bottom: true }); }
  for (const x of [-1.9, 2.15]) for (const s of [-1, 1]) wheel(g, x, 0.4, s * 0.9, 0.4, 0.28);
  for (let i = 0; i < 9; i++) carton(g, 0.6 - Math.floor(i / 3) * 0.62, 0.68 + (i % 3 === 2 ? 0.62 : 0), i % 3 === 0 ? -0.55 : i % 3 === 1 ? 0.5 : 0, 0.56, 0.6, 0.78, i, i % 2 ? '#de6715' : '#efe4cb');
}

// ---------- ציורים ----------
export const areaSign = (A) => (g, w, h) => { g.fillStyle = A.color; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, h * 0.8, w, h * 0.2); txt(g, A.name, w / 2, h * 0.41, h * 0.44, '#ffffff', { w: 900, max: w * 0.92 }); };
export const bigBoard = (G, S) => (g, w, h, t) => {
  g.fillStyle = '#0c0f13'; g.fillRect(0, 0, w, h); g.fillStyle = DEEP; g.fillRect(0, 0, w, h * 0.2); g.fillStyle = ORG; g.fillRect(0, h * 0.2, w, h * 0.02);
  if (G.on) {
    txt(g, 'קו 3 · מיון ידני', w * 0.97, h * 0.105, h * 0.12, SAND, { a: 'right' }); txt(g, `${G.ok + G.bad} / ${G.n}`, w * 0.03, h * 0.105, h * 0.13, '#ffffff', { a: 'left' });
    const q = G.items.find((i) => i.lane == null && i.z > S.scan - 0.6);
    if (q) { const col = q.hard < 2 ? q.area.color : '#e9e2d2'; g.fillStyle = col; g.fillRect(w * 0.04, h * 0.3, w * 0.92, h * 0.4); txt(g, q.text, w / 2, h * 0.505, h * 0.27, q.hard < 2 ? '#ffffff' : '#1b1d20', { w: 900, max: w * 0.86 }); } else txt(g, 'החבילה הבאה מתקרבת לסורק…', w / 2, h * 0.5, h * 0.12, '#8fa0ad');
    txt(g, G.streak > 2 ? `רצף ${G.streak}` : ' ', w * 0.97, h * 0.86, h * 0.14, '#ffd35a', { a: 'right' }); txt(g, `₪${Math.max(0, G.pay)}`, w * 0.03, h * 0.86, h * 0.16, '#7ff0a8', { a: 'left' }); if (G.flash > 0) { g.strokeStyle = G.flashOk ? '#54e08a' : '#ff4a35'; g.lineWidth = h * 0.06; g.strokeRect(0, 0, w, h); }
  } else { txt(g, 'קו 3 · מיון ידני', w / 2, h * 0.105, h * 0.13, SAND); txt(g, G.doneToday ? 'המשמרת של היום נגמרה' : 'דרוש ממיין למשמרת', w / 2, h * 0.42, h * 0.17, G.doneToday ? '#8fd0ff' : (t * 1.2) % 1 < 0.7 ? '#ffd35a' : '#a8862e', { w: 900, max: w * 0.94 }); txt(g, G.best ? `השיא שלך: ${G.best} מתוך ${G.n}` : `${G.n} חבילות · שלושה כלובים`, w / 2, h * 0.7, h * 0.13, '#cfd8de', { max: w * 0.94 }); }
};
export const laneBoard = (G, i) => (g, w, h) => { const A = G.lanes[i], on = G.on && G.sel === i; g.fillStyle = A.color; g.fillRect(0, 0, w, h); txt(g, A.name, w / 2, h * 0.36, h * 0.34, '#ffffff', { w: 900, max: w * 0.92 }); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, h * 0.66, w, h * 0.34); txt(g, on ? '▲ פתוח ▲' : `${G.count[i]} חבילות`, w / 2, h * 0.835, h * 0.2, on ? '#ffe45a' : '#ffffff'); if (on) { g.strokeStyle = '#ffe45a'; g.lineWidth = h * 0.09; g.strokeRect(0, 0, w, h); } };
/** מסך חדר הבקרה: תרשים הלולאה עם החבילות שבאמת נוסעות עליה */
export const loopScreen = (sim, areas) => (g, w, h, t, R) => {
  g.fillStyle = '#0a1218'; g.fillRect(0, 0, w, h); txt(g, 'הלולאה — עכשיו', w * 0.97, h * 0.08, h * 0.08, SAND, { a: 'right' }); txt(g, `${sim.speed.toFixed(1)} מ' לשנייה`, w * 0.03, h * 0.08, h * 0.07, '#7ff0a8', { a: 'left' });
  const k = Math.min(w / 25, h / 13), X = (x) => w / 2 + (x - LOOP.cx) * k, Z = (z) => h * 0.5 + (z - LOOP.cz) * k, o = {}; g.strokeStyle = '#33485a'; g.lineWidth = k * 0.9; g.beginPath(); for (let i = 0; i <= 60; i++) { loopAt((i / 60) * LOOP.L, o); if (i) g.lineTo(X(o.x), Z(o.z)); else g.moveTo(X(o.x), Z(o.z)); } g.stroke();
  areas.forEach((A, i) => { const x = X(sim.chuteX[i]); g.fillStyle = A.color; g.fillRect(x - k * 0.8, Z(LOOP.cz + LOOP.r + 1), k * 1.6, k * 1.5); txt(g, String(sim.sorted[i]), x, Z(LOOP.cz + LOOP.r + 1.8), k * 0.9, '#ffffff'); });
  for (const p of sim.list) if (p.mode === 'tray') { loopAt(sim.s + p.tray * sim.step, o); g.fillStyle = areas[p.area].color; g.fillRect(X(o.x) - k * 0.3, Z(o.z) - k * 0.3, k * 0.6, k * 0.6); } void R;
};
export const recordBoard = (mem) => (g, w, h, t, R) => {
  const M = R ? R.mem : mem || {}; g.fillStyle = '#1b2a22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c39a63'; g.lineWidth = h * 0.04; g.strokeRect(0, 0, w, h); txt(g, 'אלופי המיון', w / 2, h * 0.13, h * 0.13, '#ffe2a6');
  const L = [['פינחס', 23], ['עזרא', 22], ['נחום', 20], ['גדליה', 17]].map((q) => ({ n: q[0], v: q[1] })); if (M.best) L.push({ n: 'יוסף', v: M.best, me: true }); L.sort((a, b) => b.v - a.v || (a.me ? -1 : 1));
  L.slice(0, 5).forEach((q, i) => { const y = h * (0.3 + i * 0.135); if (q.me) { g.fillStyle = 'rgba(222,103,21,.5)'; g.fillRect(w * 0.05, y - h * 0.06, w * 0.9, h * 0.12); } txt(g, `${i + 1}. ${q.n}`, w * 0.92, y, h * 0.1, '#f4f1ea', { a: 'right' }); txt(g, `${q.v}/24`, w * 0.08, y, h * 0.1, '#ffd35a', { a: 'left' }); });
};
export function slip(D) { return (g, w, h) => {
  g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, w, h); g.fillStyle = DEEP; g.fillRect(0, 0, w, h * 0.17); g.fillStyle = ORG; g.fillRect(0, h * 0.17, w, h * 0.015); txt(g, 'מרכז ההפצה · תלוש משמרת', w / 2, h * 0.088, h * 0.066, SAND, { w: 900, max: w * 0.92 });
  const R = [['חבילות שמוינו נכון', `${D.ok} מתוך ${D.n}`], ['רצף ארוך ביותר', String(D.streak)], [`שכר: ${D.ok} × ₪${D.rate}`, `₪${D.ok * D.rate}`], D.bad ? [`ניכוי טעויות: ${D.bad} × ₪${D.fine}`, `−₪${D.bad * D.fine}`] : ['בונוס משמרת נקייה', `+₪${D.bonus}`]];
  R.forEach((r, i) => { const y = h * (0.29 + i * 0.115); txt(g, r[0], w * 0.94, y, h * 0.052, '#2a2a2a', { a: 'right', w: 600, max: w * 0.62 }); txt(g, r[1], w * 0.06, y, h * 0.056, i === 3 ? (D.bad ? '#b8322a' : '#1f7a45') : '#2a2a2a', { a: 'left' }); g.fillStyle = '#d9cfb8'; g.fillRect(w * 0.06, y + h * 0.05, w * 0.88, 2); });
  g.fillStyle = '#efe4cb'; g.fillRect(w * 0.05, h * 0.73, w * 0.9, h * 0.13); txt(g, 'לתשלום', w * 0.92, h * 0.795, h * 0.07, '#1b1d20', { a: 'right' }); txt(g, `₪${D.pay}`, w * 0.08, h * 0.795, h * 0.09, '#1f7a45', { a: 'left', w: 900 });
  txt(g, D.record ? 'שיא אישי חדש! פינחס כבר מודאג' : `השיא שלך: ${D.best} מתוך ${D.n}`, w / 2, h * 0.93, h * 0.05, D.record ? '#de6715' : '#6a6a6a');
}; }

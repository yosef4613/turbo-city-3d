// חנות דגים: אריחים לבנים וכחול ים, דלפק קרח ארוך ומשופע מלא דגים, אקווריום ענק זוהר, רשת עם מצופים, מאזני תלייה, ודג עץ גדול.
import { cell, goodsUV } from '../goods.js';
import { text } from '../labels.js';
import { face, barrelV, strip } from './food_parts.js';
import { fishy, herring } from './shapes_stock.js';
cell('fishbed', 256, 256, (g, w, h, r) => { // מבט מלמעלה: קרח, דגים שלמים, פילה סלמון, לימון ופטרוזיליה
  g.fillStyle = '#d3e8f2'; g.fillRect(0, 0, w, h); for (let k = 0; k < 420; k++) { g.fillStyle = ['#ffffff', '#bcd8e6', '#eaf6fb', '#a9cadb'][k % 4]; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 3); g.fillRect(-6, -4, 12, 8); g.restore(); }
  const fish = (x, y, L, a, c, b, s) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(30,60,80,.4)'; g.beginPath(); g.ellipse(4, 5, L * 0.5, L * 0.17, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-L * 0.5, 0); g.quadraticCurveTo(-L * 0.2, -L * 0.24, L * 0.32, -L * 0.05); g.lineTo(L * 0.52, -L * 0.15); g.lineTo(L * 0.46, 0); g.lineTo(L * 0.52, L * 0.15); g.lineTo(L * 0.32, L * 0.05); g.quadraticCurveTo(-L * 0.2, L * 0.24, -L * 0.5, 0); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(-L * 0.08, L * 0.055, L * 0.33, L * 0.055, 0.04, 0, 7); g.fill(); g.fillStyle = s; for (let i = 0; i < 9; i++) g.fillRect(-L * 0.22 + i * L * 0.055, -L * 0.08 + (i % 2) * 5, 3, 5); g.strokeStyle = 'rgba(20,30,40,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(-L * 0.42, 0, L * 0.14, -0.8, 0.8); g.stroke(); g.fillStyle = '#0e1418'; g.beginPath(); g.arc(-L * 0.4, -L * 0.025, 4, 0, 7); g.fill(); g.restore(); };
  for (let i = 0; i < 4; i++) fish(34 + i * 63, 50, 104, 1.25 + (i % 2) * 0.12, ['#6f8896', '#b8804a', '#7e98a8', '#a8703c'][i], i % 2 ? '#e8c48a' : '#e9f1f5', i % 2 ? '#7a4a22' : '#46606e');
  for (let i = 0; i < 5; i++) { const x = 5 + i * 50, y = 112; g.fillStyle = 'rgba(30,60,80,.35)'; g.fillRect(x + 3, y + 4, 44, 60); g.fillStyle = '#ef6a3a'; g.beginPath(); g.moveTo(x, y + 8); g.quadraticCurveTo(x + 22, y - 6, x + 44, y + 6); g.lineTo(x + 40, y + 60); g.lineTo(x + 5, y + 60); g.fill(); g.strokeStyle = '#ffc4a4'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + 5, y + 14 + k * 13); g.quadraticCurveTo(x + 22, y + 4 + k * 13, x + 40, y + 14 + k * 13); g.stroke(); } }
  for (let i = 0; i < 3; i++) fish(44 + i * 86, 212, 88, 0.12 - i * 0.1, ['#8aa2b0', '#8a7a5c', '#8aa2b0'][i], '#f4f8fa', '#4a5f6a');
  for (const [x, y] of [[8, 180], [92, 184], [172, 182], [248, 232], [86, 240], [128, 14]]) { g.fillStyle = '#3f9a3a'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * 22, y + (r() - 0.5) * 14, 6, 0, 7); g.fill(); } g.fillStyle = '#ffd92e'; g.beginPath(); g.arc(x + 6, y + 2, 9, 0, 7); g.fill(); g.fillStyle = '#fff6b8'; g.beginPath(); g.arc(x + 6, y + 2, 5, 0, 7); g.fill(); }
});
const NAVY = '#174f86', SEA = '#2f86b8';
export default {
  id: 'fish', W: 8.8, D: 9.2, H: 3.5,
  floor: ['#9fc0cc', 11, 30], wall: '#f1f6f5', wallK: 11, back: '#2a78ac', backK: 11, wains: { h: 1.1, c: '#2f7fb0', k: 11 }, ceil: '#eef5f6', trim: NAVY, frame: NAVY,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.9, z: 4.9, yaw: Math.PI * 1.32, pitch: -0.08 }],
  build(K, o) {
    const { S, COL, geo, glass } = K, W = K.W, D = K.D, H = K.H, w = W / 2;
    const bed = (x0, x1, y0, zA, y1, zB, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => { const q = goodsUV('fishbed'), U = (t) => q[0] + (q[2] - q[0]) * t, V = (t) => q[1] + (q[3] - q[1]) * t; geo.quad([x1, y0, zA], [x0, y0, zA], [x0, y1, zB], [x1, y1, zB], [0, 0.8, -0.6], '#ffffff', S.cardGlow, 1, { uv: [U(u0), V(v0), U(u1), V(v1)], e: 40 }); };
    // ---- דלפק הקרח
    const cx = -0.85, cz = D - 2.65, L = 5.0;
    K.at(cx, cz, 0, () => {
      geo.box(-L / 2, 0.1, -0.62, L / 2, 0.72, 0.5, '#f4f8f8', S.tile); geo.box(-L / 2 + 0.05, 0, -0.56, L / 2 - 0.05, 0.1, 0.45, '#1b2a36', S.plain); geo.box(-L / 2 - 0.005, 0.16, -0.632, L / 2 + 0.005, 0.32, -0.62, SEA, S.gloss, { skip: 'k' }); geo.box(-L / 2 - 0.03, 0.72, -0.68, L / 2 + 0.03, 0.82, -0.6, COL.chrome, S.chrome); geo.box(-L / 2, 0.72, 0.42, L / 2, 1.3, 0.5, COL.steel, S.metal);
      for (const s of [-1, 1]) face(geo, [s * L / 2, 0.72, -0.62], [s * L / 2, 0.72, 0.5], [s * L / 2, 1.26, 0.45], [s * L / 2, 0.82, -0.62], [s, 0, 0], COL.steel, S.metal, 0.9);
      const m = 5, bw = L / m; for (let i = 0; i < m; i++) { const f = i % 2; bed(-L / 2 + bw * i, -L / 2 + bw * (i + 1), 0.79, -0.6, 1.22, 0.42, f ? 1 : 0, f ? 0 : 1); if (i) geo.box(-L / 2 + bw * i - 0.012, 0.8, -0.6, -L / 2 + bw * i + 0.012, 0.86, -0.56, COL.chrome, S.chrome); }
      for (const [x, c] of [[-1.5, '#a58a5c'], [0.5, '#a58a5c'], [1.5, '#8f7448']]) fishy(K, x, 0.925, -0.36, 0.5, c, { flat: true }); // דג סול
      // תוויות מחיר צהובות על יתדות, ופס אור
      for (let i = 0; i < m; i++) { const x = -L / 2 + bw * (i + 0.5); geo.box(x - 0.11, 0.98, -0.44, x + 0.11, 1.12, -0.425, i % 2 ? '#ffe14a' : '#ffffff', S.plain); geo.box(x - 0.07, 1.035, -0.445, x + 0.07, 1.075, -0.44, NAVY, S.plain, { skip: 'kltrb' }); geo.box(x - 0.008, 0.82, -0.435, x + 0.008, 0.98, -0.425, COL.steel, S.metal); }
      K.label('fish_fresh', 500, 74, (g, a, b) => { g.clearRect(0, 0, a, b); text(g, 'דגים טריים מהנמל', a / 2, b / 2 + 2, a - 10, 62, NAVY, 'center', 900); }); K.sign('fish_fresh', 0, 0.36, -0.64, 2.3, 0.34, 0.2);
      K.solid(-L / 2, -0.68, L / 2, 0.5, 1.2); strip(K, 0, -0.9, 1.3, 0.75, [0.92, 0.97, 1], L * 0.8, 0); strip(K, 0, 0, 0.8, 0.7, [0.95, 0.98, 1], L * 0.9, 0);
    });
    K.at(cx + L / 2 + 0.95, cz + 0.05, 0, () => K.counter(1.6, { d: 0.85, h: 1.02, c: NAVY, k: S.gloss, top: '#e9eef0', till: -0.3, wx: -1.7, led: '#d8f0ff' }));
    // מאזני תלייה מעל הדלפק: חוגה וקערה
    for (const x of [cx + 2.05, cx - 1.95]) { const z = cz - 0.25; geo.rod([x, 2.42, z], [x, H, z], 0.016, COL.steel, S.metal, { seg: 4 }); geo.box(x - 0.19, 2.04, z - 0.07, x + 0.19, 2.42, z + 0.07, '#d2352b', S.gloss); K.card('clock', x, 2.055, z - 0.085, 0.35, 0.35); for (const s of [-1, 1]) geo.rod([x, 2.02, z], [x + s * 0.2, 1.66, z], 0.01, COL.steel, S.metal, { seg: 3 }); geo.cyl(x, 1.57, z, 0.1, 0.1, '#d5dbe0', S.chrome, { seg: 11, r2: 0.25, top: '#aab2b9' }); }
    // ---- הקיר האחורי: דג עץ ענק, השלט, מדף צנצנות והמחירון
    K.back(-0.75, () => {
      const y = 2.95, c = '#f4f1e4'; geo.ball(0.1, y, -0.12, 0.33, c, S.wood, { seg: 14, rings: 8, sx: 3.1, sy: 0.95, sz: 0.3 }); geo.ball(0.14, y + 0.07, -0.13, 0.31, SEA, S.wood, { seg: 14, rings: 6, sx: 3.0, sy: 0.88, sz: 0.3, half: true });
      face(geo, [-0.75, y, -0.12], [-1.35, y - 0.34, -0.12], [-1.2, y, -0.12], [-1.35, y + 0.36, -0.12], [0, 0, -1], SEA, S.wood); geo.ball(0.82, y + 0.05, -0.2, 0.05, '#101820', S.gloss, { seg: 6, rings: 4 }); geo.box(0.52, y - 0.2, -0.232, 0.55, y + 0.2, -0.2, NAVY, S.plain);
      const q = K.labels.ratio(o.logo), lh = 0.52; geo.box(-lh * q / 2 - 0.05, 1.98, -0.1, lh * q / 2 + 0.05, 2.08 + lh, 0, NAVY, S.gloss); K.sign(o.logo, 0, 2.03, -0.11, lh * q, lh, 0.8); strip(K, 0, -0.6, 1.8, 0.8, [0.95, 0.97, 1], 2, 0);
    });
    K.back(w - 1.35, () => K.shelf(2.3, ['cans', 'jars', 'oil', 'jars', 'cans'], { h: 2.2, n: 5, d: 0.36, c: '#e9eef0', k: S.gloss, backC: '#bcd4de', price: SEA, led: '#eaf6ff' }));
    K.back(-w + 0.95, () => K.sign(o.menu, 0, 1.2, -0.05, 1.4, 1.4 / K.labels.ratio(o.menu), 0.6)); K.back(-1.7, () => { geo.box(-1.3, 0, -0.5, 1.3, 0.9, 0, COL.steel, S.metal); geo.box(-1.32, 0.9, -0.52, 1.32, 0.94, 0, '#d5dbe0', S.metal); K.solid(-1.3, -0.5, 1.3, 0, 0.9); });
    // ---- האקווריום
    K.left(4.05, () => {
      const a = 1.6, y0 = 0.82, y1 = 2.15, d = 0.8;
      geo.box(-a, 0, -d, a, y0, 0, NAVY, S.gloss); for (const x of [-0.8, 0, 0.8]) geo.box(x - 0.36, 0.14, -d - 0.012, x + 0.36, y0 - 0.12, -d, '#2160a0', S.gloss, { skip: 'k' });
      const Y = [y0, y0 + 0.45, y0 + 0.9, y1], CC = ['#0d4f8a', '#1478b8', '#2aa3d8', '#66d0ee'];
      for (let i = 0; i < 3; i++) { K.panel(0, Y[i], -0.03, 2 * a, Y[i + 1] - Y[i], CC[i], S.glow, { e: 60 }); K.panel(0, Y[i], -0.025, 0.7, Y[i + 1] - Y[i], CC[i + 1], S.glow, { e: 70 }); for (const s of [-1, 1]) face(geo, [s * (a - 0.01), Y[i], -d], [s * (a - 0.01), Y[i], 0], [s * (a - 0.01), Y[i + 1], 0], [s * (a - 0.01), Y[i + 1], -d], [-s, 0, 0], CC[i], S.glow, 1, { e: 50 }); }
      geo.box(-a, y0, -d, a, y0 + 0.1, -0.03, '#e3cd92', S.glow, { e: 10 }); for (const [x, r, c] of [[-1.0, 0.2, '#7a8790'], [-0.7, 0.13, '#94a0a8'], [0.95, 0.24, '#8a7a68']]) geo.ball(x, y0 + 0.1, -0.35, r, c, S.plain, { seg: 7, rings: 4 });
      for (const [x, s] of [[-1.3, 1], [-0.35, 0.75], [0.5, 1.05], [1.3, 0.85]]) { K.card('palm', x, y0 + 0.06, -0.2, 0.75 * s, 1.0 * s, { tint: '#9af0a0', glow: 0.35 }); }
      const F = (x, y, z, r, c, c2, m = 1) => { geo.ball(x, y, z, r, c, S.gloss, { seg: 7, rings: 5, sx: 1.7, sy: 0.85, sz: 0.4 }); for (const s of [-1, 1]) face(geo, [x - m * r * 1.4, y, z], [x - m * r * 2.5, y - r * 0.8, z], [x - m * r * 2.2, y, z], [x - m * r * 2.5, y + r * 0.8, z], [0, 0, s], c2, S.glow, 1, { e: 30 }); geo.box(x + m * r * 1.1, y + r * 0.1, z - r * 0.36, x + m * r * 1.28, y + r * 0.32, z - r * 0.3, '#101820', S.plain); };
      F(-0.9, 1.75, -0.45, 0.15, '#ff8a2a', '#ffb04a'); F(-0.15, 1.35, -0.55, 0.19, '#f4f0e4', '#ff7a2a', -1); F(0.7, 1.8, -0.4, 0.13, '#ffd23a', '#ffe88a', -1); F(1.05, 1.28, -0.55, 0.16, '#ff6a2a', '#ffa04a'); F(0.25, 1.95, -0.6, 0.1, '#e9eef2', '#c4d4de'); F(-1.15, 1.2, -0.55, 0.12, '#ffd23a', '#ffe88a');
      for (let i = 0; i < 9; i++) geo.ball(0.42 + (i % 2) * 0.07, 1.05 + i * 0.12, -0.5, 0.018 + (i % 3) * 0.007, '#e4fbff', S.lamp, { seg: 4, rings: 3 });
      geo.box(-a - 0.04, y1, -d - 0.05, a + 0.04, y1 + 0.16, 0, NAVY, S.gloss); geo.box(-a - 0.03, y0 - 0.03, -d - 0.04, a + 0.03, y0 + 0.02, -d + 0.02, COL.chrome, S.chrome); for (const s of [-1, 1]) geo.box(s * a - 0.03, y0, -d - 0.02, s * a + 0.03, y1, -d + 0.03, NAVY, S.gloss);
      glass.box(-a, y0, -d - 0.008, a, y1, -d, '#ffffff'); K.solid(-a - 0.03, -d - 0.05, a + 0.03, 0.05, 2.3); strip(K, 0, -d - 0.7, 1.5, 0.75, [0.35, 0.75, 1], 2.4, 0);
    });
    // ---- הקיר השני: רשת עם מצופים, גלגל הצלה, חביות וארגזי קרח
    K.right(4.1, () => {
      const a = 1.75, y0 = 1.25, y1 = 2.95, st = 0.35, H2 = y1 - y0, c = '#8a6a3c';
      for (let t = -a - H2; t < a; t += st) for (const m of [1, -1]) { let p0 = Math.max(-a, t), p1 = Math.min(a, t + H2); if (p1 - p0 < 0.1) continue; geo.rod([m * p0, y0 + (p0 - t), -0.06], [m * p1, y0 + (p1 - t), -0.06], 0.013, c, S.plain, { seg: 3 }); }
      geo.rod([-a - 0.1, y1, -0.08], [a + 0.1, y1, -0.08], 0.03, '#c9a56a', S.fabric, { seg: 5 });
      [[-1.5, 2.9, '#ff6a1f'], [-0.75, 2.86, '#ffffff'], [0, 2.9, '#ff6a1f'], [0.75, 2.86, '#ffffff'], [1.5, 2.9, '#ff6a1f'], [-1.2, 1.5, '#2fa36a'], [1.15, 1.42, '#ff6a1f']].forEach(([x, y, k]) => geo.ball(x, y, -0.16, 0.125, k, S.gloss, { seg: 8, rings: 5 }));
      for (let i = 0; i < 12; i++) { const q0 = i / 12 * Math.PI * 2, q1 = (i + 1) / 12 * Math.PI * 2, R = 0.42; geo.rod([Math.cos(q0) * R, 2.12 + Math.sin(q0) * R, -0.17], [Math.cos(q1) * R, 2.12 + Math.sin(q1) * R, -0.17], 0.1, i % 3 ? '#fbfaf4' : '#e0301e', S.gloss, { seg: 6 }); }
    });
    barrelV(K, w - 0.55, 0, 5.75, 0.36, 0.95, '#8a5a30', { top: '#cfe6f0' }); barrelV(K, w - 0.6, 0, 4.95, 0.33, 0.85, '#7a4f2a', { top: '#cfe6f0' });
    for (const [z, y, x, r] of [[5.75, 0.95, w - 0.55, 0.36], [4.95, 0.85, w - 0.6, 0.33]]) for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, q = i === 5 ? 0 : r * 0.5; herring(K, x + Math.cos(a) * q, y - 0.03, z + Math.sin(a) * q, a, ['#b7c4cb', '#c9b27a', '#9fb0b8'][i % 3]); } // דגים מלוחים עומדים בחבית
    for (const [x, z, y] of [[w - 0.75, 3.55, 0], [w - 0.75, 2.75, 0], [w - 0.7, 3.2, 0.36]]) K.at(x, z, Math.PI / 2, () => K.at(0, 0, 0, () => { geo.box(-0.36, 0, -0.28, 0.36, 0.34, 0.28, y ? '#e8eef0' : SEA, S.gloss, { aoB: 0.7 }); bed(-0.32, 0.32, 0.345, -0.25, 0.37, 0.25, 0, 0.62, 0.32, 0.86); }, y)); K.solid(w - 1.08, 2.35, w - 0.1, 3.95, 0.8);
    // סירת עץ תלויה מהתקרה, עם משוטים; ולצידה מצופי זכוכית מאירים
    K.at(1.75, 5.05, 1.0, () => {
      const hl = 1.35, M = 6, sec = (t) => { const q = Math.pow(Math.max(0, 1 - t * t), 0.6), k = 0.05 * t * t; return [[-0.5 * q, 3.12 + k * 3], [-0.4 * q, 2.86 + k * 2], [0, 2.7 + k * 4], [0.4 * q, 2.86 + k * 2], [0.5 * q, 3.12 + k * 3]]; };
      for (let i = 0; i < M; i++) { const t0 = -1 + 2 * i / M, t1 = -1 + 2 * (i + 1) / M, A = sec(t0), B = sec(t1); for (let j = 0; j < 4; j++) { const top = j === 0 || j === 3; face(geo, [A[j][0], A[j][1], t0 * hl], [A[j + 1][0], A[j + 1][1], t0 * hl], [B[j + 1][0], B[j + 1][1], t1 * hl], [B[j][0], B[j][1], t1 * hl], [j < 2 ? -1 : 1, -0.7, 0], top ? '#f4f1e6' : SEA, S.gloss, top ? 0.95 : 0.8); } for (const j of [0, 4]) geo.rod([A[j][0], A[j][1], t0 * hl], [B[j][0], B[j][1], t1 * hl], 0.03, '#8a5a30', S.wood, { seg: 4 }); }
      for (const z of [-0.7, 0.7]) for (const s of [-1, 1]) geo.rod([s * 0.36, 3.1, z], [s * 0.3, H, z], 0.014, '#c9a56a', S.fabric, { seg: 3 });
      for (const s of [-1, 1]) { geo.rod([s * 0.62, 3.05, -1.15], [s * 0.62, 3.05, 0.9], 0.025, '#c98f4e', S.wood, { seg: 4 }); geo.box(s * 0.62 - 0.09, 3.03, -1.55, s * 0.62 + 0.09, 3.07, -1.1, '#e0502a', S.wood); }
    });
    for (const [x, z, y, c] of [[-1.75, 3.0, 2.72, '#4fc8f0'], [-2.9, 5.6, 2.62, '#58dcae']]) { geo.ball(x, y, z, 0.17, c, S.glow, { seg: 9, rings: 6, e: 90 }); geo.rod([x, y + 0.15, z], [x, H, z], 0.014, '#c9a56a', S.fabric, { seg: 3 }); K.light(x, z, 1.8, 0.6, [0.85, 0.97, 1], 0.2, 0.2); }
    K.light(-0.9, cz - 0.55, 1.7, 0.9, [1, 0.94, 0.82]); K.light(0.95, cz - 0.55, 1.7, 0.9, [1, 0.94, 0.82]); for (const x of [-3.0]) K.pendant(x, cz - 0.55, 2.62, { style: 'dome', color: NAVY, r: 0.27, lr: 1.7, i: 0.95, c: [1, 0.94, 0.82] }); K.pendant(2.6, cz, 2.5, { style: 'dome', color: NAVY, r: 0.27, lr: 1.6, i: 0.95, c: [1, 0.94, 0.82] });
    for (const x of [-2.4, 0, 2.4]) K.light(x, 2.2, 2.0, 0.5, [1, 0.95, 0.86]); for (const s of [-1, 1]) strip(K, s * (w - 0.4), D * 0.5, 1.4, 0.45, [1, 0.96, 0.9], 0, D * 0.6);
    K.person(-1.6, cz - 1.3, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-2.35, 3.6, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-2.45, 4.45, { yaw: -Math.PI / 2, kind: 'kid', role: 'kid', act: 'browse' }); K.person(1.0, cz - 1.25, { yaw: Math.PI, act: 'browse' });
  },
};

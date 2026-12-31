// "כוכב הים" מבפנים (r7-cruise) — הצבעים והחלקים המשותפים לכל החדרים: עץ חם, פליז, כחול עמוק ולבן.
import { m } from './kit_mat.js';

export { m };
export const C = {
  wood: m('veneer', '#9a5f34', { gloss: 0.35 }), woodD: m('veneer', '#5e3620', { gloss: 0.4 }), woodL: m('veneer', '#c08a56', { gloss: 0.3 }), teak: m('wood', '#b98a5a', { gloss: 0.1 }),
  brass: m('metal', '#e0b75a', { gloss: 0.95 }), brassD: m('metal', '#a9803a', { gloss: 0.8 }), steel: m('metal', '#cfd6da', { gloss: 0.7 }), dark: m('flat', '#1c232b'),
  navy: m('flat', '#16355f', { gloss: 0.15 }), navyF: m('fabric', '#1d4274'), navyD: m('flat', '#0d2240'), white: m('flat', '#f7f5ef', { gloss: 0.2 }), cream: m('plaster', '#f3ead8'), creamF: m('fabric', '#efe4cc'), red: m('fabric', '#8f2f2a'), sea: m('fabric', '#3d8ea3'), gold: m('fabric', '#d2a24a'),
  marble: m('marble', '#efe7d7', { gloss: 0.9 }), marbleN: m('marble', '#24456f', { gloss: 0.8 }), leather: m('leather', '#6a3a26'), leatherN: m('leather', '#203f66'),
  warm: m('flat', '#ffe3b0', { glow: 1, kind: 4 }), globe: m('flat', '#fff1d2', { glow: 0.95, kind: 4 }), shade: m('fabric', '#ffe9c2', { glow: 0.8, kind: 4 }), green: m('flat', '#4a7a43'),
};
/** סגנונות קיר: להוסיף ל-room עם ... */
export const WALLS = {
  grand: { wall: m('plaster', '#fff3dc'), dado: m('veneer', '#9a5f34', { gloss: 0.35 }), dadoH: 1.25, rail: m('veneer', '#c9a261', { gloss: 0.7 }), base: m('veneer', '#4d2c1a'), ceil: m('plaster', '#fbf6ea') },
  navy: { wall: m('fabric', '#234a7c'), dado: m('veneer', '#8a5430', { gloss: 0.35 }), dadoH: 1.0, rail: m('veneer', '#c9a261', { gloss: 0.7 }), base: m('veneer', '#43271a'), ceil: m('plaster', '#f8f2e4') },
  wood: { wall: m('veneer', '#a56a3d', { gloss: 0.3 }), base: m('veneer', '#4d2c1a'), ceil: m('plaster', '#f7efe0') },
};
export const lamp = (x, z, o) => ({ x, z, w: 0.22, d: 0.22, round: true, power: 0.85, range: 3.2, color: '#ffe6bd', ...o });

/** טבעת אופקית ממוט */
export function hoop(g, x, y, z, r, rad, mt, n = 24, a0 = 0, a1 = Math.PI * 2, seg = 5) { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1.06)) / n; g.rod([x + Math.sin(a) * r, y, z - Math.cos(a) * r], [x + Math.sin(b) * r, y, z - Math.cos(b) * r], rad, mt, seg); } }
/** דיסקית / טבעת אופקית שטוחה (פנים up) */
export function disc(g, x, y, z, r0, r1, mt, up = true, n = 40, a0 = 0, a1 = Math.PI * 2) {
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, P = (t, r) => [x + Math.sin(t) * r, y, z - Math.cos(t) * r], q = [P(a, r1), P(a, r0), P(b, r0), P(b, r1)], uv = q.map((p) => [p[0], p[2]]); if (up) g.quad(q[0], q[1], q[2], q[3], [0, 1, 0], mt, uv); else g.quad(q[3], q[2], q[1], q[0], [0, -1, 0], mt, [uv[3], uv[2], uv[1], uv[0]], 0.95); }
}
/** גליל פתוח (שפה של חלל עגול): out — הפנים החוצה מהמרכז, אחרת פנימה */
export function band(g, x, z, r, y0, y1, mt, out = false, n = 44, a0 = 0, a1 = Math.PI * 2, ao = 1) {
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, P = (t, y) => [x + Math.sin(t) * r, y, z - Math.cos(t) * r], c = (a + b) / 2, s = out ? 1 : -1, L = r * (b - a), nn = [Math.sin(c) * s, 0, -Math.cos(c) * s]; if (out) g.quad(P(b, y0), P(a, y0), P(a, y1), P(b, y1), nn, mt, [[L, y0], [0, y0], [0, y1], [L, y1]], ao); else g.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), nn, mt, [[0, y0], [L, y0], [L, y1], [0, y1]], ao); }
}
/** פאנלים מוגבהים על קיר: מסגרות פליז דקות בין u0 ל-u1, מגובה y0 ל-y1 */
export function panels(K, side, u0, u1, y0, y1, n, o = {}) {
  const w = (u1 - u0) / n; for (let i = 0; i < n; i++) { const p = K.wall(side, u0 + w * (i + 0.5), 0.01), a = w - 0.24, t = o.t || 0.022, mt = o.mt || C.brass; K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { if (o.fill) g.box(0, y0, 0, a, y1 - y0, 0.015, o.fill, { ao: 1, bottom: true }); for (const s of [-1, 1]) g.box(s * a / 2, y0, -0.01, t, y1 - y0, 0.03, mt, { ao: 1 }); for (const y of [y0, y1 - t]) g.box(0, y, -0.01, a, t, 0.03, mt, { ao: 1, bottom: true }); }); }
}
/** מנורת קיר: עלה פליז עגול, זרוע קצרה ואהיל אחד */
export const sconce = (K, p, y = 1.9) => K.put(p, 0, 0, 0, (g) => { g.rod([0, y - 0.03, 0.02], [0, y - 0.03, -0.02], 0.085, C.brass, 16); g.ball(0, y - 0.03, -0.03, 0.05, 0.05, 0.02, C.brassD, 10, 6); g.rod([0, y - 0.03, -0.03], [0, y - 0.06, -0.12], 0.014, C.brass, 6); g.rod([0, y - 0.06, -0.12], [0, y + 0.03, -0.17], 0.014, C.brass, 6); g.cyl(0, y + 0.02, -0.17, 0.05, 0.06, 0.03, C.brass, 12); g.cyl(0, y + 0.05, -0.17, 0.12, 0.08, 0.2, C.shade, 14); });
/** אשנב עגול: מסגרת פליז עם ברגים סביב חלון מרובע w (ממלאת את הפינות). p — מ-K.wall, y — תחתית החלון */
export function porthole(K, p, w, y, wall = C.cream) {
  K.put(p, 0, 0, 0, (g) => {
    const r = w / 2 - 0.03, cy = y + w / 2, n = 28, z = -0.05; g.box(0, 0, 0, 0.001, 0.001, 0.001, wall);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319, sq = (t) => { const c = Math.cos(t), s = Math.sin(t), k = (w / 2 + 0.05) / Math.max(Math.abs(c), Math.abs(s)); return [c * k, cy + s * k, z]; }, ci = (t, q = r, d = z) => [Math.cos(t) * q, cy + Math.sin(t) * q, d]; g.quad(ci(a), ci(b), sq(b), sq(a), [0, 0, -1], wall, [ci(a), ci(b), sq(b), sq(a)].map((v) => [v[0], v[1]])); g.rod(ci(a - 0.012, r, z - 0.03), ci(b + 0.012, r, z - 0.03), 0.045, C.brass, 6); g.quad(ci(a, r - 0.01), ci(b, r - 0.01), ci(b, r - 0.01, 0.1), ci(a, r - 0.01, 0.1), [-Math.cos(a), -Math.sin(a), 0], C.brassD, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); }
    for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.39; g.ball(Math.cos(a) * (r + 0.005), cy + Math.sin(a) * (r + 0.005), z - 0.075, 0.018, 0.018, 0.012, C.brassD, 6, 4); }
  });
}
/** כורסה מעוגלת */
export const armchair = (K, p, c = C.navyF, o = {}) => { const r = K.put(p, 0.84, 0.82, 0.45, (g) => { g.box(0, 0.12, 0, 0.78, 0.28, 0.74, c, { bev: 0.05 }); g.box(0, 0.38, 0.3, 0.76, 0.52, 0.17, c, { bev: 0.08 }); for (const s of [-1, 1]) { g.box(s * 0.34, 0.36, -0.03, 0.14, 0.24, 0.62, c, { bev: 0.06 }); for (const z of [-0.29, 0.29]) g.cyl(s * 0.3, 0, z, 0.018, 0.028, 0.13, C.brass, 7); } g.box(0, 0.42, 0.15, 0.42, 0.32, 0.11, o.pillow || C.creamF, { bev: 0.05 }); }); return { x: r.x, z: r.z, yaw: r.yaw, sit: true }; };
export const sofa = (K, p, o = {}) => K.sofa(p, { w: 2.1, tex: 'fabric', color: '#1d4274', ...o });
/** שולחן נמוך עגול, פליז ושיש */
export const lowTable = (K, x, z, r = 0.5, top = C.marble) => K.put([x, z, 0], r * 2, r * 2, 0.44, (g) => { g.cyl(0, 0.4, 0, r, r, 0.04, top, 24, { bottom: true }); g.cyl(0, 0.385, 0, r + 0.015, r + 0.015, 0.03, C.brass, 24, { noTop: true }); g.cyl(0, 0, 0, r * 0.55, 0.05, 0.39, C.brass, 14); g.cyl(0.14, 0.44, 0.1, 0.05, 0.06, 0.05, C.white, 10); g.box(-0.15, 0.44, -0.04, 0.21, 0.02, 0.28, m('paper', '#ffffff')); }, { a: 0.4 });
export const floorLamp = (K, x, z) => K.put([x, z, 0], 0.34, 0.34, 1.6, (g) => { g.cyl(0, 0, 0, 0.17, 0.14, 0.03, C.brass, 16); g.cyl(0, 0.03, 0, 0.014, 0.014, 1.35, C.brass, 7); g.cyl(0, 1.34, 0, 0.25, 0.17, 0.3, C.shade, 18); }, { a: 0.3 });
/** מזוודה עומדת (מקומי, תחתית y): צבע, מידה */
export function suitcase(g, x, y, z, w, h, d, mt, o = {}) { const b = o.brass || C.brass; g.box(x, y + 0.03, z, w, h, d, mt, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(x + s * w * 0.32, y + 0.03, z, 0.035, h + 0.006, d + 0.012, o.strap || C.leather, { ao: 1 }); g.box(x + s * w * 0.32, y + h * 0.7, z - d / 2 - 0.01, 0.05, 0.05, 0.012, b); g.cyl(x + s * w * 0.4, y, z, 0.022, 0.022, 0.03, C.dark, 6); } g.rod([x - 0.07, y + h + 0.03, z], [x - 0.07, y + h + 0.08, z], 0.009, b, 5); g.rod([x + 0.07, y + h + 0.03, z], [x + 0.07, y + h + 0.08, z], 0.009, b, 5); g.rod([x - 0.07, y + h + 0.08, z], [x + 0.07, y + h + 0.08, z], 0.014, o.strap || C.leather, 6); }
/** דלת מעלית: עץ, פליז וחוגה */
export function lift(K, p, label) {
  K.put(p, 0, 0, 0, (g) => {
    g.box(0, 0, 0.01, 1.7, 2.62, 0.1, C.woodD, { bev: 0.02 }); g.box(0, 0, -0.02, 1.34, 2.3, 0.1, C.brass); for (const s of [-1, 1]) { g.box(s * 0.3, 0.02, -0.06, 0.585, 2.2, 0.05, m('metal', '#caa24c', { gloss: 0.9 }), { bev: 0.01 }); g.box(s * 0.3, 0.3, -0.09, 0.42, 1.6, 0.012, C.navy); g.box(s * 0.3, 0.34, -0.097, 0.36, 1.52, 0.012, m('metal', '#d9b25a', { gloss: 0.9 })); }
    for (let i = 0; i <= 10; i++) { const a = -1.4 + i * 0.28, b = a + 0.28; if (i < 10) g.rod([Math.sin(a) * 0.36, 2.42 + Math.cos(a) * 0.13, -0.05], [Math.sin(b) * 0.36, 2.42 + Math.cos(b) * 0.13, -0.05], 0.014, C.brass, 5); } g.box(1.0, 1.02, -0.02, 0.13, 0.28, 0.05, C.brass, { bev: 0.01 }); for (const y of [1.1, 1.2]) g.cyl(1.0, y, -0.05, 0.026, 0.026, 0.02, C.warm, 9);
  });
  if (label) K.sign({ text: label, x: p.x + Math.sin(p.yaw) * 0.07, z: p.z - Math.cos(p.yaw) * 0.07, y: 2.66, w: 1.5, h: 0.24, yaw: p.yaw, bg: '#16355f', fg: '#ffe2a6' });
}
/** תמונה: ים, מפרשית, מגדלור, אי. בלי דמויות */
export function painting(K, p, w, h, y, kind = 'sail', frame = '#c9a04a') {
  K.put(p, 0, 0, 0, (g) => { g.box(0, y - 0.06, 0, w + 0.14, h + 0.12, 0.05, m('metal', frame, { gloss: 0.7 }), { bottom: true, ao: 1, bev: 0.02 }); });
  K.sign({ x: p.x + Math.sin(p.yaw) * 0.045, z: p.z - Math.cos(p.yaw) * 0.045, y, w, h, yaw: p.yaw, key: 'cruise-pic-' + kind + (w / h).toFixed(1), px: Math.round(Math.min(420, w * 220)), draw: (g, W, H) => art(g, W, H, kind) });
}
function art(g, W, H, kind) {
  const dusk = kind === 'dusk' || kind === 'lighthouse', sky = g.createLinearGradient(0, 0, 0, H * 0.6); if (dusk) { sky.addColorStop(0, '#33507f'); sky.addColorStop(0.6, '#d98a5c'); sky.addColorStop(1, '#f6cf8c'); } else { sky.addColorStop(0, '#6fa9d6'); sky.addColorStop(1, '#eaf0ea'); }
  g.fillStyle = sky; g.fillRect(0, 0, W, H); const hz = H * 0.58; if (dusk) { g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(W * 0.7, hz - H * 0.06, H * 0.07, 0, 7); g.fill(); } else for (const [x, y, s] of [[0.2, 0.2, 1], [0.62, 0.14, 1.4], [0.85, 0.28, 0.8]]) { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(W * x + (i - 2) * H * 0.07 * s, H * y + Math.abs(i - 2) * H * 0.012, H * 0.075 * s, H * 0.04 * s, 0, 0, 7); g.fill(); } }
  const sea = g.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, dusk ? '#8a7a80' : '#4f9ab4'); sea.addColorStop(1, dusk ? '#1f3556' : '#154a72'); g.fillStyle = sea; g.fillRect(0, hz, W, H - hz); g.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) { const y = hz + ((i * 37) % 97) / 97 * (H - hz), x = ((i * 61) % 101) / 101 * W, l = W * 0.05 * (0.5 + (y - hz) / (H - hz)); g.lineWidth = 1 + 2 * (y - hz) / H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
  if (kind === 'lighthouse') { g.fillStyle = '#3c3a40'; g.beginPath(); g.moveTo(W * 0.06, H * 0.78); g.quadraticCurveTo(W * 0.25, H * 0.5, W * 0.46, H * 0.78); g.fill(); const x = W * 0.25; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#c23a2c' : '#f4efe4'; const a = 0.055 - i * 0.006, y = H * (0.6 - i * 0.09); g.fillRect(x - W * a / 2, y - H * 0.09, W * a, H * 0.092); } g.fillStyle = '#ffe9a8'; g.fillRect(x - W * 0.013, H * 0.12, W * 0.026, H * 0.05); g.fillStyle = '#2a2d33'; g.fillRect(x - W * 0.02, H * 0.095, W * 0.04, H * 0.03); }
  else if (kind === 'isle') { g.fillStyle = '#5a8a55'; g.beginPath(); g.moveTo(W * 0.1, hz + 2); g.quadraticCurveTo(W * 0.35, H * 0.3, W * 0.6, hz + 2); g.fill(); g.fillStyle = '#e9d6a4'; g.fillRect(W * 0.08, hz, W * 0.56, H * 0.03); }
  else if (kind === 'chart') { g.fillStyle = '#efe0bd'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(60,80,110,.35)'; g.lineWidth = 1; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(W * i / 9, 0); g.lineTo(W * i / 9, H); g.moveTo(0, H * i / 9); g.lineTo(W, H * i / 9); g.stroke(); } g.fillStyle = '#c9b27c'; for (const q of [[0, 0, 0.3, 0.4, 0.2, 0.9, 0, 1], [1, 0, 0.72, 0.3, 0.84, 0.7, 1, 0.9]]) { g.beginPath(); g.moveTo(W * q[0], H * q[1]); g.quadraticCurveTo(W * q[2], H * q[3], W * q[4], H * q[5]); g.lineTo(W * q[6], H * q[7]); g.fill(); } g.strokeStyle = '#a83a2c'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(W * 0.24, H * 0.8); g.bezierCurveTo(W * 0.5, H * 0.9, W * 0.4, H * 0.2, W * 0.78, H * 0.36); g.stroke(); g.setLineDash([]); rose(g, W * 0.55, H * 0.68, H * 0.16, '#2a4a72', '#b98a3a'); return; }
  else { const x = W * 0.46, b = H * 0.68, s = H * 0.5; g.fillStyle = '#6b3b22'; g.beginPath(); g.moveTo(x - s * 0.5, b); g.quadraticCurveTo(x, b + s * 0.26, x + s * 0.55, b - s * 0.02); g.closePath(); g.fill(); g.strokeStyle = '#4a2a18'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, b); g.lineTo(x, b - s); g.stroke(); g.fillStyle = '#fbf3e0'; g.beginPath(); g.moveTo(x + 3, b - s * 0.98); g.quadraticCurveTo(x + s * 0.46, b - s * 0.5, x + s * 0.44, b - s * 0.08); g.lineTo(x + 3, b - s * 0.08); g.fill(); g.fillStyle = '#e9dcc0'; g.beginPath(); g.moveTo(x - 4, b - s * 0.9); g.quadraticCurveTo(x - s * 0.36, b - s * 0.4, x - s * 0.42, b - s * 0.08); g.lineTo(x - 4, b - s * 0.08); g.fill(); }
}
/** שושנת רוחות: 8 קרניים שוות (ארבע ארוכות נראו כמו צלב) */
export function rose(g, x, y, r, a, b) { for (let i = 0; i < 16; i++) { const k = i % 2 === 1 ? 0.42 : 1, t = (i * Math.PI) / 8, w = 0.16 * r; if (i % 2) continue; const s = Math.sin(t), c = -Math.cos(t), L = r * k; for (const q of [1, -1]) { g.fillStyle = q > 0 ? a : b; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * L, y + c * L); g.lineTo(x + (s * 0.28 + -c * q * 0.13) * r, y + (c * 0.28 + s * q * 0.13) * r); g.closePath(); g.fill(); } void w; } g.fillStyle = b; g.beginPath(); g.arc(x, y, r * 0.09, 0, 7); g.fill(); }

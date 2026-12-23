// השוק המקורה בעיר העתיקה: רחוב קשתות ראשי (44×7, קמרון אבן עם פתחי אור), סמטת האומנים, סמטת המאפים וחצר הבאר.
// 14 דוכנים, מוכרים שקוראים בקול, קנייה (המוצר עובר ליד של יוסף), טעימה, התמקחות, מאזניים, דלי מהבאר, סביבון ופעמון.
// משימה 21 (הסערה): הסוככים מקופלים, וארגזים ושקי חול בשער.
import { m } from './kit_mat.js';
import { FONT } from './kit_signs.js';

const PI = Math.PI, H2 = PI / 2;
// ---------- חומרים ----------
const STONE = m('stone', '#e6d3ab'), STONE2 = m('stone', '#d2b98d'), STONE3 = m('stone', '#efe1c0'), DARKS = m('stone', '#a88c62'), FLOOR = m('stone', '#c3ae88', { scale: 0.8 });
const WOOD = m('wood', '#a8743f'), WOOD2 = m('wood', '#7a4f2a'), PLANK = m('veneer', '#c3955a'), IRON = m('metal', '#33302c'), BRASS = m('metal', '#d9a843', { gloss: 0.8 }), COPPER = m('metal', '#a8502a', { gloss: 0.9 }), STEEL = m('metal', '#cfd6da', { gloss: 0.8 });
const SACK = m('fabric', '#c9a873'), ICE = m('flat', '#dff3fb', { gloss: 0.9, glow: 0.18 }), PAPER = m('paper', '#ffffff'), WHITE = m('flat', '#f6f2e8');
const f = (c, o) => m('flat', c, o), cloth = (c) => m('fabric', c);
const RED = '#cf3b2c', ORANGE = '#ef8a1e', YELLOW = '#f2c527', GREEN = '#5d9b34', PURPLE = '#6e2f7a', DGREEN = '#2f6b33', BROWN = '#8a5a30';

// ---------- עזרי ציור ----------
/** מרובע שפונה לכיוון n (במרחב המקומי) */
function face(G, a, b, c, d, n, mat, ao = 1, tint = 1) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  const s = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2];
  const l = Math.hypot(...n) || 1, nn = [n[0] / l, n[1] / l, n[2] / l], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  if (s >= 0) G.quad(a, b, c, d, nn, mat, uv, ao, tint); else G.quad(d, c, b, a, nn, mat, uv, ao, tint);
}
const two = (G, a, b, c, d, n, mat) => { face(G, a, b, c, d, n, mat); face(G, a, b, c, d, [-n[0], -n[1], -n[2]], mat, 0.75); };
const ball = (g, x, y, z, r, c, ry = r) => g.ball(x, y, z, r, ry, r, typeof c === 'string' ? f(c, { gloss: 0.25 }) : c, 5, 3);
/** ערמת פירות: פירמידה של כדורים */
function mound(g, x, y, z, nx, nz, r, color, top = 3) {
  for (let l = 0; l < top; l++) {
    const a = nx - l, b = nz - l; if (a < 1 || b < 1) break;
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) ball(g, x + (i - (a - 1) / 2) * r * 1.9, y + r + l * r * 1.5, z + (j - (b - 1) / 2) * r * 1.9, r, color);
  }
}
/** ארגז משופע עם סחורה: הקצה הקדמי נמוך */
function crate(g, x, w, color, r, o = {}) {
  const z0 = -0.42, z1 = 0.34, y0 = 0.9, y1 = 1.18, x0 = x - w / 2, x1 = x + w / 2, Y = (z) => y0 + ((z - z0) / (z1 - z0)) * (y1 - y0);
  face(g, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, -0.3], WOOD2);
  face(g, [x0, 0.86, z0], [x1, 0.86, z0], [x1, y0 + 0.08, z0], [x0, y0 + 0.08, z0], [0, 0, -1], PLANK);
  for (const s of [x0, x1]) two(g, [s, 0.86, z0], [s, 0.86, z1], [s, y1 + 0.08, z1], [s, y0 + 0.08, z0], [1, 0, 0], PLANK);
  const nx = Math.max(2, Math.floor(w / (r * 2.05))), nz = Math.max(2, Math.floor((z1 - z0) / (r * 2.05)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const px = x0 + (w * (i + 0.5)) / nx, pz = z0 + ((z1 - z0) * (j + 0.5)) / nz; o.long ? g.rod([px, Y(pz) + r * 0.6, pz - r * 1.2], [px + r * 0.4, Y(pz) + r * 1.3, pz + r * 1.2], r * 0.55, f(color), 6) : ball(g, px, Y(pz) + r * 0.85, pz, r, color); }
  if (!o.long) for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) if ((i + j) % 3 === 0) ball(g, x0 + (w * (i + 1)) / nx, Y(z0 + ((z1 - z0) * (j + 1)) / nz) + r * 2, z0 + ((z1 - z0) * (j + 1)) / nz, r, color);
}
function sackOf(g, x, y, z, r, h, fill, grain = 0.05) {
  g.cyl(x, y, z, r * 0.85, r, h * 0.62, SACK, 10, { noTop: true }); g.cyl(x, y + h * 0.62, z, r, r * 0.9, h * 0.14, SACK, 10, { noTop: true });
  g.cyl(x, y + h * 0.76, z, r * 1.02, r * 1.02, 0.035, m('fabric', '#b08c58'), 10, { noTop: true });
  g.cyl(x, y + h * 0.72, z, r * 0.9, r * 0.35, h * 0.2, f(fill), 10);
  if (grain) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * 0.72 * Math.sqrt((i + 0.5) / 9); ball(g, x + Math.cos(a) * d, y + h * 0.82 + (r - d) * 0.3, z + Math.sin(a) * d, grain, fill); }
}
const basket = (g, x, y, z, r, h) => { g.cyl(x, y, z, r * 0.75, r, h, m('slats', '#b98a4e'), 10, { noTop: true }); g.cyl(x, y + h - 0.03, z, r * 1.06, r * 1.06, 0.04, WOOD2, 10, { noTop: true }); g.cyl(x, y + 0.02, z, r * 0.7, r * 0.7, 0.02, WOOD2, 10); };
const barrel = (g, x, y, z, r, h, top) => { g.cyl(x, y, z, r * 0.85, r, h / 2, WOOD, 12, { noTop: true }); g.cyl(x, y + h / 2, z, r, r * 0.85, h / 2, WOOD, 12, { noTop: true }); for (const q of [0.12, 0.45, 0.88]) g.cyl(x, y + h * q, z, r * (q === 0.45 ? 1.03 : 0.95), r * (q === 0.45 ? 1.03 : 0.95), 0.035, IRON, 12, { noTop: true }); g.cyl(x, y + h - 0.03, z, r * 0.8, r * 0.8, 0.01, f(top || '#5b3a22'), 12); };
function lantern(g, x, y, z, top, color, s = 1) {
  g.rod([x, y + 0.34 * s, z], [x, top, z], 0.008, IRON, 4);
  g.cyl(x, y + 0.27 * s, z, 0.14 * s, 0.03 * s, 0.09 * s, BRASS, 8); g.cyl(x, y, z, 0.075 * s, 0.11 * s, 0.27 * s, f(color, { glow: 1 }), 8); g.cyl(x, y - 0.04 * s, z, 0.03 * s, 0.08 * s, 0.04 * s, BRASS, 8, { bottom: true });
}
/** חבל עם שום, פלפלים ועשבים */
function string(g, x, y, z, kind) {
  g.rod([x, y, z], [x, y - 0.75, z], 0.007, m('flat', '#8a7048'), 4);
  for (let i = 0; i < 7; i++) {
    const yy = y - 0.15 - i * 0.09, dx = (i % 2 ? 1 : -1) * 0.045;
    if (kind === 0) ball(g, x + dx, yy, z, 0.052, '#efe9dc'); else if (kind === 1) g.rod([x, yy, z], [x + dx * 2.2, yy - 0.12, z], 0.022, f(RED, { gloss: 0.4 }), 5); else ball(g, x + dx, yy, z, 0.06, i % 3 ? '#5f8a3a' : '#7da048', 0.09);
  }
}

// ---------- שלטים מצוירים ביד ----------
const hand = (text, sub, bg, fg, icon) => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, (h * i) / 6 + Math.sin(i * 7) * 3); g.bezierCurveTo(w * 0.3, (h * i) / 6 - 5, w * 0.6, (h * i) / 6 + 6, w, (h * i) / 6); g.stroke(); }
  g.strokeStyle = fg; g.lineWidth = h * 0.045; g.lineJoin = 'round'; g.strokeRect(h * 0.08, h * 0.09, w - h * 0.16, h - h * 0.18);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ix = icon ? w * 0.13 : 0, cx = w / 2 - ix / 2;
  const line = (t, y, fs) => { g.font = `900 ${fs}px ${FONT}`; const tw = g.measureText(t).width, max = w * 0.82 - ix; if (tw > max) g.font = `900 ${(fs * max) / tw}px ${FONT}`; g.lineWidth = fs * 0.12; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(t, cx + 2, y + 2); g.fillStyle = fg; g.fillText(t, cx, y); };
  line(text, h * (sub ? 0.39 : 0.53), h * (sub ? 0.46 : 0.6)); if (sub) line(sub, h * 0.74, h * 0.24);
  if (icon) icon(g, w - h * 0.55, h / 2, h * 0.3);
};
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
const tri = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.8, y + r * 0.8); g.lineTo(x - r * 0.8, y + r * 0.8); g.fill(); };
const ICON = {
  veg: (g, x, y, r) => { dot(g, x, y + r * 0.15, r * 0.8, '#e0402c'); dot(g, x, y - r * 0.6, r * 0.28, '#4f8a2c'); },
  fruit: (g, x, y, r) => { dot(g, x - r * 0.4, y + r * 0.2, r * 0.55, '#f08c1e'); dot(g, x + r * 0.4, y + r * 0.2, r * 0.55, '#f2c527'); dot(g, x, y - r * 0.45, r * 0.55, '#c8372d'); },
  spice: (g, x, y, r) => { tri(g, x - r * 0.6, y + r * 0.1, r * 0.7, '#e7a51d'); tri(g, x + r * 0.6, y + r * 0.1, r * 0.7, '#c0392b'); tri(g, x, y - r * 0.2, r * 0.9, '#d8641e'); },
  olive: (g, x, y, r) => { dot(g, x - r * 0.35, y, r * 0.5, '#6f8a2a'); dot(g, x + r * 0.4, y + r * 0.2, r * 0.5, '#2b2533'); },
  fish: (g, x, y, r) => { g.fillStyle = '#cfe8f2'; g.beginPath(); g.ellipse(x - r * 0.2, y, r * 0.85, r * 0.45, 0, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(x + r * 0.5, y); g.lineTo(x + r * 1.1, y - r * 0.5); g.lineTo(x + r * 1.1, y + r * 0.5); g.fill(); dot(g, x - r * 0.6, y - r * 0.1, r * 0.09, '#123'); },
  cheese: (g, x, y, r) => { g.fillStyle = '#f4c53a'; g.beginPath(); g.moveTo(x - r, y + r * 0.5); g.lineTo(x + r, y + r * 0.5); g.lineTo(x + r, y - r * 0.6); g.fill(); dot(g, x + r * 0.45, y + r * 0.1, r * 0.17, '#b8860b'); },
  nuts: (g, x, y, r) => { for (let i = 0; i < 5; i++) dot(g, x + ((i % 3) - 1) * r * 0.55, y + Math.floor(i / 3) * r * 0.55 - r * 0.2, r * 0.3, i % 2 ? '#b97a3c' : '#e0b470'); },
  flower: (g, x, y, r) => { for (let i = 0; i < 6; i++) dot(g, x + Math.cos(i * 1.047) * r * 0.55, y + Math.sin(i * 1.047) * r * 0.55, r * 0.38, '#f27ba0'); dot(g, x, y, r * 0.32, '#ffd84c'); },
  pot: (g, x, y, r) => { g.fillStyle = '#e08a4e'; g.beginPath(); g.ellipse(x, y + r * 0.15, r * 0.75, r * 0.6, 0, 0, 6.3); g.fill(); g.fillRect(x - r * 0.4, y - r * 0.75, r * 0.8, r * 0.3); },
  spoon: (g, x, y, r) => { g.fillStyle = '#e8c48a'; g.beginPath(); g.ellipse(x, y - r * 0.45, r * 0.4, r * 0.55, 0, 0, 6.3); g.fill(); g.fillRect(x - r * 0.12, y, r * 0.24, r * 0.9); },
  lamp: (g, x, y, r) => { dot(g, x, y, r * 0.65, '#ffd84c'); g.strokeStyle = '#ffd84c'; g.lineWidth = r * 0.1; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(x + Math.cos(i * 0.785) * r * 0.85, y + Math.sin(i * 0.785) * r * 0.85); g.lineTo(x + Math.cos(i * 0.785) * r * 1.15, y + Math.sin(i * 0.785) * r * 1.15); g.stroke(); } },
  book: (g, x, y, r) => { g.fillStyle = '#f3e7cf'; g.fillRect(x - r, y - r * 0.6, r * 0.95, r * 1.2); g.fillRect(x + r * 0.05, y - r * 0.6, r * 0.95, r * 1.2); g.fillStyle = '#7a5a2a'; for (let i = 0; i < 4; i++) { g.fillRect(x - r * 0.85, y - r * 0.35 + i * r * 0.25, r * 0.65, r * 0.07); g.fillRect(x + r * 0.2, y - r * 0.35 + i * r * 0.25, r * 0.65, r * 0.07); } },
  watch: (g, x, y, r) => { dot(g, x, y, r * 0.9, '#d9a843'); dot(g, x, y, r * 0.7, '#fbfaf5'); g.strokeStyle = '#222'; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(x, y - r * 0.5); g.lineTo(x, y); g.lineTo(x + r * 0.35, y + r * 0.1); g.stroke(); },
  bread: (g, x, y, r) => { g.fillStyle = '#d8923c'; g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 6.3); g.fill(); g.strokeStyle = '#8a4f1c'; g.lineWidth = r * 0.14; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * r * 0.45 - r * 0.2, y - r * 0.3); g.lineTo(x + i * r * 0.45 + r * 0.2, y + r * 0.3); g.stroke(); } },
};

// ---------- הדוכנים ----------
// pos: [x, z, yaw] מרכז הדלפק; w, d; awn — צבעי הסוכך
const L = -2.25, Rr = 2.25;
export const STALLS = {
  veg: { room: 'main', pos: [L, -5.4, H2], sign: ['ירקות אברהם', 'מהשדה לפה', '#2f6b33', '#fff3c4', ICON.veg], awn: ['#3f8a3a', '#f4ecd2'], skirt: '#3f7a3a' },
  fruit: { room: 'main', pos: [L, -9.7, H2], sign: ['פירות העונה', 'טרי, מתוק, ועגול', '#b8551c', '#fff6d8', ICON.fruit], awn: ['#e8801f', '#f7edd4'], skirt: '#a84a1c' },
  olives: { room: 'main', pos: [L, -20.6, H2], sign: ['זיתים וחמוצים', 'אצל ברוך', '#4a5a22', '#f4f0b8', ICON.olive], awn: ['#6f7f2a', '#e9e2b8'], skirt: '#57491f' },
  nuts: { room: 'main', pos: [L, -27.2, H2], sign: ['פיצוחים', 'קלוי במקום', '#6e3f1c', '#ffdf9e', ICON.nuts], awn: ['#8a4a24', '#e8cf9a'], skirt: '#6a3a1c' },
  spice: { room: 'main', pos: [Rr, -5.4, -H2], sign: ['תבליני השוק', 'מאז ומעולם', '#7a1f1c', '#ffd45a', ICON.spice], awn: ['#b8332a', '#f2c527'], skirt: '#7a2a1c' },
  fish: { room: 'main', pos: [Rr, -11.4, -H2], sign: ['דגים טריים', 'לכבוד שבת', '#1c4f7a', '#e8f6ff', ICON.fish], awn: ['#2f6fa0', '#eef6fa'], skirt: '#24587e' },
  flowers: { room: 'main', pos: [Rr, -20.2, -H2], sign: ['פרחי נחמן', 'לשבת ולשמחות', '#2f6a5a', '#ffd9e4', ICON.flower], awn: ['#c8507a', '#f8e6ee'], skirt: '#2f5a4a' },
  cheese: { room: 'main', pos: [Rr, -36.4, -H2], sign: ['גבינות', 'מהמחלבה בהרים', '#e8b62c', '#4a2a08', ICON.cheese], awn: ['#e8b62c', '#fbf4dc'], skirt: '#b8891c' },
  copper: { room: 'crafts', pos: [-7.6, -15.1, PI], sign: ['נחושת ופליז', 'מבריק כמו חדש', '#3a2418', '#f2a86a', ICON.pot], awn: ['#8a3a1c', '#d8804a'], skirt: '#4a2a1c' },
  lamps: { room: 'crafts', pos: [-11.8, -12.9, 0], sign: ['מנורות זכוכית', 'אור בכל צבע', '#1f2f5a', '#ffe27a', ICON.lamp], awn: ['#3a3f8a', '#8a6fc0'], skirt: '#2a2f5a' },
  wood: { room: 'crafts', pos: [-16, -15.1, PI], sign: ['כלי עץ זית', 'עבודת יד', '#5a3a18', '#f5dfae', ICON.spoon], awn: ['#7a5a30', '#e0c898'], skirt: '#5a3f20' },
  books: { room: 'crafts', pos: [-20.3, -12.9, 0], sign: ['ספרי קודש', 'ישנים וחדשים', '#16244a', '#f0d27a', ICON.book], awn: ['#1f3f6b', '#cfd8ea'], skirt: '#16284a' },
  watch: { room: 'crafts', pos: [-24.4, -15.1, PI], sign: ['תיקון שעונים', 'ר׳ זלמן — בלי לחץ', '#2a2a2e', '#f4e6b8', ICON.watch], awn: ['#44464e', '#d8d4c4'], skirt: '#33353c' },
  bakery: { room: 'bake', pos: [10, -30.9, PI], sign: ['מאפיית שמחה', 'חם מהתנור', '#8a3a12', '#ffedc0', ICON.bread], awn: ['#b8651c', '#fbe6c0'], skirt: '#7a3f14' },
};
const stallAt = (id, lx, lz) => { const [x, z, a] = STALLS[id].pos, c = Math.cos(a), s = Math.sin(a); return [x + lx * c - lz * s, z + lx * s + lz * c, a]; };
const small = (id) => STALLS[id].room !== 'main';
const SW = (id) => (small(id) ? 2.5 : 3);

// הסחורה של כל דוכן (מקומי: x לרוחב, ‎-z אל הלקוח, משטח הדלפק ב-0.86)
const GOODS = {
  veg(g) {
    crate(g, -0.98, 0.9, RED, 0.085); crate(g, 0, 0.9, DGREEN, 0.11); crate(g, 0.98, 0.9, ORANGE, 0.05, { long: true });
    for (let i = 0; i < 3; i++) ball(g, -1.2 + i * 0.3, 0.14, -0.72, 0.14, i % 2 ? '#8fbf5a' : '#6da03c');
    sackOf(g, 1.2, 0, -0.72, 0.22, 0.6, '#b98a52', 0.07);
    for (let i = 0; i < 4; i++) g.rod([-0.35 + i * 0.2, 1.75, 0.3], [-0.35 + i * 0.2, 1.45, 0.3], 0.045, f(PURPLE, { gloss: 0.5 }), 6);
  },
  fruit(g) {
    crate(g, -0.98, 0.9, ORANGE, 0.09); crate(g, 0, 0.9, YELLOW, 0.085); crate(g, 0.98, 0.9, RED, 0.08);
    basket(g, -1.1, 0, -0.74, 0.25, 0.3); mound(g, -1.1, 0.24, -0.74, 3, 3, 0.075, '#8fbf3a', 2);
    for (let i = 0; i < 3; i++) g.ball(0.6 + i * 0.33, 0.15, -0.72, 0.16, 0.15, 0.2, f('#2f7a34', { gloss: 0.4 }), 8, 5);
    for (let i = 0; i < 5; i++) ball(g, -0.3 + i * 0.05, 1.95 - i * 0.07, 0.3 + (i % 2) * 0.05, 0.06, '#d8c83a');
  },
  spice(g) {
    const cs = ['#e7a51d', '#c0392b', '#d8641e', '#7a8a2a', '#8a4a20', '#e8d9a8', '#9c2f46', '#c9a227'];
    for (let i = 0; i < 8; i++) { const x = -1.2 + (i % 4) * 0.8 + (i > 3 ? 0.12 : 0), z = i > 3 ? 0.18 : -0.2, y = i > 3 ? 1.04 : 0.86; if (i > 3) g.box(x, 0.86, z, 0.5, 0.18, 0.4, WOOD2); g.cyl(x, y, z, 0.2, 0.25, 0.1, m('slats', '#b98a4e'), 12, { noTop: true }); g.cyl(x, y + 0.07, z, 0.235, 0.008, i % 2 ? 0.46 : 0.38, f(cs[i]), 12); }
    for (const [x, c] of [[-1.15, '#8a5a2a'], [0, '#5f8a3a'], [1.15, '#b8452a']]) sackOf(g, x, 0, -0.74, 0.24, 0.55, c, 0);
    for (let i = 0; i < 6; i++) { const x = -1.1 + i * 0.44; g.rod([x, 2.35, 0.3], [x, 1.95, 0.3], 0.008, IRON, 4); g.cyl(x, 1.62, 0.3, 0.09, 0.02, 0.34, f(i % 2 ? '#7a8a3a' : '#a8883a'), 7); }
  },
  olives(g) {
    for (const [x, c] of [[-1.0, '#7c9a2e'], [-0.33, '#2b2030'], [0.34, '#9aa83a'], [1.01, '#5a3050']]) { barrel(g, x, 0.86, -0.04, 0.29, 0.34, '#8a8a4a'); for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.21 * Math.sqrt((i + 0.5) / 12); g.ball(x + Math.cos(a) * d, 1.2 + (0.22 - d) * 0.25, -0.04 + Math.sin(a) * d, 0.052, 0.04, 0.058, f(c, { gloss: 0.6 }), 5, 3); } }
    barrel(g, -1.05, 0, -0.76, 0.27, 0.66, '#6f7f2a'); barrel(g, 1.05, 0, -0.76, 0.27, 0.66, '#3a2a30');
    for (let i = 0; i < 6; i++) { const x = -0.9 + i * 0.36; g.cyl(x, 1.55, 0.36, 0.1, 0.1, 0.24, f(['#9aa83a', '#c8452a', '#d8b42a'][i % 3], { gloss: 0.8, glow: 0.12 }), 8); g.cyl(x, 1.79, 0.36, 0.075, 0.075, 0.04, BRASS, 8); }
    g.box(0, 1.52, 0.36, 2.4, 0.03, 0.26, WOOD2, { bottom: true });
  },
  nuts(g) {
    const cs = ['#d9a860', '#8a5228', '#e8d2a0', '#a8682c', '#6a8a3a', '#c98a48'];
    for (let i = 0; i < 4; i++) sackOf(g, -1.08 + i * 0.72, 0.86, -0.08, 0.28, 0.42, cs[i], 0.055);
    for (let i = 0; i < 3; i++) sackOf(g, -0.9 + i * 0.9, 0, -0.78, 0.3, 0.62, cs[i + 3], 0.06);
    g.box(0.9, 0.86, 0.26, 0.5, 0.5, 0.3, COPPER, { bev: 0.08 }); g.cyl(0.9, 1.36, 0.26, 0.05, 0.05, 0.3, IRON, 8); g.plane(0.9, 0.95, 0.108, 0.3, 0.22, f('#ff8a2a', { glow: 1, kind: 3 }));
  },
  fish(g) {
    g.box(0, 0.86, -0.04, 2.9, 0.1, 0.82, STEEL, { bev: 0.02 });
    for (let i = 0; i < 46; i++) g.box(-1.32 + (i % 12) * 0.24 + (i % 3) * 0.02, 0.95, -0.36 + Math.floor(i / 12) * 0.21, 0.15, 0.06 + (i % 4) * 0.012, 0.14, ICE, { bev: 0.04 });
    for (let i = 0; i < 10; i++) { const x = -1.16 + (i % 5) * 0.58, z = i < 5 ? -0.24 : 0.14, c = f(i % 3 === 0 ? '#e58a70' : i % 3 === 1 ? '#8fa8bc' : '#b9c4cc', { gloss: 0.9 }); g.ball(x, 1.075, z, 0.21, 0.055, 0.085, c, 10, 5); face(g, [x + 0.19, 1.075, z], [x + 0.29, 1.085, z - 0.09], [x + 0.27, 1.085, z], [x + 0.29, 1.085, z + 0.09], [0, 1, 0], c); ball(g, x - 0.14, 1.12, z - 0.035, 0.018, '#14181c'); }
    for (let i = 0; i < 4; i++) ball(g, -0.9 + i * 0.6, 1.02, -0.39, 0.05, YELLOW);
    barrel(g, 1.1, 0, -0.76, 0.26, 0.55, '#3a6a8a');
  },
  cheese(g) {
    for (const [x, z, n, r] of [[-1.05, -0.05, 4, 0.27], [-0.45, 0.14, 3, 0.22], [1.08, 0.08, 3, 0.25]]) for (let i = 0; i < n; i++) { g.cyl(x + (i % 2) * 0.03, 0.86 + i * 0.14, z, r - i * 0.02, r - i * 0.02, 0.13, f(i % 2 ? '#f0c040' : '#f6d878', { gloss: 0.3 }), 14); g.cyl(x + (i % 2) * 0.03, 0.9 + i * 0.14, z, r - i * 0.02 + 0.004, r - i * 0.02 + 0.004, 0.03, f('#c8452a'), 14, { noTop: true }); }
    for (let i = 0; i < 4; i++) { const x = -0.2 + i * 0.3; face(g, [x - 0.1, 0.875, -0.34], [x + 0.11, 0.875, -0.34], [x + 0.02, 0.875, -0.06], [x - 0.03, 0.875, -0.06], [0, 1, 0], f('#f4d04a')); g.box(x, 0.875, -0.24, 0.13, 0.13, 0.17, f('#f2c43a'), { bev: 0.05 }); }
    for (let i = 0; i < 6; i++) g.ball(0.25 + (i % 3) * 0.24, 0.93 + Math.floor(i / 3) * 0.11, 0.2, 0.11, 0.07, 0.11, WHITE, 8, 5);
    for (let i = 0; i < 4; i++) { const x = -0.75 + i * 0.5; g.rod([x, 2.3, 0.32], [x, 1.95, 0.32], 0.008, IRON, 4); g.ball(x, 1.8, 0.32, 0.1, 0.18, 0.1, f('#e8b84a', { gloss: 0.3 }), 8, 6); }
  },
  flowers(g) {
    const cs = ['#f04a7a', '#ffd23a', '#ffffff', '#e8422c', '#8a5ae0', '#ff8ab0', '#ff9a2a'];
    const bunch = (x, y, z, r, c, h) => { g.cyl(x, y, z, r * 0.65, r * 0.85, h, m('metal', '#9fb4bc', { gloss: 0.6 }), 10, { noTop: true }); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = r * 1.35 * Math.sqrt((i + 0.4) / 11), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y + h + 0.24 - d * 0.55 + (i % 3) * 0.03; g.rod([x, y + h - 0.05, z], [px, py, pz], 0.008, f('#3f7a2c'), 4); g.ball(px, py, pz, 0.062, 0.042, 0.062, f(c, { gloss: 0.2 }), 5, 3); if (i % 2) ball(g, px, py + 0.04, pz, 0.018, '#ffd84c'); } };
    for (let i = 0; i < 4; i++) bunch(-1.1 + i * 0.73, 0.86, -0.12, 0.17, cs[i], 0.24);
    for (let i = 0; i < 3; i++) bunch(-0.75 + i * 0.73, 1.2, 0.26, 0.15, cs[i + 4], 0.22);
    g.box(0, 0.86, 0.26, 2.2, 0.34, 0.3, WOOD2);
    bunch(-1.05, 0, -0.76, 0.2, '#ffd23a', 0.42); bunch(1.05, 0, -0.76, 0.2, '#f04a7a', 0.42); bunch(0, 0, -0.78, 0.16, '#ffffff', 0.3);
  },
  copper(g) {
    const pot = (x, y, z, r, h) => { g.cyl(x, y, z, r * 0.7, r, h * 0.55, COPPER, 12, { noTop: true }); g.cyl(x, y + h * 0.55, z, r, r * 0.55, h * 0.45, COPPER, 12); g.cyl(x, y + h, z, r * 0.55, r * 0.5, 0.03, BRASS, 12); g.cyl(x, y + h * 0.53, z, r * 1.03, r * 1.03, 0.025, BRASS, 12, { noTop: true }); g.cyl(x, y + h * 0.2, z, r * 0.85, r * 0.87, 0.018, m('metal', '#6e2f18', { gloss: 0.6 }), 12, { noTop: true }); ball(g, x, y + h + 0.06, z, 0.03, BRASS); g.rod([x + r * 0.8, y + h * 0.45, z], [x + r * 1.55, y + h * 1.0, z], 0.022, COPPER, 6); g.rod([x - r * 0.6, y + h * 0.9, z], [x - r * 1.3, y + h * 0.7, z], 0.015, BRASS, 5); g.rod([x - r * 1.3, y + h * 0.7, z], [x - r * 0.9, y + h * 0.3, z], 0.015, BRASS, 5); };
    pot(-0.85, 0.86, -0.05, 0.19, 0.36); pot(-0.3, 0.86, 0.12, 0.14, 0.26);
    for (let i = 0; i < 4; i++) g.cyl(0.35, 0.86 + i * 0.05, -0.02, 0.24 - i * 0.02, 0.28 - i * 0.02, 0.035, i % 2 ? BRASS : COPPER, 14);
    g.cyl(0.95, 0.86, 0.05, 0.14, 0.05, 0.04, BRASS, 10); g.cyl(0.95, 0.9, 0.05, 0.025, 0.025, 0.45, BRASS, 8); for (let i = -1; i <= 1; i++) g.cyl(0.95 + i * 0.16, 1.35, 0.05, 0.03, 0.05, 0.06, BRASS, 8);
    for (let i = 0; i < 5; i++) { const x = -1 + i * 0.5; g.rod([x, 2.3, 0.3], [x, 2.02, 0.3], 0.008, IRON, 4); g.cyl(x, 1.72, 0.3, 0.14 - (i % 2) * 0.03, 0.17 - (i % 2) * 0.03, 0.12, i % 2 ? BRASS : COPPER, 12, { bottom: true }); g.rod([x, 1.84, 0.3], [x, 2.02, 0.3], 0.015, IRON, 5); }
    pot(0.9, 0, -0.68, 0.2, 0.5);
  },
  lamps(g) {
    const cs = ['#ff5a4a', '#4ab0ff', '#4adc8a', '#ffc23a', '#c46aff', '#ff8ac0', '#3ae0d8'];
    for (let i = 0; i < 12; i++) { const x = -1.08 + (i % 6) * 0.43, z = i < 6 ? -0.3 : 0.14, y = (i < 6 ? 1.78 : 1.5) + (i % 3) * 0.13; g.rod([x, y + 0.25, z], [x, 2.45, z], 0.005, BRASS, 4); g.cyl(x, y + 0.19, z, 0.07, 0.025, 0.06, BRASS, 8); g.ball(x, y + 0.08, z, 0.11, 0.13, 0.11, f(cs[i % 7], { glow: 0.9 }), 8, 6); g.cyl(x, y - 0.09, z, 0.005, 0.045, 0.05, BRASS, 6); }
    for (let i = 0; i < 5; i++) { const x = -0.96 + i * 0.48; g.cyl(x, 0.86, -0.05, 0.1, 0.07, 0.03, BRASS, 10); g.ball(x, 1.0, -0.05, 0.11, 0.12, 0.11, f(cs[(i + 3) % 7], { glow: 0.65, gloss: 0.9 }), 8, 6); g.cyl(x, 1.11, -0.05, 0.05, 0.015, 0.1, BRASS, 8); }
  },
  wood(g) {
    const W1 = m('wood', '#d9a866'), W3 = m('wood', '#8a5a2c');
    for (let i = 0; i < 3; i++) { g.cyl(-0.9 + i * 0.05, 0.86 + i * 0.07, -0.08, 0.14 + i * 0.03, 0.24 + i * 0.02, 0.07, i % 2 ? W3 : W1, 12, { noTop: i < 2 }); }
    basket(g, -0.3, 0.86, 0.05, 0.15, 0.18); for (let i = 0; i < 8; i++) { const a = i * 0.8; g.rod([-0.3, 0.9, 0.05], [-0.3 + Math.cos(a) * 0.15, 1.3, 0.05 + Math.sin(a) * 0.1], 0.014, W1, 5); ball(g, -0.3 + Math.cos(a) * 0.16, 1.33, 0.05 + Math.sin(a) * 0.11, 0.035, W1, 0.055); }
    g.box(0.28, 0.86, -0.06, 0.42, 0.05, 0.3, W3, { bev: 0.015 }); g.box(0.28, 0.91, -0.06, 0.3, 0.04, 0.2, W1, { bev: 0.01 });
    for (let i = 0; i < 4; i++) g.cyl(0.66 + i * 0.14, 0.86, -0.2 + (i % 2) * 0.1, 0.045, 0.03, 0.16 + i * 0.03, W1, 8);
    for (let i = 0; i < 5; i++) { const x = -1 + i * 0.5; g.box(x, 1.55 + (i % 2) * 0.08, 0.38, 0.3, 0.42, 0.035, i % 2 ? W1 : W3, { bev: 0.015, bottom: true }); g.box(x, 1.97 + (i % 2) * 0.08, 0.38, 0.07, 0.14, 0.035, i % 2 ? W1 : W3); }
    g.box(1.0, 0, -0.66, 0.4, 0.42, 0.4, W3, { bev: 0.03 });
  },
  books(g) {
    const cs = ['#5a1f1c', '#16284a', '#24492f', '#6e4a1c', '#2a2024'];
    for (let s = 0; s < 3; s++) { const y = 1.2 + s * 0.36; g.box(0, y - 0.03, 0.3, 2.3, 0.03, 0.26, WOOD2, { bottom: true }); let x = -1.1, i = s * 3; while (x < 1.04) { const w = 0.055 + ((i * 7) % 5) * 0.012, h = 0.24 + ((i * 3) % 4) * 0.02; g.box(x + w / 2, y, 0.3, w - 0.008, h, 0.2, f(cs[(i * 3 + s) % 5])); g.box(x + w / 2, y + h * 0.62, 0.196, w - 0.014, 0.025, 0.004, f('#d9b04a', { gloss: 0.6 })); x += w; i++; } }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) g.box(-0.95 + k * 0.5, 0.86 + i * 0.055, -0.12, 0.3, 0.052, 0.22, f(cs[(i + k * 2) % 5]), { bev: 0.008 });
    g.cyl(0.95, 0.86, -0.05, 0.1, 0.08, 0.04, BRASS, 10); g.cyl(0.95, 0.9, -0.05, 0.018, 0.018, 0.3, BRASS, 8); g.cyl(0.95, 1.2, -0.05, 0.025, 0.025, 0.09, WHITE, 8); ball(g, 0.95, 1.32, -0.05, 0.022, f('#ffb02a', { glow: 1 }), 0.04);
  },
  watch(g) {
    g.box(-0.55, 0.86, -0.08, 1.0, 0.06, 0.5, m('fabric', '#2f4a3a'));
    for (let i = 0; i < 10; i++) { const x = -0.95 + (i % 5) * 0.2, z = i < 5 ? -0.22 : 0.05; g.cyl(x, 0.92, z, 0.055, 0.055, 0.025, i % 3 ? BRASS : STEEL, 10); g.cyl(x, 0.945, z, 0.042, 0.042, 0.004, WHITE, 10); g.box(x, 0.95, z + 0.015, 0.006, 0.002, 0.03, IRON); }
    for (let i = 0; i < 6; i++) { const x = -1 + i * 0.4, y = 1.5 + (i % 2) * 0.3; g.box(x, y, 0.4, 0.26, 0.26, 0.06, i % 2 ? WOOD2 : BRASS, { bev: 0.04, bottom: true }); g.box(x, y + 0.04, 0.365, 0.18, 0.18, 0.008, WHITE); g.rod([x, y + 0.13, 0.355], [x + Math.cos(i * 2) * 0.07, y + 0.13 + Math.sin(i * 2) * 0.07, 0.355], 0.006, IRON, 4); g.rod([x, y + 0.13, 0.355], [x, y + 0.19, 0.355], 0.008, IRON, 4); }
    g.rod([0.2, 0.86, 0.1], [0.2, 1.25, 0.1], 0.016, IRON, 6); g.rod([0.2, 1.25, 0.1], [0.3, 1.36, -0.1], 0.012, IRON, 5); g.cyl(0.32, 1.3, -0.14, 0.09, 0.05, 0.08, f('#2f6a4a'), 10);
    for (let i = 0; i < 3; i++) g.cyl(0.95 + i * 0.001, 0.86, -0.2 + i * 0.17, 0.06, 0.06, 0.04 + i * 0.02, STEEL, 8);
  },
  bakery(g) {
    const bread = f('#d98f34', { gloss: 0.25 }), crust = f('#a8601c', { gloss: 0.2 });
    const challah = (x, y, z) => { for (let i = 0; i < 5; i++) g.ball(x - 0.16 + i * 0.08, y + 0.06 + (i === 2 ? 0.015 : 0), z + (i % 2 ? 0.025 : -0.025), 0.065, 0.055 + (i === 2 ? 0.02 : 0), 0.085, i % 2 ? bread : crust, 6, 3); };
    for (let i = 0; i < 4; i++) challah(-0.9 + i * 0.42, 0.86, -0.22);
    for (let i = 0; i < 3; i++) challah(-0.7 + i * 0.42, 0.95, 0.02);
    for (let i = 0; i < 16; i++) g.ball(0.7 + (i % 4) * 0.13, 0.9 + Math.floor(i / 8) * 0.06, -0.28 + (Math.floor(i / 4) % 2) * 0.14, 0.06, 0.04, 0.055, i % 2 ? crust : bread, 5, 3);
    basket(g, -1.0, 0, -0.66, 0.2, 0.55); for (let i = 0; i < 5; i++) g.rod([-1.0 + Math.cos(i) * 0.08, 0.2, -0.66], [-1.0 + Math.cos(i) * 0.16, 1.0, -0.66 + Math.sin(i) * 0.12], 0.04, bread, 6);
    for (let s = 0; s < 2; s++) { g.box(0, 1.5 + s * 0.34, 0.36, 2.2, 0.03, 0.26, WOOD2, { bottom: true }); for (let i = 0; i < 7; i++) g.ball(-0.96 + i * 0.32, 1.61 + s * 0.34, 0.36, 0.13, 0.085, 0.1, (i + s) % 3 ? bread : crust, 6, 3); }
  },
};

// המוצרים שאפשר לקחת ביד (חפץ נייד): [מקום מקומי בדוכן, ציור]
const PROD = {
  veg: { at: [0.4, -0.5, 0.9], price: 18, name: 'סלסלת ירקות', draw(g) { basket(g, 0, 0, 0, 0.16, 0.14); ball(g, -0.06, 0.17, 0, 0.07, RED); ball(g, 0.06, 0.17, 0.03, 0.065, GREEN); g.rod([-0.02, 0.16, -0.05], [0.12, 0.28, -0.06], 0.025, f(ORANGE), 6); } },
  fruit: { at: [-0.5, -0.5, 0.9], price: 15, name: 'שקית תפוזים', draw(g) { g.cyl(0, 0, 0, 0.1, 0.14, 0.2, PAPER, 8, { noTop: true }); for (let i = 0; i < 4; i++) ball(g, Math.cos(i * 1.6) * 0.07, 0.22, Math.sin(i * 1.6) * 0.07, 0.07, ORANGE); } },
  spice: { at: [0.4, -0.45, 0.86], price: 12, name: 'שקיק קינמון', draw(g) { g.cyl(0, 0, 0, 0.09, 0.11, 0.15, SACK, 9, { noTop: true }); g.cyl(0, 0.13, 0, 0.095, 0.004, 0.12, f('#a8501c'), 9); g.cyl(0, 0.08, 0, 0.115, 0.115, 0.025, f('#7a1f1c'), 9, { noTop: true }); for (let i = 0; i < 3; i++) g.rod([-0.04 + i * 0.04, 0.16, 0.04], [-0.02 + i * 0.05, 0.3, 0.06], 0.014, f('#7a3f18'), 5); } },
  olives: { at: [-0.66, -0.36, 0.86], price: 14, name: 'צנצנת זיתים', draw(g) { g.cyl(0, 0, 0, 0.1, 0.1, 0.22, f('#9aa83a', { gloss: 0.8, glow: 0.1 }), 10); g.cyl(0, 0.22, 0, 0.075, 0.075, 0.04, BRASS, 10); g.box(0, 0.06, -0.098, 0.1, 0.09, 0.008, PAPER); } },
  nuts: { at: [0.36, -0.42, 0.86], price: 20, name: 'שקית פיצוחים', draw(g) { g.cyl(0, 0, 0, 0.02, 0.12, 0.26, PAPER, 8, { noTop: true }); for (let i = 0; i < 8; i++) ball(g, Math.cos(i * 2.4) * 0.07, 0.27 + (i % 2) * 0.02, Math.sin(i * 2.4) * 0.07, 0.035, i % 2 ? '#d9a860' : '#8a5228'); } },
  fish: { at: [0.3, -0.46, 0.93], price: 35, name: 'דג עטוף', draw(g) { g.box(0, 0, 0, 0.36, 0.09, 0.18, PAPER, { bev: 0.04 }); g.box(0, 0.092, 0, 0.02, 0.004, 0.185, f('#2f6fa0')); face(g, [0.17, 0.05, 0], [0.28, 0.06, -0.08], [0.26, 0.06, 0], [0.28, 0.06, 0.08], [0, 1, 0], f('#8fa8bc', { gloss: 0.8 })); } },
  cheese: { at: [0.55, -0.38, 0.86], price: 24, name: 'גלגל גבינה', draw(g) { g.cyl(0, 0, 0, 0.15, 0.15, 0.11, f('#f4d04a', { gloss: 0.3 }), 14); g.cyl(0, 0.035, 0, 0.154, 0.154, 0.035, f('#c8452a'), 14, { noTop: true }); } },
  flowers: { at: [0.36, -0.46, 0.86], price: 30, name: 'זר לשבת', draw(g) { g.cyl(0, 0, 0, 0.02, 0.09, 0.24, PAPER, 8, { noTop: true }); const cs = ['#f04a7a', '#ffd23a', '#ffffff']; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.11 * Math.sqrt((i + 0.5) / 9); ball(g, Math.cos(a) * d, 0.33 - d * 0.4, Math.sin(a) * d, 0.045, cs[i % 3]); } } },
  copper: { at: [0.0, -0.3, 0.86], price: 90, name: 'קומקום נחושת', draw(g) { g.cyl(0, 0, 0, 0.09, 0.13, 0.13, COPPER, 12, { noTop: true }); g.cyl(0, 0.13, 0, 0.13, 0.07, 0.09, COPPER, 12); ball(g, 0, 0.25, 0, 0.028, BRASS); g.rod([0.1, 0.09, 0], [0.21, 0.22, 0], 0.018, COPPER, 6); g.rod([-0.09, 0.2, 0], [-0.18, 0.12, 0], 0.012, BRASS, 5); g.rod([-0.18, 0.12, 0], [-0.11, 0.04, 0], 0.012, BRASS, 5); } },
  wood: { at: [-0.56, -0.3, 0.86], price: 16, name: 'כף מעץ זית', draw(g) { g.ball(0, 0.04, -0.1, 0.075, 0.025, 0.1, m('wood', '#d9a866'), 8, 5); g.rod([0, 0.04, -0.02], [0, 0.04, 0.22], 0.018, m('wood', '#d9a866'), 6); } },
  lamps: { at: [0.72, -0.34, 0.86], price: 65, name: 'מנורת זכוכית', draw(g) { g.cyl(0, 0, 0, 0.09, 0.06, 0.03, BRASS, 10); g.ball(0, 0.15, 0, 0.11, 0.13, 0.11, f('#4ab0ff', { glow: 0.9 }), 10, 7); g.cyl(0, 0.27, 0, 0.055, 0.015, 0.09, BRASS, 8); } },
  books: { at: [-0.2, -0.26, 0.86], price: 40, name: 'סידור בכריכה חדשה', draw(g) { g.box(0, 0, 0, 0.19, 0.07, 0.25, f('#16284a', { gloss: 0.3 }), { bev: 0.01 }); g.box(0, 0.071, 0, 0.11, 0.003, 0.15, f('#d9b04a', { gloss: 0.7 })); g.box(0, 0.074, 0, 0.09, 0.003, 0.13, f('#16284a')); } },
  bread: { stall: 'bakery', at: [0.3, -0.34, 0.9], price: 12, name: 'חלה חמה', draw(g) { for (let i = 0; i < 5; i++) g.ball(-0.16 + i * 0.08, 0.06, i % 2 ? 0.025 : -0.025, 0.065, 0.055 + (i === 2 ? 0.02 : 0), 0.085, f(i % 2 ? '#e39a3c' : '#a8601c', { gloss: 0.25 }), 7, 4); } },
  cake: { stall: 'bakery', at: [-0.28, -0.42, 0.86], price: 45, name: 'עוגת שמרים', draw(g) { g.box(0, 0, 0, 0.42, 0.02, 0.2, STEEL); g.ball(0, 0.04, 0, 0.19, 0.1, 0.09, f('#c8842c', { gloss: 0.3 }), 10, 6); for (let i = 0; i < 4; i++) g.box(-0.1 + i * 0.07, 0.128, 0, 0.025, 0.014, 0.12, f('#5a2f14')); } },
};
const HOME = {};

// ---------- קמרון ----------
function vault(G, hw, spring, rise, z0, z1, ribs, sky) {
  const N = 10, P = (i, r = 0) => { const t = (i / N) * PI; return [-Math.cos(t) * (hw - r), spring + Math.sin(t) * (rise - r)]; }, dir = Math.sign(z1 - z0), len = Math.abs(z1 - z0);
  const cut = [0, len]; for (const s of sky) cut.push(s - 0.45, s + 0.45); for (let s = 2; s < len; s += 2) if (!sky.some((k) => Math.abs(k - s) < 0.6)) cut.push(s);
  cut.sort((a, b) => a - b);
  for (let k = 0; k + 1 < cut.length; k++) {
    const a = cut[k], b = cut[k + 1]; if (b - a < 0.02) continue;
    const open = sky.some((s) => Math.abs((a + b) / 2 - s) < 0.4), za = z0 + dir * a, zb = z0 + dir * b;
    for (let i = 0; i < N; i++) {
      const [x0, y0] = P(i), [x1, y1] = P(i + 1), n = [-(x0 + x1) / 2 / hw, -((y0 + y1) / 2 - spring) / rise - 0.001, 0], hole = open && (i === 4 || i === 5);
      face(G, [x0, y0, za], [x1, y1, za], [x1, y1, zb], [x0, y0, zb], n, hole ? f('#fff3d2', { glow: 1 }) : (i + k) % 3 ? STONE : STONE2, i < 2 || i > 7 ? 0.82 : 0.93);
      if (open && (i === 3 || i === 6)) face(G, [x0 * 0.985, y0 - 0.03, za], [x1 * 0.985, y1 - 0.03, za], [x1 * 0.985, y1 - 0.03, zb], [x0 * 0.985, y0 - 0.03, zb], n, STONE3, 1, 1.15);
    }
  }
  // קשתות האבן לרוחב: אבן בהירה וכהה לסירוגין
  for (const r of ribs) {
    const za = z0 + dir * (r - 0.3), zb = z0 + dir * (r + 0.3);
    for (let i = 0; i < N; i++) {
      const [x0, y0] = P(i, 0.01), [x1, y1] = P(i + 1, 0.01), [u0, v0] = P(i, 0.36), [u1, v1] = P(i + 1, 0.36), mt = i % 2 ? DARKS : STONE3;
      face(G, [u0, v0, za], [u1, v1, za], [u1, v1, zb], [u0, v0, zb], [-(u0 + u1), -((v0 + v1) / 2 - spring) - 0.01, 0], mt, 0.95);
      for (const [z, s] of [[za, -dir], [zb, dir]]) face(G, [x0, y0, z], [x1, y1, z], [u1, v1, z], [u0, v0, z], [0, 0, s], mt);
    }
  }
}
/** מסגרת קשת סביב פתח (מקומי: הקיר ב-z=0, הפנים אל ‎-z) */
function archFrame(G, w, spring, top) {
  const r = w / 2, z = -0.16, N = 11, P = (i, q) => { const t = (i / N) * PI; return [-Math.cos(t) * (r + q), spring + Math.sin(t) * (top - spring + q)]; };
  for (let i = 0; i < N; i++) {
    const [x0, y0] = P(i, -0.02), [x1, y1] = P(i + 1, -0.02), [u0, v0] = P(i, 0.42), [u1, v1] = P(i + 1, 0.42), mt = i === 5 ? STONE3 : i % 2 ? DARKS : STONE3, zz = i === 5 ? z - 0.05 : z;
    face(G, [x0, y0, zz], [x1, y1, zz], [u1, v1, zz], [u0, v0, zz], [0, 0, -1], mt);
    face(G, [x0, y0, zz], [x1, y1, zz], [x1, y1, 0.08], [x0, y0, 0.08], [-(x0 + x1), -((y0 + y1) / 2 - spring), 0], mt, 0.8);
    face(G, [u0, v0, zz], [u1, v1, zz], [u1, v1, -0.08], [u0, v0, -0.08], [u0 + u1, (v0 + v1) / 2 - spring, 0], mt, 0.9);
    // המילוי שבין הקשת לפינות הפתח
    const [a, b] = P(i, 0), [c, d] = P(i + 1, 0);
    face(G, [a, b, -0.09], [c, d, -0.09], [c, top + 0.02, -0.09], [a, top + 0.02, -0.09], [0, 0, -1], STONE2, 0.95);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) G.box(s * (r + 0.2), (i * spring) / 4, -0.09, 0.42 + (i % 2) * 0.07, spring / 4 - 0.02, 0.18, i % 2 ? DARKS : STONE3, { ao: 0.95 });
}
const stripe = (G, x0, z0, x1, z1) => G.flat(x0, z0, x1, z1, 0.007, m('stone', '#f7e3ae', { glow: 0.14, scale: 0.8 }), true);
const windowArch = (G, y, w, color) => { G.box(0, y, -0.02, w + 0.2, 1.1, 0.06, STONE3, { ao: 1 }); G.box(0, y + 0.08, -0.06, w, 0.9, 0.03, f('#3a2c22'), { ao: 1 }); for (const s of [-1, 1]) { G.box(s * (w / 2 + 0.2), y + 0.08, -0.07, 0.34, 0.9, 0.05, m('slats', color), { ao: 1 }); } G.cyl(0, y + 1.08, -0.02, w / 2 + 0.1, 0.02, 0.28, STONE3, 10); G.box(0, y - 0.1, -0.12, w + 0.4, 0.1, 0.24, DARKS, { bottom: true }); G.box(-0.14, y, -0.16, 0.22, 0.18, 0.16, f('#b85a32')); ball(G, -0.14, y + 0.26, -0.16, 0.13, '#4f8a3a'); ball(G, -0.04, y + 0.3, -0.18, 0.06, RED); };

// ---------- בניית דוכן ----------
function stall(K, id) {
  const s = STALLS[id], w = SW(id), d = small(id) ? 0.8 : 0.9;
  K.put(s.pos, w, d, 1.1, (g) => {
    g.box(0, 0, 0.02, w, 0.82, d - 0.12, WOOD2, { ao: 0.9 });
    g.box(0, 0.8, 0, w + 0.1, 0.06, d + 0.04, WOOD, { bev: 0.015, bottom: true });
    const n = Math.round(w / 0.3); for (let i = 0; i < n; i++) { const x0 = -w / 2 + (w * i) / n, x1 = x0 + w / n, z = -d / 2 + 0.03 - (i % 2) * 0.025; face(g, [x0, 0.14 + (i % 2) * 0.06, z], [x1, 0.14 + (i % 2) * 0.06, z], [x1, 0.8, -d / 2 + 0.03], [x0, 0.8, -d / 2 + 0.03], [0, 0, -1], cloth(s.skirt), 0.95, i % 2 ? 1 : 0.86); }
    for (const x of [-w / 2 - 0.02, w / 2 + 0.02]) g.box(x, 0, 0.5, 0.07, 2.72, 0.07, WOOD2);
    GOODS[id](g);
  }, { a: 0.55 });
  const p = stallAt(id, 0, d < 0.9 ? -0.72 : -0.78);
  K.sign({ x: p[0], z: p[1], y: 2.36, w: Math.min(w * 0.82, 2.2), h: 0.5, yaw: p[2], px: 384, key: 'st-' + id, draw: hand(s.sign[0], s.sign[1], s.sign[2], s.sign[3], s.sign[4]) });
}
// הסוכך — פרוש, או מקופל בסערה
function awning(g, id, shut) {
  const s = STALLS[id], w = SW(id) + 0.2, n = Math.round(w / 0.32); g.at(s.pos[0], s.pos[1], s.pos[2]);
  g.rod([-w / 2, 2.82, 0.5], [w / 2, 2.82, 0.5], 0.025, WOOD2, 5);
  if (shut) { for (let i = 0; i < n; i++) g.rod([-w / 2 + (w * i) / n, 2.74, 0.45], [-w / 2 + (w * (i + 1)) / n, 2.74, 0.45], 0.09, cloth(s.awn[i % 2]), 8); for (const x of [-w / 3, w / 3]) g.rod([x, 2.62, 0.4], [x, 2.86, 0.5], 0.012, IRON, 4); }
  else for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + (w * i) / n, x1 = x0 + w / n, c = cloth(s.awn[i % 2]);
    two(g, [x0, 2.82, 0.5], [x1, 2.82, 0.5], [x1, 2.5, -0.15], [x0, 2.5, -0.15], [0, 1, -0.3], c);
    two(g, [x0, 2.5, -0.15], [x1, 2.5, -0.15], [x1, 2.14, -0.76], [x0, 2.14, -0.76], [0, 1, -0.7], c);
    two(g, [x0, 2.14, -0.76], [x1, 2.14, -0.76], [(x0 + x1) / 2 + 0.03, 1.98, -0.77], [(x0 + x1) / 2 - 0.03, 1.98, -0.77], [0, 0, -1], c);
  }
  g.at(0, 0, 0);
}

// ---------- קנייה ----------
function home(R, mesh) { const h = HOME[mesh.name.slice(11)]; if (h) { mesh.position.set(h.x, h.y, h.z); mesh.rotation.y = -h.yaw; } }
function take(R, id) {
  const old = R.carry(null); if (old) home(R, old);
  const s = R.st, y = s.y - R.plan.storeys[s.si].y;
  R.slide(id, { x: s.x + Math.sin(s.yaw) * 0.42, y: y + 0.95, z: s.z - Math.cos(s.yaw) * 0.42 }, 0.7, () => R.carry(id));
  R.sfx('ding', { volume: 0.4 });
}
function buy(R, id, seller, line, price = PROD[id].price) {
  if (R.carrying() && R.carrying().name === 'rooms-prop-' + id) return 'זה כבר אצלך ביד. אחד בכל פעם!';
  if (!R.pay(price, id)) return undefined;
  take(R, id); R.say(seller, line); return undefined;
}
const buyAct = (id, seller, stall, line, lx = 0) => { const [x, z] = stallAt(stall, lx, -1.15); return { id: 'buy_' + id, room: STALLS[stall].room, at: [x, z], r: 1.25, text: `לקנות ${PROD[id].name} — ₪${PROD[id].price}`, run: (R) => buy(R, id, seller, line) }; };
function haggle(R, id, seller, full, opts) {
  R.say(seller, `${PROD[id].name}? בשבילך — ${full} שקלים. מציאה!`);
  R.menu('להתמקח', opts.map((o) => ({ label: o.label, run: () => { R.say(seller, o.reply); R.after(0.6, () => R.menu('מה אומרים?', [{ label: `לקנות ב-₪${o.price}`, run: () => buy(R, id, seller, 'תתחדש! ואל תספר לאף אחד כמה שילמת.', o.price) }, { label: 'לוותר', run: () => { R.say(seller, 'לך לשלום. הוא יחכה לך. אני גם.'); } }])); } })));
}

// ---------- אנשים ----------
const seller = (id, stall, name, line, o = {}) => { const [x, z, yaw] = stallAt(stall, o.lx || 0, small(stall) ? 0.62 : 0.76); return { id, extra: o.extra, role: o.role || 'seller', v: o.v || 0, room: STALLS[stall].room, at: [x, z, yaw], name, lines: [line], do: o.do }; };
export const CALLS = {
  s_veg: ['עגבניות! אדומות כמו אחרי נאום!', 'מלפפון פריך! שומעים אותו עד הרחבה!', 'חסה! נקייה! בדקתי אותה פעמיים!'],
  s_fruit: ['תפוזים מתוקים! מי שלא מתוק — מחזירים!', 'אבטיח! דופקים, שומעים, לוקחים!', 'רימונים! תרי"ג בכל אחד, לא ספרתי!'],
  s_spice: ['כמון! כורכום! אפצ׳י!', 'תבלין שהופך כל מרק לשבת!', 'קינמון! ריח כזה לא קונים — טוב, קונים.'],
  s_olives: ['זית ירוק, זית שחור, זית שמתלבט!', 'תטעם! הזית הראשון עלינו!', 'חמוצים כל כך שהפנים מסתדרות!'],
  s_fish: ['דג טרי! לפני שעה עוד שאל מה השעה!', 'קרפיון לכבוד שבת!', 'על קרח! קר להם, לא להתקרב בלי סוודר!'],
  s_flowers: ['פרחים לשבת! חוסכים הרבה הסברים בבית!', 'ציפורנים! ורדים! מה שתרצה, ריח חינם!', 'זר לשמחות! וגם סתם ככה!'],
  s_cheese: ['גבינה צפתית! ישר מהמחלבה!', 'גבינה צהובה עם חורים — החורים מתנה!', 'לבורקס, לבלינצ׳ס, לשבועות!'],
  s_nuts: ['גרעינים חמים! שקדים! אגוזים!', 'פיצוחים! מי שמתחיל לא מפסיק!', 'קלוי עכשיו! נשרפה לי רק אצבע אחת!'],
  s_bake: ['חלות חמות! מי שמריח — חייב!', 'רוגלך! נגמר לפני מוצאי שבת!', 'זהירות, חם! גם המחיר היה חם, ירדתי!'],
  s_copper: ['נחושת! מבריקה יותר מהנעליים שלך!', 'קומקום שעובר בירושה!'],
  s_lamps: ['אור בכל צבע! בעדינות, בעדינות!', 'מנורה אחת, והסלון כמו ארמון!'],
  s_wood: ['עץ זית אמיתי! כל כף שונה!', 'קרש חיתוך שלא ייגמר בחיים!'],
};
const PEOPLE = [
  seller('s_veg', 'veg', 'אברהם הירקן', 'העגבנייה הטובה מתחבאת מתחת. תשאל אותי, לא אותה.', { v: 0 }),
  seller('s_fruit', 'fruit', 'שמעון הפירותן', 'לפני שקונים אבטיח דופקים עליו. אם עונה — לא קונים.', { v: 1 }),
  seller('s_spice', 'spice', 'ר׳ נסים מהתבלינים', 'שמונים סוגים. את השלטים שלי העיר כבר מכירה.', { role: 'elder', v: 0 }),
  seller('s_olives', 'olives', 'ברוך', 'אבא שלי כבש זיתים, וסבא שלי כבש זיתים. אני רק ממשיך לכבוש.', { v: 2 }),
  seller('s_fish', 'fish', 'יענקל הדגים', 'ביום חמישי התור מגיע עד הבאר.', { role: 'cook', v: 1 }),
  seller('s_flowers', 'flowers', 'נחמן', 'אבא שחוזר בשישי עם פרחים — מקבל מנה ראשונה כפולה.', { v: 3 }),
  seller('s_cheese', 'cheese', 'חיים מהמחלבה', 'העזים שלי שולחות דרישת שלום.', { v: 4 }),
  seller('s_nuts', 'nuts', 'מאיר הקלאי', 'אני קולה מחמש בבוקר. כל השוק מתעורר מהריח.', { role: 'worker', v: 1 }),
  seller('s_bake', 'bakery', 'שמחה האופה', 'עוגה לאירוע? תזמין יום קודם. לאירוע של היום — תבכה קודם.', { role: 'cook', v: 0 }),
  seller('s_copper', 'copper', 'עובדיה הצורף', 'את הקומקום הזה הלמתי שבוע. השכנים זוכרים.', { role: 'elder', v: 1, lx: 0.5 }),
  seller('s_lamps', 'lamps', 'אליהו', 'כל זכוכית נופחה ביד. בפה, ליתר דיוק.', { v: 1 }),
  seller('s_wood', 'wood', 'יוסי הנגר', 'עץ זית לא ממהר. גם אני לא.', { role: 'worker', v: 2 }),
  seller('s_books', 'books', 'ר׳ ליב', 'כל ספר ישן כאן הגיע עם סיפור. חלקם גם עם פתק בפנים.', { role: 'elder', v: 2 }),
  seller('s_watch', 'watch', 'ר׳ זלמן השען', 'שעון עומד צודק פעמיים ביום. אני מתקן את השאר.', { role: 'elder', v: 3, lx: -0.45 }),
  { id: 'porter', role: 'worker', v: 0, room: 'main', name: 'משה הסבל', lines: ['פינוי! אין לי בלמים, יש לי רק "סליחה"!'], roam: [[0.2, -3.6], [-0.3, -18], [0.3, -33], [0, -42], [-0.2, -25], [0.2, -9]], wait: [1, 3], speed: 0.9 },
  { id: 'b1', role: 'visitor', v: 0, room: 'main', roam: [[-1.2, -5.6], [1.2, -11.2], [-1.2, -20.4], [1.2, -20]], wait: [4, 9], lines: ['באתי לקנות שלושה דברים. יש לי ארבע עשרה שקיות.'] },
  { id: 'b2', extra: true, role: 'visitor', v: 1, room: 'main', roam: [[1.2, -5.2], [-1.3, -9.8], [1.1, -36], [-1.2, -27]], wait: [3, 8], lines: ['אשתי כתבה "פטרוזיליה". זאת פטרוזיליה? או כוסברה? אוי.'] },
  { id: 'b3', extra: true, role: 'elder', v: 4, room: 'main', at: [-1.35, -20.9, -H2], do: 'talk', lines: ['פעם זית עלה גרוש. והיה טעים בשני גרוש.'] },
  { id: 'b4', extra: true, role: 'visitor', v: 2, room: 'crafts', roam: [[-8, -14], [-20, -14], [-12, -14]], wait: [4, 9], lines: ['אני רק מסתכל. כבר שלוש שעות.'] },
  { id: 'b5', role: 'visitor', v: 3, room: 'bake', at: [10.4, -29.7, 0], do: 'talk', extra: true },
  { id: 'b6', role: 'visitor', v: 0, room: 'main', at: [1.35, -36, H2], extra: true },
  { id: 'b7', role: 'elder', v: 1, room: 'yard', at: { x: -4.9, z: -50.6, yaw: H2, sit: true }, lines: ['המים בבאר הזאת קרים גם בתמוז. שב, תנוח.'] },
  { id: 'b8', role: 'visitor', v: 1, room: 'yard', at: { x: 4.9, z: -49.4, yaw: -H2, sit: true }, extra: true },
  { id: 'k1', role: 'boy', v: 0, room: 'yard', name: 'שלומי', roam: [[-3, -47], [3, -47.5], [3, -53], [-3, -53]], wait: [0.5, 2], speed: 1.8, lines: ['תפסת אותי! לא נחשב, הייתי ליד הבאר.'] },
  { id: 'k2', extra: true, role: 'boy', v: 1, room: 'yard', roam: [[3, -53], [-3, -53], [-3, -47], [3, -47.5]], wait: [0.5, 2], speed: 1.8 },
  { id: 'k3', extra: true, role: 'boy', v: 2, room: 'crafts', at: [-16.3, -13.7, 0], lines: ['אני חוסך לסביבון מעץ. יש לי כבר חצי.'] },
];

// ---------- המבנה ----------
const skin = { floor: FLOOR, wall: STONE, base: DARKS, dado: null, ceil: null };
const lamps = (list) => list.map(([x, z, p = 1, r = 3.8]) => ({ x, z, w: 0.3, d: 0.3, power: p, range: r, hide: true }));
const MAIN_RIBS = [2.2, 7.8, 11.9, 16.2, 22.5, 27.8, 32.4, 38, 43.4], MAIN_SKY = [5, 14, 19.4, 25, 35.2, 40.8];
const A = (id, lx, lz) => { const p = stallAt(id, lx, lz); return [p[0], p[1]]; };
const WELL = [0, -50], PULLEY = 2.75, BUCKET_DOWN = 0.62;
const storming = (R) => { const ms = R.api('missions'), a = ms && ms.active ? ms.active() : null; return !!a && a.id === 'm21'; };
function weather(R, on) {
  if (R.storm === on) return; R.storm = on;
  const P = R.props; for (const k of ['main', 'crafts', 'bake']) { if (P['awn_' + k]) P['awn_' + k].position.y = on ? -60 : 0; if (P['shut_' + k]) P['shut_' + k].position.y = on ? 0 : -60; }
  if (P.storm) P.storm.position.y = on ? 0 : -60;
  for (const b of R.stormBoxes) b.off = !on;
}

const B = {
  id: 'market', style: 'museum',
  anchors: {
    gate: { room: 'main', at: [0, -2.2], yaw: 0 }, spice_stall: { room: 'main', at: A('spice', 0, -1.15), yaw: H2 }, bakery: { room: 'bake', at: A('bakery', 0, -1.15), yaw: 0 },
    well: { room: 'yard', at: [0, -48.2], yaw: 0 }, sandbags: { room: 'main', at: [-1.2, -2.2], yaw: -H2 },
  },
  storeys: [{ id: 'g', name: 'השוק', y: 0, h: 4.2, rooms: [
    { ...skin, id: 'main', name: 'רחוב הקשתות', r: [-3.5, -44, 3.5, 0], h: 6.6, light: 0.92, lamps: lamps([[0, -2.5], [-1.5, -7], [1.5, -7], [0, -11], [-1.5, -16], [1.5, -18], [0, -22], [-1.5, -26], [1.5, -29], [0, -33], [-1, -37], [1, -39], [0, -43]]) },
    { ...skin, id: 'crafts', name: 'סמטת האומנים', r: [-27.5, -16, -3.5, -12], light: 0.95, lamps: lamps([[-6, -14], [-10, -14], [-14, -14], [-18, -14], [-22, -14], [-26, -14]]) },
    { ...skin, id: 'bake', name: 'סמטת המאפים', r: [3.5, -32, 23.5, -28], light: 0.95, wall: m('stone', '#e8c99a'), lamps: lamps([[6, -30], [10, -30], [14, -30], [18, -30], [22, -30, 1.5, 4.5]]) },
    { ...skin, id: 'yard', name: 'חצר הבאר', r: [-6, -56, 6, -44], h: 7, sky: true, light: 0.7, ceil: m('flat', '#ffffff', { kind: 1 }), wall: STONE3, floor: m('stone', '#d6c7a4', { scale: 1.3 }), lamps: lamps([[-3, -47, 0.8], [3, -53, 0.8], [0, -50, 0.6, 5]]) },
  ], doors: [
    { at: [0, 0], w: 3.2, h: 3.6, kind: 'open', hSet: true }, // שער הכניסה (החוצה)
    { at: [-3.5, -14], w: 3.5, h: 3.4, kind: 'open', hSet: true },
    { at: [3.5, -30], w: 3.5, h: 3.4, kind: 'open', hSet: true },
    { at: [0, -44], w: 5, h: 4.3, kind: 'open', hSet: true },
  ] }],

  furnish: {
    main(K) {
      const G = K.G;
      vault(G, 3.42, 4.2, 2.35, 0, -44, MAIN_RIBS, MAIN_SKY);
      for (const s of MAIN_SKY) stripe(G, -3.3, -s - 0.75, 3.3, -s + 0.1);
      // אומנות מתחת לקשתות
      for (const r of MAIN_RIBS) for (const x of [-3.36, 3.36]) { if ((x < 0 && r > 11.6 && r < 16.4) || (x > 0 && r > 27.6 && r < 32.6)) continue; G.box(x, 0, -r, 0.16, 4.12, 0.55, STONE2, { ao: 0.92 }); G.box(x, 4.02, -r, 0.28, 0.2, 0.68, STONE3, { bottom: true }); G.box(x, 0, -r, 0.22, 0.34, 0.66, DARKS); }
      // פתחי הסמטאות והחצר
      for (const [x, z, yaw, w, sp, top] of [[-3.42, -14, H2, 3.5, 1.7, 3.4], [3.42, -30, -H2, 3.5, 1.7, 3.4], [0, -43.92, PI, 5, 1.9, 4.3]]) { G.at(x, z, yaw); archFrame(G, w, sp, top); G.at(0, 0, 0); }
      K.sign({ x: -3.2, z: -14, y: 3.95, w: 2.2, h: 0.44, yaw: H2, key: 'wy-crafts', draw: hand('סמטת האומנים', null, '#1f4a63', '#f6e3a8') });
      K.sign({ x: 3.2, z: -30, y: 3.95, w: 2.2, h: 0.44, yaw: -H2, key: 'wy-bake', draw: hand('סמטת המאפים', null, '#7a2e1f', '#ffe9b0') });
      K.sign({ x: 0, z: -43.6, y: 4.55, w: 2.4, h: 0.48, yaw: PI, key: 'wy-yard', draw: hand('חצר הבאר', null, '#3c5a30', '#f4eec0') });
      // השער מבפנים: פתח אל הרחבה, כנפי עץ עם מסמרות פתוחות אל הקיר, וקשת
      G.at(0, -0.09, 0);
      for (const s of [-1, 1]) { G.box(s * 2.75, 0, -0.04, 1.3, 2.9, 0.09, WOOD2, { ao: 0.9 }); for (let i = 0; i < 3; i++) G.box(s * (2.33 + i * 0.42), 0.04, -0.095, 0.38, 2.8, 0.02, i % 2 ? WOOD : WOOD2); for (const y of [0.4, 1.5, 2.45]) { G.box(s * 2.75, y, -0.115, 1.28, 0.1, 0.02, IRON); for (let i = 0; i < 5; i++) ball(G, s * (2.22 + i * 0.26), y + 0.05, -0.13, 0.025, BRASS); } G.cyl(s * 2.24, 1.08, -0.14, 0.07, 0.07, 0.03, BRASS, 8); }
      archFrame(G, 3.3, 2.2, 3.7);
      G.at(0, 0, 0);
      K.sign({ x: 0, z: -0.34, y: 4.0, w: 2.6, h: 0.52, yaw: 0, key: 'exit-sign', draw: hand('לרחבת השוק', 'בואו בשלום, צאו עם שקיות', '#1f4a63', '#f6e3a8') });
      for (const id in STALLS) if (STALLS[id].room === 'main') stall(K, id);
      // שלט "תבליני השוק" ליד השער (משימה 3)
      K.put([3.0, -2.6, -H2], 0, 0, 0, (g) => { g.box(0, 1.7, 0.02, 1.25, 0.62, 0.05, WOOD2, { bottom: true }); for (const x of [-0.5, 0.5]) g.rod([x, 2.32, 0.02], [x * 0.6, 2.75, 0.3], 0.008, IRON, 4); });
      K.sign({ x: 2.95, z: -2.6, y: 1.73, w: 1.18, h: 0.56, yaw: -H2, key: 'm03', draw: hand('תבליני השוק', 'שלושה צעדים פנימה', '#7a1f1c', '#ffd45a', ICON.spice) });
      // בין הדוכנים: כדים, שקים, חביות, ספסל אבן
      const corner = (x, z, fn) => K.put([x, z, x < 0 ? H2 : -H2], 1.6, 0.6, 0.9, fn, { a: 0.5 });
      corner(-3.0, -2.2, (g) => { for (const [x, r, h] of [[-0.45, 0.26, 0.7], [0.15, 0.2, 0.5], [0.55, 0.15, 0.36]]) { const c = f('#c4713e', { gloss: 0.15 }); g.cyl(x, 0, 0, r * 0.6, r, h * 0.55, c, 12, { noTop: true }); g.cyl(x, h * 0.55, 0, r, r * 0.45, h * 0.35, c, 12, { noTop: true }); g.cyl(x, h * 0.9, 0, r * 0.45, r * 0.62, h * 0.14, c, 12, { top: f('#3a2012') }); } });
      corner(-3.02, -33.6, (g) => { barrel(g, -0.45, 0, 0, 0.3, 0.85); barrel(g, 0.25, 0, 0.02, 0.3, 0.85); barrel(g, -0.1, 0.85, 0.02, 0.27, 0.7); ball(g, 0.62, 0.14, -0.05, 0.14, '#d8791e', 0.12); });
      corner(-3.02, -39.2, (g) => { for (let i = 0; i < 3; i++) sackOf(g, -0.55 + i * 0.55, 0, 0, 0.28, 0.75 - (i % 2) * 0.15, ['#e8d2a0', '#b9793a', '#7a8a3a'][i], 0.05); });
      corner(3.05, -25.2, (g) => { g.box(0, 0, 0.05, 1.7, 0.42, 0.45, STONE2, { bev: 0.04 }); g.box(0, 0.42, 0.05, 1.8, 0.07, 0.52, STONE3, { bev: 0.02 }); g.box(-0.5, 0.49, 0.05, 0.42, 0.06, 0.34, cloth('#9c2f2a'), { bev: 0.025 }); g.cyl(0.45, 0.49, 0.05, 0.09, 0.11, 0.26, COPPER, 10); });
      corner(3.02, -41.4, (g) => { for (let i = 0; i < 5; i++) { const x = -0.45 + (i % 2) * 0.62, y = Math.floor(i / 2) * 0.36; g.box(x, y, 0, 0.58, 0.34, 0.5, i % 2 ? WOOD : PLANK, { bev: 0.02 }); g.box(x, y + 0.14, -0.26, 0.6, 0.05, 0.02, WOOD2); } });
      corner(3.05, -15.8, (g) => { basket(g, -0.4, 0, 0, 0.28, 0.45); mound(g, -0.4, 0.38, 0, 3, 3, 0.085, YELLOW, 2); basket(g, 0.3, 0, -0.02, 0.22, 0.34); mound(g, 0.3, 0.28, -0.02, 2, 2, 0.09, PURPLE, 2); });
      // חלונות תריס, מנורות תלויות, חבלי שום ופלפלים, דגלוני בד
      for (const [z, s, c] of [[-4, -1, '#3f7a8a'], [-10.5, 1, '#5a7a3a'], [-19, -1, '#8a3a2a'], [-23.6, 1, '#3f6a9a'], [-35, -1, '#5a7a3a'], [-40.6, 1, '#8a5a2a'], [-31, -1, '#3f7a8a']]) { G.at(s * 3.42, z, s < 0 ? H2 : -H2); windowArch(G, 2.95, 0.7, c); G.at(0, 0, 0); }
      for (const [x, z, c] of [[-0.9, -3.6, '#ffd27a'], [1, -8, '#ff9a5a'], [-0.6, -16.5, '#ffd27a'], [0.8, -22.6, '#8ad0ff'], [-1, -27.8, '#ffd27a'], [0.6, -32.6, '#ff9a5a'], [-0.5, -38, '#a8e08a'], [0.3, -42, '#ffd27a']]) { const y = 3.15 + Math.abs(x) * 0.2; lantern(G, x, y, z, 6.0, c, 1.25); }
      for (let i = 0; i < 16; i++) { const z = -3 - i * 2.55, s = i % 2 ? 1 : -1; if (s < 0 ? z < -12 && z > -16.4 : z < -27.6 && z > -32.4) continue; string(G, s * 3.2, 3.9, z, i % 3); }
      for (const z of [-7.8, -22.5, -38]) { let p = [-3.36, 4.05]; for (let i = 1; i <= 12; i++) { const t = i / 12, q = [-3.36 + 6.72 * t, 4.05 - Math.sin(t * PI) * 0.55]; G.rod([p[0], p[1], z - 0.4], [q[0], q[1], z - 0.4], 0.008, IRON, 4); const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; two(G, [mx - 0.18, my, z - 0.4], [mx + 0.18, my, z - 0.4], [mx + 0.02, my - 0.38, z - 0.4], [mx - 0.02, my - 0.38, z - 0.4], [0, 0, 1], cloth([RED, YELLOW, '#2f6fa0', GREEN, '#f4ecd2'][i % 5])); p = q; } }
    },
    crafts(K) {
      const G = K.G;
      G.at(-3.5, -14, H2); vault(G, 1.93, 2.9, 1.3, 0, 24, [4, 8.5, 13, 17.5, 22], [2, 10.8, 19.8]); G.at(0, 0, 0);
      for (const s of [2, 10.8, 19.8]) stripe(G, -3.5 - s - 0.1, -15.85, -3.5 - s + 0.6, -12.15);
      G.at(-3.58, -14, -H2); archFrame(G, 3.5, 1.7, 3.4); G.at(0, 0, 0);
      for (const id in STALLS) if (STALLS[id].room === 'crafts') stall(K, id);
      for (const [x, c] of [[-5.5, '#ffd27a'], [-9.8, '#ff8ac0'], [-14, '#ffd27a'], [-18.4, '#8ad0ff'], [-22.6, '#ffd27a'], [-26.3, '#a8e08a']]) lantern(G, x, 2.9, -14, 4.1, c);
      // שטיחים תלויים בין הדוכנים
      for (const [x, z, yaw, a, b] of [[-11.8, -15.9, PI, '#8c2f2a', '#e0b45a'], [-20.3, -15.9, PI, '#23486e', '#d8d2c2'], [-7.6, -12.1, 0, '#2f6246', '#e0b45a'], [-16, -12.1, 0, '#6e2f6a', '#e8c88a'], [-24.4, -12.1, 0, '#a5572b', '#f0e0b0']]) { G.at(x, z, yaw); G.rod([-0.9, 2.5, -0.04], [0.9, 2.5, -0.04], 0.025, WOOD2, 5); G.plane(0, 0.75, -0.04, 1.6, 1.75, m('rug', a)); for (const [w, h, y] of [[1.66, 0.09, 0.82], [1.66, 0.09, 2.3], [0.5, 0.5, 1.4]]) G.box(0, y, -0.05, w, h, 0.012, cloth(b)); for (let i = 0; i < 12; i++) G.box(-0.74 + i * 0.134, 0.62, -0.045, 0.02, 0.14, 0.008, cloth(b)); G.at(0, 0, 0); }
      for (const [x, z, yaw, k] of [[-5.2, -15.6, PI, 0], [-22.4, -15.6, PI, 1], [-6, -12.4, 0, 1], [-18.2, -12.4, 0, 0], [-25.6, -12.4, 0, 0]]) K.put([x, z, yaw], 1.1, 0.5, 0.8, (g) => { if (k) { barrel(g, -0.25, 0, 0, 0.24, 0.62); g.cyl(-0.25, 0.62, 0, 0.1, 0.14, 0.2, COPPER, 10); basket(g, 0.32, 0, 0, 0.19, 0.3); for (let i = 0; i < 4; i++) g.rod([0.22 + i * 0.07, 0.05, 0], [0.18 + i * 0.1, 0.72, 0.06], 0.02, WOOD, 5); } else { g.box(-0.2, 0, 0, 0.55, 0.42, 0.45, WOOD, { bev: 0.02 }); g.box(-0.15, 0.42, 0, 0.42, 0.3, 0.36, PLANK, { bev: 0.02 }); sackOf(g, 0.35, 0, -0.02, 0.19, 0.55, '#8a6a3a', 0); } }, { a: 0.4 });
      K.put([-27.0, -14, H2], 3.2, 0.7, 1, (g) => { barrel(g, -1.2, 0, 0, 0.3, 0.8); g.box(0.1, 0, 0.05, 1.3, 0.55, 0.55, WOOD, { bev: 0.04 }); g.box(0.1, 0.55, 0.05, 1.36, 0.06, 0.6, IRON); for (const x of [-0.4, 0.6]) g.box(x, 0, -0.24, 0.07, 0.56, 0.02, BRASS); basket(g, 1.25, 0, 0, 0.26, 0.4); });
      G.at(-27.4, -14, H2); windowArch(G, 2.0, 0.9, '#3f7a8a'); G.at(0, 0, 0);
    },
    bake(K) {
      const G = K.G;
      G.at(3.5, -30, -H2); vault(G, 1.93, 2.9, 1.3, 0, 20, [4, 8.5, 13, 17.5], [2, 6.4, 15.2]); G.at(0, 0, 0);
      for (const s of [2, 6.4, 15.2]) stripe(G, 3.5 + s - 0.6, -31.85, 3.5 + s + 0.1, -28.15);
      G.at(3.58, -30, H2); archFrame(G, 3.5, 1.7, 3.4); G.at(0, 0, 0);
      stall(K, 'bakery');
      // התנור: כיפת אבן ולבנים, פה מקושת ואש
      K.put([22.75, -30, -H2], 3.6, 1.4, 2.6, (g) => {
        const BR = m('brick', '#c8744a'), soot = f('#1c110c'), fire = f('#ff7a1c', { glow: 1, kind: 3 }), fire2 = f('#ffd04a', { glow: 1, kind: 3 });
        g.box(0, 0, 0.05, 3.5, 0.9, 1.3, BR, { bev: 0.04 }); g.box(0, 0.9, 0, 3.6, 0.1, 1.45, DARKS, { bev: 0.02 });
        for (const x of [-1.25, 1.25]) g.box(x, 1.0, 0.1, 0.95, 1.2, 1.2, BR, { bev: 0.06 }); g.box(0, 2.1, 0.1, 3.45, 0.5, 1.2, BR, { bev: 0.2 }); g.box(0, 1.0, 0.45, 1.6, 1.1, 0.4, soot);
        for (let i = 0; i < 9; i++) { const a = (PI * (i + 0.5)) / 9, x = -Math.cos(a) * 0.86, y = 1.38 + Math.sin(a) * 0.72; g.box(x, y - 0.11, -0.53, 0.27, 0.24, 0.16, i % 2 ? STONE3 : DARKS, { bev: 0.03, bottom: true }); }
        for (const x of [-0.82, 0.82]) g.box(x, 1.0, -0.52, 0.22, 0.42, 0.14, STONE3);
        g.box(0, 1.0, 0.0, 1.5, 0.05, 0.6, soot);
        for (let i = 0; i < 5; i++) g.rod([-0.5 + i * 0.25, 1.07, 0.02], [-0.36 + i * 0.2, 1.09, 0.22], 0.05, f('#4a2a14'), 6);
        for (let i = 0; i < 9; i++) { const x = -0.55 + i * 0.137; g.cyl(x, 1.06, 0.14 + (i % 3) * 0.04, 0.09, 0.008, 0.24 + ((i * 5) % 4) * 0.11, i % 2 ? fire2 : fire, 6); }
        g.box(0, 2.6, 0.2, 0.7, 1.4, 0.6, BR);
        for (let i = 0; i < 6; i++) g.rod([1.55, 0.06 + i * 0.07, -0.72 - (i % 2) * 0.08], [1.0, 0.06 + i * 0.07, -0.72], 0.06, WOOD, 7);
      }, { a: 0.55 });
      K.sign({ x: 22.0, z: -30, y: 2.34, w: 1.6, h: 0.32, yaw: -H2, key: 'oven', draw: hand('התנור של סבא', null, '#3a1c0c', '#ffb86a') });
      // מרדה (כף התנור), שולחן לישה, מדפים ושקי קמח
      K.put([20.4, -31.65, PI], 0.5, 0.3, 2.4, (g) => { g.rod([0, 0, 0], [0.1, 2.1, 0.12], 0.025, WOOD, 6); g.box(0.11, 2.05, 0.12, 0.34, 0.45, 0.04, PLANK, { bev: 0.015 }); });
      K.put([15.4, -28.7, 0], 2.2, 0.75, 0.9, (g) => { g.box(0, 0.8, 0, 2.2, 0.08, 0.75, PLANK, { bev: 0.02, bottom: true }); for (const x of [-1, 1]) g.box(x, 0, 0, 0.08, 0.8, 0.6, WOOD2); g.box(0, 0.882, 0, 2.0, 0.004, 0.65, WHITE); for (let i = 0; i < 5; i++) g.ball(-0.8 + i * 0.26, 0.94, -0.1 + (i % 2) * 0.16, 0.11, 0.065, 0.11, f('#f2dcae'), 8, 5); g.rod([0.5, 0.93, -0.15], [0.95, 0.93, 0.1], 0.045, WOOD, 8); g.cyl(0.8, 0.88, -0.2, 0.09, 0.13, 0.1, STEEL, 10); }, { a: 0.45 });
      K.put([6, -28.55, 0], 1.8, 0.55, 1.8, (g) => { for (const x of [-0.85, 0.85]) g.box(x, 0, 0, 0.07, 1.8, 0.5, WOOD2); for (let s = 0; s < 4; s++) { g.box(0, 0.25 + s * 0.45, 0, 1.75, 0.04, 0.5, PLANK, { bottom: true }); for (let i = 0; i < 6; i++) g.ball(-0.68 + i * 0.27, 0.37 + s * 0.45, -0.04, 0.12, 0.085, 0.16, f((i + s) % 2 ? '#d98f34' : '#b06a22', { gloss: 0.25 }), 6, 3); } });
      K.put([18.8, -28.55, 0], 1.7, 0.6, 1, (g) => { for (let i = 0; i < 5; i++) { const x = -0.55 + (i % 3) * 0.55 + Math.floor(i / 3) * 0.27, y = Math.floor(i / 3) * 0.42; g.box(x, y, 0.02, 0.52, 0.42, 0.42, m('fabric', '#eee6d2'), { bev: 0.14 }); g.box(x, y + 0.14, -0.195, 0.26, 0.14, 0.01, f('#2f5588')); } });
      K.sign({ x: 18.8, z: -28.1, y: 1.75, w: 1.2, h: 0.4, yaw: 0, key: 'flour', draw: hand('קמח מנופה', 'כשר למהדרין', '#e8dcc0', '#2f4a6a') });
      K.put([7.9, -31.45, PI], 1.5, 0.8, 0.8, (g) => { g.cyl(0, 0, 0, 0.05, 0.05, 0.72, IRON, 8); g.cyl(0, 0, 0, 0.24, 0.2, 0.03, IRON, 10); g.cyl(0, 0.72, 0, 0.38, 0.38, 0.05, PLANK, 14, { bottom: true }); for (const x of [-0.58, 0.58]) { g.cyl(x, 0.4, 0, 0.17, 0.17, 0.06, WOOD2, 10, { bottom: true }); g.cyl(x, 0, 0, 0.04, 0.04, 0.4, WOOD2, 6); } g.box(0, 0.77, 0, 0.34, 0.03, 0.34, cloth('#e8dcc0')); ball(g, -0.07, 0.86, 0, 0.08, '#d98f34', 0.06); ball(g, 0.1, 0.85, 0.06, 0.07, '#a8601c', 0.05); g.cyl(0.14, 0.8, -0.13, 0.045, 0.05, 0.1, f('#2f5588'), 8); }, { a: 0.35 });
      K.put([13, -31.55, PI], 1.5, 0.55, 1, (g) => { for (let i = 0; i < 3; i++) { const x = -0.5 + i * 0.5; g.box(x, 0, 0, 0.46, 0.3, 0.44, PLANK, { bev: 0.015 }); g.box(x, 0.3, 0, 0.46, 0.03, 0.44, WOOD2); if (i < 2) { g.box(x + 0.25, 0.33, 0, 0.46, 0.3, 0.42, WOOD, { bev: 0.015 }); for (let k = 0; k < 6; k++) ball(g, x + 0.1 + (k % 3) * 0.15, 0.67, -0.08 + Math.floor(k / 3) * 0.16, 0.07, '#d98f34', 0.05); } } });
      K.sign({ x: 8, z: -31.9, y: 1.6, w: 1.3, h: 0.62, yaw: PI, key: 'menu-bake', draw: hand('היום בתנור', 'חלות · רוגלך · בורקס', '#2a3a2a', '#f4f2e0') });
      for (const [x, c] of [[6.6, '#ffd27a'], [12.6, '#ffb45a'], [18, '#ffd27a']]) lantern(G, x, 2.9, -30, 4.1, c);
      for (const [x, z, yaw, c] of [[13, -31.9, PI, '#8a3a2a'], [16.5, -31.9, PI, '#3f6a9a'], [8.6, -28.1, 0, '#5a7a3a']]) { G.at(x, z, yaw); windowArch(G, 1.7, 0.7, c); G.at(0, 0, 0); }
      for (let i = 0; i < 4; i++) string(G, 12 + i * 2.4, 3.0, -31.6, i % 3);
    },
    yard(K) {
      const G = K.G;
      G.at(0, -44.08, 0); archFrame(G, 5, 1.9, 4.3); G.at(0, 0, 0);
      // הבאר: טבעות אבן, מים, שני עמודים, גלגלת וגגון רעפים
      K.put([WELL[0], WELL[1], 0], 2.3, 2.3, 1, (g) => {
        for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) { const a = ((i + (k % 2) * 0.5) / 14) * PI * 2; g.cyl(Math.cos(a) * 0.95, k * 0.29, Math.sin(a) * 0.95, 0.22, 0.21, 0.28, (i + k) % 3 ? STONE2 : STONE, 6); }
        for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; g.cyl(Math.cos(a) * 0.95, 0.87, Math.sin(a) * 0.95, 0.24, 0.23, 0.09, STONE3, 7); }
        g.cyl(0, 0.6, 0, 0.8, 0.8, 0.02, f('#1f5a70', { gloss: 1, glow: 0.2 }), 18);
        for (const x of [-1.05, 1.05]) g.box(x, 0, 0, 0.16, 3.0, 0.16, WOOD2, { bev: 0.02 });
        g.rod([-1.15, PULLEY + 0.08, 0], [1.15, PULLEY + 0.08, 0], 0.055, WOOD, 8); g.cyl(0, PULLEY, 0, 0.1, 0.1, 0.16, IRON, 10);
        g.rod([1.1, 1.3, 0], [1.34, 1.3, 0], 0.025, IRON, 6); g.rod([1.34, 1.3, 0], [1.34, 1.05, 0], 0.025, IRON, 6); g.rod([1.34, 1.05, 0], [1.48, 1.05, 0], 0.03, WOOD, 6);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x0 = -1.35 + i * 0.45; two(g, [x0, 3.55, 0], [x0 + 0.44, 3.55, 0], [x0 + 0.44, 3.0, s * 0.75], [x0, 3.0, s * 0.75], [0, 1, s * 0.7], m('brick', i % 2 ? '#c8603a' : '#b0502c')); }
        g.rod([-1.36, 3.55, 0], [1.36, 3.55, 0], 0.05, f('#8a3a20'), 6);
      }, { a: 0.6 });
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, b = ((i + 1) / 24) * PI * 2; for (const [r0, r1, c, y] of [[1.25, 1.75, i % 2 ? '#3f6a8a' : '#e8dcc0', 0.008], [1.9, 2.15, i % 2 ? '#a84a2a' : '#d9b978', 0.008]]) face(G, [Math.cos(a) * r0, y, -50 + Math.sin(a) * r0], [Math.cos(a) * r1, y, -50 + Math.sin(a) * r1], [Math.cos(b) * r1, y, -50 + Math.sin(b) * r1], [Math.cos(b) * r0, y, -50 + Math.sin(b) * r0], [0, 1, 0], m('stone', c)); }
      K.put([-5.45, -46.4, H2], 1.4, 0.6, 0.7, (g) => { g.box(0, 0, 0, 1.4, 0.55, 0.55, STONE2, { bev: 0.05 }); g.box(0, 0.555, 0, 1.15, 0.01, 0.34, f('#2a7a9a', { gloss: 1, glow: 0.2 })); g.rod([0, 0.6, 0.27], [0, 1.0, 0.27], 0.025, BRASS, 6); g.rod([0, 1.0, 0.27], [0, 0.95, 0.06], 0.02, BRASS, 6); g.cyl(0.5, 0.56, 0, 0.07, 0.09, 0.15, COPPER, 10); });
      K.put([4.4, -52.4, 0], 0.9, 0.9, 0.8, (g) => { g.cyl(0, 0, 0, 0.3, 0.24, 0.04, IRON, 10); g.cyl(0, 0.04, 0, 0.04, 0.04, 0.68, IRON, 8); g.cyl(0, 0.72, 0, 0.45, 0.45, 0.05, WOOD, 16, { bottom: true }); g.cyl(0.12, 0.77, 0.05, 0.1, 0.07, 0.17, COPPER, 10); for (const [x, z] of [[-0.15, -0.1], [-0.05, 0.18]]) g.cyl(x, 0.77, z, 0.035, 0.045, 0.09, f('#e8f4f8', { gloss: 1, glow: 0.15 }), 8); }, { a: 0.4 });
      K.sign({ x: 0, z: -49.2, y: 3.08, w: 1.3, h: 0.3, yaw: PI, key: 'well-sign', draw: hand('באר הרחמים', null, '#4a2f18', '#f5dfae') });
      // ספסלי אבן, עץ רימון, עציצים, פעמון, קופת צדקה
      for (const [x, z, yaw] of [[-5.5, -50.6, H2], [5.5, -49.4, -H2]]) K.put([x, z, yaw], 2.2, 0.6, 0.46, (g) => { for (const q of [-0.85, 0.85]) g.box(q, 0, 0, 0.3, 0.38, 0.5, STONE2); g.box(0, 0.38, 0, 2.2, 0.09, 0.6, STONE3, { bev: 0.025 }); }, { a: 0.45 });
      K.put([-4.4, -54.4, 0], 1.6, 1.6, 2.6, (g) => { g.cyl(0, 0, 0, 0.8, 0.85, 0.42, STONE2, 12, { top: f('#4a3422') }); g.rod([0, 0.4, 0], [0.12, 1.9, 0.05], 0.14, m('wood', '#6e4a2a'), 8); for (const [x, y, z] of [[0.7, 2.6, 0.2], [-0.6, 2.7, -0.3], [0.1, 3.1, 0.1], [-0.2, 2.4, 0.5]]) g.rod([0.1, 1.8, 0.05], [x * 0.8, y - 0.2, z * 0.8], 0.06, m('wood', '#6e4a2a'), 6); for (const [x, y, z, r] of [[0.7, 2.7, 0.2, 0.6], [-0.6, 2.8, -0.3, 0.65], [0.1, 3.25, 0.1, 0.75], [-0.2, 2.5, 0.55, 0.55], [0.3, 2.6, -0.55, 0.55]]) g.ball(x, y, z, r, r * 0.75, r, m('leaf', '#5f9a3c'), 8, 5); for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.55 + (i % 4) * 0.16; ball(g, Math.cos(a) * q, 2.25 + ((i * 7) % 10) / 8, Math.sin(a) * q + 0.1, 0.085, '#d8332a'); } }, { a: 0.4 });
      for (const [x, z] of [[4.9, -55], [5.2, -46], [-5.2, -46], [3.6, -55.2], [2.4, -55.3]]) K.put([x, z, 0], 0.6, 0.6, 0.9, (g) => { g.cyl(0, 0, 0, 0.18, 0.28, 0.45, f('#c4713e'), 10, { top: f('#4a3422') }); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.2 * Math.sqrt(i / 9); ball(g, Math.cos(a) * q, 0.62 - q * 0.4, Math.sin(a) * q, 0.13, '#4f8a3a'); if (i % 2) ball(g, Math.cos(a) * q * 1.5, 0.72 - q * 0.3, Math.sin(a) * q * 1.5, 0.055, i % 4 === 1 ? '#f04a7a' : '#ffd23a'); } });
      K.put([3.2, -55.75, PI], 0, 0, 0, (g) => { g.box(0, 2.55, -0.1, 0.16, 0.16, 0.4, WOOD2, { bottom: true }); g.rod([0, 2.55, 0.05], [0, 2.2, -0.05], 0.02, IRON, 5); });
      K.put([0.0, -55.6, PI], 0.6, 0.4, 1.1, (g) => { g.box(0, 0, 0, 0.16, 0.85, 0.16, STONE2); g.box(0, 0.85, 0, 0.46, 0.34, 0.3, BRASS, { bev: 0.04 }); g.box(0, 1.19, 0, 0.18, 0.012, 0.03, IRON); });
      K.sign({ x: 0, z: -55.44, y: 0.9, w: 0.4, h: 0.22, yaw: PI, key: 'tz', draw: hand('צדקה', null, '#1f3f6b', '#ffe27a') });
      // קירות החצר: חלונות קשת, גפן, חבלי כביסה
      for (const [x, z, yaw, c, y] of [[-5.92, -47, H2, '#3f7a8a', 3.0], [-5.92, -53, H2, '#8a3a2a', 4.1], [5.92, -46.6, -H2, '#5a7a3a', 4.1], [5.92, -53, -H2, '#3f6a9a', 2.9], [-1.8, -55.92, PI, '#3f6a9a', 2.6], [1.8, -55.92, PI, '#3f6a9a', 2.6], [0, -55.92, PI, '#8a5a2a', 4.4]]) { G.at(x, z, yaw); windowArch(G, y, 0.8, c); G.at(0, 0, 0); }
      const VN = [[-55.4, 0], [-55.0, 1.4], [-55.2, 2.7], [-54.2, 3.9], [-52.7, 4.5], [-51.2, 4.3], [-49.8, 4.7], [-48.6, 4.4]];
      for (let k = 0; k + 1 < VN.length; k++) { const [z0, y0] = VN[k], [z1, y1] = VN[k + 1]; G.rod([5.88, y0, z0], [5.88, y1, z1], 0.05, m('wood', '#6e4a2a'), 5); if (k > 1) for (let i = 0; i < 9; i++) { const t = i / 9, z = z0 + (z1 - z0) * t + Math.sin(i * 2.3 + k) * 0.25, y = y0 + (y1 - y0) * t + Math.cos(i * 1.7 + k) * 0.28, w = 0.17 + (i % 3) * 0.04, c = m('leaf', i % 4 ? '#5f9a3c' : '#86bc4c'); two(G, [5.82 - (i % 3) * 0.02, y - w, z], [5.82 - (i % 3) * 0.02, y, z + w], [5.82 - (i % 3) * 0.02, y + w, z], [5.82 - (i % 3) * 0.02, y, z - w], [-1, 0, 0], c); } }
      for (const [z, y] of [[-52.6, 4.0], [-50.6, 3.9], [-49.2, 4.1]]) for (let i = 0; i < 6; i++) ball(G, 5.74, y - Math.floor(i / 2) * 0.1, z + (i % 2) * 0.09 - 0.045 + (i > 3 ? 0.04 : 0), 0.06, PURPLE);
      G.rod([-5.9, 5.2, -46], [5.9, 5.6, -54], 0.01, IRON, 4);
      for (const [t, c] of [[0.2, '#f4f2ea'], [0.34, '#2f6fa0'], [0.5, '#f4f2ea'], [0.68, '#c8452a']]) { const x = -5.9 + 11.8 * t, z = -46 - 8 * t, y = 5.2 + 0.4 * t; two(G, [x - 0.3, y - 0.02, z + 0.2], [x + 0.3, y + 0.02, z - 0.2], [x + 0.3, y - 0.8, z - 0.2], [x - 0.3, y - 0.84, z + 0.2], [0.55, 0, 0.83], cloth(c)); }
      for (const [x, z] of [[-4.6, -45.4], [4.6, -54.2]]) { G.cyl(x, 0, z, 0.14, 0.1, 0.1, IRON, 8); G.cyl(x, 0.1, z, 0.035, 0.035, 2.2, IRON, 6); lantern(G, x, 2.3, z, 2.64, '#ffd27a'); }
    },
  },

  people: PEOPLE,

  actions: (R) => [
    buyAct('veg', 's_veg', 'veg', 'בתיאבון! את הגזר תאכל קודם, הוא מתגעגע.', 0.3),
    buyAct('fruit', 's_fruit', 'fruit', 'תפוז אחד על חשבוני. לא, לא זה, הקטן.', -0.4),
    { id: 'scale', room: 'main', at: A('fruit', 1.0, -1.15), r: 1.1, text: 'לשקול במאזניים', run: (r) => { const w = [0.5, 1, 1.5, 2][(r.mem.scale = (r.mem.scale || 0) + 1) % 4]; r.scaleT = w % 1 ? 0.28 : -0.28; r.scaleW = 1; r.sfx('ding', { volume: 0.35 }); r.say('s_fruit', w === 1 ? 'קילו בדיוק! הפעם בלי האגודל שלי.' : `${w} קילו. המאזניים לא משקרים, הם רק מתנדנדים.`); } },
    buyAct('spice', 's_spice', 'spice', 'קינמון טוב. תריח, ותגיד תודה.', 0.3),
    { id: 'smell', room: 'main', at: A('spice', -0.9, -1.15), r: 1.1, text: 'להריח את התבלינים', run: (r) => { r.work(1.6, 'שואף עמוק…', () => { r.st.pitch = 0.25; r.say('s_spice', 'אפצ׳י! לבריאות. זה היה הפלפל.'); }); } },
    { id: 'taste', room: 'main', at: A('olives', -0.6, -1.15), r: 1.25, text: 'לטעום זית', sub: 'על חשבון הבית', run: (r) => { r.work(1.4, 'טועם זית…', () => { const i = (r.mem.olive = (r.mem.olive || 0) + 1) % 3; r.say('s_olives', ['נו? מהעץ של סבא שלי. הגלעין — לכאן.', 'זה החריף. עכשיו אתה מבין למה יש לי כד מים.', 'שלישי כבר. בפעם הרביעית אתה שותף בעסק.'][i]); }); } },
    buyAct('olives', 's_olives', 'olives', 'צנצנת אחת. תחזיר אותה ריקה ותקבל עוד.', 0.5),
    buyAct('nuts', 's_nuts', 'nuts', 'חם! תחזיק מלמטה.', 0),
    buyAct('fish', 's_fish', 'fish', 'עטפתי טוב. ישר למקרר, לא לטייל איתו.', 0),
    buyAct('flowers', 's_flowers', 'flowers', 'זר לשבת. בבית ישאלו מה קרה — תגיד "שבת".', 0),
    buyAct('cheese', 's_cheese', 'cheese', 'גבינה טרייה. אל תשאיר אותה בשמש, היא רגישה.', 0),
    { id: 'haggle_copper', room: 'crafts', at: A('copper', 0, -1.05), r: 1.2, text: 'להתמקח על קומקום', run: (r) => haggle(r, 'copper', 's_copper', 90, [
      { label: 'חמישים, ושלום על ישראל', reply: 'חמישים?! הקומקום נעלב. שבעים וחמש.', price: 75 }, { label: 'אבא שלי קנה אצלך', reply: 'אבא שלך עוד חייב לי כפית. בסדר, שבעים.', price: 70 }, { label: 'אני רק מסתכל…', reply: 'חכה! אל תלך! שישים וחמש, ואל תסתכל ככה.', price: 65 }]) },
    { id: 'ring_pot', room: 'crafts', at: A('copper', -0.9, -1.05), r: 0.9, text: 'להקיש על הנחושת', run: (r) => { r.sfx('ding', { volume: 0.8 }); r.after(0.25, () => r.sfx('ding', { volume: 0.4 })); r.say('s_copper', 'דינג! שומע? זה "לה". הגדול עושה "דו".'); } },
    { id: 'haggle_lamp', room: 'crafts', at: A('lamps', 0, -1.05), r: 1.2, text: 'להתמקח על מנורה', run: (r) => haggle(r, 'lamps', 's_lamps', 65, [
      { label: 'ארבעים שקל', reply: 'ארבעים זה רק החוט. חמישים וחמש.', price: 55 }, { label: 'יש בה בועה בזכוכית', reply: 'זאת לא בועה, זה האוויר שלי! טוב, חמישים.', price: 50 }, { label: 'אקנה אם תחייך', reply: 'ככה? חמישים ושמונה, וזה חיוך יקר.', price: 58 }]) },
    { id: 'dreidel', room: 'crafts', at: A('wood', 0.7, -1.05), r: 1.1, text: 'לסובב סביבון', run: (r) => { if (r.spin > 0) return 'רגע, הוא עוד מסתובב!'; r.spin = 3.2; r.sfx('ding', { volume: 0.3 }); r.say('s_wood', 'עץ זית. מסתובב עד מחר.'); } },
    buyAct('wood', 's_wood', 'wood', 'כף מעץ זית. המרק ירגיש את ההבדל.', -0.55),
    { id: 'book', room: 'crafts', at: A('books', 0.5, -1.05), r: 1.1, text: (r) => (r.bookOpen ? 'לסגור את הספר' : 'לפתוח ספר ישן'), run: (r) => { r.bookOpen = !r.bookOpen; if (r.bookOpen) { const i = (r.mem.page = (r.mem.page || 0) + 1) % 3; r.say('s_books', ['"איזהו עשיר? השמח בחלקו." מי שכתב בשוליים הוסיף: וגם מי שמצא חניה.', '"הוי מקבל את כל האדם בסבר פנים יפות." גם את מי שלא קונה.', '"אל תסתכל בקנקן אלא במה שיש בו." אמרתי את זה לשכן מהנחושת.'][i]); } } },
    buyAct('books', 's_books', 'books', 'בשעה טובה. לקרוא, לא רק להניח על המדף.', -0.3),
    { id: 'repair', room: 'crafts', at: A('watch', 0.1, -1.05), r: 1.2, text: (r) => (r.mem.fixed ? 'להסתכל בשעון שתוקן' : 'לתקן את השעון — ₪25'), run: (r) => { if (r.mem.fixed) return 'מתקתק. מפגר בדקה, ור׳ זלמן קורא לזה "זהירות".'; if (!r.pay(25, 'watch')) return; r.say('s_watch', 'תן, תן. אה, גרגר חומוס בגלגל.'); r.work(3, 'ר׳ זלמן מתקן…', () => { r.mem.fixed = 1; r.redraw('watch'); r.sfx('ding', { volume: 0.6 }); r.say('s_watch', 'הנה. תקתוק כמו חדש. אפילו יותר.'); }); } },
    { id: 'bread', room: 'bake', at: A('bakery', 0.5, -1.05), r: 1.2, text: 'לקנות חלה חמה — ₪12', run: (r) => buy(r, 'bread', 's_bake', 'ישר מהתנור. אם חסרה חתיכה כשתגיע הביתה — הבנו.') },
    { id: 'cake', room: 'bake', at: A('bakery', -0.8, -1.05), r: 1.0, text: 'לקנות עוגת שמרים — ₪45', run: (r) => buy(r, 'cake', 's_bake', 'עוגה לשמחה! תחזיק ישר, השוקולד עוד זז.') },
    { id: 'tray', room: 'bake', at: [21.1, -30], r: 1.3, text: (r) => (r.trayOut ? 'להחזיר את המגש לתנור' : 'להוציא מגש מהתנור'), run: (r) => { r.trayOut = !r.trayOut; r.slide('tray', { x: r.trayOut ? 21.75 : 22.75, y: 0, z: -30 }, 1.1); r.say('s_bake', r.trayOut ? 'בזהירות! רוגלך זהובים. לא לגעת, לנשום.' : 'עוד חמש דקות. אצלי חמש דקות זה חמש דקות.'); } },
    { id: 'bucket', room: 'yard', at: [WELL[0], WELL[1] + 1.75], r: 1.4, text: (r) => (r.bucketUp ? 'להוריד את הדלי' : 'להעלות דלי מהבאר'), run: (r) => { if (r.busy) return 'החבל עוד זז.'; r.busy = true; r.bucketUp = !r.bucketUp; r.slide('bucket', { x: WELL[0], y: r.bucketUp ? 1.55 : BUCKET_DOWN, z: WELL[1] }, 2.4, () => { r.busy = false; r.toast(r.bucketUp ? 'דלי מלא מים קרים. שלומי טוען שיש בו צפרדע.' : 'הדלי חזר למים. פלוף!', 'info'); }); } },
    { id: 'bell', room: 'yard', at: [3.2, -54.7], r: 1.4, text: 'לצלצל בפעמון', run: (r) => { r.ring = 1; r.sfx('ding', { volume: 1 }); r.after(0.45, () => r.sfx('ding', { volume: 0.7 })); r.after(0.9, () => r.sfx('ding', { volume: 0.45 })); r.people.go('k1', [2.6, -53.6, 0]); r.say('k1', 'הפעמון! ערב שבת? לא? אז למה צלצלת?'); } },
    { id: 'tzedaka', room: 'yard', at: [0, -54.6], r: 1.2, text: 'לתת צדקה — ₪5', run: (r) => { if (!r.pay(5, 'tzedaka')) return; r.coinT = 0.8; r.sfx('ding', { volume: 0.5 }); return 'המטבע צלצל בקופה. שיהיה יום טוב.'; } },
  ],

  start(R) {
    R.scaleA = 0.12; R.scaleT = 0.12; R.scaleW = 0; R.spin = 0; R.ring = 0; R.bucketUp = false; R.busy = false; R.trayOut = false; R.bookOpen = false; R.storm = null; R.coinT = 0; R.lastCall = {}; R.anyCall = 0; R.checkT = 0;
    R.stormBoxes = [-2.75, 2.75].map((x) => { const b = { x, z: -1.5, hw: 0.55, hd: 1.1, c: 1, s: 0, top: 1.1, off: true }; R.walker.addBox(0, b); return b; });
    weather(R, storming(R));
    if (R.mem.fixed) R.redraw('watch');
  },
  step(R, dt) {
    const P = R.props;
    if ((R.checkT += dt) > 1.5) { R.checkT = 0; weather(R, storming(R)); }
    // קריאות המוכרים
    if (R.t() > R.anyCall) for (const id in CALLS) {
      const q = R.people.get(id); if (!q || !q.vis || q.dist > 3.6 || R.t() < (R.lastCall[id] ?? 0)) continue;
      const k = (q.ci = (q.ci ?? -1) + 1) % CALLS[id].length; R.say(q, CALLS[id][k], 3.2); R.lastCall[id] = R.t() + 14; R.anyCall = R.t() + 6; break;
    }
    // מאזניים
    R.scaleA += (R.scaleT - R.scaleA) * Math.min(1, dt * 2);
    R.scaleW = Math.max(0, R.scaleW - dt * 0.35);
    const a = R.scaleA + Math.sin(R.t() * 7) * 0.2 * R.scaleW;
    if (P.beam) { P.beam.rotation.z = a; P.pan_l.position.y = 1.62 - Math.sin(a) * 0.34; P.pan_r.position.y = 1.62 + Math.sin(a) * 0.34; }
    // סביבון
    if (P.dreidel) {
      if (R.spin > 0) { R.spin -= dt; P.dreidel.rotation.y += dt * (4 + R.spin * 7); P.dreidel.rotation.z = R.spin < 0.8 ? (0.8 - R.spin) * 1.4 : 0; if (R.spin <= 0) { R.spin = 0; const k = 'נגהפ'[(R.mem.drd = (R.mem.drd || 0) + 1) % 4]; R.toast(`הסביבון נפל על ${k}׳! ${{ נ: 'נס', ג: 'גדול', ה: 'היה', פ: 'פה' }[k]}.`, 'info'); } }
    }
    // פעמון
    if (P.bell) { R.ring = Math.max(0, R.ring - dt * 0.3); P.bell.rotation.z = Math.sin(R.t() * 8) * 0.55 * R.ring; }
    // הדלי והחבל
    if (P.bucket && P.rope) P.rope.scale.y = Math.max(0.05, PULLEY - (P.bucket.position.y + 0.55));
    if (P.cover) P.cover.rotation.z += ((R.bookOpen ? 2.7 : 0) - P.cover.rotation.z) * Math.min(1, dt * 5);
    if (P.coin) { if (R.coinT > 0) { R.coinT -= dt; P.coin.position.y = 1.2 + Math.max(0, R.coinT - 0.2) * 1.1; P.coin.rotation.y += dt * 14; } else P.coin.position.y = -60; }
    // העגלה של הסבל
    const m2 = R.people.get('porter');
    if (m2 && P.cart) { P.cart.position.set(m2.x + Math.sin(m2.yaw) * 0.85, 0, m2.z - Math.cos(m2.yaw) * 0.85); P.cart.rotation.y = -m2.yaw; }
  },
};

// ---------- החפצים הניידים (נרשמים מתוך הריהוט) ----------
function props(K) {
  const room = K.room;
  const ids = Object.keys(STALLS).filter((id) => STALLS[id].room === room);
  if (ids.length) { K.prop('awn_' + room, [0, 0, 0], (g) => ids.forEach((id) => awning(g, id, false))); K.prop('shut_' + room, [0, 0, 0], (g) => ids.forEach((id) => awning(g, id, true)), { y: -60 }); }
  for (const id in PROD) {
    const p = PROD[id], st = p.stall || id; if (STALLS[st].room !== room) continue;
    const [x, z, yaw] = stallAt(st, p.at[0], p.at[1]); HOME[id] = { x, z, y: p.at[2], yaw };
    K.prop(id, [x, z, yaw], p.draw, { y: p.at[2] });
  }
  if (room === 'main') {
    // מאזניים: עמוד על הדלפק, קורה וכפות
    const [x, z, yaw] = stallAt('fruit', 1.25, -0.62);
    K.put([x, z, yaw], 0.3, 0.2, 1.7, (g) => { g.cyl(0, 0, 0, 0.14, 0.11, 0.05, IRON, 10); g.cyl(0, 0.05, 0, 0.022, 0.022, 1.57, BRASS, 8); }, { a: 0.2 });
    K.prop('beam', [x, z, yaw], (g) => { g.rod([-0.34, 0, 0], [0.34, 0, 0], 0.018, BRASS, 6); ball(g, 0, 0.04, 0, 0.04, BRASS); }, { y: 1.62 });
    for (const [id, s] of [['pan_l', -1], ['pan_r', 1]]) { const q = stallAt('fruit', 1.25 + s * 0.34, -0.62); K.prop(id, [q[0], q[1], yaw], (g) => { for (const [a, b] of [[-0.12, 0], [0.07, -0.1], [0.07, 0.1]]) g.rod([0, 0, 0], [a, -0.34, b], 0.005, IRON, 3); g.cyl(0, -0.39, 0, 0.11, 0.16, 0.05, BRASS, 12, { bottom: true }); if (s < 0) for (let i = 0; i < 3; i++) ball(g, -0.05 + i * 0.05, -0.3, (i % 2) * 0.05, 0.045, ORANGE); else g.cyl(0, -0.34, 0, 0.05, 0.05, 0.09, IRON, 8); }, { y: 1.62 }); }
    K.prop('cart', [0.2, -4.5, 0], (g) => {
      g.box(0, 0.36, -0.1, 0.72, 0.07, 0.9, WOOD, { bev: 0.01, bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.36, 0.43, -0.1, 0.05, 0.2, 0.9, WOOD2); g.rod([s * 0.3, 0.45, 0.3], [s * 0.27, 0.95, 0.62], 0.025, WOOD2, 6); for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2, b = ((k + 1) / 8) * PI * 2; g.rod([s * 0.43, 0.26 + Math.sin(a) * 0.24, -0.1 + Math.cos(a) * 0.24], [s * 0.43, 0.26 + Math.sin(b) * 0.24, -0.1 + Math.cos(b) * 0.24], 0.028, IRON, 5); g.rod([s * 0.43, 0.26, -0.1], [s * 0.43, 0.26 + Math.sin(a) * 0.23, -0.1 + Math.cos(a) * 0.23], 0.012, WOOD2, 4); } }
      sackOf(g, -0.14, 0.43, -0.3, 0.2, 0.5, '#e8d2a0', 0); g.box(0.16, 0.43, 0.05, 0.34, 0.3, 0.34, PLANK, { bev: 0.02 }); mound(g, 0.16, 0.73, 0.05, 3, 3, 0.055, GREEN, 2); g.box(-0.14, 0.43, 0.14, 0.28, 0.24, 0.26, WOOD2, { bev: 0.02 });
    });
    K.prop('storm', [0, 0, 0], (g) => {
      for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - (k % 2); i++) g.box(s * 2.75 + (k % 2) * 0.03, k * 0.2, -0.65 - i * 0.55 - (k % 2) * 0.27, 0.72 - k * 0.07, 0.21, 0.52, m('fabric', (i + k) % 2 ? '#c2a26c' : '#ad8d58'), { bev: 0.09 }); g.box(s * 2.85, 0, -3.1, 0.62, 0.55, 0.62, PLANK, { bev: 0.02 }); g.box(s * 2.85, 0.55, -3.1, 0.5, 0.45, 0.5, WOOD, { bev: 0.02 }); }
    }, { y: -60 });
  }
  if (room === 'crafts') {
    const [x, z, yaw] = stallAt('wood', 0.7, -0.3);
    K.prop('dreidel', [x, z, yaw], (g) => { const w = m('wood', '#e0b06a'); g.cyl(0, 0, 0, 0.004, 0.09, 0.07, w, 4); g.box(0, 0.07, 0, 0.127, 0.12, 0.127, w, { bev: 0.015 }); g.cyl(0, 0.19, 0, 0.018, 0.018, 0.1, w, 6); g.box(0, 0.095, -0.066, 0.05, 0.07, 0.004, f('#5a2f14')); g.box(0, 0.095, 0.066, 0.05, 0.07, 0.004, f('#5a2f14')); }, { y: 0.88 });
    const b = stallAt('books', 0.45, -0.22);
    K.put(b, 0, 0, 0, (g) => { g.box(0, 0.86, 0, 0.52, 0.035, 0.34, f('#4a1c18'), { bev: 0.008 }); g.box(-0.125, 0.895, 0, 0.23, 0.02, 0.3, PAPER); g.box(0.125, 0.895, 0, 0.23, 0.02, 0.3, PAPER); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(s * 0.125, 0.916, -0.11 + i * 0.044, 0.18, 0.002, 0.012, f('#4a3a2a')); });
    K.prop('cover', [b[0], b[1], b[2]], (g) => { g.box(0.13, 0, 0, 0.26, 0.025, 0.34, f('#5a1f1c', { gloss: 0.3 }), { bev: 0.006, bottom: true }); g.box(0.13, 0.026, 0, 0.16, 0.003, 0.22, f('#d9b04a', { gloss: 0.6 })); g.box(0.13, 0.029, 0, 0.13, 0.003, 0.19, f('#5a1f1c')); }, { y: 0.93 });
    const w = stallAt('watch', 0.6, -0.14);
    K.put(w, 0, 0, 0, (g) => { g.box(0, 0.86, 0.02, 0.5, 0.5, 0.12, WOOD2, { bev: 0.08 }); g.box(0, 1.36, 0.02, 0.1, 0.06, 0.08, BRASS); });
    const wf = stallAt('watch', 0.6, -0.182);
    K.screen({ id: 'watch', x: wf[0], z: wf[1], y: 0.9, w: 0.42, h: 0.42, yaw: wf[2], px: 192, fps: 2, round: true, draw: (g, W, H, t, R) => { const ok = R && R.mem && R.mem.fixed; g.clearRect(0, 0, W, H); dot(g, W / 2, H / 2, W / 2 - 1, '#d9a843'); dot(g, W / 2, H / 2, W / 2 - 9, '#fbf6e8'); g.fillStyle = '#2a2420'; g.font = `800 ${W * 0.11}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['יב', 'ג', 'ו', 'ט'].forEach((s, i) => g.fillText(s, W / 2 + Math.sin(i * H2) * W * 0.33, H / 2 - Math.cos(i * H2) * H * 0.33)); const hnd = (a, l, lw) => { g.strokeStyle = '#2a2420'; g.lineWidth = lw; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.sin(a) * W * l, H / 2 - Math.cos(a) * H * l); g.stroke(); }; const tod = R && R.tod ? R.tod() : 12; hnd(ok ? (tod % 12) * 0.5236 : 4.4, 0.22, W * 0.035); hnd(ok ? t * 0.9 : 2.1, 0.33, W * 0.022); } });
  }
  if (room === 'bake') {
    K.prop('tray', [22.75, -30, -H2], (g) => { g.box(0, 1.08, -0.12, 0.9, 0.03, 0.55, IRON, { bottom: true }); g.rod([0.2, 1.09, -0.4], [0.2, 1.09, -0.6], 0.025, WOOD, 6); for (let i = 0; i < 12; i++) g.ball(-0.32 + (i % 4) * 0.21, 1.15, -0.28 + Math.floor(i / 4) * 0.16, 0.085, 0.05, 0.06, f(i % 3 ? '#d98f34' : '#a8601c', { gloss: 0.35, glow: 0.12 }), 7, 4); });
  }
  if (room === 'yard') {
    K.prop('bucket', [WELL[0], WELL[1], 0], (g) => { g.cyl(0, 0, 0, 0.17, 0.23, 0.34, WOOD, 12, { noTop: true }); for (const y of [0.05, 0.27]) g.cyl(0, y, 0, 0.19 + y * 0.18, 0.19 + y * 0.18, 0.035, IRON, 12, { noTop: true }); g.cyl(0, 0.28, 0, 0.21, 0.21, 0.01, f('#3a9ac0', { gloss: 1, glow: 0.25 }), 12); g.rod([-0.22, 0.33, 0], [0, 0.55, 0], 0.012, IRON, 4); g.rod([0.22, 0.33, 0], [0, 0.55, 0], 0.012, IRON, 4); }, { y: BUCKET_DOWN });
    K.prop('rope', [WELL[0], WELL[1], 0], (g) => { g.rod([0, 0, 0], [0, -1, 0], 0.018, m('fabric', '#d8c08a'), 5); }, { y: PULLEY });
    K.prop('bell', [3.2, -55.55, PI], (g) => { g.rod([0, 0, 0], [0, -0.1, 0], 0.02, IRON, 5); g.cyl(0, -0.2, 0, 0.11, 0.06, 0.1, BRASS, 12); g.cyl(0, -0.45, 0, 0.19, 0.11, 0.25, BRASS, 12, { noTop: true }); g.cyl(0, -0.48, 0, 0.22, 0.2, 0.035, BRASS, 12, { noTop: true, bottom: true }); ball(g, 0, -0.46, 0, 0.045, IRON); g.rod([0, -0.45, 0], [0.02, -0.75, 0], 0.008, m('fabric', '#d8c08a'), 4); }, { y: 2.2 });
    K.prop('coin', [0, -55.6, 0], (g) => { g.cyl(0, 0, 0, 0.05, 0.05, 0.012, f('#ffd84c', { gloss: 1, glow: 0.4 }), 10, { bottom: true }); }, { y: -60 });
  }
}
// כל חדר: קודם הריהוט, ואז החפצים הניידים שלו
for (const k in B.furnish) { const fn = B.furnish[k]; B.furnish[k] = (K, R) => { fn(K, R); props(K); }; }
export default B;

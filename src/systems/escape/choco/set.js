// "המתכון האבוד" — התפאורה: מה שנוסף לחנות ולאולם של המפעל, ושלושת החדרים שמאחור. צירי הערכה (docs/v2/rooms_kit.md): x ימינה, z שלילי פנימה.
// חפץ שזז או נעלם הוא K.prop; game.js מזיז אותו לפי השם.
import { m } from '../../city/rooms/kit_mat.js';
import { C, drum, belt, sack, txt, fill } from '../../city/rooms/make_parts.js';
import { shop as realShop, hall as realHall, bar3, giftBox } from '../../city/rooms/choco.js';
import { PI, CUBE, SHAPES, TABLE, MOLDS, PEEK, NET, WRAPS, ROW, CLAW, TAPS, HOP, BOIL, FOOD, FEATHER, CUBES } from './data.js';

const flat = (c, gloss = 0.45) => m('flat', c, { gloss });
export const CH = flat('#4e2611', 0.75), CH2 = flat('#6d3a1c', 0.7), MILK = flat('#a5673a', 0.5), WHT = flat('#f3e3c0', 0.4), GOLD = m('metal', '#d6a043', { gloss: 0.9 }), DKW = m('veneer', '#3d2012', { gloss: 0.4 }), COP = m('metal', '#c8753c', { gloss: 0.85 }), RED = flat('#c23a2c'), CREAM = flat('#f6ead0'), EYE = flat('#ffffff', 0.8), PUP = flat('#1c0f08', 0.9), GLOW = m('flat', '#ffe9a8', { glow: 1 });
const WET = flat('#6a3012', 1);
const COLS = ['#d0342a', '#f2b705', '#2a62c8'].map((c) => flat(c, 0.55));

/** עיניים וחיוך על דופן ‎-z של קובייה: s — חצי הצלע, y — מרכז הפנים */
function face(g, s, y, z = -s, k = 1) {
  for (const q of [-1, 1]) { g.ball(q * s * 0.38, y + s * 0.16, z - s * 0.02, s * 0.2 * k, s * 0.24 * k, s * 0.07, EYE, 12, 8); g.ball(q * s * 0.36, y + s * 0.13, z - s * 0.08, s * 0.1 * k, s * 0.13 * k, s * 0.05, PUP, 10, 6); g.ball(q * s * 0.64, y - s * 0.14, z - s * 0.005, s * 0.11, s * 0.07, s * 0.02, flat('#d8705a'), 8, 5); }
  for (let i = 0; i < 9; i++) { const a = 0.5 + (i / 8) * (PI - 1); g.ball(-Math.cos(a) * s * 0.34, y - s * 0.08 - Math.sin(a) * s * 0.26, z - s * 0.02, s * 0.05, s * 0.05, s * 0.035, PUP, 7, 4); }
}
const piece = (g, c) => { g.box(0, 0, 0, 2 * c, 2 * c, 2 * c, CH2, { bev: c * 0.2, bottom: true }); };
/** דוכן קטן שחפץ עומד עליו, עם שפה זוהרת שרואים מרחוק */
const stool = (K, x, z, h = 0.62, w = 0.62) => K.put([x, z, 0], w, w, h, (g) => { g.box(0, 0, 0, w, h - 0.05, w, DKW, { bev: 0.02 }); g.box(0, h - 0.05, 0, w + 0.05, 0.05, w + 0.05, GLOW, { bev: 0.01 }); });
const smiles = (K, room) => CUBES.forEach(([r, x, z, y], i) => { if (r === room) K.prop('sm' + i, [x, z, Math.atan2(-x + (room === 'pack' ? 17 : room === 'boiler' ? 10 : room === 'hall' ? -2 : room === 'pipes' ? -10 : 0), z + (room === 'shop' ? 3 : room === 'hall' ? 15 : room === 'pack' ? 16 : 32)) * 1], (g) => { piece(g, 0.15); face(g, 0.15, 0.15); }, { y }); });

export function shop(K, R, place) {
  realShop(K, R, place, { game: true });
  K.put([CUBE.x, CUBE.z, 0], 1.5, 1.5, 1.4, (g) => { g.cyl(0, 0, 0, 0.78, 0.74, 0.3, DKW, 28); g.cyl(0, 0.3, 0, 0.68, 0.68, 0.03, GOLD, 28); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; g.ball(Math.sin(a) * 0.71, 0.34, -Math.cos(a) * 0.71, 0.05, 0.03, 0.05, GLOW, 8, 5); } });
  K.prop('cube', [CUBE.x, CUBE.z, 0], (g) => { g.box(0, 0, 0, 1, 1, 1, CH, { bev: 0.1, bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.23, 0.98, b * 0.23, 0.38, 0.05, 0.38, CH2, { bev: 0.04 }); g.box(0, 0.44, 0.505, 0.8, 0.1, 0.012, GOLD, { bottom: true }); face(g, 0.5, 0.52); }, { y: 0.34 });
  // הדלת לאולם: טבלת שוקולד שעולה למעלה
  K.prop('gate', [2.9, -6.98, 0], (g) => { g.box(0, 0, 0, 2.72, 2.8, 0.1, CH, { bottom: true }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) g.box(-0.99 + i * 0.66, 0.1 + j * 0.67, s * 0.06, 0.58, 0.58, 0.05, CH2, { bev: 0.02, bottom: true }); });
  K.sign({ x: 2.9, z: -6.84, y: 3.0, w: 2.5, h: 0.42, yaw: PI, text: 'אולם השוקולד', bg: '#33170b', fg: '#f6dcae' });
  K.prop('hintArrow', [0, -2, 0], (g) => { const c = m('flat', '#ffcf3a', { glow: 1 }); g.cyl(0, 0, 0, 0.01, 0.2, 0.26, c, 4); g.cyl(0, 0.26, 0, 0.08, 0.08, 0.3, c, 8); }, { y: 2 });
  smiles(K, 'shop');
}

export function hall(K, R, place) {
  realHall(K, R, place, { game: true });
  // עקבות שוקולד: מהדלת, בין הפס לשולחן, ועד הפינה שמאחורי הארגזים
  K.prop('prints', [0, 0, 0], (g) => {
    const P = [[2.9, -7.9], [3.7, -9.4], [3.6, -11.2], [2, -11.5], [-10.8, -11.4], [-11.7, -10.4], [-11.75, -8.4], [PEEK[0], PEEK[1]]]; let side = 1, left = 0.3;
    for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; let q = left; for (; q < L; q += 0.72) { side = -side; const x = ax + dx * q - dz * side * 0.17, z = az + dz * q + dx * side * 0.17; for (const [u, r] of [[0.11, 0.115], [0.0, 0.093], [-0.18, 0.083]]) g.cyl(x + dx * u, 0.006, z + dz * u, r, r, 0.012, WET, 12); } left = q - L; }
  });
  // שולחן התבניות, והמכבש שמעליו
  K.put([TABLE.x, TABLE.z, 0], 4.3, 1.15, 0.95, (g) => {
    g.box(0, 0, 0, 4.1, 0.84, 1.0, DKW, { front: m('slats', '#5a3018'), back: m('slats', '#5a3018') }); g.box(0, 0.84, 0, 4.3, 0.07, 1.15, m('marble', '#e9dcc6'), { bottom: true, bev: 0.015 });
    TABLE.xs.forEach((x) => { g.box(x, 0.91, 0, 0.9, 0.02, 0.72, C.steel, { bev: 0.005 }); g.box(x, 0.925, 0, 0.84, 0.008, 0.66, flat('#2a1208')); });
    for (const s of [-1, 1]) { g.box(s * 2.02, 0.9, 0.42, 0.14, 2.1, 0.14, RED, { bev: 0.02 }); } g.box(0, 2.95, 0.42, 4.3, 0.2, 0.24, RED, { bev: 0.03, bottom: true }); g.box(0, 3.15, 0.42, 1.4, 0.45, 0.6, RED, { bev: 0.06 });
  });
  TABLE.xs.forEach((x, i) => { K.put([TABLE.x + x, TABLE.z, 0], 0, 0, 0, (g) => bar3(g, SHAPES[i], 0.93, CREAM)); });
  K.prop('pick', [TABLE.x, TABLE.z, 0], (g) => { const c = m('flat', '#2fe06a', { glow: 1 }); for (const q of [-1, 1]) { g.box(0, 0, q * 0.4, 1.02, 0.06, 0.08, c); g.box(q * 0.47, 0, 0, 0.08, 0.06, 0.86, c); } }, { y: 0.92 });
  K.prop('press', [TABLE.x, TABLE.z, 0], (g) => { g.box(0, 0, 0, 3.9, 0.16, 0.85, C.steel, { bev: 0.03, bottom: true }); g.cyl(0, 0.16, 0.42, 0.13, 0.13, 2.0, C.steel, 14); for (const q of [-1.5, 1.5]) { g.cyl(q, 0.16, 0.42, 0.07, 0.07, 2.0, C.steel, 12); g.cyl(q, 0.14, 0.42, 0.13, 0.11, 0.1, RED, 12); } }, { y: 2.3 }); // תלוי על שלושה מוטות שעוברים דרך הקורה
  for (const [k, [x, z]] of Object.entries(MOLDS)) { stool(K, x, z); K.prop('mold_' + k, [x, z, 0], (g) => { g.box(0, 0, 0, 0.82, 0.05, 0.62, COP, { bev: 0.012, bottom: true }); bar3(g, k, 0.05, C.steel); for (const s of [-1, 1]) g.box(s * 0.44, 0.01, 0, 0.09, 0.03, 0.24, C.dark, { bottom: true }); }, { y: 0.63 }); }
  SHAPES.forEach((k, i) => K.prop('choc_' + k, [TABLE.x + TABLE.xs[i], TABLE.z, 0], (g) => bar3(g, k, 0, [CH, MILK, CH2, WHT][i]), { y: 0.95 }));
  K.sign({ x: 9.88, z: -11.6, y: 2.55, w: 1.5, h: 0.42, yaw: -PI / 2, text: 'האריזה', bg: '#a62a22', fg: '#f6dcae' });
  K.sign({ x: -12.4, z: -23.88, y: 2.5, w: 1.7, h: 0.42, yaw: PI, text: 'הצינורות', bg: '#7a3f1c', fg: '#f6dcae' });
  smiles(K, 'hall');
}

// פוסטר של המפעל: שני משולשים, מצויר בקוד. kind — car / bean / cube / milk
const poster = (K, x, z, yaw, kind, title, bg, o = {}) => K.sign({ x, z, y: o.y ?? 1.55, w: o.w || 1.35, h: o.h || 1.7, yaw, key: 'post-' + kind + title, px: 300, draw: (g, w, h) => {
  fill(g, w, h, bg); g.strokeStyle = '#d6a043'; g.lineWidth = w * 0.03; g.strokeRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94); const X = w / 2, Y = h * 0.42, r = w * 0.27, rr = (a, b, c, d, q, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(a, b, c, d, q); g.fill(); }, dot = (a, b, q, col) => { g.fillStyle = col; g.beginPath(); g.arc(a, b, q, 0, 7); g.fill(); };
  if (kind === 'cube') { rr(X - r, Y - r, r * 2, r * 2, r * 0.3, '#6d3a1c'); for (const s of [-1, 1]) { dot(X + s * r * 0.4, Y - r * 0.05, r * 0.24, '#fff'); dot(X + s * r * 0.36, Y, r * 0.12, '#1c0f08'); } g.strokeStyle = '#1c0f08'; g.lineWidth = r * 0.1; g.beginPath(); g.arc(X, Y + r * 0.2, r * 0.36, 0.3, 2.84); g.stroke(); }
  if (kind === 'car') { rr(X - r * 1.25, Y - r * 0.1, r * 2.5, r * 0.6, r * 0.2, '#6d3a1c'); rr(X - r * 0.7, Y - r * 0.6, r * 1.35, r * 0.7, r * 0.25, '#8a4c27'); for (const s of [-1, 1]) { dot(X + s * r * 0.75, Y + r * 0.52, r * 0.32, '#2a1208'); dot(X + s * r * 0.75, Y + r * 0.52, r * 0.13, '#d6a043'); } }
  if (kind === 'bean') for (const [a, b, t] of [[-0.55, -0.35, 0.5], [0.5, -0.15, -0.4], [-0.1, 0.6, 1.1]]) { g.save(); g.translate(X + a * r, Y + b * r); g.rotate(t); g.fillStyle = '#7d4526'; g.beginPath(); g.ellipse(0, 0, r * 0.7, r * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = '#3a1c0c'; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(-r * 0.6, 0); g.quadraticCurveTo(0, r * 0.2, r * 0.6, 0); g.stroke(); g.restore(); }
  txt(g, title, X, h * 0.82, h * 0.1, '#fff3d6', 'center', 900, w * 0.84); } });

// ---------- האריזה ----------
const arrow = (g, y, mt, k = 1) => { g.box(-0.1 * k, y, 0, 0.42 * k, 0.03, 0.15 * k, mt); for (let i = 0; i < 6; i++) { const q = i / 6; g.box((0.12 + q * 0.24) * k, y, 0, 0.045 * k, 0.03, (0.44 * (1 - q)) * k, mt); } }; // מצביע אל ‎+x
export function pack(K) {
  const N = NET, top = flat('#efe4cd');
  K.solid(17, -15.7, 11.4, 7.9, 0, 0.9);
  K.put([17, -15.7, 0], 0, 0, 0, (g) => { g.box(0, 0, 0, 11.4, 0.16, 7.9, DKW, { bev: 0.03, top: m('tile', '#7a4a2a') }); for (const s of [-1, 1]) { g.box(0, 0.16, s * 3.9, 11.4, 0.1, 0.06, GOLD); g.box(s * 5.66, 0.16, 0, 0.06, 0.1, 7.9, GOLD); } });
  const seg = (a, b, cut0 = 0.62, cut1 = 0.62) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) - cut0 - cut1, k = (cut0 + L / 2) / Math.hypot(dx, dz); K.put([a[0] + dx * k, a[1] + dz * k, Math.abs(dz) > 0.1 ? PI / 2 : 0], 0, 0, 0, (g) => belt(g, L, 0.8, N.y, GOLD, top)); };
  seg(N.start, N.nodes[0], -0.5); seg(N.nodes[0], N.nodes[1]); seg(N.nodes[1], N.nodes[2]); seg(N.nodes[2], N.nodes[3]); seg(N.nodes[0], [18.6, -12.6], 0.62, 0.75); seg(N.nodes[2], [21.3, -15.6], 0.62, 0.8); seg(N.nodes[3], [21.7, -18.6], 0.62, 0.55);
  // ראש ההזנה, הטרמפולינה, ארגז הנוצות והשער של הסוף
  K.put([N.start[0] - 0.3, N.start[1], 0], 0, 0, 0, (g) => { g.box(0, 0.16, 0, 0.9, 1.7, 1.1, RED, { bev: 0.08 }); g.box(0.46, 0.85, 0, 0.02, 0.6, 0.7, C.dark, { bottom: true }); g.box(0, 1.86, 0, 0.5, 0.3, 0.5, GOLD, { bev: 0.05 }); });
  K.put([18.6, -12.6, 0], 0, 0, 0, (g) => { g.cyl(0, 0.62, 0, 0.62, 0.62, 0.05, flat('#2a7fd0'), 24); g.cyl(0, 0.6, 0, 0.7, 0.7, 0.05, GOLD, 24, { noTop: true }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; g.rod([Math.cos(a) * 0.6, 0.16, Math.sin(a) * 0.6], [Math.cos(a) * 0.66, 0.62, Math.sin(a) * 0.66], 0.03, C.steel, 6); } });
  K.put([21.3, -15.6, 0], 0, 0, 0, (g) => { g.box(0, 0.16, 0, 1.1, 0.6, 1.1, m('wood', '#c79a62'), { bev: 0.02, noTop: true }); g.box(0, 0.5, 0, 1.0, 0.1, 1.0, CREAM); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.08 + (i % 7) * 0.06; g.ball(Math.cos(a) * r, 0.66 + (i % 4) * 0.05, Math.sin(a) * r, 0.13, 0.045, 0.06, i % 3 ? EYE : CREAM, 7, 4); } });
  K.put([21.7, -18.6, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(0, 0.16, s * 0.6, 0.3, 1.8, 0.14, flat('#2fa35a'), { bev: 0.03 }); g.box(0, 1.96, 0, 0.36, 0.34, 1.4, flat('#2fa35a'), { bev: 0.05, bottom: true }); g.box(0.1, 0.16, 0, 0.9, 0.5, 0.9, flat('#2fa35a'), { bev: 0.03 }); });
  K.prop('endStar', [21.7, -18.6, 0], (g) => g.ball(0, 0, 0, 0.17, 0.17, 0.17, GLOW, 12, 8), { y: 2.5 });
  K.prop('puff', [21.3, -15.6, 0], (g) => { for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 0.2 + (i % 5) * 0.12; g.ball(Math.cos(a) * r, (i % 6) * 0.16, Math.sin(a) * r, 0.12, 0.04, 0.06, EYE, 6, 4); } }, { y: 0.8 });
  N.nodes.forEach(([x, z], i) => {
    const c = flat(N.colors[i], 0.6); K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0, 0.16, 0, 0.36, 0.3, N.y - 0.2, C.dark, 16); });
    K.prop('turn' + i, [x, z, 0], (g) => { g.cyl(0, -0.06, 0, 0.58, 0.58, 0.08, c, 28, { bottom: true }); arrow(g, 0.022, EYE, 1.15); }, { y: N.y });
    const [dx, dz] = N.desk[i]; K.put([dx, dz, 0], 0.8, 0.6, 0.95, (g) => { g.box(0, 0, 0, 0.62, 0.74, 0.46, C.dark, { bev: 0.03 }); g.box(0, 0.74, 0, 0.8, 0.12, 0.6, c, { bev: 0.03, bottom: true }); });
    K.prop('knob' + i, [dx, dz, 0], (g) => { g.cyl(0, 0, 0, 0.26, 0.24, 0.05, EYE, 20); arrow(g, 0.05, c, 0.66); }, { y: 0.86 });
  });
  K.prop('parcel', [N.start[0], N.start[1], 0], (g) => { giftBox(g, 0, 0, 0, 0.52, 0.42, 0.52, CH2); face(g, 0.2, 0.2, -0.262); }, { y: N.y });
  // השורה של החבילות, ושלושת גלילי הנייר
  K.put([(ROW.x * 2 + ROW.dx * 8) / 2, ROW.z, 0], 6.6, 0.8, 1.0, (g) => belt(g, 6.5, 0.6, ROW.y, GOLD, top));
  ROW.seq.forEach((c, i) => { const x = ROW.x + ROW.dx * i, hole = ROW.open.includes(i); if (hole) K.prop('bare' + i, [x, ROW.z, 0], (g) => { g.box(0, 0, 0, 0.46, 0.36, 0.42, m('wood', '#d8b98a'), { bev: 0.01 }); g.box(0, 0.36, 0, 0.5, 0.02, 0.46, GLOW); }, { y: ROW.y }); K.prop('pk' + i, [x, ROW.z, 0], (g) => { g.box(0, 0, 0, 0.5, 0.4, 0.46, COLS[c], { bev: 0.015 }); g.box(0, 0, 0, 0.07, 0.406, 0.468, GOLD); g.ball(0, 0.43, 0, 0.1, 0.05, 0.06, GOLD, 8, 5); }, { y: ROW.y }); });
  ROW.rolls.forEach(([x, z], c) => K.put([x, z, 0], 0.9, 0.5, 0.95, (g) => { for (const s of [-1, 1]) g.box(s * 0.42, 0, 0, 0.07, 0.95, 0.4, DKW, { bev: 0.01 }); drum(g, 0, 0.72, 0, 0.27, 0.76, 'x', COLS[c], CREAM, 22); g.box(0, 0.2, 0.18, 0.7, 0.52, 0.015, COLS[c], { bottom: true }); }));
  // מכונת הזרוע
  const cw = CLAW.w; K.put([CLAW.x, CLAW.z, 0], cw + 0.2, 1.7, 2.7, (g) => { g.box(0, 0, 0, cw, 0.6, 1.6, RED, { bev: 0.03 }); g.box(0, 0.6, 0.02, cw - 0.1, 0.05, 1.5, CREAM); for (const x of [-cw / 2 + 0.05, cw / 2 - 0.05]) for (const z of [-0.75, 0.75]) g.box(x, 0.6, z, 0.1, 1.9, 0.1, GOLD); g.box(0, 2.5, 0, cw + 0.1, 0.34, 1.7, RED, { bev: 0.05, bottom: true }); g.box(0, 2.4, 0, cw - 0.2, 0.05, 0.08, C.steel, { bottom: true }); for (let i = 0; i < 9; i++) g.ball(-cw / 2 + 0.25 + i * (cw - 0.5) / 8, 2.67, 0.86, 0.06, 0.06, 0.04, GLOW, 8, 5); for (let i = 0; i < 40; i++) g.ball(-cw / 2 + 0.2 + ((i * 0.37) % (cw - 0.4)), 0.66, -0.5 + ((i * 0.61) % 1.2), 0.1, 0.06, 0.1, [CH, MILK, CH2, WHT][i % 4], 8, 5); });
  K.prop('claw', [CLAW.x, CLAW.z, 0], (g) => { g.box(0, 0.62, 0, 0.34, 0.12, 0.34, C.dark, { bev: 0.02 }); g.cyl(0, 0.16, 0, 0.03, 0.03, 0.5, C.steel, 8); g.cyl(0, 0.05, 0, 0.13, 0.13, 0.13, C.steel, 14, { bottom: true }); for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + 0.5; g.rod([Math.cos(a) * 0.1, 0.08, Math.sin(a) * 0.1], [Math.cos(a) * 0.24, -0.1, Math.sin(a) * 0.24], 0.025, GOLD, 6); g.rod([Math.cos(a) * 0.24, -0.1, Math.sin(a) * 0.24], [Math.cos(a) * 0.12, -0.26, Math.sin(a) * 0.12], 0.025, GOLD, 6); } }, { y: 1.78 });
  const it = { duck: (g) => { g.ball(0, 0.13, 0, 0.2, 0.13, 0.15, flat('#f7c91e', 0.7), 14, 8); g.ball(0.1, 0.32, 0.02, 0.11, 0.11, 0.11, flat('#f7c91e', 0.7), 12, 8); g.box(0.1, 0.28, 0.13, 0.1, 0.04, 0.09, flat('#f07a1a')); for (const s of [-1, 1]) g.ball(0.1 + s * 0.05, 0.36, 0.11, 0.02, 0.025, 0.015, PUP, 6, 4); },
    boot: (g) => { g.cyl(0, 0.08, -0.06, 0.12, 0.13, 0.36, flat('#2f7f5c', 0.7), 14); g.ball(0, 0.09, 0.08, 0.13, 0.1, 0.2, flat('#2f7f5c', 0.7), 12, 7); g.cyl(0, 0.42, -0.06, 0.145, 0.145, 0.05, WHT, 14); }, gift: (g) => giftBox(g, 0, 0, 0, 0.38, 0.32, 0.34, flat('#7a3fa0')),
    star: (g) => { g.cyl(0, 0, 0, 0.15, 0.15, 0.46, flat('#1d5fd0', 0.6), 20); for (const y of [-0.02, 0.44]) g.cyl(0, y, 0, 0.175, 0.175, 0.06, GOLD, 20); for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i / 5) * 2 * PI; g.rod([0, 0.24, 0.155], [Math.cos(a) * 0.15, 0.24 - Math.sin(a) * 0.15, 0.155], 0.036, GLOW, 6); } g.ball(0, 0.24, 0.155, 0.06, 0.06, 0.05, GLOW, 10, 6); }, ball: (g) => { g.ball(0, 0.2, 0, 0.2, 0.2, 0.2, flat('#e0357b', 0.8), 16, 10); g.ball(0, 0.2, 0, 0.205, 0.05, 0.205, WHT, 16, 6); } };
  CLAW.items.forEach(([k, x]) => K.prop('it_' + k, [x, CLAW.z, 0], it[k], { y: 0.68 }));
  K.sign({ x: 17, z: -8.12, y: 2.75, w: 5.2, h: 0.66, yaw: 0, text: 'אריזה · לסובב חצים, לא להתווכח עם המסוע', bg: '#33170b', fg: '#f6dcae' });
  K.sign({ x: CLAW.x, z: CLAW.z + 0.87, y: 0.34, w: 2.6, h: 0.32, yaw: PI, text: 'תופסים? לוקחים!', bg: '#a62a22', fg: '#ffe9a8' });
  poster(K, 10.12, -14.0, PI / 2, 'cube', 'עוטפים עם חיוך', '#7a2a20'); poster(K, 10.12, -17.2, PI / 2, 'car', 'משלוח מהיר', '#274a7a'); poster(K, 10.12, -20.4, PI / 2, 'bean', 'פולים טריים', '#2f6a48');
  smiles(K, 'pack');
}

// ---------- הצינורות ----------
export function pipes(K) {
  const T = TAPS, z0 = -35.86;
  T.x.forEach((x, i) => { // כל צינור במסלול משלו: עולה מהברז, הולך לצד, ועולה אל המקום שלו
    const dx = T.dest[T.map[i]], z = z0 + 0.16 + i * 0.17, y = T.lane[i], up = T.map[i] === 'funnel' ? T.funnelY + 0.35 : T.up, r = 0.075;
    K.put([0, 0, 0], 0, 0, 0, (g) => { const mt = i % 2 ? m('metal', '#e2a24a', { gloss: 0.85 }) : COP; g.rod([x, 0.9, z], [x, y, z], r, mt, 12); g.rod([x, y, z], [dx, y, z], r, mt, 12); g.rod([dx, y, z], [dx, up, z], r, mt, 12); for (const [a, b] of [[x, y], [dx, y], [dx, up]]) g.ball(a, b, z, r * 1.35, r * 1.35, r * 1.35, GOLD, 12, 8); });
    K.put([x, -35.35, 0], 0.7, 0.55, 1.0, (g) => { g.box(0, 0, 0, 0.5, 0.8, 0.4, m('tile', '#f3e3c0'), { bev: 0.02 }); g.box(0, 0.8, 0, 0.58, 0.05, 0.46, GOLD, { bottom: true }); g.rod([0, 0.85, 0], [0, 1.02, 0], 0.05, GOLD, 10); g.rod([0, 0.98, -0.1], [0, 0.98, z + 35.35], 0.05, GOLD, 10); });
    K.prop('tap' + i, [x, -35.35, 0], (g) => { drum(g, 0, 0, 0, 0.05, 0.06, 'z', GOLD, GOLD, 10); for (let k = 0; k < 4; k++) { const a = (k * PI) / 2; g.rod([0, 0, 0.02], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.02], 0.03, RED, 8); g.ball(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.02, 0.05, 0.05, 0.05, RED, 8, 6); } }, { y: 1.1 });
  });
  const at = (k, y, f) => K.put([T.dest[k], -35.3, 0], 0, 0, 0, (g) => f(g, y));
  at('horn', T.up, (g, y) => { g.rod([0, y, -0.4], [0, y, 0.0], 0.08, GOLD, 12); for (let i = 0; i < 6; i++) { const r = 0.08 + i * i * 0.013; drum(g, 0, y, 0.05 + i * 0.09, r, 0.09, 'z', GOLD, CH, 20); } });
  at('bubbles', T.up, (g, y) => { g.box(0, y - 0.1, -0.1, 0.5, 0.4, 0.5, flat('#5ab0d8', 0.6), { bev: 0.05, bottom: true }); g.cyl(0, y + 0.3, 0.05, 0.18, 0.12, 0.12, GOLD, 16, { noTop: true }); });
  at('shower', T.up, (g, y) => { g.rod([0, y, -0.3], [0, y, 0.35], 0.06, COP, 10); g.cyl(0, y - 0.2, 0.35, 0.2, 0.07, 0.18, C.steel, 18, { bottom: true }); });
  K.put([T.dest.shower, -34.4, 0], 0.8, 0.8, 0.5, (g) => { g.cyl(0, 0, 0, 0.42, 0.4, 0.42, EYE, 22, { noTop: true }); g.cyl(0, 0.34, 0, 0.38, 0.38, 0.01, flat('#7cc4e8', 0.8), 22); });
  K.prop('ducky', [T.dest.shower, -34.4, 2.6], (g) => { const y = flat('#f7c91e', 0.7); g.ball(0, 0.1, 0, 0.16, 0.12, 0.2, y, 14, 8); g.ball(0, 0.28, -0.1, 0.1, 0.1, 0.1, y, 12, 8); g.box(0, 0.24, -0.21, 0.09, 0.035, 0.08, flat('#f07a1a')); for (const s of [-1, 1]) g.ball(s * 0.05, 0.31, -0.18, 0.02, 0.025, 0.015, PUP, 6, 4); }, { y: 0.34 });
  K.put([T.dest.funnel, -35.2, 0], 0, 0, 0, (g) => { const f = T.funnelY; g.cyl(0, f, 0, 0.12, 0.62, 0.55, COP, 24, { noTop: true, bottom: true }); g.cyl(0, f + 0.51, 0, 0.6, 0.6, 0.02, CH, 24); g.cyl(0, f + 0.47, 0, 0.65, 0.65, 0.08, GOLD, 24, { noTop: true }); });
  const pr = (id, x, z, f, o) => K.prop(id, [x, z, 0], f, o);
  pr('jet', T.dest.funnel, -35.2, (g) => g.cyl(0, 0, 0, 0.16, 0.1, T.funnelY, CH, 14), { y: 0 }); pr('water', T.dest.shower, -34.95, (g) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; g.rod([Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12 + 0.3], [Math.cos(a) * 0.1, T.up - 0.65, Math.sin(a) * 0.1], 0.015, flat('#a8dcf4', 0.8), 5); } }, { y: 0.45 });
  for (let i = 0; i < 6; i++) pr('bub' + i, T.dest.bubbles, -35.1, (g) => { g.ball(0, 0, 0, 0.13 + (i % 3) * 0.05, 0.13 + (i % 3) * 0.05, 0.13 + (i % 3) * 0.05, m('flat', '#d4f1ff', { gloss: 1, glow: 0.25 }), 14, 9); }, { y: T.up + 0.3 });
  // הבריכה: אגן, השוקולד שמתפשט, והעוגיות
  const px0 = -6.95, px1 = -1.35; K.put([(px0 + px1) / 2, -30, 0], 0, 0, 0, (g) => { const w = px1 - px0; g.flat(-w / 2, -5.9, w / 2, 5.9, 0.006, m('tile', '#e9d6b2'), true); for (const s of [-1, 1]) for (const [a, b] of [[-5.9, -2.45], [2.45, 5.9]]) g.box(s * w / 2, 0, (a + b) / 2, 0.16, 0.22, b - a, GOLD, { bev: 0.04 }); });
  K.prop('flood', [px0 + 0.4, -30, 0], (g) => { g.flat(0, -5.85, px1 - px0 - 0.5, 5.85, 0, CH, true); for (let i = 0; i < 22; i++) g.ball(0.3 + ((i * 1.37) % 4.6), 0.0, -5.4 + ((i * 2.31) % 10.8), 0.34, 0.012, 0.2, CH2, 12, 4); }, { y: 0.02 });
  HOP.x.forEach((x, r) => HOP.z.forEach((z, l) => K.prop(`ck${r}${l}`, [x, z, 0], (g) => { const c = COLS[HOP.rows[r][l]]; g.cyl(0, 0, 0, 0.47, 0.44, 0.07, m('flat', '#d9a561', { gloss: 0.2 }), 24); g.cyl(0, 0.07, 0, 0.37, 0.35, 0.02, c, 24); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.ball(Math.cos(a) * 0.2, 0.095, Math.sin(a) * 0.2, 0.04, 0.02, 0.04, EYE, 7, 4); } }, { y: 0.03 })));
  K.prop('bridge', [(px0 + px1) / 2, -30, 0], (g) => { g.box(0, 0, 0, px1 - px0 + 0.5, 0.05, 1.5, m('flat', '#d99a4a', { gloss: 0.25 }), { bev: 0.015 }); for (let i = 0; i < 16; i++) g.box(-2.85 + i * 0.38, 0.05, 0, 0.05, 0.02, 1.44, flat('#b87a34')); for (const q of [-0.5, 0, 0.5]) g.box(0, 0.05, q, px1 - px0 + 0.4, 0.02, 0.05, flat('#b87a34')); }, { y: 0.02 });
  K.sign({ x: -0.12, z: -30, y: 2.5, w: 5.4, h: 1.08, yaw: -PI / 2, px: 900, key: 'hop-seq', draw: (g, w, h) => { fill(g, w, h, '#fff3d6'); for (let i = 0; i < 5; i++) { const x = w * (0.9 - i * 0.2), y = h * 0.52, r = h * 0.34; g.fillStyle = '#c98a45'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = WRAPS[HOP.seq[i]][1]; g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.fill(); txt(g, String(i + 1), x, y + h * 0.02, h * 0.42, '#fff', 'center', 900); } } });
  K.sign({ x: -12.4, z: -24.12, y: 2.7, w: 3.4, h: 0.5, yaw: 0, text: 'ברז אחד נכון. שלושה מצחיקים.', bg: '#7a3f1c', fg: '#f6dcae' });
  smiles(K, 'pipes');
}

// ---------- הדוד הגדול ----------
export function boiler(K) {
  const B = BOIL, r = B.r, box = (x, z, w, d, h) => K.solid(x, z, w, d, 0, h);
  box(B.x, B.z, 7.4, 6.4, 7);
  K.put([B.x, B.z, 0], 0, 0, 0, (g) => {
    g.cyl(0, 0, 0, r + 0.5, r + 0.3, 0.55, m('stone', '#9d8a74'), 36); g.cyl(0, 0.55, 0, r, r + 0.15, 0.5, C.dark, 36);
    for (const y of [1.0, 4.95]) g.cyl(0, y, 0, r + 0.12, r + 0.12, 0.2, GOLD, 40, { noTop: true, bottom: true });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; for (const y of [1.1, 5.05]) g.ball(Math.cos(a) * (r + 0.13), y, Math.sin(a) * (r + 0.13), 0.07, 0.07, 0.07, COP, 7, 5); }
    for (const s of [-1, 1]) { g.rod([s * r * 0.9, 2.6, 0.4], [s * (r + 1.6), 3.4, 0.2], 0.24, COP, 14); g.rod([s * (r + 1.6), 3.4, 0.2], [s * (r + 1.9), 8.6, -1.2], 0.24, COP, 14); g.ball(s * (r + 1.6), 3.4, 0.2, 0.34, 0.34, 0.34, GOLD, 14, 9); }
  });
  K.prop('body', [B.x, B.z, 0], (g) => { g.cyl(0, 0, 0, r + 0.02, r + 0.02, 4.0, COP, 48, { noTop: true }); g.ball(0, 4.0, 0, r, 1.55, r, COP, 40, 14); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; g.rod([Math.cos(a) * (r + 0.02), 0, Math.sin(a) * (r + 0.02)], [Math.cos(a) * (r + 0.02), 4.0, Math.sin(a) * (r + 0.02)], 0.035, GOLD, 6); } }, { y: 1.05 });
  const fz = B.z + r; // קו הפנים
  for (const s of [-1, 1]) {
    K.prop(s < 0 ? 'eyeL' : 'eyeR', [B.x + s * 1.05, fz - 0.12, 0], (g) => { g.ball(0, 0, 0, 0.62, 0.7, 0.36, EYE, 22, 14); g.ball(0, 0, 0.02, 0.7, 0.78, 0.26, GOLD, 22, 14); }, { y: 4.15 });
    K.prop(s < 0 ? 'pupL' : 'pupR', [B.x + s * 1.0, fz + 0.22, 0], (g) => { g.ball(0, 0, 0, 0.24, 0.3, 0.1, PUP, 16, 10); g.ball(0.08, 0.12, 0.07, 0.07, 0.08, 0.05, EYE, 8, 6); }, { y: 4.1 });
    K.prop(s < 0 ? 'lidL' : 'lidR', [B.x + s * 1.05, fz - 0.1, 0], (g) => { g.ball(0, 0, 0, 0.7, 0.76, 0.46, flat('#b3622f', 0.7), 22, 14); g.box(0, -0.12, 0.44, 0.9, 0.05, 0.06, CH, { bottom: true, bev: 0.01 }); for (let i = 0; i < 5; i++) g.rod([-0.36 + i * 0.18, -0.12, 0.44], [-0.42 + i * 0.21, -0.27, 0.54], 0.02, CH, 5); }, { y: 4.15 });
    K.prop(s < 0 ? 'browL' : 'browR', [B.x + s * 1.05, fz + 0.1, 0], (g) => { for (let i = 0; i < 6; i++) g.ball(-0.5 + i * 0.2, Math.sin((i / 5) * PI) * 0.12, 0, 0.17, 0.13, 0.14, CH, 9, 6); }, { y: 5.1 });
  }
  K.prop('nose', [B.nose[0], B.nose[2], 0], (g) => { g.ball(0, 0, 0, 0.5, 0.46, 0.5, flat('#e8703c', 0.8), 22, 14); for (const s of [-1, 1]) g.ball(s * 0.2, -0.3, 0.26, 0.09, 0.08, 0.09, PUP, 10, 6); }, { y: B.nose[1] });
  K.prop('mouth', [B.x, fz + 0.02, 0], (g) => { g.ball(0, 0, 0, 0.95, 0.42, 0.18, PUP, 24, 12); g.ball(0, -0.12, 0.08, 0.6, 0.2, 0.12, flat('#c9485a', 0.6), 18, 8); }, { y: 1.75 });
  K.put([B.x, fz + 0.12, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const q = i / 7; g.ball(s * (0.18 + q * 1.35), 2.38 + Math.sin(q * 2.6) * 0.12 - q * 0.1, 0.06 - q * 0.12, 0.24 - q * 0.08, 0.2 - q * 0.08, 0.17, CH, 10, 7); } }); // שפם
  K.prop('hat', [B.x, B.z, 0], (g) => { g.cyl(0, 0, 0, 0.95, 0.9, 0.3, GOLD, 30, { bottom: true }); g.cyl(0, 0.3, 0, 0.72, 0.5, 0.75, COP, 28); g.ball(0, 1.14, 0, 0.2, 0.2, 0.2, GOLD, 14, 9); }, { y: 6.5 });
  K.prop('snot', [B.nose[0] + 0.25, B.nose[2] + 0.5, 0], (g) => g.ball(0, 0, 0, 0.5, 0.5, 0.5, m('flat', '#c98a55', { gloss: 1 }), 20, 12), { y: B.nose[1] - 0.35 });
  for (let i = 0; i < 3; i++) { K.put([B.x - 0.9 + i * 0.9, fz + 0.16, 0], 0, 0, 0, (g) => { g.box(0, 1.02, 0, 0.5, 0.24, 0.1, C.dark, { bev: 0.02, bottom: true }); }); K.prop('lamp' + i, [B.x - 0.9 + i * 0.9, fz + 0.24, 0], (g) => g.ball(0, 0, 0, 0.1, 0.1, 0.06, m('flat', '#58e07e', { glow: 1 }), 12, 8), { y: 1.14 }); }
  // גלגלי ענק על הקיר, שמתחילים להסתובב כשהוא מתעורר
  for (const [i, x, y, R0, c] of [[0, 3.1, 5.4, 1.5, GOLD], [1, 17.0, 5.7, 1.7, COP], [2, 5.3, 6.9, 0.85, COP]]) K.prop('gear' + i, [x, -43.75, 0], (g) => { drum(g, 0, 0, 0, R0, 0.16, 'z', c, c, 30); drum(g, 0, 0, 0.12, R0 * 0.3, 0.14, 'z', C.dark, C.dark, 16); for (let k = 0; k < 14; k++) { const a = (k / 14) * 2 * PI; g.ball(Math.cos(a) * (R0 + 0.08), Math.sin(a) * (R0 + 0.08), 0, 0.17, 0.17, 0.12, c, 8, 6); } for (let k = 0; k < 5; k++) { const a = (k / 5) * 2 * PI; g.rod([Math.cos(a) * R0 * 0.3, Math.sin(a) * R0 * 0.3, 0.1], [Math.cos(a) * R0 * 0.88, Math.sin(a) * R0 * 0.88, 0.1], 0.07, CH, 6); } }, { y });
  // הדברים שעל המדפים
  const F = {
    cocoa: (g) => { sack(g, 0, -0.02, 0, m('fabric', '#b99562'), 1); g.ball(0, 0.32, 0.2, 0.12, 0.16, 0.05, CH2, 12, 8); }, milk: (g) => { g.cyl(0, 0, 0, 0.2, 0.2, 0.4, C.steel, 18); g.cyl(0, 0.4, 0, 0.2, 0.11, 0.12, C.steel, 18); g.cyl(0, 0.52, 0, 0.14, 0.14, 0.05, C.steel, 18); g.box(0, 0.12, 0.2, 0.2, 0.18, 0.02, EYE, { bottom: true }); },
    honey: (g) => { g.cyl(0, 0, 0, 0.2, 0.22, 0.34, m('flat', '#f0a51c', { gloss: 0.9, glow: 0.15 }), 20); g.cyl(0, 0.34, 0, 0.23, 0.23, 0.07, m('wood', '#c79a62'), 20); g.box(0, 0.1, 0.21, 0.22, 0.14, 0.02, CREAM, { bottom: true }); }, pickle: (g) => { g.ball(0, 0.34, 0, 0.13, 0.34, 0.13, flat('#5a9a3a', 0.6), 14, 12); for (let i = 0; i < 12; i++) { const a = i * 2.4; g.ball(Math.cos(a) * 0.12, 0.12 + i * 0.038, Math.sin(a) * 0.12, 0.025, 0.025, 0.025, flat('#7cbc52'), 6, 4); } },
    shoe: (g) => { const b = flat('#2a62c8'); g.box(0, 0, 0, 0.6, 0.06, 0.24, WHT, { bev: 0.015 }); g.ball(0.16, 0.1, 0, 0.15, 0.1, 0.115, b, 14, 8); g.box(-0.06, 0.05, 0, 0.36, 0.15, 0.22, b, { bev: 0.04 }); g.cyl(-0.16, 0.14, 0, 0.115, 0.11, 0.2, b, 16); g.cyl(-0.16, 0.335, 0, 0.085, 0.085, 0.01, PUP, 14); for (let i = 0; i < 3; i++) g.box(0.0 + i * 0.055, 0.2 - i * 0.012, 0, 0.022, 0.02, 0.15, EYE); }, broc: (g) => { g.cyl(0, 0, 0, 0.08, 0.1, 0.26, flat('#a8cc7a'), 12); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? 0.14 : 0; g.ball(Math.cos(a) * q, 0.36 + (i % 3) * 0.05, Math.sin(a) * q, 0.13, 0.12, 0.13, flat('#3f8a34'), 9, 6); } },
  };
  FOOD.forEach(([k, x, z]) => { stool(K, x, z, 0.72, 0.7); K.prop('fd_' + k, [x, z, 0], F[k], { y: 0.73 }); });
  stool(K, FEATHER[0], FEATHER[1], 0.5, 0.6);
  K.prop('feather', [FEATHER[0], FEATHER[1], 0], (g) => { g.rod([0, 0, 0], [0, 2.1, 0], 0.025, WHT, 6); for (let i = 0; i < 15; i++) { const y = 0.6 + i * 0.105, w = 0.1 + Math.sin(((i + 1) / 16) * PI) * 0.24; for (const s of [-1, 1]) g.ball(s * w * 0.55, y + w * 0.3, 0, w * 0.6, 0.075, 0.03, i % 2 ? flat('#e0357b') : flat('#f06aa0'), 9, 5); } }, { y: 0.5 });
  // לוח המתכון על הקיר המזרחי, וגיבובי קופסאות
  K.tv([19.9, -31.5, -PI / 2], { w: 4.4, h: 2.9, y: 1.5, id: 'board', px: 900, fps: 0.5, draw: recipeArt });
  K.sign({ x: 19.84, z: -31.5, y: 4.62, w: 3.4, h: 0.5, yaw: -PI / 2, text: 'המתכון של סבא', bg: '#33170b', fg: '#f6dcae' });
  for (const [x, z, c] of [[1.2, -35.5, RED], [1.2, -37.0, flat('#1d3a78')], [18.6, -26.2, flat('#1f5b3f')]]) K.put([x, z, 0], 1.2, 1.1, 1.3, (g) => { for (let k = 0; k < 4; k++) giftBox(g, (k % 2 ? 0.3 : -0.3), k > 1 ? 0.6 : 0, k % 2 ? 0.1 : -0.1, 0.56, 0.58, 0.8, c); });
  K.prop('gcube', [B.x, fz + 0.6, PI], (g) => { g.box(0, 0, 0, 1.1, 1.1, 1.1, m('metal', '#ffc94a', { gloss: 1 }), { bev: 0.12, bottom: true }); face(g, 0.55, 0.56); }, { y: 0 });
  K.prop('bits', [B.x, fz + 1.2, 0], (g) => { for (let i = 0; i < 60; i++) { const a = i * 2.4, q = 0.4 + (i % 11) * 0.42; g.box(Math.cos(a) * q, Math.sin(i * 1.7) * 1.8, Math.sin(a) * q * 0.8, 0.13, 0.08, 0.1, [CH, MILK, WHT, GOLD, CH2][i % 5], { bottom: true }); } }, { y: 3 });
  for (const [z, k, t, c] of [[-26.6, 'bean', 'קקאו מהיער', '#7a2a20'], [-34.6, 'cube', 'קובייה ביום', '#274a7a'], [-38.6, 'car', 'עד הבית', '#2f6a48']]) poster(K, 0.12, z, PI / 2, k, t, c, { w: 2, h: 2.5, y: 2.5 });
  K.put([0, 0, 0], 0, 0, 0, (g) => { for (const y of [6.9, 7.5]) { g.rod([0.35, y, -24.4], [0.35, y, -43.6], 0.13, COP, 10); g.rod([19.65, y, -24.4], [19.65, y, -43.6], 0.13, GOLD, 10); } });
  smiles(K, 'boiler');
}

/** המתכון: שמונה חתיכות של ציור אחד. חתיכה שעוד לא נמצאה — ריבוע עם סימן שאלה */
export function recipeArt(g, w, h, t, R) {
  void t; const S = R && R.choco && R.choco.S, n = S ? R.choco.pieces() : 8; fill(g, w, h, '#f3e2bd'); g.strokeStyle = '#a5743a'; g.lineWidth = w * 0.008; g.strokeRect(w * 0.015, h * 0.022, w * 0.97, h * 0.956);
  const ic = (k, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 0.06; if (k === 'cocoa') { g.fillStyle = '#b99562'; g.beginPath(); g.ellipse(0, 0.12, 0.62, 0.72, 0, 0, 7); g.fill(); g.fillRect(-0.18, -0.86, 0.36, 0.3); g.fillStyle = '#6d3a1c'; g.beginPath(); g.ellipse(0, 0.14, 0.26, 0.38, 0.5, 0, 7); g.fill(); } if (k === 'milk') { g.fillStyle = '#aeb8be'; g.beginPath(); g.roundRect(-0.46, -0.4, 0.92, 1.24, 0.1); g.fill(); g.beginPath(); g.moveTo(-0.46, -0.36); g.lineTo(-0.24, -0.7); g.lineTo(0.24, -0.7); g.lineTo(0.46, -0.36); g.fill(); g.fillRect(-0.32, -0.86, 0.64, 0.18); g.fillStyle = '#fff'; g.fillRect(-0.3, 0, 0.6, 0.46); } if (k === 'honey') { g.fillStyle = '#f0a51c'; g.beginPath(); g.roundRect(-0.56, -0.46, 1.12, 1.28, 0.22); g.fill(); g.fillStyle = '#c79a62'; g.fillRect(-0.6, -0.72, 1.2, 0.28); g.fillStyle = '#f6ead0'; g.fillRect(-0.4, 0.02, 0.8, 0.42); } g.restore(); };
  txt(g, 'קוביית הזהב', w / 2, h * 0.13, h * 0.12, '#4e2611', 'center', 900);
  ic('cocoa', w * 0.82, h * 0.42, h * 0.15); ic('milk', w * 0.5, h * 0.42, h * 0.15); ic('honey', w * 0.18, h * 0.42, h * 0.15); for (const x of [0.66, 0.34]) txt(g, '+', w * x, h * 0.42, h * 0.15, '#4e2611', 'center', 900);
  txt(g, 'לתת לדוד לאכול. ואז:', w / 2, h * 0.7, h * 0.09, '#4e2611', 'center', 700); txt(g, 'לדגדג באף!', w / 2, h * 0.86, h * 0.13, '#b3271c', 'center', 900);
  for (let i = 0; i < 8; i++) { const x = w * (0.75 - (i % 4) * 0.25), y = i < 4 ? 0 : h / 2; if (i < n) { g.strokeStyle = 'rgba(120,80,40,.35)'; g.lineWidth = 2; g.strokeRect(x, y, w / 4, h / 2); continue; } g.fillStyle = '#5a3018'; g.fillRect(x, y, w / 4, h / 2); g.strokeStyle = '#d6a043'; g.lineWidth = 4; g.strokeRect(x + 3, y + 3, w / 4 - 6, h / 2 - 6); txt(g, '?', x + w / 8, y + h / 4, h * 0.24, '#d6a043', 'center', 900); }
}
export const furnish = { shop, hall, pack, pipes, boiler };

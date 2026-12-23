// המרינה — מועדון הסירות של קפטן נחום (docs/v2/inside_towers.md, סעיף 7).
// הרציף שמעבר לקיר הזכוכית (z=-12) הוא חלק מהחדר: מחסום שקוף מפריד, והים שברקע מצויר חי לפי שעת המשחק.
// אין כאן מכירה או השכרה: "הדולפין" נמכרת רק בסיפור (m19), ונחום מספר עליה.
import { m } from './kit_mat.js';
import { SEA_POLY, ISLAND_POLY } from '../../../shared/terrain.js';
import looks from '../../../../data/story/npc_looks.json';

const NAVY = '#14405a';
const WOOD = m('veneer', '#8a5a33', { gloss: 0.3 }), DARKW = m('veneer', '#5a3820', { gloss: 0.25 }), LIGHTW = m('veneer', '#c79a63', { gloss: 0.3 }), BRASS = m('metal', '#c9a24a', { gloss: 0.9 });
const WHITE = m('flat', '#f4f1e8'), RED = m('flat', '#c8372d'), BLUE = m('flat', '#1f6f9a'), BLACK = m('flat', '#1a1d21'), ROPE = m('fabric', '#cdb27a'), IRON = m('metal', '#3d454c', { gloss: 0.5 });

const rtl = (g, size, color, w = 800) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${w} ${size}px "Rubik","Assistant",Arial,sans-serif`; g.fillStyle = color; };

// ---------- מפת הים ----------
const VIEW = { x0: -150, x1: 1750, z0: 700, z1: 3050 };
function chart(g, w, h, wreck) {
  const k = Math.min(w / (VIEW.x1 - VIEW.x0), h / (VIEW.z1 - VIEW.z0)), ox = (w - (VIEW.x1 - VIEW.x0) * k) / 2, oy = (h - (VIEW.z1 - VIEW.z0) * k) / 2;
  const X = (x) => ox + (x - VIEW.x0) * k, Y = (z) => oy + (z - VIEW.z0) * k;
  const poly = (p, c) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = Math.max(1.5, h * 0.005); g.stroke(); };
  g.fillStyle = '#e7d3a4'; g.fillRect(0, 0, w, h);
  g.save(); g.beginPath(); g.rect(h * 0.02, h * 0.02, w - h * 0.04, h * 0.96); g.clip();
  poly(SEA_POLY, '#9cc4cf'); poly(ISLAND_POLY, '#d8c488');
  g.strokeStyle = 'rgba(40,90,110,.28)'; g.lineWidth = 1; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((w * i) / 8, 0); g.lineTo((w * i) / 8, h); g.moveTo(0, (h * i) / 8); g.lineTo(w, (h * i) / 8); g.stroke(); }
  const mark = (x, z, t, dy = 0.04, c = '#3d2e18') => { g.fillStyle = c; g.beginPath(); g.arc(X(x), Y(z), h * 0.012, 0, 6.3); g.fill(); rtl(g, h * 0.045, c, 800); g.fillText(t, X(x), Y(z) + h * dy); };
  mark(975, 1180, 'המרינה', -0.04, '#8c2f2a'); mark(207, 2050, 'המגדלור'); mark(511, 1851, 'נמל הדייגים', -0.035); mark(1000, 2800, 'הנמל');
  if (wreck) { const x = X(wreck[0]), y = Y(wreck[1]), r = h * 0.032; g.strokeStyle = '#c0281c'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); g.lineWidth = h * 0.006; g.beginPath(); g.arc(x, y, r * 2, 0, 6.3); g.stroke(); rtl(g, h * 0.052, '#c0281c', 900); g.fillText('"הנשר"', x, y + r * 3.3); }
  g.restore();
  // שושנת רוחות
  const cx = w * 0.88, cy = h * 0.16, R = h * 0.09;
  g.fillStyle = '#7a5a2a'; for (let i = 0; i < 4; i++) { g.save(); g.translate(cx, cy); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(0, -R); g.lineTo(R * 0.18, 0); g.lineTo(-R * 0.18, 0); g.fill(); g.restore(); }
  rtl(g, h * 0.045, '#7a5a2a', 900); g.fillText('צ', cx, cy - R * 1.3);
  g.strokeStyle = '#6b4a2a'; g.lineWidth = h * 0.02; g.strokeRect(h * 0.012, h * 0.012, w - h * 0.024, h - h * 0.024);
}

// ---------- הנוף מהרציף ----------
const lerp = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (a) => `rgb(${a[0]},${a[1]},${a[2]})`;
const view = (side) => (g, w, h, t, R) => {
  const tod = R && R.tod ? R.tod() : 12, night = tod < 5.6 || tod > 19.6 ? 1 : tod < 7 ? (7 - tod) / 1.4 : tod > 18.2 ? (tod - 18.2) / 1.4 : 0;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.55); sky.addColorStop(0, rgb(lerp([82, 148, 200], [8, 14, 36], night))); sky.addColorStop(1, rgb(lerp([190, 210, 214], [34, 44, 78], night))); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  if (night > 0.5) { g.fillStyle = '#e8eef8'; for (let i = 0; i < 40; i++) g.fillRect((i * 137) % w, (i * 53) % (h * 0.42), 2, 2); }
  const hz = h * 0.52;
  g.fillStyle = rgb(lerp([30, 100, 128], [8, 24, 46], night)); g.fillRect(0, hz, w, h - hz);
  g.strokeStyle = night > 0.5 ? 'rgba(180,200,255,.25)' : 'rgba(255,255,255,.45)'; g.lineWidth = 2;
  for (let i = 0; i < 46; i++) { const y = hz + 6 + ((i * 29) % (h - hz - 8)), x = (((i * 173 + t * (8 + (i % 5) * 4)) % (w + 60)) + w + 60) % (w + 60) - 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + (i % 4) * 6, y); g.stroke(); }
  if (side === 0) {
    // האי והמגדלור באופק, ושתי סירות מפרש
    g.fillStyle = rgb(lerp([96, 120, 96], [16, 22, 34], night)); g.beginPath(); g.moveTo(w * 0.54, hz); g.quadraticCurveTo(w * 0.66, hz - h * 0.2, w * 0.8, hz); g.fill();
    g.fillStyle = rgb(lerp([236, 232, 220], [70, 74, 92], night)); g.fillRect(w * 0.69, hz - h * 0.34, w * 0.008, h * 0.22);
    let lit = false; try { lit = !!(R && R.api('missions') && R.api('missions').isDone('m30')); } catch { /* */ }
    g.fillStyle = lit && night > 0.3 ? '#ffe58a' : '#8c2f2a'; g.fillRect(w * 0.688, hz - h * 0.38, w * 0.012, h * 0.05);
    for (const [p, s, v] of [[0.12, 1, 7], [0.4, 0.7, 4]]) { const x = ((w * p + t * v) % (w * 1.1)) - w * 0.03, y = hz + h * 0.1 * s; g.fillStyle = rgb(lerp([244, 240, 228], [80, 90, 110], night)); g.beginPath(); g.moveTo(x, y - h * 0.26 * s); g.lineTo(x, y); g.lineTo(x + h * 0.18 * s, y); g.fill(); g.beginPath(); g.moveTo(x - 3, y - h * 0.22 * s); g.lineTo(x - 3, y); g.lineTo(x - h * 0.12 * s, y); g.fill(); g.fillStyle = '#6b2f22'; g.fillRect(x - h * 0.16 * s, y, h * 0.38 * s, h * 0.05 * s); }
  }
  // שובר הגלים
  g.fillStyle = rgb(lerp([122, 118, 108], [26, 28, 34], night)); for (let i = 0; i * 26 < w * (side ? 1 : 0.3); i++) { g.beginPath(); g.ellipse(i * 26 + 8, hz + h * 0.04, 18, h * 0.05 + (i % 3) * 3, 0, 0, 6.3); g.fill(); }
  if (night < 0.7) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const x = (((i * w * 0.37 + t * 22) % (w + 40)) + w + 40) % (w + 40) - 20, y = h * (0.14 + i * 0.08) + Math.sin(t * 2 + i) * 4, f = Math.sin(t * 5 + i * 2) * 4; g.beginPath(); g.moveTo(x - 11, y - f); g.quadraticCurveTo(x - 4, y - 6, x, y); g.quadraticCurveTo(x + 4, y - 6, x + 11, y - f); g.stroke(); } }
};

// ---------- חפצים ----------
/** גלגל הצלה על קיר, במישור x-y המקומי */
function buoy(g, x, y, z, R = 0.34, a = RED) {
  const n = 16, p = (i) => [x + Math.cos((i / n) * 6.283) * R, y + Math.sin((i / n) * 6.283) * R, z];
  for (let i = 0; i < n; i++) g.rod(p(i), p(i + 1), 0.075, (i >> 1) % 2 ? WHITE : a, 8);
  for (let i = 0; i < 4; i++) g.rod(p(i * 4 + 1), p(i * 4 + 3), 0.082, ROPE, 8);
}
/** סירה: אורך L לאורך x, גוף בצבע c; mast — תורן ומפרש; motor — מנוע חוץ */
function boat(g, L, c, o = {}) {
  const W = L * 0.36, y = o.y || 0;
  g.ball(0, y + L * 0.1, 0, L / 2, L * 0.13, W / 2, c, 16, 8);
  g.box(-L * 0.04, y + L * 0.13, 0, L * 0.82, L * 0.03, W * 0.86, o.deck || LIGHTW, { bev: L * 0.012, bottom: true });
  g.box(-L * 0.04, y + L * 0.155, 0, L * 0.62, L * 0.012, W * 0.62, o.inner || DARKW);
  for (const s of [-1, 1]) g.rod([-L * 0.44, y + L * 0.165, s * W * 0.3], [L * 0.3, y + L * 0.165, s * W * 0.42], L * 0.012, o.rim || WHITE, 6), g.rod([L * 0.3, y + L * 0.165, s * W * 0.42], [L * 0.49, y + L * 0.17, 0], L * 0.012, o.rim || WHITE, 6);
  for (const x of [-0.2, 0.08]) g.box(x * L, y + L * 0.17, 0, L * 0.07, L * 0.03, W * 0.7, LIGHTW, { bottom: true });
  if (o.motor) { g.box(-L * 0.5, y + L * 0.13, 0, L * 0.09, L * 0.13, L * 0.1, BLACK, { bev: L * 0.02, bottom: true }); g.box(-L * 0.5, y + L * 0.26, 0, L * 0.11, L * 0.05, L * 0.12, o.motor, { bev: L * 0.018 }); g.rod([-L * 0.5, y + L * 0.13, 0], [-L * 0.52, y, 0], L * 0.015, IRON, 5); }
  if (o.mast) { g.cyl(L * 0.06, y + L * 0.15, 0, L * 0.012, L * 0.016, L * 0.95, DARKW, 8); const s = (z, n) => { g.quad([L * 0.05, y + L * 0.3, z], [-L * 0.34, y + L * 0.3, z], [L * 0.02, y + L * 1.03, z], [L * 0.05, y + L * 1.05, z], [0, 0, n], o.mast, [[0, 0], [1, 0], [1, 1], [0, 1]], 1); }; s(0.006, 1); g.quad([-L * 0.34, y + L * 0.3, -0.006], [L * 0.05, y + L * 0.3, -0.006], [L * 0.05, y + L * 1.05, -0.006], [L * 0.02, y + L * 1.03, -0.006], [0, 0, -1], o.mast, [[0, 0], [1, 0], [1, 1], [0, 1]], 1); g.box(L * 0.1, y + L * 1.02, 0, L * 0.09, L * 0.05, 0.008, RED, { bottom: true }); }
}
const barrel = (g, x, z, h = 0.8) => { g.cyl(x, 0, z, 0.24, 0.29, h / 2, WOOD, 14); g.cyl(x, h / 2, z, 0.29, 0.24, h / 2, WOOD, 14, { top: DARKW }); for (const y of [0.08, h * 0.3, h * 0.66, h - 0.1]) g.cyl(x, y, z, y > h * 0.2 && y < h * 0.8 ? 0.29 : 0.262, y > h * 0.2 && y < h * 0.8 ? 0.29 : 0.262, 0.035, IRON, 14); };
const coil = (g, x, y, z, r = 0.24) => { for (let k = 0; k < 4; k++) { const R = r - k * 0.035; let p = [x + R, y + k * 0.035, z]; for (let i = 1; i <= 14; i++) { const a = (i / 14) * 6.283, q = [x + Math.cos(a) * R, y + k * 0.035, z + Math.sin(a) * R]; g.rod(p, q, 0.026, ROPE, 5); p = q; } } };
/** רשת דייגים תלויה על קיר: רוחב w, מגובה y למטה, במישור x-y */
function net(g, x, y, z, w, h) {
  const c = m('fabric', '#8a7a55'), n = Math.round(w / 0.22), k = Math.round(h / 0.22);
  const P = (i, j) => [x - w / 2 + (w * i) / n, y - (h * j) / k - Math.sin((i / n) * Math.PI) * 0.3 * (j / k), z - Math.sin((i / n) * Math.PI) * 0.04];
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { g.rod(P(i, j), P(i + 1, j + 1), 0.007, c, 3); g.rod(P(i + 1, j), P(i, j + 1), 0.007, c, 3); }
  g.rod([x - w / 2 - 0.1, y, z], [x + w / 2 + 0.1, y, z], 0.03, DARKW, 6);
  for (const [i, j, col] of [[2, k - 1, '#3fa6a0'], [n - 3, k, '#c9702f'], [Math.round(n / 2), k - 2, '#3f8fc0']]) { const p = P(i, j); g.ball(p[0], p[1], z - 0.12, 0.11, 0.11, 0.11, m('flat', col, { gloss: 0.9 }), 10, 7); }
}
const rod = (g, x, y0, z, c) => { g.rod([x, y0, z], [x + 0.02, y0 + 2.0, z - 0.04], 0.014, c, 5); g.rod([x, y0, z], [x, y0 + 0.34, z - 0.006], 0.028, m('flat', '#6b4329'), 6); g.cyl(x + 0.01, y0 + 0.4, z - 0.07, 0.05, 0.05, 0.05, BRASS, 10); g.rod([x + 0.02, y0 + 2.0, z - 0.04], [x + 0.05, y0 + 0.9, z - 0.1], 0.003, WHITE, 3); g.ball(x + 0.05, y0 + 0.9, z - 0.1, 0.025, 0.035, 0.025, RED, 8, 6); };
const lantern = (g, x, y, z, ceil) => { g.rod([x, y + 0.3, z], [x, ceil, z], 0.008, IRON, 4); g.cyl(x, y + 0.22, z, 0.19, 0.04, 0.1, BRASS, 12); g.cyl(x, y, z, 0.1, 0.13, 0.22, m('flat', '#ffe2a0', { glow: 1 }), 10); g.cyl(x, y - 0.03, z, 0.13, 0.13, 0.035, BRASS, 12, { bottom: true }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.rod([x + Math.cos(a) * 0.135, y, z + Math.sin(a) * 0.135], [x + Math.cos(a) * 0.105, y + 0.23, z + Math.sin(a) * 0.105], 0.008, BRASS, 3); } };

function build(place) {
  const done = (R, id) => { try { const ms = R.api('missions'); return !!(ms && ms.isDone(id)); } catch { return false; } };
  const mine = (R) => done(R, 'm19');
  const wreckKnown = (R) => done(R, 'm10');
  let spin = 0, angle = 0, swing = 0, swingT = 0, shown = null;
  const nahum = { ...looks.characters.nahum, id: 'nahum' };
  const LAMPS = [[-6, -3.2], [0, -3.2], [6, -3.2], [-6, -8.8], [0, -8.8], [6, -8.8]];

  const def = {
    id: 'marina', style: 'wood',
    storeys: [{ id: 'g', y: 0, h: 4, horizon: 10, rooms: [
      { id: 'club', name: 'המועדון', r: [-10, -16.6, 10, 0], floor: m('wood', '#9a6b42'), wall: m('plaster', '#e6e0cc'), dado: m('slats', '#2c5f74'), dadoH: 1.25, rail: LIGHTW, base: DARKW, ceil: m('wood', '#c9a070'),
        lamps: [...LAMPS.map(([x, z]) => ({ x, z, y: 3.1, w: 0.3, d: 0.3, round: true, power: 1.05, range: 4, color: '#ffe2a6' })), { x: -5, z: -14, w: 0.3, d: 0.3, round: true, power: 1.2, range: 5 }, { x: 5, z: -14, w: 0.3, d: 0.3, round: true, power: 1.2, range: 5 }],
        windows: [{ side: 's', a: 0.9, b: 7.2, y0: 1.4, y1: 3.0 }, { side: 's', a: 12.8, b: 19.1, y0: 1.4, y1: 3.0 }] },
    ], doors: [{ at: [0, 0], w: 2.6, h: 2.7, kind: 'slide' }] }],

    furnish: {
      club(K) {
        const G = K.G;
        G.at(0, 0, 0, 0);
        // קורות תקרה ופנסים
        for (const z of [-2, -5, -7.5, -10.2]) G.box(0, 3.78, z, 19.8, 0.22, 0.24, DARKW, { bottom: true });
        for (const [x, z] of LAMPS) lantern(G, x, 2.95, z, 3.99);
        // ----- הרציף שמעבר לזכוכית -----
        G.flat(-9.9, -13.9, 9.9, -12.1, 0.014, m('wood', '#b08a5c'), true);
        G.flat(-9.9, -16.5, 9.9, -13.9, 0.012, m('vinyl', '#1f6580', { gloss: 0.9 }), true);
        G.box(0, 0, -13.9, 19.8, 0.14, 0.16, DARKW);
        for (let x = -9; x <= 9; x += 3) { G.cyl(x, 0, -13.75, 0.1, 0.12, 0.62, DARKW, 10); G.cyl(x, 0.5, -13.75, 0.125, 0.125, 0.07, ROPE, 10); if (x < 9) G.rod([x, 0.54, -13.75], [x + 1.5, 0.36, -13.75], 0.022, ROPE, 5), G.rod([x + 1.5, 0.36, -13.75], [x + 3, 0.54, -13.75], 0.022, ROPE, 5); }
        for (let i = 0; i < 20; i++) G.box(-9.5 + i, 3.56, -14.3, 1.0, 0.08, 4.4, i % 2 ? WHITE : BLUE, { bottom: true, ao: 1 });
        for (let i = 0; i < 20; i++) G.box(-9.5 + i, 3.3, -12.18, 0.9, 0.26, 0.04, i % 2 ? WHITE : BLUE, { bottom: true, ao: 1, bev: 0.02 });
        K.screen({ id: 'sea', x: 0, z: -16.52, y: 0, w: 19.9, h: 3.6, yaw: Math.PI, px: 1280, fps: 4, draw: view(0) });
        K.screen({ id: 'seaW', x: -9.9, z: -14.3, y: 0, w: 4.4, h: 3.6, yaw: Math.PI / 2, px: 320, fps: 2, draw: view(1) });
        K.screen({ id: 'seaE', x: 9.9, z: -14.3, y: 0, w: 4.4, h: 3.6, yaw: -Math.PI / 2, px: 320, fps: 2, draw: view(1) });
        // הסירות קשורות לרציף
        K.prop('dolphin', [-3.2, -14.9, 0], (g) => { boat(g, 3.2, m('flat', '#f1efe6', { gloss: 0.4 }), { motor: RED, rim: BLUE }); g.box(0.1, 0.2, 0.585, 1.3, 0.2, 0.02, BLUE, { bottom: true }); for (const [x, y] of [[-0.9, 0.34], [0.95, 0.28], [-0.4, 0.2]]) g.rod([x, y, 0.57], [x + 0.28, y + 0.05, 0.57], 0.008, m('flat', '#8a8578'), 3); });
        K.prop('sail', [3.6, -15.2, 0], (g) => boat(g, 2.8, m('flat', '#8c2f2a', { gloss: 0.3 }), { mast: m('fabric', '#f6f1e2') }));
        K.prop('dinghy', [7.6, -14.5, 0], (g) => boat(g, 1.9, m('flat', '#2f7f4a', { gloss: 0.3 })));
        K.put([-8.7, -12.8, 0], 0, 0, 0, (g) => { barrel(g, 0, 0); coil(g, 0.75, 0.02, 0); buoy(g, 0, 1.1, 0.1, 0.26); });
        K.put([8.6, -12.7, 0], 0, 0, 0, (g) => { barrel(g, 0.4, 0, 0.9); barrel(g, -0.25, -0.1, 0.65); });
        // ----- קיר הזכוכית -----
        const fr = m('veneer', '#f1eee4');
        G.at(0, 0, 0, 0);
        for (let i = 0; i <= 8; i++) G.box(-9.9 + i * 2.475, 0, -12, 0.11, 3.3, 0.14, fr, { noTop: true });
        G.box(0, 0, -12, 19.8, 0.55, 0.14, m('slats', '#2c5f74')); G.box(0, 0.55, -12, 19.8, 0.08, 0.24, LIGHTW); G.box(0, 2.75, -12, 19.8, 0.08, 0.14, fr, { bottom: true }); G.box(0, 3.3, -12, 19.8, 0.7, 0.14, m('plaster', '#e6e0cc'), { bottom: true });
        for (let i = 0; i < 8; i++) K.glass(-8.66 + i * 2.475, 0.6, -12, 2.36, 2.7, 0);
        K.solid(0, -12, 19.9, 0.16, 0, 3, { noShadow: true });
        K.sign({ text: 'מועדון הסירות · קפטן נחום', x: 0, z: -11.9, y: 3.34, w: 5.6, h: 0.56, yaw: Math.PI, bg: NAVY, fg: '#ffe2a6', frame: '#c9a24a' });

        // ----- הגה העץ הגדול -----
        K.put([-4.2, -7.2, 0], 1.1, 0.8, 2.3, (g) => { g.box(0, 0, 0.1, 1.2, 0.16, 0.8, DARKW, { bev: 0.04 }); g.box(0, 0.16, 0.14, 0.34, 1.2, 0.24, WOOD, { bev: 0.05 }); g.box(0, 0.5, 0.01, 0.24, 0.18, 0.02, BRASS); g.cyl(0, 1.3, 0.14, 0.17, 0.17, 0.12, DARKW, 12); });
        K.prop('wheel', [-4.2, -7.02, Math.PI], (g) => {
          const N = 24, ring = (R, r, mt) => { for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, b = ((i + 1) / N) * 6.283; g.rod([Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0], r, mt, 8); } };
          ring(0.72, 0.065, WOOD); ring(0.22, 0.035, DARKW); ring(0.745, 0.022, BRASS);
          for (let i = 0; i < 8; i++) { const c = Math.cos(i * 0.785), s = Math.sin(i * 0.785); g.rod([c * 0.1, s * 0.1, 0], [c * 0.8, s * 0.8, 0], 0.032, LIGHTW, 8); g.rod([c * 0.8, s * 0.8, 0], [c * 1.02, s * 1.02, 0], 0.048, i === 2 ? BRASS : DARKW, 8); g.ball(c * 1.03, s * 1.03, 0, 0.05, 0.05, 0.05, i === 2 ? BRASS : DARKW, 8, 6); }
          g.rod([0, 0, -0.12], [0, 0, 0.06], 0.11, BRASS, 14); g.ball(0, 0, -0.14, 0.06, 0.06, 0.05, BRASS, 10, 6);
        }, { y: 1.45 });
        K.sign({ text: 'ההגה של "הנשר הקטנה"', x: -4.2, z: -6.77, y: 0.82, w: 0.95, h: 0.2, yaw: Math.PI, bg: '#c9a24a', fg: '#2a1c0c' });

        // ----- הפעמון -----
        K.put([3.3, -2.6, 0], 0.5, 0.5, 2.4, (g) => { g.cyl(0, 0, 0, 0.26, 0.22, 0.1, DARKW, 14); g.cyl(0, 0.1, 0, 0.06, 0.07, 2.25, WOOD, 10); g.rod([0, 2.32, 0], [-0.62, 2.32, 0], 0.045, WOOD, 8); g.rod([0, 1.9, 0], [-0.42, 2.3, 0], 0.028, WOOD, 6); g.ball(0, 2.4, 0, 0.08, 0.08, 0.08, BRASS, 10, 7); });
        K.prop('bell', [2.75, -2.6, 0], (g) => { g.rod([0, 0, 0], [0, -0.1, 0], 0.025, IRON, 6); g.cyl(0, -0.2, 0, 0.14, 0.05, 0.1, BRASS, 16); g.cyl(0, -0.42, 0, 0.19, 0.14, 0.22, BRASS, 16); g.cyl(0, -0.48, 0, 0.25, 0.19, 0.06, BRASS, 16, { bottom: true }); g.rod([0, -0.4, 0], [0, -0.55, 0], 0.012, IRON, 4); g.ball(0, -0.57, 0, 0.045, 0.045, 0.045, IRON, 8, 6); g.rod([0, -0.57, 0], [0, -0.95, 0], 0.014, ROPE, 5); g.ball(0, -0.97, 0, 0.035, 0.05, 0.035, ROPE, 8, 6); }, { y: 2.3 });

        // ----- שולחן המפה -----
        K.put([3.4, -7.4, 0], 2.5, 1.6, 0.95, (g) => { for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) g.cyl(x * 1.05, 0, z, 0.07, 0.09, 0.86, DARKW, 10); g.box(0, 0.3, 0, 2.2, 0.05, 1.2, WOOD, { bottom: true }); g.box(0, 0.84, 0, 2.5, 0.1, 1.6, WOOD, { bev: 0.025, bottom: true }); g.box(0, 0.94, 0, 2.3, 0.008, 1.42, m('flat', '#e7d3a4')); for (let i = 0; i < 4; i++) g.rod([-0.7 + i * 0.38, 0.4, -0.45], [-0.6 + i * 0.38, 0.4, 0.45], 0.06, i % 2 ? WHITE : ROPE, 8); });
        K.sign({ x: 3.4, z: -7.4, y: 0.945, w: 2.2, h: 1.36, yaw: 0, flat: true, draw: (g, w, h) => chart(g, w, h, null), px: 512, key: 'chart-table' });
        K.put([3.4, -7.4, 0], 0, 0, 0, (g) => { g.cyl(0.9, 0.955, 0.45, 0.12, 0.12, 0.05, BRASS, 16); g.cyl(0.9, 1.006, 0.45, 0.095, 0.095, 0.004, WHITE, 16); g.rod([0.9, 1.012, 0.37], [0.9, 1.012, 0.53], 0.008, RED, 4); g.rod([-1.05, 0.98, 0.3], [-0.65, 0.98, 0.55], 0.04, BRASS, 10); g.rod([-0.65, 0.98, 0.55], [-0.52, 0.98, 0.63], 0.03, DARKW, 8); });
        // הסימון של "הנשר" על שולחן המפה — מופיע רק אחרי שמנשה סיפר (m10)
        const k = Math.min(2.2 / (VIEW.x1 - VIEW.x0), 1.36 / (VIEW.z1 - VIEW.z0)), wr = place.wreck || [450, 2720];
        K.prop('pin', [3.4 - 1.1 + (2.2 - (VIEW.x1 - VIEW.x0) * k) / 2 + (wr[0] - VIEW.x0) * k, -7.4 - 0.68 + (1.36 - (VIEW.z1 - VIEW.z0) * k) / 2 + (wr[1] - VIEW.z0) * k, 0], (g) => { for (const s of [-1, 1]) g.rod([-0.07, 0.01, -0.07 * s], [0.07, 0.01, 0.07 * s], 0.016, RED, 6); g.rod([0, 0, 0], [0, 0.16, 0], 0.008, IRON, 4); g.ball(0, 0.18, 0, 0.035, 0.035, 0.035, RED, 8, 6); }, { y: 0.955 });
        // ----- מפת הים הגדולה על הקיר המזרחי -----
        G.at(0, 0, 0, 0); G.box(9.9, 0.98, -6.6, 0.06, 2.62, 3.5, DARKW, { bottom: true, ao: 1 });
        K.screen({ id: 'chart', x: 9.855, z: -6.6, y: 1.09, w: 3.3, h: 2.4, yaw: -Math.PI / 2, px: 768, fps: 0.3, draw: (g, w, h, t, R) => chart(g, w, h, R && wreckKnown(R) ? wr : null) });
        K.put([9.6, -3.6, -Math.PI / 2], 0, 0, 0, (g) => buoy(g, 0, 2.1, 0.22, 0.36));
        K.put([9.6, -9.9, -Math.PI / 2], 0, 0, 0, (g) => buoy(g, 0, 2.1, 0.22, 0.36, BLUE));

        // ----- ויטרינת הדגמים (קיר מערבי) -----
        K.put(K.wall('w', 6.4, 0.36), 4.6, 0.7, 2.4, (g) => {
          g.box(0, 0, 0, 4.6, 0.82, 0.66, WOOD, { front: m('drawers', '#8a5a33'), bev: 0.02 }); g.box(0, 0.82, 0, 4.7, 0.06, 0.72, LIGHTW, { bev: 0.015, bottom: true });
          g.box(0, 0.88, 0.32, 4.6, 1.5, 0.04, m('fabric', '#1f4f66')); g.box(0, 1.62, 0.12, 4.5, 0.035, 0.42, LIGHTW, { bottom: true }); g.box(0, 2.34, 0.06, 4.7, 0.12, 0.6, DARKW, { bev: 0.02, bottom: true });
          for (const x of [-2.28, 0, 2.28]) g.box(x, 0.88, -0.28, 0.06, 1.46, 0.06, DARKW);
          const stand = (x, y) => { for (const s of [-0.12, 0.12]) g.box(x + s, y, -0.04, 0.06, 0.08, 0.2, DARKW); };
          const at = (x, y, fn) => { stand(x, y); fn(x, y + 0.07); };
          // שלושה דגמים למטה, שלושה למעלה
          const mini = (x, y, L, c, o) => { g.ball(x, y + L * 0.09, -0.04, L / 2, L * 0.11, L * 0.16, c, 12, 6); g.box(x - L * 0.03, y + L * 0.14, -0.04, L * 0.78, L * 0.03, L * 0.24, LIGHTW, { bottom: true }); if (o.mast) for (let i = 0; i < o.mast; i++) { const mx = x - L * 0.22 + (L * 0.44 * i) / Math.max(1, o.mast - 1 || 1); g.rod([mx, y + L * 0.15, -0.04], [mx, y + L * 0.72, -0.04], 0.008, DARKW, 4); for (let j = 0; j < 2; j++) g.box(mx, y + L * (0.3 + j * 0.2), -0.04, L * 0.2, L * 0.15, 0.008, WHITE, { bottom: true }); } if (o.cabin) { g.box(x - L * 0.1, y + L * 0.17, -0.04, L * 0.3, L * 0.14, L * 0.18, o.cabin, { bev: 0.01 }); g.cyl(x + L * 0.02, y + L * 0.31, -0.04, 0.025, 0.025, L * 0.12, RED, 8); } };
          at(-1.6, 0.88, (x, y) => mini(x, y, 0.85, m('flat', '#6b3a22'), { mast: 3 }));
          at(0.7, 0.88, (x, y) => mini(x, y, 0.62, WHITE, { cabin: BLUE }));
          at(1.65, 0.88, (x, y) => mini(x, y, 0.5, RED, { mast: 1 }));
          at(-1.15, 1.655, (x, y) => mini(x, y, 0.55, BLUE, { cabin: WHITE }));
          at(0.55, 1.655, (x, y) => mini(x, y, 0.5, m('flat', '#2f7f4a'), { mast: 2 }));
          g.cyl(1.7, 1.655, -0.04, 0.12, 0.12, 0.05, DARKW, 12); g.cyl(1.7, 1.7, -0.04, 0.02, 0.02, 0.2, BRASS, 6); g.ball(1.7, 1.98, -0.04, 0.12, 0.14, 0.12, m('flat', '#bfe4ee', { gloss: 1, glow: 0.2 }), 12, 8);
        });
        K.sign({ text: '"הנשר", 1925', x: -9.19, z: -7.95, y: 0.66, w: 0.8, h: 0.17, yaw: Math.PI / 2, bg: '#c9a24a', fg: '#2a1c0c' });
        K.sign({ text: 'דגמי סירות — לא לגעת, רק להתפעל', x: -9.9, z: -6.4, y: 2.66, w: 3.4, h: 0.36, yaw: Math.PI / 2, bg: NAVY, fg: '#ffe2a6' });

        // ----- חכות ורשת (קיר מערבי, ליד הכניסה) -----
        K.put(K.wall('w', 2.1, 0.12), 2.0, 0.24, 2.3, (g) => { for (const y of [0.25, 1.45]) g.box(0, y, 0.04, 1.9, 0.08, 0.14, DARKW, { bottom: true }); for (let i = 0; i < 6; i++) rod(g, -0.75 + i * 0.3, 0.08, -0.03, [DARKW, BLUE, RED, IRON, m('flat', '#2f7f4a'), WOOD][i]); });
        K.put(K.wall('w', 10.6, 0.06), 0, 0, 0, (g) => net(g, 0, 3.3, 0, 2.3, 1.9));
        // ----- משוטים מוצלבים, תמונה וגלגלי הצלה ליד הכניסה -----
        K.put([-1.9, -0.14, 0], 0, 0, 0, (g) => buoy(g, 0, 2.15, 0, 0.3));
        K.put([1.9, -0.14, 0], 0, 0, 0, (g) => buoy(g, 0, 2.15, 0, 0.3, BLUE));
        K.put([9.82, -1.6, -Math.PI / 2], 0, 0, 0, (g) => { for (const s of [-1, 1]) { g.rod([s * 0.7, 1.35, 0], [-s * 0.6, 2.9, 0], 0.028, LIGHTW, 8); g.box(-s * 0.66, 2.86, 0, 0.18, 0.42, 0.04, s < 0 ? RED : BLUE, { bev: 0.04, bottom: true }); } });

        // ----- דלפק ההשכרה -----
        K.counter([7.1, -3.4, -Math.PI / 2], { w: 3.0, n: 2, pcs: 0, color: '#2c5f74', body: '#14405a', top: '#7a5233', topTex: 'veneer' });
        K.put([7.1, -3.4, -Math.PI / 2], 0, 0, 0, (g) => { g.box(-0.6, 1.08, -0.02, 0.46, 0.05, 0.32, m('leather', '#5a2f22'), { bev: 0.012 }); g.box(-0.6, 1.131, -0.02, 0.4, 0.006, 0.26, m('paper', '#ffffff')); g.cyl(0.1, 1.08, 0.02, 0.09, 0.07, 0.15, BRASS, 14); g.cyl(0.55, 1.08, 0, 0.1, 0.12, 0.16, m('metal', '#c8372d', { gloss: 0.7 }), 14); g.rod([0.55, 1.2, -0.1], [0.55, 1.28, -0.22], 0.018, BLACK, 5); g.cyl(0.95, 1.08, -0.05, 0.035, 0.028, 0.11, m('flat', '#b8702f', { gloss: 0.9 }), 10); });
        K.put(K.wall('e', 13.2, 0.2), 0, 0, 0, (g) => { g.box(0, 1.15, 0.12, 1.9, 0.05, 0.22, DARKW, { bottom: true }); for (let i = 0; i < 6; i++) { const x = -0.75 + i * 0.3; g.rod([x, 1.55, 0.14], [x, 1.55, 0.05], 0.012, BRASS, 4); g.cyl(x, 1.36, 0.06, 0.05, 0.05, 0.16, i % 2 ? RED : m('flat', '#e8a21f'), 8); g.rod([x, 1.52, 0.06], [x, 1.56, 0.06], 0.006, IRON, 4); } });
        K.sign({ x: 9.9, z: -3.4, y: 2.05, w: 2.2, h: 1.25, yaw: -Math.PI / 2, px: 512, key: 'sea-board', draw: (g, w, h) => { g.fillStyle = '#20343c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a44'; g.lineWidth = h * 0.05; g.strokeRect(0, 0, w, h); rtl(g, h * 0.15, '#ffe2a6', 900); g.fillText('לוח היציאות לים', w / 2, h * 0.15); [['יוצאים?', 'רושמים ביומן'], ['חוזרים?', 'מצלצלים בפעמון'], ['רוח חזקה?', 'שותים תה'], ['שחפים יושבים?', 'גם אתם']].forEach(([a, b], i) => { const y = h * (0.36 + i * 0.16); rtl(g, h * 0.095, '#ffffff', 700); g.textAlign = 'right'; g.fillText(a, w * 0.94, y); g.textAlign = 'left'; g.fillStyle = '#8fd8e8'; g.fillText(b, w * 0.06, y); }); } });
        K.sign({ text: 'השכרה ויציאות', x: 6.72, z: -3.4, y: 0.42, w: 1.7, h: 0.34, yaw: -Math.PI / 2, bg: NAVY, fg: '#ffe2a6' });

        // ----- פינת התה של המלחים -----
        K.rug(-5.4, -2.9, 3.4, 2.8, { color: '#7fb0c9' });
        def.seats = K.table([-5.4, -2.9, 0], { w: 1.3, round: true, chairs: 3, color: '#8a5a33' }).seats;
        K.put([-5.4, -2.9, 0], 0, 0, 0, (g) => { g.cyl(0, 0.75, 0, 0.11, 0.13, 0.18, m('metal', '#d6dade', { gloss: 0.9 }), 14); g.cyl(0, 0.93, 0, 0.04, 0.07, 0.04, BRASS, 10); g.rod([0.1, 0.82, 0], [0.24, 0.92, 0], 0.018, BRASS, 5); for (const [x, z] of [[-0.32, 0.18], [0.3, 0.26], [-0.05, -0.38]]) { g.cyl(x, 0.75, z, 0.055, 0.055, 0.008, WHITE, 12); g.cyl(x, 0.758, z, 0.03, 0.037, 0.09, m('flat', '#b8702f', { gloss: 0.9 }), 10); } g.cyl(0.34, 0.75, -0.18, 0.13, 0.13, 0.012, WHITE, 14); for (let i = 0; i < 5; i++) g.ball(0.34 + Math.cos(i * 1.26) * 0.06, 0.775, -0.18 + Math.sin(i * 1.26) * 0.06, 0.04, 0.015, 0.04, m('flat', '#d9a441'), 8, 4); });
        // ----- עוגן, חביות וחבלים -----
        K.put([-8.4, -10.8, -0.5], 1.2, 0.6, 1.5, (g) => { g.box(0, 0, 0, 1.2, 0.14, 0.6, DARKW, { bev: 0.03 }); g.rod([0, 0.2, 0], [0, 1.45, 0], 0.06, IRON, 10); g.rod([-0.34, 1.22, 0], [0.34, 1.22, 0], 0.04, IRON, 8); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283; g.rod([Math.cos(a) * 0.11, 1.56 + Math.sin(a) * 0.11, 0], [Math.cos(b) * 0.11, 1.56 + Math.sin(b) * 0.11, 0], 0.025, IRON, 6); } let p = [-0.55, 0.62, 0]; for (let i = 1; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI, q = [Math.cos(a) * 0.55, 0.72 + Math.sin(a) * 0.52, 0]; g.rod(p, q, 0.065, IRON, 8); p = q; } for (const s of [-1, 1]) g.rod([s * 0.55, 0.62, 0], [s * 0.6, 0.86, 0], 0.085, IRON, 8); });
        K.put([8.6, -10.9, 0], 1.3, 0.9, 1.0, (g) => { barrel(g, -0.3, 0, 0.95); barrel(g, 0.35, 0.1, 0.75); coil(g, 0.35, 0.78, 0.1, 0.2); });
        K.put([-1.6, -11.3, 0], 0, 0, 0, (g) => coil(g, 0, 0.02, 0, 0.36));
        K.plant([9.2, -0.8, 0], { s: 1.3 }); K.clock(K.wall('s', 2.0), { y: 3.15 });
        // החכה שביד (מוסתרת עד שלוקחים)
        K.prop('rod', [-9, -2.1, 0], (g) => { g.rod([0, -0.35, 0.1], [0, 0.75, -0.9], 0.016, DARKW, 5); g.rod([0, -0.35, 0.1], [0, -0.1, -0.13], 0.03, m('flat', '#6b4329'), 6); g.cyl(0.04, -0.14, -0.1, 0.05, 0.05, 0.05, BRASS, 10); g.rod([0, 0.75, -0.9], [0, 0.1, -0.98], 0.003, WHITE, 3); g.ball(0, 0.1, -0.98, 0.03, 0.04, 0.03, RED, 8, 6); });
      },
    },

    people: () => [
      { id: 'nahum', look: nahum, room: 'club', at: [8.1, -3.4, -Math.PI / 2], name: 'קפטן נחום', 
        lines: (R) => [
          mine(R) ? '"הדולפין" שלך קשורה ברציף. תדבר איתה יפה, היא שומעת.' : 'יש לי סירה אחת עם לב, "הדולפין". מנוע טוב, צבע פחות. לא על המדף.',
          wreckKnown(R) ? '"הנשר" שוכבת שם, איפה שסימנתי. הים שומר טוב. טוב מאנשים.' : 'על "הנשר" שואלים את מנשה. הוא זוכר. אני רק מלח.',
          'שמיים אדומים בבוקר — תקשור חזק. אדומים בערב — תשתה תה.',
          'ארבעים ושלוש שנה במפרץ. עוד לא ראיתי שני גלים זהים.',
        ] },
      { role: 'elder', v: 3, room: 'club', at: def.seats[0], name: 'מלח ותיק', lines: ['פעם תפסתי דג כזה גדול… הוא עדיין גדל, בכל פעם שאני מספר.'] },
      { id: 'sailor', role: 'worker', v: 4, room: 'club', roam: [[-8, -9.6, -Math.PI / 2], [1.2, -10.8, 0], [6.6, -10.2, 0], [-2.6, -9.4, -Math.PI / 2]], wait: [4, 9], name: 'דייג', lines: ['הרשת נקרעה. שוב. הדגים בטח צוחקים.'] },
      { role: 'boy', v: 5, room: 'club', at: [-8.3, -5.6, -Math.PI / 2], name: 'ילד', lines: ['כשאהיה גדול יהיה לי דגם כזה. אמיתי. בגודל אמיתי!'] },
      { role: 'visitor', v: 6, room: 'club', extra: true, at: [2.9, -9.0, Math.PI] },
    ],

    actions: [
      { id: 'bell', room: 'club', at: [2.5, -2.2], r: 1.3, text: 'לצלצל בפעמון', run: (R) => { swing = 0.55; swingT = 0; R.sfx('ding', { volume: 0.9 }); R.after(0.55, () => R.sfx('ding', { volume: 0.7 })); R.after(1.1, () => R.sfx('ding', { volume: 0.5 })); R.after(1.3, () => R.say('nahum', 'מי שמצלצל — מביא עוגה. זה החוק.')); } },
      { id: 'wheel', room: 'club', at: [-4.2, -6.2], r: 1.4, text: 'לסובב את ההגה', run: (R) => { spin = spin > 0 ? -5 : 5; R.sfx('clank', { volume: 0.4 }); return spin > 0 ? 'ימינה! כולם להחזיק את התה!' : 'שמאלה, חזק! נחום לא מצמץ.'; } },
      { id: 'chart', room: 'club', at: [8.4, -7.2], r: 1.5, text: 'לקרוא במפת הים', run: (R) => { R.redraw('chart'); R.shot({ x: 6.2, y: 2.35, z: -6.6, fov: 52 }, { x: 9.9, y: 2.25, z: -6.6 }, 3.6); return wreckKnown(R) ? 'האיקס האדום: כאן שקעה "הנשר", מדרום לאי.' : 'האי, הנמל, המרינה. איפה "הנשר"? עוד לא יודעים.'; } },
      { id: 'table', room: 'club', at: [3.4, -5.9], r: 1.4, text: 'להתכופף על שולחן המפה', run: (R) => { R.shot({ x: 3.4, y: 2.7, z: -6.0, fov: 50 }, { x: 3.4, y: 0.9, z: -7.5 }, 3.2); return wreckKnown(R) ? 'הסיכה האדומה נעוצה מדרום לאי.' : 'הזרם מושך דרומה. נחום כותב את זה על הכול.'; } },
      { id: 'desk', room: 'club', at: [5.8, -3.4], r: 1.4, text: 'לדבר עם נחום בדלפק', run: (R) => R.menu('קפטן נחום', [
        { label: '"הדולפין"', run: () => R.say('nahum', mine(R) ? 'שלך. מפתח אצלך, סירה ברציף, שריטות בחינם.' : 'היא לא למכירה ככה מהדלפק. כשתצטרך סירה — אני אתקשר.', 4.5) },
        { label: 'מה מזג האוויר בים?', run: () => R.say('nahum', R.tod() > 18 || R.tod() < 6 ? 'לילה. הים מספר סודות. אתה רק תקשיב.' : 'גלים קטנים, רוח טובה. תהנה מזה.', 4) },
        { label: 'לרשום ביומן היציאות', run: () => { R.mem.log = (R.mem.log || 0) + 1; R.sfx('click'); R.say('nahum', R.mem.log > 1 ? `פעם מספר ${R.mem.log}. אתה כבר כמעט מלח.` : 'כתב ברור. נדיר אצלנו.', 4); } },
      ]) },
      { id: 'rods', room: 'club', at: [-8.4, -2.1], r: 1.4, text: (R) => (R.carrying() === R.props.rod ? 'להחזיר את החכה' : 'לנסות חכה'), run: (R) => {
        const p = R.props.rod;
        if (R.carrying() === p) { R.carry(null); p.scale.set(0, 0, 0); return 'בחזרה למתלה. הדגים נושמים לרווחה.'; }
        p.scale.set(1, 1, 1); R.carry('rod'); R.after(8, () => { if (R.carrying() === p) { R.carry(null); p.scale.set(0, 0, 0); } }); return 'חכה טובה. עכשיו רק צריך דג שמסכים.';
      } },
      { id: 'window', room: 'club', at: [-2.4, -11.2], r: 1.6, text: 'להביט אל הרציף', run: (R) => { R.sfx('gull'); R.after(1.4, () => R.sfx('boatHorn', { volume: 0.35 })); R.shot({ x: -0.5, y: 2.3, z: -10.2, fov: 62 }, { x: -1.8, y: 0.9, z: -15.4 }, 4); return mine(R) ? '"הדולפין" שלך. נדנדה קטנה, מנוע מוכן.' : '"הדולפין" קשורה ברציף ומחכה לימים טובים.'; } },
      { id: 'tea', room: 'club', at: [-4.2, -2.2], r: 1.2, text: 'לשבת לתה עם המלחים', when: (R) => !R.st.seated, run: (R) => { const s = def.seats.reduce((a, b) => (Math.hypot(b.x - R.st.x, b.z - R.st.z) < Math.hypot(a.x - R.st.x, a.z - R.st.z) ? b : a)); R.sit(s); return 'תה חם. בים קוראים לזה "ציוד בטיחות".'; } },
    ],

    start(R) {
      R.props.rod.scale.set(0, 0, 0);
      shown = null; spin = 0; swing = 0;
    },
    step(R, dt) {
      angle += spin * dt; spin *= Math.exp(-dt * 0.9); if (Math.abs(spin) < 0.05) spin = 0;
      R.props.wheel.rotation.z = angle;
      swingT += dt; R.props.bell.rotation.z = swing * Math.sin(swingT * 7); swing *= Math.exp(-dt * 0.8);
      const t = R.t();
      [['dolphin', 0], ['sail', 2.1], ['dinghy', 4]].forEach(([id, f]) => { const p = R.props[id]; p.rotation.x = Math.sin(t * 1.3 + f) * 0.055; p.position.y = Math.sin(t * 1.7 + f) * 0.04; });
      const w = wreckKnown(R); if (w !== shown) { shown = w; R.props.pin.scale.setScalar(w ? 1 : 0); R.redraw('chart'); }
    },
    anchors: { nahum_desk: { room: 'club', at: [5.8, -3.4], yaw: Math.PI / 2 }, marina_chart: { room: 'club', at: [8.4, -6.6], yaw: Math.PI / 2 } },
  };
  return def;
}

export default build;

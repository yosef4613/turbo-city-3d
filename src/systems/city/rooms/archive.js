// ארכיון העירייה מבפנים (מכונה 63) — על ערכת החדרים. התוכנית: archive_data.js, המצבים: archive_logic.js, הציורים: archive_art.js.
// קומה 0 = המרתף (‎-3.6), קומה 1 = הכניסה. ההמרה לצירי הערכה — civic_build.js.
// למשימות: rooms().onEnter('archive', (R) => { R.command('m11_begin'); R.anchor('shelf_ships') … }). האירועים: rooms:action {building:'archive', id}.
import { m } from './civic_mat.js';
import * as D from './archive_data.js';
import * as L from './archive_logic.js';
import * as Art from './archive_art.js';
import { TOPICS, TOPIC_IDS, PEOPLE_LINES, SAFE, SLIDES, SPARE_DRAWERS } from './archive_text.js';
import { toStoreys, furnisher, pt, at, back, M, art, flatArt, sheet, sheetStep, effects, lightPatch } from './civic_build.js';

const P = D.PALETTE, B1 = D.BASEMENT_Y;
const OAK = m('veneer', '#7d5030', { gloss: 0.25 }), OAKD = m('veneer', '#5c3820', { gloss: 0.2 }), OAKL = m('veneer', '#99683c', { gloss: 0.3 }), BRASS = M.brass, IRON = m('metal', P.iron), STONE = m('stone', '#cbbd9f'), STONED = m('stone', '#a3967f'), CRATE = m('wood', '#b08a56'), CRATED = m('veneer', '#7d5c34'), GREEN = m('flat', P.lampGreen, { gloss: 0.6, glow: 0.35 }), WARM = m('flat', '#ffe2a8', { glow: 1 }), PAPER = M.paper, BOOKS = m('books', '#ffffff'), LEATH = ['#7a2f26', '#2f4f5c', '#5a6b3a', '#8a6a34', '#4a3558', '#6b4a33'].map((c) => m('leather', c));
const BOXC = ['#8a6f4c', '#6f7860', '#74666c', '#8b5e44', '#64737c', '#97834f'].map((c) => m('plaster', c)), FILES = ['#8c8a7a', '#6f7f86', '#94785a', '#77684e'].map((c) => m('slats', c, { scale: 0.42 }));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- תוכן של מדף, במרחב מקומי שבו z לאורך המדף ו-x החוצה מהפנים (s = ±1) ----------
// q — פריט מ-shelfLayout; X — מישור הפנים; zz — המרה מ-z של התוכנית למקומי
function spines(g, s, X, z0, z1, y, h, mt, row, dep = 0.24) {
  const n = [s, 0, 0], a = s > 0 ? [z1, z0] : [z0, z1], v = mt === BOOKS ? (row % 4) * (mt.tile / 4) : 0, V = mt === BOOKS ? mt.tile / 4 - 0.02 : h, u = row * 0.37, wd = z1 - z0;
  g.quad([X, y, a[0]], [X, y, a[1]], [X, y + h, a[1]], [X, y + h, a[0]], n, mt, [[u, v + 0.01], [u + wd, v + 0.01], [u + wd, v + V], [u, v + V]], [0.8, 0.8, 1, 1]);
  const xb = X - s * dep, lo = Math.min(X, xb), hi = Math.max(X, xb); g.flat(lo, z0, hi, z1, y + h, PAPER, true, 0.85);
  for (const [z, d] of [[z0, -1], [z1, 1]]) { const b = d > 0 ? [lo, hi] : [hi, lo]; g.quad([b[0], y, z], [b[1], y, z], [b[1], y + h, z], [b[0], y + h, z], [0, 0, d], LEATH[row % 6], [[0, 0], [dep, 0], [dep, h], [0, h]], 0.9); }
}
function fillFace(K, g, topic, s, X, zz, p) {
  for (const q of D.shelfLayout(topic)) {
    const z0 = zz(q.z0), z1 = zz(q.z1), w = z1 - z0, X1 = X - s * 0.03, r = Math.floor(hash(q.seed) * 40);
    if (q.kind === 'box') {
      const bw = w / q.n; for (let i = 0; i < q.n; i++) {
        const zc = z0 + bw * (i + 0.5), h = q.h * (0.92 + 0.08 * hash(q.seed + i * 5)), out = hash(q.seed + i * 11) * 0.05; g.box(X1 - s * (0.17 + out), q.y, zc, 0.34, h, bw - 0.025, BOXC[(r + i) % BOXC.length], { ao: 0.9 }); g.box(X1 - s * (0.17 + out), q.y + h * 0.82, zc, 0.352, 0.02, bw - 0.012, BOXC[(r + i + 1) % BOXC.length], { noTop: true });
        const f = K.pt(p, X1 - s * (out - 0.004), zc), li = q.labels[i]; K.sign({ x: f.x, z: f.z, y: q.y + h * 0.28, w: Math.min(0.27, bw * 0.72), h: Math.min(0.133, bw * 0.355), yaw: p.yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2), key: `label_${topic}_${li}`, px: 150, draw: (c, W, H) => Art.boxLabel(c, W, H, { topic, i: li }) });
      }
    } else if (q.kind === 'files') spines(g, s, X1, z0, z1, q.y, q.h, FILES[r % 4], r, 0.3);
    else if (q.kind === 'books') { spines(g, s, X1 - s * 0.03, z0, z1, q.y, q.h, BOOKS, r); if (z1 + 0.1 < zz(q.z0) + 1.1) g.rod([X1 - s * 0.12, q.y, z1 + 0.14], [X1 - s * 0.12, q.y + q.h * 0.92, z1 + 0.03], 0.02, LEATH[r % 6], 4); }
    else if (q.kind === 'rolls') for (let i = 0; i < q.n; i++) { const zc = z0 + 0.08 + ((w - 0.16) * i) / (q.n - 1), y = q.y + 0.05 + (i % 2) * 0.09; g.rod([X1 - s * 0.36, y, zc], [X1 + s * 0.01, y, zc], 0.045, PAPER, 6); g.rod([X1 + s * 0.008, y, zc], [X1 + s * 0.014, y, zc], 0.016, M.dark, 5); }
    else { // המקום שממנו שולפים ספר
      const c = zz(D.FACES[topic].slotZ), g0 = topic === 'ships' ? D.SHIPS_GAP.w / 2 : 0.045; if (c - g0 - z0 > 0.1) spines(g, s, X1 - s * 0.03, z0, c - g0, q.y, 0.3, BOOKS, r); if (z1 - c - g0 > 0.1) spines(g, s, X1 - s * 0.03, c + g0, z1, q.y, 0.3, BOOKS, r + 1);
      if (topic !== 'ships') g.box(X1 - s * 0.09, q.y, c, 0.2, 0.31, 0.055, LEATH[r % 6], { bev: 0.006 }); else g.flat(Math.min(X, X - s * 0.34), c - 0.14, Math.max(X, X - s * 0.34), c + 0.14, q.y + 0.004, m('veneer', '#c79a63'), true);
    }
  }
}
function shelfFrame(g, len, d, h, back) {
  const bays = D.SHELF.bays, bl = len / bays; for (let i = 0; i <= bays; i++) g.box(0, 0, -len / 2 + i * bl, d, h, i % bays ? 0.035 : 0.07, i % bays ? OAK : OAKD, { ao: 0.8 });
  for (const y of [...D.SHELF.levels, h - 0.02]) g.box(0, y - 0.035, 0, d, 0.035, len, OAKL, { bottom: true, ao: 1 });
  g.box(back, 0.1, 0, 0.02, h - 0.1, len, OAKD); g.box(0, h, 0, d + 0.1, 0.09, len + 0.1, OAKD, { bottom: true, bev: 0.02 }); g.box(0, 0, 0, d + 0.05, 0.1, len + 0.04, OAKD);
}
const lampG = (g, y = 0, len = 0.42) => { g.cyl(0, y, 0, 0.09, 0.07, 0.03, BRASS, 12); g.cyl(0, y + 0.03, 0, 0.014, 0.014, 0.3, BRASS, 6); for (let i = 0; i < 5; i++) { const a0 = -1.35 + i * 0.54, a1 = a0 + 0.54, r = 0.1, A = [Math.sin(a0) * r, y + 0.31 + Math.cos(a0) * r * 0.75], B = [Math.sin(a1) * r, y + 0.31 + Math.cos(a1) * r * 0.75], n = [Math.sin(a0 + 0.27), Math.cos(a0 + 0.27)]; g.quad([-len / 2, A[1], -A[0]], [len / 2, A[1], -A[0]], [len / 2, B[1], -B[0]], [-len / 2, B[1], -B[0]], [0, n[1], -n[0]], GREEN, [[0, 0], [len, 0], [len, 0.1], [0, 0.1]]); g.quad([len / 2, A[1], -A[0]], [-len / 2, A[1], -A[0]], [-len / 2, B[1], -B[0]], [len / 2, B[1], -B[0]], [0, -n[1], n[0]], WARM, [[0, 0], [len, 0], [len, 0.1], [0, 0.1]]); } g.rod([-len / 2 + 0.03, y + 0.32, 0], [len / 2 - 0.03, y + 0.32, 0], 0.018, WARM, 6); };
const openBookG = (g, y, w, d) => { g.box(0, y, 0, w, 0.012, d, LEATH[0]); for (const s of [-1, 1]) g.box(s * w * 0.245, y + 0.012, 0, w * 0.46, 0.022, d * 0.94, PAPER, { bev: 0.008 }); };
const crate = (g, x, y, z, w, h, d) => { g.box(x, y, z, w - 0.03, h - 0.02, d - 0.03, CRATE, { ao: 0.75 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * (w / 2 - 0.035), y, z + sz * (d / 2 - 0.035), 0.075, h, 0.075, CRATED); for (const yy of [0.02, h - 0.1]) for (const sz of [-1, 1]) g.box(x, y + yy, z + sz * (d / 2 - 0.008), w, 0.075, 0.02, CRATED, { bottom: true }); };
const sgn = (id) => (c, w, h) => Art.smallSign(c, w, h, { id });

const DRAW = {
  reception_desk(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.1, 0, p.w - 0.06, p.h - 0.16, p.d - 0.08, OAK); g.box(0, 0, 0.02, p.w - 0.12, 0.1, p.d - 0.14, M.dark); g.box(0, p.h - 0.06, 0, p.w + 0.08, 0.06, p.d + 0.08, OAKD, { bev: 0.02, bottom: true }); const n = 4; for (let i = 0; i < n; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / n; g.box(x, 0.2, -p.d / 2 + 0.03, p.w / n - 0.14, p.h - 0.38, 0.03, OAKL, { bev: 0.012 }); } g.box(0, p.h, 0.1, p.w * 0.36, 0.008, 0.5, m('leather', '#2f5a45')); });
  },
  pigeonholes(K, p) { K.put(p, p.w, p.d, p.h, (g) => { const nx = 8, ny = 7, w = p.w / nx, h = (p.h - 0.5) / ny; g.box(0, 0, 0.02, p.w, 0.5, p.d, OAK, { front: m('drawers', P.oak) }); g.box(0, 0.5, p.d / 2 - 0.02, p.w, p.h - 0.5, 0.04, OAKD); for (let i = 0; i <= nx; i++) g.box(-p.w / 2 + i * w, 0.5, 0, 0.03, p.h - 0.5, p.d, OAKL); for (let j = 0; j <= ny; j++) g.box(0, 0.5 + j * h - 0.012, 0, p.w, 0.025, p.d, OAKL, { bottom: true }); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = hash(i * 13 + j * 7); if (k > 0.8) continue; if (k < 0.3) g.rod([-p.w / 2 + (i + 0.5) * w, 0.56 + j * h, 0.1], [-p.w / 2 + (i + 0.5) * w, 0.56 + j * h, -p.d / 2 + 0.02], 0.05, PAPER, 6); else g.box(-p.w / 2 + (i + 0.5) * w, 0.515 + j * h, 0, w * 0.7, 0.03 + k * 0.12, p.d * 0.8, k < 0.6 ? PAPER : BOXC[(i + j) % 6]); } }); },
  card_catalog(K, p, q) {
    const [nx, ny] = q.drawers; K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.45, 0, p.w, p.h - 0.45, p.d - 0.02, OAK, { bev: 0.015 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.06), 0, z * (p.d / 2 - 0.06), 0.08, 0.45, 0.08, OAKD); g.box(0, p.h, 0, p.w + 0.08, 0.04, p.d + 0.05, OAKD, { bev: 0.012 }); const w = p.w / nx, h = (p.h - 0.5) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -p.w / 2 + (i + 0.5) * w, y = 0.48 + j * h; g.box(x, y, -p.d / 2 + 0.01, w - 0.03, h - 0.03, 0.035, OAKL, { bev: 0.008 }); g.box(x, y + 0.05, -p.d / 2 - 0.02, 0.09, 0.03, 0.03, BRASS, { bottom: true }); } });
    const w = p.w / nx, h = (p.h - 0.5) / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (ny - 1 - j) * nx + (nx - 1 - i); art(K, p, 0.48 + j * h + h * 0.45, w * 0.62, w * 0.62 * 0.365, (c, W, H) => Art.drawerLabel(c, W, H, { i: k }), { dx: -p.w / 2 + (i + 0.5) * w, out: p.d / 2 + 0.012, key: 'drawer_' + k, px: 126 }); }
  },
  bench(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.14), 0, 0, 0.08, p.h - 0.05, p.d - 0.08, OAKD); g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, OAK, { bev: 0.015, bottom: true }); g.box(0, p.h, 0, p.w - 0.1, 0.05, p.d - 0.08, m('leather', '#2f5a45'), { bev: 0.02 }); }); },
  coat_rack(K, p) { K.put(p, 0.36, 0.36, 1.8, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 0.18, 0], [Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24], 0.02, OAKD, 6); } g.cyl(0, 0.05, 0, 0.026, 0.02, 1.75, OAKD, 8); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; g.rod([0, 1.66, 0], [Math.cos(a) * 0.17, 1.76, Math.sin(a) * 0.17], 0.013, BRASS, 5); } const c = m('fabric', '#23262c'); g.ball(0.1, 1.28, 0.06, 0.16, 0.42, 0.11, c, 10, 7); g.cyl(-0.12, 1.77, -0.09, 0.15, 0.15, 0.015, c, 14); g.cyl(-0.12, 1.78, -0.09, 0.095, 0.085, 0.11, c, 12); }); },
  plant: (K, p) => K.plant(p, { s: p.h / 1.35, pot: '#7a5a3a' }),
  reading_table(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, p.h - 0.06, 0, p.w, 0.06, p.d, OAK, { bev: 0.018, bottom: true }); g.box(0, p.h, 0, p.w - 0.22, 0.006, p.d - 0.22, m('leather', '#2f5a45', { gloss: 0.12 })); g.box(0, p.h - 0.17, 0, p.w - 0.2, 0.11, p.d - 0.2, OAKD, { noTop: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) { g.cyl(x * (p.w / 2 - 0.12), 0, z * (p.d / 2 - 0.12), 0.05, 0.035, 0.1, OAKD, 10); g.cyl(x * (p.w / 2 - 0.12), 0.1, z * (p.d / 2 - 0.12), 0.036, 0.055, p.h - 0.16, OAKD, 10); } });
    K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { const s = hash(p.x) > 0.5 ? 1 : -1; for (let i = 0; i < 3; i++) g.box(s * p.w * 0.38, p.h + 0.006 + i * 0.045, 0.32, 0.3 - i * 0.03, 0.042, 0.22, LEATH[(i + Math.round(Math.abs(p.x))) % 6], { bev: 0.004 }); g.box(-s * p.w * 0.3, p.h + 0.006, -0.36, 0.24, 0.006, 0.32, PAPER); g.box(-s * p.w * 0.3 + 0.18, p.h + 0.008, -0.34, 0.008, 0.008, 0.16, M.dark); });
  },
  chair: (K, p) => K.chair(p, { kind: 'wood', color: '#2f5a45', tex: 'leather', wood: P.oakDark }),
  drawer_cabinet(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.06, 0, p.w, p.h - 0.06, p.d, OAKD, { bev: 0.012 }); for (let j = 0; j < 4; j++) { if (j === 2) continue; g.box(0, 0.1 + j * 0.255, -p.d / 2 + 0.005, p.w - 0.08, 0.23, 0.03, OAK, { bev: 0.008 }); for (const s of [-1, 1]) g.box(s * 0.17, 0.18 + j * 0.255, -p.d / 2 - 0.025, 0.08, 0.02, 0.03, BRASS, { bottom: true }); } }); [0, 1, 3].forEach((j, i) => art(K, p, 0.24 + j * 0.255, 0.2, 0.073, (c, w, h) => Art.deedPlate(c, w, h, { i: i + 1 }), { out: p.d / 2 + 0.016, key: 'deed_' + (i + 1), px: 126 })); K.prop('deedDrawer', K.pt(p, 0, 0), (g) => { g.box(0, 0.61, -p.d / 2 + 0.24, p.w - 0.08, 0.23, 0.03 + 0.44, OAK, { front: OAKL, noTop: true }); g.flat(-p.w / 2 + 0.07, -p.d / 2 + 0.03, p.w / 2 - 0.07, p.d / 2 - 0.06, 0.66, M.dark, true); g.box(0, 0.7, -p.d / 2 - 0.02, 0.12, 0.05, 0.02, BRASS); g.box(0, 0.715, -p.d / 2 - 0.034, 0.012, 0.024, 0.01, M.black); }); K.prop('deedFile', K.pt(p, 0, 0), (g) => { g.box(0, 0.68, -0.12, 0.5, 0.05, 0.3, LEATH[1], { bev: 0.01 }); g.box(0, 0.73, -0.12, 0.06, 0.006, 0.31, m('flat', P.red)); }); },
  low_bookcase(K, p) { K.put(p, p.w, p.d, p.h, (g) => { shelvesG(g, p, 2); }); },
  bookcase(K, p) { K.put(p, p.w, p.d, p.h, (g) => { shelvesG(g, p, 8); g.box(0, p.h, 0, p.w + 0.1, 0.12, p.d + 0.08, OAKD, { bev: 0.03, bottom: true }); }); },
  shelf_row(K, p, q) { const r = D.ROWS[q.row], zz = (z) => z - q.z; K.put(p, p.w, p.d, p.h, (g) => { shelfFrame(g, p.d, p.w, p.h, 0); g.box(0, 0.1, -p.d / 2 - 0.012, p.w - 0.06, p.h - 0.2, 0.03, OAK); for (const y of [0.35, 1.5, 2.65]) g.box(0, y, -p.d / 2 - 0.03, p.w - 0.24, 0.95, 0.02, OAKL, { bev: 0.01 }); fillFace(K, g, r.west, -1, -p.w / 2, zz, p); fillFace(K, g, r.east, 1, p.w / 2, zz, p); }); platesOf(K, r.west); platesOf(K, r.east); },
  shelf_wall(K, p, q) { const zz = (z) => z - q.z, a = { ...p, yaw: Math.PI }; K.put([p.x, p.z, Math.PI], p.d, p.w, p.h, (g) => { shelfFrame(g, p.w, p.d, p.h, -p.d / 2 + 0.02); fillFace(K, g, 'news', 1, p.d / 2, zz, a); }); platesOf(K, 'news'); },
  book_trolley(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) { g.cyl(x * (p.w / 2 - 0.07), 0, z * (p.d / 2 - 0.07), 0.045, 0.045, 0.08, M.dark, 8); g.box(x * (p.w / 2 - 0.04), 0.08, z * (p.d / 2 - 0.04), 0.035, p.h - 0.08, 0.035, BRASS); } for (const y of [0.16, 0.55, 0.92]) g.box(0, y, 0, p.w - 0.04, 0.025, p.d - 0.02, OAK, { bottom: true }); for (const y of [0.185, 0.575]) for (let i = 0; i < 3; i++) g.box(-0.33 + i * 0.33, y, 0, 0.28, 0.27, p.d - 0.12, BOXC[(i + (y > 0.3 ? 2 : 0)) % 6]); g.box(-0.2, 0.945, 0, 0.4, 0.05, 0.3, LEATH[2]); g.box(0.24, 0.945, 0.02, 0.3, 0.09, 0.26, LEATH[4]); }); },
  plan_rack(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, p.d / 2 - 0.02, p.w, p.h, 0.04, OAKD); for (let i = 0; i <= 4; i++) g.box(-p.w / 2 + (p.w * i) / 4, 0, 0, 0.05, p.h, p.d, OAK); for (let j = 0; j < 6; j++) { const y = 0.12 + j * 0.27; g.box(0, y, 0, p.w, 0.025, p.d, OAKL, { bottom: true }); for (let i = 0; i < 4; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / 4, k = hash(i * 5 + j * 11); if (k < 0.18) continue; g.rod([x - p.w / 8 + 0.08, y + 0.09, -0.04], [x + p.w / 8 - 0.08 - k * 0.2, y + 0.09, -0.04], 0.06, k > 0.6 ? PAPER : m('paper', '#c9d6da'), 7); g.rod([x - p.w / 8 + 0.12, y + 0.08, -0.15], [x + p.w / 8 - 0.2, y + 0.08, -0.15], 0.04, PAPER, 6); } } }); },
  step_stool(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.08, p.w, p.h, p.d - 0.16, OAK); g.box(0, 0, -0.14, p.w, p.h / 2, 0.14, OAKL); }); },
  light_table(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, p.h - 0.16, 0, p.w, 0.14, p.d, m('flat', '#d9dde0'), { noTop: true }); g.box(0, p.h - 0.02, 0, p.w, 0.02, p.d, OAKD, { bottom: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.08), 0, z * (p.d / 2 - 0.08), 0.07, p.h - 0.16, 0.07, IRON); g.box(0, 0.22, 0, p.w - 0.12, 0.03, p.d - 0.12, OAKD); g.rod([-0.8, 0.29, -0.2], [0.6, 0.29, -0.2], 0.05, PAPER, 7); g.rod([-0.7, 0.29, 0.1], [0.8, 0.29, 0.1], 0.045, PAPER, 7); }); const c = K.pt(p, 0, 0); K.screen({ id: 'lightTable', x: c.x, z: c.z, y: p.h + 0.006, w: p.w - 0.16, h: p.d - 0.16, yaw: p.yaw + Math.PI, flat: true, px: 768, fps: 6, draw: (g, w, h, t, R) => R && Art.lightTable(g, w, h, { world: R.world, k: slideKs(R) }) }); },
  slide_tray(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.1, 0, p.w, p.h - 0.14, p.d, OAK, { front: m('drawers', P.oakLight) }); g.box(0, p.h - 0.04, 0, p.w + 0.04, 0.04, p.d + 0.04, OAKD, { bev: 0.01 }); }); ['rail', 'river', 'streets'].forEach((id, i) => { const c = K.pt(p, -0.32 + i * 0.32, 0); flatArt(K, c.x, c.z, p.h + 0.004, 0.28, 0.2, p.yaw + Math.PI, (g, w, h) => Art.slideSheet(g, w, h, { id }), { key: 'slide_' + id, px: 160 }); }); },
  flat_file(K, p, q) { const [nx, ny] = q.drawers; K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.08, 0, p.w, p.h - 0.08, p.d, OAK); g.box(0, p.h, 0, p.w + 0.06, 0.035, p.d + 0.05, OAKD, { bev: 0.01 }); const w = p.w / nx, h = (p.h - 0.14) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -p.w / 2 + (i + 0.5) * w, y = 0.11 + j * h; g.box(x, y, -p.d / 2 + 0.005, w - 0.05, h - 0.025, 0.03, OAKL, { bev: 0.006 }); for (const s of [-1, 1]) g.box(x + s * w * 0.28, y + 0.035, -p.d / 2 - 0.02, 0.1, 0.018, 0.025, BRASS); } g.rod([-1.2, p.h + 0.09, 0.1], [0.1, p.h + 0.09, 0.2], 0.055, PAPER, 8); g.box(1.1, p.h + 0.035, 0, 0.9, 0.012, 0.62, PAPER); g.box(1.35, p.h + 0.047, -0.2, 0.3, 0.05, 0.2, LEATH[3]); }); },
  roll_bins(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (let i = 0; i < 3; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / 3; g.box(x, 0, 0, p.w / 3 - 0.06, 0.75, p.d, OAK, { noTop: true }); g.flat(x - p.w / 6 + 0.06, -p.d / 2 + 0.04, x + p.w / 6 - 0.06, p.d / 2 - 0.04, 0.6, M.dark, true); for (let k = 0; k < 7; k++) { const a = k * 0.9, r = 0.05 + (k % 3) * 0.09; g.rod([x + Math.cos(a) * r * 1.8, 0.5, Math.sin(a) * r], [x + Math.cos(a) * r * 2.4, 1.1 + hash(k + i * 9) * 0.6, Math.sin(a) * r * 1.4], 0.04, k % 3 ? PAPER : m('paper', '#c9d6da'), 6); } } }); },
  stool: (K, p) => K.chair(p, { kind: 'stool', color: '#6b4a33', tex: 'leather' }),
  pier(K, p, q, R) { K.put(p, p.w, p.d, 3.3, (g) => { g.box(0, 0, 0, p.w, R.h, p.d, STONE); g.box(0, 0, 0, p.w + 0.14, 0.28, p.d + 0.14, STONED, { bev: 0.04 }); g.box(0, 2.0, 0, p.w + 0.12, 0.16, p.d + 0.12, STONED, { bev: 0.03, bottom: true }); }); },
  safe(K, p) {
    const hw = p.w / 2, hd = p.d / 2, ST = m('metal', '#4f5b57', { gloss: 0.35 }), SD = m('metal', '#38423f', { gloss: 0.4 });
    K.put(p, p.w, p.d, p.h, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * (hw - 0.1), 0, z * (hd - 0.1), 0.07, 0.07, 0.1, M.dark, 8); for (const s of [-1, 1]) g.box(s * (hw - 0.06), 0.1, 0, 0.12, p.h - 0.1, p.d, ST); g.box(0, 0.1, 0, p.w, 0.12, p.d, ST); g.box(0, p.h - 0.12, 0, p.w, 0.12, p.d, ST, { bev: 0.02, bottom: true }); g.box(0, 0.1, hd - 0.05, p.w, p.h - 0.1, 0.1, ST); g.box(0, 0.7, 0.05, p.w - 0.24, 0.025, p.d - 0.2, SD, { bottom: true }); g.flat(-hw + 0.12, -hd + 0.1, hw - 0.12, hd - 0.1, 0.221, m('fabric', '#6b2430'), true); g.box(-0.1, 0.725, 0.05, 0.34, 0.03, 0.24, m('fabric', '#6b2430'), { bev: 0.01 }); });
    K.prop('safeDoor', K.pt(p, hw - 0.12, -hd + 0.04), (g) => { const w = p.w - 0.24, h = p.h - 0.26, cx = -w / 2; g.box(cx, 0.23, 0, w - 0.01, h, 0.1, SD, { bev: 0.012 }); g.box(cx, 0.31, -0.055, w - 0.16, h - 0.16, 0.02, ST, { bev: 0.01 }); for (const y of [0.42, 1.1]) g.cyl(-0.02, y, 0, 0.035, 0.035, 0.18, BRASS, 8); g.rod([cx - 0.2, 0.55, -0.09], [cx + 0.02, 0.62, -0.09], 0.018, BRASS, 6); g.ball(cx - 0.2, 0.55, -0.09, 0.03, 0.03, 0.03, BRASS, 8, 6); });
    const f = K.pt(p, 0, -hd - 0.035); K.screen({ id: 'safeDial', x: f.x, z: f.z, y: 0.8, w: 0.32, h: 0.32, yaw: p.yaw, px: 224, fps: 12, round: true, draw: (g, w, h, t, R) => { g.clearRect(0, 0, w, h); if (R && R.arch && L.safeDoor(R.arch.safe, R.t()) < 0.02) Art.safeDial(g, w, h, { angle: L.dialAngle(R.arch.safe, R.t()) }); } });
    K.prop('coin', K.pt(p, -0.1, 0.05), (g) => { g.cyl(0, 0.76, 0, 0.075, 0.075, 0.016, BRASS, 18); }); K.prop('cert', K.pt(p, 0.02, 0.1), (g) => { g.rod([-0.22, 0.29, 0], [0.22, 0.29, 0], 0.055, PAPER, 9); g.rod([-0.02, 0.29, 0], [0.02, 0.29, 0], 0.058, m('fabric', P.red), 9); });
  },
  printing_press(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { for (const s of [-1, 1]) { g.box(s * 0.72, 0, 0.1, 0.16, 1.95, 0.3, IRON, { bev: 0.03 }); g.box(s * 0.72, 0, 0.1, 0.26, 0.12, 0.9, IRON, { bev: 0.03 }); g.ball(s * 0.72, 2.0, 0.1, 0.11, 0.11, 0.11, BRASS, 10, 7); } g.box(0, 1.7, 0.1, 1.6, 0.26, 0.34, IRON, { bev: 0.05, bottom: true }); g.box(0, 0.72, 0, 1.3, 0.1, 1.45, OAKD, { bev: 0.01, bottom: true }); for (const s of [-1, 1]) g.rod([s * 0.42, 0.7, -0.7], [s * 0.42, 0.7, 0.72], 0.025, BRASS, 6); g.box(0, 0.82, 0.1, 0.8, 0.05, 0.62, m('metal', '#8d979c')); g.box(0, 0.87, 0.1, 0.66, 0.012, 0.5, M.black); g.cyl(0, 1.5, 0.1, 0.07, 0.07, 0.24, BRASS, 10); });
    K.prop('pressPlate', K.pt(p, 0, 0.1), (g) => { g.box(0, 1.34, 0, 0.78, 0.1, 0.6, IRON, { bev: 0.015, bottom: true }); g.cyl(0, 1.44, 0, 0.045, 0.045, 0.3, M.steel, 8); }); K.prop('pressWheel', { ...K.pt(p, 0.9, 0.1) }, (g) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832; g.rod([0, Math.sin(a) * 0.36, Math.cos(a) * 0.36], [0, Math.sin(b) * 0.36, Math.cos(b) * 0.36], 0.026, M.walnut, 6); } for (let i = 0; i < 3; i++) { const a = i * 1.047; g.rod([0, Math.sin(a) * 0.35, Math.cos(a) * 0.35], [0, -Math.sin(a) * 0.35, -Math.cos(a) * 0.35], 0.018, BRASS, 5); } g.rod([-0.1, 0, 0], [0.05, 0, 0], 0.05, BRASS, 8); g.rod([0.02, 0.34, 0], [0.16, 0.34, 0], 0.022, OAKD, 6); }, { y: 1.25 }); K.prop('pressRoller', K.pt(p, 0, -0.5), (g) => { g.rod([-0.38, 0.93, 0], [0.38, 0.93, 0], 0.055, M.black, 10); for (const s of [-1, 1]) g.rod([s * 0.4, 0.93, 0], [s * 0.5, 0.93, 0], 0.02, OAKD, 6); }); K.prop('pressSheet', K.pt(p, 0, 0.1), (g) => { g.box(0, 0.885, 0, 0.42, 0.004, 0.58, PAPER); });
  },
  type_case(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.05, p.w, 0.85, p.d - 0.1, OAKD, { front: m('drawers', P.oak, { scale: 0.6 }) }); g.box(0, 0.85, 0, p.w, 0.06, p.d, OAK, { bev: 0.01 }); g.quad([p.w / 2 - 0.05, 0.92, -0.28], [-p.w / 2 + 0.05, 0.92, -0.28], [-p.w / 2 + 0.05, 1.18, 0.28], [p.w / 2 - 0.05, 1.18, 0.28], [0, 0.9, -0.42], m('perf', '#c7a878', { scale: 0.5 }), [[0, 0], [p.w, 0], [p.w, 0.62], [0, 0.62]]); g.box(0, 0.91, 0.29, p.w, 0.29, 0.04, OAK); }); },
  barrels(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (const [x, z, c] of [[-0.25, 0.1, 0], [0.28, -0.1, 1]]) { g.cyl(x, 0, z, 0.22, 0.26, 0.4, CRATED, 12); g.cyl(x, 0.4, z, 0.26, 0.22, 0.4, CRATED, 12, { top: c ? M.black : OAKL }); for (const y of [0.12, 0.38, 0.66]) g.cyl(x, y, z, 0.262, 0.262, 0.035, IRON, 12, { noTop: true }); } }); },
  workbench(K, p) { K.bench ? 0 : 0; K.put(p, p.w, p.d, p.h, (g) => { g.box(0, p.h - 0.08, 0, p.w, 0.08, p.d, OAK, { bev: 0.015, bottom: true }); for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.12), 0, 0, 0.12, p.h - 0.08, p.d - 0.12, OAKD); g.box(0, 0.25, 0.1, p.w - 0.3, 0.04, p.d - 0.3, OAKL, { bottom: true }); g.box(-0.5, 0.29, 0.1, 0.6, 0.26, 0.4, BOXC[1]); for (let i = 0; i < 4; i++) g.box(0.75, p.h + i * 0.05, 0.12, 0.34 - i * 0.02, 0.046, 0.26, LEATH[i]); g.box(-0.1, p.h, -0.05, 0.36, 0.07, 0.27, PAPER, { bev: 0.004 }); g.box(-0.1, p.h + 0.07, -0.05, 0.37, 0.01, 0.28, LEATH[0]); g.cyl(-0.8, p.h, 0.2, 0.05, 0.05, 0.1, m('flat', '#d8c08a'), 10); g.rod([-0.55, p.h + 0.02, -0.2], [-0.32, p.h + 0.02, -0.1], 0.013, OAKL, 5); g.box(-0.31, p.h, -0.095, 0.05, 0.04, 0.1, M.steel); for (const s of [-1, 1]) g.rod([1.0 + s * 0.06, p.h, -0.25], [1.0 + s * 0.06, p.h + 0.36, -0.25], 0.014, OAKD, 5); }); },
  old_shelf(K, p) { K.put(p, p.w, p.d, p.h, (g) => { const n = 5; for (let i = 0; i <= n; i++) g.box(-p.w / 2 + (p.w * i) / n, 0, 0, 0.07, p.h, p.d, CRATED); for (const y of [0.15, 0.82, 1.5, p.h - 0.04]) { g.box(0, y, 0, p.w, 0.04, p.d, CRATE, { bottom: true }); if (y > 2) continue; for (let i = 0; i < n * 3; i++) { const k = hash(i * 3.3 + y * 17 + p.x), x = -p.w / 2 + 0.18 + ((p.w - 0.36) * i) / (n * 3 - 1); if (k < 0.2) continue; if (k < 0.75) g.box(x, y + 0.04, 0, 0.27, 0.2 + k * 0.28, p.d * 0.74, BOXC[Math.floor(k * 37) % 6]); else if (k < 0.9) g.cyl(x, y + 0.04, 0, 0.09, 0.09, 0.26, m('flat', '#6f8a88', { gloss: 0.6 }), 9); else spinesX(g, x, y + 0.04, 0.26, 0.28, -p.d / 2 + 0.1); } } }); },
  boiler(K, p) { const C = m('metal', '#8a5a3c', { gloss: 0.45 }); K.put(p, p.w, p.d, p.h, (g) => { g.cyl(0, 0.15, 0, 0.52, 0.52, 1.6, C, 18); g.ball(0, 1.75, 0, 0.52, 0.24, 0.52, C, 18, 8); for (const y of [0.3, 0.95, 1.6]) g.cyl(0, y, 0, 0.535, 0.535, 0.05, BRASS, 18, { noTop: true }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.cyl(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, 0.05, 0.05, 0.18, IRON, 6); } g.box(0, 0.42, -0.5, 0.36, 0.34, 0.08, IRON, { bev: 0.02 }); g.box(0, 0.5, -0.545, 0.22, 0.1, 0.01, m('flat', '#ff9a3c', { glow: 0.9 })); g.cyl(0.24, 1.25, -0.5, 0.0, 0.0, 0, IRON, 3); g.ball(0.2, 1.3, -0.5, 0.075, 0.075, 0.03, M.white, 12, 6); g.rod([0.2, 1.3, -0.535], [0.235, 1.335, -0.535], 0.006, m('flat', P.red), 4); g.rod([0, 1.9, 0], [0, 3.2, 0], 0.08, IRON, 9); }); },
  crates(K, p) { K.put(p, p.w, p.d, p.h, (g) => { const s = Math.min(0.95, p.d, p.w), nx = Math.max(1, Math.round(p.w / s)), nz = Math.max(1, Math.round(p.d / s)), w = p.w / nx, d = p.d / nz; let k = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { let y = 0; for (let l = 0; l < 3; l++) { const h = 0.5 + hash(i * 7 + j * 3 + l + p.x) * 0.25; if (y + h > p.h + 0.02 || (l && hash(i * 5 + j * 9 + l * 2 + p.z) < 0.3)) break; crate(g, -p.w / 2 + w * (i + 0.5), y, -p.d / 2 + d * (j + 0.5), w * 0.94, h, d * 0.94); y += h; k++; } } void k; }); },
  guest_book(K, p) { K.put([p.x, p.z, p.yaw + Math.PI], 0, 0, 0, (g) => openBookG(g, p.y, p.w, p.d)); K.screen({ id: 'guest', flat: true, x: p.x, z: p.z, y: p.y + 0.038, w: p.w * 0.92, h: p.d * 0.86, yaw: p.yaw + Math.PI, px: 280, fps: 0.5, draw: (g, w, h, t, R) => Art.visitorsBook(g, w, h, { barak: !!(R && R.arch && (R.arch.find.visitors || (!R.arch.find.active && flag(R, 'logbook_found')))) }) }); },
  desk_bell(K, p) { K.put(p, 0, 0, 0, (g) => { g.cyl(0, p.y, 0, 0.06, 0.06, 0.015, OAKD, 12); g.ball(0, p.y + 0.02, 0, 0.05, 0.045, 0.05, BRASS, 12, 8); g.cyl(0, p.y + 0.06, 0, 0.008, 0.008, 0.025, M.chrome, 6); }); },
  green_lamp(K, p) { K.put(p, 0, 0, 0, (g) => lampG(g, p.y)); },
  open_book(K, p, q) { K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => openBookG(g, p.y, p.w, p.d)); if (q.id === 'archive_book') flatArt(K, p.x, p.z, p.y + 0.024, p.w * 0.9, p.d * 0.88, p.yaw + Math.PI, (g, w, h) => Art.openBook(g, w, h), { key: 'book_open', px: 256 }); },
  sign(K, p, q) { const big = p.y > 1; K.put(p, 0, 0, 0, (g) => { if (big) g.box(0, p.y - 0.03, 0.01, p.w + 0.06, p.h + 0.06, 0.03, OAKD, { bottom: true }); }); art(K, p, p.y, p.w, p.h, sgn(q.art), { out: big ? 0.012 : 0.02, key: 'sign_' + q.art, px: q.art === 'front' ? 512 : 320 }); },
  wall_clock(K, p) { K.put(p, 0, 0, 0, (g) => { const y = p.y + 0; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, b = ((i + 1) / 24) * 6.2832; g.rod([Math.cos(a) * 0.61, y + Math.sin(a) * 0.61, -0.02], [Math.cos(b) * 0.61, y + Math.sin(b) * 0.61, -0.02], 0.045, OAKD, 5); } }); K.screen({ id: 'clock', x: K.pt(p, 0, -0.03).x, z: K.pt(p, 0, -0.03).z, y: p.y - 0.6, w: 1.2, h: 1.2, yaw: p.yaw, px: 256, fps: 0.5, round: true, draw: (g, w, h, t, R) => { g.clearRect(0, 0, w, h); Art.clockFace(g, w, h, L.clockHands(R ? R.tod() : 12)); } }); },
  card(K, p, q, R) {
    if (q.id === 'ships_card') { const X = D.FACES.ships.x, c = pt(X - 0.02, D.FACES.ships.slotZ, '+x'); K.screen({ id: 'shipsCard', x: c.x, z: c.z, y: D.SLOT_Y + 0.02, w: 0.26, h: 0.163, yaw: c.yaw, px: 240, fps: 0.7, draw: (g, w, h, t, RR) => Art.card(g, w, h, { card: RR && RR.arch ? L.shipsCard(RR.arch.find, flag(RR, 'logbook_found')) : 'shipsFront' }) }); return; }
    flatArt(K, p.x, p.z, p.y + 0.012, 0.24, 0.15, p.yaw + Math.PI, (g, w, h) => Art.card(g, w, h, { card: 'maps' }), { key: 'card_maps', px: 240 }); void R;
  },
  wall_map(K, p, q) { const f = Art[q.art]; K.put(p, 0, 0, 0, (g) => g.box(0, p.y - 0.04, 0.015, p.w + 0.08, p.h + 0.08, 0.04, OAKD, { bottom: true, bev: 0.012 })); art(K, p, p.y, p.w, p.h, (g, w, h) => f(g, w, h, { world: K.B.world }), { out: 0.016, key: q.art, px: q.art === 'cityMap' ? 640 : 760 }); },
  magnifier(K, p) { K.put(p, 0, 0, 0, (g) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832; g.rod([Math.cos(a) * 0.06, p.y + 0.012, Math.sin(a) * 0.06], [Math.cos(b) * 0.06, p.y + 0.012, Math.sin(b) * 0.06], 0.007, BRASS, 4); } g.rod([0, p.y + 0.012, 0.06], [0, p.y + 0.012, 0.2], 0.011, OAKD, 6); }); },
  bulb(K, p) { K.put(p, 0, 0, 0, (g) => { const top = K.R.h; g.rod([0, p.y + 0.2, 0], [0, Math.max(p.y + 0.25, top), 0], 0.008, M.dark, 4); g.cyl(0, p.y + 0.12, 0, 0.1, 0.04, 0.09, IRON, 10); g.ball(0, p.y + 0.09, 0, 0.055, 0.065, 0.055, WARM, 10, 7); }); },
  handrail() {}, // המעקה נבנה עם המדרגות של הערכה
  note(K, p) { art(K, p, p.y, p.w, p.h, (g, w, h) => Art.safeNote(g, w, h), { key: 'safe_note', px: 190 }); },
  pipes(K, p) { K.put(p, 0, 0, 0, (g) => { [[0, 0.07, m('metal', '#8a5a3c')], [0.2, 0.05, IRON], [0.33, 0.035, m('metal', '#7d8a86')]].forEach(([dy, r, c], k) => { g.rod([-p.w / 2 + 0.5, p.y + dy, k * 0.03], [p.w / 2 - 3.8, p.y + dy, k * 0.03], r, c, 8); for (let x = -p.w / 2 + 1; x < p.w / 2 - 4; x += 3) g.rod([x, p.y + dy, k * 0.03], [x + 0.08, p.y + dy, k * 0.03], r * 1.35, BRASS, 8); }); }); },
  drying_line(K, p) { K.put(p, 0, 0, 0, (g) => { for (const s of [-1, 1]) { g.cyl(s * p.w / 2, 0, 0, 0.09, 0.09, 0.03, IRON, 8); g.cyl(s * p.w / 2, 0, 0, 0.02, 0.02, 2.38, OAKD, 6); } g.rod([-p.w / 2, 2.35, 0], [p.w / 2, 2.35, 0], 0.006, M.dark, 4); }); K.solid(K.pt(p, -p.w / 2, 0).x, p.z, 0.16, 0.16, 0, 2); K.solid(K.pt(p, p.w / 2, 0).x, p.z, 0.16, 0.16, 0, 2); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const c = K.pt(p, -p.w / 2 + 0.3 + i * 0.52, 0); K.sign({ x: c.x, z: c.z, y: 1.8, w: 0.38, h: 0.54, yaw: p.yaw + s * Math.PI, key: 'poster_' + (i % 3), px: 180, draw: (g, w, h) => Art.poster(g, w, h, { i: i % 3 }) }); } },
};
function spinesX(g, x, y, w, h, z) { g.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z], [0, 0, -1], BOOKS, [[x, 0.01], [x + w, 0.01], [x + w, 0.28], [x, 0.28]], 0.95); }
function shelvesG(g, p, n) {
  for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.025), 0, 0, 0.05, p.h, p.d, OAKD); g.box(0, 0, p.d / 2 - 0.012, p.w, p.h, 0.024, OAKD); const cols = Math.max(1, Math.round(p.w / 1.3)), cw = p.w / cols, sh = (p.h - 0.1) / n;
  for (let i = 1; i < cols; i++) g.box(-p.w / 2 + i * cw, 0, 0, 0.04, p.h, p.d - 0.01, OAK); for (let j = 0; j <= n; j++) g.box(0, 0.08 + j * sh - 0.03, 0, p.w, 0.03, p.d, OAKL, { bottom: true, ao: 1 }); g.box(0, 0, 0, p.w, 0.08, p.d, OAKD);
  for (let i = 0; i < cols; i++) for (let j = 0; j < n; j++) { const k = hash(i * 7.7 + j * 3.1 + p.x), h = Math.min(0.32, sh - 0.07) * (0.86 + 0.14 * k), w = (cw - 0.08) * (k > 0.75 ? 0.68 : 1), x = -p.w / 2 + cw * i + 0.04 + w / 2, y = 0.08 + j * sh, z = -p.d / 2 + 0.07, v = ((i + j * 3) % 4) * (BOOKS.tile / 4); g.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z], [0, 0, -1], BOOKS, [[k * 3, v + 0.01], [k * 3 + w, v + 0.01], [k * 3 + w, v + 0.28], [k * 3, v + 0.28]], [0.8, 0.8, 1, 1]); g.flat(x - w / 2, z, x + w / 2, p.d / 2 - 0.05, y + h, PAPER, true, 0.7); if (k > 0.75) g.box(x + w / 2 + (cw - 0.08 - w) / 2, y, 0, Math.min(0.2, cw - w - 0.1), 0.18, 0.18, BOXC[j % 6]); }
}
function platesOf(K, topic) { const f = D.FACES[topic], p = pt(f.x, f.slotZ, f.face); art(K, p, D.SHELF.levels[3] - 0.045, 0.46, 0.13, (g, w, h) => Art.topicPlate(g, w, h, { topic }), { out: 0.02, key: 'plate_' + topic, px: 240 }); }
const flag = (R, id) => { try { return !!R.api('missions').flag(id); } catch { return false; } };
const flags = (R) => { const o = {}; for (const id of ['legend_heard', 'logbook_found', 'clues_decoded', 'deed_verified', 'story_complete']) o[id] = flag(R, id); return o; };
const slideKs = (R) => { const s = R.arch && R.arch.slides, o = {}; if (s) for (const id of Object.keys(SLIDES)) o[id] = L.slideK(s, id, R.t()); return o; };

// ---------- החדרים ----------
const WALL = m('plaster', '#e6d6b4'), LOW = m('slats', '#7c5232'), FLOOR = m('wood', '#946339', { gloss: 0.08 }), CELL = m('stone', '#b9a98b'), PAVE = m('stone', '#978a74');
const pools = (room) => D.LIGHTS.pools.filter((q) => q.room === room).map((q) => { const p = pt(q.x, q.z); return { x: p.x, z: p.z, w: 0.3, d: 0.3, power: 1.1, range: q.r * 1.25, hide: true }; });
const hang = (x, z, y, o = {}) => { const p = pt(x, z); return { x: p.x, z: p.z, w: 0.62, d: 0.62, round: true, y, power: 1, range: 4.4, color: '#ffe9bf', ...o }; };
const rowLamps = D.LIGHTS.rows.flatMap((r) => [14.4, 17.5, 20.6].map((z) => { const p = pt(r.x, z); return { x: p.x, z: p.z, w: 0.2, d: 2, power: 1.15, range: 3.1, hide: true }; }));
const BASE = D.BASEMENT_Y;
// המרתף מחולק לשני מלבנים (הערכה עובדת במלבנים): אזור הדפוס והאזור המזרחי, עם פתח רחב ביניהם; ותחתית המדרגות
const DATA = { ROOMS: { hall: D.ROOMS.hall, stacks: D.ROOMS.stacks, maps: D.ROOMS.maps, stairs: D.ROOMS.stairs }, OPENINGS: D.OPENINGS.filter((q) => q.id !== 'foot') };
const ST = { x0: -D.STAIR.x1, x1: -D.STAIR.x0 }, HOLE = [-16, -16, ST.x1, -12.2];
const storeys = toStoreys(DATA, {
  levels: [{ id: 'cellar', y: BASE, h: 3.3 }, { id: 'g', y: 0, h: 5.2 }],
  style: {
    hall: { style: 'wood', floor: FLOOR, wall: WALL, dado: LOW, dadoH: 1.25, base: OAKD, ceil: m('plaster', '#efe6cf'), light: 1.19, windows: [{ side: 's', a: 1.4, b: 4.2, y0: 1.35, y1: 4.2 }, { side: 's', a: 5.6, b: 8.4, y0: 1.35, y1: 4.2 }, { side: 's', a: 9.8, b: 11.9, y0: 1.35, y1: 4.2 }, { side: 's', a: 19.6, b: 22.2, y0: 1.35, y1: 4.2 }], frameDark: true, lamps: [hang(0, 4.6, 3.6), hang(-6.6, 7.6, 3.6), hang(-12, 7.6, 3.6), hang(4.6, 7, 3.6), ...pools('hall')] },
    stacks: { style: 'wood', floor: FLOOR, wall: WALL, dado: LOW, dadoH: 1.25, base: OAKD, ceil: m('plaster', '#f2e6cc'), light: 1.08, lamps: [...rowLamps, { ...hang(0, 11.4, 3.9), power: 0.9 }, { ...hang(-13.6, 11.2, 3.9), power: 0.7 }, { ...hang(5.6, 11.2, 3.9), power: 0.7 }] },
    maps: { style: 'wood', floor: FLOOR, wall: m('plaster', '#c9d2c4'), dado: LOW, dadoH: 1.1, base: OAKD, ceil: m('plaster', '#efe6cf'), light: 1.21, windows: [{ side: 's', a: 2.4, b: 5.6, y0: 1.5, y1: 3.4 }], frameDark: true, lamps: [hang(12.4, 6.6, 2.7, { range: 3.6 }), hang(12.2, 10.6, 3, { power: 0.8 }), ...pools('maps')] },
    stairs: { style: 'wood', floor: STONE, wall: CELL, dado: null, base: STONED, ceil: m('plaster', '#cfc3a6'), light: 1.32, lamps: [{ ...hang(11.6, 14, 3), power: 0.9 }], floorHole: HOLE, link: ['foot', 'cellar_e'] },
  },
  door: { entry: { kind: 'double', color: '#8a5c36', h: 2.9 }, maps: { frame: true, frameM: OAKD }, stairs: { frame: true, frameM: OAKD }, arch: { frame: true, frameM: OAKD } },
  extraRooms: [
    { level: 'cellar', id: 'basement', name: 'המרתף', r: [-7.6, -24, 8, -12.4], h: 3.2, floor: PAVE, wall: CELL, base: STONED, dado: null, ceil: m('stone', '#cabb9d'), light: 1.16, lamps: [hang(4.6, 18.5, 2.5, { range: 3.8, w: 0.36, d: 0.36 }), hang(3.8, 15.4, 2.5, { range: 3, w: 0.36, d: 0.36 }), hang(-3.8, 18, 2.5, { range: 3.4, w: 0.36, d: 0.36, power: 0.8 }), ...pools('basement')] },
    { level: 'cellar', id: 'cellar_e', name: 'מחסן הארגזים', r: [-16, -24, -7.6, -16.2], h: 3.2, floor: PAVE, wall: CELL, base: STONED, dado: null, ceil: m('stone', '#cabb9d'), light: 1.06, lamps: [hang(12.4, 19.6, 2.5, { range: 4, w: 0.36, d: 0.36 })] },
    { level: 'cellar', id: 'foot', name: 'תחתית המדרגות', r: [-16, -16.2, -8, -12.2], h: 3.6, floor: PAVE, wall: CELL, base: STONED, dado: null, ceil: m('plaster', '#cfc3a6'), light: 1.32, lamps: [{ x: -11.6, z: -14, w: 0.3, d: 0.3, power: 1, range: 3, hide: true }], ceilHole: HOLE, link: ['stairs', 'stacks'] },
  ],
  extraDoors: [{ level: 'cellar', at: [-7.6, -20.1], w: 5.2, kind: 'open', h: 2.75 }, { level: 'cellar', at: [-15.15, -16.2], w: 1.5, kind: 'open', h: 2.3 }],
  stairs: [{ level: 'cellar', r: [ST.x0, -16, ST.x1, -12.4], dir: 'e', rise: 3.6, room: 'foot' }],
});
const MOVED = { crates_1: 'cellar_e', crates_2: 'cellar_e', crates_3: 'cellar_e', crates_5: 'cellar_e', stair_lamp: 'none', handrail: 'none' };

const BEFORE = {
  hall(K) { K.rug(0, -4.6, 2.6, 8.4, { tex: 'carpet', color: '#5c2424' }); K.G.at(0, 0, 0, 0); for (const s of [-1, 1]) K.G.flat(s * 1.2 - 0.04, -8.7, s * 1.2 + 0.04, -0.5, 0.016, m('carpet', '#c79a3e'), true); beams(K, -7.6, 16, -10.2, 0, 5.2, 5); },
  stacks(K) {
    beams(K, -7.6, 16, -24, -10.2, 5.2, 5); for (const r of D.ROW_SIGNS) { const p = pt(r.x, r.z, r.face); K.put(p, 0, 0, 0, (g) => { g.box(0, r.y - 0.03, 0.02, r.w + 0.06, r.h + 0.06, 0.05, OAKD, { bottom: true, bev: 0.01 }); }); art(K, p, r.y, r.w, r.h, (g, w, h) => Art.rowSign(g, w, h, { left: r.left, right: r.right }), { out: 0.012, key: r.id, px: r.right ? 448 : 314 }); }
    // פסי האור של השורות — חפצים נפרדים, כדי שאפשר יהיה לכבות שורה
    D.LIGHTS.rows.forEach((r, i) => { const p = pt(r.x, (r.z0 + r.z1) / 2); K.prop('rowLamp' + i, p, (g) => { for (const z of [-3.1, 0, 3.1]) { g.box(0, 0.03, z, 0.26, 0.05, 2.1, OAKD); g.box(0, 0, z, 0.18, 0.03, 2, WARM, { bottom: true }); for (const e of [-0.8, 0.8]) g.rod([0, 0.08, z + e], [0, 0.45, z + e], 0.008, M.dark, 4); } }, { y: r.y }); });
    const lad = D.LADDER; K.put(pt(lad.railX - 0.03, (D.SHELF.z0 + D.SHELF.z1) / 2, '-x'), 0, 0, 0, (g) => g.rod([-4.85, lad.railY, 0], [4.85, lad.railY, 0], 0.022, BRASS, 6));
    K.prop('ladder', pt(lad.railX, lad.start, '-x'), (g) => { const H = lad.railY, T = (y) => -lad.lean * (1 - y / H); for (const s of [-1, 1]) { g.rod([s * lad.w / 2, 0.05, T(0)], [s * lad.w / 2, H + 0.15, 0], 0.024, OAKL, 6); g.cyl(s * lad.w / 2, 0, T(0), 0.045, 0.045, 0.08, IRON, 8); g.rod([s * lad.w / 2, H, 0], [s * lad.w / 2, H, 0.05], 0.03, BRASS, 6); } for (let y = 0.32; y < H - 0.1; y += 0.3) g.box(0, y, T(y), lad.w, 0.03, 0.085, OAK, { bottom: true }); });
    for (const b of lad.boxes) { const p = pt(lad.railX + 0.2, b.z, '-x'); K.put(p, 0, 0, 0, (g) => { g.box(0, b.y, 0, b.w, b.h, 0.34, BOXC[5], { bev: 0.01 }); g.box(0, b.y + b.h - 0.07, 0, b.w + 0.015, 0.075, 0.355, BOXC[0], { bottom: true }); }); art(K, p, b.y + 0.06, 0.34, 0.168, (g, w, h) => Art.topBoxLabel(g, w, h, { i: lad.boxes.indexOf(b) }), { out: 0.175, key: 'top_' + b.id, px: 150 }); }
    art(K, pt(lad.railX, 12.9, '-x'), 1.95, 0.4, 0.16, sgn('ladder'), { out: 0.03, key: 'sign_ladder', px: 200 });
    // היומן והכרך של הטבח
    const f = D.FACES.recipes, s = pt(f.x - 0.02, f.slotZ, f.face); K.prop('volume', s, (g) => { g.box(0, 0, 0.12, 0.075, 0.33, 0.25, LEATH[3], { bev: 0.006 }); g.box(0, 0.05, 0.12, 0.078, 0.02, 0.252, BRASS); g.box(0, 0.26, 0.12, 0.078, 0.02, 0.252, BRASS); }, { y: D.SLOT_Y });
    K.prop('logbook', s, (g) => { g.box(0, 0, 0, 0.3, 0.06, 0.4, LEATH[1], { bev: 0.008 }); g.box(0.005, 0.008, 0, 0.29, 0.044, 0.385, PAPER); g.box(-0.13, 0.06, 0, 0.03, 0.004, 0.4, BRASS); }); K.prop('file', s, (g) => { g.box(0, 0, 0, 0.3, 0.05, 0.38, BOXC[0], { bev: 0.006 }); g.box(0, 0.05, 0, 0.05, 0.004, 0.385, m('flat', P.red)); });
    K.prop('mark', s, (g) => { g.cyl(0, 0, 0, 0.001, 0.13, 0.22, m('flat', '#ffcf4a', { glow: 1 }), 4, { bottom: false }); }); K.prop('lit', s, (g) => { for (const [x, y, w, h] of [[0, 0.17, 0.56, 0.025], [0, -0.02, 0.56, 0.025], [-0.27, -0.02, 0.025, 0.215], [0.27, -0.02, 0.025, 0.215]]) g.box(x, y, 0, w, h, 0.03, m('flat', '#ffd766', { glow: 1 }), { bottom: true }); });
  },
  maps(K) { K.rug(-12.2, -6.6, 5, 4.2, { tex: 'rug', color: '#8fa7a0' }); beams(K, -16, -7.8, -12.2, 0, 4, 3); },
  // משקוף אבן לפתח שבין תחתית המדרגות למחסן הארגזים
  foot(K) { const g = K.G; g.at(0, 0, 0, 0); for (const x of [-15.93, -14.37]) g.box(x, 0, -16.2, 0.16, 2.3, 0.5, CELL, { bev: 0.015 }); g.box(-15.15, 2.27, -16.2, 1.72, 0.14, 0.5, CELL, { bev: 0.015, bottom: true }); },
  basement(K) { arches(K, [[-7.6, -12.4, 8, -24]], 3.2); }, cellar_e(K) { arches(K, [[-16, -16.2, -7.6, -24]], 3.2); },
};
// קורות עץ לרוחב התקרה
function beams(K, x0, x1, z0, z1, h, n) { K.put([0, 0, 0], 0, 0, 0, (g) => { for (let i = 0; i <= n; i++) g.box((x0 + x1) / 2, h - 0.2, z0 + 0.16 + ((z1 - z0 - 0.32) * i) / n, x1 - x0 - 0.1, 0.2, 0.2, OAKD, { bottom: true, noTop: true, ao: 1 }); }); }
// צלעות אבן בתקרת המרתף, כמו קמרון
function arches(K, L0, h) { K.put([0, 0, 0], 0, 0, 0, (g) => { for (const [x0, z0, x1, z1] of L0) { const w = x1 - x0, n = Math.round(Math.abs(z1 - z0) / 2.9); for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; for (let k = 0; k < 10; k++) { const t0 = k / 10, t1 = (k + 1) / 10, y = (t) => h - 0.42 * Math.pow(Math.abs(t * 2 - 1), 3) - 0.05; g.beamLike ? 0 : g.rod([x0 + w * t0, y(t0), z], [x0 + w * t1, y(t1), z], 0.13, STONED, 6); } } } }); }

// ---------- אנשים ----------
const person = (id, role, v, extra) => { const q = D.PEOPLE.find((z) => z.id === id), s = q.at; return { id, role, v, name: q.name, room: s.room, at: s.seat ? { ...pt(s.x, s.z, s.face), sit: true } : at(s.x, s.z, s.face), lines: PEOPLE_LINES[id] && [].concat(PEOPLE_LINES[id]), hours: q.hours, notDuring: q.notDuring, ...extra }; };
const PEOPLE = [
  person('clerk', 'elder', 0, {}), person('guard', 'guard', 1, {}), person('researcher', 'elder', 1, { do: 'sit' }), person('avrech', 'visitor', 3, { do: 'point' }), person('binder', 'worker', 2, { do: 'talk', storey: 0, ask: (R) => askSearch(R, 'binder') }),
  person('returner', 'visitor', 5, { at: undefined, roam: D.RETURN_ROUTE.filter((q) => q.wait).map((q) => at(q.x, q.z, q.face)), wait: [3, 4] }),
];

// ---------- תצוגות על המסך ----------
const show = {
  card: (R, e) => sheet(R, { title: 'כרטיס השאלה', w: 640, h: 400, draw: (g, w, h) => Art.card(g, w, h, { card: e.card }) }),
  book: (R, e) => { const c = R.arch.reader.carry; sheet(R, { title: 'מדף ' + TOPICS[e.topic].name, w: 480, h: 640, draw: (g, w, h) => Art.bookCover(g, w, h, { topic: e.topic, title: e.title }), done: () => { if (c && !R.arch.find.active) R.toast('לקחת תיק מהמדף. שולחן העיון באולם, ליד המנורות הירוקות', 'info', 4200); } }); },
  volume: (R) => { R.arch.vol = R.t(); sheet(R, { title: 'ספרו של טבח האונייה', w: 480, h: 640, live: true, draw: (g, w, h, t) => (t < 1.5 ? Art.bookCover(g, w, h, { cook: true }) : Art.logbookPage(g, w, h, { page: 0 })), done: () => R.toast('היומן של ״הנשר״ היה כרוך בפנים! קח אותו לשולחן העיון', 'info', 5200) }); },
  logbook: (R, e) => { const S = { page: e.page }, last = 4; if (e.browse) { sheet(R, { title: 'יומן ״הנשר״', w: 750, h: 1000, live: true, draw: (g, w, h) => Art.logbookPage(g, w, h, { page: S.page, line: -1 }), foot: '◄ ► לדפדף · F או E — לסגור', keys: (Q, I) => pageKeys(Q, I, S, last) }); return; } if (R._logSheet && R._sheet === R._logSheet) return; R._logSheet = sheet(R, { title: 'יומן ״הנשר״', w: 750, h: 1000, live: true, draw: (g, w, h) => Art.logbookPage(g, w, h, { page: R.arch.find.page, line: R.arch.find.line }) }); },
  visitors: (R, e) => sheet(R, { title: 'ספר המבקרים', w: 1100, h: 800, draw: (g, w, h) => Art.visitorsBook(g, w, h, { barak: e.barak, focus: !!e.close }) }),
  doc: (R, e) => sheet(R, { title: TOPICS[e.topic].name, w: 750, h: 1000, draw: (g, w, h) => Art.docPage(g, w, h, { topic: e.topic }), done: () => { const r = L.readerAct(R.arch.reader, { type: 'close' }); R.arch.reader = r.s; } }),
  newspaper: (R) => sheet(R, { title: 'עיתון', w: 800, h: 1060, draw: (g, w, h) => Art.newspaper(g, w, h) }),
  topBox: (R, e) => sheet(R, { title: e.title, w: 720, h: 450, draw: (g, w, h) => Art.topBoxCard(g, w, h, { i: D.LADDER.boxes.findIndex((b) => b.id === e.id) }), keepLock: true }),
  coin: (R) => sheet(R, { title: 'המטבע', w: 420, h: 420, live: true, draw: (g, w, h, t) => { const k = Math.cos(t * 1.6); g.save(); g.translate(w / 2, 0); g.scale(Math.max(0.06, Math.abs(k)), 1); g.translate(-w / 2, 0); Art.coin(g, w, h, k < 0 ? { side: 'back' } : {}); g.restore(); } }),
  certificate: (R) => sheet(R, { title: 'תעודת המייסד', w: 1000, h: 720, draw: (g, w, h) => Art.certificate(g, w, h) }),
  // רק למי שנשאר ליד המכבש; מי שהלך — המודעה פשוט נתלית לייבוש
  poster: (R, e) => { const a = pt(D.ANCHORS.press.x, D.ANCHORS.press.z); if (R.st.si !== 0 || Math.hypot(R.st.x - a.x, R.st.z - a.z) > 3) return null; return sheet(R, { title: 'חם מהמכבש', w: 420, h: 600, draw: (g, w, h) => Art.poster(g, w, h, { i: e.index }) }); },
  gesture: (R, e) => { if (e.who === 'clerk') { R.arch.gest = R.t(); (e.text || []).forEach((t, i) => R.after(0.8 + i * 2, () => R.toast(t, 'info', 2400))); const p = R.people.get('clerk'); if (p) R.after(1.8, () => { p.anim.point(true); R.after(3, () => p.anim.point(false)); }); } },
  sounds: { book_pull: 'uiClick', book_open: 'uiClick', book_place: 'uiClick', page: 'uiClick', drawer: 'uiClick', drawer_close: 'uiClick', drawer_locked: 'uiDeny', box_open: 'uiClick', dial_tick: 'uiClick', safe_hit: 'ding', safe_near: 'uiClick', safe_far: 'uiDeny', safe_door: 'ding', slide: 'uiClick', press: 'uiClick', light_on: 'uiClick', light_off: 'uiClick', ladder_grab: 'uiClick', ladder_bump: 'uiDeny' },
};
// הערכה מנקה את ההנחיה בצעד שאחרי הפעולה, לכן מציגים רגע אחר כך
function hintKeys(R, text) { const n = (R._hk = (R._hk || 0) + 1); if (!text) { R.call('ui', 'prompt', null); return; } R.after(0.1, () => { if (R._hk === n) R.call('ui', 'prompt', { keys: [], text, sub: '' }); }); }
function pageKeys(R, I, S, last) { if (I.pressed('left')) { S.page = Math.min(last, S.page + 1); I.consume('left'); } else if (I.pressed('right')) { S.page = Math.max(0, S.page - 1); I.consume('right'); } else if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); hintKeys(R, null); R.locked = false; R._sheet.close(); } }
const run = (R, r, key) => { if (key) R.arch[key] = r.s; effects(R, 'archive', r.out, show); };

// ---------- פעולות ----------
const act = (id, text, fn, o = {}) => { const a = D.ACTIONS.find((q) => q.id === id), n = D.ANCHORS[a.anchor], p = pt(n.x, n.z); return { id: o.id || id, room: o.room || n.room, storey: n.room === 'basement' ? 0 : 1, at: [p.x, p.z], r: o.r || 1.25, text: text || a.label, run: fn, when: o.when, sub: o.sub }; };
function shelfRun(topic) { return (R) => { const s = R.arch, r = L.shelfAct(s.find, s.reader, topic, flags(R), R.t()); s.find = r.find; s.reader = r.reader; effects(R, 'archive', r.out, show); }; }
const dayOf = (R) => { const c = R.call('core', 'time'); return c && Number.isFinite(c.day) ? c.day : 0; };
const CRATE_FINDS = ['בארגז: שלטי רחוב ישנים. באחד כתוב ״רחוב ללא שם״, וזה השם שלו.', 'בארגז: פעמון ספינה בלי ענבל. מצלצלים בו עם כפית.', 'בארגז: שלושים מפתחות. על הפתק כתוב ״מתאימים. לא זוכרים למה״.', 'בארגז: פנסי שמן מהרציף הישן, עטופים בעיתון של אתמול. האתמול של פעם.', 'בארגז: ארגז קטן יותר. בפנים יש ארגז קטן יותר. עצרנו כאן.'];
function safeUI(R) {
  if (R.arch.safe.open) { R.menu('הכספת פתוחה', [{ label: 'המטבע', run: () => run(R, L.safeAct(R.arch.safe, { type: 'loot', id: 'coin' }, R.t()), 'safe') }, { label: 'התעודה המגולגלת', run: () => run(R, L.safeAct(R.arch.safe, { type: 'loot', id: 'cert' }, R.t()), 'safe') }]); return; }
  sheet(R, { title: 'הכספת', w: 900, h: 420, live: true, draw: (g, w, h) => { const s = R.arch.safe; Art.safePanel(g, w, h, { set: s.set, marks: s.marks, i: s.i, known: L.safeClues(R.arch.reader.read).map((c) => c.known) }); }, keys: (Q, I) => {
    const go = (a) => { run(R, L.safeAct(R.arch.safe, a, R.t()), 'safe'); if (R.arch.safe.open) { hintKeys(R, null); R.locked = false; R._sheet.close(); } };
    if (I.pressed('up')) { I.consume('up'); go({ type: 'turn', dir: 1 }); } else if (I.pressed('down')) { I.consume('down'); go({ type: 'turn', dir: -1 }); } else if (I.pressed('left')) { I.consume('left'); go({ type: 'pick', i: Math.min(2, R.arch.safe.i + 1) }); } else if (I.pressed('right')) { I.consume('right'); go({ type: 'pick', i: Math.max(0, R.arch.safe.i - 1) }); } else if (I.pressed('action')) { I.consume('action'); go({ type: 'set' }); } else if (I.pressed('use')) { I.consume('use'); hintKeys(R, null); R.locked = false; R._sheet.close(); }
  }, foot: '▲▼ לסובב · ◄► חלון אחר · F — לקבוע · E — לעזוב' });
}
function slidesUI(R) {
  const S = sheet(R, { title: 'שולחן האור', w: 960, h: 640, live: true, draw: (g, w, h) => Art.lightTable(g, w, h, { world: R.world, k: slideKs(R) }), options: [...Object.entries(SLIDES).map(([id, q]) => ({ label: (R.arch.slides.on[id] ? 'להוריד: ' : 'להניח: ') + q.name, item: { name: q.name, state: R.arch.slides.on[id] ? 'על השולחן' : undefined, verb: R.arch.slides.on[id] ? 'להוריד' : 'להניח', art: { kind: 'map' } }, run: () => { run(R, L.slideToggle(R.arch.slides, id, R.t()), 'slides'); R.redraw('lightTable'); slidesUI(R); } }))] }); void S;
}
function catalogUI(R, page = 0) {
  void page; R.menu('הקטלוג · בוחרים מגירה', TOPIC_IDS.map((t) => ({ label: TOPICS[t].name, item: { verb: 'לפתוח', art: { kind: 'drawer', t: TOPICS[t].name } }, run: () => { run(R, L.catalogPick(R.arch.catalog, t, R.t()), 'catalog'); sheet(R, { title: 'קטלוג', w: 640, h: 420, draw: (g, w, h) => Art.catalogCard(g, w, h, { topic: t }), done: () => R.toast('השלט של ״' + TOPICS[t].name + '״ נדלק במדפים', 'info', 3600) }); } })));
}
const ACTIONS = [
  act('visitors_book', null, (R) => run(R, L.findAct(R.arch.find, { type: 'visitors_book', flag: flag(R, 'logbook_found') }, R.t()), 'find'), { r: 0.95, id: 'guest_book' }), // לא 'visitors_book': זה שם האירוע של משימה 11
  act('talk_clerk', null, (R) => { const id = R.people.get('guard') ? 'guard' : 'clerk', L1 = [].concat(PEOPLE_LINES[id] || []); if (askSearch(R, 'clerk')) return; if (L1.length) R.say(id, L1[(R.arch.talk = (R.arch.talk ?? -1) + 1) % L1.length], 5); }, { r: 0.95, when: (R) => !!(R.people.get('clerk') || R.people.get('guard')) }),
  act('catalog', null, (R) => catalogUI(R)),
  ...TOPIC_IDS.map((t) => act('shelf_' + t, null, shelfRun(t), { r: 1.15 })),
  act('read', null, (R) => { const s = R.arch, r = L.deskAct(s.find, s.reader, flags(R), R.t()); s.find = r.find; s.reader = r.reader; effects(R, 'archive', r.out, show); }, { r: 1.5, when: (R) => !!(R.arch.reader.carry || R.arch.find.carrying || (R.arch.find.active && R.arch.find.placed)) }),
  act('archive_book', 'ספר הארכיון הפתוח', (R) => sheet(R, { title: 'ספר הארכיון', w: 900, h: 640, draw: (g, w, h) => Art.openBook(g, w, h) }), { r: 0.9, when: (R) => !R.arch.reader.carry && !R.arch.find.carrying }),
  act('deed_drawer', null, (R) => run(R, L.deedTry(R.arch.deed))),
  act('map_table', null, (R) => { const f = R.arch.find; if (f.active && f.found && !f.visitors) { R.toast(f.read ? 'שולחן האור יחכה. קודם ספר המבקרים, על הדלפק של הארכיונאי' : 'שולחן האור יחכה. קודם היומן: שולחן הקריאה עם המנורה הירוקה, באולם הכניסה', 'info', 5200); return; } if (R.arch.find.active && !R.arch.find.found) { run(R, L.findAct(R.arch.find, { type: 'map_table' }, R.t()), 'find'); return; } slidesUI(R); }, { r: 1.5 }),
  act('city_map', null, (R) => sheet(R, { title: 'מפת העיר', w: 1100, h: 1100, draw: (g, w, h) => Art.cityMap(g, w, h, { world: R.world }) }), { r: 1.4 }),
  act('bay_map', null, (R) => sheet(R, { title: 'מפת המפרץ', w: 1200, h: 900, draw: (g, w, h) => Art.bayMap(g, w, h, { world: R.world }) }), { r: 1.3 }),
  { id: 'crate_look', room: 'cellar_e', storey: 0, at: at(10.6, 22.2), r: 1.4, text: 'להציץ בארגזים', run: (R) => { const i = (R.arch.crate = ((R.arch.crate ?? -1) + 1) % CRATE_FINDS.length); R.work(1.6, 'פותחים מכסה', () => R.toast(CRATE_FINDS[i], 'info', 5600)); } },
  { id: 'crate_sort', room: 'cellar_e', storey: 0, at: at(14.4, 20.6), r: 1.3, text: 'לעזור לסדר ארגזים', when: (R) => R.mem.crateDay !== dayOf(R), run: (R) => R.work(5, 'מסדרים ארגזים', () => { R.mem.crateDay = dayOf(R); R.earn(40, 'crates'); R.toast('הכורך: תודה! עכשיו אפשר לעבור כאן בלי לספור אצבעות. (‏40 ₪)', 'talk', 5200); }) },
  act('safe', (R) => (R.arch && R.arch.safe.open ? 'הכספת הפתוחה' : 'סובב את החוגה'), safeUI, { r: 1.3 }), act('press', null, (R) => run(R, L.pressStart(R.arch.press, R.t()), 'press'), { r: 1.4, when: (R) => R.arch.press.at === null }),
];

// שאלה לאדם באמצע החיפוש של משימה 11: שורה שמקדמת, ולא משפט כללי. מחזיר false כשאין חיפוש
function askSearch(R, who) { const r = L.findAct(R.arch.find, { type: 'ask', who }, R.t()), line = r.out.find((o) => o.type === 'line'); if (!line) return false; run(R, { s: r.s, out: r.out.filter((o) => o !== line) }, 'find'); R.say(who, line.text, 6); if (who === 'clerk') { const p = R.people.get('clerk'); if (p) { p.anim.point(true); R.after(3, () => p.anim.point(false)); } } return true; }
const LADDER_ACT = { id: 'ladder', room: 'stacks', storey: 1, at: at(-0.2, D.LADDER.start), r: 1.3, text: 'לתפוס את הסולם', when: (R) => !(R.arch && R.arch.find.active && !R.arch.find.found), /* במשימה 11 המדף קודם */ run: (R) => { if (R._sheet) R._sheet.close(true); R.arch.ladIdle = 0; run(R, L.ladderAct(R.arch.ladder, 'grab'), 'ladder'); R.locked = true; hintKeys(R, '◄► להזיז · ▲▼ לטפס · F — לפתוח תיבה · E — לרדת'); } };

export default (place) => {
  const B = {
    style: 'wood', storeys, world: place.world, furnish: furnisher(D.FURNITURE, DRAW, { hall: D.ROOMS.hall, stacks: 0, maps: 0, stairs: 0, foot: 0, basement: 0, cellar_e: 0 }, { before: BEFORE, moved: MOVED }), actions: ACTIONS,
    people: (R) => { const a = R.api('missions'), ms = a && a.active ? a.active() : null, on = L.peopleAt(R.tod(), ms && ms.id); return PEOPLE.filter((p) => on.includes(p.id)); },
    start(R) {
      R._ladAct = R.addAction(LADDER_ACT); R.world = place.world; R.arch = L.archiveInit(R.mem.state); R.arch.find.last = null; const S = R.plan.storeys[1];
      R.arch.patch = D.LIGHTS.rows.map((r) => { const p = pt(r.x, 0); return lightPatch(S, p.x - 1.75, -23.4, p.x + 1.75, -12.4); });
      R.anchor = (id) => { const a = D.ANCHORS[id]; if (!a) return null; const p = pt(a.x, a.z, a.face), w = R.toWorld({ x: p.x, y: a.y, z: p.z }); return { ...p, y: a.y, storey: a.room === 'basement' ? 0 : 1, room: a.room, world: { x: w.x, y: w.y, z: w.z, heading: p.yaw } }; };
      R.toWorld = (p) => ({ x: place.x + p.x, y: place.y + (p.y || 0), z: place.z + p.z });
      R.command = (id, arg) => { const r = L.archiveCommand(R.arch, id, arg, R.t()); Object.assign(R.arch, r.s); effects(R, 'archive', r.out, show); if (id === 'm11_begin') run(R, L.findAct(R.arch.find, { type: 'enter' }, R.t()), 'find'); return true; };
      run(R, L.findAct(R.arch.find, { type: 'enter' }, R.t()), 'find'); sync(R, 0);
    },
    step(R, dt) {
      const A = R.arch, t = R.t(); if (!A) return;
      sheetStep(R, false); if (R._sheet && !R._sheet.menu) { /* הדף פתוח: העולם ממשיך */ }
      if (A.ladder.mode !== 'free') ladder(R, dt);
      run(R, L.findTick(A.find, t), 'find'); run(R, L.pressTick(A.press, t), 'press');
      const pos = back(R.st); run(R, L.lightsTick(A.lights, t, R.room() === 'stacks' ? L.rowAt(pos.x, pos.z) : -1), 'lights');
      sync(R, dt); if ((A.sv = (A.sv || 0) + dt) > 1) { A.sv = 0; save(R); }
    },
    // הסימון נראה גם מחדר אחר (הערכה מסתירה חפצים של חדר שלא רואים)
    frame(R) { if (R.arch && R.props.mark) R.props.mark.visible = !!R.arch.markOn && R.st.si === 1; },
    stop(R) { if (!R.arch) return; const r = L.readerAct(R.arch.reader, { type: 'leave' }); R.arch.reader = r.s; if (R._sheet) R._sheet.close(true); hintKeys(R, null); save(R); },
  };
  return B;
};
const save = (R) => { R.mem.state = JSON.parse(JSON.stringify(L.archiveSave(R.arch))); };

// ---------- הסולם ----------
function ladder(R, dt) {
  const A = R.arch, I = R.ctx.input, sheetOn = !!R._sheet; let s = A.ladder;
  // מישהו העביר את יוסף (משימה, קומה אחרת): עוזבים את הסולם במקום למשוך אותו חזרה
  if (A.ladAt && (Math.hypot(R.st.x - A.ladAt.x, R.st.z - A.ladAt.z) > 0.6 || R.st.si !== 1)) { run(R, L.ladderAct(s, 'reset'), 'ladder'); A.ladAt = null; R.locked = false; hintKeys(R, null); return; }
  if (!sheetOn) {
    R.locked = true; const inp = { push: (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0), climb: (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0) };
    if (I.pressed('action')) { I.consume('action'); run(R, L.ladderAct(A.ladder, 'open'), 'ladder'); } else if (I.pressed('use')) { I.consume('use'); run(R, L.ladderAct(A.ladder, 'release'), 'ladder'); }
    // על הרצפה: צעד אחורה, או 4 שניות בלי לגעת, עוזבים את הסולם לבד — אף אחד לא נתקע כאן
    A.ladIdle = inp.push || inp.climb || A.ladder.h > 0 ? 0 : (A.ladIdle || 0) + dt; if (A.ladder.h === 0 && A.ladder.mode === 'hold' && (inp.climb < 0 || A.ladIdle > 4)) { A.ladIdle = 0; run(R, L.ladderAct(A.ladder, 'release'), 'ladder'); }
    const r = L.ladderStep(A.ladder, inp, dt), was = A.ladder; A.ladder = r.s;
    // למעלה: ממשיכים ללחוץ "קדימה" בקצה הסולם שנייה וחצי, או 12 שניות בלי לגעת — יורדים לבד ומשתחררים, גם בלי למצוא את E
    if (r.s.h > 0 && r.s.mode === 'climb') { A.ladTop = inp.climb > 0 && r.s.h === was.h ? (A.ladTop || 0) + dt : 0; A.ladRest = inp.push || inp.climb ? 0 : (A.ladRest || 0) + dt; if (A.ladTop > 1.5 || A.ladRest > 12) { A.ladTop = A.ladRest = 0; run(R, L.ladderAct(A.ladder, 'release'), 'ladder'); } } effects(R, 'archive', r.out, show); s = A.ladder;
  }
  const q = L.ladderPose(s), p = pt(q.x - 0.28, q.z, q.face), st = R.st; st.x = p.x; st.z = p.z; st.y = s.h; st.yaw = p.yaw; st.speed = 0; A.ladAt = { x: p.x, z: p.z };
  if (s.mode === 'free') { A.ladAt = null; R.locked = false; hintKeys(R, null); st.y = 0; const e = pt(q.x - 0.75, q.z, '+x'); st.x = e.x; st.z = e.z; } else if (!sheetOn && !A.ladHint) { A.ladHint = true; } else if (sheetOn) A.ladHint = false;
}

// ---------- מה שרואים, לפי המצב ----------
function setP(o, p, y) { o.position.set(p.x, y ?? o.position.y, p.z); if (Number.isFinite(p.yaw)) o.rotation.y = -p.yaw; }
function sync(R, dt) {
  const A = R.arch, t = R.t(), P0 = R.props, hide = (id, v) => { if (P0[id]) P0[id].scale.setScalar(v ? 0.0001 : 1); };
  // אורות השורות
  D.LIGHTS.rows.forEach((r, i) => { const k = L.rowLightK(A.lights, i, t), o = P0['rowLamp' + i]; if (o) o.scale.set(1, 1, k > 0.5 ? 1 : 0.0001); A.patch[i](0.16 + 0.84 * k); });
  // הסולם, והפעולה שלו נעה איתו
  const lp = pt(D.LADDER.railX, A.ladder.z, '-x'); if (P0.ladder) setP(P0.ladder, lp); if (R._ladAct) R._ladAct.z = lp.z;
  // היומן, הכרך והתיק
  const where = L.logbookPlace(A.find, flag(R, 'logbook_found')), h = L.findHint(A.find, t), c = where === 'hand' ? 'logbook' : A.reader.carry ? 'file' : null;
  if (c !== A.carry) { R.carry(null); if (c) R.carry(c); A.carry = c; }
  hide('logbook', !(where === 'hand' || where === 'reading_desk' || where === 'ships_shelf')); hide('file', !A.reader.carry && !A.reader.desk);
  const desk = D.ANCHORS.reading_desk.look, dp = pt(desk[0], desk[2], '-z'); if (where === 'reading_desk' && P0.logbook) setP(P0.logbook, dp, 0.79); if (where === 'ships_shelf' && P0.logbook) { const f = D.FACES.ships, p = pt(f.x - 0.2, f.slotZ - 0.1, f.face); setP(P0.logbook, p, D.SLOT_Y + 0.01); } if (A.reader.desk && P0.file) setP(P0.file, dp, 0.79);
  const rf = D.FACES.recipes, out = h.nudge * 0.09; if (P0.volume) { const p = pt(rf.x - 0.02 + out, rf.slotZ, rf.face); setP(P0.volume, p); hide('volume', where === 'hand' && L.volumeOpen(A.find, t) > 0.5); }
  // הסימון אחרי MARK_AFTER שניות, או מיד כשמישהו אמר איפה
  if (P0.mark) { hide('mark', !h.mark); if (h.mark) { const a = D.ANCHORS[h.mark], p = pt(a.look ? a.look[0] : a.x, a.look ? a.look[2] : a.z); P0.mark.position.set(p.x, 2.35 + Math.sin(t * 3) * 0.07, p.z); P0.mark.rotation.y = t * 2; } A.markOn = !!h.mark; }
  // השלט שנדלק מהקטלוג
  let lit = null; for (const k of TOPIC_IDS) if (L.catalogLit(A.catalog, k, t) > 0.1) lit = k; hide('lit', !lit); if (lit && P0.lit) { const f = D.FACES[lit], p = pt(f.x, f.slotZ, f.face), q = { x: p.x + Math.sin(p.yaw) * 0.03, z: p.z - Math.cos(p.yaw) * 0.03, yaw: p.yaw }; setP(P0.lit, q, D.SHELF.levels[3] - 0.05); }
  // מגירת השטר
  const dd = L.deedPose(A.deed, t), dc = D.FURNITURE.find((q) => q.id === 'deed_cabinet'), d0 = pt(dc.x, dc.z, dc.face), dir = { x: Math.sin(d0.yaw), z: -Math.cos(d0.yaw) }; for (const id of ['deedDrawer', 'deedFile']) if (P0[id]) setP(P0[id], { x: d0.x + dir.x * dd.pull * 0.3, z: d0.z + dir.z * dd.pull * 0.3, yaw: d0.yaw }); hide('deedFile', !dd.file);
  // הכספת והמכבש
  const so = L.safeDoor(A.safe, t), sq = D.FURNITURE.find((q) => q.id === 'safe'), sy = pt(sq.x, sq.z, sq.face).yaw; if (P0.safeDoor) P0.safeDoor.rotation.y = -sy - so * 1.9; hide('coin', !A.safe.open || A.safe.paid); hide('cert', !A.safe.open);
  const pp = L.pressPose(A.press, t), pq = D.FURNITURE.find((q) => q.id === 'press'), p1 = pt(pq.x, pq.z, pq.face), rel = (lx, lz) => ({ x: p1.x + lx * Math.cos(p1.yaw) - lz * Math.sin(p1.yaw), z: p1.z + lx * Math.sin(p1.yaw) + lz * Math.cos(p1.yaw), yaw: p1.yaw });
  if (P0.pressPlate) P0.pressPlate.position.y = -0.42 * pp.plate; if (P0.pressWheel) { P0.pressWheel.rotation.order = 'YXZ'; P0.pressWheel.rotation.x = pp.wheel; } if (P0.pressRoller) setP(P0.pressRoller, rel(0, -0.5 + pp.roller * 0.95)); if (P0.pressSheet) { setP(P0.pressSheet, rel(0, 0.1 - pp.sheet * 0.75)); hide('pressSheet', !pp.busy); }
  void dt;
}
export { DRAW };

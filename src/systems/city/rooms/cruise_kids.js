// "כוכב הים" — חדר המשחקים לילדים (r7-cruise): נכנסים מהחוף (שטיח חול), ומפליגים בספינת משחק אל קיר של ים גזור מנייר.
// פעולות: רכבת העץ נוסעת במסילה, פעמון הספינה, ומגדל קוביות ספוג שנופל בכיף.
import * as THREE from 'three';
import { m, C, lamp, hoop, disc, band, porthole, rose } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';
import { fan, ring, tri2, hull, helm, portal, plate, plateEdge, dolphin, plushFish } from './cruise_shop.js';

const P = Math.PI, P2 = P * 2, [X0, Z0, X1, Z1] = ROOM.kids, F = (c, o) => m('flat', c, o);
const WHITE = F('#fbfaf4', { gloss: 0.2 }), YEL = F('#f6c33c', { gloss: 0.2 }), CORAL = F('#f0776a', { gloss: 0.2 }), BLUE = F('#2f86c4', { gloss: 0.2 }), SKYB = F('#8fd0e6', { gloss: 0.2 }), MINT = F('#6cc7b4', { gloss: 0.2 }), NAVY = F('#1f4d86', { gloss: 0.2 }), DARK = F('#1d2a36'), WOOD = m('veneer', '#d9a868', { gloss: 0.25 }), WOODM = m('veneer', '#b57b45', { gloss: 0.25 });
const TOYS = [CORAL, YEL, BLUE, MINT, WHITE], foam = (c) => m('vinyl', c, { gloss: 0.25 }), FOAM = ['#f0776a', '#f6c33c', '#3f9bd0', '#6cc7b4'].map(foam);
const T = { x: -9.75, z: 9.45, h: 0.56, r: 0.41, a: 0.42 };                       // שולחן הרכבת והמסילה (אצטדיון: קשתות r, ישרים 2a)
const SHIP = [-6.75, 6.05, P / 2 + 0.33], DECK = 0.62, L = 4.3, B = 1.75;          // ספינת המשחק: החרטום ימינה ואל הפתח
const TOWER = { x: -3.0, z: 7.5 }, BLOCK = 0.36;                                 // מגדל הקוביות
const at = (lx, lz, dy = 0) => { const c = Math.cos(SHIP[2]), s = Math.sin(SHIP[2]); return { x: SHIP[0] + lx * c - lz * s, z: SHIP[1] + lx * s + lz * c, yaw: SHIP[2] + dy }; };

// ---------- גזירי נייר ----------
/** מצולע שטוח על קיר הציור: pts ב-(X, Y) כמו שרואה הצופה (X ימינה) */
function cut(g, pts, k, mt, ox, dy = 0) {
  const v = pts.map((p) => new THREE.Vector2(p[0], p[1])), tr = THREE.ShapeUtils.triangulateShape(v, []), f = g.n; for (const p of pts) g.v(ox - p[0], p[1] + dy, -k * 0.014, 0, 0, -1, p[0], p[1], mt, 1, 1);
  for (const [a, b, c] of tr) { const A = v[a], q = (v[b].x - A.x) * (v[c].y - A.y) - (v[b].y - A.y) * (v[c].x - A.x); if (q > 0) g.tri(f + a, f + b, f + c); else g.tri(f + a, f + c, f + b); }
}
const curve = (list, n = 5) => { const o = []; for (let i = 0; i < list.length; i++) { const N = list.length, p = [-1, 0, 1, 2].map((d) => list[(i + d + N) % N]); for (let k = 0; k < n; k++) { const t = k / n, c = (j) => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t); o.push([c(0), c(1)]); } } return o; };
const place = (pts, X, Y, s, d = 1) => pts.map((p) => [X + p[0] * s * d, Y + p[1] * s]);
const oval = (rx, ry, n = 16) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * P2) * rx, Math.sin((i / n) * P2) * ry]);
const FISH = curve([[0.5, 0], [0.28, 0.24], [-0.05, 0.3], [-0.38, 0.1], [-0.38, -0.1], [-0.05, -0.28], [0.28, -0.22]], 4), TAIL = [[-0.34, 0], [-0.68, 0.27], [-0.6, 0], [-0.68, -0.27]], FIN = [[0.16, 0.24], [-0.1, 0.45], [-0.2, 0.22]];
/** דג גזור: d — לאן שוחה (1 ימינה) */
function fish(g, X, Y, s, d, c, c2, k, ox) { cut(g, place(TAIL, X, Y, s, d), k, c2, ox); cut(g, place(FIN, X, Y, s, d), k, c2, ox); cut(g, place(FISH, X, Y, s, d), k + 1, c, ox); cut(g, place([[0.06, 0.29], [-0.06, 0.29], [-0.1, 0], [-0.06, -0.275], [0.06, -0.275], [0.02, 0]], X, Y, s, d), k + 2, c2, ox); cut(g, place(oval(0.065, 0.065, 10), X + 0.27 * s * d, Y + 0.05 * s, s), k + 2, WHITE, ox); cut(g, place(oval(0.034, 0.034, 8), X + 0.285 * s * d, Y + 0.05 * s, s), k + 3, DARK, ox); }
const WHALE = curve([[1.25, 0.02], [1.12, 0.42], [0.6, 0.62], [-0.1, 0.5], [-0.7, 0.18], [-1.12, 0.22], [-1.3, 0.55], [-1.42, 0.5], [-1.3, 0.1], [-0.95, -0.2], [-0.3, -0.45], [0.5, -0.5], [1.05, -0.34]], 4), BELLY = curve([[1.2, -0.08], [0.7, -0.16], [0, -0.22], [-0.6, -0.22], [-0.3, -0.42], [0.5, -0.48], [1.02, -0.34]], 4), FLUKE = curve([[-1.3, 0.38], [-1.5, 0.72], [-1.85, 0.74], [-1.62, 0.52], [-1.36, 0.42], [-1.25, 0.5], [-1.08, 0.8], [-0.95, 0.72], [-1.12, 0.45]], 3);
const DROP = curve([[0, 0.12], [0.06, 0], [0, -0.07], [-0.06, 0]], 3);
function mural(K) {
  const w = X1 - X0 - 0.16, ox = w / 2, p = K.wall('n', (X1 - X0) / 2, 0.012);
  K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => {
    const wave = (y, amp, len, ph, y0 = 0.1, n = 56) => { const o = [[0, y0]]; o.push([w, y0]); for (let i = n; i >= 0; i--) { const x = (i / n) * w, t = (x / len + ph) % 1; o.push([x, y + amp * (Math.sin(t * P2) + 0.25 * Math.sin(t * P2 * 2 + 1))]); } return o; };
    cut(g, [[0, 0.1], [w, 0.1], [w, 3.58], [0, 3.58]], 0, F('#cdeaf3'), ox); cut(g, oval(0.42, 0.42, 26).map(([a, b]) => [a + 1.3, b + 3.02]), 1, F('#ffd45e', { glow: 0.25 }), ox);
    for (const [X, Y, s] of [[3.2, 3.2, 1], [6.1, 3.3, 0.8], [8.9, 3.12, 1.1]]) for (const [a, b, r] of [[-0.34, 0, 0.17], [0, 0.07, 0.24], [0.34, 0, 0.18]]) cut(g, oval(r * 1.5 * s, r * 0.75 * s).map((q) => [q[0] + X + a * s, q[1] + Y + b * s]), 1, WHITE, ox);
    cut(g, wave(2.66, 0.07, 1.5, 0.1), 2, F('#8fd3e2'), ox); cut(g, wave(2.4, 0.08, 1.9, 0.5), 3, F('#5bb9d2'), ox); cut(g, wave(1.95, 0.1, 2.6, 0.2), 4, F('#3a9fc2'), ox); cut(g, wave(1.25, 0.12, 3.3, 0.7), 5, F('#2b83ae'), ox);
    cut(g, wave(0.52, 0.12, 4.1, 0.35), 6, F('#f3dca0'), ox); cut(g, wave(0.36, 0.08, 2.9, 0.9), 7, F('#e8c983'), ox);
    // אלמוגים ואצות
    const coral = (X, Y, s, c, k) => { const br = (x, y, a, l, wd, n) => { const x2 = x + Math.sin(a) * l, y2 = y + Math.cos(a) * l, nx = Math.cos(a) * wd, ny = -Math.sin(a) * wd; cut(g, [[x - nx, y - ny], [x + nx, y + ny], [x2 + nx * 0.8, y2 + ny * 0.8], [x2 - nx * 0.8, y2 - ny * 0.8]], k, c, ox); cut(g, oval(wd * 0.98, wd * 0.98, 9).map((q) => [q[0] + x2, q[1] + y2]), k, c, ox); if (n) { br(x2, y2, a - 0.5, l * 0.72, wd * 0.8, n - 1); br(x2, y2, a + 0.52, l * 0.78, wd * 0.8, n - 1); } }; br(X, Y, 0.04, 0.3 * s, 0.06 * s, 2); };
    const weed = (X, Y, h, c, k, ph) => { const a = [], b = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = X + Math.sin(t * 5 + ph) * 0.09, q = 0.055 * (1 - t * 0.85); a.push([x + q, Y + t * h]); b.unshift([x - q, Y + t * h]); } cut(g, [...a, ...b], k, c, ox); };
    for (const [X, Y, s, c] of [[0.55, 0.42, 1.25, CORAL], [2.55, 0.4, 0.9, F('#f5a35c')], [6.5, 0.4, 0.95, YEL], [8.55, 0.42, 1.2, CORAL], [9.45, 0.38, 0.9, F('#e98fb0')]]) coral(X, Y, s, c, 9);
    for (const [X, h, ph, c] of [[1.15, 1.1, 0, '#4fae86'], [1.38, 0.8, 1, '#78c49a'], [3.0, 1.15, 2, '#4fae86'], [7.05, 1.25, 1.5, '#4fae86'], [7.3, 0.85, 0.4, '#78c49a'], [9.05, 1.0, 2.4, '#4fae86']]) weed(X, 0.36, h, F(c), 8, ph);
    // לוויתן מחייך עם סילון מים
    const WX = 8.05, WY = 1.86, WS = 0.92; cut(g, place(FLUKE, WX, WY, WS), 9, F('#24689c'), ox); cut(g, place(WHALE, WX, WY, WS), 10, F('#2a76ad'), ox); cut(g, place(BELLY, WX, WY, WS), 11, F('#e4f2f4'), ox); for (let i = 0; i < 4; i++) cut(g, [[0.9 - i * 0.02, -0.2 - i * 0.055], [0.1, -0.25 - i * 0.055], [0.1, -0.262 - i * 0.055], [0.9 - i * 0.02, -0.212 - i * 0.055]].map((q) => [WX + q[0] * WS, WY + q[1] * WS]), 12, F('#a8cbd8'), ox);
    cut(g, place(oval(0.075, 0.085, 12), WX + 0.84 * WS, WY + 0.12 * WS, WS), 12, WHITE, ox); cut(g, place(oval(0.042, 0.05, 10), WX + 0.86 * WS, WY + 0.12 * WS, WS), 13, DARK, ox); cut(g, place(oval(0.085, 0.04, 10), WX + 0.7 * WS, WY - 0.03 * WS, WS), 12, F('#f0a59a'), ox); cut(g, place(curve([[0.2, 0], [-0.12, -0.3], [-0.34, -0.36], [-0.22, -0.02]], 4), WX + 0.1 * WS, WY - 0.12 * WS, WS), 13, F('#24689c'), ox);
    for (const [a, b, s] of [[0, 0.74, 1.3], [-0.16, 0.92, 1.1], [0.17, 0.93, 1.1], [-0.33, 0.84, 0.9], [0.35, 0.84, 0.9], [0, 1.02, 1]]) cut(g, place(DROP, WX + (0.42 + a) * WS, WY + b * WS, s), 9, F('#e9f8fb'), ox);
    // דגים, צב וכוכבי ים
    fish(g, 1.0, 1.95, 0.72, 1, CORAL, WHITE, 9, ox); fish(g, 2.2, 1.5, 0.5, 1, YEL, F('#f08a3a'), 9, ox); fish(g, 0.65, 1.25, 0.42, 1, F('#e98fb0'), WHITE, 9, ox); fish(g, 2.75, 2.15, 0.42, 1, MINT, NAVY, 9, ox); fish(g, 6.05, 2.12, 0.55, -1, YEL, WHITE, 9, ox); fish(g, 6.3, 1.35, 0.6, -1, CORAL, YEL, 9, ox); fish(g, 9.3, 1.12, 0.46, -1, MINT, WHITE, 9, ox); fish(g, 8.0, 0.98, 0.42, -1, F('#f08a3a'), WHITE, 9, ox);
    for (const [X, Y, r, c] of [[1.95, 0.28, 0.15, CORAL], [7.75, 0.27, 0.14, YEL], [5.0, 0.3, 0.13, CORAL]]) cut(g, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * P2 + P / 2, q = i % 2 ? r * 0.48 : r; return [X + Math.cos(a) * q, Y + Math.sin(a) * q]; }), 9, c, ox);
    for (let i = 0; i < 22; i++) { const X = [0.4, 1.75, 2.6, 3.3, 5.6, 6.75, 9.55][i % 7] + ((i * 37) % 11) * 0.02, Y = 0.95 + ((i * 53) % 29) * 0.055, r = 0.022 + (i % 4) * 0.012; cut(g, oval(r, r, 9).map((q) => [q[0] + X, q[1] + Y]), 8, F('#d3f0f6'), ox); }
  });
}

// ---------- רכבת העץ ----------
const LEN = 4 * T.a + P2 * T.r;
/** נקודה על המסילה: s במטרים → [x, z, yaw] יחסית לשולחן */
function track(s) {
  s = ((s % LEN) + LEN) % LEN; const { a, r } = T, q = P * r; if (s < 2 * a) return [-a + s, r, P / 2]; s -= 2 * a; if (s < q) { const t = s / r; return [a + Math.sin(t) * r, Math.cos(t) * r, P / 2 - t]; } s -= q; if (s < 2 * a) return [a - s, -r, -P / 2]; s -= 2 * a; const t = s / r; return [-a - Math.sin(t) * r, -Math.cos(t) * r, -P / 2 - t];
}
const wheels = (g, zs, w = 0.05) => { for (const z of zs) for (const s of [-1, 1]) g.rod([s * w, 0.02, z], [s * (w + 0.012), 0.02, z], 0.02, DARK, 9); };
function loco(g) { wheels(g, [-0.045, 0, 0.045]); g.box(0, 0.022, 0, 0.082, 0.022, 0.17, NAVY, { ao: 1 }); g.rod([0, 0.074, -0.085], [0, 0.074, 0.025], 0.034, CORAL, 12); fan(g, [0, 0.074, -0.0855], [-1, 0, 0], [0, 1, 0], 0.034, YEL, 12); g.box(0, 0.044, 0.055, 0.084, 0.085, 0.062, CORAL, { ao: 1 }); g.box(0, 0.128, 0.055, 0.1, 0.014, 0.08, YEL, { ao: 1, bottom: true }); g.cyl(0, 0.1, -0.055, 0.011, 0.018, 0.045, NAVY, 9); g.ball(0, 0.11, -0.012, 0.014, 0.012, 0.014, YEL, 8, 5); }
const wagon = (c, load) => (g) => { wheels(g, [-0.04, 0.04]); g.box(0, 0.022, 0, 0.08, 0.018, 0.13, NAVY, { ao: 1 }); g.box(0, 0.04, 0, 0.084, 0.045, 0.125, c, { ao: 1 }); if (load) for (let i = 0; i < 5; i++) g.ball(((i % 2) - 0.5) * 0.035, 0.088, -0.042 + i * 0.021, 0.018, 0.018, 0.018, TOYS[i], 7, 5); else { g.box(0, 0.085, 0, 0.06, 0.03, 0.05, WOODM, { ao: 1 }); g.box(0, 0.085, 0.043, 0.05, 0.022, 0.025, YEL, { ao: 1 }); } };
function trainTable(K) {
  const W = 2.0, D = 1.3; K.put([T.x, T.z, 0], W, D, T.h, (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * (W / 2 - 0.12), 0, z * (D / 2 - 0.12), 0.045, 0.06, T.h - 0.08, [CORAL, YEL, BLUE, MINT][(x > 0) * 2 + (z > 0)], 12); g.box(0, T.h - 0.1, 0, W, 0.1, D, WHITE, { bev: 0.02, bottom: true }); g.box(0, T.h - 0.075, 0, W + 0.012, 0.04, D + 0.012, YEL, { ao: 1 }); for (const s of [-1, 1]) { g.box(0, T.h, s * (D / 2 - 0.02), W, 0.045, 0.04, WOOD, { ao: 1 }); g.box(s * (W / 2 - 0.02), T.h, 0, 0.04, 0.045, D - 0.08, WOOD, { ao: 1 }); }
    const y = T.h; g.flat(-W / 2 + 0.04, -D / 2 + 0.04, W / 2 - 0.04, D / 2 - 0.04, y + 0.003, F('#9ed3a0'), true); // דשא
    const n = 44; for (let i = 0; i < n; i++) { const a = track((i / n) * LEN), b = track(((i + 1) / n) * LEN), e = (q, d) => [q[0] + Math.cos(q[2]) * d, y + 0.018, q[1] + Math.sin(q[2]) * d]; for (const d of [-0.03, 0.03]) g.rod(e(a, d), e(b, d), 0.0055, WOODM, 4); const p = e(a, -0.055), q = e(a, 0.055); g.rod([p[0], y + 0.008, p[2]], [q[0], y + 0.008, q[2]], 0.011, WOOD, 4); }
    // אגם, עצים, תחנה, ומנהרה בהר על הישר האחורי
    disc(g, -0.2, y + 0.006, -0.02, 0, 0.17, F('#58b7d4', { gloss: 0.6 }), true, 18); for (const [x, z, s] of [[0.12, -0.17, 1], [0.3, -0.12, 0.8], [-0.86, 0.5, 1.1], [0.86, -0.5, 1.1], [0.87, 0.5, 0.9], [-0.87, -0.48, 0.9], [-0.45, 0.15, 0.7]]) { g.cyl(x, y, z, 0.012 * s, 0.01 * s, 0.05 * s, WOODM, 6); g.cyl(x, y + 0.04 * s, z, 0.062 * s, 0.002, 0.14 * s, F('#3f9a68'), 9, { bottom: true }); }
    g.box(0.24, y, 0.14, 0.24, 0.1, 0.13, WHITE, { ao: 1 }); g.box(0.24, y + 0.1, 0.14, 0.28, 0.02, 0.17, CORAL, { ao: 1 }); g.box(0.24, y + 0.12, 0.14, 0.2, 0.025, 0.1, CORAL, { ao: 1, bev: 0.02 }); for (const x of [0.17, 0.31]) g.box(x, y + 0.035, 0.208, 0.045, 0.045, 0.006, NAVY, { ao: 1 }); g.box(0.24, y, 0.208, 0.04, 0.075, 0.006, YEL, { ao: 1 });
    const G2 = F('#69b583'); for (let i = 0; i < 9; i++) { const a = (i / 9) * P, b = ((i + 1) / 9) * P, p = (t, r, x) => [x, y + Math.sin(t) * r * 1.05, -T.r + Math.cos(t) * r]; for (const [r, s] of [[0.19, 1], [0.105, -1]]) { const q = [p(a, r, -0.22), p(b, r, -0.22), p(b, r, 0.22), p(a, r, 0.22)], nn = [0, Math.sin((a + b) / 2) * s, Math.cos((a + b) / 2) * s], uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; if (s > 0) g.quad(q[3], q[2], q[1], q[0], nn, G2, uv); else g.quad(q[0], q[1], q[2], q[3], nn, F('#4a5a52'), uv); } for (const s of [-1, 1]) { const x = s * 0.22, q = [p(a, 0.105, x), p(a, 0.19, x), p(b, 0.19, x), p(b, 0.105, x)], uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; if (s > 0) g.quad(q[3], q[2], q[1], q[0], [1, 0, 0], F('#c9b48a'), uv); else g.quad(q[0], q[1], q[2], q[3], [-1, 0, 0], F('#c9b48a'), uv); } }
  }, { a: 0.4 });
  for (const [i, f] of [loco, wagon(YEL, true), wagon(MINT, false)].entries()) { const q = track(START - i * GAP); K.prop('kid_train' + i, [T.x + q[0], T.z + q[1], q[2]], f, { y: T.h + 0.024 }); }
}
const START = 0.62, GAP = 0.175;

// ---------- ספינת המשחק ----------
function playShip(K) {
  K.put(SHIP, B - 0.15, L * 0.78, 1.0, (g) => {
    const H = 1.02, P3 = hull(g, 0, 0.02, 0, L, B, H, [[0.2, CORAL], [0.52, F('#2f86c4', { gloss: 0.35 })], [0.72, WHITE], [1, F('#2f86c4', { gloss: 0.35 })]], m('wood', '#dcae74', { gloss: 0.2 }), { n: 14, deck: H - DECK + 0.02, sheer: 0.34, rail: YEL, railR: 0.045, inM: WHITE });
    for (const s of [-1, 1]) for (const t of [0.2, 0.36, 0.52]) { const a = P3(t, 0.4, s), b = P3(t + 0.04, 0.4, s), c = P3(t + 0.02, 0.46, s), d = P3(t + 0.02, 0.36, s), u = [b[0] - a[0], 0, b[2] - a[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], nu = Math.hypot(...u), nv = Math.hypot(...v); let U = u.map((q) => (q / nu) * (s > 0 ? 1 : -1)), V = v.map((q) => q / nv), N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const o = (e) => [(a[0] + b[0]) / 2 + N[0] * e, 0.02 + H * 0.4 + 0.02, (a[2] + b[2]) / 2 + N[2] * e]; ring(g, o(0.02), U, V, 0.115, 0.024, YEL, 16, 5); fan(g, o(0.018), U, V, 0.115, F('#cdeefa', { glow: 0.35, gloss: 0.6 }), 16); }
    // מדרגות עלייה בצד של הפתח
    for (let i = 0; i < 3; i++) g.box(B / 2 + 0.42 - i * 0.16, 0, 0.55, 0.2, 0.2 + i * 0.22, 0.62, [CORAL, YEL, WHITE][i], { bev: 0.02 });
    // תורן, מפרש מפוספס ודגל עם שושנת רוחות; בלי מוט רוחבי
    const mz = 0.28; g.cyl(0, DECK, mz, 0.065, 0.045, 2.55, WOOD, 12); g.ball(0, DECK + 2.58, mz, 0.075, 0.075, 0.075, YEL, 10, 7); g.cyl(0, DECK, mz, 0.12, 0.1, 0.08, YEL, 14);
    const sail = (za, zb, y0, y1, hy, cs) => { const n = 6; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, q = (t, e) => { const w = 1 - t, z = za + (zb - za) * w * e; return [Math.sin(w * e * P) * 0.12, y0 + (y1 - y0) * t + (1 - t) * e * hy, z]; }; for (let e = 0; e < 3; e++) { const a = q(t0, e / 3), b = q(t0, (e + 1) / 3), c = q(t1, (e + 1) / 3), d = q(t1, e / 3), uv = [a, b, c, d].map((r) => [r[2], r[1]]), mt = cs[i % 2]; g.quad(a, b, c, d, [-1, 0, 0], mt, uv); g.quad(b, a, d, c, [1, 0, 0], mt, [uv[1], uv[0], uv[3], uv[2]]); } } };
    sail(mz + 0.07, 1.72, 1.42, 3.0, 0.02, [WHITE, CORAL]); sail(mz - 0.07, -1.35, 2.08, 3.0, -0.04, [YEL, WHITE]);
    g.rod([0, 2.95, mz - 0.03], [0, 1.42, -L / 2 + 0.12], 0.009, WHITE, 4); g.rod([0, 3.05, mz + 0.03], [0, 1.1, L / 2 - 0.1], 0.009, WHITE, 4);
    // עמוד ההגה
    g.box(0, DECK, -0.74, 0.2, 0.5, 0.16, WOOD, { bev: 0.02 }); g.box(0, DECK, -0.74, 0.3, 0.05, 0.26, YEL, { bev: 0.01 });
    // מגלשה מהירכתיים אל בריכת הכדורים
    const s0 = [DECK + 0.42, L / 2 - 0.22], s1 = [0.36, L / 2 + 1.16], n = 9, y = (t) => s0[0] + (s1[0] - s0[0]) * (t * t * (3 - 2 * t) * 0.65 + t * 0.35), z = (t) => s0[1] + (s1[1] - s0[1]) * t, w = 0.27, SL = F('#ffd45e', { gloss: 0.5 });
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ny = [0, 0.8, 0.6], uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; g.quad([-w, y(b), z(b)], [w, y(b), z(b)], [w, y(a), z(a)], [-w, y(a), z(a)], ny, SL, uv); g.quad([-w, y(a) - 0.04, z(a)], [w, y(a) - 0.04, z(a)], [w, y(b) - 0.04, z(b)], [-w, y(b) - 0.04, z(b)], [0, -1, 0], CORAL, uv, 0.8); for (const s of [-1, 1]) { const o = [[s * w, y(a) - 0.05, z(a)], [s * w, y(b) - 0.05, z(b)], [s * w, y(b) + 0.13, z(b)], [s * w, y(a) + 0.13, z(a)]]; g.quad(o[1], o[0], o[3], o[2], [1, 0, 0], CORAL, uv); g.quad(o[0], o[1], o[2], o[3], [-1, 0, 0], CORAL, uv); g.rod([s * w, y(a) + 0.13, z(a)], [s * w, y(b) + 0.13, z(b)], 0.024, WHITE, 6); } }
    g.box(0, DECK, L / 2 - 0.4, 0.62, 0.3, 0.34, YEL, { bev: 0.02 });
    for (const s of [-1, 1]) g.rod([s * 0.22, 0, L / 2 + 0.45], [s * 0.22, y(0.48), L / 2 + 0.45], 0.028, WHITE, 7);
    // זרוע הפעמון
    g.cyl(B / 2 + 0.16, 0, -0.52, 0.1, 0.08, 0.05, YEL, 14); g.cyl(B / 2 + 0.16, 0.05, -0.52, 0.04, 0.035, 1.42, WHITE, 10); { const p = [[0, 1.44], [0.04, 1.6], [0.16, 1.66], [0.3, 1.62]]; for (let i = 0; i < 3; i++) g.rod([B / 2 + 0.16 + p[i][0], p[i][1], -0.52], [B / 2 + 0.16 + p[i + 1][0], p[i + 1][1], -0.52], 0.032, WHITE, 8); for (const [a, b] of p) g.ball(B / 2 + 0.16 + a, b, -0.52, 0.034, 0.034, 0.034, WHITE, 8, 5); }
  });
  { const a = at(B / 2 + 0.6, 0.55); K.solid(a.x, a.z, 0.5, 0.62, SHIP[2], 0.4, { a: 0.4 }); const s = at(0, L / 2 + 0.45); K.solid(s.x, s.z, 0.6, 1.5, SHIP[2], 0.8, { a: 0.4 }); const b = at(0, -L * 0.45); K.solid(b.x, b.z, 0.5, 0.5, SHIP[2], 1, { noShadow: true }); }
  const h = at(0, -0.87); K.prop('kid_wheel', [h.x, h.z, SHIP[2]], (g) => { helm(g, 0, 0, 0, 0.34, { wood: WOODM, brass: YEL, n: 20 }); }, { y: DECK + 0.62 });
  const b = at(B / 2 + 0.44, -0.52); K.prop('kid_bell', [b.x, b.z, SHIP[2]], (g) => { g.rod([0, 0.02, 0], [0, -0.05, 0], 0.012, C.brassD, 6); g.ball(0, -0.07, 0, 0.062, 0.05, 0.062, C.brass, 14, 6); g.cyl(0, -0.2, 0, 0.115, 0.06, 0.13, C.brass, 16, { noTop: true, bottom: true }); hoop(g, 0, -0.2, 0, 0.115, 0.012, C.brass, 16, 0, P2, 5); g.ball(0, -0.215, 0, 0.026, 0.026, 0.026, C.brassD, 8, 5); g.rod([0, -0.21, 0], [0, -0.42, 0], 0.007, CORAL, 5); g.ball(0, -0.43, 0, 0.022, 0.022, 0.022, CORAL, 7, 5); }, { y: 1.6 });
  // הדגל: שושנת רוחות פשוטה, משני הצדדים
  for (const [s, y] of [[1, SHIP[2] + P / 2], [-1, SHIP[2] - P / 2]]) { const f = at(s * 0.012, 0.28 + 0.36); K.sign({ x: f.x, z: f.z, y: DECK + 2.2, w: 0.6, h: 0.38, yaw: y, key: 'cruise-kflag', px: 150, draw: (c, w, H2) => { c.fillStyle = '#1f4d86'; c.fillRect(0, 0, w, H2); c.fillStyle = '#f6c33c'; c.fillRect(0, 0, w, H2 * 0.08); c.fillRect(0, H2 * 0.92, w, H2 * 0.08); rose(c, w / 2, H2 / 2, H2 * 0.38, '#ffffff', '#f6c33c'); } }); }
}
function ballPit(K) {
  const c = at(0, L / 2 + 1.75), r = 0.82; K.put([c.x, c.z, 0], r * 1.75, r * 1.75, 0.45, (g) => {
    const n = 12; for (let i = 0; i < n; i++) { const a0 = (i / n) * P2, a1 = ((i + 1) / n) * P2, mt = FOAM[i % 4]; band(g, 0, 0, r, 0, 0.42, mt, true, 3, a0, a1); band(g, 0, 0, r - 0.14, 0.2, 0.42, mt, false, 3, a0, a1); disc(g, 0, 0.42, 0, r - 0.14, r, mt, true, 3, a0, a1); }
    disc(g, 0, 0.27, 0, 0, r - 0.14, BLUE, true, 24); const N = 64; for (let i = 0; i < N; i++) { const q = Math.sqrt((i + 0.5) / N) * (r - 0.21), a = i * 2.39996; g.ball(Math.cos(a) * q, 0.3 + ((i * 7) % 5) * 0.014, Math.sin(a) * q, 0.075, 0.075, 0.075, TOYS[(i * 3 + (i >> 2)) % 5], 7, 5); }
  }, { a: 0.5 });
}

// ---------- רהיטים ----------
const stool = (K, x, z, c) => K.put([x, z, 0], 0.34, 0.34, 0.36, (g) => { for (let i = 0; i < 4; i++) { const a = i * P / 2 + P / 4; g.rod([Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14], [Math.cos(a) * 0.1, 0.32, Math.sin(a) * 0.1], 0.02, WOOD, 6); } g.cyl(0, 0.31, 0, 0.17, 0.175, 0.06, c, 18, { bottom: true }); }, { a: 0.4 });
const beanbag = (K, x, z, yaw, c) => K.put([x, z, yaw], 0.8, 0.8, 0.45, (g) => { const mt = m('fabric', c); g.ball(0, 0.22, -0.02, 0.47, 0.235, 0.46, mt, 18, 8); g.ball(0, 0.36, 0.13, 0.42, 0.36, 0.31, mt, 16, 9); g.box(0, 0.6, 0.31, 0.12, 0.05, 0.14, WHITE, { bev: 0.015 }); }, { a: 0.6 });
/** קופסאות משחק על מדף: שוכבות בערימות ועומדות */
function gameShelf(K, p) {
  const w = 3.0, h = 1.5, d = 0.4; K.put(p, w, d, h, (g) => {
    g.box(0, 0, 0.02, w - 0.06, 0.07, d - 0.06, NAVY); g.box(0, 0.07, d / 2 - 0.015, w, h - 0.07, 0.03, F('#bfe3ec')); for (const y of [0.07, 0.53, 0.99]) g.box(0, y, 0, w, 0.035, d, WHITE, { ao: 1, bottom: true }); g.box(0, h - 0.04, 0, w + 0.05, 0.05, d + 0.04, YEL, { bev: 0.015, bottom: true }); for (let i = 0; i < 5; i++) g.box(-w / 2 + 0.018 + (i * (w - 0.036)) / 4, 0.07, 0, 0.036, h - 0.1, d, WHITE, { ao: 1 });
    const cw = (w - 0.036) / 4, cs = [CORAL, BLUE, YEL, MINT, NAVY, F('#f5a35c'), F('#e98fb0')]; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const x = -w / 2 + 0.018 + cw * (i + 0.5), y = 0.105 + j * 0.46, q = i + j * 4, W = cw - 0.1; if (j === 0) { g.box(x, y, -0.02, W, 0.28, 0.3, TOYS[(q + 1) % 4], { ao: 1, noTop: true }); g.box(x, y + 0.24, -0.172, W * 0.34, 0.03, 0.006, WHITE, { ao: 1 }); g.flat(x - W / 2, -0.17, x + W / 2, 0.13, y + 0.2, NAVY, true); for (let k = 0; k < 5; k++) g.ball(x - W / 2 + 0.08 + k * (W - 0.16) / 4, y + 0.26, -0.03 + (k % 2) * 0.07, 0.065, 0.065, 0.065, cs[(k + q) % 7], 7, 5); }
      else if ((i + j) % 2) for (let k = 0; k < 4; k++) { const a = W - (k * 0.04), c = cs[(q * 2 + k) % 7]; g.box(x, y + k * 0.072, -0.01, a, 0.068, 0.28, c, { ao: 1 }); g.box(x, y + k * 0.072 + 0.016, -0.153, a * 0.5, 0.034, 0.006, WHITE, { ao: 1 }); }
      else for (let k = 0; k < 7; k++) { const b = 0.066 + (k % 3) * 0.01, hh = 0.24 + ((k * 5) % 4) * 0.032, c = cs[(q + k * 3) % 7]; g.box(x - W / 2 + 0.05 + k * 0.083, y, 0, b, hh, 0.26, c, { ao: 1 }); g.box(x - W / 2 + 0.05 + k * 0.083, y + hh * 0.6, -0.133, b * 0.7, 0.05, 0.006, WHITE, { ao: 1 }); }
    }
    // על המדף: גלובוס, מגדלור צעצוע ודולפין
    g.cyl(-1.1, h + 0.01, 0, 0.09, 0.07, 0.03, WOODM, 14); g.ball(-1.1, h + 0.19, 0, 0.135, 0.135, 0.135, F('#4aa5cf', { gloss: 0.4 }), 14, 9); for (const [a, b, r] of [[0.4, 0.05, 0.06], [-0.5, 0.02, 0.07], [0.05, -0.06, 0.05]]) g.ball(-1.1 + Math.sin(a) * 0.1, h + 0.19 + b, -Math.cos(a) * 0.1, r, r * 0.9, 0.045, F('#7cc58a'), 8, 5); dolphin(g, -0.35, h + 0.01, 0, 1.5); plushFish(g, 0.4, h + 0.01, 0, 1.6, YEL); for (let i = 0; i < 4; i++) g.cyl(1.1, h + 0.01 + i * 0.1, 0, 0.1 - i * 0.012, 0.088 - i * 0.012, 0.1, i % 2 ? CORAL : WHITE, 12, { noTop: true }); g.cyl(1.1, h + 0.41, 0, 0.045, 0.045, 0.07, C.warm, 10); g.cyl(1.1, h + 0.48, 0, 0.065, 0.001, 0.07, CORAL, 12);
  });
}
/** פינת ספוג: קשת, גלילים וקוביות */
function foamCorner(K) {
  K.put([-2.35, 4.75, -P / 2 - 0.35], 1.5, 0.5, 1.2, (g) => { for (const s of [-1, 1]) g.box(s * 0.52, 0, 0, 0.4, 0.42, 0.42, s > 0 ? FOAM[0] : FOAM[2], { bev: 0.03 }); const n = 10, r0 = 0.32, r1 = 0.72, y = 0.42, uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; for (let i = 0; i < n; i++) { const a = (i / n) * P, b = ((i + 1) / n) * P, q = (t, r, z) => [Math.cos(t) * r, y + Math.sin(t) * r, z], c = (a + b) / 2; g.quad(q(b, r1, -0.21), q(a, r1, -0.21), q(a, r1, 0.21), q(b, r1, 0.21), [Math.cos(c), Math.sin(c), 0], FOAM[1], uv); g.quad(q(a, r0, -0.21), q(b, r0, -0.21), q(b, r0, 0.21), q(a, r0, 0.21), [-Math.cos(c), -Math.sin(c), 0], FOAM[1], uv, 0.85); g.quad(q(a, r0, -0.21), q(a, r1, -0.21), q(b, r1, -0.21), q(b, r0, -0.21), [0, 0, -1], FOAM[1], uv); g.quad(q(b, r0, 0.21), q(b, r1, 0.21), q(a, r1, 0.21), q(a, r0, 0.21), [0, 0, 1], FOAM[1], uv); } });
  K.put([-3.55, 4.25, 0.3], 0.5, 0.5, 0.5, (g) => { g.cyl(0, 0, 0, 0.25, 0.25, 0.4, FOAM[3], 18); g.cyl(0, 0.4, 0, 0.25, 0.02, 0.34, FOAM[0], 18); });
}
function mobile(g) { const fishes = [[0, 0.42, CORAL], [1, 0.62, YEL], [2, 0.36, BLUE], [3, 0.55, MINT], [4, 0.4, F('#e98fb0')], [5, 0.66, F('#f5a35c')]]; hoop(g, 0, 0, 0, 0.42, 0.014, WOOD, 20, 0, P2, 5); for (let i = 0; i < 3; i++) { const a = (i / 3) * P2; g.rod([Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [0, 0.34, 0], 0.005, WHITE, 4); } g.rod([0, 0.34, 0], [0, 0.62, 0], 0.006, WHITE, 4);
  for (const [i, d, c] of fishes) { const a = (i / 6) * P2, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42, s = 0.34, tx = -Math.sin(a), tz = Math.cos(a), q = (u, v) => [x + tx * u * s, -d + v * s, z + tz * u * s], N = [Math.cos(a), 0, Math.sin(a)], uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; g.rod([x, 0, z], [x, -d + 0.09, z], 0.004, WHITE, 3); const body = Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * P2) * 0.42, Math.sin((k / 12) * P2) * 0.27]); for (let k = 0; k < 12; k += 2) { const A = body[k], B = body[k + 1], D = body[(k + 2) % 12]; g.quad(q(0, 0), q(...D), q(...B), q(...A), N, c, uv); g.quad(q(0, 0), q(...A), q(...B), q(...D), N.map((v) => -v), c, uv); } tri2(g, q(-0.34, 0), q(-0.68, 0.24), q(-0.68, -0.24), N, WHITE); for (const s2 of [-1, 1]) { const e = q(0.24, 0.06); g.ball(e[0] + N[0] * s2 * 0.004, e[1], e[2] + N[2] * s2 * 0.004, 0.014, 0.014, 0.014, DARK, 6, 4); } } }

function kids(K) {
  const g = K.G; portal(K, -7, Z1, 3, 2.75, WHITE, CORAL, { draw: plate('חדר המשחקים', '#2f86c4', '#ffffff', '#ffd45e') });
  mural(K);
  // הרצפה: ים, גל לבן וחוף חול ליד הפתח
  const shore = (x) => 10.35 + 0.42 * Math.sin(x * 0.95 + 0.6) + 0.2 * Math.sin(x * 2.1), N = 48, uvf = (q) => q.map((p) => [p[0], p[2]]); g.at(0, 0, 0, 0); for (const [d, y, mt] of [[-0.42, 0.008, m('carpet', '#a9dbe6')], [-0.13, 0.013, m('carpet', '#ffffff')], [0, 0.018, m('carpet', '#f2d79a')]]) for (let i = 0; i < N; i++) { const a = X0 + 0.08 + ((X1 - X0 - 0.16) * i) / N, b = X0 + 0.08 + ((X1 - X0 - 0.16) * (i + 1)) / N, q = [[a, y, Z1 + 0.01], [b, y, Z1 + 0.01], [b, y, shore(b) + d], [a, y, shore(a) + d]]; g.quad(...q, [0, 1, 0], mt, uvf(q)); }
  for (const [x, z, r, c] of [[-5.2, 11.9, 0.2, CORAL], [-9.0, 11.35, 0.17, F('#f5a35c')], [-4.6, 11.0, 0.13, YEL]]) for (let i = 0; i < 5; i++) { const a = (i / 5) * P2 + x, q = (t, k) => [x + Math.cos(t) * k, 0.023, z + Math.sin(t) * k]; g.quad([x, 0.023, z], q(a + 0.63, r * 0.45), q(a, r), q(a - 0.63, r * 0.45), [0, 1, 0], c, [[0, 0], [0, 0], [0, 0], [0, 0]]); }
  for (const [x, z, r] of [[-6.7, 8.6, 0.3], [-4.5, 8.9, 0.22], [-8.1, 8.0, 0.2], [-2.3, 9.0, 0.2]]) { disc(g, x, 0.012, z, r * 0.8, r, m('carpet', '#a9dbe6'), true, 20); disc(g, x, 0.012, z, r * 0.4, r * 0.52, m('carpet', '#a9dbe6'), true, 14); }
  playShip(K); ballPit(K); trainTable(K); foamCorner(K);
  gameShelf(K, K.wall('e', 9.3 - Z0, 0.22)); // z 7.8–10.8
  // שולחן עגול נמוך, שרפרפים ומשחק קופסה
  const [tx, tz] = TB; K.put([tx, tz, 0], 1.1, 1.1, 0.56, (q) => { q.cyl(0, 0.5, 0, 0.6, 0.6, 0.05, YEL, 28, { bottom: true }); q.cyl(0, 0.492, 0, 0.605, 0.605, 0.02, WHITE, 28, { noTop: true }); q.cyl(0, 0, 0, 0.32, 0.28, 0.05, CORAL, 20); q.cyl(0, 0.05, 0, 0.07, 0.07, 0.45, WHITE, 12, { noTop: true }); q.box(0, 0.55, 0, 0.5, 0.014, 0.5, WHITE, { ao: 1 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) q.flat(-0.23 + i * 0.077, -0.23 + j * 0.077, -0.155 + i * 0.077, -0.155 + j * 0.077, 0.566, BLUE, true); for (const [x, z, c] of [[-0.12, -0.19, CORAL], [0.04, -0.12, CORAL], [0.19, 0.03, YEL], [-0.04, 0.19, YEL], [0.12, 0.11, CORAL], [-0.19, 0.03, YEL]]) { q.cyl(x, 0.565, z, 0.022, 0.012, 0.045, c, 9); q.ball(x, 0.618, z, 0.016, 0.016, 0.016, c, 7, 5); } q.box(0.38, 0.55, 0.15, 0.05, 0.05, 0.05, WHITE, { bev: 0.01 }); }, { a: 0.45 });
  SEATS.forEach(([x, z], i) => stool(K, x, z, [CORAL, BLUE, MINT, CORAL][i]));
  // פינת הקריאה: פופים, סל ספרים ותמונה
  beanbag(K, -10.55, 12.05, 0.9, '#f0776a'); beanbag(K, -9.35, 12.25, -0.15, '#3f9bd0'); beanbag(K, -2.1, 12.1, -0.7, '#f6c33c');
  K.put(K.wall('s', X1 + 4.35, 0.17), 1.1, 0.32, 0.9, (q) => { q.box(0, 0, 0, 1.1, 0.06, 0.32, WOOD); for (const s of [-1, 1]) q.box(s * 0.53, 0, 0, 0.04, 0.9, 0.32, WOOD, { bev: 0.01 }); for (let j = 0; j < 2; j++) { q.box(0, 0.12 + j * 0.36, 0.05, 1.02, 0.03, 0.2, WOOD, { ao: 1 }); q.box(0, 0.15 + j * 0.36, -0.06, 1.02, 0.07, 0.02, WOOD, { ao: 1 }); for (let i = 0; i < 4; i++) { q.box(-0.38 + i * 0.253, 0.16 + j * 0.36, 0.0, 0.21, 0.28, 0.03, [CORAL, BLUE, YEL, MINT][(i + j) % 4], { ao: 1 }); q.box(-0.38 + i * 0.253, 0.3 + j * 0.36, -0.018, 0.13, 0.06, 0.006, WHITE, { ao: 1 }); } } });
  for (const z of WZ) { const p = K.wall('w', Z1 - z, 0); porthole(K, p, 1.45, 0.95, WALL); plateEdge(K, p, 1.45, 0.95, EDGE, WHITE); }
  // על הקירות: גלגלי הצלה קטנים וצדפות גזורות
  for (const [s, u] of [['e', 1.6], ['e', 8.6]]) K.put(K.wall(s, u, 0.05), 0, 0, 0, (q) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * P2, b = ((i + 1) / 8) * P2; for (let k = 0; k < 3; k++) { const t = a + ((b - a) * k) / 3, v = a + ((b - a) * (k + 1)) / 3; q.rod([Math.cos(t) * 0.3, 2.05 + Math.sin(t) * 0.3, 0], [Math.cos(v) * 0.3, 2.05 + Math.sin(v) * 0.3, 0], 0.075, i % 2 ? CORAL : WHITE, 9); } } });
  K.put(K.wall('e', 9.3 - Z0, 0.012), 0, 0, 0, (q) => { fish(q, 0.55, 2.35, 0.8, 1, CORAL, WHITE, 1, 0.75); fish(q, -0.55, 2.6, 0.6, 1, YEL, F('#f08a3a'), 1, 0.75); fish(q, 1.75, 2.62, 0.55, 1, MINT, NAVY, 1, 0.75); fish(q, 2.4, 2.25, 0.42, 1, BLUE, WHITE, 1, 0.75); });
  // ניידים של דגי נייר
  for (const [id, x, z] of [['kid_mob0', -9.75, 8.6], ['kid_mob1', TB[0], TB[1] - 0.1]]) K.prop(id, [x, z, 0], mobile, { y: 2.98 });
  // קוביות הספוג של המגדל: ארבע, מפוזרות על השטיח
  disc(g, TOWER.x, 0.016, TOWER.z, 0, 0.42, m('carpet', '#ffffff'), true, 22); disc(g, TOWER.x, 0.02, TOWER.z, 0, 0.35, m('carpet', '#f0776a'), true, 22);
  LOOSE.forEach(([x, z, yaw], i) => K.prop('kid_block' + i, [x, z, yaw], (q) => { q.box(0, 0, 0, BLOCK, BLOCK, BLOCK, FOAM[i], { bev: 0.025 }); const s = BLOCK / 2 + 0.002; for (const [U, V, c] of [[[-1, 0, 0], [0, 1, 0], [0, BLOCK / 2, -s]], [[1, 0, 0], [0, 1, 0], [0, BLOCK / 2, s]], [[0, 0, 1], [0, 1, 0], [-s, BLOCK / 2, 0]], [[0, 0, -1], [0, 1, 0], [s, BLOCK / 2, 0]]]) fan(q, c, U, V, 0.1, WHITE, i % 2 ? 16 : 5); }));
}
const WALL = m('plaster', '#def5fa'), EDGE = m('plaster', '#def5fa', { glow: 0.55 }), WZ = [11.0, 8.6, 6.2], TB = [-3.75, 10.55], SEATS = [0.5, 2.2, 3.75, 5.2].map((a) => [TB[0] + Math.sin(a) * 0.92, TB[1] - Math.cos(a) * 0.92]), LOOSE = [[-3.85, 7.0, 0.4], [-2.45, 8.4, 1.1], [-2.2, 6.75, 0.2], [-3.75, 8.3, 0.8]];
export const rooms = { kids: { id: 'kids', name: 'חדר המשחקים', r: ROOM.kids, h: 3.6, wall: WALL, dado: m('flat', '#ffffff'), dadoH: 0.8, rail: YEL, base: CORAL, ceil: m('plaster', '#fbfdfb'), floor: m('carpet', '#5cb0cd'), light: 1.55,
  windows: WZ.map((z) => ({ side: 'w', a: Z1 - z - 0.725, b: Z1 - z + 0.725, y0: 0.95, y1: 2.4 })),
  lamps: [-10, -7.6, -5.2, -2.8].flatMap((x) => [4.9, 7.3, 9.7, 12].map((z) => lamp(x, z, { power: 0.75, range: 2.8, w: 0.3, d: 0.3 }))) } };
export const furnish = { kids };

// ---------- ילדים ומדריך ----------
const SM = { kid_train: 0.84, kid_game2: 0.88 }; // הקטנים בחבורה
const seat = (i) => { const [x, z] = SEATS[i]; return { x, z, yaw: Math.atan2(TB[0] - x, -(TB[1] - z)), sit: true, desk: true }; };
export const people = () => [
  { id: 'kid_guide', role: 'seller', v: 13, room: 'kids', at: [-6.4, 9.6, P], roam: [[-6.4, 9.7, P], [-8.3, 10.6, -1.2], [-4.6, 8.6, 1.9], [-7.6, 11.4, 0.2]], wait: [6, 12], name: 'המדריך, אלחנן', lines: ['ברוך הבא לספינה הכי קטנה בתוך הספינה הכי גדולה!', 'כאן מותר לרוץ, לצחוק ולבנות. ומסדרים ביחד בסוף.', 'אחרי הצהריים יש תחרות: מי בונה את המגדל הכי גבוה.'] },
  { id: 'kid_captain', role: 'boy', v: 2, room: 'kids', at: { ...at(0, -0.36), y: DECK }, name: 'קברניט מנדי', lines: ['אני הקברניט פה! קדימה, מפליגים אל הלוויתן!', 'ימינה חזק! לא, רגע... שמאלה!'] },
  { id: 'kid_train', role: 'boy', v: 3, room: 'kids', at: [T.x + 0.35, T.z + 0.98, 0], name: 'יוסי', lines: ['הרכבת שלי עוברת במנהרה ולא נתקעת אף פעם.', 'אתה רוצה להיות נהג הקטר? רק פעם אחת, ואז אני.'] },
  { id: 'kid_game1', role: 'boy', v: 11, room: 'kids', at: seat(0), name: 'שוקי', lines: ['אל תגלה לו, אבל עוד שני מהלכים ואני מנצח.'] },
  { id: 'kid_game2', role: 'boy', v: 2, room: 'kids', at: seat(2), name: 'אריה', lines: ['התור שלי! אתה יכול לשבת איתנו, יש שרפרף פנוי.'] },
];

// ---------- פעולות ----------
const M = { s: START, left: 0, v: 0, bell: 0, wheel: 0, tower: 0, busy: false, t: 0 };
function setTrain(R) { for (let i = 0; i < 3; i++) { const o = R.props['kid_train' + i]; if (!o) return; const q = track(M.s - i * GAP); o.position.set(T.x + q[0], T.h + 0.024, T.z + q[1]); o.rotation.set(0, -q[2], 0); } }
function drive(R) { if (M.left > 0) { M.left += LEN; R.sfx('ding', { volume: 0.4 }); return 'עוד סיבוב!'; } M.left = LEN * 3; R.sfx('trainHorn', { volume: 0.22 }); R.after(1.2, () => R.say('kid_train', 'היא נוסעת! תראה, עכשיו היא נכנסת למנהרה!')); return null; }
function bell(R) { M.bell = 3.2; M.wheel = 2.6; R.sfx('ding'); R.after(0.55, () => R.sfx('ding')); R.after(0.9, () => R.say('kid_captain', 'דינג דינג! כולם לסיפון, מפליגים!')); const p = R.people.get('kid_captain'); if (p) { p.anim.wave(true); R.after(2.6, () => p.anim.wave(false)); } }
function block(R) {
  if (M.busy) return null; M.busy = true;
  if (M.tower < 4) { const i = M.tower++, o = R.props['kid_block' + i], y = i * BLOCK; R.slide(o, { x: o.position.x, y: y + 0.5, z: o.position.z }, 0.35, () => R.slide(o, { x: TOWER.x + [0, 0.02, -0.025, 0.02][i], y: y + 0.12, z: TOWER.z + [0, -0.02, 0.02, 0.01][i], yaw: [0.1, -0.15, 0.2, 0.05][i] }, 0.5, () => R.slide(o, { x: o.position.x, y, z: o.position.z }, 0.14, () => { M.busy = false; R.sfx('pop'); if (i === 3) { R.say('kid_guide', 'מגדל של ארבע קומות! עכשיו מותר להפיל.'); } }))); return null; }
  R.sfx('whoosh', { volume: 0.4 }); R.after(0.45, () => R.sfx('cheer', { volume: 0.35 })); M.fall = 0.001; R.after(1.1, () => R.say('kid_game1', 'בום! עוד פעם, עוד פעם!')); return null;
}
/** הנפילה: כל קובייה עפה בקשת למקום שממנו באה */
function fall(R, dt) { M.fall += dt; const k = Math.min(1, M.fall / 0.85); for (let i = 0; i < 4; i++) { const o = R.props['kid_block' + i], [x, z, yaw] = LOOSE[i], y0 = i * BLOCK, hop = k > 0.75 ? Math.sin(((k - 0.75) / 0.25) * P) * 0.05 : 0; o.position.set(TOWER.x + (x - TOWER.x) * k, k > 0.75 ? hop : y0 * (1 - (k / 0.75) ** 2) + Math.sin((k / 0.75) * P) * 0.12, TOWER.z + (z - TOWER.z) * k); o.rotation.set(0, -yaw - (1 - k) * (2 + i), 0); } if (k >= 1) { M.fall = 0; M.tower = 0; M.busy = false; } }
const pt = (q) => [q.x, q.z];
export const actions = [
  { id: 'kid-train', room: 'kids', at: [T.x + 1.3, T.z + 0.15], r: 1.3, text: 'להפעיל את הרכבת', sub: () => (M.left > 0 ? 'עוד סיבוב אחד' : 'קטר עץ, שני קרונות ומנהרה'), run: drive },
  { id: 'kid-bell', room: 'kids', at: pt(at(B / 2 + 0.95, -0.52)), r: 1.25, text: 'לצלצל בפעמון הספינה', sub: 'כולם לסיפון!', when: () => M.bell <= 0, run: bell },
  { id: 'kid-tower', room: 'kids', at: [TOWER.x - 0.6, TOWER.z + 0.75], r: 1.25, text: () => (M.tower < 4 ? 'להניח קובייה על המגדל' : 'להפיל את המגדל'), sub: () => (M.tower < 4 ? `קומה ${M.tower + 1} מתוך 4` : 'קוביות ספוג, לא כואב'), when: () => !M.busy, run: block },
];
export function start(R) { // בכל כניסה לאונייה: הרכבת בתחנה, הקוביות על השטיח
  Object.assign(M, { s: START, left: 0, v: 0, bell: 0, wheel: 0, tower: 0, busy: false, fall: 0, t: 0 }); setTrain(R);
}
export function step(R, dt) {
  if (R.room() !== 'kids' && !R.see().includes('kids')) return; M.t += dt; const p = R.props;
  for (const id in SM) { const q = R.people.get(id); if (q && q.holder.scale.x === 1) { q.holder.scale.setScalar(SM[id]); if (q.d.at.sit) q.y += 0.46 * (1 - SM[id]); } }
  for (const [i, s] of [[0, 1], [1, -1]]) { const o = p['kid_mob' + i]; if (o) o.rotation.y = s * M.t * 0.22; }
  if (M.left > 0) { const want = Math.min(0.62, 0.12 + M.left * 0.8); M.v += (want - M.v) * Math.min(1, dt * 1.6); const d = Math.min(M.left, M.v * dt); M.left -= d; M.s += d; if (M.left <= 0.001) { M.left = 0; M.v = 0; M.s = START; } setTrain(R); }
  if (M.bell > 0) { M.bell = Math.max(0, M.bell - dt); const o = p.kid_bell, a = Math.sin((3.2 - M.bell) * 9) * 0.5 * (M.bell / 3.2); o.rotation.set(0, -SHIP[2], 0); o.rotateX(a); }
  if (M.wheel > 0) { M.wheel = Math.max(0, M.wheel - dt); const o = p.kid_wheel; o.rotation.set(0, -SHIP[2], 0); o.rotateZ(Math.sin((2.6 - M.wheel) * 2.4) * 1.5 * Math.min(1, M.wheel)); }
  if (M.fall > 0) fall(R, dt);
}

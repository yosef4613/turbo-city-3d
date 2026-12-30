// "כוכב הים" — הלובי הגבוה (r7-cruise): שני גרמי מדרגות מעוגלים, נברשת, דלפק קבלה, והמרפסת שמעליו (קומת הטיילת).
import { m, C, WALLS, lamp, hoop, disc, band, panels, sconce, armchair, sofa, lowTable, floorLamp, suitcase, lift, painting, rose } from './cruise_parts.js';
import { menu } from './cruise_sail.js';
import { FL, HX, AT, STAIRS, STAIR2, LAND, ROOM, holeAt } from './cruise_plan.js';

const P2 = Math.PI * 2, Z0 = 12.9, Z1 = 34.9, H0 = 4.0, H1 = 4.5, R = AT.r, box = [AT.x - R, AT.z - R, AT.x + R, AT.z + R], CEIL = WALLS.grand.ceil;
const FLOOR = m('marble', '#f0e6d3', { gloss: 0.92 });
export const S = {}; // מקומות ישיבה ועמידה

/** ממלא את הפינות שבין החור המרובע (של הערכה) לחור העגול */
function corners(g, y, mt, up) {
  const n = 48, P = (a, r) => [AT.x + Math.sin(a) * r, y, AT.z - Math.cos(a) * r], sq = (a) => R / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
  for (let i = 0; i < n; i++) { const a = (i / n) * P2, b = ((i + 1) / n) * P2, q = [P(a, sq(a)), P(a, R), P(b, R), P(b, sq(b))], uv = q.map((p) => [p[0], p[2]]); if (up) g.quad(q[0], q[1], q[2], q[3], [0, 1, 0], mt, uv); else g.quad(q[3], q[2], q[1], q[0], [0, -1, 0], mt, [uv[3], uv[2], uv[1], uv[0]], 0.95); }
}
function chandelier(K) {
  const top = FL.prom + H1, y = 5.0, g = K.G; g.at(AT.x, AT.z, 0, 0);
  const cry = m('flat', '#ffffff', { gloss: 1, glow: 0.55, kind: 4 });
  g.cyl(0, top - 0.09, 0, 0.32, 0.42, 0.09, C.brass, 20); g.rod([0, y + 1.5, 0], [0, top, 0], 0.03, C.brass, 6); g.ball(0, y + 1.55, 0, 0.16, 0.24, 0.16, C.brass, 14, 8);
  for (const [r, dy, n, L] of [[2.15, 0.35, 22, 0.5], [1.5, -0.05, 16, 0.55], [0.85, -0.42, 10, 0.6]]) {
    hoop(g, 0, y + dy, 0, r, 0.045, C.brass, 30, 0, P2, 6); hoop(g, 0, y + dy + 0.12, 0, r, 0.016, C.brass, 30);
    for (let i = 0; i < n; i++) { const a = (i / n) * P2, x = Math.sin(a) * r, z = -Math.cos(a) * r; g.cyl(x, y + dy + 0.05, z, 0.022, 0.035, 0.1, C.brass, 6); g.ball(x, y + dy + 0.23, z, 0.075, 0.1, 0.075, C.globe, 8, 6); const b = a + P2 / n / 2, X = Math.sin(b) * r, Z = -Math.cos(b) * r; g.rod([X, y + dy, Z], [X, y + dy - L * 0.62, Z], 0.006, C.brass, 3); g.ball(X, y + dy - L * 0.34, Z, 0.03, 0.05, 0.03, cry, 5, 4); g.ball(X, y + dy - L * 0.72, Z, 0.045, 0.085, 0.045, cry, 5, 4); }
    for (let i = 0; i < 6; i++) { const a = i * P2 / 6 + 0.3; g.rod([Math.sin(a) * r, y + dy + 0.06, -Math.cos(a) * r], [0, y + 1.5, 0], 0.007, C.brass, 3); }
  }
  g.ball(0, y - 0.75, 0, 0.2, 0.26, 0.2, C.globe, 12, 8); g.rod([0, y - 0.55, 0], [0, y + 1.5, 0], 0.02, C.brass, 5); g.at(0, 0, 0, 0);
}
/** מעקה: פליז, עץ וזכוכית כחלחלה דקה; נקודות */
function railing(K, pts, o = {}) {
  const g = K.G, y = o.y || 0; g.at(0, 0, 0, 0);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.17));
    g.rod([a[0], y + 1.1, a[1]], [b[0], y + 1.1, b[1]], 0.038, C.woodD, 7); g.rod([a[0], y + 0.12, a[1]], [b[0], y + 0.12, b[1]], 0.016, C.brass, 5); g.rod([a[0], y + 0.96, a[1]], [b[0], y + 0.96, b[1]], 0.012, C.brass, 4);
    for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.rod([x, y, z], [x, y + 1.08, z], k ? 0.009 : 0.026, C.brass, k ? 4 : 8); }
    K.seg(a[0], a[1], b[0], b[1], 0.03);
  }
}
export const railRing = railing;

// ---------- הלובי ----------
function lobby(K) {
  const g = K.G, z = AT.z;
  corners(g, H0, CEIL, false);
  // שפת החלל: עץ כהה, פסי פליז ופס אור נסתר
  band(g, AT.x, z, R, H0 - 0.02, FL.prom, C.woodD, false); hoop(g, AT.x, H0 - 0.02, z, R, 0.035, C.brass, 48); disc(g, AT.x, H0 - 0.012, z, R + 0.16, R + 0.34, C.warm, false, 48); hoop(g, AT.x, H0 - 0.02, z, R + 0.42, 0.018, C.brass, 48);
  // הרצפה: טבעות שיש כחולות ושושנת הרוחות
  disc(g, AT.x, 0.006, z, 3.62, 3.86, C.marbleN, true, 56); disc(g, AT.x, 0.007, z, 3.9, 3.94, C.brass, true, 56); disc(g, AT.x, 0.007, z, 3.55, 3.59, C.brass, true, 56);
  K.sign({ flat: true, x: AT.x, z, w: 6.9, h: 6.9, y: 0, yaw: Math.PI / 2, px: 640, draw: (c, w, h) => { const q = w / 2; c.fillStyle = '#ece1cb'; c.beginPath(); c.arc(q, q, q, 0, 7); c.fill(); c.fillStyle = '#1d3f6e'; c.beginPath(); c.arc(q, q, q * 0.93, 0, 7); c.arc(q, q, q * 0.86, 0, 7, true); c.fill(); for (let i = 0; i < 64; i++) { const a = (i / 64) * P2; c.strokeStyle = '#c9a04a'; c.lineWidth = i % 8 ? 2 : 5; c.beginPath(); c.moveTo(q + Math.cos(a) * q * 0.79, q + Math.sin(a) * q * 0.79); c.lineTo(q + Math.cos(a) * q * 0.84, q + Math.sin(a) * q * 0.84); c.stroke(); } rose(c, q, q, q * 0.76, '#1d3f6e', '#c9a04a'); } });
  chandelier(K);
  // עמודים סביב, נושאים את המרפסת
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * P2 / 8, x = AT.x + Math.sin(a) * 7.15, Z = z - Math.cos(a) * 7.15; K.put([x, Z, 0], 0.62, 0.62, 9, (q) => { q.cyl(0, 0, 0, 0.36, 0.33, 0.14, C.woodD, 20); q.cyl(0, 0.14, 0, 0.3, 0.27, 0.1, C.brass, 20); q.cyl(0, 0.2, 0, 0.245, 0.225, H0 - 0.5, m('marble', '#f7f1e6', { gloss: 0.6, scale: 2.4 }), 20, { noTop: true }); q.cyl(0, H0 - 0.34, 0, 0.23, 0.34, 0.2, C.brass, 20); q.cyl(0, H0 - 0.15, 0, 0.36, 0.36, 0.15, C.white, 20); }); }
  // דלפק הקבלה: קשת עץ ופליז מתחת למפגש המדרגות, ומאחוריו הקיר עם שם האונייה
  const cx = -11.0, r0 = 2.35, a0 = Math.PI / 2 - 0.86, a1 = Math.PI / 2 + 0.86;
  band(g, cx, z, r0 + 0.32, 0.1, 1.06, C.wood, true, 18, a0, a1); band(g, cx, z, r0 + 0.35, 0, 0.12, C.brassD, true, 18, a0, a1); for (const y of [0.24, 0.96]) hoop(g, cx, y, z, r0 + 0.335, 0.014, C.brass, 18, a0, a1); disc(g, cx, 1.09, z, r0 - 0.36, r0 + 0.42, C.marbleN, true, 18, a0, a1); band(g, cx, z, r0 + 0.42, 1.04, 1.09, C.marbleN, true, 18, a0, a1); disc(g, cx, 1.04, z, r0 - 0.36, r0 + 0.42, C.woodD, false, 18, a0, a1); band(g, cx, z, r0 - 0.36, 0, 1.09, C.woodD, false, 18, a0, a1); hoop(g, cx, 1.0, z, r0 + 0.4, 0.022, C.warm, 18, a0, a1);
  for (let i = 0; i < 9; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / 9; K.put([cx + Math.sin(a) * (r0 + 0.33), z - Math.cos(a) * (r0 + 0.33), a], 0, 0, 0, (q) => { for (const s of [-1, 1]) q.box(s * 0.17, 0.32, 0, 0.018, 0.56, 0.02, C.brass, { ao: 1 }); for (const y of [0.32, 0.87]) q.box(0, y, 0, 0.35, 0.018, 0.02, C.brass, { ao: 1 }); }); K.solid(cx + Math.sin(a) * r0, z - Math.cos(a) * r0, 0.5, 0.86, a, 1.1, { a: 0.5 }); }
  for (const s of [-1, 1]) K.solid(cx + 0.7, z + s * 1.75, 1.2, 0.3, 0, 1.1, { noShadow: true });
  for (const [a, k] of [[1.05, 0], [2.1, 0], [1.57, 1]]) { const x = cx + Math.sin(a) * (r0 + 0.02), Z = z - Math.cos(a) * (r0 + 0.02); if (k) K.put([x, Z, a], 0, 0, 0, (q) => { q.cyl(0, 1.09, 0, 0.075, 0.07, 0.015, C.woodD, 14); q.ball(0, 1.105, 0, 0.06, 0.05, 0.06, C.brass, 12, 6); q.cyl(0, 1.15, 0, 0.012, 0.012, 0.025, C.brass, 6); q.box(0.45, 1.09, 0.02, 0.3, 0.03, 0.22, C.leatherN, { bev: 0.008 }); }); else K.put([x, Z, a], 0, 0, 0, (q) => { q.cyl(0, 1.09, 0, 0.1, 0.08, 0.02, C.brass, 14); q.cyl(0, 1.1, 0, 0.012, 0.012, 0.3, C.brass, 6); q.cyl(0, 1.38, 0, 0.17, 0.1, 0.17, C.shade, 16); }); }
  const wl = K.wall('w', Z1 - z, 0.02); K.put([wl.x, wl.z, wl.yaw], 0, 0, 0, (q) => { q.box(0, 1.3, 0.02, 4.6, 2.2, 0.08, C.navy, { bottom: true, ao: 1 }); for (const y of [1.28, 3.46]) q.box(0, y, -0.03, 4.7, 0.05, 0.08, C.brass, { bottom: true, ao: 1 }); for (const s of [-1, 1]) q.box(s * 2.33, 1.28, -0.03, 0.05, 2.23, 0.08, C.brass, { ao: 1 }); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const x = -1.76 + i * 0.44, y = 1.38 + j * 0.34; q.box(x, y, -0.05, 0.4, 0.3, 0.1, C.wood, { bottom: true, ao: 0.95 }); q.box(x, y + 0.04, -0.105, 0.33, 0.22, 0.01, C.woodD, { ao: 1 }); if ((i * 3 + j) % 4) { q.rod([x, y + 0.2, -0.12], [x, y + 0.11, -0.12], 0.007, C.brass, 4); q.box(x, y + 0.05, -0.12, 0.05, 0.07, 0.012, C.brass, { ao: 1 }); } } });
  K.sign({ x: wl.x + 0.05, z, y: 2.2, w: 4.2, h: 1.15, yaw: wl.yaw, px: 620, glow: 0.4, draw: (c, w, h) => { c.fillStyle = '#16355f'; c.fillRect(0, 0, w, h); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; const G = c.createLinearGradient(0, h * 0.1, 0, h * 0.7); G.addColorStop(0, '#ffeab4'); G.addColorStop(1, '#cf9b3c'); c.fillStyle = G; c.font = `800 ${h * 0.5}px Rubik, Assistant, "Arial Hebrew", Arial, sans-serif`; c.fillText('כוכב הים', w / 2, h * 0.4); c.font = `600 ${h * 0.17}px Rubik, Assistant, "Arial Hebrew", Arial, sans-serif`; c.fillStyle = '#d9e6f2'; c.fillText('קבלה', w / 2, h * 0.8); for (const s of [-1, 1]) rose(c, w / 2 + s * w * 0.4, h * 0.42, h * 0.24, '#ffe0a0', '#c08f3a'); } });
  S.desk = [{ x: cx + 1.15, z: z - 0.85, yaw: Math.PI / 2 }, { x: cx + 1.15, z: z + 0.85, yaw: Math.PI / 2 }]; S.front = { x: cx + 3.35, z };
  // פינות ישיבה, שטיחים, צמחים, מנורות
  for (const [x, Z, y] of [[8.6, 16.2, 0], [8.6, 31.6, Math.PI]]) {
    const s = y ? 1 : -1; K.rug(x - 0.1, Z, 4.4, 3.5, { tex: 'carpet', color: '#1b3c69' }); K.G.flat(x - 2.1, Z - 1.55, x + 1.9, Z + 1.55, 0.016, m('carpet', '#d3b57c'), true); K.G.flat(x - 2.0, Z - 1.45, x + 1.8, Z + 1.45, 0.02, m('carpet', '#234a7c'), true);
    const so = sofa(K, [x, Z + s * 1.25, y ? 0 : Math.PI]), A = armchair(K, [x - 1.75, Z - s * 0.1, Math.PI / 2], C.creamF, { pillow: C.navyF }), B = armchair(K, [x + 1.7, Z - s * 0.1, -Math.PI / 2], C.creamF, { pillow: C.navyF }); (S.sofa = S.sofa || []).push(so); (S.arm = S.arm || []).push(A, B); lowTable(K, x, Z - s * 0.1, 0.52);
  }
  for (const [x, Z] of [[10.5, 13.8], [10.5, 34], [-10.4, 13.8], [-10.4, 34], [10.6, 22.1], [10.6, 25.7]]) K.plant([x, Z, x + Z], { s: Math.abs(Z - 23.9) < 3 ? 1.1 : 1.6, pot: '#1d3f6e', n: 18 });
  floorLamp(K, 10.7, 17.4); floorLamp(K, 10.7, 30.4);
  // דגם האונייה בוויטרינה
  K.put([-7.6, 15.4, 0], 2.6, 0.9, 1.6, (q) => { q.box(0, 0, 0, 2.6, 0.72, 0.9, C.wood, { bev: 0.02 }); q.box(0, 0.72, 0, 2.66, 0.05, 0.96, C.brass); q.box(0, 0.78, 0, 2.3, 0.05, 0.6, m('flat', '#2f7c9a', { gloss: 0.8 }));
    q.box(0, 0.83, 0, 1.75, 0.13, 0.27, C.navy); q.box(-0.98, 0.86, 0, 0.24, 0.1, 0.16, C.navy); for (let i = 0; i < 5; i++) q.box(0.06 + i * 0.02, 0.96 + i * 0.05, 0, 1.5 - i * 0.14, 0.045, 0.25, C.white, { ao: 1 }); for (let i = 0; i < 4; i++) q.box(0.06 + i * 0.02, 0.975 + i * 0.05, 0, 1.46 - i * 0.14, 0.012, 0.256, C.navyD, { ao: 1 }); q.cyl(0.42, 1.2, 0, 0.06, 0.05, 0.15, C.navy, 12); q.cyl(0.42, 1.29, 0, 0.056, 0.055, 0.03, m('flat', '#f4b62c'), 12); q.rod([-0.45, 1.2, 0], [-0.45, 1.36, 0], 0.006, C.brass, 4);
    for (const x of [-1.28, 1.28]) for (const Z of [-0.43, 0.43]) q.box(x, 0.77, Z, 0.025, 0.85, 0.025, C.brass); q.box(0, 1.61, 0, 2.6, 0.03, 0.9, C.brass); }); for (const [dz, yaw] of [[-0.44, 0], [0.44, Math.PI]]) K.glass(-7.6, 0.77, 15.4 + dz, 2.56, 0.84, yaw);
  K.sign({ text: 'כוכב הים\nאורך 150 מטר · 12 סיפונים', x: -7.6, z: 15.87, y: 0.28, w: 1.5, h: 0.32, yaw: Math.PI, bg: '#e3c277', fg: '#2a2016' });
  // עגלת מזוודות ליד הדלת
  K.put([9.6, 27.9, -0.5], 1.5, 0.72, 1.75, (q) => { q.box(0, 0.16, 0, 1.4, 0.06, 0.66, C.navyF, { bottom: true }); for (const x of [-0.62, 0.62]) { q.cyl(x, 0, 0.24, 0.07, 0.07, 0.1, C.dark, 10); q.cyl(x, 0, -0.24, 0.07, 0.07, 0.1, C.dark, 10); for (const Z of [-0.3, 0.3]) q.rod([x, 0.2, Z], [x, 1.55, Z], 0.02, C.brass, 7); q.rod([x, 1.55, -0.3], [x, 1.55, 0.3], 0.02, C.brass, 7); } for (const Z of [-0.3, 0.3]) q.rod([-0.62, 1.55, Z], [0.62, 1.55, Z], 0.02, C.brass, 7); suitcase(q, -0.3, 0.21, 0, 0.62, 0.42, 0.22, C.navyF); suitcase(q, 0.36, 0.21, 0.05, 0.48, 0.56, 0.24, m('leather', '#8a4a2a')); suitcase(q, -0.28, 0.7, 0, 0.5, 0.32, 0.2, m('fabric', '#7a2f2a')); });
  // קירות: פאנלים, תמונות, מנורות, ושעונים
  panels(K, 'n', 0.5, 2.6, 1.5, 3.5, 1); painting(K, K.wall('n', 1.55, 0.02), 1.5, 1.05, 1.95, 'sail'); panels(K, 'n', 20.2, 22.3, 1.5, 3.5, 1); painting(K, K.wall('n', 21.25, 0.02), 1.5, 1.05, 1.95, 'lighthouse');
  for (const u of [2.4, 7.2, 15.6, 20.4]) { panels(K, 's', u - 1.5, u + 1.5, 1.5, 3.5, 1); painting(K, K.wall('s', u, 0.02), 2.0, 1.25, 1.85, u < 5 ? 'isle' : u < 10 ? 'dusk' : u < 18 ? 'sail' : 'lighthouse'); } for (const u of [4.8, 18]) sconce(K, K.wall('s', u, 0.03), 2.1); for (const u of [9.4, 13.4]) sconce(K, K.wall('n', u, 0.03), 2.1);
  const L = K.wall('n', HX, 0.02); lift(K, L, 'מעלית'); K.sign({ x: K.wall('n', 8.0, 0.05).x + 0.4, z: Z0 + 0.14, y: 1.4, w: 0.95, h: 1.25, yaw: Math.PI, px: 300, draw: (c, w, h) => { c.fillStyle = '#16355f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b25a'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'middle'; [['סיפון עליון', '#ffe2a6'], ['גשר הפיקוד', '#fff'], ['תאים', '#fff'], ['הטיילת: אוכל, ספרייה', '#fff'], ['לובי, חנות, ילדים', '#ffe2a6']].forEach(([t, k], i) => { c.fillStyle = k; c.font = `700 ${h * 0.082}px Rubik, Assistant, Arial, sans-serif`; c.fillText(t, w - 24, h * (0.16 + i * 0.17)); }); } });
}

// ---------- המרפסת שמעל הלובי (קומת הטיילת) ----------
function gallery(K) {
  const g = K.G, z = AT.z, F = K.R.floor; corners(g, 0, F, true); disc(g, AT.x, 0.004, z, R, R + 0.3, C.woodD, true, 60);
  g.flat(-R, z - LAND, -3.45, z + LAND, 0.002, F, true);
  // המעקה סביב החלל, עם פתח במקום ששני הגרמים עולים אליו
  const a = Math.asin(LAND / R), A0 = -Math.PI / 2 + a, A1 = Math.PI * 1.5 - a, n = 40, ring = []; for (let i = 0; i <= n; i++) { const t = A0 + ((A1 - A0) * i) / n; ring.push([AT.x + Math.sin(t) * (R + 0.08), z - Math.cos(t) * (R + 0.08)]); } railing(K, ring);
  const q = STAIRS[0], e = q.a1 - q.land, ix = q.x + Math.sin(e) * (q.r0 + 0.03), iz = -Math.cos(e) * (q.r0 + 0.03); railing(K, [[ix, z + iz], [-3.5, z - 0.6], [-3.5, z + 0.6], [ix, z - iz]]);
  // התקרה: טבעות עץ ופליז ופס אור סביב הנברשת
  disc(g, AT.x, H1 - 0.05, z, 2.6, 2.9, C.warm, false, 48); disc(g, AT.x, H1 - 0.06, z, 2.9, 3.35, C.wood, false, 48); hoop(g, AT.x, H1 - 0.06, z, 3.37, 0.04, C.brass, 48); hoop(g, AT.x, H1 - 0.06, z, 2.58, 0.03, C.brass, 48); disc(g, AT.x, H1 - 0.05, z, 5.6, 5.85, C.warm, false, 56); disc(g, AT.x, H1 - 0.06, z, 5.85, 6.35, C.wood, false, 56); hoop(g, AT.x, H1 - 0.06, z, 6.37, 0.04, C.brass, 56);
  for (let i = 0; i < 16; i++) { const t = (i / 16) * P2, s = Math.sin(t), c = -Math.cos(t); g.rod([s * 3.4, H1 - 0.04, z + c * 3.4], [s * 5.58, H1 - 0.04, z + c * 5.58], 0.03, C.brass, 5); }
  // שטיח לאורך הדופן, ספסלי חלון, צמחים
  for (const x of [-9.2, 9.2]) { g.flat(x - 1.0, Z0 + 0.6, x + 1.0, Z1 - 0.6, 0.012, m('carpet', '#c9a86a'), true); g.flat(x - 0.9, Z0 + 0.7, x + 0.9, Z1 - 0.7, 0.016, m('carpet', '#1d4274'), true); }
  for (const x of [-1, 1]) for (const Z of [17.2, 30.4]) { const r = K.put([x * 10.75, Z, -x * Math.PI / 2], 2.2, 0.62, 0.5, (b) => { b.box(0, 0, 0.04, 2.2, 0.4, 0.54, C.wood, { bev: 0.01 }); b.box(0, 0.4, 0, 2.2, 0.12, 0.6, C.navyF, { bev: 0.04 }); for (const s of [-1, 1]) b.box(s * 0.85, 0.5, 0.18, 0.4, 0.34, 0.14, C.gold, { bev: 0.05 }); }); (S.bench = S.bench || []).push({ x: r.x, z: r.z, yaw: r.yaw, sit: true }); }
  for (const [x, Z] of [[-10.5, 14], [10.5, 14], [-10.5, 33.8], [10.5, 33.8]]) K.plant([x, Z, x * Z], { s: 1.5, pot: '#e8dcc2', n: 18 });
  for (const u of [3.4, 19.4]) { panels(K, 's', u - 1.6, u + 1.6, 1.55, 3.9, 1); painting(K, K.wall('s', u, 0.02), 2.2, 1.35, 2.0, u < 9 ? 'dusk' : 'sail'); } for (const u of [6.2, 16.6]) { sconce(K, K.wall('s', u, 0.03), 2.2); } for (const u of [9.4, 13.4]) sconce(K, K.wall('n', u, 0.03), 2.2); for (const u of [1.7, 21.1]) painting(K, K.wall('n', u, 0.02), 1.5, 1.05, 1.9, u < 5 ? 'isle' : 'lighthouse');
  lift(K, K.wall('n', HX, 0.02), 'מעלית');
}
const ring = (y, r, n, o) => Array.from({ length: n }, (_, i) => lamp(AT.x + Math.sin((i / n) * P2) * r, AT.z - Math.cos((i / n) * P2) * r, { y, ...o }));
export const rooms = {
  lobby: { id: 'lobby', name: 'הלובי', r: [-HX, Z0, HX, Z1], h: H0, ...WALLS.grand, floor: FLOOR, link: 'gallery', ceilHole: box, light: 1.42, windows: [{ side: 'w', a: 1.6, b: 5.2, y0: 0.7, y1: 3.2 }, { side: 'w', a: 16.8, b: 20.4, y0: 0.7, y1: 3.2 }, { side: 'e', a: 1.4, b: 5.4, y0: 0.7, y1: 3.2 }, { side: 'e', a: 16.6, b: 20.6, y0: 0.7, y1: 3.2 }], lamps: [...ring(H0, 9.0, 10, { range: 3.4 }).filter((l) => Math.abs(l.x) < 10.8 && l.z > Z0 + 0.6 && l.z < Z1 - 0.6), { x: 0, z: AT.z, hide: true, power: 2.2, range: 6.5, round: true, w: 0.05 }, lamp(-9.6, 22), lamp(-9.6, 25.8)] },
  gallery: { id: 'gallery', name: 'הטיילת', r: [-HX, Z0, HX, Z1], h: H1, ...WALLS.grand, floor: m('herring', '#b98350', { gloss: 0.5 }), link: 'lobby', floorHole: box, holeAt, light: 1.42, windows: [{ side: 'w', n: 5, w: 3.4, y0: 0.75, y1: 3.6 }, { side: 'e', n: 5, w: 3.4, y0: 0.75, y1: 3.6 }], lamps: [...ring(H1, 8.6, 12, { range: 3.2 }).filter((l) => l.z > Z0 + 0.5 && l.z < Z1 - 0.5), { x: 0, z: AT.z, hide: true, power: 1.6, range: 7, round: true, w: 0.05 }] },
  stairhall: { id: 'stairhall', name: 'המדרגות לתאים', r: ROOM.stairhall, h: 4.5, ...WALLS.grand, floor: m('herring', '#b98350', { gloss: 0.5 }), light: 1.3, ceilHole: STAIR2.r, link: 'cabhall', windows: [{ side: 'e', n: 3, w: 2.6, y0: 0.75, y1: 3.4 }], lamps: [[1.2, -10], [1.2, -5], [4, -12], [4, -7], [9.8, -5], [9.8, -10]].map(([x, z]) => lamp(x, z)) },
};
export const stairs = STAIRS.map((arc) => ({ r: [AT.x - 6.2, AT.z - 6.2, AT.x + 6.2, AT.z + 6.2], dir: 'arc', arc, rise: FL.prom, room: 'lobby' }));
function stairhall(K) {
  const g = K.G; g.at(0, 0, 0, 0); g.flat(-0.6, -13.6, 5.8, -2.4, 0.012, m('carpet', '#c9a86a'), true); g.flat(-0.5, -13.5, 5.7, -2.5, 0.016, m('carpet', '#1d4274'), true);
  painting(K, K.wall('w', 6, 0.02), 2.4, 1.4, 1.8, 'lighthouse'); for (const u of [2.6, 9.4]) sconce(K, K.wall('w', u, 0.03), 2.1); painting(K, K.wall('n', 3.2, 0.02), 1.7, 1.1, 1.9, 'dusk'); for (const u of [1.2, 5.2]) sconce(K, K.wall('n', u, 0.03), 2.1);
  const r = K.put([-0.55, -8, Math.PI / 2], 2.4, 0.6, 0.5, (b) => { b.box(0, 0, 0, 2.4, 0.4, 0.54, C.wood, { bev: 0.01 }); b.box(0, 0.4, 0, 2.4, 0.12, 0.58, C.navyF, { bev: 0.04 }); }); S.hall = { x: r.x, z: r.z, yaw: r.yaw, sit: true };
  for (const [x, z] of [[-0.4, -13.4], [-0.4, -2.7], [10.6, -13.3]]) K.plant([x, z, x + z], { s: 1.4, pot: '#e8dcc2' }); K.sign({ text: 'לתאים ↑', x: 7.5, z: -2.1, y: 2.6, w: 1.4, h: 0.32, yaw: 0, bg: '#16355f', fg: '#ffe2a6' });
}
export const furnish = { lobby, gallery, stairhall };
export const people = () => [
  { id: 'lb_clerk1', role: 'clerk', v: 2, room: 'lobby', at: [S.desk[0].x, S.desk[0].z, Math.PI / 2], name: 'פקיד הקבלה', lines: ['המזנון בטיילת, קומה אחת למעלה. המדרגות יפות יותר מהמעלית', 'הסוויטה הכחולה פתוחה להצצה, בקומת התאים', 'הפלגה קצרה? אצלנו בדלפק, או ישר אצל רב החובל'] },
  { id: 'lb_clerk2', role: 'clerk', v: 5, room: 'lobby', at: [S.desk[1].x, S.desk[1].z, Math.PI / 2], name: 'סגן הקבלה', lines: ['המפתח של 226? שוב נעלם?', 'החדר לילדים מימין למעלית'], extra: true },
  { id: 'lb_porter', role: 'seller', v: 1, room: 'lobby', roam: [[9.0, 21.4, -1.2], [2.6, 14.6, 0], [-6.6, 17.4, 0], [2.0, 32.8, 3.1]], wait: [5, 11], name: 'הסבל', lines: ['מזוודות אני זוכר לפי הגלגלים', 'שלושים מדרגות. ספרתי. פעמיים ביום'] },
  { id: 'lb_reader', role: 'elder', v: 1, room: 'lobby', at: S.sofa[0].seats[0], name: 'ר׳ פנחס', lines: ['הגעתי מוקדם. שלושה ימים מוקדם', 'הנברשת הזו? מנקים אותה שעתיים, בסולם'] },
  { id: 'lb_boy', role: 'boy', v: 3, room: 'lobby', at: [-1.2, 26.1, -1.2], do: 'point', name: 'דובי', lines: ['אבא, תראה, כוכב ענק על הרצפה!'], extra: true },
  { id: 'lb_view', role: 'visitor', v: 5, room: 'gallery', at: [9.9, 20.2, Math.PI / 2], name: 'נוסע', lines: ['מכאן רואים את כל הטיילת'] },
];
export const actions = [
  { id: 'desk', room: 'lobby', at: [-7.65, AT.z], r: 1.7, first: true, text: 'לדבר עם הקבלה', sub: 'כרטיס, שעות, ומה יש באונייה', run: (R) => menu(R, 'הקבלה') },
  { id: 'lobby-sit', room: 'lobby', at: [8.6, 17.5], r: 1.2, text: 'לשבת', when: (R) => !R.st.seated, run: (R) => R.sit({ ...S.sofa[0].seats[2], outX: R.st.x, outZ: R.st.z }) },
  { id: 'gallery-sit', room: 'gallery', at: [-9.9, 30.4], r: 1.3, text: 'לשבת מול הים', when: (R) => !R.st.seated, run: (R) => R.sit({ ...S.bench[1], outX: -9.7, outZ: 30.4 }) },
];

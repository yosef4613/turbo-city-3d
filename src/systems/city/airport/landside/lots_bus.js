// האוטובוסים בשדה (r10-landside): חניון של 24 מקומות עם שער, סככת תדלוק וביתן סדרן, וארבעה רציפי הסעות מקורים מדרום לדרך המטענים.
// הפריסה: shared/landlots.js (BUS_PARK, PLATFORMS). מה שזז ומי שמחכה: systems/landlots.
import { BUS_PARK as D, CAR_LOTS, PLATFORMS as Q } from '../../../../shared/landlots.js';
import { C, M } from './lots_kit.js';
import { man } from './prims.js';

const TEAL = '#0d5f6b', AMB = '#f5b700', INK = '#15202a';
export const LINES = [['1', 'הטרמינל', '#1f6fb0', 'יציאות ונחיתות'], ['2', 'P2 · P3', '#1f8a70', 'חניה ארוכה'], ['3', 'P4 · P5', '#d2731c', 'חניה ארוכה'], ['4', 'עובדים · מלון', '#26616b', 'שער הצוותים']];
export function buildBusLots(T) {
  const { H, Y, box, rbox, cyl, rod, rect, lineX, lineZ, arrow, zebra, solid, spot, flood, mast, hedge, fence, bush, txt, cell, sign, floor, letter, cross, geo, Z } = T;
  // ================= החניון =================
  { const g = D.gate, x0 = D.x0, x1 = D.x1, z0 = D.z0, z1 = D.z1;
    cross(g.x - 6.2, g.x + 6.2, 3336.6, 3339.7);
    for (const r of [0, 1]) { const L = D.stalls.filter((s) => s.row === r); for (const s of L) { const a = s.z - 6.5, b = s.z + 6.5; for (const e of [-2, 2]) lineZ(s.x + e, a, b, 0.12); const back = r ? b - 0.9 : a + 0.9, y = Y(s.x, back); box(s.x, back, y - 0.03, 2.5, 0.2, 0.18, C.yellow, M.CONC); const nose = r ? a - 0.6 : b + 0.6; floor(letter(String(s.i + 1 + (r ? 14 : 0)), TEAL, '#ffffff', 96), 1.2, 1.2, s.x, nose, 0, r ? 1 : -1); } lineX(x0 + 1, x1 - 1, r ? 3321.9 : 3301.7, 0.14, C.yellow); }
    for (const x of [1452, 1471, 1490]) { arrow(x - 4, D.aisle + 3, 1, 0); arrow(x + 4, D.aisle - 3, -1, 0); } for (let x = x0 + 4; x < x1 - 4; x += 5) lineX(x, x + 2.4, D.aisle, 0.13); arrow(g.in, 3329, 0, -1); arrow(g.out, 3329, 0, 1); lineZ(g.x, 3316, 3326, 0.13);
    // שער: אי, ארונות מחסום, קורה עם שם
    { const zb = 3333.2, y = Y(g.x, zb), k = y + 0.16; box(g.x, zb, y - 0.3, 2.3, 4.6, 0.46, C.curb, M.CONC); for (const e of [-1, 1]) { const x = g.x + e * 0.8; box(x, zb, k, 0.36, 0.42, 1, TEAL); box(x, zb, k + 1, 0.42, 0.48, 0.07, C.dark); box(x, zb, k + 1.07, 0.14, 0.14, 0.12, C.yellow, M.GLOW); Z.gates.push({ lot: D.id, x: x + e * 0.1, y: k + 0.86, z: zb, yaw: e > 0 ? Math.PI / 2 : -Math.PI / 2, dir: 1, kind: e > 0 ? 'in' : 'out' }); } solid(g.x - 1.1, zb - 2.3, g.x + 1.1, zb + 2.3, 1.4, 'bisle');
      for (const e of [-1, 1]) { const x = g.x + e * 6.5, yp = H(x, zb); box(x, zb, yp - 0.3, 0.42, 0.42, 6.3, TEAL); solid(x - 0.25, zb - 0.25, x + 0.25, zb + 0.25, 3, 'bpost'); } box(g.x, zb, y + 5.0, 13.4, 0.36, 0.3, TEAL, M.PL, { bottom: true }); box(g.x, zb, y + 5.3, 9.4, 0.26, 1.5, INK);
      const t = cell(1024, 168, (c, W, Hh) => { c.fillStyle = INK; c.fillRect(0, 0, W, Hh); c.fillStyle = AMB; c.fillRect(0, Hh - 12, W, 12); txt(c, 'חניון האוטובוסים', W / 2, Hh * 0.45, 104, '#ffffff', 900, W - 40); }, 768); for (const s of [-1, 1]) sign(t, 9.1, 1.44, g.x, y + 6.05, zb + s * 0.14, 0, s); spot(g.x, zb, 13, 5); for (const e of [-3.8, 3.8]) box(g.x + e, zb, y + 4.94, 2.2, 0.3, 0.06, C.cool, M.LAMP, { bottom: true }); }
    fence(x0, z0 - 0.4, x1, z0 - 0.4, 2.1, TEAL); fence(x0 - 0.3, z0 - 0.4, x0 - 0.3, z1 + 0.6, 2.1, TEAL); fence(x1 + 0.3, z0 - 0.4, x1 + 0.3, z1 + 0.6, 2.1, TEAL); hedge(x0, z1 + 0.5, g.x - 7, z1 + 1.1); hedge(g.x + 7, z1 + 0.5, x1, z1 + 1.1);
    for (const x of [1447, 1471, 1495]) flood(x, D.aisle, 27, 11); mast(x0 + 0.2, D.aisle, 12); mast(x1 - 0.2, D.aisle, 12); flood(1471, 3328, 20, 9);
    // ביתן הסדרן, מצפון לאי השער: בין שני חצאי השורה הדרומית
    { const x = 1466.5, z = 3319.2, y = Y(x, z) - 0.05, w = 2.6, d = 2.6; void 0; box(x - 1.1, z + 9.4, y, w, d, 1.0, '#e9e4d8'); const zz = z + 9.4, xx = x - 1.1; box(xx, zz, y + 1.0, w - 0.1, d - 0.1, 1.2, C.glass, M.GLASS, { noTop: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) box(xx + a * (w / 2 - 0.08), zz + b * (d / 2 - 0.08), y + 1, 0.14, 0.14, 1.3, TEAL); box(xx, zz, y + 2.25, w + 1, d + 1, 0.18, TEAL, M.PL, { bottom: true, topCol: C.off }); solid(xx - w / 2, zz - d / 2, xx + w / 2, zz + d / 2, 2.4, 'bbooth');
      const t = cell(384, 96, (c, W, Hh) => { c.fillStyle = AMB; c.fillRect(0, 0, W, Hh); txt(c, 'סדרן', W / 2, Hh / 2 + 4, 66, '#17181c'); }, 256); box(xx, zz, y + 2.43, 1.9, 0.12, 0.5, INK); for (const s of [-1, 1]) sign(t, 1.8, 0.45, xx, y + 2.68, zz + s * 0.07, 0, s); man(geo(x, z), xx, y + 0.1, zz - 1.9, Math.PI, '#ff8a1f', '#26303a', '#1f2a3a', 1.76, '#c99673'); }
  }
  // ================= הרציפים =================
  { const x0 = Q.x0, x1 = Q.x1; cross(Q.in - 4, Q.in + 4, 3350.3, 3353.4); cross(Q.out - 4, Q.out + 4, 3350.3, 3353.4); arrow(Q.in, 3355.2, 0, 1); arrow(Q.out, 3355.4, 0, -1); hedge(Q.in + 4.6, 3353.5, Q.out - 4.6, 3354.1, 0.7); fence(x0, Q.z1 + 0.4, x1, Q.z1 + 0.4, 1.7);
    for (const q of Q.isles) {
      const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, L = q.x1 - q.x0, W = q.z1 - q.z0, y = Y(x, z), t = y + 0.2, ln = LINES[q.n - 1], hue = ln[2];
      box(x, z, y - 0.3, L, W, 0.5, C.curb, M.CONC, { topCol: C.pav, topPar: M.PAV }); for (const s of [-1, 1]) { rect(q.x0 + 0.3, z + s * (W / 2 - 0.42) - 0.16, q.x1 - 0.3, z + s * (W / 2 - 0.42) + 0.16, C.yellow, 0.215); lineX(q.x0, q.x1, z + s * (W / 2 + 0.5), 0.12, C.yellow); } solid(q.x0, q.z0, q.x1, q.z1, 0.18, 'plat' + q.n);
      // הגגון: כנף דקה על שלושה עמודי V, פס בצבע הקו
      const ry = t + Q.roof; box(x, z, ry, L + 1, W + 1.7, 0.22, C.white, M.PL, { bottom: true, topCol: C.off }); box(x, z, ry + 0.22, L - 1, 1.1, 0.32, C.off); for (const s of [-1, 1]) { box(x, z + s * (W / 2 + 0.87), ry + 0.01, L + 1.04, 0.06, 0.2, hue, M.GLOW); box(x + s * (L / 2 + 0.52), z, ry + 0.01, 0.06, W + 1.76, 0.2, hue, M.GLOW); }
      for (const e of [-8, 0, 8]) { const X = x + e; cyl(X, z, t - 0.1, 0.24, 0.24, 0.5, C.conc, 8, M.CONC); for (const s of [-1, 1]) rod([X, t + 0.3, z], [X + s * 1.1, ry, z], 0.14, C.off); solid(X - 0.25, z - 0.25, X + 0.25, z + 0.25, 3, 'pcol'); }
      for (const e of [-9, -4.5, 0, 4.5, 9]) for (const s of [-1, 1]) box(x + e, z + s * 1.25, ry - 0.06, 2.4, 0.2, 0.06, C.cool, M.LAMP, { bottom: true }); spot(x - 6, z, 11, 3.6); spot(x + 6, z, 11, 3.6);
      // ספסלים, מחיצת זכוכית, פח, מפה
      for (const e of [-4, 4]) { box(x + e, z, t + 0.42, 3.2, 1.0, 0.07, C.wood); box(x + e, z, t + 0.5, 3.2, 0.06, 0.5, C.wood); for (const s of [-1.3, 1.3]) box(x + e + s, z, t, 0.08, 0.8, 0.42, C.dark); solid(x + e - 1.6, z - 0.5, x + e + 1.6, z + 0.5, 1, 'pbench'); }
      cyl(x + 10.2, z, t, 0.26, 0.3, 0.85, TEAL, 10); cyl(x + 10.2, z, t + 0.85, 0.28, 0.2, 0.08, C.dark, 10);
      // מספר הרציף, משני הכיוונים, ולוח "ההסעה הבאה"
      const num = letter(ln[0], hue, '#ffffff', 192); for (const s of [-1, 1]) { const X = x + s * (L / 2 - 1.1); box(X, z, ry - 1.02, 0.1, 1.0, 1.0, INK); for (const e of [-1, 1]) sign(num, 0.92, 0.92, X + e * 0.055, ry - 0.52, z, e, 0); }
      const brd = cell(640, 224, (c, W2, Hh) => { c.fillStyle = '#0a1622'; c.fillRect(0, 0, W2, Hh); c.fillStyle = hue; c.fillRect(W2 - 150, 0, 150, Hh); txt(c, ln[0], W2 - 75, Hh * 0.54, 150, '#ffffff'); txt(c, ln[1], W2 - 172, Hh * 0.28, 74, '#ffffff', 900, W2 - 200, 'right'); txt(c, ln[3], W2 - 172, Hh * 0.56, 38, '#9fc3dd', 700, W2 - 200, 'right'); txt(c, 'חינם · יוצאת כל כמה דקות', W2 - 172, Hh * 0.82, 38, '#ffd25a', 700, W2 - 200, 'right'); }, 512); box(x, z, ry - 1.16, 3.0, 0.12, 1.1, INK); for (const s of [-1, 1]) { sign(brd, 2.9, 1.015, x, ry - 0.61, z + s * 0.07, 0, s); rod([x + s * 1.2, ry - 0.06, z], [x + s * 1.2, ry, z], 0.05, C.dark); }
      // מי שמחכה: גברים ובחורים עם מזוודות
      const men = [['#3c5a7a', '#2a2d33', null, '#c99673', true], ['#7a5230', '#2b2e33', '#1f2a3a', '#b98262', false], ['#e8e8e4', '#22262c', null, '#d2a487', true], ['#456a4c', '#3a3f45', null, '#c08a62', false]]; for (let i = 0; i < (q.n === 1 ? 4 : 2); i++) { const m = men[(i + q.n) % 4], s = i % 2 ? 1 : -1; man(geo(x, z), x - 7.2 + i * 4.7 + q.n * 0.4, t, z + s * 0.95, s > 0 ? 0.15 : Math.PI - 0.2, m[0], m[1], m[2], 1.71 + (i % 3) * 0.04, m[3], m[4]); }
    }
    for (let i = 0; i < Q.isles.length - 1; i++) zebra(Q.isles[i].x1 + 0.4, Q.isles[i].z0 + 0.4, Q.isles[i + 1].x0 - 0.4, Q.isles[i].z1 - 0.4, false); for (const x of [1452, 1478.5, 1504.5, 1530.5, 1556]) { arrow(x, Q.laneS + 0.8, 1, 0); arrow(x, Q.laneN, 1, 0); }
    // שלט הכניסה
    { const x = Q.in - 5.2, z = 3353.2, y = H(x, z); for (const s of [-1, 1]) cyl(x, z + s * 0.9, y - 0.1, 0.08, 0.08, 5, C.dark, 8); box(x, z, y + 2.7, 0.18, 2.5, 2.2, INK); const c0 = cell(320, 280, (c, W2, Hh) => { c.fillStyle = TEAL; c.fillRect(0, 0, W2, Hh); txt(c, 'רציפי', W2 / 2, Hh * 0.27, 84, '#ffffff'); txt(c, 'ההסעות', W2 / 2, Hh * 0.58, 84, '#ffffff', 900, W2 - 24); txt(c, '1 · 2 · 3 · 4', W2 / 2, Hh * 0.87, 44, '#ffd25a'); }, 320); for (const s of [-1, 1]) sign(c0, 2.35, 2.06, x + s * 0.1, y + 3.8, z, s, 0); solid(x - 0.1, z - 1, x + 0.1, z + 1, 3, 'psign'); }
    for (const x of [1447, 1560]) bush(x < 1500 ? x - 4.4 : x + 3.6, 3358, Y(x, 3358) - 0.05, 0.5, x); void rbox; void CAR_LOTS; flood(1460, 3366, 24, 9); flood(1500, 3366, 24, 9); flood(1545, 3366, 24, 9);
  }
}

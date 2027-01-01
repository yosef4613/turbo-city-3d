// מגרש ההשכרה הגדול (r10-landside): שם של חברה על כל שורה, מקומות מסירה ליד הדלפק, שלט החזרה, כניסה מהכביש ותאורה. המשטח שטוח (R.yTop).
import { COMPANIES } from '../../../../shared/landrent.js';
import { C, M } from './lots_kit.js';

export function buildRentRows(T, R) {
  const { box, cyl, solid, spot, flood, txt, cell, sign, cross, geo, c3, mast, H } = T, y = R.yTop, flat = (x0, z0, x1, z1, c, k = 0.034) => geo((x0 + x1) / 2, (z0 + z1) / 2, 'marks').quadAuto([x0, y + k, z0], [x0, y + k, z1], [x1, y + k, z1], [x1, y + k, z0], c3(c), M.MARK);
  const rows = new Map(); for (const s of R.stalls) { if (!rows.has(s.row)) rows.set(s.row, []); rows.get(s.row).push(s); }
  COMPANIES.forEach((K, i) => {
    const L = rows.get(K.row); if (!L) return; const z = L[0].z, a = Math.min(...L.map((s) => s.x)) - 1.4, b = Math.max(...L.map((s) => s.x)) + 1.4, back = L[0].h > 1 ? z - 2.5 : z + 2.5; // הגב של השורה
    const c0 = cell(768, 176, (c, W, Q) => { c.fillStyle = K.hue; c.fillRect(0, 0, W, Q); c.fillStyle = K.c[1]; c.fillRect(0, Q - 14, W, 14); txt(c, K.name, W - 30, Q * 0.38, 92, '#ffffff', 900, W - 60, 'right'); txt(c, K.say, W - 30, Q * 0.77, 44, K.c[1], 700, W - 60, 'right'); }, 512);
    for (const [x, s] of [[1561.6, 1], [1569.4, -1], [b > 1620 ? b + 0.6 : b + 0.6, 1], [a - 0.6, -1]]) { if (x > 1634 || x < 1504.5) continue; for (const e of [-1.9, 1.9]) { cyl(x, z + e, y - 0.05, 0.06, 0.06, 3.5, C.dark, 6, M.PL, { noTop: true }); } box(x, z, y + 2.55, 0.14, 4.3, 1.02, '#15202a'); for (const e of [-1, 1]) sign(c0, 4.2, 0.96, x + e * 0.075, y + 3.06, z, e, 0); solid(x - 0.1, z - 2, x + 0.1, z - 1.8, 3, 'rs'); solid(x - 0.1, z + 1.8, x + 0.1, z + 2, 3, 'rs'); void s; }
    // פס בצבע החברה לאורך גב השורה
    for (const [p, q] of [[a, Math.min(b, 1561)], [Math.max(a, 1570), b]]) if (q > p) flat(p, back - 0.16, q, back + 0.16, K.hue, 0.036); void i;
  });
  // מקומות המסירה: מסגרת ירוקה ליד הדלפק, שלט מעליהם
  const rc = cell(512, 128, (c, W, Q) => { c.fillStyle = '#1e8a5a'; c.fillRect(0, 0, W, Q); txt(c, 'מסירת רכבים', W / 2, Q / 2 + 4, 76, '#ffffff', 900, W - 24); }, 384), rb = cell(768, 160, (c, W, Q) => { c.fillStyle = '#14324a'; c.fillRect(0, 0, W, Q); txt(c, 'החזרת רכבים', W / 2, Q * 0.4, 88, '#ffffff', 900, W - 30); txt(c, 'נכנסים, עוצרים ויורדים', W / 2, Q * 0.8, 40, '#ffd25a', 700); }, 512);
  for (const x of [1615.4, 1622, 1628.6]) { const a = x - 2.9, b = x + 2.9, z0 = 3333.1, z1 = 3335.5; flat(a, z0, b, z0 + 0.12, '#58d08a'); flat(a, z1 - 0.12, b, z1, '#58d08a'); flat(a, z0, a + 0.12, z1, '#58d08a'); flat(b - 0.12, z0, b, z1, '#58d08a'); }
  { const x = 1634.4, z = 3334.3; for (const e of [-1, 1]) cyl(x, z + e * 1.3, y - 0.05, 0.06, 0.06, 3.3, C.dark, 6); box(x, z, y + 2.5, 0.12, 3.0, 0.8, '#15202a'); for (const e of [-1, 1]) sign(rc, 2.9, 0.72, x + e * 0.065, y + 2.9, z, e, 0); solid(x - 0.1, z - 1.4, x + 0.1, z + 1.4, 3, 'hand'); }
  // הכניסה מהכביש, ושלט ההחזרה מעליה
  cross(1589, 1602, 3335.7, 3339.7); for (const x of [1588.2, 1602.8]) { const yy = H(x, 3336.4); cyl(x, 3336.4, yy - 0.1, 0.13, 0.13, 5.9, C.dark, 8); solid(x - 0.14, 3336.26, x + 0.14, 3336.54, 3, 'rp'); } { const yy = H(1595.5, 3336.4); box(1595.5, 3336.4, yy + 4.7, 14.9, 0.2, 0.22, C.dark, M.PL, { bottom: true }); box(1595.5, 3336.4, yy + 4.9, 6.4, 0.18, 1.34, '#15202a'); for (const e of [-1, 1]) sign(rb, 6.2, 1.28, 1595.5, yy + 5.57, 3336.4 + e * 0.1, 0, e); spot(1595.5, 3336.4, 11, 4.6); }
  for (const x of [1530, 1565.5, 1606]) { flood(x, 3304, 26, 10); flood(x, 3324, 26, 10); } mast(1565.5, 3314, 12);
}

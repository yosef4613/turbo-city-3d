// (r9-depots) נגררים חונים — ארגז סגור, קירור, מכולה ומשטח — לרשת התפאורה המשותפת (street/pull.js): אפס קריאות ציור נוספות.
// הראשית: פין הגרירה על הקרקע, קדימה = ‎−z (כמו systems/port/trailer.js TR). צבע הארגז — צבע המופע (K.CARPAINT).
import { col } from '../geo.js';
import { K } from '../materials.js';
import { Fb } from '../street/furniture_kinds.js';

export const TRAILERS = ['box', 'reefer', 'cont', 'flat'];
const PAINT = { par: [K.CARPAINT, 0, 3, 0] }, W = [1, 1, 1], g3 = (v) => [v, v, v];
const FR = col('#262b30'), RUB = g3(0.016), HUB = g3(0.36), STEEL = col('#9aa2a8'), TAIL = col('#b01512'), AMB = col('#d9861a'), WOOD = col('#8a6236'), WH = col('#eef0ee'), RED = col('#c8312b');
const F0 = -1.05, B0 = 11.75, DECK = 1.25;

function model(b, kind, near) {
  const H = kind === 'cont' ? DECK + 2.6 : 3.95, y0 = kind === 'cont' ? DECK + 0.03 : 1.12, z0 = F0, z1 = B0, L = z1 - z0, zc = (z0 + z1) / 2;
  // השלדה, הפגוש והצל
  for (const s of [-1, 1]) b.box(s * 0.46, 0.84, zc + 0.4, 0.14, 0.36, L - 1.4, FR, near ? 'lru' : 'lr');
  if (kind === 'flat') { b.box(0, DECK - 0.12, zc, 2.5, 0.12, L, WOOD, 'fblrt', { top: col('#9a7044') }); b.box(0, DECK, z0 + 0.06, 2.46, 1.35, 0.1, W, 'fblrt', PAINT); } else if (kind === 'cont') b.box(0, DECK - 0.14, zc, 2.46, 0.16, L, FR, 'fblr');
  b.box(0, 0.5, z1 - 0.12, 2.4, 0.14, 0.1, FR, 'fbt');
  b.q([-1.25, 0.025, z0], [1.25, 0.025, z0], [1.25, 0.025, z1], [-1.25, 0.025, z1], [0, 1, 0], g3(0.014));
  // הארגז
  if (kind === 'box' || kind === 'reefer') {
    b.box(0, y0, zc, 2.52, H - y0, L, W, 'fblrt', PAINT);
    if (near) {
      for (const s of [-1, 1]) { b.box(s * 1.265, y0 - 0.02, zc, 0.03, 0.14, L, STEEL, 'lr'); b.box(s * 1.265, H - 0.12, zc, 0.03, 0.12, L, STEEL, 'lr'); for (let i = 1; i < 8; i++) b.box(s * 1.263, y0 + 0.12, z0 + (L * i) / 8, 0.012, H - y0 - 0.26, 0.035, g3(0.42), 'lr'); }
      b.box(0, y0 + 0.05, z1 + 0.005, 0.03, H - y0 - 0.1, 0.02, g3(0.12), 'b'); for (const x of [-0.75, -0.3, 0.3, 0.75]) b.box(x, y0 + 0.08, z1 + 0.03, 0.035, H - y0 - 0.2, 0.035, STEEL, 'blr'); // דלתות האחור ומוטות הנעילה
    }
    if (kind === 'reefer') { b.box(0, 2.15, z0 - 0.24, 1.9, 1.55, 0.46, WH, 'flrtu', { taper: 0.04 }); if (near) { b.box(0, 2.35, z0 - 0.48, 1.5, 0.5, 0.02, g3(0.05), 'f'); b.box(0, 3.1, z0 - 0.48, 1.2, 0.3, 0.02, col('#2f7fd1'), 'f'); } }
  } else if (kind === 'cont') {
    b.box(0, y0, (z0 + z1) / 2 + 0.05, 2.44, 2.59, 12.19, W, 'fblrt', PAINT);
    if (near) { for (const s of [-1, 1]) for (let i = 0; i < 26; i++) b.box(s * 1.228, y0 + 0.16, zc - 5.85 + i * 0.47, 0.016, 2.24, 0.2, g3(0.86), 'lr', PAINT); for (const s of [-1, 1]) for (const z of [zc - 6.0, zc + 6.1]) b.box(s * 1.16, y0, z, 0.17, 2.6, 0.17, g3(0.8), 'fblr', PAINT); for (const x of [-0.8, -0.32, 0.32, 0.8]) b.box(x, y0 + 0.1, zc + 6.17, 0.035, 2.4, 0.035, STEEL, 'blr'); }
  } else { // משטח: קורות עץ קשורות
    for (const [z, n, h] of [[1.4, 5, 3], [4.7, 5, 3], [8.6, 4, 3]]) { b.box(0, DECK + 0.02, z + 0.2, 2.1, 0.24 * h, 3, col('#b88650'), 'fblrt', { top: col('#c79a62') }); if (near) { for (let i = 1; i < h; i++) for (const s of [-1, 1]) b.box(s * 1.052, DECK + 0.24 * i, z + 0.2, 0.01, 0.025, 3, g3(0.12), 'lr'); for (const e of [-0.9, 1.3]) b.box(0, DECK + 0.02, z + e, 2.16, 0.24 * h + 0.02, 0.07, AMB, 'lrt'); } void n; }
  }
  // גלגלים, רגלי עמידה, פנסים
  for (const z of [7.3, 8.62, 9.94]) for (const s of [-1, 1]) wheel(b, s, s * 1.22, 0.5, z, near);
  for (const s of [-1, 1]) {
    b.box(s * 0.78, 0.1, 1.98, 0.14, 1, 0.16, STEEL, 'fblr'); if (near) b.box(s * 0.78, 0.03, 1.98, 0.34, 0.07, 0.32, FR, 'fblrt');
    b.box(s * 0.95, 0.72, z1 + 0.01, 0.42, 0.16, 0.03, TAIL, 'b'); if (near) { for (const z of [0.3, 3.4, 6.2, 11.2]) b.box(s * 1.24, y0 - 0.1, z, 0.02, 0.07, 0.14, AMB, 'lr'); b.box(s * 1.2, 0.55, 4.6, 0.04, 0.4, 4, STEEL, 'lr'); }
  }
  if (near) for (let k = 0; k < 8; k++) b.box(-1.05 + k * 0.3, 0.52, z1 - 0.06, 0.3, 0.1, 0.01, k % 2 ? RED : WH, 'b');
}
function wheel(b, s, x, r, z, near) {
  const n = near ? 10 : 6, P = (k, R, X) => { const a = ((k + 0.5) / n) * Math.PI * 2; return [X, r - Math.cos(a) * R, z + Math.sin(a) * R]; };
  for (const [R, X, c] of near ? [[r, x, RUB], [r * 0.6, x + s * 0.008, HUB], [r * 0.24, x + s * 0.016, RED]] : [[r, x, RUB]]) for (let k = 1; k + 2 < n + 1; k += 2) b.q(P(0, R, X), P(k, R, X), P(k + 1, R, X), P(Math.min(k + 2, n - 1), R, X), [s, 0, 0], c);
  if (near) for (let k = 0; k < n; k++) b.q(P(k, r, x - s * 0.56), P(k + 1, r, x - s * 0.56), P(k + 1, r, x), P(k, r, x), [0, -Math.cos(((k + 1) / n) * Math.PI * 2), Math.sin(((k + 1) / n) * Math.PI * 2)], RUB);
}
/** near — מקרוב; false — רחוק */
export const trailerPart = (kind, near, P) => { let b = null, i = 0; return [P((g) => { b = new Fb(g); model(b, kind, near); b._w(); }, () => b.uv[i++])]; };

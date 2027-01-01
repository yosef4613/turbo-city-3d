// שדה התעופה — מגרשי כלי השירות: הסימונים על האספלט, כביש השירות, ותחנת התדלוק, הטעינה והשטיפה.
// הכלים עצמם חיים: src/systems/traffic/airport/ground/. המקומות — shared/gse_lots.js, אותם מספרים שהסדרן נוסע לפיהם.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { lotsOf } from '../../../shared/gse_lots.js';
import { stripe, dashed, polyStripe, flatRect } from './util.js';

const PL = [K.PLAIN, 0, 3, 0];
const NAME = { push: 'גורר', fuel: 'דלק', water: 'מים', lav: 'שירות', clean: 'ניקיון', cater: 'מזון', crew: 'צוות', loader: 'מעמיס', bus: 'הסעה' };
// אותיות מקווים: רשת 4×6 (x ימינה, y למעלה)
const G6 = {
  ד: [[[0, 6], [4, 6]], [[3.2, 6], [3.2, 0]]], ל: [[[0.8, 7.4], [0.8, 5], [4, 5], [4, 3.6], [2, 0]]], ק: [[[0, 6], [4, 6], [4, 3], [2.6, 1]], [[0.6, 4], [0.6, -1.6]]],
  מ: [[[0, 6], [0.8, 4.6], [0, 0]], [[0.8, 4.6], [2, 6], [3.4, 6], [4, 4.6], [4, 0], [1.6, 0]]], ם: [[[0, 6], [4, 6], [4, 0], [0.4, 0], [0.4, 6]]], י: [[[1.4, 6], [2.8, 6], [2.8, 3.4]]], ו: [[[1.4, 6], [2.8, 6], [2.8, 0]]],
  ג: [[[1, 6], [3, 6], [3, 2], [4, 0]], [[3, 2], [0.6, 0]]], ר: [[[0, 6], [3, 6], [4, 5], [4, 0]]], נ: [[[1.6, 6], [3, 6], [3, 0], [0.6, 0]]], ן: [[[1.4, 6], [2.8, 6], [2.8, -1.6]]], ז: [[[1, 6], [3.4, 6]], [[2.4, 6], [2.4, 0]]],
  צ: [[[0, 6], [3.6, 1.2], [3.6, 0], [0, 0]], [[4, 6], [4, 4.4], [2.2, 3]]], ת: [[[0, 6], [3, 6], [4, 5], [4, 0]], [[1, 6], [1, 0], [0, 0]]], ש: [[[0, 6], [0.6, 0], [3, 0], [4, 2], [4, 6]], [[2, 6], [2, 3.2], [0.4, 2]]],
  ע: [[[0, 6], [1.8, 1.2]], [[4, 6], [4, 3], [2.6, 1], [0, 0]]], ס: [[[0, 6], [3, 6], [4, 4.6], [4, 1.6], [3, 0], [1.2, 0], [0.3, 1.6], [0.3, 6]]], ה: [[[0, 6], [3, 6], [4, 5], [4, 0]], [[0.7, 3.6], [0.7, 0]]],
};

export function buildEquipment(L, env) {
  const G = L.ground, D = lotsOf(L), y = G + 0.135, zF = L.terminal.zFace;   // y — כמו שאר הסימונים (ground.js: yMark)
  const m = env.geo(L.terminal.x0, zF, 'marks'), white = col('#E9E9E4'), yellow = col('#F2C230'), blue = col('#2F7FC4');
  // r — ימינה של הקורא, u — למעלה
  const write = (str, x, z, h, r, u, c) => {
    const k = h / 6, adv = 5.4 * k, ch = [...str].reverse(); let o = -(ch.length * adv - 1.4 * k) / 2;
    for (const q of ch) { for (const ln of G6[q] || []) polyStripe(m, ln.map(([a, b]) => { const p = o + a * k, v = b * k - h / 2; return [x + r[0] * p + u[0] * v, z + r[1] * p + u[1] * v]; }), h * 0.12, y, c); o += adv; }
  };
  // ---- מקומות החניה: קו בין מקום למקום, קו בראש, ושם הכלי ----
  for (const id of ['W', 'E', 'C', 'P', 'B', 'T']) {
    const S = D.slots.filter((s) => s.yard === id);
    for (const s of S) {
      const c = Math.sin(s.h), n = Math.cos(s.h), side = Math.abs(c) > 0.5, hl = s.kind === 'bus' ? 7.2 : s.kind === 'train' ? 2 : 5.1;       // הכיוון של החזית: (c, −n)
      const near = S.filter((q) => q !== s && Math.hypot(q.x - s.x, q.z - s.z) < 6.5), w = Math.min(s.kind === 'bus' ? 3.2 : 4.4, ...near.map((q) => Math.hypot(q.x - s.x, q.z - s.z))) / 2;
      const P = (a, b) => (side ? [s.x + c * a, s.z + b] : [s.x + b, s.z - n * a]);   // a — קדימה, b — לצד
      for (const b of [-w, w]) stripe(m, ...P(-hl, b), ...P(hl, b), 0.1, y, s.kind === 'train' ? yellow : white);
      if (id !== 'P') stripe(m, ...P(hl, -w), ...P(hl, w), 0.14, y, s.kind === 'train' ? yellow : white);
      if (NAME[s.kind]) write(NAME[s.kind], ...P(0.4, 0), 1.25, side ? [1, 0] : [0, -1], side ? [0, -1] : [-1, 0], white);
    }
  }
  // ---- השחקן מחזיר לכאן את הכלי (עבודת "שירותי קרקע") ----
  { const q = D.player; for (const s of [-1, 1]) stripe(m, q.x - 5, q.z + s * 2, q.x + 5, q.z + s * 2, 0.16, y, blue); stripe(m, q.x - 5, q.z - 2, q.x - 5, q.z + 2, 0.16, y, blue); }
  // ---- כביש השירות: שוליים לבנים וקו מקווקו באמצע ----
  const road = (x0, x1, a, b) => { const e = 1.95; stripe(m, x0, a - e, x1, a - e, 0.12, y, white); stripe(m, x0, b + e, x1, b + e, 0.12, y, white); dashed(m, x0, (a + b) / 2, x1, (a + b) / 2, 0.12, y, white, 3, 4); };
  const xs = L.stands.map((s) => s.x), ZW = zF + 70.4;
  road(Math.min(...xs) - 20, L.apron.x1 - 1, ZW, ZW + 3.7);
  if (D.ga) road(D.ga.x0, D.ga.x1 - 1, D.ga.ZW, D.ga.ZE);

  // ---- תחנת התדלוק, הטעינה והשטיפה: בקצה מגרש המזרח ----
  const Y = D.yard, x = Y.x1 - 22, z = Y.z0 + 9, g = env.geo(x, z, 'walls'), b = env.geo(x, z, 'base');
  const grey = col('#9DA3A8'), dark = col('#33383D'), orange = col('#F08A24'), conc = col('#8F8D88'), green = col('#4FB26A');
  // אי המשאבות, עם גגון
  g.box(x, G, z, 1.4, 7, 0.18, 0, conc, PL);
  for (const k of [-1.7, 1.7]) { g.box(x, G + 0.18, z + k, 0.7, 1, 1.75, 0, white, PL); g.box(x, G + 1.2, z + k, 0.74, 0.8, 0.5, 0, dark, PL); g.box(x, G + 0.18, z + k, 0.74, 1.04, 0.22, 0, orange, PL); }
  for (const k of [-3.1, 3.1]) g.box(x, G, z + k, 0.24, 0.24, 4.7, 0, grey, PL);
  g.box(x, G + 4.7, z, 7.6, 8.4, 0.35, 0, white, PL); g.box(x, G + 4.78, z, 7.7, 8.5, 0.16, 0, orange, PL);
  // עמדות הטעינה
  for (let i = 0; i < 3; i++) { const q = x + 6.6 + i * 2.6, zq = Y.z0 + 4; g.box(q, G, zq, 0.55, 0.45, 1.7, 0, white, PL); g.box(q, G + 1.05, zq + 0.2, 0.4, 0.1, 0.4, 0, green, PL); stripe(m, q - 1.3, zq + 0.8, q - 1.3, zq + 7, 0.1, y, white); stripe(m, q + 1.3, zq + 0.8, q + 1.3, zq + 7, 0.1, y, white); }
  // השטיפה: משטח, שלוש קשתות ומברשות
  const wx = x + 15.6, wz = z + 1.5; flatRect(b, wx - 2.6, wz - 6.5, wx + 2.6, wz + 6.5, G + 0.06, col('#5E6B73'), PL); stripe(m, wx - 2.6, wz + 6.5, wx + 2.6, wz + 6.5, 0.16, y, blue);
  for (const k of [-4, 0, 4]) { for (const s of [-1, 1]) g.box(wx + s * 2.35, G, wz + k, 0.2, 0.2, 4.5, 0, blue, PL); g.box(wx, G + 4.5, wz + k, 4.9, 0.24, 0.24, 0, blue, PL); }
  for (const s of [-1, 1]) g.cyl(wx + s * 1.85, G + 0.3, wz + 2, 0.42, 0.42, 3.6, 8, s < 0 ? blue : white, PL);
  // ביתני העובדים של הפרטיים
  if (D.ga) for (const q of D.ga.booths) { const e = env.geo(q.x, q.z, 'walls'); e.box(q.x, G, q.z - 2, 3, 2.4, 2.6, 0, white, PL); e.box(q.x, G + 2.6, q.z - 2, 3.3, 2.7, 0.18, 0, blue, PL); e.box(q.x, G + 1, q.z - 0.78, 1.4, 0.06, 1, 0, dark, PL); }
  return null;
}

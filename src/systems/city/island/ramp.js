// רמפת הפעלולים בקצה דרך הטבעת מערב (המידות: PALM_RAMP ב-shared/palm.js; השיפוט והפרס: missions/island.js).
// build(g) — משולשים לתוך Geo, בחומר mats.facade (near.js). rampDecks — אותה צורה לפיזיקה ("סיפון" + המשך מתחת לקרקע).
import { col } from '../geo.js';
import { K } from '../materials.js';
import { PALM, PALM_RAMP as R } from '../../../shared/palm.js';

const WOOD = col('#B9713A'), WOOD_D = col('#8A5129'), SIDE = col('#C23B24'), YEL = col('#FFC928'), BLK = col('#22242A'), AMB = col('#FFC36B');
const fx = Math.sin(R.heading), fz = -Math.cos(R.heading), nx = -fz, nz = fx; // קדימה וימינה
const at = (u, l, y) => [R.x + fx * u + nx * l, y, R.z + fz * u + nz * l];
const top = (u) => PALM.Y + 0.02 + (R.rise * u) / R.len;

export function build(g) {
  const w = R.wid / 2, Y0 = PALM.Y - 0.05, par = [K.PLAIN, 0, 3, 0.12];
  const q = (a, b, c, d, color, p = par) => g.quadAuto(a, b, c, d, color, p);
  // המשטח: קורות עץ בשני גוונים (מלמעלה — נגד כיוון השעון)
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (R.len * i) / n, b = (R.len * (i + 1)) / n;
    q(at(a, -w, top(a)), at(a, w, top(a)), at(b, w, top(b)), at(b, -w, top(b)), i % 2 ? WOOD : WOOD_D);
  }
  // שלושה חצים צהובים על המשטח, ופסי שוליים
  for (const u of [1.2, 3.8, 6.4]) for (const sd of [-1, 1]) {
    const a = [u, sd * (w - 1.1)], b = [u + 1.5, 0], c = [u + 2.1, 0], d = [u + 0.6, sd * (w - 1.1)];
    const P = ([x, l]) => at(x, l, top(x) + 0.03);
    if (sd < 0) q(P(a), P(b), P(c), P(d), YEL, [K.PLAIN, 0, 3, 0.5]); else q(P(d), P(c), P(b), P(a), YEL, [K.PLAIN, 0, 3, 0.5]);
  }
  for (const sd of [-1, 1]) {
    const l = sd * w, e = R.len;
    // הדופן (משולש) — אדום כמו הגשר, ושפה צהובה
    if (sd > 0) g.triAuto(at(0, l, Y0), at(e, l, Y0), at(e, l, top(e)), SIDE, par); else g.triAuto(at(0, l, Y0), at(e, l, top(e)), at(e, l, Y0), SIDE, par);
    const a = at(0, l, top(0) + 0.08), b = at(e, l, top(e) + 0.08);
    g.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.22, YEL, [K.PLAIN, 0, 3, 0.45]);
    const lamp = at(e, l, top(e) + 0.35);
    g.box(lamp[0], lamp[1], lamp[2], 0.34, 0.34, 0.34, 0, AMB, [K.LAMP, 0, 3, 0]);
  }
  // החזית בקצה: פסי אזהרה צהוב־שחור (נראה מהרחבה שבה נוחתים)
  const m = 8;
  for (let i = 0; i < m; i++) {
    const a = -w + (R.wid * i) / m, b = -w + (R.wid * (i + 1)) / m;
    q(at(R.len, b, Y0), at(R.len, a, Y0), at(R.len, a, top(R.len)), at(R.len, b, top(R.len)), i % 2 ? YEL : BLK);
  }
}

/** סיפון משופע לפיזיקה, ואחריו "המשך" מתחת לקרקע כדי שקצה הסיפון לא יתפשט כמישור (כמו rockslide.js) */
export function rampDecks() {
  const seg = (u0, u1, ya, yb, w, ext) => { const a = at(u0, 0, 0), b = at(u1, 0, 0); return { ax: a[0], az: a[2], bx: b[0], bz: b[2], ya, yb, w, ext, ramp: true }; };
  return [seg(0, R.len, top(0), top(R.len), R.wid / 2, false), seg(R.len + 0.05, R.len + 6, PALM.Y - 1, PALM.Y - 1, R.wid / 2 + 1, true)];
}

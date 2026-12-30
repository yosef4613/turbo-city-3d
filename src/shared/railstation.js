// תחנת רכבת מוגבהת (r7-trains): המידות של המדרגות, הגשרון, המעלית והרציף — מקור אחד לציור (city/rail.js) ולהליכה (traffic/rail_walk.js),
// כדי שמה שרואים הוא מה שדורכים עליו. בלי three ובלי DOM.
import { RAIL } from './rail.js';

export const PLAT_UP = 0.95;       // הרציף מעל ראש המסילה = רצפת הקרון
export const HALF = RAIL.platformLen / 2;
export const IN = 3.78, OUT = RAIL.hw + RAIL.platformW; // שפת הרציף אל המסילה (רווח של ~30 ס"מ מהקרון), והשפה החיצונית — מרחק מהציר
export const STAIR = { w: 1.5, land: 1.8, top: 2.3, lift: 2.6 };  // רוחב גרם, עומק פודסט, אורך המשטח העליון קדימה, צלע המעלית
export const BOARD = { s: 5, lat: 6.2, y: 2.32, w: 2.3, h: 0.86 };  // הלוח החי שתלוי מהגג, לרוחב הרציף (שני צדדים)
export const CROSS = { s0: 33.4, s1: 35.8, ramp: 1.5, y: 0.06 };  // מעבר בין הרציפים בקצה הרחוק (תחנה עם כניסה מצד אחד בלבד)

/** H(x, z) — גובה הקרקע. מחזיר { id, s, y, exits:[…], cross, blocks:[{ s, lat, hs, hl }] }
 *  יציאה: ראשית (x, z) בתחתית המדרגות, u — לאורך המסילה, n — החוצה מהמסילה. a לאורך u, b לאורך n:
 *  גרם 1: a 0→‎−run, ‏b ‎−w…0 · פודסט: a ‎−run−land…‎−run · גרם 2: חזרה, b ‎0…w · משטח עליון: a ‎−1.5…top · גשרון: b עד ‎−D (שפת הרציף) · מעלית: a top…top+lift */
export function stationPlan(P, st, H) {
  const y = st.y + PLAT_UP, q = {}, exits = [];
  for (const ex of [st.exit, st.exit2]) {
    if (!ex || !st.elevated) continue;
    P.at(st.s + (ex.ds || 0), q);
    const sg = ex.side || 1, ux = q.tx, uz = q.tz, nx = -q.tz * sg, nz = q.tx * sg, x = ex.x - ux * 1.2, z = ex.z - uz * 1.2, gy = H(ex.x, ex.z), half = (y - gy) / 2;
    exits.push({ ex, sg, s: st.s + (ex.ds || 0), x, z, ux, uz, nx, nz, gy, half, run: Math.max(6, half / 0.6), D: (x - q.x) * nx + (z - q.z) * nz - OUT, y });
  }
  // מה שעומד על הרציף (לאורך, לרוחב מהציר, חצי אורך, חצי רוחב) — אותו דבר בשני הצדדים
  const blocks = [];
  for (let d = -HALF + 4; d <= HALF - 4; d += 9) blocks.push({ s: d, lat: OUT - 0.7, hs: 0.16, hl: 0.16 });
  for (let d = -HALF + 8.5; d <= HALF - 8; d += 13.5) blocks.push({ s: d, lat: OUT - 1.1, hs: 0.95, hl: 0.3, bench: true });
  blocks.push({ s: 10, lat: OUT - 0.9, hs: 0.95, hl: 0.1, board: true });
  const sides = new Set(exits.map((e) => e.sg));
  return { id: st.id, s: st.s, y, rail: st.y, exits, cross: exits.length > 0 && sides.size < 2, blocks, link: st.link || null };
}

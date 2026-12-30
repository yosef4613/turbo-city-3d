// תחנת רכבת מוגבהת (r7-trains): המידות של המדרגות, הגשרון, המעלית והרציף — מקור אחד לציור (city/rail.js) ולהליכה (traffic/rail_walk.js),
// כדי שמה שרואים הוא מה שדורכים עליו. בלי three ובלי DOM.
import { RAIL } from './rail.js';

export const PLAT_UP = 0.95;       // הרציף מעל ראש המסילה = רצפת הקרון
export const HALF = RAIL.platformLen / 2;
export const IN = 3.78, OUT = RAIL.hw + RAIL.platformW; // שפת הרציף אל המסילה (רווח של ~30 ס"מ מהקרון), והשפה החיצונית — מרחק מהציר
export const STAIR = { w: 1.5, land: 1.8, top: 2.3, lift: 2.6 };  // רוחב גרם, עומק פודסט, אורך המשטח העליון קדימה, צלע המעלית
export const BOARD = { s: 5, lat: 6.2, y: 2.32, w: 2.3, h: 0.86 };  // הלוח החי שתלוי מהגג, לרוחב הרציף (שני צדדים)
export const CROSS = { s0: 33.4, s1: 35.8, ramp: 1.5, y: 0.06 };  // מעבר בין הרציפים בקצה הרחוק (תחנה עם כניסה מצד אחד בלבד)

/** הקטע (s) שבו הגשרון של יציאה פוגש את הרציף */
export const mouth = (e) => (e.m > 0 ? [e.s - 1.5, e.s + STAIR.top] : [e.s - STAIR.top, e.s + 1.5]);
/** המעבר המקורה מהרציף אל הטרמינל / הקניון: ציר, אורך, וחצי רוחב ההליכה */
function linkOf(st, y) { const l = st.link; if (!l || !l.a || !l.b) return null; const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], L = Math.hypot(dx, dz) || 1; return { to: l.to, x: l.a[0], z: l.a[1], ux: dx / L, uz: dz / L, L, y, w: 1.85 }; }
const inside = (R, x, z, r) => { let c = false, near = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [ax, az] = R[i], [bx, bz] = R[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < r * r) near = true; } return c || near; };
/** H(x, z) — גובה הקרקע · world — לבדיקה שהמדרגות לא נכנסות לבניין (אז הן פונות לצד השני: m = ‎−1). מחזיר { id, s, y, exits:[…], cross, blocks:[{ s, lat, hs, hl }] }
 *  יציאה: ראשית (x, z) בתחתית המדרגות, u — לאורך המסילה, n — החוצה מהמסילה. a לאורך u, b לאורך n:
 *  גרם 1: a 0→‎−run, ‏b ‎−w…0 · פודסט: a ‎−run−land…‎−run · גרם 2: חזרה, b ‎0…w · משטח עליון: a ‎−1.5…top · גשרון: b עד ‎−D (שפת הרציף) · מעלית: a top…top+lift */
export function stationPlan(P, st, H, world) {
  const y = st.y + PLAT_UP, q = {}, exits = [];
  for (const ex of [st.exit, st.exit2]) {
    if (!ex || !st.elevated) continue;
    P.at(st.s + (ex.ds || 0), q);
    const sg = ex.side || 1, nx = -q.tz * sg, nz = q.tx * sg, gy = H(ex.x, ex.z), half = (y - gy) / 2;
    const mk = (m, run) => { const ux = q.tx * m, uz = q.tz * m, x = ex.x - ux * 1.2, z = ex.z - uz * 1.2; return { ex, sg, m, s: st.s + (ex.ds || 0) - 1.2 * m, x, z, ux, uz, nx, nz, gy, half, run, D: (x - q.x) * nx + (z - q.z) * nz - OUT, y }; };
    const near = ((world && world.buildings) || []).filter((o) => o.poly && Math.hypot(o.poly[0][0] - ex.x, o.poly[0][1] - ex.z) < 160);
    const hits = (E) => { let n = 0; for (const [a, r] of [[-E.run - 0.9, 1.25], [-E.run * 0.5, 1.25], [STAIR.top + 1.3, 1.2]]) { const x = E.x + E.ux * a, z = E.z + E.uz * a; for (const o of near) if (inside(o.poly, x, z, r)) n++; } return n; };
    // לפי הסדר: רגיל, הפוך, ואז תלול יותר (קצר) לשני הצדדים
    const r0 = Math.max(6, half / 0.6), r1 = Math.max(4.6, half / 0.78); let best = null, bn = 9; for (const [m, run] of [[1, r0], [-1, r0], [1, r1], [-1, r1]]) { const E = mk(m, run), n = hits(E); if (n < bn) { bn = n; best = E; } } exits.push(best);
  }
  // מה שעומד על הרציף (לאורך, לרוחב מהציר, חצי אורך, חצי רוחב) — אותו דבר בשני הצדדים
  // ומול הגשרון של המדרגות — פנוי
  const blocks = [], clear = (d, h) => !exits.some((e) => { const [a, b] = mouth(e); return d + h > a - st.s - 0.4 && d - h < b - st.s + 0.4; });
  for (let d = -HALF + 4; d <= HALF - 4; d += 9) if (clear(d, 0.2)) blocks.push({ s: d, lat: OUT - 0.7, hs: 0.16, hl: 0.16, post: true });
  for (let d = -HALF + 8.5; d <= HALF - 8; d += 13.5) if (clear(d, 1)) blocks.push({ s: d, lat: OUT - 1.1, hs: 0.95, hl: 0.3, bench: true });
  const bs = clear(10, 1) ? 10 : clear(-12, 1) ? -12 : 16;
  blocks.push({ s: bs, lat: OUT - 0.9, hs: 0.95, hl: 0.1, board: true });
  const sides = new Set(exits.map((e) => e.sg));
  return { id: st.id, s: st.s, y, rail: st.y, exits, cross: exits.length > 0 && sides.size < 2, blocks, link: linkOf(st, y) };
}

// מה שהולכים עליו במגרשי אי הדקל — בלי three: המידות של המרפסת מעל החוף, המדרגות, המזח והכבש מהחול, ומסגרת המגרש.
// הציור (villas.js) וההליכה (dockDecks → env.addDeck) משתמשים באותם מספרים בדיוק.
// מסגרת מקומית: u — לאורך הכביש, v — מהכביש אל הים (0 = מרכז המגרש), y — מעל הרמה (PALM.Y).
import { PALM, palmXZ, palmDist, palmProfile } from '../../../shared/palm.js';

/** המרפסת שמאחורי הבית: משטח מורם על קיר תומך. u — חצי רוחב, s — עד איפה הקיר יורד מתחת לרמה */
export const TERR = { u: 5.8, v0: 2.4, v1: 7.4, y: 0.1, s: 2.1 };
export const TERR_TIP = { u: 7.4, v0: 3.2, v1: 10.2, y: 0.1, s: 1.5 };
/** המזח: חצי רוחב, גובה הדק (1.45 מ' מעל האפס, 1.2 מעל פני המים), המדרגות מהמרפסת, והכבש מהחול בצד (rw — חצי רוחב) */
export const DOCK = { w: 1.1, y: -1.15, steps: 4, run: 0.32, rw: 0.75, rl: 3.4 };
export const LIP = 0.12; // בליטת השפה של המרפסת

/** מסגרת המגרש בעולם; flip — שיקוף */
export function lotFrame(v, flip = 1) {
  const o = palmXZ(v.s, v.l), d = palmXZ(v.s + v.dir[0], v.l + v.dir[1]), m = palmXZ(v.s - v.dir[1] * flip, v.l + v.dir[0] * flip);
  return { ox: o[0], oz: o[1], ux: m[0] - o[0], uz: m[1] - o[1], dx: d[0] - o[0], dz: d[1] - o[1] };
}
export const frameXZ = (F, u, v) => [F.ox + F.ux * u + F.dx * v, F.oz + F.uz * u + F.dz * v];

/** הקו של מזח אחד: v0 — תחילת הדק (סוף המדרגות), v1 — הקצה, vr — מרכז הכבש במזח, vf — מרכזו בחול (קרוב יותר לבית, רחוק מהמים), side — הצד שלו, y0 — גובה החול בתחתית הכבש (מעל הרמה) */
export function dockLine(v, d) {
  // בקצה הענף החול גבוה יותר: הדק מתחיל בדיוק במקום שבו החול יורד לגובה שלו (12.9)
  const T = v.tip ? TERR_TIP : TERR, v0 = v.tip ? 12.9 : T.v1 + LIP + DOCK.steps * DOCK.run;
  const v1 = (d.b[0] - v.s) * v.dir[0] + (d.b[1] - v.l) * v.dir[1], vr = v0 + DOCK.rw + 0.05, vf = T.v1 + LIP + DOCK.rw + 0.12, F = lotFrame(v);
  const H = (u) => { const p = frameXZ(F, u, vf); return palmProfile(palmDist(p[0], p[1])) - PALM.Y; };
  const u1 = DOCK.w + DOCK.rl, side = H(-u1) >= H(u1) ? -1 : 1;
  return { T, v0, v1, vr, vf, side, u1, y0: H(side * u1) + 0.03 };
}

/**
 * כל המשטחים שהולכים עליהם: מרפסות, מדרגות, כבשים מהחול ומזחים.
 * [{ ax, az, bx, bz, ya, yb, w }] — w חצי רוחב, ya/yb גובה פני הדק בעולם. מתחבר ל-env.addDeck כמו שהוא.
 */
export function dockDecks(plan) {
  const out = [], dk = new Map(plan.docks.map((d) => [d.lot, d]));
  for (const v of plan.lots) {
    const F = lotFrame(v), T = v.tip ? TERR_TIP : TERR, Y = PALM.Y, d = dk.get(v.id);
    const seg = (u0, v0, u1, v1, ya, yb, w) => { const a = frameXZ(F, u0, v0), b = frameXZ(F, u1, v1); out.push({ ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya: Y + ya, yb: Y + yb, w, ext: false, island: true }); };
    // המרפסת — קטע לאורך הבית (רוחבו = עומק המרפסת)
    const hw = (T.v1 + LIP - T.v0) / 2, m = T.v0 + hw;
    seg(-(T.u + LIP - hw), m, T.u + LIP - hw, m, T.y, T.y, hw);
    if (!d) continue;
    const L = dockLine(v, d);
    if (!v.tip) seg(0, T.v1 + LIP, 0, L.v0, T.y, DOCK.y, DOCK.w);
    // לכל קטע יש קצה עגול ברדיוס w — בקצה הענף מתחילים w פנימה, שלא ישקע בחול הגבוה שלפניו
    seg(0, L.v0 + (v.tip ? DOCK.w : 0), 0, L.v1 + (v.tip ? 3 : 0), DOCK.y, DOCK.y, DOCK.w);
    if (v.tip) seg(-1.5, L.v1 + 1.5, 1.5, L.v1 + 1.5, DOCK.y, DOCK.y, 1.5);
    else seg(L.side * L.u1, L.vf, L.side * DOCK.w, L.vr, L.y0, DOCK.y, DOCK.rw);
  }
  return out;
}

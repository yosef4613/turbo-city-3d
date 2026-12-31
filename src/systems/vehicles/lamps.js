// כלי רכב — תוכנית הפנסים (r7-cars2): איפה בדיוק יושבים הפנסים הראשיים, האחוריים, האיתותים, הערפל, הלוחיות והגריל —
// מנתונים, לא מניחוש. הטבלאות הועתקו מהמחצבה (quarry/vehicles/lights.js — מערכת לא מייבאת מחוץ לתיקייה שלה), שם גם
// ההסבר המלא: הרוחב היחסי של כל סגנון — מגיליון העיצוב של המשחק הישן (veh / vdLamp / carLamps, ‏063_core / 064_core),
// הגבהים — מהגבהים של הגוף (קצה מכסה המנוע, קו הזנב, קו החלונות), והחריגים לכל דגם — מהרכב האמיתי שהוא הייחוס (CAR_REF)
// ומהנתונים המדויקים של הדגמים שעוצבו ביד במשחק הישן (הטנדר של סבא — GVAN_DETAIL, מכוניות־העל — TC_SP05 / TC_SP06).
// lampPlan(S, info, sf) → מספרים במטרים (x מהציר החוצה, y מהקרקע) — אותה תוכנית לכל רמות הפירוט (L0 / L1 / L2).

import { curve } from './body.js';
import { grillePlan } from './trim_face.js';

// פנס ראשי לפי סגנון: xi — הקצה הפנימי (חלק מהרוחב W), h — הגובה (מ׳, מכונית), k — הקצה החיצוני: חלק מהרוחב של הגוף
// באותו גובה (עטיפה סביב הפינה), c / r — פנסים עגולים: המרכזים (חלק מ-W) והרדיוס
export const HEAD = {
  slim: { xi: 0.19, h: 0.105, k: 0.95 },
  rect: { xi: 0.23, h: 0.16, k: 0.92 },
  wrap: { xi: 0.2, h: 0.145, k: 0.97 },
  split: { xi: 0.21, h: 0.155, k: 0.93 },
  line: { xi: 0.32, h: 0.075, k: 0.95, bar: 1 },
  round: { c: [0.31], r: 0.095 },
  quad: { c: [0.355, 0.215], r: 0.07 },
};
// פנס אחורי לפי סגנון (הישן: bar — פס לכל הרוחב, L, vert — אנכי בפינות, round — שניים עגולים בכל צד)
export const TAIL = {
  line: { xi: 0.26, h: 0.12, k: 0.965, bar: 1 },
  L: { xi: 0.26, h: 0.15, k: 0.965 },
  vert: { xi: 0.38, h: 0.32, k: 0.97 },
  round: { c: [0.36, 0.24], r: 0.062 },
};
// האיתותים ופנסי הרוורס (הישן, carLamps): ענבר קדמי ב-0.44W (בקצה החיצוני), ענבר אחורי ב-0.27W (פנימי), רוורס ב-0.41W
export const IND = { front: 0.44, rear: 0.27, rev: 0.41 };

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function lampPlan(S, info, sf) {
  const dm = info.d, ds = info.ds, ov = ds.lamp || {}, W = S.W, L = S.L, kind = info.kind;
  const big = kind !== 'car' || dm.H > 2.2;
  const tall = !big && dm.H > 1.55; // רכבי שטח, מיניוואנים, טנדרים — פנסים גדולים יותר
  const sc = big ? 1.55 : tall ? 1.15 : 1;
  const gc = dm.gc, nose = dm.nose, belt = dm.belt, tail = dm.tail;
  // הרוחב הזמין בחזית / באחור (לפני הקשת) בגובה y
  const wAtF = (y) => { let m = 0; for (let d = 0.02; d < S.dA - S.ra * 0.85; d += 0.03) m = Math.max(m, sf.sideX(d, y)); return m; };
  const wAtR = (y) => { let m = 0; for (let d = L - 0.02; d > S.dB + S.ra * 0.85; d -= 0.03) m = Math.max(m, sf.sideX(d, y)); if (m < W * 0.25) for (const e of [0.08, 0.14, 0.2]) m = Math.max(m, sf.sideX(L - e, y)); return m; }; // הגלגל כמעט בקצה (micro): מודדים גם מעל הקשת
  const P = { wAtF, wAtR, big };

  // ---------------- החזית ----------------
  const hs = ov.hs || ds.hl || 'slim';
  const st = HEAD[hs] || HEAD.slim;
  // הקצה העליון: מתחת לשפת מכסה המנוע (העיגול של השפה — 5.5 ס"מ — לא נכנס לפנס); ברכב גדול — הפנס בתחתית החזית
  const yt = ov.ht != null ? ov.ht : big ? (dm.hood < 0.4 ? gc + 0.72 : nose - 0.05) : nose - (S.isCar ? 0.03 : 0.02);
  if (st.r) {
    const r = ov.hr || st.r * (big ? 1.25 : tall ? 1.05 : 1);
    const cy = ov.hy != null ? ov.hy : yt - r - 0.008;
    const cx = (ov.hc || st.c.map((f) => f * W));
    P.head = { s: hs, round: cx.map((x) => [x, cy, r]), yb: cy - r, yt: cy + r, x0: Math.min(...cx) - r, x1: Math.max(...cx) + r };
  } else {
    const h = ov.hh || st.h * sc;
    const yb = yt - h;
    const k = ov.hk || st.k;
    const x1 = ov.hx1 || Math.min(W / 2 - 0.035, Math.min(wAtF(yb), wAtF(yt)) * k);
    const x0 = Math.max(W * 0.14, ov.hx0 || Math.min(x1 - 0.22, st.xi * W));
    P.head = { s: hs, yb, yt, x0, x1, h, bar: !!st.bar || !!ov.bar, T: ov.hT, B: ov.hB }; // hT / hB — קו עליון ותחתון חופשיים [[u, חלק מהגובה], …]
  }
  // איתות קדמי: בקצה החיצוני של הפנס (סגנונות פס), מתחת לפנסים העגולים, או נקודה נפרדת (ov.ind: [x, y, r])
  P.indF = ov.ind ? { round: ov.ind } : null;
  // ---------------- הגריל ----------------
  const gr = ov.gr || ds.gr || 'wide';
  if (S.nu && ds.face) P.grille = grillePlan(S, info);
  else if (gr !== 'none' && gr !== 'intakes') {
    const gwk = { wide: 0.98, big: 0.92, slit: 0.95, oval: 0.55, ribs: 1.0, vslits: 0.8, temple: 1 }[gr] || 0.9;
    const gw = ov.gw || Math.max(0.2, (P.head.x0 - 0.035) * gwk);
    const gy1 = ov.gy1 || Math.min(P.head.yt - 0.01, nose - 0.04);
    const hgt = { wide: 0.13, big: 0.24, slit: 0.05, oval: 0.12, ribs: 0.22, vslits: 0.2 }[gr] || 0.14;
    const gy0 = ov.gy0 || Math.max(gc + 0.15, gy1 - (big ? Math.max(hgt, 0.4) : hgt * (tall ? 1.25 : 1)));
    P.grille = { s: gr, w: gw, y0: gy0, y1: gy1 };
  } else P.grille = { s: gr, w: 0, y0: P.head.yb, y1: P.head.yb };

  // ---------------- האחור ----------------
  if (!info.cabOnly) {
    const ts = ov.ts || ds.tl || 'line';
    const tt = TAIL[ts] || TAIL.line;
    // הקצה העליון של הדופן האחורית: מכונית עם תא מטען — הקו שבו מכסה תא המטען מתחיל לסגת (S.topR); "קופסה" (האצ׳בק, שטח,
    // מיניוואן) — הפנס עולה לאורך העמוד האחורי עד מעט מעל קו החלונות; טנדר — שפת הארגז; רכב גדול — נמוך, בפינות
    const pickup = (ds.feat || []).some((f) => f === 'tonneau' || f === 'oldCargo' || f === 'bed');
    let ty1;
    if (ov.tt != null) ty1 = ov.tt;
    else if (big) ty1 = gc + (kind === 'bus' ? 1.05 : 1.15);
    else if (pickup) ty1 = tail - 0.06;
    else if (S.boxy) ty1 = belt + (dm.H > 1.55 ? 0.08 : 0.0);
    else ty1 = Math.min(tail, S.topR) - 0.018;
    if (tt.r) {
      const r = ov.tr || tt.r * (big ? 1.2 : 1);
      const cy = ov.ty != null ? ov.ty : ty1 - r - 0.02;
      const cx = ov.tc || tt.c.map((f) => f * W);
      P.tail = { s: ts, round: cx.map((x) => [x, cy, r]), yb: cy - r, yt: cy + r, x0: Math.min(...cx) - r, x1: Math.max(...cx) + r };
    } else {
      const h = ov.th || (ts === 'vert' ? (big ? 0.5 : Math.min(tt.h * (tall ? 1.15 : 1), ty1 - gc - 0.3)) : tt.h * (big ? 1.4 : 1));
      const ty0 = ty1 - h;
      const k = ov.tk || tt.k;
      const x1 = ov.tx1 || Math.min(W / 2 - 0.025, Math.min(wAtR(ty0), wAtR(ty1)) * k);
      const x0 = Math.max(0.12, ov.tx0 || Math.min(x1 - (ts === 'vert' ? 0.14 : 0.24), tt.xi * W));
      P.tail = { s: ts, yb: ty0, yt: ty1, x0, x1, h, bar: (!!tt.bar && ov.bar !== 0) || !!ov.bar, T: ov.tT, B: ov.tB };
    }
    // הלוחית האחורית: באמצע בין הפגוש לפנסים (מכונית), או במכסה / בדלת
    const ybR = S.section(Math.max(L - 0.12, S.dB + (L - S.dB) * 0.7)).yb;
    P.plateR = ov.pr != null ? ov.pr : Math.max(ybR + 0.12, Math.min(P.tail.yb - 0.16, gc + (tail - gc) * (S.nu ? 0.44 : S.boxy ? 0.42 : 0.47)));
  }
  P.plateF = ov.pf;
  P.fog = ov.fog !== 0;
  return P;
}

// עזר: מיקום על הפנס (u — מבפנים החוצה 0..1, v — מלמטה למעלה 0..1) לפי הצורה של הסגנון
export function headShape(H, u, v) {
  let yb = H.yb, yt = H.yt;
  const h = yt - yb;
  if (H.T) return yb + h * (curve(H.B, u) * (1 - v) + curve(H.T, u) * v);
  if (H.s === 'slim' || H.s === 'line') { yb = yt - h * (0.55 + 0.45 * Math.pow(u, 0.8)); yt += 0.01 * u; }
  else if (H.s === 'wrap') { yb = yb + h * 0.22 * (1 - u); yt += 0.008 * u; }
  else if (H.s === 'rect') { yb = yb + h * 0.1 * (1 - u); }
  return yb + (yt - yb) * v;
}
export function tailShape(T, u, v) {
  const h = T.yt - T.yb;
  if (T.T) return T.yb + h * (curve(T.B, u) * (1 - v) + curve(T.T, u) * v);
  if (T.s === 'L') { const k = u < 0.7 ? 0 : (u - 0.7) / 0.3; const yb = T.yb + h * 0.45 + (T.yb - 0.05 - (T.yb + h * 0.45)) * k; return yb + (T.yt - yb) * v; }
  if (T.s === 'line') { const yb = T.yb + h * 0.15 * (1 - u); return yb + (T.yt - yb) * v; }
  return T.yb + h * v;
}
export { clamp };

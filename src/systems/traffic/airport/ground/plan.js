// שירותי הקרקע — התוכנית לכל סוג מטוס (קוד טהור, בלי three ובלי מצב).
// מערכת המטוס: גלגל האף = (0,0); ‎+x ימינה (מזרח כשהמטוס חונה, האף צפונה), ‎+z אחורה (דרום); המטוס החונה פונה צפונה.
// מקור: שרטוט הבעלים "סבב הקרקע בשדה" (turbo-city/drawings/2026-11-17/d/fieldsvc.html) — הזמנים בשניות מהעצירה
// (on-block) ומשך העמידה לכל סוג; המשחק הקודם: 074o_S15h_gse (סדר הכלים, הצוות), 074q_S15e_marshal (המכוון),
// 074p_S15i_bags + 074r2_S15bag_belt (המזוודות: 2.2 שנ׳ למזוודה, מסוע ל-NB/MW/CG, ביד לאזוריים), 074r2_S15p_stairs
// (מדרגות ואוטובוס), 074n_S15g_tankers (המכלית), S6A_TYPES (מידות הכלים).
// כל הנתיבים עוקפים את המטוס: הכלים נכנסים לעמדה מכביש השירות שמאחורי הזנבות, דרך "מסדרון" צמוד לקצה הכנף (מבחוץ),
// ופונים אל המטוס רק לפני הכנף, או מאחורי השפה האחורית שלה. יוצאים ברוורס קצר ואז קדימה — כמו ברחבה אמיתית.
import { PLANE_INFO, doorLocal, filletPath } from '../layout.js';

/** נתוני הכנף והדלתות (quarry/vehicles/planes.js: TYPES — wc מיתר בשורש, sw הסטת הקצה, tc מיתר בקצה, eng/ed המנועים, gear) */
const EXTRA = {
  'AC-NB-01': { wc: 6.4, sw: 9, tc: 1.5, eng: 0.34, ed: 2.6, gx: 3.8, wz: 2.1, dih: 6, rear: 0.89, dwell: 385, belt: true },
  'AC-MW-01': { wc: 9.6, sw: 14.5, tc: 1.9, eng: 0.32, ed: 2.9, gx: 4.9, wz: 2.6, dih: 6, rear: 0.86, dwell: 470, belt: true },
  'AC-RJ-01': { wc: 5.4, sw: 8.2, tc: 1.15, eng: 0.32, ed: 2.15, gx: 2.97, wz: 1.75, dih: 6.5, rear: 0.88, dwell: 340, belt: false },
  'AC-TP-01': { wc: 2.95, sw: 0.75, tc: 1.55, eng: 0.31, ed: 4.1, gx: 4.4, wz: 4.2, dih: 1.6, rear: 0.87, dwell: 340, belt: false, high: true },
  'AC-CG-01': { wc: 10.8, sw: 15.5, tc: 1.8, eng: 0.305, ed: 3.95, gx: 5.5, wz: 2.75, dih: 6.5, rear: 0, dwell: 440, belt: true, cargo: true, tailUp: 4 },
  // r9-planes. tailUp — כמה מטרים של הזנב גבוהים מעל הכלים ; nose — מטען דרך האף (bigload.js): בלי מסוע ועגלות
  'AC-LG-01': { wc: 12.2, sw: 18.8, tc: 2.1, eng: 0.62, ed: 3.1, gx: 5.5, wz: 3.35, dih: 7, rear: 0.84, dwell: 475, belt: true, tailUp: 8, small: true },
  'AC-HC-01': { wc: 11.4, sw: 12.5, tc: 3.4, eng: 0.31, ed: 2.9, gx: 3.35, wz: 7.6, dih: -3.2, rear: 0, dwell: 460, belt: false, cargo: true, high: true, nose: true, tailUp: 9 },
  'AC-QJ-01': { wc: 5.7, sw: 7.6, tc: 1.35, eng: 0.33, ed: 2.35, gx: 3.35, wz: 1.85, dih: 5.5, rear: 0.88, dwell: 350, belt: false, small: true },
  'AC-XW-01': { wc: 10.4, sw: 16.2, tc: 1.9, eng: 0.325, ed: 3.65, gx: 5.2, wz: 2.75, dih: 6, rear: 0.87, dwell: 470, belt: true, small: true, tailUp: 4 },
  'AC-XG-01': { wc: 11.6, sw: 16.6, tc: 2.55, eng: 0.315, ed: 4.55, gx: 5.6, wz: 3.35, dih: 6.5, rear: 0.86, dwell: 475, belt: true, small: true, tailUp: 8 },
  'AC-TB-01': { wc: 2.6, sw: 0.5, tc: 1.65, eng: 0.29, ed: 3.92, gx: 2.05, wz: 4.1, dih: 1.2, rear: 0, dwell: 330, belt: false, cargo: true, high: true, small: true },
  // r10-ga: תעופה כללית. eng/ed בסילון — המנועים שעל הגוף מאחור ; במטוס הקל — המדחף שבאף
  'AC-BJ-01': { wc: 4, sw: 5, tc: 1.25, eng: 0.195, ed: 1.24, gx: 1.35, wz: 1.22, dih: 4, rear: 0, dwell: 220, belt: false, small: true, ga: true },
  'AC-PR-01': { wc: 1.63, sw: 0.16, tc: 1.12, eng: 0, ed: 1.93, gx: 1.27, wz: 2.1, dih: 1.7, rear: 0, dwell: 150, belt: false, high: true, small: true, ga: true, nopush: true },
};
/** מידות הכלים (מטרים; S6A_TYPES של המשחק הקודם, בלי ההגדלה ×1.125) */
export const VEH = {
  tug: { L: 3.0, W: 1.5, H: 1.9, v: 7.5 },        // טרקטור מזוודות (BT)
  cart: { L: 2.8, W: 1.5, H: 1.85, gap: 0.9 },    // עגלת מזוודות
  belt: { L: 7.5, W: 2.0, H: 1.4, v: 5.5 },       // מסוע העמסה (BL)
  fuel: { L: 10.0, W: 2.5, H: 3.1, v: 6.5 },      // מכלית דלק (FT)
  cater: { L: 8.5, W: 2.5, H: 3.6, v: 6 },        // משאית קייטרינג (CT)
  stairs: { L: 8.0, W: 2.5, H: 3.0, v: 6.5 },       // מדרגות ניידות (MS)
  bus: { L: 13.5, W: 2.7, H: 2.95, v: 7.5 },      // אוטובוס רחבה (AB)
  gpu: { L: 3.2, W: 1.8, H: 1.4, v: 5 },          // יחידת חשמל קרקעית (GP)
  push: { L: 5.5, W: 2.7, H: 1.7, v: 7.5 },       // גורר דחיפה (PT)
  // r10: המידות סופיות (docs/v2/r10-airport/BRIEF.md) — mesh.js בונה לפי השמות האלה
  water: { L: 7.0, W: 2.4, H: 2.9, v: 6.5 },      // מכלית מים (WT)
  lav: { L: 6.5, W: 2.3, H: 2.7, v: 6.5 },        // רכב שירותים (LV)
  clean: { L: 8.0, W: 2.5, H: 3.4, v: 6 },        // משאית ניקיון, תא מתרומם (CL)
  loader: { L: 9.5, W: 3.6, H: 2.6, v: 4.5 },     // מעמיס מטען, משטח עולה (LD)
  crew: { L: 6.0, W: 2.1, H: 2.6, v: 7.5 },       // מיניבוס צוות (CR)
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** הגאומטריה של מטוס מסוג type (במערכת המטוס) — מחושבת פעם אחת לכל סוג */
const SHAPES = new Map();
export function shapeOf(type) {
  let S = SHAPES.get(type);
  if (!S) { S = makeShape(type); SHAPES.set(type, S); }
  return S;
}
function makeShape(type) {
  const I = PLANE_INFO[type] || PLANE_INFO['AC-NB-01'], E = EXTRA[type] || EXTRA['AC-NB-01'];
  const R = I.fw / 2, H = I.span / 2, nz = I.noseZ, L = I.L - (E.tailUp || 0);
  const zLE = I.mainZ - 0.6 * E.wc, zTEr = I.mainZ + 0.45 * E.wc, zTEt = zLE + E.sw + E.tc;
  const f = (x) => clamp01((Math.abs(x) - R) / Math.max(1, H - R));
  const LE = (x) => zLE + E.sw * f(x);
  const TE = (x) => zTEr + (zTEt - zTEr) * f(x);
  const engX = E.eng * H, engOuter = engX + E.ed / 2;
  const wingY = (x) => E.wz + Math.abs(x) * Math.tan(E.dih * Math.PI / 180);
  const d1 = doorLocal(type);
  return { type, I, E, R, H, nz, L, mainZ: I.mainZ, zLE, zTEr, zTEt, LE, TE, engX, engOuter, wingY, door1: d1,
    fh: nz + 0.22 * L,                              // דלת הבטן הקדמית (ימין)
    sill: I.zb + 0.45,                              // סף דלת הבטן
    rear: E.rear ? { z: nz + E.rear * L, y: d1.y } : null, // הדלת האחורית (שמאל) — לקייטרינג
    dwell: E.dwell };
}

/** שם השירות לשחקן (לוח "מה המטוס מקבל עכשיו") */
export const SVC_HE = {
  unload: 'פריקת מזוודות', load: 'העמסת מזוודות', belt: 'מסוע', loader: 'מטען', fuel: 'תדלוק', cater: 'קייטרינג', water: 'מי שתייה',
  lav: 'שירותים', clean: 'ניקיון', gpu: 'חשמל', stairs: 'מדרגות', busIn: 'נוסעים יורדים', busOut: 'נוסעים עולים', crew: 'צוות', push: 'גורר',
};

// ---------- גאומטריה: מצולעים קמורים ----------
/** מלבן (מערך נקודות עולם) של כלי באורך Ln וברוחב Wd במקום (x,z) ובכיוון h */
export function rectOf(x, z, h, Ln, Wd) {
  const c = Math.cos(h), s = Math.sin(h), a = Wd / 2, b = Ln / 2;
  const ac = a * c, as = a * s, bc = b * c, bs = b * s;
  return [[x + ac - bs, z + as + bc], [x - ac - bs, z - as + bc], [x - ac + bs, z - as - bc], [x + ac + bs, z + as - bc]];
}
/** חפיפה של שני מצולעים קמורים (ציר מפריד). m — מרווח שנדרש ביניהם */
export function polyHit(A, B, m = 0) {
  for (let k = 0; k < 2; k++) {
    const P = k ? B : A;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length];
      let nx = q[1] - p[1], nz = p[0] - q[0];
      const l = Math.hypot(nx, nz); if (l < 1e-6) continue;
      nx /= l; nz /= l;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const v of A) { const t = v[0] * nx + v[1] * nz; if (t < a0) a0 = t; if (t > a1) a1 = t; }
      for (const v of B) { const t = v[0] * nx + v[1] * nz; if (t < b0) b0 = t; if (t > b1) b1 = t; }
      if (Math.min(a1, b1) - Math.max(a0, b0) <= -m) return false;
    }
  }
  return true;
}
/** הצורה של המטוס על הקרקע: גוף, שתי כנפיים וזנב (מצולעים במערכת המטוס) — מה שכלי לא נכנס אליו ולא עובר תחתיו */
const POLYS = new Map();
export function polysOf(type) {
  let q = POLYS.get(type);
  if (!q) {
    const S = shapeOf(type), R = S.R, H = S.H, n = S.nz, e = S.nz + S.L;
    const wing = (k) => [[k * R, S.LE(R)], [k * H, S.LE(H)], [k * H, S.TE(H)], [k * R, S.TE(R)]];
    q = [[[0, n], [R, n + S.I.fw], [R, e - S.L * 0.22], [R * 0.4, e], [-R * 0.4, e], [-R, e - S.L * 0.22], [-R, n + S.I.fw]], wing(1), wing(-1)];
    q.rad = Math.hypot(H, Math.max(-n, e));
    POLYS.set(type, q);
  }
  return q;
}
/** מצולע מקומי → עולם (גלגל האף ב-(x,z), כיוון h) */
export function placePoly(P, x, z, h) { const c = Math.cos(h), s = Math.sin(h); return P.map((q) => [x + q[0] * c - q[1] * s, z + q[0] * s + q[1] * c]); }

/** הציוד ששייך לעמדה ועומד לידה תמיד (בתיבת הציוד שליד החזית): מסוע בשערים ובמטען, יחידת חשמל ומדרגות בעמדות בלי שרוול */
export function localsOf(s, zFace) {
  const out = [], zr = s.zNose + 0.6;
  if (s.types.some((t) => EXTRA[t] && EXTRA[t].belt)) out.push({ kind: 'belt', x: s.x + 13.6, z: zFace + (s.remote ? 1.1 : 2.3), h: Math.PI / 2 });
  if (s.ga) { if (s.types.includes('AC-BJ-01')) out.push({ kind: 'gpu', x: s.x - 6.4, z: s.zNose - 9.6, h: Math.PI / 2 }); return out; }   // מצפון לשורה שבה הכלים נכנסים
  if (!s.bridge) {
    out.push({ kind: 'gpu', x: s.x - (s.cargo ? 11 : 9), z: zr, h: Math.PI / 2 });
    const tp = s.types.find((t) => EXTRA[t] && !EXTRA[t].cargo); if (tp) out.push({ kind: 'stairs', x: s.x - (s.remote ? 13.4 : 10.6), z: s.zNose + (s.remote ? 3.95 : doorLocal(tp).z - PLANE_INFO[tp].noseZ), h: Math.PI / 2 });
  }
  return out;
}

/** המלבנים של כלי שעומד במקום pos: אחד, או טרקטור ושתי עגלות */
export function footOf(kind, x, z, h, scale = 1) {
  const V = VEH[kind === 'train' ? 'tug' : kind] || VEH.tug;
  const out = [rectOf(x, z, h, V.L * scale, V.W)];
  if (kind === 'train') for (let k = 0; k < 2; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); out.push(rectOf(x - Math.sin(h) * d, z + Math.cos(h) * d, h, VEH.cart.L, VEH.cart.W)); }
  return out;
}

const WL = 1.25 + 0.45;          // המסדרון: חצי רוחב של כלי, ועוד מרווח מקצה הכנף

/**
 * התוכנית של סבב אחד בעמדה s (מטוס מסוג type). הכול נגזר מהצורה האמיתית: המסדרונות צמודים לקצה הכנף, ואף דרך לא עוברת תחתיה.
 * C: { ZW, ZE — הנתיבים מערבה ומזרחה, zFace, busStop }.
 * svc[שם] = { kind, he, at, dur, end, pos {x,z,h}, xl — x של המסדרון (עולם), in — נקודות מהמסדרון אל המקום, out — ברוורס ואז קדימה
 *   (או קדימה בלבד), r, long — נשאר ליד המטוס כמעט כל הסבב, pre — השירותים שחייבים לגמור לפניו (נגזר מהחפיפות) }
 * מחזיר { S, o, svc, order — השמות לפי הזמן, items, marshal, staffDoor, remote }
 */
const PLANS = new Map();
/** visit: 'full' — פורקים ומעמיסים ; 'in' — רק פורקים, והמטוס ממשיך לחניון ; 'out' — בא מהחניון, רק מעמיסים */
export function planFor(s, type, oz, C, visit = 'full') {
  const key = s.id + '|' + type + '|' + visit;
  let P = PLANS.get(key);
  if (!P || P.o[1] !== oz || P.s !== s) { P = makePlan(s, type, oz, C, visit); PLANS.set(key, P); }
  // כל סבב מקבל עותק משלו של הזמנים; הנתיבים משותפים
  const svc = {};
  for (const k in P.svc) svc[k] = { ...P.svc[k], ga: !!s.ga };
  return { ...P, svc };
}
const ONLY_IN = { unload: 1, clean: 1, lav: 1, busIn: 1 }, ONLY_OUT = { load: 1, fuel: 1, cater: 1, water: 1, busOut: 1, crew: 1 };
const OUT_AT = { fuel: 18, water: 20, cater: 24, loader: 14, crew: 90 };
function makePlan(s, type, oz, C0, visit) {
  const C = s.ga && C0.ga ? C0.ga : C0;                       // לפרטיים נתיבי שירות משלהם, מצפון לאפים (depot.js)
  const S = shapeOf(type), E = S.E, R = S.R, nz = S.nz, D = visit === 'full' ? S.dwell : visit === 'in' ? (S.R > 2.5 ? 240 : 205) : (S.R > 2.5 ? 320 : 280);
  const ox = s.x, w = (lx, lz) => [ox + lx, oz + lz], remote = !s.bridge, ga = !!E.ga;
  const xR = s.remote ? Math.max(S.H + WL, 19.6) : S.H + WL, xA = R + 11.2;                         // מסדרון הכנף (ימין ושמאל) ; המסדרון האחורי, מאחורי הכנף
  const zfr = C.zFace + 6.3 - oz;                          // השורה שלפני האף, בין תיבת הציוד שליד החזית לבין הכלים שליד המטוס
  // במטען: לפני הכנף המסדרון זז פנימה, ומשאיר לגוררי המכולות של העמדה השכנה (airport/cargo) את הדרך שלהם אל המעמיס
  const far = s.cargo && S.H > 20, xF = far ? xR - 8 : xR, zs = S.LE(S.H) - 7, front = far ? [w(xR, zs), w(xF, zs - 9), w(xF, zfr)] : [w(xR, zfr)];
  const LC = localsOf(s, C.zFace), lc = (k) => LC.find((q) => q.kind === k);
  const svc = {}, add = (name, sv) => {
    if ((visit === 'in' && ONLY_OUT[name]) || (visit === 'out' && ONLY_IN[name])) return;
    svc[name] = { he: SVC_HE[name] || name, ...sv }; if (visit === 'out' && OUT_AT[name]) svc[name].at = OUT_AT[name];
  };
  // כלי שעומד בניצב לגוף: נכנס מהמסדרון, ויוצא ברוורס אל המסדרון (האחוריים צפונה) ואז דרומה
  const side = (sgn, xl, cx, z, back = 6, r = 5) => ({ pos: { x: ox + sgn * cx, z: oz + z, h: sgn > 0 ? 1.5 * Math.PI : 0.5 * Math.PI }, xl: ox + sgn * xl, r,
    in: [w(sgn * xl, z), w(sgn * cx, z)], out: [{ rev: true, pts: [w(sgn * cx, z), w(sgn * xl, z), w(sgn * xl, z - back)] }, { pts: [w(sgn * xl, z - back)] }] });
  // מאחורי הכנף: נסיגה ישרה לאחור עד מעבר למסדרון, ואז קדימה בפנייה דרומה — כך לא נכנסים מתחת לכנף
  const aft = (sgn, xl, cx, z, r = 4.5) => { const q = side(sgn, xl, cx, z, 0, r); q.out = [{ rev: true, pts: [w(sgn * cx, z), w(sgn * (xl + r), z)] }, { pts: [w(sgn * (xl + r), z), w(sgn * xl, z)] }]; return q; };
  // השורה הראשונה מאחורי הכנף לכלי באורך Ln וברוחב Wd (כולל הזנב שלו בנסיגה ובפנייה)
  const rowAft = (xl, Ln, Wd, r = 4.5) => { const te = (x) => S.TE(Math.min(S.H, x)); let z = te(R); for (let x = R; x <= Math.min(S.H, xl + r + Ln / 2 + 0.5); x += 1) z = Math.max(z, te(x)); return z + Math.max(Wd / 2 + 0.5, (Ln + Wd) * 0.3536 - r * 0.293 + 0.5); };
  const hold = { x: ox + R + 0.2, z: oz + S.fh, y: S.sill - 0.2 };  // לאן המזוודות עולות (ביד)
  const pax = !E.cargo, big = !!E.belt, wide = R > 2.5;

  if (ga) general(); else {
  // ---- מסוע: בניצב לגוף, הראש בדלת הבטן הקדמית. נשאר עד סוף ההעמסה ----
  if (big && lc('belt')) {   // מתיבת הציוד שליד החזית: מזרחה, דרומה ומערבה אל הדלת; וחזרה ברוורס באותה דרך
    const q = lc('belt'), xb = R + 13.2;
    add('belt', { kind: 'belt', at: 5, dur: D - 22, long: true, local: [[q.x, q.z], w(xb, q.z - oz), w(xb, S.fh), w(R + 0.4 + VEH.belt.L / 2, S.fh)], r: 4, pos: { x: ox + R + 0.4 + VEH.belt.L / 2, z: oz + S.fh, h: 1.5 * Math.PI }, xl: ox + xb, sill: S.sill });
  }
  // ---- רכבת מזוודות: במקביל לגוף ליד רגל המסוע (או ליד הדלת — העמסה ביד). נכנסת לפני האף, יוצאת לפני הכנף — תמיד קדימה ----
  if (!E.nose && !ga) {
    const xt = big ? R + 10.05 : R + 4.6, hand = !big, zt = big ? S.fh + 5.2 : Math.min(S.fh + 5.6, S.LE(xt) - (E.high ? 7 : 5.7));
    const zo = Math.min(zt + 5, S.LE(Math.min(S.H, xt + 2)) - 1.2);
    const tr = { kind: 'train', pos: { x: ox + xt, z: oz + zt, h: Math.PI }, xl: ox + xR, r: 3.5, hand, hold,
      in: [...front, w(xt, zfr), w(xt, zt)], out: [{ pts: [w(xt, zt), w(xt, Math.max(zo, zt + 3.6)), w(xR, Math.max(zo, zt + 3.6))] }],
      wait: { x: ox + xR, z: oz + zfr, h: 0 } };
    add('unload', { ...tr, at: 20, dur: 62, toDoor: true });
    add('load', { ...tr, at: Math.max(20, D - 130), dur: 66, fromDoor: true });
  }
  // ---- מכלית דלק: מול השפה הקדמית של הכנף הימנית, מחוץ למנוע; צינור לפתח התדלוק ----
  {
    const small = type === 'AC-TP-01' || type === 'AC-RJ-01' || !!E.small;
    const Lf = small ? 8 : VEH.fuel.L;
    let xi = Math.max(S.engOuter + (E.high ? 2.2 : 1.5), R + 6), cx = xi + Lf / 2;
    const mx = Math.max(R + 1 + Lf / 2, Math.min(xR - 5.4, xR - 1.65 - Lf / 2));          // מספיק מקום לפנייה מהמסדרון
    if (cx > mx) { cx = mx; xi = cx - Lf / 2; }
    const zr = Math.min(S.LE(xi), S.LE(xi + Lf)) - (E.high ? 2.9 : 1.9), px = xi + 0.3, pz = S.LE(px) + Math.min(1.6, (S.TE(px) - S.LE(px)) * 0.4);
    add('fuel', { kind: 'fuel', at: 105, dur: 62, scale: Lf / VEH.fuel.L, ...side(1, xR, cx, zr), wait: { x: ox + xR, z: oz + zr + 9, h: 0 },
      panel: { x: ox + px, z: oz + pz, y: Math.max(1.2, S.wingY(px) - 0.15) }, reel: { lx: -0.95, lz: -Lf / 2 + 2.4 } });
  }
  // ---- הדלת האחורית משמאל: ניקיון ואחריו קייטרינג (במטוס בלי מסוע); במטוס עם מסוע הניקיון בדלת הימנית הקדמית ----
  if (S.rear) add('cater', { kind: 'cater', at: 30, dur: 84, ...aft(-1, xA, R + 0.9 + 4.6, S.rear.z), lift: Math.max(1.1, S.rear.y - 1.55) });
  if (S.rear) {
    if (big) add('clean', { kind: 'clean', at: 25, dur: wide ? 110 : 88, ...side(1, xR, R + 0.9 + 4, S.door1.z, 4), lift: Math.max(0.9, S.door1.y - 1.45) });
    else { add('clean', { kind: 'clean', at: 22, dur: 62, ...aft(-1, xA, R + 0.9 + 4.2, S.rear.z), lift: Math.max(0.9, S.rear.y - 1.45) }); if (svc.cater && svc.clean) svc.cater.at = 110; }
  }
  // ---- מים ושירותים, מאחורי הכנף: צר־גוף — שירותים משמאל ומים מימין; רחב־גוף — שניהם משמאל (מימין מעמיס המטען); מטען — שניהם מימין ----
  {
    const z0 = rowAft(xA, VEH.water.L, VEH.water.W) + 0.5, two = wide || E.nose, sg = E.cargo ? 1 : -1, cl = R + 1.5 + VEH.lav.L / 2, cw = R + 1.5 + VEH.water.L / 2;
    const zw = two ? z0 + 3.3 : z0, sw = two ? sg : 1, sl = two ? sg : -1;
    add('lav', { kind: 'lav', at: 34, dur: 32, ...aft(sl, xA, cl, z0), panel: { x: ox + sl * R * 0.7, z: oz + z0, y: S.I.zb + 0.35 } });
    if (!E.nowater) add('water', { kind: 'water', at: 24, dur: 30, ...aft(sw, xA, cw, zw), panel: { x: ox + sw * R * 0.8, z: oz + zw, y: S.I.zb + 0.5 } });
  }
  // ---- מעמיס מטען: ברחבי־גוף בדלת הבטן האחורית מימין; במטען — הדלת הגדולה משמאל ----
  if (type === 'AC-CG-01' && s.box) {   // המעמיס הקבוע של העמדה והמכולות שלו: airport/cargo (189). כאן רק השורה בלוח
    add('loader', { kind: 'loader', ext: true, at: 14, dur: 170, n: 5, r: 0, pos: { x: s.box.x + 12.4, z: s.box.z, h: 0.5 * Math.PI }, xl: s.box.x, local: [[s.box.x + 8, s.box.z], [s.box.x + 12.4, s.box.z]] });
  } else if (E.cargo && !E.nose) {       // (המכולות מגיעות לקצה המעמיס מצד שמאל: shared/airfield_ext.js · box)
    const xl = S.H + VEH.loader.W / 2 + 0.2, cx = R + 0.5 + VEH.loader.L / 2, z = S.fh + (lc('stairs') ? 1.95 : big ? 0 : 1.3), q = side(-1, xl, cx, z, 5, lc('stairs') ? 8 : 5);
    // ליד המדרגות החונות אין מקום לפנות צפונה: יוצא ברוורס עד כביש השירות
    if (lc('stairs')) q.out = [{ rev: true, rs: [0, 8, 5, 0], pts: [w(-cx, z), w(-xl, z), [ox - xl, C.ZW], [ox - xl + 9, C.ZW]] }, { pts: [[ox - xl + 9, C.ZW]] }];
    add('loader', { kind: 'loader', at: 14, dur: big ? 170 : 130, n: big ? 5 : 3, ...q, sill: big ? S.I.zb + 0.5 * S.I.fh : S.sill });
  }
  else if (wide && !E.nose) { const xl = R + 11.6; add('loader', { kind: 'loader', at: 14, dur: 140, n: 4, ...aft(1, xl, R + 0.5 + VEH.loader.L / 2, rowAft(xl, VEH.loader.L, VEH.loader.W)), sill: S.sill }); }
  // ---- עמדה מרוחקת: מדרגות לדלת L1, אוטובוס רחבה (יורדים מיד, עולים לפני היציאה) ----
  if (remote && pax && !ga) {
    const d = S.door1, cx = -d.x + 1.07 + VEH.stairs.L / 2, q = lc('stairs');
    if (q) add('stairs', { kind: 'stairs', at: 4, dur: D - 20, long: true, local: [[q.x, q.z], [q.x + 1.4, q.z], [ox - cx - 1.4, oz + d.z], [ox - cx, oz + d.z]], r: 3, pos: { x: ox - cx, z: oz + d.z, h: Math.PI / 2 }, xl: q.x, top: d.y, door: { x: ox + d.x, z: oz + d.z, y: d.y } });
    const bx = s.remote ? -19.85 : -Math.max(13, S.H + 1.95), bz = s.remote ? 1 : -3;         // מחוץ לקצה הכנף. מגיע מהחזית דרומה, וממשיך דרומה אל הכביש
    const bus = { kind: 'bus', pos: { x: ox + bx, z: oz + bz, h: Math.PI }, xl: ox + bx, r: 9, in: [w(bx, bz)], out: [{ pts: [w(bx, bz)] }], ...(s.remote ? { xi: ox + 21.5, in: [w(21.5, zfr), w(bx, zfr), w(bx, bz)] } : null), door: { x: ox + bx + 1.45, z: oz + bz } };
    add('busIn', { ...bus, at: 14, dur: 40, dir: 'in' });
    add('busOut', { ...bus, at: D - 112, dur: 46, dir: 'out' });
  }
  // ---- יחידת חשמל (בעמדות בלי שרוול; בשער — החשמל מהשרוול): ליד האף משמאל ----
  if (remote && !E.nopower && lc('gpu')) { const q = lc('gpu'); add('gpu', { kind: 'gpu', at: 4, dur: D - 54, long: true, local: [[q.x, q.z], [ox - R - 2, q.z]], r: 0, pos: { x: ox - R - 2, z: q.z, h: Math.PI / 2 }, xl: q.x, plug: { x: ox - 0.5, z: oz + nz + 1.6, y: 1.3 } }); }
  // ---- צוות: מיניבוס לפני האף מימין (בעמדות בלי שרוול) ----
  if (remote && !E.nopower) add('crew', { kind: 'crew', at: 120, dur: 34, ...side(1, xF, R + 2.2 + VEH.crew.L / 2, zfr, 4, 4), ...(far ? { xl: ox + xR, in: [...front, w(R + 2.2 + VEH.crew.L / 2, zfr)], out: [{ rev: true, pts: [w(R + 2.2 + VEH.crew.L / 2, zfr), w(xF, zfr), w(xF, zfr - 4)] }, { pts: [w(xF, zfr - 4), w(xF, zs - 9), w(xR, zs)] }] } : null), door: { x: ox + R + 0.2, z: oz + (E.cargo ? S.fh : S.door1.z) } });
  // ---- גורר הדחיפה: מגיע בשורה שלפני האף ומסתובב במקום אל המטוס ----
  const tz = nz - 2.95;
  if (!E.nopush) svc.push = { he: SVC_HE.push, kind: 'push', pos: { x: ox, z: oz + tz, h: Math.PI }, xl: ox + xR, r: 3.5, in: tz + oz < C.zFace + 4.9 ? [...front, w(R + 3.5, zfr), w(R + 3.5, tz), w(3.6, tz)] : [...front, w(3.6, zfr)], off: -nz + 0.45 + VEH.push.L / 2 };

  }
  // ---- תעופה כללית: כלי אחד בכל צד של הגוף, לפני הכנף. נכנסים מלפנים עם החזית דרומה, ויוצאים ברוורס לשורה שלפני האף ----
  function general() {
    const zr = nz - 5.2, half = Math.min(S.H + WL, s.w ? s.w / 2 : 99), tz = nz - 2.95, hf = (sgn) => (sgn > 0 ? s.hr : s.hl) || half;
    if (!E.nopush) svc.push = { he: SVC_HE.push, kind: 'push', pos: { x: ox, z: oz + tz, h: Math.PI }, xl: ox + hf(1), r: 3.5, in: s.hr ? [w(hf(1), zr)] : [w(half, zr), w(3.6, zr)], off: -nz + 0.45 + VEH.push.L / 2 };
    const slot = (sgn, W, Ln) => { const x = sgn * (R + 1.1 + W / 2), z = Math.min(0.6, S.LE(Math.abs(x) + W / 2) - Ln / 2 - 0.9); return { pos: { x: ox + x, z: oz + z, h: Math.PI }, xl: ox + sgn * hf(sgn), r: 4,
      in: [w(sgn * hf(sgn), zr), w(x, zr), w(x, z)], out: [{ rev: true, pts: [w(x, z), w(x, zr), w(x - sgn * 7, zr)] }, { pts: [w(x - sgn * 7, zr), w(sgn * hf(sgn), zr)] }] }; };
    if (type === 'AC-PR-01') {   // מטוס קל: המכלית נעצרת ביניהם, מאחורי הכנף, ויוצאת ברוורס לכביש
      const x = S.H + 1, z = S.TE(S.H) + 4.7, Lf = 7.2;
      add('fuel', { kind: 'fuel', at: 20, dur: 40, scale: Lf / VEH.fuel.L, pos: { x: ox + x, z: oz + z, h: 0 }, xl: ox + x, r: 5, in: [w(x, z)], out: [{ rev: true, rs: [0, 5, 0], pts: [w(x, z), [ox + x, C.lane], [ox + x + 9, C.lane]] }, { pts: [[ox + x + 9, C.lane], [ox + x, C.lane]] }],
        wait: { x: ox + x, z: oz + z + 8, h: 0 }, panel: { x: ox + 1.6, z: oz + S.mainZ, y: S.wingY(1.6) }, reel: { lx: -0.95, lz: 1 } });
      return;
    }
    const q = localsOf(s, C.zFace).find((k) => k.kind === 'gpu');
    if (q) add('gpu', { kind: 'gpu', at: 4, dur: D - 30, long: true, local: [[q.x, q.z], [ox - R - 2, q.z]], r: 0, pos: { x: ox - R - 2, z: q.z, h: Math.PI / 2 }, xl: q.x, plug: { x: ox - 0.3, z: oz + nz + 1.2, y: 0.9 } });
    const f = slot(1, VEH.fuel.W, 7.2);
    add('fuel', { kind: 'fuel', at: 20, dur: 42, scale: 7.2 / VEH.fuel.L, ...f, wait: { x: f.xl, z: oz + zr, h: 0 }, panel: { x: ox + R + 1.4, z: oz + S.LE(R + 1.4) + 0.5, y: S.wingY(R + 1.4) }, reel: { lx: 0, lz: 7.2 / 2 - 0.4 } });
    add('lav', { kind: 'lav', at: 24, dur: 26, ...slot(1, VEH.lav.W, VEH.lav.L), panel: { x: ox + R * 0.7, z: oz + 1.5, y: 0.9 } });
    const van = (name, at, dur) => add(name, { kind: 'crew', at, dur, ...slot(-1, VEH.crew.W, VEH.crew.L), door: { x: ox + S.door1.x, z: oz + S.door1.z } });
    van('clean', 18, 46); van('cater', 90, 34);
  }
  const P = { s, S, D, o: [ox, oz], svc, remote, tail: C.ZW - oz };
  schedule(P, C, D);
  // ---- סדים וקונוסים ----
  P.items = [
    { k: 'chock', x: 0, z: -0.75, h: 0 }, { k: 'chock', x: 0, z: 0.75, h: 0 },
    { k: 'chock', x: E.gx, z: S.mainZ - 0.9, h: 0 }, { k: 'chock', x: -E.gx, z: S.mainZ - 0.9, h: 0 },
    { k: 'cone', x: S.H - 0.5, z: S.LE(S.H) - 0.7, h: 0 }, { k: 'cone', x: -S.H + 0.5, z: S.LE(S.H) - 0.7, h: 0 },
    { k: 'cone', x: 0, z: ga ? nz + S.L + 1.2 : Math.min(nz + S.L + 2.2, C.ZW - oz - 2.2), h: 0 },
    { k: 'cone', x: S.engX, z: S.LE(S.engX) - (E.high ? 3 : 4.2), h: 0 }, { k: 'cone', x: -S.engX, z: S.LE(S.engX) - (E.high ? 3 : 4.2), h: 0 },
  ].map((q) => ({ ...q, x: ox + q.x, z: oz + q.z }));
  // סדר ההנחה של איש הרחבה (074o: סד ימין, קונוס כנף, זנב, כנף שנייה, סד שמאל, מנועים)
  P.place = [2, 4, 6, 5, 3, 8, 7];
  const gapFace = s.zNose - C.zFace;
  P.marshal = { x: ox, z: oz + nz - Math.max(2.5, Math.min(6, gapFace - 1.6)) };
  P.staffDoor = ga && C.booths ? C.booths.reduce((a, b) => (Math.abs(b.x - ox) < Math.abs(a.x - ox) ? b : a)) : { x: ox + 7.5, z: C.zFace + 0.6 };
  return P;
}

// ---------- מה חוסם את מה, והזמנים ----------
/** דגימות מלבנים לאורך קו עם פינות מעוגלות (מקורב: פינות ישרות, עם סיבוב הדרגתי) */
function sweep(kind, scale, pts, r, rev) {
  const V = VEH[kind === 'train' ? 'tug' : kind], out = [], path = filletPath(pts, r, 1.5);
  for (const q of path) out.push(rectOf(q.x, q.z, rev ? q.h + Math.PI : q.h, V.L * scale, V.W));
  return out;
}
const anyHit = (A, B, m) => { for (const a of A) for (const b of B) if (Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) < 26 && polyHit(a, b, m)) return true; return false; };
function schedule(P, C, D) {
  const svc = P.svc, names = Object.keys(svc), M = {};
  for (const n of names) {
    const v = svc[n], sc = v.scale || 1, lane = [v.xl, C.ZW];
    v.at2 = v.at; M[n] = { at: footOf(v.kind, v.pos.x, v.pos.z, v.pos.h, sc), in: v.local ? sweep(v.kind, sc, v.local, v.r, false) : sweep(v.kind, sc, [v.kind === 'bus' && v.xi == null ? [v.xl, C.zFace + 2.6] : [v.xi == null ? v.xl : v.xi, C.ZW], ...v.in], v.r, false), out: [] };
    if (v.local) M[n].out = M[n].in;
    for (const g of v.out || []) { const pts = g.rev ? g.pts : [...g.pts, lane]; if (pts.length > 1) M[n].out.push(...sweep(v.kind, sc, pts, v.r, g.rev)); }
  }
  // b מחכה ל-a (שלפניו בתור) אם a עומד בדרך שלו, אם b עומד במקום של a, או אם b יחסום את היציאה של a
  const ord = names.filter((n) => svc[n].at != null).sort((a, b) => svc[a].at - svc[b].at);
  for (let i = 0; i < ord.length; i++) {
    const b = ord[i], B = M[b]; svc[b].pre = [];
    svc[b].after = names.filter((a) => a !== b && svc[a].long && anyHit(B.at, M[a].in, 0.2));   // נשארים כל הסבב — צריכים להגיע לפניו
    for (let j = 0; j < i; j++) {
      const a = ord[j], A = M[a]; if (svc[a].long) continue;
      if (anyHit(A.at, B.at, 0.2) || anyHit(A.at, B.in, 0.2) || anyHit(B.at, A.out, 0.2)) svc[b].pre.push(a);
    }
  }
  if (svc.push) { const B = M.push; svc.push.pre = ord.filter((a) => anyHit(M[a].at, B.at, 0.2) || anyHit(M[a].at, B.in, 0.2) || anyHit(B.at, M[a].out, 0.2)); }   // הגורר — אחרי כל מי שעומד לו בדרך, ואחרי מי שהוא יחסום
  // הזמנים המתוכננים: לא לפני שמי שלפניו פינה. העמסה ואוטובוס היציאה — נשארים מאוחרים ככל האפשר
  for (const n of ord) { const v = svc[n]; for (const a of v.pre) v.at = Math.max(v.at, svc[a].at + svc[a].dur + 50); v.at = Math.round(v.at); v.end = v.at + v.dur; }
  P.order = ord; P.foot = M;
}

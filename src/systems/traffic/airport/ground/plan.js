// שירותי הקרקע — התוכנית לכל סוג מטוס (קוד טהור, בלי three ובלי מצב).
// מערכת המטוס: גלגל האף = (0,0); ‎+x ימינה (מזרח כשהמטוס חונה, האף צפונה), ‎+z אחורה (דרום); המטוס החונה פונה צפונה.
// מקור: שרטוט הבעלים "סבב הקרקע בשדה" (turbo-city/drawings/2026-11-17/d/fieldsvc.html) — הזמנים בשניות מהעצירה
// (on-block) ומשך העמידה לכל סוג; המשחק הקודם: 074o_S15h_gse (סדר הכלים, הצוות), 074q_S15e_marshal (המכוון),
// 074p_S15i_bags + 074r2_S15bag_belt (המזוודות: 2.2 שנ׳ למזוודה, מסוע ל-NB/MW/CG, ביד לאזוריים), 074r2_S15p_stairs
// (מדרגות ואוטובוס), 074n_S15g_tankers (המכלית), S6A_TYPES (מידות הכלים).
// כל הנתיבים עוקפים את המטוס: הכלים נכנסים לעמדה מכביש השירות שמאחורי הזנבות, דרך "מסדרון" בשולי העמדה (מחוץ לקצה
// הכנף), ופונים אל המטוס רק לפני הכנף (או מאחורי השפה האחורית שלה). יוצאים ברוורס קצר ואז קדימה — כמו ברחבה אמיתית.
import { PLANE_INFO, doorLocal } from '../layout.js';

/** נתוני הכנף והדלתות (quarry/vehicles/planes.js: TYPES — wc מיתר בשורש, sw הסטת הקצה, tc מיתר בקצה, eng/ed המנועים, gear) */
const EXTRA = {
  'AC-NB-01': { wc: 6.4, sw: 9, tc: 1.5, eng: 0.34, ed: 2.6, gx: 3.8, wz: 2.1, dih: 6, rear: 0.89, dwell: 400, belt: true },
  'AC-MW-01': { wc: 9.6, sw: 14.5, tc: 1.9, eng: 0.32, ed: 2.9, gx: 4.9, wz: 2.6, dih: 6, rear: 0.86, dwell: 470, belt: true },
  'AC-RJ-01': { wc: 5.4, sw: 8.2, tc: 1.15, eng: 0.32, ed: 2.15, gx: 2.97, wz: 1.75, dih: 6.5, rear: 0.88, dwell: 340, belt: false },
  'AC-TP-01': { wc: 2.95, sw: 0.75, tc: 1.55, eng: 0.31, ed: 4.1, gx: 4.4, wz: 4.2, dih: 1.6, rear: 0.87, dwell: 340, belt: false, high: true },
  'AC-CG-01': { wc: 10.8, sw: 15.5, tc: 1.8, eng: 0.305, ed: 3.95, gx: 5.5, wz: 2.75, dih: 6.5, rear: 0, dwell: 440, belt: true, cargo: true },
  // r9-planes. tailUp — כמה מטרים של הזנב גבוהים מעל הכלים ; nose — מטען דרך האף (bigload.js): בלי מסוע ועגלות
  'AC-LG-01': { wc: 12.2, sw: 18.8, tc: 2.1, eng: 0.62, ed: 3.1, gx: 5.5, wz: 3.35, dih: 7, rear: 0.84, dwell: 500, belt: true, tailUp: 8, small: true },
  'AC-HC-01': { wc: 11.4, sw: 12.5, tc: 3.4, eng: 0.31, ed: 2.9, gx: 3.35, wz: 7.6, dih: -3.2, rear: 0, dwell: 460, belt: false, cargo: true, high: true, nose: true, tailUp: 9 },
  'AC-QJ-01': { wc: 5.7, sw: 7.6, tc: 1.35, eng: 0.33, ed: 2.35, gx: 3.35, wz: 1.85, dih: 5.5, rear: 0.88, dwell: 350, belt: false, small: true },
  'AC-XW-01': { wc: 10.4, sw: 16.2, tc: 1.9, eng: 0.325, ed: 3.65, gx: 5.2, wz: 2.75, dih: 6, rear: 0.87, dwell: 470, belt: true, small: true },
  'AC-XG-01': { wc: 11.6, sw: 16.6, tc: 2.55, eng: 0.315, ed: 4.55, gx: 5.6, wz: 3.35, dih: 6.5, rear: 0.86, dwell: 500, belt: true, small: true, tailUp: 8 },
  'AC-TB-01': { wc: 2.6, sw: 0.5, tc: 1.65, eng: 0.29, ed: 3.92, gx: 2.05, wz: 4.1, dih: 1.2, rear: 0, dwell: 330, belt: false, cargo: true, high: true, small: true },
  // r10-ga: תעופה כללית. eng/ed בסילון — המנועים שעל הגוף מאחור ; במטוס הקל — המדחף שבאף
  'AC-BJ-01': { wc: 4, sw: 5, tc: 1.25, eng: 0.195, ed: 1.24, gx: 1.35, wz: 1.22, dih: 4, rear: 0, dwell: 220, belt: false, small: true, ga: true },
  'AC-PR-01': { wc: 1.63, sw: 0.16, tc: 1.12, eng: 0, ed: 1.93, gx: 1.27, wz: 2.1, dih: 1.7, rear: 0, dwell: 150, belt: false, high: true, small: true, ga: true },
};
/** רוחב העמדה לפי הסוג שלה (layout: C 43, E 67; המרוחקות — 36 בין מרכזים) */
const STAND_W = { C: 43, E: 67, R: 36 };

/** מידות הכלים (מטרים; S6A_TYPES של המשחק הקודם, בלי ההגדלה ×1.125) */
export const VEH = {
  tug: { L: 3.0, W: 1.5, H: 1.9, v: 6.5 },        // טרקטור מזוודות (BT)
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

/**
 * התוכנית של סבב אחד בעמדה s (מטוס מסוג type): מיקומי הכלים, הנתיבים (נקודות עולם + רדיוסים), והזמנים.
 * ctx: { ZR (כביש השירות, z עולם), gate {x,z} (יציאת חניון הכלים), bagDoor {x,z} (דלת הכבודה בטרמינל), busStop {x,z}, eastX, zFace }
 * מחזיר { shape, o:[ox,oz], items:[…], svc:{ name: {...} } }
 */
export function planFor(s, type, oz, C) {
  const S = shapeOf(type), E = S.E;
  const ox = s.x;
  const W = STAND_W[s.id[0] === 'R' ? 'R' : s.cls] || 43;
  const xc = W / 2 - 1.5;                                  // המסדרון (ימין +xc, שמאל ‎-xc)
  const w = (lx, lz) => [ox + lx, oz + lz];
  const tail = C.ZR - oz;                                  // כביש השירות במערכת המטוס
  const remote = !s.bridge;
  const svc = {};
  // דרך הכביש: מיציאת החניון (מערב) אל x של העמדה
  const fromGate = (lx) => [[C.gate.x, C.ZR], [ox + lx, C.ZR]];
  const toGate = (lx) => [[ox + lx, C.ZR], [C.gate.x - 6, C.ZR]];
  const nz = S.nz;
  const zfr = nz - 4;                                      // שורת הגישה שלפני האף

  // ---- מסוע (NB/MW/CG): בניצב לגוף, הראש בדלת הבטן הקדמית ----
  if (E.belt) {
    const cx = S.R + 0.4 + VEH.belt.L / 2, z = S.fh;
    svc.belt = {
      kind: 'belt', at: 6, end: S.dwell - 16, pos: { x: ox + cx, z: oz + z, h: 1.5 * Math.PI },
      arrive: { pts: [...fromGate(xc), w(xc, z), w(cx, z)], r: 5 },
      leave: [{ rev: true, pts: [w(cx, z), w(xc, z), w(xc, z - 6)], r: 5 }, { pts: [w(xc, z - 6), w(xc, tail), ...toGate(xc).slice(1)], r: 5 }],
      sill: S.sill,
    };
  }
  // ---- רכבת מזוודות: טרקטור + 2 עגלות, במקביל לגוף ליד רגל המסוע (או ליד הדלת — העמסה ביד באזוריים) ----
  if (!E.nose) {
    const xt = E.belt ? S.R + 9.6 : S.R + 4.6, zt = E.belt ? S.fh + 4.2 : S.fh + 5.6;
    const arrive = (startPts) => ({ pts: [...startPts, w(xc, tail), w(xc, zfr), w(xt, zfr), w(xt, zt)], r: 3.5 });
    const out = (endPts) => [w(xt, zt), w(xt, zt + 5), w(xc, zt + 5), w(xc, tail), ...endPts];
    const door = [[C.bagDoor.x, C.ZR], [C.bagDoor.x, C.bagDoor.z]];
    const doorIn = [[C.bagDoor.x, C.bagDoor.z], [C.bagDoor.x, C.ZR]];
    const pos = { x: ox + xt, z: oz + zt, h: Math.PI };
    const hand = !E.belt;
    const hold = { x: ox + S.R + 0.2, z: oz + S.fh, y: S.sill - 0.2 };  // לאן המזוודות עולות (ביד)
    // פריקה 20–130, העמסה 230–370 (לפי NB; בסוגים אחרים — יחסית לעמידה)
    const k = S.dwell / 400;
    // wait — איפה השחקן מחכה למטוס שעוד בדרך: במסדרון שמחוץ לכנף (על העמדה עצמה המטוס עצר לפניו ולא נכנס)
    svc.unload = { kind: 'train', wait: { x: ox + xc, z: oz + zfr, h: 0 }, at: 20, end: Math.round(130 * Math.min(1, k)), pos, hand, hold,
      arrive: arrive(fromGate(xc)), leave: [{ pts: out(door), r: 5 }], toDoor: true };
    svc.load = { kind: 'train', at: Math.round(S.dwell - 170 * Math.min(1, k)), end: S.dwell - 30, pos, hand, hold,
      arrive: arrive(doorIn), leave: [{ pts: out(toGate(xc).slice(1)), r: 5 }], fromDoor: true };
  }
  // ---- מכלית דלק: מול השפה הקדמית של הכנף הימנית, מחוץ למנוע; צינור לפתח התדלוק ----
  {
    const small = type === 'AC-TP-01' || type === 'AC-RJ-01' || !!E.small;
    const Lf = small ? 8 : VEH.fuel.L;
    let xi = Math.max(S.engOuter + (E.high ? 2.2 : 1.5), S.R + 6);
    let cx = xi + Lf / 2;
    if (cx + Lf / 2 > xc - 1.7) { cx = xc - 1.7 - Lf / 2; xi = cx - Lf / 2; }
    const zr = Math.min(S.LE(xi), S.LE(xi + Lf)) - 1.9;
    const px = xi + 0.3, pz = S.LE(px) + Math.min(1.6, (S.TE(px) - S.LE(px)) * 0.4);
    // 100–170 בשרטוט; מוזז ל-135–205 כדי שלא ייפגש עם רכבת הפריקה שיוצאת דרך השורה הזאת
    svc.fuel = { kind: 'fuel', wait: { x: ox + xc, z: oz + zr + 9, h: 0 }, at: 135, end: 205, scale: Lf / VEH.fuel.L, pos: { x: ox + cx, z: oz + zr, h: 1.5 * Math.PI },
      arrive: { pts: [...fromGate(xc), w(xc, zr), w(cx, zr)], r: 5 },
      leave: [{ rev: true, pts: [w(cx, zr), w(xc, zr), w(xc, zr - 6)], r: 5 }, { pts: [w(xc, zr - 6), w(xc, tail), ...toGate(xc).slice(1)], r: 5 }],
      panel: { x: ox + px, z: oz + pz, y: Math.max(1.2, S.wingY(px) - 0.15) },
      reel: { lx: -0.95, lz: -Lf / 2 + 2.4 } };           // במערכת המכלית: צד שמאל (דרום כשהיא פונה מערבה — אל הכנף)
  }
  // ---- קייטרינג (לא במטען): הדלת האחורית בצד שמאל, בניצב לגוף, התא מתרומם עד הסף ----
  if (S.rear) {
    const zd = S.rear.z, xa = S.R + 11, cx = -(S.R + 0.9 + 4.6);
    svc.cater = { kind: 'cater', at: 30, end: 160, pos: { x: ox + cx, z: oz + zd, h: 0.5 * Math.PI },
      arrive: { pts: [...fromGate(-xa), w(-xa, zd), w(cx, zd)], r: 5 },
      leave: [{ rev: true, pts: [w(cx, zd), w(-xa, zd), w(-xa, zd - 2.5)], r: 5 }, { pts: [w(-xa, zd - 2.5), w(-xa, tail), ...toGate(-xa).slice(1)], r: 5 }],
      lift: Math.max(1.1, S.rear.y - 1.55) };              // לפחות מעל תא הנהג (כדי שהתא יוכל להישלף קדימה)
  }
  // ---- עמדה מרוחקת: מדרגות לדלת L1, אוטובוס רחבה (הגעה 8–63, יציאה dwell-120…dwell-60) ----
  if (remote && !E.cargo) {
    const d = S.door1, cx = d.x - 1.07 - VEH.stairs.L / 2;
    svc.stairs = { kind: 'stairs', at: 4, end: S.dwell - 8, pos: { x: ox + cx, z: oz + d.z, h: 0.5 * Math.PI },
      arrive: { pts: [...fromGate(-xc), w(-xc, d.z), w(cx, d.z)], r: 5 },
      leave: [{ rev: true, pts: [w(cx, d.z), w(-xc, d.z), w(-xc, d.z - 5)], r: 5 }, { pts: [w(-xc, d.z - 5), w(-xc, tail), ...toGate(-xc).slice(1)], r: 5 }],
      top: d.y, door: { x: ox + d.x, z: oz + d.z, y: d.y } };
    const bx = -Math.max(13, S.H + 2.6), bz = -3;          // מחוץ לקצה הכנף (האוטובוס יוצא דרומה לאורך הכנף)
    const bus = (at, end, dir) => ({ kind: 'bus', at, end, dir, pos: { x: ox + bx, z: oz + bz, h: Math.PI },
      arrive: { pts: [[C.busStop.x, C.busStop.z], [ox + bx, C.busStop.z], w(bx, bz)], r: 5 },
      leave: [{ pts: [w(bx, bz), [ox + bx, C.ZR], [C.eastX, C.ZR], [C.eastX, C.busStop.z], [C.busStop.x, C.busStop.z]], r: 5 }],
      door: { x: ox + bx + 1.45, z: oz + bz } });
    svc.busIn = bus(8, 63, 'in');
    svc.busOut = bus(S.dwell - 120, S.dwell - 60, 'out');
  }
  // ---- יחידת חשמל (בעמדות בלי שרוול; בשער — החשמל מהשרוול): ליד האף מימין ----
  if (remote) {
    const cx = S.R + 2.4, z = nz + 0.6;
    svc.gpu = { kind: 'gpu', at: 4, end: S.dwell - 50, pos: { x: ox + cx, z: oz + z, h: 1.5 * Math.PI },
      arrive: { pts: [...fromGate(xc), w(xc, z), w(cx, z)], r: 4 },
      leave: [{ rev: true, pts: [w(cx, z), w(xc, z), w(xc, z - 5)], r: 5 }, { pts: [w(xc, z - 5), w(xc, tail), ...toGate(xc).slice(1)], r: 5 }],
      plug: { x: ox + 0.5, z: oz + nz + 1.6, y: 1.3 } };
  }
  // ---- גורר הדחיפה: מגיע בשורה שלפני האף ומסתובב במקום אל המטוס ----
  {
    const tz = nz - 2.95;
    svc.push = { kind: 'push', pos: { x: ox, z: oz + tz, h: Math.PI },
      arrive: { pts: [...fromGate(xc), w(xc, tz), w(3.6, tz)], r: 3.5 }, off: -nz + 0.45 + VEH.push.L / 2 };
  }
  // ---- סדים וקונוסים ----
  const items = [
    { k: 'chock', x: 0, z: -0.75, h: 0 }, { k: 'chock', x: 0, z: 0.75, h: 0 },
    { k: 'chock', x: E.gx, z: S.mainZ - 0.9, h: 0 }, { k: 'chock', x: -E.gx, z: S.mainZ - 0.9, h: 0 },
    { k: 'cone', x: S.H + 0.7, z: S.LE(S.H) + 0.6, h: 0 }, { k: 'cone', x: -S.H - 0.7, z: S.LE(S.H) + 0.6, h: 0 },
    { k: 'cone', x: 0, z: nz + S.L + 2.2, h: 0 },
    { k: 'cone', x: S.engX, z: S.LE(S.engX) - (E.high ? 3 : 4.2), h: 0 }, { k: 'cone', x: -S.engX, z: S.LE(S.engX) - (E.high ? 3 : 4.2), h: 0 },
  ].map((q) => ({ ...q, x: ox + q.x, z: oz + q.z }));
  // סדר ההנחה של איש הרחבה (074o: סד ימין, קונוס כנף, זנב, כנף שנייה, סד שמאל, מנועים)
  const order = [2, 4, 6, 5, 3, 8, 7];
  // המכוון: לפני האף, על קו האמצע (בין האף לחזית — לפי המקום)
  const gapFace = s.zNose - C.zFace;
  const marshal = { x: ox, z: oz + nz - Math.max(2.5, Math.min(6, gapFace - 1.6)) };
  const staffDoor = { x: ox + 7.5, z: C.zFace + 0.6 };
  return { S, o: [ox, oz], svc, items, order, marshal, staffDoor, xc, tail, remote };
}


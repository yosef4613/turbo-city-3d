// הנמל — הפריסה (מטרים, y למעלה; heading 0 = ‎-Z). קבועים ומסלולים בלבד, בלי THREE — גם לבדיקות ב-node.
// המסמך: docs/v2/r5-port.md

export const LEN40 = 12.19, LEN20 = 6.06, BOX_H = 2.59, BOX_W = 2.44;
export const COLORS = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A', '#F5B700', '#6E1F2B', '#2AA6B8', '#8E979F', '#E9DFC8', '#3E5E8E', '#F1F3F2'];
// הצבע של כל חברה (אינדקס ב-COLORS), לפי הסדר של OWNERS. מכולת קירור — לבנה (WHITE_CI)
export const OWN_CI = [4, 9, 3, 2, 0], WHITE_CI = 10;
// קידומות בעלים אמיתיות למראה ("ACT_OWNERS" במשחק הקודם, part 040) — כאן קידומות בדיוניות של חברות המטען של העיר: טורבו, בוקסליין, קרייטווי, פליקרגו, סוויפטפאק
export const OWNERS = ['TCBU', 'BXLU', 'CRWU', 'PLCU', 'SWPU'];

// סוגי המכולות (הדגמים — boxes.js): רגילה, קירור, גג פתוח, מכל (20 בלבד). SHAPES — הצורות לפי הסדר [סוג, אורך]
export const SHAPES = [['dry', LEN40], ['dry', LEN20], ['reefer', LEN40], ['reefer', LEN20], ['open', LEN40], ['open', LEN20], ['tank', LEN20]];
export const shapeOf = (ty, len) => (ty === 'tank' ? 6 : (ty === 'reefer' ? 2 : ty === 'open' ? 4 : 0) + (len > 9 ? 0 : 1));
/** הסוג לפי המספר הסידורי (בלי לצרוך אקראיות מהסימולציה) */
export function typeFor(id, len) {
  const h = (Math.imul(id, 2654435761) >>> 0) % 100;
  return len > 9 ? (h < 68 ? 'dry' : h < 88 ? 'reefer' : 'open') : (h < 62 ? 'dry' : h < 75 ? 'reefer' : h < 87 ? 'open' : 'tank');
}

export const CENTER = { x: 1250, z: 2790 };
// עגורני הרציף: נתיב עצירה מתחתיהם, ונתיב עוקף
export const LANE_STOP = 1205.6, LANE_PASS = 1210.4, LANE_IN = 1222.5, LANE_OUT = 1241.5, LANE_BACK = 1215;
// הערימה החיה
export const ROWS = [1227.6, 1230.5, 1233.4, 1236.3];
export const BAYS = 12, BAY_Z = 2618, BAY_D = 12.8, TIERS = 4;
export const bayZ = (b) => BAY_Z + b * BAY_D;
export const RTG = { cx: 1232, span: 26, h: 17.5, travel: 13.6 };
export const RTG_ZONE = [[0, 3], [4, 7], [8, 11]];
// הגושים הקבועים של world.json שכאן הוחלפו בערימה החיה (city/portquay.js LIVE_YARD) — גם לא קיר בלתי נראה לרכבים (vehicles)
export const inLiveStack = (x, z) => x > 1217 && x < 1251 && z > 2600 && z < 2778;
export const STACK_POLY = [[1226.2, 2612], [1237.7, 2612], [1237.7, 2765], [1226.2, 2765]];
// מסוף הרכבת
export const RAIL_LANE = 6.3, RAIL_BUF = [9.7, 12.6], RAIL_H = 15;

// מסלול עם פינות מעוגלות: [[x,z]…] ורדיוס → נקודות
export function rounded(pts, r, closed = false) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (!closed && (i === 0 || i === n - 1)) { out.push(p.slice()); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const cos = ua[0] * ub[0] + ua[1] * ub[1];
    if (cos < -0.999) { out.push(p.slice()); continue; }
    const half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
    const t = Math.min((p[2] || r) / Math.tan(half), la * 0.49, lb * 0.49);
    const A = [p[0] + ua[0] * t, p[1] + ua[1] * t], B = [p[0] + ub[0] * t, p[1] + ub[1] * t];
    const N = 7;
    for (let k = 0; k <= N; k++) { // בזייה ריבועית — קרובה לקשת ורציפה בכיוון
      const u = k / N, v = 1 - u;
      out.push([v * v * A[0] + 2 * v * u * p[0] + u * u * B[0], v * v * A[1] + 2 * v * u * p[1] + u * u * B[1]]);
    }
  }
  return out;
}
export function makeRoute(pts, r = 6, closed = false) {
  const p = rounded(pts, r, closed);
  if (closed) p.push(p[0].slice());
  const cs = [0];
  for (let i = 1; i < p.length; i++) cs.push(cs[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, cs, L: cs[cs.length - 1] };
}
export function at(R, s, out) {
  const cs = R.cs, p = R.p;
  s = s < 0 ? 0 : s > R.L ? R.L : s;
  let lo = 0, hi = cs.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cs[m] <= s) lo = m; else hi = m; }
  const a = p[lo], b = p[hi], d = cs[hi] - cs[lo] || 1, t = (s - cs[lo]) / d;
  out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
  out.h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  return out;
}
// ה-s הקרוב ביותר לנקודה, בטווח [s0, s1]
export function nearS(R, x, z, s0 = 0, s1 = R.L) {
  let best = s0, bd = 1e18;
  for (let i = 1; i < R.p.length; i++) {
    if (R.cs[i] < s0 || R.cs[i - 1] > s1) continue;
    const a = R.p[i - 1], b = R.p[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const d = (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2;
    if (d < bd) { bd = d; best = R.cs[i - 1] + t * Math.sqrt(l2); }
  }
  return Math.max(s0, Math.min(s1, best));
}

const Z0 = 2603, Z1 = 2782.5, ZO = 3035.5, ZB = 3031;
// הלולאה הקצרה: מתחת לעגורני הרציף דרומה, וחזרה צפונה בתוך מנופי החצר. מתחילה ונגמרת באותה נקודה (הפינה הצפונית)
export function loopRoute() {
  const mx = (LANE_PASS + LANE_IN) / 2;
  return makeRoute([[mx, Z0], [LANE_PASS, Z0], [LANE_PASS, Z1], [LANE_IN, Z1], [LANE_IN, Z0], [mx, Z0]], 6);
}
// הדרך לרכבת: מתחת לעגורנים, דרומה לאורך הרציף, חוצה את רחוב הרציף, מסביב לסוף המסילה, מתחת לעגורן הרכבת, וחזרה
export function railRoute(term) {
  const mx = (LANE_PASS + LANE_IN) / 2, zl = term.z + RAIL_LANE, zr = term.z + 18.4;
  return makeRoute([[mx, Z0], [LANE_PASS, Z0], [LANE_PASS, ZO], [1396, ZO], [1396, zl], [1253, zl], [1253, zr], [1401, zr], [1401, ZB], [LANE_BACK, ZB], [LANE_BACK, Z1 + 2], [LANE_IN, Z1 - 8], [LANE_IN, Z0], [mx, Z0]], 6);
}
// משאיות הכביש בתוך הנמל: מרחוב הרציף, מערבה, צפונה בנתיב היציאה של הערימה, ומזרחה בחזרה לרחוב
export const GATE_IN = { x: 1300, z: 2767.5 }, GATE_OUT = { x: 1300, z: 2597.5 };
export function truckRoute(inPose, outPose, r = 9) {
  return makeRoute([[inPose.x, inPose.z + 9], [inPose.x, GATE_IN.z, r - 1], [LANE_OUT, GATE_IN.z, r], [LANE_OUT, GATE_OUT.z, r], [outPose.x, GATE_OUT.z, r - 1], [outPose.x, GATE_OUT.z + 14]], 8);
}
export const CROSS = { x0: 1286, x1: 1314, z: 3033 }; // החצייה של רחוב הרציף

// החצר הדרומית (r7-port): לולאה קצרה מרחוב הרציף — מכליות (עמדת מילוי) ומובילי רכבים (מגרש הרכבים מספינת הרכבים)
export const SOUTH = { zin: 2974, zout: 2987, x0: 1242, fuel: { x: 1262, z: 2974 }, cars: { x: 1262, z: 2987 } };
// השערים של המשאיות: ביתן, מחסום ושלט. dir — כיוון הנסיעה על x ‏(‎-1 נכנסים, 1 יוצאים); hw — חצי רוחב הנתיב
export const GATES = [
  { id: 'in', x: 1285, z: GATE_IN.z, dir: -1, hw: 3.4 }, { id: 'out', x: 1285, z: GATE_OUT.z, dir: 1, hw: 3.4 },
  { id: 's_in', x: 1285, z: SOUTH.zin, dir: -1, hw: 3.2 }, { id: 's_out', x: 1285, z: SOUTH.zout, dir: 1, hw: 3.2 },
];
// הלולאה הדרומית: נכנסים מערבה ב-zin, פונים שמאלה פעמיים, ויוצאים מזרחה ב-zout
export function southRoute(i, o) { const S = SOUTH; return makeRoute([[i.x, S.zin + 18], [i.x, S.zin, 7.5], [S.x0, S.zin, 6.2], [S.x0, S.zout, 6.2], [o.x, S.zout, 7.5], [o.x, S.zout + 14]], 7); }

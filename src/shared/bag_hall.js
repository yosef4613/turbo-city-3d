// אולם מיון המזוודות בטרמינל — המפה בלבד (נתונים, בלי three ובלי מצב). משותף לשתי מערכות:
//   city/airport/terminal/baghall — בונה לפיה את האולם ומצייר את המזוודות; traffic/airport/ground/bags.js — מסיע לפיה את הרכבות.
// צירים: של הטרמינל מבפנים (terminal/plan.js) — x מזרחה, z דרומה, y מעל הרצפה; הראשית בדלת הראשית. עולם = (OX + x, G + y, OZ + z).
// האולם יושב בדיוק במקומו בעולם, ולכן רכבת שיוצאת ממנו ממשיכה לרחבה באותו נתיב.

export const HALLBOX = { x0: -207.3, x1: -150.3, z0: 0.4, z1: 24.3, h: 7.6 };      // האולם הגדול
export const ANNEX = { x0: -207.3, x1: -174.2, z0: 24.3, z1: 33.4 };               // פריקת הנחיתות
export const RAMP = { x0: -207.3, x1: -196.6, z0: 33.4, z1: 51.8, h: 5.2 };        // המסדרון לרחבה
/** הדלתות: land — מאולם הצ'ק-אין, air — מהטיילת, apron — לרחבה */
export const DOORS = {
  land: { x: -150, z: 3.4, w: 1.8, h: 2.4, axis: 'x' },
  air: { x: -190.7, z: 33.5, w: 1.8, h: 2.4, axis: 'z' },
  apron: { x: -202, z: 52, w: 6.4, h: 4.2, axis: 'z' },
};
/** הנתיבים: in — צפונה מהדלת, north — מזרחה מתחת למסוע המיון, out — דרומה אל הדלת, back — מערבה, annex — פריקה ; wait — ברחבה, ליד הדלת: התור לפריקה */
export const LANE = { wait: -208.8, in: -203.9, out: -200.1, north: 2.0, back: 21.0, annex: 26.4 };

// ---------- המפרצים: 11, והקצאה לפי טיסה. לכל שער וחנייה יש מפרץ בית; עמדה בלי מפרץ בית (המרוחקות במערב), או שמפרץ הבית שלה
// תפוס, מקבלת מפרץ פנוי (ground/bags.js · bayFor). השלט מראה את העמדה, הטיסה והיעד של מי שנטען בו עכשיו ----------
export const BAY_X0 = -196.5, BAY_P = 3.8, BAY_TUG = 15.2;     // x של הרכבת הראשונה, המרחק ביניהן, z של הטרקטור העומד
export const CHUTE_DX = 2.1;                                   // המגלשה — מזרחית לרכבת
export const BAY_IDS = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'R1', 'R2', 'R3'];
export const BAYS = BAY_IDS.map((id, k) => ({ id, k, x: BAY_X0 + k * BAY_P, chute: BAY_X0 + k * BAY_P + CHUTE_DX, name: id[0] === 'G' ? 'שער ' + id.slice(1) : 'חנייה ' + (20 + +id.slice(1)) }));
/** מפרץ הבית של עמדה, או null */
export const bayOf = (standId) => BAYS.find((b) => b.id === standId) || null;

// ---------- המסועים ----------
export const BELT = { v: 0.9, fast: 3, chute: 2.2, roll: 0.7, low: 1.0, high: 3.3, w: 0.95 };
export const TRUNK = { x: -153.2, zIn: 22.6, zUp: 15, zTop: 6.6, zSort: 3.6, end: -195.6 };   // x של הקטע צפונה; תחילת העלייה וסופה; מסוע המיון
export const XRAY = { z0: 18.0, z1: 20.6 };
export const ROLL = { z0: 8.9, z1: 13.7, pitch: 0.74 };         // הגלילים שלצד העגלות: תור של מזוודות
const T = TRUNK, Y = BELT;
/** קו המזוודה במפרץ k: [x, y, z] — מהקיר, דרך השיקוף, למעלה, לאורך מסוע המיון, במגלשה ועד סוף הגלילים */
export const bayLine = (k) => { const c = BAYS[k].chute; return [[HALLBOX.x1, Y.low, T.zIn], [T.x, Y.low, T.zIn], [T.x, Y.low, T.zUp], [T.x, Y.high, T.zTop], [T.x, Y.high, T.zSort], [c, Y.high, T.zSort], [c, Y.high - 0.1, T.zSort + 0.8], [c, Y.low, ROLL.z0 - 0.3], [c, Y.low - 0.02, ROLL.z1]]; };
const SPEED = [Y.v, Y.v, Y.v, Y.v, Y.v, Y.chute, Y.chute, Y.roll];
const TAG = ['in', 'xray', 'up', 'up', 'sort', 'chute', 'chute', 'roll'];
/** הקו עם זמנים: [{x,y,z,t}], T — הזמן מהקיר עד סוף הגלילים */
export const LINES = BAYS.map((b) => {
  const P = bayLine(b.k); let t = 0;
  const pts = P.map((p, i) => { if (i) t += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]) / SPEED[i - 1]; return { x: p[0], y: p[1], z: p[2], t }; });
  return { pts, T: t, roll: pts[7].t };                       // roll — מתי מגיעה אל הגלילים
});
/** המקום של מזוודה t שניות אחרי שעברה את הקיר → {x, y, z, a (כיוון, 0 צפונה), up (שיפוע), part} */
export function bagAt(k, t, out = {}) {
  const P = LINES[k].pts; let i = 0;
  while (i < P.length - 2 && t > P[i + 1].t) i++;
  const a = P[i], b = P[i + 1], u = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-6, b.t - a.t))), dx = b.x - a.x, dz = b.z - a.z;
  out.x = a.x + dx * u; out.y = a.y + (b.y - a.y) * u; out.z = a.z + dz * u;
  out.a = Math.atan2(dx, -dz); out.up = Math.atan2(b.y - a.y, Math.hypot(dx, dz)); out.part = TAG[i];
  return out;
}
/** כמה שניות מהדלפק (x מקומי) ועד שהמזוודה נכנסת לאולם, במסוע המהיר שמאחורי הקיר */
export const counterSec = (x) => 4 + Math.max(0, x - HALLBOX.x1) / BELT.fast;

// ---------- פריקת הנחיתות: המסוע, ושלושת הפתחים שיורדים לסרטים 1–3 ----------
export const INB = { z: 28.7, x0: -192.4, x1: -175.6, dips: [-181, -178.6, -176.2], zEnd: 32.6, stop: -180.2 };   // stop — x של הטרקטור בפריקה
const inbLine = (d) => [[INB.stop - 5.4, Y.low, INB.z], [INB.dips[d], Y.low, INB.z], [INB.dips[d], Y.low - 0.1, INB.z + 0.7], [INB.dips[d], -0.9, INB.zEnd]];
/** מזוודה נכנסת, t שניות אחרי שהונחה על המסוע; null — כבר ירדה */
export function inbAt(d, t, out = {}) {
  const P = inbLine(d); let s = t * Y.v;
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (s <= l) { const u = s / l, dx = b[0] - a[0], dz = b[2] - a[2]; out.x = a[0] + dx * u; out.y = a[1] + (b[1] - a[1]) * u; out.z = a[2] + dz * u; out.a = Math.atan2(dx, -dz); out.up = Math.atan2(b[1] - a[1], Math.hypot(dx, dz)); out.part = 'inb'; return out; }
    s -= l;
  }
  return null;
}
export const inbSec = (d) => { const P = inbLine(d); let s = 0; for (let i = 0; i + 1 < P.length; i++) s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]); return s / Y.v; };
/** הסרט של השער (כמו arrivals/plan.js · beltOfGate) → הפתח 0–2 */
export const dipOfGate = (g) => (g <= 3 ? 0 : g <= 5 ? 1 : 2);

// ---------- הנתיבים של הרכבות (נקודות מקומיות) ----------
/** מהדלת אל המפרץ: צפונה, מזרחה מתחת למסוע, ודרומה אל תוך המפרץ */
export const pathToBay = (k) => [[LANE.in, 52], [LANE.in, LANE.north], [BAYS[k].x, LANE.north], [BAYS[k].x, BAY_TUG]];
/** מהמפרץ החוצה */
export const pathFromBay = (k) => [[BAYS[k].x, BAY_TUG], [BAYS[k].x, LANE.back], [LANE.out, LANE.back], [LANE.out, 52]];
/** רכבת מהמטוס: פנימה לפריקה, וממנה החוצה */
export const pathToInb = () => [[LANE.in, 52], [LANE.in, LANE.annex], [INB.stop, LANE.annex]];
export const pathFromInb = () => [[INB.stop, LANE.annex], [INB.dips[2], LANE.annex], [INB.dips[2], LANE.back], [LANE.out, LANE.back], [LANE.out, 52]];

/** בתוך האולם? (מקומי) */
export const inHall = (x, z, m = 0) => [HALLBOX, ANNEX, RAMP].some((r) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m);

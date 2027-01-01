// הטרמינל מבפנים — שלב 2: צד הנחיתה. מפלס הנחיתות מתחת לאולם (y = LOWER_Y), ושתי מדרגות נעות שמחברות אותו לאולם.
// קוד טהור (בלי three). אותה מערכת צירים מקומית של plan.js (מקור בדלת הראשית, x מזרחה, z דרומה אל הרחבה).
//
// מה נלקח מהמשחק הקודם (docs/old_game/05_terminal.md, ‏074x_S15j_terminal · S15J_L, ‏074zx_terminal · TMNL.G):
//   · סדר הנוסע הנוחת: שרוול ← ביקורת גבולות ← סרט המזוודות ← מכס ← יציאה D5 ("יציאה — נחיתות") ← נקודות המפגש (MT0–MT3)
//   · ביקורת גבולות: 4 תאי דרכונים, 4 מ' בין תא לתא (items k:'booth' x 7252/7292/7332/7372), הנוסע עומד 3–5 שניות בתא;
//     4 שערים אוטומטיים (egate) ו-4 נתיבי תור (xlane)
//   · אולם הכבודה: 3 סרטים (TMNL.G.carousels, ‏cx 7462/7582/7702 — 12 מ' בין סרט לסרט), לוח לכל סרט עם 3 שורות וסטטוסים
//     "בקרוב" / "בדרך לסרט" / "על הסרט" / "הסתיים" (TMNL_ST), ו"אין טיסה כרגע" כשריק (tmnlBoardRows)
//   · מכס: שני נתיבים — "אין מה להצהיר" (ירוק) / "יש מה להצהיר" (אדום); 1 מכל 7 נוסעים נעצר בנתיב האדום 8 שניות
//     (‎(base+i)%7===3 ב-s15jPlanBuild)
//   · אבידות ומציאות בקצה הסרטים, שירותים בקצה אולם הכבודה, חדר צוות + תדריך (12×9.8 מ', שולחן תדריך אליפטי, לוקרים)
//     וחדר עובדים ואוכל (מטבחון, לוקרים) — items k:'crewroom','briefing','canteen','lockers'
// מה חדש ב-3D: מפלס שלם מתחת לאולם (במשחק הישן — אגף TW באותו מפלס), מדרגות נעות, מזוודות שנעות באמת על הסרטים,
// נוסעים שלוקחים מזוודה והולכים איתה, עגלות, ויציאה לתחנת המוניות שבחוץ (עבודת המונית).
import { LOWER_Y } from '../walker.js';

export { LOWER_Y };
export const LOW = { x0: 20, x1: 176, z0: 2, z1: 50, h: 5.6 };   // מפלס הנחיתות: גבולות ותקרה (מעל הרצפה)
export const ZB = 18;            // הקיר בין צד המטוסים (ביקורת, כבודה, מכס) לאולם היוצאים (צפון)
export const XBC = 64;           // קו ביקורת הגבולות
export const XBAG = 72;          // תחילת אולם הכבודה
export const XCUS = 150;         // קיר המכס
export const XCDIV = 163;        // המחיצה בין הנתיב הירוק לאדום
export const ZPRE = 44;          // רצועת "לפני המכס" (z 44–50) — הכניסה לשני הנתיבים

// ---------- סטטוסי לוח הסרט (TMNL_ST מהמשחק הקודם) ----------
export const BELT_ST = {
  soon: { he: 'בקרוב', c: '#ffd25a' },
  way: { he: 'בדרך לסרט', c: '#8fd0ff' },
  belt: { he: 'על הסרט', c: '#57d27a' },
  done: { he: 'הסתיים', c: '#9aa3ad' },
};
// תזמון (דקות משחק מהנחיתה): עד הנחיתה "בקרוב"; 0–8 "בדרך לסרט"; 8–38 "על הסרט"; 38–55 "הסתיים"; אחר כך יורד מהלוח
export const BELT_T = { soonBefore: 30, way: 8, belt: 38, done: 55 };

/** הסרט של טיסה נוחתת: שערים 1–3 → סרט 1, 4–5 → סרט 2, 6–8 → סרט 3 */
export const beltOfGate = (gate) => (gate <= 3 ? 1 : gate <= 5 ? 2 : 3);

/** הטיסות החיות: מתי רכבת המזוודות באמת הגיעה לאולם המיון (index.js ← 'airport:bags'): plane → { t (דקה), n } */
export const DELIVERED = new Map();
/** הסטטוס של טיסה נוחתת על הסרט בדקה now (או null — לא על הלוח) */
export function beltStatus(f, now) {
  if (f.live && f.plane) {   // מטוס אמיתי: "על הסרט" רק כשהמזוודות שלו הגיעו
    const r = DELIVERED.get(f.plane), q = now - (f.t + (f.late || 0)); if (!r) return q < -BELT_T.soonBefore ? null : f.st === 'landed' || f.st === 'atgate' ? 'way' : 'soon';
    let d = now - r.t; if (d < -720) d += 1440; return d < BELT_T.belt + 20 ? 'belt' : d < BELT_T.done + 30 ? 'done' : null;
  }
  const d = now - (f.t + (f.late || 0));
  if (d < -BELT_T.soonBefore) return null;
  if (d < 0) return 'soon';
  if (d < BELT_T.way) return 'way';
  if (d < BELT_T.belt) return 'belt';
  if (d < BELT_T.done) return 'done';
  return null;
}
/** השורות של לוח סרט (עד 3, כמו הלוח הישן) */
export function beltRows(flights, belt, now, n = 3) {
  const out = [];
  for (const f of flights) {
    if (f.kind !== 'arr' || beltOfGate(f.gate) !== belt) continue;
    const st = beltStatus(f, now);
    if (st) out.push({ f, st });
  }
  // הקודמת למעלה: מה שעל הסרט עכשיו, ואחר כך לפי הזמן
  const order = { belt: 0, way: 1, done: 2, soon: 3 };
  if (!out.length) { let L = null; for (const f of flights) if (f.kind === 'arr' && beltOfGate(f.gate) === belt && f.t + (f.late || 0) <= now && (!L || f.t > L.t)) L = f; if (L) out.push({ f: L, st: 'done' }); } // בין טיסה לטיסה: האחרונה שנחתה
  out.sort((a, b) => order[a.st] - order[b.st] || (a.f.t - b.f.t));
  return out.slice(0, n);
}
/** כמה מזוודות לטיסה: כ-70% מהמושבים (נוסע אחד — מזוודה אחת, חלק בלי) */
export const bagsOf = (f) => (f.live && f.plane ? (DELIVERED.get(f.plane) || { n: 0 }).n : plannedBags(f));
const plannedBags = (f) => Math.max(8, Math.round((f.seats || 66) * 0.7));

// מכס: 1 מכל 7 נוסעים נעצר בנתיב האדום (מהקוד הישן)
export const stoppedAtCustoms = (i, base = 0) => (base + i) % 7 === 3;

// שלטי מקבלי הפנים (טקסט בלבד — דמויות של גברים וילדים מחזיקות אותם)
export const GREET_SIGNS = ['ברוך הבא, סבא!', 'משפחת כהן', 'ברוך שובך, אבא!', 'מר לוי · טורבו סיטי', 'ברוכים הבאים!', 'הסעה למלון הים', 'משפחת פרידמן', 'יוסי — ברוך הבא הביתה'];

/** makeArrivals(P) → המיקומים של מפלס הנחיתות (מקומי; y של הרצפה = LOWER_Y) והמדרגות הנעות */
export function makeArrivals(P) {
  const Y = LOWER_Y;
  // מדרגות נעות: A — מצד המטוסים (בין הדיוטי פרי למסוע ההליכה המזרחי) למפלס הנחיתות; B — מאולם היוצאים לצד הנוסעים
  // (yA — הגובה בקצה המערבי x0, yB — במזרחי x1; dir — כיוון הנסיעה ב-x; land — משטח ישר בכל קצה)
  const ramps = [
    { id: 'A-down', x0: 23, x1: 39, z0: 37.3, z1: 38.7, yA: 0, yB: Y, dir: 1, speed: 0.55, land: 1.6, well: 'A' },
    { id: 'A-up', x0: 23, x1: 39, z0: 39.5, z1: 40.9, yA: 0, yB: Y, dir: -1, speed: 0.55, land: 1.6, well: 'A' },
    { id: 'B-down', x0: 88, x1: 104, z0: 7.6, z1: 9.0, yA: 0, yB: Y, dir: 1, speed: 0.55, land: 1.6, well: 'B' },
    { id: 'B-up', x0: 88, x1: 104, z0: 9.8, z1: 11.2, yA: 0, yB: Y, dir: -1, speed: 0.55, land: 1.6, well: 'B' },
  ];
  const wells = {
    A: { x0: 23, x1: 39, z0: 37.0, z1: 41.2, top: 'w' },   // top: הקצה העליון (מערב) — הכניסה מהאולם
    B: { x0: 88, x1: 104, z0: 7.3, z1: 11.5, top: 'w' },
  };
  // ביקורת גבולות: 4 תאים (4 מ' ביניהם, כמו בקוד הישן) + 4 שערים אוטומטיים; התור מערבית לקו
  const booths = [0, 1, 2, 3].map((i) => ({ i, x: XBC, z: 23 + i * 4, crew: i === 0 }));
  const egates = [0, 1, 2, 3].map((i) => ({ i, x: XBC, z: 40 + i * 2.2 }));
  // אולם הכבודה: 3 סרטים לאורך z (12 מ' ביניהם בקוד הישן; כאן 24 מ' — סרטים גדולים יותר)
  const carousels = [1, 2, 3].map((n, i) => ({ n, x: 86 + i * 22, z0: 25, z1: 41, r: 2.3, feedZ: 50 }));
  // המסלול מהסרט ליציאה: צפונה אל המעבר (z 20.6), מזרחה עד מעבר לסרט 3, דרומה אל רצועת "לפני המכס", בנתיב הירוק צפונה,
  // דרך הדלתות לאולם היוצאים, ומערבה אל דלתות המוניות (נוסעים לא מתנגשים — המסלול עוקף את הסרטים וההזנות)
  const TAIL = [[135.6, 20.6], [135.6, 46.2], [156.5, 46.2], [156.8, 19.5], [157, 16.5], [157, 8.6], [127, 6.0], [124, 2.9]];
  const exitPath = (x) => [[x, 20.6]].concat(TAIL);
  const rooms = {
    crew: { x0: 20, x1: 44, z0: 5.6, z1: ZB - 0.4, name: 'חדר צוות · תדריך', door: 32 },
    staff: { x0: 44.6, x1: 68, z0: 5.6, z1: ZB - 0.4, name: 'חדר עובדים', door: 56 },
    wcBag: { x0: 138, x1: 149.6, z0: 18.4, z1: 24, name: 'שירותים', door: 21 },     // הדלת בקיר המערבי (z)
    wcArr: { x0: 74, x1: 86, z0: 2, z1: 7, name: 'שירותים', door: 80 },             // הדלת בקיר הדרומי (x)
  };
  const exitTaxi = { x: 124, z: 2.2, w: 9 };   // דלתות "יציאה · מוניות" בקיר הצפוני
  return {
    Y, ramps, wells, booths, egates, carousels, rooms, exitTaxi, exitPath,
    // נוסעים שהולכים כל הזמן (מתחילים מחדש): מהסרטים אל המוניות עם מזוודה/עגלה; מהשערים האוטומטיים אל הסרט; מהמכס אל המדרגות למעלה
    routes: [
      { path: [[82.4, 34]].concat(exitPath(82.4)) }, { path: [[111.4, 30]].concat(exitPath(111.4)) }, { path: [[126.6, 37]].concat(exitPath(126.6)) },
      { path: [[52, 45.5], [61, 45.5], [67, 45.5], [79.5, 45.5], [79.5, 31]], carry: 'none' },
      { path: [[52, 41.1], [61, 41.1], [67, 41.1], [101, 44.0], [101, 30]], carry: 'none' },
      { path: [[168, 17.0], [168, 9.0], [140, 8.4], [106, 10.4], [104.6, 10.4]] },
      { path: [[57, 33], [62, 32.6], [67, 32.6], [90, 22], [104, 21.5], [104, 32]], carry: 'none' },
    ],
    customs: { doorsG: [153, 161], doorsR: [165, 174], table: { x: 171.5, z0: 26, z1: 36 } },
    lostBag: { x: 142, z: 48.4, w: 6 },
    trolleys: [{ x: 74.2, z0: 20, z1: 30 }, { x: 74.2, z0: 36, z1: 46 }, { x: 116, z0: 3.0, z1: 3.0, along: 'x', x0: 108, x1: 116 }],
    cafe: { x0: 150, x1: 176, z0: 2, z1: 7, name: 'קפה הנחיתות' },
    rental: { x: 140, z: 3.2, w: 8 },
    greet: { rail: [[150, 17.4], [150, 10.5], [120, 10.5]], doorsX: [153, 174] },
    board: { x: 120, z: 13, y: Y + 3.66, w: 6.6, h: 3.08 },
    welcome: { x: 44.6, z: 39, y: Y + 3.6 },
  };
}

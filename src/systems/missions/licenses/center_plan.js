// מרכז הרישוי — התוכנית: איפה המגרש, איפה כל תרגיל, ומה יש בכל מבחן. נתונים בלבד (בלי three).
// המגרש: בקצה רחוב האלון, ליד הפארק. u — מזרחה, v — דרומה (מטרים מהפינה הצפון־מערבית). כיוון: 0 צפון, π/2 מזרח, π דרום, 3π/2 מערב.
// המבחנים: מהמשחק הקודם (039 LICENSE_TRIALS — מונית, משאית, אוטובוס: "כך וכך מטרים בלי התנגשות") — כאן מסלול אמיתי, ועוד שניים: גרר וחירום.
export const LOT = { x: 2506, z: 2784, w: 106, d: 78 };
export const X = (u) => LOT.x + u, Z = (v) => LOT.z + v;
export const uv = (x, z) => ({ u: x - LOT.x, v: z - LOT.z });
const N = 0, EAST = Math.PI / 2, S = Math.PI, W = Math.PI * 1.5;

export const GATE = { u: 16.5, v: 0 };
export const START = { u: 16.5, v: 27, h: S };          // כאן רכב המבחן מחכה
export const FINISH = { u: 15, v: 42, r: 6 };           // וכאן מסיימים (מי שיש לו finish; האחרים — במקום שבו עצרו)
export const EXAMINER = { u: 24.4, v: 17.2, h: W };     // הבוחן ליד הדוכן
export const STALLS = [59, 63, 67, 71, 75, 79];         // חניית אורחים (v 6.5): 0 — הרכב של השחקן
export const STALL_OWN = { u: 59, v: 8, h: S }, STALL_LONG = { u: 95, v: 10.5, h: W };
export const BACK = { u: 16.5, v: 12, h: S };           // הרכב של השחקן מחכה לו כאן בסוף
export const STRIP = { v: 68, v0: 60.5, v1: 75.5 };     // רצועת הסלאלום
export const RAMP = { u: 27, w: 3.4, v0: 24, v1: 33, v2: 43, v3: 52, h: 1.1 };
export const CURB = 19;                                  // שפת המדרכה הצפונית
export const STOPLINE = { v: 44, u0: 88, u1: 97 };
export const DOCK = { u: 98, bays: [30, 35, 40], v0: 25.5, v1: 43.5, h: 1.1 };
export const TOWBAY = { u0: 73, u1: 80.5, v0: 47.4, v1: 52.6 };
export const CORRIDOR = { a: [43, 33, 53, 55], b: [43, 45, 70, 55] }; // דרומה ואז מזרחה
export const STATION = { u: 73 };

const row = (us, v = STRIP.v) => us.map((u) => [u, v]);
const gate = (u, v, h, w) => [[u + Math.cos(h) * w, v + Math.sin(h) * w], [u - Math.cos(h) * w, v - Math.sin(h) * w]];
// קונוסים לאורך המסדרון (השפה החיצונית והפינה הפנימית); m — כמה להצר (לרכב קצר יותר)
const corner = (m = 0) => [[43 + m, 34], [43 + m, 40.5], [43 + m, 47], [43.8 + m, 54.2 - m], [50, 55 - m], [56.5, 55 - m], [63, 55 - m], [69, 55 - m], [53 - m, 34], [53 - m, 39.5], [53 - m, 45 + m], [58, 45 + m], [63.5, 45 + m], [69, 45 + m]];

const slalom = (us, par, o = {}) => ({ id: 'slalom', type: 'slalom', name: 'סלאלום', par, us, cones: row(us), from: { u: us[0] - 10, v: STRIP.v, r: 6.5 },
  say: 'סלאלום. קונוס מימין, קונוס משמאל — ובלי לגעת.', text: 'עבור בין הקונוסים לסירוגין — ימין, שמאל, ימין', ...o });

const stop = (par = 45) => ({ id: 'stop', type: 'stop', name: 'עצירה בקו', par, from: { u: 92.5, v: 56, r: 7 },
  say: 'תמרור עצור. החזית שלך — בדיוק לפני הקו הלבן.', text: 'עצור כשהחזית צמודה לקו הלבן, בלי לעבור אותו' });

const turn = (par, o = {}) => ({ id: 'turn', type: 'turn', name: 'סיבוב רחב', par, from: { u: 48, v: 29, r: 6 }, cones: corner(0),
  say: 'מסדרון צר עם פינה. חשוב על הגלגל האחורי — הוא חותך פנימה.', text: 'היכנס למסדרון הצהוב, קח את הפינה רחב וצא מזרחה', ...o });

export const EXAMS = {
  taxi: { lic: 'LIC-02', type: 'taxi', color: null, name: 'מונית', seat: ['front'], finish: true,
    intro: 'שלום, אני אבנר, הבוחן. חגורה, מראות — ונוסעים בנחת. יהיה לנו גם נוסע.',
    list: [
      slalom([30, 41, 52, 63, 74], 50),
      { id: 'pickup', type: 'curb', name: 'איסוף נוסע', par: 60, u: STATION.u, near: 0.7, passenger: true, from: { u: 88, v: 23, r: 8 },
        say: 'הנוסע מחכה ליד עמוד התחנה. עצור צמוד למדרכה, שיהיה לו נוח לעלות.', text: 'עצור צמוד למדרכה, ליד הנוסע שליד התחנה' },
      { id: 'parallel', type: 'parallel', name: 'חנייה במקביל', par: 75, u0: 41.5, u1: 50.5, near: 0.55, comfort: true, from: { u: 57, v: 23.5, r: 7 },
        say: 'חנייה במקביל בין שתי המכוניות. לאט, ובמראות.', text: 'עבור את המקום הפנוי, וחנה ברוורס בין שתי המכוניות, צמוד למדרכה' },
      { id: 'hill', type: 'hill', name: 'זינוק בעלייה', par: 55, comfort: true, from: { u: RAMP.u, v: 21, r: 5 },
        say: 'עכשיו הרמפה. למעלה עוצרים בתיבה המסומנת, ויוצאים בלי להתגלגל לאחור.', text: 'עלה על הרמפה ועצור בתוך התיבה הלבנה שלמעלה' },
    ] },
  truck: { lic: 'LIC-03', type: 'truck', name: 'משאית קלה', seat: ['front'],
    intro: 'אבנר, בוחן משאיות. זכור: הזנב של המשאית תמיד מאחר לך. יוצאים.',
    list: [slalom([30, 45, 60, 75], 60), stop(), turn(55, { cones: corner(1) }),
      { id: 'dock', type: 'dock', name: 'רוורס לרציף', par: 90, bay: 1, near: 0.9, from: { u: 74, v: DOCK.bays[1], r: 9 },
        say: 'רציף מספר שתיים. ברוורס, ישר, ועוצרים רגע לפני הגומי.', text: 'סובב את הגב לרציף 2 וסע אחורה עד שהוא כמעט נוגע בגומי' }] },
  bus: { lic: 'LIC-05', type: 'bus', name: 'אוטובוס', seat: ['front'],
    intro: 'אבנר, בוחן אוטובוסים. שנים־עשר מטר מאחוריך — קח כל פינה רחב.',
    list: [slalom([28, 46, 64, 82], 75, { name: 'סלאלום ארוך', from: { u: 21, v: 66, r: 6.5 } }),
      { id: 'station', type: 'curb', name: 'תחנה', par: 70, u: STATION.u, near: 0.8, queue: 2, from: { u: 92, v: 24, r: 8 },
        say: 'תחנת אוטובוס. הדלת הקדמית מול העמוד, ולא רחוק מהמדרכה.', text: 'עצור בתחנה: הדלת הקדמית מול עמוד התחנה, צמוד למדרכה' },
      turn(75, { from: { u: 48, v: 30, r: 7 } }),
      { id: 'parallel', type: 'parallel', name: 'חנייה ארוכה', par: 100, u0: 40, u1: 62, near: 0.9, from: { u: 73, v: 24, r: 8 },
        say: 'חנייה ארוכה. כל האוטובוס בתוך המקום, מקביל למדרכה.', text: 'חנה את כל האוטובוס בין שתי המכוניות, צמוד למדרכה' }] },
  tow: { lic: 'LIC-06', type: 'tow', name: 'גרר וחילוץ', seat: ['front'],
    intro: 'אבנר, בוחן חילוץ. היום אתה לא רק נוהג — אתה מציל מישהו מצרה.',
    list: [slalom([30, 44, 58, 72], 50),
      { id: 'hook', type: 'hook', name: 'רוורס לרכב תקוע', par: 90, car: { u: 82, v: 34, h: W, type: 'sedan', color: '#2F7FD1' }, from: { u: 66, v: 34, r: 9 },
        say: 'הרכב הכחול תקוע. הבא אליו את הגב של הגרר, ישר אל החזית שלו.', text: 'סע אחורה אל חזית הרכב הכחול ועצור צמוד אליו, ישר' },
      turn(75, { cones: corner(0.4), id: 'towturn', name: 'הובלה במסדרון', say: 'הרכב על המשטח. עכשיו שניכם יחד במסדרון — לאט, שלא יזוז.', text: 'הובל את הרכב דרך המסדרון הצהוב, לאט' }),
      { id: 'drop', type: 'drop', name: 'הורדה במפרץ', par: 60, say: 'יש לפניך מפרץ מסומן. הרכב שעל המשטח — כולו מעל המלבן, ומורידים.', text: 'המשך ישר עד שהרכב שעל המשטח כולו מעל המלבן הכחול, ועצור' }] },
  emergency: { lic: 'LIC-07', type: 'ambulance', name: 'חירום', seat: ['front'], siren: true,
    intro: 'אבנר. על הגג יש כוס מים. מהר — אבל שמישהו יוכל לשתות ממנה בסוף.',
    list: [
      { id: 'gates', type: 'gates', name: 'מהיר ועדין', par: 40, cup: true, gates: [[24, 67, EAST], [55, 65, EAST], [82, 67, EAST], [92.5, 50, N]],
        cones: [...gate(24, 67, EAST, 4), ...gate(55, 65, EAST, 4), ...gate(82, 67, EAST, 4), ...gate(92.5, 50, N, 4)],
        say: 'ארבעה שערים. השעון רץ, והמים בכוס — יציבים.', text: 'עבור בכל ארבעת השערים, מהר ובלי לשפוך את המים' },
      { id: 'brake', type: 'brake', name: 'בלימת חירום', par: 45, line: 58, end: 36, kmh: 40, from: { u: 91, v: 27, r: 6 },
        cones: [[58, 19.8], [58, 29.4], [36, 19.8], [36, 29.4]],
        say: 'הכוס בצד. האץ מעל ארבעים, ומהקו האדום — בלימה מלאה.', text: 'האץ מערבה מעל 40 קמ״ש, ומהקו האדום בלום עד עצירה לפני הקונוסים' },
      slalom([32, 46, 60, 74], 34, { cup: true, name: 'סלאלום מהיר', say: 'הכוס חזרה למקום. סלאלום — מהיר ועדין.' }),
      { id: 'er', type: 'dock', name: 'רוורס למיון', par: 60, bay: 2, near: 1.1, cup: true, from: { u: 76, v: DOCK.bays[2], r: 9 },
        say: 'מפרץ המיון, מספר שלוש. הדלתות האחוריות אל הרמפה.', text: 'סובב את הגב למפרץ 3 (מיון) וסע אחורה עד הרמפה' }] },
};
export const examOf = (lic) => Object.keys(EXAMS).find((k) => EXAMS[k].lic === lic) || null;
export const PASS = 70, CONES_MAX = 40;
export const COST = { cone: 5, line: 4, side: 8, bump: 10, roll: 8, late: 2, lateMax: 10, skip: 15, comfort: 3 };
// הקונוסים שעומדים במגרש כשאין מבחן
export const IDLE_CONES = [...row([30, 41, 52, 63, 74]), ...corner(), [6, 24], [6.8, 24.4], [6.2, 25.2]];

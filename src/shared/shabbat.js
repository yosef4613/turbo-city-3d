// שבת וחג לפי לוח המשחק (shared/calendar.js): מהשקיעה שלפני היום ועד צאתו. מקום אחד לכל המשחק:
// השעון (core/clock.js) לא נכנס אליהם, הסיפור לא קורה בהם, ובית הכנסת והנסיעות שואלים אותם כאן. שבת וחג צמודים — תקופה אחת.
import { calendar as cal, SUNSET } from './calendar.js';
export { SUNSET };
export const OUT = 19.5, AFTER = 19.6; // צאת השבת · השעה שממשיכים בה
const int = (day) => Math.floor(day || 1);
/** שבת או חג עכשיו */
export function isShabbat(day, tod) {
  day = int(day);
  const next = tod >= SUNSET && !!cal.rest(day + 1);
  return next || (tod < OUT && !!cal.rest(day));
}
/** שעה שנופלת בשבת או בחג → הזמן הקרוב אחריהם שמתאים לה: ערב ולילה — מוצאי היום; בוקר ויום — למחרת. אחרת בלי שינוי */
export function outOfShabbat(day, tod) {
  if (!isShabbat(day, tod)) return { day, tod };
  let last = int(day);
  if (tod >= SUNSET && cal.rest(last + 1)) last++;
  while (cal.rest(last + 1)) last++;
  return tod < SUNSET ? { day: last + 1, tod } : { day: last, tod: Math.max(AFTER, tod) };
}
/** כמה שעות נשארו עד כניסת השבת או החג; 0 — כבר בפנים, Infinity — לא היום */
export function hoursToRest(day, tod) {
  if (isShabbat(day, tod)) return 0;
  return tod < SUNSET && cal.rest(int(day) + 1) ? SUNSET - tod : Infinity;
}
export const LEAD = 2; // משימה חדשה לא נפתחת כשנשארו פחות שעות מזה: היא נפתחת אחרי השבת או החג
/** מתי ממשיכים אחרי המנוחה הקרובה: "במוצאי שבת" / "במוצאי החג" */
export function afterRest(day) { let last = int(day) + 1; while (cal.rest(last + 1)) last++; return cal.feastRest(last) ? 'במוצאי החג' : 'במוצאי שבת'; }
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
/** היום כמו שכותבים אותו על המסך (הפינה, הטלפון, שם השמירה): "יום שלישי"; ביום שבת אחרי צאתה — "מוצאי שבת" */
export const dayLabel = (day, tod) => (cal.dow(day) === 6 && tod >= OUT ? 'מוצאי שבת' : 'יום ' + DAYS[cal.dow(day)]);
/** התאריך העברי: "כ״ה בכסלו" */
export const dateLabel = (day, tod) => cal.text(day, tod);
const HELLO = { shabbat: 'שבת שלום', rosh: 'שנה טובה', sukkot: 'חג שמח', pesach: 'חג שמח', shavuot: 'חג שמח' };
/** הכרטיס של המעבר, מהערב שלפני: { title, sub } */
export function restCard(day) {
  let last = int(day) + 1;
  while (cal.rest(last + 1)) last++;
  const f = cal.feastRest(int(day) + 1) || cal.feastRest(last), sub = f && cal.feastRest(last) ? 'ממשיכים במוצאי החג' : 'ממשיכים במוצאי שבת';
  if (f === 'kippur') return { title: cal.text(int(day) + 1, 12), sub: 'ממשיכים בערב שאחרי' };
  return { title: HELLO[f || 'shabbat'], sub: cal.absOf(last + 1) - cal.absOf(last) > 8 ? sub + ', כעבור כמה שבועות' : sub };
}

// שבת לפי לוח המשחק (day 1 = ראשון): מיום שישי בשקיעה עד מוצאי שבת. מקום אחד לכל המשחק:
// השעון (core/clock.js) לא נכנס לשבת, הסיפור לא קורה בה, ובית הכנסת והנסיעות שואלים אותה כאן.
export const SUNSET = 18, OUT = 19.5, AFTER = 19.6; // שקיעה ביום שישי · צאת השבת · השעה שממשיכים בה
const dow = (day) => (((Math.floor(day || 1) - 1) % 7) + 7) % 7;
export function isShabbat(day, tod) {
  const d = dow(day);
  return (d === 5 && tod >= SUNSET) || (d === 6 && tod < OUT);
}
/** שעה שנופלת בשבת → הזמן הקרוב אחריה שמתאים לה: ערב ולילה — מוצאי שבת; בוקר ויום — ראשון. אחרת בלי שינוי */
export function outOfShabbat(day, tod) {
  if (!isShabbat(day, tod)) return { day, tod };
  if (dow(day) === 5) return { day: day + 1, tod: Math.max(AFTER, tod) };
  return tod < SUNSET ? { day: day + 1, tod } : { day, tod: AFTER };
}
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
/** היום כמו שכותבים אותו על המסך (הפינה, הטלפון, שם השמירה): "יום שלישי"; ביום שבת אחרי צאתה — "מוצאי שבת" */
export const dayLabel = (day, tod) => (dow(day) === 6 && tod >= OUT ? 'מוצאי שבת' : 'יום ' + DAYS[dow(day)]);

// שחרור מיידי של מערכים שסיימנו איתם (בנאי שגדל, קלט שנארז): בלי זה הזיכרון שלהם מחכה לאיסוף הזבל הבא — ב-Worker שסיים את
// העבודה הוא לא מגיע, ובעלייה הזבל של כולם יחד הוא מאות מ"ב. אחרי free המערך ריק (אורך 0), וגם כל תצוגה אחרת על אותו מאגר:
// רק למערך שאף אחד לא קורא יותר.
const can = typeof ArrayBuffer !== 'undefined' && typeof ArrayBuffer.prototype.transfer === 'function';
const MIN = 32768; // קטנים — לא שווה את הקריאה
export function free(...list) {
  if (!can) return;
  for (const a of list) { const b = a && a.buffer; if (b instanceof ArrayBuffer && b.byteLength >= MIN) b.transfer(0); }
}

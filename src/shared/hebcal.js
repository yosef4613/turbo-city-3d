// הלוח העברי — חישוב טהור, בלי מצב ובלי ספריות. abs — מספר רץ של ימים (Rata Die: ‏1 = ‏1.1.1 בלוח הלועזי); abs % 7: ‏0 = ראשון … 6 = שבת.
// חודשים: 1 = ניסן … 6 = אלול, 7 = תשרי … 12 = אדר (בשנה מעוברת: אדר א׳), 13 = אדר ב׳.
// מי משתמש: shared/calendar.js (התאריך של המשחק). בדיקה מול הלוח של הדפדפן: tests/core/hebcal_node.mjs.
const EPOCH = -1373428; // היום שלפני א׳ בתשרי של שנה 1

export const leap = (y) => (7 * y + 1) % 19 < 7;
function elapsed(y) { // ימים מתחילת הלוח עד ראש השנה של y
  const m = Math.floor((235 * y - 234) / 19), parts = 12084 + 13753 * m;
  let d = m * 29 + Math.floor(parts / 25920);
  if ((3 * (d + 1)) % 7 < 3) d++;
  return d;
}
const delay = (y) => { const a = elapsed(y - 1), b = elapsed(y), c = elapsed(y + 1); return c - b === 356 ? 2 : b - a === 382 ? 1 : 0; };
export const newYear = (y) => EPOCH + elapsed(y) + delay(y) + 1; // א׳ בתשרי
export const yearDays = (y) => newYear(y + 1) - newYear(y);
export function monthDays(y, m) {
  if (m === 2 || m === 4 || m === 6 || m === 10 || m === 13) return 29;
  if (m === 12) return leap(y) ? 30 : 29;
  if (m === 8) return yearDays(y) % 10 === 5 ? 30 : 29; // חשוון
  if (m === 9) return yearDays(y) % 10 === 3 ? 29 : 30; // כסלו
  return 30;
}
const last = (y) => (leap(y) ? 13 : 12);
export function toAbs(y, m, d) {
  let n = newYear(y) + d - 1;
  if (m >= 7) for (let k = 7; k < m; k++) n += monthDays(y, k);
  else { for (let k = 7; k <= last(y); k++) n += monthDays(y, k); for (let k = 1; k < m; k++) n += monthDays(y, k); }
  return n;
}
export function fromAbs(abs) {
  let y = Math.floor((abs - EPOCH) / 365.25) + 1;
  while (newYear(y) > abs) y--;
  while (newYear(y + 1) <= abs) y++;
  let left = abs - newYear(y), m = 7;
  for (;;) { const n = monthDays(y, m); if (left < n) break; left -= n; m = m === last(y) ? 1 : m + 1; }
  return { y, m, d: left + 1, abs };
}
/** תאריך לועזי (חודש 1–12) → abs */
export const fromCivil = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5) + 719163;
/** abs → מיקום בשנת השמש 0..1 (‏0 = ‏1 בינואר). לעונות בלבד */
export function solar(abs) {
  const y = new Date((abs - 719163) * 864e5).getUTCFullYear(), a = fromCivil(y, 1, 1);
  return (abs - a) / (fromCivil(y + 1, 1, 1) - a);
}

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'], TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'], HUND = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
/** מספר באותיות: 15 → ט״ו, ‏5787 → תשפ״ז */
export function letters(n) {
  n %= 1000;
  const r = n % 100, s = HUND[Math.floor(n / 100)] + (r === 15 ? 'טו' : r === 16 ? 'טז' : TENS[Math.floor(r / 10)] + ONES[r % 10]);
  return s.length === 1 ? s + '׳' : s.slice(0, -1) + '״' + s.slice(-1);
}
const MONTHS = ['', 'ניסן', 'אייר', 'סיוון', 'תמוז', 'אב', 'אלול', 'תשרי', 'חשוון', 'כסלו', 'טבת', 'שבט', 'אדר', 'אדר ב׳'];
export const monthName = (y, m) => (m === 12 && leap(y) ? 'אדר א׳' : MONTHS[m]);
/** "ה׳ באדר" · עם שנה: "ה׳ באדר תשפ״ז" */
export function dateText(abs, year = false) { const q = fromAbs(abs); return `${letters(q.d)} ב${monthName(q.y, q.m)}${year ? ' ' + letters(q.y) : ''}`; }

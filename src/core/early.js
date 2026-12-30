// בזמן שהטעינה מחכה ל-Worker (פיקסלי הקרקע, הכבישים) החוט הראשי היה עומד כ-0.5 שנ'. כאן הוא מקדים עבודה של מי שיבוא אחר כך (r8-light):
//   early('שם', gen)          — מחולל (function*, כמו ב-shared/slice.js) שלא תלוי במה שמחכים לו; עוד לא רץ
//   await fillWhile(promise)  — מריץ את העבודות לפי הסדר עד שההבטחה מתקיימת, ומחזיר את התוצאה שלה
//   await takeEarly('שם')     — מסיים את מה שנשאר ומחזיר את התוצאה, או undefined אם לא נרשמה
// אותו קוד, אותו סדר בתוך כל עבודה, ואותה תוצאה; רק מתי היא רצה משתנה.
import { sliced } from '../shared/slice.js';

const jobs = new Map(); // שם → { gen, done, value, err }
export function early(name, gen) { jobs.set(name, { gen, done: false, value: undefined, err: null }); }
function step(j) {
  try { const r = j.gen.next(); if (r.done) { j.done = true; j.value = r.value; } } catch (e) { j.done = true; j.err = e; }
}
const SLICE = 12; // מ"ש בין בדיקה לבדיקה אם התשובה הגיעה
export async function fillWhile(promise) {
  let over = false;
  const p = Promise.resolve(promise).finally(() => { over = true; });
  p.catch(() => {});
  for (;;) {
    await new Promise((r) => setTimeout(r, 0)); // הודעת ה-Worker נכנסת כאן
    if (over) break;
    const j = [...jobs.values()].find((q) => !q.done);
    if (!j) break;
    const t = performance.now();
    while (!j.done && performance.now() - t < SLICE) step(j);
  }
  return p;
}
export async function takeEarly(name) {
  const j = jobs.get(name);
  if (!j) return undefined;
  jobs.delete(name);
  if (!j.done) return sliced(j.gen);
  if (j.err) throw j.err;
  return j.value;
}

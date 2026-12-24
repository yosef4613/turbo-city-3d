// הכנה מוקדמת (מכונה 46): חישובים טהורים וכבדים של העלייה שרצים ב-Worker מהרגע הראשון, במקביל לטעינת העולם והעיר,
// והמערכת שצריכה אותם מקבלת אותם מוכנים ב-init שלה. אותו קוד בדיוק רץ גם בחוט הראשי אם ה-Worker לא עלה — התוצאה זהה.
//   startPrebuild({ שם: args }) — נקרא פעם אחת בתחילת boot (main.js); העבודות עצמן — ב-interior_jobs.js.
//     אותה עבודה פעמיים, עם args אחרים: 'שם#תוספת'
//   await takePrebuilt('שם')    — התוצאה, פעם אחת (אחר כך הזיכרון משתחרר), או null: לא הוזמן / נכשל — המערכת מחשבת לבד.
import { offload } from './interior_offload.js';

const jobs = new Map();
export function startPrebuild(list) {
  if (typeof Worker === 'undefined') return; // בלי Worker — כל מערכת מחשבת כשהיא צריכה, כמו קודם
  for (const [name, args] of Object.entries(list)) if (!jobs.has(name)) jobs.set(name, offload(name.split('#')[0], args).catch(() => null));
}
export async function takePrebuilt(name) {
  const p = jobs.get(name);
  jobs.delete(name);
  return p ? p : null;
}

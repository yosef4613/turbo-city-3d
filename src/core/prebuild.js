// הכנה מוקדמת (מכונה 46): חישובים טהורים וכבדים של העלייה שרצים ב-Worker מהרגע הראשון, במקביל לטעינת העולם והעיר,
// והמערכת שצריכה אותם מקבלת אותם מוכנים ב-init שלה. אותו קוד בדיוק רץ גם בחוט הראשי אם ה-Worker לא עלה — התוצאה זהה.
//   startPrebuild({ שם: args }) — נקרא פעם אחת בתחילת boot (main.js); העבודות עצמן — ב-interior_jobs.js.
//   await takePrebuilt('שם')    — התוצאה, פעם אחת (אחר כך הזיכרון משתחרר), או null: לא הוזמן / נכשל — המערכת מחשבת לבד.
import { offload } from './interior_offload.js';

const jobs = new Map();
export function startPrebuild(list) {
  if (typeof Worker === 'undefined') return; // בלי Worker — כל מערכת מחשבת כשהיא צריכה, כמו קודם
  for (const [name, args] of Object.entries(list)) if (!jobs.has(name)) jobs.set(name, offload(name, args).catch(() => null));
}
export async function takePrebuilt(name) {
  const p = jobs.get(name);
  jobs.delete(name);
  return p ? p : null;
}
// נשימה בין שלבים כבדים של init: סוף המשימה הנוכחית — הדפדפן יכול לצייר את מסך הטעינה, ואז ממשיכים מיד
// (בלי לחכות לפריים: MessageChannel, לא setTimeout שמחכה 4 מ"ש ולא requestAnimationFrame שנעצר בלשונית מוסתרת)
let ch = null;
const wait = [];
export function breathe() {
  if (typeof MessageChannel === 'undefined') return Promise.resolve();
  if (!ch) { ch = new MessageChannel(); ch.port1.onmessage = () => { const r = wait.shift(); if (r) r(); }; }
  return new Promise((r) => { wait.push(r); ch.port2.postMessage(0); });
}

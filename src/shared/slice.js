// עבודה ארוכה בחתיכות (r4-load, עליית המשחק): מחולל (function*) שעוצר ב-yield בין יחידות עבודה.
//   drain(gen)         — עד הסוף, ברצף (בדיקות, כלים, כל מי שצריך תוצאה מיד)
//   await sliced(gen)  — בחתיכות של עד ~ms מ"ש, עם החזרת השליטה לדפדפן ביניהן (מסך הטעינה מצויר וזז)
// התוצאה זהה: אותו קוד, אותו סדר. ה-yield עצמו כמעט חינם (בדיקת שעון).
export function drain(gen) {
  let r = gen.next();
  while (!r.done) r = gen.next();
  return r.value;
}

let chan = null;
const waiting = [];
// חזרה ללולאת האירועים: MessageChannel (בלי ההשהיה של 4 מ"ש ב-setTimeout מקונן) — הדפדפן מצייר פריים אם הגיע זמנו
function turn() {
  if (typeof MessageChannel === 'undefined' || typeof document === 'undefined') return new Promise((r) => setTimeout(r, 0));
  if (!chan) {
    chan = new MessageChannel();
    chan.port1.onmessage = () => { const f = waiting.shift(); if (f) f(); };
  }
  return new Promise((r) => { waiting.push(r); chan.port2.postMessage(0); });
}

// כל חזרה עולה פריים שלם של מסך הטעינה (ציור הלוגו והדף), ולכן: לא יותר מפעם ב-SLICE_MS, לכל העבודות יחד (last משותף)
const SLICE_MS = 70;
let last = 0;
// הפסקה בין שלבים — רק אם עברו SLICE_MS מהקודמת
export async function breathe(ms = SLICE_MS) {
  if (performance.now() - last < ms) return;
  await turn();
  last = performance.now();
}
export async function sliced(gen, ms = SLICE_MS) {
  for (;;) {
    const r = gen.next();
    if (r.done) return r.value;
    if (performance.now() - last > ms) { await turn(); last = performance.now(); }
  }
}

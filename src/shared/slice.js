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
export function breathe() {
  if (typeof MessageChannel === 'undefined' || typeof document === 'undefined') return new Promise((r) => setTimeout(r, 0));
  if (!chan) {
    chan = new MessageChannel();
    chan.port1.onmessage = () => { const f = waiting.shift(); if (f) f(); };
  }
  return new Promise((r) => { waiting.push(r); chan.port2.postMessage(0); });
}

const SLICE_MS = 40;
export async function sliced(gen, ms = SLICE_MS) {
  let t0 = performance.now();
  for (;;) {
    const r = gen.next();
    if (r.done) return r.value;
    if (performance.now() - t0 > ms) { await breathe(); t0 = performance.now(); }
  }
}

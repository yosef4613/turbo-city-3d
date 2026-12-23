// Math.hypot לשני ולשלושה מספרים — אותו חישוב בדיוק כמו של V8 (חלוקה במקסימום וסכימת Kahan), כפונקציה רגילה:
// Math.hypot עצמה היא קריאה חיצונית עם ארגומנטים משתנים — פי ~5–10 איטית, ומאות אלפי קריאות בעליית המשחק (r4-load).
export function hypot2(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  const m = a > b ? a : b;
  if (m === 0) return 0;
  if (!(m < Infinity)) return Math.hypot(a, b);
  const x = a / m, y = b / m;
  return Math.sqrt(x * x + y * y) * m; // בשני מחוברים הפיצוי עוד לא נכנס לסכום
}
export function hypot3(a, b, c) {
  a = Math.abs(a); b = Math.abs(b); c = Math.abs(c);
  let m = a > b ? a : b;
  if (c > m) m = c;
  if (m === 0) return 0;
  if (!(m < Infinity)) return Math.hypot(a, b, c);
  const x = a / m, y = b / m, z = c / m;
  const s1 = x * x, y1 = y * y, s2 = s1 + y1;
  const z1 = z * z - ((s2 - s1) - y1);
  return Math.sqrt(s2 + z1) * m;
}

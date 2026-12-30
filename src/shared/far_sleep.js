// דלת של מבנה רחוק לא נבדקת בכל צעד (r5-cpu, מכונה 91): אחרי בדיקה מרחוק — 8 צעדים (0.13 שנ') בלי בדיקה.
// R גדול מכל סף של הדלתות (interior_loader.js: ‏FAR_R 420) ועוד מה שנוסעים בזמן הזה (עד 8 מ'), ולכן התוצאה זהה.
//   if (Z.skip()) return;  … d = המרחק לדלת …  Z.seen(d);
export function farSleep(R = 480, steps = 8) {
  let n = 0;
  return { skip: () => (n > 0 ? (n--, true) : false), seen(d) { n = d > R ? steps : 0; } };
}

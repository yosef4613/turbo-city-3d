// דירוג תמונה — חישוב טהור (בלי three ובלי DOM). בדיקה ב-Node: tests/goals/album_rules.mjs
// view: { x, y, z, yaw, pitch, tan, asp } — העין, הכיוון, טנגנס חצי זווית הראייה של הפריים (לגובה) והיחס רוחב/גובה שלו.
// נושא: { x, y, z, h, w } — y הוא התחתית (הרגליים), h הגובה ו-w הרוחב במטרים.
export const GRADES = ['', 'רחוק', 'טוב', 'מושלם'];
const BY = {
  // הסף: איזה חלק מהפריים הנושא תופס — נכנס בכלל · טוב · מושלם · גדול מדי
  small: { min: 0.035, good: 0.12, best: 0.24, max: 1.25 }, // חיה, אדם, רכב
  big: { min: 0.12, good: 0.3, best: 0.46, max: 2.2 },      // בניין, גשר, אונייה
};
/** איפה הנושא בפריים: { x, y } בין ‎-1 ל-1, z — כמה מטרים לפנינו, s — החלק מהפריים שהוא תופס */
export function project(view, q) {
  const dx = q.x - view.x, dy = q.y + (q.h || 0) / 2 - view.y, dz = q.z - view.z, sy = Math.sin(view.yaw), cy = Math.cos(view.yaw), sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
  const flat = dx * sy - dz * cy, right = dx * cy + dz * sy, z = flat * cp + dy * sp, up = dy * cp - flat * sp, k = 1 / (Math.max(0.05, z) * view.tan);
  return { x: (right * k) / view.asp, y: up * k, z, s: Math.max(((q.h || 0) * k) / 2, ((q.w || 0) * k) / (2 * view.asp)) };
}
/** → null (לא בפריים) | { g: 0–3, why, p }. o: { big, dark, hidden() } — hidden נקרא רק כשכל השאר בסדר (קרן אחת או שתיים) */
export function judge(view, q, o = {}) {
  const p = project(view, q), T = o.big ? BY.big : BY.small, k = q.k || 1; if (p.z < 0.3 || Math.abs(p.x) > 0.94 || Math.abs(p.y) > 0.98) return null;
  if (p.s < T.min * k) return p.s < T.min * k * 0.35 ? null : { g: 0, why: 'far', p };
  if (o.hidden && o.hidden()) return { g: 0, why: 'hidden', p };
  const off = Math.max(Math.abs(p.x), Math.abs(p.y) * 0.8);
  if (p.s < T.good * k) return { g: 1, why: 'far', p };
  if (off > 0.72) return { g: 1, why: 'side', p };
  if (o.dark) return { g: 2, why: 'dark', p };
  if (p.s < T.best * k) return { g: 2, why: 'near', p };
  if (p.s > T.max) return { g: 2, why: 'big', p };
  if (off > 0.42) return { g: 2, why: 'side', p };
  if (o.time) return { g: 2, why: 'time', p };
  return { g: 3, why: '', p };
}
/** מה לומר לשחקן כשאפשר יותר טוב */
export const TIPS = { far: 'להתקרב, או זום', near: 'עוד קצת קרוב', hidden: 'משהו מסתיר', side: 'למרכז את התמונה', dark: 'חשוך מדי', big: 'קרוב מדי', time: 'יפה יותר בשעה אחרת' };

/** הנושא הטוב ביותר מתוך רשימת שיפוטים: ציון, ואז גודל ומרכוז */
export const better = (a, b) => (!b ? true : a.g !== b.g ? a.g > b.g : a.p.s - Math.abs(a.p.x) * 0.2 > b.p.s - Math.abs(b.p.x) * 0.2);
/** שעה בתוך טווח [מ, עד], גם טווח שעובר את חצות */
export const inHours = (t, r) => !r || (r[0] <= r[1] ? t >= r[0] && t <= r[1] : t >= r[0] || t <= r[1]);
/** מאיזו תמונה מוותרים כשאין מקום: הישנות ביותר, אף פעם לא מועדפת, באלבום או תלויה בבית. rows — כל התמונות, מכל המשבצות */
export function prune(rows, gid, { perGame, bytes }) {
  const free = rows.filter((r) => !r.fav && !r.pin && !r.hung).sort((a, b) => a.t - b.t), out = new Set();
  let mine = rows.filter((r) => r.gid === gid).length, sum = rows.reduce((a, r) => a + (r.bytes || 0), 0);
  for (const r of free) { if (mine <= perGame) break; if (r.gid === gid) { out.add(r); mine--; sum -= r.bytes || 0; } }
  for (const r of free) { if (sum <= bytes) break; if (!out.has(r)) { out.add(r); sum -= r.bytes || 0; } }
  return [...out];
}

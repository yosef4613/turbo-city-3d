// הקרקע סביב בית השכן (דגם 7). הבעלים: "צריך שהמדרון והכניסה והכביש יהיו מתאימים לבית". כמו במקור: הרחוב והחניה בגובה הקומה העליונה,
// והמגרש יורד לאורך הבית אל החצר. הבית עומד לאורך רחוב העננים, שיורד דרומה: בצד הגבוה נכנסים מהכביש ישר לחניה, ובצד הנמוך החצר.
// פונקציות טהורות, בלי הקצאות: siteHeight נקראת מ-terrain.js (הגובה של כל המשחק: רכבים, הליכה, צמחייה), והשאר — לרשת הקרקע שליד הקירות
// (world/site_ground.js) ולאריחי השטח (world/terrain_gen.js). המקומי: x = X − ox, z = Z − oz, בלי סיבוב (home.json חייב להתאים, נבדק ב-tests/home/site7.mjs).
export const SITE = { ox: 3342.5, oz: 838.5, base: 109.3, rotY: 0 };
export const DECK = 2.87;                                         // גובה החניה מעל הרצפה התחתונה
export const APRON = { x0: -10.4, x1: 9.4, z0: -22.4, z1: -9.9 }; // הרחבה שלפני החניה, והחניה עצמה
export const LANE = { z: -19.35, hw: 2.85, x0: -16.6, x1: -10.4, y0: 2.34 }; // הכניסה לרכב מרחוב העננים. y0 — גובה הקרקע הטבעית בשולי הכביש
// הצד החיצוני של קירות המגרש (כולל הבית הצמוד), נגד כיוון השעון מהפינה הצפון־מערבית. אותו מצולע כמו cfg.lot
export const LOT = [[-10.4, -16.3], [10.1, -16.3], [10.2, -9.9], [10.6, -9.9], [11.3, -6.9], [12.05, -1.9], [12.8, 3], [12.75, 8.2], [7.6, 10.4], [0.5, 11.75], [0.4, 12.4], [-2.8, 12.7], [-14.1, 12.7], [-14.15, 12.3], [-12.95, 5.9], [-12.05, 1.9], [-12.0, -0.1], [-10.95, -5.1], [-11.15, -5.1], [-10.15, -9.6], [-10.4, -10.4]];
// הגובה המרבי של הקרקע שצמודה לקירות המגרש מבחוץ, לאורך הבית: [z, y]. יורד כמו הקירות התומכים של הדגם; איפה שהקרקע הטבעית נמוכה מזה — היא נשארת
const PROF = [-60, 2.87, -15.6, 2.87, -10, 2.35, -6, 1.5, -3, 0.95, 0, 0.6, 3, 0.25, 6, 0.1, 13, 0];
const BOX = { x0: -16.8, x1: 17.4, z0: -28, z1: 12.9 }; // מעבר לזה הכול כמו שהיה: רחוב העננים, הכביש שמדרום, בית השחקן והווילה שממזרח
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function profile(z) { let i = 0; while (i < PROF.length - 4 && z > PROF[i + 2]) i += 2; const t = Math.min(1, Math.max(0, (z - PROF[i]) / (PROF[i + 2] - PROF[i]))); return PROF[i + 1] + (PROF[i + 3] - PROF[i + 1]) * t; }
export const inLot = (x, z) => { let c = false; for (let i = 0, j = LOT.length - 1; i < LOT.length; j = i++) { const zi = LOT[i][1], zj = LOT[j][1]; if (zi > z !== zj > z && x < ((LOT[j][0] - LOT[i][0]) * (z - zi)) / (zj - zi) + LOT[i][0]) c = !c; } return c; };
export const laneY = (x) => LANE.y0 + (DECK - LANE.y0) * ss(LANE.x0, LANE.x1, x);

// h — הגובה הטבעי; מחזיר את הגובה אחרי ההתאמה למגרש
export function siteHeight(X, Z, h) {
  const x = X - SITE.ox, z = Z - SITE.oz; if (x <= BOX.x0 || x >= BOX.x1 || z <= BOX.z0 || z >= BOX.z1) return h;
  // המשטחים הישרים: הרחבה והחניה; ובתוך המגרש — מתחת לרצפת החצר
  if (z > APRON.z0 && z < APRON.z1 && x > APRON.x0 && x < APRON.x1) return SITE.base + DECK;
  if (z >= APRON.z1 && inLot(x, z)) return SITE.base - 0.1;
  // הקרקע שליד הקירות יורדת עם הבית, ונמוגה אל הקרקע הטבעית עוד לפני הכביש ולפני השכנים
  let y = h;
  if (z > -16.3) { const P = SITE.base + profile(z), west = x < 0, d = west ? Math.max(0, (z < -9.6 ? -10.4 : z < 0 ? -11.4 : -12.2 - z * 0.16) - x) : Math.max(0, x - (z < -7 ? 10.6 : 12.4)); if (P < h) y += (P - h) * (1 - ss(0.2, west ? 2.6 : 4.6, d)) * ss(-16.3, -13.5, z); }
  // הרחבה: בלי מדרגה בשוליים
  if (z < -9.9) { const ex = Math.max(APRON.x0 - x, x - APRON.x1, 0), ez = Math.max(APRON.z0 - z, 0), q = 1 - ss(0.3, 5, Math.sqrt(ex * ex + ez * ez)); y += (SITE.base + DECK - 0.04 - y) * q; }
  // הכניסה לרכב: מגובה הכביש אל הרחבה
  if (x < LANE.x1) { const v = 1 - ss(LANE.hw + 0.3, LANE.hw + 2.6, Math.abs(z - LANE.z)); y += (SITE.base + laneY(x) - y) * v * ss(BOX.x0, BOX.x0 + 1.2, x); }
  return y;
}
// ---------- הקרקע המצוירת ----------
// אריח השטח הוא רשת של 4–50 מ', ולידי קירות תומכים הוא היה נכנס לתוך החצר והחדרים. לכן ברדיוס הזה מהמגרש מציירים רשת קרקע צפופה (ground7.js),
// וקודקודי האריח שכל המשולשים שלהם מכוסים בה יורדים למטה
// רוחב הטבעת: 14 מ' לצד הרחוב והחצר, וצר יותר לצפון (הרחבה) ולמזרח (הווילה השכנה)
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
export const lotDist = (x, z) => { let d = 1e9; for (let i = 0, j = LOT.length - 1; i < LOT.length; j = i++) d = Math.min(d, segD(x, z, LOT[j], LOT[i])); return inLot(x, z) ? -d : d; };
export const ringAt = (x, z) => { const w = 8.5 + 5.5 * ss(-16.3, -8, z); return w + (7 - w) * ss(3, 10, x); };
/** כמה להוריד קודקוד של אריח עם תאים בגודל cell (מ'); 0 — לא נוגעים */
export function tileSink(X, Z, cell) {
  const x = X - SITE.ox, z = Z - SITE.oz; if (x < -30 || x > 24 || z < -28 || z > 28) return 0;
  return lotDist(x, z) < Math.min(ringAt(x - cell, z - cell), ringAt(x + cell, z - cell), ringAt(x + cell, z + cell)) - cell * 1.42 ? 9 : 0;
}
// ---------- הגמר לאורך קירות המגרש מבחוץ ----------
// שורת שיחים צמודה לקיר החצר (צד רחוב העננים והצד הדרומי), ולפניה מסלעה נמוכה: השיפוע מהמדרכה נגמר בצמחייה ולא בקיר חשוף.
// נכנסים לרשימת השיחים של השטח (world/vegetation.js) — בלי רשת ובלי קריאת ציור נוספת. [x, z, גודל, סוג: 0 שיח, 1 פורח, 2 אבן]
const EDGE = [[-10.95, -5.1], [-12.0, -0.1], [-12.05, 1.9], [-12.95, 5.9], [-14.15, 12.3], [-14.1, 12.7], [-2.8, 12.7], [0.4, 12.4]];
export function siteShrubs() {
  const out = []; let s = 0, n = 0;
  for (let i = 0; i + 1 < EDGE.length; i++) {
    const [ax, az] = EDGE[i], dx = EDGE[i + 1][0] - ax, dz = EDGE[i + 1][1] - az, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; // החוצה
    for (; s < l; n++) {
      const r = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, q = Math.abs(Math.sin(n * 78.233) * 9631.77) % 1, t = s / l, o = 0.62 + 0.18 * r;
      out.push([SITE.ox + ax + dx * t + nx * o, SITE.oz + az + dz * t + nz * o, 0.62 + 0.3 * r, n % 4 === 2 ? 1 : 0]);
      if (n % 2) { const w = 1.5 + 0.5 * q; out.push([SITE.ox + ax + dx * t + nx * w, SITE.oz + az + dz * t + nz * w, 0.5 + 0.35 * q, 2]); }
      s += 0.95 + 0.35 * q;
    }
    s -= l;
  }
  return out;
}

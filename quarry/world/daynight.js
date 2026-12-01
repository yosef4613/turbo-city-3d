/* ===== quarry/world/daynight.js — השעון, יום ולילה: חוקים ומספרים (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074d_world_daynight.js (WLD, ‏wldSun, ‏wldSkyAt, ‏wldVeils) ו-070_D4_p330.js (G84_CLOCK, ‏gameClock). בלי ציור:
   רק השעה → ערך הלילה, גוון השקיעה, השלב (יום / שקיעה / דמדומים / לילה / זריחה), וצבעי האווירה (כמספרים — בתלת־ממד הם הופכים לצבע
   האור, לשמיים ולערפל; במקור הם היו שכבות שקופות מעל המסך).
   בלי עונות (PLAN סעיף 2 — גרסה 2): sea = 0 (קיץ) בברירת המחדל; הפרמטר נשאר — 0 קיץ … 1 חורף.
   חדש כאן: sunDir() — כיוון השמש בצירים שלנו (X מזרח, Y למעלה, Z דרום), כדי שהשמש תשקע מעל המפרץ שבמערב. ===== */

/** השעון: rate — דקות משחק לכל שנייה אמיתית (0.5 → יממה = 48 דקות), start — 07:00 */
export const CLOCK = { rate: .5, start: 420 };
export const PHASE_HE = { day: 'יום', sunset: 'שקיעה', dusk: 'דמדומים', night: 'לילה', dawn: 'זריחה' };
/** ערך הלילה נשמר במדרגות של 1/8 (במקור — כדי לרענן מטמונים רק בהחלפת מדרגה); המדרגות שמשנות תמונה: 0 / 0.5 / 1 */
export const NIGHT_STEPS = 8;
/** צבעי האווירה של המקור (RGB 0–255, ושקיפות): הלילה, השקיעה, העננים / הגשם, הסביבה בלילה, והאור החם */
export const SKY_COLORS = { night: [12, 20, 50, .66], sunset: [255, 132, 48, .22], cloud: [72, 82, 98], amb: [78, 92, 140], warm: [255, 196, 140], winter: [200, 214, 234, .07] };

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u) };

/** הזריחה והשקיעה בדקות מחצות: קיץ 05:45 / 19:30, חורף 06:30 / 17:00 */
export function sunTimes(sea) { const s = clamp(+sea || 0, 0, 1); return { rise: 345 + 45 * s, set: 1170 - 150 * s } }

/** השמיים בדקה של היום (0…1440): night — רציף (0.5 בדיוק בשקיעה ובזריחה, מעבר של 90 דקות), warm — עוצמת הכתום, phase — השלב */
export function skyAt(min, sea) {
  const S = sunTimes(sea), R = S.rise, T = S.set, m = ((min % 1440) + 1440) % 1440; let night = 0, warm = 0, phase = 'day';
  if (m >= T - 45 && m <= T + 45) night = smooth((m - (T - 45)) / 90); else if (m >= R - 45 && m <= R + 45) night = 1 - smooth((m - (R - 45)) / 90); else if (m > T + 45 || m < R - 45) night = 1;
  if (m >= T - 100 && m < T - 10) warm = smooth((m - (T - 100)) / 90); else if (m >= T - 10 && m < T + 45) warm = 1 - smooth((m - (T - 10)) / 55);
  else if (m >= R - 35 && m < R + 5) warm = smooth((m - (R - 35)) / 40) * .85; else if (m >= R + 5 && m < R + 70) warm = .85 * (1 - smooth((m - (R + 5)) / 65));
  if (m >= T - 60 && m < T) phase = 'sunset'; else if (m >= T && m < T + 45) phase = 'dusk'; else if (m >= T + 45 || m < R - 45) phase = 'night'; else if (m >= R - 45 && m < R + 40) phase = 'dawn';
  return { night: +night.toFixed(4), warm: +warm.toFixed(4), phase, he: PHASE_HE[phase], rise: R, set: T, min: m, step: Math.round(night * NIGHT_STEPS) / NIGHT_STEPS };
}

/** השכבות של המקור (wldVeils) כרשימת [r,g,b,a] — סדר ההחלה: חורף, עננים/גשם, שקיעה, לילה. cloud / rain — מ-weather.js */
export function veils(sky, cloud, rain, sea) {
  const d = sky.night, L = [], wi = clamp(+sea || 0, 0, 1); if (wi > .004) L.push([200, 214, 234, .07 * wi]);
  const o = clamp(((cloud || 0) - .3) / .7, 0, 1); if (o > .004 || (rain || 0) > .004) L.push([72, 82, 98, .15 * o + .1 * (rain || 0)]);
  if (sky.warm > .004) L.push([255, 132, 48, .22 * sky.warm * (1 - .45 * d)]); if (d > .004) L.push([12, 20, 50, .66 * d]); return L;
}

/** חדש (3D): כיוון השמש — וקטור יחידה (X מזרח, Y למעלה, Z דרום). קשת מהמזרח (בזריחה) דרך הדרום (בצהריים, גובה maxElev) אל המערב (בשקיעה);
    בלילה — מתחת לאופק. גם moonDir: הפוך לשמש, נמוך (לתאורת לילה כחולה). */
export function sunDir(min, sea, maxElev) {
  const S = sunTimes(sea), m = ((min % 1440) + 1440) % 1440, el0 = (maxElev == null ? 72 - 25 * clamp(+sea || 0, 0, 1) : maxElev) * Math.PI / 180;
  const day = S.set - S.rise; let u = (m - S.rise) / day; if (u < -.5) u += 1440 / day;   // 0 בזריחה, 1 בשקיעה
  const az = Math.PI * u;                                    // 0 מזרח → π/2 דרום → π מערב
  const el = Math.sin(Math.PI * u) * el0;                    // שלילי בלילה
  const x = Math.cos(az) * Math.cos(el), z = Math.sin(az) * Math.cos(el), y = Math.sin(el);
  return { x, y, z, elevDeg: el * 180 / Math.PI, up: y > 0 };
}

/** השעון של המשחק (gameClock של המקור): worldS — שניות של עולם (בלי ההשהיות). now() → {day (מ-1), min (בדקות מחצות), hour, minute, abs (דקות מתחילת יום 1)} */
export function createClock(opt) {
  const C = Object.assign({ rate: CLOCK.rate, start: CLOCK.start, base: null }, opt || {});
  function now(worldS) { if (C.base == null || !Number.isFinite(C.base)) C.base = C.start - worldS * C.rate; const m = C.base + worldS * C.rate, d = Math.floor(m / 1440), mod = m - d * 1440;
    return { day: d + 1, min: mod, hour: Math.floor(mod / 60), minute: Math.floor(mod % 60), abs: m, H: m / 60 } }
  /** קפיצה לשעה (תמיד קדימה — מחר אם השעה כבר עברה היום) */
  function set(worldS, h, mi) { const cur = now(worldS), t = (cur.day - 1) * 1440 + ((+h % 24 + 24) % 24) * 60 + (+mi || 0); C.base = (t <= cur.abs - 1e-6 ? t + 1440 : t) - worldS * C.rate; return now(worldS) }
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  return { C, now, set, hm, save: () => ({ v: 1, base: C.base, rate: C.rate }), load: o => { if (o && Number.isFinite(o.base)) { C.base = o.base; if (o.rate > 0) C.rate = o.rate } else C.base = null } };
}

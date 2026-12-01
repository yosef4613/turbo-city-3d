// ציור ואווירה — השמש, הירח ועקומות האור לפי השעה (בלי three: פונקציות טהורות, נבדקות גם ב-node).
// המקור: quarry/world/daynight.js (sunDir — קשת ממזרח דרך הדרום למערב, השקיעה מעל המפרץ שבמערב),
// מותאם לתנ"ך העיצוב (PLAN 15.2): זריחה 06:00 במזרח, שקיעה 19:00 במערב, 72° בצהריים,
// שעת זהב 17:00–18:45 (25° → 3°), דמדומים 18:45–20:00, לילה 20:00–05:30.
// צירים: X מזרחה, Y למעלה, Z דרומה.

export const RISE = 6;
export const SET = 19;
const DEG = Math.PI / 180;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// עקומה מונוטונית (Fritsch–Carlson) דרך נקודות [x, y]
function monotone(points) {
  const n = points.length, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// גובה השמש במעלות לפי השעה. ביום — לפי טבלת 15.2; בלילה — מתחת לאופק (עד −40° בחצות)
const ELEV = monotone([
  [-5, -40], [0.5, -40], [4.5, -18], [5.5, -6], [6, 0], [7.5, 15], [12.5, 72], [17, 25], [18.75, 3], [19, 0], [20, -10], [21.5, -25], [24.5, -40], [29, -40],
]);
export function sunElevationDeg(tod) {
  let t = ((tod % 24) + 24) % 24;
  if (t < 0.5) t += 24;
  return ELEV(t);
}

// כיוון השמש (וקטור יחידה): אזימוט ממזרח (06:00) דרך הדרום (12:30) למערב (19:00), ממשיך מתחת לאופק בלילה
export function sunDir(tod) {
  const t = ((tod % 24) + 24) % 24;
  let u = (t - RISE) / (SET - RISE);
  if (u < -0.4) u += 24 / (SET - RISE);
  const az = Math.PI * u;
  const el = sunElevationDeg(t) * DEG;
  return { x: Math.cos(az) * Math.cos(el), y: Math.sin(el), z: Math.sin(az) * Math.cos(el), elevDeg: el / DEG };
}

// הירח: מנוגד לשמש באזימוט, מעט מוסט לדרום (שיראו אותו מעל העיר), גובה מרבי ~55°
export function moonDir(tod) {
  const s = sunDir(tod);
  const el = clamp(-s.elevDeg, -30, 55) * DEG;
  let ax = -s.x, az = -s.z * 0.6 + 0.35;
  const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
  return { x: ax * Math.cos(el), y: Math.sin(el), z: az * Math.cos(el), elevDeg: el / DEG };
}

// ---------- עקומות האור לפי השעה (PLAN 15.2) ----------
// כל מפתח: [שעה, ערך]; צבעים — מספר hex. אינטרפולציה חלקה בין המפתחות, מחזורית ב-24 שעות.
const K = {
  // השמש: צבע ועוצמה
  sunColor: [[5.8, 0xff9a6a], [6.6, 0xffb98a], [7.5, 0xffe2c4], [9, 0xfff4e5], [16, 0xfff4e5], [17, 0xffd29a], [17.8, 0xffb46b], [18.5, 0xffa257], [18.9, 0xff8a48], [19.2, 0xff7040]],
  sunInt: [[5.8, 0], [6.3, 0.6], [7, 1.2], [7.5, 2.0], [9, 3.0], [16, 3.0], [17, 2.6], [18, 2.4], [18.6, 2.0], [18.85, 1.1], [19.1, 0.15], [19.3, 0]],
  // אור הסביבה (Hemisphere): שמיים / קרקע / עוצמה
  hemiSky: [[0, 0x3a5490], [5, 0x3a5288], [6, 0xc79aa0], [7.5, 0xd6dfe6], [12, 0xdbe3ea], [16.5, 0xdde2e4], [17.5, 0xf0d2b4], [18.6, 0xe6b49a], [19.3, 0x8e6c96], [20, 0x3d4c84], [21, 0x3a5490]],
  hemiGround: [[0, 0x30261e], [5.5, 0x30261e], [6.5, 0x6a5848], [8, 0xa08a6a], [16.5, 0xa08a6a], [18, 0x8a6a48], [19, 0x4a3428], [20, 0x30261e], [21, 0x30261e]],
  hemiInt: [[0, 1.1], [5, 1.1], [6, 0.6], [7.5, 0.55], [12, 0.55], [16.5, 0.55], [17.6, 0.75], [18.6, 0.95], [19.2, 0.8], [20, 0.9], [21, 1.1]],
  // סביבה מהשמיים (scene.environment) — כמה חזקה
  envInt: [[0, 0.9], [5.5, 0.9], [6.5, 0.6], [8, 0.42], [17, 0.5], [18.6, 1.0], [19.3, 0.85], [20.2, 0.9]],
  // הירח
  moonInt: [[0, 0.25], [5, 0.25], [5.8, 0.1], [6.2, 0], [19.2, 0], [19.8, 0.12], [20.4, 0.25]],
  // החשיפה ועוצמת ה-bloom (הטבלה)
  exposure: [[0, 1.25], [5, 1.25], [6, 1.05], [7, 1.0], [7.8, 0.9], [16.6, 0.9], [17.3, 1.0], [18.6, 1.0], [19.1, 1.15], [19.8, 1.18], [20.4, 1.25]],
  bloom: [[0, 1.2], [5, 1.2], [6, 0.7], [7, 0.6], [7.8, 0.35], [16.6, 0.35], [17.3, 0.6], [18.6, 0.65], [19.1, 0.9], [19.8, 1.0], [20.4, 1.2]],
  // צבע הערפל / האופק, וצבע הפיזור לכיוון השמש
  fog: [[0, 0x0e1a2e], [4.8, 0x101c30], [5.6, 0x4a4a62], [6.2, 0xd6a690], [7.2, 0xc9dceb], [9, 0xbfdff2], [16, 0xc2def0], [17, 0xd8d6cf], [17.8, 0xe8c9a6], [18.5, 0xe8ad86], [19, 0xc78a7e], [19.5, 0x6e5a7e], [20.1, 0x23304c], [21, 0x0e1a2e]],
  fogSun: [[0, 0x0e1a2e], [5.5, 0x6a4a50], [6.2, 0xffb07a], [7.5, 0xffe6c8], [9, 0xfff2df], [16, 0xfff2df], [17, 0xffd59c], [17.8, 0xffb46b], [18.6, 0xff9a55], [19.1, 0xf08a5d], [19.6, 0x9a5c7a], [20.2, 0x23304c], [21, 0x0e1a2e]],
  // צבע הזניט (לשמיים המשתקפים במים)
  zenith: [[0, 0x0b1424], [5, 0x101a30], [6, 0x5a6a9a], [7.5, 0x4a86cc], [9, 0x4a90d9], [16.5, 0x4a8ed6], [17.5, 0x5a88c4], [18.4, 0x6a7cb0], [19, 0x6b5c94], [19.6, 0x3a3462], [20.2, 0x141c34], [21, 0x0b1424]],
  // חום "שעת הזהב" (0..1) — לשמיים ולמים
  warm: [[5.6, 0], [6.3, 0.8], [7.4, 0], [16.4, 0], [17.4, 0.6], [18.4, 1], [19.0, 0.9], [19.6, 0.3], [20.2, 0]],
  // הלילה (0..1): כוכבים, אורות העיר
  night: [[0, 1], [4.8, 1], [5.9, 0.5], [6.6, 0], [18.7, 0], [19.4, 0.4], [20.1, 0.9], [20.6, 1]],
};

function hexToRgb(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
// srgb → linear (הצבעים בטבלה הם sRGB)
function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

function sampleKeys(keys, tod, isColor) {
  const n = keys.length;
  let t = ((tod % 24) + 24) % 24;
  // מחפשים את הזוג שמקיף את t, מחזורית
  let i = n - 1;
  for (let k = 0; k < n; k++) if (keys[k][0] <= t) i = k;
  let a = keys[i], b = keys[(i + 1) % n];
  let ta = a[0], tb = b[0];
  if (t < keys[0][0]) { a = keys[n - 1]; b = keys[0]; ta = a[0] - 24; tb = b[0]; }
  else if (i === n - 1) { tb = b[0] + 24; }
  const u = tb > ta ? smooth(0, 1, (t - ta) / (tb - ta)) : 0;
  if (!isColor) return lerp(a[1], b[1], u);
  const ca = hexToRgb(a[1]), cb = hexToRgb(b[1]);
  return [lerp(ca[0], cb[0], u), lerp(ca[1], cb[1], u), lerp(ca[2], cb[2], u)];
}

// three מחלק ב-0.6 בתוך ACESFilmic: החשיפה בטבלה (15.2) היא החשיפה האפקטיבית → כופלים ב-0.6
export const EXPOSURE_SCALE = 0.6;

const COLOR_KEYS = new Set(['sunColor', 'hemiSky', 'hemiGround', 'fog', 'fogSun', 'zenith']);

// כל ערכי האור לשעה: צבעים כ-[r,g,b] ב-sRGB (0..1); render ממיר ל-THREE.Color
export function lightingAt(tod) {
  const out = {};
  for (const k of Object.keys(K)) out[k] = sampleKeys(K[k], tod, COLOR_KEYS.has(k));
  out.exposure *= EXPOSURE_SCALE;
  const s = sunDir(tod), m = moonDir(tod);
  out.sun = s;
  out.moon = m;
  out.sunUp = s.y > -0.02;
  return out;
}

export const srgbToLinear = (rgb) => rgb.map(lin);

// השלב לפי 15.2 (לתיעוד ולבדיקות): dawn | day | golden | dusk | night
export function lookPhase(tod) {
  const t = ((tod % 24) + 24) % 24;
  if (t >= 5.5 && t < 7.5) return 'dawn';
  if (t >= 7.5 && t < 17) return 'day';
  if (t >= 17 && t < 18.75) return 'golden';
  if (t >= 18.75 && t < 20) return 'dusk';
  return 'night';
}

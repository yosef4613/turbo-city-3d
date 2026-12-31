// העונות (r8-seasons) — מקום אחד לכל המשחק: איזו עונה עכשיו (לפי ימי המשחק), הצבעים שלה, והמדים המשותפים לשיידרים.
// שנה = 28 ימי משחק: אביב, קיץ, סתיו, חורף — שבוע כל אחת, מיום ראשון עד שבת (כמו במשחק הישן). יום 1 הוא תחילת האביב.
// המעבר נמשך יום ורבע, מתחילת יום ראשון: השעון מדלג על שבת (shared/shabbat.js), ומעבר שהיה מתחיל בה היה קופץ.
// הצבע משתנה רק דרך מדים ודרך צבעי המופעים של העצים: אותן תוכניות שיידר, אותן קריאות ציור, בלי טעינה.
//   render מחשב פעם בפריים וקורא ל-setLook; הקרקע (world), העיר והצמחייה רק קוראות.
// השלג: בגבעות — מהפסגות ומטה, לפי קו גובה שיורד (tcSnow.w) ורק מצפון־מזרח (בעיר יש גגות גבוהים שהם לא הר). בעיר — אבק דק.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_NAME = { spring: 'אביב', summer: 'קיץ', autumn: 'סתיו', winter: 'חורף' };
export const SEASON_DAYS = 7;
const TURN = 1.25; // כמה ימים נמשך המעבר, מתחילת העונה

const fr = (v) => v - Math.floor(v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** מספר קבוע 0..1 ליום (לא משתנה בין טעינות) */
export function dayHash(day, salt = 0) {
  let h = Math.imul((day | 0) + 1, 2654435761) ^ Math.imul(salt + 7, 374761393);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let forced = null; // ?season=winter / setSeason — לבדיקות ולצילומים
export function forceSeason(id) { forced = SEASONS.includes(id) ? id : null; }

/** העונה ביום ובשעה: id, name, w — המשקל של כל עונה (סכום 1), dayOf — היום בעונה (מ-1), left — ימים עד הבאה, next, year — מספר השנה (מ-1) */
export function seasonAt(day, tod = 12) {
  if (forced) { const i = SEASONS.indexOf(forced); return { id: forced, name: SEASON_NAME[forced], w: SEASONS.map((s, k) => (k === i ? 1 : 0)), dayOf: 2, left: SEASON_DAYS - 1, next: SEASONS[(i + 1) % 4], year: 1 }; }
  const t = Math.max(0, (Math.max(1, day) - 1 + tod / 24) / SEASON_DAYS), i = Math.floor(t) % 4, f = fr(t), T = TURN / SEASON_DAYS;
  const w = [0, 0, 0, 0];
  // הערב הראשון של המשחק כבר אביב מלא (לא מגיעים מחורף)
  if (f < T && t >= 1) { const e = smooth(0, T, f); w[i] = e; w[(i + 3) % 4] = 1 - e; }
  else w[i] = 1;
  const year = Math.floor((Math.floor(Math.max(1, day)) - 1) / (SEASON_DAYS * 4)) + 1;
  const dayOf = ((Math.floor(Math.max(1, day)) - 1) % SEASON_DAYS) + 1;
  return { id: SEASONS[i], name: SEASON_NAME[SEASONS[i]], w, dayOf, left: SEASON_DAYS - dayOf + 1, next: SEASONS[(i + 1) % 4], year };
}

// ---------- המדים המשותפים ----------
// אובייקטים פשוטים ({x,y,z,w}): three לא משכפל אותם, וכל החומרים מקבלים את אותו ערך
export const SEASON_U = {
  tcSea: { value: { x: 1, y: 0, z: 0, w: 0 } },        // אביב, קיץ, סתיו, חורף
  tcSnow: { value: { x: 0, y: 0, z: 0, w: 110 } },     // שלג בגבעות 0..1, אבק שלג בעיר 0..1, הגדול מהם, קו השלג (מ')
  tcHold: { value: 0 },                                // שלג שמשימה מחזיקה בצפון 0..1 (render.holdSnow), בלי קשר לעונה
  tcRain: { value: 0 },                                // כמה גשם יורד עכשיו 0..1 (טבעות בשלוליות)
  tcNight: { value: 0 },                               // לילה 0..1 (render מעדכן בכל פריים): פריחה בהירה לא זוהרת בכחול הירח
  tcVegG: { value: { x: 1, y: 1, z: 1 } },             // מכפיל לירוק של צמחייה ירוקת־עד, שיחים ועשב
};
// גוון הירוק בכל עונה (מכפיל ליניארי על הצבע הקיים). r8-beauty: בלי חיזוק של הירוק — מול שמש חמה הוא יצא זרחני. עלה אמיתי
// מחזיר הרבה אדום ומעט כחול, ולכן האדום והכחול עולים והירוק יורד
const VEG = [[0.98, 0.93, 0.98], [1.07, 0.88, 0.9], [1.08, 0.87, 0.9], [0.84, 0.8, 0.9]];
export const LOOK = { w: [1, 0, 0, 0], rev: 0, snow: 0, dust: 0 }; // rev — עולה כשהצבעים השתנו די כדי לצבוע מחדש את העצים

let key = '';
/** w — משקלי העונות; snow — שלג בגבעות 0..1; dust — אבק שלג בעיר 0..1; hold — שלג שמשימה מחזיקה בצפון 0..1 */
export function setLook(w, snow, dust, hold = 0) {
  const S = SEASON_U.tcSea.value, N = SEASON_U.tcSnow.value, G = SEASON_U.tcVegG.value;
  S.x = w[0]; S.y = w[1]; S.z = w[2]; S.w = w[3];
  N.x = snow; N.y = dust; N.z = Math.max(snow, dust, hold); SEASON_U.tcHold.value = hold; N.w = 112 - 88 * snow;
  const mix = (k) => VEG[0][k] * w[0] + VEG[1][k] * w[1] + VEG[2][k] * w[2] + VEG[3][k] * w[3];
  G.x = mix(0); G.y = mix(1); G.z = mix(2);
  LOOK.snow = snow; LOOK.dust = dust;
  const k = w.map((v) => Math.round(v * 40)).join();
  if (k !== key) { key = k; LOOK.w = w.slice(); LOOK.rev++; }
}

// ---------- השלג בשיידר ----------
export const HILLS_XZ = [0.73, -0.68, 1420, 1620]; // הכיוון של הגבעות, ותחילת המעבר וסופו
export function hillsAt(x, z) { return smooth(HILLS_XZ[2], HILLS_XZ[3], HILLS_XZ[0] * x + HILLS_XZ[1] * z); }
// ההחזקה: מלאה מצפון ל-HOLD_Z[0], ונעלמת בהדרגה עד HOLD_Z[1] (בלי תלות בגובה: האגם והכפר ב-5–11 מ')
export const HOLD_Z = [60, 200];
/** כמה שלג מכסה נקודה (0..1): אותו חישוב כמו בשיידר, בלי הרעש */
export function snowAt(x, y, z) {
  const N = SEASON_U.tcSnow.value;
  return Math.max(N.x * hillsAt(x, z) * smooth(N.w, N.w + 26, y), N.y * 0.5, SEASON_U.tcHold.value * (1 - smooth(HOLD_Z[0], HOLD_Z[1], z)));
}
export const SEASON_DECL = 'uniform vec4 tcSea; uniform vec4 tcSnow; uniform float tcHold;';
export const SNOW_GLSL = /* glsl */`
float tcSnowK(vec3 w) {
  float hill = smoothstep(${HILLS_XZ[2].toFixed(1)}, ${HILLS_XZ[3].toFixed(1)}, dot(w.xz, vec2(${HILLS_XZ[0]}, ${HILLS_XZ[1]}))) * smoothstep(tcSnow.w, tcSnow.w + 26.0, w.y);
  return max(max(hill * tcSnow.x, tcSnow.y * 0.5), tcHold * (1.0 - smoothstep(${HOLD_Z[0].toFixed(1)}, ${HOLD_Z[1].toFixed(1)}, w.z)));
}
const vec3 TC_SNOW = vec3(0.70, 0.76, 0.84);
`;

// ---------- צבעי הקרקע ----------
// לכל צבע של ground_material.js (GROUND_COLORS): אביב, קיץ, סתיו, חורף. צבע שלא כאן — קבוע כל השנה
const GROUND_RAW = {
  grass: ['#86AC4C', '#A9A05A', '#A8954E', '#7E9C4E'], grassDeep: ['#587E3A', '#7F7C44', '#71683A', '#506C3A'], grassCool: ['#5F9048', '#92914F', '#8C7F45', '#5B7E49'],
  dry: ['#A9B65C', '#DDBE78', '#C79F62', '#A79C66'], dryDeep: ['#7E9148', '#AC8D50', '#94713F', '#7D774A'], olive: ['#7E9448', '#94904E', '#8E7C42', '#75803F'],
  maquis: ['#46683A', '#4C5E38', '#5C5A34', '#3E5636'], clover: ['#4F8240', '#6E7E44', '#80743E', '#4C7040'],
  lawn: ['#6CA046', '#87A04C', '#98964A', '#648C46'], lawn2: ['#8FBC58', '#ACB45E', '#B8A152', '#80A454'],
  wheat: ['#8CB24A', '#DDB65E', '#A98757', '#7FA24E'], crop: ['#6BA046', '#6B9446', '#948646', '#668A48'], stubble: ['#9FB05A', '#D2B87C', '#B8955E', '#94905C'],
  plough: ['#8C6C4A', '#94704F', '#8A6645', '#73563E'], dirt: ['#94785A', '#9C7F5E', '#8E6F50', '#7C6550'],
};
// (r8-beauty) אותם צבעים, פחות רוויים ומעט כהים: דשא אמיתי בשמש הוא זית־ירוק ולא ירוק של פלסטיק. רק מה שירוק (g > r) משתנה,
// לפי כמה הוא ירוק — קש, חריש ועפר נשארים. החישוב פעם אחת בטעינה
export function calmGreen(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  const k = clamp01((c[1] - c[0]) / 34) * 0.32, l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, to = [l * 1.03, l * 0.97, l * 0.74];
  return '#' + c.map((v, i) => Math.round((v + (to[i] - v) * k) * (1 - 0.16 * k)).toString(16).padStart(2, '0')).join('');
}
export const GROUND_SEASON = Object.fromEntries(Object.entries(GROUND_RAW).map(([k, a]) => [k, a.map(calmGreen)]));

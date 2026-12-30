// החומרים של העיר — הכול פרוצדורלי בשיידר (בלי טקסטורות): חלונות, חזיתות חנויות, רעפים, גלי פח, מכולות, אספלט, מרצפות.
// חומר אחד לכל הבניינים (facade) ואחד לכבישים, למדרכות ולסימונים (ground) — מעט קריאות ציור.
// המדים המשותפים (U) מתעדכנים פעם בפריים מ-index.js: לילה, אחוז חלונות דולקים, צבעי השמיים להשתקפות.
import * as THREE from 'three';
import { LAMPS_GLSL } from './lamps.js';
// (r4-gfx-streets) הקרקע וחזיתות החנויות (K.STORE, K.AWNING) — street/
import { STREET_UNIFORMS, STREAK_GLSL, GROUND_FRAG, GROUND_LAMP, GROUND_OUT, STORE_FRAG, STORE_END } from './street/shader.js';
import { groundTex } from './street/ground_tex.js';
import { buildGoodsTex } from './street/goods_tex.js';
import { leanFrag } from './facade_lean.js';
import { SEASON_U, SEASON_DECL, SNOW_GLSL } from '../../shared/season.js'; // r8-seasons
import { SEASON_ROOF, PUDDLE_GLSL } from '../../shared/season_city.js';

// סוגי המשטחים (aPar.x)
export const K = {
  PLAIN: 0, PUNCHED: 1, RIBBON: 2, CURTAIN: 3, SHOP: 4, METAL: 5, TILES: 6, VILLA: 7, CONTAINER: 8,
  LAMP: 9, ROOF: 10, GLASS: 11, GLOW: 12, LOUVER: 13, STORE: 14, AWNING: 15,
  // אבן מסותתת (r4-synagogue): aFac במטרים (לאורך הקיר, גובה). aPar.w: 0 נדבכים · 1 אבן חלקה גדולה · 2 חלון ויטראז' מקושת
  // (aFac.x — מטרים ממרכז החלון) · 3 זהב. aPar.z = 1 + אור לילה אפוי לכל קודקוד (תאורת הצפה חמה — בלי אורות חיים)
  ASHLAR: 18,
  // המספרים 16–19 מחולקים בין הענפים (המתאם, 23.12): ‏16 LOGGIA ו-17 INDUS (r4-gfx-buildings) · 18 ASHLAR (r4-synagogue) · 19 INDOOR
  INDOOR: 19, // פנים שרואים מבעד לזכוכית (r4-inside-towers): הצבע והאור אפויים בקודקוד, אותו דבר ביום ובלילה
  // r4-gfx-buildings: עמודת מרפסות (בליטה עם מרפסות עמוקות) · אולם/מחסן (u במטרים, ex = גובה הקיר)
  LOGGIA: 16, INDUS: 17,
  // r4-fortress: צוק, אבן גזית, חלק. aFac במטרים; aPar = (סוג, דגם, מצב, אור); צוק בדגם 1 = עפר. מצב 1 — בחוץ, האור נדלק בלילה (תאורת הצפה אפויה);
  // מצב 9 — בפנים: כל האור אפוי בקודקודים (בלי שמש שחודרת קירות ובלי אורות חיים)
  ROCK: 30, MASON: 31, FINE: 32,
  CARPAINT: 33, CARGLASS: 34, // מכוניות חונות (street/parked.js)
  // ground
  ASPHALT: 20, PAVERS: 21, CURB: 22, GRASS: 23, STONE: 24, CONCRETE: 25, DIRT: 26, KERB: 27, DECK: 28,
  // סבב 4: הסימונים (קווים, מעברי חצייה, כיסויים) — באותה רשת של הקרקע; הצבע מהקודקוד כמו שהוא, חלק יותר
  MARK: 29, // aPar.w: 0 קו · 1 גומת עץ · 2 פס מישושי · 3 הנמכת מדרכה (street/marks.js)
};

export const U = {
  uNight: { value: 0 },        // 0 יום … 1 לילה (האורות דולקים)
  uLit: { value: 0.5 },        // החלק של החלונות הדולקים
  uSkyTop: { value: new THREE.Color(0x4a90d9) },
  uSkyHor: { value: new THREE.Color(0xbfe3f5) },
  uSun: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
  uSunCol: { value: new THREE.Color(0xfff4e5) },
  uFakeEnv: { value: 1 },
  uTime: { value: 0 },
  uWet: { value: 0 },
  uIntDist: { value: 420 },  // מרחק ה-interior mapping של החלונות (סבב 4; קטן ב-low)
  // שלוליות האור של הפנסים (lamps.js): טקסטורת הנתונים, הרשת, הצבעים לפי סוג, כמה פנסים לתא (0 = כבוי)
  uLampTex: { value: null },
  uLampGrid: { value: new THREE.Vector4(0, 0, 1 / 16, 0) },
  uLampCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  uLampSlots: { value: 0 },
  // סבב 6: מתגי "זול" (מילוי פיקסלים על GPU משולב) — x רעש (vnoise/fbm2 → קבוע), y השתקפות השמיים המזויפת בזכוכית,
  // z חדרים בחלונות (interior mapping), w אור הפנסים על הקירות. ענף לפי uniform — בלי וריאנט שיידר. city.setCheap()
  uCheap: { value: new THREE.Vector4(0, 0, 0, 0) },
  uAmb: { value: 1 },        // עוצמת אור השמיים המפוזר על הבניינים (scene.environmentIntensity)
  // (r4-gfx-streets) מרקמי הקרקע, הסחורה בחלונות הראווה, ופנסי הרכב של השחקן: uHead = (x, z, y, עוצמה), uHeadDir = (כיוון x, z)
  uGndTex: { value: null }, uGoodsTex: { value: null },
  uHead: { value: new THREE.Vector4(0, 0, 0, 0) }, uHeadDir: { value: new THREE.Vector4(0, -1, 0, 0) },
  tcSea: SEASON_U.tcSea, tcSnow: SEASON_U.tcSnow, tcHold: SEASON_U.tcHold, tcRain: SEASON_U.tcRain, tcVegG: SEASON_U.tcVegG,
};

const COMMON = /* glsl */`
${SEASON_DECL} uniform vec3 tcVegG;
${SNOW_GLSL}
uniform float uNight; uniform float uLit; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uFakeEnv; uniform float uTime; uniform float uWet; uniform float uIntDist; uniform vec4 uCheap; uniform float uAmb;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ if (uCheap.x > 0.5) return 0.5; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm2(vec2 p){ if (uCheap.x > 0.5) return 0.5; return vnoise(p) * 0.6 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.1; }
// aa > 0 תמיד (סבב 3): smoothstep עם קצוות זהים = חלוקה באפס בזמן קומפילציה (D3D11 X4008 ב-Windows)
// r4-gfx-buildings: מעבר לינארי ברוחב הפיקסל במקום ארבעה smoothstep (אותו מראה, כשליש מהחישוב)
float bmask(vec2 p, vec2 lo, vec2 hi, vec2 aa){ vec2 k = 0.5 / max(aa, vec2(1e-4)); vec2 a = clamp((p - lo) * k + 0.5, 0.0, 1.0) * clamp((hi - p) * k + 0.5, 0.0, 1.0); return a.x * a.y; }
vec3 skyRefl(vec3 r){
  float up = clamp(r.y, -1.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyTop, sqrt(max(up, 0.0)));
  vec3 gnd = mix(uSkyHor * 0.62, vec3(0.24, 0.23, 0.21) * (1.0 - uNight * 0.85), smoothstep(0.0, 0.45, -up));
  vec3 c = mix(gnd, sky, smoothstep(-0.10, 0.06, up));
  if (uNight < 0.99) {
    // sd^12 ו-sd^192 בכפל בלבד (במקום pow)
    float sd = max(dot(r, uSun), 0.0) / max(length(r) * length(uSun), 1e-4);
    float s4 = sd * sd; s4 *= s4; float s12 = s4 * s4 * s4, sp = s12 * s12; sp *= sp; sp *= sp; sp *= sp;
    c += uSunCol * (sp * 6.0 + s12 * 0.25) * (1.0 - uNight);
  }
  return c;
}
`;

const VERT_HEAD = /* glsl */`
attribute vec2 aFac; attribute vec4 aPar;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
`;
const VERT_BODY = /* glsl */`
vFac = aFac; vPar = aPar;
vec4 cwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cwp = instanceMatrix * cwp;
#endif
vWPos = cwp.xyz;
`;

// ---------- החזיתות ----------
const FACADE_FRAG = /* glsl */`
float fKind = floor(vPar.x + 0.5);
float seed = floor(vPar.y + 0.5); float flH = max(vPar.z, 0.5); float ex = vPar.w;
// r4-gfx-buildings: השבר של aPar.y — גובה ראש הקיר (מתחת לגג/לכרכוב): צל המרזב וכרכוב לכל בניין בלי משולשים. 0 = לא ידוע
float wallTop = (vPar.y - seed) > 0.004 ? (vPar.y - seed) * 142.2222 : 0.0;
float glass = 0.0;       // כמה זכוכית בפיקסל
float lit = 0.0;         // כמה אור מבפנים (לילה)
vec3 litCol = vec3(1.0, 0.85, 0.62);
float rough = 0.85; float metal = 0.0; vec3 emis = vec3(0.0);
vec3 base = diffuseColor.rgb;
vec2 f = vFac;
vec2 aa = vec2(fwidth(f.x), fwidth(f.y / flH)) * 0.75 + 1e-4;
float far = smoothstep(0.18, 0.55, max(aa.x, aa.y));
float nf = 1.0 - far;
float col = floor(f.x); float fu = fract(f.x);
float flr = floor(f.y / flH); float fv = fract(f.y / flH);
float rnd = h31(vec3(seed, col, flr));
float rnd2 = h31(vec3(seed + 7.0, col + 131.0, flr + 77.0));
vec3 glassTint = vec3(0.075, 0.10, 0.12);
float avgCov = 0.0;
float jit = 0.0;
float gF0 = 0.13; vec3 gTint = vec3(1.0);   // כמה הזכוכית מחזירה שמיים במבט ישר, ובאיזה גוון
float roomK = 1.0;                          // כמה רואים את החדר ביום
float lobG = 0.0;                           // זכוכית של לובי (הפנים שלו מצוירים בענף שלו)
// ---- המרחב של הקיר: כיוון המבט והשמש ביחס לקיר, במטרים — לעומק אמיתי בפתחים (parallax) בלי משולשים ----
vec3 dWx = dFdx(vWPos), dWy = dFdy(vWPos);
float dUx = dFdx(f.x), dUy = dFdy(f.x);
vec3 Vw = vWPos - cameraPosition; float camD = length(Vw); Vw /= max(camD, 1e-3);
bool openK = fKind > 0.5 && (fKind < 4.5 || fKind == 7.0 || fKind == 11.0 || fKind > 15.5);
vec3 Ng = openK || fKind == 14.0 || fKind == 5.0 ? normalize((vec4(vNormal, 0.0) * viewMatrix).xyz) : vec3(0.0, 0.0, 1.0);
vec3 Tg = vec3(1.0, 0.0, 0.0);
float bw = 3.0, sunF = 0.0, sunOn = 0.0;
vec2 m2 = vec2(3.0, flH), pk = vec2(0.0), sk = vec2(0.0);
vec3 vd = vec3(0.0, 0.0, 1.0), sN = uSun;
if (nf > 0.005 && openK) {   // רק בקיר עם פתחים, ורק כשרואים אותם
  Tg = normalize(vec3(-Ng.z, 0.0, Ng.x) + vec3(1e-5, 0.0, 0.0));
  bw = clamp(length(vec2(dot(dWx, Tg), dot(dWy, Tg))) / max(length(vec2(dUx, dUy)), 1e-5), 0.3, 12.0);
  m2.x = bw;
  vd = vec3(dot(Vw, Tg), Vw.y, max(-dot(Vw, Ng), 0.05));
  pk = clamp(vd.xy / vd.z, -5.0, 5.0) / m2;             // כמה תאים זזים לכל מטר עומק
  sunF = dot(sN, Ng);
  sk = clamp(vec2(dot(sN, Tg), sN.y) / max(sunF, 0.08), -6.0, 6.0) / m2;
  sunOn = smoothstep(0.02, 0.14, sunF) * (1.0 - uNight);
}
vec2 wuv = vec2(fu, fv);                                   // המקום על מישור הזכוכית (אחרי העומק)
vec4 winR = vec4(0.0, 0.0, 1.0, 1.0);
float wShade = 1.0;                                        // צל הפתח על הזכוכית והמסגרת
// הבדלי גוון רחבים בקיר (זול — פועל גם ב-low, במקום הרעש): לא לוח צבע אחיד
vec2 pw = vec2(vWPos.x + vWPos.z, vWPos.y);
float blot = (far > 0.995 || fKind == 3.0 || fKind == 11.0 || fKind == 14.0) ? 0.0 : sin(pw.x * 0.37 + pw.y * 0.19 + seed) * sin(pw.y * 0.43 - pw.x * 0.13);
if (fKind == 1.0 || fKind == 4.0 || fKind == 16.0) {
  // חלונות בודדים (מגורים, אבן, לבן, דייגים): רוחב לפי fract(ex), וריאנט לפי floor(ex): 0 חווה, 1 אבן/תריסים, 2 מגורים/תריס גלילה.
  // ex >= 10 — קטע קיר מעל חנויות (בלי יסוד/לכלוך תחתון; קומה 0 כאן היא כבר קומה א׳)
  // ex >= 20 — חיפוי אבן בקומת הקרקע · ex >= 40 — עמודות מפרצים בצבע מבטא
  // ex >= 80·m — חומר הקיר (r4): 1 לבנים, 2 לוחות בטון טרומי, 3 טיח עם חריצים אופקיים
  // fKind 16 — עמודת מרפסות (בליטה אמיתית): כל מפרץ הוא מרפסת עמוקה עם מעקה
  float stack = step(15.5, fKind);
  float mat = floor(ex / 80.0);
  float exM = ex - mat * 80.0;
  float accent = step(39.5, exM);
  float exA = exM - accent * 40.0;
  float clad = step(19.5, exA);
  float exC = exA - clad * 20.0;
  float upper = step(9.5, exC);
  float exb = exC - upper * 10.0;
  float ww = (fKind == 4.0) ? 0.5 : mix(0.30, 0.62, fract(exb));
  float variant = floor(exb);
  float island = (variant == 1.0 && flH < 3.0) ? 1.0 : 0.0;   // דייגים (קומה נמוכה)
  float bH = h31(floor(base * 255.0) + vec3(1.7, 3.1, 5.3));  // לבניין (צבע הקודקוד אחיד לכל הבניין)
  float sc = fract(bH * 292.37);
  vec3 shc = island > 0.5
    ? (sc < 0.55 ? vec3(0.11, 0.30, 0.52) : sc < 0.8 ? vec3(0.13, 0.40, 0.42) : vec3(0.18, 0.36, 0.22))
    : variant == 0.0 ? vec3(0.36, 0.24, 0.15)
    : (sc < 0.34 ? vec3(0.17, 0.32, 0.21) : sc < 0.52 ? vec3(0.13, 0.28, 0.40) : sc < 0.8 ? vec3(0.38, 0.25, 0.15) : vec3(0.78, 0.78, 0.74));
  float pn = 0.5 + 0.38 * blot;
  if (uCheap.x < 0.5) { pn = vnoise(pw * 0.45) * 0.65 + 0.175; if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf; }
  base *= 0.92 + 0.14 * pn;
  float low = 1.0 - upper;
  // ---- החומר ----
  float stoneW = (variant == 1.0 && flH > 3.05) ? 1.0 : (clad > 0.5 && flr < 0.5 && f.y >= 0.0) ? 2.0 : 0.0;
  if (stoneW > 0.5) {
    // אבן מסותתת: נדבכים בגבהים מתחלפים, מישקים דקים וגוון שונה לכל אבן
    if (stoneW > 1.5) base = vec3(0.80, 0.71, 0.55) * (0.9 + 0.16 * fract(bH * 119.89)) * (0.94 + 0.1 * pn);
    vec2 st2 = vec2(f.x * 4.6, f.y / 0.31); st2.x += floor(st2.y) * 0.37 + 0.5 * h21(vec2(floor(st2.y), seed));
    vec2 aa2 = vec2(aa.x * 4.6, aa.y * flH / 0.31) * 1.3;
    float fade = 1.0 - smoothstep(0.22, 0.6, max(aa2.x, aa2.y));
    if (fade > 0.01) {
      float joint = 1.0 - bmask(fract(st2), vec2(0.025, 0.05), vec2(0.975, 0.95), aa2);
      vec2 sid = floor(st2) + vec2(seed, 3.0), fs = fract(st2);
      float bv = h21(sid);
      // חלק מהאבנים כפולות (מישק באמצע), שפה עליונה מוארת ותחתונה מוצלת, וסיתות גס מקרוב
      if (bv > 0.58) { float hj = 1.0 - smoothstep(0.012, 0.012 + aa2.x, abs(fs.x - 0.5)); joint = max(joint, hj); bv = fract(bv * 9.7 + step(0.5, fs.x) * 0.43); }
      float rel = 0.10 * smoothstep(0.78, 0.95, fs.y) - 0.16 * (1.0 - smoothstep(0.05, 0.24, fs.y));
      if (aa2.x < 0.06) rel += 0.10 * (h21(floor(vec2(f.x * 46.0, f.y * 17.0))) - 0.5) * (1.0 - aa2.x * 16.6);
      base *= 1.0 + rel * fade;
      vec3 stT = mix(vec3(1.03, 0.98, 0.90), vec3(0.95, 0.97, 1.02), h21(sid + 11.0));
      base *= mix(vec3(1.0), stT * (0.86 + 0.24 * bv) * (1.0 - 0.26 * joint), fade);
    }
  } else if (mat == 1.0) {
    // לבנים: שורות 9 ס"מ, מישק בהיר, גוון לכל לבנה
    vec2 bk = vec2(f.x * 10.0, f.y / 0.095); bk.x += mod(floor(bk.y), 2.0) * 0.5;
    vec2 aa2 = vec2(aa.x * 10.0, aa.y * flH / 0.095) * 1.3;
    float fade = 1.0 - smoothstep(0.25, 0.7, max(aa2.x, aa2.y));
    float joint = 0.22;
    if (fade > 0.01) { joint = 1.0 - bmask(fract(bk), vec2(0.03, 0.08), vec2(0.97, 0.92), aa2); base *= mix(1.0, 0.80 + 0.34 * h21(floor(bk) + seed), fade); }
    base = mix(base, base * 0.55 + vec3(0.26, 0.23, 0.19), joint * 0.6 * mix(0.35, 1.0, fade) * step(0.01, fade));
    // נדבך לבנים עומדות מעל כל קומה
    base *= 1.0 - 0.12 * bmask(vec2(0.5, fv), vec2(0.0, 0.93), vec2(1.0, 0.99), aa);
  } else if (mat == 2.0) {
    // לוחות בטון טרומי: תפר לכל מפרץ וקומה, גוון שונה ללוח
    float jn = 1.0 - bmask(vec2(fu, fv), vec2(0.012, 0.01), vec2(0.988, 0.99), aa);
    base *= (0.93 + 0.10 * h31(vec3(seed + 5.0, col, flr))) * (1.0 - 0.30 * jn * nf);
  } else if (mat == 3.0) {
    // טיח עם חריצים אופקיים בקומת הקרקע (רוסטיקה)
    float g3 = fract(f.y / 0.48); float aa3 = aa.y * flH / 0.48;
    base *= 1.0 - 0.22 * low * step(flr, 0.5) * (1.0 - smoothstep(0.05, 0.05 + aa3 + 0.02, min(g3, 1.0 - g3))) * (1.0 - smoothstep(0.3, 0.7, aa3));
  }
  if (accent > 0.5) {
    float ac = fract(bH * 230.27);
    vec3 accC = ac < 0.3 ? vec3(0.62, 0.33, 0.22) : ac < 0.55 ? vec3(0.34, 0.44, 0.52) : ac < 0.8 ? vec3(0.45, 0.52, 0.34) : vec3(0.50, 0.44, 0.37);
    float period = 3.0 + floor(fract(bH * 49.01) * 3.0);
    float isAcc = step(mod(col + floor(bH * 7.0), period), 0.5);
    base = mix(base, accC * (0.92 + 0.14 * pn), isAcc);
  }
  vec3 wallC = base;
  // מגע עם הקרקע: יסוד כהה, לכלוך נתזים והצללה שדועכת כלפי מעלה
  base *= 1.0 - low * (0.26 * exp(-max(f.y, 0.0) * 1.1) + 0.05 * (1.0 - smoothstep(0.0, 5.0, f.y)));
  float plinth = low * (1.0 - smoothstep(0.50, 0.50 + aa.y * flH + 0.02, f.y));
  base = mix(base, base * vec3(0.56, 0.55, 0.54) + vec3(0.02), plinth);
  // פס קומה (שפת התקרה / נדבך): לחלק מהבניינים בלבד, עם צל מתחתיו (לפי השמש) — לא לכל בית
  float slabOn = (flr > 0.5 || upper > 0.5) ? 1.0 : 0.0;
  float bandB = (variant == 1.0 || fract(bH * 70.63) < 0.55) ? 1.0 : 0.0;
  float slabB = bmask(vec2(0.5, fv), vec2(0.0, -0.1), vec2(1.0, variant == 1.0 ? 0.065 : 0.05), aa) * slabOn * bandB;
  base = mix(base, min(base * 1.12 + 0.05, vec3(1.0)), slabB * mix(0.9, 0.45, far));
  base *= 1.0 - 0.24 * smoothstep(0.90, 0.995, fv) * nf * bandB;
  // ראש הקיר: כרכוב בהיר (גג שטוח) וצל המרזב מתחתיו — אורך הצל לפי גובה השמש
  if (wallTop > 0.0) {
    float dT = wallTop - f.y;
    float shL = 0.22 + 0.45 * sunOn * clamp(sk.y * flH, 0.0, 3.0);
    float eA = 1.0 - smoothstep(shL * 0.75, shL + 0.12 + aa.y * flH, dT);
    base *= 1.0 - 0.42 * eA;
    base *= 1.0 - 0.14 * exp(-max(dT, 0.0) * 0.9);
  }
  // מה בכל מפרץ: דלת כניסה (קומת קרקע), מרפסת שקועה (טור שלם), או חלון עם תריסים
  float bayH = h31(vec3(seed + 3.0, col, 1.0));
  float isDoor = 0.0;
  if (stack < 0.5 && low > 0.5 && flr < 0.5) isDoor = step(abs(col - floor(h21(vec2(seed, 9.0)) * 2.0)), 0.5) * step(0.3, h21(vec2(seed, 4.0)));
  float balP = island > 0.5 ? 0.16 : variant == 2.0 ? (fract(exb) > 0.47 ? 0.34 : 0.18) : 0.0;
  float isBal = ((slabOn > 0.5 && bayH < balP) || stack > 0.5) ? 1.0 : 0.0;
  float wx0 = 0.5 - ww * 0.5, wx1 = 0.5 + ww * 0.5;
  // סוג הפתח לבניין: חלון רגיל / חלון גבוה (כמעט עד הרצפה) / חלון רחב ונמוך — ולא אותה תבנית בכל בית
  float wt = fract(bH * 155.49);
  float wy0 = variant == 1.0 ? 0.26 : wt < 0.28 ? 0.13 : wt > 0.80 ? 0.36 : 0.27, wy1 = wt > 0.80 ? 0.78 : 0.81;
  winR = vec4(wx0, wy0, wx1, wy1);
  float m = 0.0, m0 = 0.0, clo = 0.0;
  float roll = 0.0;
  float slatA = 1.0 - smoothstep(0.3, 0.8, aa.y * flH * 9.0);
  float slat = mix(0.9, 0.80 + 0.20 * smoothstep(0.25, 0.75, fract(f.y * 9.0)), slatA);
  float shut = 0.0;   // כמה מהשטח תריסים (לממוצע במרחק)
  float sideB = variant == 1.0 ? step(rnd2, island > 0.5 ? 0.8 : 0.6) : variant == 0.0 ? 1.0 : step(bH, 0.42) * step(rnd2, 0.85);
  float railT = fract(bH * 169.31);      // סוג המעקה: טיח מלא / מוטות / זכוכית
  vec3 railCol = railT > 0.62 ? min(wallC * 1.08 + 0.03, vec3(1.0)) : railT > 0.30 ? (bH > 0.7 ? vec3(0.80, 0.80, 0.78) : vec3(0.10, 0.11, 0.12)) : vec3(0.42, 0.55, 0.58);
  float railAvg = railT > 0.62 ? 0.95 : railT > 0.30 ? 0.42 : 0.55;
  if (far > 0.995) {
    // מסלול מהיר כשהמפרץ קטן מפיקסל: רק הממוצעים (מרפסת כהה / גוון התריסים)
    base = isBal > 0.5 ? mix(base * 0.42, railCol, 0.38 * railAvg) : mix(base, shc, 0.22 * sideB * (1.0 - isDoor));
    shut = sideB * ww;
  } else if (isBal > 0.5) {
    // מרפסת עמוקה (1.3 מ'): קיר אחורי עם דלת זכוכית, רצפה, תקרה וקירות צד — הקרן נכנסת פנימה, והשמש מציירת קו צל
    vec4 R = stack > 0.5 ? vec4(0.025, 0.055, 0.975, 0.955) : vec4(0.07, 0.03, 0.93, 0.92);
    float D = 1.3;
    m0 = bmask(vec2(fu, fv), R.xy, R.zw, aa);
    vec2 q = vec2(fu, fv) + pk * D;
    vec3 bk = wallC;
    float inB = step(R.x, q.x) * step(q.x, R.z) * step(R.y, q.y) * step(q.y, R.w);
    vec2 e = q + sk * D;
    float sl = sunOn * step(R.x, e.x) * step(e.x, R.z) * step(R.y, e.y) * step(e.y, R.w);
    float ao = 0.46 + 0.16 * (1.0 - smoothstep(0.0, 0.9, abs(q.x - 0.5) * 1.6)) - 0.12 * smoothstep(0.55, 0.95, q.y);
    bk *= inB > 0.5 ? mix(ao, 0.98, sl) : (q.y < R.y ? 0.62 : q.y > R.w ? 0.34 : 0.46);
    if (inB < 0.5 && q.y < R.y) bk = mix(bk, vec3(0.42, 0.38, 0.33), 0.5);
    vec4 dr = rnd < 0.5 ? vec4(0.16, 0.03, 0.62, 0.80) : vec4(0.36, 0.03, 0.86, 0.80);
    winR = dr; wuv = q;
    m = bmask(q, dr.xy, dr.zw, aa) * inB * m0;
    float drF = (bmask(q, dr.xy - vec2(0.02, 0.1), dr.zw + vec2(0.02), aa) * inB * m0 - m);
    bk = mix(bk, vec3(0.78), clamp(drF, 0.0, 1.0) * 0.7);
    wShade = mix(0.55, 1.0, sl);
    base = mix(base, bk, m0);
    // שפת הרצפה (הבליטה): בהירה, ומתחתיה התקרה של הקומה שמתחת
    base = mix(base, min(wallC * 1.10 + 0.04, vec3(1.0)), stack * (1.0 - m0) * 0.8);
    float railH = 0.38;
    float rail = bmask(vec2(fu, fv), vec2(R.x, -0.1), vec2(R.z, railH), aa) * step(R.y - 0.02, fv);
    float topRail = bmask(vec2(fu, fv), vec2(R.x, railH - 0.025), vec2(R.z, railH), aa);
    float barW = 26.0;
    float barA = 1.0 - smoothstep(0.25, 0.6, aa.x * barW);
    float bars = mix(0.34, 1.0 - smoothstep(0.14, 0.28, abs(fract(fu * barW) - 0.5)), barA);
    float railM = railT > 0.62 ? rail : railT > 0.30 ? clamp(topRail + (rail - topRail) * bars, 0.0, 1.0) : max(topRail, rail * 0.45);
    base = mix(base, railCol * (1.0 - 0.12 * rail * smoothstep(railH, 0.05, fv)), railM);
    base = mix(base, mix(wallC * 0.42, railCol, 0.38 * railAvg), far);
    m *= 1.0 - railM;
  } else if (isDoor > 0.5) {
    // דלת כניסה: עץ צבוע/כהה במסגרת בהירה, שקועה, עם צוהר זכוכית קטן
    vec4 R = vec4(0.33, -0.1, 0.67, 0.76);
    m0 = bmask(vec2(fu, fv), R.xy, R.zw, aa);
    vec2 q = vec2(fu, fv) + pk * 0.22;
    float inB = bmask(q, R.xy, R.zw, aa);
    float dfr = bmask(vec2(fu, fv), vec2(0.29, -0.1), vec2(0.71, 0.81), aa) - m0;
    float pnl = 1.0 - 0.3 * bmask(vec2(fract((q.x - 0.33) * 5.88), q.y), vec2(0.18, 0.08), vec2(0.82, 0.48), vec2(aa.x * 6.0, aa.y)) * nf;
    vec3 dcol = (variant == 1.0 && island < 0.5) ? vec3(0.26, 0.16, 0.09) : shc * 0.9;
    base = mix(base, min(wallC * 1.15 + 0.05, vec3(1.0)), dfr * nf);
    base = mix(base, mix(wallC * 0.5, dcol * pnl, inB), m0 * mix(1.0, 0.6, far));
    winR = vec4(0.37, 0.60, 0.63, 0.71); wuv = q;
    m = bmask(q, winR.xy, winR.zw, aa) * inB;
  } else {
    float streak = bmask(vec2(fu, fv), vec2(wx0 + 0.02, 0.0), vec2(wx1 - 0.02, wy0 - 0.05), aa) * smoothstep(0.0, wy0, fv);
    base *= 1.0 - 0.09 * streak * nf;
    float side = sideB;
    shut = side * ww;
    // רק באזור החלון והתריסים (הקיר שביניהם לא משלם על כל המסכות)
    if (abs(fu - 0.5) < ww + 0.05 + aa.x * 2.0 && fv > wy0 - 0.26 - aa.y * 2.0 && fv < wy1 + 0.08 + aa.y * 2.0) {
    // חלון שקוע בקיר: אדן בולט עם צל, מזוזות ומשקוף בעומק אמיתי, ובחלק מהבניינים — מסגרת אבן מסביב
    m0 = bmask(vec2(fu, fv), winR.xy, winR.zw, aa);
    float closed = side * step(rnd2, 0.2);
    float D = variant == 1.0 ? 0.34 : 0.20;
    vec2 q = vec2(fu, fv) + pk * D;
    wuv = q;
    float inB = bmask(q, winR.xy, winR.zw, aa);
    m = m0 * mix(inB, 1.0, max(far, closed));
    if (sunOn > 0.0) wShade = mix(1.0, mix(0.62, 1.0, bmask(q + sk * D, winR.xy, winR.zw, aa + 0.01)), sunOn * nf);
    float surr = (variant == 1.0 || fract(bH * 101.03) < 0.4) ? 1.0 : 0.0;
    float frm = (bmask(vec2(fu, fv), vec2(wx0 - 0.035, wy0 - 0.03), vec2(wx1 + 0.035, wy1 + 0.05), aa) - m0) * surr;
    float sill = bmask(vec2(fu, fv), vec2(wx0 - 0.05, wy0 - 0.05), vec2(wx1 + 0.05, wy0 - 0.01), aa);
    float sillSh = bmask(vec2(fu, fv), vec2(wx0 - 0.045, wy0 - 0.08 - 0.035 * sunOn), vec2(wx1 + 0.045, wy0 - 0.05), aa);
    vec3 light = min(wallC * 1.13 + 0.045, vec3(1.0));
    base = mix(base, light, clamp(frm, 0.0, 1.0) * nf);
    base = mix(base, base * 0.55, sillSh * nf);
    base = mix(base, light, sill * nf);
    // פני העומק: משקוף כהה מלמטה, אדן מואר, מזוזה מוצלת
    vec3 rev = wallC * (q.y > winR.w ? 0.36 : q.y < winR.y ? 0.98 : (vd.x * dot(sN, Tg) < 0.0 ? 0.80 : 0.52));
    base = mix(base, rev, m0 * (1.0 - inB) * (1.0 - closed) * nf);
    // תריסים צדדיים מעץ: באבן/באי (רוב החלונות) ובחלק מבתי המגורים; חלקם סגורים; צל דק לידם
    vec2 shY = vec2(winR.y, winR.w);
    float sh = side * (bmask(vec2(fu, fv), vec2(wx0 - ww * 0.5 - 0.01, shY.x), vec2(wx0 - 0.01, shY.y), aa)
                     + bmask(vec2(fu, fv), vec2(wx1 + 0.01, shY.x), vec2(wx1 + ww * 0.5 + 0.01, shY.y), aa)) * (1.0 - closed);
    float shSh = side * (1.0 - closed) * bmask(vec2(fu, fv), vec2(wx0 - ww * 0.5 - 0.02, shY.x - 0.035), vec2(wx1 + ww * 0.5 + 0.03, shY.y), aa);
    base *= 1.0 - 0.22 * shSh * (1.0 - m0) * nf;
    base = mix(base, shc * slat, clamp(sh + closed * m0, 0.0, 1.0) * nf);
    m *= 1.0 - closed; clo = closed;
    // (r7-look) לא כל חלון זהה: מתחת לחלק מהם מזגן עם צל, ועל אדנים אחרים אדנית פרחים
    float xk = fract(rnd * 7.13 + rnd2 * 3.71);
    if (nf > 0.02 && xk < 0.36 && slabOn > 0.5) {
      vec2 ap = vec2((fu - 0.5) * bw, (fv - wy0) * flH), aM = vec2(aa.x * bw, aa.y * flH);
      if (xk < 0.18 && wy0 > 0.2 && variant != 1.0) {
        ap.x -= (xk - 0.09) * 3.0;
        float bx = bmask(ap, vec2(-0.40, -0.72), vec2(0.40, -0.19), aM);
        float shA = bmask(ap, vec2(-0.36, -0.90), vec2(0.50, -0.25), aM + 0.03) * (1.0 - bx);
        float rr = length(ap - vec2(-0.10, -0.455)), fan = 1.0 - smoothstep(0.19 - aM.x, 0.19 + aM.x, rr);
        vec3 acC = vec3(0.70, 0.69, 0.66) * (0.86 + 0.5 * (ap.y + 0.72)) * mix(1.0, 0.36 + 0.22 * step(0.5, fract(rr * 22.0)), fan);
        base = mix(base * (1.0 - 0.45 * shA * nf), acC, bx * nf);
      } else if (xk > 0.18) {
        float gt = 0.20 + 0.10 * sin(ap.x * 17.0 + rnd * 9.0) + 0.05 * sin(ap.x * 41.0), hwF = ww * bw * 0.5 - 0.02;
        float pot = bmask(ap, vec2(-hwF, -0.10), vec2(hwF, 0.06), aM), pl = bmask(ap, vec2(-hwF, 0.0), vec2(hwF, gt), aM) * (1.0 - pot);
        float dt = h21(floor(ap * 15.0) + seed);
        vec3 flC = xk < 0.25 ? vec3(0.62, 0.08, 0.10) : xk < 0.31 ? vec3(0.72, 0.42, 0.08) : vec3(0.52, 0.14, 0.44);
        vec3 grC = mix(vec3(0.07, 0.17, 0.04) * (0.7 + 0.9 * dt), flC, step(0.68, dt) * step(aM.x, 0.05));
        base = mix(base, mix(vec3(0.42, 0.20, 0.12), grC, pl), max(pot, pl) * nf);
        m *= 1.0 - max(pot, pl) * nf;
      }
    }
    // תריס גלילה (מגורים בלי תריסים צדדיים): ארגז מעל החלון והתריס חצי סגור
    if (variant == 2.0 && side < 0.5) {
      float yT = winR.w - (rnd2 - 0.4) * 0.85;
      roll = rnd2 > 0.4 ? smoothstep(yT - aa.y, yT + aa.y, q.y) : 0.0;
      vec3 rc2 = mix(vec3(0.70, 0.69, 0.66), wallC, 0.35) * slat * wShade;
      base = mix(base, rc2, roll * m * nf);
    }
    }
    if (variant == 2.0 && side < 0.5) shut = (rnd2 - 0.4) * 0.6 * ww * step(0.4, rnd2);
    // במרחק: התריסים בממוצע (צבע מעט לכיוון התריס)
    base = mix(base, mix(base, shc, 0.22 * side), far);
  }
  avgCov = ww * (winR.w - winR.y) * 0.85 * (1.0 - 0.5 * clamp(shut / max(ww, 0.01), 0.0, 1.0)) * (1.0 - 0.4 * isBal);
  glass = mix(m * (1.0 - roll), avgCov, far);
  if (uNight > 0.004) {
  // לכל בניין שיעור אחר של חלונות דולקים; במרחק — אשכולות חלונות (לא זוהר אחיד על כל הקיר)
  float pL = clamp(uLit * ((variant == 1.0 && flH > 3.05) ? 1.1 : 1.05) * mix(0.5, 1.5, fract(bH * 84.61)), 0.0, 0.95);
  float cl = step(h31(vec3(seed + 41.0, floor(f.x * 0.5), flr)), pL);
  lit = mix(step(rnd, pL) * m * (1.0 - roll * 0.9), avgCov * mix(0.12, 0.95, cl), far);
  float onW = step(rnd, pL);
  litCol = rnd2 < 0.74 ? vec3(1.0, 0.66, 0.34) : rnd2 < 0.92 ? vec3(1.0, 0.84, 0.62) : vec3(0.72, 0.85, 1.0);
  // האור מהחדר נשפך על המרפסת ועל שולי החלון
  emis += wallC * litCol * onW * uNight * nf * m0 * (1.0 - m) * (1.0 - roll) * (1.0 - clo) * (isBal > 0.5 ? 0.30 * exp(-1.6 * abs(wuv.x - 0.5 * (winR.x + winR.z))) : 0.10);
  }
}
else if (fKind == 2.0) {
  // סרט חלונות (משרדים): פס זכוכית שקוע לכל קומה, עמודונים, ולוחות חיפוי עם תפרים. ex: 0 חלק, 1 צלעות אנכיות,
  // 2 סרט גבוה עם גגון הצללה, 3 עמודים בולטים בין המפרצים
  float variant = floor(ex + 0.5);
  float y0R = variant == 2.0 ? 0.24 : 0.32, y1R = variant == 2.0 ? 0.90 : 0.86;
  float D = 0.32;
  float q = fv + pk.y * D, qx = f.x + pk.x * D;
  // (r7-look) גרעין אנכי (מדרגות ומעליות) שחוצה את הסרטים כל 6–10 מפרצים, בגוון משלו — הקיר לא רצף אחד של פסים זהים
  float bR = h31(floor(base * 255.0) + vec3(6.7, 1.9, 3.3)), perR = 6.0 + floor(bR * 5.0);
  float core = step(mod(col + floor(bR * 17.0), perR), 0.5) * step(3.5, flH * 2.0);
  vec3 coreC = bR < 0.35 ? vec3(0.42, 0.24, 0.16) : bR < 0.65 ? vec3(0.20, 0.23, 0.27) : vec3(0.60, 0.53, 0.42);
  float pier = variant == 3.0 ? 1.0 - bmask(vec2(fu, 0.5), vec2(0.11, 0.0), vec2(0.89, 1.0), aa) : 0.0;
  float slit = bmask(vec2(fu, 0.5), vec2(0.40, 0.0), vec2(0.60, 1.0), aa);   // חלון צר לכל הגובה בגרעין
  float m0 = bmask(vec2(0.5, fv), vec2(0.0, y0R), vec2(1.0, y1R), aa) * (1.0 - pier) * (1.0 - core * (1.0 - slit));
  float inB = bmask(vec2(0.5, q), vec2(0.0, y0R), vec2(1.0, y1R), aa);
  float m = m0 * mix(inB, 1.0, far);
  float mull = 1.0 - bmask(vec2(fract(qx * 2.0), 0.5), vec2(0.035, 0.0), vec2(0.965, 1.0), aa * 2.0);
  winR = vec4(0.0, y0R, 1.0, y1R); wuv = vec2(fract(qx), q);
  vec3 wallC = mix(base, coreC, core * 0.85) * (0.95 + 0.05 * blot);
  float jn = 1.0 - bmask(vec2(fu, 0.5), vec2(0.008, 0.0), vec2(0.992, 1.0), aa);
  wallC *= (0.95 + 0.08 * h31(vec3(seed, col, flr + 3.0))) * (1.0 - 0.28 * jn * nf);
  if (variant == 1.0) wallC *= mix(0.92, 0.80 + 0.24 * smoothstep(0.2, 0.8, abs(fract(f.x * 6.0) - 0.5) * 2.0), 1.0 - smoothstep(0.2, 0.6, aa.x * 6.0));
  // צל הרצועה הבולטת על הסרט, ונטיפים מתחתיו
  wallC *= 1.0 - 0.10 * smoothstep(y0R - 0.16, y0R, fv) * step(fv, y0R);
  wallC = mix(wallC, wallC * 1.10, bmask(vec2(0.5, fv), vec2(0.0, y1R), vec2(1.0, y1R + 0.035), aa) * nf);
  avgCov = (y1R - y0R) * (variant == 3.0 ? 0.78 : 1.0) * (1.0 - 0.8 * core);
  vec3 rev = wallC * (q > y1R ? 0.34 : 0.92);
  base = mix(wallC, rev, m0 * (1.0 - inB) * nf);
  wShade = mix(1.0, mix(0.58, 1.0, 1.0 - smoothstep(-0.02, 0.02, q + sk.y * D * (variant == 2.0 ? 2.5 : 1.0) - y1R)), sunOn * nf);
  glass = mix(m * (1.0 - mull * 0.85), avgCov, far);
  base = mix(base, vec3(0.30, 0.32, 0.34), m * mull * nf);
  if (uNight > 0.004) {
  // משרדים: קומות שלמות דולקות או חשוכות, וכמה חדרים בודדים
  float flOn = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.30);
  float rm = step(rnd, uLit * 0.36);
  lit = mix(max(flOn * step(0.2, rnd2), rm) * m, max(flOn * 0.5, rm * 0.8) * avgCov, far);
  litCol = h21(vec2(seed, flr)) < 0.62 ? vec3(1.0, 0.76, 0.48) : vec3(0.88, 0.94, 1.0);
  }
  gF0 = 0.20; gTint = vec3(0.80, 0.92, 1.0); roomK = 0.7;
  rough = 0.6;
}
else if (fKind == 3.0 || fKind == 11.0) {
  // קיר מסך: זכוכית מחזירה שמיים, עמודונים בעומק אמיתי ולוחות ספנדרל. ex: 0 — מסגרת כהה, 1 — מסגרת בהירה,
  // 2 — סנפירים אנכיים בהירים (עמוקים), 3 — פסים אופקיים אטומים לסירוגין, 4 — שבכת בטון עמוקה, 5 — עמודי אבן כל 3 מפרצים
  // ex >= 10 — מגדל גבוה: קומות טכניות (רפפות כהות) כל 19 קומות
  // ex >= 20 — לובי בקומת הקרקע: מואר בלילה תמיד (אור חם על המדרכה)
  float lobby = step(19.5, ex);
  float hiT = step(9.5, ex) * (1.0 - lobby);
  float variant = floor(ex - hiT * 10.0 - lobby * 20.0 + 0.5);
  vec3 tint0 = base;
  if (far > 0.99) {
    // רחוק: ממוצע המסגרת והזכוכית; בלילה — אשכולות חלונות
    avgCov = variant == 3.0 ? 0.55 : variant == 2.0 ? 0.78 : variant == 4.0 ? 0.60 : variant == 5.0 ? 0.72 : 0.92;
    vec3 fc = variant == 0.0 ? tint0 * 0.22 + vec3(0.035) : variant == 1.0 ? vec3(0.52, 0.56, 0.60) : vec3(0.70, 0.69, 0.66);
    float techF = hiT * step(6.0, flr) * step(mod(flr + floor(h31(floor(tint0 * 255.0) + vec3(1.7, 3.1, 5.3)) * 12.0), 19.0), 0.5);
    base = mix(mix(tint0 * 0.42, fc, 1.0 - avgCov), fc * 0.31, techF);
    glass = avgCov * (1.0 - 0.92 * techF);
    if (uNight > 0.004) {
      float clF = h31(vec3(seed + 5.0, floor(f.x * 0.5), flr)), flF = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.22);
      lit = lobby > 0.5 ? 0.68 : max(flF * 0.35, step(clF, uLit * 0.36)) * (0.25 + 0.45 * fract(clF * 37.0)) * (1.0 - techF);
      float lcF = fract(clF * 2.9 + 0.45 * flF);
      litCol = lobby > 0.5 ? vec3(1.0, 0.80, 0.54) : lcF < 0.62 ? vec3(1.0, 0.70, 0.38) : lcF < 0.85 ? vec3(1.0, 0.86, 0.66) : vec3(0.74, 0.87, 1.0);
    }
    glassTint = tint0 * 0.36;
    gTint = mix(vec3(0.74), clamp(tint0 * 2.2, 0.0, 1.10), 0.44);
    gF0 = variant == 1.0 ? 0.46 : 0.38; roomK = 0.45; metal = 0.25; rough = 0.35;
    if (fKind == 11.0) { gF0 = 0.14; gTint = vec3(1.0); roomK = 1.0; }
  } else {
  float cu = variant == 4.0 ? fract(f.x * 0.5) : variant == 5.0 ? fract(f.x / 3.0) : fu;
  float cs = variant == 4.0 ? 0.5 : variant == 5.0 ? 0.33333 : 1.0;    // תאים לכל מפרץ
  float mw = variant == 2.0 ? 0.10 : variant == 4.0 ? 0.10 : variant == 5.0 ? 0.12 : 0.028;
  float y0R = variant == 4.0 ? 0.12 : 0.06;
  float y1R = variant == 3.0 ? 0.62 : variant == 4.0 ? 0.88 : 0.965;
  float D = variant == 2.0 ? 0.42 : variant == 4.0 ? 0.65 : variant == 5.0 ? 0.40 : variant == 3.0 ? 0.22 : 0.10;
  vec2 aaC = vec2(aa.x * cs, aa.y);
  vec4 R = vec4(mw, y0R, 1.0 - mw, y1R);
  vec2 c0 = vec2(cu, fv), q = c0 + pk * vec2(cs, 1.0) * D;
  if (variant == 2.0 || variant == 5.0) { R.y = -1.0; R.w = 2.0; }
  float m0 = bmask(c0, R.xy, R.zw, aaC);
  float inB = bmask(q, R.xy, R.zw, aaC);
  float gm = m0 * mix(inB, 1.0, far);
  // קו רצפה דק בזכוכית (סנפירים/עמודים) ולוח ספנדרל אטום
  float sp = 1.0 - bmask(vec2(0.5, q.y - floor(q.y)), vec2(0.0, variant == 5.0 ? 0.26 : 0.20), vec2(1.0, 0.985), aa);
  float spOn = (variant == 0.0 || variant == 1.0 || variant == 2.0 || variant == 5.0) ? 1.0 : 0.0;
  avgCov = variant == 3.0 ? 0.55 : variant == 2.0 ? 0.78 : variant == 4.0 ? 0.60 : variant == 5.0 ? 0.72 : 0.92;
  vec3 stoneP = vec3(0.68, 0.63, 0.55);
  vec3 frameCol = variant == 0.0 ? tint0 * 0.22 + vec3(0.035) : variant == 3.0 ? vec3(0.76, 0.76, 0.74) : variant == 2.0 ? vec3(0.66, 0.69, 0.72)
                : variant == 4.0 ? vec3(0.74, 0.72, 0.68) : variant == 5.0 ? stoneP : vec3(0.52, 0.56, 0.60);
  // (r7-look) בטון ואבן מקרוב: מישקים בין הלוחות, גוון שונה לכל לוח ונזילות מתחת לאדן — לא צבע אחיד וחלק
  if (variant > 3.5 && nf > 0.02) {
    vec2 ej = vec2(min(cu, 1.0 - cu) / cs, min(fv, 1.0 - fv)), wj = vec2(0.012) + aa;
    float jq = max(1.0 - smoothstep(wj.x * 0.5, wj.x, ej.x), 1.0 - smoothstep(wj.y * 0.4, wj.y * 0.8, ej.y));
    float dr = h21(vec2(floor(f.x * 9.0), flr + seed));
    frameCol *= mix(1.0, (0.91 + 0.13 * h31(vec3(seed + 9.0, floor(f.x * cs + 0.5), floor(f.y / flH + 0.5)))) * (1.0 - 0.34 * jq) * (0.965 + 0.05 * blot)
      * (1.0 - 0.13 * step(0.55, dr) * smoothstep(0.0, y0R, fv) * step(fv, y0R)), nf);
  }
  vec3 rev = frameCol * (q.y > R.w ? 0.36 : q.y < R.y ? 0.95 : (vd.x * dot(sN, Tg) < 0.0 ? 0.82 : 0.50));
  float dark = 0.42;
  vec3 gBase = tint0 * dark;
  base = mix(frameCol, mix(rev, gBase, inB), m0);
  base = mix(base, mix(tint0 * 0.42, frameCol, 1.0 - avgCov), far);
  wuv = vec2(cu + (q.x - cu), q.y); winR = R;
  if (variant == 2.0 || variant == 5.0) winR = vec4(mw, 0.06, 1.0 - mw, 0.97);
  if (D > 0.15 && sunOn > 0.0) wShade = mix(1.0, mix(0.60, 1.0, bmask(q + sk * vec2(cs, 1.0) * D, R.xy, R.zw, aaC + 0.01)), sunOn * nf);
  glass = mix(gm, avgCov, far);
  // קומות טכניות: רפפות כהות כל כמה קומות במגדלים גבוהים
  float tech = hiT * step(6.0, flr) * step(mod(flr + floor(h31(floor(tint0 * 255.0) + vec3(1.7, 3.1, 5.3)) * 12.0), 19.0), 0.5);
  base = mix(base, frameCol * 0.35 * mix(1.0, 0.75 + 0.5 * step(0.5, fract(f.y * 3.0)), nf), tech);
  glass *= 1.0 - 0.92 * tech;
  // מסד גרניט כהה לאורך המדרכה
  if (lobby < 0.5) {
    float sk0 = (1.0 - smoothstep(0.42, 0.42 + aa.y * flH, f.y)) * step(-0.01, f.y);
    base = mix(base, vec3(0.15, 0.148, 0.145) * (0.85 + 0.3 * h21(vec2(floor(f.x * 1.5), seed))) * (1.0 + 0.5 * smoothstep(0.38, 0.41, f.y)), sk0); glass *= 1.0 - sk0;
  }
  float panel = h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr));   // גם גוון הלוח (בלי הגרלה נוספת)
  if (uNight > 0.004) {
  float flOn = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.22);
  float litR = max(flOn * step(0.22, panel), step(panel, uLit * 0.34)) * (1.0 - tech);
  float cl = h31(vec3(seed + 5.0, floor(f.x * 0.5), flr));
  lit = mix(litR * gm * (1.0 - 0.8 * sp * spOn) * (0.65 + 0.35 * fv), max(flOn * 0.35, step(cl, uLit * 0.36)) * (0.25 + 0.45 * fract(cl * 37.0)) * (1.0 - tech), far);
  lit = mix(lit, glass * (0.55 + 0.25 * fv), lobby);
  float lc = mix(panel * 2.9, cl * 2.9, step(0.5, far)) + 0.45 * flOn;
  litCol = fract(lc) < 0.62 ? vec3(1.0, 0.70, 0.38) : fract(lc) < 0.85 ? vec3(1.0, 0.86, 0.66) : vec3(0.74, 0.87, 1.0);
  if (lobby > 0.5) litCol = vec3(1.0, 0.80, 0.54);
  }
  glassTint = tint0 * 0.36 * (0.85 + 0.3 * fract(panel * 7.3 + col * 0.31));
  // לכל לוח זכוכית זווית מעט אחרת — ההשתקפות נשברת בין הלוחות
  jit = (panel - 0.5) * 0.075;
  gTint = mix(vec3(0.74), clamp(tint0 * 2.2, 0.0, 1.10), 0.44) * mix(1.0, 0.72, sp * spOn * nf);
  gF0 = variant == 1.0 ? 0.46 : 0.38; roomK = 0.45 * (1.0 - sp * spOn);
  if (fKind == 11.0) { gF0 = 0.14; gTint = vec3(1.0); roomK = 1.0; }
  metal = 0.25; rough = 0.35;
  // (r7-look) במבט קרוב מהמדרכה הזכוכית פחות מראה ויותר חלון: רואים את החדרים ולא לוח כחול אחיד
  float nr = 1.0 - smoothstep(12.0, 60.0, camD);
  gF0 *= 1.0 - 0.42 * nr; roomK = min(roomK * (1.0 + 1.3 * nr), 1.0);
  // לא כל העמודות זהות: בכל בניין רצועה אנכית בגוון אחר כל 7–12 מפרצים
  if (lobby < 0.5 && variant < 1.5) {
    float bc = h31(floor(tint0 * 255.0) + vec3(4.1, 8.3, 2.9)), per = 7.0 + floor(bc * 6.0);
    float strip = step(mod(col + floor(bc * 23.0), per), 1.5);
    gTint *= 1.0 - 0.34 * strip; glassTint *= 1.0 - 0.45 * strip;
  }
  // לובי (r7-look): קומת הקרקע של המגדלים הייתה שורת לוחות ריקים. עכשיו עמודי חיפוי, דלתות כניסה עם ידיות, גגון כהה, ומאחורי
  // הזכוכית אולם בעומק אמיתי: קיר עץ ואבן, מעליות, דלפק קבלה, צמחים, רצפה מבריקה ותקרה עם גופי תאורה
  if (lobby > 0.5 && nf > 0.01 && f.y > 0.0) {
    float lh = h31(floor(tint0 * 255.0) + vec3(9.1, 2.3, 4.7));
    float xm = fu * bw, y = f.y, ax = aa.x * bw, ay = aa.y * flH, tp = flH - 0.92;
    float p3 = mod(col, 3.0), dB = step(abs(mod(col + floor(lh * 5.0), 6.0) - 1.0), 0.5);
    float xL = mix(0.035, 0.27, step(p3, 0.5)), xR = bw - mix(0.035, 0.27, step(1.5, p3));
    vec3 clad = lh < 0.35 ? vec3(0.56, 0.48, 0.37) : lh < 0.7 ? vec3(0.13, 0.135, 0.145) : vec3(0.50, 0.50, 0.49);
    float jt = min(abs(fract(y / 0.9) - 0.5), 0.5);
    clad *= (0.90 + 0.16 * h21(vec2(floor(y / 0.9), floor((col + 1.0) / 3.0) + seed))) * (1.0 - 0.35 * smoothstep(0.5 - 0.012 - ay, 0.5, jt));
    vec2 pX = vec2(xm, y), aX = vec2(ax, ay);
    float open = bmask(pX, vec2(xL, mix(0.20, 0.0, dB)), vec2(xR, tp), aX);
    float fr = 1.0 - bmask(vec2(0.5, y), vec2(0.0, 0.0), vec2(1.0, 2.52), aX) * 1.0;
    fr *= 1.0 - bmask(vec2(0.5, y), vec2(0.0, 2.60), vec2(1.0, 9.0), aX);                       // משקוף ב-2.56 מ'
    float mid = 0.5 * (xL + xR);
    fr = max(fr, dB * step(y, 2.55) * max(1.0 - smoothstep(0.022, 0.022 + ax, abs(xm - mid)), 1.0 - smoothstep(0.05, 0.05 + ax, min(xm - xL, xR - xm))));
    float hd = dB * bmask(vec2(abs(xm - mid), y), vec2(0.07, 0.75), vec2(0.105, 1.65), aX);
    vec3 fas = mix(vec3(0.055, 0.058, 0.064), clad, step(tp + 0.30, y)) * (1.0 - 0.35 * smoothstep(0.25, 0.0, y - tp - 0.30) * step(tp + 0.30, y));
    vec3 wl0 = mix(clad, fas, step(tp, y)) * (1.0 - 0.32 * exp(-y * 2.2));
    // הפנים
    float px = f.x * bw; vec3 room; vec2 qB = vec2(px, y) + pk * m2 * 6.0;
    if (qB.y > 3.7) {
      float t = (3.7 - y) / max(vd.y, 1e-3); vec2 c2 = vec2(px + vd.x * t, vd.z * t), lq = fract(c2 / vec2(2.4, 1.5)) - 0.5;
      room = vec3(0.50, 0.48, 0.45) * (0.6 + 0.08 * c2.y) + vec3(1.25, 1.12, 0.90) * (1.0 - smoothstep(0.05, 0.08, abs(lq.y))) * (1.0 - smoothstep(0.36, 0.40, abs(lq.x)));
    } else if (qB.y < 0.0) {
      float t = y / max(-vd.y, 1e-3); vec2 c2 = vec2(px + vd.x * t, vd.z * t), ck = abs(fract(c2 / 1.2) - 0.5);
      room = vec3(0.52, 0.49, 0.44) * (0.50 + 0.09 * c2.y) * (1.0 - 0.25 * smoothstep(0.485, 0.5, max(ck.x, ck.y)));
    } else {
      float cell = floor(qB.x / 4.6), cx = fract(qB.x / 4.6) * 4.6, ch = h21(vec2(cell, floor(lh * 91.0)));
      float wt = fract(lh * 5.3);                                                                  // הקיר לבניין: עץ / שיש בהיר / אבן אפורה
      room = wt < 0.34 ? vec3(0.33, 0.22, 0.13) * (0.62 + 0.38 * step(0.22, fract(qB.x * 5.0)))
        : (wt < 0.7 ? vec3(0.62, 0.59, 0.54) : vec3(0.27, 0.29, 0.31)) * (0.86 + 0.18 * h21(floor(qB / vec2(1.5, 1.23)) + 7.0)) * (1.0 - 0.3 * step(0.97, max(fract(qB.x / 1.5), fract(qB.y / 1.23))));
      if (ch < 0.36) {                                                                           // שתי מעליות בקיר אבן
        room = vec3(0.50, 0.46, 0.40);
        float ex2 = abs(abs(cx - 2.3) - 1.05);
        if (qB.y < 2.35 && ex2 < 0.62) room = vec3(0.46, 0.48, 0.50) * (0.8 + 0.25 * qB.y / 2.35) * step(0.02, ex2);
        room += vec3(0.9, 0.6, 0.2) * step(abs(qB.y - 2.55), 0.05) * step(ex2, 0.2);
      } else if (ch < 0.66) room = mix(room, mix(vec3(0.62, 0.36, 0.16), vec3(0.12, 0.30, 0.42), fract(ch * 31.0)) * (0.7 + 0.5 * step(0.5, fract(qB.x * 0.8 + qB.y * 0.6))), step(abs(cx - 2.3), 1.1) * step(abs(qB.y - 1.9), 0.62));   // תמונה גדולה
      if (ch > 0.74 && qB.y < 1.12 && abs(cx - 2.3) < 1.7) room = mix(vec3(0.24, 0.16, 0.10) * (0.8 + 0.3 * step(0.5, fract(qB.x * 2.5))), vec3(0.95, 0.80, 0.55), step(1.00, qB.y));   // דלפק
      room *= 0.55 + 0.20 * qB.y;
    }
    vec2 qF = vec2(px, y) + pk * m2 * 1.5; float pc = floor(qF.x / 5.2), ph = h21(vec2(pc, 17.0 + floor(lh * 50.0)));
    vec2 pq = vec2(fract(qF.x / 5.2) * 5.2 - 1.4 - 2.4 * ph, qF.y);
    if (ph < 0.62 && abs(pq.x) < 0.6 && pq.y > 0.0 && pq.y < 1.9) {
      float lf = length((pq - vec2(0.0, 1.22)) * vec2(1.6, 1.0)) + 0.13 * sin(pq.x * 23.0 + pq.y * 9.0) * sin(pq.y * 19.0 - pq.x * 11.0);
      room = pq.y < 0.52 && abs(pq.x) < 0.17 + 0.10 * pq.y ? vec3(0.56, 0.54, 0.50) * (0.8 - 0.9 * abs(pq.x)) : lf < 0.56 ? vec3(0.07, 0.20, 0.06) * (0.7 + 1.5 * fract(lf * 5.0 + pq.x * 3.0)) : room;
    }
    float gl2 = open * (1.0 - fr) * (1.0 - hd);
    vec3 b2 = mix(wl0, mix(mix(vec3(0.05, 0.053, 0.058), vec3(0.62, 0.62, 0.60), hd), vec3(0.012), gl2), open);
    base = mix(b2, base, far); glass *= far; lit *= far; lobG = gl2 * nf;
    emis += (room * gl2 * mix(0.40, 0.62, uNight) * mix(vec3(1.02, 0.97, 0.89), vec3(1.12, 0.92, 0.66), uNight)
           + (1.0 - gl2) * b2 * uNight * vec3(1.0, 0.80, 0.55) * 0.16 * step(y, tp + 0.3)) * nf;
    gF0 = mix(0.16, gF0, far); gTint = mix(vec3(0.95), gTint, far);
  }
  }
}
else if (fKind == 7.0) {
  // וילה: חלונות ענק מהרצפה לתקרה במסגרת אלומיניום כהה ושקועים, שפת תקרה לבנה, מעקה זכוכית בקומה העליונה,
  // ומפרצים אטומים בחיפוי אבן ירושלמית; לכלוך בתחתית
  float pn = 0.5 + 0.38 * blot;
  if (uCheap.x < 0.5) { pn = vnoise(pw * 0.45) * 0.65 + 0.175; if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf; }
  base *= 0.93 + 0.12 * pn;
  vec3 wallC = base;
  float solidBay = step(h31(vec3(seed, col, 3.0)), 0.3);   // טורים אטומים (חיפוי אבן)
  winR = vec4(0.10, 0.05, 0.90, 0.84);
  float D = 0.42;
  vec2 q = vec2(fu, fv) + pk * D; wuv = q;
  float m0 = bmask(vec2(fu, fv), winR.xy, winR.zw, aa);
  float inB = bmask(q, winR.xy, winR.zw, aa);
  float m = m0 * mix(inB, 1.0, far);
  float frm = m0 * inB - bmask(q, winR.xy + vec2(0.015, 0.02), winR.zw - vec2(0.015, 0.02), aa) * m0;
  // בלי צלב: או קורה אנכית (שתי כנפיים) או קורה אופקית (משקוף עליון) — לעולם לא שתיהן יחד (בקשת הבעלים)
  float mull = mix(bmask(q, vec2(0.49, 0.05), vec2(0.51, 0.84), aa), bmask(q, vec2(0.10, 0.62), vec2(0.90, 0.64), aa), step(0.5, rnd)) * step(flr, 0.5);   // בקומה עם מעקה — בלי מוט נוסף (שלא ייחתך עם קו המעקה)
  // חיפוי אבן במפרצים האטומים
  vec2 st2 = vec2(f.x * 5.0, f.y / 0.36); st2.x += floor(st2.y) * 0.5;
  vec2 aa2 = vec2(aa.x * 5.0, aa.y * flH / 0.36) * 1.3;
  float joint = 1.0 - bmask(fract(st2), vec2(0.02, 0.04), vec2(0.98, 0.96), aa2);
  float fade = 1.0 - smoothstep(0.25, 0.6, max(aa2.x, aa2.y));
  vec3 stoneC = vec3(0.78, 0.69, 0.54) * mix(1.0, (0.86 + 0.24 * h21(floor(st2) + seed)) * (1.0 - 0.24 * joint), fade);
  base = mix(base, stoneC, solidBay);
  // שפת תקרה בהירה וצל מתחתיה
  float slab = bmask(vec2(0.5, fv), vec2(0.0, 0.88), vec2(1.0, 1.1), aa);
  base = mix(base, vec3(0.90, 0.89, 0.86), slab * 0.85);
  base *= 1.0 - 0.28 * bmask(vec2(0.5, fv), vec2(0.0, 0.83), vec2(1.0, 0.88), aa + vec2(0.0, 0.02)) * nf;
  base *= 1.0 - 0.28 * exp(-max(f.y, 0.0) * 1.1);
  vec3 rev = wallC * (q.y > winR.w ? 0.36 : q.y < winR.y ? 0.95 : (vd.x * dot(sN, Tg) < 0.0 ? 0.80 : 0.50));
  base = mix(base, rev, m0 * (1.0 - inB) * (1.0 - solidBay) * nf);
  wShade = mix(1.0, mix(0.60, 1.0, bmask(q + sk * D, winR.xy, winR.zw, aa + 0.01)), sunOn * nf);
  float gl = m * (1.0 - solidBay);
  float fr2 = clamp((frm + mull * m) * (1.0 - solidBay), 0.0, 1.0);
  base = mix(base, vec3(0.10, 0.11, 0.12), fr2 * nf);
  // מעקה זכוכית בקומות העליונות (מוט עליון דק וזכוכית בהירה)
  float rail = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, -0.1), vec2(1.0, 0.33), aa) * (1.0 - solidBay);
  float rTop = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, 0.31), vec2(1.0, 0.335), aa) * (1.0 - solidBay);
  avgCov = 0.6;
  glass = mix(gl * (1.0 - fr2), avgCov * 0.62, far);
  lit = mix(step(rnd, uLit) * glass, uLit * avgCov * 0.62, far);
  base = mix(base, vec3(0.8, 0.82, 0.83), rTop * nf);
  glass *= 1.0 - 0.35 * rail * nf;
  base = mix(base, vec3(0.50, 0.62, 0.64), 0.35 * rail * nf * m0);
  litCol = vec3(1.0, 0.7, 0.4);
  gF0 = 0.16;
}
else if (fKind == 17.0) {
  // אולם / מחסן (r4): u במטרים, ex — גובה הקיר. שלושה חיפויים: פח גלי אנכי, לוחות סנדוויץ' אופקיים, לוחות בטון.
  // בכל 9 מ' מודול: שער גלילה / סרט חלונות עליון / דלת, מרזב ביניהם, יסוד בטון ורצועת צבע בראש הקיר
  float bId = h31(floor(base * 255.0) + vec3(1.7, 3.1, 5.3));   // לבניין — אותו חיפוי בכל הקירות
  float tp = floor(bId * 2.99);
  vec3 wallC = base;
  float metre = aa.y * flH;
  if (tp < 0.5) wallC *= mix(0.92, 0.80 + 0.22 * smoothstep(0.15, 0.6, abs(fract(f.x * 3.0) - 0.5) * 2.0), 1.0 - smoothstep(0.25, 0.7, aa.x * 3.0));
  else if (tp < 1.5) { float j = abs(fract(f.y / 1.1) - 0.5) * 2.0; wallC *= (0.95 + 0.07 * h21(vec2(floor(f.y / 1.1), floor(f.x / 6.0) + seed))) * (1.0 - 0.32 * smoothstep(1.0 - 0.05 - metre * 1.8, 1.0, j) * (1.0 - smoothstep(0.3, 0.8, metre))); }
  else { vec2 pq = abs(fract(vec2(f.x / 4.5, 0.25)) - 0.5) * 2.0; wallC = mix(vec3(0.60, 0.58, 0.54), wallC, step(ex * 0.62, f.y)) * (0.94 + 0.09 * h21(vec2(floor(f.x / 4.5), seed))) * (1.0 - 0.35 * smoothstep(1.0 - 0.02 - aa.x * 0.45, 1.0, pq.x) * nf); }
  wallC *= 0.94 + 0.07 * blot;
  // נזילות חלודה/אבק מהראש כלפי מטה
  float stk = h21(vec2(floor(f.x * 1.7), seed)); wallC *= 1.0 - 0.16 * step(0.72, stk) * smoothstep(ex * (0.25 + 0.5 * stk), ex, f.y) * (1.0 - smoothstep(0.4, 1.0, aa.x * 1.7));
  float dT = ex - f.y;
  // רצועת צבע בראש הקיר וצל המרזב
  float acH = fract(bId * 17.3);
  vec3 acc = acH < 0.3 ? vec3(0.62, 0.13, 0.07) : acH < 0.55 ? vec3(0.72, 0.38, 0.05) : acH < 0.8 ? vec3(0.06, 0.20, 0.42) : vec3(0.10, 0.12, 0.13);
  wallC = mix(wallC, acc, 1.0 - smoothstep(0.85, 0.85 + metre, dT));
  wallC *= 1.0 - 0.35 * (1.0 - smoothstep(0.15, 0.4 + metre, dT));
  // יסוד בטון
  float pl = 1.0 - smoothstep(0.85, 0.85 + metre, f.y);
  wallC = mix(wallC, vec3(0.42, 0.41, 0.39), pl);
  wallC *= 1.0 - 0.30 * exp(-max(f.y, 0.0) * 1.0);
  base = wallC;
  float mod9 = floor(f.x / 9.0), mu = f.x - mod9 * 9.0;
  float mh = h21(vec2(mod9, seed + 2.0));
  vec2 aM = vec2(aa.x, metre);
  float D = 0.35; vec2 q = vec2(mu, f.y) + pk * m2 * D;
  if (mh < 0.42) {
    // שער גלילה שקוע במסגרת, עם פסי אזהרה בצדדים
    vec4 R = vec4(2.4, -0.1, 6.6, min(4.6, ex - 2.6));
    float m0 = bmask(vec2(mu, f.y), R.xy, R.zw, aM), inB = bmask(q, R.xy, R.zw, aM);
    float fr = bmask(vec2(mu, f.y), R.xy - vec2(0.28, 0.0), R.zw + vec2(0.28, 0.28), aM) - m0;
    float hz = step(0.5, fract((mu + f.y) * 1.1));
    base = mix(base, mix(vec3(0.05), vec3(0.75, 0.50, 0.03), mix(hz, 0.5, smoothstep(0.3, 0.8, aa.x))), clamp(fr, 0.0, 1.0) * step(f.y, R.w));
    vec3 dc = mh < 0.2 ? vec3(0.55, 0.56, 0.56) : mix(acc, vec3(0.5), 0.35);
    float open = step(0.32, mh);   // שער פתוח למחצה: חלל כהה
    float yO = open * 2.4;
    float rib = mix(0.9, 0.78 + 0.24 * step(0.3, fract(q.y * 3.2)), 1.0 - smoothstep(0.3, 0.8, metre * 3.2));
    vec3 dIn = q.y < yO ? vec3(0.025, 0.027, 0.03) + vec3(0.05, 0.045, 0.03) * smoothstep(0.0, 2.4, q.y) : dc * rib;
    base = mix(base, mix(wallC * 0.42, dIn * mix(1.0, 0.62, sunOn * step(R.w, q.y + sk.y * flH * D)), inB), m0);
    lit = m0 * inB * step(q.y, yO) * 0.5; litCol = vec3(1.0, 0.86, 0.62);
    // פנס קיר מעל השער: כתם אור חם על הפח בלילה
    vec2 lp = vec2(mu - 4.5, f.y - R.w - 0.9);
    emis += base * vec3(1.0, 0.80, 0.52) * uNight * 0.75 * exp(-(lp.x * lp.x * 0.16 + lp.y * lp.y * (lp.y > 0.0 ? 1.6 : 0.09)));
  } else if (mh < 0.86) {
    // חלונות אולם: מלבן רחב עם חלוקה, גבוה מהקרקע
    vec4 R = vec4(1.2, ex - 3.3, 7.8, ex - 1.6);
    float m0 = bmask(vec2(mu, f.y), R.xy, R.zw, aM), inB = bmask(q, R.xy, R.zw, aM);
    float bar = 1.0 - bmask(vec2(fract((q.x - 1.2) / 1.1), 0.5), vec2(0.04, 0.0), vec2(0.96, 1.0), aM);
    base = mix(base, mix(wallC * 0.45, vec3(0.25), inB), m0);
    glass = m0 * inB * (1.0 - bar) * 0.95; lit = glass * step(0.35, h21(vec2(mod9, seed + 9.0))) * 0.8; litCol = vec3(0.92, 0.95, 1.0);
    // דלת אנשים קטנה ליד
    float pd = bmask(vec2(mu, f.y), vec2(0.8, -0.1), vec2(1.8, 2.15), aM) * step(0.62, mh);
    base = mix(base, vec3(0.16, 0.20, 0.22), pd);
  }
  // מרזב אנכי בין המודולים
  float dp = bmask(vec2(mu, 0.5), vec2(0.18, 0.0), vec2(0.32, 1.0), vec2(aa.x, 1.0));
  base = mix(base, vec3(0.62, 0.63, 0.63), dp * nf * step(f.y, ex - 0.5));
  base *= 1.0 - 0.18 * nf * bmask(vec2(mu, 0.5), vec2(0.32, 0.0), vec2(0.48, 1.0), vec2(aa.x + 0.03, 1.0));
  winR = vec4(0.0, 0.0, 1.0, 1.0); wuv = vec2(fract(mu), fract(f.y / 1.7)); roomK = 0.3; gF0 = 0.12;
  rough = 0.6; metal = tp < 1.5 ? 0.15 : 0.0;
}
else if (fKind == 5.0 || fKind == 8.0) {
  // גלי פח (מחסנים) / מכולה: צלעות אנכיות; במחסן — שורת חלונות עליונה
  float rib = sin(f.x * 6.2832) * 0.5 + 0.5;
  float ribAA = 1.0 - smoothstep(0.3, 0.8, aa.x * 2.0);
  // מכולה מפורטת (containers.js): מסגרת חלקה מסביב, ובקצה — דלתות עם מוטות נעילה, בלי צלעות
  float cFr = 0.0, cDoor = 0.0, cAx = aa.x * 1.4, cAy = aa.y * flH * 1.4;
  if (fKind == 8.0 && ex > 0.5) {
    cFr = 1.0 - smoothstep(0.42 - cAx, 0.42 + cAx, min(f.x, floor(ex) - f.x));
    cFr = max(cFr, 1.0 - smoothstep(0.15 - cAy, 0.15 + cAy, min(f.y, 2.59 - f.y)));
    cDoor = step(abs(ex - 8.0), 0.2);
    ribAA *= (1.0 - cFr) * (1.0 - cDoor);
  }
  base *= mix(1.0, 0.82 + 0.18 * rib, ribAA);
  rough = 0.55; metal = 0.25;
  if (fKind == 8.0) {
    float dirt = fbm2(vWPos.xz * 0.35 + vWPos.y * 0.5);
    base *= (0.85 + 0.25 * dirt) * (0.93 + 0.09 * blot);
    base *= 1.0 - 0.25 * exp(-max(f.y, 0.0) * 2.0);
    rough = 0.6; metal = 0.3;
    if (ex > 0.5) {
      base *= 1.0 - 0.26 * cFr;
      base = mix(base, vec3(0.20, 0.085, 0.035), 0.55 * smoothstep(0.52, 0.74, dirt) * (exp(-max(f.y, 0.0) * 3.2) + 0.35 * cFr)); // חלודה בקורה התחתונה ובמסגרת
      float cu = abs(f.x - 4.0);
      if (cDoor > 0.5) {
        base *= 1.0 - 0.55 * (1.0 - smoothstep(0.05, 0.05 + cAx * 2.0, cu)) - 0.12 * (1.0 - cFr) * step(0.5, fract(f.y * 1.35)); // המישק בין הדלתות, ופח אופקי
        float cb = 1.0 - smoothstep(0.06, 0.06 + cAx * 1.6, min(abs(cu - 0.95), abs(cu - 2.8)));
        float ch = (1.0 - smoothstep(0.045, 0.045 + cAy * 2.0, abs(f.y - 1.05))) * (step(0.95, cu) * step(cu, 1.5) + step(2.25, cu) * step(cu, 2.8)); // ידית קצרה לכל מוט
        float cg = (1.0 - smoothstep(0.13, 0.13 + cAx, abs(cu - 3.55))) * step(abs(fract(f.y * 1.55) - 0.5), 0.13); // צירים
        base = mix(base, vec3(0.40, 0.41, 0.42), max(max(cb, ch) * 0.62, cg * 0.75) * step(0.08, f.y));
      } else if (ex > 20.0) {
        // מספר המכולה: שתי שורות קטנות של תווים ליד הפינה העליונה, ומתחת לרכה — פס לכלוך
        vec2 cq = vec2((f.x - (ex - 9.0)) / 0.62, (f.y - 1.86) / 0.2); vec2 ci = floor(cq);
        float cn = step(0.0, cq.x) * step(ci.x, 10.0) * step(0.0, cq.y) * step(ci.y, 1.0) * step(ci.x, 10.0 - ci.y * 0.0 - (1.0 - ci.y) * 4.0);
        vec2 cc = fract(cq); cn *= step(0.18, cc.x) * step(cc.x, 0.86) * step(0.18, cc.y) * step(cc.y, 0.9) * step(0.28, h21(floor(cc * vec2(3.0, 4.0)) + ci * 7.0 + seed));
        base = mix(base, vec3(0.80), cn * nf * 0.9);
      }
    }
  } else if (ex > 0.5) {
    float m = bmask(vec2(0.5, f.y), vec2(0.0, ex - 2.0), vec2(1.0, ex - 0.8), vec2(1e-4, aa.y * flH));
    glass = m * 0.8;
    lit = m * uLit * 0.6;
    litCol = vec3(0.9, 0.95, 1.0);
  }
}
else if (fKind == 6.0) {
  // רעפים: שורות לפי השיפוע, רעף לפי הרוחב; גוון שונה לכל רעף וכתמי שמש/חזזית רחבים
  float row = floor(f.y / 0.34); float fr = fract(f.y / 0.34);
  float tx = f.x / 0.27 + row * 0.5; float tid = floor(tx); float ft = fract(tx);
  float tv = h21(vec2(tid, row + seed));
  vec3 tc = base * mix(vec3(0.74, 0.70, 0.68), vec3(1.16, 1.20, 1.18), tv);
  float shade = mix(0.55, 1.0, smoothstep(0.0, 0.40, fr)) * mix(1.0, 0.85, smoothstep(0.75, 1.0, fr));
  float groove = 1.0 - 0.38 * smoothstep(0.24, 0.5, abs(ft - 0.5));
  float aaT = smoothstep(0.10, 0.55, max(fwidth(f.y), fwidth(f.x)) * 3.3);
  // מרחוק: השורות נעלמות בהדרגה לפסים רחבים (לא משטח צבע אחד)
  base = mix(tc * shade * groove, base * (0.76 + 0.12 * fract(floor(f.y * 0.98) * 0.618 + seed * 0.37)), aaT);
  base *= (0.94 + 0.10 * sin(vWPos.x * 0.6 + vWPos.z * 0.35) * sin(vWPos.z * 0.5)) * (0.80 + 0.20 * clamp(f.y * 2.0, 0.0, 1.0));   // קצה המרזב כהה
  rough = 0.78;
}
else if (fKind == 10.0) {
  // גג שטוח (r4): לכל גג סוג משלו — סיד לבן, יריעות ביטומן, חצץ, ריצוף מרפסת — עם תפרים, שלוליות יבשות, קולטים ותעלות
  vec2 rp = vWPos.xz;
  float rt = h21(vec2(seed * 0.37 + 1.0, 5.0));
  vec3 rc0 = rt < 0.34 ? vec3(0.66, 0.65, 0.62) : rt < 0.62 ? vec3(0.22, 0.225, 0.23) : rt < 0.84 ? vec3(0.44, 0.41, 0.36) : vec3(0.50, 0.40, 0.32);
  float ra = max(fwidth(rp.x), fwidth(rp.y));
  float bl = sin(rp.x * 0.31 + rp.y * 0.17) * sin(rp.y * 0.41 + seed);
  base = mix(base * 0.45, rc0, 0.85) * (0.93 + 0.10 * bl);
  float sm = rt < 0.62 ? 1.1 : 0.6;
  float sj = abs(fract(rp.x / sm) - 0.5) * 2.0;
  float sj2 = abs(fract(rp.y / (rt < 0.62 ? 6.0 : 0.6)) - 0.5) * 2.0;
  float seam = max(smoothstep(0.94 - ra, 1.0, sj), smoothstep(rt < 0.62 ? 0.985 : 0.94 - ra, 1.0, sj2)) * (1.0 - smoothstep(0.25, 0.8, ra / sm * 2.0));
  base *= 1.0 - (rt < 0.62 || rt > 0.84 ? 0.22 : 0.0) * seam;
  rough = 0.95;
}
else if (fKind == 13.0) {
  // תריסי אוורור/חזית מתכת פסים אופקיים
  float l = sin(f.y * 6.2832 * 2.5) * 0.5 + 0.5;
  float lA = 1.0 - smoothstep(0.15, 0.45, aa.y * flH * 2.5);
  base *= mix(0.88, 0.66 + 0.40 * l, lA);
  base *= 1.0 - 0.25 * exp(-max(f.y, 0.0) * 1.6);
  rough = 0.5; metal = 0.25;
}
// חזית חנות בקומת הקרקע וסוכך (street/shader.js)
${STORE_FRAG}
float sGlass = lobG;   // זכוכית בלי חדרים מאחוריה (ויטראז', זהב) — רק השתקפות השמיים
if (fKind == 18.0) {
  float nl = max(vPar.z - 1.0, 0.0);
  if (ex < 1.5) {
    vec2 bs = ex < 0.5 ? vec2(1.2, 0.6) : vec2(1.9, 0.95);
    vec2 t = f / bs; vec2 ta = fwidth(t) + 1e-4;
    t.x += floor(t.y) * 0.5 + 0.23 * h21(vec2(floor(t.y), seed));
    vec2 ft = fract(t); vec2 id = floor(t) + vec2(seed, seed * 0.37);
    float j = 1.0 - bmask(ft, vec2(0.018, 0.035), vec2(0.982, 0.965), ta);
    float fade = 1.0 - smoothstep(0.3, 0.8, max(ta.x, ta.y));
    float bv = h21(id), bw = h21(id + 17.3);
    float k = ex < 0.5 ? 1.0 : 0.45;
    vec3 tone = mix(vec3(1.05, 0.99, 0.90), vec3(0.97, 0.99, 1.02), bw) * (0.90 + 0.18 * bv);
    // סיתות: שפה עליונה בהירה ותחתונה מוצללת לכל אבן
    float chis = smoothstep(0.86, 0.965, ft.y) * 0.09 - smoothstep(0.16, 0.035, ft.y) * 0.10;
    base *= mix(vec3(1.0), tone * (1.0 - 0.30 * j) * (1.0 + chis * (1.0 - j)), fade * k);
    base *= 0.93 + 0.14 * vnoise(vec2(vWPos.x + vWPos.z, vWPos.y) * 0.23);
    rough = 0.88;
    // אור חוזר חם מהאבן שמסביב (הצל של אבן בהירה לא כחול) + תאורת ההצפה בלילה
    emis += base * ((1.0 - uNight) * vec3(0.075, 0.052, 0.026) + uNight * nl * vec3(0.84, 0.62, 0.42));
  } else if (ex < 2.5) {
    // ויטראז': שבכת עופרת, שמשות בגוונים; ביום — כהה עם השתקפות, בלילה — אור חם של הנברשות מבפנים
    vec2 t = vec2(f.x / 0.62, f.y / 0.78); vec2 ta = fwidth(t) + 1e-4;
    float fade = 1.0 - smoothstep(0.25, 0.7, max(ta.x, ta.y));
    float lead = 1.0 - bmask(fract(t), vec2(0.07, 0.055), vec2(0.93, 0.945), ta);
    float pv = h21(floor(t) + seed);
    float dia = abs(fract(t.x) - 0.5) + abs(fract(t.y) - 0.5);
    vec3 tint = pv < 0.60 ? vec3(1.0, 0.86, 0.60) : pv < 0.80 ? vec3(1.0, 0.62, 0.30) : pv < 0.92 ? vec3(0.50, 0.66, 0.95) : vec3(0.85, 0.32, 0.24);
    tint = mix(vec3(0.98, 0.79, 0.52), mix(tint, vec3(1.0, 0.93, 0.75), step(dia, 0.24)), fade);
    base = mix(vec3(0.085, 0.10, 0.125), tint * 0.17, 0.55) * mix(1.0, 1.0 - 0.75 * lead, fade);
    sGlass = mix(0.78, 1.0 - lead, fade);
    rough = 0.2;
    emis += tint * vec3(1.0, 0.72, 0.40) * nl * uNight * (0.75 + 0.55 * mix(0.5, pv, fade)) * mix(0.85, 1.0 - 0.85 * lead, fade);
  } else {
    // זהב: מתכתי, משקף את השמיים; בלילה — נצנוץ חם
    sGlass = 0.45; rough = 0.28; metal = 0.55;
    emis += base * (0.10 * (1.0 - uNight) + uNight * nl * 0.55);
  }
}
// בסיס/יסודות מתחת לקומת הקרקע (בשיפוע): בלי חלונות
if (f.y < 0.0 && fKind > 0.5 && fKind < 18.0 && fKind != 6.0 && fKind != 9.0 && fKind != 10.0 && fKind != 12.0 && fKind != 14.0 && fKind != 15.0) {
  // מסד אבן גס עד הקרקע (קיר תמך בשיפוע), כהה יותר למטה
  glass = 0.0; lit = 0.0;
  float ky = f.y / 0.42; vec2 ks = vec2((vWPos.x * Ng.z - vWPos.z * Ng.x) / 0.74 + 0.6 * h21(vec2(floor(ky), seed)), ky);
  vec2 ka = vec2(fwidth(vWPos.x) + fwidth(vWPos.z), aa.y * flH / 0.42) * 1.3;
  float kf = 1.0 - smoothstep(0.25, 0.6, max(ka.x, ka.y));
  float kj = 1.0 - bmask(fract(ks), vec2(0.03, 0.06), vec2(0.97, 0.94), ka);
  // (r7-look) אבני לקט ברוחב משתנה, בגוונים חמים וקרים, עם שפה מוארת ותחתית מוצלת — במקום בלוקים אפורים וזהים
  float kv = h21(floor(ks) + seed), kx = fract(ks.x);
  if (kv > 0.5) { kj = max(kj, 1.0 - smoothstep(0.02, 0.02 + ka.x, abs(kx - 0.36))); kv = fract(kv * 7.3 + step(0.36, kx) * 0.39); }
  float ks2 = fract(ky), rl = 0.14 * smoothstep(0.70, 0.94, ks2) - 0.22 * (1.0 - smoothstep(0.06, 0.32, ks2));
  rl += 0.13 * (h21(floor(vec2(ks.x * 13.0, ky * 7.0)) + seed) - 0.5) * (1.0 - smoothstep(0.02, 0.08, ka.x));
  vec3 kT = mix(vec3(1.10, 0.97, 0.80), vec3(0.94, 0.98, 1.04), fract(kv * 5.7));
  base = mix(diffuseColor.rgb, vec3(0.50, 0.45, 0.37), 0.7) * 0.76 * mix(vec3(1.0), kT * (0.78 + 0.40 * kv) * (1.0 + rl) * (1.0 - 0.42 * kj), kf);
}
if (fKind == 9.0) {
  // פנס / נורה: זוהר בלילה
  emis = base * uNight * 4.0;
  base = mix(base, vec3(dot(base, vec3(0.333))), 0.75) * 0.42;   // ביום כבוי: אפור, לא פס כחול
}
if (fKind == 12.0) {
  emis = base * (0.5 + uNight * 2.5);
  base *= 0.4;
}
// r4-fortress: צוק / אבן גזית / חלק — הדגם במטרים, בלי תלות במתג הרעש של low (זו כל היופי של האבן)
if (fKind > 29.5 && fKind < 32.5) {
  if (fKind < 30.5 && seed > 0.5) {
    // פני הרמה: עפר, חצץ וכתמים (ox — מיקום בעולם)
    vec2 g1 = vWPos.xz * 0.16, gi = floor(g1), gf = fract(g1); gf = gf * gf * (3.0 - 2.0 * gf);
    float gn = mix(mix(h21(gi), h21(gi + vec2(1.0, 0.0)), gf.x), mix(h21(gi + vec2(0.0, 1.0)), h21(gi + vec2(1.0, 1.0)), gf.x), gf.y);
    vec2 pb = vWPos.xz * 6.5; float pa = fwidth(pb.x) + fwidth(pb.y), pv = h21(floor(pb));
    base *= 0.84 + 0.30 * gn;
    base *= 1.0 + (step(0.88, pv) * 0.10 - step(pv, 0.10) * 0.10) * (1.0 - smoothstep(0.3, 1.2, pa));
    rough = 1.0;
  } else if (fKind < 30.5) {
    // צוק: שכבות אופקיות לא אחידות, חריצי סחיפה אנכיים וכתמי פטינה — בלי תאים (שלא ייראה כמו לבנים)
    float wx = vWPos.x * 0.83 + vWPos.z * 0.57;
    float yy = vWPos.y + sin(wx * 0.07) * 1.6 + sin(wx * 0.19 + 2.0) * 0.5;
    float px = fwidth(yy) + fwidth(wx);
    float st = h21(vec2(floor(yy / 1.7), 3.0)), st2 = h21(vec2(floor(yy / 0.55), 9.0));
    float fy = fract(yy / 1.7);
    vec2 q1 = vec2(wx * 0.62, yy * 0.10), i1 = floor(q1), f1 = fract(q1); f1 = f1 * f1 * (3.0 - 2.0 * f1);
    float er = mix(mix(h21(i1), h21(i1 + vec2(1.0, 0.0)), f1.x), mix(h21(i1 + vec2(0.0, 1.0)), h21(i1 + vec2(1.0, 1.0)), f1.x), f1.y);
    float k1 = 1.0 - smoothstep(0.5, 2.2, px), k2 = 1.0 - smoothstep(0.15, 0.7, px);
    base *= mix(1.0, 0.86 + 0.24 * st, k1);
    base *= mix(1.0, 0.93 + 0.12 * st2, k2);
    base *= 1.0 - 0.30 * k1 * (1.0 - smoothstep(0.0, 0.16, fy)) * step(0.35, st);  // הצל שמתחת למדף
    base *= 0.80 + 0.36 * smoothstep(0.12, 0.62, er);                               // חריצים
    base = mix(base, base * vec3(1.12, 0.88, 0.68), 0.5 * smoothstep(0.55, 0.9, h21(vec2(floor(yy / 5.1), 21.0)) * 0.6 + er * 0.5));
    rough = 0.95;
  } else if (fKind < 31.5) {
    // נדבכים: 0 אבן גדולה, 1 אבן קטנה, 2 מרצפות, 3 אבן שדה
    vec2 bs = seed < 0.5 ? vec2(0.95, 0.46) : seed < 1.5 ? vec2(0.55, 0.28) : seed < 2.5 ? vec2(1.1, 0.75) : vec2(0.42, 0.24);
    vec2 st = f / bs; float rw = floor(st.y);
    vec2 sa = fwidth(st) + 1e-4;                       // לפני ההסטה של הנדבך (אחרת קו מקווקו בין נדבכים)
    st.x += h21(vec2(rw, seed + 1.0));
    float fd = 1.0 - smoothstep(0.3, 0.85, max(sa.x, sa.y));
    vec2 fs = fract(st);
    float bv = h21(floor(st) + seed * 17.0), bv2 = h21(floor(st) + 41.0);
    vec2 e = seed > 2.5 ? vec2(0.045, 0.07) * (0.6 + bv) : seed > 1.5 ? vec2(0.022, 0.03) : vec2(0.02, 0.038);
    float inb = bmask(fs, e, 1.0 - e, sa * 0.7);
    vec3 bc = base * (0.84 + 0.26 * bv);
    bc = mix(bc, bc * vec3(1.06, 0.93, 0.78), bv2 * 0.6);
    // שפה עליונה מוארת ותחתונה מוצלת — נפח של אבן מסותתת
    if (seed < 1.5) bc *= 1.0 + 0.10 * (smoothstep(0.72, 0.95, fs.y) - smoothstep(0.30, 0.05, fs.y)) * fd;
    base = mix(base * 0.97, mix(base * 0.60, bc, inb), fd);
    rough = 0.9;
  } else { rough = seed > 0.5 ? 0.34 : 0.8; metal = seed > 0.5 ? 0.25 : 0.0; }
  if (vPar.z > 8.0) { emis = base * ex; base *= 0.05; metal = 0.0; }
  else emis = base * vec3(1.0, 0.70, 0.40) * ex * uNight;
}
if (fKind == 19.0) { emis = base * 0.9; base *= 0.04; }
if (fKind == 0.0) base *= 0.975 + 0.03 * blot;
bool tower = fKind == 3.0 || fKind == 11.0;
float nightLit = 0.0;
// ---------- הזכוכית ומה שמאחוריה — רק בפיקסלים של זכוכית (קיר אטום לא משלם) ----------
if (glass > 0.004) {
  vec2 rc = vec2(tower ? fract(f.x * 0.5 + (wuv.x - fu) * 0.5) : wuv.x, wuv.y);
  vec2 wl = clamp((wuv - winR.xy) / max(winR.zw - winR.xy, vec2(1e-3)), 0.0, 1.0);
  // מסגרת חלון
  if (fKind == 1.0 || fKind == 4.0 || fKind == 16.0) {
    vec2 wpx = aa / max(winR.zw - winR.xy, vec2(1e-3)) * 1.4;
    float fT = h21(vec2(floor(seed / 13.0), 6.0));
    float fw2 = 0.022;
    // חלוקה לפי הבניין: שמשה אחת / שתי כנפיים / שני מוטות רוחביים. אף פעם לא אנכי ורוחבי יחד (תוכן: בלי צורת צלב)
    float mul = (1.0 - smoothstep(fw2, fw2 + wpx.x, abs(wl.x - 0.5))) * step(0.22, fT) * step(fT, 0.70) * step(0.04, winR.y);   // דלת מרפסת (winR.y = 0.03): בלי מוט אנכי, כי המעקה חוצה אותו
    float tr = (1.0 - smoothstep(fw2, fw2 + wpx.y, abs(abs(wl.y - 0.5) - 0.1667))) * step(0.70, fT);
    float edgeF = 1.0 - bmask(wl, vec2(0.045, 0.035), vec2(0.955, 0.965), wpx);
    float frmM = max(max(mul, tr), edgeF) * nf * step(0.02, glass);
    vec3 frameC = fT < 0.45 ? vec3(0.80, 0.79, 0.76) : fT < 0.75 ? vec3(0.11, 0.115, 0.12) : vec3(0.27, 0.17, 0.10);
    base = mix(base, frameC * wShade, frmM * glass);
    lit *= 1.0 - frmM * 0.9;
    glass *= 1.0 - frmM;
  }
  // זכוכית: גוון כהה ביום עם השתקפות (מתווספת אחרי התאורה), אור פנים בלילה
  base = mix(base, glassTint * (0.9 + 0.4 * rnd2) * 0.7 * wShade, glass);
  rough = mix(rough, 0.08, glass);
  metal = mix(metal, 0.0, glass);
  // מרחוק (far) החלונות הדולקים מתמצעים לפיקסל אחד — מגבירים, כדי שהעיר בלילה תנצנץ גם מהגבעות
  nightLit = lit * uNight * (1.0 + 0.35 * far);
  if (far > 0.99 || ((tower || fKind == 2.0) && camD > uIntDist * 1.15)) {
    // רחוק: ממוצע אחד, בלי חדר, וילון והגרלות; העוצמה עדיין שונה מחלון לחלון
    emis += vec3(0.60, 0.56, 0.50) * wShade * glass * 0.16 * roomK * (1.0 - uNight);
    // חדר חשוך: אותו אור עמום כמו במסלול המלא — בלי קצה עיגול בגבול הטווח
    emis += vec3(0.60, 0.56, 0.50) * glass * (1.0 - step(0.02, lit)) * uNight * 0.03;
    if (uNight > 0.004) emis += vec3(0.60, 0.56, 0.50) * litCol * nightLit * 0.85 * (0.45 + 0.95 * fract((tower ? h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr)) : rnd) * 3.9));
  } else {
  // ---------- חדרים אמיתיים מאחורי החלונות (interior mapping זול) ----------
  // כל מפרץ×קומה = חדר (במגדלי זכוכית: 2 מפרצים). קרן מהמצלמה נכנסת דרך החלון ופוגעת בקיר האחורי/צדדי/תקרה/רצפה.
  // מרחוק (far) או מעבר ל-uIntDist (נמוך ב-low) — הממוצע של החדר, בלי החישוב.
  float rId = tower ? h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr)) : rnd;
  float rId2 = h31(vec3(seed + 3.0, floor(f.x * (tower ? 0.5 : 1.0)) + 7.0, flr + 13.0));
  // גוון החדר: בז' חם, לבן, ירקרק-אפור, תכלת
  vec3 roomTint = rId2 < 0.35 ? vec3(0.86, 0.76, 0.62) : rId2 < 0.6 ? vec3(0.88, 0.86, 0.82) : rId2 < 0.8 ? vec3(0.70, 0.76, 0.66) : vec3(0.66, 0.74, 0.82);
  float useIM = uCheap.z < 0.5 && fKind != 17.0 ? nf * (1.0 - smoothstep(uIntDist * 0.75, uIntDist, camD)) : 0.0;
  // מרחוק, בלי חישוב החדר: תקרה מוארת למעלה וחושך למטה — החלון לא לוח אחיד
  vec3 roomL = roomTint * vec3(0.78, 0.74, 0.70) * mix(mix(0.55, 1.25, smoothstep(0.0, 0.9, wl.y)), 0.95, far);
  if (useIM > 0.0) {
    float bwR = max(bw, 0.8) * (tower ? 2.0 : 1.0);
    float rh = flH;
    float rd = mix(0.8, 1.3, fract(rId2 * 5.3)) * max(bwR, 2.8);
    vec3 p = vec3(rc.x * bwR, rc.y * rh, 0.0);
    vec3 d = vd;
    d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
    float tx = (d.x > 0.0 ? bwR - p.x : -p.x) / d.x;
    float ty = (d.y > 0.0 ? rh - p.y : -p.y) / d.y;
    float tz = rd / d.z;
    float t = min(min(tx, ty), tz);
    vec3 hp = p + d * t;
    vec3 hn = clamp(hp / vec3(bwR, rh, rd), 0.0, 1.0);
    vec3 c;
    if (t == tz) {
      // הקיר האחורי: רהיט נמוך כהה (ספה/ארון), תמונה או מדף, דלת פתוחה כהה
      c = roomTint * 0.78;
      float fx0 = 0.12 + 0.45 * fract(rId * 5.7), fw = 0.25 + 0.25 * fract(rId * 9.1);
      float furn = bmask(hn.xy, vec2(fx0, 0.0), vec2(fx0 + fw, 0.22 + 0.2 * fract(rId * 13.1)), vec2(0.01));
      c = mix(c, vec3(0.22, 0.16, 0.12) * (0.7 + 0.6 * fract(rId * 3.7)), furn);
      float pic = bmask(hn.xy, vec2(0.62, 0.48), vec2(0.84, 0.70), vec2(0.01)) * step(0.45, fract(rId * 3.3));
      c = mix(c, mix(vec3(0.55, 0.35, 0.25), vec3(0.25, 0.4, 0.55), fract(rId * 17.0)), pic);
      float door = bmask(hn.xy, vec2(0.02, 0.0), vec2(0.18, 0.72), vec2(0.01)) * step(0.6, rId2);
      c = mix(c, c * 0.25, door);
    } else if (t == ty) {
      if (d.y > 0.0) {
        // תקרה: מנורה באמצע החדר
        vec2 q = (hn.xz - vec2(0.5, 0.55)) * vec2(1.0, 1.4);
        float qq = dot(q, q);
        // תקרה בגוון החדר, כהה יותר ליד החלון ובפינות; גוף התאורה — דיסקה קטנה בהירה עם הילה רכה
        c = mix(roomTint, vec3(0.92), 0.4) * (0.32 + 0.5 * exp(-qq * 5.0)) * (0.65 + 0.35 * hn.z);
        c += vec3(1.0) * (1.0 - smoothstep(0.004, 0.009, qq)) * 1.4 * step(0.25, fract(rId * 2.9));
      } else {
        // רצפה: עץ/אריחים, ושטיח
        c = mix(vec3(0.36, 0.25, 0.17), vec3(0.55, 0.52, 0.48), step(0.5, fract(rId2 * 3.1))) * 0.8;
        float rug = bmask(hn.xz, vec2(0.25, 0.3), vec2(0.75, 0.8), vec2(0.02)) * step(0.4, fract(rId * 7.3));
        c = mix(c, vec3(0.45, 0.18, 0.14), rug);
      }
    } else {
      c = roomTint * 0.6;
    }
    // אור המנורה בחדר: בהיר ליד גוף התאורה ודועך — נותן עומק גם כשרואים רק קיר צדדי בזווית חדה
    vec3 Lp = vec3(0.5 * bwR, rh - 0.35, 0.55 * rd);
    vec3 dl = (hp - Lp) / vec3(bwR, rh, rd);
    float fall = 0.32 + 1.05 * exp(-dot(dl, dl) * 2.6);
    // פס תקרה/קרניז כהה ושיפולים — קווי העומק של החדר
    float edge = (t == tz || t == tx) ? (1.0 - 0.35 * step(0.93, hn.y)) * (1.0 - 0.3 * step(hn.y, 0.035)) : 1.0;
    c *= fall * edge;
    roomL = mix(roomL, c, useIM);
  }
  // וילונות / תריסים פנימיים על מישור החלון
  float cType = fract(rId2 * 11.3);
  vec3 cloth = cType < 0.45 ? vec3(0.92, 0.88, 0.78) : cType < 0.62 ? vec3(0.72, 0.42, 0.30) : cType < 0.82 ? vec3(0.80, 0.80, 0.78) : vec3(0.42, 0.52, 0.64);
  float drape = 0.0;
  if (fKind == 2.0 || tower) {
    // משרדים: תריס ונציאני מורד חלקית
    float bl = step(0.62, rId2) * (0.12 + 0.55 * fract(rId2 * 7.7));
    float slat = 0.75 + 0.25 * step(0.35, fract(wl.y * flH * 9.0));
    drape = step(1.0 - bl, wl.y) * mix(slat, 0.85, smoothstep(0.2, 0.6, aa.y * flH * 9.0)) * (1.0 - far * 0.5);
    cloth = vec3(0.82, 0.82, 0.78);
  } else if (fKind != 14.0 && fKind != 17.0) {
    // וילון בצדדים ברוחב שונה, לפעמים סגור כמעט עד הסוף, לפעמים גליל מלמעלה
    float ca = 0.05 + 0.42 * pow(fract(rId2 * 23.1), 2.0);
    float side = 1.0 - smoothstep(ca - 0.02, ca + 0.02, min(wl.x, 1.0 - wl.x));
    float fold = 0.8 + 0.2 * sin(wl.x * 60.0);
    float cs = fract(rId2 * 17.3);
    drape = step(0.42, cs) * side * mix(fold, 0.85, smoothstep(0.02, 0.06, aa.x));
    drape = max(drape, step(cs, 0.16) * step(1.0 - 0.6 * fract(rId2 * 37.0), wl.y) * 0.95);
    // וילון שקוף על כל החלון לחלק מהחלונות
    drape = max(drape, step(0.9, rId2) * 0.45);
  }
  drape *= mix(1.0, 0.5, far);
  if (tower || fKind == 2.0) {
    // מתכנסים בהדרגה לערכי המסלול הקצר — בלי קו במקום שבו הוא מתחיל
    float kR = smoothstep(uIntDist * 0.70, uIntDist * 1.14, camD);
    roomL = mix(roomL, vec3(0.60, 0.56, 0.50), kR); drape *= 1.0 - kR;
  }
  // צבע האור: רובו חם, חלקו קר (15.1), והעוצמה שונה מאוד מחלון לחלון — מנורת לילה, סלון, משרד
  vec3 lampC = litCol * (0.45 + 0.95 * fract(rId * 3.9));
  vec3 roomLit = mix(roomL, cloth * 0.75, drape);   // הבד מואר מאחור
  vec3 roomDay = mix(roomL, cloth * 0.9, drape) * wShade;
  emis += roomLit * lampC * nightLit * 0.85;
  // חדר כבוי בלילה: כמעט חושך, ומדי פעם ריצוד כחלחל של מסך
  float dark = glass * (1.0 - step(0.02, lit)) * uNight;
  float tv = step(0.95, fract(rId2 * 31.7)) * (0.55 + 0.45 * sin(uTime * 6.0 + rId * 40.0) * sin(uTime * 2.3 + rId2 * 9.0));
  emis += dark * (roomDay * 0.03 + vec3(0.25, 0.4, 0.8) * tv * 0.30 * (1.0 - drape * 0.5) * float(!tower && fKind != 2.0));
  // ביום — החדר נראה מעומעם דרך הזכוכית (אור יום מפוזר)
  emis += roomDay * glass * 0.16 * roomK * (1.0 - uNight);
  }
} else if (lit > 0.004) {
  nightLit = lit * uNight;
  emis += litCol * nightLit * 0.35;
}
// קירות בלילה: אור סביבה ליילי עדין (שמיים + זוהר העיר) — לא שחור
emis += base * (1.0 - glass) * uNight * (fKind > 29.5 && vPar.z > 8.0 ? 0.0 : 1.0) * (vec3(0.030, 0.036, 0.055) + vec3(0.035, 0.024, 0.012) * exp(-max(vWPos.y - 2.0, 0.0) * 0.04));
${STORE_END}
// r4-island: תאורת הצפה — משטח חלק (PLAIN) עם aPar.w > 0 מואר בלילה בצבע שלו (מגדלי הגשר האדום, פנס המפרץ)
if (fKind == 0.0) emis += base * max(vPar.w, 0.0) * uNight;
${SEASON_ROOF}diffuseColor.rgb = base;
float cGlass = max(glass, sGlass); float cJit = jit; float cF0 = gF0; vec3 cTint = gTint * mix(1.0, wShade, 0.45); float cCam = camD;
`;

// סבב 4: פנסי הרחוב מאירים גם את הקירות והקומות התחתונות (אותה טקסטורת פנסים כמו בקרקע; לא אורות אמיתיים)
const FACADE_LAMP = /* glsl */`
if (uNight > 0.004 && vWPos.y < 40.0 && uCheap.w < 0.5) {
  vec3 fNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 fl = lampLight(vWPos, fNw) * uNight;
  totalEmissiveRadiance += fl * sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.26 * (1.0 - 0.8 * cGlass);
}
`;
// kinds — רק הענפים של סוגי המשטח האלה (facade_lean.js); null — הכול. leanFacade(kinds) — ל-pull.js
export const leanFacade = (kinds) => facadeHook(leanFrag(FACADE_FRAG, kinds));
function patchFacade(mat) {
  mat.onBeforeCompile = facadeHook(FACADE_FRAG);
  mat.customProgramCacheKey = () => 'tc3d-facade-11';
  return mat;
}
function facadeHook(frag) {
  return (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = COMMON + LAMPS_GLSL + 'uniform highp sampler2DArray uGoodsTex;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;\n' + FACADE_LAMP)
      .replace('#include <opaque_fragment>', /* glsl */`
        {
          // אור שמיים מפוזר: פנים כלפי מעלה — שמיים, אנכי — חצי אופק וחצי החזר מהקרקע
          float ny = (vec4(normal, 0.0) * viewMatrix).y;
          vec3 sk = mix(uSkyHor, uSkyTop, 0.55);
          vec3 am = mix(uSkyHor * 0.36, sk, 0.5 + 0.5 * ny);
          // (r8-beauty) קירות בלילה: פחות ירח ושמיים על הטיח, ולמטה אור עמום וחם — כדי שהחלונות והפנסים יבלטו. ביום אין שינוי
          if (openK && uNight > 0.0) {
            vec3 cyn = mix(vec3(0.58, 0.53, 0.46), vec3(1.14), 1.0 - exp(-max(vFac.y, 0.0) * 0.11));
            am *= mix(vec3(1.0), cyn * 0.70, uNight);
            outgoingLight -= uNight * (reflectedLight.indirectDiffuse * (1.25 - min(cyn, vec3(1.0))) + reflectedLight.directDiffuse * 0.5);
          }
          outgoingLight += diffuseColor.rgb * am * uAmb;
        }
        if (uCheap.y < 0.5 && cGlass > 0.001) {
          vec3 Rf = reflect(Vw, Ng);
          Rf.xz += vec2(cJit, -cJit * 0.6); Rf.y += cJit * 0.35;
          float fr = cF0 + (1.0 - cF0) * pow(1.0 - max(dot(-Vw, Ng), 0.0), 4.0);
          vec3 refl = skyRefl(Rf);
          // קו הבניינים שמול הזכוכית: צלליות מדורגות בהשתקפות (hash לפי הכיוון) — זכוכית של עיר, לא לוח תכלת
          if (cCam < 700.0 && Rf.y < 0.38 && Rf.y > -0.30) {
          float az = Rf.x / (abs(Rf.x) + abs(Rf.z) + 1e-4); az = (Rf.z < 0.0 ? 2.0 - az : az) * 6.5;
          float hb = h21(vec2(floor(az), 3.0)), hb2 = h21(vec2(floor(az * 2.7), 9.0));
          float top = max(0.05 + 0.33 * hb * hb, 0.03 + 0.15 * hb2);
          float ind = (1.0 - smoothstep(top - 0.012, top + 0.012, Rf.y)) * smoothstep(-0.30, -0.05, Rf.y);
          // (r7-look) לכל בניין מוחזר גוון משלו ורשת חלונות, ולא כתם אפור אחד
          float wK = step(0.30, fract(az * 4.0)) * step(0.38, fract(Rf.y * 24.0 + hb * 3.0)) * (1.0 - smoothstep(60.0, 160.0, cCam));
          vec3 bT = mix(vec3(1.10, 0.98, 0.82), vec3(0.80, 0.94, 1.12), step(0.5, fract(hb * 7.7)));
          refl = mix(refl, uSkyHor * (0.24 + 0.24 * hb2) * bT * (1.0 - 0.42 * wK), ind * mix(0.88, 0.0, smoothstep(250.0, 700.0, cCam)));
          }
          refl *= (1.0 - uNight * 0.85) * cTint * (1.0 + mix(0.62, 0.45, uNight) * step(0.3, cF0));
          outgoingLight += refl * fr * cGlass * mix(uFakeEnv, 1.0, step(0.13, cF0)) * (1.0 - min(nightLit, 1.0) * 0.6);
        }
        if (vPar.z > 8.0 && vPar.x > 29.5 && vPar.x < 32.5) outgoingLight = totalEmissiveRadiance; // בפנים — רק האור האפוי (r4-fortress)
        #include <opaque_fragment>`);
  };
}

// ---------- הקרקע: אספלט, מדרכות, אבני שפה, דשא — street/shader.js ----------
function patchGround(mat, key) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = COMMON + LAMPS_GLSL + STREET_UNIFORMS + STREAK_GLSL + PUDDLE_GLSL + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GROUND_FRAG)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GROUND_LAMP)
      .replace('#include <opaque_fragment>', GROUND_OUT);
  };
  mat.customProgramCacheKey = () => 'tc3d-' + key;
  return mat;
}

// אותם שני חומרים בלי הטקסטורות — רק כדי להגיש את התוכניות שלהם בתחילת הטעינה (core/slow_shaders.js). אותו קוד ואותו מפתח
export const facadeProbe = () => patchFacade(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const groundProbe = () => patchGround(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'ground-5');
export function makeMaterials(goodsLater = false) { // goodsLater — city ממלא את uGoodsTex בעצמו לפני הציור הראשון
  U.uGndTex.value = groundTex();
  if (!U.uGoodsTex.value && !goodsLater) U.uGoodsTex.value = buildGoodsTex();
  // r4-gfx-buildings: Lambert ולא Standard — ההשתקפות, ברק השמש והשמיים מחושבים בשיידר עצמו (FACADE_FRAG), כך שחישוב
  // ה-PBR ושלוש הדגימות ממפת הסביבה מיותרים. את אור השמיים המפוזר (שהגיע ממפת הסביבה) נותן uAmb*.
  const facade = patchFacade(new THREE.MeshLambertMaterial({ vertexColors: true }));
  facade.name = 'city-facade';
  // הכבישים "מנצחים" את השטח (polygonOffset שלילי). סבב 4: הקרקע, הריצוף שמתחת (base) והסימונים (marks) — רשת אחת
  // לאריח בחומר הזה (היו שלושה חומרים עם polygonOffset שונה). הסדר ביניהם — בגובה הגיאומטריה עצמה: הריצוף 2+ ס"מ מתחת
  // לכביש ולשטחים, הסימונים 1.2–1.6 ס"מ מעל המשטח (בעומק ההפוך/הלוגריתמי polygonOffset ממילא כמעט לא עוזר)
  // (r4-gfx-streets) Lambert ולא Standard (כמו הדשא): הקרקע ממלאת עד חצי מסך, מחוספסת ממילא, והברק בגשם מחושב בשיידר עצמו
  const ground = patchGround(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'ground-5');
  ground.name = 'city-ground';
  // חפצים מאוחדים (מוטות, פנסים, רמזורים) — חומר הבניינים עם צבע למופע
  return { facade, ground };
}

// צבעי השמיים להשתקפות לפי השעה (תואם לטבלה 15.2 — קירוב)
const C = (h) => new THREE.Color(h);
const SKY_KEYS = [
  [0, C(0x0b1424), C(0x16223a)], [5.2, C(0x101a30), C(0x2a3550)], [6.0, C(0x5a7fb5), C(0xf0b48a)], [7.5, C(0x4a90d9), C(0xbfe3f5)],
  [16.5, C(0x4a90d9), C(0xbfe3f5)], [18.0, C(0x5d8fcf), C(0xffc48a)], [18.9, C(0x6b6aa0), C(0xf08a5d)], [19.6, C(0x3a3a6a), C(0x6b4c8a)],
  [20.5, C(0x0b1424), C(0x1a2440)], [24, C(0x0b1424), C(0x16223a)],
];
export function skyAt(tod, top, hor) {
  for (let i = 0; i + 1 < SKY_KEYS.length; i++) {
    const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    if (tod >= a[0] && tod <= b[0]) {
      const t = (tod - a[0]) / Math.max(1e-6, b[0] - a[0]);
      top.copy(a[1]).lerp(b[1], t);
      hor.copy(a[2]).lerp(b[2], t);
      return;
    }
  }
}
// גורם הלילה: האורות נדלקים ב-19:00 (עם מעבר קצר) ונכבים ב-06:00
export function nightAt(tod) {
  if (tod >= 18.7 && tod < 19.5) return (tod - 18.7) / 0.8;
  if (tod >= 19.5 || tod < 5.6) return 1;
  if (tod >= 5.6 && tod < 6.3) return 1 - (tod - 5.6) / 0.7;
  return 0;
}
// כמה חלונות דולקים: הרבה בערב, מעט אחרי חצות
export function litAt(tod) {
  const t = tod < 12 ? tod + 24 : tod; // 12..36
  if (t < 19) return 0.5;
  if (t < 23) return 0.55 - (t - 19) * 0.03;
  if (t < 26) return 0.43 - (t - 23) * 0.06;
  if (t < 29.5) return 0.25;
  return 0.25 + (t - 29.5) * 0.08;
}

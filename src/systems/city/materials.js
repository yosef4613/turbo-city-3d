// החומרים של העיר — הכול פרוצדורלי בשיידר (בלי טקסטורות): חלונות, חזיתות חנויות, רעפים, גלי פח, מכולות, אספלט, מרצפות.
// חומר אחד לכל הבניינים (facade) ואחד לכבישים, למדרכות ולסימונים (ground) — מעט קריאות ציור.
// המדים המשותפים (U) מתעדכנים פעם בפריים מ-index.js: לילה, אחוז חלונות דולקים, צבעי השמיים להשתקפות.
import * as THREE from 'three';
import { LAMPS_GLSL } from './lamps.js';

// סוגי המשטחים (aPar.x)
export const K = {
  PLAIN: 0, PUNCHED: 1, RIBBON: 2, CURTAIN: 3, SHOP: 4, METAL: 5, TILES: 6, VILLA: 7, CONTAINER: 8,
  LAMP: 9, ROOF: 10, GLASS: 11, GLOW: 12, LOUVER: 13, STORE: 14,
  // r4-fortress: צוק, אבן גזית, חלק. aFac במטרים; aPar = (סוג, דגם, מצב, אור); צוק בדגם 1 = עפר. מצב 1 — בחוץ, האור נדלק בלילה (תאורת הצפה אפויה);
  // מצב 9 — בפנים: כל האור אפוי בקודקודים (בלי שמש שחודרת קירות ובלי אורות חיים)
  ROCK: 15, ASHLAR: 16, FINE: 17,
  // ground
  ASPHALT: 20, PAVERS: 21, CURB: 22, GRASS: 23, STONE: 24, CONCRETE: 25, DIRT: 26, KERB: 27, DECK: 28,
  // סבב 4: הסימונים (קווים, מעברי חצייה, כיסויים) — באותה רשת של הקרקע; הצבע מהקודקוד כמו שהוא, חלק יותר
  MARK: 29,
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
};

const COMMON = /* glsl */`
uniform float uNight; uniform float uLit; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uFakeEnv; uniform float uTime; uniform float uWet; uniform float uIntDist; uniform vec4 uCheap;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ if (uCheap.x > 0.5) return 0.5; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm2(vec2 p){ if (uCheap.x > 0.5) return 0.5; return vnoise(p) * 0.6 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.1; }
// aa > 0 תמיד (סבב 3): smoothstep עם קצוות זהים = חלוקה באפס בזמן קומפילציה (D3D11 X4008 ב-Windows)
float bmask(vec2 p, vec2 lo, vec2 hi, vec2 aa){ aa = max(aa, vec2(1e-4)); vec2 a = smoothstep(lo - aa, lo + aa, p) * (1.0 - smoothstep(hi - aa, hi + aa, p)); return a.x * a.y; }
vec3 skyRefl(vec3 r){
  float up = clamp(r.y, -1.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyTop, pow(max(up, 0.0), 0.55));
  vec3 gnd = mix(uSkyHor * 0.62, vec3(0.24, 0.23, 0.21) * (1.0 - uNight * 0.85), smoothstep(0.0, 0.45, -up));
  vec3 c = mix(gnd, sky, smoothstep(-0.10, 0.06, up));
  float sd = max(dot(normalize(r), normalize(uSun)), 0.0);
  c += uSunCol * pow(sd, 180.0) * 6.0 * (1.0 - uNight) + uSunCol * pow(sd, 12.0) * 0.25 * (1.0 - uNight);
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
float glass = 0.0;       // כמה זכוכית בפיקסל
float lit = 0.0;         // כמה אור מבפנים (לילה)
vec3 litCol = vec3(1.0, 0.85, 0.62);
float rough = 0.85; float metal = 0.0; vec3 emis = vec3(0.0);
vec3 base = diffuseColor.rgb;
vec2 f = vFac;
vec2 aa = vec2(fwidth(f.x), fwidth(f.y / flH)) * 0.75 + 1e-4;
float far = smoothstep(0.18, 0.55, max(aa.x, aa.y));
float col = floor(f.x); float fu = fract(f.x);
float flr = floor(f.y / flH); float fv = fract(f.y / flH);
float rnd = h31(vec3(seed, col, flr));
float rnd2 = h31(vec3(seed + 7.0, col + 131.0, flr + 77.0));
vec3 glassTint = vec3(0.075, 0.10, 0.12);
float avgCov = 0.0;
float jit = 0.0;
if (fKind == 1.0 || fKind == 4.0) {
  // חלונות בודדים (מגורים, אבן, לבן, דייגים): רוחב לפי fract(ex), וריאנט לפי floor(ex): 0 חווה, 1 אבן/תריסים, 2 מגורים/תריס גלילה.
  // ex >= 10 — קטע קיר מעל חנויות (בלי יסוד/לכלוך תחתון; קומה 0 כאן היא כבר קומה א׳)
  // ex >= 20 — חיפוי אבן בקומת הקרקע (r3-buildings-gfx; בלי לפצל את הקיר לשני קטעים)
  // ex >= 40 — עמודות מפרצים בצבע מבטא (r3-buildings-gfx: שיכונים שונים זה מזה בלי משולשים נוספים)
  float accent = step(39.5, ex);
  float exA = ex - accent * 40.0;
  float clad = step(19.5, exA);
  float exC = exA - clad * 20.0;
  float upper = step(9.5, exC);
  float exb = exC - upper * 10.0;
  float ww = (fKind == 4.0) ? 0.5 : mix(0.30, 0.62, fract(exb));
  float variant = floor(exb);
  float island = (variant == 1.0 && flH < 3.0) ? 1.0 : 0.0;   // דייגים (קומה נמוכה)
  float nf = 1.0 - far;
  float bH = h31(floor(base * 255.0) + vec3(1.7, 3.1, 5.3));  // לבניין (צבע הקודקוד אחיד לכל הבניין)
  float sc = h21(vec2(bH * 91.0, 3.0));
  vec3 shc = island > 0.5
    ? (sc < 0.55 ? vec3(0.11, 0.30, 0.52) : sc < 0.8 ? vec3(0.13, 0.40, 0.42) : vec3(0.18, 0.36, 0.22))
    : variant == 0.0 ? vec3(0.36, 0.24, 0.15)
    : (sc < 0.34 ? vec3(0.17, 0.32, 0.21) : sc < 0.52 ? vec3(0.13, 0.28, 0.40) : sc < 0.8 ? vec3(0.38, 0.25, 0.15) : vec3(0.78, 0.78, 0.74));
  // טיח: רעש עדין בשתי תדירויות (הדק נמוג למרחק)
  vec2 pw = vec2(vWPos.x + vWPos.z, vWPos.y);
  float pn = vnoise(pw * 0.45) * 0.65 + 0.175;
  if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf;
  base *= 0.92 + 0.14 * pn;
  // אבן מסותתת (העיר העתיקה): נדבכים ומישקים
  if (variant == 1.0 && flH > 3.05) {
    vec2 st2 = vec2(f.x * 2.6 / 0.85, f.y / 0.4); st2.x += floor(st2.y) * 0.5;
    vec2 fs = fract(st2); vec2 aa2 = fwidth(st2) + 1e-4;
    float joint = 1.0 - bmask(fs, vec2(0.035), vec2(0.965), aa2);
    float blockV = h21(floor(st2) + vec2(seed, 3.0));
    float fade = 1.0 - smoothstep(0.25, 0.6, max(aa2.x, aa2.y));
    base *= mix(1.0, (0.92 + 0.13 * blockV) * (1.0 - 0.2 * joint), fade);
  }
  if (accent > 0.5) {
    float ac = h21(vec2(bH * 71.0, 4.0));
    vec3 accC = ac < 0.3 ? vec3(0.70, 0.42, 0.31) : ac < 0.55 ? vec3(0.50, 0.58, 0.64) : ac < 0.8 ? vec3(0.60, 0.65, 0.50) : vec3(0.62, 0.58, 0.52);
    float period = 3.0 + floor(h21(vec2(bH * 13.0, 6.0)) * 3.0);
    float isAcc = step(mod(col + floor(bH * 7.0), period), 0.5);
    base = mix(base, accC * (0.92 + 0.14 * pn), isAcc);
  }
  // חיפוי אבן ירושלמית בקומת הקרקע: גוון אבן לבניין ונדבכים עם מישקים (דועכים במרחק)
  if (clad > 0.5 && flr < 0.5 && f.y >= 0.0) {
    vec3 stC = vec3(0.84, 0.77, 0.63) * (0.9 + 0.16 * h21(vec2(bH * 37.0, 2.0)));
    vec2 st3 = vec2(f.x * 2.6 / 0.85, f.y / 0.42); st3.x += floor(st3.y) * 0.5;
    vec2 aa3 = fwidth(st3) + 1e-4;
    float j3 = 1.0 - bmask(fract(st3), vec2(0.035), vec2(0.965), aa3);
    float fd3 = 1.0 - smoothstep(0.25, 0.6, max(aa3.x, aa3.y));
    base = stC * mix(1.0, (0.92 + 0.13 * h21(floor(st3) + vec2(seed, 5.0))) * (1.0 - 0.2 * j3), fd3);
  }
  // לכלוך/AO בתחתית ופס יסוד כהה
  float low = 1.0 - upper;
  base *= 1.0 - low * 0.17 * (1.0 - smoothstep(0.0, 2.2, f.y));
  float plinth = low * (1.0 - smoothstep(0.50, 0.57, f.y));
  base = mix(base, base * 0.6 + vec3(0.02), plinth);
  // פס קומה (שפת התקרה / נדבך קרניז): בהיר, עם צל דק מעליו מהקומה שמתחת
  float slabOn = (flr > 0.5 || upper > 0.5) ? 1.0 : 0.0;
  float slabB = bmask(vec2(0.5, fv), vec2(0.0, -0.1), vec2(1.0, variant == 1.0 ? 0.065 : 0.045), aa) * slabOn;
  base = mix(base, min(base * 1.1 + 0.06, vec3(1.0)), slabB * mix(0.9, 0.45, far));
  base *= 1.0 - 0.16 * smoothstep(0.95, 0.995, fv) * nf;
  // מה בכל מפרץ: דלת כניסה (קומת קרקע), מרפסת מצוירת (טור שלם), או חלון עם תריסים
  float bayH = h31(vec3(seed + 3.0, col, 1.0));
  float isDoor = low * step(flr, 0.5) * step(abs(col - floor(h21(vec2(seed, 9.0)) * 2.0)), 0.5) * step(0.3, h21(vec2(seed, 4.0)));
  float balP = island > 0.5 ? 0.16 : variant == 2.0 ? (fract(exb) > 0.47 ? 0.36 : 0.2) : 0.0;
  float isBal = (slabOn > 0.5 && bayH < balP) ? 1.0 : 0.0;
  float wx0 = 0.5 - ww * 0.5, wx1 = 0.5 + ww * 0.5;
  float m = bmask(vec2(fu, fv), vec2(wx0, 0.28), vec2(wx1, 0.80), aa);
  float roll = 0.0;
  float slatA = 1.0 - smoothstep(0.3, 0.8, aa.y * flH * 9.0);
  float slat = mix(0.9, 0.82 + 0.18 * smoothstep(0.25, 0.75, fract(f.y * 9.0)), slatA);
  float shut = 0.0;   // כמה מהשטח תריסים (לממוצע במרחק)
  float sideB = variant == 1.0 ? step(rnd2, island > 0.5 ? 0.8 : 0.6) : variant == 0.0 ? 1.0 : step(bH, 0.42) * step(rnd2, 0.85);
  if (far > 0.995) {
    // מסלול מהיר כשהמפרץ קטן מפיקסל: רק הממוצעים (מרפסת כהה / גוון התריסים)
    float solid = step(0.5, h21(vec2(bH * 53.0, 1.0)));
    vec3 railCol = solid > 0.5 ? min(base * 1.06 + 0.03, vec3(1.0)) : (bH > 0.7 ? vec3(0.86, 0.86, 0.84) : vec3(0.15, 0.16, 0.17));
    base = isBal > 0.5 ? mix(base * 0.5, railCol, 0.32 + 0.3 * solid) : mix(base, shc, 0.22 * sideB * (1.0 - isDoor));
    shut = sideB * ww;
    m = 0.0;
  } else if (isBal > 0.5) {
    // מרפסת מצוירת: שקע כהה, דלת זכוכית, מעקה (קיר טיח מלא או פסי מתכת) ושפת רצפה בהירה
    float rec = bmask(vec2(fu, fv), vec2(0.08, 0.0), vec2(0.92, 0.90), aa);
    float door = bmask(vec2(fu, fv), vec2(0.30, 0.04), vec2(0.70, 0.82), aa);
    float railH = 0.40;
    float solid = step(0.5, h21(vec2(bH * 53.0, 1.0)));
    float rail = bmask(vec2(fu, fv), vec2(0.06, -0.1), vec2(0.94, railH), aa);
    float topRail = bmask(vec2(fu, fv), vec2(0.06, railH - 0.04), vec2(0.94, railH), aa);
    float barA = 1.0 - smoothstep(0.25, 0.6, aa.x * 22.0);
    float bars = mix(0.35, 1.0 - smoothstep(0.16, 0.3, abs(fract(fu * 22.0) - 0.5)), barA);
    vec3 railCol = solid > 0.5 ? min(base * 1.06 + 0.03, vec3(1.0)) : (bH > 0.7 ? vec3(0.86, 0.86, 0.84) : vec3(0.15, 0.16, 0.17));
    float railM = solid > 0.5 ? rail : clamp(topRail + (rail - topRail) * bars, 0.0, 1.0);
    vec3 bal = mix(base, base * 0.36 + vec3(0.01), rec);
    bal = mix(bal, railCol, railM);
    vec3 balAvg = mix(base * 0.5, railCol, 0.32 + 0.3 * solid);
    base = mix(bal, balAvg, far);
    m = door * (1.0 - railM);
  } else if (isDoor > 0.5) {
    // דלת כניסה: עץ צבוע/כהה במסגרת בהירה, עם צוהר זכוכית קטן
    float dm = bmask(vec2(fu, fv), vec2(0.33, -0.1), vec2(0.67, 0.74), aa);
    float dfr = bmask(vec2(fu, fv), vec2(0.29, -0.1), vec2(0.71, 0.79), aa) - dm;
    float pnl = 1.0 - 0.25 * bmask(vec2(fract(fu * 6.0), fv), vec2(0.2, 0.08), vec2(0.8, 0.5), vec2(aa.x * 6.0, aa.y)) * nf;
    vec3 dcol = (variant == 1.0 && island < 0.5) ? vec3(0.30, 0.20, 0.12) : shc * 0.9;
    base = mix(base, min(base * 1.15 + 0.05, vec3(1.0)), dfr * nf);
    base = mix(base, dcol * pnl, dm * mix(1.0, 0.6, far));
    m = bmask(vec2(fu, fv), vec2(0.37, 0.58), vec2(0.63, 0.70), aa);
  } else {
    // חלון: מסגרת, משקוף, אדן עם צל ושובל לכלוך מתחתיו
    float frm = bmask(vec2(fu, fv), vec2(wx0 - 0.035, 0.25), vec2(wx1 + 0.035, 0.84), aa) - m;
    float sill = bmask(vec2(fu, fv), vec2(wx0 - 0.06, 0.22), vec2(wx1 + 0.06, 0.26), aa);
    float sillSh = bmask(vec2(fu, fv), vec2(wx0 - 0.05, 0.19), vec2(wx1 + 0.05, 0.22), aa);
    float lintel = bmask(vec2(fu, fv), vec2(wx0 - 0.05, 0.84), vec2(wx1 + 0.05, 0.895), aa);
    float streak = bmask(vec2(fu, fv), vec2(wx0 + 0.04, 0.02), vec2(wx1 - 0.04, 0.19), aa) * smoothstep(0.0, 0.19, fv);
    vec3 light = min(base * 1.16 + 0.05, vec3(1.0));
    base = mix(base, light, clamp(frm + lintel, 0.0, 1.0) * nf);
    base = mix(base, base * 0.62, sillSh * nf);
    base *= 1.0 - 0.07 * streak * nf;
    base = mix(base, light, sill * nf);
    // תריסים צדדיים מעץ: באבן/באי (רוב החלונות) ובחלק מבתי המגורים; חלקם סגורים
    float side = sideB;
    float closed = side * step(rnd2, 0.2);
    float sh = side * (bmask(vec2(fu, fv), vec2(wx0 - ww * 0.5 - 0.01, 0.28), vec2(wx0 - 0.01, 0.80), aa)
                     + bmask(vec2(fu, fv), vec2(wx1 + 0.01, 0.28), vec2(wx1 + ww * 0.5 + 0.01, 0.80), aa)) * (1.0 - closed);
    base = mix(base, shc * slat, clamp(sh + closed * m, 0.0, 1.0) * nf);
    m *= 1.0 - closed;
    shut = side * ww;
    // תריס גלילה (מגורים בלי תריסים צדדיים): ארגז מעל החלון והתריס חצי סגור
    if (variant == 2.0 && side < 0.5) {
      float box = bmask(vec2(fu, fv), vec2(wx0 - 0.02, 0.80), vec2(wx1 + 0.02, 0.86), aa);
      base = mix(base, min(base * 1.05 + 0.04, vec3(1.0)), box * nf);
      roll = rnd2 > 0.4 ? step(fv, 0.80) * step(0.80 - (rnd2 - 0.4) * 0.85, fv) : 0.0;
      vec3 rc = mix(vec3(0.74, 0.73, 0.70), base, 0.35) * slat;
      base = mix(base, rc, roll * m * nf);
      shut = (rnd2 - 0.4) * 0.6 * ww * step(0.4, rnd2);
    }
    // במרחק: התריסים בממוצע (צבע מעט לכיוון התריס)
    base = mix(base, mix(base, shc, 0.22 * side), far);
  }
  avgCov = ww * 0.52 * 0.8 * (1.0 - 0.5 * clamp(shut / max(ww, 0.01), 0.0, 1.0)) * (1.0 - 0.4 * isBal);
  glass = mix(m * (1.0 - roll), avgCov, far);
  // בתי האבן (וריאנט 1, קומה > 3.05 — העיר העתיקה): יותר חלונות דולקים — שהסמטאות לא יהיו חשוכות (r3-buildings-gfx)
  float litK = (variant == 1.0 && flH > 3.05) ? 1.05 : 0.75;
  lit = mix(step(rnd, uLit * litK) * m * (1.0 - roll * 0.9), uLit * litK * avgCov, far);
  litCol = rnd2 < 0.62 ? vec3(1.0, 0.68, 0.36) : vec3(0.75, 0.86, 1.0);
}
else if (fKind == 2.0) {
  // סרט חלונות (משרדים): פס זכוכית לכל קומה, עמודונים
  float m = bmask(vec2(fv, fv), vec2(0.30, 0.30), vec2(0.88, 0.88), aa.yy);
  float mull = 1.0 - bmask(vec2(fract(f.x * 2.0), 0.5), vec2(0.04, 0.0), vec2(0.96, 1.0), aa * 2.0);
  avgCov = 0.58;
  glass = mix(m * (1.0 - mull * 0.85), avgCov, far);
  base = mix(base, vec3(0.70, 0.73, 0.75), m * mull * (1.0 - far));
  lit = mix(step(rnd, uLit * 0.45) * m, uLit * 0.45 * avgCov, far);
  litCol = rnd2 < 0.35 ? vec3(1.0, 0.75, 0.45) : vec3(0.78, 0.88, 1.0);
  rough = 0.6;
}
else if (fKind == 3.0 || fKind == 11.0) {
  // קיר מסך: זכוכית מלאה עם שבכה דקה ופס רצפה. ex: 0 — מסגרת כהה, 1 — מסגרת בהירה,
  // 2 — סנפירים אנכיים בהירים, 3 — פסים אופקיים אטומים (ספנדרל) לסירוגין
  float variant = floor(ex + 0.5);
  float mw = variant == 2.0 ? 0.11 : 0.03;
  float mv = 1.0 - bmask(vec2(fu, 0.5), vec2(mw, 0.0), vec2(1.0 - mw, 1.0), aa);
  float slabTop = variant == 3.0 ? 0.62 : 0.97;
  float slab = 1.0 - bmask(vec2(0.5, fv), vec2(0.0, 0.10), vec2(1.0, slabTop), aa);
  float frame = max(mv, slab);
  avgCov = variant == 3.0 ? 0.5 : variant == 2.0 ? 0.74 : 0.86;
  glass = mix(1.0 - frame, avgCov, far);
  vec3 tint0 = base;
  vec3 frameCol = variant == 0.0 ? tint0 * 0.5 : variant == 3.0 ? vec3(0.80, 0.80, 0.78) : variant == 2.0 ? vec3(0.74, 0.77, 0.80) : mix(tint0 * 0.5, vec3(0.6, 0.64, 0.68), 0.6);
  base = mix(base, frameCol, frame * (1.0 - far));
  if (far > 0.0) base = mix(base, mix(tint0 * 0.42, frameCol, 1.0 - avgCov), far);
  float panel = h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr));
  lit = mix(step(panel, uLit * 0.46) * (1.0 - frame) * (0.6 + 0.4 * fv), uLit * 0.46 * 0.7, far);
  litCol = panel < 0.25 ? vec3(1.0, 0.76, 0.46) : vec3(0.74, 0.86, 1.0);
  glassTint = tint0 * 0.42 * (0.85 + 0.3 * h31(vec3(seed, col, floor(flr * 0.5) + 5.0)));
  jit = (panel - 0.5) * 0.07;
  metal = 0.35; rough = 0.25;
}
else if (fKind == 7.0) {
  // וילה: חלונות ענק מהרצפה לתקרה במסגרת אלומיניום כהה, שפת תקרה לבנה, מעקה זכוכית בקומה העליונה,
  // ומפרצים אטומים בחיפוי אבן ירושלמית; טיח עם רעש עדין ולכלוך בתחתית
  float nf = 1.0 - far;
  vec2 pw = vec2(vWPos.x + vWPos.z, vWPos.y);
  float pn = vnoise(pw * 0.45) * 0.65 + 0.175;
  if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf;
  base *= 0.93 + 0.12 * pn;
  float solidBay = step(h31(vec3(seed, col, 3.0)), 0.3);   // טורים אטומים (חיפוי אבן)
  float m = bmask(vec2(fu, fv), vec2(0.12, 0.06), vec2(0.88, 0.84), aa);
  float frm = bmask(vec2(fu, fv), vec2(0.10, 0.04), vec2(0.90, 0.86), aa) - m;
  // בלי צלב: או קורה אנכית (שתי כנפיים) או קורה אופקית (משקוף עליון) — לעולם לא שתיהן יחד (בקשת הבעלים)
  float mull = mix(bmask(vec2(fu, fv), vec2(0.49, 0.06), vec2(0.51, 0.84), aa), bmask(vec2(fu, fv), vec2(0.12, 0.62), vec2(0.88, 0.64), aa), step(0.5, rnd));
  // חיפוי אבן במפרצים האטומים
  vec2 st2 = vec2(f.x * 3.6 / 0.9, f.y / 0.45); st2.x += floor(st2.y) * 0.5;
  vec2 aa2 = fwidth(st2) + 1e-4;
  float joint = 1.0 - bmask(fract(st2), vec2(0.03), vec2(0.97), aa2);
  float fade = 1.0 - smoothstep(0.25, 0.6, max(aa2.x, aa2.y));
  vec3 stoneC = vec3(0.86, 0.79, 0.65) * (0.92 + 0.12 * h21(floor(st2) + seed));
  stoneC *= mix(1.0, 1.0 - 0.22 * joint, fade);
  float clad = solidBay * bmask(vec2(fu, fv), vec2(0.02, -0.1), vec2(0.98, 1.1), aa);
  base = mix(base, mix(stoneC, vec3(0.84, 0.78, 0.66), far), clad);
  // שפת תקרה בהירה וצל מתחתיה
  float slab = bmask(vec2(0.5, fv), vec2(0.0, 0.88), vec2(1.0, 1.1), aa);
  base = mix(base, vec3(0.93, 0.92, 0.89), slab * 0.85);
  base *= 1.0 - 0.15 * bmask(vec2(0.5, fv), vec2(0.0, 0.855), vec2(1.0, 0.88), aa) * nf;
  base *= 1.0 - 0.15 * (1.0 - smoothstep(0.0, 1.8, f.y));
  float gl = m * (1.0 - solidBay);
  float fr2 = clamp((frm + mull * m) * (1.0 - solidBay), 0.0, 1.0);
  base = mix(base, vec3(0.16, 0.17, 0.18), fr2 * nf);
  // מעקה זכוכית בקומות העליונות (מוט עליון דק וזכוכית בהירה)
  float rail = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, -0.1), vec2(1.0, 0.36), aa) * (1.0 - solidBay);
  float rTop = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, 0.335), vec2(1.0, 0.36), aa) * (1.0 - solidBay);
  avgCov = 0.6;
  glass = mix(gl * (1.0 - fr2), avgCov * 0.62, far);
  lit = mix(step(rnd, uLit) * glass, uLit * avgCov * 0.62, far);
  base = mix(base, vec3(0.8, 0.82, 0.83), rTop * nf);
  glass *= 1.0 - 0.25 * rail * nf;
  litCol = vec3(1.0, 0.7, 0.4);
}
else if (fKind == 5.0 || fKind == 8.0) {
  // גלי פח (מחסנים) / מכולה: צלעות אנכיות; במחסן — שורת חלונות עליונה
  float rib = sin(f.x * 6.2832) * 0.5 + 0.5;
  float ribAA = 1.0 - smoothstep(0.3, 0.8, aa.x * 2.0);
  base *= mix(1.0, 0.82 + 0.18 * rib, ribAA);
  rough = 0.55; metal = 0.25;
  if (fKind == 8.0) {
    float dirt = fbm2(vWPos.xz * 0.35 + vWPos.y * 0.5);
    base *= 0.85 + 0.25 * dirt;
    rough = 0.6; metal = 0.3;
  } else if (ex > 0.5) {
    float m = bmask(vec2(0.5, f.y), vec2(0.0, ex - 2.0), vec2(1.0, ex - 0.8), vec2(1e-4, aa.y * flH));
    glass = m * 0.8;
    lit = m * uLit * 0.6;
    litCol = vec3(0.9, 0.95, 1.0);
  }
}
else if (fKind == 6.0) {
  // רעפים: שורות לפי השיפוע, רעף לפי הרוחב
  float row = floor(f.y / 0.34); float fr = fract(f.y / 0.34);
  float tx = f.x / 0.27 + row * 0.5; float tid = floor(tx); float ft = fract(tx);
  float tv = h21(vec2(tid, row + seed));
  vec3 tc = base * (0.82 + 0.3 * tv);
  float shade = mix(0.72, 1.0, smoothstep(0.0, 0.35, fr)) * mix(1.0, 0.85, smoothstep(0.75, 1.0, fr));
  float groove = 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.12, abs(ft - 0.5) - 0.38));
  float aaT = smoothstep(0.08, 0.4, fwidth(f.y / 0.34));
  base = mix(tc * shade * groove, base * 0.92, aaT);
  base *= 0.9 + 0.2 * fbm2(vWPos.xz * 0.2);
  rough = 0.78;
}
else if (fKind == 10.0) {
  // גג שטוח: חצץ/איטום עם כתמים
  float n = fbm2(vWPos.xz * 0.8);
  base *= 0.86 + 0.22 * n;
  rough = 0.95;
}
else if (fKind == 13.0) {
  // תריסי אוורור/חזית מתכת פסים אופקיים
  float l = sin(f.y * 6.2832 * 2.5) * 0.5 + 0.5;
  base *= 0.8 + 0.2 * l;
  rough = 0.5; metal = 0.4;
}
// חזית חנות בקומת הקרקע (aPar.x = 4 מסומן על החלק התחתון — כאן: ex >= 10 → ויטרינה)
if (fKind == 14.0) {
  // ויטרינה: זכוכית גדולה 0.45–3.3 מ' עם מסגרת כהה וקורה
  float m = bmask(vec2(fu, f.y), vec2(0.06, 0.45), vec2(0.94, 3.25), vec2(aa.x, aa.y * flH));
  if (ex > 0.5) {
    // קשת אבן (העיר העתיקה): פתח עם ראש חצי עגול
    float xm = (fu - 0.5) * 4.5;
    float inArch = (abs(xm) < 1.55 && f.y < 2.35) || length(vec2(xm, f.y - 2.35)) < 1.55 ? 1.0 : 0.0;
    float ring = (abs(xm) < 1.85 && f.y < 2.35) || length(vec2(xm, f.y - 2.35)) < 1.85 ? 1.0 : 0.0;
    base = mix(base, base * 1.15 + 0.04, (ring - inArch) * (1.0 - far));
    m = inArch * step(0.08, f.y);
  }
  float door = bmask(vec2(fu, f.y), vec2(0.38, 0.0), vec2(0.62, 2.6), vec2(aa.x, aa.y * flH)) * step(0.62, rnd);
  float fasc = bmask(vec2(0.5, f.y), vec2(0.0, 3.3), vec2(1.0, 4.4), vec2(1e-4, aa.y * flH));
  base = mix(base, vec3(0.16, 0.17, 0.18), (1.0 - m) * 0.0);
  base = mix(base, base * 0.55 + vec3(0.03), fasc * step(ex, 0.5));
  m = max(m, door);
  // מוצגים בפנים: מדפים כהים בגובה שונה ועמוד באמצע
  float shelf = (1.0 - smoothstep(0.0, 0.03, abs(fract(fu * 3.0 + rnd) - 0.5) - 0.32)) * step(f.y, 1.2 + rnd * 1.2);
  float midM = 1.0 - smoothstep(0.0, 0.02, abs(fu - 0.5) - 0.012);
  float lm = m * (1.0 - 0.65 * shelf) * (1.0 - midM);
  base = mix(base, vec3(0.12), m * midM * (1.0 - far));
  glass = mix(m * (1.0 - midM), 0.7, far);
  lit = mix(lm, 0.55, far) * (0.35 + 0.4 * step(0.25, rnd)) * step(0.12, rnd);
  // סבב 4: בלילה חלק מהחנויות סגורות — תריס גלילה ממתכת (לא ויטרינה מוארת שטוחה)
  float shut = step(rnd, 0.12 + 0.33 * uNight) * m;
  float ribS = 0.78 + 0.22 * step(0.4, fract(f.y * 7.0));
  base = mix(base, vec3(0.50, 0.52, 0.53) * mix(ribS, 0.9, far), shut);
  glass *= 1.0 - shut; lit *= 1.0 - shut;
  litCol = mix(vec3(1.0, 0.8, 0.55), vec3(0.85, 0.92, 1.0), step(0.6, rnd));
  glassTint = vec3(0.12, 0.13, 0.13);
  rough = 0.7;
}
// בסיס/יסודות מתחת לקומת הקרקע (בשיפוע): בלי חלונות
if (f.y < 0.0 && fKind > 0.5 && fKind < 15.0 && fKind != 6.0 && fKind != 9.0 && fKind != 12.0) { glass = 0.0; lit = 0.0; base *= 0.72; }
if (fKind == 9.0) {
  // פנס / נורה: זוהר בלילה
  emis = base * uNight * 4.0;
  base *= 0.35;
}
if (fKind == 12.0) {
  emis = base * (0.5 + uNight * 2.5);
  base *= 0.4;
}
// r4-fortress: צוק / אבן גזית / חלק — הדגם במטרים, בלי תלות במתג הרעש של low (זו כל היופי של האבן)
if (fKind > 14.5 && fKind < 17.5) {
  if (fKind < 15.5 && seed > 0.5) {
    // פני הרמה: עפר, חצץ וכתמים (ox — מיקום בעולם)
    vec2 g1 = vWPos.xz * 0.16, gi = floor(g1), gf = fract(g1); gf = gf * gf * (3.0 - 2.0 * gf);
    float gn = mix(mix(h21(gi), h21(gi + vec2(1.0, 0.0)), gf.x), mix(h21(gi + vec2(0.0, 1.0)), h21(gi + vec2(1.0, 1.0)), gf.x), gf.y);
    vec2 pb = vWPos.xz * 6.5; float pa = fwidth(pb.x) + fwidth(pb.y), pv = h21(floor(pb));
    base *= 0.84 + 0.30 * gn;
    base *= 1.0 + (step(0.88, pv) * 0.10 - step(pv, 0.10) * 0.10) * (1.0 - smoothstep(0.3, 1.2, pa));
    rough = 1.0;
  } else if (fKind < 15.5) {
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
  } else if (fKind < 16.5) {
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
bool tower = fKind == 3.0 || fKind == 11.0;
// מלבן החלון בתוך התא (לווילונות/תריסים)
float wwP = (fKind == 4.0) ? 0.5 : mix(0.30, 0.62, fract(ex));
vec4 winR = fKind == 2.0 ? vec4(0.0, 0.30, 1.0, 0.88) : tower ? vec4(0.0, 0.10, 1.0, 0.97) : fKind == 7.0 ? vec4(0.10, 0.06, 0.90, 0.86)
          : fKind == 14.0 ? vec4(0.06, 0.10, 0.94, 0.74) : vec4(0.5 - wwP * 0.5, 0.28, 0.5 + wwP * 0.5, 0.80);
vec2 rc = vec2(tower ? fract(f.x * 0.5) : fu, fv);
vec2 wl = clamp((rc - winR.xy) / max(winR.zw - winR.xy, vec2(1e-3)), 0.0, 1.0);
// מסגרת חלון (צלב: עמודון ומשקוף עליון) בחלונות מגורים/וילות — חלון אמיתי, לא לוח
vec2 wpx = vec2(fwidth(wl.x), fwidth(wl.y)) + 1e-4;   // מחוץ לענף (נגזרות)
if ((fKind == 1.0 || fKind == 4.0 || fKind == 7.0) && glass > 0.01) {
  float fw2 = 0.035;
  float mul = 1.0 - smoothstep(fw2, fw2 + wpx.x * 1.5, abs(wl.x - 0.5));
  float tr = 1.0 - smoothstep(fw2, fw2 + wpx.y * 1.5, abs(wl.y - 0.68));
  float edgeF = 1.0 - bmask(wl, vec2(0.03), vec2(0.97), wpx);
  float frmM = max(max(mul, tr), edgeF) * (1.0 - far) * step(0.02, glass);
  vec3 frameC = rnd2 < 0.5 ? vec3(0.86, 0.85, 0.82) : vec3(0.30, 0.24, 0.18);
  base = mix(base, frameC, frmM * glass);
  lit *= 1.0 - frmM * 0.9;
  glass *= 1.0 - frmM;
}
// זכוכית: גוון כהה ביום עם השתקפות (מתווספת אחרי התאורה), אור פנים בלילה
vec3 gInterior = glassTint * (0.9 + 0.4 * rnd2);
base = mix(base, gInterior * 0.7, glass);
rough = mix(rough, 0.08, glass);
metal = mix(metal, 0.0, glass);
// r3-buildings-gfx: מרחוק (far) החלונות הדולקים מתמצעים לפיקסל אחד — מגבירים, כדי שהעיר בלילה תנצנץ גם מהגבעות
float nightLit = lit * uNight * (1.0 + 0.9 * far);
// ---------- סבב 4: חדרים אמיתיים מאחורי החלונות (interior mapping זול) ----------
// כל מפרץ×קומה = חדר (במגדלי זכוכית: 2 מפרצים). קרן מהמצלמה נכנסת דרך החלון ופוגעת בקיר האחורי/צדדי/תקרה/רצפה.
// מרחוק (far) או מעבר ל-uIntDist (נמוך ב-low) — הממוצע של החדר, בלי החישוב.
vec3 dWx = dFdx(vWPos), dWy = dFdy(vWPos);
float dUx = dFdx(f.x), dUy = dFdy(f.x);
vec3 Vw = vWPos - cameraPosition; float camD = length(Vw); Vw /= max(camD, 1e-3);
float rId = tower ? h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr)) : rnd;
float rId2 = h31(vec3(seed + 3.0, floor(f.x * (tower ? 0.5 : 1.0)) + 7.0, flr + 13.0));
// גוון החדר: בז' חם, לבן, ירקרק-אפור, תכלת
vec3 roomTint = rId2 < 0.35 ? vec3(0.86, 0.76, 0.62) : rId2 < 0.6 ? vec3(0.88, 0.86, 0.82) : rId2 < 0.8 ? vec3(0.70, 0.76, 0.66) : vec3(0.66, 0.74, 0.82);
float useIM = glass > 0.01 && uCheap.z < 0.5 ? (1.0 - far) * (1.0 - smoothstep(uIntDist * 0.75, uIntDist, camD)) : 0.0;
vec3 roomL = roomTint * vec3(0.78, 0.74, 0.70);   // ממוצע (מרחוק)
float lamp = 1.0;
if (useIM > 0.0) {
  vec3 Ng = normalize(cross(dWx, dWy)); if (dot(Ng, Vw) > 0.0) Ng = -Ng;
  vec3 Tg = vec3(-Ng.z, 0.0, Ng.x);
  float bw = clamp(length(vec2(dot(dWx, Tg), dot(dWy, Tg))) / max(length(vec2(dUx, dUy)), 1e-5), 0.8, 6.0) * (tower ? 2.0 : 1.0);
  float rh = flH;
  float rd = mix(0.8, 1.3, fract(rId2 * 5.3)) * max(bw, 2.8);
  vec3 p = vec3(rc.x * bw, rc.y * rh, 0.0);
  vec3 d = vec3(dot(Vw, Tg), Vw.y, -dot(Vw, Ng));
  d.z = max(d.z, 0.04);
  d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
  float tx = (d.x > 0.0 ? bw - p.x : -p.x) / d.x;
  float ty = (d.y > 0.0 ? rh - p.y : -p.y) / d.y;
  float tz = rd / d.z;
  float t = min(min(tx, ty), tz);
  vec3 hp = p + d * t;
  vec3 hn = clamp(hp / vec3(bw, rh, rd), 0.0, 1.0);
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
  vec3 Lp = vec3(0.5 * bw, rh - 0.35, 0.55 * rd);
  vec3 dl = (hp - Lp) / vec3(bw, rh, rd);
  float fall = 0.32 + 1.05 * exp(-dot(dl, dl) * 2.6);
  // פס תקרה/קרניז כהה ושיפולים — קווי העומק של החדר
  float edge = (t == tz || t == tx) ? (1.0 - 0.35 * step(0.93, hn.y)) * (1.0 - 0.3 * step(hn.y, 0.035)) : 1.0;
  c *= fall * edge;
  roomL = mix(roomL, c, useIM);
}
// וילונות / תריסים פנימיים על מישור החלון
float cType = fract(rId2 * 11.3);
vec3 cloth = cType < 0.33 ? vec3(0.92, 0.88, 0.78) : cType < 0.66 ? vec3(0.75, 0.42, 0.30) : vec3(0.45, 0.55, 0.68);
float drape = 0.0;
if (fKind == 2.0 || tower) {
  // משרדים: תריס ונציאני מורד חלקית
  float bl = step(0.7, rId2) * (0.15 + 0.45 * fract(rId2 * 7.7));
  float slat = 0.75 + 0.25 * step(0.35, fract(wl.y * flH * 9.0));
  drape = step(1.0 - bl, wl.y) * slat * (1.0 - far * 0.5);
  cloth = vec3(0.82, 0.82, 0.78);
} else if (fKind != 14.0) {
  float ca = 0.06 + 0.14 * fract(rId2 * 23.1);
  float side = 1.0 - smoothstep(ca - 0.02, ca + 0.02, min(wl.x, 1.0 - wl.x));
  float fold = 0.8 + 0.2 * sin(wl.x * 60.0);
  drape = step(0.55, fract(rId2 * 17.3)) * side * fold;
  // וילון שקוף על כל החלון לחלק מהחלונות
  drape = max(drape, step(0.9, rId2) * 0.4);
}
drape *= mix(1.0, 0.5, far);
// צבע האור: 60% חם #FFD9A0, ‏40% קר #CFE6FF (15.1), עם וריאציה
vec3 lampC = fract(rId * 7.77) < 0.6 ? vec3(1.0, 0.69, 0.35) : vec3(0.55, 0.70, 0.92);
lampC = mix(lampC, litCol, 0.35) * (0.8 + 0.4 * fract(rId * 3.9));
vec3 roomLit = mix(roomL, cloth * 0.75, drape);   // הבד מואר מאחור
vec3 roomDay = mix(roomL, cloth * 0.9, drape);
emis += roomLit * lampC * nightLit * 0.75;
// חדר כבוי בלילה: כמעט חושך, ומדי פעם ריצוד כחלחל של טלוויזיה
float dark = glass * (1.0 - step(0.02, lit)) * uNight;
float tv = step(0.93, fract(rId2 * 31.7)) * (0.55 + 0.45 * sin(uTime * 6.0 + rId * 40.0) * sin(uTime * 2.3 + rId2 * 9.0));
emis += dark * (roomDay * 0.03 + vec3(0.25, 0.4, 0.8) * tv * 0.35 * (1.0 - drape * 0.5));
// ביום — החדר נראה מעומעם דרך הזכוכית (אור יום מפוזר)
emis += roomDay * glass * 0.16 * (1.0 - uNight) * (1.0 - 0.35 * float(tower));
// קירות בלילה: אור סביבה ליילי עדין (שמיים + זוהר העיר) — לא שחור
emis += base * (1.0 - glass) * uNight * (fKind > 14.5 && vPar.z > 8.0 ? 0.0 : 1.0) * (vec3(0.030, 0.036, 0.055) + vec3(0.035, 0.024, 0.012) * exp(-max(vWPos.y - 2.0, 0.0) * 0.04));
diffuseColor.rgb = base;
float cGlass = glass; float cJit = jit;
`;

// סבב 4: פנסי הרחוב מאירים גם את הקירות והקומות התחתונות (אותה טקסטורת פנסים כמו בקרקע; לא אורות אמיתיים)
const FACADE_LAMP = /* glsl */`
if (uNight > 0.004 && vWPos.y < 40.0 && uCheap.w < 0.5) {
  vec3 fNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 fl = lampLight(vWPos, fNw) * uNight;
  totalEmissiveRadiance += fl * sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.26 * (1.0 - 0.8 * cGlass);
}
`;
function patchFacade(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = COMMON + LAMPS_GLSL + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FACADE_FRAG)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;\n' + FACADE_LAMP)
      .replace('#include <opaque_fragment>', /* glsl */`
        if (uCheap.y < 0.5 && cGlass > 0.001) {
          vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec3 Vw = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
          vec3 R = reflect(Vw, Nw);
          R.xz += vec2(cJit, -cJit * 0.6);
          float fr = 0.06 + 0.94 * pow(1.0 - max(dot(-Vw, Nw), 0.0), 4.0);
          vec3 refl = skyRefl(R) * (1.0 - uNight * 0.85);
          outgoingLight += refl * fr * cGlass * uFakeEnv * (1.0 - nightLit * 0.6);
        }
        if (vPar.z > 8.0 && vPar.x > 14.5 && vPar.x < 17.5) outgoingLight = totalEmissiveRadiance; // בפנים — רק האור האפוי (r4-fortress)
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'tc3d-facade-4';
  return mat;
}

// ---------- הקרקע: אספלט, מדרכות, אבני שפה, דשא ----------
const GROUND_FRAG = /* glsl */`
float fKind = floor(vPar.x + 0.5);
float ex = vPar.w;
vec3 base = diffuseColor.rgb;
float rough = 0.92;
vec2 wp = vWPos.xz;
if (fKind == 20.0 || fKind == 28.0) {
  float n = fbm2(wp * 0.15);
  float g = h21(floor(wp * 9.0));
  float patchv = smoothstep(0.62, 0.66, vnoise(wp * 0.035 + seedOff));
  base *= 0.86 + 0.2 * n + 0.07 * (g - 0.5);
  base = mix(base, base * 0.78, patchv * 0.6);
  // פסי צמיגים כהים לאורך הנתיב (u = רוחב יחסי)
  float tr = smoothstep(0.18, 0.0, abs(fract(vFac.y / 3.5) - 0.28)) + smoothstep(0.18, 0.0, abs(fract(vFac.y / 3.5) - 0.72));
  base *= 1.0 - 0.07 * tr * (1.0 - smoothstep(0.5, 2.0, fwidth(vFac.y)));
  rough = 0.9;
}
else if (fKind == 21.0) {
  // מרצפות 40×40
  vec2 t = wp / 0.4; vec2 ft = fract(t);
  vec2 aa = fwidth(t) + 1e-4;
  float j = bmask(ft, vec2(0.04), vec2(0.96), aa);
  float tv = h21(floor(t));
  base *= mix(0.78, 0.94 + 0.1 * tv, mix(j, 0.85, smoothstep(0.3, 0.9, aa.x)));
  base *= 0.92 + 0.12 * fbm2(wp * 0.3);
  rough = 0.85;
}
else if (fKind == 22.0) {
  // אבן שפה: צבועה (אדום-לבן / כחול-לבן) לפי ex
  if (ex > 0.5) {
    float s = step(0.5, fract(vFac.x / 1.0));
    vec3 pc = ex > 1.5 ? vec3(0.08, 0.24, 0.62) : vec3(0.62, 0.08, 0.07);
    base = mix(vec3(0.86, 0.86, 0.84), pc, s);
  }
  base *= 0.92 + 0.1 * vnoise(wp * 2.0);
  rough = 0.8;
}
else if (fKind == 23.0) {
  float n = fbm2(wp * 0.25);
  base *= 0.8 + 0.35 * n;
  rough = 0.95;
}
else if (fKind == 24.0) {
  // אבן משתלבת / אבן ירושלמית מסותתת (סמטאות, כיכרות)
  vec2 t = wp / vec2(0.9, 0.6); t.x += floor(t.y) * 0.5; vec2 ft = fract(t);
  vec2 aa = fwidth(t) + 1e-4;
  float j = bmask(ft, vec2(0.05), vec2(0.95), aa);
  float tv = h21(floor(t));
  base *= mix(0.72, 0.9 + 0.18 * tv, mix(j, 0.85, smoothstep(0.3, 0.9, aa.x)));
  rough = 0.82;
}
else if (fKind == 25.0) {
  base *= 0.88 + 0.16 * fbm2(wp * 0.5 + vWPos.y);
  rough = 0.85;
}
else if (fKind == 26.0) {
  base *= 0.8 + 0.3 * fbm2(wp * 0.3);
  rough = 1.0;
}
else if (fKind == 27.0) {
  float s = step(0.5, fract(vFac.x / 3.0));
  base = mix(vec3(0.85, 0.85, 0.83), vec3(0.75, 0.1, 0.08), s);
  rough = 0.6;
}
else if (fKind == 29.0) {
  // סימונים (היו חומר נפרד, חספוס 0.65): הצבע מהקודקוד בלי רעש
  rough = 0.65;
}
diffuseColor.rgb = base;
`;

// שלוליות האור של הפנסים על הקרקע: albedo × אור הפנס × לילה; כביש רטוב — מחזיר יותר (וקצת ברק בלי albedo)
const GROUND_LAMP = /* glsl */`
if (uNight > 0.004) {
  vec3 lNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 lamp = lampLight(vWPos, lNw) * uNight;
  // albedo דחוס (שורש): מדרכה בהירה לא "נשרפת" ללבן, והאספלט הכהה עדיין מקבל שלולית ברורה
  vec3 lAlb = sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.32;
  totalEmissiveRadiance += lamp * (lAlb * (1.0 + 0.9 * uWet) + 0.025 * uWet);
}
`;

function patchGround(mat, key) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = COMMON + LAMPS_GLSL + 'const vec2 seedOff = vec2(3.1, 7.7);\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GROUND_FRAG)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= rough / 0.9;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GROUND_LAMP);
  };
  mat.customProgramCacheKey = () => 'tc3d-' + key;
  return mat;
}

export function makeMaterials() {
  const facade = patchFacade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
  facade.name = 'city-facade';
  // הכבישים "מנצחים" את השטח (polygonOffset שלילי). סבב 4: הקרקע, הריצוף שמתחת (base) והסימונים (marks) — רשת אחת
  // לאריח בחומר הזה (היו שלושה חומרים עם polygonOffset שונה). הסדר ביניהם — בגובה הגיאומטריה עצמה: הריצוף 2+ ס"מ מתחת
  // לכביש ולשטחים, הסימונים 1.2–1.6 ס"מ מעל המשטח (בעומק ההפוך/הלוגריתמי polygonOffset ממילא כמעט לא עוזר)
  const ground = patchGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'ground-1');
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

// החומרים של העיר — הכול פרוצדורלי בשיידר (בלי טקסטורות): חלונות, חזיתות חנויות, רעפים, גלי פח, מכולות, אספלט, מרצפות.
// חומר אחד לכל הבניינים (facade), אחד לכבישים ולמדרכות (ground) ואחד לסימונים (marks) — מעט קריאות ציור.
// המדים המשותפים (U) מתעדכנים פעם בפריים מ-index.js: לילה, אחוז חלונות דולקים, צבעי השמיים להשתקפות.
import * as THREE from 'three';
import { LAMPS_GLSL } from './lamps.js';

// סוגי המשטחים (aPar.x)
export const K = {
  PLAIN: 0, PUNCHED: 1, RIBBON: 2, CURTAIN: 3, SHOP: 4, METAL: 5, TILES: 6, VILLA: 7, CONTAINER: 8,
  LAMP: 9, ROOF: 10, GLASS: 11, GLOW: 12, LOUVER: 13, STORE: 14,
  // ground
  ASPHALT: 20, PAVERS: 21, CURB: 22, GRASS: 23, STONE: 24, CONCRETE: 25, DIRT: 26, KERB: 27, DECK: 28,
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
  // שלוליות האור של הפנסים (lamps.js): טקסטורת הנתונים, הרשת, הצבעים לפי סוג, כמה פנסים לתא (0 = כבוי)
  uLampTex: { value: null },
  uLampGrid: { value: new THREE.Vector4(0, 0, 1 / 16, 0) },
  uLampCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  uLampSlots: { value: 0 },
};

const COMMON = /* glsl */`
uniform float uNight; uniform float uLit; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uFakeEnv; uniform float uTime; uniform float uWet;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm2(vec2 p){ return vnoise(p) * 0.6 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.1; }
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
  // חלונות בודדים (מגורים, אבן, לבן): רוחב לפי ex
  float ww = (fKind == 4.0) ? 0.5 : mix(0.30, 0.62, fract(ex));
  float m = bmask(vec2(fu, fv), vec2(0.5 - ww * 0.5, 0.28), vec2(0.5 + ww * 0.5, 0.80), aa);
  // מסגרת/אדן: מלבן מעט גדול יותר בגוון בהיר, ואדן בולט מתחת
  float frm = bmask(vec2(fu, fv), vec2(0.5 - ww * 0.5 - 0.035, 0.25), vec2(0.5 + ww * 0.5 + 0.035, 0.84), aa) - m;
  float sill = bmask(vec2(fu, fv), vec2(0.5 - ww * 0.5 - 0.06, 0.22), vec2(0.5 + ww * 0.5 + 0.06, 0.26), aa);
  base = mix(base, min(base * 1.18 + 0.04, vec3(1.0)), clamp(frm, 0.0, 1.0) * (1.0 - far));
  // צל פנימי בראש החלון (עומק)
  float reveal = m * smoothstep(0.80, 0.70, fv) * 0.0 + m * (1.0 - smoothstep(0.66, 0.80, fv));
  glassTint *= 1.0;
  float variant = floor(ex);
  // אבן מסותתת (העיר העתיקה): נדבכים ומישקים
  if (variant == 1.0 && flH > 3.05) {
    vec2 st2 = vec2(f.x * 2.6 / 0.85, f.y / 0.4); st2.x += floor(st2.y) * 0.5;
    vec2 fs = fract(st2); vec2 aa2 = fwidth(st2) + 1e-4;
    float joint = 1.0 - bmask(fs, vec2(0.035), vec2(0.965), aa2);
    float blockV = h21(floor(st2) + vec2(seed, 3.0));
    float fade = 1.0 - smoothstep(0.25, 0.6, max(aa2.x, aa2.y));
    base *= mix(1.0, (0.92 + 0.13 * blockV) * (1.0 - 0.2 * joint), fade);
  }
  // תריסים צבעוניים בעיר העתיקה ובאי (ex >= 1)
  if (variant == 1.0 && rnd2 < 0.55) {
    float sh = bmask(vec2(fu, fv), vec2(0.5 - ww * 0.5 - 0.17, 0.28), vec2(0.5 - ww * 0.5 - 0.01, 0.80), aa)
             + bmask(vec2(fu, fv), vec2(0.5 + ww * 0.5 + 0.01, 0.28), vec2(0.5 + ww * 0.5 + 0.17, 0.80), aa);
    vec3 shc = rnd2 < 0.2 ? vec3(0.10, 0.27, 0.36) : rnd2 < 0.38 ? vec3(0.17, 0.30, 0.20) : vec3(0.45, 0.30, 0.18);
    base = mix(base, shc, sh * (1.0 - far));
    if (rnd2 < 0.25) m *= 0.25;   // תריס סגור
  }
  // תריס גלילה חצי סגור (מגורים)
  float roll = (variant == 2.0 && rnd2 > 0.45) ? step(fv, 0.80) * step(0.80 - (rnd2 - 0.45) * 0.9, fv) : 0.0;
  base = mix(base, base * 1.12 + 0.03, sill * (1.0 - far));
  avgCov = ww * 0.52 * 0.8;
  glass = mix(m * (1.0 - roll), avgCov, far);
  base = mix(base, vec3(0.62, 0.62, 0.60), roll * m * (1.0 - far));
  lit = mix(step(rnd, uLit * 0.75) * m * (1.0 - roll * 0.9), uLit * 0.75 * avgCov, far);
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
  // וילה: חלונות ענק מהרצפה לתקרה
  float m = bmask(vec2(fu, fv), vec2(0.10, 0.06), vec2(0.90, 0.86), aa);
  avgCov = 0.6;
  glass = mix(m * step(0.25, rnd2), avgCov * 0.75, far);
  lit = mix(step(rnd, uLit) * glass, uLit * avgCov * 0.75, far);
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
// זכוכית: גוון כהה ביום עם השתקפות (מתווספת אחרי התאורה), אור פנים בלילה
vec3 gInterior = glassTint * (0.9 + 0.4 * rnd2);
base = mix(base, gInterior, glass);
rough = mix(rough, 0.08, glass);
metal = mix(metal, 0.0, glass);
float nightLit = lit * uNight * (1.0 - 0.35 * far);
// פנים החדר: תקרה בהירה, חלק תחתון כהה יותר, וילון חלקי לחלק מהחלונות
float interior = mix(0.55, 1.0, smoothstep(0.3, 0.85, fv));
float curtain = step(0.7, rnd2) * (1.0 - smoothstep(0.0, 0.04, abs(fu - 0.5) - 0.18));
emis += litCol * nightLit * (0.45 + 0.55 * rnd2) * interior * (1.0 - 0.5 * curtain * (1.0 - far));
// ביום — מעט אור פנים כדי שהזכוכית לא תהיה שחורה לגמרי
emis += glassTint * glass * 0.08 * (1.0 - uNight);
diffuseColor.rgb = base;
float cGlass = glass; float cJit = jit;
`;

function patchFacade(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = COMMON + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FACADE_FRAG)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;')
      .replace('#include <opaque_fragment>', /* glsl */`
        {
          vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec3 Vw = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
          vec3 R = reflect(Vw, Nw);
          R.xz += vec2(cJit, -cJit * 0.6);
          float fr = 0.06 + 0.94 * pow(1.0 - max(dot(-Vw, Nw), 0.0), 4.0);
          vec3 refl = skyRefl(R) * (1.0 - uNight * 0.85);
          outgoingLight += refl * fr * cGlass * uFakeEnv * (1.0 - nightLit * 0.6);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'tc3d-facade-1';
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

// הסימונים (קווים, מעברי חצייה): אותו אור — אחרת קו לבן נשאר כהה בתוך שלולית אור
function patchMarks(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cwp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      cwp = instanceMatrix * cwp;
      #endif
      vWPos = (modelMatrix * cwp).xyz; }`);
    sh.fragmentShader = 'uniform float uNight; uniform float uWet; varying vec3 vWPos;\n' + LAMPS_GLSL + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GROUND_LAMP);
  };
  mat.customProgramCacheKey = () => 'tc3d-marks-lamp';
  return mat;
}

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
  // הכבישים "מנצחים" את השטח (polygonOffset שלילי); הריצוף שמתחת — באמצע; הסימונים — מעל הכול
  const ground = patchGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'ground-1');
  ground.name = 'city-ground';
  const base = patchGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 }), 'ground-base');
  base.name = 'city-base';
  const marks = patchMarks(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  marks.name = 'city-marks';
  // חפצים מאוחדים (מוטות, פנסים, רמזורים) — חומר הבניינים עם צבע למופע
  return { facade, ground, marks, base };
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

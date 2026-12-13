// הטרמינל מבפנים — חומר אחד לכל המבנה (תוכנית שיידר אחת), באותה שיטה כמו הבית (src/systems/home/material.js):
// צבע לקודקוד + "סוג חומר" (aKind) שמצייר בשיידר את הדוגמה, ואור אפוי (aBake — כתמי האור של המנורות על הרצפה ועל הקירות).
// בלי שום תמונה. הרצפה מבריקה: חספוס נמוך + מפת סביבה שצולמה פעם אחת מתוך האולם (index.js — CubeCamera).
import * as THREE from 'three';
import { patchOccluder, OCC_KEY } from '../../../../shared/interior_cam.js';

// סוגי החומר (aKind)
export const TK = {
  plain: 0, terrazzo: 1, plaster: 2, wood: 3, tile: 4, carpet: 5, metal: 6, fabric: 7, chrome: 8,
  lamp: 9, screen: 10, asphalt: 11, apron: 12, marble: 13, leaf: 14, skylight: 15, grass: 16, facade: 17, glow: 18, paint: 19,
};

export function createTerminalUniforms() {
  return {
    uNight: { value: 0 },   // 0 ביום … 1 בלילה
    uTime: { value: 0 },
    uSky: { value: new THREE.Color(0.55, 0.72, 0.9) }, // צבע השמיים (לחלונות הגג)
  };
}

const VERT_HEAD = /* glsl */`
attribute float aKind;
attribute float aBake;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
`;
const VERT_BODY = /* glsl */`
vKind = aKind; vBake = aBake; vLoc = position; vLocN = normal;
`;
const FRAG_HEAD = /* glsl */`
uniform float uNight;
uniform float uTime;
uniform vec3 uSky;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 7.1) + 0.125 * vn(p * 4.01 + 3.7); }
vec2 surfUV(vec3 p, vec3 n) {
  if (abs(n.y) > 0.6) return p.xz;
  vec2 t = normalize(vec2(-n.z, n.x) + 1e-5);
  return vec2(dot(p.xz, t), p.y);
}
float grout(vec2 uv, vec2 s, float w) {
  vec2 f = fract(uv / s) * s;
  vec2 d = min(f, s - f);
  return 1.0 - smoothstep(0.0, w, min(d.x, d.y));
}
`;
const FRAG_BODY = /* glsl */`
float hk = floor(vKind + 0.5);
vec3 base = diffuseColor.rgb;
float rough = 0.8;
float metal = 0.0;
vec3 emis = vec3(0.0);
vec2 uv = surfUV(vLoc, vLocN);
float far = smoothstep(30.0, 110.0, length(vViewPosition));
if (hk == 1.0) {
  // טרצו מבריק: לוחות 1.2 מ', גרגרי אבן קטנים, פס כהה כל 7.2 מ'
  vec2 c = floor(uv / 1.2);
  base *= 0.95 + 0.06 * hh(c);
  float chip = step(0.82, vn(uv * 38.0)) * (1.0 - far);
  base = mix(base, base * 0.62, chip * 0.55);
  base = mix(base, base * 1.12, step(0.86, vn(uv * 31.0 + 4.0)) * 0.4 * (1.0 - far));
  float g = grout(uv, vec2(1.2), 0.006);
  base = mix(base, base * 0.8, g * (1.0 - far));
  vec2 band = abs(fract(uv / 7.2 + 0.5) - 0.5) * 7.2;
  base = mix(base, base * vec3(0.55, 0.6, 0.66), (1.0 - smoothstep(0.1, 0.14, min(band.x, band.y))) * 0.8);
  rough = 0.12;
} else if (hk == 2.0) {
  base *= 0.96 + 0.05 * fb(uv * 2.0);
  rough = 0.9;
} else if (hk == 3.0) {
  float r = floor(uv.y / 0.16);
  float plank = floor((uv.x + hh(vec2(r, 1.0)) * 1.2) / 1.2);
  base *= 0.88 + 0.2 * hh(vec2(plank, r));
  base *= 0.92 + 0.14 * vn(vec2(uv.x * 3.0, uv.y * 80.0)) * (1.0 - far);
  rough = 0.5;
} else if (hk == 4.0) {
  float g = grout(uv, vec2(0.3), 0.004);
  base *= 0.96 + 0.06 * hh(floor(uv / 0.3));
  base = mix(base, base * 0.8, g * (1.0 - far));
  rough = 0.3;
} else if (hk == 5.0) {
  // שטיח באזור השערים: דוגמת משבצות עדינה
  base *= 0.9 + 0.12 * vn(uv * 140.0) * (1.0 - far) + 0.05 * fb(uv * 0.7);
  vec2 q = fract(uv / 1.6);
  base *= 1.0 - 0.06 * step(0.5, q.x) * step(0.5, q.y);
  rough = 1.0;
} else if (hk == 6.0) {
  rough = 0.35; metal = 0.6;
} else if (hk == 7.0) {
  base *= 0.92 + 0.1 * vn(uv * 160.0) * (1.0 - far);
  rough = 0.95;
} else if (hk == 8.0) {
  rough = 0.18; metal = 0.9;
} else if (hk == 9.0) {
  // גוף תאורה — דולק תמיד בפנים, חזק יותר בלילה
  emis += diffuseColor.rgb * (1.6 + 1.4 * uNight);
  rough = 0.5;
} else if (hk == 10.0) {
  // מסך כהה (גב של שלט, מסך כבוי)
  rough = 0.55;
} else if (hk == 11.0) {
  base *= 0.85 + 0.2 * fb(uv * 0.6) + 0.08 * (vn(uv * 20.0) - 0.5) * (1.0 - far);
  rough = 0.9;
} else if (hk == 12.0) {
  // בטון הרחבה: לוחות 5 מ'
  float g = grout(uv, vec2(5.0), 0.05);
  base *= 0.9 + 0.1 * hh(floor(uv / 5.0)) + 0.08 * fb(uv * 0.3);
  base = mix(base, base * 0.75, g * (1.0 - far * 0.5));
  rough = 0.85;
} else if (hk == 13.0) {
  float v = fb(uv * 1.8 + vec2(fb(uv * 1.1) * 2.0));
  base *= 0.95 + 0.08 * v;
  base = mix(base, base * 0.8, smoothstep(0.02, 0.0, abs(v - 0.5)) * 0.5 * (1.0 - far));
  rough = 0.18;
} else if (hk == 14.0) {
  base *= 0.75 + 0.45 * vn(uv * 7.0 + vLoc.xz * 1.3);
  rough = 0.85;
} else if (hk == 15.0) {
  // חלון גג: אור שמיים ביום, כהה בלילה
  emis += uSky * (1.2 - 0.95 * uNight);
  base *= 0.2;
  rough = 0.3;
} else if (hk == 16.0) {
  base *= 0.75 + 0.35 * fb(uv * 0.25) + 0.12 * vn(uv * 3.0);
  rough = 1.0;
} else if (hk == 17.0) {
  // חזית בניין רחוק: חלונות שנדלקים בלילה
  vec2 w = fract(uv / vec2(3.2, 3.4));
  float win = step(0.25, w.x) * step(w.x, 0.85) * step(0.3, w.y) * step(w.y, 0.8);
  float on = step(0.45, hh(floor(uv / vec2(3.2, 3.4)))) * uNight;
  base = mix(base, base * 0.5, win * (1.0 - uNight));
  emis += vec3(1.0, 0.8, 0.5) * win * on * 1.2;
  rough = 0.7;
} else if (hk == 18.0) {
  // זוהר (שלטי יציאה, נורות קטנות, מנורות בחוץ): תמיד
  emis += diffuseColor.rgb * (1.2 + 1.0 * uNight);
} else if (hk == 19.0) {
  // צבע סימון על הקרקע (מחזיר אור בלילה)
  rough = 0.6;
  emis += diffuseColor.rgb * 0.08 * uNight;
}
// בחוץ (מעבר לקירות הזכוכית) — חשוך בלילה; בפנים — האור האפוי של המנורות (חם, מתחזק בלילה)
bool outside = OUTSIDE_TEST;
if (outside && hk != 18.0) base *= 1.0 - 0.82 * uNight;
if (hk != 9.0 && hk != 15.0 && hk != 18.0) emis += base * vBake * (outside ? 1.6 * uNight : 0.3 + 0.42 * uNight) * vec3(1.0, 0.88, 0.72);
diffuseColor.rgb = base;
`;

// inside (משותף לקניון): מה נחשב "בחוץ" (חשוך בלילה, אור עמודי התאורה) — ביטוי GLSL על vLoc; ברירת המחדל — הטרמינל
const TERMINAL_OUTSIDE = 'vLoc.z > 52.3 || vLoc.z < -0.5';
export function createTerminalMaterial(uniforms, { transparent = false, opacity = 1, outside = TERMINAL_OUTSIDE, key = '' } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0, transparent, opacity, depthWrite: !transparent,
  });
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_BODY.replace('OUTSIDE_TEST', '(' + outside + ')'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;');
    patchOccluder(sh); // r3-interior-cam: מה שבין מצלמת הפנים לשחקן — שקוף
  };
  mat.customProgramCacheKey = () => 'tc3d-terminal-1' + OCC_KEY + (transparent ? 't' : '') + key;
  return mat;
}

// זכוכית החלונות הגדולים: כמעט שקופה, עם ברק עדין
export function createGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0xbfd6e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  m.fog = false;
  return m;
}

// לילה לפי השעה (כמו הבית): 0 ביום, 1 בלילה
export function nightFactor(tod) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return Math.max(1 - s(5.2, 6.8, tod), s(18.3, 19.8, tod));
}

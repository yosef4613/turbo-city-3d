// הבית של יוסף — חומר אחד לכל הבית (תוכנית שיידר אחת): צבע לקודקוד + "סוג חומר" (aKind) שמצייר בשיידר
// את הדוגמה — אבן ירושלמית בנדבכים, טיח, פרקט אלון, אריחים, ריצוף, דשא, בד, מתכת, זכוכית, חצץ גג, שיש.
// בלי שום תמונה: הכול רעש ופונקציות בשיידר (במקום 24 התמונות של המודל המקורי).
// aBake — אור פנים אפוי (מנורות התקרה בכל חדר) / זוהר חלון בלילה. uNight — 0 ביום, 1 בלילה.
import * as THREE from 'three';
import { patchOccluder, OCC_KEY } from '../../shared/interior_cam.js';
import { SEASON_U, SEASON_DECL, SNOW_GLSL } from '../../shared/season.js';

export const HOME_UNIFORMS = {
  uNight: { value: 0 },      // 0..1
  uInterior: { value: 0 },   // עוצמת האור האפוי בפנים (0 כשהפנים לא פעיל)
  uWindowGlow: { value: 0 }, // זוהר החלונות מבחוץ בלילה
  uTime: { value: 0 },       // r3-home8: אדוות המים בבריכה (בית השחקן)
};

const VERT_HEAD = /* glsl */`
attribute float aKind;
attribute float aBake;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
varying vec3 vHomeW;
`;
const VERT_BODY = /* glsl */`
vKind = aKind; vBake = aBake; vLoc = position; vLocN = normal; vHomeW = (modelMatrix * vec4(position, 1.0)).xyz;
`;

const FRAG_HEAD = /* glsl */`
uniform float uNight;
uniform float uInterior;
uniform float uWindowGlow;
uniform float uTime;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
varying vec3 vHomeW;
${SEASON_DECL}
${SNOW_GLSL}
float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 7.1) + 0.125 * vn(p * 4.01 + 3.7); }
// קואורדינטות על המשטח: קיר → (לאורך הקיר, גובה); משטח אופקי → (x, z)
vec2 surfUV(vec3 p, vec3 n) {
  if (abs(n.y) > 0.6) return p.xz;
  vec2 t = normalize(vec2(-n.z, n.x) + 1e-5);
  return vec2(dot(p.xz, t), p.y);
}
// קו מילוי (רוחב w) בין לבנים בגודל s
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
float far = smoothstep(25.0, 80.0, length(vViewPosition)); // רחוק — פחות דוגמה (בלי הבהוב)
if (hk == 1.0) {
  // אבן ירושלמית מסותתת: נדבכים 32 ס"מ, אבנים באורכים שונים, מישק בהיר, גוון לכל אבן, טקסטורת תלטיש
  float row = floor(uv.y / 0.32);
  float len = 0.55 + 0.35 * hh(vec2(row, 3.1));
  float shift = hh(vec2(row, 9.7)) * len;
  float col = floor((uv.x + shift) / len);
  vec2 cell = vec2(col, row);
  float tone = hh(cell);
  base *= 0.94 + 0.1 * tone;
  base = mix(base, base * vec3(1.04, 0.98, 0.9), step(0.75, hh(cell + 4.0)) * 0.6);
  float chisel = fb(uv * vec2(9.0, 14.0) + cell * 3.1);
  base *= 0.96 + 0.07 * chisel * (1.0 - far);
  vec2 f = vec2(fract((uv.x + shift) / len) * len, fract(uv.y / 0.32) * 0.32);
  vec2 dd = min(f, vec2(len, 0.32) - f);
  float m = 1.0 - smoothstep(0.004, 0.014, min(dd.x, dd.y));
  base = mix(base, diffuseColor.rgb * vec3(0.9, 0.89, 0.86), m * (1.0 - far * 0.7));
  // שוליים מעט כהים בכל אבן (עומק)
  base *= 1.0 - 0.04 * (1.0 - smoothstep(0.0, 0.05, min(dd.x, dd.y))) * (1.0 - far);
  base *= 1.1;
  rough = 0.82;
} else if (hk == 2.0) {
  // טיח
  base *= 0.96 + 0.06 * fb(uv * 3.0) + 0.02 * (vn(uv * 40.0) - 0.5) * (1.0 - far);
  rough = 0.94;
} else if (hk == 3.0) {
  // פרקט אלון: לוחות 18 ס"מ באורכים מתחלפים, סיבים
  float r = floor(uv.y / 0.18);
  float plank = floor((uv.x + hh(vec2(r, 1.0)) * 1.4) / 1.4);
  vec2 c = vec2(plank, r);
  base *= 0.86 + 0.22 * hh(c);
  float grain = vn(vec2(uv.x * 3.0, uv.y * 90.0) + c * 7.0);
  base *= 0.9 + 0.16 * grain * (1.0 - far);
  float gx = fract((uv.x + hh(vec2(r, 1.0)) * 1.4) / 1.4) * 1.4, gy = fract(uv.y / 0.18) * 0.18;
  float seam = 1.0 - smoothstep(0.0, 0.004, min(min(gx, 1.4 - gx), min(gy, 0.18 - gy)));
  base *= 1.0 - 0.35 * seam * (1.0 - far);
  rough = 0.55;
} else if (hk == 4.0) {
  // אריחים 60×60, רובה דקה
  float g = grout(uv, vec2(0.6), 0.004);
  base *= 0.95 + 0.07 * hh(floor(uv / 0.6)) + 0.04 * fb(uv * 2.0);
  base = mix(base, base * 0.78, g * (1.0 - far));
  rough = 0.35;
} else if (hk == 5.0) {
  // ריצוף חוץ: אבנים 40×40 בשורות מוזזות
  vec2 q = uv; q.x += step(1.0, mod(floor(q.y / 0.4), 2.0)) * 0.2;
  float g = grout(q, vec2(0.4), 0.008);
  base *= 0.9 + 0.14 * hh(floor(q / 0.4)) + 0.06 * fb(uv * 5.0);
  base = mix(base, base * 0.7, g * (1.0 - far));
  rough = 0.86;
} else if (hk == 6.0) {
  // דשא
  base *= 0.8 + 0.35 * fb(uv * 1.7) + 0.15 * (vn(uv * 25.0) - 0.5) * (1.0 - far);
  rough = 0.98;
} else if (hk == 7.0) {
  base *= 0.94 + 0.08 * vn(uv * 220.0) * (1.0 - far) + 0.04 * fb(uv * 4.0);
  rough = 1.0;
} else if (hk == 8.0) {
  rough = 0.38; metal = 0.55;
} else if (hk == 9.0) {
  // זכוכית (אטומה מבחוץ): גוון כהה עם השתקפות; בלילה אור פנים חם
  rough = 0.06; metal = 0.1;
  float lit = vBake * uWindowGlow;
  float shade = 0.75 + 0.25 * smoothstep(0.2, 2.2, vLoc.y - floor(vLoc.y / 2.9) * 2.9);
  emis += vec3(1.0, 0.72, 0.42) * lit * shade * 1.6;
  base = mix(base, vec3(0.95, 0.8, 0.6), clamp(lit, 0.0, 1.0) * 0.5);
} else if (hk == 10.0) {
  base *= 0.85 + 0.2 * fb(uv * 6.0) + 0.1 * (vn(uv * 60.0) - 0.5) * (1.0 - far);
  rough = 0.97;
} else if (hk == 11.0) {
  base *= 0.75 + 0.4 * fb(uv * 8.0);
  rough = 1.0;
} else if (hk == 12.0) {
  // גוף תאורה — דולק בלילה ובפנים
  float on = max(uNight, uInterior * 0.6);
  emis += vec3(1.0, 0.82, 0.58) * on * 2.2;
  rough = 0.6;
} else if (hk == 13.0) {
  rough = 0.36;
} else if (hk == 14.0) {
  // שיש בהיר עם עורקים
  float v = fb(uv * 2.5 + vec2(fb(uv * 1.3) * 2.0));
  base *= 0.95 + 0.08 * v;
  base = mix(base, base * 0.82, smoothstep(0.02, 0.0, abs(v - 0.5)) * 0.5 * (1.0 - far));
  rough = 0.22;
} else if (hk == 15.0) {
  base *= 0.8 + 0.4 * vn(uv * 9.0 + vLoc.xz);
  rough = 0.9;
} else if (hk == 17.0) {
  // r3-home8 (בית השחקן): רעפי חרס — שורות לאורך השיפוע, כל רעף מעוגל, גוון לכל רעף
  vec2 sd = normalize(vLocN.xz + vec2(1e-4));
  float ra = dot(vLoc.xz, sd) / max(0.3, length(vLocN.xz)) ;
  float al = dot(vLoc.xz, vec2(-sd.y, sd.x));
  float row = floor(ra / 0.3);
  float a2 = al + step(1.0, mod(row, 2.0)) * 0.11;
  float cell = floor(a2 / 0.22);
  float u = fract(a2 / 0.22);
  float v = fract(ra / 0.3);
  base *= 0.88 + 0.16 * hh(vec2(cell, row));
  base *= mix(1.0, 0.72 + 0.4 * sin(u * 3.14159), 1.0 - far * 0.8);
  base *= mix(1.0, 0.8 + 0.2 * smoothstep(0.0, 0.25, v), 1.0 - far * 0.8);
  rough = 0.7;
} else if (hk == 18.0) {
  // r3-home8: מים (בריכה, מזרקה) — אדוות שזזות, מבריק; בלילה תאורת בריכה
  vec2 q = vLoc.xz;
  float w1 = sin(q.x * 3.1 + uTime * 1.3 + sin(q.y * 2.3 + uTime * 0.7) * 1.2);
  float w2 = sin(q.y * 3.7 - uTime * 1.1 + sin(q.x * 1.9 - uTime * 0.5) * 1.4);
  float c = 0.5 + 0.25 * (w1 + w2);
  base = mix(base * 0.8, base * 1.35 + vec3(0.06), smoothstep(0.55, 0.95, c));
  rough = 0.06; metal = 0.15;
  emis += vec3(0.08, 0.45, 0.6) * uNight * (0.6 + 0.4 * c);
} else if (hk == 16.0) {
  base *= 0.85 + 0.2 * fb(uv * 0.8) + 0.08 * (vn(uv * 30.0) - 0.5) * (1.0 - far);
  rough = 0.9;
}
// שלג (r8-seasons): הדשא, הערוגות, הריצוף והגגות של החצר, כמו הקרקע שמסביב. רק מה שפונה למעלה, ורק חומרים של חוץ
if (tcSnow.z > 0.004 && (hk == 6.0 || hk == 11.0 || hk == 5.0 || hk == 10.0 || hk == 17.0 || (hk == 15.0 && vBake < 0.01) || (hk < 2.5 && vLocN.y > 0.9 && vBake < 0.01))) { // hk < 2.5 — גג שטוח ומעקות של אבן וטיח
  float sk = tcSnowK(vHomeW) * smoothstep(0.35, 0.75, vLocN.y) * (hk == 5.0 ? 0.78 : hk == 15.0 ? 0.9 : 1.0);
  float sn = smoothstep(0.26, 0.52, sk + (fb(vHomeW.xz * 0.9) - 0.44) * 0.5);
  base = mix(base, TC_SNOW * (0.92 + 0.16 * vn(vHomeW.xz * 3.0)), sn * 0.96);
  rough = mix(rough, 0.9, sn);
}
// אור פנים אפוי (מנורות החדרים) — חם, נוסף לתאורת הסצנה
if (hk != 9.0 && hk != 12.0) emis += base * vBake * uInterior * vec3(1.0, 0.86, 0.68);
diffuseColor.rgb = base;
`;

export function createHomeMaterial({ transparent = false, opacity = 1 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0,
    transparent, opacity, depthWrite: !transparent,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, HOME_UNIFORMS, { tcSea: SEASON_U.tcSea, tcSnow: SEASON_U.tcSnow, tcHold: SEASON_U.tcHold });
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_BODY)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;');
    patchOccluder(sh); // r3-interior-cam: מה שבין מצלמת הפנים לשחקן — שקוף
  };
  mat.customProgramCacheKey = () => 'tc3d-home-2' + OCC_KEY + (transparent ? 't' : '');
  return mat;
}

// זכוכית שקופה לפנים (רואים החוצה): חומר פשוט, שקוף
export function createGlassMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xc6ddd2, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
  });
}

// לילה לפי השעה: 0 ביום, 1 בלילה (מעבר בשקיעה ובזריחה)
export function nightFactor(tod) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return Math.max(1 - s(5.2, 6.8, tod), s(18.3, 19.8, tod));
}

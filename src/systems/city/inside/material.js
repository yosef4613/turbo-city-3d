// פנים (הקניון והעסקים) — חומר אחד לכל המבנה: תוכנית שיידר אחת, תאורה אפויה, בלי אורות חיים ובלי מפת סביבה מצולמת.
// למה: על כרטיס משולב (UHD 620, איכות low) אור חי ו-PBR יקרים, וגם נראו שטוחים. כאן כל האור בא ממפת החדר (roommap.js — מבט־על):
//   · צבע האור של המנורות (כתמי אור חמים), צל מגע רך סביב כל רהיט, אור יום מתחת לחלונות הגג וכתמי שמש על הרצפה
//   · הרצפה המבריקה משקפת את גופי התאורה האמיתיים: קרן המבט מוחזרת עד גובה התקרה ודוגמת שם את מפת המנורות — דגימה אחת
// ובנוסף AO לקודקוד (color.a) מהבונה (geom.js), וסחורה/שלטים משני אטלסים (goods.js, labels.js).
import * as THREE from 'three';
import { patchOccluder } from '../../../shared/interior_cam.js';

// סוגי החומר (aK.x)
export const S = {
  plain: 0,      // צבע חלק (קרטון, פלסטיק מט)
  gloss: 1,      // פלסטיק/לכה מבריקים
  wood: 2,       // עץ רהיטים (סיבים לאורך)
  metal: 3, chrome: 4, fabric: 5, plaster: 6, marble: 7, leaf: 8,
  stone: 9,      // רצפת אבן מבריקה, אריחים גדולים (p — גודל האריח בדצימטרים)
  parquet: 10,   // פרקט
  tile: 11,      // אריחי רצפה/קיר קטנים (p — גודל בס"מ)
  carpet: 12, concrete: 13, checker: 14, // checker — שחמט (p — גודל בדצימטרים; הצבע השני כהה)
  lamp: 15,      // גוף תאורה (זוהר, תמיד)
  glow: 16,      // זוהר עדין (פסי לד, מסכים, צבע מותג מואר)
  card: 17,      // סחורה מאטלס הסחורה (עם שקיפות חדה)
  cardGlow: 18,  // כנ"ל, מואר מבפנים (מקרר, מסך)
  sign: 19,      // שלט מאטלס השלטים (e — עוצמת הזוהר 0..255)
  sky: 20,       // חלון גג / שמיים
  facade: 21, asphalt: 22, brick: 23,
  stepUp: 24, stepDown: 25, // מדרגות נעות: זזות בשיידר (p — שיפוע: 0 = לאורך ‎+z)
  slats: 26,     // לוחות עץ אנכיים (קיר/תקרה)
  out: 27,       // רחוב שנראה מהחלון (צבע לקודקוד, מחשיך בלילה; e — זוהר בלילה)
  water: 28,
};
export const STEP = { rise: 0.2, run: 0.346, speed: 0.5 }; // שיפוע 30°

export function createInsideUniforms() {
  return {
    uNight: { value: 0 }, uTime: { value: 0 },
    uSkyC: { value: new THREE.Color(0.55, 0.72, 0.9) },
    uMap: { value: null }, uMapT: { value: new THREE.Vector4(0, 0, 1, 1) }, uMapS: { value: new THREE.Vector4(1, 1, 1, 100) }, // (x0, z0, 1/w, 1/d) · (texel/2 ב-u, texel/2 ב-v, מפלסים, גובה המפלס השני)
    uGoods: { value: null }, uSigns: { value: null },
    uGain: { value: 1 },
  };
}

const VERT = /* glsl */`
attribute vec4 aK;
attribute vec4 color;
uniform float uTime;
varying vec3 vLoc;
varying vec3 vN;
varying vec4 vC;
varying vec2 vUv;
varying vec3 vV;
flat varying vec3 vK;
#include <clipping_planes_pars_vertex>
void main() {
  vec3 p = position;
  // מדרגות נעות: כל המדרגות זזות יחד לאורך השיפוע וחוזרות כל מדרגה — נראה כתנועה רציפה
  if (aK.x > 23.5 && aK.x < 25.5) {
    float t = fract(uTime * ${(STEP.speed / Math.hypot(STEP.rise, STEP.run)).toFixed(4)});
    if (aK.x > 24.5) t = 1.0 - t;
    float ramp = clamp(vec2(color.a).x, 0.0, 1.0); // color.a — 1 באמצע המסלול, 0 במשטח הישר
    p.z += t * ${STEP.run.toFixed(4)};
    p.y += t * ${STEP.rise.toFixed(4)} * step(0.5, ramp);
  }
  vLoc = position; vN = normal; vUv = uv; vK = aK.xyz;
  vC = vec4(pow(color.rgb, vec3(2.2)), aK.x > 23.5 && aK.x < 25.5 ? 0.9 : color.a);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vV = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) - p; // הקבוצה מוזזת ומסובבת בלבד
  gl_Position = projectionMatrix * mvPosition;
}
`;
const FRAG = /* glsl */`
#include <common>
#include <clipping_planes_pars_fragment>
uniform float uNight, uTime, uGain;
uniform vec3 uSkyC;
uniform sampler2D uMap, uGoods, uSigns;
uniform vec4 uMapT, uMapS;
varying vec3 vLoc;
varying vec3 vN;
varying vec4 vC;
varying vec2 vUv;
varying vec3 vV;
flat varying vec3 vK;
float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
// דגימה במפת החדר: side 0 — אור ו-AO, side 1 — מנורות/יום/שמש; lv — מפלס
vec4 room(vec2 xz, float side, float lv) {
  vec2 q = clamp((xz - uMapT.xy) * uMapT.zw, vec2(uMapS.x * 2.0, uMapS.y * 2.0), 1.0 - vec2(uMapS.x * 2.0, uMapS.y * 2.0));
  return textureLod(uMap, vec2((q.x + side) * 0.5, (q.y + lv) / uMapS.z), 0.0);
}
float line(vec2 uv, vec2 s, float w) { vec2 f = fract(uv / s) * s; vec2 d = min(f, s - f); return 1.0 - smoothstep(w * 0.5, w, min(d.x, d.y)); }
void main() {
  #include <clipping_planes_fragment>
  int k = int(vK.x + 0.5);
  vec2 gx = dFdx(vUv), gy = dFdy(vUv);
  vec3 n = normalize(vN);
  vec3 base = vC.rgb, emis = vec3(0.0);
  float ao = vC.a, gloss = 0.0, spec = 0.0; // gloss — כמה הרצפה משקפת; spec — ברק של רהיט
  float dist = length(vV);
  vec3 vd = vV / dist;
  float near = 1.0 - smoothstep(9.0, 30.0, dist);
  bool flr = n.y > 0.6;
  vec2 uv = flr || n.y < -0.6 ? vLoc.xz : vec2(dot(vLoc.xz, vec2(-n.z, n.x)), vLoc.y);
  float lv = uMapS.z > 1.5 && vLoc.y > uMapS.w ? 1.0 : 0.0;
  if (k == 17) {
    vec4 t = textureGrad(uGoods, vUv, gx, gy);
    if (t.a < 0.5) discard;
    base *= t.rgb / max(t.a, 0.5);
    spec = 0.12;
  } else if (k == 18) {
    vec4 t = textureGrad(uGoods, vUv, gx, gy);
    if (t.a < 0.5) discard;
    base *= t.rgb / max(t.a, 0.5);
    emis = base * (0.25 + vK.z / 255.0 * 0.9);
  } else if (k == 19) {
    vec4 t = textureGrad(uSigns, vUv, gx, gy);
    if (t.a < 0.4) discard;
    base *= t.rgb;
    emis = base * vK.z / 255.0 * (0.95 + 0.35 * uNight);
    base *= 0.6;
  } else if (k == 9) {
    float s = max(vK.y, 1.0) * 0.1;
    vec2 c = floor(uv / s);
    base *= 0.93 + 0.1 * hh(c);
    vec2 q = uv * 0.9 + hh(c) * 7.0;
    float v = vn(q * 1.7 + vn(q * 3.1) * 1.6);
    base *= 0.95 + 0.09 * v;
    base = mix(base, base * vec3(0.80, 0.74, 0.68), smoothstep(0.05, 0.0, abs(v - 0.5)) * 0.35 * near);
    base = mix(base, base * 0.68, line(uv, vec2(s), 0.014) * near);
    gloss = 0.85;
  } else if (k == 10) {
    float r = floor(uv.x / 0.17);
    float pl = floor(uv.y / 1.3 + hh(vec2(r, 1.0)));
    float h = hh(vec2(pl, r));
    base *= 0.78 + 0.36 * h;
    base *= 0.93 + 0.13 * vn(vec2(uv.x * 46.0, uv.y * 2.5 + h * 9.0)) * near;
    float gx1 = abs(fract(uv.x / 0.17) - 0.5) * 2.0;
    base = mix(base, base * 0.55, smoothstep(0.93, 1.0, gx1) * near);
    gloss = 0.5;
  } else if (k == 11) {
    float s = vK.y < 1.0 ? 0.15 : vK.y * 0.01;
    vec2 c = floor(uv / s);
    base *= 0.93 + 0.11 * hh(c);
    base = mix(base, base * 0.7, line(uv, vec2(s), 0.012) * near);
    gloss = flr ? 0.6 : 0.0; spec = flr ? 0.0 : 0.25;
  } else if (k == 14) {
    float s = max(vK.y, 1.0) * 0.1;
    vec2 c = floor(uv / s);
    float odd = mod(c.x + c.y, 2.0);
    base = mix(base, base * vec3(0.12, 0.13, 0.15), odd);
    base *= 0.95 + 0.07 * hh(c);
    gloss = 0.7;
  } else if (k == 13) {
    float v = vn(uv * 0.7) * 0.6 + vn(uv * 2.3) * 0.3;
    base *= 0.82 + 0.3 * v;
    base = mix(base, base * 0.62, line(uv, vec2(3.0), 0.02) * near);
    gloss = 0.28;
  } else if (k == 12) {
    base *= 0.86 + 0.2 * vn(uv * 60.0) * near;
    vec2 q = fract(uv / 0.8); base *= 1.0 - 0.07 * step(0.5, q.x) - 0.05 * step(0.5, q.y);
  } else if (k == 2) {
    vec2 q = abs(n.y) > 0.6 ? uv : uv.yx; // על דופן — סיבים לרוחב; על משטח — לאורך x
    float v = vn(vec2(q.x * 2.0, q.y * 38.0)) * near;
    base *= 0.88 + 0.2 * v + 0.08 * vn(vec2(q.x * 0.8, q.y * 5.0));
    spec = 0.16;
  } else if (k == 26) {
    float u = abs(n.y) > 0.6 ? uv.x : uv.x;
    float f = abs(fract(u / 0.14) - 0.5) * 2.0;
    base *= mix(1.0, 0.28, smoothstep(0.62, 0.78, f) * (1.0 - smoothstep(16.0, 40.0, dist)));
    base *= 0.9 + 0.18 * hh(vec2(floor(u / 0.14), 3.0));
  } else if (k == 6) {
    base *= 0.975 + 0.04 * vn(uv * 1.3);
  } else if (k == 7) {
    float v = vn(uv * 1.9 + vn(uv * 3.3) * 1.8);
    base *= 0.93 + 0.1 * v;
    base = mix(base, base * 0.68, smoothstep(0.045, 0.0, abs(v - 0.5)) * 0.5 * near);
    spec = 0.45;
  } else if (k == 23) {
    float r = floor(uv.y / 0.09);
    vec2 q = vec2(uv.x + mod(r, 2.0) * 0.13, uv.y);
    base *= 0.76 + 0.4 * hh(vec2(floor(q.x / 0.26), r));
    base = mix(base, vec3(0.62, 0.57, 0.5), line(q, vec2(0.26, 0.09), 0.012) * 0.7 * near);
  } else if (k == 1) { spec = 0.5; }
  else if (k == 3) { spec = 0.45; base *= 0.94 + 0.08 * vn(vec2(uv.x * 3.0, uv.y * 60.0)) * near; }
  else if (k == 4) { spec = 1.0; }
  else if (k == 5) { base *= 0.9 + 0.16 * vn(uv * 70.0) * near; }
  else if (k == 8) { base *= 0.62 + 0.75 * vn(uv * 9.0 + vLoc.y * 3.0); }
  else if (k == 15) { gl_FragColor = vec4(base * (2.1 + 0.5 * uNight) * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return; }
  else if (k == 16) { emis = base * (0.9 + vK.z / 255.0 * 1.6); }
  else if (k == 20) { gl_FragColor = vec4(mix(uSkyC * 1.5, uSkyC * 0.8 + vec3(0.010, 0.014, 0.03), uNight) * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return; }
  else if (k == 21 || k == 22 || k == 27) {
    // בחוץ: אור היום / לילה, חלונות נדלקים
    float day = 1.0 - 0.9 * uNight;
    vec3 c = base * day * (flr ? 1.15 : 0.72 + 0.35 * max(0.0, n.x * 0.5 - n.z * 0.4 + 0.2));
    if (k == 21) { vec2 w = fract(uv / vec2(3.2, 3.3)); vec2 id = floor(uv / vec2(3.2, 3.3));
      float win = step(0.25, w.x) * step(w.x, 0.8) * step(0.28, w.y) * step(w.y, 0.8);
      c = mix(c, c * 0.45 + uSkyC * 0.14 * day, win); c += vec3(1.0, 0.75, 0.42) * win * step(0.5, hh(id)) * uNight * 0.9; }
    c += base * vK.z / 255.0 * (0.15 + 1.2 * uNight);
    gl_FragColor = vec4(c * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  // ---------- האור ----------
  vec2 sp = vLoc.xz + n.xz * 0.35;
  vec4 A = room(sp, 0.0, lv), B = room(sp, 1.0, lv);
  float day = (1.0 - uNight);
  vec3 lampL = A.rgb * 2.0;
  vec3 L = lampL * (0.80 + 0.30 * uNight) + mix(vec3(1.0), uSkyC, 0.35) * B.g * 1.05 * day + vec3(0.235, 0.218, 0.205);
  float shade;
  if (flr) { shade = 1.0; if (vK.x > 8.5 && vK.x < 14.5) { ao = A.a; L += vec3(1.0, 0.86, 0.62) * B.b * 1.5 * day; } }
  else if (n.y < -0.6) shade = 0.62;
  else shade = 0.80 + 0.13 * n.z + 0.07 * n.x + 0.10 * n.y;
  vec3 col = base * L * shade * ao + emis;
  // ---------- ברק ----------
  if (flr && gloss > 0.0) {
    float c = max(vd.y, 0.03), f = (0.05 + 0.60 * pow(1.0 - c, 3.0)) * gloss;
    float H = max(vC.a * 16.0, 1.0);             // בקודקודי רצפה: color.a = גובה התקרה / 16 מ'
    vec2 hit = vLoc.xz - vd.xz / c * min(H, 14.0);
    // גלים עדינים באריח — ההשתקפות לא מראה מושלמת
    hit += (hh(floor(vLoc.xz / 1.2)) - 0.5) * 0.5;
    vec4 R = room(hit, 1.0, lv);
    vec3 refl = vec3(1.0, 0.9, 0.74) * R.r * (1.7 + 0.5 * uNight) + uSkyC * R.g * 1.3 * day + lampL * 0.16;
    col = mix(col, refl, f * (0.35 + 0.65 * ao) * 0.62);
  } else if (spec > 0.0) {
    // רהיט מבריק: פס אור של המנורות לפי הכיוון המוחזר (בלי דגימה)
    vec3 r = reflect(-vd, n);
    float up = smoothstep(0.15, 0.95, r.y);
    float fr = 0.12 + 0.55 * pow(1.0 - abs(dot(vd, n)), 4.0);
    vec3 env = mix(vec3(0.20, 0.18, 0.17), vec3(1.0, 0.94, 0.84), up) * dot(L, vec3(0.34));
    if (k == 4 || k == 3) col = mix(col, env * (k == 4 ? base * 1.25 + 0.28 : base * 1.6 + 0.12), spec * 0.62);
    else col += env * spec * fr;
  }
  gl_FragColor = vec4(col * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createInsideMaterial(uniforms) {
  const sh = { uniforms: { ...uniforms }, fragmentShader: FRAG };
  patchOccluder(sh); // מה שבין המצלמה לשחקן — שקוף (מוסיף uniforms וקוד אחרי clipping_planes_fragment)
  // הראש של patchOccluder משתמש ב-vLoc רק בגוף — בסדר
  const m = new THREE.ShaderMaterial({ uniforms: sh.uniforms, vertexShader: VERT, fragmentShader: sh.fragmentShader, side: THREE.FrontSide });
  m.name = 'inside'; m.fog = false; m.toneMapped = true;
  return m;
}

// זכוכית: כמעט שקופה, מבריקה בזווית, עם פסי השתקפות אלכסוניים עדינים (כך רואים שיש זכוכית גם ב-low)
export function createInsideGlass(uniforms) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uNight: uniforms.uNight, uGain: uniforms.uGain, uSkyC: uniforms.uSkyC },
    vertexShader: 'varying vec3 vW; varying vec3 vNn; void main(){ vec4 p = vec4(position,1.0); vec3 nn = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; nn = mat3(instanceMatrix) * nn;\n#endif\n vec4 w = modelMatrix * p; vW = w.xyz; vNn = normalize(mat3(modelMatrix) * nn); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#include <common>
uniform float uNight, uGain; uniform vec3 uSkyC; varying vec3 vW; varying vec3 vNn;
void main(){ vec3 v = normalize(cameraPosition - vW); float c = abs(dot(v, normalize(vNn)));
 float f = pow(1.0 - c, 4.0);
 float u = dot(vW.xz, vec2(-vNn.z, vNn.x)) + vW.y * 0.6 + dot(v.xz, vec2(-vNn.z, vNn.x)) * 1.5;
 float s = smoothstep(0.60, 0.64, fract(u * 0.21)) * (1.0 - smoothstep(0.78, 0.82, fract(u * 0.21))) + 0.6 * smoothstep(0.86, 0.88, fract(u * 0.21)) * (1.0 - smoothstep(0.90, 0.92, fract(u * 0.21)));
 vec3 col = mix(vec3(0.72, 0.84, 0.88), vec3(1.0, 0.94, 0.85), 0.5);
 gl_FragColor = vec4(col * (0.75 - 0.3 * uNight) * uGain, 0.045 + 0.42 * f + 0.055 * s);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  m.name = 'inside-glass'; m.fog = false;
  return m;
}
export { nightFactor } from '../airport/terminal/material.js';

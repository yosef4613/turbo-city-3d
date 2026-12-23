// בית הכנסת מבפנים — החומרים. חומר אחד לכל המבנה (ShaderMaterial, תוכנית אחת): האור כולו אפוי בקודקודים (נברשות / חלונות /
// הצללת עומק), ועליו בשיידר: שמש שנכנסת דרך צורת החלונות המקושתים (חישוב סגור — כתמי אור צבעוניים על הרצפה, הספסלים והארון),
// עיטורים ממערך הטקסטורות (נורמל, עומק, זהב), והשתקפות מהקובייה שצולמה פעם אחת מתוך האולם — עם תיקון קופסה, כך שהנברשות
// והחלונות משתקפים ברצפה במקום הנכון. בלי אורות חיים, בלי צללים, בלי שקיפויות — מתאים לכרטיס חלש.
// ועוד שני חומרים קטנים: קרני האור (מישורים אדיטיביים) והניצוצות/הילות של הנברשות (לוחות שפונים למצלמה).
import * as THREE from 'three';
import { patchOccluder, OCC_UNIFORMS } from '../../../../shared/interior_cam.js';
import { WIN, HALL, GAL } from './plan.js';
import { L, FLOOR_RECT } from './tex.js';
import { K } from './kinds.js';


export function createUniforms() {
  const px = new Uint8Array([0, 0, 0, 255]);
  const faces = []; for (let i = 0; i < 6; i++) { const t = new THREE.DataTexture(px, 1, 1); t.needsUpdate = true; faces.push(t); }
  const black = new THREE.CubeTexture(faces); black.needsUpdate = true;
  return {
    uTex: { value: null }, uEnv: { value: black }, uEnvK: { value: 0 }, black,
    uAmbUp: { value: new THREE.Color() }, uAmbDn: { value: new THREE.Color() }, uLamp: { value: new THREE.Color() }, uDay: { value: new THREE.Color() },
    uGlass: { value: new THREE.Color() }, uSunL: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSunSide: { value: 1 },
    uBulb: { value: 1 }, uTime: { value: 0 }, uRot: { value: new THREE.Matrix3() }, uOrg: { value: new THREE.Vector3() }, uProbe: { value: new THREE.Vector3() },
  };
}

const f = (v) => Number(v).toFixed(3);
const VERT = /* glsl */`
attribute vec4 aCol;
attribute vec4 aAux;
flat varying vec2 vKL;
varying vec4 vCol;
varying vec2 vLight;
varying vec2 vUv2;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vVl;
uniform mat3 uRot;
uniform vec3 uOrg;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vKL = aAux.xy; vLight = aAux.zw / 100.0; vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vUv2 = uv;
  vec3 transformed = position;
  vLoc = position; vNl = normal;
  vVl = (cameraPosition - uOrg) * uRot - position;   // המצלמה במרחב המקומי (כפל משמאל = היפוך הסיבוב)
  #include <project_vertex>
  #include <logdepthbuf_vertex>
}
`;
const FRAG = /* glsl */`
precision highp sampler2DArray;
flat varying vec2 vKL;
varying vec4 vCol;
varying vec2 vLight;
varying vec2 vUv2;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vVl;
uniform sampler2DArray uTex;
uniform samplerCube uEnv;
uniform float uEnvK, uSunSide, uBulb, uTime;
uniform vec3 uAmbUp, uAmbDn, uLamp, uDay, uGlass, uSunL, uSunCol, uProbe;
uniform mat3 uRot;
#include <common>
#include <logdepthbuf_pars_fragment>
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 env(vec3 r, float lod) {
  // תיקון קופסה: הקרן פוגעת בקירות האולם — ומשם הכיוון מנקודת הצילום
  vec3 a = (vec3(${f(-HALL.x)}, 0.0, ${f(HALL.z0)}) - vLoc) / r, b = (vec3(${f(HALL.x)}, ${f(HALL.ceil)}, ${f(HALL.z1)}) - vLoc) / r;
  vec3 m = max(a, b); float t = max(min(min(m.x, m.y), m.z), 0.0);
  vec3 q = vLoc + r * t - uProbe;
  return textureLod(uEnv, uRot * q, lod).rgb * uEnvK;
}
// תבליט: נורמל מהטקסטורה, לפי הנגזרות של המיקום ושל uv
vec3 bump(vec3 n, vec2 t) {
  vec3 dp1 = dFdx(vLoc), dp2 = dFdy(vLoc); vec2 d1 = dFdx(vUv2), d2 = dFdy(vUv2);
  vec3 p2 = cross(dp2, n), p1 = cross(n, dp1);
  vec3 T = p2 * d1.x + p1 * d2.x, B = p2 * d1.y + p1 * d2.y;
  float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  vec2 q = t * 2.0 - 1.0;
  return normalize(T * q.x * im + B * q.y * im + n * sqrt(max(0.05, 1.0 - dot(q, q))));
}
// שמש דרך החלונות: קרן מהנקודה אל השמש פוגעת בקיר החלונות — בתוך הקשת?
vec3 sunIn(vec3 n) {
  float ndl = dot(n, uSunL);
  if (ndl <= 0.0 || uSunCol.r < 0.004 || vLoc.z < ${f(HALL.z0)}) return vec3(0.0);
  float t = (uSunSide * ${f(HALL.x)} - vLoc.x) / uSunL.x;
  if (t < 0.02) return vec3(0.0);
  vec3 p = vLoc + uSunL * t;
  float ci = floor((p.z - ${f(WIN.z0)}) / ${f(WIN.step)} + 0.5);
  if (ci < -0.5 || ci > ${f(WIN.n - 0.5)} || p.y < ${f(WIN.sill - 0.3)} || p.y > 20.6) return vec3(0.0);
  float dz = p.z - ${f(WIN.z0)} - ci * ${f(WIN.step)}, s = 0.03 + t * 0.012;
  float w = p.y < ${f(WIN.spring)} ? abs(dz) : length(vec2(dz, p.y - ${f(WIN.spring)}));
  float k = smoothstep(${f(WIN.hw)} + s, ${f(WIN.hw)} - s, w) * smoothstep(${f(WIN.sill)} - s, ${f(WIN.sill)} + s, p.y);
  if (k <= 0.0) return vec3(0.0);
  // היציעה מסתירה את החלק הנמוך
  float g = vLoc.y + uSunL.y * (uSunSide * ${f(GAL.x)} - vLoc.x) / uSunL.x;
  if (uSunSide * vLoc.x < ${f(GAL.x)}) k *= smoothstep(${f(GAL.rail - 0.1)}, ${f(GAL.rail + 0.3)}, g);
  vec4 c = textureLod(uTex, vec3((dz + ${f(WIN.hw)}) / ${f(WIN.hw * 2)}, (p.y - ${f(WIN.sill)}) / ${f(WIN.spring + WIN.hw - WIN.sill)}, ${L.glass}.0), clamp(1.0 + t * 0.07, 1.5, 4.0));
  return uSunCol * (c.rgb * c.rgb * 1.25 + 0.08) * k * ndl;
}
void main() {
  #include <clipping_planes_fragment>
  #include <logdepthbuf_fragment>
  float k = vKL.x, ao = vCol.a;
  vec3 base = vCol.rgb, n = normalize(vNl), v = normalize(vVl), emis = vec3(0.0), f0 = vec3(0.035);
  float lod = 5.0, spec = 0.0, relief = 0.0, sunK = 1.0;
  float dist = length(vVl);
  vec3 ng = n;
  if (k == ${K.floor}.0) {
    // רצפת שיש: לוחות 1.64 מ', ריבוע מסובב בפינות, פסי מסגרת; הבהקה חזקה
    vec2 p = vLoc.xz; vec4 m = texture(uTex, vec3(p * 0.21, ${L.marble}.0));
    vec2 c = p / 1.64, id = floor(c), q = abs(fract(c) - 0.5); float aa = max(fwidth(c.x) + fwidth(c.y), 1e-3);
    float chk = mod(id.x + id.y, 2.0);
    base *= mix(vec3(1.0), vec3(0.80, 0.715, 0.61), chk);
    base *= 0.84 + 0.34 * m.r; base = mix(base, base * vec3(0.55, 0.45, 0.36), m.g * 0.75);
    float dia = smoothstep(aa, -aa, 1.0 - q.x - q.y - 0.17); // המעוין בפינות
    base = mix(base, vec3(0.115, 0.055, 0.045) * (0.7 + m.r), dia);
    float jo = smoothstep(0.004 + aa * 0.5, 0.0, 0.5 - max(q.x, q.y)); base *= 1.0 - 0.35 * jo * (1.0 - dia);
    vec2 fr = (p - vec2(${f(FLOOR_RECT.x0)}, ${f(FLOOR_RECT.z0)})) / vec2(${f(FLOOR_RECT.x1 - FLOOR_RECT.x0)}, ${f(FLOOR_RECT.z1 - FLOOR_RECT.z0)});
    ao *= vLoc.y < 0.05 ? textureLod(uTex, vec3(fr, ${L.floor}.0), 0.0).r : 1.0;
    f0 = vec3(0.085); spec = 1.0; lod = 0.6 + 1.5 * m.b;
  } else if (k == ${K.stone}.0) {
    vec3 m = texture(uTex, vec3(vUv2 * 0.13, ${L.marble}.0)).rgb; base *= 0.88 + 0.24 * m.r; base *= 1.0 - 0.1 * m.g;
    spec = 0.22; lod = 5.0;
  } else if (k == ${K.marble}.0) {
    vec3 m = texture(uTex, vec3(vUv2 * vec2(1.0, 0.32), ${L.marble}.0)).rgb; base *= 0.72 + 0.56 * m.r; base = mix(base, base * vec3(1.7, 1.55, 1.35) + 0.05, m.g * 0.55);
    f0 = vec3(0.05); spec = 0.9; lod = 2.6;
  } else if (k == ${K.wood}.0) {
    vec3 m = texture(uTex, vec3(vUv2.yx * vec2(0.9, 0.35), ${L.wood}.0)).rgb; base *= (0.68 + 0.62 * m.r) * mix(1.0, m.g, 0.45);
    spec = 0.75; lod = 3.6;
  } else if (k == ${K.carve}.0 || k == ${K.gilt}.0 || k == ${K.velvet}.0 || k == ${K.lattice}.0) {
    vec4 t = texture(uTex, vec3(vUv2, vKL.y));
    n = bump(n, t.xy); relief = 1.0; ao *= t.b;
    if (k == ${K.velvet}.0) {
      float rim = 1.0 - abs(dot(ng, v)); base = base * (0.5 + 1.5 * rim * rim); vec3 g = vec3(0.72, 0.44, 0.13);
      base = mix(base, g * 0.62, t.a); f0 = mix(vec3(0.02), g, t.a); spec = t.a; lod = 3.6;
    } else if (k == ${K.gilt}.0) { vec3 g = vec3(0.83, 0.52, 0.17); base = mix(base, g * 0.5, t.a); f0 = mix(f0, g, t.a); spec = 0.6 + 0.4 * t.a; lod = 3.2; }
    else if (k == ${K.lattice}.0) { base *= t.a; spec = 0.5 * t.a; ao *= 0.35 + 0.65 * t.a; lod = 4.0; }
    else { base *= 0.8 + 0.35 * t.b; spec = 0.7; lod = 3.4; }
  } else if (k == ${K.gold}.0) {
    f0 = base; base *= 0.42; spec = 1.0; lod = 2.8;
  } else if (k == ${K.flute}.0) {
    // חריצים אנכיים (עמודים): uv.x — היקף
    float a = fract(vUv2.x) - 0.5; vec3 tg = normalize(vec3(-n.z, 0.0, n.x)); n = normalize(n - tg * a * 1.5); ao *= 1.0 - 0.45 * smoothstep(0.28, 0.5, abs(a)); relief = 1.0; spec = 0.7; lod = 3.2;
  } else if (k == ${K.paint}.0) {
    vec4 t = texture(uTex, vec3(vUv2, vKL.y)); base *= t.rgb * t.rgb;
    if (vKL.y != ${L.rug}.0) { f0 = mix(f0, vec3(0.85, 0.55, 0.2), t.a); spec = t.a * 0.9; lod = 4.2; }
  } else if (k == ${K.glass}.0) {
    vec4 t = texture(uTex, vec3(vUv2, vKL.y)); vec3 c = t.rgb * t.rgb;
    float hot = abs(vLoc.x) > 24.0 ? max(0.0, sign(vLoc.x) * uSunSide) : 0.35;
    float gr = 0.75 + 0.35 * smoothstep(8.0, 20.0, vLoc.y);
    emis = c * (uGlass * gr + uSunCol * 0.36 * hot) * (0.03 + 0.97 * t.a); base = c * 0.12; spec = 0.5; lod = 2.5; sunK = 0.0;
  } else if (k == ${K.books}.0) {
    // גבי ספרים: רוחב משתנה, צבעי עור, פסי זהב — בלי שום אות. uv.x במטרים, uv.y — בתוך המדף 0..1
    float x = vUv2.x / 0.052, i = floor(x), fx = fract(x), sh = floor(vUv2.y); float pr = fract(vUv2.y);
    float g0 = h1(floor(i / 3.0) * 7.0 + sh * 31.0 + floor(vLoc.z) * 0.0), r1 = h1(i + sh * 57.0);
    if (r1 > 0.55) { float s = step(0.5, fx); fx = fract(fx * 2.0); r1 = h1(i * 2.0 + s + sh * 17.0); g0 = mix(g0, r1, 0.5); }
    float fa = clamp(1.6 - fwidth(x) * 1.6, 0.0, 1.0);
    vec3 c = g0 < 0.24 ? vec3(0.20, 0.055, 0.03) : g0 < 0.46 ? vec3(0.13, 0.02, 0.028) : g0 < 0.62 ? vec3(0.03, 0.045, 0.11) : g0 < 0.76 ? vec3(0.025, 0.07, 0.045) : g0 < 0.9 ? vec3(0.17, 0.09, 0.035) : vec3(0.03, 0.025, 0.025);
    float top = 0.80 + 0.13 * r1; float round_ = 1.0 - pow(abs(fx - 0.5) * 2.0, 3.0) * 0.8;
    float gb = (smoothstep(0.02, 0.0, abs(pr - 0.16)) + smoothstep(0.02, 0.0, abs(pr - top + 0.1)) + smoothstep(0.035, 0.0, abs(pr - 0.55)) * step(0.4, r1)) * step(0.25, g0);
    base = mix(vec3(0.085, 0.038, 0.028), c * round_ * 1.25, fa); base = mix(base, vec3(0.62, 0.40, 0.14), clamp(gb, 0.0, 1.0) * (0.25 + 0.5 * fa) * round_);
    base *= pr > top ? 0.12 : 1.0; ao *= 0.55 + 0.45 * smoothstep(0.98, 0.7, pr); spec = 0.35 * fa; lod = 4.0;
  } else if (k == ${K.lamp}.0) { emis = base * uBulb; base *= 0.1; sunK = 0.0;
  } else if (k == ${K.crystal}.0) {
    // בדולח: השתקפות חדה + "שבירה" + ניצוץ לפי זווית המבט — בלי שקיפות
    vec3 r = reflect(-v, n), q = refract(-v, n, 0.72); float s = fract(dot(n, v) * 9.0 + dot(floor(vLoc * 9.0), vec3(0.37, 0.71, 0.53)) + dot(v, vec3(3.1, 5.3, 2.7)));
    emis = env(r, 1.0) * 0.75 + env(q, 2.5) * vec3(0.7, 0.72, 0.78) + vec3(1.0, 0.86, 0.62) * uBulb * (0.035 + 0.5 * pow(s, 14.0)) + uDay * 0.05; base = vec3(0.02); sunK = 0.3;
  } else if (k == ${K.outside}.0) { emis = uGlass * vec3(1.15, 1.12, 1.08); base = vec3(0.0); sunK = 0.0; }
  // הרכבת האור: סביבה (מלמעלה/מלמטה), נברשות, חלונות — אפוי; תבליט מקבל כיוון (אל מרכז האולם)
  float up = n.y * 0.5 + 0.5, lm = 1.0;
  if (relief > 0.5) { vec3 l = normalize(vec3(0.0, 13.0, 36.0) - vLoc); lm = clamp(1.0 + 1.25 * (dot(n, l) - dot(ng, l)), 0.15, 2.2); }
  vec3 li = mix(uAmbDn, uAmbUp, up) * 1.35 * (0.35 + 0.65 * ao) + (uLamp * vLight.x + uDay * vLight.y) * lm;
  vec3 col = base * li * ao;
  if (sunK > 0.0) col += base * sunIn(n) * sunK * (0.4 + 0.6 * ao);
  if (spec > 0.0) {
    vec3 r = reflect(-v, n); float nv = clamp(dot(n, v), 0.0, 1.0), fr = pow(1.0 - nv, 5.0);
    col += env(r, lod) * (f0 + (max(vec3(0.75 - lod * 0.12), f0) - f0) * fr) * spec * ao * (0.4 + 0.6 * ao);
  }
  vec3 o = (col + emis) * 0.74; o = mix(vec3(dot(o, vec3(0.3, 0.59, 0.11))), o, 0.86); // עקומת הטונים של המשחק (tc) בהירה ורוויה — מאזנים כאן
  gl_FragColor = vec4(o, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
export function createHallMaterial(U) {
  const sh = { uniforms: {}, fragmentShader: FRAG };
  patchOccluder(sh);                       // מה שבין מצלמת הפנים לשחקן — שקוף
  sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', '');
  const { black, ...u } = U;
  const m = new THREE.ShaderMaterial({ uniforms: { ...u, ...OCC_UNIFORMS }, vertexShader: VERT, fragmentShader: sh.fragmentShader, side: THREE.DoubleSide });
  m.name = 'synagogue-hall';
  void black;
  return m;
}

// ---------- קרני האור ----------
// לכל חלון מישור אחד או שניים במקביל לשמש; הקודקוד: position = (היסט בחלון, גובה בחלון 0..1, לאורך הקרן 0..1), aW = z של החלון
export function createRays(U, perWin = 2) {
  const g = new THREE.BufferGeometry(), p = [], w = [], idx = [];
  const NU = 5, NV = 6;
  for (let i = 0; i < WIN.n; i++) for (let s = 0; s < perWin; s++) {
    const b = p.length / 3, off = perWin === 1 ? 0 : (s / (perWin - 1) - 0.5) * 2.2;
    for (let a = 0; a <= NU; a++) for (let c = 0; c <= NV; c++) { p.push(off, a / NU, c / NV); w.push(WIN.z0 + i * WIN.step, i * 7.3 + s * 3.1); }
    for (let a = 0; a < NU; a++) for (let c = 0; c < NV; c++) { const q = b + a * (NV + 1) + c; idx.push(q, q + 1, q + NV + 1, q + 1, q + NV + 2, q + NV + 1); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uSunL: U.uSunL, uSunCol: U.uSunCol, uSunSide: U.uSunSide, uTime: U.uTime, uK: { value: 1 / perWin } },
    vertexShader: /* glsl */`
attribute vec2 aW; varying vec3 vQ; varying float vS; varying vec3 vP;
uniform vec3 uSunL; uniform float uSunSide;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  float y = mix(${f(WIN.sill)}, ${f(WIN.spring + WIN.hw * 0.9)}, position.y);
  float len = min(y / max(uSunL.y, 0.05), 46.0 / max(abs(uSunL.x), 0.2)) * position.z;
  vec3 transformed = vec3(uSunSide * ${f(HALL.x - 0.1)}, y, aW.x + position.x) - uSunL * len;
  vQ = position; vS = aW.y; vP = transformed;
  #include <project_vertex>
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
varying vec3 vQ; varying float vS; varying vec3 vP;
uniform vec3 uSunCol; uniform float uTime, uK;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float e = smoothstep(0.0, 0.16, vQ.y) * smoothstep(1.0, 0.8, vQ.y), d = exp(-vQ.z * 1.7) * smoothstep(0.0, 0.06, vQ.z) * smoothstep(1.0, 0.7, vQ.z);
  float b = 0.72 + 0.28 * sin(vQ.y * 31.0 + vS) * sin(vQ.y * 13.0 + vS * 2.0 + uTime * 0.05);
  gl_FragColor = vec4(uSunCol * vec3(1.0, 0.9, 0.72) * e * d * b * 0.019 * uK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  m.name = 'synagogue-rays';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'synagogue-rays'; mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, dispose() { g.dispose(); m.dispose(); } };
}

// ---------- הילות וניצוצות ---------- list: [x, y, z, גודל, סוג (0 הילה, 1 ניצוץ), עוצמה]
export function createGlows(U, list) {
  const g = new THREE.BufferGeometry(), p = [], c = [], q = [], idx = [];
  list.forEach((s, i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(s[0], s[1], s[2]); c.push(a, b); q.push(s[3], s[4], s[5], i); } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c, 2)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uBulb: U.uBulb, uTime: U.uTime },
    vertexShader: /* glsl */`
attribute vec4 aQ; varying vec2 vC; varying vec2 vI; uniform float uTime;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vC = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); float d = length(mvPosition.xyz);
  vec3 vd = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  float tw = 1.0, sz = aQ.x;
  if (aQ.y > 0.5) { float ph = dot(vd, vec3(61.0, 83.0, 47.0)) + aQ.w * 2.39 + uTime * 0.35; tw = pow(0.5 + 0.5 * sin(ph), 10.0); sz *= (0.35 + 0.65 * tw) * (0.6 + d * 0.022); }
  vI = vec2(aQ.y, aQ.z * tw);
  mvPosition.xyz *= 1.0 - (aQ.y > 0.5 ? 0.25 : 0.6) / max(d, 1.0); mvPosition.xy += uv * sz;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
varying vec2 vC; varying vec2 vI; uniform float uBulb;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vC); if (r > 1.0) discard; float a;
  if (vI.x < 0.5) a = pow(1.0 - r, 2.6);
  else { float t = atan(vC.y, vC.x); a = pow(1.0 - r, 5.0) + pow(1.0 - r, 2.0) * pow(abs(cos(t * 3.0)), 40.0) * 0.8; }
  gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.32), vec3(1.0, 0.93, 0.8), vI.x) * a * vI.y * uBulb * 0.72, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  m.name = 'synagogue-glow';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'synagogue-glow'; mesh.frustumCulled = false; mesh.renderOrder = 6;
  return { mesh, dispose() { g.dispose(); m.dispose(); } };
}

// ---------- האור לפי השעה ----------
const KT = [ // שעה, סביבה למעלה, למטה, נברשות, חלונות (אור יום), זכוכית, שמש, גובה השמש°, צד (‎+1 = מזרח = ‎-x)
  { t: 0, up: [0.052, 0.05, 0.066], dn: [0.085, 0.058, 0.036], lamp: 0.86, day: [0.0, 0.006, 0.02], gl: [0.016, 0.034, 0.1], sun: [0, 0, 0], el: 20 },
  { t: 5, up: [0.052, 0.05, 0.066], dn: [0.085, 0.058, 0.036], lamp: 0.86, day: [0.0, 0.006, 0.02], gl: [0.016, 0.034, 0.1], sun: [0, 0, 0], el: 12 },
  { t: 6.2, up: [0.14, 0.13, 0.13], dn: [0.13, 0.10, 0.08], lamp: 0.95, day: [0.22, 0.2, 0.22], gl: [0.5, 0.42, 0.4], sun: [2.2, 1.0, 0.45], el: 14 },
  { t: 7.6, up: [0.19, 0.18, 0.17], dn: [0.16, 0.13, 0.10], lamp: 0.8, day: [0.62, 0.6, 0.55], gl: [0.88, 0.84, 0.77], sun: [5.0, 3.6, 2.2], el: 26 },
  { t: 11.6, up: [0.21, 0.2, 0.19], dn: [0.18, 0.15, 0.115], lamp: 0.72, day: [0.8, 0.79, 0.74], gl: [0.98, 0.95, 0.88], sun: [6.2, 5.3, 4.0], el: 44 },
  { t: 12.7, up: [0.21, 0.2, 0.19], dn: [0.18, 0.15, 0.115], lamp: 0.72, day: [0.8, 0.79, 0.74], gl: [0.98, 0.95, 0.88], sun: [5.8, 4.9, 3.6], el: 47 },
  { t: 16.6, up: [0.2, 0.185, 0.17], dn: [0.18, 0.14, 0.10], lamp: 0.75, day: [0.7, 0.64, 0.54], gl: [0.92, 0.84, 0.72], sun: [5.6, 4.1, 2.5], el: 30 },
  { t: 18.0, up: [0.17, 0.15, 0.14], dn: [0.17, 0.12, 0.08], lamp: 0.85, day: [0.46, 0.34, 0.24], gl: [0.8, 0.55, 0.36], sun: [3.3, 1.75, 0.78], el: 20 },
  { t: 18.8, up: [0.12, 0.1, 0.105], dn: [0.13, 0.09, 0.06], lamp: 0.86, day: [0.24, 0.16, 0.13], gl: [0.5, 0.29, 0.21], sun: [1.75, 0.78, 0.3], el: 14 },
  { t: 19.25, up: [0.075, 0.068, 0.085], dn: [0.1, 0.072, 0.048], lamp: 0.86, day: [0.06, 0.05, 0.075], gl: [0.16, 0.1, 0.14], sun: [0, 0, 0], el: 10 },
  { t: 20.2, up: [0.052, 0.05, 0.066], dn: [0.085, 0.058, 0.036], lamp: 0.86, day: [0.0, 0.006, 0.02], gl: [0.016, 0.034, 0.1], sun: [0, 0, 0], el: 10 },
  { t: 24, up: [0.052, 0.05, 0.066], dn: [0.085, 0.058, 0.036], lamp: 0.86, day: [0.0, 0.006, 0.02], gl: [0.016, 0.034, 0.1], sun: [0, 0, 0], el: 20 },
];
export function applyLight(U, tod, late = 0) {
  const t = ((tod % 24) + 24) % 24; let i = 0; while (i + 2 < KT.length && KT[i + 1].t <= t) i++;
  const a = KT[i], b = KT[i + 1]; let k = (t - a.t) / (b.t - a.t); k = k * k * (3 - 2 * k);
  const m = (x, y) => x + (y - x) * k, v = (o, x, y, s = 1) => o.setRGB(m(x[0], y[0]) * s, m(x[1], y[1]) * s, m(x[2], y[2]) * s, THREE.LinearSRGBColorSpace);
  v(U.uAmbUp.value, a.up, b.up); v(U.uAmbDn.value, a.dn, b.dn); v(U.uDay.value, a.day, b.day); v(U.uGlass.value, a.gl, b.gl);
  const dayK = Math.min(1, U.uDay.value.r * 1.6); // בלילה — נברשות חמות יותר
  const lamp = m(a.lamp, b.lamp) * (1 - 0.35 * late);
  U.uLamp.value.setRGB(1.04 * lamp, (0.72 + 0.06 * dayK) * lamp, (0.4 + 0.12 * dayK) * lamp, THREE.LinearSRGBColorSpace); U.uBulb.value = lamp;
  // בצהריים השמש עוברת מהמזרח למערב — העוצמה יורדת לאפס ברגע ההחלפה
  const flip = Math.min(1, Math.abs(t - 12.75) / 0.35);
  v(U.uSunCol.value, a.sun, b.sun, flip);
  const side = t < 12.75 ? -1 : 1, el = m(a.el, b.el) * Math.PI / 180, az = (t < 12.75 ? 0.42 : 0.36);
  U.uSunSide.value = side;
  U.uSunL.value.set(side * Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)).normalize(); // השמש מעט מאחור (דרום = הדלת)
  return U;
}

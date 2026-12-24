// בית השכן (גרסה 7) מבפנים — חומר אחד לשתי הקומות, בלי אורות חיים. בסיס: MeshBasic, כמו shared/interior_surf.js, ואותם צבעי אור לפי השעה.
//   · הטקסטורות — שכבות של אטלס אחד (sampler2DArray, ‏256×256), והצבע לכל קודקוד.
//   · האור אפוי מראש בקרניים (tools/neighbor7/bake.mjs): נורות ואור יום בנפרד, לכל קודקוד; לרצפה, לקירות ולתקרות החלקים — מפות של 7 ו-10 ס"מ לתא. לכן יום ולילה רק מחליפים משקלים.
//   · הדלתות והארונות הם חלק מאותה רשת: לכל חלק מטריצה בטקסטורה קטנה (uPt), והקודקוד קורא אותה. אין קריאת ציור לכל דלת.
import * as THREE from 'three';
import { OCC_KEY, OCC_W_UNIFORMS, occBody } from '../../../shared/interior_cam.js';

const one = (d, f = THREE.RGBAFormat, t = THREE.UnsignedByteType) => { const x = new THREE.DataTexture(d, 1, 1, f, t); x.needsUpdate = true; return x; };
let BLANK = null;
const blank = () => { if (!BLANK) { BLANK = new THREE.DataArrayTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, 1); BLANK.colorSpace = THREE.SRGBColorSpace; BLANK.needsUpdate = true; } return BLANK; };

const VH = /* glsl */`
attribute vec2 aUv;
attribute vec4 aCol;
attribute vec4 aS;
attribute vec4 aL;
uniform highp sampler2D uPt;
uniform float uUv;
varying vec4 vCol;
varying vec2 vUv7;
varying vec4 vE;
varying vec3 vLoc;
varying vec3 vN7;
varying vec3 vEye;
varying vec3 vOccW;
flat varying vec3 vS7;
`;
const VB = /* glsl */`
#include <begin_vertex>
vec3 nrm7 = normal;
if (aS.w > 0.5) {
  int pi7 = int(aS.w + 0.5);
  vec4 r0 = texelFetch(uPt, ivec2(0, pi7), 0), r1 = texelFetch(uPt, ivec2(1, pi7), 0), r2 = texelFetch(uPt, ivec2(2, pi7), 0);
  vec4 q7 = vec4(transformed, 1.0);
  transformed = vec3(dot(r0, q7), dot(r1, q7), dot(r2, q7));
  nrm7 = vec3(dot(r0.xyz, nrm7), dot(r1.xyz, nrm7), dot(r2.xyz, nrm7));
}
vLoc = transformed; vN7 = nrm7; vUv7 = aUv * uUv; vS7 = aS.xyz;
vCol = vec4(aCol.rgb * aCol.rgb, aL.z);
vE = vec4(aL.xy * aL.xy * 1.6, aL.w, aL.z);
vOccW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vEye = (uInv * vec4(cameraPosition, 1.0)).xyz;
`;
const FH = /* glsl */`
uniform highp sampler2DArray uTx;
uniform sampler2D uMp;
uniform vec4 uMpR;
uniform sampler2D uWl;
uniform vec2 uWlR;
uniform float uDay;
uniform float uGain;
uniform float uGlass;
uniform vec3 uAmb;
uniform vec3 uLampC;
uniform vec3 uDayC;
uniform vec3 uOccWA;
uniform vec3 uOccWB;
uniform float uOccWR;
varying vec4 vCol;
varying vec2 vUv7;
varying vec4 vE;
varying vec3 vLoc;
varying vec3 vN7;
varying vec3 vEye;
varying vec3 vOccW;
flat varying vec3 vS7;
`;
const FB = /* glsl */`
vec4 tx7 = texture(uTx, vec3(vUv7, max(vS7.x - 1.0, 0.0)));
if (vS7.x < 0.5) tx7 = vec4(1.0);
if (tx7.a < 0.4) discard;
vec3 base = vCol.rgb * tx7.rgb;
base *= mix(0.62, 1.0, smoothstep(0.2, 0.8, dot(base, vec3(0.3, 0.55, 0.15)))); // עקומת הטונים של המשחק מבהירה את האמצע: עץ ובד חוזרים לגוון של הדגם, לבן נשאר לבן
vec2 E = vE.xy;
float ao = uGlass > 0.5 ? 1.0 : vE.w;
if (vE.z > 0.98) { vec3 m7 = texture2D(uMp, vec2((vLoc.x - uMpR.x) * uMpR.z, ((vLoc.z - uMpR.y) * uMpR.w + step(1.45, vLoc.y)) * 0.5)).rgb; E = m7.xy * m7.xy * 1.6; ao = m7.z; }
else if (uGlass < 0.5 && vE.z > 0.4) { vec3 m7 = texture2D(uWl, vUv7 * uWlR).rgb; E = m7.xy * m7.xy * 1.6; ao = m7.z; }
vec3 N = normalize(vN7);
vec3 V = normalize(vEye - vLoc);
if (dot(N, V) < 0.0) N = -N;
vec3 L7 = uAmb * ((0.25 + 0.75 * ao) * (0.94 + 0.06 * N.y)) + uLampC * E.x + uDayC * (E.y * uDay);
float gl = vS7.y / 255.0, mt = min(vS7.z / 200.0, 1.0);
vec3 c = base * L7 * (1.0 - 0.72 * mt);
if (gl > 0.12) { // ברק: השתקפות רכה של החדר — בהירה מלמעלה (התקרה והנורות), כהה מלמטה
  float fr = 1.0 - clamp(dot(N, V), 0.0, 1.0); fr *= fr; fr *= fr;
  vec3 R = reflect(-V, N);
  float up = smoothstep(-0.25, 0.9, R.y), hot = pow(max(R.y, 0.0), 24.0);
  vec3 env = L7 * (0.22 + 0.5 * up) + (uLampC * E.x + uDayC * E.y * uDay) * hot * gl * 0.6;
  c = mix(c, env * mix(vec3(1.0), base * 1.9 + 0.03, mt), clamp(mix(0.03 + 0.55 * fr, 0.86, mt) * gl, 0.0, 1.0));
}
if (vS7.z > 250.0) c = base * (0.95 + 0.75 * (1.0 - uDay));
diffuseColor = vec4(c * uGain, uGlass > 0.5 ? vCol.a * tx7.a : 1.0);
`;

export const N7 = {
  u: {
    uTx: { value: null }, uMp: { value: null }, uWl: { value: null }, uWlR: { value: new THREE.Vector2(1, 1) }, uPt: { value: null }, uUv: { value: 1 / 512 }, uMpR: { value: new THREE.Vector4(0, 0, 1, 1) }, uInv: { value: new THREE.Matrix4() },
    uDay: { value: 1 }, uGain: { value: 1 }, uAmb: { value: new THREE.Color(0.1, 0.1, 0.1) }, uLampC: { value: new THREE.Color(1, 0.86, 0.66) }, uDayC: { value: new THREE.Color(1, 1, 1) },
  },
  mat: null, glass: null,
};
export function createN7Materials() {
  if (N7.mat) return N7;
  N7.u.uTx.value = blank(); N7.u.uMp.value = one(new Uint8Array([120, 60, 220, 255])); N7.u.uWl.value = one(new Uint8Array([120, 60, 220, 255])); N7.u.uPt.value = one(new Float32Array([1, 0, 0, 0]), THREE.RGBAFormat, THREE.FloatType);
  const make = (o) => {
    const m = new THREE.MeshBasicMaterial(o); m.fog = false;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, N7.u, OCC_W_UNIFORMS, { uGlass: { value: o.transparent ? 1 : 0 } });
      sh.vertexShader = VH + 'uniform mat4 uInv;\n' + sh.vertexShader.replace('#include <begin_vertex>', VB);
      sh.fragmentShader = FH + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + occBody('vOccW', 'uOccWA', 'uOccWB', 'uOccWR')).replace('#include <color_fragment>', FB);
    };
    m.customProgramCacheKey = () => 'tc3d-n7-2' + OCC_KEY;
    return m;
  };
  N7.mat = make({ side: THREE.FrontSide }); N7.glass = make({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
  N7.mat.name = 'n7'; N7.glass.name = 'n7-glass';
  return N7;
}

// האור לפי השעה (nf — לילה 0..1): ביום אור השמיים מהחלונות ומעט נורות; בלילה הנורות החמות
const DAY = { amb: [0.5, 0.49, 0.47], lamp: [0.75, 0.66, 0.52], day: [2.2, 2.12, 1.95] }, NIGHT = { amb: [0.2, 0.165, 0.125], lamp: [1.7, 1.32, 0.9], day: [0, 0, 0] };
export function n7Light(nf) {
  const u = N7.u, L = (a, b, i) => a[i] + (b[i] - a[i]) * nf, S = (c, k) => c.value.setRGB(L(DAY[k], NIGHT[k], 0), L(DAY[k], NIGHT[k], 1), L(DAY[k], NIGHT[k], 2));
  u.uDay.value = 1 - nf; S(u.uAmb, 'amb'); S(u.uLampC, 'lamp'); u.uDayC.value.setRGB(...DAY.day); u.uGain.value = 1;
}

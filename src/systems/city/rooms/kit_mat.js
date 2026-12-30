// ערכת החדרים — החומר: אטלס אחד לכל המבנים (טקסטורת מערך: 34 שכבות של 256², מצוירות פעם אחת בקנבס) וחומר אחד זול מאוד
// (MeshBasic — בלי אורות חיים): האור אפוי בטקסטורה אחת לכל קומה (kit_light.js), והרצפות המבריקות "משקפות" את מנורות התקרה
// בדגימה אחת נוספת. כך זה נראה אותו דבר ב-low וב-high, ובכרטיס משולב עולה פחות ממטר אחד של כביש בחוץ.
//
// חומר מוגדר ב-m('wood', '#8a5a3a', {gloss, glow}) → [שכבה, r, g, b, מבריק, זוהר] — בונים פעם אחת ומשתמשים הרבה.
import * as THREE from 'three';
import { N, LAYERS, atlasSteps } from './kit_atlas.js';
import { offload } from '../../../core/interior_offload.js';
import { OCC_UNIFORMS, OCC_KEY, patchOccluder } from '../../../shared/interior_cam.js';
import { VIEW_GLSL, viewUniforms } from './kit_view.js';

// שם → [שכבה, גודל האריח במטרים, ברק ברירת מחדל 0..1]
export const TEX = {
  flat: [0, 1, 0.05], plaster: [1, 3, 0], terrazzo: [2, 1.8, 0.75], tile: [3, 1.2, 0.35], wood: [4, 1.6, 0.35], veneer: [5, 1.4, 0.18],
  concrete: [6, 3, 0.06], carpet: [7, 1.2, 0], panel: [8, 1.2, 0], metal: [9, 1, 0.3], fabric: [10, 0.5, 0], vinyl: [11, 2, 0.6],
  epoxy: [12, 4, 0.5], stone: [13, 1.6, 0.05], marble: [14, 2.4, 0.8], leaf: [15, 0.6, 0.05], books: [16, 1.2, 0], roller: [17, 0.8, 0.12],
  drawers: [18, 1.2, 0.12], paper: [19, 1, 0], rug: [20, 2, 0], perf: [21, 0.5, 0.05], checker: [22, 2.4, 0.6], herring: [23, 1.6, 0.4],
  brick: [24, 1.5, 0], slats: [25, 0.8, 0.1], leather: [26, 0.8, 0.2], acoustic: [27, 0.9, 0], hazard: [28, 1, 0.1], grass: [29, 1, 0],
  rack: [30, 0.6, 0.1], bottles: [31, 1, 0.15], screen: [32, 1, 0.3], keys: [33, 0.6, 0.05],
};

let ARR = null, MAKING = null;
// האטלס — פעם אחת לכל המשחק; pause() — הפסקה בין שכבות (בנייה מדורגת)
// האטלס משותף לכל המבנים: ביטול של המבנה שהתחיל לבנות אותו (עברנו מהר לדלת אחרת) לא מבטל אותו — אחרת ההבטחה שנכשלה
// נשארה כאן, ומאז אף מבנה במשחק לא נפתח ("אי אפשר להיכנס כרגע"). נכשל מסיבה אחרת — הכניסה הבאה בונה מחדש
export function atlas(pause) {
  if (ARR) return Promise.resolve(ARR);
  if (MAKING) return MAKING;
  let own = pause;
  const step = async () => { if (own) { try { return await own(); } catch { own = null; } } await new Promise((r) => setTimeout(r, 0)); };
  MAKING = makeAtlas(step);
  MAKING.catch(() => { MAKING = null; });
  return MAKING;
}
async function makeAtlas(pause) {
  let data = null;
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') { try { data = await offload('rooms.atlas', null); } catch { data = null; } }
  if (!data) { const it = atlasSteps(); for (;;) { const r = it.next(); if (r.done) { data = r.value; break; } if (pause) await pause(); } }
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = 'rooms-atlas';
  ARR = t;
  return t;
}

const _c = new THREE.Color();
const cache = new Map();
/** חומר: שם הדוגמה, צבע, אפשרויות {gloss 0..1, glow 0..1 (זוהר בצבע שלו), scale (הגדלת האריח), win (חלון החוצה), sway (עלים)} */
export function m(tex, color = '#ffffff', o = null) {
  const key = tex + '|' + color + (o ? '|' + (o.gloss ?? '') + '|' + (o.glow ?? '') + '|' + (o.scale ?? '') + '|' + (o.kind ?? '') : '');
  let v = cache.get(key);
  if (v) return v;
  const T = TEX[tex] || TEX.flat;
  _c.set(color); // ליניארי; נשמר כשורש (8 סיביות בלי פסים)
  v = { layer: T[0], tile: T[1] * ((o && o.scale) || 1), r: Math.sqrt(_c.r) * 255, g: Math.sqrt(_c.g) * 255, b: Math.sqrt(_c.b) * 255, gloss: Math.round(((o && o.gloss != null) ? o.gloss : T[2]) * 255), glow: Math.round(((o && o.glow) || 0) * 255), kind: (o && o.kind) || 0 };
  cache.set(key, v);
  return v;
}
export const KIND = { normal: 0, window: 1, alarm: 2, flicker: 3, lamp: 4, sky: 5 }; // sky — רקע פתוח (גג, מרפסת): הנוף בלי ברק של זגוגית. // lamp — מנורה: כבה בהפסקת חשמל (R.power)

// ---------- השיידר ----------
export function buildingUniforms() {
  return {
    uBInv: { value: new THREE.Matrix4() }, uCamL: { value: new THREE.Vector3() }, uExp: { value: 1 }, uDay: { value: 1 }, uTimeR: { value: 0 }, uAlarm: { value: 0 }, uPow: { value: 1 }, uLit: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uLitN: { value: 0 },
    uLamp: { value: new THREE.Color(1.03, 0.955, 0.845) }, uSun: { value: new THREE.Color(1, 0.97, 0.9) }, uHor: { value: 0 }, ...viewUniforms(),
  };
}
const VH = /* glsl */`
attribute vec2 aUv; attribute vec4 aMat; attribute vec4 aTint;
uniform mat4 uBInv; uniform float uTimeR;
varying vec3 vLoc; varying vec3 vNL; varying vec3 vUvL; varying vec4 vTint; varying vec2 vGK;
`;
const FH = /* glsl */`
precision highp sampler2DArray;
${VIEW_GLSL}
uniform sampler2DArray uArr; uniform sampler2D uLight;
uniform vec4 uLRect; uniform vec2 uStorey; uniform vec3 uCamL; uniform float uExp; uniform float uDay; uniform float uTimeR; uniform float uAlarm; uniform float uPow; uniform vec4 uLit[16]; uniform int uLitN;
uniform vec3 uLamp; uniform vec3 uSun; uniform float uHor;
varying vec3 vLoc; varying vec3 vNL; varying vec3 vUvL; varying vec4 vTint; varying vec2 vGK;
float rh(float n) { return fract(sin(n * 91.7) * 43758.5); }
vec3 outdoors(vec3 d) {
  float sea = step(5.0, uHor), e = d.y + uHor - 10.0 * sea, t = clamp(e * 1.7, 0.0, 1.0), a = atan(d.x, -d.z); // horizon: 10 ומעלה — החלון פונה לים (בלי בניינים)
  vec3 day = mix(vec3(0.86, 0.93, 0.97), vec3(0.33, 0.60, 0.92), pow(t, 0.7)), night = mix(vec3(0.085, 0.10, 0.17), vec3(0.012, 0.018, 0.045), t);
  float cl = sin(a * 5.0 + 1.3) * sin(a * 11.0 + e * 9.0) * smoothstep(0.12, 0.35, e) * (1.0 - smoothstep(0.4, 0.75, e));
  vec3 c = mix(night, day + max(cl, 0.0) * 0.35, uDay);
  if (sea > 0.5) {
    if (e < 0.0) {
      vec2 p = d.xz / max(-e, 0.015); float far = clamp(-e * 2.2, 0.0, 1.0), wv = sin(p.y * 2.3 + sin(p.x * 0.9) * 1.7 + uTimeR * 0.5) * sin(p.x * 1.7 - uTimeR * 0.35);
      vec3 w = mix(vec3(0.62, 0.80, 0.88), vec3(0.08, 0.40, 0.52), sqrt(far)) + smoothstep(0.55, 1.0, wv) * 0.13 * smoothstep(0.05, 0.3, far);
      c = mix(mix(vec3(0.05, 0.07, 0.12), vec3(0.012, 0.03, 0.055), far) + smoothstep(0.8, 1.0, wv) * 0.03, w, uDay);
    } else c = mix(c, mix(vec3(0.09, 0.10, 0.16), vec3(0.93, 0.95, 0.96), uDay), exp(-e * 14.0) * 0.6);
    return c * mix(0.9, 1.32, uDay);
  }
  float hill = 0.045 + 0.03 * sin(a * 3.0) + 0.016 * sin(a * 7.3 + 1.0);
  if (e < hill) c = mix(vec3(0.035, 0.045, 0.075), vec3(0.62, 0.76, 0.82), uDay);
  for (int i = 0; i < 2; i++) {
    float fi = float(i), s = (i == 0 ? 15.0 : 8.0), u = a * s + fi * 5.3, k = floor(u), f = u - k, r1 = rh(k + fi * 13.0), h = (i == 0 ? 0.05 + 0.13 * r1 : 0.015 + 0.085 * r1), wd = 0.10 * rh(k * 1.7 + 3.0);
    if (e < h && f > wd && f < 1.0 - wd) {
      vec2 w = vec2((f - wd) / (1.0 - 2.0 * wd) * (4.0 + floor(r1 * 3.0)), (h - e) * (i == 0 ? 110.0 : 72.0)), wf = fract(w), wi = floor(w);
      float win = step(0.24, wf.x) * step(wf.x, 0.76) * step(0.3, wf.y) * step(wf.y, 0.8), lit = step(0.62, rh(wi.x * 7.0 + k * 9.0 + wi.y * 31.0));
      vec3 wc = mix(vec3(0.86, 0.80, 0.70), mix(vec3(0.80, 0.62, 0.50), vec3(0.66, 0.72, 0.78), step(0.5, rh(k * 3.1))), step(0.35, rh(k * 5.7)));
      vec3 bd = wc * (f < 0.55 ? 0.92 : 0.74) * (1.0 - 0.30 * win), bn = vec3(0.022, 0.026, 0.042) + win * lit * vec3(0.95, 0.66, 0.30);
      c = mix(mix(bn, bd, uDay), mix(vec3(0.05, 0.06, 0.1), vec3(0.78, 0.88, 0.95), uDay), i == 0 ? 0.55 : 0.18);
    }
  }
  float tr = -0.012 + 0.022 * abs(sin(a * 23.0)) + 0.012 * abs(sin(a * 41.0 + 2.0));
  if (e < tr) c = mix(vec3(0.015, 0.025, 0.022), mix(vec3(0.24, 0.42, 0.20), vec3(0.36, 0.52, 0.27), abs(sin(a * 31.0))), uDay);
  if (e < -0.035) c = mix(vec3(0.03, 0.032, 0.04), vec3(0.56, 0.57, 0.56), uDay);
  return c * mix(0.9, 1.32, uDay);
}
`;
const FB = /* glsl */`
{
  vec3 V = normalize(vLoc - uCamL); vec3 nn = normalize(vNL);
  float hgt = vLoc.y - uStorey.x;
  vec4 tx = texture(uArr, vUvL);
  vec3 base = vTint.rgb * vTint.rgb * tx.rgb;
  float kd = vGK.y; float glow = vTint.a;
  // הפסקת חשמל: בחדרים שברשימה האור כבר חזר (R.power(true, 'חדר'))
  float pw = uPow; if (uLitN > 0) { vec2 q = vLoc.xz + nn.xz * 0.12; for (int i = 0; i < 16; i++) { if (i >= uLitN) break; vec4 r = uLit[i]; if (q.x > r.x && q.x < r.z && q.y > r.y && q.y < r.w) pw = 1.0; } }
  if ((kd > 0.5 && kd < 1.5) || kd > 4.5) {
    if (uViewN < -0.5) discard; // העיר עצמה כבר מצוירת מאחור (render · drawLive)
    vec3 o; bool real = cityView(V, o); if (!real) o = outdoors(V) * 0.72;
    float gl = (1.0 - smoothstep(0.0, 0.35, abs(fract((vLoc.x + vLoc.z) * 0.22 + vLoc.y * 0.12) - 0.5))) * 0.05;
    diffuseColor.rgb = o + gl * uDay * step(kd, 1.5) * (real ? 0.3 : 0.72);
  } else {
    vec2 luv = (vLoc.xz + nn.xz * 0.24 - uLRect.xy) * uLRect.zw;
    vec4 L = texture(uLight, luv);
    float upw = max(nn.y, 0.0), dnw = max(-nn.y, 0.0), sidew = 1.0 - upw - dnw;
    float shade = upw + sidew * (0.93 + 0.12 * nn.x - 0.10 * nn.z) + dnw * 0.66;
    float lamp = L.r * L.r * 1.6, day = L.g * L.g * 1.25 * uDay;
    float ground = step(hgt, 0.06) * step(0.5, upw);
    float ao = vGK.x * mix(1.0, L.b, ground);
    ao *= mix(1.0, (0.60 + 0.40 * smoothstep(0.0, 1.5, hgt)) * (1.0 - 0.24 * smoothstep(uStorey.y - 0.75, uStorey.y, hgt)), sidew);
    vec3 li = mix(vec3(0.55, 0.75, 1.0) * 0.13, uLamp, pw) * lamp * shade + vec3(0.095, 0.092, 0.092) * (0.35 + 0.65 * pw) + uSun * day * (0.65 + 0.35 * shade);
    vec3 c = base * li * ao;
    float gls = aGloss;
    if (gls > 0.02) {
      if (upw > 0.5 && ground > 0.5) {
        float vy = max(-V.y, 0.03);
        vec2 hit = vLoc.xz + V.xz / vy * (uStorey.y - hgt);
        float dist = length(hit - vLoc.xz);
        float lm = texture(uLight, (hit - uLRect.xy) * uLRect.zw, 2.3 + dist * 0.1).a * (1.0 - smoothstep(7.0, 26.0, dist));
        float fr = 0.05 + 0.75 * pow(1.0 - vy, 4.0);
        c = mix(c, c * 0.72 + uLamp * lamp * 0.24, fr * gls);
        c += uLamp * pw * lm * gls * (0.17 + fr * 1.5) * ao;
      } else {
        vec3 R = reflect(V, nn);
        float sp = smoothstep(0.72, 1.0, R.y) * lamp;
        c += uLamp * sp * gls * 0.30 * (0.5 + 0.5 * ao);
      }
    }
    if (kd > 1.5 && kd < 2.5) glow *= mix(0.12, 1.0, uAlarm * step(0.5, fract(uTimeR * 1.6)));
    if (kd > 3.5) glow *= mix(0.02, 1.0, pw); else if (kd > 2.5) glow *= 0.86 + 0.14 * sin(uTimeR * 13.0 + vLoc.x * 9.0);
    c = mix(c, base * 1.55, glow);
    c = mix(c, c * vec3(1.35, 0.42, 0.36), uAlarm * (0.35 + 0.35 * sin(uTimeR * 6.5)));
    diffuseColor.rgb = c;
  }
  diffuseColor.rgb *= uExp;
}
`;
/** חומר לקומה אחת: U — המשותפים של המבנה, S — {uLight, uLRect, uStorey} של הקומה. תוכנית שיידר אחת לכולם */
export function createRoomMaterial(U, S) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.fog = false; mat.name = 'rooms';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, S, { uArr: { value: ARR } });
    sh.vertexShader = VH + 'varying float aGloss;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vec4 rp = vec4(position, 1.0); vec3 rn = normal;
  #ifdef USE_INSTANCING
  rp = instanceMatrix * rp; rn = mat3(instanceMatrix) * rn;
  #endif
  vLoc = (uBInv * (modelMatrix * rp)).xyz; vNL = mat3(uBInv) * (mat3(modelMatrix) * rn);
  vUvL = vec3(aUv, floor(aMat.x * 255.0 + 0.5)); vTint = aTint; vTint.a = aMat.z; vGK = vec2(aTint.a, floor(aMat.w * 255.0 + 0.5)); aGloss = aMat.y;
  #ifdef USE_INSTANCING_COLOR
  vTint.rgb *= instanceColor.rgb;
  #endif`);
    sh.fragmentShader = FH + 'varying float aGloss;\n' + sh.fragmentShader.replace('#include <color_fragment>', FB);
    sh.fragmentShader = sh.fragmentShader.replace('float gls = aGloss;', 'float gls = aGloss;');
    // הקטעים של three שמוסיפים את צבע המופע — אצלנו זה כבר ב-vTint
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_pars_fragment>', '');
    sh.vertexShader = sh.vertexShader.replace('#include <color_pars_vertex>', '').replace('#include <color_vertex>', '');
    patchOccluder(sh);
  };
  mat.customProgramCacheKey = () => 'rooms-10' + OCC_KEY;
  return mat;
}
void OCC_UNIFORMS;

/** זכוכית (מחיצות, דלתות הזזה): שקופה, עם ברק לפי זווית */
export function createGlassMaterial(U) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xbfe2ee, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  mat.fog = false; mat.name = 'rooms-glass';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vGw; varying vec3 vGn;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 gp = vec4(transformed, 1.0); vec3 gn = normal;
  #ifdef USE_INSTANCING
  gp = instanceMatrix * gp; gn = mat3(instanceMatrix) * gn;
  #endif
  vGw = (modelMatrix * gp).xyz; vGn = mat3(modelMatrix) * gn;`);
    sh.fragmentShader = 'uniform float uExp;\nvarying vec3 vGw; varying vec3 vGn;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
  float gf = pow(1.0 - abs(dot(normalize(vGw - cameraPosition), normalize(vGn))), 3.0);
  float gs = smoothstep(0.42, 0.5, fract((vGw.x + vGw.z) * 0.35 + vGw.y * 0.35)) * (1.0 - smoothstep(0.52, 0.62, fract((vGw.x + vGw.z) * 0.35 + vGw.y * 0.35)));
  diffuseColor.a = opacity + gf * 0.45 + gs * 0.05; diffuseColor.rgb *= uExp * 0.85;`);
  };
  mat.customProgramCacheKey = () => 'rooms-glass-1';
  return mat;
}

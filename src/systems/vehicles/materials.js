// כלי רכב — החומרים: צבע מבריק (Physical: clearcoat, נצנוץ מתכתי, מכות ונזק בשיידר), זכוכית כהה, פרטים (מתכתיות/חספוס לכל קודקוד),
// פנסים (עוצמה לכל קבוצת אור), הבזקים (glow — אדיטיבי). מפת סביבה: של render אם יש, אחרת שמיים פשוטים משלנו (PMREM).
import * as THREE from 'three';
import { LG, LIGHT_COLORS } from './mesh_car.js';
import { plateAtlas, plateCell, PLATE_CELL } from './plates.js';
import { LOOK } from './geo.js';
import { vehicleHook } from './look.js';

export const MAX_DENTS = 4;

// טקסטורת נצנוץ (נורמלים אקראיים קטנים) — Canvas בזמן ריצה
let flakeTex = null;
function flakes() {
  if (flakeTex) return flakeTex;
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N);
  let s = 12345;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < N * N; i++) {
    const a = rnd() * Math.PI * 2, r = Math.pow(rnd(), 3) * 0.55;
    img.data[i * 4] = 128 + Math.cos(a) * r * 127;
    img.data[i * 4 + 1] = 128 + Math.sin(a) * r * 127;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  flakeTex = new THREE.CanvasTexture(cv);
  flakeTex.wrapS = flakeTex.wrapT = THREE.RepeatWrapping;
  flakeTex.colorSpace = THREE.NoColorSpace;
  flakeTex.anisotropy = 4;
  return flakeTex;
}

// מפת סביבה משלנו: כיפה עם מעבר צבע, שמש, ו"חלונות" בהירים באופק לברק על הצבע
let ownEnv = null;
export function fallbackEnv(renderer) {
  if (ownEnv || !renderer) return ownEnv;
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const cols = [];
  const p = geo.attributes.position;
  const top = new THREE.Color('#4a90d9'), hor = new THREE.Color('#dcecf5'), gnd = new THREE.Color('#5d5a54'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 4));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.2, 7) }));
  sun.position.set(25, 30, 20);
  scene.add(sun);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.4), side: THREE.DoubleSide }));
    m.position.set(Math.cos(a) * 45, 9, Math.sin(a) * 45);
    m.lookAt(0, 9, 0);
    scene.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  ownEnv = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return ownEnv;
}

// ---- דלת נפתחת בשיידר: קודקודים עם aDoor (1 שמאל, 2 ימין) מסתובבים סביב ציר אנכי בקצה הקדמי ----
// uDoor = (z הציר, |x| הציר, זווית שמאל, זווית ימין)
const DOOR_N = `#include <beginnormal_vertex>
  if (aDoor > 0.5 && aDoor < 2.5) { float dsg = aDoor < 1.5 ? -1.0 : 1.0; float da = (aDoor < 1.5 ? uDoor.z : uDoor.w) * dsg; float dc = cos(da), dn = sin(da);
    objectNormal = vec3(objectNormal.x * dc + objectNormal.z * dn, objectNormal.y, -objectNormal.x * dn + objectNormal.z * dc); }`;
const DOOR_P = `
  if (aDoor > 0.5 && aDoor < 2.5) { float dsg = aDoor < 1.5 ? -1.0 : 1.0; float da = (aDoor < 1.5 ? uDoor.z : uDoor.w) * dsg; float dc = cos(da), dn = sin(da);
    vec3 pv = vec3(dsg * uDoor.y, 0.0, uDoor.x); vec3 dq = transformed - pv;
    transformed = pv + vec3(dq.x * dc + dq.z * dn, dq.y, -dq.x * dn + dq.z * dc); }`;
const DOOR_DECL = 'attribute float aDoor;\nuniform vec4 uDoor;\n';

// ---- צבע הרכב ----
// סוג הצבע לפי הדגם: m — מתכתיות, r — חספוס שכבת הבסיס, f — עוצמת הנצנוץ (flakes), cr — חספוס הלכה (clearcoat)
const PAINT_DEF = { m: 0.4, r: 0.3, f: 0.2, cr: 0.03 };
const PAINT_BY = {
  // מתכתי עמוק, לכה כמו מראה
  sport: { m: 0.6, r: 0.26, f: 0.26, cr: 0.015 }, wedge: { m: 0.55, r: 0.24, f: 0.24, cr: 0.015 }, comet: { m: 0.62, r: 0.24, f: 0.26, cr: 0.015 },
  luxury: { m: 0.68, r: 0.24, f: 0.22, cr: 0.012 }, ev: { m: 0.5, r: 0.28, f: 0.2, cr: 0.02 },
  // ישנים/שטח — מט יותר, כמעט בלי נצנוץ
  jeep: { m: 0.12, r: 0.45, f: 0.06, cr: 0.1 }, oldpickup: { m: 0.08, r: 0.5, f: 0.04, cr: 0.16 }, pickup: { m: 0.3, r: 0.36, f: 0.14, cr: 0.05 },
  // צי (מונית, שירות, משאיות): צבע אחיד בלי מתכת, עדיין מבריק
  taxi: { m: 0.05, r: 0.36, f: 0.04, cr: 0.04 }, police: { m: 0.05, r: 0.36, f: 0.04, cr: 0.04 }, ambulance: { m: 0.03, r: 0.36, f: 0.03, cr: 0.04 },
  firetruck: { m: 0.05, r: 0.34, f: 0.04, cr: 0.04 }, bus: { m: 0.04, r: 0.4, f: 0.03, cr: 0.06 }, truck: { m: 0.06, r: 0.42, f: 0.04, cr: 0.07 }, tow: { m: 0.06, r: 0.42, f: 0.04, cr: 0.07 },
  // סירות: ג'לקוט מבריק
  motorboat: { m: 0.04, r: 0.3, f: 0.03, cr: 0.025 }, yacht: { m: 0.04, r: 0.28, f: 0.02, cr: 0.02 }, fishboat: { m: 0.03, r: 0.45, f: 0.02, cr: 0.1 },
};
// "רצפה" לילית (בשיידר): index.js מוריד את envMapIntensity בלילה ל-0.12 — מזה גוזרים nf (0 ביום, 1 בלילה):
// מגבירים את ההשתקפות של שמי הלילה, מוסיפים אור סביבה כחלחל חלש, ונקודות אור (פנסי רחוב/חלונות) בלכה.
const NIGHT_FRAG = `
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  {
    float nf = clamp((0.62 - envMapIntensity) / 0.45, 0.0, 1.0);
    radiance *= 1.0 + 3.0 * nf;
    iblIrradiance += vec3(0.16, 0.2, 0.32) * nf;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance *= 1.0 + 2.6 * nf;
      vec3 rW = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix);
      float az = atan(rW.z, rW.x), el = rW.y;
      // פנסי רחוב: טבעת נקודות חמות מעט מעל האופק; אורות העיר הרחוקים — פס דק באופק
      float lamp = pow(max(0.0, cos(az * 6.0)), 140.0) * smoothstep(0.05, 0.16, el) * smoothstep(0.42, 0.24, el);
      float city = pow(max(0.0, cos(az * 23.0 + 1.7)), 30.0) * smoothstep(-0.04, 0.02, el) * smoothstep(0.1, 0.03, el);
      clearcoatRadiance += (vec3(1.0, 0.78, 0.5) * lamp * 3.5 + vec3(0.9, 0.85, 1.0) * city * 0.7) * nf;
    #endif
  }
  #endif`;
export function paintMaterial(color, env, type) {
  const P = PAINT_BY[type] || PAINT_DEF;
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: P.m, roughness: P.r, clearcoat: 1, clearcoatRoughness: P.cr,
    envMap: env || null, envMapIntensity: 1, normalMap: flakes(), normalScale: new THREE.Vector2(P.f, P.f),
  });
  const dentP = [], dentD = [];
  for (let i = 0; i < MAX_DENTS; i++) { dentP.push(new THREE.Vector4(0, 0, 0, 0)); dentD.push(new THREE.Vector4(0, 0, 0, 0)); }
  // uOcc — הנהג (קודקודים עם aDoor = 3) מוצג (1) או מוסתר (0); נקבע ב-look.js לפני כל ציור
  const U = { uDentP: { value: dentP }, uDentD: { value: dentD }, uWear: { value: 0 }, uDoor: { value: new THREE.Vector4(0, 0, 0, 0) }, uOcc: { value: 1 } };
  m.userData.U = U;
  const lk = LOOK.get(type);
  m.userData.seat = lk && lk.seat ? lk.seat : null;
  m.onBeforeRender = (r, scene, camera, g, obj) => vehicleHook(m, scene, camera, obj);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = DOOR_DECL + `attribute vec4 aPaint;\nvarying vec4 vPaint;\nvarying float vDent;\nuniform vec4 uDentP[${MAX_DENTS}];\nuniform vec4 uDentD[${MAX_DENTS}];\nuniform float uOcc;\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', DOOR_N)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${DOOR_P}
        if (aDoor > 2.5 && uOcc < 0.5) transformed = vec3(0.0, -50.0, 0.0);
        vPaint = aPaint; vDent = 0.0;
        for (int i = 0; i < ${MAX_DENTS}; i++) {
          float rr = uDentD[i].w;
          if (rr > 0.0) {
            float dd = distance(position, uDentP[i].xyz);
            float f = 1.0 - smoothstep(0.0, rr, dd);
            transformed += uDentD[i].xyz * (uDentP[i].w * f * f);
            vDent = max(vDent, f * min(1.0, uDentP[i].w * 8.0));
          }
        }`);
    sh.fragmentShader = 'varying vec4 vPaint;\nvarying float vDent;\nuniform float uWear;\n' + sh.fragmentShader
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( mix(vPaint.rgb, diffuse, vPaint.a), opacity );
        float scuff = clamp(vDent * 0.85 + uWear * 0.35, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.055, 0.05), scuff * 0.7);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.85, scuff);')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + NIGHT_FRAG);
  };
  m.customProgramCacheKey = () => 'tc3d-paint';
  return m;
}

// ---- פרטים: צבע לקודקוד + מתכתיות/חספוס ----
// o.frag — אחרי emissivemap; o.color — אחרי color_fragment; o.night — רצפה לילית; o.plate — UV ללוחיות
function mrInject(m, o = {}) {
  m.onBeforeCompile = (sh) => {
    if (m.userData.U) Object.assign(sh.uniforms, m.userData.U);
    const pv = o.plate ? 'varying vec2 vPUv;\n' : '';
    sh.vertexShader = 'attribute vec2 aMR;\nattribute float aGrp;\nvarying vec2 vMR;\nvarying float vGrp;\n' + pv + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMR = aMR; vGrp = aGrp;' + (o.plate ? ' vPUv = uv;' : ''));
    let fs = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vMR.y;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vMR.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.frag || ''));
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.night) fs = fs.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + NIGHT_DETAIL);
    sh.fragmentShader = 'varying vec2 vMR;\nvarying float vGrp;\n' + pv + (m.userData.U ? 'uniform float uL[8];\nuniform vec3 uLC[8];\n' : '') + (o.plate ? 'uniform sampler2D uPlateTex;\nuniform vec4 uPlate;\n' : '') + fs;
  };
}
// כמו NIGHT_FRAG, בלי הלכה: הפרטים (כרום, גלגלים) לא נבלעים בשחור בלילה
const NIGHT_DETAIL = `
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance *= 1.0 + 2.0 * clamp((0.62 - envMapIntensity) / 0.45, 0.0, 1.0);
    iblIrradiance += vec3(0.1, 0.13, 0.2) * clamp((0.62 - envMapIntensity) / 0.45, 0.0, 1.0);
  #endif`;

const shared = {};
export function detailMaterial(env) {
  if (!shared.detail) {
    shared.detail = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMap: env || null });
    mrInject(shared.detail, { night: true });
    shared.detail.customProgramCacheKey = () => 'tc3d-detail';
  }
  return shared.detail;
}
// זכוכית כהה — לכל רכב (בגלל הדלת הנפתחת); אותה תוכנית שיידר לכולם
const glassAll = new Set();
export function glassMaterial(env) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x0f161d, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env || null, envMapIntensity: 1.4 });
  const U = { uDoor: { value: new THREE.Vector4(0, 0, 0, 0) } };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = DOOR_DECL + sh.vertexShader.replace('#include <beginnormal_vertex>', DOOR_N).replace('#include <begin_vertex>', '#include <begin_vertex>' + DOOR_P);
    // בלילה: השתקפות שמי הלילה בשמשות (לא חור שחור)
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + NIGHT_DETAIL);
  };
  m.customProgramCacheKey = () => 'tc3d-glass';
  glassAll.add(m);
  const d = m.dispose.bind(m);
  m.dispose = () => { glassAll.delete(m); d(); };
  return m;
}
export function setEnv(env) {
  if (shared.detail && shared.detail.envMap !== env) { shared.detail.envMap = env; shared.detail.needsUpdate = true; }
  for (const m of glassAll) if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; }
}
export function sharedEnvIntensity(k) {
  if (shared.detail) shared.detail.envMapIntensity = k;
  for (const m of glassAll) m.envMapIntensity = 1.4 * k;
}

// ---- פנסים: עוצמה לכל קבוצה ----
// הלוחיות (קבוצות 8/9) באותה רשת: צבע מהאטלס, התא לפי plateSeed (מזהה הרכב/הלוחית). האחורית מוארת כשהפנסים דולקים.
const LIGHT_EMIT = `int gi = int(vGrp + 0.5);
  if (gi < 8) {
    // עדשה דולקת: ליבה כמעט לבנה (bloom) והצבע סביבה; כבויה — רק הצבע של העדשה
    vec3 lc = uLC[gi] * uL[gi];
    totalEmissiveRadiance += lc + vec3(max(lc.r, max(lc.g, lc.b))) * 0.22 * smoothstep(0.6, 1.2, uL[gi]);
  } else if (gi == 9) totalEmissiveRadiance += diffuseColor.rgb * 0.55 * smoothstep(0.5, 1.0, uL[0]);`;
// הדגימה מחוץ ל-if (נגזרות המיפמאפ); 4 פיקסלים שוליים בתוך תא של 256×64
const PLATE_COLOR = `{
    vec2 pIn = vec2(4.0 / 256.0, 4.0 / 64.0);
    vec3 pt = texture2D(uPlateTex, uPlate.xy + (pIn + clamp(vPUv, 0.0, 1.0) * (1.0 - 2.0 * pIn)) * uPlate.zw).rgb;
    diffuseColor.rgb = mix(diffuseColor.rgb, pt, step(7.5, vGrp));
  }`;
export function lightMaterial(env, plateSeed) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMap: env || null });
  const L = new Array(8).fill(0);
  const LC = LIGHT_COLORS.map((c) => new THREE.Color(c).multiplyScalar(3.2));
  const cell = plateCell(plateSeed);
  m.userData.U = { uL: { value: L }, uLC: { value: LC }, uPlateTex: { value: plateAtlas() }, uPlate: { value: new THREE.Vector4(cell.x, cell.y, PLATE_CELL.x, PLATE_CELL.y) } };
  mrInject(m, { frag: LIGHT_EMIT, color: PLATE_COLOR, plate: true });
  m.customProgramCacheKey = () => 'tc3d-lights';
  return m;
}

// ---- הבזקים ----
const GLOW_VS = `
attribute vec2 aCorner; attribute float aGrp; attribute float aSize; attribute vec3 aCol; attribute float aFlat; attribute vec3 aDir;
uniform float uL[8]; uniform float uBeam;
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  int gi = int(aGrp + 0.5);
  float I = uL[gi];
  vCol = aCol; vUv = aCorner; vFlat = aFlat; vI = I;
  if (aFlat > 0.5 && aFlat < 1.5) {
    vI = I * uBeam;
    vec3 side = normalize(vec3(-aDir.z, 0.0, aDir.x));
    vec3 p = position + aDir * aCorner.y + side * aCorner.x * aSize * (0.25 + 1.1 * aCorner.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    if (vI < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    #include <logdepthbuf_vertex>
    return;
  }
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 nV = normalize(normalMatrix * aDir);
  vec3 toCam = normalize(-mv.xyz);
  float facing = aFlat > 1.5 ? 1.0 : smoothstep(-0.05, 0.6, dot(nV, toCam));
  vI = I * facing;
  float dist = length(mv.xyz);
  mv.xyz += toCam * 0.25;
  float s = aSize * 0.72 * (0.55 + 0.45 * min(I, 1.5)) * (1.0 + dist * 0.012);
  mv.xy += aCorner * s;
  gl_Position = projectionMatrix * mv;
  if (vI < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const GLOW_FS = `
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
uniform float uNight;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float f;
  if (vFlat > 0.5 && vFlat < 1.5) {
    float along = vUv.y; float across = abs(vUv.x);
    f = pow(1.0 - along, 1.6) * smoothstep(1.0, 0.2, across) * smoothstep(0.0, 0.12, along) * 0.2;
  } else {
    float r2 = dot(vUv, vUv);
    f = (exp(-r2 * 10.0) * 0.6 + exp(-r2 * 3.0) * 0.1) * clamp(1.0 - r2, 0.0, 1.0);
    f *= (0.35 + 0.65 * uNight);
  }
  gl_FragColor = vec4(vCol * vI * f, 1.0);
}`;
export function glowMaterial(lightU) {
  return new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS,
    uniforms: { uL: lightU.uL, uBeam: { value: 0 }, uNight: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
}

export { LG };

// ---- להבת ניטרו: אדיטיבי, צבעים מעל 1 כדי שה-bloom יתפוס; חומר אחד משותף לכל הרכבים (uT — הזמן) ----
const FLAME_VS = `
attribute float aT; attribute float aL;
uniform float uT;
varying float vT; varying float vL; varying float vF;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vT = aT; vL = aL;
  vec3 p = position;
  float w = sin(uT * 47.0 + aT * 9.0 + aL * 2.0) * 0.012 + sin(uT * 31.0 - aT * 13.0) * 0.008;
  p.x += w * aT; p.y += w * aT * 0.7;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vF = 1.0;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const FLAME_FS = `
uniform float uT;
varying float vT; varying float vL; varying float vF;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float fl = 0.82 + 0.18 * sin(uT * 61.0 + vT * 17.0);
  float a = pow(1.0 - vT, 1.4) * smoothstep(0.0, 0.08, vT + 0.04) * fl;
  // ליבה כחולה־לבנה בפתח, חיצוני כתום שנעשה סגלגל בקצה
  vec3 outer = mix(vec3(2.2, 0.85, 0.22), vec3(0.9, 0.25, 0.5), smoothstep(0.3, 1.0, vT));
  vec3 core = mix(vec3(1.3, 1.8, 3.2), vec3(1.8, 1.0, 0.5), vT);
  vec3 c = vL > 0.5 ? core : outer;
  gl_FragColor = vec4(c * a * (vL > 0.5 ? 0.55 : 0.32), 1.0);
}`;
let flameMat = null;
export function flameMaterial() {
  if (flameMat) return flameMat;
  flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uT: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  return flameMat;
}

// חומר הקרקע — MeshLambertMaterial עם שיידר פרוצדורלי (בלי קובצי תמונה):
// דשא / דשא יבש / חורש (מקי) / אדמה / שדות / סלע לפי שיפוע / חול בחוף / קרקעית הים והנהר / ריצוף ואספלט,
// לפי הגובה, השיפוע, והמסכות של world.json (areas, רובעים, כבישים — masks.js). רעש בשיידר לגיוון בכל קנה מידה,
// ובליטות עדינות (נורמלים מרעש) שנראות בשמש נמוכה. הצבעים — מתנ"ך העיצוב (PLAN.md 15.1).
import * as THREE from 'three';
import { NA, NB, NC, RURAL } from './masks.js';

const C = (hex) => new THREE.Color(hex);

export const GROUND_COLORS = {
  grass: '#7AA552', grassDeep: '#56803B', dry: '#CDB677', dryDeep: '#B09A60', maquis: '#4C6436', dirt: '#8C7656',
  rock: '#A39888', rockDark: '#7A7166', sand: '#E8D5A9', sandWet: '#B9A276', floorSea: '#C9B68C', floorDeep: '#5F7570',
  seagrass: '#4A5A3A', mud: '#6A6146', stone: '#D9C7A3', asphalt: '#3A3D41', lawn: '#74A44C', lawn2: '#88B65E',
  wheat: '#CFAE62', crop: '#7E9D4B', plough: '#8E7052', stubble: '#B9A06A', line: '#EDEDE6',
};

function dataTex(data, N) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapNearestFilter; // דגימה ביליניארית אחת (לא טרילינארית) — חצי מהעלות
  t.generateMipmaps = true;
  t.anisotropy = 1; // המסכות חלקות; סינון אניזוטרופי יקר (במיוחד בלי GPU)
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// טקסטורת רעש (נוצרת בקוד, 256², מחזורית): 4 רעשים בלתי תלויים ב-RGBA, כל אחד שתי אוקטבות של value noise חלק.
// דגימה אחת עם סינון ליניארי ומיפמפים — זול בהרבה מחישוב hash בשיידר, ובלי הבהוב במרחק.
// הטקסטורה השנייה: גובה + נגזרות (לבליטות).
const NT = 256, CELLS = 64;
function noiseField(seed, cells) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const out = new Float32Array(NT * NT), k = cells / NT;
  for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
    const x = i * k, y = j * k, xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const v = (xx, yy) => g[((yy % cells) + cells) % cells * cells + (((xx % cells) + cells) % cells)];
    const a0 = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * fx, a1 = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * fx;
    out[j * NT + i] = a0 + (a1 - a0) * fy;
  }
  return out;
}
function noiseTextures() {
  const d = new Uint8Array(NT * NT * 4), b = new Uint8Array(NT * NT * 4);
  for (let c = 0; c < 4; c++) {
    const lo = noiseField(101 + c * 17, CELLS), hi = noiseField(907 + c * 31, CELLS * 2);
    for (let i = 0; i < NT * NT; i++) d[i * 4 + c] = Math.round(255 * (lo[i] * 0.7 + hi[i] * 0.3));
  }
  const h = noiseField(4242, CELLS), h2 = noiseField(777, CELLS * 2);
  const H = (i, j) => { const k = ((j + NT) % NT) * NT + ((i + NT) % NT); return h[k] * 0.7 + h2[k] * 0.3; };
  for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
    const k = (j * NT + i) * 4;
    // נגזרות ביחידות "תא רעש" (CELLS/NT תאים לטקסל)
    const dx = (H(i + 1, j) - H(i - 1, j)) * (NT / CELLS) / 2, dz = (H(i, j + 1) - H(i, j - 1)) * (NT / CELLS) / 2;
    b[k] = Math.round(255 * H(i, j)); b[k + 1] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dx * 0.5))); b[k + 2] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dz * 0.5))); b[k + 3] = 255;
  }
  const mk = (data) => {
    const t = new THREE.DataTexture(data, NT, NT, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter;
    t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  return { noise: mk(d), bump: mk(b) };
}

const NOISE_GLSL = /* glsl */ `
float tcHash(vec2 p) { p = mod(p, 509.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform sampler2D tNoise; uniform sampler2D tBumpN;
// p ביחידות "תא רעש" (כמו value noise רגיל): 64 תאים לכל מחזור של הטקסטורה
vec4 tcN4(vec2 p) { return texture2D(tNoise, p * (1.0 / 64.0)); }
float tcNoise(vec2 p) { return tcN4(p).r; }
// גובה + נגזרות לבליטות
vec3 tcNoiseD(vec2 p) { vec3 t = texture2D(tBumpN, p * (1.0 / 64.0)).rgb; return vec3(t.r, (t.gb - 0.5) * 2.0); }
`;

export function createGroundMaterial(masks) {
  const texA = masks ? dataTex(masks.texA, NA) : null;
  const texB = masks ? dataTex(masks.texB, NB) : null;
  const texC = masks ? dataTex(masks.texC, NC) : null;
  const nt = noiseTextures();
  let rw = new THREE.Vector4(-1, -1, -1, -1);
  if (masks && masks.runway) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of masks.runway) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    rw = new THREE.Vector4(x0, z0, x1, z1);
  }
  const uniforms = {
    tMaskA: { value: texA }, tMaskB: { value: texB }, tMaskC: { value: texC },
    uHasMask: { value: masks ? 1 : 0 },
    tNoise: { value: nt.noise }, tBumpN: { value: nt.bump },
    uRunway: { value: rw },
    uRural: { value: new THREE.Vector3(RURAL[0], RURAL[1] * 0.0, RURAL[2]) },
  };
  for (const [k, v] of Object.entries(GROUND_COLORS)) uniforms['c_' + k] = { value: C(v) };
  const mat = groundVariant(uniforms, false, false);
  mat.userData.uniforms = uniforms;
  // גרסה "קלה" (TC_LITE) לאריחים בפירוט בינוני: בלי פרטים קרובים (רעש עדין, בליטות, תלמים, מרצפות, סימוני מסלול)
  mat.userData.lite = groundVariant(uniforms, false, true);
  // גרסה לרשת המאוחדת של האריחים הרחוקים: aTile + uHide[66] — אריח שמצויר בפירוט גבוה "מתקפל" לנקודה
  // (0–63 — אריחי העיר, 64 — הטבעת החיצונית, 65 — האריחים המפורטים של low, אף פעם לא מוסתרים).
  // full = false — קלה (TC_LITE); full = true — כמו החומר המלא, והפרטים הקרובים דועכים עם המרחק עד לגרסה הקלה
  // (TC_FADE; מעבר ל-320 מ' — זהה לקלה) — ל-far ולרשת האחת של כל השטח באיכות low (סבב 4).
  // hide — מערך ההסתרה המשותף ({value: [...]}) או חדש
  mat.userData.merged = (full = false, hide = null) => groundVariant(uniforms, true, !full, hide);
  return mat;
}

function groundVariant(uniforms, merged, lite, sharedHide = null) {
  // Lambert (לא Standard): הקרקע מחוספסת ממילא, והחישוב זול בהרבה — הקרקע ממלאת את רוב המסך
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.name = merged ? (lite ? 'world-ground-far-lite' : 'world-ground-far') : lite ? 'world-ground-mid' : 'world-ground';
  if (lite) mat.defines = { TC_LITE: '' };
  else if (merged) mat.defines = { TC_FADE: '' };
  const hide = merged ? (sharedHide || { value: new Array(66).fill(0) }) : null;
  if (merged) mat.userData.hide = hide;
  mat.customProgramCacheKey = () => (merged ? (lite ? 'tc-ground-far-lite-2' : 'tc-ground-far-4') : lite ? 'tc-ground-mid-2' : 'tc-ground-2');
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (merged) shader.uniforms.uHide = hide;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTcWorld;\nvarying vec3 vTcNormal;' + (merged ? '\nattribute float aTile;\nuniform float uHide[66];' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (merged ? '\nif (uHide[int(aTile + 0.5)] > 0.5) transformed = vec3(0.0, -20000.0, 0.0);' : ''))
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTcWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTcNormal = normalize(mat3(modelMatrix) * objectNormal);');
    const decl = Object.keys(GROUND_COLORS).map((k) => `uniform vec3 c_${k};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTcWorld;
varying vec3 vTcNormal;
uniform sampler2D tMaskA; uniform sampler2D tMaskB; uniform sampler2D tMaskC;
uniform float uHasMask; uniform vec4 uRunway; uniform vec3 uRural;
${decl}
${NOISE_GLSL}
float tcRough;
float tcBump;
`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec3 wp = vTcWorld;
  vec3 wn = normalize(vTcNormal);
  float camD = length(cameraPosition - wp);
#ifdef TC_FADE
  // low (הרשת האחת של כל השטח — r6-gpu): הפרטים הקרובים (עוד דגימה של רעש) עד 200 מ' ולא 320
  float near = 1.0 - smoothstep(45.0, 200.0, camD);
#else
  float near = 1.0 - smoothstep(60.0, 320.0, camD);
#endif
  vec2 muv = wp.xz / 4000.0;
  vec2 ed = min(muv, 1.0 - muv) * 4000.0;
  float fadeIn = clamp(min(ed.x, ed.y) / 80.0 + 0.5, 0.0, 1.0) * uHasMask;
  vec4 mA = texture2D(tMaskA, muv) * fadeIn;
  vec4 mB = mix(vec4(uRural, 0.0), texture2D(tMaskB, muv), fadeIn);
  vec4 mC = uHasMask > 0.5 ? texture2D(tMaskC, clamp(muv, 0.0, 1.0)) : vec4(0.0);
  float h = wp.y;
  float slope = 1.0 - wn.y;
  float grad = sqrt(max(0.0, 1.0 / max(wn.y * wn.y, 1e-4) - 1.0)); // שיפוע במטר למטר
  vec4 nA = tcN4(wp.xz * 0.0022), nB = tcN4(wp.xz * 0.031 + 0.37), nS = tcN4(wp.xz * 0.011 + 0.61);
  float nMacro = nA.r;
  float nMeso = nB.r;
  float nMicro = 0.5, nFine = 0.5;
#ifndef TC_LITE
  if (near > 0.0) { vec4 nC = tcN4(wp.xz * 0.37); nMicro = mix(0.5, nC.g, near); nFine = mix(0.5, nC.b * 0.5 + nC.a * 0.5, near); }
#endif
  tcRough = 0.96; tcBump = 0.35;

  // דשא → דשא יבש לפי הרובע, הגובה והרעש הגדול
  float dry = clamp(mB.r + (h - 35.0) / 170.0 * 0.4 + (nMacro - 0.5) * 0.45, 0.0, 1.0);
  vec3 grass = mix(c_grassDeep, c_grass, clamp(nMeso * 0.65 + nMicro * 0.35, 0.0, 1.0));
  vec3 dryg = mix(c_dryDeep, c_dry, clamp(nMeso * 0.55 + nMicro * 0.45, 0.0, 1.0));
  vec3 col = mix(grass, dryg, smoothstep(0.32, 0.72, dry));
  // כתמי חורש כהים (מקי) באזורים יבשים — מרחוק נראים כמו שיחים
  float scrubN = nS.g * 0.65 + nMeso * 0.35;
  float scrub = smoothstep(0.52, 0.72, scrubN) * smoothstep(0.4, 0.8, dry) * (1.0 - mB.g);
  col = mix(col, c_maquis * (0.82 + 0.36 * nMicro), scrub * 0.8);
  // כתמי אדמה
  float dp = smoothstep(0.6, 0.82, nS.b * 0.7 + nMicro * 0.3);
  col = mix(col, c_dirt * (0.95 + 0.2 * nFine), dp * (0.2 + 0.25 * dry));

  // שדות (רובע כפרי): טלאים של חלקות, תלמים וגדרות חיות
  if (mB.g > 0.01) {
    float ca = 0.31, sa = sin(ca), cb = cos(ca);
    vec2 fp = vec2(cb * wp.x - sa * wp.z, sa * wp.x + cb * wp.z);
    vec2 sz = vec2(150.0, 95.0);
    vec2 cell = floor(fp / sz);
    float hs = tcHash(cell + 7.0);
    vec2 f = fract(fp / sz);
    vec3 crop = hs < 0.28 ? c_wheat : hs < 0.52 ? c_crop : hs < 0.72 ? c_plough : hs < 0.9 ? c_stubble : grass;
#ifdef TC_LITE
    float fur = 1.0;
#else
    float fur = 0.9 + 0.1 * sin((hs > 0.5 ? fp.x : fp.y) * 2.4) * near;
#endif
#ifdef TC_FADE
    fur = mix(1.0, fur, near);
#endif
    crop *= fur * (0.92 + 0.16 * tcHash(cell + 1.3)) * (0.94 + 0.12 * nMeso);
    float edgeD = min(min(f.x, 1.0 - f.x) * sz.x, min(f.y, 1.0 - f.y) * sz.y);
    // גבול החלקה (r6-gpu, דוח הבעלים s7: "מריחה אנכית כהה ושקופה למחצה" ליד שדה התעופה): עד עכשיו "גדר חיה" — פס
    // ירוק כהה ברוחב 4 מ', מצויר שטוח על הקרקע ונמשך עד הכביש; מהכביש, בזווית נמוכה, זה נראה כמו כתם כהה ומרוח.
    // עכשיו — שביל עפר דק ובהיר בין החלקות, והשדות עצמם לא מגיעים לשולי הכביש (שולי דשא לפי מסכת השוליים mB.a)
    float hedge = 1.0 - smoothstep(0.8, 2.0, edgeD);
    crop = mix(crop, mix(c_dirt, c_dry, 0.55) * (0.95 + 0.1 * nMeso), hedge * 0.5);
    col = mix(col, crop, mB.g * (1.0 - smoothstep(0.12, 0.22, grad)) * (1.0 - smoothstep(0.12, 0.45, mB.a)));
  }
  // בלאי עירוני ושולי הכבישים
  col = mix(col, mix(c_dirt, c_dry, 0.5) * (0.9 + 0.2 * nMicro), mB.b * 0.28 * smoothstep(0.35, 0.75, nMeso));
  col = mix(col, mix(c_dirt, dryg, 0.6) * (0.9 + 0.2 * nMicro), mB.a * 0.3);
  // מדשאות ופארקים: ירוק מושקה עם פסי כיסוח
  float stripe = step(0.5, fract((wp.x * 0.8 + wp.z * 0.6) / 7.0));
  vec3 lawnC = mix(c_lawn, c_lawn2, clamp(nMicro * 0.6 + stripe * 0.25 * near + nMeso * 0.2, 0.0, 1.0));
  col = mix(col, lawnC, mA.g);
  // גדות הנהר: ירוק יותר, בוץ ליד המים
  float rv = mC.g;
  col = mix(col, c_grassDeep, rv * 0.45 * (1.0 - mA.b));
  // סלע במדרונות, עם שכבות
  // סלע: צוקים (שיפוע חד) + מחשופים בגבעות היבשות (רעש, רק במדרון)
  float rk = smoothstep(0.42, 0.7, grad + (nMeso - 0.5) * 0.2 + (nMicro - 0.5) * 0.1);
  float outc = smoothstep(0.66, 0.8, nS.a * 0.75 + nMeso * 0.1 + nMicro * 0.15);
  rk = max(rk, outc * smoothstep(0.07, 0.18, grad) * smoothstep(0.55, 0.85, dry) * (1.0 - mB.g));
  vec3 rockC = mix(c_rockDark, c_rock, clamp(nMicro * 0.6 + nFine * 0.4, 0.0, 1.0)) * (0.88 + 0.22 * nMeso);
  rockC *= 0.93 + 0.07 * sin(h * 1.4 + nMeso * 5.0);
  col = mix(col, rockC, rk);
  tcBump = mix(tcBump, 1.0, rk);
  // חוף: חול נמוך ליד הים (והחול של areas)
  float coastL = 1.0 - smoothstep(0.5, 0.82, mC.r);
  float shoreW = coastL * (1.0 - smoothstep(0.9, 2.0, h + (nMeso - 0.5) * 0.9)) * (1.0 - rv);
  shoreW = max(shoreW * (1.0 - rk), mA.r);
  vec3 sandC = c_sand * (0.95 + 0.07 * nMicro) * (0.97 + 0.05 * nFine);
  // החוף (r6-gpu, דוח הבעלים s2: "משטח כהה, גדול ושטוח") — בלי דגימות נוספות: גוונים גדולים (nMeso), אדוות רוח
  // קרובות, קו סחף (אצות וצדפים) בגובה הגאות, ונקודות קטנות מקרוב
  sandC *= 0.92 + 0.14 * nMeso;
  float tcNearS = 1.0 - smoothstep(25.0, 140.0, camD);
  float tcRip = sin(dot(wp.xz, vec2(0.83, 0.56)) * 2.6 + nMeso * 9.0 + nMacro * 4.0);
  sandC *= 1.0 + tcRip * 0.035 * tcNearS;
  float tcWrack = smoothstep(0.45, 0.6, h) * (1.0 - smoothstep(0.65, 0.85, h)) * smoothstep(0.4, 0.7, nB.g);
  sandC = mix(sandC, sandC * vec3(0.72, 0.68, 0.6), tcWrack * 0.6);
  { vec2 tcPc = fract(wp.xz * 3.0) - 0.5; // צדפים/חלוקים: נקודות עגולות קטנות בתאים של 33 ס"מ
    sandC *= 1.0 - step(0.992, tcHash(floor(wp.xz * 3.0))) * (1.0 - smoothstep(0.12, 0.22, length(tcPc))) * tcNearS * 0.3; }
  float wet = 1.0 - smoothstep(0.08, 0.5, h);
  sandC = mix(sandC, c_sandWet, wet * 0.85);
  col = mix(col, sandC, shoreW);
  tcRough = mix(tcRough, mix(0.9, 0.5, wet), shoreW);
  tcBump = mix(tcBump, 0.2, shoreW);
  // בוץ בשפת הנהר
  col = mix(col, c_mud * (0.9 + 0.2 * nMicro), rv * (1.0 - smoothstep(0.35, 1.3, h)));
  // מתחת למים: קרקעית חולית שמכהה עם העומק, כתמי פוסידוניה; בנהר — בוץ
  float under = 1.0 - smoothstep(-0.6, 0.05, h);
  float depth = max(0.0, -h);
  vec3 floorC = mix(c_floorSea, c_floorDeep, smoothstep(0.5, 16.0, depth));
  float pg = 0.0;
#ifndef TC_LITE
  if (under > 0.0) pg = smoothstep(0.55, 0.7, nB.g * 0.7 + nMicro * 0.3) * smoothstep(3.0, 7.0, depth);
#endif
#ifdef TC_FADE
  pg *= near;
#endif
  floorC = mix(floorC, c_seagrass, pg * 0.7);
  floorC = mix(floorC, c_mud * 0.8, rv);
  col = mix(col, floorC * (0.94 + 0.1 * nMicro), under);
  // ריצוף (כיכרות, אתרים) ואספלט/בטון (מסלולים, חניות, חצרות)
  float pvW = max(mA.b, mA.a);
  if (pvW > 0.01) {
#ifdef TC_LITE
    float grout = 0.0;
#else
    vec2 tg = abs(fract(wp.xz / 1.6) - 0.5);
    float grout = smoothstep(0.45, 0.49, max(tg.x, tg.y)) * near;
#endif
    vec3 stoneC = c_stone * (0.93 + 0.07 * nFine) * (0.97 + 0.06 * tcHash(floor(wp.xz / 1.6))) * (1.0 - grout * 0.14);
    vec3 asph = c_asphalt * (0.88 + 0.2 * nMicro) * (0.95 + 0.1 * nMeso);
    vec3 pv = mix(stoneC, asph, clamp(mA.a / max(pvW, 0.001), 0.0, 1.0));
    // סימוני המסלול
#ifndef TC_LITE
    if (wp.x > uRunway.x && wp.x < uRunway.z && wp.z > uRunway.y && wp.z < uRunway.w) {
      bool alongX = (uRunway.z - uRunway.x) > (uRunway.w - uRunway.y);
      float u = alongX ? wp.x - uRunway.x : wp.z - uRunway.y;
      float L = alongX ? uRunway.z - uRunway.x : uRunway.w - uRunway.y;
      float v = alongX ? wp.z - (uRunway.y + uRunway.w) * 0.5 : wp.x - (uRunway.x + uRunway.z) * 0.5;
      float W = (alongX ? uRunway.w - uRunway.y : uRunway.z - uRunway.x) * 0.5;
      float m = 0.0;
      m += step(abs(v), 0.45) * step(fract(u / 50.0), 0.6) * step(80.0, u) * step(u, L - 80.0);
      m += step(W - 2.5, abs(v)) * step(abs(v), W - 1.5);
      float thr = step(u, 40.0) + step(L - 40.0, u);
      m += thr * step(10.0, u) * step(u, L - 10.0) * step(fract(v / 3.6), 0.5) * step(abs(v), W - 4.0);
#ifdef TC_FADE
      m *= near;
#endif
      pv = mix(pv, c_line, clamp(m, 0.0, 1.0) * 0.85);
    }
#endif
    col = mix(col, pv, pvW);
    tcRough = mix(tcRough, 0.85, pvW);
    tcBump = mix(tcBump, 0.08, pvW);
  }
  diffuseColor.rgb *= col;
}
`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tcRough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
// הבליטות — לא בגרסה הקלה, ולא ב-TC_FADE: ב-medium/high זו רק הטבעת הרחוקה (שם k = 0 ממילא), וב-low (הרשת האחת של
// כל השטח) — דגימת טקסטורה ונרמול פחות בכל פיקסל של קרקע עד 220 מ' (r6-gpu, ‏HD 620)
#if !defined( TC_LITE ) && !defined( TC_FADE )
{
  vec3 wp = vTcWorld;
  float camD = length(cameraPosition - wp);
  float k = tcBump * (1.0 - smoothstep(25.0, 220.0, camD));
  if (k > 0.001) {
    vec2 q = wp.xz;
    vec2 g = tcNoiseD(q * 1.6).yz * 1.2;
    vec3 wn = normalize(vTcNormal);
    vec3 pn = normalize(wn + vec3(-g.x, 0.0, -g.y) * 0.3 * k);
    normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
  }
}
#endif
`);
  };
  return mat;
}

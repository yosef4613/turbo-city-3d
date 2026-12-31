// הצמחייה: 11,128 העצים מ-props.trees (InstancedMesh לכל סוג ולכל רמת פירוט + billboard אחד לכל העצים הרחוקים),
// שיחים וקנים (נוצרים דטרמיניסטית בבלוקים של 128 מ' לפי המסכות), ודשא קרוב (בלוקים של 32 מ' סביב המצלמה).
// הכול נבנה בקוד. ה-billboard — "צילום" של העץ הקרוב לאטלס (render target) בזמן הטעינה, בלי קובצי תמונה.
// low (סבב 4): כל הצמחייה הקרובה (עצים מכל הסוגים, שיחים, קנים) — InstancedMesh אחד ב"שליפת קודקודים" (ראו pull),
// כך שבראשי: קריאה אחת לקרובים + אחת ל-billboard; בצל: קריאה אחת. רשת ריקה (count = 0) — מוסתרת (בלי קריאה ריקה).
import { NORTH, inNorth, northRoad } from '../../shared/north.js';
import { flightView as FV } from '../../shared/flight_view.js';
import * as THREE from 'three';
import { SEASON_U, SEASON_DECL, SNOW_GLSL, LOOK } from '../../shared/season.js'; // r8-seasons
import { heightAt, isWater } from '../../shared/terrain.js';
import { TREE_TYPES, buildTreeGeometries, buildBushGeometry, buildReedGeometry, buildGrassGeometry, createLeafAtlas } from './trees.js';
import { siteShrubs } from '../../shared/homesite.js';
import { DECOR_KINDS, buildDecorGeometries, createDecor } from './decor.js';

const MAP = 4000;
// מחוץ לעולם: מעבר לקצוות, חוץ מהצפון (r8-north)
export const offMap = (x, z, p) => x < p || x > MAP - p || z > MAP - p || (z < p && !inNorth(x, z, 0) && !(z >= 0 && z < p && inNorth(x, -1)));
const northBlock = (x, z, S) => x + S > NORTH.x0 && x < NORTH.x1 && z + S > NORTH.z0;
const hash = (a, b, s = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// הגובה של רשת השטח כמו שהיא מצוירת קרוב (terrain_tiles: ‏500 מ' / segs קטעים, אלכסון מתחלף, שקיעה מתחת לכביש) — ולא heightAt:
// ברשת הגסה של low ההפרש מגיע לעשרות ס"מ, ודשא נמוך נעלם בתוך הקרקע או מרחף
export function meshHeight(x, z, segs, sink = 0, road = null) {
  const d = 500 / segs, i = Math.floor(x / d), j = Math.floor(z / d), fx = x / d - i, fz = z / d - j;
  const g = (a, b) => {
    const X = a * d, Z = b * d;
    let y = heightAt(X, Z);
    if (road && X >= 0 && Z >= 0 && X < MAP && Z < MAP && road[Math.floor((Z / MAP) * 2048) * 2048 + Math.floor((X / MAP) * 2048)]) y -= sink;
    else if (Z < 0 && sink && northRoad(X, Z)) y -= sink;
    return y;
  };
  if ((i + j) & 1) { // אלכסון 00–11
    const a = g(i, j), c = g(i + 1, j + 1);
    if (fz >= fx) { const b = g(i, j + 1); return a + (c - b) * fx + (b - a) * fz; }
    const b = g(i + 1, j); return a + (b - a) * fx + (c - b) * fz;
  }
  const b = g(i + 1, j), c = g(i, j + 1); // אלכסון 01–10
  if (fx + fz <= 1) { const a = g(i, j); return a + (b - a) * fx + (c - a) * fz; }
  const e = g(i + 1, j + 1); return e + (c - e) * (1 - fx) + (b - e) * (1 - fz);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// גוונים לכל סוג (מוכפלים בצבעי הקודקוד)
const TINT = { palm: [1, 1, 1], plane: [1, 1, 1], oak: [1, 1, 1], olive: [1, 1, 1], pine: [1, 1, 1], cypress: [1, 1, 1], ficus: [1, 1, 1], eucalyptus: [1, 1, 1] };

// רמות האיכות: מרחקים במטרים ומכסות
// r4-gfx-nature: ה-billboard נאפה מ-4 כיוונים, נראה כמו העץ הקרוב ונמס אליו — ולכן אין יותר רמה בינונית באף איכות (היא נשארה
// רק למקרה שאין billboard). מעבר לטווח הקרוב הצל הוא הכתם האפוי בקרקע (masks.addTreeShade). חוסך ב-high אלפי עצים × 3 מפות צל;
// decor — עצמי תפאורה טבעית (decor.js: סלעים, פרחים, גידולים, חוף); דשא תלת־ממדי — גם ב-low, רק סביב המצלמה.
const QUALITY = {
  high: { near: 150, mid: 0, far: 3200, nearCap: 380, shrubR: 220, shrubCap: 3000, decorR: 220, decorCap: 3200, grassR: 40, grassCap: 1300 },
  medium: { near: 105, mid: 0, far: 2400, nearCap: 220, shrubR: 180, shrubCap: 2000, decorR: 180, decorCap: 1800, grassR: 28, grassCap: 700 },
  // low (סבב 4, יעד 45 fps על HD 620): בלי רמת הביניים — אחרי העצים הקרובים (LOD0, עם צל) ישר ה-billboard
  // (קריאת ציור אחת לכל העצים הרחוקים); צל רק לעצים הקרובים (עד ~55 מ'), לא לשיחים
  low: { near: 54, mid: 0, far: 1500, nearCap: 72, shrubR: 100, shrubCap: 420, decorR: 110, decorCap: 420, grassR: 17, grassCap: 220, lowShadow: true, pull: true },
};
// מעבר "נמס" (dither) בין העץ הקרוב ל-billboard: רצועה של FADE מ', שנגמרת MARGIN מ' לפני גבול הרשימה (הרענון — כל 6 מ' של תנועה)
const FADE = 11, MARGIN = 7;
// הרצועה בשני חצאים: קודם ה-billboard מתמלא מאחורי העץ השלם, ורק אז העץ הקרוב נמס. כך אין רגע ששניהם חסרים
// (הצלליות שלהם לא זהות, ובהמסה משלימה נשארו חורים בכל עץ שעמד ברצועה)
const FADE_H = (FADE / 2).toFixed(1);
// medium/high: שיחים ותפאורה מטילים צל רק עד כאן, ורק במפת הצל הקרובה (perf_gpu.md: צל השיחים היה היקר ביותר בגבעות)
const SHRUB_SHADOW = 55;
// low: עצים מטילים צל עד כאן
const TREE_SHADOW = 42;

// אטלס העלים: R = בהירות, G = כיסוי. alpha שלא "נמס" במיפמפים רחוקים
// ערוץ B: עלה ירוק עצמאי (העלים שבין הפרחים) — מחליף את צבע הקודקוד/המופע, שמוכפל אחר כך ב-color_fragment (LEAF_COL)
const LEAF_MAP = `
float tcOwn = 0.0;
#ifdef USE_MAP
{ vec4 tcT = texture2D(map, vMapUv);
  diffuseColor.rgb *= tcT.r; tcOwn = tcT.b;
  diffuseColor.a *= tcT.g;
  vec2 tcSz = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * tcSz), dy = dFdy(vMapUv * tcSz);
  diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.25; }
#endif`;

// העונות (r8-seasons). צבע המופע קובע את הצבע של העלים בלבד (קודקוד ירוק); הגזע לא משתנה.
// הכחול של צבע המופע נושא גם קוד: b = כחול + 8·q. ‏q = 0 — ירוק־עד או צמח: צבע הקודקוד × צבע המופע × גוון העונה (tcVegG).
// q ≥ 1 — עץ נשיר: צבע המופע הוא הצבע עצמו, מוכפל בבהירות של הקודקוד; (q − 1)/7 — כמה מהעלים כבר נשרו.
const SEA_VERT = `
${SEASON_DECL}
uniform vec3 tcVegG; uniform float tcNight;
varying float vTcS;
${SNOW_GLSL}
float tcQ;
// (r8-beauty) בלילה אור הירח הכחול הפך פריחה לבנה־ורודה לכחול־סגול בוהק: צבע חיוור מתעמעם ומתחמם, עלה ירוק לא משתנה
vec3 tcPale(vec3 c) { return c * mix(vec3(1.0), vec3(0.62, 0.42, 0.25), tcNight * smoothstep(0.45, 0.75, min(c.r, min(c.g, c.b)) / max(max(c.r, max(c.g, c.b)), 1e-3))); }
vec3 tcTint(vec3 v, vec3 inst) {
  tcQ = floor(inst.b * 0.125 + 1e-4);
  vec3 t = vec3(inst.rg, inst.b - tcQ * 8.0);
  float gr = step(max(v.r * 1.03, v.b * 1.05), v.g);
  if (tcQ > 0.5) { t = tcPale(t); vec3 c = mix(v, t * dot(v, vec3(0.3, 0.6, 0.1)), gr); tcQ = min(0.92, (tcQ - 1.0) / 7.0 * 1.35) * gr; return c; }
  tcQ = 0.0;
  return v * t * mix(vec3(1.0), tcVegG, step(max(v.r * t.r * 1.03, v.b * t.b), v.g * t.g));
}
// עלה שנשר: כל המשולשים של אותו כרטיס מתקפלים יחד
#define TC_BARE(id) if (tcQ > 0.0 && fract(sin(float(id) * 12.9898) * 43758.5453) < tcQ) transformed = vec3(0.0);
// שלג על מה שפונה למעלה
#define TC_SNOWV(p, n) vTcS = tcSnow.z > 0.004 ? tcSnowK(p) * smoothstep(0.02, 0.95, n) : 0.0;
`;
const SEA_FRAG = `
if (vTcS > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.76, 0.84) * SNOWB, smoothstep(0.34, 0.74, vTcS * SNOWK));`;

const LEAF_COL = `
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
diffuseColor.rgb *= mix(vColor.rgb, vec3(0.115, 0.23, 0.05), tcOwn);
#endif`;
// הבהירות של הטקסטורה (R) נשמרת חלקית בשלג, כדי שהצמרת לא תהיה כתם לבן
const LEAF_SEA = `float tcL0 = diffuseColor.r;` + LEAF_COL + SEA_FRAG.replace('SNOWB', '(0.62 + 0.4 * tcL0)').replace('SNOWK', '(0.55 + 0.75 * tcL0)');

// הרוח בקודקודים: sway — 0 בגזע → 1 בקצות (aSway, או ערך שנשלף); הפאזה לפי מקום המופע
const windGlsl = (sway) => `
#ifdef USE_INSTANCING
vec2 tcP = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
vec2 tcP = vec2(0.0);
#endif
float tcPh = tcP.x * 0.13 + tcP.y * 0.17;
float tcW = ${sway} * uWind;
transformed.x += tcW * (sin(uTime * 1.6 + tcPh) * 0.7 + sin(uTime * 3.3 + tcPh * 1.7) * 0.3);
transformed.z += tcW * cos(uTime * 1.25 + tcPh) * 0.6;`;

// תאורת עלווה (r4-gfx-nature): הצל על העלים "רך" (אור שעובר דרך העלים) — צד הצל של הצמרת לא נצבע שחור.
// מאקרו שעוטף את getShadow רק בתוך lights_fragment_begin (גם בגרסת ה-CSM); שם המאקרו בתוך עצמו לא מתרחב שוב (תקן GLSL)
const SOFT_SHADOW = `#if defined( USE_SHADOWMAP )
#define getShadow( a, b, c, d, e, f ) mix( 0.58, 1.0, getShadow( a, b, c, d, e, f ) )
#endif
#include <lights_fragment_begin>
#if defined( USE_SHADOWMAP )
#undef getShadow
#endif`;
// רעש למסיכת ההמסה — אותו רעש לעץ הקרוב ול-billboard, כך שכל פיקסל מצויר בדיוק באחד מהם
const DITHER = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

// r8-story-c: עלווה של עץ שנכנסת בין המצלמה לשחקן נמסה — המצלמה כבר לא "בתוך צמרת" (גרר, חניה מתחת לעץ, סמטה ירוקה).
const NEAR_MAX = 24;
// uNear.x — המרחק מהמצלמה עד השחקן; uNear.y — עד איזה עומק נמס בכל רוחב המסך. סביב קו המבט (2.5–5 מ') נמס כמעט עד השחקן.
// רק עצים (vTcF ≤ 1): לשיחים ולדשא vTcF = 2, כדי שלא ייפער "חור" בדשא שלפני המצלמה. הצל על הקרקע נשאר
const NEAR_FADE = `if (vTcF < 1.5) {
float tcLim = mix(uNear.x, uNear.y, smoothstep(2.5, 5.0, length(vViewPosition.xy)));
if (vViewPosition.z < tcLim && ${DITHER} >= (vViewPosition.z - tcLim) / 1.6 + 1.0) discard; }
`;
// צבע הקודקוד × צבע המופע, לפי העונה (במקום color_vertex של three)
const SEA_COLOR = (v) => `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR )
vColor = vec4(1.0);
#ifdef USE_INSTANCING_COLOR
vColor.rgb = tcTint(${v}, instanceColor.rgb);
#else
vColor.rgb = ${v};
#endif
#endif`;

// רוח בקודקודים (aSway) + פרמטר זמן
function windMaterial(opts, uniforms, atlas) {
  const m = new THREE.MeshLambertMaterial(Object.assign({}, opts, atlas ? { map: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-wind-6';
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTcF;\nuniform vec2 uNear;\nvarying float vTcS;')
      .replace('#include <map_fragment>', NEAR_FADE + `if (vTcF < 1.0 && ${DITHER} >= vTcF) discard;\n` + LEAF_MAP).replace('#include <color_fragment>', LEAF_SEA).replace('#include <lights_fragment_begin>', SOFT_SHADOW);
    Object.assign(sh.uniforms, SEASON_U);
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWind = uniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uTime;\nuniform float uWind;\nuniform vec4 uFade;\nvarying float vTcF;' + SEA_VERT)
      .replace('#include <color_vertex>', SEA_COLOR('color'))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vTcF = clamp((uFade.x - distance(cameraPosition, instanceMatrix[3].xyz)) / ${FADE_H}, 0.0, 1.0);
TC_SNOWV((instanceMatrix * vec4(transformed, 1.0)).xyz, objectNormal.y)
TC_BARE(gl_VertexID / 6)
#else
vTcS = 0.0;
vTcF = 1.0;
#endif` + windGlsl('aSway'));
    sh.uniforms.uFade = uniforms.uFade; sh.uniforms.uNear = uniforms.uNear;
    // בלי היפוך הנורמל בצד האחורי (עלים דו־צדדיים מוארים כמו הצד הקדמי)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}

// "שליפת קודקודים" (סבב 4): הקודקוד נשלף מטקסטורת הנתונים uVtx — שורה aRow (חתיכה של PC קודקודים),
// 3 טקסלים לקודקוד: (מקום, aSway) · (נורמל, u) · (צבע, v). כך עצים מכל הסוגים, שיחים, תפאורה ודשא — באותה קריאת ציור.
// aSway + 2 × המחלקה: 0 עץ (נמס אל ה-billboard) · 1 שיח/תפאורה · 2 דשא — גדלים מאפס בקצה הטווח (בלי קפיצה)
const PULL_DECL = 'attribute float aRow;\nuniform highp sampler2D uVtx;';
const PULL_FETCH = `int tcI = gl_VertexID * 3; int tcRw = int(aRow + 0.5);
vec4 tcV0 = texelFetch(uVtx, ivec2(tcI, tcRw), 0);
vec4 tcV1 = texelFetch(uVtx, ivec2(tcI + 1, tcRw), 0);
vec4 tcV2 = texelFetch(uVtx, ivec2(tcI + 2, tcRw), 0);
vec2 tcUv = vec2(tcV1.w, tcV2.w);`;
// אותו מראה כמו windMaterial (עלים, רוח, נורמל דו־צדדי); הצבע: צבע הקודקוד × צבע המופע
function pullMaterial(uniforms, vtx, atlas) {
  const m = new THREE.MeshLambertMaterial(Object.assign({ side: THREE.DoubleSide }, atlas ? { map: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-pull-6';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWind = uniforms.uWind;
    sh.uniforms.uVtx = vtx; Object.assign(sh.uniforms, SEASON_U);
    sh.uniforms.uFade = uniforms.uFade; sh.uniforms.uNear = uniforms.uNear;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PULL_DECL + '\nuniform float uTime;\nuniform float uWind;\nuniform vec4 uFade;\nvarying float vTcF;' + SEA_VERT)
      .replace('#include <uv_vertex>', PULL_FETCH + '\n#ifdef USE_MAP\nvMapUv = tcUv;\n#endif')
      .replace('#include <color_vertex>', SEA_COLOR('tcV2.rgb'))
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tcV1.xyz;')
      .replace('#include <begin_vertex>', `vec3 transformed = tcV0.xyz;
float tcCls = floor(tcV0.w * 0.5 + 0.001);
float tcD = distance(cameraPosition, instanceMatrix[3].xyz);
vTcF = tcCls < 0.5 ? clamp((uFade.x - tcD) / ${FADE_H}, 0.0, 1.0) : 2.0;
TC_SNOWV((instanceMatrix * vec4(transformed, 1.0)).xyz, objectNormal.y)
if (tcCls < 0.5) { TC_BARE(tcRw * 19 + gl_VertexID / 6) }
if (tcCls > 1.5) transformed.y *= 1.0 - 0.75 * smoothstep(0.2, 0.7, vTcS); // הדשא נקבר בשלג
if (tcCls > 0.5) transformed *= clamp(((tcCls > 1.5 ? uFade.z : uFade.y * fract(aRow) * 2.5) - tcD) / (tcCls > 1.5 ? 8.0 : 12.0), 0.0, 1.0);` + windGlsl('(tcV0.w - 2.0 * tcCls)'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTcF;\nuniform vec2 uNear;\nvarying float vTcS;')
      .replace('#include <map_fragment>', NEAR_FADE + `if (vTcF < 1.0 && ${DITHER} >= vTcF) discard;\n` + LEAF_MAP).replace('#include <color_fragment>', LEAF_SEA)
      .replace('#include <lights_fragment_begin>', SOFT_SHADOW)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}
// חומר העומק (הצל) לשליפה — כמו חומר העומק של העצים (בלי רוח); three מעתיק אליו map/alphaMap/alphaTest מהחומר הראשי
function pullDepthMaterial(vtx, atlas) {
  const m = new THREE.MeshDepthMaterial(Object.assign({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }, atlas ? { alphaMap: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-pull-depth';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = vtx;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PULL_DECL)
      .replace('#include <uv_vertex>', PULL_FETCH + '\n#ifdef USE_MAP\nvMapUv = tcUv;\n#endif\n#ifdef USE_ALPHAMAP\nvAlphaMapUv = tcUv;\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = tcV0.xyz;');
  };
  return m;
}

// חומר ה-billboard: פונה למצלמה סביב הציר האנכי ונוטה אליה במבט מלמעלה (לא "פס דק"), alpha-test שלא "נמס" במרחק.
// aCell = סוג העץ + הסיבוב שלו (0..1): האטלס מכיל VIEWS כיוונים לכל סוג, והכיוון הקרוב נבחר בשיידר — העץ הרחוק נראה
// כמו הקרוב מאותו צד. הנורמל משתנה לרוחב ולגובה — צד מואר וצד מוצל, כמו צמרת אמיתית. נמס פנימה מול העץ הקרוב (uFade.x)
function billboardMaterial(atlas, cols, rows, views, uniforms) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'tc-veg-bill-3';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = uniforms.uFade; Object.assign(sh.uniforms, SEASON_U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCell;\nuniform vec4 uFade;\nvarying float vTcF;\nvarying vec3 vTcQ;' + SEA_VERT)
      // העץ כבר מצויר באטלס: הצבע של המופע עובר כמו שהוא, והעלים נצבעים בפיקסל (vTcQ: 0 או 1 + הנשירה, המקום בתא)
      .replace('#include <color_vertex>', '{ tcQ = floor(instanceColor.b * 0.125 + 1e-4); vColor = vec4(instanceColor.rg, instanceColor.b - tcQ * 8.0, 1.0); if (tcQ < 0.5) vColor.rgb *= tcVegG; else vColor.rgb = tcPale(vColor.rgb); vTcQ = vec3(tcQ, uv); }')
      .replace('#include <uv_vertex>', '')
      .replace('#include <beginnormal_vertex>', `
vec4 tcC = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float tcS = length(instanceMatrix[0].xyz);
vec3 tcEye = cameraPosition - tcC.xyz;
vec3 tcTo = normalize(vec3(tcEye.x + 1e-4, 0.0, tcEye.z));
vec3 tcR = vec3(tcTo.z, 0.0, -tcTo.x);
vec3 tcF = normalize(tcEye - vec3(0.0, 0.4 * tcS, 0.0));
vec3 tcU = normalize(mix(vec3(0.0, 1.0, 0.0), cross(tcF, tcR), 0.8));
vec3 objectNormal = vec3(0.0, 1.0, 0.0);
#ifdef USE_MAP
{ float tcT = floor(aCell);
  float tcA = atan(tcTo.x, tcTo.z) * 0.15915494 - fract(aCell);
  float tcV = mod(floor(fract(tcA + 2.0) * ${views}.0 + 0.5), ${views}.0);
  float tcK = tcT * ${views}.0 + tcV;
  vMapUv = vec2((mod(tcK, ${cols}.0) + uv.x) / ${cols}.0, (floor(tcK / ${cols}.0) + uv.y) / ${rows}.0); }
#endif`)
      .replace('#include <defaultnormal_vertex>', `
vec3 transformedNormal = (viewMatrix * vec4(normalize(vec3(0.0, 0.85, 0.0) + tcR * (uv.x - 0.5) * 1.5 + tcTo * 0.35 + vec3(0.0, uv.y * 0.5, 0.0)), 0.0)).xyz;`)
      .replace('#include <project_vertex>', `
vec3 tcWp = tcC.xyz + tcR * position.x * tcS + tcU * position.y * tcS + tcTo * 0.15 * tcS;
vec4 mvPosition = viewMatrix * vec4(tcWp, 1.0);
gl_Position = projectionMatrix * mvPosition;
vTcF = clamp((uFade.w - length(tcEye)) / ${FADE_H} - 1.0, 0.0, 1.0);
vTcS = tcSnow.z > 0.004 ? tcSnowK(tcC.xyz + vec3(0.0, 2.0, 0.0)) : 0.0;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTcF;\nvarying float vTcS;\nvarying vec3 vTcQ;')
      .replace('#include <map_fragment>', `if (vTcF > 0.0 && ${DITHER} < vTcF) discard;\n#include <map_fragment>`)
      .replace('#include <color_fragment>', `
{ vec3 tx = diffuseColor.rgb;
  float gr = step(max(tx.r * 1.03, tx.b * 1.05), tx.g);
  if (vTcQ.x > 0.5) {
    // נשירה: גושי עלים (לא פיקסלים בודדים) נעלמים מהצמרת
    float bare = (vTcQ.x - 1.0) / 7.0;
    if (bare > 0.01 && gr > 0.5) { vec2 q = vTcQ.yz * 9.0; float b = 0.5 + 0.27 * sin(q.x * 3.1 + sin(q.y * 2.3) * 1.7) * sin(q.y * 3.7 + q.x) + 0.23 * sin(q.x * 9.1 + q.y * 4.0) * sin(q.y * 8.3 - q.x * 3.0); if (b < bare) discard; }
    diffuseColor.rgb = mix(tx, vColor.rgb * dot(tx, vec3(0.3, 0.6, 0.1)), gr);
  } else diffuseColor.rgb *= vColor.rgb;
  if (vTcS > 0.0) { float l = dot(tx, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.76, 0.84) * (0.6 + 1.6 * min(l, 0.25)), smoothstep(0.36, 0.7, vTcS * (0.12 + 0.62 * vTcQ.z + min(l, 0.3) * 1.5))); }
}`)
      .replace('#include <alphatest_fragment>', `
#ifdef USE_MAP
{ vec2 tcSz = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * tcSz), dy = dFdy(vMapUv * tcSz);
  float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  diffuseColor.a *= 1.0 + lod * 0.3; }
#endif
#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}

function bakeMaterial(leaf) {
  const bake = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, leaf ? { map: leaf, alphaTest: 0.5 } : {}));
  bake.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', LEAF_MAP).replace('#include <color_fragment>', LEAF_COL); };
  return bake;
}
// האטלס של העצים מצויר באמצע הטעינה, וציור מחכה לתוכנית שלו. לכן היא מוגשת (ומצוירת לפיקסל אחד) עוד לפני התוכניות האיטיות —
// אחרת הייתה מחכה בתור אחריהן ועוצרת את כל הכרטיס (render/index.js: submitSlow)
let probeBake = null;
export function warmTreeBake(renderer) {
  const px = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); px.needsUpdate = true;
  probeBake = bakeMaterial(px);
  const g = new THREE.BufferGeometry(), sc = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(1, 1), prev = renderer.getRenderTarget();
  for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  const m = new THREE.Mesh(g, probeBake); m.frustumCulled = false; sc.add(m);
  try { renderer.setRenderTarget(rt); renderer.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1)); } finally { renderer.setRenderTarget(prev); g.dispose(); rt.dispose(); px.dispose(); }
}
export function createVegetation({ world, masks, renderer, quality = 'high' }) {
  const group = new THREE.Group();
  group.name = 'world-vegetation';
  // uFade: x — המרחק שבו העץ הקרוב נעלם לגמרי (לפניו רצועת המסה), y — סוף טווח השיחים והתפאורה, z — סוף טווח הדשא, w — כמו x עבור ה-billboard (שלילי: בלי המסה)
  const uniforms = { uTime: { value: 0 }, uWind: { value: 0.06 }, uFade: { value: new THREE.Vector4(-1e4, 1e4, 1e4, 0) }, uNear: { value: new THREE.Vector2(0, 0) } };
  let Q = QUALITY[quality] || QUALITY.high;

  // ---------- העצים ----------
  const geos = buildTreeGeometries();
  const trees = (world && world.props && Array.isArray(world.props.trees)) ? world.props.trees : [];
  const NT = trees.length;
  const tType = new Uint8Array(NT), tPos = new Float32Array(NT * 3), tMat = new Float32Array(NT * 16), tBill = new Float32Array(NT * 16), tCol = new Float32Array(NT * 3);
  const typeCount = new Array(TREE_TYPES.length).fill(0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cTmp = new THREE.Color();
  const tRot = new Float32Array(NT);
  // דילול במרחק (מעבר ל-55% מהטווח): 3 מכל 5 עצים — שם עץ הוא כמה פיקסלים, והיער נראה אותו דבר
  const tKeep = new Uint8Array(NT);
  for (let i = 0; i < NT; i++) tKeep[i] = hash(i, 97) < 0.6 ? 1 : 0;
  const qL = new THREE.Quaternion(), lean = new THREE.Vector3();
  const FICUS = TREE_TYPES.indexOf('ficus'), EUCA = TREE_TYPES.indexOf('eucalyptus');
  for (let i = 0; i < NT; i++) {
    const [x, z, type] = trees[i];
    let t = TREE_TYPES.indexOf(type);
    if (t < 0) t = 2;
    // מינים נוספים (r4-gfx-nature; הנתונים לא משתנים): שדרות שלמות של פיקוס במקום דולב, וחורשות אקליפטוס במקום אלון —
    // ההחלטה לפי תא של 170/220 מ', כך שרחוב אחד = מין אחד, ולא ערבוב
    if (type === 'plane' && hash(Math.floor(x / 170), Math.floor(z / 170), 61) < 0.45) t = FICUS;
    else if (type === 'oak' && hash(Math.floor(x / 220), Math.floor(z / 220), 67) < 0.35 && hash(i, 71) < 0.7) t = EUCA;
    tType[i] = t; typeCount[t]++;
    const y = heightAt(x, z) - 0.05;
    tPos[i * 3] = x; tPos[i * 3 + 1] = y; tPos[i * 3 + 2] = z;
    const r0 = hash(i, 11), r1 = hash(i, 23), r2 = hash(i, 37), r3 = hash(i, 41), r4 = hash(i, 43);
    const T = TREE_TYPES[t];
    // גודל: רוב העצים בינוניים, מיעוט צעירים/ותיקים; לכל מין טווח משלו
    const s = T === 'palm' ? 0.8 + r0 * 0.42 : T === 'cypress' ? 0.68 + r0 * 0.6 : T === 'olive' ? 0.78 + r0 * 0.5 : T === 'eucalyptus' ? 0.78 + r0 * 0.42 : 0.72 + r0 * 0.5;
    const rot = r1 * Math.PI * 2, vs = s * (0.88 + r2 * 0.24);
    q.setFromAxisAngle(up, rot);
    // נטייה קלה — זיתים ואורנים יותר, ברושים כמעט לא
    const la = (T === 'olive' || T === 'pine' ? 0.085 : T === 'palm' ? 0.07 : T === 'cypress' ? 0.015 : 0.04) * r4, ld = r3 * Math.PI * 2;
    q.premultiply(qL.setFromAxisAngle(lean.set(Math.cos(ld), 0, Math.sin(ld)), la));
    m4.compose(pv.set(x, y, z), q, sv.set(s, vs, s));
    m4.toArray(tMat, i * 16);
    tRot[i] = (rot / (Math.PI * 2)) * 0.998 + 0.001;
    const g = geos[T];
    const S = Math.max(g.R * 2, g.H) * 1.04;
    m4.makeScale(S * s, S * vs, S * s).setPosition(x, y, z);
    m4.toArray(tBill, i * 16);
    // גוון: בהירות, ירוק-צהבהב מול ירוק-כחלחל, ובאזור יבש — חם יותר
    const tint = TINT[T], dr = masks ? masks.dryness(x, z) : 0.4;
    const br = 0.86 + r2 * 0.3, warm = (r3 - 0.5) * 0.24 + (dr - 0.4) * 0.14;
    cTmp.setRGB(tint[0] * br * (1 + warm), tint[1] * br * (1 + warm * 0.2), tint[2] * br * (1 - warm * 0.8));
    tCol[i * 3] = cTmp.r; tCol[i * 3 + 1] = cTmp.g; tCol[i * 3 + 2] = cTmp.b;
  }
  // ---------- העונות (r8-seasons) ----------
  // נשירים: דולב ואלון, ושקד — אחד מכל ארבעה זיתים. שליש מהדולבים והאלונים וכל השקדים פורחים באביב. השאר ירוקי־עד (גוון קל בשיידר).
  // הצבע לכל עץ מחושב רק כשהעונה זזה (LOOK.rev, פעם בכ-45 שנ' בזמן מעבר); כל עץ מתחלף ברגע קצת אחר
  const tCol0 = tCol.slice(), tLeaf = new Uint8Array(NT); // 0 ירוק־עד · 1 נשיר · 2 נשיר ופורח · 3 פיקוס/אקליפטוס: מצהיב מעט
  const PLANE = TREE_TYPES.indexOf('plane'), OAK = TREE_TYPES.indexOf('oak'), OLIVE = TREE_TYPES.indexOf('olive');
  for (let i = 0; i < NT; i++) {
    const t = tType[i], r = hash(i, 131);
    tLeaf[i] = t === PLANE || t === OAK ? (r < 0.34 ? 2 : 1) : t === OLIVE && r < 0.26 ? 2 : t === FICUS || t === EUCA ? 3 : 0;
  }
  // הגוון הממוצע של העלים בכל מין, מנורמל לבהירות (השיידר מכפיל בבהירות של הקודקוד)
  const leafMean = TREE_TYPES.map((T) => {
    const c = geos[T].lod0.attributes.color.array; let r = 0, g = 0, b = 0, n = 0;
    for (let k = 0; k < c.length; k += 3) if (c[k + 1] >= Math.max(c[k] * 1.03, c[k + 2] * 1.05)) { r += c[k]; g += c[k + 1]; b += c[k + 2]; n++; }
    const l = n ? (0.3 * r + 0.6 * g + 0.1 * b) : 1;
    return n ? [r / l * 1.1, g / l * 0.88, b / l * 1.15, l / n] : [1, 1, 1, 0.2]; // r8-beauty: ירוק רגוע, כמו tcVegG לירוקי־העד
  });
  const linC = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
  const FALL = ['#CF9A34', '#C27A34', '#A8542E', '#B98A3A', '#944032', '#C4A648'].map((h) => linC(h, 0.92)), BLOSSOM = ['#F6C9D8', '#FBE6EA', '#F2B4CB'].map((h) => linC(h, 1.05)), TWIG = linC('#8A7458'), YOUNG = linC('#8FAE55');
  let treeRev = -1;
  function paintTrees() {
    if (treeRev === LOOK.rev) return false;
    treeRev = LOOK.rev;
    const w = LOOK.w;
    for (let i = 0; i < NT; i++) {
      const k = tLeaf[i]; if (!k) continue;
      const o = i * 3, M = leafMean[tType[i]], h = hash(i, 137), late = h * 0.5, L = M[3];
      const at = (v) => smooth(late, late + 0.5, v);
      let r = M[0] * tCol0[o], g = M[1] * tCol0[o + 1], b = M[2] * tCol0[o + 2], bare = 0;
      const mix = (c, a) => { if (a > 0) { const q = a / L; r += (c[0] * q - r * a); g += (c[1] * q - g * a); b += (c[2] * q - b * a); } };
      const fall = at(w[2]), cold = at(w[3]), young = at(w[0]);
      if (k === 3) { mix(FALL[5], fall * 0.42); } else {
        const br = 0.85 + hash(i, 139) * 0.35, F = FALL[Math.floor(hash(i, 141) * FALL.length)];
        mix(YOUNG, young * 0.5);
        if (k === 2) mix(BLOSSOM[Math.floor(hash(i, 143) * 3)], young * 0.94);
        mix([F[0] * br, F[1] * br, F[2] * br], fall * 0.95);
        mix(TWIG, cold * 0.85);
        bare = Math.max(cold * (0.52 + 0.2 * h), fall * (h > 0.55 ? 0.3 : 0.08));
      }
      tCol[o] = r; tCol[o + 1] = g; tCol[o + 2] = Math.min(7.9, b) + 8 * (1 + Math.round(bare * 7));
    }
    return true;
  }
  paintTrees();
  // עצים בשטח בלי צמחייה (masks.keptOut: שדה התעופה של city, מגרש הבית — סבב 4): נשארים בנתונים (count), אבל
  // המקום שלהם "רחוק מאוד" — אף פעם לא בטווח (בלי ענף נוסף בלולאות הרענון), וגם לא ב-treesNear
  let removed = 0;
  if (masks && masks.keptOut) for (let i = 0; i < NT; i++) {
    if (trees[i][3] === 'planted' || !masks.keptOut(tPos[i * 3], tPos[i * 3 + 2], 2.5)) continue; // planted — נשתל בכוונה (r9-base)
    tPos[i * 3] = 1e7; tPos[i * 3 + 2] = 1e7;
    removed++;
  }
  // צל רך על הקרקע מתחת לכל עץ (גם הרחוקים, שאין להם צל אמיתי) — פעם אחת, בערוץ פנוי של מסכה A
  if (masks && masks.addTreeShade && !masks.treeShade) {
    masks.treeShade = true;
    for (let i = 0; i < NT; i++) {
      if (tPos[i * 3] > 1e6) continue;
      const g = geos[TREE_TYPES[tType[i]]], sc = Math.hypot(tMat[i * 16], tMat[i * 16 + 1], tMat[i * 16 + 2]);
      masks.addTreeShade(tPos[i * 3], tPos[i * 3 + 2], Math.max(2.4, g.R * sc * 1.15), 0.85);
    }
  }
  const leaf = createLeafAtlas();
  const treeMat = windMaterial({ vertexColors: true, side: THREE.DoubleSide }, uniforms, leaf);
  treeMat.name = 'world-trees';
  const depthMat = leaf ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: leaf, alphaTest: 0.5, side: THREE.DoubleSide }) : null;
  const mk = (geo, cap, mat, shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, cap));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.count = 0;
    im.castShadow = shadow; im.receiveShadow = true;
    if (shadow && depthMat) im.customDepthMaterial = depthMat;
    im.frustumCulled = false; // הגבולות משתנים בכל רענון; הסינון — לפי מרחק
    im.userData.tcShadowSet = true; // ההחלטה על הצל — שלנו, ב-applyShadows (אחרת render/shadows.js מדליק castShadow לכל רשת מוארת)
    im.renderOrder = -1; // לפני השטח: מה שמאחורי העצים לא מוצל
    group.add(im);
    return im;
  };
  const near = [], mid = [];
  TREE_TYPES.forEach((t, k) => {
    near.push(mk(geos[t].lod0, Math.min(typeCount[k], 1200), treeMat, true));
    mid.push(mk(geos[t].lod1, typeCount[k], treeMat, true));
    near[k].name = 'tree-near-' + t; mid[k].name = 'tree-mid-' + t;
    // צללים (סבב 3): עצים קרובים — רק בשכבות הקרובות; רחוקים — לא בשכבה הקרובה ביותר ולא מעבר ל-450 מ'
    near[k].userData.shadowMaxDist = 200;
    mid[k].userData.shadowMinDist = 90; mid[k].userData.shadowMaxDist = 450;
  });

  // ---------- האטלס ל-billboard ----------
  // 8 סוגים × 4 כיוונים, תא של 192 פיקסל — ‏1536×768 (‏~4.5 מ"ב)
  const VIEWS = 4, COLS = 8, ROWS = Math.ceil((TREE_TYPES.length * VIEWS) / 8), CELL = 192;
  let bill = null, atlas = null;
  if (renderer) {
    try {
      atlas = new THREE.WebGLRenderTarget(COLS * CELL, ROWS * CELL, { generateMipmaps: true, minFilter: THREE.LinearMipmapNearestFilter, magFilter: THREE.LinearFilter });
      const sc = new THREE.Scene();
      const bake = bakeMaterial(leaf);
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevCol = new THREE.Color(), prevAlpha = renderer.getClearAlpha();
      renderer.getClearColor(prevCol);
      renderer.autoClear = true;
      renderer.setClearColor(0x3d5a30, 0);
      const mesh = new THREE.Mesh(geos.palm.lod0, bake);
      sc.add(mesh);
      TREE_TYPES.forEach((t, k) => {
        const g = geos[t];
        const S = Math.max(g.R * 2, g.H) * 1.04;
        mesh.geometry = g.lod0;
        // מבט מהצד, מעט מלמעלה
        cam.left = -S / 2; cam.right = S / 2; cam.bottom = 0; cam.top = S;
        cam.position.set(0, S * 0.08, 20); cam.lookAt(0, S * 0.08, 0);
        cam.updateProjectionMatrix();
        for (let v = 0; v < VIEWS; v++) {
          // המצלמה ב-‎+z; כיוון v = הצופה בזווית v/VIEWS סביב העץ — מסובבים את העץ בכיוון ההפוך
          mesh.rotation.y = (-v / VIEWS) * Math.PI * 2;
          const c = k * VIEWS + v, cx = c % COLS, cy = Math.floor(c / COLS);
          atlas.viewport.set(cx * CELL + 1, cy * CELL + 1, CELL - 2, CELL - 2);
          atlas.scissor.set(cx * CELL, cy * CELL, CELL, CELL);
          atlas.scissorTest = true;
          renderer.setRenderTarget(atlas);
          renderer.render(sc, cam);
        }
      });
      atlas.scissorTest = false;
      atlas.viewport.set(0, 0, COLS * CELL, ROWS * CELL);
      renderer.setRenderTarget(prevRT);
      renderer.setClearColor(prevCol, prevAlpha);
      renderer.autoClear = prevAuto;
      bake.dispose(); if (probeBake) { probeBake.dispose(); probeBake = null; }
      // הקוד: מישור 1×1, תחתית ב-0
      const bg = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
      const cell = new THREE.InstancedBufferAttribute(new Float32Array(NT), 1);
      cell.setUsage(THREE.DynamicDrawUsage);
      bg.setAttribute('aCell', cell);
      const bm = billboardMaterial(atlas.texture, COLS, ROWS, VIEWS, uniforms);
      bm.name = 'world-trees-far';
      bill = new THREE.InstancedMesh(bg, bm, Math.max(1, NT));
      bill.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      bill.setColorAt(0, new THREE.Color(1, 1, 1));
      bill.instanceColor.setUsage(THREE.DynamicDrawUsage);
      // (r4) בלי צל מה-billboard בכל האיכויות: במפת הצל הוא צויר כמישור קבוע, לא כעץ
      bill.count = 0; bill.frustumCulled = false; bill.castShadow = false; bill.receiveShadow = true;
      bill.userData.tcShadowSet = true;
      bill.name = 'tree-far';
      bill.userData.shadowMinDist = 400; // r4-fast2x: רק בשכבת הצל הרחוקה (מצויר מ-500 מ'; קודם נכנס כולו לשלוש המפות)
      group.add(bill);
    } catch (e) {
      bill = null;
    }
  }

  // ---------- שיחים, תפאורה טבעית ודשא: קריאת ציור אחת (שליפת קודקודים) ----------
  // הגאומטריות (LOD0 של העצים, שיח, קנים, דשא, וסוגי decor.js) בטקסטורת נתונים אחת (RGBA32F), מחולקות לחתיכות של PC קודקודים —
  // שורה לכל חתיכה. מופע = חתיכה: המטריצה והצבע של העץ/השיח + מספר השורה (aRow). קודקודי ריפוד — אפס (משולש
  // מנוון). ב-low גם העצים הקרובים כאן (ראשונים), וב-medium/high — רשתות לפי סוג. (r4: השיחים והדשא בכל האיכויות כאן)
  // סדר המופעים: מטילי הצל קודם — עצים (low), או שיחים ותפאורה גבוהה (medium/high) — במעבר הצל רק הם (count זמני ב-onBeforeShadow).
  // ‏BatchedMesh לא מתאים: ב-ANGLE/D3D11 ה-multi-draw שלו הוא קריאה לכל מופע.
  const bushGeo = buildBushGeometry(), reedGeo = buildReedGeometry(), grassGeo = buildGrassGeometry();
  const decorGeos = buildDecorGeometries();
  const PC = 114; // שיח = חתיכה אחת בדיוק; עץ — 7–13 חתיכות (ריפוד ממוצע ~7%)
  const pullKinds = TREE_TYPES.map((t) => geos[t].lod0).concat([bushGeo, reedGeo, grassGeo], decorGeos);
  const NTY0 = TREE_TYPES.length, K_BUSH = NTY0, K_REED = NTY0 + 1, K_GRASS = NTY0 + 2, K_DECOR = NTY0 + 3;
  const kRow = new Int32Array(pullKinds.length), kN = new Int32Array(pullKinds.length);
  let pullRows = 0, maxTreeN = 0;
  pullKinds.forEach((g, k) => {
    kRow[k] = pullRows; kN[k] = Math.ceil(g.attributes.position.count / PC); pullRows += kN[k];
    if (k < NTY0) maxTreeN = Math.max(maxTreeN, kN[k]);
  });
  const VW = PC * 3, vdat = new Float32Array(VW * pullRows * 4);
  pullKinds.forEach((g, k) => {
    const a = g.attributes, P = a.position.array, Nn = a.normal.array, Cc = a.color.array, U = a.uv.array, Sw = a.aSway.array;
    for (let v = 0; v < a.position.count; v++) {
      const o = ((kRow[k] + Math.floor(v / PC)) * VW + (v % PC) * 3) * 4;
      vdat[o] = P[v * 3]; vdat[o + 1] = P[v * 3 + 1]; vdat[o + 2] = P[v * 3 + 2]; vdat[o + 3] = Math.min(1.9, Sw[v]) + 2 * (k < NTY0 ? 0 : k === K_GRASS ? 2 : 1);
      vdat[o + 4] = Nn[v * 3]; vdat[o + 5] = Nn[v * 3 + 1]; vdat[o + 6] = Nn[v * 3 + 2]; vdat[o + 7] = U[v * 2];
      vdat[o + 8] = Cc[v * 3]; vdat[o + 9] = Cc[v * 3 + 1]; vdat[o + 10] = Cc[v * 3 + 2]; vdat[o + 11] = U[v * 2 + 1];
    }
  });
  const vtex = new THREE.DataTexture(vdat, VW, pullRows, THREE.RGBAFormat, THREE.FloatType);
  vtex.needsUpdate = true;
  const vtxU = { value: vtex };
  const PT_CAP = QUALITY.low.nearCap * maxTreeN; // חתיכות העצים
  // decorCap/shrubCap — חתיכות (סוג גדול תופס כמה)
  const capOf = (Qx, trees0) => trees0 + Qx.shrubCap + Qx.decorCap + Qx.grassCap;
  const PULL_CAP = Math.max(capOf(QUALITY.low, PT_CAP), capOf(QUALITY.medium, 0), capOf(QUALITY.high, 0));
  const pullMat = pullMaterial(uniforms, vtxU, leaf);
  pullMat.name = 'world-veg-near';
  const pullDepth = pullDepthMaterial(vtxU, leaf);
  const pgeo = new THREE.BufferGeometry();
  // position — רק מספר הקודקודים לקריאה; normal — כדי ש-three לא יעבור להצללה שטוחה (בלי vNormal). שניהם לא נקראים בשיידר
  pgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  pgeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  const rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(PULL_CAP), 1);
  rowAttr.setUsage(THREE.DynamicDrawUsage);
  pgeo.setAttribute('aRow', rowAttr);
  const pull = new THREE.InstancedMesh(pgeo, pullMat, PULL_CAP);
  pull.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pull.setColorAt(0, new THREE.Color(1, 1, 1));
  pull.instanceColor.setUsage(THREE.DynamicDrawUsage);
  pull.count = 0; pull.visible = false;
  pull.castShadow = true; pull.receiveShadow = true;
  pull.customDepthMaterial = pullDepth;
  pull.frustumCulled = false;
  pull.userData.tcShadowSet = true;
  pull.userData.shadowMaxDist = SHRUB_SHADOW; // רק מפת הצל הקרובה (ב-low יש אחת)
  pull.renderOrder = -1;
  pull.name = 'veg-near';
  let pullTrees = 0, pullAll = 0; // המופעים שמטילים צל (הראשונים) / כל המופעים
  pull.onBeforeShadow = () => { pull.count = pullTrees; };
  pull.onAfterShadow = () => { pull.count = pullAll; };
  group.add(pull);

  // הקרקע המצוירת, לפי האיכות (LODS ב-terrain_tiles: ‏low — 64 קטעים, שקיעה 0.32; אחרת 128 ו-0.22). הבלוקים נבנים מחדש כשהיא משתנה
  const roadM = masks ? masks.road : null;
  const groundY = (x, z) => (Q.pull ? meshHeight(x, z, 64, 0.32, roadM) : meshHeight(x, z, 128, 0.22, roadM));
  const decor = createDecor({ world, masks, hash, groundY });
  const SB = 128, GB = 32;
  const shrubBlocks = new Map(), decorBlocks = new Map(), grassBlocks = new Map();
  const C = {
    maquis: [[0.50, 0.59, 0.33], [0.56, 0.63, 0.38], [0.64, 0.65, 0.43], [0.46, 0.56, 0.31]],
    garden: [[0.36, 0.55, 0.27], [0.42, 0.60, 0.30], [0.33, 0.50, 0.24]],
    reed: [[0.55, 0.6, 0.36], [0.62, 0.62, 0.4]],
    dune: [[0.76, 0.72, 0.5]],
  };
  const lin = (c) => cTmp.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  const BLOOM = ['oleander', 'bougain', 'oleanderW'].map((id) => DECOR_KINDS.findIndex((d) => d.id === id)).filter((k) => k >= 0);
  const HEDGE = siteShrubs(), SCATTER = DECOR_KINDS.findIndex((d) => d.id === 'scatter'); // הגמר לאורך קירות בית השכן (homesite.js)
  function genShrubBlock(bx, bz) {
    const out = [];
    for (let i = 0; i < HEDGE.length; i++) {
      const [x, z, s, kind] = HEDGE[i]; if (Math.floor(x / SB) !== bx || Math.floor(z / SB) !== bz) continue;
      const f = 0.88 + hash(i, 7, 6) * 0.22, y = groundY(x, z) - (kind === 2 ? 0.1 : 0.06);
      lin(kind === 2 ? [0.92, 0.86, 0.74] : C.garden[i % C.garden.length]);
      if (kind === 1) out.push(x, y, z, s, i * 2.4, f, f, f, K_DECOR + BLOOM[i % BLOOM.length]);
      else out.push(x, y, z, s, i * 2.4, cTmp.r * f, cTmp.g * f, cTmp.b * f, kind === 2 ? K_DECOR + SCATTER : K_BUSH);
    }
    const STEP = 7;
    for (let j = 0; j < SB / STEP; j++) for (let i = 0; i < SB / STEP; i++) {
      const gi = bx * 64 + i, gj = bz * 64 + j;
      const x = bx * SB + (i + hash(gi, gj, 1)) * STEP, z = bz * SB + (j + hash(gi, gj, 2)) * STEP;
      if (offMap(x, z, 2)) continue;
      const r = hash(gi, gj, 3);
      if (r > 0.6) continue; // מקסימום
      if (!masks) continue;
      if (masks.occupied(x, z, 1.6)) continue;
      if (isWater(x, z)) continue;
      const sand = masks.at(masks.sand, x, z), lawn = masks.at(masks.lawn, x, z);
      const dry = masks.dryness(x, z), riv = masks.river(x, z), st = masks.style(x, z);
      let p = 0, kind = 0, pal = C.maquis, size = 1, bloom = false;
      const h = heightAt(x, z);
      if (riv > 0.25 && h < (z < 0 ? 7.5 : 2.6)) { p = 0.55; kind = 1; pal = C.reed; size = 1.0; }
      else if (sand > 0.5 || (masks.coast(x, z) > 0.55 && h < 2.2)) { p = 0.06; kind = 1; pal = C.dune; size = 0.5; }
      else if (lawn > 0.5) { p = 0.08; bloom = hash(gi, gj, 9) < 0.35; pal = C.garden; size = 0.9; }
      else if (st[1] > 0.5) { p = 0.015; }
      else { p = 0.02 + 0.5 * smooth(0.45, 0.92, dry); pal = dry > 0.5 ? C.maquis : C.garden; size = 0.8 + dry * 0.8; }
      if (r > p) continue;
      const gx = heightAt(x + 2, z) - h, gz = heightAt(x, z + 2) - h;
      const sl = Math.hypot(gx, gz) / 2;
      if (sl > 0.9) continue;
      if (bloom) { // שיח פורח אמיתי (עלים ירוקים ופרחים, decor.js) — לא שיח שכולו צבוע
        const f = 0.92 + hash(gi, gj, 6) * 0.14;
        out.push(x, groundY(x, z) - 0.04, z, 0.62 + hash(gi, gj, 7) * 0.4, hash(gi, gj, 8) * 6.283, f, f, f, K_DECOR + BLOOM[Math.floor(hash(gi, gj, 5) * BLOOM.length)]);
        continue;
      }
      const c = pal[Math.floor(hash(gi, gj, 5) * pal.length)];
      lin(c);
      const f = 0.85 + hash(gi, gj, 6) * 0.3;
      const s = size * (0.6 + hash(gi, gj, 7) * 0.9);
      out.push(x, groundY(x, z) - 0.06, z, s, hash(gi, gj, 8) * 6.283, cTmp.r * f, cTmp.g * f, cTmp.b * f, kind ? K_REED : K_BUSH);
    }
    return new Float32Array(out);
  }
  // התפאורה הטבעית של הבלוק (decor.js): רשומות כמו של השיחים, kind = המקום ב-DECOR_KINDS
  function genDecorBlock(bx, bz) {
    const out = [];
    decor.block(bx, bz, SB, (kind, x, y, z, s, rot, r, g, b) => { out.push(x, y, z, s, rot, r, g, b, K_DECOR + kind); });
    return new Float32Array(out);
  }
  function genGrassBlock(bx, bz) {
    const out = [];
    const STEP = 1.55, N = Math.round(GB / STEP);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const gi = bx * 64 + i, gj = bz * 64 + j;
      const x = bx * GB + (i + hash(gi, gj, 11)) * STEP, z = bz * GB + (j + hash(gi, gj, 12)) * STEP;
      if (!masks || offMap(x, z, 1)) continue;
      const r = hash(gi, gj, 13);
      const lawn = masks.at(masks.lawn, x, z);
      const dry = masks.dryness(x, z), st = masks.style(x, z);
      let p = lawn > 0.5 ? 0.92 : st[1] > 0.5 ? 0.12 : 0.8 - dry * 0.3;
      if (masks.at(masks.sand, x, z) > 0.3 || masks.coast(x, z) > 0.6) p = 0;
      if (lawn <= 0.5) p *= 1 - 0.85 * masks.gravel(x, z); // על החצץ שליד מדרכה וקיר — רק גבעול פה ושם, לא שורת עשב מול חלון ראווה
      if (r > p) continue;
      if (masks.occupied(x, z, 0.8)) continue;
      const h = groundY(x, z);
      if (h < 0.4) continue;
      const g = lawn > 0.5 ? [0.38, 0.57, 0.24] : dry > 0.55 ? [0.74, 0.67, 0.42] : [0.5, 0.64, 0.32];
      lin(g);
      const f = 0.8 + hash(gi, gj, 15) * 0.4;
      out.push(x, h, z, (lawn > 0.5 ? 0.75 : 0.95) + hash(gi, gj, 14) * 0.45, hash(gi, gj, 16) * 6.283, cTmp.r * f, cTmp.g * f, cTmp.b * f, K_GRASS);
    }
    return new Float32Array(out);
  }

  // הצל לפי האיכות: ב-low — רק העצים הקרובים; ב-medium/high — העצים, השיחים והתפאורה הגבוהה
  const castBase = [];
  group.traverse((o) => { if (o.isInstancedMesh) castBase.push(o); });
  function applyShadows() {
    for (const o of castBase) o.castShadow = o !== bill && (!Q.lowShadow || near.includes(o) || o === pull);
  }
  applyShadows();

  // ---------- הרענון לפי המצלמה ----------
  const last = new THREE.Vector3(1e9, 0, 1e9);
  // (r4-gfx-nature) מה שמאחורי המצלמה לא נשלח ל-GPU: גזרה אופקית ברוחב השדה + CONE_PAD לכל צד; רענון גם כשהמצלמה הסתובבה
  // יותר מ-CONE_TURN. קרוב מ-CONE_KEEP מ' — תמיד (צל של עץ שמאחור נופל לפנים). מבט תלול למטה — בלי סינון
  const CONE_TURN = 0.35, CONE_PAD = 0.5, CONE_KEEP = 40;
  let yaw = 0, vx = 0, vz = 0, cosH = -2; // cosH = ‎-2 — הסינון כבוי
  function aim(cam) {
    if (!cam || !cam.matrixWorld || !cam.projectionMatrix) { cosH = -2; return false; }
    const e = cam.matrixWorld.elements, x = -e[8], z = -e[10], l = Math.sqrt(x * x + z * z);
    if (l < 0.6) { const ch = cosH !== -2; cosH = -2; return ch; }
    const y = Math.atan2(x, z);
    let d = Math.abs(y - yaw); if (d > Math.PI) d = 2 * Math.PI - d;
    const half = Math.atan(1 / Math.max(0.2, cam.projectionMatrix.elements[0]) / l) + CONE_TURN + CONE_PAD * 0.5;
    const c = half > 2.6 ? -2 : Math.cos(half);
    if (d < CONE_TURN && c > cosH - 0.12 && c < cosH + 0.3) return false;
    aimNext[0] = y; aimNext[1] = x / l; aimNext[2] = z / l; aimNext[3] = c;
    return true;
  }
  const aimNext = new Float64Array(4);
  let lastQ = '';
  // מערכים קבועים — בלי הקצאות ברענון (סבב 4)
  const NTY = TREE_TYPES.length;
  const nc = new Int32Array(NTY), mc = new Int32Array(NTY);
  const bushL = [], decorL = [], gl = [];
  let sortX = 0, sortZ = 0;
  const bd = (v, S) => (Math.floor(v / S) + 0.5) * S;
  const byDist = (p, q2) => Math.hypot(bd(p[0], SB) - sortX, bd(p[2], SB) - sortZ) - Math.hypot(bd(q2[0], SB) - sortX, bd(q2[2], SB) - sortZ);
  const byBlockDist = (p, q2) => Math.hypot(bd(p[0], GB) - sortX, bd(p[2], GB) - sortZ) - Math.hypot(bd(q2[0], GB) - sortX, bd(q2[2], GB) - sortZ);
  // רשת ריקה — מוסתרת: בלי קריאת ציור ריקה (החלפת תוכנית ומדים בלי ציור), גם במעבר הצל (סבב 4)
  // extra — מאפיין מופע נוסף לעדכון (aRow של pull, aCell של ה-billboard)
  const commit = (im, n, extra = null) => {
    im.count = n;
    im.visible = n > 0;
    if (!n) return;
    im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
    im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
    if (extra) { extra.clearUpdateRanges(); extra.addUpdateRange(0, n); extra.needsUpdate = true; }
  };
  const stats = { near: 0, mid: 0, far: 0, shrubs: 0, reeds: 0, decor: 0, grass: 0, pendingShrub: 0, pendingGrass: 0, removed };
  // מעתיק ל-pull מופעים מהבלוקים (list) ברדיוס, מהמקום n0 ועד cap (לא כולל), ומחזיר את הסוף. כל רשומה (9 מספרים) = סוג עם kN חתיכות.
  // pass: 0 — הכול · 1 — רק מטילי צל (סוג עם צל, עד SHRUB_SHADOW מ') · 2 — רק השאר. maxR — הטווח; לתפאורה קטנה (DECOR_KINDS.r) טווח קצר יותר
  const castKind = new Array(pullKinds.length).fill(false), rK2 = new Float32Array(pullKinds.length).fill(1), rFr = new Float32Array(pullKinds.length).fill(0.4);
  castKind[K_BUSH] = true;
  DECOR_KINDS.forEach((d, k) => { castKind[K_DECOR + k] = !!d.shadow; rK2[K_DECOR + k] = (d.r || 1) ** 2; rFr[K_DECOR + k] = 0.4 * Math.min(1, d.r || 1); });
  // תפאורה לפי העונה: גודל (0 — לא מצויר) וגוון, לכל סוג: [אביב, קיץ, סתיו, חורף]
  const kS = new Float32Array(pullKinds.length).fill(1), kC = new Float32Array(pullKinds.length * 3).fill(1);
  const ONE = [1, 1, 1], WH_G = [0.3, 0.78, 0.55], BROWN = [0.75, 0.5, 0.42], FRESH = [0.5, 0.95, 0.62], RED = [2.6, 0.62, 0.5];
  const SEA_KIND = {
    anemone: [[1.3, 0, 0, 0.75]], daisy: [[1.35, 0, 0, 0]], lupin: [[1.35, 0, 0, 0]], lily: [[1.1, 0.8, 1.1, 0.8]],
    gold: [[0.85, 1, 1, 0.7], [FRESH, ONE, ONE, [0.72, 0.9, 0.7]]], goldFar: [[0.85, 1, 1, 0.7], [FRESH, ONE, ONE, [0.72, 0.9, 0.7]]], cushion: [[1.1, 1, 0.95, 0.9]],
    wheat: [[0.8, 1, 0, 0.42], [WH_G, ONE, ONE, WH_G]], crop: [[0.9, 1, 0.8, 0.6]], vine: [[0.95, 1, 1, 0.85], [ONE, ONE, RED, BROWN]], apple: [[1, 1, 1, 0.95], [ONE, ONE, [2, 0.8, 0.5], BROWN]],
    bale: [[0, 1, 1, 0]], parasol: [[1, 1, 1, 0]], towel: [[1, 1, 0, 0]], oleander: [[1.08, 1, 0.95, 0.85]], bougain: [[1.08, 1, 0.95, 0.85]],
  };
  const kSea = pullKinds.map((g, k) => { const d = DECOR_KINDS[k - K_DECOR]; if (k < K_DECOR || !d) return null; const id = d.id.replace(/(M|F|W|A|B|\d)$/, ''); return SEA_KIND[id] || null; });
  let kindRev = -1;
  function paintKinds() {
    if (kindRev === LOOK.rev) return;
    kindRev = LOOK.rev;
    const w = LOOK.w, dot = (a) => a[0] * w[0] + a[1] * w[1] + a[2] * w[2] + a[3] * w[3];
    for (let k = 0; k < kSea.length; k++) {
      const q = kSea[k]; if (!q) continue;
      kS[k] = dot(q[0]);
      if (q[1]) for (let e = 0; e < 3; e++) kC[k * 3 + e] = dot(q[1].map((c) => c[e]));
    }
  }
  paintKinds();
  function fillAt(n0, list, cap, maxR2, cx, cz, pass = 0) {
    let n = n0;
    cap = Math.min(cap, PULL_CAP);
    const arr = pull.instanceMatrix.array, carr = pull.instanceColor.array, rw = rowAttr.array;
    for (let li = 0; li < list.length; li++) {
      const a = list[li];
      for (let k = 0; k < a.length; k += 9) {
        const kd = a[k + 8] | 0, kn = kN[kd], ks = kS[kd];
        if (ks < 0.12) continue;
        if (n + kn > cap) return n;
        const dx = a[k] - cx, dz = a[k + 2] - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 > maxR2 * rK2[kd] || (pass && (castKind[kd] && d2 < SHRUB_SHADOW * SHRUB_SHADOW) !== (pass === 1))) continue;
        // מאחורי המצלמה — לא מציירים (קרוב מ-12 מ׳ תמיד: פריט גדול)
        if (d2 > (pass === 1 ? 900 : 144) && dx * vx + dz * vz < cosH * Math.sqrt(d2)) continue;
        const s = a[k + 3] * ks, ro = a[k + 4], c = Math.cos(ro) * s, sn = Math.sin(ro) * s;
        for (let ch = 0; ch < kn; ch++, n++) {
          const o = n * 16;
          arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -sn; arr[o + 3] = 0;
          arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = sn; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0;
          arr[o + 12] = a[k]; arr[o + 13] = a[k + 1]; arr[o + 14] = a[k + 2]; arr[o + 15] = 1;
          carr[n * 3] = a[k + 5] * kC[kd * 3]; carr[n * 3 + 1] = a[k + 6] * kC[kd * 3 + 1]; carr[n * 3 + 2] = a[k + 7] * kC[kd * 3 + 2];
          rw[n] = kRow[kd] + ch + rFr[kd]; // השבר = חלק הטווח של הסוג (לדעיכה בשיידר)
        }
      }
    }
    return n;
  }

  // ---------- סיווג העצים (סבב 4) ----------
  // לולאות קטנות ויציבות: בלולאות על כל 11,128 העצים כל ההשוואות רצות בכל איטרציה (בלי ענף נדיר) — V8 ממטב
  // אותן (OSR) עם משוב מלא כבר ברענון הראשון. ענף שלא רץ לפני המיטוב ("Insufficient type feedback") גרם
  // ל-deopt חוזר בכל רענון — והלולאה רצה במפרש, עם מספר עשרוני "מאוגרף" (הקצאה) לכל חישוב.
  // tCat: 3 קרוב · 2 בינוני · 1 billboard · 0 מחוץ לטווח. nearL/midL — רשימות האינדקסים (בלי ענף: כותבים תמיד, מקדמים לפי התנאי)
  const tCat = new Uint8Array(NT), nearL = new Int32Array(NT), midL = new Int32Array(NT);
  let nNear = 0, nMid = 0, pullN = 0, pullCast = 0;
  function countNear(cx, cy, cz, r2) {
    let cnt = 0;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      cnt += dx * dx + dy * dy + dz * dz < r2 ? 1 : 0;
    }
    return cnt;
  }
  function classify(cx, cy, cz, n2, m2, f2, o2, t2) {
    let nn = 0, nm = 0;
    const k2 = CONE_KEEP * CONE_KEEP;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const sd = dx * vx + dz * vz, inC = d2 < k2 || sd > cosH * Math.sqrt(dx * dx + dz * dz);
      const a = d2 < n2, b = d2 < m2, f = d2 < f2 && (d2 < t2 || tKeep[i] === 1);
      const c = !inC ? 0 : a ? 3 : b ? 2 : f ? 1 : 0;
      tCat[i] = c === 3 && d2 > o2 ? 4 : c; // 4 — קרוב, ובתוך רצועת ההמסה: מצויר גם כ-billboard
      nearL[nn] = i; nn += c === 3 ? 1 : 0;
      midL[nm] = i; nm += c === 2 ? 1 : 0;
    }
    nNear = nn; nMid = nm;
  }
  // low: עץ קרוב = kN[t] מופעים (חתיכות) ב-pull עם אותה מטריצה וצבע; בלי מקום (לא אמור לקרות) — ל-billboard
  // שני סבבים: קודם העצים עד TREE_SHADOW מ' (מטילים צל — pullCast), ואחריהם השאר (שם מספיק הכתם האפוי בקרקע)
  function nearToPull(nn, cx, cz) {
    const pm = pull.instanceMatrix.array, pcl = pull.instanceColor.array, prw = rowAttr.array;
    let pn = 0, pt = 0;
    for (let ps = 0; ps < 2; ps++) {
      for (let j = 0; j < nn; j++) {
        const i = nearL[j], t = tType[i], kn = kN[t], dx = tPos[i * 3] - cx, dz = tPos[i * 3 + 2] - cz;
        if ((dx * dx + dz * dz < TREE_SHADOW * TREE_SHADOW) !== (ps === 0)) continue;
        if (pn + kn > PT_CAP) { tCat[i] = 1; continue; }
        for (let c = 0, r = kRow[t]; c < kn; c++, pn++) {
          for (let e = 0, o = pn * 16, src = i * 16; e < 16; e++) pm[o + e] = tMat[src + e];
          pcl[pn * 3] = tCol[i * 3]; pcl[pn * 3 + 1] = tCol[i * 3 + 1]; pcl[pn * 3 + 2] = tCol[i * 3 + 2];
          prw[pn] = r + c;
        }
        pt++;
      }
      if (ps === 0) pullCast = pn;
    }
    pullN = pn;
    return pt;
  }
  // medium/high: InstancedMesh לכל סוג; בלי מקום (לא אמור לקרות) — לרמת הביניים (toMid) או ל-billboard
  function nearToTypes(nn, toMid) {
    for (let j = 0; j < nn; j++) {
      const i = nearL[j], t = tType[i];
      if (nc[t] >= near[t].instanceMatrix.count) { if (toMid) midL[nMid++] = i; else tCat[i] = 1; continue; }
      put(near[t], nc[t]++, i);
    }
  }
  function midToTypes(nm) {
    for (let j = 0; j < nm; j++) { const i = midL[j], t = tType[i]; put(mid[t], mc[t]++, i); }
  }
  function put(im, k, i) {
    const ia = im.instanceMatrix.array, ca = im.instanceColor.array;
    for (let e = 0, o = k * 16, src = i * 16; e < 16; e++) ia[o + e] = tMat[src + e];
    ca[k * 3] = tCol[i * 3]; ca[k * 3 + 1] = tCol[i * 3 + 1]; ca[k * 3 + 2] = tCol[i * 3 + 2];
  }
  function toBill() {
    const bmat = bill.instanceMatrix.array, bcl = bill.instanceColor.array, bcell = bill.geometry.attributes.aCell.array;
    let fc = 0;
    for (let i = 0; i < NT; i++) {
      if (tCat[i] !== 1 && tCat[i] !== 4) continue;
      for (let e = 0, o = fc * 16, src = i * 16; e < 16; e++) bmat[o + e] = tBill[src + e]; // בלי subarray (הקצאה)
      bcl[fc * 3] = tCol[i * 3]; bcl[fc * 3 + 1] = tCol[i * 3 + 1]; bcl[fc * 3 + 2] = tCol[i * 3 + 2];
      bcell[fc] = tType[i] + tRot[i];
      fc++;
    }
    return fc;
  }

  // sync=true (מצב בדיקה / קפיצה של המצלמה) — בונה את כל הבלוקים החסרים מיד; אחרת עד budget בלוקים בפריים
  // boost — קפיצה של המצלמה: עד BOOST_MS מ"ש לפריים במקום מספר בלוקים קבוע, עד שהכול בנוי
  const BOOST_MS = 4;
  let boosting = false;
  function refresh(cam, sync = false, qualityLevel = '', view = null, boost = false) {
    if (boost && !sync) boosting = true;
    if (qualityLevel && QUALITY[qualityLevel] && QUALITY[qualityLevel] !== Q) { const p0 = Q.pull; Q = QUALITY[qualityLevel]; applyShadows(); if (!!Q.pull !== !!p0) { grassBlocks.clear(); decorBlocks.clear(); shrubBlocks.clear(); } }
    const cx = cam.x, cy = cam.y, cz = cam.z;
    const moved = Math.hypot(cx - last.x, cz - last.z, (cy - last.y) * 0.5);
    const qk = qualityLevel || '';
    const pending = stats.pendingShrub + stats.pendingGrass > 0;
    aimNext[3] = -2;
    const turned = aim(view);
    // r5-fly: בטיסה מהירה 6 מ' הם עשירית שנייה — ממיינים את 11 אלף העצים מחדש כל 6–26 מ' לפי הגובה (ברחוב: 6)
    const sea = paintTrees(); if (sea) paintKinds();
    if (moved < 6 + 20 * FV.k && qk === lastQ && !pending && !turned && !sea) return false;
    if (turned) { yaw = aimNext[0]; vx = aimNext[1]; vz = aimNext[2]; cosH = aimNext[3]; }
    lastQ = qk;
    last.set(cx, cy, cz);
    // עצים
    let n2 = Q.near * Q.near;
    const m2 = Q.mid * Q.mid, f2 = Q.far * Q.far;
    let cnt = countNear(cx, cy, cz, n2);
    while (cnt > Q.nearCap && n2 > 400) { n2 *= 0.75; cnt = countNear(cx, cy, cz, n2); }
    // בלי billboard — כל מה שבטווח הרחוק ברמת הביניים
    // ההמסה בין הקרוב ל-billboard — רק כשאין רמת ביניים (low)
    const nr = Math.sqrt(n2), fadeOn = bill && !Q.mid;
    uniforms.uFade.value.x = fadeOn ? nr - MARGIN : 1e6; uniforms.uFade.value.w = fadeOn ? nr - MARGIN : -1e6;
    classify(cx, cy, cz, n2, bill ? m2 : f2, bill ? f2 : 0, fadeOn ? Math.max(0, nr - 2 * MARGIN - FADE) ** 2 : 1e12, bill ? (Q.far * 0.55) ** 2 : f2);
    nc.fill(0); mc.fill(0);
    const pullOn = !!Q.pull;
    let pn = 0, pt = 0; // pull: מופעים (חתיכות), עצים
    if (pullOn) { pt = nearToPull(nNear, cx, cz); pn = pullN; } else nearToTypes(nNear, n2 <= m2 || !bill);
    midToTypes(nMid);
    const fc = bill ? toBill() : 0;
    let sn = pt, sm = 0;
    for (let k = 0; k < NTY; k++) { commit(near[k], nc[k]); commit(mid[k], mc[k]); sn += nc[k]; sm += mc[k]; }
    if (bill) commit(bill, fc, bill.geometry.attributes.aCell);
    stats.near = sn; stats.mid = sm; stats.far = fc;

    // שיחים ותפאורה טבעית — בלוקים של 128 מ'
    const ground = heightAt(cx, cz);
    const above = cy - Math.max(0, ground);
    // r5-fly: מכלי טיס הטווח לא גדל עם הגובה (הוא נועד לתצפית עומדת), ומעל הטווח עצמו לא בונים בלוקי שיחים בכלל
    const hi = Math.min(200, Math.max(0, above) * 0.6) * (1 - FV.k), under = FV.k >= 1 && above > Math.max(Q.shrubR, Q.decorR);
    const sR = Q.shrubR + hi, dR = Q.decorR + hi, bR = Math.max(sR, dR);
    uniforms.uFade.value.y = Math.min(sR, dR);
    bushL.length = 0; decorL.length = 0;
    const tEnd = boosting && !sync ? performance.now() + BOOST_MS : 0;
    let budget = sync || boosting ? 1e9 : FV.fast ? 1 : 2;
    let pendS = 0;
    const b0 = Math.floor((cx - bR) / SB), b1 = Math.floor((cx + bR) / SB), c0 = Math.floor((cz - bR) / SB), c1 = Math.floor((cz + bR) / SB);
    if (!under) for (let bz = c0; bz <= c1; bz++) for (let bx = b0; bx <= b1; bx++) {
      if (bx < 0 || bx * SB >= MAP || bz * SB >= MAP || (bz < 0 && !northBlock(bx * SB, bz * SB, SB))) continue;
      const key = bx * 1000 + bz;
      let a = shrubBlocks.get(key), d = decorBlocks.get(key);
      if (!a) {
        if (budget <= 0) { pendS++; continue; }
        budget--;
        if (tEnd && performance.now() > tEnd) budget = 0;
        a = genShrubBlock(bx, bz);
        shrubBlocks.set(key, a);
      }
      if (!d) {
        if (budget <= 0) { pendS++; bushL.push(a); continue; }
        budget--;
        if (tEnd && performance.now() > tEnd) budget = 0;
        d = genDecorBlock(bx, bz);
        decorBlocks.set(key, d);
      }
      if (a.length) bushL.push(a);
      if (d.length) decorL.push(d);
    }
    // הקרובים קודם (למכסה)
    sortX = cx; sortZ = cz;
    bushL.sort(byDist); decorL.sort(byDist);
    const sCap = Q.shrubCap, dCap = Q.decorCap;
    let casters;
    if (pullOn) {
      // low: אחרי העצים הקרובים, בלי צל
      casters = pullCast;
      const n0 = pn;
      pn = fillAt(pn, bushL, pn + sCap, sR * sR, cx, cz);
      const n1 = pn;
      pn = fillAt(pn, decorL, pn + dCap, dR * dR, cx, cz);
      stats.shrubs = n1 - n0; stats.decor = pn - n1;
    } else {
      // medium/high: מטילי הצל קודם (שיחים, תפאורה גבוהה), ואחריהם השאר
      const c1n = fillAt(0, bushL, sCap, sR * sR, cx, cz, 1);
      casters = fillAt(c1n, decorL, c1n + dCap, dR * dR, cx, cz, 1);
      pn = fillAt(casters, bushL, sCap + casters - c1n, sR * sR, cx, cz, 2);
      stats.shrubs = pn - (casters - c1n);
      const n2p = pn;
      pn = fillAt(pn, decorL, pn + dCap - (casters - c1n), dR * dR, cx, cz, 2);
      stats.decor = pn - n2p + casters - c1n;
    }
    stats.pendingShrub = pendS;
    // דשא קרוב
    let pendG = 0;
    stats.grass = 0;
    if (Q.grassR > 0 && above < 40) {
      const gR = Q.grassR;
      uniforms.uFade.value.z = gR;
      gl.length = 0;
      let gb = sync || (boosting && performance.now() < tEnd) ? 1e9 : boosting ? 1 : 2;
      const g0 = Math.floor((cx - gR) / GB), g1 = Math.floor((cx + gR) / GB), h0 = Math.floor((cz - gR) / GB), h1 = Math.floor((cz + gR) / GB);
      for (let bz = h0; bz <= h1; bz++) for (let bx = g0; bx <= g1; bx++) {
        if (bx < 0 || bx * GB >= MAP || bz * GB >= MAP || (bz < 0 && !northBlock(bx * GB, bz * GB, GB))) continue;
        const key = bx * 1000 + bz;
        let a = grassBlocks.get(key);
        if (!a) {
          if (gb <= 0) { pendG++; continue; }
          gb--;
          if (tEnd && performance.now() > tEnd) gb = 0;
          a = genGrassBlock(bx, bz);
          grassBlocks.set(key, a);
        }
        if (a.length) gl.push(a);
      }
      gl.sort(byBlockDist);
      const n0 = pn;
      pn = fillAt(pn, gl, pn + Q.grassCap, (gR + 1) * (gR + 1), cx, cz);
      stats.grass = pn - n0;
      // ניקוי בלוקים רחוקים
      if (grassBlocks.size > 400) for (const [k] of grassBlocks) { const bx = Math.round(k / 1000), bz = k - bx * 1000; if (Math.hypot(bx * GB - cx, bz * GB - cz) > gR * 3) grassBlocks.delete(k); }
    }
    stats.pendingGrass = pendG;
    if (!pendS && !pendG) boosting = false;
    // בצל — רק המטילים (onBeforeShadow), ובלי מטילים — בלי צל (בלי קריאה ריקה)
    pullTrees = casters; pullAll = pn;
    commit(pull, pn, rowAttr);
    pull.castShadow = pullTrees > 0;
    return true;
  }

  // סטטיים (המקומות במטריצות המופעים) — בלי חישוב המטריצה המקומית בכל פריים (scene.updateMatrixWorld)
  group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });

  let tGrid = null; const tHits = [];
  return {
    group,
    uniforms,
    refresh,
    stats,
    count: NT,
    setTime(t) { uniforms.uTime.value = t; },
    // המסכות השתנו (הריצוף של העיר נוסף): בונים מחדש את הבלוקים ברענון הבא
    invalidate() { shrubBlocks.clear(); decorBlocks.clear(); grassBlocks.clear(); last.set(1e9, 0, 1e9); },
    setWind(w) { uniforms.uWind.value = w; },
    // המרחק מהמצלמה אל השחקן; רחוק מ-NEAR_MAX (סצנה, תמונה, מבט-על) — רק מה שממש צמוד לעדשה נמס
    setNear(d) { uniforms.uNear.value.set(d > NEAR_MAX ? 2.2 : Math.max(2.2, d - 1), d > NEAR_MAX ? 2.2 : 3.2); },
    // גזעים להתנגשות של הרכב של השחקן (vehicles): [{x, z, r, h, id}] לתוך out. רק עצים שמצוירים (keptOut — "רחוקים")
    // לפי תאים של 32 מ' (r5-cpu: קודם מעבר על כל אלפי העצים בכל 2 מ' של נסיעה); אותה תוצאה באותו סדר
    trunksNear(x, z, r, out) {
      if (!tGrid) {
        tGrid = new Map();
        for (let i = 0; i < NT; i++) { const k = Math.floor(tPos[i * 3] / 32) * 4096 + Math.floor(tPos[i * 3 + 2] / 32), l = tGrid.get(k); if (l) l.push(i); else tGrid.set(k, [i]); }
      }
      tHits.length = 0;
      for (let cx = Math.floor((x - r) / 32); cx <= Math.floor((x + r) / 32); cx++) for (let cz = Math.floor((z - r) / 32); cz <= Math.floor((z + r) / 32); cz++) { const l = tGrid.get(cx * 4096 + cz); if (l) for (let k = 0; k < l.length; k++) tHits.push(l[k]); }
      if (tHits.length > 1) tHits.sort((a, b) => a - b);
      for (let q = 0; q < tHits.length; q++) {
        const i = tHits[q];
        const dx = tPos[i * 3] - x, dz = tPos[i * 3 + 2] - z;
        if (dx > r || dx < -r || dz > r || dz < -r) continue;
        out.push({ x: tPos[i * 3], y: tPos[i * 3 + 1], z: tPos[i * 3 + 2], r: 0.2, id: 'tree:' + i });
      }
      return out;
    },
    treesNear(x, z, r) {
      let n = 0;
      for (let i = 0; i < NT; i++) { const dx = tPos[i * 3] - x, dz = tPos[i * 3 + 2] - z; if (dx * dx + dz * dz <= r * r) n++; }
      return n;
    },
    dispose() {
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      if (atlas) atlas.dispose();
      if (leaf) leaf.dispose();
      if (depthMat) depthMat.dispose();
      pullDepth.dispose();
      vtex.dispose();
    },
  };
}

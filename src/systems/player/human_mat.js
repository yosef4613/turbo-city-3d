// החומר היחיד של כל הדמויות (יוסף, דמויות הסיפור, נוסעים): MeshStandardMaterial אחד = קריאת ציור אחת לדמות ותוכנית שיידר אחת.
// לכל קודקוד aK = (חספוס, סוג): ‏0 חלק · 1 בד (טקסטורת הקפלים המשותפת: נורמל + הצללה) · 2 פנים (מפת הראש של הדמות: צבע + חספוס) · 3 עור.
// העור: "עטיפת אור" זולה — המעבר לצל רך ואדמדם (פיזור תת־עורי מקורב), בלי מראה פלסטי.
import * as THREE from 'three';
import { clothTexture } from './cloth_tex.js';

const DIFFUSE_LINE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
// hkHair (כמה שיער בפיקסל) מחושב ב-map_fragment, אבל הפונקציה הזאת מוגדרת לפניו — ולכן משתנה גלובלי
const SKIN_WRAP = `
  if ( vHk.y > 1.5 && vHk.y < 3.5 ) {
    float tcNL = dot( geometryNormal, directLight.direction );
    float tcWrap = saturate( ( tcNL + 0.42 ) / 1.42 );
    // (r7-look) render/shadows.js לא מחשב אור במשטח שפונה הלאה מהשמש, ולכן האור שעוטף את העור נקטע שם בבת אחת — כתמים בקצוות
    // חדים על הלחי, המצח והזקן. כאן הוא דועך לאפס בדיוק עד הקו הזה. (בזקן ובשיער — בלי עטיפה: הם לא עור)
    float tcSoft = tcNL * ( 1.0 - 0.62 * exp( -tcNL * 3.6 ) );
    vec3 tcSss = vec3( 0.60, 0.25, 0.15 ) * max( tcWrap - saturate( tcNL ), 0.0 ) * smoothstep( 0.0, 0.34, tcNL ) * ( 1.0 - tcHair );
    irradiance *= tcSoft / max( tcNL, 1e-3 );
    reflectedLight.directDiffuse += ( irradiance * ( 1.0 - F ) + directLight.color * tcSss ) * diffuseBRDF;
  } else reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
`;
const FILL = { value: 0.04 };
// עוצמת אור המילוי (0 … 0.4) — מעודכנת מ-npc/index.js לפי השעה
export function setHumanFill(v) { FILL.value = Math.max(0, Math.min(0.4, v)); }

let WHITE = null;
function whiteTex() {
  if (!WHITE) { WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 140]), 1, 1); WHITE.colorSpace = THREE.SRGBColorSpace; WHITE.needsUpdate = true; }
  return WHITE;
}

// fill — אובייקט uniform משלו לאור המילוי (ברירת המחדל: המשותף)
export function makeHumanMaterial(name = 'human', fill = FILL) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.5, map: whiteTex(), normalMap: clothTexture(), normalScale: new THREE.Vector2(1.35, 1.35) });
  m.name = name;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNpcFill = fill;
    sh.vertexShader = 'attribute vec2 aK;\nvarying vec2 vHk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vHk = aK * vec2( 1.0 / 255.0, 1.0 );');
    let f = 'varying vec2 vHk;\nuniform float uNpcFill;\nfloat tcHair = 0.0;\n' + sh.fragmentShader;
    f = f.replace('#include <map_fragment>', `
  if ( vHk.y > 3.5 ) { // צל המגע: דעיכה בנקודות (4x4)
    ivec2 hkP = ivec2( gl_FragCoord.xy ) & 3;
    int hkB = ( ( hkP.x ^ hkP.y ) & 1 ) * 8 + ( hkP.y & 1 ) * 4 + ( ( ( hkP.x ^ hkP.y ) >> 1 ) & 1 ) * 2 + ( ( hkP.y >> 1 ) & 1 );
    if ( vHk.x < ( float( hkB ) + 0.5 ) / 16.0 ) discard;
  }
  vec4 hkCloth = texture2D( normalMap, vNormalMapUv );
  float hkIsCloth = step( 0.5, vHk.y ) * step( vHk.y, 1.5 );
  float hkIsFace = step( 1.5, vHk.y ) * step( vHk.y, 2.5 );
  vec4 hkFace = texture2D( map, vMapUv );
  // שערות: מפת הפנים (256²) מטושטשת מקרוב. במקום שיש שיער או זקן (החספוס שלה גבוה מזה של עור) — קווצות דקות לאורך הצמיחה
  float hkHair = hkIsFace * smoothstep( 0.565, 0.595, hkFace.a );
  tcHair = hkHair;
  if ( hkHair > 0.01 ) {
    // הצפיפות מתחלקת בחצי כשהקווצות מצטופפות (בקודקוד הראש) או מתרחקות — תמיד קווצות ברוחב של כמה פיקסלים
    float hkW = fwidth( vMapUv.x ) * 520.0, hkL = exp2( clamp( ceil( log2( max( hkW, 1e-4 ) / 0.42 ) ), 0.0, 4.0 ) );
    float hkU = vMapUv.x * 520.0 / hkL + sin( vMapUv.y * 19.0 + vMapUv.x * 31.0 ) * 1.5;
    float hkA = fract( hkU ) * 2.0 - 1.0, hkI = fract( sin( floor( hkU ) * 12.9898 ) * 43758.5453 );
    float hkS = ( 1.0 - hkA * hkA ) * ( 0.55 + 0.9 * hkI ) + 0.35 * sin( vMapUv.y * 130.0 + hkI * 40.0 ) * hkI;
    hkFace.rgb *= mix( 1.0, 0.70 + 0.46 * hkS, hkHair * ( 1.0 - smoothstep( 6.0, 14.0, hkW ) ) );
  }
  diffuseColor.rgb *= mix( vec3( mix( 1.0, hkCloth.b * 2.0, hkIsCloth ) ), hkFace.rgb, hkIsFace );
`);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vHk.x, hkFace.a, hkIsFace );');
    f = f.replace('#include <normal_fragment_maps>', `
  if ( hkIsCloth > 0.5 ) {
    vec3 hkN = vec3( hkCloth.xy * 2.0 - 1.0, 0.0 );
    hkN.z = sqrt( max( 0.05, 1.0 - dot( hkN.xy, hkN.xy ) ) );
    hkN.xy *= normalScale;
    normal = normalize( tbn * hkN );
  }
`);
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ( vHk.y > 1.5 && vHk.y < 3.5 ? vec3( 0.075, 0.056, 0.046 ) + uNpcFill * vec3( 1.1, 0.95, 0.85 ) : vec3( uNpcFill ) ) * ( 0.5 + 0.55 * saturate( normal.z ) );');
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment;
    if (chunk && chunk.includes(DIFFUSE_LINE)) f = f.replace('#include <lights_physical_pars_fragment>', chunk.replace(DIFFUSE_LINE, SKIN_WRAP));
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'tc-human-4';
  return m;
}

// מאגר: חומר ששוחרר חוזר לכאן ולא נזרק (כדי שתוכנית השיידר לא תימחק ותתקמפל שוב באמצע המשחק)
const POOL = [];
export function takeMaterial(face) {
  const m = POOL.pop() || makeHumanMaterial();
  m.map = face || whiteTex();
  return m;
}
export function giveMaterial(m) { m.map = whiteTex(); POOL.push(m); }

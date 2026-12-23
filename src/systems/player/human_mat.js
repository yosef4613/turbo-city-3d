// החומר היחיד של כל הדמויות (יוסף, דמויות הסיפור, נוסעים): MeshStandardMaterial אחד = קריאת ציור אחת לדמות ותוכנית שיידר אחת.
// לכל קודקוד aK = (חספוס, סוג): ‏0 חלק · 1 בד (טקסטורת הקפלים המשותפת: נורמל + הצללה) · 2 פנים (מפת הראש של הדמות: צבע + חספוס) · 3 עור.
// העור: "עטיפת אור" זולה — המעבר לצל רך ואדמדם (פיזור תת־עורי מקורב), בלי מראה פלסטי.
import * as THREE from 'three';
import { clothTexture } from './cloth_tex.js';

const DIFFUSE_LINE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const SKIN_WRAP = `
  if ( vHk.y > 1.5 && vHk.y < 3.5 ) {
    float tcNL = dot( geometryNormal, directLight.direction );
    float tcWrap = saturate( ( tcNL + 0.42 ) / 1.42 );
    vec3 tcSss = vec3( 0.55, 0.22, 0.13 ) * max( tcWrap - saturate( tcNL ), 0.0 );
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
    let f = 'varying vec2 vHk;\nuniform float uNpcFill;\n' + sh.fragmentShader;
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
  m.customProgramCacheKey = () => 'tc-human-3';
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

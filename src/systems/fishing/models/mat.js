// דיג — חומר אחד ותוכנית שיידר אחת לכל הדגמים (MeshStandard + תוספת). כל רשת היא InstancedMesh, ולכל מופע שלושה מספרי הנפשה
// שיושבים ב-instanceColor (לא צבע): x — פאזה, y — משרעת, z — כיפוף. כך אין uniform לכל דג ואין החלפת תוכנית בין הדגמים.
// aMv = (a, b, c, מצב): 1 שחייה לצדדים (a משקל, b פאזה לאורך הגוף, c משקל הכיפוף; שבר המצב — נפנוף סנפיר החזה)
//   2 שחייה מלמעלה למטה (דג משה רבנו) · 3 חכה (a מקום 0–1 בחלק הגמיש, b חזקת הגמישות, c אורך החלק הגמיש)
//   4 סיבוב סביב ציר החכה (a יחס) · 5 סיבוב סביב הציר הרוחבי (ידית הסליל) · 6 כנף של ציפור (a משקל, b פיגור) · 7 חוט: סרט דק
//   שפונה למצלמה, לא דק מפיקסל (a צד ‎±1, b חצי רוחב במ'; הנורמל = כיוון החוט)
// aSf = (חספוס, מתכתיות, קשקשים לאורך הגוף, סנפיר/שקיפות). האלפא של האטלס: כמה כסוף (ברק מתכתי וצבעי קשת).
import * as THREE from 'three';
import { atlasTexture } from './paint.js';

export const VIEW = { value: new THREE.Vector2(1 / 720, 1) }; // x — 1/גובה הציור בפיקסלים
let mat = null;

const VPARS = /* glsl */`
attribute vec4 aSf; attribute vec4 aMv;
uniform vec2 uFishView;
varying vec4 vSf; varying vec2 vBody;
vec2 fRot( vec2 p, float a ) { float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
void fMove( inout vec3 p, inout vec3 n, vec3 A ) {
  float mode = floor( aMv.w + 0.001 );
  if ( mode < 0.5 ) return;
  if ( mode < 2.5 ) {
    // צירים: ‎s לאורך הגוף (‎-z = ראש), o — הצד שאליו נעים
    bool vert = mode > 1.5;
    float o = vert ? p.y : p.x, no = vert ? n.y : n.x, s = p.z, ns = n.z;
    float K = aMv.y / max( s + 0.5, 0.05 ), ph = A.x - aMv.y;
    float sl = - A.y * aMv.x * K * cos( ph );
    o += A.y * aMv.x * sin( ph );
    float fl = fract( aMv.w + 0.0005 );
    if ( fl > 0.01 ) { float f = sin( A.x * 0.55 + 1.0 ) * fl * 0.16; o += sign( o ) * f; }
    ns -= sl * no;
    float k = A.z * aMv.z;
    if ( abs( k ) > 0.002 ) {
      float s0 = s + 0.08, a = k * s0, c = cos( a ), q = sin( a );
      s = q / k - o * q - 0.08; o = ( 1.0 - c ) / k + o * c;
      float n0 = no, n1 = ns; no = n0 * c + n1 * q; ns = n1 * c - n0 * q;
    }
    p.z = s; n.z = ns;
    if ( vert ) { p.y = o; n.y = no; } else { p.x = o; n.x = no; }
  } else if ( mode < 3.5 ) {
    float s = aMv.x, L = aMv.z, z0 = p.z + s * L;
    // אינטגרל של הכיוון לאורך החלק הגמיש (סימפסון, 4 קטעים) — אותו חישוב ב-rods.js לקצה החכה
    float a = 0.0, dy = 0.0, dz = 1.0;
    for ( int i = 1; i <= 4; i ++ ) { a = A.z * pow( s * float( i ) * 0.25, aMv.y ); float w = i == 4 ? 1.0 : ( i == 2 ? 2.0 : 4.0 ); dy += w * sin( a ); dz += w * cos( a ); }
    float h = s * L / 12.0, c = cos( a ), q = sin( a ), off = p.y;
    vec3 ctr = vec3( 0.0, - dy * h, z0 - dz * h );
    vec3 r = vec3( p.x, off * c, - off * q );
    // לא דקה מפיקסל וקצת גם מרחוק
    vec3 wp = ( modelMatrix * instanceMatrix * vec4( ctr, 1.0 ) ).xyz;
    float px = distance( wp, cameraPosition ) * uFishView.x / projectionMatrix[ 1 ][ 1 ] * 2.0, rl = max( length( r ), 1e-5 );
    if ( rl < 0.02 ) r *= max( 1.0, 0.75 * px / rl );
    p = ctr + r;
    n = vec3( n.x, n.y * c + n.z * q, n.z * c - n.y * q );
    // side: הטיית הכיפוף לצד
    p.xy = vec2( p.x + A.y * ( - ctr.y ) , p.y * ( 1.0 - 0.3 * abs( A.y ) ) );
  } else if ( mode < 4.5 ) { p.xy = fRot( p.xy, A.x * aMv.x ); n.xy = fRot( n.xy, A.x * aMv.x ); }
  else if ( mode < 5.5 ) { p.yz = fRot( p.yz, A.x * aMv.x ); n.yz = fRot( n.yz, A.x * aMv.x ); }
  else if ( mode < 6.5 ) {
    float sd = sign( p.x ), a = ( A.z + A.y * sin( A.x - aMv.y ) ) * aMv.x;
    vec2 d = fRot( vec2( abs( p.x ), p.y ), a ); p.x = d.x * sd; p.y = d.y;
    vec2 m = fRot( vec2( n.x * sd, n.y ), a ); n.x = m.x * sd; n.y = m.y;
  } else {
    vec3 wp = ( modelMatrix * instanceMatrix * vec4( p, 1.0 ) ).xyz, V = cameraPosition - wp;
    float d = length( V ), px = d * uFishView.x / projectionMatrix[ 1 ][ 1 ] * 2.0;
    vec3 sd = cross( n, V / max( d, 1e-4 ) ); float sl = max( length( sd ), 1e-4 );
    p += sd / sl * aMv.x * max( aMv.y, px * 0.62 );
    n = V / max( d, 1e-4 );
  }
}
`;
const FPARS = /* glsl */`
varying vec4 vSf; varying vec2 vBody;
float fH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float fSilver, fScale, fRnd;
`;

export function fishMaterial() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlasTexture(), roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  mat.name = 'fishing-models';
  mat.envMapIntensity = 1;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFishView = VIEW;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VPARS)
      .replace('#include <color_vertex>', 'vColor = vec4( color, 1.0 ); vSf = aSf; vBody = vec2( position.z + 0.5, uv.y );')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 fPos = position; fMove( fPos, objectNormal, instanceColor.rgb );')
      .replace('#include <begin_vertex>', 'vec3 transformed = fPos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FPARS)
      .replace('#include <map_fragment>', /* glsl */`
        vec4 fTex = texture2D( map, vMapUv );
        diffuseColor.rgb *= fTex.rgb;
        fSilver = vSf.z > 0.5 ? fTex.a : 0.0; fScale = 0.0; fRnd = 0.5;
        if ( vSf.z > 0.5 ) {
          // קשקשים: שורות מוסטות של קשתות; לכל קשקש בהירות וברק משלו, שפה כהה. נעלם כשהקשקש קטן מפיקסל
          vec2 q = vec2( vBody.x, vBody.y * 1024.0 / 170.0 * 0.62 ) * vSf.z;
          float fw = max( fwidth( q.x ), fwidth( q.y ) ), row = floor( q.y );
          float k = 1.0 - smoothstep( 0.22, 0.6, fw );
          if ( k > 0.0 ) {
            vec2 c = vec2( q.x + 0.5 * mod( row, 2.0 ), q.y ), id = floor( c ), f = fract( c ) - vec2( 0.0, 0.5 );
            float e = f.x - ( 1.0 - 1.6 * f.y * f.y ) * 0.92; if ( e > 0.0 ) id.x += 1.0;
            fRnd = fH( id + 3.7 ); fScale = k;
            float edge = smoothstep( 0.0, 0.22, abs( e ) );
            diffuseColor.rgb *= mix( 1.0, ( 0.76 + 0.24 * edge ) * ( 0.93 + 0.14 * fRnd ), k );
          }
        }`)
      // בלילה הדג ביד עדיין נראה: מעט מהצבע שלו עצמו
      .replace('#include <emissivemap_fragment>', 'if ( vSf.z > 0.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.045;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vSf.x - 0.12 * fSilver + ( fRnd - 0.5 ) * 0.22 * fScale, 0.04, 1.0 );')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp( vSf.y + 0.34 * fSilver, 0.0, 1.0 );')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        if ( fScale > 0.0 ) normal = normalize( normal + ( vec3( fRnd, fract( fRnd * 7.31 ), fract( fRnd * 17.7 ) ) - 0.5 ) * 0.2 * fScale );
        if ( fSilver > 0.02 ) {
          float nv = saturate( dot( normal, normalize( vViewPosition ) ) );
          vec3 ir = 0.5 + 0.5 * cos( 6.2832 * ( nv * 1.25 + vec3( 0.0, 0.33, 0.62 ) + 0.25 * fRnd ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), 0.72 + 0.56 * ir, 0.42 * fSilver );
        }`)
      // סנפיר: אור שעובר דרכו מאיר גם את הצד המוצל
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.0 + 0.7 * vSf.w + 0.75 * fSilver; // כסף בצל: מחזיר את אור הסביבה מכל הצדדים`);
  };
  mat.customProgramCacheKey = () => 'fishing-models-3';
  return mat;
}
export function disposeMaterial() { if (mat) { mat.dispose(); mat = null; } }

const _m = new THREE.Matrix4();
// רשת אחת: InstancedMesh עם מופע אחד (או n), והמערך של מספרי ההנפשה
export function fishInst(geo, n = 1) {
  const m = new THREE.InstancedMesh(geo, fishMaterial(), n);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < n; i++) m.setMatrixAt(i, _m);
  m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
  return m;
}
export function setAnim(mesh, i, x, y, z) {
  const a = mesh.instanceColor, o = i * 3, A = a.array;
  A[o] = x; A[o + 1] = y; A[o + 2] = z; a.needsUpdate = true;
}

// בעלי החיים — חומר אחד ותוכנית שיידר אחת לכל המינים. כל מין הוא InstancedMesh אחד (קריאת ציור אחת), וכל התנועה בשיידר.
// לכל מופע:
//   iA = (פאזת הצעד/הנפנוף, משרעת, תנוחה 0 A … 1 B, זרע)
//   iB = (ראש למעלה/למטה, ראש לצד, זנב / נדנוד ראש של ציפור, נוסף: כנף — זווית בסיס · רצועה 0/1 · ליקוק כפה 0–1)
//   iC = (צבע ראשי ארוז, פסים / עוצמת הגוון, צבע שני ארוז, כמה לבן) — putCol
import * as THREE from 'three';
import { planarAttrs } from '../../shared/planar.js';
import { RIG } from './kit.js';

export const ATTRS = ['iA', 'iB', 'iC'];

const VPARS = /* glsl */`
attribute vec3 aPosB; attribute vec4 aNor, aCol, aRig, aPiv, iA, iB, iC;
uniform float uAnT;
varying vec4 vAc, vAi, vAd; varying vec3 vAo;
vec3 aUnpack( float f ) { return vec3( mod( f, 256.0 ), mod( floor( f / 256.0 ), 256.0 ), floor( f / 65536.0 ) ) / 255.0 * 2.0; } // עד 2 — גם לבן מואר (נתז)
vec3 aOct( vec2 e ) { vec3 v = vec3( e, 1.0 - abs( e.x ) - abs( e.y ) ); if ( v.z < 0.0 ) v.xy = ( 1.0 - abs( v.yx ) ) * vec2( v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0 ); return normalize( v ); }
vec2 aRot( vec2 p, float a ) { float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
void aMove( inout vec3 p, out vec3 n ) {
  float m = clamp( iA.z, 0.0, 1.0 ), w = aRig.y, k = floor( aRig.x + 0.5 );
  p = mix( p, aPosB, m ); n = normalize( mix( aOct( aNor.xy ), aOct( aNor.zw ), m ) );
  if ( k < 0.5 ) return;
  if ( k > 7.5 ) { // (r8-safari) רעמה, אוזן גדולה, חדק
    vec2 pv = k > 8.5 && k < 9.5 ? aPiv.zw : mix( aPiv.xy, aPiv.zw, m ), q;
    if ( k < 8.5 ) p = mix( vec3( 0.0, pv ), p, iB.w );
    else if ( k < 9.5 ) { float sd = sign( aPiv.x ), a = w * ( 0.1 + 0.16 * sin( uAnT * 1.6 + iA.w * 40.0 ) + 0.5 * iB.w ) * sd; q = aRot( vec2( p.x - aPiv.x, p.z - aPiv.y ), a ); p.x = aPiv.x + q.x; p.z = aPiv.y + q.y; n.xz = aRot( n.xz, a ); w = 1.0; }
    else { p.x += w * w * iB.z * 6.0 * sin( uAnT * 0.9 + iA.w * 40.0 - w * 1.5 ) * ( 1.0 - 0.7 * m ); w = 1.0; }
    q = aRot( p.yz - pv, iB.x * w ); p.yz = pv + q; n.yz = aRot( n.yz, iB.x * w );
    q = aRot( vec2( p.z - pv.y, p.x ), iB.y * w * w ); p.z = pv.y + q.x; p.x = q.y; q = aRot( n.zx, iB.y * w * w ); n.z = q.x; n.x = q.y;
  } else if ( k < 1.5 ) { // ראש: סביב ציר בבסיס הצוואר (y, z לכל תנוחה)
    vec2 pv = mix( aPiv.xy, aPiv.zw, m ), q;
    float a = iB.x * w, b = iB.y * w * w;
    q = aRot( p.yz - pv, a ); p.yz = pv + q; n.yz = aRot( n.yz, a );
    q = aRot( vec2( p.z - pv.y, p.x ), b ); p.z = pv.y + q.x; p.x = q.y; q = aRot( n.zx, b ); n.z = q.x; n.x = q.y;
    p.z += iB.z * w * aRig.z;
  } else if ( k < 2.5 || k > 6.5 ) { // רגל: צעד, והכף עולה בחזרה קדימה
    float f = iA.x + aRig.z, s = sin( f ), c = max( cos( f ), 0.0 );
    p.z += w * iA.y * s * ( 1.0 - m ); p.y += w * w * iA.y * aRig.w * c * ( 1.0 - m );
    if ( k > 6.5 ) p += aPiv.xyz * pow( w, 1.4 ) * iB.w * ( 1.0 + 0.10 * sin( uAnT * 9.0 + iA.w * 20.0 ) );
  } else if ( k < 3.5 ) { // כנף: סביב הכתף, הקצה בפיגור
    float sd = sign( aPiv.x ), a = ( iB.w + iA.y * sin( iA.x - aRig.z ) ) * w * m;
    vec2 q = aRot( vec2( ( p.x - aPiv.x ) * sd, p.y - aPiv.y ), a ); p.x = aPiv.x + q.x * sd; p.y = aPiv.y + q.y;
    q = aRot( vec2( n.x * sd, n.y ), a ); n.x = q.x * sd; n.y = q.y;
  } else if ( k < 4.5 ) { p.x += w * w * iB.z * sin( uAnT * aRig.z + iA.w * 40.0 - w * 1.8 ); }
  else if ( k < 5.5 ) { p.y += w * iA.y * sin( iA.x - aRig.z ); }
  else { p = mix( aPiv.xyz, p, iB.w ); }
}
`;
const FPARS = /* glsl */`
varying vec4 vAc, vAi, vAd; varying vec3 vAo;
float aH( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float aN( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( aH( i ), aH( i + vec3( 1, 0, 0 ) ), f.x ), mix( aH( i + vec3( 0, 1, 0 ) ), aH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( aH( i + vec3( 0, 0, 1 ) ), aH( i + vec3( 1, 0, 1 ) ), f.x ), mix( aH( i + vec3( 0, 1, 1 ) ), aH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
// (r8-safari) דגמי עור לפי iC.y: 2 — זברה, 3 — ג'ירפה, 4 — עור עבה (פיל, קרנף, היפופוטם)
vec3 anWild( float kind, float px ) {
  vec3 c = vAi.rgb;
  if ( kind < 2.5 ) { // r — כיוון הפסים: 0 לאורך z, חצי — לגובה, 1 — הפוך (ראש)
    float t = min( vAc.r, 0.76 ) * 3.14159, wb = ( aN( vAo * 5.0 ) - 0.5 ) * 1.5 + ( aN( vAo * 17.0 ) - 0.5 ) * 0.5, fq = 30.0 + 26.0 * smoothstep( 0.32, 0.5, vAc.r );
    float ph = ( ( vAo.z + 0.1 ) * cos( t ) + ( vAo.y - 1.0 ) * sin( t ) ) * fq + wb, w = px * fq * 0.55; float sn = mix( sin( ph ), sin( abs( vAo.x ) * 165.0 + wb * 0.4 + 0.9 ), smoothstep( 0.855, 0.885, vAc.r ) ); // (3.5) מעל 0.87 — קווים לאורך גשר האף
    c = mix( c, vAd.rgb, mix( smoothstep( -0.12 - w, 0.12 + w, sn + 0.1 - ( 1.0 - vAc.g ) * 1.2 ), 0.5, smoothstep( 1.0, 2.2, w ) ) );
  } else if ( kind < 3.5 ) { // כתמים: תאי וורונוי, עם רווח בהיר ביניהם. r — גודל וכמות (0 — בלי)
    vec3 q = vAo * vec3( 5.2, 4.4, 5.2 ) + ( aN( vAo * 9.0 ) - 0.5 ) * 0.7, b = floor( q - 0.5 ), f; float d1 = 9.0, d2 = 9.0;
    for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( float( i & 1 ), float( ( i >> 1 ) & 1 ), float( i >> 2 ) ), g = b + o; f = g + 0.2 + 0.6 * vec3( aH( g ), aH( g + 7.3 ), aH( g + 13.1 ) ) - q; float d = dot( f, f ); if ( d < d1 ) { d2 = d1; d1 = d; } else if ( d < d2 ) d2 = d; }
    float e = sqrt( d2 ) - sqrt( d1 ), w = 0.05 + px * 6.0;
    c = mix( c, vAd.rgb * ( 0.8 + 0.45 * smoothstep( 0.0, 0.5, e ) ), smoothstep( 0.13 - w, 0.13 + w, e - ( 1.0 - vAc.r ) * 0.6 ) * smoothstep( 0.02, 0.2, vAc.r ) );
  } else { // קמטים ואבק. r — עומק הקמטים, g — כמה מהצבע השני
    float n1 = aN( vAo * vec3( 11.0, 34.0, 11.0 ) ), n2 = aN( vAo * vec3( 38.0, 17.0, 38.0 ) + 5.0 ), k = 1.0 - smoothstep( 0.004, 0.03, px );
    float cr = smoothstep( -0.03, 0.2, abs( n1 - 0.5 ) ) * smoothstep( -0.05, 0.2, abs( n2 - 0.5 ) );
    c = mix( c, vAd.rgb, clamp( vAc.g + ( aN( vAo * 2.3 + vAd.w * 9.0 ) - 0.5 ) * 0.5, 0.0, 1.0 ) );
    c *= 1.0 - ( 1.0 - cr ) * 0.3 * vAc.r * k;
  }
  return c * vAc.b;
}
vec3 anPaint( vec3 nv, vec3 vv ) {
  vec3 c = vAc.rgb; float px = length( fwidth( vAo ) ), fine = 1.0 - smoothstep( 0.003, 0.012, px );
  if ( vAc.a < 0.25 && vAi.w > 1.5 ) c = anWild( vAi.w, px );
  else if ( vAc.a < 0.25 ) { // פרווה
    c = vAi.rgb; float amt = vAi.w;
    if ( amt > 0.01 ) {
      float wob = aN( vAo * 22.0 + vAd.w * 7.0 ) * 4.2;
      float st = sin( ( vAc.r > 0.6 ? vAo.z * 150.0 : vAo.y * 170.0 ) + wob );
      c *= 1.0 - amt * smoothstep( 0.0, 0.8, st ) * ( 0.55 + 0.45 * aN( vAo * 34.0 + 3.0 ) ) * smoothstep( 0.05, 0.5, vAc.r );
    }
    float wh = smoothstep( 0.46, 0.54, vAc.g + ( aN( vAo * 14.0 + vAd.w * 31.0 ) - 0.5 ) * 0.42 + ( fract( vAd.w ) - 0.5 ) );
    c = mix( c, vAd.rgb, wh );
    c *= vAc.b;
    if ( fine > 0.0 ) c *= 1.0 + ( aN( vAo * vec3( 420.0, 420.0, 130.0 ) ) - 0.5 ) * 0.34 * fine;
  } else {
    if ( vAc.a > 0.9 && vAo.z < 0.0 ) { // יונה: שני פסים כהים על הכנף, וקצה כהה
      float t = vAo.z + ( vAo.y - 0.11 ) * 0.55, w = 0.0015 + px; float b = max( smoothstep( w, -w, abs( t + 0.034 ) - 0.0065 ), smoothstep( w, -w, abs( t + 0.066 ) - 0.0085 ) );
      c = mix( c, vec3( 0.018, 0.019, 0.024 ), b );
    }
    if ( vAc.a > 0.65 ) c = mix( c, vAi.rgb * ( 0.35 + 0.9 * dot( c, vec3( 0.33 ) ) ), vAi.w );
    if ( vAc.a > 0.88 && vAo.z >= 0.0 ) { float f = 1.0 - abs( dot( nv, vv ) ); vec3 g = mix( vec3( 0.03, 0.14, 0.09 ), vec3( 0.16, 0.06, 0.16 ), smoothstep( 0.15, 0.65, f + ( vAo.y - 0.17 ) * 3.0 ) ); c = mix( c, g, 0.7 * smoothstep( 0.88, 0.97, vAc.a ) * smoothstep( 0.047, 0.041, abs( vAo.x ) ) * ( 1.0 - 0.7 * vAi.w ) ); }
    if ( fine > 0.0 && vAc.a > 0.65 ) c *= 1.0 + ( aN( vAo * vec3( 260.0, 260.0, 120.0 ) ) - 0.5 ) * 0.22 * fine;
  }
  return c;
}
`;

export function animalMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0 });
  m.name = 'animals';
  m.userData.time = { value: 0 }; m.userData.glow = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAnT = m.userData.time; sh.uniforms.uAnGlow = m.userData.glow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VPARS)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal, anP = position; aMove( anP, objectNormal );
        vAo = iA.z < -0.5 ? aPosB : position; // -1 — הרשת הרחוקה של הספארי: position בעולם, aPosB במקום
        vAi = vec4( pow( aUnpack( iC.x ), vec3( 2.0 ) ), iC.y ); vAd = vec4( pow( aUnpack( iC.z ), vec3( 2.0 ) ), iC.w ); vAc = aCol; if ( aCol.a > 0.25 ) vAc.rgb = pow( aCol.rgb, vec3( 2.2 ) );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = anP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uAnGlow;\n' + FPARS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n vec3 anC = anPaint( normal, normalize( vViewPosition ) ); diffuseColor.rgb *= anC;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += anC * uAnGlow;');
  };
  m.customProgramCacheKey = () => 'animals-4';
  return m;
}

/** רשת אחת למין אחד. אותו חומר לכולם */
export function animalMesh(geo, mat, max, name) {
  planarAttrs(geo, ATTRS, max);
  const m = new THREE.InstancedMesh(geo, mat, max);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; m.name = name;
  m.userData.shadow = false; m.castShadow = false; m.receiveShadow = true;
  return m;
}
export const put4 = (at, i, a, b, c, d) => { const r = at.array, o = i * 4; r[o] = a; r[o + 1] = b; r[o + 2] = c; r[o + 3] = d; };
// צבע ליניארי (0–4) ← מספר אחד: שורש, 8 ביט לערוץ
const q8 = (v) => Math.min(255, Math.max(0, Math.round((Math.sqrt(Math.max(0, v)) / 2) * 255)));
export const pack = (r, g, b) => q8(r) + q8(g) * 256 + q8(b) * 65536;
export const putCol = (at, i, r, g, b, w, r2 = 1, g2 = 1, b2 = 1, w2 = 0) => put4(at, i, pack(r, g, b), w, pack(r2, g2, b2), w2);
export { RIG };

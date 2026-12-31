// הים החי (מכונה 139) — כל הדגים, צבי הים והאדוות שרואים מלמעלה: רשת אחת, חומר אחד, קריאת ציור אחת.
// פני המים מצוירים אטומים (render/water.js), ולכן מה שמתחתיהם מצויר על פני המים, בדיוק בנקודה שבה העין רואה אותו דרכם: כל קודקוד
// מוזז לאורך קו המבט אל פני המים (מזח, סירה וסלע עדיין מסתירים אותו), והצבע נמוג אל צבע הים לפי העומק ולפי זווית המבט.
// דג שקופץ (מעל פני המים) מצויר במקומו. לכל "משבצת" (דג / צב / אדווה) — 5 טקסלים בטקסטורה קטנה; הגאומטריה קבועה.
import * as THREE from 'three';
import { atmoUniforms } from '../render/atmo.js';

export const FISH = 72, TURTLES = 3, FX = 14, SLOTS = FISH + TURTLES + FX, ROWS = 5;
export const T0 = FISH, X0 = FISH + TURTLES;
const TAU = Math.PI * 2;

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
uniform vec3 uSunDir;
attribute vec4 aQ; // משבצת, סוג (0 דג, 1 צב, 2 מרובע, 3 צל של דג), משקל הנפנוף, צד הסנפיר
uniform highp sampler2D uData;
varying vec4 vQ; varying vec3 vP; varying vec3 vN; varying vec4 vBack; varying vec4 vSide; varying float vDeep; varying float vFace;
vec2 rt( vec2 p, float a ) { float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
void main() {
  int sl = int( aQ.x + 0.5 );
  vec4 A = texelFetch( uData, ivec2( sl, 0 ), 0 ), B = texelFetch( uData, ivec2( sl, 1 ), 0 ), C = texelFetch( uData, ivec2( sl, 2 ), 0 ), D = texelFetch( uData, ivec2( sl, 3 ), 0 ), E = texelFetch( uData, ivec2( sl, 4 ), 0 );
  // A = x, y, z, כיוון · B = אורך, פאזה, כיפוף, עלרוד · C = גב rgb, רוחב · D = צד rgb, גובה · E = מזלג, דוגמה, גובה פני המים, שקיפות
  vec3 p = position, n = normal; vP = position; vQ = aQ; vBack = C; vSide = D; vDeep = 0.0; vFace = 1.0;
  vec3 w;
  if ( aQ.y < 1.5 || aQ.y > 2.5 ) {
    if ( aQ.y > 2.5 ) { p.x *= C.w * 2.6; p.z *= 1.25; p.x += B.z * ( 0.15 - p.z ) * ( 0.15 - p.z ) * 0.5; }
    else if ( aQ.y < 0.5 ) {
      float s = 0.5 - p.z; // 0 חרטום … 1 זנב
if ( aQ.z > 1.5 ) { p.y *= 0.55 + 0.9 * max( D.w, 0.12 ); if ( abs( position.y ) < 0.02 && position.z < -0.4 ) p.z += E.x * 0.13; }
      else { p.x *= C.w; p.y *= D.w; n = normalize( vec3( n.x / C.w, n.y / D.w, n.z ) ); }
      float a = 0.02 + 0.135 * s * s; p.x += a * sin( B.y - s * 4.4 ) + B.z * ( s - 0.35 ) * ( s - 0.35 ) * 0.55;
    } else if ( aQ.z > 0.0 ) { // סנפירי הצב: חתירה
      float f = sin( B.y - aQ.z * 0.9 ); p.y += aQ.z * 0.30 * f; p.z += aQ.z * 0.12 * cos( B.y );
    }
    p *= B.x; n.yz = rt( n.yz, B.w ); p.yz = rt( p.yz, B.w ); p.xy = rt( p.xy, B.z * 0.5 ); n.xy = rt( n.xy, B.z * 0.5 );
    float c = cos( A.w ), s2 = sin( A.w );
    w = A.xyz + vec3( p.x * c + p.z * s2, p.y, p.x * s2 - p.z * c );
    vN = vec3( n.x * c + n.z * s2, n.y, n.x * s2 - n.z * c );
    float top = E.z; if ( aQ.y > 2.5 ) { w.y = min( w.y, top ) - 0.42; w.xz -= uSunDir.xz / max( uSunDir.y, 0.45 ) * 0.42; } // הצל: נמוך יותר, בצד שמול השמש
    vec3 V = w - cameraPosition;
    vDeep = max( 0.0, top - w.y );
    if ( w.y < top && cameraPosition.y > top + 0.05 ) {
      w.y = top - vDeep * 0.76; V = w - cameraPosition; // שבירת האור: נראה רדוד יותר
      w = cameraPosition + V * ( ( cameraPosition.y - top ) / max( cameraPosition.y - w.y, 1e-3 ) );
      vec3 u = normalize( cameraPosition - w ); vFace = u.y; w += u * min( 0.09 + 0.012 * length( cameraPosition - w ), 0.6 );
    }
  } else { // אדווה / קצף: שטוח על המים; כתר: פונה למצלמה
    vN = vec3( 0.0, 1.0, 0.0 );
    if ( E.y > 1.5 ) { vec3 R = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ); w = A.xyz + R * p.x * B.x + vec3( 0.0, ( p.z + 0.5 ) * B.x * 0.8, 0.0 ); }
    else { w = A.xyz + vec3( p.x, 0.0, p.z ) * B.x; vec3 V = cameraPosition - w; w += normalize( V ) * min( 0.06 + 0.008 * length( V ), 0.5 ); }
  }
  vSide.w = B.y; vBack.w = E.y; vQ.w = E.w;
  if ( E.w <= 0.001 ) w = vec3( 0.0, -1e4, 0.0 );
  vec4 mvPosition = viewMatrix * vec4( w, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform vec3 uLight; uniform vec3 uSky; uniform vec3 uSunDir; uniform float uT;
varying vec4 vQ; varying vec3 vP; varying vec3 vN; varying vec4 vBack; varying vec4 vSide; varying float vDeep; varying float vFace;
float h2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  #include <logdepthbuf_fragment>
  vec3 c; float a = vQ.w;
  if ( vQ.y > 2.5 ) { float d = length( vP.xz * 2.0 ); c = vec3( 0.0, 0.035, 0.06 ) * uLight; a *= 0.42 * exp( - 2.6 * d * d ) * smoothstep( 1.0, 0.75, d ) * exp( - vDeep * 0.28 ) * clamp( vFace * 1.4, 0.0, 1.0 ); }
  else if ( vQ.y < 1.5 ) {
    vec3 n = normalize( vN );
    if ( vQ.y < 0.5 ) {
      float up = smoothstep( -0.45, 0.4, vP.y * 2.0 ), z = 0.5 - vP.z, k = vBack.w; vec3 back = vBack.rgb, side = vSide.rgb;
      if ( vQ.z > 1.5 ) { c = mix( back, side, 0.35 ); a *= 0.8; }
      else {
        if ( k > 0.5 && k < 1.5 ) back = mix( back, back * 0.35, smoothstep( 0.1, 0.5, sin( z * 62.0 + vP.y * 5.0 ) ) * 0.8 );
        else if ( k > 1.5 && k < 2.5 ) { float s = smoothstep( 0.55, 0.72, vn( vec2( z * 17.0, vP.x * 9.0 + vP.y * 6.0 ) ) ); back *= 1.0 - 0.55 * s; side *= 1.0 - 0.35 * s; }
        else if ( k > 2.5 && k < 3.5 ) { vec2 q = vec2( z * 26.0, vP.x * 9.0 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); back *= 0.72 + 0.5 * smoothstep( 0.1, 0.6, fract( q.x ) ); }
        else if ( k > 3.5 ) back = mix( back, vec3( 0.55, 0.52, 0.42 ), smoothstep( 0.16, 0.05, abs( vP.x ) ) * step( 0.35, fract( z * 14.0 ) ) );
        c = mix( side * 0.75, mix( back, side, 0.06 ), up );
        float e = length( vec2( z - 0.13, ( abs( vP.x ) - 0.62 ) * 0.09 ) ); c *= smoothstep( 0.012, 0.022, e ); // עין
      }
      float fl = pow( max( dot( n, normalize( uSunDir + vec3( 0.0, 0.6, 0.0 ) ) ), 0.0 ), 26.0 ) * smoothstep( 0.35, 0.95, sin( vSide.w * 0.31 + vBack.x * 40.0 ) ); // הבזק של צד כסוף כשהדג נוטה
      c *= uLight * ( 0.55 + 0.6 * max( n.y, 0.0 ) ); c += side * fl * uLight * 0.55 * exp( - vDeep * 1.1 );
    } else {
      // צב: שריון עם לוחיות, ראש וסנפירים עם כתמים בהירים
      if ( vQ.z < -0.5 ) {
        vec2 q = vec2( vP.x * 5.2, vP.z * 4.4 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = abs( fract( q ) - 0.5 ); float ed = smoothstep( 0.36, 0.47, max( f.x, f.y ) );
        float ray = vn( vec2( atan( vP.x, vP.z ) * 9.0, length( vP.xz ) * 12.0 ) ); c = mix( vBack.rgb, vBack.rgb * 2.1 + vec3( 0.05, 0.03, 0.0 ), ray * 0.7 ); c = mix( c, vec3( 0.42, 0.36, 0.17 ), ed * 0.75 );
      } else { float s = smoothstep( 0.42, 0.6, vn( vP.xz * 26.0 ) ); c = mix( vSide.rgb * 1.5 + 0.05, vSide.rgb * 0.45, s ); }
      c *= uLight * ( 0.5 + 0.6 * max( n.y, 0.0 ) );
    }
    if ( vDeep > 0.0 ) {
      vec2 g = vP.xz * 3.0 + vec2( uT * 0.35, -uT * 0.27 ); float cau = abs( vn( g * 2.3 ) - vn( g * 2.3 + 7.7 ) ); // קווי אור רועדים
      c *= 0.82 + 1.1 * smoothstep( 0.16, 0.0, cau ) * exp( - vDeep * 0.8 );
      c *= mix( vec3( 1.0 ), vec3( 0.55, 0.95, 0.97 ), 1.0 - exp( - vDeep * 0.6 ) );
      float gr = 1.0 - clamp( vFace, 0.0, 1.0 );
      if ( vQ.y < 0.5 ) { // ככל שעמוק יותר: כהה, כחול, ומטושטש בשוליים
        c *= exp( - vDeep * vec3( 1.15, 0.36, 0.2 ) ); float bl = clamp( vDeep * 0.8, 0.12, 0.95 ); a *= mix( 1.0, smoothstep( 0.02, 0.85, abs( n.y ) ), bl ) * mix( 0.94, 0.5, smoothstep( 0.2, 2.0, vDeep ) ); }
      a *= exp( - vDeep * 0.24 ) * ( 1.0 - 0.92 * gr * gr * gr * gr );
    }
  } else {
    float t = vSide.w, r = length( vP.xz ) * 2.0;
    if ( vBack.w < 0.5 ) { float w = 0.0; for ( int i = 0; i < 3; i ++ ) { float R = t * ( 1.0 - 0.24 * float( i ) ), d = ( r - R ) / ( 0.04 + 0.05 * t ); w += - d * exp( - d * d ) * 2.0 * ( 1.0 - 0.28 * float( i ) ); }
      a *= abs( w ) * ( 1.0 - t ) * smoothstep( 1.0, 0.86, r ) * 0.7; c = w > 0.0 ? uSky * 1.25 : uSky * 0.12; }
    else if ( vBack.w < 1.5 ) { float n = vn( vP.xz * 9.0 + vBack.x * 40.0 ) * 0.6 + vn( vP.xz * 23.0 ) * 0.4; a *= smoothstep( 0.32 + 0.5 * t, 0.62 + 0.4 * t, n + 0.35 * ( 1.0 - r ) ) * smoothstep( 1.0, 0.5, r ) * ( 1.0 - t ); c = uLight * 0.92; }
    else { float y = vP.z + 0.5, h = sin( 3.1416 * min( 1.0, 0.1 + t ) ), q = vP.x * 9.0, id = floor( q ), hh = h * ( 0.25 + 0.75 * h2( vec2( id, floor( vBack.x * 99.0 ) ) ) ) * ( 1.0 - 2.4 * vP.x * vP.x ), th = 0.7 * ( 1.0 - y / max( hh, 0.02 ) ) + 0.1;
      a *= smoothstep( th, th * 0.3, abs( fract( q ) - 0.5 ) * 2.0 ) * step( y, hh ) * ( 1.0 - t ) * 0.85; c = mix( uSky, uLight, 0.7 ); }
  }
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( c, clamp( a, 0.0, 1.0 ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ---------- הגאומטריה ----------
function build() {
  const P = [], N = [], Q = [], I = [], v = (x, y, z, n, q) => { P.push(x, y, z); N.push(...n); Q.push(...q); return P.length / 3 - 1; };
  const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((q) => q / l); };
  // גוף סגור מטבעות: rings [z, חצי רוחב, גובה למעלה, למטה, y]
  const hull = (rings, n, q, face = 1) => {
    const rows = rings.map(([z, w, u, d, y = 0]) => Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, s = Math.sin(a), c = Math.cos(a); return v(s * w, y + (c > 0 ? c * u : c * d), z, nrm([s / Math.max(w, 0.01), c / Math.max(c > 0 ? u : d, 0.01), 0]), q); }));
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][(j + 1) % n], d = rows[i][(j + 1) % n]; if (face > 0) I.push(a, b, d, b, c, d); else I.push(a, d, b, b, d, c); }
  };
  const both = (a, b, c) => I.push(a, b, c, a, c, b);
  for (let s = 0; s < FISH; s++) { const q = [s, 3, 0, 0], a = v(-0.5, 0, -0.5, [0, 1, 0], q), b = v(0.5, 0, -0.5, [0, 1, 0], q), c = v(0.5, 0, 0.5, [0, 1, 0], q), d = v(-0.5, 0, 0.5, [0, 1, 0], q); I.push(a, b, c, a, c, d); } // הצללים קודם: מתחת לכל הדגים
  for (let s = 0; s < FISH; s++) {
    // הזנב (צייר קודם — הגוף מכסה את השורש שלו), מוטה מעט לצד כדי שיראו אותו גם ממש מלמעלה
    const q = [s, 0, 2, 0], t0 = v(0, 0, -0.33, [0.3, 0.9, 0], q), a = v(0.05, 0.17, -0.52, [0.3, 0.9, 0], q), b = v(-0.05, -0.17, -0.52, [0.3, 0.9, 0], q), m = v(0, 0, -0.5, [0.3, 0.9, 0], q); both(t0, a, m); both(t0, m, b);
    // סנפיר גב וסנפירי חזה
    const fq = [s, 0, 1, 0]; { const d = v(0, 0.44, 0.1, [0, 1, 0], fq), e = v(0.1, 0.72, -0.06, [0, 1, 0], fq), f = v(0, 0.4, -0.2, [0, 1, 0], fq); both(d, e, f); }
    for (const k of [1, -1]) { const d = v(k * 0.4, -0.05, 0.2, [0, 1, 0], fq), e = v(k * 1.15, -0.12, 0.04, [0, 1, 0], fq), f = v(k * 0.42, -0.1, 0.1, [0, 1, 0], fq); both(d, e, f); }
    hull([[0.5, 0.06, 0.06, 0.06], [0.42, 0.28, 0.27, 0.25], [0.28, 0.46, 0.45, 0.43], [0.08, 0.5, 0.5, 0.5], [-0.12, 0.38, 0.39, 0.38], [-0.28, 0.18, 0.2, 0.19], [-0.37, 0.05, 0.12, 0.12]], 6, [s, 0, 1, 0]);
  }
  for (let k = 0; k < TURTLES; k++) {
    const s = T0 + k, L = (pts, wt) => { let p0 = null; for (const [x0, z0, x1, z1, y, w] of pts) { const a = v(x0, y, z0, [0, 1, 0], [s, 1, w * wt, 0]), b = v(x1, y, z1, [0, 1, 0], [s, 1, w * wt, 0]); if (p0) { both(p0[0], a, b); both(p0[0], b, p0[1]); } p0 = [a, b]; } };
    for (const d of [1, -1]) { L([[d * 0.2, 0.3, d * 0.24, 0.14, 0, 0.02], [d * 0.44, 0.31, d * 0.42, 0.15, 0, 0.4], [d * 0.64, 0.16, d * 0.56, 0.05, 0, 0.75], [d * 0.74, -0.06, d * 0.7, -0.09, 0, 1]], 1); L([[d * 0.12, -0.32, d * 0.24, -0.24, 0, 0.02], [d * 0.24, -0.5, d * 0.34, -0.38, 0, 0.12], [d * 0.27, -0.56, d * 0.33, -0.52, 0, 0.16]], 1); }
    hull([[0.6, 0.03, 0.03, 0.03], [0.57, 0.075, 0.07, 0.05], [0.5, 0.09, 0.085, 0.06], [0.42, 0.07, 0.065, 0.05], [0.3, 0.09, 0.05, 0.05]], 6, [s, 1, 0, 0]);
    hull([[0.38, 0.1, 0.03, 0.03], [0.3, 0.24, 0.1, 0.05], [0.12, 0.33, 0.16, 0.07], [-0.1, 0.32, 0.165, 0.07], [-0.3, 0.2, 0.1, 0.05], [-0.43, 0.04, 0.02, 0.02]], 10, [s, 1, -1, 0]);
  }
  for (let k = 0; k < FX; k++) { const q = [X0 + k, 2, 0, 0], a = v(-0.5, 0, -0.5, [0, 1, 0], q), b = v(0.5, 0, -0.5, [0, 1, 0], q), c = v(0.5, 0, 0.5, [0, 1, 0], q), d = v(-0.5, 0, 0.5, [0, 1, 0], q); I.push(a, c, b, a, d, c, a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.userData.tris = I.length / 3;
  return g;
}

export function createSurfaceMesh() {
  const data = new Float32Array(SLOTS * ROWS * 4), tex = new THREE.DataTexture(data, SLOTS, ROWS, THREE.RGBAFormat, THREE.FloatType); tex.name = 'sealife-data'; tex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true });
  Object.assign(mat.uniforms, atmoUniforms(), { uData: { value: tex }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uSky: { value: new THREE.Vector3(0.6, 0.75, 0.9) }, uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) }, uT: { value: 0 } });
  mat.name = 'sealife';
  const mesh = new THREE.Mesh(build(), mat); mesh.name = 'sealife'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.shadow = false; mesh.visible = false;
  const col = new Map(), lin = (hex) => { let c = col.get(hex); if (!c) col.set(hex, (c = new THREE.Color(hex))); return c; };
  return {
    mesh, uniforms: mat.uniforms, tris: mesh.geometry.userData.tris,
    pos(i, x, y, z, h) { const o = i * 4; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = h; },
    move(i, len, ph, bend, pitch) { const o = (SLOTS + i) * 4; data[o] = len; data[o + 1] = ph; data[o + 2] = bend; data[o + 3] = pitch; },
    phase(i, k) { data[(SLOTS + i) * 4 + 1] = k; },
    paint(i, back, side, w, h) { let o = (SLOTS * 2 + i) * 4, c = lin(back); data[o] = c.r; data[o + 1] = c.g; data[o + 2] = c.b; data[o + 3] = w; o = (SLOTS * 3 + i) * 4; c = lin(side); data[o] = c.r; data[o + 1] = c.g; data[o + 2] = c.b; data[o + 3] = h; },
    kind(i, fork, pat) { const o = (SLOTS * 4 + i) * 4; data[o] = fork; data[o + 1] = pat; },
    top(i, y, alpha) { const o = (SLOTS * 4 + i) * 4; data[o + 2] = y; data[o + 3] = alpha; },
    seed(i, k) { data[(SLOTS * 2 + i) * 4] = k; },
    push() { tex.needsUpdate = true; },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mat.dispose(); tex.dispose(); },
  };
}

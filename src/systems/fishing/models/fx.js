// דיג — מה שקורה במים, הכול בקריאת ציור אחת: אדוות, טיפות, קצף, כתר ההתזה, שובל החוט והצללית של הדג מתחת לפני המים.
// מאגר קבוע של מרובעים (בלי הקצאות בזמן משחק); הצורות מחושבות בשיידר. המים עצמם אטומים, ולכן הצללית מצוירת מעט מעליהם:
// ככל שהדג עמוק היא חיוורת ומטושטשת, וככל שהוא עולה — חדה ובצבע הגב שלו.
import * as THREE from 'three';
import { atmoUniforms } from '../../render/atmo.js';

const CAP = 72, KIND = { ring: 0, foam: 1, drop: 2, crown: 3, fish: 4, wake: 5, glint: 6 };
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 iP; attribute vec4 iK; attribute vec4 iC;
varying vec2 vU; varying vec4 vK; varying vec4 vC;
void main() {
  vU = position.xy; vK = iK; vC = iC;
  vec3 c = iP.xyz, p; float s = iP.w, k = iK.x;
  if ( k > 1.5 && k < 3.5 ) {
    vec3 R = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
    if ( k < 2.5 ) { vec3 U = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ); p = c + ( R * position.x + U * position.y ) * s; }
    else p = c + R * position.x * s * iK.w + vec3( 0.0, ( position.y + 0.5 ) * s, 0.0 );
  } else {
    float a = iK.z, q = cos( a ), r = sin( a ); vec2 d = position.xy * ( k > 3.5 && k < 4.5 ? vec2( 0.62, 1.12 ) : k > 4.5 && k < 5.5 ? vec2( iK.w, 1.0 ) : vec2( 1.0 ) );
    p = c + vec3( d.x * q + d.y * r, 0.0, d.y * q - d.x * r ) * s; // ‎+y של המרובע = ‎+z בסיבוב 0 (הזנב)
    // מעט אל המצלמה — לא נבלע בגל שמתרומם
    vec3 V = cameraPosition - p; p += normalize( V ) * min( 0.05 + 0.006 * length( V ), length( V ) * 0.2 );
  }
  if ( iC.a <= 0.0 ) p = vec3( 0.0, -1e4, 0.0 );
  vec4 mvPosition = viewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform vec3 uLight; uniform vec3 uSky; uniform float uT;
varying vec2 vU; varying vec4 vK; varying vec4 vC;
float h1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); float n = i.x + i.y * 57.0; return mix( mix( h1( n ), h1( n + 1.0 ), f.x ), mix( h1( n + 57.0 ), h1( n + 58.0 ), f.x ), f.y ); }
void main() {
  #include <logdepthbuf_fragment>
  float k = vK.x, t = vK.y, r = length( vU ) * 2.0, a = 0.0; vec3 c = uSky;
  if ( k < 0.5 ) { // אדוות: שלושה גלים שמתרחקים; צד בהיר (שמיים) וצד כהה
    float w = 0.0; for ( int i = 0; i < 3; i ++ ) { float R = t * ( 1.0 - 0.24 * float( i ) ), th = 0.035 + 0.05 * t; float d = ( r - R ) / th; w += ( d > -3.0 && d < 3.0 ? - d * exp( - d * d ) * 2.0 : 0.0 ) * ( 1.0 - 0.28 * float( i ) ) * step( 0.02, R ); }
    a = abs( w ) * ( 1.0 - t ) * smoothstep( 1.0, 0.86, r ); c = w > 0.0 ? uSky * 1.25 : uSky * 0.12; a *= w > 0.0 ? 0.75 : 0.45;
  } else if ( k < 1.5 ) { // קצף: כתם מנוקב שמתפורר
    float n = vn( vU * 9.0 + vK.w ) * 0.6 + vn( vU * 21.0 - vK.w ) * 0.4; a = smoothstep( 0.32 + 0.5 * t, 0.62 + 0.4 * t, n + 0.35 * ( 1.0 - r ) ) * smoothstep( 1.0, 0.5, r ) * ( 1.0 - t ); c = uLight * 0.92;
  } else if ( k < 2.5 ) { // טיפה: כדור קטן עם נצנוץ
    float d = length( vU * vec2( 1.0, 0.8 ) ) * 2.0; a = smoothstep( 1.0, 0.6, d ) * 0.9; float g = smoothstep( 0.45, 0.0, length( vU - vec2( -0.12, 0.16 ) ) ); c = mix( uSky * 0.75, uLight * 1.25, g );
  } else if ( k < 3.5 ) { // כתר ההתזה: סילונים שעולים ונופלים
    // הסילונים נפתחים החוצה ככל שהם עולים, דקים בראש ומתפרקים לטיפות
    float y = vU.y + 0.5, up = sin( 3.1416 * min( 1.0, 0.08 + t * 0.95 ) ), j = 0.0, x = vU.x * ( 1.75 - 0.95 * smoothstep( 0.0, 0.9, y ) );
    for ( int i = 0; i < 3; i ++ ) {
      float f = float( i ), n = 6.0 + f * 5.0, q = x * n + vK.w * 5.0 + f * 1.7, id = floor( q ), rn = h1( id + f * 11.0 + floor( vK.w * 9.0 ) );
      float hh = up * ( 0.22 + 0.74 * rn * rn ) * ( 1.0 - 1.7 * x * x ) * ( 1.0 - 0.18 * f ), v = y / max( hh, 0.02 );
      float xx = abs( fract( q + 0.25 * sin( y * 9.0 + id ) ) - 0.5 ) * 2.0, th = 0.62 * ( 1.0 - v ) + 0.10;
      j = max( j, smoothstep( th, th * 0.35, xx ) * smoothstep( 1.05, 0.9, v ) * ( v > 0.72 ? step( 0.45, vn( vec2( id * 3.1 + f, y * 26.0 - t * 9.0 ) ) ) : 1.0 ) );
    }
    float br = vn( vec2( x * 30.0, y * 22.0 - t * 14.0 ) ); a = j * ( 0.35 + 0.6 * br ) * ( 1.0 - t * t ) * smoothstep( 0.5, 0.4, abs( vU.x ) ); c = mix( uSky, uLight, 0.4 + 0.6 * br );
  } else if ( k < 4.5 ) { // צללית של דג: מבט מלמעלה, מתפתל. t — פאזה, w — רוחב הגוף + 10×(סוג הזנב), iC.a — כמה קרוב לפני המים
    float near = vC.a, fork = floor( vK.w * 0.1 ), wd = vK.w - fork * 10.0, z = vU.y * 1.12 + 0.5, soft = mix( 0.085, 0.012, near );
    float b = vU.x * 0.62 + 0.055 * ( 0.15 + z * z ) * sin( t - z * 5.2 );
    float hw = z < 0.0 || z > 1.0 ? -0.05 : wd * pow( max( sin( 3.1416 * pow( clamp( z / 0.92, 0.0, 1.0 ), 0.72 ) ), 0.0 ), 0.75 );
    float tl = smoothstep( 0.80, 0.86, z ); float span = ( z - 0.80 ) * 0.42; hw = mix( hw, max( 0.012, span ), tl ); float ntch = z - 1.0 + ( 0.11 - abs( b ) ) * 0.7; // הזנב מתנופף — מלמעלה רואים אותו דק ומתרחב בתנועה
    float d = abs( b ) - hw; if ( z < 0.0 ) d = max( d, - z ); if ( z > 0.88 ) d = max( d, ntch );
    vec2 pq = vec2( abs( b ) - wd * 0.9 - 0.03, z - 0.36 ); pq = vec2( pq.x * 0.66 + pq.y * 0.75, pq.y * 0.66 - pq.x * 0.75 ); d = min( d, ( length( pq / vec2( 0.075, 0.021 ) ) - 1.0 ) * 0.021 );
    a = smoothstep( soft, - soft, d ) * mix( 0.28, 0.92, near ) * smoothstep( 0.0, 0.06, near ) * smoothstep( 0.56, 0.47, abs( vU.y ) ) * smoothstep( 0.5, 0.4, abs( vU.x ) );
    float ridge = smoothstep( wd * 0.8, 0.0, abs( b ) ); vec3 body = ( vC.rgb * ( 0.9 + 1.6 * ridge ) + vec3( 0.006, 0.022, 0.022 ) ) * uLight; float cau = vn( vec2( b * 16.0 + uT * 0.8, z * 11.0 - uT * 0.5 ) );
    body *= 0.75 + 0.7 * cau * near; c = mix( uSky * vec3( 0.03, 0.09, 0.10 ), body, near * near * 0.95 );
  } else if ( k < 5.5 ) { // שובל: שתי זרועות V וקצף ליד הראש
    float y = 0.5 - vU.y, w = 0.08 + 0.42 * y, d = ( abs( vU.x ) - w * 0.8 ) / ( 0.02 + 0.05 * y ); float s = exp( - d * d ); a = s * y * ( 1.0 - y ) * 2.6 * ( 1.0 - t ) * ( 0.6 + 0.5 * vn( vU * vec2( 18.0, 30.0 ) + uT ) ); c = uLight * 0.85;
  } else { float d = max( 0.0, 1.0 - r ); a = d * d * ( 1.0 - t ); c = uLight * 1.4; }
  a *= k > 3.5 && k < 4.5 ? 1.0 : vC.a;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( c, clamp( a, 0.0, 1.0 ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

let mat = null;
export function fxMaterial() {
  if (mat) return mat;
  mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
  });
  Object.assign(mat.uniforms, atmoUniforms(), { uLight: { value: new THREE.Vector3(1, 1, 1) }, uSky: { value: new THREE.Vector3(0.6, 0.75, 0.9) }, uT: { value: 0 } });
  mat.name = 'fishing-fx'; return mat;
}
// waterY(x, z) → גובה פני המים בנקודה
export function createFx({ waterY = () => 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]); g.instanceCount = 0;
  const A = {}; for (const k of ['iP', 'iK', 'iC']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mesh = new THREE.Mesh(g, fxMaterial()); mesh.name = 'fishing-fx'; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
  const L = Array.from({ length: CAP }, () => ({ on: false, k: 0, x: 0, y: 0, z: 0, s: 1, s1: 1, t: 0, life: 1, rot: 0, seed: 0, a: 1, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0, hold: false, ripple: 0 }));
  let cur = 0, gone = false;
  function spawn(k, x, y, z, s, s1, life, o = {}) {
    let q = null; for (let i = 0; i < CAP; i++) { const c = L[(cur + i) % CAP]; if (!c.on) { q = c; cur = (cur + i + 1) % CAP; break; } }
    if (!q) { q = L[cur]; if (q.hold) q = L.find((c) => !c.hold) || q; cur = (cur + 1) % CAP; }
    q.on = true; q.k = k; q.x = x; q.y = y; q.z = z; q.s = s; q.s1 = s1; q.life = life; q.t = -(o.delay || 0); q.rot = o.rot || 0; q.seed = o.seed != null ? o.seed : Math.random() * 7; q.a = o.a != null ? o.a : 1; q.vx = o.vx || 0; q.vy = o.vy || 0; q.vz = o.vz || 0; q.hold = !!o.hold; q.ripple = o.ripple || 0; q.r = q.g = q.b = 1;
    return q;
  }
  const M = {
    mesh, KIND, count: () => L.reduce((n, q) => n + (q.on ? 1 : 0), 0),
    ring(x, z, size = 0.8, y = waterY(x, z), o = {}) { spawn(0, x, y, z, size * 2, size * 2, 1.1 + size * 0.55, o); },
    // size ‏~0.15 קרס קטן · 0.5 דג · 1 דג גדול · 2 טונה שקופצת
    splash(x, z, size = 0.5, y = waterY(x, z)) {
      const s = Math.max(0.1, Math.min(2.6, size)), n = Math.round(4 + 9 * Math.min(1.4, s));
      M.ring(x, z, 0.5 + s * 1.7, y); if (s > 0.25) M.ring(x, z, 0.35 + s * 1.1, y, { delay: 0.22 });
      if (s > 0.2) { spawn(3, x, y - 0.02, z, 0.35 + s * 0.85, 0, 0.42 + 0.22 * s, { seed: Math.random() * 5 + 0.9 }).seed = 0.9 + Math.random() * 0.5; spawn(1, x, y, z, 0.3 + s * 0.9, 0.7 + s * 1.7, 1.3 + s * 0.9, {}); }
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (0.35 + Math.random() * 0.9) * (0.5 + s * 0.75); spawn(2, x, y + 0.03, z, (0.012 + 0.018 * Math.random()) * (0.8 + s * 0.8), 0, 3, { vx: Math.cos(a) * v * 0.6, vz: Math.sin(a) * v * 0.6, vy: (1.0 + Math.random() * 1.5) * (0.55 + s * 0.55), ripple: Math.random() < 0.35 ? 0.12 : 0 }); }
    },
    // החוט חותך את המים / דג שמושך קרוב לפני השטח
    wake(x, z, heading, size = 0.6, y = waterY(x, z)) { spawn(5, x, y, z, size * 1.6, size * 2.4, 0.9, { rot: heading, seed: 0.7 }); },
    // הצללית: אחת לכל דג. set(x, z, כיוון (0 = צפון, עם השעון), near ‏0–1, t) — near: ‏0 עמוק, 1 ממש מתחת לפני המים
    shadow(color = [0.1, 0.16, 0.14], len = 0.6, { width = 0.1 } = {}) {
      const q = spawn(4, 0, 0, 0, len, len, 1e9, { hold: true, a: 0, seed: width }); q.r = color[0]; q.g = color[1]; q.b = color[2]; let ph = 0, last = null;
      return { set(x, z, heading, near, t, speed = 0.6) { const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t; ph += dt * (3 + 8 * speed); q.x = x; q.z = z; q.y = waterY(x, z); q.rot = -heading; q.a = Math.max(0, Math.min(1, near)); q.t = ph; }, hide() { q.a = 0; }, dispose() { q.on = false; q.hold = false; q.a = 0; } };
    },
    setLight(light, sky) { const u = fxMaterial().uniforms; u.uLight.value.copy(light); u.uSky.value.copy(sky); },
    update(dt, t = 0) {
      let n = 0; const P = A.iP.array, K = A.iK.array, C = A.iC.array; fxMaterial().uniforms.uT.value = t % 1000;
      for (let i = 0; i < CAP; i++) {
        const q = L[i]; if (!q.on) continue;
        if (!q.hold) { q.t += dt; if (q.t < 0) continue; if (q.t >= q.life) { q.on = false; continue; } }
        if (q.k === 2) { q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.vy < 0 && q.y < waterY(q.x, q.z)) { q.on = false; if (q.ripple) M.ring(q.x, q.z, q.ripple); continue; } }
        if (q.a <= 0) continue;
        const o = n * 4, f = q.hold ? q.t % 6283.185 : q.t / q.life, s = q.k === 1 || q.k === 5 ? q.s + (q.s1 - q.s) * f : q.s;
        P[o] = q.x; P[o + 1] = q.y + 0.015; P[o + 2] = q.z; P[o + 3] = s; K[o] = q.k; K[o + 1] = f; K[o + 2] = q.rot; K[o + 3] = q.seed; C[o] = q.r; C[o + 1] = q.g; C[o + 2] = q.b; C[o + 3] = q.a; n++;
      }
      g.instanceCount = n; mesh.visible = n > 0; if (n) { A.iP.needsUpdate = A.iK.needsUpdate = A.iC.needsUpdate = true; }
    },
    clear() { for (const q of L) { q.on = false; q.hold = false; } },
    dispose() { if (gone) return; gone = true; mesh.removeFromParent(); g.dispose(); },
  };
  return M;
}
export function disposeFxMaterial() { if (mat) { mat.dispose(); mat = null; } }

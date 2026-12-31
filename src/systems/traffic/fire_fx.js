// שריפה — איך זה נראה: להבות מהחלונות ומהגג, הבהוב על הקיר, פיח, עשן ואדים, וסילון המים. הכול קריאת ציור אחת (מרובעים במאגר קבוע,
// הצורות בשיידר), ועוד קריאה אחת לדברים המוצקים: הצינור, המזנק, הברז והקונוסים. שני החומרים בסצנה מהטעינה, ולכן מתקמפלים שם
// (render/precompile.js עובר גם על מוסתרים) ולא באמצע נסיעה. בלי אור חדש: האור של השריפה הוא אותו אור קבוע שהיה כאן תמיד.
import * as THREE from 'three';
import { atmoUniforms } from '../render/atmo.js';

const CAP = 260;
export const Q = { FLAME: 0, PUFF: 1, SOOT: 2, GLOW: 3, ROOM: 4, WATER: 5, SPARK: 6 };
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 iP; attribute vec4 iU; attribute vec4 iV; attribute vec4 iC;
varying vec2 vQ; varying vec3 vK; varying vec4 vC;
void main() {
  vQ = position.xy; vK = vec3( iP.w, iU.w, iV.w ); vC = iC;
  // מי שפונה אל המצלמה (להבה, עשן, ניצוץ, סילון) מסתובב כאן, לפי המצלמה שבאמת מציירת; פיח, חלון והבהוב — צמודים לקיר
  float k = iP.w; vec3 U = iU.xyz, V = iV.xyz;
  vec3 R = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ), T = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
  if ( k < 0.5 ) U = normalize( vec3( R.x, 0.0, R.z ) + 1e-5 ) * iU.x;
  else if ( k < 1.5 || k > 5.5 ) { U = R * iU.x + T * iU.y; V = T * iU.x - R * iU.y; }
  else if ( k > 4.5 ) V = normalize( cross( iU.xyz, cameraPosition - iP.xyz ) + 1e-6 ) * iV.x;
  vec4 mvPosition = viewMatrix * vec4( iP.xyz + U * position.x + V * position.y, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform float uT; uniform float uDay;
varying vec2 vQ; varying vec3 vK; varying vec4 vC;
float fh( vec2 p ) { p = fract( p * vec2( 0.3183, 0.3679 ) + 0.1 ); p += dot( p, p + 19.19 ); return fract( p.x * p.y * 95.4307 ); }
float fn2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( fh( i ), fh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( fh( i + vec2( 0.0, 1.0 ) ), fh( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
float fbm2( vec2 p ) { return fn2( p ) * 0.62 + fn2( p * 2.13 + 7.7 ) * 0.38; }
void main() {
  #include <logdepthbuf_fragment>
  float k = vK.x, sd = vK.y, h = vK.z, a = 0.0, cover = 1.0; vec3 c = vC.rgb;
  vec2 q = vQ; float r = length( q );
  if ( k < 0.5 ) {
    // להבה: y מ-0 (הבסיס) עד 1. הרעש עולה, הצדדים נקרעים, והראש מתפצל ללשונות
    float y = q.y * 0.5 + 0.5, t = uT * ( 1.5 + 0.5 * fract( sd * 3.7 ) );
    float n = fbm2( vec2( q.x * 1.5 + sd * 13.0, y * 2.3 - t * 1.6 ) ), m = fn2( vec2( q.x * 3.4 + sd * 5.0, y * 4.6 - t * 2.9 ) );
    float x = q.x + ( n - 0.5 ) * 1.15 * y, w = mix( 0.80, 0.10, pow( y, 0.85 ) );
    float body = 1.0 - smoothstep( w * 0.45, w, abs( x ) + ( m - 0.5 ) * 0.34 );
    body *= smoothstep( 0.0, 0.10, y ) * ( 1.0 - smoothstep( 0.30 + 0.62 * n, 0.52 + 0.62 * n, y ) );
    float heat = body * ( 1.25 - 0.85 * y ) * ( 0.55 + 0.75 * m );
    c = mix( vec3( 0.95, 0.13, 0.015 ), vec3( 1.0, 0.36, 0.035 ), smoothstep( 0.14, 0.62, heat ) );
    c = mix( c, vec3( 1.0, 0.86, 0.42 ), smoothstep( 0.62, 1.15, heat ) );
    c *= mix( 2.4, 1.45, uDay ); a = smoothstep( 0.04, 0.34, body ) * vC.a; cover = mix( 0.35, 0.8, uDay );
  } else if ( k < 1.5 ) {
    // עשן / אדים: ענן רך עם קצוות לא אחידים, מואר מלמעלה
    float n = fbm2( q * 1.7 + vec2( sd * 17.0, sd * 9.0 - uT * 0.22 ) );
    a = smoothstep( 1.0, 0.25, r + ( n - 0.5 ) * 0.9 ) * vC.a; c *= ( 0.72 + 0.4 * n + 0.22 * q.y ) * mix( 0.16, 1.0, uDay ); c += vec3( 0.55, 0.17, 0.03 ) * h;
  } else if ( k < 2.5 ) {
    // פיח: מתחיל סביב החלון ונמרח למעלה
    float y = q.y * 0.5 + 0.5, n = fbm2( vec2( q.x * 2.6 + sd * 11.0, y * 1.7 ) );
    float w = mix( 0.62, 0.95, y ); a = ( 1.0 - smoothstep( w * 0.45, w, abs( q.x ) + ( n - 0.5 ) * 0.5 ) ) * smoothstep( 0.0, 0.16, y ) * ( 1.0 - smoothstep( 0.25, 0.98, y + ( n - 0.5 ) * 0.35 ) ) * vC.a;
  } else if ( k < 3.5 ) {
    // הבהוב על הקיר
    a = pow( max( 0.0, 1.0 - r ), 1.6 ) * vC.a; cover = 0.0;
  } else if ( k < 4.5 ) {
    // החלון עצמו: חור כהה, ובתוכו אש
    float n = fbm2( vec2( q.x * 2.2 + sd * 7.0, q.y * 1.6 - uT * 1.9 ) ), e = max( abs( q.x ), abs( q.y ) );
    float f = h * smoothstep( 0.35, 0.95, n + 0.45 - 0.38 * q.y ); c = mix( vec3( 0.010, 0.009, 0.008 ), mix( vec3( 1.5, 0.28, 0.03 ), vec3( 2.4, 1.35, 0.35 ), smoothstep( 0.5, 0.95, f ) ), f );
    a = ( 1.0 - smoothstep( 0.93, 1.0, e ) ) * vC.a;
  } else if ( k < 5.5 ) {
    // סילון: פס לאורך התנועה, שבור לטיפות ככל שהוא רחוק
    float n = fn2( vec2( q.x * 3.0 - uT * 9.0 + sd * 31.0, q.y * 2.0 + sd * 3.0 ) );
    a = ( 1.0 - smoothstep( 0.2, 1.0, abs( q.y ) ) ) * ( 1.0 - smoothstep( 0.7, 1.0, abs( q.x ) ) ) * mix( 1.0, smoothstep( 0.25, 0.7, n ), h ) * vC.a; c *= mix( 0.25, 1.0, uDay );
  } else { a = pow( max( 0.0, 1.0 - r ), 2.0 ) * vC.a; cover = 0.0; }
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  a = min( a, 1.0 ); gl_FragColor = vec4( gl_FragColor.rgb * a, a * cover );
}`;

export function createFireFx(root) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
  const A = {}; for (const k of ['iP', 'iU', 'iV', 'iC']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  Object.assign(mat.uniforms, atmoUniforms(), { uT: { value: 0 }, uDay: { value: 1 } });
  mat.name = 'fire-fx'; mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'fire-fx'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.shadow = false;
  root.add(mesh);

  // הדברים המוצקים: צבעי קודקודים, רשת אחת שנבנית מחדש כשהצינור זז
  const KV = 2600, kg = new THREE.BufferGeometry(), KA = {};
  for (const k of ['position', 'normal', 'color']) { KA[k] = new THREE.BufferAttribute(new Float32Array(KV * 3), 3); KA[k].setUsage(THREE.DynamicDrawUsage); kg.setAttribute(k, KA[k]); }
  kg.setDrawRange(0, 0); kg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  const kmat = new THREE.MeshLambertMaterial({ vertexColors: true }); kmat.name = 'fire-kit';
  const kit = new THREE.Mesh(kg, kmat); kit.name = 'fire-kit'; kit.visible = false; kit.castShadow = false; kit.receiveShadow = true; kit.userData.shadow = false; root.add(kit);
  let kn = 0; const O = { x: 0, y: 0, z: 0 };
  const vert = (x, y, z, nx, ny, nz, c) => { if (kn >= KV) return; const o = kn++ * 3, P = KA.position.array, N = KA.normal.array, C = KA.color.array; P[o] = x - O.x; P[o + 1] = y - O.y; P[o + 2] = z - O.z; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; C[o] = c[0]; C[o + 1] = c[1]; C[o + 2] = c[2]; };
  const B = {
    begin(x, y, z) { kn = 0; O.x = x; O.y = y; O.z = z; kit.position.set(x, y, z); },
    /** צינור לאורך נקודות [[x, y, z, רדיוס, צבע]…] */
    tube(P, n = 6) {
      const F = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        let sx = -tz, sy = 0, sz = tx; let sl = Math.hypot(sx, sz); if (sl < 0.05) { sx = 1; sz = 0; sl = 1; } sx /= sl; sz /= sl;
        F.push([sx, sy, sz, ty * sz - tz * sy, tz * sx - tx * sz, tx * sy - ty * sx]);
      }
      const at = (i, j) => { const f = F[i], a = (j / n) * 6.28319, c = Math.cos(a), s = Math.sin(a), nx = f[0] * c + f[3] * s, ny = f[1] * c + f[4] * s, nz = f[2] * c + f[5] * s, p = P[i]; return [p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz, p[4]]; };
      for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); const w = P[i][4]; for (const v of [a, c, b, a, d, c]) vert(v[0], v[1], v[2], v[3], v[4], v[5], w); }
    },
    end() { kg.setDrawRange(0, kn); for (const k in KA) KA[k].needsUpdate = true; kit.visible = kn > 0; },
    hide() { kit.visible = false; kn = 0; },
  };

  let n = 0; const P = A.iP.array, U = A.iU.array, W = A.iV.array, C = A.iC.array;
  return {
    mesh, kit, B, count: () => (mesh.visible ? n : 0),
    begin(t, day) { n = 0; mat.uniforms.uT.value = t % 1000; mat.uniforms.uDay.value = day; },
    /** מרובע: סוג, מרכז, חצי-ציר U, חצי-ציר V, זרע, h (לפי הסוג), צבע ושקיפות */
    put(k, x, y, z, ux, uy, uz, vx, vy, vz, seed, h, r, gg, b, a) {
      if (n >= CAP || a <= 0.004) return; const o = n++ * 4;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = k; U[o] = ux; U[o + 1] = uy; U[o + 2] = uz; U[o + 3] = seed; W[o] = vx; W[o + 1] = vy; W[o + 2] = vz; W[o + 3] = h; C[o] = r; C[o + 1] = gg; C[o + 2] = b; C[o + 3] = a;
    },
    end() { g.instanceCount = n; mesh.visible = n > 0; if (n) for (const k in A) { const at = A[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; } },
    hide() { mesh.visible = false; n = 0; },
    dispose() { root.remove(mesh); root.remove(kit); g.dispose(); kg.dispose(); mat.dispose(); kmat.dispose(); },
  };
}

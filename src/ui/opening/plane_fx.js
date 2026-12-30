// המטוס בסרט ליד הקרקע: צל מגע רך על האספלט (גם ב-low, שבו מפת הצל נגמרת אחרי 110 מ' והמטוס נראה מרחף) ועשן מהצמיגים בנגיעה.
// הכול פונקציה של הזמן מהנגיעה (בלי מצב ובלי אקראיות) — שתי קריאות ציור, תוכנית אחת.
import * as THREE from 'three';
import { wheelsAt, GEAR } from './landing.js';

const N = 26;             // כדורי עשן
const LIFE = 2.6;
const VS = `
attribute vec4 iPos; attribute vec2 iFx; varying vec2 vP; varying vec2 vF;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vP = uv * 2.0 - 1.0; vF = iFx;
  vec4 mv;
  if ( iPos.w > 0.0 ) { mv = modelViewMatrix * vec4( iPos.xyz, 1.0 ); mv.xy += position.xy * iPos.w; }
  else { mv = modelViewMatrix * vec4( position, 1.0 ); mv.xyz *= 0.995; }
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
// iFx.x — אטימות; iFx.y — זרע לעשן, או ‎-1 לצל (הצללית: גוף, כנפיים משוכות ומייצב)
const FS = `
varying vec2 vP; varying vec2 vF; uniform vec3 uCol; uniform float uSoft;
#include <logdepthbuf_pars_fragment>
float seg( vec2 p, vec2 a, vec2 b, float ra, float rb ) { vec2 d = b - a; float t = clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ); return length( p - a - d * t ) - mix( ra, rb, t ); }
void main() {
  #include <logdepthbuf_fragment>
  float a;
  if ( vF.y < 0.0 ) {
    vec2 p = vec2( abs( vP.x ), -vP.y ) * 21.0;
    float d = min( seg( p, vec2( 0.0, -17.5 ), vec2( 0.0, 17.0 ), 1.9, 0.9 ), min( seg( p, vec2( 1.0, -0.4 ), vec2( 16.6, 4.6 ), 2.9, 0.8 ), min( seg( p, vec2( 0.6, 15.4 ), vec2( 6.0, 18.2 ), 1.5, 0.6 ), seg( p, vec2( 5.85, -5.0 ), vec2( 5.85, -1.6 ), 1.0, 0.9 ) ) ) );
    a = 1.0 - smoothstep( -uSoft, uSoft, d );
  } else {
    float r = length( vP ); if ( r > 1.0 ) discard;
    float n = 0.72 + 0.28 * sin( vP.x * 4.0 + vF.y * 11.0 ) * sin( vP.y * 5.0 + vF.y * 7.0 );
    a = pow( 1.0 - r, 1.5 ) * n;
  }
  gl_FragColor = vec4( uCol, a * vF.x );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const material = (color) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, uniforms: { uCol: { value: new THREE.Color(color) }, uSoft: { value: 0.8 } } });

export function createPlaneFx() {
  const group = new THREE.Group();
  group.name = 'airliner-fx';
  // הצל: ריבוע על האספלט, 42 מ', האף ל-‎-Z של הריבוע
  const sg = new THREE.PlaneGeometry(42, 42).rotateX(-Math.PI / 2), nv = sg.attributes.position.count;
  const sFx = new THREE.BufferAttribute(new Float32Array(nv * 2), 2);
  sg.setAttribute('iPos', new THREE.BufferAttribute(new Float32Array(nv * 4), 4));
  sg.setAttribute('iFx', sFx);
  const shadow = new THREE.Mesh(sg, material(0x05070a));
  shadow.name = 'plane-contact'; shadow.renderOrder = 1;
  // העשן: מופעים של ריבוע שפונה למצלמה
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), fx = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  pos.setUsage(THREE.DynamicDrawUsage); fx.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', pos); g.setAttribute('iFx', fx); g.instanceCount = N;
  for (let i = 0; i < N; i++) pos.setW(i, 0.01);
  const smoke = new THREE.Mesh(g, material(0xd9dade));
  smoke.name = 'tyre-smoke'; smoke.renderOrder = 2;
  for (const m of [shadow, smoke]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; group.add(m); }
  const rnd = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  // כל כדור נולד על האספלט ליד אחד משני זוגות הגלגלים, בחצי השנייה הראשונה (רובם מיד), ונשאר מאחור — נסחף עם הרוח ועולה מעט
  const birth = Array.from({ length: N }, (_, i) => Math.pow(rnd(i, 1), 1.8) * 0.55);

  /** rw — המסלול; tt — הזמן מהנגיעה; p — planePose */
  function update(rw, tt, p) {
    const h = p.wheels.h;
    shadow.visible = h < 40;
    shadow.position.set(p.x, rw.y + 0.05, p.z);
    shadow.rotation.y = -p.heading;
    const k = 0.62 * Math.pow(1 - Math.min(1, h / 40), 2.2);
    for (let i = 0; i < nv; i++) sFx.setXY(i, k, -1);
    sFx.needsUpdate = true;
    shadow.material.uniforms.uSoft.value = 0.7 + h * 0.22;
    smoke.visible = tt >= 0 && tt < LIFE + 0.6;
    if (!smoke.visible) return;
    for (let i = 0; i < N; i++) {
      const a = tt - birth[i];
      if (a <= 0 || a >= LIFE) { fx.setXY(i, 0, 1); continue; }
      const w = wheelsAt(rw, birth[i]), u = a / LIFE, side = i & 1 ? 1 : -1, r = 0.7 + 3.6 * Math.sqrt(u) * (0.75 + 0.5 * rnd(i, 2));
      // נגרר מעט אחרי המטוס ונעצר
      pos.setXYZW(i, w.x + 9 * (1 - Math.exp(-a * 2.2)) * (0.4 + rnd(i, 3)), rw.y + 0.2 + r * 0.55 + a * 0.35, w.z + side * (GEAR.halfTrack - 0.5) + (rnd(i, 4) - 0.5) * (1.2 + a * 1.4), r);
      fx.setXY(i, 0.8 * Math.min(1, a * 12) * Math.pow(1 - u, 1.3), rnd(i, 5));
    }
    pos.needsUpdate = fx.needsUpdate = true;
  }
  return { group, update, dispose() { for (const m of [shadow, smoke]) { m.geometry.dispose(); m.material.dispose(); } } };
}

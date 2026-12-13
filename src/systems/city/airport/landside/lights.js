// הצד של העיר — הילות האור (THREE.Points אחד, קריאת ציור אחת, תוסף): גגון הכניסה, שלטים, גגוני האוטובוס, המוניות, החניון, המלון, המזרקה.
// נראות רק בלילה (ביום — כמעט לא). שיידר דיסק רך כמו של airport/lights.js (עם logdepthbuf — המעבד משתמש בעומק לוגריתמי).
import * as THREE from 'three';
import { U } from '../../materials.js';

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uNight; uniform float uPx; uniform float uDay;
attribute vec3 aCol; attribute float aSize;
varying vec3 vCol; varying float vI; varying float vPx;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  float dist = max(-mv.z, 1.0);
  vec4 mvp = mv; mvp.xyz += normalize(-mv.xyz) * min(1.2, 0.25 * length(mv.xyz));
  gl_Position = projectionMatrix * mvp;
  #include <logdepthbuf_vertex>
  float I = mix(uDay, 1.0, uNight);
  vCol = aCol; vI = I;
  float px = aSize * uPx / dist;
  px *= mix(0.5, 1.0, uNight);
  float sz = clamp(px, 2.0, 56.0);
  gl_PointSize = I < 0.002 ? 0.0 : sz;
  vPx = sz;
  vI *= clamp(sqrt(px / 2.0), 0.4, 1.0);
}`;
const FRAG = /* glsl */`
#include <logdepthbuf_pars_fragment>
varying vec3 vCol; varying float vI; varying float vPx;
void main(){
  #include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float sharp = smoothstep(3.0, 12.0, vPx);
  float core = exp(-r2 * mix(0.8, 5.0, sharp)); float halo = exp(-r2 * 1.8) * 0.45 * sharp;
  vec3 c = vCol * (core * 1.6 + halo) * vI + vec3(1.0) * core * core * core * 0.2 * vI;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** halos: [[x,y,z,hex,size]…] → { object, count, frame(cam, heightPx) } */
export function buildHalos(halos) {
  const P = [], Cc = [], Sz = [];
  const c = new THREE.Color();
  for (const h of halos) { c.set(h[3]); P.push(h[0], h[1], h[2]); Cc.push(c.r, c.g, c.b); Sz.push(h[4] || 2); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(Cc, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(Sz, 1));
  geo.computeBoundingSphere();
  const uPx = { value: 400 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNight: U.uNight, uPx, uDay: { value: 0.04 } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'landside-lights';
  pts.renderOrder = 3; pts.frustumCulled = true;
  pts.userData.tcShadowSet = true; pts.castShadow = false; pts.receiveShadow = false;
  return {
    object: pts, count: Sz.length,
    frame(cam, heightPx) { if (cam && cam.isPerspectiveCamera && heightPx > 0) uPx.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)); },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

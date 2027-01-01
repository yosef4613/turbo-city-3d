// שירותי הקרקע — הערכות שמציירות את הרחבה: big (הכלים והחלקים הנעים), bits (אנשים, מזוודות, צינורות, דלתות המטוס),
// הצללים הרכים, וההילות של הלילה. הבנייה והשיידר — kit.js, הדגמים — models.js / people.js / doors.js.
import * as THREE from 'three';
import { makeKit, makeAtlas, U } from './kit.js';
import { buildBig, buildBits } from './models.js';
import { buildPeople, buildCockpit } from './people.js';
import { buildDoors } from './doors.js';

export const setNight = (k, t) => { U.uNight.value = k; U.uTime.value = t % 1000; };

/** צל רך: ריבוע עם מרקם עיגול מטושטש (מצויר בקוד), שקוף */
export function makeShadows(cap) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const im = g.createImageData(64, 64);   // מלבן מעוגל: כהה ואחיד מתחת לכלי, ונמס בשוליים
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 32, v = Math.abs(y - 31.5) / 32, q = Math.hypot(Math.max(0, u - 0.5), Math.max(0, v - 0.56)) / 0.42, t = Math.max(0, 1 - q); im.data[(y * 64 + x) * 4 + 3] = 255 * 0.74 * t * t * (3 - 2 * t); }
  g.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
  mat.name = 'ground-shadow';
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'ground-shadows'; mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let n = 0;
  return {
    mesh, begin() { n = 0; },
    add(m) { if (n < cap) mesh.setMatrixAt(n++, m); },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) { const a = mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; } return n; },
    tris: () => n * 2, dispose() { mesh.dispose(); geo.dispose(); tex.dispose(); mat.dispose(); },
  };
}

/** ההילות של הלילה: נקודות זוהרות למשואות ולפנסים. קריאת ציור אחת, ורק כשיש מה להראות */
export function makeGlow(cap, height) {
  const P = new Float32Array(cap * 3), Q = new Float32Array(cap * 4), geo = new THREE.BufferGeometry();
  const aP = new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage), aQ = new THREE.BufferAttribute(Q, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aP); geo.setAttribute('aQ', aQ); geo.setDrawRange(0, 0);
  const uS = { value: 360 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uS },
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aQ; uniform float uS; varying vec3 vC;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.z += 0.25; gl_Position = projectionMatrix * mv; float px = aQ.w * projectionMatrix[1][1] * uS / max(0.5, -mv.z); vC = aQ.rgb * clamp(px / 3.0, 0.3, 1.0); gl_PointSize = clamp(px, 3.0, 110.0);
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vC;
void main() {
#include <logdepthbuf_fragment>
vec2 d = gl_PointCoord * 2.0 - 1.0; float r = dot(d, d); if (r > 1.0) discard; gl_FragColor = vec4(vC * (exp(-r * 5.0) * (1.0 - r) + 0.5 * exp(-r * 40.0)), 1.0);
#include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  mat.name = 'ground-glow';
  const mesh = new THREE.Points(geo, mat); mesh.name = 'ground-glow'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 5; mesh.userData.shadow = false; mesh.visible = false;
  let n = 0;
  return {
    mesh, begin() { n = 0; },
    add(x, y, z, r, g, b, size) { if (n >= cap) return; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; Q[n * 4] = r; Q[n * 4 + 1] = g; Q[n * 4 + 2] = b; Q[n * 4 + 3] = size; n++; },
    end() { mesh.visible = n > 0; geo.setDrawRange(0, n); if (n) { uS.value = height(); for (const [a, s] of [[aP, 3], [aQ, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } } return n; },
    tris: () => 0, dispose() { geo.dispose(); mat.dispose(); },
  };
}

export function buildKits(height = () => 360) {
  const atlas = makeAtlas();
  const K = {
    big: makeKit('big', buildBig, 128, 1800),
    bits: makeKit('bits', (b) => { buildBits(b); buildPeople(b); buildCockpit(b); buildDoors(b); }, 32, 4200),
    shadows: makeShadows(420),
    glow: makeGlow(420, height),
  };
  return Object.assign(K, { disposeAtlas: () => atlas.dispose() });
}

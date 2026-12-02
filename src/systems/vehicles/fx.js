// כלי רכב — אפקטים (ציור בלבד, ב-frame): עשן צמיגים בהחלקה, עשן נזק, להבות ניטרו, סימני בלימה על הכביש.
// שתי מערכות חלקיקים (רגילה ואדיטיבית) ורצועת סימנים — 3 קריאות ציור לכל הרכבים יחד.
import * as THREE from 'three';

const VS = `
attribute vec3 iPos; attribute vec4 iData; attribute vec3 iCol;
varying vec2 vUv; varying float vA; varying vec3 vCol; varying float vSeed;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = position.xy; vA = iData.y; vCol = iCol; vSeed = iData.w;
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  float c = cos(iData.z), s = sin(iData.z);
  vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
  mv.xy += q * iData.x;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const FS = `
varying vec2 vUv; varying float vA; varying vec3 vCol; varying float vSeed;
uniform float uAdd;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + vSeed * 17.0) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  float soft = pow(1.0 - r, 1.6);
  float nz = 0.65 + 0.35 * n2(vUv * 2.6 + vSeed * 9.0);
  float a = soft * nz * vA;
  if (uAdd > 0.5) gl_FragColor = vec4(vCol * a, 1.0);
  else gl_FragColor = vec4(vCol, a);
  // הטון וה-sRGB (שני הענפים) — בציור הישיר ב-low (במאגר של postfx three מבטל את שניהם)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function particles(max, additive) {
  const base = new THREE.PlaneGeometry(2, 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  const dat = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  const col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage); dat.setUsage(THREE.DynamicDrawUsage); col.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', pos); g.setAttribute('iData', dat); g.setAttribute('iCol', col);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, uniforms: { uAdd: { value: additive ? 1 : 0 } },
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 3 : 2;
  const P = []; // {x,y,z, vx,vy,vz, life, max, s0, s1, a0, rot, vr, r,g,b, seed, grow}
  return {
    mesh,
    spawn(o) {
      if (P.length >= max) P.shift();
      P.push(o);
    },
    update(dt, camPos) {
      // r6-cpu: בלי חלקיקים — בלי עבודה ובלי קריאת ציור ריקה (instanceCount 0 עדיין נספר ונשלח לדרייבר)
      if (!P.length) {
        if (g.instanceCount) g.instanceCount = 0;
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      let n = 0;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.life += dt;
        if (p.life >= p.max) { P.splice(i, 1); continue; }
      }
      // מהרחוק לקרוב (שקיפות נכונה)
      if (!additive && camPos) P.sort((a, b) => ((b.x - camPos.x) ** 2 + (b.z - camPos.z) ** 2) - ((a.x - camPos.x) ** 2 + (a.z - camPos.z) ** 2));
      for (const p of P) {
        const t = p.life / p.max;
        p.vx *= 1 - dt * p.drag; p.vz *= 1 - dt * p.drag; p.vy = p.vy * (1 - dt * p.drag) + p.lift * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rot += p.vr * dt;
        const a = p.a0 * (t < 0.12 ? t / 0.12 : 1 - Math.pow((t - 0.12) / 0.88, 1.3));
        const sz = p.s0 + (p.s1 - p.s0) * Math.sqrt(t);
        // המרכז עולה עם הגודל — פחות חיתוך חד בקרקע
        pos.array[n * 3] = p.x; pos.array[n * 3 + 1] = p.y + (additive || p.flat ? 0 : sz * 0.55); pos.array[n * 3 + 2] = p.z;
        dat.array[n * 4] = sz; dat.array[n * 4 + 1] = Math.max(0, a); dat.array[n * 4 + 2] = p.rot; dat.array[n * 4 + 3] = p.seed;
        col.array[n * 3] = p.r; col.array[n * 3 + 1] = p.g; col.array[n * 3 + 2] = p.b;
        n++;
      }
      g.instanceCount = n;
      pos.needsUpdate = dat.needsUpdate = col.needsUpdate = true;
      pos.clearUpdateRanges(); dat.clearUpdateRanges(); col.clearUpdateRanges();
      pos.addUpdateRange(0, n * 3); dat.addUpdateRange(0, n * 4); col.addUpdateRange(0, n * 3);
    },
    count: () => P.length,
    clear() { P.length = 0; g.instanceCount = 0; mesh.visible = false; },
  };
}

// סימני בלימה: טבעת של מרובעים על הקרקע
function skids(max) {
  const pos = new Float32Array(max * 6 * 3), alpha = new Float32Array(max * 6);
  const g = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aa = new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pa); g.setAttribute('aA', aa);
  g.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying float vA;
void main(){
  gl_FragColor = vec4(0.035,0.035,0.04, vA * 0.62);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false; // r6-cpu: בלי סימנים — בלי קריאת ציור ריקה
  let head = 0, used = 0;
  return {
    mesh,
    add(ax, ay, az, bx, by, bz, w, a0, a1) {
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * w * 0.5, nz = (dx / l) * w * 0.5;
      // r6-cpu: בלי מערכים זמניים, והעלאה ל-GPU רק של המרובע החדש (קודם — כל המאגר, 216 ק"ב, בכל סימן)
      const o = head * 6;
      const put = (i, x, y, z, a) => { pos[(o + i) * 3] = x; pos[(o + i) * 3 + 1] = y; pos[(o + i) * 3 + 2] = z; alpha[o + i] = a; };
      put(0, ax - nx, ay, az - nz, a0); put(1, ax + nx, ay, az + nz, a0); put(2, bx + nx, by, bz + nz, a1);
      put(3, ax - nx, ay, az - nz, a0); put(4, bx + nx, by, bz + nz, a1); put(5, bx - nx, by, bz - nz, a1);
      head = (head + 1) % max;
      used = Math.min(max, used + 1);
      g.setDrawRange(0, used * 6);
      pa.addUpdateRange(o * 3, 18); aa.addUpdateRange(o, 6);
      pa.needsUpdate = aa.needsUpdate = true;
      mesh.visible = true;
    },
    clear() { used = 0; head = 0; g.setDrawRange(0, 0); mesh.visible = false; },
    count: () => used,
  };
}

export function createFx() {
  const smoke = particles(700, false);
  const fire = particles(360, true);
  const marks = skids(3000);
  const root = new THREE.Group();
  root.name = 'vehicles-fx';
  root.add(marks.mesh, smoke.mesh, fire.mesh);
  return { root, smoke, fire, marks };
}

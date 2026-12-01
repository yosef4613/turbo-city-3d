// מים בסיסיים של world — רק עד שהמים האמיתיים של render בסצנה.
// (לפי החלוקה בסבב 2: המים עצמם — גלים, קצף, השתקפות — של render. כאן: מישור הים בגובה 0 עד האופק,
//  פני הנהר בגובה RIVER_LEVEL, צבע לפי הקרבה לחוף (רדוד → עמוק) וגלים קלים בנורמלים.)
// כשבסצנה יש אובייקט בשם 'render:water' — המים האלה מוסתרים (index.js בודק).
import * as THREE from 'three';
import { RIVER_POLY, RIVER_LEVEL, inSea } from '../../shared/terrain.js';

const WAVES = /* glsl */ `
vec3 tcWaveN(vec2 p, float t) {
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.21 + t * 1.1) * 0.06;
  g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 0.37 + t * 1.6) * 0.04;
  g += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 0.83 + t * 2.3) * 0.025;
  g += vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 1.9 + t * 3.1) * 0.015;
  return normalize(vec3(-g.x, 1.0, -g.y));
}`;

function waterMaterial(uniforms, river) {
  // Phong (זול) — זה רק מים זמניים עד המים של render
  const m = new THREE.MeshPhongMaterial({ color: river ? 0x2b7f8f : 0x1e8fa6, shininess: 90, specular: 0x555555, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  m.name = river ? 'world-river' : 'world-sea';
  m.customProgramCacheKey = () => (river ? 'tc-water-r' : 'tc-water-s');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTcW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTcW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTcW;
uniform float uTime; uniform sampler2D tCoast; uniform float uHasCoast;
uniform vec3 cShallow; uniform vec3 cMid; uniform vec3 cDeep;
${WAVES}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${river ? '' : `{
  vec2 uv = vTcW.xz / 4000.0;
  float inMap = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  // המרחק מהחוף (מטקסטורה C: 0.5 = קו החוף; כל 0.1 = 30 מ')
  float sd = uHasCoast > 0.5 ? (texture2D(tCoast, clamp(uv, 0.0, 1.0)).r - 0.5) * 300.0 : -400.0;
  float off = max(0.0, -sd) + (1.0 - inMap) * 400.0;
  vec3 c = mix(cShallow, cMid, smoothstep(5.0, 70.0, off));
  c = mix(c, cDeep, smoothstep(60.0, 150.0, off));
  diffuseColor.rgb = c;
}`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float d = length(cameraPosition - vTcW);
  vec3 wn = tcWaveN(vTcW.xz, uTime);
  wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), smoothstep(200.0, 2500.0, d)));
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
}`);
  };
  return m;
}

export function createBasicWater({ coastTex }) {
  const group = new THREE.Group();
  group.name = 'world-water';
  const uniforms = {
    uTime: { value: 0 },
    tCoast: { value: coastTex || null },
    uHasCoast: { value: coastTex ? 1 : 0 },
    cShallow: { value: new THREE.Color('#3FC1C9') },
    cMid: { value: new THREE.Color('#1E8FA6') },
    cDeep: { value: new THREE.Color('#0E5470') },
  };
  // הים: מישור ענק בגובה 0 (השטח מסתיר אותו ביבשה)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1).rotateX(-Math.PI / 2), waterMaterial(uniforms, false));
  sea.position.set(2000, 0, 2000);
  sea.receiveShadow = true;
  sea.name = 'world-sea';
  sea.renderOrder = 2; // אחרי השטח — מה שמוסתר ביבשה לא מוצל (early-z)
  group.add(sea);
  // הנהר: רצועה לאורך המצולע; בשפך — יורד לגובה הים
  const n = RIVER_POLY.length / 2;
  const pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const L = RIVER_POLY[i], R = RIVER_POLY[2 * n - 1 - i];
    const cx = (L[0] + R[0]) / 2, cz = (L[1] + R[1]) / 2;
    const y = inSea(cx, cz) ? 0.02 : RIVER_LEVEL;
    pos.push(L[0], y, L[1], R[0], y, R[1]);
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  // הכיוון: נורמל כלפי מעלה
  const nn = rg.attributes.normal;
  for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  const river = new THREE.Mesh(rg, waterMaterial(uniforms, true));
  river.material.side = THREE.DoubleSide;
  river.name = 'world-river';
  river.renderOrder = 2;
  river.receiveShadow = true;
  group.add(river);
  return {
    group,
    setTime(t) { uniforms.uTime.value = t; },
    setEnv(env) {
      for (const m of [sea.material, river.material]) if (m.envMap !== env) { m.envMap = env; m.reflectivity = 0.35; m.needsUpdate = true; }
    },
    dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}

// החומרים של ספינת האוויר, בקובץ קטן: sky/index.js מכין אותם במסך הטעינה, וכך השיידרים לא נבנים באמצע נסיעה כשהספינה נטענת (ship/mesh.js)
import * as THREE from 'three';

export function farMat(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x000000, vertexColors: true, side: THREE.DoubleSide }); m.name = 'sky-ship-far';
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float tcLogo = step( -0.01, vMapUv.x );\n\tdiffuseColor.rgb *= mix( vec3( 1.0 ), texture2D( map, vMapUv ).rgb, tcLogo );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= tcLogo;'); };
  m.customProgramCacheKey = () => 'sky-ship-far-1'; return m;
}
export function logoMat(tex) { const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x000000 }); m.name = 'sky-logo'; return m; }
/** קבוצה מוסתרת (לא מצוירת אף פעם) שמחזיקה את שתי התוכניות */
export function warmShip() {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const g = new THREE.PlaneGeometry(0.1, 0.1), root = new THREE.Group(); root.name = 'sky-warm'; root.visible = false; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
  for (const m of [farMat(t), logoMat(t)]) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = false; o.userData.shadow = false; root.add(o); }
  return root;
}

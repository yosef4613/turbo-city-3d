// r3-interior-cam: יוסף בקריאת ציור אחת — לבתוך מבנים (הבית, הטרמינל…), שם התקציב הוא "עד +1 קריאת ציור".
// הדמות הרגילה: SkinnedMesh אחד עם 3 חומרים (בד · עור ושיער · מבריק) = 3 קריאות. כאן — חומר אחד על אותה גאומטריה
// ואותו שלד: לכל קודקוד "חלק" (aPart, מהקבוצות של הגאומטריה), והשיידר בוחר את המפה (אריג / הראש / העיניים), החספוס
// ועטיפת האור של העור לפי החלק. אותו מראה, קריאה אחת. החומר נבנה פעם אחת (בפעם הראשונה שנכנסים למבנה).
import * as THREE from 'three';

const DIFFUSE_LINE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const SKIN_WRAP = `
  if ( vTcPart > 0.5 && vTcPart < 1.5 ) {
    float tcNL = dot( geometryNormal, directLight.direction );
    float tcWrap = saturate( ( tcNL + 0.45 ) / 1.45 );
    vec3 tcSss = vec3( 0.62, 0.25, 0.16 ) * max( tcWrap - saturate( tcNL ), 0.0 );
    reflectedLight.directDiffuse += ( irradiance * ( 1.0 - F ) + directLight.color * tcSss ) * diffuseBRDF;
  } else {
    reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
  }
`;

export function createOnePass(char) {
  const geo = char.mesh.geometry;
  const [cloth, skin, gloss] = char.materials;
  // החלק של כל קודקוד — לפי הקבוצות (materialIndex)
  if (!geo.getAttribute('aTcPart')) {
    const n = geo.getAttribute('position').count;
    const part = new Float32Array(n);
    const idx = geo.index ? geo.index.array : null;
    for (const g of geo.groups) {
      for (let i = g.start; i < g.start + g.count; i++) part[idx ? idx[i] : i] = g.materialIndex;
    }
    geo.setAttribute('aTcPart', new THREE.BufferAttribute(part, 1));
  }
  const rough = skin.roughnessMap || null;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.32, map: cloth.map || skin.map || null });
  mat.name = 'yosef-onepass';
  const U = {
    tcHead: { value: skin.map || null },
    tcEye: { value: gloss.map || null },
    tcRough: { value: rough },
    tcRoughOn: { value: rough ? 1 : 0 },
    tcR: { value: new THREE.Vector3(cloth.roughness, rough ? 1 : skin.roughness, gloss.roughness) },
    // מילוי חם עדין: בתוך מבנה השמש חסומה, ובלי זה רק אור השמיים (כחול) מגיע — החולצה הלבנה נראית כחולה
    tcFill: { value: new THREE.Color(0.075, 0.062, 0.048) },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aTcPart;\nvarying float vTcPart;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTcPart = aTcPart;');
    let f = 'varying float vTcPart;\nuniform sampler2D tcHead;\nuniform sampler2D tcEye;\nuniform sampler2D tcRough;\nuniform float tcRoughOn;\nuniform vec3 tcR;\nuniform vec3 tcFill;\n' + sh.fragmentShader;
    f = f.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 tcS = vTcPart < 0.5 ? texture2D( map, vMapUv ) : ( vTcPart < 1.5 ? texture2D( tcHead, vMapUv ) : texture2D( tcEye, vMapUv ) );
  diffuseColor *= ( vMapUv.x < -0.5 ) ? vec4( 1.0 ) : tcS;
#endif
`);
    f = f.replace('#include <roughnessmap_fragment>', `
float roughnessFactor = vTcPart < 0.5 ? tcR.x : ( vTcPart < 1.5 ? tcR.y : tcR.z );
#ifdef USE_MAP
  if ( vTcPart > 0.5 && vTcPart < 1.5 && tcRoughOn > 0.5 ) roughnessFactor *= texture2D( tcRough, vMapUv ).g;
#endif
`);
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * tcFill;');
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment;
    if (chunk && chunk.includes(DIFFUSE_LINE)) f = f.replace('#include <lights_physical_pars_fragment>', chunk.replace(DIFFUSE_LINE, SKIN_WRAP));
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'tc3d-yosef-onepass-2';
  return mat;
}

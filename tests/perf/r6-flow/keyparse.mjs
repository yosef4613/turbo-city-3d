// פירוק מפתח המטמון של תוכנית שיידר ב-three r187 (WebGLPrograms.getProgramCacheKey) לשדות בשם — לכלי r6-flow
const P = 'precision outputColorSpace envMapMode envMapPMREM envMapMaxLod envMapSize mapUv alphaMapUv lightMapUv aoMapUv bumpMapUv normalMapUv displacementMapUv emissiveMapUv metalnessMapUv roughnessMapUv anisotropyMapUv clearcoatMapUv clearcoatNormalMapUv clearcoatRoughnessMapUv diffuseRoughnessMapUv iridescenceMapUv iridescenceThicknessMapUv sheenColorMapUv sheenRoughnessMapUv specularMapUv specularColorMapUv specularIntensityMapUv transmissionMapUv thicknessMapUv combine fogExp2 sizeAttenuation morphTargetsCount numSunLights numDirLights numPointLights numSpotLights numSpotLightMaps numHemiLights numRectAreaLights numSunLightShadows numDirLightShadows numPointLightShadows numSpotLightShadows numSpotLightShadowsWithMaps numLightProbes numLightProbeGrids shadowMapType toneMapping numClippingPlanes numClipIntersection depthPacking'.split(' ');
const B1 = { 0: 'instancing', 1: 'instancingColor', 2: 'instancingMorph', 3: 'matcap', 4: 'envMap', 5: 'normalMapObjectSpace', 6: 'normalMapTangentSpace', 7: 'clearcoat', 8: 'iridescence', 9: 'alphaTest', 10: 'vertexColors', 11: 'vertexAlphas', 12: 'vertexUv1s', 13: 'vertexUv2s', 14: 'vertexUv3s', 15: 'vertexTangents', 16: 'anisotropy', 17: 'alphaHash', 18: 'batching', 19: 'dispersion', 24: 'retroreflection', 25: 'diffuseRoughness', 20: 'batchingColor', 21: 'gradientMap', 22: 'packedNormalMap', 23: 'vertexNormals' };
const B2 = { 0: 'fog', 1: 'useFog', 2: 'flatShading', 3: 'logDepth', 4: 'reversedDepth', 5: 'skinning', 6: 'morphTargets', 7: 'morphNormals', 8: 'morphColors', 9: 'premultipliedAlpha', 10: 'shadowMapEnabled', 11: 'doubleSided', 12: 'flipSided', 13: 'useDepthPacking', 14: 'dithering', 15: 'transmission', 16: 'sheen', 17: 'opaque', 18: 'pointsUvs', 19: 'decodeVideoTexture', 20: 'decodeVideoTextureEmissive', 21: 'alphaToCoverage', 22: 'numLightProbeGrids', 23: 'hasPositionAttribute' };
const bits = (m, names) => { const o = []; for (let i = 0; i < 26; i++) if (m & (1 << i)) o.push(names[i] || 'b' + i); return o; };
export function parseKey(key) {
  const f = key.split(',');
  let i = f.findIndex((x, k) => k >= 1 && /^(highp|mediump|lowp)$/.test(x) && P.length + k + 3 <= f.length);
  if (i < 0) return { raw: key };
  const head = f.slice(0, i);
  const out = { shader: head[0], defines: {} };
  // head: shaderID | vs,fs — ואחריו זוגות defines
  let d = 1;
  if (/^\d+$/.test(head[0]) && /^\d+$/.test(head[1] || '')) { out.shader = head[0] + '/' + head[1]; d = 2; }
  for (; d + 1 < head.length + 1; d += 2) if (head[d] !== undefined) out.defines[head[d]] = head[d + 1];
  for (let k = 0; k < P.length; k++) out[P[k]] = f[i + k];
  const m1 = +f[i + P.length], m2 = +f[i + P.length + 1];
  out.flags = [...bits(m1, B1), ...bits(m2, B2)];
  out.rOut = f[i + P.length + 2];
  out.custom = f.slice(i + P.length + 3).join(',');
  return out;
}
// הבדלים בין שני מפתחות מפורקים (שמות שדות)
export function diffKeys(a, b) {
  const d = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'flags') {
      const A = new Set(a.flags), Bs = new Set(b.flags);
      for (const x of A) if (!Bs.has(x)) d.push('-' + x);
      for (const x of Bs) if (!A.has(x)) d.push('+' + x);
    } else if (k === 'defines') {
      if (JSON.stringify(a.defines) !== JSON.stringify(b.defines)) d.push('defines');
    } else if (a[k] !== b[k]) d.push(k === 'custom' ? 'custom' : `${k}:${a[k]}→${b[k]}`);
  }
  return d;
}

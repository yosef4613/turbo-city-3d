// ציור ואווירה — עדכון מפת הסביבה במנות (r4-low, רק ב-low).
// העדכון המחזורי (כל 0.2 שעת משחק ≈ 12 שנ') עשה הכול בפריים אחד: קוביית השמיים (6×128²), אפיית השמיים הנראים (6×384²,
// שיידר מלא) וה-PMREM של three r187 — ‏256 דגימות GGX לכל פיקסל ברמה 1 (6×128²) וברמה 2, ואינטגרציה של 768 טקסלים לפיקסל
// ברמות הגסות: ‎~38 מיליון דגימות טקסטורה בבת אחת. בכרטיס משולב זו קפיצה בפריים, כל 12 שניות.
// כאן: אותה עבודה בדיוק (אותם חומרים, אותם מדים, אותו יעד), מנה אחת בכל פריים — עד MAX_FETCH דגימות. האור של השמיים זז
// בין עדכון לעדכון בפחות משינוי של גוון אחד, כך שהמעבר רמה־אחרי־רמה לא נראה (קודם — קפיצה אחת).
// משתמש בפונקציות הפנימיות של PMREMGenerator (three נעול ב-package.json); אם הן ישתנו — ready() מחזיר false והעדכון נשאר מלא.
import * as THREE from 'three';

const MAX_FETCH = 2.2e6;
const GGX = 256, INT_SIZE = 16, INT_LEVELS = 3, INT_FETCH = 768; // קבועים של PMREMGenerator (r187)

export function createEnvSlices(renderer) {
  let steps = null, at = 0;

  // פאה אחת (או רצועה שלה, y0..y1) של קוביית יעד ברמה lod — כמו PMREMGenerator._renderCube / CubeCamera.update
  function face(target, f, lod, scene, cubeCam, y0 = 0, y1 = 1) {
    if (cubeCam.coordinateSystem !== renderer.coordinateSystem) { cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem(); }
    if (cubeCam.parent === null) cubeCam.updateMatrixWorld();
    const size = target.width >> lod, part = y0 > 0 || y1 < 1;
    const rt = renderer.getRenderTarget(), af = renderer.getActiveCubeFace(), am = renderer.getActiveMipmapLevel();
    target.viewport.set(0, 0, size, size);
    if (part) { target.scissorTest = true; target.scissor.set(0, Math.round(size * y0), size, Math.round(size * y1) - Math.round(size * y0)); }
    renderer.setRenderTarget(target, f, lod);
    renderer.render(scene, cubeCam.children[f]);
    target.viewport.set(0, 0, target.width, target.height);
    if (part) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); }
    renderer.setRenderTarget(rt, af, am);
  }

  // האם אפשר לעבוד במנות: כבר היה עדכון מלא (החומרים והיעד קיימים), והמבנה הפנימי הוא של r187
  function ready(pmrem, envTarget) {
    return !!(pmrem && envTarget && envTarget.texture.mipmaps && envTarget.texture.mipmaps.length > INT_LEVELS
      && pmrem._ggxMaterial && pmrem._integrationMaterial && pmrem._sourceTarget && pmrem._boxMesh && pmrem._cubeCamera
      && typeof pmrem._textureToCubemap === 'function' && typeof THREE.PMREMGenerator.lodToRoughness === 'function'
      && pmrem._ggxMaterial.fragmentShader.includes('#define GGX_SAMPLES ' + GGX + 'u')
      && pmrem._ggxMaterial.uniforms.lodBias && pmrem._integrationMaterial.uniforms.sourceLod);
  }

  function start({ pmrem, envTarget, cubeRT, cubeCam, envScene }) {
    steps = []; at = 0;
    for (let f = 0; f < 6; f += 2) steps.push(() => { face(cubeRT, f, 0, envScene, cubeCam); face(cubeRT, f + 1, 0, envScene, cubeCam); });
    steps.push(() => pmrem._textureToCubemap(cubeRT.texture));
    const size = envTarget.width, maxLod = envTarget.texture.mipmaps.length - 1;
    let batch = [], load = 0;
    const flush = () => { if (batch.length) { const b = batch; steps.push(() => { for (let i = 0; i < b.length; i++) b[i](); }); } batch = []; load = 0; };
    for (let lod = 0; lod <= maxLod; lod++) {
      const rough = THREE.PMREMGenerator.lodToRoughness(lod, maxLod), integ = lod > maxLod - INT_LEVELS;
      const mat = integ ? pmrem._integrationMaterial : pmrem._ggxMaterial, U = mat.uniforms;
      const s = size >> lod, cost = s * s * (integ ? INT_FETCH : rough < 0.001 ? 8 : GGX);
      const parts = Math.max(1, Math.ceil(cost / MAX_FETCH));
      for (let f = 0; f < 6; f++) for (let p = 0; p < parts; p++) {
        if (load + cost / parts > MAX_FETCH) flush();
        load += cost / parts;
        batch.push(() => {
          U.envMap.value = pmrem._sourceTarget.texture;
          U.roughness.value = rough;
          if (integ) U.sourceLod.value = Math.log2(size / INT_SIZE);
          else U.lodBias.value = rough > 0 ? Math.log2(size) + 0.5 * Math.log2(6 / (GGX * Math.pow(rough, 4))) + 0.5 : 0;
          pmrem._boxMesh.material = mat;
          face(envTarget, f, lod, pmrem._boxMesh, pmrem._cubeCamera, p / parts, (p + 1) / parts);
        });
      }
    }
    flush();
  }

  return {
    ready,
    start,
    // מנה אחת; מחזיר true כל עוד נשארה עבודה
    step() {
      if (!steps) return false;
      steps[at++]();
      if (at >= steps.length) steps = null;
      return !!steps;
    },
    cancel() { steps = null; },
    get busy() { return !!steps; },
    get size() { return steps ? steps.length : 0; },
  };
}

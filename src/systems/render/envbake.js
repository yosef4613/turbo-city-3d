// ציור ואווירה — מפת הסביבה (PMREM מהשמיים) בחלקים (r4-fast2x).
// כל כמה שניות, כשהשמש זזה, המפה נבנית מחדש: 6 פאות שמיים, העתקה ל-256², ואז לכל רמת חספוס 6 פאות עם 256 דגימות לפיקסל
// (three r187) — כ-37 מיליון דגימות קובייה, הכול בפריים אחד. בכרטיס משולב זה הפריים הארוך הבודד שחוזר כל כמה שניות, גם
// ב-low. כאן: (1) 64 דגימות במקום 256 — המקור שמיים חלקים, וכל דגימה ממילא נקראת ממיפמפ בגודל שלה (lodBias): אותה תוצאה;
// (2) הבנייה נפרסת: מנה קטנה בכל פריים, לתוך אותה מפה (השינוי בין עדכון לעדכון — חמש דקות משחק — לא נראה לעין).
// קפיצה (שינוי שעה, טעינה, שחזור הקשר) — הכול מיד (full).
import * as THREE from 'three';

const SAMPLES = 64;

export function createEnvBake(renderer, envScene, skyCube) {
  const gen = new THREE.PMREMGenerator(renderer);
  let target = null, job = null, cam = null;
  // הדגימות: החלפה בשיידר של three ברגע שהוא נוצר; לא נמצא (גרסה אחרת) — נשאר 256
  function patch() {
    const m = gen._ggxMaterial;
    if (!m || m.userData.tcPatched) return;
    m.userData.tcPatched = true;
    if (!m.fragmentShader.includes('#define GGX_SAMPLES 256u') || !m.fragmentShader.includes('+ lodBias')) return;
    const k = Math.log2(256 / SAMPLES) / 2;
    m.fragmentShader = m.fragmentShader.replace('#define GGX_SAMPLES 256u', '#define GGX_SAMPLES ' + SAMPLES + 'u').replace('+ lodBias', '+ lodBias + ' + k.toFixed(4));
    m.needsUpdate = true;
  }
  // פאה אחת של רמה אחת — כמו gen._renderCube, בלי שאר הפאות
  function face(root, camera, rt, f, lod) {
    const c = camera.children[f];
    if (camera.coordinateSystem !== renderer.coordinateSystem) { camera.coordinateSystem = renderer.coordinateSystem; camera.updateCoordinateSystem(); }
    if (camera.parent === null) camera.updateMatrixWorld();
    const pr = renderer.getRenderTarget(), pf = renderer.getActiveCubeFace(), pm = renderer.getActiveMipmapLevel(), xr = renderer.xr.enabled, ac = renderer.autoClear;
    renderer.xr.enabled = false; renderer.autoClear = true;
    const s = rt.width >> lod;
    rt.viewport.set(0, 0, s, s);
    renderer.setRenderTarget(rt, f, lod);
    renderer.render(root, c);
    rt.viewport.set(0, 0, rt.width, rt.height);
    renderer.setRenderTarget(pr, pf, pm);
    renderer.xr.enabled = xr; renderer.autoClear = ac;
  }
  function* steps() {
    // השמיים: 6 פאות של 128² — שתיים בפריים
    for (let f = 0; f < 6; f++) { face(envScene, cam, skyCube, f, 0); if (f & 1) yield; }
    gen._setSize(skyCube.width);
    gen._textureToCubemap(skyCube.texture);
    yield;
    const maxLod = target.texture.mipmaps.length - 1, size = gen._cubeSize;
    const G = gen._ggxMaterial.uniforms, I = gen._integrationMaterial.uniforms, src = gen._sourceTarget.texture;
    for (let lod = 0; lod <= maxLod; lod++) {
      const rough = THREE.PMREMGenerator.lodToRoughness(lod, maxLod), integ = lod > maxLod - 3;
      const per = lod === 0 ? 3 : lod === 1 ? 1 : 2; // כמה פאות בפריים
      for (let f = 0; f < 6; f++) {
        if (integ) { I.envMap.value = src; I.sourceLod.value = Math.log2(size / 16); I.roughness.value = rough; } else {
          G.envMap.value = src; G.roughness.value = rough;
          G.lodBias.value = rough > 0 ? Math.log2(size) + 0.5 * Math.log2(6 / (256 * Math.pow(rough, 4))) + 0.5 : 0;
        }
        gen._boxMesh.material = integ ? gen._integrationMaterial : gen._ggxMaterial;
        face(gen._boxMesh, gen._cubeCamera, target, f, lod);
        if ((f + 1) % per === 0) yield;
      }
    }
  }
  return {
    // הכול בפריים אחד (קפיצה / טעינה). cubeCam — המצלמה של קוביית השמיים
    full(cubeCam) {
      job = null; cam = cubeCam;
      cubeCam.update(renderer, envScene);
      if (!gen._ggxMaterial && gen._applyPMREM) {
        // הפעם הראשונה: three יוצר את החומרים בתוך fromCubemap. מפעילים אותו בלי לצייר, מחליפים את מספר הדגימות, ורק אז באמת:
        // מתקמפלת גרסה אחת (64) ולא שתיים. הגרסה של 256 — לולאה ארוכה ש-D3D מקמפל לאט, וסתם
        const rc = gen._renderCube, tc = gen._textureToCubemap;
        gen._renderCube = () => {}; gen._textureToCubemap = () => { gen._getSourceTarget(); };
        try { target = gen.fromCubemap(skyCube.texture, target); } finally { gen._renderCube = rc; gen._textureToCubemap = tc; }
        patch();
        target = gen.fromCubemap(skyCube.texture, target);
      } else target = gen.fromCubemap(skyCube.texture, target);
      return target;
    },
    // פורס את העדכון על פני הפריימים הבאים; גרסה אחרת של three בלי החלקים הפנימיים — מיד
    start(cubeCam) {
      cam = cubeCam;
      if (!target || !gen._ggxMaterial || !gen._integrationMaterial || !gen._renderCube || !gen._textureToCubemap || !gen._boxMesh) return this.full(cubeCam);
      job = steps();
      return target;
    },
    step() { if (job && job.next().done) job = null; },
    get busy() { return !!job; },
    get target() { return target; },
    lost() { job = null; target = null; },
    dispose() { job = null; try { if (target) target.dispose(); } catch { /* */ } target = null; gen.dispose(); },
  };
}

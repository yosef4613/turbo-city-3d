// ציור ואווירה — צללים מדורגים (CSM של three.js), רכים (PCF עם רדיוס), לפי האיכות (PLAN 12.2):
// high — 3 שכבות 2048 עד 1400 מ', medium — 2 שכבות 1024 עד 700 מ', low — שכבה אחת 1024 עד 150 מ'.
// החומרים: CSM צריך הגדרה לכל חומר מואר. אנחנו סורקים את הסצנה (כל כמה פריימים ובכל add) ומגדירים —
// בשרשור: onBeforeCompile קודם של מערכת אחרת נשמר ונקרא. רשת שלא רוצה צל: userData.shadow = false.
// רשת ביטחון: חומר מואר שעוד לא נסרק מקבל ברירת מחדל של USE_CSM (רק השכבה האחרונה) — כדי שלא יקבל
// את אור השמש פעמיים או שלוש (שכבה = אור כיווני).
import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';

export const SHADOW_Q = {
  high: { cascades: 3, size: 2048, far: 1400, splits: [0.045, 0.22, 1], radius: 2.5 },
  medium: { cascades: 2, size: 1024, far: 700, splits: [0.12, 1], radius: 2 },
  low: { cascades: 1, size: 1024, far: 150, splits: [1], radius: 1.5 },
};
const LIT = (m) => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

export function createShadows({ scene, camera, renderer }) {
  const C = THREE.ShaderChunk;
  const savedChunks = { begin: C.lights_fragment_begin, pars: C.lights_pars_begin };
  let csm = null;
  let q = null;
  const setup = new Map(); // material → { obc, key, definesHad }
  const dir = new THREE.Vector3(0, -1, 0);

  function patchDefault(cascades) {
    // ברירת מחדל לחומרים שעוד לא נסרקו: USE_CSM עם השכבה האחרונה בלבד (המדים ריקים → linearDepth אינסופי)
    C.lights_pars_begin = `#ifndef USE_CSM\n#define USE_CSM 1\n#define CSM_CASCADES ${cascades}\n#endif\n` + csmParsChunk;
  }
  let csmParsChunk = '';

  function build(level) {
    q = SHADOW_Q[level] || SHADOW_Q.high;
    if (csm) disposeCsm();
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    csm = new CSM({
      camera, parent: scene, cascades: q.cascades, maxFar: q.far, mode: 'custom', shadowMapSize: q.size,
      lightDirection: dir, lightIntensity: 3, lightNear: 1, lightFar: 6000, lightMargin: 400, shadowBias: -0.0002,
      customSplitsCallback: (n, near, far, target) => { for (const s of q.splits) target.push(s); },
    });
    csm.fade = q.cascades > 1;
    csmParsChunk = C.lights_pars_begin;
    patchDefault(q.cascades);
    for (const l of csm.lights) {
      l.shadow.radius = q.radius;
      l.shadow.normalBias = 0.04;
      l.shadow.blurSamples = 8;
      l.name = 'tc-sun-csm';
    }
    // כל החומרים שהוגדרו — מחדש עם מספר השכבות החדש
    const old = [...setup.entries()];
    setup.clear();
    for (const [m, e] of old) setupMaterial(m, e);
    csm.updateFrustums();
    syncUniforms();
  }

  // המדים של CSM משותפים לכל החומרים ובאורך קבוע (3): three שומר לכל חומר תוכנית לכל מספר שכבות, ובחזרה
  // לרמה קודמת משתמש בתוכנית הישנה עם המדים האחרונים — מערך קצר מדי היה מפיל את הציור.
  const shared = {
    CSM_cascades: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
    cameraNear: { value: 0.4 },
    shadowFar: { value: 1000 },
  };
  function syncUniforms() {
    if (!csm) return;
    const arr = shared.CSM_cascades.value;
    for (let i = 0; i < 3; i++) {
      const a = csm.breaks[i] != null ? csm.breaks[i] : 1;
      const b = i > 0 ? (csm.breaks[i - 1] != null ? csm.breaks[i - 1] : 1) : 0;
      arr[i].set(b, a);
    }
    shared.cameraNear.value = camera.near;
    shared.shadowFar.value = Math.min(camera.far, csm.maxFar);
  }

  function setupMaterial(mat, original) {
    if (setup.has(mat)) return;
    const prev = original ? original.obc : mat.onBeforeCompile;
    const entry = original || { obc: prev, had: mat.defines ? { ...mat.defines } : null };
    mat.defines = mat.defines || {};
    mat.defines.USE_CSM = 1;
    mat.defines.CSM_CASCADES = csm.cascades;
    if (csm.fade) mat.defines.CSM_FADE = ''; else delete mat.defines.CSM_FADE;
    mat.onBeforeCompile = function (shader, r) {
      if (typeof prev === 'function' && prev !== THREE.Material.prototype.onBeforeCompile) prev.call(this, shader, r);
      shader.uniforms.CSM_cascades = shared.CSM_cascades;
      shader.uniforms.cameraNear = shared.cameraNear;
      shader.uniforms.shadowFar = shared.shadowFar;
    };
    // ב-csm.shaders רק null: כך CSM לא נוגע במדים (רק מחליף CSM_FADE לפי הצורך)
    csm.shaders.set(mat, null);
    setup.set(mat, entry);
    mat.needsUpdate = true;
  }

  function scan(root) {
    if (!csm) return 0;
    let n = 0;
    root.traverse((o) => {
      if (!o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let lit = false;
      for (const m of mats) if (LIT(m)) { lit = true; if (!setup.has(m)) { setupMaterial(m); n++; } }
      if (lit && o.userData.shadow !== false && !o.userData.tcShadowSet) {
        o.userData.tcShadowSet = true;
        o.receiveShadow = true;
        const transp = mats.every((m) => m.transparent && m.opacity < 0.6);
        if (!transp) o.castShadow = true;
      }
    });
    return n;
  }

  function update(lightDir, color, intensity) {
    if (!csm) return;
    dir.set(lightDir.x, lightDir.y, lightDir.z).normalize();
    csm.lightDirection.copy(dir);
    for (const l of csm.lights) {
      l.color.copy(color);
      l.intensity = intensity;
      l.castShadow = intensity > 0.002;
    }
    csm.update();
  }

  function updateFrustums() { if (csm) { csm.updateFrustums(); syncUniforms(); } }

  function disposeCsm() {
    if (!csm) return;
    for (const l of csm.lights) { l.dispose && l.dispose(); if (l.shadow && l.shadow.map) l.shadow.map.dispose(); }
    csm.remove();
    csm = null;
  }

  function dispose() {
    disposeCsm();
    C.lights_fragment_begin = savedChunks.begin;
    C.lights_pars_begin = savedChunks.pars;
    for (const [m, e] of setup) {
      m.onBeforeCompile = e.obc;
      if (e.had) m.defines = e.had; else { delete m.defines.USE_CSM; delete m.defines.CSM_CASCADES; delete m.defines.CSM_FADE; }
      m.needsUpdate = true;
    }
    setup.clear();
  }

  return {
    build, scan, update, updateFrustums, dispose,
    get csm() { return csm; },
    get level() { return q; },
    count: () => setup.size,
  };
}

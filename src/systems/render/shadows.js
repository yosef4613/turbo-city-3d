// ציור ואווירה — צללים מדורגים (CSM של three.js), רכים (PCF עם רדיוס), לפי האיכות (PLAN 12.2):
// high — 3 שכבות 2048 עד 1400 מ', medium — 2 שכבות 1024 עד 700 מ', low — שכבה אחת 1024 עד 110 מ'.
// החומרים: CSM צריך הגדרה לכל חומר מואר. אנחנו סורקים את הסצנה (כל כמה פריימים ובכל add) ומגדירים —
// בשרשור: onBeforeCompile קודם של מערכת אחרת נשמר ונקרא. רשת שלא רוצה צל: userData.shadow = false.
// סבב 3 — מי מטיל צל באיזו שכבה (layers): לכל שכבה (cascade) ביט משלה (CASCADE_LAYER + i) במצלמת הצל, וכל מטיל
// צל מקבל את הביטים של השכבות שבהן הוא רלוונטי. רמזים ב-userData של הרשת (מטרים מהמצלמה):
// shadowMaxDist — לא מטיל צל בשכבות שמתחילות רחוק מזה (עצים קרובים, תפאורה קטנה) · shadowMinDist — לא בשכבות שנגמרות לפני זה.
// בלי רמז — בכל השכבות (כמו קודם). חוסך את רוב המשולשים של מעברי הצל (עצים אלפים × 3 שכבות).
// רשת ביטחון: חומר מואר שעוד לא נסרק מקבל ברירת מחדל של USE_CSM (רק השכבה האחרונה) — כדי שלא יקבל
// את אור השמש פעמיים או שלוש (שכבה = אור כיווני).
import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';

export const SHADOW_Q = {
  high: { cascades: 3, size: 2048, far: 1400, splits: [0.045, 0.22, 1], radius: 2.5 },
  medium: { cascades: 2, size: 1024, far: 700, splits: [0.12, 1], radius: 2 },
  low: { cascades: 1, size: 1024, far: 110, splits: [1], radius: 1.5 }, // סבב 4: 150→110 מ' — פחות מטילי צל, מפה חדה יותר
};
const CASCADE_LAYER = 10;
const LIT = (m) => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

export function createShadows({ scene, camera, renderer }) {
  const C = THREE.ShaderChunk;
  const savedChunks = { begin: C.lights_fragment_begin, pars: C.lights_pars_begin };
  let csm = null;
  let q = null;
  const setup = new Map(); // material → { obc, key, definesHad }
  const dir = new THREE.Vector3(0, -1, 0);
  let gen = 0; // מתחלף בכל build — הסריקה מחשבת מחדש את ביטי השכבות
  let ranges = []; // [near, far] במטרים לכל שכבה

  function patchDefault(cascades) {
    // ברירת מחדל לחומרים שעוד לא נסרקו: USE_CSM עם השכבה האחרונה בלבד (המדים ריקים → linearDepth אינסופי)
    C.lights_pars_begin = `#ifndef USE_CSM\n#define USE_CSM 1\n#define CSM_CASCADES ${cascades}\n#endif\n` + csmParsChunk;
  }
  let csmParsChunk = '';

  // restored — אחרי שחזור הקשר WebGL: מפות הצל הישנות כבר לא קיימות (לא משחררים, רק מסירים)
  function build(level, restored = false) {
    q = SHADOW_Q[level] || SHADOW_Q.high;
    if (csm) disposeCsm(restored);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    csm = new CSM({
      camera, parent: scene, cascades: q.cascades, maxFar: q.far, mode: 'custom', shadowMapSize: q.size,
      lightDirection: dir, lightIntensity: 3, lightNear: 1, lightFar: 6000, lightMargin: 400, shadowBias: -0.0002,
      customSplitsCallback: (n, near, far, target) => { for (const s of q.splits) target.push(s); },
    });
    csm.fade = q.cascades > 1;
    // עומק הפוך: CSM בונה את ה-frustum הראשי מ-NDC של WebGL (‏z ‏-1..1); בעומק הפוך הקרוב = 1 והרחוק = 0
    if (renderer.capabilities && renderer.capabilities.reversedDepthBuffer && csm.mainFrustum) { csm.mainFrustum.zNear = 1; csm.mainFrustum.zFar = 0; }
    // סבב 3 (דוח ה-GPU): ב-CSM_FADE ‏margin = 0.25·edge² — בשכבה הראשונה edge=0 → ‏dist/0 (‏Inf, ו-0/0 = NaN על הקצה).
    // NaN בפיקסל אחד נמרח ב-bloom על כל המסך ("מסך שחור"). מגנים על החלוקה.
    C.lights_fragment_begin = C.lights_fragment_begin.replace('clamp( dist / margin, 0.0, 1.0 )', 'clamp( dist / max( margin, 1e-6 ), 0.0, 1.0 )');
    csmParsChunk = C.lights_pars_begin;
    patchDefault(q.cascades);
    gen++;
    ranges = q.splits.map((sp, i) => [(i ? q.splits[i - 1] : 0) * q.far * 0.8, sp * q.far * 1.2]);
    csm.lights.forEach((l, i) => l.shadow.camera.layers.set(CASCADE_LAYER + i));
    for (const l of csm.lights) {
      l.shadow.radius = q.radius;
      l.shadow.normalBias = 0.04;
      l.shadow.blurSamples = 8;
      l.name = 'tc-sun-csm';
      // עומק הפוך (סבב 3): three מסמן את מצלמת הצל רק בזמן הציור, אבל CSM מחשב את מטריצת ההטלה שלה לפני כן
      // (ב-updateFrustums) — בלי זה מפת הצל הפוכה, ואין צללים בכלל
      l.shadow.camera._reversedDepth = !!(renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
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
      if (o.castShadow && o.userData.tcShadowGen !== gen) {
        o.userData.tcShadowGen = gen;
        const mx = o.userData.shadowMaxDist, mn = o.userData.shadowMinDist;
        for (let i = 0; i < 3; i++) {
          const r = ranges[i];
          const ok = r && (mx == null || r[0] < mx) && (mn == null || r[1] > mn);
          if (ok) o.layers.enable(CASCADE_LAYER + i); else o.layers.disable(CASCADE_LAYER + i);
        }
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

  function disposeCsm(restored = false) {
    if (!csm) return;
    if (!restored) for (const l of csm.lights) { l.dispose && l.dispose(); if (l.shadow && l.shadow.map) l.shadow.map.dispose(); }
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
    // וריאנטים של חומר (variants.js): המצב של חומר לפני CSM, והגדרה של עותק חדש
    entryOf: (m) => setup.get(m) || null,
    adopt(m) { if (csm && LIT(m)) setupMaterial(m); },
  };
}

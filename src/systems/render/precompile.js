// ציור ואווירה — קומפילציה מראש (r6-flow): כל תוכנית שהמשחק צריך — מאחורי מסך הטעינה, ולא באמצע נסיעה.
// three מקמפל תוכנית בפעם הראשונה שחומר מצויר במצב שעוד לא היה (סוג רשת, אורות, ערפל, מאגר יעד). renderer.compile
// מכסה רק את חומרי הסצנה — לא את חומרי העומק של מפת הצל (WebGLShadowMap יוצר אותם בציור הצל לפי החומר: צד, map,
// alphaTest, ולפי סוג הרשת — מופעים, צבע מופע, שלד) ולא את מעברי ה-postfx. כאן — שלושה שלבים, כולם מול אותו מצב
// אורות כמו בציור עצמו (האורות כפי שהם: בלי להדליק אורות מוסתרים — אחרת התוכניות מקומפלות למספר אורות אחר):
//  1) ה-postfx — פריים אחד דרך ה-composer כשהסצנה מוסתרת (רק מעברי המסך המלא, כמעט בלי עלות)
//  2) הסצנה — renderer.compile עובר גם על אובייקטים מוסתרים (רמות פירוט, גשם, משטרה) — מול מאגר ה-HDR של ה-postfx
//  3) העומק — לכל צירוף שונה של (חומר עומק, צד, alphaTest + map, סוג רשת, מאפייני גאומטריה) של מטילי הצל — "בובה":
//     Object.create של הרשת האמיתית (כל המאפיינים שלה דרך שרשרת ה-prototype) עם חומר עומק מוגדר כמו ש-WebGLShadowMap
//     מגדיר, בלי ערפל (מעבר הצל מצויר בלי סצנה). כולל מטילים רחוקים / מוסתרים (מכולות בנמל, רכבים, צי שדה התעופה).
//     שימו לב: מעבר הצל מצויר עם מצב האורות של ה-setupLights הקודם — לכן העומק אחרון (מצב האורות האמיתי של הסצנה).
// KHR_parallel_shader_compile (אם יש) — compileAsync: הקומפילציה ברקע, מוגבלת בזמן.
import * as THREE from 'three';
import { breathe } from '../../core/prebuild.js';

const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

function depthSig(o, m, g) {
  const A = g.attributes || {}, M = g.morphAttributes || {};
  const side = m.shadowSide !== null && m.shadowSide !== undefined ? m.shadowSide : SHADOW_SIDE[m.side];
  const at = m.alphaToCoverage === true || m.alphaTest > 0;
  return [
    o.customDepthMaterial ? o.customDepthMaterial.uuid : 'D', side,
    at && m.map ? 'm' + m.map.channel : '', m.alphaMap ? 'a' + m.alphaMap.channel : '', at ? 1 : 0,
    m.displacementMap && m.displacementScale !== 0 ? 'd' : '',
    o.isInstancedMesh ? 'I' + (o.instanceColor ? 'C' : '') + (o.morphTexture ? 'm' : '') : '',
    o.isSkinnedMesh ? 'S' : '', o.isBatchedMesh ? 'B' + (o._colorsTexture ? 'C' : '') : '',
    A.normal ? 'n' : '', A.uv1 ? 1 : '', A.uv2 ? 2 : '', A.uv3 ? 3 : '',
    M.position ? 'mp' + M.position.length : '', M.normal ? 'mn' : '', M.color ? 'mc' : '',
  ].join(',');
}

// בובות העומק: אחת לכל צירוף. ‏skip(o) — מטיל שלא מצויר אף פעם במעבר הצל (בלי ביטי שכבות)
function depthProxies(scene, skip) {
  const root = new THREE.Object3D();
  root.userData.tcProxy = true; // variants: לא לסרוק (ה-userData וה-layers של הבובה — של הרשת האמיתית)
  const sigs = new Set();
  scene.traverse((o) => {
    if (!o.castShadow || !o.isMesh || !o.geometry || skip(o)) return;
    for (const m of [].concat(o.material || [])) {
      if (!m || m.visible === false) continue;
      const sig = depthSig(o, m, o.geometry);
      if (sigs.has(sig)) continue;
      sigs.add(sig);
      let dm = o.customDepthMaterial;
      if (!dm) { dm = new THREE.MeshDepthMaterial(); dm.name = 'tc-depth-prewarm'; }
      dm.side = m.shadowSide !== null && m.shadowSide !== undefined ? m.shadowSide : SHADOW_SIDE[m.side];
      dm.alphaMap = m.alphaMap;
      dm.alphaTest = m.alphaToCoverage === true ? 0.5 : m.alphaTest;
      // בלי alphaTest — בלי map (variants.js מוריד אותה גם בציור הצל עצמו: היא לא משפיעה על העומק)
      dm.map = dm.alphaTest > 0 ? m.map : null;
      dm.displacementMap = m.displacementMap;
      dm.displacementScale = m.displacementScale;
      dm.displacementBias = m.displacementBias;
      const p = Object.create(o);
      p.material = dm;
      p.children = [];
      p.parent = null;
      p.userData = {};
      root.children.push(p);
    }
  });
  return root;
}

const race = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

// משלב אחד לשני: כמה תוכניות נוספו
export async function precompile({ renderer, scene, camera, post, variants, shadows, warn = () => {}, timeoutMs = 12000 }) {
  const t0 = performance.now();
  const progs = () => (renderer.info.programs ? renderer.info.programs.length : 0);
  const n0 = progs();
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const res = { ms: 0, programs: 0, scene: 0, depth: 0, post: 0, depthVariants: 0, parallel };
  variants.scan(scene);
  variants.sync();
  shadows.scan(scene);
  // 1) ה-postfx: פריים דרך ה-composer כשהסצנה מוסתרת — מעברי המסך המלא בלבד (לקנבס, כמו בציור האמיתי). ראשון:
  //    הציור הזה "רואה" 0 אורות, ומעבר הצל של הפריים הבא מצויר עם מצב האורות של ה-setupLights הקודם (three קורא לו
  //    אחרי מעבר הצל) — הקומפילציות שאחריו (הסצנה, העומק) מחזירות את מצב האורות האמיתי.
  if (post && typeof post.render === 'function') {
    const np = progs();
    const vis = scene.visible;
    scene.visible = false;
    try { post.render(0); } catch (err) { warn('קומפילציה מראש (postfx) נכשלה', err && err.message); } finally { scene.visible = vis; }
    res.post = progs() - np;
  }
  const compile = (root, target) => (parallel ? race(renderer.compileAsync(root, camera, target), timeoutMs) : renderer.compile(root, camera, target));
  // הציור האמיתי הולך למאגר ה-HDR של ה-postfx (מרחב צבע ליניארי) — מקמפלים מול אותו מאגר (גם מעבר הצל מצויר
  // למאגר — מפת הצל — ליניארי, בלי טון)
  const prevRT = renderer.getRenderTarget();
  const buf = post && post.composer && post.composer.inputBuffer;
  try {
    if (buf) renderer.setRenderTarget(buf);
    // 2) הסצנה
    try { await compile(scene, null); } catch (err) { warn('קומפילציה מראש (סצנה) נכשלה', err && err.message); }
    const n1 = progs();
    res.scene = n1 - n0 - res.post;
    // 3) העומק (מעבר הצל: בלי ערפל, אותם אורות)
    try {
      // tcShadowMask === 0 (shadows.js) — בלי אף שכבה (ב-low: חלקי רכב שאינם הגוף, traffic-far) — לא מצויר בצל
      const root = depthProxies(scene, (o) => o.userData.tcShadowMask === 0);
      res.depthVariants = root.children.length;
      if (root.children.length) {
        const fog = scene.fog;
        scene.fog = null;
        // r3-perf3: מפת הצל היא מאגר יעד — three מקמפל את חומרי העומק בלי מיפוי טונים ובמרחב ליניארי. בלי מאגר
        // (low, בלי postfx) הבובות קומפלו מול הקנבס (עם ACES) — 9 תוכניות שהצל האמיתי אף פעם לא השתמש בהן, והצל
        // קימפל את שלו בפריים הראשון. מאגר זמני קטן — אותו מפתח תוכנית כמו בציור הצל.
        let tmpRT = null;
        if (!buf) { tmpRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true }); renderer.setRenderTarget(tmpRT); }
        let p;
        try { p = compile(root, scene); } finally { scene.fog = fog; }
        try { await p; } finally { if (tmpRT) { renderer.setRenderTarget(buf || prevRT); tmpRT.dispose(); } }
      }
    } catch (err) { warn('קומפילציה מראש (צל) נכשלה', err && err.message); }
    const n2 = progs();
    res.depth = n2 - n1;
  } finally {
    renderer.setRenderTarget(prevRT);
  }
  // three קורא את רשימת ה-uniforms וה-attributes של כל תוכנית בציור הראשון שלה (שאילתות סינכרוניות לכרטיס) — בפריים הראשון
  // זה הצטבר לחסימה אחת ארוכה. כאן — מראש, עם נשימה בין תוכנית לתוכנית (מסך הטעינה ממשיך לזוז)
  let tb = performance.now();
  for (const p of (renderer.info.programs || []).slice()) {
    try { if (p.program && p.getUniforms) { p.getUniforms(); p.getAttributes(); } } catch { /* הציור הראשון ידווח */ }
    if (performance.now() - tb > 25) { await breathe(); tb = performance.now(); }
  }
  res.programs = progs();
  res.ms = Math.round(performance.now() - t0);
  return res;
}

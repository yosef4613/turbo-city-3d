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
import { breathe } from '../../shared/slice.js';
import { drawSig, meshProxy } from '../../shared/mesh_proxy.js';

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
function depthProxies(scene, skip, sigs = new Set()) {
  const root = new THREE.Object3D();
  root.userData.tcProxy = true; // variants: לא לסרוק (ה-userData וה-layers של הבובה — של הרשת האמיתית)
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
      const p = meshProxy(o);
      p.material = dm;
      p.children = [];
      p.parent = null;
      p.userData = {};
      root.children.push(p);
    }
  });
  for (const o of typeCasters()) { // אין מהם בסצנה בזמן הטעינה, והם מופיעים באמצע נסיעה
    const sig = depthSig(o, o.material, o.geometry); if (sigs.has(sig)) continue; sigs.add(sig);
    const p = meshProxy(o); p.material = o.userData.depth; p.children = []; p.parent = null; p.userData = {}; root.children.push(p);
  }
  return root;
}

// הצל של מופעים ושל אצווה עם צבע לכל פריט (רכבים שנולדים בנסיעה, ערימות המכולות). בלי זה: שיידר עומק חדש בתחילת כל נסיעה ב-high
let casters = null;
function typeCasters() {
  if (casters) return casters;
  const g = new THREE.BoxGeometry(0.1, 0.1, 0.1), m = new THREE.MeshStandardMaterial(), c = new THREE.Color(1, 1, 1), M = new THREE.Matrix4();
  const m2 = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });   // B2, BC2 — אצווה דו־צדדית (traffic-far ליד הטיילת): תוכנית עומק אחרת
  const I = new THREE.InstancedMesh(g, m, 1), IC = new THREE.InstancedMesh(g, m, 1), B = new THREE.BatchedMesh(1, 24, 36, m), BC = new THREE.BatchedMesh(1, 24, 36, m), B2 = new THREE.BatchedMesh(1, 24, 36, m2), BC2 = new THREE.BatchedMesh(1, 24, 36, m2);
  for (const o of [I, IC]) o.setMatrixAt(0, M); IC.setColorAt(0, c);
  for (const o of [B, BC, B2, BC2]) o.setMatrixAt(o.addInstance(o.addGeometry(g)), M); BC.setColorAt(0, c); BC2.setColorAt(0, c);
  casters = [I, IC, B, BC, B2, BC2];
  for (const o of casters) { const d = new THREE.MeshDepthMaterial(); d.name = 'tc-depth-prewarm'; d.side = SHADOW_SIDE[o.material.side]; o.userData.depth = d; }
  return casters;
}

// r5-load: מריץ קוד שמצייר (אפיית שמיים, מפת הסביבה) בלי לצייר — כל renderer.render הופך ל-compile מול אותו יעד. אותן תוכניות נשלחות
// לקומפילציה, ואף אחת לא "נדרשת" לפני שהיא מוכנה. (תהליך הכרטיס עובד לפי הסדר: ציור אחד בתוכנית לא מוכנה עוצר את כל מה שאחריו)
// ‏?drawlate=0 — כמו קודם (ציור מיד), להשוואה באותה בנייה
export const DRAW_LATE = typeof location === 'undefined' || !/[?&]drawlate=0\b/.test(location.search);
export function submitOnly(renderer, fn) {
  const real = renderer.render;
  renderer.render = (s, c) => renderer.compile(s, c);
  try { return fn(); } finally { renderer.render = real; }
}

// ממתינים עד שכל התוכניות מוכנות (KHR_parallel_shader_compile — שאלה שלא חוסמת), עד timeoutMs. כל התוכניות, ולא רק ה"נוכחית"
// של כל חומר (כמו compileAsync): חומר שקוף דו-צדדי מגיש שתיים. מחזיר כמה עוד לא מוכנות
const used = new WeakSet();
export async function waitPrograms(renderer, timeoutMs, onProgress = null) {
  const t0 = performance.now();
  const left = new Set(renderer.info.programs || []);
  const n = left.size;
  for (;;) {
    // ...ומיד גם ה"שימוש הראשון" (getUniforms): יומני השיידר, מצב הקישור ורשימת האחידים — עשרות שאלות שחוסמות את החוט הראשי.
    // בלי זה הן נשאלות בציור הראשון של כל תוכנית, באמצע נסיעה (מדידה של מכונה 44: ‏21 חסימות ב-21 שנ' ב-SwiftShader)
    const ts = performance.now();
    for (const p of left) {
      if (p.isReady && !p.isReady()) continue;
      left.delete(p);
      if (p.program && !used.has(p)) { used.add(p); try { p.getUniforms(); p.getAttributes(); } catch { /* הציור ידווח */ } }
      if (performance.now() - ts > 12) break; // פס הטעינה ממשיך לזוז
    }
    if (onProgress && n) onProgress(1 - left.size / n);
    if (!left.size || performance.now() - t0 > timeoutMs) return left.size;
    await new Promise((r) => setTimeout(r, 15));
  }
}

// (r7-fast) רשת שכרגע אין בה מה לצייר (אפס מופעים, אפס פריטים באצווה, טווח ריק) לא מגיעה לכרטיס, והציור הראשון שלה היה נשאר למשחק:
// רכבים רחוקים (אצווה), הילות הפנסים, הדלת ברחוב. מציירים משולש אחד, ו-undo מחזיר את הגאומטריה המשותפת
function oneTriangle(p, undo) {
  const g = p.geometry;
  if (p.isInstancedMesh && !p.count && p.instanceMatrix && p.instanceMatrix.count) p.count = 1;
  if (p.isBatchedMesh) { p._multiDrawStarts = new Int32Array(1); p._multiDrawCounts = new Int32Array([3]); p._multiDrawCount = 1; }
  if (g.isInstancedBufferGeometry && !g.instanceCount) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); }
  const d = g.drawRange;
  if (!d.count) { d.count = 3; undo.push(() => { d.count = 0; }); }
}

// ציור ראשון לכל תוכנית (r4-stall-gc) — מאחורי מסך הטעינה. גם אחרי שהתוכנית מוכנה, הציור הראשון שלה עולה: three שואל את
// הדרייבר על כל האחידים (עשרות שאלות חוסמות לתוכנית), ו-ANGLE/D3D11 (Windows) משלים גרסה של השיידר לפי מבנה הקודקודים ורק
// בציור עצמו. לכל תוכנית שעוד לא צוירה: "בובה" של הרשת הקטנה ביותר שמשתמשת בה, בציור אחד של הסצנה לפיקסל אחד.
const WARM_VERTS = 60000;
const noop = () => {};
const warmed = new WeakSet(); // תוכניות שכבר צוירו פעם אחת
// limit — רק כמה תוכניות בקריאה (אחרי מסך הפתיחה: כמה בכל פריים). מחזיר כמה צוירו; 0 — לא נשאר
export function warmDraw({ renderer, scene, camera, post, limit = Infinity }) {
  const best = new Map(); // תוכנית → { o, m, n }
  scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.geometry) return;
    const pos = o.geometry.attributes && o.geometry.attributes.position;
    if (!pos || !pos.count || pos.count > WARM_VERTS) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || m.visible === false || !renderer.properties.has(m)) continue;
      const prog = renderer.properties.get(m).currentProgram;
      if (!prog || warmed.has(prog) || (prog.isReady && !prog.isReady())) continue;
      const e = best.get(prog);
      if (!e || pos.count < e.n) best.set(prog, { o, m, n: pos.count });
    }
  });
  if (!best.size) return 0;
  if (best.size > limit) for (const k of [...best.keys()].slice(limit)) best.delete(k);
  for (const k of best.keys()) warmed.add(k);
  const root = new THREE.Object3D(), undo = [];
  root.name = 'tc-warm';
  root.userData.tcProxy = true;
  root.matrixAutoUpdate = false;
  for (const { o, m } of best.values()) {
    const p = meshProxy(o);
    p.material = m; p.children = []; p.parent = root; p.visible = true; p.frustumCulled = false; p.castShadow = false;
    p.layers = new THREE.Layers(); p.layers.mask = camera.layers.mask;
    p.updateMatrixWorld = noop; p.onBeforeRender = noop; p.onAfterRender = noop;
    oneTriangle(p, undo);
    root.children.push(p);
  }
  const buf = post && post.composer && post.composer.inputBuffer;
  const prevRT = renderer.getRenderTarget(), auto = renderer.autoClear;
  const vp = new THREE.Vector4();
  // גם הניקוי מוגבל לפיקסל (scissor): אחרי מסך הטעינה התמונה כבר על המסך
  const sc = new THREE.Vector4(), scOn = buf ? buf.scissorTest : renderer.getScissorTest();
  if (buf) { vp.copy(buf.viewport); buf.viewport.set(0, 0, 1, 1); sc.copy(buf.scissor); buf.scissor.set(0, 0, 1, 1); buf.scissorTest = true; }
  else { renderer.getViewport(vp); renderer.setViewport(0, 0, 1, 1); renderer.getScissor(sc); renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); }
  scene.children.push(root);
  root.parent = scene;
  try {
    renderer.setRenderTarget(buf || null);
    renderer.autoClear = true;
    renderer.render(scene, camera);
  } finally {
    for (const f of undo) f();
    const i = scene.children.indexOf(root);
    if (i >= 0) scene.children.splice(i, 1);
    root.parent = null; root.children.length = 0;
    renderer.autoClear = auto;
    renderer.setRenderTarget(prevRT);
    if (buf) { buf.viewport.copy(vp); buf.scissor.copy(sc); buf.scissorTest = scOn; } else { renderer.setViewport(vp); renderer.setScissor(sc); renderer.setScissorTest(scOn); }
  }
  return best.size;
}

// (r7-fast) אותו דבר לתוכניות של מפת הצל, למאגר כמו שלה: עומק בלבד, בלי צבע. התוכנית קושרה כאילו יש יעד צבע, ולכן ב-ANGLE/D3D11 הציור
// הראשון למפה משלים גם שיידר פיקסלים בלי פלט — קודם זה קרה באמצע המשחק (הצל של הדמות ביציאה מהרכב). root — בובות העומק שהוגשו
export function warmDepth({ renderer, scene, camera, root, target }) {
  const all = root.children, undo = [];
  if (!all.length || !target) return 0;
  const sc = new THREE.Scene(), cam = camera.clone(false), rt = renderer.getRenderTarget(), auto = renderer.autoClear, au = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate;
  sc.matrixWorldAutoUpdate = false; sc.userData.tcProxy = true;
  scene.traverseVisible((o) => { if (o.isLight && o.layers.test(camera.layers)) sc.children.push(o); });
  for (const p of all) {
    p.visible = true; p.frustumCulled = false; p.castShadow = false; p.layers = cam.layers;
    p.updateMatrixWorld = noop; p.onBeforeRender = noop; p.onAfterRender = noop;
    oneTriangle(p, undo);
    sc.children.push(p);
  }
  target.viewport.set(0, 0, 1, 1); target.scissor.set(0, 0, 1, 1); target.scissorTest = true;
  try {
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target); renderer.autoClear = true; renderer.render(sc, cam);
  } finally { for (const f of undo) f(); renderer.shadowMap.autoUpdate = au; renderer.shadowMap.needsUpdate = nu; renderer.autoClear = auto; renderer.setRenderTarget(rt); sc.children.length = 0; }
  return all.length;
}

// כל מה שמצויר מתחת ל-obj, בלי האורות שלו (compile מוסיף את האורות של הסצנה, ושל אובייקט שכבר בתוכה — פעם שנייה)
// pick(o) — רק מי שעובר (בלי — הכול)
export function drawables(obj, pick = null, seen = new Set()) {
  const root = new THREE.Object3D();
  root.userData.tcProxy = true;
  obj.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material || (pick && !pick(o))) return;
    if (!Array.isArray(o.material)) { const k = drawSig(o, o.material); if (seen.has(k)) return; seen.add(k); }
    const p = meshProxy(o);
    p.children = []; p.parent = null;
    root.children.push(p);
  });
  return root;
}

// משלב אחד לשני: כמה תוכניות נוספו
// part — הגשה חלקית בזמן שהמערכות עוד נבנות: { sent, depth — מה שכבר הוגש, lights() — מחזיקי מקום לאורות שיגיעו } (render/index.js)
export async function precompile({ renderer, scene, camera, post, variants, shadows, warn = () => {}, timeoutMs = 20000, onProgress = null, warm = false, submitOnly = false, part = null, pick = null, noPost = false, sliceMs = 30 }) {
  const t0 = performance.now();
  const progs = () => (renderer.info.programs ? renderer.info.programs.length : 0);
  const n0 = progs();
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const res = { ms: 0, programs: 0, scene: 0, depth: 0, post: 0, depthVariants: 0, parallel, notReady: 0, warmed: 0, warmMs: 0 };
  variants.scan(scene);
  variants.sync();
  shadows.scan(scene);
  // 1) ה-postfx: פריים דרך ה-composer כשהסצנה מוסתרת — מעברי המסך המלא בלבד (לקנבס, כמו בציור האמיתי). ראשון:
  //    הציור הזה "רואה" 0 אורות, ומעבר הצל של הפריים הבא מצויר עם מצב האורות של ה-setupLights הקודם (three קורא לו
  //    אחרי מעבר הצל) — הקומפילציות שאחריו (הסצנה, העומק) מחזירות את מצב האורות האמיתי.
  if (!part && post && !noPost && typeof post.render === 'function') {
    const np = progs();
    const vis = scene.visible;
    scene.visible = false;
    // הצינור החדש (pipe.js) — רק שליחה לקומפילציה: ציור מיד אחריה מאלץ את תהליך הכרטיס להמתין, וכל השאר מחכה מאחוריו
    try { if (DRAW_LATE && post.submit) post.submit(); else post.render(0); } catch (err) { warn('קומפילציה מראש (postfx) נכשלה', err && err.message); } finally { scene.visible = vis; }
    res.post = progs() - np;
  }
  // הציור האמיתי הולך למאגר ה-HDR של ה-postfx (מרחב צבע ליניארי) — מקמפלים מול אותו מאגר (גם מעבר הצל מצויר
  // למאגר — מפת הצל — ליניארי, בלי טון). המאגר מוחזר מיד אחרי ההגשה (compile סינכרוני, ורק ההמתנה ארוכה): קודם הוא נשאר
  // מחובר לכל זמן ההמתנה, וכשהזמן נגמר ("prewarm — עבר הזמן", ‏pc2) המשחק התחיל לצייר לתוכו — ב-low זה מאגר של 1×1.
  const buf = post && post.composer && post.composer.inputBuffer;
  // (r4-load) בחתיכות: יצירת תוכנית (המקור, הפרמטרים) היא ~10 מ"ש, וכולן ברצף — שנייה בלי תנועה במסך הטעינה. כל חתיכה מוגשת
  // מול הסצנה כיעד (אותם אורות), באותו סדר; המאגר והערפל מוחלפים רק בתוך ההגשה. ‏root.children — בובות (tcProxy)
  const submit = async (root, rt, fogOff = false) => {
    const all = root.children, fog = scene.fog;
    for (let i = 0, n = noPost ? 4 : 24; i < all.length;) {
      const t = performance.now(), prev = renderer.getRenderTarget();
      root.children = all.slice(i, i + n);
      if (rt) renderer.setRenderTarget(rt);
      if (fogOff) scene.fog = null;
      const nc = scene.children.length, extra = part ? part.lights() : null; // אורות שעוד לא נוצרו — מחזיקי מקום, רק בזמן ההגשה
      if (extra) scene.children.push(...extra);
      try { renderer.compile(root, camera, scene); } finally {
        if (extra) scene.children.length = nc;
        renderer.setRenderTarget(prev); scene.fog = fog; root.children = all; }
      i += n;
      const ms = performance.now() - t;
      n = Math.max(noPost ? 1 : 4, Math.min(400, Math.round(n * Math.min(4, sliceMs / Math.max(1, ms))))); // ~30 מ"ש לחתיכה
      await (noPost ? new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 100); }) : breathe(30));
    }
  };
  // 2) הסצנה, ו-3) העומק (מעבר הצל: בלי ערפל, אותם אורות) — מוגשים יחד, וההמתנה אחת: הדרייבר מקמפל הכול במקביל
  try { await submit(drawables(scene, pick, part ? part.sent : undefined), buf); } catch (err) { warn('קומפילציה מראש (סצנה) נכשלה', err && err.message); }
  const n1 = progs();
  res.scene = n1 - n0 - res.post;
  let depthRoot = null;
  try {
    // tcShadowMask === 0 (shadows.js) — בלי אף שכבה (ב-low: חלקי רכב שאינם הגוף, traffic-far) — לא מצויר בצל
    const root = depthProxies(scene, (o) => o.userData.tcShadowMask === 0, part ? part.depth : undefined);
    res.depthVariants = root.children.length; depthRoot = root;
    if (root.children.length) {
      // r3-perf3: מפת הצל היא מאגר יעד — three מקמפל את חומרי העומק בלי מיפוי טונים ובמרחב ליניארי. בלי מאגר
      // (low, בלי postfx) הבובות קומפלו מול הקנבס (עם ACES) — 9 תוכניות שהצל האמיתי אף פעם לא השתמש בהן, והצל
      // קימפל את שלו בפריים הראשון. מאגר זמני קטן — אותו מפתח תוכנית כמו בציור הצל.
      const tmpRT = buf ? null : new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
      try { await submit(root, buf || tmpRT, true); } finally { if (tmpRT) tmpRT.dispose(); }
    }
  } catch (err) { warn('קומפילציה מראש (צל) נכשלה', err && err.message); }
  res.depth = progs() - n1;
  if (submitOnly) { res.programs = progs(); return res; }
  res.notReady = await waitPrograms(renderer, timeoutMs, onProgress);
  if (warm && !res.notReady) {
    const tw = performance.now();
    try { res.warmed = warmDraw({ renderer, scene, camera, post }); } catch (err) { warn('ציור ראשון מראש נכשל', err && err.message); }
    let dt = null;
    // כל המטילים, ולא רק מה שנוסף בסוף: חלק מתוכניות הצל הוגשו כבר בשלבים המוקדמים של הטעינה
    try { dt = shadows.depthTarget && shadows.depthTarget(); if (dt && depthRoot) res.warmed += warmDepth({ renderer, scene, camera, root: depthRoot, target: dt }); } catch (err) { warn('ציור ראשון מראש (צל) נכשל', err && err.message); } finally { if (dt) dt.dispose(); }
    res.warmMs = Math.round(performance.now() - tw);
  }
  res.programs = progs();
  res.ms = Math.round(performance.now() - t0);
  return res;
}

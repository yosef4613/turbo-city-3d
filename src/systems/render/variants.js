// ציור ואווירה — "וריאנטים" של חומר (סבב 3, מהירות שלב 2) ומנרמל החומרים (r6-flow).
// חומר אחד שמשמש גם רשת רגילה וגם InstancedMesh (או מופעים עם צבע ובלי, או רשת עם שלד) — three צריך לו תוכנית
// אחרת לכל סוג, ובכל פעם שסוג הרשת מתחלף בין קריאות ציור הוא מחשב מחדש את כל הפרמטרים ומפתח המטמון של
// התוכנית (getParameters + getProgramCacheKey — ~10% מזמן ה-CPU של הציור, לכל קריאה כזו בכל פריים).
// כאן: הסוג הראשון שנראה שומר את החומר המקורי, וכל סוג אחר מקבל עותק קבוע משלו. התוכניות — אותן תוכניות
// בדיוק (אותו מפתח), רק בלי ההחלפה בכל ציור. העותק חולק עם המקור את הצבעים, הטקסטורות, ה-userData וה-onBeforeCompile,
// וכל ערך פשוט (חספוס, שקיפות, עוצמות…) מסונכרן מהמקור בכל פריים — מי שמשנה את המקור משנה גם את העותקים.
//
// המנרמל (r6-flow, פחות תוכניות שיידר — בלי שום שינוי בתמונה): שני חומרים שנבדלים רק ב"יש/אין מפה" מקבלים בדרך
// כלל שתי תוכניות. לפני הקומפילציה הראשונה של חומר (בסריקה, ב-compile, או בציור הראשון שלו):
//  · חומר "כללי" (Standard/Physical/Basic/Lambert/Phong בלי onBeforeCompile ובלי customProgramCacheKey משלו) בלי map —
//    מקבל מפה לבנה 1×1 משותפת (×1 — אותו צבע בדיוק), ובלי emissiveMap — emissiveMap לבנה (פליטה × 1). כך כל
//    החומרים הכלליים עם אותם שאר הפרמטרים חולקים תוכנית אחת (וגם חומר העומק של הצל — "עם map" אחד במקום שניים).
//  · InstancedMesh בלי instanceColor (חומר מובנה, לא ShaderMaterial) — instanceColor לבן (צבע × 1): אותה תוכנית
//    כמו המופעים עם הצבע (city-facade, ‏props, צי שדה התעופה, ועוד חומר העומק).
//  · חומר שקוף דו-צדדי — three מצייר אותו פעמיים (גב ואז פנים, שתי תוכניות), עם needsUpdate בכל מעבר (getProgram —
//    פרמטרים ומפתח — פעמיים בכל ציור; בגדר שדה התעופה ~13 ק"ב הקצאות לצעד). כשהסדר לא משנה את התמונה — מעבר אחד
//    (forceSinglePass): חיבור (Additive) בלי כתיבת עומק (החיבור חילופי), או חיתוך alphaTest (הגדר: התיל נחתך, והסדר
//    משנה רק בפיקסלים בודדים שבהם שני חוטים באותו צבע חופפים). ההחלטה לפי החומר בלבד — זהה לכל הרשתות שלו.
//  · חומר העומק של הצל בלי alphaTest — בלי map (רק החיתוך קורא אותה): "עם מפה" ו"בלי מפה" — תוכנית עומק אחת.
// חומר שכבר קומפל לא משתנה (אחרת התוכנית הקודמת נשארת במטמון בלי שימוש).
// ועוד: חומר חדש שמגיע לציור לפני הסריקה (רכב חדש, דמות, תפאורה שנוספה לקבוצה קיימת) — עד עכשיו קומפל קודם בלי
// CSM (וסוג הרשת, בלי הנרמול), ורק בסריקה הבאה — שוב, עם CSM: תוכנית מיותרת וקומפילציה כפולה באמצע נסיעה. כאן —
// "וו" על renderer.renderBufferDirect (בדיקה אחת של userData לכל ציור): חומר שלא הוכן — מוכן מיד לפני הציור.
// וגם renderer.compile מבחוץ (למשל home.compileNow) — הסריקה קודם, כדי שהקומפילציה תהיה של החומר הסופי.
import * as THREE from 'three';
import { createSceneWalk } from '../../shared/scene_walk.js';
import { meshProxy } from '../../shared/mesh_proxy.js';

const SKIP = new Set(['id', 'uuid', 'name', 'type', 'version', 'userData', 'defines', 'uniforms', 'onBeforeCompile', 'customProgramCacheKey', 'onBuild', 'onBeforeRender']);
const DEFAULT_OBC = THREE.Material.prototype.onBeforeCompile;
const DEFAULT_KEY = THREE.Material.prototype.customProgramCacheKey;
const BUILTIN = (m) => !m.isShaderMaterial && (m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// המפה הלבנה המשותפת (1×1, בלי מיפמפים, בלי חישוב מטריצת uv בכל ציור)
let WHITE = null;
export function whiteTexture() {
  if (!WHITE) {
    WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    WHITE.name = 'tc-white';
    WHITE.colorSpace = THREE.SRGBColorSpace;
    WHITE.matrixAutoUpdate = false;
    WHITE.needsUpdate = true;
  }
  return WHITE;
}

// renderer / scene — לוו של הציור ושל compile (בלעדיהם: רק הסריקה, כמו קודם)
export function createVariants({ shadows, renderer = null, scene = null }) {
  const byMat = new Map(); // מקורי → { first, clones: Map(key → clone) }
  const pairs = []; // [orig, clone, keys, version]
  const pairOf = new WeakMap(); // עותק → הזוג שלו
  const watched = new WeakSet();
  const onMatDispose = (ev) => { byMat.delete(ev.target); waiting.delete(ev.target); };
  const clones = new WeakSet();
  const seenMat = new WeakSet(); // חומרים שהמנרמל כבר ראה
  const single = new WeakSet(); // חומרים שקיבלו כאן forceSinglePass
  const stats = { maps: 0, instColors: 0, singlePass: 0, drawPrep: 0, asyncMats: 0 };

  function keyOf(o) {
    const g = o.geometry;
    const ca = g && g.attributes && g.attributes.color;
    return (o.isInstancedMesh ? (o.instanceColor ? 'IC' : 'I') + (o.morphTexture ? 'm' : '') : o.isBatchedMesh ? 'B' : 'M')
      + (o.isSkinnedMesh ? 'S' : '') + (ca && ca.itemSize === 4 ? 'A' : '');
  }

  // כבר קומפל (יש לו תוכניות) — לא נוגעים (תוכנית ישנה הייתה נשארת במטמון)
  const compiled = (m) => !!(renderer && renderer.properties.has(m) && renderer.properties.get(m).programs);
  function generic(m) {
    if (own(m, 'customProgramCacheKey') || m.customProgramCacheKey !== DEFAULT_KEY) return false;
    const ent = shadows && shadows.entryOf ? shadows.entryOf(m) : null;
    const obc = ent ? ent.obc : m.onBeforeCompile;
    return !obc || obc === DEFAULT_OBC;
  }
  // פעם אחת לכל חומר: מפה לבנה / emissiveMap לבנה
  function normalizeMat(m) {
    if (seenMat.has(m)) return;
    seenMat.add(m);
    if (!BUILTIN(m) || clones.has(m) || !generic(m) || compiled(m)) return;
    let ch = false;
    if (!m.map) { m.map = whiteTexture(); ch = true; }
    if ('emissiveMap' in m && !m.emissiveMap) { m.emissiveMap = whiteTexture(); ch = true; }
    if (ch) { m.needsUpdate = true; stats.maps++; }
  }
  // רק לפי החומר (לא לפי הרשת): ההחלטה זהה לכל הרשתות שחולקות אותו חומר — גם לאלה שיגיעו אחר כך
  const singleOk = (m) => (m.blending === THREE.AdditiveBlending && !m.depthWrite) || m.alphaTest > 0;
  // לכל רשת: instanceColor לבן, מעבר אחד לשקוף דו-צדדי
  function normalizeObj(o, m) {
    // (בלי בדיקת "כבר קומפל": חומר משותף — רכב חדש עם אותו חומר כמו הקיימים — צריך את אותו צבע מופע כמוהם)
    if (o.isInstancedMesh && !o.instanceColor && BUILTIN(m) && o.instanceMatrix) {
      o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3).fill(1), 3);
      if (drawing) fresh.set(o, renderer.info.render.frame);
      stats.instColors++;
    }
    if (m.transparent && m.side === THREE.DoubleSide && !m.isShaderMaterial) {
      if (!m.forceSinglePass) {
        if (!compiled(m) && singleOk(m)) { m.forceSinglePass = true; single.add(m); stats.singlePass++; }
      } else if (single.has(m) && !singleOk(m)) { m.forceSinglePass = false; single.delete(m); }
    }
  }

  function makeClone(m) {
    // userData — משותף (ובלי ש-copy יעבור עליו ב-JSON: יש בו מדים וטקסטורות)
    const ud = m.userData;
    m.userData = {};
    let c;
    try { c = m.clone(); } finally { m.userData = ud; }
    c.name = m.name;
    // מה ש-copy לא מעתיק (או מעתיק לעותק חדש) — משותף עם המקור
    c.userData = ud;
    clones.add(c);
    if (own(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey;
    for (const k of Object.keys(m)) {
      const v = m[k];
      if (v && typeof v === 'object' && (v.isColor || v.isVector2 || v.isVector3 || v.isVector4 || v.isEuler)) c[k] = v;
    }
    if (m.isShaderMaterial && m.uniforms) c.uniforms = m.uniforms;
    if (single.has(m)) single.add(c);
    // צללים (CSM): העותק מוגדר מאותו מצב "לפני CSM" כמו המקור
    const ent = shadows && shadows.entryOf ? shadows.entryOf(m) : null;
    if (ent) {
      c.onBeforeCompile = ent.obc || THREE.Material.prototype.onBeforeCompile;
      c.defines = ent.had ? { ...ent.had } : undefined;
      shadows.adopt(c);
    } else {
      c.onBeforeCompile = m.onBeforeCompile;
    }
    const keys = Object.keys(m).filter((k) => {
      if (SKIP.has(k) || k.startsWith('_')) return false;
      const v = m[k];
      return v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' || (v && v.isTexture);
    });
    const pair = [m, c, keys, m.version, 0];
    pairs.push(pair); pairOf.set(c, pair);
    m.addEventListener('dispose', () => {
      c.dispose();
      const i = pairs.findIndex((p) => p[1] === c);
      if (i >= 0) pairs.splice(i, 1);
      byMat.delete(m);
    });
    return c;
  }

  // r2-perf1: רשת עם שלד (יוסף, הדמויות) — חומר עומק משלה לצל, משותף לכל הרשתות עם שלד. בלי זה three מצייר אותה
  // במעבר הצל עם חומר העומק הכללי של כל הרשתות, ובכל מעבר בין רשת רגילה לרשת עם שלד (skinning) הוא מחשב מחדש את
  // הפרמטרים ואת מפתח התוכנית (getProgram → getParameters) — פעמיים בכל פריים. אותה תוכנית בדיוק (אותו מפתח).
  // r4-stall-gc: אותו דבר גם ל-InstancedMesh ול-BatchedMesh — חומר עומק אחד לכל סוג רשת. חומר העומק הכללי של three התחלף
  // בכל מעבר צל בין מופעים לרשתות רגילות (~70 ק"ב הקצאות לצעד). חומרים עם חיתוך (alphaTest) — three כבר שומר להם עותק משלהם.
  const typeDepth = new Map();
  function depthFor(o, m) {
    if (o.customDepthMaterial !== undefined || !m || Array.isArray(m)) return;
    const k = o.isInstancedMesh ? (o.instanceColor ? 'IC' : 'I') + (o.morphTexture ? 'm' : '') : o.isBatchedMesh ? 'B' : '';
    if (!k || m.alphaTest > 0 || m.alphaToCoverage || m.alphaMap || (m.displacementMap && m.displacementScale !== 0)) return;
    let d = typeDepth.get(k);
    if (!d) { d = new THREE.MeshDepthMaterial(); d.name = 'tc-depth-' + k; typeDepth.set(k, d); }
    o.customDepthMaterial = d;
  }
  let skinDepth = null;
  function visit(o) {
    if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) return 0;
    if (o.isSkinnedMesh && o.customDepthMaterial === undefined) {
      if (!skinDepth) { skinDepth = new THREE.MeshDepthMaterial(); skinDepth.name = 'tc-depth-skinned'; }
      o.customDepthMaterial = skinDepth;
    }
    if (Array.isArray(o.material)) { for (const m of o.material) if (m) normalizeMat(m); return 0; }
    const m = o.material;
    if (!m || o.userData.tcVariant === m) return 0;
    let e = byMat.get(m);
    if (!e && clones.has(m)) { normalizeObj(o, m); depthFor(o, m); o.userData.tcVariant = m; return 0; }
    normalizeMat(m);
    normalizeObj(o, m);
    depthFor(o, m);
    const key = keyOf(o);
    if (!e) {
      byMat.set(m, (e = { first: key, clones: new Map() }));
      // r4-stall-drive: גם חומר בלי עותקים יוצא מהמפה כשהוא משוחרר (קודם — רק מי שיש לו עותק; חומרי הרכבים נשארו לתמיד)
      if (!watched.has(m)) { watched.add(m); m.addEventListener('dispose', onMatDispose); }
    }
    if (key !== e.first) {
      let c = e.clones.get(key);
      let n = 0;
      if (!c) { c = makeClone(m); e.clones.set(key, c); n = 1; }
      o.material = c;
      o.userData.tcVariant = c;
      return n;
    }
    o.userData.tcVariant = m;
    return 0;
  }

  // live — תוך כדי משחק: סריקת הצללים (shadows.scan) רצה 10 פריימים אחרי זו. רשת חדשה מסומנת כאן כ"מוכנה", ולכן גם הגדרות הצל
  // שלה נעשות כאן, באותו סדר כמו drawPrep. בלי זה ניידת שנולדה בין שתי הסריקות התקמפלה בלי CSM (שלוש תוכניות מיותרות, פריים של ~100 מ"ש)
  // (r4-stall-gc) ובחתיכות עד deadline — true: עוד לא גמרנו (shared/scene_walk.js)
  const walk = createSceneWalk(shadows ? visitLive : visit);
  const scanLive = (root, deadline) => walk.step(root, deadline);
  function scan(root) {
    let n = 0;
    root.traverse((o) => { n += visit(o); });
    return n;
  }
  function visitLive(o) {
    const m = o.material;
    if (!m || !(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) { visit(o); return; }
    if (Array.isArray(m)) { for (const q of m) if (q && !seenMat.has(q)) shadows.adopt(q); visit(o); return; }
    if (o.userData.tcVariant === m) return;
    shadows.adopt(m);
    visit(o);
    if (o.material !== m) shadows.adopt(o.material);
  }

  // ערכים פשוטים מהמקור לעותק; שינוי מבני במקור (needsUpdate) — גם בעותק
  // r8-fast: לפני כל ציור — מה שמשתנה תוך כדי משחק (HOT); כל ~50 הערכים — פעם ב-4 ציורים של הזוג
  function syncDraw(p) {
    if ((p[4] = (p[4] | 0) + 1) & 3) {
      const m = p[0], c = p[1];
      if (c.opacity !== m.opacity) c.opacity = m.opacity;
      if (m.emissiveIntensity !== undefined && c.emissiveIntensity !== m.emissiveIntensity) c.emissiveIntensity = m.emissiveIntensity;
      if (m.envMapIntensity !== undefined && c.envMapIntensity !== m.envMapIntensity) c.envMapIntensity = m.envMapIntensity;
      if (m.roughness !== undefined && c.roughness !== m.roughness) c.roughness = m.roughness;
      if (m.metalness !== undefined && c.metalness !== m.metalness) c.metalness = m.metalness;
      if (m.map !== undefined && c.map !== m.map) c.map = m.map;
      if (m.emissiveMap !== undefined && c.emissiveMap !== m.emissiveMap) c.emissiveMap = m.emissiveMap;
      if (m.version === p[3]) return;
    }
    syncPair(p);
  }
  function syncPair(p) {
    const m = p[0], c = p[1], keys = p[2];
    for (let j = 0; j < keys.length; j++) { const k = keys[j]; if (c[k] !== m[k]) c[k] = m[k]; }
    if (m.version !== p[3]) { p[3] = m.version; c.needsUpdate = true; }
  }
  // כל פריים (r4-stall-gc): רק מה ש-three קורא לפני ציור הרשת — רשימת הציור (visible, transparent, transmission), שני הצדדים
  // וחומר העומק של הצל. שאר ~50 הערכים של כל זוג מסונכרנים רק כשהעותק באמת מצויר (renderBufferDirect), וזוג אחד בכל פריים, בתור
  let turn = 0;
  function sync() {
    const n = pairs.length;
    for (let i = 0; i < n; i++) {
      const p = pairs[i], m = p[0], c = p[1];
      if (m.version !== p[3] || c.visible !== m.visible || c.opacity !== m.opacity || c.transparent !== m.transparent || c.side !== m.side
        || c.alphaTest !== m.alphaTest || c.map !== m.map || c.alphaMap !== m.alphaMap || c.shadowSide !== m.shadowSide
        || c.forceSinglePass !== m.forceSinglePass || c.transmission !== m.transmission) syncPair(p);
    }
    if (n) { turn = (turn + 1) % n; syncPair(pairs[turn]); }
  }

  // ---------- הווים ----------
  // צבע מופעים שנוצר מתוך הציור (מצא: מכונה 52 — גלגלים שחורים לרכב שנולד באמצע המשחק): three מעלה את מאגרי המופעים פעם אחת
  // בתחילת כל render(), לפני ההכנה שלנו. ציור באותו render() היה שומר VAO בלי הצבע — והרשת נשארת שחורה לתמיד. לכן מדלגים
  // על הרשת עד ה-render() הבא, שבו הצבע כבר הועלה.
  const fresh = new WeakMap(); // רשת → מספר ה-render() שבו נוצר הצבע
  let drawing = false;
  const tooFresh = (o) => o.isInstancedMesh && fresh.has(o) && (fresh.get(o) === renderer.info.render.frame || !fresh.delete(o));
  // ציור ראשון של רשת / חומר שלא הוכנו: נרמול + וריאנט + CSM (shadows.adopt) — לפני ש-three מחשב את התוכנית
  function drawPrep(o, mat) {
    if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) { o.userData.tcVariant = mat; return mat; }
    if (Array.isArray(o.material)) {
      if (!seenMat.has(mat)) { stats.drawPrep++; if (shadows) shadows.adopt(mat); normalizeMat(mat); }
      return mat;
    }
    if (o.material !== mat) return mat; // three מצייר חומר אחר (overrideMaterial וכדומה) — לא נוגעים
    stats.drawPrep++;
    if (shadows) shadows.adopt(mat);
    drawing = true;
    try { visit(o); } finally { drawing = false; }
    if (shadows && o.material !== mat) shadows.adopt(o.material);
    return o.material;
  }
  // מעבר הצל מגיע לפני הציור הראשי: אותה הכנה, ו-map של חומר העומק עם alphaTest (three העתיק אותו לפני הנרמול)
  function shadowPrep(o, dm) {
    if (Array.isArray(o.material) || !o.material) return;
    drawPrep(o, o.material);
    if (!o.customDepthMaterial && dm.alphaTest > 0) dm.map = o.material.map;
  }
  // רשת הביטחון (r4-stall-gc): חומר שנולד באמצע המשחק, אחרי הקומפילציה המוקדמת — לא מצייר עד שהתוכנית שלו מוכנה. בלי זה three
  // מגיש את השיידר ומיד מחכה לו: פריים של 100–170 מ"ש. כאן: הציור מדלג על הרשת, אחרי הפריים מוגשת הקומפילציה (ברקע —
  // KHR_parallel_shader_compile), והרשת מופיעה כמה פריימים אחר כך. עד ASYNC_MAX_MS, ואז מציירים בכל מקרה.
  // פעיל רק אחרי setAsync(true) (render: אחרי מסך הטעינה; לא במצב בדיקה — שם הכול מיד, דטרמיניסטי).
  const ASYNC_MAX_MS = 4000;
  let asyncOn = false, patient = false; // patient — בזמן שהתוכניות שנדחו מתקמפלות (תפריט): לא מציירים בכוח אחרי הזמן; הציור היה עוצר את כל תור הכרטיס
  let known = new WeakSet(); // חומרים שהתוכנית שלהם מוכנה
  const waiting = new Map(); // חומר → { obj, t0, sent }
  function readyToDraw(mat, obj) {
    if (known.has(mat)) return true;
    const pr = renderer.properties.has(mat) ? renderer.properties.get(mat) : null;
    const prog = pr && pr.currentProgram;
    let w = waiting.get(mat);
    // כל התוכניות של החומר: שקוף דו-צדדי מגיש שתיים (גב ופנים), ו-currentProgram היא רק האחרונה
    let ready = !!prog;
    if (ready) for (const p of pr.programs.values()) if (p.isReady && !p.isReady()) { ready = false; break; }
    if (ready) {
      known.add(mat);
      if (w) waiting.delete(mat);
      return true;
    }
    if (!w) { waiting.set(mat, (w = { obj, t0: performance.now(), sent: false })); stats.asyncMats++; }
    if (patient || performance.now() - w.t0 < ASYNC_MAX_MS) return false;
    waiting.delete(mat); known.add(mat);
    return true;
  }
  // אחרי הפריים (לא מתוך ציור — compile משתמש באותו מצב אורות): מגישים את הממתינים, עד budgetMs לפריים
  const holder = new THREE.Object3D();
  holder.userData.tcProxy = true;
  function flushAsync(camera, budgetMs = 4) {
    if (!waiting.size) return 0;
    const t0 = performance.now();
    let n = 0;
    for (const [mat, w] of waiting) {
      if (w.sent) continue;
      w.sent = true;
      const p = meshProxy(w.obj);
      p.children = []; p.parent = null; p.material = mat; p.userData = {};
      holder.children.length = 0;
      holder.children.push(p);
      try { renderer.compile(holder, camera, scene); } catch { known.add(mat); waiting.delete(mat); }
      n++;
      if (performance.now() - t0 > budgetMs) break;
    }
    holder.children.length = 0;
    return n;
  }
  if (renderer && scene) {
    const rbd = renderer.renderBufferDirect;
    // r8-fast: רשת בלי מופעים או בלי משולשים (הולכי רגל בחווה, הזכוכית של רכב רחוק) — three מכין את כל החומר ורק אז מגלה שאין מה
    // לצייר. מדלגים, אחרי שהתוכנית שלה כבר מוכנה (מסך הטעינה סומך על זה שגם רשת ריקה מתקמפלת)
    const empty = (o, g, m) => (o.isInstancedMesh ? o.count === 0 : g.drawRange.count === 0) && renderer.properties.get(m).currentProgram !== undefined;
    renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      if (empty(obj, geo, mat)) return undefined;
      if (sc === scene) {
        if (obj.userData.tcVariant !== mat) mat = drawPrep(obj, mat);
        if (tooFresh(obj)) return undefined;
        const pair = pairOf.get(mat);
        if (pair !== undefined) syncDraw(pair);
        if (asyncOn && !readyToDraw(mat, obj)) return undefined;
      }
      else if (sc === null && mat && mat.isMeshDepthMaterial) {
        if (obj.userData.tcVariant !== obj.material) shadowPrep(obj, mat);
        if (tooFresh(obj)) return undefined;
        // עומק בלי alphaTest: המפה לא משפיעה (רק החיתוך קורא אותה) — בלי map: תוכנית עומק אחת לחומרים עם מפה ובלי,
        // ובלי דגימת טקסטורה לכל פיקסל של מפת הצל. three מעתיק את המפה מהחומר מחדש לפני כל ציור צל.
        if (mat.map !== null && !(mat.alphaTest > 0)) mat.map = null;
      }
      return rbd.call(this, cam, sc, geo, mat, obj, grp);
    };
    const comp = renderer.compile;
    renderer.compile = function (s, c, t) {
      if (s && !(s.userData && s.userData.tcProxy)) { scan(s); if (shadows) shadows.scan(s); }
      return comp.call(this, s, c, t);
    };
  }

  // on — רשת הביטחון פעילה; קריאה חוזרת — מתחילים מחדש (אחרי החלפת איכות כל התוכניות חדשות)
  function setAsync(on) { asyncOn = !!on && !!renderer && renderer.extensions.has('KHR_parallel_shader_compile'); known = new WeakSet(); waiting.clear(); }
  // r8-smooth: תוכנית שהודרה נשארת עד סוף המשחק. three מוחק אותה כשהחומר האחרון שלה משתחרר, ולכן כל מבנה שנבנה ברקע (החדרים, הזכוכית,
  // השלטים) הידר שוב את אותם שיידרים בדיוק, בכל פעם. כאן: עוד "שימוש" אחד לכל תוכנית חדשה. אחרי אובדן הקשר המערך מתחלף — מתחילים מחדש
  let pinArr = null, pinN = 0;
  function pin() {
    const L = renderer.info.programs;
    if (L !== pinArr) { pinArr = L; pinN = 0; }
    while (L && pinN < L.length) L[pinN++].usedTimes++;
  }
  return { scan, scanLive, sync, setAsync, pin, setPatient(on) { patient = !!on; }, flushAsync, waiting: () => waiting.size, count: () => pairs.length, stats: () => ({ ...stats }) };
}

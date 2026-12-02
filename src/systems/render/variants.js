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
//  · חומר שקוף דו-צדדי — three מצייר אותו פעמיים (גב ואז פנים, שתי תוכניות). כשהסדר לא משנה את התמונה — מעבר אחד
//    (forceSinglePass): חיבור (Additive) בלי כתיבת עומק (החיבור חילופי), רשת שכל המשולשים שלה באותו מישור
//    ובאותו כיוון (תמיד רק צד אחד נראה, באותו סדר), או חיתוך alphaTest (גדר שדה התעופה: התיל נחתך, הסדר משנה רק
//    בפיקסלים בודדים שבהם שני חוטים באותו צבע חופפים). גם חוסך קריאת ציור ואת getProgram (פרמטרים + מפתח) פעמיים
//    בכל ציור — needsUpdate בכל מעבר (~13 ק"ב הקצאות לצעד בגדר).
// חומר שכבר קומפל לא משתנה (אחרת התוכנית הקודמת נשארת במטמון בלי שימוש).
// ועוד: חומר חדש שמגיע לציור לפני הסריקה (רכב חדש, דמות, תפאורה שנוספה לקבוצה קיימת) — עד עכשיו קומפל קודם בלי
// CSM (וסוג הרשת, בלי הנרמול), ורק בסריקה הבאה — שוב, עם CSM: תוכנית מיותרת וקומפילציה כפולה באמצע נסיעה. כאן —
// "וו" על renderer.renderBufferDirect (בדיקה אחת של userData לכל ציור): חומר שלא הוכן — מוכן מיד לפני הציור.
// וגם renderer.compile מבחוץ (למשל home.compileNow) — הסריקה קודם, כדי שהקומפילציה תהיה של החומר הסופי.
import * as THREE from 'three';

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

// כל המשולשים באותו מישור ובאותו כיוון (עד 4000 אינדקסים; אחרת — לא בודקים)
const planarCache = new WeakMap();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _n0 = new THREE.Vector3();
function planar(g) {
  if (!g || !g.attributes || !g.attributes.position) return false;
  let r = planarCache.get(g);
  if (r !== undefined) return r;
  const p = g.attributes.position, ix = g.index;
  const n = ix ? ix.count : p.count;
  r = n >= 3 && n <= 4000;
  let d0 = 0, have = false;
  for (let t = 0; r && t + 2 < n; t += 3) {
    _a.fromBufferAttribute(p, ix ? ix.getX(t) : t);
    _b.fromBufferAttribute(p, ix ? ix.getX(t + 1) : t + 1);
    _c.fromBufferAttribute(p, ix ? ix.getX(t + 2) : t + 2);
    _n.subVectors(_c, _b).cross(_c.subVectors(_a, _b));
    const l = _n.length();
    if (l < 1e-10) continue;
    _n.divideScalar(l);
    if (!have) { _n0.copy(_n); d0 = _n0.dot(_a); have = true; continue; }
    if (_n.dot(_n0) < 0.99999 || Math.abs(_n0.dot(_a) - d0) > 1e-3 || Math.abs(_n0.dot(_b) - d0) > 1e-3) r = false;
  }
  r = r && have;
  planarCache.set(g, r);
  return r;
}

// renderer / scene — לוו של הציור ושל compile (בלעדיהם: רק הסריקה, כמו קודם)
export function createVariants({ shadows, renderer = null, scene = null }) {
  const byMat = new Map(); // מקורי → { first, clones: Map(key → clone) }
  const pairs = []; // [orig, clone, keys, version]
  const clones = new WeakSet();
  const seenMat = new WeakSet(); // חומרים שהמנרמל כבר ראה
  const single = new WeakSet(); // חומרים שקיבלו כאן forceSinglePass
  const stats = { maps: 0, instColors: 0, singlePass: 0, drawPrep: 0 };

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
  const singleOk = (o, m) => (m.blending === THREE.AdditiveBlending && !m.depthWrite) || m.alphaTest > 0
    || (!o.isInstancedMesh && !o.isBatchedMesh && !o.isSkinnedMesh && !(o.morphTargetInfluences && o.morphTargetInfluences.length) && planar(o.geometry));
  // לכל רשת: instanceColor לבן, מעבר אחד לשקוף דו-צדדי
  function normalizeObj(o, m) {
    // (בלי בדיקת "כבר קומפל": חומר משותף — רכב חדש עם אותו חומר כמו הקיימים — צריך את אותו צבע מופע כמוהם)
    if (o.isInstancedMesh && !o.instanceColor && BUILTIN(m) && o.instanceMatrix) {
      o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3).fill(1), 3);
      stats.instColors++;
    }
    if (m.transparent && m.side === THREE.DoubleSide && !m.isShaderMaterial) {
      if (!m.forceSinglePass) {
        if (!compiled(m) && singleOk(o, m)) { m.forceSinglePass = true; single.add(m); stats.singlePass++; }
      } else if (single.has(m) && !singleOk(o, m)) { m.forceSinglePass = false; single.delete(m); }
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
    pairs.push([m, c, keys, m.version]);
    m.addEventListener('dispose', () => {
      c.dispose();
      const i = pairs.findIndex((p) => p[1] === c);
      if (i >= 0) pairs.splice(i, 1);
      byMat.delete(m);
    });
    return c;
  }

  // רשת אחת (סריקה / ציור ראשון): נרמול, ואז הווריאנט לפי סוג הרשת
  function visit(o) {
    if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) return 0;
    if (Array.isArray(o.material)) { for (const m of o.material) if (m) normalizeMat(m); return 0; }
    const m = o.material;
    if (!m || o.userData.tcVariant === m) return 0;
    let e = byMat.get(m);
    if (!e && clones.has(m)) { normalizeObj(o, m); o.userData.tcVariant = m; return 0; }
    normalizeMat(m);
    normalizeObj(o, m);
    const key = keyOf(o);
    if (!e) byMat.set(m, (e = { first: key, clones: new Map() }));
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

  function scan(root) {
    let n = 0;
    root.traverse((o) => { n += visit(o); });
    return n;
  }

  // כל פריים: ערכים פשוטים מהמקור לעותק; שינוי מבני במקור (needsUpdate) — גם בעותק
  function sync() {
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      const m = p[0], c = p[1], keys = p[2];
      for (let j = 0; j < keys.length; j++) { const k = keys[j]; if (c[k] !== m[k]) c[k] = m[k]; }
      if (m.version !== p[3]) { p[3] = m.version; c.needsUpdate = true; }
    }
  }

  // ---------- הווים ----------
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
    visit(o);
    if (shadows && o.material !== mat) shadows.adopt(o.material);
    return o.material;
  }
  // מעבר הצל מגיע לפני הציור הראשי: אותה הכנה, ו-map של חומר העומק (three כבר העתיק אותו מהחומר לפני הנרמול)
  function shadowPrep(o, dm) {
    if (Array.isArray(o.material) || !o.material) return;
    drawPrep(o, o.material);
    if (!o.customDepthMaterial && dm.isMeshDepthMaterial) dm.map = o.material.map;
  }
  if (renderer && scene) {
    const rbd = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      if (sc === scene) { if (obj.userData.tcVariant !== mat) mat = drawPrep(obj, mat); }
      else if (sc === null && obj.userData.tcVariant !== obj.material && mat && mat.isMeshDepthMaterial) shadowPrep(obj, mat);
      return rbd.call(this, cam, sc, geo, mat, obj, grp);
    };
    const comp = renderer.compile;
    renderer.compile = function (s, c, t) {
      if (s && !(s.userData && s.userData.tcProxy)) { scan(s); if (shadows) shadows.scan(s); }
      return comp.call(this, s, c, t);
    };
  }

  return { scan, sync, count: () => pairs.length, stats: () => ({ ...stats }) };
}

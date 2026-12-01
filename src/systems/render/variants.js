// ציור ואווירה — "וריאנטים" של חומר (סבב 3, מהירות שלב 2).
// חומר אחד שמשמש גם רשת רגילה וגם InstancedMesh (או מופעים עם צבע ובלי, או רשת עם שלד) — three צריך לו תוכנית
// אחרת לכל סוג, ובכל פעם שסוג הרשת מתחלף בין קריאות ציור הוא מחשב מחדש את כל הפרמטרים ומפתח המטמון של
// התוכנית (getParameters + getProgramCacheKey — ~10% מזמן ה-CPU של הציור, לכל קריאה כזו בכל פריים).
// כאן: הסוג הראשון שנראה שומר את החומר המקורי, וכל סוג אחר מקבל עותק קבוע משלו. התוכניות — אותן תוכניות
// בדיוק (אותו מפתח), רק בלי ההחלפה בכל ציור. העותק חולק עם המקור את הצבעים, הטקסטורות, ה-userData וה-onBeforeCompile,
// וכל ערך פשוט (חספוס, שקיפות, עוצמות…) מסונכרן מהמקור בכל פריים — מי שמשנה את המקור משנה גם את העותקים.
import * as THREE from 'three';

const SKIP = new Set(['id', 'uuid', 'name', 'type', 'version', 'userData', 'defines', 'uniforms', 'onBeforeCompile', 'customProgramCacheKey', 'onBuild', 'onBeforeRender']);

export function createVariants({ shadows }) {
  const byMat = new Map(); // מקורי → { first, clones: Map(key → clone) }
  const pairs = []; // [orig, clone, keys, version]
  const clones = new WeakSet();

  function keyOf(o) {
    const g = o.geometry;
    const ca = g && g.attributes && g.attributes.color;
    return (o.isInstancedMesh ? (o.instanceColor ? 'IC' : 'I') + (o.morphTexture ? 'm' : '') : o.isBatchedMesh ? 'B' : 'M')
      + (o.isSkinnedMesh ? 'S' : '') + (ca && ca.itemSize === 4 ? 'A' : '');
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
    if (Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey;
    for (const k of Object.keys(m)) {
      const v = m[k];
      if (v && typeof v === 'object' && (v.isColor || v.isVector2 || v.isVector3 || v.isVector4 || v.isEuler)) c[k] = v;
    }
    if (m.isShaderMaterial && m.uniforms) c.uniforms = m.uniforms;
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

  function scan(root) {
    let n = 0;
    root.traverse((o) => {
      if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) || Array.isArray(o.material)) return;
      const m = o.material;
      if (!m || o.userData.tcVariant === m) return;
      const key = keyOf(o);
      let e = byMat.get(m);
      if (!e) {
        if (clones.has(m)) { o.userData.tcVariant = m; return; }
        byMat.set(m, (e = { first: key, clones: new Map() }));
      }
      if (key !== e.first) {
        let c = e.clones.get(key);
        if (!c) { c = makeClone(m); e.clones.set(key, c); n++; }
        o.material = c;
        o.userData.tcVariant = c;
      } else o.userData.tcVariant = m;
    });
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

  return { scan, sync, count: () => pairs.length };
}

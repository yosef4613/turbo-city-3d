// עדכון המטריצות של הסצנה בלי עבודה על מה שלא זז ועל מה שמוסתר (r5-cpu). three מחשב בכל פריים מחדש את כל ~950 העצמים, ורק
// שליש מהם נראים ורובם עומדים: ‎0.55 מ"ש לפריים (‎3 במחשב חלש). כאן, באותה תוצאה:
//  · עצם נראה — מחושב רק אם המיקום/הסיבוב/הגודל שלו (או המטריצה שלו, כש-matrixAutoUpdate כבוי), האב שלו או מי שמעליו השתנו.
//  · עצם מוסתר עם ילדים — מתעדכן בעצמו (מי שקורא את המטריצה שלו מקבל אותה מעודכנת), והילדים מחכים עד שהוא נראה.
//  · עצם מוסתר בלי ילדים — מחכה עד שהוא נראה. בפעם הראשונה הכול מתעדכן, גם המוסתר.
//  · מי שהופך לנראה ב-scene.onBeforeRender (רמות פירוט, גיזום — אחרי עדכון המטריצות) מתעדכן מיד אחריו.
//  · העיר והעולם (trust): רשת עם matrixAutoUpdate כבוי מחושבת רק כשדורשים (matrixWorldNeedsUpdate) או כשמי שמעליה זז — כמו ב-three.
//    בשאר המערכות יש מי שכותב ישר ל-matrix בלי לסמן, ושם משווים את המטריצה.
//  · עצם עם updateMatrixWorld משלו (שלד, מצלמה, world) — קורא לשלו, כמו קודם.
import * as THREE from 'three';

const base = THREE.Object3D.prototype.updateMatrixWorld;
const late = []; let nLate = 0;

// מה שהמטריצה חושבה ממנו: 0–9 מיקום, סיבוב, גודל (או 0–15 המטריצה המקומית) · 16–19 ארבעה איברים מהתוצאה — מישהו אחר כתב עליה
function changed(o, c) {
  const w = o.matrixWorld.elements;
  if (c[16] !== w[12] || c[17] !== w[13] || c[18] !== w[14] || c[19] !== w[0]) return true;
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale;
    return c[0] !== p.x || c[1] !== p.y || c[2] !== p.z || c[3] !== q._x || c[4] !== q._y || c[5] !== q._z || c[6] !== q._w || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z;
  }
  const m = o.matrix.elements;
  for (let i = 0; i < 16; i++) if (c[i] !== m[i]) return true;
  return false;
}
function keep(o, c) {
  const w = o.matrixWorld.elements;
  c[16] = w[12]; c[17] = w[13]; c[18] = w[14]; c[19] = w[0];
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale;
    c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
  } else { const m = o.matrix.elements; for (let i = 0; i < 16; i++) c[i] = m[i]; }
}

// העצם עצמו; מחזיר true כשהילדים חייבים להתעדכן
function own(o, c, force, trust) {
  if (o.tcMwParent !== o.parent) { o.tcMwParent = o.parent; force = true; }
  if (!force && !o.matrixWorldNeedsUpdate && (trust && !o.matrixAutoUpdate ? c[16] === c[16] : !changed(o, c))) return false;
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldAutoUpdate) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
  o.matrixWorldNeedsUpdate = false;
  keep(o, c);
  return true;
}
function walk(o, force, trust) {
  // עצם מוסתר בלי ילדים (רוב הסצנה) — נוגעים רק בו עצמו, לא במיקום ולא ברשימת הילדים שלו (זיכרון קר)
  if (o.visible === false && o.tcMwLeaf === true) { if (!o.tcMwLate) o.tcMwLate = true; late[nLate++] = o; return; }
  const n = o.children.length;
  let c = o.tcMw, first = false;
  if (c === undefined) { c = o.tcMw = new Float64Array(20).fill(NaN); o.tcMwLate = false; o.tcMwParent = null; o.tcMwLeaf = n === 0; first = true; }
  const hidden = o.visible === false && !first;
  if (o.tcMwLeaf !== (n === 0)) o.tcMwLeaf = n === 0;
  if (n === 0) {
    if (o.tcMwLate) { o.tcMwLate = false; force = true; }
    own(o, c, force, trust);
    return;
  }
  force = own(o, c, force, trust);
  if (hidden) { if (force) o.tcMwLate = true; if (o.tcMwLate) late[nLate++] = o; return; }
  if (o.tcMwLate) { o.tcMwLate = false; force = true; }
  kidsOf(o, force, trust);
}
function kidsOf(o, force, trust) {
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) { const k = kids[i]; if (k.updateMatrixWorld === base) walk(k, force, trust); else k.updateMatrixWorld(force); }
}
// לעץ שיש לו updateMatrixWorld משלו (world): אותו מעבר, במקום המקורי
export const walkMatrices = (o, force) => walk(o, force === true, true);

export function installMatrices(scene) {
  if (scene.updateMatrixWorld !== base) return;
  const c = new Float64Array(20).fill(NaN);
  scene.updateMatrixWorld = function (force) {
    nLate = 0;
    force = own(this, c, force === true, false);
    const kids = this.children;
    for (let i = 0; i < kids.length; i++) { const k = kids[i]; if (k.updateMatrixWorld === base) walk(k, force, k.name === 'city'); else k.updateMatrixWorld(force); }
  };
  // כל המערכות עוטפות את scene.onBeforeRender זו על זו; אחרי החיצונית ביותר — מי שנהיה נראה בינתיים
  let depth = 0;
  const wrap = (f) => function (r, sc, cam, rt) {
    depth++;
    try { f.call(this, r, sc, cam, rt); } finally {
      if (--depth === 0) for (let i = 0; i < nLate; i++) { const o = late[i]; if (o.visible && o.tcMwLate) walk(o, false, false); }
    }
  };
  let chain = wrap(scene.onBeforeRender);
  Object.defineProperty(scene, 'onBeforeRender', { configurable: true, get: () => chain, set: (f) => { chain = wrap(f); } });
}

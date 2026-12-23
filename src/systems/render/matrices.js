// עדכון המטריצות של הסצנה בלי עבודה על מה שלא זז ועל מה שמוסתר (r5-cpu). three מחשב בכל פריים מחדש את כל ~950 העצמים, ורק
// שליש מהם נראים ורובם עומדים: ‎0.55 מ"ש לפריים (‎3 במחשב חלש). כאן, באותה תוצאה:
//  · עצם נראה — מחושב רק אם המיקום/הסיבוב/הגודל שלו (או המטריצה שלו, כש-matrixAutoUpdate כבוי), האב שלו או מי שמעליו השתנו.
//  · עצם מוסתר עם ילדים — מתעדכן בעצמו (מי שקורא את המטריצה שלו מקבל אותה מעודכנת), והילדים מחכים עד שהוא נראה.
//  · עצם מוסתר בלי ילדים — מחכה עד שהוא נראה. בפעם הראשונה הכול מתעדכן, גם המוסתר.
//  · מי שהופך לנראה ב-scene.onBeforeRender (רמות פירוט, גיזום — אחרי עדכון המטריצות) מתעדכן מיד אחריו.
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

function walk(o, force) {
  let c = o.tcMw;
  const kids = o.children, n = kids.length;
  if (c === undefined) { c = o.tcMw = new Float64Array(20).fill(NaN); o.tcMwLate = false; o.tcMwParent = null; } else if (o.visible === false && n === 0) { o.tcMwLate = true; late[nLate++] = o; return; }
  if (o.tcMwLate && n === 0) { o.tcMwLate = false; force = true; }
  if (o.tcMwParent !== o.parent) { o.tcMwParent = o.parent; force = true; }
  const first = c[16] !== c[16];
  if (force || o.matrixWorldNeedsUpdate || changed(o, c)) {
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.matrixWorldAutoUpdate) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
    o.matrixWorldNeedsUpdate = false;
    keep(o, c);
    force = true;
  }
  if (n === 0) return;
  if (o.visible === false && !first) { if (force) o.tcMwLate = true; if (o.tcMwLate) late[nLate++] = o; return; }
  if (o.tcMwLate) { o.tcMwLate = false; force = true; }
  for (let i = 0; i < n; i++) { const k = kids[i]; if (k.updateMatrixWorld === base) walk(k, force); else k.updateMatrixWorld(force); }
}

export function installMatrices(scene) {
  if (scene.updateMatrixWorld !== base) return;
  scene.updateMatrixWorld = function (force) { nLate = 0; walk(this, force === true); };
  // כל המערכות עוטפות את scene.onBeforeRender זו על זו; אחרי החיצונית ביותר — מי שנהיה נראה בינתיים
  let depth = 0;
  const wrap = (f) => function (r, sc, cam, rt) {
    depth++;
    try { f.call(this, r, sc, cam, rt); } finally {
      if (--depth === 0) for (let i = 0; i < nLate; i++) { const o = late[i]; if (o.visible && o.tcMwLate) walk(o, false); }
    }
  };
  let chain = wrap(scene.onBeforeRender);
  Object.defineProperty(scene, 'onBeforeRender', { configurable: true, get: () => chain, set: (f) => { chain = wrap(f); } });
}

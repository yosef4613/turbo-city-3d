// עדכון המטריצות של הסצנה בלי לרדת לתוך מה שמוסתר (r5-cpu). three עובר בכל פריים על כל ~950 העצמים, ורק שליש מהם נראים:
// ‎4 מ"ש לפריים במחשב חלש. כאן: עצם מוסתר (visible=false) מתעדכן בעצמו — מי שקורא את המטריצה שלו מקבל אותה מעודכנת —
// אבל הילדים שלו מחכים עד שהוא נראה, ואז מתעדכנים כולם באותו פריים.
//  · פעם ראשונה — הכול מתעדכן, גם המוסתר (רשתות סטטיות שמחליפות רמת פירוט תוך כדי הציור).
//  · מי שהופך לנראה ב-scene.onBeforeRender (רמות פירוט, גיזום — אחרי עדכון המטריצות) מתעדכן מיד אחריו.
//  · עצם עם updateMatrixWorld משלו (שלד, מצלמה, world) — קורא לשלו, כמו קודם.
import * as THREE from 'three';

const base = THREE.Object3D.prototype.updateMatrixWorld;
const DONE = Symbol('mwDone'), LATE = Symbol('mwLate'); // עודכן פעם אחת · הילדים מחכים
const late = []; let nLate = 0;

function walk(o, force) {
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const kids = o.children, n = kids.length;
  if (!n) return;
  if (o.visible === false && o[DONE] === true) { if (force) o[LATE] = true; if (o[LATE]) { late[nLate++] = o; } return; }
  if (o[LATE] === true) { o[LATE] = false; force = true; }
  if (o[DONE] !== true) o[DONE] = true;
  for (let i = 0; i < n; i++) { const c = kids[i]; if (c.updateMatrixWorld === base) walk(c, force); else c.updateMatrixWorld(force); }
}

export function installMatrices(scene) {
  if (scene.updateMatrixWorld !== base) return;
  scene.updateMatrixWorld = function (force) { nLate = 0; walk(this, force === true); };
  // כל המערכות עוטפות את scene.onBeforeRender זו על זו; אחרי החיצונית ביותר — מי שנהיה נראה בינתיים
  let depth = 0;
  const wrap = (f) => function (r, sc, cam, rt) {
    depth++;
    try { f.call(this, r, sc, cam, rt); } finally {
      if (--depth === 0) for (let i = 0; i < nLate; i++) { const o = late[i]; if (o.visible && o[LATE]) walk(o, true); }
    }
  };
  let chain = wrap(scene.onBeforeRender);
  Object.defineProperty(scene, 'onBeforeRender', { configurable: true, get: () => chain, set: (f) => { chain = wrap(f); } });
}

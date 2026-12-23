// מיקומי הסצנה (r4-low-cpu): רק מה שנראה, ורק מה שזז. three עובר בכל ציור על כל ~1000 העצמים: עצם עם matrixAutoUpdate (גם כשלא
// זז) מסומן "השתנה" וגורר חישוב של כל הילדים שלו, והסצנה עצמה כזאת — כלומר הכול מחושב מחדש, כולל ~800 עצמים מוסתרים. כ-15% מזמן
// המעבד לפריים ב-low. כאן: אותה תוצאה לכל עצם נראה, בלי העבודה המיותרת.
//  · עצם מוסתר (visible = false) — לא מחושב, וגם לא מה שתחתיו; כשהוא חוזר — מחושב באותו ציור (הדגל נשמר עליו).
//    מי שקורא matrixWorld של עצם מוסתר — קודם updateWorldMatrix / updateMatrixWorld (כמו getWorldPosition).
//  · עצם שהמטריצה המקומית שלו לא השתנתה — לא גורר את הילדים.
//  · כל FULL ציורים — מעבר מלא כמו של three: רשת ביטחון למי ששינה matrix ישירות בלי matrixWorldNeedsUpdate.
// ‏?mwalk=0 — כבוי (השוואה).
import * as THREE from 'three';

const FULL = 32;
const old = new Float64Array(16);
const base = THREE.Object3D.prototype.updateMatrixWorld;

function up(o, force) {
  if (o.visible === false) { if (force) o.matrixWorldNeedsUpdate = true; return; }
  // מחלקה או עצם עם גרסה משלהם (שלד, אור, מצלמה, שורש העולם) — הגרסה שלהם
  if (o.updateMatrixWorld !== base) { o.updateMatrixWorld(force); return; }
  let dirty = o.matrixWorldNeedsUpdate || force;
  if (o.matrixAutoUpdate) {
    const e = o.matrix.elements;
    if (dirty) o.updateMatrix(); else {
      for (let i = 0; i < 16; i++) old[i] = e[i];
      o.updateMatrix();
      for (let i = 0; i < 16; i++) if (e[i] !== old[i]) { dirty = true; break; }
    }
    o.matrixWorldNeedsUpdate = false;
  }
  if (dirty) {
    if (o.matrixWorldAutoUpdate === true) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false;
  }
  const c = o.children;
  for (let i = 0, n = c.length; i < n; i++) up(c[i], dirty);
}

export function installMatrixWalk(scene) {
  let n = 0;
  // עצם שנכנס לסצנה (או עבר הורה) — חייב חישוב, גם אם הוא סטטי
  if (!THREE.Object3D.prototype.add.tcFlag) {
    const add = THREE.Object3D.prototype.add;
    const flagged = function (...a) { for (let i = 0; i < a.length; i++) if (a[i] && a[i].isObject3D) a[i].matrixWorldNeedsUpdate = true; return add.apply(this, a); };
    flagged.tcFlag = true;
    THREE.Object3D.prototype.add = flagged;
  }
  scene.updateMatrixWorld = function (force) {
    if (force || n++ % FULL === 0) { base.call(this, force); return; }
    const c = this.children;
    for (let i = 0, k = c.length; i < k; i++) up(c[i], false);
  };
}

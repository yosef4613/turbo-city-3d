// עדכון המטריצות של הסצנה בלי עבודה על מה שלא זז ועל מה שמוסתר (r5-cpu). three מחשב בכל פריים מחדש את כל ~950 העצמים, ורק
// שליש מהם נראים ורובם עומדים: ‎0.55 מ"ש לפריים (‎3 במחשב חלש). כאן, באותה תוצאה:
//  · עצם נראה — מחושב רק אם המיקום/הסיבוב/הגודל שלו (או המטריצה שלו, כש-matrixAutoUpdate כבוי), האב שלו או מי שמעליו השתנו.
//  · עצם מוסתר עם ילדים — מתעדכן בעצמו (מי שקורא את המטריצה שלו מקבל אותה מעודכנת), והילדים מחכים עד שהוא נראה.
//  · עצם מוסתר בלי ילדים — מחכה עד שהוא נראה. בפעם הראשונה הכול מתעדכן, גם המוסתר.
//  · מי שהופך לנראה ב-scene.onBeforeRender (רמות פירוט, גיזום — אחרי עדכון המטריצות) מתעדכן מיד אחריו.
//  · העיר והעולם (trust): רשת עם matrixAutoUpdate כבוי מחושבת רק כשדורשים (matrixWorldNeedsUpdate) או כשמי שמעליה זז — כמו ב-three.
//    בשאר המערכות יש מי שכותב ישר ל-matrix בלי לסמן, ושם משווים את המטריצה.
//  · עצם עם updateMatrixWorld משלו (שלד, מצלמה) — קורא לשלו, כמו קודם. ל-world יש שלו: הוא קורא ל-walkMatrices.
//  · מי שקורא ל-updateMatrixWorld בעצמו באמצע — העצם מסומן, ומחושב שוב בפריים (ב-three הכול מחושב שוב תמיד).
// העץ נשמר שטוח, במערכים רצופים (Flat): מעבר על עצמים מפוזרים בזיכרון היה רוב המחיר. נבנה מחדש כשמישהו מוסיף או מסיר עצם.
// הבדיקה: השוואה מול החישוב המקורי לכל עצם נראה, בנסיעה ובקפיצות בין שישה מקומות — 0 הבדלים.
import * as THREE from 'three';

const PO = THREE.Object3D.prototype, orig = PO.updateMatrixWorld;
let walking = false, version = 1; // version — מבנה הסצנה (כל add / remove)
const base = function updateMatrixWorld(force) { orig.call(this, force); if (!walking) this.matrixWorldNeedsUpdate = true; };
let patched = false;
function patch() {
  if (patched) return;
  patched = true;
  PO.updateMatrixWorld = base;
  for (const k of ['add', 'remove']) { const f = PO[k]; PO[k] = function (...a) { version++; return f.apply(this, a); }; }
}

const AUTO = 1, DONE = 2, LATE = 4, TRUST = 8, OWN = 16; // דגלים לכל עצם
class Flat {
  constructor(root, trust) { this.root = root; this.trust = trust; this.v = 0; this.n = 0; this.O = []; this.size(64); this.late = []; }
  size(cap) { this.cap = cap; this.par = new Int32Array(cap); this.end = new Int32Array(cap); this.flag = new Uint8Array(cap); this.chg = new Uint8Array(cap); this.row = new Float64Array(cap * 16); }
  // העץ מחדש; מה שכבר חושב (לפי העצם) עובר איתו
  build() {
    const old = new Map(); for (let i = 0; i < this.n; i++) old.set(this.O[i], i);
    const oF = this.flag, oR = this.row, oP = this.par, oO = this.O;
    let n = 0; const count = (o) => { n++; if (o === this.root || o.updateMatrixWorld === base) for (const c of o.children) count(c); }; count(this.root);
    this.size(Math.max(64, Math.ceil(n * 1.2))); this.O = new Array(n);
    let i = 0;
    const put = (o, p, trust) => {
      const k = i++, own = o !== this.root && o.updateMatrixWorld !== base;
      this.O[k] = o; this.par[k] = p;
      let f = own ? OWN : 0; if (trust) f |= TRUST;
      const w = old.get(o);
      // אותו אב — ממשיכים מהחישוב הקודם; אב אחר או עצם חדש — מחשבים
      if (w !== undefined && (p < 0 ? oP[w] < 0 : oP[w] >= 0 && oO[oP[w]] === this.O[p])) { f |= oF[w] & (DONE | LATE | AUTO); this.row.set(oR.subarray(w * 16, w * 16 + 16), k * 16); } else this.row[k * 16] = NaN;
      this.flag[k] = f;
      if (!own) for (const c of o.children) put(c, k, trust || c.name === 'city');
      this.end[k] = i;
    };
    put(this.root, -1, this.trust);
    this.n = n; this.v = version;
  }
  // העצם k השתנה מאז החישוב האחרון שלו?
  changed(o, k, auto, trust) {
    const R = this.row, r = k * 16;
    if (R[r] !== R[r]) return true;
    if (auto) {
      const p = o.position, q = o.quaternion, s = o.scale;
      return R[r] !== p.x || R[r + 1] !== p.y || R[r + 2] !== p.z || R[r + 3] !== q._x || R[r + 4] !== q._y || R[r + 5] !== q._z || R[r + 6] !== q._w || R[r + 7] !== s.x || R[r + 8] !== s.y || R[r + 9] !== s.z;
    }
    if (trust) return false;
    const m = o.matrix.elements;
    for (let i = 0; i < 16; i++) if (R[r + i] !== m[i]) return true;
    return false;
  }
  compute(o, k, auto) {
    const R = this.row, r = k * 16;
    if (auto) {
      o.updateMatrix();
      const p = o.position, q = o.quaternion, s = o.scale;
      R[r] = p.x; R[r + 1] = p.y; R[r + 2] = p.z; R[r + 3] = q._x; R[r + 4] = q._y; R[r + 5] = q._z; R[r + 6] = q._w; R[r + 7] = s.x; R[r + 8] = s.y; R[r + 9] = s.z;
    } else { const m = o.matrix.elements; for (let i = 0; i < 16; i++) R[r + i] = m[i]; }
    if (o.matrixWorldAutoUpdate) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
    o.matrixWorldNeedsUpdate = false;
  }
  // from…to בעץ השטוח; up — מי שמעל from השתנה
  walk(from, to, up) {
    const O = this.O, F = this.flag, C = this.chg, P = this.par, E = this.end;
    for (let k = from; k < to;) {
      const o = O[k], e = E[k];
      let f = F[k];
      let force = k === from ? up : C[P[k]] === 1;
      if (f & OWN) { o.updateMatrixWorld(force); k = e; continue; }
      const leaf = e === k + 1, hidden = o.visible === false && (f & DONE) !== 0;
      if (hidden && leaf) { if (!(f & LATE)) F[k] = f | LATE; this.late.push(k); k = e; continue; }
      if (leaf && (f & LATE)) { f &= ~LATE; force = true; }
      const auto = o.matrixAutoUpdate;
      if (auto !== ((f & AUTO) !== 0)) { f = auto ? f | AUTO : f & ~AUTO; force = true; }
      if (force || o.matrixWorldNeedsUpdate || this.changed(o, k, auto, (f & TRUST) !== 0)) { this.compute(o, k, auto); force = true; }
      if (hidden) { if (force) f |= LATE; F[k] = f; if (f & LATE) this.late.push(k); k = e; continue; }
      if (f & LATE) { f &= ~LATE; force = true; }
      F[k] = f | DONE; C[k] = force ? 1 : 0;
      k++;
    }
  }
  run(force) {
    if (this.v !== version) this.build();
    this.late.length = 0;
    this.walk(0, this.n, force);
  }
  // אחרי הווים של הציור: מי שהיה מוסתר ונהיה נראה
  catchUp() {
    const l = this.late, F = this.flag;
    if (this.v !== version) return; // נוסף עצם באמצע הציור — הכול יתעדכן בפריים הבא
    for (let i = 0, n = l.length; i < n; i++) { const k = l[i], o = this.O[k]; if (o.visible && (F[k] & LATE)) this.walk(k, this.end[k], false); }
  }
}

const flats = [];
const guard = (fn) => { const w = walking; walking = true; try { fn(); } finally { walking = w; } };
// לעץ שיש לו updateMatrixWorld משלו (world): אותו מעבר, במקום המקורי
export function walkMatrices(o, force) {
  if (!patched) { orig.call(o, force); return; }
  let f = flats.find((x) => x.root === o);
  if (!f) flats.push(f = new Flat(o, true));
  guard(() => f.run(force === true));
}

export function installMatrices(scene) {
  patch();
  if (scene.updateMatrixWorld !== base) return;
  const flat = new Flat(scene, false);
  flats.length = 0; flats.push(flat);
  scene.updateMatrixWorld = function (force) { guard(() => flat.run(force === true)); };
  // כל המערכות עוטפות את scene.onBeforeRender זו על זו; אחרי החיצונית ביותר — מי שנהיה נראה בינתיים
  let depth = 0;
  const wrap = (f) => function (r, sc, cam, rt) {
    depth++;
    try { f.call(this, r, sc, cam, rt); } finally { if (--depth === 0) guard(() => { for (const x of flats) x.catchUp(); }); }
  };
  let chain = wrap(scene.onBeforeRender);
  Object.defineProperty(scene, 'onBeforeRender', { configurable: true, get: () => chain, set: (f) => { chain = wrap(f); } });
}

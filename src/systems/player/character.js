// יוסף יהודה — הדמות הראשית. המידות והשלד: rig.js · הבנייה: human.js (אותו מחולל של דמויות הסיפור, ברמה צפופה יותר) ·
// הפנים: head.js · הבד: cloth_tex.js · החומר: human_mat.js. התנועה — animator.js.
// חולצה לבנה מכופתרת, מכנסיים כהים, כיפה, ציצית, זקן קצר ופאות; רשת אחת וחומר אחד = קריאת ציור אחת.
import { buildHumanSteps } from './human.js';
import { prepHumans } from './human_prep.js';

prepHumans(); // מתחיל מיד בטעינת המודול (Worker)
export { prepHumans, clothReady } from './human_prep.js';

export { DIM, LEN, BONES, PARENT, JOINT } from './rig.js';

export const YOSEF = {
  id: 'yosef', height: 1.78, age: 30,
  build: { width: 1.0, belly: 0, shoulders: 1.05 },
  skin: '#cf9d7c', hair: { style: 'short', color: '#33261c' }, brows: { thick: 0.75, color: '#1f1611' },
  beard: { style: 'short', color: '#38281b' }, eyes: '#4a3220',
  face: { jaw: 1.03, nose: 'straight', cheeks: 0.38, wrinkles: 0 },
  outfit: { top: 'shirt', shirt: '#f3f1ec', main: '#22262e', trousers: '#41444c', trim: '#2a2a2a', shoes: '#17110e' },
  accessories: ['kippah', 'peyot', 'tzitzit', 'watch'],
};

// pre — { geos, facePx } שהוכנו ב-Worker בתחילת הטעינה ('npc.all', core/main.js) למראה YOSEF כמו שהוא; בלי — הכול כאן, אותה תוצאה
export function buildCharacter(opts = {}, pre = null) {
  const o = { ...YOSEF, ...opts };
  if (typeof opts.beard === 'string') o.beard = { ...YOSEF.beard, style: opts.beard };
  if (opts.sleeves) o.outfit = { ...YOSEF.outfit, sleeves: opts.sleeves };
  if (opts.kippah === false) o.accessories = YOSEF.accessories.filter((a) => a !== 'kippah');
  const it = characterSteps(o, pre && pre.geos, pre && pre.facePx); let r; do r = it.next(); while (!r.done);
  return r.value;
}
// בחלקים (yield): החלפת בגדים באמצע המשחק (index.js · setLook). geos — הרשתות כבר נבנו ב-Worker ('npc.geo')
export function* characterSteps(o, geos = null, facePx = null) {
  const h = yield* buildHumanSteps(o, { lods: ['y'], geos, facePx, name: 'yosef-body' });
  const mesh = h.lods[0];
  mesh.name = 'yosef';
  mesh.removeFromParent();
  mesh.add(h.bones.root); // כמו תמיד: העצמות תחת הרשת
  h.setShade(0); // צל המגע של יוסף — render/contact.js
  const geo = mesh.geometry, bare = geo.userData.bare ?? geo.index.count; // userData עובר מה-Worker, drawRange לא
  const setPhones = (on) => geo.setDrawRange(0, on ? Infinity : bare);
  setPhones(false);
  return {
    mesh, bones: h.bones, skeleton: h.skeleton, material: h.material, materials: h.materials,
    triangles: bare / 3, phoneTriangles: (geo.index.count - bare) / 3, setPhones, points: h.points,
    setMouth: h.setMouth, setBlink: h.setBlink, setGaze: h.setGaze, setBrow: h.setBrow, setHand: h.setHand, setShade: h.setShade,
    dispose: h.dispose,
  };
}

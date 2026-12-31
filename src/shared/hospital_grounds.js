// מתחם בית החולים — הפיתוח שבחוץ (r9-hospital): מקור אחד לכל מי שצריך את המקומות. בלי THREE.
// קורא מכאן: העצים (world/index.js, worldload.js), הריהוט (city/street/furniture.js), הרכבים החונים (city/street/parked.js),
// הדלתות (rooms/hospital.place.js), הבניין והקרקע (city/hospital/*). הקואורדינטות — מהפינה הצפון־מערבית של הבניין (2585, 1275): x מזרחה, z דרומה.
// הכניסות: הראשית מול סוף רחוב המנגו, והמיון מימין לה (כמו בפנים: המיון ב-x=27 מימין למודיעין).
export const DOORS = { main: 77, er: 50 };              // x מקומי, על הקיר הצפוני
export const WING = { x0: 42, x1: 110, d: 36, y: 7.35, fl: 4.4 }; // אגף הכניסה: שלוש קומות בגובה הקומות שבפנים (0, 4.4, 8.8)
export const LANE = { x0: -15, x1: 104, z0: -19.4, z1: -12.6 };  // כביש הגישה, בין סוף רחוב הלימון לסוף רחוב המנגו
export const TURN = { x0: 92, x1: 111, z0: -19.4, z1: -5 };          // רחבת הסיבוב בסוף הכביש: רכב ארוך מסתובב בה בלי רוורס — לא לשים כאן כלום
export const ER = { x0: 17, x1: 59, z0: -12.6, z1: -0.4 };       // רחבת המיון
export const DROP = { x0: 64, x1: 92, z0: -12.6, z1: -9.8 };     // מפרץ ההורדה
export const LOT = { x0: -18.6, x1: -2, z0: -12.6, z1: 45, aisle: [-13.2, -7.4], bay: 2.75, from: -7, n: 18 };
export const GARDEN = { x0: 112, x1: 129.4, z0: -11, z1: 38 };
const AMB = [22, 26.6, 31.2];                             // האמבולנסים החונים, מוכנים ליציאה (פונים צפונה)
const origin = (world) => { const b = (world.buildings || []).find((q) => q.poi === 'hospital'); if (!b) return null; let x = Infinity, z = Infinity; for (const p of b.poly) { x = Math.min(x, p[0]); z = Math.min(z, p[1]); } return { x, z, b }; };
export { origin as hospitalOrigin };
/** מקומות החניה: [x, z, כיוון], מקומי */
export function lotBays() {
  const out = []; for (let i = 0; i < LOT.n; i++) { const z = LOT.from + (i + 0.5) * LOT.bay; out.push([LOT.x0 + 2.7, z, -Math.PI / 2], [LOT.x1 - 2.7, z, Math.PI / 2]); } return out;
}
/** הרכבים החונים — לרשימה של street/parked.js. האמבולנסים תמיד שם (type קבוע); בחניון — לפי השעה, ושני מקומות נכים ריקים ליד הכניסה */
export function hospitalCars(world) {
  const o = origin(world); if (!o) return [];
  return AMB.map((x) => ({ x: o.x + x, z: o.z - 6.6, heading: 0, type: 'ambulance' }))
    .concat(lotBays().filter((p, i) => i > 3 && i % 4 > 1).map(([x, z, h]) => ({ x: o.x + x, z: o.z + z, heading: h })));
}
const TREES = [ // [x, z, סוג]
  [114.6, -8.6, 'olive'], [126.6, -7.8, 'plane'], [127, 3.4, 'oak'], [114.4, 8.6, 'olive'], [127, 15.4, 'plane'], [114.6, 22.4, 'oak'], [126.6, 27.4, 'olive'], [114.8, 34.6, 'cypress'],
  [-4, 48, 'olive'], [64, 74.6, 'cypress'], [72, 74.6, 'olive'], [88, 74.6, 'olive'], [102, 74.6, 'cypress'], [97.6, -2.6, 'olive'], [109.6, -2.4, 'olive'],
];
export function addHospitalTrees(world) {
  if (!world || world.hospitalTrees || !world.props || !Array.isArray(world.props.trees) || world.props.trees.length < 1000) return world; // עולם קטן של בדיקות — בלי
  const o = origin(world); if (!o) return world;
  for (const [x, z, t] of TREES) world.props.trees.push([o.x + x, o.z + z, t]);
  world.hospitalTrees = TREES.length; return world;
}
/** ריהוט: [סוג, x, z, פונה x, פונה z] — כמו SPOTS של street/furniture.js */
export function hospitalFurniture(world) {
  const o = origin(world); if (!o) return [];
  return [
    ['bench', 113.2, 1.6, 1, 0], ['bench', 113.2, 15.6, 1, 0], ['bench', 128.2, 9.4, -1, 0], ['bench', 128.2, 21.6, -1, 0], ['binCity', 113.2, 3.6, 1, 0], ['binCity', 128.2, 11.6, -1, 0],
    ['bench', 66.6, -3, 0, -1], ['bench', 87.6, -3, 0, -1], ['planterLong', 63.6, -2.6, 0, -1], ['planterLong', 91, -2.6, 0, -1], ['binCity', 69, -2.6, 0, -1], ['recycle', 94.4, -2.6, 0, -1],
    ['bikes', 101, -3, 0, -1], ['bikes', 104.4, -3, 0, -1], ['bollard', 68, -9.2, 0, -1], ['bollard', 71.6, -9.2, 0, -1], ['bollard', 82.4, -9.2, 0, -1], ['bollard', 86, -9.2, 0, -1],
  ].map(([k, x, z, fx, fz]) => [k, o.x + x, o.z + z, fx, fz]);
}
/** האנשים בחוץ: גברים וילדים בלבד. x, z מקומי; h — כיוון; walk — מסלול */
export const PEOPLE = [
  { kind: 'old', x: 113.35, z: 1.2, h: Math.PI / 2, sit: 1, from: 9, to: 19 }, { kind: 'kid', x: 113.35, z: 2.1, h: Math.PI / 2, sit: 1, from: 9, to: 19 },
  { kind: 'kid', x: 121.4, z: 27.2, h: 0.4, pose: 4, from: 9, to: 19 },  { kind: 'man', x: 117.4, z: 27.6, h: 1.4, from: 9, to: 19 },
  { kind: 'man', x: 28.9, z: -3.2, h: 2.2, from: 0, to: 24 },
  { kind: 'man', x: 87.3, z: -3.2, h: 0, sit: 1, from: 8, to: 22 }, { kind: 'old', x: 0, z: 0, h: 0, v: 0.6, from: 9, to: 19, walk: [[121, -8], [120.6, 6], [121.4, 20], [120.8, 34]] },
  { kind: 'man', x: 0, z: 0, h: 0, v: 1.25, from: 7, to: 22, walk: [[70, -5.4], [58, -14], [2, -11.4], [-0.8, -3], [-0.8, 26]], at: 20 },
];

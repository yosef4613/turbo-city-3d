// הפיתוח סביב הקניון (בקשת הבעלים 23.12): תכנון טהור — שביל מהרחוב ומהחניה לכל אחת מארבע הדלתות, ערוגות, עצים, ספסלים, תאורה,
// אופניים ועמוד שילוט ליד הרחוב. משותף ל-world (העצים — addMallTrees, מתווספים לנתונים בטעינה) ול-city (mall/grounds.js — הגאומטריה,
// street/furniture.js — הריהוט). בלי three.
// הצירים של כל צד: u — לאורך הקיר, o — מהקיר החוצה (מ'); הדלת ב-u = 0.
// נשאר פנוי: פתח הדלת והחופה (|u| < 7.5 עד o = 6), המקומות של המשימות ליד הדלת הצפונית, עמוד המוניות, תחנת הרכבת בדרום, והמדרכה.
const F = (s, u, o) => [s.x + s.ux * u + s.nx * o, s.z + s.uz * u + s.nz * o];

/** ארבעת הצדדים: {id, x, z (אמצע הקיר), n (החוצה), u, L} — id לפי הכיוון: n, e, s, w */
export function mallSides(b) {
  const P = b.poly, c = P.reduce((q, p) => [q[0] + p[0] / P.length, q[1] + p[1] / P.length], [0, 0]);
  return P.map((a, i) => {
    const e = P[(i + 1) % P.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]), x = (a[0] + e[0]) / 2, z = (a[1] + e[1]) / 2;
    let nx = -(e[1] - a[1]) / L, nz = (e[0] - a[0]) / L; if ((x - c[0]) * nx + (z - c[1]) * nz < 0) { nx = -nx; nz = -nz; }
    return { id: Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 'e' : 'w') : nz > 0 ? 's' : 'n', x, z, nx, nz, ux: -nz, uz: nx, L };
  });
}
// כל צד: path — [u, o0, o1, רוחב]; walk — שבילים לאורך הקיר [u0, u1, o, רוחב]; plots — [u, o, אורך u, רוחב o, גוון]; trees — [u, o, מין];
// lamps — [u, o]; items — ריהוט [סוג, u, o, פונה: 1 החוצה, ‎-1 לקיר, 2 / ‎-2 לאורך u]; totem — [u, o, גודל]
const DEF = {
  n: {
    depth: 30, path: [[0, 1.6, 30.4, 9], [-66, 9.4, 30.4, 3.4], [66, 9.4, 30.4, 3.4]], walk: [[-67.7, -4.5, 7.7, 3.4], [4.5, 67.7, 7.7, 3.4]],
    plots: [[-8.8, 13.2, 2.8, 6.4, 0], [8.8, 13.2, 2.8, 6.4, 0], [-8.8, 21.8, 2.8, 6.4, 1], [8.8, 21.8, 2.8, 6.4, 1], [-22, 18, 14, 6, 2], [28, 18, 12, 6, 2], [-39, 18, 14, 6, 3], [44, 18, 14, 6, 3], [-55.5, 18, 12, 6, 0], [59, 18, 8, 6, 0]],
    trees: [[-8.8, 12, 'palm'], [8.8, 12, 'palm'], [-8.8, 20.6, 'palm'], [8.8, 20.6, 'palm'], [-26, 18, 'plane'], [-17.5, 18, 'olive'], [30, 18, 'plane'], [-39, 18, 'plane'], [44, 18, 'plane'], [-56, 18, 'plane'], [59, 18, 'olive']],
    lamps: [[-5.4, 7.2], [5.4, 7.2], [-5.4, 17.5], [5.4, 17.5], [-5.4, 27], [5.4, 27], [-31, 11.2], [36, 11.2], [-62, 11.2], [63, 11.2]],
    items: [['bench', -22, 13.2, -1], ['bench', 28, 13.2, -1], ['bench', -39, 13.2, -1], ['bench', 44, 13.2, -1], ['bench', -22, 22.8, 1], ['bench', 28, 22.8, 1], ['binCity', -19.6, 13.2, -1], ['binCity', 25.8, 13.2, -1],
      ['bikes', -19.5, 4.2, 1], ['bikes', -23, 4.2, 1], ['bikes', -26.5, 4.2, 1], ['bikes', 27, 4.2, 1], ['bikes', 30.5, 4.2, 1]],
    totem: [-12.4, 27.2, 1],
  },
  e: {
    depth: 11, path: [[0, 0.3, 11.4, 7]], walk: [], plots: [[-15.6, 5.2, 9, 1.9, 1], [14, 6.6, 12, 1.9, 1], [-31, 6.6, 12, 1.9, 2], [31, 6.6, 12, 1.9, 2]],
    trees: [[-17.6, 5.2, 'olive'], [17.6, 6.6, 'olive'], [-31, 6.6, 'olive'], [31, 6.6, 'olive']], lamps: [[-4.4, 8.4], [4.4, 8.4], [-22.6, 6.6], [22.6, 6.6]],
    items: [['bench', -21.8, 3, 1], ['bench', 21.8, 3, 1], ['bikes', -24.6, 7, 1], ['bikes', 24.6, 7, 1], ['binCity', 9.2, 3.4, 1]], totem: [-10.6, 9.2, 0.62],
  },
  w: {
    depth: 11, path: [[0, 0.3, 11.4, 7]], walk: [], plots: [[-20, 6.8, 9, 1.9, 0], [20, 6.8, 9, 1.9, 0], [-35, 6.6, 10, 1.9, 3], [35, 6.6, 10, 1.9, 3]],
    trees: [[-22, 6.8, 'olive'], [22, 6.8, 'olive'], [-35, 6.6, 'olive'], [35, 6.6, 'olive']], lamps: [[-4.4, 9], [4.4, 9], [-27.4, 6.8], [27.4, 6.8]],
    items: [['bench', -26.4, 3, 1], ['bench', 26.4, 3, 1], ['bikes', 9.4, 8.2, 1], ['bikes', 12.8, 8.2, 1], ['binCity', 7, 8.2, 1]], totem: [-10.4, 9.4, 0.62],
  },
  s: {
    depth: 31, path: [[0, 0.3, 31.4, 8]], walk: [[4, 66, 4.6, 3]],
    plots: [[16, 25.5, 14, 4, 2], [34, 25.5, 14, 4, 0], [52, 25.5, 12, 4, 3], [7, 24, 2.4, 6, 1], [-7, 24, 2.4, 6, 1]],
    trees: [[20, 25.8, 'plane'], [34, 25.8, 'olive'], [52, 25.8, 'plane']], lamps: [[-5, 7], [5, 7], [-5, 18.4], [5, 18.4], [5, 29], [-5, 29], [25, 25.5], [43, 25.5]],
    items: [['bench', 13, 21.6, -1], ['bench', 34, 21.6, -1], ['bench', 52, 21.6, -1], ['bikes', 12, 3.2, 1], ['bikes', 15.5, 3.2, 1], ['bikes', -11, 3.2, 1], ['binCity', 9.4, 3.2, 1], ['binCity', 31.6, 21.6, -1]], totem: [9.8, 28.6, 0.8],
  },
};
export function planMall(world) {
  const b = (world.buildings || []).find((q) => q.style === 'mall' && q.poly && q.poly.length === 4);
  if (!b) return null;
  return mallSides(b).map((s) => ({ ...s, ...DEF[s.id], at: (u, o) => F(s, u, o) }));
}
/** העצים של הרחבה — לנתונים שנטענו (לא לקובץ). פעם אחת */
export function addMallTrees(world) {
  if (!world || world.mallTrees || !world.props || !Array.isArray(world.props.trees) || world.props.trees.length < 1000) return world; // עולם קטן של בדיקות — בלי
  const plan = planMall(world); if (!plan) return world;
  world.mallTrees = 0;
  for (const s of plan) for (const [u, o, type] of s.trees) { const p = s.at(u, o); world.props.trees.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, type]); world.mallTrees++; }
  return world;
}
/** הריהוט: [סוג, x, z, פונה x, פונה z] — כמו SPOTS של street/furniture.js */
export function mallFurniture(world) {
  const out = [];
  for (const s of planMall(world) || []) for (const [k, u, o, f] of s.items) { const p = s.at(u, o), a = Math.abs(f) === 2, q = Math.sign(f); out.push([k, p[0], p[1], q * (a ? s.ux : s.nx), q * (a ? s.uz : s.nz)]); }
  return out;
}

// בסיס הגבעה (r9-base, מכונה 181) — המקום והפריסה, בלי three ובלי DOM: השטח (terrain.js, גם ב-Worker), העולם, המפה, ה-GPS,
// הציור (systems/airbase) והבדיקות קוראים מכאן. data/world לא משתנה: applyBase(world) רץ בטעינה.
// הצירים: X מזרחה, Z דרומה. הבסיס ממערב ל"דרך החורש" (כביש 2, x≈1500); המסלול מצפון, לאורך z = -35.
const PI = Math.PI, box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export const BASE = { id: 'hill_base', name: 'בסיס הגבעה', y: 7.4, x0: 1030, x1: 1484, z0: -72, z1: 430, cx: 1262, cz: 150 };
export const RUNWAY = { x0: 1070, x1: 2090, z: -35, w: 30, len: 1020 };
export const GATE = { x: 1484, z: 232, half: 5.2, road: 1512 };            // השער: מזרחה, אל דרך החורש
export const FLOORS = { // סלול (בטון / אספלט): [מזהה, x0, z0, x1, z1, גוון]
  runway: [1070, -50, 2090, -20], linkW: [1086, -20, 1104, 12], linkE: [1392, -20, 1410, 12], apron: [1082, 12, 1414, 76.4],
  street: [1050, 227, 1484, 237], north: [1238, 74, 1248, 227], west: [1196, 74, 1204, 227], east: [1440, 74, 1450, 227], cross: [1204, 118, 1440, 126], square: [1290, 138, 1366, 206], motor: [1056, 124, 1196, 220], heli: [1300, 14, 1412, 72],
};
export const HANGARS = [1118, 1164, 1210].map((x, i) => ({ id: 'hangar' + (i + 1), n: i + 1, x, z: 92, w: 27, d: 32, h: 9.4 })); // החזית צפונה (z = 76), אל הרחבה
export const TOWER = { x: 1428, z: 92, h: 23 };
export const HELI = { x: 1326, z: 42, r: 10, shelter: { x: 1366, z: 88, w: 30, d: 22, h: 8 } };
export const RADAR = { x: 1466, z: 30, h: 9 };
export const MESS = { x: 1406, z: 152, w: 30, d: 18, h: 5.2 };
export const HQ = { x: 1406, z: 192, w: 30, d: 18, h: 8.2 };
export const QUARTERS = [[1268, 146], [1268, 172], [1268, 198]].map(([x, z]) => ({ x, z, w: 18, d: 12, h: 6.4 }));
export const SQUARE = { x: 1328, z: 172 };
export const TANKS = { x0: 1062, x1: 1190, z: 140, d: 14, n: 7 };            // סככת הטנקים, הפתח דרומה
export const PIT = { x0: 1204, z0: 252, x1: 1474, z1: 422 };               // מסלול המכשולים
export const RANGE = { x0: 1036, z0: 252, x1: 1192, z1: 422, line: 1180 };  // המטווח: יורים מערבה, אל צלע הגבעה

/** איפה כל כלי מחכה */
export const PARK = {
  jet: { x: 1150, z: 44, h: 0 }, jet2: { x: 1118, z: 96, h: 0 }, jet3: { x: 1164, z: 96, h: 0 }, jet4: { x: 1210, z: 96, h: 0 }, heli: { x: 1326, z: 42, h: 0 },
  tank: { x: 1150, z: 176, h: PI }, apc: { x: 1128, z: 176, h: PI }, truck: { x: 1108, z: 176, h: PI }, jeep: { x: 1090, z: 176, h: PI },
};

// ---------- השטח: משטח ישר, ומעבר אל השטח הטבעי ----------
const Y = BASE.y, B1 = [BASE.x0, BASE.z0, BASE.x1, BASE.z1], B2 = [BASE.x0, BASE.z0, 2112, 2];
const out = (q, x, z) => { const dx = x < q[0] ? q[0] - x : x > q[2] ? x - q[2] : 0, dz = z < q[1] ? q[1] - z : z > q[3] ? z - q[3] : 0; return Math.sqrt(dx * dx + dz * dz); };
export const LAND = { x0: BASE.x0 - 40, x1: 2140, z0: BASE.z0 - 28, z1: BASE.z1 + 28 };
// סוללות העפר של מסלול המכשולים והמטווח: [x, z, חצי אורך, חצי רוחב, גובה, ראש שטוח 0..1]. פעמון cos² בכל ציר, ובלי מדרגות
export const MOUNDS = [
  [1268, 275, 7, 13, 1.25, 0], [1285, 275, 7, 13, 1.45, 0], [1302, 275, 7, 13, 1.25, 0], [1358, 275, 24, 14, 3.4, 0.42], [1408, 275, 8, 13, 1.6, 0],   // שורה ראשונה, מזרחה: שלוש גבשושיות, רמפה, קפיצה
  [1398, 330, 27, 21, 6.2, 0.12], [1346, 330, 6.5, 14, -1.5, 0], [1328, 330, 6.5, 14, -1.5, 0], [1276, 314, 34, 11, 2.7, 0.3],                          // שורה שנייה, מערבה: הדיונה, שתי תעלות, מדרון צד
  [1262, 385, 9, 14, 2.1, 0.1], [1287, 385, 10, 14, 2.9, 0.15], [1408, 385, 19, 15, 4.4, 0.2],                                                    // שורה שלישית, מזרחה: שתי סוללות, סלאלום, הגבעה האחרונה
  [1041, 337, 11, 88, 4.6, 0.25],                                                                                                              // המטווח: הסוללה שמאחורי המטרות
];
const bell = (d, r, flat) => { let t = Math.abs(d) / r; if (t >= 1) return 0; t = t <= flat ? 0 : (t - flat) / (1 - flat); const c = Math.cos(t * PI / 2); return c * c; };
export const mound = (x, z) => { if (z < 246 || z > 428 || x < 1028 || x > 1478) return 0; let h = 0; for (let i = 0; i < MOUNDS.length; i++) { const m = MOUNDS[i], a = bell(x - m[0], m[2], m[5]); if (a > 0) h += m[4] * a * bell(z - m[1], m[3], m[5]); } return h; };
/** בתוך שטח העפר (מסלול המכשולים והמטווח): הקרקע מצוירת ברשת צפופה של הבסיס, והאריח של השטח שוקע מתחתיה */
export const inDirt = (x, z, pad = 0) => z > PIT.z0 - pad && z < PIT.z1 + pad && ((x > PIT.x0 - pad && x < PIT.x1 + pad) || (x > RANGE.x0 - pad && x < RANGE.x1 + pad));
/** הגובה בבסיס. h — הטבעי */
export function baseLand(x, z, h) {
  const d = Math.min(out(B1, x, z), out(B2, x, z)), b = x > BASE.x1 && z > 2 ? 14 : x < BASE.x0 ? 38 : 26;
  if (d >= b) return h;
  const m = mound(x, z); if (d <= 0) return Y + m;
  let t = d / b; t = t * t * (3 - 2 * t); return Y + (h - Y) * t + m;
}
export const inBase = (x, z, pad = 0) => out(B1, x, z) <= pad || out(B2, x, z) <= pad;
/** סלול בנקודה? */
export const onFloor = (x, z) => { for (const k in FLOORS) { const q = FLOORS[k]; if (x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3]) return true; } return false; };
export const basePoi = () => ({ id: BASE.id, kind: 'place', name: BASE.name, x: GATE.x + 7, z: GATE.z, heading: 1.5 * PI, radius: 30, building: null });
export const baseKeepOut = () => [box(BASE.x0 - 3, -3, BASE.x1 + 3, BASE.z1 + 3), box(BASE.x1, -3, 2104, 6), box(GATE.x, GATE.z - 9, GATE.road + 3, GATE.z + 9)];
/** מחיל על נתוני העולם שנטענו: עצים, פנסים ומכוניות יוצאים מהשטח, והמקום נכנס למפה */
export function applyBase(world) {
  if (!world || world.base || !world.north) return world;
  const open = (x, z) => !inBase(x, z, 4) && !(x > GATE.x - 1 && x < GATE.road + 14 && Math.abs(z - GATE.z) < 9), p = world.props || {}, s = world.spawns || {};
  for (const k of ['trees', 'lamps']) if (Array.isArray(p[k])) p[k] = p[k].filter((q) => open(q[0], q[1]) || (k === 'lamps' && q[0] > BASE.x1));
  if (Array.isArray(s.parked)) s.parked = s.parked.filter((q) => open(q.x, q.z));
  if (Array.isArray(world.poi) && !world.poi.some((q) => q.id === BASE.id)) world.poi.push(basePoi());
  if (Array.isArray(world.areas)) { // קרקע: מדשאה במקום שדות, והסלול — גם למפה
    world.areas.push({ id: 'hill_base', kind: 'infield', name: BASE.name, poly: box(BASE.x0 - 6, 0.5, BASE.x1, BASE.z1) }, { id: 'hill_gate', kind: 'infield', name: BASE.name, poly: box(BASE.x1, GATE.z - 16, GATE.road - 3, GATE.z + 16) });
    for (const k in FLOORS) { const q = FLOORS[k]; world.areas.push({ id: 'hill_' + k, kind: 'hill', name: BASE.name, poly: box(q[0], q[1], q[2], q[3]) }); }
  }
  if (Array.isArray(p.trees)) for (const t of baseTrees()) p.trees.push(t);
  world.base = { id: BASE.id }; return world;
}
/** עצים בתוך הבסיס (במופעים של עצי העיר): שדרה לאורך הרחוב, שורה מול דרך החורש, ופינות צל בין המבנים */
export function baseTrees() {
  const T = [], K = ['cypress', 'oak', 'olive', 'cypress', 'pine']; let i = 0; const row = (x0, z0, x1, z1, gap, ks = K) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / gap); for (let j = 0; j <= n; j++) { const t = n ? j / n : 0, w = ((i * 37) % 11) / 11 - 0.5; T.push([+(x0 + (x1 - x0) * t + w * 1.4).toFixed(1), +(z0 + (z1 - z0) * t - w * 1.4).toFixed(1), ks[i++ % ks.length], 'planted']); } };
  row(1477, 108, 1477, 212, 9); row(1477, 258, 1477, 420, 11, ['cypress', 'cypress', 'olive']); row(1270, 220.5, 1428, 220.5, 15, ['cypress', 'olive']); row(1040, 40, 1040, 212, 12); for (const z of [143, 161, 183, 201]) row(1427, z, 1429, z, 9, ['cypress']);
  for (const x of [1141, 1187]) row(x, 86, x, 104, 9, ['cypress']); for (const z of [159, 185]) row(1262, z, 1276, z, 14, ['olive']); row(1216, 134, 1216, 214, 16, ['oak', 'olive']); for (const z of [142, 163, 181, 203]) row(1383, z, 1385, z, 9, [z % 2 ? 'olive' : 'cypress']); return T;
}
/** GPS: הכביש שליד השער, השער, הרחוב הראשי, היעד. null — היעד מחוץ לבסיס */
export function baseWay(p, t) {
  if (!inBase(t.x, t.z)) return null; const tail = [[GATE.x - 4, GATE.z], [Math.min(1445, Math.max(1200, t.x)), GATE.z], [t.x, t.z]];
  return inBase(p.x, p.z) ? { tail: [[t.x, t.z]] } : { via: { x: GATE.road, z: GATE.z }, tail };
}

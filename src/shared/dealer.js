// סוכנות הרכב (r7-dealer) — הפריסה המשותפת, בלי three: נתוני העולם (applyDealer), החוץ, הפנים, הקנייה והבדיקות קוראים מכאן.
// המקום: שדרות הנהר, על הדרך מהמוסך הישן אל המרכז. שני בתי דירות סתמיים (653, 654) הפכו לאולם ולבניין השירות שלידו; המזהים נשמרים.
//
// צירים מקומיים, אותם צירים בחוץ ובפנים: (0,0) — אמצע הדלת על קו הזכוכית. x — ימינה כשמסתכלים פנימה, d — פנימה (שלילי: המגרש, עד המדרכה).
// בפנים (ערכת החדרים) z = -d.
const ROAD = [1590.7, 2362.4], U = [0.898, -0.44], V = [0.44, 0.898]; // נקודה על ציר השדרה, לאורכה, ומהכביש אל המגרש
export const DOOR_V = 41;                                             // מ' מציר הכביש אל קו הזכוכית
const O = [ROAD[0] - U[0] * 24 + V[0] * DOOR_V, ROAD[1] - U[1] * 24 + V[1] * DOOR_V];

export const DEALER = {
  id: 'car_dealer', name: 'סוכנות הרכב', brand: 'dealer', O,
  ids: { hall: 654, annex: 653 },
  hall: { x0: -18, x1: 18, d: 22, h: 7.4 },
  annex: { x0: 18.2, x1: 26, d0: 3, d1: 20, h: 4.6 },      // הסדנה והמשרדים, ימינה מהאולם
  bay: { x0: -27.4, x1: -18.6, d0: 1, d1: 13.5, h: 4.3 },  // סככת המסירה, שמאלה מהאולם
  lot: { x0: -28, x1: 27, d0: -29.3, d1: 23 },             // המגרש עד המדרכה
  drive: { x: -13.5, half: 4.2 },                          // הכניסה מהשדרה: מול הרחוב שמגיע לצומת, בין שני מעברי החצייה
  deep: 12.5,                                              // עומק האולם שמצויר בחוץ, מאחורי הזכוכית
  bayDoor: 10.8,                                           // הדלת הצדדית (d), מהאולם אל סככת המסירה
  apron: -7.4, aisle: -14.6,                               // רחבת הולכי הרגל עד apron, מעבר הרכבים עד aisle
};
/** (x, d) → [X, Z] בעולם */
export const toWorld = (x, d) => [O[0] - U[0] * x + V[0] * d, O[1] - U[1] * x + V[1] * d];
/** [X, Z] → [x, d] */
export const toLocal = (X, Z) => { const a = X - O[0], b = Z - O[1]; return [-(a * U[0] + b * U[1]), a * V[0] + b * V[1]]; };
/** כיוון מקומי (yaw כמו בערכת החדרים: 0 — פנימה, PI/2 — ימינה) → heading של העולם (0 צפון, עם כיוון השעון) */
export const headingOf = (yaw) => { const dx = Math.sin(yaw), dd = Math.cos(yaw), X = -U[0] * dx + V[0] * dd, Z = -U[1] * dx + V[1] * dd; let h = Math.atan2(X, -Z); if (h < 0) h += Math.PI * 2; return h; };
/** רצפת האולם (גובה עולם): מעל הקרקע בכל השטח שרואים. gh(x, z) — גובה הקרקע */
export function floorY(gh) { let y = -1e9; for (const x of [DEALER.hall.x0, 0, DEALER.hall.x1]) for (const d of [0, 6, DEALER.deep]) y = Math.max(y, gh(...toWorld(x, d))); return y + 0.04; }
export const inLot = (X, Z, pad = 0) => { const [x, d] = toLocal(X, Z), L = DEALER.lot; return x > L.x0 - pad && x < L.x1 + pad && d > L.d0 - pad && d < L.d1 + pad; };

// ---------- הרכבים שבחוץ ----------
const PI = Math.PI;
// במגרש: [x, d, yaw, דגם בקטלוג, צבע]. עומדים בשורות, החזית אל השדרה. הדגמים — אלה שכבר נבנים לרחובות (street/parked_data.js), בלי דגם נוסף בזיכרון
const ROW1 = -26, ROW2 = -18.6, STEP = 3.15;
const row = (d, x0, list) => list.map(([type, color], i) => ({ x: x0 + i * STEP, d, yaw: PI, type, color }));
/** השורות: משני צידי הכניסה */
export const LOT_ROWS = [
  row(ROW1, -26.2, [['suv', '#F1F1EE'], ['minivan', '#2F7FD1'], ['crossover', '#C8312B']]),
  row(ROW1, -5.2, [['sedan', '#AEB4BA'], ['hatch', '#F5B700'], ['polo', '#2F7FD1'], ['micro', '#C8312B'], ['polo', '#F1F1EE'], ['ev', '#2F7FD1'], ['crossover', '#AEB4BA'], ['jeep', '#1F8A70'], ['sport', '#C8312B'], ['pickup', '#6E1F2B']]),
  row(ROW2, -26.2, [['luxury', '#4A4F55'], ['sedan', '#C8312B'], ['hatch', '#2AA6B8']]),
  row(ROW2, 11.6, [['workpickup', '#F1F1EE'], ['crossover', '#1F8A70'], ['ev', '#F1F1EE'], ['minivan', '#AEB4BA'], ['suv', '#15181C']]),
];
export const LOT_CARS = LOT_ROWS.flat();
/** חניית לקוחות: חמישה מקומות מול הדלת, שנכנסים אליהם מהמעבר */
export const GUEST = [0, 1, 2, 3, 4].map((i) => ({ x: -6.2 + i * 3.4, d: ROW2, yaw: PI }));
/** כאן מחכה הרכב שנקנה: הסככה, ואחריה הרחבה שלידה. החזית אל היציאה */
export const PICKUP = [{ x: -21, d: 6.2, yaw: PI }, { x: -25, d: 6.2, yaw: PI }, { x: -22, d: -10.6, yaw: PI / 2 }, { x: -4, d: -10.6, yaw: -PI / 2 }, { x: 6, d: -10.6, yaw: -PI / 2 }, { x: 16, d: -10.6, yaw: -PI / 2 }];

// ---------- התצוגה באולם ----------
// המקומות: at [x, z, yaw] בצירי הפנים. window — חלון הראווה (רואים אותו מהרחוב), hero — הבמה המסתובבת, family — המשפחתיים, lux — יוקרה וספורט, bike — דו־גלגליים
export const SPOTS = [
  { id: 'w1', zone: 'window', at: [-14.2, -4.3, PI - 0.55] }, { id: 'w2', zone: 'window', at: [-7.6, -4.3, PI - 0.55] },
  { id: 'w3', zone: 'window', at: [7.6, -4.3, PI + 0.55] }, { id: 'w4', zone: 'window', at: [14.2, -4.3, PI + 0.55] },
  { id: 'hero', zone: 'hero', at: [0, -11.6, PI + 0.6] },
  { id: 'f1', zone: 'family', at: [-8.6, -11.4, PI - 0.9] },
  { id: 'l1', zone: 'lux', at: [8.4, -12.6, PI + 0.95] }, { id: 'l2', zone: 'lux', at: [14.4, -11.4, PI + 0.35] }, { id: 'l3', zone: 'lux', at: [13.2, -18.6, PI + 1.25] },
  { id: 'b1', zone: 'bike', at: [-16.4, -15.7, PI / 2 + 0.35] }, { id: 'b2', zone: 'bike', at: [-16.4, -17.4, PI / 2 + 0.35] }, { id: 'b3', zone: 'bike', at: [-16.3, -19.2, PI / 2 + 0.35] },
];
// ארבע תצוגות שמתחלפות כל יום במשחק: [דגם, צבע] לכל מקום. ארבעת הראשונים — חלון הראווה, גם בחוץ
const W4 = (a, b, c, d) => [a, b, c, d];
export const WINDOW = [
  W4(['hatch', '#E0A020'], ['crossover', '#AEB4BA'], ['ev', '#2F7FD1'], ['suv', '#F1F1EE']),
  W4(['polo', '#C8312B'], ['minivan', '#2F7FD1'], ['crossover', '#AEB4BA'], ['jeep', '#1F8A70']),
  W4(['ev', '#2F7FD1'], ['suv', '#F1F1EE'], ['hatch', '#E0A020'], ['pickup', '#6E1F2B']),
  W4(['minivan', '#2F7FD1'], ['jeep', '#1F8A70'], ['polo', '#C8312B'], ['crossover', '#AEB4BA']),
];
const REST = [
  [['comet', '#4fb8e6'], ['wagon', '#6E1F2B'], ['luxury', '#23272C'], ['sport', '#C8312B'], ['gt', '#8a949c'], ['bicycle', '#2AA6B8'], ['scooter', '#C8312B'], ['motorbike', '#2F7FD1']],
  [['cabrio', '#6E1F2B'], ['evhatch', '#2AA6B8'], ['wedge', '#ff6d10'], ['exec', '#4A4F55'], ['roadster', '#1F8A70'], ['bicycle', '#C8312B'], ['scooter', '#F1E3C0'], ['atv', '#C8312B']],
  [['superv8', '#C4161C'], ['midsuv', '#2F4A3E'], ['limo', '#15181C'], ['muscle', '#F5B700'], ['coupesuv', '#2F7FD1'], ['bicycle', '#F5B700'], ['scooter', '#2F7FD1'], ['motorbike', '#C8312B']],
  [['midengine', '#E06A1A'], ['liftback', '#2F7FD1'], ['grandcoupe', '#1C2A40'], ['rearsport', '#E3B21C'], ['sportsedan', '#1F8A70'], ['bicycle', '#1F8A70'], ['scooter', '#4A4F55'], ['atv', '#F5B700']],
];
export const LINEUPS = WINDOW.length;
/** התצוגה של היום n (מספר היום במשחק): [{...SPOTS, type, color}] */
export function lineup(day) {
  const n = ((Math.floor(day) || 0) % LINEUPS + LINEUPS) % LINEUPS, L = [...WINDOW[n], ...REST[n]];
  return SPOTS.map((s, i) => ({ ...s, type: L[i][0], color: L[i][1] }));
}

// ---------- העולם ----------
const R1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const rect = (x0, x1, d0, d1) => [toWorld(x0, d0), toWorld(x1, d0), toWorld(x1, d1), toWorld(x0, d1)].map(R1);
/** הדלת: הנקודה על הקיר והכיוון החוצה */
export const doorAt = () => { const w = toWorld(0, 0), p = toWorld(0, -2.2); return { x: p[0], z: p[1], heading: headingOf(0), wx: w[0], wz: w[1], nx: -V[0], nz: -V[1] }; };

/** מחיל את המגרש על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי) — כמו בית הכנסת: בזמן ריצה, ולא בקובצי data/world */
export function applyDealer(world) {
  const B = world && world.buildings, D = DEALER; if (!Array.isArray(B) || !B[D.ids.hall] || B[D.ids.hall].id !== D.ids.hall || !Array.isArray(world.areas)) return world;
  if (world.areas.some((a) => a.id === 'dealer_lot')) return world;
  const set = (id, poly, h) => { Object.assign(B[id], { poly, h, floors: 1, style: 'dealer', use: 'landmark' }); delete B[id].brand; };
  set(D.ids.hall, rect(D.hall.x0, D.hall.x1, 0, D.hall.d), D.hall.h); B[D.ids.hall].poi = D.id;
  set(D.ids.annex, rect(D.annex.x0, D.annex.x1, D.annex.d0, D.annex.d1), D.annex.h);
  const L = D.lot; world.areas.push({ id: 'dealer_lot', kind: 'dealer', name: D.name, poly: rect(L.x0, L.x1, L.d0, L.d1) });
  // עצים ופנסים יוצאים מהמגרש, ומהמדרכה שמול הכניסה לרכב
  const open = (q) => { const [x, d] = toLocal(q[0], q[1]); return !inLot(q[0], q[1], 1.2) && !(Math.abs(x - D.drive.x) < D.drive.half + 2.2 && d < L.d0 + 1 && d > L.d0 - 6); }, pr = world.props || (world.props = {});
  if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter(open);
  if (Array.isArray(pr.lamps)) pr.lamps = pr.lamps.filter(open);
  if (world.spawns && Array.isArray(world.spawns.parked)) world.spawns.parked = world.spawns.parked.filter((p) => !inLot(p.x, p.z, 1));
  const p = R1(toWorld(0, -10.8));
  world.poi = (world.poi || []).filter((q) => q.id !== D.id);
  world.poi.push({ id: D.id, kind: 'place', name: D.name, x: p[0], z: p[1], heading: Math.round(headingOf(0) * 1000) / 1000, building: D.ids.hall, edge: 209 });
  return world;
}

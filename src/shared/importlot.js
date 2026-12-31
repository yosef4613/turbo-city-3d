// מגרש היבוא (r9-import) — הפריסה המשותפת, בלי three: הקרקע (terrain.js), העולם, הבנייה (city/importyard.js), מה שזז (port/imports.js),
// העבודות (missions/jobs/port.js) והקנייה. השדה שבין חצר המכולות המזרחית למסילה. מטרים, heading 0 = צפון.
export const LOT = { x0: 1390, x1: 1446, z0: 2856, z1: 3066, y: 2.67 };       // y — פני האספלט (קרקע 2.6 ועוד 7 ס"מ)
import { applyHeavy } from './importheavy.js'; // המסחריות, המשאיות והאוטובוסים (r9-import-heavy)
/** (r9-import3) ההרחבה מערבה, על הבטון הריק של חצר המכולות (הערימות נגמרות ב-x 1370). נגמרת לפני השער מהרציף ולפני רחבת מלגזת הרכבת */
export const WEST = { x0: 1371.6, x1: LOT.x0, z0: LOT.z0, z1: 3022 };
/** האזור השטוח בקרקע: מעט מחוץ לגדר, והמעבר אל השדה נגמר לפני המסילה (x 1465) */
export const LOT_FLAT = { id: 'import_lot', h: 2.6, blend: 12, poly: [[1385, 2853], [1450, 2853], [1450, 3070], [1385, 3070]] };
export const ROAD_N = { x0: 1388.6, x1: 1397.4, z0: 2804, z1: LOT.z0 };       // כביש הגישה מדרך הנמל
export const GATE_N = { x: 1393, z: LOT.z0, hw: 4 }, GATE_W = { x: LOT.x0, z: 3026.4, hw: 3.8 }; // מדרך הנמל, ומהרציף (r9-import2: במערב, כי המגרש התארך דרומה)
export const GATE_S = { x: 1393.2, z: LOT.z1, hw: 3.4 };                    // המשך המעבר הראשי: הדרך הסלולה אל הרחבה של רכבת המשא (z 3073–3094)
export const BOOTH = { x: 1401.4, z: 2862.4 };
export const DESK = { x: 1403.8, z: 2867.6 };                                 // הדלפק של המגרש: כאן קונים
// (r9-import2) כמו מגרש יבוא אמיתי: גושים צפופים — ארבעה רכבים בטור, פגוש לפגוש, 35 ס"מ בין שורה לשורה — ומעברי נסיעה רק בין הגושים.
// המעבר הראשי (x 1393), המעבר האמצעי (x 1420), ושלושה מעברי רוחב. בגושי המערב החזיתות אל המעבר הראשי. h — לאן החזית, וגם כיוון הכניסה

const H_W = -Math.PI / 2, H_E = Math.PI / 2;
export const AISLES = { main: 1393.2, mid: 1420.3 };
const DEEP = 20.8, XA = 1396.6, XB = 1423.4, DEEP_C = 17.5, XC = 1389.8 - DEEP_C; // C — ההרחבה: ממערב למעבר הראשי, החזיתות אליו.                                 // עומק של גוש, והקצה המערבי של כל טור גושים
const W = '#F1F1EE', S = '#AEB4BA', K = '#15181C', G = '#4A4F55', R = '#C8312B', B = '#2F7FD1', D = '#24476B', T = '#2AA6B8', N = '#1F8A70', Y = '#F5B700', V = '#6E1F2B', C = '#E9DFC8';
/** הגושים: { id — האות, side, z — השורה הראשונה, step — מרחק בין שורות, cars: [דגם, [צבע, כמה שורות]…] }. דגם אחד או שניים בגוש, רוב הצבעים לבן, כסף, אפור ושחור.
 *  walk — אחרי כמה שורות יש מעבר הליכה (שורה אחת ריקה, כ-2.6 מ'), מהמעבר הראשי עד האמצעי.
 *  load — הגוש שממנו מעמיסים: כמה רכבים עומדים בכל שורה, והשאר מתמלא מהאונייה */
export const BLOCKS = [
  { id: 'א', side: 'A', z: 2879.8, step: 2.3, walk: 9, cars: [['wagon', [[B, 2], [W, 3], [S, 2], [G, 2]]], ['sedan', [[W, 4], [S, 2], [K, 2], [D, 1]]]] },
  { id: 'ב', side: 'B', z: 2879.8, step: 2.3, cars: [['jogger', [[W, 3], [S, 2], [G, 1], [R, 1]]], ['hothatch', [[W, 2], [K, 1], [Y, 1], [R, 2]]], ['coupesuv', [[W, 2], [S, 1], [K, 2], [B, 1]]]] },
  { id: 'ג', side: 'A', z: 2929.2, step: 2.3, walk: 9, cars: [['crossover', [[W, 8], [S, 4], [G, 3], [K, 2], [R, 1]]]] },
  { id: 'ד', side: 'B', z: 2929.2, step: 2.3, cars: [['ev', [[W, 3], [S, 2], [G, 1], [T, 1]]], ['evsuv', [[W, 3], [G, 1], [K, 1], [N, 1]]], ['midsuv', [[W, 2], [S, 2], [K, 1], [C, 1]]]] },
  { id: 'ה', side: 'A', z: 2978.6, step: 2.3, cars: [['suv', [[W, 3], [S, 2], [K, 1], [G, 1]]], ['offroader', [[W, 2], [K, 2], [N, 1], [C, 1]]], ['minivan', [[W, 3], [S, 2], [V, 1]]]] },
  { id: 'ו', side: 'B', z: 2978.6, step: 2.3, cars: [['liftback', [[W, 3], [S, 1], [K, 1], [B, 2]]], ['minisuv', [[W, 3], [S, 1], [G, 1], [C, 1]]], ['compact', [[W, 3], [S, 1], [G, 1], [D, 1]]]] },
  { id: 'ז', side: 'A', z: 3032.8, step: 2.8, cars: [['sedan', [[W, 3], [S, 2]]], ['crossover', [[W, 3], [G, 2]]]], load: [4, 4, 4, 2, 2, 1, 1, 0, 0, 0] },
  { id: 'ח', side: 'B', z: 3032.8, step: 2.38, cars: [['workpickup', [[W, 2], [S, 1], [G, 1]]], ['pickup', [[W, 1], [S, 1], [K, 1]]], ['jeep', [[W, 1], [K, 1], [N, 1]]], ['cargovan', [[W, 3]]]] },
  { id: 'ט', side: 'C', z: 2861.4, step: 2.3, cars: [['polo', [[W, 6], [S, 3], [G, 2], [R, 3]]], ['hatch', [[W, 6], [S, 3], [K, 2], [Y, 2]]]] },
  { id: 'י', side: 'C', z: 2929.2, step: 2.3, cars: [['evhatch', [[W, 8], [S, 4], [G, 3], [K, 2], [T, 2]]]] },
  { id: 'כ', side: 'C', z: 2978.6, step: 2.3, cars: [['micro', [[W, 4], [S, 2], [T, 2], [R, 2]]], ['minisuv', [[W, 4], [S, 2], [G, 2], [N, 1]]]] },
];
/** שורת המיוחדים ליד הדלפק: רכב אחד מכל דגם שאין לו גוש. [דגם, צבע] */
export const ROW = { x: 1410.4, z: 2859.6, step: 2.7, h: Math.PI, cars: [['cabrio', V], ['gt', S], ['luxsuv', K], ['luxury', K], ['sport', R], ['exec', G], ['muscle', Y], ['sportsedan', B], ['allroad', N], ['mpv', S], ['citivan', W], ['roadster', T]] };
/** במת התצוגה ליד דרך הנמל, ממערב לכביש הגישה: מי שנוסע בכביש רואה מיד מה יש כאן. [דגם, צבע] */
export const STAGE = { x: 1381.6, z: 2818.2, w: 10.4, d: 6.6, h: 0.42, turn: 0.32, step: 3.3, cars: [['wagon', B], ['jeep', N], ['sport', R]] };
/** אורך הדגמים שבגושים (street/parked_data.js) — כאן, כדי שהקובץ יישאר בלי תלות */
const LEN = { wagon: 4.56, sedan: 4.9, polo: 4.055, hatch: 4, crossover: 4.5, ev: 4.72, evsuv: 4.64, suv: 4.81, minivan: 4.88, liftback: 4.7, minisuv: 4.18, workpickup: 5.66, jeep: 4.64, evhatch: 3.92, midsuv: 4.45, offroader: 4.84, compact: 4.71, pickup: 5.42, cargovan: 5.7, jogger: 4.55, hothatch: 4.593, coupesuv: 4.75, micro: 2.7 };
/** כל המקומות: { i, block, lane, ord — כמה עומדים בינו לבין המעבר, x, z, h, a — ציר המעבר שממנו נכנסים, type, hex, full — עומד בו רכב מתחילת המשחק }. הריקים מתמלאים מהאונייה, מהעומק החוצה */
export const SLOTS = [];
/** השורות: { block, lane, z, x0, x1, full — רציף ומלא } — לסימון ולקירות */
export const LANES = [];
for (const b of BLOCKS) { let lane = 0; const C3 = b.side === 'C', deep = C3 ? DEEP_C : DEEP, west = C3 ? XC : b.side === 'A' ? XA : XB, h = b.side === 'A' ? H_W : H_E;
  for (const [type, cols] of b.cars) for (const [hex, k] of cols) for (let q = 0; q < k; q++, lane++) {
    const pitch = LEN[type] + 0.3, n = Math.floor(deep / pitch + 0.001), z = b.z + (lane + (b.walk && lane >= b.walk ? 1 : 0)) * b.step, have = b.load ? b.load[lane] : n; // הקו הישר — בצד שליד המעבר הראשי
    LANES.push({ block: b.id, lane, z, x0: west, x1: west + deep, full: have === n });
    for (let c = 0; c < n; c++) { const ord = b.side === 'B' ? c : n - 1 - c; SLOTS.push({ i: SLOTS.length, block: b.id, lane, ord, x: C3 ? west + deep - (ord + 0.5) * pitch : west + (c + 0.5) * pitch, z, h, a: C3 ? AISLES.main : AISLES.mid, type, hex, full: ord >= n - have }); }
  } }
ROW.cars.forEach(([type, hex], n) => SLOTS.push({ i: SLOTS.length, block: '', lane: n, ord: 0, x: ROW.x + n * ROW.step, z: ROW.z, h: ROW.h, a: 0, type, hex, full: true }));
export const rowName = (s) => (s.block ? s.block + (s.lane + 1) : 'המיוחדים'); // "ג12": אות הגוש שעל העמוד והקרקע, ומספר השורה

// ---------- מהאונייה אל השורה ----------
/** הרמפה: מהפתח שבדופן "גלי הכרמל" (עוגנת מ-z 2882 דרומה, הדופן ב-x 1193) אל הרציף */
export const RAMP = { x0: 1193.1, y0: 4.05, x1: 1203.6, z: 2935, hw: 2.9, door: 4.3 };
const ZC = GATE_W.z, ZX = 3030.2;       // לאורך הדרום, דרך השער המערבי אל מעבר הרוחב; והמעבר מעל רחוב הרציף (פסי האזהרה)
export const CROSSING = { x0: 1284, x1: 1316, z: ZX };
/** הנקודות מהפתח שבאונייה אל המקום s (לפנות עם rounded של port/plan.js) */
export const arrivePath = (s) => [[1187, RAMP.z], [1207.5, RAMP.z, 5], [1207.5, ZC, 6], [1277, ZC, 6], [1285, ZX, 6], [1315, ZX, 6], [1323, ZC, 6], [s.a, ZC, 4.6], [s.a, s.z, 3.1], [s.x, s.z]];

/** כאן עומד המוביל שמביא רכבים לסוכנות הרכב: שדרות הנהר, בנתיב שלצד המגרש שלה (shared/dealer.js: ROAD, U, V), אחרי הכניסה */
export const DEALER_STOP = { x: 1590.7 - 0.898 * 31 + 0.44 * 2.8, z: 2362.4 + 0.44 * 31 + 0.898 * 2.8, h: 1.115 };

// ---------- העולם ----------
export const importPoi = () => ({ id: 'import_lot', kind: 'place', name: 'מגרש היבוא', x: 1393, z: 2850, heading: Math.PI, radius: 20, building: null });
/** השטח על המפה, ובלי עצים ופנסים בתוכו ובכניסה */
export function applyImport(world) {
  if (!world || !Array.isArray(world.areas) || world.areas.some((a) => a.id === 'import_lot')) return world;
  const L = LOT, N2 = ROAD_N;
  world.areas.push({ id: 'import_lot', kind: 'dealer', name: 'מגרש היבוא', poly: [[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0, L.z1]] }, { id: 'import_road', kind: 'dealer', name: '', poly: [[N2.x0, 2812], [N2.x1, 2812], [N2.x1, N2.z1], [N2.x0, N2.z1]] }, { id: 'import_west', kind: 'dealer', name: '', poly: [[WEST.x0, WEST.z0], [WEST.x1, WEST.z0], [WEST.x1, WEST.z1], [WEST.x0, WEST.z1]] });
  const pr = world.props || {}, out = (q) => !((q[0] > WEST.x0 - 2 && q[0] < L.x0 && q[1] > WEST.z0 - 2 && q[1] < WEST.z1 + 2) || (q[0] > L.x0 - 3 && q[0] < L.x1 + 3 && q[1] > L.z0 - 3 && q[1] < L.z1 + 3) || (q[0] > N2.x0 - 2.5 && q[0] < N2.x1 + 2.5 && q[1] > N2.z0 && q[1] < N2.z1));
  if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter((q) => !(q[0] > 1374 && q[0] < 1388 && q[1] > 2804 && q[1] < 2824)); // שלא יסתיר את במת התצוגה
  for (const k of ['trees', 'lamps']) if (Array.isArray(pr[k])) pr[k] = pr[k].filter(out);
  applyHeavy(world);
  return world;
}

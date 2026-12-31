// מגרש היבוא (r9-import) — הפריסה המשותפת, בלי three: הקרקע (terrain.js), העולם, הבנייה (city/importyard.js), מה שזז (port/imports.js),
// העבודות (missions/jobs/port.js) והקנייה. השדה שבין חצר המכולות המזרחית למסילה. מטרים, heading 0 = צפון.
export const LOT = { x0: 1390, x1: 1446, z0: 2856, z1: 3020, y: 2.67 };       // y — פני האספלט (קרקע 2.6 ועוד 7 ס"מ)
/** האזור השטוח בקרקע: מעט מחוץ לגדר, והמעבר אל השדה נגמר לפני המסילה (x 1465) */
export const LOT_FLAT = { id: 'import_lot', h: 2.6, blend: 12, poly: [[1385, 2853], [1450, 2853], [1450, 3024], [1385, 3024]] };
export const ROAD_N = { x0: 1388.6, x1: 1397.4, z0: 2804, z1: LOT.z0 };       // כביש הגישה מדרך הנמל
export const GATE_N = { x: 1393, z: LOT.z0, hw: 4 }, GATE_S = { x: 1394, z: LOT.z1, hw: 3.6 };
export const BOOTH = { x: 1401.4, z: 2862.4 };
export const DESK = { x: 1403.8, z: 2867.6 };                                 // הדלפק של המגרש: כאן קונים
// שש שורות לאורך (z), מכל צד של כל מעבר; גב אל גב. h — לאן החזית
const H_W = -Math.PI / 2, H_E = Math.PI / 2;
export const COLS = [{ x: 1399.1, h: H_W, a: 1393.2 }, { x: 1404.5, h: H_E, a: 1410.3 }, { x: 1416.1, h: H_W, a: 1410.3 }, { x: 1421.5, h: H_E, a: 1427.3 }, { x: 1433.1, h: H_W, a: 1427.3 }, { x: 1438.5, h: H_E, a: 1443.4 }];
export const STEP = 2.46, PER = 22, PERS = [22, 23], BANDS = [2880.6, 2945.4]; // תחילת כל גוש וכמה מקומות בשורה; ביניהם מעבר רוחב
const W = '#F1F1EE', S = '#AEB4BA', K = '#15181C', G = '#4A4F55', R = '#C8312B', B = '#2F7FD1', D = '#24476B', T = '#2AA6B8', N = '#1F8A70', Y = '#F5B700', V = '#6E1F2B', C = '#E9DFC8';
/** הגושים: לכל שורה — [דגם, כמה מקומות, הצבעים לפי הסדר [צבע, כמה]…]. כמו במגרש אמיתי: כל דגם לחוד, והצבעים ברצף. מי שאין לו צבע — מקום ריק, לאונייה */
export const BLOCKS = [
  [[['wagon', 11, [[B, 5], [W, 3], [S, 3]]], ['polo', 11, [[R, 4], [B, 2], [W, 4]]]], [['hatch', 12, [[Y, 4], [W, 4], [S, 3]]], ['micro', 11, [[T, 3], [W, 4], [R, 3]]]]],
  [[['liftback', 11, [[B, 4], [S, 3], [W, 3]]], ['sedan', 11, [[W, 4], [G, 4], [D, 3]]]], [['ev', 23, [[T, 6], [W, 9], [B, 7]]]]],
  [[['crossover', 11, [[R, 4], [W, 4], [S, 3]]], ['minisuv', 11, [[Y, 3], [W, 4], [T, 3]]]], [['suv', 12, [[W, 5], [K, 3], [G, 3]]], ['allroad', 11, [[N, 4], [S, 4], [K, 3]]]]],
  [[['minivan', 22, [[V, 6], [W, 8], [S, 7]]]], [['evsuv', 23, [[W, 9], [G, 6], [N, 7]]]]],
  [[['jeep', 11, [[N, 4], [C, 4], [K, 2]]], ['workpickup', 11, [[W, 7], [S, 4]]]], [['citivan', 12, [[W, 8], [Y, 3]]], ['workpickup', 11, [[W, 4], [R, 3], [G, 4]]]]],
  [[['exec', 11, [[K, 5], [G, 3], [V, 3]]], ['muscle', 11, [[Y, 3], [R, 4], [K, 3]]]], [['crossover', 12, [[N, 4], [B, 4], [G, 4]]], ['sedan', 11, [[S, 4], [V, 3], [K, 3]]]]],
];
/** ועוד שתי שורות לאורך הגדר, תמיד מלאות: הדרומית (13), ושורת היוקרה הקצרה ליד הדלפק (14). [דגם, הצבעים] */
export const ROWS = [
  { row: 13, x: 1406.4, z: 3016.2, step: STEP, h: 0, cars: [['minivan', [[W, 3], [B, 3]]], ['liftback', [[W, 2], [R, 3]]], ['wagon', [[B, 4]]]] },
  { row: 14, x: 1411, z: 2859.6, step: 2.75, h: Math.PI, cars: [['cabrio', [[V, 1], [W, 1], [D, 1]]], ['gt', [[S, 1], [K, 1]]], ['luxsuv', [[K, 1], [W, 1]]], ['sport', [[R, 1], [Y, 1], [B, 1]]]] },
];
/** במת התצוגה ליד דרך הנמל, ממערב לכביש הגישה: מי שנוסע בכביש רואה מיד מה יש כאן. [דגם, צבע] */
export const STAGE = { x: 1381.6, z: 2818.2, w: 10.4, d: 6.6, h: 0.42, turn: 0.32, step: 3.3, cars: [['wagon', B], ['jeep', N], ['sport', R]] };
/** כל המקומות: { i, col, band, n, x, z, h, a — ציר המעבר שממנו נכנסים, type, hex, full — עומד בו רכב מתחילת המשחק, row }. הריקים מתמלאים מהאונייה */
export const SLOTS = [];
const seq = (cols) => cols.flatMap(([hex, n]) => Array(n).fill(hex));
BLOCKS.forEach((bl, col) => bl.forEach((groups, band) => { let n = 0; const c = COLS[col];
  for (const [type, len, cols] of groups) { const L = seq(cols); for (let q = 0; q < len; q++, n++) SLOTS.push({ i: SLOTS.length, col, band, n, x: c.x, z: BANDS[band] + n * STEP, h: c.h, a: c.a, type, hex: L[q] || cols[cols.length - 1][0], full: q < L.length, row: col * 2 + band + 1 }); }
}));
for (const r of ROWS) { let n = 0; for (const [type, cols] of r.cars) for (const hex of seq(cols)) SLOTS.push({ i: SLOTS.length, col: -1, band: -1, n, x: r.x + n++ * r.step, z: r.z, h: r.h, a: 0, type, hex, full: true, row: r.row }); }
export const rowName = (s) => s.row; // מספר השורה שעל הקרקע ועל השלט

// ---------- מהאונייה אל השורה ----------
/** הרמפה: מהפתח שבדופן "גלי הכרמל" (עוגנת מ-z 2882 דרומה, הדופן ב-x 1193) אל הרציף */
export const RAMP = { x0: 1193.1, y0: 4.05, x1: 1203.6, z: 2935, hw: 2.9, door: 4.3 };
const ZC = 3026.4, ZX = 3030.2, Z_IN = 3009;       // לאורך הדרום; המעבר מעל רחוב הרציף (פסי האזהרה); והרחבה שבתוך המגרש
export const CROSSING = { x0: 1284, x1: 1316, z: ZX };
/** הנקודות מהפתח שבאונייה אל המקום s (לפנות עם rounded של port/plan.js) */
export const arrivePath = (s) => [[1187, RAMP.z], [1207.5, RAMP.z, 5], [1207.5, ZC, 6], [1277, ZC, 6], [1285, ZX, 6], [1315, ZX, 6], [1323, ZC, 6], [GATE_S.x - 0.8, ZC, 5], [GATE_S.x - 0.8, s.a === COLS[0].a ? ZC - 9 : Z_IN, 5], ...(s.a === COLS[0].a ? [] : [[s.a, Z_IN, 5]]), [s.a, s.z, 3.1], [s.x, s.z]];

/** כאן עומד המוביל שמביא רכבים לסוכנות הרכב: שדרות הנהר, בנתיב שלצד המגרש שלה (shared/dealer.js: ROAD, U, V), אחרי הכניסה */
export const DEALER_STOP = { x: 1590.7 - 0.898 * 31 + 0.44 * 2.8, z: 2362.4 + 0.44 * 31 + 0.898 * 2.8, h: 1.115 };

// ---------- העולם ----------
export const importPoi = () => ({ id: 'import_lot', kind: 'place', name: 'מגרש היבוא', x: 1393, z: 2850, heading: Math.PI, radius: 20, building: null });
/** השטח על המפה, ובלי עצים ופנסים בתוכו ובכניסה */
export function applyImport(world) {
  if (!world || !Array.isArray(world.areas) || world.areas.some((a) => a.id === 'import_lot')) return world;
  const L = LOT, N2 = ROAD_N;
  world.areas.push({ id: 'import_lot', kind: 'dealer', name: 'מגרש היבוא', poly: [[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0, L.z1]] }, { id: 'import_road', kind: 'dealer', name: '', poly: [[N2.x0, 2812], [N2.x1, 2812], [N2.x1, N2.z1], [N2.x0, N2.z1]] });
  const pr = world.props || {}, out = (q) => !((q[0] > L.x0 - 3 && q[0] < L.x1 + 3 && q[1] > L.z0 - 3 && q[1] < L.z1 + 3) || (q[0] > N2.x0 - 2.5 && q[0] < N2.x1 + 2.5 && q[1] > N2.z0 && q[1] < N2.z1));
  if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter((q) => !(q[0] > 1374 && q[0] < 1388 && q[1] > 2804 && q[1] < 2824)); // שלא יסתיר את במת התצוגה
  for (const k of ['trees', 'lamps']) if (Array.isArray(pr[k])) pr[k] = pr[k].filter(out);
  return world;
}

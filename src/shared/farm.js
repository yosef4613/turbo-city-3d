// חוות טורבו (r5-farm, מכונה 88) — הפריסה המשותפת, בלי three: השטח הפתוח מדרום ל"דרך החורש" (קשת 334), צפונית לכביש הטבעת.
// הכביש, הבתים והקרקע לא משתנים: הכול עומד על השטח הקיים. מי שמשתמש: farm (ציור וכללים), world (מקומות, שטח בלי עצים), הבדיקות.
// מסגרת מקומית: u — מזרחה לאורך הדרך, v — דרומה אל תוך החווה; (0,0) — ציר הדרך מול השער. המידות במטרים.
// החלקות: 20 כמו במשחק הקודם (A6 ‏3, D1 ‏8 כולל 4 בחממות, C1 ‏3, C0 ‏3, D0 ‏3) — אותם מזהים, שמות, סוג וגידול התחלתי
// (074v_farm.js FARM_FIELDS, ‏074v_farm_plots.js FARM2_LIST). המלבנים סודרו מחדש במקום אחד.
const A = 0.0718; // הזווית של הדרך (המערב דרומי יותר)
export const FARM = { id: 'turbo_farm', name: 'חוות טורבו', x: 1880, z: 93.6, ca: Math.cos(A), sa: Math.sin(A), a: A };
const F = FARM;
export const farmW = (u, v) => [F.x + u * F.ca + v * F.sa, F.z - u * F.sa + v * F.ca];
export const farmL = (x, z) => [(x - F.x) * F.ca - (z - F.z) * F.sa, (x - F.x) * F.sa + (z - F.z) * F.ca];
// כיוון (heading: 0 צפון, עם השעון): farmH(0) — צפונה אל הדרך; ‎π/2 — מזרחה לאורך u
export const farmH = (h = 0) => { const q = (h - F.a) % (Math.PI * 2); return q < 0 ? q + Math.PI * 2 : q; };
// סיבוב three (rotation.y) לרשת שנבנתה ב-(u, y, v)
export const farmRotY = F.a;

// הגבול של כל החווה (מגודר), והשער בדרך
export const BOUNDS = { u0: -156, v0: 14.5, u1: 158, v1: 206 };
export const GATE = { u: 0, v: 14.5, w: 9 };
// דרכי עפר/חצץ: [u0, v0, u1, v1, רוחב]
export const TRACKS = [
  { id: 'spine', pts: [[0, 3], [0, 200]], w: 6.5 },
  { id: 'cross', pts: [[-155, 89.5], [157, 89.5]], w: 5 },
  { id: 'south', pts: [[-155, 145], [52, 145]], w: 5 },
];
export const YARD = { u0: -44, v0: 14, u1: 44, v1: 84 }; // חצר המשק (חצץ)

// הבניינים: u,v — המרכז; w לאורך u, d לאורך v; door — הצד של הפתח ('w','e','n','s'), dw — רוחב הפתח
export const BUILD = {
  barn: { u: -25, v: 54, w: 17, d: 26, h: 6.5, top: 11.4, door: 'e', dv: 0, dw: 5.2 },    // (אולם גבוה באמצע ושתי סככות צד) המתבן — נכנסים ברגל ובטרקטור; פתח גדול למזרח אל החצר
  shop: { u: 22, v: 24, w: 14, d: 9, h: 3.6, top: 5.6, door: 's', du: 0, dw: 2.4 },       // חנות התוצרת של החווה (farmmarket) — הדלת אל החצר
  pack: { u: 26, v: 58, w: 18, d: 14, h: 5, top: 6.4, door: 'w', dv: 0, dw: 4.4 },        // בית האריזה (D1-PACK)
  village: { u: -128, v: 14, w: 7, d: 4, h: 3, top: 3.9, door: 'n', du: 0, dw: 5 },     // חנות הכפר (C1-SHOP) — דוכן על הדרך, בקצה המערבי
  ghW: { u: 70, v: 50, w: 41, d: 44, h: 3.4, top: 5.6, door: 'we', dv: 0, dw: 3.2 },      // החממה המערבית: נכנסים מהחצר (ממערב) ישר אל המעבר שבין שתי החלקות, ויוצאים ממזרח
  ghE: { u: 121, v: 50, w: 41, d: 44, h: 3.4, top: 5.6, door: 'we', dv: 0, dw: 3.2 },     // החממה המזרחית: אותו מעבר, בהמשך ישר
  silo: { u: -39, v: 34, r: 2.6, h: 11 },
  windmill: { u: 40, v: 78, r: 1.4, h: 11 },
  tank: { u: -39, v: 74, r: 1.8, h: 4 },
  water: { u: -38, v: 21, r: 2.1, h: 12 }, // מגדל המים (רואים אותו מהדרך)
};
export const ORCHARD = { id: 'A6-APPLE', name: 'מטע התפוחים', u0: 60, v0: 124, u1: 146, v1: 200, rows: 6, cols: 9, station: [60, 121] };
export const PADDOCK = { u0: -146, v0: 151, u1: -8, v1: 202 }; // אחו: חבילות קש, ומקום לפרות
// חיות החווה (r8-herd): ממזרח לשביל האמצעי, מדרום לשביל v=145. לול פתוח, מכלאת כבשים ועיזים, אורווה וחצר, בריכה; והפרות באחו עם סככה.
// gate — [הצד, המרכז לאורך הצד, רוחב]. rack / trough — מרכז האבוס והשוקת (3 מ' לאורך u; עומדים מדרום להם)
export const PENS = {
  hens: { name: 'הלול', u0: 6, v0: 151, u1: 24, v1: 166, gate: ['n', 12, 2.6], coop: [20.4, 158.6], feeder: [14, 158.6], trough: [9.4, 157], nests: [8.4, 164.6] },
  sheep: { name: 'כבשים ועיזים', u0: 33, v0: 152, u1: 57, v1: 176, gate: ['w', 164, 2.8], rack: [39.5, 154], trough: [47.5, 154], shed: [50.6, 157.5, 56.4, 174.5] },
  horses: { name: 'האורווה', u0: 6, v0: 171, u1: 30, v1: 203, gate: ['n', 18, 3], rack: [25, 173.3], trough: [10.5, 173.3], shed: [8, 195.4, 28, 202.4] },
  ducks: { name: 'הברווזים', u: 45, v: 189.5, ru: 8.6, rv: 6.4, hut: [55.4, 197.5] },
  cows: { name: 'הרפת', u0: -146, v0: 151, u1: -8, v1: 202, gate: ['n', -34, 3.6], rack: [-46, 154], trough: [-70, 153], shed: [-66, 193.6, -42, 200.6] },
};

const P = (id, zone, name, kind, def, u, v, w, d, o = {}) => ({ id, zone, name, kind, def, u, v, w, d, u0: u - w / 2, u1: u + w / 2, v0: v - d / 2, v1: v + d / 2, gh: null, low: false, ...o });
const U3 = [-124, -74], V3 = [27, 51, 75];
// kind: beds — ערוגות (ביד) · field — שדה פתוח (גם בטרקטור). st — נקודת ה-F של החלקה (השלט), על השביל
export const PLOTS = [
  // הכפר (C1) והמערב (C0): שני טורים של שלוש, מצפון־מערב
  P('C1-WHEAT', 'C1', 'שדה החיטה של הכפר', 'field', 'wheat', U3[0], V3[0] + 2, 44, 18),
  P('C1-VEG', 'C1', 'שדה הירקות של הכפר', 'beds', 'tomato', U3[0], V3[1], 44, 18),
  P('C1-SUNFL', 'C1', 'שדה החמניות של הכפר', 'field', 'sunflower', U3[0], V3[2], 44, 18),
  P('C0-WHEAT', 'C0', 'שדה החיטה המזרחי', 'field', 'wheat', U3[1], V3[0] + 2, 44, 18),
  P('C0-SUNFL', 'C0', 'שדה החמניות המערבי', 'field', 'sunflower', U3[1], V3[1], 44, 18),
  P('C0-TOMATO', 'C0', 'שדה העגבניות', 'beds', 'tomato', U3[1], V3[2], 44, 18),
  // החממות (D1)
  P('D1-GH-W-N', 'D1', 'החממה המערבית — צפון', 'beds', 'tomato', 70, 38.5, 37, 16, { gh: 'ghW' }),
  P('D1-GH-W-S', 'D1', 'החממה המערבית — דרום', 'beds', 'cucumber', 70, 61.5, 37, 16, { gh: 'ghW' }),
  P('D1-GH-E-N', 'D1', 'החממה המזרחית — צפון', 'beds', 'pepper', 121, 38.5, 37, 16, { gh: 'ghE' }),
  P('D1-GH-E-S', 'D1', 'החממה המזרחית — דרום', 'beds', 'strawberry', 121, 61.5, 37, 16, { gh: 'ghE' }),
  // השורה הדרומית הראשונה
  P('A6-WHEAT', 'A6', 'שדה החיטה', 'field', 'wheat', -124, 104, 44, 20),
  P('A6-CORN', 'A6', 'שדה התירס', 'field', 'corn', -74, 104, 44, 20),
  P('A6-VEG', 'A6', 'ערוגות הירק', 'beds', 'veg', -27, 104, 40, 20),
  P('D1-FIELD', 'D1', 'השדה הצפוני', 'field', 'corn', 27, 104, 40, 20),
  P('D1-F2', 'D1', 'השדה הצפוני־מזרחי', 'field', 'melon', 75, 105, 44, 20),
  P('D1-F4', 'D1', 'השדה הדרומי', 'field', 'onion', 125, 105, 44, 20),
  // השורה הדרומית השנייה
  P('D0-POTATO', 'D0', 'שדה תפוחי האדמה', 'field', 'potato', -124, 130.5, 44, 20, { low: true }),
  P('D0-MELON', 'D0', 'שדה המלונים', 'field', 'melon', -74, 130.5, 44, 20),
  P('D0-ONION', 'D0', 'שדה הבצל', 'field', 'onion', -27, 130.5, 40, 20),
  P('D1-F3', 'D1', 'השדה המערבי — ערוגות', 'beds', 'veg', 27, 130.5, 40, 20),
];
for (const p of PLOTS) {
  // השלט עומד בפינה שליד השביל הקרוב, 1.6 מ' מחוץ לחלקה; בחממה — במעבר שבאמצע
  if (p.gh) p.st = [p.u - p.w / 2 + 3, p.v < 50 ? p.v1 + 1.3 : p.v0 - 1.3];
  else p.st = [p.u < 0 ? p.u1 - 2 : p.u0 + 2, p.v < 89.5 ? p.v1 + 1.5 : p.v < 118 ? p.v0 - 1.5 : p.v1 + 1.5];
}
export const plotById = (id) => PLOTS.find((p) => p.id === id) || null;
export const plotAt = (u, v, pad = 0) => PLOTS.find((p) => u > p.u0 - pad && u < p.u1 + pad && v > p.v0 - pad && v < p.v1 + pad) || null;

// נקודות המכירה: איפה עומדים (st), ומה שמן. farm — החנות (עסק שאפשר לקנות)
export const MARKETS = [
  { id: 'A6-MARKET', name: 'חנות התוצרת של החווה', b: 'shop', st: [22, 24.6], r: 3.4 },
  { id: 'D1-PACK', name: 'בית האריזה', b: 'pack', st: [22, 58], r: 4.5 },
  { id: 'C1-SHOP', name: 'חנות הכפר', b: 'village', st: [-128, 11.2], r: 3.6 },
];
// הטרקטור: איפה הוא חונה (מול המתבן), והכיוון המקומי (0 = אל הדרך)
export const TRACTOR = { u: -10, v: 61, h: Math.PI / 2 };

export function farmPoi() {
  const r = (n) => Math.round(n * 10) / 10, [x, z] = farmW(2, 6);
  return { id: F.id, kind: 'place', name: F.name, x: r(x), z: r(z), heading: farmH(Math.PI), radius: 30, building: null };
}
const quad = (u0, v0, u1, v1) => [farmW(u0, v0), farmW(u1, v0), farmW(u1, v1), farmW(u0, v1)];
// בלי עצים, שיחים ותפאורת שדות (world/masks): כל החווה, מעבר לגדר ב-1.5 מ', והכניסה מהדרך
export const farmKeepOut = () => [quad(BOUNDS.u0 - 1.5, BOUNDS.v0 - 0.5, BOUNDS.u1 + 1.5, BOUNDS.v1 + 1.5), quad(-6, 3, 6, 14), quad(-133, 7, -123, 14)];
export const inFarm = (x, z, pad = 0) => { const [u, v] = farmL(x, z); return u > BOUNDS.u0 - pad && u < BOUNDS.u1 + pad && v > BOUNDS.v0 - pad && v < BOUNDS.v1 + pad; };
/** דרך ל-GPS אל יעד בתוך החווה: הכביש שליד השער, השער, השביל האמצעי, היעד. קודם המסלול נגמר בכביש שמדרום, מאחורי הגדר. null — היעד לא בחווה */
export function farmWay(p, t) {
  if (!inFarm(t.x, t.z)) return null; const v = farmL(t.x, t.z)[1], tail = [farmW(0, v), [t.x, t.z]];
  return inFarm(p.x, p.z) ? { tail } : { via: { x: FARM.x, z: FARM.z }, tail: [farmW(0, GATE.v), ...tail] };
}

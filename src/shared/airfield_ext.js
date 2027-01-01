// r10-cargo (189): אזור התובלה וחניון המטוסים — המקום והפריסה. קוד טהור, בלי three ובלי מצב: אותו קלט → אותה פריסה.
// הצירים של העולם: X מזרחה, Z דרומה; heading ‏0 צפון, עם כיוון השעון. הכול על משטח ישר, גובה 3.0 (shared/terrain.js · FLATS).
//
// איך משתמשים:
//   extendAirport(L, { filletPath, standOriginZ }) — שורה אחת בסוף airportLayout (שני העותקים של layout.js). מוסיף ל-L:
//     stands  — K3…K5 (מטען) ו-W1…W3 (מרוחקות לצרי־גוף), באותו מבנה של הקיימות. לכל עמדת מטען: load ‏'nose' | 'side', box ‏— לאן הגורר מביא את המכולה.
//     remote  — כל המרוחקות: R1…R3, W1…W3 (אותם אובייקטים של stands).
//     ga      — פרטיים ומנהלים: { stands: A1…A5 (סילונים), A6…A10 (קלים), laneZ, linkX }. לא ב-stands: ‏184 מצרף.
//     park    — חניון המטוסים: { stands: P01…P46, lane, … } ; maint — תחזוקה: { stands: M1…M4 בתוך ההאנגרים, hangars, runup, store }.
//     ring    — הדרך ההיקפית: { w, e, zS, holdW, holdE } ; gse — מגרשי כלי השירות ; cargo — CARGO.
//     lines, paved, taxiEdges, fence, field — עם התוספות.
//   parkIn / parkPush / parkOut / gaIn / gaOut — פינות של מסלולים בשביל filletPath.
// אף מטוס לא חוצה את המסלול. הדרך ההיקפית חד־סטרית, נגד כיוון השעון, ולכן אין שניים זה מול זה:
//   ציר ההסעה מערבה → סביב הקצה המערבי (x=905) דרומה → ציר החניון (z=3790) מזרחה → סביב הקצה המזרחי (x=2745) צפונה → ציר ההסעה מערבה.

import { flattenCrossing } from './crossing_ground.js';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const PI = Math.PI;

// ---------------------------------------------------------------- אזור התובלה
// מצפון לדרום: מסילת המשא (3393) · דרך פנימית (3404), עוברת מתחת לעגורן · האפים של המטוסים (3435) · ציר ההסעה (3522)
const NOSE = ['AC-HC-01', 'AC-CG-01'], SIDE = ['AC-CG-01'], SMALL = ['AC-TB-01'];
export const CARGO = {
  id: 'air_cargo', name: 'מסוף המטען האווירי',
  lane: { z: 3404, hw: 4, x0: 1252, x1: 1641 },                 // הדרך הפנימית, לאורך המסילה. נוסעים בשני הכיוונים
  gate: { x: 1206, z: 3350, half: 6, h: 2.62 },                 // השער למשאיות, בגדר; h — כיוון הכניסה (דרום־מזרח)
  drive: [[1182.7, 3318], [1190, 3332], [1206, 3350], [1222, 3372], [1236, 3390], [1252, 3400], [1264, 3404], [1641, 3404]], // מהדרך הציבורית, דרך השער, אל הדרך הפנימית
  // המסוף שנכנסים אליו (במקום ההאנגר 1405–1475): רציפי משאיות בצפון, רחבת המטוסים בדרום
  hall: { bld: 19, x0: 1403, x1: 1477, z0: 3421, z1: 3469, h: 13, docks: [1411, 1419, 1427, 1435, 1443, 1451], dockW: 4.2, doorN: [1465, 3421], doorS: [1465, 3469], ramps: [1416, 1434, 1452] },
  office: { bld: 18, poly: rect(1222, 3352, 1238, 3361), h: 7.5 }, // המשרד שבשער (במקום ההאנגר 1295–1365, שהשטח שלו הפך לעמדות)
  // חצר המכולות: ממערב לשער. המכולות לאורך x; ‏rows — מרכזי השורות, slots — מרכזי המקומות. מנוף החצר מעל הכול (הרגליים ב-legs) ונוסע לאורך x.
  // משאיות: מהשער, מערבה בנתיב truckZ מתחת למנוף, וצפונה דרך שער היציאה out. גוררים: מזרחה ב-tractorZ (traffic/airport/cargo/sim.js · LOOP)
  yard: { x0: 1052, x1: 1216, z0: 3355, z1: 3409, rows: [3376, 3379, 3382, 3385], slots: [1092, 1106, 1120, 1134, 1148, 1162, 1176], tiers: 3, tractorZ: 3389.5, truckZ: 3371.5, legs: [3368, 3394], railX: [1078, 1200], out: { x: 1050, z: 3353, half: 6 } },
  crane: { x: 1560, z: 3393, drop: 3402, legOut: 16.5 },     // עגורן הרכבת (traffic/port): מוריד אל הדרך הפנימית. הרגל הדרומית ב-3409.5
  // עמודי התאורה הגבוהים: בין הכנפיים ומחוץ לכל נתיב (הבדיקה: tests/airport/cargo_hall.mjs)
  masts: [[1072, 3360], [1070, 3398], [1130, 3412], [1186, 3360], [1192, 3424], [1228, 3424], [1300, 3424], [1396.5, 3418], [1493, 3424], [1568, 3424]],
  staging: { x0: 1403, x1: 1477, z0: 3471, z1: 3496 },         // רחבת ההמתנה למשטחים ולכלים, מדרום למסוף
  types: { nose: NOSE, side: SIDE, small: SMALL },
};
const K = (n, x, cls, load, types, zNose = 3435) => ({
  id: 'K' + n, name: 'מטען ' + n, gate: null, airline: null, cargo: true, x, zNose, cls, types, bridge: null, load,
  // המקום של המכולה לפני העלייה: באף — על הדרך, מול האמצע; בדלת הצד — בצד שמאל (מערב), בקצה המעמיס. h — כיוון הגורר
  box: load === 'nose' ? { x, z: 3418, h: PI } : { x: x - (cls === 'E' ? 21.6 : 9), z: cls === 'E' ? 3449 : 3446, h: 1.5 * PI },
});
/** העמדות החדשות. ‏K1, K2 הקיימות מקבלות load ו-box ב-extendAirport */
export const CARGO_STANDS = [
  K(3, 1360, 'E', 'nose', NOSE), K(4, 1283, 'E', 'side', SIDE), K(5, 1211, 'E', 'side', SIDE),
];
/** מרוחקות לצרי־גוף, בין התובלה לקצה המערבי: מדרגות, אוטובוסים וכל השירותים. יחד עם R1…R3 — שש */
export const REMOTE_STANDS = [[1, 1154], [2, 1111], [3, 1068]].map(([n, x]) => ({ id: 'W' + n, name: 'מרוחקת ' + n, gate: null, airline: null, remote: true, x, zNose: 3438, cls: 'C', types: ['AC-NB-01', 'AC-RJ-01', 'AC-QJ-01', 'AC-TP-01'], bridge: null }));
// פרטיים ומנהלים, ליד "טורבו אוויר": סילונים ישר מציר ההסעה; הקלים מאחוריהם, בנתיב משלהם (linkX צפונה, laneZ מזרחה). w — רוחב פנוי
export const GA = {
  box: { x0: 2511, x1: 2641, z0: 3400, z1: 3511 }, laneZ: 3434, linkX: 2519, laneW: 12,
  stands: [...[0, 1, 2, 3, 4].map((i) => ({ n: i + 1, x: 2539 + i * 22.6, zNose: 3478, w: 22.6, types: ['AC-BJ-01'] })), ...[0, 1, 2, 3, 4].map((i) => ({ n: i + 6, x: 2540 + i * 18, zNose: 3405, w: 18, types: ['AC-PR-01'], back: true }))]
    .map(({ n, ...q }) => ({ id: 'A' + n, name: 'פרטיים ' + n, gate: null, airline: null, ga: true, cls: 'A', bridge: null, ...q })),
};
/** קל אל עמדה אחורית: גלגל האף מהציר. רדיוסים [0, 10, 8, 7, 0]. הנתיב דו־כיווני: אחד בכל פעם */
export const gaIn = (s, p0, zo, tz) => (s.back ? [p0, [GA.linkX, tz], [GA.linkX, GA.laneZ], [s.x, GA.laneZ], [s.x, zo]] : [p0, [s.x, tz], [s.x, zo]]);
/** ובחזרה, אחרי שנדחף ידנית אל הנתיב והאף פונה מערבה */
export const gaOut = (x0, tz) => [[x0, GA.laneZ], [GA.linkX, GA.laneZ], [GA.linkX, tz], [GA.linkX - 60, tz]];

// ---------------------------------------------------------------- חניון המטוסים
// שתי שורות, והציר באמצע. בשורה הצפונית האף לצפון (h=0), בדרומית לדרום (h=π): נכנסים מהציר עם האף קדימה ויוצאים בדחיפה.
const WIDTH = { F: 80, E: 73, C: 42 };
const WIDE = ['AC-MW-01', 'AC-XW-01', 'AC-LG-01', 'AC-XG-01', 'AC-CG-01'], NARROW = ['AC-NB-01', 'AC-RJ-01', 'AC-QJ-01', 'AC-TP-01', 'AC-TB-01'];
const ROW_N = 'FCCCEECCCEECCEECCCEECCC', ROW_SW = 'CCCEECCCEECCC', ROW_SE = 'CCEECCEECC';
/** הדרך ההיקפית. holdW / holdE — קווי ההמתנה לפני המעבר מתחת לגישה ומתחת להמראה (גלגל האף); אחריהם לא עוצרים עד clearW / clearE */
export const RING = { w: 905, e: 2745, zS: 3790, holdW: { x: 905, z: 3556 }, clearW: 3650, holdE: { x: 2745, z: 3648 }, clearE: 3552 };
export const PARK = {
  id: 'air_park', name: 'חניון המטוסים',
  lane: RING.zS, w: 25,                                          // ציר החניון — הצלע הדרומית של הדרך ההיקפית
  zN: 3677, zS: 3903,                                          // קווי האפים
  box: { x0: 1005, x1: 2665, z0: 3672, z1: 3908 },             // הריצוף
  service: { z: 3911, hw: 2.4 },                               // הדרך שלאורך הגדר, מבפנים
  gate: { x: 2690, z: 3914, half: 5 },
  head: { z: 3669.5, hw: 2.5 },                                // הדרך שלפני האפים של השורה הצפונית (גוררים); בדרום זו service
  side: [1007.5, 2586],                                        // המעבר בין שתי השורות, בקצוות
  tugs: [[1024, 3690], [2602, 3690]],                          // מקומות הגורר הדוחף, בפינות הצפוניות
  tugN: { x: 2253, z: 3503, x0: 2243, x1: 2262, z0: 3495 },    // הגורר שמביא מטוסים מהשערים: משטח קטן ליד ציר ההסעה
  shoulder: { z: 3553, hw: 2.5 },                              // השול הדרומי של הציר: שם הגורר נוסע אל המטוס, מחוץ לגוף של מי שמסיע
  svc: ['P40', 'P45', 'P11'],                                  // שלושה מטוסים בטיפול על הרחבה (מדרגות, פיגום וטכנאים): מול המצפה, ליד השער ובצפון
};
function rowOf(seq, z, h, x) { // x — הקצה המערבי
  const out = [];
  for (const c of seq) { const w = WIDTH[c]; out.push({ x: x + w / 2, zNose: z, h, cls: c, w, types: c === 'F' ? ['AC-HC-01', ...WIDE] : c === 'E' ? WIDE : NARROW }); x += w; }
  return out;
}
/** ‏46 עמדות: P01…P23 בצפון, P24…P46 בדרום, משני צדי ההאנגרים. ‏h — כיוון האף */
export const PARK_STANDS = [...rowOf(ROW_N, PARK.zN, 0, 1277), ...rowOf(ROW_SW, PARK.zS, PI, 1015), ...rowOf(ROW_SE, PARK.zS, PI, 2113)].map((s, i) => ({ id: 'P' + String(i + 1).padStart(2, '0'), name: 'חניון ' + (i + 1), n: i + 1, gate: null, airline: null, park: true, bridge: null, ...s }));

// ---------------------------------------------------------------- תחזוקה ותיקונים: באמצע השורה הדרומית, הדלתות אל הציר
// open — הפתח הפנוי (מ') כשהדלת פתוחה עד הסוף; side — הדלת הקטנה בקיר הצד: [x, z] ; h — ראש הקשת. הבנייה: systems/city/airport/maint
const DOOR = 3836, hg = (id, name, x0, w, d, h, enter, types, open, side = null) => ({ id, name, x0, x1: x0 + w, z0: DOOR, z1: DOOR + d, h, enter, types, open, side });
export const MAINT = {
  id: 'air_maint', name: 'תחזוקה ותיקונים', box: { x0: 1700, x1: 2105, z0: 3829, z1: 3908 }, door: DOOR,
  hangars: [
    hg('M1', 'האנגר הצביעה', 1704, 48, 50, 17, false, NARROW, 40),
    hg('M2', 'האנגר הבדיקה הגדולה', 1762, 82, 70, 27, true, ['AC-MW-01', 'AC-CG-01'], 73, [1762, 3860]),  // מטוס על מגבהים, פיגומים
    hg('M3', 'האנגר המנועים', 1854, 82, 70, 27, true, ['AC-MW-01', 'AC-CG-01'], 73, [1936, 3860]),        // מנוע מפורק על עגלה
    hg('M4', 'האנגר צרי־הגוף', 1946, 48, 50, 17, false, NARROW, 40),
  ],
  store: { name: 'מחסן החלקים', x0: 2003, x1: 2031, z0: 3846, z1: 3876, h: 9 },
  runup: { name: 'הרצת מנועים', x: 2070, zNose: 3838, h: 0, types: NARROW, wall: { x0: 2046, x1: 2094, z: 3900, h: 6 } },   // האף לצפון, והסילון אל קיר ההדף
};
/** העמדות שבתוך ההאנגרים: כמו עמדות החניון (parkPose, parkIn, parkPush). נכנסים ויוצאים רק בגרירה. fixed — תמיד תפוסה במטוס שבעבודה (city/airport/maint): לא שולחים לשם */
export const MAINT_STANDS = MAINT.hangars.map((q) => ({ id: q.id, name: q.name, gate: null, airline: null, maint: true, fixed: q.enter, bridge: null, cls: q.h > 20 ? 'E' : 'C', w: q.x1 - q.x0, x: (q.x0 + q.x1) / 2, zNose: q.z1 - 4, h: PI, types: q.types }));

// ---------------------------------------------------------------- מסלולים
/** גלגל האף בעמדת חניון או תחזוקה (I — השורה של הסוג ב-PLANE_INFO) */
export const parkNoseZ = (s, I) => s.zNose - Math.cos(s.h) * I.noseZ;
/** המקום של מטוס חונה: גלגל האף nx, nz · מרכז הגלגלים הראשיים x, z · heading */
export const parkPose = (s, I) => { const nz = parkNoseZ(s, I), c = Math.cos(s.h); return { nx: s.x, nz, x: s.x, z: nz + c * I.mainZ, heading: s.h }; };
/** גלגל האף: מהציר הראשי (p0 = [x, z], tz — הקו שלו) סביב הקצה המערבי אל העמדה. רדיוסים: [0, 30, 30, 25, 0] */
export const parkIn = (s, I, p0, tz) => [p0, [RING.w, tz], [RING.w, RING.zS], [s.x, RING.zS], [s.x, parkNoseZ(s, I)]];
/** הגלגלים הראשיים בדחיפה לאחור: אל הציר, והאף פונה מזרחה. רדיוס 34 */
export const parkPush = (s, I) => [[s.x, parkPose(s, I).z], [s.x, RING.zS], [s.x - 44, RING.zS]];
/** גלגל האף: מציר החניון (x0) סביב הקצה המזרחי אל עמדה g ברחבה. רדיוסים: [0, 30, 30, 25, 0] */
export const parkOut = (x0, g, zNoseWheel, tz) => [[x0, RING.zS], [RING.e, RING.zS], [RING.e, tz], [g.x, tz], [g.x, zNoseWheel]];
/** מעמדה בחניון אל עמדה אחרת בחניון או האנגר שמזרחה ממנה, בלי לעזוב את הציר. רדיוסים: [0, 25, 0] */
export const parkMove = (x0, s, I) => [[x0, RING.zS], [s.x, RING.zS], [s.x, parkNoseZ(s, I)]];

// ---------------------------------------------------------------- מגרשי כלי השירות (185): שורה לכל סוג. h — החזית. fuel — נקודת התדלוק והטעינה, wash — השטיפה
const PITCH = { tug: 3, cart: 2.6, belt: 3.4, fuel: 3.8, cater: 3.8, stairs: 3.8, bus: 4, gpu: 3, push: 4, water: 3.6, lav: 3.6, clean: 3.8, loader: 5, crew: 3.4 };
const lot = (id, name, x0, z0, x1, z1, rows) => ({ id, name, x0, z0, x1, z1, rows: rows.map(([kind, n, x, z, h = PI]) => ({ kind, slots: Array.from({ length: n }, (_, i) => ({ x: Math.round((x + PITCH[kind] * (i + 0.5)) * 10) / 10, z, h })) })) });
export const GSE = [
  lot('east', 'מגרש המזרח', 2264, 3446, 2280, 3510, [['push', 3, 2266, 3454], ['tug', 4, 2266, 3465], ['cater', 3, 2266, 3477], ['bus', 3, 2266, 3496]]),
  lot('west', 'מגרש המערב', 1654, 3436, 1688, 3478, [['fuel', 3, 1656, 3443], ['cater', 3, 1668, 3443], ['stairs', 2, 1680, 3443], ['belt', 4, 1656, 3456], ['gpu', 3, 1670, 3456], ['push', 2, 1680, 3456], ['water', 3, 1656, 3468], ['lav', 3, 1667, 3468], ['clean', 2, 1678, 3468]]),
  lot('cargo', 'מגרש התובלה', 1403, 3471, 1477, 3497, [['fuel', 2, 1405, 3478], ['push', 3, 1414, 3478], ['stairs', 2, 1441, 3478], ['water', 3, 1449.5, 3478], ['crew', 2, 1469, 3478], ['belt', 2, 1405, 3490], ['gpu', 2, 1413, 3490], ['tug', 3, 1419, 3490], ['lav', 2, 1441, 3490], ['clean', 2, 1449, 3490], ['cart', 3, 1468.5, 3490]]),
  lot('park', 'מגרש החניון', 950, 3836, 1000, 3906, [['push', 5, 953, 3846], ['fuel', 3, 976, 3846], ['stairs', 4, 953, 3862], ['gpu', 4, 972, 3862], ['crew', 3, 953, 3878], ['water', 2, 966, 3878], ['lav', 2, 976, 3878], ['tug', 4, 953, 3892]]),
];

// ---------------------------------------------------------------- הדרכים הציבוריות (נכנסות לגרף הכבישים של העולם)
// דרך המטענים: מהשדרה שמדרום לנמל, ממערב למסילה, חוצה אותה במחסום, ועד דרך הטרמינל. דרך החניון: ממנה, סביב קצה המסלול, אל השער והמצפה
export const ROADS = {
  cargo: { name: 'דרך המטענים', from: [1182.7, 3054.4], to: [1640, 3345],
    a: [[1182.7, 3054.4], [1182.7, 3290]],
    b: [[1182.7, 3290], [1204, 3290], [1246, 3290], [1272, 3296], [1300, 3316], [1326, 3336], [1356, 3345], [1640, 3345]],
    c: [[1182.7, 3290], [1182.7, 3318], [1174, 3334], [1152, 3341], [1026, 3345]],
    bulb: 9.5 },   // c — אל שערי התובלה: נכנסים ב-gate, יוצאים ב-yard.out. bulb — רחבת פנייה בקצה המערבי (city/roads.js · bulbCap)
  cross: { x: 1226.4, z: 3290 },                               // המפגש עם מסילת המשא
  park: { name: 'דרך החניון', from: [2649.8, 3233.6],           // מהצומת של כביש הטבעת עם שדרות האלונים, ממזרח לשדה, ולאורך הגדר הדרומית
    a: [[2649.8, 3233.6], [2653, 3256], [2672, 3273], [2770, 3276], [2808, 3296], [2824, 3340], [2824, 3905], [2804, 3927], [2760, 3927], [2690, 3926]],
    b: [[2690, 3926], [2250, 3926]] },
  lookout: { x: 2250, z: 3942, heading: 0 },                   // המצפה, על הסוללה שמדרום לדרך
};
export const FENCE = { x0: 858, zN: 3388, z1: 3914 };
// מצפה המטוסים (city/airport/airpark): סיפון על הסוללה, מדרגות ממזרח, וחניה ליד הדרך. ‏stall — מרכזי המקומות, הרכב פונה דרומה
export const LOOKOUT = {
  on: false,                                                   // כבוי עד שההליכה על הסיפון נבדקת עד הסוף
  deck: { x0: 2226, x1: 2258, z0: 3942, z1: 3948, y: 5.6 }, stairs: { x0: 2258, x1: 2264.8, z0: 3943, z1: 3946 },
  pad: { x0: 2263, x1: 2288, z0: 3934.2, z1: 3941.4, y: 3.2 }, stall: { n: 8, x: 2265.3, step: 2.9, z: 3938.6 },
  scopes: [[2235, 3943], [2249, 3943]],
};
/** בלי עצים, שיחים ופרחים (world/keepout.js): כל הריצוף החדש, הדרכים הפנימיות והמצפה */
export const keepOut = () => [
  rect(PARK.box.x0 - 56, PARK.head.z - 4, PARK.box.x1 + 1, FENCE.z1 + 0.5), rect(PARK.box.x1, PARK.service.z - 4, PARK.gate.x + 14, FENCE.z1 + 5), rect(RING.w - 14, PARK.lane - 14, RING.e + 14, PARK.lane + 14),
  rect(RING.w - 14, 3509, RING.w + 14, PARK.lane), rect(RING.e - 14, 3509, RING.e + 14, PARK.lane), rect(RING.w, 3509, RING.e, 3556), rect(1044, 3427, 1482, 3512),
  rect(GA.box.x0 - 1, GA.laneZ - 33, GA.box.x1 + 1, 3512), rect(PARK.tugN.x0 - 1, 3444, GSE[0].x1 + 1, 3512),
  rect(LOOKOUT.deck.x0 - 1.5, 3934, LOOKOUT.pad.x1 + 1.5, LOOKOUT.deck.z1 + 1),
];

/** מוסיף לפריסה של השדה. F — הפונקציות filletPath, standOriginZ של layout.js */
export function extendAirport(L, F) {
  if (!L || L.cargo || L.terminal.x0 !== 1690 || L.runway.z !== 3600) return L; // עולם אחר (בדיקות)
  const { taxi: T, runway: R } = L, xy = (p) => [p.x, p.z], hw = T.w / 2, P = PARK;
  for (const s of L.stands) if (s.id === 'K1' || s.id === 'K2') { const q = K(+s.id[1], s.x, 'E', s.id === 'K1' ? 'nose' : 'side', s.types); s.load = q.load; s.box = q.box; }
  for (const s of CARGO_STANDS) {
    L.stands.push({ ...s, types: s.types.slice(), box: { ...s.box } });
    const zA = T.z - 26; L.lines.push([[s.x, F.standOriginZ(s, 'AC-NB-01') - 2], [s.x, zA]]);
    for (const d of [-1, 1]) L.lines.push(F.filletPath([[s.x, zA - 1], [s.x, T.z], [s.x + d * 40, T.z]], 25, 2).map(xy));
  }
  const road = (pts, rad, step = 3) => L.lines.push(F.filletPath(pts, rad, step).map(xy)), x0 = RING.w, x1 = RING.e, pw = P.w / 2, rz = R.w / 2;
  for (const s of REMOTE_STANDS) { L.stands.push({ ...s, types: s.types.slice() }); const zA = T.z - 26; L.lines.push([[s.x, F.standOriginZ(s, 'AC-NB-01') - 2], [s.x, zA]]); for (const d of [-1, 1]) road([[s.x, zA - 1], [s.x, T.z], [s.x + d * 40, T.z]], 25, 2); }
  for (const s of GA.stands) { if (s.back) { L.lines.push([[s.x, s.zNose + 2], [s.x, GA.laneZ - 8]]); road([[s.x, GA.laneZ - 8], [s.x, GA.laneZ], [s.x - 9, GA.laneZ]], 7, 2); } else { L.lines.push([[s.x, s.zNose + 3], [s.x, T.z - 12]]); road([[s.x, T.z - 13], [s.x, T.z], [s.x + 20, T.z]], 12, 2); } }
  road([[GA.stands[9].x, GA.laneZ], [GA.linkX, GA.laneZ], [GA.linkX, T.z], [GA.linkX - 30, T.z]], [0, 8, 10, 0], 2);
  // הדרך ההיקפית: שני הקווים של הציר נמשכים מערבה ומזרחה ומקיפים את המסלול
  road([[T.x0, T.z], [x0, T.z], [x0, P.lane], [x0 + 90, P.lane]], 30); L.lines.push([[T.x0, T.zH], [x0 + 34, T.zH]], [[x0 + 90, P.lane], [x1 - 90, P.lane]]); road([[x1 - 90, P.lane], [x1, P.lane], [x1, T.z], [T.x1, T.z]], 30); L.lines.push([[x1 - 34, T.zH], [T.x1, T.zH]]);
  for (const s of [...PARK_STANDS, ...MAINT_STANDS]) { const c = Math.cos(s.h), zA = P.lane - c * 26; L.lines.push([[s.x, s.zNose + c * 7], [s.x, zA]]); road([[s.x, zA], [s.x, P.lane], [s.x - 40, P.lane]], 25, 2); }
  L.lines.push([[MAINT.runup.x, MAINT.runup.zNose + 2], [MAINT.runup.x, P.lane]]);
  L.taxiEdges.push([[x0 - pw, T.z + 14], [x0 - pw, P.lane - 16]], [[x0 + pw, T.zH + hw + 14], [x0 + pw, P.lane - pw - 14]], [[x1 + pw, T.z + 14], [x1 + pw, P.lane - 16]], [[x1 - pw, T.zH + hw + 14], [x1 - pw, P.lane - pw - 14]],
    [[x0 + 16, T.z - hw], [T.x0 + 24, T.z - hw]], [[x0 + 30, T.zH + hw], [T.x0 - 34, T.zH + hw]], [[T.x1 + 20, T.z - hw], [x1 - 16, T.z - hw]], [[T.x1 + 30, T.zH + hw], [x1 - 30, T.zH + hw]],
    [[x0 + 16, P.lane + pw], [P.box.x0 - 8, P.lane + pw]], [[x0 + 30, P.lane - pw], [P.box.x0 - 8, P.lane - pw]], [[P.box.x1 + 8, P.lane + pw], [x1 - 16, P.lane + pw]], [[P.box.x1 + 8, P.lane - pw], [x1 - 30, P.lane - pw]]);
  L.paved.push(
    rect(1046, 3428, 1400, T.z - hw + 0.5), rect(1400, CARGO.hall.z1, 1481, T.z - hw + 0.5),      // המרוחקות, K3–K5, והרחבה שמדרום למסוף
    rect(GA.box.x0, GA.laneZ - 32, GA.box.x1, T.z - hw + 0.5), rect(GSE[0].x0, GSE[0].z0, GSE[0].x1, T.z - hw + 0.5),
    rect(x0 - pw, T.z - hw, T.x0 - 29.5, T.zH + hw), rect(T.x1 + 29.5, T.z - hw, x1 + pw, T.zH + hw),                                 // ההמשך של הציר
    rect(x0 - pw, T.zH + hw - 0.5, x0 + pw, P.lane + pw), rect(x1 - pw, T.zH + hw - 0.5, x1 + pw, P.lane + pw),                       // סביב הקצוות
    rect(x0 + pw - 0.5, P.lane - pw, P.box.x0 + 0.5, P.lane + pw), rect(P.box.x1 - 0.5, P.lane - pw, x1 - pw + 0.5, P.lane + pw),
    rect(P.box.x0, P.box.z0, P.box.x1, P.box.z1), rect(GSE[3].x0, P.lane + pw - 0.5, P.box.x0 + 0.5, P.box.z1),
  );
  void rz; void R;
  L.ga = GA; L.cargo = CARGO; L.park = { ...P, stands: PARK_STANDS }; L.maint = { ...MAINT, stands: MAINT_STANDS }; L.ring = RING; L.gse = GSE;
  L.remote = L.stands.filter((s) => s.id[0] === 'R' || s.remote);
  // הגדר: מצפון למסילה, ודרומה עד אחרי החניון. ‏gap — פתוחה עד הנקודה הבאה: המסילה, שער הכניסה ושער היציאה של התובלה
  const gap = (x, z) => { const p = [x, z]; p.gap = true; return p; };
  const f = FENCE, t = L.terminal, e = L.field.x1;
  L.field = { ...L.field, x0: f.x0, z1: f.z1 };
  L.fence = [[t.x0, 3400], [1666, 3400], [1645, f.zN], [1312, f.zN], [1282, 3377], gap(1248.8, 3347), [1238.4, 3345.2], gap(1211.6, 3346.8), [1200.4, 3353.2], [1190, 3348.6], [1160, 3352], gap(1056.5, 3353), [1043.5, 3353], [1012, 3355], [975, 3372], [930, 3402], [882, 3440], [862, 3486], [f.x0, 3520], [f.x0, 3886], [884, f.z1], [e, f.z1], [e, 3400], [t.x1, 3400]];
  return L;
}

// ---------------------------------------------------------------- העולם
/** קו עם פינות מעוגלות (עד r מ' מכל פינה), נקודה כל 12 מ' לכל היותר. הקצוות מדויקים */
export function smoothRoad(pts, r = 16) {
  const out = [pts[0].slice()], put = (x, z) => { const a = out[out.length - 1], d = Math.hypot(x - a[0], z - a[1]), n = Math.ceil(d / 12); for (let i = 1; i <= n; i++) out.push([a[0] + ((x - a[0]) * i) / n, a[1] + ((z - a[1]) * i) / n]); };
  for (let i = 1; i + 1 < pts.length; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), t = Math.min(r, la * 0.45, lc * 0.45);
    const p = [b[0] + ((a[0] - b[0]) * t) / la, b[1] + ((a[1] - b[1]) * t) / la], q = [b[0] + ((c[0] - b[0]) * t) / lc, b[1] + ((c[1] - b[1]) * t) / lc];
    put(...p); for (let k = 1; k <= 4; k++) { const u = k / 4, v = 1 - u; put(v * v * p[0] + 2 * v * u * b[0] + u * u * q[0], v * v * p[1] + 2 * v * u * b[1] + u * u * q[1]); }
  }
  put(...pts[pts.length - 1]); const rd = (v) => Math.round(v * 10) / 10;
  return out.map((p, i) => (i === 0 ? pts[0].slice() : i === out.length - 1 ? pts[pts.length - 1].slice() : [rd(p[0]), rd(p[1])]));
}
const segDist = (pts, x, z) => { let d = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
export const roadLines = () => [ROADS.cargo.a, ROADS.cargo.b, ROADS.cargo.c, ROADS.park.a, ROADS.park.b].map((p) => smoothRoad(p));

/** הדרכים בגרף של העולם: צומת חדש בשדרת המגדלים, ומשם אל דרך הטרמינל, שער התובלה, שער החניון והמצפה */
function addRoads(world) {
  const { nodes, edges } = world.roads, [jx, jz] = ROADS.cargo.from, [tx, tz] = ROADS.cargo.to, near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z) < 0.6;
  const av = edges.find((e) => e.name === 'שדרת המגדלים' && e.pts.some((p) => near(p, jx, jz))), term = nodes.find((n) => n && Math.hypot(n.x - tx, n.z - tz) < 1);
  if (!av || !term || nodes.some((n, i) => n.id !== i)) return null;
  let id = edges.reduce((m, e) => Math.max(m, e.id + 1), 0);
  const node = (x, z, kind = 'junction') => { const n = { id: nodes.length, x, z, kind, signal: false }; nodes.push(n); return n.id; };
  const mk = (a, b, pts, name, extra) => { const e = { id: id++, a, b, cls: 'street', pts, lanesF: 1, lanesB: 1, name, bridge: false, ...extra }; edges.push(e); return e; };
  const k = av.pts.findIndex((p) => near(p, jx, jz)), nJ = node(jx, jz), rest = av.pts.slice(k), end = av.b;
  av.pts = av.pts.slice(0, k + 1); av.b = nJ; mk(nJ, end, rest, av.name);
  const [a, b, c, d, e] = roadLines(), at = (p) => p[p.length - 1], nX = node(...at(a)), nC = node(...at(c), 'end'), _b = (nodes[nC].bulb = ROADS.cargo.bulb), [rx, rz] = ROADS.park.from, ring = nodes.find((n) => Math.hypot(n.x - rx, n.z - rz) < 1), E = [];
  term.kind = 'junction'; E.push(mk(nJ, nX, a, ROADS.cargo.name), mk(nX, term.id, b, ROADS.cargo.name), mk(nX, nC, c, ROADS.cargo.name));
  if (ring) { const nP = node(...at(d)), nV = node(...at(e), 'end'); E.push(mk(ring.id, nP, d, ROADS.park.name), mk(nP, nV, e, ROADS.park.name)); }
  return E.map((q) => q.id);
}

/** מחיל על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי): אחרי extendWorld ולפני applyDepots, שמוסיף בניין בסוף הרשימה */
export function applyAirfield(world) {
  const B = world && world.buildings; if (!Array.isArray(B) || !B[19] || B[19].style !== 'hangar' || !Array.isArray(world.areas) || world.airfieldExt) return world;
  const H = CARGO.hall, O = CARGO.office, field = world.areas.find((a) => a.id === 'airport');
  Object.assign(B[H.bld], { poly: rect(H.x0, H.z0, H.x1, H.z1), h: H.h, floors: 2, style: 'depot', use: 'landmark', poi: CARGO.id }); delete B[H.bld].brand;
  Object.assign(B[O.bld], { poly: O.poly, h: O.h, floors: 2, style: 'depot', use: 'office' }); delete B[O.bld].brand;
  if (field) field.poly = [[FENCE.x0, 3372], [2790, 3372], [2790, FENCE.z1], [FENCE.x0, FENCE.z1]];
  const edges = world.roads && Array.isArray(world.roads.edges) ? addRoads(world) : null, lines = edges ? roadLines() : [];
  // בלי עצים, פנסים ושלטים על הדרכים, בחצר ובחניון. פנסים לאורך הדרכים
  const pr = world.props || {}, Y = CARGO.yard, drv = smoothRoad(CARGO.drive);
  const inBox = (x, z) => (x > FENCE.x0 - 2 && x < 2790 && z > 3392 && z < FENCE.z1 + 2) || (x > Y.x0 - 4 && x < Y.x1 + 4 && z > Y.z0 - 4 && z < Y.z1 + 4) || segDist(drv, x, z) < 7 || (x > 1215 && x < 1245 && z > 3345 && z < 3368) || Math.hypot(x - ROADS.lookout.x, z - ROADS.lookout.z) < 24 || Math.hypot(x - ROADS.cargo.c[4][0] + ROADS.cargo.bulb, z - ROADS.cargo.c[4][1]) < ROADS.cargo.bulb + 2.5 || (x > 2222 && x < 2292 && z > 3930 && z < 3952);
  const free = (x, z, r) => !inBox(x, z) && !lines.some((l) => segDist(l, x, z) < r);
  if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter((q) => free(q[0], q[1], 11));
  if (Array.isArray(pr.billboards)) pr.billboards = pr.billboards.filter((q) => !Number.isFinite(q.x) || free(q.x, q.z, 12));
  if (Array.isArray(pr.lamps)) {
    pr.lamps = pr.lamps.filter((q) => free(q[0], q[1], 6.2));
    const r1 = (v) => Math.round(v * 10) / 10;
    for (const l of lines) { let acc = 14, side = 1; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / n, uz = (b[1] - a[1]) / n; acc += n; if (acc < 36) continue; side = -side; const o = 6.4 * side, x = b[0] - uz * o, z = b[1] + ux * o; if (pr.lamps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12)) { acc = 0; continue; } if (Math.hypot(x - ROADS.cross.x, z - ROADS.cross.z) < 16 || (Math.abs(x - CARGO.gate.x) < 30 && z > 3318 && z < 3350) || (z > 3930 && x > LOOKOUT.stairs.x1 - 3 && x < LOOKOUT.pad.x1 + 2) || (Math.abs(x - PARK.gate.x) < 9 && z < 3926)) continue; acc = 0; let h = Math.atan2(uz * side, ux * side); if (h < 0) h += PI * 2; pr.lamps.push([r1(x), r1(z), Math.round(h * 1e3) / 1e3]); } }
  }
  if (Array.isArray(world.poi)) for (const q of [
    { id: CARGO.id, kind: 'place', name: CARGO.name, x: 1186.5, z: 3326, heading: 2.5, building: H.bld },
    { id: PARK.id, kind: 'place', name: PARK.name, x: 2690, z: 3921, heading: 0, building: null },
    { id: 'air_park_view', kind: 'place', name: 'מצפה המטוסים', x: 2256, z: 3932, heading: 0, building: null },
    { id: MAINT.id, kind: 'place', name: MAINT.name, x: 1849, z: 3826, heading: PI, building: null },
  ]) if (!world.poi.some((p) => p.id === q.id)) world.poi.push(q);
  flattenCrossing(world.rail && world.rail.freight, ROADS.cross);
  world.airfieldExt = { edges };
  return world;
}

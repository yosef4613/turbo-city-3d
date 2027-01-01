// r10-cargo (189): אזור התובלה וחניון המטוסים — המקום והפריסה. קוד טהור, בלי three ובלי מצב: אותו קלט → אותה פריסה.
// הצירים של העולם: X מזרחה, Z דרומה; heading ‏0 צפון, עם כיוון השעון. הכול על משטח ישר, גובה 3.0 (shared/terrain.js · FLATS).
//
// איך משתמשים:
//   extendAirport(L, { filletPath, standOriginZ }) — שורה אחת בסוף airportLayout (שני העותקים של layout.js). מוסיף ל-L:
//     stands  — K3…K6 (מטען), באותו מבנה של K1, K2. שדות חדשים לכל עמדת מטען: load ‏'nose' | 'side', box ‏— לאן הגורר מביא את המכולה.
//     lines, paved, taxiEdges, fence, field — עם התוספות.
//     ga      — חמש עמדות לתעופה כללית (A1…A5), שטח ריק שמור ל-184. לא ב-stands, כי הסוגים שלהן אצל 184.
//     park    — חניון המטוסים: stands (P01…), lane, westX, eastX, hold (ראו PARK).
//     cargo   — CARGO.
//   parkIn / parkPush / parkOut — פינות של מסלולים בשביל filletPath.
// התנועה סביב החניון היא חד־סטרית, ולכן אף פעם אין שניים זה מול זה:
//   שער → ציר ההסעה מערבה → חוצים את המסלול ב-x=1040 → ציר החניון מזרחה → עמדה → (דחיפה) → מזרחה → חוצים ב-x=2615 → ציר ההסעה מערבה → שער.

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
  exit: { x: 1050, z: 3353, half: 6 },                         // שער היציאה למשאיות: מהחצר צפונה אל הכביש, בכיוון אחד
  // חצר המכולות: ממערב לשער. ‏rows — מרכזי השורות (המכולות לאורך x), ‏slots — מרכזי המקומות, rails — מסילות המנוף (railX — מאיפה עד איפה)
  yard: { x0: 1052, x1: 1216, z0: 3355, z1: 3408, rows: [3376, 3379, 3382, 3385], slots: [1092, 1106, 1120, 1134, 1148, 1162], tiers: 3, tractorZ: 3389.5, truckZ: 3371.5, rails: [3368, 3394], railX: [1078, 1200], span: 26 },
  // עמודי התאורה הגבוהים: ברווחים שבין הכנפיים ומחוץ לכל נתיב (הבדיקה: tests/airport/cargo_hall.mjs)
  masts: [[1072, 3360], [1072, 3401], [1130, 3412], [1186, 3360], [1177, 3424], [1247, 3424], [1318, 3424], [1396.5, 3418], [1493, 3424], [1588, 3424]],
  crane: { x: 1560, z: 3393, drop: 3402.7, legOut: 16.5 },     // עגורן הרכבת (traffic/port): מוריד אל הדרך הפנימית. הרגל הדרומית ב-3409.5
  staging: { x0: 1403, x1: 1477, z0: 3471, z1: 3496 },         // רחבת ההמתנה למשטחים ולכלים, מדרום למסוף
  types: { nose: NOSE, side: SIDE, small: SMALL },
};
const K = (n, x, cls, load, types, zNose = 3435) => ({
  id: 'K' + n, name: 'מטען ' + n, gate: null, airline: null, cargo: true, x, zNose, cls, types, bridge: null, load,
  // המקום של המכולה לפני העלייה: באף — על הדרך, מול האמצע; בדלת הצד — בצד שמאל (מערב), ליד המעמיס. h — כיוון הגורר
  box: load === 'nose' ? { x, z: 3418, h: PI } : { x: x - (cls === 'E' ? 20 : 9), z: cls === 'E' ? 3452 : 3446, h: PI },
});
/** העמדות החדשות. ‏K1, K2 הקיימות מקבלות load ו-box ב-extendAirport */
export const CARGO_STANDS = [
  K(3, 1360, 'E', 'nose', NOSE), K(4, 1283, 'E', 'side', SIDE), K(5, 1211, 'E', 'side', SIDE), K(6, 1157, 'C', 'side', SMALL, 3438),
];
// תעופה כללית (184): שלושה סילוני מנהלים ושני מטוסים קלים, מערבית לעמדות המטען. w — רוחב פנוי לכל עמדה
export const GA_STANDS = [[1, 1126, 23], [2, 1103, 23], [3, 1080, 23], [4, 1062, 13], [5, 1049, 13]].map(([n, x, w]) => ({
  id: 'A' + n, name: 'תעופה כללית ' + n, gate: null, airline: null, ga: true, x, zNose: w > 20 ? 3476 : 3484, cls: 'A', w, types: [], bridge: null }));
export const GA_APRON = { x0: 1040, x1: 1139, z0: 3466, z1: 3511 };

// ---------------------------------------------------------------- חניון המטוסים
// שתי שורות, והציר באמצע. בשורה הצפונית האף לצפון (h=0), בדרומית לדרום (h=π): נכנסים מהציר עם האף קדימה ויוצאים בדחיפה.
const WIDTH = { F: 80, E: 73, C: 42 };
const WIDE = ['AC-MW-01', 'AC-XW-01', 'AC-LG-01', 'AC-XG-01', 'AC-CG-01'], NARROW = ['AC-NB-01', 'AC-RJ-01', 'AC-QJ-01', 'AC-TP-01', 'AC-TB-01'];
const ROW_N = 'FCCCEECCCEECCEECCCEECCC', ROW_S = 'CCCEECCCEECCCEEECCCEECCC';
export const PARK = {
  id: 'air_park', name: 'חניון המטוסים',
  lane: 3790, w: 25, westX: 1040, eastX: 2615,                  // ציר החניון ושני החיבורים שחוצים את המסלול
  holdS: 3650,                                                 // קו ההמתנה הדרומי ב-eastX (חוצים צפונה)
  zN: 3677, zS: 3903,                                          // קווי האפים
  box: { x0: 1240, x1: 2566, z0: 3672, z1: 3908 },             // הריצוף
  service: { z: 3911, hw: 2.4 },                               // הדרך שלאורך הגדר, מבפנים
  gate: { x: 1246, z: 3914, half: 5 },
};
function rowOf(seq, z, h) {
  const tot = [...seq].reduce((a, c) => a + WIDTH[c], 0), out = []; let x = (PARK.box.x0 + PARK.box.x1) / 2 - tot / 2;
  for (const c of seq) { const w = WIDTH[c]; out.push({ x: x + w / 2, zNose: z, h, cls: c, w, types: c === 'F' ? ['AC-HC-01', ...WIDE] : c === 'E' ? WIDE : NARROW }); x += w; }
  return out;
}
/** ‏47 עמדות: P01…P23 בצפון, P24…P47 בדרום. ‏h — כיוון האף */
export const PARK_STANDS = [...rowOf(ROW_N, PARK.zN, 0), ...rowOf(ROW_S, PARK.zS, PI)].map((s, i) => ({ id: 'P' + String(i + 1).padStart(2, '0'), name: 'חניון ' + (i + 1), n: i + 1, gate: null, airline: null, park: true, bridge: null, ...s }));

/** גלגל האף בעמדת חניון (I — השורה של הסוג ב-PLANE_INFO) */
export const parkNoseZ = (s, I) => s.zNose - Math.cos(s.h) * I.noseZ;
/** המקום של מטוס חונה: גלגל האף nx, nz · מרכז הגלגלים הראשיים x, z · heading */
export const parkPose = (s, I) => { const nz = parkNoseZ(s, I), c = Math.cos(s.h); return { nx: s.x, nz, x: s.x, z: nz + c * I.mainZ, heading: s.h }; };
/** גלגל האף: מהציר הראשי (p0 = [x, z], tz — הקו שלו) אל העמדה. רדיוסים: [0, 26, 26, 25, 0] */
export const parkIn = (s, I, p0, tz) => [p0, [PARK.westX, tz], [PARK.westX, PARK.lane], [s.x, PARK.lane], [s.x, parkNoseZ(s, I)]];
/** הגלגלים הראשיים בדחיפה לאחור: אל הציר, והאף פונה מזרחה. רדיוס 34 */
export const parkPush = (s, I) => [[s.x, parkPose(s, I).z], [s.x, PARK.lane], [s.x - 44, PARK.lane]];
/** גלגל האף: מהציר של החניון (x0) אל עמדה g ברחבה. רדיוסים: [0, 28, 28, 25, 0] */
export const parkOut = (x0, g, zNoseWheel, tz) => [[x0, PARK.lane], [PARK.eastX, PARK.lane], [PARK.eastX, tz], [g.x, tz], [g.x, zNoseWheel]];

// ---------------------------------------------------------------- הדרכים הציבוריות (נכנסות לגרף הכבישים של העולם)
// דרך המטענים: מהשדרה שמדרום לנמל, ממערב למסילה, חוצה אותה במחסום, ועד דרך הטרמינל. דרך החניון: ממנה, סביב קצה המסלול, אל השער והמצפה
export const ROADS = {
  cargo: { name: 'דרך המטענים', from: [1182.7, 3054.4], to: [1640, 3345],
    a: [[1182.7, 3054.4], [1182.7, 3290]],
    b: [[1182.7, 3290], [1204, 3290], [1246, 3290], [1272, 3296], [1300, 3316], [1326, 3336], [1356, 3345], [1640, 3345]] },
  cross: { x: 1226.4, z: 3290 },                               // המפגש עם מסילת המשא
  park: { name: 'דרך החניון',
    a: [[1182.7, 3290], [1182.7, 3318]],                        // עד הפנייה לשער התובלה
    b: [[1182.7, 3318], [1174, 3334], [1152, 3341], [1010, 3345], [962, 3362], [928, 3398], [908, 3450], [905, 3520], [905, 3850], [916, 3892], [946, 3918], [990, 3926], [1246, 3926]],
    c: [[1246, 3926], [1900, 3926]] },
  lookout: { x: 1900, z: 3942, heading: 0 },                   // המצפה, על הסוללה שמדרום לדרך
};
export const FENCE = { x0: 926, zN: 3388, z1: 3914 };

/** מוסיף לפריסה של השדה. F — הפונקציות filletPath, standOriginZ של layout.js */
export function extendAirport(L, F) {
  if (!L || L.cargo || L.terminal.x0 !== 1690 || L.runway.z !== 3600) return L; // עולם אחר (בדיקות)
  const { taxi: T, runway: R } = L, xy = (p) => [p.x, p.z], hw = T.w / 2, P = PARK, pw = P.w / 2;
  for (const s of L.stands) if (s.id === 'K1' || s.id === 'K2') { const q = K(+s.id[1], s.x, 'E', s.id === 'K1' ? 'nose' : 'side', s.types); s.load = q.load; s.box = q.box; }
  for (const s of CARGO_STANDS) {
    L.stands.push({ ...s, types: s.types.slice(), box: { ...s.box } });
    const zA = T.z - 26; L.lines.push([[s.x, F.standOriginZ(s, 'AC-NB-01') - 2], [s.x, zA]]);
    for (const d of [-1, 1]) L.lines.push(F.filletPath([[s.x, zA - 1], [s.x, T.z], [s.x + d * 40, T.z]], 25, 2).map(xy));
  }
  for (const s of GA_STANDS) { L.lines.push([[s.x, s.zNose + 3], [s.x, T.z - 12]], F.filletPath([[s.x, T.z - 13], [s.x, T.z], [s.x + 20, T.z]], 12, 2).map(xy)); }
  // החניון: הציר, החיבורים והעמדות
  const rs = R.z + R.w / 2, x0 = P.westX, x1 = P.eastX;
  L.lines.push(F.filletPath([[x0, R.z], [x0, P.lane], [x0 + 80, P.lane]], 26, 3).map(xy), [[x0 + 80, P.lane], [x1 - 80, P.lane]], F.filletPath([[x1 - 80, P.lane], [x1, P.lane], [x1, R.z]], 28, 3).map(xy));
  for (const s of PARK_STANDS) { const c = Math.cos(s.h), zA = P.lane - c * 26; L.lines.push([[s.x, s.zNose + c * 7], [s.x, zA]], F.filletPath([[s.x, zA], [s.x, P.lane], [s.x - 40, P.lane]], 25, 2).map(xy)); }
  L.taxiEdges.push([[x0 - pw, rs + 8], [x0 - pw, P.lane - 20]], [[x0 + pw, rs + 8], [x0 + pw, P.lane - pw - 12]], [[x1 + pw, rs + 8], [x1 + pw, P.lane - 20]], [[x1 - pw, rs + 8], [x1 - pw, P.lane - pw - 12]],
    [[x0 + 14, P.lane + pw], [P.box.x0 - 8, P.lane + pw]], [[x0 + 30, P.lane - pw], [P.box.x0 - 8, P.lane - pw]], [[P.box.x1 + 4, P.lane + pw], [x1 - 14, P.lane + pw]]);
  L.paved.push(
    rect(1140, 3428, 1400, T.z - hw + 0.5), rect(1400, CARGO.hall.z1, 1481, T.z - hw + 0.5),      // עמדות K3–K6, והרחבה שמדרום למסוף
    rect(GA_APRON.x0, GA_APRON.z0, 1140.5, T.z - hw + 0.5),
    rect(x0 - pw, rs - 2, x0 + pw, P.lane + pw), rect(x1 - pw, rs - 2, x1 + pw, P.lane + pw),      // החיבורים
    rect(x0 - pw, P.lane - pw, P.box.x0 + 0.5, P.lane + pw), rect(P.box.x1 - 0.5, P.lane - pw, x1 + pw, P.lane + pw),
    rect(P.box.x0, P.box.z0, P.box.x1, P.box.z1),
  );
  L.ga = GA_STANDS; L.cargo = CARGO; L.park = { ...P, stands: PARK_STANDS };
  // הגדר: מצפון למסילה, ודרומה עד אחרי החניון. ‏gap — פתוחה עד הנקודה הבאה: המסילה, שער הכניסה ושער היציאה של התובלה
  const gap = (x, z) => { const p = [x, z]; p.gap = true; return p; };
  const f = FENCE, t = L.terminal, e = L.field.x1;
  L.field = { ...L.field, x0: f.x0, z1: f.z1 };
  L.fence = [[t.x0, 3400], [1666, 3400], [1645, f.zN], [1312, f.zN], [1282, 3377], gap(1248.8, 3347), [1238.4, 3345.2], gap(1211.6, 3346.8), [1200.4, 3353.2], [1190, 3348.6], [1160, 3352], gap(1056.5, 3353), [1043.5, 3353], [1012, 3355], [970, 3372], [940, 3406], [f.x0, 3446], [f.x0, 3864], [934, 3884], [958, 3906], [990, f.z1], [e, f.z1], [e, 3400], [t.x1, 3400]];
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
export const roadLines = () => [ROADS.cargo.a, ROADS.cargo.b, ROADS.park.a, ROADS.park.b, ROADS.park.c].map((p) => smoothRoad(p));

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
  const [a, b, c, d, e] = roadLines(), at = (p) => p[p.length - 1], nX = node(...at(a)), nG = node(...at(c)), nP = node(...at(d)), nV = node(...at(e), 'end');
  term.kind = 'junction';
  return [mk(nJ, nX, a, ROADS.cargo.name), mk(nX, term.id, b, ROADS.cargo.name), mk(nX, nG, c, ROADS.park.name), mk(nG, nP, d, ROADS.park.name), mk(nP, nV, e, ROADS.park.name)].map((q) => q.id);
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
  const inBox = (x, z) => (x > FENCE.x0 - 2 && x < 2640 && z > 3392 && z < FENCE.z1 + 2) || (x > Y.x0 - 4 && x < Y.x1 + 4 && z > Y.z0 - 4 && z < Y.z1 + 4) || segDist(drv, x, z) < 7 || (x > 1215 && x < 1245 && z > 3345 && z < 3368) || Math.hypot(x - ROADS.lookout.x, z - ROADS.lookout.z) < 24;
  const free = (x, z, r) => !inBox(x, z) && !lines.some((l) => segDist(l, x, z) < r);
  if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter((q) => free(q[0], q[1], 11));
  if (Array.isArray(pr.billboards)) pr.billboards = pr.billboards.filter((q) => !Number.isFinite(q.x) || free(q.x, q.z, 12));
  if (Array.isArray(pr.lamps)) {
    pr.lamps = pr.lamps.filter((q) => free(q[0], q[1], 6.2));
    const r1 = (v) => Math.round(v * 10) / 10;
    for (const l of lines) { let acc = 14, side = 1; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / n, uz = (b[1] - a[1]) / n; acc += n; if (acc < 36) continue; side = -side; const o = 6.4 * side, x = b[0] - uz * o, z = b[1] + ux * o; if (Math.hypot(x - ROADS.cross.x, z - ROADS.cross.z) < 16 || (Math.abs(x - CARGO.gate.x) < 30 && z > 3318 && z < 3350)) continue; acc = 0; let h = Math.atan2(uz * side, ux * side); if (h < 0) h += PI * 2; pr.lamps.push([r1(x), r1(z), Math.round(h * 1e3) / 1e3]); } }
  }
  if (Array.isArray(world.poi)) for (const q of [
    { id: CARGO.id, kind: 'place', name: CARGO.name, x: 1186.5, z: 3326, heading: 2.5, building: H.bld },
    { id: PARK.id, kind: 'place', name: PARK.name, x: 1246, z: 3921, heading: 0, building: null },
    { id: 'air_park_view', kind: 'place', name: 'מצפה המטוסים', x: 1894, z: 3932, heading: 0, building: null },
  ]) if (!world.poi.some((p) => p.id === q.id)) world.poi.push(q);
  world.airfieldExt = { edges };
  return world;
}

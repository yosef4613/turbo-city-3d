// כפר הנשר (פרק 8, מכונה 136): כל הנקודות של הסיפור בצפון, במקום אחד. מי שמזיז את הקרקע (shared/north.js, מכונה 121) משנה רק כאן.
// בלי three ובלי DOM. מטרים, X מזרחה, Z דרומה. כיוון h: ‏0 צפון, עם כיוון השעון.
const D = Math.PI / 180;

// ---------- הדרכים: נקודות ציר ----------
export const WAY = {
  // הדרך הנכונה: מקצה "רחוב הכפר" של כפר האגם, סביב הגבעה, אל השער
  nesher: [[1566, -714], [1520, -716], [1475, -730], [1440, -742], [1478, -768], [1530, -788], [1580, -805], [1620, -832], [1640, -870], [1625, -905], [1582, -926], [1540, -945], [1480, -955], [1440, -964], [1405, -946], [1330, -912]],
  // הדרך הישנה של המשאיות: נגמרת במים, איפה שהיה הגשר
  trucks: [[1440, -742], [1395, -762], [1358, -779], [1346.5, -790], [1343, -803]], // הקצה כמעט ישר, שמשאית תיכנס לגשר בלי לתפוס במעקה
  bank: [[1330, -912], [1341, -888], [1343, -861]], // מהרחבה אל הגדה הצפונית
  dead2: [[1625, -905], [1652, -925], [1668, -950]],
  dead3: [[1480, -955], [1484, -925], [1470, -900]],
};
export const EDGE = { x: 1560, z: -714, h: -92 * D };          // קצה המפה: סוף הכביש הסלול
export const VILLAGE = { x: 1330, z: -912, r: 50 };
export const WATER = { x: 1340, z: -832, rx: 125, rz: 24, y: 12, bed: 3.2 }; // האגם הצר שלפני הכפר
export const MAP8 = { open: false };                            // הדרך כבר מופיעה במפה (הדגל north_road; ch8_north.js מעדכן, ui/mapdata.js מצייר)
export const BRIDGE = { x: 1343, z0: -803, z1: -861 };          // מהגדה הדרומית אל הצפונית

// ---------- הפיצולים: איפה האבן, לאן המקור מצביע, ומה בצד הלא נכון ----------
// near — מרחק מהאבן שבו "מצאנו אותה"; to — הנקודה הבאה בדרך הנכונה
export const STONES = [
  { id: 'edge', x: 1553, z: -721, to: [1475, -730] },
  { id: 's1', x: 1433, z: -749.5, to: [1478, -768], dead: 'trucks', sign: ['לא.'], at: [1349, -797] },
  { id: 's2', x: 1633, z: -910, to: [1582, -926], dead: 'dead2', sign: ['גם לא', 'כאן.'], at: [1666, -947], moss: true },
  { id: 's3', x: 1475, z: -963.5, to: [1440, -964], dead: 'dead3', sign: ['אתה עקשן.', 'חזור.'], at: [1471, -903] },
  { id: 's4', x: 1431, z: -967, to: [1405, -946] },
];
export const DEER = { x: 1462, z: -959.5, h: 100 * D, out: [1452, -978] }; // הצבי: בדיוק באמצע הדרך הנכונה, אחרי האבן השלישית
export const GATE = { x: 1396, z: -942, h: 64.5 * D };           // הפנים של השער אל הבאים

// ---------- הכפר ----------
const at = (deg, r) => [VILLAGE.x + Math.sin(deg * D) * r, VILLAGE.z - Math.cos(deg * D) * r];
const house = (deg, r, o = {}) => { const p = at(deg, r); return { x: p[0], z: p[1], a: deg * D + Math.PI, w: 9.4, d: 7.2, ...o }; };
// שמונה בתים סביב הרחבה. a — לאן פונה החזית. הסדר — הסדר שבו החלונות נדלקים
export const HOUSES = [
  house(262, 33, { who: 'baruch' }), house(286, 35, { w: 8.4 }), house(312, 34), house(338, 35, { w: 10.4, who: 'shimon' }), house(5, 34, { w: 8.6 }), house(32, 35), house(100, 33, { w: 8.8 }), house(130, 34),
];
export const FOUNDER = house(352, 47, { w: 5.6, d: 5.2 });       // הבית הקטן עם הדלת הכחולה
export const MILL = { x: 1287, z: -866.5, h: 180 * D, y: 0 };     // הטחנה: הפנים אל המים
export const PIER = { x: 1378, z: -853, len: 13 };
export const SPRING = { x: 1258, z: -906 };                       // מאיפה המים באים
export const FENCE = { x: 1302, z: -872 };                        // הגדר השבורה: לשם באים בערב
// מרחק (בערך, מ') מקו המים: שלילי במים
export function edge8(x, z) {
  const dx = (x - WATER.x) / WATER.rx, dz = (z - WATER.z) / WATER.rz, r = Math.sqrt(dx * dx + dz * dz); if (r > 6) return 300;
  const a = Math.atan2(dz, dx), k = 1 + 0.05 * Math.sin(a * 4 + 0.6) + 0.035 * Math.sin(a * 9 + 2);
  return (r / k - 1) * (r > 0.02 ? Math.sqrt((dx * dx * WATER.rx * WATER.rx + dz * dz * WATER.rz * WATER.rz) / (r * r)) : WATER.rz) * k;
}
export const inWater8 = (x, z) => x > WATER.x - 145 && x < WATER.x + 145 && z > WATER.z - 34 && z < WATER.z + 34 && edge8(x, z) < 0;
export function ring8(n = 64, off = 0) {
  const o = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); let lo = 4, hi = 260; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (edge8(WATER.x + c * m, WATER.z + s * m) < off) lo = m; else hi = m; } o.push([WATER.x + c * lo, WATER.z + s * lo]); }
  return o;
}
export const near8 = (x, z, r = 0) => Math.abs(x - 1450) < 260 + r && Math.abs(z + 850) < 180 + r;
/** דרך ל-GPS אל הכפר (tail) וממנו (head), לאורך WAY.nesher — רשת הכבישים נגמרת ב-EDGE. רק אחרי שהדרך במפה (MAP8). כמו farmWay */
export function villageWay(p, t) {
  if (!MAP8.open) return null; const N = WAY.nesher, in8 = (q) => near8(q.x, q.z) && q.x < EDGE.x, vil = (q) => Math.hypot(q.x - VILLAGE.x, q.z - VILLAGE.z) < VILLAGE.r + 12, inT = in8(t), inP = in8(p); if (!inT && !inP) return null;
  const on = (q) => { let b = null, bd = 1e9; for (let i = 0; i < N.length - 1; i++) { const [ax, az] = N[i], dx = N[i + 1][0] - ax, dz = N[i + 1][1] - az, u = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / (dx * dx + dz * dz))), x = ax + dx * u, z = az + dz * u, d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = { i, at: [x, z], s: i + u }; } } return b; };
  const T = inT ? on(t) : null, P = inP ? on(p) : null, end = [t.x, t.z], me = [p.x, p.z], start = { x: N[0][0], z: N[0][1] };
  if (T && P) { if (vil(p) && vil(t)) return { tail: [end] }; return { tail: P.s <= T.s ? [P.at, ...N.slice(P.i + 1, T.i + 1), T.at, end] : [P.at, ...N.slice(T.i + 1, P.i + 1).reverse(), T.at, end] }; }
  return T ? { via: start, tail: [...N.slice(1, T.i + 1), T.at, end] } : { from: start, head: [me, P.at, ...N.slice(0, P.i + 1).reverse()] };
}

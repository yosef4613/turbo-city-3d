// הטרמינל — הצד של העיר (landside): הפריסה המשותפת. קוד טהור (בלי three ובלי מצב): אותו קלט (world + פריסת שדה התעופה) → אותה פריסה.
// בשימוש של שני צדדים: city/airport/landside/* מצייר לפיה, ו-tools/worldgen/landside.mjs מוסיף לפיה נתוני עולם
// (תחנות אוטובוס בקו 2, דקלים, פנסים ורכבים חונים) — כך שהאוטובוסים באמת עוצרים בתחנות והעצים/פנסים באים מהמערכות הרגילות.
// צירים: X מזרחה, Z דרומה, Y למעלה. הטרמינל: x 1690–2110, החזית הצפונית (צד העיר) ב-z=3376, הדלת הראשית ב-x=1900.
// דרך הטרמינל (רחוב, z=3345) עוברת לאורך החזית; שדרות שדה התעופה (x=1900) יורדות אליה מצפון.
// מה נלקח מהמשחק הקודם (docs/old_game/04_places_systems.md, שורות 54, 63, 64; 02_interiors_services.md שורות 26–28):
//   "הורדה ואיסוף — מפרץ הטרמינל", "תחנת השאטל — חניון ארוך", "חניה קצרה בכיכר הטרמינל", "איסוף מוניות בטרמינל" (quarry/brands/places.js),
//   S16-HOTEL (קבלה, גגון), S16-RENT (קיוסק השכרה, 11 רכבים), S16-AIR1 (גשר הולכי רגל מעל השדרה), ST-20 (מפרץ הטרמינל).

import { rentCar } from '../../../../shared/landrent.js'; // ארבע חברות ההשכרה, שורה לכל אחת (r10-landside)

const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const r1 = (v) => Math.round(v * 10) / 10;

/** צבעי הרכבים החונים (ללא ורוד/סגול בוהק — רגיל ושקט) */
const CAR_COLORS = ['#e9e9ea', '#c9ccd0', '#2b2e33', '#a42a2a', '#2f5b9a', '#7a8087', '#d8d2c0', '#355e3b', '#b5651d', '#e1e3e6', '#4a4f57', '#1f3b6e'];

/** סוגי המרכבים: hatch, sedan, suv, van — מידות (מ') */
export const CAR_TYPES = {
  hatch: { L: 3.9, W: 1.7, H: 1.45 },
  sedan: { L: 4.6, W: 1.8, H: 1.42 },
  suv: { L: 4.6, W: 1.9, H: 1.7 },
  van: { L: 5.0, W: 1.95, H: 1.95 },
};

/** מקצה שורות חנייה: מחזיר מקומות {x, z, h (כיוון: 0 צפון), row} לשורה לאורך ציר (ax,az)→(bx,bz) */
function stallRow(ax, az, bx, bz, w, head, row, out) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / w);
  const ux = (bx - ax) / L, uz = (bz - az) / L;
  const off = (L - n * w) / 2;
  for (let i = 0; i < n; i++) out.push({ x: ax + ux * (off + (i + 0.5) * w), z: az + uz * (off + (i + 0.5) * w), h: head, row });
}

/** צבע/סוג לרכב חונה (הסתברויות) */
function pickCar(r, kinds = ['hatch', 'hatch', 'sedan', 'sedan', 'sedan', 'suv', 'suv', 'van']) {
  return { type: kinds[Math.floor(r() * kinds.length)], color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] };
}

export function landsideLayout(world, L) {
  if (!L || !L.terminal) return null;
  const G = L.ground, T = L.terminal;
  const zN = T.zFace - 52;                       // החזית הצפונית של הטרמינל (3376)
  const cx = Math.round((T.x0 + T.x1) / 2);      // הדלת הראשית (1900)
  const edges = ((world && world.roads && world.roads.edges) || []).filter((e) => e.name === 'דרך הטרמינל');
  let rz = 3345, rx0 = 1640, rx1 = 2156;
  if (edges.length) {
    const xs = [], zs = [];
    for (const e of edges) for (const p of e.pts) { xs.push(p[0]); zs.push(p[1]); }
    rx0 = Math.min(...xs); rx1 = Math.max(...xs); rz = zs.reduce((a, b) => a + b, 0) / zs.length;
  }
  const hwR = 5.5, curbS = rz + hwR;             // שפת הכביש בצד הטרמינל (3350.5)
  const roofEdge = zN - 4.5;                      // קצה הגג של הטרמינל (3371.5)
  const rng = mulberry(7310 + 35);

  // ---- הכיכר והמרכז ----
  const plaza = { x0: cx - 60, x1: cx + 60, z0: curbS, z1: roofEdge };
  // הגגון של הכניסה מרוכז סביב הדלת: x ±14. רצועת המעבר המקורה של מכונה 34 (x 1883–1887, רצפה +8.3 מ') נשארת פנויה
  const porch = { x0: cx - 12, x1: cx + 12, z0: zN - 12, z1: zN - 4.5, y: G + 8.8 };
  const corridor = { x0: 1880, x1: 1887.5, z0: 3298, z1: zN };   // המעבר של מכונה 34: מרכז x=1885, רוחב 4.2, רצפה +8.3 מ'
  const fountain = { x: cx, z: curbS + 8.1, r: 4.6 };
  const walk = { x0: cx - 8, x1: cx + 8 };         // מעבר הכניסה — נשאר פנוי (דלת הטרמינל)

  // ---- מפרצי ההורדה והאיסוף ----
  const bayDepth = 7;
  const west = { x0: T.x0 + 8, x1: plaza.x0 - 8, z0: curbS, z1: curbS + bayDepth, walkZ1: roofEdge, name: 'הורדה' };
  const east = { x0: plaza.x1 + 8, x1: T.x1 - 6, z0: curbS, z1: curbS + bayDepth, walkZ1: roofEdge, name: 'איסוף' };

  // ---- תחנת המוניות (המפרץ המזרחי): הרכבים פונים מזרחה (נסיעה בימין), ראש התור במזרח ליד הסדרן והסככה ----
  const laneZ = curbS + 5.4;   // ציר הרכבים בתוך המפרץ (צמוד למדרכה)
  const taxi = { x0: east.x0 + 6, x1: east.x1 - 14, z0: east.z0, z1: east.z1, laneZ, queue: [], shelter: null, booth: null };
  for (let i = 0; i < 7; i++) taxi.queue.push({ x: taxi.x1 - 8 - i * 5.9, z: laneZ, h: Math.PI / 2 });
  taxi.shelter = { x: taxi.x1 - 30, z: curbS + bayDepth + 5.5, w: 26, d: 5 };
  taxi.booth = { x: taxi.x1 - 1.5, z: curbS + bayDepth + 2.6 };

  // ---- תחנות האוטובוס (על שדרות שדה התעופה, קו 2) ----
  // התחנות בצד ימין של הנסיעה: דרומה (לטרמינל) — המערבית; צפונה (חזרה) — המזרחית. 9.5 מ' מהציר כמו התחנות של worldgen.
  const avX = 1900, avHW = 8;
  const bus = [
    { id: 'bus_2_term_in', name: 'הטרמינל — הורדה (קו 2)', x: r1(avX - avHW - 1.5), z: 3311, side: -1, dir: 1, headingOut: r1(Math.PI / 2) },
    { id: 'bus_2_term_out', name: 'הטרמינל — איסוף (קו 2)', x: r1(avX + avHW + 1.5), z: 3311, side: 1, dir: -1, headingOut: r1(-Math.PI / 2 + Math.PI * 2) },
  ];

  // ---- חניון ארוך (מזרח) — החניון של הטרמינל ----
  const eastLot = { x0: 2174, x1: 2270, z0: 3306, z1: 3372, yTop: G + 0.45, name: 'חניון הטרמינל', code: 'P1', entryZ: rz, stalls: [], aisles: [], islands: [], masts: [], pv: [] };
  {
    const sw = 2.6, sd = 5.2, aisle = 6.4;
    // מודולים: שני טורים (עומק sd) ושביל ביניהם; כל המודולים לאורך x. שביל חוצה ב-z=3338…3352 (כניסה)
    const mods = [];
    for (let x = eastLot.x0 + 3; x + 2 * sd + aisle <= eastLot.x1 - 1; x += 2 * sd + aisle) mods.push(x);
    const sec = [[eastLot.z0 + 3, rz - 8], [rz + 8, eastLot.z1 - 3]];
    mods.forEach((mx, mi) => {
      for (const [za, zb] of sec) {
        // טור מערבי: האף של הרכב אל השביל (מזרחה = h π/2); טור מזרחי: אל השביל (מערבה = 3π/2)
        stallRow(mx + sd / 2, za, mx + sd / 2, zb, sw, Math.PI / 2, mi * 2, eastLot.stalls);
        stallRow(mx + sd + aisle + sd / 2, za, mx + sd + aisle + sd / 2, zb, sw, 3 * Math.PI / 2, mi * 2 + 1, eastLot.stalls);
      }
      eastLot.aisles.push({ x: mx + sd + aisle / 2, z0: eastLot.z0 + 1, z1: eastLot.z1 - 1 });
    });
    eastLot.mods = mods.map((mx) => ({ x0: mx, x1: mx + 2 * sd + aisle, sd, aisle }));
    // תורני תאורה בקצות המודולים
    for (const m of eastLot.mods) for (const z of [eastLot.z0 + 8, rz, eastLot.z1 - 8]) eastLot.masts.push({ x: m.x0 + sd + aisle / 2, z });
    // מצללות סולאריות: מודול אחד (המרוחק) — כיסוי טורים
    if (eastLot.mods.length) { const m = eastLot.mods[eastLot.mods.length - 1]; eastLot.pv.push({ x0: m.x0 - 0.4, x1: m.x1 + 0.4, z0: rz + 8, z1: eastLot.z1 - 3 }); }
  }
  eastLot.entry = { x: eastLot.x0 - 8, z: rz + 2.6, exitZ: rz - 2.6, boothX: eastLot.x0 - 8 };   // נסיעה בימין: נכנסים (מזרחה) בנתיב הדרומי

  // ---- השכרת רכב (מערב) ----
  // r10-landside: המגרש גדל מערבה עד x=1504 (shared/landlots.js · RENT), עם מעבר צפון–דרום ב-CROSS
  const CROSS = [1562, 1569], rentLot = { x0: 1504, x1: 1636, z0: 3294, z1: 3337, yTop: G + 0.42, name: 'השכרת רכב', stalls: [], kiosk: null, pylon: null };
  {
    // ארבע שורות: שתיים לכל האורך (פונות אל השביל שביניהן), ועוד שתיים בחלק המערבי; הקיוסק במזרח
    const sw = 2.8, sd = 5.0, z = rentLot.z0 + 2;
    stallRow(rentLot.x0 + 3, z + sd / 2, rentLot.x1 - 3, z + sd / 2, sw, Math.PI, 100, rentLot.stalls);
    stallRow(rentLot.x0 + 3, z + sd + 5.5 + sd / 2, rentLot.x1 - 3, z + sd + 5.5 + sd / 2, sw, 0, 101, rentLot.stalls);
    const z2 = z + 2 * sd + 5.5 + 5;
    stallRow(rentLot.x0 + 3, z2 + sd / 2, 1612, z2 + sd / 2, sw, Math.PI, 102, rentLot.stalls);
    stallRow(rentLot.x0 + 3, z2 + sd + 5.5 + sd / 2, 1612, z2 + sd + 5.5 + sd / 2, sw, 0, 103, rentLot.stalls);
    rentLot.stalls = rentLot.stalls.filter((s) => s.x < CROSS[0] - 1 || s.x > CROSS[1] + 1);
    rentLot.kiosk = { x: 1621, z: 3324, w: 14, d: 7, h: 3.6 };
    rentLot.pylon = { x: 1639, z: 3338.6 };
  }
  // הדרך אל ההשכרה והמלון (המשך דרך הטרמינל מערבה, 8 מ')
  const drive = { x0: 1564, x1: rx0, z: rz, w: 9, road: !!(world && world.airfieldExt) }; // road — דרך המטענים (189) כבר עוברת כאן

  // ---- מלון השדה (מערב, מול ההשכרה) ----
  const hotel = { x0: 1574, x1: 1664, z0: 3357, z1: 3376, floors: 5, h: 19.5, entrance: { x: 1640, z: 3357 }, canopy: { x0: 1624, x1: 1658, z0: 3350.5, z1: 3357.4, y: G + 5.0 } };

  // ---- רכבים בפיזור: חונים בחניון, בהשכרה, בתור המוניות ----
  const cars = [];
  const occ = (rowOcc) => rowOcc;
  for (const s of eastLot.stalls) {
    // ~62% תפוסים; הטורים הקרובים לכניסה תפוסים יותר
    const dist = Math.abs(s.x - eastLot.x0) / (eastLot.x1 - eastLot.x0);
    if (rng() < 0.78 - dist * 0.35) cars.push({ x: r1(s.x), z: r1(s.z), h: s.h + (rng() - 0.5) * 0.06, lot: 'east', ...pickCar(rng) });
  }
  { const nth = {}; rentLot.stalls.forEach((s, i) => {
    // כמעט מלא: שורה לכל חברה (shared/landrent.js)
    const n = nth[s.row] = (nth[s.row] ?? -1) + 1, c = rentCar(s.row, n, i);
    if (rng() < 0.93) cars.push({ x: r1(s.x), z: r1(s.z), h: s.h, lot: 'rent', i, ...c });
  }); }
  for (const q of taxi.queue) cars.push({ x: r1(q.x), z: r1(q.z), h: q.h, lot: 'taxi', type: 'sedan', color: '#f5b700', taxi: true });
  // כמה רכבים בהמתנה בהורדה (מפרץ מערבי) ובאיסוף
  for (const [x, z, h, t] of [[west.x0 + 24, laneZ, Math.PI / 2, 'sedan'], [west.x0 + 58, laneZ, Math.PI / 2, 'suv'], [west.x0 + 84, laneZ, Math.PI / 2, 'hatch']]) cars.push({ x, z, h, lot: 'bay', type: t, color: CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)] });

  // ---- דקלים וצמחייה (עולם: props.trees) ----
  const trees = [];
  for (let x = plaza.x0 + 6; x <= plaza.x1 - 4; x += 12) {
    if (Math.abs(x - cx) < 14) continue;
    trees.push([r1(x), r1(curbS + 2.6), 'palm']);
  }
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) trees.push([r1(cx + sd * (42 + k * 8)), r1(roofEdge - 1), 'palm']);
  // גינה מערבית ומזרחית (בצד המפרץ, בין הטרמינל לשביל)
  for (let x = west.x0 + 4; x <= west.x1 - 4; x += 14) trees.push([r1(x), r1(curbS + bayDepth + 2.6), 'palm']);
  for (let x = east.x0 + 4; x <= east.x1 - 24; x += 14) trees.push([r1(x), r1(curbS + bayDepth + 2.6), 'palm']);
  // מסביב לחניון ולהשכרה — עצי צל וקו דקלים בכניסה
  for (let z = eastLot.z0 + 4; z <= eastLot.z1; z += 14) trees.push([r1(eastLot.x1 + 3.5), r1(z), 'olive']);
  for (let x = eastLot.x0 + 4; x <= eastLot.x1; x += 16) trees.push([r1(x), r1(eastLot.z0 - 3), 'olive']);
  for (let x = rentLot.x0 + 3; x <= rentLot.x1; x += 14) trees.push([r1(x), r1(rentLot.z0 - 3.5), 'olive']);
  for (let x = hotel.x0 + 4; x <= hotel.x1 - 4; x += 12) if (x < hotel.canopy.x0 - 4 || x > hotel.canopy.x1 + 4) trees.push([r1(x), r1(hotel.z0 - 3), 'palm']);

  // הרצועה של המעבר המקורה: בלי עצים ופנסים (גבוהים מ-4.5 מ')
  const inCorr = (x, z) => x >= corridor.x0 - 2 && x <= corridor.x1 + 2 && z >= corridor.z0 && z <= corridor.z1;
  for (let i = trees.length - 1; i >= 0; i--) if (inCorr(trees[i][0], trees[i][1])) trees.splice(i, 1);

  // ---- פנסים (עולם: props.lamps = [x, z, heading]; מופנים אל הכביש) ----
  const lamps = [];
  // הכיכר והמפרצים: שורה בקצה המדרכה בין הכביש לכיכר + שורה לאורך קצה הגג
  for (let x = T.x0 + 22; x <= T.x1 - 10; x += 32) { if (Math.abs(x - cx) < 14) continue; lamps.push([r1(x), r1(curbS + bayDepth + 0.8), r1(Math.PI)]); }
  for (let x = plaza.x0 + 10; x <= plaza.x1 - 10; x += 24) lamps.push([r1(x), r1(curbS + 5.5), r1(Math.PI)]);
  // החניונים
  for (const m of eastLot.masts) lamps.push([r1(m.x), r1(m.z), 0]);
  for (let x = rentLot.x0 + 8; x <= rentLot.x1 - 4; x += 20) lamps.push([r1(x), r1(rentLot.z0 + 12.2), 0]);
  // הדרך אל המלון וההשכרה
  for (let x = drive.x0 + 10; x < rx0; x += 24) lamps.push([r1(x), r1(rz + 6.2), r1(Math.PI)]);

  for (let i = lamps.length - 1; i >= 0; i--) if (inCorr(lamps[i][0], lamps[i][1])) lamps.splice(i, 1);

  // ---- רכבים חונים לעולם (spawns.parked): החניון, ההשכרה והמפרצים ----
  const parked = cars.filter((c) => !c.taxi && c.lot !== 'bay').map((c) => ({ x: c.x, z: c.z, heading: r1(((c.h % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) }));

  return {
    G, zN, cx, curbS, roofEdge, corridor, road: { z: rz, x0: rx0, x1: rx1, hw: hwR },
    plaza, porch, fountain, walk, west, east, taxi, bus, avenue: { x: avX, hw: avHW },
    eastLot, rentLot, drive, hotel, cars, trees, lamps, parked,
    // נקודות לחיבור (מונית, הורדה): מרכז מפרץ ההורדה והמפרץ של המוניות
    points: { dropoff: { x: cx, z: curbS + 3.2 }, taxiRank: { x: taxi.queue[0].x, z: taxi.queue[0].z }, door: { x: cx, z: zN - 1.6 } },
  };
}

/** מקומות פנויים בחניון בשעה tod (שעות, 0–24): תפוסה גבוהה בבוקר/בערב, נמוכה בלילה */
export function lotFree(layout, tod) {
  const total = layout.eastLot.stalls.length;
  const h = ((tod % 24) + 24) % 24;
  const busy = 0.55 + 0.4 * Math.max(0, Math.sin(((h - 6) / 24) * Math.PI * 2)) - 0.12 * (h < 5 ? 1 : 0);
  const occ = Math.min(total, Math.round(total * Math.min(1, Math.max(0.15, busy))));
  return { total, free: Math.max(0, total - occ) };
}

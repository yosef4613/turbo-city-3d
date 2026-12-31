// שלט אמיתי לכל חנות (גרסה 2, סבב 2 — בקשת הבעלים: "כל חנות עם המותג שלה לפי המקום, כמו 471 המקומות של המשחק הקודם").
// מיפוי קבוע: בניין → מותג. אותו עולם → אותו מיפוי בכל טעינה (בלי Math.random ובלי תלות בסדר הטעינה).
//
// מה נלקח מהמשחק הקודם:
//   · G7_SHOP_BRAND (058_D3_C3_D4_p470.js) — "הרחובות" של החנויות: C2 (רחוב הקניון), D2 (השדרה), B4 (השכונה), B2 (האגם), E3 (התחנה)
//   · TCS12_ROWS (074v_signs12.js, quarry/brands/places.js) — 471 המקומות; לכל מותג — שמות המקומות שלו (המקום הראשי מקבל את השם)
//   · TCBR_BY_PLACE (074n_brands_game.js) — מקום ↔ מותג (הלוגו של המקום)
// ההתאמה ל-3D: המפה הישנה לא נלקחה (TURBO3D_START §3), לכן כל רובע ב-3D מקבל את הרחובות הישנים שדומים לו
// (המרכז ← השדרה D2 + A5; העיר העתיקה ← רחוב הקניון C2 + השכונה B4; המרינה ← החוף B6 + המרינה F3; הפרברים ← השכונה B4 + D3),
// ובתוך הרובע — חלוקה קבועה בלי שני שלטים זהים צמודים (רדיוס NEAR).
// עוגנים: 10 העסקים של הכלכלה (data/economy/econ.json — אותו בניין שהכלכלה בוחרת), תחנות הדלק, המלונות, קיוסק התחנה ליד תחנות הרכבת.
import { BRANDS } from '../../../quarry/brands/meta.js';
import { PLACES } from '../../../quarry/brands/places.js';
import { EXTRA } from './marks.js';
import { SHOP_ASSETS } from '../economy/assets.js';
import { PLAN } from './shops_plan.js';

// אסור בעיר (כללי הפרויקט): קולנוע ותאטרון — לא מקבלים שלט, גם אם הכלכלה מבקשת
export const BANNED = new Set(['cinema', 'theatre']);
const NEAR = 34; // מטרים: בתוך הרדיוס הזה — לא אותו מותג פעמיים (חוץ מהמותרים)
const SAME_OK = new Set(['fuel']); // תחנות דלק — אותה רשת, מותר

// הרחובות של המשחק הקודם לכל רובע: [מותג, משקל]. המשקל — כמה סניפים יחסית (רשת גדולה = יותר)
export const STREETS = {
  // השדרה (D2) + הכיכר (A5) + הבנק מ-C2
  downtown: [['bay', 3], ['eyes', 2], ['antenna', 2], ['books', 2], ['bistro', 3], ['vine', 2], ['post', 1], ['haircut', 2], ['cafe', 2], ['dept', 1], ['hq', 1], ['tech', 1], ['squaretower', 1]],
  // רחוב הקניון (C2) + השכונה (B4)
  oldtown: [['table', 3], ['cafe', 3], ['market', 3], ['corner', 3], ['flowers', 2], ['haircut', 2], ['books', 2], ['vine', 2], ['icecream', 2], ['sole', 2], ['cellar', 1], ['post', 1], ['tools', 1], ['bay', 1], ['eyes', 1], ['shibolet', 1], ['dept', 1], ['antenna', 1]],
  // החוף (B6) + המרינה (F3) + הטיילת (PR)
  marina: [['coastcafe', 3], ['fishmarket', 2], ['coastfishing', 2], ['fishing', 2], ['icecream', 2], ['boatrental', 1], ['marina', 1], ['cafe', 1], ['table', 1], ['flowers', 1]],
  // השכונה (B4) + D3
  suburbs: [['corner', 3], ['shibolet', 2], ['vine', 2], ['haircut', 2], ['market', 1], ['post', 1], ['flowers', 1], ['antenna', 1], ['tools', 1], ['cafe', 1], ['driverscafe', 1], ['sole', 1], ['books', 1], ['bay', 1], ['icecream', 1]],
  // הנמל והתעשייה הקלה (C4, C5, D4)
  port_airport: [['depot', 2], ['distribution', 1], ['metal', 1], ['tools', 1], ['driverscafe', 2], ['customs', 1]],
  // החווה (A6, D1)
  rural: [['farmmarket', 3], ['driverscafe', 1], ['tools', 1]],
  hills: [['cafe', 1], ['flowers', 1], ['icecream', 1], ['farmmarket', 1]],
  // האי (IS): חנות האי (dept), הדייגים
  island: [['fishmarket', 2], ['coastcafe', 1], ['fishing', 1], ['boatrental', 1], ['dept', 1]],
  sports: [['sportscenter', 2], ['cafe', 1], ['icecream', 1], ['driverscafe', 1]],
};
// המלונות: מלון הים (F3) במרינה, ובשאר — המלון השני (A5) / אכסניית ההר; המלון הגדול (D2) — העסק של הכלכלה
const HOTELS = { marina: ['seahotel', 'hotel2'], island: ['hostel'], hills: ['hostel'], default: ['hotel2', 'seahotel'] };

// השם של המקום הראשי של כל מותג: המקום הראשי ב-TCS12 (סיווג b), אחרת השם מ-G7_SHOP_BRAND
const G7_PLACE = { bay: 'C2-BANK', table: 'C2-RESTAURANT', vine: 'D2-PHARMACY', eyes: 'D2-OPTICS', corner: 'B4-CORNER', lakek: 'B2-KIOSK', stationk: 'E3-KIOSK', bistro: 'D2-BISTRO' };
export function placeOf(brand) {
  const nm = brandName(brand);
  const rows = PLACES.filter((r) => r[1] === brand);
  // עדיפות: השורה ששמה הוא שם המותג → מקום ראשי (b) שמכיל את השם → מקום ראשי כלשהו → כל שורה
  const best = rows.find((r) => r[0] === nm) || rows.find((r) => r[3] && r[3][0] === 'b' && String(r[0]).includes(nm)) || rows.find((r) => r[3] && r[3][0] === 'b') || rows[0];
  if (best) return { name: String(best[0]), area: best[5] || null };
  return G7_PLACE[brand] ? { name: nm, area: G7_PLACE[brand].split('-')[0] } : null;
}
export const brandInfo = (id) => BRANDS[id] || EXTRA[id] || null;
export const brandName = (id) => { const m = brandInfo(id); return m ? m.name : id; };

function centroid(poly) { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; }
function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// הבניינים שיכולים לקבל שלט חנות — אותו תנאי כמו ב-buildings.js (shop)
export const isShop = (b) => (b.use === 'mixed' || b.use === 'commercial' || b.use === 'hotel') && b.style !== 'hall' && b.style !== 'warehouse';

// 10 העסקים הוותיקים (עד 2.1) — העוגנים שלפיהם חולקו כל שאר השלטים בעיר. לא משנים: כל שינוי כאן מערבב מחדש 562 שלטים.
// הרשימה המלאה של הנכסים והבניינים: economy/assets.js (שלב 7). הבדיקה tests/city/signs.mjs משווה למה ש-economy.businesses() מחזיר.
export const ECON_BIZ = [["icecream", "icecream", "promenade", ["commercial", "mixed"], 0], ["cafe", "cafe", "city_square", ["commercial", "mixed"], 0], ["antenna", "antenna", "mall", ["commercial", "mixed"], 1], ["fishing", "fishing", "marina", ["commercial", "mixed"], 0], ["table", "table", "old_town_market", ["commercial", "mixed"], 0], ["market", "market", "old_town_market", ["commercial", "mixed"], 1], ["books", "books", "mall", ["commercial", "mixed"], 2], ["fuel", "fuel", "gas_station_1", ["commercial", "mixed", "industrial"], 0], ["hotel", "hotel", "promenade", ["hotel", "mixed", "commercial"], 0], ["mall", "mall", "mall", ["landmark", "commercial"], 0]];
// הבניין של כל עסק בכלכלה — אותו חישוב כמו economy/index.js locateBusinesses (הבניין של ה-POI, אחרת הקרובים עם use מתאים)
function economyAnchors(world, cent) {
  const out = [];
  const used = new Set();
  const poiOf = new Map((world.poi || []).map((p) => [p.id, p]));
  for (const [id, brand, poi, use, pk] of ECON_BIZ) {
    const b = { id, brand, poi, use, pick: pk };
    const p = poiOf.get(b.poi);
    if (!p) continue;
    const near = [];
    for (const bl of world.buildings || []) {
      if (!bl.poly || !bl.poly.length || used.has(bl.id)) continue;
      if (bl.poi && bl.poi !== b.poi) continue;
      const own = bl.poi === b.poi;
      if (!b.use.includes(bl.use) && !(own && b.use.includes('landmark'))) continue;
      const [cx, cz] = cent(bl);
      const d = Math.hypot(cx - p.x, cz - p.z);
      if (d < 160) near.push({ id: bl.id, d: own ? -1 : d });
    }
    near.sort((a, c) => a.d - c.d);
    const pick = near[Math.min(b.pick || 0, near.length - 1)] || null;
    if (pick) { used.add(pick.id); out.push({ bid: pick.id, brand: b.brand, biz: b.id }); }
  }
  return out;
}

/**
 * המיפוי הקבוע של העיר: Map(bid → { bid, brand, district, x, z, place (שם המקום הראשי או null), biz (עסק בכלכלה), why })
 * why: 'biz' | 'fuel' | 'hotel' | 'station' | 'street'
 */
export function buildShopMap(world) {
  const map = new Map();
  if (!world || !Array.isArray(world.buildings)) return map;
  const centers = new Map();
  const cent = (b) => { let c = centers.get(b.id); if (!c) { c = centroid(b.poly); centers.set(b.id, c); } return c; };
  const shops = world.buildings.filter((b) => isShop(b) && b.poly && b.poly.length >= 3);
  const byId = new Map(shops.map((b) => [b.id, b]));
  // רשת מרחבית לבדיקת השכנים
  const G = 64, grid = new Map();
  const cellKey = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  const put = (rec) => { const k = cellKey(rec.x, rec.z); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(rec); };
  const nearBrands = (x, z) => {
    const s = new Set(), gx = Math.floor(x / G), gz = Math.floor(z / G);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const r of grid.get((gx + i) + ',' + (gz + j)) || []) if (Math.hypot(r.x - x, r.z - z) < NEAR) s.add(r.brand);
    return s;
  };
  const set = (b, brand, why, extra = {}) => {
    const [x, z] = cent(b);
    const rec = { bid: b.id, brand, district: b.district || null, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, place: null, biz: null, why, ...extra };
    map.set(b.id, rec); put(rec);
    return rec;
  };
  // 0. בניין שהמותג שלו קבוע בהגדרה (הצפון, shared/north.js): b.shop — לא משתתף בחלוקה, ושאר העיר לא משתנה
  const fixed = shops.filter((b) => b.shop && brandInfo(b.shop)).map((b) => [set(b, b.shop, 'fixed'), b.shopName]);
  // 1. העסקים של הכלכלה (אותו בניין → אותו מותג בשלט ובטלפון)
  for (const a of economyAnchors(world, cent)) {
    const b = byId.get(a.bid);
    if (!b || map.has(b.id) || BANNED.has(a.brand) || !brandInfo(a.brand)) continue;
    set(b, a.brand, 'biz', { biz: a.biz });
  }
  // 2. תחנות הדלק — דלק טורבו (D3-FUEL, C4, C1)
  for (const b of shops) if (!map.has(b.id) && (b.style === 'gas' || (b.poi && /^gas_station/.test(b.poi)))) set(b, 'fuel', 'fuel');
  // 3. המלונות — לפי הרובע, בלי שניים זהים צמודים
  const hotels = shops.filter((b) => !map.has(b.id) && b.use === 'hotel').sort((a, c) => a.id - c.id);
  for (const b of hotels) {
    const list = HOTELS[b.district] || HOTELS.default;
    const [x, z] = cent(b);
    const nb = nearBrands(x, z);
    set(b, list.find((h) => !nb.has(h)) || list[0], 'hotel');
  }
  // 4. קיוסק התחנה (E3-KIOSK) — החנות הקרובה לכל תחנת רכבת (עד 120 מ')
  for (const st of (world.rail && world.rail.stations) || []) {
    let best = null, bd = 120;
    for (const b of shops) { if (map.has(b.id) || b.use === 'hotel') continue; const [x, z] = cent(b); const d = Math.hypot(x - st.x, z - st.z); if (d < bd) { bd = d; best = b; } }
    if (best && !nearBrands(...cent(best)).has('stationk')) set(best, 'stationk', 'station');
  }
  // 5. שאר החנויות — הרחובות של הרובע: תור קבוע (מעורבב פעם אחת לפי שם הרובע), הראשון בתור שאין לו שכן זהה — ולסוף התור
  const byDist = new Map();
  for (const b of shops) { if (map.has(b.id)) continue; const d = STREETS[b.district] ? b.district : 'suburbs'; if (!byDist.has(d)) byDist.set(d, []); byDist.get(d).push(b); }
  for (const [d, list] of [...byDist.entries()].sort((a, c) => (a[0] < c[0] ? -1 : 1))) {
    const deck = [];
    for (const [id, w] of STREETS[d]) if (brandInfo(id) && !BANNED.has(id)) for (let k = 0; k < w; k++) deck.push(id);
    const r = rng(hashStr('tc3d-shops:' + d));
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    list.sort((a, c) => (a.block ?? 1e9) - (c.block ?? 1e9) || a.id - c.id);
    for (const b of list) {
      const [x, z] = cent(b);
      const nb = nearBrands(x, z);
      let i = deck.findIndex((id) => !nb.has(id) || SAME_OK.has(id));
      if (i < 0) i = 0;
      const id = deck.splice(i, 1)[0];
      deck.push(id);
      set(b, id, 'street');
    }
  }
  // 6. עסקים חדשים עם פנים (סבב 4): מחליפים סניפים של המותגים הנפוצים, אחרי כל החלוקה — שאר העיר נשארת בדיוק כמו שהייתה
  freshShops(map);
  // 6ב. התוכנית הקבועה (r9-shops, tools/shop_plan.mjs): פחות סניפים לכל רשת, 89 מותגים נוספים, ולכל רחוב אופי. בניין שאינו בתוכנית נשאר כמו שהיה
  for (const id in PLAN) if (brandInfo(id)) for (const bid of PLAN[id]) { const r = map.get(bid); if (r && /^(street|fresh|hotel)$/.test(r.why)) { r.brand = id; r.why = 'plan'; } }
  // 7. הנכסים שקונים (economy/assets.js): כל אחד בבניין שלו, עם המותג שלו — אחרי כל החלוקה
  ownableShops(map);
  // שם המקום הראשי (TCS12 / G7) — לבניין הראשון של כל מותג (העסק של הכלכלה קודם)
  const first = new Map();
  for (const rec of [...map.values()].sort((a, c) => (a.why === 'biz' ? 0 : 1) - (c.why === 'biz' ? 0 : 1) || a.bid - c.bid)) {
    if (first.has(rec.brand)) continue;
    first.set(rec.brand, rec);
    const p = placeOf(rec.brand);
    if (p) rec.place = p.name;
  }
  for (const [rec, name] of fixed) if (name) rec.place = name;
  return map;
}

// [מותג, כמה סניפים, הרובעים]; רק חנויות רגילות (why 'street') של מותג נפוץ (יותר מ-24 סניפים), ובמרחק 260 מ' לפחות זו מזו
const FRESH = [['bakery', 9, ['oldtown', 'suburbs', 'downtown', 'marina']], ['garage', 6, ['suburbs', 'port_airport', 'oldtown', 'sports']], ['taxi', 5, ['downtown', 'suburbs', 'oldtown', 'marina']], ['toys', 5, ['oldtown', 'suburbs', 'downtown']], ['judaica', 6, ['oldtown', 'suburbs', 'downtown']],
  ['hats', 6, ['oldtown', 'downtown', 'suburbs', 'marina']], ['bags', 6, ['downtown', 'oldtown', 'suburbs', 'marina']], ['homeware', 6, ['suburbs', 'oldtown', 'downtown', 'marina']], ['hostel', 2, ['oldtown', 'suburbs']]]; // סבב 5 — בסוף, כדי שהקודמות לא יזוזו
function freshShops(map) {
  const count = new Map(); for (const r of map.values()) count.set(r.brand, (count.get(r.brand) || 0) + 1);
  const list = [...map.values()].filter((r) => r.why === 'street').sort((a, b) => hashStr('fresh' + a.bid) - hashStr('fresh' + b.bid));
  for (const [id, n, dist] of FRESH) {
    const got = [];
    for (const r of list) {
      if (got.length >= n) break;
      if (r.why !== 'street' || !dist.includes(r.district) || count.get(r.brand) <= 24 || got.some((q) => Math.hypot(q.x - r.x, q.z - r.z) < 260)) continue;
      count.set(r.brand, count.get(r.brand) - 1); r.brand = id; r.why = 'fresh'; got.push(r);
    }
  }
}

// מותג שעוד אין לו לוגו (brandInfo ריק) — השלט הקודם נשאר עד שהלוגו נכנס ל-marks.js
function ownableShops(map) {
  for (const r of map.values()) r.biz = null;
  for (const a of SHOP_ASSETS) {
    const r = map.get(a.bid);
    if (!r) continue;
    r.biz = a.id; r.why = 'biz';
    if (brandInfo(a.brand) && !BANNED.has(a.brand)) r.brand = a.brand;
  }
}

// סיכום (לבדיקות ולדוח)
export function shopStats(map) {
  const brands = new Map();
  for (const r of map.values()) brands.set(r.brand, (brands.get(r.brand) || 0) + 1);
  const why = {};
  for (const r of map.values()) why[r.why] = (why[r.why] || 0) + 1;
  return { shops: map.size, brands: brands.size, perBrand: Object.fromEntries([...brands.entries()].sort((a, b) => b[1] - a[1])), why };
}

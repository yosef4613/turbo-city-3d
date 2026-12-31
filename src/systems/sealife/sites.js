// הים החי (מכונה 139) — איפה רואים דגים מלמעלה, ואילו. טהור, בלי three.
// בכל עמדת דיג — המינים שבאמת נתפסים בה (data/fishing/species.json · shore / pond, ואותם מקדמים של engine.js: סלע, חול, נדירים),
// ולכן מי שרואה במים להקת דניס יודע מה מחכה לו כאן. הבחירה מתחלפת בכל יום משחק.
import { pointInPoly } from '../../shared/terrain.js';
import { palmPlan, palmXZ } from '../../shared/palm.js';
import { LAKE, inLake, lakeRing } from '../../shared/north.js';

const RARE = { 'FS-SE-05': 1, 'FS-SE-07': 1, 'FS-SE-12': 1, 'FS-LK-09': 1 }, ROCK = { 'FS-SE-05': 1, 'FS-SE-12': 1, 'FS-SE-04': 1 };
const h1 = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** משקל לכל מין בעמדה: כמו בדיג, בממוצע על הפיתיונות; מין שצריך חכה טובה נראה פחות */
export function weightsAt(species, water, zone = 'pier') {
  const pond = water === 'pond';
  return species.filter((q) => q.water.includes(pond ? 'pond' : 'shore')).map((q) => {
    const L = pond ? Object.values(q.pond) : q.shore; let w = L.reduce((a, b) => a + b, 0) / L.length;
    if (!pond && zone === 'rock' && ROCK[q.id]) w *= 1.8;
    if (!pond && zone === 'sand' && q.id === 'FS-SE-13') w *= 1.7;
    if (RARE[q.id]) w *= 0.3;
    return { id: q.id, base: q.base, w: w / q.minRod };
  });
}
/** המין של להקה k בעמדה, ביום הזה; בלי לחזור על מין שכבר יש בעמדה */
export function pickSpecies(rows, key, k, used = []) {
  const L = rows.filter((r) => !used.includes(r.id)), sum = L.reduce((a, r) => a + r.w, 0); let t = h1(`${key}:${k}`) * sum;
  for (const r of L) { t -= r.w; if (t <= 0) return r; }
  return L[L.length - 1];
}
export const hash01 = h1;

export function lifeSites({ world, plan, spots, SEA_Y, depthAt = () => 9 }) {
  const out = [], add = (o) => { out.push({ water: 'shore', zone: 'pier', y: SEA_Y, n: 2, r: 6, ...o }); };
  // עמדות הדיג: הלהקה איפה שהמצוף נוחת; בחוף חולי — איפה שהמים כבר עמוקים מספיק. עמדות צמודות — להקה אחת לכל אחת
  const deep = (x, z, dx, dz) => { for (let d = 0; d < 36; d += 1.5) if (depthAt(x + dx * d, z + dz * d) > 1.5) return [x + dx * (d + 2), z + dz * (d + 2)]; return [x, z]; };
  for (const s of spots) {
    if (s.water === 'sea') continue;
    const d = s.water === 'pond' ? 5 : 7, at = [s.x + Math.sin(s.dir) * d, s.z - Math.cos(s.dir) * d], [x, z] = s.zone === 'sand' ? deep(...at, Math.sin(s.dir), -Math.cos(s.dir)) : at, tight = out.some((o) => Math.hypot(o.x - x, o.z - z) < 9);
    add({ id: s.id, spot: s.id, x, z, water: s.water, zone: s.zone, y: s.water === 'pond' ? s.waterY : SEA_Y, r: s.water === 'pond' ? 3.6 : 5.2, n: s.water === 'pond' || tight ? 1 : 2 });
  }
  // האגמים של הפארקים
  for (const p of plan.parks) if (p.lake) {
    const l = p.lake, q = Math.max(l.rx || 10, l.rz || 10) * 0.45, along = (l.rx || 10) > (l.rz || 10);
    for (const k of l.fish ? [0] : [-1, 1]) add({ id: `${p.id}:${k}`, x: l.x + (along ? k * q : 0), z: l.z + (along ? 0 : k * q), water: 'pond', y: l.y + 0.02, r: 7, n: 2, ring: l.ring });
  }
  // אגם הצפון (r8-north): קו מים וגובה משלו, ושתי להקות נוספות מול הרציף
  if (spots.some((s) => s.water === 'pond' && inLake(s.x + Math.sin(s.dir) * 5, s.z - Math.cos(s.dir) * 5))) {
    const ring = lakeRing(); for (const s of out) if (s.water === 'pond' && !s.ring && inLake(s.x, s.z)) { s.ring = ring; s.y = LAKE.y + 0.02; }
    for (const [i, dx, dz] of [[0, 30, 24], [1, 34, -26]]) add({ id: 'north:' + i, x: LAKE.x + dx, z: LAKE.z + dz, water: 'pond', y: LAKE.y + 0.02, r: 8, n: 2, ring });
  }
  for (const s of out) if (s.water === 'pond' && !s.ring) { const p = plan.parks.find((q) => q.lake && q.lake.fish); s.ring = p ? p.lake.ring : null; }
  // המרינה בין המזחים, הטיילת, מזח המעבורת של האי, והמזחים של הווילות באי הדקל
  for (const [id, x, z, zone] of [['basin_1', 905, 1072, 'pier'], ['basin_2', 880, 1117, 'pier'], ['basin_3', 905, 1162, 'pier'], ['basin_4', 858, 1206, 'rock'], ['prom_1', 868, 1430, 'sand'], ['prom_2', 868, 1520, 'sand'], ['prom_3', 866, 1740, 'sand'], ['prom_4', 868, 1860, 'sand'], ['isle_n', 585, 1812, 'rock'], ['isle_e1', 640, 1905, 'rock'], ['isle_e2', 642, 2060, 'rock'], ['isle_e3', 622, 2160, 'sand']]) { const q = zone === 'sand' && x > 700 ? deep(x, z, -1, 0) : [x, z]; add({ id, x: q[0], z: q[1], zone }); }
  if (world.palm) { try { for (const [i, d] of palmPlan().docks.entries()) { const [x, z] = palmXZ(d.b[0] + d.dir[0] * 3, d.b[1] + d.dir[1] * 3); add({ id: 'dock_' + i, x, z, n: 1, r: 5 }); } } catch { /* בלי האי */ } }
  // צבי ים: לאורך החוף המזרחי של האי, מול השונית
  const turtles = [{ id: 'turtle_1', x: 634, z: 1960, r: 16, y: SEA_Y }, { id: 'turtle_2', x: 630, z: 2090, r: 14, y: SEA_Y }, { id: 'turtle_3', x: 604, z: 1840, r: 12, y: SEA_Y }];
  return { sites: out, turtles };
}

/** כמה רחוק אפשר לשחות מהמרכז בכל כיוון (16 כיוונים), עם מרווח מהגדה */
export function clearance(s, { isWater, depthAt }, max = s.r) {
  const ok = s.ring ? (x, z) => pointInPoly(x, z, s.ring) : (x, z) => isWater(x, z) && depthAt(x, z) > 0.8;
  if (!ok(s.x, s.z)) return null;
  const C = new Float32Array(16);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; let d = 0; while (d < max + 2 && ok(s.x + Math.sin(a) * (d + 0.5), s.z + Math.cos(a) * (d + 0.5))) d += 0.5; C[i] = Math.max(0.2, Math.min(max, d - 1.4)); }
  return C;
}
export const reach = (C, a) => { const k = (((a / (Math.PI * 2)) % 1) + 1) % 1 * 16, i = Math.floor(k) % 16, f = k - Math.floor(k); return C[i] * (1 - f) + C[(i + 1) % 16] * f; };

// r10-landside (190): החניונים של צד העיר בשדה התעופה — המקום והפריסה. קוד טהור, בלי three ובלי מצב: אותו קלט → אותה פריסה.
// P1 (הקיים) נשאר ב-city/airport/landside/layout.js. כאן: P2–P5, דרך החניונים, הכניסה מכביש הטבעת, חניון האוטובוסים, הרציפים וחניון העובדים.
// קוראים מכאן: world/index.js ו-tools/bake_world.mjs (applyLandLots), הציור (landside/lots.js), מה שזז (systems/landlots), המפה והבדיקות.
// הצירים של העולם: X מזרחה, Z דרומה; heading ‏0 צפון, עם כיוון השעון. המשטחים הולכים לפי הקרקע (3.0 מדרום ל-3325, ועד 3.6 ב-3292).
const PI = Math.PI, r2 = (v) => Math.round(v * 100) / 100, rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const rnd = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- הדרכים (נכנסות לגרף הכבישים: GPS, תנועה, פנסים) ----------
export const SPINE = 3297.5;                                    // הציר של דרך החניונים
export const ROADS = {
  name: 'דרך החניונים', from: [2156, 3345], ring: [2494.9, 3252.1], x: 2494.9, // from — סוף דרך הטרמינל; ring — הצומת בכביש הטבעת
  a: [[2156, 3345], [2156, 3312], [2160, 3301], [2172, SPINE], [2494.9, SPINE]],
  b: [[2494.9, SPINE], [2744, SPINE]], c: [[2494.9, 3252.1], [2494.9, SPINE]], ringName: 'הכניסה לחניונים',
};

// ---------- חניון מכוניות: שורות לאורך x, ושדרה באמצע ----------
export const STALL = { w: 2.5, d: 5, aisle: 6, side: 4.5 };     // מקום, מעבר, והמעבר בקצוות
export const AVE = { w: 12.4, median: 3.2 };                    // השדרה שבאמצע: שני נתיבים, ואי להולכי רגל
const MOD = 2 * STALL.d + STALL.aisle;
/** gate — השער: dir ‏1 — הדרך מצפון לחניון, ‎-1 — מדרום לו. rows — המרכז של כל שורה ולאן היא פתוחה (1 דרומה, ‎-1 צפונה) */
function carLot(o) {
  const { x0, x1, z0, mods, extra = 0, dir } = o, cx = o.cx ?? (x0 + x1) / 2, rows = [], aisles = [], spines = [];
  let z = z0;
  for (let k = 0; k < extra; k++) { rows.push({ z: z + STALL.d / 2, open: 1 }); aisles.push(z + STALL.d + STALL.aisle / 2); z += STALL.d + STALL.aisle; }
  for (let m = 0; m < mods; m++, z += MOD) { rows.push({ z: z + STALL.d / 2, open: 1 }, { z: z + MOD - STALL.d / 2, open: -1 }); aisles.push(z + MOD / 2); if (m) spines.push(z); }
  const z1 = z, halves = [[x0 + STALL.side, cx - AVE.w / 2], [cx + AVE.w / 2, x1 - STALL.side]], stalls = [], isles = [];
  halves.forEach(([a, b], side) => {
    const n = Math.floor((b - a) / STALL.w), off = (b - a - n * STALL.w) / 2;
    // אי עם עץ או עמוד תאורה במקום מקום אחד, בכל גב אל גב
    const hole = Math.floor(n / 2);
    rows.forEach((r, ri) => { for (let i = 0; i < n; i++) { const x = a + off + (i + 0.5) * STALL.w, sp = spines.findIndex((q) => Math.abs(q - r.z) < STALL.d); if (sp >= 0 && i === hole && !(o.pv || []).includes(sp)) { if (r.open === -1) isles.push({ x: r2(x), z: spines[sp], k: sp, side }); continue; } stalls.push({ x: r2(x), z: r2(r.z), open: r.open, row: ri, side, i }); } });
  });
  const zg = dir > 0 ? z0 - 0.2 : z1 + 0.2;
  return { ...o, kind: 'cars', x0, x1, z0, z1, cx, rows, aisles, spines, halves, stalls, isles, gate: { x: cx, z: zg, dir, in: cx - dir * (AVE.median / 2 + 2.3), out: cx + dir * (AVE.median / 2 + 2.3) }, poly: rect(x0, z0, x1, z1) };
}
const Z0 = 3306.4;
export const CAR_LOTS = [
  carLot({ id: 'air_p2', code: 'P2', name: 'חניון P2', hue: '#1f8a70', x0: 2279, x1: 2357, z0: Z0, mods: 2, dir: 1, fill: 0.9 }),
  carLot({ id: 'air_p3', code: 'P3', name: 'חניון P3', hue: '#2f6fd1', x0: 2360, x1: 2483, z0: Z0, mods: 4, dir: 1, fill: 0.88, pv: [1] }),
  carLot({ id: 'air_p4', code: 'P4', name: 'חניון P4', hue: '#d2731c', x0: 2486, x1: 2609, z0: Z0, mods: 4, dir: 1, fill: 0.86, pv: [0, 2] }),
  carLot({ id: 'air_p5', code: 'P5', name: 'חניון P5', hue: '#8a3f9e', x0: 2612, x1: 2735, z0: Z0, mods: 4, dir: 1, fill: 0.8, pv: [1] }),
  carLot({ id: 'air_staff', code: 'E1', name: 'חניון עובדי השדה', staff: true, hue: '#26616b', x0: 1336, x1: 1436, cx: 1386, z0: 3287.2, mods: 2, extra: 1, dir: -1, fill: 0.84 }),
  carLot({ id: 'air_staff_s', code: 'E2', name: 'חניון עובדי השדה, דרום', staff: true, hue: '#26616b', x0: 1312, x1: 1436, cx: 1386, z0: 3354.2, mods: 1, dir: 1, fill: 0.8 }),
];
export const lotById = (id) => CAR_LOTS.find((l) => l.id === id) || null;

// ---------- האוטובוסים ----------
const busRow = (x0, n, z, h, k) => Array.from({ length: n }, (_, i) => ({ x: r2(x0 + 2 + i * 4), z, h, row: k, i }));
export const BUS_PARK = {
  id: 'air_buses', name: 'חניון האוטובוסים של השדה', x0: 1442, x1: 1500, z0: 3288.4, z1: 3335.4,
  gate: { x: 1471, z: 3335.6, dir: -1, in: 1474.9, out: 1467.1 }, aisle: 3311.4, bayL: 13,
  stalls: [...busRow(1443, 14, 3295, PI, 0), ...busRow(1443.4, 5, 3328.6, 0, 1), ...busRow(1478.6, 5, 3328.6, 0, 1)], poly: rect(1442, 3288.4, 1500, 3335.4),
};
export const PLATFORMS = {
  id: 'air_platforms', name: 'רציפי ההסעות', x0: 1442, x1: 1564, z0: 3354.2, z1: 3370.4,
  isles: [0, 1, 2, 3].map((i) => ({ n: i + 1, x0: 1455 + i * 26, x1: 1477 + i * 26, z0: 3359.6, z1: 3363.4 })),
  laneN: 3357, laneS: 3366.4, in: 1447.4, out: 1558.6, roof: 3.7, poly: rect(1442, 3354.2, 1564, 3370.4),
};
/** המגרש של השכרת הרכב גדל מערבה (layout.js: rentLot) */
export const RENT = { id: 'air_rent', name: 'השכרת רכב — שדה התעופה', x0: 1504, x1: 1636, z0: 3294, z1: 3337 };

/** הפתחים לרכב, בשביל shared/openings.js: [מזהה, שם, x0, z0, x1, z1] — נוסעים בהם צפון–דרום */
export const MOUTHS = [
  ...CAR_LOTS.map((l) => [l.id, l.name, l.cx - AVE.w / 2, l.gate.dir > 0 ? SPINE + 5 : l.z1 - 9, l.cx + AVE.w / 2, l.gate.dir > 0 ? l.z0 + 9 : 3340]).map((m) => (m[0] === 'air_staff_s' ? [m[0], m[1], m[2], 3350, m[4], 3364] : m)),
  [BUS_PARK.id, BUS_PARK.name, 1464.8, 3326, 1477.2, 3340], ['air_platforms_in', PLATFORMS.name, 1443.4, 3350, 1451.4, 3357], ['air_platforms_out', PLATFORMS.name, 1554.6, 3350, 1562.6, 3357],
];
/** המקומות על המפה */
export const POIS = [
  ...CAR_LOTS.filter((l) => l.id !== 'air_staff_s').map((l) => ({ id: l.id, kind: 'place', name: l.name, x: l.cx - (l.staff ? -3.9 : 3.9), z: l.gate.dir > 0 ? SPINE + 2.6 : 3342.2, heading: l.gate.dir > 0 ? PI : 0, building: null })),
  { id: 'air_p1', kind: 'place', name: 'חניון P1 — הטרמינל', x: 2158, z: 3347.6, heading: PI / 2, building: null },
  { id: BUS_PARK.id, kind: 'place', name: BUS_PARK.name, x: 1471, z: 3342.2, heading: 0, building: null },
  { id: PLATFORMS.id, kind: 'place', name: PLATFORMS.name, x: 1447.4, z: 3347.8, heading: PI, building: null },
  { id: RENT.id, kind: 'place', name: RENT.name, x: 1621, z: 3342.2, heading: 0, building: null },
];

// ---------- הרכבים החונים ----------
// [דגם, משקל]: רק מה שנכנס למקום של 5 מ'
const MIX = [['sedan', 10], ['hatch', 9], ['polo', 8], ['crossover', 9], ['suv', 7], ['minivan', 6], ['ev', 6], ['evsuv', 5], ['evhatch', 4], ['midsuv', 5], ['minisuv', 6], ['wagon', 5], ['liftback', 5], ['compact', 6], ['jogger', 4], ['coupesuv', 4], ['hothatch', 3], ['micro', 3], ['jeep', 3], ['offroader', 2], ['allroad', 3], ['citivan', 2], ['cabrio', 1], ['sport', 1], ['turbo_taxi', 1]];
const STAFF = [['hatch', 10], ['polo', 9], ['compact', 9], ['sedan', 8], ['minisuv', 6], ['evhatch', 6], ['crossover', 6], ['jogger', 5], ['micro', 5], ['ev', 4], ['minivan', 4], ['wagon', 4]];
const TINT = [['#f1f1ee', 22], ['#c9ccd0', 14], ['#8d9298', 11], ['#4a4f55', 10], ['#1a1d21', 12], ['#24476b', 7], ['#2f6fb5', 6], ['#a42a2a', 6], ['#c8472d', 3], ['#355e3b', 3], ['#d9cfb8', 4], ['#6e1f2b', 2], ['#1f8a8a', 2], ['#e0a21c', 2]];
const pick = (L, r) => { let t = r() * L.reduce((a, q) => a + q[1], 0); for (const q of L) if ((t -= q[1]) <= 0) return q[0]; return L[0][0]; };
/** מי עומד איפה בתחילת המשחק: { lot, i — המקום ב-stalls, x, z, h, type, hex }. קרוב לשדרה מלא יותר */
export const LOT_CARS = CAR_LOTS.flatMap((l, k) => {
  const r = rnd(9100 + k * 77), out = []; let a = '', b = '';
  l.stalls.forEach((s, i) => {
    const far = Math.abs(s.x - l.cx) / (l.x1 - l.cx), on = r() < l.fill + 0.1 - far * 0.16; let type = pick(l.staff ? STAFF : MIX, r), hex = pick(TINT, r); const back = r() < 0.2, jx = (r() - 0.5) * 0.22, jz = (r() - 0.5) * 0.3, jh = (r() - 0.5) * 0.045;
    for (let n = 0; n < 4 && (type === a || type === b); n++) type = pick(l.staff ? STAFF : MIX, r); if (!on) return; b = a; a = type;
    const nose = s.open > 0 ? 0 : PI; // נכנסים מהמעבר עם החזית פנימה, וחלק ברוורס
    out.push({ lot: l.id, i, x: r2(s.x + jx), z: r2(s.z + jz), h: ((back ? nose + PI : nose) + jh + PI * 2) % (PI * 2), type, hex });
  });
  return out;
});
const B = (type, hex) => ({ type, hex });
const FLEET = [B('bus', '#1F8A70'), B('bus', '#2F7FD1'), B('turbo_citybus', null), B('bus', '#2AA6B8'), B('turbo_bus', null), B('bus', '#e9ecee')];
export const LOT_BUSES = BUS_PARK.stalls.map((s, i) => ({ ...s, lot: BUS_PARK.id, i, ...FLEET[(i * 5 + (i >> 2)) % FLEET.length] })).filter((_, i) => ![3, 9, 16, 21].includes(i));

// ---------- העולם ----------
/** קו עם פינות מעוגלות, נקודה כל 12 מ' לכל היותר */
function smooth(pts, r = 14) {
  const out = [pts[0].slice()], put = (x, z) => { const a = out[out.length - 1], d = Math.hypot(x - a[0], z - a[1]), n = Math.ceil(d / 12); for (let i = 1; i <= n; i++) out.push([a[0] + ((x - a[0]) * i) / n, a[1] + ((z - a[1]) * i) / n]); };
  for (let i = 1; i + 1 < pts.length; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), t = Math.min(r, la * 0.48, lc * 0.48), p = [b[0] + ((a[0] - b[0]) * t) / la, b[1] + ((a[1] - b[1]) * t) / la], q = [b[0] + ((c[0] - b[0]) * t) / lc, b[1] + ((c[1] - b[1]) * t) / lc]; put(...p); for (let k = 1; k <= 4; k++) { const u = k / 4, v = 1 - u; put(v * v * p[0] + 2 * v * u * b[0] + u * u * q[0], v * v * p[1] + 2 * v * u * b[1] + u * u * q[1]); } }
  put(...pts[pts.length - 1]); return out.map((p, i) => (i === 0 || i === out.length - 1 ? p : [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
}
export const roadLines = () => [smooth(ROADS.a), smooth(ROADS.b), smooth(ROADS.c)];
const segDist = (pts, x, z) => { let d = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };

/** צומת מרומזר בכביש הטבעת, ומשם אל דרך החניונים; בצד השני היא ממשיכה מסוף דרך הטרמינל */
function addRoads(world) {
  const { nodes, edges } = world.roads, near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6;
  const ring = edges.find((e) => e.cls === 'highway' && e.pts.some((p, i) => i && i < e.pts.length - 1 && near(p, ROADS.ring))), term = nodes.find((n) => n && near([n.x, n.z], ROADS.from));
  if (!ring || !term || nodes.some((n, i) => n.id !== i)) return null;
  let id = edges.reduce((m, e) => Math.max(m, e.id + 1), 0);
  const node = (x, z, kind, signal) => { const n = { id: nodes.length, x, z, kind, signal }; nodes.push(n); return n.id; };
  const mk = (a, b, pts, name, extra) => { const e = { id: id++, a, b, cls: 'street', pts, lanesF: 1, lanesB: 1, name, bridge: false, ...extra }; edges.push(e); return e.id; };
  const k = ring.pts.findIndex((p) => near(p, ROADS.ring)), nR = node(ROADS.ring[0], ROADS.ring[1], 'junction', true), rest = ring.pts.slice(k), end = ring.b;
  ring.pts = ring.pts.slice(0, k + 1); ring.b = nR; mk(nR, end, rest, ring.name, { cls: 'highway', lanesF: ring.lanesF, lanesB: ring.lanesB });
  const nX = node(ROADS.x, SPINE, 'junction', false), nE = node(ROADS.b[1][0], SPINE, 'end', false), [a, b, c] = roadLines(); term.kind = 'junction';
  return [mk(term.id, nX, a, ROADS.name), mk(nX, nE, b, ROADS.name), mk(nR, nX, c, ROADS.ringName)];
}

const TONE = '#5d5f61'; // אספלט בהיר מעט מזה של החצרות: מאות רכבים וצללים עליו (city/areas.js)
const KEEP = () => [...CAR_LOTS, BUS_PARK, PLATFORMS].map((l) => [l.x0 - 1.5, l.z0 - 1.5, l.x1 + 1.5, l.z1 + 1.5]).concat([[RENT.x0 - 1, RENT.z0 - 2, 1568, RENT.z1 + 2]], MOUTHS.map((m) => [m[2] - 1, m[3] - 2, m[4] + 1, m[5] + 2]));
/** מחיל על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי): אחרי applyAirfield ולפני applyDepots */
export function applyLandLots(world) {
  if (!world || !Array.isArray(world.areas) || world.landLots || !Array.isArray(world.poi) || !world.poi.some((p) => p.id === 'airport_terminal')) return world;
  for (const l of [...CAR_LOTS, BUS_PARK, PLATFORMS]) world.areas.push({ id: l.id + '_lot', kind: 'dealer', name: l.name, poly: l.poly, tone: TONE });
  // מהכביש אל השער: האספלט ממשיך עד שפת המדרכה
  for (const m of MOUTHS) { const s = m[3] > 3340, a = s ? 3352.6 : m[3] < SPINE + 8 ? 3305 : 3330, b = s ? 3354.3 : m[3] < SPINE + 8 ? Z0 + 0.1 : 3337; world.areas.push({ id: m[0] + '_mouth', kind: 'dealer', name: '', poly: rect(m[2], a, m[4], b), tone: TONE }); }
  const edges = world.roads && Array.isArray(world.roads.edges) ? addRoads(world) : null, lines = edges ? roadLines() : [], boxes = KEEP(), pr = world.props || {};
  const free = (x, z, r) => !boxes.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]) && !lines.some((l) => segDist(l, x, z) < r);
  if (Array.isArray(pr.trees)) { pr.trees = pr.trees.filter((q) => free(q[0], q[1], 9.4)); for (const t of lotTrees()) pr.trees.push(t); }
  if (Array.isArray(pr.billboards)) pr.billboards = pr.billboards.filter((q) => !Number.isFinite(q.x) || free(q.x, q.z, 12));
  if (Array.isArray(pr.lamps)) {
    pr.lamps = pr.lamps.filter((q) => free(q[0], q[1], 6.2));
    const r1 = (v) => Math.round(v * 10) / 10, gates = CAR_LOTS.filter((l) => l.gate.dir > 0).map((l) => l.cx);
    lines.forEach((l, li) => { let acc = 16, side = 1; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / n, uz = (b[1] - a[1]) / n; acc += n; if (acc < 34) continue; side = -side; const o = 6.4 * side, x = b[0] - uz * o, z = b[1] + ux * o; if (side > 0 && li < 2 && gates.some((g) => Math.abs(g - x) < 11) || Math.abs(x - ROADS.x) < 15 && li < 2 || li === 2 && (z > SPINE - 16 || z < 3272)) continue; acc = 0; let h = Math.atan2(uz * side, ux * side); if (h < 0) h += PI * 2; pr.lamps.push([r1(x), r1(z), Math.round(h * 1e3) / 1e3]); } });
  }
  const sp = world.spawns; if (sp && Array.isArray(sp.parked)) sp.parked = sp.parked.filter((p) => free(p.x, p.z, 7));
  for (const q of POIS) if (!world.poi.some((p) => p.id === q.id)) world.poi.push({ ...q });
  world.landLots = { edges };
  return world;
}
/** חלקי אי התנועה שבאמצע השדרה: בין המעברים, ואחרי המחסום. [z0, z1] */
export function medianParts(l) { const a = l.gate.dir > 0 ? l.z0 + 7 : l.z0 + 1, b = l.gate.dir > 0 ? l.z1 - 1 : l.z1 - 7, out = []; let z = a; for (const m of l.aisles) { if (m - 3.4 - z > 2) out.push([z, m - 3.4]); z = Math.max(z, m + 3.4); } if (b - z > 2) out.push([z, b]); return out; }
/** עצים: באיים שבין השורות, ושורה לאורך הצד הצפוני של הדרך ובקצוות */
export function lotTrees() {
  const out = []; for (const l of CAR_LOTS) for (const q of l.isles) if (!mastIsle(l, q)) out.push([q.x, q.z, 'olive']);
  for (const l of CAR_LOTS) if (!l.staff) for (const s of medianParts(l)) if (s[1] - s[0] > 6) out.push([l.cx + 0.75, (s[0] + s[1]) / 2, 'palm']);
  for (let x = 2186; x < 2740; x += 15) if (Math.abs(x - ROADS.x) > 13) out.push([x, SPINE - 10.4, x % 2 ? 'palm' : 'olive']);
  for (const x of [1439, 1502]) for (let z = 3292; z < 3334; z += 10) out.push([x, z, 'olive']);
  return out;
}
/** עמודי התאורה: באיים, ובתפר שבין חניון לחניון */
export const LOT_MASTS = [...CAR_LOTS.flatMap((l) => l.isles.filter((q) => mastIsle(l, q)).map((q) => [q.x, q.z])), ...[2358.5, 2484.5, 2610.5, 2736.6].flatMap((x) => [[x, 3322.4], [x, 3354.4]]), [1324, 3346.4 + 25.4]];
/** הצלליות הסולאריות: { lot, z — הגב אל גב, x0, x1 } */
export const CANOPIES = CAR_LOTS.flatMap((l) => (l.pv || []).flatMap((k) => l.halves.map(([a, b]) => ({ lot: l.id, z: l.spines[k], x0: a + 0.6, x1: b - 0.6 }))));
/** באיזה אי עומד עמוד תאורה, ובאיזה עץ: לסירוגין */
export function mastIsle(l, q) { return (l.spines.length === 1 ? true : (q.k + q.side) % 2 === 0); }
export const COUNT = () => { const c = {}; for (const l of CAR_LOTS) c[l.code] = l.stalls.length; c.buses = BUS_PARK.stalls.length; return c; };

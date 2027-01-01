// חניון המשאיות, חניון האוטובוסים והרציפים של התחנה המרכזית (r9-depots) — המקום והפריסה, בלי three: נתוני העולם (applyDepots),
// הציור (city/depots/exterior.js), האוטובוסים והמשאיות שיוצאים ונכנסים (city/depots/live.js) והבדיקות קוראים מכאן. data/world לא משתנה.
// הרכבים החונים נכנסים ל-world.spawns.parked עם type ו-place: אותו מנגנון של כל רכב חונה (city/street/parked.js) — תפאורה מאוחדת
// מרחוק, ורכב אמיתי שנכנסים אליו ונוהגים מקרוב. הדגמים עצמם תמיד מ-vehicles, לפי השם.
import { CARGO } from './airfield_ext.js';
const PI = Math.PI, r2 = (v) => Math.round(v * 100) / 100;
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ---------- חניון המשאיות: מצפון לשדרת המגדלים, בין מרכז ההפצה לנמל. הצירים — של העולם ----------
export const TRUCKS = {
  id: 'truck_depot', name: 'חניון המשאיות',
  gate: { x: 1044, z: 2491, half: 6 },                    // כביש הגישה מהשדרה (z 2505), צפון–דרום
  road: { x0: 1038, x1: 1050, z0: 2482, z1: 2500.5 },
  lot: { x0: 952, x1: 1099, z0: 2388, z1: 2482 },         // צפונה מזה מתחיל החוף
  aisles: [2413, 2453.5],                                 // מרכזי המעברים
  wash: { x0: 1060, x1: 1080, z: 2472.5, half: 2.9, h: 5 }, // נוסעים דרכה ממזרח למערב
  cafe: { id: 235, poly: box(961, 2461, 978, 2473) },
  fuel: { poly: box(958, 2422, 976, 2450) },
  masts: [[992, 2432.5], [1044, 2432.5], [1088.9, 2432.5], [1016, 2465], [1090, 2477], [986, 2478], [956, 2396]],
  poi: { x: 1044, z: 2497, heading: 0 },
};
/** מידות הנגרר לכביש ביחס לפין: כמו systems/port/trailer.js TR */
export const TRAIL = { pin: 1.55, front: -1.05, back: 11.75 };
const S2 = Math.SQRT1_2;
// שורה באלכסון של 45°: x0 — קצה החרטום הראשון, nz — קו החרטומים, h — הכיוון. נגרר: גוף (סגור, קירור, מכולה, משטח) וצבע
const L = { semi: 6.3, tanker: 9.2, truck: 8, conttruck: 8.4, lighttruck: 7.4, carrier: 10.2, turbo_truck: 8, tow: 6.8 };
const diag = (x0, nz, dz, list) => list.map((q, i) => {
  if (!q) return null; const [type, body, color] = q, x = x0 + i * 6.4, d = L[type] / 2 + 0.6, h = dz > 0 ? PI * 0.75 : PI * 0.25; // האף אל המעבר, מזרחה
  return { type, body, color, x: r2(x - S2 * d), z: r2(nz - S2 * d * dz), heading: r2(h * 1e3) / 1e3 };
});
export const TRUCK_ROWS = [
  diag(1010, 2406.2, 1, [['semi', 'box', '#e9ecee'], ['semi', 'reefer', '#f4f6f6'], ['semi', 'cont', '#2f6fb5'], ['semi', 'box', '#f0a22a'], null, ['semi', 'cont', '#c8472d'], ['semi', 'flat', '#8a5a33'], ['semi', 'box', '#1f8a70'], ['semi', 'reefer', '#eef3f5'], ['semi', 'cont', '#2f8f57'], null, ['semi', 'box', '#e9ecee'], ['semi', 'cont', '#d8892b'], ['semi', 'box', '#c8312b']]),
  diag(1000, 2420, -1, [['tanker'], ['truck'], ['tanker'], ['conttruck'], ['truck'], null, ['lighttruck'], ['tanker'], ['turbo_truck'], ['conttruck'], ['truck'], ['lighttruck'], null, ['tanker']]),
  diag(1000, 2446.6, 1, [['truck'], ['lighttruck'], ['carrier'], ['truck'], null, ['conttruck'], ['turbo_truck'], ['tanker'], ['truck'], ['tow'], null, ['lighttruck'], ['conttruck'], ['truck']]),
];

// ---------- חניון האוטובוסים: מאחורי המגדל של אוטובוסי טורבו. הכניסה משדרת הארזים (x 1973) ----------
export const BUSES = {
  id: 'bus_depot', name: 'חניון האוטובוסים',
  gate: { x: 1994, z: 1095.5, half: 5.6 },
  road: { x0: 1982.6, x1: 2010, z0: 1089.6, z1: 1101.4 },
  lot: { x0: 2010, x1: 2140, z0: 1036, z1: 1106 },
  office: { id: 299, poly: box(1990, 1102.8, 2003, 1108.8), h: 3.6 },
  hall: { x0: 2100, x1: 2132, z0: 1040, z1: 1060, h: 6.4, bays: 5 }, // מוסך פתוח לדרום
  wash: { x0: 2104, x1: 2124, z: 1077, half: 2.7, h: 4.6 },
  masts: [[2016, 1040], [2016, 1084], [2090, 1040], [2090, 1068.5], [2136, 1066], [2136, 1102], [2054, 1062]],
  poi: { x: 2004, z: 1095.5, heading: PI / 2 },
};
const BX0 = 2024, BP = 3.95, bays = (z, list) => list.map((q, i) => (q ? { type: q[0], color: q[1], x: r2(BX0 + i * BP), z: r2(z - (12 - (q[0] === 'turbo_bus' || q[0] === 'longvan' ? 6 : 12)) / -2), heading: PI } : null));
const B = (c) => ['bus', c], T = ['turbo_citybus', null], M = ['turbo_bus', null], V9 = ['longvan', null];
export const BUS_ROWS = [
  bays(1047, [B('#1F8A70'), B('#2F7FD1'), T, B('#1F8A70'), B('#2AA6B8'), T, B('#2F7FD1'), B('#1F8A70'), T, B('#2AA6B8'), B('#2F7FD1'), M, M, V9, M, V9]),
  bays(1076.5, [T, B('#2F7FD1'), B('#1F8A70'), null, B('#2AA6B8'), T, B('#1F8A70'), B('#2F7FD1'), T, B('#1F8A70'), null, B('#2F7FD1'), B('#2AA6B8'), T, B('#1F8A70'), B('#2F7FD1')]),
];
/** בתוך המוסך: שני אוטובוסים בטיפול */
export const BUS_HALL = [{ type: 'bus', color: '#2AA6B8', x: 2109.6, z: 1052.4, heading: PI }, { type: 'turbo_citybus', color: null, x: 2122.4, z: 1052.4, heading: PI }];

// ---------- התחנה המרכזית: במקום מגדל משרדים סתמי (361) שמדרום לאולם. צירים מקומיים: u — מזרחה לאורך האולם, v — דרומה ----------
const O = [2026.1, 1801.3], U = [0.99844, -0.0558], V = [0.0558, 0.99844], ANG = Math.atan2(U[0], -U[1]); // ANG — הכיוון (heading) של u
export const STATION = {
  id: 'bus_platforms', name: 'הרציפים של התחנה המרכזית', O, U, V, ang: ANG,
  lot: { u0: -0.4, u1: 43.6, v0: 1.6, v1: 50 }, curb: { u0: 0.6, u1: 43, v0: 1.8, v1: 9 }, roof: { v0: 2.2, v1: 12.4, h: 4.7 },
  bay0: 4.6, pitch: 4.9, bays: 8, nose: 9.7, gate: { v: 36, half: 7 },
  office: { id: 361, u0: 33, u1: 42.6, v0: 42.6, v1: 48.6, h: 3.8 },
  poi: { u: -1.5, v: 5, heading: PI / 2 },
};
export const stW = (u, v) => [r2(O[0] + U[0] * u + V[0] * v), r2(O[1] + U[1] * u + V[1] * v)];
/** כיוון מקומי: 0 — אל האולם (צפון) */
export const stH = (h) => { const q = (ANG - PI / 2 + h) % (PI * 2); return q < 0 ? q + PI * 2 : q; };
export const bayU = (i) => STATION.bay0 + i * STATION.pitch;
export const stationBay = (i, len = 12) => { const [x, z] = stW(bayU(i), STATION.nose + len / 2); return { x, z, heading: stH(0) }; };
export const STATION_BUSES = [B('#1F8A70'), T, null, B('#2F7FD1'), B('#2AA6B8'), null, T, B('#1F8A70')].map((q, i) => (q ? { type: q[0], color: q[1], ...stationBay(i) } : null));

/** פתחי הכניסה לרכב (x, z, רדיוס): בלי ספסלים, פחים, עצים ומכוניות חונות */
export const DEPOT_MOUTHS = [[1044, 2498, 8], [1984.5, 1095.5, 7.5], [1990, 1095.5, 7.5], [2023, 1837.3, 8.5], [2028, 1837, 8]];
/** המחסומים שבשערים: הציר על האי שבאמצע (x, z), yaw — כיוון הזרוע הסגורה, len — עד העמוד. הראשון — נכנסים, השני — יוצאים */
export const GATE_ARMS = [
  { id: TRUCKS.id, x: TRUCKS.gate.x, z: TRUCKS.gate.z, arms: [[1, 2.6, PI / 2], [-1, -2.6, -PI / 2]].map(([s, u, yaw]) => ({ x: TRUCKS.gate.x + s * 0.8, z: TRUCKS.gate.z + u, yaw })), len: TRUCKS.gate.half - 0.6 },
  { id: BUSES.id, x: BUSES.gate.x, z: BUSES.gate.z, arms: [[1, -2.6, 0], [-1, 2.6, PI]].map(([s, u, yaw]) => ({ x: BUSES.gate.x + u, z: BUSES.gate.z + s * 0.8, yaw })), len: BUSES.gate.half - 0.6 },
  cargoArms(),
];
/** אזור התובלה בשדה (r10-cargo), רשומה אחת לשני השערים (קריאת ציור אחת): [0] נכנסים, [1] יוצאים בשער הראשי · [2], [3] שער היציאה, נפתחות לצדדים */
function cargoArms() {
  const q = CARGO.gate, e = CARGO.yard.out, f = [Math.sin(q.h), -Math.cos(q.h)], r = [-f[1], f[0]], P = (u, v) => ({ x: r2(q.x + f[0] * u + r[0] * v), z: r2(q.z + f[1] * u + r[1] * v) }), yaw = Math.atan2(r[0], r[1]);
  return { id: CARGO.id, x: (q.x + e.x) / 2, z: q.z, far: 260, len: q.half - 0.6, arms: [{ ...P(-2.6, 0.8), yaw }, { ...P(2.6, -0.8), yaw: yaw + PI }, { x: e.x - e.half + 0.35, z: e.z, yaw: PI / 2 }, { x: e.x + e.half - 0.35, z: e.z, yaw: -PI / 2 }] };
}
/** מי שנוסע ואינו ברשימת הרכבים (משאיות התובלה): פונקציות שמחזירות [{ x, z, speed, heading }], והמחסומים נפתחים גם להם */
export const GATE_GUESTS = new Set();
/** האזורים הסלולים: [מזהה, שם, מצולע] */
export const lots = () => {
  const a = TRUCKS, b = BUSES, s = STATION.lot, q = (l) => [l.x0, l.z0, l.x1, l.z1];
  return [
    ['truck_depot_lot', a.name, box(...q(a.lot))], ['truck_depot_road', a.name, box(...q(a.road))],
    ['bus_depot_lot', b.name, box(...q(b.lot))], ['bus_depot_road', b.name, box(...q(b.road))],
    ['bus_platforms_lot', STATION.name, [stW(s.u0, s.v0), stW(s.u1, s.v0), stW(s.u1, s.v1), stW(s.u0, s.v1)]],
  ];
};
const inside = (P, x, z, pad = 0) => { let c = false, d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c || d < pad; };
export const inLots = (x, z, pad = 0) => lots().some((l) => inside(l[2], x, z, pad));
/** כל הרכבים החונים, עם המקום שלהם */
export const depotCars = () => [...TRUCK_ROWS.flat().filter(Boolean).map((q) => ({ ...q, place: TRUCKS.id })), ...[...BUS_ROWS.flat(), ...BUS_HALL].filter(Boolean).map((q) => ({ ...q, place: BUSES.id })), ...STATION_BUSES.filter(Boolean).map((q) => ({ ...q, place: STATION.id }))];
/** הנגררים שמאחורי ראשי התורן: המקום הוא פין הגרירה */
export const depotTrailers = () => TRUCK_ROWS.flat().filter((q) => q && q.body).map((q) => { const s = Math.sin(q.heading), c = -Math.cos(q.heading); return { body: q.body, color: q.color, x: q.x - s * TRAIL.pin, z: q.z - c * TRAIL.pin, heading: q.heading }; });

/** מחיל על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי) — אחרי כל שאר התוספות, כי הוא מוסיף בניין (תחנת הדלק) בסוף הרשימה */
export function applyDepots(world) {
  const Bl = world && world.buildings; if (!Array.isArray(Bl) || !Bl[361] || Bl[361].id !== 361 || !Array.isArray(world.areas) || world.areas.some((a) => a.id === 'truck_depot_lot')) return world;
  const L0 = lots(); for (const [id, name, poly] of L0) world.areas.push({ id, kind: 'depot', name, poly });
  const set = (id, o) => { Object.assign(Bl[id], { floors: 1, ...o }); delete Bl[id].brand; }, S = STATION.office;
  set(TRUCKS.cafe.id, { poly: TRUCKS.cafe.poly, h: 4.6, style: 'office', use: 'commercial', shop: 'driverscafe', shopName: 'קפה הנהגים' });
  set(BUSES.office.id, { poly: BUSES.office.poly, h: BUSES.office.h, style: 'depot', use: 'landmark', poi: BUSES.id });
  set(S.id, { poly: [stW(S.u0, S.v0), stW(S.u1, S.v0), stW(S.u1, S.v1), stW(S.u0, S.v1)], h: S.h, style: 'depot', use: 'landmark', poi: STATION.id });
  const f = TRUCKS.fuel.poly, id = Bl.reduce((m, b) => Math.max(m, b.id + 1), 0), c = [(f[0][0] + f[2][0]) / 2, (f[0][1] + f[2][1]) / 2];
  Bl.push({ id, block: null, district: 'port_airport', poly: f, h: 6, floors: 2, style: 'gas', use: 'commercial', poi: 'gas_station_5', brand: null });
  // עצים, פנסים ומכוניות יוצאים מהשטח ומהפתחים אל הכביש
  const mouth = [[1044, 2501, 12], [1981, 1095.5, 12.5], [2024.5, 1837, 10]], open = (x, z) => !inside2(x, z) && !mouth.some((m) => Math.hypot(x - m[0], z - m[1]) < m[2]), boxes = L0.map((l) => l[2]);
  function inside2(x, z) { for (const P of boxes) if (inside(P, x, z, 1.5)) return true; return false; }
  const pr = world.props || {}; for (const k of ['trees', 'lamps']) if (Array.isArray(pr[k])) pr[k] = pr[k].filter((q) => open(q[0], q[1]));
  if (Array.isArray(pr.billboards)) pr.billboards = pr.billboards.filter((q) => !Number.isFinite(q.x) || open(q.x, q.z));
  const sp = world.spawns || (world.spawns = {}); sp.parked = (sp.parked || []).filter((p) => open(p.x, p.z)); sp.trailers = depotTrailers();
  for (const q of depotCars()) sp.parked.push({ x: q.x, z: q.z, heading: q.heading, type: q.type, color: q.color || undefined, place: q.place });
  const P = world.poi || (world.poi = []), st = stW(STATION.poi.u, STATION.poi.v);
  P.push({ id: TRUCKS.id, kind: 'place', name: TRUCKS.name, ...TRUCKS.poi, building: null }, { id: BUSES.id, kind: 'place', name: BUSES.name, ...BUSES.poi, building: BUSES.office.id },
    { id: STATION.id, kind: 'place', name: STATION.name, x: st[0], z: st[1], heading: r2(stH(PI / 2)), building: S.id }, { id: 'gas_station_5', kind: 'fuel', name: 'תחנת דלק — חניון המשאיות', x: c[0], z: c[1], heading: 1.5 * PI, building: id });
  return world;
}

// הפתחים והרמפות שרכב עובר בהם אל החניונים, הרציפים, השטיפות ומגרש היבוא — רשימה אחת, בלי three. מי שמעמיד משהו ברחוב (street/furniture.js,
// brands/streets.js) בודק מולה, ו-tests/city/openings.mjs עובר על כל מה שעומד בעיר. פתח חדש — שורה אחת כאן, וזהו.
// [מזהה, שם, x, z, חצי אורך לאורך u, חצי רוחב לאורך v, זווית של u] — u: כיוון הנסיעה
import { BUSES, STATION, TRUCKS, stW } from './depots.js';
import { MOUTHS } from './landlots.js'; // החניונים של צד העיר בשדה (r10-landside)
import { CROSSING, GATE_N, GATE_S, GATE_W, RAMP, ROAD_N } from './importlot.js';
import { GATE_BUS, GATE_TRUCK, GATE_VAN, LOTS, ROAD_BUS, SPINE } from './importheavy.js';

const R = (id, name, x0, z0, x1, z1) => ({ id, name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: (x1 - x0) / 2, b: (z1 - z0) / 2, c: 1, s: 0 });
// מי שנוסעים בו צפון–דרום
const Z = (id, name, x0, z0, x1, z1) => ({ id, name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: (z1 - z0) / 2, b: (x1 - x0) / 2, c: 0, s: 1 });
const g = STATION.gate, mid = stW(-2.4, g.v), wash = (id, name, w) => R(id, name, w.x0 - 5, w.z - w.half, w.x1 + 5, w.z + w.half);
export const OPENINGS = [
  Z('truck_gate', 'חניון המשאיות', TRUCKS.road.x0, TRUCKS.road.z0, TRUCKS.road.x1, 2502),
  R('bus_gate', 'חניון האוטובוסים', 1981, BUSES.road.z0, BUSES.road.x1, BUSES.road.z1),
  { id: 'station_gate', name: 'הרציפים של התחנה המרכזית', x: mid[0], z: mid[1], a: 4, b: g.half, c: STATION.U[0], s: STATION.U[1] },
  wash('truck_wash', 'שטיפת המשאיות', TRUCKS.wash), wash('bus_wash', 'שטיפת האוטובוסים', BUSES.wash),
  Z('import_road', 'מגרש היבוא — כביש הגישה', ROAD_N.x0, ROAD_N.z0, ROAD_N.x1, ROAD_N.z1), Z('import_n', 'מגרש היבוא — השער הצפוני', GATE_N.x - GATE_N.hw, GATE_N.z - 4, GATE_N.x + GATE_N.hw, GATE_N.z + 4),
  R('import_w', 'מגרש היבוא — השער מהרציף', GATE_W.x - 6, GATE_W.z - GATE_W.hw, GATE_W.x + 4, GATE_W.z + GATE_W.hw), R('import_ramp', 'הרמפה של אוניית הרכבים', RAMP.x0, RAMP.z - RAMP.hw, RAMP.x1 + 5, RAMP.z + RAMP.hw),
  Z('import_s', 'מגרש היבוא — השער אל רכבת המשא', GATE_S.x - GATE_S.hw, GATE_S.z - 6, GATE_S.x + GATE_S.hw, GATE_S.z + 8),
  R('import_buses', 'יבוא אוטובוסים — השער', GATE_BUS.x - 6, GATE_BUS.z - GATE_BUS.hw, ROAD_BUS.x1 - 3, GATE_BUS.z + GATE_BUS.hw), R('import_vans', 'יבוא מסחריות — המעבר ממגרש הרכבים', GATE_VAN.x - 5, GATE_VAN.z - GATE_VAN.hw, GATE_VAN.x + 5, GATE_VAN.z + GATE_VAN.hw),
  Z('import_trucks', 'יבוא משאיות — השער', GATE_TRUCK.x - GATE_TRUCK.hw, GATE_TRUCK.z - 6, GATE_TRUCK.x + GATE_TRUCK.hw, GATE_TRUCK.z + 6), ...LOTS.slice(0, 2).map((L) => Z('import_in_' + L.id, L.name + ' — השער הפנימי', SPINE.x0 + 0.4, L.z1 - 4, SPINE.x1 - 0.4, L.z1 + 4)),
  ...MOUTHS.map((m) => Z(...m)),
  R('import_cross', 'מעבר רחוב הרציף', CROSSING.x0, CROSSING.z - 2.5, CROSSING.x1, CROSSING.z + 2.5),
];
const loc = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * o.c + dz * o.s, dz * o.c - dx * o.s]; };
/** הפתח שעיגול ברדיוס r סביב (x, z) נכנס אליו, או null */
export function openingAt(x, z, r = 0) { for (const o of OPENINGS) { if (Math.abs(x - o.x) > 34 || Math.abs(z - o.z) > 34) continue; const [u, v] = loc(o, x, z); if (Math.abs(u) < o.a + r && Math.abs(v) < o.b + r) return o; } return null; }
/** מי שעומד בפתח — הצידה, לרוחב הפתח, אל המדרכה שלידו (gap — מהשוליים). אחרת אותה נקודה */
export function besideOpening(x, z, gap = 1) { const o = openingAt(x, z, gap * 0.8); if (!o) return [x, z]; const [u, v0] = loc(o, x, z), v = (v0 < 0 ? -1 : 1) * (o.b + gap); return [o.x + u * o.c - v * o.s, o.z + u * o.s + v * o.c]; }

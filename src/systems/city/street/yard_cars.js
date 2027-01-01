// (r9-realcars) הרכבים של מוסך טורבו — החצרות של כל הסניפים, האולמות ומתקני ההרמה (growth/world3d.js). הם פריטים של רשת התפאורה, כמו
// המכוניות החונות ברחוב (parked.js): מקרוב הדגם האמיתי עם הלוחית והלוגו, אחר כך הבינוני, ומרחוק הצללית — בלי קריאת ציור משלהם.
// drive — חונה בחוץ: נדחף, נפגע ואפשר להיכנס אליו ולנהוג, בדיוק כמו רכב חונה. בלי drive — תצוגה (על מתקן, על במה, בתוך תא).
// הדגמים תמיד לפי type (vehicles/mesh_car.js), כך שעיצוב חדש של רכב מופיע גם כאן.
import { col, hash1 } from '../geo.js';
import { CARS } from './parked_data.js';
import { PARK_PLATES, parkPlate } from '../../vehicles/plates.js';

export const CLS_YARD = 8, CLS_MOVE = 4; // props.js: עד 300 מ' ב-low ו-430 ב-high · נע — תמיד ברשימה (pull.js RCAP)
export const FLEET = ['turbo_truck', 'turbo_light', 'turbo_tow', 'turbo_heavytow', 'turbo_ambulance', 'turbo_bus', 'turbo_van', 'turbo_pickup', 'turbo_taxi'];
export const BIG = new Set(['turbo_truck', 'turbo_light', 'turbo_tow', 'turbo_heavytow', 'turbo_ambulance', 'turbo_bus']); // הכלים הגדולים: הדגם הבינוני עד 90 מ'

export function createYard({ set, env, kindFor, basis, park }) {
  const owners = new Map(); // בעל הרשימה ('growth', 'license') → Map: מפתח → { item, slot, ... }
  const pool = [];      // פריטים שהתפנו
  const keyOf = (c) => [c.type, c.color, c.x.toFixed(2), c.z.toFixed(2), c.heading.toFixed(3), c.y == null ? '' : c.y.toFixed(2), c.drive ? 1 : 0, c.move ? 1 : 0].join('|');
  function pose(x, y, z, h, flat) {
    const fx = Math.sin(h), fz = -Math.cos(h);
    if (flat) return basis(x, y, z, fx, 0, fz, 0);
    const Y = (u, w) => env.H(x + fx * u - fz * w, z + fz * u + fx * w);
    return basis(x, y, z, fx, (Y(1.6, 0) - Y(-1.6, 0)) / 3.2, fz, (Y(0, 0.8) - Y(0, -0.8)) / 1.6);
  }
  function make(c, owner) {
    const D = CARS[c.type];
    if (!D) return null;
    const flat = !!c.flat, y = c.y ?? env.H(c.x, c.z) + 0.1, pn = Math.floor(hash1(Math.round(c.x * 7 + c.z * 13)) * PARK_PLATES), tint = col(c.color);
    tint[2] += pn * 2; // מספר הלוחית, ארוז בצבע המופע (pull.js)
    const k = kindFor(c.type), M = pose(c.x, y, c.z, c.heading, flat), cls = c.move ? CLS_MOVE : CLS_YARD, i = pool.pop();
    const sh = c.near ? 'near' : !flat, item = i != null ? (set.reuse(i, k, M, tint, cls, !!sh), i) : set.add(k, M, tint, cls, sh); // near: צל אמיתי רק ממש ליד (הכתם שמתחת — בקרקע של החניון)
    if (c.near) { set.near[item] = c.near; set.anyNear = true; if (c.cut) set.cut[item] = c.cut; } // (r10-landside) חניון צפוף: פירוט מלא רק ממש מקרוב, וטווח ציור קצר יותר
    const q = { item, slot: null, lx: c.x, lz: c.z };
    if (c.drive) park.add(q.slot = { id: 'yard' + item, x: c.x, z: c.z, h: c.heading, type: c.type, hex: c.color, L: D.L / 2, W: D.W / 2, d: 'yard', r: -1, plate: parkPlate(pn), item, on: true, vid: null, gone: false, held: false, bay: null, villa: null, k: 0, yard: owner });
    if (c.place && q.slot) { q.slot.place = c.place; q.slot.i = c.i; } if (c.got) c.got(q);
    /** מזיז רכב תצוגה (מתקן, במה, כלי שיוצא מהשער) */
    q.move = (x, yy, z, h) => {
      set.setMatrix(item, pose(x, yy, z, h, flat).elements);
      if (c.move && (x - q.lx) ** 2 + (z - q.lz) ** 2 > 100) { q.lx = x; q.lz = z; set.dirty = true; } // רמת הפירוט והצל לפי המקום החדש
    };
    q.show = (on) => set.setOff(item, !on);
    /** המקום ריק (הכלי יצא לעבודה) / חזר. false — השחקן לקח את הכלי, או שהוא רכב אמיתי עכשיו */
    q.hold = (on) => (q.slot ? park.hold(q.slot, on) : false);
    return q;
  }
  // הרשימה המלאה של מה שעומד עכשיו אצל id. מי שכבר עומד — נשאר (בנייה מחדש של שלב לא נוגעת בו); מי שלא ברשימה — יורד
  return (id, list, V = null) => {
    const cars = owners.get(id) || new Map();
    const next = new Map(), out = [];
    for (const c of list) {
      const k = keyOf(c); let q = next.get(k) || cars.get(k);
      if (q) { cars.delete(k); if (q.slot) q.hold(false); else q.show(true); }
      next.set(k, q || null); out.push(k);
    }
    for (const q of cars.values()) if (q) { if (q.slot) park.remove(q.slot, V); set.setOff(q.item, true); pool.push(q.item); }
    owners.set(id, next);
    return list.map((c, i) => { let q = next.get(out[i]); if (!q) next.set(out[i], q = make(c, id)); return q; });
  };
}

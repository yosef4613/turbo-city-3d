// "כוכב הים" — חדר האוכל והמזנון (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';

export const rooms = { dining: { id: 'dining', name: 'חדר האוכל', r: ROOM.dining, h: 3.6, ...WALLS.grand, floor: m('carpet', '#7a2f33'), windows: [{ side: 'w', n: 4, w: 3, y0: 0.6, y1: 3 }, { side: 'e', n: 4, w: 3, y0: 0.6, y1: 3 }, { side: 's', n: 5, w: 3.4, y0: 0.6, y1: 3 }] } };
export const furnish = {};                 // { חדר(K, R) { … } }
export const people = (R) => { void R; return []; }; // דמויות (אחרי שהריהוט כבר נבנה)
export const actions = [];                 // פעולות F
export function start(R) { void R; }       // בכל כניסה לאונייה
export function step(R, dt) { void R; void dt; }

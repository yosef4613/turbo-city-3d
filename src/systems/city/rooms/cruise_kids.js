// "כוכב הים" — חדר המשחקים לילדים (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';

export const rooms = { kids: { id: 'kids', name: 'חדר המשחקים', r: ROOM.kids, h: 3.6, ...WALLS.grand, floor: m('carpet', '#7fb3c9'), windows: [] } };
export const furnish = {};                 // { חדר(K, R) { … } }
export const people = (R) => { void R; return []; }; // דמויות (אחרי שהריהוט כבר נבנה)
export const actions = [];                 // פעולות F
export function start(R) { void R; }       // בכל כניסה לאונייה
export function step(R, dt) { void R; void dt; }

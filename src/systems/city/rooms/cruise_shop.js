// "כוכב הים" — חנות המזכרות (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';

export const rooms = { shop: { id: 'shop', name: 'חנות המזכרות', r: ROOM.shop, h: 3.6, ...WALLS.grand, floor: m('wood', '#c69a68'), windows: [] } };
export const furnish = {};                 // { חדר(K, R) { … } }
export const people = (R) => { void R; return []; }; // דמויות (אחרי שהריהוט כבר נבנה)
export const actions = [];                 // פעולות F
export function start(R) { void R; }       // בכל כניסה לאונייה
export function step(R, dt) { void R; void dt; }

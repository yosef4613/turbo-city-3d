// "כוכב הים" — הספרייה והטרקלין (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';

export const rooms = { library: { id: 'library', name: 'הספרייה והטרקלין', r: ROOM.library, h: 3.6, ...WALLS.wood, floor: m('wood', '#8a5a38'), windows: [] }, shul: { id: 'shul', name: 'בית הכנסת', r: ROOM.shul, h: 3.6, ...WALLS.wood, floor: m('wood', '#8a5a38'), windows: [] } };
export const furnish = {};                 // { חדר(K, R) { … } }
export const people = (R) => { void R; return []; }; // דמויות (אחרי שהריהוט כבר נבנה)
export const actions = [];                 // פעולות F
export function start(R) { void R; }       // בכל כניסה לאונייה
export function step(R, dt) { void R; void dt; }

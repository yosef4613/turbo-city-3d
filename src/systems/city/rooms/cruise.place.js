// "כוכב הים" — אוניית הנוסעים ברציף הנוסעים (r7-cruise): עולים ברגל בכבש ובגשרון, דרך הדלת שבדופן. הפנים: cruise.js; ההפלגה והחיבור לאונייה: cruise_sail_plan.js
import { CRUISE_QUAY as Q, CRUISE_SPOT } from '../../port/routes.js';
import { Y0, DOOR } from './cruise_plan.js';
import { canBoard, canLeave, pose, state, left, back } from './cruise_sail_plan.js';

const HULL = CRUISE_SPOT[0] + 12, Z = CRUISE_SPOT[1] + DOOR.z, E = Math.PI / 2;
export default () => ({
  id: 'cruise', name: 'כוכב הים', x: CRUISE_SPOT[0], z: CRUISE_SPOT[1], y: Y0, icon: '⚓', row: ['הלובי', 'הסיפון', 'גשר הפיקוד'], sub: 'עולים לאונייה…',
  bg: 'radial-gradient(ellipse at 50% 40%,#1d5a92 0%,#0f2f56 55%,#061427 100%)', hello: 'ברוכים הבאים לכוכב הים. דלפק הקבלה ישר, ומעליו המדרגות לטיילת.',
  open: canBoard, live: { pose, leave: canLeave },
  // בונים את הפנים רק כשהשחקן ברגל על הרציף, והאונייה כאן (או ממש חוזרת)
  near: (p) => p.foot && p.x < Q.gate.x + 3 && p.z > Q.z0 && p.z < Q.z1 && (state() === 'quay' ? left() > 14 : back() < 45),
  at: { x: Q.ramp.x, z: Q.ramp.zFoot + 1.4, nx: 0, nz: 1 }, // במפה: תחתית הכבש (הדלת עצמה באוויר, מעל המים)
  doors: [{ id: 'main', wx: HULL, wz: Z, nx: 1, nz: 0, x: HULL + 2, z: Z, y: Q.ramp.head, heading: -E, sill: 0.85, land: [Q.ramp.x, Z], w: 1.6, pass: 1.5, draw: false, to: { room: 'lobby', at: [DOOR.x - 1.8, DOOR.z], yaw: -E } }],
});

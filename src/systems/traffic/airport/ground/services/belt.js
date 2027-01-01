// המסוע: נוסע לדלת הבטן הקדמית, הרצועה מתרוממת לסף; עובד למעלה ועובד למטה
import { VEH } from '../plan.js';
import { side } from './util.js';

export function rampAngle(v) { const top = (v.sv.sill || 2) - 0.95; return Math.asin(Math.min(0.6, Math.max(0, top) / (VEH.belt.L - 0.3))); }
export const rampTop = (v) => 0.95 + Math.sin(rampAngle(v) * v.anim.ramp) * (VEH.belt.L - 0.6);

export const belt = {
  lower: 'ramp',                                   // לפני היציאה מורידים את הרצועה
  crew(G, v) {
    const [x, z] = side(v, 1.6, VEH.belt.L / 2 - 0.8);
    return [G.newWorker('loader', x, z, { h: v.h + Math.PI / 2 }), G.newWorker('loader', v.x, v.z, { attach: v, ax: 0.25, az: -VEH.belt.L / 2 + 0.6, onRamp: true, h: v.h })];
  },
  step(G, v, dt, up) { up('ramp', 0.3); },
  ride(v) { return rampTop(v); },                  // גובה העובד שעומד על הכלי
  // המסוע נשאר עד שההעמסה נגמרת
  done: (ta, sv) => ta.t >= sv.end && (ta.done.load || ta.t > sv.end + 40) && !(ta.veh.load && ta.veh.load.state === 'work'),
};

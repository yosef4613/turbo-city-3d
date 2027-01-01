// קייטרינג: התא מתרומם על מספריים עד סף הדלת האחורית ונשלף קדימה עד הדלת; עובד עומד על הבמה
export const liftY = (v) => v.anim.lift * (v.sv.lift || 0);
// תא הקייטרינג: מאחורי תא הנהג; כשהוא מעל גובה התא (‎> 1 מ') הוא נשלף קדימה עד שהבמה נוגעת בדלת
export const boxZ = (v) => { const k = Math.max(0, Math.min(1, (liftY(v) - 1.05) / Math.max(0.05, (v.sv.lift || 0) - 1.05))); return 0.95 - 2.25 * k * k * (3 - 2 * k); };

export const cater = {
  lower: 'lift',
  crew: (G, v) => [G.newWorker('cater', v.x, v.z, { attach: v, ax: 0, az: -3.6, h: v.h })],
  step(G, v, dt, up) { if (v.t > 2 || v.lowering) up('lift', 0.13); },
  ride(v, w) { w.az = boxZ(v) - 2.45; return liftY(v) + 1.27; },
  finished(G) { G.stats.catered++; },
};

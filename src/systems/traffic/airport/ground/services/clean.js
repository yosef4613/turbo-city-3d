// ניקיון: משאית שהתא שלה מתרומם לדלת (כמו קייטרינג). שלושה מנקים נכנסים עם ציוד ויוצאים עם שקיות
import { liftY, boxZ } from './cater.js';

export const clean = {
  lower: 'lift',
  crew: (G, v) => [0, 1, 2].map((i) => G.newWorker('clean', v.x, v.z, { attach: v, ax: (i - 1) * 0.7, az: -3.2, h: v.h, i })),
  step(G, v, dt, up) { if (v.t > 2 || v.lowering) up('lift', 0.14); },
  // על הבמה כשהתא עולה; בפנים בזמן העבודה; חוזרים לבמה לפני שהיא יורדת
  ride(v, w) {
    const D = v.sv.dur, t = v.t - 9 - w.i * 1.6, back = D - 9 - w.i * 1.6 - v.t, into = Math.max(0, Math.min(1, t / 2.5)) * Math.max(0, Math.min(1, back / 2.5));
    w.az = boxZ(v) - 2.45 - into * 2.2; w.hide = into > 0.97; w.pose = into > 0.03 && into < 0.97 ? 'walk' : v.t > D - 12 ? 'carry' : 'stand';
    return liftY(v) + 1.27;
  },
  finished(G) { G.stats.cleaned++; },
};

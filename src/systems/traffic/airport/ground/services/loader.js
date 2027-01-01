// מעמיס המטען: המשטח עולה לדלת הבטן עם מכולה, והיא נכנסת; אחר כך יורדת מכולה. v.anim: ramp — הגשר לדלת, lift — המשטח, box — המכולה
import { VEH } from '../plan.js';
import { side } from './util.js';

const CYC = 26;     // שנ׳ למכולה אחת: עלייה, הכנסה, ירידה
const k3 = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const loader = {
  lower: 'ramp',
  crew(G, v) { const [x, z] = side(v, 2.5, 2.2), [x2, z2] = side(v, -2.5, 1); return [G.newWorker('loader', x, z, { h: v.h - Math.PI / 2, pose: 'radio' }), G.newWorker('loader', x2, z2, { h: v.h + Math.PI / 2, pose: 'push' })]; },
  step(G, v, dt, up) {
    up('ramp', 0.16);
    const A = v.anim; if (v.lowering) { A.lift = Math.max(0, A.lift - 0.2 * dt); A.box = 0; return; }
    const n = v.sv.n || 4, t = v.t - 9, i = Math.floor(t / CYC), c = (t - i * CYC) / CYC; if (t < 0 || i >= n) { if (i >= n) { A.box = 0; A.lift = Math.max(0, A.lift - 0.2 * dt); } return; }
    A.lift = c < 0.35 ? k3(c / 0.35) : c < 0.7 ? 1 : 1 - k3((c - 0.7) / 0.3);
    // קודם פורקים (מהבטן החוצה), ובחצי השני מעמיסים
    const outw = i < Math.ceil(n / 2), m = k3((c - 0.38) / 0.28);
    A.box = outw ? (c < 0.38 ? 0 : Math.max(0.001, 1 - m)) : c > 0.68 ? 0 : 0.001 + 0.999 * m;
    if (v.ci !== i && c > 0.6) { v.ci = i; G.stats.boxes++; }
  },
  done: (ta, sv, v) => v.t >= 9 + (sv.n || 4) * CYC + 2,
  finished() {},
};
void VEH;

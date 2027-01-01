// רכבת המזוודות בעמדה: העובד שמעביר ביד (באזוריים). המזוודות עצמן — ../bags.js
import { VEH } from '../plan.js';

export const train = {
  crew(G, v) {
    const sv = v.sv; if (!sv.hand) return [];
    const H = sv.hold, d0 = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2, cx = v.x - Math.sin(v.h) * d0, cz = v.z + Math.cos(v.h) * d0;
    return [G.newWorker('loader', (cx + H.x) / 2 + 0.6, (cz + H.z) / 2, { h: 1.5 * Math.PI })];
  },
  step(G, v, dt) { G.bags.step(v, dt); },
  done: (ta, sv, v, G) => G.bags.done(ta, v.name, sv),
};

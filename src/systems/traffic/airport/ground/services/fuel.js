// מכלית הדלק: מול השפה הקדמית של הכנף; צינור נמתח לפתח התדלוק ועובד עומד לידה
import { VEH } from '../plan.js';
import { side } from './util.js';

export const fuel = {
  crew(G, v) { const [x, z] = side(v, -1.9, -VEH.fuel.L * v.scale / 2 + 2.6); return [G.newWorker('fuel', x, z, { h: v.h + Math.PI / 2 })]; },
  step(G, v, dt) { if (v.t > 5) v.anim.hose = Math.max(0, Math.min(1, v.anim.hose + (v.t > v.sv.dur - 4 ? -dt : dt) / 4)); },
  /** הצינור לציור */
  hose(v) {
    const c = Math.cos(v.h), s = Math.sin(v.h), R = v.sv.reel;
    return { a: { x: v.x + R.lx * c - R.lz * s, y: 1.05, z: v.z + R.lx * s + R.lz * c }, b: v.sv.panel, k: v.anim.hose, sag: 0.6, kind: 'fuel' };
  },
  finished(G) { G.stats.fuelled++; },
};

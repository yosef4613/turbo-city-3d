// מי שתייה ושירותים: רכב קטן מאחורי הכנף, עובד מחבר צינור לפתח שבתחתית הגוף. אצל רכב השירותים העובד עולה על במה קטנה
import { side } from './util.js';

const hoseOf = (kind, sag) => (v) => {
  const [x, z] = side(v, kind === 'lav' ? -0.9 : 0.9, 1.4);
  return { a: { x, y: 0.95, z }, b: v.sv.panel, k: v.anim.hose, sag, kind };
};
function hoseStep(v, dt, t0, t1) { if (v.t > t0) v.anim.hose = Math.max(0, Math.min(1, v.anim.hose + (v.t > t1 ? -dt : dt) / 2.5)); }
export const water = {
  crew(G, v) { const [x, z] = side(v, 1.75, -1.2); return [G.newWorker('water', x, z, { h: v.h, pose: 'hose' })]; },
  step(G, v, dt) { hoseStep(v, dt, 4, v.sv.dur - 4); },
  hose: hoseOf('water', 0.35),
  finished(G) { G.stats.watered++; },
};
export const lav = {
  lower: 'lift',
  crew(G, v) { const [x, z] = side(v, -1.75, -1.6); return [G.newWorker('lav', x, z, { h: v.h, pose: 'hose' })]; },
  step(G, v, dt, up) { up('lift', 0.4); hoseStep(v, dt, 4, v.sv.dur - 4); },
  hose: hoseOf('lav', 0.3),
  finished(G) { G.stats.lavs++; },
};

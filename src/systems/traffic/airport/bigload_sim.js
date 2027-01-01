// המטען, בלי דפדפן (tests/airport/ops_node.mjs): אזור התובלה עם פנקס משלו, באותו ממשק ש-ops.js מקבל במשחק מ-bigload.js.
import { createPortSim } from '../../port/sim.js';
import { createCargoSim } from './cargo/sim.js';

export function createNoseSim(layout, seed = 7) {
  let a = seed; const rng = { next: () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; } };
  const C = createCargoSim({ ledger: createPortSim({ rng, groundAt: () => 2.6, rail: null }), rng, gY: layout.ground + 0.05, stands: layout.stands.filter((s) => s.cargo && s.cls === 'E') }); let now = null;
  return { step: (dt, planes) => C.step(dt, planes), update(dt, p, on) { now = p; C.visor(p, on); }, clear: () => C.clear(now), ready: (p) => C.ready(p), state: () => ({ n: C.S.stats.toPlane }), sim: C };
}

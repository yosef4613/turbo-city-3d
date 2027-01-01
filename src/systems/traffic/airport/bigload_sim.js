// המטען, בלי דפדפן (tests/airport/ops_node.mjs, live60.mjs): אזור התובלה עם פנקס משלו ועם רכבת של ארבע מכולות כל שש דקות, באותו ממשק
// ש-ops.js מקבל במשחק מ-bigload.js. createNoseSim(layout, { seed, emit }) → מעבירים ל-createOps בתור nose; ‏ops.update קורא ל-step לבד.
import { createPortSim } from '../../port/sim.js';
import { createCargoSim } from './cargo/sim.js';

export function createNoseSim(layout, { seed = 7, emit = null } = {}) {
  let a = seed, now = null, T = 30, here = false, still = 0; const rng = { next: () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; } }, P = createPortSim({ rng, groundAt: () => 2.6, rail: null }), W = [null, null, null, null];
  const rail = { x: 1560, z: 3393, top: 12.7, deck: 4.9, here: () => here, loaded: () => W.filter((u) => u && !u.back).length, next: () => W.findIndex((u) => u && !u.back), free: () => W.findIndex((u) => !u), open: (i) => !W[i], ready: () => true, take: (i) => { const u = W[i]; W[i] = null; return u; }, put: (i, u) => { u.back = true; W[i] = u; } };
  const C = createCargoSim({ ledger: P, rng, gY: layout.ground + 0.05, stands: layout.stands.filter((s) => s.cargo && s.cls === 'E'), rail, emit });
  function train(dt) {
    if (!here && (T -= dt) < 0) { here = true; still = 0; for (let i = 0; i < 4; i++) { const u = P.makeUnit('40'); P.stage(u, 'train'); W[i] = u; } }
    if (here && (still += dt) > 20 && !rail.loaded() && !C.wantRail()) { here = false; T = 240; W.forEach((u, i) => { if (u) P.kill(u); W[i] = null; }); }
  }
  return { step(dt, planes) { train(dt); C.step(dt, planes); }, update(dt, p, on) { now = p; C.visor(p, on); }, clear: () => C.clear(now), ready: (p) => C.ready(p), state: () => ({ n: C.S.stats.toPlane }), sim: C };
}

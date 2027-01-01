// מיניבוס הצוות (עמדות בלי שרוול): הטייסים ואנשי הצוות, במדים של החברה ועם מזוודות, הולכים אל המדרגות ועולים למטוס לפני הנוסעים.
// אותו כלי מביא גם מנקים וכיבוד למטוסי המנהלים (v.name: clean, cater) — אז יורדים ממנו שני עובדים
import { VEH } from '../plan.js';
import { crewOf } from '../../../../../shared/aircrew.js';

const ROLE = { captain: 'captain', copilot: 'copilot', cabin: 'steward', loadmaster: 'loadmaster' };
export const crew = {
  crew: () => [],
  step(G, v, dt) {
    const out = v.t > v.sv.dur - 4; v.anim.doors = Math.max(0, Math.min(1, v.anim.doors + (out ? -dt : dt) / 1.2));
    const L = v.team || (v.team = v.name === 'crew' ? crewOf(v.ta.type) : [v.name, v.name]), gap = Math.min(2.2, (v.sv.dur - 9) / L.length);
    v.nOut = v.nOut || 0;
    if (v.nOut >= L.length || !(v.t > 3 + v.nOut * gap)) return;
    const i = v.nOut++, c = Math.cos(v.h), s = Math.sin(v.h), D = v.sv.door, x = v.x + 1.5 * c + 0.9 * s, z = v.z + 1.5 * s - 0.9 * c, air = ROLE[L[i]], st = v.ta.veh.stairs;
    const w = G.newWorker(air || L[i], x, z, air ? { airline: v.ta.plane.livery, look: i } : { look: i }), end = () => { w.gone = true; G.stats.crewUp++; };
    if (!st || st.state !== 'work') { G.walkTo(w, [[D.x + 0.9, D.z - 0.6], [D.x + 0.3, D.z]], end); if (air) w.pose = 'roll'; return; }
    const T = st.sv.door, foot = [st.x - Math.sin(st.h) * (VEH.stairs.L / 2 + 0.6), st.z + Math.cos(st.h) * (VEH.stairs.L / 2 + 0.6)];
    G.walkTo(w, [[foot[0], z], foot], () => { w.stairs = { x0: T.x, x1: foot[0], y0: T.y }; G.walkTo(w, [[T.x - 0.4, T.z]], end); w.pose = 'climb'; });
    w.pose = 'roll';
  },
};

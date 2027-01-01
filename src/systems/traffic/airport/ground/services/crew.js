// מיניבוס הצוות (עמדות בלי שרוול): הטייסים ואנשי הצוות יורדים ועולים למטוס
export const crew = {
  crew: () => [],
  step(G, v, dt) {
    const out = v.t > v.sv.dur - 4; v.anim.doors = Math.max(0, Math.min(1, v.anim.doors + (out ? -dt : dt) / 1.2));
    v.nOut = v.nOut || 0;
    if (v.nOut < 4 && v.t > 3 + v.nOut * 2.2) {
      const i = v.nOut++, c = Math.cos(v.h), s = Math.sin(v.h), D = v.sv.door, x = v.x + 1.5 * c + 0.9 * s, z = v.z + 1.5 * s - 0.9 * c;
      const w = G.newWorker('crew', x, z, { look: i, airline: v.ta.plane.livery });   // airline — המדים (uniforms.js)
      G.walkTo(w, [[D.x + 0.9, D.z - 0.6], [D.x + 0.3, D.z]], () => { w.gone = true; G.stats.crewUp++; });
    }
  },
};

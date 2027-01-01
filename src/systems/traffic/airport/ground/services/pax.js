// עמדות מרוחקות: המדרגות לדלת L1, האוטובוס, והנוסעים שיורדים ועולים
import { VEH } from '../plan.js';

// האוטובוס: נוסעים יורדים במדרגות והולכים לאוטובוס (הגעה), או מהאוטובוס במעלה המדרגות (יציאה)
function stepBus(G, v, dt) {
  const { rand, newWorker, walkTo, stats } = G;
  const ta = v.ta, st = ta.veh.stairs;
  v.anim.doors = Math.min(1, v.anim.doors + dt / 1.5);
  if (!st || st.state !== 'work' || st.anim.lift < 0.99) return;
  if (v.pax == null) { v.pax = 8 + Math.floor(rand() * 7); v.sent = 0; v.pt = 0; }
  v.pt += dt;
  if (v.sent < v.pax && v.pt >= 1.4) {
    v.pt = 0; v.sent++; v.last = v.t;
    const D = st.sv.door, foot = { x: st.x - Math.sin(st.h) * (VEH.stairs.L / 2 + 0.6), z: st.z + Math.cos(st.h) * (VEH.stairs.L / 2 + 0.6) };
    const B = v.sv.door;
    if (v.sv.dir === 'in') {
      const w = newWorker('pax', D.x - 0.4, D.z, { y: D.y, look: v.sent });
      walkTo(w, [[foot.x, foot.z], [B.x, B.z]], () => { w.gone = true; stats.paxDown++; });
      w.stairs = { x0: D.x, x1: foot.x, y0: D.y };
    } else {
      const w = newWorker('pax', B.x, B.z, { look: v.sent + 20 });
      walkTo(w, [[foot.x, foot.z], [D.x - 0.4, D.z]], () => { w.gone = true; stats.paxUp++; });
      w.stairs = { x0: D.x, x1: foot.x, y0: D.y };
    }
  }
}

// המדרגות נשארות עד שהאחרון עלה
export const stairs = { lower: 'lift', step(G, v, dt, up) { up('lift', 0.5); }, done: (ta) => !ta.P.svc.busOut || !!ta.done.busOut };
export const bus = {
  step: stepBus,
  done: (ta, sv, v) => v.pax != null && v.sent >= v.pax && v.t > v.last + (sv.dir === 'in' ? 13 : 9),   // מחכים שכל הנוסעים ירדו/עלו
};

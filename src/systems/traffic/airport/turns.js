// מה כל מטוס בעמדה מקבל עכשיו — השורות ללוח (האירוע 'airport:turns', כל 2 שנ'): הטלפון (ui/apps/turnboard.js) והמגדל.
// הנתונים: ground.turn(id) (הסדרן, ground/sim.js), ועליו ירידת הנוסעים והעלייה (pax.js). קוד טהור.
export function createTurns({ planes, ground, flights }) {
  const dep = new Map();          // מטוס → הטיסה הבאה שלו
  if (ground && ground.setFlightOf) ground.setFlightOf((id) => { const f = dep.get(id); return f ? f.flight : null; });
  /** [{ plane, type, stand, name, flight, city, airline, left (שנ' עד שהכול גמור), ready, late, services: [{ key, he, state }] }] — מי שמתעכב קודם */
  return function rows(board) {
    if (!ground || !ground.turn) return [];
    dep.clear(); for (const r of board.dep) if (r.plane) dep.set(r.plane, r);
    const out = [];
    for (const p of planes) {
      if (!p.stand || (p.phase !== 'parked' && p.phase !== 'docking' && p.phase !== 'undock')) continue;
      const T = ground.turn(p.id); if (!T) continue; const f = dep.get(p.id);
      out.push({ plane: p.id, type: p.type, he: p.info.he, stand: p.stand.id, name: p.stand.name, visit: p.visit || 'full', flight: f ? f.flight : null, city: f ? f.city : null, airline: f ? f.name : null, time: f ? f.time : null,
        t: Math.round(T.t), left: T.left, ready: T.ready, late: Math.max(0, Math.round(T.t + T.left - T.dwell)), leaving: p.phase === 'undock',
        services: T.services.map((q) => ({ key: q.key, he: q.he, state: q.state })) });
    }
    return out.sort((a, b) => b.late - a.late || a.left - b.left);
  };
}

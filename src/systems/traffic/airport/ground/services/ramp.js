// אנשי הרחבה: המכוון שמול האף, ואיש הרחבה שמניח ואוסף סדים וקונוסים (וגם הולך עם האוזניות בדחיפה)
import { standOriginZ } from '../../layout.js';
import { planFor } from '../plan.js';

export const WALK = 1.7;           // מהירות הליכה של עובד (074: G77_WALK = 1.74 מ'/שנ׳)

export function createRamp(G) {
  const { C, tas, stats, newWorker, walkTo, setTimeoutW } = G;
  // ---------- איש הרחבה: סדים וקונוסים ----------
  function rampAgent(ta, mode) {
    const P = ta.P, D = P.staffDoor;
    const w = newWorker('ground', D.x, D.z, { speed: mode === 'place' ? WALK : 2.4 });
    ta.workers.push(w);
    const seq = mode === 'place' ? P.order : P.order.slice().reverse().concat([0, 1]);
    let i = 0;
    const next = () => {
      if (ta.gone && mode === 'place') { walkTo(w, [[D.x, D.z]], () => { w.gone = true; }); return; }
      if (i >= seq.length) {
        if (mode === 'place') walkTo(w, [[D.x, D.z]], () => { w.gone = true; });
        else { ta.cleared = true; w.pose = 'stand'; ta.headset = w; stats.clearWait = Math.round(G.simT - (ta.tReq || G.simT)); }
        return;
      }
      const it = ta.items[seq[i++]];
      // ניגשים מבחוץ (לא מתחת לגוף): לנקודה במרחק 0.7 מ' מהפריט
      walkTo(w, [[it.x + (it.x > ta.P.o[0] ? 0.7 : -0.7), it.z]], () => { it.on = mode === 'place'; w.pose = 'bend'; w.t = 0; setTimeoutW(w, 1.2, next); });
    };
    next();
  }

  // ---------- המכוון ----------
  function marshalFor(p) {
    const s = p.stand, oz = standOriginZ(s, p.type);
    const P = planFor(s, p.type, oz, C);
    const w = newWorker('marshal', P.staffDoor.x, P.staffDoor.z, { plane: p });
    walkTo(w, [[P.marshal.x + 1.5, P.marshal.z + 0.5], [P.marshal.x, P.marshal.z]], () => { w.h = Math.PI; w.pose = 'wave'; });
    w.after = 'wave';
    w.home = P.staffDoor; w.noseChock = [P.items[0], P.items[1]];
    return w;
  }

  // ---------- עדכון ----------
  const marshals = new Map();
  /** המכוון יוצא כשהמטוס מתקרב לעמדה (פחות מ-170 מ' בנתיב) */
  function call(p) {
    if (p.phase === 'taxi_in' && p.stand && !marshals.has(p.id) && p.path) {
      const left = p.path[p.path.length - 1].s - p.s;
      if (left < 170) marshals.set(p.id, marshalFor(p));
    }
  }
  // שלבי הסימון
  function step() {
    for (const [id, w] of marshals) {
      const p = w.plane;
      if (w.gone) { marshals.delete(id); continue; }
      if (w.stage === 'chock' || w.stage === 'home') continue;
      if (p.phase === 'taxi_in' && p.path) { const left = p.path[p.path.length - 1].s - p.s; if (!w.path) w.pose = left < 14 ? 'slow' : 'wave'; }
      else if (p.phase === 'docking' || p.phase === 'parked') {
        if (!w.stopT) { w.stopT = G.simT; w.pose = 'stop'; }
        if (G.simT - w.stopT > 2.5 && !w.path) {
          w.stage = 'chock';
          const c = w.noseChock[0];
          walkTo(w, [[c.x + 0.8, c.z - 1.2], [c.x + 0.7, c.z]], () => {
            const ta = tas.get(p.id); if (ta) { ta.items[0].on = true; ta.items[1].on = true; }
            w.pose = 'bend'; setTimeoutW(w, 1.5, () => { w.stage = 'home'; walkTo(w, [[w.x + 1.5, w.z - 3], [w.home.x, w.home.z]], () => { w.gone = true; }); });
          });
        }
      } else if (p.phase === 'gone' || !p.stand) { w.gone = true; }
    }
  }
  return { rampAgent, call, step };
}

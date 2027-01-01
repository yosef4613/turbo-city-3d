// אנשי הרחבה: המכוון שמול האף, ואיש הרחבה שמניח ואוסף סדים וקונוסים (וגם הולך עם האוזניות בדחיפה)
import { standOriginZ } from '../../layout.js';
import { planFor } from '../plan.js';

export const WALK = 1.7;           // מהירות הליכה של עובד (074: G77_WALK = 1.74 מ'/שנ׳)

export function createRamp(G) {
  const { C, tas, stats, newWorker, walkTo, setTimeoutW } = G;
  // ---------- אנשי הרחבה: סדים וקונוסים ----------
  /** מניח הכול אחרי העצירה (איש אחד) */
  function placeItems(ta) { agent(ta, ta.P.place, true, WALK, (w) => goHome(ta, w)); }
  /** אוסף הכול לפני הדחיפה: שני אנשים, כל אחד בצד שלו; האחרון — סדי האף, והוא נשאר עם האוזניות */
  function clearItems(ta) {
    if (ta.clearing) return; ta.clearing = true; const t0 = G.simT;
    ta.cleared = false; let n = 0;
    const fin = (w) => { if (++n < 2) { goHome(ta, w); return; } agent(ta, [0, 1], false, 2.4, (q) => { ta.cleared = true; q.pose = 'stand'; ta.headset = q; stats.clearWait = Math.round(G.simT - t0); }, w); };
    agent(ta, [8, 7, 3, 5], false, 2.4, fin); agent(ta, [2, 4, 6], false, 2.4, fin);
  }
  const goHome = (ta, w) => { const D = ta.P.staffDoor; walkTo(w, [[D.x, D.z]], () => { w.gone = true; }); };
  function agent(ta, seq, put, speed, end, same) {
    const D = ta.P.staffDoor, w = same || newWorker('ground', D.x, D.z, { speed }); if (!same) ta.workers.push(w);
    let i = 0;
    const next = () => {
      if (ta.gone && put) { goHome(ta, w); return; }
      if (i >= seq.length) { end(w); return; }
      const it = ta.items[seq[i++]];
      // ניגשים מבחוץ (לא מתחת לגוף): לנקודה במרחק 0.7 מ' מהפריט
      walkTo(w, [[it.x + (it.x > ta.P.o[0] ? 0.7 : -0.7), it.z]], () => { it.on = put; w.pose = 'bend'; w.t = 0; setTimeoutW(w, 1.2, next); });
    };
    next();
  }

  // ---------- המכוון ----------
  function marshalFor(p) {
    const s = p.stand, oz = standOriginZ(s, p.type);
    const P = planFor(s, p.type, oz, C, p.visit);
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
  return { placeItems, clearItems, call, step };
}

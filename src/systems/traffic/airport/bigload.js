// הקשר בין המטוסים (ops.js) לאזור התובלה: האף הנפתח של המטען הכבד, ומתי המטען גמור ואפשר לצאת.
// מי שמזיז את המכולות: cargo/sim.js. הוא רץ עם הנמל (port/index.js), כי המכולות הן רשומות של הפנקס שלו, והחיבור עובר ב-PORT (shared/portstate.js).
import { PORT } from '../../../shared/portstate.js';

export function createNoseLoad() {
  let now = null; const C = () => PORT.airCargo;
  return {
    /** בכל צעד, למטוס עם אף נפתח. on — האף פתוח, הכבש פרוש והמטוס עומד */
    update(dt, p, on) { now = p; const c = C(); if (c) c.visor(p, on); },
    /** אין גורר על הכבש או בפנים: אפשר לסגור את האף */
    clear: () => { const c = C(); return !c || c.clear(now); },
    /** המטען גמור והמעמיס נסוג: אפשר להזמין דחיפה */
    ready: (p) => { const c = C(); return !c || c.ready(p); },
    dispose() { if (PORT.airport) PORT.airport = null; },
  };
}

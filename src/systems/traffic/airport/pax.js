// r10-airport (188): הנוסעים של כל טיסה בשרוול — יורדים אחרי העצירה ועולים לפני היציאה, נוסע אחרי נוסע (קוד טהור, בלי three).
// עוטף את הסימולציה של שירותי הקרקע (ground/sim.js) בלי לגעת בה: withPax(sim, …) מחזיר את אותו ממשק, ו-ready(p) נכון רק כשכולם עלו.
// בעמדות המרוחקות הנוסעים יורדים במדרגות ונוסעים באוטובוס (ground/services) — שם הספירה של הסימולציה עצמה.
// p.visit (נקבע ב-ops): 'full' — יורדים ועולים; 'in' — רק יורדים, והמטוס ממשיך לחניון; 'out' — בא ריק מהחניון, ורק עולים.
// המקור: 074x3_S15pax.js (S15PAX_P.seats — הכמות לפי הסוג; זרם צפוף ולא 8–14 אנשים) ו-074m (s15fbFlight).
//   האירוע 'airport:pax' { plane, stand, gate, type, dir, n, gap, at, airline } — פעם אחת לכל כיוון, ברגע שהמטוס עוצר.
//   dir: 'in' נוסעים יורדים · 'crewOff' הצוות הקודם יורד אחרי האחרון שבהם · 'crewOn' הצוות החדש עולה לפני הנוסעים · 'out' נוסעים עולים
//   at — בעוד כמה שניות הנוסע הראשון עובר בדלת (שלילי: כבר התחיל). הנוסע ה-i עובר ב-at + i * gap. הטרמינל מצייר מזה הכול.
import { shapeOf } from './ground/plan.js';
import { crewOf } from '../../../shared/aircrew.js';

/** הכמות בכל טיסה (בקנה המידה של הטרמינל: terminal/plan.js · SEATS) */
export const PAX_N = { 'AC-RJ-01': 42, 'AC-NB-01': 66, 'AC-MW-01': 96, 'AC-TP-01': 34, 'AC-LG-01': 136, 'AC-QJ-01': 54, 'AC-XW-01': 104, 'AC-XG-01': 120 };
const DOOR = 25;        // השרוול מחובר (docking 22 שנ') והדלת נפתחת
const IN_MAX = 95;      // כל היורדים — עד כאן, כדי שהניקיון יתחיל
const OUT_LEAD = 150;   // העלייה מתחילה כל כך לפני סוף העמידה
const OUT_END = 35;     // ונגמרת כל כך לפניו
const CREW_GAP = 1.15;  // שנ' בין איש צוות לאיש צוות
const CREW_LEAD = 34;   // הצוות החדש בדלת כל כך לפני הנוסע הראשון

/** לוח הנוסעים של סוג אחד, בשניות מהעצירה. בביקור 'in' אין out, ובביקור 'out' אין in */
export function paxPlan(type, visit = 'full') {
  const n = PAX_N[type]; if (!n) return null;
  const D = shapeOf(type).dwell, gi = Math.min(1.15, IN_MAX / n), end = DOOR + n * gi, a = Math.max(end + 48, D - OUT_LEAD), go = Math.min(1.15, Math.max(0.6, (D - OUT_END - a) / n));
  const I = { at: DOOR, gap: gi }, O = { at: a, gap: go };
  const c = crewOf(type).length, off = { at: end + 4, gap: CREW_GAP, n: c }, on = { at: a - CREW_LEAD, gap: CREW_GAP, n: c };
  return { n, in: visit === 'out' ? null : I, out: visit === 'in' ? null : O, crewOff: visit === 'out' ? null : off, crewOn: visit === 'in' ? null : on, done: visit === 'in' ? off.at + c * CREW_GAP : a + n * go };
}
const count = (q, n, t) => !q ? 0 : Math.max(0, Math.min(n, Math.floor((t - q.at) / q.gap) + 1));

export function withPax(sim, { emit = null } = {}) {
  const on = new Map(), stats = { down: 0, up: 0, flights: 0 };   // plane.id → { p, P, t }
  function begin(p, t) {
    const P = p.stand && p.stand.bridge ? paxPlan(p.type, p.visit) : null; if (!P) return;
    const r = { p, P, t }; on.set(p.id, r);
    if (emit) for (const dir of ['in', 'crewOff', 'crewOn', 'out']) if (P[dir]) emit('airport:pax', { plane: p.id, stand: p.stand.id, gate: p.stand.gate, type: p.type, dir, n: P[dir].n || P.n, gap: P[dir].gap, at: P[dir].at - t, airline: String(p.livery || '').split(':')[0] });
  }
  const api = Object.create(sim);
  api.update = (dt, planes) => {
    sim.update(dt, planes);
    for (const p of planes) {
      const r = on.get(p.id);
      if (p.phase === 'docking' || p.phase === 'parked') { if (!r) begin(p, p.phase === 'parked' ? p.t : 0); else r.t += dt; } else if (r && p.phase !== 'undock') { stats.down += count(r.P.in, r.P.n, r.t); stats.up += count(r.P.out, r.P.n, r.t); stats.flights++; on.delete(p.id); }
    }
    if (on.size > planes.length) for (const [id, r] of on) if (!planes.includes(r.p)) on.delete(id);
  };
  api.ready = (p) => sim.ready(p) && (!on.has(p.id) || on.get(p.id).t >= on.get(p.id).P.done);
  api.readyIn = (p) => { const r = on.get(p.id); return Math.max(sim.readyIn(p), r ? r.P.done - r.t : 0); };
  api.pax = (id) => { const r = on.get(id); return r ? { n: r.P.n, down: count(r.P.in, r.P.n, r.t), up: count(r.P.out, r.P.n, r.t), boarding: !!r.P.out && r.t >= r.P.out.at - 26 && r.t < r.P.done, t: r.t } : null; };
  api.paxStats = () => ({ ...stats });
  // הלוח של הסדרן (החוזה, סעיף 4): שתי שורות נוספות — ירידה ועלייה
  api.turn = (id) => {
    const T = sim.turn ? sim.turn(id) : null, r = on.get(id); if (!T || !r) return T;
    const row = (key, he, q) => { if (!q) return []; const t1 = q.at + (q.n || r.P.n) * q.gap; return [{ key, he, t0: q.at, t1, state: r.t < q.at ? 'wait' : r.t < t1 ? 'work' : 'done' }]; };
    return { ...T, services: [...T.services, ...row('deplane', 'נוסעים יורדים', r.P.in), ...row('crewOff', 'הצוות יורד', r.P.crewOff), ...row('crewOn', 'צוות חדש עולה', r.P.crewOn), ...row('board', 'נוסעים עולים', r.P.out)] };
  };
  return api;
}

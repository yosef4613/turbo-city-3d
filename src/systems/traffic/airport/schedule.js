// לוח הזמנים של השדה (r10-flights): 45 תנועות ב-30 דקות. קוד טהור, בלי three; דטרמיניסטי — רק הזמן של ops.js וזרם ctx.rng('airport').
// שני תורים:
//   נחיתות — PLAN_N הטיסות הבאות, כל אחת עם שעת נגיעה, סוג, חברה ועמדה. הן כבר על הלוחות, וכולן קורות באמת: אם העמדה לא
//     התפנתה בזמן, עוברים לעמדה אחרת (והלוח מתעדכן), ואם אין — כל התור מתעכב (והלוח אומר "עיכוב").
//   המראות — מטוס יוצא מהעמדה רק כשיש לו תור למסלול (slotFor): ההמתנה היא בשער, לא על הציר.
// הכלל של המסלול מהמשחק הקודם (019l2_ft_sched.js): תפוס רק כשמטוס עליו ונמוך מ-4 מ'; מרווח 3 שנ', ועוד 8 אחרי מטוס כבד.
import { PLANE_INFO } from './layout.js';

export const PLAN_N = 8;
const GAP = 73, GAP_RND = 5, MIN_GAP = 64;      // שנ' בין נגיעה לנגיעה: ביניהן נכנסת המראה אחת (מפונה ~33, המראה ~34)
const BIG_GAP = 290;                            // בין רחב לרחב: שני רחבים לא עוברים זה ליד זה, אחד על המסלול ואחד על הציר
const TURN = { A: 250, C: 430, E: 510 };        // סבב משוער בעמדה, כשעוד אין מטוס שאפשר לשאול עליו
const ONE = new Set(['AC-LG-01', 'AC-HC-01', 'AC-XG-01']);   // הענקים — אחד מכל סוג בשדה
export const isBig = (I) => I.span > 58;
/** מאיפה מתחילה הגישה (מ' לפני נקודת המגע), וכמה זמן היא נמשכת עד הנגיעה */
export const finalOf = (I) => (I.vapp < 45 ? 4200 : 9000);
export const approachT = (I) => { const d = finalOf(I), a = Math.min(d, 4000), b = Math.max(0, Math.min(4000, d - 4000)), c = Math.max(0, d - 8000); return a / I.vapp + b / (I.vapp + 8) + c / (I.vapp + 16) + 3; };
/** כמה זמן המסלול תפוס אחרי הנגיעה, וכמה בהמראה (מתחילת הריצה ועד אחרי הניתוק) */
export const clearT = (I) => (I.vapp < 45 ? 22 : isBig(I) ? 40 : 30);
export const rollT = (I) => I.vr / (I.acc * 0.9) + 6;

/**
 * H — מה ש-ops.js נותן: { stands, planes, standBusy, rand, flights, livery(s, type, k), readyIn(p), spawn(plan), eta(p), now() }
 */
export function createSchedule(H) {
  const { stands, planes, standBusy, rand, flights } = H;
  const plans = [];
  let serial = 0, lastTt = H.now() + 65, lastBig = -1e9, sinceGA = 2, sinceCargo = 1, lateBy = 0;

  /** מתי העמדה צפויה להתפנות (זמן סימולציה), כולל הביקורים שכבר מתוכננים בה */
  function freeAt(s, skip = null) {
    const now = H.now(), p = standBusy.get(s.id);
    let f = now;
    if (p) {
      if (p.phase === 'pushback') f = now + 25;
      else if (p.phase === 'undock') f = now + 55;
      else if (p.phase === 'parked' || p.phase === 'docking') f = now + Math.max(p.depPending ? 15 : 45, H.readyIn(p)) + 85;
      else f = now + Math.max(0, H.eta(p)) + 90 + TURN[p.info.cls === 'F' ? 'E' : p.info.cls] + 85;
    }
    for (const q of plans) if (q.s === s && q !== skip) f = Math.max(f, q.tt + 90 + (TURN[q.I.cls] || TURN.E) + 85);
    return f;
  }
  const inField = (t) => planes.some((p) => p.type === t && p.phase !== 'gone') || plans.some((q) => q.type === t);

  function typeFor(s, tt) {
    const ok = s.types.filter((t) => PLANE_INFO[t] && !(ONE.has(t) && inField(t)) && !(isBig(PLANE_INFO[t]) && tt - lastBig < BIG_GAP));
    if (!ok.length) return null;
    const fresh = ok.filter((t) => !inField(t)), from = fresh.length && rand() < 0.7 ? fresh : ok;   // גיוון: בדרך כלל דגם שאין כרגע בשדה
    return from[Math.floor(rand() * from.length)];
  }
  function makePlan() {
    let tt = Math.max(lastTt + GAP + rand() * GAP_RND, H.now() + 60);
    if (tt - lastBig < 90) tt += 7;             // הרחב מפנה את המסלול רק ביציאה הרחוקה
    let best = null, soon = null;
    for (const s of stands) {
      if (!s.types.some((t) => PLANE_INFO[t])) continue;
      const f = freeAt(s), slack = tt - 45 - f;
      if (!soon || f < soon.f) soon = { s, f };
      if (slack < 0) continue;
      let sc = Math.min(slack, 500) + rand() * 160;
      if (s.ga) sc += sinceGA < 3 ? -2000 : sinceGA > 5 ? 400 : 0;
      if (s.cargo) sc += sinceCargo < 2 ? -900 : 0;
      if (!best || sc > best.sc) best = { s, sc };
    }
    let s = best ? best.s : soon.s, type = typeFor(s, tt);
    if (!type) { const alt = stands.filter((q) => q !== s && freeAt(q) < tt - 45).find((q) => typeFor(q, tt)); if (alt) { s = alt; type = typeFor(s, tt); } }
    if (!type) { tt = Math.max(tt, lastBig + BIG_GAP + 1); type = typeFor(s, tt) || s.types.find((t) => PLANE_INFO[t] && !ONE.has(t)) || s.types[0]; }
    if (!best) tt = Math.max(tt, soon.f + 45);
    const I = PLANE_INFO[type], q = { key: 'PL' + (++serial), type, I, s, tt, liv: H.livery(s, type, Math.floor(rand() * 64)) };
    if (isBig(I)) lastBig = tt;
    sinceGA = s.ga ? 0 : sinceGA + 1; sinceCargo = s.cargo ? 0 : sinceCargo + 1;
    lastTt = tt; plans.push(q);
    flights.planned(q.key, { id: q.key, type, livery: q.liv, stand: s }, tt - H.now());
    return q;
  }
  const fill = () => { while (plans.length < PLAN_N) makePlan(); };
  function shift(d) { for (const q of plans) q.tt += d; lastTt += d; lastBig += d; }

  const open = (s) => { const p = standBusy.get(s.id); return !p || p.phase === 'pushback'; };
  /** הנחיתה הבאה: אם הגיע זמנה — נכנסת לגישה */
  function arrivals() {
    fill();
    const q = plans[0], now = H.now();
    if (now < q.tt - approachT(q.I)) return;
    let need = 0;                                     // מרווח מהנוחת שלפניו
    for (const p of planes) if (p.phase === 'approach' || p.phase === 'flare' || p.phase === 'rollout') need = Math.max(need, (p.phase === 'rollout' ? -p.t : H.eta(p)) + MIN_GAP + (isBig(p.info) ? 8 : 0) - approachT(q.I));
    if (need > 0) { shift(Math.min(1, need)); return; }
    if (!open(q.s)) {
      // עמדה אחרת שמתאימה לסוג: פנויה, ועדיף שאף ביקור קרוב לא מחכה לה. מי שהעמדה הייתה שלו מקבל את שלנו, אם היא מתאימה לו
      const c = stands.filter((s) => s !== q.s && open(s) && s.types.includes(q.type)), a = c.find((s) => !plans.some((o) => o.s === s)) || c.find((s) => plans.every((o) => o.s !== s || q.s.types.includes(o.type))) || (lateBy > 40 ? c[0] : null);
      if (!a) { lateBy += 1 / 60; shift(1 / 60); return; }
      for (const o of plans) if (o !== q && o.s === a && q.s.types.includes(o.type)) { o.s = q.s; flights.regate(o.key, o.s); }
      q.s = a; flights.regate(q.key, a);
    }
    lateBy = 0; plans.shift();
    H.spawn(q);
  }

  // ---------- התור למסלול ----------
  const OUT = new Set(['undock', 'pushback', 'start', 'taxi_out', 'hold', 'lineup']);
  const arrT = [], outQ = [];
  /** מתי המטוס p (שעוד בעמדה) יכול להתחיל לרוץ על המסלול, אחרי כל מי שכבר יצא לדרך; hold(p) — בעוד כמה שניות הוא בקו ההמתנה */
  function slotFor(p, hold) {
    const now = H.now(); arrT.length = outQ.length = 0;
    let t = now;
    for (const q of planes) {
      if (q.phase === 'approach' || q.phase === 'flare') arrT.push([now + H.eta(q), clearT(q.info)]);
      else if (q.phase === 'rollout') t = Math.max(t, now + Math.max(2, clearT(q.info) - q.t));
      else if (q.phase === 'roll' || q.phase === 'rotate') t = Math.max(t, now + Math.max(3, rollT(q.info) - q.t));
      else if (OUT.has(q.phase)) outQ.push(q);
    }
    for (const q of plans) arrT.push([q.tt, clearT(q.I)]);
    arrT.sort((a, b) => a[0] - b[0]);
    outQ.sort((a, b) => hold(a) - hold(b)); if (p) outQ.push(p);
    let d = t;
    for (const q of outQ) {
      const T = rollT(q.info); d = Math.max(t, now + hold(q) + 12);
      for (const [a, c] of arrT) { if (d + T + 2 <= a) break; if (d < a + c) d = a + c; }
      t = d + T + 2;
    }
    return { at: d, n: outQ.length - 1 };
  }
  return { plans, arrivals, shift, slotFor, freeAt, fill, isOut: (p) => OUT.has(p.phase), restart(t) { const d = t - (plans[0] ? plans[0].tt : t); if (d > 0) shift(d); }, skipBig(t) { lastBig = Math.max(lastBig, t); } };
}

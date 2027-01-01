// לוח הזמנים של השדה (r10-flights): 45 תנועות ב-30 דקות. קוד טהור, בלי three; דטרמיניסטי — רק הזמן של ops.js וזרם ctx.rng('airport').
// שני תורים:
//   נחיתות — PLAN_N הטיסות הבאות, כל אחת עם שעת נגיעה, סוג, חברה ועמדה. הן כבר על הלוחות, וכולן קורות באמת: אם העמדה לא
//     התפנתה בזמן, עוברים לעמדה אחרת (והלוח מתעדכן), ואם אין — כל התור מתעכב (והלוח אומר "עיכוב").
//   המראות — מטוס יוצא מהעמדה רק כשיש לו תור למסלול (slotFor): ההמתנה היא בשער, לא על הציר.
// הכלל של המסלול מהמשחק הקודם (019l2_ft_sched.js): תפוס רק כשמטוס עליו ונמוך מ-4 מ'; מרווח 3 שנ', ועוד 8 אחרי מטוס כבד.
import { PLANE_INFO } from './layout.js';

export const PLAN_N = 8;
const DEP_MIN = 30, EARLY = 12, GAP_M = 9;                     // נוחת עד 12 שנ' לפני השעה שעל הלוח, אם המסלול פנוי לו; מרווח הביטחון בין ההמראה לנוחת שאחריה
const DEP_T = 44, GAP_RND = 4;     // בין נגיעה לנגיעה: הנוחת מפנה (clearT), ואז המראה אחת (DEP_T)
const BIG_GAP = 290;                            // בין רחב לרחב: שני רחבים לא עוברים זה ליד זה, אחד על המסלול ואחד על הציר
const TURN = { A: 250, C: 430, E: 510 };        // סבב משוער בעמדה, כשעוד אין מטוס שאפשר לשאול עליו
const ONE = new Set(['AC-LG-01', 'AC-HC-01', 'AC-XG-01']);   // הענקים — אחד מכל סוג בשדה
export const isBig = (I) => I.span > 58;
/** מאיפה מתחילה הגישה (מ' לפני נקודת המגע), וכמה זמן היא נמשכת עד הנגיעה */
export const finalOf = (I) => (I.vapp < 45 ? 4200 : 9000);
/** כמה שניות עד הנגיעה, ממרחק d: המהירות יורדת עד 4 ק"מ לפני המגע, ובסוף היישור מאריך במעט */
export const etaFrom = (I, d) => { const c = Math.max(0, Math.min(4000, d - 4000)); return Math.max(0, Math.min(d, 4000)) / I.vapp + (c > 0 ? c / (I.vapp + c / 500) : 0) + Math.max(0, d - 8000) / (I.vapp + 16) + Math.max(0.5, 1.7 + (69 - I.vapp) * 0.13 * (I.vapp > 45)); };
export const approachT = (I) => etaFrom(I, finalOf(I));
/** כמה זמן המסלול תפוס אחרי הנגיעה, וכמה בהמראה (מתחילת הריצה ועד אחרי הניתוק) */
export const clearT = (I) => (I.vapp < 45 ? 16 : isBig(I) ? 35 : 28);
export const rollT = (I) => (I.vr < 45 ? 30 : I.vr / (I.acc * 1.044) + 5);   // הקל איטי: הנוחת שאחריו מחכה שיתרחק

/**
 * H — מה ש-ops.js נותן: { stands, planes, standBusy, rand, flights, livery(s, type, k), readyIn(p), spawn(plan), eta(p), now() }
 */
export function createSchedule(H) {
  const { stands, planes, standBusy, rand, flights } = H;
  const plans = [];
  let serial = 0, lastTt = H.now() - 30, lastBig = -1e9, bigAt = -1e9, lastClear = 30, sinceGA = 2, sinceCargo = 1, lateBy = 0;

  /** מתי העמדה צפויה להתפנות (זמן סימולציה), כולל הביקורים שכבר מתוכננים בה */
  function freeAt(s, skip = null) {
    const now = H.now(), p = standBusy.get(s.id);
    let f = now;
    if (p) {
      if (p.phase === 'pushback') f = now + 25;
      else if (p.phase === 'undock') f = now + 55;
      else if (p.phase === 'parked' || p.phase === 'docking') f = now + Math.max(p.depPending ? 15 : 45, H.readyIn(p)) + 85;
      else if (p.phase === 'tow_in' || p.phase === 'ring_hold' || p.phase.startsWith('park_')) f = now + 260 + (TURN[p.info.cls] || TURN.E);
      else f = now + Math.max(0, H.eta(p)) + 90 + TURN[p.info.cls === 'F' ? 'E' : p.info.cls] + 85;
    }
    for (const q of plans) if (q.s === s && q !== skip) f = Math.max(f, q.tt + 90 + (TURN[q.I.cls] || TURN.E) + 85);
    return f;
  }
  const inField = (t) => planes.some((p) => p.type === t && p.phase !== 'gone') || plans.some((q) => q.type === t);

  const count = (t) => { let n = 0; for (const p of planes) if (p.type === t && p.phase !== 'climb' && p.phase !== 'gone') n++; for (const q of plans) if (q.type === t) n++; return n; };
  const can = (s, t, tt) => PLANE_INFO[t] && count(t) < (t === 'AC-TB-01' ? 3 : t === 'AC-BJ-01' || t === 'AC-PR-01' || t === 'AC-CG-01' ? 4 : 6) && !(ONE.has(t) && inField(t)) && !(isBig(PLANE_INFO[t]) && tt - lastBig < BIG_GAP);
  function typeFor(s, tt) {
    const ok = s.types.filter((t) => can(s, t, tt));
    if (!ok.length) return null;
    const fresh = ok.filter((t) => !inField(t)), from = fresh.length && rand() < 0.7 ? fresh : ok;   // גיוון: בדרך כלל דגם שאין כרגע בשדה
    return from[Math.floor(rand() * from.length)];
  }
  function makePlan() {
    let tt = Math.max(lastTt + lastClear + DEP_T + rand() * GAP_RND, H.now() + 40);
    let best = null, soon = null;
    for (const s of stands) {
      if (!s.types.some((t) => can(s, t, tt))) continue;
      const f = freeAt(s), slack = tt - 45 - f;
      if (!soon || f < soon.f) soon = { s, f };
      if (slack < 0) continue;
      let sc = Math.min(slack, 500) + rand() * 160;
      if (s.ga) sc += sinceGA < 3 ? -2000 : sinceGA > 5 ? 400 : 0;
      if (s.id === 'W3') sc -= 700;               // הדחיפה ממנה עוצרת את התור למסלול: רק כשאין אחרת
      if (s.cargo) sc += sinceCargo < 2 ? -900 : 0;
      if (!best || sc > best.sc) best = { s, sc };
    }
    if (!soon) { soon = { s: stands[0], f: tt }; best = null; }
    const s = best ? best.s : soon.s;
    if (!best) tt = Math.max(tt, soon.f + 45);
    const type = typeFor(s, tt) || s.types.find((t) => PLANE_INFO[t]);
    const I = PLANE_INFO[type], q = { key: 'PL' + (++serial), type, I, s, tt, liv: H.livery(s, type, Math.floor(rand() * 64)) };
    if (isBig(I)) lastBig = tt;
    sinceGA = s.ga ? 0 : sinceGA + 1; sinceCargo = s.cargo ? 0 : sinceCargo + 1;
    lastTt = tt; lastClear = clearT(I); plans.push(q);
    flights.planned(q.key, { id: q.key, type, livery: q.liv, stand: s }, tt - H.now());
    return q;
  }
  const fill = () => { while (plans.length < PLAN_N) makePlan(); };
  function shift(d) { for (const q of plans) q.tt += d; lastTt += d; lastBig += d; }

  const open = (s) => { const p = standBusy.get(s.id); return !p || p.phase === 'pushback'; };
  /** עמדה פתוחה לטיסה q: שלה, או אחרת שמתאימה לסוג — עדיף כזו שאף ביקור קרוב לא מחכה לה; מי שתכנן אותה מקבל את העמדה של q */
  function place(q) {
    if (isBig(q.I) && (H.now() - bigAt < BIG_GAP - 60 || bigOut())) return null;   // (כשהסדר התחלף) לא שני רחבים קרוב זה לזה, ולא כשרחב אחר עוד מחכה להמריא
    if (open(q.s)) return q.s;
    const c = stands.filter((s) => s !== q.s && open(s) && s.types.includes(q.type));
    return c.find((s) => !plans.some((o) => o.s === s)) || c.find((s) => plans.every((o) => o.s !== s || q.s.types.includes(o.type))) || (lateBy > 20 ? c[0] : null) || null;
  }
  const bigOut = () => planes.some((p) => isBig(p.info) && isOut(p) && p.phase !== 'lineup');
  /** הנחיתה הבאה: אם הגיע זמנה — נכנסת לגישה */
  function arrivals() {
    fill();
    const now = H.now();
    let q = plans[0];
    if (now < q.tt - approachT(q.I) - EARLY) return;
    // המרווח מהנוחת שלפניו: הוא מפנה (clearT), ואז ממריא מי שתורו בין שניהם — לפי הסוג שלו
    let last = null, tl = -1e9;
    for (const p of planes) if (p.phase === 'approach' || p.phase === 'flare' || p.phase === 'rollout') { const e = p.phase === 'rollout' ? -p.t : H.eta(p); if (e > tl) { tl = e; last = p; } }
    if (last && tl + clearT(last.info) + depAfter(tl) + GAP_M > approachT(q.I)) return;
    let a = place(q);
    if (!a) {
      // אין לה עמדה: הבאה בתור שיש לה — נוחתת קודם (השעות מתחלפות), והתור לא נעצר
      const j = plans.findIndex((o, i) => i && place(o));
      if (j < 0) { lateBy += 1 / 60; shift(1 / 60); return; }
      const o = plans[j], t = o.tt; o.tt = q.tt; q.tt = t; plans[0] = o; plans[j] = q;
      if (now < o.tt - approachT(o.I)) return;
      q = o; a = place(o);
    }
    if (a !== q.s) {
      for (const o of plans) if (o !== q && o.s === a && q.s.types.includes(o.type)) { o.s = q.s; flights.regate(o.key, o.s); }
      q.s = a; flights.regate(q.key, a);
    }
    if (isBig(q.I)) bigAt = now;
    lateBy = 0; plans.shift(); shift(now + approachT(q.I) - q.tt);   // השעות של הבאים — לפי מה שקרה באמת

    H.spawn(q);
  }

  // ---------- התור למסלול ----------
  const isOut = (p) => OUT.has(p.phase) && p.visit !== 'in';   // (מי שהולך לחניון לא בתור למסלול)
  const OUT = new Set(['undock', 'pushback', 'start', 'taxi_out', 'hold', 'lineup']);
  const arrT = [], outQ = [];
  /** כמה זמן צריכה ההמראה שתיכנס אחרי הנגיעה שבעוד tl שנ' */
  function depAfter(tl) {
    queue();
    let T = DEP_MIN;      // (גם מי שלפניו: אם יפספס את המרווח שלו, הוא זה שימריא כאן)
    for (const q of outQ) { T = Math.max(T, rollT(q.info)); if (q.d0 - H.now() > tl) return Math.max(rollT(q.info), T); if (q.d0 - H.now() < tl - 90) T = DEP_MIN; }
    return T;
  }
  /** מתי המטוס p (שעוד בעמדה) יכול להתחיל לרוץ על המסלול, אחרי כל מי שכבר יצא לדרך; hold(p) — בעוד כמה שניות הוא בקו ההמתנה */
  function slotFor(p, hold) {
    const now = H.now(), t = queue(hold);
    for (const q of plans) arrT.push([q.tt, clearT(q.I), isBig(q.I)]);
    p.toH = hold(p);
    run(t, now, 'd0');                               // בלי p
    outQ.push(p); run(t, now, 'd1');
    let delay = 0;
    for (const q of outQ) if (q !== p) delay = Math.max(delay, q.d1 - q.d0);
    return { at: p.d1, n: outQ.length - 1, delay };  // delay — בכמה p דוחה את מי שכבר בדרך
  }
  /** מי שבדרך למסלול (outQ), והנוחתים שבאוויר (arrT); מחזיר מתי המסלול מתפנה */
  function queue() {
    const now = H.now(), hold = H.toHold; arrT.length = outQ.length = 0;
    let t = now;
    for (const q of planes) {
      if (q.phase === 'approach' || q.phase === 'flare') arrT.push([now + H.eta(q), clearT(q.info), isBig(q.info)]);
      else if (q.phase === 'rollout') t = Math.max(t, now + Math.max(2, clearT(q.info) - q.t));
      else if (q.phase === 'roll' || q.phase === 'rotate') t = Math.max(t, now + Math.max(3, rollT(q.info) - q.t));
      else if (isOut(q)) { q.toH = hold(q); outQ.push(q); }
    }
    arrT.sort((a, b) => a[0] - b[0]);
    run(t, now, 'd0');
    return t;
  }
  function run(t, now, key) {
    outQ.sort((a, b) => a.toH - b.toH);              // מי שמגיע ראשון לקו ההמתנה — ראשון על המסלול
    for (const q of outQ) {
      const T = rollT(q.info); let d = Math.max(t, now + q.toH + 12);
      for (const [a, c, w] of arrT) { if (d + T + 2 <= a) break; const e = a + c + (w && isBig(q.info) ? 45 : 0); if (d < e) d = e; }   // רחב לא יוצא מיד אחרי רחב שנחת: הוא עוד על הציר
      q[key] = d; t = d + T + 2;
    }
  }
  return { skip() { shift(70); }, plans, arrivals, shift, slotFor, freeAt, fill, isOut, restart(t) { const d = t - (plans[0] ? plans[0].tt : t); if (d > 0) shift(d); }, skipBig(t) { lastBig = Math.max(lastBig, t); } };
}

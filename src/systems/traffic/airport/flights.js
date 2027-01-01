// לוח הטיסות (FIDS) — מהטיסות שבאמת קורות בשדה (ops.js). קוד טהור, בלי three.
// כל מטוס מקבל טיסת נחיתה (כשהוא נוצר בגישה) וטיסת המראה (מספר +1, יעד אחר), עם חברה לפי העטיפה שלו.
// הסטטוס לפי השלב האמיתי של המטוס: בגישה — "בזמן"; מהנגיעה — "נחת"; מהעצירה בעמדה — "בשער";
// בהמראה: "בזמן" → "עלייה למטוס" (לקראת היציאה) → "קריאה אחרונה" (הסבב גמור והתור הגיע) → "יצא מהשער" (נדחף / בהסעה)
// → "המריא" (על המסלול ובאוויר).
// הזמנים בשעון המשחק: עכשיו + (שניות סימולציה × דקות משחק לשנייה). בשעון של המשחק (דקה לשנייה) נוחתים כל ~75 דקות משחק,
// לכן מה שכבר קרה יורד מהלוח מהר (KEEP), והקרוב תמיד נראה. שעת ההמראה נקבעת (ולא זזה) 150 שנ' לפני היציאה; לפני כן —
// הערכה שמתעדכנת. "עיכוב" — כשההערכה עברה את השעה שעל הלוח ב-30 דקות (נחיתה) או 45 (המראה), ואז מוצגת גם השעה החדשה (late).
// אחרי שזה קרה — השעה היא השעה האמיתית של הנגיעה / היציאה מהשער. קפיצה של השעון (שינה, המתנה בשער) לא מזיזה מטוסים,
// ולכן כל השעות שעל הלוח זזות איתה.
// מקור: המשחק הקודם — 074k_S15c_ground.js (s15grFidsRows: מספר טיסה = קוד + 100+hash%800, ההמראה +1; S15GR_AL, S15GR_CITY,
// S15GR_ST), 019l2_ft_sched.js (טבלת הטיסות). כמו הלוח בטרמינל (src/systems/city/airport/terminal/plan.js — אותן חברות וערים).

import { etaFrom } from './schedule.js';

/** כמה דקות משחק שורה נשארת על הלוח: אחרי "בשער", ואחרי "המריא"; ולא יותר משתיים כאלה בכל צד (n) */
export const KEEP = { arr: 75, dep: 60, n: 2 };
export const AIRLINE_HE = {
  aurelia: { code: 'AU', name: 'אורליה' }, sunbeak: { code: 'SB', name: 'מקור השמש' }, zebrano: { code: 'ZB', name: 'זברנו' },
  coral: { code: 'CC', name: 'חוף האלמוגים' }, tidewind: { code: 'TW', name: 'רוח הגאות' }, mirage: { code: 'MJ', name: "מיראז'" },
  confetti: { code: 'CF', name: 'קונפטי' }, skyline: { code: 'SK', name: 'קו הרקיע' },
  crateway: { code: 'CW', name: 'ארגזי הדרך', cargo: true }, boxline: { code: 'BX', name: 'קו התיבה', cargo: true },
  private: { code: 'TJ', name: 'טיסה פרטית', ga: true },
  swiftpak: { code: 'SP', name: 'חבילה מהירה', cargo: true }, pelicarga: { code: 'PC', name: 'שקנאי המטען', cargo: true },
};
export const CITIES = ['אתונה', 'לרנקה', 'רומא', 'פריז', 'ברלין', 'אילת', 'וינה', 'מדריד', 'לונדון', 'פראג', 'בודפשט', 'ניס'];
export const STATUS = {
  ontime: { he: 'בזמן', c: '#57d27a' }, board: { he: 'עלייה למטוס', c: '#ffd25a' }, final: { he: 'קריאה אחרונה', c: '#ff9f43' },
  landed: { he: 'נחת', c: '#8fd0ff' }, atgate: { he: 'בשער', c: '#8fd0ff' }, gone: { he: 'יצא מהשער', c: '#c8d0da' },
  dep: { he: 'המריא', c: '#9aa3ad' }, late: { he: 'עיכוב', c: '#ff7a5c' }, approach: { he: 'בנחיתה', c: '#8fd0ff' },
};
function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
export const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const r5 = (m) => Math.round(m / 5) * 5;

/**
 * createFlights({ clock }) — clock: { tod (שעות), scale (דקות משחק לשנייה) }
 * assign(p, kind) — לטיסה חדשה; update(planes, info) — בכל צעד (זול); rows() — הלוח
 */
export function createFlights({ clock }) {
  const nowMin = () => (clock ? ((clock.day || 1) - 1) * 1440 + clock.tod * 60 : 720);   // דקות מתחילת המשחק
  const rate = () => (clock && clock.scale > 0 ? clock.scale : 1);
  const flights = [];      // כל הטיסות שעל הלוח
  const byPlane = new Map(); // plane.id → { arr, dep }
  let serial = 0;
  // r5-econ: חברה שטורבו קנתה — אותו מזהה (הצבעים והשערים לא זזים), שם וקוד של טורבו אוויר, גם בטיסות שכבר על הלוח
  const alias = new Map(), OURS = { code: 'TB', name: 'טורבו אוויר' };
  const nameOf = (air) => (alias.has(air) ? OURS : AIRLINE_HE[air]) || { code: 'TC', name: air };
  function rename(air, on) {
    if (on) alias.set(air, 1); else alias.delete(air);
    const A = nameOf(air);
    for (const f of flights) if (f.airline === air) { f.name = A.name; f.code = A.code; f.flight = `${A.code} ${f.num}`; }
  }

  function airlineOf(p) { return String(p.livery || 'aurelia:0').split(':')[0]; }
  function gateOf(s) {
    if (!s) return '';
    if (s.gate) return String(s.gate);
    if (s.cargo) return 'מטען';
    if (s.ga) return 'פרטי';
    const m = /\d+/.exec(s.name || ''); return m ? m[0] : s.id;
  }
  function make(p, kind, t, base) {
    const air = airlineOf(p), A = nameOf(air);
    const h = fnv1a(p.id + ':' + air + ':' + (++serial));
    const num = base != null ? base + 1 : 100 + (h % 800);
    let city = CITIES[(h >>> 7) % CITIES.length];
    if (base != null && byPlane.get(p.id) && byPlane.get(p.id).arr && byPlane.get(p.id).arr.city === city) city = CITIES[((h >>> 7) + 5) % CITIES.length];
    const f = { id: p.id + kind, plane: p.id, kind, airline: air, name: A.name, code: A.code, num, flight: `${A.code} ${num}`, city, gate: gateOf(p.stand),
      t: r5(t), est: t, late: 0, min: t, pos: 0, st: 'ontime', cargo: !!(AIRLINE_HE[air] && (AIRLINE_HE[air].cargo || AIRLINE_HE[air].ga)), ga: !!(AIRLINE_HE[air] && AIRLINE_HE[air].ga), type: p.type, until: null };
    flights.push(f);
    return f;
  }
  /** טיסת נחיתה למטוס שנוצר בגישה (etaSec — עד הנגיעה). planKey — הנחיתה המתוכננת שכבר על הלוח (אותה טיסה) */
  // noDep — אחרי הפריקה המטוס הולך לחניון: אין לו המראה על הלוח (היא תיווצר כשיחזור משם — departure)
  function arrival(p, etaSec, planKey = null, noDep = false) {
    const pl = planKey ? byPlane.get(planKey) : null;
    if (pl && pl.arr) {
      byPlane.delete(planKey);
      const A = pl.arr; A.plane = p.id; A.id = p.id + 'arr'; A.est = nowMin() + etaSec * rate(); A.gate = gateOf(p.stand); A.st = 'ontime';
      const rec = { arr: A, dep: null };
      byPlane.set(p.id, rec);
      if (!noDep) rec.dep = make(p, 'dep', nowMin() + (etaSec + 600) * rate(), A.num);
      return rec;
    }
    const rec = { arr: make(p, 'arr', nowMin() + etaSec * rate()), dep: null };
    byPlane.set(p.id, rec);
    if (!noDep) rec.dep = make(p, 'dep', nowMin() + (etaSec + 600) * rate(), rec.arr.num);
    return rec;
  }
  /** מטוס שבא מהחניון לעמדה: רק המראה */
  function departure(p, etaSec) { const rec = { arr: null, dep: make(p, 'dep', nowMin() + etaSec * rate()) }; byPlane.set(p.id, rec); return rec; }
  /** נחיתה מתוכננת (המטוס עוד לא בגישה): pseudo = { id, type, livery, stand } */
  function planned(key, pseudo, etaSec) {
    const rec = { arr: make(pseudo, 'arr', nowMin() + etaSec * rate()), dep: null, planned: true };
    byPlane.set(key, rec);
    return rec;
  }
  /** העמדה של הטיסה התחלפה (schedule.js) */
  function regate(key, stand) { const rec = byPlane.get(key); if (rec) for (const f of [rec.arr, rec.dep]) if (f) f.gate = gateOf(stand); }
  function drop(key) {
    const rec = byPlane.get(key); if (!rec) return;
    byPlane.delete(key);
    for (const f of [rec.arr, rec.dep]) { const i = flights.indexOf(f); if (i >= 0) flights.splice(i, 1); }
  }
  /** מטוס שחונה כבר בהתחלה: נחת לפני t שניות (בשער), ויש לו המראה. towed — הגיע מהחניון: רק המראה */
  function parked(p, towed = false) {
    const rec = { arr: make(p, 'arr', nowMin() - p.t * rate()), dep: null };
    rec.arr.st = 'atgate'; rec.arr.until = nowMin() + Math.max(1, KEEP.arr - p.t * rate());   // מי שנחת מזמן — כבר לא על הלוח
    byPlane.set(p.id, rec);
    rec.dep = make(p, 'dep', nowMin() + 60, rec.arr.num);
    if (towed) { flights.splice(flights.indexOf(rec.arr), 1); rec.arr = null; }
    return rec;
  }

  // ---------- עדכון ----------
  // info: { simT, tdz, plans (schedule.js: הנחיתות הבאות), departures(map) (plane.id → בעוד כמה שניות הוא יוצא מהשער) }
  let acc = 0, lastNow = null, lastSim = 0, drift = 0;
  const depIn = new Map();
  // שלב של ההמראה: בא מהחניון (-1) · לפני שהמטוס נחת (0) · נחת ומסיע לשער (1) · בעמדה (2) · יצא (3) — row.pos: למי שצריך לעלות למטוס (הטרמינל)
  const IN = new Set(['rollout', 'taxi_in', 'gatewait']), AT = new Set(['docking', 'parked']), OUT = new Set(['undock', 'pushback', 'start', 'taxi_out', 'hold', 'lineup']), UP = new Set(['roll', 'rotate', 'climb']), TOW = new Set(['park_push', 'park_start', 'tow_in', 'ring_hold']);   // TOW — בא מהחניון לעמדה (moves.js)
  const happened = (f, now) => { if (Math.abs(now - f.t) >= 5) f.t = r5(now); f.est = now; f.late = 0; };   // זה קרה: השעה שעל הלוח — השעה האמיתית
  const lateOf = (f, min) => (f.est > f.t + min ? Math.max(5, r5(f.est) - f.t) : 0);
  /** קפיצה של השעון, בלי שהמטוסים זזו: כל השעות זזות איתה */
  function follow(now, simT, R) {
    if (lastNow != null) drift += now - lastNow - (simT - lastSim) * R;
    lastNow = now; lastSim = simT;
    if (Math.abs(drift) < 5) return;
    const d = r5(drift); drift -= d;
    for (const f of flights) { f.t += d; f.est += d; if (f.until != null) f.until += d; }
  }
  function update(planes, info, dt) {
    acc += dt;
    if (acc < 1) return false;
    acc = 0;
    const now = nowMin(), R = rate();
    follow(now, info.simT, R);
    // הנחיתות שעוד לא בגישה: השעה זזה עם התור; "עיכוב" — כשזזה ביותר מ-30 שנ' מהשעה שעל הלוח
    for (const q of info.plans) {
      const rec = byPlane.get(q.key), f = rec && rec.arr; if (!f) continue;
      f.est = now + (q.tt - info.simT) * R;
      if (f.est < f.t - 5) f.t = r5(f.est);
      f.late = lateOf(f, 30 * R); f.st = f.late ? 'late' : 'ontime';
    }
    // ההמראות: מתי כל חונה צפוי לצאת מהשער (ops.js); השעה נקבעת 150 שנ' לפני, ומשם — "עיכוב" אם זזה
    for (const [id, sec] of info.departures(depIn)) {
      const rec = byPlane.get(id), f = rec && rec.dep; if (!f) continue;
      f.est = now + sec * R;
      if (!f.fixed) { f.t = r5(f.est); if (sec < 150) f.fixed = true; }
      f.late = lateOf(f, 45 * R);
    }
    for (const p of planes) {
      const rec = byPlane.get(p.id); if (!rec) continue;
      const A = rec.arr, D = rec.dep;
      if (A && !A.until) {
        if (p.phase === 'approach') {
          const d = (p.tdz || info.tdz) - p.x;
          A.est = now + etaFrom(p.info, d) * R; if (A.est < A.t - 5) A.t = r5(A.est); A.late = lateOf(A, 30 * R);
          A.st = d < 2600 ? 'approach' : A.late ? 'late' : 'ontime';
        } else if (p.phase === 'flare') A.st = 'approach';
        else if (p.phase === 'climb') { A.est = now + 180 * R; A.late = Math.max(5, lateOf(A, 0)); A.st = 'late'; }   // סיבוב נוסף: יחזור לגישה
        else if (IN.has(p.phase)) { if (A.st !== 'landed') happened(A, now); A.st = 'landed'; }
        else if (AT.has(p.phase)) { if (A.st !== 'landed') happened(A, now); A.st = 'atgate'; A.until = now + KEEP.arr; }
      }
      if (D) {
        const tow = TOW.has(p.phase), air = tow || p.phase === 'approach' || p.phase === 'flare' || (p.phase === 'climb' && p.around);
        D.pos = tow ? -1 : air ? 0 : IN.has(p.phase) ? 1 : AT.has(p.phase) ? 2 : 3;
        D.min = now + (D.pos === 2 ? info.readyIn(p) * R : D.pos < 2 ? 400 * R : 0);   // לפני זה הוא בטוח לא יוצא (הסבב בעמדה)
        if (D.pos < 2) { D.est = Math.max(D.est, now + (D.pos === 1 ? 480 : tow ? 780 : 600) * R); D.t = r5(D.est); }   // עוד לא בעמדה: סבב שלם לפניו
        else if (p.phase === 'docking') D.st = 'ontime';
        else if (p.phase === 'parked') {
          // "קריאה אחרונה" — הסבב גמור והתור למסלול הגיע (מי שגמור ומחכה לתור ארוך — עדיין לא)
          const left = D.est - now;
          D.st = p.depPending && left < 60 * R ? 'final' : D.late ? 'late' : left < 130 * R ? 'board' : 'ontime';
        } else if (OUT.has(p.phase)) { if (D.st !== 'gone') happened(D, now); D.st = 'gone'; }
        else if (UP.has(p.phase)) { D.st = 'dep'; D.late = 0; if (!D.until) D.until = now + KEEP.dep; }
        if (D.gate === '' && p.stand) D.gate = gateOf(p.stand);
      }
    }
    // מטוסים שעזבו את השדה — ההמראה נשארת "המריא" עד שתוקפה פג; מי שנעלם לפני שנחת — יורד מהלוח
    for (const [id, rec] of byPlane) if (!rec.planned && !planes.some((p) => p.id === id)) {
      if (rec.arr && rec.arr.st !== 'landed' && rec.arr.st !== 'atgate') { drop(id); continue; }
      if (rec.arr && !rec.arr.until) rec.arr.until = now;
      if (!rec.arr && !rec.dep) byPlane.delete(id);
      if (rec.dep) { rec.dep.st = 'dep'; rec.dep.pos = 3; rec.dep.late = 0; if (!rec.dep.until) rec.dep.until = now + KEEP.dep; }
    }
    // ניקוי: מה שעבר את until (בשער / המריא), ומה שמעבר לשתי השורות הישנות האחרונות
    for (const kind of ['arr', 'dep']) {
      const old = flights.filter((f) => f.kind === kind && !f.cargo && f.until != null);
      if (old.length > KEEP.n) old.sort((a, b) => b.until - a.until).slice(KEEP.n).forEach((f) => { f.until = now - 1; });
    }
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      if (f.until != null && now > f.until) { flights.splice(i, 1); const rec = byPlane.get(f.plane); if (rec) { if (rec.arr === f) { rec.arr = null; rec.was = f; } if (rec.dep === f) rec.dep = null; } }   // was — לשלט של השער, כשהמטוס עוד עומד שם
    }
    return true;
  }
  // ---------- השערים ----------
  const HERE = new Set(['docking', 'parked', 'undock', 'pushback']);
  /** מה כל שער מציג עכשיו (השלט מעל השרוול, הדלפק): ההמראה של המטוס שבעמדה (מי שהולך משם לחניון — הנחיתה
   *  שלו, st 'atgate'); עמדה ריקה — הנחיתה הבאה שכבר שובצה אליה.
   *  kind: 'dep' | 'arr' | null (אין טיסה: כל השדות ריקים). [{ gate, stand, kind, airline, name, code, num, flight, city, plane, type, st }] */
  function gates(planes, stands) {
    const out = [];
    for (const s of stands) {
      if (!s.gate) continue;
      let f = null;
      for (const p of planes) if (p.stand === s && HERE.has(p.phase)) { const rec = byPlane.get(p.id); if (rec) f = rec.dep || rec.arr || rec.was || null; }   // (בלי המראה — מי שפורק והולך לחניון: הטיסה שבה הגיע)
      if (!f) { const g = String(s.gate); for (const a of flights) if (a.kind === 'arr' && a.until == null && a.gate === g && (!f || a.est < f.est)) f = a; }
      out.push(f ? { gate: s.gate, stand: s.id, kind: f.kind, airline: f.airline, name: f.name, code: f.code, num: f.num, flight: f.flight, city: f.city, plane: f.plane, type: f.type, st: f.st }
        : { gate: s.gate, stand: s.id, kind: null, airline: null, name: '', code: '', num: null, flight: '', city: '', plane: null, type: null, st: null });
    }
    return out;
  }
  const gateKey = new Map();
  /** רק השערים שמשהו בשורה שלהם התחלף מהקריאה הקודמת (האירוע 'airport:gate') */
  function gateNews(planes, stands) {
    return gates(planes, stands).filter((g) => { const k = Object.values(g).join('|'); if (gateKey.get(g.gate) === k) return false; gateKey.set(g.gate, k); return true; });
  }
  /** השורות: { arr: [...], dep: [...] } לפי הזמן; passengersOnly — בלי מטען (בטרמינל). time — השעה שעל הלוח; late — כמה דקות עיכוב
   *  (0 — אין; השעה החדשה: t + late); pos — בהמראות: -1 בא מהחניון · 0 המטוס באוויר · 1 נחת,
   *  בדרך לשער · 2 בעמדה · 3 יצא; minT — לפני זה הוא בטוח לא יוצא */
  function rows(passengersOnly = false) {
    const out = { now: nowMin(), arr: [], dep: [] };
    const now = out.now;
    const list = flights.filter((f) => !(passengersOnly && f.cargo) && f.t < now + 1440).sort((a, b) => a.t - b.t);
    for (const f of list) {
      const row = { id: f.id, kind: f.kind, time: hhmm(f.t), t: f.t, est: hhmm(f.est), estT: Math.round(f.est), late: f.late, lateTime: f.late ? hhmm(f.t + f.late) : '', minT: Math.round(f.min), pos: f.pos, flight: f.flight, code: f.code, num: f.num, airline: f.airline, name: f.name, city: f.city, gate: f.gate, st: f.st, he: STATUS[f.st].he, c: STATUS[f.st].c, cargo: f.cargo, ga: f.ga, type: f.type, plane: f.plane };
      out[f.kind].push(row);
    }
    return out;
  }
  return { rename, departure, arrival, planned, regate, drop, parked, update, rows, gates, gateNews, flights: () => flights, of: (id) => byPlane.get(id) || null };
}

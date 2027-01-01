// לוח הטיסות (FIDS) — מהטיסות שבאמת קורות בשדה (ops.js). קוד טהור, בלי three.
// כל מטוס מקבל טיסת נחיתה (כשהוא נוצר בגישה) וטיסת המראה (מספר +1, יעד אחר), עם חברה לפי העטיפה שלו.
// הסטטוס לפי השלב האמיתי של המטוס: בגישה — "בזמן"; מהנגיעה — "נחת"; מהעצירה בעמדה — "בשער";
// בהמראה: "בזמן" → "עלייה למטוס" (לקראת היציאה) → "קריאה אחרונה" (הגורר מתחבר) → "יצא מהשער" (נדחף / בהסעה)
// → "המריא" (על המסלול ובאוויר). "עיכוב" — כשהזמן המשוער עבר את המתוכנן ביותר מ-15 דקות.
// הזמנים בשעון המשחק: עכשיו + (שניות סימולציה × דקות משחק לשנייה). בשעון של המשחק (דקה לשנייה) השדה עושה תנועה כל
// ~3 שעות משחק — לכן הלוח מציג את "היום": מה שנחת/המריא ב-6 השעות האחרונות ומה שצפוי ב-12 הבאות. שעת ההמראה
// נקבעת (ולא זזה) כשהיא קרובה (2.5 שעות משחק); לפני כן — הערכה שמתעדכנת. "עיכוב" — כשההערכה עברה את הקבוע ב-45 דקות.
// מקור: המשחק הקודם — 074k_S15c_ground.js (s15grFidsRows: מספר טיסה = קוד + 100+hash%800, ההמראה +1; S15GR_AL, S15GR_CITY,
// S15GR_ST), 019l2_ft_sched.js (טבלת הטיסות). כמו הלוח בטרמינל (src/systems/city/airport/terminal/plan.js — אותן חברות וערים).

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
      t: r5(t), est: t, st: 'ontime', cargo: !!(AIRLINE_HE[air] && (AIRLINE_HE[air].cargo || AIRLINE_HE[air].ga)), ga: !!(AIRLINE_HE[air] && AIRLINE_HE[air].ga), type: p.type, until: null };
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
    rec.arr.st = 'atgate'; rec.arr.until = nowMin() + 120;   // נשאר על הלוח עוד שעתיים
    byPlane.set(p.id, rec);
    rec.dep = make(p, 'dep', nowMin() + 60, rec.arr.num);
    if (towed) { flights.splice(flights.indexOf(rec.arr), 1); rec.arr = null; }
    return rec;
  }

  // ---------- עדכון ----------
  // info: { simT, tdz, plans (schedule.js: הנחיתות הבאות), departures(map) (plane.id → בעוד כמה שניות הוא יוצא מהשער) }
  let acc = 0;
  const depIn = new Map();
  function update(planes, info, dt) {
    acc += dt;
    if (acc < 1) return false;
    acc = 0;
    const now = nowMin(), R = rate();
    // הנחיתות שעוד לא בגישה: השעה זזה עם התור; "עיכוב" — כשזזה ביותר מ-30 שנ' מהשעה שעל הלוח
    for (const q of info.plans) {
      const rec = byPlane.get(q.key), f = rec && rec.arr; if (!f) continue;
      f.est = now + (q.tt - info.simT) * R;
      if (f.est < f.t - 5) f.t = r5(f.est);
      f.st = f.est > f.t + 30 * R ? 'late' : 'ontime';
    }
    // ההמראות: מתי כל חונה צפוי לצאת מהשער (ops.js); השעה נקבעת 150 שנ' לפני, ומשם — "עיכוב" אם זזה
    for (const [id, sec] of info.departures(depIn)) {
      const rec = byPlane.get(id), f = rec && rec.dep; if (!f) continue;
      f.est = now + sec * R;
      if (!f.fixed) { f.t = r5(f.est); if (sec < 150) f.fixed = true; }
    }
    for (const p of planes) {
      const rec = byPlane.get(p.id); if (!rec) continue;
      const A = rec.arr, D = rec.dep;
      if (A && !A.until) {
        if (p.phase === 'approach' || p.phase === 'flare') { A.st = 'ontime'; if (p.phase === 'flare' || (p.x != null && (p.tdz || info.tdz) - p.x < 2600)) A.st = 'approach'; }
        else if (p.phase === 'rollout' || p.phase === 'taxi_in') A.st = 'landed';
        else if (p.phase === 'docking' || p.phase === 'parked') { A.st = 'atgate'; A.until = now + 360; }
      }
      if (D) {
        if (p.phase === 'parked') {
          const left = D.est - now;
          D.st = p.depPending ? 'final' : left < 130 * R ? 'board' : D.fixed && D.est > D.t + 45 * R ? 'late' : 'ontime';
        } else if (['undock', 'pushback', 'start', 'taxi_out', 'hold', 'lineup'].includes(p.phase)) { if (D.st !== 'gone') { D.est = now; if (now < D.t - 5) D.t = r5(now); } D.st = 'gone'; }
        else if (['roll', 'rotate', 'climb'].includes(p.phase)) { D.st = 'dep'; if (!D.until) D.until = now + 360; }
        if (D.gate === '' && p.stand) D.gate = gateOf(p.stand);
      }
    }
    // מטוסים שעזבו את השדה — ההמראה נשארת "המריא" עד שתוקפה פג
    for (const [id, rec] of byPlane) if (!rec.planned && !planes.some((p) => p.id === id) && rec.dep) { rec.dep.st = 'dep'; if (!rec.dep.until) rec.dep.until = now + 360; }
    // ניקוי: מה שעבר את until (בשער / המריא)
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      if (f.until != null && now > f.until) { flights.splice(i, 1); const rec = byPlane.get(f.plane); if (rec) { if (rec.arr === f) rec.arr = null; if (rec.dep === f) rec.dep = null; if (!rec.arr && !rec.dep) byPlane.delete(f.plane); } }
    }
    return true;
  }
  /** השורות: { arr: [...], dep: [...] } לפי הזמן; passengersOnly — בלי מטען (בטרמינל) */
  function rows(passengersOnly = false) {
    const out = { now: nowMin(), arr: [], dep: [] };
    const now = out.now;
    // "היום": עד 12 שעות קדימה (ההמראות הרחוקות יותר — עוד לא על הלוח)
    const list = flights.filter((f) => !(passengersOnly && f.cargo) && f.t < now + 720).sort((a, b) => a.t - b.t);
    for (const f of list) {
      const row = { id: f.id, kind: f.kind, time: hhmm(f.t), t: f.t, est: hhmm(f.est), estT: Math.round(f.est), flight: f.flight, code: f.code, num: f.num, airline: f.airline, name: f.name, city: f.city, gate: f.gate, st: f.st, he: STATUS[f.st].he, c: STATUS[f.st].c, cargo: f.cargo, ga: f.ga, type: f.type, plane: f.plane };
      out[f.kind].push(row);
    }
    return out;
  }
  return { rename, departure, arrival, planned, regate, drop, parked, update, rows, flights: () => flights, of: (id) => byPlane.get(id) || null };
}

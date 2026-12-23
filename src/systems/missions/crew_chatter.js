// "הצוות מדבר" (סבב 8, r8-crew): ריבי, שמואל ושוקי (ומ-r8: חני מהמוקד, אסתי מהשטח ומלכי מהשוק) נוכחים גם בין המשימות — שיחה קצרה, הודעה קולית או הודעה בטלפון,
// לפי מה שקורה במשחק: עבודה שנגמרה או נכשלה, מכה, קפיצה, דריפט, מהירות, שדרוג, כסף, בוקר/ערב/לילה, גשם, עמידה במקום,
// ליד בית החולים/הטיילת/המסלול, ושקט ארוך (בדיחה, בדיקה, הזמנה למירוץ). הנתונים: data/story/crew_chatter.json.
// כללים: רק דמות שהצטרפה לסיפור (join) · לא בזמן משימה, שיחה, סרטון, מרדף משטרה או חלון פתוח · שורה אחת לכל 2–3 דק׳
// בסך הכול (תגובה לסוף משימת סיפור — אחרי storyGap) · אותה שורה לא חוזרת ברצף (recent), ואותה דמות — רק כשאין אחרת.
// שורה מוקלטת → קול: ברכב בתנועה — שיחה בדיבורית (call), אחרת הודעה קולית עם כתובית (scene). לא מוקלטת → הודעה בטלפון (msg).
// cast (בנתונים) — לכל דמות: weight (המשקל בבחירת הדמות; ריבי — הראשית), every (שניות לפחות בין שתי שורות שלה),
// delivery: 'radio' — שורת רדיו (אסתי): רק ברכב עם רדיו דולק; מוקלטת → radio (קול, ticker וכתובית "ברדיו"), ולפניה
// המעבר של מרדכי (handoff) אם הוקלט; לא מוקלטת → ticker (מרדכי ואסתי בפס הרדיו, בלי קול).
// המנוע עוטף כל קריאה לכאן: שגיאה מכבה את "הצוות מדבר" בלבד (הגיבוי — בלי פטפוט), והמשימות ממשיכות.
const RECENT = 24;
const WET = new Set(['rain', 'storm', 'storm_ending']);
const JOBS = new Set(['delivery', 'taxi', 'tow', 'ambulance']);

export function createCrew(E, data) {
  // E: { api, isDone, rng, pos, quiet() → סיבה|'' ('mission' — משימה פעילה), play(group), cancel(), commsBusy(), emit, setting(k),
  //      enabled, recorded(key), open() → {raceOpen, jobsOpen}, phase(), tod(), gap — מרווח קבוע לבדיקות (?crewgap) }
  const R = { firstDelay: 50, gapMin: 120, gapMax: 180, storyGap: 75, ambientExtra: 40, afterTalk: 3, idleAfter: 80, fastKmh: 120, fastFor: 6, driftDeg: 20, driftFor: 1.25, crashImpulse: 10, bigImpulse: 16, jumpAir: 1, money: [], places: {}, ...((data && data.rules) || {}) };
  if (E.gap > 0) { R.gapMin = R.gapMax = E.gap; R.storyGap = Math.min(R.storyGap, E.gap); R.firstDelay = Math.min(R.firstDelay, E.gap); R.ambientExtra = Math.min(R.ambientExtra, E.gap); }
  const EV = (data && data.events) || {};
  const join = (data && data.join) || {};
  const lines = ((data && data.lines) || []).filter((l) => l && l.id && l.char && l.text && l.event);
  const CAST = (data && data.cast) || {};
  const cast = (ch) => CAST[ch] || {};
  const via = (l) => l.delivery || cast(l.char).delivery || '';
  const every = (ch) => { const s = Number(cast(ch).every) || 0; return E.gap > 0 ? Math.min(s, E.gap) : s; };
  const weight = (ch) => { const w = cast(ch).weight; return Number.isFinite(w) && w >= 0 ? w : 1; };
  const handoff = ((data && data.handoff) || []).filter((l) => l && l.id && l.char && l.text);
  const byEvent = new Map();
  for (const l of lines) for (const ev of [].concat(l.event)) (byEvent.get(ev) || byEvent.set(ev, []).get(ev)).push(l);

  const S = { recent: [], used: {}, moneyStep: null, last: null, n: 0 };
  const lastBy = {}; // דמות → מתי דיברה (t) — ל-every
  const pending = new Map(); // אירוע → {c, until, prio}
  let t = 0, nextAt = R.firstDelay, lastAt = -1e9, idleSince = 0, hushUntil = 0;
  let acc = 0, slow = 0, block = '';
  let fastT = 0, fastDone = false, driftT = 0, driftDone = false, lastHitT = -1e9;
  let still = 0, anchor = null, idleDone = false;
  const near = {};
  let phase = null, wet = false, fired = null;

  const on = () => E.enabled && E.setting('crewChatter') !== false && lines.length > 0;
  const joined = (ch) => !join[ch] || E.isDone(join[ch]);
  const r01 = () => E.rng().next();

  // אירוע → מועמד (עם תוקף). בזמן משימה — רק סוף המשימה עצמה (מה שקרה בתוכה שייך לה)
  const END = new Set(['story_done', 'job_done', 'failed', 'race_done']);
  function push(ev, c = {}) {
    const cfg = EV[ev] || {};
    if (!on() || !byEvent.has(ev)) return;
    if (!END.has(ev) && E.quiet() === 'mission') return;
    if (cfg.chance != null && cfg.chance < 1 && r01() > cfg.chance) return;
    const prio = cfg.prio ?? 1;
    const old = pending.get(ev);
    if (old && old.prio > prio) return;
    pending.set(ev, { c, until: t + (cfg.ttl ?? 20), prio });
  }

  // התנאים של שורה מול ההקשר של האירוע (ומצב העולם)
  function fits(l, c, st) {
    const k = l.condition;
    if (!joined(l.char)) return false;
    if (via(l) === 'radio' && !st.radio) return false;
    if (!k) return true;
    if (k.after && !E.isDone(k.after)) return false;
    if (k.mission && k.mission !== c.mission) return false;
    if (k.job && ![].concat(k.job).includes(c.job)) return false;
    if (k.near && k.near !== c.near) return false;
    for (const f of ['win', 'late', 'big', 'clean']) if (k[f] != null && !!c[f] !== k[f]) return false;
    if (k.raceOpen && !st.raceOpen) return false;
    if (k.jobsOpen && !st.jobsOpen) return false;
    return true;
  }

  // רדיו: ברכב, והרדיו לא כבוי (כל תחנה)
  function radioOn(p) {
    if (!p || !p.vid) return false;
    const a = E.api('audio');
    return !(a && a.station && a.station() === 'off');
  }

  // הבחירה: דמות (לא זו שדיברה אחרונה, אם יש אחרת; לפי המשקל, ולא לפני every שלה) ← שורה (לא מהאחרונות; הכי פחות בשימוש)
  function pick(evs, c, p) {
    const st = { ...(E.open() || {}), radio: radioOn(p) };
    let cand = [];
    for (const ev of evs) for (const l of byEvent.get(ev) || []) if (fits(l, c, st)) cand.push(l);
    // סוף משימת סיפור — רק שורות של המשימה הזאת
    if (evs.includes('story_done')) cand = cand.filter((l) => !(l.event === 'story_done') || (l.condition && l.condition.mission));
    // "סתם" — רק דמות שיש לה שורה שלא נאמרה לאחרונה
    if (evs.includes('ambient')) cand = cand.filter((l) => !S.recent.includes(l.id));
    cand = cand.filter((l) => lastBy[l.char] == null || t - lastBy[l.char] >= every(l.char));
    if (!cand.length) return null;
    const chars = [...new Set(cand.map((l) => l.char))];
    const who = chars.length > 1 ? chars.filter((ch) => ch !== S.last) : chars;
    const tot = who.reduce((a, x) => a + weight(x), 0);
    const w = (x) => (tot > 0 ? weight(x) : 1); // כל המשקלים 0 — שווה בשווה
    let r = r01() * (tot > 0 ? tot : who.length), ch = who[who.length - 1];
    for (const x of who) { r -= w(x); if (r < 0) { ch = x; break; } }
    const mine = cand.filter((l) => l.char === ch);
    // "סתם" — רק שורות שלא נאמרו לאחרונה; לאירוע — אם אין, הישנה מבין האחרונות (אבל לא האחרונה עצמה)
    const fresh = mine.filter((l) => !S.recent.includes(l.id));
    const lastId = S.recent[S.recent.length - 1];
    const list = fresh.length ? fresh : evs.includes('ambient') ? [] : mine.filter((l) => l.id !== lastId).sort((a, b) => S.recent.indexOf(a.id) - S.recent.indexOf(b.id)).slice(0, 1);
    if (!list.length) return null;
    const min = Math.min(...list.map((l) => S.used[l.id] || 0));
    const best = list.filter((l) => (S.used[l.id] || 0) === min);
    return best[Math.floor(r01() * best.length)];
  }

  // המעבר של מרדכי לפני שורת רדיו ("ועכשיו — אסתי מהשטח"): הפחות משומש, ולא זה של הפעם הקודמת
  let lastIntro = null;
  function intro() {
    const hs = handoff.length > 1 ? handoff.filter((h) => h.id !== lastIntro) : handoff;
    if (!hs.length) return null;
    const min = Math.min(...hs.map((h) => S.used[h.id] || 0));
    const best = hs.filter((h) => (S.used[h.id] || 0) === min);
    const h = best[Math.floor(r01() * best.length)];
    lastIntro = h.id;
    return h;
  }

  function fire(l, ev, p) {
    const rec = E.recorded(l.id);
    const radio = via(l) === 'radio';
    const kind = radio ? (rec ? 'radio' : 'ticker') : !rec ? 'msg' : p.vid && Math.abs(p.kmh || 0) > 8 ? 'call' : 'scene';
    const group = [{ id: l.id, char: l.char, text: l.text }];
    const h = radio ? intro() : null;
    if (h && (kind === 'ticker' || E.recorded(h.id))) { group.unshift({ id: h.id, char: h.char, text: h.text }); S.used[h.id] = (S.used[h.id] || 0) + 1; }
    E.play({ kind, lines: group });
    const ri = S.recent.indexOf(l.id);
    if (ri >= 0) S.recent.splice(ri, 1);
    S.recent.push(l.id);
    if (S.recent.length > RECENT) S.recent.shift();
    S.used[l.id] = (S.used[l.id] || 0) + 1;
    S.last = l.char;
    lastBy[l.char] = t;
    S.n++;
    lastAt = t;
    nextAt = t + R.gapMin + r01() * (R.gapMax - R.gapMin);
    pending.clear();
    fired = { id: l.id, char: l.char, event: ev, kind, t: Math.round(t) };
    E.emit('crew:line', fired);
  }

  // ---------- אירועי המשחק ----------
  function event(type, e) {
    // שורת צוות שנאמרה מתוך משימה (sayAt / say) — נשמעה כבר, ולא תחזור סתם כך
    if (type === 'audio:voice-start') { const id = e && e.lineId; if (id && /^crew\./.test(id) && (!fired || fired.id !== id) && !S.recent.includes(id)) { S.recent.push(id); if (S.recent.length > RECENT) S.recent.shift(); S.used[id] = (S.used[id] || 0) + 1; } return; }
    if (type === 'settings:changed') { if (e.key === 'crewChatter' && e.value === false) { pending.clear(); E.cancel(); } return; }
    if (type === 'weather:changed') {
      const w = WET.has(e.kind);
      if (w && !wet) push('rain');
      else if (!w && wet && e.kind === 'clear') push('dry'); // הגשם נעצר
      if (e.kind === 'fog' && e.prev !== 'fog') push('fog');
      wet = w;
      return;
    }
    // בוקר — כשהיום מתחיל (גם אחרי מנוחה), לא כשמשימה מקדמת את השעון לצהריים
    if (type === 'clock:phase') { phase = e.phase; const ev = e.phase === 'day' ? (E.tod() < 11 ? 'morning' : null) : e.phase === 'dusk' ? 'evening' : e.phase === 'night' ? 'night' : null; if (ev) push(ev); return; }
    if (type === 'money:changed') { money(e); return; }
    if (!on()) return;
    const p = E.pos();
    const mine = (vid) => vid != null && vid === p.vid;
    switch (type) {
      case 'job:completed':
        if (JOBS.has(e.job)) push('job_done', { job: e.job });
        else if (e.job === 'races') push('race_done', { win: true });
        break;
      case 'mission:completed':
        if (/^m\d\d$/.test(e.id || '')) push('story_done', { mission: e.id });
        break;
      case 'mission:failed': {
        const id = e.id || '';
        if (e.code === 'abort') break;
        if (id.startsWith('race:')) push('race_done', { win: false });
        else if (id.startsWith('job:') || /^m\d\d$/.test(id)) push('failed', { late: e.code === 'time', job: id.startsWith('job:') ? id.slice(4) : 'story' });
        break;
      }
      case 'activity:stunt': push('stunt'); break;
      case 'vehicle:landed': if (mine(e.vid) && (e.airtime || 0) >= R.jumpAir) push('jump'); break;
      case 'vehicle:collision':
        if (!mine(e.vid) || (e.impulse || 0) < R.crashImpulse) break;
        lastHitT = t;
        push('crash', { big: (e.impulse || 0) >= R.bigImpulse });
        break;
      case 'vehicle:destroyed': if (mine(e.vid)) { lastHitT = t; push('crash', { big: true }); } break;
      case 'garage:upgraded': if (!e.gift) push('upgrade'); break;
      case 'garage:vehicle': push('new_car'); break;
      case 'police:escaped': push('escaped'); break; // מרדף משטרה נגמר (בזמן מרדף עצמו — שקט)
      default: break;
    }
  }
  // הכסף עבר סף (rules.money) — פעם אחת לכל סף; בטעינה/בהתחלה רק מתעדכנים (בלי שורה)
  function money(e) {
    const m = Number(e.money) || 0;
    let k = 0;
    while (k < R.money.length && m >= R.money[k]) k++;
    if (S.moneyStep == null || !(e.delta > 0)) { S.moneyStep = Math.max(S.moneyStep ?? 0, k); return; }
    if (k > S.moneyStep) { S.moneyStep = k; push('money'); }
  }

  // ---------- מצב (כל רבע שנייה): מהירות, דריפט, עמידה, מקומות ----------
  // mute — בזמן שקט (משימה, שיחה…): רק מתעדכנים, בלי מועמדים
  function watch(dt, p, mute) {
    const drive = !!p.vid;
    const push2 = mute ? () => {} : push;
    const kmh = Math.abs(p.kmh || 0);
    if (drive && kmh >= R.fastKmh) { fastT += dt; if (fastT >= R.fastFor && !fastDone) { fastDone = true; push2('fast', { clean: t - lastHitT > 40 }); } }
    else if (kmh < R.fastKmh * 0.65) { fastT = 0; fastDone = false; }
    if (drive && kmh > 30) {
      const tm = E.api('vehicles').telemetry(p.vid);
      const d = tm && !tm.airborne && tm.kind !== 'boat' ? Math.abs(tm.drift || 0) : 0;
      if (d >= R.driftDeg) { driftT += dt; if (driftT >= R.driftFor && !driftDone) { driftDone = true; push2('drift'); } }
      else driftT = Math.max(0, driftT - dt * 2);
    } else driftT = 0;
    if (driftT === 0) driftDone = false;
    if (!anchor || Math.hypot(p.x - anchor.x, p.z - anchor.z) > 4) { anchor = { x: p.x, z: p.z }; still = 0; idleDone = false; }
    else { still += dt; if (still >= R.idleAfter && !idleDone) { idleDone = true; push2('idle'); } }
    if ((slow += dt) >= 1) {
      slow = 0;
      for (const [id, r] of Object.entries(R.places)) {
        const q = E.api('world').poi(id);
        if (!q) continue;
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < r && !near[id]) { near[id] = true; if (drive) push2('place', { near: id }); }
        else if (d > r * 2) near[id] = false;
      }
    }
  }

  // ---------- צעד ----------
  function tick(dt, p) {
    t += dt;
    if (E.commsBusy()) idleSince = t;
    if ((acc += dt) < 0.25) return;
    const step = acc;
    acc = 0;
    if (!on()) { pending.clear(); block = 'off'; return; }
    for (const [ev, x] of pending) if (t > x.until) pending.delete(ev);
    const q = E.quiet();
    watch(step, p, !!q);
    if (q) { block = q; return; }
    block = '';
    if (t < hushUntil) { block = 'hush'; return; }
    if (t - idleSince < R.afterTalk) { block = 'talk'; return; }
    if (phase == null) phase = E.phase();
    // שקט ארוך — שורה "סתם" (ובלילה/בגשם — גם שורות הלילה/הגשם). לא כשעומדים הרבה זמן (השחקן לא ליד המחשב)
    if (!pending.size && t >= nextAt + R.ambientExtra && still < 120) push('ambient');
    if (!pending.size) return;
    const ready = t >= nextAt;
    let best = null;
    for (const [ev, x] of pending) {
      if (!ready && !(ev === 'story_done' && t - lastAt >= R.storyGap)) continue;
      if (!best || x.prio > best[1].prio) best = [ev, x];
    }
    if (!best) { block = 'gap'; return; }
    const [ev, x] = best;
    const evs = ev === 'ambient' ? ['ambient'].concat(phase === 'night' ? ['night'] : [], wet ? ['rain'] : []) : [ev];
    const l = pick(evs, x.c, p);
    pending.delete(ev);
    if (l) fire(l, ev, p);
  }

  return {
    event, tick,
    // שקט לכמה שניות (המנוע שולח הודעה על משימה חדשה)
    hush(sec) { hushUntil = Math.max(hushUntil, t + sec); },
    lines,
    save: () => ({ recent: S.recent.slice(), used: { ...S.used }, moneyStep: S.moneyStep, last: S.last, n: S.n }),
    load(s) {
      pending.clear();
      nextAt = t + R.firstDelay;
      if (!s) return;
      S.recent = Array.isArray(s.recent) ? s.recent.slice(-RECENT) : [];
      S.used = s.used && typeof s.used === 'object' ? { ...s.used } : {};
      S.moneyStep = Number.isFinite(s.moneyStep) ? s.moneyStep : null;
      S.last = s.last || null;
      S.n = s.n || 0;
      for (const k of Object.keys(lastBy)) delete lastBy[k];
    },
    snapshot: () => ({ on: on(), lines: lines.length, n: S.n, last: fired, block, pending: [...pending.keys()], nextIn: Math.max(0, Math.round(nextAt - t)), still: Math.round(still) }),
  };
}

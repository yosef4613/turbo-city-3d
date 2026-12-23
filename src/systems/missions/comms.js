// הדיבור וההודעות של המשימות — תור אחד, בלי הצפה.
// שורות (call/scene/radio) → audio.say, שורה אחת בכל פעם: הבאה רק אחרי audio:voice-end (או אחרי זמן קריאה, אם הקול לא ענה).
// הודעות (msg) → ui.phoneMessage, בזמן קריאה. פס הרדיו (ticker) → audio.ticker, בזמן קריאה, בלי קול (שורת רדיו שלא הוקלטה). התראות קצרות (notify) → ui.toast, עם מרווח מינימלי, בלי כפילויות.
// שורות של נסיעה (playTravel) — מתפזרות לפי הזמן שנשאר עד ההגעה (travel.js), נקטעות בתאונה / יציאה מהרכב / משטרה וממשיכות כשנרגע.
// שורות אירוע (play עם urgent) — אחרי השורה הנוכחית ולפני שאר שורות הנסיעה, ופגות אחרי 8 שניות. arrive(owner) — הגיעו ליעד.
// כל קבוצה שייכת ל"בעלים" (מזהה משימה) — cancel(owner) מוחק את מה שעוד לא הושמע (למשל כשהמשימה נכשלה).
import { TRAVEL, createEta, isHardHit, lineSec, planTravel, readTime } from './travel.js';

const LINE_GAP = 0.35; // שניות בין שורות
const GROUP_GAP = 0.8; // בין קבוצות
const LINE_MAX = 20; // הקלטה ארוכה מזה היא תקלה בהקלטה (m26.17: 48 שנ' לשורה של 80 תווים) — רשת הביטחון לא מתארכת בשבילה
const TOAST_GAP = 1.8; // בין התראות
const TOAST_DEDUPE = 8; // אותה התראה לא חוזרת בתוך…
const TOAST_MAX = 3; // התראות שממתינות (הישנות נזרקות)

export { readTime };

export function createComms(env) {
  // env: { api(id), chars: Map, fast: bool, hold() → bool, dur(lineId) → שניות ההקלטה | undefined, vid() → הרכב של השחקן | null }
  const queue = []; // קבוצות לפי הסדר: {gid, owner, kind, rest: [שורות], onDone, started, urgent, until, travel, arrivedAt, prev, cut}
  let cur = null; // השורה שנשמעת: {g, line, voiceId, left, sec, startT, t0, resume}
  let gapLeft = 0;
  let silent = 0; // כמה זמן שקט מאז השורה האחרונה
  let calmUntil = 0, lastCut = -1e9, wasIn = false;
  let lastStart = null; // audio:voice-start האחרון (יכול להגיע עוד לפני ש-say חוזר)
  const toasts = [];
  let toastGap = 0;
  const recent = new Map(); // text → זמן
  let t = 0;
  let nextGroup = 1;

  const charName = (id) => {
    const c = env.chars.get(id);
    return c ? c.short || c.name || id : id || '';
  };

  const inCar = () => !!(env.vid && env.vid());
  // כמה זמן השורה תופסת (הודעה — זמן קריאה; קול — אורך ההקלטה)
  const lineTime = (line, kind) => (kind === 'msg' || kind === 'ticker' ? readTime(line.text) : lineSec(line, env.dur));

  function add(group, opts, extra) {
    if (!group || !group.lines || !group.lines.length) {
      if (opts.onDone) opts.onDone();
      return 0;
    }
    const g = { gid: nextGroup++, owner: opts.owner || '', kind: group.kind || 'scene', rest: group.lines.slice(), onDone: opts.onDone || null, started: false, urgent: false, until: Infinity, travel: null, arrivedAt: null, prev: null, cut: false, ...extra };
    queue.push(g);
    return g.gid;
  }
  // urgent — שורת אירוע (onMid, onDamage…); ttl — כמה שניות היא רלוונטית
  const play = (group, opts = {}) => add(group, opts, opts.urgent ? { urgent: true, until: t + (opts.ttl > 0 ? opts.ttl : TRAVEL.eventTtl) } : null);

  /** שורות של נסיעה. opts: {owner, remaining() → מטרים | null, speed() → מ"ש, cruise — מהירות משוערת, foot — הולכים ברגל, resume — שורות חיבור, onDone} */
  function playTravel(group, opts = {}) {
    if (env.fast) return play(group, opts);
    if (opts.owner) arrive(opts.owner); // קטע נסיעה חדש של אותה משימה — הקודם נגמר
    const resume = [].concat((group && group.resume) || opts.resume || []).filter((l) => l && l.id && l.text);
    return add(group, opts, { travel: { eta: createEta(opts), foot: !!opts.foot, needCar: false, resume, plan: null, planT: -1 } });
  }

  function finishGroup(g) {
    const i = queue.indexOf(g);
    if (i >= 0) queue.splice(i, 1);
    const fn = g.onDone;
    g.onDone = null;
    if (fn) fn();
  }

  /** הגיעו ליעד: השורה הנוכחית נגמרת, שורות keep ממשיכות, והיתר (וגם אירועים שלא הספיקו) נזרקות */
  function arrive(owner) {
    if (env.fast) return;
    for (const g of queue.slice()) if (g.owner === owner && (g.travel || g.urgent)) arriveGroup(g);
  }
  function arriveGroup(g) {
    if (g.arrivedAt != null) return;
    g.arrivedAt = t;
    g.until = Infinity;
    g.rest = g.rest.filter((l) => l.keep);
    if (!g.rest.length && !(cur && cur.g === g)) finishGroup(g);
  }

  function plan(g, prev, lines, etaLess) {
    const eta = g.travel.eta.eta();
    // קבוצה רגילה מחכה אחרי הנסיעה — לא מעכבים אותה בהפסקות ארוכות
    const rush = queue.some((q) => q !== g && !q.travel && !q.urgent);
    const p = planTravel({ lines: lines.map((line) => ({ line, sec: lineTime(line, g.kind) })), prev, kind: g.kind, eta: eta == null ? null : Math.max(0, eta - etaLess) });
    if (rush) p.gap = Math.min(p.gap, LINE_GAP);
    return p;
  }

  // כמה שניות אחרי סוף השורה צפויה השורה הבאה (0 — אין) — ל-audio, כדי שהרדיו לא יקפוץ חזרה באמצע שיחה
  function holdAfter(g, line, sec) {
    let h = 0;
    if (g.rest.length) h = g.travel && g.arrivedAt == null ? plan(g, line, g.rest, sec).gap : LINE_GAP;
    else if (queue.some((q) => q !== g)) h = GROUP_GAP;
    return Math.round(h * 100) / 100;
  }

  function begin(g, line, resume) {
    const kind = g.kind;
    const who = line.char || 'client';
    const name = charName(who);
    const sec = lineTime(line, kind);
    let voiceId = null;
    let left = readTime(line.text);
    g.started = true;
    if (kind === 'msg') {
      env.api('ui').phoneMessage(who, line.text, { app: 'messages', lineId: line.id, name });
    } else if (kind === 'ticker') {
      env.api('audio').ticker(name + ': ' + line.text);
    } else {
      voiceId = env.api('audio').say(who, line.text, { lineId: line.id, kind, note: line.note || null, hold: env.fast ? 0 : holdAfter(g, line, sec) }) || null;
      // שיחת טלפון: כרטיס שיחה נכנסת עם כתוביות בממשק (בנוסף לקול)
      // ms — עד שהשורה הבאה מגיעה (ההקלטה יכולה להיות ארוכה מזמן הקריאה); בלי זה כרטיס השיחה נסגר באמצע,
      // והשורה של יוסף פותחת שיחה חדשה עם "לקוח" (R5-12). ה-ui סוגר בעצמו ~1.6 שנ' אחרי סוף הקול
      const guard = Math.max(readTime(line.text) * 2 + 4, Math.min(sec, LINE_MAX) + 5);
      if (kind === 'call') env.api('ui').phoneMessage(who, line.text, { app: 'call', lineId: line.id, ms: Math.round(guard * 1000), name });
      if (kind === 'radio') env.api('audio').ticker(name + ': ' + line.text);
      // רשת ביטחון: אם הקול לא נגמר — ממשיכים אחרי זמן קריאה כפול (או אחרי אורך ההקלטה)
      left = voiceId ? guard : readTime(line.text);
    }
    if (env.fast) left = Math.min(left, voiceId ? 0.5 : 0.3);
    cur = { g, line, voiceId, left, sec, startT: null, t0: t, resume: !!resume };
    if (voiceId && lastStart && lastStart.id === voiceId) onVoiceStart(lastStart);
  }

  function end() {
    if (!cur) return;
    const { g, line, resume } = cur;
    cur = null;
    if (!resume) g.prev = line;
    silent = 0;
    const last = !g.rest.length;
    gapLeft = env.fast ? 0.05 : last ? GROUP_GAP : LINE_GAP;
    if (last) finishGroup(g);
  }

  function onVoiceStart(e) {
    lastStart = e;
    if (!cur || !cur.voiceId || cur.voiceId !== e.id) return;
    cur.startT = t;
    if (e.duration > 0) cur.sec = e.duration;
    if (!env.fast) cur.left = Math.max(cur.left, Math.min(cur.sec, LINE_MAX) + 1.5); // הקול התחיל באיחור (טעינה, צלצול) — לא קוטעים אותו בסוף
  }

  function onVoiceEnd(id) { if (cur && cur.voiceId && cur.voiceId === id) end(); }

  /** עוצרים את הדיבור של הנסיעה (reason: 'crash' | 'exit' | 'police') וממשיכים כשנרגע. true — אם באמת נקטעה שורה */
  function interrupt(reason) {
    if (env.fast) return false;
    if (reason === 'crash') calmUntil = t + TRAVEL.calm;
    if (!cur || !cur.g.travel || cur.g.arrivedAt != null || cur.g.kind === 'msg' || cur.g.kind === 'ticker') return false;
    if (t - lastCut < TRAVEL.cutEvery) return false;
    calmUntil = t + TRAVEL.calm;
    lastCut = t;
    const c = cur, g = c.g;
    // audio:voice-start לא מחובר — לפי הרגע שביקשנו את השורה
    const from = c.startT != null ? c.startT : lastStart || !c.voiceId ? null : c.t0;
    const heard = from == null ? (c.voiceId ? 0 : (t - c.t0) / c.sec) : (t - from) / c.sec;
    cur = null;
    silent = 0;
    gapLeft = LINE_GAP;
    if (!c.resume) { if (heard < TRAVEL.heard) g.rest.unshift(c.line); else g.prev = c.line; }
    g.cut = true;
    g.travel.plan = null;
    if (c.voiceId) env.api('audio').stopVoice(c.voiceId);
    if (!g.rest.length) finishGroup(g);
    return true;
  }

  // הקבוצה שתורה: הראשונה בתור; אם היא של נסיעה — שורת אירוע נכנסת לפניה
  function nextGroupUp() {
    for (const g of queue.slice()) if (g.urgent && !g.started && t > g.until) { g.rest = g.rest.filter((l) => l.keep); if (!g.rest.length) finishGroup(g); else g.until = Infinity; }
    const head = queue[0];
    return (head && head.travel && queue.find((g) => g.urgent)) || head || null;
  }

  function advance() {
    const g = nextGroupUp();
    if (!g) return;
    if (!g.travel || g.arrivedAt != null) { begin(g, g.rest.shift()); return; }
    const tr = g.travel;
    if (!tr.foot && inCar()) tr.needCar = true;
    if (tr.needCar && !inCar()) { calmUntil = Math.max(calmUntil, t + TRAVEL.settle); return; }
    if (t < calmUntil) return;
    if (g.started && tr.eta.remaining() === 0) { arriveGroup(g); return; }
    if (!tr.plan || t - tr.planT > 0.2) {
      tr.planT = t;
      tr.plan = plan(g, g.prev, g.rest, 0);
      let k = 0;
      while (tr.plan.skip.includes(k)) { g.rest.shift(); k++; } // רק מה שבראש התור; ויתור מאוחר יותר — יחושב שוב
      if (k) tr.plan = null;
      if (!g.rest.length) { finishGroup(g); return; }
      if (k) return;
    }
    if (!g.cut && silent < tr.plan.gap) return;
    tr.plan = null;
    const link = g.cut && tr.resume.length ? tr.resume.shift() : null;
    g.cut = false;
    if (link) begin(g, link, true);
    else begin(g, g.rest.shift());
  }

  function stopCur(gap) {
    const vid = cur.voiceId;
    cur = null;
    silent = 0;
    gapLeft = gap;
    if (vid) env.api('audio').stopVoice(vid);
  }

  function notify(text, opts = {}) {
    if (!text) return;
    const last = recent.get(text);
    if (last != null && t - last < TOAST_DEDUPE && !opts.force) return;
    recent.set(text, t);
    if (opts.now && toastGap <= 0) {
      env.api('ui').toast(text, { ms: opts.ms || 3000, kind: opts.kind || 'info' });
      toastGap = TOAST_GAP;
      return;
    }
    toasts.push({ text, ms: opts.ms || 3000, kind: opts.kind || 'info', urgent: !!opts.urgent });
    while (toasts.length > TOAST_MAX) {
      const i = toasts.findIndex((x) => !x.urgent);
      toasts.splice(i >= 0 ? i : 0, 1);
    }
  }

  return {
    play,
    notify,
    // מיידי — לספירה לאחור של מירוץ וכדומה (לא נכנס לתור)
    flash(text, ms = 900, kind = 'info') { env.api('ui').toast(text, { ms, kind }); },
    playTravel,
    arrive,
    interrupt,
    cancel(owner) {
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].owner === owner) queue.splice(i, 1);
      if (cur && cur.g.owner === owner) stopCur(LINE_GAP);
    },
    // לדלג על השורה הנוכחית (E בזמן שיחה)
    skip() {
      if (!cur) return false;
      const vid = cur.voiceId;
      end();
      if (vid) env.api('audio').stopVoice(vid);
      return true;
    },
    onVoiceStart,
    onVoiceEnd,
    /** אירועי המשחק שנוגעים לדיבור (המנוע מעביר הכול): הקול, מכה ברכב של השחקן, משטרה */
    event(type, e) {
      if (type === 'audio:voice-start') onVoiceStart(e);
      else if (type === 'audio:voice-end') onVoiceEnd(e.id);
      else if (type === 'police:wanted') { if (e.level > 0 && !(e.prev > 0)) interrupt('police'); }
      else if (type === 'vehicle:collision' && env.vid && e.vid && e.vid === env.vid()) {
        if (isHardHit(e)) interrupt('crash');
        else if (t < calmUntil && e.other !== 'terrain') calmUntil = t + TRAVEL.calm; // עוד לא נרגע
      }
    },
    // אחרי ההגעה לא מחכים לשורות הנסיעה יותר מ-6 שניות (מה שעוד נשמע — נגמר; הקולות עצמם בתור אחד ב-audio)
    busy: (owner) => (owner == null ? queue.length > 0 : queue.some((g) => g.owner === owner && !(g.arrivedAt != null && t - g.arrivedAt > TRAVEL.arriveMax))),
    pending: () => queue.reduce((n, g) => n + g.rest.length, 0) + (cur ? 1 : 0),
    current: () => (cur ? { id: cur.line.id, char: cur.line.char, kind: cur.g.kind } : null),
    tick(dt) {
      t += dt;
      const now = inCar();
      if (wasIn && !now && cur && cur.g.travel && cur.g.travel.needCar) interrupt('exit');
      wasIn = now;
      for (const g of queue) if (g.travel && g.arrivedAt == null) g.travel.eta.update(dt);
      if (cur) {
        cur.left -= dt;
        if (cur.left <= 0) {
          const vid = cur.voiceId;
          end();
          if (vid) env.api('audio').stopVoice(vid);
        }
      } else {
        silent += dt;
        if (gapLeft > 0) gapLeft -= dt;
        else if (queue.length && !(env.hold && env.hold())) advance();
      }
      if (toastGap > 0) toastGap -= dt;
      else if (toasts.length) {
        const x = toasts.shift();
        env.api('ui').toast(x.text, { ms: x.ms, kind: x.kind });
        toastGap = TOAST_GAP;
      }
      if (recent.size > 40) for (const [k, v] of recent) if (t - v > TOAST_DEDUPE * 2) recent.delete(k);
    },
    reset() { queue.length = 0; cur = null; toasts.length = 0; gapLeft = 0; calmUntil = 0; lastCut = -1e9; },
    charName,
  };
}

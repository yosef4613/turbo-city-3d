// הדיבור וההודעות של המשימות — תור אחד, בלי הצפה.
// שורות (call/scene/radio) → audio.say, שורה אחת בכל פעם: הבאה רק אחרי audio:voice-end (או אחרי זמן קריאה, אם הקול לא ענה).
// הודעות (msg) → ui.phoneMessage, בזמן קריאה. פס הרדיו (ticker) → audio.ticker, בזמן קריאה, בלי קול (שורת רדיו שלא הוקלטה). התראות קצרות (notify) → ui.toast, עם מרווח מינימלי, בלי כפילויות.
// שורות של נסיעה (playTravel) — מתפזרות לפי הזמן שנשאר עד ההגעה (travel.js), נקטעות בתאונה / משטרה / יציאה מהרכב (לא שיחת טלפון) וממשיכות כשנרגע.
// שורות אירוע (play עם urgent) — אחרי השורה הנוכחית ולפני שאר שורות הנסיעה, ופגות אחרי 8 שניות. arrive(owner) — הגיעו ליעד.
// כל קבוצה שייכת ל"בעלים" (מזהה משימה) — cancel(owner) מוחק את מה שעוד לא הושמע (למשל כשהמשימה נכשלה).
import { TRAVEL, createEta, isHardHit, lineSec, planTravel, readTime } from './travel.js';

const LINE_GAP = 0.35; // שניות בין שורות
const GROUP_GAP = 0.8; // בין קבוצות
const CALL_GAP = 2.6; // בין שיחת טלפון לשיחה עם מישהו אחר: הכרטיס של הראשון נסגר ~1.6 שנ' אחרי הקול (ui/index.js), ורק אז השני על הקו
const WAIT_MAX = 30; // קול שנשלח ועוד לא התחיל (מחכה מאחורי דובר אחר, צלצול, טעינה) — כמה מחכים לו
const ALIVE_MAX = 30; // קול שלא נגמר בזמן אבל audio אומר שהוא חי — כמה מחכים לו עוד
const STORY_KEY = /^(?:[mgh]\d|ss_)/; // שורות של משימות הסיפור
const TOAST_GAP = 1.8; // בין התראות
const TOAST_DEDUPE = 8; // אותה התראה לא חוזרת בתוך…
const TOAST_MAX = 3; // התראות שממתינות (הישנות נזרקות)

export { readTime };

export function createComms(env) {
  // env: { api(id), chars: Map, fast: bool, hold() → bool, dur(lineId) → שניות ההקלטה | undefined, vid() → הרכב של השחקן | null,
  //        beside(char) → bool — הדמות נראית ליד השחקן עכשיו, mouth(char, on) — היא מדברת (הפה, המבט),
  //        recorded(lineId) → bool — יש הקלטה; שורת סיפור בלי הקלטה מוצגת ככתובית בלבד (בלי קול ממוחשב) }
  const queue = []; // קבוצות לפי הסדר: {gid, owner, kind, rest: [שורות], onDone, started, urgent, until, travel, arrivedAt, prev, cut}
  let cur = null; // השורה שנשמעת: {g, line, voiceId, left, sec, startT, t0, resume}
  let gapLeft = 0;
  let silent = 0; // כמה זמן שקט מאז השורה האחרונה
  let calmUntil = 0, lastCut = -1e9, wasIn = false;
  let stopped = null; // שורה שנקטעה ומחכים לשמוע מ-audio מאיפה להמשיך: {id, g, line}
  let lastReact = -1e9;
  let lastStart = null; // audio:voice-start האחרון (יכול להגיע עוד לפני ש-say חוזר)
  const toasts = [];
  let toastGap = 0;
  const recent = new Map(); // text → זמן
  let t = 0;
  let nextGroup = 1;

  const charName = (id) => {
    const c = env.chars.get(id) || env.chars.get(String(id || '').split('_')[0]); // alon_home — אלון בלי המדים
    return c ? c.short || c.name || id : /^[a-z][a-z0-9_.]*$/i.test(id || '') ? 'האיש' : id || ''; // דמות של במה בלי שם (m21_t1): לא מראים מזהה פנימי
  };

  // מי על הקו. קבוצת שורות חדשה, או מישהו אחר מהצוות (crew.*) באותה קבוצה, זו שיחה חדשה — לא בתוך הכרטיס של הקודם
  // (m09: ריבי דיברה על העבודות בתוך השיחה עם גדעון)
  let onLine = null; // {who, t — מתי נגמרה השורה האחרונה שלו}
  const other = (l) => l.char && l.char !== 'yosef';
  function newCall(g) {
    if (env.fast || !onLine || g.kind !== 'call' || !g.rest.length) return false;
    const l = g.started ? (/^crew\./.test(g.rest[0].id || '') ? g.rest[0] : null) : g.rest.find(other);
    return !!l && other(l) && l.char !== onLine.who;
  }

  const inCar = () => !!(env.vid && env.vid());
  // כמה זמן השורה תופסת (הודעה — זמן קריאה; קול — אורך ההקלטה)
  const mute = (line, g) => !!(env.recorded && line.id && (STORY_KEY.test(line.id) || (g && g.react)) && !env.recorded(line.id));
  const lineTime = (line, kind) => (kind === 'msg' || kind === 'ticker' || mute(line) ? readTime(line.text) : lineSec(line, env.dur));
  const stopVoice = (id, how, why) => env.api('audio').stopVoice(id, how, why); // how: 'word' (סוף מילה) | 'sentence' (סוף משפט)

  function add(group, opts, extra) {
    if (!group || !group.lines || !group.lines.length) {
      if (opts.onDone) opts.onDone();
      return 0;
    }
    const g = { gid: nextGroup++, owner: opts.owner || '', kind: group.kind || 'scene', rest: group.lines.slice(), onDone: opts.onDone || null, started: false, noRing: !!(group.noRing || opts.noRing || group.lines[0].noRing), react: false, urgent: false, until: Infinity, travel: null, arrivedAt: null, prev: null, cut: false, ...extra };
    queue.push(g);
    if (!env.fast && g.kind !== 'msg' && g.kind !== 'ticker') { // ההקלטות נטענות מראש, כדי שלא תהיה שתיקה באמצע השיחה
      const A = env.api('audio'), keys = g.rest.filter((l) => l.id && !mute(l, g)).map((l) => l.id);
      if (keys.length && A && typeof A.preload === 'function') A.preload(keys);
    }
    return g.gid;
  }
  // urgent — שורת אירוע (onMid, onDamage…); ttl — כמה שניות היא רלוונטית
  const play = (group, opts = {}) => add(group, opts, opts.urgent ? { urgent: true, until: t + (opts.ttl > 0 ? opts.ttl : TRAVEL.eventTtl) } : null);

  /** שורות של נסיעה. opts: {owner, remaining() → מטרים | null, speed() → מ"ש, cruise — מהירות משוערת, foot — הולכים ברגל,
   *  leg — מזהה קטע הדרך (קבוצות של אותו קטע ממשיכות זו אחרי זו; קטע חדש זורק את מה שנשאר מהקודם), resume — שורות חיבור, onDone} */
  function playTravel(group, opts = {}) {
    if (env.fast) return play(group, opts);
    const leg = opts.leg == null ? null : opts.leg;
    for (const g of queue.slice()) if (g.owner === (opts.owner || '') && ((g.travel && (leg == null || g.travel.leg !== leg)) || (g.urgent && !g.started))) arriveGroup(g);
    const resume = [].concat((group && group.resume) || opts.resume || []).filter((l) => l && l.id && l.text);
    return add(group, opts, { travel: { leg, eta: createEta(opts), foot: !!opts.foot, needCar: false, resume, plan: null, planT: -1 } });
  }

  /** תגובה קצרה למה שקורה (מכה, פנייה יפה, צופר) בין שורות הנסיעה. לא באמצע שיחה רגילה, לא יותר מאחת ב-gap שניות, ופגה אחרי ttl */
  function react(line, { gap = 10, ttl = 3, owner = '', kind = 'scene' } = {}) {
    if (!line || !line.text || t - lastReact < gap || queue.some((g) => g.react || (!g.travel && !g.urgent))) return false;
    add({ kind, lines: [line] }, { owner }, { urgent: true, react: true, until: t + ttl });
    return true;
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
    // r8: שיחת טלפון שכבר התחילה לא נחתכת כשמגיעים: היא "זנב" — ממשיכה עד הסוף, ולא מעכבת את השלב (busy). רק מי שצריך לדבר עכשיו
    // (שורה של השלב הבא, סצנה) קוטע אותה, ואחרי המשפט הנוכחי. שיחה אחרת: אם נשאלה שאלה, שומעים גם את התשובה
    const live = g.started || (cur && cur.g === g), ask = cur && cur.g === g ? cur.line : g.prev;
    if ((g.kind === 'call' || g.met) && live && !g.urgent) { g.rest = g.rest.filter((l) => l.keep || !l.optional); g.tail = g.rest.length > 0; }
    else if (live && !g.urgent && g.rest.length && ask && /\?["”]?\s*$/.test(ask.text || '')) g.rest = g.rest.filter((l, i) => !i || l.keep);
    else g.rest = g.rest.filter((l) => l.keep);
    if (!g.rest.length && !(cur && cur.g === g)) finishGroup(g);
  }

  function plan(g, prev, lines, etaLess) {
    const eta = g.travel.eta.eta();
    // הפתיח ושורות השלב הראשון נאמרים באותה דרך: משאירים מקום גם לקבוצה הבאה
    for (const q of queue) if (q !== g && q.travel && q.owner === g.owner && q.arrivedAt == null) for (const l of q.rest) etaLess += lineTime(l, q.kind) + LINE_GAP;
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
    if (g.rest.length && newCall(g)) h = Math.max(h, CALL_GAP);
    return Math.min(8, Math.round(h * 100) / 100);
  }

  // r8: הדובר עומד כאן, ליד השחקן (או יושב איתו ברכב) — לא מתקשרים אליו: מדברים. קודם שמואל התקשר מהפתח של המיון, שלושה מטרים מיוסף (m22)
  function faceToFace(g, line) {
    if (g.kind !== 'call' || env.fast || !env.beside) return;
    // הגיעו אליו באמצע השיחה (m39, m40): סוגרים את הטלפון, והמשפט הבא נאמר פנים אל פנים
    if (g.started) {
      const id = other(line) ? line.char : onLine && onLine.who;
      if (!id || /בקשר|בטלפון|בשידור|ברדיו/.test(line.note || '') || !env.beside(id, 12)) return;
      g.kind = 'scene'; g.here = id; g.met = true;
      const U = env.api('ui'), P = env.api('player'); if (U && U.callOver) U.callOver(); if (P && P.phoneCall) P.phoneCall(0);
      return;
    }
    const l = other(line) ? line : g.rest.find(other);
    if (l && env.beside(l.char)) { g.kind = 'scene'; g.here = l.char; }
  }
  const mouth = (g, line, on) => { if (g.here && line.char === g.here && env.mouth) env.mouth(g.here, on); };
  function begin(g, line, resume) {
    faceToFace(g, line);
    const kind = g.kind;
    mouth(g, line, true);
    const who = line.char || 'client';
    // name על השורה ("הרופא", "הדייג"): השם שמוצג במקום "לקוח". הקול — לפי char
    const name = line.name || charName(who), shown = line.name || who;
    if (line.name && line.id) { const U = env.api('ui'); if (U && typeof U.lineName === 'function') U.lineName(line.id, line.name); }
    const from = (g.travel && g.travel.from && g.travel.from.line === line && g.travel.from.at) || 0; // המשך של שורה שנקטעה
    // שיחה שיוסף פותח: כרטיס השיחה מראה עם מי הוא מדבר, ולא "לקוח"
    if (kind === 'call' && !g.started) { const o = who !== 'yosef' ? line : g.rest.find((l) => l.char && l.char !== 'yosef'), U = env.api('ui'); if (o && U && typeof U.callWith === 'function') U.callWith(o.char, o.name || charName(o.char), who === 'yosef'); }
    if (kind === 'call') { const U = env.api('ui'); if (U && typeof U.callSource === 'function') U.callSource(/בקשר/.test(line.note || '') ? 'בקשר' : ''); }
    const silentLine = mute(line, g);
    const sec = Math.max(0.3, lineTime(line, kind) - from);
    const cont = g.started; // לא השורה הראשונה של הקבוצה
    let voiceId = null;
    let left = readTime(line.text);
    g.started = true;
    if (g.tail && !line.keep) g.free = true; // מכאן השיחה כבר לא מחזיקה את השלב
    if (kind === 'call') onLine = { who: other(line) ? who : onLine && onLine.who, t };
    if (g.react) lastReact = t;
    if (kind === 'msg') {
      env.api('ui').phoneMessage(shown, line.text, { app: 'messages', lineId: line.id, name });
    } else if (kind === 'ticker') {
      env.api('audio').ticker(name + ': ' + line.text);
    } else if (silentLine) {
      // שורת סיפור שעוד לא הוקלטה: כתובית לזמן קריאה. בשיחת טלפון — גם כרטיס השיחה
      const ms = Math.round(left * 1000);
      env.api('ui').subtitle(shown, line.text, ms, (/בטלפון|בקשר|בשידור|ברדיו|ברמקול/.exec(line.note || '') || [])[0]);
      if (kind === 'call') env.api('ui').phoneMessage(shown, line.text, { app: 'call', lineId: line.id, ms, name, ring: false });
      if (kind === 'radio') env.api('audio').ticker(name + ': ' + line.text);
    } else {
      const opts = { lineId: line.id, kind, note: line.note || null, hold: env.fast ? 0 : holdAfter(g, line, sec) };
      // audio מצלצל לפי kind 'call' אחרי 8 שנ' בלי שיחה — לא באמצע שיחה (שורה ארוכה, הפסקה) ולא כשכבר צלצלו לפניה (noRing)
      if (kind === 'call' && (cont || g.noRing)) { opts.kind = 'scene'; opts.noRing = true; }
      if (from) opts.offset = from;
      voiceId = env.api('audio').say(who, line.text, opts) || null;
      // שיחת טלפון: כרטיס שיחה נכנסת עם כתוביות בממשק (בנוסף לקול)
      // ms — עד שהשורה הבאה מגיעה (ההקלטה יכולה להיות ארוכה מזמן הקריאה); בלי זה כרטיס השיחה נסגר באמצע,
      // והשורה של יוסף פותחת שיחה חדשה עם "לקוח" (R5-12). ה-ui סוגר בעצמו ~1.6 שנ' אחרי סוף הקול
      const guard = Math.max(readTime(line.text) * 2 + 4, sec + 5);
      if (kind === 'call') env.api('ui').phoneMessage(shown, line.text, { app: 'call', lineId: line.id, ms: Math.round(guard * 1000), name });
      // יוסף ברגל — הטלפון ליד האוזן כל עוד השיחה נמשכת (תנוחה בלבד, player/index.js)
      if (kind === 'call') { const P = env.api('player'); if (P && P.phoneCall) P.phoneCall(guard + 2); }
      if (kind === 'radio') env.api('audio').ticker(name + ': ' + line.text);
      // רשת ביטחון, עד שהקול מתחיל. מרגע שהתחיל — לפי האורך שלו (onVoiceStart)
      left = voiceId ? guard : readTime(line.text);
    }
    if (env.fast) left = Math.min(left, voiceId ? 0.5 : 0.3);
    if (from) g.travel.from = null;
    cur = { g, line, voiceId, left, sec, from, startT: null, t0: t, extra: 0, resume: !!resume };
    if (voiceId && lastStart && lastStart.id === voiceId) onVoiceStart(lastStart);
  }

  function end() {
    if (!cur) return;
    const { g, line, resume } = cur;
    cur = null;
    mouth(g, line, false);
    if (!resume) g.prev = line;
    if (onLine && g.kind === 'call') onLine.t = t;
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
    if (cur.line.clip > 0) cur.sec = Math.min(cur.sec, Math.max(0.3, cur.line.clip - cur.from));
    if (!env.fast) cur.left = cur.sec + 2; // נמדד מתחילת הקול ולפי אורכו, לא מרגע השליחה ולא לפי הטקסט
  }

  // הטיימר של השורה הנוכחית
  function tickCur(dt) {
    const c = cur, A = env.api('audio');
    if (!env.fast && c.voiceId) {
      if (c.startT == null && (lastStart || typeof A.voiceAlive === 'function')) { // עוד לא התחיל: מחכה מאחורי דובר אחר, מצלצל או נטען
        if (t - c.t0 < WAIT_MAX) return;
        c.left = 0; c.extra = ALIVE_MAX;
      } else if (c.startT != null && c.line.clip > 0 && t - c.startT >= c.sec) { end(); stopVoice(c.voiceId, 'word', 'mission'); return; }
    }
    c.left -= dt;
    if (c.left > 0) return;
    if (!env.fast && c.voiceId && c.extra < ALIVE_MAX && typeof A.voiceAlive === 'function' && A.voiceAlive(c.voiceId) === true) { c.extra += dt; return; }
    end();
    if (c.voiceId) stopVoice(c.voiceId, 'word', 'mission');
  }

  function onVoiceEnd(id, e) {
    if (cur && cur.voiceId && cur.voiceId === id) { end(); return; }
    if (!stopped || stopped.id !== id) return;
    // הקול שנקטע סיים לדעוך: at — מאיפה להמשיך (תחילת המשפט); left 0 — ההקלטה בעצם נגמרה
    const { g, line } = stopped;
    stopped = null;
    if (!e || !(e.at > 0) || g.rest[0] !== line || g.arrivedAt != null) return;
    if (e.left === 0) { g.rest.shift(); g.prev = line; if (!g.rest.length) finishGroup(g); } else g.travel.from = { line, at: e.at };
  }

  /** עוצרים את הדיבור של הנסיעה (reason: 'crash' | 'exit' | 'police') וממשיכים כשנרגע. true — אם באמת נקטעה שורה */
  function interrupt(reason) {
    if (env.fast) return false;
    if (reason === 'crash') calmUntil = t + TRAVEL.calm;
    if (!cur || !cur.g.travel || cur.g.arrivedAt != null || cur.g.kind === 'msg' || cur.g.kind === 'ticker') return false;
    if (reason === 'police' && cur.g.kind === 'call') return false; // ניידת שהופיעה לא מנתקת טלפון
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
    if (c.voiceId) {
      stopped = g.rest[0] === c.line ? { id: c.voiceId, g, line: c.line } : null;
      stopVoice(c.voiceId, 'word', 'crash');
    }
    if (!g.rest.length) finishGroup(g);
    return true;
  }

  // הקבוצה שתורה: הראשונה בתור; אם היא של נסיעה — שורת אירוע נכנסת לפניה
  function nextGroupUp() {
    for (const g of queue.slice()) if (g.urgent && !g.started && t > g.until) { g.rest = g.rest.filter((l) => l.keep); if (!g.rest.length) finishGroup(g); else g.until = Infinity; }
    const head = queue[0];
    return (head && head.travel && queue.find((g) => g.urgent)) || head || null;
  }

  // מישהו צריך לדבר עכשיו: השיחה שנגררה מהנסיעה מפנה את התור (חוץ משורות keep)
  function dropTails() {
    for (const g of queue.slice()) if (g.tail && !(cur && cur.g === g)) { g.tail = false; g.rest = g.rest.filter((l) => l.keep); if (!g.rest.length) finishGroup(g); }
  }
  let hushTo = 0, hushId = ''; // אחרי סוף פרק: שיחות והודעות חדשות מחכות (hush), חוץ ממה ששייך למשימה שנגמרה
  const othersTalk = () => { const A = env.api('audio'); return !!(A && typeof A.speaking === 'function' && A.speaking()); };
  function advance() {
    if (queue.length > 1 && queue[0].tail && queue.some((q) => !q.travel && !q.urgent && q.kind !== 'ticker')) dropTails();
    const g = nextGroupUp();
    if (!g) return;
    if (t < hushTo && !g.started && (g.kind === 'call' || g.kind === 'msg') && g.owner !== hushId) return;
    if (newCall(g) && t - onLine.t < CALL_GAP) return; // השיחה הקודמת עוד על המסך
    if (!g.travel || g.arrivedAt != null) { begin(g, g.rest.shift()); return; }
    const tr = g.travel;
    if (!tr.foot && g.kind !== 'call' && inCar()) tr.needCar = true; // שיחת טלפון לא תלויה ברכב: יוצאים, והיא ממשיכה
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

  function stopCur(gap, how) {
    const vid = cur.voiceId;
    cur = null;
    silent = 0;
    gapLeft = gap;
    if (vid) stopVoice(vid, how, 'mission');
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
    hushed: () => t < hushTo,
    hush(sec, id) { hushTo = sec > 0 ? t + sec : 0; hushId = id || ''; },
    // מיידי — לספירה לאחור של מירוץ וכדומה (לא נכנס לתור)
    flash(text, ms = 900, kind = 'info') { env.api('ui').toast(text, { ms, kind }); },
    playTravel,
    react,
    arrive,
    interrupt,
    // soft (השחקן עבר לפעילות אחרת): מי שבטלפון מסיים את המשפט, ולא נקטע באמצע מילה
    cancel(owner, soft) {
      const g = soft && !env.fast && cur && cur.g.owner === owner && cur.g.kind === 'call' ? cur.g : null;
      if (g) { g.rest = []; g.onDone = null; g.owner = ''; g.tail = false; if (g.arrivedAt == null) g.arrivedAt = t; }
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].owner === owner) queue.splice(i, 1);
      if (cur && cur.g.owner === owner) stopCur(LINE_GAP, owner === 'crew' ? 'sentence' : 'word'); // הצוות מסיים את המשפט
    },
    // לדלג על השורה הנוכחית (E בזמן שיחה)
    skip() {
      if (!cur) return false;
      const vid = cur.voiceId;
      end();
      if (vid) stopVoice(vid, 'word', 'skip');
      return true;
    },
    onVoiceStart: (e, dur) => onVoiceStart(e && typeof e === 'object' ? e : { id: e, duration: dur }),
    onVoiceEnd,
    /** אירועי המשחק שנוגעים לדיבור (המנוע מעביר הכול): הקול, מכה ברכב של השחקן, משטרה */
    event(type, e) {
      if (type === 'audio:voice-start') onVoiceStart(e);
      else if (type === 'audio:voice-end') onVoiceEnd(e.id, e);
      else if (type === 'police:wanted') { if (e.level > 0 && !(e.prev > 0)) interrupt('police'); }
      else if (type === 'vehicle:collision' && env.vid && e.vid && e.vid === env.vid()) {
        if (isHardHit(e)) interrupt('crash');
        else if (t < calmUntil && e.other !== 'terrain') calmUntil = t + TRAVEL.calm; // עוד לא נרגע
      }
    },
    // אחרי ההגעה לא מחכים לשורות הנסיעה יותר מ-6 שניות (מה שעוד נשמע — נגמר; הקולות עצמם בתור אחד ב-audio)
    busy: (owner) => (owner == null ? queue.length > 0 : queue.some((g) => g.owner === owner && !g.free && !(g.arrivedAt != null && t - g.arrivedAt > TRAVEL.arriveMax))),
    pending: () => queue.reduce((n, g) => n + g.rest.length, 0) + (cur ? 1 : 0),
    current: () => (cur ? { id: cur.line.id, char: cur.line.char, kind: cur.g.kind } : null),
    tick(dt) {
      t += dt;
      const now = inCar();
      // מי שיושב ברכב מחכה עד שחוזרים; שיחת טלפון ממשיכה גם ברגל (הבעלים, 30.12)
      if (wasIn && !now && cur && cur.g.travel && cur.g.travel.needCar) interrupt('exit');
      wasIn = now;
      for (const g of queue) if (g.travel && g.arrivedAt == null) g.travel.eta.update(dt);
      if (cur) {
        tickCur(dt);
      } else {
        silent += dt;
        if (gapLeft > 0) gapLeft -= dt;
        else if (queue.length && !(env.hold && env.hold())) advance();
        else if (queue.length && queue[0].tail && othersTalk()) dropTails(); // בסצנה כבר מדברים: השיחה הישנה לא חוזרת אחריה
      }
      if (toastGap > 0) toastGap -= dt;
      else if (toasts.length) {
        const x = toasts.shift();
        env.api('ui').toast(x.text, { ms: x.ms, kind: x.kind });
        toastGap = TOAST_GAP;
      }
      if (recent.size > 40) for (const [k, v] of recent) if (t - v > TOAST_DEDUPE * 2) recent.delete(k);
    },
    // טעינת שמירה: שום שורה, שיחה או הודעה מהמשחק הקודם לא ממשיכה
    reset() {
      const vid = cur && cur.voiceId;
      queue.length = 0; cur = null; lastStart = null; onLine = null; toasts.length = 0; gapLeft = 0; calmUntil = 0; lastCut = -1e9; lastReact = -1e9; stopped = null;
      if (vid) stopVoice(vid, 'word', 'load');
    },
    clear() { this.reset(); },
    charName,
  };
}

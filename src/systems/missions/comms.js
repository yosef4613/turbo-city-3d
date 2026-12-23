// הדיבור וההודעות של המשימות — תור אחד, בלי הצפה.
// שורות (call/scene/radio) → audio.say, שורה אחת בכל פעם: הבאה רק אחרי audio:voice-end (או אחרי זמן קריאה, אם הקול לא ענה).
// הודעות (msg) → ui.phoneMessage, בזמן קריאה. פס הרדיו (ticker) → audio.ticker, בזמן קריאה, בלי קול (שורת רדיו שלא הוקלטה). התראות קצרות (notify) → ui.toast, עם מרווח מינימלי, בלי כפילויות.
// כל קבוצה שייכת ל"בעלים" (מזהה משימה) — cancel(owner) מוחק את מה שעוד לא הושמע (למשל כשהמשימה נכשלה).
const LINE_GAP = 0.35; // שניות בין שורות
const GROUP_GAP = 0.8; // בין קבוצות
const VOICE_WAIT = 30; // שניות שקול יכול לחכות בתור הקולות לפני שמדלגים על השורה (כמו converse.js)
const TOAST_GAP = 1.8; // בין התראות
const TOAST_DEDUPE = 8; // אותה התראה לא חוזרת בתוך…
const TOAST_MAX = 3; // התראות שממתינות (הישנות נזרקות)

export const readTime = (text) => Math.max(2.2, 0.8 + String(text || '').length * 0.055);

export function createComms(env) {
  // env: { api(id), chars: Map, fast: bool }
  const queue = []; // {owner, kind, line, first, last, group}
  let cur = null; // {item, voiceId, left, started, wait}
  const starts = new Map(); // voiceId → האורך בפועל (audio:voice-start יכול להגיע בתוך say, לפני שיש לנו מזהה)
  let gapLeft = 0;
  const toasts = [];
  let toastGap = 0;
  const recent = new Map(); // text → זמן
  let t = 0;
  let nextGroup = 1;
  const groupsDone = new Map(); // groupId → callback

  const charName = (id) => {
    const c = env.chars.get(id);
    return c ? c.short || c.name || id : id || '';
  };

  function play(group, opts = {}) {
    if (!group || !group.lines || !group.lines.length) {
      if (opts.onDone) opts.onDone();
      return 0;
    }
    const gid = nextGroup++;
    const kind = group.kind || 'scene';
    group.lines.forEach((line, i) => queue.push({ owner: opts.owner || '', kind, line, first: i === 0, last: i === group.lines.length - 1, gid }));
    if (opts.onDone) groupsDone.set(gid, opts.onDone);
    return gid;
  }

  function begin(item) {
    const { line, kind } = item;
    const who = line.char || 'client';
    const name = charName(who);
    let voiceId = null;
    let left = readTime(line.text);
    if (kind === 'msg') {
      env.api('ui').phoneMessage(who, line.text, { app: 'messages', lineId: line.id, name });
    } else if (kind === 'ticker') {
      env.api('audio').ticker(name + ': ' + line.text);
    } else {
      voiceId = env.api('audio').say(who, line.text, { lineId: line.id, kind, note: line.note || null }) || null;
      // שיחת טלפון: כרטיס שיחה נכנסת עם כתוביות בממשק (בנוסף לקול)
      // ms — עד שהשורה הבאה מגיעה (ההקלטה יכולה להיות ארוכה מזמן הקריאה); בלי זה כרטיס השיחה נסגר באמצע,
      // והשורה של יוסף פותחת שיחה חדשה עם "לקוח" (R5-12). ה-ui סוגר בעצמו ~1.6 שנ' אחרי סוף הקול
      if (kind === 'call') env.api('ui').phoneMessage(who, line.text, { app: 'call', lineId: line.id, ms: Math.round((readTime(line.text) * 2 + 4) * 1000), name });
      // יוסף ברגל — הטלפון ליד האוזן כל עוד השיחה נמשכת (תנוחה בלבד, player/index.js)
      if (kind === 'call') { const P = env.api('player'); if (P && P.phoneCall) P.phoneCall(readTime(line.text) * 2 + 6); }
      if (kind === 'radio') env.api('audio').ticker(name + ': ' + line.text);
      // רשת ביטחון: אם הקול לא נגמר — ממשיכים אחרי זמן קריאה כפול
      left = voiceId ? readTime(line.text) * 2 + 4 : readTime(line.text);
    }
    if (env.fast) left = Math.min(left, voiceId ? 0.5 : 0.3);
    cur = { item, voiceId, left, started: !voiceId || !!env.fast, wait: 0 };
    if (voiceId && !cur.started && starts.has(voiceId)) voiceStarted(starts.get(voiceId));
  }
  // הקול התחיל: רשת הביטחון נמדדת מעכשיו ולפי האורך האמיתי של ההקלטה (r4-review: m26.17 נמשכת 48 שנ׳ ונקטעה אחרי 14;
  // ושורה שחיכתה בתור מאחורי דובר אחר "נגמרה" לפני שהתחילה)
  function voiceStarted(dur) {
    cur.started = true;
    cur.left = Math.max(cur.left, (Number(dur) || 0) + 3);
  }

  function end() {
    if (!cur) return;
    const it = cur.item;
    cur = null;
    gapLeft = it.last ? GROUP_GAP : LINE_GAP;
    if (env.fast) gapLeft = 0.05;
    if (it.last && groupsDone.has(it.gid)) {
      const fn = groupsDone.get(it.gid);
      groupsDone.delete(it.gid);
      fn();
    }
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
    cancel(owner) {
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].owner === owner) {
        if (queue[i].last) groupsDone.delete(queue[i].gid);
        queue.splice(i, 1);
      }
      if (cur && cur.item.owner === owner) {
        const vid = cur.voiceId;
        groupsDone.delete(cur.item.gid);
        cur = null;
        gapLeft = LINE_GAP;
        if (vid) env.api('audio').stopVoice(vid, owner === 'crew' ? 'sentence' : 'word');
      }
    },
    // לדלג על השורה הנוכחית (E בזמן שיחה)
    skip() {
      if (!cur) return false;
      const vid = cur.voiceId;
      end();
      if (vid) env.api('audio').stopVoice(vid);
      return true;
    },
    onVoiceStart(id, dur) {
      if (!id) return;
      starts.set(id, dur);
      if (starts.size > 8) starts.delete(starts.keys().next().value);
      if (cur && cur.voiceId === id && !cur.started) voiceStarted(dur);
    },
    onVoiceEnd(id) {
      if (cur && cur.voiceId && cur.voiceId === id) end();
    },
    busy: (owner) => (owner == null ? !!cur || queue.length > 0 : (cur && cur.item.owner === owner) || queue.some((q) => q.owner === owner)),
    pending: () => queue.length + (cur ? 1 : 0),
    current: () => (cur ? { id: cur.item.line.id, char: cur.item.line.char, kind: cur.item.kind } : null),
    tick(dt) {
      t += dt;
      if (cur) {
        if (!cur.started) { cur.wait += dt; if (cur.wait >= VOICE_WAIT) cur.left = 0; } else cur.left -= dt;
        // הקול עוד מחכה בתור או עוד מדבר (הקלטה ארוכה, שיחה אחרת לפניו) — לא קוטעים אותו באמצע (סבב 4; עד 30 שנ' נוספות)
        const A = cur.left <= 0 && cur.voiceId && !env.fast ? env.api('audio') : null;
        if (A && A.voiceAlive && A.voiceAlive(cur.voiceId) && (cur.extra = (cur.extra || 0) + 1) <= 30) { cur.left = 1; if (!cur.started) cur.wait = VOICE_WAIT - 1; }
        if (cur.left <= 0) {
          const vid = cur.voiceId;
          end();
          if (vid) env.api('audio').stopVoice(vid);
        }
      } else if (gapLeft > 0) gapLeft -= dt;
      else if (queue.length && !(env.hold && env.hold())) begin(queue.shift());
      if (toastGap > 0) toastGap -= dt;
      else if (toasts.length) {
        const x = toasts.shift();
        env.api('ui').toast(x.text, { ms: x.ms, kind: x.kind });
        toastGap = TOAST_GAP;
      }
      if (recent.size > 40) for (const [k, v] of recent) if (t - v > TOAST_DEDUPE * 2) recent.delete(k);
    },
    reset() { queue.length = 0; cur = null; starts.clear(); toasts.length = 0; groupsDone.clear(); },
    charName,
  };
}

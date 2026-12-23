/* ===== src/systems/audio/talks.js — שיחות ופינות בתחנות היוטיוב (בקשת הבעלים, r8) =====
   - "רדיו לולי": שמואל מארח (lollieTalks — "האורח של לולי") בערך כל 4–5 שירים, ו"הפינה של שמואל" (segments עם stations שכולל lollie)
     מדי פעם (כל 3–5 שירים, לא צמוד לשיחה).
   - "פרחי שמיים": "מאחורי השירים" (choirTalks — מרדכי המנצח ואורח) בערך כל 5–6 שירים.
   - הרגע: ההפסקה הטבעית בין שירים (choir.js → onBreak, אחרי המבזק / הפרסומת של flash.js — אם הם לא התחילו). השיר הבא מחכה
     (choir.hold(true, 'talk')), השיחה נאמרת קטע אחרי קטע (seq.js — ההקלטה עצמה, בלי מטמון), ואז השיר הבא (hold(false)).
   - רק מה שמוקלט ונפתח בסיפור (afterChapter); בלי חזרה עד שכל השאר נשמעו (לכל תחנה; localStorage — tc3d.radio.talks). weight בנתונים — מכובד.
   - יציאה מהרכב / הפסקה — השיחה נעצרת וממשיכה מאותה נקודה; מעבר תחנה — נגמרת. ===== */
import { createSeq } from './seq.js';

const CFG = { lollie: { list: 'lollieTalks', talk: [4, 5], seg: [3, 5] }, choir: { list: 'choirTalks', talk: [5, 6], seg: null } };
const rndIn = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
const textOf = (s) => (s.text ? String(s.text) : (s.turns || []).map((t) => t.text || '').join(' '));
const dataW = (x) => (Number.isFinite(+x.weight) && +x.weight >= 0 ? +x.weight : 1);
function pickW(list) {
  let best = null, bk = -1;
  for (const x of list) { const k = Math.pow(Math.random(), 1 / Math.max(1e-6, dataW(x))); if (k > bk) { bk = k; best = x; } }
  return best;
}

/**
 * createYtTalks(o) — o: { storage, station() → התחנה הנוכחית, listening(sid), audio(), canPlay(), now(audio), rec(key), buffer(key), est(part),
 *   say({lineId, text, char, buf, offset, duration}) → voiceId, stopVoice(id), busy(), chapter(), choir(sid) → מופע choir.js, emit(type, payload), stationName(sid) }
 */
export function createYtTalks(o) {
  const D = { talks: {}, segs: {} };
  let P = {};
  const log = [];
  let cur = null;
  const note = (k, x) => { log.push({ k, x: x || '' }); if (log.length > 20) log.shift(); };
  try { const s = o.storage && o.storage.get('radio.talks'); if (s && typeof s === 'object' && !Array.isArray(s)) P = s; } catch (e) { P = {}; }
  const keep = () => { try { o.storage && o.storage.set('radio.talks', P); } catch (e) { /* אחסון חסום */ } };
  const stOf = (sid) => {
    const c = CFG[sid], s = P[sid] && typeof P[sid] === 'object' ? P[sid] : (P[sid] = {});
    for (const k of ['talkHeard', 'segHeard']) if (!Array.isArray(s[k])) s[k] = [];
    if (!Number.isFinite(s.tSince)) s.tSince = 0;
    if (!Number.isFinite(s.sSince)) s.sSince = 0;
    if (!Number.isFinite(s.tNext)) s.tNext = rndIn(c.talk);
    if (!Number.isFinite(s.sNext)) s.sNext = c.seg ? rndIn(c.seg) : 99;
    return s;
  };

  function setData(shows) {
    if (!shows) return;
    for (const [sid, c] of Object.entries(CFG)) {
      D.talks[sid] = (shows[c.list] || []).filter((t) => t && t.id && (t.segments || []).length);
      D.segs[sid] = (shows.segments || []).filter((s) => s && s.id && s.key && Array.isArray(s.stations) && s.stations.includes(sid));
    }
  }
  const keysOf = (x) => (x.segments ? x.segments.map((s) => s.key) : [x.key]);
  const ok = (x) => (+x.afterChapter || 0) <= o.chapter() && keysOf(x).every((k) => k && o.rec(k));
  function take(list, heardKey, lastKey, st) {
    const av = (list || []).filter(ok); if (!av.length) return null;
    const H = new Set(st[heardKey]);
    let c = av.filter((x) => !H.has(x.id) && (x.id !== st[lastKey] || av.length === 1));
    if (!c.length) { st[heardKey] = []; c = av.filter((x) => x.id !== st[lastKey] || av.length === 1); }
    let left = c.slice();
    while (left.length) {
      const x = pickW(left), w = dataW(x);
      if (w >= 1 || Math.random() < w || left.length === 1) return x;
      st[heardKey].push(x.id); left = left.filter((y) => y !== x);
    }
    return null;
  }

  const seq = createSeq({
    audio: () => o.audio(),
    now: (a) => o.now(a),
    load: (p) => o.buffer(p.key),
    est: (p) => o.est(p),
    say: (p, off, dur) => o.say({ lineId: p.key, text: '', char: p.char, buf: p.buf || null, offset: off, duration: dur }),
    stopVoice: (id, how) => o.stopVoice(id, how), alive: o.alive, at: o.at,
    busy: () => o.busy(),
    onEnd: (why) => done(why),
  });
  function done(why) {
    const c0 = cur; if (!c0) return;
    cur = null;
    const st = stOf(c0.sid);
    if (c0.kind === 'talk') { if (!st.talkHeard.includes(c0.id)) st.talkHeard.push(c0.id); st.talkLast = c0.id; }
    else { if (!st.segHeard.includes(c0.id)) st.segHeard.push(c0.id); st.segLast = c0.id; }
    keep(); note('end:' + why, c0.id);
    const ch = o.choir(c0.sid);
    if (ch && ch.on) ch.hold(false, 'talk');                        // השיר הבא
  }

  return {
    setData,
    /** הפסקה בין שירים בתחנת יוטיוב: true — שיחה / פינה התחילה (השיר הבא מחכה לסופה) */
    atBreak(sid) {
      const c = CFG[sid]; if (!c || cur || !o.canPlay() || !o.listening(sid)) return false;
      const st = stOf(sid);
      st.tSince++; st.sSince++;
      let x = null, kind = null;
      if (st.tSince >= st.tNext) { x = take(D.talks[sid], 'talkHeard', 'talkLast', st); if (x) { kind = 'talk'; st.tSince = 0; st.tNext = rndIn(c.talk); } }
      if (!x && c.seg && st.sSince >= st.sNext && st.tSince >= 2) { x = take(D.segs[sid], 'segHeard', 'segLast', st); if (x) { kind = 'seg'; st.sSince = 0; st.sNext = rndIn(c.seg); } }
      keep();
      if (!x) return false;
      const ch = o.choir(sid); if (!ch || !ch.on) return false;
      cur = { sid, id: x.id, kind, title: x.title || '', series: x.series || '', guest: x.guest || null };
      ch.hold(true, 'talk');
      note(kind, x.id);
      o.emit('radio:nowplaying', { station: sid, title: cur.title, kind: 'show', show: x.id, series: cur.series, guest: cur.guest });
      o.emit('radio:ticker', { text: `${o.stationName(sid)} · ${cur.title}`, station: sid, kind: 'show', show: x.id });
      seq.play((x.segments || [x]).map((s) => ({ key: s.key, text: textOf(s), char: (s.speakers && s.speakers[0]) || 'shmuel' })), 0, 0);
      return true;
    },
    /** כל ~250 מ"ש: יציאה מהרכב / הפסקה — עוצרים; חזרה — ממשיכים */
    tick() {
      seq.tick();
      if (!cur) return;
      if (o.station() !== cur.sid) { this.abort(); return; }
      const L = o.listening(cur.sid) && o.canPlay();
      if (!L && seq.active && !seq.paused) seq.pause('sentence');
      else if (L && seq.paused) seq.resume();
    },
    /** מעבר תחנה: השיחה נגמרת (הנגן של התחנה מתפרק ממילא) */
    abort() { if (!cur) return; note('abort', cur.id); cur = null; seq.stop(); },
    voiceStart(id, dur) { seq.voiceStart(id, dur); },
    voiceEnd(id, e) { seq.voiceEnd(id, e); },
    active: (sid) => !!(cur && (!sid || cur.sid === sid)),
    nowPlaying: (sid) => (cur && cur.sid === sid ? { station: sid, title: cur.title, kind: 'show', series: cur.series, guest: cur.guest, talk: cur.kind } : null),
    state: () => ({ cur: cur ? { sid: cur.sid, id: cur.id, kind: cur.kind } : null, seq: seq.state(), pos: seq.pos(), st: JSON.parse(JSON.stringify(P)), log: log.slice(-10) }),
  };
}

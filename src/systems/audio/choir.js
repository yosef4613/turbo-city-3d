/* ===== src/systems/audio/choir.js — תחנת יוטיוב: "פרחי שמיים" (המקהלה של מרדכי) ו"רדיו לולי" (השירים של שמואל) — בקשת הבעלים =====
   - כל תחנה ב-stations.json עם source: 'youtube' ו-songs (data/radio/choir.json, lollie.json) — מודול משלה (o.id); רק אחת פעילה בכל רגע.
     השירים: {id, title, credit | artist, duration, intro, introText, nfOpen} (אותו מבנה גם ל-kolturbo_songs.json).
   - השדרן (host.open / between, ו-intro לכל שיר): בבחירת התחנה — פתיח, ובין שיר לשיר — מעבר קצר; רק שורות שכבר מוקלטות (o.recorded).
     כשהוא מדבר השיר מחכה, ושיחות טלפון / משימה מנמיכות את השיר (setDuck — אותו "דיבור" שמנמיך את שאר הרדיו).
   - בדיקת שיר (חסימות הסינון — בקשת הבעלים): לפני ההקדמה השיר נטען מושתק (loadVideoById + mute), ומחכים ל-PLAYING עם currentTime
     שמתקדם, עד 8 שנ׳ (בזמן הזה השדרן יכול לדבר — הפתיח, או "מעבר" אם הבדיקה מתארכת). הצליח → pause + seekTo(0), ההקדמה, ואז unmute ו-play.
     נכשל (onError, תקוע ב-UNSTARTED/BUFFERING, אין התקדמות) → "חסום" נזכר (createYtMemo — localStorage ‏tc3d.yt.blocked, ניסיון חוזר אחרי
     3 ימים), ועוברים מיד לשיר הבא — בלי הקדמה ובלי טוסט. באמצע שיר: אין התקדמות 10 שנ׳ (בלי pause שלנו) → לשיר הבא.
     הסדר: ערבוב — קודם שירים "טובים" (nfOpen, או שכבר התנגנו במחשב הזה — tc3d.yt.ok), ושירים שלא נבדקו ביניהם; אחרי שיר חסום — שיר טוב.
     כל השירים חסומים / 4 כישלונות ברצף בלי אף הצלחה — הגיבוי (כמו כשיוטיוב חסום לגמרי).
   - מבזק חדשות (flash.js) באמצע שיר: hold(true, 'news') — השיר ממשיך בשקט (0.28) מתחת לשדרן, hold(false) — חוזר לעוצמה מלאה
     (סבב 4: לא עוצרים שיר באמצע); עדכון לא דחוף — בין שירים (o.onBreak). העוצמה יורדת ועולה ברכות, וגם לפני pause — דעיכה קצרה.
     גם הפרסומות (כל 2–3 שירים) — בין שירים, דרך אותו hold (why: 'ad').
   - הנגן: YouTube IFrame Player API הרשמי בלבד (‎https://www.youtube.com/iframe_api‎), נטען רק בפעם הראשונה שהתחנה נבחרת ומוצגת —
     אפס עלות כשהתחנה לא בשימוש. הנגן תמיד גלוי (choir_view.js: בטלפון או בחלון בפינה), ומושמד (destroy) במעבר תחנה / כיבוי.
     איכות נמוכה (vq / setPlaybackQuality — ממילא רק שומעים); הווליום — "עוצמה כללית" × "מוזיקה ורדיו" (אותה עקומה כמו TCAUDIO).
   - כמו כל תחנה: נשמעת ברכב, במצב משחק. ברגל / בהפסקה / בתפריט — השיר נעצר (והחלון מוסתר אם הוא לא בטלפון).
   - גיבוי: ה-API לא נטען / אין onReady תוך 8 שנ׳ — "השיר לא נטען (ייתכן שהסינון חוסם) — עוברים לשיר הבא";
     שני כישלונות כאלה ברצף — "לא ניתן לנגן מיוטיוב כאן" וחזרה לתחנה הקודמת. כל קריאה לנגן בתוך try — בלי שגיאות לא מטופלות.
   - בבדיקות (?test) לא טוענים את יוטיוב בכלל: "נגן שקט" עם הכותרת (‎?test&yt=1‎ — המסלול האמיתי, לבדיקה עם רשת חסומה / מדומה).
   - o.long (r8 — "קלאסי", "רוגע": הקלטות ארוכות, בלי שדרן): כל הקלטה מתחילה מנקודה אקראית (2%–75% מהאורך — duration בקובץ;
     loadVideoById עם startSeconds, ואחרי הבדיקה seekTo לאותה נקודה); אחרי שהקלטה נגמרה — הבאה מתחילתה. o.giveUp(why) — הגיבוי
     ('api' — הנגן לא עלה, 'songs' / 'blocked' — הסרטונים חסומים); o.goneMsg — ההודעה במקום "חוזרים לתחנה הקודמת". ===== */
import { createChoirView } from './choir_view.js';

export const CHOIR_ID = 'choir';                                 // התחנה הראשונה; כל תחנת יוטיוב — o.id
const API_URL = 'https://www.youtube.com/iframe_api';
const READY_MS = 8000, START_MS = 15000, NEXT_MS = 2800, BACK_MS = 1600, PROBE_MS = 8000, FILL_MS = 1500, STALL_MS = 10000, POLL_MS = 250;
const DUCK = 0.28, DOWN_MS = 350, UP_MS = 900, RAMP_STEP = 60;   // דיבור מעל השיר: נשמע ברקע, לא נעלם
const MAX_BAD = 4, RETRY_MS = 3 * 864e5;
const ENDED = 0, PLAYING = 1, PAUSED = 2, CUED = 5;
const Q = 'tiny';
const MSG_FAIL = 'השיר לא נטען (ייתכן שהסינון חוסם) — עוברים לשיר הבא';
const MSG_GONE = 'לא ניתן לנגן מיוטיוב כאן — חוזרים לתחנה הקודמת';
const readTime = (t) => 0.9 + String(t || '').length * 0.06;
const now = () => performance.now();

/* ---------- טעינת ה-API (פעם אחת לדף; אחרי כישלון — ניסיון חדש בפעם הבאה) ---------- */
let apiP = null;
function loadYtApi() {
  const Y = window.YT;
  if (Y && typeof Y.Player === 'function') return Promise.resolve(Y);
  if (apiP) return apiP;
  apiP = new Promise((res, rej) => {
    let done = false, s = null;
    const end = (ok, v) => {
      if (done) return; done = true; clearTimeout(t);
      if (!ok) { apiP = null; if (s && !(window.YT && window.YT.loading)) s.remove(); }
      if (ok) res(v); else rej(v);
    };
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      try { if (typeof prev === 'function') prev(); } catch (e) { /* של מישהו אחר */ }
      if (window.YT && typeof window.YT.Player === 'function') end(true, window.YT);
    };
    const t = setTimeout(() => end(false, new Error('yt api timeout')), READY_MS);
    s = document.createElement('script');
    s.src = API_URL; s.async = true;
    s.onerror = () => end(false, new Error('yt api blocked'));
    document.head.appendChild(s);
  });
  return apiP;
}

/* ---------- הזיכרון: שירים חסומים / שהתנגנו במחשב הזה (משותף לכל תחנות היוטיוב) ---------- */
/** createYtMemo(store) — store: {get(key), set(key, v)} (ctx.storage: ‏'tc3d.' + key ב-localStorage; בבדיקות — זיכרון בלבד) */
export function createYtMemo(store) {
  const rd = (k) => { try { const v = store && store.get(k); return v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {}; } catch (e) { return {}; } };
  const M = { blocked: rd('yt.blocked'), ok: rd('yt.ok') };
  const keep = (k) => { try { if (store) store.set('yt.' + k, M[k]); } catch (e) { /* אחסון חסום — רק לריצה הזאת */ } };
  const log = [];
  return {
    /** חסום — אם נחסם בשלושת הימים האחרונים (אחר כך מנסים שוב: אולי נפתח) */
    blocked: (id) => { const t = +M.blocked[id]; return !!t && Date.now() - t < RETRY_MS; },
    good: (id) => !!M.ok[id],
    mark(id, ok, why, title) {
      if (!id) return;
      if (ok) { if (!M.ok[id] || M.blocked[id]) { M.ok[id] = Date.now(); delete M.blocked[id]; keep('ok'); keep('blocked'); } }
      else { M.blocked[id] = Date.now(); delete M.ok[id]; keep('blocked'); keep('ok'); }
      log.push({ id, title: title || '', res: ok ? 'ok' : 'blocked', why: why || '', at: Math.round(now() / 1000) });
      if (log.length > 40) log.shift();
    },
    note(id, res, why, title) { log.push({ id, title: title || '', res, why: why || '', at: Math.round(now() / 1000) }); if (log.length > 40) log.shift(); },
    state: () => ({ blocked: Object.keys(M.blocked).filter((id) => Date.now() - M.blocked[id] < RETRY_MS).length, ok: Object.keys(M.ok).length, log: log.slice(-12) }),
  };
}

/* ---------- הנגן: יוטיוב / שקט (בדיקות) — אותו ממשק ---------- */
export function ytBackend(view, H) {
  let p = null, ready = false, dead = false;
  const call = (fn, ...a) => { if (!p || !ready || dead || typeof p[fn] !== 'function') return undefined; try { return p[fn](...a); } catch (e) { H.warn(e); return undefined; } };
  return {
    kind: 'yt',
    async open(id) {
      const YT = await loadYtApi();
      if (dead) return;
      const pv = { autoplay: 0, controls: 1, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1, enablejsapi: 1, vq: Q };
      if (/^https?:$/.test(location.protocol)) pv.origin = location.origin;
      p = new YT.Player(view.mount(), {
        width: '320', height: '200', videoId: id, playerVars: pv,
        events: {
          onReady: () => { if (!dead) { ready = true; H.onReady(); } },
          onStateChange: (e) => { if (!dead) H.onState(e && typeof e.data === 'number' ? e.data : -1); },
          onError: (e) => { if (!dead) H.onError(e && e.data); },
        },
      });
    },
    cue(id) { call('cueVideoById', { videoId: id, suggestedQuality: Q }); },
    load(id, start) { call('loadVideoById', start > 0 ? { videoId: id, startSeconds: start, suggestedQuality: Q } : { videoId: id, suggestedQuality: Q }); },
    play() { call('playVideo'); },
    pause() { call('pauseVideo'); },
    stop() { call('stopVideo'); },
    seek(t) { call('seekTo', t, true); },
    /** המיקום בשיר (שנ׳); NaN — אם אין (נגן לא מוכן / API בלי getCurrentTime) */
    time() { const t = call('getCurrentTime'); return typeof t === 'number' ? t : NaN; },
    quality() { call('setPlaybackQuality', Q); },
    volume(v) { call('setVolume', v); if (v <= 0) call('mute'); else call('unMute'); },
    destroy() { dead = true; const q = p; p = null; try { if (q && typeof q.destroy === 'function') q.destroy(); } catch (e) { H.warn(e); } view.clear(); },
  };
}
function silentBackend(view, H) {
  let dead = false, pos = 0, since = 0, on = false;
  const later = (f, ms) => setTimeout(() => { if (!dead) f(); }, ms);
  const run = (v) => { if (on) pos += (now() - since) / 1000; on = v; since = now(); };
  return {
    kind: 'silent',
    open(id) { if (!dead) { view.silent(H.title(id)); later(H.onReady, 120); } return Promise.resolve(); },
    cue(id) { view.silent(H.title(id)); run(false); pos = 0; later(() => H.onState(CUED), 20); },
    load(id, start) { view.silent(H.title(id)); run(false); pos = start > 0 ? start : 0; later(() => { run(true); H.onState(PLAYING); }, 60); },
    play() { later(() => { run(true); H.onState(PLAYING); }, 60); },
    pause() { run(false); later(() => H.onState(PAUSED), 10); },
    stop() { run(false); pos = 0; later(() => H.onState(CUED), 10); },
    seek(t) { run(on); pos = t; },
    time() { return pos + (on ? (now() - since) / 1000 : 0); },
    quality() {},
    volume() {},
    destroy() { dead = true; on = false; view.clear(); },
  };
}

function shuffle(n, avoidFirst) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (n > 1 && a[0] === avoidFirst) [a[0], a[n - 1]] = [a[n - 1], a[0]];   // לא אותו שיר פעמיים ברצף בין סבבים
  return a;
}
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
/* "5:21:05" / "4:10" → שניות (0 — לא ידוע) */
const secs = (d) => String(d || '').split(':').reduce((s, x) => s * 60 + (+x || 0), 0);

/**
 * createChoir(o) — o: { id (התחנה), data() → Promise<choir.json / lollie.json>, test (נגן שקט), parent() → HTMLElement, station() → {name, freq, color},
 *   emit(type, payload), toast(text, opts), say(lineId, text) → voiceId, stopVoice(id), busy() → bool (שיחה / משימה מדברת),
 *   lineText(lineId), recorded(lineId), talker(lineId) → שם הדובר, memo (createYtMemo), onBreak() → מבזק בין שירים התחיל, volume() → 0..1, off(), giveUp(), warn(e) }
 */
export function createChoir(o) {
  const SID = o.id || CHOIR_ID;
  const memo = o.memo || createYtMemo(null);
  const LONG = !!o.long;
  const S = {
    on: false, gen: 0, data: null, start: 0, endNext: false, songs: [], host: { open: [], between: [] }, bags: {},
    cycle: new Set(), lastGood: true, cur: null, announced: false, played: 0, phase: 'idle', msg: '', err: false, fails: 0, pfails: 0, okRun: 0, log: [], said: [],
    driving: false, mode: 'play', duck: false, docked: false, opened: false, introFor: null, fillFor: null, needBetween: false,
    voice: null, talkThen: null, talkT: null, readyT: null, startT: null, nextT: null, backT: null, pollT: null,
    be: null, ready: false, ys: -1, want: false, loaded: null, view: null, sig: '', hid: false, held: false, over: false, pausing: false, gain: 1, gainT: null, talker: '', muted: false,
    pr: null, mv: { t: NaN, at: 0 },
  };
  const warn = (e) => { try { o.warn && o.warn(e); } catch (x) { /* */ } };
  const audible = () => S.on && S.driving && S.mode === 'play';
  const probing = () => !!(S.pr && S.pr.ok === null);
  const playing = () => S.ys === PLAYING && !probing();
  const visible = () => S.on && S.mode === 'play' && (S.docked || S.driving || (playing() && !S.pausing));
  const clearAll = () => { for (const k of ['talkT', 'readyT', 'startT', 'nextT', 'backT']) { clearTimeout(S[k]); S[k] = null; } clearInterval(S.pollT); S.pollT = null; };

  function setData(d) {
    S.data = d || {};
    S.songs = (S.data.songs || []).filter((s) => s && typeof s.id === 'string' && s.id).map((s) => ({ id: s.id, title: s.title || '', credit: s.credit || s.artist || '', duration: s.duration || '', type: s.type || '', intro: s.intro || '', introText: s.introText || '', nfOpen: !!s.nfOpen }));
    const h = S.data.host || {};
    S.host = {};
    for (const k of ['open', 'between', 'back', 'breakin']) S.host[k] = (h[k] || []).filter(Boolean);
  }
  const rec = (id) => !o.recorded || o.recorded(id);
  const isGood = (s) => s.nfOpen || memo.good(s.id);
  /* השיר הבא: בלי חסומים; קודם "טוב" ואז "לא נבדק" לסירוגין; אחרי שיר שנכשל — שיר טוב (גם אם כבר התנגן בסבב, רק לא אותו שיר).
     false — אין אף שיר שאפשר לנסות (כולם חסומים) */
  function pickNext(failed) {
    const prev = S.cur, notNow = (s) => s !== prev && s.id !== S.lastId;   // לא השיר הנוכחי, ולא זה שהתנגן עכשיו (אחרי שיר חסום)
    const open = S.songs.filter((s) => !memo.blocked(s.id));
    if (!open.length) { S.cur = null; return false; }
    let left = open.filter((s) => !S.cycle.has(s.id) && notNow(s));
    if (!left.length) { S.cycle.clear(); left = open.filter(notNow); if (!left.length) left = open.filter((s) => s !== prev); if (!left.length) left = open; }
    const G = left.filter(isGood), U = left.filter((s) => !isGood(s));
    let c;
    if (failed && !G.length) { const g = open.filter((s) => isGood(s) && notNow(s)); c = g.length ? rnd(g) : rnd(left); }
    else if (failed || !S.lastGood) c = G.length ? rnd(G) : rnd(U);
    else c = U.length ? rnd(U) : rnd(G);
    S.lastGood = isGood(c);
    S.cycle.add(c.id);
    S.cur = c; S.announced = false; S.pr = null;
    // הקלטה ארוכה: נקודת התחלה אקראית (אחרי הקלטה שנגמרה — הבאה מתחילתה)
    const len = LONG ? secs(c.duration) : 0;
    S.start = len > 600 && !S.endNext ? Math.round(len * (0.02 + Math.random() * 0.73)) : 0;
    S.endNext = false;
    return true;
  }
  function pickLine(kind) {
    const L = (S.host[kind] || []).filter(rec);                   // רק שורות מוקלטות (הרשימה קבועה בבנייה — האינדקסים יציבים)
    if (!L.length) return null;
    let b = S.bags[kind];
    if (!b || !b.length) { b = S.bags[kind] = shuffle(L.length, S.bags[kind + '_last']); }
    const i = b.shift(); S.bags[kind + '_last'] = i;
    return L[i];
  }

  /* ---------- מה מוצג ---------- */
  function statusText() {
    if (!S.on) return '';
    if (S.held && S.over) return 'מבזק חדשות מקול טורבו — השיר ממשיך ברקע';
    if (S.held) return S.heldWhy === 'talk' ? 'שיחה באולפן — השיר הבא מיד אחריה' : S.heldWhy === 'ad' ? 'פרסומת — השיר הבא מיד אחריה' : 'מבזק חדשות מקול טורבו — ' + (S.announced ? 'השיר ימשיך מיד אחריו' : 'השיר הבא מיד אחריו');
    if (S.phase === 'talk') return (S.talker || 'השדרן') + ' מדבר — השיר מיד אחריו';
    if (S.mode === 'play' && !S.driving && !playing()) return 'הרדיו נשמע ברכב — או באוזניות, מאפליקציית הרדיו בטלפון';
    if (S.phase === 'load' || probing() || (S.be && !S.ready)) return 'טוען את השיר מיוטיוב…';
    return '';
  }
  function info(full) {
    const c = S.cur || {};
    const out = {
      on: S.on, phase: S.phase, id: c.id || null, title: c.title || '', credit: c.credit || '', duration: c.duration || '', type: c.type || '',
      index: S.cur ? S.songs.indexOf(S.cur) + 1 : 0, total: S.songs.length, long: LONG, start: S.cur ? S.start : 0, msg: S.msg || statusText(), err: !!S.err, playing: playing() && !S.pausing, ytState: S.ys,
      ready: S.ready, backend: S.be ? S.be.kind : null, visible: !!(S.view && S.view.shown), docked: S.docked, driving: S.driving,
      fails: S.fails, played: S.played, talking: !!S.voice, talker: S.voice ? S.talker : '', duck: S.duck, gain: Math.round(S.gain * 100) / 100, over: S.over, held: S.held, holdKind: S.held ? S.heldWhy : null, log: S.log.slice(-6), said: S.said.slice(),
      station: SID, stationName: (o.station() || {}).name || '',
      probe: S.pr ? { id: S.pr.id, ok: S.pr.ok, ms: Math.round((S.pr.end || now()) - S.pr.t0) } : null,
      yt: memo.state(),
    };
    if (o.test) out.time = S.be && S.ready ? S.be.time() : 0;     // שעון הנגן — לבדיקת רציפות (tests/audio/headphones.mjs)
    if (full) out.songs = S.songs.map((s) => ({ ...s, state: memo.blocked(s.id) ? 'blocked' : memo.good(s.id) ? 'ok' : s.nfOpen ? 'open' : '' }));
    return out;
  }
  function render() {
    if (!S.on) return;
    if (S.view) S.view.show(visible());
    const i = info(false);
    if (S.view) S.view.setInfo({ title: i.title, credit: i.credit, msg: i.msg, err: i.err });
    const sig = [i.phase, i.id, i.msg, i.playing, i.visible, i.docked, i.ready, i.talking, i.held].join('|');
    if (sig !== S.sig) { S.sig = sig; o.emit('radio:choir', i); }
  }
  function message(text, err, toast) {
    S.msg = text || ''; S.err = !!err;
    if (text) { o.emit('radio:ticker', { text, station: SID, kind: err ? 'error' : 'info' }); if (err && toast !== false) o.toast(text, { kind: 'warn', icon: 'radio', ms: 5200 }); }
  }

  /* ---------- הנגן ---------- */
  const volNow = () => (S.muted ? 0 : Math.round(Math.max(0, Math.min(1, +o.volume() || 0)) * S.gain * 100));
  function applyVolume() { if (S.be && S.ready) S.be.volume(volNow()); }
  /* מעבר רך לעוצמה הנכונה (דיבור / מבזק — 0.28; אחרת מלאה); to — יעד אחר (0 — לפני pause), then — בסוף המעבר */
  function ramp(to, then) {
    const goal = to != null ? to : S.duck || S.over ? DUCK : 1, from = S.gain, t0 = now(), ms = goal < from ? DOWN_MS : UP_MS;
    clearInterval(S.gainT); S.gainT = null; S.pausing = to === 0;
    if (Math.abs(goal - from) < 0.01 || !S.be || !S.ready || !playing()) { S.gain = goal; applyVolume(); if (then) then(); return; }
    S.gainT = setInterval(() => {
      const k = Math.min(1, (now() - t0) / ms); S.gain = from + (goal - from) * k; applyVolume();
      if (k >= 1) { clearInterval(S.gainT); S.gainT = null; if (then) then(); }
    }, RAMP_STEP);
  }
  /* עוצרים שיר שמתנגן: דעיכה קצרה ואז pause (ביטול — כשמבקשים לנגן שוב לפני הסוף) */
  function softPause() {
    const be = S.be; if (!be || !S.ready) return;
    if (!playing() || document.hidden) { clearInterval(S.gainT); S.gainT = null; be.pause(); return; }
    ramp(0, () => { S.pausing = false; S.ys = PAUSED; if (S.be === be) be.pause(); });
  }
  function openPlayer() {
    if (S.be || !S.cur || !S.view) return;
    const g = S.gen;
    S.ready = false; S.ys = -1;
    const H = {
      onReady: () => { if (g === S.gen) onReady(); },
      onState: (ys) => { if (g === S.gen) onState(ys); },
      onError: (code) => { if (g === S.gen) { S.log.push({ k: 'error', code, id: S.cur && S.cur.id }); if (probing()) probeEnd(false, 'error ' + code); else fail('error', code); } },
      title: (id) => (S.songs.find((s) => s.id === id) || {}).title || '',
      warn,
    };
    S.be = (o.test ? silentBackend : ytBackend)(S.view, H);
    S.loaded = S.cur.id;                                          // videoId של הנגן — השיר הראשון מחכה (cue)
    clearTimeout(S.readyT);
    S.readyT = setTimeout(() => { if (g === S.gen && S.be && !S.ready) { S.log.push({ k: 'timeout', id: S.cur && S.cur.id }); fail('ready'); } }, READY_MS);
    const be = S.be, id = S.cur.id;
    Promise.resolve().then(() => be.open(id)).catch((e) => { if (g === S.gen) { S.log.push({ k: 'api', m: String((e && e.message) || e) }); fail('api'); } });
    clearInterval(S.pollT); S.pollT = setInterval(() => { if (g === S.gen) poll(); }, POLL_MS);
    render();
  }
  function killPlayer() {
    clearTimeout(S.readyT); clearTimeout(S.startT); clearInterval(S.pollT); S.pollT = null; clearInterval(S.gainT); S.gainT = null;
    const be = S.be; S.be = null; S.ready = false; S.ys = -1; S.want = false; S.loaded = null; S.pr = null; S.muted = false;
    if (be) be.destroy();
  }
  function onReady() {
    if (!S.on || !S.be) return;
    S.ready = true; clearTimeout(S.readyT);
    S.pfails = 0;
    S.be.quality(); applyVolume();
    advance();
    render();
  }
  function onState(ys) {
    S.ys = ys;
    if (probing()) { if (ys === PLAYING) poll(); render(); return; }   // הבדיקה — מושתק, בלי "מתנגן"
    if (ys === PLAYING && S.held && !S.over) { if (S.be && S.ready) S.be.pause(); render(); return; }   // מבזק — השיר נשאר עצור
    if (ys === PLAYING) {
      clearTimeout(S.startT);
      S.fails = 0; S.okRun++;
      if (S.err) { S.msg = ''; S.err = false; }
      if (S.phase !== 'talk') S.phase = 'play';
      S.mv = { t: NaN, at: now() };
      if (!S.announced && S.cur) {
        S.announced = true; S.played++; S.lastId = S.cur.id;
        memo.mark(S.cur.id, true, 'play', S.cur.title);
        const st = o.station() || {};
        o.emit('radio:nowplaying', { station: SID, title: S.cur.title, kind: 'song', credit: S.cur.credit });
        o.emit('radio:ticker', { text: [st.name || SID, S.cur.title, S.cur.credit].filter(Boolean).join(' · '), station: SID, kind: 'song' });
      }
      S.be && S.be.quality(); applyVolume(); if (S.want || !S.gainT) ramp();   // לא מבטלים דעיכה לקראת pause (יציאה מהרכב)
    } else if (ys === ENDED && S.phase !== 'fail' && S.phase !== 'gone') {
      next('end');
      return;
    } else if (ys === CUED && S.want && S.phase === 'load' && audible() && S.be && S.ready) {
      S.be.play();                                                // playVideo מיד אחרי cue לפעמים "הולך לאיבוד" — מבקשים שוב כשהשיר מוכן
    }
    render();
  }

  /* ---------- בדיקת השיר (מושתק) ---------- */
  function probe() {
    if (!S.be || !S.ready || !S.cur) return;
    S.pr = { id: S.cur.id, t0: now(), ok: null, base: NaN, end: 0 };
    S.want = false; clearTimeout(S.startT);
    S.muted = true; applyVolume();
    S.loaded = S.cur.id; S.be.load(S.cur.id, S.start);
    render();
  }
  function probeEnd(ok, why) {
    const P = S.pr; if (!P || P.ok !== null) return;
    P.ok = ok; P.end = now();
    if (ok) {
      if (S.be) { S.be.pause(); S.be.seek(S.start || 0); S.ys = PAUSED; }  // מחכה בתחילת השיר (מושתק; בהקלטה ארוכה — בנקודה האקראית) — אחרי ההקדמה: unmute ו-play
      memo.note(P.id, 'probe', Math.round(P.end - P.t0) + ' מ"ש', S.cur && S.cur.title);
      advance();
    } else {
      S.log.push({ k: 'blocked', id: P.id, why });
      memo.mark(P.id, false, why, S.cur && S.cur.title);
      if (S.be) { S.be.stop(); S.ys = CUED; }
      songFail(why);
    }
    render();
  }
  /* כל 250 מ"ש כשיש נגן: הבדיקה (התקדמות ב-currentTime), ושיר שנתקע באמצע */
  function poll() {
    if (!S.on || !S.be || !S.ready) return;
    const P = S.pr;
    if (P && P.ok === null) {
      const t = S.be.time(), el = now() - P.t0;
      if (S.ys === PLAYING) {
        if (!Number.isFinite(t)) { probeEnd(true); return; }   // נגן בלי getCurrentTime — PLAYING מספיק
        if (!Number.isFinite(P.base)) P.base = t;
        else if (t - P.base > 0.2) { probeEnd(true); return; }
      }
      if (el > PROBE_MS) { probeEnd(false, S.ys === PLAYING ? 'אין התקדמות' : 'לא התחיל (מצב ' + S.ys + ')'); return; }
      if (el > FILL_MS && S.fillFor !== P.id && !S.voice) advance();   // הבדיקה מתארכת — השדרן ממלא
      return;
    }
    // באמצע שיר: אין התקדמות 10 שנ׳ (בלי pause שלנו) → לשיר הבא
    if (S.want && !S.held && !S.hid && audible() && (S.phase === 'play' || S.phase === 'load') && (S.ys === PLAYING || S.ys === 3)) {
      const t = S.be.time();
      if (!Number.isFinite(t)) return;
      if (!Number.isFinite(S.mv.t) || Math.abs(t - S.mv.t) > 0.05) { S.mv = { t, at: now() }; return; }
      if (now() - S.mv.at > STALL_MS) { S.log.push({ k: 'stall', id: S.cur && S.cur.id, t: Math.round(t) }); memo.note(S.cur && S.cur.id, 'stall', Math.round(t) + ' שנ׳', S.cur && S.cur.title); next('stall'); }
    } else S.mv = { t: NaN, at: now() };
  }

  /* ---------- המהלך: פתיח / בדיקה / הקדמה / נגינה ---------- */
  // נקרא אחרי כל שינוי (הנגן מוכן, הבדיקה הסתיימה, השדרן סיים, חזרה לרכב, סוף מבזק) — מה הצעד הבא
  function advance() {
    if (!S.on || !S.cur || S.held || S.phase === 'fail' || S.phase === 'gone' || !audible()) return;
    if (S.want && (S.phase === 'play' || S.phase === 'load')) return;    // כבר מתנגן / נטען לנגינה
    if (!S.be) openPlayer();
    const P = S.pr && S.pr.id === S.cur.id ? S.pr : null;
    if (!P && S.ready) probe();
    if (S.voice) return;                                          // השדרן מדבר — talkDone קורא שוב
    if (!S.opened) { S.opened = true; talk('open', advance); return; }
    const c = S.cur, Q2 = S.pr && S.pr.id === c.id ? S.pr : null;
    if (!Q2 || Q2.ok !== true) {
      // בזמן הבדיקה: "מעבר" — בסוף שיר כשלשיר הבא אין הקדמה מוקלטת, או כשהבדיקה מתארכת (שלא יהיה שקט)
      const slow = Q2 && Q2.ok === null && now() - Q2.t0 > FILL_MS;
      if (S.fillFor !== c.id && ((S.needBetween && !hasIntro(c)) || slow)) { S.fillFor = c.id; talk('between', advance); }
      render();
      return;
    }
    if (S.introFor !== c.id) {
      S.introFor = c.id;
      if (hasIntro(c)) { talkLine(c.intro, c.introText, advance); return; }
      if (S.needBetween && S.fillFor !== c.id) { S.fillFor = c.id; talk('between', advance); return; }
    }
    playCur();
  }
  const hasIntro = (c) => !!(c && c.intro && c.introText && rec(c.intro));
  /* מנגנים את השיר הנוכחי: אחרי הבדיקה הוא בנגן (מושתק, עצור בהתחלה) — unmute ו-playVideo; אחרת loadVideoById */
  function playCur() {
    if (!S.be || !S.ready || !S.cur) return;
    S.want = true; S.muted = false; S.needBetween = false;
    if (!playing()) { S.phase = 'load'; if (S.announced) S.gain = Math.min(S.gain, 0.05); }   // שיר שממשיך מהאמצע — עולה ברכות
    applyVolume(); if (playing()) ramp();
    if (S.loaded !== S.cur.id) { S.loaded = S.cur.id; S.be.load(S.cur.id, S.start); } else S.be.play();
    armStart();
    render();
  }
  function armStart() {
    clearTimeout(S.startT);
    const g = S.gen, cur = S.cur;
    S.startT = setTimeout(() => { if (g === S.gen && S.cur === cur && S.want && S.ys !== PLAYING && audible()) { S.log.push({ k: 'start', id: cur && cur.id }); fail('start'); } }, START_MS);
  }
  function wantPlay() {
    if (!audible() || !S.cur || S.held || S.phase === 'fail' || S.phase === 'gone') return;
    advance();
    render();
  }

  /* ---------- השדרן (מרדכי / שמואל) ---------- */
  function talk(kind, then) {
    const id = pickLine(kind), text = id ? o.lineText(id) : null;
    talkLine(id, text, then);
  }
  function talkLine(id, text, then) {
    if (!id || !text || !audible() || o.busy()) { then(); return; }
    S.phase = 'talk'; S.talkThen = then;
    let v = null;
    try { v = o.say(id, text); } catch (e) { warn(e); }
    if (!v) { S.talkThen = null; S.phase = 'wait'; then(); return; }
    S.voice = v; S.talker = o.talker ? o.talker(id) || '' : '';
    S.said.push(id); if (S.said.length > 8) S.said.shift();
    armTalk(2.5 + readTime(text) * 1.4 + 1.5);   // הקלטה נטענת עד 2.5 שנ׳; voice-start מעדכן לפי האורך האמיתי
    render();
  }
  function armTalk(sec) {
    clearTimeout(S.talkT);
    const g = S.gen, v = S.voice;
    S.talkT = setTimeout(() => { if (g === S.gen && S.voice === v) {
      // שיחה באמצע השורה — השדרן ימשיך אחריה
      if (o.alive && o.alive(v)) { armTalk(1); return; }
      try { o.stopVoice(v); } catch (e) { /* */ } talkDone(v); } }, Math.min(25, sec) * 1000);
  }
  function talkDone(v) {
    if (!v || v !== S.voice) return;
    S.voice = null; clearTimeout(S.talkT);
    const f = S.talkThen; S.talkThen = null;
    if (S.phase === 'talk') S.phase = 'wait';
    if (f && S.on) f(); else render();
  }
  function stopTalk() {
    if (!S.voice) return;
    const v = S.voice; S.voice = null; S.talkThen = null; clearTimeout(S.talkT);
    if (S.phase === 'talk') S.phase = 'wait';
    try { o.stopVoice(v); } catch (e) { /* */ }
  }

  /* ---------- מהלך התחנה ---------- */
  function next(reason) {
    if (!S.on || S.phase === 'gone') return;
    clearTimeout(S.startT); clearTimeout(S.nextT);
    S.want = false;
    if (reason === 'skip') stopTalk();
    clearInterval(S.gainT); S.gainT = null; S.pausing = false; S.gain = S.duck || S.over ? DUCK : 1;
    if (S.be && S.ready && S.ys === PLAYING) S.be.pause();
    S.endNext = reason === 'end';
    if (!pickNext(reason === 'fail')) { allBlocked(); return; }
    S.phase = S.voice ? 'talk' : 'wait';
    S.needBetween = reason === 'end';
    if (reason !== 'end') S.introFor = S.cur.id;                 // דילוג / שיר שנכשל — בלי הקדמה, ישר לשיר
    if (!S.be && visible()) openPlayer();
    // הפסקה טבעית (שיר נגמר): עדכוני החדשות שבתור (flash.js) — עכשיו, לפני השיר הבא; ה"חזרה" של המבזק במקום ה"מעבר"
    if (reason === 'end' && audible() && !S.voice && !S.held && o.onBreak) { let b = false; try { b = o.onBreak(); } catch (e) { warn(e); } if (b) { S.needBetween = false; render(); return; } }
    if (S.voice) S.talkThen = wantPlay;                          // השדרן באמצע משפט (הפתיח) — השיר אחריו
    else wantPlay();
    render();
  }
  /* שיר שלא מתנגן (חסום / שגיאה / לא התחיל) — מיד לשיר הבא (שיר "טוב"), בלי הקדמה ובלי טוסט; 4 ברצף בלי אף הצלחה — כנראה יוטיוב חסום כאן */
  function songFail(why) {
    S.fails++; S.want = false; clearTimeout(S.startT);
    if (S.fails >= MAX_BAD && !S.okRun) { giveUp('songs'); return; }
    message(MSG_FAIL, true, false);
    const filled = !!S.cur && S.fillFor === S.cur.id;
    if (!pickNext(true)) { allBlocked(); return; }
    S.introFor = S.cur.id;
    if (filled) S.fillFor = S.cur.id;                            // ה"מעבר" כבר נאמר במעבר הזה
    S.phase = S.voice ? 'talk' : 'wait';
    wantPlay();
    render();
  }
  function allBlocked() { S.log.push({ k: 'all-blocked' }); giveUp('blocked'); }
  /* הנגן עצמו לא עלה (ה-API / onReady) — מפרקים ובונים מחדש לשיר הבא; שני כישלונות ברצף — הגיבוי.
     סרטון חסום / שלא מתחיל באמצע — השיר הבא (songFail) */
  function fail(why, code) {
    if (!S.on || S.phase === 'fail' || S.phase === 'gone') return;
    clearTimeout(S.readyT); clearTimeout(S.startT);
    if (why === 'error' || why === 'start') {
      if (why === 'error' && S.cur) memo.mark(S.cur.id, false, 'error ' + code, S.cur.title);
      if (S.be && S.ready) S.be.stop();
      songFail(why);
      return;
    }
    S.pfails++; S.fails++; S.want = false;
    killPlayer();
    if (S.pfails >= 2) { giveUp('api'); return; }
    S.phase = 'fail';
    message(MSG_FAIL, true);
    const g = S.gen;
    S.nextT = setTimeout(() => { if (g === S.gen && S.phase === 'fail') { S.phase = 'wait'; next('fail'); } }, NEXT_MS);
    render();
  }
  function giveUp(why) {
    S.phase = 'gone';
    stopTalk(); killPlayer();
    message(o.goneMsg || MSG_GONE, true);
    const g = S.gen;
    S.backT = setTimeout(() => { if (g === S.gen) { try { o.giveUp(why); } catch (e) { warn(e); } } }, BACK_MS);
    render();
  }
  /* נהיגה / מצב המשחק השתנו */
  function silence() {
    stopTalk(); S.want = false; clearTimeout(S.startT);
    if (probing()) { S.pr = null; if (S.be && S.ready) S.be.stop(); }   // בדיקה באמצע — מתחילים אותה מחדש כשחוזרים
    else softPause();
  }
  function sync() {
    if (!S.on || !S.view) return;
    if (visible() && !S.be && S.cur && S.phase !== 'fail' && S.phase !== 'gone') openPlayer();
    render();
  }

  function skip() {
    if (!S.on || !S.cur || S.phase === 'gone') return false;
    clearTimeout(S.nextT);
    if (S.phase === 'fail') S.phase = 'wait';
    next('skip');
    return true;
  }

  return {
    get on() { return S.on; },
    async start() {
      if (S.on) return;
      S.on = true; const g = ++S.gen;
      S.fails = 0; S.pfails = 0; S.okRun = 0; S.opened = false; S.introFor = null; S.fillFor = null; S.needBetween = false; S.phase = 'wait'; S.msg = ''; S.err = false;
      S.log = []; S.said = []; S.sig = ''; S.cur = null; S.cycle.clear(); S.lastGood = false; S.lastId = null; S.pr = null; S.muted = false;
      S.view = createChoirView({ parent: o.parent(), onSkip: skip, onOff: () => o.off(), skipText: o.skipText });
      S.view.station(o.station());
      if (!S.data) {
        let d = null;
        try { d = await o.data(); } catch (e) { warn(e); }
        if (g !== S.gen || !S.on) return;
        setData(d);
      }
      if (!S.songs.length) { message('אין שירים בתחנה', true); render(); return; }
      if (!pickNext(false)) { allBlocked(); return; }
      sync();
      if (audible()) wantPlay();
      render();
    },
    stop() {
      if (!S.on) return;
      S.on = false; S.gen++;
      clearAll(); stopTalk(); killPlayer();
      if (S.view) { S.view.destroy(); S.view = null; }
      S.phase = 'idle'; S.cur = null; S.msg = ''; S.err = false; S.docked = false; S.want = false; S.sig = ''; S.held = false; S.over = false; S.pausing = false; S.gain = 1;
      o.emit('radio:choir', info(false));
    },
    /** driving — הרדיו נשמע לשחקן (ברכב, או באוזניות); mode — מצב הליבה ('play' / 'pause' / 'menu' / 'cutscene') */
    setEnv(driving, mode) {
      driving = !!driving; mode = mode || 'play';
      if (driving === S.driving && mode === S.mode) return;
      const was = audible(), wasPlay = S.mode === 'play';
      S.driving = driving; S.mode = mode;
      if (!S.on) return;
      const now2 = audible();
      if (was && !now2) silence();
      else if (wasPlay && mode !== 'play' && S.ys === PLAYING) silence();   // ברגל, השחקן הפעיל בעצמו — ואז הפסקה / תפריט
      else if (!was && now2 && S.cur) wantPlay();
      sync();
    },
    setDuck(on) { on = !!on; if (on === S.duck) return; S.duck = on; if (!(S.held && !S.over) && (S.want || !S.gainT)) ramp(); },
    /** הלשונית הוסתרה — כמו שאר הקול של המשחק (AudioContext.suspend): השיר נעצר, וממשיך כשחוזרים */
    setHidden(h) {
      if (!S.on || !S.be || !S.ready) return;
      if (h && probing()) { S.pr = null; S.be.stop(); S.hid = true; return; }   // בדיקה באמצע — מחדש כשחוזרים (בלי "חסום" בטעות)
      if (h && S.ys === PLAYING) { S.hid = true; S.be.pause(); }
      else if (!h && S.hid) { S.hid = false; S.mv = { t: NaN, at: now() }; if (S.want && audible() && (!S.held || S.over)) S.be.play(); else wantPlay(); }
    },
    /** מבזק חדשות (flash.js) יכול להתחיל: התחנה נשמעת והשיר מתנגן (לא בדיבור, לא בבדיקה, לא בטעינה) */
    canHold: () => audible() && !S.held && !S.voice && S.phase === 'play' && playing(),
    /** מבזק / פרסומת (why: 'news' | 'ad'): באמצע שיר — השיר ממשיך ברקע (over); בין שירים — השיר הבא מחכה. false — חוזרים */
    hold(on, why) {
      on = !!on; if (!S.on || on === S.held) return;
      if (on && why !== 'talk' && S.want && S.phase === 'play' && playing()) { S.held = S.over = true; S.heldWhy = why || 'news'; ramp(); render(); return; }
      if (!on && S.over) {
        S.held = S.over = false; S.heldWhy = '';
        if (S.want && playing()) ramp(); else if (S.want && S.be && S.ready && audible()) { ramp(); S.be.play(); armStart(); } else wantPlay();   // השיר נגמר בזמן המבזק — הבא
        render(); return;
      }
      S.held = on; S.heldWhy = on ? why || 'news' : '';
      if (on) { stopTalk(); S.want = false; clearTimeout(S.startT); if (S.be && S.ready && S.ys !== ENDED) S.be.pause(); }
      else if (S.phase !== 'fail' && S.phase !== 'gone') { if (S.phase === 'play') S.phase = 'wait'; wantPlay(); }
      render();
    },
    /** שורות השדרן מקובץ התחנה (למשל breakin / back של רדיו לולי — המבזק) */
    lines: (kind) => (S.host[kind] || []).slice(),
    applyVolume,
    skip,
    /** el — המקום לנגן באפליקציית הרדיו (או null — חזרה לחלון בפינה) */
    dock(el) {
      if (!S.on || !S.view) return false;
      const n = el && el.isConnected ? el : null;
      S.view.dock(n);                                             // אותו מקום — בלי שינוי
      if (!!n !== S.docked) { S.docked = !!n; sync(); }
      return S.docked;
    },
    voiceStart(id, dur) { if (id && id === S.voice && dur > 0) armTalk(dur + 1.5); },
    voiceEnd(id) { if (id && id === S.voice) talkDone(id); },
    info,
    nowPlaying: () => (S.cur ? { station: SID, title: S.cur.title, kind: 'song', credit: S.cur.credit } : { station: SID, title: '' }),
    /** לבדיקות: המיקום והגודל של החלון והנגן */
    rect: () => (S.view ? S.view.rect() : null),
    iframe: () => !!(S.view && S.view.iframe()),
  };
}

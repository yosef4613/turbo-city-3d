/* ===== src/systems/audio/choir.js — התחנה "פרחי שמיים": שירי המקהלה שמרדכי מנצח עליה, מיוטיוב (בקשת הבעלים) =====
   - השירים: data/radio/choir.json (מהאתר של המקהלה). סדר אקראי, בלי חזרה עד שכולם נוגנו.
   - מרדכי: בבחירת התחנה — פתיח, ובין שיר לשיר — מעבר קצר; רק שורות שכבר מוקלטות (data/voices, radio.*). כשהוא מדבר השיר מחכה,
     ושיחות טלפון / משימה מנמיכות את השיר (setDuck — אותו "דיבור" שמנמיך את שאר הרדיו).
   - הנגן: YouTube IFrame Player API הרשמי בלבד (‎https://www.youtube.com/iframe_api‎), נטען רק בפעם הראשונה שהתחנה נבחרת ומוצגת —
     אפס עלות כשהתחנה לא בשימוש. הנגן תמיד גלוי (choir_view.js: בטלפון או בחלון בפינה), ומושמד (destroy) במעבר תחנה / כיבוי.
     איכות נמוכה (vq / setPlaybackQuality — ממילא רק שומעים); הווליום — "עוצמה כללית" × "מוזיקה ורדיו" (אותה עקומה כמו TCAUDIO).
   - כמו כל תחנה: נשמעת ברכב, במצב משחק. ברגל / בהפסקה / בתפריט — השיר נעצר (והחלון מוסתר אם הוא לא בטלפון).
   - גיבוי: ה-API לא נטען / אין onReady תוך 8 שנ׳ / onError / אין ניגון תוך 15 שנ׳ — "השיר לא נטען (ייתכן שהסינון חוסם) — עוברים לשיר הבא";
     שני כישלונות ברצף — "לא ניתן לנגן מיוטיוב כאן" וחזרה לתחנה הקודמת. כל קריאה לנגן בתוך try — בלי שגיאות לא מטופלות.
   - בבדיקות (?test) לא טוענים את יוטיוב בכלל: "נגן שקט" עם הכותרת (‎?test&yt=1‎ — המסלול האמיתי, לבדיקה עם רשת חסומה / מדומה). ===== */
import { createChoirView } from './choir_view.js';

export const CHOIR_ID = 'choir';
const API_URL = 'https://www.youtube.com/iframe_api';
const READY_MS = 8000, START_MS = 15000, NEXT_MS = 2800, BACK_MS = 1600;
const ENDED = 0, PLAYING = 1, PAUSED = 2, CUED = 5;
const Q = 'tiny';
const MSG_FAIL = 'השיר לא נטען (ייתכן שהסינון חוסם) — עוברים לשיר הבא';
const MSG_GONE = 'לא ניתן לנגן מיוטיוב כאן — חוזרים לתחנה הקודמת';
const readTime = (t) => 0.9 + String(t || '').length * 0.06;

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

/* ---------- הנגן: יוטיוב / שקט (בדיקות) — אותו ממשק ---------- */
function ytBackend(view, H) {
  let p = null, ready = false, dead = false;
  const call = (fn, ...a) => { if (!p || !ready || dead || typeof p[fn] !== 'function') return; try { p[fn](...a); } catch (e) { H.warn(e); } };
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
    load(id) { call('loadVideoById', { videoId: id, suggestedQuality: Q }); },
    play() { call('playVideo'); },
    pause() { call('pauseVideo'); },
    stop() { call('stopVideo'); },
    quality() { call('setPlaybackQuality', Q); },
    volume(v) { call('setVolume', v); if (v <= 0) call('mute'); else call('unMute'); },
    destroy() { dead = true; const q = p; p = null; try { if (q && typeof q.destroy === 'function') q.destroy(); } catch (e) { H.warn(e); } view.clear(); },
  };
}
function silentBackend(view, H) {
  let dead = false;
  const later = (f, ms) => setTimeout(() => { if (!dead) f(); }, ms);
  return {
    kind: 'silent',
    open(id) { if (!dead) { view.silent(H.title(id)); later(H.onReady, 120); } return Promise.resolve(); },
    cue(id) { view.silent(H.title(id)); later(() => H.onState(CUED), 20); },
    load(id) { view.silent(H.title(id)); later(() => H.onState(PLAYING), 60); },
    play() { later(() => H.onState(PLAYING), 60); },
    pause() { later(() => H.onState(PAUSED), 10); },
    stop() { later(() => H.onState(CUED), 10); },
    quality() {},
    volume() {},
    destroy() { dead = true; view.clear(); },
  };
}

function shuffle(n, avoidFirst) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (n > 1 && a[0] === avoidFirst) [a[0], a[n - 1]] = [a[n - 1], a[0]];   // לא אותו שיר פעמיים ברצף בין סבבים
  return a;
}

/**
 * createChoir(o) — o: { data() → Promise<choir.json>, test (נגן שקט), parent() → HTMLElement, station() → {name, freq, color},
 *   emit(type, payload), toast(text, opts), say(lineId, text) → voiceId, stopVoice(id), busy() → bool (שיחה / משימה מדברת),
 *   lineText(lineId), volume() → 0..1, off(), giveUp(), warn(e) }
 */
export function createChoir(o) {
  const S = {
    on: false, gen: 0, data: null, songs: [], host: { open: [], between: [] }, bags: {},
    order: [], oi: -1, cur: null, announced: false, played: 0, phase: 'idle', msg: '', err: false, fails: 0, log: [], said: [],
    driving: false, mode: 'play', duck: false, docked: false, intro: false,
    voice: null, talkThen: null, talkT: null, readyT: null, startT: null, nextT: null, backT: null,
    be: null, ready: false, ys: -1, want: false, loaded: null, view: null, sig: '', hid: false,
  };
  const warn = (e) => { try { o.warn && o.warn(e); } catch (x) { /* */ } };
  const audible = () => S.on && S.driving && S.mode === 'play';
  const visible = () => S.on && S.mode === 'play' && (S.docked || S.driving || S.ys === PLAYING);
  const clearAll = () => { for (const k of ['talkT', 'readyT', 'startT', 'nextT', 'backT']) { clearTimeout(S[k]); S[k] = null; } };

  function setData(d) {
    S.data = d || {};
    S.songs = (S.data.songs || []).filter((s) => s && typeof s.id === 'string' && s.id).map((s) => ({ id: s.id, title: s.title || '', credit: s.credit || '', duration: s.duration || '', type: s.type || '', intro: s.intro || '', introText: s.introText || '' }));
    const h = S.data.host || {};
    S.host = { open: (h.open || []).filter(Boolean), between: (h.between || []).filter(Boolean) };
  }
  function pickNext() {
    if (++S.oi >= S.order.length) { S.order = shuffle(S.songs.length, S.cur ? S.songs.indexOf(S.cur) : -1); S.oi = 0; }
    S.cur = S.songs[S.order[S.oi]] || null;
    S.announced = false;
  }
  function pickLine(kind) {
    const L = S.host[kind] || [];
    if (!L.length) return null;
    let b = S.bags[kind];
    if (!b || !b.length) { b = S.bags[kind] = shuffle(L.length, S.bags[kind + '_last']); }
    const i = b.shift(); S.bags[kind + '_last'] = i;
    return L[i];
  }

  /* ---------- מה מוצג ---------- */
  function statusText() {
    if (!S.on) return '';
    if (S.phase === 'talk') return 'מרדכי מדבר — השיר מיד אחריו';
    if (S.mode === 'play' && !S.driving && S.ys !== PLAYING) return 'הרדיו נשמע ברכב — היכנסו לרכב והשיר יתחיל';
    if (S.phase === 'load' || (S.be && !S.ready)) return 'טוען את השיר מיוטיוב…';
    return '';
  }
  function info(full) {
    const c = S.cur || {};
    const out = {
      on: S.on, phase: S.phase, id: c.id || null, title: c.title || '', credit: c.credit || '', duration: c.duration || '', type: c.type || '',
      index: S.cur ? S.oi + 1 : 0, total: S.songs.length, msg: S.msg || statusText(), err: !!S.err, playing: S.ys === PLAYING, ytState: S.ys,
      ready: S.ready, backend: S.be ? S.be.kind : null, visible: !!(S.view && S.view.shown), docked: S.docked, driving: S.driving,
      fails: S.fails, played: S.played, talking: !!S.voice, duck: S.duck, log: S.log.slice(-6), said: S.said.slice(),
    };
    if (full) out.songs = S.songs.map((s) => ({ ...s }));
    return out;
  }
  function render() {
    if (!S.on) return;
    if (S.view) S.view.show(visible());
    const i = info(false);
    if (S.view) S.view.setInfo({ title: i.title, credit: i.credit, msg: i.msg, err: i.err });
    const sig = [i.phase, i.id, i.msg, i.playing, i.visible, i.docked, i.ready, i.talking].join('|');
    if (sig !== S.sig) { S.sig = sig; o.emit('radio:choir', i); }
  }
  function message(text, err) {
    S.msg = text || ''; S.err = !!err;
    if (text) { o.emit('radio:ticker', { text, station: CHOIR_ID, kind: err ? 'error' : 'info' }); if (err) o.toast(text, { kind: 'warn', icon: 'radio', ms: 5200 }); }
  }

  /* ---------- הנגן ---------- */
  const volNow = () => Math.round(Math.max(0, Math.min(1, +o.volume() || 0)) * (S.duck ? 0.22 : 1) * 100);
  function applyVolume() { if (S.be && S.ready) S.be.volume(volNow()); }
  function openPlayer() {
    if (S.be || !S.cur || !S.view) return;
    const g = S.gen;
    S.ready = false; S.ys = -1;
    const H = {
      onReady: () => { if (g === S.gen) onReady(); },
      onState: (ys) => { if (g === S.gen) onState(ys); },
      onError: (code) => { if (g === S.gen) { S.log.push({ k: 'error', code, id: S.cur && S.cur.id }); fail('error'); } },
      title: (id) => (S.songs.find((s) => s.id === id) || {}).title || '',
      warn,
    };
    S.be = (o.test ? silentBackend : ytBackend)(S.view, H);
    S.loaded = S.cur.id;                                          // videoId של הנגן — השיר הראשון מחכה (cue)
    clearTimeout(S.readyT);
    S.readyT = setTimeout(() => { if (g === S.gen && S.be && !S.ready) { S.log.push({ k: 'timeout', id: S.cur && S.cur.id }); fail('ready'); } }, READY_MS);
    const be = S.be, id = S.cur.id;
    Promise.resolve().then(() => be.open(id)).catch((e) => { if (g === S.gen) { S.log.push({ k: 'api', m: String((e && e.message) || e) }); fail('api'); } });
    render();
  }
  function killPlayer() {
    clearTimeout(S.readyT); clearTimeout(S.startT);
    const be = S.be; S.be = null; S.ready = false; S.ys = -1; S.want = false; S.loaded = null;
    if (be) be.destroy();
  }
  function onReady() {
    if (!S.on || !S.be) return;
    S.ready = true; clearTimeout(S.readyT);
    S.be.quality(); applyVolume();
    if (S.want && audible()) playCur();
    render();
  }
  function onState(ys) {
    S.ys = ys;
    if (ys === PLAYING) {
      clearTimeout(S.startT);
      S.fails = 0;
      if (S.err) { S.msg = ''; S.err = false; }
      if (S.phase !== 'talk') S.phase = 'play';
      if (!S.announced && S.cur) {
        S.announced = true; S.played++;
        const st = o.station() || {};
        o.emit('radio:nowplaying', { station: CHOIR_ID, title: S.cur.title, kind: 'song', credit: S.cur.credit });
        o.emit('radio:ticker', { text: `${st.name || 'פרחי שמיים'} · ${S.cur.title} · ${S.cur.credit}`, station: CHOIR_ID, kind: 'song' });
      }
      S.be && S.be.quality(); applyVolume();
    } else if (ys === ENDED && S.phase !== 'fail' && S.phase !== 'gone') {
      next('end');
      return;
    } else if (ys === CUED && S.want && S.phase === 'load' && audible() && S.be && S.ready) {
      S.be.play();                                                // playVideo מיד אחרי cue לפעמים "הולך לאיבוד" — מבקשים שוב כשהשיר מוכן
    }
    render();
  }
  /* מנגנים את השיר הנוכחי: אם הוא כבר בנגן (cue) — playVideo; אחרת loadVideoById (טוען ומנגן) */
  function playCur() {
    if (!S.be || !S.ready || !S.cur) return;
    applyVolume();
    if (S.loaded !== S.cur.id) { S.loaded = S.cur.id; S.be.load(S.cur.id); } else S.be.play();
    armStart();
  }
  function armStart() {
    clearTimeout(S.startT);
    const g = S.gen, cur = S.cur;
    S.startT = setTimeout(() => { if (g === S.gen && S.cur === cur && S.want && S.ys !== PLAYING && audible()) { S.log.push({ k: 'start', id: cur && cur.id }); fail('start'); } }, START_MS);
  }
  function wantPlay() {
    if (!audible() || !S.cur || S.phase === 'fail' || S.phase === 'gone') return;
    S.want = true;
    if (S.ys !== PLAYING) S.phase = 'load';
    if (!S.be) openPlayer();
    else playCur();
    render();
  }

  /* ---------- מרדכי ---------- */
  // לפני כל שיר: מרדכי מספר על מילות השיר ומכריז על שמו (רק אם השורה מוקלטת — בלי "קול משחק"); אחרת — מעבר כללי
  function talkSong(then) {
    const c = S.cur;
    if (c && c.intro && c.introText && (!o.recorded || o.recorded(c.intro))) talkLine(c.intro, c.introText, then);
    else talk('between', then);
  }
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
    S.voice = v;
    S.said.push(id); if (S.said.length > 8) S.said.shift();
    armTalk(2.5 + readTime(text) * 1.4 + 1.5);   // הקלטה נטענת עד 2.5 שנ׳; voice-start מעדכן לפי האורך האמיתי
    render();
  }
  function armTalk(sec) {
    clearTimeout(S.talkT);
    const g = S.gen, v = S.voice;
    S.talkT = setTimeout(() => { if (g === S.gen && S.voice === v) { try { o.stopVoice(v); } catch (e) { /* */ } talkDone(v); } }, Math.min(25, sec) * 1000);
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
    pickNext();
    S.phase = S.voice ? 'talk' : 'wait';
    const later = !audible() || !!S.voice || reason === 'end';
    if (S.be && S.ready && S.cur && later) { S.loaded = S.cur.id; S.be.cue(S.cur.id); }   // השיר הבא מחכה (cue) בזמן שמרדכי מדבר
    else if (!S.be && visible()) openPlayer();
    if (audible()) {
      if (S.voice) S.talkThen = wantPlay;                        // מרדכי באמצע משפט (הפתיח) — השיר אחריו
      else if (reason === 'end') talkSong(wantPlay);
      else wantPlay();
    }
    render();
  }
  function fail(why) {
    if (!S.on || S.phase === 'fail' || S.phase === 'gone') return;
    clearTimeout(S.readyT); clearTimeout(S.startT);
    S.fails++; S.want = false;
    // נגן שלא עלה (ה-API / onReady) — מפרקים ובונים מחדש לשיר הבא; סרטון חסום / שלא מתחיל — הנגן תקין, רק עוצרים אותו
    if (why === 'api' || why === 'ready') killPlayer(); else if (S.be && S.ready) S.be.stop();
    if (S.fails >= 2) { giveUp(); return; }
    S.phase = 'fail';
    message(MSG_FAIL, true);
    const g = S.gen;
    S.nextT = setTimeout(() => { if (g === S.gen && S.phase === 'fail') { S.phase = 'wait'; next('fail'); } }, NEXT_MS);
    render();
  }
  function giveUp() {
    S.phase = 'gone';
    stopTalk(); killPlayer();
    message(MSG_GONE, true);
    const g = S.gen;
    S.backT = setTimeout(() => { if (g === S.gen) { try { o.giveUp(); } catch (e) { warn(e); } } }, BACK_MS);
    render();
  }
  /* נהיגה / מצב המשחק השתנו */
  function silence() { stopTalk(); S.want = false; clearTimeout(S.startT); if (S.be && S.ready) S.be.pause(); }
  function resume() {
    if (!S.cur || S.phase === 'fail' || S.phase === 'gone') return;
    if (!S.intro) { S.intro = true; talk('open', () => talkSong(wantPlay)); } else wantPlay();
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
      S.fails = 0; S.intro = false; S.phase = 'wait'; S.msg = ''; S.err = false; S.log = []; S.said = []; S.sig = ''; S.cur = null; S.order = []; S.oi = -1;
      S.view = createChoirView({ parent: o.parent(), onSkip: skip, onOff: () => o.off() });
      S.view.station(o.station());
      if (!S.data) {
        let d = null;
        try { d = await o.data(); } catch (e) { warn(e); }
        if (g !== S.gen || !S.on) return;
        setData(d);
      }
      if (!S.songs.length) { message('אין שירים בתחנה (data/radio/choir.json)', true); render(); return; }
      pickNext();
      sync();
      if (audible()) resume();
      render();
    },
    stop() {
      if (!S.on) return;
      S.on = false; S.gen++;
      clearAll(); stopTalk(); killPlayer();
      if (S.view) { S.view.destroy(); S.view = null; }
      S.phase = 'idle'; S.cur = null; S.msg = ''; S.err = false; S.docked = false; S.want = false; S.sig = '';
      o.emit('radio:choir', info(false));
    },
    /** driving — השחקן ברכב; mode — מצב הליבה ('play' / 'pause' / 'menu' / 'cutscene') */
    setEnv(driving, mode) {
      driving = !!driving; mode = mode || 'play';
      if (driving === S.driving && mode === S.mode) return;
      const was = audible(), wasPlay = S.mode === 'play';
      S.driving = driving; S.mode = mode;
      if (!S.on) return;
      const now = audible();
      if (was && !now) silence();
      else if (wasPlay && mode !== 'play' && S.ys === PLAYING) silence();   // ברגל, השחקן הפעיל בעצמו — ואז הפסקה / תפריט
      else if (!was && now && S.cur) resume();
      sync();
    },
    setDuck(on) { on = !!on; if (on === S.duck) return; S.duck = on; applyVolume(); },
    /** הלשונית הוסתרה — כמו שאר הקול של המשחק (AudioContext.suspend): השיר נעצר, וממשיך כשחוזרים */
    setHidden(h) {
      if (!S.on || !S.be || !S.ready) return;
      if (h && S.ys === PLAYING) { S.hid = true; S.be.pause(); } else if (!h && S.hid) { S.hid = false; if (S.want && audible()) S.be.play(); }
    },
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
    nowPlaying: () => (S.cur ? { station: CHOIR_ID, title: S.cur.title, kind: 'song', credit: S.cur.credit } : { station: CHOIR_ID, title: '' }),
    /** לבדיקות: המיקום והגודל של החלון והנגן */
    rect: () => (S.view ? S.view.rect() : null),
    iframe: () => !!(S.view && S.view.iframe()),
  };
}

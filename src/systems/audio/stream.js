/* ===== src/systems/audio/stream.js — שידור חי (HLS) מ"קול חי מיוזיק" (kcm.fm) — בקשת הבעלים, r8 =====
   התחנות "שירים שילדים אוהבים", "אנגלית", "אלקטרוני" (data/radio/streams.json), והגיבוי של "קלאסי" ("נעימות" — fallbackStream ב-classic_yt.json).
   - <audio> אחד, מחוץ ל-WebAudio. הדפדפן מנגן HLS בעצמו (canPlayType) — משתמשים בזה; אחרת hls.js (הגרסה הקלה, 'hls.js/light'),
     שנטען רק כשבוחרים תחנה כזאת (import() — קובץ נפרד בבנייה). שגיאה של הנגינה הישירה לפני שהשידור עלה — מנסים עם hls.js (עם 8 שנ׳ משלו),
     ונזכרים בדפדפן הזה (o.store: 'stream.nativeBad' = userAgent — בגרסה הבאה של הדפדפן מנסים שוב): כרום מדווח שהוא מנגן HLS,
     אבל השידור של קול חי מיוזיק (קטעי AAC) לא עולה בו ישירות. הנגינה הישירה "תקועה" (בלי שגיאה) 4 שנ׳ — גם hls.js (עם 8 שנ׳ משלו;
     עד סוף הביקור — ישר hls.js, ונזכרים בדפדפן רק אם hls.js אכן עלה).
   - הצלחה = currentTime מתקדם. לא עלה תוך 8 שנ׳ (חסום בסינון, אין רשת, אין CORS) או שגיאה קבועה → o.onFail(url, why):
     המערכת עוברת בשקט למלחין, והכתובת לא נוסה שוב באותו ביקור (audio/index.js). באמצע השידור: אין התקדמות 20 שנ׳ — כמו כישלון.
   - העוצמה: "עוצמה כללית" × "מוזיקה ורדיו" (o.volume — אותה עקומה כמו יוטיוב), × 0.3 בזמן דיבור, × 0.06 במבזק / פרסומת
     (duck — זרם חי אי אפשר לעצור ולהמשיך מאותה נקודה). השינוי — מעבר רך של ~0.2 שנ׳.
   - נשמע רק כשצריך (setAudible: ברכב במצב משחק, הלשונית גלויה). אחרת — ההורדה נעצרת לגמרי (hls.destroy, src ריק),
     ובחזרה — מתחברים מחדש לשידור החי. close() — יציאה מהתחנה / כיבוי הרדיו: אותו דבר, ושוכחים את הכתובת.
   - בבדיקות (?test, בלי ‎&stream=1‎) — בלי רשת: "זרם מדומה" (o.fake: 'ok' — מתקדם מיד; 'fail' — לא מתקדם אף פעם). ‎&hls=js‎ — תמיד hls.js. ===== */

const LOAD_MS = 8000, NATIVE_MS = 4000, STALL_MS = 20000, POLL_MS = 250, RAMP_MS = 220, RAMP_STEP = 30;
const DUCK_TALK = 0.05, DUCK_FLASH = 0.06;   // דיבור של משימה / שיחה: השידור החי (יכול להיות קריין) כמעט שקט — אף פעם לא שני דוברים (r3-voice)
const HLS_MIME = 'application/vnd.apple.mpegurl';
const now = () => performance.now();

/* hls.js — פעם אחת לדף, רק כשצריך (כישלון — ניסיון חדש בפעם הבאה) */
let hlsP = null;
function loadHls() {
  if (!hlsP) hlsP = import('hls.js/light').then((m) => m.default || m).catch((e) => { hlsP = null; throw e; });
  return hlsP;
}

/* "נגן" מדומה לבדיקות — אותו ממשק כמו <audio> (מה שבשימוש כאן) */
function fakeAudio(kind) {
  let pos = 0, since = 0, on = false;
  const run = () => on && kind === 'ok';
  return {
    fake: true, volume: 1, paused: true, error: null,
    get currentTime() { return pos + (run() ? (now() - since) / 1000 : 0); },
    play() { if (!on) { on = true; since = now(); this.paused = false; } return Promise.resolve(); },
    pause() { if (run()) pos += (now() - since) / 1000; on = false; this.paused = true; },
    canPlayType: () => '', removeAttribute() {}, setAttribute() {}, load() {}, remove() {}, addEventListener() {},
  };
}

/**
 * createStream(o) — o: { volume() → 0..1, onFail(url, why), onPlaying(url), warn(e), fake: null | 'ok' | 'fail', forceJs: bool, parent() → HTMLElement,
 *   store: {get(key), set(key, v)} (ctx.storage) }
 */
export function createStream(o) {
  const S = { url: null, want: false, audible: false, gen: 0, el: null, hls: null, how: '', t0: 0, ok: false, base: NaN, mv: { t: NaN, at: 0 },
    pollT: null, rampT: null, duck: 1, vol: 0, failed: '', log: [], plays: 0, gesture: null };
  const warn = (e) => { try { o.warn && o.warn(e); } catch (x) { /* */ } };
  const note = (k, x) => { S.log.push({ k, x: x || '', t: Math.round(now() / 100) / 10 }); if (S.log.length > 12) S.log.shift(); };
  const target = () => Math.max(0, Math.min(1, (+o.volume() || 0) * S.duck));
  const ua = () => (typeof navigator !== 'undefined' && navigator.userAgent) || '?';
  const nativeBad = () => { try { return !!o.store && o.store.get('stream.nativeBad') === ua(); } catch (e) { return false; } };
  const markNativeBad = () => { try { if (o.store) o.store.set('stream.nativeBad', ua()); } catch (e) { /* אחסון חסום — רק לביקור הזה */ } S.noNative = true; };

  /* ---------- העוצמה ---------- */
  function applyVolume(instant) {
    S.vol = target();
    const el = S.el; if (!el) return;
    clearInterval(S.rampT); S.rampT = null;
    if (instant || el.fake) { el.volume = S.vol; return; }
    const from = el.volume, to = S.vol, t0 = now();
    if (Math.abs(to - from) < 0.005) { el.volume = to; return; }
    S.rampT = setInterval(() => {
      if (S.el !== el) { clearInterval(S.rampT); S.rampT = null; return; }
      const k = Math.min(1, (now() - t0) / RAMP_MS);
      try { el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (e) { /* */ }
      if (k >= 1) { clearInterval(S.rampT); S.rampT = null; }
    }, RAMP_STEP);
  }

  /* ---------- הנגינה ---------- */
  function begin() {
    if (S.el || !S.url || S.failed) return;
    const g = ++S.gen;
    S.t0 = now(); S.ok = false; S.base = NaN; S.mv = { t: NaN, at: now() };
    let el;
    if (o.fake) { el = fakeAudio(o.fake); S.how = 'fake'; }
    else {
      el = document.createElement('audio');
      el.preload = 'auto'; el.hidden = true; el.className = 'tc-stream';
      el.setAttribute('aria-hidden', 'true');
      try { (o.parent ? o.parent() : document.body).appendChild(el); } catch (e) { /* בלי DOM — עדיין מנגן */ }
      el.addEventListener('error', () => { if (g === S.gen) onMediaError(g); });
      el.addEventListener('playing', () => { if (g === S.gen) poll(); });
    }
    S.el = el; S.plays++;
    applyVolume(true);
    if (o.fake) { note('fake', o.fake); play(g); }
    else if (!o.forceJs && !S.noNative && !nativeBad() && el.canPlayType(HLS_MIME)) { S.how = 'native'; note('native'); el.src = S.url; play(g); }
    else useJs(g);
    clearInterval(S.pollT);
    S.pollT = setInterval(() => { if (g === S.gen) poll(); }, POLL_MS);
  }
  function play(g) {
    const el = S.el; if (!el || g !== S.gen) return;
    let p = null;
    try { p = el.play(); } catch (e) { p = Promise.reject(e); }
    if (p && p.catch) p.catch((e) => {
      if (g !== S.gen || !e) return;
      if (e.name === 'NotAllowedError') waitGesture(g);           // עוד לא הייתה מחווה בדף — מנגנים בלחיצה / במקש הבא
      else if (e.name !== 'AbortError') note('play', e.name || String(e));
    });
  }
  function waitGesture(g) {
    if (S.gesture) return;
    const f = () => { drop(); if (g === S.gen) play(g); };
    const drop = () => { for (const t of ['pointerdown', 'keydown']) window.removeEventListener(t, f, true); S.gesture = null; };
    for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, f, true);
    S.gesture = drop;
  }
  /* hls.js: אחרי שגיאה של הנגינה הישירה, או כשהדפדפן לא מנגן HLS בעצמו */
  function useJs(g) {
    S.how = 'hls.js'; note('hls.js');
    loadHls().then((Hls) => {
      if (g !== S.gen || !S.el) return;
      if (!Hls || !Hls.isSupported()) { fail('אין MSE'); return; }
      const h = new Hls({ enableWorker: false, lowLatencyMode: false, backBufferLength: 30, maxBufferLength: 40,
        manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3 });
      S.hls = h;
      h.on(Hls.Events.ERROR, (ev, d) => { if (g === S.gen && d && d.fatal) fail('hls.js: ' + (d.details || d.type || 'error')); });
      h.on(Hls.Events.MANIFEST_PARSED, () => { if (g === S.gen) play(g); });
      h.loadSource(S.url);
      h.attachMedia(S.el);
    }).catch((e) => { if (g === S.gen) { warn(e); fail('hls.js לא נטען'); } });
  }
  /* הנגינה הישירה לא עלתה — hls.js באותו <audio>, עם 8 שנ׳ משלו */
  function nativeToJs(g, k, x) {
    const el = S.el;
    note(k, x);
    S.noNative = true;
    try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) { /* */ }
    S.t0 = now(); S.base = NaN;
    useJs(g);
  }
  function onMediaError(g) {
    const el = S.el, code = el && el.error ? el.error.code : 0;
    if (S.how === 'native' && !S.ok && !S.hls) {                 // שגיאה של הנגינה הישירה — hls.js (ובפעם הבאה בדפדפן הזה — ישר hls.js)
      markNativeBad();
      nativeToJs(g, 'native-error', String(code));
      return;
    }
    if (S.how === 'native') fail('שגיאת נגינה ' + code);
  }
  /* כל 250 מ"ש: השידור עלה (currentTime מתקדם)? 8 שנ׳ בלי — כישלון; באמצע — 20 שנ׳ בלי התקדמות */
  function poll() {
    const el = S.el; if (!el) return;
    const t = +el.currentTime || 0;
    if (!S.ok) {
      if (!el.paused) {
        if (!Number.isFinite(S.base)) S.base = t;
        else if (t - S.base > 0.2) {
          S.ok = true; S.mv = { t, at: now() }; note('playing', Math.round(now() - S.t0) + ' מ"ש');
          if (S.how === 'hls.js' && S.nativeStuck) { S.nativeStuck = false; markNativeBad(); }   // ישיר נתקע, hls.js עלה — בפעם הבאה ישר hls.js
          try { o.onPlaying && o.onPlaying(S.url); } catch (e) { warn(e); }
          return;
        }
      }
      if (S.how === 'native' && !S.hls && now() - S.t0 > NATIVE_MS) { S.nativeStuck = true; nativeToJs(S.gen, 'native-stuck', ''); return; }
      if (now() - S.t0 > LOAD_MS) fail('לא עלה תוך 8 שנ׳');
      return;
    }
    if (el.paused) { S.mv = { t, at: now() }; return; }
    if (Math.abs(t - S.mv.t) > 0.05) S.mv = { t, at: now() };
    else if (now() - S.mv.at > STALL_MS) fail('נתקע');
  }
  /* עוצרים את ההורדה לגמרי */
  function end() {
    S.gen++;
    clearInterval(S.pollT); S.pollT = null;
    clearInterval(S.rampT); S.rampT = null;
    if (S.gesture) S.gesture();
    const h = S.hls, el = S.el;
    S.hls = null; S.el = null; S.ok = false;
    if (h) { try { h.destroy(); } catch (e) { warn(e); } }
    if (el) {
      try { el.pause(); } catch (e) { /* */ }
      try { el.removeAttribute('src'); el.load(); } catch (e) { /* */ }
      try { el.remove(); } catch (e) { /* */ }
    }
  }
  function fail(why) {
    if (!S.el) return;
    const url = S.url;
    note('fail', why);
    S.failed = why;
    end();
    try { o.onFail && o.onFail(url, why); } catch (e) { warn(e); }
  }

  return {
    /** התחנה נבחרה (url) — מתחילים כשהיא נשמעת; אותה כתובת — בלי שינוי */
    open(url) {
      if (!url) { this.close(); return; }
      if (url === S.url && S.want) return;
      end();
      S.url = url; S.want = true; S.failed = ''; S.how = '';
      if (S.audible) begin();
    },
    /** יציאה מהתחנה / כיבוי: ההורדה נעצרת */
    close() { end(); S.want = false; S.url = null; S.failed = ''; S.how = ''; },
    /** ברכב במצב משחק והלשונית גלויה — מנגנים; אחרת — מנתקים (ובחזרה — מתחברים מחדש לשידור החי) */
    setAudible(on) {
      on = !!on; if (on === S.audible) return;
      S.audible = on;
      if (!S.want) return;
      if (on) begin(); else end();
    },
    /** talk — דיבור (שיחה, משימה, השדרן); flash — מבזק / פרסומת */
    setDuck(talk, flash) {
      const d = flash ? DUCK_FLASH : talk ? DUCK_TALK : 1;
      if (d === S.duck) return;
      S.duck = d; applyVolume(false);
    },
    applyVolume: () => applyVolume(false),
    /** השידור מתנגן עכשיו (התקדם, לא בהשהיה) */
    playing: () => !!(S.el && S.ok && !S.el.paused),
    get url() { return S.url; },
    state() {
      const el = S.el;
      const phase = !S.want ? 'off' : S.failed ? 'fail' : !el ? 'idle' : S.ok ? 'play' : 'load';
      return { phase, url: S.url, how: S.how, ok: S.ok, time: el ? Math.round((+el.currentTime || 0) * 10) / 10 : 0, paused: el ? !!el.paused : true,
        vol: Math.round(S.vol * 1000) / 1000, duck: S.duck, failed: S.failed, plays: S.plays, hls: !!S.hls, log: S.log.slice(-8) };
    },
  };
}

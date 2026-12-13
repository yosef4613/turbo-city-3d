/* ===== src/systems/audio/shows.js — תוכניות הרדיו המוקלטות של "קול טורבו" (סבב 3) =====
   הנתונים: data/radio/shows.json (חדשות, אירוח, פרסומות); ההקלטות: data/voices (מפתחות shows.*), דרך voices.buffer() — בלי מטמון.
   - "חדשות טורבו": מהדורה N (שני הקטעים ברצף) אחרי סוף פרק N (story:chapter {chapter: N+1}, או story_complete לפרק 6).
     המהדורה "מחכה" למאזין (ברכב, על "קול טורבו") — ואחר כך חוזרת כל ~20 דקות משחק עד הפרק הבא. ג׳ינגל לפני ואחרי.
   - אירוח: זמין מ-afterChapter שלו; משודר "חי" בשעות קבועות במשחק (10:00, 16:00, 21:00). מי שנכנס לרכב / מכוון לתחנה
     באמצע — מצטרף מהמקום שבו התוכנית נמצאת (radio.program). שני הקטעים ברצף, ג׳ינגל לפני ואחרי.
   - פרסומות: בין שירים, אחת ל-2–3 שירים, בלי חזרה מיידית (שקית מעורבבת). ההקלטה הבאה נטענת מראש.
     takeAd — אותה שקית לתחנות האחרות (flash.js): הפרסומת המוכנה עוברת לשם, והבאה נטענת (סבב אחד לכל התחנות).
   - אין הקלטה לקטע כלשהו — לא משדרים את התוכנית (בלי "קול משחק" לתוכניות ארוכות).
   - קלאסי ושמחה — רק מוזיקה וג׳ינגל (כאן מחזירים null לכל תחנה שאינה kol_turbo).
   - r8 — "קול טורבו" במצב פודקאסטים (o.director() — kolturbo.js מנהל את התחנה): לא משדרים "חי" בעצמנו — המהדורה שהגיעה זמנה
     ותוכנית האירוח של השעה (talkDue) מחכות להפסקה הבאה של המנהל (takeDue). מהדורה שהמבזק כבר השמיע — newsAired.
     אירוח במצב הזה — לכל היותר פעם ב-40 דק׳ משחק (TALK_GAP_POD), כדי שהפודקאסטים יישארו העיקר (4 תוכניות אירוח, 3 שעות ביום משחק של 24 דק׳). ===== */

const SID = 'kol_turbo', SLOTS = [10, 16, 21], NEWS_EVERY = 20 * 60, AD_EVERY = [2, 3], TALK_GAP_POD = 40 * 60;

export function createShows(o) {
  // o: { voices, ac() → AudioContext|null, radio() → radio|null, emit, listening() → bool, onError }
  const D = { news: [], talks: [], ads: [] };
  const S = { done: 0, newsN: 0, newsDue: false, playT: 0, lastNewsT: -1e9, aired: {}, adBag: [], lastAd: null, songs: 0, adNext: 2, talkDue: null, lastTalkT: -1e9 };
  const directed = () => !!(o.director && o.director());
  let live = null, loading = null, adReady = null, adLoading = false, forceAd = false;
  const log = [];

  function setData(d) {
    if (!d) return;
    D.news = (d.news || []).slice().sort((a, b) => a.afterChapter - b.afterChapter);
    D.talks = d.talks || [];
    D.ads = (d.ads || []).map((a) => ({ ...a, title: 'פרסומת · ' + ((/"([^"]+)"/.exec(a.text || (a.turns || []).map((t) => t.text).join(' ')) || [])[1] || a.brandId) }));
  }
  // מהדורת חדשות (afterChapter): הכותרות (הקטע הראשון) חייבות להיות מוקלטות; קטע שעוד לא הוקלט מחדש (טקסט שהשתנה) — מדלגים עליו
  const keys = (show) => (show.segments ? show.segments.map((s) => s.key).filter((k, i) => show.afterChapter == null || i === 0 || o.voices.isRecorded(k)) : [show.key]);
  const recorded = (show) => keys(show).every((k) => o.voices.isRecorded(k));
  const now = () => { const ac = o.ac(); return ac ? ac.currentTime : 0; };
  const note = (k, x) => { log.push({ k, id: x, t: Math.round(now() * 10) / 10 }); if (log.length > 30) log.shift(); };

  function gainOf(buf) {
    const d = buf.getChannelData(0); let s = 0, n = 0, loud = 0;
    for (let i = 0; i < d.length; i += 11) { const q = d[i] * d[i]; s += q; n++; if (q > 1e-4) loud++; }
    const r = Math.sqrt(s / Math.max(1, loud || n));          // ממוצע על הדיבור עצמו, בלי השקטים
    return r > 1e-4 ? Math.max(0.4, Math.min(3, 0.14 / r)) : 1;
  }

  /* ---------- פרקים ושעות ---------- */
  function chapterDone(n, quiet) {
    n = Math.min(6, +n || 0);
    if (n <= S.done) return false;
    S.done = n;
    const ed = D.news.filter((x) => x.afterChapter <= n).pop();
    if (ed && ed.afterChapter === n) { S.newsN = n; if (!quiet) { S.newsDue = true; S.lastNewsT = -1e9; } }
    return true;
  }
  function hour(h) {
    if (!SLOTS.includes(+h) || live || loading) return false;
    const av = D.talks.filter((t) => t.afterChapter <= S.done && recorded(t));
    if (!av.length) return false;
    av.sort((a, b) => (S.aired[a.id] || 0) - (S.aired[b.id] || 0) || b.afterChapter - a.afterChapter);
    if (directed()) {                                             // מצב פודקאסטים — בהפסקה הבאה של המנהל (ולא יותר מפעם ב-40 דק׳)
      if (S.playT - S.lastTalkT < TALK_GAP_POD) { note('gap', av[0].id); return false; }
      S.talkDue = av[0].id; note('due', av[0].id); return true;
    }
    start(av[0], now(), 'talk');
    return true;
  }
  /* זמן משחק (רק במצב play) — החזרה של המהדורה כל ~20 דקות */
  function update(dt) {
    S.playT += dt;
    if (S.newsN && !S.newsDue && !live && S.playT - S.lastNewsT >= NEWS_EVERY) S.newsDue = true;
  }

  /* ---------- שידור חי ---------- */
  function start(show, T0, kind) {
    if (!o.ac() || !recorded(show)) { note('skip', show.id); return false; }
    const ks = keys(show);
    loading = show.id;
    Promise.all(ks.map((k) => o.voices.buffer(k))).then((bufs) => {
      loading = null;
      if (bufs.some((b) => !b)) { note('skip', show.id); return; }
      const title = show.title || '';
      const parts = [{ kind: 'jingle', title, show: show.id }]
        .concat(bufs.map((b) => ({ kind: 'voice', buf: b, gain: gainOf(b), title, show: show.id })), [{ kind: 'jingle', title, show: show.id }]);
      const jl = o.radio() ? o.radio().jingleLen(SID) : 3.4;
      const dur = parts.reduce((s, p) => s + (p.kind === 'jingle' ? jl : p.buf.duration), 0);
      live = { show, kind, parts, T0: Math.min(T0, now()), dur, title };
      S.aired[show.id] = (S.aired[show.id] || 0) + 1;
      if (kind === 'news') { S.newsDue = false; S.lastNewsT = S.playT; }
      note('live', show.id);
      o.emit('radio:ticker', { text: 'קול טורבו · עכשיו: ' + title, station: SID, kind: 'show', show: show.id });
      const r = o.radio(); if (r && o.listening()) r.cue(SID, parts, now() - live.T0);
    }, (e) => { loading = null; o.onError && o.onError(e); });
    return true;
  }
  function tick() {
    if (live && now() > live.T0 + live.dur + 1) { note('end', live.show.id); live = null; }
    if (!live && !loading && S.newsDue && o.listening() && !directed()) {
      const ed = D.news.find((x) => x.afterChapter === S.newsN);
      if (ed && recorded(ed)) start(ed, now() + 0.5, 'news'); else S.newsDue = false;
    }
    if (!adReady && !adLoading && o.ac()) preloadAd();
  }

  /* ---------- פרסומות ---------- */
  function preloadAd() {
    // growth: [מ-, עד] — פרסומת של מוסך טורבו לשלב מסוים (גדלה עם המוסך); בלי — תמיד
    const st = o.growth ? +o.growth() || 1 : 1;
    const pool = D.ads.filter((a) => recorded(a) && (!a.growth || (st >= a.growth[0] && st <= a.growth[1]))); if (!pool.length) return;
    if (!S.adBag.length) { S.adBag = pool.map((a) => a.id); for (let i = S.adBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [S.adBag[i], S.adBag[j]] = [S.adBag[j], S.adBag[i]]; } }
    if (S.adBag[0] === S.lastAd && S.adBag.length > 1) S.adBag.push(S.adBag.shift());
    const ad = D.ads.find((a) => a.id === S.adBag.shift()); if (!ad) return;
    if (ad.growth && !(st >= ad.growth[0] && st <= ad.growth[1])) return; // השלב השתנה מאז שהשקית עורבבה
    adLoading = true;
    o.voices.buffer(ad.key).then((b) => { adLoading = false; if (b) adReady = { ad, buf: b, gain: gainOf(b) }; }, () => { adLoading = false; });
  }
  /* הרדיו שואל אחרי כל שיר: פרסומת עכשיו? */
  function breakItem(sid) {
    if (sid !== SID || live || loading) return null;
    S.songs++;
    if (!adReady || (!forceAd && S.songs < S.adNext)) return null;
    forceAd = false; S.songs = 0; S.adNext = AD_EVERY[0] + Math.floor(Math.random() * (AD_EVERY[1] - AD_EVERY[0] + 1));
    const r = adReady; adReady = null; S.lastAd = r.ad.id; S.aired[r.ad.id] = (S.aired[r.ad.id] || 0) + 1;
    note('ad', r.ad.id);
    return { kind: 'voice', buf: r.buf, gain: r.gain, title: r.ad.title, ad: r.ad.id };
  }
  /* פרסומת ארוכה לתחנה אחרת (מבזק הפרסומות, flash.js) — המוכנה מהשקית המשותפת; null — עוד לא נטענה / אין מוקלטות */
  function takeAd() {
    if (!adReady) return null;
    const r = adReady; adReady = null; S.lastAd = r.ad.id; S.aired[r.ad.id] = (S.aired[r.ad.id] || 0) + 1;
    note('ad:x', r.ad.id);
    return { id: r.ad.id, key: r.ad.key, text: r.ad.text || '', title: r.ad.title, buf: r.buf, gain: r.gain, char: 'mordechai' };
  }
  /* מצב פודקאסטים (kolturbo.js): מה שהגיע זמנו — המהדורה (אם כל הקטעים מוקלטים), ואחריה תוכנית האירוח של השעה */
  function takeDue() {
    if (S.newsDue) {
      const ed = D.news.find((x) => x.afterChapter === S.newsN);
      if (ed && recorded(ed)) { S.newsDue = false; S.lastNewsT = S.playT; S.aired[ed.id] = (S.aired[ed.id] || 0) + 1; note('take', ed.id); return { show: ed, kind: 'news' }; }
      S.newsDue = false;
    }
    if (S.talkDue) {
      const t = D.talks.find((x) => x.id === S.talkDue); S.talkDue = null;
      if (t && recorded(t)) { S.aired[t.id] = (S.aired[t.id] || 0) + 1; S.lastTalkT = S.playT; note('take', t.id); return { show: t, kind: 'talk' }; }
    }
    return null;
  }
  /* המהדורה כבר שודרה במבזק (סוף פרק) — לא חוזרים עליה עכשיו */
  function newsAired() { if (S.newsDue) { S.newsDue = false; S.lastNewsT = S.playT; } }
  /* הרדיו מתחיל סשן (כניסה לרכב, כוונון לתחנה): תוכנית חיה באמצע? */
  function program(sid) {
    if (sid !== SID || !live) return null;
    const off = now() - live.T0;
    if (off > live.dur - 1.5) return null;
    note('join', live.show.id);
    return { parts: live.parts, offset: Math.max(0, off) };
  }

  return {
    setData, chapterDone, hour, update, tick, breakItem, program, takeAd, takeDue, newsAired,
    get done() { return S.done; },
    live: () => (live ? { id: live.show.id, kind: live.kind, title: live.title, at: Math.round((now() - live.T0) * 10) / 10, dur: Math.round(live.dur) } : null),
    /* לבדיקה (?test=audio) בלבד */
    test: { forceAd() { forceAd = true; }, stopLive() { live = null; const r = o.radio(); if (r && o.listening()) r.cue(SID, [], 0); }, ready: () => !!adReady },
    save: () => ({ done: S.done, newsN: S.newsN, newsDue: S.newsDue, aired: S.aired, sinceNews: Math.round(S.playT - S.lastNewsT) }),
    load(s) {
      if (!s || typeof s !== 'object') return;
      S.done = +s.done || 0; S.newsN = +s.newsN || 0; S.newsDue = !!s.newsDue; S.aired = s.aired && typeof s.aired === 'object' ? { ...s.aired } : {};
      S.playT = 0; S.lastNewsT = -(Math.min(NEWS_EVERY, +s.sinceNews || 0));
    },
    state: () => ({ done: S.done, newsN: S.newsN, newsDue: S.newsDue, talkDue: S.talkDue, live: live ? live.show.id : null, loading, adReady: adReady ? adReady.ad.id : null, songs: S.songs, adNext: S.adNext, log: log.slice(-12) }),
  };
}

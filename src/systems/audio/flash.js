/* ===== src/systems/audio/flash.js — "מבזק": עדכוני החדשות של המשחק בכל התחנות (בקשת הבעלים, r8) =====
   - כל אירוע חדשות במשחק (audio/index.js: news(cat, urgent) — פרק, מירוץ, משטרה, פעלול, מזג אוויר, בוקר / ערב / לילה, חדשות העיר;
     לא פרסומות ולא מעברים) → בתחנה הנוכחית מרדכי מתפרץ: פתיחה (breakin) ← שורת החדשות של "קול טורבו" (host.pick — אותה קטגוריה,
     שורה מוקלטת; כמה עדכונים מהתור — ברצף) ← חזרה (back), ואז המוזיקה ממשיכה.
     רדיו לולי — breakin / back מ-lollie.json (מרדכי ← שמואל); שאר התחנות — data/radio/flash.json (מרדכי).
   - סוף פרק: מהדורת "חדשות טורבו" המלאה (shows.json, news_N) — פעם אחת, בתחנה שבה השחקן נמצא (אם כל הקטעים מוקלטים; אחרת — שורת החדשות).
   - בזמן המבזק המוזיקה יורדת ברכות וממשיכה מתחתיו (סבב 4: לא נעלמת ולא נעצרת) — בכל התחנות, גם באמצע שיר יוטיוב (o.hold).
     "קול טורבו" — בלי שינוי (השדרן שלה משמיע את החדשות); רדיו כבוי — אין מבזק.
   - הקצב: דחוף — מיד (גם באמצע שיר); לא דחוף — לתור (עד 3, הישן נזרק; אותה קטגוריה — רק האחרון), ומשודר בהפסקה הטבעית הבאה:
     ביוטיוב — בין שירים (atBreak, בלי לעצור שיר באמצע); בתחנות המלחין — לכל היותר פעם ב-4 דק׳. תמיד: לא יותר ממבזק אחד ב-90 שנ׳ (מסוף הקודם);
     בשיחה / משימה מדברת — מחכים (גם שיחה שמתחילה באמצע המבזק: voices מחזיק את השורה וממשיך אותה אחרי השיחה). תוקף: דחוף — 2 דק׳, לא דחוף — 10 דק׳, המהדורה — 10 דק׳ משחק.
   - רק שורות מוקלטות: פתיחה / חזרה לא מוקלטת — מדלגים עליה; שורת חדשות לא מוקלטת — אין מבזק בכלל.
   - פרסומות (בקשת הבעלים): גם בתחנות האחרות — אותו סבב כמו ב"קול טורבו": הפרסומות הארוכות (shows.json ads — o.adLong, מהשקית של shows.js)
     ושורות radio.ads.* של מרדכי (o.adShort — הסבב של host.js), לסירוגין; רק מוקלטות. ביוטיוב — פרסומת אחת בין שירים, כל 2–3 שירים;
     במוזיקה רציפה (המלחין) — duck לפרסומת אחת כל ~10 דק׳ האזנה. לא צמוד למבזק חדשות: לפחות 2 דק׳ ביניהם (לשני הכיוונים).
   - הזמן — שניות סימולציה (o.now: ctx.clock.t) — בהפסקה הזמן עומד. ===== */

const GAP = 90, CASUAL_EVERY = 240, URGENT_TTL = 180, CASUAL_TTL = 600, ED_TTL = 600, CALL_WAIT = 60, QMAX = 3;
const AD_GAP = 120, AD_SONGS = [2, 3], AD_EVERY = [540, 660];   // פרסומת: 2 דק׳ ממבזק; ביוטיוב — כל 2–3 שירים; במלחין — כל ~10 דק׳ האזנה
const rnd = (a, b) => a + Math.random() * (b - a);
const readTime = (t) => 0.9 + String(t || '').length * 0.06;

/**
 * createFlash(o) — o: { now() → שניות משחק, station() → id, kind(id) → 'turbo' | 'composer' | 'yt' | null, ready() → אפשר להתפרץ עכשיו (באמצע שיר),
 *   listening() → התחנה נשמעת (ברכב, במצב משחק), busy() → שיחה / משימה מדברת, lines() → {breakin[], back[]}, recorded(id),
 *   newsLine(cat) → {key, text, char} | null (מוקלטת), edition(n) → {keys[], texts[], title} | null, buffer(key) → Promise<AudioBuffer|null>,
 *   say({lineId, text, char, buf, ad, title}) → voiceId, stopVoice(id), hold(on, why: 'news' | 'ad'), emit(type, payload),
 *   adLong() → {id, key, text, title, buf} | null (לוקח את הפרסומת הארוכה הבאה מהסבב), adShort() → {key, text, char} | null (השורה הבאה בסבב) }
 */
export function createFlash(o) {
  const S = { q: [], cur: null, lastT: -1e9, lastNews: -1e9, lastAd: -1e9, lastCasual: -1e9, last: {}, n: 0, log: [],
    ads: 0, songs: 0, adNext: AD_SONGS[0] + Math.floor(Math.random() * 2), heard: 0, adHeard: 0, adEvery: rnd(...AD_EVERY), adLong: Math.random() < 0.5, tickT: null };
  const note = (k, x) => { S.log.push({ k, x, t: Math.round(o.now()) }); if (S.log.length > 16) S.log.shift(); };
  const eligible = (id) => { const k = o.kind(id); return k === 'composer' || k === 'yt'; };
  const ttl = (p) => (p.ed ? ED_TTL : p.urgent ? URGENT_TTL : CASUAL_TTL);

  /* שורה מוקלטת אקראית מהרשימה, לא אותה פעמיים ברצף */
  function pickRec(kind, L) {
    const R = (L || []).filter((id) => id && o.recorded(id));
    if (!R.length) return null;
    let id = R[Math.floor(Math.random() * R.length)];
    if (R.length > 1 && id === S.last[kind]) id = R[(R.indexOf(id) + 1) % R.length];
    S.last[kind] = id;
    return id;
  }

  /** אירוע חדשות (ed — מספר הפרק שנגמר עכשיו: המהדורה המלאה) */
  function news(cat, urgent, ed) {
    if (!eligible(o.station())) return false;                    // "קול טורבו" — השדרן שלה; כבוי — אין מבזק
    const E = ed ? o.edition(ed) : null;
    if (!E && !o.newsLine(cat)) return false;                     // אין שורת חדשות מוקלטת — לא מתפרצים
    const p = { cat, urgent: !!(urgent || E), ed: E, t0: o.now(), bufs: null, loaded: !E };
    S.q = S.q.filter((x) => x.cat !== cat || x.ed);               // אותה קטגוריה — רק העדכון האחרון
    S.q.push(p);
    while (S.q.length > QMAX) { const i = S.q.findIndex((x) => !x.urgent); S.q.splice(i >= 0 ? i : 0, 1); }
    note('news', cat + (p.urgent ? '!' : ''));
    if (E) {                                                      // הקטעים הארוכים נטענים מראש (בלי מטמון), בזמן שמחכים
      Promise.all(E.keys.map((k) => Promise.resolve().then(() => o.buffer(k)).catch(() => null)))
        .then((b) => { p.bufs = b.every(Boolean) ? b : null; p.loaded = true; });
    }
    return true;
  }

  /* מה לשדר עכשיו: atBreak — הפסקה טבעית בתחנת יוטיוב (בין שירים) */
  function due(atBreak) {
    const t = o.now();
    S.q = S.q.filter((p) => t - p.t0 <= ttl(p) || (note('late', p.cat), false));
    if (!S.q.length) return null;
    if (!eligible(o.station())) { note('drop', S.q.map((p) => p.cat).join(',')); S.q = []; return null; }   // עבר ל"קול טורבו" / כיבה
    if (S.cur || t - S.lastNews < GAP || t - S.lastAd < AD_GAP || o.busy() || !o.listening()) return null;   // 90 שנ׳ ממבזק, 2 דק׳ מפרסומת
    if (atBreak) { const all = S.q.filter((p) => p.loaded); return all.length ? all : null; }   // בין שירים — כל התור ברצף
    if (!o.ready()) return null;
    const urg = S.q.filter((p) => p.urgent && p.loaded);
    if (urg.length) return urg;                                   // דחוף — מיד, גם באמצע שיר
    const cas = S.q.filter((p) => !p.urgent);
    if (cas.length && o.kind(o.station()) === 'composer' && t - S.lastCasual >= CASUAL_EVERY) return cas;   // המלחין — פעם ב-4 דק׳
    return null;
  }
  /* פרסומת עכשיו? ביוטיוב — רק בהפסקה (atBreak), כל 2–3 שירים; במלחין — כל ~10 דק׳ האזנה, כשהמוזיקה מתנגנת */
  function adDue(atBreak) {
    const t = o.now(), k = o.kind(o.station());
    if (S.cur || t - S.lastNews < AD_GAP || t - S.lastAd < GAP || o.busy() || !o.listening()) return false;
    if (atBreak) return k === 'yt' && S.songs >= S.adNext;
    return k === 'composer' && S.heard - S.adHeard >= S.adEvery && o.ready();
  }
  function tick() {
    const t = o.now(), dt = S.tickT == null ? 0 : Math.max(0, Math.min(1, t - S.tickT)); S.tickT = t;
    if (S.cur) { run(t); return; }
    if (dt && o.kind(o.station()) === 'composer' && o.ready()) S.heard += dt;   // זמן האזנה למוזיקה רציפה (לא בזמן מבזק)
    const items = due(false);
    if (items) fire(items);
    else if (adDue(false)) fireAd();
  }
  /** הפסקה טבעית בתחנת יוטיוב (שיר נגמר, לפני הבא): true — מבזק / פרסומת התחילו עכשיו (התחנה ממשיכה אחריהם, hold(false)) */
  function atBreak() {
    if (S.cur) return false;
    S.songs++;
    const items = due(true);
    if (items && fire(items)) return true;
    return adDue(true) && fireAd();
  }
  /* הפרסומת הבאה: ארוכה / קצרה לסירוגין (מה שיש — אם אין מהסוג שבתור) */
  function fireAd() {
    let ad = null;
    try { ad = S.adLong ? (o.adLong && o.adLong()) || (o.adShort && o.adShort()) : (o.adShort && o.adShort()) || (o.adLong && o.adLong()); } catch (e) { ad = null; }
    if (!ad) return false;
    const long = !!ad.buf, sid = o.station();
    S.adLong = !long;
    S.songs = 0; S.adNext = AD_SONGS[0] + Math.floor(Math.random() * (AD_SONGS[1] - AD_SONGS[0] + 1));
    S.adHeard = S.heard; S.adEvery = rnd(...AD_EVERY);
    const st = { id: ad.key, text: ad.text || '', char: ad.char || 'mordechai', buf: ad.buf || null, ad: true, title: ad.title || '' };
    S.cur = { kind: 'ad', cats: 'ad', sid, steps: [st], i: -1, voice: null, started: 0, dur: 0, until: 0, wait0: 0 };
    S.ads++; note('ad', ad.id || ad.key);
    o.hold(true, 'ad');
    o.emit('radio:flash', { on: true, kind: 'ad', station: sid, cat: 'ad', ad: ad.id || ad.key, title: ad.title || '', steps: [ad.key] });
    step();
    return true;
  }

  function fire(items) {
    const t = o.now();
    S.q = S.q.filter((p) => !items.includes(p));
    const body = [];
    for (const p of items) {
      if (p.ed && p.bufs) body.push(...p.ed.keys.map((k, i) => ({ id: k, text: p.ed.texts[i] || '', char: 'mordechai', buf: p.bufs[i], news: true })));
      else { const nl = o.newsLine(p.cat); if (nl) body.push({ id: nl.key, text: nl.text, char: nl.char, news: true }); }
    }
    const cats = items.map((p) => p.cat).join(',');
    if (!body.length) { note('drop:line', cats); return false; }
    const L = o.lines() || {}, steps = [];
    const bi = pickRec('breakin', L.breakin), bk = pickRec('back', L.back);
    if (bi) steps.push({ id: bi, kind: 'breakin' });
    steps.push(...body);
    if (bk) steps.push({ id: bk, kind: 'back' });
    const sid = o.station(), ed = items.find((p) => p.ed && p.bufs);
    S.cur = { kind: 'news', cats, sid, steps, i: -1, voice: null, started: 0, dur: 0, until: 0, wait0: 0 };
    if (items.some((p) => !p.urgent)) S.lastCasual = t;
    S.n++; note('fire', cats + (ed ? ':ed' : ''));
    o.hold(true, 'news');
    o.emit('radio:flash', { on: true, kind: 'news', station: sid, cat: cats, edition: ed ? ed.ed.title : null, steps: steps.map((s) => s.id) });
    step();
    return true;
  }
  function step() {
    const c = S.cur; if (!c) return;
    c.i++;
    if (c.i >= c.steps.length) { end('done'); return; }
    const s = c.steps[c.i];
    let v = null;
    try { v = o.say({ lineId: s.id, text: s.text, char: s.char, buf: s.buf || null, ad: !!s.ad, title: s.title || '' }); } catch (e) { v = null; }
    if (!v) { step(); return; }
    c.voice = v; c.started = 0; c.wait0 = o.now();
    c.dur = s.buf ? s.buf.duration : readTime(s.text);
    c.until = o.now() + 2.5 + c.dur * 1.4 + 1.5;                // הקלטה נטענת עד 2.5 שנ׳; voiceStart מעדכן לפי האורך האמיתי
  }
  function end(why, moved) {   // moved — התחנה התחלפה: הקול יורד תוך 0.6 שנ׳, כדי שהתחנה החדשה תישמע
    const c = S.cur; if (!c) return;
    S.cur = null; S.lastT = o.now(); note(why, c.cats);
    if (c.kind === 'ad') S.lastAd = S.lastT; else S.lastNews = S.lastT;
    if (c.voice) { const v = c.voice; c.voice = null; try { o.stopVoice(v, moved ? 'switch' : undefined); } catch (e) { /* */ } }
    o.hold(false, c.kind);
    o.emit('radio:flash', { on: false, kind: c.kind, station: c.sid, cat: c.cats, why });
  }
  /* בזמן המבזק: התחנה התחלפה / יצא מהרכב / הפסקה — מפסיקים (בלי לחזור על המבזק); דיבור שלא התחיל בגלל שיחה — מחכים עד דקה */
  function run(t) {
    const c = S.cur;
    if (o.station() !== c.sid || !o.listening()) { end('abort', o.station() !== c.sid); return; }
    if (c.voice && t > c.until) {
      if (o.alive ? o.alive(c.voice) : !c.started && o.busy() && t - c.wait0 < CALL_WAIT) { c.until = t + 1; return; }
      const v = c.voice; c.voice = null; try { o.stopVoice(v); } catch (e) { /* */ }
      step();
    }
  }

  return {
    news, tick, atBreak,
    voiceStart(id, dur) { const c = S.cur; if (c && id && id === c.voice && dur > 0) { c.started = o.now(); c.dur = dur; c.until = c.started + dur + 1.5; } },
    voiceEnd(id) {
      const c = S.cur; if (!c || !id || id !== c.voice) return;
      c.voice = null;
      const s = c.steps[c.i];
      // שיחה נכנסת קטעה את שורת החדשות באמצע — אומרים אותה שוב אחרי השיחה (פעם אחת)
      if (s && (s.news || s.ad) && !s.again && c.started && o.busy() && o.now() - c.started < c.dur - 0.5) { s.again = true; c.i--; }
      step();
    },
    /** מעבר תחנה — המבזק הנוכחי נגמר (התחנה החדשה לא "ממשיכה" אותו; התור נשאר — אם התחנה החדשה מתאימה) */
    abort() { if (S.cur) end('abort', true); },
    get active() { return !!S.cur; },
    state: () => ({ active: !!S.cur, kind: S.cur ? S.cur.kind : null, station: S.cur ? S.cur.sid : null, step: S.cur ? S.cur.steps[S.cur.i] && S.cur.steps[S.cur.i].id : null,
      queue: S.q.map((p) => ({ cat: p.cat, urgent: p.urgent, ed: !!p.ed })), pending: S.q.length ? { cat: S.q[S.q.length - 1].cat, urgent: S.q[S.q.length - 1].urgent, ed: !!S.q[S.q.length - 1].ed } : null,
      count: S.n, lastT: S.lastT, lastCasual: S.lastCasual, log: S.log.slice(-8),
      ads: { count: S.ads, songs: S.songs, adNext: S.adNext, heard: Math.round(S.heard), nextIn: Math.max(0, Math.round(S.adEvery - (S.heard - S.adHeard))), lastT: S.lastAd } }),
  };
}

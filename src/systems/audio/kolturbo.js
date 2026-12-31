/* ===== src/systems/audio/kolturbo.js — "קול טורבו" כתחנת פודקאסטים, ומרדכי במרכז (בקשת הבעלים, r8) =====
   בקשות הבעלים: "פודקסטים בקול טורבו. ובקול טורבו רק מדי פעם, בין פודקסט לפודקסט, שיר של בני פרידמן או שמחה פרידמן או אבי אילסון שפתוח",
   ו"גם מרדכי צריך להשאר די ראשי".
   הסבב (המנהל של התחנה — "הפסקה" בין כל שני פריטים):
   1. בהפסקה — קודם המבזק / הפרסומת (o.atBreak — מופע flash.js משלה: אותם כללים כמו בשאר התחנות: 90 שנ׳ בין מבזקים, 2 דק׳ בין מבזק
      לפרסומת, פרסומת כל 2–3 הפסקות — ארוכה / קצרה של מרדכי לסירוגין, מהשקית המשותפת).
   2. הפריט הבא: מהדורת "חדשות טורבו" / תוכנית האירוח של השעה (o.takeDue — shows.js) ← בין פודקאסט לפודקאסט: שיר מיוטיוב
      בערך פעם ב-2–3 מעברים (SONG_EVERY), או פינה ("ריבי מסדרת לכם את היום" / "הפינה של שמואל") פעם ב-3–4 ← הפודקאסט הבא.
   3. מרדכי מגשר (שורות מוקלטות בלבד, mordechai.json — לא ממציאים): בכניסה לתחנה — פתיחה (show_open); לפני פודקאסט — חדשות העיר, תנועה,
      מזג אוויר, ספורט, בוקר / ערב / לילה (בלי שורות שמדברות על "השיר"); לפני שיר — שורת "השיר הבא" (song_transition נבחרות),
      אחרי שהשיר עבר את הבדיקה (ההקדמה של choir.js).
   - הפודקאסטים: סבב בלי חזרות עד שכולם נשמעו (שמור ב-localStorage — tc3d.radio.kt, וגם בשמירת המשחק). בחירה לפי משקל:
     פודקאסט שמרדכי מגיש (host: 'mordechai', או בלי host — ברירת המחדל) — פי 2 (MORD_W), ו-weight מהנתונים (ברירת מחדל 1; פחות מ-1 —
     לפעמים מדלגים עליו בסבב, למשל פינות "אסתי מהשטח" — 0.5). בפינות — weight בלבד.
     רק מה שמוקלט (o.rec) ושנפתח בסיפור (afterChapter); בלי הקלטות — "קול טורבו" הישנה (מוזיקה של המלחין, מרדכי, פרסומות) — mode 'legacy'.
     מאגר קטן: פודקאסט לא חוזר לפני 15 דק׳ האזנה (REPEAT_GAP) — בינתיים מוזיקה ("legacy"), וחוזרים לפודקאסטים בתחילת השיר הבא.
   - השיר: מופע חדש של choir.js לכל שיר (o.makeChoir — אותו נגן גלוי, בדיקה מושתקת, זיכרון החסומים tc3d.yt.*). שיר חסום / יוטיוב לא עלה —
     ממשיכים מיד לפודקאסט הבא, בלי הודעה. הבחירה: קודם שירים פתוחים (nfOpen / שכבר עברו); כל שיר שלישי — שיר שעוד לא נבדק
     (netube קודם); כולם חסומים — אין שירים.
   - מבזק דחוף באמצע פודקאסט: הפודקאסט נעצר (seq.pause), מרדכי — "סליחה על ההפרעה" / "רגע אחד, עוצרים הכול" ← החדשות ←
     "תודה שהקשבתם. ממשיכים בשידור", והפודקאסט ממשיך מאותה נקודה (שנייה אחורה). באמצע שיר — השיר נעצר וממשיך (choir.hold).
   - יציאה מהרכב / תחנה אחרת / הפסקה — הפודקאסט נעצר וממשיך מאותה נקודה כשחוזרים; שיר שנעזב — נגמר.
   - הזמן: "זמן האזנה" (P.listen — שניות שבהן התחנה נשמעת), לא שעון אמיתי. ===== */
import { createSeq } from './seq.js';

export const SID = 'kol_turbo';
const SONG_EVERY = [2, 3], SEG_EVERY = [3, 4], EXPLORE_EVERY = 3, REPEAT_GAP = 15 * 60, YT_DOWN = 10 * 60, MORD_W = 2;
const POD_LINE = 2 / 3, SEG_LINE = 0.5, KEEP_EVERY = 10, LOG_MAX = 40;
/* מרדכי לפני פודקאסט: סבב קטגוריות (weather — לפי מזג האוויר; time — בוקר / ערב / לילה, פעם אחת לכל חלק של היום) */
const ROT = ['city_news', 'traffic', 'weather', 'city_news', 'sports', 'time'];
/* "השיר הבא" — רק שורות song_transition שמתאימות לשיר מיוטיוב אחרי פודקאסט (בלי "זה היה שיר", בלי "המוזיקה כאן נכתבת בזמן אמת") */
export const SONG_INTRO = ['radio.song_transition.02', 'radio.song_transition.03', 'radio.song_transition.06', 'radio.song_transition.07',
  'radio.song_transition.10', 'radio.song_transition.12', 'radio.song_transition.13', 'radio.song_transition.14'];
/* מבזק באמצע פודקאסט: פתיחה וחזרה שמתאימות לשיחה (לא "עוצרים את המוזיקה" / "חוזרים לשיר") */
export const KT_BREAKIN = ['radio.flash.breakin.02', 'radio.flash.breakin.03'];
export const KT_BACK = ['radio.flash.back.02'];

const rndIn = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
const textOf = (s) => (s.text ? String(s.text) : (s.turns || []).map((t) => t.text || '').join(' '));
/* המגיש: host בנתונים (ברירת מחדל — מרדכי); פודקאסט שמרדכי מגיש — העדפה מתונה (MORD_W) */
const hostOf = (show) => (typeof show.host === 'string' && show.host ? show.host : 'mordechai');
const withMord = (show) => hostOf(show) === 'mordechai';
const dataW = (x) => (Number.isFinite(+x.weight) && +x.weight >= 0 ? +x.weight : 1);
/* בחירה לפי משקל (Efraimidis–Spirakis): המפתח u^(1/w) — הגבוה זוכה */
function pickW(list, w) {
  let best = null, bk = -1;
  for (const x of list) { const wx = Math.max(1e-6, w(x)); const k = Math.pow(Math.random(), 1 / wx); if (k > bk) { bk = k; best = x; } }
  return best;
}
const splitTitle = (t) => { const m = /^([^:]{2,40}):\s*(.+)$/.exec(String(t || '')); return m ? { series: m[1].trim(), episode: m[2].trim() } : { series: '', episode: String(t || '') }; };

/**
 * createKolTurbo(o) — o: { storage {get,set}, listening() → התחנה נשמעת (קול טורבו, ברכב, במצב משחק), audio() → יש הקשר שמע פועל,
 *   canPlay() → אפשר לנגן (שמע, או "שקט" בבדיקות), now(audio) → שניות, rec(key) → מוקלט, buffer(key) → Promise<AudioBuffer|null>,
 *   say({lineId, text, char, buf, offset, duration, show}) → voiceId, stopVoice(id), busy() → שיחה / משימה מדברת, chapter() → פרקים שנגמרו,
 *   draw(cat, ok) → שורה של מרדכי {key, text, char} (host.js), musicy(key) → השורה מדברת על שיר / מוזיקה, tod(), weather(),
 *   takeDue() → {show, kind: 'news'|'talk'} | null (shows.js), atBreak() → מבזק / פרסומת התחילו (flash.js), flash() → מצב המבזק,
 *   makeChoir(song, intro, hooks) → מופע choir.js לשיר אחד, memo {blocked(id), good(id)}, charName(id), est(part) → שניות (בלי שמע),
 *   emit(type, payload), sync() → השתיקה של המלחין השתנתה }
 */
export function createKolTurbo(o) {
  const D = { pods: [], segs: [], songs: [] };
  const P0 = () => ({ heard: [], last: null, lastAt: {}, listen: 0, segHeard: [], segLast: null, songHeard: [], lastSong: null, songN: 0,
    gSong: 0, gSeg: 0, songNext: rndIn(SONG_EVERY), segNext: rndIn(SEG_EVERY), rot: 0, intro: 0, cur: null, played: 0, mins: {} });
  let P = P0();
  const R = { mode: null, phase: 'idle', item: null, trk: null, B: null, held: false, heldWhy: '', lastKind: null, opened: false, wasL: false,
    muted: false, want: false, ytDownAt: -1e9, keepAt: 0, lastTime: null, log: [], stamp: 0 };
  const note = (k, x) => { R.log.push({ k, x: x || '', t: Math.round(P.listen) }); if (R.log.length > LOG_MAX) R.log.shift(); };
  const tnow = (audio) => o.now(audio);

  /* ---------- שמירה (localStorage דרך ctx.storage — עם try; בבדיקות — זיכרון) ---------- */
  function sane(s) {
    const d = P0();
    if (!s || typeof s !== 'object') return d;
    const arr = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string').slice(0, 400) : []);
    const num = (x, def) => (Number.isFinite(+x) ? +x : def);
    const out = { ...d, heard: arr(s.heard), segHeard: arr(s.segHeard), songHeard: arr(s.songHeard), last: typeof s.last === 'string' ? s.last : null,
      segLast: typeof s.segLast === 'string' ? s.segLast : null, lastSong: typeof s.lastSong === 'string' ? s.lastSong : null,
      listen: Math.max(0, num(s.listen, 0)), songN: num(s.songN, 0) | 0, gSong: num(s.gSong, 0) | 0, gSeg: num(s.gSeg, 0) | 0,
      songNext: num(s.songNext, d.songNext) | 0, segNext: num(s.segNext, d.segNext) | 0, rot: num(s.rot, 0) | 0, intro: num(s.intro, 0) | 0, played: num(s.played, 0) | 0 };
    out.lastAt = {}; if (s.lastAt && typeof s.lastAt === 'object') for (const [k, v] of Object.entries(s.lastAt)) if (Number.isFinite(+v)) out.lastAt[k] = +v;
    out.mins = {}; if (s.mins && typeof s.mins === 'object') for (const [k, v] of Object.entries(s.mins)) if (Number.isFinite(+v)) out.mins[k] = +v;
    if (s.cur && typeof s.cur === 'object' && typeof s.cur.id === 'string') out.cur = { id: s.cur.id, i: Math.max(0, num(s.cur.i, 0) | 0), t: Math.max(0, num(s.cur.t, 0)) };
    return out;
  }
  function keep() { try { o.storage && o.storage.set('radio.kt', P); } catch (e) { /* אחסון חסום — רק לריצה הזאת */ } }
  try { P = sane(o.storage && o.storage.get('radio.kt')); } catch (e) { P = P0(); }

  /* ---------- הנתונים ---------- */
  function setData(shows, songs) {
    if (shows) {
      D.pods = (shows.podcasts || []).filter((p) => p && p.id && (p.segments || []).length);
      D.segs = (shows.segments || []).filter((s) => s && s.id && s.key && (!s.stations || s.stations.includes(SID)));
    }
    if (songs) D.songs = ((songs && songs.songs) || []).filter((s) => s && typeof s.id === 'string' && s.id);
  }
  const guestNames = (s) => s.guests || (s.guest ? o.charName(s.guest) || '' : '');   // guests: שמות מוכנים לפרק עם כמה אורחים
  const keysOf = (show) => (show.segments ? show.segments.map((s) => s.key) : [show.key]);
  const recorded = (show) => { const K = keysOf(show); return K.length > 0 && K.every((k) => k && o.rec(k)); };
  const unlocked = (show) => (+show.afterChapter || 0) <= o.chapter();
  const partsOf = (show) => (show.segments || [show]).map((s) => ({ key: s.key, text: textOf(s), char: (s.speakers && s.speakers[0]) || ((s.turns || [])[0] || {}).char || 'mordechai' }));
  const podW = (p) => dataW(p) * (withMord(p) ? MORD_W : 1);

  /* ---------- הפודקאסטים: סבב בלי חזרות, לפי משקל ---------- */
  const podsNow = () => D.pods.filter((p) => unlocked(p) && recorded(p));
  const fresh = (p) => !(P.lastAt[p.id] != null && P.listen - P.lastAt[p.id] < REPEAT_GAP);
  function podCands() {
    const av = podsNow(); if (!av.length) return { av, c: [], wrap: false };
    const H = new Set(P.heard);
    let c = av.filter((p) => !H.has(p.id) && (p.id !== P.last || av.length === 1)), wrap = false;
    if (!c.length) { wrap = true; c = av.filter((p) => p.id !== P.last || av.length === 1); }   // הסבב נגמר — מתחילים חדש (לא באותו פודקאסט)
    return { av, c: c.filter(fresh), wrap };
  }
  const podReady = () => !!(P.cur && podsNow().some((p) => p.id === P.cur.id)) || podCands().c.length > 0;
  function takePod() {
    if (P.cur) { const p = podsNow().find((x) => x.id === P.cur.id); if (p) return { show: p, resume: { i: P.cur.i, t: P.cur.t } }; P.cur = null; }
    const { c, wrap } = podCands(); if (!c.length) return null;
    if (wrap) { P.heard = []; note('cycle'); }
    let left = c.slice();
    for (;;) {
      const p = pickW(left, podW);
      const w = dataW(p);
      if (w >= 1 || Math.random() < w || left.length === 1) return { show: p, resume: null };
      P.heard.push(p.id); note('skipW', p.id); left = left.filter((x) => x !== p);   // משקל < 1 — הפעם מדלגים עליו בסבב
    }
  }

  /* ---------- הפינות ---------- */
  const segsNow = () => D.segs.filter((s) => unlocked(s) && recorded(s));
  function takeSeg() {
    const av = segsNow(); if (!av.length) return null;
    const H = new Set(P.segHeard);
    let c = av.filter((s) => !H.has(s.id) && (s.id !== P.segLast || av.length === 1));
    if (!c.length) { P.segHeard = []; c = av.filter((s) => s.id !== P.segLast || av.length === 1); }
    if (!c.length) return null;
    let left = c.slice();
    for (;;) {
      const s = pickW(left, dataW), w = dataW(s);
      if (w >= 1 || Math.random() < w || left.length === 1) return s;
      P.segHeard.push(s.id); left = left.filter((x) => x !== s);
    }
  }

  /* ---------- השירים ---------- */
  const songOpen = () => D.songs.filter((s) => !o.memo.blocked(s.id));
  const songReady = () => P.listen - R.ytDownAt >= YT_DOWN && songOpen().length > 0;
  const good = (s) => !!s.nfOpen || o.memo.good(s.id);
  function takeSong() {
    const open = songOpen(); if (!open.length) return null;
    const G = open.filter(good), U = open.filter((s) => !good(s));
    const explore = U.length && (!G.length || P.songN % EXPLORE_EVERY === EXPLORE_EVERY - 1);
    let cands = explore ? (U.some((s) => s.netube) ? U.filter((s) => s.netube) : U) : G;
    const H = new Set(P.songHeard);
    let c = cands.filter((s) => !H.has(s.id) && s.id !== P.lastSong);
    if (!c.length) { const ids = new Set(cands.map((s) => s.id)); P.songHeard = P.songHeard.filter((id) => !ids.has(id)); c = cands.filter((s) => s.id !== P.lastSong); }
    if (!c.length) c = cands;
    const s = c[Math.floor(Math.random() * c.length)];
    P.songN++; P.lastSong = s.id; P.songHeard.push(s.id); if (P.songHeard.length > 200) P.songHeard.shift();
    return s;
  }
  function songIntro() {
    const L = SONG_INTRO.filter((k) => o.rec(k));
    if (!L.length) return null;
    return { key: L[P.intro++ % L.length] };
  }

  /* ---------- מרדכי מגשר ---------- */
  const weatherCat = (w) => (w === 'rain' ? 'weather_rain' : w === 'storm' ? 'weather_storm' : w === 'fog' ? 'weather_fog' : w === 'snow' ? 'weather_snow' : 'weather_sun');
  const timeCat = (tod) => (tod >= 6 && tod < 11 ? 'morning' : tod >= 17 && tod < 21 ? 'evening' : tod >= 21 || tod < 6 ? 'night' : null);
  function rotLine() {
    const ok = (k) => o.rec(k) && !o.musicy(k);
    for (let n = 0; n < ROT.length; n++) {
      const i = (P.rot + n) % ROT.length;
      let cat = ROT[i];
      if (cat === 'weather') cat = weatherCat(o.weather());
      if (cat === 'time') { const tc = timeCat(o.tod()); if (!tc || tc === R.lastTime) continue; cat = tc; }
      const ln = o.draw(cat, ok);
      if (ln) { P.rot = i + 1; if (ROT[i] === 'time') R.lastTime = cat; return ln; }
    }
    return null;
  }
  function hostLine(next) {
    if (next.resume) return null;
    if (!R.opened) { R.opened = true; const ln = o.draw('show_open', (k) => o.rec(k) && (next.kind === 'song' || !o.musicy(k))) || o.draw('show_open', (k) => o.rec(k)); if (ln) return ln; }
    if (next.kind === 'pod') return R.lastKind && R.lastKind !== 'pod' ? rotLine() : Math.random() < POD_LINE ? rotLine() : null;
    if (next.kind === 'seg') return Math.random() < SEG_LINE ? rotLine() : null;
    return null;
  }

  /* ---------- הנגן של התוכניות ---------- */
  const seq = createSeq({
    audio: () => o.audio(),
    now: tnow,
    load: (p) => o.buffer(p.key),
    est: (p) => o.est(p),
    say: (p, off, dur) => o.say({ lineId: p.key, text: '', char: p.char, buf: p.buf || null, offset: off, duration: dur, show: true }),
    stopVoice: (id, how) => o.stopVoice(id, how), alive: o.alive, at: o.at,
    busy: () => o.busy(),
    onPart: (p, i) => { if (R.item && R.item.kind === 'pod') { P.cur = { id: R.item.id, i, t: 0 }; keep(); } },
    onEnd: (why) => itemEnd(why),
  });

  /* ---------- ההפסקה בין פריטים ---------- */
  function beginBreak(opt) {
    opt = opt || {};
    R.phase = 'break'; R.item = null;
    R.B = { st: opt.quick || opt.first ? 'pick' : 'flash', voice: null, until: 0, waitFlash: false, next: null, quick: !!opt.quick };
    stepBreak();
  }
  function stepBreak() {
    const B = R.B;
    if (!B || R.phase !== 'break' || B.voice || B.waitFlash || R.held) return;
    if (!o.listening() || !o.canPlay()) return;                    // ממשיכים כשחוזרים
    if (B.st === 'flash') {
      B.st = 'pick';
      let f = false; try { f = !!o.atBreak(); } catch (e) { f = false; }
      if (f) { B.waitFlash = true; return; }                      // hold(false) בסוף המבזק / הפרסומת — ממשיכים
    }
    if (B.st === 'pick') {
      const next = pickNext();
      if (!next) { goLegacy('empty'); return; }
      B.next = next; B.st = B.quick ? 'start' : 'line';
      if (next.show) { next.parts = partsOf(next.show); seq.prime(next.parts[next.resume ? next.resume.i : 0]); }   // נטען בזמן שמרדכי מדבר
    }
    if (B.st === 'line') {
      B.st = 'start';
      const ln = hostLine(B.next);
      if (ln) {
        let v = null;
        try { v = o.say({ lineId: ln.key, text: ln.text, char: ln.char || 'mordechai', host: true }); } catch (e) { v = null; }
        if (v) { B.voice = v; B.line = ln.key; B.t0 = tnow(false); B.until = B.t0 + 3 + (0.9 + String(ln.text || '').length * 0.06) * 1.5 + 3; note('host', ln.key); return; }
      }
    }
    if (B.st === 'start') { R.B = null; startItem(B.next); }
  }
  function pickNext() {
    const due = o.takeDue ? o.takeDue() : null;
    if (due && due.show) return { kind: 'show', show: due.show, sk: due.kind };
    const gap = R.lastKind === 'pod' || R.lastKind === 'show';
    if (gap && podReady()) {
      P.gSong++; P.gSeg++;
      if (P.gSong >= P.songNext && songReady()) {
        const s = takeSong();
        if (s) { P.gSong = 0; P.songNext = rndIn(SONG_EVERY); return { kind: 'song', song: s, intro: songIntro() }; }
      }
      if (P.gSeg >= P.segNext) {
        const s = takeSeg();
        if (s) { P.gSeg = 0; P.segNext = rndIn(SEG_EVERY); return { kind: 'seg', show: s }; }
      }
    }
    const p = takePod();
    return p ? { kind: 'pod', show: p.show, resume: p.resume } : null;
  }

  /* ---------- פריט ---------- */
  function startItem(next) {
    R.stamp++;
    if (next.kind === 'song') { startSong(next); return; }
    const sh = next.show, st = splitTitle(sh.title);
    const kind = next.kind;
    R.phase = 'item';
    R.item = { kind, id: sh.id, title: sh.title || '', series: sh.series || st.series, episode: st.episode, guest: sh.guest || null,
      guestName: guestNames(sh), sk: next.sk || null, mord: withMord(sh) };
    if (kind === 'pod') {
      if (!P.heard.includes(sh.id)) P.heard.push(sh.id);
      P.cur = { id: sh.id, i: next.resume ? next.resume.i : 0, t: next.resume ? next.resume.t : 0 };
    }
    keep();
    note(next.resume ? 'resume' : kind, sh.id);
    const label = kind === 'pod' ? 'פודקאסט' : kind === 'seg' ? 'פינה' : next.sk === 'news' ? 'חדשות' : 'אירוח';
    o.emit('radio:nowplaying', { station: SID, title: sh.title || '', kind: kind === 'pod' ? 'podcast' : kind === 'seg' ? 'segment' : 'show', show: sh.id,
      series: R.item.series, guest: R.item.guest, guestName: R.item.guestName });
    o.emit('radio:ticker', { text: `קול טורבו · ${label}: ${sh.title || ''}`, station: SID, kind: 'show', show: sh.id });
    seq.play(next.parts || partsOf(sh), next.resume ? next.resume.i : 0, next.resume ? next.resume.t : 0);
  }
  function itemEnd(why) {
    const it = R.item; if (!it) return;
    R.item = null;
    if (it.kind === 'pod') { P.lastAt[it.id] = P.listen; P.last = it.id; P.cur = null; P.played++; }
    if (it.kind === 'seg') { if (!P.segHeard.includes(it.id)) P.segHeard.push(it.id); P.segLast = it.id; }
    R.lastKind = it.kind;
    keep(); note('end:' + why, it.id);
    if (R.mode === 'pod' && o.listening() && o.canPlay()) beginBreak(); else { R.phase = 'idle'; }
  }

  /* ---------- שיר מיוטיוב (מופע choir.js לשיר אחד) ---------- */
  function startSong(next) {
    const song = next.song, intro = next.intro && next.intro.key ? { key: next.intro.key } : null;
    R.phase = 'song'; R.item = null;
    const trk = { song, id: song.id, first: null, done: false, playing: false, t0: P.listen, c: null };
    R.trk = trk;
    note('song', song.id);
    const hooks = {
      /* כל אירוע של הנגן: הודעות שגיאה — לא מציגים (שיר חסום — בשקט); שיר אחר / נכשל — הפריט נגמר */
      emit(t, p) {
        if (t === 'radio:ticker' && p && (p.kind === 'error' || p.kind === 'info')) {
          // "השיר לא נטען" — לא מציגים; הנגן עצמו לא עלה (phase fail / gone) — יוטיוב כנראה חסום כאן; אחרת — השיר הזה
          if (p.kind === 'error' && R.trk === trk && !trk.done) {
            let ph = ''; try { ph = trk.c ? trk.c.info(false).phase : ''; } catch (e) { ph = ''; }
            queueMicrotask(() => songDone(trk, ph === 'fail' || ph === 'gone' ? 'fail' : 'blocked'));
          }
          return;
        }
        if (t === 'radio:choir' && p && R.trk === trk && !trk.done && p.on) {
          if (p.phase === 'fail' || p.phase === 'gone') { queueMicrotask(() => songDone(trk, 'fail')); }
          else if (p.id && p.id !== trk.id) queueMicrotask(() => songDone(trk, 'moved'));
        }
        if (t === 'radio:nowplaying' && R.trk === trk) {
          if (trk.playing) { queueMicrotask(() => songDone(trk, 'end')); return; }   // אותו שיר מתחיל שוב (onBreak לא נקרא) — נגמר
          trk.playing = true; note('play', trk.id);
        }
        o.emit(t, p);
      },
      blocked() { if (R.trk === trk) queueMicrotask(() => songDone(trk, 'blocked')); },
      giveUp() { if (R.trk === trk) songDone(trk, 'fail'); },
      onBreak() { if (R.trk !== trk) return false; songDone(trk, 'end'); return true; },
    };
    let c = null;
    try { c = o.makeChoir(song, intro, hooks); } catch (e) { c = null; }
    if (!c) { R.trk = null; R.lastKind = 'song'; beginBreak({ quick: true }); return; }
    trk.c = c;
    Promise.resolve().then(() => c.start()).catch(() => { if (R.trk === trk) songDone(trk, 'fail'); });
  }
  function songDone(trk, why) {
    if (!trk || trk.done) return;
    trk.done = true;
    const c = trk.c;
    if (c) queueMicrotask(() => { try { c.stop(); } catch (e) { /* */ } });
    if (R.trk !== trk) return;
    R.trk = null;
    if (why === 'fail') R.ytDownAt = P.listen;                     // יוטיוב לא עלה כאן — בלי שירים לזמן מה
    R.lastKind = 'song';
    keep(); note('song:' + why, trk.id);
    if (why === 'abort') { R.phase = 'idle'; return; }
    const quick = why === 'blocked' || why === 'fail';               // שיר חסום — מיד לפודקאסט הבא, בלי הודעה ובלי מעבר
    if (R.mode === 'pod' && o.listening() && o.canPlay()) beginBreak({ quick }); else R.phase = 'idle';
  }

  /* ---------- מצבים ---------- */
  function goLegacy(why) {
    if (R.mode === 'legacy') return;
    R.mode = 'legacy'; R.phase = 'idle'; R.B = null; R.item = null; R.want = false;
    note('legacy', why);
    sync();
  }
  function takeover() {
    if (R.mode === 'pod') return;
    R.mode = 'pod'; R.want = false; R.phase = 'idle'; R.opened = true; R.lastKind = 'music';
    note('pod');
    sync();
  }
  function sync() { const m = mutes(); if (m !== R.muted) { R.muted = m; try { o.sync(); } catch (e) { /* */ } } }
  const mutes = () => R.mode === 'pod' && !!o.listening();
  /* המקום בפודקאסט — נשמר (רענון הדף / טעינה ממשיכים מכאן) */
  function keepPos() { if (R.item && R.item.kind === 'pod') { const q = seq.pos(); if (q) { P.cur = { id: R.item.id, i: q.i, t: q.t }; keep(); } } }
  function pauseAll() {
    // יציאה מהרכב / מפה / תפריט: מסיימים את המשפט (עד 3 שנ׳) — לא נעצרים באמצעו
    if (R.phase === 'item') { seq.pause('sentence'); keepPos(); }
    if (R.phase === 'break' && R.B && R.B.voice) { const v = R.B.voice; R.B.voice = null; try { o.stopVoice(v, 'sentence'); } catch (e) { /* */ } }
  }
  function begin() {
    if (R.item && seq.paused) { R.phase = 'item'; if (!R.held) seq.resume(); return; }
    if (R.phase === 'break') { stepBreak(); return; }
    if (R.phase !== 'idle') return;
    const p = P.cur ? podsNow().find((x) => x.id === P.cur.id) : null;
    if (p) { R.opened = true; R.lastKind = R.lastKind || 'pod'; startItem({ kind: 'pod', show: p, resume: { i: P.cur.i, t: P.cur.t } }); return; }
    beginBreak({ first: true });
  }

  function tick(dt) {
    const L = !!(o.listening() && o.canPlay());
    if (R.mode == null) R.mode = podReady() ? 'pod' : 'legacy';
    if (L) P.listen += dt || 0;
    seq.tick();
    if (R.mode === 'legacy' && podReady()) {
      R.want = true;
      if (!L || !o.audio()) takeover();                              // בלי מלחין (בדיקה בשקט) / לא מקשיבים — מיד; אחרת — בתחילת השיר הבא
    }
    sync();
    if (!L) { if (R.wasL) { R.wasL = false; pauseAll(); } return; }
    if (!R.wasL) { R.wasL = true; }
    if (R.mode !== 'pod') return;
    if (R.phase === 'idle' || (R.phase === 'item' && R.item && seq.paused && !R.held)) begin();
    else if (R.phase === 'break' && R.B) {
      const B = R.B;
      if (B.voice && tnow(false) > B.until && !(o.alive && o.alive(B.voice))) { const v = B.voice; B.voice = null; try { o.stopVoice(v); } catch (e) { /* */ } }
      if (!B.voice) stepBreak();
    } else if (R.phase === 'song' && !R.trk) beginBreak({ quick: true });
    // המקום בפודקאסט — לשמירה (טעינה / רענון הדף ממשיכים מאותה נקודה)
    if (R.item && R.item.kind === 'pod' && P.listen - R.keepAt >= KEEP_EVERY) { R.keepAt = P.listen; keepPos(); }
    // זמן שידור לפי סוג (לבדיקה ולדוח: כמה מרדכי נשמע) — פריט עם / בלי מרדכי, שיר, שורות המעבר שלו, מבזק / פרסומת
    const f = o.flash ? o.flash() : null;
    const k = f && f.active && f.station === SID ? 'mord:' + (f.kind || 'news') : R.item ? (R.item.mord ? 'mord' : 'other') + ':' + R.item.kind
      : R.trk ? 'song' : R.B && R.B.voice ? 'mord:line' : null;
    if (k && dt) P.mins[k] = Math.round(((P.mins[k] || 0) + dt) * 10) / 10;
  }

  return {
    setData,
    tick,
    /** "קול טורבו" במצב פודקאסטים (המלחין, השדרן הישן והתוכניות החיות של shows.js — מחכים) */
    owns: () => R.mode === 'pod',
    /** המלחין של "קול טורבו" שותק עכשיו */
    mutes,
    /** תחילת שיר של המלחין (legacy): פודקאסט זמין שוב — לוקחים את השידור עכשיו */
    songStart() { if (R.mode === 'legacy' && R.want) { takeover(); return true; } return false; },
    /** מעבר תחנה (מכל תחנה לכל תחנה): שיר — נגמר; פודקאסט — נעצר וממשיך כשחוזרים; מרדכי — בפתיחה כשחוזרים */
    stationChanged() {
      if (R.trk) songDone(R.trk, 'abort');
      if (R.phase === 'break') { if (R.B && R.B.voice) { const v = R.B.voice; try { o.stopVoice(v, 'switch'); } catch (e) { /* */ } } R.B = null; R.phase = 'idle'; }
      if (R.phase === 'item') { seq.pause(); keepPos(); }
      R.opened = false; R.wasL = false; R.held = false;
      sync();
    },
    /** מבזק / פרסומת (flash.js) — on: עוצרים את הפריט; off: ממשיכים מאותה נקודה */
    hold(on, why) {
      on = !!on;
      if (on === R.held) return;
      R.held = on; R.heldWhy = on ? why || 'news' : '';
      if (on) {
        if (R.phase === 'item') seq.pause('sentence');              // המבזק מחכה לסוף המשפט
        else if (R.phase === 'song' && R.trk && R.trk.c) R.trk.c.hold(true, why);
        else if (R.phase === 'break' && R.B) R.B.waitFlash = true;
        note('hold', why);
        return;
      }
      note('unhold', why);
      if (R.phase === 'item') { if (o.listening() && o.canPlay()) seq.resume(); }
      else if (R.phase === 'song' && R.trk && R.trk.c) R.trk.c.hold(false, why);
      else if (R.phase === 'break' && R.B) { R.B.waitFlash = false; stepBreak(); }
    },
    /** מבזק דחוף יכול להתחיל עכשיו: פודקאסט / פינה מתנגנים, או שיר מתנגן */
    canHold() {
      if (R.held || !o.listening() || !o.canPlay()) return false;
      if (R.phase === 'item') return seq.playing;
      if (R.phase === 'song') return !!(R.trk && R.trk.c && R.trk.c.canHold());
      return false;
    },
    /** שורות הפתיחה / החזרה של המבזק: בהפסקה — בלי (מרדכי הוא השדרן); באמצע פודקאסט — שלנו; באמצע שיר — null (flash.json) */
    flashLines: () => (R.phase === 'item' ? { breakin: KT_BREAKIN.slice(), back: KT_BACK.slice() } : R.phase === 'song' ? null : { breakin: [], back: [] }),
    voiceStart(id, dur) { seq.voiceStart(id, dur); },
    voiceEnd(id, e) {
      seq.voiceEnd(id, e);
      const B = R.B;
      if (B && id && B.voice === id) { B.voice = null; stepBreak(); }
    },
    /** "דלג" (באפליקציה / בחלון): השיר נגמר — ממשיכים לפריט הבא */
    skip() {
      if (R.trk) { songDone(R.trk, 'skip'); return true; }
      return false;
    },
    /** מופע הנגן של השיר הנוכחי (choir.js) — או null */
    choir: () => (R.trk && R.trk.c ? R.trk.c : null),
    /** מה מתנגן עכשיו בקול טורבו (במצב פודקאסטים) — לאפליקציית הרדיו */
    nowPlaying() {
      if (R.mode !== 'pod') return null;
      const f = o.flash ? o.flash() : null;
      if (f && f.active && f.station === SID) return { station: SID, title: f.kind === 'ad' ? f.title || 'פרסומת' : 'מבזק חדשות', kind: f.kind === 'ad' ? 'ad' : 'news' };
      if (R.item) return { station: SID, title: R.item.title, kind: R.item.kind === 'pod' ? 'podcast' : R.item.kind === 'seg' ? 'segment' : 'show', series: R.item.series, episode: R.item.episode, guest: R.item.guest, guestName: R.item.guestName, show: R.item.id };
      if (R.trk) return { station: SID, title: R.trk.song.title, kind: 'song', credit: R.trk.song.artist || '', artist: R.trk.song.artist || '', loading: !R.trk.playing };
      if (R.B && R.B.voice) return { station: SID, title: 'מרדכי', kind: 'host' };
      return { station: SID, title: '', kind: 'host' };
    },
    /** לאפליקציית הרדיו: הפודקאסטים (מה נשמע בסבב, מה עכשיו, מה עוד לא מוקלט / נפתח), השירים */
    info() {
      const H = new Set(P.heard), cur = R.item && R.item.kind === 'pod' ? R.item.id : P.cur ? P.cur.id : null;
      return {
        mode: R.mode, phase: R.phase, now: this.nowPlaying(),
        pods: D.pods.map((p) => { const t = splitTitle(p.title); return { id: p.id, title: p.title, series: p.series || t.series, episode: t.episode, guest: p.guest || null,
          guestName: guestNames(p), mord: withMord(p), after: +p.afterChapter || 0, state: p.id === cur ? 'now' : !unlocked(p) ? 'locked' : !recorded(p) ? 'norec' : H.has(p.id) ? 'heard' : '' }; }),
        segs: segsNow().length, songs: { total: D.songs.length, open: songOpen().length },
      };
    },
    state: () => ({ mode: R.mode, phase: R.phase, held: R.held, item: R.item ? { kind: R.item.kind, id: R.item.id, title: R.item.title } : null,
      pos: seq.pos(), seq: seq.state(), song: R.trk ? { id: R.trk.id, playing: R.trk.playing } : null, brk: R.B ? { st: R.B.st, line: R.B.line || null, voice: !!R.B.voice, flash: R.B.waitFlash } : null,
      heard: P.heard.slice(), last: P.last, cur: P.cur, listen: Math.round(P.listen), played: P.played, songN: P.songN, gSong: P.gSong, songNext: P.songNext, gSeg: P.gSeg, segNext: P.segNext,
      segHeard: P.segHeard.slice(), avail: podsNow().map((p) => p.id), mins: { ...P.mins }, muted: R.muted, log: R.log.slice(-16) }),
    save: () => { if (R.item && R.item.kind === 'pod') { const q = seq.pos(); if (q) P.cur = { id: R.item.id, i: q.i, t: q.t }; } return JSON.parse(JSON.stringify(P)); },
    load(s) {
      if (!s || typeof s !== 'object') return;
      const curNow = R.item && R.item.kind === 'pod' ? R.item.id : null;
      P = sane(s);
      if (curNow && (!P.cur || P.cur.id !== curNow)) { seq.stop(); R.item = null; R.phase = 'idle'; }   // מתנגן פודקאסט אחר — מתחילים מהשמור
      keep();
    },
    stop() { seq.stop(); if (R.trk) songDone(R.trk, 'abort'); R.B = null; R.phase = 'idle'; },
  };
}

// קול ורדיו — המערכת המלאה (PLAN.md סעיף 11 ו-12.11; סבב 2).
// הקשר שמע אחד (AudioContext) שנפתח בלחיצה / במקש הראשונים. השרשרת: TCAUDIO (lib/bus.js: ראשי, מוזיקה, קולות, אפקטים — לפי ההגדרות
// volumeMaster/Music/Voice/Sfx של הליבה, שנשמרות) → מגביל עדין → AnalyserNode (מדידת הפלט) → הרמקולים.
// - אפקטים: המערבל התלת־ממדי (lib/mixer.js — PannerNode לפי המצלמה, עד 20 קולות + רדיו + דיבור ≤ 24), 34 צלילי המחצבה + 21 חדשים (sfx_more.js).
// - כלי רכב (cars.js), צלילי העיר (ambience.js), הרדיו (radio.js, host.js), הקולות (voices.js), רצף הבדיקה ?test=audio (demo.js).
// - אין קול דפדפן (speechSynthesis). בלי הקשר שמע (לפני הלחיצה, או דפדפן בלי WebAudio) — הכול עובד בשקט כמו בגיבוי: אירועי רדיו ודיבור נשלחים.
// עלות ב-thread הראשי: עדכון העולם 20 פעמים בשנייה מתוך frame, הרדיו והקולות — טיימר של 100 מ"ש; המוזיקה מרונדרת מחוץ ל-thread.
// תחנות יוטיוב (choir.js — "פרחי שמיים", "רדיו לולי": source 'youtube' ב-stations.json): הנגן הרשמי והגלוי — לא דרך המלחין;
// מודול לכל תחנה, אבל רק אחת פעילה: הנגן נוצר כשבוחרים בה, ומושמד במעבר תחנה.
// מבזק (flash.js): עדכוני החדשות של המשחק, והפרסומות (אותו סבב), בכל התחנות חוץ מ"קול טורבו" (שם — השדרן עצמו).
// r8 — 8 תחנות (בקשת הבעלים): "קלאסי" ו"רוגע" — יוטיוב, הקלטה ארוכה מנקודה אקראית (choir.js, long; בלי שדרן);
// "שירים שילדים אוהבים", "אנגלית", "אלקטרוני" — שידור חי מקול חי מיוזיק (stream.js: ‏<audio>, HLS ישיר או hls.js שנטען רק אז).
// המלחין (radio.js) מנגן את "קול טורבו", ו"מתחת" לתחנות האחרות הוא הגיבוי (composer ב-stations.json — klasi / simcha, שאינם תחנות):
//   "קלאסי": יוטיוב → "נעימות" בשידור חי (fallbackStream) → המלחין; "רוגע": יוטיוב → המלחין; השידורים החיים → "שמחה".
//   מקור שנכשל לא נוסה שוב באותו ביקור (streamDead / ytGone / ytApiDead). מחוץ למשחק עצמו (מסך הפתיחה, הסרט — menu / cutscene)
//   יוטיוב לא מתנגן, ולכן ב"קלאסי" / "רוגע" מתנגן אז המלחין (המוזיקה של הפתיחה).
// המבזק בתחנות הרציפות (הקלטה ארוכה, שידור חי, המלחין) — כמו במלחין: לא דחוף כל 4 דק׳ לכל היותר, פרסומת כל ~10 דק׳ האזנה;
//   ביוטיוב — עצירה והמשך מאותה נקודה, בשידור החי — duck בעוצמה של ה-<audio>.
// r8 — "קול טורבו" כתחנת פודקאסטים (kolturbo.js: פודקאסטים מוקלטים בסבב, מדי פעם שיר מיוטיוב, מרדכי מגשר; מופע flash.js משלה — flashKT),
// אוזניות (מכונה 92): listening() = ברכב, בחדר עם רמקול, או באוזניות — כל מה שקשור לרדיו שואל אותה (לא inCar). api.headphones(on) / pick(id);
//   רכב↔רגל באוזניות — הרדיו לא נעצר ולא נטען מחדש. אירוע radio:listening {on, by, headphones} — רק כשמשתנה (הלוחית, יוסף, הטלפון).
// ושיחות / פינות בתחנות היוטיוב (talks.js: "רדיו לולי" — שמואל, "פרחי שמיים" — "מאחורי השירים"). בבדיקות (?test) — רק עם ‎&kt‎.
import { STATIONS as FB_STATIONS } from './fallback.js';
import { radioLine } from '../../shared/forecast.js'; // r8-seasons
import { createAudioBus } from './lib/bus.js';
import { createSfx } from './lib/mixer.js';
import { ONE, LOOP, warmNoise } from './lib/sfxlib.js';
import { registerMore } from './sfx_more.js';
import { createRadio } from './radio.js';
import { createRenderer } from './lib/render.js';
import { createVoices, readTime } from './voices.js';
import { createCars } from './cars.js';
import { createAmbience } from './ambience.js';
import { createHost } from './host.js';
import { createDemo } from './demo.js';
import { createShows } from './shows.js';
import { createPlanes } from './planes.js';
import { createChoir, createYtMemo } from './choir.js';
import { createShowPlayer } from './show_player.js';
import { createFlash } from './flash.js';
import { createStream } from './stream.js';
import { createKolTurbo } from './kolturbo.js';
import { createYtTalks } from './talks.js';
import { createHealth } from './health.js';

const ALIAS = { klasi: 'classic' };
const VOL_KEYS = { volumeMaster: 'master', volumeMusic: 'music', volumeSfx: 'sfx', volumeVoice: 'voice' };
const SURF = { sand: 'sand', grass: 'grass', rock: 'road', ground: 'road', water: 'road' };
const r2 = (x) => Math.round(x * 100) / 100;
const HOST_NAME = { mordechai: 'מרדכי', shmuel: 'שמואל' };
const LIVE_BY = 'בשידור חי מקול חי מיוזיק';
const FB_COMPOSERS = [{ id: 'kol_turbo', name: 'קול טורבו' }, { id: 'classic', name: 'קלאסי' }, { id: 'simcha', name: 'שמחה' }];

const SOFT = /^(bicycle|horse)$/; // בלי דלתות, מנוע ורדיו
export default function create() {
  let ctx = null, A = null, radio = null, voices = null, host = null, cars = null, amb = null, demo = null, shows = null, planes = null, flash = null;
  let health = null, renderer = null;                               // בריאות השמע (health.js) והרינדור מראש (lib/render.js)
  let radioHold = 0, prevStation = 'kol_turbo', choirAcc = 0, booted = false, speakOn = false, convOn = false, hostVoice = null, flashOn = false, flashData = null, editions = [];
  const yts = new Map();                                            // תחנות יוטיוב: id → מודול (choir.js); רק אחד on בכל רגע
  let ytMemo = null;                                                // שירים חסומים / שהתנגנו במחשב הזה (משותף לכל תחנות היוטיוב)
  let kt = null, flashKT = null, talks = null, chapNow = 0;          // r8: "קול טורבו" — פודקאסטים; שיחות בתחנות היוטיוב
  const charNames = new Map(), musicy = new Set();
  const ytSt = () => { for (const c of yts.values()) if (c.on) return c; return null; };
  /* הנגן הגלוי שפעיל עכשיו: תחנת יוטיוב, או השיר של "קול טורבו" (מופע choir.js לשיר אחד) */
  const ytOn = () => { const c = ytSt(); if (c) return c; const k = kt && kt.choir(); return k && k.on ? k : null; };
  const ytAll = () => { const a = [...yts.values()]; const k = kt && kt.choir(); if (k) a.push(k); return a; };
  let stream = null, streamData = {};                               // השידור החי (stream.js) — אחד לכל התחנות; הכתובות: radio/streams.json
  const streamDead = new Set(), ytGone = new Set();                 // מה שנכשל בביקור הזה — לא מנסים שוב (כתובות של שידור חי / תחנות יוטיוב ארוכות)
  let ytApiDead = false;                                            // הנגן של יוטיוב לא עלה בכלל בביקור הזה
  const hostLines = new Map();
  let lastCall = -1e9, planeSrc = null, planeLook = -1e9, progressRead = false;
  let station = 'kol_turbo', stationList = FB_STATIONS.map((s) => ({ ...s, titles: [] })), hostEvery = [1, 3];
  let composerList = FB_COMPOSERS.map((s) => ({ ...s, titles: [] }));   // התחנות של המלחין (radio.js): קול טורבו, והגיבויים klasi→classic, simcha
  let concert = false, showP = null, showBuf;                                               // הופעה בכיכר (r8-pirchei): הרדיו שותק, הנגן של ההופעה, והקובץ (undefined — עוד לא נבדק)
  let head = false, lisKey = '', lastOn = 'kol_turbo';                                       // האוזניות של יוסף (נשמר); lisKey — המצב האחרון ששלחנו ב-radio:listening
  let mode = 'play', driving = false, room = false, hornDown = false, weather = 'clear', wanted = 0, frameAcc = 0, lisAcc = 0, activeAcc = 0;
  let hostCount = 0, hostNext = 2, lastTalk = -99, nextHandle = 1, pumpTimer = null, demoMode = false, unlockTried = false;
  const loops = new Map(), kinds = new Map(), domL = [], perf = { t0: 0, ms: 0, perSec: 0, peakSec: 0, max: 0, tickMax: 0, sched0: 0, totMs: 0, totT: 0, over8: 0, top: [] };
  const placed = new Map(); // placeMusic: ידית → { g, player }
  let quietK = 1; // quiet(k): רעשי העיר במקום שקט (בית הכנסת הגדול, r4-synagogue)
  const envBox = { env: null };

  const P = () => ctx.api('player'), V = () => ctx.api('vehicles'), W = () => ctx.api('world'), Rn = () => ctx.api('render');
  const stName = (id) => (id === 'off' ? 'כבוי' : (stationList.find((s) => s.id === id) || {}).name || id);
  const valid = (id) => id === 'off' || stationList.some((s) => s.id === id);
  const stOf = (id) => stationList.find((s) => s.id === id) || null;
  const isYt = (id) => yts.has(id);
  const songYt = (id) => isYt(id) && !(stOf(id) || {}).long;       // יוטיוב עם שירים ושדרן (פרחי שמיים, רדיו לולי)
  /* מה מתנגן בתחנה עכשיו: 'yt' | 'stream' | 'composer' (null — כבוי / לא קיים) */
  function src(id) {
    const s = stOf(id); if (!s) return null;
    if (s.yt && (!s.long || (!ytApiDead && !ytGone.has(id)))) return 'yt';
    const url = s.url || s.fallbackStream;
    if (url && !streamDead.has(url)) return 'stream';
    return 'composer';
  }
  const liveTitle = (s) => (s.yt ? 'נעימות · ' : '') + LIVE_BY;   // "מה מתנגן" בשידור החי (ב"קלאסי" — הגיבוי "נעימות")
  const streamUrl = (id) => { const s = stOf(id); return s ? s.url || s.fallbackStream || null : null; };
  /* התחנה של המלחין שמתנגנת עכשיו בתחנה (null — לא המלחין): הגיבוי; וב"קלאסי" / "רוגע" — גם מחוץ למשחק עצמו (הפתיחה, הסרט) */
  function composerFor(id) {
    const s = stOf(id); if (!s || !s.composer) return null;
    const k = src(id);
    if (k === 'composer') return s.composer;
    if (k === 'yt' && s.long && (mode === 'cutscene' || mode === 'menu')) return s.composer;
    return null;
  }
  const radioId = (id) => (id === 'off' ? 'off' : composerFor(id) || '~' + id);   // '~' — אין מלחין בתחנה (שקט; רחש הכוונון עדיין נשמע)
  /* אירוע של המלחין (station — תחנה של המלחין) → התחנה שהשחקן שומע */
  const visOf = (cid) => (cid && composerFor(station) === cid ? station : cid);
  /* המבזק (flash.js): 'turbo' — בלי; 'yt' — בין שירים; 'composer' — רציף (המלחין, הקלטה ארוכה, שידור חי) */
  const stKind = (id) => {
    if (id === 'off' || !valid(id)) return null;
    if (id === 'kol_turbo') return 'turbo';
    return songYt(id) && src(id) === 'yt' ? 'yt' : 'composer';
  };
  const musicVol = () => { const c = (v) => Math.pow(Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.8)), 1.6); return c(ctx.settings.get('volumeMaster')) * c(ctx.settings.get('volumeMusic')); };
  const charOf = (id, def) => ((voices && voices.line(id)) || {}).char || def || 'mordechai';
  const textOf = (id) => hostLines.get(id) || ((voices && voices.line(id)) || {}).text || null;
  const measure = (fn) => { const t = performance.now(); try { return fn(); } finally { const d = performance.now() - t; perf.ms += d; if (d > perf.tickMax) perf.tickMax = d; if (d > 8) slow(d); } };
  // פרוסות ארוכות (> 8 מ"ש): כמה, והחמש הארוכות — כדי להבדיל בין קפיצה בודדת (GC, מחשב עמוס) לפרוסה שחוזרת
  function slow(d) { perf.over8++; perf.top.push(Math.round(d * 10) / 10); perf.top.sort((a, b) => b - a); perf.top.length = Math.min(perf.top.length, 5); }
  const warn = (e) => { if (ctx) ctx.warn('audio:', e && e.message ? e.message : String(e)); };

  /* ---------- הקשר השמע ---------- */
  function unlock() {
    if (A) { if (health) health.wake(); return; }
    if (unlockTried) return;
    unlockTried = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ac;
    health = createHealth({ store: ctx.storage, warn, emit: (t, p) => ctx.emit(t, p), apply: applyLoad });
    try { ac = new AC({ latencyHint: health.hint() }); } catch (e) { warn(e); return; }
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.18;
    const ana = ac.createAnalyser(); ana.fftSize = 2048; lim.connect(ana); ana.connect(ac.destination);
    const bus = createAudioBus(ac, { dest: lim, storage: null });
    const tap = (node) => { const a = ac.createAnalyser(); a.fftSize = 1024; node.connect(a); return a; };
    const S = createSfx(ac, { dest: bus.bus.sfx, maxVoices: 20 });
    const duckG = ac.createGain(), radioOut = ac.createGain(), pauseG = ac.createGain();
    radioOut.connect(duckG); duckG.connect(pauseG); pauseG.connect(bus.bus.music);
    const placeG = ac.createGain(); placeG.connect(bus.bus.music);   // מוזיקה של מקומות (placeMusic) — נחלשת באוזניות
    A = { ac, bus, S, ana, taps: { music: tap(bus.bus.music), voice: tap(bus.bus.voice), sfx: tap(bus.bus.sfx), radio: tap(pauseG) }, duckG, pauseG, placeG, radioOut, buf: new Float32Array(2048) };
    health.attach(ac);
    renderer = createRenderer({ onError: warn });
    applyVolumes();
    cars = createCars(S);
    amb = createAmbience(S);
    planes = createPlanes(S);
    S.hook(() => { const env = envBox.env; if (env) { cars.tick(env); amb.tick(env); planes.tick(env); } });
    S.hook(() => { for (const [h, L] of loops) S.loop('api:' + h, L.name, L.p, L.o); });
    radio = createRadio({
      ac, renderer, wantWarm: () => station !== 'off' && !(station === 'kol_turbo' && kt && kt.owns()) && !demoMode, out: radioOut, emit: (t, p) => ctx.emit(t, p && p.station ? { ...p, station: visOf(p.station) } : p), onError: warn,
      store: { get: () => ctx.storage.get('audioRadio'), set: (v) => ctx.storage.set('audioRadio', v) },
      stations: composerList, night: () => { const t = ctx.clock.tod; return t < 5.5 || t > 21; },
      onSongStart,
      songLen: demoMode ? [10, 14] : null,
      program: (sid) => shows.program(sid),
      breakItem: (sid) => shows.breakItem(sid),
      onItemStart,
    });
    radio.set(radioId(station), false);
    radio.setActive(radioLive());
    applyMode();
    pumpTimer = setInterval(() => measure(pump), 100);
    // הרעשים של האפקטים (מנוע, צמיגים, רוח) — מחממים בפרוסות בזמן פנוי, לא בשימוש הראשון (r3-voice: ~20 מ"ש ברצף)
    const warmed = warmNoise(ac, () => new Promise((r) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 200 }) : setTimeout(r, 0)))).catch(warn);
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    ctx.emit('audio:unlocked', {});
    // רצף הבדיקה מתחיל אחרי החימום — כמו במשחק, שבו הלחיצה הראשונה (והחימום) קורים בתפריט / בסרט, הרבה לפני הנסיעה
    if (demoMode) warmed.then(() => { if (A) demo.start(); });
  }
  /* הירידה החיננית (health.js): רמה 0 — הכול; 1 — פחות קולות ומנועים; 2 — רק הקרובים; 3 — המנוע שלי, הדיבור, המוזיקה והממשק */
  const LOAD = [[20, 6], [14, 4], [10, 2], [7, 1]];
  function applyLoad(level) { if (!A) return; const [v, e] = LOAD[level]; A.S.setMax(v); if (cars) cars.setMax(e); }
  function applyVolumes() {
    for (const c of ytAll()) c.applyVolume();
    if (showP) showP.applyVolume();
    if (stream) stream.applyVolume();
    if (!A) return;
    for (const [k, ch] of Object.entries(VOL_KEYS)) { const v = ctx.settings.get(k); if (Number.isFinite(+v)) A.bus.set(ch, +v); }
  }
  /* המנוע (player) ורעשי העיר (env) לפי המצב; בדיבור במשחק הם יורדים ברכות כ-5–6 dB, שהקול ייצא מעל המנוע (ביקורת שמע, סבב 4) */
  const HEAD_CITY = 0.6;                                             // ~4.5- dB
  const SPEECH_DUCK = { player: 0.55, env: 0.5 };
  function subLevels() {
    if (!A) return;
    const muff = muffled();                                          // באוזניות: העיר מעט חלשה יותר, הרדיו מלא
    A.placeG.gain.setTargetAtTime(muff ? 0.45 : 1, A.ac.currentTime, 0.3);
    const paused = mode === 'pause' || mode === 'menu', cut = mode === 'cutscene', talk = speakOn && mode === 'play';
    A.S.subLevel('player', paused ? 0 : cut ? 0.4 : talk ? SPEECH_DUCK.player : 1, talk ? 0.15 : 0.4);
    A.S.subLevel('env', (paused ? 0 : cut ? 0.6 : (talk ? SPEECH_DUCK.env : 1) * (muff ? HEAD_CITY : 1)) * quietK, talk ? 0.15 : 0.4);
  }
  function applyMode() {
    if (!A) return;
    const t = A.ac.currentTime, paused = mode === 'pause' || mode === 'menu', cut = mode === 'cutscene';
    subLevels();
    A.pauseG.gain.setTargetAtTime(mode === 'pause' && muffled() ? 0 : paused ? 0.35 : 1, t, 0.2);   // באוזניות — הפסקה עוצרת
  }
  /* דיבור → המוזיקה, העיר והמנוע יורדים; במבזק (flashOn) — לכל אורך המבזק */
  function duck(on) {
    speakOn = !!on;
    for (const c of ytAll()) c.setDuck(on || flashOn);              // שיחה / משימה / השדרן — גם שיר היוטיוב יורד
    if (stream) stream.setDuck(on, flashOn);                         // השידור החי: יורד בדיבור ובמבזק / פרסומת
    if (!A) return;
    const t = A.ac.currentTime;
    // קטע דיבור מוקלט במלחין (תוכנית / פרסומת) בזמן דיבור של משימה — כמעט שקט, כמו במבזק: אף פעם לא שני דוברים (r3-voice)
    const talkItem = on && radio && (((radio.nowPlaying() || {}).kind) === 'show' || ((radio.nowPlaying() || {}).kind) === 'ad');
    A.duckG.gain.setTargetAtTime(talkItem ? 0.02 : flashOn || on ? 0.28 : 1, t, on || flashOn ? 0.15 : 0.6);   // המוזיקה נשמעת מתחת לדיבור ולא נעלמת (סבב 4)
    subLevels();
  }

  /* ---------- טיימר: הרדיו והקולות (בלי api של מערכות אחרות) ---------- */
  let pumpN = 0;
  function pump() {
    if (!A) return;
    health.tick();
    voices.tick();
    if (pumpN++ % 2 === 0) { radio.tick(); shows.tick(); }
    if (!progressRead && pumpN > 30) {   // המשחק נטען משמירה: הפרקים שכבר נגמרו — בלי מהדורה
      progressRead = true;
      try { const pr = ctx.api('missions').progress(); if (pr) shows.chapterDone(pr.flags && pr.flags.story_complete ? 6 : (+pr.chapter || 1) - 1, true); } catch (e) { /* missions בגיבוי */ }
    }
    if (demo && demo.running) demo.tick();
    const el = performance.now() - perf.t0;
    if (el > 2000) {
      const rs = radio.stats(), sched = rs.schedMs - (perf.sched0 || 0); perf.sched0 = rs.schedMs;
      perf.perSec = ((perf.ms + sched) / el) * 1000; if (perf.perSec > perf.peakSec) perf.peakSec = perf.perSec; perf.max = Math.max(perf.max, perf.tickMax, rs.maxSliceMs);
      perf.totMs += perf.ms + sched; perf.totT += el;
      perf.ms = 0; perf.tickMax = 0; perf.t0 = performance.now();
    }
  }

  /* ---------- השדרן ---------- */
  function onSongStart(cid) {
    if (speakOn) duck(true);                                         // חזרה לשיר — הדאק הרגיל
    if (cid === 'kol_turbo' && kt) setTimeout(() => { if (kt) kt.songStart(); }, 0);   // פודקאסט זמין שוב — לוקחים את השידור בתחילת השיר
    const id = visOf(cid), s = stOf(id);                            // המלחין כגיבוי — בשם התחנה שהשחקן שומע
    ctx.emit('radio:ticker', { text: `${s ? s.name : id}${s && s.freq ? ' ' + s.freq : ''} · ${radio.nowPlaying() ? radio.nowPlaying().title : ''}`, station: id, kind: 'song' });
    if (!s || !s.host) return;
    hostCount++;
    if (hostCount >= hostNext || host.hasUrgent()) {
      hostCount = 0; hostNext = hostEvery[0] + Math.floor(Math.random() * (hostEvery[1] - hostEvery[0] + 1));
      setTimeout(hostTalk, 1400);
    }
  }
  /* קטע מוקלט מתחיל ברדיו (תוכנית / פרסומת / ג׳ינגל של תוכנית) → מסך הרדיו */
  function onItemStart(id, it) {
    if (speakOn) duck(true);                                         // קטע דיבור מתחיל בזמן דיבור של משימה — יורד עמוק
    if (it.kind === 'jingle' && it.prev && it.prev.show) return;     // ג׳ינגל הסיום — הכותרת כבר על המסך
    ctx.emit('radio:nowplaying', { station: id, title: it.title, kind: it.ad ? 'ad' : 'show', show: it.show || null, ad: it.ad || null });
    if (it.kind === 'voice' || !it.prev || !it.prev.show) ctx.emit('radio:ticker', { text: `קול טורבו · ${it.title}`, station: id, kind: it.ad ? 'ad' : 'show', show: it.show || null, ad: it.ad || null });
  }
  /* שורת מעבר של מרדכי (מצב המלחין) — לא ממשיכה אחרי יציאה מהרכב / מעבר תחנה */
  function stopHost(why) { if (hostVoice && voices && voices.alive(hostVoice)) voices.stop(hostVoice, why === 'station' ? 'switch' : 'word', why); hostVoice = null; }
  function hostTalk() {
    if (!radio || !radio.active || radio.station !== 'kol_turbo' || (kt && kt.owns()) || !voices || voices.busy() || radio.inShow() || (shows && shows.live()) || (radio.nowPlaying() || {}).kind === 'ad') return false;
    const line = host.next({ tod: ctx.clock.tod, weather });
    if (!line) return false;
    lastTalk = A ? A.ac.currentTime : 0;
    ctx.emit('radio:ticker', { text: 'מרדכי: ' + line.text, station: 'kol_turbo', kind: 'host', lineId: line.key });
    hostVoice = voices.say({ char: 'mordechai', text: line.text, lineId: line.key }, null, { channel: 'radio' });
    return true;
  }
  // שלב המוסך (לפרסומות של טורבו שגדלות עם השלבים — shows.json ads[].growth): מערכת growth, אחרת הדגל growth_stage של המשימות
  function growthStage() {
    try { if (ctx.status('growth')) { const n = +ctx.api('growth').stage(); if (n > 0) return n; } } catch { /* */ }
    try { return +ctx.api('missions').flag('growth_stage') || 1; } catch { return 1; }
  }
  /* ed — הפרק שנגמר עכשיו (המהדורה המלאה במבזק של התחנות האחרות) */
  function news(cat, urgent, ed) {
    if (flash && !demoMode) { try { flash.news(cat, urgent, ed || 0); } catch (e) { warn(e); } }
    let took = false;                                              // "קול טורבו" במצב פודקאסטים — המבזק שלה (flashKT)
    if (flashKT && !demoMode) { try { took = flashKT.news(cat, urgent, ed || 0); } catch (e) { warn(e); } }
    if (took) return;
    if (!host || !host.news(cat, urgent)) return;
    if (urgent && A && radio && radio.active && radio.station === 'kol_turbo' && A.ac.currentTime - lastTalk > 25) setTimeout(hostTalk, 1800);
  }

  /* ---------- אירועים → צלילים ---------- */
  function sfxAt(name, p, x, z, o) {
    if (!A || A.ac.state !== 'running') return false;
    const L = envBox.env ? envBox.env.lis : null;
    const y = L ? L.y - 1.5 : 1;
    return A.S.play(name, p, Object.assign({ pos: { x, y, z }, ref: 12, max: 160, prio: 3 }, o || {}));
  }
  const ui = (name, p, prio) => A && A.ac.state === 'running' && A.S.play(name, p || {}, { sub: 'ui', prio: prio || 4 });
  function bindEvents() {
    const on = (t, f) => ctx.on(t, f);
    on('npc:converse-start', () => { convOn = true; });
    on('npc:converse-end', () => { convOn = false; });
    on('vehicle:collision', (e) => {
      const mine = A && envBox.env && (e.vid === envBox.env.playerVid || e.otherVid === envBox.env.playerVid);
      const imp = +e.impulse || 0, big = imp > 22, p = { v: Math.min(1.5, 0.25 + imp / 40), glass: imp > 48 };
      if (mine) ui(big ? 'crash' : 'crashLight', p, 5); else if (Number.isFinite(e.x)) sfxAt(big ? 'crash' : 'crashLight', p, e.x, e.z);
    });
    on('vehicle:nitro', (e) => { if (cars) cars.nitroEvent(e.vid, e.on); });
    on('vehicle:landed', (e) => { const v = V().get(e.vid); const p = { v: Math.min(1.4, 0.35 + (+e.airtime || 0) * 0.6) }; if (envBox.env && e.vid === envBox.env.playerVid) ui('land', p, 4); else if (v) sfxAt('land', p, v.x, v.z); });
    on('vehicle:destroyed', (e) => { const v = V().get(e.vid); if (v) sfxAt('boom', { v: 1 }, v.x, v.z, { ref: 30, max: 500, prio: 5, echo: 0.3 }); });
    on('vehicle:in-water', (e) => { const v = V().get(e.vid); if (v) sfxAt('splashBig', { v: 1 }, v.x, v.z, { prio: 4 }); });
    on('vehicle:door', (e) => ui(e.open ? 'doorOpen' : 'doorClose', { v: 0.8 }, 3)); // הדלת של יוסף — בדיוק כשהיא נפתחת ונטרקת
    on('player:enter-vehicle', (e) => { if (e && SOFT.test(e.type)) return; if (e && e.anim) { setDriving(true); return; } ui('doorOpen', { v: 0.8 }, 3); if (A) A.S.play('doorClose', { v: 0.8 }, { sub: 'ui', prio: 3, at: A.ac.currentTime + 0.55 }); setDriving(true); });
    on('player:exit-vehicle', (e) => { const v = e && V().get(e.vid); if (v && SOFT.test(v.type)) { setDriving(false); return; } if (e && e.anim) { setDriving(false); return; } ui('doorOpen', { v: 0.8 }, 3); if (A) A.S.play('doorClose', { v: 0.7 }, { sub: 'ui', prio: 3, at: A.ac.currentTime + 0.5 }); setDriving(false); });
    on('money:changed', (e) => { if (e.reason === 'load' || !e.delta) return; ui(e.delta > 0 ? 'coin' : 'spend', { v: 0.8 }, 4); });
    // שריפה בעיר (traffic/fire.js): מרדכי אומר משפט ברדיו. מוקלט — במבזק; עוד לא הוקלט — אותו משפט בטקסט הרץ של הרדיו
    on('scene:event', (e) => {
      if (!e || e.kind !== 'fire' || (e.state !== 'start' && e.state !== 'out') || !host) return;
      const cat = 'fire_' + e.state;
      if (host.pick(cat, (k) => !!(voices && voices.isRecorded(k)))) { news(cat, true); return; }
      const l = host.pick(cat, null); if (l) ctx.emit('radio:ticker', { text: 'מרדכי: ' + l.text, station, kind: 'news', lineId: l.key });
    });
    on('mission:started', (e) => { ui('missionStart', { v: 0.8 }, 5); if (voices && e.id) voices.prefetch(String(e.id) + '.'); });
    on('mission:step', (e) => { if (e.index > 0) ui('ding', { v: 0.5 }, 4); });
    on('mission:completed', () => ui('missionPass', { v: 0.9 }, 5));
    on('mission:failed', () => ui('missionFail', { v: 0.9 }, 5));
    on('story:chapter', (e) => { const c = +e.chapter || 0; if (c > 1 && c < 7) { /* סוף פרק 6 כבר סופר ב-story_complete */ const fresh = shows.chapterDone(c - 1); news('chapter_' + (c - 1), true, fresh ? c - 1 : 0); } ui('level', { v: 0.8 }, 5); });
    on('story:flag', (e) => { if (e.name === 'north_call' && e.value) news('chapter_7', true, 0); /* סוף פרק 7 */ if ((e.name === 'ending' || e.name === 'game_complete' || e.name === 'story_complete') && e.value) { const fresh = shows.chapterDone(6); news('chapter_6', true, fresh ? 6 : 0); } });
    // צמיחת המוסך (מכונה 28 — growth:*): מבזק על כל שלב, על תחילת הבנייה, ועל העקיפה של מגה־מוטורס (data/radio/mordechai.json — growth_*)
    on('growth:building', () => news('growth_building', false));
    on('growth:stage', (e) => { const n = +(e && e.stage) || 0; if (n >= 2) news('growth_' + n, true); });
    on('growth:overtake', () => news('growth_overtake', true));
    on('race:started', () => { if (!A) return; const t = A.ac.currentTime; for (let i = 0; i < 4; i++) A.S.play('countdown', { go: i === 3, v: 0.9 }, { sub: 'ui', prio: 5, at: t + i }); });
    on('race:finished', (e) => { if (e.place === 1) { ui('cheer', { v: 0.6 }, 4); ui('level', { v: 0.8 }, 5); news('race_win', true); } else news('race_lose', true); });
    on('activity:collected', () => ui('ding', { v: 0.7 }, 4));
    on('activity:stunt', () => { ui('stunt', { v: 0.8 }, 4); news('stunt', false); });
    on('police:wanted', (e) => { wanted = +e.level || 0; if (e.level > (e.prev || 0)) ui('wantedUp', { v: 0.8 }, 5); if (e.level >= 2 && (e.prev || 0) < 2) news('police_chase', true); });
    on('police:escaped', () => { wanted = 0; ui('wantedClear', { v: 0.8 }, 5); news('police_lost', true); });
    on('police:busted', () => { wanted = 0; ui('busted', { v: 0.9 }, 5); });
    on('weather:changed', (e) => {
      const prev = weather; weather = e.kind || 'clear';
      const cat = weather === 'rain' ? 'weather_rain' : weather === 'storm' ? 'weather_storm' : weather === 'fog' ? 'weather_fog' : weather === 'snow' ? 'weather_snow' : prev === 'rain' || prev === 'storm' ? 'weather_sun' : null;
      if (cat) news(cat, weather === 'storm');
    });
    // r8-seasons: מרדכי על העונה החדשה, והתחזית בכתב — בבוקר להיום, בצהריים, בערב ובלילה למחר (רק כשהרדיו פועל)
    on('season:changed', (e) => news('season_' + e.id, false));
    on('clock:hour', (e) => {
      const h = +e.hour; if (demoMode || !radio || !radio.active || ![7, 13, 18, 21].includes(h)) return;
      try { const F = ctx.api('render').forecast(24), q = radioLine(F, ctx.clock.day + (h === 7 ? 0 : 1), h === 7 ? 'היום' : 'מחר'); if (q) ctx.emit('radio:ticker', { text: 'מרדכי: ' + q, station, kind: 'forecast' }); } catch { /* render בגיבוי */ }
    });
    on('clock:hour', (e) => { const h = +e.hour; if (!demoMode) shows.hour(h); if (h === 7) news('morning', false); else if (h === 18) news('evening', false); else if (h === 21) news('night', false); else if (h === 12 && Math.random() < 0.5) news('city_news', false); });
    on('ui:phone', (e) => ui(e.open ? 'phoneOpen' : 'phoneClose', { v: 0.8 }, 4));
    on('ui:map', () => ui('click', { v: 0.7 }, 4));
    on('ui:menu', () => ui('click', { v: 0.7 }, 4));
    on('ui:choice', () => ui('click', { v: 0.7 }, 4));
    on('traffic:hit', (e) => { if (Number.isFinite(e.x)) sfxAt('crashLight', { v: 0.7 }, e.x, e.z); });
    on('city:prop-broken', (e) => { if (Number.isFinite(e.x)) sfxAt('clank', { v: 0.8 }, e.x, e.z); });
    on('transit:arrived', (e) => { if (Number.isFinite(e.x)) sfxAt(e.type === 'steam' ? 'steamWhistle' : e.kind === 'freight' ? 'dieselHorn' : e.kind === 'train' ? 'trainHorn' : 'airBrake', { v: e.kind === 'train' ? 0.45 : 0.7 }, e.x, e.z, { ref: 20, max: 250, prio: 2 }); });
    on('core:mode', (e) => { mode = e.mode || 'play'; if (showP) showP.env(mode !== 'play' || document.hidden); applyMode(); if (radio) radio.setActive(radioLive()); syncSources(); ktNow(); });
    on('core:ready', () => setTimeout(() => { booted = true; syncSources(); }, 0));
    on('audio:voice-start', (e) => {
      const c = ytOn(), d = +e.duration || 0; if (c) c.voiceStart(e.id, d); if (flash) flash.voiceStart(e.id, d);
      if (flashKT) flashKT.voiceStart(e.id, d); if (kt) kt.voiceStart(e.id, d); if (talks) talks.voiceStart(e.id, d);
    });
    on('audio:voice-end', (e) => { const c = ytOn(); if (c) c.voiceEnd(e.id); if (flash) flash.voiceEnd(e.id); if (flashKT) flashKT.voiceEnd(e.id); if (kt) kt.voiceEnd(e.id, e); if (talks) talks.voiceEnd(e.id, e); });
    on('settings:changed', (e) => {
      if (e.key === '*' || VOL_KEYS[e.key]) applyVolumes();
      if (e.key === 'radioStation' && e.value !== station && valid(ALIAS[e.value] || e.value)) setStation(ALIAS[e.value] || e.value);
    });
  }
  function setDriving(on) {
    driving = !!on;
    listenChanged('exit-car');
  }
  /* רכב / אוזניות / חדר השתנו: מה שנשמע ממשיך מאותה נקודה, ומה שלא — נעצר. setActive / setEnv / setAudible לא עושים כלום כשהתשובה לא השתנתה */
  function listenChanged(why) {
    if (!listening()) stopHost(why);
    if (radio) radio.setActive(radioLive());
    subLevels();
    choirEnv();
    ktNow();
    tellListening();
  }
  /* מי משמיע את הרדיו עכשיו: 'car' | 'room' | 'headphones' | null (ברגל בלי אוזניות). גם כשהתחנה כבויה */
  const listenBy = () => (room ? 'room' : inCar() ? 'car' : head ? 'headphones' : null);
  const muffled = () => head && station !== 'off' && !room && !inCar();
  function tellListening() {
    const by = listenBy(), k = by + '|' + head;
    if (k === lisKey) return;
    lisKey = k;
    ctx.emit('radio:listening', { on: !!by, by, headphones: head });
  }
  function setHead(on) {
    on = !!on; if (on === head) return;
    head = on;
    listenChanged('headphones-off');
  }
  /* "קול טורבו" והשיחות: יציאה מהרכב / הפסקה — עוצרים מיד (לא מחכים לצעד הבא) */
  function ktNow() { try { if (kt) kt.tick(0); if (talks) talks.tick(); } catch (e) { warn(e); } }
  /* השחקן ברכב — לפי player (גם בלי הקשר שמע ובלי frame) */
  function inCar() {
    if (room) return true;                                         // בחדר עם רמקול (roomRadio) — כמו ברכב
    try { const m = P().mode ? P().mode() : null; if (m) return m === 'drive' && !onBike(); } catch (e) { /* player בגיבוי */ }
    return driving;
  }
  /* הרדיו נשמע לשחקן: ברכב (או בחדר עם רמקול), או באוזניות — בכל מקום */
  const listening = () => !concert && (head || inCar());
  // (r6-bikes) על אופניים: בלי רדיו ובלי דלתות
  function onBike() {
    try { const vid = P().vehicle ? P().vehicle() : null, v = vid ? V().get(vid) : null; return !!v && SOFT.test(v.type); } catch (e) { return false; }
  }
  /* תחנת יוטיוב: נשמעת ברכב במצב משחק (כמו כל תחנה). נבדק גם בלי הקשר שמע — יוטיוב לא צריך אותו. השידור החי — אותו דבר (וגם בקטע מצולם, כמו המלחין) */
  function choirEnv() {
    const c = ytOn(); if (c) c.setEnv(listening(), mode);
    if (stream) stream.setAudible(!document.hidden && ((mode === 'play' && listening()) || mode === 'cutscene'));
  }
  /* התחנה נבחרה (גם משמירה) / המקור התחלף (גיבוי) / מצב המשחק השתנה: יוטיוב מתחיל רק אחרי שהמשחק עלה ובמצב משחק (לא מאחורי מסך הפתיחה);
     השידור החי — כשהמשחק עלה; המלחין — מה שמתנגן בתחנה עכשיו (radioId). מעבר תחנה — מפרקים הכול (קודם את הישנה) */
  function syncSources() {
    const k = src(station);
    for (const [id, c] of yts) if (c.on && (id !== station || k !== 'yt')) c.stop();
    const c = k === 'yt' ? yts.get(station) : null;
    if (c && !c.on && booted && mode === 'play') c.start();
    if (stream) { const url = k === 'stream' && booted ? streamUrl(station) : null; if (url) stream.open(url); else stream.close(); }
    choirEnv();
    if (radio && !demoMode) radio.set(radioId(station), false);
  }
  /* המקור של התחנה התחלף לגיבוי (בשקט — בלי טוסט; המסך והטקסט הרץ מתעדכנים) */
  function fellBack(id, why) {
    if (id !== station) return;
    syncSources();
    const k = src(id), s = stOf(id) || {};
    ctx.emit('radio:source', { station: id, source: k, why: why || '' });
    if (k === 'stream') ctx.emit('radio:ticker', { text: `${s.name} · ${LIVE_BY}`, station: id, kind: 'info' });
  }
  /* המבזק יכול להתחיל: בתחנת יוטיוב — השיר מתנגן; בתחנת המלחין — הרדיו מתנגן ברכב */
  function flashReady() {
    if (mode !== 'play' || demoMode) return false;
    const k = src(station);
    if (!k || station === 'kol_turbo') return false;
    if (k === 'yt') { const c = yts.get(station); return !!(c && c.on && c.canHold()); }
    if (k === 'stream') return !!(stream && stream.playing()) && listening();
    const cid = composerFor(station);
    return !!cid && !!(A && radio && radio.active && radio.station === cid && A.ac.state === 'running') && listening();
  }
  /* המבזק / הפרסומת: יוטיוב — pause / ממשיכים; המלחין — duck עמוק */
  function flashHold(on, why) {
    flashOn = !!on;
    const c = ytOn(); if (c) c.hold(on, why);
    duck(speakOn);
  }
  /* מהדורת "חדשות טורבו" של הפרק — הכותרות (הקטע הראשון) מוקלטות; קטע שעוד לא הוקלט מחדש — מדלגים עליו */
  function edition(n) {
    const ed = editions.find((x) => x.afterChapter === n);
    const segs = ed ? (ed.segments || []).filter((x) => x && x.key).filter((x, i) => i === 0 || voices.isRecorded(x.key)) : [];
    if (!segs.length || !segs.every((x) => voices.isRecorded(x.key))) return null;
    return { keys: segs.map((x) => x.key), texts: segs.map((x) => x.text || ''), title: ed.title || '' };
  }
  /* המבזק (שתי המופעים): שורה ברדיו + הטקסט הרץ */
  function flashSay(q) {
    const ch = q.char || charOf(q.lineId, 'mordechai'), text = q.text || textOf(q.lineId) || '';
    if (q.ad && q.title) ctx.emit('radio:ticker', { text: q.title, station, kind: 'ad', lineId: q.lineId });
    else if (text) ctx.emit('radio:ticker', { text: (HOST_NAME[ch] || ch) + ': ' + text, station, kind: q.ad ? 'ad' : 'news', lineId: q.lineId });
    return voices.say({ char: ch, text, lineId: q.lineId }, null, { channel: 'radio', buf: q.buf || null });
  }

  /* ---------- r8: "קול טורבו" — פודקאסטים (kolturbo.js), המבזק שלה (flashKT), והשיחות בתחנות היוטיוב (talks.js) ---------- */
  function initKt(showsD, ktSongs, recorded) {
    const fast = ctx.test ? Math.max(1, +ctx.params.get('ktfast') || 1) : 1;      // בדיקות: הקטעים "בשקט" מהר יותר
    const audio = () => !!(A && A.ac.state === 'running');
    const canPlay = () => (A ? A.ac.state === 'running' : !!ctx.test && ctx.params.has('kt'));   // בלי שמע — רק בבדיקה (?test&kt), "בשקט"
    const rec = (k) => (audio() ? voices.isRecorded(k) : recorded(k));
    const tnow = (a) => (a && A ? A.ac.currentTime : ctx.clock.t);
    const est = (p) => readTime(p.text) / fast;
    const sayLong = (q, def) => voices.say({ char: q.char || def, text: q.text || '', lineId: q.lineId }, null,
      { channel: 'radio', buf: q.buf || null, offset: q.offset || 0, duration: q.duration || 0 });
    const ktSt = () => stationList.find((x) => x.id === 'kol_turbo') || { id: 'kol_turbo', name: 'קול טורבו' };
    kt = createKolTurbo({
      storage: ctx.storage,
      listening: ktListening, audio, canPlay, now: tnow, rec,
      buffer: (k) => voices.buffer(k),
      say: (q) => {
        if (q.host && q.text) ctx.emit('radio:ticker', { text: (HOST_NAME[q.char] || charNames.get(q.char) || q.char) + ': ' + q.text, station: 'kol_turbo', kind: 'host', lineId: q.lineId });
        return sayLong(q, 'mordechai');
      },
      stopVoice: (id, how) => voices.stop(id, how),
      busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
      chapter: () => chapNow,
      draw: (cat, ok) => (host ? host.draw(cat, ok) : null),
      musicy: (k) => musicy.has(k),
      tod: () => ctx.clock.tod,
      weather: () => weather,
      takeDue: () => (shows ? shows.takeDue() : null),
      atBreak: () => !!(flashKT && !demoMode && flashKT.atBreak()),
      flash: () => (flashKT ? flashKT.state() : null),
      memo: ytMemo,
      charName: (id) => charNames.get(id) || '',
      est,
      emit: (t, p) => ctx.emit(t, p),
      sync: () => { if (radio) radio.setActive(radioLive()); },
      // שיר מיוטיוב: מופע choir.js לשיר אחד (אותו נגן גלוי, אותה בדיקה מושתקת, אותו זיכרון חסומים); ההקדמה — שורה של מרדכי
      makeChoir(song, intro, hooks) {
        const own = song.intro && song.introText && rec(song.intro);
        const it = !own && intro && intro.key && textOf(intro.key) ? { intro: intro.key, introText: textOf(intro.key) } : {};
        const d = { songs: [{ ...song, credit: song.credit || song.artist || '', ...it }], host: {} };
        const memo = {
          blocked: (id) => ytMemo.blocked(id), good: (id) => ytMemo.good(id), note: (...a) => ytMemo.note(...a), state: () => ytMemo.state(),
          mark(id, ok, why, title) { ytMemo.mark(id, ok, why, title); if (!ok && id === song.id) hooks.blocked(); },   // חסום — ישר לפודקאסט הבא
        };
        const c = createChoir({
          id: 'kol_turbo', memo, test: !!ctx.test && !ctx.params.has('yt'),
          data: () => Promise.resolve(d),
          parent: () => (ctx.el && ctx.el.hud) || document.body,
          station: ktSt,
          emit: hooks.emit,
          toast: () => {},                                               // שיר שלא נפתח — בשקט
          say: (lineId, text) => {
            const ch = charOf(lineId, 'mordechai');
            ctx.emit('radio:ticker', { text: (HOST_NAME[ch] || ch) + ': ' + text, station: 'kol_turbo', kind: 'host', lineId });
            return voices.say({ char: ch, text, lineId }, null, { channel: 'radio' });
          },
          stopVoice: (id, how) => voices.stop(id, how),
          busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
          lineText: textOf,
          recorded: rec,
          talker: (id) => { const ch = charOf(id, 'mordechai'); return HOST_NAME[ch] || ch; },
          volume: () => { const f = (v) => Math.pow(Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.8)), 1.6); return f(ctx.settings.get('volumeMaster')) * f(ctx.settings.get('volumeMusic')); },
          off: () => setStation('off'),
          giveUp: hooks.giveUp,
          onBreak: hooks.onBreak,
          warn,
        });
        c.setEnv(listening(), mode); c.setDuck(speakOn);
        return c;
      },
    });
    kt.setData(showsD, ktSongs);
    flashKT = createFlash({
      now: () => ctx.clock.t,
      station: () => station,
      kind: (id) => (id === 'kol_turbo' && kt && kt.owns() ? 'yt' : null),   // כמו תחנת יוטיוב: דחוף — באמצע (עוצר), השאר — בהפסקה בין פריטים
      ready: () => mode === 'play' && !demoMode && kt.canHold(),
      listening: ktListening,
      busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
      lines: () => kt.flashLines() || flashData,
      recorded: rec,
      newsLine: (cat) => (host ? host.pick(cat, rec) : null),
      edition,
      buffer: (k) => voices.buffer(k),
      say: flashSay,
      stopVoice: (id, how) => voices.stop(id, how),
      hold: (on, why) => kt.hold(on, why),
      emit: (t, p) => { if (t === 'radio:flash' && p && p.on && p.edition && shows) shows.newsAired(); ctx.emit(t, p); },
      adLong: () => (shows ? shows.takeAd() : null),
      adShort: () => (host ? host.draw('ads', rec) : null),
    });
    talks = createYtTalks({
      storage: ctx.storage, station: () => station, listening: ytListening, audio, canPlay, now: tnow, rec,
      buffer: (k) => voices.buffer(k), est,
      say: (q) => sayLong(q, 'shmuel'),
      stopVoice: (id, how) => voices.stop(id, how),
      busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
      chapter: () => chapNow,
      choir: (sid) => yts.get(sid) || null,
      emit: (t, p) => ctx.emit(t, p),
      stationName: stName,
    });
    talks.setData(showsD);
    chapNow = doneCh();
  }

  /* הרדיו נשמע: ברכב, באוזניות, ברצף הבדיקה, ובקטע מצולם (סרט הפתיחה — המוזיקה של הסרט) */
  const radioOn = () => !concert && (driving || room || head || demoMode || mode === 'cutscene');
  /* המלחין נשמע: כמו radioOn, חוץ מ"קול טורבו" במצב פודקאסטים (שם — kolturbo.js) */
  const radioLive = () => radioOn() && !(kt && kt.mutes());
  /* "קול טורבו" נשמעת: ברכב או באוזניות, במצב משחק, התחנה הנוכחית */
  const ktListening = () => !demoMode && station === 'kol_turbo' && mode === 'play' && listening();
  const ytListening = (sid) => !demoMode && station === sid && mode === 'play' && listening();
  /* הפרקים שנגמרו (לפתיחת הפודקאסטים — afterChapter) */
  function doneCh() {
    let n = shows ? shows.state().done : 0;
    try { const pr = ctx.api('missions').progress(); if (pr) n = Math.max(n, pr.flags && pr.flags.story_complete ? 6 : Math.max(0, (+pr.chapter || 1) - 1)); } catch (e) { /* missions בגיבוי */ }
    return Math.min(6, n);
  }

  /* ---------- העולם: 20 פעמים בשנייה ---------- */
  function worldEnv() {
    const p = P(), mode0 = p.mode && p.mode(), vid = p.vehicle ? p.vehicle() : null, pos = p.position ? p.position() : null;
    const cam = Rn().camera ? Rn().camera() : null;
    let lis;
    if (cam && cam.matrixWorld) { const e = cam.matrixWorld.elements; lis = { x: e[12], y: e[13], z: e[14], fx: -e[8], fy: -e[9], fz: -e[10], ux: e[4], uy: e[5], uz: e[6] }; }
    else if (pos) lis = { x: pos.x, y: (pos.y || 0) + 3, z: pos.z, fx: Math.sin(pos.heading || 0), fy: 0, fz: -Math.cos(pos.heading || 0), ux: 0, uy: 1, uz: 0 };
    else lis = { x: 2000, y: 3, z: 2000, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0 };
    const w = Rn().weather ? Rn().weather() : null; if (w) weather = w;
    const Vs = V();
    let pk = null;
    if (vid) { const v = Vs.get(vid); if (v) pk = kindOf(v.type); }
    return {
      now: A.ac.currentTime, V: Vs, W: W(), playerVid: mode0 === 'drive' ? vid : null, playerMode: mode0, playerPos: pos, playerKind: pk, lis,
      wanted, horn: hornDown, weather: Rn().snowing && Rn().snowing() ? 'snow' : weather, tod: ctx.clock.tod, inCar: mode0 === 'drive', duck: 1, planes: planesNow(),
      kindOf, surface: (x, z) => { const c = ctx.api('city'); if (c.onRoad && c.onRoad(x, z)) return 'road'; const s = W().surfaceAt ? W().surfaceAt(x, z) : null; return SURF[s] || 'road'; },
    };
  }
  /* המטוסים: traffic.transit().planes אם הוא מערך של מיקומים; אחרת קריאה בלבד מהקבוצה 'transit' של traffic בסצנה (המטוסים — ילדים עם userData.strobe) */
  function planesNow() {
    try {
      const tr = ctx.api('traffic').transit ? ctx.api('traffic').transit() : null;
      if (tr && Array.isArray(tr.planes)) return tr.planes.filter((p) => p && Number.isFinite(p.x)).map((p, i) => ({ id: p.id || 'p' + i, x: p.x, y: p.y || 0, z: p.z }));
      const t = performance.now();
      if (!planeSrc && t - planeLook > 5000) { planeLook = t; const sc = Rn().scene ? Rn().scene() : null; planeSrc = sc && sc.getObjectByName ? sc.getObjectByName('transit') || null : null; }
      if (!planeSrc) return null;
      const out = [];
      for (const o of planeSrc.children) {
        if (!o.userData || !o.userData.strobe || !o.visible) continue;
        const e = o.matrixWorld.elements; out.push({ id: 'pl' + o.id, x: e[12], y: e[13], z: e[14] });
      }
      return out;
    } catch (e) { return null; }
  }
  function kindOf(type) {
    if (kinds.has(type)) return kinds.get(type);
    const s = V().spec ? V().spec(type) : null, k = (s && (s.form === 'tractor' ? 'truck' : s.kind)) || (/boat|yacht/.test(type) ? 'boat' : 'car');
    kinds.set(type, k); return k;
  }

  const api = {
    play(soundId, o = {}) {
      if (!A || A.ac.state !== 'running' || (!ONE[soundId] && !LOOP[soundId])) return null;
      const pos = Number.isFinite(o.x) && Number.isFinite(o.z) ? { x: o.x, y: Number.isFinite(o.y) ? o.y : 1, z: o.z } : null;
      const v = o.volume != null ? +o.volume : 1, h = 's' + nextHandle++, at = pos ? { pos, ref: o.ref || 10, max: o.max || 140, prio: o.prio || 3 } : { sub: 'ui', prio: 4 };
      if (o.loop || !ONE[soundId]) { loops.set(h, { name: soundId, p: { v, on: 1, rate: o.rate, ms: o.ms, d: o.d, mo: o.mo }, o: at }); return h; }
      return A.S.play(soundId, { v, rate: o.rate, d: o.d }, at) ? h : null;
    },
    /** לולאה במקום שזז או משתנה (מנופי הנמל): המיקום ו-mo (0..1, כמה המנוע עובד) מתעדכנים במקום, בלי הקצאה */
    tune(handle, x, y, z, mo) { const L = loops.get(handle); if (!L) return false; if (L.o.pos) { L.o.pos.x = x; L.o.pos.y = y; L.o.pos.z = z; } L.p.mo = mo; return true; },
    stop(handle) { loops.delete(handle); },
    /** צליל מתמשך שזז (רכבת, הצפירה של הכבאית): מקום, עוצמה ומהירות ms לידית שכבר מתנגנת — או רק x, y, z. false — הידית לא קיימת (צריך play מחדש) */
    move(handle, o, y, z) {
      const L = loops.get(handle); if (!L) return false;
      if (typeof o === 'number') { if (L.o.pos) { L.o.pos.x = o; L.o.pos.y = y; L.o.pos.z = z; } return true; }
      if (L.o.pos && Number.isFinite(o.x)) { L.o.pos.x = o.x; L.o.pos.y = o.y; L.o.pos.z = o.z; } if (o.volume != null) L.p.v = o.volume; if (o.ms != null) L.p.ms = o.ms; return true;
    },
    /** מקום שקט: רעשי העיר (רכבים, רוח, ציפורים) יורדים ל-k (0..1) ברכות; 1 — חזרה. לא נוגע בשיחות, בממשק וברדיו */
    quiet(k) { quietK = Math.max(0, Math.min(1, Number.isFinite(+k) ? +k : 1)); if (A && mode === 'play') subLevels(); return quietK; },
    /** מוזיקה כלית של מקום בעולם (מופע המזרקות של מגדל הרקיע, r3-skytower): spec של makeSong (המלחין התזמורתי — בלי שירה),
     *  מתנגנת בערוץ המוזיקה, בקטעים מוכנים; העוצמה (0..1) נקבעת מבחוץ לפי המרחק — musicVolume; stopMusic — דעיכה ועצירה. מחזיר ידית או null. */
    placeMusic(key, o = {}) {
      if (!A || A.ac.state !== 'running' || !o.spec) return null;
      api.stopMusic(key);
      const g = A.ac.createGain(); g.gain.value = Math.max(0, Math.min(1, +o.volume || 0)); g.connect(A.placeG);
      const player = renderer.playSpec(A.ac, g, o.spec, o.spec.len || 60);   // קטעים מוכנים מראש — לא סינתזה חיה על תהליכון השמע (r4)
      placed.set(key, { g, player });
      return key;
    },
    /** חוצץ מוכן (AudioBuffer) בערוץ המוזיקה — המקהלה של ערב הפתיחה (m29, ch56_choir_sound.js). at — בעוד כמה שניות מתחילים;
     *  offset — מאיזו שנייה בחוצץ. musicVolume / stopMusic עובדים גם כאן. מחזיר ידית או null. */
    placeBuffer(key, buffer, o = {}) {
      if (!A || A.ac.state !== 'running' || !buffer) return null;
      api.stopMusic(key);
      const g = A.ac.createGain(), s = A.ac.createBufferSource(); g.gain.value = Math.max(0, Math.min(1, +o.volume || 0)); g.connect(A.bus.bus.music);
      s.buffer = buffer; s.connect(g); s.start(A.ac.currentTime + Math.max(0, +o.at || 0), Math.max(0, +o.offset || 0));
      placed.set(key, { g, player: { stop: () => s.stop() }, t0: A.ac.currentTime + Math.max(0, +o.at || 0) - Math.max(0, +o.offset || 0) });
      return key;
    },
    /** ההופעה של פרחי שמיים (missions/actions/ch56_show.js): true — הרדיו והאוזניות שותקים עד הסוף; false — חוזרים */
    concert(on) { on = !!on; if (on === concert) return; concert = on; listenChanged('concert'); },
    /** הנגן הגלוי של ההופעה ("שידור חי מהכיכר") — מופע אחד. בלי יוטיוב בבדיקות, אלא אם ‎&yt=1‎ */
    showPlayer() {
      if (!showP) showP = createShowPlayer({ memo: ytMemo || createYtMemo(ctx.storage), test: !!ctx.test && !ctx.params.has('yt'), parent: () => (ctx.el && ctx.el.hud) || document.body, volume: musicVol, warn });
      return showP;
    },
    /** קובץ שמע של המקהלה, אם הבעלים שלח ברשות: data/radio/choir_show.bin (mp3 / m4a / ogg בשם הזה), או בחלקים choir_show_0.bin, _1.bin… → AudioBuffer או null. פעם אחת, ונשמר רק עד dropShowFile */
    showFile() {
      if (showBuf === undefined) showBuf = (async () => {
        const L = ctx.data.list ? await Promise.resolve(ctx.data.ready && ctx.data.ready()).then(() => ctx.data.list('radio/choir_show')) : [];
        if (!L.length || !A) return null;
        const num = (f) => +((f.match(/_(\d+)\.bin$/) || [])[1] || 0), P2 = await Promise.all(L.slice().sort((a, b) => num(a) - num(b)).map((f) => fetch('./data/' + f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f))))));
        const all = new Uint8Array(P2.reduce((n, b) => n + b.byteLength, 0)); let at = 0; for (const b of P2) { all.set(new Uint8Array(b), at); at += b.byteLength; }
        return A.ac.decodeAudioData(all.buffer);
      })().catch((e) => { warn(e); return null; });
      return showBuf;
    },
    dropShowFile() { showBuf = undefined; },
    showData: () => ctx.data.json('radio/choir.json'),
    /** באיזו שנייה נמצא החוצץ של placeBuffer (NaN — לא מתנגן) */
    bufferTime(key) { const p = placed.get(key); return p && p.t0 != null && A && A.ac.state === 'running' ? A.ac.currentTime - p.t0 : NaN; },
    musicVolume(key, v) { const p = placed.get(key); if (p && A) p.g.gain.setTargetAtTime(Math.max(0, Math.min(1, +v || 0)), A.ac.currentTime, 0.25); },
    stopMusic(key) {
      const p = placed.get(key); if (!p) return;
      placed.delete(key);
      try { if (A) p.g.gain.setTargetAtTime(0, A.ac.currentTime, 0.3); } catch (e) { /* */ }
      setTimeout(() => { try { p.player.stop(); p.g.disconnect(); } catch (e) { /* */ } }, 1500);
    },
    engine(vid, q = {}) { if (A && cars) cars.manual(vid, { rpm: +q.rpm || 900, load: q.load ?? 0.5, gear: q.gear || 1, slip: q.slip || 0, kmh: q.kmh, nitro: q.nitro || 0 }, A.ac.currentTime); },
    unlock,
    /** מצב הקשר השמע: 'none' (עוד לא נוצר), 'suspended' / 'running' / 'closed', או 'unavailable' (אין WebAudio) */
    /** הקופסה השחורה (core/blackbox_audio.js): הקשר השמע עצמו, או null */
    context: () => (A ? A.ac : null),
    sfxOut: () => (A ? A.bus.bus.sfx : null), // ערוץ האפקטים: מי שמסנתז צלילים משלו (חדרי הבריחה) עובר באותה עוצמה
    /** רדיו בחדר (אולפן קול טורבו — מכונה 63): true — התחנה נשמעת גם ברגל, כמו מרמקול; false ביציאה מהמבנה */
    roomRadio(on) {
      on = !!on; if (on === room) return;
      room = on;
      listenChanged('room');
    },
    /** האוזניות של יוסף: headphones() → דלוקות? · headphones(true / false) — הרדיו נשמע בכל מקום, עד שמכבים. הדלקה כשהרדיו כבוי — התחנה האחרונה */
    headphones(on) {
      if (on === undefined) return head;
      if (on && station === 'off') setStation(valid(lastOn) ? lastOn : 'kol_turbo');
      setHead(on);
      return head;
    },
    /** מי משמיע את הרדיו עכשיו: 'car' | 'room' | 'headphones' | null */
    listening: () => listenBy(),
    /** בחירת תחנה בטלפון: ברגל — האוזניות נדלקות לבד (אחרת לא שומעים כלום), ו"כבוי" מוריד אותן */
    pick(id) {
      const ok = setStation(id);
      if (ok && !inCar()) setHead(station !== 'off');
      return ok;
    },
    /** האם "קול טורבו" באמת נשמעת עכשיו (נורת "בשידור") */
    onAir() {
      if (!A || A.ac.state !== 'running' || !ktListening()) return false;
      return kt && kt.owns() ? kt.state().phase !== 'idle' : !!(radio && radio.active && radio.station === 'kol_turbo' && radio.nowPlaying());
    },
    ctxState: () => (A ? A.ac.state : unlockTried ? 'unavailable' : 'none'),
    /** טעינה מוקדמת של שורות מוקלטות (מפתחות) → Promise כשהן מפוענחות; lineReady — שורה מוכנה לניגון מיד; line — {char, text} */
    preload: (keys) => (voices ? voices.preload(keys) : Promise.resolve(false)),
    lineReady: (key) => !voices || voices.lineReady(key),
    line: (key) => (voices ? voices.line(key) : null),
    recorded: (key) => !!(voices && voices.isRecorded(key)), // יש הקלטה לשורה (rooms/kit_run.js — מי שאין לו, כתובית בלבד)
    stations: () => stationList.map((s) => ({ id: s.id, name: s.name })),
    station: () => station,
    setStation,
    nextStation() {
      const ids = stationList.map((s) => s.id).concat('off');
      return setStation(ids[(ids.indexOf(station) + 1) % ids.length]);
    },
    /** מה מתנגן: {station, title, kind, source: 'yt' | 'stream' | 'composer', fallback (המקור של התחנה לא עלה — הגיבוי), live, by, status} */
    nowPlaying() {
      if (station === 'off') return null;
      const k = src(station), s = stOf(station) || {};
      if (k === 'yt') { const t = talks && talks.nowPlaying(station); return { ...(t || yts.get(station).nowPlaying()), source: 'yt', long: !!s.long }; }
      if (k === 'stream') {
        const st = stream ? stream.state() : { phase: 'off' };
        return { station, title: liveTitle(s), kind: 'live', source: 'stream', live: true, by: LIVE_BY, sub: s.yt ? 'נעימות' : '', fallback: !!s.yt, status: st.phase };
      }
      if (station === 'kol_turbo' && kt && kt.owns()) return { ...(kt.nowPlaying() || { station, title: '' }), source: 'podcast' };
      const cid = composerFor(station), np = radio && cid && radio.station === cid ? radio.nowPlaying() : null;
      return { ...(np || { title: '' }), station, source: 'composer', fallback: !!(s.yt || s.url) };
    },
    ticker(text) { ctx.emit('radio:ticker', { text: String(text || ''), station }); },
    say(who, text, opts) {
      // שיחה נכנסת (missions/comms: kind 'call'): צלצול, והדיבור אחריו. שורות באותה שיחה (< 8 שנ׳ מהקודמת) — בלי צלצול
      const o = (who && typeof who === 'object' ? who : opts) || {};
      if (o.kind === 'call') {
        const t = performance.now();
        // שיחה חדשה מצלצלת, גם אם דיבור אחר נגמר רגע לפניה. בלי צלצול: אותה שיחה (גם אחרי שורה של מעל 8 שנ׳), או כשמישהו מדבר ממש עכשיו
        if (t - lastCall > 8000 && !voices.speaking() && !voices.inCall() && A && A.ac.state === 'running') { A.S.play('phoneRing', { v: 0.9 }, { sub: 'ui', prio: 5 }); opts = { ...(opts || {}), pre: 2.3 }; }
        lastCall = t;
      }
      return voices.say(who, text, opts);
    },
    speaking: () => !!(voices && voices.speaking()),
    /** how: 'word' (ברירת מחדל — עד סוף המילה), 'sentence' (עד סוף המשפט, 3 שנ׳) */
    stopVoice(id, how, why) { if (voices) voices.stop(id, how, why || 'mission'); },
    /** הקול עוד מחכה / מתנגן (רשת הביטחון של המשימות לא עוצרת אותו באמצע) */
    voiceAlive: (id) => !!(voices && voices.alive(id)),
    /** תחנת היוטיוב הפעילה ("פרחי שמיים" / "רדיו לולי"): המצב — {on, station, stationName, phase, title, credit, msg, err, playing, visible, docked,
        talking, talker, held (מבזק), index, total, songs[]…}; null כשאף תחנת יוטיוב לא נבחרה */
    choir: () => { const c = ytSt(); if (!c) return null; const i = c.info(true); const t = talks && talks.nowPlaying(i.station); if (t) i.talk = t; return i; },
    /** תחנת היוטיוב הפעילה: לשיר הבא (true אם עבר); "קול טורבו" — השיר נגמר, ממשיכים לפודקאסט */
    choirSkip: () => { if (kt && station === 'kol_turbo' && kt.skip()) return true; const c = ytSt(); return !!(c && c.skip()); },
    /** תחנת היוטיוב הפעילה: המקום לנגן באפליקציית הרדיו בטלפון (אלמנט, לפחות 200×200) — או null: חזרה לחלון הקטן בפינה */
    choirDock: (el) => { const c = ytOn(); return !!(c && c.dock(el || null)); },
    /** "קול טורבו" (r8): {mode: 'pod' | 'legacy', phase, now (מה מתנגן), pods[] (state: now / heard / locked / norec), segs, songs, song (הנגן של השיר)}; null — כבוי (בבדיקות בלי &kt) */
    kolTurbo: () => { if (!kt) return null; const i = kt.info(); const c = kt.choir(); i.song = c && c.on ? c.info(false) : null; return i; },
  };
  function setStation(id) {
    id = ALIAS[id] || id;
    if (!valid(id)) return false;
    if (id === station) return true;
    if (songYt(id) && !songYt(station)) prevStation = station;   // אם יוטיוב לא עובד כאן — חוזרים אליה (לתחנות האחרות יש גיבוי משלהן)
    if (kt) kt.stationChanged();                                 // שיר — נגמר; פודקאסט — נעצר וממשיך כשחוזרים (לפני ה-abort של המבזק)
    stopHost('station');
    if (flashKT) flashKT.abort();
    if (talks) talks.abort();
    if (flash) flash.abort();                                    // מבזק באמצע — נגמר עם התחנה
    station = id; if (id !== 'off') lastOn = id;
    ctx.settings.set('radioStation', id);
    ctx.emit('radio:station', { id, name: stName(id) });
    if (radio && !demoMode) { const live = radioLive(); if (!live) radio.setActive(false); radio.set(radioId(id), true); if (live) radio.setActive(true); }
    syncSources();
    subLevels();
    return true;
  }

  return {
    id: 'audio',
    needs: ['core'],
    async init(c) {
      ctx = c;
      registerMore();
      demoMode = ctx.test && ctx.params.get('test') === 'audio';
      const opt = (f) => Promise.resolve().then(() => ctx.data.json(f)).catch(() => null);
      const [sd, md, showsD, fd, ktSongs, chD, sdat] = await Promise.all([ctx.data.json('radio/stations.json'), ctx.data.json('radio/mordechai.json'), ctx.data.json('radio/shows.json'),
        opt('radio/flash.json'), opt('radio/kolturbo_songs.json'), opt('story/characters.json'), opt('radio/streams.json')]);
      for (const c of (chD && chD.characters) || []) if (c && c.id) charNames.set(c.id, c.short || c.name || '');
      for (const x of (sdat && sdat.streams) || []) if (x && x.id && x.url) streamData[x.id] = x;
      flashData = { breakin: (fd && fd.breakin) || [], back: (fd && fd.back) || [] };
      editions = (showsD && showsD.news) || [];
      if (sd && Array.isArray(sd.stations) && sd.stations.length) {
        stationList = sd.stations.slice().sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((s) => ({ id: ALIAS[s.id] || s.id, name: s.name, freq: s.freq || '', color: s.color || '', host: s.host || null, tagline: s.tagline || '', titles: s.songTitles || [],
            yt: s.source === 'youtube', long: !!s.long, songs: s.songs || null, url: s.source === 'stream' ? (streamData[s.stream || s.id] || {}).url || null : null, fallbackStream: null,
            composer: s.source ? (s.composer ? ALIAS[s.composer] || s.composer : null) : ALIAS[s.id] || s.id }));
        // המלחין: התחנות בלי source (קול טורבו), והגיבויים (composers — klasi, simcha; לא תחנות)
        composerList = sd.stations.filter((s) => !s.source).concat(sd.composers || [])
          .map((s) => ({ id: ALIAS[s.id] || s.id, name: s.name, freq: s.freq || '', host: s.host || null, tagline: s.tagline || '', titles: s.songTitles || [] }));
        const k = sd.stations.find((s) => s.hostTalk && Array.isArray(s.hostTalk.everySongs));
        if (k) hostEvery = k.hostTalk.everySongs;
      }
      host = createHost(md);
      for (const c of (md && md.categories) || []) for (const ln of c.lines || []) if (ln && ln.id) { hostLines.set(ln.id, ln.text); if (/שיר|מוזיק|מנגינ|תווים|ניגון|להקה|תקליט|פזמון/.test(ln.text || '')) musicy.add(ln.id); }
      voices = createVoices({ emit: (t, p) => ctx.emit(t, p), data: ctx.data, ac: () => (A ? A.ac : null), out: () => (A ? A.bus.bus.voice : null), onSpeak: duck, onError: warn, conversing: () => convOn });
      await voices.load();
      shows = createShows({ voices, ac: () => (A ? A.ac : null), radio: () => radio, emit: (t, p) => ctx.emit(t, p), onError: warn,
        listening: () => !!(A && radio && radio.active && radio.station === 'kol_turbo' && A.ac.state === 'running'),
        director: () => !!(kt && kt.owns()),
        growth: () => growthStage() });
      shows.setData(showsD);
      const s = ALIAS[ctx.settings.get('radioStation')] || ctx.settings.get('radioStation');
      if (s && valid(s)) { station = s; if (s !== 'off') lastOn = s; }
      try { const w = ctx.api('render').weather(); if (w) weather = w; } catch (e) { /* render בגיבוי */ }
      bindEvents();
      // רק שורות מוקלטות (‎?test&rec=all‎ — בבדיקות בלבד: כל שורה נחשבת מוקלטת, כדי לבדוק את הרצף לפני שההקלטות מגיעות)
      const recAll = !!ctx.test && ctx.params.get('rec') === 'all';
      const recorded = (id) => { if (recAll) return true; try { return !voices || !voices.isRecorded || voices.isRecorded(id); } catch (e) { return false; } };
      ytMemo = createYtMemo(ctx.storage);
      // "קלאסי": הגיבוי הראשון — "נעימות" בשידור חי (fallbackStream בקובץ ההקלטות; קובץ קטן, נקרא מיד)
      for (const cs of stationList.filter((x) => x.yt && x.long && x.songs)) {
        Promise.resolve(ctx.data.json(cs.songs)).then((d) => { cs.fallbackStream = (d && d.fallbackStream) || null; }).catch(() => {});
      }
      for (const cs of stationList.filter((x) => x.yt && x.songs)) {
        yts.set(cs.id, createChoir({
          id: cs.id,
          long: cs.long,
          skipText: cs.long ? 'להקלטה הבאה' : '',
          goneMsg: cs.long ? 'יוטיוב לא זמין כאן — ממשיכים בשידור גיבוי' : '',
          memo: ytMemo,
          test: !!ctx.test && !ctx.params.has('yt'),
          data: () => voices.whenLines().then(() => ctx.data.json(cs.songs)),
          parent: () => (ctx.el && ctx.el.hud) || document.body,
          station: () => cs,
          emit: (t, p) => ctx.emit(t, p),
          toast: (text, o) => { try { const U = ctx.api('ui'); if (U && U.toast) U.toast(text, o); } catch (e) { /* ui בגיבוי */ } },
          say: (lineId, text) => {
            const ch = charOf(lineId, cs.host);
            ctx.emit('radio:ticker', { text: (HOST_NAME[ch] || ch) + ': ' + text, station: cs.id, kind: 'host', lineId });
            return voices.say({ char: ch, text, lineId }, null, { channel: 'radio' });
          },
          stopVoice: (id, how) => voices.stop(id, how),
          busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
          lineText: textOf,
          recorded,
          talker: (id) => { const ch = charOf(id, cs.host); return HOST_NAME[ch] || ch; },
          volume: musicVol,
          off: () => setStation('off'),
          // why: 'api' — הנגן של יוטיוב לא עלה כאן (כל תחנות היוטיוב הארוכות — ישר לגיבוי); 'songs' / 'blocked' — הסרטונים של התחנה חסומים
          giveUp: (why) => {
            if (why === 'api') ytApiDead = true;
            if (cs.long) { ytGone.add(cs.id); fellBack(cs.id, why); return; }
            setStation(prevStation && !songYt(prevStation) ? prevStation : 'kol_turbo');
          },
          onBreak: () => !!(!demoMode && station === cs.id && ((flash && flash.atBreak()) || (talks && talks.atBreak(cs.id)))),
          warn,
        }));
      }
      stream = createStream({
        volume: musicVol,
        fake: ctx.test && !ctx.params.has('stream') ? 'ok' : ctx.test && ctx.params.get('stream') === 'fail' ? 'fail' : null,
        forceJs: ctx.params.get('hls') === 'js',
        parent: () => (ctx.el && ctx.el.hud) || document.body,
        store: ctx.storage,
        linger: ctx.test ? +ctx.params.get('linger') || 0 : 0,
        warn, onStall: (phase, ms, why) => ctx.emit('audio:stall', { src: 'stream', phase, ms: Math.round(ms), why: why || '' }),
        // לא עלה (חסום / אין רשת / אין CORS) — בשקט לגיבוי, ולא מנסים שוב באותו ביקור
        onFail: (url, why) => { streamDead.add(url); const id = stationList.find((s) => s.id === station && streamUrl(s.id) === url) ? station : null; if (id) fellBack(id, why); },
        onPlaying: () => {
          const s = stOf(station) || {};
          ctx.emit('radio:nowplaying', { station, title: liveTitle(s), kind: 'live', live: true, by: LIVE_BY });   // ב-HUD: שם התחנה, ומתחתיו — "בשידור חי מקול חי מיוזיק"
          ctx.emit('radio:ticker', { text: `${s.name}${s.freq ? ' ' + s.freq : ''} · ${LIVE_BY}${s.yt ? ' (נעימות)' : ''}`, station, kind: 'song' });
        },
      });
      syncSources();
      flash = createFlash({
        now: () => ctx.clock.t,
        station: () => station,
        kind: stKind,
        ready: flashReady,
        listening: () => mode === 'play' && listening() && stKind(station) !== null,
        busy: () => voices.engaged(), alive: (id) => voices.alive(id), at: (id) => voices.at(id),
        lines: () => { const c = yts.get(station); const bi = c && c.on ? c.lines('breakin') : []; return bi.length ? { breakin: bi, back: c.lines('back') } : flashData; },
        recorded,
        newsLine: (cat) => (host ? host.pick(cat, recorded) : null),
        edition,
        buffer: (k) => voices.buffer(k),
        say: flashSay,
        stopVoice: (id, how) => voices.stop(id, how),
        hold: flashHold,
        emit: (t, p) => ctx.emit(t, p),
        // פרסומות — אותו סבב כמו ב"קול טורבו": הארוכות מהשקית של shows.js, הקצרות מהסבב של host.js; רק מוקלטות
        adLong: () => (shows ? shows.takeAd() : null),
        adShort: () => (host ? host.draw('ads', recorded) : null),
      });
      if (!ctx.test || ctx.params.has('kt')) initKt(showsD, ktSongs, recorded);
      const u = () => unlock();
      for (const t of ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend']) { window.addEventListener(t, u, { capture: true, passive: true }); domL.push([window, t, u]); }
      const vis = () => { const c = ytOn(); if (c) c.setHidden(document.hidden); if (showP) showP.env(mode !== 'play' || document.hidden); choirEnv(); if (!A) return; if (document.hidden) A.ac.suspend().catch(() => {}); else health.wake(); };
      document.addEventListener('visibilitychange', vis, true); domL.push([document, 'visibilitychange', vis]);
      if (demoMode) demo = createDemo({ get A() { return A; }, get cars() { return cars; }, get radio() { return radio; }, get shows() { return shows; }, get planes() { return planes; }, api, emit: (t, p) => ctx.emit(t, p), on: (t, f) => ctx.on(t, f), params: ctx.params, envBox });
      perf.t0 = performance.now();
    },
    update(dt) {
      measure(() => {
        // R: לחיצה קצרה מחליפה תחנה — בשחרור (r2-unstuck: החזקה ארוכה של R = "תקוע?" בשומר של השחקן, והיא נבלעת)
        if (ctx.input.down('radio')) radioHold += dt;
        else {
          const rel = ctx.input.released ? ctx.input.released('radio') : ctx.input.pressed('radio');
          if (rel && radioHold < 0.6) { const p = P(); if ((p.mode && p.mode() === 'drive' && !onBike()) || head) api.nextStation(); }   // ברגל ועל אופניים — רק באוזניות
          radioHold = 0;
        }
        if ((choirAcc += dt) >= 0.25) {
          const d = choirAcc; choirAcc = 0; choirEnv(); tellListening(); if (flash) flash.tick();
          if (kt) { chapNow = doneCh(); flashKT.tick(); kt.tick(d); talks.tick(); }
        }
        hornDown = ctx.input.down('horn');
        if (mode === 'play' && shows) shows.update(dt);
        voices.update(dt);
      });
    },
    frame(alpha, real) {
      if (!A) return;
      measure(() => {
        const dt = Math.min(0.25, real || 0.016);
        frameAcc += dt; lisAcc += dt; activeAcc += dt;
        if (lisAcc >= 1 / 30 || !envBox.env) {
          lisAcc = 0;
          if (!demoMode) {
            const env = worldEnv(); envBox.env = env;
            const L = env.lis; A.S.setListener({ x: L.x, y: L.y, z: L.z }, { x: L.fx, y: L.fy, z: L.fz }, { x: L.ux, y: L.uy, z: L.uz });
          }
        }
        if (frameAcc >= 0.05) { frameAcc = 0; if (!demoMode) A.S.tick(); }
        if (activeAcc >= 0.25) { activeAcc = 0; if (!demoMode) { const m = P().mode ? P().mode() : null; const on = m === 'drive' && !onBike(); if (on !== driving) setDriving(on); } }
      });
    },
    save: () => ({ station, head, shows: shows ? shows.save() : null, kt: kt ? kt.save() : null }),
    load(slice) { setHead(!!(slice && slice.head)); if (slice && slice.shows && shows) shows.load(slice.shows); if (slice && slice.kt && kt) kt.load(slice.kt); if (slice && slice.station && valid(ALIAS[slice.station] || slice.station)) setStation(ALIAS[slice.station] || slice.station); },
    snapshot() {
      const out = { unlocked: !!A, ctx: A ? A.ac.state : 'none', station, title: (api.nowPlaying() || {}).title || '', speaking: api.speaking(), driving, headphones: head, listening: listenBy() };
      out.source = { kind: src(station), composer: composerFor(station), dead: [...streamDead], ytGone: [...ytGone], ytApiDead };   // ?diag: מה מתנגן בתחנה, ומה נכשל בביקור הזה
      if (stream) out.stream = stream.state();
      const yc = ytOn(); if (yc) out.choir = yc.info(false);
      if (ytMemo) out.yt = ytMemo.state();                          // ?diag: מה נבדק, מה נחסם, מה עבר
      if (flash) out.flash = flash.state();
      if (shows) out.shows = shows.state();
      if (kt) { out.kt = kt.state(); out.ktFlash = flashKT.state(); out.talks = talks.state(); }
      if (voices) out.flow = voices.flow();                         // מה נעצר לאחרונה, איפה ולמה
      if (!A) return out;
      const mx = A.S.state();
      out.mixer = { voices: mx.voices, loops: mx.loops, peak: mx.peak, dropped: mx.dropped, errs: mx.errs };
      out.level = levels();
      out.health = health.state();
      out.radio = (() => { const s = radio.stats(); return { renders: s.renders, renderMs: Math.round(s.renderMs / Math.max(1, s.renders)), schedMs: Math.round(s.schedMs / Math.max(1, s.renders)), maxSliceMs: r2(s.maxSliceMs), starved: s.starved, late: s.late, lateMs: s.lateMs, repeats: s.repeats, gaps: s.gaps, gapMs: s.gapMs, chunks: s.chunks, songs: s.songs, jingles: s.jingles }; })();
      out.duck = r2(A.duckG.gain.value);                           // המלחין: 1 — מלא, 0.28 — מתחת לדיבור
      out.engines = cars.stats();
      out.amb = amb.state();
      out.planes = planes.stats();
      out.voice = { current: voices.current(), ...voices.stats() };
      out.cpu = { msPerSec: r2((perf.totMs / Math.max(1, perf.totT)) * 1000), peakMsPerSec: r2(perf.peakSec), msPerFrame: r2((perf.totMs / Math.max(1, perf.totT)) * 1000 / 60), maxTickMs: r2(perf.max), over8: perf.over8 + ((radio && radio.stats().over8) || 0), top: perf.top.slice() };
      if (demo) out.demo = demo.state();
      return out;
    },
    dispose() {
      for (const [el, t, f] of domL) el.removeEventListener(t, f, true);
      domL.length = 0;
      if (pumpTimer) clearInterval(pumpTimer);
      if (demo) demo.stop();
      try { voices && voices.stopAll(); } catch (e) { /* */ }
      try { radio && radio.dispose(); } catch (e) { /* */ }
      for (const c of yts.values()) { try { c.stop(); } catch (e) { /* */ } }
      try { stream && stream.close(); } catch (e) { /* */ }
      try { flash && flash.abort(); } catch (e) { /* */ }
      try { if (kt) { kt.stop(); flashKT.abort(); talks.abort(); } } catch (e) { /* */ }
      if (A) { const ac = A.ac; A = null; try { ac.close(); } catch (e) { /* */ } }
    },
    api,
  };

  function levels() {
    const rms = (a) => { a.getFloatTimeDomainData(A.buf.subarray(0, a.fftSize)); let s = 0; for (let i = 0; i < a.fftSize; i++) s += A.buf[i] * A.buf[i]; return Math.sqrt(s / a.fftSize); };
    const db = (x) => (x > 1e-6 ? Math.round(20 * Math.log10(x) * 10) / 10 : -120);
    return { master: db(rms(A.ana)), music: db(rms(A.taps.music)), voice: db(rms(A.taps.voice)), sfx: db(rms(A.taps.sfx)), radio: db(rms(A.taps.radio)) }; // radio — הרדיו בלבד (אחרי duck/pause), בלי רעשי העיר שעל אותו ערוץ
  }
}

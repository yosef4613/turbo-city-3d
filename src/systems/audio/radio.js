/* ===== src/systems/audio/radio.js — הרדיו: 3 תחנות, מוזיקה אינסופית מהמלחין התזמורתי (סבב 2) =====
   איך זה עובד (PLAN 12.11 — "יצירת המוזיקה ... בקטעים מראש, לא חוסמת פריים"):
   - כל שיר הוא spec של המלחין (lib/songs.js → makeSong) עם זרע חדש — כל שיר אחר, בלי סוף. בין השירים: ג׳ינגל של התחנה,
     וב"קול טורבו" — השדרן מרדכי מדבר על הפתיחה של השיר הבא (המוזיקה מונמכת — זה בערוץ הקולות, ראו voices.js).
   - השיר מתנגן בקטעים: כל קטע (6, 12, ואז 24 שניות) מרונדר ב-OfflineAudioContext משלו — הסינתזה רצה מחוץ ל-thread הראשי,
     ובסוף הקטע ההקשר נזרק כולו (אין "דליפה" של צמתים בהאזנה של שעות). את הצמתים של הקטע בונים בפרוסות של ~3 מ"ש (לא חוסם פריים).
     כל קטע כולל את התווים שמתחילים בו + 3 שניות של "זנב" (שחרור והד); הזנב חופף לקטע הבא — חיבור פשוט, בדיוק כמו רינדור רציף.
   - קצב הדגימה של הקטעים 30 קה"ץ (רוחב פס 15 קה"ץ — כמו רדיו FM), כדי לחסוך חישוב וזיכרון.
   - החלפת תחנה: רחש כוונון קצר, ואז — אם כבר שמענו את התחנה — ממשיכים את השיר מהמקום שבו עזבנו; אחרת ג׳ינגל ושיר חדש.
     הג׳ינגלים מרונדרים פעם אחת ונשמרים, כך שההחלפה מיידית.
   - כשהשחקן יוצא מהרכב או מכבה את הרדיו — הרינדור נעצר (אפס חישוב), והמיקום בשיר נשמר. ===== */
import { DC } from './dc.js';
import { createComposer } from './lib/composer.js';
import { makeSong, JINGLE } from './lib/songs.js';
import { ONE } from './lib/sfxlib.js';

const SR = 30000, LEAD = 0.05, TAIL = 3, AHEAD = 22, SLICE_MS = 3, XFADE = 0.35;
const WET_MASTER = Math.pow(0.8, 1.6) * 0.95, WET_COMP = 1.8;   // ההד החי: עוצמת המאסטר של המלחין, ופיצוי על הקומפרסור — נמדד (A/B על 4 שירים: אותו RMS כולל בטווח ~1%)
const CHUNK = [6, 12, 24];

/* הג׳ינגלים (לפי data/radio/stations.json): קול טורבו — מהמחצבה; קלאסי — פיציקטו וקרן יער; שמחה — טריל קלרינט בפרייגיש ושתי נקישות תוף */
export const JINGLES = {
  kol_turbo: JINGLE,
  classic: {
    len: 3.2,
    cues: [{ t0: 0, t1: 2.6, bpm: 84, ch: 'D G A D:2', cb: 1, pad: 'str', padV: 0.4, bass: 'cello', pulse: 'pizz', pulseR: 0.5, pulseV: 0.55, v: 0.85, end: 'swell',
      mel: { i: 'horn', s: 'D4:.5 F#4:.5 A4:.5 D5:2.5', v: 0.75, dbl: 'str', dblV: 0.3 } }],
    notes: [[1.45, 'harp', 'D5', 1.4, 0.45], [1.55, 'harp', 'F#5', 1.3, 0.4], [1.65, 'harp', 'A5', 1.2, 0.4], [1.5, 'timp', 'D2', 1, 0.6]],
  },
  simcha: {
    len: 2.8,
    cues: [{ t0: 0, t1: 2.2, bpm: 132, ch: 'D Gm D:2', cb: 1, bass: 'walk', bassLo: 38, v: 0.85, end: 'hit',
      mel: { i: 'clar', s: 'D5:.25 Eb5:.25 F#5:.25 G5:.25 A5:.25 Bb5:.25 A5:.5 D6:1.75', v: 0.75, dbl: 'str', dblV: 0.35 } }],
    notes: [[1.62, 'snare', 'C4', 0.2, 0.7], [1.86, 'snare', 'C4', 0.2, 0.8], [1.86, 'kick', 'C2', 0.3, 0.8]],
  },
};
const STYLE = { kol_turbo: 'turbo', classic: 'classic', simcha: 'simcha' };
const SONG_LEN = { kol_turbo: [100, 150], classic: [120, 190], simcha: [110, 170] };
const JINGLE_EVERY = { kol_turbo: [1, 2], classic: [2, 3], simcha: [2, 3] };

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * createRadio(o) — o: { ac, out (GainNode → ערוץ המוזיקה), emit(type, payload), store {get,set}, stations [{id,name,freq,tagline,host,titles}],
 *   night() → bool, onSongStart(stationId, item) → (קריאה לשדרן), onStat(k) }
 */
export function createRadio(o) {
  const { ac } = o;
  const planner = createComposer(null);                        // build() בלבד — טהור, בלי הקשר
  const stations = new Map();
  const saved = (o.store && o.store.get()) || {};
  const base = saved.base || (Math.floor(Math.random() * 1e9) >>> 0);
  for (const s of o.stations) {
    const R = mulberry(hash(s.id) ^ base);
    const perm = s.titles.map((_, i) => i); for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    stations.set(s.id, { ...s, style: STYLE[s.id] || 'turbo', n: (saved.n && saved.n[s.id]) || 0, perm, sinceJingle: 0, jingleEvery: 1, resume: null, cur: null });
  }
  const st = { station: null, active: false, gen: 0, sess: null, prod: null, items: [], chunks: [], busyGen: -1, inflight: 0, fx: null, jingles: {},
    stats: { renders: 0, renderMs: 0, schedMs: 0, late: 0, maxSliceMs: 0, starved: 0, songs: 0, over8: 0 } };

  const keep = () => { try { const n = {}; for (const [id, s] of stations) n[id] = s.n; o.store && o.store.set({ base, n }); } catch (e) { /* אחסון לא זמין */ } };

  /* ---------- שירים ופריטים ---------- */
  function newSong(s) {
    const seed = (hash(s.id + ':' + s.n) ^ base) >>> 0, R = mulberry(seed);
    const [l0, l1] = o.songLen || SONG_LEN[s.id] || [110, 160], len = Math.round(l0 + R() * (l1 - l0));
    const spec = makeSong(s.style, seed, len);
    if (o.night && o.night()) for (const c of spec.cues) c.bpm = Math.round(c.bpm * (s.style === 'turbo' ? 0.88 : 0.94));   // בלילה — לאט יותר
    const L = s.titles.length, cyc = Math.floor(s.n / Math.max(1, L));
    const title = L ? s.titles[s.perm[s.n % L]] + (cyc ? ' · גרסה ' + (cyc + 1) : '') : spec.title;
    s.n++; keep(); st.stats.songs++;
    return { kind: 'song', st: s.id, spec, len, title, events: null, T0: null, prev: null, gain: 1 };
  }
  /* פריט של קול מוקלט (תוכנית, פרסומת): buf מוכן, בלי רינדור */
  function voiceItem(sid, p) {
    if (p.kind === 'jingle') {
      const sp = JINGLES[sid] || JINGLE;
      return { kind: 'jingle', st: sid, spec: sp, len: sp.len, title: p.title || '', events: null, T0: null, gain: 1, show: p.show || null };
    }
    return { kind: 'voice', st: sid, buf: p.buf, len: p.buf.duration, title: p.title || '', T0: null, gain: p.gain || 1, show: p.show || null, ad: p.ad || null };
  }
  function nextItem(s, prev) {
    let it;
    if (s.cue && s.cue.length) { it = voiceItem(s.id, s.cue.shift()); it.prev = prev || null; return it; }
    if (prev && prev.kind === 'song' && o.breakItem) { const b = o.breakItem(s.id); if (b && b.buf) { it = voiceItem(s.id, b); it.prev = prev; return it; } }
    if (prev && prev.kind === 'song' && ++s.sinceJingle >= s.jingleEvery) {
      s.sinceJingle = 0; const [a, b] = JINGLE_EVERY[s.id] || [2, 3]; s.jingleEvery = a + Math.floor(Math.random() * (b - a + 1));
      it = { kind: 'jingle', st: s.id, spec: JINGLES[s.id] || JINGLE, len: (JINGLES[s.id] || JINGLE).len, title: s.name, events: null, T0: null, gain: 1 };
    } else it = newSong(s);
    it.prev = prev || null;
    return it;
  }
  const GAP = (k) => (k === 'jingle' ? 0.15 : k === 'voice' ? 0.05 : XFADE);
  const itemT0 = (it) => (it.T0 != null ? it.T0 : it.prev && itemT0(it.prev) != null ? (it.T0 = itemT0(it.prev) + it.prev.len - GAP(it.prev.kind)) : null);

  /* ---------- רינדור קטע ---------- */
  /* פרוסות זמן ב-thread הראשי: מחכים לזמן פנוי בין פריימים (requestIdleCallback, עד 200 מ"ש), ובכל פרוסה עובדים לפי הזמן הפנוי
     (2–6 מ"ש, ובדיקה אחרי כל תו — כדי שלא יעברו 8; ברירת מחדל 3). אם ה-thread "חנוק" (עברו > 120 מ"ש בין פרוסות — פריימים כבדים מאוד) — פרוסה של עד 20 מ"ש, כדי שהמוזיקה לא תאחר. */
  const hasIdle = typeof requestIdleCallback === 'function';
  const yieldNow = () => new Promise((r) => (hasIdle ? requestIdleCallback((d) => r(d), { timeout: 200 }) : setTimeout(() => r(null), 0)));
  function slicer() {
    let t0 = performance.now(), budget = SLICE_MS, starved = false;
    const stop = () => { const d = performance.now() - t0; st.stats.schedMs += d; if (starved) st.stats.starved++; else { if (d > st.stats.maxSliceMs) st.stats.maxSliceMs = d; if (d > 8) st.stats.over8++; } };
    return {
      async check() {
        if (performance.now() - t0 < budget) return;
        stop(); const tEnd = performance.now(), d = await yieldNow(), gap = performance.now() - tEnd;
        starved = gap > 120; budget = starved ? 20 : d && !d.didTimeout ? Math.max(2, Math.min(6, d.timeRemaining() - 1)) : SLICE_MS;
        t0 = performance.now();
      },
      end: stop,
    };
  }
  /* ההד של האולם והרעשים של המלחין — אותו מתכון כמו makeIR / fxBuild שב-lib/composer.js, אבל בפרוסות (בלי 50 מ"ש רצופים) */
  let fxP = null;
  function buildFx() {
    if (fxP) return fxP;
    fxP = (async () => {
      const mk = new OfflineAudioContext(1, 128, SR), n = Math.floor(SR * 2.8), ir = mk.createBuffer(2, n, SR), R = Math.random;
      const sl = slicer(), pause = () => sl.check();
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < n; i++) { const t = i / n; d[i] = (R() * 2 - 1) * Math.pow(1 - t, 3.2) * (t < 0.012 ? 0 : 1); if ((i & 2047) === 2047) await pause(); }
        for (const [ms, g] of [[11, 0.5], [19, 0.35], [27, 0.3], [41, 0.22]]) { const i = Math.floor(((SR * ms) / 1000) * (ch ? 1.07 : 1)); if (i < n) d[i] += g * (ch ? -1 : 1); }
      }
      const m = SR * 3, noise = mk.createBuffer(1, m, SR), white = mk.createBuffer(1, m, SR), pd = noise.getChannelData(0), wd = white.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < m; i++) {
        const w = R() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
        pd[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; wd[i] = R() * 2 - 1;
        if ((i & 2047) === 2047) await pause();
      }
      sl.end(); st.fx = { ir, noise, white };
      return st.fx;
    })();
    return fxP;
  }
  async function render(it, a, b) {
    const ev = it.events || (it.events = planner.build(it.spec));
    const fx = await buildFx();
    // 4 ערוצים: 0–1 יבש (אחרי הקומפרסור), 2–3 השליחה להד — ההד עצמו חי, ב-Convolver אחד (liveWet). ההשמה של הד
    // ל-Convolver חדש בכל רינדור הייתה בלוק של 10–15 מ"ש ב-thread הראשי (r3-voice)
    const len = b - a + TAIL, off = new OfflineAudioContext(4, Math.ceil(len * SR), SR);
    const sl = slicer();
    const wetSend = off.createGain(), wsp = off.createChannelSplitter(2), wmg = off.createChannelMerger(4);
    wetSend.connect(wsp); wsp.connect(wmg, 0, 2); wsp.connect(wmg, 1, 3); wmg.connect(off.destination);
    const C = createComposer(off, { dest: off.destination, vol: 0.8, revOut: wetSend });
    C.ensure(); C.setFx(fx); const S = C.session();
    await sl.check();   // אחרי הכנת המלחין — התווים מתחילים בפרוסה חדשה אם צריך
    let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m].t < a) lo = m + 1; else hi = m; }
    for (let i = lo; i < ev.length; i++) {
      const e = ev[i]; if (e.t >= b) break;
      if (e.k === 'n') { const f = C.INST[e.i]; if (f) try { f(e.t - a + LEAD, e.m, e.d, e.v, S.mus, e.o || {}); } catch (x) { /* תו פגום — מדלגים */ } }
      await sl.check();   // אחרי כל תו — לכל היותר תו אחד מעבר לתקציב (תו של כלי כבד: עד ~1 מ"ש)
    }
    sl.end();
    const r0 = performance.now(), buf = await off.startRendering();
    st.stats.renders++; st.stats.renderMs += performance.now() - r0;
    return buf;
  }
  function rmsOf(buf) { const d = buf.getChannelData(0); let s = 0, n = 0; for (let i = 0; i < d.length; i += 7) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); }

  /* ---------- ניגון ---------- */
  /* ההד החי: Convolver אחד לכל הרדיו (ההד מחושב פעם אחת, בפרוסות, ומושם בזמן פנוי — liveIR). אחריו כמו במלחין:
     הטון (peaking 3200, ‏-3.5) ועוצמת המאסטר (0.8^1.6 × 0.95), ו-WET_COMP — פיצוי על כך שההד כבר לא עובר בקומפרסור */
  function liveWet() {
    if (st.wet) return st.wet;
    const conv = ac.createConvolver(), tone = ac.createBiquadFilter();
    tone.type = 'peaking'; tone.frequency.value = 3200; tone.Q.value = 0.8; tone.gain.value = -3.5;
    conv.connect(tone);
    st.wet = { conv, tone, ready: false };
    liveIR();
    return st.wet;
  }
  async function liveIR() {
    const sr = ac.sampleRate, n = Math.floor(sr * 2.8), ir = ac.createBuffer(2, n, sr), R = Math.random;
    const sl = slicer();
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < n; i++) { const t = i / n; d[i] = (R() * 2 - 1) * Math.pow(1 - t, 3.2) * (t < 0.012 ? 0 : 1); if ((i & 2047) === 2047) await sl.check(); }
      for (const [ms, g] of [[11, 0.5], [19, 0.35], [27, 0.3], [41, 0.22]]) { const i = Math.floor(((sr * ms) / 1000) * (ch ? 1.07 : 1)); if (i < n) d[i] += g * (ch ? -1 : 1); }
    }
    sl.end();
    await yieldNow();   // ההשמה (חישוב ההד בדפדפן) — פעם אחת, בזמן פנוי; לא בתוך פרוסה
    try { st.wet.conv.buffer = ir; st.wet.ready = true; } catch (e) { o.onError && o.onError(e); }
  }
  function openSession() {
    const out = ac.createGain(); out.gain.value = 1; out.connect(o.out);
    const g = ac.createGain(); g.channelInterpretation = 'discrete'; g.gain.value = 1;   // 4 ערוצים: יבש + שליחה להד
    const sp = ac.createChannelSplitter(4), dm = ac.createChannelMerger(2), wm = ac.createChannelMerger(2), wg = ac.createGain();
    g.connect(sp); sp.connect(dm, 0, 0); sp.connect(dm, 1, 1); sp.connect(wm, 2, 0); sp.connect(wm, 3, 1); dm.connect(out);
    const W = liveWet(); wm.connect(W.conv); wg.gain.value = WET_MASTER * WET_COMP; W.tone.connect(wg); wg.connect(out);
    st.sess = { g, out, wm, wg, gen: ++st.gen }; st.items = []; st.chunks = []; st.prod = null;
    return st.sess;
  }
  function closeSession(fade) {
    const S = st.sess; if (!S) return; st.sess = null; st.prod = null; st.gen++;
    const t = ac.currentTime, f = fade || 0.12;
    try { S.out.gain.cancelScheduledValues(t); S.out.gain.setValueAtTime(S.out.gain.value, t); S.out.gain.linearRampToValueAtTime(0, t + f); } catch (e) { /* */ }
    for (const c of st.chunks) try { c.src.stop(t + f + 0.02); } catch (e) { /* */ }
    st.chunks = []; st.items = [];
    setTimeout(() => { try { S.wm[DC](); st.wet.tone[DC](S.wg); S.out[DC](); } catch (e) { /* */ } }, (f + 0.3) * 1000);
  }
  function play(it, a, buf) {
    const S = st.sess; if (!S) return;
    const now = ac.currentTime;
    if (itemT0(it) == null) it.T0 = now + 0.06 - a;                 // הפריט הראשון בסשן — מתחיל ברגע שהקטע מוכן
    if (!it.g) { it.g = ac.createGain(); it.g.channelInterpretation = 'discrete'; it.g.connect(S.g); if (a > 0.5) { it.g.gain.setValueAtTime(0, now); it.g.gain.linearRampToValueAtTime(it.gain, now + 0.35); } else it.g.gain.value = it.gain; }
    const at = it.T0 + a - LEAD, src = ac.createBufferSource(); src.buffer = buf; src.connect(it.g);
    if (at >= now + 0.01) src.start(at); else { const off = now + 0.02 - at; if (off >= buf.duration) return; st.stats.late++; if (a > 0.5) o.emit('audio:late', { what: 'radio', ms: Math.round(off * 1000), title: it.title }); src.start(now + 0.02, off); } // הקופסה השחורה
    const c = { it, a, src, end: at + buf.duration };
    src.onended = () => { try { src[DC](); } catch (e) { /* */ } const i = st.chunks.indexOf(c); if (i >= 0) st.chunks.splice(i, 1); };
    st.chunks.push(c);
    if (!st.items.includes(it)) st.items.push(it);
  }
  /* קול מוקלט / ג׳ינגל מוכן, אפשר מאמצע (offset a) */
  function playVoice(it, a, buf) {
    const S = st.sess; if (!S) return;
    const now = ac.currentTime;
    if (itemT0(it) == null) it.T0 = now + 0.06 - a;
    if (!it.g) { it.g = ac.createGain(); it.g.channelInterpretation = 'discrete'; it.g.connect(S.g); it.g.gain.value = it.gain; }
    const at = it.T0 + a, src = ac.createBufferSource(); src.buffer = buf; src.connect(it.g);
    let off = a; if (at < now + 0.02) { off += now + 0.02 - at; }
    if (off >= buf.duration) return;
    src.start(Math.max(at, now + 0.02), off);
    const c = { it, a, src, end: Math.max(at, now + 0.02) + buf.duration - off };
    src.onended = () => { try { src[DC](); } catch (e) { /* */ } const i = st.chunks.indexOf(c); if (i >= 0) st.chunks.splice(i, 1); };
    st.chunks.push(c);
    if (!st.items.includes(it)) st.items.push(it);
  }
  function chunkLen(it, a) { if (it.kind === 'voice') return it.len - a; const k = it.kind === 'jingle' ? 99 : CHUNK[Math.min(it.ci || 0, CHUNK.length - 1)]; it.ci = (it.ci || 0) + 1; return Math.min(it.len - a, k); }

  async function produce() {
    // רינדור אחד בכל פעם לכל סשן; רינדור של תחנה קודמת (שעוד רץ) לא עוצר את התחנה החדשה
    const P = st.prod; if (!P || st.busyGen === st.gen || !st.sess) return;
    const { it, a } = P, gen = st.gen, s = stations.get(it.st);
    if (it.firstA == null) it.firstA = a;
    const b = a + chunkLen(it, a);
    // מתקדמים בתוכנית מיד (הקטע הבא ייצא רק אחרי שזה יסתיים)
    if (b >= it.len - 1e-3) st.prod = { it: nextItem(s, it), a: 0 }; else st.prod = { it, a: b };
    if (it.kind === 'voice') { playVoice(it, a, it.buf); return; }
    if (it.kind === 'jingle' && st.jingles[it.st]) { if (a > 0) playVoice(it, a, st.jingles[it.st]); else play(it, 0, st.jingles[it.st]); return; }
    st.busyGen = gen; st.inflight++;
    try {
      const buf = await render(it, a, b);
      if (it.kind === 'jingle') st.jingles[it.st] = buf;
      if (gen !== st.gen) return;                                    // הוחלפה תחנה בינתיים
      if (it.kind === 'song' && it.firstA === a) { const r = rmsOf(buf); it.gain = r > 1e-4 ? Math.max(0.55, Math.min(2.2, 0.11 / r)) : 1; }
      play(it, a, buf);
    } catch (e) { o.onError && o.onError(e); } finally { st.inflight--; if (st.busyGen === gen) st.busyGen = -1; }
  }
  /* הג׳ינגלים — מרונדרים ברקע פעם אחת, כשאין רינדור אחר */
  async function warmJingles() {
    if (st.inflight) return;
    const id = [...stations.keys()].find((k) => !st.jingles[k]); if (!id) return;
    st.inflight++;
    try { const sp = JINGLES[id] || JINGLE; st.jingles[id] = await render({ spec: sp, events: null, len: sp.len }, 0, sp.len); } catch (e) { o.onError && o.onError(e); } finally { st.inflight--; }
  }

  function begin() {
    const s = stations.get(st.station); if (!s || !st.active || ac.state === 'closed') return;
    openSession();
    const prog = o.program ? o.program(s.id) : null;     // תוכנית חיה באמצע — מצטרפים מהמקום הנוכחי
    if (prog && prog.parts && prog.parts.length) { cueParts(s, prog.parts, prog.offset || 0); s.resume = null; produce(); return; }
    s.cue = null;
    if (s.resume && s.resume.pos < s.resume.it.len - 8) {
      const it = s.resume.it; it.T0 = null; it.g = null; it.prev = null; it.firstA = null; it.ci = 0; it.announced = true; s.cur = it;
      st.prod = { it, a: Math.max(0, s.resume.pos) };
      o.emit('radio:nowplaying', { station: s.id, title: it.title });
    } else {
      st.prod = { it: { kind: 'jingle', st: s.id, spec: JINGLES[s.id] || JINGLE, len: (JINGLES[s.id] || JINGLE).len, title: s.name, events: null, T0: null, prev: null, gain: 1 }, a: 0 };
    }
    s.resume = null;
    produce();
  }
  function cueParts(s, parts, offset) {
    let t = 0, i = 0;
    const lenOf = (p) => (p.kind === 'jingle' ? (JINGLES[s.id] || JINGLE).len : p.buf.duration);
    while (i < parts.length && t + lenOf(parts[i]) <= offset + 0.3) { t += lenOf(parts[i]) - (parts[i].kind === 'jingle' ? 0.15 : 0.05); i++; }
    const rest = parts.slice(i); if (!rest.length) return false;
    s.cue = rest.slice(1);
    const first = voiceItem(s.id, rest[0]); first.prev = null;
    let a = Math.max(0, offset - t); if (first.kind === 'jingle' && a > 0 && !st.jingles[s.id]) { a = 0; }
    st.prod = { it: first, a };
    if (s.cur) s.cur = null;
    return true;
  }
  function park() {
    const s = st.station && stations.get(st.station);
    if (s && s.cur && s.cur.T0 != null) { const pos = ac.currentTime - s.cur.T0; if (pos > 0 && pos < s.cur.len - 8) s.resume = { it: s.cur, pos }; }
    if (s) { s.cur = null; s.cue = null; s.showCur = null; }
    closeSession(0.12);
  }

  /* כל ~250 מ"ש: מכריזים על שירים שמתחילים, ומרנדרים קדימה */
  function tick() {
    if (ac.state !== 'running') return;
    if (!st.sess) { warmJingles(); return; }
    const now = ac.currentTime;
    for (const it of st.items) {
      if (!it.announced && it.T0 != null && now >= it.T0 - 0.05) {
        it.announced = true;
        if (it.kind === 'song') { const s = stations.get(it.st); s.cur = it; s.showCur = null; o.emit('radio:nowplaying', { station: it.st, title: it.title }); o.onSongStart && o.onSongStart(it.st, it); }
        else if (it.kind === 'voice' || it.show) { const s = stations.get(it.st); s.cur = null; s.showCur = it; o.onItemStart && o.onItemStart(it.st, it); }
      }
    }
    st.items = st.items.filter((it) => it.T0 == null || now < it.T0 + it.len + TAIL || st.chunks.some((c) => c.it === it));
    const P = st.prod;
    if (P && st.busyGen !== st.gen) { const t0 = itemT0(P.it); if (t0 == null || t0 + P.a - now < AHEAD) produce(); }
    else if (!P) warmJingles();
  }

  return {
    stations: () => [...stations.values()].map((s) => ({ id: s.id, name: s.name })),
    info: (id) => stations.get(id) || null,
    get station() { return st.station; },
    get active() { return st.active; },
    /** התחנה (id או 'off'); tune — לנגן רחש כוונון */
    set(id, tune) {
      if (id === st.station) return;
      if (st.sess) park();
      st.station = id;
      if (tune && st.active && id !== 'off') try { ONE.tuning(ac, o.out, ac.currentTime + 0.01, { v: 0.9 }); } catch (e) { /* */ }
      if (st.active && id !== 'off') begin();
    },
    /** האם הרדיו נשמע (השחקן ברכב / מצב הבדיקה) */
    setActive(on) {
      on = !!on; if (on === st.active) return;
      st.active = on;
      if (!on) park(); else if (st.station && st.station !== 'off') begin();
    },
    tick,
    /** תוכנית חיה מתחילה עכשיו (parts: [{kind:'jingle'|'voice', buf, title, show}]) — אם התחנה נשמעת, המוזיקה דועכת והתוכנית עולה */
    cue(sid, parts, offset) {
      const s = stations.get(sid); if (!s) return false;
      if (!st.active || st.station !== sid || ac.state === 'closed') return false;
      closeSession(1.1); openSession();
      if (!cueParts(s, parts, offset || 0)) { s.cue = null; st.prod = { it: nextItem(s, null), a: 0 }; }
      produce(); return true;
    },
    /** האם מתנגן עכשיו קטע של תוכנית (לא שיר ולא פרסומת) */
    inShow() { const now = ac.currentTime; return st.chunks.some((c) => c.it.show && now < c.end) || !!(st.prod && st.prod.it.show); },
    jingleLen: (sid) => (JINGLES[sid] || JINGLE).len,
    nowPlaying() { const s = st.station && stations.get(st.station); const c = s && (s.cur || s.showCur); return c ? { station: s.id, title: c.title, kind: c.ad ? 'ad' : c.show ? 'show' : 'song' } : null; },
    stats: () => ({ ...st.stats, chunks: st.chunks.length, rendering: st.inflight, jingles: Object.keys(st.jingles).length }),
    dispose() { closeSession(0.05); },
  };
}

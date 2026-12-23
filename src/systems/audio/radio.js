/* ===== src/systems/audio/radio.js — הרדיו: 3 תחנות, מוזיקה אינסופית מהמלחין התזמורתי (סבב 2) =====
   איך זה עובד (PLAN 12.11 — "יצירת המוזיקה ... בקטעים מראש, לא חוסמת פריים"):
   - כל שיר הוא spec של המלחין (lib/songs.js → makeSong) עם זרע חדש — כל שיר אחר, בלי סוף. בין השירים: ג׳ינגל של התחנה,
     וב"קול טורבו" — השדרן מרדכי מדבר על הפתיחה של השיר הבא (המוזיקה מונמכת — זה בערוץ הקולות, ראו voices.js).
   - השיר מתנגן בקטעים: כל קטע (6–24 שניות, לפי הרזרבה) מרונדר ב-OfflineAudioContext משלו (lib/render.js) — הסינתזה וההד מחוץ ל-thread
     הראשי ומחוץ לתהליכון השמע, ובסוף הקטע ההקשר נזרק כולו. את הצמתים בונים בפרוסות של ~3 מ"ש (לא חוסם פריים). כל קטע כולל את התווים שמתחילים בו + 3 שניות של "זנב" (שחרור והד); הזנב חופף לקטע הבא — חיבור פשוט, בדיוק כמו רינדור רציף.
   - קצב הדגימה של הקטעים 30 קה"ץ (רוחב פס 15 קה"ץ — כמו רדיו FM), כדי לחסוך חישוב וזיכרון.
   - החלפת תחנה: רחש כוונון קצר, ואז — אם כבר שמענו את התחנה — ממשיכים את השיר מהמקום שבו עזבנו; אחרת ג׳ינגל ושיר חדש.
     הג׳ינגלים מרונדרים פעם אחת ונשמרים, כך שההחלפה מיידית.
   - כשהשחקן יוצא מהרכב או מכבה את הרדיו — הרינדור נעצר (אפס חישוב), והמיקום בשיר נשמר. ===== */
import { DC } from './dc.js';
import { createComposer } from './lib/composer.js';
import { LEAD, TAIL } from './lib/render.js';
import { makeSong, JINGLE } from './lib/songs.js';
import { ONE } from './lib/sfxlib.js';

const AHEAD = 40, REPEAT_S = 3, XFADE = 0.35;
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
 * createRadio(o) — o: { ac, renderer (lib/render.js), out (GainNode → ערוץ המוזיקה), emit(type, payload), store {get,set}, stations [{id,name,freq,tagline,host,titles}],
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
    stats: { late: 0, lateMs: 0, repeats: 0, gaps: 0, gapMs: 0, songs: 0 } };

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
    } else { it = s.ready || newSong(s); s.ready = null; }
    it.prev = prev || null;
    return it;
  }
  const GAP = (k) => (k === 'jingle' ? 0.15 : k === 'voice' ? 0.05 : XFADE);
  const itemT0 = (it) => (it.T0 != null ? it.T0 : it.prev && itemT0(it.prev) != null ? (it.T0 = itemT0(it.prev) + it.prev.len - GAP(it.prev.kind)) : null);

  /* ---------- רינדור קטע (lib/render.js): התווים נבנים בהדרגה, ההד בתוך הקטע ---------- */
  const R0 = o.renderer;
  async function render(it, a, b) { if (!it.events) { await new Promise((r) => setTimeout(r, 0)); it.events = await R0.events(planner, it.spec); } return R0.render(it.events, a, b); }
  function rmsOf(buf) { const d = buf.getChannelData(0); let s = 0, n = 0; for (let i = 0; i < d.length; i += 7) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); }

  /* ---------- ניגון ---------- */
  function openSession() {
    const out = ac.createGain(); out.gain.value = 1; out.connect(o.out);
    st.sess = { g: out, out, gen: ++st.gen }; st.items = []; st.chunks = []; st.prod = null;
    return st.sess;
  }
  function closeSession(fade) {
    const S = st.sess; if (!S) return; st.sess = null; st.prod = null; st.gen++;
    const t = ac.currentTime, f = fade || 0.12;
    try { S.out.gain.cancelScheduledValues(t); S.out.gain.setValueAtTime(S.out.gain.value, t); S.out.gain.linearRampToValueAtTime(0, t + f); } catch (e) { /* */ }
    for (const c of st.chunks) try { c.src.stop(t + f + 0.02); } catch (e) { /* */ }
    st.chunks = []; st.items = [];
    setTimeout(() => { try { S.out[DC](); } catch (e) { /* */ } }, (f + 0.3) * 1000);
  }
  /* הקטע הבא עוד לא מוכן והמוזיקה עומדת להיגמר (מחשב תקוע) — חוזרים על הקטע האחרון, והשאר זז אחריו: מוזיקה ולא שקט (r4-audio-cuts).
     מתזמנים REPEAT_S שניות מראש, כדי שגם תקיעה של 2 שנ׳ בדיוק אז לא תשאיר חור */
  function cover() {
    const W = st.wait, L = st.last; if (!W || !L || W.gen !== st.gen || L.gen !== st.gen || reserve() > REPEAT_S) return;
    if (W.it === L.it ? Math.abs(W.a - L.b) > 1e-3 : !(W.it.prev === L.it && W.it.T0 == null)) return;
    st.stats.repeats++;
    L.it.T0 += L.b - L.a; play(L.it, L.a, L.buf, L.b);
  }
  function play(it, a, buf, b) {
    const S = st.sess; if (!S) return;
    const now = ac.currentTime;
    if (itemT0(it) == null) it.T0 = now + 0.06 - a;                 // הפריט הראשון בסשן — מתחיל ברגע שהקטע מוכן
    if (!it.g) { it.g = ac.createGain(); it.g.connect(S.g); if (a > 0.5) { it.g.gain.setValueAtTime(0, now); it.g.gain.linearRampToValueAtTime(it.gain, now + 0.35); } else it.g.gain.value = it.gain; }
    // קטע שאיחר (המחשב היה תקוע): לא חותכים את המוזיקה — השיר כולו זז, וממשיך בדיוק מהתו הבא אחרי הפסקה קצרה (r4-audio-cuts)
    let at = it.T0 + a - LEAD; const src = ac.createBufferSource(); src.buffer = buf; src.connect(it.g);
    if (at < now + 0.01) { const d = now + 0.02 - at; if (a > (it.firstA || 0)) { st.stats.late++; st.stats.lateMs += Math.round(d * 1000); o.emit('audio:late', { what: 'radio', ms: Math.round(d * 1000), title: it.title }); } else { st.stats.gaps++; st.stats.gapMs += Math.round(d * 1000); } it.T0 += d; at += d; }
    src.start(at);
    if (it.kind === 'song' && b > a) st.last = { it, a, b, buf, gen: st.gen };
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
    if (!it.g) { it.g = ac.createGain(); it.g.connect(S.g); it.g.gain.value = it.gain; }
    const at = it.T0 + a, src = ac.createBufferSource(); src.buffer = buf; src.connect(it.g);
    let off = a; if (at < now + 0.02) { off += now + 0.02 - at; }
    if (off >= buf.duration) return;
    src.start(Math.max(at, now + 0.02), off);
    const c = { it, a, src, end: Math.max(at, now + 0.02) + buf.duration - off };
    src.onended = () => { try { src[DC](); } catch (e) { /* */ } const i = st.chunks.indexOf(c); if (i >= 0) st.chunks.splice(i, 1); };
    st.chunks.push(c);
    if (!st.items.includes(it)) st.items.push(it);
  }
  /* כמה מוזיקה כבר מתוזמנת קדימה. אורך הקטע הבא — לפי הרזרבה: מעט — קטע קצר שיהיה מוכן בזמן; הרבה — ארוך וחסכוני */
  const reserve = () => { let e = 0; for (const c of st.chunks) e = Math.max(e, c.end - TAIL); return Math.max(0, e - ac.currentTime); };
  function chunkLen(it, a) { if (it.kind === 'voice') return it.len - a; return it.kind === 'jingle' ? it.len - a : Math.min(it.len - a, Math.max(CHUNK[0], Math.min(CHUNK[2], reserve() * 0.7))); }

  function setGain(it, a, buf) { if (it.kind === 'song' && it.firstA === a) { const r = rmsOf(buf); it.gain = r > 1e-4 ? Math.max(0.55, Math.min(2.2, 0.11 / r)) : 1; } }
  async function produce() {
    // רינדור אחד בכל פעם לכל סשן; רינדור של תחנה קודמת (שעוד רץ) לא עוצר את התחנה החדשה
    const P = st.prod; if (!P || st.busyGen === st.gen || !st.sess) return;
    const { it, a } = P, gen = st.gen, s = stations.get(it.st);
    if (it.firstA == null) it.firstA = a;
    const pre = it.pre && it.pre.get(a), n = chunkLen(it, a), b = pre ? pre.b : a + n;   // קטע מוכן מראש (warm)
    // מתקדמים בתוכנית מיד (הקטע הבא ייצא רק אחרי שזה יסתיים)
    if (b >= it.len - 1e-3) st.prod = { it: nextItem(s, it), a: 0 }; else st.prod = { it, a: b };
    if (pre) { it.pre.delete(a); setGain(it, a, pre.buf); play(it, a, pre.buf, b); return; }
    if (it.kind === 'voice') { playVoice(it, a, it.buf); return; }
    if (it.kind === 'jingle' && st.jingles[it.st]) { if (a > 0) playVoice(it, a, st.jingles[it.st]); else play(it, 0, st.jingles[it.st]); return; }
    st.busyGen = gen; st.inflight++; st.wait = { it, a, gen };
    try {
      const buf = await render(it, a, b);
      if (it.kind === 'jingle') st.jingles[it.st] = buf;
      if (gen !== st.gen) return;                                    // הוחלפה תחנה בינתיים
      setGain(it, a, buf);
      play(it, a, buf, b);
    } catch (e) { o.onError && o.onError(e); } finally { st.inflight--; if (st.busyGen === gen) { st.busyGen = -1; st.wait = null; } }
  }
  /* הג׳ינגלים — מרונדרים ברקע פעם אחת, כשאין רינדור אחר */
  async function warmJingles() {
    if (st.inflight) return;
    const id = [...stations.keys()].find((k) => !st.jingles[k]); if (!id) return;
    st.inflight++;
    try { const sp = JINGLES[id] || JINGLE; st.jingles[id] = await render({ spec: sp, events: null, len: sp.len }, 0, sp.len); } catch (e) { o.onError && o.onError(e); } finally { st.inflight--; }
  }

  /* רזרבה (r4-audio-cuts): כשהרדיו לא נשמע, מכינים מראש את מה שיתנגן בכניסה הבאה לרכב — ההמשך של השיר שנעצר, או השיר הבא — 18 שניות.
     כך המוזיקה מתחילה מיד, ויש מרווח גם אם המחשב תקוע בדיוק אז (קודם: רק הג׳ינגל, 3 שנ׳) */
  async function warm() {
    const s = stations.get(st.station); if (!s || st.inflight || (o.wantWarm && !o.wantWarm())) return false;
    const R1 = s.resume && s.resume.pos < s.resume.it.len - 8 ? s.resume : null;
    const it = R1 ? R1.it : s.ready || (s.ready = newSong(s)), from = R1 ? Math.max(0, R1.pos) : 0;
    if (it.kind !== 'song') return false;
    if (it.preFrom !== from) { it.pre = new Map(); it.preFrom = from; }
    let a = from, n = 0;
    while (n < 2 && it.pre.has(a)) { a = it.pre.get(a).b; n++; }
    if (n === 2 || a >= it.len - 1e-3) return false;
    const b = Math.min(it.len, a + CHUNK[n]), M = it.pre;
    st.inflight++;
    try { const buf = await render(it, a, b); if (it.pre === M && it.preFrom === from) M.set(a, { b, buf }); } catch (e) { o.onError && o.onError(e); } finally { st.inflight--; }
    return true;
  }

  function begin() {
    const s = stations.get(st.station); if (!s || !st.active || ac.state === 'closed') return;
    openSession();
    const prog = o.program ? o.program(s.id) : null;     // תוכנית חיה באמצע — מצטרפים מהמקום הנוכחי
    if (prog && prog.parts && prog.parts.length) { cueParts(s, prog.parts, prog.offset || 0); s.resume = null; produce(); return; }
    s.cue = null;
    if (s.resume && s.resume.pos < s.resume.it.len - 8) {
      const it = s.resume.it; it.T0 = null; it.g = null; it.prev = null; it.firstA = null; it.announced = true; s.cur = it;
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
  function park(fade) {
    const s = st.station && stations.get(st.station);
    if (s && s.cur && s.cur.T0 != null) { const pos = ac.currentTime - s.cur.T0; if (pos > 0 && pos < s.cur.len - 8) s.resume = { it: s.cur, pos }; }
    if (s) { s.cur = null; s.cue = null; s.showCur = null; }
    st.last = st.wait = null;
    closeSession(fade || 0.12);
  }

  /* כל ~250 מ"ש: מכריזים על שירים שמתחילים, ומרנדרים קדימה */
  function tick() {
    if (ac.state !== 'running') return;
    if (!st.sess) { if (!st.inflight) { if (Object.keys(st.jingles).length < stations.size) warmJingles(); else warm(); } return; }
    const now = ac.currentTime;
    for (const it of st.items) {
      if (!it.announced && it.T0 != null && now >= it.T0 - 0.05) {
        it.announced = true;
        if (it.kind === 'song') { const s = stations.get(it.st); s.cur = it; s.showCur = null; o.emit('radio:nowplaying', { station: it.st, title: it.title }); o.onSongStart && o.onSongStart(it.st, it); }
        else if (it.kind === 'voice' || it.show) { const s = stations.get(it.st); s.cur = null; s.showCur = it; o.onItemStart && o.onItemStart(it.st, it); }
      }
    }
    st.items = st.items.filter((it) => it.T0 == null || now < it.T0 + it.len + TAIL || st.chunks.some((c) => c.it === it));
    cover();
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
      if (!on) park(0.6); else if (st.station && st.station !== 'off') begin();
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
    stats: () => ({ ...R0.stats, ...st.stats, chunks: st.chunks.length, rendering: st.inflight, jingles: Object.keys(st.jingles).length }),
    dispose() { closeSession(0.05); },
  };
}

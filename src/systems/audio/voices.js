/* ===== src/systems/audio/voices.js — הקולות: הקלטה אם יש, אחרת "קול משחק" (PLAN סעיף 11, 12.11; סבב 2) =====
   - השורות: data/voices/QUEUE.json (כל 756 השורות — מפתח, דמות, טקסט) — say('m01.01') מוצא לבד את הדמות והטקסט.
   - ההקלטות: data/voices/index.json (מפתח → חבילה). החבילה (pack_NNN.js) נטענת רק כשצריך שורה ממנה (import דינמי — קובץ נפרד בבנייה),
     המחרוזת מפוענחת ב-decode.js של סוכן הקולות ומנוגנת אחרי decodeAudioData. עד 24 הקלטות מפוענחות נשמרות בזיכרון.
   - אין הקלטה / אין הקשר שמע / הטעינה התעכבה מעל 2.5 שנ׳ — "קול משחק" (lib/voice.js) עם הגובה והקצב של הדמות (data/story/characters.json).
   - שני ערוצים: dialog (say — שיחות, טלפון, משימות; בתור, אחת אחרי השנייה) ו-radio (השדרן; נדחה מפני dialog ונעצר כשמתחילה שיחה).
   - תמיד: audio:voice-start {id, who, text, lineId, duration, recorded} ו-audio:voice-end {id, who} — גם בלי קול (אז לפי זמן הקריאה).
   - לא משתמשים בקול הדפדפן (speechSynthesis). ===== */
import { DC } from './dc.js';
import { gameVoice, VOICE_PRESETS } from './lib/voice.js';

const PACKS = import.meta.glob('../../../data/voices/pack_*.js');
const DECODE = import.meta.glob('../../../data/voices/decode.js', { eager: true });
const decodeVoice = (Object.values(DECODE)[0] || {}).decodeVoice || null;
const packLoader = {};
for (const [p, fn] of Object.entries(PACKS)) packLoader[p.slice(p.lastIndexOf('/') + 1)] = fn;

const WAVE_TIMBRE = { triangle: 'soft', sawtooth: 'warm', square: 'reed', sine: 'soft' };
const LOAD_TIMEOUT = 2.5;
export const readTime = (text) => 0.9 + String(text || '').length * 0.06;
const KEY_RE = /^(m\d\d|side|radio|phone|story|ch\d)[.\w-]*\.[\w.-]+$/;
const isKey = (s) => typeof s === 'string' && KEY_RE.test(s);

export function createVoices(o) {
  // o: { emit, data, ac() → AudioContext|null, out() → GainNode|null, onSpeak(bool), onError(e) }
  const lines = new Map(), presets = {}, recIndex = {}, bufs = new Map(), packs = new Map(), decoded = new Set();
  let linesReady = null, nextId = 1, cur = null, host = null;
  const queue = [], stats = { recorded: 0, game: 0, silent: 0, loadMs: 0, failed: 0 };

  async function load() {
    const [chars, idx] = await Promise.all([o.data.json('story/characters.json'), o.data.json('voices/index.json')]);
    for (const c of (chars && chars.characters) || []) {
      const g = c.gameVoice || {}, q = VOICE_PRESETS[c.id] || (c.id === 'nahum' ? VOICE_PRESETS.nachum : null) || {};
      presets[c.id] = { name: c.short || c.name, pitch: g.pitch || 140, rate: (g.rate || 5) / 5, timbre: q.timbre || WAVE_TIMBRE[g.wave] || 'soft', vib: 0.004 + (g.vibrato || 0.1) * 0.03, range: g.range || 6 };
    }
    if (idx && typeof idx === 'object') Object.assign(recIndex, idx);
    linesReady = (async () => {
      const q = await o.data.json('voices/QUEUE.json');
      for (const ln of (q && q.queue) || []) lines.set(ln.key, { char: ln.char, text: ln.text });
      const m = await o.data.json('radio/mordechai.json');
      for (const c of (m && m.categories) || []) for (const ln of c.lines || []) if (!lines.has(ln.id)) lines.set(ln.id, { char: ln.char || 'mordechai', text: ln.text });
    })().catch((e) => o.onError && o.onError(e));
  }
  const preset = (who) => presets[who] || (VOICE_PRESETS[who] ? { ...VOICE_PRESETS[who] } : { pitch: 120 + (hash(String(who)) % 80), rate: 1, timbre: 'soft' });
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const isRecorded = (key) => !!(key && recIndex[key] && packLoader[recIndex[key]] && decodeVoice);

  /* ---------- טעינת הקלטה ---------- */
  function pack(name) {
    if (!packs.has(name)) packs.set(name, packLoader[name]().then((m) => m.default || m).catch((e) => { packs.delete(name); throw e; }));
    return packs.get(name);
  }
  function buffer(key) {
    if (bufs.has(key)) { const b = bufs.get(key); bufs.delete(key); bufs.set(key, b); return b; }   // LRU
    const ac = o.ac(); if (!ac || !isRecorded(key)) return Promise.resolve(null);
    const t0 = performance.now();
    const p = pack(recIndex[key]).then((pk) => { const s = pk[key]; if (!s) return null; return ac.decodeAudioData(decodeVoice(s)); })
      .then((b) => { stats.loadMs = Math.round(performance.now() - t0); if (b && bufs.get(key) === p) decoded.add(key); return b; })
      .catch((e) => { bufs.delete(key); stats.failed++; return null; });
    bufs.set(key, p);
    while (bufs.size > 24) { const k = bufs.keys().next().value; bufs.delete(k); decoded.delete(k); }
    return p;
  }
  /** טעינה מוקדמת של שורות מסוימות (סרט הפתיחה): בלי הקשר שמע — רק החבילות (import); עם הקשר — עד AudioBuffer מפוענח.
      מחזיר Promise שמתממש כשכולן מוכנות (או נכשלו) */
  function preload(keys) {
    const ac = o.ac();
    return Promise.all((keys || []).filter(isRecorded).map((k) => (ac ? buffer(k) : pack(recIndex[k]).catch(() => null)))).then(() => true, () => false);
  }
  /** השורה מוכנה לניגון מיד: מפוענחת, או שאין לה הקלטה בכלל (אז "קול משחק", בלי המתנה) */
  const lineReady = (key) => !isRecorded(key) || decoded.has(key);
  /** טעינה מוקדמת — כל השורות המוקלטות שמתחילות ב-prefix (למשל בתחילת משימה) */
  function prefetch(prefix) { if (!o.ac()) return 0; let n = 0; for (const k of Object.keys(recIndex)) if (k.startsWith(prefix) && n < 12) { buffer(k); n++; } return n; }

  /* ---------- ניגון ---------- */
  function begin(v) {
    const ac = o.ac(), out = o.out();
    v.state = 'playing';
    if (v.buf && ac && out) {
      const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = v.buf; g.gain.value = 1; src.connect(g); g.connect(out);
      const off = Math.max(0, Math.min(+v.opts.offset || 0, v.buf.duration - 0.2));   // offset — המשך של תוכנית שנעצרה (r8)
      src.start(ac.currentTime + 0.03, off); v.node = { src, g }; v.dur = v.buf.duration - off + 0.05; v.end = ac.currentTime + 0.03 + v.dur; v.recorded = true; stats.recorded++;
      src.onended = () => finish(v);
    } else if (ac && out && ac.state === 'running') {
      const gv = gameVoice(ac, v.text, { ...preset(v.who), v: 0.55, dest: out });
      v.node = { gv }; v.dur = Math.max(gv.dur, v.opts.duration || readTime(v.text)); v.end = ac.currentTime + v.dur; stats.game++;
    } else { v.dur = v.opts.duration || readTime(v.text); v.left = v.dur; v.silent = true; stats.silent++; }
    o.emit('audio:voice-start', { id: v.id, who: v.who, name: preset(v.who).name || v.who, text: v.text, lineId: v.lineId || null, duration: Math.round(v.dur * 100) / 100, recorded: !!v.recorded, channel: v.ch });
    speakNow();
  }
  function finish(v) {
    if (v.state === 'done') return;
    v.state = 'done';
    if (v.node) {
      try {
        const ac = o.ac(), t = ac ? ac.currentTime : 0;
        if (v.node.src) { v.node.g.gain.setTargetAtTime(0, t, 0.03); v.node.src.stop(t + 0.15); setTimeout(() => { try { v.node.g[DC](); } catch (e) { /* */ } }, 400); }
        if (v.node.gv && ac && t < v.node.gv.end) v.node.gv.stop();
      } catch (e) { /* כבר נעצר */ }
    }
    if (v === cur) cur = null; if (v === host) host = null;
    const qi = queue.indexOf(v); if (qi >= 0) queue.splice(qi, 1);
    o.emit('audio:voice-end', { id: v.id, who: v.who });
    speakNow();
    pump();
  }
  function speakNow() { o.onSpeak && o.onSpeak(!!(cur && cur.state === 'playing') || !!(host && host.state === 'playing')); }

  async function prepare(v) {
    if (!v.text && v.lineId) {
      if (linesReady) await linesReady;
      const ln = lines.get(v.lineId);
      if (ln) { v.text = ln.text; if (!v.who) v.who = ln.char; }
    }
    if (!v.who) v.who = 'client';
    if (!v.text) v.text = '';
    if (!v.buf && isRecorded(v.lineId) && o.ac()) {
      const t = new Promise((r) => setTimeout(() => r(null), LOAD_TIMEOUT * 1000));
      v.buf = await Promise.race([buffer(v.lineId), t]);
    }
    if (v.state === 'wait') v.state = 'ready';
  }
  function enqueue(v) {
    v.state = 'wait';
    const needsWork = (!v.text && v.lineId) || (!v.buf && isRecorded(v.lineId) && o.ac());
    if (needsWork) prepare(v).then(pump, (e) => { o.onError && o.onError(e); v.state = 'ready'; pump(); });
    else { if (!v.who) v.who = 'client'; v.state = 'ready'; }
    // קול רדיו חדש מחליף את הקודם — עוצרים אותו (אחרת שני קולות רדיו מתנגנים יחד; r3-voice)
    if (v.ch === 'radio') { if (host && host !== v && host.state !== 'done') finish(host); host = v; } else queue.push(v);
    pump();
    return v.id;
  }
  function pump() {
    if (!cur && queue.length && queue[0].state === 'ready' && !(queue[0].notBefore > performance.now())) {
      cur = queue.shift();
      if (host && host.state === 'playing') finish(host);          // שיחה קודמת לשדרן
      begin(cur);
    }
    if (host && host.state === 'ready' && !cur && !queue.length) begin(host);
  }

  /* ---------- api ---------- */
  function say(who, text, opts) {
    opts = opts || {};
    let lineId = opts.lineId || null;
    if (who && typeof who === 'object') { opts = { ...who, ...opts }; lineId = who.lineId || who.key || lineId; text = who.text; who = who.char || who.who || null; }
    else if (text == null && isKey(who)) { lineId = who; who = null; }
    if (!text && !lineId && isKey(String(who))) { lineId = who; who = null; }
    const v = { id: 'vo' + nextId++, who: who || null, text: text != null ? String(text) : '', lineId, opts, ch: opts.channel === 'radio' ? 'radio' : 'dialog', buf: opts.buf || null };   // buf — הקלטה מוכנה (מהדורה ארוכה, בלי מטמון)
    if (opts.pre > 0) v.notBefore = performance.now() + opts.pre * 1000;   // למשל צלצול לפני שיחה נכנסת
    if (!v.text && !lineId) v.text = '…';
    return enqueue(v);
  }
  function stop(id) {
    const v = cur && cur.id === id ? cur : host && host.id === id ? host : queue.find((x) => x.id === id);
    if (v) finish(v);
  }
  /* צעד משחק (dt) — קולות בלי שמע נגמרים לפי הזמן; קולות עם שמע — לפי שעון השמע */
  function update(dt) {
    for (const v of [cur, host]) if (v && v.state === 'playing' && v.silent) { v.left -= dt; if (v.left <= 0) finish(v); }
  }
  function tick() {
    const ac = o.ac(); if (!ac) return;
    for (const v of [cur, host]) if (v && v.state === 'playing' && !v.silent && !v.node?.src && ac.currentTime >= v.end) finish(v);
    pump();
  }
  return {
    load, say, stop, update, tick, prefetch, preload, lineReady, isRecorded,
    /** ההקלטה כ-AudioBuffer (תוכניות הרדיו) — null אם אין */
    buffer(key) {   // בלי מטמון: קטע של דקה הוא ~10 מ"ב מפוענח — מי שמבקש מחזיק ומשחרר
      const ac = o.ac(); if (!ac || !isRecorded(key)) return Promise.resolve(null);
      return pack(recIndex[key]).then((pk) => (pk[key] ? ac.decodeAudioData(decodeVoice(pk[key])) : null)).catch(() => { stats.failed++; return null; });
    },
    line: (key) => lines.get(key) || null,
    whenLines: () => linesReady || Promise.resolve(),
    speaking: () => !!(cur || queue.length),
    hostBusy: () => !!host,
    busy: () => !!(cur || queue.length || host),
    current: () => (cur ? { id: cur.id, who: cur.who, recorded: !!cur.recorded } : host ? { id: host.id, who: host.who, recorded: !!host.recorded, radio: true } : null),
    stats: () => ({ ...stats, queued: queue.length, packs: packs.size, cached: bufs.size }),
    stopAll() { for (const v of [cur, host, ...queue]) if (v) finish(v); },
  };
}

/* ===== src/systems/audio/voices.js — הקולות: הקלטה אם יש, אחרת "קול משחק" (PLAN סעיף 11, 12.11; סבב 2) =====
   - השורות: data/voices/QUEUE.json (כל 756 השורות — מפתח, דמות, טקסט) — say('m01.01') מוצא לבד את הדמות והטקסט.
   - ההקלטות: data/voices/index.json (מפתח → חבילה). החבילה (pack_NNN.js) נטענת רק כשצריך שורה ממנה (import דינמי — קובץ נפרד בבנייה),
     המחרוזת מפוענחת ב-decode.js של סוכן הקולות ומנוגנת אחרי decodeAudioData. עד 24 הקלטות מפוענחות נשמרות בזיכרון.
   - אין הקלטה / הטעינה נכשלה (גם בניסיון השני) — "קול משחק" (lib/voice.js) עם הגובה והקצב של הדמות (data/story/characters.json).
   - שני ערוצים: dialog (say — שיחות, טלפון, משימות; בתור, אחת אחרי השנייה) ו-radio (השדרן, התוכניות).
   - אף משפט לא נחתך באמצע מילה (סבב 4 — "השמע כל הזמן נקטע"): כל עצירה מחפשת בהקלטה עצמה את ההפסקה הבאה בדיבור (pausePoint):
       'sentence' — סוף המשפט, עד 3 שנ׳ (שיחה נכנסת, מבזק); 'word' — בין מילים, עד 0.6 שנ׳ (יציאה מהרכב, דילוג); במילה ארוכה — ההפסקה הראשונה אחריה.
       'switch' — מעבר תחנה: כמו 'word', אבל אף פעם לא יותר מ-0.6 שנ׳ (מילה ארוכה — הנקודה השקטה בה), והתחנה החדשה עולה מיד כשהקול נגמר.
     בינתיים הקול "נסגר" (closing), ומי שבא אחריו מחכה — כך אף פעם אין שני דוברים.
   - שיחה עוצרת את הרדיו ולא מבטלת אותו: הקול "מוחזק" (held) וממשיך מתחילת המשפט הבא, 1.4 שנ׳ אחרי שהשיחה נגמרה (engaged) —
     לא ברווח שבין שורה לשורה (opts.hold — שניות צפויות עד השורה הבאה, עד 8: הרדיו מחכה והמוזיקה נשארת נמוכה). המזהה נשאר, ואין voice-end באמצע — רק audio:voice-hold {id, on}. ב-voice-end: why ('end' — נגמר לבד), left (שנ׳ שנשארו), ובקול שנעצר — cut ('sentence' / 'word' — עצירה חלקה; 'hard' — נחתך באמת) ו-at (המקום בהקלטה).
   - טעינה מראש: כל חבילות המשימה בתחילתה, ושלוש השורות הבאות אחרי כל שורה.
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
const LOAD_MAX = 8;                                              // הקלטה שמתעכבת — מחכים לה (לא מחליפים ל"קול משחק" אחרי 2.5 שנ׳)
const SENTENCE_MAX = 3, WORD_MAX = 0.6, HOLD = 1.4, STALE = 45;  // שניות: חיפוש סוף משפט / מילה; רווח בתוך שיחה; שורת שדרן שחיכתה יותר — נזרקת
const FADE_TC = 0.03, FADE = 0.15, CACHE = 32, AHEAD_N = 3;
export const readTime = (text) => 0.9 + String(text || '').length * 0.06;
const KEY_RE = /^(m\d\d|side|radio|phone|story|ch\d)[.\w-]*\.[\w.-]+$/;
const isKey = (s) => typeof s === 'string' && KEY_RE.test(s);

/**
 * ההפסקה הבאה בדיבור: איפה לעצור הקלטה בלי לחתוך מילה. מ-from (שנ׳), בתוך within שנ׳.
 * → {at, resume, kind: 'sentence' (שקט ≥ 0.18) | 'word' | 'soft' (אין הפסקה — הנקודה השקטה ביותר) | 'end' (ההקלטה נגמרת קודם)}
 * resume — מאיפה להמשיך אחר כך: סוף ההפסקה; אם זו לא הפסקת משפט — תחילת המשפט, אם היא עד 2.5 שנ׳ אחורה.
 */
export function pausePoint(buf, from, within, want) {
  const sr = buf.sampleRate, W = Math.max(1, Math.round(sr * 0.01)), dur = buf.duration;
  const back = 2.5, i0 = Math.max(0, Math.floor((from - back) * 100)), iN = Math.min(Math.floor(dur * 100), Math.ceil((from + within) * 100));
  const start = Math.max(i0, Math.floor(from * 100)), d = buf.getChannelData(0), n = iN - i0;
  if (from + within >= dur - 0.05 || n < 4) {                    // הסוף קרוב — נותנים להקלטה להיגמר
    if (dur - from <= within + 0.05) return { at: dur, resume: dur, kind: 'end' };
  }
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0, k = 0; const a = (i0 + i) * W; for (let j = 0; j < W; j += 4) { const x = d[a + j] || 0; s += x * x; k++; } e[i] = Math.sqrt(s / k); }
  const loud = Array.from(e).sort((a, b) => a - b)[Math.floor(n * 0.8)] || 0, th = Math.max(0.004, loud * 0.1);
  const runs = [];
  for (let i = 0; i < n; i++) if (e[i] <= th) { let j = i; while (j < n && e[j] <= th) j++; if (j - i >= 4) runs.push([i + i0, j + i0]); i = j; }
  const ahead = runs.filter((r) => r[1] > start + 2).map((r) => [Math.max(r[0], start), r[1], r[1] - r[0]]);
  let r = ahead.find((x) => x[2] >= 18), kind = 'sentence';
  if (!r || (want === 'word' && r[0] - start > WORD_MAX * 100)) { r = want === 'word' && within > WORD_MAX ? ahead[0] : ahead.slice().sort((a, b) => b[2] - a[2])[0]; kind = 'word'; if (r && r[2] >= 18) kind = 'sentence'; }
  if (!r) {
    let q = start - i0; for (let i = q; i < n; i++) if (e[i] < e[q]) q = i;
    r = [q + i0, q + i0 + 1, 1]; kind = 'soft';
  }
  const at = Math.min(r[0] + Math.min(5, (r[1] - r[0]) / 2), r[1]) / 100;
  let resume = Math.max(at, r[1] / 100 - 0.08);
  if (kind !== 'sentence') { const p = runs.filter((x) => x[1] <= start && x[1] - x[0] >= 18).pop(); if (p) resume = p[1] / 100 - 0.08; }
  return { at, resume, kind };
}

/* הדיבור עצמו בתוך ההקלטה, בלי השקט שבקצוות (שלא יהיו שניות ריקות בין שורה לשורה) → [התחלה, סוף] בשניות */
export function speechEdges(buf) {
  if (buf.__edges) return buf.__edges;
  const d = buf.getChannelData(0), W = Math.max(1, Math.round(buf.sampleRate * 0.01)), n = Math.floor(d.length / W), max = Math.min(n, 250);
  const lvl = (i) => { let m = 0; for (let j = i * W, z = j + W; j < z; j += 4) { const x = Math.abs(d[j]); if (x > m) m = x; } return m; };
  let a = 0, b = n; while (a < max && lvl(a) < 0.012) a++; while (n - b < max && b > a && lvl(b - 1) < 0.012) b--;
  if (a >= max || b - a < 20) return (buf.__edges = [0, buf.duration]);
  return (buf.__edges = [Math.max(0, a / 100 - 0.06), Math.min(buf.duration, b / 100 + 0.14)]);
}

/* עוצמה אחידה בין ההקלטות (פער של 12 dB בין דמויות — ביקורת שמע, סבב 4): הדיבור עצמו מובא לכ-‎-16 dB, בלי לקטום */
const TARGET_RMS = 0.158;
export function loudnessGain(buf) {
  if (buf.__gain) return buf.__gain;
  const d = buf.getChannelData(0), W = Math.max(8, Math.round(buf.sampleRate * 0.01)), e = [];
  let peak = 0;
  for (let i = 0; i + W <= d.length; i += W) { let s = 0, k = 0; for (let j = i; j < i + W; j += 4) { const x = d[j], a = Math.abs(x); s += x * x; k++; if (a > peak) peak = a; } e.push(s / k); }
  const q = e.slice().sort((a, b) => a - b)[Math.floor(e.length * 0.8)] || 0, act = e.filter((x) => x > q * 0.02);
  const rms = Math.sqrt(act.reduce((s, x) => s + x, 0) / (act.length || 1));
  return (buf.__gain = rms > 0.005 ? Math.max(0.7, Math.min(TARGET_RMS / rms, peak > 0 ? 1 / peak : 2, 2)) : 1);
}

export function createVoices(o) {
  // o: { emit, data, ac() → AudioContext|null, out() → GainNode|null, onSpeak(bool), onError(e) }
  const lines = new Map(), presets = {}, recIndex = {}, bufs = new Map(), packs = new Map(), decoded = new Set();
  let linesReady = null, nextId = 1, cur = null, host = null, simT = 0, spoke = null, talkOff = 0;
  const lastDlg = { ac: -1e9, sim: -1e9, hold: HOLD };                       // סוף הדיבור האחרון של שיחה / משימה (שעון השמע, שעון המשחק)
  const closing = new Set();                                     // קולות שמסיימים משפט / מילה ודועכים — הבא בתור מחכה להם
  const flow = [], order = [], orderAt = new Map();              // יומן העצירות; סדר השורות המוקלטות (לטעינה מראש)
  const note = (k, v, x) => { flow.push({ k, line: v.lineId || v.who, ch: v.ch, t: Math.round(simT * 10) / 10, ...x }); if (flow.length > 60) flow.shift(); };
  const running = () => { const ac = o.ac(); return !!(ac && ac.state !== 'closed'); };
  const queue = [], stats = { recorded: 0, game: 0, silent: 0, loadMs: 0, failed: 0 };

  async function load() {
    const [chars, idx] = await Promise.all([o.data.json('story/characters.json'), o.data.json('voices/index.json')]);
    for (const c of (chars && chars.characters) || []) {
      const g = c.gameVoice || {}, q = VOICE_PRESETS[c.id] || (c.id === 'nahum' ? VOICE_PRESETS.nachum : null) || {};
      presets[c.id] = { name: c.short || c.name, pitch: g.pitch || 140, rate: (g.rate || 5) / 5, timbre: q.timbre || WAVE_TIMBRE[g.wave] || 'soft', vib: 0.004 + (g.vibrato || 0.1) * 0.03, range: g.range || 6 };
    }
    if (idx && typeof idx === 'object') Object.assign(recIndex, idx);
    order.push(...Object.keys(recIndex).filter((k) => !k.startsWith('shows.')).sort()); order.forEach((k, i) => orderAt.set(k, i));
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
  const decode = (ac, key) => pack(recIndex[key]).then((pk) => (pk[key] ? ac.decodeAudioData(decodeVoice(pk[key])) : null));
  function buffer(key) {
    if (bufs.has(key)) { const b = bufs.get(key); bufs.delete(key); bufs.set(key, b); return b; }   // LRU
    const ac = o.ac(); if (!ac || !isRecorded(key)) return Promise.resolve(null);
    const t0 = performance.now();
    const p = decode(ac, key).catch(() => new Promise((r) => setTimeout(r, 400)).then(() => decode(ac, key)))   // תקלת רשת רגעית — ניסיון שני
      .then((b) => { stats.loadMs = Math.round(performance.now() - t0); if (b && bufs.get(key) === p) decoded.add(key); return b; })
      .catch((e) => { bufs.delete(key); stats.failed++; return null; });
    bufs.set(key, p);
    while (bufs.size > CACHE) { const k = bufs.keys().next().value; bufs.delete(k); decoded.delete(k); }
    return p;
  }
  /* השורות הבאות אחרי שורה (m01.05 → m01.06…): מפוענחות עוד לפני שמבקשים אותן */
  function ahead(key) {
    const i = orderAt.get(key); if (i == null || !o.ac()) return;
    const pre = key.slice(0, key.lastIndexOf('.') + 1);
    let p = Promise.resolve();
    for (let j = i + 1; j <= i + AHEAD_N && j < order.length && order[j].startsWith(pre); j++) { const k = order[j]; p = p.then(() => buffer(k)); }
  }
  /** טעינה מוקדמת של שורות מסוימות (סרט הפתיחה): בלי הקשר שמע — רק החבילות (import); עם הקשר — עד AudioBuffer מפוענח.
      מחזיר Promise שמתממש כשכולן מוכנות (או נכשלו) */
  function preload(keys) {
    const ac = o.ac();
    return Promise.all((keys || []).filter(isRecorded).map((k) => (ac ? buffer(k) : pack(recIndex[k]).catch(() => null)))).then(() => true, () => false);
  }
  /** השורה מוכנה לניגון מיד: מפוענחת, או שאין לה הקלטה בכלל (אז "קול משחק", בלי המתנה) */
  const lineReady = (key) => !isRecorded(key) || decoded.has(key);
  /** טעינה מוקדמת (תחילת משימה): כל החבילות של השורות שמתחילות ב-prefix, ו-6 השורות הראשונות מפוענחות — אחת אחרי השנייה, לא בבת אחת */
  function prefetch(prefix) {
    const K = order.filter((k) => k.startsWith(prefix) && isRecorded(k)); if (!K.length) return 0;
    let p = Promise.resolve();
    for (const n of new Set(K.map((k) => recIndex[k]))) p = p.then(() => pack(n)).catch(() => null);
    if (o.ac()) for (const k of K.slice(0, 6)) p = p.then(() => buffer(k));
    return K.length;
  }

  /* ---------- ניגון ---------- */
  function wire(v, from) {
    const ac = o.ac(), src = ac.createBufferSource(), g = ac.createGain(), at = ac.currentTime + 0.03;
    src.buffer = v.buf; src.connect(g); g.connect(o.out());
    const lvl = loudnessGain(v.buf);
    if (from > 0.05) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(lvl, at + 0.05); } else g.gain.value = lvl;
    src.start(at, from);
    v.node = { src, g }; v.base = from - at; v.end = at + v.buf.duration - from + 0.05;
    src.onended = () => { try { src[DC](); g[DC](); } catch (e) { /* */ } if (v.node && v.node.src === src) ended(v); };
  }
  /* המקום בהקלטה (שנ׳) — גם כשהקול מוחזק */
  function position(v) {
    if (v.state === 'held' || v.state === 'closing') return v.from;
    if (v.silent) return v.off0 + v.dur - v.left;
    if (v.node && v.node.src) return Math.max(0, o.ac().currentTime + v.base);
    return 0;
  }
  function begin(v) {
    const ac = o.ac(), out = o.out(), again = v.state === 'held';
    if (again) {                                                  // הרדיו ממשיך אחרי שיחה — מתחילת המשפט הבא
      v.state = 'playing'; o.emit('audio:voice-hold', { id: v.id, on: false }); note('resume', v, { at: Math.round(v.from * 10) / 10 });
      v.cut = null; v.why = null;
      if (v.buf && !v.silent) wire(v, v.from);
      speakNow(); return;
    }
    v.state = 'playing';
    v.off0 = Math.max(0, +v.opts.offset || 0);
    if (v.buf && ac && out) {
      const off = v.off0 = Math.max(0, Math.min(v.off0, v.buf.duration - 0.2));   // offset — המשך של תוכנית שנעצרה (r8)
      const E = v.ch === 'dialog' ? speechEdges(v.buf) : null;
      if (E && !off) v.off0 = E[0];
      wire(v, v.off0); v.dur = v.buf.duration - v.off0 + 0.05;
      if (E && E[1] < v.buf.duration - 0.05) { const z = v.end - 0.05 - (v.buf.duration - E[1]); v.node.src.stop(z); v.end = z + 0.05; v.dur = E[1] - v.off0 + 0.05; }
      v.recorded = true; stats.recorded++;
    } else if (ac && out && ac.state === 'running') {
      const gv = gameVoice(ac, v.text, { ...preset(v.who), v: 0.55, dest: out });
      v.node = { gv }; v.dur = Math.max(gv.dur, v.opts.duration || readTime(v.text)); v.end = ac.currentTime + v.dur; stats.game++;
      if (isRecorded(v.lineId)) note('game', v);
    } else { v.dur = v.opts.duration || readTime(v.text); v.left = v.dur; v.silent = true; stats.silent++; }
    if (v.ch === 'dialog' && v.lineId) ahead(v.lineId);
    o.emit('audio:voice-start', { id: v.id, who: v.who, name: preset(v.who).name || v.who, text: v.text, lineId: v.lineId || null, duration: Math.round(v.dur * 100) / 100, recorded: !!v.recorded, channel: v.ch });
    speakNow();
  }
  function held(v) { v.state = 'held'; v.heldAt = clock(); v.cut = null; o.emit('audio:voice-hold', { id: v.id, on: true }); speakNow(); }
  /* המקור נגמר: מעצמו, או אחרי שסיים משפט ודעך */
  function ended(v) {
    if (v.state === 'closing') {
      closing.delete(v); v.node = null;
      if (v.then === 'held' && v.cut) { held(v); pump(); return; }
    }
    finish(v);
  }
  /**
   * עוצרים קול בלי לחתוך מילה. how: 'sentence' | 'word' | 'now' (סגירת המשחק); then: 'held' — הרדיו מחכה לסוף השיחה, אחרת — נגמר.
   * מחזיר מאיפה להמשיך (שנ׳ בהקלטה), או null כשאין
   */
  function settle(v, how, then, why) {
    if (v.state === 'done') return null;
    if (then !== 'held' || !v.why) v.why = why || 'stop';
    if (v.state === 'closing') { if (then !== 'held') v.then = 'done'; return v.from; }
    if (v.state === 'held') { const p = v.from; if (then !== 'held') { v.cut = 'sentence'; finish(v); } return p; }
    if (v.state !== 'playing') { finish(v); return null; }
    const ac = o.ac();
    if (v.silent) { v.from = position(v); v.cut = 'sentence'; const p = v.from; if (then === 'held') held(v); else finish(v); return p; }
    if (!v.node || !v.node.src || !ac || ac.state !== 'running' || how === 'now') { v.from = v.node && v.node.src ? (how === 'now' ? position(v) : pausePoint(v.buf, position(v), WORD_MAX, 'word').resume) : 0;
      if (v.node && v.node.gv) v.left = Math.max(0, v.end - ac.currentTime);
      v.cut = v.node && !(v.node.src && ac && ac.state !== 'running') ? 'hard' : 'word';   // 'hard' — נחתך באמת (קול משחק / סגירה); שמע מושהה — לא נשמע דבר
      const p = v.from; finish(v); return p; }
    const pos = Math.max(0, position(v));
    const quick = how === 'switch'; if (quick) how = 'word';
    let p = pausePoint(v.buf, pos + 0.03, how === 'sentence' ? SENTENCE_MAX : WORD_MAX, how);
    if (p.kind === 'soft' && !quick) p = pausePoint(v.buf, pos + 0.03, SENTENCE_MAX, how);   // מילה ארוכה — ההפסקה הראשונה אחריה
    const T = p.at - v.base;                                      // הרגע בשעון השמע
    v.state = 'closing'; v.quick = quick && v.ch !== 'dialog'; v.then = then || 'done'; v.from = p.resume; closing.add(v);
    if (p.kind !== 'end') {
      v.cut = p.kind; v.node.g.gain.setTargetAtTime(0, T, FADE_TC); v.node.src.stop(T + FADE); v.end = T + FADE;
      note(v.then === 'held' ? 'hold' : 'stop', v, { cut: p.kind, how, wait: Math.round((p.at - pos) * 100) / 100, at: Math.round(p.at * 10) / 10 });
    }
    if (v === cur) { cur = null; v.wasCur = true; }
    return p.resume;
  }
  function finish(v) {
    if (v.state === 'done') return;
    const was = v.state; v.state = 'done'; closing.delete(v);
    if (v.node) {
      try {
        const ac = o.ac(), t = ac ? ac.currentTime : 0, N = v.node; v.node = null;
        if (N.src) { N.g.gain.setTargetAtTime(0, t, FADE_TC); N.src.stop(t + FADE); setTimeout(() => { try { N.g[DC](); } catch (e) { /* */ } }, 400); }
        if (N.gv && ac && t < N.gv.end) N.gv.stop();
      } catch (e) { /* כבר נעצר */ }
    }
    if (v.ch === 'dialog' && (was === 'playing' || was === 'closing')) { const ac = o.ac(); lastDlg.ac = ac ? ac.currentTime : -1e9; lastDlg.sim = simT; lastDlg.call = v.opts.kind === 'call'; lastDlg.hold = Math.max(HOLD, Math.min(8, (+v.opts.hold || 0) + 0.4)); }
    if (v === cur) cur = null; if (v === host) host = null;
    const qi = queue.indexOf(v); if (qi >= 0) queue.splice(qi, 1);
    o.emit('audio:voice-end', { id: v.id, who: v.who, cut: v.cut || null, at: v.cut && (v.buf || v.silent) ? v.from : null, why: v.cut ? v.why || 'stop' : 'end', left: v.cut ? Math.max(0, Math.round((v.buf ? v.buf.duration - v.from : v.left || 0) * 10) / 10) : 0 });
    speakNow();
    pump();
  }
  const clock = () => { const ac = o.ac(); return ac && ac.state === 'running' ? ac.currentTime : simT; };
  const talking = () => !!(cur || queue.length || [...closing].some((v) => v.ch === 'dialog'));
  /* שיחה / משימה מדברת — כולל הרווח הקצר שבין שורה לשורה (הרדיו לא חוזר לחצי שנייה באמצע שיחה) */
  function engaged() {
    if (talking()) return true;
    const ac = o.ac(), sim = simT - lastDlg.sim;
    if (!ac || ac.state !== 'running') return sim < lastDlg.hold;
    const real = ac.currentTime - lastDlg.ac;                     // המשחק נתקע לרגע בין שורה לשורה — סופרים גם את זמן המשחק (עד 8 שנ׳)
    return real < lastDlg.hold || (real < 8 && (sim < 1 || !!(o.conversing && o.conversing())));
  }
  /* דיבור → המוזיקה יורדת; עולה חזרה רק כשהשיחה כולה נגמרה (ולא בין שורה לשורה) */
  function speakNow() {
    const on = !!(cur && cur.state === 'playing') || !!(host && host.state === 'playing') || closing.size > 0;
    // רק קול של התחנה הקודמת שמסיים מילה (מעבר תחנה): בלי הזנב של 0.6 שנ׳ — השידור החדש כבר התחיל
    const leaving = on && !(cur && cur.state === 'playing') && !(host && host.state === 'playing') && [...closing].every((v) => v.quick);
    if (on) talkOff = leaving ? -1e9 : clock() + 0.6;
    const s = on || (spoke === true && (engaged() || (clock() < talkOff && talkOff - clock() < 1)));
    if (s !== spoke) { spoke = s; o.onSpeak && o.onSpeak(s); }
  }

  async function prepare(v) {
    if (!v.text && v.lineId) {
      if (linesReady) await linesReady;
      const ln = lines.get(v.lineId);
      if (ln) { v.text = ln.text; if (!v.who) v.who = ln.char; }
    }
    if (!v.who) v.who = 'client';
    if (!v.text) v.text = '';
    if (!v.buf && isRecorded(v.lineId) && o.ac()) {
      const t = new Promise((r) => setTimeout(() => r(null), LOAD_MAX * 1000));
      v.buf = await Promise.race([buffer(v.lineId), t]);
    }
    if (v.state === 'wait') v.state = 'ready';
  }
  function enqueue(v) {
    v.state = 'wait';
    const needsWork = (!v.text && v.lineId) || (!v.buf && isRecorded(v.lineId) && o.ac());
    if (needsWork) prepare(v).then(pump, (e) => { o.onError && o.onError(e); v.state = 'ready'; pump(); });
    else { if (!v.who) v.who = 'client'; v.state = 'ready'; }
    // קול רדיו חדש מחליף את הקודם — הקודם מסיים את המשפט, והחדש אחריו (אף פעם לא שני קולות רדיו יחד; r3-voice)
    if (v.ch === 'radio') { if (host && host !== v) { const h = host; host = null; settle(h, 'sentence', 'done', 'replaced'); } host = v; } else queue.push(v);
    pump();
    return v.id;
  }
  function pump() {
    const q = queue[0];
    if (!cur && q && q.state === 'ready') {
      if (host && host.state === 'playing') settle(host, q.opts.urgent ? 'word' : 'sentence', 'held', 'call');   // השדרן מסיים את המשפט (גם בזמן הצלצול)
      if (cur || queue[0] !== q) return;                          // settle נגמר מיד (בלי שמע) וכבר קידם את התור
      if (!closing.size && !(host && host.state === 'playing') && !(q.notBefore > performance.now())) { cur = queue.shift(); begin(cur); }
    }
    if (host && !cur && !queue.length && !closing.size && (host.state === 'ready' || host.state === 'held') && !engaged()) {
      if (host.state === 'held' && !host.opts.buf && host.dur < 20 && clock() - host.heldAt > STALE) finish(host);   // שורה קצרה של השדרן שחיכתה יותר מדי — כבר לא רלוונטית
      else begin(host);
    }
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
  const byId = (id) => (cur && cur.id === id ? cur : host && host.id === id ? host : queue.find((x) => x.id === id) || [...closing].find((x) => x.id === id) || null);
  /** עוצרים קול (how: 'word' — ברירת מחדל, 'sentence', 'now'). מחזיר מאיפה להמשיך בהקלטה (שנ׳), או null */
  function stop(id, how, why) { const v = byId(id); return v ? settle(v, how || 'word', 'done', why) : null; }
  /* צעד משחק (dt) — קולות בלי שמע נגמרים לפי הזמן; קולות עם שמע — לפי שעון השמע */
  function update(dt) {
    simT += dt;
    for (const v of [cur, host]) if (v && v.state === 'playing' && v.silent) { v.left -= dt; if (v.left <= 0) finish(v); }
    if (!running()) { pump(); speakNow(); }
  }
  function tick() {
    const ac = o.ac(); if (!ac) return;
    for (const v of [cur, host, ...closing]) if (v && (v.state === 'playing' || v.state === 'closing') && !v.silent && ac.currentTime >= v.end + (v.node && v.node.src ? 0.5 : 0)) ended(v);
    pump(); speakNow();                                           // קודם הבא בתור — שהמוזיקה לא תקפוץ לרגע בין דובר לדובר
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
    speaking: talking, engaged,
    /** אותה שיחת טלפון עוד נמשכת (השורה האחרונה הייתה 'call', וההפסקה קצרה) */
    inCall: () => engaged() && !!lastDlg.call,
    /** הקול עוד חי (מחכה, מתנגן, מוחזק בזמן שיחה, או מסיים משפט) — ומה המקום שלו בהקלטה */
    alive: (id) => !!byId(id),
    at: (id) => { const v = byId(id); return v && (v.state === 'playing' || v.state === 'held' || v.state === 'closing') ? position(v) : null; },
    flow: () => flow.slice(-20),
    hostBusy: () => !!host,
    busy: () => engaged() || !!host || closing.size > 0,
    current: () => (cur ? { id: cur.id, who: cur.who, recorded: !!cur.recorded } : host ? { id: host.id, who: host.who, recorded: !!host.recorded, radio: true } : null),
    stats: () => ({ ...stats, queued: queue.length, packs: packs.size, cached: bufs.size }),
    stopAll() { for (const v of [cur, host, ...queue, ...closing]) if (v) finish(v); },
  };
}

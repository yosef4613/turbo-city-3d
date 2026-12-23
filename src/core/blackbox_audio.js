// הקופסה השחורה — השמע (סבב 4, מכונה 47). פעם בשנייה, ולפי אירועים; אף פעם לא בתוך פריים.
// · ריקון מאגר (קטיעה אמיתית ברמקול): AudioContext.playbackStats (כרום חדש) / playoutStats (השם הקודם). אין — הפער בין שעון השמע
//   לשעון האמיתי. בכוונה בלי AudioWorklet: כשיש worklet בהקשר, כרום מעביר אליו את כל עיבוד השמע, ובמחשב של 2 ליבות זה עצמו עלול לקטוע.
// · הקשר suspended כשהלשונית גלויה · משפט שנעצר לפני הסוף (voice-start מול voice-end) · קטע רדיו שאיחר (audio:late)
// · שידור חי שנתקע (waiting/playing של <audio>) · אירועים מוסכמים עם מכונות 42 ו-43: audio:late, audio:cut, audio:stall, audio:voice-end {why, left}
import { audioName } from './blackbox_report.js';
const MAX = 40;
const r1 = (x) => Math.round(x * 10) / 10;
const CUT_MIN = 0.6; // שניות שחסרות — פחות מזה זה סוף רגיל

export function createAudioWatch({ bus, log, sec, audio, stalls, touch }) {
  const A = { state: 'none', src: '', underN: 0, underMs: 0, latency: 0, susN: 0, susMs: 0, by: {}, list: [], voices: 0, station: '' };
  let ac = null, seen = null, susAt = 0, unlocked = false;
  const live = new Map(), recent = []; // recent: [זמן, סוג] — מה קרה ממש לפני שמשפט נעצר
  let waitAt = 0;

  function add(kind, ms, what, why) {
    const b = A.by[kind] || (A.by[kind] = { n: 0, ms: 0 }); b.n++; b.ms += ms || 0;
    A.list.push([r1(sec()), kind, Math.round(ms || 0), what || '', why || '']);
    if (A.list.length > MAX) A.list.shift();
    log(`שמע: ${audioName(kind)}${what ? ' ' + what : ''}${ms ? ` ${Math.round(ms)} מ"ש` : ''}`, 'audio');
    touch();
  }
  const note = (k) => { recent.push([performance.now(), k]); if (recent.length > 12) recent.shift(); };
  // הסיבה לעצירה של משפט, כשהמנוע לא אמר: מה קרה סמוך אליה (0.25 שנ' לפני, 0.15 אחרי)
  function guess(t) {
    let w = '';
    for (const [at, k] of recent) if (t - at < 250) w = k;
    return w || 'unknown';
  }

  function hook(c) {
    ac = c; seen = null; A.state = c.state;
    if (c.addEventListener) c.addEventListener('statechange', () => onState(c.state));
    onState(c.state);
  }
  function onState(s) {
    A.state = s;
    if (s === 'running') { if (susAt) { const d = performance.now() - susAt; susAt = 0; if (d > 400) { A.susN++; A.susMs += d; add('suspended', d); } } } else if (unlocked && !document.hidden && !susAt) susAt = performance.now();
  }
  function stats() {
    const p = ac.playbackStats || ac.playoutStats;
    if (!p) return null;
    if (p.underrunEvents != null) return { n: p.underrunEvents, ms: p.underrunDuration * 1000, lat: p.averageLatency * 1000 };
    if (p.fallbackFramesEvents != null) return { n: p.fallbackFramesEvents, ms: p.fallbackFramesDuration, lat: p.averageLatency };
    return null;
  }

  function tick() {
    if (!ac) { const a = audio(); const c = a && a.context ? a.context() : null; if (c) hook(c); return; }
    if (ac.state === 'closed') { ac = null; return; }
    if (ac.state !== A.state) onState(ac.state);
    if (document.hidden) { susAt = 0; seen = null; return; }
    if (ac.state !== 'running') { if (unlocked && !susAt) susAt = performance.now(); seen = null; return; }
    unlocked = true;
    const t = performance.now(), s = stats();
    let n = 0, ms = 0;
    if (s) {
      A.src = 'playbackStats'; A.latency = Math.round(s.lat || 0);
      if (seen && seen.n != null) { n = s.n - seen.n; ms = s.ms - seen.ms; }
      seen = { n: s.n, ms: s.ms };
    } else {
      A.src = 'clock'; A.latency = Math.round(((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 1000);
      const off = ac.currentTime * 1000 - t;               // קבוע כל עוד השמע זורם; יורד = השמע פיגר אחרי הזמן האמיתי
      if (seen && seen.off != null) { const lost = seen.off - off; if (lost > 60) { n = 1; ms = lost; seen.off = off; } else if (off > seen.off) seen.off = off; else seen.off -= 0.5; }
      else seen = { off };
    }
    if (n > 0) {
      A.underN += n; A.underMs += Math.max(0, ms);
      const t1 = sec(), near = stalls().some((x) => t1 - x.t < 2.2);
      add('underrun', ms, n > 1 ? `×${n}` : '', near ? 'with-stall' : 'no-stall');
    }
  }

  bus.on('audio:unlocked', () => { const a = audio(); const c = a && a.context ? a.context() : null; if (c && c !== ac) hook(c); }, 'blackbox');
  for (const [type, k] of Object.entries({ 'radio:station': 'station', 'player:exit-vehicle': 'exit-car', 'mission:failed': 'mission', 'mission:completed': 'mission', 'mission:started': 'mission', 'mission:step': 'mission', 'core:loaded': 'load' })) bus.on(type, () => note(k), 'blackbox');
  bus.on('radio:station', (p) => { A.station = p.id || ''; log('רדיו: ' + (p.name || p.id || '')); }, 'blackbox');
  bus.on('radio:source', (p) => { if (p.why) add('source', 0, p.station + ' → ' + p.source, String(p.why).slice(0, 60)); }, 'blackbox');
  bus.on('core:mode', (p) => note(p.mode === 'pause' ? 'pause' : 'mode'), 'blackbox');
  // שעון השמע אם הוא רץ (משפט מושהה לא נחשב קטוע), אחרת השעון הרגיל — אותו שעון בהתחלה ובסוף של המשפט
  const acClock = () => (ac && ac.state === 'running' ? ac.currentTime * 1000 : null);
  bus.on('audio:voice-start', (p) => {
    A.voices++;
    for (const v of live.values()) if (v.ch === p.channel) v.over = true;     // משפט חדש באותו ערוץ לפני שהקודם נגמר
    if (live.size > 20) live.clear();
    live.set(p.id, { at: performance.now(), atAc: acClock(), dur: (p.duration || 0) * 1000, id: p.lineId || p.who || '', ch: p.channel, over: false });
    note(p.channel === 'radio' ? 'replaced' : 'call');
  }, 'blackbox');
  bus.on('audio:voice-end', (p) => {
    const v = live.get(p.id); if (!v) return;
    live.delete(p.id);
    if (p.why === 'end') return;
    // left: 0 עם why של עצירה — קול בלי הקלטה (המנוע לא יודע כמה נשאר): מחשבים לפי האורך הצפוי
    const left = p.left > 0 ? p.left * 1000 : v.dur - (v.atAc != null && ac ? ac.currentTime * 1000 - v.atAc : performance.now() - v.at);
    if (!(left > CUT_MIN * 1000)) return;
    // cut (מכונה 43): 'sentence' / 'word' — עצירה חלקה בסוף משפט או מילה, עם דעיכה; 'hard' / 'soft' — נחתך באמת
    if (p.cut === 'sentence' || p.cut === 'word') add('voice-soft', left, v.id, p.why);
    else if (p.why || v.over) add('voice-cut', left, v.id, p.why || 'replaced');
    else { const t = performance.now(); setTimeout(() => add('voice-cut', left, v.id, guess(t)), 150); }
  }, 'blackbox');
  bus.on('audio:late', (p) => add('late', p.ms, p.what || ''), 'blackbox');
  bus.on('audio:cut', (p) => { if (p.why !== 'end') add('cut', (p.left || 0) * 1000, [p.what, p.id].filter(Boolean).join(' '), p.why); }, 'blackbox');
  bus.on('audio:stall', (p) => { if (p.phase !== 'start') add('stream', p.ms, p.src || '', p.why || p.phase); }, 'blackbox');

  // השידור החי — <audio class="tc-stream">: אירועי מדיה לא "עולים" בדף, אבל נתפסים בשלב הלכידה. בלי לגעת ב-stream.js
  const isStream = (e) => e.target && e.target.classList && e.target.classList.contains('tc-stream');
  document.addEventListener('waiting', (e) => { if (isStream(e) && !waitAt && e.target.currentTime > 0.5) waitAt = performance.now(); }, true);
  document.addEventListener('playing', (e) => { if (isStream(e) && waitAt) { const d = performance.now() - waitAt; waitAt = 0; if (d > 150) add('stream', d, 'שידור חי', 'buffer'); } }, true);
  document.addEventListener('emptied', (e) => { if (isStream(e)) waitAt = 0; }, true);

  return {
    tick,
    state: () => ({ ...A, underMs: Math.round(A.underMs), susMs: Math.round(A.susMs), suspendedNow: susAt ? Math.round(performance.now() - susAt) : 0 }),
    brief: () => ({ state: A.state, station: A.station, underN: A.underN, suspendedNow: susAt ? Math.round(performance.now() - susAt) : 0 }),
  };
}

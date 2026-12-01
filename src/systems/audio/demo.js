/* ===== src/systems/audio/demo.js — רצף הבדיקה של ?test=audio (סבב 2) =====
   מתחיל מעצמו כשהשמע נפתח (לחיצה ראשונה), ומנגן לפי הסדר — בלי שאר המשחק (העולם, המצלמה והרכבים לא נוגעים):
     engine   (0–7 שנ׳)   מנוע בסרק, ואז מאיץ בהילוכים 1→5 (סל"ד עולה, נקישת הילוך, "פיצוץ" אגזוז בעזיבה)
     drift    (7–12)       דריפט: החלקה (חריקת צמיגים), ניטרו, בלימה חזקה, ובסוף התנגשות
     radio_*  (20 שנ׳ לכל תחנה; ‎&fast — 6)  קול טורבו → קלאסי → שמחה (החלפה עם רחש כוונון וג׳ינגל)
     voice_rec            השורה המוקלטת m01.01 (זאב) — מ-data/voices, בטעינה לפי דרישה
     voice_game           שורה של מרדכי שלא הוקלטה — "קול משחק"
   בכל 100 מ"ש נמדדת רמת הפלט (AnalyserNode) בראשי ובכל ערוץ; התוצאה ב-__TC3D.state().audio.demo. ===== */

export function createDemo(H) {
  const fast = H.params.has('fast'), RADIO = fast ? 6 : 20;
  const PH = [['engine', 7], ['drift', 5], ['radio_kol_turbo', RADIO], ['radio_classic', RADIO], ['radio_simcha', RADIO], ['voice_rec', 0], ['voice_game', 0]];
  const st = { running: false, done: false, phase: null, t: 0, phases: {}, events: { voiceStart: [], nowplaying: [], station: [] }, t0: 0, pi: -1, phaseT: 0, voiceId: null, voiceEnded: false, errors: 0 };
  const buf = new Float32Array(2048);
  const rms = (a) => { a.getFloatTimeDomainData(buf.subarray(0, a.fftSize)); let s = 0; for (let i = 0; i < a.fftSize; i++) s += buf[i] * buf[i]; return Math.sqrt(s / a.fftSize); };
  H.on('audio:voice-start', (e) => { st.events.voiceStart.push({ id: e.id, who: e.who, lineId: e.lineId, recorded: e.recorded, duration: e.duration }); });
  H.on('audio:voice-end', (e) => { if (e.id === st.voiceId) st.voiceEnded = true; });
  H.on('radio:nowplaying', (e) => st.events.nowplaying.push(e.station + ': ' + e.title));
  H.on('radio:station', (e) => st.events.station.push(e.id));

  function enter(i) {
    st.pi = i; st.phaseT = 0; const [name] = PH[i] || [];
    st.phase = name || 'done';
    if (!name) { st.done = true; st.running = false; H.radio && H.radio.setActive(false); return; }
    st.phases[name] = { n: 0, master: 0, music: 0, voice: 0, sfx: 0, peak: 0 };
    if (name.startsWith('radio_')) { H.radio.setActive(true); H.api.setStation(name.slice(6)); }
    if (name === 'voice_rec') { H.radio.setActive(false); st.voiceEnded = false; st.voiceId = H.api.say('m01.01'); }
    if (name === 'voice_game') { st.voiceEnded = false; st.voiceId = H.api.say('mordechai', 'בדיקה, בדיקה! זו שורה שעוד לא הוקלטה, ולכן שומעים "קול משחק". אני מרדכי, וזה "קול טורבו"!', { lineId: 'radio.test.unrecorded' }); }
  }
  /* המנוע: סרק שנייה, ואז 5 הילוכים — בכל אחד הסל"ד עולה 2,200 → 6,600 */
  function engineAt(t) {
    if (t < 1) return { rpm: 850, gear: 1, load: 0.08, kmh: 0 };
    const g = Math.min(4, Math.floor((t - 1) / 1.15)), f = Math.min(1, ((t - 1) - g * 1.15) / 1.15);
    const lift = t > 6.6;
    return { rpm: lift ? 6200 - (t - 6.6) * 4000 : 2200 + f * 4400 + g * 150, gear: g + 1, load: lift ? 0.02 : 1, kmh: 10 + (g + f) * 30 };
  }
  function tick() {
    const A = H.A; if (!A || !st.running) return;
    const now = A.ac.currentTime, t = now - st.t0;
    st.t = Math.round(t * 10) / 10;
    st.phaseT = t - (st.phaseStart || 0);
    const [name, len] = PH[st.pi] || [];
    // מנוע / דריפט — ישירות דרך engine() של ה-api, והמערבל מתעדכן כאן (אין לולאת משחק במצב בדיקה ידני)
    if (name === 'engine' || name === 'drift') {
      const q = name === 'engine' ? engineAt(st.phaseT) : { rpm: 5400 + Math.sin(st.phaseT * 3) * 500, gear: 3, load: st.phaseT > 3.6 ? 0.1 : 0.85, kmh: st.phaseT > 3.6 ? Math.max(8, 70 - (st.phaseT - 3.6) * 60) : 70, slip: st.phaseT < 3.4 ? 0.8 : 0 };
      if (name === 'drift' && st.phaseT > 1.6 && st.phaseT < 3.2) { q.nitro = 1; q.load = 1; }
      H.api.engine('demo', q);
      H.envBox.env = { now, V: null, W: null, playerVid: null, playerMode: 'drive', playerPos: null, lis: { x: 0, y: 1.5, z: 0 }, wanted: 0, horn: false, weather: 'clear', tod: 12, inCar: true, duck: 1, kindOf: () => 'car' };
      if (name === 'drift' && !st.crashed && st.phaseT > 4.3) { st.crashed = true; A.S.play('crash', { v: 1, glass: true }, { sub: 'ui', prio: 5 }); }
    } else H.envBox.env = null;
    A.S.tick();
    // מדידה
    if (name) {
      const P = st.phases[name], m = rms(A.ana);
      P.n++; P.master += m; P.music += rms(A.taps.music); P.voice += rms(A.taps.voice); P.sfx += rms(A.taps.sfx); if (m > P.peak) P.peak = m;
    }
    const next = len ? st.phaseT >= len : (name === 'voice_rec' || name === 'voice_game') ? st.voiceEnded && st.phaseT > 0.5 || st.phaseT > 40 : false;
    if (next) { st.phaseStart = t; enter(st.pi + 1); }
  }
  const db = (x) => (x > 1e-6 ? Math.round(20 * Math.log10(x) * 10) / 10 : -120);
  return {
    get running() { return st.running; },
    start() { if (st.running || st.done) return; const A = H.A; st.running = true; st.t0 = A.ac.currentTime; st.phaseStart = 0; enter(0); },
    tick,
    stop() { st.running = false; },
    state() {
      const ph = {};
      for (const [k, P] of Object.entries(st.phases)) { const n = Math.max(1, P.n); ph[k] = { n: P.n, master: db(P.master / n), music: db(P.music / n), voice: db(P.voice / n), sfx: db(P.sfx / n), peak: db(P.peak) }; }
      return { phase: st.phase, t: st.t, done: st.done, phases: ph, voices: st.events.voiceStart.slice(-4), nowplaying: st.events.nowplaying.slice(-6), stations: st.events.station.slice(-4) };
    },
  };
}

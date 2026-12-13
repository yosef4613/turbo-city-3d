/* ===== src/systems/audio/demo.js — רצף הבדיקה של ?test=audio (סבב 2) =====
   מתחיל מעצמו כשהשמע נפתח (לחיצה ראשונה), ומנגן לפי הסדר — בלי שאר המשחק (העולם, המצלמה והרכבים לא נוגעים):
     engine   (0–7 שנ׳)   מנוע בסרק, ואז מאיץ בהילוכים 1→5 (סל"ד עולה, נקישת הילוך, "פיצוץ" אגזוז בעזיבה)
     drift    (7–12)       דריפט: החלקה (חריקת צמיגים), ניטרו, בלימה חזקה, ובסוף התנגשות
     radio_*  (20 שנ׳ לכל תחנה; ‎&fast — 6)  המלחין: קול טורבו → קלאסי → שמחה (החלפה עם רחש כוונון וג׳ינגל; r8 — "קלאסי" ו"שמחה" הם
                          הגיבוי של התחנות, ולכן ישירות דרך radio.js, לא דרך setStation)
     voice_rec            השורה המוקלטת m01.01 (זאב) — מ-data/voices, בטעינה לפי דרישה
     voice_game           שורה של מרדכי שלא הוקלטה — "קול משחק"
   סבב 3:
     ring      (3)         say(..., {kind:'call'}) — צלצול 'phoneRing' לפני הדיבור
     nitro     (4)         מנוע בלי ניטרו 1.5 שנ׳, ואז ניטרו — ה"ווש" (nitroOn) והלולאה 'nitro'
     jet       (7)         מטוס ממריא שחולף ליד המאזין (env.planes) — 'jetSp' במרחב, עם דופלר עולה ויורד
     show_ad              "קול טורבו" עם שירים קצרים (10–14 שנ׳ בבדיקה): פרסומת בין שירים (forceAd)
     show_news            האירוע story:chapter {chapter:2} (סוף פרק 1) → מהדורה 1 עולה; 5 שנ׳ של מדידה
     show_talk            פרק 2 נגמר (בשקט) + השעה 10:00 → אירוח; באמצע — יציאה וחזרה "לרכב" (הצטרפות מהאמצע)
   בכל 100 מ"ש נמדדת רמת הפלט (AnalyserNode) בראשי ובכל ערוץ; התוצאה ב-__TC3D.state().audio.demo. ===== */

export function createDemo(H) {
  const fast = H.params.has('fast'), RADIO = fast ? 6 : 20;
  const PH = [['engine', 7], ['drift', 5], ['radio_kol_turbo', RADIO], ['radio_classic', RADIO], ['radio_simcha', RADIO], ['voice_rec', 0], ['voice_game', 0], ['ring', 3], ['nitro', 4], ['jet', 7], ['show_ad', 0], ['show_news', 0], ['show_talk', 0]];
  const st = { running: false, done: false, phase: null, t: 0, phases: {}, events: { voiceStart: [], nowplaying: [], station: [], ticker: [] }, seen: {}, played: {}, dop: [9, 0], loopsSeen: {}, t0: 0, pi: -1, phaseT: 0, voiceId: null, voiceEnded: false, errors: 0 };
  const buf = new Float32Array(2048);
  const rms = (a) => { a.getFloatTimeDomainData(buf.subarray(0, a.fftSize)); let s = 0; for (let i = 0; i < a.fftSize; i++) s += buf[i] * buf[i]; return Math.sqrt(s / a.fftSize); };
  H.on('audio:voice-start', (e) => { st.events.voiceStart.push({ id: e.id, who: e.who, lineId: e.lineId, recorded: e.recorded, duration: e.duration }); });
  H.on('audio:voice-end', (e) => { if (e.id === st.voiceId) st.voiceEnded = true; });
  H.on('radio:nowplaying', (e) => { st.events.nowplaying.push(e.station + ': ' + e.title); st.played[e.station] = 1; });
  H.on('radio:station', (e) => st.events.station.push(e.id));
  H.on('radio:nowplaying', (e) => { const k = e.kind === 'ad' || e.kind === 'show' ? e.show || e.ad : null; if (k && st.seen[k] == null && H.A) st.seen[k] = H.A.ac.currentTime; });
  H.on('radio:ticker', (e) => { if (e.kind === 'ad' || e.kind === 'show') { st.events.ticker.push(e.text); if (st.events.ticker.length > 12) st.events.ticker.shift(); } });
  const seenOf = (pre) => { let best = null; for (const [k, t] of Object.entries(st.seen)) if (k.startsWith(pre) && (best == null || t > best)) best = t; return best; };

  function enter(i) {
    st.pi = i; st.phaseT = 0; const [name] = PH[i] || [];
    st.phase = name || 'done';
    if (!name) { st.done = true; st.running = false; H.envBox.env = null; H.radio && H.radio.setActive(false); return; }
    st.phases[name] = { n: 0, master: 0, music: 0, voice: 0, sfx: 0, peak: 0, sfxPeak: 0 };
    if (name.startsWith('radio_')) { H.radio.setActive(true); H.api.setStation('kol_turbo'); H.radio.set(name.slice(6), true); }
    if (name === 'voice_rec') { H.radio.setActive(false); st.voiceEnded = false; st.voiceId = H.api.say('m01.01'); }
    if (name.startsWith('show_')) { H.radio.setActive(true); H.api.setStation('kol_turbo'); H.radio.set('kol_turbo', false); st.win = null; }
    if (name === 'show_ad') { st.seen = Object.fromEntries(Object.entries(st.seen).filter(([k]) => !k.startsWith('ad_'))); H.shows.test.forceAd(); }
    if (name === 'show_news') H.emit('story:chapter', { chapter: 2, title: 'בדיקה' });
    if (name === 'show_talk') { H.shows.test.stopLive(); H.shows.chapterDone(2, true); st.talkOk = H.shows.hour(10); st.rejoin = 0; }
    if (name === 'ring') { H.radio.setActive(false); st.voiceId = H.api.say('rivi', 'בדיקה של שיחה נכנסת.', { kind: 'call' }); }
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
    if (name === 'nitro') {
      const on = st.phaseT >= 1.5;
      H.api.engine('demo', { rpm: 4200, gear: 3, load: on ? 1 : 0.6, kmh: 80, nitro: on ? 1 : 0 });
      H.envBox.env = { now, V: null, W: null, playerVid: null, playerMode: 'drive', playerPos: null, lis: { x: 0, y: 1.5, z: 0 }, wanted: 0, horn: false, weather: 'clear', tod: 12, inCar: true, duck: 1, kindOf: () => 'car' };
    } else if (name === 'jet') {
      const T = st.phaseT, x = -330 + 75 * T + 3 * T * T, y = T < 2.5 ? 2 : 2 + (T - 2.5) * 9;
      H.envBox.env = { now, V: null, W: null, playerVid: null, playerMode: 'foot', playerPos: null, lis: { x: 0, y: 1.5, z: 0 }, wanted: 0, horn: false, weather: 'clear', tod: 12, inCar: false, duck: 1, kindOf: () => 'car', planes: [{ id: 'test', x, y, z: 45 }] };
      const ps = H.planes.stats(); for (const r of ps.list) { st.dop[0] = Math.min(st.dop[0], r[3]); st.dop[1] = Math.max(st.dop[1], r[3]); }
    } else if (name === 'engine' || name === 'drift') {
      const q = name === 'engine' ? engineAt(st.phaseT) : { rpm: 5400 + Math.sin(st.phaseT * 3) * 500, gear: 3, load: st.phaseT > 3.6 ? 0.1 : 0.85, kmh: st.phaseT > 3.6 ? Math.max(8, 70 - (st.phaseT - 3.6) * 60) : 70, slip: st.phaseT < 3.4 ? 0.8 : 0 };
      if (name === 'drift' && st.phaseT > 1.6 && st.phaseT < 3.2) { q.nitro = 1; q.load = 1; }
      H.api.engine('demo', q);
      H.envBox.env = { now, V: null, W: null, playerVid: null, playerMode: 'drive', playerPos: null, lis: { x: 0, y: 1.5, z: 0 }, wanted: 0, horn: false, weather: 'clear', tod: 12, inCar: true, duck: 1, kindOf: () => 'car' };
      if (name === 'drift' && !st.crashed && st.phaseT > 4.3) { st.crashed = true; A.S.play('crash', { v: 1, glass: true }, { sub: 'ui', prio: 5 }); }
    } else H.envBox.env = null;
    A.S.tick();
    for (const [k] of A.S.state().list) { const b = k.split(':')[0]; st.loopsSeen[b] = (st.loopsSeen[b] || 0) + 1; }
    // מדידה
    if (name) {
      const P = st.phases[name], m = rms(A.ana);
      // תוכניות: מודדים רק בחלון — פרסומת מ-0.5 שנ׳ אחרי שעלתה, תוכנית מ-4 שנ׳ (אחרי הג׳ינגל); ניטרו — רק כשדולק
      const pre = name === 'show_ad' ? 'ad_' : name === 'show_news' ? 'news_1' : name === 'show_talk' ? 'talk_' : null;
      const s0 = pre ? seenOf(pre) : null;
      const inWin = pre ? s0 != null && now > s0 + (pre === 'ad_' ? 0.5 : 4) : name === 'nitro' ? st.phaseT >= 1.7 : true;
      if (name === 'nitro' && !inWin) { const Q = st.phases.nitro_off || (st.phases.nitro_off = { n: 0, master: 0, music: 0, voice: 0, sfx: 0, peak: 0 }); Q.n++; Q.master += m; Q.sfx += rms(A.taps.sfx); }
      if (name === 'show_talk' && s0 != null) {      // יציאה מהרכב וחזרה באמצע התוכנית
        if (st.rejoin === 0 && now > s0 + 6) { st.rejoin = 1; H.radio.setActive(false); }
        else if (st.rejoin === 1 && now > s0 + 7) { st.rejoin = 2; H.radio.setActive(true); }
      }
      if (inWin && !(name === 'show_talk' && st.rejoin === 1)) { P.n++; P.master += m; P.music += rms(A.taps.music); P.voice += rms(A.taps.voice); const sx = rms(A.taps.sfx); P.sfx += sx; if (sx > P.sfxPeak) P.sfxPeak = sx; if (m > P.peak) P.peak = m; }
      if (pre && s0 != null && P.win == null) P.win = Math.round((s0 - st.t0) * 10) / 10;
    }
    let next = len ? st.phaseT >= len : (name === 'voice_rec' || name === 'voice_game') ? st.voiceEnded && st.phaseT > 0.5 || st.phaseT > 40 : false;
    if (name && name.startsWith('show_')) {
      const s0 = seenOf(name === 'show_ad' ? 'ad_' : name === 'show_news' ? 'news_1' : 'talk_'), need = name === 'show_ad' ? 5 : name === 'show_news' ? 9 : 12;
      next = (s0 != null && now > s0 + need) || st.phaseT > (name === 'show_ad' ? 75 : 30);
      if (next && name !== 'show_ad') H.shows.test.stopLive();
    }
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
      for (const [k, P] of Object.entries(st.phases)) { const n = Math.max(1, P.n); ph[k] = { n: P.n, master: db(P.master / n), music: db(P.music / n), voice: db(P.voice / n), sfx: db(P.sfx / n), peak: db(P.peak), sfxPeak: db(P.sfxPeak || 0) }; }
      return { phase: st.phase, t: st.t, done: st.done, phases: ph, voices: st.events.voiceStart.slice(-20), nowplaying: st.events.nowplaying.slice(-10), stations: st.events.station.slice(-4),
        ticker: st.events.ticker.slice(), seen: Object.keys(st.seen), played: Object.keys(st.played), dop: st.dop, loopsSeen: st.loopsSeen, by: H.A ? H.A.S.state().by : {}, talkOk: !!st.talkOk };
    },
  };
}

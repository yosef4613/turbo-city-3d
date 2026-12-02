// קול ורדיו — המערכת המלאה (PLAN.md סעיף 11 ו-12.11; סבב 2).
// הקשר שמע אחד (AudioContext) שנפתח בלחיצה / במקש הראשונים. השרשרת: TCAUDIO (lib/bus.js: ראשי, מוזיקה, קולות, אפקטים — לפי ההגדרות
// volumeMaster/Music/Voice/Sfx של הליבה, שנשמרות) → מגביל עדין → AnalyserNode (מדידת הפלט) → הרמקולים.
// - אפקטים: המערבל התלת־ממדי (lib/mixer.js — PannerNode לפי המצלמה, עד 20 קולות + רדיו + דיבור ≤ 24), 34 צלילי המחצבה + 21 חדשים (sfx_more.js).
// - כלי רכב (cars.js), צלילי העיר (ambience.js), הרדיו (radio.js, host.js), הקולות (voices.js), רצף הבדיקה ?test=audio (demo.js).
// - אין קול דפדפן (speechSynthesis). בלי הקשר שמע (לפני הלחיצה, או דפדפן בלי WebAudio) — הכול עובד בשקט כמו בגיבוי: אירועי רדיו ודיבור נשלחים.
// עלות ב-thread הראשי: עדכון העולם 20 פעמים בשנייה מתוך frame, הרדיו והקולות — טיימר של 100 מ"ש; המוזיקה מרונדרת מחוץ ל-thread.
// התחנה "פרחי שמיים" (choir.js): שירי המקהלה מיוטיוב בנגן הרשמי והגלוי — לא דרך המלחין; נוצרת רק כשבוחרים בה, ומושמדת במעבר תחנה.
import { STATIONS as FB_STATIONS } from './fallback.js';
import { createAudioBus } from './lib/bus.js';
import { createSfx } from './lib/mixer.js';
import { ONE, LOOP } from './lib/sfxlib.js';
import { registerMore } from './sfx_more.js';
import { createRadio } from './radio.js';
import { createVoices } from './voices.js';
import { createCars } from './cars.js';
import { createAmbience } from './ambience.js';
import { createHost } from './host.js';
import { createDemo } from './demo.js';
import { createShows } from './shows.js';
import { createPlanes } from './planes.js';
import { createChoir, CHOIR_ID } from './choir.js';

const ALIAS = { klasi: 'classic' };
const VOL_KEYS = { volumeMaster: 'master', volumeMusic: 'music', volumeSfx: 'sfx', volumeVoice: 'voice' };
const SURF = { sand: 'sand', grass: 'grass', rock: 'road', ground: 'road', water: 'road' };
const r2 = (x) => Math.round(x * 100) / 100;

export default function create() {
  let ctx = null, A = null, radio = null, voices = null, host = null, cars = null, amb = null, demo = null, shows = null, planes = null, choir = null;
  let prevStation = 'kol_turbo', choirAcc = 0, booted = false;
  const hostLines = new Map();
  let lastCall = -1e9, planeSrc = null, planeLook = -1e9, progressRead = false;
  let station = 'kol_turbo', stationList = FB_STATIONS.map((s) => ({ ...s, titles: [] })), hostEvery = [1, 3];
  let mode = 'play', driving = false, hornDown = false, weather = 'clear', wanted = 0, frameAcc = 0, lisAcc = 0, activeAcc = 0;
  let hostCount = 0, hostNext = 2, lastTalk = -99, nextHandle = 1, pumpTimer = null, demoMode = false, unlockTried = false;
  const loops = new Map(), kinds = new Map(), domL = [], perf = { t0: 0, ms: 0, perSec: 0, peakSec: 0, max: 0, tickMax: 0, sched0: 0, totMs: 0, totT: 0 };
  const envBox = { env: null };

  const P = () => ctx.api('player'), V = () => ctx.api('vehicles'), W = () => ctx.api('world'), Rn = () => ctx.api('render');
  const stName = (id) => (id === 'off' ? 'כבוי' : (stationList.find((s) => s.id === id) || {}).name || id);
  const valid = (id) => id === 'off' || stationList.some((s) => s.id === id);
  const measure = (fn) => { const t = performance.now(); try { return fn(); } finally { const d = performance.now() - t; perf.ms += d; if (d > perf.tickMax) perf.tickMax = d; } };
  const warn = (e) => { if (ctx) ctx.warn('audio:', e && e.message ? e.message : String(e)); };

  /* ---------- הקשר השמע ---------- */
  function unlock() {
    if (A) { if (A.ac.state === 'suspended' && !document.hidden) A.ac.resume().catch(() => {}); return; }
    if (unlockTried) return;
    unlockTried = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ac;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { warn(e); return; }
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.18;
    const ana = ac.createAnalyser(); ana.fftSize = 2048; lim.connect(ana); ana.connect(ac.destination);
    const bus = createAudioBus(ac, { dest: lim, storage: null });
    const tap = (node) => { const a = ac.createAnalyser(); a.fftSize = 1024; node.connect(a); return a; };
    const S = createSfx(ac, { dest: bus.bus.sfx, maxVoices: 20 });
    const duckG = ac.createGain(), radioOut = ac.createGain(), pauseG = ac.createGain();
    radioOut.connect(duckG); duckG.connect(pauseG); pauseG.connect(bus.bus.music);
    A = { ac, bus, S, ana, taps: { music: tap(bus.bus.music), voice: tap(bus.bus.voice), sfx: tap(bus.bus.sfx) }, duckG, pauseG, radioOut, buf: new Float32Array(2048) };
    applyVolumes();
    cars = createCars(S);
    amb = createAmbience(S);
    planes = createPlanes(S);
    S.hook(() => { const env = envBox.env; if (env) { cars.tick(env); amb.tick(env); planes.tick(env); } });
    S.hook(() => { for (const [h, L] of loops) S.loop('api:' + h, L.name, L.p, L.o); });
    radio = createRadio({
      ac, out: radioOut, emit: (t, p) => ctx.emit(t, p), onError: warn,
      store: { get: () => ctx.storage.get('audioRadio'), set: (v) => ctx.storage.set('audioRadio', v) },
      stations: stationList.filter((s) => !s.yt), night: () => { const t = ctx.clock.tod; return t < 5.5 || t > 21; },
      onSongStart,
      songLen: demoMode ? [10, 14] : null,
      program: (sid) => shows.program(sid),
      breakItem: (sid) => shows.breakItem(sid),
      onItemStart,
    });
    radio.set(station, false);
    radio.setActive(radioOn());
    applyMode();
    pumpTimer = setInterval(() => measure(pump), 100);
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    ctx.emit('audio:unlocked', {});
    if (demoMode) demo.start();
  }
  function applyVolumes() {
    if (choir) choir.applyVolume();
    if (!A) return;
    for (const [k, ch] of Object.entries(VOL_KEYS)) { const v = ctx.settings.get(k); if (Number.isFinite(+v)) A.bus.set(ch, +v); }
  }
  function applyMode() {
    if (!A) return;
    const t = A.ac.currentTime, paused = mode === 'pause' || mode === 'menu', cut = mode === 'cutscene';
    A.S.subLevel('player', paused ? 0 : cut ? 0.4 : 1, 0.15);
    A.S.subLevel('env', paused ? 0 : cut ? 0.6 : 1, 0.25);
    A.pauseG.gain.setTargetAtTime(paused ? 0.35 : 1, t, 0.2);
  }
  /* דיבור → המוזיקה והעיר יורדות */
  function duck(on) {
    if (choir) choir.setDuck(on);                                   // שיחה / משימה / מרדכי — גם שיר המקהלה יורד
    if (!A) return;
    const t = A.ac.currentTime;
    A.duckG.gain.setTargetAtTime(on ? 0.3 : 1, t, on ? 0.08 : 0.45);
    A.S.subLevel('env', on && mode === 'play' ? 0.7 : mode === 'play' ? 1 : A.S.sub.env.gain.value, 0.3);
  }

  /* ---------- טיימר: הרדיו והקולות (בלי api של מערכות אחרות) ---------- */
  let pumpN = 0;
  function pump() {
    if (!A) return;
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
  function onSongStart(id) {
    const s = stationList.find((x) => x.id === id);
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
    if (it.kind === 'jingle' && it.prev && it.prev.show) return;     // ג׳ינגל הסיום — הכותרת כבר על המסך
    ctx.emit('radio:nowplaying', { station: id, title: it.title, kind: it.ad ? 'ad' : 'show', show: it.show || null, ad: it.ad || null });
    if (it.kind === 'voice' || !it.prev || !it.prev.show) ctx.emit('radio:ticker', { text: `קול טורבו · ${it.title}`, station: id, kind: it.ad ? 'ad' : 'show', show: it.show || null, ad: it.ad || null });
  }
  function hostTalk() {
    if (!radio || !radio.active || radio.station !== 'kol_turbo' || !voices || voices.busy() || radio.inShow() || (shows && shows.live()) || (radio.nowPlaying() || {}).kind === 'ad') return false;
    const line = host.next({ tod: ctx.clock.tod, weather });
    if (!line) return false;
    lastTalk = A ? A.ac.currentTime : 0;
    ctx.emit('radio:ticker', { text: 'מרדכי: ' + line.text, station: 'kol_turbo', kind: 'host', lineId: line.key });
    voices.say({ char: 'mordechai', text: line.text, lineId: line.key }, null, { channel: 'radio' });
    return true;
  }
  function news(cat, urgent) {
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
    on('vehicle:collision', (e) => {
      const mine = A && envBox.env && (e.vid === envBox.env.playerVid || e.otherVid === envBox.env.playerVid);
      const imp = +e.impulse || 0, big = imp > 22, p = { v: Math.min(1.5, 0.25 + imp / 40), glass: imp > 48 };
      if (mine) ui(big ? 'crash' : 'crashLight', p, 5); else if (Number.isFinite(e.x)) sfxAt(big ? 'crash' : 'crashLight', p, e.x, e.z);
    });
    on('vehicle:nitro', (e) => { if (cars) cars.nitroEvent(e.vid, e.on); });
    on('vehicle:landed', (e) => { const v = V().get(e.vid); const p = { v: Math.min(1.4, 0.35 + (+e.airtime || 0) * 0.6) }; if (envBox.env && e.vid === envBox.env.playerVid) ui('land', p, 4); else if (v) sfxAt('land', p, v.x, v.z); });
    on('vehicle:destroyed', (e) => { const v = V().get(e.vid); if (v) sfxAt('boom', { v: 1 }, v.x, v.z, { ref: 30, max: 500, prio: 5, echo: 0.3 }); });
    on('vehicle:in-water', (e) => { const v = V().get(e.vid); if (v) sfxAt('splashBig', { v: 1 }, v.x, v.z, { prio: 4 }); });
    on('player:enter-vehicle', () => { ui('doorOpen', { v: 0.8 }, 3); if (A) A.S.play('doorClose', { v: 0.8 }, { sub: 'ui', prio: 3, at: A.ac.currentTime + 0.55 }); setDriving(true); });
    on('player:exit-vehicle', () => { ui('doorOpen', { v: 0.8 }, 3); if (A) A.S.play('doorClose', { v: 0.7 }, { sub: 'ui', prio: 3, at: A.ac.currentTime + 0.5 }); setDriving(false); });
    on('money:changed', (e) => { if (e.reason === 'load' || !e.delta) return; ui(e.delta > 0 ? 'coin' : 'spend', { v: 0.8 }, 4); });
    on('mission:started', (e) => { ui('missionStart', { v: 0.8 }, 5); if (voices && e.id) voices.prefetch(String(e.id) + '.'); });
    on('mission:step', (e) => { if (e.index > 0) ui('ding', { v: 0.5 }, 4); });
    on('mission:completed', () => ui('missionPass', { v: 0.9 }, 5));
    on('mission:failed', () => ui('missionFail', { v: 0.9 }, 5));
    on('story:chapter', (e) => { const c = +e.chapter || 0; if (c > 1) { news('chapter_' + (c - 1), true); shows.chapterDone(c - 1); } ui('level', { v: 0.8 }, 5); });
    on('story:flag', (e) => { if ((e.name === 'ending' || e.name === 'game_complete' || e.name === 'story_complete') && e.value) { news('chapter_6', true); shows.chapterDone(6); } });
    on('race:started', () => { if (!A) return; const t = A.ac.currentTime; for (let i = 0; i < 4; i++) A.S.play('countdown', { go: i === 3, v: 0.9 }, { sub: 'ui', prio: 5, at: t + i }); });
    on('race:finished', (e) => { if (e.place === 1) { ui('cheer', { v: 0.6 }, 4); ui('level', { v: 0.8 }, 5); news('race_win', true); } else news('race_lose', true); });
    on('activity:collected', () => ui('ding', { v: 0.7 }, 4));
    on('activity:stunt', () => { ui('stunt', { v: 0.8 }, 4); news('stunt', false); });
    on('police:wanted', (e) => { wanted = +e.level || 0; if (e.level > (e.prev || 0)) ui('wantedUp', { v: 0.8 }, 5); if (e.level >= 2 && (e.prev || 0) < 2) news('police_chase', true); });
    on('police:escaped', () => { wanted = 0; ui('wantedClear', { v: 0.8 }, 5); news('police_lost', true); });
    on('police:busted', () => { wanted = 0; ui('busted', { v: 0.9 }, 5); });
    on('weather:changed', (e) => {
      const prev = weather; weather = e.kind || 'clear';
      const cat = weather === 'rain' ? 'weather_rain' : weather === 'storm' ? 'weather_storm' : weather === 'fog' ? 'weather_fog' : prev === 'rain' || prev === 'storm' ? 'weather_sun' : null;
      if (cat) news(cat, weather === 'storm');
    });
    on('clock:hour', (e) => { const h = +e.hour; if (!demoMode) shows.hour(h); if (h === 7) news('morning', false); else if (h === 18) news('evening', false); else if (h === 21) news('night', false); else if (h === 12 && Math.random() < 0.5) news('city_news', false); });
    on('ui:phone', (e) => ui(e.open ? 'phoneOpen' : 'phoneClose', { v: 0.8 }, 4));
    on('ui:map', () => ui('click', { v: 0.7 }, 4));
    on('ui:menu', () => ui('click', { v: 0.7 }, 4));
    on('ui:choice', () => ui('click', { v: 0.7 }, 4));
    on('traffic:hit', (e) => { if (Number.isFinite(e.x)) sfxAt('crashLight', { v: 0.7 }, e.x, e.z); });
    on('city:prop-broken', (e) => { if (Number.isFinite(e.x)) sfxAt('clank', { v: 0.8 }, e.x, e.z); });
    on('transit:arrived', (e) => { if (Number.isFinite(e.x)) sfxAt(e.kind === 'train' ? 'trainHorn' : 'airBrake', { v: 0.7 }, e.x, e.z, { ref: 20, max: 250, prio: 2 }); });
    on('core:mode', (e) => { mode = e.mode || 'play'; applyMode(); if (radio) radio.setActive(radioOn()); syncChoir(); choirEnv(); });
    on('core:ready', () => setTimeout(() => { booted = true; syncChoir(); }, 0));
    on('audio:voice-start', (e) => { if (choir && choir.on) choir.voiceStart(e.id, +e.duration || 0); });
    on('audio:voice-end', (e) => { if (choir && choir.on) choir.voiceEnd(e.id); });
    on('settings:changed', (e) => {
      if (e.key === '*' || VOL_KEYS[e.key]) applyVolumes();
      if (e.key === 'radioStation' && e.value !== station && valid(ALIAS[e.value] || e.value)) setStation(ALIAS[e.value] || e.value);
    });
  }
  function setDriving(on) {
    driving = !!on;
    if (radio) radio.setActive(radioOn());
    choirEnv();
  }
  /* "פרחי שמיים": נשמעת ברכב במצב משחק (כמו כל תחנה). נבדק גם בלי הקשר שמע — יוטיוב לא צריך אותו */
  function choirEnv() {
    if (!choir || !choir.on) return;
    let d = driving;
    try { const m = P().mode ? P().mode() : null; if (m) d = m === 'drive'; } catch (e) { /* player בגיבוי */ }
    choir.setEnv(d, mode);
  }
  /* התחנה נבחרה (גם משמירה) — מתחילים רק אחרי שהמשחק עלה ובמצב משחק (לא מאחורי מסך הפתיחה); מעבר תחנה — מפרקים הכול */
  function syncChoir() {
    if (!choir) return;
    if (station === CHOIR_ID && !choir.on && booted && mode === 'play') { choir.start(); choirEnv(); } else if (station !== CHOIR_ID && choir.on) choir.stop();
  }
  /* הרדיו נשמע: ברכב, ברצף הבדיקה, ובקטע מצולם (סרט הפתיחה — המוזיקה של הסרט) */
  const radioOn = () => driving || demoMode || mode === 'cutscene';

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
      wanted, horn: hornDown, weather, tod: ctx.clock.tod, inCar: mode0 === 'drive', duck: 1, planes: planesNow(),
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
    const s = V().spec ? V().spec(type) : null, k = (s && s.kind) || (/boat|yacht/.test(type) ? 'boat' : 'car');
    kinds.set(type, k); return k;
  }

  const api = {
    play(soundId, o = {}) {
      if (!A || A.ac.state !== 'running' || (!ONE[soundId] && !LOOP[soundId])) return null;
      const pos = Number.isFinite(o.x) && Number.isFinite(o.z) ? { x: o.x, y: Number.isFinite(o.y) ? o.y : 1, z: o.z } : null;
      const v = o.volume != null ? +o.volume : 1, h = 's' + nextHandle++;
      if (o.loop || !ONE[soundId]) { loops.set(h, { name: soundId, p: { v, on: 1, rate: o.rate }, o: pos ? { pos, ref: 10, max: 140, prio: 3 } : { sub: 'ui', prio: 4 } }); return h; }
      return A.S.play(soundId, { v, rate: o.rate }, pos ? { pos, ref: 10, max: 140, prio: 3 } : { sub: 'ui', prio: 4 }) ? h : null;
    },
    stop(handle) { loops.delete(handle); },
    engine(vid, q = {}) { if (A && cars) cars.manual(vid, { rpm: +q.rpm || 900, load: q.load ?? 0.5, gear: q.gear || 1, slip: q.slip || 0, kmh: q.kmh, nitro: q.nitro || 0 }, A.ac.currentTime); },
    unlock,
    /** מצב הקשר השמע: 'none' (עוד לא נוצר), 'suspended' / 'running' / 'closed', או 'unavailable' (אין WebAudio) */
    ctxState: () => (A ? A.ac.state : unlockTried ? 'unavailable' : 'none'),
    /** טעינה מוקדמת של שורות מוקלטות (מפתחות) → Promise כשהן מפוענחות; lineReady — שורה מוכנה לניגון מיד; line — {char, text} */
    preload: (keys) => (voices ? voices.preload(keys) : Promise.resolve(false)),
    lineReady: (key) => !voices || voices.lineReady(key),
    line: (key) => (voices ? voices.line(key) : null),
    stations: () => stationList.map((s) => ({ id: s.id, name: s.name })),
    station: () => station,
    setStation,
    nextStation() {
      const ids = stationList.map((s) => s.id).concat('off');
      return setStation(ids[(ids.indexOf(station) + 1) % ids.length]);
    },
    nowPlaying() {
      if (station === 'off') return null;
      if (station === CHOIR_ID && choir) return choir.nowPlaying();
      return (radio && radio.nowPlaying()) || { station, title: '' };
    },
    ticker(text) { ctx.emit('radio:ticker', { text: String(text || ''), station }); },
    say(who, text, opts) {
      // שיחה נכנסת (missions/comms: kind 'call'): צלצול, והדיבור אחריו. שורות באותה שיחה (< 8 שנ׳ מהקודמת) — בלי צלצול
      const o = (who && typeof who === 'object' ? who : opts) || {};
      if (o.kind === 'call') {
        const t = performance.now();
        if (t - lastCall > 8000 && A && A.ac.state === 'running') { A.S.play('phoneRing', { v: 0.9 }, { sub: 'ui', prio: 5 }); opts = { ...(opts || {}), pre: 2.3 }; }
        lastCall = t;
      }
      return voices.say(who, text, opts);
    },
    speaking: () => !!(voices && voices.speaking()),
    stopVoice(id) { if (voices) voices.stop(id); },
    /** "פרחי שמיים" (יוטיוב): המצב — {on, phase, title, credit, msg, err, playing, visible, docked, index, total, songs[]…}; null כשהתחנה לא נבחרה */
    choir: () => (choir && choir.on ? choir.info(true) : null),
    /** "פרחי שמיים": לשיר הבא (true אם עבר) */
    choirSkip: () => !!(choir && choir.on && choir.skip()),
    /** "פרחי שמיים": המקום לנגן באפליקציית הרדיו בטלפון (אלמנט, לפחות 200×200) — או null: חזרה לחלון הקטן בפינה */
    choirDock: (el) => !!(choir && choir.on && choir.dock(el || null)),
  };
  function setStation(id) {
    id = ALIAS[id] || id;
    if (!valid(id)) return false;
    if (id === station) return true;
    if (id === CHOIR_ID) prevStation = station;                  // אם יוטיוב לא עובד כאן — חוזרים אליה
    station = id;
    ctx.settings.set('radioStation', id);
    ctx.emit('radio:station', { id, name: stName(id) });
    if (radio) radio.set(id, true);
    syncChoir();
    return true;
  }

  return {
    id: 'audio',
    needs: ['core'],
    async init(c) {
      ctx = c;
      registerMore();
      demoMode = ctx.test && ctx.params.get('test') === 'audio';
      const [sd, md, showsD] = await Promise.all([ctx.data.json('radio/stations.json'), ctx.data.json('radio/mordechai.json'), ctx.data.json('radio/shows.json')]);
      if (sd && Array.isArray(sd.stations) && sd.stations.length) {
        stationList = sd.stations.slice().sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((s) => ({ id: ALIAS[s.id] || s.id, name: s.name, freq: s.freq || '', color: s.color || '', host: s.host || null, tagline: s.tagline || '', titles: s.songTitles || [], yt: s.source === 'youtube', songs: s.songs || null }));
        const k = sd.stations.find((s) => s.hostTalk && Array.isArray(s.hostTalk.everySongs));
        if (k) hostEvery = k.hostTalk.everySongs;
      }
      host = createHost(md);
      for (const c of (md && md.categories) || []) for (const ln of c.lines || []) if (ln && ln.id) hostLines.set(ln.id, ln.text);
      voices = createVoices({ emit: (t, p) => ctx.emit(t, p), data: ctx.data, ac: () => (A ? A.ac : null), out: () => (A ? A.bus.bus.voice : null), onSpeak: duck, onError: warn });
      await voices.load();
      shows = createShows({ voices, ac: () => (A ? A.ac : null), radio: () => radio, emit: (t, p) => ctx.emit(t, p), onError: warn,
        listening: () => !!(A && radio && radio.active && radio.station === 'kol_turbo' && A.ac.state === 'running') });
      shows.setData(showsD);
      const s = ALIAS[ctx.settings.get('radioStation')] || ctx.settings.get('radioStation');
      if (s && valid(s)) station = s;
      try { const w = ctx.api('render').weather(); if (w) weather = w; } catch (e) { /* render בגיבוי */ }
      bindEvents();
      const cs = stationList.find((x) => x.id === CHOIR_ID);
      if (cs) {
        choir = createChoir({
          test: !!ctx.test && !ctx.params.has('yt'),
          data: () => ctx.data.json(cs.songs || 'radio/choir.json'),
          parent: () => (ctx.el && ctx.el.hud) || document.body,
          station: () => cs,
          emit: (t, p) => ctx.emit(t, p),
          toast: (text, o) => { try { const U = ctx.api('ui'); if (U && U.toast) U.toast(text, o); } catch (e) { /* ui בגיבוי */ } },
          say: (lineId, text) => {
            ctx.emit('radio:ticker', { text: 'מרדכי: ' + text, station: CHOIR_ID, kind: 'host', lineId });
            return voices.say({ char: 'mordechai', text, lineId }, null, { channel: 'radio' });
          },
          stopVoice: (id) => voices.stop(id),
          busy: () => voices.speaking(),
          lineText: (id) => hostLines.get(id) || null,
          recorded: (id) => { try { return !voices || !voices.isRecorded || voices.isRecorded(id); } catch (e) { return false; } },
          volume: () => { const c = (v) => Math.pow(Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.8)), 1.6); return c(ctx.settings.get('volumeMaster')) * c(ctx.settings.get('volumeMusic')); },
          off: () => setStation('off'),
          giveUp: () => setStation(prevStation && prevStation !== CHOIR_ID ? prevStation : 'kol_turbo'),
          warn,
        });
        syncChoir();
      }
      const u = () => unlock();
      for (const t of ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend']) { window.addEventListener(t, u, { capture: true, passive: true }); domL.push([window, t, u]); }
      const vis = () => { if (choir) choir.setHidden(document.hidden); if (!A) return; if (document.hidden) A.ac.suspend().catch(() => {}); else A.ac.resume().catch(() => {}); };
      document.addEventListener('visibilitychange', vis, true); domL.push([document, 'visibilitychange', vis]);
      if (demoMode) demo = createDemo({ get A() { return A; }, get cars() { return cars; }, get radio() { return radio; }, get shows() { return shows; }, get planes() { return planes; }, api, emit: (t, p) => ctx.emit(t, p), on: (t, f) => ctx.on(t, f), params: ctx.params, envBox });
      perf.t0 = performance.now();
    },
    update(dt) {
      measure(() => {
        if (ctx.input.pressed('radio')) { const p = P(); if (p.mode && p.mode() === 'drive') api.nextStation(); }
        if (choir && choir.on && (choirAcc += dt) >= 0.25) { choirAcc = 0; choirEnv(); }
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
        if (activeAcc >= 0.25) { activeAcc = 0; if (!demoMode) { const m = P().mode ? P().mode() : null; if ((m === 'drive') !== driving) setDriving(m === 'drive'); } }
      });
    },
    save: () => ({ station, shows: shows ? shows.save() : null }),
    load(slice) { if (slice && slice.shows && shows) shows.load(slice.shows); if (slice && slice.station && valid(ALIAS[slice.station] || slice.station)) setStation(ALIAS[slice.station] || slice.station); },
    snapshot() {
      const out = { unlocked: !!A, ctx: A ? A.ac.state : 'none', station, title: (api.nowPlaying() || {}).title || '', speaking: api.speaking(), driving };
      if (choir && choir.on) out.choir = choir.info(false);
      if (shows) out.shows = shows.state();
      if (!A) return out;
      const mx = A.S.state();
      out.mixer = { voices: mx.voices, loops: mx.loops, peak: mx.peak, dropped: mx.dropped, errs: mx.errs };
      out.level = levels();
      out.radio = (() => { const s = radio.stats(); return { renders: s.renders, renderMs: Math.round(s.renderMs / Math.max(1, s.renders)), schedMs: Math.round(s.schedMs / Math.max(1, s.renders)), maxSliceMs: r2(s.maxSliceMs), starved: s.starved, late: s.late, chunks: s.chunks, songs: s.songs, jingles: s.jingles }; })();
      out.engines = cars.stats();
      out.amb = amb.state();
      out.planes = planes.stats();
      out.voice = { current: voices.current(), ...voices.stats() };
      out.cpu = { msPerSec: r2((perf.totMs / Math.max(1, perf.totT)) * 1000), peakMsPerSec: r2(perf.peakSec), msPerFrame: r2((perf.totMs / Math.max(1, perf.totT)) * 1000 / 60), maxTickMs: r2(perf.max) };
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
      try { choir && choir.stop(); } catch (e) { /* */ }
      if (A) { const ac = A.ac; A = null; try { ac.close(); } catch (e) { /* */ } }
    },
    api,
  };

  function levels() {
    const rms = (a) => { a.getFloatTimeDomainData(A.buf.subarray(0, a.fftSize)); let s = 0; for (let i = 0; i < a.fftSize; i++) s += A.buf[i] * A.buf[i]; return Math.sqrt(s / a.fftSize); };
    const db = (x) => (x > 1e-6 ? Math.round(20 * Math.log10(x) * 10) / 10 : -120);
    return { master: db(rms(A.ana)), music: db(rms(A.taps.music)), voice: db(rms(A.taps.voice)), sfx: db(rms(A.taps.sfx)) };
  }
}

#!/usr/bin/env node
// בדיקת "רדיו לולי" (תחנת יוטיוב שנייה — choir.js הוכלל לכל תחנה עם source: youtube), המבזק והפרסומות (flash.js) — בונה (אלא אם ‎--no-build‎), Playwright.
// בלי רשת אמיתית — אף פעם לא פונים ליוטיוב:
// 1) ?test&rec=all (נגן שקט; כל שורה "מוקלטת" — לבדוק את הרצף לפני שההקלטות מגיעות): לולי ברשימה; choir → lollie → kol_turbo — חלון אחד,
//    ניקוי מלא; שמואל פותח ומקדים את השיר; race:finished → pause → breakin (מרדכי) → שורת החדשות → back (שמואל) → resume (אותו שיר);
//    90 שנ׳ בין מבזקים; לא דחוף — לתור (עד 3), לא באמצע שיר; שיחה — מחכים לסופה; kol_turbo — בלי מבזק; פרחי שמיים — שורות flash.json.
// 2) ?test (בלי stub): השורות של שמואל עוד לא מוקלטות — בלי פתיח / הקדמה; המבזק בלולי — רק שורת החדשות.
// 3) ?test&yt=1 + רשת חסומה — הגיבוי של לולי: הודעה, חזרה לתחנה הקודמת, בלי שגיאות.
// 4) ?test&yt=1&rec=all + IFrame API מדומה (עם getCurrentTime, ושירים "חסומים"): בדיקת שיר מושתקת לפני ההקדמה (load + mute → pause + seekTo(0)
//    → play); שיר חסום (onError / תקוע ב-BUFFERING) — מדלגים בשקט (בלי טוסט) לשיר "טוב" ונזכרים; שיר שנתקע באמצע (10 שנ׳) — לשיר הבא;
//    עדכון לא דחוף — בסוף השיר, לפני הבא; דחוף — pauseVideo, ואחריו playVideo של אותו סרטון (לא load) — ממשיך מאותה נקודה;
//    פרסומת — בהפסקה בין שירים (כל 2–3 שירים), בלי pause באמצע שיר.
// 5) הקשר שמע (לחיצה) — תחנת המלחין (r8: "שמחה" — הגיבוי של "שירים שילדים אוהבים" כשהשידור החי לא עולה, ‎&stream=fail‎):
//    מבזק עם duck עמוק; סוף פרק — מהדורת "חדשות טורבו" המלאה (אם מוקלטת);
//    לא דחוף — לכל היותר פעם ב-4 דק׳; פרסומת אחרי ~10 דק׳ האזנה (duck), מהסבב המשותף עם "קול טורבו".
// 6) כל השירים חסומים: 4 כישלונות ברצף בלי הצלחה — הגיבוי (חזרה לתחנה הקודמת); כשכולם כבר נזכרו כחסומים — הגיבוי מיד, בלי ניסיון.
// 7) בלי דפדפן — flash.js בזמן מדומה: פרסומת ביוטיוב כל 2–3 הפסקות, ארוכה / קצרה לסירוגין; במלחין — כל ~10 דק׳ האזנה;
//    לפחות 2 דק׳ בין מבזק לפרסומת (לשני הכיוונים, גם דחוף); "קול טורבו" — בלי.
// שימוש: node tests/audio/lollie.mjs [--no-build] [--headed] [--only=1,4,7]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'lollie'));
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const YT_RE = /youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|youtu\.be/;
const LOL = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/radio/lollie.json'), 'utf-8'));
const FL = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/radio/flash.json'), 'utf-8'));
const MD = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/radio/mordechai.json'), 'utf-8'));
const catOf = new Map(); for (const c of MD.categories) for (const l of c.lines) catOf.set(l.id, c.id);
const isNews = (id, cat) => catOf.get(id) === cat;

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

/* ה-IFrame API המדומה (כמו ב-choir.mjs): תיעוד כל קריאה ב-window.__yt */
// window.__ytBlock = {videoId: 'error' | 'stuck'} — שיר "חסום"; window.__yt.frozen = true — הנגינה נתקעת (currentTime לא זז)
const STUB = `(function () {
  var Y = window.__yt = { calls: [], players: [], frozen: false };
  var B = function (v) { return (window.__ytBlock || {})[v]; };
  function P(el, o) {
    var self = this; this.o = o; this.vid = o.videoId; this.dead = false; this.pos = 0; this.on = false; this.since = 0;
    var f = document.createElement('iframe'); f.src = 'about:blank'; f.width = o.width; f.height = o.height;
    el.parentNode.replaceChild(f, el); this.f = f; Y.players.push(this);
    Y.calls.push(['new', o.videoId]);
    setTimeout(function () { if (!self.dead) o.events.onReady({ target: self }); }, 40);
  }
  P.prototype._st = function (s, ms) { var self = this; setTimeout(function () { if (self.dead) return; self._run(s === 1); self.o.events.onStateChange({ target: self, data: s }); }, ms || 15); };
  P.prototype._run = function (v) { if (this.on && !Y.frozen) this.pos += (Date.now() - this.since) / 1000; this.on = v; this.since = Date.now(); };
  P.prototype.getCurrentTime = function () { return this.pos + (this.on && !Y.frozen ? (Date.now() - this.since) / 1000 : 0); };
  P.prototype.seekTo = function (t) { Y.calls.push(['seek', this.vid, t]); this._run(this.on); this.pos = t; };
  P.prototype.playVideo = function () {
    Y.calls.push(['play', this.vid]); var b = B(this.vid), self = this;
    if (b === 'error') { setTimeout(function () { if (!self.dead) self.o.events.onError({ target: self, data: 150 }); }, 20); return; }
    this._st(3, 10); if (b !== 'stuck') this._st(1, 30);
  };
  P.prototype.pauseVideo = function () { Y.calls.push(['pause', this.vid]); this._run(false); this._st(2); };
  P.prototype.stopVideo = function () { Y.calls.push(['stop', this.vid]); this._run(false); this.pos = 0; this._st(5); };
  P.prototype.loadVideoById = function (a) { this.vid = (a && a.videoId) || a; Y.calls.push(['load', this.vid]); this._run(false); this.pos = 0; this.playVideo(); };
  P.prototype.cueVideoById = function (a) { this.vid = (a && a.videoId) || a; Y.calls.push(['cue', this.vid]); this._run(false); this.pos = 0; this._st(5); };
  P.prototype.setVolume = function (v) { Y.calls.push(['vol', v]); };
  P.prototype.mute = function () { Y.calls.push(['mute']); }; P.prototype.unMute = function () { Y.calls.push(['unMute']); };
  P.prototype.setPlaybackQuality = function (q) { Y.calls.push(['q', q]); };
  P.prototype.destroy = function () { Y.calls.push(['destroy', this.vid]); this.dead = true; if (this.f.parentNode) this.f.parentNode.removeChild(this.f); };
  window.YT = { Player: P, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }, loading: 1, loaded: 1 };
  setTimeout(function () { if (typeof window.onYouTubeIframeAPIReady === 'function') window.onYouTubeIframeAPIReady(); }, 20);
})();`;

async function open(query, route) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [], yt = [];
  page.on('request', (r) => { if (YT_RE.test(r.url())) yt.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!YT_RE.test(r.url())) errors.push('requestfailed: ' + r.url()); });
  if (route === 'block') await page.route(YT_RE, (r) => r.abort('blockedbyclient'));
  if (route === 'stub') await page.route(YT_RE, (r) => (/\/iframe_api/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB }) : r.abort('blockedbyclient')));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  await page.waitForTimeout(150);
  return { page, errors, yt };
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const C = (page) => ev(page, () => window.__TC3D.api('audio').choir());
const FS = (page) => ev(page, () => window.__TC3D.state().audio.flash);
const realErrors = (errs) => errs.filter((e) => !/Failed to load resource|ERR_BLOCKED_BY_CLIENT|net::ERR_/.test(e));
async function until(page, fn, ms = 8000, arg) {
  const t0 = Date.now();
  for (;;) {
    const v = await ev(page, fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) return null;
    await page.waitForTimeout(80);
  }
}
/* צעדי משחק עד שהתנאי מתקיים; כל האירועים נאספים ב-window.__ev (לפי seq) — לבדיקת הסדר */
async function stepUntil(page, cond, maxSteps = 2400, per = 30, pause = 15) {
  return ev(page, async ([c, max, per, pause]) => {
    const T = window.__TC3D, f = new Function('T', 'ch', 'fl', 'return ' + c);
    const L = window.__ev || (window.__ev = []);
    const grab = () => { const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); };
    for (let i = 0; i <= max; i += per) {
      T.step(per); await new Promise((r) => setTimeout(r, pause)); grab();
      if (f(T, T.api('audio').choir(), T.state().audio.flash)) return true;
    }
    return false;
  }, [cond, maxSteps, per, pause]);
}
const mark = (page) => ev(page, () => { const T = window.__TC3D, L = window.__ev || (window.__ev = []); const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); return L.length ? L[L.length - 1].seq : 0; });
const since = (page, seq) => ev(page, (s) => (window.__ev || []).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
/* המבזק האחרון אחרי seq: השורות שנאמרו בין radio:flash on ל-off, ומה קרה לשיר */
function flashSeq(E) {
  const on = E.find((e) => e.type === 'radio:flash' && e.p.on && e.p.kind !== 'ad');      // מבזק חדשות (לא פרסומת)
  if (!on) return null;
  const off = E.find((e) => e.type === 'radio:flash' && !e.p.on && e.p.kind !== 'ad' && e.seq > on.seq);
  const mid = E.filter((e) => e.seq > on.seq && (!off || e.seq < off.seq));
  const lines = mid.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId);
  const choirs = E.filter((e) => e.type === 'radio:choir');
  const heldBefore = choirs.find((e) => e.p.held && e.seq <= (mid.find((x) => x.type === 'audio:voice-start') || { seq: 1e9 }).seq);
  const pausedMid = mid.some((e) => e.type === 'radio:choir' && e.p.held && !e.p.playing);
  const after = off ? choirs.find((e) => e.seq > on.seq + 1 && !e.p.held && e.p.playing) : null;   // hold(false) מודיע רגע לפני radio:flash off
  return { on: on.p, off: off ? off.p : null, steps: on.p.steps, lines, heldFirst: !!heldBefore, pausedMid, resumed: after ? after.p : null };
}

/* הפרסומת הראשונה אחרי seq: מה נאמר, השיר שלפניה ואחריה, ומה הנגן הראה בזמנה */
function adSeq(E) {
  const on = E.find((e) => e.type === 'radio:flash' && e.p.on && e.p.kind === 'ad');
  if (!on) return null;
  const off = E.find((e) => e.type === 'radio:flash' && !e.p.on && e.p.kind === 'ad' && e.seq > on.seq);
  const mid = E.filter((e) => e.seq > on.seq && (!off || e.seq < off.seq));
  const choirs = E.filter((e) => e.type === 'radio:choir');
  const before = choirs.filter((e) => e.seq < on.seq && !e.p.held).pop();          // השיר שנגמר
  const during = choirs.filter((e) => e.seq < on.seq).pop();                       // hold(true) מודיע רגע לפני radio:flash on (ו-hold(false) — לפני off)
  const after = off ? choirs.find((e) => e.seq > off.seq && e.p.playing) : null;
  return { on: on.p, off: off ? off.p : null, lines: mid.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId),
    heldAd: !!during && during.p.held && during.p.holdKind === 'ad' && !during.p.playing,
    playedMid: mid.some((e) => e.type === 'radio:choir' && e.p.playing), prev: before ? before.p.id : null, next: after ? after.p.id : null,
    dbg: E.filter((e) => (e.type === 'radio:choir' || e.type === 'radio:flash') && e.seq >= on.seq - 6 && e.seq <= (off ? off.seq : on.seq) + 2).map((e) => e.seq + ':' + (e.type === 'radio:flash' ? 'F' + (e.p.on ? 1 : 0) : `${e.p.phase},${e.p.id},h${+e.p.held}${e.p.holdKind || ''},p${+e.p.playing}`)).join(' ') };
}
const isAd = (k) => /^shows\.ad\./.test(k) || isNews(k, 'ads');

try {
  // ===== 7) המבזק והפרסומות (flash.js) — בלי דפדפן: הקצב והמרווחים, בזמן מדומה =====
  if (want(7)) {
    const { createFlash } = await import('../../src/systems/audio/flash.js');
    const mkF = (kind0) => {
      const W = { t: 0, st: kind0 === 'yt' ? 'lollie' : 'simcha', rdy: true, busy: false, said: [], ev: [], long: 0, short: 0 };
      W.F = createFlash({
        now: () => W.t, station: () => W.st, kind: (id) => ({ lollie: 'yt', simcha: 'composer', kol_turbo: 'turbo' })[id] || null,
        ready: () => W.rdy, listening: () => true, busy: () => W.busy, lines: () => ({ breakin: ['bi'], back: ['bk'] }), recorded: () => true,
        newsLine: (cat) => ({ key: 'radio.' + cat + '.01', text: 'חדשות', char: 'mordechai' }), edition: () => null, buffer: () => Promise.resolve(null),
        say: (q) => { W.said.push(q.lineId); return 'v' + W.said.length; }, stopVoice: () => {},
        hold: (on, why) => W.ev.push({ k: 'hold', on, why, t: W.t }), emit: (ty, p) => W.ev.push({ k: ty, p, t: W.t }),
        adLong: () => ({ id: 'ad_' + (++W.long), key: 'shows.ad.' + W.long, text: 'פרסומת', title: 'פרסומת · ' + W.long, buf: { duration: 30 } }),
        adShort: () => ({ key: 'radio.ads.' + String(++W.short).padStart(2, '0'), text: 'קנו', char: 'mordechai' }),
      });
      W.finish = () => { for (let i = 0; i < 12 && W.F.active; i++) { W.t += 5; W.F.voiceEnd('v' + W.said.length); } };
      W.ons = () => W.ev.filter((e) => e.k === 'radio:flash' && e.p.on);
      return W;
    };
    // יוטיוב: פרסומת בהפסקה בלבד, כל 2–3 שירים, ארוכה / קצרה לסירוגין
    const Y = mkF('yt'), at = [];
    for (let b = 1; b <= 14; b++) { Y.t += 200; if (Y.F.atBreak()) at.push(b); Y.finish(); }
    const gaps = at.map((b, i) => b - (i ? at[i - 1] : 0));
    const kinds = Y.ons().map((e) => (/^shows\./.test(e.p.steps[0]) ? 'L' : 'S')).join('');
    ok('יוטיוב: פרסומת אחת בהפסקה, כל 2–3 שירים', at.length >= 4 && gaps.every((g) => g === 2 || g === 3) && Y.ons().every((e) => e.p.kind === 'ad'), `הפסקות ${at.join(',')}`);
    ok('ארוכה (shows.json) וקצרה (radio.ads.*) לסירוגין', /^(LS)+L?$|^(SL)+S?$/.test(kinds), kinds);
    ok('בזמן הפרסומת — hold(true, "ad"), ואחריה hold(false)', Y.ev.filter((e) => e.k === 'hold' && e.on).every((e) => e.why === 'ad') && Y.ev.filter((e) => e.k === 'hold').length === at.length * 2);
    let tk = 0; for (let i = 0; i < 2000; i++) { Y.t += 1; Y.F.tick(); if (Y.F.active) tk++; Y.finish(); }
    ok('יוטיוב: אין פרסומת באמצע שיר (tick בלי הפסקה)', tk === 0 && Y.ons().length === at.length);
    // מבזק ופרסומת — לא צמודים (2 דק׳ לשני הכיוונים)
    const Z = mkF('yt');
    Z.t = 1000; Z.F.atBreak(); Z.finish(); Z.t += 200; Z.F.news('stunt', false);
    const nb = Z.F.atBreak(); const nbK = Z.F.state().kind; Z.finish();               // הפסקה 2: חדשות בתור — קודם החדשות
    const tNews = Z.t;
    Z.t = tNews + 60; const a1 = Z.F.atBreak(); Z.finish();                            // דקה אחרי המבזק — אין פרסומת
    Z.t = tNews + 125; const a2 = Z.F.atBreak(); const a2k = Z.F.state().kind; Z.finish();
    const tAd = Z.t;
    Z.F.news('race_win', true); Z.t = tAd + 100; Z.F.tick(); const u1 = Z.F.active;       // דחוף 100 שנ׳ אחרי פרסומת — מחכה
    Z.t = tAd + 125; Z.F.tick(); const u2 = Z.F.active && Z.F.state().kind === 'news'; Z.finish();
    ok('בהפסקה עם חדשות בתור — קודם המבזק, הפרסומת מחכה', nb && nbK === 'news');
    ok('פרסומת — לא פחות מ-2 דק׳ אחרי מבזק', !a1 && a2 && a2k === 'ad', `60 שנ׳: ${a1} · 125 שנ׳: ${a2}`);
    ok('מבזק (גם דחוף) — לא פחות מ-2 דק׳ אחרי פרסומת', !u1 && u2, `100 שנ׳: ${u1} · 125 שנ׳: ${u2}`);
    // המלחין: פרסומת כל ~10 דק׳ האזנה (רק כשהמוזיקה מתנגנת), duck דרך hold
    const M = mkF('composer'), adT = [];
    for (let i = 0; i < 3600; i++) { M.t += 1; M.rdy = !(i >= 100 && i < 400); M.F.tick(); if (M.F.active && M.F.state().kind === 'ad') { adT.push(i); M.finish(); } }
    const heardAt = adT.map((x, i) => (i === 0 ? x - 300 : x - adT[i - 1]));
    ok('המלחין: פרסומת כל ~10 דק׳ האזנה (9–11), בלי לספור זמן שלא מתנגן', adT.length >= 4 && heardAt.every((d) => d >= 535 && d <= 680), heardAt.join(','));
    M.st = 'kol_turbo'; const nK = M.ons().length; for (let i = 0; i < 1500; i++) { M.t += 1; M.F.tick(); M.finish(); }
    ok('"קול טורבו": בלי פרסומות מהמבזק (יש לה את שלה)', M.ons().length === nK);
  }

  // ===== 1) ?test&rec=all — נגן שקט, כל השורות "מוקלטות" =====
  if (want(1)) {
    const { page, errors, yt } = await open('?test&seed=3&rec=all');
    const st = await ev(page, () => window.__TC3D.api('audio').stations());
    ok('"רדיו לולי" ברשימת התחנות (8 תחנות — r8)', st.some((s) => s.id === 'lollie' && s.name === 'רדיו לולי') && st.length === 8, st.map((s) => s.name).join(', '));
    // פרחי שמיים → לולי: חלון אחד בכל רגע
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('choir'); T.step(20); });
    const c0 = await until(page, () => { const c = window.__TC3D.api('audio').choir(); return c && c.title ? c : null; }, 5000);
    ok('פרחי שמיים עולה (choir().station = choir)', c0 && c0.station === 'choir', c0 && `${c0.station} · ${c0.title}`);
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('lollie'); T.step(20); });
    const c1 = await until(page, () => { const c = window.__TC3D.api('audio').choir(); return c && c.title && c.backend ? c : null; }, 5000);
    const win = await ev(page, () => ({ n: document.querySelectorAll('.tc-yt').length, tag: (document.querySelector('.tc-yt-tag') || {}).textContent, col: (document.querySelector('.tc-yt') || { style: { getPropertyValue: () => '' } }).style.getPropertyValue('--yt-st') }));
    ok('choir → lollie: חלון אחד, עם השם והתדר של לולי', win.n === 1 && /רדיו לולי · 92\.6/.test(win.tag) && win.col === '#ffb020', JSON.stringify(win));
    ok('לולי: choir() מחזיר את התחנה הפעילה ושיר מהרשימה', c1 && c1.station === 'lollie' && c1.stationName === 'רדיו לולי' && LOL.songs.some((s) => s.title === c1.title) && c1.total === LOL.songs.length, c1 ? `${c1.title} · ${c1.total}` : '');
    ok('השיר הראשון — מהשירים שנבדקו פתוחים (nfOpen)', c1 && LOL.songs.some((s) => s.nfOpen && s.title === c1.title), c1 && c1.title);
    const seq0 = await mark(page);
    const playing = await stepUntil(page, '!!ch && ch.playing', 2400);
    const E0 = await since(page, seq0);
    const said0 = (await C(page)).said;                               // הפתיח נאמר מיד בבחירה — לפני seq0
    const tick0 = E0.filter((e) => e.type === 'radio:ticker' && e.p.kind === 'host').map((e) => e.p.text);
    ok('שמואל פותח (host.open) ומקדים את השיר (intro), ואז השיר מתנגן', playing && LOL.host.open.includes(said0[0]) && said0.some((k) => /^radio\.lollie\.\d\d$/.test(k)), said0.join(', '));
    ok('בטקסט הרץ — "שמואל: …"', tick0.length && tick0.every((t) => /^שמואל: /.test(t)), tick0[0] && tick0[0].slice(0, 40));
    const np = E0.filter((e) => e.type === 'radio:nowplaying').map((e) => e.p);
    ok('radio:nowplaying עם station: lollie ושם השיר', np.length && np[np.length - 1].station === 'lollie' && LOL.songs.some((s) => s.title === np[np.length - 1].title), JSON.stringify(np[np.length - 1] || {}));
    const nowP = await ev(page, () => window.__TC3D.api('audio').nowPlaying());
    ok('nowPlaying() — לולי ושם השיר', nowP && nowP.station === 'lollie' && nowP.title, JSON.stringify(nowP));
    await page.screenshot({ path: path.join(SHOTS, '01_lollie_corner.png') });
    // הטלפון: שם התחנה, השיר, רשימת השירים, הטקסט של התחנה
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
    await page.waitForTimeout(600);
    const ph = await ev(page, () => { window.__TC3D.step(1); return { name: (document.querySelector('.tcui .rd-choir .rd-name') || {}).textContent, np: (document.querySelector('.tcui .rd-choir .rd-np b') || {}).textContent, songs: document.querySelectorAll('.tcui .rd-song').length, docked: document.querySelector('.tc-yt').classList.contains('docked'), about: (document.querySelector('.tcui .rd-music') || {}).textContent || '', btns: document.querySelectorAll('.tcui .rd-st').length }; });
    ok('טלפון: "רדיו לולי", שם השיר, 13 שירים, הנגן מעוגן', ph.name === 'רדיו לולי' && LOL.songs.some((s) => s.title === ph.np) && ph.songs === LOL.songs.length && ph.docked && /שמואל/.test(ph.about), JSON.stringify(ph).slice(0, 220));
    ok('טלפון: 9 כפתורי תחנה (8 + כבוי)', ph.btns === 9, String(ph.btns));
    await page.screenshot({ path: path.join(SHOTS, '02_lollie_phone.png') });
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });

    // ===== המבזק: race:finished (דחוף) → השיר יורד ל-0.28 → breakin → חדשות → back → עוצמה מלאה (סבב 4) =====
    const songA = (await C(page)).title;
    const s1 = await mark(page);
    await ev(page, () => window.__TC3D.emit('race:finished', { place: 1 }));
    const done1 = await stepUntil(page, 'fl && fl.count >= 1 && !fl.active && !!ch && ch.playing', 3000);
    const F1 = flashSeq(await since(page, s1));
    ok('מבזק בלולי: נפתח ונגמר, והשיר חוזר לנגן', done1 && F1 && F1.on.station === 'lollie' && F1.off && F1.off.why === 'done', JSON.stringify(F1 && { on: F1.on.cat, off: F1.off }));
    ok('הסדר: breakin (מרדכי, lollie.json) → שורת החדשות (race_win) → back (שמואל)', F1 && F1.lines.length === 3 && LOL.host.breakin.includes(F1.lines[0]) && isNews(F1.lines[1], 'race_win') && LOL.host.back.includes(F1.lines[2]), F1 && F1.lines.join(' → '));
    ok('השיר ממשיך ברקע (over, מונמך) כשמרדכי מדבר — לא נעצר באמצע', F1 && F1.heldFirst && !F1.pausedMid, F1 && `held=${F1.heldFirst} paused=${F1.pausedMid}`);
    ok('אחרי המבזק — אותו שיר ממשיך', F1 && F1.resumed && F1.resumed.title === songA && !F1.resumed.held, `${songA} → ${F1 && F1.resumed && F1.resumed.title}`);
    const E1 = await since(page, s1);
    const who = E1.filter((e) => e.type === 'audio:voice-start' && F1 && F1.lines.includes(e.p.lineId)).map((e) => e.p.who);
    ok('הדוברים: מרדכי, מרדכי, שמואל', who.join(',') === 'mordechai,mordechai,shmuel', who.join(','));
    // 90 שנ׳: עדכון דחוף נוסף מיד — מחכה; אחרי 90 שנ׳ — יוצא
    const s2 = await mark(page);
    await ev(page, () => window.__TC3D.emit('police:wanted', { level: 2, prev: 0 }));
    const early = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 60 * 60, 30, 5);         // דקה של משחק
    const fs2 = await FS(page);
    ok('לא יותר ממבזק אחד ב-90 שנ׳ (המרדף מחכה)', !early && fs2.queue.some((q) => q.cat === 'police_chase' && q.urgent), JSON.stringify({ active: fs2.active, queue: fs2.queue }));
    const late = await stepUntil(page, 'fl && fl.count >= 2 && !fl.active && !!ch && ch.playing', 60 * 60, 30, 5);
    const F2 = flashSeq(await since(page, s2));
    ok('אחרי 90 שנ׳ — מבזק המרדף (police_chase)', late && F2 && F2.lines.some((k) => isNews(k, 'police_chase')), F2 && F2.lines.join(' → '));
    // לא דחוף (פעלול, שעות היום): לתור — לא עוצרים שיר באמצע; התור — עד 3, הישן נזרק
    await stepUntil(page, 'false', 92 * 60, 60, 2);
    const nC = (await FS(page)).count;
    await ev(page, () => { const T = window.__TC3D; T.emit('activity:stunt', {}); T.emit('clock:hour', { hour: 7 }); T.emit('clock:hour', { hour: 18 }); T.emit('clock:hour', { hour: 21 }); });
    const midSong = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 60 * 60, 60, 2);
    const fq = await FS(page);
    ok('לא דחוף ביוטיוב: לא עוצרים את השיר באמצע — מחכים להפסקה בין שירים', !midSong && fq.count === nC && (await C(page)).playing, JSON.stringify(fq.queue));
    ok('התור: עד 3 עדכונים, הישן (פעלול) נזרק', fq.queue.length === 3 && fq.queue.map((q) => q.cat).join(',') === 'morning,evening,night', fq.queue.map((q) => q.cat).join(','));
    // שיחה: עדכון דחוף בזמן שיחה — מחכה לסופה
    await stepUntil(page, 'false', 92 * 60, 60, 2);
    await stepUntil(page, '!!ch && ch.playing', 600);
    const s4 = await mark(page);
    const nD = (await FS(page)).count;
    await ev(page, () => { const T = window.__TC3D; T.api('audio').say('rivi', 'בדיקה של שיחה ארוכה בזמן השיר ברדיו לולי, כדי לראות שמרדכי מחכה עד שהיא נגמרת.', { kind: 'call' }); T.step(2); T.emit('race:finished', { place: 2 }); T.step(2); });
    const during = await ev(page, () => ({ sp: window.__TC3D.api('audio').speaking(), fl: window.__TC3D.state().audio.flash }));
    const cdone = await stepUntil(page, `fl && fl.count >= ${nD + 1} && !fl.active`, 60 * 60, 30, 5);
    const E4 = await since(page, s4);
    const callEnd = E4.find((e) => e.type === 'audio:voice-end' && e.p.who === 'rivi');
    const fOn = E4.find((e) => e.type === 'radio:flash' && e.p.on);
    ok('שיחה: המבזק מחכה עד סוף השיחה', during.sp && !during.fl.active && cdone && callEnd && fOn && fOn.seq > callEnd.seq && (flashSeq(E4) || { lines: [] }).lines.some((k) => isNews(k, 'race_lose')), JSON.stringify({ sp: during.sp, callEnd: callEnd && callEnd.seq, on: fOn && fOn.seq }));
    await page.screenshot({ path: path.join(SHOTS, '03_lollie_after_flash.png') });

    // מעבר לקול טורבו — ניקוי מלא, ובלי מבזק שם
    await stepUntil(page, 'false', 92 * 60, 60, 2);
    const sw = await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(2); return { win: document.querySelectorAll('.tc-yt').length, ifr: document.querySelectorAll('iframe').length, choir: T.api('audio').choir(), st: T.api('audio').station() }; });
    ok('lollie → kol_turbo: החלון והנגן הוסרו, choir() = null', sw.win === 0 && sw.ifr === 0 && sw.choir === null && sw.st === 'kol_turbo', JSON.stringify(sw));
    const n0 = (await FS(page)).count;
    await ev(page, () => window.__TC3D.emit('race:finished', { place: 1 }));
    await stepUntil(page, 'false', 20 * 60, 60, 2);
    const fk = await FS(page);
    ok('קול טורבו: בלי מבזק (השדרן שלה משמיע את החדשות), והתור נזרק', fk.count === n0 && !fk.active && !fk.pending && fk.queue.length === 0, JSON.stringify({ count: fk.count, queue: fk.queue }));
    // פרחי שמיים: מבזק עם השורות של flash.json
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('choir'); T.step(20); });
    await stepUntil(page, '!!ch && ch.playing && ch.station === "choir"', 3000);
    await stepUntil(page, 'false', 92 * 60, 60, 2);
    await stepUntil(page, '!!ch && ch.playing', 1200);
    const s5 = await mark(page);
    const songC = (await C(page)).title;
    await ev(page, () => window.__TC3D.emit('weather:changed', { kind: 'storm' }));
    const cd = await stepUntil(page, 'fl && fl.count >= ' + (n0 + 1) + ' && !fl.active && !!ch && ch.playing', 3000);
    const F5 = flashSeq(await since(page, s5));
    ok('פרחי שמיים: breakin / back מ-flash.json, החדשות (weather_storm) באמצע, ואותו שיר ממשיך', cd && F5 && F5.lines.length === 3 && FL.breakin.includes(F5.lines[0]) && isNews(F5.lines[1], 'weather_storm') && FL.back.includes(F5.lines[2]) && F5.resumed && F5.resumed.title === songC, F5 && F5.lines.join(' → '));
    ok('?test: אפס בקשות ליוטיוב', yt.length === 0, yt.slice(0, 2).join(' '));
    ok('?test&rec=all: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 2) ?test — עם ההקלטות האמיתיות של שמואל ומרדכי =====
  if (want(2)) {
    const { page, errors } = await open('?test&seed=5');
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('lollie'); T.step(20); });
    const s0 = await mark(page);
    const pl = await stepUntil(page, '!!ch && ch.playing', 2400);
    const said = (await since(page, s0)).filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId);
    // השורות של שמואל הוקלטו (03.12) — עכשיו: פתיח ו/או הקדמה מוקלטים של שמואל לפני השיר, ורק מה שמוקלט
    ok('עם ההקלטות של שמואל: לפני השיר — פתיח/הקדמה מוקלטים שלו (radio.lollie.*)', pl && said.length >= 1 && said.every((k) => /^radio\.lollie\./.test(k)), said.join(', '));
    const s1 = await mark(page);
    await ev(page, () => window.__TC3D.emit('police:escaped', {}));
    const d = await stepUntil(page, 'fl && fl.count >= 1 && !fl.active && !!ch && ch.playing', 3000);
    const F = flashSeq(await since(page, s1));
    ok('המבזק בלולי: breakin של מרדכי → police_lost → back (הכול מוקלט)', d && F && F.lines.length === 3 && /^radio\.lollie\.breakin\./.test(F.lines[0]) && isNews(F.lines[1], 'police_lost') && /^radio\.lollie\.back\./.test(F.lines[2]) && F.heldFirst && !F.pausedMid, F && F.lines.join(' → '));
    ok('?test: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 3) רשת חסומה ליוטיוב — הגיבוי של לולי =====
  if (want(3)) {
    const { page, errors, yt } = await open('?test&yt=1&seed=3', 'block');
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('classic'); T.step(2); T.api('audio').setStation('lollie'); T.step(20); });
    const m1 = await until(page, () => { window.__TC3D.step(1); const w = document.querySelector('.tc-yt-msg'); return w && /השיר לא נטען/.test(w.textContent) ? w.textContent : null; }, 10000);
    ok('חסום: "השיר לא נטען (ייתכן שהסינון חוסם)…" בחלון של לולי', !!m1 && /ייתכן שהסינון חוסם/.test(m1), m1 || JSON.stringify(await C(page)));
    const back = await until(page, () => { window.__TC3D.step(1); const a = window.__TC3D.api('audio'); return a.station() !== 'lollie' ? { st: a.station(), win: !!document.querySelector('.tc-yt'), ifr: document.querySelectorAll('iframe').length } : null; }, 14000);
    ok('חסום: חזרה לתחנה הקודמת (קלאסי — שם יוטיוב כבר לא נוסה: ישר לגיבוי), בלי חלון ובלי iframe', back && back.st === 'classic' && !back.win && back.ifr === 0, JSON.stringify(back));
    ok('חסום: ניסה לטעון את ה-API הרשמי', yt.some((u) => /youtube\.com\/iframe_api/.test(u)));
    const re = realErrors(errors);
    ok('חסום: בלי שגיאות לא מטופלות', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 4) IFrame API מדומה — בדיקת השיר, שירים חסומים, תקיעה באמצע, ומבזק (pause / play של אותו סרטון) =====
  if (want(4)) {
    const { page, errors } = await open('?test&yt=1&rec=all&seed=3', 'stub');
    const OPEN = LOL.songs.filter((x) => x.nfOpen).map((x) => x.id), UNT = LOL.songs.filter((x) => !x.nfOpen).map((x) => x.id);
    // כל השירים שלא נבדקו — חסומים (חצי שגיאה, חצי תקועים), חוץ מאחד שעובד
    await ev(page, (u) => { window.__ytBlock = {}; u.slice(1).forEach((id, i) => { window.__ytBlock[id] = i % 2 ? 'stuck' : 'error'; }); }, UNT);
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('lollie'); T.step(20); });
    const pl = await stepUntil(page, '!!ch && ch.playing', 2400);
    const c1 = await C(page);
    const calls1 = await ev(page, () => window.__yt.calls.filter((c) => c[0] !== 'vol' && c[0] !== 'q'));
    const iL = calls1.findIndex((c) => c[0] === 'load' && c[1] === c1.id), iM = calls1.findIndex((c) => c[0] === 'mute');
    const iP = calls1.findIndex((c, i) => i > iL && c[0] === 'pause'), iS = calls1.findIndex((c, i) => i > iP && c[0] === 'seek' && c[2] === 0), iU = calls1.findIndex((c, i) => i > iS && c[0] === 'unMute'), iG = calls1.findIndex((c, i) => i > iS && c[0] === 'play');
    ok('בדיקת השיר: mute → load → (מתקדם) → pause + seekTo(0) → unMute + play', pl && iM >= 0 && iM < iL && iL < iP && iP < iS && iS < iU && iS < iG, JSON.stringify(calls1).slice(0, 260));
    ok('השיר הראשון — nfOpen', OPEN.includes(c1.id), c1.title);
    const said1 = await ev(page, () => (window.__TC3D.api('audio').choir() || {}).said || []);
    ok('ההקדמה של השיר — אחרי שהבדיקה עברה (שורת intro נאמרה)', said1.some((k) => /^radio\.lollie\.\d\d$/.test(k)), said1.join(', '));
    // סוף שיר → השיר הבא: "לא נבדק" (חסום) → מדלגים בשקט לשיר טוב, ונזכרים
    let blockedSeen = 0, toasts = '';
    for (let round = 0; round < 3; round++) {
      const t0 = (await C(page)).id;
      await ev(page, () => { const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
      await stepUntil(page, `!!ch && ch.playing && ch.id !== ${JSON.stringify(t0)}`, 4000, 30, 40);
      const c = await C(page);
      blockedSeen = c.yt.blocked;
      toasts += await ev(page, () => [...document.querySelectorAll('.tcui .toast')].map((t) => t.textContent).join(' | '));
    }
    const cN = await ev(page, () => window.__TC3D.api('audio').choir());
    const bl = cN.songs.filter((x) => x.state === 'blocked').map((x) => x.id);
    ok('שירים חסומים (onError / תקועים) — סומנו "חסום" ונזכרים', bl.length >= 1 && bl.every((id) => UNT.includes(id) && id !== UNT[0]) && blockedSeen === bl.length, `${bl.length} חסומים · ${JSON.stringify(cN.yt.log.slice(-4))}`);
    ok('דילוג בשקט: בלי טוסט על שיר חסום', !/השיר לא נטען|לא ניתן לנגן/.test(toasts), toasts.slice(0, 120));
    ok('אחרי שיר חסום — שיר "טוב" מתנגן (לא נתקעים)', cN.playing && (OPEN.includes(cN.id) || cN.id === UNT[0] || cN.songs.find((x) => x.id === cN.id).state === 'ok'), `${cN.title} · ${cN.songs.find((x) => x.id === cN.id).state}`);
    const okIds = cN.songs.filter((x) => x.state === 'ok').map((x) => x.id);
    ok('שירים שהתנגנו — נזכרים "עבר" (tc3d.yt.ok)', okIds.length >= 2 && okIds.every((id) => !bl.includes(id)), okIds.length + ' עברו');
    // שיר שנתקע באמצע (currentTime לא זז 10 שנ׳) — לשיר הבא
    const tS = (await C(page)).id;
    await ev(page, () => { window.__yt.frozen = true; });
    const moved = await stepUntil(page, `!!ch && ch.id !== ${JSON.stringify(tS)}`, 60 * 30, 6, 120);
    await ev(page, () => { window.__yt.frozen = false; });
    const cS = await C(page);
    ok('נתקע באמצע (10 שנ׳ בלי התקדמות) — עוברים לשיר הבא', moved && cS.log.some((l) => l.k === 'stall'), `${tS} → ${cS.id}`);
    await stepUntil(page, '!!ch && ch.playing', 2400, 6, 100);      // בדיקה של שיר חסום — עד 8 שנ׳ אמיתיות
    // לא דחוף: בתור עד סוף השיר, ואז — בהפסקה, לפני השיר הבא (בלי pause באמצע)
    await stepUntil(page, 'false', 122 * 60, 60, 2);   // 2 דק׳ — גם אחרי פרסומת בהפסקה
    await stepUntil(page, '!!ch && ch.playing', 2400, 6, 100);
    const nB = (await FS(page)).count, tB = (await C(page)).id;
    await ev(page, () => { window.__yt.calls.length = 0; window.__TC3D.emit('activity:stunt', {}); });
    const midB = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 20 * 60, 30, 5);
    const sB = await mark(page);
    await ev(page, () => { const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
    const brk = await stepUntil(page, `fl && fl.count >= ${nB + 1} && !fl.active && !!ch && ch.playing && ch.id !== ${JSON.stringify(tB)}`, 4000, 30, 40);
    const FB = flashSeq(await since(page, sB));
    const callsB = await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'pause' || c[0] === 'load' || c[0] === 'play'));
    ok('לא דחוף (פעלול) ביוטיוב: לא באמצע השיר — בסופו, לפני השיר הבא', !midB && brk && FB && FB.lines.some((k) => isNews(k, 'stunt')) && !callsB.slice(0, 1).some((c) => c[0] === 'pause'), `midB=${midB} brk=${brk} · ` + (FB ? FB.lines.join(' → ') : '') + ' · ' + JSON.stringify(callsB.slice(0, 4)) + (brk ? '' : ' · ' + JSON.stringify(await ev(page, () => { const c = window.__TC3D.api('audio').choir(); return c && { phase: c.phase, playing: c.playing, id: c.id, held: c.held, talking: c.talking, probe: c.probe, fl: window.__TC3D.state().audio.flash.log }; }))));
    await stepUntil(page, '!!ch && ch.playing', 2400, 6, 100);
    // מבזק: סוף פרק — אותו סרטון ממשיך ברקע, בלי pause
    await stepUntil(page, 'false', 122 * 60, 60, 2);   // 2 דק׳ — גם אחרי פרסומת בהפסקה
    await stepUntil(page, '!!ch && ch.playing', 2400, 6, 100);
    const vid = (await C(page)).id, n0 = (await FS(page)).count;          // ייתכן שכבר היה מבזק (שעה עגולה — לא דחוף) בזמן ההמתנה
    const s1 = await mark(page);
    await ev(page, () => { window.__yt.calls.length = 0; window.__TC3D.emit('story:chapter', { chapter: 2 }); });
    const d = await stepUntil(page, `fl && fl.count >= ${n0 + 1} && !fl.active && !!ch && ch.playing`, 9000);
    const calls = await ev(page, () => window.__yt.calls.filter((c) => c[0] !== 'vol' && c[0] !== 'q' && c[0] !== 'mute' && c[0] !== 'unMute'));
    const F = flashSeq(await since(page, s1));
    await stepUntil(page, '!ch.duck', 300, 10, 60); await page.waitForTimeout(1200);   // חזרה לעוצמה מלאה — לאט
    const vols = await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'vol').map((c) => c[1])), vMin = Math.min(...vols), vMax = Math.max(...vols);
    ok('סוף פרק בלולי: אותו סרטון ממשיך ברקע (0.28, מעבר רך) וחוזר — בלי pause / load', d && (await C(page)).id === vid && !calls.some((c) => ['pause', 'load', 'destroy', 'seek'].includes(c[0])) && vMin > 0 && vMin < vMax * 0.4 && vols[vols.length - 1] === vMax && new Set(vols).size > 4, 'vol ' + vols.join(',').slice(0, 160) + ' · ' + JSON.stringify(calls).slice(0, 200) + (d ? '' : ' · ' + JSON.stringify(await FS(page)).slice(0, 300) + ' · ' + JSON.stringify(await ev(page, () => { const c = window.__TC3D.api('audio').choir(); return c && { phase: c.phase, playing: c.playing, ys: c.ytState, held: c.held, talking: c.talking, probe: c.probe, st: window.__TC3D.api('audio').station(), mode: window.__TC3D.state().player.mode }; }))));
    ok('סוף פרק: breakin → chapter_1 → back', F && F.lines.length === 3 && isNews(F.lines[1], 'chapter_1') && LOL.host.breakin.includes(F.lines[0]) && LOL.host.back.includes(F.lines[2]), F && F.lines.join(' → '));
    // פרסומת בין שירים (כל 2–3 שירים): שיר נגמר → פרסומת (radio.ads.* — בלי הקשר שמע אין ארוכות) → שיר אחר; בלי pause באמצע שיר
    const sA = await mark(page);
    let adOn = null, tries = 0;
    for (; tries < 4 && !adOn; tries++) {
      await stepUntil(page, 'false', 125 * 60, 60, 2);
      await stepUntil(page, '!!ch && ch.playing', 2400, 6, 100);
      const tA = (await C(page)).id;
      await ev(page, () => { window.__yt.calls.length = 0; const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
      await stepUntil(page, `!!ch && ch.playing && ch.id !== ${JSON.stringify(tA)} && !(fl && fl.active)`, 6000, 30, 40);
      adOn = (await since(page, sA)).find((e) => e.type === 'radio:flash' && e.p.on && e.p.kind === 'ad');
    }
    const AD = adSeq(await since(page, sA));
    const callsA = await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'pause'));   // מאז סוף השיר האחרון
    ok('לולי: פרסומת בהפסקה בין שירים (תוך 2–3 שירים), השיר הבא אחריה', AD && AD.off && AD.lines.length === 1 && isAd(AD.lines[0]) && AD.next && AD.next !== AD.prev && !AD.playedMid, AD ? `${tries} הפסקות · ${AD.lines.join(',')} · ${AD.prev} → ${AD.next}` : 'אין פרסומת');
    ok('בזמן הפרסומת: held + holdKind "ad", בלי pause לשיר שנגמר (pause — רק של בדיקת השיר הבא)', AD && AD.heldAd && !callsA.some((c) => c[1] === AD.prev), `heldAd=${AD && AD.heldAd} · ${JSON.stringify(callsA).slice(0, 80)}` + (AD && !AD.heldAd ? ' · ' + AD.dbg : ''));
    // ?diag-like: הזיכרון בתמונת המצב
    const snapYt = await ev(page, () => window.__TC3D.state().audio.yt);
    const blNow = (await ev(page, () => window.__TC3D.api('audio').choir())).songs.filter((x) => x.state === 'blocked').length;
    ok('תמונת המצב (?diag): חסומים / עברו / יומן', snapYt && snapYt.blocked === blNow && snapYt.ok >= 2 && snapYt.log.length > 0, JSON.stringify(snapYt).slice(0, 160));
    await page.screenshot({ path: path.join(SHOTS, '05_stub_blocked.png') });
    const re = realErrors(errors);
    ok('יוטיוב מדומה: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 6) כל השירים חסומים =====
  if (want(6)) {
    const { page, errors } = await open('?test&yt=1&rec=all&seed=3', 'stub');
    await ev(page, (ids) => { window.__ytBlock = {}; ids.forEach((id) => { window.__ytBlock[id] = 'error'; }); }, LOL.songs.map((x) => x.id));
    let gaveUp = 0, newPlayers = [];
    for (let k = 0; k < 5; k++) {
      const n0 = await ev(page, () => (window.__yt ? window.__yt.calls.filter((c) => c[0] === 'load').length : 0));
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('english'); T.step(2); T.api('audio').setStation('lollie'); T.step(10); });
      const back = await until(page, () => { window.__TC3D.step(2); return window.__TC3D.api('audio').station() === 'english'; }, 12000);
      if (back) gaveUp++;
      newPlayers.push((await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'load').length)) - n0);
    }
    ok('כל השירים חסומים: כל בחירה — הגיבוי (חזרה לתחנה הקודמת), בלי לולאה', gaveUp === 5, `${gaveUp}/5 · ניסיונות בכל בחירה: ${newPlayers.join(',')}`);
    ok('ניסיונות: עד 4 בכל בחירה, וכשכולם כבר נזכרו — אפס', newPlayers.every((n) => n <= 4) && newPlayers[newPlayers.length - 1] === 0, newPlayers.join(','));
    const re = realErrors(errors);
    ok('כולם חסומים: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 5) הקשר שמע — תחנת המלחין: duck עמוק, ומהדורת סוף הפרק =====
  if (want(5)) {
    const { page, errors } = await open('?test&seed=3&rec=all&stream=fail');
    await page.mouse.click(640, 360);                             // unlock — הקשר השמע
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kids'); T.step(20); });
    const run = await until(page, () => { window.__TC3D.step(2); const s = window.__TC3D.state().audio; return s.ctx === 'running' && s.source.kind === 'composer' && s.radio && s.radio.chunks > 0 ? s : null; }, 20000);
    ok('הקשר שמע פועל; השידור החי לא עלה — שמחה (המלחין) מתנגנת ברכב', !!run && run.source.composer === 'simcha', run ? `chunks=${run.radio.chunks} · ${JSON.stringify(run.source)}` : JSON.stringify((await ev(page, () => window.__TC3D.state().audio)).source));
    await page.waitForTimeout(2500);
    const lv0 = await ev(page, () => { window.__TC3D.step(1); const L = window.__TC3D.state().audio.level; return L.radio ?? L.music; });
    const s1 = await mark(page);
    await ev(page, () => window.__TC3D.emit('story:chapter', { chapter: 2 }));
    const on = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 600, 6, 40);
    await page.waitForTimeout(1500);
    const mid = await ev(page, () => { window.__TC3D.step(1); const s = window.__TC3D.state().audio; return { lv: s.level.radio ?? s.level.music, dk: s.duck, fl: s.flash }; });
    const E = await since(page, s1);
    const fon = E.find((e) => e.type === 'radio:flash' && e.p.on);
    ok('סוף פרק בשמחה: מבזק עם המהדורה המלאה (shows.news.1.1 → 1.2) בין breakin ל-back', on && fon && fon.p.station === 'kids' && fon.p.edition && fon.p.steps.join(',').includes('shows.news.1.1,shows.news.1.2') && FL.breakin.includes(fon.p.steps[0]) && FL.back.includes(fon.p.steps[fon.p.steps.length - 1]), fon ? fon.p.steps.join(' → ') : JSON.stringify(mid.fl));
    ok('המלחין: המוזיקה יורדת ל-0.28 בזמן המבזק, ועדיין נשמעת', mid.dk >= 0.25 && mid.dk <= 0.35 && mid.lv > -60, `${lv0} dB → ${mid.lv} dB · ${mid.dk}`);
    await page.screenshot({ path: path.join(SHOTS, '04_simcha_flash.png') });
    // מעבר תחנה באמצע — המבזק נגמר, המוזיקה חוזרת
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); });
    await page.waitForTimeout(2500);
    const aft = await ev(page, () => { window.__TC3D.step(1); const s = window.__TC3D.state().audio; return { lv: s.level.radio ?? s.level.music, dk: s.duck, fl: s.flash, sp: window.__TC3D.api('audio').speaking() }; });
    ok('מעבר תחנה באמצע המבזק: המבזק נגמר והמוזיקה חוזרת', !aft.fl.active && aft.dk > 0.85 && aft.lv > -60, `${mid.lv} → ${aft.lv} dB · ${JSON.stringify(aft.fl.log.slice(-2))}`);
    // לא דחוף בתחנת המלחין: הראשון — אחרי 90 שנ׳; השני — רק אחרי 4 דק׳ מהקודם (חזרה ל"שירים שילדים אוהבים": השידור לא נוסה שוב — ישר שמחה)
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kids'); T.step(2); T.emit('activity:stunt', {}); });
    const c1 = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 100 * 60, 60, 5);
    const fc1 = await FS(page);
    // מעבר תחנה (ל"קול טורבו" וחזרה) — המבזק הראשון נגמר; השני (בוקר) מחכה ל-4 דק׳ מהקודם
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(2); T.api('audio').setStation('kids'); T.step(2); T.emit('clock:hour', { hour: 7 }); });
    const c2 = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 120 * 60, 60, 5);
    const fc2 = await FS(page);
    ok('לא דחוף במלחין: מבזק ראשון יוצא; השני מחכה (פעם ב-4 דק׳)', c1 && fc1.step && !c2 && fc2.queue.some((q) => q.cat === 'morning'), JSON.stringify({ first: fc1.log.slice(-1), q: fc2.queue }));
    // פרסומת במלחין: אחרי ~10 דק׳ האזנה — duck עמוק לפרסומת מוקלטת (ארוכה מ-shows.json או קצרה של מרדכי), מהסבב המשותף עם "קול טורבו"
    const adReady0 = await ev(page, () => window.__TC3D.state().audio.shows.adReady);
    const sP = await mark(page);
    const lv1 = await ev(page, () => { window.__TC3D.step(1); const L = window.__TC3D.state().audio.level; return L.radio ?? L.music; });
    const adc = await stepUntil(page, 'fl && fl.active && fl.kind === "ad"', 12 * 60 * 60, 60, 3);
    await page.waitForTimeout(1500);
    const am = await ev(page, () => { window.__TC3D.step(1); const s = window.__TC3D.state().audio; return { lv: s.level.radio ?? s.level.music, dk: s.duck, fl: s.flash, adReady: s.shows.adReady }; });
    const AP = adSeq(await since(page, sP));
    ok('המלחין: פרסומת אחרי ~10 דק׳ האזנה (9–11), מוקלטת, וה-duck עמוק', adc && AP && isAd(AP.on.steps[0]) && am.fl.ads.heard >= 535 && am.dk >= 0.25 && am.dk <= 0.35, `${AP ? AP.on.steps[0] : ''} · heard=${am.fl.ads.heard} · ${am.dk} · ${lv1} → ${am.lv} dB`);
    ok('פרסומת ארוכה — מהשקית של "קול טורבו" (הבאה נטענת), קצרה — מהסבב של מרדכי', AP && (/^shows\.ad\./.test(AP.on.steps[0]) ? AP.on.ad === adReady0 && am.adReady !== adReady0 : isNews(AP.on.steps[0], 'ads')), `${AP && AP.on.ad} · לפני: ${adReady0} · אחרי: ${am.adReady}`);
    const re = realErrors(errors);
    ok('הקשר שמע: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו${failed.length ? ' — נכשלו: ' + failed.map((r) => r.name).join(' · ') : ''}`);
console.log('צילומים: ' + SHOTS);
process.exit(failed.length ? 1 : 0);

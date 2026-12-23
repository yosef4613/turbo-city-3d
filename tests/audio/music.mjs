#!/usr/bin/env node
// בדיקת 8 התחנות (r8 — בקשת הבעלים: "כבר יהיה איזה 8 ערוצים") — בונה (אלא אם ‎--no-build‎), Playwright.
// 1) ?test&rec=all (בלי רשת: יוטיוב — "נגן שקט", השידור החי — "זרם מדומה"): 8 התחנות לפי הסדר, שמות ותדרים (בלי התנגשות), "שמחה" לא תחנה;
//    מעבר בין כולן (setStation, R, ולחיצה בטלפון) — המקור הנכון בכל תחנה; במסך: "בשידור חי מקול חי מיוזיק" / "להקלטה הבאה";
//    השידור החי: יורד בדיבור ועמוק במבזק (duck בעוצמה), יציאה מהרכב / מהתחנה — ההורדה נעצרת.
// 2) ?test&yt=1&rec=all + IFrame API מדומה: "קלאסי" / "רוגע" — בלי שדרן, נקודת התחלה אקראית (loadVideoById עם startSeconds, seekTo לאותה נקודה),
//    סוף הקלטה — הבאה מתחילתה; מבזק / עדכון לא דחוף / פרסומת — pause ו-play של אותו סרטון (באמצע ההקלטה);
//    כל הסרטונים חסומים — "קלאסי" → "נעימות" בשידור חי, "רוגע" → המלחין; בחירה חוזרת — ישר לגיבוי.
// 3) ?test&stream=fail — השידור לא עולה תוך 8 שנ׳: בשקט ל"שמחה" (המלחין), ובלי ניסיון חוזר באותו ביקור; "קלאסי" בלי יוטיוב ובלי שידור — המלחין.
// 4) hls.js אמיתי מול שרת HLS מדומה (Playwright route; קטעי AAC מ-ffmpeg): ה-<audio> מתנגן (currentTime עולה), hls.js נטען רק בבחירת התחנה,
//    duck במבזק, יציאה מהתחנה — ה-<audio> הוסר וההורדה נעצרה; הנגינה הישירה של כרום נכשלת → hls.js; שידור חסום → המלחין.
// 5) השידור האמיתי (https://live.kcm.fm/69/hls.m3u8, דרך ה-proxy אם יש): ה-<audio> מתנגן — ישיר ו-‎&hls=js‎. בלי רשת — "לא נבדק" (לא כישלון).
// שימוש: node tests/audio/music.mjs [--no-build] [--headed] [--only=1,4]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'music'));
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const results = [], notes = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const skip = (name, why) => { notes.push(name + ' — ' + why); console.log(`– ${name} — לא נבדק: ${why}`); };
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/radio', f), 'utf-8'));
const SD = J('stations.json'), CL = J('classic_yt.json'), CA = J('calm.json'), STR = J('streams.json'), FL = J('flash.json'), MD = J('mordechai.json');
const catOf = new Map(); for (const c of MD.categories) for (const l of c.lines) catOf.set(l.id, c.id);
const isNews = (id, cat) => catOf.get(id) === cat;
const isAd = (k) => /^shows\.ad\./.test(k) || isNews(k, 'ads');
const URL_OF = Object.fromEntries(STR.streams.map((s) => [s.id, s.url]));
const ORDER = ['kol_turbo', 'classic', 'calm', 'choir', 'lollie', 'kids', 'english', 'electronic'];
const SRC = { kol_turbo: 'composer', classic: 'yt', calm: 'yt', choir: 'yt', lollie: 'yt', kids: 'stream', english: 'stream', electronic: 'stream' };
const NAME = { kol_turbo: 'קול טורבו', classic: 'קלאסי', calm: 'רוגע', choir: 'פרחי שמיים', lollie: 'רדיו לולי', kids: 'שירים שילדים אוהבים', english: 'אנגלית', electronic: 'אלקטרוני' };
const LIVE_BY = 'בשידור חי מקול חי מיוזיק';
const secs = (d) => String(d || '').split(':').reduce((s, x) => s * 60 + (+x || 0), 0);
const YT_RE = /youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|youtu\.be/;
const KCM_RE = /live\.kcm\.fm/;
const realErrors = (errs) => errs.filter((e) => !/Failed to load resource|ERR_BLOCKED_BY_CLIENT|net::ERR_/.test(e));

const server = await serve(path.join(ROOT, 'dist'), 0);
const ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ARGS });

/* ה-IFrame API המדומה (כמו ב-lollie.mjs), ו-loadVideoById שומר את startSeconds */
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
  P.prototype.loadVideoById = function (a) { this.vid = (a && a.videoId) || a; var s = (a && a.startSeconds) || 0; Y.calls.push(['load', this.vid, s]); this._run(false); this.pos = s; this.playVideo(); };
  P.prototype.cueVideoById = function (a) { this.vid = (a && a.videoId) || a; Y.calls.push(['cue', this.vid]); this._run(false); this.pos = 0; this._st(5); };
  P.prototype.setVolume = function (v) { Y.calls.push(['vol', v]); };
  P.prototype.mute = function () { Y.calls.push(['mute']); }; P.prototype.unMute = function () { Y.calls.push(['unMute']); };
  P.prototype.setPlaybackQuality = function (q) { Y.calls.push(['q', q]); };
  P.prototype.destroy = function () { Y.calls.push(['destroy', this.vid]); this.dead = true; if (this.f.parentNode) this.f.parentNode.removeChild(this.f); };
  window.YT = { Player: P, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }, loading: 1, loaded: 1 };
  setTimeout(function () { if (typeof window.onYouTubeIframeAPIReady === 'function') window.onYouTubeIframeAPIReady(); }, 20);
})();`;

/* שרת HLS מדומה של קול חי מיוזיק: master → media (חלון נע של 3 קטעים של 4 שנ׳) → קטעי AAC (ffmpeg) */
let AAC = null;
function makeAac() {
  if (AAC !== null) return AAC;
  AAC = false;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-hls-')), f = path.join(dir, 'seg.aac');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-c:a', 'aac', '-b:a', '64k', '-ar', '44100', '-ac', '2', '-f', 'adts', f]);
  if (r.status === 0 && fs.existsSync(f)) AAC = fs.readFileSync(f);
  fs.rmSync(dir, { recursive: true, force: true });
  return AAC;
}
function hlsMock(page, log) {
  const T0 = Date.now();
  const H = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' };
  return page.route(KCM_RE, (route) => {
    const u = new URL(route.request().url());
    log.push(u.pathname + u.search);
    const m = u.pathname.match(/^\/(\d+)\/hls\.m3u8$/);
    if (m && !u.searchParams.has('lsid')) {
      return route.fulfill({ status: 200, headers: { ...H, 'Content-Type': 'audio/mpegurl' },
        body: `#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=128000,CODECS="mp4a.40.2"\nhttps://live.kcm.fm/${m[1]}/hls.m3u8?lsid=1\n` });
    }
    if (m) {
      const seq = 100 + Math.floor((Date.now() - T0) / 4000);
      let body = `#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-VERSION:3\n#EXT-X-MEDIA-SEQUENCE:${seq}\n`;
      for (let i = 0; i < 3; i++) body += `#EXTINF:4.0,\nhttps://live.kcm.fm/hls/${m[1]}/seg_${seq + i}.aac\n`;
      return route.fulfill({ status: 200, headers: { ...H, 'Content-Type': 'audio/mpegurl' }, body });
    }
    if (/\.aac$/.test(u.pathname)) return route.fulfill({ status: 200, headers: { ...H, 'Content-Type': 'audio/aac' }, body: AAC });
    return route.abort('failed');
  });
}

async function open(query, route, br) {
  const page = await (br || browser).newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [], yt = [], kcm = [], hlsJs = [];
  page.on('request', (r) => { const u = r.url(); if (YT_RE.test(u)) yt.push(u); if (KCM_RE.test(u)) kcm.push(u); if (/\/assets\/hls-[^/]*\.js/.test(u)) hlsJs.push(u); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!YT_RE.test(r.url()) && !KCM_RE.test(r.url())) errors.push('requestfailed: ' + r.url()); });
  if (route && route.yt === 'block') await page.route(YT_RE, (r) => r.abort('blockedbyclient'));
  if (route && route.yt === 'stub') await page.route(YT_RE, (r) => (/\/iframe_api/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB }) : r.abort('blockedbyclient')));
  if (route && route.kcm === 'mock') await hlsMock(page, route.log || []);
  if (route && route.kcm === 'block') await page.route(KCM_RE, (r) => r.abort('blockedbyclient'));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  await page.waitForTimeout(150);
  return { page, errors, yt, kcm, hlsJs };
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const A = (page) => ev(page, () => { const T = window.__TC3D, a = T.api('audio'), s = T.state().audio; return { st: a.station(), np: a.nowPlaying(), src: s.source, stream: s.stream, choir: a.choir(), flash: s.flash }; });
async function until(page, fn, ms = 8000, arg) {
  const t0 = Date.now();
  for (;;) {
    const v = await ev(page, fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) return null;
    await page.waitForTimeout(80);
  }
}
/* צעדי משחק עד שהתנאי מתקיים; האירועים נאספים ב-window.__ev */
async function stepUntil(page, cond, maxSteps = 2400, per = 30, pause = 15) {
  return ev(page, async ([c, max, per, pause]) => {
    const T = window.__TC3D, f = new Function('T', 'ch', 'fl', 'sm', 'return ' + c);
    const L = window.__ev || (window.__ev = []);
    const grab = () => { const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); };
    for (let i = 0; i <= max; i += per) {
      T.step(per); await new Promise((r) => setTimeout(r, pause)); grab();
      const s = T.state().audio;
      if (f(T, T.api('audio').choir(), s.flash, s.stream)) return true;
    }
    return false;
  }, [cond, maxSteps, per, pause]);
}
const mark = (page) => ev(page, () => { const T = window.__TC3D, L = window.__ev || (window.__ev = []); const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); return L.length ? L[L.length - 1].seq : 0; });
const since = (page, seq) => ev(page, (s) => { const T = window.__TC3D, L = window.__ev || (window.__ev = []); const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); return L.filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })); }, seq);
/* המבזק / הפרסומת הראשונים אחרי seq: מה נאמר בין radio:flash on ל-off */
function flashOf(E, kind, cat) {
  for (const on of E.filter((e) => e.type === 'radio:flash' && e.p.on && (kind === 'ad' ? e.p.kind === 'ad' : e.p.kind !== 'ad'))) {
    const off = E.find((e) => e.type === 'radio:flash' && !e.p.on && e.p.kind === on.p.kind && e.seq > on.seq);
    const mid = E.filter((e) => e.seq > on.seq && (!off || e.seq < off.seq));
    const r = { on: on.p, off: off ? off.p : null, lines: mid.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId) };
    if (!cat || r.lines.some((k) => isNews(k, cat))) return r;
  }
  return null;
}
/* אין מבזק עכשיו, ועברו 90 שנ׳ מהמבזק הקודם ו-2 דק׳ מהפרסומת (flash.js: GAP / AD_GAP) — מבזק דחוף יוצא מיד */
const SETTLE = '!fl.active && T.state().t - fl.lastT > 91 && T.state().t - fl.ads.lastT > 121';
const ytCalls = (page) => ev(page, () => (window.__yt ? window.__yt.calls.filter((c) => c[0] !== 'vol' && c[0] !== 'q') : []));
const clearCalls = (page) => ev(page, () => { if (window.__yt) window.__yt.calls.length = 0; });
const near = (a, b, tol) => Math.abs(a - b) <= tol;

try {
  // ===== 1) ?test&rec=all — 8 התחנות, המעבר ביניהן, השידור החי המדומה =====
  if (want(1)) {
    const vis = SD.stations.slice().sort((a, b) => a.order - b.order);
    const fq = vis.map((s) => s.freq);
    ok('stations.json: 8 תחנות לפי הסדר, תדר לכל אחת — בלי התנגשות', vis.map((s) => s.id).join() === ORDER.join() && fq.every((f) => /^\d{2,3}\.\d$/.test(f)) && new Set(fq).size === 8, vis.map((s) => `${s.name} ${s.freq}`).join(' · '));
    ok('stations.json: "שמחה" ו"קלאסי" של המלחין — composers בלי תדר (לא תחנות)', (SD.composers || []).map((c) => c.id).join() === 'klasi,simcha' && SD.composers.every((c) => !c.freq), (SD.composers || []).map((c) => c.id).join());
    ok('הקבצים: classic_yt (fallbackStream של "נעימות"), calm (בלי "זן"), streams (3 שידורים)', CL.fallbackStream === 'https://live.kcm.fm/10/hls.m3u8' && CL.songs.length === 8 && CA.songs.length === 7 && CA.songs.every((s) => !/זן/.test(s.title)) && STR.streams.map((s) => s.url).join() === 'https://live.kcm.fm/69/hls.m3u8,https://live.kcm.fm/22/hls.m3u8,https://live.kcm.fm/28/hls.m3u8');

    const { page, errors, yt, kcm, hlsJs } = await open('?test&seed=3&rec=all');
    const st = await ev(page, () => window.__TC3D.api('audio').stations());
    ok('api: 8 תחנות, לפי הסדר ובשמות', st.map((s) => s.id).join() === ORDER.join() && st.every((s) => s.name === NAME[s.id]), st.map((s) => s.name).join(', '));
    const sim = await ev(page, () => ({ s: window.__TC3D.api('audio').setStation('simcha'), k: window.__TC3D.api('audio').setStation('klasi') === true && window.__TC3D.api('audio').station() }));
    ok('"שמחה" לא תחנה (setStation נכשל); "klasi" — השם הישן של "קלאסי"', sim.s === false && sim.k === 'classic', JSON.stringify(sim));
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(20); });
    // מעבר בין כל התחנות: המקור הנכון בכל אחת
    const per = {};
    for (const id of ORDER) {
      await ev(page, (id) => { const T = window.__TC3D; T.api('audio').setStation(id); T.step(10); }, id);
      const r = await until(page, (id) => {
        const T = window.__TC3D; T.step(2);
        const a = T.api('audio'), np = a.nowPlaying(), s = T.state().audio, c = a.choir(), w = document.querySelector('.tc-yt');
        const ready = np && (np.source === 'stream' ? s.stream.phase === 'play' : np.source === 'yt' ? c && c.station === id && (c.long ? c.playing : true) : true);
        return ready ? { st: a.station(), src: np.source, title: np.title, by: np.by || '', c: c && { station: c.station, long: c.long, start: c.start, said: c.said.length }, win: w ? w.querySelector('.tc-yt-tag').textContent : null, sm: s.stream } : null;
      }, 8000, id);
      per[id] = r;
    }
    ok('מעבר בין 8 התחנות — המקור בכל אחת: המלחין / יוטיוב / שידור חי', ORDER.every((id) => per[id] && per[id].st === id && per[id].src === SRC[id]), ORDER.map((id) => `${id}:${per[id] ? per[id].src : '—'}`).join(' '));
    ok('"קלאסי" ו"רוגע": הקלטה מהרשימה, long, בלי שדרן (אף שורה לא נאמרה)', ['classic', 'calm'].every((id) => per[id] && per[id].c && per[id].c.station === id && per[id].c.long && per[id].c.said === 0 && (id === 'classic' ? CL : CA).songs.some((s) => s.title === per[id].title)), ['classic', 'calm'].map((id) => per[id] && `${per[id].title} @${per[id].c && per[id].c.start}`).join(' · '));
    ok('"קלאסי" ו"רוגע": החלון בפינה — השם והתדר', per.classic && per.classic.win === 'קלאסי · 89.3' && per.calm && per.calm.win === 'רוגע · 90.7', `${per.classic && per.classic.win} / ${per.calm && per.calm.win}`);
    ok('השידורים החיים: הכתובת מ-streams.json, מתנגן, "בשידור חי מקול חי מיוזיק", בלי חלון יוטיוב', ['kids', 'english', 'electronic'].every((id) => per[id] && per[id].sm.url === URL_OF[id] && per[id].sm.phase === 'play' && per[id].by === LIVE_BY && per[id].title === LIVE_BY && per[id].win === null), ['kids', 'english', 'electronic'].map((id) => per[id] && `${id}:${per[id].sm.phase}`).join(' '));
    // R — 8 התחנות וכבוי, במעגל
    const cyc = await ev(page, () => { const T = window.__TC3D, a = T.api('audio'); a.setStation('kol_turbo'); const out = []; for (let i = 0; i < 9; i++) { a.nextStation(); out.push(a.station()); } return out; });
    ok('nextStation (R): 8 התחנות, כבוי, וחזרה לקול טורבו', cyc.join() === ORDER.slice(1).concat('off', 'kol_turbo').join(), cyc.join(','));
    // הטלפון: 9 כפתורים; לחיצה על כל תחנה
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.api('ui').openPhone('radio'); T.step(2); });
    await page.waitForTimeout(500);
    const btns = await ev(page, () => [...document.querySelectorAll('.tcui .rd-st')].map((b) => b.dataset.id + '|' + b.textContent));
    ok('טלפון: 9 כפתורי תחנה (8 + כבוי) עם התדרים', btns.length === 9 && btns[8].startsWith('s_off') && ORDER.every((id, i) => btns[i].startsWith('s_' + id + '|') && btns[i].includes(vis[i].freq)), btns.join(' · '));
    await page.screenshot({ path: path.join(SHOTS, '01_phone_stations.png') });
    const phone = {};
    for (const id of ORDER) {
      await ev(page, (id) => { const T = window.__TC3D; document.querySelector(`.tcui .rd-st[data-id="s_${id}"]`).click(); T.step(4); }, id);
      phone[id] = await until(page, (id) => {
        const T = window.__TC3D; T.step(2);
        const a = T.api('audio'), np = a.nowPlaying() || {};
        const c = a.choir() || {};
        if (a.station() !== id || (np.source === 'stream' && np.status !== 'play') || (np.source === 'yt' && (c.station !== id || (c.long && !c.playing)))) return null;
        const q = (s) => (document.querySelector('.tcui ' + s) || {}).textContent || '';
        return { st: a.station(), name: q('.rd-hero .rd-name'), np: q('.rd-hero .rd-np'), skip: [...document.querySelectorAll('.tcui .rd-yt-acts .btn')].map((b) => b.textContent).join('|'), recs: (document.querySelector('.tcui') || {}).textContent.includes('ההקלטות בתחנה'), on: (document.querySelector('.tcui .rd-st.on') || { dataset: {} }).dataset.id };
      }, 8000, id);
      if (['classic', 'kids'].includes(id)) await page.screenshot({ path: path.join(SHOTS, `02_phone_${id}.png`) });
    }
    ok('טלפון: לחיצה על כל אחת מ-8 התחנות מחליפה תחנה (והכפתור מסומן)', ORDER.every((id) => phone[id] && phone[id].st === id && phone[id].on === 's_' + id), ORDER.map((id) => `${id}:${phone[id] ? 'v' : '—'}`).join(' '));
    ok('טלפון, שידור חי: שם התחנה ו"בשידור חי מקול חי מיוזיק"', ['kids', 'english', 'electronic'].every((id) => phone[id] && phone[id].name === NAME[id] && phone[id].np.includes(LIVE_BY)), phone.kids && phone.kids.np);
    ok('טלפון, "קלאסי" / "רוגע": "להקלטה הבאה", "ההקלטות בתחנה"', ['classic', 'calm'].every((id) => phone[id] && /להקלטה הבאה/.test(phone[id].skip) && phone[id].recs), phone.classic && phone.classic.skip);
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });

    // השידור החי (מדומה): העוצמה — דיבור / מבזק / פרסומת 0.28 (נשמעת ברקע, לא נעלמת)
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kids'); T.step(4); });
    await stepUntil(page, 'sm && sm.phase === "play"', 600, 6, 60);
    const v0 = (await A(page)).stream.vol;
    await ev(page, () => { const T = window.__TC3D; T.api('audio').say('rivi', 'בדיקה של שיחה בזמן השידור החי, כדי לראות שהמוזיקה יורדת.', { kind: 'call' }); T.step(2); });
    const vT = (await A(page)).stream.vol;
    await stepUntil(page, '!T.api("audio").speaking()', 1800, 30, 5);
    await stepUntil(page, 'sm.duck === 1', 240, 10, 100);         // המוזיקה עולה כשהשיחה כולה נגמרה (~2 שנ׳), לא בין שורות
    const vB = (await A(page)).stream.vol;
    ok('שידור חי: בדיבור (שיחה) העוצמה יורדת ל-0.28, ואחריו חוזרת', v0 > 0.05 && near(vT, v0 * 0.28, 0.01) && near(vB, v0, 0.01), `${v0} → ${vT} → ${vB}`);
    await stepUntil(page, SETTLE, 6 * 60 * 60, 30, 2);
    const s1 = await mark(page);
    await ev(page, () => window.__TC3D.emit('race:finished', { place: 1 }));
    const fo = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 120, 6, 30);
    const vF = (await A(page)).stream.vol;
    const fd = await stepUntil(page, 'fl && !fl.active && fl.count >= 1', 3000, 30, 5);
    await stepUntil(page, 'sm.duck === 1', 240, 10, 100);
    const vA = (await A(page)).stream.vol;
    const F1 = flashOf(await since(page, s1), 'news', 'race_win');
    ok('שידור חי: מבזק דחוף מיד — duck (0.28) בעוצמה של ה-<audio>, ואחריו חוזר', fo && fd && near(vF, v0 * 0.28, 0.005) && near(vA, v0, 0.01), `${v0} → ${vF} → ${vA}`);
    ok('שידור חי: המבזק — breakin / back של flash.json, והחדשות (race_win) באמצע', F1 && F1.on.station === 'kids' && F1.lines.length === 3 && FL.breakin.includes(F1.lines[0]) && isNews(F1.lines[1], 'race_win') && FL.back.includes(F1.lines[2]), F1 && F1.lines.join(' → '));
    // לא דחוף — רציף (כמו המלחין): יוצא באמצע השידור, אחרי 90 שנ׳ מהקודם
    await ev(page, () => window.__TC3D.emit('activity:stunt', {}));
    const cs = await stepUntil(page, 'fl && fl.active && fl.kind === "news" && fl.log.some((x) => x.k === "fire" && x.x.includes("stunt"))', 6 * 60 * 60, 30, 2);
    await stepUntil(page, 'fl && !fl.active', 3000, 30, 5);
    ok('שידור חי: עדכון לא דחוף (פעלול) — באמצע השידור (רציף, כמו המלחין)', cs, JSON.stringify((await A(page)).flash.log.slice(-3)));
    // פרסומת אחרי ~10 דק׳ האזנה
    const sA = await mark(page);
    const adc = await stepUntil(page, 'fl && fl.active && fl.kind === "ad"', 12 * 60 * 60, 60, 2);
    const vAd = (await A(page)).stream.vol, aH = (await A(page)).flash.ads.heard;
    await stepUntil(page, 'fl && !fl.active', 3000, 30, 5);
    const AD = flashOf(await since(page, sA), 'ad');
    ok('שידור חי: פרסומת אחרי ~10 דק׳ האזנה, מוקלטת, עם duck', adc && AD && isAd(AD.on.steps[0]) && aH >= 535 && near(vAd, v0 * 0.28, 0.005), `${AD ? AD.on.steps[0] : ''} · heard=${aH} · vol ${vAd}`);
    // יציאה קצרה מהרכב — דועך ונשאר מחובר (60 שנ׳); חזרה — מיד, בלי חיבור מחדש (סבב 4)
    const p0 = (await A(page)).stream.plays;
    await ev(page, () => { const T = window.__TC3D; T.input.tap('use'); T.step(40); });
    const foot = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio.stream; return T.state().player.mode === 'foot' ? s : null; }, 3000);
    await ev(page, () => { const T = window.__TC3D, p = T.api('player').position(), v = T.api('vehicles').nearest(p.x, p.z, 60); if (v) T.api('player').enter(v.id != null ? v.id : v); T.step(30); });
    const back = await until(page, () => { const T = window.__TC3D; T.step(2); const s = T.state().audio.stream; return T.state().player.mode === 'drive' && s.phase === 'play' ? s : null; }, 5000);
    ok('שידור חי: ברגל — שקט אבל מחובר; חזרה לרכב — ממשיך מיד, בלי חיבור מחדש', foot && foot.phase === 'play' && foot.vol === 0 && back && back.vol > 0 && back.plays === p0, `${foot && foot.phase} → ${back && back.phase} (${p0} → ${back && back.plays})`);
    const off = await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('choir'); T.step(4); return T.state().audio.stream; });
    ok('יציאה מהתחנה: השידור החי נסגר (phase off, בלי כתובת)', off.phase === 'off' && !off.url, JSON.stringify(off).slice(0, 120));
    ok('?test: אפס בקשות ליוטיוב ולקול חי מיוזיק, ו-hls.js לא נטען', yt.length === 0 && kcm.length === 0 && hlsJs.length === 0, `${yt.length} / ${kcm.length} / ${hlsJs.length}`);
    ok('?test: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 2) "קלאסי" / "רוגע" — IFrame API מדומה: נקודת התחלה אקראית, מבזק / פרסומת עם עצירה והמשך, חסום → גיבוי =====
  if (want(2)) {
    const { page, errors } = await open('?test&yt=1&rec=all&seed=3', { yt: 'stub' });
    const starts = [];
    const pick = async (id) => {
      await ev(page, (id) => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); T.api('audio').setStation(id); T.step(10); }, id);
      await stepUntil(page, '!!ch && ch.playing', 2400, 6, 60);
      return ev(page, () => window.__TC3D.api('audio').choir());
    };
    await ev(page, () => { const T = window.__TC3D; T.step(20); });
    await clearCalls(page);
    const s0 = await mark(page);
    const c1 = await pick('classic');
    const calls1 = await ytCalls(page);
    const E0 = await since(page, s0);
    const dur1 = secs((CL.songs.find((s) => s.id === c1.id) || {}).duration);
    const iM = calls1.findIndex((c) => c[0] === 'mute'), iL = calls1.findIndex((c) => c[0] === 'load' && c[1] === c1.id);
    const iP = calls1.findIndex((c, i) => i > iL && c[0] === 'pause'), iS = calls1.findIndex((c, i) => i > iP && c[0] === 'seek'), iG = calls1.findIndex((c, i) => i > iS && c[0] === 'play');
    ok('"קלאסי": בדיקה מושתקת → loadVideoById מנקודה אקראית (2%–75%) → pause + seekTo לאותה נקודה → play', c1 && c1.playing && iM >= 0 && iM < iL && iL < iP && iP < iS && iS < iG && calls1[iL][2] === c1.start && calls1[iS][2] === c1.start && c1.start >= dur1 * 0.02 - 1 && c1.start <= dur1 * 0.75 + 1, `${c1 && c1.title} · ${c1 && c1.start} / ${dur1} שנ׳ · ${JSON.stringify(calls1.slice(0, 8))}`);
    ok('"קלאסי": בלי שדרן — אף שורה לא נאמרה, ובלי טקסט רץ של שדרן', !E0.some((e) => e.type === 'audio:voice-start') && !E0.some((e) => e.type === 'radio:ticker' && e.p.kind === 'host'), E0.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId).join(','));
    ok('"קלאסי": ההקלטה הראשונה — מהנבדקות פתוחות (nfOpen / netube)', CL.songs.some((s) => s.nfOpen && s.id === c1.id), c1 && c1.title);
    starts.push(c1.id + '@' + c1.start);
    let cc = null;
    for (const id of ['classic', 'classic', 'calm']) { const c = await pick(id); starts.push(c.id + '@' + c.start); if (id === 'calm') cc = c; }
    const durC = secs((CA.songs.find((s) => s.id === cc.id) || {}).duration);
    ok('בחירה חוזרת — נקודת התחלה אחרת (אקראית); "רוגע" — גם', new Set(starts).size >= 3 && cc.station === 'calm' && cc.start >= durC * 0.02 - 1 && cc.start <= durC * 0.75 + 1, starts.join(' · '));
    // "להקלטה הבאה" — הקלטה אחרת, מנקודה אקראית
    const sk0 = cc.id;
    await ev(page, () => { window.__TC3D.api('audio').choirSkip(); window.__TC3D.step(4); });
    await stepUntil(page, `!!ch && ch.playing && ch.id !== ${JSON.stringify(sk0)}`, 2400, 6, 60);
    const sk = await ev(page, () => window.__TC3D.api('audio').choir());
    const winBtn = await ev(page, () => [...document.querySelectorAll('.tc-yt button')].map((b) => b.textContent).join('|'));
    ok('"להקלטה הבאה" (בחלון ובטלפון) — הקלטה אחרת מנקודה אקראית', sk.id !== sk0 && sk.start > 0 && /להקלטה הבאה/.test(winBtn), `${sk0} → ${sk.id} @${sk.start} · ${winBtn}`);
    // סוף ההקלטה — הבאה מתחילתה
    await clearCalls(page);
    await ev(page, () => { const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
    await stepUntil(page, `!!ch && ch.playing && ch.id !== ${JSON.stringify(sk.id)}`, 2400, 6, 60);
    const en = await ev(page, () => window.__TC3D.api('audio').choir());
    const lE = (await ytCalls(page)).find((c) => c[0] === 'load');
    ok('סוף הקלטה — הבאה מתחילתה (start 0)', en.id !== sk.id && en.start === 0 && lE && lE[2] === 0, `${sk.id} → ${en.id} · ${JSON.stringify(lE)}`);
    // מבזק דחוף: pause → חדשות → play של אותו סרטון (בלי load / seek) — ממשיכים מאותה נקודה
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); T.api('audio').setStation('classic'); T.step(10); });
    await stepUntil(page, '!!ch && ch.playing', 2400, 6, 60);
    await stepUntil(page, 'false', 30, 30, 400);
    const vid = (await ev(page, () => window.__TC3D.api('audio').choir())).id;
    await clearCalls(page);
    const s1 = await mark(page);
    await stepUntil(page, SETTLE + ' && !!ch && ch.playing', 6 * 60 * 60, 30, 2);
    await clearCalls(page);
    const t0 = await ev(page, () => window.__yt.players[window.__yt.players.length - 1].getCurrentTime());
    await ev(page, () => window.__TC3D.emit('police:escaped', {}));
    const c1n = (await A(page)).flash.count;
    const d1 = await stepUntil(page, `fl && fl.count > ${c1n} && !fl.active && !!ch && ch.playing`, 3000, 30, 5);
    const k1 = await ytCalls(page);
    const F1 = flashOf(await since(page, s1), 'news', 'police_lost');
    const pi = k1.findIndex((c) => c[0] === 'pause'), qi = k1.findIndex((c, i) => i > pi && c[0] === 'play');
    const t1 = await ev(page, () => window.__yt.players[window.__yt.players.length - 1].getCurrentTime());
    ok('"קלאסי" — מבזק דחוף: pauseVideo → (מבזק) → playVideo של אותו סרטון, בלי load / seek', d1 && pi >= 0 && qi > pi && k1[pi][1] === vid && k1[qi][1] === vid && !k1.some((c) => c[0] === 'load' || c[0] === 'seek' || c[0] === 'destroy') && t1 >= t0, `${JSON.stringify(k1).slice(0, 160)} · ${Math.round(t0)} → ${Math.round(t1)}`);
    ok('"קלאסי" — המבזק: breakin / back של flash.json (מרדכי), החדשות (police_lost) באמצע', F1 && F1.lines.length === 3 && FL.breakin.includes(F1.lines[0]) && isNews(F1.lines[1], 'police_lost') && FL.back.includes(F1.lines[2]), F1 && F1.lines.join(' → '));
    // לא דחוף: בהקלטה ארוכה אין "בין שירים" — יוצא באמצע (כמו במלחין: 90 שנ׳ מהקודם, פעם ב-4 דק׳), עם עצירה והמשך
    await clearCalls(page);
    const s2 = await mark(page);
    await ev(page, () => window.__TC3D.emit('activity:stunt', {}));
    const d2 = await stepUntil(page, 'fl && !fl.active && !!ch && ch.playing && fl.log.some((x) => x.k === "done" && x.x.includes("stunt"))', 6 * 60 * 60, 30, 2);
    const k2 = await ytCalls(page), F2 = flashOf(await since(page, s2), 'news', 'stunt');
    ok('"קלאסי" — עדכון לא דחוף (פעלול): באמצע ההקלטה (רציף, כמו המלחין), pause → play של אותו סרטון', d2 && F2 && F2.lines.some((k) => isNews(k, 'stunt')) && k2.some((c) => c[0] === 'pause' && c[1] === vid) && !k2.some((c) => c[0] === 'load'), F2 && F2.lines.join(' → '));
    // פרסומת: אחרי ~10 דק׳ האזנה — pause → פרסומת → play
    await clearCalls(page);
    const s3 = await mark(page);
    const adc = await stepUntil(page, 'fl && fl.active && fl.kind === "ad"', 12 * 60 * 60, 60, 2);
    const held = await ev(page, () => window.__TC3D.api('audio').choir());
    await stepUntil(page, '!!fl && !fl.active && !!ch && ch.playing', 3000, 30, 5);
    const k3 = await ytCalls(page), AD = flashOf(await since(page, s3), 'ad'), aH = (await A(page)).flash.ads.heard;
    ok('"קלאסי" — פרסומת אחרי ~10 דק׳ האזנה: עצירה (held "ad"), פרסומת מוקלטת, ואותו סרטון ממשיך', adc && AD && isAd(AD.on.steps[0]) && aH >= 535 && held.held && held.holdKind === 'ad' && !held.playing && k3.some((c) => c[0] === 'pause' && c[1] === vid) && k3.some((c) => c[0] === 'play' && c[1] === vid) && !k3.some((c) => c[0] === 'load'), `${AD && AD.on.steps[0]} · heard=${aH}`);
    await page.screenshot({ path: path.join(SHOTS, '03_classic_stub.png') });
    // כל הסרטונים של "קלאסי" חסומים → "נעימות" בשידור חי; של "רוגע" → המלחין
    await ev(page, (ids) => { window.__ytBlock = {}; ids.forEach((id) => { window.__ytBlock[id] = 'error'; }); }, CL.songs.map((s) => s.id).concat(CA.songs.map((s) => s.id)));
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); T.api('audio').setStation('classic'); T.step(10); });
    const fb = await until(page, () => { const T = window.__TC3D; T.step(2); const a = T.api('audio'), np = a.nowPlaying(), s = T.state().audio; return np && np.source === 'stream' && s.stream.phase === 'play' ? { np, st: a.station(), win: !!document.querySelector('.tc-yt'), ifr: document.querySelectorAll('iframe').length, sm: s.stream, src: s.source } : null; }, 30000);
    ok('"קלאסי" — כל הסרטונים חסומים: "נעימות" בשידור חי (kcm 10), באותה תחנה, בלי חלון ובלי iframe', fb && fb.st === 'classic' && fb.sm.url === CL.fallbackStream && fb.np.fallback && fb.np.sub === 'נעימות' && fb.np.by === LIVE_BY && !fb.win && fb.ifr === 0 && fb.src.ytGone.includes('classic'), JSON.stringify(fb && { st: fb.st, url: fb.sm.url, np: fb.np.sub, src: fb.src }));
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(2); });
    await page.waitForTimeout(400);
    const phC = await ev(page, () => ({ name: (document.querySelector('.tcui .rd-hero .rd-name') || {}).textContent, np: (document.querySelector('.tcui .rd-hero .rd-np') || {}).textContent, tag: (document.querySelector('.tcui .rd-hero .rd-tag') || {}).textContent }));
    ok('טלפון, "קלאסי" בגיבוי: "קלאסי · נעימות" ו"בשידור חי מקול חי מיוזיק"', phC.name === 'קלאסי' && /נעימות/.test(phC.np) && phC.np.includes(LIVE_BY), JSON.stringify(phC));
    await page.screenshot({ path: path.join(SHOTS, '04_classic_fallback_stream.png') });
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
    const nNew = (await ytCalls(page)).filter((c) => c[0] === 'new').length;
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); T.api('audio').setStation('classic'); T.step(10); });
    const again = await until(page, () => { const T = window.__TC3D; T.step(2); const np = T.api('audio').nowPlaying(); return np && np.source === 'stream' && T.state().audio.stream.phase === 'play' ? np : null; }, 5000);
    ok('"קלאסי" — בחירה חוזרת באותו ביקור: ישר ל"נעימות", בלי נגן יוטיוב חדש', again && (await ytCalls(page)).filter((c) => c[0] === 'new').length === nNew, JSON.stringify(again).slice(0, 100));
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('calm'); T.step(10); });
    const fc = await until(page, () => { const T = window.__TC3D; T.step(2); const np = T.api('audio').nowPlaying(), s = T.state().audio; return np && np.source === 'composer' ? { np, src: s.source, win: !!document.querySelector('.tc-yt') } : null; }, 30000);
    ok('"רוגע" — כל הסרטונים חסומים: המלחין (klasi), בלי חלון', fc && fc.src.composer === 'classic' && fc.np.fallback && !fc.win, JSON.stringify(fc && fc.src));
    const re = realErrors(errors);
    ok('יוטיוב מדומה: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 3) השידור לא עולה (מדומה) — בשקט ל"שמחה", בלי ניסיון חוזר; "קלאסי" בלי יוטיוב ובלי שידור — המלחין =====
  if (want(3)) {
    const { page, errors } = await open('?test&seed=3&rec=all&stream=fail&yt=1', { yt: 'block' });
    await page.mouse.click(640, 360);                             // unlock — הקשר השמע (המלחין)
    const s0 = await mark(page);
    const t0 = Date.now();
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kids'); T.step(4); });
    const ld = await A(page);
    const fb = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio; return s.source.kind === 'composer' ? s : null; }, 14000);
    const dt = Date.now() - t0;
    ok('השידור לא עלה: אחרי ~8 שנ׳ — "שמחה" (המלחין), באותה תחנה', ld.stream.phase === 'load' && fb && fb.station === 'kids' && fb.source.composer === 'simcha' && fb.source.dead.includes(URL_OF.kids) && dt >= 7000 && dt < 13000, `${ld.stream.phase} → ${fb && fb.source.kind} אחרי ${dt} מ"ש`);
    const mus = await until(page, () => { const T = window.__TC3D; T.step(2); const s = T.state().audio; return s.radio && s.radio.chunks > 0 && (s.level.radio ?? s.level.music) > -60 ? s : null; }, 15000);
    const np = await ev(page, () => window.__TC3D.api('audio').nowPlaying());
    ok('"שמחה" מתנגנת (הקשר שמע), nowPlaying — התחנה שנבחרה, fallback', !!mus && np.station === 'kids' && np.source === 'composer' && np.fallback, mus ? `${mus.level.music} dB · ${JSON.stringify(np)}` : '');
    await until(page, () => { const T = window.__TC3D; T.step(2); return T.events(300).some((e) => e.type === 'radio:ticker' && e.payload.kind === 'song'); }, 20000);
    const E = await since(page, s0);
    const toasts = await ev(page, () => [...document.querySelectorAll('.tcui .toast')].map((t) => t.textContent).join(' | '));
    ok('בשקט: בלי טוסט; radio:source → composer', !toasts && E.some((e) => e.type === 'radio:source' && e.p.station === 'kids' && e.p.source === 'composer'), toasts);
    const tk = E.filter((e) => e.type === 'radio:ticker' && e.p.kind === 'song').map((e) => e.p.text);
    ok('הטקסט הרץ — בשם התחנה שנבחרה ("שירים שילדים אוהבים 95.8 · …")', tk.some((t) => t.startsWith('שירים שילדים אוהבים 95.8 · ')), tk.slice(-1)[0]);
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(2); });
    await page.waitForTimeout(400);
    const ph = await ev(page, () => ({ name: (document.querySelector('.tcui .rd-hero .rd-name') || {}).textContent, tag: (document.querySelector('.tcui .rd-hero .rd-tag') || {}).textContent }));
    ok('טלפון: "שירים שילדים אוהבים" — "השידור לא זמין כאן — המוזיקה של טורבו סיטי במקומו"', ph.name === NAME.kids && /השידור לא זמין כאן/.test(ph.tag), JSON.stringify(ph));
    await page.screenshot({ path: path.join(SHOTS, '05_kids_fallback_composer.png') });
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
    // בלי ניסיון חוזר באותו ביקור
    const p0 = (await A(page)).stream.plays;
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); T.api('audio').setStation('kids'); T.step(4); });
    const again = await A(page);
    ok('בחירה חוזרת: ישר ל"שמחה", בלי ניסיון חדש של השידור', again.src.kind === 'composer' && again.stream.plays === p0 && again.stream.phase === 'off', `${again.src.kind} · plays ${p0} → ${again.stream.plays}`);
    // "קלאסי": יוטיוב חסום (רשת) + "נעימות" לא עולה → המלחין (klasi)
    const s1 = await mark(page);
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('classic'); T.step(10); });
    const cf = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio; return s.source.kind === 'composer' ? s : null; }, 45000);
    const E1 = await since(page, s1);
    ok('"קלאסי": יוטיוב לא עולה → "נעימות" לא עולה → המלחין התזמורתי', cf && cf.station === 'classic' && cf.source.composer === 'classic' && cf.source.ytApiDead && cf.source.dead.includes('https://live.kcm.fm/10/hls.m3u8') && E1.some((e) => e.type === 'radio:source' && e.p.source === 'stream'), JSON.stringify(cf && cf.source));
    const mus2 = await until(page, () => { const T = window.__TC3D; T.step(2); const s = T.state().audio; return s.radio && s.radio.chunks > 0 && (s.level.radio ?? s.level.music) > -60 ? (s.level.radio ?? s.level.music) : null; }, 15000);
    ok('"קלאסי" בגיבוי: המוזיקה של המלחין נשמעת', mus2 !== null, String(mus2));
    // המבזק בגיבוי — duck עמוק במלחין
    await page.waitForTimeout(1500);
    await stepUntil(page, SETTLE, 6 * 60 * 60, 30, 2);
    await page.waitForTimeout(1500);
    const level = async () => { let sum = 0; for (let i = 0; i < 5; i++) { await page.waitForTimeout(300); sum += await ev(page, () => { window.__TC3D.step(1); const L = window.__TC3D.state().audio.level; return L.radio ?? L.music; }); } return Math.round(sum / 5 * 10) / 10; };
    const lv0 = await level();
    await ev(page, () => window.__TC3D.emit('race:finished', { place: 2 }));
    const fo = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 600, 6, 40);
    await page.waitForTimeout(800);
    const lv1 = await level();
    ok('המלחין בגיבוי: מבזק — duck עמוק (ממוצע של 5 מדידות)', fo && lv1 < lv0 - 6, `${lv0} → ${lv1} dB`);
    const re = realErrors(errors);
    ok('בלי שידור: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 4) hls.js אמיתי מול שרת HLS מדומה =====
  if (want(4)) {
    if (!makeAac()) skip('hls.js מול שרת מדומה', 'אין ffmpeg לייצור קטעי AAC');
    else {
      // hls.js בכוח (‎&hls=js‎)
      const log = [];
      const { page, errors, kcm, hlsJs } = await open('?test&seed=3&rec=all&stream=1&hls=js', { kcm: 'mock', log });
      await ev(page, () => { const T = window.__TC3D; T.step(20); });
      await page.waitForTimeout(1500);
      const pre = hlsJs.length;
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kids'); T.step(4); });
      const pl = await until(page, () => { const T = window.__TC3D; T.step(1); const el = document.querySelector('audio.tc-stream'), s = T.state().audio.stream; return el && s.phase === 'play' && el.currentTime > 0.5 ? { t: el.currentTime, vol: el.volume, s } : null; }, 15000);
      await page.waitForTimeout(2000);
      const t2 = await ev(page, () => { const el = document.querySelector('audio.tc-stream'); return el ? el.currentTime : -1; });
      ok('hls.js (שרת מדומה): ה-<audio> מתנגן — currentTime עולה', pl && pl.s.how === 'hls.js' && pl.s.hls && t2 > pl.t + 1, pl ? `${pl.t.toFixed(2)} → ${t2.toFixed(2)} · ${pl.s.how}` : JSON.stringify((await A(page)).stream));
      ok('hls.js נטען רק בבחירת התחנה (קובץ נפרד), לא בעלייה', pre === 0 && hlsJs.length === 1, `לפני: ${pre} · אחרי: ${hlsJs.length}`);
      ok('הבקשות: master → media (lsid) → קטעי AAC', log.some((u) => u === '/69/hls.m3u8') && log.some((u) => /lsid=1/.test(u)) && log.some((u) => /\.aac$/.test(u)), log.slice(0, 5).join(' '));
      await stepUntil(page, SETTLE, 6 * 60 * 60, 30, 2);
      const v0 = await ev(page, () => (document.querySelector('audio.tc-stream') || {}).volume);
      await ev(page, () => window.__TC3D.emit('race:finished', { place: 1 }));
      const fo = await stepUntil(page, 'fl && fl.active && fl.kind === "news"', 120, 6, 30);
      await page.waitForTimeout(500);
      const vF = await ev(page, () => (document.querySelector('audio.tc-stream') || {}).volume);
      await stepUntil(page, 'fl && !fl.active', 3000, 30, 5);
      await stepUntil(page, 'sm.duck === 1', 240, 10, 100); await page.waitForTimeout(1100);   // עולה לאט (0.9 שנ׳)
      const vA = await ev(page, () => (document.querySelector('audio.tc-stream') || {}).volume);
      ok('hls.js: duck במבזק — העוצמה של ה-<audio> יורדת ל-0.28, ואחריו חוזרת', fo && v0 > 0.05 && near(vF, v0 * 0.28, 0.02) && near(vA, v0, 0.01), `${v0 && v0.toFixed(3)} → ${vF && vF.toFixed(3)} → ${vA && vA.toFixed(3)}`);
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(4); });
      const n0 = kcm.length;
      await page.waitForTimeout(6000);
      const gone = await ev(page, () => ({ el: !!document.querySelector('audio.tc-stream'), s: window.__TC3D.state().audio.stream }));
      ok('יציאה מהתחנה: ה-<audio> הוסר, ואין עוד הורדות (6 שנ׳)', !gone.el && gone.s.phase === 'off' && kcm.length === n0, `el=${gone.el} · בקשות אחרי: ${kcm.length - n0}`);
      const re = realErrors(errors);
      ok('hls.js מדומה: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
      await page.close();
      // ישיר (canPlayType) → אם נכשל — hls.js; ובפעם הבאה ישר hls.js
      {
        const { page, errors } = await open('?test&seed=3&stream=1', { kcm: 'mock', log: [] });
        const native = await ev(page, () => document.createElement('audio').canPlayType('application/vnd.apple.mpegurl'));
        await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('english'); T.step(4); });
        const pl2 = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio.stream; return s.phase === 'play' && s.time > 0.5 ? s : null; }, 20000);
        const lg = pl2 ? pl2.log.map((x) => x.k).join(',') : '';
        ok(`הנגינה הישירה (canPlayType: "${native}"): ${native ? 'ניסיון ישיר, ואם נכשל — hls.js' : 'אין — hls.js'}; השידור מתנגן`, pl2 && (native ? /^native/.test(lg) : /^hls\.js/.test(lg)), pl2 ? `${pl2.how} · ${lg}` : JSON.stringify(await A(page).then((x) => ({ sm: x.stream, src: x.src }))).slice(0, 600));
        if (pl2 && pl2.how === 'hls.js' && native) {
          await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('electronic'); T.step(4); });
          const pl3 = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio.stream; return s.phase === 'play' ? s : null; }, 15000);
          ok('הנגינה הישירה נכשלה (שגיאה / נתקעה 4 שנ׳) — hls.js; והתחנה הבאה ישר ב-hls.js', pl3 && ((k) => k.slice(k.lastIndexOf('playing', k.length - 2) + 1))(pl3.log.map((x) => x.k)).join() === 'hls.js,playing', pl3 && pl3.log.map((x) => x.k).join(','));
        }
        const re2 = realErrors(errors);
        ok('ישיר / hls.js: אין שגיאות בקונסול', re2.length === 0, re2.slice(0, 3).join(' | '));
        await page.close();
      }
      // השידור חסום ברשת (hls.js) → המלחין
      {
        const { page, errors } = await open('?test&seed=3&stream=1&hls=js', { kcm: 'block' });
        const t0 = Date.now();
        await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('electronic'); T.step(4); });
        const fb = await until(page, () => { const T = window.__TC3D; T.step(1); const s = T.state().audio; return s.source.kind === 'composer' ? s : null; }, 15000);
        ok('שידור חסום (רשת) — בשקט ל"שמחה", תוך ≤ 8 שנ׳', fb && fb.source.composer === 'simcha' && Date.now() - t0 < 10000 && !(await ev(page, () => !!document.querySelector('audio.tc-stream'))), `${fb && fb.stream.failed} · ${Date.now() - t0} מ"ש`);
        const re3 = realErrors(errors);
        ok('שידור חסום: אין שגיאות בקונסול (חוץ מ"נכשלה הורדה")', re3.length === 0, re3.slice(0, 3).join(' | '));
        await page.close();
      }
    }
  }

  // ===== 5) השידור האמיתי של קול חי מיוזיק =====
  if (want(5)) {
    const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || '';
    const net = await chromium.launch({ headless: !argv.includes('--headed'), args: ARGS, proxy: proxy ? { server: proxy, bypass: '127.0.0.1,localhost' } : undefined });
    for (const q of ['', '&hls=js']) {
      const name = `השידור האמיתי (live.kcm.fm/69)${q ? ' — hls.js' : ' — ברירת המחדל (ישיר → hls.js)'}`;
      const { page, errors, kcm } = await open('?test&seed=3&stream=1' + q, null, net);
      const failed = [];
      page.on('requestfailed', (r) => { if (KCM_RE.test(r.url())) failed.push(r.url() + ' ' + ((r.failure() || {}).errorText || '')); });
      await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kids'); T.step(4); });
      const pl = await until(page, () => { const T = window.__TC3D; T.step(1); const el = document.querySelector('audio.tc-stream'), s = T.state().audio.stream; return el && s.phase === 'play' && el.currentTime > 0.5 ? { t: el.currentTime, s } : null; }, 25000);
      if (pl) {
        await page.waitForTimeout(3000);
        const t2 = await ev(page, () => { const el = document.querySelector('audio.tc-stream'); return el ? el.currentTime : -1; });
        ok(name + ': ה-<audio> מתנגן (currentTime עולה)', t2 > pl.t + 2, `${pl.t.toFixed(1)} → ${t2.toFixed(1)} שנ׳ · ${pl.s.how} · עלה תוך ${(pl.s.log.find((x) => x.k === 'playing') || {}).x}`);
        await page.screenshot({ path: path.join(SHOTS, `06_real_stream${q ? '_hlsjs' : ''}.png`) });
      } else {
        const s = (await A(page)).stream;
        if (!kcm.length || failed.length) skip(name, `הרשת לא מאפשרת (${failed[0] || 'אין בקשות'}) · ${s.failed}`);
        else ok(name + ': ה-<audio> מתנגן (currentTime עולה)', false, JSON.stringify(s).slice(0, 200));
      }
      const re = realErrors(errors);
      ok(name + ': אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
      await page.close();
    }
    await net.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const failedR = results.filter((r) => !r.pass);
console.log(`\n${results.length - failedR.length}/${results.length} עברו${failedR.length ? ' — נכשלו: ' + failedR.map((r) => r.name).join(' · ') : ''}`);
if (notes.length) console.log('לא נבדקו: ' + notes.join(' · '));
console.log('צילומים: ' + SHOTS);
process.exit(failedR.length ? 1 : 0);

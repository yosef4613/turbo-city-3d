#!/usr/bin/env node
// ההופעה של פרחי שמיים ב-m29: שלושת מקורות המוזיקה, הזוויות, הזיקוקים על השיא, דילוג ב-F, ושמירה וטעינה באמצע.
// שימוש: node tests/missions/pirchei.mjs [--dist=…] [--part=shots|music|skip|save|all] [--q=low] [--size=1280x720] [--at=3,12,…]  (--part=shots מצלם אל --out)
// בלי רשת אמיתית: יוטיוב מדומה (route) או חסום.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const PART = opt('part', 'all'), OUT = path.resolve(opt('out', '/tmp/pirchei')), [W, H] = opt('size', '1280x720').split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const srv = await serve(path.resolve(opt('dist', process.env.TC3D_DIST || path.join(ROOT, 'dist'))), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const YT = /youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|youtu\.be/;
// נגן מדומה: כמו YT.Player, עם זמן שרץ. __yt.bad — סרטונים חסומים
const STUB = `(function(){var Y=window.__yt={calls:[],p:null,bad:window.__ytBad||[]};function P(el,o){var s=this;s.o=o;s.vid=o.videoId;s.pos=0;s.at=0;s.on=false;var f=document.createElement('iframe');f.src='about:blank';el.parentNode.replaceChild(f,el);s.f=f;Y.p=s;Y.calls.push(['new',s.vid]);setTimeout(function(){if(!s.dead)o.events.onReady({target:s})},40)}
P.prototype={_s:function(x){var s=this;setTimeout(function(){if(!s.dead)s.o.events.onStateChange({data:x})},15)},_run:function(v){if(this.on)this.pos+=(Date.now()-this.at)/1000;this.on=v;this.at=Date.now()},
playVideo:function(){var s=this;Y.calls.push(['play',s.vid]);if(Y.bad.indexOf(s.vid)>=0){setTimeout(function(){if(!s.dead)s.o.events.onError({data:150})},20);return}s._run(true);s._s(1)},pauseVideo:function(){Y.calls.push(['pause',this.vid]);this._run(false);this._s(2)},stopVideo:function(){this._run(false);this._s(5)},
loadVideoById:function(a){this.vid=a.videoId;this.pos=a.startSeconds||0;this.on=false;Y.calls.push(['load',this.vid]);this.playVideo()},cueVideoById:function(a){this.vid=a.videoId},seekTo:function(t){this.pos=t;this.at=Date.now();Y.calls.push(['seek',t])},getCurrentTime:function(){return this.pos+(this.on?(Date.now()-this.at)/1000:0)},
setVolume:function(v){this.vol=v;Y.calls.push(['vol',v])},mute:function(){this.muted=true;Y.calls.push(['mute'])},unMute:function(){this.muted=false;Y.calls.push(['unMute'])},setPlaybackQuality:function(){},destroy:function(){this.dead=true;Y.calls.push(['destroy']);this.f.remove()}};
window.YT={Player:P,loading:1,loaded:1};setTimeout(function(){window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady()},20)})();`;

// חסימות: 'block' — הבקשות נכשלות · 'html' — הסינון מחזיר דף חסימה במקום ה-API · 'page' — ה-API עולה, ובמסגרת נטען דף חסימה (onReady לא מגיע)
// 'hang' — הבקשה לא נענית · 'stuck' — הנגן עולה והשיר לא מתחיל · 'embed' — כל הסרטונים אסורים להטמעה
const PAGE = '<!doctype html><title>blocked</title><body style="background:#c00;color:#fff;font:40px sans-serif">האתר חסום';
const BAD = { block: 1, html: 1, page: 1, hang: 1, stuck: 1, embed: 1 };
const VARIANT = { page: STUB.replace("f.src='about:blank'", "f.src='https://www.youtube.com/embed/x'").replace("setTimeout(function(){if(!s.dead)o.events.onReady({target:s})},40)", ''), stuck: STUB.replace('s._run(true);s._s(1)', 's._s(3)') };
async function open(params, yt, size = { width: W, height: H }) {
  const page = await browser.newPage({ viewport: size }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /במה|נכבתה/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  if (yt) await page.route(YT, (r) => {
    const api = /iframe_api/.test(r.request().url()), js = (body) => r.fulfill({ status: 200, contentType: 'text/javascript', body }), html = () => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE });
    if (yt === 'block') return r.abort('blockedbyclient'); if (yt === 'html') return html(); if (yt === 'hang') return undefined;
    return api ? js(VARIANT[yt] || STUB) : yt === 'page' ? html() : r.abort('blockedbyclient');
  });
  if (yt === 'embed') await page.addInitScript(() => { window.__ytBad = { indexOf: () => 0 }; });
  if (Array.isArray(yt)) await page.addInitScript((b) => { window.__ytBad = b; }, yt);
  await page.goto(srv.url + '?test&nosave&rstill' + params);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const ev = (f, a) => page.evaluate(f, a);
  const q = opt('q', 'low'); await ev((q) => { window.__TC3D.settings.set('quality', q); window.__run = (n) => { for (let i = 0; i < n; i += 10) window.__TC3D.simOnly(10); }; window.__show = () => window.__TC3D.api('missions').festival ? window.__TC3D.api('missions').festival() : null; }, q);
  return { page, ev, errors };
}
// מתחילים בשלב ההופעה, עומדים ליד מנשה, ומגיעים עד תחילת הנאומים (phase speech)
async function toSpeech(h) {
  return h.ev(async () => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    if (P.vehicle()) P.exit(true);
    P.teleport(1950, 1700, 0); M.start('m29', { force: true, cut: true, from: 2 }); window.__run(30);
    for (let i = 0; i < 400; i++) { const a = M.active(); if (a && a.target && !P.vehicle() && i % 20 === 0) P.teleport(a.target.x, a.target.z, 0); window.__run(10); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 10)); const s = window.__show(); if (s && s.stage === 'speech') return true; }
    return JSON.stringify([M.active(), window.__show()]);
  });
}
// מדלגים על שורות הנאום עד שהשיר מתחיל
const toSong = (h) => h.ev(async () => { const T = window.__TC3D; for (let i = 0; i < 200; i++) { const s = window.__show(); if (s && s.on) return s; T.input.tap('action'); window.__run(20); await new Promise((r) => setTimeout(r, 10)); } return window.__show(); });

try {
  if (PART === 'shots' || PART === 'all') {
    const q = opt('q', 'low'), h = await open(opt('extra', ''));
    ok('הנאומים מתחילים', (await toSpeech(h)) === true);
    const s0 = await toSong(h); ok('ההופעה מתחילה', s0 && s0.on, JSON.stringify(s0));
    for (const at of opt('at', '3,12,21,30,41,49,58,64,70,74,78,82').split(',').map(Number)) {
      const s = await h.ev((t) => { const T = window.__TC3D; for (let i = 0; i < 9000; i += 2) { const q2 = window.__show(); if (!q2 || q2.stage === 'out' || q2.clock >= t) break; T.simOnly(2); } T.step(1); T.render(); return window.__show(); }, at);
      await h.page.screenshot({ path: path.join(OUT, `${q}_${String(at).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 82, timeout: 120000 });
      console.log('   צילום', at, JSON.stringify(s));
    }
    ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | ')); await h.page.close();
  }
  const small = { width: 480, height: 270 }, W8 = (ms) => new Promise((r) => setTimeout(r, ms));
  if (PART === 'music' || PART === 'all') {
    // ארבעה מצבים: יוטיוב עובד · השיר הראשון חסום · יוטיוב חסום לגמרי · יש קובץ של המקהלה
    const wav = (() => { const n = 8000 * 4, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(i / 3)), 44 + i * 2); return b; })();
    const one = async (name, yt, file, want) => {
      const h = await (async () => { if (!file) return open('&yt=1', yt, { width: 1280, height: 720 }); const o0 = browser.newPage.bind(browser); browser.newPage = async (x) => { const p = await o0(x); await p.route(/data\/manifest\.json/, async (r) => { const q = await r.fetch(), j = await q.json(); j.files.push('radio/choir_show.bin'); await r.fulfill({ json: j }); }); await p.route(/choir_show\.bin/, (r) => r.fulfill({ body: wav, contentType: 'application/octet-stream' })); return p; }; const x = await open('&yt=1', yt, { width: 1280, height: 720 }); browser.newPage = o0; return x; })();
      await h.page.mouse.click(5, 300); await h.ev(() => window.__TC3D.api('audio').unlock && window.__TC3D.api('audio').unlock());
      if ((await toSpeech(h)) !== true) { ok(name + ': הגענו לנאומים', false); return; }
      for (let i = 0; i < 40 && ['loading', 'idle'].includes(await h.ev(() => window.__TC3D.api('audio').showPlayer().state)) && !file; i++) await W8(250); // עד שהבדיקה המושתקת נגמרת (מחשב עמוס)
      if (file) await W8(1500);
      const mid = await h.ev(() => { const r = window.__TC3D.api('audio').showPlayer(), Y = window.__yt; return { st: r.state, rect: r.rect(), muted: Y && Y.p ? Y.p.muted : null, vol: Y && Y.p ? Y.p.vol : null, song: r.song && r.song.id }; });
      const s = await toSong(h); await W8(700);
      const pl = await h.ev(() => { const Y = window.__yt, e = document.querySelector('.tc-show-box'), r = e && e.getBoundingClientRect(), top = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); window.__run(30); return { src: window.__show().src, title: window.__show().title, muted: Y && Y.p && !Y.p.dead ? Y.p.muted : null, vol: Y && Y.p ? Y.p.vol : null, w: r ? r.width : 0, h: r ? r.height : 0, on: !!r && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && getComputedStyle(e).visibility === 'visible', covered: top ? !(top.closest && top.closest('.tc-show')) : null }; });
      ok(`${name}: המקור — ${want}`, s && pl.src === want, JSON.stringify(mid) + ' → ' + JSON.stringify(pl));
      if (want === 'yt') { ok(`${name}: בזמן הבדיקה הנגן גלוי ומושתק`, mid.st === 'ready' && mid.rect && mid.rect.w === 200 && mid.rect.h === 200 && mid.muted, ''); ok(`${name}: בהופעה הנגן נשמע, גלוי ולא מכוסה, לפחות 200×200`, pl.muted === false && pl.vol > 0 && pl.on && pl.w === 200 && pl.h === 200 && !pl.covered); await h.ev(() => { window.__TC3D.step(1); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, 'yt.jpg'), type: 'jpeg', quality: 80 }); }
      if (want === 'yt' && yt === 'stub') {
        // הפסקה עוצרת את השיר, והמשך מנגן אותו מאותה נקודה; נעצר באמצע — המנגינה המקורית ממשיכה
        const pz = await h.ev(async () => { const Y = window.__yt, A = window.__TC3D.api('audio').showPlayer(); A.env(true); await new Promise((r) => setTimeout(r, 60)); const a = Y.p.on, t = Y.p.pos; A.env(false); await new Promise((r) => setTimeout(r, 60)); return { a, b: Y.p.on, same: Math.abs(Y.p.pos - t) < 0.05 }; });
        ok(`${name}: הפסקה והמשך`, !pz.a && pz.b && pz.same, JSON.stringify(pz));
        const br = await h.ev(async () => { window.__yt.p.o.events.onError({ data: 150 }); await new Promise((r) => setTimeout(r, 50)); window.__run(10); return { ...window.__show(), win: !!document.querySelector('.tc-show') }; });
        ok(`${name}: נתקע באמצע → המנגינה המקורית, מתחילת חלק`, br.src === 'synth' && !br.win && br.on, JSON.stringify([br.src, br.clock]));
      }
      if (want !== 'yt') ok(`${name}: אין חלון של יוטיוב`, !pl.w);
      // סוף: הכול נסגר
      const end = await h.ev(async () => { const T = window.__TC3D; for (let i = 0; i < 40 && window.__show() && window.__show().stage !== 'out' && T.api('missions').active(); i++) { T.input.tap('action'); window.__run(30); } window.__run(400); await new Promise((r) => setTimeout(r, 80)); return { m: T.api('missions').active(), on: window.__show() && window.__show().on, win: !!document.querySelector('.tc-show'), card: !!document.querySelector('.tc-show-card'), ctl: T.api('player').controlEnabled(), dead: window.__yt && window.__yt.p ? window.__yt.p.dead : null }; });
      ok(`${name}: בסוף הכול משתחרר`, !end.m && !end.on && !end.win && !end.card && end.ctl && end.dead !== false, JSON.stringify(end));
      const er = h.errors.filter((e) => !/Failed to load|ERR_/.test(e)); ok(`${name}: בלי שגיאות`, !er.length, er.slice(0, 3).join(' | ')); await h.page.close();
    };
    await one('יוטיוב', 'stub', false, 'yt'); await one('השיר הראשון חסום', ['_eX_k4H5WHo'], false, 'yt'); await one('יוטיוב חסום', 'block', false, 'synth'); await one('קובץ של המקהלה', 'stub', true, 'file');
  }
  if (PART === 'blocked' || PART === 'all') {
    // כל סוג חסימה, ב-m29 ובהופעה השבועית: החלון לא נראה (חוץ מנגן שכן עלה), נעלם עד ~4 שנ', ומתחיל מקור אחד בלבד
    const watch = (h) => h.ev(() => { window.__w = { seen: 0, t0: 0, dead: 0 }; window.__wi = setInterval(() => { const e = document.querySelector('.tc-show'), w = window.__w, st = window.__TC3D.api('audio').showPlayer().state, n = performance.now(); if (st === 'loading' && !w.t0) w.t0 = n; if ((st === 'failed' || st === 'idle') && w.t0 && !w.dead) w.dead = n; if (e && getComputedStyle(e).visibility === 'visible') w.seen = Math.max(w.seen, n - (w.s0 = w.s0 || n)); }, 30); });
    const sound = (h) => h.ev(async () => { const A = window.__TC3D.api('audio'), a = A.bufferTime('fest-choir'); let db = -200; for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 80)); db = Math.max(db, window.__TC3D.state().audio.level.music); } const b = A.bufferTime('fest-choir'), Y = window.__yt; return { synth: b > a, db: Math.round(db), ctx: A.ctxState(), yt: !!(Y && Y.p && !Y.p.dead && Y.p.on), win: !!document.querySelector('.tc-show'), frames: [...document.querySelectorAll('iframe')].length, w: window.__w }; });
    const okay = (n, want, s, q, max) => { const ms = q.w.dead - q.w.t0; ok(`${n}: המנגינה המקורית לבדה, בלי חלון`, s && s.src === want && q.synth && q.db > -50 && !q.yt && !q.win && !q.frames, JSON.stringify([s && s.src, q.synth, q.db + 'dB', q.ctx, q.yt, q.win])); ok(`${n}: ויתור תוך ${Math.round(ms)} מ"ש, החלון נראה ${Math.round(q.w.seen)} מ"ש`, (q.w.dead > 0 || !q.w.t0) && ms < 4800 && q.w.seen <= max); };
    const start = async (yt) => { const h = await open('&yt=1', yt, { width: 640, height: 360 }); await h.page.mouse.click(5, 200); await h.ev(async () => { const A = window.__TC3D.api('audio'); A.unlock(); for (let i = 0; i < 40 && A.ctxState() !== 'running'; i++) await new Promise((r) => setTimeout(r, 50)); }); await watch(h); return h; };
    const MAX = { stuck: 4600, embed: 900 };
    const one = async (yt) => {
      const h = await start(yt); await toSpeech(h);
      for (let i = 0; i < 30 && (await h.ev(() => window.__TC3D.api('audio').showPlayer().state)) !== 'failed'; i++) await W8(200);
      await h.ev(async () => { const C = Date.now(); while (Date.now() - C < 9000 && !window.__choirOk) { window.__TC3D.simOnly(1); await new Promise((r) => setTimeout(r, 300)); window.__choirOk = Date.now() - C > 5000; } }); // המקהלה מתרנדרת ברקע
      const s = await toSong(h); await h.ev(async () => { const A = window.__TC3D.api('audio'); for (let i = 0; i < 200 && !(A.bufferTime('fest-choir') > 0); i++) { window.__TC3D.simOnly(6); await new Promise((r) => setTimeout(r, 100)); } }); okay('m29, ' + yt, 'synth', s, await sound(h), MAX[yt] || 0);
      await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); M.abort(); window.__run(120); M._doneForTest(['m29', 'm30']); T.api('player').teleport(1950, 1703, 0); T.api('core').setTime(20.3, 5); window.__TC3D.api('audio').showPlayer().stop(); window.__w.t0 = window.__w.dead = window.__w.seen = window.__w.s0 = 0; });
      const w = await h.ev(async () => { for (let i = 0; i < 700; i++) { window.__TC3D.simOnly(2); await new Promise((r) => setTimeout(r, 25)); const s = window.__show(); if (s && s.on) return s; } return null; });
      okay('שבועית, ' + yt, 'synth', w, await sound(h), MAX[yt] || 0);
      const er = h.errors.filter((e) => !/Failed to load|ERR_|Unexpected token '<'/.test(e)); ok(yt + ': בלי שגיאות', !er.length, er.slice(0, 2).join(' | ')); await h.page.close();
    };
    const L = opt('modes', Object.keys(BAD).join()).split(','); while (L.length) await Promise.all(L.splice(0, 2).map(one));
  }
  if (PART === 'rehearsal' || PART === 'all') {
    // החזרה באולפן לא נוגעת ביוטיוב בכלל: רק הקול המקורי, גם כשיוטיוב חסום
    const h = await open('&yt=1&rq=low', 'page', { width: 640, height: 360 }); let req = 0; h.page.on('request', (r) => { if (YT.test(r.url())) req++; });
    await h.page.mouse.click(5, 200); await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); T.api('audio').unlock(); T.api('core').setTime(12, 2); if (M.active()) M.abort(); if (P.vehicle()) P.exit(true); M.start('ss_rehearsal', { force: true, from: 1 }); T.step(30); });
    const r = await h.ev(async () => {
      const T = window.__TC3D, M = T.api('missions'), RM = T.api('city').rooms(), P = T.api('player'), A = T.api('audio');
      for (let i = 0; i < 900; i++) {
        await new Promise((q) => setTimeout(q, 8)); const t = A.bufferTime('pir-reh'); if (t > 0) { let db = -200; for (let k = 0; k < 12; k++) { T.step(2); await new Promise((q) => setTimeout(q, 80)); db = Math.max(db, window.__TC3D.state().audio.level.music); } return { t, db: Math.round(db), win: !!document.querySelector('.tc-show, .tc-yt:not(.hidden)') }; }
        const q = M._room(); if (!q) { M.trigger('skip'); T.step(20); continue; }
        if (!q.in) { const d = RM.door(q.room, q.door); if (d && RM.state() === 'out') { if (Math.hypot(P.position().x - d.x, P.position().z - d.z) > 2) { P.teleport(d.x, d.z, 0); T.step(10); } RM.enter('radio', {}); } T.step(20); continue; }
        if (q.ask) { M.trigger('choose', 'solo'); T.step(20); continue; }
        if (q.speaking) { M.trigger('skip'); M.trigger('interact'); T.step(20); continue; }
        if (!q.busy) { const a = q.ids[0] && RM.actions().find((x) => x.id === q.ids[0]); if (a) { RM.walkTo(a.x, a.z, 0, a.storey); T.step(6); RM.run(a.id); } } T.step(10);
      } return null;
    });
    ok('חזרה: הקול המקורי, בלי שום פנייה ליוטיוב ובלי חלון', r && r.db > -50 && !r.win && !req, JSON.stringify([r, req])); await h.page.close();
  }
  if (PART === 'skip' || PART === 'all') {
    const h = await open('', null, small);
    for (const [at, inFire] of [[0.1], [9], [40], [60], [71.5], [1, 1], [14, 1], [28, 1]]) {
      if ((await toSpeech(h)) !== true) { ok('הגענו לנאומים', false); break; }
      await toSong(h);
      const r = await h.ev(async ([at, f]) => {
        const T = window.__TC3D, to = (t) => { for (let i = 0; i < 9000 && window.__show().clock < t; i += 5) T.simOnly(5); };
        if (f) { T.input.tap('action'); window.__run(5); if (window.__show().stage !== 'fire') return { bad: window.__show() }; const t0 = window.__show().clock; to(t0 + at); T.input.tap('action'); window.__run(80); }
        else { to(at); T.input.tap('action'); window.__run(5); const s = window.__show(); if (s.stage !== 'fire') return { bad: s }; window.__run(150); if (!(window.__show().booms > 0)) return { bad: 'אין זיקוקים' }; T.input.tap('action'); window.__run(80); }
        await new Promise((q) => setTimeout(q, 20));
        return { ctl: T.api('player').controlEnabled(), card: !!document.querySelector('.tc-show-card'), active: T.api('missions').active() };
      }, [at, inFire]);
      ok(`F ${inFire ? 'באמצע הזיקוקים' : 'באמצע השיר'}, אחרי ${at} שנ׳`, !r.bad && r.ctl && !r.card && !r.active, JSON.stringify(r)); await h.ev(() => window.__run(300));
    }
    // בלי דילוג: הזיקוקים מתחילים על השיא
    await toSpeech(h); await toSong(h);
    const f = await h.ev(() => { const T = window.__TC3D; let fire = 0, boom = 0; const b0 = window.__show().booms; for (let i = 0; i < 9000; i += 5) { T.simOnly(5); const s = window.__show(); if (!fire && s.stage === 'fire') fire = s.clock; if (!boom && s.booms > b0) boom = s.clock; if (s.stage === 'end' || s.stage === 'out') return { fire, boom, end: s.clock }; } return { fire, boom }; });
    ok('הזיקוק הראשון מתפוצץ על המשפט האחרון של השיר (72.2 ± 0.6), והסוף אחרי כ-108', Math.abs(f.boom - 72.2) < 0.6 && f.end > 100 && f.end < 114, JSON.stringify(f));
    ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | ')); await h.page.close();
  }
  if (PART === 'save' || PART === 'all') {
    const h = await open('', null, small);
    for (const at of [0, 30, 80]) {
      await toSpeech(h); if (at) await toSong(h);
      const r = await h.ev(async (at) => { const T = window.__TC3D, P = T.api('player'); for (let i = 0; i < 9000 && at && window.__show().clock < at; i += 5) T.simOnly(5); await T.save('ps'); await T.load('ps'); window.__run(20); const free = P.controlEnabled(); for (let i = 0; i < 6 && !T.api('missions').active(); i++) { T.input.tap('mission'); window.__run(40); } const a = T.api('missions').active(); return { step: a && a.stepId, ctl: free, on: !!(window.__show() || {}).on, card: !!document.querySelector('.tc-show-card') }; }, at);
      const again = await toSpeech(h), s = await toSong(h);
      ok(`שמירה וטעינה ${at ? 'אחרי ' + at + ' שנ׳ מההופעה' : 'בזמן הנאומים'}`, r.step === 'm29.s3' && r.ctl && !r.on && !r.card && again === true && s && s.on, JSON.stringify([r, again]));
      await h.ev(() => { const T = window.__TC3D; T.api('missions').abort(); window.__run(60); });
    }
    ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | ')); await h.page.close();
  }
  if (PART === 'week' || PART === 'all') {
    // ההופעה החוזרת: כרזות והזמנה לפני m29, יום חמישי בערב אחרי m29, שיר אחר בכל שבוע, לא בימים אחרים ולא ביום, ידיעה למחרת
    const h = await open('&yt=1', 'stub', { width: 1280, height: 720 });
    const go = (day, tod, x = 1950, z = 1703) => h.ev(([d, t, x, z]) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); T.api('core').setTime(t, d); P.teleport(x, z, 0); window.__run(20); }, [day, tod, x, z]);
    const wait = (cond, n = 200) => h.ev(async ([c, n]) => { const f = new Function('s', 'return ' + c); for (let i = 0; i < n; i++) { window.__run(20); await new Promise((r) => setTimeout(r, 15)); const s = window.__show(); if (s && f(s)) return s; } return null; }, [cond, n]);
    const STORY = Array.from({ length: 28 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
    await h.ev((L) => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); M._doneForTest(L); window.__msg = []; const U = T.api('ui'), f = U.phoneMessage; U.phoneMessage = (a, b, c) => { window.__msg.push([a, b]); return f(a, b, c); }; }, STORY.slice(0, 27));
    await go(3, 12); const a = await wait('s.posters.length > 5');
    ok('לפני הפתיחה: כרזות בעיר והזמנה בטלפון', a && a.week.invited && (await h.ev(() => window.__msg.some((m) => /פרחי שמיים בכיכר העיר/.test(m[1])))), a && JSON.stringify(a.posters));
    if (a) { await h.ev((p) => { const T = window.__TC3D; T.api('player').cameraCut({ x: p.x + 2.4, y: 8.4, z: p.z + 3.2, lx: p.x, ly: 7.6, lz: p.z, fov: 50, duration: 99, then: 'hold' }); T.api('player').teleport(p.x + 6, p.z + 6, 0); T.step(6); T.render(); }, a.posters[0]); await h.page.screenshot({ path: path.join(OUT, 'poster.jpg'), type: 'jpeg', quality: 82 }); await h.ev(() => window.__TC3D.api('player').cameraCut(null)); }
    await h.ev(() => { const M = window.__TC3D.api('missions'); M._doneForTest(['m29', 'm30']); });
    for (const [n, d, t] of [['ביום חמישי אחר הצהריים', 5, 17.2], ['ביום אחר', 4, 20.5]]) { await go(d, t); const s = await wait('s.on', 25); ok('אין הופעה ' + n, !s); }
    const titles = [];
    for (const day of [5, 10, 15]) {
      await go(day, 20.3); await h.ev(() => { window.__run(40); }); if (day === 5) { const g = await h.ev(() => window.__TC3D.api('missions').festival().guide); const ar = await h.ev(() => (document.querySelector('.tc-show-arrow') || {}).textContent || ''); ok('סימון וחץ אל הבמה כשמגיעים לכיכר', /הבמה/.test(ar) && g && /הבמה/.test(g.title), JSON.stringify(g)); } const s = await wait('s.on', 260); titles.push(s && s.title);
      ok(`יום חמישי, יום ${day}: ההופעה מתחילה, ומרדכי מנצח`, !!s && s.src === 'yt', s && JSON.stringify([s.src, s.title, s.crowd]));
      if (day === 5) { await h.ev(() => { window.__run(500); window.__TC3D.step(2); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, 'week.jpg'), type: 'jpeg', quality: 82 }); const c = await h.ev(() => window.__TC3D.api('player').controlEnabled()); ok('השחקן חופשי ללכת בזמן ההופעה', c); await h.ev(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(1948.5, 1719.4, -Math.PI / 2); window.__run(60); T.step(2); T.render(); }); await h.page.screenshot({ path: path.join(OUT, 'week_stage.jpg'), type: 'jpeg', quality: 82 }); }
      const e = await wait("!s.on && s.week.ph === 'end'", 420); ok(`יום ${day}: ההופעה נגמרת ולא חוזרת באותו ערב`, !!e && !(await wait('s.on', 20)));
    }
    ok('בכל שבוע שיר אחר', new Set(titles).size === 3, titles.join(' · '));
    await go(16, 10); const nw = await h.ev(async () => { window.__run(60); await new Promise((r) => setTimeout(r, 50)); const T = window.__TC3D; await T.save('wk'); return T.events(200).some((e) => e.type === 'choir:concert'); }); ok('למחרת: ידיעה ב"חדשות טורבו"', nw);
    const er = h.errors.filter((e) => !/Failed to load|ERR_/.test(e)); ok('בלי שגיאות', !er.length, er.slice(0, 3).join(' | ')); await h.page.close();
  }
} catch (e) { console.error(e); fails++; }
await browser.close(); srv.close?.();
console.log(fails ? fails + ' נכשלו' : 'הכול עבר'); process.exit(fails ? 1 : 0);

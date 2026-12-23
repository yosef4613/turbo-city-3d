#!/usr/bin/env node
// בדיקת התחנה "פרחי שמיים" (שירי המקהלה מיוטיוב — src/systems/audio/choir.js): בונה (אלא אם ‎--no-build‎), מגיש את dist, Playwright.
// בלי רשת אמיתית — אף פעם לא פונים ליוטיוב:
// 1) ?test — "נגן שקט": התחנה ברשימה, בחירה → מרדכי פותח (שורה מוקלטת) והשיר "מתנגן"; חלון בפינה (≥200×113); הטלפון →
//    הנגן מעוגן באפליקציית הרדיו (≥200×200, בתוך הטלפון); דלג; יציאה מהרכב עוצרת; מעבר תחנה מסיר את החלון. אפס בקשות ליוטיוב.
// 2) ?test&yt=1 + רשת חסומה ליוטיוב — מסלול הגיבוי: "השיר לא נטען (ייתכן שהסינון חוסם)…", אחרי 2 כישלונות —
//    "לא ניתן לנגן מיוטיוב כאן" וחזרה לתחנה הקודמת; בלי שגיאות לא מטופלות.
// 3) ?test&yt=1 + IFrame API מדומה (route) — המסלול של הנגן האמיתי: iframe בפינה ובטלפון, איכות נמוכה (vq / setPlaybackQuality),
//    ווליום לפי ההגדרות ו"הנמכה" בשיחה, סרטון חסום (onError) → השיר הבא, סוף שיר → מעבר של מרדכי → השיר הבא, ומעבר תחנה → destroy והסרת ה-iframe.
// שימוש: node tests/audio/choir.mjs [--no-build] [--headed]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'choir'));
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const YT_RE = /youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|youtu\.be/;
const CHOIR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/radio/choir.json'), 'utf-8'));
const OPEN = new Set(CHOIR.host.open), BETWEEN = new Set(CHOIR.host.between), INTRO = new Set(CHOIR.songs.map((x) => x.intro).filter(Boolean));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});

/* ה-IFrame API המדומה: אותו ממשק כמו YT.Player (מה ש-choir.js קורא), iframe ריק, ותיעוד של כל קריאה ב-window.__yt */
const STUB = `(function () {
  var Y = window.__yt = { calls: [], players: [] };
  function P(el, o) {
    var self = this; this.o = o; this.vid = o.videoId; this.dead = false;
    var f = document.createElement('iframe'); f.src = 'about:blank'; f.setAttribute('data-stub', '1'); f.width = o.width; f.height = o.height;
    el.parentNode.replaceChild(f, el); this.f = f; Y.players.push(this);
    Y.calls.push(['new', o.videoId, o.playerVars || {}]);
    setTimeout(function () { if (!self.dead) o.events.onReady({ target: self }); }, 40);
  }
  P.prototype._st = function (s, ms) { var self = this; setTimeout(function () { if (!self.dead) self.o.events.onStateChange({ target: self, data: s }); }, ms || 15); };
  P.prototype.playVideo = function () {
    Y.calls.push(['play', this.vid]);
    if (Y.errNext) { Y.errNext = false; var self = this; setTimeout(function () { if (!self.dead) self.o.events.onError({ target: self, data: 150 }); }, 15); return; }
    this._st(3, 10); this._st(1, 30);
  };
  P.prototype.pauseVideo = function () { Y.calls.push(['pause', this.vid]); this._st(2); };
  P.prototype.stopVideo = function () { Y.calls.push(['stop', this.vid]); this._st(5); };
  P.prototype.loadVideoById = function (a) { this.vid = (a && a.videoId) || a; Y.calls.push(['load', this.vid, a && a.suggestedQuality]); this.playVideo(); };
  P.prototype.cueVideoById = function (a) { this.vid = (a && a.videoId) || a; Y.calls.push(['cue', this.vid, a && a.suggestedQuality]); this._st(5); };
  P.prototype.setVolume = function (v) { Y.calls.push(['vol', v]); };
  P.prototype.mute = function () { Y.calls.push(['mute']); };
  P.prototype.unMute = function () { Y.calls.push(['unMute']); };
  P.prototype.setPlaybackQuality = function (q) { Y.calls.push(['q', q]); };
  P.prototype.destroy = function () { Y.calls.push(['destroy', this.vid]); this.dead = true; if (this.f.parentNode) this.f.parentNode.removeChild(this.f); };
  Y.end = function () { var p = Y.players[Y.players.length - 1]; if (p && !p.dead) p._st(0, 5); };
  window.YT = { Player: P, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }, loading: 1, loaded: 1 };
  setTimeout(function () { if (typeof window.onYouTubeIframeAPIReady === 'function') window.onYouTubeIframeAPIReady(); }, 20);
})();`;

async function open(query, route) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [], yt = [], netFail = [];
  page.on('request', (r) => { if (YT_RE.test(r.url())) yt.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (YT_RE.test(r.url())) netFail.push(r.url()); else errors.push('requestfailed: ' + r.url()); });
  if (route === 'block') await page.route(YT_RE, (r) => r.abort('blockedbyclient'));
  if (route === 'stub') {
    await page.route(YT_RE, (r) => (/\/iframe_api/.test(r.request().url())
      ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB })
      : r.abort('blockedbyclient')));
  }
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  await page.waitForTimeout(150);
  return { page, errors, yt, netFail };
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const C = (page) => ev(page, () => window.__TC3D.api('audio').choir());
// דפדפן שנכשל להוריד משאב חסום כותב "Failed to load resource" — זו לא שגיאה של המשחק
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
/* צעדי משחק (הקולות ה"שקטים" נגמרים לפי זמן המשחק), עד שהתנאי מתקיים */
// בין הצעדים — הפסקה קצרה, כדי שהטיימרים של הנגן (setTimeout) ירוצו
async function stepUntil(page, cond, maxSteps = 1800) {
  return ev(page, async ([c, max]) => {
    const T = window.__TC3D, f = new Function('T', 'ch', 'return ' + c);
    for (let i = 0; i < max; i += 30) { T.step(30); await new Promise((r) => setTimeout(r, 20)); const ch = T.api('audio').choir(); if (f(T, ch)) return true; }
    return false;
  }, [cond, maxSteps]);
}
const hostEvents = (page) => ev(page, () => (window.__TC3D.api('audio').choir() || {}).said || []);

try {
  // ===== 1) ?test — נגן שקט, בלי יוטיוב =====
  {
    const { page, errors, yt } = await open('?test&seed=3');
    const st = await ev(page, () => window.__TC3D.api('audio').stations());
    ok('התחנה "פרחי שמיים" ברשימת התחנות', st.some((s) => s.id === 'choir' && s.name === 'פרחי שמיים'), st.map((s) => s.name).join(', '));
    const pre = await ev(page, () => { const T = window.__TC3D; T.step(20); return { mode: T.state().player.mode, choir: T.api('audio').choir(), win: !!document.querySelector('.tc-yt') }; });
    ok('לפני הבחירה: אין נגן ואין חלון', pre.choir === null && !pre.win);
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('choir'); T.step(20); });
    const c1 = await until(page, () => { const c = window.__TC3D.api('audio').choir(); return c && c.title && c.backend ? c : null; }, 5000);
    ok('בחירה: התחנה עלתה עם שיר מהרשימה', c1 && CHOIR.songs.some((s) => s.title === c1.title) && c1.total === CHOIR.songs.length, c1 ? `${c1.title} · ${c1.credit}` : JSON.stringify(await C(page)));
    ok('?test: נגן שקט (לא יוטיוב)', c1 && c1.backend === 'silent', c1 && c1.backend);
    const talked = await stepUntil(page, '!!ch && ch.playing', 2400);
    const host = await hostEvents(page);
    ok('מרדכי פותח בשורה מוקלטת (radio.*) לפני השיר', host.some((k) => OPEN.has(k)), host.join(', '));
    ok('אחרי הפתיח — השיר "מתנגן"', talked, JSON.stringify(await C(page)).slice(0, 200));
    const np = await ev(page, () => window.__TC3D.events(300).filter((e) => e.type === 'radio:nowplaying' && e.payload.station === 'choir').map((e) => e.payload.title));
    ok('radio:nowplaying עם שם השיר', np.length >= 1 && CHOIR.songs.some((s) => s.title === np[np.length - 1]), np.join(' | '));
    const corner = await ev(page, () => { const w = document.querySelector('.tc-yt'), b = w && w.querySelector('.tc-yt-box'); if (!w) return null; const r = w.getBoundingClientRect(), q = b.getBoundingClientRect(); return { vis: getComputedStyle(w).visibility, docked: w.classList.contains('docked'), x: r.left, y: r.top, bottom: innerHeight - r.bottom, pw: q.width, ph: q.height, title: w.querySelector('.tc-yt-t').textContent, btns: [...w.querySelectorAll('button')].map((x) => x.textContent) }; });
    ok('טלפון סגור: חלון קטן בפינה התחתונה, גלוי, ≥200×113', corner && corner.vis === 'visible' && !corner.docked && corner.pw >= 200 && corner.ph >= 113 && corner.x < 80 && corner.bottom > 100, JSON.stringify(corner));
    ok('בחלון: שם השיר, "דלג" ו"כבה"', corner && /♪/.test(corner.title) && corner.btns.some((t) => /דלג/.test(t)) && corner.btns.some((t) => /כבה/.test(t)), corner && corner.btns.join(' / '));
    await page.screenshot({ path: path.join(SHOTS, '01_corner.png') });

    // הטלפון: אפליקציית הרדיו — הנגן מעוגן במקום שלו
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
    await page.waitForTimeout(700);
    await until(page, () => { const w = document.querySelector('.tc-yt'), q = document.querySelector('.tcui .rd-yt'); return w && q && Math.abs(w.getBoundingClientRect().top - q.getBoundingClientRect().top) <= 1 ? true : null; }, 2500);   // הטלפון עוד עולה (מחשב עמוס)
    const ph = await ev(page, () => {
      window.__TC3D.step(1);
      const w = document.querySelector('.tc-yt'), slot = document.querySelector('.tcui .rd-yt'), phone = document.querySelector('.tcui .phone');
      const r = w.getBoundingClientRect(), s = slot && slot.getBoundingClientRect(), p = phone.getBoundingClientRect();
      return { docked: w.classList.contains('docked'), vis: getComputedStyle(w).visibility, w: r.width, h: r.height, slot: s ? [Math.round(s.left), Math.round(s.top), Math.round(s.width), Math.round(s.height)] : null,
        at: [Math.round(r.left), Math.round(r.top)], inPhone: r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1,
        songs: document.querySelectorAll('.tcui .rd-song').length, skip: !!document.querySelector('.tcui .rd-yt-acts .btn'), choir: window.__TC3D.api('audio').choir().docked };
    });
    ok('טלפון: אפליקציית הרדיו שומרת מקום לנגן, והנגן מעוגן מעליו', ph.docked && ph.choir && ph.slot && Math.abs(ph.at[0] - ph.slot[0]) <= 1 && Math.abs(ph.at[1] - ph.slot[1]) <= 1, JSON.stringify(ph));
    ok('טלפון: הנגן ≥200×200, גלוי ובתוך הטלפון', ph.w >= 200 && ph.h >= 200 && ph.vis === 'visible' && ph.inPhone, `${ph.w}×${ph.h}`);
    ok('טלפון: רשימת השירים וכפתור "דלג"', ph.songs === CHOIR.songs.length && ph.skip, `${ph.songs} שירים`);
    await page.screenshot({ path: path.join(SHOTS, '02_phone.png') });
    // גלילה — הנגן נשאר גלוי בראש המסך
    await ev(page, () => { document.querySelector('.tcui .phone .pbody').scrollTop = 400; });
    await page.waitForTimeout(400);
    const sc = await ev(page, () => { const w = document.querySelector('.tc-yt'), b = document.querySelector('.tcui .phone .pbody'); const r = w.getBoundingClientRect(), q = b.getBoundingClientRect(); return { top: Math.round(r.top), body: Math.round(q.top), clip: w.style.clipPath, st: b.scrollTop }; });
    ok('טלפון: בגלילה הנגן נשאר בראש המסך (לא נגלל החוצה)', sc.st > 0 && Math.abs(sc.top - sc.body) <= 2 && (sc.clip === 'none' || sc.clip === ''), JSON.stringify(sc));
    await page.screenshot({ path: path.join(SHOTS, '03_phone_scrolled.png') });
    // דלג (הכפתור בטלפון)
    const t0 = (await C(page)).title;
    await ev(page, () => { document.querySelector('.tcui .rd-yt-acts .btn').click(); });
    const skipped = await until(page, (t) => { window.__TC3D.step(1); const c = window.__TC3D.api('audio').choir(); return c && c.title !== t && c.playing ? c : null; }, 5000, t0);
    ok('"דלג" — השיר הבא מתנגן', !!skipped, skipped ? `${t0} → ${skipped.title}` : '');
    // סגירת הטלפון — חזרה לפינה
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
    await page.waitForTimeout(200);
    const back = await ev(page, () => { const w = document.querySelector('.tc-yt'); return { docked: w.classList.contains('docked'), vis: getComputedStyle(w).visibility, c: window.__TC3D.api('audio').choir().docked }; });
    ok('סגירת הטלפון: הנגן חוזר לחלון בפינה', !back.docked && !back.c && back.vis === 'visible', JSON.stringify(back));
    // שיחה / משימה מדברת → השיר מונמך (אותו מנגנון שמנמיך את הרדיו)
    const dk = await ev(page, () => { const T = window.__TC3D; T.api('audio').say('rivi', 'בדיקה של שיחה בזמן שיר המקהלה.', { kind: 'call' }); T.step(2); return T.api('audio').choir().duck; });
    const undk = await stepUntil(page, '!ch.duck', 900);
    ok('שיחה: השיר מונמך, ואחריה חוזר', dk === true && undk, `duck=${dk}`);
    // יציאה מהרכב — הרדיו נעצר, החלון מוסתר
    await ev(page, () => { const T = window.__TC3D; T.input.tap('use'); T.step(40); });
    await page.waitForTimeout(200);
    const out = await ev(page, () => { const T = window.__TC3D; T.step(1); const c = T.api('audio').choir(); const w = document.querySelector('.tc-yt'); return { mode: T.state().player.mode, playing: c.playing, visible: c.visible, vis: getComputedStyle(w).visibility, msg: c.msg }; });
    ok('יציאה מהרכב: השיר נעצר והחלון מוסתר', out.mode === 'foot' && !out.playing && !out.visible && out.vis === 'hidden', JSON.stringify(out));
    // ברגל, בטלפון: הנגן מוצג (מושהה) עם הסבר
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
    await page.waitForTimeout(500);
    const foot = await ev(page, () => { window.__TC3D.step(1); const c = window.__TC3D.api('audio').choir(); return { docked: c.docked, visible: c.visible, playing: c.playing, msg: c.msg, txt: (document.querySelector('.tcui .rd-yt-msg') || {}).textContent || '' }; });
    ok('ברגל, בטלפון: הנגן מוצג מושהה עם "הרדיו נשמע ברכב"', foot.docked && foot.visible && !foot.playing && /ברכב/.test(foot.txt), JSON.stringify(foot));
    await page.screenshot({ path: path.join(SHOTS, '03b_phone_foot.png') });
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
    // מעבר תחנה — הכול מפורק
    const sw = await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(2); return { win: !!document.querySelector('.tc-yt'), ifr: document.querySelectorAll('iframe').length, choir: T.api('audio').choir(), st: T.api('audio').station() }; });
    ok('מעבר תחנה: החלון והנגן הוסרו', !sw.win && sw.ifr === 0 && sw.choir === null && sw.st === 'kol_turbo', JSON.stringify(sw));
    ok('?test: אפס בקשות ליוטיוב', yt.length === 0, yt.slice(0, 2).join(' '));
    ok('?test: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 2) רשת חסומה ליוטיוב — מסלול הגיבוי =====
  {
    const { page, errors, yt } = await open('?test&yt=1&seed=3', 'block');
    await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('english'); T.step(2); T.api('audio').setStation('choir'); T.step(20); });   // r8: "שמחה" כבר לא תחנה — הקודמת: "אנגלית" (שידור חי מדומה ב-?test)
    const m1 = await until(page, () => { window.__TC3D.step(1); const w = document.querySelector('.tc-yt-msg'); return w && /השיר לא נטען/.test(w.textContent) ? w.textContent : null; }, 10000);
    ok('חסום: "השיר לא נטען (ייתכן שהסינון חוסם) — עוברים לשיר הבא"', m1 && /ייתכן שהסינון חוסם/.test(m1) && /עוברים לשיר הבא/.test(m1), m1 || JSON.stringify(await C(page)));
    const toast1 = await ev(page, () => [...document.querySelectorAll('.tcui .toast')].map((t) => t.textContent).join(' | '));
    ok('חסום: ההודעה גם ב-HUD', /השיר לא נטען/.test(toast1), toast1.slice(0, 120));
    await page.screenshot({ path: path.join(SHOTS, '04_blocked_msg.png') });
    const m2 = await until(page, () => { window.__TC3D.step(1); const ts = [...document.querySelectorAll('.tcui .toast')].map((t) => t.textContent).join(' | '); return /לא ניתן לנגן מיוטיוב כאן/.test(ts) ? ts : null; }, 12000);
    ok('חסום: אחרי 2 כישלונות — "לא ניתן לנגן מיוטיוב כאן"', !!m2, (m2 || '').slice(0, 160));
    await page.screenshot({ path: path.join(SHOTS, '05_blocked_gone.png') });
    const back = await until(page, () => { window.__TC3D.step(1); const a = window.__TC3D.api('audio'); return a.station() !== 'choir' ? { st: a.station(), win: !!document.querySelector('.tc-yt'), ifr: document.querySelectorAll('iframe').length } : null; }, 6000);
    ok('חסום: חזרה לתחנה הקודמת (אנגלית), בלי חלון ובלי iframe', back && back.st === 'english' && !back.win && back.ifr === 0, JSON.stringify(back));
    ok('חסום: ניסה לטעון את ה-API הרשמי (iframe_api)', yt.some((u) => /youtube\.com\/iframe_api/.test(u)), yt.slice(0, 2).join(' '));
    const re = realErrors(errors);
    ok('חסום: בלי שגיאות לא מטופלות (רק "נכשלה הורדה" של הדפדפן)', re.length === 0, re.slice(0, 3).join(' | '));
    await page.close();
  }

  // ===== 3) IFrame API מדומה — המסלול של הנגן האמיתי =====
  {
    const { page, errors } = await open('?test&yt=1&seed=3', 'stub');
    await ev(page, () => { const T = window.__TC3D; T.settings.set('volumeMaster', 1); T.settings.set('volumeMusic', 0.5); T.step(20); T.api('audio').setStation('choir'); T.step(20); });
    const made = await until(page, () => { window.__TC3D.step(1); return window.__yt && window.__yt.players.length ? window.__yt.calls[0] : null; }, 6000);
    ok('יוטיוב: נגן נוצר דרך YT.Player (ה-API הרשמי)', !!made && made[0] === 'new', made ? JSON.stringify(made).slice(0, 200) : JSON.stringify(await C(page)));
    ok('יוטיוב: איכות נמוכה (vq) ובלי מקלדת', made && made[2].vq && /tiny|small/.test(made[2].vq) && made[2].disablekb === 1, made && JSON.stringify(made[2]));
    const playing = await stepUntil(page, '!!ch && ch.playing', 2400);
    ok('יוטיוב: אחרי הפתיח של מרדכי — playVideo והשיר מתנגן', playing, JSON.stringify(await C(page)).slice(0, 220));
    await stepUntil(page, '!ch.duck', 300); await page.waitForTimeout(1200);   // אחרי השדרן השיר עולה לעוצמה מלאה בהדרגה
    const calls1 = await ev(page, () => window.__yt.calls.slice());
    const vols = calls1.filter((c) => c[0] === 'vol').map((c) => c[1]);
    ok('יוטיוב: setPlaybackQuality נמוך', calls1.some((c) => c[0] === 'q' && /tiny|small/.test(c[1])));
    ok('יוטיוב: ווליום לפי "עוצמה כללית" × "מוזיקה ורדיו"', vols.length && vols[vols.length - 1] === Math.round(Math.pow(0.5, 1.6) * 100), vols.join(','));
    const fr = await ev(page, () => { const f = document.querySelector('.tc-yt iframe'); const r = f && f.getBoundingClientRect(); return r ? { w: r.width, h: r.height, vis: getComputedStyle(document.querySelector('.tc-yt')).visibility } : null; });
    ok('יוטיוב: ה-iframe גלוי בפינה, ≥200×113', fr && fr.w >= 200 && fr.h >= 113 && fr.vis === 'visible', JSON.stringify(fr));
    await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
    await page.waitForTimeout(700);
    const fp = await ev(page, () => { window.__TC3D.step(1); const f = document.querySelector('.tc-yt iframe'); const r = f.getBoundingClientRect(); return { w: r.width, h: r.height, n: window.__yt.players.length, docked: document.querySelector('.tc-yt').classList.contains('docked') }; });
    ok('יוטיוב: בטלפון — אותו iframe (לא נטען מחדש), ≥200×200', fp.docked && fp.w >= 200 && fp.h >= 200 && fp.n === 1, JSON.stringify(fp));
    await page.screenshot({ path: path.join(SHOTS, '06_stub_phone.png') });
    await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
    // שיחה → setVolume נמוך
    await ev(page, () => { window.__yt.calls.length = 0; const T = window.__TC3D; T.api('audio').say('rivi', 'בדיקה של שיחה בזמן שיר.', { kind: 'call' }); T.step(2); });
    await page.waitForTimeout(600);                               // ירידה רכה (0.35 שנ׳)
    const duckVol = await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'vol').map((c) => c[1]));
    await stepUntil(page, '!ch.duck', 900); await page.waitForTimeout(1200);
    const upVol = await ev(page, () => window.__yt.calls.filter((c) => c[0] === 'vol').map((c) => c[1]));
    ok('יוטיוב: שיחה מנמיכה את השיר, ואחריה הוא חוזר', duckVol.length && duckVol[duckVol.length - 1] > 0 && duckVol[duckVol.length - 1] < vols[vols.length - 1] * 0.4 && upVol[upVol.length - 1] === vols[vols.length - 1], `${duckVol.join(',')} → ${upVol.join(',')}`);
    // סוף שיר → מרדכי (מעבר) → השיר הבא
    const tA = (await C(page)).title;
    await ev(page, () => { window.__yt.end(); });
    // r8: קודם בדיקה מושתקת של השיר הבא (עד רבע שנייה), ואז מרדכי — מחכים שיתחיל לדבר
    const mid = (await until(page, () => { window.__TC3D.step(1); const c = window.__TC3D.api('audio').choir(); return c && c.talking ? c : null; }, 4000)) || {};
    const nextOk = await stepUntil(page, `!!ch && ch.playing && ch.title !== ${JSON.stringify(tA)}`, 2400);
    const host2 = await hostEvents(page);
    ok('סוף שיר: מרדכי מחבר (שורה מוקלטת — ההקדמה של השיר הבא, או מעבר כשאין), השיר הבא מחכה ואז מתנגן', mid.talking && host2.slice(-1).some((k) => BETWEEN.has(k) || INTRO.has(k)) && nextOk, `${tA} → ${(await C(page)).title} · ${host2.slice(-2).join(', ')}`);
    // סרטון חסום (onError) → הודעה והשיר הבא; הצלחה מאפסת את המונה
    const tB = (await C(page)).title;
    await ev(page, () => { window.__yt.errNext = true; window.__TC3D.api('audio').choirSkip(); });
    const errMsg = await until(page, () => { const c = window.__TC3D.api('audio').choir(); return c && /השיר לא נטען/.test(c.msg) ? c : null; }, 4000);
    // r8: שיר חסום — מדלגים מיד (בלי טוסט) לשיר "טוב" אחר; ההודעה כבר מוצגת עם השיר הבא, שאינו זה שדילגנו ממנו
    const recovered = await until(page, (t) => { window.__TC3D.step(1); const c = window.__TC3D.api('audio').choir(); return c && c.playing && c.fails === 0 && c.title !== t ? c : null; }, 8000, tB);
    ok('סרטון חסום (onError): הודעה, ואז השיר הבא מתנגן', errMsg && recovered && (await ev(page, () => window.__TC3D.api('audio').station())) === 'choir', `${tB} → (חסום) → ${recovered && recovered.title}`);
    // מעבר תחנה → destroy והסרת ה-iframe
    const sw = await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(2); return { destroy: window.__yt.calls.some((c) => c[0] === 'destroy'), ifr: document.querySelectorAll('iframe').length, win: !!document.querySelector('.tc-yt') }; });
    ok('מעבר תחנה: destroy, וה-iframe הוסר מהדף', sw.destroy && sw.ifr === 0 && !sw.win, JSON.stringify(sw));
    // כיבוי מהחלון בפינה
    await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('choir'); T.step(20); });
    await until(page, () => { window.__TC3D.step(1); return !!document.querySelector('.tc-yt iframe'); }, 6000);
    await ev(page, () => { [...document.querySelectorAll('.tc-yt button')].find((b) => /כבה/.test(b.textContent)).click(); window.__TC3D.step(2); });
    const off = await ev(page, () => ({ st: window.__TC3D.api('audio').station(), ifr: document.querySelectorAll('iframe').length }));
    ok('"כבה" בחלון: הרדיו כבוי והנגן הוסר', off.st === 'off' && off.ifr === 0, JSON.stringify(off));
    const re = realErrors(errors);
    ok('יוטיוב מדומה: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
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

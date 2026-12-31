#!/usr/bin/env node
// העונות ומזג האוויר (r8-seasons): הלוח, המעבר ההדרגתי, התחזית שמתקיימת, משימה שקובעת מזג אוויר, אפליקציית הטלפון,
// ובלי תוכניות שיידר חדשות ובלי קריאות ציור נוספות לאורך שנה שלמה.  node tests/render/seasons.mjs [--no-build] (TC3D_DIST)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { seasonAt, SEASONS } from '../../src/shared/season.js';
import { createWeatherState, KINDS } from '../../src/systems/render/weather.js';
import { daySummary, radioLine } from '../../src/shared/forecast.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + n + (x !== '' ? ' — ' + x : '')); if (!c) bad++; };

// ---- הלוח (בלי דפדפן) ----
{
  let jump = 0, sum = 0; const seen = [];
  for (let H = 0; H < 24 * 60; H++) {
    const a = seasonAt(1 + Math.floor(H / 24), H % 24), b = seasonAt(1 + Math.floor((H + 1) / 24), (H + 1) % 24);
    sum = Math.max(sum, Math.abs(a.w.reduce((x, y) => x + y) - 1)); for (let k = 0; k < 4; k++) jump = Math.max(jump, Math.abs(a.w[k] - b.w[k]));
    if (seen[seen.length - 1] !== a.id) seen.push(a.id);
  }
  ok('ארבע עונות לפי הסדר', seen.slice(0, 5).join() === [...SEASONS, 'spring'].join(), seen.join());
  ok('המעבר הדרגתי: עד 6% בשעת משחק, והמשקלים מסתכמים ל-1', jump < 0.06 && sum < 1e-9, jump.toFixed(3));
  ok('משחק חדש (יום 1, 17:00) מתחיל באביב מלא', seasonAt(1, 17).w[0] === 1);
  let week = true; for (let d = 1; d <= 84; d++) { const q = seasonAt(d, 12); week = week && q.dayOf === ((d - 1) % 7) + 1 && q.left === 8 - q.dayOf && q.id === SEASONS[Math.floor((d - 1) / 7) % 4] && q.year === Math.floor((d - 1) / 28) + 1; }
  ok('עונה = שבוע מראשון עד שבת, ושנה = 28 ימים', week);
  let sh = 0; for (let k = 0; k < 8; k++) { const a = seasonAt(6 + k * 7, 17.99).w, b = seasonAt(7 + k * 7, 19.6).w; for (let e = 0; e < 4; e++) sh = Math.max(sh, Math.abs(a[e] - b[e])); }
  ok('הדילוג על שבת לא מקפיץ את העונה', sh === 0, sh);
  const cnt = {}; let same = true;
  for (let seed = 1; seed <= 30; seed++) { const W = createWeatherState(seed); for (let d = 0; d < 56; d++) for (let q = 0; q < 8; q++) { const H = d * 24 + q * 3 + 1, k = W.slot(H), s = seasonAt(d + 1, 12).id; (cnt[s] || (cnt[s] = {}))[k] = (cnt[s][k] || 0) + 1; } const F = W.forecast(100, 16); same = same && F.every((f) => f.kind === W.slot((f.day - 1) * 24 + f.hour + 1) && KINDS.includes(f.kind)); }
  const wet = (s) => (cnt[s].rain || 0) + (cnt[s].storm || 0);
  ok('בקיץ כמעט אין גשם, ובחורף הרבה', wet('summer') * 8 < wet('winter') && wet('spring') < wet('winter'), JSON.stringify(cnt));
  ok('שלג בעיר — רק בחורף, ולעתים רחוקות (עד 8% מהמשבצות)', !cnt.spring.snow && !cnt.summer.snow && !cnt.autumn.snow && cnt.winter.snow > 0 && cnt.winter.snow < 0.08 * 30 * 112, cnt.winter.snow);
  ok('התחזית זהה ללוח', same);
  const F = createWeatherState(5).forecast(17, 48), q = daySummary(F, 2); ok('סיכום יום ושורת רדיו', q && q.parts.length === 4 && q.lo <= q.hi && /^תחזית למחר: .+ מעלות/.test(radioLine(F, 2, 'מחר')), radioLine(F, 2, 'מחר'));
}

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(`${server.url}?test&rstill&nosave&rq=low&tod=12&weather=auto`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const ev = (f, a) => page.evaluate(f, a);

const year = await ev(() => {
  const T = window.__TC3D, R = T.api('render'), info = R.renderer().info, out = [], C = T.api('core');
  const at = (day, tod) => { C.setTime(tod, day); T.stepOnly(2); T.step(2); T.render(); return { day, s: R.season().id, calls: R.stats().calls, prog: info.programs.length, snow: +R.season().snowHills.toFixed(2) }; };
  R.setWeather('clear', 0);
  at(2, 12);
  for (const d of [2, 5, 9, 12, 16, 19, 23, 26, 30]) { R.setWeather('clear', 0); out.push(at(d, 12)); }
  return out;
});
console.log(JSON.stringify(year));
ok('שנה שלמה: אפס תוכניות שיידר חדשות', year.every((y) => y.prog === year[0].prog), year[0].prog);
// אותו יום ואותה שעה, רק העונה מתחלפת (הקטן מ-6 ציורים: אפיית השמיים והסביבה מוסיפה קריאות בחלק מהפריימים)
const calls = await ev(() => {
  const T = window.__TC3D, R = T.api('render'), o = {}; T.api('core').setTime(12, 2); R.setWeather('clear', 0);
  for (const s of ['spring', 'summer', 'autumn', 'winter', 'spring']) { R.setSeason(s); T.step(3); let n = 1e9; for (let i = 0; i < 6; i++) { T.render(); n = Math.min(n, R.stats().calls); } o[s] = n; }
  R.setSeason(null); return o;
});
ok('אותן קריאות ציור בכל עונה', Math.max(...Object.values(calls)) - Math.min(...Object.values(calls)) <= 1, JSON.stringify(calls));
ok('שלג בגבעות רק סביב החורף', year.filter((y) => y.snow > 0.5).every((y) => y.day >= 22 && y.day <= 28) && year.some((y) => y.snow > 0.9));

const f = await ev(() => { // התחזית מתקיימת: שואלים מראש, ואז מגיעים לשם
  const T = window.__TC3D, R = T.api('render'), C = T.api('core'); C.setTime(9, 17); T.stepOnly(4 * 60 * 0 + 4);
  const F = R.forecast(24), miss = [];
  for (const q of F.slice(2)) { if ((q.day - 1) % 7 >= 5) continue; C.setTime(q.hour + 1, q.day); T.stepOnly(3); if (R.weather() !== q.kind) miss.push([q, R.weather()]); }
  return { n: F.length, miss };
});
ok('התחזית מתקיימת בפועל', f.n === 24 && f.miss.length === 0, JSON.stringify(f.miss.slice(0, 3)));

const m = await ev(() => { // משימה קובעת מזג אוויר: נשאר, גם אם הלוח אומר אחרת; בלי ערפל בוקר ובלי פתיתים
  const T = window.__TC3D, R = T.api('render'), C = T.api('core'), o = {};
  C.setTime(6.6, 15); R.setSeason('winter'); T.stepOnly(2); R.setWeather('storm', 0); T.stepOnly(120); T.step(1); o.kind = R.weather(); o.next = R.forecast(2).map((q) => q.kind); o.mist = R.mist(); o.wet = R.wetness() > 0;
  R.setCameraOverride({ x: 3452, y: 170, z: 552, lx: 3300, ly: 150, lz: 700, fov: 60 }); T.step(3); o.fl = R.snowing(); R.setCameraOverride(null);
  R.setWeather('clear', 0); R.setSeason('winter'); T.step(2); o.mist2 = R.mist();
  R.setSeason('winter'); R.setWeather('rain', 0); R.setSeason('winter'); R.setCameraOverride({ x: 3452, y: 170, z: 552, lx: 3300, ly: 150, lz: 700, fov: 60 }); T.step(3); o.fl2 = R.snowing(); R.setCameraOverride(null); T.step(3); o.fl3 = R.snowing();
  R.setSeason(null); return o;
});
ok('משימה שקובעת סערה מקבלת סערה (בלי ערפל בוקר, גשם ולא שלג)', m.kind === 'storm' && m.next[0] === 'storm' && m.mist === 0 && m.wet && !m.fl, JSON.stringify(m));
ok('בלי משימה: ערפל בוקר ליד המים, ובחורף שלג בגבעות וגשם בעיר', m.mist2 > 0.002 && m.fl2 && !m.fl3);

const hs = await ev(() => { // holdSnow: שלג מלא בצפון גם בקיץ, לא בעיר, נשמר ונטען, ומשתחרר
  const T = window.__TC3D, R = T.api('render'), C = T.api('core'), o = {}, p = R.renderer().info.programs.length; R.setSeason('summer'); R.setWeather('clear', 0);
  const at = () => [R.snowAt(1900, 7, -500), R.snowAt(1900, 7, 130), R.snowAt(1961, 6, 1720)].map((v) => +v.toFixed(2));
  T.step(2); o.off = at(); R.holdSnow(1); T.step(2); o.on = at(); R.holdSnow(null); T.step(2); o.free = at();
  R.holdSnow(1, 2); T.stepOnly(60); T.step(1); o.half = at()[0]; T.stepOnly(70); T.step(1); o.full = at()[0]; o.prog = R.renderer().info.programs.length - p; return o;
});
ok('holdSnow: מלא בצפון גם בקיץ, מעבר רך, לא בעיר, הדרגתי ומשתחרר', hs.off.every((v) => !v) && hs.on[0] === 1 && hs.on[1] > 0.3 && hs.on[1] < 0.7 && hs.on[2] === 0 && hs.free.every((v) => !v) && hs.half > 0.3 && hs.half < 0.7 && hs.full === 1 && hs.prog === 0, JSON.stringify(hs));
// השלג של הסיפור (m39–m42): ההודעה על תחילת עונה מחכה עד שהוא נגמר, גם אחרי שמירה וטעינה, ונאמרת פעם אחת
{ const r = await ev(async () => { const T = window.__TC3D, C = T.api('core'), R = T.api('render'), n = () => T.events(400).filter((e) => e.type === 'season:changed').map((e) => e.payload.id), o = {}; const go = (d) => { C.setTime(12, d); T.stepOnly(4); };
  R.setSeason(null); go(6); const a = n().length; R.holdSnow(1); T.stepOnly(2); go(8); go(9); o.during = n().length - a; await T.save('sea'); await T.load('sea'); T.stepOnly(4); o.loaded = n().length - a; R.holdSnow(null); T.stepOnly(4); o.after = n().slice(a); go(10); o.count = n().length - a; go(13); go(15); o.plain = n().at(-1); return o; });
  ok('בזמן השלג של הסיפור אין "מתחיל הקיץ"; אחריו — פעם אחת', r.during === 0 && r.loaded === 0 && r.count === 1 && r.after.at(-1) === 'summer' && r.plain === 'autumn', JSON.stringify(r)); }
{ const A = createWeatherState(3); A.S.hold = A.S.holdK = 1; const B = createWeatherState(3); B.load(JSON.parse(JSON.stringify(A.save()))); const D = createWeatherState(3); D.load({ kind: 'clear', wet: 0 }); ok('holdSnow נשמר ונטען; שמירה ישנה — בלי', B.S.holdK === 1 && D.S.holdK === 0); }

const app = await ev(async () => {
  const T = window.__TC3D, U = T.api('ui'); T.api('render').setSeason('autumn'); U.openPhone('weather'); T.step(4); await new Promise((r) => setTimeout(r, 400)); T.step(2);
  const v = document.querySelector('.tcui .phone .view'); return { txt: v ? v.innerText : '', rows: document.querySelectorAll('.wt-row').length };
});
ok('אפליקציית מזג האוויר: העונה, מחר והימים הבאים', /סתיו/.test(app.txt) && /מחר/.test(app.txt) && app.rows === 3, app.txt.replace(/\s+/g, ' ').slice(0, 220));
if (process.argv.includes('--shot')) await page.screenshot({ path: process.argv[process.argv.indexOf('--shot') + 1] });
const sv = await ev(() => { const T = window.__TC3D, R = T.api('render'); const o = R.season(); return { days: o.days, left: o.left }; }); ok('season()', sv.days === 7 && sv.left >= 1);
ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);

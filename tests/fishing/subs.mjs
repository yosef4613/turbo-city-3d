#!/usr/bin/env node
// כתובית של שיחה בזמן דיג: הלוח של הדיג (מהחוף) והלוחות של הסירה עולים מעל הכתובית, בלי חפיפה, וחוזרים למקום אחריה.
//   node tests/fishing/subs.mjs [shore|sea] [--shots <תיקייה>]     בנייה מוכנה: dist או TC3D_DIST. בלי שם — שניהם
import path from 'node:path';
const argv = process.argv.slice(2), dir = argv.includes('--shots') ? path.resolve(argv[argv.indexOf('--shots') + 1]) : null, only = ['shore', 'sea'].filter((a) => argv.includes(a));
if (dir) process.env.TC3D_SHOTS = dir;
let bad = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const SHORT = 'יוסף, אתה שם?', LONG = 'יוסף, אני יודעת שאתה באמצע משהו, אבל התקשרו עכשיו מהמוסך: הרכב מוכן, וצריך לבוא לקחת אותו עוד היום לפני שסוגרים. תגיד לי מתי אתה מגיע, ואני אודיע להם שיחכו לך.';
const SIZES = [[1280, 720], [1920, 1080]];
// המלבנים של הלוחות הגלויים שבאמצע למטה, והחפיפה של כל אחד עם הכתובית (פיקסלים לגובה; שלילי — רווח)
const measure = (page, sel) => page.evaluate((sel) => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, h: r.height }; }, sub = document.querySelector('.tcui .sub.on'), s = sub && R(sub), out = { sub: s && [Math.round(s.y0), Math.round(s.y1)], over: {} };
  for (const e of document.querySelectorAll(sel)) { const r = R(e); if (r.h < 2 || getComputedStyle(e).display === 'none') continue; out.over[e.className.split(' ')[0]] = { y: [Math.round(r.y0), Math.round(r.y1)], hit: s && r.x0 < s.x1 && r.x1 > s.x0 ? Math.round(Math.min(r.y1, s.y1) - Math.max(r.y0, s.y0)) : -999 }; }
  return out;
}, sel);
// המעבר הקצר של הלוח (160 מ"ש) לפי פריימים — במחשב הבדיקה הם איטיים, אז מחכים לסוף שלו ולא לשעון
const still = async (page, ms) => { await page.waitForTimeout(ms); await page.evaluate(async () => { const f = () => new Promise((r) => requestAnimationFrame(r)); await f(); await f(); for (const a of document.getAnimations()) if (a instanceof CSSTransition) await a.finished.catch(() => 0); await f(); }); };
async function check(page, sel, name, shot) {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h }); await page.evaluate(() => window.__TC3D.api('ui').subtitle('', '')); await still(page, 900); // הסקיפר אולי מדבר עכשיו
    const base = await measure(page, sel);
    for (const [k, text] of [['קצרה', SHORT], ['ארוכה', LONG]]) {
      await page.evaluate((t) => window.__TC3D.api('ui').subtitle('yoni', t, 60000), text); await still(page, 300);
      const m = await measure(page, sel), L = Object.entries(m.over); ok(`${name}, ${w}x${h}, כתובית ${k}: בלי חפיפה`, !!m.sub && L.length > 0 && L.every(([, q]) => q.hit <= -4 && q.y[0] > 0), JSON.stringify(m));
      if (dir && k === 'ארוכה') await shot(`subs_${name}_${w}`);
    }
    await page.evaluate(() => window.__TC3D.api('ui').subtitle('', '')); await still(page, 900); const e = await measure(page, sel);
    ok(`${name}, ${w}x${h}: הלוח חוזר למקום אחרי הכתובית`, JSON.stringify(e.over) === JSON.stringify(base.over), JSON.stringify(e.over));
  }
}
if (!only.length || only.includes('shore')) {
  const { launch, open } = await import('./kit.mjs'), L = await launch(), g = await open(L);
  await g.at(841.5, 1050); await g.ready(); await g.step(1); await g.page.evaluate(() => window.__TC3D.api('fishing').gear.give('rod-l1')); await g.step(0.5); await g.press('KeyF'); await g.step(1); const s = await g.cast(0.8); ok('מחכים לדג על המזח', s.phase === 'wait', s.hud);
  await check(g.page, '.fishhud.on .fh-box', 'shore', (f) => g.shot(path.join(dir, f + '.jpg'))); ok('בלי שגיאות', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await L.close();
}
if (!only.length || only.includes('sea')) {
  const { start } = await import('../qa/world/lib.mjs'), g = await start({ view: [320, 180] }), step = (k) => g.ev((c) => { const L = window.__TC3D.engine.loop; for (let i = 0; i < c; i += 10) L.step(10, false); }, k), snap = () => g.ev(() => window.__TC3D.api('fishing').sea().snapshot());
  await g.ev(() => { const T = window.__TC3D; T.setTime(10); T.api('render').setWeather('clear', 0); const P = T.api('player'); P.exit(); T.stepOnly(150); P.teleport(846, 1140, -Math.PI / 2); T.api('economy').add(5000, 'test'); T.api('fishing').grantLicence('FISH-OFF'); return T.api('fishing').loadSea().then(() => 1); }); await step(150);
  const until = async (f, max) => { let s = await snap(); for (let i = 0; i < max && !f(s); i += 20) { await step(20); s = await snap(); } return s; };
  await g.tap('KeyF', 6); await g.tap('Digit1', 10); await g.page.keyboard.down('KeyW'); await until((s) => s.at, 500); await g.page.keyboard.up('KeyW'); await until((s) => s.asking, 300); await g.tap('Digit1', 10); await until((s) => s.boats.some((b) => b.mode === 'route'), 900); await step(200); await g.tap('KeyF', 60); await until((s) => s.at === 'spot', 9000); await step(60);
  const shot = async (f) => { await g.ev(() => window.__TC3D.step(1)); await g.shot(f); }, SEL = '.sea-status.on, .sea-fight.on, .sea-tackle.on, .sea-keys.on';
  await g.tap('KeyF', 6); ok('תפריט הציוד פתוח', (await snap()).tackle); await check(g.page, SEL, 'sea-tackle', shot);
  await g.page.setViewportSize({ width: 320, height: 180 }); await g.tap('KeyF', 6); const s = await until((q) => q.phase === 'wait', 1500); ok('מחכים לדג בים', s.phase === 'wait', s.phase); await check(g.page, SEL, 'sea-wait', shot);
  ok('בלי שגיאות', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.end();
}
console.log(`\n${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);

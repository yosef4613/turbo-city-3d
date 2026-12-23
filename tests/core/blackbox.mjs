#!/usr/bin/env node
// בדיקת הקופסה השחורה (src/core/blackbox*.js): משחק אמיתי (בלי ?test), תקיעות וקטיעות יזומות — ובודקים שהן נרשמות עם הסיבה,
// שהדוח מועתק, שנשאר אחרי רענון, ששום דבר לא יוצא לרשת, ושהעלות לפריים קטנה מ-0.1 מ"ש.
// node tests/core/blackbox.mjs   (TC3D_DIST — תיקיית הבנייה, ברירת מחדל dist) · TC3D_SHOTS — צילומי ההגדרות ו-F1
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errs = [], ext = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(server.url) && !/^(data|blob):/.test(r.url())) ext.push(r.url()); });
const Q = '?test&run&realidle&keys&bbstore&nomenu&rq=low&seed=3';
const open = async () => { await page.goto(server.url + Q); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 }); };
const bb = (f, a) => page.evaluate(`(${f})(window.__TC3D.blackbox, ${JSON.stringify(a ?? null)})`);
try {
  await open();
  await page.waitForTimeout(3000);
  ok('הקופסה פעילה בלולאה אמיתית', await bb((b) => b.summary().frames > 3), JSON.stringify(await bb((b) => b.summary().frames)));

  // תקיעות יזומות: טיימר מחוץ ללולאה, עבודה דחויה, שמירה איטית
  const burn = 'const burn = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };';
  await page.evaluate(`${burn} setTimeout(function stuckTimer() { burn(1500); }, 50)`);
  await page.waitForTimeout(3000);
  await page.evaluate(`${burn} window.__TC3D.engine.idle.defer(() => { burn(1500); }, { key: 'test-build', maxWaitMs: 1 })`);
  // בקצב נמוך התור מקדם עבודה אחת לפריים — מחכים שזו שלנו תרוץ ותירשם
  await page.waitForFunction(() => window.__TC3D.blackbox.data().stalls.some((s) => s.what === 'test-build'), null, { timeout: 25000 }).catch(() => {});
  const st = await bb((b) => b.data().stalls.filter((s) => s.ms > 1300).map((s) => [s.cause, s.what, s.ms]));
  ok('תקיעה מטיימר — מזוהה כקוד מחוץ לפריים', st.some((s) => s[0] === 'script'), JSON.stringify(st));
  ok('תקיעה מעבודה דחויה — עם שם הבנייה', st.some((s) => s[0] === 'idle' && s[1] === 'test-build'), JSON.stringify(st));

  // שמע: פתיחה, משפט שנעצר באמצע, השהיה
  await page.mouse.click(640, 300);
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__id = window.__TC3D.api('audio').say({ char: 'shmuel', text: 'בדיקה של משפט ארוך שנעצר באמצע כדי לראות שהקופסה רושמת אותו כמו שצריך' }); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__TC3D.api('audio').stopVoice(window.__id));
  await page.evaluate(async () => { const c = window.__TC3D.api('audio').context(); await c.suspend(); setTimeout(() => c.resume(), 1500); });
  await page.waitForTimeout(3500);
  const au = await bb((b) => b.summary().audio);
  ok('הקשר השמע מחובר, והקטיעות נמדדות', au.state === 'running' && !!au.src, `${au.state} · ${au.src} · ריקונים ${au.underN}`);
  ok('משפט שנעצר באמצע — נרשם', !!(au.by['voice-cut'] || au.by['voice-soft']), JSON.stringify(au.by));
  ok('השמע הושהה — נרשם', !!au.by.suspended, JSON.stringify(au.by));

  // F8, הגדרות, F1
  await page.keyboard.press('F8');
  ok('F8 — הרגע סומן', (await bb((b) => b.summary().marks)) === 1);
  const click = (text) => page.evaluate((text) => { const b = [...document.querySelectorAll('.tcui button')].filter((x) => x.textContent.includes(text) && x.offsetParent); if (b[0]) b[0].click(); return b.length; }, text);
  await page.evaluate(() => navigator.clipboard.writeText('ריק'));
  await page.keyboard.press('F1'); await page.waitForTimeout(1200);
  if (process.env.TC3D_SHOTS) await page.screenshot({ path: path.join(process.env.TC3D_SHOTS, 'bb_f1.png') });
  const n1 = await click('העתק דוח תקיעות'); await page.waitForTimeout(800);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok('F1 — כפתור ההעתקה עובד', n1 > 0 && clip.startsWith('=== דוח תקיעות') && clip.includes('★'), `${clip.length} תווים`);
  await page.keyboard.press('F1'); await page.waitForTimeout(500);
  await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
  await click('הגדרות'); await page.waitForTimeout(700); await click('תקיעות'); await page.waitForTimeout(700);
  if (process.env.TC3D_SHOTS) await page.screenshot({ path: path.join(process.env.TC3D_SHOTS, 'bb_settings.png') });
  await page.evaluate(() => navigator.clipboard.writeText('ריק'));
  await click('העתק דוח תקיעות'); await page.waitForTimeout(600);
  ok('הגדרות ← תקיעות — כפתור ההעתקה עובד', (await page.evaluate(() => navigator.clipboard.readText())).startsWith('=== דוח תקיעות'));
  console.log('\n' + clip + '\n');

  // אחרי רענון
  await page.waitForTimeout(300); await open(); await page.waitForTimeout(1000);
  const rep = await bb((b) => b.report());
  ok('אחרי רענון — הדוח הקודם נשמר', rep.includes('לפני הרענון') && rep.includes('test-build'), `${rep.length} תווים`);
  const size = await page.evaluate(() => (localStorage.getItem('tc3d.blackbox') || '').length);
  ok('השמירה קטנה', size > 0 && size < 60000, `${size} תווים`);

  // העלות: אותן קריאות של פריים, הרבה פעמים (בלי תקיעה)
  const cost = await bb((b) => { const L = window.__TC3D.engine.loop; L.stop(); const N = 20000, run = () => { const t = performance.now(); for (let i = 0; i < N; i++) { b.begin(0); b.idleBegin(); b.end(); } return (performance.now() - t) / N; }; run(); const c = run(); L.start(); return c; });
  ok('העלות לפריים < 0.1 מ"ש', cost < 0.1, `${(cost * 1000).toFixed(2)} מיקרו־שניות`);
  ok('שום דבר לא יצא לרשת', ext.length === 0, ext.slice(0, 3).join(' '));
  ok('אין שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); }
await browser.close(); await server.close();
console.log(bad ? `\n✗ ${bad} נכשלו` : '\n✓ הכול עבר');
process.exit(bad ? 1 : 0);

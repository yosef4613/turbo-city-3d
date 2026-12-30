#!/usr/bin/env node
// בדיקת הפתיחה (src/ui/opening): מסך הפתיחה החי (מעוף + משבצות), סרט הפתיחה עד הסוף (כל השוטים, ואז משימה 1),
// דילוג על הסרט, ההדרכה למתחילים (טיפ במקום, כיבוי בהגדרות), ושמירה/טעינה במשבצות. נכשל על שגיאה בקונסול.
// הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/opening. שימוש: node tests/opening/opening.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'opening'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  // הפתיחה נטענת בעצלתיים מה-ui — מחכים שתענה
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { timeout: 60000, polling: 400 });
  return { page, errors };
}
const status = (page) => page.evaluate(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(20).reverse().find((x) => x.type === 'opening:status'); return e && e.payload; });
const waitStatus = (page, fn, timeout = 60000) => page.waitForFunction((src) => {
  window.__TC3D.emit('opening:query');
  const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status');
  return e && new Function('s', 'return ' + src)(e.payload);
}, fn, { timeout, polling: 300 }).then(() => true, () => false);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const filmEnd = (page) => page.evaluate(() => { const e = window.__TC3D.events(300).reverse().find((x) => x.type === 'opening:status' && x.payload.reason === 'film-end'); return e ? e.payload : null; });

try {
  // 1) מסך הפתיחה החי
  {
    const { page, errors } = await open('?test&run');
    await page.evaluate(() => window.__TC3D.emit('opening:title', { on: true }));
    ok('מסך הפתיחה: המעוף פעיל', await waitStatus(page, 's.title.on && s.title.shot'));
    const ui = await page.evaluate(() => {
      const m = document.querySelector('#hud .tcui > .menu');
      return { live: m.classList.contains('tco-live'), on: m.classList.contains('on'), btns: [...m.querySelectorAll('.ttl-menu button')].map((b) => b.textContent.trim()), cam: window.__TC3D.api('player').cameraMode(), core: window.__TC3D.api('core').mode() };
    });
    ok('מסך הפתיחה: התפריט פתוח, רקע חי, מצלמה במעוף', ui.live && ui.on && ui.cam === 'cut' && ui.core === 'menu', JSON.stringify(ui));
    ok('מסך הפתיחה: משחק חדש והגדרות', ui.btns.some((t) => t.startsWith('משחק חדש')) && ui.btns.some((t) => t.startsWith('הגדרות')));
    const p0 = await page.evaluate(() => { const c = window.__TC3D.api('render').camera(); return [c.position.x, c.position.y, c.position.z]; });
    await page.waitForTimeout(2500);
    const p1 = await page.evaluate(() => { const c = window.__TC3D.api('render').camera(); return [c.position.x, c.position.y, c.position.z]; });
    ok('מסך הפתיחה: המצלמה זזה', Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) > 0.05, p0.map(Math.round) + ' → ' + p1.map(Math.round));
    await shot(page, 'title');
    await page.evaluate(() => window.__TC3D.emit('opening:panel', { mode: 'new' }));
    await page.waitForTimeout(400);
    const slots = await page.evaluate(() => document.querySelectorAll('#hud .tco-slots .tco-slot').length);
    ok('מסך הפתיחה: חלון 3 משבצות', slots === 3, String(slots));
    await shot(page, 'title_slots');
    ok('מסך הפתיחה: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) הסרט עד הסוף → משימה 1, הדרכה, שמירה וטעינה
  {
    const { page, errors } = await open('?test&run');
    await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
    ok('הסרט: מתחיל במצב קטע מצולם', await waitStatus(page, 's.film.playing && s.mode === "cutscene"'));
    const st = await status(page);
    ok('הסרט: 10–15 שוטים, 60–80 שנ׳', st.film.shots >= 10 && st.film.shots <= 15 && st.film.total >= 60 && st.film.total <= 80, `${st.film.shots} שוטים, ${st.film.total} שנ׳`);
    const vo = await page.waitForFunction(() => window.__TC3D.events(300).some((e) => e.type === 'audio:voice-start' && /^radio\./.test(e.payload.lineId || '')), null, { timeout: 90000, polling: 500 }).then(() => true, () => false);
    const vl = await page.evaluate(() => (window.__TC3D.events(300).find((e) => e.type === 'audio:voice-start') || {}).payload);
    ok('הסרט: מרדכי ברדיו (שורה מוקלטת, lineId)', vo, vl ? `${vl.lineId} · ${vl.text}` : '');
    const seen = [];
    for (let i = 0; i < st.film.shots; i++) {
      await page.evaluate((i) => window.__TC3D.emit('opening:seek', { i }), i);
      await page.waitForTimeout(i === st.film.shots - 1 ? 300 : 1200);
      const s = await status(page);
      seen.push(s.film.shot);
      if (i === 3 || i === 10) await shot(page, 'film_' + s.film.shot);
    }
    ok('הסרט: עובר על כל השוטים', new Set(seen).size === st.film.shots, seen.join(','));
    const ended = await page.waitForFunction(() => window.__TC3D.events(300).some((x) => x.type === 'opening:status' && x.payload.reason === 'film-end'), null, { timeout: 180000, polling: 500 }).then(() => true, () => false);
    const fe = await filmEnd(page);
    ok('הסרט: מסתיים בלי דילוג', ended && fe && !fe.skipped, fe ? JSON.stringify({ skipped: fe.skipped, mission: fe.mission }) : 'לא הסתיים');
    await page.waitForTimeout(1500);
    // r7-ux: אחרי הסרט יש שוט קצר (2.6 שנ') אל זאב והטנדר — מחכים שהמצלמה תחזור ליוסף
    await page.waitForFunction(() => window.__TC3D.api('player').cameraMode() !== 'cut', null, { timeout: 15000, polling: 300 }).catch(() => {});
    const g = await page.evaluate(() => ({ mode: window.__TC3D.api('core').mode(), act: window.__TC3D.api('missions').active(), pos: window.__TC3D.api('player').position(), pm: window.__TC3D.api('player').mode(), cam: window.__TC3D.api('player').cameraMode() }));
    ok('אחרי הסרט: משחק, ברגל ליד הטרמינל, משימה 1', g.mode === 'play' && g.pm === 'foot' && g.cam !== 'cut' && g.act && g.act.id === 'm01' && Math.hypot(g.pos.x - 1900, g.pos.z - 3354) < 40, JSON.stringify({ mode: g.mode, pm: g.pm, cam: g.cam, act: g.act && g.act.id, x: Math.round(g.pos.x), z: Math.round(g.pos.z) }));
    // הדרכה
    const tip = await waitStatus(page, 's.tutorial.enabled && !!s.tutorial.current', 60000);
    const s2 = await status(page);
    ok('הדרכה: טיפ מוצג בתחילת משימה 1', tip, s2.tutorial.current || '');
    await page.waitForTimeout(600);
    await shot(page, 'tutorial');
    await page.evaluate(() => window.__TC3D.settings.set('tutorialTips', false));
    ok('הדרכה: כיבוי בהגדרות', await waitStatus(page, '!s.tutorial.enabled && !s.tutorial.current', 8000));
    await page.evaluate(() => window.__TC3D.settings.set('tutorialTips', true));
    // שמירה וטעינה
    ok('שמירה: משבצת 1 נשמרה עם שם', await waitStatus(page, 's.slots[0].used && /פרק 1/.test(s.slots[0].label) && s.active === "slot1"', 10000), (await status(page)).slots[0].label);
    await page.evaluate(() => { window.__TC3D.api('player').teleport(2000, 1700, 0); });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__TC3D.emit('opening:load', { slot: 'slot1' }));
    await page.waitForTimeout(800);
    const back = await page.evaluate(() => window.__TC3D.api('player').position());
    ok('טעינה: חזרה למקום השמור', Math.hypot(back.x - 1900, back.z - 3354) < 40, `${Math.round(back.x)},${Math.round(back.z)}`);
    // שמירה של משחק אחר לא נדרסת (הבעלים, 30.12): בטלפון שומרים רק למשחק הזה או למשבצת ריקה, ו"משחק חדש" נפתח על משבצת ריקה
    const sv = await page.evaluate(() => {
      const T = window.__TC3D, U = T.api('ui'); T.save('slot2'); U.openPhone('save'); T.step(2);
      const o = {}; for (const e of document.querySelectorAll('.tcui [data-id^="sv_"]')) o[e.dataset.id.slice(3)] = { t: e.querySelector('b').textContent, b: [...e.querySelectorAll('.btn')].map((b) => b.textContent.trim()) };
      U.closePhone(); T.step(2); return o;
    });
    ok('שמירה בטלפון: המשחק הזה ראשון, משחק אחר רק לטעינה, משבצת ריקה לעותק', Object.keys(sv)[0] === 'slot1' && /המשחק הזה/.test(sv.slot1.t) && /לשמור עכשיו/.test(sv.slot1.b[0]) && /משחק אחר/.test(sv.slot2.t) && sv.slot2.b.join() === 'טען' && /עותק/.test(sv.slot3.b.join()), JSON.stringify(sv));
    await page.evaluate(() => window.__TC3D.emit('opening:title', { on: true })); await page.waitForTimeout(500);
    await page.evaluate(() => window.__TC3D.emit('opening:panel', { mode: 'new' })); await page.waitForTimeout(400);
    const foc = await page.evaluate(() => { const e = document.querySelector('.tco-slots .focus, .tco-slots .sel') || document.activeElement; return e && { slot: e.dataset.slot || '', empty: e.classList.contains('empty') }; });
    ok('משחק חדש: הבחירה עומדת על משבצת ריקה', foc && foc.slot === 'slot3' && foc.empty, JSON.stringify(foc));
    await page.evaluate(() => window.__TC3D.emit('opening:panel', { mode: 'load' }));
    ok('הסרט, ההדרכה והשמירה: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 3) דילוג
  {
    const { page, errors } = await open('?test&run&keys');
    await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot2' }));
    await waitStatus(page, 's.film.playing && s.film.elapsed > 1');
    await page.keyboard.press('Enter');
    const ended = await page.waitForFunction(() => window.__TC3D.events(300).some((x) => x.type === 'opening:status' && x.payload.reason === 'film-end'), null, { timeout: 15000, polling: 300 }).then(() => true, () => false);
    const fe = await filmEnd(page);
    ok('דילוג: Enter מסיים את הסרט', ended && fe && fe.skipped && fe.mission, fe ? JSON.stringify({ skipped: fe.skipped, mission: fe.mission }) : '');
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ mode: window.__TC3D.api('core').mode(), act: window.__TC3D.api('missions').active() }));
    ok('דילוג: ממשיכים למשימה 1', m.mode === 'play' && m.act && m.act.id === 'm01');
    ok('דילוג: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.message);
}
await browser.close();
await server.close();
const fail = results.filter((r) => !r.pass);
console.log(`\nהפתיחה: ${results.length - fail.length}/${results.length}${fail.length ? ' — נכשלו: ' + fail.map((f) => f.name).join(', ') : ''}  (צילומים: ${SHOTS})`);
process.exit(fail.length ? 1 : 0);

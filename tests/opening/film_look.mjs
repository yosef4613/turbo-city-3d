// צילומי הסרט, דטרמיניסטי: כל שוט ברגעים נתונים (ברירת מחדל: התחלה, אמצע, סוף), בכל איכות, ב-1366×768.
//   TC3D_DIST=<בנייה> OUT=<תיקייה> node tests/opening/film_look.mjs [--q low,medium] [--shots 1,2] [--at 0.1,3,5.5]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const OUT = process.env.OUT || '/tmp/film_look';
fs.mkdirSync(OUT, { recursive: true });
const film = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/opening/film.json'), 'utf8'));
const shots = arg('shots', film.shots.map((_, i) => i).join()).split(',').map(Number);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const q of arg('q', 'low').split(',')) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.log('שגיאה:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /opening/.test(m.text())) console.log('קונסול:', m.text().slice(0, 300)); });
  await page.goto(server.url + `?test&nosave&rq=${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { polling: 400 });
  await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status'); return e && e.payload.film.index >= 0; }, null, { polling: 200 });
  await page.addStyleTag({ content: '.tco-skip,.tco-sound{visibility:hidden}' });
  await page.waitForTimeout(2500);
  for (const i of shots) {
    const S = film.shots[i], at = arg('at', '') ? arg('at').split(',').map(Number) : [0.15, S.dur / 2, S.dur - 0.3];
    const cum = film.shots.slice(0, i).reduce((a, s) => a + s.dur, 0); // הזמן של השוט בסרט: --sync — מריצים את העולם עד אליו (רכבות, אוניות)
    for (const t of at) {
      const p = await page.evaluate(([i, t, warm, cum]) => {
        const T = window.__TC3D, go = () => T.emit('opening:pose', { i, t });
        go(); T.step(Math.max(warm, Math.round((cum - T.state().t) * 60))); go(); for (let k = 0; k < 3; k++) T.step(1); go(); T.step(0);
        return T.events(20).reverse().find((e) => e.type === 'opening:posed').payload.plane;
      }, [i, t, t === at[0] ? 90 : 10, process.argv.includes('--sync') ? cum + t : 0]);
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__TC3D.render());
      const f = `${OUT}/${q}_${i}_${S.id}_${String(t.toFixed(1)).replace('.', '_')}.jpg`;
      await page.screenshot({ path: f, type: 'jpeg', quality: 82 });
      console.log(f, p ? `צמיגים ${p.main.toFixed(3)} · אף ${p.nose.toFixed(2)} · x ${p.x.toFixed(0)}` : '');
    }
  }
  await page.close();
}
await browser.close(); await server.close();

import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, hud, key } = g;
const fst = () => page.evaluate(() => { const f = document.querySelector('.tco-film'); const c = document.querySelector('.tco-film .tco-cap, .tco-film [class*=cap]'); return (f ? f.className + ' shot=' + f.dataset.shot : '-') + ' cap=' + (c ? c.innerText.replace(/\s+/g, ' ').slice(0, 90) : ''); });
await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click();
const t0 = Date.now();
for (let i = 0; i < 6; i++) { await sleep(5000); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', await fst()); await shot('s2_film_' + i); }
await key('Enter'); const ts = Date.now();
for (let i = 0; i < 4; i++) { await sleep(3000); console.log('אחרי דילוג', ((Date.now() - ts) / 1000).toFixed(0) + 's', await fst()); await shot('s2_skip_' + i); }
console.log('HUD:', await hud());
console.log('מטרה:', await page.evaluate(() => [...document.querySelectorAll('[class*=objective], [class*=obj], .tco-tip, [class*=tip]')].filter((e) => e.offsetParent).map((e) => e.className + ': ' + e.innerText.replace(/\s+/g, ' ').slice(0, 100)).join('\n')));
console.log(g.log.join('\n'));
await g.close();

import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
const st = () => page.evaluate(() => { const f = document.querySelector('.tco-film'); const ops = [...document.querySelectorAll('*')].find((e) => e.dataset && e.dataset.opening); let s = null; try { s = JSON.parse(ops.dataset.opening); } catch {} const cap = document.querySelector('.tco-film'); return { film: f && f.className, shot: f && f.dataset.shot, cap: cap && cap.innerText.replace(/\s+/g,' ').slice(0,80), op: s && { reason: s.reason, el: s.film && s.film.elapsed, i: s.film && s.film.i, mode: s.mode } }; });
const how = process.argv[2] || 'click';
if (how === 'click') { await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click(); }
else { await key('Enter'); await sleep(800); console.log('אחרי Enter 1:', JSON.stringify(await st())); await shot('s1c_after_enter1'); await key('Enter'); }
for (let t = 1; t <= 12; t++) { await sleep(t < 4 ? 1000 : 4000); const s = await st(); console.log(t, JSON.stringify(s)); if (t === 2 || t === 6 || t === 10) await shot('s1c_' + how + '_' + t); }
console.log(g.log.join('\n'));
await g.close();

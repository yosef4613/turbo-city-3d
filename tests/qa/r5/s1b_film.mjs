import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
const st = () => page.evaluate(() => { const f = document.querySelector('.tco-film'); const o = document.querySelector('[data-opening]'); let s = null; try { s = JSON.parse(o.dataset.opening); } catch {} return { film: f && f.className, shot: f && f.dataset.shot, op: s && { reason: s.reason, film: s.film, mode: s.mode, title: s.title && s.title.on } }; });
console.log('לפני:', JSON.stringify(await st()));
const how = process.argv[2] || 'click';
if (how === 'click') await page.getByText('משחק חדש').click(); else await key('Enter');
for (const t of [1, 3, 6, 10, 20, 30]) { await sleep(t === 1 ? 1000 : 3000); console.log(t, JSON.stringify(await st())); }
await shot('s1b_film_' + how);
console.log(g.log.join('\n'));
await g.close();

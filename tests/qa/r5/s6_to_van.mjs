import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click();
await sleep(4000); await key('Enter'); await sleep(3000); await key('ArrowDown', 100);
const sp = () => page.evaluate(() => { const t = document.getElementById('hud').innerText; const m = t.match(/(\d+)\s*קמ"ש/); const o = document.querySelector('.objective'); const tip = document.querySelector('.tco-tip'); const pr = [...document.querySelectorAll('[class*=prompt], [class*=hint]')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' ')).join('|'); return (m ? m[1] : '?') + ' קמ"ש · ' + (o ? o.innerText.replace(/\s+/g, ' ') : '') + ' · טיפ: ' + (tip ? tip.innerText.replace(/\s+/g, ' ') : '') + ' · ' + pr; });
await page.keyboard.down('KeyW');
for (let i = 0; i < 8; i++) { await sleep(2500); console.log('W', i, await sp()); if (i % 2 === 1) await shot('s6_w' + i); }
await page.keyboard.up('KeyW');
await g.close();

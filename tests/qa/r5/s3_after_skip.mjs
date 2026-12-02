import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click();
await sleep(4000);
await key('Enter');
const sp = () => page.evaluate(() => { const t = document.getElementById('hud').innerText; const m = t.match(/(\d+)\s*קמ"ש/); const o = document.querySelector('.objective'); return (m ? m[1] : '?') + ' קמ"ש · ' + (o ? o.innerText.replace(/\s+/g, ' ') : ''); });
for (let i = 0; i < 10; i++) { await sleep(2500); console.log(i, await sp()); if (i % 3 === 0) await shot('s3_idle_' + i); }
await g.close();

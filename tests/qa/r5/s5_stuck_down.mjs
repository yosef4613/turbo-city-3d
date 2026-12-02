import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
await page.getByText('משחק חדש').click(); await sleep(800); await page.getByText('משבצת ריקה').first().click();
await sleep(4000); await key('Enter'); await sleep(4000);
const sp = () => page.evaluate(() => { const t = document.getElementById('hud').innerText; const m = t.match(/(\d+)\s*קמ"ש/); return m ? +m[1] : -1; });
const a = []; for (let i = 0; i < 4; i++) { await sleep(1500); a.push(await sp()); }
console.log('בלי מקשים, אחרי דילוג:', a.join(','));
await key('ArrowDown', 100); await sleep(2500);
const b = []; for (let i = 0; i < 4; i++) { await sleep(1500); b.push(await sp()); }
console.log('אחרי לחיצה ושחרור של חץ למטה:', b.join(','));
await shot('s5_after_arrowdown');
await g.close();

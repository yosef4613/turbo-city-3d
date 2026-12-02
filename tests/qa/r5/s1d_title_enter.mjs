import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, key } = g;
const foc = () => page.evaluate(() => [...document.querySelectorAll('.focus')].map((e) => e.className + ':' + e.innerText.replace(/\s+/g, ' ').slice(0, 30)).join(' | ') + ' · active=' + (document.activeElement && document.activeElement.tagName + ':' + (document.activeElement.innerText || '').slice(0, 20)));
console.log('לפני:', await foc());
await key(process.argv[2] || 'Enter'); await sleep(1000);
console.log('אחרי:', await foc(), ' · פאנל משבצות:', await page.evaluate(() => !!document.querySelector('.tco-slots')), ' · תפריט פתוח:', await page.evaluate(() => document.querySelector('.menu') && document.querySelector('.menu').className));
await g.close();

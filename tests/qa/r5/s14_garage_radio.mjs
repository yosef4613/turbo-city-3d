// המוסך והרדיו במקלדת: R מחליף תחנה, P ליד המוסך פותח את אפליקציית המוסך, חצים/Enter בתוכה.
import { open, OUT } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 960, h: 540 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => window.__TC3D.step(n), n);
const tap = async (c, n = 4) => { await page.keyboard.down(c); await step(2); await page.keyboard.up(c); await step(n); };
const radio = () => ev(() => { const T = window.__TC3D, A = T.api('audio'); const np = A.nowPlaying ? A.nowPlaying() : null; return { st: A.station(), np: np && (np.title || np.name || JSON.stringify(np).slice(0, 60)), hud: [...document.querySelectorAll('#hud [class*=radio]')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' ')).join('|').slice(0, 120) }; });
const ph = () => ev(() => { const r = document.querySelector('.phone-wrap'); const f = r && r.querySelector('.focus'); return { on: !!(r && r.classList.contains('on')), focus: f ? f.innerText.replace(/\s+/g, ' ').slice(0, 40) : null, text: r ? r.innerText.replace(/\s+/g, ' ').slice(0, 260) : '' }; });
// m01 הושלמה (קיצור), ליד המוסך ברכב
const upto = process.argv[2] || 'm01';
await ev((upto) => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(60); if (id === upto) break; } T.step(60 * 90); T.api('player').teleport(1400, 2192, 0); T.step(120); }, upto);
console.log('טלפון לפני:', JSON.stringify(await ph()));
console.log('רדיו בהתחלה', JSON.stringify(await radio()));
for (let i = 0; i < 5; i++) { await tap('KeyR', 60); console.log('R', i, JSON.stringify(await radio())); }
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s14_${upto}_radio.png` });
const gv = await ev(() => { const g = window.__TC3D.api('economy').garageView ? window.__TC3D.api('economy').garageView() : null; return g && { open: g.open, near: g.near, name: g.name }; });
console.log('garageView', JSON.stringify(gv));
await tap('KeyP', 30);
let s = await ph(); console.log('P ליד המוסך:', JSON.stringify(s));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s14_${upto}_garage_app.png` });
for (let i = 0; i < 4; i++) { await tap('ArrowDown', 6); s = await ph(); console.log('↓', s.focus); }
await tap('Enter', 30); s = await ph(); console.log('Enter:', s.text.slice(0, 200));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s14_${upto}_garage_item.png` });
await tap('Backspace', 10); s = await ph(); console.log('Backspace:', s.focus, s.text.slice(0, 80));
await tap('KeyP', 10); s = await ph(); console.log('סגירה P:', s.on);
const errs = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v[0].error));
console.log('שגיאות מערכת', JSON.stringify(errs), g.log.slice(0, 5).join('\n'));
await g.close();

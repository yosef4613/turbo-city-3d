// הטלפון ליד המוסך: האם הוא נפתח לבד, והאם P סוגר אותו (ולא נפתח שוב מיד)
import { open } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
const on = () => ev(() => { const r = document.querySelector('.phone-wrap'); if (r.classList.contains('on')) { window.__lastPh = r.innerText.replace(/\s+/g, ' ').slice(0, 140); return true; } return false; });
await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(60); } T.step(60 * 90); T.api('player').teleport(1300, 2300, 0); T.step(60); });
console.log('רחוק מהמוסך: טלפון', await on());
await ev(() => { const T = window.__TC3D; T.api('player').teleport(1400, 2192, 0); });
const seq = [];
for (let i = 0; i < 12; i++) { await ev(() => window.__TC3D.step(10)); seq.push(await on() ? 1 : 0); }
console.log('הגעה למוסך (כל 10 צעדים):', seq.join(''), await ev(() => window.__lastPh));
for (let r = 0; r < 3; r++) {
  await page.keyboard.down('KeyP'); await ev(() => window.__TC3D.step(2)); await page.keyboard.up('KeyP');
  const s = []; for (let i = 0; i < 12; i++) { await ev(() => window.__TC3D.step(10)); s.push(await on() ? 1 : 0); }
  console.log(`P #${r + 1}:`, s.join(''), await ev(() => window.__lastPh));
}
// יוצאים מהרכב ליד המוסך, ושוב
await page.keyboard.down('KeyF'); await ev(() => window.__TC3D.step(2)); await page.keyboard.up('KeyF'); await ev(() => window.__TC3D.step(120));
console.log('אחרי יציאה מהרכב: טלפון', await on(), await ev(() => window.__TC3D.api('player').mode()));
await page.keyboard.down('KeyW'); for (let i = 0; i < 20; i++) await ev(() => window.__TC3D.step(10)); await page.keyboard.up('KeyW');
console.log('אחרי הליכה: טלפון', await on());
await g.close();

// חלון "לנסות שוב?" שלא נענה — האם הוא נשאר על המסך גם אחרי שמתחילים משימה אחרת?
import { open } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
const ch = () => ev(() => { const c = document.querySelector('.choice.on'); return c ? c.innerText.replace(/\s+/g, ' ').slice(0, 60) : null; });
await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(30); } M.start('m04', { force: true }); T.step(300); M.fail('qa'); T.step(60); });
console.log('אחרי כישלון m04:', await ch(), JSON.stringify(await ev(() => window.__TC3D.state().missions.retry)));
await ev(() => { const T = window.__TC3D; T.api('missions').start('m05', { force: true }); T.step(60 * 60); });
console.log('דקה אחרי ש-m05 התחילה:', await ch(), '· פעילה:', await ev(() => (window.__TC3D.api('missions').active() || {}).id));
await page.keyboard.down('Digit1'); await ev(() => window.__TC3D.step(3)); await page.keyboard.up('Digit1'); await ev(() => window.__TC3D.step(30));
console.log('אחרי 1:', await ch(), '· פעילה:', await ev(() => (window.__TC3D.api('missions').active() || {}).id));
await g.close();
// חלק ב: כשהחלון פתוח — האם חץ למעלה עדיין מאיץ את הרכב?
{
  const g2 = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
  const p = g2.page, e2 = (fn, a) => p.evaluate(fn, a);
  await e2(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(30); } M.start('m04', { force: true }); T.step(300); M.fail('qa'); T.step(60); });
  const sp = () => e2(() => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v ? Math.round(Math.abs(v.speed) * 3.6) : -1; });
  const open1 = await e2(() => !!document.querySelector('.choice.on'));
  await p.keyboard.down('ArrowUp'); for (let i = 0; i < 30; i++) await e2(() => window.__TC3D.step(6)); const a = await sp(); await p.keyboard.up('ArrowUp');
  await e2(() => window.__TC3D.step(240));
  await p.keyboard.down('KeyW'); for (let i = 0; i < 30; i++) await e2(() => window.__TC3D.step(6)); const b = await sp(); await p.keyboard.up('KeyW');
  console.log(`חלון פתוח=${open1} · ↑ 3 שנ': ${a} קמ"ש · W 3 שנ': ${b} קמ"ש · עדיין פתוח=${await e2(() => !!document.querySelector('.choice.on'))}`);
  await g2.close();
}

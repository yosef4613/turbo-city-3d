import { open } from './lib.mjs';
const [w, h] = (process.argv[2] || '960x540').split('x').map(Number);
const g = await open('?test&run&nosave', { w, h });
const { page, sleep, shot } = g;
const s = () => page.evaluate(() => { const T = window.__TC3D; const st = T.state(); return { tick: st.tick, mode: st.mode, title: !!document.querySelector('.menu.on'), p: T.api('player').mode(), v: T.api('player').vehicle() }; });
console.log(await s()); const a = (await s()).tick; await sleep(10000); const b = await s(); console.log(b, 'צעדים ב-10 שנ׳:', b.tick - a);
await shot('s7_test_run');
await g.close();

// רכב משימה שטבע בנהר ליד המוסך (m02, הדרכה) → "הרכב הושבת" → "נסה שוב" (מקש 1) — האם יוצאים מהמים ואפשר לנסוע.
// כמו בריצת הבוט: m02 מתחילה ליד המוסך, ומשם הטנדר נכנס לנהר.
import { open, stepState, keyState, OUT } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 960, h: 540 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => window.__TC3D.step(n), n);
const tapKey = async (c) => { await page.keyboard.down(c); await step(2); await page.keyboard.up(c); await step(2); };
const info = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid);
  const ch = document.querySelector('.choice.on');
  return { a: a ? a.id + ':' + a.stepId + ' "' + a.objective + '"' : null, vid, dmg: v ? +v.damage.toFixed(2) : null, wet: tm ? !!tm.inWater : null, pos: v ? [Math.round(v.x), +v.y.toFixed(1), Math.round(v.z)] : null, mode: P.mode(), choice: ch ? ch.innerText.replace(/\s+/g, ' ').slice(0, 70) : null, retry: T.state().missions.retry };
});
// m01 (קיצור) → ברכב ליד המוסך → G מתחיל את m02 (כמו שחקן)
await ev(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m01', { force: true }); T.step(5); M.complete(); T.step(60 * 40); });
for (let k = 0; k < 30; k++) { const s = await ev(() => { const T = window.__TC3D; const av = T.api('missions').available().find((a) => a.id === 'm02'); return av ? { x: av.x, z: av.z } : null; }); if (s) { console.log('m02 זמינה ב-', JSON.stringify(s)); await ev((s) => { const T = window.__TC3D; T.api('player').teleport(s.x + 3, s.z, 0); T.step(60); }, s); break; } await step(600); }
await tapKey('KeyG'); await step(120);
for (let k = 0; k < 20; k++) { const s = await ev(() => { const a = window.__TC3D.api('missions').active(); return a && (a.intro || a.type === 'talk'); }); if (!s) break; await step(300); }
console.log('m02:', JSON.stringify(await info()));
// מים קרובים
const wp = await ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), vid = P.vehicle(), v = V.get(vid);
  for (let d = 10; d < 600; d += 5) for (let i = 0; i < 48; i++) { const h = (i / 48) * Math.PI * 2, x = v.x + Math.sin(h) * d, z = v.z - Math.cos(h) * d; if (W.isWater(x, z)) { const x0 = v.x + Math.sin(h) * (d - 40), z0 = v.z - Math.cos(h) * (d - 40); V.teleport(vid, { x: x0, z: z0, heading: h }); T.step(30); T.render(); return { d, h: +h.toFixed(2), water: [Math.round(x), Math.round(z)] }; } } return null; });
console.log('מים:', JSON.stringify(wp));
await page.screenshot({ path: `${OUT}/s16_bank.png` });
{ const ks = keyState(page); await ks.set('up', true); for (let k = 0; k < 40; k++) { await step(6); } await ks.off(); }
for (let k = 0; k < 40; k++) { await step(15); const s = await info(); if (!s.a || s.choice) break; }
const b1 = await info(); console.log('אחרי הכניסה למים:', JSON.stringify(b1));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s16_drowned.png` });
await tapKey('Digit1'); await step(180);
const b2 = await info(); console.log('אחרי "נסה שוב" (1):', JSON.stringify(b2));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s16_retry.png` });
const a = await stepState(page, 0);
{ const ks = keyState(page); await ks.set('up', true); for (let k = 0; k < 30; k++) await step(6); await ks.off(); }
const b = await stepState(page, 0);
console.log('נסיעה אחרי נסה שוב:', Math.round(Math.hypot(b.x - a.x, b.z - a.z)), 'מ׳ ב-3 שנ׳');
console.log(JSON.stringify(await info()));
await g.close();

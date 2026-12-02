// תלונה 2 מחוץ להדרכה: m04 (הגרר) — (א) ריסוק בבניין עד השבתה, (ב) נפילה לנהר. מצופה: "הרכב הושבת" + נסה שוב, ושאפשר להמשיך.
// מקלדת אמיתית לנהיגה ולבחירה; קיצורים: start force, enter, טלפורט של הגרר למקום הניסוי, setDamageMul 5.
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
  return { a: a ? a.id + ':' + a.stepId + ' "' + a.objective + '"' : null, vid, type: v ? v.type : null, dmg: v ? +v.damage.toFixed(2) : null, wet: tm ? !!tm.inWater : null, pos: v ? [Math.round(v.x), +v.y.toFixed(1), Math.round(v.z)] : null, mode: P.mode(), choice: ch ? ch.innerText.replace(/\s+/g, ' ').slice(0, 70) : null, retry: !!T.state().missions.retry };
});
async function startTow() {
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); for (const id of ['m01', 'm02', 'm03']) if (!M.isDone(id)) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(30); } M.start('m04', { force: true }); T.step(120); });
  for (let k = 0; k < 20; k++) {
    const r = await ev(() => { const T = window.__TC3D, a = T.api('missions').active(); if (!a) return 'none'; if (a.intro || a.type === 'talk') { T.step(300); return 'wait'; }
      const V = T.api('vehicles'), P = T.api('player'); const vid = a.needVid || (a.target ? V.nearest(a.target.x, a.target.z, 10, (o) => o.type === 'tow' || /tow/.test(o.type)) || V.nearest(a.target.x, a.target.z, 10) : null);
      if (vid && vid !== P.vehicle()) { if (P.vehicle()) { P.exit(); T.step(90); } P.enter(vid); T.step(120); return 'entered ' + vid; }
      return 'ok'; });
    if (r === 'ok' || r === 'none') break;
  }
  return info();
}
const ks = keyState(page);
// ===== א: ריסוק =====
console.log('א: התחלה', JSON.stringify(await startTow()));
const box = await ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), vid = P.vehicle();
  V.teleport(vid, { x: 1869, z: 3330, heading: 0 }); T.step(30); V.setDamageMul(vid, 5);
  const bs = (C.collidersNear(1869, 3330, 150) || []).filter((b) => b.maxX - b.minX > 10 && b.maxZ - b.minZ > 10 && !b.rail);
  const b = bs[0]; return b && { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, hx: (b.maxX - b.minX) / 2, hz: (b.maxZ - b.minZ) / 2 }; });
console.log('   בניין', JSON.stringify(box));
for (let r = 0; r < 30 && box; r++) {
  await ks.off();
  const ok = await ev(([b, r]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(); if (!vid) return false;
    const side = r % 4, dx = [1, 0, -1, 0][side], dz = [0, 1, 0, -1][side];
    V.teleport(vid, { x: b.cx + dx * (b.hx + 30), z: b.cz + dz * (b.hz + 30), heading: Math.atan2(-dx, dz) }); T.step(30); return true; }, [box, r]);
  if (!ok) break;
  await ks.set('up', true); let mx = 0;
  for (let k = 0; k < 60; k++) { const st = await stepState(page, 6); mx = Math.max(mx, st.spd); if (mx > 5 && Math.abs(st.spd) < 1) break; }
  await ks.set('up', false); await step(60);
  const s = await info();
  console.log(`   סיבוב ${r}: שיא ${Math.round(mx * 3.6)} קמ"ש dmg=${s.dmg} a=${s.a} choice=${s.choice}`);
  if (!s.a || s.choice) break;
}
await ks.off();
const a1 = await info(); console.log('   אחרי ריסוק', JSON.stringify(a1));
console.log('   אירועים', JSON.stringify(await ev(() => window.__TC3D.events(600).filter((e) => /mission:failed|vehicle:destroyed/.test(e.type)).slice(-4).map((e) => e.type + JSON.stringify(e.payload)))));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s17_a_wrecked.png` });
await tapKey('Digit1'); await step(240);
const a2 = await info(); console.log('   אחרי "נסה שוב" (1)', JSON.stringify(a2));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s17_a_retry.png` });
{ const p0 = await stepState(page, 0); await ks.set('up', true); for (let k = 0; k < 30; k++) await step(6); await ks.off(); const p1 = await stepState(page, 0); console.log('   נסיעה אחרי נסה שוב:', Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z)), 'מ׳ ב-3 שנ׳'); }
if (process.argv[2] === 'a') { await g.close(); process.exit(0); }
// ===== ב: נהר =====
console.log('ב: התחלה', JSON.stringify(await startTow()));
const wp = await ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), vid = P.vehicle(); const v = V.get(vid);
  for (let d = 10; d < 800; d += 5) for (let i = 0; i < 48; i++) { const h = (i / 48) * Math.PI * 2, x = v.x + Math.sin(h) * d, z = v.z - Math.cos(h) * d; if (W.isWater(x, z) && W.isWater(x + Math.sin(h) * 20, z - Math.cos(h) * 20)) { V.teleport(vid, { x: v.x + Math.sin(h) * (d - 30), z: v.z - Math.cos(h) * (d - 30), heading: h }); T.step(30); return { d, water: [Math.round(x), Math.round(z)] }; } } return null; });
console.log('   מים', JSON.stringify(wp));
await ks.set('up', true); for (let k = 0; k < 50; k++) await step(6); await ks.off();
for (let k = 0; k < 40; k++) { await step(15); const s = await info(); if (!s.a || s.choice) break; }
const b1 = await info(); console.log('   אחרי הנהר', JSON.stringify(b1));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s17_b_drowned.png` });
await tapKey('Digit1'); await step(240);
const b2 = await info(); console.log('   אחרי "נסה שוב" (1)', JSON.stringify(b2));
await ev(() => window.__TC3D.render()); await page.screenshot({ path: `${OUT}/s17_b_retry.png` });
{ const p0 = await stepState(page, 0); await ks.set('up', true); for (let k = 0; k < 30; k++) await step(6); await ks.off(); const p1 = await stepState(page, 0); console.log('   נסיעה אחרי נסה שוב:', Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z)), 'מ׳ ב-3 שנ׳', JSON.stringify(await info())); }
await g.close();

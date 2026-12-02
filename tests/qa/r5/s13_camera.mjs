// תלונה 5: המצלמה גבוהה מספיק — רואים רכב שנמצא לפניך (מכונית, אוטובוס/משאית). נהיגה במקלדת אחרי רכב תנועה.
import { open, stepState, keyState, OUT } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 960, h: 540 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
await ev(() => { const T = window.__TC3D; T.api('player').teleport(2000, 1800, 0); T.step(600); });
for (const kind of ['sedan|hatch|suv|taxi|minivan|pickup', 'bus|truck|van']) {
  const tgt = await ev((re) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), me = P.position();
    const l = V.list().filter((v) => v.driver === 'ai' && new RegExp(re).test(v.type) && Math.abs(v.speed) > 3).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
    const v = l[0]; if (!v) return null;
    const vid = P.vehicle();
    T.api('vehicles').teleport(vid, { x: v.x - Math.sin(v.heading) * 14, z: v.z + Math.cos(v.heading) * 14, heading: v.heading }); T.step(10);
    return { id: v.id, type: v.type };
  }, kind);
  console.log('רכב לפני:', JSON.stringify(tgt));
  if (!tgt) continue;
  // נוסעים אחריו במקלדת ~4 שנ׳: הגה לפי הכיוון אליו, מהירות לפי מרחק
  const ks = keyState(page);
  for (let k = 0; k < 60; k++) {
    const r = await ev((id) => { const T = window.__TC3D; T.step(4); const V = T.api('vehicles'), P = T.api('player'), me = V.get(P.vehicle()), v = V.get(id); if (!v) return null; const d = Math.hypot(v.x - me.x, v.z - me.z); let e = Math.atan2(v.x - me.x, -(v.z - me.z)) - me.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); return { d, e, spd: me.speed, vs: v.speed }; }, tgt.id);
    if (!r) break;
    await ks.set('up', r.d > 12 && r.spd < r.vs + 3); await ks.set('down', r.d < 8);
    await ks.set('left', r.e < -0.05); await ks.set('right', r.e > 0.05);
  }
  await ks.off();
  const d = await ev((id) => { const T = window.__TC3D, V = T.api('vehicles'), me = V.get(T.api('player').vehicle()), v = V.get(id); T.render(); T.render(); return v ? Math.round(Math.hypot(v.x - me.x, v.z - me.z)) : null; }, tgt.id);
  console.log('   מרחק בצילום', d);
  await page.screenshot({ path: `${OUT}/s13_follow_${tgt.type}.png` });
}
await g.close();

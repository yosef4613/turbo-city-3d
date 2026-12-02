// הבוט נתקע פעמיים (m01, m06) בקצה הצפוני של גשר כביש הטבעת המערבי, ליד (1085–1154, 2223–2240).
// נוסעים במקלדת במסלול של ה-GPS מדרום לצפון ובחזרה, ומתעדים מהירות, גובה, התנגשויות ומקום עצירה.
import { open, driveLine, OUT } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 960, h: 540 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
for (const [from, to, name] of [[[1266, 2499], [1050, 2014], 'דרום→צפון (m01/m06)'], [[1050, 2014], [1266, 2499], 'צפון→דרום']]) {
  const route = await ev(([a, b]) => window.__TC3D.api('city').route({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }), [from, to]);
  await ev((r) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); const h = Math.atan2(r[2][0] - r[0][0], -(r[2][1] - r[0][1])); const vid = P.vehicle(); V.teleport(vid, { x: r[0][0], z: r[0][1], heading: h }); V.repair(vid); T.step(60); }, route);
  const seq0 = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
  let still = 0;
  const S = await driveLine(page, route, { speed: 19, N: 4, max: 700, until: (s, out) => { if (out.length % 25 === 0) console.log('   ', Math.round(s.x), Math.round(s.z), 'y' + s.y.toFixed(1), Math.round(s.spd * 3.6) + 'קמ"ש'); still = Math.abs(s.spd) < 1 && out.length > 30 ? still + 1 : 0; return still > 40; } });
  const cols = await ev((s0) => window.__TC3D.events(500).filter((e) => e.seq > s0 && /collision|airborne|landed/.test(e.type)).map((e) => e.type + ' ' + JSON.stringify(e.payload).slice(0, 110)), seq0);
  const slow = S.filter((s, i) => i > 20 && Math.abs(s.spd) < 2).map((s) => [Math.round(s.x), Math.round(s.z), +s.y.toFixed(1)]);
  const last = S[S.length - 1], end = route[route.length - 1];
  console.log(name, '· דגימות', S.length, '· הגיע:', Math.hypot(end[0] - last.x, end[1] - last.z) < 15, '· עצירות:', JSON.stringify(slow.slice(0, 6)), '· נזק', (last.dmg || 0).toFixed(2));
  console.log('   אירועים:', cols.slice(0, 8).join(' | '));
  // הקטע ליד הצומת: גובה ומהירות
  const near = S.filter((s) => s.x > 1060 && s.x < 1180 && s.z > 2200 && s.z < 2270).map((s) => `${Math.round(s.x)},${Math.round(s.z)} y${s.y.toFixed(1)} ${Math.round(s.spd * 3.6)}קמ"ש p${s.pitch}`);
  console.log('   ליד הקצה הצפוני:', near.filter((_, i) => i % 3 === 0).slice(0, 14).join(' · '));
  if (slow.length) { await ev(() => { window.__TC3D.render(); window.__TC3D.render(); }); }
}
// צילום של הקצה הצפוני מלמעלה
await ev(() => { const T = window.__TC3D; T.api('render').setCameraOverride({ x: 1120, y: 40, z: 2300, lx: 1120, ly: 2, lz: 2225, fov: 60 }); T.step(2); T.render(); T.render(); });
await page.screenshot({ path: `${OUT}/s19_north_end.png` });
await ev(() => { const T = window.__TC3D; T.api('render').setCameraOverride({ x: 1050, y: 12, z: 2200, lx: 1150, ly: 3, lz: 2240, fov: 60 }); T.step(2); T.render(); T.render(); });
await page.screenshot({ path: `${OUT}/s19_north_end_side.png` });
await g.close();

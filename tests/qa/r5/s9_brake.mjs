// תלונה 3: בלימה ב-Space — נוסעים במקלדת ל-80 קמ"ש בכביש הטבעת וסופרים מרחק וזמן עד עצירה (Space / S / שניהם)
import { open, driveLine, stepState, keyState } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 480, h: 270 });
const { page } = g;
const route = await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), s = T.api('world').poi('ring_road_north'), nr = C.nearestRoad(s.x, s.z, 50);
  return C.route({ x: nr.x, z: nr.z }, { x: 3420, z: 578 });
});
const res = [];
for (const [name, keys, vt] of [['Space', ['handbrake'], 'oldpickup'], ['S', ['down'], 'oldpickup'], ['Space+S', ['handbrake', 'down'], 'oldpickup'], ['Space', ['handbrake'], 'sedan']]) {
  // הרכב של השחקן בתחילת המסלול
  await page.evaluate(([r, vt]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    const [a, b] = [r[0], r[3]], h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    const cur = P.vehicle(); if (cur) { P.exit(); T.step(60); V.despawn(cur); }
    const vid = V.spawn(vt, { x: a[0], z: a[1], heading: h }); T.step(5); P.enter(vid); T.step(60);
  }, [route, vt]);
  let reached = null;
  const S = await driveLine(page, route, { speed: 26, N: 3, until: (s) => s.spd * 3.6 >= 80 && (reached = s) });
  if (!reached) { console.log(name, 'לא הגיע ל-80'); continue; }
  const ks = keyState(page);
  for (const k of keys) await ks.set(k, true);
  let t = 0, last = reached, minRollPitch = 0;
  while (t < 600) { const s = await stepState(page, 2); t += 2; last = s; minRollPitch = Math.max(minRollPitch, Math.abs(s.roll || 0)); if (Math.abs(s.spd) < 0.3) break; }
  await ks.off();
  const d = Math.hypot(last.x - reached.x, last.z - reached.z), dh = Math.abs(((last.h - reached.h + 9.42) % 6.283) - 3.14);
  const r = { brake: name, car: vt, from: Math.round(reached.spd * 3.6), meters: +d.toFixed(1), secs: +(t / 60).toFixed(2), headingChangeDeg: Math.round((dh * 180) / Math.PI), maxRoll: minRollPitch };
  res.push(r); console.log(JSON.stringify(r));
}
console.log(g.log.slice(0, 5).join('\n'));
await g.close();

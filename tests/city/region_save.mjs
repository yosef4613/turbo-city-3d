#!/usr/bin/env node
// שמירה בתוך אזור רחוק (core/far_region.js): אחרי טעינת הדף מחדש האזור כבר בנוי כשמסך הטעינה יורד — הצפון, הספארי והפארק.
import { arg, ok, start } from '../safari/lib.mjs';
const T = await start({ query: 'realidle&persist', viewport: { width: 320, height: 200 } }), { E, page } = T, url = page.url().replace('nosave&', '').replace('&&', '&');
const AT = { north: [1745, -690], safari: [3880, 2640], funpark: [850, 1492] };
for (const id of (arg('only') || 'north,safari,funpark').split(',')) {
  await E(([x, z]) => { const P = __TC3D.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x, z, 0); __TC3D.engine.loop.step(10, false); __TC3D.save('auto'); }, AT[id]);
  await page.goto(url); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const r = await E(() => { const p = __TC3D.api('player').position(); return { x: Math.round(p.x), z: Math.round(p.z), r: Object.fromEntries(Object.entries(__TC3D.regions()).map(([k, v]) => [k, v.state])) }; });
  ok(`שמירה ב-${id}: בנוי מיד אחרי הטעינה`, Math.hypot(r.x - AT[id][0], r.z - AT[id][1]) < 30 && r.r[id] === 'ready' && (id !== 'funpark' || r.r['funpark-walls'] === 'ready'), r);
}
await T.end();

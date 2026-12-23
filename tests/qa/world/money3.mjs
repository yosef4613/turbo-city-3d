// ביקורת כסף (מכונה 61) 3: האם השדרוג מורגש? 0–100, 400 מ', בלימה מ-100 — רמה 0 מול 1/2/3 ועם ניטרו, במגרש הניסוי.
import { start } from './lib.mjs';
const t0 = Date.now();
const g = await start({ view: [96, 64] });
await g.page.goto(g.server.url + '?test=vehicles&seed=1&tod=12&quality=low');
await g.page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
console.log('עלה', Math.round((Date.now() - t0) / 1000), 'שנ׳');
await g.ev(() => {
  const T = window.__TC3D, V = T.api('vehicles');
  for (const v of V.list()) if (v.driver === 'none') V.despawn(v.id);
  T.api('render').setCameraOverride({ x: 0, y: 3000, z: 0, lx: 0, ly: 6000, lz: 1, fov: 10 });
});
const run = (type, l, boost) => g.ev(([type, l, boost]) => {
  const T = window.__TC3D, V = T.api('vehicles'), K = 6;
  const id = V.spawn(type, V.testGround().spots.lane(1), { driver: 'ai' }); V.physicsMode(id, 'full'); V.setUpgrades(id, { engine: l, brakes: l, grip: l, nitro: l }); T.stepOnly(2);
  let t100 = null, n = 0, d400 = null, k400 = 0, pk = 0, pd = 0; const p0 = V.get(id);
  V.setControls(id, { throttle: 1, boost: boost ? 1 : 0 });
  while (n < 60 * 25 && (t100 == null || d400 == null)) {
    T.stepOnly(K); n += K; const s = V.state(id), d = Math.hypot(s.x - p0.x, s.z - p0.z), k = s.speed * 3.6;
    if (t100 == null && k >= 100) t100 = (n - K * (k - 100) / Math.max(0.01, k - pk)) / 60;
    if (d400 == null && d >= 400) { d400 = (n - K * (d - 400) / Math.max(0.01, d - pd)) / 60; k400 = k; }
    pk = k; pd = d;
  }
  const a = V.get(id), v0 = V.state(id).speed; V.setControls(id, { brake: 1 }); let m = 0; while (V.state(id).speed > 0.3 && m < 900) { T.stepOnly(K); m += K; }
  const b = V.get(id); V.despawn(id);
  const f = (x, k = 2) => x == null ? null : +x.toFixed(k);
  return { t100: f(t100), t400: f(d400), kmh400: f(k400, 0), decel: f(v0 * v0 / 2 / Math.hypot(a.x - b.x, a.z - b.z)) };
}, [type, l, boost]);
for (const type of (process.env.TYPES || 'minivan,sport').split(',')) for (const [l, b] of [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1]]) console.log(type, 'רמה', l, b ? '+ניטרו' : '', JSON.stringify(await run(type, l, b)));
await g.end();

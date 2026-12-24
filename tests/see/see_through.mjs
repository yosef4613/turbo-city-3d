// רואים את הפנים מבחוץ ואת הרחוב מבפנים (src/shared/see_through.js), בלולאה האמיתית: ליד הדלת החדר מצולם פעם אחת; בכניסה הרחוב
// מצולם ונראה בפתחים; ביציאה הכול יורד; המצלמה, השחקן והשכבות חוזרים; בלי תוכנית שיידר חדשה בזמן הצילום.
//   TC3D_DIST=<build> node tests/see/see_through.mjs [--ids shop:bakery,rooms:fire:main]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), IDS = (av.includes('--ids') ? av[av.indexOf('--ids') + 1] : 'shop:cafe,rooms:cityhall:main,mall:1').split(',');
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.setDefaultTimeout(240000);
let bad = 0; const errs = [], ok = (t, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); if (!c) bad++; }, sl = (ms) => new Promise((r) => setTimeout(r, ms));
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /הפנים מבחוץ|הרחוב מבפנים|צילום/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await p.goto(server.url + '?test&run&realidle&nosave&nomenu&rsoft=0&rweak=1&rq=low&tod=12');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const list = await p.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), C = T.api('city'), L = {}; T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit();
  C.mall().gates().forEach((g, i) => { L['mall:' + i] = { x: g.x, z: g.z, out: g.out, key: 'mall' }; });
  for (const q of C.rooms().places()) for (const d of q.doors) L['rooms:' + q.id + ':' + d.id] = { x: d.sill[0], z: d.sill[1], out: d.out, key: 'rooms:' + q.id + ':' + d.id };
  for (const d of C.inside().doors()) L['shop:' + d.brand] ||= { x: d.x, z: d.z, out: [d.nx, d.nz], key: 'shop:' + d.brand };
  return L;
});
const st = () => p.evaluate(() => { const T = window.__TC3D, R = T.api('render'), c = R.camera(), S = R.scene(), f = (n) => { let v = false; S.traverse((o) => { if (o.name === n && o.visible) v = true; }); return v; }; return { see: T.api('city').see(), layer: c.layers.mask, near: c.near, progs: R.renderer().info.programs.length, inside: f('see-inside'), street: f('see-street') }; });
for (const id of IDS) {
  const d = list[id]; if (!d) { ok(id + ': יש דלת כזאת', false); continue; }
  const s0 = await st();
  await p.evaluate((d) => { const T = window.__TC3D, [ox, oz] = d.out; T.api('player').teleport(d.x + ox * 5.5 - oz * 0.5, d.z + oz * 5.5 + ox * 0.5, Math.atan2(-ox, oz)); }, d);
  let s = null, on = false; for (let i = 0; i < 60 && !on; i++) { await sl(700); s = await st(); on = s.see.shots.some((q) => q[0] === d.key && q[1]) && s.inside; }
  ok(`${id}: מבחוץ רואים את החדר עצמו`, on, JSON.stringify(s.see.shots.map((q) => q[0])));
  ok(`${id}: המצלמה והשכבות חזרו אחרי הצילום`, s.layer === 1 && Math.abs(s.near - s0.near) < 0.01, `near ${s.near}`);
  await p.evaluate((d) => { const T = window.__TC3D, [ox, oz] = d.out; T.api('player').teleport(d.x + ox * 2.8, d.z + oz * 2.8, Math.atan2(-ox, oz)); }, d); await sl(400);
  await p.evaluate(() => window.__TC3D.input.hold('up')); for (let i = 0; i < 60; i++) { await sl(250); s = await st(); if (s.layer !== 1) break; } await p.evaluate(() => window.__TC3D.input.release('up')); for (let i = 0; i < 60 && !s.street; i++) { await sl(300); s = await st(); } // השכבה מתחלפת לפני שהמבנה גמר להיבנות
  ok(`${id}: מבפנים רואים את הרחוב`, s.layer !== 1 && !!s.see.street && s.see.panes > 0 && s.street, JSON.stringify(s.see.street));
  await p.evaluate(async () => { const T = window.__TC3D, C = T.api('city'); for (const k of ['rooms', 'mall', 'inside']) { if (T.api('render').camera().layers.mask === 1) break; try { await C[k]().exit(); } catch { /* */ } } });
  for (let i = 0; i < 40; i++) { await sl(250); s = await st(); if (s.layer === 1) break; } await sl(600); s = await st();
  const pl = await p.evaluate(() => { const P = window.__TC3D.api('player'); return P.mode(); });
  ok(`${id}: ביציאה הכול יורד, והמצלמה כמו קודם`, s.layer === 1 && !s.street && s.see.panes === 0 && Math.abs(s.near - s0.near) < 0.01 && pl === 'foot', `near ${s.near}`);
}
// רחוב צר או פינה: מול חנות אחת, כשהדלת של אחרת קרובה יותר — בשתיהן רואים דלת (city/inside: seconds)
{
  const two = await p.evaluate(() => { const T = window.__TC3D, D = T.api('city').inside().doors(); for (const d of D) { const x = d.x + d.nx * 5.5, z = d.z + d.nz * 5.5; for (const q of D) if (q !== d && Math.hypot(q.x - x, q.z - z) < 5 && (x - q.x) * q.nx + (z - q.z) * q.nz > 1) { T.api('player').teleport(x, z, 0); return { at: d.brand, x: d.x - d.nx * 1.02, z: d.z - d.nz * 1.02 }; } } return null; });
  let seen = false; for (let i = 0; i < 20 && two && !seen; i++) { await sl(400); seen = await p.evaluate((w) => { let v = false; window.__TC3D.api('render').scene().traverseVisible((o) => { if (/^inside-street-door/.test(o.name) && Math.hypot(o.position.x - w.x, o.position.z - w.z) < 0.1) v = true; }); return v; }, two); }
  ok('שתי חנויות סמוכות: גם בחנות שממול רואים דלת', seen, two && two.at);
}
ok('אין שגיאות', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);

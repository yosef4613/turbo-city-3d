#!/usr/bin/env node
// 12 המקומות של r8-rooms בלולאה האמיתית (בבדיקות סינכרוניות הצילום דרך הדלת כבוי): מבחוץ רואים את החדר עצמו, ומבפנים את הרחוב.
//   TC3D_DIST=<בנייה> node tests/city/rooms_made_see.mjs [bakery …] [--shots תיקייה]
import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), si = av.indexOf('--shots'), SH = si < 0 ? '' : av[si + 1], only = av.filter((a, i) => !a.startsWith('--') && i !== si + 1 || (si < 0 && !a.startsWith('--')));
const ids = only.length ? only : ['bakery', 'printhouse', 'library', 'busstation', 'icefactory', 'choco', 'carpentry', 'pitstop', 'squaretower', 'aircargo', 'power', 'community'];
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(x)}`); };
const server = await serve(process.env.TC3D_DIST || 'dist', 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 720, height: 405 } }); p.setDefaultTimeout(240000); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(server.url + '?test&run&realidle&nosave&nomenu&rq=low&tod=12'); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
await p.addStyleTag({ content: '.tcui{display:none!important}' });
await p.evaluate(() => { const T = window.__TC3D, P = T.api('player'); T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit(); });
for (const id of ids) {
  const r = await p.evaluate(async (id) => { const T = window.__TC3D, P = T.api('player'), C = T.api('city'), RM = C.rooms(), sl = (ms) => new Promise((q) => setTimeout(q, ms)), d = RM.places().find((q) => q.id === id).doors[0], at = (k) => P.teleport(d.x + d.out[0] * k, d.z + d.out[1] * k, d.heading); at(9); await sl(500); at(3.4); const key = 'rooms:' + id + ':main', on = () => C.see().shots.some((s) => s[0] === key && s[1]), t0 = performance.now(); while (!on() && performance.now() - t0 < 45000) await sl(300); await sl(900); return { on: on(), sec: +((performance.now() - t0) / 1000).toFixed(1) }; }, id);
  ok(id + ': מבחוץ רואים את החדר', r.on, r); if (SH) await p.screenshot({ path: path.join(SH, id + '_see.jpg'), type: 'jpeg', quality: 80 });
  const q = await p.evaluate(async (id) => { const C = window.__TC3D.api('city'), RM = C.rooms(), sl = (ms) => new Promise((q) => setTimeout(q, ms)); const inn = await RM.enter(id, { door: 'main', force: true }); RM.face(Math.PI); await sl(1500); const s = C.see().street; return { inn, street: !!s }; }, id);
  ok(id + ': מבפנים רואים את הרחוב', q.inn && q.street, q); if (SH) await p.screenshot({ path: path.join(SH, id + '_street.jpg'), type: 'jpeg', quality: 80 });
  await p.evaluate(async () => { window.__TC3D.api('city').rooms().exit('main'); await new Promise((q) => setTimeout(q, 900)); });
}
ok('בלי שגיאות', !errs.length, errs.slice(0, 3)); await b.close(); server.close && server.close(); process.exit(bad ? 1 : 0);

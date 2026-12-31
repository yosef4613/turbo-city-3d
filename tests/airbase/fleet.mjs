#!/usr/bin/env node
// r9-base: הנגמ"ש, הג'יפ, המשאית והמסוק — עולים, נוסעים, בולמים ומצולמים. TC3D_DIST=<בנייה> node tests/airbase/fleet.mjs [--only apc,jeep]
import path from 'node:path'; import { start, ok, finish, argv, SHOTS } from '../air/lib.mjs';
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : ['apc', 'jeep', 'truck', 'heli'], S = await start();
try {
  const { page: p, errors } = await S.open('?test&keys&nosave&nomenu&seed=7&quality=low&rq=low&tod=11', { width: 960, height: 540 });
  await p.evaluate(async () => { const T = window.__TC3D, P = T.api('player'), b = T.api('airbase'); if (P.mode() === 'drive') P.exit(true); P.teleport(1244, 215, 0); for (let i = 0; i < 500; i++) { T.stepOnly(8); await new Promise((r) => setTimeout(r, 25)); const c = b.info().cars; if (b.ready() && c.apc && c.jeep && c.truck && c.heli) break; } });
  const cars = await p.evaluate(() => window.__TC3D.api('airbase').info().cars); console.log('·', JSON.stringify(cars));
  const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i += 5) window.__TC3D.stepOnly(5); }, n), get = (id) => p.evaluate((id) => { const T = window.__TC3D, v = T.api('vehicles').get(id); return { x: v.x, y: v.y, z: v.z, h: v.heading, kmh: v.kmh }; }, id);
  for (const k of only) {
    const id = cars[k]; if (!id) { ok(k + ' עומד בבסיס', false); continue; }
    const sat = await p.evaluate(([id, k]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (P.mode() === 'drive') P.exit(true); T.stepOnly(10); if (k !== 'heli') V.teleport(id, { x: 1230, z: 232, heading: Math.PI / 2 }); T.stepOnly(20); const v = V.get(id); P.teleport(v.x + 3, v.z + 3, 0); T.stepOnly(10); P.enter(id, true); T.stepOnly(50); return P.vehicle() === id; }, [id, k]); ok(k + ': יושבים', sat);
    const a = await get(id), ks = k === 'heli' ? ['ShiftLeft'] : ['KeyW']; for (const q of ks) await p.keyboard.down(q); await run(k === 'heli' ? 420 : 300); const b = await get(id); for (const q of ks) await p.keyboard.up(q);
    if (k === 'heli') ok('heli: ממריא', b.y > a.y + 8, `${a.y.toFixed(1)} → ${b.y.toFixed(1)}`); else { ok(k + ': נוסע', b.kmh > 25 && b.x > a.x + 15, `${b.kmh.toFixed(0)} קמ"ש, ${(b.x - a.x).toFixed(0)} מ'`); await p.keyboard.down('KeyA'); await run(40); await p.keyboard.up('KeyA'); const c = await get(id); ok(k + ': פונה', Math.abs(Math.atan2(Math.sin(c.h - b.h), Math.cos(c.h - b.h))) > 0.08); }
    await p.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 3; i++) { T.stepOnly(2); T.render(); } }); await p.screenshot({ path: path.join(SHOTS, `fleet_${k}.jpg`), type: 'jpeg', quality: 86 });
    if (k !== 'heli') { await p.keyboard.down('Space'); await run(200); await p.keyboard.up('Space'); const d = await get(id); ok(k + ': בולם', Math.abs(d.kmh) < 3, d.kmh.toFixed(1)); }
  }
  ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | ').slice(0, 800));
} catch (e) { ok('רץ', false, e.message.slice(0, 600)); } finally { await S.close(); }
finish(); process.exit();

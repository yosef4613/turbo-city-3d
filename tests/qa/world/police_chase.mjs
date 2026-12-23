// "שחקן" בורח במקשים בכל רמה. כל תרחיש: רמה:מצב:רכב:זרע[:x,z,heading]
// שימוש: node tests/qa/world/police_chase.mjs 1:drive:sedan:1 3:foot::1 … [--max=120] [--sh=שם]
import { start } from './lib.mjs';
import { installBot } from './police_bot.mjs';
const A = process.argv.slice(2), opt = (k, d) => (A.find((a) => a.startsWith('--' + k + '=')) || `=${d}`).split('=')[1];
const MAX = +opt('max', 120), SH = opt('sh', '');
let g = null, seed0 = null;
for (const sc of A.filter((a) => !a.startsWith('--'))) {
  const [lv, mode = 'drive', car = 'sedan', seed = '1', at = ''] = sc.split(':');
  const t0 = Date.now();
  if (!g || seed !== seed0) { if (g) await g.open('nosave&tod=13&seed=' + seed); else g = await start({ query: 'nosave&tod=13&seed=' + seed, view: [640, 360] }); seed0 = seed; await g.step(60); await g.ev(installBot); }
  await g.ev(({ car, at, mode }) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    window.__BOT.up(); T.api('police').clear('test'); T.stepOnly(120);
    const W = T.api('world'), far = (x, z) => { for (let a = 0; a < 6.3; a += 0.4) for (const r of [60, 130, 200]) if (!W.isWater(x + Math.sin(a) * r, z - Math.cos(a) * r)) return false; return true; };
    if (at === 'sea') { at = ''; for (let x = 200; x < 3900 && !at; x += 50) for (let z = 200; z < 3900; z += 50) if (W.isWater(x, z) && far(x, z)) { at = x + ',' + z + ',0'; break; } }
    const q = at ? at.split(',').map(Number) : null; const sp = q ? { x: q[0], z: q[1], heading: q[2] || 0 } : T.api('world').poi('city_square');
    const r = /^boat/.test(mode) ? sp : T.api('city').nearestRoad(sp.x, sp.z);
    const p = { x: r.x, z: r.z, heading: q ? q[2] || 0 : r.heading || 0 };
    if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
    P.teleport(p.x, p.z, p.heading); T.stepOnly(300);
    if (mode !== 'foot') { const id = V.spawn(/^boat/.test(mode) ? 'motorboat' : car || 'sedan', p, { driver: 'none' }); P.enter(id); T.stepOnly(150); }
    T.stepOnly(600); window.__BOT.reset(); if (!/^boat/.test(mode)) window.__BOT.begin();
  }, { car, at, mode });
  const c0 = await g.ev((l) => { const c = { ...window.__TC3D.state().police.counts }; window.__TC3D.api('police').setWanted(l, 'test'); return c; }, +lv);
  let r, n = 0; const TR = A.includes('--trace');
  do { r = await g.ev(({ mode, TR }) => window.__BOT.run(TR ? 2.5 : 10, mode, 27), { mode, TR }); n += TR ? 2.5 : 10; if (TR) console.log('   ', JSON.stringify(await g.ev(() => { const s = window.__TC3D.state(), p = s.player, v = window.__TC3D.api('vehicles').get(p.vehicle) || {}; return [Math.round(p.x), Math.round(p.z), v.kmh, 'bust' + s.police.bust, s.police.seen, s.police.list.map((u) => u.role[0] + Math.round(Math.hypot(u.x - p.x, u.z - p.z)) + '/' + Math.round(u.sp * 3.6)).join(' ')]; }))); if (SH && r.end === 'time' && n <= 60 && !TR) await g.shot(`${SH}_${mode}${lv}_${n}s`); } while (r.end === 'time' && n < MAX);
  const m = await g.ev(() => { const s = window.__BOT.sum(); const st = window.__TC3D.state(); s.counts = st.police.counts; const v = window.__TC3D.api('vehicles').get(st.player.vehicle); s.dmg = v ? +(v.damage || 0).toFixed(2) : -1; return s; });
  const rel = (m.counts.relocated || 0) - (c0.relocated || 0);
  console.log(`★${lv} ${mode} ${car} זרע ${seed}: ${r.end} ב-${r.t} שנ' · רמות ${JSON.stringify(m.lv)} · נראה ${m.seenT} · ניידת <30 מ' ${m.near.toFixed(1)} שנ' · ${m.maxC}/${m.maxU} ניידות ${JSON.stringify(m.roles)} · מסוק ${m.heli} · נזק ${m.dmg} · העברות ${rel} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  if (m.stuck.length) console.log(`  תקועות ${m.stuck.length}: ${JSON.stringify(m.stuck.slice(0, 6))}`);
  if (m.wet.length || m.wall.length || m.overlap) console.log(`  במים ${JSON.stringify(m.wet.slice(0, 4))} · בקיר ${m.wall.length} ${JSON.stringify(m.wall.slice(0, 4))} · זו בזו ${m.overlap} שנ'`);
  const near = (a, k) => a.filter(k);
  console.log(`  מול העין (<180 מ'): נולדו ${JSON.stringify(near(m.spawns, (j) => j.seen && j.seen < 180))} · קפצו ${JSON.stringify(near(m.jumps, (j) => (j.was && j.was < 180) || (j.now && j.now < 180)))} · נעלמו ${JSON.stringify(near(m.gone, (j) => j.d < 180))}`);
}
if (g) { if (g.errors.length) console.log('שגיאות: ', g.errors.slice(0, 5)); await g.end(); }

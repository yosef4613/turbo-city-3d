// ביקורת המרדפים: צילומי דוקרנים (רחוק, קרוב, דריכה) וסירת משטרה. שימוש: node tests/qa/world/chase_look.mjs spikes boat [--tod=13]
import { start } from './lib.mjs';
import { installBot } from './police_bot.mjs';
const A = process.argv.slice(2), tod = (A.find((a) => a.startsWith('--tod=')) || '--tod=13').slice(6);
const g = await start({ query: `nosave&tod=${tod}&seed=2`, view: [960, 540] });
await g.step(60); await g.ev(installBot);
if (A.includes('spikes')) {
  const r = await g.ev(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), w = T.api('world').poi('city_square'), q = T.api('city').nearestRoad(w.x, w.z), p = { x: q.x, z: q.z, heading: q.heading };
    const id = V.spawn('sedan', p, { driver: 'none' }); P.teleport(p.x, p.z, p.heading); T.stepOnly(60); if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); } P.enter(id); T.stepOnly(150);
    window.__BOT.reset(); window.__BOT.begin(); T.api('police').setWanted(4, 'test'); let four = 0;
    for (let i = 0; i < 300; i++) { window.__BOT.drive(20); T.stepOnly(6); if (T.state().police.spikes) four++; }
    T.api('police').setWanted(5, 'test'); let at = null;
    for (let i = 0; i < 600 && !at; i++) { window.__BOT.drive(20); T.stepOnly(6); const s = T.state().police; if (s.spikes) at = { t: i / 10, ...s.spikes }; if (!s.wanted) T.api('police').setWanted(5, 'test'); }
    window.__BOT.up(); return { four, at, c: T.state().police.counts };
  });
  console.log(JSON.stringify(r));
  if (r.at) {
    const put = (d, u) => g.ev(([a, d, u]) => { const T = window.__TC3D, fx = Math.sin(a.h), fz = -Math.cos(a.h), rx = Math.cos(a.h), rz = Math.sin(a.h); T.api('traffic').clearArea(a.x, a.z, 90); T.api('police').setWanted(5, 'test'); T.api('player').teleport(a.x - fx * d + rx * u, a.z - fz * d + rz * u, a.h); T.stepOnly(30); }, [r.at, d, u]);
    const mid = (r.at.u0 + r.at.u1) / 2;
    await put(110, mid); await g.shot('spikes_far'); await put(28, mid); await g.shot('spikes_near');
    const st = () => g.ev(() => { const T = window.__TC3D, v = T.api('player').vehicle(), t = T.api('vehicles').telemetry(v); return { flat: t.flat, dmg: t.damage, kmh: t.kmh, sp: T.state().police.spikes && T.state().police.spikes.hit, c: T.state().police.counts.spikes, toast: [...document.querySelectorAll('.tcui [class*=toast]')].map((n) => n.textContent).join(' | ').slice(0, 200) }; });
    await g.hold('KeyW', 260); console.log('אחרי הדוקרנים', JSON.stringify(await st())); await g.shot('spikes_hit');
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').respawnNear(T.api('player').vehicle()); }); console.log('אחרי גרירה', JSON.stringify(await st()));
  }
}
if (A.includes('boat')) {
  const at = await g.ev(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'); T.api('police').clear('test'); T.stepOnly(600);
    const p = { x: 760, z: 1350, heading: Math.PI }; let q = p; for (let x = 780; x > 300; x -= 20) if (W.isWater(x, 1350) && W.heightAt(x, 1350) < -2) { q = { x: x - 60, z: 1350, heading: Math.PI }; break; }
    if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); } P.teleport(q.x, q.z, q.heading); const id = V.spawn('motorboat', q, { driver: 'none' }); P.enter(id); T.stepOnly(150); T.api('police').setWanted(2, 'test'); return { q, mode: P.mode(), v: V.get(id) };
  });
  console.log(JSON.stringify(at));
  let shot = 0, side = 0;
  for (let i = 0; i < 24; i++) {
    const s = await g.ev(([i]) => { const T = window.__TC3D; for (let k = 0; k < 25; k++) { window.__BOT.key('KeyW', i < 14); window.__BOT.key('KeyA', i < 14 && (i % 6) === 3 && k < 12); T.stepOnly(6); } const s = T.state().police, p = T.api('player').position(); return { t: i * 2.5, w: s.wanted, sp: Math.round(p.speed * 3.6), x: Math.round(p.x), z: Math.round(p.z), bust: s.bust, rel: s.releasing, u: s.list.map((u) => (u.boat ? 'ס' : 'נ') + u.role[0] + Math.round(Math.hypot(u.x - p.x, u.z - p.z)) + '/' + Math.round(u.sp * 3.6)).join(' ') }; }, [i]);
    console.log(JSON.stringify(s));
    const near = /ס[a-z](\d+)/.exec(s.u); if (near && +near[1] < 45 && shot < 5) {
      // מבט מהחרטום של השחקן אחורה, אל סירת המשטרה
      await g.ev(() => { const T = window.__TC3D, p = T.api('player').position(), b = T.state().police.list.find((u) => u.boat && u.role !== 'leave'); const dx = b.x - p.x, dz = b.z - p.z, L = Math.hypot(dx, dz) || 1; T.api('render').setCameraOverride({ x: p.x - dx / L * 9 - dz / L * 6, y: 5.5, z: p.z - dz / L * 9 + dx / L * 6, lx: b.x, ly: 1, lz: b.z, fov: 55 }); });
      await g.shot('boat_' + shot++); await g.ev(() => window.__TC3D.api('render').setCameraOverride(null));
    }
    if (near && +near[1] < 45 && !side) { side = 1;
  // תקריב מהצד על סירת המשטרה (הדופן: "משטרה", פס האורות)
  if (await g.ev(() => { const T = window.__TC3D, b = T.state().police.list.find((u) => u.boat); if (!b) return false; const v = T.api('vehicles').get(b.vid), rx = Math.cos(v.heading), rz = Math.sin(v.heading); T.api('render').setCameraOverride({ x: v.x + rx * 8 + rz * 3, y: 3.2, z: v.z + rz * 8 - rx * 3, lx: v.x, ly: 0.9, lz: v.z, fov: 50 }); return true; })) { await g.shot('boat_side'); await g.ev(() => window.__TC3D.api('render').setCameraOverride(null)); }
    }
    if (s.rel || !s.w) break;
  }
  await g.ev(() => { window.__BOT.up(); window.__TC3D.api('police').clear('test'); }); await g.step(900);
  console.log('15 שנ\' אחרי הסוף:', JSON.stringify(await g.ev(() => window.__TC3D.state().police.list.map((u) => [u.role, u.boat]))));
}
if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 5));
await g.end();

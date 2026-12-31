#!/usr/bin/env node
// r9-planes: שלוש עבודות האוויר החדשות מהתחלה ועד השכר, עם מקשים אמיתיים (טייס אוטומטי שלוחץ עליהם). TC3D_DIST=<בנייה> node tests/air/jobs9.mjs [--part fire_air|medevac|sea_rescue] [--trace]
import { start, ok, finish, argv } from './lib.mjs';
const only = argv.includes('--part') ? argv[argv.indexOf('--part') + 1].split(',') : ['fire_air', 'medevac', 'sea_rescue'], trace = argv.includes('--trace'), B = await start();
try {
  for (const id of only) {
    const { page: p, errors } = await B.open('?test&keys&budget&blur=0&nosave&nomenu&seed=7&quality=low&rq=low&tod=12', { width: 480, height: 270 });
    await p.evaluate(() => { const T = window.__TC3D; window.__ST = (n) => T.engine.loop.step(n, false); T.emit('story:chapter', { chapter: 6, title: 'בדיקה' }); T.api('air').grant('LIC-14'); T.api('air').grant('LIC-16'); if (T.api('player').mode() === 'drive') T.api('player').exit(true); window.__ST(30); T.api('player').teleport(2310, 3462, 0); window.__ST(60); });
    await p.waitForFunction(() => { window.__TC3D.render(); return !!window.__TC3D.api('air').work().fx(); });
    const m0 = await p.evaluate(() => window.__TC3D.api('economy').money()), r = await p.evaluate((q) => window.__TC3D.api('air').startJob(q), id); ok(`${id}: העבודה מתחילה, והמסוק מחכה ברחבה`, r.ok, r.reason || r.title); if (!r.ok) { await p.close(); continue; }
    const vid = await p.evaluate(() => { const j = window.__TC3D.api('air').jobInfo(); window.__TC3D.api('vehicles').air.enter(j.loan); window.__ST(30); return j.loan; }); ok(`${id}: עולים בלי דמי השכרה`, (await p.evaluate(() => window.__TC3D.api('player').vehicle())) === vid);
    const down = new Set(), set = async (k, on) => { if (on && !down.has(k)) { down.add(k); await p.keyboard.down(k); } else if (!on && down.has(k)) { down.delete(k); await p.keyboard.up(k); } }, phases = []; let last = null, hi = 0;
    const plan = ({ j, a }) => { // לאן לטוס עכשיו: {x, z, y — גובה הדרך, end — גובה בסוף}
      const S = j.sp; if (j.ph === 'go' && !S) return { x: j.from.x, z: j.from.z, y: 110, end: j.from.y - 3 }; if (j.ph === 'load' || j.ph === 'drop') return { x: a.x, z: a.z, y: a.alt, end: a.alt, still: true }; if (j.ph === 'fly') return { x: j.to.x, z: j.to.z, y: 120, end: j.to.y - 3 };
      if (S && S.P) return { x: S.P.x, z: S.P.z, y: 40, end: 12 }; if (S && S.sub === 'fill') return { x: S.dip.x, z: S.dip.z, y: 90, end: 5 }; if (S && S.sub === 'drop') return { x: S.at.x, z: S.at.z, y: S.at.y + 45, end: S.at.y + 14, f: true }; return { x: a.x, z: a.z, y: a.alt + 9, end: a.alt + 9 }; };
    for (let i = 0; i < 3600; i++) {
      const q = await p.evaluate((v) => { const T = window.__TC3D; window.__ST(6); return { j: T.api('air').jobInfo(), a: T.api('vehicles').air.state(v) }; }, vid); if (!q.j || !q.a) break; last = q; const tag = q.j.ph + (q.j.sp && q.j.sp.sub ? ':' + q.j.sp.sub : ''); if (phases[phases.length - 1] !== tag) phases.push(tag);
      const g = plan(q), dx = g.x - q.a.x, dz = g.z - q.a.z, d = Math.hypot(dx, dz), v = q.a.kmh / 3.6; if (trace && i % 100 === 0) console.log(tag, Math.round(q.a.x), Math.round(q.a.z), q.a.alt, q.a.kmh, Math.round(d), JSON.stringify(q.j.sp || {}).slice(0, 120));
      let e = (d > 3 ? Math.atan2(dx, -dz) : q.a.heading) - q.a.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); await set('KeyD', e > 0.05 && !g.still); await set('KeyA', e < -0.05 && !g.still); if (q.a.warn === 'wall') hi = 40; else if (hi > 0) hi -= 1; const y = d > 8 ? g.y + (hi ? 60 : 0) : g.end, sp = g.y - q.a.alt > 25 && d > 30 ? 0 : d > 3 ? Math.min(60, d / 4.2) : 0;
      await set('KeyW', !g.still && Math.abs(e) < 0.6 && v < sp - 1); await set('KeyS', !g.still && v > sp + 1.5); await set('ShiftLeft', !g.still && y - q.a.alt > 1.2); await set('Space', !g.still && y - q.a.alt < -1.2 && !q.a.ground); if (g.f && d < 9 && i % 5 === 0) { await p.keyboard.down('KeyF'); await p.evaluate(() => window.__ST(2)); await p.keyboard.up('KeyF'); }
    }
    for (const k of [...down]) await set(k, false); const e = await p.evaluate(() => ({ m: window.__TC3D.api('economy').money(), t: window.__TC3D.api('air').jobs().map((j) => j.times), j: window.__TC3D.api('air').jobInfo() }));
    ok(`${id}: העבודה נגמרה בשכר`, !e.j && e.m - m0 >= 450, `${e.m - m0} · ${phases.join(' → ')}`); const left = await p.evaluate((v) => { const T = window.__TC3D, a = T.api('vehicles').air.state(v); // הכיבוי נגמר באוויר: אין יציאה באמצע טיסה, ולכן קודם נוחתים
      if (a && !a.ground) { T.api('vehicles').teleport(v, { x: 2310, z: 3462, heading: 0 }); window.__ST(60); } T.api('player').exit(true); window.__ST(60); const on = T.api('player').vehicle(); T.api('player').teleport(2000, 1700, 0); window.__ST(180); return { on, st: T.api('vehicles').air.state(v), me: T.api('player').position() }; }, vid); ok(`${id}: המסוק חזר לבסיס`, await p.evaluate((v) => !window.__TC3D.api('vehicles').get(v), vid), left.on || left.st ? JSON.stringify(left).slice(0, 220) : ''); ok(`${id}: בלי שגיאות`, !errors.length, errors.slice(0, 2).join(' | ')); await p.close();
  }
} finally { await B.close(); }
finish();

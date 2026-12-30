#!/usr/bin/env node
// משאיות הכביש לא נתקעות בכניסה לנמל: 25 דקות משחק ליד השער, בכמה זרעים (cycle — התנאים של cycle.mjs, שם זה קרה אחרי 2.1). כשמשאית מחכה — מדפיס מי עומד לפניה ולמה.
// TC3D_DIST=<בנייה> node tests/port/jam.mjs [--seeds 1,2,3] [--min 25]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d), SEEDS = arg('--seeds', 'cycle,1,2').split(','), MIN = +arg('--min', 25);
const s = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
for (const seed of SEEDS) {
  const p = await br.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(0); await p.goto(s.url + (seed === 'cycle' ? '?test&tod=10&quality=low' : '?test&nosave&rq=low&tod=11&seed=' + seed)); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await p.evaluate((c) => { const T = window.__TC3D, P = T.api('player'); if (!c && P.mode() === 'drive') P.exit(true); if (c) { P.teleport(1198.5, 2712, 1.2); for (let i = 0; i < 14; i++) T.step(1); return; } P.teleport(1198.5, 2640, 0); T.step(60); }, seed === 'cycle');
  let worst = 0, why = null;
  for (let k = 0; k < MIN * 6; k++) {
    const r = await p.evaluate(() => {
      const T = window.__TC3D, port = T.api('traffic').port(), V = T.api('vehicles'); T.engine.loop.step(600, false); let m = null;
      for (const t of port.road.trucks) if ((t.mode === 'port' || t.mode === 'dest') && (t.wt || 0) > (m ? m.wt : 0)) m = t; if (!m) return null;
      const f = (v) => Math.round(v * 10) / 10, near = V.list(true).filter((v) => v.id !== m.vid && Math.hypot(v.x - m.x, v.z - m.z) < 45).map((v) => [v.id, v.type, v.driver, f(v.x), f(v.z), 'מהירות ' + f(v.speed)]);
      return { wt: Math.round(m.wt), id: m.id, mode: m.mode, s: f(m.s), x: f(m.x), z: f(m.z), h: f(m.h), cargo: !!m.cargo, req: !!m.req, trucks: port.road.trucks.map((t) => [t.id, t.mode, f(t.s), f(t.x), f(t.z), f(t.v), Math.round(t.wt || 0), t.agent ? 'בכביש' : '']), near, chain: (() => { // התור בנתיב שהמשאית חוצה: מהראש ואחורה — מי, מהירות, הסיבה שלו, ומי חוסם אותו
        let L = null; for (const v of V.list(true)) if (v.driver === 'ai' && Math.abs(v.x - 1297.2) < 1.5 && Math.abs(v.z - 2782) < 60) { for (const t of port.road.trucks) if (t.agent && t.agent.vid === v.id) L = t.agent.lane; }
        if (!L) L = port.road.opp && port.road.opp(); if (!L) return null;
        const d = (c) => c && [c.vid, c.type, c.owner, f(c.s) + '/' + f(c.lane.L), 'v' + f(c.v), c.reason, 'מחכה ' + f(c.waitT || 0), c.blockAgent ? 'חוסם ' + c.blockAgent.vid + ' ' + c.blockAgent.type + ' ' + c.blockAgent.reason + ' v' + f(c.blockAgent.v) + ' (' + f(c.blockAgent.x) + ',' + f(c.blockAgent.z) + ')' : '', c.path && c.path[0] ? c.path[0].kind + c.path[0].id : ''];
        return { lane: L.kind + L.id, L: f(L.L), cars: (L.cars || []).slice().sort((a, b) => b.s - a.s).slice(0, 14).map(d) }; })(), jam: ((T.state().traffic || {}).jamNow || []).filter((q) => Math.hypot(q[2] - m.x, q[3] - m.z) < 260) };
    });
    if (r && r.wt > worst) { worst = r.wt; r.at = (k + 1) * 10; if (r.wt > 90 && (!why || r.wt > 300 && !why.late)) { why = { ...r, late: r.wt > 300 }; } }
  }
  const good = worst < 150; if (!good) bad++; console.log(`${good ? '✓' : '✗'} זרע ${seed}: ההמתנה הארוכה ביותר ${worst} שנ' · נעילות ששוחררו ${await p.evaluate(() => { const q = window.__TC3D.api('traffic').port().road; return q.pushed ? q.pushed() : '?'; })}`); if (why) console.log('   ' + JSON.stringify(why)); await p.close();
}
await br.close(); console.log(bad ? 'נכשלו ' + bad : 'הכול עבר'); process.exit(bad ? 1 : 0);

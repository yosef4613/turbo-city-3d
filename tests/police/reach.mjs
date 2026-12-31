#!/usr/bin/env node
// הניידות מגיעות אל מי שעומד: המסלול צפוף ובלי פניות פרסה, ומי שעומד עם 3 כוכבים נתפס גם ליד הטרמינל, בשער הנמל, במרינה וליד הטבעת.
// (היה: ליד הטרמינל אף פעם. קטע אחרון ארוך בנקודה אחת — ההיגוי כמעט אפס, והניידות נכנסו תמיד לאותו קיר)
//   node tests/police/reach.mjs [--no-build]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadWorld } from '../missions/world_node.mjs';
import { createRoadNet } from '../../src/systems/police/graph.js';
import { planRoute } from '../../src/systems/police/driver.js';
import { openGame } from '../missions/human/human.mjs';
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + JSON.stringify(i)}`); };
{
  const rg = loadWorld().roads, net = createRoadNet(rg), N = [...net.nodes.values()]; let gap = 0, back = 0, none = 0, n = 0; const ex = [];
  for (let i = 0; i < 400; i++) {
    const a = N[(i * 37) % N.length], b = N[(i * 101 + 13) % N.length]; if (a === b) continue;
    const p = planRoute(net, a.x + 4, a.z + 5, i, b.x + 20, b.z - 14); if (!p) { none++; continue; } n++;
    for (let k = 1; k < p.length; k++) gap = Math.max(gap, Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    // פניית פרסה באמצע המסלול (לא ליד ההתחלה, ולא ברחוב ללא מוצא)
    for (let k = 4; k < p.length - 1; k++) { const u = [p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]], v = [p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]], c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); if (c < -0.95) { back++; if (ex.length < 3) ex.push(p[k].map(Math.round)); break; } }
  }
  ok(`${n} מסלולים: נקודה לפחות כל 19 מ'`, gap < 19, gap); ok('כמעט בלי פניות פרסה (רק כשנוסעים בכיוון ההפוך)', back <= n * 0.02, { back, ex, none });
}
const h = await openGame({ dist: DIST, params: '&nosave&nomenu', quiet: true });
try {
  await h.skipTo('m11');
  for (const [n, x, z, max] of [['ליד הטרמינל', 2063, 3357, 60], ['שער הנמל', 1400, 2802, 60], ['המרינה', 985, 1181, 60],
    // ליד הטבעת: הדרך עוברת בפנייה חדה מכביש מהיר. באיכות נמוכה ניידת רחוקה בלמה ופנתה בחצי הכוח, ונכנסה תמיד לפינת הבניין
    ['ממזרח לטבעת', 1434.8, 2175.6, 75], ['הרחוב שיורד מהטבעת', 1251, 2197, 75], ['השדרה שמצפון', 1432, 1824, 75], ['על הטבעת', 1169, 2347, 75]]) {
    const r = await h.ev(([x, z, max]) => {
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), Q = T.api('police'), M = T.api('missions'); if (M.active()) M.abort(); Q.clear('test'); Q.setEnabled(true); if (P.vehicle()) P.exit(true);
      P.teleport(x, z, 0); window.__H.step(30); const v = V.spawn('sedan', { x, z, heading: 0 }, { driver: 'none' }); P.enter(v, true); window.__H.step(60); const b0 = T.state().police.counts.busted; Q.setWanted(3, 'test');
      for (let i = 1; i <= max; i++) { window.__H.step(60); if (T.state().police.counts.busted > b0) return i; } return -1;
    }, [x, z, max]);
    ok(`${n}: מי שעומד עם 3 כוכבים נתפס`, r > 0, r); if (r > 0) console.log(`   אחרי ${r} שנ׳`); await h.step(240);
  }
  // ניידת רחוקה בולמת כמו קרובה (באיכות נמוכה הצעד המדולג השאיר לה חצי בלימה וחצי היגוי)
  const br = await h.ev(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), Q = T.api('police'); Q.clear('test'); Q.setEnabled(false); if (P.vehicle()) P.exit(true);
    const far = 330; { P.teleport(1169, 2347 + far, 0); window.__H.step(90); const id = V.spawn('police', { x: 1169, z: 2347, heading: -0.23 }, { driver: 'ai', livery: 'police' });
      for (let i = 0; i < 1200 && V.get(id).speed < 20; i++) { V.setControls(id, { throttle: 1 }); window.__H.step(1); }
      const v0 = V.get(id).speed; let n = 0; while (n < 600 && V.get(id).speed > 1) { V.setControls(id, { brake: 1 }); window.__H.step(1); n++; } V.despawn(id); Q.setEnabled(true); return { v0, dec: (v0 - 1) / (n / 60) }; }
  });
  console.log('   ' + JSON.stringify(br)); ok('ניידת רחוקה בולמת בכוח מלא (מעל 8 מ"ש²)', br.v0 > 10 && br.dec > 8, br);
  // 2 כוכבים בזמן משימה, ברגל: רק ניידות שבאות מהטבעת. בלי התיקון — אף פעם
  await h.skipTo('m19');
  const w2 = await h.ev(() => {
    const T = window.__TC3D, P = T.api('player'), Q = T.api('police'), M = T.api('missions'); Q.clear('test'); if (P.vehicle()) P.exit(true); if (!M.active()) M.start('m19', { force: true }); window.__H.step(10);
    P.teleport(1434.8, 2175.6, 0); window.__H.step(30); const b0 = T.state().police.counts.busted; Q.setWanted(2, 'test');
    for (let i = 1; i <= 100; i++) { window.__H.step(60); if (T.state().police.counts.busted > b0) return i; } return -1;
  });
  ok('2 כוכבים בעמידה ממזרח לטבעת: נתפס', w2 > 0, w2); if (w2 > 0) console.log(`   אחרי ${w2} שנ׳`);
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);

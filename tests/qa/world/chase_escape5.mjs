// ביקורת המרדפים: הרצף ?test=police (★5 → בריחה) על כמה זרעים — ברח / נתפס / הזמן נגמר, ומה קרה ב-12 השניות שלפני הסוף.
// שימוש: node tests/qa/world/chase_escape5.mjs 1,2,3 [dist] [--trace]
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { DIST } from './lib.mjs';
const A = process.argv.slice(2).filter((a) => !a.startsWith('--')), TR = process.argv.includes('--trace');
const s = await serve(A[1] || DIST, 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let won = 0, n = 0;
for (const sd of A[0].split(',')) {
  const t0 = Date.now(), p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(s.url + '?test=police&tod=22&seed=' + sd);
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), lv = [], tr = [], hits = []; let q, slow = 0, seq = 0;
    for (let i = 0; i < 2100; i++) {
      T.stepOnly(15); q = T.state().police; const P = T.api('player').position(), vid = T.api('player').vehicle(), v = vid ? V.get(vid) : { damage: -1 };
      for (const e of T.events(60)) if (e.seq > seq) { seq = e.seq; if (e.type === 'vehicle:collision' && e.payload.vid === vid && q.scenario.phase !== 'offense') hits.push([Math.round(q.scenario.t), e.payload.other, e.payload.impulse, Math.round(e.payload.x), Math.round(e.payload.z)].join('/')); }
      if (!lv.length || lv.at(-1)[1] !== q.wanted) lv.push([Math.round(q.scenario.t), q.wanted, Math.round(P.x), Math.round(P.z), Math.round(P.speed * 3.6)]);
      if (Math.abs(P.speed) < 2 && q.wanted) slow += 0.25;
      const a = q.scenario.ap || {};
      tr.push([q.scenario.t.toFixed(1), q.scenario.phase, '★' + q.wanted, Math.round(P.x) + ',' + Math.round(P.z), 'h' + P.heading.toFixed(2), Math.round(P.speed * 3.6) + 'קמש', 'dmg' + (+v.damage).toFixed(2), 'bust' + q.bust, 'cap' + a.cap, 'c' + a.c, 'pi' + a.pi + '/' + a.n, q.list.filter((u) => u.role !== 'leave').map((u) => u.role[0] + Math.round(Math.hypot(u.x - P.x, u.z - P.z))).join(' ')].join(' ')); if (tr.length > 60) tr.shift();
      if (q.counts.busted) break;
      if (['calm2', 'bust', 'done'].includes(q.scenario.phase)) break;
    }
    return { lv, slow, hits, esc: q.scenario.escaped, bu: q.scenario.busted, ph: q.scenario.phase, c: q.counts, tr, t: Math.round(q.scenario.t) };
  });
  n++; const ok = !!r.esc && r.esc.prev === 5; won += ok;
  console.log(`זרע ${sd}: ${ok ? 'ברח' : r.c.busted ? 'נתפס' : 'לא נגמר'} ב-${r.t} שנ' · עמד ${r.slow} שנ' · רמות ${JSON.stringify(r.lv)} · פגיעות ${r.hits.join(' ')} · העברות ${r.c.relocated} · דוקרנים ${JSON.stringify(r.c.spikes || null)} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  if (TR && !ok) console.log('   ' + r.tr.join('\n   '));
  await p.close();
}
console.log(`ברח ${won}/${n}`);
await b.close(); await s.close();

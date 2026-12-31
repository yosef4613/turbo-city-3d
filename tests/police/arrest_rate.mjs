#!/usr/bin/env node
// כמה פעמים שחקן שעומד עם ★★ באמת נעצר, ותוך כמה זמן: 8 זרעים × 4 מקומות (r8-fast). להשוואת שתי בניות — לא עובר/נכשל.
// fair.mjs בודקת זרע אחד, ולכן תוצאה אחת שם לא אומרת אם שינוי בתנועה שיפר או הרס את המשטרה.
//   node tests/police/arrest_rate.mjs <בנייה> [--seeds 5,6,7] [--sec 150]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const a = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), SEEDS = arg('--seeds', '5,6,7,8,9,10,11,12').split(',').map(Number), SEC = +arg('--sec', 150);
const AT = { טבעת: [1434.8, 2175.6], כיכר: [1961, 1720.6], שוק: [1335, 1832], שער: [1400, 2802] };
const s = await serve(a[0], 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), all = {};
for (const seed of SEEDS) for (const [name, at] of Object.entries(AT)) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(s.url + `?test&nosave&nomenu&tod=12&seed=${seed}`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const t = await p.evaluate(([at, SEC]) => {
    const T = window.__TC3D, P = T.api('police'), Pl = T.api('player'); T.step(30); Pl.teleport(at[0], at[1], 0); T.step(60);
    for (const e of T.events(400)) e._seen = true; P.setWanted(2, 'test');
    for (let i = 1; i <= SEC; i++) { T.step(60); if (T.events(400).some((e) => e.type === 'police:busted' && !e._seen)) return i; if (!P.wanted()) return -i; }
    return 0;
  }, [at, SEC]);
  (all[name] || (all[name] = [])).push(t); await p.close();
}
let n = 0, ok = 0; const say = (t) => (t > 0 ? t + '' : t < 0 ? 'ברח ' + -t : '—');
for (const [k, l] of Object.entries(all)) { n += l.length; ok += l.filter((t) => t > 0).length; console.log(`${k}: נעצר ${l.filter((t) => t > 0).length}/${l.length} · שניות: ${l.map(say).join(', ')}`); }
console.log(`סך הכול ${ok}/${n}`); await b.close(); s.close && s.close(); process.exit(0);

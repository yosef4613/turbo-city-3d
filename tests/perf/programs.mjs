#!/usr/bin/env node
// כלי: רשימת תוכניות השיידר אחרי הטעינה (ואחרי נסיעה קצרה) — לפי סוג חומר, עם מפתח המטמון המקוצר,
// כדי למצוא וריאנטים כפולים. node tests/perf/programs.mjs [quality=low] [tod=12] · ‏TC3D_DIST — בנייה אחרת
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [q = 'low', tod = '12'] = process.argv.slice(2);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=${tod}&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D; const R = T.api('render');
  const ren = R.renderer();
  const before = ren.info.programs.length;
  // אילו חומרים משתמשים באיזו תוכנית
  const users = new Map();
  R.scene().traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      const p = ren.properties.get(m);
      const prog = p && p.currentProgram;
      if (!prog) continue;
      if (!users.has(prog)) users.set(prog, new Set());
      users.get(prog).add((m.name || m.type) + (o.isInstancedMesh ? '[I]' : '') + (o.isSkinnedMesh ? '[S]' : ''));
    }
  });
  return {
    before,
    list: ren.info.programs.map((p) => ({ name: p.name, users: users.get(p) ? [...users.get(p)].slice(0, 4).join(',') + (users.get(p).size > 4 ? ` +${users.get(p).size - 4}` : '') : '-', n: p.usedTimes, key: p.cacheKey.split(',').slice(0, 2).join(',').slice(0, 60) })),
  };
});
console.log('programs', r.before);
const byName = {};
for (const p of r.list) byName[p.name] = (byName[p.name] || 0) + 1;
console.log(JSON.stringify(byName));
for (const p of r.list) console.log(String(p.n).padStart(3), (p.name || p.key).padEnd(40), p.users);
await browser.close(); await server.close();

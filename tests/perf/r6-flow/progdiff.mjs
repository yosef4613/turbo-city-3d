#!/usr/bin/env node
// כלי (r6-flow): כל תוכניות השיידר עם מפתח המטמון המלא, ולכל זוג תוכניות של אותו סוג שיידר — אילו פרמטרים שונים.
// node tests/perf/r6-flow/progdiff.mjs [quality=low] [tod=12] [out.json] · ‏TC3D_DIST — בנייה אחרת
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [q = 'low', tod = '12', out = null] = process.argv.slice(2);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=${tod}&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D; const R = T.api('render');
  const ren = R.renderer();
  const users = new Map();
  R.scene().traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      const p = ren.properties.get(m);
      const prog = p && p.currentProgram;
      if (!prog) continue;
      if (!users.has(prog)) users.set(prog, new Set());
      users.get(prog).add((m.name || m.type) + (o.isInstancedMesh ? '[I]' : '') + (o.isSkinnedMesh ? '[S]' : '') + '<' + (o.name || o.parent?.name || '?') + '>');
    }
  });
  return ren.info.programs.map((p) => ({ name: p.name, key: p.cacheKey, users: users.get(p) ? [...users.get(p)] : [] }));
});
if (out) fs.writeFileSync(out, JSON.stringify(r, null, 1));
// פירוק המפתח: שדות מופרדים בפסיק; השוואה בין תוכניות עם אותו שדה ראשון (סוג השיידר)
const groups = new Map();
for (const p of r) {
  const f = p.key.split(',');
  const k = f[0] + ',' + f[1];
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push({ ...p, f });
}
for (const [k, list] of groups) {
  console.log(`\n=== ${k.slice(0, 50)} — ${list.length}`);
  if (list.length < 2) { console.log('   ', list[0].users.slice(0, 3).join(' | ')); continue; }
  const base = list[0].f;
  const n = Math.max(...list.map((p) => p.f.length));
  const diffIdx = [];
  for (let i = 0; i < n; i++) if (list.some((p) => p.f[i] !== base[i])) diffIdx.push(i);
  console.log('    שדות שונים:', diffIdx.join(' '));
  for (const p of list) console.log('   ', diffIdx.map((i) => (p.f[i] ?? '∅').slice(0, 14)).join(' | '), ' ←', p.users.slice(0, 3).join(' | ').slice(0, 160));
}
await browser.close(); await server.close();

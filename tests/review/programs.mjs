#!/usr/bin/env node
// תוכניות השיידר שנבנות עד "מוכן" (מכונה 91): מי משתמש בכל אחת, אילו כפולות (אותו מקור בדיוק), ומה חדש מול בנייה אחרת.
//   node tests/review/programs.mjs <בנייה> [--q low] [--json קובץ] [--vs קובץ של בנייה אחרת]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const s = await serve(argv[0], 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(s.url + `?test&realidle&nosave&nomenu&rq=${arg('--q', 'low')}&tod=12&seed=3`);
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const r = await p.evaluate(() => {
  const R = __TC3D.api('render'), ren = R.renderer(), gl = ren.getContext(), scene = R.scene();
  const h = (t) => { let x = 2166136261; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(16); };
  const users = new Map(), add = (pr, t, near) => { let u = users.get(pr); if (!u) users.set(pr, (u = { list: new Set(), vis: 0 })); u.list.add(t); if (near) u.vis++; };
  const vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) { const q = m && ren.properties.has(m) && ren.properties.get(m); if (!q || !q.programs) continue; for (const pr of q.programs.values()) add(pr, (m.name || m.type) + ' ← ' + (o.name || (o.parent && o.parent.name) || o.type) + (o.isInstancedMesh ? '[I' + (o.instanceColor ? 'C' : '') + ']' : '') + (o.isSkinnedMesh ? '[S]' : '') + (o.isBatchedMesh ? '[B]' : ''), vis(o)); } });
  return ren.info.programs.map((pr) => { const vs = gl.getShaderSource(pr.vertexShader), fs = gl.getShaderSource(pr.fragmentShader), u = users.get(pr);
    return { name: pr.name, type: pr.type, src: h(vs + fs), len: vs.length + fs.length, key: pr.cacheKey, defs: (vs + fs).split('\n').filter((l) => /^#define (USE_|NUM_|TC_|DOUBLE|FLIP|ALPHA)/.test(l)).map((l) => l.slice(8)).join(' '), users: u ? [...u.list].slice(0, 5) : [], n: u ? u.list.size : 0, vis: u ? u.vis : 0 }; });
});
await br.close(); await s.close();
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify(r));
const by = {}; for (const x of r) (by[x.src] = by[x.src] || []).push(x);
console.log(`${r.length} תוכניות · ${Object.keys(by).length} מקורות שונים · סך המקור ${Math.round(r.reduce((a, x) => a + x.len, 0) / 1024)} ק"ב`);
for (const l of Object.values(by)) if (l.length > 1) console.log(`כפול ×${l.length}: ` + l.map((x) => `${x.name}/${x.type} [${x.users.slice(0, 2).join('; ')}]`).join('  |  '));
if (arg('--vs', null)) { const o = JSON.parse(fs.readFileSync(arg('--vs'), 'utf8')), cnt = {}; for (const x of o) cnt[x.name] = (cnt[x.name] || 0) + 1; const c2 = {}; for (const x of r) c2[x.name] = (c2[x.name] || 0) + 1;
  console.log('לפי שם, שינוי:'); for (const k of new Set([...Object.keys(cnt), ...Object.keys(c2)])) if ((cnt[k] || 0) !== (c2[k] || 0)) console.log(`  ${cnt[k] || 0} → ${c2[k] || 0}  ${k}`); }

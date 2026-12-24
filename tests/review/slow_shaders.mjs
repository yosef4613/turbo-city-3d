#!/usr/bin/env node
// ההגשה המוקדמת של התוכניות האיטיות (core/slow_shaders.js): אותו מספר תוכניות כמו בלעדיה, ומתי כל אחת הוגשה (מכונה 91).
//   node tests/review/slow_shaders.mjs <בנייה> [--rq low] [--extra "&split=1"]  — מריץ ‎?slow1=0 ואז ‎?slow1=1 (‎?test&realidle), ומשווה את המפתחות
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const s = await serve(argv[0], 0);
async function run(on) {
  const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 320, height: 180 } }), log = [];
  p.on('console', (m) => { if (/נכשל|שגיאה|הגשת/.test(m.text())) log.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => log.push(e.message));
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, L = window.__L = []; const f = P.linkProgram; P.linkProgram = function (x) { const fs = this.getShaderSource(this.getAttachedShaders(x)[1]) || '', vs = this.getShaderSource(this.getAttachedShaders(x)[0]) || ''; L.push([Math.round(performance.now()), (/SHADER_NAME (\S+)/.exec(fs) || /SHADER_TYPE (\S+)/.exec(fs) || [])[1], vs.length + fs.length]); return f.call(this, x); }; });
  await p.goto(s.url + `?test&realidle&nosave&nomenu&rq=${arg('--rq', 'low')}&tod=12&seed=3&slow1=${on}${arg('--extra', '')}`);
  await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  const r = await p.evaluate(() => { const ren = __TC3D.api('render').renderer(), out = { keys: ren.info.programs.map((x) => x.cacheKey), links: window.__L, t: Math.round(performance.now()), users: {} };
    __TC3D.api('render').scene().traverse((o) => { for (const m of [].concat(o.material || [])) { const q = ren.properties.has(m) && ren.properties.get(m).currentProgram; if (q) out.users[q.cacheKey] = o.name; } }); return out; });
  await br.close(); return { ...r, log };
}
const [a, b] = await Promise.all([run(0), run(1)]); await s.close();
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t); };
console.log('בלי:', a.links.length, 'קישורים, מוכן ב-' + a.t, '· עם:', b.links.length, 'קישורים, מוכן ב-' + b.t);
ok(new Set(b.keys).size === b.keys.length, 'אין מפתח כפול'); const A = new Set(a.keys), B = new Set(b.keys);
const more = b.keys.filter((k) => !A.has(k)), less = a.keys.filter((k) => !B.has(k));
ok(!more.length && !less.length, `אותן תוכניות בסוף (${a.keys.length} / ${b.keys.length})`); for (const k of more) console.log('  רק עם:', b.users[k] || '(אף אחד)', k); for (const k of less) console.log('  רק בלי:', a.users[k], k);
ok(b.links.length <= a.links.length, 'בלי קישורים נוספים');
const big = (r) => r.links.filter((x) => x[2] > 95000 && /peds|city|^Mesh(Lambert|Standard|Physical)/.test(x[1] || '')).slice(0, 8).map((x) => `${(x[0] / 1000).toFixed(1)} ${x[1]} ${Math.round(x[2] / 1024)}k`).join(' · ');
console.log('בלי:', big(a)); console.log('עם: ', big(b)); if (b.log.length) console.log(b.log.join('\n'));
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// תוכניות שמתקמפלות תוך כדי ציור עוד לפני התפריט (מכונה 91): כל אחת עוצרת את תור הכרטיס. ‏node tests/review/late_programs.mjs <בנייה> [split 0|1]
// צפוי: רק tc-depth-IC אחת (קיימת גם בלי הפיצול)
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const s = await serve(process.argv[2], 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 640, height: 360 } });
p.on('console', (m) => { if (/קומפילציה מראש/.test(m.text())) console.log('PRE', m.text()); });
await p.addInitScript(() => { Error.stackTraceLimit = 40; const P = WebGL2RenderingContext.prototype, L = window.__L = []; const f = P.linkProgram; P.linkProgram = function (x) { const fs = this.getShaderSource(this.getAttachedShaders(x)[1]) || ''; const st = (new Error().stack || '').split('\n').slice(2).map((q) => (/at (?:new )?([\w$.]+)/.exec(q) || [])[1]).filter(Boolean); L.push([Math.round(performance.now()), (/SHADER_NAME (\S+)/.exec(fs) || /SHADER_TYPE (\S+)/.exec(fs) || [])[1], fs.split('\n').filter((l) => /^#define (USE_|DOUBLE|FLIP|ALPHA)/.test(l)).map((l) => l.slice(12)).join(' ').slice(0, 150), st.slice(5, 14).join('<')]); return f.call(this, x); }; });
await p.goto(s.url + '?rq=low&diag&split=' + (process.argv[3] || 1));
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const r = await p.evaluate(() => [window.__L.slice(), performance.now()]); await br.close(); await s.close();
console.log(r[0].length, 'קישורים עד התפריט, מוכן ב-' + Math.round(r[1]), '· תוך כדי ציור:'); for (const x of r[0].filter((x) => /runFrame|warmDraw/.test(x[3]))) console.log(x.join(' | ').slice(0, 420));

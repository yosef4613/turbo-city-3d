#!/usr/bin/env node
// כלי: שולף את כל תוכניות השיידר של המשחק (אחרי הקומפילציה מראש, בכל 3 רמות האיכות, יום/לילה/גשם)
// ומחפש חלוקה באפס שהמהדר יכול לזהות בזמן קומפילציה (אזהרת D3D11 ‏X4008 ב-ANGLE של Windows):
// smoothstep עם שני קצוות זהים, ‎/ 0.0‎, ‎1.0 / float(N)‎ כש-N=0 וכדומה. node tests/perf/shaders.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.argv[2] || null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + '?test&rstill&tod=12&rq=high');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
const progs = await page.evaluate(async () => {
  const T = window.__TC3D; const R = T.api('render');
  const out = new Map();
  const grab = () => {
    const gl = R.renderer().getContext();
    for (const p of R.renderer().info.programs) {
      const sh = gl.getAttachedShaders(p.program) || [];
      for (const s of sh) {
        const src = gl.getShaderSource(s);
        const kind = gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? 'vs' : 'fs';
        out.set(p.name + ':' + p.id + ':' + kind, src);
      }
    }
  };
  for (const [q, tod, w] of [['high', 12, 'clear'], ['medium', 22, 'rain'], ['low', 19, 'storm']]) {
    T.settings.set('quality', q); T.setTime(tod); R.setWeather(w, 0); T.step(3); grab();
  }
  return [...out.entries()];
});
console.log('תוכניות/שיידרים:', progs.length);
const hits = [];
for (const [name, src] of progs) {
  // הגדרות #define פשוטות → ערכים
  const defs = {};
  for (const m of src.matchAll(/#define\s+(\w+)\s+([-\d.]+)\s*$/gm)) defs[m[1]] = m[2];
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    const l = ln.replace(/\/\/.*$/, '');
    let m;
    const re = /smoothstep\s*\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,/g;
    while ((m = re.exec(l))) if (Number(m[1]) === Number(m[2])) hits.push([name, i + 1, 'smoothstep קצוות זהים', l.trim()]);
    if (/\/\s*0\.0*\b(?![.\d]*[1-9])/.test(l) || /\/\s*0\s*[;)]/.test(l)) hits.push([name, i + 1, 'חלוקה ב-0', l.trim()]);
    for (const [k, v] of Object.entries(defs)) {
      if (Number(v) === 0 && new RegExp('/\\s*\\(?\\s*(float\\s*\\()?\\s*' + k + '\\b').test(l)) hits.push([name, i + 1, `חלוקה ב-${k}=0`, l.trim()]);
      if (Number(v) === 1 && new RegExp('/\\s*\\(?\\s*(float\\s*\\()?\\s*' + k + '\\s*-\\s*1\\b').test(l)) hits.push([name, i + 1, `חלוקה ב-${k}-1=0`, l.trim()]);
    }
  });
  if (OUT) fs.writeFileSync(path.join(OUT, name.replace(/[^\w.-]+/g, '_') + '.glsl'), src);
}
for (const h of hits) console.log(h.join(' | '));
console.log('נמצאו', hits.length);
await browser.close(); await server.close();

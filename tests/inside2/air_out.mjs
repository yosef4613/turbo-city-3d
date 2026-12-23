#!/usr/bin/env node
// r4-gfx-inside2 — שדה התעופה מבחוץ, מ-5 נקודות קבועות. TC3D_DIST=<בנייה> node tests/inside2/air_out.mjs --out <תיקייה> [--tod 12]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, OUT = path.resolve(arg('out', 'air-out')); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(300000);
await p.goto(server.url + '?test&nosave&nomenu&quality=low&tod=' + arg('tod', 12)); await p.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
const V = { front: [1900, 3318, 9, 1900, 3375, 6], left: [1800, 3325, 5, 1880, 3372, 5], air: [1760, 3270, 60, 1930, 3400, 0], apron: [1780, 3500, 8, 1900, 3420, 6], field: [1650, 3560, 30, 1900, 3470, 0] };
for (const k in V) { const [x, z, y, lx, lz, ly] = V[k]; const st = await p.evaluate(async ([x, z, y, lx, lz, ly]) => { const T = window.__TC3D, W = T.api('world'); T.api('player').teleport(x, z, 0); const g = W.heightAt(1900, 3360); T.api('render').setCameraOverride({ x, y: g + y, z, lx, ly: g + ly, lz, fov: 60 }); for (let i = 0; i < 60; i++) { T.step(1); await new Promise((r) => setTimeout(r, 25)); } T.render(); const s = T.api('render').stats(); return [s.calls, s.triangles || s.tris]; }, [x, z, y, lx, lz, ly]); console.log(k, st.join(' ')); await p.screenshot({ path: path.join(OUT, k + '.jpg'), type: 'jpeg', quality: 72 }); }
await b.close(); process.exit(0);

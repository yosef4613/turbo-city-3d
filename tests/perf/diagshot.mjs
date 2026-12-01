#!/usr/bin/env node
// כלי: צילום של לוח האבחון במשחק רגיל (?diag&nomenu&nosave). ‏node tests/perf/diagshot.mjs <outdir>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(server.url + '?diag&nomenu&nosave');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
await page.waitForTimeout(6000);
await page.screenshot({ path: path.join(OUT, 'diag_panel.png'), timeout: 120000 });
console.log(await page.evaluate(() => document.querySelector('[data-tc-diag]')?.innerText.slice(0, 600)));
await browser.close(); await server.close();

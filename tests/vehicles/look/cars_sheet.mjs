#!/usr/bin/env node
// r9-cars: לוח של הרבה דגמים מאותה זווית ובאותו צבע — לבדיקת צורה ולפני/אחרי. בלי בנייה (שרת הפיתוח של Vite, showroom.html).
// node tests/vehicles/look/cars_sheet.mjs --out <dir> --m a,b,c [--v f,r,s] [--c '#AEB4BA'|own|mix] [--t 15.2] [--q low] [--lod 0] [--cols 4] [--w 640 --h 400] [--root <מאגר אחר>] [--name sheet]
// f — הזווית של כרטיס הסוכנות (photo.js) · r — ¾ אחורי (מצלמת הנהיגה) · s — צד · n — חזית · b — אחור
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', '/tmp/tc3d-look')), W = +arg('w', 640), H = +arg('h', 400), COLS = +arg('cols', 4), root = path.resolve(arg('root', ROOT));
const MODELS = arg('m', 'sedan').split(','), VIEWS = arg('v', 'f').split(','), COLOR = arg('c', '#AEB4BA'), T = +arg('t', 15.2), Q = arg('q', 'medium'), LOD = +arg('lod', 0), NAME = arg('name', 'sheet');
const AZ = { f: [-36, 11], r: [148, 12], s: [90, 4], n: [0, 6], b: [180, 8], l: [38, 11], t: [-50, 42] };
fs.mkdirSync(OUT, { recursive: true });
const { mkInfo } = await import(path.join(root, 'src/systems/vehicles/specs.js'));
const srv = await createServer({ root, logLevel: 'error', cacheDir: path.join(OUT, '.vite'), server: { port: 0, hmr: false, watch: null } });
await srv.listen();
const url = `http://localhost:${srv.httpServer.address().port}/showroom.html?ui=0&still=1&q=${Q}&m=${MODELS[0]}&t=${T}`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { timeout: 180000 });
await page.waitForFunction(() => window.__showroomReady === true, null, { timeout: 180000 }).catch((e) => { console.log(errors.join('\n')); throw e; });
const cells = [], one = VIEWS.length > 1;
const MIX = ['#B3261E', '#2F7FD1', '#E0B028', '#2E7D4F', '#E9EAE6', '#D9652A', '#5B6670', '#1F8A8C', '#7A3E8E', '#C2A57A', '#20252B', '#8FB8D8'];
for (const m of MODELS) for (const v of VIEWS) {
  const i = mkInfo(m), [az, el] = AZ[v], a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, th = Math.tan((38 * Math.PI) / 360), ar = W / H;
  const span = i.len * Math.abs(Math.sin(a)) + i.w * Math.abs(Math.cos(a)), dep = (i.len / 2) * Math.abs(Math.cos(a)) + (i.w / 2) * Math.abs(Math.sin(a));
  const dist = Math.max(span / 2 * 1.1 / (th * ar), (i.h * 1.35) / 2 / th) + dep, y = i.h * 0.45;
  const cam = [-Math.sin(a) * Math.cos(e) * dist, y + Math.sin(e) * dist, -Math.cos(a) * Math.cos(e) * dist, 0, y, 0];
  await page.evaluate((o) => window.__showroom.set(o), { m, c: COLOR === 'own' ? i.colors[0] : COLOR === 'mix' ? MIX[MODELS.indexOf(m) % MIX.length] : COLOR, lod: LOD, door: +arg('door', 0), ...(arg('custom', '') ? { custom: JSON.parse(arg('custom', '')) } : {}), cam, frames: 2 });
  const f = path.join(OUT, `${NAME}-${m}-${v}.jpg`);
  await page.screenshot({ path: f, type: 'jpeg', quality: 88 });
  cells.push([f, m + (one ? ' ' + v : '')]);
}
const cols = one ? VIEWS.length * Math.max(1, Math.floor(COLS / VIEWS.length)) : COLS, rows = Math.ceil(cells.length / cols), sp = await browser.newPage({ viewport: { width: cols * W, height: rows * H } });
await sp.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},${W}px)">${cells.map(([f, n]) => `<div style="position:relative;height:${H}px"><img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"><b style="position:absolute;left:6px;top:4px;font:600 20px sans-serif;color:#fff;text-shadow:0 0 4px #000">${n}</b></div>`).join('')}</body>`);
await sp.screenshot({ path: path.join(OUT, NAME + '.jpg'), type: 'jpeg', quality: +arg('jq', 82) });
console.log(path.join(OUT, NAME + '.jpg'), errors.length ? 'שגיאות: ' + errors.slice(0, 5).join('\n') : 'בלי שגיאות');
await browser.close(); await srv.close(); process.exit(errors.length ? 1 : 0);

// עזרים לבדיקות הקריירות (bus.mjs, tower.mjs): שרת, דפדפן אחד, helpers.js, ובחירת מצב (variant) קבוע.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const results = [];
export const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
export function build(argv) {
  if (argv.includes('--no-build')) return;
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
export async function openGame(query, viewport = { width: 480, height: 270 }) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning' && /נכבה|שבור|bus|tower|מגדל|אוטובוס/.test(m.text())) errors.push('אזהרה: ' + m.text().slice(0, 400)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8') });
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.__career = (id) => T.api('missions').careers().find((c) => c.id === id);
    window.__force = (id, v) => { const c = window.__career(id); c._all = c._all || c.variants; c.variants = c._all.filter((x) => x.id === v); };
    window.__leftovers = (names, dom) => { const S = T.api('render').scene(), out = names.filter((n) => S.getObjectByName(n)); if (dom && document.querySelector(dom)) out.push('dom ' + dom); return out; };
  });
  return { page, errors, close: async () => { await browser.close(); await server.close(); } };
}
export function finish() {
  const fail = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - fail}/${results.length} עברו`);
  process.exit(fail ? 1 : 0);
}

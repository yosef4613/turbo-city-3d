// עזר לבדיקות הטיסה: דפדפן, שרת, מקשים אמיתיים. שימוש: node tests/air/<שם>.mjs [--no-build] · TC3D_DIST=<תיקייה> · TC3D_SHOTS=<תיקייה>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIST = path.resolve(process.env.TC3D_DIST || path.join(os.tmpdir(), 'tc3d_air_dist'));
export const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'air'));
fs.mkdirSync(SHOTS, { recursive: true });
export const argv = process.argv.slice(2);
if (!argv.includes('--no-build') && !process.env.TC3D_DIST) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
export const results = [];
export const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
export async function start() {
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  return {
    server, browser,
    async open(query = '?test&keys&nosave&nomenu&seed=7&quality=low&tod=12', viewport = { width: 1280, height: 720 }) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      await page.goto(server.url + query);
      // שגיאה בזמן הטעינה — נכשלים מיד, לא מחכים
      const dead = new Promise((_, no) => page.once('pageerror', (e) => no(new Error('שגיאה בטעינה: ' + e.message)))); dead.catch(() => {});
      await Promise.race([dead, page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 100000 })]);
      return { page, errors };
    },
    async close() { await browser.close(); server.close && server.close(); },
  };
}
export function finish() { const bad = results.filter((r) => !r.pass); console.log(`\n${results.length - bad.length}/${results.length} עברו`); process.exitCode = bad.length ? 1 : 0; }

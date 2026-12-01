#!/usr/bin/env node
// צילום 8 נקודות הצילום הקבועות (יום ולילה) — בקרת העיצוב בכל אבן דרך (PLAN.md סעיף 14).
// צריך dist בנוי (npm run build). הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/fixed.
// שימוש: node tests/shots/shots.mjs [--only s1_skyline,s4_hills] [--day | --night] [--w 1600 --h 900]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'fixed'));
if (OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = process.argv.includes('--day') ? ['day'] : process.argv.includes('--night') ? ['night'] : ['day', 'night'];
const W = Number(arg('--w', 1600)), H = Number(arg('--h', 900));
const { shots } = JSON.parse(fs.readFileSync(path.join(HERE, 'shots.json'), 'utf-8'));

const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
let errors = 0;
for (const shot of shots.filter((s) => !only.length || only.includes(s.id))) {
  for (const when of times) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&tod=${shot[when]}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
    const res = await page.evaluate((s) => {
      const T = window.__TC3D;
      const P = (a) => {
        const p = T.api('world').poi(a.poi);
        if (!p) return null;
        const x = p.x + (a.dx || 0), z = p.z + (a.dz || 0);
        // y — גובה מוחלט (מעל המים: heightAt מחזיר את קרקעית הים); אחרת dy מעל הקרקע בנקודה עצמה (לא ב-POI)
        return { x, y: a.y != null ? a.y : (T.api('world').heightAt(x, z) || 0) + (a.dy || 0), z };
      };
      if (s.chase) {
        const p = T.api('world').poi(s.chase.poi);
        if (!p) return 'אין POI ' + s.chase.poi;
        // right — היסט במטרים ימינה ממרכז הכביש (נוסעים בימין), והכיוון מיושר לכביש: לא על הקו הצהוב
        let x = p.x, z = p.z, h = s.chase.heading || 0;
        const nr = T.api('city').nearestRoad(x, z, 60);
        if (nr && s.chase.right != null) {
          let rh = nr.heading;
          const dd = Math.atan2(Math.sin(h - rh), Math.cos(h - rh));
          if (Math.abs(dd) > Math.PI / 2) rh += Math.PI;
          h = rh;
          x = nr.x + Math.cos(h) * s.chase.right; z = nr.z + Math.sin(h) * s.chase.right;
        }
        T.api('player').teleport(x, z, h);
        T.input.hold('up');
        T.step(s.chase.steps || 120);
        T.input.clear();
        return 'ok';
      }
      const a = P(s.from), b = P(s.to);
      if (!a || !b) return 'אין POI';
      T.api('render').setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
      T.step(2);
      return 'ok';
    }, shot);
    await page.waitForTimeout(150);
    const file = path.join(OUT, `${shot.id}_${when}.png`);
    await page.screenshot({ path: file });
    const bad = res !== 'ok' || errs.length;
    if (bad) errors++;
    console.log(`${bad ? '✗' : '✓'} ${shot.id} ${when} (${shot[when]}) — ${shot.name}${res !== 'ok' ? ' — ' + res : ''}${errs.length ? ' — ' + errs[0] : ''}`);
    await page.close();
  }
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(errors ? 1 : 0);

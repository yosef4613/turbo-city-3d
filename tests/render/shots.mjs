#!/usr/bin/env node
// צילומי הבדיקה של render: 8 נקודות הצילום (tests/shots/shots.json) בשעות שנבחרו — ברירת מחדל 12:00, 18:30 (שעת זהב), 22:00.
// צריך dist בנוי. נשמר הקנבס של המשחק (בלי ה-HUD), מיד אחרי הציור. דף אחד לכל שעה (האתחול ב-SwiftShader איטי),
// ו-&rstill: מציירים רק בצעדים של __TC3D. הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/render.
// שימוש: node tests/render/shots.mjs [--times 12,18.5,22] [--only s1_skyline,s2_promenade] [--q weather=rain]
//        [--hide city-fallback] [--tag name] [--w 1600 --h 900]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'render'));
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = (arg('--times', '12,18.5,22')).split(',').map(Number);
const extra = arg('--q', '');
// --hide city-fallback — מסתיר קבוצות של מערכות אחרות (לבדיקת השמיים והמים כשבניין הגיבוי חוסם את המבט)
const hide = (arg('--hide', '') || '').split(',').filter(Boolean);
const tag = arg('--tag', '');
const W = Number(arg('--w', 1600)), H = Number(arg('--h', 900));
const { shots } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'shots', 'shots.json'), 'utf-8'));
const list = shots.filter((s) => !only.length || only.includes(s.id));
// המרדף מזיז את השחקן — אחרון
list.sort((a, b) => (a.chase ? 1 : 0) - (b.chase ? 1 : 0));

const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
let bad = 0;
for (const tod of times) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&rstill&rq=high&tod=${tod}${extra ? '&' + extra : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
  for (const shot of list) {
    const n0 = errs.length;
    const res = await page.evaluate(({ s, hide, tod }) => {
      const T = window.__TC3D;
      const w = T.api('world');
      const R = T.api('render');
      const P = (a) => {
        const p = w.poi(a.poi);
        return p ? { x: p.x + (a.dx || 0), y: (w.heightAt(p.x, p.z) || 0) + (a.dy || 0), z: p.z + (a.dz || 0) } : null;
      };
      T.setTime(tod);
      if (s.chase) {
        const p = w.poi(s.chase.poi);
        if (!p) return { err: 'אין POI ' + s.chase.poi };
        R.setCameraOverride(null);
        T.api('player').teleport(p.x, p.z, s.chase.heading || 0);
        T.input.hold('up');
        T.step(s.chase.steps || 120);
        T.input.clear();
        T.setTime(tod);
      } else {
        const a = P(s.from), b = P(s.to);
        if (!a || !b) return { err: 'אין POI' };
        R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
      }
      R.scene().traverse((o) => { if (hide.includes(o.name)) o.visible = false; });
      T.step(1);
      // באותה משימה — הקנבס עוד מכיל את הפריים (בלי preserveDrawingBuffer)
      T.render();
      const url = R.canvas().toDataURL('image/png');
      return { r: T.state().render, url };
    }, { s: shot, hide, tod });
    const name = `${shot.id}_${String(tod).replace('.', '')}${extra ? '_' + extra.replace(/[^a-z0-9]+/gi, '') : ''}${tag ? '_' + tag : ''}.png`;
    if (res.url) fs.writeFileSync(path.join(OUT, name), Buffer.from(res.url.split(',')[1], 'base64'));
    const e = errs.slice(n0);
    const fail = res.err || e.length;
    if (fail) bad++;
    console.log(`${fail ? '✗' : '✓'} ${name}${res.r ? ` — calls ${res.r.calls}, tris ${res.r.triangles}` : ''}${res.err ? ' — ' + res.err : ''}${e.length ? ' — ' + e[0] : ''}`);
  }
  await page.close();
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// צילומי האתר של החווה (מכונה 88, סוכן ג'): נקודות קבועות במסגרת המקומית (u מזרחה, v דרומה — src/shared/farm.js).
// ‏node tests/farm/site_shots.mjs <תיקיית פלט> --dist <בנייה> [--q low] [--tod 10,22] [--only gate,barn_in] [--apples — תפוחים, שלט בעלות ודלת חצי פתוחה]
// האתר מגיע מהמערכת farm (‏api('farm').site()). מדפיס קריאות ציור, משולשים ותוכניות שיידר לכל צילום.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { farmW } from '../../src/shared/farm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(process.argv[2] || '/tmp/farm_shots'); fs.mkdirSync(OUT, { recursive: true });
const Q = arg('--q', 'low'), TODS = arg('--tod', '10').split(',').map(Number), only = arg('--only', '').split(',').filter(Boolean);
const W = Number(arg('--w', 1280)), H = Number(arg('--h', 720)), JQ = Number(arg('--jpg', 82));
// cam: [u, גובה מעל הקרקע, v, אל u, גובה, אל v]
export const SHOTS = [
  { id: 'road', cam: [-9, 1.8, -3, 3, 4, 40], fov: 68 }, { id: 'gate', cam: [0, 2.2, 6, -2, 3.5, 60], fov: 68 }, { id: 'yard', cam: [9, 2.2, 74, -22, 4.5, 46], fov: 66 }, { id: 'yard2', cam: [-12, 3, 32, 30, 2, 60], fov: 66 },
  { id: 'barn', cam: [6, 2, 58, -25, 5, 53], fov: 64 }, { id: 'barn_in', cam: [-17.6, 1.9, 50.5, -30, 2.6, 58], fov: 74 }, { id: 'barn_out', cam: [-31, 1.8, 56, -10, 2, 52], fov: 74 }, { id: 'barn_s', cam: [-18.5, 1.8, 62, -29, 1.6, 66], fov: 74 },
  { id: 'shop', cam: [15, 2, 41, 23, 2.6, 28], fov: 64 }, { id: 'shop_in', cam: [22, 1.7, 28.2, 21.6, 1.5, 21], fov: 76 }, { id: 'shop_in2', cam: [27.4, 2.0, 27.8, 16, 1.0, 21], fov: 76 }, { id: 'shop_road', cam: [30, 1.8, -2, 21, 4, 24], fov: 60 },
  { id: 'pack', cam: [8, 2, 60, 26, 2.6, 57], fov: 64 }, { id: 'pack_in', cam: [18, 1.9, 59.5, 30, 1.2, 55], fov: 76 }, { id: 'village', cam: [-124, 1.8, 3.5, -128.6, 1.9, 14], fov: 62 },
  { id: 'gh_out', cam: [44, 2.4, 45, 70, 2.5, 52], fov: 68 }, { id: 'gh_in', cam: [51, 1.8, 50.4, 80, 1.6, 48], fov: 72 }, { id: 'gh_far', cam: [100, 14, 90, 80, 0, 50], fov: 60 },
  { id: 'orchard', cam: [57, 2, 128, 80, 2.4, 150], fov: 66 }, { id: 'cows', cam: [-92, 1.9, 173, -84, 1.1, 158], fov: 60 }, { id: 'cow', cam: [-108.5, 1.5, 164.5, -112, 0.9, 168], fov: 60 }, { id: 'track', cam: [-20, 2, 89.5, -80, 1, 91], fov: 66 },
  { id: 'air', cam: [-60, 62, -40, 10, 0, 82], fov: 62 }, { id: 'air2', cam: [150, 75, 235, 10, 0, 70], fov: 62 }, { id: 'far', cam: [40, 45, -330, 0, 0, 60], fov: 50 },
];
const server = await serve(path.resolve(arg('--dist', path.join(ROOT, 'dist'))), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }), errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.stack || e.message));
await page.goto(`${server.url}?test&nosave&nomenu&tod=${TODS[0]}&q=${Q}&rq=${Q}${arg('--qs', '')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' }).catch(() => {});
for (const s of SHOTS.filter((x) => !only.length || only.includes(x.id))) for (const tod of TODS) {
  const [u, y, v, lu, ly, lv] = s.cam, [x, z] = farmW(u, v), [lx, lz] = farmW(lu, lv);
  const r = await page.evaluate(({ x, y, z, lx, ly, lz, tod, fov, apples }) => {
    const T = window.__TC3D, Wd = T.api('world'), R = T.api('render'), d = Math.hypot(lx - x, lz - z) || 1; T.setTime(tod);
    T.api('player').teleport(x - ((lx - x) / d) * 30, z - ((lz - z) / d) * 30, 0);
    R.setCameraOverride({ x, y: Wd.heightAt(x, z) + y, z, lx, ly: Wd.heightAt(lx, lz) + ly, lz, fov }); T.step(12); T.step(1); T.step(1);
    // העלות של האתר: אותו פריים עם האתר ובלעדיו
    const a = T.api(T.statuses().farm ? 'farm' : 'farmdev'), s = a && a.site && a.site(); if (s && apples) { s.setApples(true, [2, 5, 11]); s.setOwned(true); s.setDoor('barn', 0.5); T.step(1); } const one = () => { T.step(1); const q = R.stats(); return [q.calls, Math.round(q.triangles / 100) / 10]; };
    const on = one(), pr = R.renderer().info.programs.length; let off = null; if (s) { const v = s.group.parent; v.remove(s.group); off = one(); v.add(s.group); T.step(1); }
    return { on, off, add: off && [on[0] - off[0], Math.round((on[1] - off[1]) * 10) / 10], pr };
  }, { x, y, z, lx, ly, lz, tod, fov: s.fov, apples: process.argv.includes('--apples') });
  await page.screenshot({ path: path.join(OUT, `${s.id}_${Q}_${tod}.jpg`), type: 'jpeg', quality: JQ, timeout: 120000 });
  console.log(s.id, Q, tod, JSON.stringify(r));
}
if (process.argv.includes('--progs')) console.log(await page.evaluate(() => { const T = window.__TC3D, R = T.api('render').renderer(), s = T.api(T.statuses().farm ? 'farm' : 'farmdev').site(), P = new Set(); s.group.traverse((o) => { if (o.isMesh) { const m = R.properties.get(o.material); for (const p of (m.programs ? m.programs.values() : [])) P.add(o.name + ' ' + p.id + ' ' + p.usedTimes + ' ' + p.name); } }); return [...P].join('\n'); }));
const st = await page.evaluate(() => { const T = window.__TC3D, a = T.api(T.statuses().farm ? 'farm' : 'farmdev'), s = a && a.site && a.site(); return s ? { info: s.info, statics: s.statics.length, ready: s.ready, meshes: s.group.children.map((m) => [m.name, m.visible, Math.round(m.geometry.attributes.position.count / 3)]) } : null; });
console.log(JSON.stringify(st)); console.log('מערכות:', JSON.stringify(await page.evaluate(() => { const T = window.__TC3D, e = T.errors(); return { farm: T.statuses().farmdev || T.statuses().farm, e: JSON.stringify(e).slice(0, 1500) }; }))); for (const e of [...new Set(errs)].slice(0, 12)) console.log('שגיאה:', e.slice(0, 600));
await browser.close(); server.close && server.close();

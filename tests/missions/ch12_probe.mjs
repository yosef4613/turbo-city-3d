#!/usr/bin/env node
// (מכונה 65) בדיקה קצרה של רגע אחד: נכנסים למשימה בשלב נתון, מריצים צעדים, מצלמים. עד כדקה.
// node tests/missions/ch12_probe.mjs <dist> <outDir> <script.mjs> — הסקריפט מייצא default async (h) עם העזרים h.ev / h.step / h.shot / h.go / h.act / h.st
import path from 'node:path';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [dist, out, script] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = await serve(path.resolve(dist), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('console:', m.text().slice(0, 300)); });
await page.goto(server.url + '?test&rstill' + (process.env.Q || ''));
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 90000 });
const ev = (f, a) => page.evaluate(f, a);
const h = {
  page, ev, log: console.log,
  step: (n) => ev((n) => window.__TC3D.step(n), n),
  st: () => ev(() => { const T = window.__TC3D, p = T.api('player').position(); return { a: T.api('missions').active(), p: [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, p.kmh | 0], vid: T.api('player').vehicle(), npc: T.api('npc').list(), err: Object.entries(T.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ':' + v.map((x) => x.error).join(';').slice(0, 300)) }; }),
  shot: async (n, w = 960, hh = 540) => { await page.setViewportSize({ width: w, height: hh }); await page.waitForTimeout(120); await ev(() => { window.__TC3D.render(); window.__TC3D.render(); }); await page.screenshot({ path: path.join(out, n + '.png') }); await page.setViewportSize({ width: 192, height: 108 }); },
  // go(id, from, {x,z,heading,vehicle}) — מתחילים משלב; vehicle: סוג רכב לשבת בו
  go: (id, from, o = {}) => ev(([id, from, o]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), M = T.api('missions'); for (const d of o.done || []) { M.start(d, { force: true }); T.step(2); M.complete(); T.step(2); } if (P.vehicle()) { P.exit(true); T.step(90); } if (o.x != null) P.teleport(o.x, o.z, o.heading || 0); T.step(2); if (o.vehicle) { const vid = V.spawn(o.vehicle, { x: o.x, z: o.z, heading: o.heading || 0 }, { driver: 'none' }); T.step(2); P.enter(vid, true); T.step(o.wait || 100); } const r = M.start(id, { force: true, from }); T.step(5); return r; }, [id, from, o]),
  act: (a) => ev((a) => window.__TC3D.input.tap(a), a),
  hold: (a) => ev((a) => window.__TC3D.input.hold(a), a), release: (a) => ev((a) => window.__TC3D.input.release(a), a),
};
const t0 = Date.now();
try { await (await import(path.resolve(script))).default(h); } catch (e) { console.log('חריגה:', e.message.slice(0, 600)); }
console.log('זמן:', Math.round((Date.now() - t0) / 1000), 'שנ׳');
await browser.close(); await server.close?.(); process.exit(0);

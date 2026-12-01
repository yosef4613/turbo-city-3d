#!/usr/bin/env node
// כלי (סבב 3, מהירות שלב 2): זמן CPU לכל מערכת — בנסיעה במרכז העסקים, באיכות נתונה.
// node tests/perf/cpu.mjs [quality=low] [steps=600] · ‏TC3D_DIST — בנייה אחרת (השוואה לפני/אחרי)
// מדפיס: מ"ש לצעד סימולציה לכל מערכת (update), מ"ש לפריים לכל מערכת (frame — כולל הגשת הציור ב-render),
// הקצאות זיכרון JS לצעד (ק"ב, בין איסופי זבל), קריאות ציור, משולשים, תוכניות שיידר, רכבים פעילים.
// הקנבס קטן (160×90) — כדי שה-GPU בתוכנה (SwiftShader) לא ישלוט במדידה; זה מודד את החוט הראשי.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [q = 'low', stepsArg = '600'] = process.argv.slice(2);
const STEPS = Number(stepsArg) || 600;
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push(e.message));
const t0 = Date.now();
await page.goto(server.url + `?test&tod=12&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const loadMs = Date.now() - t0;
const r = await page.evaluate(async (STEPS) => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x + 60, p.z + 60, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(120); // התייצבות: אריחים, תנועה סביב
  T.input.hold('up');
  T.step(60);
  T.timing(true); T.takeTiming();
  const sum = {};
  const add = (tm, k) => { for (const id in tm) { const s = sum[id] || (sum[id] = { u: 0, f: 0 }); s.u += tm[id].u; s.f += tm[id].f; } };
  // סימולציה: צעדים בלי ציור (loop.step(n,false) לא חשוף — step(30) מצייר פריים אחד בסוף; מפרידים update/frame)
  let alloc = 0, allocN = 0, frames = 0;
  const mem = () => performance.memory.usedJSHeapSize;
  const tA = performance.now();
  for (let done = 0; done < STEPS; done += 30) {
    if (window.gc) window.gc();
    const m0 = mem();
    T.step(30);
    const m1 = mem();
    if (m1 >= m0) { alloc += m1 - m0; allocN += 30; }
    frames++;
    // בנסיעה ישרה ארוכה הרכב נתקע בקיר — מסובבים מדי פעם
    if (done % 240 === 210) { T.input.hold('left'); T.step(20); T.input.release('left'); }
  }
  const simWall = performance.now() - tA;
  const tm = T.takeTiming();
  // ציור: פריימים בלי סימולציה
  const tB = performance.now();
  const RF = 60;
  for (let i = 0; i < RF; i++) T.render();
  const renWall = performance.now() - tB;
  const tf = T.takeTiming();
  T.timing(false);
  T.input.clear();
  const per = {};
  for (const id in tm) per[id] = { u: +(tm[id].u / STEPS).toFixed(3), aKB: +((tm[id].a || 0) / STEPS / 1024).toFixed(1) };
  for (const id in tf) { const o = per[id] || (per[id] = {}); o.f = +(tf[id].f / RF).toFixed(3); o.faKB = +((tf[id].a || 0) / RF / 1024).toFixed(1); }
  const uTot = Object.values(tm).reduce((a, v) => a + v.u, 0) / STEPS;
  const fTot = Object.values(tf).reduce((a, v) => a + v.f, 0) / RF;
  const ren = R.renderer();
  const st = T.state();
  return {
    per, uPerStep: +uTot.toFixed(3), framePerFrame: +fTot.toFixed(3), simWallPerStep: +(simWall / STEPS).toFixed(3), renWallPerFrame: +(renWall / RF).toFixed(2),
    allocKBPerStep: allocN ? +((alloc / allocN) / 1024).toFixed(1) : null,
    stats: R.stats(), programs: ren.info.programs.length, geometries: ren.info.memory.geometries,
    vehicles: T.api('vehicles').list().length, traffic: st.traffic ? { active: st.traffic.active, peds: st.traffic.peds } : null,
    pos: T.api('player').position(),
  };
}, STEPS);
console.log('quality', q, 'load ms', loadMs);
const per = r.per; delete r.per;
console.log('system      update ms/step  alloc KB/step   frame ms  alloc KB/frame');
for (const [id, v] of Object.entries(per)) console.log(id.padEnd(12), String(v.u ?? '').padStart(8), String(v.aKB ?? '').padStart(12), String(v.f ?? '').padStart(12), String(v.faKB ?? '').padStart(10));
console.log(JSON.stringify(r));
if (errs.length) console.log('errors:', errs.slice(0, 5).join('\n'));
await browser.close(); await server.close();

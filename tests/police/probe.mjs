#!/usr/bin/env node
// כלי עזר לפיתוח: מריץ את רצף ?test=police ומדפיס את היומן כל N צעדים. (לא חלק מהבדיקה עצמה.)
// שימוש: node tests/police/probe.mjs [steps=24000] [every=600] [query]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const STEPS = Number(process.argv[2] || 24000), EVERY = Number(process.argv[3] || 600);
const Q = process.argv[4] || '?test=police&tod=22&seed=1';
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(server.url + Q);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
let seenLog = 0;
const SKIP = Number(process.env.SKIP || 0);
if (SKIP) await page.evaluate((n) => { for (let i = 0; i < n; i += 600) window.__TC3D.step(Math.min(600, n - i)); }, SKIP);
for (let s = 0; s < STEPS; s += EVERY) {
  const r = await page.evaluate((n) => { const T = window.__TC3D; const st = T.step(n); return { p: st.police, pl: st.player }; }, EVERY);
  const p = r.p;
  if (!p || !p.scenario) { console.log('אין תרחיש', JSON.stringify(p).slice(0, 300)); break; }
  const sc = p.scenario;
  for (const l of sc.log.slice(seenLog)) console.log(`  [${l.t}] ${l.phase}: ${l.msg}`);
  seenLog = sc.log.length;
  console.log(`t=${sc.t} ${sc.phase} ★${p.wanted} heat=${p.heat} seen=${p.seen} units=${p.units}/${p.total} ${JSON.stringify(p.roles)} heli=${p.heli ? 'Y' + (p.heli.sees ? '*' : '') : '-'} evade=${p.evade} bust=${p.bust} v=${r.pl && r.pl.speed} perf=${JSON.stringify(p.perf)} c=${JSON.stringify(p.counts)}`);
  if (process.env.UNITS) console.log('   P', JSON.stringify(sc.ap), r.pl && Math.round(r.pl.x), r.pl && Math.round(r.pl.z), 'v=' + (r.pl && r.pl.speed.toFixed(1)), 'b=' + p.bust, p.list.map((u) => `${u.vid}:${u.role[0]} d=${Math.round(Math.hypot(u.x - r.pl.x, u.z - r.pl.z))} v=${u.sp}${u.sees ? '*' : ''}${u.stuck ? ' s' + u.stuck : ''}`).join(' | '));
  if (sc.phase === 'done') break;
}
await browser.close();
await server.close();

#!/usr/bin/env node
// "אף פעם לא תקועים" (r8-clear): בכל שלב — מה השורה אומרת, מה מסומן, והרמז אחרי 30 ו-60 שניות של עמידה במקום (--slow; אחרת מקוצר).
// שימוש: node tests/missions/clear.mjs [--no-build] [--only=m06,m07 | m09.s2] [--out=table.json] [--verbose]
//   (TC3D_DIST — תיקיית בנייה). לכל שלב: מתחילים ממנו, עומדים 14 מ' מהיעד, ולא עושים כלום.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const only = arg('only', '').split(',').filter(Boolean), verbose = process.argv.includes('--verbose'), slow = process.argv.includes('--slow'); // ברירת מחדל: הרמזים אחרי 7+7 שנ' (?hintsec); --slow — הזמנים האמיתיים, 30+30
const files = ['ch2', 'ch3', 'ch4', 'ch1', 'ch5', 'ch6', 'growth', 'home'].map((k) => `data/story/missions_${k}.json`);
const defs = files.flatMap((f) => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.missions || j; });
const order = defs.map((d) => d.id);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open() {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|KHR_parallel/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(server.url + '?test&flow&rstill' + (slow ? '' : '&hintsec=7'));
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    window.__c = {
      run(id, i, secs) {
        M._comms.reset();
        if (!M.start(id, { force: true, from: i, cut: true })) return { err: 'לא התחילה' };
        T.step(4);
        const want = i, rows = [], hints = [], at0 = { }; let seq = Math.max(0, ...T.events(300).map((e) => e.seq)), key = '', idle = 0;
        for (let k = 0; k < secs * 6; k++) {
          T.step(10);
          if (k % 24 === 0) T.render();
          if (T.api('ui').isOpen() === 'phone') T.api('ui').closePhone(); // המסך של השיחה נסגר לפי שעון אמיתי, וכאן הזמן מואץ
          const a = M.active();
          if (!a || a.id !== id || a.index !== want) { rows.push({ t: k / 6, end: a ? a.id + '.' + a.index : 'נגמרה' }); break; }
          for (const e of T.events(60)) if (e.seq > seq) { seq = e.seq; if (e.type === 'mission:hint') hints.push({ t: Math.round(k / 6), n: e.payload.n, loud: e.payload.loud, text: e.payload.text }); }
          if (!at0.done && a.target && k > 6 && !a.scene && !a.intro) { at0.done = true; const v = P.vehicle(); const q = a.target; if (!v && Math.hypot(P.position().x - q.x, P.position().z - q.z) > 30) P.teleport(q.x + 10, q.z + 10, 0); else if (v && Math.hypot(P.position().x - q.x, P.position().z - q.z) > 400) P.teleport(q.x + 60, q.z + 60, 0); }
          const g = M.guide(), kk = [a.phase, a.objective.replace(/\d+/g, '#'), !!a.target].join('|');
          if (hints.some((q) => q.loud)) { T.render(); break; }
          if (kk !== key && !a.intro) { key = kk; const pr = document.querySelector('.actprompt.on .ap-t'); rows.push({ t: Math.round(k / 6), phase: a.phase || '', obj: a.objective, tg: a.target ? (a.target.label || '•') : null, need: a.need || '', pt: g && g.point ? (g.point.label || '•') + (g.point.room ? ' (בפנים)' : '') : null, scene: !!a.scene, locked: !!a.locked || (!P.controlEnabled() && T.api('city').rooms().state() === 'out') || T.api('ui').isCine(), prompt: pr ? pr.textContent : '' }); }
          idle += a.scene || a.intro ? 0 : 1;
        }
        const ps = T.api('ui').pointerState(), h = document.querySelector('.objective .ohint');
        const out = { rows, hints, idle: Math.round(idle / 6), ptr: ps, hud: h ? h.textContent : '' };
        M.abort(); T.step(5);
        return out;
      },
    };
  });
  return page;
}
let page = await open(), bad = 0; const table = [];
for (const d of defs) for (let i = 0; i < d.steps.length; i++) {
  const s = d.steps[i];
  if (only.length && !only.includes(d.id) && !only.includes(s.id)) continue;
  let r; const e0 = errors.length;
  try { r = await page.evaluate(([a, b, c]) => window.__c.run(a, b, c), [d.id, i, slow ? 90 : 34]); } catch (e) { r = { err: String(e).slice(0, 200) }; await page.close().catch(() => {}); page = await open(); }
  const ended = r.rows && r.rows.some((q) => q.end), quietStep = r.rows && r.rows.some((q) => q.scene || q.locked), last = r.rows && r.rows[r.rows.length - 1];
  const okHint = r.hints && r.hints.length > 0, okLoud = r.hints && r.hints.some((q) => q.loud);
  const pass = !r.err && (ended || quietStep || (r.idle || 0) < (slow ? 62 : 22) || (okHint && okLoud)) && errors.length === e0;
  if (!pass) bad++;
  table.push({ id: s.id, type: s.type, ...r });
  console.log(`${pass ? '✓' : '✗'} ${s.id} ${s.type}${r.err ? ' ' + r.err : ''}${last && last.end ? ' → ' + last.end + ' @' + Math.round(last.t) : ''}${errors.length > e0 ? ' שגיאה: ' + errors[errors.length - 1] : ''}`);
  if (verbose && r.rows) { for (const q of r.rows) if (!q.end) console.log(`    ${q.t}s [${q.phase}${q.need ? '/' + q.need : ''}] "${q.obj}" יעד:${q.tg} חץ:${q.pt}${q.prompt ? ' מקש:"' + q.prompt + '"' : ''}${q.scene ? ' (סצנה)' : ''}${q.locked ? ' (נעול)' : ''}`); for (const q of r.hints) console.log(`    ${q.t}s רמז${q.loud ? ' בולט' : ''}: ${q.text}`); }
}
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(table, null, 1));
console.log(`\n${table.length - bad}/${table.length} עברו · שגיאות: ${[...new Set(errors)].slice(0, 4).join(' | ') || 'אין'}`);
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
void order;

#!/usr/bin/env node
// פרק 9, המשימות של מכונה 168 (m44, m45, m47, m48): שחקן שמשחק במקשים בלבד. קפיצה מותרת רק בנסיעה הארוכה אל תחילת המשימה.
//   node tests/missions/ch9d_play.mjs --dist=<בנייה> [--only=m44] [--step=0] [--resume] [--bad] [--shots] [--quality=low] [--max=דקות משחק]
//   --resume — שומרים וטוענים בכל נקודת ביניים · --bad — נכשלים פעמיים בכוונה, "נסה שוב", ואז מצליחים (והמשחק מקל)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { SOLVE } from './ch9d_solve.mjs';
import { seqParams, seqStart, seqSave } from './ch9_seq_io.mjs';
const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k), opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = path.resolve(opt('dist', 'dist')), OUT = path.resolve(opt('out', '/tmp/tc3d_shots/ch9d')); fs.mkdirSync(OUT, { recursive: true });
const ONLY = opt('only', 'm44,m45,m47,m48').split(','), STEP0 = +opt('step', 0), res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 1280, height: 720 }, page = await browser.newPage({ viewport: SMALL }), errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); else if (/במה|נכש|stage|שגיאה/.test(m.text())) { console.log('   ⚠', m.text().slice(0, 500)); errors.push(m.text().slice(0, 200)); } }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + `?test&rstill&nosave&flow&q=${opt('quality', 'low')}${seqParams}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
if (has('trace')) await page.evaluate(() => { const P = window.__TC3D.api('player'), tp = P.teleport; P.teleport = function (...a) { console.warn('stage-teleport', JSON.stringify(a.slice(0, 2)), new Error().stack.split('\n').slice(2, 5).join(' ')); return tp.apply(this, a); }; });
await page.evaluate(() => { const T = window.__TC3D, I = T.input, held = {}; window.__k = { set(o) { for (const a of ['left', 'right', 'up', 'down', 'action', 'boost', 'handbrake', 'horn']) { const v = !!o[a]; if (!!held[a] !== v) { held[a] = v; v ? I.hold(a) : I.release(a); } } }, run(n) { for (let i = 0; i < n; i += 20) { T.simOnly(Math.min(20, n - i)); T.render(); } }, tap(a) { I.tap(a); T.stepOnly(2); } }; });
const ev = (f, a) => page.evaluate(f, a);
const st = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, phase: a.phase || '', obj: a.objective, target: a.target, intro: !!a.intro }, p: { x: p.x, z: p.z, y: p.y, h: p.heading, kmh: p.kmh || 0 }, vid: T.api('player').vehicle(), d: g && g.debug ? g.debug() : null, tod: T.api('core').time(), sim: (T.clock && T.clock.t) || (T.sim && T.sim()) || 0 }; });
let nS = 0;
async function shot(name) {
  if (!has('shots')) return; await page.setViewportSize(BIG);
  await ev(() => new Promise((r) => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); window.__TC3D.step(6); window.__TC3D.render(); requestAnimationFrame(r); })));
  try { await page.screenshot({ path: path.join(OUT, `${name}_${String(++nS).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80, timeout: 90000 }); } catch (e) { console.log('צילום נכשל', e.message.split('\n')[0]); } await page.setViewportSize(SMALL);
}
const io = { ev, st, shot, set: (o) => ev((o) => window.__k.set(o), o), run: (n) => ev((n) => window.__k.run(n), n), tap: (a) => ev((a) => window.__k.tap(a), a), bad: false, has };
async function mission(id) {
  if (!(await seqStart(ev, id))) await ev(([id, i, at]) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(at[0], at[1], 0); T.stepOnly(30); T.api('missions').start(id, { force: true, from: i }); T.stepOnly(10); }, [id, STEP0, SOLVE[id].at]);
  const seen = new Set(), loads = [], shots = new Set(); let tick0 = Date.now(), last = '', g = 0, badN = 0, t0 = Date.now(), same = 0, eased = false, failsN = 0;
  while (g++ < 9000) {
    const s = await st(); if (!s.a) {
      const done = await ev((id) => window.__TC3D.api('missions').isDone(id), id); if (done) break;
      const r = await ev(() => { const s = window.__TC3D.api('missions'); return s._debug ? 1 : 0; }); void r; failsN++; if (failsN > 5) { console.log('   יותר מדי כישלונות'); break; }
      await io.set({}); await io.run(20); await ev((id) => { const T = window.__TC3D; T.emit('ui:choice', { id: 'missions:retry', choice: 0 }); T.stepOnly(20); if (!T.api('missions').active()) { T.input.tap('radio'); } T.stepOnly(10); }, id); let q = await st(); if (!q.a) { await ev(() => { const T = window.__TC3D; T.key ? T.key('KeyG') : 0; const e = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyG', key: 'g' })); e('keydown'); T.stepOnly(4); e('keyup'); T.stepOnly(20); }); q = await st(); }
      console.log('   נסה שוב →', q.a ? `${q.a.step} ${q.d && q.d.mode}` : 'אין משימה'); if (!q.a) await ev((id) => { window.__TC3D.api('missions').start(id, { force: true }); window.__TC3D.stepOnly(20); }, id); last = ''; continue;
    }
    const mode = (s.d && s.d.mode) || '', key = `${s.a.step}|${mode}`;
    if (key !== last) { console.log('   ', key, `"${s.a.obj}"`, JSON.stringify(s.d || {}).slice(0, 170), `${((Date.now() - t0) / 1000) | 0}s`); last = key; same = 0; seen.add(key); }
    if (Date.now() - tick0 > 12000 && (tick0 = Date.now())) console.log('      …', JSON.stringify({ o: s.a.obj, vid: s.vid, p: [s.p.x | 0, s.p.z | 0], k: s.p.kmh | 0, sim: s.sim | 0 }), JSON.stringify(s.d).slice(0, 240)); if (++same > 1500) { console.log('   תקוע', JSON.stringify(s).slice(0, 700)); await io.set({}); await shot(id + '_STUCK'); break; }
    if (same === 3 && !shots.has(key)) { shots.add(key); await shot(`${s.a.step}_${mode}`); }
    if (has('resume') && !s.a.intro && same === 8 && !loads.some((l) => l[0] === key) && !/leap|tie|talk|rise|end|done|cut/.test(mode)) { await io.set({}); await ev(async () => { const T = window.__TC3D; await T.save('c9'); await T.load('c9'); T.stepOnly(120); if (!T.api('missions').active()) T.stepOnly(240); }); const b = await st(); loads.push([key, b.a ? `${b.a.step}|${b.d && b.d.mode}` : 'אין משימה']); console.log('      טעינה:', key, '→', loads[loads.length - 1][1]); last = ''; continue; }
    io.bad = has('bad') && failsN < 2; if (s.d && s.d.easy) eased = true;
    if (s.a.intro) { await io.set({}); await io.tap('action'); await io.run(20); continue; }
    if (await SOLVE[id].play(s, io)) { continue; } await io.set({}); if (/^F — /.test(s.a.obj || '')) await io.tap('action'); await io.run(30);
  }
  await io.set({}); await io.run(30); const fin = await ev((id) => window.__TC3D.api('missions').isDone(id), id); ok(`${id}: הושלמה מקצה לקצה`, fin, [...seen].join(' '));
  if (has('resume')) ok(`${id}: שמירה וטעינה בכל נקודת ביניים`, loads.length > 1 && loads.every(([a, b]) => a.split('|')[0] === b.split('|')[0]), loads.filter(([a, b]) => a.split('|')[0] !== b.split('|')[0]).join(' ; '));
  if (has('bad')) { ok(`${id}: שני כישלונות, ואז ממשיכים`, failsN >= 2, `${failsN} כישלונות`); ok(`${id}: המשחק מקל אחרי שני כישלונות`, eased); }
  const left = await ev(() => { let n = 0; window.__TC3D.api('render').scene().traverse((o) => { if (/^stage-m4/.test(o.name)) n++; }); const P = window.__TC3D.api('player'); return { n, ctl: P.controlEnabled ? P.controlEnabled() : null, pup: P.puppetOn() }; }); ok(`${id}: לא נשאר כלום מהבמה, והשליטה חזרה`, left.n === 0 && left.ctl !== false && !left.pup, JSON.stringify(left));
}
for (const id of ONLY) { console.log('—', id); await mission(id); }
await seqSave(ev);
ok('בלי שגיאות', !errors.length, errors.slice(0, 4).join(' | ')); await browser.close(); server.close ? server.close() : 0;
console.log(res.every(Boolean) ? 'עבר' : 'נכשל'); process.exit(res.every(Boolean) ? 0 : 1);

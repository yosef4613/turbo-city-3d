#!/usr/bin/env node
// הדלתות בהליכה (core/walkdoor.js) של שני הבתים והמוסך: נכנסים ויוצאים בלי כפתור, מכל פתח ובכל שלב/רמה, 10 פעמים ברצף.
// שימוש: node tests/home/walkdoors.mjs [--no-build]   (הבנייה — ל-TC3D_DIST או ל-dist)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const results = [];
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12&rq=low');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player');
    const norm = (h) => ((h % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : ''; };
    // D: { sill: {x,z,out}, inside: () => bool, busy?: () => bool, ipos: () => {x,z}, iface: (yaw), into: [dx,dz] (פנימה, מקומי), at: [x,z] }
    window.__walk = async (D, times) => {
      const S = D.sill, hIn = Math.atan2(-S.out[0], S.out[1]), log = []; let ins = 0, outs = 0, openMax = 0, stuck = null, amount0 = D.amount ? D.amount() : 0;
      const walk = async (cond, max) => { T.input.hold('up'); let n = 0; for (; n < max && !cond(); n += 3) { T.step(3); if (D.amount) openMax = Math.max(openMax, D.amount()); if (n % 24 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up'); return cond(); };
      const wait = async (cond) => { for (let i = 0; i < 3000 && !cond(); i++) { T.step(1); await new Promise((r) => setTimeout(r, 10)); } return cond(); };
      const face = (h) => { const p = P.position(); P.teleport(p.x, p.z, norm(h)); };
      const dOut = () => { const p = P.position(); return (p.x - S.x) * S.out[0] + (p.z - S.z) * S.out[1]; };
      if (P.mode() === 'drive') { P.exit(); T.step(90); }
      const from = D.from || 5; P.teleport(S.x + S.out[0] * from, S.z + S.out[1] * from, norm(hIn)); T.step(20);
      const far = D.amount ? D.amount() : 0;
      // F ליד הדלת — לא נכנסים
      await walk(() => dOut() < 1.4, 400); T.input.tap('action'); T.step(3); const viaF = D.inside(); const pr = prompt(); if (viaF) log.push('F הכניס');
      { const U = T.api('ui'); try { U.closePhone(); T.step(4); } catch { /* */ } }
      for (let k = 0; k < times; k++) {
        face(hIn);
        if (!(await walk(() => D.inside() || (D.busy && D.busy()), 600))) { const p = P.position(); stuck = +dOut().toFixed(2); log.push('כניסה ' + k + ' נעצר במרחק ' + stuck + ' מהסף ' + JSON.stringify([p.x, p.z])); break; }
        if (!(await wait(() => D.inside()))) { log.push('הכניסה לא נגמרה ' + k); break; }
        T.step(3); ins++;
        const a = D.ipos(), depth = () => { const q = D.ipos(); return q ? (q.x - D.at()[0]) * D.into[0] + (q.z - D.at()[1]) * D.into[1] : 0; };
        if (depth() < 0.5) log.push('עומד קרוב מדי לדלת ' + depth().toFixed(2));
        if (!(await walk(() => !D.inside() || depth() > 2.0, 400))) { log.push('פנימה ' + k + ' ' + JSON.stringify(a)); break; }
        if (!D.inside()) { log.push('נזרק החוצה ' + k); break; }
        D.iface(D.outYaw);
        if (!(await walk(() => !D.inside(), 600))) { log.push('יציאה ' + k + ' ' + JSON.stringify(D.ipos())); break; }
        await wait(() => P.controlEnabled()); outs++;
        if (P.mode() !== 'foot') { log.push('לא ברגל'); break; }
        if (!(await walk(() => D.inside() || (D.busy && D.busy()) || dOut() > 2.2, 300))) { log.push('החוצה ' + k + ' ' + dOut().toFixed(2)); break; }
        if (D.inside() || (D.busy && D.busy())) { log.push('נזרק פנימה ' + k); break; }
      }
      return { ins, outs, log, open: +openMax.toFixed(2), far, amount0, prompt: pr };
    };
    const H = T.api('home');
    window.__D = {
      neighbor: () => { const N = H.neighbor, S = N.sill(); return { from: 3.4, /* הגדר של החצר — 4 מ' מהדלת */ sill: S, inside: () => N.info().inside, amount: () => N.sill().amount, at: () => S.inside.at, into: [1, 0], outYaw: -Math.PI / 2, ipos: () => window.__nw(), iface: (y) => { const q = window.__nw(); H.walkTo(q.x, q.z, y, 'basement'); } }; },
      house8: () => { const S = H.sill(); return { sill: S, inside: () => !!H.info().inside, amount: () => H.sill().amount, at: () => H.sill().inside.at, into: [0, -1], outYaw: Math.PI, ipos: () => { const w = H.walker(); if (!w) return null; const o = window.__o8; return { x: w.x - o[0], z: w.z - o[1] }; }, iface: (y) => { const w = H.walker(); H.walkTo(w.x, w.z, y, 0); } }; },
      garage: (place, i) => { const I = T.api('growth').interior(), pl = I.places().find((p) => p.id === place), g = pl.gates[i]; return { sill: { x: g.sill.x, z: g.sill.z, out: g.out }, inside: () => I.inside(), busy: () => I.state() !== 'out' && I.state() !== 'in', at: () => g.inside.at, into: [0, 1], outYaw: 0, ipos: () => I.pos(), iface: (y) => { const q = I.pos(); I.walkTo(q.x, q.z, y, -0.05, q.y); } }; },
    };
  });
  await page.evaluate((o) => { window.__o8 = o; window.__nw = () => window.__TC3D.state().home.walker; }, JSON.parse(fs.readFileSync(path.join(ROOT, 'data/home/house8.json'), 'utf8')).origin);
  const run = (key, args, times) => page.evaluate(async ([key, args, times]) => window.__walk(window.__D[key](...args), times), [key, args, times]);
  const good = (r, n) => r.ins === n && r.outs === n && !r.log.length;

  const n1 = await run('neighbor', [], 10);
  ok('בית השכן: 10 כניסות ויציאות בהליכה', good(n1, 10), JSON.stringify(n1));
  ok('בית השכן: הדלת נפתחת לבד כשמתקרבים, ואין "להיכנס" בהנחיה', n1.amount0 === 0 && n1.open > 0.95 && !/להיכנס|לבקר/.test(n1.prompt), `${n1.amount0} → ${n1.open} · ${n1.prompt}`);
  for (const lv of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await page.evaluate((lv) => { const T = window.__TC3D; T.api('home').setLevels(lv, lv); T.step(5); }, lv);
    const n = lv === 8 ? 10 : 1, r = await run('house8', [], n);
    ok(`בית השחקן ברמה ${lv}: ${n} כניסות ויציאות בהליכה`, good(r, n) && r.open > 0.95, JSON.stringify(r));
  }
  await page.evaluate(() => { window.__TC3D.api('home').setLevels(1, 1); });
  // מכונה 73: יוצאים אחורה עם S וממשיכים להחזיק אותו (בחוץ המצלמה מתהפכת, ו-S מוליך חזרה אל הסף) — מעבר אחד בלבד
  const back = await page.evaluate(async () => {
    const T = window.__TC3D, H = T.api('home'), P = T.api('player'), S = H.sill();
    P.teleport(S.x + S.out[0] * 2, S.z + S.out[1] * 2, 0); T.step(10); H.enter(); T.step(30);
    const was = !!H.info().inside; let trips = 0, last = was;
    T.input.hold('down');
    for (let n = 0; n < 480; n++) { T.step(1); if (n % 6 === 0) await new Promise((r) => setTimeout(r, 0)); const now = !!H.info().inside; if (now !== last) { trips++; last = now; } }
    T.input.release('down'); T.step(20);
    const q = P.position(); return { was, trips, inside: !!H.info().inside, ctl: P.controlEnabled(), d: +((q.x - S.x) * S.out[0] + (q.z - S.z) * S.out[1]).toFixed(2) };
  });
  ok('בית השחקן: יציאה אחורה עם S לחוץ 8 שנ׳ — מעבר אחד בלבד, ונשאר מחוץ לסף', back.was && back.d > 0.5 && back.trips === 1 && !back.inside && back.ctl, JSON.stringify(back));
  for (const [stage, places] of [[1, ['old']], [2, ['old']], [3, ['branch']], [4, ['old', 'compound']], [5, ['compound', 'showroom', 'fast']]]) {
    await page.evaluate((s) => { const T = window.__TC3D; T.api('growth').setStage(s); T.step(30); }, stage);
    for (const pl of places) {
      const nG = await page.evaluate((pl) => window.__TC3D.api('growth').interior().places().find((p) => p.id === pl).gates.length, pl);
      const list = stage === 4 && pl === 'old' ? [0] : nG > 5 ? [0, 4, nG - 1] : pl === 'fast' ? [0, 2] : [...Array(nG).keys()];
      for (const i of list) {
        const n = i === 0 && (stage === 1 || (stage === 5 && pl === 'compound')) ? 10 : 1, r = await run('garage', [pl, i], n);
        ok(`מוסך, שלב ${stage}, ${pl}, פתח ${i + 1}/${nG}: ${n} כניסות ויציאות`, good(r, n), JSON.stringify(r));
      }
    }
  }
  ok('בלי שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('ריצה', false, e.message.slice(0, 400)); }
await browser.close(); await server.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`);
process.exit(results.every(Boolean) ? 0 : 1);

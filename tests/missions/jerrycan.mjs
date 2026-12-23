#!/usr/bin/env node
// הג'ריקן של משימה 2 (r5-player-fix): הוא עמד על סף הכניסה למוסך (core/walkdoor.js), ומי שהלך ישר אליו נבלע פנימה.
// הולכים במקש W ישר אל הסימון, מכמה כיוונים, ועוד 1.5 שנ' אחרי שמגיעים — ונשארים בחוץ. כך גם אל התריס, ועם הג'ריקן ביד אל פתח הדלק.
// שימוש: node tests/missions/jerrycan.mjs [--no-build]   (TC3D_DIST)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const big = !!process.env.TC3D_SHOTS, page = await browser.newPage({ viewport: big ? { width: 960, height: 540 } : { width: 192, height: 108 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + '?test=missions&nosave&tod=9');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), G = () => T.api('growth').interior();
    const J = (window.__j = {});
    J.info = () => { const a = M.active(), p = P.position(); return { step: a && a.stepId, phase: a && a.phase, obj: a && a.objective, tg: a && a.target, x: p.x, z: p.z, in: G().state() !== 'out' }; };
    J.gap = (t) => Math.min(...G().places().flatMap((pl) => pl.gates.map((g) => { const x = t.x - g.sill.x, z = t.z - g.sill.z, d = x * g.out[0] + z * g.out[1], s = -x * g.out[1] + z * g.out[0]; return Math.hypot(d, Math.max(0, Math.abs(s) - g.halfW)); })));
    // הולכים כמו שחקן: פונים אל t, W לחוץ. עוד over שניות אחרי שהגיעו למרחק near (מי שלא עוצר בזמן)
    J.walk = async (from, t, near, over) => { // הכניסה אסינכרונית (מסך "נכנסים…"): state() עובר מיד ל-entering
      if (P.mode() === 'drive') { P.exit(true); T.step(20); }
      P.teleport(from.x, from.z, Math.atan2(t.x - from.x, -(t.z - from.z)));
      T.step(10);
      let left = null, min = 99;
      for (let k = 0; k < 900; k++) {
        const p = P.position(), d = Math.hypot(t.x - p.x, t.z - p.z);
        min = Math.min(min, d);
        if (left === null && d < near) left = over * 60;
        T.input.hold('up'); T.step(2); k++;
        if (G().state() !== 'out') break;
        if (left !== null && (left -= 2) <= 0) break;
      }
      T.input.clear(); T.step(4);
      const swallowed = G().state() !== 'out';
      for (let k = 0; k < 300 && G().state() !== 'out'; k++) { if (G().inside()) G().exit(); await new Promise((q) => setTimeout(q, 50)); T.step(3); }
      return { inside: swallowed, min: Math.round(min * 10) / 10 };
    };
    J.to = (step) => { for (let k = 0; k < 400; k++) { const a = M.active(); if (!a || a.stepId === step && !a.intro) return !!a; if (a.type === 'talk' || a.intro) M.advance(); else M.trigger('force'); T.step(6); } return false; };
    if (!M.start('m02', { force: true })) throw new Error('m02');
  });
  const walks = (name, near) => page.evaluate(async ([name, near]) => {
    const J = window.__j, t = J.info().tg, out = [];
    if (!t) return { name, none: true };
    for (const deg of [-60, -30, 0, 30, 60]) { // מהרחוב, מכמה כיוונים
      const h = (deg * Math.PI) / 180 + 0.09, from = { x: t.x + Math.sin(h) * 6, z: t.z - Math.cos(h) * 6 };
      out.push({ deg, ...(await J.walk(from, t, near, 1.5)) });
    }
    return { name, gap: J.gap(t), out };
  }, [name, near]);
  const show = (r) => r.none ? 'אין יעד' : r.out.filter((o) => o.inside).map((o) => o.deg + '°').join(' ') ? 'נבלע מכיוון ' + r.out.filter((o) => o.inside).map((o) => o.deg + '°').join(', ') : `הגיע עד ${Math.max(...r.out.map((o) => o.min))} מ'`;
  await page.evaluate(() => window.__j.to('m02.s2'));
  { const r = await walks('shutter', 1.6); ok('התריס: הולכים אליו ולא נכנסים דרכו', !r.none && !r.out.some((o) => o.inside), show(r)); }
  await page.evaluate(() => window.__j.to('m02.s4'));
  await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(1419, 2170, 3.05); T.step(20); }); // רחוק מהג'ריקן, כדי שיהיה סימון
  const c = await walks('can', 1.6);
  ok("הג'ריקן לפחות 3 מ' מכל פתח", !c.none && c.gap >= 3, `${c.gap && c.gap.toFixed(2)} מ'`);
  ok("הולכים ישר אל הג'ריקן ונשארים בחוץ", !c.none && !c.out.some((o) => o.inside) && c.out.every((o) => o.min < 1.8), show(c));
  if (big) await page.screenshot({ path: path.join(process.env.TC3D_SHOTS, 'can.jpg'), type: 'jpeg', quality: 80, timeout: 120000 }).catch(() => {});
  const carry = await page.evaluate(async () => {
    const T = window.__TC3D, J = window.__j, P = T.api('player');
    P.teleport(1419, 2170, 3.05); T.step(20); const t = J.info().tg; if (!t) return {};
    P.teleport(t.x, t.z - 1, Math.PI); T.step(20); T.api('missions').trigger('interact'); T.step(60);
    const a = J.info(); if (a.phase !== 'carry') return { phase: a.phase };
    const g = T.api('growth').interior().places()[0].gates[1], door = { x: g.sill.x - g.out[0] * 1.5, z: g.sill.z - g.out[1] * 1.5 };
    const r = await J.walk({ x: g.sill.x + g.out[0] * 4, z: g.sill.z + g.out[1] * 4 }, door, 0.5, 1); // אפילו ישר אל הפתח
    const b = J.info();
    return { phase: a.phase, inside: r.inside, after: b.phase, obj: b.obj };
  });
  ok("עם הג'ריקן ביד הפתח לא בולע", carry.phase === 'carry' && !carry.inside && carry.after === 'carry', JSON.stringify(carry));
  const free = await page.evaluate(async () => { const T = window.__TC3D, J = window.__j; T.api('missions').abort(); T.step(120); const g = T.api('growth').interior().places()[0].gates[1]; return J.walk({ x: g.sill.x + g.out[0] * 5, z: g.sill.z + g.out[1] * 5 }, { x: g.sill.x - g.out[0] * 1.5, z: g.sill.z - g.out[1] * 1.5 }, 0.5, 1); });
  // g2: מתחילים צמוד לדלת, וזאב 18 מ' משם — הולכים ישר אליו ונשארים בחוץ
  const g2 = await page.evaluate(async () => {
    const T = window.__TC3D, J = window.__j, M = T.api('missions');
    M.start('g2', { force: true, cut: true }); T.step(10);
    for (let k = 0; k < 40 && !(M.active() && M.active().phase === 'go'); k++) { if (M.active() && M.active().intro) M.advance(); T.step(10); }
    const t = J.info().tg; if (!t) return { none: true, ...J.info() };
    const g = T.api('growth').interior().places()[0].gates[1], out = [];
    for (const [r, o] of [[0, 1.2], [1.5, 0.9], [2.2, 1.4]]) out.push(await J.walk({ x: g.sill.x + g.out[0] * o + g.out[1] * r, z: g.sill.z + g.out[1] * o - g.out[0] * r }, t, 15, 0.2));
    // מי שבכל זאת בפנים (נכנס לפני המשימה) — ההנחיה אומרת לצאת
    const I = T.api('growth').interior(); I.enter('old');
    for (let k = 0; k < 200 && !I.inside(); k++) await new Promise((q) => setTimeout(q, 50));
    T.step(40); const obj = M.active() && M.active().objective; I.exit(); M.abort(); T.step(30);
    return { out, obj, inside: true };
  });
  ok('g2: הולכים מהדלת אל זאב ולא נבלעים', !!g2.out && !g2.out.some((o) => o.inside), JSON.stringify(g2.out || g2));
  ok('בתוך המוסך והיעד בחוץ — "צא מהמוסך"', /צא מהמוסך/.test(g2.obj || ''), g2.obj);
  ok('בלי משימה — נכנסים בהליכה כרגיל', free.inside, `עד ${free.min} מ'`);
  ok('0 שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);

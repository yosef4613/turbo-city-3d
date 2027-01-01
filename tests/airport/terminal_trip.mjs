#!/usr/bin/env node
// הטיול (terminal/trip.js): כרטיס בדלפק ← מסירת מזוודה ← בידוק ← שער ← טיסה (מבט מהחלון) ← ביקורת גבולות ← המזוודה מהסרט ← מכס ← מוניות.
// שימוש: node tests/airport/terminal_trip.mjs [--no-build] · TC3D_DIST · TC3D_SHOTS (צילומים של כל שלב)
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = process.env.TC3D_SHOTS;
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(60000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /הטרמינל:|הטיול:/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=10');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); } const tm = T.api('city').terminal(), d = tm.door(); P.teleport(d.x, d.z, Math.PI); T.step(5); tm.enter(); });
  const until = (fn, ms = 60000) => page.waitForFunction(`(() => { const T = window.__TC3D; T.step(1); T.render(); return (${fn})(T.api('city').terminal(), T); })()`, null, { timeout: ms, polling: 60 });
  const shot = async (n) => { if (!OUT) return; fs.mkdirSync(OUT, { recursive: true }); await page.evaluate(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 84 }); };
  const at = (x, z, yaw, lv = null, n = 6) => page.evaluate(([x, z, yaw, lv, n]) => { const T = window.__TC3D, tm = T.api('city').terminal(); tm.walkTo(x, z, yaw, 0.02, lv); T.step(n); T.render(); return { act: tm.nearAction(), trip: tm.trip(), pos: tm.pos() }; }, [x, z, yaw, lv, n]);
  // F ליד דלפק, ובחירת האפשרות שהטקסט שלה מתאים (מקש המספר; במסך עם מחירים F מאשר)
  const F = () => page.evaluate(() => { const T = window.__TC3D; T.input.tap('action'); T.step(4); T.render(); });
  const pick = async (re) => {
    await F(); const m = await page.evaluate(() => window.__TC3D.api('city').terminal().menu()); if (!m) return null;
    const i = m.options.findIndex((o) => new RegExp(re).test(o)); if (i < 0) return m; await page.keyboard.press('Digit' + (i + 1)); if (await page.evaluate(() => window.__TC3D.state().ui.digitPicks)) await page.keyboard.press('KeyF'); await page.evaluate(() => window.__TC3D.step(4)); return m;
  };
  const walk = (tx, tz, max = 900) => page.evaluate(([tx, tz, max]) => { const T = window.__TC3D, tm = T.api('city').terminal(); let d = 9; for (let n = 0; n < max && tm.inside(); n += 4) { const p = tm.pos(); d = Math.hypot(tx - p.x, tz - p.z); if (d < 0.6) break; tm.walkTo(p.x, p.z, Math.atan2(tx - p.x, -(tz - p.z)), 0, p.lv); T.input.hold('up'); T.step(4); } T.input.release('up'); T.step(2); return d; }, [tx, tz, max]);
  await until('(tm) => tm.inside()'); ok('נכנסים לטרמינל', true); await page.evaluate(() => { for (let i = 0; i < 5; i++) window.__TC3D.step(60); }); // הלוח החי של השדה הגיע
  await page.evaluate(() => window.__TC3D.api('economy').add && window.__TC3D.api('economy').add(500, 'test'));
  const ck = await page.evaluate(() => { const P = window.__TC3D.api('city').terminal().plan(); return P.checkin.map((c) => ({ x: c.x, id: c.airline })); });
  let a = null, desk = null;
  for (const c of ck) { await at(c.x, 17.4, Math.PI); await pick('^לטוס ל'); a = (await at(c.x, 17.4, Math.PI)).trip.active; if (a) { desk = c; break; } }
  ok('קונים כרטיס בדלפק של חברת התעופה', !!a && a.step === 'bag', JSON.stringify(a)); await shot('t1_ticket');
  await at(desk.x, 17.4, Math.PI); const m2 = await pick('למסור את המזוודה'); a = (await at(desk.x + 0.4, 16.6, Math.PI, null, 40)).trip.active;
  ok('מוסרים את המזוודה ומקבלים כרטיס עלייה', a.step === 'security', JSON.stringify(m2 && m2.options));
  { const w = await page.evaluate((t) => { const T = window.__TC3D, q = T.api('city').terminal().bags().where(t); return q && { stage: q.stage, he: q.he, plane: q.plane }; }, a.tag); ok('המזוודה עם התג נכנסה למסוע של הטיסה האמיתית', !!a.plane && !!w && w.plane === a.plane, JSON.stringify([a.tag, a.plane, w])); } await shot('t2_bag');
  await at(6.1, 21.6, Math.PI); await shot('t3_security'); await walk(6.1, 27.2); a = (await at(1.5, 36.2, Math.PI)).trip.active; ok('עוברים בגלאי — עכשיו לשער', a.step === 'gate', a.step);
  const g = (await at(1.5, 36.2, Math.PI)).trip.target, q = await at(g.x, g.z - 0.2, Math.PI, 0, 30); await shot('t4_gate'); const mb = await pick('לעלות למטוס'); ok('בשער: לעלות למטוס', !!mb && /לעלות למטוס/.test(mb.options.join()), `${q.act} ${mb && mb.options}`);
  await until('(tm) => tm.trip().flying'); await page.waitForTimeout(900); ok('המטוס ממריא — מבט מהחלון', true); for (let i = 0; i < 30; i++) await page.evaluate(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await shot('t5_takeoff');
  if (OUT) { const t0 = Date.now(); while (Date.now() - t0 < 9000) { await page.evaluate(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await page.waitForTimeout(20); } await shot('t6_city'); }
  await F(); await until('(tm) => tm.trip().flying', 20000).catch(() => {}); for (let i = 0; i < 12; i++) await page.evaluate(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await shot('t7_landing'); await page.evaluate(() => window.__TC3D.api('city').terminal().skipFlight());
  await until('(tm) => tm.inside()'); await page.waitForTimeout(500); let s = await at(50, 38.4, Math.PI / 2, 1, 10); ok('נוחתים — במפלס הנחיתות, מול ביקורת הגבולות', s.pos.lv === 1 && s.trip.active.step === 'border', JSON.stringify(s.trip.active)); await shot('t8_border');
  const b = s.trip.target; await at(b.x - 1.5, b.z, Math.PI / 2, 1); await walk(b.x + 4.5, b.z); s = await at(70, 21, Math.PI / 2, 1); ok('עוברים בגבול — עכשיו לסרט', s.trip.active.step === 'claim', s.trip.active.step);
  await at(70, 21, Math.PI / 2, 1, 1500); // המזוודה יורדת מהפתח כ-14 שנ' אחרי הנחיתה, כמו כולן
  let took = false; for (let i = 0; i < 60 && !took; i++) { s = await at(70, 21, Math.PI / 2, 1, 1); const w = s.trip.target, A = await page.evaluate(() => window.__TC3D.api('city').terminal().arrivals().carousels), c = A[s.trip.active.belt - 1], side = w.x >= c.x ? 1 : -1; await at(c.x + side * (c.r + 1.5), Math.max(c.z0, Math.min(c.z1, w.z)), side > 0 ? -Math.PI / 2 : Math.PI / 2, 1, 2); if (i === 0) await shot('t9_belt'); await F(); s = await at(c.x + side * (c.r + 1.5), Math.max(c.z0, Math.min(c.z1, w.z)), side > 0 ? -Math.PI / 2 : Math.PI / 2, 1, 6); took = s.trip.active.step === 'customs'; }
  ok('לוקחים את המזוודה שלי מהסרט', took, s.trip.active && s.trip.active.step);
  await at(157, 24, 0, 1); await walk(157, 14.6); s = await at(157, 13, 0, 1); ok('המכס, בנתיב הירוק', s.trip.active.step === 'exit', s.trip.active.step); await shot('t10_exit');
  const ex = s.trip.target; await at(ex.x, ex.z + 3, 0, 1); await walk(ex.x, ex.z - 4, 500); await until("(tm) => tm.state() === 'out'", 20000); ok('יוצאים אל המוניות — הטיול הושלם', !(await page.evaluate(() => window.__TC3D.api('city').terminal().trip().active)));
  await page.evaluate(() => window.__TC3D.step(30)); ok('השליטה חזרה והשורה למעלה ירדה', await page.evaluate(() => !document.querySelector('.tc-trip') && !document.querySelector('.tc-fly')));
  ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.message).slice(0, 300)); } finally { await browser.close(); await server.close(); }
console.log(`\n${res.filter(Boolean).length}/${res.length} עברו`); process.exit(res.every(Boolean) ? 0 : 1);

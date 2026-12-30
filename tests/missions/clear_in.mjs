#!/usr/bin/env node
// "אף פעם לא תקועים" (r8-clear), בתוך מבנה ובשמירה: החץ בקומה אחרת, המקש במרכז המסך, שואלים דמות, ושמירה/טעינה לא משנות את ההוראה.
// שימוש: node tests/missions/clear_in.mjs [--no-build] [--shots=תיקייה]   (TC3D_DIST — תיקיית בנייה)
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
if (shots) fs.mkdirSync(shots, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|KHR_parallel/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&flow&rstill&hintsec=7');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
const ev = (f, a) => page.evaluate(f, a);
const shot = async (n) => { if (shots) { await ev(() => { window.__TC3D.render(); }); await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, n + '.jpg'), type: 'jpeg', quality: 82 }); } };
const info = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = document.querySelector('.actprompt.on .ap-t'), k = document.querySelector('.actprompt.on kbd'); T.render(); return { obj: a && a.objective, step: a && a.stepId, guide: M.guide(), ptr: T.api('ui').pointerState(), hint: document.querySelector('.objective .ohint').textContent, stuck: document.querySelector('.objective').classList.contains('stuck'), key: k && k.textContent, prompt: p && p.textContent }; });
const step = (n) => ev((k) => { for (let i = 0; i < k; i += 10) { window.__TC3D.step(10); if (i % 60 === 0) window.__TC3D.api('ui').closePhone(); /* הטלפון נסגר לפי שעון אמיתי, והבדיקה רצה מהר ממנו */ } }, n);
const start = (id, from) => ev(([a, b]) => { const M = window.__TC3D.api('missions'); M._comms.reset(); const r = M.start(a, { force: true, from: b, cut: true }); window.__TC3D.step(10); return r; }, [id, from]);
const enter = async (b, storey) => {
  await ev((x) => { window.__r = 0; const RM = window.__TC3D.api('city').rooms(); RM.enter(x, { force: true }).then((r) => { window.__r = r ? 1 : -1; }); }, b);
  for (let i = 0; i < 120; i++) { if (await ev(() => window.__r)) break; await page.waitForTimeout(500); await step(2); }
  void storey; return ev(() => window.__r);
};
try {
  // 1. בחוץ: אחרי הזמן השני — חץ בולט, והרמז נשאר מתחת למטרה
  await start('m07', 0); await ev(() => { const T = window.__TC3D, a = T.api('missions').active().target; T.api('player').teleport(a.x + 34, a.z + 10, 2); T.api('missions')._comms.reset(); });
  await step(60 * 36); let i = await info();
  ok('בחוץ: רמז קבוע מתחת למטרה, המסגרת פועמת וחץ גדול', i.hint && i.stuck && i.ptr && i.ptr.loud && i.ptr.shown, `"${i.hint}" · ${i.ptr && i.ptr.text}`);
  await shot('out_loud');
  // מתקדמים — הרמז יורד
  await ev(() => { const T = window.__TC3D, a = T.api('missions').active().target; T.api('player').teleport(a.x + 18, a.z + 6, 2); }); await step(60);
  i = await info(); ok('התקרבו — הרמז והחץ יורדים', !i.hint && !i.stuck && !(i.ptr && i.ptr.loud), JSON.stringify({ step: i.step, hint: i.hint }));
  // 2. המקש במרכז המסך
  await start('m06', 0); await ev(() => { const T = window.__TC3D, a = T.api('missions').active().target; T.api('player').teleport(a.x, a.z, 0); T.api('missions')._comms.reset(); }); await step(40);
  i = await info(); ok('"F — …" גם גדול במרכז המסך', /^F — /.test(i.obj) && i.key === 'F' && i.obj.includes(i.prompt), `${i.obj} | ${i.key}: ${i.prompt}`); await shot('key');
  // 3. שמירה וטעינה באמצע שלב
  await start('m07', 2); await step(30); const b0 = await info();
  await ev(() => { const T = window.__TC3D, c = T.api('core'); c.save('auto'); T.api('player').teleport(1500, 1700, 0); T.step(5); c.load('auto'); }); await step(60 * 3);
  i = await info(); ok('שמירה וטעינה: אותו שלב, אותה הוראה', i.step === b0.step && i.obj === b0.obj, `${b0.step} "${b0.obj}" → ${i.step} "${i.obj}"`);
  // 4. דמות באמצע שלב
  await start('m07', 0); await ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active().target, N = T.api('npc'); T.api('player').teleport(a.x + 30, a.z, 0); T.step(10); const p = T.api('player').position(); N.spawn('zeev', { x: p.x + 1.4, z: p.z, heading: 0 }); M._comms.reset(); T.step(60); });
  i = await info(); const canAsk = i.guide && i.guide.near;
  await ev(() => { window.__TC3D.input.tap('action'); }); await step(20);
  const asked = await ev(() => window.__TC3D.events(60).filter((e) => e.type === 'mission:ask').map((e) => e.payload)[0] || null);
  ok('דמות ליד: "מה עכשיו?" והיא אומרת מה עושים', canAsk === 'zeev' && /לשאול/.test(i.prompt || '') && asked && asked.text.length > 10, `${i.prompt} → ${asked && asked.text}`);
  // 5. בתוך מבנה: משרד בקומה אחרת
  await start('m09', 1); await step(20);
  ok('נכנסו למגה־מוטורס', (await enter('mega')) === 1); await step(60);
  i = await info(); ok('בפנים: יש חץ בתוך המבנה', i.ptr && i.guide.point && i.guide.point.room, `"${i.obj}" · ${i.ptr && i.ptr.text}`); await shot('mega_in');
  await step(60 * 32); i = await info(); ok('בפנים אחרי הזמן השני — חץ בולט ורמז', i.ptr && i.ptr.loud && i.hint, `"${i.hint}" · ${i.ptr && i.ptr.text}`); await shot('mega_loud');
  await ev(() => { window.__TC3D.api('missions').abort(); window.__TC3D.api('city').rooms().exit(); }); await step(60); await page.waitForTimeout(800);
  // 6. היעד בחוץ, והשחקן בתוך מבנה
  await start('m07', 0); ok('נכנסו למטה המשטרה', (await enter('police')) === 1); await step(60);
  i = await info(); ok('היעד בחוץ: החץ מראה את היציאה', i.guide.point && i.guide.point.label === 'היציאה', `"${i.obj}" · ${JSON.stringify(i.guide.point)}`);
} catch (e) { ok('בלי חריגה', false, String(e).slice(0, 300)); }
ok('בלי שגיאות', !errors.length, [...new Set(errors)].slice(0, 4).join(' | '));
await browser.close(); server.close(); process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// יוסף עובר ל"בובה" (בתוך מבנה / סירה) וחוזר: בודק ששום תוכנית שיידר לא מתקמפלת באמצע המשחק.
// שימוש: node tests/player/onepass_programs.mjs [--dist <בנייה>] [--q low|high]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const server = await serve(path.resolve(arg('--dist', path.join(ROOT, 'dist'))), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const tod of [12, 22]) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(`${server.url}?test&nosave&nomenu&rq=${arg('--q', 'low')}&tod=${tod}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  const r = await page.evaluate(async () => {
    const T = window.__TC3D, P = T.api('player'), ren = T.api('render').renderer(), snap = () => ren.info.programs.map((p) => p.cacheKey);
    if (P.mode() === 'drive') { P.exit(); T.step(90); }
    for (let i = 0; i < 20; i++) { T.step(6); T.render(); await new Promise((q) => setTimeout(q, 20)); }
    const a = snap(), human = a.filter((k) => k.includes('tc-human')), p = P.position(), out = [];
    for (let i = 0; i < 6; i++) { P.puppet({ x: p.x, y: p.y, z: p.z, heading: 0 }); T.step(2); T.render(); }
    out.push(snap().filter((k) => !a.includes(k)));
    P.puppet(null); T.step(4); T.render();
    out.push(snap().filter((k) => !a.includes(k)));
    // כניסות אמיתיות: התאורה והשכבות של המקום. נספרות רק תוכניות של דמויות
    const nap = (t) => new Promise((q) => setTimeout(q, t)), hum = () => snap().filter((k) => k.includes('tc-human') && !a.includes(k)), real = {};
    const H = T.api('home'), Y = T.api('city').synagogue && T.api('city').synagogue();
    const go = async (name, enter, inside, exit) => { try { await enter(); let i = 0; for (; i < 400 && !inside(); i++) { T.step(4); await nap(20); } const b = snap(), late = () => snap().filter((k) => k.includes('tc-human') && !b.includes(k)); for (let k = 0; k < 15; k++) { T.step(4); T.render(); await nap(20); } real[name] = { in: !!inside(), puppet: P.puppetOn(), warm: hum().length, fresh: late() }; await exit(); for (let k = 0; k < 40; k++) { T.step(4); await nap(20); } T.render(); } catch (e) { real[name] = { err: String(e && e.message), fresh: [] }; } };
    await go('הבית', () => H.enter && H.enter(), () => H.inside(), () => H.exit && H.exit());
    if (Y) await go('בית הכנסת', () => Y.enter(), () => Y.state() === 'in', () => Y.exit());
    const C = T.api('city'), M = C.mall && C.mall(), RM = C.rooms && C.rooms();
    if (M && M.enter) await go('הקניון', () => M.enter(), () => M.state() === 'in', () => M.exit && M.exit());
    if (RM) await go('תחנת הרדיו', () => RM.enter('radio'), () => RM.state() === 'in', () => RM.exit());
    return { n: a.length, human, out, real };
  });
  const fresh = [...new Set([...r.out.flat(), ...Object.values(r.real).flatMap((q) => q.fresh)])];
  for (const [k, q] of Object.entries(r.real)) { const okIn = q.in && q.puppet; if (!okIn) bad++; console.log(`  ${okIn ? '✓' : '✗'} ${k}: בפנים ${!!q.in}, יוסף מצויר בפנים ${!!q.puppet}, תוכניות דמות: ${q.warm || 0} בטעינה, ${q.fresh.length} אחרי הכניסה${q.err ? ' — ' + q.err : ''}`); }
  if (fresh.length) bad++;
  console.log(`${fresh.length ? '✗' : '✓'} ${tod}:00 — ${fresh.length} תוכניות חדשות (היו ${r.n}, מהן ${r.human.length} של דמויות)`);
  for (const k of fresh) for (const h of r.human) { const A = k.split(','), B = h.split(','); console.log('  הבדל:', A.map((v, i) => (v !== B[i] ? `${i}:${String(B[i]).slice(0, 40)}→${String(v).slice(0, 40)}` : '')).filter(Boolean).join(' ').slice(0, 300)); }
  await page.close();
}
await browser.close(); server.close && server.close();
process.exit(bad ? 1 : 0);

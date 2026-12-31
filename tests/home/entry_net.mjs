// בית השכן כשהרשת לא יציבה (הבעלים, 31.12: "כאילו כן לחצי שנייה, אבל לא באמת נכנס"). בזמן אמת, עם טעינה כמו באתר.
//   node tests/home/entry_net.mjs [--only=near|inside|never]   (TC3D_DIST — תיקיית הבנייה)
// near   — מפת המגרש לא מגיעה בשלושת הניסיונות הראשונים: השחקן עומד בקו המגרש עם הסבר, לא נזרק לרחוב; ואחר כך נכנסים ונשארים בפנים
// inside — קובץ של הפנים מגיע פגום פעמיים: הכניסה מצליחה מאחורי אותו מסך
// never  — הקובץ לא מגיע בכלל: אין קפיצה לרחוב, ויש הסבר על המסך
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let bad = 0; const ok = (c, t) => { console.log(`  ${c ? '✓' : '✗'} ${t}`); if (!c) bad++; };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const CASES = { near: [/n7_near\.nv/, 3, false], inside: [/n7_ground\.nv/, 2, true], never: [/n7_walk\.nv/, Infinity, false] };
for (const [name, [rx, times, cut]] of Object.entries(CASES)) {
  if (only.length && !only.includes(name)) continue;
  console.log(name);
  const page = await browser.newPage({ viewport: { width: 200, height: 112 } }); page.setDefaultTimeout(90000);
  let n = 0;
  await page.route(rx, async (r) => {
    if (++n > times) return r.continue();
    if (!cut) return r.abort();
    const q = await r.fetch(), t = await q.text(); return r.fulfill({ status: 200, body: t.slice(0, t.length >> 1) });
  });
  await page.goto(`${server.url}?test&run&budget&realidle&keys&nosave&nomenu&seed=3&weather=clear&rq=low&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const info = () => page.evaluate(() => { const i = window.__TC3D.api('home').neighbor.info(); return { near: i.near, inside: i.inside }; });
  // על החניה, 2 מ' מראש המדרגות, עם הפנים אליהן
  await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), N = T.api('home').neighbor, s = N.sill(0); P.exit(true); P.teleport(s.x - 1.25, s.z - 13, Math.PI); window.__j = 0; let q = P.position(); window.__f = setInterval(() => { const p = P.position(); if (!N.info().inside && Math.hypot(p.x - q.x, p.z - q.z) > 3) window.__j++; q = p; }, 16); });
  if (name !== 'inside') {
    if ((await info()).near) ok(false, 'הקובץ היה אמור להיחסם');
    await page.keyboard.down('ArrowUp');
    const told = await page.waitForFunction(() => /בית השכן נטען|הבית לא מגיע מהרשת/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false);
    await page.waitForTimeout(2500); await page.keyboard.up('ArrowUp');
    ok(told, 'הסבר על המסך בזמן שהבית נטען'); ok(await page.evaluate(() => window.__j) === 0, 'לא נזרק לרחוב');
  }
  if (name === 'never') { ok(!(await info()).inside, 'לא נכנס בלי מפה'); await page.close(); continue; }
  ok(await page.waitForFunction(() => window.__TC3D.api('home').neighbor.info().near, null, { timeout: 40000 }).then(() => true, () => false), 'המפה נטענה לבד');
  await page.evaluate(() => { clearInterval(window.__f); const T = window.__TC3D, s = T.api('home').neighbor.sill(0); T.api('player').teleport(s.x + s.out[0] * 2.2, s.z + s.out[1] * 2.2, (Math.atan2(-s.out[0], s.out[1]) + Math.PI * 2) % (Math.PI * 2), s.y); });
  await page.waitForTimeout(300); await page.keyboard.down('ArrowUp');
  ok(await page.waitForFunction(() => window.__TC3D.api('home').neighbor.info().inside, null, { timeout: 30000 }).then(() => true, () => false), 'נכנס');
  await page.waitForTimeout(1500); await page.keyboard.up('ArrowUp'); ok((await info()).inside, 'ונשאר בפנים');
  await page.close();
}
await browser.close(); server.close?.();
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

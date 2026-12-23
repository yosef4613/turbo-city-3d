// סצנה אחת לאורך זמן: מתחיל משימה מצעד מסוים ומצלם כל כמה שניות — כדי לשפוט בימוי (מי בתמונה, מה רואים כשהשורה נאמרת).
// שימוש: TC3D_DIST=<dist> TC3D_DURS=<durs> node tests/review/story_scene.mjs --out=<dir> m01:5:4,10,16 m10:2:3,6 …   (משימה:אינדקס הצעד:שניות)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../../tools/serve.mjs';
const OUT = path.resolve((process.argv.find((a) => a.startsWith('--out=')) || '--out=/tmp/story_scene').slice(6));
const jobs = process.argv.slice(2).filter((a) => /^[mgh]\d+:/.test(a)).map((a) => a.split(':'));
const D = process.env.TC3D_DURS ? JSON.parse(fs.readFileSync(process.env.TC3D_DURS, 'utf8')) : {};
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const [id, k, secs] of jobs) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.addInitScript((d) => { globalThis.__DUR = d; window.AudioContext = undefined; window.webkitAudioContext = undefined; }, D);
  await page.goto(server.url + '?test&rstill&q=medium');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
  // ליד המקום של הצעד: הצעדים הקודמים קובעים אותו
  await page.evaluate(([id, k]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    T.step(60);
    const near = (n) => { M.start(id, { force: true, from: n }); T.step(5); const a = M.active(); return a && a.target; };
    for (let n = k; n >= 0; n--) { const t = near(n); if (t) { if (P.vehicle()) P.exit(true); P.teleport(t.x, t.z, 0); T.step(20); break; } }
    M.start(id, { force: true, from: k });
  }, [id, +k]);
  let at = 0;
  for (const s of secs.split(',').map(Number)) {
    await page.evaluate((n) => { for (let i = 0; i < n; i += 20) window.__TC3D.step(20); }, Math.round((s - at) * 60)); at = s;
    await page.waitForTimeout(at < 4 ? 2500 : 700);
    await page.evaluate(() => window.__TC3D.step(2));
    await page.screenshot({ path: path.join(OUT, `${id}_${k}_${String(s).padStart(3, '0')}.png`), timeout: 60000 });
  }
  console.log(id, k, JSON.stringify(await page.evaluate(() => { const a = window.__TC3D.api('missions').active(); return a && [a.stepId, a.phase, a.objective]; })));
  await page.close();
}
await browser.close(); server.close && server.close(); process.exit(0);

// צילומי רגעי המפתח של הסיפור (מכונה 69): מה באמת רואים כשהשורה נאמרת. 960×540, איכות לפי --q.
// שימוש: TC3D_DIST=<dist> node tests/review/story_shots.mjs --out=<dir> [--only=m10.s4,m29.s2] [--q=low]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg('out', '/tmp/story_shots')), only = arg('only', '').split(',').filter(Boolean);
// [שלב, שלב פנימי, צעדי המתנה, החזקת F?]
const S = [
  ['m01.s2', '', 100], ['m02.s1', '', 150], ['m05.s4', 'drop', 60], ['m06.s2', '', 120], ['m07.s1', '', 60], ['m07.s2', '', 150], ['m08.s3', 'work', 150, 1], ['m09.s2', '', 150],
  ['m10.s2', '', 150], ['m10.s4', '', 90, 0, 'near'], ['m11.s2', 'look', 110], ['m12.s3', '', 60, 0, 'near'], ['m13.s1', '', 200], ['m13.s2', 'look', 110], ['m15.s2', 'look', 150],
  ['m16.s3', '', 90], ['m16.s4', 'look', 150], ['m17.s3', '', 120], ['m18.s5', '', 150], ['m20.s2', '', 120, 0, 'near'], ['m20.s4', 'look', 150], ['m21.s2', 'drop', 90, 0, 'near'],
  ['m22.s1', 'pickup', 90, 0, 'near'], ['m22.s2', 'pickup', 90, 0, 'near'], ['m22.s3', 'pickup', 90, 0, 'near'], ['m23.s2', '', 240], ['m24.s2', 'look', 150], ['m24.s4', '', 150], ['m25.s2', 'look', 150],
  ['m26.s2', '', 150], ['m28.s2', 'work', 220, 1], ['m29.s2', 'wait', 200, 0], ['m29.s2', 'wait', 1500, 0], ['m30.s2', '', 150], ['m30.s3', '', 200],
];
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--disable-background-timer-throttling', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
await page.goto(server.url + '?test=missions&rstill&q=' + arg('q', 'medium'));
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
let n = 0;
for (const [stepId, phase, wait, hold, near] of S) {
  n++;
  if (only.length && !only.includes(stepId)) continue;
  const id = stepId.slice(0, 3);
  const r = await page.evaluate(({ id, stepId, phase, wait, hold, near }) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    M.start(id, { force: true });
    const res = window.__solveMission(id, { noStart: true, untilStep: stepId, untilPhase: phase === 'wait' ? '' : phase || '' });
    const a = M.active();
    if (near && a && a.target) { P.teleport(a.target.x + 14, a.target.z + 10, Math.atan2(-14, 10)); T.step(120); }
    if (phase === 'wait' && a && a.target) { P.teleport(a.target.x, a.target.z, 0); T.step(30); }
    if (hold) M.trigger('interact');
    T.step(wait);
    const b = M.active();
    return { ok: res.ok, why: res.why, at: b && b.stepId + '|' + (b.phase || ''), tod: T.state().tod, wx: (T.state().render || {}).weather, npcs: (T.state().npc || {}).count };
  }, { id, stepId, phase, wait, hold, near });
  await page.setViewportSize({ width: 960, height: 540 });
  await page.evaluate(() => { for (let k = 0; k < 6; k++) window.__TC3D.step(2); });
  // כרטיסי הטלפון והכותרות נסגרים לפי זמן אמיתי, והצעדים רצים מהר — מחכים, ואז פריים אחרון
  await page.waitForTimeout(9000);
  await page.evaluate(() => window.__TC3D.step(2));
  const f = `${String(n).padStart(2, '0')}_${stepId}.jpg`;
  await page.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 80, timeout: 90000 });
  await page.setViewportSize({ width: 192, height: 108 });
  console.log(f, JSON.stringify(r));
}
await browser.close(); server.close && server.close(); process.exit(0);

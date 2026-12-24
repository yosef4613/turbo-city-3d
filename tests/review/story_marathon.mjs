// הסיפור כולו בריצה אחת, m01 עד g5 והבית: דפדפן אחד, משחק חדש אחד, בלי טעינה מחדש ובלי דילוג. כל פרק משוחק בבוט שלו, על אותו עמוד.
// בגבולות: כסף, דרגה, זמן, ערימת JS אחרי איסוף זבל, צמתי DOM, מאזינים, גאומטריות וטקסטורות.
// node tests/review/story_marathon.mjs --wt=<worktree שנבנה ב-story_build.sh> --dist=<dist> --out=<תיקייה> [--from=N]   (--from: ממשיך בקטע N על STORY_CDP קיים)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { serve } from '../../tools/serve.mjs';
import { chasePage } from './story_chase_page.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const WT = path.resolve(arg('wt')), DIST = path.resolve(arg('dist')), OUT = path.resolve(arg('out')), PORT = +arg('port', 9333), T0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });
// ---- עותק של הבוטים בתוך ה-worktree הזמני: אותו עמוד, בלי ההכנות של "מתחילים מאמצע הסיפור" ----
const PW = path.resolve('tests/review/story_pw.mjs'), M = path.join(WT, 'tests/missions');
const patch = (f, out, list) => { let s = fs.readFileSync(path.join(M, f), 'utf8').replace(/from 'playwright'/, `from '${PW}'`); for (const [a, b] of list) { if (!s.includes(a)) throw new Error(`${f}: לא נמצא "${a.slice(0, 60)}"`); s = s.replace(a, b); } fs.writeFileSync(path.join(M, out), s); };
patch('ch12_play.mjs', 'mar12.mjs', [["if (FROM && id < FROM) {", "if (FROM && id < FROM) { continue;"], ["if (FROM && id === FROM) {", "if (false) {"]]);
patch('ch34_play.mjs', 'mar34.mjs', [["if (id < FROM) {", "if (id < FROM) { continue;"], ["    if (id === FROM) {\n", "    if (false) {\n"], ["if (id === FROM) await drainSkipped();", ""],
  ["  let av = await avail(), waited = 0;", "  let av = await avail(), waited = 0; const RUN0 = ((await st()).a || {}).id === id; if (RUN0) av = { x: null };"], ["else { await tap('mission'); await step(10); }", "else if (!RUN0) { await tap('mission'); await step(10); }"], ["if (id === FROM && TOD[id] != null)", "if (false)"],
  ["  if (await playSpecial(a, obj, s)) return true;", "  if (a.stepId === 'm13.s1' && a.phase === 'mini_flee' && s.vid && await ev(() => !!window.__chase)) { const r = await ev(() => { window.__bot.off(); return window.__chase(300); }); await periodic('chase'); if (r.fail || r.win) console.log('   מרדף: ' + JSON.stringify({ win: r.win, t: Math.round(r.t / 60), gaps: r.gaps, backs: r.backs })); return true; }\n  if (await playSpecial(a, obj, s)) return true;"]]);
patch('play_ch56.mjs', 'mar56.mjs', [["if (id < FROM) await ev(", "if (false) await ev("], ["T.setTime(16.5); for (let i = 0; i < 1500", "return; for (let i = 0; i < 1500"], ["if (T.api('missions').active() || go) return;", "return;"], ["if (FROM >= 'm21') await ev(", "if (false) await ev("], ["m24: [552, 1796] }[FROM]", "m24: [552, 1796] }['']"]]);
fs.writeFileSync(path.join(M, 'human/marh.mjs'), fs.readFileSync(path.join(M, 'human/human.mjs'), 'utf8').replace(/from 'playwright'/, `from '${PW}'`));
patch('human/seq.mjs', 'human/marseq.mjs', [["from './human.mjs'", "from './marh.mjs'"], ["for (let k = 0; k < 60; k++) {\n", "return { seq, at: to };\n  for (let k = 0; k < 60; k++) {\n"]]);

const D = JSON.parse(fs.readFileSync(path.join(WT, 'src/core/dur69.json'), 'utf8'));
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
// הקשר ברירת המחדל: רק הוא נראה לבוטים שמתחברים ב-CDP
const cb = await chromium.connectOverCDP('http://127.0.0.1:' + PORT), ctx = cb.contexts()[0], page = await ctx.newPage();
await page.setViewportSize({ width: 192, height: 108 });
let crashed = false; page.on('crash', () => { crashed = true; console.log('!! הדף קרס'); });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript((d) => { globalThis.__DUR = d; window.AudioContext = undefined; window.webkitAudioContext = undefined; }, D);
await page.goto(server.url + '?test&rstill&flow&keys&q=low');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
// הבוט שמשחק במקשים מכבה את הציור (renderer.render) כדי לרוץ מהר: שומרים את המקורי, ומחזירים אחרי כל קטע
await page.evaluate(() => { const r = window.__TC3D.api('render').renderer(); window.__realRender = r.render; });
const drawOn = () => page.evaluate(() => { const r = window.__TC3D.api('render').renderer(); r.render = window.__realRender; delete r.__off; });
await page.evaluate(chasePage, { every: 3, lag: 9, dead: 0.07, top: 17 }); // המרדף של m13: הנהג של story_chase
const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
const marks = [];
async function mark(name) {
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const g = await page.evaluate(() => { const T = window.__TC3D, s = T.state(), E = T.api('economy'), R = T.api('render'); let info = null; try { const r = R.renderer ? (typeof R.renderer === 'function' ? R.renderer() : R.renderer) : null; info = r && { geo: r.info.memory.geometries, tex: r.info.memory.textures, prog: (r.info.programs || []).length }; } catch { /* */ }
    const e = s.economy || {}; return { tick: s.tick, day: s.day, tod: s.tod, money: E.money ? (typeof E.money === 'function' ? E.money() : E.money) : e.money, rank: e.rank || e.level || null, xp: e.xp ?? null, done: T.api('missions').progress().done.length, active: (T.api('missions').active() || {}).id || null, veh: (() => { try { return T.api('vehicles').list().length; } catch { return null; } })(), info }; });
  const r = { name, real: Math.round((Date.now() - T0) / 1000), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, ...g }; marks.push(r);
  console.log('◆ ' + JSON.stringify(r)); fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify(marks, null, 1));
}
const run = (label, args) => new Promise((res) => { const f = fs.openSync(path.join(OUT, label + '.log'), 'w'), c = spawn('node', args, { cwd: WT, env: { ...process.env, STORY_CDP: 'http://127.0.0.1:' + PORT, TC3D_DIST: DIST, TC3D_SHOTS: OUT + '/shots12' }, stdio: ['ignore', f, f] }); const k = setTimeout(() => c.kill(), 60 * 60000); c.on('exit', (x) => { clearTimeout(k); console.log(`   ${label}: יציאה ${x} · ${Math.round((Date.now() - T0) / 1000)} שנ' אמת`); res(x); }); });
const c12 = (a, b, x = []) => ['tests/missions/mar12.mjs', '--no-build', '--shots', `--from=${a}`, `--upto=${b}`, '--flow', ...x], c34 = (a, b) => ['tests/missions/mar34.mjs', `--dist=${DIST}`, `--shots=${OUT}/shots34`, `--from=${a}`, `--upto=${b}`, '--max-min=55', '--noprobe'], c56 = (a, b) => ['tests/missions/mar56.mjs', `--dist=${DIST}`, `--from=${a}`, `--upto=${b}`, '--shots', '--every=30', `--out=${OUT}/shots56`], hm = (id) => ['tests/missions/human/marseq.mjs', `--dist=${DIST}`, `--from=${id}`, '--n=1', `--shots=${OUT}/${id}`];
const SEG = [['פרק 1', 'm01-05', ['tests/missions/mar12.mjs', '--no-build', '--shots', '--newgame', '--upto=m05']], ['', 'h1', hm('h1')], ['פרק 2', 'm06-10', c12('m06', 'm10')], ['', 'g2', hm('g2')], ['פרק 3', 'm11-15', c34('m11', 'm15')], ['', 'g3', hm('g3')], ['פרק 4', 'm16-19', c34('m16', 'm19')], ['', 'h2', hm('h2')], ['', 'm20', c34('m20', 'm20')], ['', 'g4', hm('g4')], ['פרק 5', 'm21-25', c56('m21', 'm25')], ['פרק 6', 'm26-29', c56('m26', 'm29')], ['', 'h3', hm('h3')], ['', 'm30', c56('m30', 'm30')], ['אחרי הסיפור', 'g5', hm('g5')]];
for (const [ch, label, args] of SEG) { if (crashed) break; await mark((ch ? ch + ' · ' : '') + 'לפני ' + label); await run(label, args); if (!crashed) await drawOn(); }
if (!crashed) await mark('סוף');
console.log('שגיאות עמוד:', errs.length, errs.slice(0, 5).join(' | ')); await browser.close(); process.exit(0);

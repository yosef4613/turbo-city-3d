// הרצה משותפת לבדיקות קריירות הרחוב (courier.mjs, tours.mjs, cityworks.mjs): כל המצבים מההתחלה ועד הסוף, ביטול באמצע, וצילומים.
// שימוש: node tests/jobs/<שם>.mjs [--no-build] [--shots] (צילומים ל-docs/v2/r5-careers, ב-low וב-high)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const read = (f) => fs.readFileSync(path.join(ROOT, 'tests/jobs', f), 'utf8');

export async function runCareer({ job, modes, hooks = '{}', extra, shots = [] }) {
  if (!argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
  const results = [];
  const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (q, vp) => {
    const page = await browser.newPage({ viewport: vp });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + q);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
    for (const f of ['helpers.js', 'careers_play.js']) await page.addScriptTag({ content: read(f) });
    await page.addScriptTag({ content: `window.__hooks = ${hooks}; window.__jn = ${JSON.stringify(job)};` });
    return page;
  };
  try {
    if (!argv.includes('--only-shots')) {
      const page = await open('?test&seed=5&tod=11', { width: 480, height: 270 });
      const j = await page.evaluate(() => { window.__careers.open(window.__jn); return window.__TC3D.api('missions').jobs().find((x) => x.id === window.__jn); });
      ok('העבודה ברשימה ופתוחה', j && j.available, JSON.stringify(j));
      const dep = await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 6; i++) T.step(60); const c = T.api('missions').careers().find((x) => x.id === window.__jn), d = typeof c.depot === 'function' ? c.depot(T) : c.depot; const P = T.api('player'); if (P.vehicle()) P.exit(true); T.step(2); P.teleport(d.x, d.z, 0); T.step(30); const n = T.api('ui').placeNear(); return { d, n: n && (n.name || n.id || n) }; });
      ok('יש מקום בעולם שמתחילים בו (F)', !!dep.n, JSON.stringify(dep).slice(0, 200));
      for (const m of modes) {
        const r = await page.evaluate(async (name) => { const J = window.__careers, a = J.start(window.__jn, name); if (!a) return { why: 'לא התחיל' }; const o = await J.run(window.__hooks, 700); return { ...o, title: a.title }; }, m.name);
        ok(`${m.name}: מההתחלה ועד הסוף, ושולם`, r.done && r.paid > 0, `₪${r.paid} · ${(r.log || []).join('→')}${r.still ? ' · נשאר: ' + r.still : ''}${r.why || ''}`);
        if (!r.done) await page.evaluate(() => window.__TC3D.api('missions').abort());
        const l = await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 40; i++) { T.step(30); T.render(); } return window.__careers.left(); });
        ok(`${m.name}: בסוף הכול נוקה`, !l.objs.length && l.ctl && !l.act && !l.choice && !l.hud, JSON.stringify(l));
      }
      for (const m of modes) {
        const l = await page.evaluate(async ([name, n]) => {
          const T = window.__TC3D, J = window.__careers, was = J.left().men;
          J.start(window.__jn, name);
          await J.upto(n, 160);
          const mid = window.__CAREER && window.__CAREER.cur ? window.__CAREER.cur.id : null;
          T.api('missions').abort(); T.step(10); T.render();
          const L = J.left(); return { mid, ...L, men: L.men.filter((x) => !was.includes(x)) }; // מי שעוד הולך משם מהעבודה הקודמת
        }, [m.name, m.cancel]);
        ok(`${m.name}: ביטול באמצע (${l.mid}) מנקה הכול`, l.mid === m.cancel && !l.objs.length && !l.men.length && l.ctl && !l.act && !l.choice && !l.hud, JSON.stringify(l));
      }
      if (extra) await extra(page, ok);
      ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | ').slice(0, 500));
      await page.close();
    }
    if (argv.includes('--shots') || argv.includes('--only-shots')) {
      const dir = path.join(ROOT, 'docs/v2/r5-careers');
      fs.mkdirSync(dir, { recursive: true });
      const only = (argv.find((a) => a.startsWith('--pick=')) || '').slice(7);
      for (const q of (argv.find((a) => a.startsWith('--q=')) || '--q=low,high').slice(4).split(',')) {
        const page = await open('?test&seed=5&tod=11', { width: 1120, height: 630 });
        await page.addStyleTag({ content: '.phone-wrap,.mbrief,.call,.subs{display:none!important}' }); // שיחות של הסיפור (מ-prepare) לא מכסות את הצילום
        // האיכות היא הגדרה (אין פרמטר כזה בכתובת); בודקים שהציור באמת עבר אליה
        const real = await page.evaluate(async (v) => { const T = window.__TC3D; T.settings.set('quality', v); T.step(5); for (let i = 0; i < 6; i++) { T.render(); await new Promise((r) => setTimeout(r, 120)); } return T.api('render').quality(); }, q);
        ok(`האיכות בצילום: ${q}`, real === q, String(real));
        const up = await page.evaluate(() => { const T = window.__TC3D; window.__careers.open(window.__jn); const e = T.errors(); return { jobs: T.api('missions').jobs().filter((x) => x.id === window.__jn), money: T.api('economy').money(), err: Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join(';').slice(0, 200)) }; });
        if (!up.jobs.length || !up.jobs[0].available || up.err.length) console.log('הדף לא מוכן לצילום', q, JSON.stringify(up).slice(0, 600));
        for (const s of shots) {
          if (only && s.name !== only) continue;
          const info = await page.evaluate(async (src) => (0, eval)('(' + src + ')')(), s.run.toString()).catch((e) => 'ERR ' + e.message.slice(0, 300));
          await page.screenshot({ path: path.join(dir, `${job}_${s.name}_${q}.jpg`), type: 'jpeg', quality: 78, timeout: 120000 }).catch((e) => console.log('צילום נכשל', e.message.slice(0, 80)));
          console.log('צילום', job, s.name, q, JSON.stringify(info || null).slice(0, 160));
          await page.evaluate(() => { window.__TC3D.api('player').cameraCut(null); window.__TC3D.api('missions').abort(); window.__TC3D.step(5); });
        }
        await page.close();
      }
    }
  } catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 600)); }
  await browser.close(); await server.close();
  const bad = results.filter((x) => !x).length;
  console.log(`\n${results.length - bad}/${results.length} עברו`);
  process.exit(bad ? 1 : 0);
}

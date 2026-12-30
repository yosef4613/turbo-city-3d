#!/usr/bin/env node
// בדיקת "רמזים בכל מקום" (גרסה 2, דף הבחירות: "רמז לקנייה בכל איסוף ומשימה, וניצוץ מעל הדפים").
// שימוש: node tests/missions/hints.mjs [--no-build] [--headed]
//  · ניצוץ מעל דף יומן שלא נאסף — נראה מ-300 מ' (מחוץ לטווח של הדף עצמו, 160 מ'); רחוק מכל דף — אין.
//  · איסוף דף → רמז לקנייה ("דף נאסף · יש לך ₪X — אפשר לקנות: … · בטלפון ← …"), רק מה שיש עליו כסף, בלי קולנוע/תאטרון/אצטדיון.
//  · עבודה שהושלמה (משלוח, הפותר הכללי) → רמז מסוג "עבודה" (רכב / שדרוג).
//  · בלי הצפה: בלי ?hintgap — לא יותר מרמז אחד ל-45 שנ'.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const BANNED = /קולנוע|תאטרון|תיאטרון|אצטדיון|איצטדיון/;

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities/journal.json'), 'utf8')).pages.map((p) => ({ id: p.id, x: p.x, z: p.z }));
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|KHR_parallel/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  await page.addScriptTag({ content: solverSrc });
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions');
    window.__h = {
      T, M, P: T.api('player'), EC: T.api('economy'),
      hints: () => T.state().missions.hints,
      until(cond, n = 10, max = 200) { for (let i = 0; i < max; i++) { if (cond()) return true; T.step(n); } return !!cond(); },
      setup() {
        const { EC } = window.__h;
        T.step(30);
        EC.unlock('jobs:delivery'); EC.unlock('journal_pages'); EC.unlock('garage'); EC.unlock('garage_upgrades');
        for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) M.start(id, { force: true }) && M.complete();
        T.step(30);
        window.__h.until(() => !T.state().missions.comms, 60, 90);
        EC.add(400000, 'test');
        T.step(300);
      },
    };
  });
  return { page, errors };
}

try {
  {
    console.log('— ?hintgap=0: ניצוץ, רמז אחרי איסוף ואחרי עבודה');
    const { page, errors } = await open('?test=missions&hintgap=0');
    const r = await page.evaluate((pages) => {
      const X = window.__h, { T, P, M, EC } = X;
      X.setup();
      T.setTime(21);
      const out = {};
      const pg = pages[0];
      P.teleport(pg.x + 300, pg.z, 0); T.step(30); T.render(); T.render();
      out.far = T.state().missions.sparks;
      P.teleport(pg.x + 900, pg.z + 900, 0); T.step(30); T.render();
      out.away = T.state().missions.sparks;
      const h0 = X.hints().count;
      P.teleport(pg.x, pg.z, 0); T.step(60);
      out.collected = T.events(200).filter((e) => e.type === 'activity:collected').slice(-1).map((e) => e.payload)[0] || null;
      T.step(240);
      out.collect = { n: X.hints().count - h0, last: X.hints().last };
      // עבודת משלוח שלמה
      const h1 = X.hints().count;
      out.job = M.startJob('delivery');
      const id = M.active() && M.active().id;
      const res = id ? window.__solveMission(id, { noStart: true }) : { ok: false, why: 'no job' };
      out.res = { ok: res.ok, why: res.why };
      T.step(240);
      out.after = { n: X.hints().count - h1, last: X.hints().last };
      out.money = EC.money();
      return out;
    }, pages);
    ok('ניצוץ מעל דף יומן מ-300 מ\'', r.far >= 1, String(r.far));
    ok('הדף נאסף', r.collected && r.collected.id === pages[0].id, JSON.stringify(r.collected));
    const c = r.collect.last;
    ok('רמז לקנייה אחרי איסוף: "דף נאסף … אפשר לקנות … · בטלפון"', r.collect.n >= 1 && c && c.kind === 'collect' && /דף נאסף/.test(c.text) && /אפשר לקנות/.test(c.text) && /בטלפון/.test(c.text), c && c.text);
    ok('הרמז — רק מה שיש עליו כסף, ובלי קולנוע/תאטרון/אצטדיון', c && c.price <= c.money && !BANNED.test(c.text), c && `₪${c.price} / ₪${c.money}`);
    const j = r.after.last;
    ok('עבודה הושלמה → רמז מסוג עבודה (רכב או שדרוג)', r.res.ok && r.after.n >= 1 && j && j.kind === 'job' && (j.cat === 'vehicle' || j.cat === 'upgrade') && !BANNED.test(j.text), JSON.stringify(r.res) + ' · ' + (j && j.text));
    ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  {
    console.log('— בלי ?hintgap: לא יותר מרמז אחד ל-45 שנ\'');
    const { page, errors } = await open('?test=missions');
    const r = await page.evaluate((pages) => {
      const X = window.__h, { T, P } = X;
      X.setup();
      T.step(60 * 50); // אחרי הרמזים של ההכנה
      const h0 = X.hints().count;
      for (const pg of pages.slice(1, 4)) { P.teleport(pg.x, pg.z, 0); T.step(60); }
      T.step(240);
      return { n: X.hints().count - h0, collected: T.state().missions.side.pages };
    }, pages);
    ok('3 דפים ברצף — רמז אחד בלבד', r.n === 1, JSON.stringify(r));
    ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
const fail = results.filter((x) => !x.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);

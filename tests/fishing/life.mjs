#!/usr/bin/env node
// "מסביב לדיג" (מכונה 87) בדפדפן, עם מקשים אמיתיים: היומן בטלפון, רישיונות, מכירה בדוכן, שתי המשמרות, שלושת הסיפורים,
// קיר השיאים בבית, ושמירה וטעינה. שימוש: node tests/fishing/life.mjs [--no-build] · TC3D_DIST · TC3D_SHOTS · --only=a,b
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'fish_life'));
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (k) => !only.length || only.includes(k);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&nosave&nomenu&keys&tod=14.5');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });

const ev = (fn, arg) => page.evaluate(fn, arg);
const step = (n = 1) => ev((k) => { window.__TC3D.step(k); }, n);
const key = async (code, n = 2) => { await page.keyboard.press(code); if (/^Digit/.test(code) && (await ev(() => window.__TC3D.state().ui.digitPicks))) { await step(1); await page.keyboard.press('KeyF'); } await step(n); }; // במסך עם מחירים מספר רק בוחר, ו-F קונה
const shot = async (name) => { await step(0); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 86 }); };
const money = () => ev(() => window.__TC3D.api('economy').money());
// מחכים לפריימים אמיתיים (אנימציות CSS, קבצים שנטענים)
const settle = async (ms = 250, n = 2) => { await step(n); await page.waitForTimeout(ms); };
const land = (id, extra = {}) => ev(([i, x]) => {
  const F = window.__TC3D.api('fishing'), sp = F.journal().species.find((q) => q.id === i);
  F.land({ id: i, name: sp.name, size: x.size ?? 1, len: x.len ?? sp.len, kg: x.kg ?? 1.4, value: x.value ?? sp.value, keep: sp.keep }, { spot: x.spot || null, water: x.water || sp.water });
  window.__TC3D.step(1);
}, [id, extra]);
const tp = (x, z, h = 0) => ev(([a, b, c]) => { window.__TC3D.api('player').teleport(a, b, c); window.__TC3D.step(90); }, [x, z, h]);
const prompt = () => ev(() => { const e = document.querySelector('.tcui .prompt, .tcui .place-prompt'); return e ? e.textContent : ''; });
const near = () => ev(() => window.__TC3D.api('ui').placeNear());
const choiceText = () => ev(() => [...document.querySelectorAll('.tcui .choice.on [data-opt], .tcui .choice.on .opts button')].sort((a, b) => a.dataset.opt - b.dataset.opt).map((b) => b.textContent));
const goStand = async (id) => {
  const s = await ev((i) => { const F = window.__TC3D.api('fishing'); const q = F.lifeTest.standAt(i); return q && { x: q.x, z: q.z, h: q.h }; }, id);
  await tp(s.x + Math.sin(s.h) * 0.85, s.z + Math.cos(s.h) * 0.85, -s.h);
  await settle(100, 90);
  return s;
};

try {
  await step(120);
  await ev(() => { const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(); window.__TC3D.step(120); });
  ok('המערכת fishing עלתה', (await ev(() => window.__TC3D.statuses().fishing)) === 'ok');
  const j0 = await ev(() => window.__TC3D.api('fishing').journal());
  ok('ביומן 24 מינים, אף אחד לא נתפס', j0.species.length === 24 && j0.caught === 0, `${j0.species.length} / ${j0.caught}`);
  ok('6 מינים של תפוס ושחרר', j0.species.filter((s) => !s.keep).length === 6);

  if (want('catch')) {
    const m0 = await money();
    await land('FS-SE-03', { len: 41, kg: 1.2 });
    await land('FS-SE-02', { len: 36, kg: 0.5 });
    await land('FS-SE-04', { len: 92, kg: 8.4, size: 3, value: 480 });
    await land('FS-LK-01', { len: 64, kg: 4.1, size: 2, value: 120 });
    await land('FS-LK-02', { len: 33, kg: 0.7 });
    await land('FS-LK-03', { len: 75, kg: 4.5 });
    await step(10);
    const j = await ev(() => window.__TC3D.api('fishing').journal());
    ok('היומן רשם 6 מינים', j.caught === 6, j.caught);
    ok('שיא אישי — אורך ומשקל', j.species.find((s) => s.id === 'FS-SE-04').log.len === 92);
    const on = j.achievements.filter((a) => a.on).map((a) => a.id);
    ok('הישגים: דג ראשון, דג שיא, תפיסת הזהב', ['fish-first', 'fish-trophy', 'fish-valuable'].every((q) => on.includes(q)) && !on.includes('fish-ten'), on.join(','));
    ok('שפמנון שוחרר (מענק) ולא בצידנית', j.creel.count === 5 && (await money()) > m0, `צידנית ${j.creel.count}`);

    // היומן בטלפון — P ואז האפליקציה
    await key('KeyP', 10); await settle(500);
    const tile = page.locator('.tcui .ph-app[data-id="fish"]');
    ok('אפליקציית "יומן דגים" בטלפון', (await tile.count()) === 1);
    await tile.click(); await settle(500, 10);
    ok('24 כרטיסי דגים', (await page.locator('.tcui .fj-card').count()) === 24, await page.locator('.tcui .fj-card').count());
    await shot('01-journal');
    await page.locator('.tcui .fj-card[data-id="sp-FS-SE-04"]').click(); await settle(400, 6);
    ok('מסך מין: איפה, מתי, פיתיון והשיא', (await page.locator('.tcui .fj-row').count()) >= 5 && (await page.locator('.tcui .fj-rec').textContent()).includes('92'));
    await shot('02-journal-species');
    await key('Backspace', 6); await settle(300);
    await page.locator('.tcui .fj-chip[data-id="t-lic"]').click(); await settle(300, 6);
    ok('טאב רישיונות: שלושה', (await page.locator('.tcui .fj-lic').count()) === 3);
    await shot('03-journal-licences');
    await page.locator('.tcui .fj-chip[data-id="t-ach"]').click(); await settle(300, 6);
    ok('טאב הישגים: 17', (await page.locator('.tcui .fj-ach').count()) === 17);
    await shot('04-journal-achievements');
    await page.locator('.tcui .fj-chip[data-id="t-species"]').click(); await settle(200, 4);
    await key('KeyP', 20); await settle(400, 10);
  }

  if (want('licence')) {
    const st = () => ev(() => window.__TC3D.api('fishing').licence('FISH-OFF'));
    ok('דיג עמוק נעול לפני 15+10', (await st()) === 'none');
    for (let i = 0; i < 15; i++) await land('FS-LK-02');
    for (let i = 0; i < 10; i++) await land('FS-SE-01');
    ok('אחרי 15 בבריכה ו-10 בחוף — אפשר לקנות', (await st()) === 'can');
    await ev(() => window.__TC3D.api('economy').add(2000, 'test'));
    const m0 = await money();
    await ev(() => window.__TC3D.api('fishing').buyLicence('FISH-OFF'));
    ok('קנייה ב-250', (await st()) === 'owned' && m0 - (await money()) === 250, m0 - (await money()));
    ok('רישיון סירה לא נקנה בלי מבחן', (await ev(() => window.__TC3D.api('fishing').buyLicence('BOAT-B'))) === false);
    ok('הישג 10 דגים', (await ev(() => window.__TC3D.api('fishing').journal().achievements.find((a) => a.id === 'fish-ten').on)));
  }

  if (want('sell')) {
    if (!(await ev(() => window.__TC3D.api('fishing').creel().length))) { await land('FS-SE-03'); await land('FS-SE-02'); await land('FS-LK-01'); }
    await goStand('market');
    ok('הדוכן של שוק הדגים נבנה', (await ev(() => window.__TC3D.api('fishing').lifeTest.stands())).includes('market'));
    await shot('05-market-stand');
    ok('הנחיית F ליד הדוכן', (await near()) === 'שוק הדגים', await near());
    await key('KeyF', 6); await settle(200);
    const opts = await choiceText();
    ok('תפריט מכירה', opts.some((t) => t.includes('למכור את הדגים')), opts.join(' | '));
    const n = await ev(() => window.__TC3D.api('fishing').creel().length);
    const value = await ev(() => window.__TC3D.api('fishing').quote(0.95));
    const m0 = await money();
    await key('Digit1', 4);
    { const e = await ev(() => JSON.stringify([window.__TC3D.statuses().fishing, window.__TC3D.errors()])); if (!e.startsWith('["ok"')) console.log('ERR', e.slice(0, 900)); }
    ok('95% ממחיר החנות', (await money()) - m0 === value, `${(await money()) - m0} מתוך ${n} דגים`);
    ok('הצידנית התרוקנה', (await ev(() => window.__TC3D.api('fishing').creel().length)) === 0);
    ok('רואים את הדגים עוברים', (await ev(() => window.__TC3D.api('fishing').lifeTest.transfers())) === 1);
    await step(70); await shot('06-sale-moving');
    await step(150); await shot('07-sale-counter');
    await step(400);
    ok('האנימציה נגמרה ונוקתה', (await ev(() => window.__TC3D.api('fishing').lifeTest.transfers())) === 0);
  }

  if (want('mall')) {
    for (const id of ['FS-SE-03', 'FS-SE-02', 'FS-LK-01']) await land(id);
    const M = (fn, ...a) => ev(([f, x]) => window.__TC3D.api('city').mall()[f](...x), [fn, a]);
    await ev(() => { window.__TC3D.api('city').mall().enter(); window.__TC3D.step(60); });
    // הבנייה הראשונה של הקניון רצה ברקע, וזמנה תלוי בעומס של המחשב — מחכים לה, לא לשעון
    for (let i = 0; i < 60 && !(await ev(() => window.__TC3D.api('city').mall().inside())); i++) await settle(500, 20);
    await settle(400, 40);
    ok('בתוך הקניון', await ev(() => window.__TC3D.api('city').mall().inside()));
    const act = (await M('actions')).find((a) => a.id === 'shop-fishing');
    ok('דלפק "קרס וחכה"', !!act);
    if (act) {
      const plan = await M('plan'), c = plan.shops.find((q) => q.id === 'fishing');
      await M('walkTo', act.x, act.z, Math.atan2(c.counter.x - act.x, -(c.counter.z - act.z)));
      await settle(200, 40);
      await key('KeyF', 6); await settle(200);
      const menu = await M('menu');
      ok('במסך הקנייה: למכור את הדגים, ולקנות חכה ופיתיון', !!menu && menu.options[0].includes('למכור את הדגים') && menu.options.some((t) => /^חכת/.test(t)) && menu.options.some((t) => /^תולעת/.test(t)), menu && menu.options.join(' | '));
      const value = await ev(() => window.__TC3D.api('fishing').quote(1)), m0 = await money();
      await key('Digit1', 30);
      ok('מחיר מלא בחנות', (await money()) - m0 === value, `${(await money()) - m0} / ${value}`);
      await step(40); await settle(400, 4); await shot('20-mall-sale');
      ok('הדגים עוברים אל הדלפק', (await ev(() => window.__TC3D.api('fishing').lifeTest.transfers())) === 1);
      await step(500);
    }
    await ev(() => { window.__TC3D.api('city').mall().exit(); window.__TC3D.step(90); });
  }

  if (want('shift')) {
    await ev(() => window.__TC3D.api('core').setTime(14.6, 2)); await step(10);
    await goStand('sorting');
    await key('KeyF', 6); await settle(200);
    const opts = await choiceText();
    ok('שולחן המיון: מכירה ומשמרת', opts.some((t) => t.includes('משמרת מיון')), opts.join(' | '));
    const m0 = await money(), t0 = await ev(() => window.__TC3D.api('core').time().tod);
    const idx = opts.findIndex((t) => t.includes('משמרת'));
    await key('Digit' + (idx + 1), 40);
    ok('המשמרת התחילה', !!(await ev(() => window.__TC3D.api('fishing').lifeTest.shift)));
    await step(40); await shot('08-sorting');
    const KEYS = ['ArrowLeft', 'KeyF', 'ArrowRight'];
    { const a = await ev(() => window.__TC3D.api('fishing').lifeTest.shift.answer); await key(KEYS[(a + 1) % 3], 40); }
    ok('ארגז לא נכון — הדג חוזר', (await ev(() => window.__TC3D.api('fishing').lifeTest.shift.progress.mistakes)) === 1);
    for (let i = 0; i < 14; i++) {
      const s = await ev(() => window.__TC3D.api('fishing').lifeTest.shift);
      if (!s || s.progress.done) break;
      await key(KEYS[s.answer], 55);
      if (i === 4) await shot('09-sorting-mid');
    }
    await step(160);
    ok('9 דגים מוינו: ₪60 ועברו 30 דקות', (await money()) - m0 === 60 && (await ev(() => window.__TC3D.api('core').time().tod)) - t0 >= 0.5, `${(await money()) - m0}`);
    ok('השליטה חזרה', !(await ev(() => window.__TC3D.api('fishing').lifeTest.shift)));

    await ev(() => window.__TC3D.api('core').setTime(16.5, 2)); await step(10);
    await goStand('nets');
    await shot('10-net-rack');
    await key('KeyF', 6); await settle(200);
    const m1 = await money();
    console.log('NETS', await near(), JSON.stringify(await choiceText()));
    await key('Digit1', 60);
    ok('תיקון רשת התחיל', (await ev(() => window.__TC3D.api('fishing').lifeTest.shift?.kind)) === 'nets');
    await shot('11-nets');
    for (let i = 0; i < 6; i++) {
      await key('KeyF', 35);
      if (i === 2) await shot('12-nets-stitch');
      await step(70);
    }
    await step(160);
    ok('6 קרעים נתפרו: ₪75', (await money()) - m1 === 75, (await money()) - m1);
  }

  if (want('story')) {
    if ((await ev(() => window.__TC3D.api('fishing').journal().counts.total)) < 8) for (let i = 0; i < 8; i++) await land(i < 3 ? 'FS-LK-02' : 'FS-SE-03');
    await ev(() => window.__TC3D.api('core').setTime(9, 3)); await step(120);
    const M = () => ev(() => window.__TC3D.api('missions').active());
    if ((await ev(() => window.__TC3D.api('fishing').licence('FISH-OFF'))) !== 'owned') { // נסים שולח לים: הסיפור שלו מחכה לרישיון העמוק
      ok('בלי רישיון עמוק הסיפור של נסים עוד לא נפתח', !(await ev(() => window.__TC3D.api('fishing').lifeTest.stories())).find((s) => s.id === 'fish_nissim').ready);
      await ev(() => window.__TC3D.api('fishing').grantLicence('FISH-OFF')); await step(120); }
    const reg = await ev(() => window.__TC3D.api('fishing').lifeTest.stories());
    { const k = await ev(() => { window.__TC3D.step(120); return window.__TC3D.api('missions').available().map((a) => a.kind); });
      ok('עם סיפורי הדיג: עד 3 סיפורים, ושאר ההצעות כרגיל (סיפור + 4)', k.filter((q) => q === 'side').length >= 1 && k.filter((q) => q === 'side').length <= 3 && k.filter((q) => q !== 'side').length <= 5, k.join(',')); }
    ok('סיפור נסים (עם רישיון עמוק) והמטבח נפתחו אחרי תפיסות', reg.find((s) => s.id === 'fish_nissim').ready && reg.find((s) => s.id === 'fish_kitchen').ready, JSON.stringify(reg));
    // מריצים משימה עד הסוף: שיחות — advance, תפיסות — land, נסיעות — קפיצה ליעד
    const run = async (id, catches, shots = {}) => {
      await ev((i) => { window.__TC3D.api('missions').abort(); window.__TC3D.api('missions').start(i); window.__TC3D.step(30); }, id);
      const seen = [];
      for (let g = 0; g < 40; g++) {
        const a = await M();
        if (!a) break;
        if (a.id !== id) break;
        if (!seen.includes(a.type + ':' + a.stepId)) seen.push(a.type + ':' + a.stepId);
        if (a.type === 'fish_catch') { await catches(a); await step(40); continue; }
        if (a.type === 'drive_to') {
          await ev(() => { const t = window.__TC3D.api('ui').gps() || null; return t; });
          const tg = await ev((i) => { const s = window.__TC3D.api('missions').active(); return s && s.target; }, id);
          if (tg) await tp(tg.x + 0.5, tg.z + 2.5); else await ev(() => window.__TC3D.api('missions').advance());
          await step(60);
          if ((await M())?.type === 'drive_to') { await ev(() => window.__TC3D.api('missions').advance()); await step(30); }
          continue;
        }
        if (a.type === 'choice') { await settle(300, 90); if (shots.choice) await shots.choice(); await key('Digit1', 40); await step(400); await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()?.type === 'choice') M.advance(); window.__TC3D.step(20); }); continue; }
        if (a.type === 'fish_give') { if (shots.give) await shots.give(); await key('KeyF', 30); ok('במסירה רואים את הדגים עוברים אל דלפק המטבח', (await ev(() => window.__TC3D.api('fishing').lifeTest.transfers())) === 1); if (shots.giving) await shots.giving(); await step(260); continue; }
        if (shots.talk && !shots.did) { shots.did = true; await settle(300, 150); await shots.talk(); }
        await ev(() => window.__TC3D.api('missions').advance()); await step(40);
      }
      return { done: await ev((i) => window.__TC3D.api('missions').isDone(i), id), seen };
    };
    let r = await run('ss_fish_nissim', async (a) => { if (/חוף/.test(a.objective)) await land('FS-SE-03', { water: 'shore' }); else await land('FS-SE-05', { water: 'sea', len: 84, kg: 8.6 }); }, { talk: () => shot('13-nissim') });
    ok('"הדייג הוותיק מהמרינה" — מהתחלה עד הסוף', r.done, r.seen.join(' '));
    ok('נשאר סימן: המחברת של נסים ביומן', !!(await ev(() => window.__TC3D.api('fishing').journal().notebook)));

    await ev(() => window.__TC3D.api('fishing').addSpot({ id: 'test_pond', x: 1236, z: 1032, water: 'pond', dir: 0, name: 'בריכת הדיג' }));
    await ev(() => window.__TC3D.api('core').setTime(6, 4)); await step(90);
    ok('"הדג של הבוקר" נפתח כשדגו בבריכה', (await ev(() => window.__TC3D.api('fishing').lifeTest.stories())).find((s) => s.id === 'fish_morning').ready);
    r = await run('ss_fish_morning', async () => { await ev(() => window.__TC3D.api('core').setTime(6.2, 4)); await land('FS-LK-01', { water: 'pond' }); }, { talk: () => shot('14-eliyahu') });
    ok('"הדג של הבוקר" — עד הסוף', r.done, r.seen.join(' '));
    await ev(() => window.__TC3D.api('core').setTime(7, 4)); await tp(1241, 1053); await settle(200, 120);
    await ev(() => { const P = window.__TC3D.api('player'); P.cameraCut({ x: 1238.5, y: (window.__TC3D.api('world').heightAt(1241, 1047) || 0) + 2.0, z: 1051.5, lx: 1241, ly: (window.__TC3D.api('world').heightAt(1241, 1047) || 0) + 0.6, lz: 1047, duration: 99, then: 'hold', blend: 0 }); });
    await step(30); await shot('15-bench');
    await ev(() => window.__TC3D.api('player').cameraCut(null, { jump: true }));

    r = await run('ss_fish_kitchen', async () => { for (let i = 0; i < 4; i++) await land('FS-SE-10', { kg: 1.6 }); }, { give: () => shot('16-kitchen'), giving: () => step(60).then(() => shot('17-kitchen-give')) });
    ok('"הדגים של המטבח" — עד הסוף', r.done, r.seen.join(' '));
    await step(600);
    await goStand('kitchen');
    console.log('KIT', await ev(() => JSON.stringify([window.__TC3D.api('missions').active(), window.__TC3D.api('fishing').lifeTest.stands(), window.__TC3D.api('player').position()])));
    ok('לוח המטבח נשאר בשוק', (await ev(() => window.__TC3D.api('fishing').lifeTest.stands())).includes('kitchen') && (await near()) === 'המטבח של השוק', await near());
    await shot('18-kitchen-board');
  }

  if (want('home')) {
    if (!(await ev(() => window.__TC3D.api('fishing').hasTrophy()))) await land('FS-SE-04', { len: 92, kg: 8.4, size: 3, value: 480 });
    await ev(() => window.__TC3D.api('core').setTime(11, 5));
    const info = await ev(() => { const H = window.__TC3D.api('home').info(); return H && H.door; });
    await tp(info.x, info.z + 2);
    await ev(() => { window.__TC3D.api('home').enter(); window.__TC3D.step(60); });
    await settle(800, 60);
    const w = await ev(() => ({ in: window.__TC3D.api('home').inside(), spot: window.__TC3D.api('home').fishWall(), wall: window.__TC3D.api('fishing').lifeTest.wall() }));
    ok('בבית: קיר שיאים בסלון', w.in && !!w.spot && !!w.wall && w.spot.w >= 0.85, JSON.stringify(w.spot));
    if (w.spot) {
      const s = w.spot;
      await ev((q) => window.__TC3D.api('player').cameraCut({ x: q.x + q.nx * 1.55, y: q.y + 1.62, z: q.z + q.nz * 1.55, lx: q.x, ly: q.y + 1.55, lz: q.z, fov: 62, duration: 99, then: 'hold', blend: 0 }), s);
      await settle(400, 30); await shot('19-trophy-wall');
      await ev(() => window.__TC3D.api('player').cameraCut(null, { jump: true }));
    }
    await ev(() => { window.__TC3D.api('home').exit(); window.__TC3D.step(30); });
    ok('ביציאה הלוח יורד', (await ev(() => window.__TC3D.api('fishing').lifeTest.wall())) === null);
  }

  if (want('save')) {
    const before = await ev(() => { const F = window.__TC3D.api('fishing'); return { j: F.journal(), lic: F.licence('FISH-OFF') }; });
    const r = await ev(() => { const T = window.__TC3D; T.save('slot1'); T.api('fishing').land({ id: 'FS-SE-15', name: 'אנשובי', size: 0, len: 12, kg: 0.05, value: 9, keep: true }, { water: 'shore' }); T.step(2); const mid = T.api('fishing').journal().caught; T.load('slot1'); T.step(30); const F = T.api('fishing'); return { mid, j: F.journal(), lic: F.licence('FISH-OFF') }; });
    ok('שמירה וטעינה: היומן, ההישגים, השיאים והרישיון', r.j.caught === before.j.caught && r.j.counts.total === before.j.counts.total && r.j.achievements.filter((a) => a.on).length === before.j.achievements.filter((a) => a.on).length && r.lic === before.lic, `${before.j.caught}/${r.mid}/${r.j.caught}`);
  }

  if (want('cooler')) {
    // כל הדוכנים על יבשה, ואפשר לעמוד לפניהם (ביתן הבריכה עמד פעם באמצע המים)
    const dry = await ev(() => { const T = window.__TC3D, W = T.api('world'), F = T.api('fishing'), P = F.places(), D = []; const wet = (x, z) => W.isWater(x, z) || P.waterY(x, z) != null; for (const s of F.lifeTest.standSpots()) D.push([s.id, wet(s.x, s.z) || wet(s.fx, s.fz)]); return D; });
    ok('הדוכנים על היבשה', dry.length >= 4 && dry.every((q) => !q[1]), JSON.stringify(dry));
    // צידנית מלאה: הזול ביותר חוזר למים ואומרים את זה; "צידנית לדגים" מהחנות — מקום ל-100
    const r = await ev(() => { const T = window.__TC3D, F = T.api('fishing'); F.sell(0);
      const L = (v) => F.land({ id: 'FS-SE-03', name: 'דניס', size: 1, len: 40, kg: 1, value: v, keep: true }, { water: 'shore' });
      for (let i = 0; i < 50; i++) L(100 + i); L(90); const a = F.creel().length, minA = Math.min(...F.creel().map((q) => q.value)); L(500); const b = F.creel();
      const before = F.gear.own('cooler'); F.gear.give('cooler'); for (let i = 0; i < 20; i++) L(80); const c = F.creel().length; const s = F.ownedItem('צידנית לדגים'); F.sell(0); return { a, minA, b: b.length, minB: Math.min(...b.map((q) => q.value)), has500: b.some((q) => q.value === 500), before, c, s }; });
    ok('צידנית מלאה: 50 דגים, הזול ביותר חוזר למים', r.a === 50 && r.minA === 100 && r.b === 50 && r.minB === 101 && r.has500, JSON.stringify(r));
    let said = false; for (let i = 0; i < 40 && !(said = await ev(() => document.body.textContent.includes('הצידנית מלאה'))); i++) await settle(500, 30); // ההודעות מחכות בתור
    ok('והשחקן מקבל הודעה', said);
    ok('עם צידנית מהחנות יש מקום ליותר', !r.before && r.c === 70 && r.s === true, String(r.c));
  }

  const errs = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length));
  ok('בלי שגיאות מערכת', !errs.length, JSON.stringify(errs).slice(0, 400));
  ok('בלי שגיאות בקונסול', !errors.length, errors.slice(0, 5).join(' || '));
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.stack || e.message);
} finally {
  await browser.close();
  server.close && server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו · צילומים: ${SHOTS}`);
process.exit(failed.length ? 1 : 0);

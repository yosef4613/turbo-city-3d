#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] המשחק הרגיל (בלי ?test): לולאה בזמן אמת, אחסון אמיתי, בלי __TC3D — רק עכבר ומקלדת.
// כדי להתחיל בפרק 2 בלי לשחק את פרק 1: (1) במצב בדיקה מגיעים לתחילת המשימה (פרק 1 ומשימות קודמות — start+complete),
// השחקן בטנדר ליד המוסך, ולוכדים את השמירה (core.save); (2) דף חדש בלי ?test — השמירה מוזרקת ל-localStorage
// (tc3d.save.auto) לפני הטעינה, "המשך" בעכבר, מחכים לשיחה, G במקלדת, ובודקים על המסך: ההתראה, הטלפון (P), יעד המשימה ב-HUD,
// הכתוביות/כרטיס השיחה של השורה הראשונה, והצילומים (מיני־מפה עם קו ה-GPS, הסמן בעולם) — מסתכלים עליהם.
// שימוש: node tests/chapters/ch2/play/normal.mjs [--missions=m06,m07,m08,m09,m10] [--drive=20]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { launch, toChapter2, waitFor, OUT, ROOT } from './lib.mjs';
import { serve } from '../../../../tools/serve.mjs';

const argv = process.argv.slice(2);
const MS = ((argv.find((a) => a.startsWith('--missions=')) || '').slice(11) || 'm06,m07,m08,m09,m10').split(',');
const DRIVE = +((argv.find((a) => a.startsWith('--drive=')) || '').slice(8) || 12); // שניות אמת של נסיעה (W) אחרי G
const ORDER = ['m06', 'm07', 'm08', 'm09', 'm10'];
fs.mkdirSync(OUT, { recursive: true });
const report = {};

// (1) השמירות
const saves = {};
{
  const G = await launch();
  await toChapter2(G);
  for (const id of ORDER) {
    if (MS.includes(id)) {
      await waitFor(G, `() => window.__TC3D.api('missions').available().some((a) => a.id === '${id}')`, 60 * 120, 60);
      saves[id] = await G.saveData('auto');
    }
    await G.ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(60); }, id);
    // השחקן חוזר למוסך בטנדר (המשימה הבאה מתחילה בטלפון)
    await G.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), g = T.api('world').poi('garage_turbo'); const vid = P.vehicle(); if (vid && g) { V.teleport(vid, { x: g.x + 6, z: g.z + 25, heading: 0 }); T.step(30); } });
  }
  await G.close();
}

// (2) המשחק הרגיל
const dist = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const server = await serve(dist, 0);
for (const id of MS) {
  const sv = saves[id];
  if (!sv) continue;
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.addInitScript((raw) => { try { if (!sessionStorage.getItem('ch2a')) { localStorage.setItem('tc3d.save.auto', raw); sessionStorage.setItem('ch2a', '1'); } } catch (e) { /* */ } }, JSON.stringify(sv));
  const t0 = Date.now();
  await page.goto(server.url + '/index.html');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const r = { load: (Date.now() - t0) / 1000, steps: [] };
  const sleep = (ms) => page.waitForTimeout(ms);
  const hud = () => page.evaluate(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ').slice(0, 400));
  const look = () => page.evaluate(() => {
    const q = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) : ''; };
    return { sub: q('.sub.on'), call: q('.call-layer .call'), hands: q('.handsfree.on'), notif: q('.notif.on'), banner: q('.banner.on'), obj: q('.objective') || q('[class*="objective"]'), choice: q('.choice.on'), phone: q('.phone.on') || q('[class*="phone"].on') };
  });
  const shot = async (name) => { await page.setViewportSize({ width: 960, height: 540 }); await sleep(1500); const f = path.join(OUT, `normal_${id}_${name}.png`); await page.screenshot({ path: f }); await page.setViewportSize({ width: 640, height: 360 }); return f; };
  // "המשך" בעכבר
  await sleep(1500);
  const cont = page.getByText('המשך', { exact: true });
  r.continueBtn = await cont.count();
  if (r.continueBtn) await cont.first().click();
  await sleep(4000);
  r.afterContinue = await look();
  // מחכים להודעה "לחץ G" (עד 60 שנ' אמת)
  let seen = null;
  for (let k = 0; k < 30 && !seen; k++) { const l = await look(); if (/לחץ G/.test(l.notif + l.obj + l.sub)) seen = l; await sleep(2000); }
  r.notifG = seen ? (seen.notif || seen.obj) : null;
  // הטלפון (P)
  await page.keyboard.press('KeyP'); await sleep(1500);
  r.phone = await page.evaluate(() => { const el = [...document.querySelectorAll('[class*="phone"]')].find((e) => e.offsetParent); return el ? el.innerText.replace(/\s+/g, ' ').slice(0, 200) : null; });
  r.phoneShot = await shot('phone');
  await page.keyboard.press('KeyP'); await sleep(1500);
  // G
  const tg = Date.now();
  await page.keyboard.press('KeyG');
  const firsts = [];
  for (let k = 0; k < 16; k++) { await sleep(1000); const l = await look(); firsts.push({ s: (Date.now() - tg) / 1000, ...l }); }
  r.afterG = firsts.filter((x, i) => i === 0 || JSON.stringify({ ...x, s: 0 }) !== JSON.stringify({ ...firsts[i - 1], s: 0 }));
  r.hud = await hud();
  r.shotG = await shot('after_g');
  // נסיעה קצרה (W) — שהקו של ה-GPS והסמן זזים איתנו
  if (DRIVE) { await page.keyboard.down('KeyW'); await sleep(DRIVE * 1000); await page.keyboard.up('KeyW'); await sleep(1500); r.shotDrive = await shot('drive'); r.hudDrive = await hud(); }
  r.errors = errs;
  report[id] = r;
  console.log(`${id}: עלה ב-${r.load.toFixed(0)} שנ', "המשך" ${r.continueBtn ? '✓' : '✗'}, "לחץ G": ${r.notifG ? r.notifG.slice(0, 60) : '—'}, טלפון: ${r.phone ? r.phone.slice(0, 50) : '—'}`);
  for (const x of r.afterG) console.log(`   +${x.s.toFixed(0)} שנ': יעד "${x.obj}" · כתובית "${x.sub}" · שיחה "${x.call || x.hands}" · התראה "${x.notif}" · כרזה "${x.banner}"`);
  console.log('   צילומים:', r.phoneShot, r.shotG, r.shotDrive || '', '· שגיאות', errs.length);
  await browser.close();
}
await server.close?.();
fs.writeFileSync(path.join(OUT, 'normal.json'), JSON.stringify(report, null, 1));

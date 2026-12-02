#!/usr/bin/env node
// [r7-ch3, מסלול] פרק 3 במשחק הרגיל (בלי ?test, אין __TC3D): שמירה שתולה ב-localStorage (סוף פרק 2 — m01–m10 גמורות,
// הטנדר הישן בתצפית בגבעות) → "המשך" בעכבר במסך הפתיחה → משם רק מקלדת ועכבר: מחכים לשיחה של m11, G לענות,
// כתוביות ושיחה על המסך, טלפון (P), מפה (M) עם ה-GPS, נהיגה קצרה (W) ומדידת קצב פריימים (requestAnimationFrame).
// מצלמים יום ולילה (?tod=). בלי __TC3D — המצב נקרא מה-DOM בלבד.
// שימוש: node tests/chapters/ch3/flow_normal.mjs [--no-build] [--tod=8.5] [--tag=day]
import path from 'node:path';
import { build, openGame, mkdir } from './flow_lib.mjs';
import { readJson } from '../../missions/world_node.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
if (!argv.includes('--no-build')) build();
const TOD = +opt('tod', 16.5), TAG = opt('tag', 'day');
const OUT = '/tmp/ch3/flow/normal';
mkdir(OUT);

// ---------- השמירה: סוף פרק 2 ----------
const done = [], flags = {}, unlocked = new Set(['garage']);
let money = 0;
for (const c of [1, 2]) for (const m of readJson(`data/story/missions_ch${c}.json`).missions) {
  done.push(m.id);
  money += (m.reward && m.reward.money) || 0;
  for (const u of (m.reward && m.reward.unlock) || []) unlocked.add(u);
  const acts = [...(m.done || []), ...m.steps.flatMap((s) => s.onDone || [])];
  for (const a of acts) { if (a.do === 'set_flag') flags[a.flag] = a.value; if (a.do === 'unlock') unlocked.add(a.what); }
}
const now = Date.now();
const save = {
  v: 1, at: now,
  clock: { t: 3600 * 3, tod: TOD, day: 3, scale: 1 },
  systems: {
    missions: { v: 1, done, flags, chapter: 2, readyIn: {}, resume: {}, announced: [...done] },
    economy: { v: 1, money, unlocked: [...unlocked], up: {}, cars: ['oldpickup'], done, chapter: 3, hist: [], stats: { earned: {}, spent: {} } },
    player: { mode: 'drive', x: 3405, z: 576, heading: 4.62, vtype: 'oldpickup', cam: 0 },
  },
};
const slots = { slot1: { chapter: 2, chapterTitle: '', place: 'התצפית', playSec: 3000, at: now }, active: 'slot1' };
console.log(`שמירה: ${done.length} משימות, ₪${money}, פתוחים: ${[...unlocked].join(',')}, דגלים: ${JSON.stringify(flags)}`);

const { page, errors, close, loadS } = await openGame(`?nosave&tod=${TOD}`, {
  w: 960, h: 540,
  init: { fn: ([s, sl]) => { try { if (!localStorage.getItem('tc3d.__planted')) { localStorage.setItem('tc3d.save.slot1', s); localStorage.setItem('tc3d.opening.slots', sl); localStorage.setItem('tc3d.__planted', '1'); } } catch {} }, arg: [JSON.stringify(save), JSON.stringify(slots)] },
});
console.log(`עלה ב-${loadS.toFixed(0)} שנ'`);
const sleep = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { await page.screenshot({ path: path.join(OUT, `${TAG}_${n}.png`) }); console.log('   צילום', `${TAG}_${n}.png`); };
const hud = () => page.evaluate(() => (document.getElementById('hud') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 500));
const key = async (k, ms = 90) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); };
const fps = (ms = 4000) => page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(tick); else res(Math.round((n * 1000) / (performance.now() - t0) * 10) / 10); }; requestAnimationFrame(tick); }), ms);
const out = {};
try {
  await sleep(3000);
  await shot('00_title');
  // "המשך" בעכבר
  const btn = page.getByText(/^המשך/).first();
  await btn.click();
  await sleep(6000);
  out.afterContinue = await hud();
  console.log('אחרי "המשך":', out.afterContinue.slice(0, 200));
  await shot('01_loaded');
  out.fpsIdle = await fps();
  console.log('קצב פריימים (עומד):', out.fpsIdle);
  // מחכים לשיחה של m11 (delay 30 שנ' משחק — בהילוך איטי זה יותר בזמן אמת)
  let found = false;
  for (let k = 0; k < 40 && !found; k++) {
    await sleep(3000);
    const t = await hud();
    if (/הארכיון/.test(t)) { found = true; out.callNotice = t; }
  }
  console.log('הודעת m11:', found ? out.callNotice.slice(0, 200) : 'לא הופיעה');
  await shot('02_m11_notice');
  // G לענות
  await key('KeyG');
  await sleep(2500);
  out.afterG = await hud();
  console.log('אחרי G:', out.afterG.slice(0, 250));
  await shot('03_m11_call');
  await sleep(6000);
  await shot('04_m11_call_sub');
  // טלפון: P פותח, P סוגר
  await key('KeyP'); await sleep(1500);
  out.phoneOpen = await page.evaluate(() => !!document.querySelector('.phone-wrap.on'));
  await shot('05_phone');
  await key('KeyP'); await sleep(1200);
  out.phoneClosed = await page.evaluate(() => !document.querySelector('.phone-wrap.on'));
  // מפה: M — ה-GPS אל הארכיון
  await key('KeyM'); await sleep(2500);
  await shot('06_map_gps');
  await key('KeyM'); await sleep(1200);
  // נוסעים קצת (W) ומודדים קצב פריימים בנסיעה
  await page.keyboard.down('KeyW');
  await sleep(1500);
  out.fpsDrive = await fps(5000);
  await page.keyboard.up('KeyW');
  console.log('קצב פריימים (בנסיעה):', out.fpsDrive);
  await shot('07_drive');
  out.final = await hud();
  console.log('סוף:', out.final.slice(0, 250));
} catch (e) {
  console.error('חריגה:', e.message);
  out.error = e.message;
}
const cerr = errors.filter((e) => !/GL Driver|GPU stall/.test(e));
console.log('שגיאות קונסול:', cerr.length ? cerr.slice(0, 5).join(' | ') : 'אין');
console.log(JSON.stringify({ fpsIdle: out.fpsIdle, fpsDrive: out.fpsDrive, phoneOpen: out.phoneOpen, phoneClosed: out.phoneClosed, error: out.error || null }));
await close();

#!/usr/bin/env node
// [r7-ch3, סוכן 4 — המראה] פרק 3 במשחק הרגיל (בלי ?test, בלי __TC3D): שמירה שתולה ב-localStorage (‏tc3d.save.slot1 — פרק 2 גמור)
// → "המשך" בעכבר → מקלדת ועכבר אמיתיים בלבד. מצלם 960×540 (ועוד 1280×720), סופר פריימים (rAF), אוסף שגיאות קונסול,
// ורושם כל טקסט שמופיע (window.__ui.log).
//   --scene=m11      (ברירת מחדל) ברכב ליד הארכיון: מסך פתיחה → המשך → השיחה הנכנסת (G) → הסצנה עם ריבי → הצלחה → הודעה m11.13 →
//                    הטלפון (P: האפליקציות — יש "יומן"?) → הודעות → מפה (M)
//   --scene=journal  m11 גמורה, ברגל 14 מ' מדף 37 (ליד הארכיון), פונה אליו: מצלמים את הדף, הולכים (W), ההודעה, הטלפון
// שימוש: node tests/chapters/ch3/look_play.mjs [--scene=m11|journal] [--night]
import fs from 'node:fs';
import path from 'node:path';
import { openGame, shooter, OUT } from './look_lib.mjs';

const argv = process.argv.slice(2);
const SCENE = (argv.find((a) => a.startsWith('--scene=')) || '--scene=m11').slice(8);
const NIGHT = argv.includes('--night');
const PFX = 'play_' + SCENE + (NIGHT ? '_n' : '') + '_';
const DONE10 = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'];
const journal = SCENE === 'journal';
// הדף j37 (1911,1815.5); הארכיון (1871,1847) — הכביש "דרך השוק" (1871.6,1857.3) כיוון מזרח
const player = journal ? { mode: 'foot', x: 1925, z: 1815.5, heading: -Math.PI / 2, vtype: null, cam: 0 } : { mode: 'drive', x: 1866, z: 1857.6, heading: 1.5125, vtype: 'oldpickup', cam: 0 };
const save = {
  v: 1, at: Date.now(),
  clock: { t: 3 * 86400 + 9.5 * 3600, tod: NIGHT ? 21.5 : 9.5, day: 3, scale: undefined },
  systems: {
    missions: { v: 1, done: journal ? [...DONE10, 'm11'] : DONE10, flags: journal ? { logbook_found: true } : {}, chapter: journal ? 3 : 2, readyIn: { m11: 120, m12: 1 }, resume: {}, announced: [], side: {} },
    economy: { v: 1, money: 6400, unlocked: journal ? ['journal_pages'] : [], chapter: journal ? 3 : 2 },
    player,
  },
};
delete save.clock.scale;
const meta = { active: 'slot1', slot1: { chapter: journal ? 3 : 2, chapterTitle: journal ? 'הרמזים' : 'הצוות מתחבר', place: 'ארכיון העירייה', playSec: 5400, at: Date.now() } };

const G = await openGame('', {
  w: 960, h: 540,
  init: {
    fn: ([s, m]) => { if (!sessionStorage.getItem('planted')) { localStorage.clear(); localStorage.setItem('tc3d.save.slot1', JSON.stringify(s)); localStorage.setItem('tc3d.opening.slots', JSON.stringify(m)); sessionStorage.setItem('planted', '1'); } },
    arg: [save, meta],
  },
});
const { page } = G;
const S = shooter(page, { test: false, w: 960, h: 540 });
const wait = (ms) => page.waitForTimeout(ms);
const key = async (code, ms = 90) => { await page.keyboard.down(code); await wait(ms); await page.keyboard.up(code); };
const shot = async (n, big = false) => { await S.shot(PFX + n); if (big) await S.shot(PFX + n + '_720', { W: 1280, H: 720 }); };
console.log(`עלה ב-${G.loadS.toFixed(1)} שנ'`);
// מונה פריימים
await page.evaluate(() => { const F = { n: 0, gaps: [], last: performance.now() }; window.__fr = F; const loop = (t) => { F.n++; F.gaps.push(t - F.last); F.last = t; if (F.gaps.length > 4000) F.gaps.shift(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
const fps = async (label, ms) => {
  const a = await page.evaluate(() => ({ n: window.__fr.n, t: performance.now(), g: window.__fr.gaps.length }));
  await wait(ms);
  const b = await page.evaluate(([g0]) => ({ n: window.__fr.n, t: performance.now(), gaps: window.__fr.gaps.slice(-Math.max(1, window.__fr.gaps.length - g0)) }), [a.g]);
  const f = ((b.n - a.n) * 1000) / (b.t - a.t);
  const sorted = [...b.gaps].sort((x, y) => x - y);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
  console.log(`   fps ${label}: ${f.toFixed(1)} (p95 פריים ${p95.toFixed(0)} מ"ש)`);
  return { label, fps: +f.toFixed(1), p95: Math.round(p95) };
};
const ui = () => page.evaluate(() => window.__ui.read());
const out = { fps: [], states: [] };
const note = async (label) => { const u = await ui(); out.states.push({ label, ...u }); console.log(`   [${label}]`, JSON.stringify(u)); };

try {
  await wait(1500);
  await shot('00_title');
  await page.getByText('המשך', { exact: true }).first().click();
  await wait(3500);
  await shot('01_continue', true);
  await note('אחרי המשך');
  out.fps.push(await fps('אחרי טעינה', 6000));
  if (!journal) {
    // m11 — שיחה נכנסת: ההנחיה "G" (או צלצול)
    for (let i = 0; i < 20; i++) { const u = await ui(); if (/G/.test(u.obj + u.toast + u.notif)) break; await wait(1000); }
    await note('לפני G');
    await shot('02_before_G', true);
    await key('KeyG');
    await wait(1800);
    await shot('03_intro_call', true);
    await note('שיחה');
    await wait(4500);
    await shot('04_intro_call_2');
    out.fps.push(await fps('בשיחה', 5000));
    // הסצנה: ריבי בארכיון (יוסף כבר ברדיוס) — מחכים לשורה הארוכה m11.06
    for (let i = 0; i < 60; i++) { const u = await ui(); if (/הלחם מריח/.test(u.sub + u.cap)) break; await wait(500); }
    await shot('05_m11_06', true);
    await note('m11.06');
    for (let i = 0; i < 80; i++) { const u = await ui(); if (/ג\. ברק/.test(u.sub)) break; await wait(500); }
    await shot('06_m11_09');
    for (let i = 0; i < 90; i++) { const u = await ui(); if (/הושלמה/.test(u.banner)) break; await wait(500); }
    await shot('07_completed', true);
    await note('הושלמה');
    for (let i = 0; i < 30; i++) { const u = await ui(); if (/תיקייה|יומן/.test(u.notif + u.toast)) break; await wait(500); }
    await shot('08_m11_13_msg', true);
    await note('הודעה m11.13');
    await wait(1500);
    await key('KeyP');
    await wait(1200);
    await shot('09_phone_home', true);
    const apps = await page.evaluate(() => [...document.querySelectorAll('.phone-wrap .ph-grid > *')].map((e) => e.innerText.trim()));
    console.log('   אפליקציות בטלפון:', apps.join(' · '), apps.some((a) => /יומן/.test(a)) ? '' : '— אין "יומן"');
    out.apps = apps;
    // ההודעות
    const msg = page.locator('.phone-wrap .ph-grid > *', { hasText: 'הודעות' }).first();
    if (await msg.count()) { await msg.click(); await wait(900); await shot('10_phone_messages'); }
    await key('Escape'); await wait(600);
    if (await page.evaluate(() => document.querySelector('.phone-wrap').classList.contains('on'))) { await key('KeyP'); await wait(600); }
    // המפה — m12 עוד לא התחילה; הסמנים של עכשיו
    await wait(9000);
    await note('אחרי 10 שנ׳ (m12?)');
    await shot('11_after_m11', true);
    await key('KeyM'); await wait(1500);
    await shot('12_map', true);
    await key('KeyM'); await wait(800);
  } else {
    await shot('02_journal_page_14m', true);
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 12; i++) { await wait(400); const u = await ui(); if (/יומן/.test(u.toast + u.notif)) break; }
    await page.keyboard.up('KeyW');
    await wait(300);
    await shot('03_journal_got', true);
    await note('דף נאסף');
    await wait(2500);
    await shot('04_journal_after');
    await note('אחרי 2.5 שנ׳');
    await key('KeyP'); await wait(1200);
    await shot('05_phone_home');
    const msg = page.locator('.phone-wrap .ph-grid > *', { hasText: 'הודעות' }).first();
    if (await msg.count()) { await msg.click(); await wait(900); await shot('06_phone_messages', true); }
    const th = page.locator('.phone-wrap .ph-card, .phone-wrap .thread, .phone-wrap li', { hasText: 'הנשר' }).first();
    if (await th.count()) { await th.click(); await wait(900); await shot('07_phone_thread', true); }
    await key('Escape'); await wait(500);
  }
  out.fps.push(await fps('סוף', 5000));
} catch (e) { console.error(e); out.err = e.message; }
out.ui = await page.evaluate(() => window.__ui.log);
fs.writeFileSync(path.join(OUT, PFX + 'ui.json'), JSON.stringify(out, null, 1));
console.log('קונסול:', G.errors.length ? G.errors.slice(0, 5).join(' | ') : 'אין שגיאות', G.warns.length ? `· אזהרות ${G.warns.length}: ${G.warns.slice(0, 3).join(' | ')}` : '');
await G.close();

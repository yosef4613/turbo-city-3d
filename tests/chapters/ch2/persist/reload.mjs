#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] משחק רגיל (בלי ?test — localStorage אמיתי, לולאה בזמן אמת, אין __TC3D): שמירה של פרק 2 באמצע משימה
// (נלכדה ב-saveload.mjs → /tmp/ch2/C/saves/*.json) מוזרקת ל-tc3d.save.auto / slot1..3 לפני הטעינה, ואז כמו שחקן:
// מסך הפתיחה → "המשך" בעכבר / Enter במקלדת / "טען משחק" ומשבצת → מה רואים (כסף, מטרה, הודעה) → G → המשימה ממשיכה.
// בנוסף: השמירה האוטומטית בסוף משימת סיפור (engine.js:695) — m09 ו-m10 מסתיימות במשחק הרגיל, ה-auto מתעדכן, וטעינה
// מחדש של הדף ממשיכה משם. הצילומים: /tmp/ch2/C/reload_*.png.
// שימוש: node tests/chapters/ch2/persist/reload.mjs [--only=R1,R2,...]
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../../../../tools/serve.mjs';
import { launch, ok, log, arg, OUT, DIST, summary } from './lib.mjs';

const ONLY = String(arg('--only', 'R1,R2,R3,R4,R5,R6,R7')).split(',');
const SAVES = path.join(OUT, 'saves');
const readSave = (n) => JSON.parse(fs.readFileSync(path.join(SAVES, n + '.json'), 'utf8'));
const readMeta = (n) => { try { return JSON.parse(fs.readFileSync(path.join(SAVES, n + '.meta.json'), 'utf8')); } catch { return null; } };
const server = await serve(DIST, 0);
const browser = await launch();
const table = [];
const row = (pt, what, pass, info = '') => { table.push({ pt, what, pass, info }); ok(`[${pt}] ${what}`, pass, info); };

// דף חדש (הקשר חדש = localStorage נקי) עם שמירות מוזרקות פעם אחת (sessionStorage שומר שכבר הוזרק — גם אחרי reload)
async function openNormal(inject, { w = 640, h = 360 } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript((inj) => {
    if (sessionStorage.getItem('ch2c.injected')) return;
    for (const [k, v] of Object.entries(inj)) localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('ch2c.injected', '1');
  }, inject);
  const P = { page, errors, context };
  P.ready = async () => {
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
    await page.waitForFunction(() => [...document.querySelectorAll('.ttl-menu button')].some((b) => b.offsetParent), null, { timeout: 120000 });
    await page.waitForTimeout(1500);
  };
  P.goto = async () => { const t0 = Date.now(); await page.goto(server.url + '/'); await P.ready(); return (Date.now() - t0) / 1000; };
  P.reload = async () => { const t0 = Date.now(); await page.reload(); await P.ready(); return (Date.now() - t0) / 1000; };
  P.hud = () => page.evaluate(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ').slice(0, 700));
  P.title = () => page.evaluate(() => [...document.querySelectorAll('.ttl-menu button')].filter((b) => b.offsetParent).map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
  P.titleOn = () => page.evaluate(() => [...document.querySelectorAll('.ttl-menu button')].some((b) => b.offsetParent));
  P.ls = (k) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, k);
  P.shot = async (name) => { await page.screenshot({ path: path.join(OUT, 'reload_' + name + '.png') }); };
  P.key = async (code, ms = 120) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); };
  P.waitText = async (re, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const t = await P.hud(); if (re.test(t)) return t; await page.waitForTimeout(700); } return null; };
  P.close = () => context.close();
  return P;
}
const missionsOf = (sv) => (sv && sv.systems && sv.systems.missions) || {};
const slotsMeta = (slot, chapter, place) => ({ active: slot, [slot]: { chapter, chapterTitle: '', place, playSec: 1800, at: Date.now() } });

try {
  // ===== R1: "המשך" בעכבר — באמצע הסעת המטופל (m07) =====
  if (ONLY.includes('R1')) {
    const pt = 'm07_s3_mid_patient';
    const sv = readSave(pt), meta = readMeta(pt);
    const P = await openNormal({ 'tc3d.save.auto': sv });
    const ls = await P.goto();
    log(`R1: עלה ב-${ls.toFixed(0)} שנ' · כפתורי הפתיחה: ${(await P.title()).join(' | ')}`);
    await P.shot('R1_title');
    const btn = P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first();
    row('R1', '"המשך" במסך הפתיחה מראה את השמירה (פרק 2)', /פרק 2/.test(await btn.innerText()), (await btn.innerText()).replace(/\s+/g, ' '));
    await btn.click();
    await P.page.waitForTimeout(4000);
    const h1 = await P.hud();
    await P.shot('R1_after_continue');
    log(`   אחרי "המשך": ${h1.slice(0, 300)}`);
    row('R1', 'מסך הפתיחה נסגר והמשחק רץ', !(await P.titleOn()));
    row('R1', 'הכסף מהשמירה על המסך', h1.includes(new Intl.NumberFormat('he-IL').format(meta.money)), `₪${meta.money}`);
    row('R1', 'יש רמז מה לעשות (G / שם המשימה) אחרי הטעינה באמצע משימה', /G|שמואל באמבולנס/.test(h1), h1.slice(0, 160));
    await P.key('KeyG');
    const h2 = await P.waitText(/שמואל|מנשה|האמבולנס|בית החולים/, 20000);
    await P.shot('R1_after_G');
    row('R1', 'G ממשיך את m07 בשלב ההסעה', !!h2, (h2 || await P.hud()).slice(0, 200));
    const auto = await P.ls('tc3d.save.slot1');
    row('R1', '"המשך" העתיק את auto למשבצת 1', !!auto && missionsOf(auto).done && missionsOf(auto).done.includes('m06'));
    row('R1', 'בלי שגיאות בקונסול', !P.errors.length, P.errors.slice(0, 2).join(' | '));
    await P.close();
  }
  // ===== R2: Enter במקלדת — באמצע ההתקנה במוסך (m08) =====
  if (ONLY.includes('R2')) {
    const pt = 'm08_s3_mid_install';
    const sv = readSave(pt), meta = readMeta(pt);
    const P = await openNormal({ 'tc3d.save.auto': sv });
    await P.goto();
    const foc = await P.page.evaluate(() => { const f = document.querySelector('.ttl-menu .focus, .ttl-menu :focus'); return f ? f.innerText.replace(/\s+/g, ' ') : null; });
    log(`R2: הכפתור המסומן במקלדת: ${foc}`);
    await P.key('Enter');
    await P.page.waitForTimeout(4000);
    const h1 = await P.hud();
    await P.shot('R2_after_enter');
    row('R2', 'Enter על "המשך" טוען את המשחק', !(await P.titleOn()), `מסומן: ${foc}`);
    row('R2', 'הכסף מהשמירה על המסך', h1.includes(new Intl.NumberFormat('he-IL').format(meta.money)), `₪${meta.money}`);
    // אפשר לנהוג? W שתי שניות → המהירות על המסך
    await P.page.keyboard.down('KeyW'); await P.page.waitForTimeout(2500);
    const hk = await P.hud(); await P.page.keyboard.up('KeyW');
    const kmh = +((/(\d+) קמ"ש/.exec(hk) || [])[1] || 0);
    row('R2', 'אחרי הטעינה אפשר לנהוג (W)', kmh > 0, `${kmh} קמ"ש`);
    await P.key('KeyG');
    const h2 = await P.waitText(/התקן|שדרוג|מוסך/, 20000);
    await P.shot('R2_after_G');
    row('R2', 'G ממשיך את m08 בשלב ההתקנה', !!h2, (h2 || await P.hud()).slice(0, 200));
    row('R2', 'בלי שגיאות בקונסול', !P.errors.length, P.errors.slice(0, 2).join(' | '));
    await P.close();
  }
  // ===== R3: "טען משחק" → משבצת 2 (עכבר) ומשבצת 3 (מקלדת) =====
  if (ONLY.includes('R3')) {
    const a = readSave('m06_s3_mid_race'), b = readSave('m10_s3_waiting_day');
    const P = await openNormal({ 'tc3d.save.slot2': a, 'tc3d.save.slot3': b, 'opening.slots': { slot2: { chapter: 2, chapterTitle: '', place: 'הטיילת', playSec: 2400, at: Date.now() - 60000 }, slot3: { chapter: 2, chapterTitle: '', place: 'בית החולים', playSec: 3600, at: Date.now() - 120000 } } });
    await P.goto();
    log(`R3: כפתורים: ${(await P.title()).join(' | ')}`);
    const lb = P.page.locator('.ttl-menu button', { hasText: 'טען משחק' }).first();
    row('R3', 'יש "טען משחק" במסך הפתיחה', (await lb.count()) > 0);
    await lb.click();
    await P.page.waitForTimeout(800);
    const slotsTxt = await P.page.evaluate(() => [...document.querySelectorAll('.tco-slot')].map((b) => b.innerText.replace(/\s+/g, ' ')));
    log(`   המשבצות: ${slotsTxt.join(' | ')}`);
    await P.shot('R3_slots');
    await P.page.locator('.tco-slot[data-slot="slot2"]').click();
    await P.page.waitForTimeout(4000);
    const h1 = await P.hud();
    row('R3', 'משבצת 2 (באמצע מירוץ m06) נטענה בעכבר', !(await P.titleOn()), h1.slice(0, 120));
    await P.key('KeyG');
    const h2 = await P.waitText(/שוקי|זינוק|מירוץ|טיילת/, 20000);
    await P.shot('R3_slot2_G');
    row('R3', 'G אחרי טעינת משבצת 2 — חוזרים לקו הזינוק של m06', !!h2, (h2 || await P.hud()).slice(0, 200));
    // מקלדת: Esc → תפריט ההשהיה? טוענים דרך דף חדש: reload ואז "טען משחק" במקלדת
    await P.reload();
    const btns = await P.title();
    log(`   אחרי reload: ${btns.join(' | ')}`);
    // ניווט: חיצים עד "טען משחק" ואז Enter, ואז חיצים עד משבצת 3 ו-Enter
    for (let k = 0; k < 6; k++) {
      const f = await P.page.evaluate(() => { const e = document.querySelector('.ttl-menu .focus'); return e ? e.innerText.trim() : ''; });
      if (/טען משחק/.test(f)) break;
      await P.key('ArrowDown');
    }
    await P.key('Enter');
    await P.page.waitForTimeout(800);
    for (let k = 0; k < 6; k++) {
      const f = await P.page.evaluate(() => { const e = document.querySelector('.tco-slots .focus'); return e ? (e.dataset.slot || e.innerText.trim()) : ''; });
      if (f === 'slot3') break;
      await P.key('ArrowDown');
    }
    await P.shot('R3_kbd_slots');
    await P.key('Enter');
    await P.page.waitForTimeout(4000);
    const h3 = await P.hud();
    row('R3', 'משבצת 3 (m10 מחכים ללילה) נטענה במקלדת', !(await P.titleOn()), h3.slice(0, 120));
    await P.key('KeyG');
    const h4 = await P.waitText(/לילה|האגדה|לדלג/, 20000);
    await P.shot('R3_slot3_G');
    row('R3', 'G אחרי משבצת 3 — m10 ממשיכה בהמתנה ללילה', !!h4, (h4 || await P.hud()).slice(0, 200));
    row('R3', 'בלי שגיאות בקונסול', !P.errors.length, P.errors.slice(0, 2).join(' | '));
    await P.close();
  }
  // ===== R4: השמירה האוטומטית בסוף m09 + טעינה מחדש של הדף =====
  if (ONLY.includes('R4')) {
    const pt = 'm09_s3_return';
    const sv = readSave(pt), meta = readMeta(pt);
    // "כדי להגיע למקום": השחקן והרכב שלו ליד המוסך (היעד של m09.s3)
    const tg = meta.active.target;
    sv.systems.player.x = tg.x; sv.systems.player.z = tg.z;
    if (sv.systems.vehicles && sv.systems.vehicles.list && sv.systems.vehicles.list[0]) { sv.systems.vehicles.list[0].x = tg.x; sv.systems.vehicles.list[0].z = tg.z; }
    const P = await openNormal({ 'tc3d.save.auto': sv });
    await P.goto();
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(3000);
    const at0 = (await P.ls('tc3d.save.auto') || {}).at;
    await P.key('KeyG');
    const done = await P.waitText(/המשימה הושלמה/, 90000);
    await P.shot('R4_m09_done');
    row('R4', 'm09 הסתיימה במשחק הרגיל (G ליד המוסך)', !!done, (done || await P.hud()).slice(0, 160));
    await P.page.waitForTimeout(2000);
    const a1 = await P.ls('tc3d.save.auto');
    row('R4', 'השמירה האוטומטית נכתבה בסוף המשימה (m09 ב-done)', a1 && a1.at > (at0 || 0) && missionsOf(a1).done.includes('m09'), `done=${a1 && missionsOf(a1).done}`);
    const s1 = await P.ls('tc3d.save.slot1');
    row('R4', 'והועתקה למשבצת הפעילה (slot1)', s1 && missionsOf(s1).done.includes('m09'));
    const ls2 = await P.reload();
    log(`R4: reload ב-${ls2.toFixed(0)} שנ' · ${(await P.title()).join(' | ')}`);
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(3000);
    // m10 נפתחת אחרי 45 שנ' משחק (בזמן אמת, ב-SwiftShader — יותר)
    const t0 = Date.now();
    const msg = await P.waitText(/האגדה/, 240000);
    await P.shot('R4_m10_available');
    row('R4', 'אחרי טעינה מחדש של הדף: m10 ("האגדה") נפתחת', !!msg, msg ? `אחרי ${Math.round((Date.now() - t0) / 1000)} שנ' אמת` : (await P.hud()).slice(0, 160));
    row('R4', 'בלי שגיאות בקונסול', !P.errors.length, P.errors.slice(0, 2).join(' | '));
    await P.close();
  }
  // ===== R5: m10 בלילה (שמירה בלילה) → G ליד התצפית → הפרק נגמר → auto עם chapter_done=2 → reload =====
  if (ONLY.includes('R5')) {
    const pt = 'm10_night';
    const sv = readSave(pt);
    const P0 = { tod: sv.clock.tod };
    // היעד של m10.s4 (התצפית): מה-meta של הנקודה אחרי G, או מהשמירה של saveload (ch2_done) — השחקן שם
    const m2 = readMeta('ch2_done');
    const P = await openNormal({ 'tc3d.save.auto': sv });
    await P.goto();
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(3000);
    const h0 = await P.hud();
    await P.shot('R5_night_loaded');
    log(`R5: נטען בשעה ${P0.tod.toFixed(2)} · ${h0.slice(0, 160)}`);
    row('R5', 'נטען בלילה (השעה על המסך)', /(2[0-3]|0[0-4]):\d\d/.test(h0), (/\d\d:\d\d/.exec(h0) || [''])[0]);
    await P.key('KeyG');
    const h1 = await P.waitText(/תצפית/, 20000);
    await P.shot('R5_after_G');
    row('R5', 'G ממשיך את m10 — "סע לתצפית בגבעות"', !!h1, (h1 || await P.hud()).slice(0, 200));
    await P.close();
    // ההמשך (סיום בתצפית) — עם השמירה של saveload שבה השחקן כבר בתצפית
    if (m2) log('   (ch2_done קיימת — הסיום בתצפית נבדק ב-saveload)');
  }
  // ===== R6: השמירה האוטומטית הקבועה (כל 120 שנ' משחק) באמצע משימה — ואז טעינה מחדש =====
  if (ONLY.includes('R6')) {
    const pt = 'm06_s2_mid_talk';
    const sv = readSave(pt);
    const P = await openNormal({ 'tc3d.save.auto': sv });
    await P.goto();
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(2500);
    await P.key('KeyG');
    await P.page.waitForTimeout(3000);
    const h1 = await P.hud();
    await P.shot('R6_talk');
    log(`R6: אחרי G: ${h1.slice(0, 200)}`);
    const a0 = (await P.ls('tc3d.save.auto') || {}).at;
    // מחכים לשמירה האוטומטית (120 שנ' משחק)
    const t0 = Date.now();
    let a1 = null;
    while (Date.now() - t0 < 420000) { await P.page.waitForTimeout(5000); a1 = await P.ls('tc3d.save.auto'); if (a1 && a1.at > a0) break; }
    row('R6', 'שמירה אוטומטית קבועה נכתבה באמצע המשחק', a1 && a1.at > a0, a1 ? `אחרי ${Math.round((Date.now() - t0) / 1000)} שנ' אמת · resume=${JSON.stringify(missionsOf(a1).resume)}` : '');
    await P.reload();
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(3000);
    await P.key('KeyG');
    await P.page.waitForTimeout(3000);
    const h2 = await P.hud();
    await P.shot('R6_after_reload_G');
    row('R6', 'אחרי reload ו-G — m06 ממשיכה (לא תקועה)', /שוקי|טיילת|זינוק|מירוץ/.test(h2), h2.slice(0, 200));
    row('R6', 'בלי שגיאות בקונסול', !P.errors.length, P.errors.slice(0, 2).join(' | '));
    await P.close();
  }
  // ===== R7: שמירה ידנית בטלפון ("משבצת 2") → טעינה מחדש של הדף → האם היא ב"טען משחק" של מסך הפתיחה? =====
  if (ONLY.includes('R7')) {
    const sv = readSave('m08_done_before_m09');
    const P = await openNormal({ 'tc3d.save.auto': sv });
    await P.goto();
    await P.page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click();
    await P.page.waitForTimeout(3000);
    await P.key('KeyP');
    await P.page.waitForTimeout(1500);
    await P.page.locator('button.ph-app[data-id="save"]').first().click();
    await P.page.waitForTimeout(1200);
    await P.shot('R7_phone_save');
    const rows = await P.page.evaluate(() => [...document.querySelectorAll('[data-id^="sv_"]')].map((r) => r.dataset.id + ': ' + r.innerText.replace(/\s+/g, ' ')));
    log(`R7: אפליקציית השמירה: ${rows.join(' | ')}`);
    await P.page.locator('[data-id="sv_save2"] button', { hasText: 'שמור כאן' }).click();
    await P.page.waitForTimeout(1500);
    const keys = await P.page.evaluate(() => Object.keys(localStorage).filter((k) => /save\./.test(k)));
    log(`   המפתחות ב-localStorage אחרי "שמור כאן" במשבצת 2 של הטלפון: ${keys.join(', ')}`);
    await P.reload();
    const lb = P.page.locator('.ttl-menu button', { hasText: 'טען משחק' }).first();
    await lb.click();
    await P.page.waitForTimeout(800);
    const slotsTxt = await P.page.evaluate(() => [...document.querySelectorAll('.tco-slot')].map((b) => b.dataset.slot + ': ' + b.innerText.replace(/\s+/g, ' ')));
    await P.shot('R7_title_slots');
    log(`   "טען משחק" אחרי reload: ${slotsTxt.join(' | ')}`);
    const s2 = slotsTxt.find((t) => t.startsWith('slot2')) || '';
    row('R7', 'השמירה הידנית של הטלפון ("משבצת 2") מופיעה ב"טען משחק" של מסך הפתיחה', !/ריקה|—$/.test(s2) && keys.includes('tc3d.save.slot2'), `מפתחות: ${keys.join(', ')} · משבצת 2 בפתיחה: "${s2}"`);
    await P.close();
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
console.log('\nטבלת טעינה מחדש (משחק רגיל):');
for (const r of table) console.log(`  ${r.pass ? '✓' : '✗'} ${r.pt} · ${r.what}${r.info ? ' — ' + r.info : ''}`);
fs.writeFileSync(path.join(OUT, 'reload.json'), JSON.stringify({ table }, null, 1));
await browser.close(); await server.close();
process.exit(summary() ? 1 : 0);

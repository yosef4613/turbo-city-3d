#!/usr/bin/env node
// בדיקת "הבא בסיפור" ויומן רב־החובל (r9-journal, בקשות הבעלים 04.12: "אי אפשר להתקדם בסיפור", "G אומר שאין כלום",
// "אי אפשר לדעת איפה הדפים — רמז לאחד הבא").
//  א) כל 30 המשימות, אחת אחרי השנייה: אחרי שהקודמת הושלמה — missions.storyNext() מצביע עליה, שורת המטרה ("הבא בסיפור")
//     אומרת מה לעשות (גם בזמן ההמתנה — "בעוד N"), G רחוק מנקודת ההתחלה לא אומר "אין כלום" אלא מכוון GPS אליה,
//     ו-G במקום (או בכל מקום — לשיחה) מתחיל אותה. בלי דף יומן אחד — הסיפור לא תלוי בדפים.
//  ב) היומן: נפתח אחרי m11 (אריח בטלפון), 0/40, לכל דף מקום ורמז; קנייה בלי כסף — נדחית; קנייה — ₪150, סמן במפה + GPS
//     אל הדף הקרוב; איסוף — המונה עולה, הסמן נעלם, הטקסט באפליקציה; שמירה וטעינה — הסמן חוזר.
// שימוש: node tests/missions/journal.mjs [--no-build]. ‏TC3D_SHOTS — תיקיית צילומים (מחוץ למאגר).
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';

const argv = process.argv.slice(2);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'journal'));
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const order = readJson('data/story/chapters.json').chapters.flatMap((c) => c.missions);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
try {
  await page.goto(server.url + '?test=missions');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });

  // ---------- א) כל 30 המשימות ----------
  console.log('— א) "הבא בסיפור" ו-G בכל 30 המשימות');
  const rows = await page.evaluate((order) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), EC = T.api('economy');
    const out = [];
    const hud = () => { const o = document.querySelector('.tcui .objective'); return o && o.classList.contains('on') ? (o.querySelector('.oh').textContent + ' | ' + o.querySelector('.ot').textContent) : ''; };
    // מקום שרחוק מכל סמן התחלה (G שם לא מתחיל כלום) — על כביש, כ-400 מ' מהיעד
    const farFrom = (x, z) => {
      const av = M.available().filter((a) => a.x != null);
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, r = 380 + (k % 3) * 120;
        const q = T.api('city').nearestRoad(Math.max(200, Math.min(3800, x + Math.cos(a) * r)), Math.max(200, Math.min(3800, z + Math.sin(a) * r)), 120);
        if (q && !T.api('world').isWater(q.x, q.z) && av.every((b) => Math.hypot(b.x - q.x, b.z - q.z) > 90)) return q;
      }
      return { x: x + 400, z };
    };
    T.step(30);
    if (P.vehicle()) P.exit();
    for (const id of order) {
      const r = { id };
      T.step(31);
      let n = M.storyNext();
      // משימות המוסך והבית נכנסות לרצף בין הפרקים (story.js insertSlots) — משלימים אותן; הבדיקה שלהן ב-sequence.mjs
      for (let k = 0; k < 3 && n && !/^m\d/.test(n.id); k++) { M.start(n.id, { force: true }); T.step(3); M.complete(); T.step(31); n = M.storyNext(); }
      r.next = n && n.id;
      if (n && n.state === 'soon') {
        r.soon = T.state().ui.storyNext || '';
        r.soonHud = hud();
        T.step(60 * (n.inSec + 1));
        T.step(31);
        n = M.storyNext();
      }
      if (n && n.state === 'money') { EC.add(n.need, 'test'); T.step(31); n = M.storyNext(); }
      r.state = n && n.state;
      r.call = n && n.call;
      r.text = T.state().ui.storyNext || '';
      r.hud = hud();
      if (n && n.state === 'ready' && !n.call) {
        const f = farFrom(n.x, n.z);
        P.teleport(f.x, f.z, 0); T.step(31);
        T.input.tap('mission'); T.step(2);
        r.gFarIdle = !M.active();
        const g = T.state().ui.gps;
        r.gFarGps = !!g && Math.hypot(g.x - n.x, g.z - n.z) < 30;
        r.gFarMsg = T.events(40).some((e) => e.type === 'ui:gps');
        P.teleport(n.x + 3, n.z, 0); T.step(31);
      } else if (n && n.call) {
        const p = P.position(); const f = farFrom(p.x, p.z); P.teleport(f.x, f.z, 0); T.step(31); // שיחה — G בכל מקום
      }
      T.input.tap('mission'); T.step(3);
      const a = M.active();
      r.started = a && a.id;
      if (a && a.id === id) M.complete();
      else { M.start(id, { force: true }); M.complete(); }
      r.pages = T.state().missions.side.pages;
      out.push(r);
    }
    return out;
  }, order);
  for (const r of rows) {
    const where = r.call ? 'שיחה — G בכל מקום' : 'מקום — G רחוק: GPS, G שם: מתחיל';
    const good = r.next === r.id && r.state === 'ready' && r.text.includes('"') && /הבא בסיפור|שיחה נכנסת|לחץ G/.test(r.hud) && r.started === r.id &&
      (r.call || (r.gFarIdle && r.gFarGps)) && (r.soon == null || (/בעוד/.test(r.soon) && /הבא בסיפור|לחץ G/.test(r.soonHud)));
    ok(`${r.id}: הבא בסיפור ברור (${where}${r.soon != null ? ', המתנה מוצגת' : ''})`, good, good ? '' : JSON.stringify(r));
  }
  ok('הסיפור עבר את כל 30 המשימות בלי לאסוף אף דף', rows.length === 30 && rows.every((r) => r.pages === 0));
  const m12 = rows.find((r) => r.id === 'm12') || {};
  ok('אחרי m11: m12 (שיחה בלי מקום) — "לחץ G לענות" בשורת המטרה', /G לענות/.test(m12.text || '') && /שלושה רובעים/.test(m12.text || ''), m12.text);
  const m13 = rows.find((r) => r.id === 'm13') || {};
  ok('m13 (בשוק): "סע לשוק…" ו-G רחוק מכוון GPS במקום "אין כאן משימה"', /סע/.test(m13.text || '') && m13.gFarGps, m13.text);

  // ---------- ג) דפים שמגלים את הסוד של m25 — סגורים עד שהיא הושלמה (side.json: after) ----------
  // (רץ לפני ב׳ — שם נאסף דף. מתחיל ממצב "אחרי m24", דרך שמירה וטעינה, ומחזיר את המצב הקודם)
  console.log('— ג) הדפים שנפתחים אחרי m25');
  const lockedIds = readJson('data/story/side.json').journal.pages.filter((p) => p.after).map((p) => p.id);
  ok('j24, j25, j32, j37, j39 מסומנים after: m25', ['j24', 'j25', 'j32', 'j37', 'j39'].every((id) => lockedIds.includes(id)) && readJson('data/story/side.json').journal.pages.filter((p) => p.after).every((p) => p.after === 'm25'), lockedIds.join(','));
  const lk = await page.evaluate(({ order, lockedIds, pages }) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), EC = T.api('economy'), U = T.api('ui');
    const out = {};
    T.save('jfull');
    // טוענים שמירה של "אחרי m24": אותה שמירה, בלי m25 והלאה, עם דפים לפי הצורך (בבדיקות השמירה בזיכרון — עורכים אותה בזמן הקריאה)
    const at24 = (extra) => {
      const parse = JSON.parse; let hit = false;
      JSON.parse = (t, f) => { const o = parse(t, f), m = o && o.systems && o.systems.missions; if (m) { hit = true; m.done = order.slice(0, order.indexOf('m25')); m.resume = {}; m.side.pages = extra.pages || []; m.side.jhint = extra.jhint || null; } return o; };
      try { T.load('jfull'); } finally { JSON.parse = parse; }
      T.step(31); return hit;
    };
    const pg = (id) => pages.find((q) => q.id === id);
    const visit = (id) => { P.teleport(pg(id).x + 2, pg(id).z, 0); T.step(25); return M.journal().pages.some((q) => q.id === id && q.found); };
    out.ok = at24({});
    let J = M.journal();
    out.before = { total: J.total, locked: J.locked, all: J.all, listed: lockedIds.filter((id) => J.pages.some((q) => q.id === id)) };
    out.collectLocked = lockedIds.filter((id) => visit(id));
    out.countAfterVisit = M.journal().found - M.journal().pages.filter((q) => q.found).length;
    // הרמז: עומדים על דף סגור — הדף שנקנה הוא אחר
    EC.add(5000, 'test'); P.teleport(pg('j24').x + 30, pg('j24').z, 0); T.step(5);
    out.hint = M.journalHint();
    // רמז משמירה ישנה לדף שנסגר: בלי סימון, ודף אחר בלי לשלם שוב
    at24({ jhint: { id: 'j37' } }); EC.add(1000, 'test');
    out.oldHintMark = !!U.markers().find((m) => m.id === 'journal:hint');
    const m0 = EC.money(); out.oldHint = M.journalHint(); out.oldHintPaid = m0 - EC.money();
    // שמירה ישנה שכבר אספה דף סגור — לא נעלם
    at24({ pages: ['j25', 'j01'] });
    J = M.journal(); const o = J.pages.find((q) => q.id === 'j25');
    out.old = { found: J.found, total: J.total, locked: J.locked, has: !!(o && o.found && o.text) };
    // m25 הושלמה — נפתחים
    M.start('m25', { force: true }); M.complete(); T.step(60);
    J = M.journal();
    out.after = { total: J.total, locked: J.locked, all: J.all, listed: lockedIds.filter((id) => J.pages.some((q) => q.id === id)).length };
    out.collectOpen = visit('j24');
    T.load('jfull'); T.step(31);
    out.back = M.journal().total;
    return out;
  }, { order, lockedIds, pages: readJson('data/activities/journal.json').pages });
  ok('לפני m25: 35 דפים במונה, החמישה לא ברשימה, והפרס על "כל הדפים" לא מובטח', lk.ok && lk.before.total === 35 && lk.before.locked === 5 && !lk.before.listed.length && !lk.before.all, JSON.stringify(lk.before));
  ok('לפני m25: עומדים בנקודה של הדף — הוא לא נאסף', !lk.collectLocked.length && lk.countAfterVisit === 0, lk.collectLocked.join(','));
  ok('לפני m25: הרמז מדלג על הדפים הסגורים', lk.hint.ok && !lockedIds.includes(lk.hint.id), JSON.stringify(lk.hint));
  ok('רמז ישן לדף שנסגר: בלי סימון, ודף אחר בלי לשלם שוב', !lk.oldHintMark && lk.oldHint.ok && !lockedIds.includes(lk.oldHint.id) && lk.oldHintPaid === 0, JSON.stringify({ h: lk.oldHint, paid: lk.oldHintPaid }));
  ok('שמירה ישנה שכבר אספה דף כזה — הוא נשאר, עם הטקסט', lk.old.has && lk.old.found === 2 && lk.old.total === 36 && lk.old.locked === 4, JSON.stringify(lk.old));
  ok('אחרי m25: 40 דפים, החמישה ברשימה, ואפשר לאסוף אותם', lk.after.total === 40 && lk.after.locked === 0 && lk.after.listed === 5 && lk.after.all > 0 && lk.collectOpen, JSON.stringify(lk.after));
  ok('המצב הקודם חזר (40 דפים)', lk.back === 40);

  // ---------- ב) היומן ----------
  console.log('— ב) יומן רב־החובל');
  const pages = readJson('data/activities/journal.json').pages;
  const j = await page.evaluate((pages) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), EC = T.api('economy'), U = T.api('ui');
    const out = {};
    const J0 = M.journal();
    out.on = J0.on; out.found0 = J0.found; out.total = J0.total;
    out.allInfo = J0.pages.every((p) => p.place && p.hint && p.text === null);
    U.openPhone('home'); T.step(1);
    out.tile = !!document.querySelector('.tcui .ph-app[data-id="journal"]');
    U.closePhone();
    EC.spend(EC.money(), 'test');
    out.poor = M.journalHint();
    out.money0 = EC.money();
    EC.add(1000, 'test');
    const pp = P.position();
    out.buy = M.journalHint();
    out.money1 = EC.money();
    // הדף הקרוב באמת
    let best = null, bd = Infinity;
    for (const q of pages) { const d = Math.hypot(q.x - pp.x, q.z - pp.z); if (d < bd) { bd = d; best = q.id; } }
    out.nearest = best;
    const mk = U.markers().find((m) => m.id === 'journal:hint');
    out.marker = mk ? { x: mk.x, z: mk.z } : null;
    const g = T.state().ui.gps;
    out.gps = g ? { x: g.x, z: g.z } : null;
    out.again = M.journalHint();
    out.money2 = EC.money();
    // שמירה וטעינה עם רמז פעיל
    T.save('jtest');
    U.removeMarker('journal:hint');
    T.load('jtest'); T.step(2);
    out.afterLoad = !!U.markers().find((m) => m.id === 'journal:hint');
    // איסוף הדף המסומן
    const pg = pages.find((q) => q.id === out.buy.id);
    P.teleport(pg.x + 2, pg.z, 0); T.step(15);
    const J1 = M.journal();
    out.found1 = J1.found;
    out.markerGone = !U.markers().find((m) => m.id === 'journal:hint');
    out.text = (J1.pages.find((q) => q.id === pg.id) || {}).text;
    out.money3 = EC.money();
    out.ev = T.events(80).filter((e) => e.type === 'activity:collected').map((e) => e.payload).pop();
    U.openPhone('journal'); T.step(1);
    out.app = (document.querySelector('.tcui .phone .view') || {}).innerText || '';
    // המפה של כל הדפים: קנייה אחת, 39 סימונים, וה-GPS עובר לבד לדף הבא
    EC.add(1000, 'test'); const marks = () => U.markers().filter((m) => m.id.startsWith('journal:p:')).length, gps = () => { const g = T.state().ui.gps; return g && { x: g.x, z: g.z }; };
    const k0 = EC.money(), b1 = M.journalMap(), k1 = EC.money(); M.journalMap(); const k2 = EC.money(); const n1 = marks();
    const g1 = gps(), t = pages.find((q) => q.id === b1.id); P.teleport(t.x + 2, t.z, 0); T.step(25); const g2 = gps(), n2 = marks();
    T.save('jtest'); T.load('jtest'); T.step(2);
    out.map = { b1, paid: k0 - k1, again: k1 - k2, n1, n2, moved: !!g1 && !!g2 && Math.hypot(g1.x - g2.x, g1.z - g2.z) > 5, back: marks(), found: M.journal().found };
    return out;
  }, pages);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'journal_app.png') });
  ok('אחרי m11 היומן פתוח: 0 מתוך 40, לכל דף מקום ורמז (הטקסט — רק כשנמצא)', j.on && j.found0 === 0 && j.total === 40 && j.allInfo);
  ok('אריח "יומן" במסך הבית של הטלפון', j.tile);
  ok('רמז בלי כסף — נדחה, הכסף לא זז', j.poor && !j.poor.ok && j.money0 === 0, JSON.stringify(j.poor));
  ok('קניית רמז: ₪150, הדף הקרוב שלא נמצא', j.buy.ok && j.money1 === 850 && j.buy.id === j.nearest, `${j.buy.id} / ${j.nearest} · ₪${j.money1}`);
  ok('הדף מסומן במפה ובמיני־מפה (journal:hint) ויעד GPS אליו', j.marker && Math.hypot(j.marker.x - j.buy.x, j.marker.z - j.buy.z) < 1 && j.gps && Math.hypot(j.gps.x - j.buy.x, j.gps.z - j.buy.z) < 2, JSON.stringify({ m: j.marker, g: j.gps }));
  ok('לחיצה שנייה — אותו דף, בלי לשלם שוב', j.again.ok && j.again.id === j.buy.id && j.money2 === 850);
  ok('שמירה וטעינה — הסמן חוזר', j.afterLoad);
  ok('איסוף: 1 מתוך 40, ₪100, הסמן נעלם, הטקסט ביומן', j.found1 === 1 && j.money3 === 950 && j.markerGone && !!j.text && j.ev && j.ev.count === 1 && j.ev.total === 40, JSON.stringify({ f: j.found1, m: j.money3, gone: j.markerGone }));
  ok('האפליקציה: "1 מתוך 40", רמז לדף הבא, רשימת המקומות והרמזים', /נמצאו\s*1\s*מתוך\s*40/.test(j.app) && /קנה רמז לדף הבא/.test(j.app) && /לא נמצאו \(39\)/.test(j.app), j.app.slice(0, 160).replace(/\s+/g, ' '));
  ok('המפה של כל הדפים: ₪1,000 פעם אחת, כולם מסומנים, וה-GPS עובר לבא, גם אחרי טעינה', j.map.b1.ok && j.map.paid === 1000 && j.map.again === 0 && j.map.n1 === 39 && j.map.n2 === 38 && j.map.moved && j.map.back === 38 && j.map.found === 2, JSON.stringify(j.map));
  const se = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join('; ')));
  ok('אין שגיאות מערכת ובקונסול', !se.length && !errors.length, se.concat(errors).slice(0, 3).join(' | '));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);

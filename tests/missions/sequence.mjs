#!/usr/bin/env node
// הרצף הראשי (story.js insertSlots, engine.js): משחק חדש מ-m01 עד הסוף, בלי הזרקת כסף — המוסך (g2–g5) והבית נכנסים במקומם,
// שלב המוסך נפתח בזמן, ושום דבר לא נחסם. ואז שמירה ישנה: מי שעבר את הנקודה ממשיך בסיפור, והשלב מוצע בצד.
// המשימות עצמן מושלמות בקיצור (complete) — את המשחק בתוכן בודקים missions.mjs ו-playthrough.
// שימוש: node tests/missions/sequence.mjs [--no-build]   (TC3D_DIST)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
import { storyXp } from '../../src/systems/economy/model.js';
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
// הדרגה אף פעם לא יורדת לאורך הסיפור (פרק בלי ערך ב-STORY_XP הוריד מ"אגדה" ל"מתחיל")
{ const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/chapters.json'), 'utf8')).chapters, map = new Map(C.flatMap((c) => c.missions.map((m) => [m, c.num]))), done = new Set(), xp = []; for (const id of map.keys()) { done.add(id); xp.push(storyXp(done, map)); } ok('הניסיון מהסיפור רק עולה, גם בפרקים 7 ו-8', xp.every((v, i) => !i || v > xp[i - 1]), `${xp[0]} … ${xp.at(-1)}`); }
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
await page.goto(server.url + '?test=missions&rstill');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, M = T.api('missions'), G = T.api('growth'), EC = T.api('economy');
  const out = { seq: [], stuck: null, dup: 0 };
  let guard = 0;
  while (guard++ < 60) {
    T.step(31);
    let n = M.storyNext();
    if (!n) break;
    if (n.state === 'soon') { T.step(60 * (n.inSec + 1)); T.step(31); n = M.storyNext(); }
    if (!n || n.state !== 'ready') { out.stuck = n; break; }
    if (M.available().filter((a) => a.id === n.id).length !== 1) out.dup++;
    const g = G.stage();
    // המוסך עבר (שלב 4): המשימה מובילה למקום החדש, לא לזה שנשמר בתחילת הריצה
    if (/^g[45]$/.test(n.id)) { const q = T.api('world').poi('garage_turbo'); (out.garage ||= []).push([n.id, Math.round(q.x), Math.round(q.z), n.x == null ? 0 : Math.round(Math.hypot(n.x - q.x, n.z - q.z))]); } // g4 ו-g5 מתחילות בטלפון — אין סמן התחלה, ובודקים את המקום עצמו
    if (!M.start(n.id)) { out.stuck = { ...n, start: false }; break; }
    T.step(3); M.complete(); T.step(3); T.api('police').clear('test'); // m18 נותנת שני כוכבים והבריחה מהם היא השלב הראשון שלה; כאן מדלגים עליו, ומי שעומד במקום נתפס ב-m20
    if (!M.isDone(n.id)) { out.stuck = { ...n, done: false }; break; }
    out.seq.push([n.id, /^g\d/.test(n.id) ? G.stage() : g]); // g2–g5 מביאות את השלב בעצמן (שלב grow): בסוף המשימה הוא פתוח
    if (n.id === 'm30') out.flag = !!M.flag('story_complete');
  }
  out.money = EC.money(); out.stage = G.stage();
  return out;
});
const ids = r.seq.map((x) => x[0]);
ok('כל הרצף הושלם בלי הזרקת כסף', !r.stuck && ids.filter((i) => /^m\d\d$/.test(i)).length === 42, r.stuck ? JSON.stringify(r.stuck) : ids.join(' '));
const after = (a, b) => ids.indexOf(b) > ids.indexOf(a) && ids.indexOf(a) >= 0;
ok('g2 בין m10 ל-m11 · g3 בין m15 ל-m16 · g4 בין m20 ל-m21 · g5 אחרי m30', after('m10', 'g2') && after('g2', 'm11') && after('m15', 'g3') && after('g3', 'm16') && after('m20', 'g4') && after('g4', 'm21') && after('m30', 'g5'));
ok('פרק 7 אחרי פתיחת המטה: m31–m36', after('g5', 'm31') && after('m31', 'm32') && after('m32', 'm33') && after('m33', 'm34') && after('m34', 'm35') && after('m35', 'm36'));
ok('פרק 8 אחרי פרק 7: m37–m42', ['m36', 'm37', 'm38', 'm39', 'm40', 'm41'].every((a, i) => after(a, 'm' + (37 + i))));
ok('שלב המוסך כבר פתוח כשהמשימה שלו מתחילה', r.seq.filter(([i]) => /^g\d/.test(i)).every(([i, g]) => g >= +i[1]), JSON.stringify(r.seq.filter(([i]) => /^g/.test(i))));
ok('אחרי המעבר למתחם המשימות מובילות למוסך החדש', (r.garage || []).length === 2 && r.garage.every((x) => x[3] < 60) && r.garage[1][2] > 2800, JSON.stringify(r.garage));
ok('הדגל "סוף הסיפור" ב-m30, לא רק אחרי המטה', r.flag === true);
ok('כל משימה מוצעת פעם אחת', r.dup === 0, r.dup + ' כפולות');
const page2 = await browser.newPage({ viewport: { width: 192, height: 108 } });
await page2.goto(server.url + '?test=missions&rstill');
await page2.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
const o = await page2.evaluate(() => {
  const T = window.__TC3D, M = T.api('missions');
  // שמירה ישנה: m01–m12 הושלמו, בלי g2
  for (let i = 1; i <= 12; i++) { const id = 'm' + String(i).padStart(2, '0'); M.start(id, { force: true }); T.step(2); M.complete(); T.step(2); }
  T.step(60 * 14); T.step(31);
  const n = M.storyNext();
  T.api('growth').setStage(2); T.step(62);
  return { next: n && n.id, stage: T.api('growth').stage(), g2: M.available().some((a) => a.id === 'g2'), av: M.available().map((a) => a.id), act: (M.active() || {}).id, next2: (M.storyNext() || {}).id };
});
ok('שמירה ישנה אחרי m12: ממשיכים ל-m13, לא נחסמים על g2', o.next === 'm13' && o.next2 === 'm13', JSON.stringify(o));
ok('שמירה ישנה: g2 מוצעת בצד כשהמוסך בשלב 2', o.g2, JSON.stringify([o.av, o.act]));
await browser.close(); await server.close?.();
const bad = res.filter((x) => !x).length;
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);

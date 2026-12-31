#!/usr/bin/env node
// שמירה מ-3.3 של מי שכבר טייל בצפון (כפר האגם, האגם, המצפה) → 3.4: שום דבר שראה לא נעלם, והסיפור ממשיך ב-m31.
//   הפקה (על בנייה של 3.3):  TC3D_DIST=<dist 3.3> node tests/save/north33.mjs --make   → tests/save/fixtures/v330_north.json
//   בדיקה (על 3.4):          TC3D_DIST=<dist 3.4> node tests/save/north33.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { start } from '../air/lib.mjs';
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/v330_north.json'), make = process.argv.includes('--make');
const S = await start(), { page, errors } = await S.open('?test&persist&budget&nomenu&quality=low&rq=low&tod=12&seed=7', { width: 640, height: 360 });
await page.waitForFunction(() => window.__TC3D && window.__TC3D.statuses && window.__TC3D.api('economy'), null, { timeout: 90000 });
let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); };
// מה שרואים מהצפון: הדרכים, היעדים, ומסלול נסיעה אל כל אחד
const look = () => page.evaluate(() => {
  const T = window.__TC3D, W = T.api('world'), d = typeof W.data === 'function' ? W.data() : W.data, p = T.api('player').position(), M = T.api('missions');
  const roads = d.roads.edges.filter((e) => e.north).map((e) => ({ k: [e.name, e.cls, e.pts.length, e.pts[0].map(Math.round), e.pts.at(-1).map(Math.round)].join('|'), hid: !!e.story }));
  const D = ['north_village', 'north_lake', 'north_lookout', 'north_rally'].filter((i) => { try { return !!W.poi(i); } catch { return false; } });
  return { roads, D, p: { x: p.x, z: p.z, vid: !!T.api('player').vehicle() }, done: Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0')).filter((i) => M.isDone(i)).length, flags: ['north_road', 'north_open', 'village_lit'].filter((f) => M.flag(f)), bad: Object.entries(T.statuses()).filter(([, v]) => !['ok', 'stub'].includes(v.status || v)).map(([k, v]) => k + ':' + (v.status || v)) };
});
if (make) {
  const r = await page.evaluate(() => {
    const T = window.__TC3D, A = (i) => T.api(i), M = A('missions'), P = A('player'), V = A('vehicles'), step = (k) => T.engine.loop.step(k, false);
    if (M.active()) M.abort(); step(5); for (let i = 1; i <= 30; i++) { M.start('m' + String(i).padStart(2, '0'), { force: true }); M.complete(); step(20); }
    A('economy').add(50000, 'test'); if (P.vehicle()) P.exit(true);
    const v = V.spawn('minivan', { x: 2036, z: -298, heading: 0 }, { driver: 'none' }); P.teleport(2039, -298, 0); step(5); P.enter(v); step(60);
    for (const [x, z] of [[2036, -298], [2150, -352], [1852, -540], [1745, -716], [2050, -768], [1620, -716], [1665.6, -730.6]]) { V.teleport(v, { x, z, heading: x === 1665.6 ? 4.83 : -Math.PI / 2 }); step(150); } // האחרונה — על הכביש בכפר האגם, במסלול הנסיעה (לא בחצר של בית)
    T.save('north'); return localStorage['tc3d.save.north'];
  });
  // מה ש-save.mjs משווה בכל שמירה ישנה (scenes.js): התקדמות, מקום וצבע — אחרי שהגרסה הזאת טענה אותה בעצמה
  await page.addScriptTag({ content: fs.readFileSync(path.join(path.dirname(FILE), '../scenes.js'), 'utf8') });
  const E = await page.evaluate(() => { window.__TC3D.load('north'); __S.steps(20); const v = __S.A('player').vehicle(); return { profile: __S.profile(), where: __S.where(), color: v && __S.A('vehicles').saveState(v).color }; });
  if (!r) throw new Error('השמירה לא נכתבה'); const l = await look();
  fs.writeFileSync(FILE, JSON.stringify({ version: '3.3', state: 'north', expect: E, north: { p: l.p, roads: l.roads.map((e) => e.k), places: l.D, done: l.done }, raw: r }) + '\n'); console.log('נשמר', path.basename(FILE), r.length, 'תווים', JSON.stringify(l).slice(0, 500));
} else {
  const x = JSON.parse(fs.readFileSync(FILE, 'utf8')), before = JSON.parse(x.raw).systems;
  const r = await page.evaluate((raw) => { const T = window.__TC3D; localStorage['tc3d.save.old'] = raw; const r = T.load('old'); T.engine.loop.step(120, false); T.save('new'); return { r, now: localStorage['tc3d.save.new'] }; }, x.raw), l = await look(), all = new Map(l.roads.map((e) => [e.k, e]));
  ok('השמירה נטענת, אף מערכת לא נפלה', r.r && !l.bad.length, l.bad.join(' ')); ok('עומדים באותו מקום, ליד כפר האגם', Math.hypot(l.p.x - x.north.p.x, l.p.z - x.north.p.z) < 6 && l.p.vid === x.north.p.vid, JSON.stringify(l.p));
  ok(`כל ${x.north.roads.length} הדרכים של הצפון במפה, גלויות`, x.north.roads.length > 0 && x.north.roads.every((k) => all.has(k) && !all.get(k).hid), x.north.roads.filter((k) => !all.has(k) || all.get(k).hid).join(' · '));
  ok('מוסתרות רק הדרכים החדשות אל כפר הנשר', l.roads.filter((e) => e.hid).every((e) => !x.north.roads.includes(e.k)), l.roads.filter((e) => e.hid).length + ' דרכים'); ok('כל המקומות של הצפון נשארו', x.north.places.length > 0 && x.north.places.every((i) => l.D.includes(i)), x.north.places.join(' '));
  ok('פרק 8 עוד לא נפתח', !l.flags.length, l.flags.join(' ')); ok('המשימות שהושלמו נשמרו', l.done === 30 && x.north.done === 30, `${l.done}/${x.north.done}`); ok('הכסף לא השתנה', JSON.parse(r.now).systems.economy.money === before.economy.money, String(before.economy.money));
  // הסיפור ממשיך: אחרי פרק 6 באה m31, ובסוף m36 — m37, גם למי שכבר היה בכפר האגם
  const q = await page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'), step = (k) => T.engine.loop.step(k, false), out = []; for (let i = 31; i <= 37; i++) { const id = 'm' + i, g = M.start(id, { force: true }); step(30); const a = M.active(); out.push([id, !!g, a && a.id]); if (i < 37) { M.complete(); step(30); } } return { out, st: M.active() && M.active().stepId }; });
  ok('m31–m37 נפתחות לפי הסדר על השמירה הזאת', q.out.every(([id, , a]) => a === id), JSON.stringify(q.out));
}
if (errors.length) ok('בלי שגיאות', false, errors.slice(0, 2).join(' | ')); await S.close(); if (!make) console.log(bad ? `${n - bad}/${n} עברו` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);

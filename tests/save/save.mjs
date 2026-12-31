#!/usr/bin/env node
// שמירה וטעינה — הבדיקה הקבועה (עד ~2 דקות): node tests/save/save.mjs [--no-build]
// 1) הלוך־חזור במצבים שונים (scenes.js): שומרים, עוברים ל"בסיס", טוענים — אותו רכב/צבע/מקום, על הקרקע, נוסעים במקשים אמיתיים,
//    ושום דבר מהמצב הקודם לא נשאר (פנים, מרדף, מעצר, משימה, "נסה שוב", מסך שחור).
// 2) רענון דף אמיתי: רכב ספורט צבוע ופגוע, וסירה בים.  3) שמירות אמיתיות מ-v2.0.3 / v2.0.4 (fixtures/).
// 4) שמירה פגומה (JSON חתוך, שדות חסרים/שגויים), מכסה מלאה, localStorage חסום — המשחק עולה, ההתקדמות נשארת, ויש הודעה.
// 5) יציאה לתפריט / סגירת הדף שומרות; משבצת שנטענה מהטלפון נהיית הפעילה.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { start, ROOT } from '../qa/world/lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const only = (process.argv.find((a) => a.startsWith('--scenes=')) || '').slice(9).split(',').filter(Boolean);
const src = fs.readFileSync(path.join(HERE, 'scenes.js'), 'utf8');
const results = [], t0 = Date.now();
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info && !cond ? ' — ' + info : ''} [${Math.round((Date.now() - t0) / 1000)}]`); };
const J = JSON.stringify;
const diff = (a, b) => Object.keys(a).filter((k) => J(a[k]) !== J(b[k])).map((k) => `${k}: ${J(a[k])} → ${J(b[k])}`).join(' ; ');
// השאר מחוץ לברירת המחדל כדי להישאר בכשתי דקות: כל עליית דף ~15 שנ' (4 עליות)
const g = await start({ query: 'persist&nosave&tod=12', view: [320, 180] });
const inject = () => g.page.addScriptTag({ content: src });
await inject();

// הבסיס: התקדמות של אמצע משחק, יוסף ברגל בכיכר
await g.ev(() => {
  __S.toFoot(__S.A('world').poi('city_square')); __S.steps(20); __TC3D.save('base');
  const k = 'tc3d.save.base', d = JSON.parse(localStorage[k]), E = d.systems.economy, M = d.systems.missions;
  E.money = 54321; E.unlocked = ['garage', 'garage_upgrades', 'jobs:delivery', 'jobs:taxi', 'jobs:tow', 'jobs:ambulance']; E.up = { engine: 2, brakes: 1, grip: 1, nitro: 1 };
  E.cars = [__S.A('economy').vehicleCatalog().find((v) => !v.owned).id]; E.jobs = { taxi: { xp: 300, count: 5, earned: 2000 } };
  E.biz = { [__S.A('economy').businesses()[0].id]: { owned: true, till: 100, earned: 900 } }; d.systems.home.house8 = { ext: 3, int: 2, cars: [] };
  M.done = ['m01', 'm02', 'm03', 'm04']; M.chapter = 1; E.done = M.done.slice(); d.systems.police.enabled = true; delete d.systems.player.car;
  localStorage[k] = JSON.stringify(d);
});
const drives = async () => {
  const min = await g.ev(() => { if (__S.A('core').mode() !== 'play') __S.A('core').resume(); return __S.A('player').vehicle() ? 2.5 : 1.2; }); // נוסעים / הולכים באמת, במקשים
  let best = 0;
  for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) {
    // בתוך הבית הולך ה-walker של הבית, והשחקן עצמו נשאר ליד הדלת (עם ctl:false) — מודדים את מי שבאמת הולך
    const a = await g.ev(() => __S.body()); await g.hold(k, 80);
    let b = await g.ev(() => __S.body());
    // הלכו אל הדלת ונכנסו (core/walkdoor.js — כניסה בהליכה, בלי מקש): ממשיכים ללכת מבפנים
    if (a.in !== b.in) continue;
    best = Math.max(best, Math.hypot(b.x - a.x, b.z - a.z));
    if (best > min) return true;
  }
  return false;
};
const clean = (w) => (w.ctl && !w.hidden && !w.inside.length && !w.wanted && !w.releasing && !w.act && !w.retry && !w.faded && !w.preview && !w.call && !w.choice ? '' : J(w));
const grounded = (w) => Math.abs(w.dy) < 1.2 && (!w.water || w.type === 'motorboat');

try {
  // ---------- 1. מצבים ----------
  const LIST = only.length ? only : ['drive', 'hole', 'home', 'bust', 'missionMid', 'retry', 'delivery'];
  // השאר (foot, air, boat, wreck, cable, preview, call, carWater, footWater, flipped, garage, mall, terminal, sky, chase, talk, mission, taxi, tow, ambulance, previewCar, fade, paused) — עם ‎--scenes=
  await g.ev(() => __TC3D.load('base'));
  const base = await g.ev(() => __S.profile());
  for (const n of LIST) {
    await g.ev(() => { __TC3D.load('base'); __S.steps(5); });
    const r = await g.ev((k) => __S.scenes[k](), n);
    const w0 = await g.ev(() => __S.where()), p0 = await g.ev(() => __S.profile());
    if (!r) { ok(`${n}: המצב הוקם`, false, J(r) + ' ' + J(await g.ev(() => ({ p: __TC3D.state().police, me: __S.where() })))); continue; }
    // א. טוענים את הבסיס מתוך המצב
    const w1 = await g.ev(() => { __TC3D.save('x'); if (__S.A('player')._testHole) __S.A('player')._testHole(0); __TC3D.load('base'); __S.steps(20); return __S.where(); });
    const p1 = await g.ev(() => __S.profile());
    const near = await g.ev((w) => { const q = __S.A('world').poi('city_square'); return Math.hypot(q.x - w.x, q.z - w.z) < 60; }, w1);
    ok(`${n}: טעינה מתוך המצב — נקי, במקום הנכון`, !clean(w1) && w1.mode === 'foot' && near && !diff(base, p1), clean(w1) + ' ' + J([w1.mode, w1.x, w1.z]) + ' ' + diff(base, p1));
    // ב. חוזרים לשמירה של המצב עצמו
    const w2 = await g.ev(() => { __TC3D.load('x'); __S.steps(20); return __S.where(); });
    const p2 = await g.ev(() => __S.profile());
    const same = w0.mode !== 'drive' || w2.type === w0.type;
    ok(`${n}: השמירה שלו — על הקרקע, אותו רכב, אותה התקדמות`, !clean(w2) && grounded(w2) && same && !diff(p0, p2), clean(w2) + ' ' + J([w0.type, w2.type, w2.dy, w2.water]) + ' ' + diff(p0, p2));
    ok(`${n}: נוסעים/הולכים במקשים`, await drives(), J(await g.ev(() => [__S.body(), __S.where()])));
    if (n === 'home') { // שמירה מתוך הבית: אחרי הטעינה נכנסים בהליכה, הולכים בפנים, ויוצאים — בלי F
      await g.ev(() => { __TC3D.load('x'); __S.steps(130); });
      let into = false, out = false, moved = 0;
      for (let i = 0; i < 4 && !into; i++) { await g.hold('KeyW', 60); into = await g.ev(() => __S.A('home').inside()); }
      await g.page.waitForTimeout(400); await g.step(60); // המעבר בדלת אסינכרוני
      for (const k of ['KeyW', 'KeyA', 'KeyD']) { const a = await g.ev(() => __S.body()); await g.hold(k, 60); const b = await g.ev(() => __S.body()); if (a.in && b.in) moved = Math.max(moved, Math.hypot(b.x - a.x, b.z - a.z)); }
      const door = await g.ev(() => { const h = __S.A('home'), d = h.info().door, w = __S.body(); h.exit(); __S.steps(30); return [d, w, h.inside(), __S.where().ctl]; });
      out = !door[2] && door[3];
      ok('home: אחרי הטעינה נכנסים בהליכה, הולכים בתוך הבית, ויוצאים עם שליטה', into && moved > 1 && out, J([into, moved, out, door]));
    }
  }

  if (!only.length) {
    // ---------- 2. רענון דף ----------
    const reload = async (q) => { await g.open(q || 'persist&tod=12'); await inject(); };
    const sport = await g.ev(() => { __TC3D.load('base'); const v = __S.toCar('sport', __S.A('world').poi('city_hall')); __S.A('vehicles').setColor(v, '#12ab34'); __S.A('vehicles').setDamage(v, 0.4); __S.steps(5); __TC3D.save('auto'); return { w: __S.where(), p: __S.profile() }; });
    await reload();
    const look = () => g.ev(() => { __S.steps(20); const w = __S.where(), v = __S.A('player').vehicle(); return { ...w, st: v && __S.A('vehicles').saveState(v), n: __S.A('vehicles').list().filter((q) => q.driver === 'player').length }; });
    let w = await look();
    ok('רענון: אותו רכב ספורט, אותו צבע ונזק, באותו מקום', w.type === 'sport' && w.st.color === '#12ab34' && Math.abs(w.dmg - 0.4) < 0.05 && Math.hypot(w.x - sport.w.x, w.z - sport.w.z) < 8, J(w));
    ok('רענון: אותה התקדמות', !diff(sport.p, await g.ev(() => __S.profile())), diff(sport.p, await g.ev(() => __S.profile())));
    ok('רענון: נוסעים במקשים', await drives());

    // ---------- 3. שמירות מגרסאות קודמות ----------
    const dir = path.join(HERE, 'fixtures');
    for (const f of fs.readdirSync(dir).sort()) {
      const x = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (!x.expect.profile) continue; // v330_north.json — מבנה אחר, של north33.mjs
      const o = await g.ev((raw) => { localStorage['tc3d.save.old'] = raw; const r = __TC3D.load('old'); __S.steps(20); const v = __S.A('player').vehicle(); return { r, p: __S.profile(), w: __S.where(), c: v && __S.A('vehicles').saveState(v).color }; }, x.raw);
      // רק מה שהגרסה הישנה הכירה (מערכות ודגלים שנוספו אחריה — אין מה להשוות)
      const E = x.expect, old = Object.fromEntries(Object.entries(E.profile).filter(([, v]) => v != null && !(Array.isArray(v) && v.every((q) => q == null))));
      if (old.flags) for (const k of Object.keys(o.p.flags)) if (!(k in old.flags)) delete o.p.flags[k];
      if (old.biz) old.biz = old.biz.map((b) => (b === 'cinema' ? 'books' : b)).sort(); // הוחלף ב-v2.0.4 (economy: BIZ_RENAMED)
      const d = diff(old, o.p);
      ok(`${f}: נטענת — התקדמות, רכב, צבע, מקום`, o.r && !d && o.w.mode === E.where.mode && o.w.type === E.where.type && (!E.color || o.c === E.color) && Math.hypot(o.w.x - E.where.x, o.w.z - E.where.z) < 12, d + ' ' + J([E.where.mode, E.where.type, E.color, E.where.x, E.where.z]) + ' / ' + J([o.w.mode, o.w.type, o.c, o.w.x, o.w.z]));
      ok(`${f}: משחקים`, grounded(o.w) && await drives(), J(o.w));
    }

    // ---------- 4. שמירה פגומה ----------
    const broken = await g.ev(() => {
      const k = 'tc3d.save.b', out = {}, E = () => __S.A('economy').money();
      const N = () => { const e = __TC3D.events(60).filter((q) => q.type === 'core:save-notice'); return e.length ? e[e.length - 1].payload : null; };
      __TC3D.load('base'); __TC3D.save('b'); __S.A('economy').add(1000, 'test'); __TC3D.save('b'); // b = 55321, הגיבוי = 54321
      const good = localStorage[k], back = localStorage[k + '.bak'];
      localStorage[k] = good.slice(0, good.length / 2); out.cut = [__TC3D.load('b'), E(), (N() || {}).kind, !!localStorage[k + '.bad']];
      const set = (fn) => { const d = JSON.parse(good); fn(d); localStorage[k] = JSON.stringify(d); localStorage[k + '.bak'] = back; };
      set((d) => { delete d.systems.player; delete d.systems.police; delete d.clock; }); out.missing = [__TC3D.load('b'), E()];
      set((d) => { d.systems.missions.done = 5; d.systems.missions.side = 'x'; d.systems.economy.money = null; d.clock.tod = 'x'; d.systems.player.x = null; d.systems.ui = 7; }); out.types = [__TC3D.load('b'), Number.isFinite(E()), Number.isFinite(__TC3D.state().tod)];
      set((d) => { delete d.v; }); out.old = [__TC3D.load('b'), E()];
      localStorage[k] = '{"v":1,'; delete localStorage[k + '.bak']; const m = E(); out.gone = [__TC3D.load('b'), E() === m, (N() || {}).kind];
      __S.steps(30); out.st = Object.entries(__TC3D.statuses()).filter(([, s]) => s === 'fallback' || s === 'failed'); out.w = __S.where();
      return out;
    });
    ok('JSON חתוך → נטען הגיבוי, עם הודעה, והפגום נשמר בצד', J(broken.cut) === J([true, 54321, 'recovered', true]), J(broken.cut));
    ok('שדות חסרים → השאר נטען', broken.missing[0] && broken.missing[1] === 55321, J(broken.missing));
    ok('ערכים מסוג לא נכון → נטען, בלי NaN', broken.types.every(Boolean), J(broken.types));
    ok('בלי מספר גרסה → נטען', broken.old[1] === 55321, J(broken.old));
    ok('פגום בלי גיבוי → לא נטען, המשחק ממשיך, עם הודעה', J(broken.gone) === J([false, true, 'corrupt']), J(broken.gone));
    ok('אף מערכת לא עברה לגיבוי, השליטה אצל השחקן', !broken.st.length && broken.w.ctl, J([broken.st, broken.w]));
    // מכסה מלאה
    const quota = await g.ev(async () => {
      __TC3D.load('base'); __TC3D.save('q'); const before = localStorage['tc3d.save.q'];
      for (const x of ['auto', 'slot1', 'slot2', 'slot3']) delete localStorage[`tc3d.save.${x}.bak`]; // גיבוי ישן שנמחק מפנה מקום, ואז השמירה מצליחה בצדק — תלוי אם הייתה שמירה אוטומטית שנייה
      let s = 'x'.repeat(1 << 20), i = 0; while (s.length) { try { localStorage['fill' + i++] = s; } catch { s = s.slice(0, s.length >> 1); } }
      __S.A('ui').phoneMessage('zeev', 'הודעה ארוכה '.repeat(400)); __S.A('economy').add(777, 'test');
      const r = __TC3D.save('q'); const ev = __TC3D.events(30).some((e) => e.type === 'core:save-failed' && e.payload.reason === 'quota');
      const toast = await __S.until(() => document.querySelector('.tcui').textContent.includes('אין מקום'), 15000); // תור ההודעות
      const kept = localStorage['tc3d.save.q'] === before, m = (__TC3D.load('q'), __S.A('economy').money());
      for (const k of Object.keys(localStorage)) if (k.startsWith('fill')) delete localStorage[k];
      return { r, ev, toast, kept, m, again: __TC3D.save('q') };
    });
    ok('מכסה מלאה: הודעה ברורה, השמירה הקודמת נשארת, ואחרי שמתפנה — שומר', !quota.r && quota.ev && quota.toast && quota.kept && quota.m === 54321 && quota.again, J(quota));

    // ---------- 5. יציאה וסגירה ----------
    const leave = await g.ev(() => {
      const at = () => (JSON.parse(localStorage['tc3d.save.auto'] || '{"systems":{"economy":{}}}').systems.economy.money);
      __TC3D.load('base'); __S.A('economy').add(5, 'test'); __S.steps(240); window.dispatchEvent(new Event('pagehide')); const a = at();
      __S.A('economy').add(5, 'test'); __S.steps(240); __S.A('core').setMode('menu'); const b = at(); __S.A('core').setMode('play');
      return [a, b];
    });
    ok('סגירת הדף ויציאה לתפריט הראשי שומרות', J(leave) === J([54326, 54331]), J(leave));
    const ms = await g.ev(() => { const a = []; for (let i = 0; i < 20; i++) { const t = performance.now(); __TC3D.save('auto'); a.push(performance.now() - t); } a.sort((x, y) => x - y); return { p50: Math.round(a[10] * 100) / 100, max: Math.round(a[19] * 100) / 100, kb: Math.round(localStorage['tc3d.save.auto'].length / 102.4) / 10 }; });
    ok(`שמירה אחת לא מקפיאה את המשחק (חציון ${ms.p50} מ"ש, ${ms.kb} ק"ב)`, ms.p50 < 8, J(ms));
    const slot = await g.ev(async () => {
      const act = () => JSON.parse(localStorage['tc3d.opening.slots'] || '{}').active;
      await __S.until(() => { __TC3D.emit('opening:query', {}); return document.querySelector('.tcui').dataset.opening; }, 15000);
      __S.A('core').load('base'); __TC3D.save('slot2'); __TC3D.save('slot1'); __S.A('core').load('slot1'); const a = act(); __S.A('core').load('slot2'); const b = act();
      __S.A('economy').add(9, 'test'); __S.A('core').save('auto');
      const m = (s) => JSON.parse(localStorage['tc3d.save.' + s]).systems.economy.money;
      return [a, b, m('slot1'), m('slot2')];
    });
    ok('משבצת שנטענה נהיית הפעילה, והאחרת לא נדרסת', J(slot) === J(['slot1', 'slot2', 54321, 54330]), J(slot));

    // סירה בים — רענון; ובו־זמנית האוטומטית חתוכה בלי גיבוי → המשבצת האחרונה
    const boat = await g.ev(() => { __TC3D.load('base'); __S.scenes.boat(); __TC3D.save('slot3'); __S.A('core').save('auto'); localStorage['tc3d.save.auto'] = localStorage['tc3d.save.slot3'].slice(0, 300); delete localStorage['tc3d.save.auto.bak']; return __S.where(); });
    await reload(); w = await look();
    ok('רענון: סירה בים נשארת סירה (מהמשבצת, כשהאוטומטית פגומה)', w.type === 'motorboat' && w.water && Math.hypot(w.x - boat.x, w.z - boat.z) < 60, J(w));
    ok('רענון: ההודעה על השמירה הפגומה מוצגת לשחקן', await g.ev(() => { __S.steps(90); return document.querySelector('.tcui').innerText.includes('נפגמה'); }));

    // localStorage חסום
    await g.page.context().addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    await reload();
    const bl = await g.ev(() => { __S.steps(90); return { t: document.querySelector('.tcui').innerText.includes('חוסם שמירה'), s: __TC3D.save('auto'), l: __TC3D.load('auto'), w: __S.where() }; });
    ok('אחסון חסום: המשחק עולה, הודעה ברורה, ושמירה בזיכרון עובדת', bl.t && bl.s && bl.l && bl.w.ctl, J(bl));
  }
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
const errs = g.errors.filter((e) => !/localStorage/.test(e));
ok('בלי שגיאות בקונסול', !errs.length, errs.slice(0, 4).join(' | '));
await g.end();
const bad = results.filter((r) => !r).length;
console.log(`${results.length - bad}/${results.length} עברו · ${Math.round((Date.now() - t0) / 1000)} שנ'`);
process.exit(bad ? 1 : 0);

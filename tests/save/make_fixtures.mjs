#!/usr/bin/env node
// מפיק קובצי שמירה אמיתיים מגרסה קודמת, לבדיקת התאימות (tests/save/save.mjs): שלושה מצבים — תחילת משחק, אמצע הסיפור, סוף.
// הבנייה של הגרסה הישנה: git archive <commit> → שינוי שורה אחת ב-src/core/main.js שלה (createStorage({ memoryOnly: false }),
// כדי שאפשר יהיה לקרוא את השמירה מ-localStorage) → vite build. הקוד של השמירה עצמה — כמו שפורסם.
// שימוש: TC3D_DIST=<dist של הגרסה הישנה> node tests/save/make_fixtures.mjs v204
// הפלט: tests/save/fixtures/<גרסה>_<מצב>.json — { version, state, expect (מה חייב לחזור), raw (המחרוזת של השמירה) }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '../qa/world/lib.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ver = process.argv[2] || 'v204';
const src = fs.readFileSync(path.join(HERE, 'scenes.js'), 'utf8');
fs.mkdirSync(path.join(HERE, 'fixtures'), { recursive: true });
const g = await start({ query: 'tod=10&nosave', view: [320, 180] });
await g.page.addScriptTag({ content: src });
const STATES = {
  // תחילת משחק: באמצע משימה 1, במיניוואן של ההתחלה
  start: () => { const { A, steps } = __S; A('missions').start('m01', { force: true }); steps(400); A('missions').advance(); steps(120); return true; },
  // אמצע הסיפור: 13 משימות, כסף, שדרוגים, עסק, רכב שנקנה ונצבע, ונוהגים בו
  middle: () => {
    const { A, steps } = __S, M = A('missions'), E = A('economy');
    M.abort(); steps(5);
    for (let i = 1; i <= 13; i++) { M.start('m' + String(i).padStart(2, '0'), { force: true }); M.complete(); steps(20); }
    E.add(400000, 'test'); for (const f of ['garage', 'garage_upgrades', 'jobs:taxi', 'jobs:delivery', 'jobs:tow']) E.unlock(f);
    E.buyUpgrade('engine'); E.buyUpgrade('engine'); E.buyUpgrade('brakes');
    const car = E.vehicleCatalog().find((v) => v.available && v.price > 5000); E.buyVehicle(car.id);
    const vid = E.takeVehicle(car.id); const v = A('vehicles').get(vid);
    __S.toFoot(); A('player').teleport(v.x + 3, v.z, 0); steps(2); A('player').enter(vid); steps(200);
    const c = E.paintCatalog().find((q) => !q.locked && q.price > 0); E.paint(vid, c.hex);
    const b = E.businesses().find((q) => q.available); if (b) E.buyBusiness(b.id);
    A('player').teleport(1861, 1682, 1.5); __TC3D.input.hold('up'); steps(200); __TC3D.input.clear(); steps(60);
    return { car: car.id, color: c.hex, biz: b && b.id };
  },
  // סוף: כל הסיפור, מוסך בשלב האחרון, יוסף ברגל ליד הבית
  end: () => {
    const { A, steps } = __S, M = A('missions'), E = A('economy');
    for (let i = 14; i <= 30; i++) { M.start('m' + i, { force: true }); M.complete(); steps(20); }
    E.add(3000000, 'test'); for (const p of ['engine', 'brakes', 'grip', 'nitro']) for (let k = 0; k < 3; k++) E.buyUpgrade(p);
    for (const b of E.businesses()) if (b.available) E.buyBusiness(b.id);
    A('growth').setStage(4); try { for (let k = 0; k < 3; k++) { A('home').buyLevel('ext'); A('home').buyLevel('int'); } } catch { /* */ }
    steps(300); __S.toFoot(); const i = A('home').info(); A('player').teleport(i.door ? i.door.x : 1500, i.door ? i.door.z + 1 : 1500, 0); steps(60);
    return true;
  },
};
for (const [name, fn] of Object.entries(STATES)) {
  const r = await g.ev(fn);
  const o = await g.ev(() => {
    __TC3D.save('auto');
    const P = __S.A('player'), v = P.vehicle(), raw = localStorage['tc3d.save.auto'], d = JSON.parse(raw);
    return { expect: { profile: __S.profile(), where: __S.where(), color: (d.systems.vehicles.list[0] || {}).color || null }, raw };
  });
  fs.writeFileSync(path.join(HERE, 'fixtures', `${ver}_${name}.json`), JSON.stringify({ version: ver, state: name, ...o }, null, 1) + '\n');
  console.log(name, JSON.stringify(r), JSON.stringify(o.expect).slice(0, 1500), o.raw.length);
}
console.log('שגיאות', g.errors.slice(0, 5).join(' | ') || '-', JSON.stringify(await g.ev(() => __TC3D.errors())));
await g.end();

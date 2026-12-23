// ביקורת שמירה וטעינה: כל מצב ב-tests/save/scenes.js — שמירה, טעינה תוך כדי משחק של "בסיס", ורענון דף אמיתי.
// node tests/qa/world/save_audit.mjs foot,drive,air
import fs from 'node:fs';
import { start } from './lib.mjs';
const only = (process.argv[2] || '').split(',').filter(Boolean);
const NO_RELOAD = process.argv.includes('--noreload');
const src = fs.readFileSync(new URL('../../save/scenes.js', import.meta.url), 'utf8');
const t0 = Date.now(); const L = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const g = await start({ query: 'persist&tod=12', view: [480, 270] });
const inject = () => g.page.addScriptTag({ content: src });
await inject();
await g.ev(() => {
  const { T, A, steps, toFoot } = __S; steps(30);
  T.save('base');
  const k = 'tc3d.save.base', d = JSON.parse(localStorage[k]);
  const E = d.systems.economy, M = d.systems.missions;
  E.money = 54321; E.unlocked = ['garage', 'garage_upgrades', 'jobs:delivery', 'jobs:taxi', 'jobs:tow', 'jobs:ambulance', 'jobs:races', 'jobs:photo']; E.up = { engine: 2, brakes: 1, grip: 1, nitro: 1 };
  E.cars = A('economy').vehicleCatalog().filter((v) => !v.owned).slice(0, 3).map((v) => v.id); E.chapter = 3; E.jobs = { taxi: { xp: 300, count: 5, earned: 2000 } };
  E.biz = { [A('economy').businesses()[0].id]: { owned: true, till: 100, earned: 900 } };
  M.done = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08']; M.chapter = 2; E.done = M.done.slice(); d.systems.home.house8 = { ext: 3, int: 2, cars: [] };
  d.systems.police.enabled = true;
  localStorage[k] = JSON.stringify(d); localStorage['tc3d.save.auto'] = localStorage[k];
});
const control = async () => {
  const a = await g.ev(() => { __S.steps(30); return __S.where(); });
  const best = async () => { let m = 0; for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { const p0 = await g.ev(() => __S.A('player').position()); await g.hold(k, 100); const p1 = await g.ev(() => __S.A('player').position()); m = Math.max(m, Math.hypot(p1.x - p0.x, p1.z - p0.z)); if (m > 3) break; } return m; };
  const mv = await best();
  return { ...a, moved: Math.round(mv * 10) / 10 };
};
const diff = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k}: ${JSON.stringify(a[k])} → ${JSON.stringify(b[k])}`);
const names = only.length ? only : await g.ev(() => Object.keys(__S.scenes));
await g.ev(() => __TC3D.load('base'));
const base = await g.ev(() => __S.profile());
L('בסיס', JSON.stringify(base));
for (const n of names) {
  try {
    await g.ev(() => { __TC3D.load('base'); __S.steps(10); });
    const r = await g.ev((k) => __S.scenes[k](), n);
    const w0 = await g.ev(() => __S.where()), p0 = await g.ev(() => __S.profile());
    L(`== ${n}`, JSON.stringify(r)); L('  לפני ', JSON.stringify(w0));
    if (n === process.argv[3]) await g.shot(n + '_before');
    const sv = await g.ev(() => { __TC3D.save('auto'); window.__raw = localStorage['tc3d.save.auto']; return JSON.parse(window.__raw).systems.player; });
    L('  שמור ', JSON.stringify(sv));
    await g.ev(() => __TC3D.load('base'));
    const c1 = await control(), p1 = await g.ev(() => __S.profile());
    L('  תוך משחק', JSON.stringify(c1), '| הבדל:', diff(base, p1).join(' ; ') || '-');
    if (!NO_RELOAD) {
      await g.ev(() => { localStorage['tc3d.save.auto'] = window.__raw; __S.A('core').load('auto'); }); // core.load — בלי שמירה ביציאה שתדרוס
      await g.open(); await inject();
      const w2 = await g.ev(() => __S.where()), p2 = await g.ev(() => __S.profile());
      L('  רענון', JSON.stringify(w2), '| הבדל:', diff(p0, p2).join(' ; ') || '-');
      const c2 = await control();
      L('  אחרי נסיעה', JSON.stringify(c2));
    }
    const er = await g.ev(() => __TC3D.errors());
    if (Object.keys(er).length) L('  שגיאות', JSON.stringify(er).slice(0, 600));
  } catch (e) { L('  חריגה ' + n, e.message.slice(0, 400)); await g.open(); await inject(); }
  if (g.errors.length) { L('  קונסול', g.errors.splice(0).join(' | ').slice(0, 500)); }
}
await g.end();

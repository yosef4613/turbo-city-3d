#!/usr/bin/env node
// r9-planes: תאי הטייס מתוך המשחק — מצלמת "תא" בכל כלי, באוויר ועל הקרקע. TC3D_DIST=<בנייה> node tests/air/cabs.mjs [--only heli_fire,…] [--q low|high] [--out תיקייה]
// בודק: המצלמה בתוך התא, הדגם במצב "בפנים", ובלי שגיאות. האם רואים היטב — בעין, בצילום.
import path from 'node:path'; import fs from 'node:fs';
import { start, ok, finish, SHOTS, argv } from './lib.mjs';
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; }, out = opt('out', SHOTS), q = opt('q', 'low'); fs.mkdirSync(out, { recursive: true });
const IDS = opt('only', 'heli_medevac,heli_fire,heli_rescue,heli_cargo,plane_sea,plane_twin,plane_canard,plane_jet,plane_gulf,heli_vip').split(','), B = await start();
try {
  const { page: p, errors } = await B.open(`?test&keys&nosave&nomenu&seed=7&quality=${q}&rq=${q}&tod=11`, { width: 1280, height: 720 });
  await p.evaluate(async (ids) => { const T = window.__TC3D, A = T.api('vehicles').air; T.api('air'); A.setGate(null); await A.prepare(ids); if (T.api('player').mode() === 'drive') T.api('player').exit(true); T.stepOnly(20); }, IDS);
  for (const id of IDS) for (const where of ['air', 'ground']) {
    const s = await p.evaluate(({ id, where }) => {
      const T = window.__TC3D, V = T.api('vehicles'), A = V.air, P = T.api('player'), heli = id.startsWith('heli'); A.setGate(null);
      if (where === 'air') { if (A.current()) { const o = window.__c; P.exit(true); T.stepOnly(10); V.despawn(o); T.stepOnly(2); } window.__c = A.spawn(id, { x: 1500, z: 2150, heading: 0.6, alt: heli ? 70 : 90 }); P.enter(window.__c); T.stepOnly(5); T.input.hold('up'); T.stepOnly(heli ? 200 : 90); T.input.release('up'); T.stepOnly(heli ? 40 : 2); } else { V.teleport(window.__c, { x: 2300, z: 3462, heading: 2.4 }); T.stepOnly(90); }
      for (let i = 0; i < 6 && P.cameraMode() !== 'hood'; i++) { T.input.tap('camera'); T.stepOnly(3); } T.stepOnly(40);
      for (let i = 0; i < 8; i++) { T.stepOnly(1); T.render(); } const c = T.api('render').camera().position, v = A.state(window.__c); return { cam: P.cameraMode(), cur: A.current() === window.__c, d: Math.hypot(c.x - v.x, c.z - v.z), h: c.y - v.y };
    }, { id, where });
    await p.waitForTimeout(400); await p.evaluate(() => { for (let i = 0; i < 3; i++) { window.__TC3D.stepOnly(2); window.__TC3D.render(); } });
    await p.screenshot({ path: path.join(out, `cab_${id}_${where}.jpg`), type: 'jpeg', quality: 82 }); ok(`${id} (${where}): יושבים בתא`, s.cur && s.cam === 'hood' && s.d < (id === 'plane_gulf' ? 15 : 8) && s.h > 0.8 && s.h < 5, JSON.stringify(s));
  }
  ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
} finally { await B.close(); }
finish();

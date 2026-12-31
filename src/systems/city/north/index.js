// הצפון בעיר (r8-north): המבנים הקבועים (build.js), פני האגם (water.js), והמשקפות של מצפה הרכס.
// מחוץ לצפון: האגם מוסתר לפי מרחק, והשאר באריחי העיר — אפס עלות בכיכר.
import { LAKE, LOOK } from '../../../shared/north.js';
import { WATER } from '../../../shared/north8.js';
import { inScene } from '../../../core/far_region.js';
import { isWater } from '../../../shared/terrain.js';

const LAKE_R = 1500; // מ' — מהמצפה ומהדרך רואים את האגם מרחוק

export async function withNorth(lm, { world, env, ctx }) {
  if (!lm || !world.north) return lm;
  const done = lm.done || (lm.done = new Set());
  const [{ northLate }, { createLake, createLake8 }, { createPeople }, { buildEdge }] = await Promise.all([import('./late.js'), import('./water.js'), import('./people.js'), import('./edge.js')]); // קובץ משלהם (vite.config.js: north-area)
  const stat = await northLate(env, ctx), lake = createLake(), lake8 = createLake8();
  env.extra.push(lake, lake8); done.add('north'); stat.edge = buildEdge(env, isWater);
  const folk = createPeople(stat.people, env), PC = [1745, -716, 2350, -480]; delete stat.people; env.extra.push(folk.group); let near = false, cheer = false, chT = 0;
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };

  // ---------- המשקפת: F — מביטים, חצים/WASD — מכוונים, F או E — מסיימים ----------
  let sc = null, added = false, wait = 0;
  // מה רואים: השם מופיע כשהמשקפת מכוונת אליו
  const poi = (id) => (world.poi || []).find((p) => p.id === id);
  const TARGETS = [['אגם הצפון', { x: LAKE.x, z: LAKE.z }], ['כפר האגם', poi('north_village')], ['חוות טורבו', poi('turbo_farm')], ['מגדל הרקיע', poi('sky_tower')], ['מגדלי התאומים', poi('twin_towers')], ['מבצר הצוק', poi('fortress')], ['ראלי היער', { x: 2300, z: -345 }]].filter((t) => t[1]);
  const facing = () => { let best = null, bd = 0.11; for (const [n, p] of TARGETS) { let d = Math.atan2(p.x - sc.x, -(p.z - sc.z)) - sc.yaw; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (d < bd) { bd = d; best = [n, Math.hypot(p.x - sc.x, p.z - sc.z)]; } } return best; };
  const hint = () => { const f = facing(), t = f ? `${f[0]} — ${f[1] < 950 ? Math.round(f[1] / 10) * 10 + ' מ׳' : (f[1] / 1000).toFixed(1) + ' ק״מ'}` : 'המשקפת'; if (t === sc.txt) return; sc.txt = t; call('ui', 'prompt', { keys: ['←', '→', '↑', '↓'], text: t, sub: 'F — לסיים' }); };
  function look(s) { if (sc) return; sc = { x: s.x + Math.sin(s.h) * 0.35, y: env.H(LOOK.x, LOOK.z) + 0.12 + 1.42, z: s.z - Math.cos(s.h) * 0.35, yaw0: s.h, yaw: s.h, pitch: -0.05, txt: '', t: 0 }; call('player', 'setControlEnabled', false); hint(); ctx.emit('north:scope', { on: true }); }
  function end() { if (!sc) return; sc = null; call('render', 'setCameraOverride', null); call('player', 'setControlEnabled', true); call('ui', 'prompt', null); ctx.emit('north:scope', { on: false }); }

  const ps = lm.step, pf = lm.frame;
  lm.step = function (dt) {
    if (ps) ps.call(lm, dt);
    if (near) { if ((chT -= dt) < 0) { chT = 1; cheer = (call('missions', 'active') || {}).id === 'race_north'; } folk.step(dt, ctx.clock.tod, cheer); }
    if (!added && (wait += dt) > 1) { wait = 0; if (ctx.api('ui') && ctx.api('ui').addPlace) { added = true; LOOK.scopes.forEach((s, i) => call('ui', 'addPlace', { id: 'north_scope' + i, name: 'משקפת', sub: 'להביט אל האגם והעיר', x: s.x, z: s.z, r: 1.7, when: () => !sc && call('player', 'mode') === 'foot', open: () => look(s) })); } }
    if (!sc) return;
    const I = ctx.input; sc.t += dt;
    sc.yaw = sc.yaw0 + Math.max(-1.25, Math.min(1.25, sc.yaw - sc.yaw0 + ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 0.5 * dt));
    sc.pitch = Math.max(-0.42, Math.min(0.2, sc.pitch + ((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0)) * 0.3 * dt));
    hint();
    if (sc.t > 0.3 && (I.pressed('action') || I.pressed('use'))) { I.consume('action'); I.consume('use'); end(); }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (pf) pf.call(lm, night, t, cam, ...rest);
    if (cam) lake.visible = Math.hypot(cam.x - LAKE.x, cam.z - LAKE.z) < LAKE_R && cam.z < 420;
    if (cam) lake8.visible = Math.hypot(cam.x - WATER.x, cam.z - WATER.z) < 700; // מוקף גבעות: מרחוק לא רואים אותו
    near = !!cam && cam.z < -200 && (Math.hypot(cam.x - PC[0], cam.z - PC[1]) < 330 || Math.hypot(cam.x - PC[2], cam.z - PC[3]) < 480); folk.group.visible = near; inScene(ctx, folk.group, near); inScene(ctx, lake, lake.visible); inScene(ctx, lake8, lake8.visible); if (near) folk.frame(night, t, cam);
    if (sc) { const c = Math.cos(sc.pitch); call('render', 'setCameraOverride', { x: sc.x, y: sc.y, z: sc.z, lx: sc.x + Math.sin(sc.yaw) * c * 10, ly: sc.y + Math.sin(sc.pitch) * 10, lz: sc.z - Math.cos(sc.yaw) * c * 10, fov: 17 }); }
  };
  lm.north = { info: () => ({ ...stat, lake: lake.visible, tris: lake.geometry.attributes.position.count / 3, scope: !!sc, people: folk.count() }), look: (i = 0) => look(LOOK.scopes[i]), end };
  return lm;
}

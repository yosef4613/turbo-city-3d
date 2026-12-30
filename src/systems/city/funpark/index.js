// פארק הטיילת (r8-park, מכונה 142): פארק שעשועים על מזח מעל הים, ליד גלגל הטיילת. המחבר — שורה אחת ב-city/index.js (withFunpark).
// הכול נבנה במסך הטעינה: ריצוף + מבנים (2 קריאות ציור), כל מה שזז (1) והאנשים (עד 2). רחוק מהפארק — רק המבנים, ושום דבר לא מתקדם.
// נסיעה: עומדים בתור ליד המתקן → F כרטיס → כשהמתקן פנוי עולים → המצלמה בתוך המתקן (עכבר / A D — להסתכל, C — מבט מבחוץ, F — לסיים) → יורדים בצד השני.
import * as THREE from 'three';
import { F, PARK } from './plan.js';
import { buildPark } from './build.js';
import { createMovers } from './movers.js';
import { createCrowd } from './crowd.js';
import { coasterRide, wheelRide } from './rides.js';
import { isShabbat } from '../../../shared/shabbat.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const OPEN = [9, 24]; // שעות
const VIS = { low: 900, medium: 1300, high: 2200 };

export function withFunpark(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const done = lm.done || new Set(); lm.done = done;
  const warn = (m) => { try { ctx.warn('הפארק: ' + m); } catch { /* */ } };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const wheel = lm.skytower && lm.skytower.wheel ? lm.skytower.wheel() : null;
  const center = new THREE.Vector3(838, 12, 1440), far = new THREE.Group(), near = new THREE.Group(); far.name = 'funpark'; near.name = 'funpark-live';
  let B = null;
  try { B = buildPark({ env, ctx, world, H: env.H }); } catch (e) { done.add('!funpark'); warn('הבנייה — ' + (e && e.stack)); return lm; }
  const M = createMovers(), crowd = createCrowd({ group: near }), rides = [];
  const kit = { M, crowd, env, ctx, call, api, B, wheel };
  const add = (f) => { try { const r = f(kit); if (r) rides.push(r); } catch (e) { warn('מתקן — ' + (e && e.stack)); } };
  add(coasterRide); if (wheel) add(wheelRide);

  const mk = (g, mat, name, shadow) => { const m = new THREE.Mesh(g.build(false, true), mat); m.name = name; m.matrixAutoUpdate = false; m.castShadow = shadow; m.receiveShadow = true; m.userData.tcShadowSet = true; far.add(m); return m; };
  const ground = mk(B.d, env.mats.ground, 'funpark-deck', false), walls = mk(B.g, env.mats.facade, 'funpark-walls', true);
  env.extra.push(far);
  near.add(M.finish(center, 190));
  env.lampLights = (env.lampLights || []).concat(B.lights);
  done.add('funpark');

  // ---------------- מצב ----------------
  const S = { mode: 'idle', ride: null, ticket: null, t: 0, tq: 0, yaw: 0, pitch: 0, out: false, tele: 0, ptxt: '', rides: 0, spent: 0, last: null, cam0: null, clock: 0, solid: false, dist: 1e9, added: false };
  const save = { rides: {} };
  const eye = {}, _p = {}, f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), fwd = new THREE.Vector3();
  const toast = (t, icon = 'pin', ms = 3200) => call('ui', 'toast', t, { kind: 'info', icon, ms });
  const prompt = (h) => { const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : ''; if (key === S.ptxt) return; S.ptxt = key; call('ui', 'prompt', h || null); };
  const tod = () => (ctx.clock ? ctx.clock.tod : 12), day = () => (ctx.clock && ctx.clock.day) || 1;
  const open = () => { const t = tod(); if (isShabbat(day(), t)) return 'הפארק סגור בשבת · שבת שלום'; return t >= OPEN[0] && t < OPEN[1] ? true : 'הפארק סגור עכשיו · פתוח 09:00–24:00'; };
  const camOver = (p) => call('render', 'setCameraOverride', p);
  // כמו ברכבל: F עכשיו של המשימה — לא קונים כרטיס באותה לחיצה
  const missionF = (p) => { const a = call('missions', 'active'); if (!a) return false; if (a.type === 'talk' || a.intro || a.quiet) return true; if (typeof a.objective !== 'string' || !/^F[  —-]/.test(a.objective)) return false; return !a.target || !Number.isFinite(a.target.x) || Math.hypot(a.target.x - p.x, a.target.z - p.z) < 25; };

  function buy(R) {
    const o = open(); if (o !== true) { toast(o, 'clock'); return false; }
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    const cost = R.free && R.free() ? 0 : R.price;
    if (cost && (call('economy', 'can', cost) === false || call('economy', 'spend', cost, 'funpark') === false)) { toast(`אין מספיק כסף — כרטיס עולה ₪${cost}`, 'coin'); return false; }
    S.ticket = { id: R.id, t: S.clock }; S.spent += cost; ctx.emit('funpark:ticket', { ride: R.id, price: cost }); return true;
  }
  function board(R) {
    S.mode = 'boarding'; S.ride = R; S.t = 0; S.ticket = null; S.yaw = S.pitch = 0; S.out = false; S.tele = 0;
    call('player', 'setControlEnabled', false); prompt(null);
    const c = call('render', 'camera'); if (c) { c.getWorldDirection(fwd); S.cam0 = { x: c.position.x, y: c.position.y, z: c.position.z, fx: fwd.x, fy: fwd.y, fz: fwd.z, fov: c.fov }; }
    R.begin(); ctx.emit('funpark:board', { ride: R.id });
  }
  function leave(why = 'done') {
    const R = S.ride; if (!R) return; const e = R.out; R.end(); S.mode = 'idle'; S.ride = null;
    call('player', 'teleport', e.x, e.z, e.h, e.y); call('player', 'setHidden', false); call('player', 'setControlEnabled', true); camOver(null); prompt(null);
    if (why === 'done') { S.rides++; save.rides[R.id] = (save.rides[R.id] || 0) + 1; }
    S.last = R.id; ctx.emit('funpark:done', { ride: R.id, why });
  }

  const pose = (R, k) => {
    R.eye(eye); f.set(eye.fx, eye.fy, eye.fz).normalize(); u.set(eye.ux, eye.uy, eye.uz); r.crossVectors(f, u).normalize(); u.crossVectors(r, f);
    if (S.out && R.side) { R.side(_p); const a = S.yaw + 0.8, d = R.far || 15; return { x: _p.x + Math.sin(a) * d, y: Math.max(F + 1.5, _p.y + 5), z: _p.z + Math.cos(a) * d, lx: _p.x, ly: _p.y, lz: _p.z, fov: 60 }; }
    if (S.yaw || S.pitch) { f.applyAxisAngle(u, -S.yaw); r.crossVectors(f, u).normalize(); f.applyAxisAngle(r, S.pitch); u.crossVectors(r, f); }
    if (eye.shake) { const t = S.clock * 31; eye.x += Math.sin(t) * eye.shake * 3; eye.y += Math.sin(t * 1.37 + 1) * eye.shake * 5; }
    let c = { x: eye.x, y: eye.y, z: eye.z, lx: eye.x + f.x * 20, ly: eye.y + f.y * 20, lz: eye.z + f.z * 20, fov: eye.fov, ux: u.x, uy: u.y, uz: u.z };
    if (k < 1 && S.cam0) { const a = S.cam0, m = smooth(k), g = (p, q) => p + (q - p) * m, fx = g(a.fx, f.x), fy = g(a.fy, f.y), fz = g(a.fz, f.z); c = { x: g(a.x, c.x), y: g(a.y, c.y), z: g(a.z, c.z), fov: g(a.fov, c.fov), ux: 0, uy: 1, uz: 0 }; c.lx = c.x + fx * 20; c.ly = c.y + fy * 20; c.lz = c.z + fz * 20; }
    return c;
  };

  function step(dt) {
    const p = call('player', 'position'); if (!p || !Number.isFinite(p.x)) return;
    S.dist = Math.max(0, Math.hypot(p.x - 838, p.z - 1440) - 70);
    if (!S.solid && B.solids) { const V = api('vehicles'); if (V && V.addStatic) { for (const q of B.solids) V.addStatic(q[0], q[1], q[2], q[3]); S.solid = true; } }
    if (wheel) wheel.own = S.dist < 480 && open() === true;
    if (S.dist > 520 && S.mode === 'idle') { if (S.ptxt) prompt(null); return; }
    S.clock += dt; const foot = call('player', 'mode') === 'foot', isOpen = open() === true;
    let zone = null;
    if (S.mode === 'idle' && foot && p.x < PARK.x1 + 8 && S.dist < 80) for (const R of rides) { if (R.on && !R.on()) continue; const z = R.zone; if (p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1) { zone = R; break; } }
    for (const R of rides) if (S.dist < R.near && (isOpen || R === S.ride)) R.step(dt, zone === R);
    crowd.step(dt, { x: p.x, z: p.z, on: foot && S.mode === 'idle' });
    if (S.mode === 'idle') idle(zone, p);
    else if (S.mode === 'boarding') { S.t += dt; if (S.t >= 1.2) { S.mode = 'riding'; S.t = 0; call('player', 'setHidden', true); if (S.ride.go) S.ride.go(); ctx.emit('funpark:riding', { ride: S.ride.id }); } }
    else if (S.mode === 'riding') riding(dt);
  }
  function idle(R, p) {
    if (S.ticket && (S.clock - S.ticket.t > 180)) S.ticket = null;
    if (!R || missionF(p)) { if (S.ptxt) prompt(null); return; }
    const o = open(); if (o !== true) { prompt({ keys: [], text: o }); return; }
    if (S.ticket && S.ticket.id === R.id) {
      if (R.ready()) { board(R); return; }
      const w = Math.max(1, Math.round(R.wait())); prompt({ keys: [], text: w > 3 ? `בתור · עולים בעוד ${w} שנ'` : 'בתור · עולים עכשיו', sub: R.what }); return;
    }
    const cost = R.free && R.free() ? 0 : R.price;
    prompt({ keys: ['F'], text: cost ? `${R.name} · כרטיס ₪${cost}` : `${R.name} · לעלות`, sub: R.hint });
    if (ctx.input.pressed('action')) buy(R);
  }
  function riding(dt) {
    const R = S.ride, inp = ctx.input; S.t += dt;
    if (!R.drive) { S.yaw = clamp(S.yaw + ((inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0)) * 1.8 * dt, -2.8, 2.8); S.pitch = clamp(S.pitch + ((inp.down('up') ? 1 : 0) - (inp.down('down') ? 1 : 0)) * 1.1 * dt, -0.9, 0.9); }
    else R.drive(inp, dt);
    if (inp.pressed('camera')) { S.out = !S.out; S.yaw = S.pitch = 0; }
    R.eye(eye); if ((S.tele -= dt) <= 0) { S.tele = 0.25; call('player', 'teleport', clamp(eye.x, PARK.x0 - 40, PARK.x1), eye.z, Math.atan2(eye.fx, -eye.fz)); }
    if (S.t > 2.5) prompt({ keys: ['F'], text: 'לסיים ולרדת', sub: R.keys || 'עכבר או A / D — להסתכל · C — מבט מבחוץ' });
    if (R.done()) leave(); else if (S.t > 2.5 && inp.pressed('action')) leave('early'); else if (S.t > 400) leave('timeout');
  }

  // ---------------- פריים ----------------
  const f0 = lm.frame, s0 = lm.step; let shown = true, q = 'low', tick = 0;
  lm.step = function (dt) { if (s0) s0.call(lm, dt); try { step(dt); } catch (e) { warn('צעד — ' + (e && e.stack)); if (S.mode !== 'idle') leave('error'); } };
  lm.frame = function (night, t, cam, ...rest) {
    if (f0) f0.call(lm, night, t, cam, ...rest);
    if (!S.added) { S.added = true; call('render', 'add', near); }
    if (!cam) return;
    if (tick++ % 20 === 0) q = call('render', 'quality') || q;
    const d = Math.max(0, Math.hypot(cam.x - center.x, cam.z - center.z) - 75), vis = d < (VIS[q] || VIS.low), mv = d < 520 && call('player', 'mode') !== undefined;
    if (vis !== shown) { shown = vis; far.visible = vis; }
    const mesh = M.mesh(); mesh.visible = mv && d < 520;
    if (S.mode === 'riding' || S.mode === 'boarding') {
      const m = ctx.input.mouse ? ctx.input.mouse() : null; if (m && (m.locked || m.buttons)) { S.yaw = clamp(S.yaw + m.dx * 0.0022, -2.8, 2.8); S.pitch = clamp(S.pitch - m.dy * 0.0018, -0.9, 0.9); }
    }
    if (mesh.visible) { for (const R of rides) if (d < R.near) R.draw(night, S.clock); M.flush(); }
    if (S.mode === 'boarding' && !S.ride.boardEye) camOver(pose(S.ride, 0.0001 + S.t / 1.2)); else if (S.mode === 'riding') camOver(pose(S.ride, 1));
    if (d < 200) { const c = call('render', 'camera'); if (c) { c.getWorldDirection(fwd); crowd.frame(night, S.clock, S.mode === 'idle' ? cam : { x: eye.x, y: eye.y, z: eye.z }, S.mode === 'idle' ? fwd : { x: 0, y: 0, z: 0 }, open() !== true ? 0.12 : q === 'low' ? 0.75 : 1); } } else crowd.frame(night, 0, { x: 1e5, y: 0, z: 1e5 }, fwd);
  };

  const A = {
    riding: () => S.mode !== 'idle', abort: (why = 'abort') => { if (S.mode !== 'idle') leave(why); S.ticket = null; prompt(null); },
    state: () => ({ mode: S.mode, ride: S.ride && S.ride.id, ticket: S.ticket && S.ticket.id, rides: S.rides, spent: S.spent, done: { ...save.rides }, last: S.last, open: open(), dist: S.dist, stat: B.stat, people: crowd.stats(), tris: { walls: walls.geometry.attributes.position.count / 3, deck: ground.geometry.attributes.position.count / 3, movers: M.tris() }, bones: M.count() }),
    rides: () => rides.map((R) => ({ id: R.id, name: R.name, price: R.price, at: R.at, out: R.out, ready: R.ready(), info: R.info ? R.info() : null })),
    ride: (id) => rides.find((R) => R.id === id) || null, buy: (id) => buy(rides.find((R) => R.id === id)), look: (y, p) => { S.yaw = y; S.pitch = p || 0; }, outside: (on) => { S.out = !!on; },
    meshes: () => ({ walls, ground, movers: M.mesh(), near, far }), park: PARK, F,
  };
  try { ctx.on('core:loaded', () => A.abort('loaded')); } catch { /* */ }
  lm.funpark = A;
  return lm;
}

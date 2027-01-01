// פארק הטיילת (r8-park, מכונה 142): פארק שעשועים על מזח מעל הים, ליד גלגל הטיילת. המחבר — שורה אחת ב-city/index.js (withFunpark).
// ריצוף + מבנים (2 קריאות ציור) נבנים במסך הטעינה ונראים מרחוק; כל מה שזז (1) נבנה כשמתקרבים (core/far_region.js), והאנשים (עד 2).
// רחוק מהפארק — רק המבנים, ושום דבר לא מתקדם.
// נסיעה: עומדים בתור ליד המתקן → F כרטיס → כשהמתקן פנוי עולים → המצלמה בתוך המתקן (עכבר / A D — להסתכל, C — מבט מבחוץ, F — לסיים) → יורדים בצד השני.
import * as THREE from 'three';
import { F, PARK, PHOTO_SPOTS } from './plan.js';
import { buildPark } from './build.js';
import { createMovers, moverMaterial } from './movers.js';
import { createCrowd } from './crowd.js';
import { coasterRide, wheelRide } from './rides.js';
import { carouselRide, shipRide, bumperRide, flumeRide, trainRide, chairsRide, towerRide } from './rides2.js';
import { buildGrounds } from './grounds.js';
import { createGames, GAMES, TURN } from './games.js';
import { createManage } from './manage.js';
import { createFx } from './fx.js';
import { leanWalls } from './lean.js';
import { makeSong } from '../../audio/lib/songs.js';
import { belongings } from '../../../shared/belongings.js';
import { createRegion, inScene } from '../../../core/far_region.js';
import { warmSteps } from '../../../core/interior_loader.js';
import { isShabbat } from '../../../shared/shabbat.js';
import { GRID } from '../../../shared/grid.js';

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
  const M = createMovers(), crowd = createCrowd({ group: near, movers: M }), rides = [], own = { park: false, chairs: false, tower: false, show: false }; // own — מה השחקן קנה
  const kit = { M, crowd, env, ctx, call, api, world, B, wheel, owned: (k) => own[k] };
  const add = (f) => { try { const r = f(kit); if (r) rides.push(r); } catch (e) { warn('מתקן — ' + (e && e.stack)); } };
  for (const R of [coasterRide, wheel && wheelRide, carouselRide, shipRide, bumperRide, flumeRide, trainRide, chairsRide, towerRide]) if (R) add(R);
  try { buildGrounds({ B, H: env.H, crowd }); } catch (e) { warn('הדק — ' + (e && e.stack)); }

  const save = { rides: {}, free: 0, kept: 0 }, S0 = { ptxt: '' };
  const toast = (t, icon = 'pin', ms = 3200) => call('ui', 'toast', t, { kind: 'info', icon, ms });
  const prompt = (h) => { const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : ''; if (key === S0.ptxt) return; S0.ptxt = key; call('ui', 'prompt', h || null); };
  const games = createGames({ M, call, prompt, toast, ctx }), manage = createManage({ ctx, call, toast, own, save, rides }), fx = createFx({ M, call });

  const mk = (g, mat, name, shadow) => { const m = new THREE.Mesh(g.build(false, true), mat); m.name = name; m.matrixAutoUpdate = false; m.castShadow = shadow; m.receiveShadow = true; m.userData.tcShadowSet = true; far.add(m); return m; };
  const ground = mk(B.d, env.mats.ground, 'funpark-deck', false), walls = mk(B.g, env.mats.facade, 'funpark-walls', true);
  { // החלקים הנעים והאנשים נבנים כשמתקרבים; השיידרים שלהם — במסך הטעינה, דרך קבוצה מוסתרת (בלי עצירה בנסיעה לטיילת)
    const g = new THREE.PlaneGeometry(0.1, 0.1), w = new THREE.Group(); w.name = 'funpark-warm'; w.visible = false;
    w.add(new THREE.Mesh(g, moverMaterial(M.tex)), new THREE.InstancedMesh(g, crowd.mesh.material, 1)); for (const o of w.children) { o.castShadow = o.receiveShadow = false; o.userData.tcShadowSet = true; o.userData.shadow = false; } far.add(w);
  }
  leanWalls(walls); env.extra.push(far);
  { const R = api('render'); for (const m of [ground, walls]) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox(); if (ctx.sync && R && R.keepGeometry) R.keepGeometry(g); } B.g = B.d = B.tools = null; } // אחרי ההעלאה לכרטיס — לא נחוץ בזיכרון
  const region = createRegion(ctx, {
    id: 'funpark', gap: (x, z) => Math.max(0, Math.hypot(x - center.x, z - center.z) - 75), near: 960, show: 520, awake: [530, 560],
    *build() { yield* M.build(center, 190, 'capsule'); const m = M.mesh(), R = api('render'); if (R && R.keepGeometry) R.keepGeometry(m.geometry); yield; if (!ctx.sync) { yield* warmSteps(ctx, m); yield* warmSteps(ctx, crowd.mesh); } }, done: () => { near.add(M.mesh()); if (S.added) call('render', 'add', near); },
  });
  // המבנים נבנים בטעינה (התנגשות, דקים, שלטים), אבל הרשת שלהם (10 מ"ב) מחכה מכווצת עד שמתקרבים לטווח שבו רואים אותם
  let wallsOn = true, wallsBack = null; const visR = () => VIS[call('render', 'quality')] || VIS.low;
  const wallsR = createRegion(ctx, {
    id: 'funpark-walls', gap: region.at, get near() { return wallsBack ? visR() + 160 : -1; }, get show() { return visR(); }, awake: [0, 0],
    *build() { if (!wallsBack) return; yield wallsBack(); yield* warmSteps(ctx, walls); }, done: () => { wallsOn = true; },
  });
  const stash = () => { const R = api('render'); if (ctx.sync || !R || !R.stashGeometry || walls.geometry.attributes.position.array.length === 0) return; wallsBack = R.stashGeometry(walls.geometry); if (wallsBack) { wallsOn = false; walls.visible = false; } };
  env.lampLights = (env.lampLights || []).concat(B.lights);
  done.add('funpark');

  // ---------------- מצב ----------------
  const S = { mode: 'idle', ride: null, ticket: null, t: 0, tq: 0, yaw: 0, pitch: 0, out: false, tele: 0, rides: 0, spent: 0, last: null, cam0: null, clock: 0, solid: false, eat: 0, game: null, dist: 1e9, added: false, slow: false, acc: 0, keyed: false, snap: false, late: 0 };
  const eye = {}, _p = {}, f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), fwd = new THREE.Vector3();
  const tod = () => (ctx.clock ? ctx.clock.tod : 12), day = () => (ctx.clock && ctx.clock.day) || 1;
  const open = () => { const t = tod(); if (isShabbat(day(), t)) return 'הפארק סגור בשבת · שבת שלום'; return t >= OPEN[0] && t < OPEN[1] ? true : 'הפארק סגור עכשיו · פתוח 09:00–24:00'; };
  const camOver = (p) => call('render', 'setCameraOverride', p);
  // כמו ברכבל: F עכשיו של המשימה — לא קונים כרטיס באותה לחיצה
  const missionF = (p) => { const a = call('missions', 'active'); if (!a) return false; if (a.type === 'talk' || a.intro || a.quiet) return true; if (typeof a.objective !== 'string' || !/^F[  —-]/.test(a.objective)) return false; return !a.target || !Number.isFinite(a.target.x) || Math.hypot(a.target.x - p.x, a.target.z - p.z) < 25; };

  const priceOf = (R) => (manage.band() || save.free > 0 ? 0 : R.price);
  function buy(R, extra = 0) {
    const o = open(); if (o !== true) { toast(o, 'clock'); return false; }
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    const cost = extra || priceOf(R), coupon = !cost && !manage.band();
    if (cost && (call('economy', 'can', cost) === false || call('economy', 'spend', cost, 'funpark') === false)) { toast(`אין מספיק כסף — כרטיס עולה ₪${cost}`, 'coin'); return false; }
    if (coupon) save.free--; S.ticket = { id: R.id, t: S.clock }; S.spent += cost; ctx.emit('funpark:ticket', { ride: R.id, price: cost }); return true;
  }
  function board(R) {
    S.mode = 'boarding'; S.ride = R; S.t = 0; S.ticket = null; S.yaw = S.pitch = 0; S.out = false; S.tele = 0; S.skip = false; S.saw = '';
    call('player', 'setControlEnabled', false); prompt(null);
    const c = call('render', 'camera'); if (c) { c.getWorldDirection(fwd); S.cam0 = { x: c.position.x, y: c.position.y, z: c.position.z, fx: fwd.x, fy: fwd.y, fz: fwd.z, fov: c.fov }; }
    R.begin(); ctx.emit('funpark:board', { ride: R.id });
  }
  function play(id) {
    if (!manage.pay(TURN, 'funpark')) return false; S.mode = 'game'; S.t = 0; S.game = id; S.cam0 = null; games.start(id); call('player', 'setControlEnabled', false); call('player', 'setHidden', true); return true;
  }
  function endGame() { const o = games.out(S.game); games.abort(); S.mode = 'idle'; S.game = null; call('player', 'teleport', o.x, o.z, o.h, F); call('player', 'setHidden', false); call('player', 'setControlEnabled', true); camOver(null); prompt(null); }
  function leave(why = 'done') {
    if (S.mode === 'game') { endGame(); return; }
    const R = S.ride; if (!R) return; const e = R.out; R.end(); S.mode = 'idle'; S.ride = null;
    call('player', 'teleport', e.x, e.z, e.h, e.y); call('player', 'setHidden', false); call('player', 'setControlEnabled', true); camOver(null); prompt(null);
    if (why === 'done') { if (R.doneText) toast(R.doneText(), 'pin', 2600); S.rides++; save.rides[R.id] = (save.rides[R.id] || 0) + 1; }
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

  // המוזיקה של הפארק: המלחין של המשחק (סגנון "שמחה", כלי נגינה בלבד), שיר אחרי שיר, רק כשבתוך הפארק ברגל; דועכת כשמתרחקים
  const mus = { h: null, t: 0, seed: 77, acc: 0 }, LEN = 84;
  function music(dt) {
    if ((mus.acc += dt) < 0.4) return; const q = mus.acc; mus.acc = 0; mus.t -= q; const on = open() === true && S.dist < 70;
    if (mus.h && (!on || mus.t <= 0)) { call('audio', 'stopMusic', mus.h); mus.h = null; }
    if (!mus.h && on && S.dist < 12 && (S.mode !== 'idle' || call('player', 'mode') === 'foot') && call('audio', 'ctxState') === 'running') { mus.seed = (mus.seed * 1103515245 + 12345) >>> 0; mus.h = call('audio', 'placeMusic', 'funpark', { spec: makeSong('simcha', mus.seed, LEN), volume: 0 }) || null; mus.t = LEN; }
    if (mus.h) call('audio', 'musicVolume', mus.h, 0.42 * (1 - smooth(S.dist / 70)));
  }

  const KEY = 0.25, TH = [0, 0, 0, 0], fast = () => { S.slow = false; S.late = 0; S.acc = 0; S.keyed = false; if (wheel) wheel.show = undefined; };
  function step(dt) {
    // מחוץ לשער ולא במתקן: המתקנים מחושבים כל KEY שניות, ו-movers.blend מחליק ביניהם. המראה מאחר ב-KEY עד 2·KEY; כשנכנסים, המתקנים מחכים עד שהמראה מדביק, ורק אז עוברים לקצב מלא
    if (S.slow) { if (S.mode === 'idle' && !S.ticket) { S.acc += dt; if (S.acc < KEY) return; dt = KEY; S.acc = Math.min(S.acc - KEY, KEY); S.keyed = true; } else fast(); }
    if (!region.awake && S.solid && S.mode === 'idle') { S.dist = Math.max(521, region.gap); if (S.live) { S.live = false; if (S0.ptxt) prompt(null); if (wheel) wheel.own = false; mus.acc = 1; music(0); } return; } S.live = true;
    const p = call('player', 'position'); if (!p || !Number.isFinite(p.x)) return;
    const out = S.mode === 'idle' && !S.ticket && (p.x > PARK.x1 + 4 || p.x < PARK.x0 - 6 || p.z > PARK.z1 + 6 || p.z < 1300) && !fx.on();
    if (out !== S.slow) { if (out) { S.slow = true; S.acc = 0; S.keyed = S.snap = true; S.late = 0; } else if (S.mode !== 'idle' || S.ticket) fast(); else S.late = (S.late || 0) + 1; } else S.late = 0; // late — כמה תנוחות כבר חיכינו בכניסה
    let rd = dt; if (S.late > 1) { fast(); rd = 1 / 60; } // המראה הדביק את המתקנים: מכאן קצב מלא, בלי לדלג על הזמן שחיכו
    S.dist = Math.max(0, Math.hypot(p.x - 838, p.z - 1440) - 70);
    if (!S.solid && B.solids) { const V = api('vehicles'); if (V && V.addStatic) { for (const q of B.solids) V.addStatic(q[0], q[1], q[2], q[3]); S.solid = true; } }
    const isOpen = open() === true; if (wheel) wheel.own = S.dist < 480 && isOpen; music(dt);
    if (S.dist > 520 && S.mode === 'idle') { if (S0.ptxt) prompt(null); return; }
    S.clock += dt; const foot = call('player', 'mode') === 'foot';
    let zone = null;
    if (S.mode === 'idle' && foot && p.x < PARK.x1 + 8 && S.dist < 80) for (const R of rides) { if (R.on && !R.on()) continue; const z = R.zone; if (p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1) { zone = R; break; } }
    const who = { x: p.x, z: p.z, on: foot && S.mode === 'idle', slow: S.slow };
    if (!S.late) for (const R of rides) if (S.dist < R.near && (isOpen || R === S.ride)) { if (R.queued) R.queued(!!(S.ticket && S.ticket.id === R.id) || (S.mode !== 'idle' && S.ride === R)); const h = zone === R || !!(S.ticket && S.ticket.id === R.id); R.step(h && R !== S.ride && !R.ready() ? rd * (R.rush || 5) : rd, h, who); } // עומדים בתור — הסיבוב הנוכחי נגמר מהר יותר
    if (S.slow && wheel && !S.snap) { TH.shift(); TH.push(wheel.th); }
    if (S.dist < 230) crowd.step(dt, who); // מצוירים רק עד 200 מ'
    if (S.mode !== 'game') games.step(dt, ctx.input, save);
    fx.step(dt); if (own.show && isOpen && tod() >= 21 && tod() < 21.4 && S.shown !== day() && S.dist < 250) { S.shown = day(); fx.show(40); toast('מופע הזיקוקים של פארק הטיילת — להביט אל הים', 'pin', 4000); } // נשאר אחרי ערב הפתיחה
    if (S.eat > 0 && (S.eat -= dt) <= 0) call('player', 'setAction', null);
    if (S.mode === 'game') { S.t += dt; if (games.step(dt, ctx.input, save)) endGame(); else if (S.t > 1 && ctx.input.pressed('use')) endGame(); }
    else if (S.mode === 'idle') { if (!S.slow) idle(zone, p); else if (S0.ptxt) prompt(null); } // מחוץ לשער אין על מה ללחוץ
    else if (S.mode === 'boarding') { S.t += dt; if (S.t >= 1.2) { S.mode = 'riding'; S.t = 0; call('player', 'setHidden', true); if (S.ride.go) S.ride.go(); ctx.emit('funpark:riding', { ride: S.ride.id }); } }
    else if (S.mode === 'riding') riding(dt);
  }
  function idle(R, p) {
    if (S.ticket && (S.clock - S.ticket.t > 180)) S.ticket = null;
    if (R && !(S.ticket && S.ticket.id === R.id) && missionF(p)) { if (S0.ptxt) prompt(null); return; }
    if (!R) { // הקופה, דוכני האוכל ודוכני המשחק
      const m = !manage.isOpen() && S.dist < 60 && call('player', 'mode') === 'foot' ? manage.near(p) : null, g = !m && S.dist < 60 && call('player', 'mode') === 'foot' ? games.near(p) : null;
      if ((!m && !g) || missionF(p)) { if (S0.ptxt) prompt(null); return; }
      const o2 = open(); if (o2 !== true) { prompt({ keys: [], text: o2 }); return; }
      if (m) { prompt({ keys: ['F'], text: m.text, sub: m.sub }); if (ctx.input.pressed('action')) { prompt(null); m.open(); } return; }
      prompt({ keys: ['F'], text: `${g.name} · תור ₪${TURN}`, sub: games.offer(g.id) }); if (ctx.input.pressed('action')) play(g.id); return;
    }
    const o = open(); if (o !== true) { prompt({ keys: [], text: o }); return; }
    if (S.ticket && S.ticket.id === R.id) {
      if (R.ready()) { board(R); return; }
      if (R.stuck && R.stuck()) { prompt({ keys: [], text: 'הרכבת נתקעה בעלייה', sub: 'מחכים שיתקנו אותה' }); return; }
      if (R.waitText) { prompt({ keys: [], text: R.waitText(), sub: 'ממתינים על הרציף' }); return; }
      const w = Math.max(1, Math.round(R.wait() / (R.rush || 5))); prompt({ keys: [], text: w > 3 ? `בתור · עולים בעוד ${w} שנ'` : 'בתור · עולים עכשיו', sub: R.what }); return;
    }
    if (R.stuck && R.stuck()) { prompt({ keys: [], text: 'הרכבת נתקעה בעלייה', sub: 'מנשה מהפארק מחפש מי שיעזור' }); return; }
    const cost = priceOf(R);
    prompt({ keys: ['F'], text: cost ? `${R.name} · כרטיס ₪${cost}` : `${R.name} · לעלות`, sub: R.hint });
    if (ctx.input.pressed('action')) { if (R.gold && cost) { prompt(null); manage.cabins(R, (g) => { R.special(g); return buy(R, g ? R.gold : 0); }); } else buy(R); }
  }
  const storyF = () => { const a = call('missions', 'active'); return !!a && (/^F[  —-]/.test(a.objective || '') || !!a.intro); };
  const turnTo = (R, y) => (R.free360 ? y : clamp(y, -2.8, 2.8)); // בגלגל — לכל הכיוונים
  function riding(dt) {
    const R = S.ride, inp = ctx.input; S.t += dt;
    if (!R.drive) { S.yaw = turnTo(R, S.yaw + ((inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0)) * 1.8 * dt); S.pitch = clamp(S.pitch + ((inp.down('up') ? 1 : 0) - (inp.down('down') ? 1 : 0)) * 1.1 * dt, -0.9, 0.9); }
    else R.drive(inp, dt);
    if (inp.pressed('camera')) { S.out = !S.out; S.yaw = S.pitch = 0; }
    R.eye(eye); if ((S.tele -= dt) <= 0) { S.tele = 0.25; call('player', 'teleport', clamp(eye.x, PARK.x0 - 40, PARK.x1), eye.z, Math.atan2(eye.fx, -eye.fz)); }
    if (R.use && inp.pressed('use')) { R.use(); S.yaw = S.pitch = 0; }
    if (R.looking && (S.lookT = (S.lookT || 0) - dt) <= 0) { S.lookT = 0.4; const y = Math.atan2(eye.fz, eye.fx) + S.yaw; S.saw = R.looking(eye.x, eye.z, Math.cos(y), Math.sin(y)); }
    // ההנחיה הגדולה מסתירה את הנוף: כמה שניות, ושוב כשרואים משהו חדש. המקשים עצמם נשארים בשורה הקבועה (keys)
    if (S.saw !== S.sawWas) { S.sawWas = S.saw; if (S.saw) S.tip = S.t; } if (S.t < 1) S.tip = 0; const tip = S.t < 9 || S.t - (S.tip || 0) < 4;
    if (S.t > 2.5 && !tip) prompt(null); else if (R.looking && S.t > 2.5) prompt({ keys: ['F'], text: S.skip ? 'לרדת עכשיו' : 'לדלג לסוף הסיבוב', sub: (S.saw ? `רואים: ${S.saw} · ` : '') + R.keys });
    else if (S.t > 2.5) prompt({ keys: ['F'], text: 'לסיים ולרדת', sub: R.keys || 'עכבר או A / D — להסתכל · C — מבט מבחוץ' });
    if (R.done()) leave(); else if (S.t > 2.5 && inp.pressed('action') && !storyF()) { if (!S.skip && R.skip && R.skip()) S.skip = true; else leave('early'); } else if (S.t > 400) leave('timeout');
  }

  // ---------------- פריים ----------------
  const f0 = lm.frame, s0 = lm.step; let shown = true, q = 'low', tick = 0;
  const ball = new THREE.Sphere(new THREE.Vector3(845, 30, 1448), 95), fru = new THREE.Frustum(), pm = new THREE.Matrix4();
  // האם הכדור שסביב הפארק והגלגל בתמונה: חרוט במקום שש דופן, עם 12 מעלות רווח (המצלמה כאן היא של הפריים הקודם)
  let eyeCam = null, cone = { f: 0, a: 0, h: 0 };
  const sees = (c) => {
    if (!c) return true; if (cone.f !== c.fov || cone.a !== c.aspect) cone = { f: c.fov, a: c.aspect, h: Math.atan(Math.tan((c.fov * Math.PI) / 360) * Math.hypot(1, c.aspect)) + 0.21 };
    const e = c.matrixWorld.elements, x = ball.center.x - e[12], y = ball.center.y - e[13], z = ball.center.z - e[14], D = Math.sqrt(x * x + y * y + z * z); if (D <= ball.radius) return true;
    const w = cone.h + Math.asin(ball.radius / D); return w >= Math.PI || -(x * e[8] + y * e[9] + z * e[10]) >= D * Math.cos(w);
  };
  lm.step = function (dt) { if (s0) s0.call(lm, dt); const c0 = A.clock ? performance.now() : 0; try { step(dt); } catch (e) { warn('צעד — ' + (e && e.stack)); if (S.mode !== 'idle') leave('error'); } if (c0 && A.clock) { A.clock.step += performance.now() - c0; A.clock.steps++; } };
  lm.frame = function (night, t, cam, ...rest) {
    if (S.slow && wheel) wheel.show = curve(TH, S.acc / KEY); // הגלגל זז חלק בכל פריים, יחד עם התאים
    if (f0) f0.call(lm, night, t, cam, ...rest);
    const c0 = A.clock ? performance.now() : 0; frame(GRID.on() ? night * GRID.level(GRID.sectorAt(PARK.gate.x, PARK.gate.z)) : night, t, cam); if (c0 && A.clock) { A.clock.frame += performance.now() - c0; A.clock.frames++; }
  };
  const ahead = () => { const who = { x: 0, z: 0, on: false, slow: true }; if (open() === true) for (const R of rides) if (S.dist < R.near) R.step(KEY, false, who); };
  const draws = (night, d) => { for (const R of rides) if (d < R.near) R.draw(night, S.clock, d, S.slow); if (d < 200) games.draw(); fx.draw(); S.capNear = !!(wheel && wheel.near); M.trim(!(wheel && wheel.near)); };
  const curve = (q, u) => { const v = 1 - u, a = -0.5 * u * v * v, d = -0.5 * v * u * u, b = 1 + u * u * (1.5 * u - 2.5); return a * q[0] + b * q[1] + (1 - a - b - d) * q[2] + d * q[3]; };
  const wheelR = rides.find((R) => R.id === 'wheel'), glide = (night, k) => { M.blend(S.acc / KEY, k !== 1); if (k !== 0 && wheelR && wheel.lights) M.direct(() => wheelR.lamps(night, S.clock + S.acc, wheel.show ?? wheel.th)); };
  const people = (night, cam) => {
    if (!eyeCam) return; const idle = S.mode === 'idle', e = eyeCam.matrixWorld.elements; if (idle) fwd.set(-e[8], -e[9], -e[10]); else fwd.set(0, 0, 0);
    if (tick % 20 === 2 || S.share == null) S.share = open() !== true ? 0.12 : q === 'low' ? 0.62 : 1; crowd.frame(night, S.clock + (S.slow ? S.acc : 0), S.clock, idle ? cam : eye, fwd, S.share, S.slow);
  };
  function frame(night, t, cam) {
    if (S.slow && S.lit && !S.keyed && !S.snap && cam && (tick & 7)) { tick++; glide(night, tick & 1); if (S.folk) people(night, cam); return; } // בין צעד לצעד: רק ההחלקה (הנורות של הגלגל ומה שזז לאט — לסירוגין). אם הפארק עוד בתמונה — בודקים כל פריים שמיני
    if (!S.added) { S.added = true; call('render', 'add', near); }
    if (!cam) return;
    if (tick++ % 20 === 0) q = call('render', 'quality') || q;
    const d = Math.max(0, Math.hypot(cam.x - center.x, cam.z - center.z) - 75), vis = d < (VIS[q] || VIS.low), mv = d < 520;
    if (walls.visible !== wallsOn) walls.visible = wallsOn;
    if (vis !== shown) { shown = vis; far.visible = vis; }
    if (!region.awake && S.mode === 'idle') { if (!S.away) { S.away = true; if (M.mesh()) M.mesh().visible = false; if (wheel) { wheel.near = false; wheel.lights = false; } crowd.off(); } inScene(ctx, near, false); return; } S.away = false; inScene(ctx, near, true);
    // מחוץ לתמונה (כדור סביב כל הפארק והגלגל): החלקים הנעים והאנשים לא מחושבים ולא נשלחים לכרטיס
    if (!eyeCam || tick % 20 === 1) eyeCam = call('render', 'camera') || eyeCam; const inView = S.mode !== 'idle' || d < 25 || sees(eyeCam);
    const mesh = M.mesh(), on = !!mesh && mv && d < 520 && inView; if (mesh) mesh.visible = on; if (wheel && !(on && d < 500)) { wheel.near = false; wheel.lights = false; }
    if (S.mode === 'riding' || S.mode === 'boarding') { // מצלמת הטלפון פתוחה — היא מזיזה את המבט
      const m = ctx.input.mouse ? ctx.input.mouse() : null; if (m && (m.locked || m.buttons) && !(ctx.engine && ctx.engine.phoneCam)) { S.yaw = turnTo(S.ride || {}, S.yaw + m.dx * 0.0022); S.pitch = clamp(S.pitch - m.dy * 0.0018, -0.9, 0.9); }
    }
    if (S.slow) {
      // התחלה (יצאנו מהשער, או שהרשת נבנתה): מחשבים שתי תנוחות קדימה, והמראה ממשיך מהמקום שבו היה — בלי קפיאה ובלי קפיצה
      if (!mesh || !mv) S.snap = true;
      else if (S.snap) { draws(night, d); M.key(true); TH.fill(wheel ? wheel.th : 0); for (let i = 0; i < 2; i++) { ahead(); draws(night, d); M.key(); TH.shift(); TH.push(wheel ? wheel.th : 0); } M.lead(); TH[0] = 2 * TH[1] - TH[2]; S.acc = 0; S.snap = S.keyed = false; }
      else if (S.keyed) { draws(night, d); M.key(); S.keyed = false; } // גם כשהפארק מאחורי הגב (4 בשנייה), כדי שלא יקפא כשפונים אליו
      if (on) { if (wheel) { wheel.near = S.capNear; wheel.lights = true; } glide(night); } else if (wheel) wheel.near = wheel.lights = false;
    } else if (on) { draws(night, d); M.flush(); }
    if (S.mode === 'boarding' && !S.ride.boardEye) camOver(pose(S.ride, 0.0001 + S.t / 1.2)); else if (S.mode === 'riding') camOver(pose(S.ride, 1)); else if (S.mode === 'game') { games.eye(eye); camOver({ x: eye.x, y: eye.y, z: eye.z, lx: eye.x + eye.fx * 10, ly: eye.y + eye.fy * 10, lz: eye.z + eye.fz * 10, fov: eye.fov }); }
    S.lit = on; S.folk = on && d < 200; if (S.folk) people(night, cam); else crowd.off();
  }

  /** למצלמת הטלפון (מכונה 131): המתקנים שעומדים עכשיו עד r מ' מהנקודה. y — התחתית, h ו-w — גובה ורוחב. רכבות וסירה — איפה שהן כרגע */
  const SHOTS = { wheel: [66, 64], coaster: [2.4, 11, 1], carousel: [9, 15], ship: [11, 15], bumper: [6, 25], flume: [2, 4, 1], train: [3, 9, 1], chairs: [12, 17], tower: [42, 5] }, _s = new THREE.Vector3();
  function photoList(x, z, rad) {
    const o = [];
    for (const R of rides) {
      const q = SHOTS[R.id], c = PARK[R.id]; if (!q || (R.on && !R.on())) continue;
      if (q[2]) R.side(_s); else _s.set(c.x, R.id === 'wheel' ? F + 4 : F, c.z);
      if (Math.hypot(_s.x - x, _s.z - z) <= rad) o.push({ kind: 'park_' + R.id, x: _s.x, y: _s.y, z: _s.z, h: q[0], w: q[1], name: R.name });
    }
    return o;
  }

  const A = {
    clock: null, // בדיקות (tests/perf/funpark_tick.mjs): { step, steps, frame, frames } — כמה זמן לוקח הפארק עצמו
    riding: () => S.mode !== 'idle',
    /** השורה הקבועה בזמן נסיעה (ui/help) */ keys: () => (S.mode !== 'riding' ? [] : [['F', S.ride.looking && !S.skip ? 'לדלג לסוף הסיבוב' : 'לסיים ולרדת', true], ...(S.ride.drive ? [['W A S D', 'נהיגה']] : [['A D', 'להסתכל מסביב']]), ['C', S.out ? 'מבט מבפנים' : 'מבט מבחוץ'], ...(S.ride.use ? [['E', 'להחליף מקום']] : [])]), abort: (why = 'abort') => { if (S.mode !== 'idle') leave(why); S.ticket = null; prompt(null); },
    wheelShown: () => (wheel ? wheel.show ?? wheel.th : null), wheelY: () => (wheel ? wheel.y : 0),
    state: () => ({ slow: S.slow, mode: S.mode, ride: S.ride && S.ride.id, ticket: S.ticket && S.ticket.id, rides: S.rides, spent: S.spent, done: { ...save.rides }, own: { ...own }, free: save.free, peak: !!save.peak, till: manage.till(), game: S.game || null, last: S.last, open: open(), dist: S.dist, stat: B.stat, people: crowd.stats(), tris: { shadow: walls.userData.shadowTris, walls: walls.geometry.attributes.position.count / 3, deck: ground.geometry.attributes.position.count / 3, movers: M.tris() }, bones: M.count() }),
    rides: () => rides.map((R) => ({ id: R.id, name: R.name, price: R.price, at: R.at, out: R.out, ready: R.ready(), info: R.info ? R.info() : null })),
    ride: (id) => rides.find((R) => R.id === id) || null, buy: (id, extra) => buy(rides.find((R) => R.id === id), extra), look: (y, p) => { S.yaw = y; S.pitch = p || 0; }, outside: (on) => { S.out = !!on; },
    fx, /** למשימות: 'stall' / 'release' — רכבת ההרים נתקעת בעלייה וממשיכה · 'nightly' — מופע קבוע ב-21:00 · 'coupons' — כרטיסי חינם */
    story(what, n) { const R = rides.find((q) => q.id === 'coaster'); if (what === 'stall') R.stall(true); else if (what === 'release') R.stall(false); else if (what === 'nightly') own.show = true; else if (what === 'coupons') save.free += n || 1; },
    /** אורח של הפארק (סיפור): כרטיס בלי תשלום */ guest: (id) => { S.ticket = { id, t: S.clock }; },
    photoSpots: PHOTO_SPOTS, photoList, prize: (id) => belongings.own(id), games, manage, play, crowd, all: rides, loop: lm, movers: M, GAMES, own: (k) => own[k], prompt: () => S0.ptxt,
    save: () => ({ rides: { ...save.rides }, free: save.free, own: { ...own }, since: save.since, kept: save.kept, band: save.band, eaten: save.eaten, peak: !!save.peak }),
    load(s) { if (S.mode !== 'idle') leave('load'); const q = s && typeof s === 'object' ? s : {}; for (const k of Object.keys(own)) own[k] = !!(q.own && q.own[k]); Object.assign(save, { rides: { ...(q.rides || {}) }, free: q.free || 0, since: q.since, kept: q.kept || 0, band: q.band, eaten: q.eaten || 0, peak: !!q.peak }); S.ticket = null; },
    meshes: () => ({ walls, ground, movers: M.mesh(), near, far }), park: PARK, F,
  };
  // ההישג: בפעם הראשונה בראש הגלגל
  try { ctx.on('funpark:peak', () => { if (save.peak) return; save.peak = true; toast('הגעת לשיא הגובה של גלגל הטיילת · ₪100', 'ferris', 5000); call('economy', 'add', 100, 'achievement'); ctx.emit('funpark:achievement', { id: 'peak', name: 'על ראש העיר' }); }); } catch { /* */ }
  try { ctx.on('funpark:food', () => { S.eat = 2.6; call('player', 'setAction', 'eat', {}); }); ctx.on('core:loaded', () => A.abort('loaded')); } catch { /* */ }
  lm.funpark = A; A.build = async () => { await region.init(); await wallsR.init(); }; A.stash = stash;
  return lm;
}

// פנים של עסקים בעיר: ליד הדלת של כל חנות עם מותג (city/shops.js) — "F — להיכנס ל…". בפנים: חדר אמיתי (rooms/*.js), המצלמה מאחורי יוסף,
// מוכר שפונה אליך ומדבר, קונים, תפריט קנייה עם המלאי והמחירים של המשחק הקודם, ויציאה חזרה לרחוב.
// החיבור: שורה אחת ב-city/index.js (withInside), ו-city.api.inside() לבדיקות. הבנייה במנות (compose.js · run) — בלי קיפאון.
import * as THREE from 'three';
import { compose, run, insideMats } from './compose.js';
import { setBrands, loadLogos, deep, accent, brandMeta, shopSign, menuBoard, text } from './labels.js';
import { shell } from './shell.js';
import { ROOMS } from './rooms/index.js';
import { CATALOG, entryOf } from './catalog.js';
import { createWalker } from './walker.js';
import { createCrowd } from './crowd.js';
import { createDoors } from './doors.js';
import { walkDoor, createStreetDoor, quickFade } from './doorway.js';
import { nightFactor } from './material.js';
import { skyColors } from '../airport/terminal/outside.js';
import { showOverlay } from '../airport/terminal/overlay.js';
import { createInteriorView } from '../../../shared/interior_cam.js';

export const INSIDE_LAYER = 8;
const POOL = { high: { seller: 2, pax: 6, kid: 2 }, low: { seller: 2, pax: 5, kid: 2 } };
const DOOR_R = 5, NEAR_R = 26, PREP_R = 13, PAGE = 7, MIN_SHOW = 700;

export function createInside({ env, ctx, shops }) {
  setBrands(env.brands || null);
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  let state = 'out', T = null, hintKey = '', menu = null, said = false, sayT = 0, bag = [], lastT = performance.now();
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  const toast = (t, icon = 'shop', ms = 3200) => call('ui', 'toast', t, { icon, ms });
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  function hint(h) { const k = h ? h.text + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); }

  // ---------- הדלתות בעיר ----------
  let DOORS = null, near = null, tick = 0, WD = null, SD = null, prep = null; // WD — הדלת הקרובה (walkdoor), SD — הכנפיים, prep — חדר שנבנה מראש
  function doors() {
    if (DOORS) return DOORS;
    const list = shops() || []; if (!list.length) return [];
    DOORS = [];
    for (const s of list) { const e = entryOf(s.brand); if (!e || !ROOMS[e.room] || !s.sign) continue; DOORS.push({ bid: s.bid, brand: s.brand, name: e.name || s.name, x: s.sign.x + s.sign.nx * 1.1, z: s.sign.z + s.sign.nz * 1.1, nx: s.sign.nx, nz: s.sign.nz, biz: s.biz }); }
    return DOORS;
  }
  const _p = {};
  const doorY = (d) => (env.H ? env.H(d.x - d.nx * 1.1, d.z - d.nz * 1.1) : 0);
  function stepOut(dt) {
    const Pl = api('player'), p = Pl && (Pl.positionInto ? Pl.positionInto(_p) : Pl.position && Pl.position()); if (!p) return;
    const foot = call('player', 'mode') === 'foot';
    if (WD) { WD.step(dt, { x: p.x, z: p.z, y: p.y, heading: p.heading, foot, mode: foot ? 'foot' : 'drive', kmh: p.kmh || 0 }); if (SD) SD.open(WD.amount || 0); if (state !== 'out') return; }
    if (++tick % 8) return;
    let best = null; const R = walkDoor ? NEAR_R : DOOR_R * 1.35; let bd = R * R;
    for (const d of doors()) { const q = (d.x - p.x) ** 2 + (d.z - p.z) ** 2; if (q < bd) { bd = q; best = d; } }
    if (best && foot && bd < PREP_R * PREP_R && walkDoor) prepare(best);
    if (best === near) return;
    leaveDoor(); near = best; if (!best) return;
    if (walkDoor) {
      if (!SD) SD = createStreetDoor((g) => call('render', 'add', g));
      SD.show(best, doorY(best));
      WD = walkDoor(ctx, { id: 'shop-' + best.bid, name: best.name, at: [best.x - best.nx * 1.0, best.z - best.nz * 1.0], out: [best.nx, best.nz], halfW: 0.95, y: doorY(best), side: 'enter', open: () => ((call('police', 'wanted') || 0) > 0 ? 'סגור — המשטרה מחפשת אותך' : true), preload: () => {}, go: () => enter(best) });
      return;
    }
    call('ui', 'addPlace', { id: 'inside', name: 'להיכנס — ' + best.name, sub: '', x: best.x, z: best.z, r: DOOR_R, when: () => state === 'out' && (foot || Math.abs((Pl.position() || {}).kmh || 0) < 6), open: () => { enter(best); return true; } });
  }
  function leaveDoor() { if (WD) { try { WD.dispose(); } catch { /* */ } WD = null; } if (SD) SD.hide(); if (!walkDoor) call('ui', 'removePlace', 'inside'); near = null; }
  // בנייה מראש כשמתקרבים ברגל: 1.5 מ"ש בכל פריים, כך שהכניסה עצמה מיידית
  function prepare(d) {
    if (prep && prep.d === d) return;
    dropPrep(); const E = entryOf(d.brand), def = ROOMS[E.room], q = { d, C: null, speed: 1.5 };
    prep = q;
    q.done = loadLogos().then(() => run(plan(d, E, def, E.name || d.name), () => q.speed)).then((C) => { q.C = C; if (q.dead) C.dispose(); return C; });
    q.done.catch((e) => { ctx.warn('העסק: ' + (e && e.message)); if (prep === q) prep = null; });
  }
  function dropPrep() { if (!prep) return; if (prep.C) prep.C.dispose(); else prep.dead = true; prep = null; }

  // ---------- כניסה ----------
  /** where — דלת בעיר (אובייקט), או מותג/חדר (לבדיקות ולקפיצה) */
  async function enter(where) {
    if (state !== 'out') return false;
    const d = typeof where === 'string' ? (doors().find((x) => x.brand === where) || { brand: where, name: null, x: null }) : where;
    const E = entryOf(d.brand), def = E && ROOMS[E.room]; if (!def) return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering'; hint(null);
    const name = E.name || d.name || (brandMeta(d.brand) || {}).name || d.brand;
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'setControlEnabled', false);
    const dc = deep(d.brand, '#23404f');
    const ready = prep && prep.d === d, ov = ready ? quickFade() : showOverlay(name, E.say || 'נכנסים…', 0.15, { row: [], icon: '🚪', bg: `radial-gradient(ellipse at 50% 40%,${dc} 0%,#0b0f14 100%)` });
    const t0 = performance.now();
    try { T = await build(d, E, def, name, ov); } catch (e) { ctx.warn('העסק: ' + (e && e.stack || e)); dispose(); ov.close(0); state = 'out'; call('player', 'setControlEnabled', true); return false; }
    T.ms.total = Math.round(performance.now() - t0);
    call('render', 'setInterior', INSIDE_LAYER);
    const cam = call('render', 'camera'); if (cam) { T.near = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(def.doorX || 0, 0.9, Math.PI);
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => { const w = T.toWorld(x, z); return out.set(w.x, T.O.y + y, w.z); },
      heading: (yaw) => { const lx = Math.sin(yaw), lz = -Math.cos(yaw); return Math.atan2(lx * T.u[0] + lz * T.v[0], -(lx * T.u[1] + lz * T.v[1])); },
      block: (x, z, y) => T.walker.camBlocked(x, z, 0.2, y), ceiling: () => def.H - 0.05, layer: INSIDE_LAYER,
    });
    leaveDoor();
    if (walkDoor) T.out = walkDoor(ctx, { id: 'shop-exit', name, at: [def.doorX || 0, 0], out: [0, -1], halfW: 0.95, y: 0, side: 'exit', open: () => true, go: () => exit() });
    T.crowd.place(0, 1); state = 'in'; said = false; sayT = 0; frameIn(0);
    ov.close(ready ? 60 : Math.max(0, MIN_SHOW - (performance.now() - t0)));
    ctx.emit('inside:entered', { brand: d.brand, name, ms: T.ms.total });
    return true;
  }
  // החדר עצמו: גאומטריה, אור ושלטים (generator — נבנה במנות)
  const plan = (d, E, def, name) => compose({ bounds: { x0: -def.W / 2 - 0.4, x1: def.W / 2 + 0.4, z0: -0.4, z1: def.D + 0.4 }, px: 0.045, labels: [1024, 1024], cap: 26000 }, (K) => {
    const id = d.brand;
    K.label('brand', 768, 144, (g, w, h) => shopSign(g, id, w, h, name)); K.label('menu', 512, 440, (g, w, h) => menuBoard(g, w, h, E.items, { title: 'מחירון', ac: accent(id) }));
    K.label('welcome', 512, 110, (g, w, h) => { g.fillStyle = dcOf(id); g.fillRect(0, 0, w, h); text(g, 'ברוכים הבאים', w / 2, h / 2, w - 40, 64, '#fff', 'center', 800); });
    K.frame(0, 0, 0, { W: def.W, D: def.D, H: def.H, tag: 'shop', seed: 3, lv: 0 }, () => { shell(K, def, {}); def.build(K, { brand: id, name, items: E.items, logo: 'brand', menu: 'menu', city: true }); });
  });
  async function build(d, E, def, name, ov) {
    const logos = loadLogos();
    // איפה החדר עומד בעולם: בתוך הבניין (מאחורי הדלת), בגובה הרצפה. v — פנימה
    const o0 = d.x != null ? d : { x: 0, z: 0, nx: 0, nz: -1 };
    const v = [-o0.nx, -o0.nz], u = [v[1], -v[0]], O = { x: o0.x - o0.nx * 1.1, z: o0.z - o0.nz * 1.1, y: 0 }; O.y = (env.H ? env.H(O.x, O.z) : 0) + 0.05;
    const toWorld = (x, z) => ({ x: O.x + x * u[0] + z * v[0], z: O.z + x * u[1] + z * v[1] });
    await logos; ov.progress(0.25);
    let C = null;
    if (prep && prep.d === d) { prep.speed = 12; const q = prep; C = await q.done; prep = null; }
    if (!C) C = await run(plan(d, E, def, name), 12);
    ov.progress(0.6); const cpu = run.last;
    const group = new THREE.Group(); group.name = 'inside-shop'; group.position.set(O.x, O.y, O.z); group.rotation.y = Math.atan2(-u[1], u[0]);
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x8a7458, 1.5), sun = new THREE.DirectionalLight(0xffe2ba, 1.1); sun.position.set(-3, 6, -4); sun.target.position.set(0, 0, def.D * 0.5);
    const M = insideMats(), drs = createDoors(C.K.doors, M.glass);
    group.add(C.main, C.glass, ...drs.meshes, hemi, sun, sun.target);
    const crowd = await createCrowd(group, C.K.spots, { quality: call('render', 'quality') === 'low' ? 'low' : 'high', layer: INSIDE_LAYER, pool: POOL, workerRole: 'seller' });
    ov.progress(0.9);
    group.traverse((q) => { q.layers.set(INSIDE_LAYER); if (q.isMesh) { q.castShadow = q.receiveShadow = false; q.userData.shadow = false; q.userData.tcShadowSet = true; } });
    call('render', 'add', group); group.updateMatrixWorld(true); C.bind();
    const walker = createWalker({ segs: C.K.segs, boxes: C.K.boxes }, { levels: [{ y: 0, bounds: { x0: -def.W / 2, x1: def.W / 2, z0: walkDoor ? -1.6 : -0.1, z1: def.D } }] });
    return { d, E, def, name, C, group, crowd, doors: drs, walker, hemi, sun, O, u, v, toWorld, ms: { ...C.ms, cpu: Math.round(cpu.cpu), slice: Math.round(cpu.max) }, actions: actions(C.K, E, def, name, d) };
  }
  const dcOf = (id) => deep(id, '#23404f');
  function dispose() { if (!T) return; if (T.out) { try { T.out.dispose(); } catch { /* */ } } if (T.view) T.view.release(); try { T.crowd.detach(); } catch { /* */ } call('render', 'remove', T.group); T.doors.dispose(); T.C.dispose(); T = null; }
  function exit() {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null); closeMenu();
    const ov = quickFade();
    call('render', 'setInterior', 0); call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera'); if (cam && T.near != null) { cam.near = T.near; cam.updateProjectionMatrix(); }
    const d = T.d, back = d.x != null ? d : null; dispose();
    if (back) call('player', 'teleport', back.x + back.nx * 0.2, back.z + back.nz * 0.2, Math.atan2(back.nx, -back.nz));
    call('player', 'setControlEnabled', true); state = 'out'; ov.close(120); ctx.emit('inside:exited', {});
    return true;
  }

  // ---------- פעולות ----------
  function buy(shop, item, price) { if (call('economy', 'spend', price, 'shop:' + shop)) { bag.push({ shop, item, price }); toast(`קנית ${item} · ₪${price}`, 'shop'); ctx.emit('inside:bought', { shop, item, price }); return true; } toast(`אין מספיק כסף — ${item} עולה ₪${price}`, 'coin'); return false; }
  function skip(min, t) { const c = call('core', 'time') || {}; let h = (Number.isFinite(c.tod) ? c.tod : tod()) + min / 60, day = Number.isFinite(c.day) ? c.day : null; if (h >= 24) { h -= 24; if (day != null) day++; } if (day != null) call('core', 'setTime', h, day); else call('core', 'setTime', h); if (t) toast(t, 'clock'); }
  function sit(tag) { const st = T.walker.st, free = T.C.K.spots.filter((s) => s.kind === 'sit' && (!tag || s.tag === tag) && !T.crowd.people.some((p) => p.spot && Math.hypot(p.spot.x - s.x, p.spot.z - s.z) < 0.1)).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0]; if (!free) return false; T.walker.place(free.x, free.z, free.yaw); T.walker.sit(true); return true; }
  const ACTS = {
    balance: () => ({ label: 'לבדוק את היתרה', run: () => toast(`היתרה שלך: ₪${call('economy', 'money') || 0}`, 'coin') }),
    deals: () => ({ label: 'עסקים למכירה בעיר', run: () => call('ui', 'openPhone', 'business') }),
    repair: () => ({ label: 'לתקן את הרכב שבחוץ', run: () => { const r = call('economy', 'repair'); toast(r ? 'הרכב תוקן — כמו חדש!' : 'הרכב תקין, או שאין מספיק כסף', 'wrench'); } }),
    taxi: () => ({ label: 'לבדוק עבודות נהג', run: () => call('ui', 'openPhone', 'jobs') }),
    night: () => ({ label: 'חדר ללילה · ₪120', run: () => { if (call('economy', 'spend', 120, 'hotel:night')) { const h = tod(); skip((h < 7 ? 7 - h : 31 - h) * 60, 'בוקר טוב! ישנת מצוין במלון'); } else toast('אין מספיק כסף — חדר עולה ₪120', 'coin'); } }),
  };
  function actions(K, E, def, name, d) {
    const A = walkDoor ? [] : [{ id: 'exit', x: def.doorX || 0, z: 0.5, r: 1.35, text: 'לצאת לרחוב', exit: true }]; // עם walkdoor יוצאים פשוט בהליכה
    for (const s of K.services) A.push({ id: s.id, x: s.x, z: s.z, r: s.r, text: E.service ? `${name} — לבחור` : `לקנות — ${name}`, menu: (page = 0) => shopMenu(E, name, d, page) });
    return A;
  }
  function shopMenu(E, name, d, page = 0) {
    const n = Math.ceil(E.items.length / PAGE), opts = [];
    for (const it of E.items.slice(page * PAGE, page * PAGE + PAGE)) opts.push({ label: `${it[0]} · ₪${it[1]}`, run: () => { if (!buy(d.brand, it[0], it[1])) return; if (E.service) { sit('service'); skip(E.service, `${it[0]} — נראה מצוין! (עברו ${E.service} דקות)`); } else if (E.sit) open({ title: `${it[0]} — איפה?`, opts: [{ label: 'לשבת כאן (20 דקות)', run: () => { sit(); skip(20, 'בתיאבון!'); } }, { label: 'לקחת לדרך', run: () => toast('ארוז לדרך — בתיאבון', 'shop') }] }); } });
    if (n > 1) opts.push({ label: 'עוד…', run: () => open(shopMenu(E, name, d, (page + 1) % n)) });
    for (const a of E.do || []) if (opts.length < 8) opts.push(ACTS[a]());
    if (d.biz && opts.length < 8) opts.push({ label: 'העסק עצמו — לקנות או לנהל', run: () => call('ui', 'openPhone', 'business') });
    return { title: name, opts };
  }
  function open(m) { menu = { id: 'inside:' + Math.random().toString(36).slice(2, 8), ...m }; call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }])); }
  function closeMenu() { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const m = menu; menu = null; const o = m.opts[e.choice]; if (o && state === 'in') { try { o.run(); } catch (err) { ctx.warn('העסק: ' + (err && err.message)); } } });
  const nearest = (x, z) => { let b = null, bd = 1e9; for (const a of T.actions) { const q = Math.hypot(x - a.x, z - a.z); if (q < a.r && q < bd) { bd = q; b = a; } } return b; };

  const who = [];
  function stepIn(dt) {
    const I = ctx.input, W = T.walker, st = W.st;
    T.view.step();
    W.step((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), 0, I.down('boost') ? 1 : 0, ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 2.2 * dt, dt);
    T.crowd.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw));
    who.length = 0; who.push(st); T.doors.update(dt, who);
    if (T.out) { T.out.step(dt, { x: st.x, z: st.z, y: 0, heading: st.yaw, foot: true, mode: 'foot', kmh: st.speed * 3.6 }); if (state !== 'in') return; }
    sayT += dt; if (!said && sayT > 1.1) { said = true; if (T.E.say) toast(`המוכר: "${T.E.say}"`, 'chat', 4200); }
    if (menu) { hint(null); return; }
    const a = nearest(st.x, st.z);
    if (!a) { hint(null); return; }
    hint({ keys: a.exit ? ['F', 'E'] : ['F'], text: a.text, sub: '' });
    if (I.pressed('action') || (a.exit && I.pressed('use'))) { I.consume('action'); if (a.exit) { I.consume('use'); exit(); } else open(a.menu()); }
  }
  function frameIn(dt) {
    const M = insideMats(), U = M.U, nf = nightFactor(tod()), c = skyColors(tod());
    U.uNight.value = nf; U.uSkyC.value.copy(c.horizon).lerp(c.zenith, 0.4); U.uTime.value = ctx.clock ? ctx.clock.t : 0;
    T.hemi.intensity = 1.5 - 0.35 * nf; T.sun.intensity = 1.1 - 0.4 * nf;
    const m = ctx.input.mouse ? ctx.input.mouse() : null, W = T.walker, st = W.st; if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated;
    T.view.frame(wst, dt || 1 / 60); T.crowd.frame(st.seated);
  }
  return {
    step(dt) { try { if (state === 'out') stepOut(dt); else if (state === 'in' && T) stepIn(dt); } catch (e) { ctx.warn('העסק: ' + (e && e.message)); } },
    frame() { const n = performance.now(), dt = Math.min(0.1, (n - lastT) / 1000); lastT = n; if (state === 'in' && T) { try { frameIn(dt); } catch (e) { ctx.warn('העסק: ' + (e && e.message)); } } },
    api: {
      inside: () => state === 'in', state: () => state, enter, exit,
      kinds: () => { const seen = new Set(), out = []; for (const [b, e] of Object.entries(CATALOG)) if (ROOMS[e.room] && !seen.has(e.room)) { seen.add(e.room); out.push(b); } return out; },
      doors: () => doors().slice(), near: () => near,
      pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
      walkTo(x, z, yaw, pitch) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; return true; },
      blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
      actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
      nearAction: () => { if (!T) return null; const a = nearest(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
      menu: () => (menu ? { title: menu.title, options: menu.opts.map((o) => o.label) } : null),
      views: () => { if (!T) return []; const W = T.def.W, D = T.def.D; return T.def.views || [{ name: '', x: T.def.doorX || 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: W * 0.12, z: D * 0.62, yaw: Math.PI * 0.72, pitch: -0.02 }]; },
      view: () => (T && T.view ? T.view.debug() : null),
      bag: () => bag.slice(),
      stats: () => (T ? { brand: T.d.brand, ms: T.ms, tris: T.C.tris, labels: [T.C.labels.used, T.C.labels.H], people: T.crowd.count() } : { inside: false, state }),
      save: () => ({ bag: bag.slice(-200) }), load(s) { if (s && Array.isArray(s.bag)) bag = s.bag.filter((b) => b && b.item); },
    },
  };
}
/** החיבור לעיר: עוטף את lm.step / lm.frame (כמו withMall) ושם את ה-api ב-lm.inside */
export function withInside(lm, { env, ctx, shops }) {
  const I = createInside({ env, ctx, shops }), s0 = lm.step, f0 = lm.frame;
  lm.step = function (dt) { if (s0) s0.call(lm, dt); I.step(dt); };
  lm.frame = function (...a) { if (f0) f0.apply(lm, a); I.frame(); }; // כל הפרמטרים עוברים הלאה (המגדלור כבוי / דולק)
  lm.inside = I.api;
  return I.api;
}

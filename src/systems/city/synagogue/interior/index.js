// בית הכנסת הגדול מבפנים. createInterior({ ctx, api, call, warn }) →
//   { preload(), state() 'out'|'entering'|'in', enter(), exit(), step(dt), frame(dt), pos(), walkTo(…), blocked(x,z), actions(), stats() }
// נכנסים ויוצאים בהליכה (core/walkdoor.js), בלי כפתור. הטעינה — המנגנון המשותף (core/interior_loader.js, docs/v2/interiors_guide.md): approach(מרחק)
// מתחיל לבנות ברקע (גאומטריה, אור אפוי ועיטורים ב-Worker; הקהל, ההעלאה לכרטיס, הקומפילציה וקוביית ההשתקפות — בצעדים), וביציאה הכול נשאר בזיכרון.
// הקבצים: hall.js (מעטפת), ark.js (ארון הקודש), furniture.js (בימה, ספסלים, נברשות), tex.js (עיטורים), bake.js (אור), material.js (שיידר), crowd.js.
// כבוד המקום: הליכה בלבד, בלי קנייה ובלי משחק, בלי כתב בשום מקום, עזרת הנשים ריקה מאחורי הסורג. F — רק לשבת או ללמוד מספר.
import * as THREE from 'three';
import { doorOut, isShabbat } from '../layout.js';
import { HALL, SILL, DOOR, floorY, ceilY, crowdLevel } from './plan.js';
import { toWorld, heading, YAW, FLOOR } from './place.js';
import { N as TN, COUNT } from './tex.js';
import { createUniforms, createHallMaterial, createRays, createGlows, applyLight } from './material.js';
import { createCrowd } from './crowd.js';
import { createWalker } from '../../airport/terminal/walker.js';
import { showOverlay } from '../../../../core/interior_overlay.js';
import { createInteriorLoader, cubeSteps, settled, enterSay } from '../../../../core/interior_loader.js';
import { nightFactor } from '../../airport/terminal/material.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';
import { ACTIONS } from '../../../../core/input.js';
import { walkDoor } from '../../../../core/walkdoor.js';
import { meshProxy } from '../../../../shared/mesh_proxy.js';

export const SYN_LAYER = 15; // לא 10–12: השכבות של מפת הצל (render/shadows.js · CASCADE_LAYER) דלוקות על כל מי שמטיל צל, והעיר צוירה בתוך האולם · 14 — הצלילה
const keyF = () => String((ACTIONS && ACTIONS.action && ACTIONS.action[0]) || 'KeyF').replace(/^Key/, ''); // בזמן ריצה בלבד
const START_PITCH = 0.34;
const BG = 'radial-gradient(ellipse at 50% 38%,#1d2f63 0%,#0d1838 52%,#050a1a 100%)';
let MAT = null; // החומר והמדים נשמרים בין כניסות (בלי קומפילציה חוזרת)

export function createInterior({ ctx, call, warn }) {
  let state = 'out', T = null, hintKey = '', before = null, busy = 0, enterMs = 0, doorA = 0, envBusy = false;
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  const shabbat = () => isShabbat(ctx.clock ? ctx.clock.day : 1, tod());
  const toast = (t, icon = 'clock', ms = 3600) => call('ui', 'toast', t, { icon, ms });
  const isLow = () => (call('render', 'quality') || 'low') === 'low';
  function hint(h) { const k = h ? h.text : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); }

  // ================= הבנייה (generator של הטוען המשותף) =================
  const crowdKey = () => Math.round(crowdLevel(tod(), shabbat()) * 20) + (shabbat() ? 's' : '') + (tod() > 5.5 && tod() < 11.3 ? 'm' : '');
  function setLayer(o) { o.traverse((m) => { m.layers.set(SYN_LAYER); if (m.isMesh) { m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; } }); }
  function* people(V, job) { // הקהל לפי השעה; גם בכניסה חוזרת, אם השעה התחלפה
    const key = crowdKey(), g = new THREE.Group(); g.name = 'synagogue-people';
    if (V.people) { V.people.dispose(); V.group.remove(V.people.group); V.people = null; }
    const P = yield* createCrowd(g, { layer: SYN_LAYER, level: crowdLevel(tod(), shabbat()), shabbat: shabbat(), tod: tod(), low: V.low, seats: V.E.seats, stands: V.E.stands, job });
    P.group = g; P.key = key; setLayer(g); V.group.add(g); g.updateMatrixWorld(true); P.update(0, 0, 30); P.frame(); V.people = P; yield;
  }
  function* build(S) {
    const low = isLow(), V = { low, ms: {}, tris: {}, meshes: [], envTod: -9, people: null, cubeRT: null }, t0 = performance.now(), mark = (k) => { V.ms[k] = Math.round(performance.now() - t0); };
    const geo = S.job('synagogue.geo', { hi: !low }); geo.catch(() => {});
    yield S.CLOSE;                                         // מכאן — עבודה בחוט הראשי: ברקע רק כשהשחקן קרוב
    S.label('גאומטריה ועיטורים (Worker)'); const out = yield geo; mark('worker'); yield 0.45;
    S.label('הרכבה');
    const E = V.E = out.E; if (!MAT) { const U = createUniforms(); MAT = { U, mat: createHallMaterial(U) }; }
    const { U, mat } = MAT; V.U = U;
    const group = V.group = new THREE.Group(), shell = V.shell = new THREE.Group(), o = toWorld(0, 0); group.name = 'synagogue-interior'; group.add(shell);
    group.position.set(o[0], FLOOR, o[1]); group.rotation.y = YAW; group.updateMatrixWorld(true);
    U.uRot.value.setFromMatrix4(group.matrixWorld); U.uOrg.value.copy(group.position); U.uProbe.value.set(0, 5.2, 30);
    for (const k in out.geos) {
      const g = out.geos[k], b = new THREE.BufferGeometry(); for (const [n, a, z, nz] of [['position', g.pos, 3, false], ['normal', g.nor, 4, true], ['aCol', g.col, 4, true], ['aAux', g.aux, 4, false], ['uv', g.uv, 2, false]]) b.setAttribute(n, new THREE.BufferAttribute(a, z, nz));
      b.setIndex(new THREE.BufferAttribute(g.idx, 1)); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(g.sphere[0], g.sphere[1], g.sphere[2]), g.sphere[3]);
      const m = new THREE.Mesh(b, mat); m.name = 'synagogue-' + k; V.tris[k] = g.tris; V.meshes.push(m);
      if (k === 'leafL' || k === 'leafR') { V[k] = m; m.position.set(k === 'leafL' ? -1.68 : 1.68, 0, -0.3); group.add(m); } else shell.add(m); // כנפי הדלת מסתובבות
    }
    V.rays = createRays(U, low ? 1 : 3); V.glows = createGlows(U, E.glows);
    const hemi = V.hemi = new THREE.HemisphereLight(0xfff0d8, 0x7a5c3e, 1), key = V.key = new THREE.DirectionalLight(0xffe2b8, 1); key.position.set(4, 16, 20); key.target.position.set(0, 0, 38);
    group.add(V.rays.mesh, V.glows.mesh, hemi, key, key.target); yield 0.5;
    V.walker = createWalker({ segs: E.segs, boxes: E.boxes }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 }); yield;
    V.camWalker = createWalker({ segs: E.segs.filter((s) => s[4] >= 0.05), boxes: [] }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 }); // המצלמה: קירות בלבד, בלי מעקים דקים
    V.exitDoor = walkDoor(ctx, { id: 'synagogue-out', name: 'בית הכנסת הגדול', at: [0, SILL], out: [0, -1], halfW: 1.8, side: 'exit', go: () => { exit({ smooth: true }); } });
    S.label('מתפללים'); yield* people(V, S.sync ? null : S.job); mark('people'); yield 0.65;
    setLayer(group); group.updateMatrixWorld(true); light(V);
    // העיטורים: מערך טקסטורות — שתי שכבות בכל צעד
    S.label('עיטורים');
    const tex = V.tex = new THREE.DataArrayTexture(out.tex, TN, TN, COUNT), R = call('render', 'renderer'); tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.name = 'synagogue-ornaments';
    if (R) for (let i = 0; i < COUNT; i += 2) { if (i + 2 >= COUNT) call('render', 'keepTexture', tex); tex.addLayerUpdate(i); if (i + 1 < COUNT) tex.addLayerUpdate(i + 1); tex.needsUpdate = true; R.initTexture(tex); yield; }
    U.uTex.value = tex; mark('tex'); yield 0.75;
    S.label('כרטיס'); yield* linear(V); yield* S.warm(group, { layer: SYN_LAYER }); mark('gpu'); yield 0.9;
    S.label('השתקפות'); yield* envSteps(V); mark('total');
    return V;
  }
  // התוכניות מול מאגר ליניארי: קוביית ההשתקפות (תמיד), וכל החומרים כשהציור עובר דרך postfx (לא low)
  function* linear(V) {
    const R = call('render', 'renderer'), scene = call('render', 'scene'); if (!R || !scene || !R.compileAsync) return;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(), ls = new THREE.Scene(), seen = new Set(), list = [], W = []; cam.layers.set(SYN_LAYER);
    ls.fog = scene.fog; ls.environment = scene.environment; ls.environmentIntensity = scene.environmentIntensity; ls.updateMatrixWorld = () => {}; ls.children.push(V.hemi, V.key);
    (V.low ? V.shell : V.group).traverse((o) => { if (o.isMesh && !seen.has(o.material)) { seen.add(o.material); list.push(o); } });
    for (const o of list) { const p = meshProxy(o), prev = R.getRenderTarget(); p.children = []; p.parent = null; R.setRenderTarget(rt); try { W.push(R.compileAsync(p, cam, ls)); } catch (e) { warn('קומפילציה — ' + (e && e.message)); } finally { R.setRenderTarget(prev); } yield; }
    yield Promise.race([Promise.all(W).catch(() => {}), new Promise((r) => setTimeout(r, 6000))]); ls.children = []; rt.dispose();
  }
  // קוביית ההשתקפות: צילום המבנה לבדו מתוך האולם, פאה בכל צעד — הברק של הרצפה, הזהב והבדולח
  function* envSteps(V) {
    const R = call('render', 'renderer'), scene = call('render', 'scene'); if (!R || !scene) return; const U = V.U;
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), p = U.uProbe.value.clone().applyMatrix4(V.group.matrixWorld);
    light(V);
    const it = cubeSteps(R, scene, V.shell, rt, { x: p.x, y: p.y, z: p.z, far: 200, layer: SYN_LAYER });
    for (;;) { const e = U.uEnv.value, k = U.uEnvK.value; U.uEnv.value = U.black; U.uEnvK.value = 0; let r; try { r = it.next(); } finally { U.uEnv.value = e; U.uEnvK.value = k; } if (r.done) break; yield; }
    if (V.cubeRT) V.cubeRT.dispose(); V.cubeRT = rt; U.uEnv.value = rt.texture; U.uEnvK.value = 1; V.envTod = tod();
  }
  function light(V) {
    const t = tod(), nf = nightFactor(t); applyLight(V.U, t, t > 23 || t < 5 ? 1 : 0);
    V.U.uTime.value = ctx.clock ? ctx.clock.t : 0; V.rays.mesh.visible = V.U.uSunCol.value.r > 0.02;
    V.hemi.intensity = 1.35 - 0.25 * nf; V.key.intensity = 1.5 + 0.2 * nf; V.hemi.color.setRGB(1, 0.92 - 0.05 * nf, 0.82 - 0.14 * nf);
  }
  function dropAll(V) {
    if (V.people) { try { V.people.dispose(); } catch { /* */ } } if (V.exitDoor) V.exitDoor.dispose(); if (V.group) call('render', 'remove', V.group);
    for (const m of V.meshes) m.geometry.dispose(); for (const k of ['rays', 'glows', 'hemi', 'key', 'cubeRT', 'tex']) if (V[k]) V[k].dispose();
    const U = V.U; if (U && U.uTex.value === V.tex) { U.uEnv.value = U.black; U.uEnvK.value = 0; U.uTex.value = null; }
  }
  const LOAD = createInteriorLoader(ctx, { id: 'synagogue', build, drop: dropAll, variant: () => (isLow() ? 'low' : 'high') });

  // ================= כניסה ויציאה =================
  async function enter() {
    if (state !== 'out') return false;
    state = 'entering'; hint(null); const t0 = performance.now(), quick = LOAD.ready() && !ctx.sync; if (call('player', 'mode') === 'drive') call('player', 'exit'); call('player', 'setControlEnabled', false);
    const ov = showOverlay('בית הכנסת הגדול', 'נכנסים…', 0.1, { quick, engine: ctx.engine, row: [], icon: '✦', bg: BG });
    try {
      const V = await LOAD.ensure({ onProgress: ov.progress }); await ov.shown;
      if (V.people.key !== crowdKey()) await LOAD.run(people(V));                                  // השעה התחלפה מאז שנבנה
      if (Math.abs(nightFactor(tod()) - nightFactor(V.envTod)) > 0.2 || Math.abs(V.envTod - tod()) > 2) await LOAD.run(envSteps(V));
      T = V; call('render', 'add', T.group);
    } catch (e) { warn('הפנים לא נבנו — ' + (e && (e.stack || e.message))); T = null; LOAD.fail(e); ov.close(0); state = 'out'; call('player', 'setControlEnabled', true); call('ui', 'toast', enterSay(e), { icon: 'info' }); return false; }
    call('render', 'setInterior', SYN_LAYER);
    const cam = call('render', 'camera'); if (cam) { T.near = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(DOOR.x, DOOR.z, DOOR.yaw); T.walker.st.pitch = START_PITCH; T.walker.st.speed = 0; T.fy = undefined; before = null; doorA = 1; // הדלת נסגרת מאחוריו
    T.view = createInteriorView(ctx, { toWorld: (x, y, z, out) => { const w = toWorld(x, z); return out.set(w[0], FLOOR + y, w[1]); }, heading, block: (x, z) => T.camWalker.camBlocked(x, z), ceiling: ceilY, floor: floorY, layer: SYN_LAYER });
    settle(); state = 'in'; frame(0); ov.uncover(); await settled(ctx); ov.close(quick ? 0 : 120); enterMs = Math.round(performance.now() - t0);
    ctx.emit('synagogue:entered', { ms: enterMs, ready: quick }); return true;
  }
  // המצלמה מתחילה כבר מאחורי השחקן — כדי שהמעבר של createInteriorView (מהמצלמה הקודמת) לא יעבור דרך הקיר
  function settle() { const cam = call('render', 'camera'), st = T.walker.st; if (!cam) return; const a = toWorld(st.x - Math.sin(st.yaw) * 1.7, Math.max(0.35, st.z + Math.cos(st.yaw) * 1.7)), b = toWorld(st.x + Math.sin(st.yaw) * 2, st.z - Math.cos(st.yaw) * 2); cam.position.set(a[0], FLOOR + 1.55, a[1]); cam.lookAt(b[0], FLOOR + 1.3, b[1]); cam.updateMatrixWorld(); }
  // smooth — בהליכה דרך הדלת: קודם המסך נסגר ורק אז מחליפים מקום; בלי — מיד (מי שקורא מזיז את השחקן אחר כך)
  function exit({ smooth = false } = {}) {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null); const ov = showOverlay('בית הכנסת הגדול', '', 0, { quick: true, engine: ctx.engine, row: [], icon: '✦', bg: BG });
    if (smooth && !ctx.sync) ov.shown.then(() => { if (state === 'exiting') swapOut(ov); }); else swapOut(ov);
    return true;
  }
  function swapOut(ov) {
    call('render', 'setInterior', 0); call('render', 'setCameraOverride', null); const cam = call('render', 'camera'); if (cam && T.near != null) { cam.near = T.near; cam.updateProjectionMatrix(); }
    if (T.view) { T.view.release(); T.view = null; } call('render', 'remove', T.group); T = null; before = null; LOAD.release(); // נשאר בזיכרון לכניסה הבאה
    const o = doorOut(); call('player', 'teleport', o.x, o.z, o.heading + Math.PI); call('player', 'setControlEnabled', true); state = 'out'; ov.close(0); ctx.emit('synagogue:exited', {});
  }

  // ================= פעולות (F): לשבת, ללמוד מספר =================
  function freeSeat(x, z, r) {
    const occ = T.people.occupied(); let b = null, bd = r;
    for (const s of T.E.seats) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd && !occ.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 0.5)) { bd = d; b = s; } }
    return b;
  }
  function sit(s) { const st = T.walker.st; before = { x: st.x, z: st.z, yaw: st.yaw }; T.walker.place(s.x, s.z, s.yaw); st.pitch = 0.3; T.walker.sit(true); }
  function learn() {
    const s = freeSeat(T.walker.st.x, T.walker.st.z, 9); if (s) sit(s);
    const t = call('core', 'time') || {}; let h = (Number.isFinite(t.tod) ? t.tod : tod()) + 0.25, day = Number.isFinite(t.day) ? t.day : null; if (h >= 24) { h -= 24; if (day != null) day++; }
    if (day != null) call('core', 'setTime', h, day); else call('core', 'setTime', h);
    toast('למדת רבע שעה בנחת. הספר חזר למקומו.'); busy = 1.2; ctx.emit('synagogue:learned', { minutes: 15 });
  }
  function nearest(x, z) {
    if (T.walker.st.seated) return null;
    if (!shabbat()) { const wall = (Math.abs(x) > 21.6 && z > 13) || (z > 6.8 && z < 8.8 && Math.abs(x) > 4.6), table = Math.abs(x) > 11.6 && Math.abs(x) < 19 && z > 26.6 && z < 40.6; if (wall || table) return { id: 'learn', text: 'לקחת ספר וללמוד כמה דקות', run: learn }; }
    const s = freeSeat(x, z, 1.9); return s ? { id: 'sit', text: 'לשבת', run: () => sit(s) } : null;
  }
  function step(dt) {
    if (state !== 'in' || !T) return;
    const I = ctx.input, W = T.walker; if (T.view) T.view.step();
    const f = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), turn = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    if (W.st.seated && f && before) { const p = W.st.pitch; W.place(before.x, before.z, before.yaw); W.st.pitch = p; before = null; } // קמים — חזרה למעבר
    W.step(f, 0, 0, turn * 1.9 * dt, dt); // הליכה בלבד
    T.people.update(dt, W.st.x, W.st.z);
    T.exitDoor.step(dt, W.st.seated ? null : { x: W.st.x, z: W.st.z, yaw: W.st.yaw, foot: true }); if (state !== 'in') return; // יוצאים בהליכה
    doorA += (T.exitDoor.amount - doorA) * Math.min(1, dt * 7); T.leafL.rotation.y = doorA * 1.45; T.leafR.rotation.y = -doorA * 1.45;
    if (busy > 0) { busy -= dt; return; }
    const a = nearest(W.st.x, W.st.z);
    if (!a) { hint(null); return; }
    hint({ keys: [keyF()], text: a.text, sub: '' });
    if (I.pressed('action')) { I.consume('action'); hint(null); a.run(); }
  }
  function frame(dt) {
    if (state !== 'in' || !T) return;
    light(T);
    if (!envBusy && Math.abs(nightFactor(tod()) - nightFactor(T.envTod)) > 0.45) { envBusy = true; LOAD.run(envSteps(T)).catch(() => {}).then(() => { envBusy = false; }); } // התחלף מיום ללילה — צילום חדש, בצעדים
    const W = T.walker, st = W.st, m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const fy = floorY(st.x, st.z); T.fy = T.fy === undefined ? fy : T.fy + (fy - T.fy) * Math.min(1, (dt || 0.016) * 12);
    wst.x = st.x; wst.z = st.z; wst.y = T.fy; wst.eyeY = st.eyeY + T.fy; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.seated = !!st.seated;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    T.people.frame(camLocal());
  }
  const cl = { x: 0, z: 0, dx: 0, dz: 1 }, cv = new THREE.Vector3();
  function camLocal() { // המצלמה של הפריים הקודם, במרחב המקומי (הכיוון — אופקי, מנורמל)
    const c = call('render', 'camera'); if (!c || !T) return null;
    cv.copy(c.position); T.group.worldToLocal(cv); cl.x = cv.x; cl.z = cv.z; c.getWorldDirection(cv); const a = Math.cos(YAW), b = Math.sin(YAW), x = cv.x * a - cv.z * b, z = cv.x * b + cv.z * a, l = Math.hypot(x, z);
    if (l < 0.35) return null; cl.dx = x / l; cl.dz = z / l; return cl;
  }

  return {
    state: () => state, approach: (d) => LOAD.approach(d), preload: () => LOAD.approach(0), enter, exit, step, frame,
    ready: () => LOAD.ready(), dispose: () => { if (state === 'out') LOAD.drop(); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, y: floorY(T.walker.st.x, T.walker.st.z), yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    walkTo(x, z, yaw, pitch) { if (!T) return false; const st = T.walker.st; T.fy = undefined; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : st.yaw); if (Number.isFinite(pitch)) st.pitch = pitch; before = null; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (shabbat() ? ['sit'] : ['sit', 'learn']),
    // לבדיקות ולצילום
    start: () => ({ ...DOOR, pitch: START_PITCH }), face: (yaw) => { if (T) T.walker.st.yaw = yaw; }, toWorld, floor: FLOOR,
    near: () => { if (!T) return null; const a = nearest(T.walker.st.x, T.walker.st.z); return a ? a.id : null; }, act: () => { const a = T && nearest(T.walker.st.x, T.walker.st.z); if (!a) return null; a.run(); return a.id; },
    view: () => (T && T.view ? T.view.debug() : null), hideBody: (on) => { if (T && T.view) T.view.testHide(on); }, door: () => (T ? T.exitDoor.amount : 0),
    stats() { const r = call('render', 'renderer'), Q = LOAD.value(); return { state, enterMs, load: LOAD.stats(), ms: Q && Q.ms, tris: Q && Q.tris, people: Q && Q.people ? { total: Q.people.total, tallits: Q.people.tallits, detailed: Q.people.detailed } : null, mem: r ? { ...r.info.memory, programs: r.info.programs.length } : null }; },
  };
}

// בית הכנסת הגדול מבפנים. createInterior({ ctx, api, call, warn }) →
//   { state() 'out'|'entering'|'in'|'exiting', enter(), exit(), step(dt), frame(dt), pos(), walkTo(x,z,yaw,pitch), blocked(x,z), actions(), stats() }
// אותה שיטה של הקניון: שכבת ציור משלו (render.setInterior), בנייה בזמן מסך המעבר (בחלקים), ושחרור מלא ביציאה.
// הגאומטריה: hall.js (מעטפת), ark.js (ארון הקודש), furniture.js (בימה, ספסלים, נברשות) · החומר: material.js · עיטורים: tex.js · האור האפוי:
// bake.js · המתפללים: crowd.js. כבוד המקום: הליכה בלבד, בלי קנייה ובלי משחק, בלי כתב בשום מקום, עזרת הנשים ריקה מאחורי הסורג.
import * as THREE from 'three';
import { doorOut, isShabbat } from '../layout.js';
import { toWorld, heading, YAW, FLOOR, HALL, DOOR, EXIT, chandeliers, floorY, ceilY, crowdLevel } from './plan.js';
import { Geo } from './geom.js';
import { createTextures, disposeTextures } from './tex.js';
import { createUniforms, createHallMaterial, createRays, createGlows, applyLight } from './material.js';
import { buildHall } from './hall.js';
import { buildArk } from './ark.js';
import { buildFurniture, buildChandelier } from './furniture.js';
import { bake } from './bake.js';
import { createCrowd } from './crowd.js';
import { createWalker } from '../../airport/terminal/walker.js';
import { showOverlay } from '../../airport/terminal/overlay.js';
import { nightFactor } from '../../airport/terminal/material.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';
import { ACTIONS } from '../../../../core/input.js';

export const SYN_LAYER = 12;
const keyOf = (a, d) => String((ACTIONS && ACTIONS[a] && ACTIONS[a][0]) || d).replace(/^Key/, ''); // בזמן ריצה בלבד
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const MIN_SHOW = 1100, START_PITCH = 0.34;
const BG = 'radial-gradient(ellipse at 50% 38%,#1d2f63 0%,#0d1838 52%,#050a1a 100%)';
let MAT = null; // החומר והמדים נשמרים בין כניסות (בלי קומפילציה חוזרת)

export function createInterior({ ctx, call, warn }) {
  let state = 'out', T = null, hintKey = '', buildMs = 0, before = null, busy = 0;
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  const shabbat = () => isShabbat(ctx.clock ? ctx.clock.day : 1, tod());
  const toast = (t, icon = 'clock', ms = 3600) => call('ui', 'toast', t, { icon, ms });
  function hint(h) { const k = h ? h.text : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); }

  // ================= בנייה =================
  async function build(ov) {
    const ms = {}, t0 = performance.now(), mark = (k) => { ms[k] = Math.round(performance.now() - t0); };
    const q = call('render', 'quality') || 'low', low = q === 'low';
    const E = { segs: [], boxes: [], rects: [], lamps: [], glows: [], seats: [], stands: [] };
    const gHall = new Geo(90000), gVest = new Geo(24000), gArk = new Geo(60000), gFur = new Geo(60000), gCh = new Geo(90000);
    buildHall(gHall, gVest, E); await wait(); ov.progress(0.18);
    buildArk(gArk, E); await wait(); ov.progress(0.26);
    buildFurniture(gFur, E); await wait();
    chandeliers().forEach(([x, y, z], i) => buildChandelier(gCh, E.glows, x, y, z, HALL.ceil + 0.98, i, !low)); await wait(); ov.progress(0.34); mark('geo');
    await bake([gHall, gVest, gArk, gFur, gCh], E.lamps); ov.progress(0.52); mark('bake');
    const tex = await createTextures(E.rects); ov.progress(0.66); mark('tex');
    if (!MAT) { const U = createUniforms(); MAT = { U, mat: createHallMaterial(U) }; }
    const { U, mat } = MAT;
    U.uTex.value = tex;
    const group = new THREE.Group(); group.name = 'synagogue-interior';
    const o = toWorld(0, 0); group.position.set(o[0], FLOOR, o[1]); group.rotation.y = YAW; group.updateMatrixWorld(true);
    U.uRot.value.setFromMatrix4(group.matrixWorld); U.uOrg.value.copy(group.position); U.uProbe.value.set(0, 5.2, 30);
    const meshes = [[gHall, 'hall'], [gVest, 'vestibule'], [gArk, 'ark'], [gFur, 'furniture'], [gCh, 'chandeliers']].map(([g, n]) => { const m = new THREE.Mesh(g.build('synagogue-' + n), mat); m.name = 'synagogue-' + n; return m; });
    const tris = { hall: gHall.tris, vestibule: gVest.tris, ark: gArk.tris, furniture: gFur.tris, chandeliers: gCh.tris };
    const rays = createRays(U, low ? 1 : 3), glows = createGlows(U, E.glows);
    const hemi = new THREE.HemisphereLight(0xfff0d8, 0x7a5c3e, 1), key = new THREE.DirectionalLight(0xffe2b8, 1); key.position.set(4, 16, 20); key.target.position.set(0, 0, 38);
    group.add(...meshes, rays.mesh, glows.mesh, hemi, key, key.target);
    await wait(); ov.progress(0.72); mark('mesh');
    const people = await createCrowd(group, { layer: SYN_LAYER, level: crowdLevel(tod(), shabbat()), shabbat: shabbat(), tod: tod(), low, seats: E.seats, stands: E.stands });
    ov.progress(0.84); mark('people');
    group.traverse((m) => { m.layers.set(SYN_LAYER); if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; } });
    call('render', 'add', group);
    const S = { group, meshes, rays, glows, hemi, key, people, U, mat, E, ms, tris, low, cubeRT: null };
    light(S);
    people.update(0, 0, 30); people.frame();
    capture(S); await wait(); ov.progress(0.95); mark('env');
    S.walker = createWalker({ segs: E.segs, boxes: E.boxes }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 });
    // המצלמה: עמודים וקירות בלבד; מעקים דקים לא חוסמים אותה
    S.camSegs = E.segs.filter((s) => s[4] >= 0.05);
    S.camWalker = createWalker({ segs: S.camSegs, boxes: [] }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 });
    mark('total');
    return S;
  }
  // הקובייה: צילום אחד מתוך האולם — ההשתקפויות ברצפה, בזהב ובבדולח
  function capture(S) {
    const renderer = call('render', 'renderer'), scene = call('render', 'scene');
    if (!renderer || !scene) return;
    try {
      const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      const cam = new THREE.CubeCamera(0.3, 200, rt); cam.children.forEach((c) => c.layers.set(SYN_LAYER));
      cam.position.copy(S.U.uProbe.value).applyMatrix4(S.group.matrixWorld);
      S.U.uEnvK.value = 0; S.U.uEnv.value = S.U.black; S.glows.mesh.visible = false; S.rays.mesh.visible = false;
      scene.add(cam); cam.update(renderer, scene); scene.remove(cam);
      if (S.cubeRT) S.cubeRT.dispose();
      S.cubeRT = rt; S.U.uEnv.value = rt.texture; S.U.uEnvK.value = 1; S.envTod = tod();
    } catch (e) { warn('ההשתקפות — ' + (e && e.message)); }
    S.glows.mesh.visible = true; S.rays.mesh.visible = true;
  }
  function light(S) {
    const t = tod(), nf = nightFactor(t); applyLight(S.U, t, t > 23 || t < 5 ? 1 : 0);
    S.U.uTime.value = ctx.clock ? ctx.clock.t : 0; S.rays.mesh.visible = S.U.uSunCol.value.r > 0.02;
    S.hemi.intensity = 1.35 - 0.25 * nf; S.key.intensity = 1.5 + 0.2 * nf; S.hemi.color.setRGB(1, 0.92 - 0.05 * nf, 0.82 - 0.14 * nf);
  }
  function disposeAll(S) {
    if (!S) return;
    if (S.view) { S.view.release(); S.view = null; }
    try { S.people.dispose(); } catch { /* */ }
    call('render', 'remove', S.group);
    for (const m of S.meshes) m.geometry.dispose();
    S.rays.dispose(); S.glows.dispose(); S.hemi.dispose(); S.key.dispose();
    if (S.cubeRT) S.cubeRT.dispose();
    S.U.uEnv.value = S.U.black; S.U.uEnvK.value = 0; S.U.uTex.value = null; disposeTextures();
  }

  // ================= כניסה ויציאה =================
  async function enter() {
    if (state !== 'out') return false;
    state = 'entering'; hint(null);
    call('player', 'setControlEnabled', false);
    const ov = showOverlay('בית הכנסת הגדול', 'נכנסים…', 0.06, { row: [], icon: '✦', bg: BG }), t0 = performance.now();
    // המסך כבר מכסה: עוברים לשכבת הפנים (ריקה) — העיר לא מצוירת בזמן הבנייה, וכל המעבד לבנייה
    try { await wait(320); call('render', 'setInterior', SYN_LAYER); T = await build(ov); } catch (e) {
      call('render', 'setInterior', 0);
      warn('הפנים לא נבנו — ' + (e && (e.stack || e.message)));
      if (T) disposeAll(T); T = null; ov.close(0); state = 'out'; call('player', 'setControlEnabled', true); return false;
    }
    const cam = call('render', 'camera'); if (cam) { T.near = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(DOOR.x, DOOR.z, DOOR.yaw); T.walker.st.pitch = START_PITCH;
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => { const w = toWorld(x, z); return out.set(w[0], FLOOR + y, w[1]); }, heading,
      block: (x, z) => T.camWalker.camBlocked(x, z), ceiling: ceilY, floor: floorY, layer: SYN_LAYER,
    });
    buildMs = Math.round(performance.now() - t0); T.intro = 0; state = 'in'; frame(0);
    const left = Math.max(0, MIN_SHOW - (performance.now() - t0)); T.introWait = left / 1000 + 0.15; ov.close(left);
    ctx.emit('synagogue:entered', { ms: buildMs });
    return true;
  }
  function exit() {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null);
    const ov = showOverlay('בית הכנסת הגדול', 'יוצאים אל הרחבה…', 0, { row: [], icon: '✦', bg: BG });
    call('render', 'setInterior', 0); call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera'); if (cam && T.near != null) { cam.near = T.near; cam.updateProjectionMatrix(); }
    disposeAll(T); T = null; before = null;
    const o = doorOut(); call('player', 'teleport', o.x, o.z, o.heading + Math.PI); call('player', 'setControlEnabled', true);
    state = 'out'; ov.close(450); ctx.emit('synagogue:exited', {});
    return true;
  }

  // ================= פעולות: לשבת, ללמוד, לצאת =================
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
    if (Math.hypot(x - EXIT.x, z - EXIT.z) < 2.6) return { id: 'exit', text: 'לצאת אל הרחבה', run: exit };
    if (T.walker.st.seated) return null;
    if (!shabbat()) { const wall = (Math.abs(x) > 21.6 && z > 13) || (z > 6.8 && z < 8.8 && Math.abs(x) > 4.6), table = Math.abs(x) > 11.6 && Math.abs(x) < 19 && z > 26.6 && z < 40.6; if (wall || table) return { id: 'learn', text: 'לקחת ספר וללמוד כמה דקות', run: learn }; }
    const s = freeSeat(x, z, 1.9); return s ? { id: 'sit', text: 'לשבת', run: () => sit(s) } : null;
  }
  function step(dt) {
    if (state !== 'in' || !T) return;
    const I = ctx.input, W = T.walker; if (T.view) T.view.step();
    const f = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), turn = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    if (T.intro >= 0 && (f || I.pressed('action'))) T.intro = -1;
    if (W.st.seated && f && before) { const p = W.st.pitch; W.place(before.x, before.z, before.yaw); W.st.pitch = p; before = null; } // קמים — חזרה למעבר
    W.step(f, 0, 0, turn * 1.9 * dt, dt); // הליכה בלבד
    T.people.update(dt, W.st.x, W.st.z);
    if (busy > 0) { busy -= dt; return; }
    const a = nearest(W.st.x, W.st.z);
    if (!a) { hint(null); return; }
    hint({ keys: [keyOf('action', 'KeyF')], text: a.text, sub: '' });
    if (I.pressed('action') || (a.id === 'exit' && I.pressed('use'))) { I.consume('action'); if (a.id === 'exit') I.consume('use'); hint(null); a.run(); }
  }
  const pose = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 60 };
  function frame(dt) {
    if (state !== 'in' || !T) return;
    light(T);
    if (Math.abs(nightFactor(tod()) - nightFactor(T.envTod)) > 0.45) capture(T); // השעה התחלפה מיום ללילה
    const W = T.walker, st = W.st, m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const fy = floorY(st.x, st.z); T.fy = T.fy === undefined ? fy : T.fy + (fy - T.fy) * Math.min(1, (dt || 0.016) * 12);
    wst.x = st.x; wst.z = st.z; wst.y = T.fy; wst.eyeY = st.eyeY + T.fy; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.seated = !!st.seated;
    // פתיחה: מבט רחב קצר על האולם כולו, ואז אל מאחורי השחקן (כל תנועה מדלגת)
    if (T.intro >= 0 && T.introWait > 0) { T.introWait -= dt; }
    if (T.intro >= 0) {
      if (T.introWait <= 0) T.intro += dt / 3.4; // שנייה ראשונה — הארון ממלא את המבט; אחר כך נפתח ויורד אל מאחורי השחקן
      const k = Math.min(1, T.intro), e = Math.max(0, (k - 0.22) / 0.78), q = e * e * (3 - 2 * e), a = toWorld(0.5 + 1.5 * q, 21 - 9.5 * q), b = toWorld(-1.2 * q, 60 - 22 * q);
      pose.x = a[0]; pose.z = a[1]; pose.y = FLOOR + 6.2 - 4.0 * q; pose.lx = b[0]; pose.lz = b[1]; pose.ly = FLOOR + 8.6 - 6.2 * q; pose.fov = 44 + 22 * q;
      call('render', 'setCameraOverride', pose); if (k >= 1) T.intro = -1;
    } else if (T.view) T.view.frame(wst, dt || 1 / 60);
    T.people.frame(camLocal());
  }
  const cl = { x: 0, z: 0, dx: 0, dz: 1 }, cv = new THREE.Vector3();
  function camLocal() { // המצלמה של הפריים הקודם, במרחב המקומי (הכיוון — אופקי, מנורמל)
    const c = call('render', 'camera'); if (!c || !T) return null;
    cv.copy(c.position); T.group.worldToLocal(cv); cl.x = cv.x; cl.z = cv.z; c.getWorldDirection(cv); const a = Math.cos(YAW), b = Math.sin(YAW), x = cv.x * a - cv.z * b, z = cv.x * b + cv.z * a, l = Math.hypot(x, z);
    if (l < 0.35) return null; cl.dx = x / l; cl.dz = z / l; return cl;
  }

  return {
    state: () => state, enter, exit, step, frame,
    pos: () => (T && T.walker ? { x: T.walker.st.x, z: T.walker.st.z, y: floorY(T.walker.st.x, T.walker.st.z), yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    intro: (k) => { if (T && Number.isFinite(k)) { T.intro = k; T.introWait = 0; } return T ? T.intro : null; }, // לבדיקות ולצילום
    start: () => ({ ...DOOR, pitch: START_PITCH }),
    walkTo(x, z, yaw, pitch) { if (!T || !T.walker) return false; const st = T.walker.st; T.intro = -1; T.fy = undefined; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : st.yaw); if (Number.isFinite(pitch)) st.pitch = pitch; before = null; return true; },
    face: (yaw) => { if (T && T.walker) T.walker.st.yaw = yaw; },   // לבדיקות: כיוון בלי לזוז
    blocked: (x, z) => (T && T.walker ? T.walker.blocked(x, z) : null),
    near: () => { if (!T || !T.walker) return null; const a = nearest(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    act: () => { const a = T && nearest(T.walker.st.x, T.walker.st.z); if (!a) return null; a.run(); return a.id; },
    actions: () => (shabbat() ? ['sit', 'exit'] : ['sit', 'learn', 'exit']),
    toWorld, floor: FLOOR,
    view: () => (T && T.view ? T.view.debug() : null),
    hideBody: (on) => { if (T && T.view) T.view.testHide(on); },
    stats() { const r = call('render', 'renderer'); return { state, buildMs, ms: T && T.ms, tris: T && T.tris, people: T && T.people ? { total: T.people.total, tallits: T.people.tallits, detailed: T.people.detailed } : null, mem: r ? { ...r.info.memory, programs: r.info.programs.length } : null }; },
  };
}

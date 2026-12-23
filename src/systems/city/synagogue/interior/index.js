// בית הכנסת הגדול מבפנים. createInterior({ ctx, api, call, warn }) →
//   { preload(), state() 'out'|'entering'|'in', enter(), exit(), step(dt), frame(dt), pos(), walkTo(…), blocked(x,z), actions(), stats() }
// נכנסים ויוצאים בהליכה (core/walkdoor.js), בלי כפתור ובלי מסך: 25 מ' מהדלת index.js קורא ל-preload, והכול נבנה מראש, מוסתר, בלי פריים ארוך:
//   · החישוב הכבד (גאומטריה, אור אפוי, עיטורים) — ב-Worker (worker.js ← build.js);
//   · בחוט הראשי — generator שרץ בפרוסות דרך ctx.defer: עטיפת המערכים, הקהל, קומפילציה (compileAsync), ההעלאה לכרטיס (רשת / כמה שכבות
//     טקסטורה בכל פרוסה) וצילום קוביית ההשתקפות (פאה בכל פרוסה).
// יוצאים — הכול נשאר מוכן (עוד כניסה מיידית); משתחרר כשהשחקן מעבר ל-60 מ', ולפחות 60 שניות אחרי היציאה.
// הקבצים: hall.js (מעטפת), ark.js (ארון הקודש), furniture.js (בימה, ספסלים, נברשות), tex.js (עיטורים), bake.js (אור), material.js (שיידר), crowd.js.
// כבוד המקום: הליכה בלבד, בלי קנייה ובלי משחק, בלי כתב בשום מקום, עזרת הנשים ריקה מאחורי הסורג. F — רק לשבת או ללמוד מספר.
import * as THREE from 'three';
import { doorOut, isShabbat } from '../layout.js';
import { HALL, SILL, DOOR, floorY, ceilY, crowdLevel } from './plan.js';
import { toWorld, heading, YAW, FLOOR } from './place.js';
import { N as TN, COUNT } from './tex.js';
import { createUniforms, createHallMaterial, createRays, createGlows, applyLight } from './material.js';
import { createCrowd, loadPeople } from './crowd.js';
import { createWalker } from '../../airport/terminal/walker.js';
import { showOverlay } from '../../airport/terminal/overlay.js';
import { nightFactor } from '../../airport/terminal/material.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';
import { ACTIONS } from '../../../../core/input.js';
import { walkDoor } from '../../../../core/walkdoor.js';

export const SYN_LAYER = 12;
const keyF = () => String((ACTIONS && ACTIONS.action && ACTIONS.action[0]) || 'KeyF').replace(/^Key/, ''); // בזמן ריצה בלבד
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms)), now = () => performance.now();
const START_PITCH = 0.34, KEEP_R = 60, KEEP_MS = 60000, NEXT = 1; // NEXT — "לא בפריים הזה" (מחכים ל-Worker/לדרייבר, או שהצעד היה כבד)
const BG = 'radial-gradient(ellipse at 50% 38%,#1d2f63 0%,#0d1838 52%,#050a1a 100%)';
let MAT = null; // החומר והמדים נשמרים בין כניסות (בלי קומפילציה חוזרת)

export function createInterior({ ctx, call, warn }) {
  let state = 'out', S = null, T = null, job = null, hintKey = '', before = null, busy = 0, leftAt = -1e9, watch = 0, enterMs = 0, doorA = 0;
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 }, prof = { slice: 0, step: '', worker: 0, total: 0, steps: 0 };
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  const shabbat = () => isShabbat(ctx.clock ? ctx.clock.day : 1, tod());
  const toast = (t, icon = 'clock', ms = 3600) => call('ui', 'toast', t, { icon, ms });
  const isLow = () => (call('render', 'quality') || 'low') === 'low';
  function hint(h) { const k = h ? h.text : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); }

  // ================= הבנייה בפרוסות =================
  // ה-Worker: תיבה { out | err }
  function background(hi) {
    const box = { out: null, err: null, stop() {} };
    try {
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { if (e.data.ok) { box.out = e.data.out; prof.worker = e.data.ms; } else box.err = e.data.err; w.terminate(); };
      w.onerror = (e) => { box.err = e.message || 'worker'; w.terminate(); };
      box.stop = () => w.terminate(); w.postMessage({ hi });
    } catch (e) { box.err = String(e && e.message); }
    return box;
  }
  const crowdKey = () => Math.round(crowdLevel(tod(), shabbat()) * 20) + (shabbat() ? 's' : '') + (tod() > 5.5 && tod() < 11.3 ? 'm' : '') + isLow();
  function* people(Q) { // הקהל לפי השעה; מחליף את הקודם רק כשהחדש מוכן
    const key = crowdKey(), g = new THREE.Group(); g.name = 'synagogue-people';
    if (Q.people) { Q.people.dispose(); Q.group.remove(Q.people.group); Q.people = null; }
    let lib = false; loadPeople().then(() => { lib = true; }, () => { lib = true; }); while (!lib) yield NEXT;
    const P = yield* createCrowd(g, { layer: SYN_LAYER, level: crowdLevel(tod(), shabbat()), shabbat: shabbat(), tod: tod(), low: Q.low, seats: Q.E.seats, stands: Q.E.stands });
    P.group = g; P.key = key; setLayer(g); Q.group.add(g); g.updateMatrixWorld(true); P.update(0, 0, 30); P.frame(); call('render', 'add', Q.group); Q.people = P; yield NEXT;
    yield* compile(Q, g);
  }
  function setLayer(o) { o.traverse((m) => { m.layers.set(SYN_LAYER); if (m.isMesh) { m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; } }); }
  // קומפילציה: אובייקט בכל פרוסה, מול אותו יעד כמו בציור (low — ישר לקנבס; אחרת — מאגר ליניארי)
  function* compile(Q, root, alsoRT = false) {
    const R = call('render', 'renderer'), scene = call('render', 'scene'); if (!R || !scene) return;
    const cam = Q.cam || (Q.cam = new THREE.PerspectiveCamera(60, 1, 0.1, 200)); cam.layers.set(SYN_LAYER);
    const list = [], seen = new Set(), waits = []; root.traverse((o) => { if (o.isMesh && !seen.has(o.material)) { seen.add(o.material); list.push(o); } });
    for (const o of list) for (const rt of alsoRT || !Q.low ? (Q.low ? [null, Q.rt] : [Q.rt]) : [null]) {
      const prev = R.getRenderTarget(), kids = o.children; R.setRenderTarget(rt); o.children = [];
      try { const w = { d: false }; waits.push(w); R.compileAsync(o, cam, scene).then(() => { w.d = true; }, () => { w.d = true; }); } finally { o.children = kids; R.setRenderTarget(prev); }
      yield NEXT;
    }
    const t = now(); while (waits.some((w) => !w.d) && now() - t < 4000) yield NEXT;
  }
  function* steps() {
    const low = isLow(), Q = { low, ms: {}, t0: now(), meshes: [], tris: {} }, mark = (k) => { Q.ms[k] = Math.round(now() - Q.t0); };
    Q.bg = background(!low); S = Q; loadPeople().catch(() => {});
    while (!Q.bg.out && !Q.bg.err) yield NEXT;
    let out = Q.bg.out;
    if (!out) { warn('הבנייה ברקע לא זמינה — ' + Q.bg.err); const mod = {}; import('./build.js').then((m) => { mod.m = m; }); while (!mod.m) yield NEXT; out = yield* mod.m.buildAll(!low); }
    Q.bg = null; mark('data'); yield NEXT;
    const E = Q.E = out.E; if (!MAT) { const U = createUniforms(); MAT = { U, mat: createHallMaterial(U) }; }
    const { U, mat } = MAT; Q.U = U;
    const group = Q.group = new THREE.Group(); group.name = 'synagogue-interior'; const o = toWorld(0, 0); group.position.set(o[0], FLOOR, o[1]); group.rotation.y = YAW; group.updateMatrixWorld(true);
    U.uRot.value.setFromMatrix4(group.matrixWorld); U.uOrg.value.copy(group.position); U.uProbe.value.set(0, 5.2, 30);
    // הרשתות
    const wrap = (g, name) => { const b = new THREE.BufferGeometry(), at = (k, a, n, nz) => b.setAttribute(k, new THREE.BufferAttribute(a, n, nz)); at('position', g.pos, 3, false); at('normal', g.nor, 4, true); at('aCol', g.col, 4, true); at('aAux', g.aux, 4, false); at('uv', g.uv, 2, false); b.setIndex(new THREE.BufferAttribute(g.idx, 1)); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(g.sphere[0], g.sphere[1], g.sphere[2]), g.sphere[3]); const m = new THREE.Mesh(b, mat); m.name = 'synagogue-' + name; Q.tris[name] = g.tris; return m; };
    for (const k in out.geos) { const m = wrap(out.geos[k], k); Q.meshes.push(m); group.add(m); if (k === 'leafL') { m.position.set(-1.68, 0, -0.3); Q.leafL = m; } if (k === 'leafR') { m.position.set(1.68, 0, -0.3); Q.leafR = m; } }
    Q.rays = createRays(U, low ? 1 : 3); Q.glows = createGlows(U, E.glows);
    const hemi = Q.hemi = new THREE.HemisphereLight(0xfff0d8, 0x7a5c3e, 1), key = Q.key = new THREE.DirectionalLight(0xffe2b8, 1); key.position.set(4, 16, 20); key.target.position.set(0, 0, 38);
    group.add(Q.rays.mesh, Q.glows.mesh, hemi, key, key.target); setLayer(group); group.updateMatrixWorld(true); call('render', 'add', group); // בסצנה, בשכבה שהמצלמה של העיר לא רואה
    Q.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); light(Q); yield NEXT;
    // הטקסטורה: כמה שכבות בכל פרוסה
    const tex = Q.tex = new THREE.DataArrayTexture(out.tex, TN, TN, COUNT); tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.name = 'synagogue-ornaments';
    const R = call('render', 'renderer');
    for (let i = 0; i < COUNT; i += 2) { tex.addLayerUpdate(i); if (i + 1 < COUNT) tex.addLayerUpdate(i + 1); tex.needsUpdate = true; if (R) R.initTexture(tex); yield NEXT; }
    U.uTex.value = tex; mark('tex');
    U.uEnvK.value = 0; U.uEnv.value = U.black;
    yield* compile(Q, group, true); mark('compile');
    // ההעלאה: כל רשת מצוירת פעם אחת למאגר זעיר
    if (R) for (const m of [...Q.meshes, Q.rays.mesh, Q.glows.mesh]) { const fc = m.frustumCulled; m.frustumCulled = false; draw(R, m, Q.cam, Q.rt); m.frustumCulled = fc; yield NEXT; }
    mark('upload'); yield* capture(Q); mark('env');
    yield* people(Q); mark('people');
    Q.walker = createWalker({ segs: E.segs, boxes: E.boxes }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 }); yield;
    // המצלמה: קירות בלבד; מעקים דקים לא חוסמים אותה
    Q.camWalker = createWalker({ segs: E.segs.filter((s) => s[4] >= 0.05), boxes: [] }, [], null, { x0: -HALL.x, x1: HALL.x, z0: 0, z1: HALL.z1 });
    Q.exitDoor = walkDoor(ctx, { id: 'synagogue-out', name: 'בית הכנסת הגדול', at: [0, SILL], out: [0, -1], halfW: 1.8, side: 'exit', go: () => { exit(); } });
    mark('total'); Q.ready = true; prof.total = Q.ms.total;
  }
  // ציור צדדי בלי לגעת במפות הצל של העיר
  function draw(R, obj, cam, rt, face) {
    const prev = R.getRenderTarget(), af = R.getActiveCubeFace(), au = R.shadowMap.autoUpdate, ac = R.autoClear; R.shadowMap.autoUpdate = false; R.autoClear = true;
    try { R.setRenderTarget(rt, face || 0); R.render(obj, cam); } finally { R.shadowMap.autoUpdate = au; R.autoClear = ac; R.setRenderTarget(prev, af); }
  }
  // הקובייה: צילום אחד מתוך האולם (פאה בכל פרוסה) — ההשתקפויות ברצפה, בזהב ובבדולח
  function* capture(Q) {
    const R = call('render', 'renderer'); if (!R) return;
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }), U = Q.U;
    const cc = new THREE.CubeCamera(0.3, 200, rt); cc.position.copy(U.uProbe.value).applyMatrix4(Q.group.matrixWorld); cc.coordinateSystem = R.coordinateSystem; cc.updateCoordinateSystem(); cc.updateMatrixWorld(true);
    const box = new THREE.Group(), list = Q.meshes.filter((m) => !/leaf|vest/.test(m.name)); // רק המבנה (חומר אחד)
    light(Q);
    for (let i = 0; i < 6; i++) {
      const c = cc.children[i]; c.layers.set(SYN_LAYER);
      if (i === 5) rt.texture.generateMipmaps = true;
      // ציור בלי לשנות את עץ הסצנה: קבוצה זמנית שמחזיקה הפניות בלבד
      box.children = list; const e = U.uEnv.value, k = U.uEnvK.value; U.uEnv.value = U.black; U.uEnvK.value = 0; box.matrixWorldAutoUpdate = false;
      try { draw(R, box, c, rt, i); } finally { box.children = []; U.uEnv.value = e; U.uEnvK.value = k; }
      yield NEXT;
    }
    if (Q.cubeRT) Q.cubeRT.dispose(); Q.cubeRT = rt; U.uEnv.value = rt.texture; U.uEnvK.value = 1; Q.envTod = tod();
  }
  // המשאבה: ctx.defer (תקציב לפריים), או מהר — מאחורי מסך
  function pump(deadline) {
    if (!job) return false; let n = 0;
    do {
      const t = now(); let r; try { r = job.gen.next(); } catch (e) { const j = job; job = null; warn('הפנים לא נבנו — ' + (e && (e.stack || e.message))); if (!T) dispose(); j.rej(e); return false; }
      const d = now() - t; prof.steps++; if (d > prof.slice) { prof.slice = d; prof.step = job.name + '#' + prof.steps; }
      if (r.done) { const j = job; job = null; j.res(true); return false; }
      if (r.value === NEXT && deadline !== Infinity) return true;
      if (r.value === NEXT && ++n > 40) return true;
    } while (now() < deadline);
    return true;
  }
  function run(gen, name) {
    const j = { gen, name }; j.p = new Promise((res, rej) => { j.res = res; j.rej = rej; }); j.p.catch(() => {}); job = j;
    const tick = (dl) => job === j && pump(dl); if (ctx.defer) ctx.defer(tick, { key: 'synagogue-in', maxWaitMs: 60 }); else (async () => { while (tick(now() + 3)) await wait(8); })();
    return j.p;
  }
  async function hurry(j, progress) { let n = 0; while (job === j) { pump(now() + 14); if (progress) progress(Math.min(0.95, 0.1 + n++ * 0.004)); await wait(0); } return j.p; }

  /** 25 מ' מהדלת: לבנות מראש (או לעדכן את הקהל לשעה). הבטחה — כשמוכן */
  function preload() {
    if (!watch && typeof setInterval !== 'undefined') watch = setInterval(guard, 1000);
    if (job) return job.p;
    if (S && S.ready && S.low !== isLow() && state === 'out') dispose(true);
    if (!S || !S.ready) { prof.slice = 0; prof.steps = 0; return run(steps(), 'build'); }
    if (state === 'out' && S.people && S.people.key !== crowdKey()) return run(people(S), 'crowd');
    return Promise.resolve(true);
  }
  // התרחקו בלי להיכנס (או דקה אחרי שיצאו) — משחררים
  function guard() {
    if (state !== 'out' || !S) return; const p = call('player', 'position'), o = doorOut(); if (!p) return;
    if (Math.hypot(p.x - o.x, p.z - o.z) > KEEP_R && now() - leftAt > KEEP_MS) dispose();
  }
  function light(Q) {
    const t = tod(), nf = nightFactor(t); applyLight(Q.U, t, t > 23 || t < 5 ? 1 : 0);
    Q.U.uTime.value = ctx.clock ? ctx.clock.t : 0; Q.rays.mesh.visible = Q.U.uSunCol.value.r > 0.02;
    Q.hemi.intensity = 1.35 - 0.25 * nf; Q.key.intensity = 1.5 + 0.2 * nf; Q.hemi.color.setRGB(1, 0.92 - 0.05 * nf, 0.82 - 0.14 * nf);
  }
  function dispose(keepWatch = false) {
    const Q = S; S = null; if (job) { const j = job; job = null; j.res(false); } if (watch && !keepWatch) { clearInterval(watch); watch = 0; }
    if (!Q) return; if (Q.bg) Q.bg.stop(); if (Q.view) Q.view.release(); if (Q.people) { try { Q.people.dispose(); } catch { /* */ } } if (Q.exitDoor) Q.exitDoor.dispose();
    if (Q.group) call('render', 'remove', Q.group); for (const m of Q.meshes) m.geometry.dispose();
    for (const k of ['rays', 'glows', 'hemi', 'key', 'cubeRT', 'rt', 'tex']) if (Q[k]) Q[k].dispose();
    if (MAT) { MAT.U.uEnv.value = MAT.U.black; MAT.U.uEnvK.value = 0; MAT.U.uTex.value = null; }
  }

  // ================= כניסה ויציאה =================
  // עמעום קצר (0.12 שנ'); רק אם הפנים עוד לא מוכנים — מסך קצר ומכובד
  function veil() {
    if (typeof document === 'undefined') return { async on() {}, off() {}, progress() {} };
    const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:53;background:#0a0f1e;opacity:0;transition:opacity .11s linear;pointer-events:none'; document.body.appendChild(v); let ov = null;
    return { async on() { void v.offsetWidth; v.style.opacity = '1'; await wait(120); }, slow() { ov = showOverlay('בית הכנסת הגדול', 'נכנסים…', 0.08, { row: [], icon: '✦', bg: BG }); }, progress(x) { if (ov) ov.progress(x); }, off() { if (ov) ov.close(0); v.style.transition = 'opacity .17s linear'; v.style.opacity = '0'; setTimeout(() => v.remove(), 220); } };
  }
  async function enter() {
    if (state !== 'out') return false;
    state = 'entering'; hint(null); const t0 = now(), v = veil(), wasReady = !!(S && S.ready); call('player', 'setControlEnabled', false);
    try {
      await v.on(); call('render', 'setInterior', SYN_LAYER);
      if (!(S && S.ready && !job)) { if (!wasReady) v.slow(); preload(); const j = job; if (j) await hurry(j, v.progress); }
      if (!S || !S.ready) throw new Error('לא מוכן');
    } catch (e) { warn('הכניסה — ' + (e && e.message)); call('render', 'setInterior', 0); call('player', 'setControlEnabled', true); state = 'out'; v.off(); return false; }
    T = S; const cam = call('render', 'camera'); if (cam) { T.near = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(DOOR.x, DOOR.z, DOOR.yaw); T.walker.st.pitch = START_PITCH; T.walker.st.speed = 0; T.fy = undefined; before = null; doorA = 1;
    T.view = createInteriorView(ctx, { toWorld: (x, y, z, out) => { const w = toWorld(x, z); return out.set(w[0], FLOOR + y, w[1]); }, heading, block: (x, z) => T.camWalker.camBlocked(x, z), ceiling: ceilY, floor: floorY, layer: SYN_LAYER });
    call('render', 'setCameraOverride', null); state = 'in'; settle(); frame(1 / 60); v.off(); enterMs = Math.round(now() - t0);
    ctx.emit('synagogue:entered', { ms: enterMs, ready: wasReady }); return true;
  }
  // המצלמה מתחילה כבר מאחורי השחקן: מניחים אותה שם, כדי שהמעבר של createInteriorView (מהמצלמה הקודמת) לא יעבור דרך הקיר
  function settle() { const cam = call('render', 'camera'), st = T.walker.st; if (!cam) return; const a = toWorld(st.x - Math.sin(st.yaw) * 1.7, Math.max(0.35, st.z + Math.cos(st.yaw) * 1.7)), b = toWorld(st.x + Math.sin(st.yaw) * 2, st.z - Math.cos(st.yaw) * 2); cam.position.set(a[0], FLOOR + 1.55, a[1]); cam.lookAt(b[0], FLOOR + 1.3, b[1]); cam.updateMatrixWorld(); }
  function exit() {
    if (state !== 'in') return false;
    state = 'leaving'; hint(null); const v = veil(), Q = T; call('player', 'setControlEnabled', false);
    v.on().then(() => {
      call('render', 'setInterior', 0); call('render', 'setCameraOverride', null); const cam = call('render', 'camera'); if (cam && Q.near != null) { cam.near = Q.near; cam.updateProjectionMatrix(); }
      if (Q.view) { Q.view.release(); Q.view = null; } T = null; before = null; leftAt = now(); // הכול נשאר מוכן לכניסה הבאה
      const o = doorOut(); call('player', 'teleport', o.x, o.z, o.heading + Math.PI); call('player', 'setControlEnabled', true);
      state = 'out'; v.off(); ctx.emit('synagogue:exited', {});
    });
    return true;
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
    T.exitDoor.step(dt, W.st.seated ? null : { x: W.st.x, z: W.st.z, foot: true }); if (state !== 'in') return; // יוצאים בהליכה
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
    if (!job && Math.abs(nightFactor(tod()) - nightFactor(T.envTod)) > 0.45) { T.envTod = tod(); run(capture(T), 'env'); } // השעה התחלפה מיום ללילה — צילום חדש, בפרוסות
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
    state: () => state, preload, enter, exit, step, frame,
    ready: () => !!(S && S.ready && !job), dispose: () => { if (state === 'out') dispose(); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, y: floorY(T.walker.st.x, T.walker.st.z), yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    walkTo(x, z, yaw, pitch) { if (!T) return false; const st = T.walker.st; T.fy = undefined; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : st.yaw); if (Number.isFinite(pitch)) st.pitch = pitch; before = null; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (shabbat() ? ['sit'] : ['sit', 'learn']),
    // לבדיקות ולצילום
    start: () => ({ ...DOOR, pitch: START_PITCH }), face: (yaw) => { if (T) T.walker.st.yaw = yaw; }, toWorld, floor: FLOOR,
    near: () => { if (!T) return null; const a = nearest(T.walker.st.x, T.walker.st.z); return a ? a.id : null; }, act: () => { const a = T && nearest(T.walker.st.x, T.walker.st.z); if (!a) return null; a.run(); return a.id; },
    view: () => (T && T.view ? T.view.debug() : null), hideBody: (on) => { if (T && T.view) T.view.testHide(on); }, door: () => (T ? T.exitDoor.amount : 0),
    stats() { const r = call('render', 'renderer'), Q = S; return { state, enterMs, prof: { ...prof, slice: +prof.slice.toFixed(1) }, ms: Q && Q.ms, tris: Q && Q.tris, people: Q && Q.people ? { total: Q.people.total, tallits: Q.people.tallits, detailed: Q.people.detailed } : null, mem: r ? { ...r.info.memory, programs: r.info.programs.length } : null }; },
  };
}

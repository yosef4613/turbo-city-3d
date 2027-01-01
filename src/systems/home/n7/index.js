// בית השכן (גרסה 7), POI ‏neighbor_home. מבקרים בו: בלי שינה ושמירה (אלה בבית השחקן).
// מבחוץ: רשת רחוקה אחת (עם העלייה), ורשת קרובה שנטענת אחרי העלייה — רק כשלא נוהגים. החצר, מדרגות החוץ והרחבה הן חלק מהעולם: הולכים בהן רגיל (field7.js).
// מבפנים: ארבע דלתות (home.json · exits), כולן בהליכה בלי כפתור (core/walkdoor.js). הפנים עומד בדיוק במקומו בעולם, כך שיוצאים מכל דלת למקום שלה.
// הקומה שבה נמצאים מצוירת, והשנייה — רק ליד המדרגות. הדלתות נפתחות לבד, הארונות והמגירות ב-E (interior7.js · createParts).
import { plugTexture } from '../../../shared/plug_texture.js';
import * as THREE from 'three';
import { openPack } from './decode.js';
import { extGeometry } from './exterior7.js';
import { floorNow, texData, atlasTexture, lightMap, wallMap, joinFloors, createParts } from './interior7.js';
import { N7, createN7Materials, n7Light } from './material7.js';
import { walkMap, createWalker7, createField7 } from './field7.js';
import { createActions7 } from './actions7.js';
import { createDoorLeaf } from '../doorleaf.js';
import { buildEntrance } from '../entrance.js';
import { lightYosef } from '../inside.js';
import { heroBack } from '../../../shared/interior_surf.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { addVolume, removeVolume } from '../../../shared/volumes.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, settled, driving, uploadGeometry } from '../../../core/interior_loader.js';
import { offload } from '../../../core/interior_offload.js';
import { pointIn, EYE } from '../geom.js';
import { LOT, DECK } from '../../../shared/homesite.js';

const POI = { id: 'neighbor_home', kind: 'place', name: 'בית השכן', radius: 25 };
const NEAR_IN = 140, NEAR_OUT = 165;  // מעבר בין רמות הפירוט (עם היסטרזיס)
const DOOR_R = 3.2, CAR_R = 16, MIN_SHOW = 450, GROUND = 2.9, CEIL = 2.75;
const OV_BG = 'radial-gradient(ellipse at 50% 40%,#5a4128 0%,#2c1e12 55%,#150d07 100%)';
const WALNUT = 0x5d3d28;
const VIEW_IN = 1000; // מבפנים, דרך החלונות, העיר נראית עד כאן (ב-low): פחות קריאות ציור, והרחוק נמוג לצבע האופק
const round = (v) => Math.round(v * 100) / 100;

export function createNeighbor({ ctx, api, call, say, setHint, mat }) {
  let cfg = null, Hb = 0, group = null, far = null, near = null, win = null, entrance = null, innerG = null;
  let map = null, field = null, nearOn = 0, readyAt = 0, lod = 'far', LOAD = null, pre = null, dead = false; // nearOn: 0 עוד לא, 1 נטען, 2 מוכן
  let inside = false, entering = false, leaving = null, V = null, walker = null, view = null, savedNear = null, stateNow = null, tT = 0;
  let exits = [], at = 0, pathStart = null, lastVeh = null, acts = null, hintKey = '', fails = 0, stale = false; // fails — כמה פעמים ברצף הבית לא נטען; stale — לבקש את הקבצים מהרשת ולא מהמטמון
  const stats = { far: 0, near: 0, interior: 0 }, _pos = {}, pose = { x: 0, z: 0, y: 0, foot: true }, poseIn = { x: 0, z: 0, y: 0 }, tmp = new THREE.Vector3();
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46, seatBack: 0 };

  const toWorld = (x, y, z) => { const c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY); return { x: cfg.origin[0] + x * c + z * s, y: Hb + y, z: cfg.origin[1] - x * s + z * c }; };
  const toLocal = (X, Z) => { const c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY), dx = X - cfg.origin[0], dz = Z - cfg.origin[1]; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
  const headingWorld = (yaw) => { let h = yaw - cfg.rotY; h %= Math.PI * 2; if (h < 0) h += Math.PI * 2; return h; };
  const terrain = (X, Z) => { const w = api('world'), h = w && w.heightAt ? w.heightAt(X, Z) : 0; return Number.isFinite(h) ? h : 0; };
  const wanted = () => (call('police', 'wanted') || 0) > 0;
  const hint = (key, h) => { if (key === hintKey) return; hintKey = key; setHint(h); };

  // הסף: מי שהולך אל דלת פתוחה עובר בה — מותר לעמוד עד 0.3 מ' מעבר לקו, ושם הדלת מעבירה אותו (go)
  const past = (sign) => (x, z, h) => exits.some((e) => { if (Math.abs(h - e.y) > 0.5 || (sign > 0 && e.locked)) return false; const dx = x - e.at[0], dz = z - e.at[1], d = (dx * e.out[0] + dz * e.out[1]) * sign, s = Math.abs(-dx * e.out[1] + dz * e.out[0]); return d <= 0.02 && d > -0.32 && s < e.halfW + 0.12; });

  // ---------- ה-POI: המיקום שלו הוא תחילת השביל מול הרחוב (לשם ה-GPS מוביל), והדלת — ב-door ----------
  function poi() {
    const d = exits[0]; if (!d) return null; const g = pathStart || d.stand;
    return { id: POI.id, kind: POI.kind, name: POI.name, x: round(g.x), z: round(g.z), heading: round(g.heading ?? d.stand.heading), radius: POI.radius, building: null, door: { x: round(d.stand.x), z: round(d.stand.z), heading: round(d.stand.heading) } };
  }
  function findPathStart(ground) {
    const W = api('world'); if (!W || !W.nearestRoad || !cfg.drive || !cfg.drive.length) return null;
    let best = null;
    for (const q of cfg.drive) { const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2; for (const [lx, lz, nx, nz] of [[cx, q.z1, 0, 1], [cx, q.z0, 0, -1], [q.x1, cz, 1, 0], [q.x0, cz, -1, 0]]) { const w = toWorld(lx, 0, lz), r = W.nearestRoad(w.x, w.z, 80); if (r && (!best || r.dist < best.d)) best = { d: r.dist, lx, lz, nx, nz, q }; } }
    if (!best || best.d > 40) return null;
    const gw = toWorld(best.lx + best.nx * 1.5, 0, best.lz + best.nz * 1.5), e0 = toWorld(best.lx, 0, best.lz), dl = cfg.door; // 1.5 מ' מעבר לקצה השביל
    // השלט: בצד השביל, פונה לרחוב; החץ — לצד של הדלת כפי שרואים מהרחוב
    const sd = best.nz !== 0 ? [best.q.x0 - 1.6, best.q.x1 + 1.6] : [best.q.z0 - 1.6, best.q.z1 + 1.6]; let sx, sz;
    if (best.nz !== 0) { sx = Math.abs(sd[0] - dl.x) > Math.abs(sd[1] - dl.x) ? sd[0] : sd[1]; sz = best.lz - best.nz * 0.8; } else { sz = Math.abs(sd[0] - dl.z) > Math.abs(sd[1] - dl.z) ? sd[0] : sd[1]; sx = best.lx - best.nx * 0.8; }
    const arrow = (dl.x - sx) * best.nz + (dl.z - sz) * -best.nx >= 0 ? 1 : -1, hdg = Math.atan2(gw.x - e0.x, -(gw.z - e0.z));
    return { gps: { x: gw.x, z: gw.z, heading: (hdg + Math.PI) % (Math.PI * 2) }, sign: { x: sx, z: sz, y: ground(sx, sz), ry: Math.atan2(best.nx, best.nz), arrow } };
  }

  // ---------- מבחוץ ----------
  function buildFar(P) {
    group = new THREE.Group(); group.name = 'home'; group.position.set(cfg.origin[0], Hb, cfg.origin[1]); group.rotation.y = cfg.rotY;
    far = new THREE.Mesh(extGeometry(P, 'far'), mat); far.name = 'home-far'; far.userData.shadowMinDist = 0; far.castShadow = far.receiveShadow = true;
    stats.far = far.geometry.index.count / 3; group.add(far);
    const ground = (x, z) => { const w = toWorld(x, 0, z); return terrain(w.x, w.z) - Hb; }, ps = findPathStart(ground);
    pathStart = ps ? ps.gps : null;
    try { entrance = buildEntrance({ door: cfg.door, sign: ps ? ps.sign : null }); entrance.group.visible = false; group.add(entrance.group); } catch (e) { ctx.warn('home', 'entrance: ' + (e && e.message)); }
    group.updateMatrixWorld(true);
  }
  // הקירות סביב החניה והרחבה — לרכבים (הולך הרגל: field7.js, ולכן מזהה "vol:")
  let walled = false;
  function walls() {
    const C = api('city'); if (!C || !C.addSolid) return; walled = true;
    const box = (x0, z0, x1, z1, y0, y1) => { const a = toWorld(x0, 0, z0), b = toWorld(x1, 0, z1); try { C.addSolid({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z), y0: Hb + y0, y1: Hb + y1, h: y1 - y0, id: 'vol:' + POI.id + ':' + x0 + ',' + z0, rail: true }); } catch { /* */ } };
    box(-10.4, -9.9, 9.4, -8.9, 0, 9); box(-10.4, -16.3, -10.1, -9.9, 0, DECK + 0.8);
    // הקירות התומכים של החצר, מהצד של הכבישים שלמטה: קטעים של עד 1.5 מ', מהקו החיצוני 0.3 מ' פנימה
    for (let i = 0; i < LOT.length; i++) {
      const p = LOT[i], q = LOT[(i + 1) % LOT.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5); if (Math.max(p[1], q[1]) < -9) continue;
      for (let k = 0; k < n; k++) {
        const ax = p[0] + ((q[0] - p[0]) * k) / n, az = p[1] + ((q[1] - p[1]) * k) / n, bx = p[0] + ((q[0] - p[0]) * (k + 1)) / n, bz = p[1] + ((q[1] - p[1]) * (k + 1)) / n, s = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
        const X = [Math.min(ax, bx), Math.max(ax, bx)], Z = [Math.min(az, bz), Math.max(az, bz)]; if (s) Z[0] -= 0.3; else X[ax < 0 ? 1 : 0] += ax < 0 ? 0.3 : -0.3;
        box(+X[0].toFixed(2), +Z[0].toFixed(2), +X[1].toFixed(2), +Z[1].toFixed(2), -7, 1);
      }
    }
  }
  function mountNear(G, W) {
    if (dead) return;
    near = new THREE.Mesh(G.near, mat); near.name = 'home-near'; win = new THREE.Mesh(G.glass, mat); win.name = 'home-near-glass';
    for (const m of [near, win]) { m.castShadow = m.receiveShadow = true; m.visible = false; group.add(m); }
    stats.near = (G.near.index.count + G.glass.index.count) / 3;
    for (const e of exits) if (e.leaf) { e.lm = createDoorLeaf({ mat, x: e.leaf.x, y: e.y, z: e.leaf.z, ry: e.leaf.ry, w: e.leaf.w, h: e.leaf.h, color: e.id === 'main' ? WALNUT : 0x25292b, boards: e.id === 'main' }); e.lm.group.visible = false; group.add(e.lm.group); }
    group.updateMatrixWorld(true);
    map = walkMap(W);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of cfg.lot) { const w = toWorld(p[0], 0, p[1]); x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); z0 = Math.min(z0, w.z); z1 = Math.max(z1, w.z); }
    field = addVolume(createField7(map, { toLocal, base: Hb, past: past(1), bounds: { minX: x0 - 1, maxX: x1 + 1, minZ: z0 - 1, maxZ: z1 + 1 } }));
    for (const e of exits) { // איפה עומדים אחרי המעבר: מול הדלת, עד 1.2 מ' מהסף
      const at = (sg, ok, far = 1.2) => { for (let d = far; d > 0.35; d -= 0.1) { const x = e.at[0] + e.out[0] * d * sg, z = e.at[1] + e.out[1] * d * sg, h = map.height(x, z, e.y); if (h != null && ok(x, z, h)) return { x, z, h }; } const x = e.at[0] + e.out[0] * 1.2 * sg, z = e.at[1] + e.out[1] * 1.2 * sg; return map.near(x, z, e.y, 1, ok) || { x, z, h: e.y }; };
      const a = at(1, (x, z, h) => !map.inside(x, z, h)), b = at(-1, (x, z, h) => map.inside(x, z, h)), w = toWorld(a.x, 0, a.z);
      e.stand = { x: w.x, z: w.z, y: Hb + a.h, heading: headingWorld(Math.atan2(e.out[0], -e.out[1])) }; e.enter = { x: b.x, z: b.z, h: b.h, yaw: Math.atan2(-e.out[0], e.out[1]) };
      const c = at(1, (x, z, h) => !map.inside(x, z, h), e.far || 1.2), v = toWorld(c.x, 0, c.z); e.leave = { ...e.stand, x: v.x, z: v.z, y: Hb + c.h }; // ביציאה — רחוק מעט יותר, שלמצלמה יהיה מקום מאחור
    }
    nearOn = 2;
  }
  // הרשת הקרובה ומפת ההליכה: אחרי העלייה, ב-Worker, ורק כשלא נוהגים (בנסיעה לא נטען ולא נבנה כלום)
  // עד שהיא כאן: המגרש סגור בקו שלו (waitField), עם הסבר על המסך. קודם מי שנכנס לשביל הוחזר לרחוב בלי מילה, שוב ושוב
  const RETRY = [1500, 3000, 6000, 12000, 20000];
  const waitField = () => ({ id: POI.id, minX: cfg.origin[0] - 16, maxX: cfg.origin[0] + 15, minZ: cfg.origin[1] - 18, maxZ: cfg.origin[1] + 14, field: {
    floor: (x, z, y, b) => b, ray: () => Infinity,
    move(x0, z0, x, z, y, r, out) {
      out.x = x; out.z = z; if (!inLot(x, z, 0.3) || inLot(x0, z0, 0.3)) return; // מי שכבר בפנים (טעינת שמירה) — stepOut
      if (!inLot(x, z0, 0.3)) out.z = z0; else if (!inLot(x0, z, 0.3)) out.x = x0; else { out.x = x0; out.z = z0; }
    } } });
  async function loadNear() {
    nearOn = 1;
    try {
      const o = { fresh: stale }, [a, b] = await Promise.all([ctx.data.text('home/n7_near.nv', o), ctx.data.text('home/n7_walk.nv', o)]); if (!a || !b) throw new Error('חסר קובץ');
      const G = await offload('n7.near', { text: a }), W = await openPack(b);
      const wait = async () => { while (!dead && driving(ctx)) await new Promise((r) => setTimeout(r, 300)); };
      await wait(); if (dead) return;
      const r = call('render', 'renderer'); if (r) for (const g of [G.near, G.glass]) { uploadGeometry(r, g); await new Promise((q) => setTimeout(q, 30)); await wait(); }
      mountNear(G, W); fails = 0; stale = false;
    } catch (e) { nearOn = 0; stale = true; readyAt = performance.now() + RETRY[Math.min(fails++, RETRY.length - 1)]; ctx.warn('home', 'n7: ' + (e && e.message)); }
  }

  // ---------- מבפנים ----------
  function* buildIn(S) {
    const o = { fresh: stale }, get = (n) => ctx.data.text('home/n7_' + n + '.nv', o);
    let B, G, T;
    if (S.sync) { B = floorNow(pre.B); G = floorNow(pre.G); T = pre.T; } else {
      const t = yield Promise.all(['basement', 'ground', 'tex'].map(get)); if (t.some((x) => !x)) throw new Error('חסרים נתוני הפנים');
      yield 0.25;
      const jobs = [S.job('n7.floor', { text: t[0] }), S.job('n7.floor', { text: t[1] }), S.job('n7.tex', { text: t[2] })]; for (const j of jobs) if (j.catch) j.catch(() => {});
      yield S.CLOSE; S.label('נתונים (Worker)');
      B = yield jobs[0]; yield 0.45; G = yield jobs[1]; yield 0.6; T = yield jobs[2]; yield 0.7;
    }
    S.label('כרטיס');
    const M = createN7Materials(), g = new THREE.Group(); g.name = 'home-inside';
    const mk = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; if (m === M.glass) o.renderOrder = 2; else o.userData.tcFirst = true; g.add(o); return o; };
    const v = { g, grid: B.grid };
    // כל שלב בצעד משלו — אף אחד לא ארוך מפריים
    v.mesh = mk(joinFloors(B.main, G.main, B.stair, G.stair), M.mat, 'n7-inside'); yield;
    v.glass = mk(joinFloors(B.glass, G.glass), M.glass, 'n7-inside-glass'); v.parts = createParts([...B.parts, ...G.parts]); yield;
    v.lm = lightMap(B, G); v.wm = wallMap(B, G); v.tex = atlasTexture(T); yield;
    const r = call('render', 'renderer');
    if (r && !S.sync) { // האטלס (‏~14 מ"ב) — שכבות־שכבות
      const t = v.tex, n = t.image.depth, K = 6; for (let i = 0; i < n; i += K) { for (let k = i; k < Math.min(n, i + K); k++) t.addLayerUpdate(k); t.needsUpdate = true; r.initTexture(t); yield; } // generateMipmaps לא משתנה בין המנות: הוא חלק ממפתח הטקסטורה ב-three, וכל שינוי יצר טקסטורה חדשה וריקה (הבית היה בלי רצפה)
      r.initTexture(v.lm); r.initTexture(v.wm); r.initTexture(v.parts.tex); yield 0.85;
    }
    plug(v);
    if (!S.sync) yield* S.warm(g);
    return v;
  }
  const drop = (v) => { v.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); v.tex.dispose(); v.lm.dispose(); v.wm.dispose(); v.parts.dispose(); };
  function plug(v) { const u = N7.u, q = v.grid; plugTexture(u.uTx, v.tex); plugTexture(u.uMp, v.lm); plugTexture(u.uWl, v.wm); u.uWlR.value.set(16 / v.wm.image.width, 16 / v.wm.image.height); u.uPt.value = v.parts.tex; u.uMpR.value.set(q.x0, q.z0, 1 / (q.W * q.cell), 1 / (q.H * q.cell)); group.updateMatrixWorld(true); u.uInv.value.copy(group.matrixWorld).invert(); }

  function enter(i = 0) {
    if (!group || inside || entering) return false;
    if (wanted()) { say('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    if (ctx.sync && nearOn !== 2) return false;
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    const t0 = performance.now(); at = i;
    if (!ctx.sync) return enterSoon(t0);
    let v = null; try { v = LOAD.ensureNow(); } catch (e) { ctx.warn('בניית הפנים נכשלה', e && e.message); }
    if (!v) return false;
    mount(v, t0); call('ui', 'fade', false, 500); return true;
  }
  // הפנים: קובץ שהגיע פגום — עוד ניסיון אחד מאחורי אותו מסך, ישר מהרשת
  async function build(ov) {
    try { return await LOAD.ensure({ onProgress: ov.progress }); } catch (e) { if (dead || (e && e.late)) throw e; ctx.warn('בניית הפנים: ניסיון נוסף', e && e.message); stale = true; return LOAD.ensure({ onProgress: ov.progress }); }
  }
  async function enterSoon(t0) {
    entering = true; hint('', null); call('player', 'setControlEnabled', false);
    const ov = showOverlay('בית השכן', 'הבית של יוסף · נכנסים…', 0.1, { quick: LOAD.ready() && nearOn === 2, engine: ctx.engine, row: ['סלון', 'מטבח', 'ספרייה', 'חדרי שינה'], icon: '🏠', bg: OV_BG });
    let v = null;
    try { if (!nearOn) loadNear(); for (let k = 0; k < 200 && nearOn !== 2 && !dead; k++) { await new Promise((r) => setTimeout(r, 100)); if (!nearOn && performance.now() > readyAt) loadNear(); } if (nearOn === 2) v = await build(ov); await ov.shown; } catch (e) { stale = true; ctx.warn('בניית הפנים נכשלה', e && e.message); }
    entering = false;
    if (!v || !group) { if (v) LOAD.release(); ov.close(0); call('player', 'setControlEnabled', true); if (group) say('הבית עוד לא נטען מהרשת. עומדים ליד הדלת רגע, והולכים שוב פנימה', 'home', 6000); return false; }
    stale = false;
    mount(v, t0); ov.uncover(); await settled(ctx); ov.close(Math.max(0, MIN_SHOW - (performance.now() - t0)));
    return true;
  }
  function mount(v, t0) {
    V = v; innerG = v.g; group.add(innerG); plug(v); v.parts.reset();
    walker = createWalker7(map, past(-1)); const e = exits[at]; walker.place(e.enter.x, e.enter.z, e.enter.h, e.enter.yaw);
    view = makeView(); acts = createActions7({ ctx, group, walker, map, parts: v.parts, say });
    inside = true; showInside(); floors();
    call('player', 'teleport', e.stand.x, e.stand.z, e.stand.heading); call('player', 'setControlEnabled', false);
    const cam = call('render', 'camera'); if (cam) { savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); } call('render', 'setViewMax', VIEW_IN); call('render', 'setIndoor', true);
    ctx.emit('home:entered', { poi: POI.id, house: 'neighbor', ms: Math.round(performance.now() - t0) });
    hint('', null); say('ביקור אצל השכן · יוצאים בהליכה, בכל דלת · E — לפתוח ארונות ומגירות', 'home', 4200);
  }
  function showInside() { near.visible = true; win.visible = false; far.visible = false; lod = 'near'; for (const e of exits) if (e.lm) e.lm.group.visible = false; }
  // הקומה של יוסף, ומהשנייה — רק מה שרואים דרך המדרגות: ליד הפתח כולה, מרחוק יותר רק חדר המדרגות
  function floors() {
    const s = walker.st, up = s.h > 1.45, d = Math.hypot(s.x + 1.3, s.z - 0.8), all = d < 2.2 || (s.h > 0.5 && s.h < 2.7), some = all || d < 9.5;
    const c = V.mesh.geometry.userData.cut, q = V.glass.geometry.userData.cut, a = up ? (all ? 0 : some ? 1 : 2) : 0, b = up || all ? 4 : some ? 3 : 2;
    V.mesh.geometry.setDrawRange(c[a], c[b] - c[a]); const g0 = up && !some ? q[2] : 0, g1 = up || some ? q[4] : q[2]; V.glass.geometry.setDrawRange(g0, g1 - g0);
    stats.interior = (c[b] - c[a] + g1 - g0) / 3;
  }

  function exit({ smooth = false, door = null } = {}) {
    if (!inside) return false; if (door != null) at = door;
    if (smooth && !ctx.sync) { if (leaving) return true; hint('', null); const ov = leaving = showOverlay('בית השכן', 'יוצאים…', 0, { quick: true, engine: ctx.engine, row: ['להתראות'], icon: '🏠', bg: OV_BG }); ov.shown.then(() => { if (leaving === ov) { swapOut(); ov.close(0); } }); return true; }
    swapOut(); return true;
  }
  function swapOut() {
    if (leaving) { leaving.close(0); leaving = null; }
    inside = false; if (view) { view.release(); view = null; } if (acts) { acts.dispose(); acts = null; }
    if (innerG) { group.remove(innerG); innerG = null; } heroBack(); V = null; walker = null; stats.interior = 0; LOAD.release();
    win.visible = true; for (const e of exits) if (e.lm) { e.lm.group.visible = true; e.lm.set(0); }
    call('render', 'setCameraOverride', null); call('render', 'setViewMax', null); call('render', 'setIndoor', false); const cam = call('render', 'camera'); if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); savedNear = null; }
    const e = exits[at], o = e.leave || e.stand; call('player', 'teleport', o.x, o.z, o.heading, o.y); call('player', 'setControlEnabled', true);
    hint('', null); ctx.emit('home:exited', { poi: POI.id, house: 'neighbor' });
  }
  function makeView() {
    const v3 = new THREE.Vector3(), up = () => walker && walker.st.h >= 1.45, hole = (x, z) => x > -2.66 && x < 0.1 && z > -0.03 && z < 1.61;
    return createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.copy(group.localToWorld(v3.set(x, y, z))), heading: headingWorld,
      // המצלמה לא יוצאת מהבית, גם לא דרך דלת פתוחה מאחורי יוסף
      block: (x, z, y) => { const g = y > GROUND + 0.4 || up(), h = g ? GROUND : 0; return map.tall(x, z, g) || !(map.inside(x - 0.14, z, h) && map.inside(x + 0.14, z, h) && map.inside(x, z - 0.14, h) && map.inside(x, z + 0.14, h)); },
      ceiling: (x, z, y) => (up() || y > GROUND || hole(x, z) ? GROUND + CEIL : CEIL),
      floor: (x, z, y) => { let b = null; for (const h of map.heights(x, z)) if (h <= y + 0.01 && (b == null || h > b)) b = h; return b ?? (y > GROUND ? GROUND : 0); }, layer: 0,
    });
  }

  // ---------- צעד ----------
  // המגרש בלי החניה: לשם רכב לא נכנס (החניה והרחבה לפניה — פתוחות)
  const LOW_LOT = [[-10.3, -9.9]].concat(LOT.filter(([, z]) => z > -9.95));
  const inLot = (X, Z, pad) => { const l = toLocal(X, Z); if (pointIn(l.x, l.z, LOW_LOT)) return true; for (const [a, b] of [[pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (pointIn(l.x + a, l.z + b, LOW_LOT)) return true; return false; };
  function stepOut(dt) {
    const P = api('player'), p = P && (P.positionInto ? P.positionInto(_pos) : P.position && P.position()); if (!p) return;
    if (!nearOn && performance.now() > readyAt && !driving(ctx) && !ctx.sync && !(ctx.engine && ctx.engine.covered)) loadNear();
    const d0 = Math.hypot(p.x - cfg.origin[0], p.z - cfg.origin[1]); if (!walled) walls();
    if (nearOn === 2) LOAD.approach(Math.max(0, d0 - 10));
    if (d0 > 45) { if (hintKey) hint('', null); for (const e of exits) { e.dIn.step(dt, null); if (e.lm) e.lm.set(e.dIn.amount); } if (call('player', 'mode') === 'drive') lastVeh = { x: p.x, z: p.z }; return; }
    const mode = call('player', 'mode');
    if (mode === 'drive') { const id = call('player', 'vehicle'); const VA = api('vehicles').air; if (id != null && VA && VA.is && VA.is(id)) lastVeh = null; /* כלי טיס: הקירות נבדקים בטיסה עצמה */ else if (id != null && inLot(p.x, p.z, 0.9)) { if (lastVeh) call('vehicles', 'teleport', id, { x: lastVeh.x, z: lastVeh.z, heading: p.heading }); } else lastVeh = { x: p.x, z: p.z }; }
    else if (nearOn !== 2 && inLot(p.x, p.z, 0.1)) { const w = exits[0].stand; if (Math.hypot(p.x - w.x, p.z - w.z) > 0.6) call('player', 'teleport', pathStart ? pathStart.x : w.x, pathStart ? pathStart.z : w.z, p.heading); } // המפה עוד לא נטענה
    pose.x = p.x; pose.z = p.z; pose.y = p.y; pose.foot = mode === 'foot';
    for (const e of exits) { e.dIn.step(dt, pose); if (entering || inside) return; e.locked = !!e.dIn.locked; if (e.lm) e.lm.set(e.dIn.amount); }
    const dd = Math.hypot(p.x - exits[0].stand.x, p.z - exits[0].stand.z);
    if (mode === 'drive' && dd < CAR_R && Math.abs(p.kmh || 0) < 6) hint('car', { keys: ['E'], text: 'לצאת מהרכב', sub: 'לבית השכן נכנסים ברגל, בדלת' }); else if (nearOn !== 2 && mode === 'foot' && inLot(p.x, p.z, 1.6)) hint(fails > 1 ? 'wait2' : 'wait', fails > 1 ? { keys: [], text: 'הבית לא מגיע מהרשת', sub: 'מנסים שוב לבד · אפשר לחכות כאן' } : { keys: [], text: 'בית השכן נטען…', sub: 'עוד רגע השביל נפתח' }); else if (hintKey) hint('', null);
  }
  function stepIn(dt) {
    const input = ctx.input, st = walker.st; if (view) view.step();
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0), turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const busy = acts.step(dt, fwd, turn);
    if (!busy) walker.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    for (const p of V.parts.list) if (p.w) { const y0 = p.f === 'ground' ? GROUND : 0, d = Math.abs(st.h - y0) < 1 ? Math.hypot(st.x - p.c[0], st.z - p.c[2]) : 9; if (d < 1.25) p.to = 1; else if (d > 1.7) p.to = 0; }
    V.parts.step(dt); floors();
    poseIn.x = st.x; poseIn.z = st.z; poseIn.y = st.h; poseIn.yaw = st.yaw;
    for (const e of exits) { e.dOut.step(dt, poseIn); if (!inside || leaving) return; }
    const h = acts.hint(); hint(h ? h.id : '', h ? h.prompt : null);
  }

  return {
    id: POI.id, poiId: POI.id,
    async init(c, farText) {
      cfg = c; Hb = cfg.base; createN7Materials();
      exits = cfg.exits.map((e, i) => { const w = toWorld(e.at[0], e.y, e.at[1]), n = toWorld(e.at[0] + e.out[0], e.y, e.at[1] + e.out[1]), o = arrive(e.at, e.out, 'exit'), s = toWorld(o.x, 0, o.z);
        return { ...e, stand: { x: s.x, z: s.z, y: Hb + e.y, heading: headingWorld(Math.atan2(e.out[0], -e.out[1])) }, sill: { x: w.x, z: w.z, out: [n.x - w.x, n.z - w.z] }, locked: false,
          dIn: walkDoor(ctx, { id: 'neighbor_home' + (i ? '-' + e.id : ''), name: 'בית השכן', at: [w.x, w.z], out: [n.x - w.x, n.z - w.z], halfW: e.halfW, y: w.y, vis: e.leaf ? e.leaf.w : 0, spots: () => exits.map((q) => q.sill), side: 'enter', go: () => { enter(i); } }),
          dOut: walkDoor(ctx, { id: 'neighbor_home-exit' + (i ? '-' + e.id : ''), at: e.at, out: e.out, halfW: e.halfW, y: e.y, side: 'exit', go: () => { exit({ smooth: true, door: i }); } }) }; });
      buildFar(await openPack(farText)); if (!ctx.sync) addVolume(waitField());
      LOAD = createInteriorLoader(ctx, { id: 'home', build: buildIn, drop });
      if (ctx.sync) { // בדיקות דטרמיניסטיות: הכול מוכן כבר בעלייה, והכניסה סינכרונית
        const [n, w, b, g, t] = await Promise.all(['near', 'walk', 'basement', 'ground', 'tex'].map((k) => ctx.data.text('home/n7_' + k + '.nv').then((x) => (k === 'tex' ? texData(x) : openPack(x)))));
        pre = { B: b, G: g, T: t }; mountNear({ near: extGeometry(n, 'near'), glass: extGeometry(n, 'glass') }, w);
      }
      readyAt = performance.now() + 2500;
    },
    group: () => group, probe: () => [N7.mat, N7.glass],
    meshes: () => [far, near, win].filter(Boolean),
    update(dt) { if (entering || leaving) return; if (inside) stepIn(dt); else stepOut(dt); },
    frame(nf, real) {
      if (inside) { n7Light(nf); lightYosef(call('render', 'scene'), nf); }
      const cam = call('render', 'camera');
      if (!inside && cam) {
        const d = cam.position.distanceTo(group.getWorldPosition(tmp)); if (lod === 'far' && d < NEAR_IN) lod = 'near'; else if (lod === 'near' && d > NEAR_OUT) lod = 'far';
        const n = lod === 'near' && nearOn === 2; far.visible = !n; if (near) near.visible = win.visible = n; for (const e of exits) if (e.lm) e.lm.group.visible = n;
      }
      if (entrance) { entrance.group.visible = !inside && lod === 'near'; if (entrance.group.visible) entrance.update(nf); }
      if (inside && walker) {
        const m = ctx.input.mouse ? ctx.input.mouse() : null; if (m && (m.dx || m.dy)) walker.look(m.dx * 0.0025, -m.dy * 0.0022);
        const s = walker.st; wst.x = s.x; wst.z = s.z; wst.y = s.eyeY - EYE; wst.eyeY = s.eyeY; wst.yaw = s.yaw; wst.pitch = s.pitch; wst.speed = s.speed; wst.run = s.speed > 2.5 ? 1 : 0; wst.seated = false; wst.seatBack = 0;
        if (acts) acts.frame(wst, real); if (view) view.frame(wst, real || 1 / 60);
      }
    },
    inside: () => inside, busy: () => entering || !!leaving, lod: () => lod, walker: () => (walker ? walker.st : null), stats: () => stats, view: () => view, calls: () => (inside ? 3 : lod === 'near' && nearOn === 2 ? 4 : 1),
    walkTo(x, z, yaw, level) { if (!inside || !walker) return false; const want = level === 'ground' ? GROUND : level === 'basement' ? 0 : walker.st.h, q = map.near(x, z, want, 0.8, (a, b, h) => map.inside(a, b, h)); if (!q) return false; walker.place(q.x, q.z, q.h, Number.isFinite(yaw) ? yaw : walker.st.yaw); floors(); return true; },
    dispose() { dead = true; if (inside) exit(); removeVolume(POI.id); if (LOAD) LOAD.drop(); if (entrance) entrance.dispose(); if (group) group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const e of exits) { e.dIn.dispose(); e.dOut.dispose(); } },
    api: {
      poi, enter: (i) => enter(i || 0), exit: (o) => exit(o),
      info() { if (!group) return null; const pk = cfg.parking ? toWorld(cfg.parking.x, 0, cfg.parking.z) : null, c = toWorld(-4, 0, 0), b = toWorld(cfg.bed.x, GROUND, cfg.bed.z), d = exits[0].stand; return { x: round(c.x), z: round(c.z), base: round(Hb), rotY: cfg.rotY, door: { x: round(d.x), z: round(d.z), heading: round(d.heading) }, parking: pk ? { x: round(pk.x), z: round(pk.z), heading: round(headingWorld(cfg.parking.headingLocal || 0)) } : null, bed: { x: round(b.x), y: round(b.y), z: round(b.z) }, inside, lod, near: nearOn === 2 }; },
      nearDoor() { const p = call('player', 'position'); return !!(group && !inside && p && Math.hypot(p.x - exits[0].stand.x, p.z - exits[0].stand.z) < DOOR_R); },
      sill: (i = 0) => { const e = exits[i]; return e ? { x: e.sill.x, z: e.sill.z, y: Hb + e.y, out: e.sill.out.slice(), inside: { at: e.at.slice(), out: e.out.slice() }, amount: inside ? e.dOut.amount : e.dIn.amount } : null; },
      exits: () => exits.map((e) => e.id), stats: () => ({ ...stats }),
      toWorld, toLocal, map: () => map, parts: () => (V ? V.parts.list.map((p) => ({ i: p.i, k: p.k, f: p.f, u: p.u || null, c: p.c, t: round(p.t), to: p.to })) : []), acts: () => (acts ? acts.debug() : null),
    },
  };
}

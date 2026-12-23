// בית השחקן (r3-home8) — הבית החדש והנפרד, מזרחית לבית השכן: 8 רמות חוץ ו-8 רמות פנים שנקנות בנפרד (המחירים מהמשחק הקודם),
// מוסך שגדל מחניה אחת ל-12 — והרכבים של השחקן (economy.ownedVehicles) חונים בו באמת, "הצץ ברמה הבאה" לפני קנייה, שמירה וטעינה.
// הבקר הזה משותף ל-home/index.js (שם גם בית השכן, שנשאר בדיוק כמו שהוא): נתונים ובנייה נפרדים, חומר ומבנה משותפים.
import * as THREE from 'three';
import { computeLayout } from './layout.js';
import { buildHouse8, buildHouse8Far } from './shell.js';
import { LEVELS, MAX_LEVEL, priceOf, level as levelOf } from './levels.js';
import { HOME_UNIFORMS } from '../material.js';
import { pointIn } from '../geom.js';
import { buildInterior8, roomCenter } from './interior8.js';
import { createWalker8 } from './walker8.js';
import { EYE as EYE8 } from '../walker.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { ACTIONS } from '../../../core/input.js';
import { createInteriorView, segBoxBlock } from '../../../shared/interior_cam.js';
import { createActionMarks } from '../../../shared/interior_surf.js';
import { INSIDE, mountInside, unmountInside } from '../inside.js'; // interior_surf

// שם המקש של פעולה (מהמיפוי של core/input — אחרי החלפת המקשים E/F הטקסטים מתעדכנים מעצמם)
const keyOf = (a) => { const k = (ACTIONS[a] || [])[0] || ''; return k.startsWith('Key') ? k.slice(3) : k; };
const AK = () => keyOf('action'), UK = () => keyOf('use');

const NEAR_IN = 170, NEAR_OUT = 195;
const DOOR_R = 3.2;
const CARS_R = 175;      // קרוב מזה — הרכבים של השחקן חונים במוסך
const PEEK_S = 14;       // משך ההצצה (שניות) — או E / F לחזרה

export function createHouse8(env) {
  const { ctx, api, call, hint, say } = env;
  let cfg = null, mat = null, glassMat = null;
  let group = null, near = null, nearGlass = null, far = null, sign = null;
  let layout = null, built = null, Y0 = 0;
  let ext = 1, int = 1;
  let lod = 'far';
  let doorW = null, doorOutW = null, wdIn = null, heliMesh = null, padFree = false;
  let blockW = [];
  let farR2 = 0;
  let lastValid = null, lastVeh = null, prevMode = null, hintKey = '';
  let carsT = 0, wasNear = false;
  const parked = new Map(); // מזהה דגם → vid (רכבים שהועברו לחניות)
  let peekS = null;          // { kind, n, t, group, prev }
  let stats = { far: 0, near: 0 };
  // הפנים (נבנה רק כשנכנסים — כמו בבית השכן)
  let inside = false, I = null, walker = null, inner = null, marks = null, savedNear = null, actKey = '', actNow = null;
  // r3-interior-cam: המצלמה מאחור (רואים את יוסף) / גוף ראשון — src/shared/interior_cam.js
  let view = null;
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  // הקומה שבה המצלמה עובדת: הקומה של ההולך, ובטיפוס — לפי הגובה (מעבר באמצע המהלך)
  const camFloor = () => { const st = walker.st; let f = 0; for (let k = 0; k < I.nf; k++) if (I.floors[k].y0 <= st.h + 0.6) f = k; return st.climb ? f : st.f; };
  function makeView() {
    const blocks = I.floors.map((L) => segBoxBlock(L.segs, L.boxes, 0.2)); // רהיטים בלי top — לא חוסמים את המצלמה
    return createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.set(cfg.origin[0] + x, Y0 + y, cfg.origin[1] + z),
      block: (x, z, y) => blocks[camFloor()](x, z, y),
      ceiling: () => I.floors[camFloor()].yc,
      floor: () => I.floors[camFloor()].y0,
      layer: 0,
    });
  }
  const tmp = new THREE.Vector3();

  const terrain = (X, Z) => { const w = api('world'); const h = w && w.heightAt ? w.heightAt(X, Z) : 0; return Number.isFinite(h) ? h : 0; };
  const toW = (x, z) => ({ x: cfg.origin[0] + x, z: cfg.origin[1] + z });
  const toL = (X, Z) => ({ x: X - cfg.origin[0], z: Z - cfg.origin[1] });
  const ground = (x, z) => terrain(cfg.origin[0] + x, cfg.origin[1] + z) - Y0;
  const round = (v) => Math.round(v * 100) / 100;

  function makeSign() {
    // לוחית בשער: "הבית שלי" + הרמה (קנבס — מצויר בקוד)
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1f3d2c'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#d9c38a'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232);
    g.fillStyle = '#f6efdc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = '700 84px Arial, sans-serif'; g.fillText('הבית שלי', 256, 100);
    g.font = '600 40px Arial, sans-serif'; g.fillStyle = '#d9c38a'; g.fillText(levelOf(ext).name + ' · רמה ' + ext, 256, 186);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.name = 'house8-sign';
    return m;
  }

  function build(n) {
    layout = computeLayout(cfg, n);
    built = buildHouse8(layout, cfg, ground);
    const farG = buildHouse8Far(layout, cfg, ground, built.bases);
    stats = { near: built.tris, far: farG.tris };
    if (!group) {
      group = new THREE.Group(); group.name = 'house8';
      group.position.set(cfg.origin[0], Y0, cfg.origin[1]);
    }
    for (const m of [near, nearGlass, far, sign]) if (m) { group.remove(m); m.geometry.dispose(); if (m === sign) { m.material.map.dispose(); m.material.dispose(); } }
    near = new THREE.Mesh(built.main, mat); near.name = 'house8-near';
    nearGlass = new THREE.Mesh(built.glass, mat); nearGlass.name = 'house8-near-glass';
    if (heliMesh) { heliMesh.geometry.dispose(); heliMesh = null; }
    if (built.heli) { heliMesh = new THREE.Mesh(built.heli, mat); heliMesh.name = 'house8-heli'; heliMesh.castShadow = true; heliMesh.visible = !padFree; near.add(heliMesh); }
    far = new THREE.Mesh(farG.main, mat); far.name = 'house8-far';
    for (const m of [near, nearGlass, far]) { m.castShadow = true; m.receiveShadow = true; }
    nearGlass.castShadow = false; // זכוכית דקה — בלי מעבר צל (חוסך קריאות בכל שכבת צל)
    far.userData.shadowMinDist = 0;
    sign = makeSign();
    const gx = layout.gate.x - 0.32, gz = layout.gate.z1;
    sign.position.set(gx, ground(gx, gz) + 1.15, gz);
    sign.rotation.y = -Math.PI / 2;
    group.add(near, nearGlass, far, sign);
    near.visible = nearGlass.visible = sign.visible = lod === 'near';
    far.visible = lod === 'far';
    group.updateMatrixWorld(true);
    // הדלת הראשית ונקודת העמידה מולה (בעולם)
    const d = built.doors.find((q) => q.main) || built.doors[0];
    doorW = { ...toW(d.x, d.z), y: Y0 + d.y };
    const o = toW(d.out.x, d.out.z);
    doorOutW = { x: o.x, z: o.z, heading: 0 }; // פונה צפונה — אל הדלת
    blockW = built.blocks;
    let r = 0;
    for (const p of blockW) for (const q of p) r = Math.max(r, Math.hypot(q[0], q[1]));
    farR2 = (r + 14) ** 2;
    ctx.emit('home8:built', { ext: n, near: stats.near, far: stats.far });
  }

  // האם הנקודה בתוך אחד הבניינים (למצלמה של השחקן מבחוץ — שלא תיכנס לקירות)
  function solidAt(X, Z, pad = 0.15) {
    if (!built || !built.tall) return false;
    const lx = X - cfg.origin[0], lz = Z - cfg.origin[1];
    if (lx * lx + lz * lz > farR2) return false;
    for (const r of built.tall) if (lx > r[0] - pad && lx < r[2] + pad && lz > r[1] - pad && lz < r[3] + pad) return true;
    return false;
  }
  function inBlocked(X, Z, pad = 0) {
    const lx = X - cfg.origin[0], lz = Z - cfg.origin[1];
    if (lx * lx + lz * lz > farR2) return false;
    for (const p of blockW) {
      if (pointIn(lx, lz, p)) return true;
      if (pad > 0 && (pointIn(lx + pad, lz, p) || pointIn(lx - pad, lz, p) || pointIn(lx, lz + pad, p) || pointIn(lx, lz - pad, p))) return true;
    }
    return false;
  }

  // ---------- הרכבים במוסך ----------
  function syncCars(force) {
    if (!layout) return;
    const P = call('player', 'position');
    if (!P) return;
    const c = toW((layout.cx0 + cfg.lot.x0) / 2, 0);
    const dist = Math.hypot(P.x - c.x, P.z - c.z);
    const isNear = dist < CARS_R;
    const arrived = isNear && !wasNear;
    wasNear = isNear;
    if (!isNear && !force) return;
    const owned = (call('economy', 'ownedVehicles') || []).filter((v) => !v.boat);
    const myVid = call('player', 'vehicle');
    const stalls = layout.stalls;
    let si = 0;
    for (const car of owned) {
      if (si >= stalls.length) break;
      const st = stalls[si];
      const w = toW(st.x, st.z);
      let vid = car.vid || parked.get(car.id) || null;
      let v = vid ? call('vehicles', 'get', vid) : null;
      if (vid && !v) { parked.delete(car.id); vid = null; }
      if (vid && vid === myVid) { si++; continue; } // השחקן נוהג בו — החניה שלו מחכה
      if (!vid) {
        // הרכב במוסך של טורבו / לא הוצא — מוציאים אותו ישר לחניה בבית
        vid = call('economy', 'takeVehicle', car.id);
        if (!vid) continue;
        call('vehicles', 'teleport', vid, { x: w.x, z: w.z, heading: st.heading });
        parked.set(car.id, vid);
        si++;
        continue;
      }
      v = call('vehicles', 'get', vid);
      const vx = v && v.position ? v.position.x : v ? v.x : null, vz = v && v.position ? v.position.z : v ? v.z : null;
      const dStall = vx != null ? Math.hypot(vx - w.x, vz - w.z) : 1e9;
      const inLot = vx != null && Math.hypot(vx - c.x, vz - c.z) < 60;
      // בהגעה הביתה (או בכפייה): רכב שנשאר רחוק "חוזר" לחניה שלו — רק אם השחקן לא לידו
      const pd = vx != null ? Math.hypot(vx - P.x, vz - P.z) : 1e9;
      if ((arrived || force) && !inLot && pd > 70 && dStall > 3) call('vehicles', 'teleport', vid, { x: w.x, z: w.z, heading: st.heading });
      parked.set(car.id, vid);
      si++;
    }
  }

  // ---------- שינה ושמירה (בדלת — "נקודת שמירה", כמו במשחק הקודם; השינה בפנים — בשלב הפנים) ----------
  const SLEEP = [
    { id: 'morning', label: 'לישון עד הבוקר (07:00)' },
    { id: 'h2', label: 'לנוח שעתיים' },
    { id: 'h4', label: 'לישון 4 שעות' },
    { id: 'h8', label: 'לישון 8 שעות' },
    { id: 'save', label: 'רק לשמור את המשחק' },
    { id: 'no', label: 'ביטול' },
  ];
  function sleepFor(id) {
    const t = call('core', 'time') || ctx.clock;
    const tod = t && Number.isFinite(t.tod) ? t.tod : 12, day = t && Number.isFinite(t.day) ? t.day : null;
    let to = null, d = day;
    if (id === 'morning') { to = 7; if (day != null && tod >= 7) d = day + 1; }
    else if (/^h\d$/.test(id)) { to = tod + Number(id.slice(1)); if (to >= 24) { to -= 24; if (day != null) d = day + 1; } }
    if (to != null) { if (d != null) call('core', 'setTime', to, d); else call('core', 'setTime', to); }
    const saved = !!call('core', 'save', 'auto');
    ctx.emit('home:slept', { from: round(tod), to: to != null ? round(to) : null, saved, house: 'player' });
    if (id === 'save') say(saved ? 'המשחק נשמר' : 'השמירה לא הצליחה', 'save', 2400);
    else say((id === 'morning' ? 'לילה טוב… בוקר טוב! ' : 'מנוחה טובה! ') + (saved ? 'המשחק נשמר' : ''), 'bed', 3200);
    return true;
  }

  // ---------- קנייה והצצה ----------
  function canBuy(kind) {
    const cur = kind === 'int' ? int : ext;
    if (cur >= MAX_LEVEL) return { ok: false, reason: 'כבר ברמה הגבוהה ביותר', price: 0, next: null };
    const next = cur + 1, price = priceOf(next);
    const money = call('economy', 'money');
    if (Number.isFinite(money) && money < price) return { ok: false, reason: 'חסר ' + (price - money).toLocaleString('he-IL') + ' ₪', price, next };
    return { ok: true, reason: null, price, next };
  }
  function buy(kind) {
    if (kind !== 'int' && kind !== 'ext') return false;
    const c = canBuy(kind);
    if (!c.ok) return false;
    if (!call('economy', 'spend', c.price, kind === 'int' ? 'home:interior' : 'home:exterior')) return false;
    if (peekS) endPeek();
    if (kind === 'ext') { ext = c.next; build(ext); syncCars(true); }
    else int = c.next;
    ctx.emit('home:upgraded', { kind, level: c.next, price: c.price, ext, int });
    say(kind === 'ext' ? 'הבית שלך שודרג: ' + levelOf(ext).name : 'עיצוב הפנים שודרג: ' + levelOf(int).inside, 'home', 3600);
    call('core', 'save', 'auto');
    return true;
  }
  // העלאת רמה בלי תשלום — מתנה של הסיפור (h1–h3, missions/actions/ch8_home.js). רק כלפי מעלה; true אם משהו השתנה
  let hold = '', holdT = 0; // הסיבה שהדלת סגורה לרגע (משימה שפורקים בה ליד הדלת — שלא ייכנסו בטעות)
  function grant(kind, level) {
    if (kind !== 'int' && kind !== 'ext') return false;
    const to = Math.min(MAX_LEVEL, level | 0);
    if (to <= (kind === 'int' ? int : ext)) return false;
    if (peekS) endPeek();
    if (kind === 'ext') { ext = to; build(ext); syncCars(true); } else int = to;
    ctx.emit('home:upgraded', { kind, level: to, price: 0, ext, int, grant: true });
    return true;
  }
  // ---------- כניסה ויציאה ----------
  function mountInterior(t) {
    const s = layout.main;
    const t0 = performance.now();
    I = buildInterior8(s, built.bases[s.b], t);
    // interior_surf: חומר הפנים המשותף (interior_surf) והאור האפוי של הבנייה הזו; טבעת עדינה לכל פעולה — בקומה של ההולך
    const IN = INSIDE();
    mountInside(I.bake, group, I.ceil);
    inner = new THREE.Group(); inner.name = 'house8-interior';
    for (const q of I.meshes) { // רשת וזכוכית לכל קומה
      const a = new THREE.Mesh(q.main, IN.mat), b = new THREE.Mesh(q.glass, IN.glass), L = new THREE.Group();
      a.name = 'house8-interior-f' + q.f; b.name = 'house8-interior-glass-f' + q.f; b.renderOrder = 2;
      for (const m of [a, b]) { m.receiveShadow = false; m.castShadow = false; m.userData.shadow = false; L.add(m); }
      inner.add(L);
    }
    marks = I.floors.map((L) => createActionMarks(I.actions.filter((a) => a.f === L.f && a.act !== 'exit'), { y: 0.05 }));
    for (const q of marks) if (q) { q.mesh.visible = false; group.add(q.mesh); }
    group.add(inner);
    walker = createWalker8(I);
    return Math.round(performance.now() - t0);
  }
  // מציירים את הקומה של ההולך, ועוד קומה רק כשהמדרגות אליה קרובות (רואים אותה מבעד לפתח)
  function showFloors(st) {
    const f0 = camFloor();
    inner.children.forEach((L, f) => {
      let v = f === f0 || f === st.f;
      if (!v) for (const q of I.flights) if ((q.f === f0 && f === q.f + 1) || (q.f + 1 === f0 && f === q.f)) { const dx = Math.max(q.x0 - st.x, st.x - q.x1, 0), dz = Math.max(Math.min(q.z0, q.z1) - st.z, st.z - Math.max(q.z0, q.z1), 0); if (st.climb || dx * dx + dz * dz < 20) v = true; }
      L.visible = v;
    });
  }
  function unmountInterior() {
    if (inner) { group.remove(inner); inner.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const q of marks || []) if (q) { group.remove(q.mesh); q.dispose(); }
    marks = null; unmountInside(); // interior_surf
    inner = null; I = null; walker = null;
  }
  function enter() {
    if (!group || inside || peekS) return false;
    if ((call('police', 'wanted') || 0) > 0) { say('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    let ms = 0;
    try { ms = mountInterior(int); } catch (e) { ctx.warn('בניית הפנים של בית השחקן נכשלה', e && e.message); unmountInterior(); return false; }
    walker.place(I.entry.x, I.entry.z, 0, 0);
    // r3-interior-cam: 0.8 מ' פנימה מהדלת (אם פנוי) — שהמצלמה שמאחור תראה את יוסף כבר ברגע הכניסה; עדיין בטווח היציאה (1.1 מ')
    for (const d of [0.8, 0.6]) if (walker.free(0, I.entry.x, I.entry.z - d)) { walker.place(I.entry.x, I.entry.z - d, 0, 0); break; }
    view = makeView();
    inside = true;
    near.visible = true; far.visible = false; nearGlass.visible = false; sign.visible = false; lod = 'near';
    call('player', 'teleport', doorOutW.x, doorOutW.z, 0);
    call('player', 'setControlEnabled', false);
    const cam = call('render', 'camera');
    if (cam) { savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    call('ui', 'fade', false, 500);
    hintKey = ''; hint(null);
    ctx.emit('home:entered', { poi: cfg.poi.id, house: 'player', ext, int, ms, tris: I ? I.tris : 0 });
    say('ברוך הבא הביתה · ' + levelOf(int).inside.split(' — ')[0] + ' · ' + AK() + ' בחדר ההורים — לישון', 'home', 4200);
    return true;
  }
  function exit() {
    if (!inside) return false;
    inside = false;
    if (view) { view.release(); view = null; }
    unmountInterior();
    actKey = ''; actNow = null;
    nearGlass.visible = true; sign.visible = true;
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); savedNear = null; }
    call('player', 'teleport', doorOutW.x, doorOutW.z, Math.PI);
    call('player', 'setControlEnabled', true);
    hint(null); prevMode = 'foot';
    ctx.emit('home:exited', { poi: cfg.poi.id, house: 'player' });
    return true;
  }
  // פעולה ליד פריט (E): מיטה — חלון שינה; שולחן עבודה / ספרייה — הטלפון; לוח הבית — אפליקציית "הבית"; ועוד
  const ACT_SAY = {
    wear: 'החלפת בגדים — נראה טוב!', fridge: 'המקרר מלא — לקחת משהו לשתות', cook: 'בישלת ארוחה חמה (30 דקות)', eat: 'ישבת לאכול — בתיאבון! (20 דקות)', sit: 'נחת קצת על הספה',
    wash: 'התרעננת', trophy: 'הגביעים שלך — כל הכבוד', shelf: 'מה שקנית — מסודר יפה', tools: 'הציוד במקום', play: 'שיחקת קצת — כיף!', gym: 'התאמנת (30 דקות)', view: 'נוף יפה מהמרפסת',
  };
  function doAction(a) {
    if (!a) return;
    if (a.act === 'sleep') { call('ui', 'choice', 'home8-door', 'לישון — ' + levelOf(int).inside.split(' — ')[0], SLEEP); ctx.emit('home:door-menu', { ext, int, spot: true }); return; }
    if (a.act === 'exit') { exit(); return; }
    if (a.act === 'work' || a.act === 'read') { call('ui', 'openPhone', 'team'); return; }
    if (a.act === 'house' || a.act === 'design') { call('ui', 'openPhone', 'house'); return; }
    if (a.act === 'car') { call('ui', 'openPhone', 'garage'); return; }
    // הארון, קיר הנעליים והשידה: מחליפים בגדים באמת (player/wardrobe.js) — כולל מה שנקנה בחנויות; אחרי ההחלפה רואים את יוסף מלפנים
    if (a.act === 'wear' && call('player', 'openWardrobe', (x, done) => Promise.resolve(done).then(() => { if (view && view.mirror) view.mirror(3.6); }))) { ctx.emit('home:action', { act: a.act, k: a.k }); return; }
    const mins = { cook: 30, eat: 20, gym: 30 }[a.act];
    if (mins) { const t = call('core', 'time') || ctx.clock; if (t && Number.isFinite(t.tod)) { let to = t.tod + mins / 60, d = t.day; if (to >= 24) { to -= 24; if (Number.isFinite(d)) d += 1; } if (Number.isFinite(d)) call('core', 'setTime', to, d); else call('core', 'setTime', to); } }
    say(ACT_SAY[a.act] || a.label, 'home', 2400);
    ctx.emit('home:action', { act: a.act, k: a.k });
  }

  function updateInside(dt, input) {
    if (view) view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turnKeys = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    walker.step(fwd, 0, input.down('boost') ? 1 : 0, turnKeys * 2.2 * dt, dt);
    if (walker.st.climb) { if (actKey) { actKey = ''; hint(null); } return; }
    const st = walker.st;
    // הדלת (יציאה), המדרגות, ופריט עם פעולה — הקרוב
    let best = null, bd = 1e9;
    // יוצאים בהליכה דרך הדלת, בלי כפתור
    if (!I.wdOut) I.wdOut = walkDoor(ctx, { id: 'home8-exit', name: 'הבית שלי', at: [I.entry.x, I.entry.z + 0.12], out: [0, 1], halfW: 0.8, side: 'exit', go: () => exit() });
    I.wdOut.step(dt, st.f === 0 ? st : null);
    if (!inside) return;
    const sn = walker.stairsNear(1.3);
    if (sn && sn.d < bd) { best = { act: 'stairs', s: sn, label: sn.dir === 'up' ? 'לעלות לקומה ' + (st.f + 2) : 'לרדת לקומה ' + st.f, keys: [AK()] }; bd = sn.d; }
    for (const a of I.actions) {
      if (a.f !== st.f || a.act === 'exit') continue;
      const d = Math.hypot(st.x - a.x, st.z - a.z);
      if (d < 0.75 && d < bd) { best = { ...a, keys: [AK()] }; bd = d; }
    }
    const key = best ? best.act + ':' + (best.k || '') + ':' + best.label : '';
    if (key !== actKey) { actKey = key; hint(best ? { keys: best.keys, text: best.label, sub: best.act === 'sleep' ? 'והמשחק נשמר' : '' } : null); }
    actNow = best;
    if (!best) return;
    if (input.pressed('action')) {
      if (best.act === 'stairs') { walker.climb(best.s, 1.5); ctx.emit('home:stairs', { dir: best.s.dir, from: st.f }); }
      else doAction(best);
    }
  }

  function peek(kind = 'ext', n) {
    if (!group) return false;
    const target = n || Math.min(MAX_LEVEL, (kind === 'int' ? int : ext) + 1);
    if (peekS) endPeek();
    if (kind === 'ext') {
      const L = computeLayout(cfg, target);
      const b = buildHouse8(L, cfg, ground);
      const g = new THREE.Group(); g.name = 'house8-peek';
      const m1 = new THREE.Mesh(b.main, mat), m2 = new THREE.Mesh(b.glass, mat); if (b.heli) m1.add(new THREE.Mesh(b.heli, mat));
      m1.castShadow = m1.receiveShadow = m2.castShadow = m2.receiveShadow = true;
      g.add(m1, m2);
      group.add(g);
      peekS = { kind, n: target, t: 0, group: g, tris: b.tris, cx: (L.cx0 + L.cx1) / 2 - 4 };
      near.visible = nearGlass.visible = far.visible = sign.visible = false;
    } else {
      // הצצה בפנים: בונים את הפנים ברמה הבאה (בבית הנוכחי) ומסתובבים בסלון
      if (inside) exit();
      mountInterior(target);
      const c = roomCenter(layout.main, 'living', 0) || roomCenter(layout.main, 'entry', 0) || { x: I.entry.x, z: I.entry.z };
      peekS = { kind, n: target, t: 0, group: null, tris: I.tris, room: c, y: built.bases[layout.main.b] };
      nearGlass.visible = false;
    }
    call('player', 'setControlEnabled', false);
    hint({ keys: [AK(), UK()], text: 'חזרה', sub: 'הצצה: רמה ' + target + ' — ' + (kind === 'ext' ? levelOf(target).he : levelOf(target).inside) });
    ctx.emit('home:peek', { kind, level: target });
    return true;
  }
  function endPeek() {
    if (!peekS) return false;
    if (peekS.group) { group.remove(peekS.group); peekS.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    if (peekS.kind === 'int') { unmountInterior(); nearGlass.visible = true; }
    peekS = null;
    call('render', 'setCameraOverride', null);
    call('player', 'setControlEnabled', true);
    lod = ''; // יחושב מחדש בפריים הבא
    hint(null);
    ctx.emit('home:peek-end', {});
    return true;
  }

  return {
    async init(c, m, gm) {
      cfg = c; mat = m; glassMat = gm;
      Y0 = Math.round(terrain(cfg.origin[0], cfg.origin[1]));
      build(ext);
      return group;
    },
    group: () => group,
    // מצב
    levels: () => ({ ext, int, max: MAX_LEVEL }),
    level: (n) => levelOf(n),
    levelsList: () => LEVELS.map((L) => ({ n: L.n, name: L.name, he: L.he, price: L.price, garage: L.garage, inside: L.inside, insideHe: L.insideHe })),
    canBuy, buy, grant, holdDoor(why) { hold = why || ''; holdT = 0.5; }, peek, endPeek, peeking: () => (peekS ? { kind: peekS.kind, n: peekS.n } : null),
    enter, exit, isInside: () => inside,
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (view ? view.debug() : null),
    viewTestHide: (on) => { if (view) view.testHide(on); return !!view; },
    interior: () => (I ? { tris: I.tris, floors: I.nf, flights: I.flights.length, actions: I.actions.map((a) => ({ f: a.f, k: a.k, act: a.act, label: a.label, x: round(cfg.origin[0] + a.x), z: round(cfg.origin[1] + a.z) })), walker: walker ? { f: walker.st.f, x: round(cfg.origin[0] + walker.st.x), z: round(cfg.origin[1] + walker.st.z), h: round(Y0 + walker.st.h), climbing: !!walker.st.climb } : null } : null),
    // לבדיקות: הזזת ההולך בפנים (קואורדינטות עולם, קומה f)
    walkTo(X, Z, yaw, f) {
      if (!inside || !walker) return false;
      const ff = Number.isFinite(f) ? Math.max(0, Math.min(I.nf - 1, f | 0)) : walker.st.f;
      const p = walker.nearestFree(ff, X - cfg.origin[0], Z - cfg.origin[1]);
      if (!p) return false;
      walker.place(p[0], p[1], ff, Number.isFinite(yaw) ? yaw : walker.st.yaw);
      return true;
    },
    // להולך / למצלמה המשותפת (מכונה 39): מצב ההולך בעולם, ובדיקת חסימה (קירות, רהיטים, דלתות, חורי מדרגות) בקומה
    walker() {
      if (!inside || !walker) return null;
      const st = walker.st, ox = cfg.origin[0], oz = cfg.origin[1];
      return {
        house: 'player', f: st.f, floors: I.nf, x: ox + st.x, z: oz + st.z, y: Y0 + st.h, eyeY: Y0 + st.eyeY, yaw: st.yaw, pitch: st.pitch, speed: st.speed,
        climbing: st.climb ? { dir: st.climb.s.dir, t: Math.min(1, st.climb.t / st.climb.sec) } : null,
        floorY: I.floors.map((q) => Y0 + q.y0),
        free: (X, Z, f = st.f) => walker.free(f, X - ox, Z - oz),
      };
    },
    // לבדיקות: עולים במהלך f וחוזרים (אנימציית הטיפוס, בצעדים מדומים) — true אם הגענו לקומה f+1 וחזרה ל-f
    stairsTest(f) {
      if (!inside || !walker) return false;
      const q = I.flights.find((x) => x.f === f);
      if (!q) return false;
      const cx = (q.x0 + q.x1) / 2, zb = q.up === 'N' ? Math.max(q.z0, q.z1) + 0.5 : Math.min(q.z0, q.z1) - 0.5;
      walker.place(cx, zb, f, 0);
      const s1 = walker.stairsNear(1.6);
      if (!s1 || s1.dir !== 'up') return false;
      walker.climb(s1, 0.4);
      for (let i = 0; i < 40 && walker.st.climb; i++) walker.step(0, 0, 0, 0, 0.02);
      if (walker.st.f !== f + 1 || !walker.free(f + 1, walker.st.x, walker.st.z)) return false;
      const s2 = walker.stairsNear(1.6);
      if (!s2 || s2.dir !== 'down') return false;
      walker.climb(s2, 0.4);
      for (let i = 0; i < 40 && walker.st.climb; i++) walker.step(0, 0, 0, 0, 0.02);
      return walker.st.f === f;
    },
    // לבדיקות: פעולה לפי סוג (k) — מעמיד את ההולך בנקודת הפעולה
    goToAction(k) {
      if (!inside || !I) return null;
      const a = I.actions.find((q) => q.k === k || q.act === k);
      if (!a) return null;
      walker.place(a.x, a.z, a.f, walker.st.yaw);
      return { f: a.f, label: a.label };
    },
    // המנחת (רמות 7–8): לפנות / להחזיר את המסוק החונה — למשימה שמנחיתה עליו מסוק. מחזיר {x, y, z, r} בעולם, או null אם אין מנחת
    padClear(on = true) {
      padFree = !!on; if (heliMesh) heliMesh.visible = !padFree;
      const P = layout && layout.pad; if (!P) return null;
      const w = toW(P.x, P.z); return { x: round(w.x), z: round(w.z), r: P.r, y: round(Y0 + (built.padTop || 0)) };
    },
    solidAt,
    solidNear: (X, Z) => { const lx = X - cfg.origin[0], lz = Z - cfg.origin[1]; return !!built && lx * lx + lz * lz < farR2; },
    setLevels(e, i, rebuild = true) {
      const ne = Math.max(1, Math.min(MAX_LEVEL, e | 0 || 1)), ni = Math.max(1, Math.min(MAX_LEVEL, i | 0 || 1));
      const changed = ne !== ext;
      ext = ne; int = ni;
      if (changed && rebuild && group) { build(ext); syncCars(true); }
    },
    layout: () => layout,
    built: () => built,
    toWorld: toW, toLocal: toL, Y0: () => Y0,
    poi() {
      if (!doorOutW) return null;
      const g = toW(cfg.drive.x0 - 1.2, (cfg.drive.z0 + cfg.drive.z1) / 2);
      return { id: cfg.poi.id, kind: cfg.poi.kind, name: cfg.poi.name, x: round(g.x), z: round(g.z), heading: round(Math.PI * 1.5), radius: cfg.poi.radius, building: null, door: { x: round(doorOutW.x), z: round(doorOutW.z), heading: 0 } };
    },
    info() {
      if (!layout) return null;
      const c = toW((layout.cx0 + layout.cx1) / 2, -1);
      // החניה ליד הדלת (רכב שעוצר מול הבית — כמו החניה של בית השכן): על הדשא ליד מדרגות הכניסה
      const dl = built.doors.find((q) => q.main) || built.doors[0];
      const pk = dl ? toW(dl.x + 3.7, dl.out.z + 0.4) : null;
      return {
        x: round(c.x), z: round(c.z), base: round(Y0 + (built.bases.H || 0)), rotY: 0, y0: Y0,
        door: { x: round(doorOutW.x), z: round(doorOutW.z), heading: 0 },
        doorIn: { x: round(doorW.x), y: round(doorW.y), z: round(doorW.z) },
        parking: pk ? { x: round(pk.x), z: round(pk.z), heading: 0 } : null,
        stalls: layout.stalls.map((s, i) => { const w = toW(s.x, s.z); return { x: round(w.x), z: round(w.z), heading: s.heading, row: s.row, y: round(Y0 + built.stallsY[i]) }; }),
        ext, int, garage: layout.garage.cap, lod, inside,
        spot: I ? (() => { const a = I.actions.find((q) => q.act === 'sleep'); return a ? { x: round(cfg.origin[0] + a.x), z: round(cfg.origin[1] + a.z), f: a.f } : null; })() : null,
        aqua: !!layout.aqua, pad: !!layout.pad, sites: layout.sites.map((s) => s.type),
      };
    },
    nearDoor() {
      const p = call('player', 'position');
      return !!(p && doorOutW && Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z) < DOOR_R);
    },
    parkedCars: () => [...parked.entries()].map(([id, vid]) => ({ id, vid })),
    syncCars: () => syncCars(true),
    sleepFor,
    sleepOptions: () => SLEEP.map((o) => ({ ...o })),
    stats: () => ({ far: stats.far, near: stats.near, interior: I ? I.tris : 0, calls: inside ? 4 : lod === 'near' ? 3 : 1, peek: peekS ? peekS.tris || 0 : 0 }),
    lod: () => lod,
    // ---- בכל צעד (כשהשחקן לא בבית השכן) ----
    update(dt, input, busy) {
      if (!group) return;
      if (peekS) {
        peekS.t += dt;
        if (peekS.t > PEEK_S || (peekS.t > 0.15 && (input.pressed('action') || input.pressed('use')))) endPeek();
        return;
      }
      if (inside) { updateInside(dt, input); return; }
      carsT -= dt;
      if (carsT <= 0) { carsT = 1.0; try { syncCars(false); } catch (e) { /* בלי רכבים */ } }
      if (busy) { if (hintKey) { hintKey = ''; hint(null); } return; }
      const P = api('player');
      const p = P && P.position && P.position();
      if (!p) return;
      const lx = p.x - cfg.origin[0], lz = p.z - cfg.origin[1];
      if (lx * lx + lz * lz > farR2) {
        if (hintKey) { hintKey = ''; hint(null); }
        prevMode = call('player', 'mode');
        return;
      }
      const mode = call('player', 'mode');
      if (mode === 'foot') {
        if (inBlocked(p.x, p.z, 0.25)) { if (lastValid) call('player', 'teleport', lastValid.x, lastValid.z, p.heading); }
        else lastValid = { x: p.x, z: p.z };
      } else if (mode === 'drive') {
        const vid = call('player', 'vehicle');
        if (vid != null && inBlocked(p.x, p.z, 1.0)) { if (lastVeh) call('vehicles', 'teleport', vid, { x: lastVeh.x, z: lastVeh.z, heading: p.heading }); }
        else lastVeh = { x: p.x, z: p.z };
      }
      const was = prevMode; prevMode = mode;
      const dDoor = Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z);
      // נכנסים בהליכה דרך הדלת, בלי כפתור (core/walkdoor.js)
      if (!wdIn || wdIn.key !== doorW.x + ',' + doorW.z) { if (wdIn) wdIn.d.dispose(); wdIn = { key: doorW.x + ',' + doorW.z, d: walkDoor(ctx, { id: 'home8', name: 'הבית שלי', at: [doorOutW.x, doorOutW.z - 0.4] /* כשיש מדרגה אחת הקיר עוצר ב-0.58 — סף רחוק יותר לא נחצה לעולם */, out: [0, 1], halfW: 0.9, side: 'enter', open: () => (hold || (call('police', 'wanted') || 0) > 0 ? hold || 'לא עכשיו — המשטרה מחפשת אותך' : true), go: () => enter() }) }; }
      if (hold && (holdT -= dt) <= 0) hold = ''; // בלי קריאה חוזרת — נפתחת לבד
      wdIn.d.step(dt, { x: p.x, z: p.z, foot: mode === 'foot' && was === 'foot' });
      if (inside) return;
      let key = '';
      if (mode === 'drive' && dDoor < 16 && Math.abs(p.kmh || 0) < 6) key = 'car';
      if (key !== hintKey) {
        hintKey = key;
        hint(key ? { keys: [UK()], text: 'לצאת מהרכב', sub: 'הביתה נכנסים בהליכה, דרך הדלת' } : null);
      }
    },
    onChoice(e) {
      if (!e || e.id !== 'home8-door' || e.choice == null || e.choice === 'no') return false;
      return sleepFor(e.choice);
    },
    frame(real) {
      if (!group) return;
      HOME_UNIFORMS.uTime.value = (HOME_UNIFORMS.uTime.value + (real || 0.016)) % 1000;
      const cam = call('render', 'camera');
      if (peekS && peekS.kind === 'int') {
        const a = peekS.t * 0.45, c = peekS.room, y = Y0 + peekS.y + 1.6;
        const X = cfg.origin[0] + c.x, Z = cfg.origin[1] + c.z;
        call('render', 'setCameraOverride', { x: X, y, z: Z, lx: X + Math.sin(a) * 3, ly: y - 0.35, lz: Z - Math.cos(a) * 3, fov: 72 });
        return;
      }
      if (inside && walker) {
        const m = ctx.input.mouse ? ctx.input.mouse() : null;
        if (m && (m.dx || m.dy)) walker.look(m.dx * 0.0025, -m.dy * 0.0022);
        const st = walker.st;
        wst.x = st.x; wst.z = st.z; wst.y = st.climb ? st.h : st.eyeY - EYE8; wst.eyeY = st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
        wst.speed = st.climb ? 1.3 : st.speed; wst.run = st.speed > 2.5 ? 1 : 0;
        if (view) view.frame(wst, real || 1 / 60);
        showFloors(st); // interior_surf
        if (marks) marks.forEach((q, f) => { if (!q) return; q.mesh.visible = f === st.f && !st.climb; if (q.mesh.visible) q.update(HOME_UNIFORMS.uTime.value, actNow && actNow.k ? I.actions.find((a) => a.f === f && a.k === actNow.k && a.x === actNow.x && a.z === actNow.z) : null); });
        return;
      }
      if (peekS) {
        const a = 0.35 + peekS.t * 0.05;
        const c = toW(peekS.cx, 0), y = Y0 + 6;
        const R0 = peekS.kind === 'ext' ? 48 : 30;
        call('render', 'setCameraOverride', { x: c.x - Math.sin(a) * R0 * 0.55, y: y + (peekS.kind === 'ext' ? 24 : 14), z: c.z + Math.cos(a) * R0, lx: c.x, ly: y, lz: c.z, fov: 50 });
        return;
      }
      if (cam) {
        tmp.set(cfg.origin[0], Y0, cfg.origin[1]);
        const d = cam.position.distanceTo(tmp);
        const nl = lod === 'near' ? (d > NEAR_OUT ? 'far' : 'near') : lod === 'far' ? (d < NEAR_IN ? 'near' : 'far') : d < NEAR_IN ? 'near' : 'far';
        if (nl !== lod) {
          lod = nl;
          near.visible = nearGlass.visible = sign.visible = lod === 'near';
          far.visible = lod === 'far';
        }
      }
    },
    save: () => ({ ext, int, cars: [...parked.keys()] }),
    load(s) {
      if (!s || typeof s !== 'object') return;
      const e = Number(s.ext) || 1, i = Number(s.int) || 1;
      this.setLevels(e, i, true);
    },
    dispose() {
      if (peekS) endPeek();
      if (inside) exit();
      if (group) group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
      group = null;
    },
  };
}

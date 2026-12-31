// בית השחקן (r3-home8) — הבית החדש והנפרד, מזרחית לבית השכן: 8 רמות חוץ ו-8 רמות פנים שנקנות בנפרד (המחירים מהמשחק הקודם),
// מוסך שגדל מחניה אחת ל-12 — והרכבים של השחקן (economy.ownedVehicles) חונים בו באמת, "הצץ ברמה הבאה" לפני קנייה, שמירה וטעינה.
// הבקר הזה משותף ל-home/index.js (שם גם בית השכן, שנשאר בדיוק כמו שהוא): נתונים ובנייה נפרדים, חומר ומבנה משותפים.
import * as THREE from 'three';
import { computeLayout } from './layout.js';
import { buildHouse8, buildHouse8Far } from './shell.js';
import { LEVELS, MAX_LEVEL, priceOf, level as levelOf } from './levels.js';
import { HOME_UNIFORMS } from '../material.js';
import { pointIn, K, EYE as EYE8 } from '../geom.js';
import { buildInterior8, roomCenter } from './interior8.js';
import { createWalker8 } from './walker8.js';
import { createCam8 } from './cam8.js';
import { ACTIONS } from '../../../core/input.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { createActionMarks } from '../../../shared/interior_surf.js';
import { INSIDE, mountInside, unmountInside } from '../inside.js'; // interior_surf
import { heightAt } from '../../../shared/terrain.js';
import { createDoorLeaf } from '../doorleaf.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, settled, warmSteps } from '../../../core/interior_loader.js';
import { offload } from '../../../core/interior_offload.js';
import { belongings } from '../../../shared/belongings.js'; // כלי הבית שיוסף קנה (keep8.js)
import { createHomeLife } from '../life/index.js'; // מטבח, שולחן, אורחים (r8-homelife)
import { createMine } from '../mine/index.js'; // מה שהשחקן עשה וקנה: תמונות, גביעים (r9-myhome)

// שם המקש של פעולה (מהמיפוי של core/input — אחרי החלפת המקשים E/F הטקסטים מתעדכנים מעצמם)
const keyOf = (a) => { const k = (ACTIONS[a] || [])[0] || ''; return k.startsWith('Key') ? k.slice(3) : k; };
const AK = () => keyOf('action'), UK = () => keyOf('use');

const NEAR_IN = 170, NEAR_OUT = 195;
const DOOR_R = 3.2;
const CARS_R = 175;      // קרוב מזה — הרכבים של השחקן חונים במוסך
const MIN_SHOW = 450;    // מ"ש: מסך המעבר לא מהבהב
const OV = { icon: '🏠', bg: 'radial-gradient(ellipse at 50% 40%,#2f5a40 0%,#143022 55%,#0a1912 100%)' };
const PEEK_S = 14;       // משך ההצצה (שניות) — או E / F לחזרה

export function createHouse8(env) {
  const isAirCar = (vid) => { const V = api('vehicles'); return !!(V && V.air && V.air.is && V.air.is(vid)); };
  const { ctx, api, call, hint, say } = env;
  const life = createHomeLife(env), mine = createMine({ ...env, levels: () => ({ ext, int }) });
  let cfg = null, mat = null, glassMat = null;
  let group = null, near = null, nearGlass = null, far = null, sign = null;
  let layout = null, built = null, Y0 = 0;
  let ext = 1, int = 1;
  let lod = 'far';
  let doorW = null, doorOutW = null, heliMesh = null, padFree = false;
  let blockW = [];
  let farR2 = 0;
  let lastValid = null, lastVeh = null, hintKey = '';
  let doorIn = null, doorOut = null, leaf = null, sill = null; // הדלת בהליכה: מבחוץ, מבפנים, הכנף, קו הסף (עולם)
  const pose = { x: 0, z: 0, foot: true }, poseIn = { x: 0, z: 0, y: 0 };
  let carsT = 0, wasNear = false;
  const parked = new Map(); // מזהה דגם → vid (רכבים שהועברו לחניות)
  let peekS = null;          // { kind, n, t, group, prev }
  let stats = { far: 0, near: 0 };
  // הפנים (core/interior_loader.js): הגאומטריה ב-Worker — ברקע כשמתקרבים או מאחורי מסך המעבר; ביציאה נשאר בזיכרון
  let inside = false, busy = false, I = null, walker = null, innerG = null, inner = null, marks = null, savedNear = null, actKey = '', actNow = null;
  // r3-interior-cam: המצלמה מאחור (רואים את יוסף) / גוף ראשון — src/shared/interior_cam.js
  let view = null;
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  // הקומה שבה המצלמה עובדת: הקומה של ההולך, ובטיפוס — לפי הגובה (מעבר באמצע המהלך)
  const camFloor = () => { const st = walker.st; let f = 0; for (let k = 0; k < I.nf; k++) if (I.floors[k].y0 <= st.h + 0.6) f = k; return st.climb ? f : st.f; };
  function makeView() {
    const C = createCam8(I); // קירות, רהיטים ומה שתלוי — לפי הגובה של הנקודה (cam8.js)
    return createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.set(cfg.origin[0] + x, Y0 + y, cfg.origin[1] + z),
      block: C.block, ceiling: C.ceiling, floor: C.floor, layer: 0,
      steer: true, cut: 0, // המצלמה נשארת בחדר ופונה לצד הפנוי; בלי חיתוך קירות (רשת הנקודות)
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

  // החוץ של רמה n: build — מיד (עליית המשחק, בדיקות דטרמיניסטיות); rebuild — תוך כדי משחק: הגאומטריה ב-Worker, ההעלאה לכרטיס
  // בצעדים, ועד אז הבית הקודם עומד במקומו
  function build(n) {
    const L = computeLayout(cfg, n), b = buildHouse8(L, cfg, ground);
    extSeq++; extJob = null;
    apply(n, L, b, buildHouse8Far(L, cfg, ground, b.bases));
  }
  let extSeq = 0, extJob = null;
  // ה-Worker מחשב את גובה השטח בעצמו (shared/terrain.js) — רק אם world באמת עובד לפיו (לא בגיבוי)
  const sameGround = () => Math.abs(terrain(cfg.origin[0], cfg.origin[1]) - heightAt(cfg.origin[0], cfg.origin[1])) < 1e-6;
  const extOf = (n, isFar) => offload('house8.ext', { cfg, n, Y0, far: isFar });
  async function warmExt(list) {
    const g = new THREE.Group();
    for (const geo of list) g.add(new THREE.Mesh(geo, mat));
    await LOAD.run(warmSteps(ctx, g));
  }
  function rebuild(n) {
    if (ctx.sync || !sameGround()) { build(n); return; }
    const my = ++extSeq;
    const job = (async () => {
      try {
        const { b, f } = await extOf(n, true);
        if (my === extSeq && group) await warmExt([b.main, b.glass, f.main]);
        if (my !== extSeq || !group) { for (const q of [b.main, b.glass, f.main]) q.dispose(); return; }
        apply(n, computeLayout(cfg, n), b, f);
      } catch (e) {
        ctx.warn('בניית הבית מבחוץ — ' + (e && e.message));
        if (my === extSeq && group) build(n);
      }
      if (my === extSeq) { extJob = null; syncCars(true); }
    })();
    if (my === extSeq) extJob = job;
  }
  function apply(n, L, b, farG) {
    layout = L; built = b;
    stats = { near: built.tris, far: farG.tris };
    if (!group) {
      group = new THREE.Group(); group.name = 'house8';
      group.position.set(cfg.origin[0], Y0, cfg.origin[1]);
    }
    if (leaf) { group.remove(leaf.group); leaf.dispose(); leaf = null; }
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
    if (inside) { near.visible = true; far.visible = nearGlass.visible = sign.visible = false; }
    if (peekS) { if (peekS.kind === 'ext') near.visible = nearGlass.visible = far.visible = sign.visible = false; else nearGlass.visible = false; }
    group.updateMatrixWorld(true);
    // הדלת הראשית ונקודת העמידה מולה (בעולם)
    const d = built.doors.find((q) => q.main) || built.doors[0];
    leaf = createDoorLeaf({ mat, kind: K.lacquer, t: 0.06, boards: true, ...d.leaf });
    leaf.set(0, inside); leaf.group.visible = near.visible;
    group.add(leaf.group);
    doorW = { ...toW(d.x, d.z), y: Y0 + d.y };
    const w = toW(d.sill.x, d.sill.z);
    sill = { x: w.x, z: w.z, out: [0, 1] };
    const o = arrive([sill.x, sill.z], sill.out, 'exit');
    doorOutW = { x: o.x, z: o.z, heading: 0 }; // 1.2 מ' מהסף, פונה צפונה — אל הדלת
    if (doorIn) doorIn.dispose();
    doorIn = walkDoor(ctx, { id: 'player_home', name: 'הבית שלי', at: [sill.x, sill.z], out: sill.out, halfW: d.sill.halfW, side: 'enter', open: () => hold || true, go: () => { enter(); } });
    blockW = built.blocks;
    let r = 0;
    for (const p of blockW) for (const q of p) r = Math.max(r, Math.hypot(q[0], q[1]));
    farR2 = (r + 14) ** 2;
    life.yard.attach({ layout, built, group, mat, toW, Y0, ground }); // הגינה והבריכה
    mine.post.attach({ layout, group, mat, toW, ground, door: doorOutW, drive: cfg.drive, right: !inBlocked(doorOutW.x + 1.75, doorOutW.z, 0.3), enter: () => enter() });
    mine.cars.attach({ group, mat, toW, ground, Y0, door: doorOutW, drive: layout.drive || cfg.drive, court: layout.court, stalls: layout.stalls, free: (x, z) => !inBlocked(x, z, 0.35) && !(layout.trees || []).some((t) => { const w = toW(t.x, t.z); return Math.hypot(w.x - x, w.z - z) < 0.8; }) });
    mine.days.pantry(life.pantry); life.setRest(mine.days.vigor); mine.days.attach({ group, mat, toW, ground, Y0, door: doorOutW, drive: cfg.drive, trees: layout.trees || [], right: !inBlocked(doorOutW.x + 1.75, doorOutW.z, 0.3), free: (x, z) => !inBlocked(x, z, 0.35) && !(layout.trees || []).concat(layout.plots || []).some((t) => { const w = toW(t.x, t.z); return Math.abs(w.x - x) < (t.w || 1) / 2 + 0.5 && Math.abs(w.z - z) < (t.d || 1) / 2 + 0.5; }) });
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
    const homes = call('city', 'homes'), owned = (call('economy', 'ownedVehicles') || []).filter((v) => !v.boat && !(homes && homes.holds(v.id))); // רכב שחונה בבית אחר שלך (city/homes) נשאר שם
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
    { id: 'morning', label: 'לישון עד הבוקר (07:00)', item: { name: 'לישון עד הבוקר', note: 'קמים ב-07:00', verb: 'לישון', art: { kind: 'sunrise' } } },
    { id: 'h2', label: 'לנוח שעתיים', item: { verb: 'לנוח', art: { kind: 'sleep', h: 2 } } },
    { id: 'h4', label: 'לישון 4 שעות', item: { verb: 'לישון', art: { kind: 'sleep', h: 4 } } },
    { id: 'h8', label: 'לישון 8 שעות', item: { verb: 'לישון', art: { kind: 'sleep', h: 8 } } },
    { id: 'save', label: 'רק לשמור את המשחק', item: { verb: 'לשמור', art: { kind: 'save' } } },
    { id: 'no', label: 'ביטול' },
  ];
  // מה השעה עכשיו, ומתי קמים — על כל כרטיס
  function sleepOpts() {
    const t = call('core', 'time') || ctx.clock, now = t && Number.isFinite(t.tod) ? t.tod : null, at = (h) => { const m = Math.round((((now + h) % 24) + 24) % 24 * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    const good = `ומחר יום טוב: +${mine.days.gain()}% על כל עבודה, ורצים מהר יותר`;
    return SLEEP.map((o) => ({ ...o, ...(o.item && /^(morning|h4|h8)$/.test(o.id) ? { item: { ...o.item, say: good, state: 'יום טוב +' + mine.days.gain() + '%' } } : null) })).map((o) => { const h = o.item && o.item.art.h; return h && now != null ? { ...o, item: { ...o.item, note: `עכשיו ${at(0)}, קמים ב-${at(h)}` } } : o.id === 'save' ? { ...o, item: { ...o.item, note: 'השעה לא משתנה' } } : o; });
  }
  function sleepFor(id) {
    const why = /^(morning|h\d)$/.test(id) ? call('missions', 'noSleep') : null;
    if (why) { say(why, 'bed', 3600); return false; }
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
    if (Number.isFinite(money) && money < price) return { ok: false, reason: 'חסר ₪' + (price - money).toLocaleString('he-IL'), price, next };
    return { ok: true, reason: null, price, next };
  }
  function buy(kind) {
    if (kind !== 'int' && kind !== 'ext') return false;
    const c = canBuy(kind);
    if (!c.ok) return false;
    if (!call('economy', 'spend', c.price, kind === 'int' ? 'home:interior' : 'home:exterior')) return false;
    if (peekS) endPeek();
    if (kind === 'ext') { ext = c.next; rebuild(ext); syncCars(true); }
    else int = c.next;
    LOAD.invalidate();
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
  // איזה פנים לבנות: הרמה שנקנתה, או (בהצצה) הרמה שמציצים בה
  let peekInt = 0;
  const ownHome = () => belongings.list('home').map((x) => x.id); // קנו עוד משהו — הפנים נבנה מחדש בביקור הבא
  // מהנתונים שהגיעו מה-Worker לרשתות: לכל קומה רשת וזכוכית, וטבעת עדינה לכל פעולה
  function assemble(data, g) {
    const IN = INSIDE(), rooms = new THREE.Group(); rooms.name = 'house8-interior';
    for (const q of data.meshes) {
      const a = new THREE.Mesh(q.main, IN.mat), b = new THREE.Mesh(q.glass, IN.glass), L = new THREE.Group();
      a.name = 'house8-interior-f' + q.f; b.name = 'house8-interior-glass-f' + q.f; b.renderOrder = 2;
      a.userData.tcFirst = true; // נשלח ראשון לכרטיס (render drawClassOf): העיר שמאחורי הקירות לא נצבעת
      for (const m of [a, b]) { m.receiveShadow = false; m.castShadow = false; m.userData.shadow = false; L.add(m); }
      rooms.add(L);
    }
    const rings = data.floors.map((L) => createActionMarks(data.actions.filter((a) => a.f === L.f && a.act !== 'exit'), { y: 0.05 }));
    g.add(rooms); for (const q of rings) if (q) { q.mesh.visible = false; g.add(q.mesh); }
    return { data, rooms, rings };
  }
  // סידור הבית תוך כדי ביקור: הפנים נבנה מחדש ב-Worker ומתחלף בפריים אחד; יוסף נשאר איפה שהוא. הבחירה האחרונה מנצחת
  let decoSeq = 0; const mineEnv = () => ({ group, toW, Y0, redeco, near(on) { near.visible = on; if (leaf) leaf.group.visible = on; }, hide(on) { if (view) view.testHide(on); } });
  async function redeco() {
    if (!inside || !I) { LOAD.invalidate(); return false; }
    const my = ++decoSeq, s = layout.main, hb = built.bases[s.b], own = ownHome(), fish = !!call('fishing', 'hasTrophy'), deco = life.deco(), my1 = mine.data();
    const data = ctx.sync ? buildInterior8(s, hb, int, own, fish, deco, my1) : await offload('house8.int', { cfg, n: layout.n, hb, t: int, own, fish, deco, mine: my1 }); data.wins = my1.ids;
    const V = LOAD.value(); if (my !== decoSeq || !inside || !I || !V) { for (const q of data.meshes) { q.main.dispose(); q.glass.dispose(); } return false; }
    const st = { ...walker.st };
    V.rooms.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); V.g.remove(V.rooms); for (const q of V.rings) if (q) { V.g.remove(q.mesh); q.dispose(); }
    Object.assign(V, assemble(data, V.g)); I = V.data; inner = V.rooms; marks = V.rings;
    mountInside(I.bake, group, I.ceil); walker = createWalker8(I); walker.place(st.x, st.z, Math.min(st.f, I.nf - 1), st.yaw); view.release(); view = makeView();
    life.redo(I, walker); mine.enter(I, walker, mineEnv(), true); actKey = ''; actNow = null; LOAD.rekey(); ctx.emit('home:deco', { deco });
    return true;
  }
  function* buildIn(S) {
    if (extJob) yield extJob; // קנו רמת חוץ והיא עוד נבנית — הפנים לפי הבניין החדש
    const s = layout.main, hb = built.bases[s.b], t = peekInt || int, own = ownHome();
    const fish = !!call('fishing', 'hasTrophy'); // קיר שיאים בסלון — רק כשיש מה לתלות
    const my1 = mine.data(), job = S.job('house8.int', { cfg, n: layout.n, hb, t, own, fish, deco: life.deco(), mine: my1 }, () => buildInterior8(s, hb, t, own, fish, life.deco(), my1));
    if (job.catch) job.catch(() => {});
    yield S.CLOSE;
    S.label('גאומטריה (Worker)');
    const data = yield job; data.wins = my1.ids;
    const g = new THREE.Group(); g.name = 'house8-inside';
    const { rooms, rings } = assemble(data, g); // interior_surf: חומר הפנים המשותף והאור האפוי
    yield 0.7;
    S.label('כרטיס');
    if (!S.sync) yield* S.warm(g);
    return { g, data, rooms, rings };
  }
  const LOAD = createInteriorLoader(ctx, { id: 'house8', build: buildIn, drop: (V) => { V.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const q of V.rings) if (q) q.dispose(); }, variant: () => ext + ':' + (peekInt || int) + ':' + ownHome().join() + (call('fishing', 'hasTrophy') ? ':f' : '') + ':' + life.decoKey() + ':' + mine.key() });
  function mountInterior(V) {
    I = V.data;
    innerG = V.g; inner = V.rooms; marks = V.rings;
    group.add(innerG);
    mountInside(I.bake, group, I.ceil); // interior_surf
    walker = createWalker8(I);
    life.enter(I, walker, null, { group, toW, Y0, passTime, redeco, cards: () => mine.cards() }); mine.enter(I, walker, mineEnv());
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
    life.leave(); mine.leave();
    if (innerG) group.remove(innerG);
    unmountInside(); // interior_surf
    innerG = null; inner = null; marks = null; I = null; walker = null;
    LOAD.release(); // נשאר בזיכרון לכניסה הבאה
  }
  // בבדיקות דטרמיניסטיות (ctx.sync) — נכנסים באותה קריאה (מחזיר true). במשחק — מסך מעבר, קצר כשהפנים כבר מוכן (מחזיר Promise)
  function enter() {
    life.yard.leave();
    if (!group || inside || peekS || busy) return false;
    if ((call('police', 'wanted') || 0) > 0) { say('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    const t0 = performance.now();
    if (!ctx.sync) return enterSoon(t0);
    let V = null;
    try { V = LOAD.ensureNow(); } catch (e) { ctx.warn('בניית הפנים של בית השחקן נכשלה', e && e.message); }
    if (!V) return false;
    enterNow(V, t0);
    call('ui', 'fade', false, 500);
    return true;
  }
  async function enterSoon(t0) {
    busy = true; hintKey = ''; hint(null);
    call('player', 'setControlEnabled', false);
    const ov = showOverlay('הבית שלי', levelOf(int).inside.split(' — ')[0] + ' · נכנסים…', 0.1, { quick: LOAD.ready(), engine: ctx.engine, row: [levelOf(ext).name, 'רמה ' + ext, 'עיצוב פנים ' + int], ...OV });
    let V = null;
    try { V = await LOAD.ensure({ onProgress: ov.progress }); await ov.shown; } catch (e) { ctx.warn('בניית הפנים של בית השחקן נכשלה', e && e.message); }
    busy = false;
    if (!V || !group) { if (V) LOAD.release(); ov.close(0); call('player', 'setControlEnabled', true); if (group) say('אי אפשר להיכנס כרגע', 'home'); return false; }
    enterNow(V, t0);
    ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
    ov.close(Math.max(0, MIN_SHOW - (performance.now() - t0)));
    return true;
  }
  // החלק שאחרי הבנייה: הפנים לסצנה, ההולך, המצלמה והשליטה
  function enterNow(V, t0) {
    mountInterior(V);
    walker.place(I.entry.x, I.entry.z, 0, 0);
    // קו הסף מבפנים: ההולך נעצר בקיר ב-0.4 מ' אחריו. עומדים 1.2 מ' ממנו פנימה (אם פנוי) — גם המצלמה שמאחור רואה את יוסף מיד
    doorOut = walkDoor(ctx, { id: 'player_home-exit', at: [I.entry.x, I.entry.z - 0.2], out: [0, 1], halfW: 0.7, y: I.entry.y, side: 'exit', go: () => { exit({ smooth: true }); } });
    for (const d of [1.4, 1.1, 0.8, 0.6]) if (walker.free(0, I.entry.x, I.entry.z - d)) { walker.place(I.entry.x, I.entry.z - d, 0, 0); break; }
    view = makeView();
    inside = true;
    near.visible = true; far.visible = false; nearGlass.visible = false; sign.visible = false; lod = 'near';
    if (leaf) { leaf.group.visible = true; leaf.set(0, true); }
    call('player', 'teleport', doorOutW.x, doorOutW.z, 0);
    call('player', 'setControlEnabled', false);
    const cam = call('render', 'camera');
    if (cam) { savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    call('render', 'setIndoor', true); call('render', 'setViewMax', 1000); // בחלונות העיר נראית עד ק"מ, כמו בבית השכן
    hintKey = ''; hint(null);
    ctx.emit('home:entered', { poi: cfg.poi.id, house: 'player', ext, int, ms: Math.round(performance.now() - t0), tris: I.tris });
    say('ברוך הבא הביתה · ' + levelOf(int).inside.split(' — ')[0] + ' · ' + AK() + ' בחדר ההורים — לישון · יוצאים בהליכה, דרך הדלת', 'home', 4200);
  }
  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה)
  let leaving = null;
  function exit({ smooth = false } = {}) {
    if (!inside) return false;
    if (smooth && !ctx.sync) {
      if (leaving) return true;
      hint(null);
      const ov = leaving = showOverlay('הבית שלי', 'יוצאים…', 0, { quick: true, engine: ctx.engine, row: ['להתראות'], ...OV });
      ov.shown.then(() => { if (leaving === ov) { swapOut(); ov.close(0); } });
      return true;
    }
    swapOut();
    return true;
  }
  function swapOut() {
    if (leaving) { leaving.close(0); leaving = null; }
    stopDoing(false);
    inside = false;
    if (view) { view.release(); view = null; }
    unmountInterior();
    actKey = ''; actNow = null;
    nearGlass.visible = true; sign.visible = true;
    if (leaf) leaf.set(0);
    call('render', 'setCameraOverride', null); call('render', 'setIndoor', false); call('render', 'setViewMax', null);
    const cam = call('render', 'camera');
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); savedNear = null; }
    call('player', 'teleport', doorOutW.x, doorOutW.z, Math.PI);
    call('player', 'setControlEnabled', true);
    hint(null);
    ctx.emit('home:exited', { poi: cfg.poi.id, house: 'player' });
  }
  // פעולה ליד פריט (F): מיטה — חלון שינה; ארון — בגדים אחרים באמת; ספה/שולחן — יושבים; שולחן עבודה / ספרייה — הטלפון; ועוד.
  // כל פעולה נראית: יוסף פונה אל הפריט ועושה תנועה (player.setAction על הבובה), והשעון זז כשכתוב שעבר זמן.
  const DOING = { // t — שניות, pose — התנוחה (player/action_pose.js), say — הכיתוב בסוף
    fridge: { t: 1.8, pose: 'pull', say: 'המקרר מלא' }, cook: { t: 3.5, pose: 'work', mins: 30, say: 'בישלת ארוחה חמה · עברו 30 דקות' },
    eat: { t: 4, seat: true, mins: 20, say: 'אכלת — בתיאבון! · עברו 20 דקות' }, sit: { t: 1e9, seat: true }, wash: { t: 2.4, pose: 'work', say: 'התרעננת' },
    trophy: { t: 2.5, pose: 'look' }, shelf: { t: 2, pose: 'look' }, tools: { t: 2, pose: 'look' }, view: { t: 2.5, pose: 'look' }, play: { t: 3, pose: 'work' },
    gym: { t: 4, pose: 'pull', mins: 30, say: 'התאמנת · עברו 30 דקות' },
  };
  const FACE_YAW = { N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2 };
  let doing = null; // {a, D, t, seat: {x, z, yaw}|null, done}
  function passTime(mins) {
    const t = call('core', 'time') || ctx.clock;
    if (!t || !Number.isFinite(t.tod)) return;
    let to = t.tod + mins / 60, d = t.day;
    if (to >= 24) { to -= 24; if (Number.isFinite(d)) d += 1; }
    if (Number.isFinite(d)) call('core', 'setTime', to, d); else call('core', 'setTime', to);
  }
  function startDoing(a, D, done) {
    stopDoing(false);
    let seat = null;
    const toItem = Math.atan2(a.cx - a.x, -(a.cz - a.z));
    if (D.seat) {
      // כיסא ליד שולחן — יושבים במקום, מול השולחן; ספה/כורסה — על המושב, עם הגב למשענת
      const yaw = a.chair ? toItem : FACE_YAW[a.face] ?? toItem + Math.PI;
      seat = a.chair ? { x: a.x, z: a.z, yaw } : { x: a.cx + Math.sin(yaw) * 0.08, z: a.cz - Math.cos(yaw) * 0.08, yaw };
      if (!a.chair) { seat = life.freeSeat(a, seat); if (!seat) { say('המקום תפוס. האורח יושב כאן', 'home', 2000); return; } }
      walker.st.yaw = yaw;
    } else walker.st.yaw = toItem;
    walker.st.speed = 0;
    doing = { a, D, t: 0, seat, done, run: a.k === 'tread' };
    if (D.pose && !doing.run) call('player', 'setAction', D.pose);
    hint(D.seat ? { keys: [AK()], text: 'לקום' } : null); actKey = '';
  }
  function stopDoing(finished) {
    const q = doing;
    if (!q) return;
    doing = null; actKey = '';
    call('player', 'setAction', null);
    hint(null);
    if (!finished) return;
    if (q.D.mins) passTime(q.D.mins);
    if (q.done) q.done(); else if (q.D.say) say(q.D.say, 'home', 2400);
  }
  function trophyText() {
    const j = (call('economy', 'jobs') || []).find((x) => x.id === 'racing');
    return j && j.count > 0 ? 'ארון הגביעים · ' + (j.count === 1 ? 'מירוץ אחד' : j.count + ' מירוצים') + ' מאחוריך' : 'ארון הגביעים עוד מחכה למירוץ הראשון שלך';
  }
  // המשימה אומרת "צא החוצה בדלת" (h1, הבוקר הראשון): יוסף עומד ליד המיטה שממנה קם, ו"F — לישון" היה הדבר הבולט על המסך
  let outT = 0, outNow = false;
  function missionOut(dt) {
    if ((outT -= dt) <= 0) { outT = 0.4; const a = call('missions', 'active'); outNow = !!a && /^צא החוצה/.test(a.objective || ''); }
    return outNow;
  }
  function openWardrobe() {
    const cur = call('player', 'outfit');
    const list = call('player', 'outfits') || [];
    if (!list.length) return;
    call('ui', 'choice', 'home8-wear', 'מה לובשים היום?', [...list.map((o) => ({ id: o.id, label: o.name + (o.id === cur ? ' ✓' : '') })), { id: 'no', label: 'ביטול' }]);
  }
  function wear(id) {
    const o = (call('player', 'outfits') || []).find((q) => q.id === id);
    if (!o || !inside || !I) return false;
    const a = actNow && actNow.act === 'wear' ? actNow : null;
    const put = () => { call('player', 'setOutfit', id); say('לבשת: ' + o.name, 'home', 2400); ctx.emit('home:outfit', { id }); };
    if (a) startDoing(a, { t: 1.1, pose: 'pull' }, put); else put();
    return true;
  }
  function doAction(a) {
    if (!a) return;
    ctx.emit('home:action', { act: a.act, k: a.k });
    if (a.mine) { hint(null); mine.act(a); return; }
    if (life.act(a)) { hint(null); return; }
    if (a.act === 'aqua') { if (mine.aqua.look(a)) { hint(null); actKey = ''; actNow = null; } return; }
    if (a.act === 'trophy' && mine.trophy(a)) { hint(null); actKey = ''; return; }
    if (a.act === 'sleep') { call('ui', 'choice', 'home8-door', 'לישון — ' + levelOf(int).inside.split(' — ')[0], sleepOpts(), { shop: 'side' }); ctx.emit('home:door-menu', { ext, int, spot: true }); return; }
    if (a.act === 'work' && a.k === 'desk' && mine.office) { hint(null); mine.office.open(a); return; }
    if (a.act === 'work' || a.act === 'read') { call('ui', 'openPhone', 'team'); return; }
    if (a.act === 'house' || a.act === 'design') { call('ui', 'openPhone', 'house'); return; }
    if (a.act === 'car') { call('ui', 'openPhone', 'garage'); return; }
    // הארון, קיר הנעליים והשידה: כל מה שיש לו (player/wardrobe.js), כולל מה שנקנה בחנויות; אחרי ההחלפה רואים את יוסף מלפנים
    // כל זמן שהלוח פתוח יוסף עומד מולנו, משמאל ללוח; כשיוצאים — עוד רגע מלפנים, וחוזרים מאחוריו
    if (a.act === 'wear') { if (call('player', 'openWardrobe', null, () => { if (view) view.mirror(1.6); })) { if (view) { walker.st.yaw = view.openSide(wst); view.mirror(1e6, false, 0.5); } } else openWardrobe(); return; }
    if (a.k === 'fire') { startDoing(a, { t: 3, pose: 'give', say: 'חם ונעים ליד האח' }); return; }
    const D = DOING[a.act];
    if (D) startDoing(a, D, a.act === 'trophy' ? () => say(trophyText(), 'home', 2800) : null);
  }

  function updateInside(dt, input) {
    if (view) view.step(); // C — מאחור ↔ גוף ראשון
    mine.tick(dt); if (mine.place.on) { if (actKey) { actKey = ''; actNow = null; } mine.place.step(dt, input); return; }
    if (mine.days.on) { if (actKey) { actKey = ''; actNow = null; } mine.days.stepIn(dt, input); return; }
    if (mine.office && mine.office.on) { if (actKey) { actKey = ''; actNow = null; } mine.office.step(dt, input); return; }
    if (mine.aqua.on) { if (actKey) { actKey = ''; actNow = null; } mine.aqua.step(dt, input); return; }
    life.always(dt); if (leaf && doorOut) leaf.set(Math.max(doorOut.amount, life.door()), true); // אורחים: הדלת נפתחת להם
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turnKeys = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    if (doing) {
      doing.t += dt;
      if (doing.t > 0.25 && (fwd || turnKeys || input.pressed('action') || input.pressed('use'))) { stopDoing(false); return; } // כל תנועה — קמים / מפסיקים
      if (doing.t >= doing.D.t) stopDoing(true);
      return;
    }
    if (life.step(dt, input)) { if (!life.busy()) walker.st.speed = 0; actKey = ''; actNow = null; return; } // מבשלים, אוכלים, או שהתפריט פתוח
    if (mine.busy()) { walker.st.speed = 0; if (actKey) { actKey = ''; hint(null); } return; }
    walker.step(fwd, 0, input.down('boost') ? 1 : 0, turnKeys * 2.2 * dt, dt);
    if (walker.st.climb) { if (actKey) { actKey = ''; hint(null); } return; }
    const st = walker.st;
    // הדלת — יוצאים בהליכה, בלי כפתור
    poseIn.x = st.x; poseIn.z = st.z; poseIn.y = st.h;
    doorOut.step(dt, poseIn);
    if (!inside || leaving) return;
    // המדרגות ופריט עם פעולה — הקרוב
    let best = null, bd = 1e9;
    const sn = walker.stairsNear(1.3);
    if (sn && sn.d < bd) { best = { act: 'stairs', s: sn, label: sn.dir === 'up' ? 'לעלות לקומה ' + (st.f + 2) : 'לרדת לקומה ' + st.f, keys: [AK()] }; bd = sn.d; }
    const sh = I.shelf, atShelf = sh && sh.f === st.f && !I.cups.length && (() => { const dx = st.x - sh.x, dz = st.z - sh.z, out = dx * sh.nx + dz * sh.nz; return out > 0 && out < 1.45 + (sh.high ? 0.7 : 0) && Math.abs(dx * sh.nz - dz * sh.nx) < sh.w / 2 + 0.3 && -(Math.sin(st.yaw) * sh.nx - Math.cos(st.yaw) * sh.nz) > 0.9; })(); // מסתכלים במדף הגביעים: הכורסה שליד לא מציעה לשבת (goals/shelf.js)
    for (const a of I.actions) {
      if (atShelf && a.act === 'sit') continue;
      if (a.f !== st.f || a.act === 'exit' || (a.act === 'sleep' && missionOut(dt))) continue;
      const d = Math.hypot(st.x - a.x, st.z - a.z);
      if (d < 0.75 && d < bd) { const label = life.label(a); if (label) { best = { ...a, label, keys: [AK()] }; bd = d; } }
    }
    { const q = life.near(); if (q && q.d < bd) { best = { ...q, keys: [AK()] }; bd = q.d; } } // אורח, דפיקה בדלת, טלפון
    { const q = mine.days.near(); if (q) { best = { ...q, keys: [AK()] }; bd = q.d; } } // צינור או נתיך
    if (!best) { const q = mine.near(); if (q) best = { ...q, keys: [AK()] }; } // תמונה על הקיר שמסתכלים בה
    if (best && best.act === 'aqua') { const q = mine.aqua.label(best); if (q) best = { ...best, label: q.text, sub: q.sub }; }
    if (best && best.act === 'trophy' && !best.sub) { const q = (call('goals', 'nearest', 1) || [])[0]; if (q) best = { ...best, sub: `הבא: ״${q.name}״. ${q.todo || q.desc || ''}` }; } // איזה גביע חסר, ואיך משיגים
    const key = best ? best.act + ':' + (best.k || '') + ':' + best.label : '';
    if (key !== actKey) { actKey = key; hint(best ? { keys: best.keys, text: best.label, sub: best.act === 'sleep' ? 'והמשחק נשמר' : best.sub || '' } : null); }
    actNow = best;
    if (!best) return;
    if (input.pressed('action')) {
      if (best.act === 'stairs') { walker.climb(best.s, 1.5); ctx.emit('home:stairs', { dir: best.s.dir, from: st.f }); }
      else doAction(best);
    }
  }

  // הצצה ברמה אחרת. בבדיקות — מיד; במשחק — הבנייה ב-Worker מאחורי מסך מעבר (מחזיר true מיד, וההצצה נפתחת כשמוכן)
  function peek(kind = 'ext', n) {
    if (!group || busy) return false;
    const target = n || Math.min(MAX_LEVEL, (kind === 'int' ? int : ext) + 1);
    if (peekS) endPeek();
    if (kind !== 'ext' && inside) exit();
    if (!ctx.sync) { peekSoon(kind, target); return true; }
    if (kind === 'ext') { const L = computeLayout(cfg, target); peekExt(target, L, buildHouse8(L, cfg, ground)); } else {
      peekInt = target;
      const V = LOAD.ensureNow();
      if (!V) { peekInt = 0; return false; }
      peekIn(target, V);
    }
    return true;
  }
  async function peekSoon(kind, target) {
    busy = true; hintKey = ''; hint(null);
    call('player', 'setControlEnabled', false);
    const t0 = performance.now();
    const ov = showOverlay('הצצה: רמה ' + target, kind === 'ext' ? levelOf(target).name : levelOf(target).inside.split(' — ')[0], 0.15, { engine: ctx.engine, row: ['הבית שלי'], ...OV });
    let ok = false;
    try {
      if (kind === 'ext') {
        const L = computeLayout(cfg, target);
        const b = sameGround() ? (await extOf(target, false)).b : buildHouse8(L, cfg, ground);
        ov.progress(0.7);
        await warmExt([b.main, b.glass]);
        if (group) { peekExt(target, L, b); ok = true; } else { b.main.dispose(); b.glass.dispose(); }
      } else {
        peekInt = target;
        const V = await LOAD.ensure({ onProgress: ov.progress });
        if (group) { peekIn(target, V); ok = true; } else LOAD.release();
      }
    } catch (e) { ctx.warn('ההצצה נכשלה — ' + (e && e.message)); }
    busy = false;
    if (!ok) { peekInt = 0; ov.close(0); call('player', 'setControlEnabled', true); if (group) say('ההצצה לא זמינה כרגע', 'home'); return; }
    ov.uncover(); await settled(ctx);
    ov.close(Math.max(0, MIN_SHOW - (performance.now() - t0)));
  }
  function peekExt(target, L, b) {
    const g = new THREE.Group(); g.name = 'house8-peek';
    const m1 = new THREE.Mesh(b.main, mat), m2 = new THREE.Mesh(b.glass, mat); if (b.heli) m1.add(new THREE.Mesh(b.heli, mat));
    m1.castShadow = m1.receiveShadow = m2.castShadow = m2.receiveShadow = true;
    g.add(m1, m2);
    group.add(g);
    const d = b.doors.find((q) => q.main); // הדלת של הרמה שמציצים בה (סגורה)
    if (d) { const lf = createDoorLeaf({ mat, kind: K.lacquer, t: 0.06, boards: true, ...d.leaf }); lf.set(0); g.add(lf.group); }
    peekS = { kind: 'ext', n: target, t: 0, group: g, tris: b.tris, cx: (L.cx0 + L.cx1) / 2 - 4 };
    near.visible = nearGlass.visible = far.visible = sign.visible = false;
    if (leaf) leaf.group.visible = false;
    peekOn();
  }
  // הצצה בפנים: הפנים ברמה הבאה (בבית הנוכחי), והמצלמה מסתובבת בסלון
  function peekIn(target, V) {
    mountInterior(V);
    const c = roomCenter(layout.main, 'living', 0) || roomCenter(layout.main, 'entry', 0) || { x: I.entry.x, z: I.entry.z };
    peekS = { kind: 'int', n: target, t: 0, group: null, tris: I.tris, room: c, y: built.bases[layout.main.b] };
    nearGlass.visible = false;
    peekOn();
  }
  function peekOn() {
    const { kind, n } = peekS;
    call('player', 'setControlEnabled', false);
    hint({ keys: [AK(), UK()], text: 'חזרה', sub: 'הצצה: רמה ' + n + ' — ' + (kind === 'ext' ? levelOf(n).he : levelOf(n).inside) });
    ctx.emit('home:peek', { kind, level: n });
  }
  function endPeek() {
    if (!peekS) return false;
    if (peekS.group) { group.remove(peekS.group); peekS.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    if (peekS.kind === 'int') { unmountInterior(); peekInt = 0; nearGlass.visible = true; }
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
    // הקיר ששמור לשיאי הדיג (כשבפנים): {x, y (רצפה), z, nx, nz, w} בעולם, או null
    fishWall: () => (inside && I && I.fish ? { f: I.fish.f, x: cfg.origin[0] + I.fish.x, y: Y0 + I.fish.y, z: cfg.origin[1] + I.fish.z, nx: I.fish.nx, nz: I.fish.nz, w: I.fish.w } : null),
    // מצב
    levels: () => ({ ext, int, max: MAX_LEVEL }),
    level: (n) => levelOf(n),
    levelsList: () => LEVELS.map((L) => ({ n: L.n, name: L.name, he: L.he, price: L.price, garage: L.garage, inside: L.inside, insideHe: L.insideHe })),
    canBuy, buy, grant, holdDoor(why) { hold = why || ''; holdT = 0.5; }, peek, endPeek, peeking: () => (peekS ? { kind: peekS.kind, n: peekS.n } : null),
    enter, exit, isInside: () => inside, busy: () => busy,
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (view ? view.debug() : null),
    viewTestHide: (on) => { if (view) view.testHide(on); return !!view; },
    // לסריקת המצלמה (tests/home/cam_scan.mjs): המצלמה מתייצבת במקום שבו ההולך עומד — sec שניות, בלי לצייר
    viewSettle(sec = 1.6) { if (!view || !inside) return null; for (let t = 0; t < sec; t += 1 / 30) this.frame(1 / 30); return view.debug(); },
    viewOcc: () => (view ? { R: view.debug().cut } : null),
    rooms: () => (I ? I.floors.map((L) => L.rooms.map((r) => ({ t: r.t, out: !!r.out, poly: r.poly.map((p) => [round(cfg.origin[0] + p[0]), round(cfg.origin[1] + p[1])]) }))) : null),
    interior: () => (I ? { tris: I.tris, floors: I.nf, flights: I.flights.length, keep: (I.keep || []).map((a) => ({ ...a, x: round(cfg.origin[0] + a.x), z: round(cfg.origin[1] + a.z), y: round(Y0 + a.y) })), actions: I.actions.map((a) => ({ f: a.f, k: a.k, act: a.act, label: a.label, x: round(cfg.origin[0] + a.x), z: round(cfg.origin[1] + a.z) })), walker: walker ? { f: walker.st.f, x: round(cfg.origin[0] + walker.st.x), z: round(cfg.origin[1] + walker.st.z), h: round(Y0 + walker.st.h), climbing: !!walker.st.climb } : null } : null),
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
      stopDoing(false);
    walker.place(a.x, a.z, a.f, walker.st.yaw);
      return { f: a.f, label: a.label };
    },
    // r5-fly: מקום המנחת בלי לגעת במסוק החונה — {x, z, y, r} או null
    padInfo() { const P = layout && layout.pad; if (!P || !built) return null; const w = toW(P.x, P.z); return { x: w.x, z: w.z, r: P.r, y: Y0 + (built.padTop || 0) }; },
    // המנחת (רמות 7–8): לפנות / להחזיר את המסוק החונה — למשימה שמנחיתה עליו מסוק. מחזיר {x, y, z, r} בעולם, או null אם אין מנחת
    padClear(on = true) {
      padFree = !!on; if (heliMesh) heliMesh.visible = !padFree;
      const P = layout && layout.pad; if (!P) return null;
      const w = toW(P.x, P.z); return { x: round(w.x), z: round(w.z), r: P.r, y: round(Y0 + (built.padTop || 0)) };
    },
    solidAt,
    solidNear: (X, Z) => { const lx = X - cfg.origin[0], lz = Z - cfg.origin[1]; return !!built && lx * lx + lz * lz < farR2; },
    setLevels(e, i, again = true) {
      const ne = Math.max(1, Math.min(MAX_LEVEL, e | 0 || 1)), ni = Math.max(1, Math.min(MAX_LEVEL, i | 0 || 1));
      const changed = ne !== ext;
      ext = ne; int = ni;
      LOAD.invalidate();
      if (changed && again && group) { rebuild(ext); syncCars(true); }
    },
    layout: () => layout,
    built: () => built,
    toWorld: toW, toLocal: toL, Y0: () => Y0,
    poi() {
      if (!doorOutW) return null;
      const g = toW(cfg.drive.x0 - 6.15, /* על הכביש, באותו מקום כמו לפני שהשביל קוצר */ (cfg.drive.z0 + cfg.drive.z1) / 2);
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
    // קו הסף (core/walkdoor.js): מבחוץ — עולם, מבפנים — מקומי; amount — כמה הדלת פתוחה
    sill: () => (sill ? { x: sill.x, z: sill.z, out: sill.out.slice(), inside: { at: I ? [I.entry.x, I.entry.z - 0.2] : null, out: [0, 1] }, amount: inside ? (doorOut ? doorOut.amount : 0) : doorIn.amount } : null),
    nearDoor() {
      const p = call('player', 'position');
      return !!(p && doorOutW && Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z) < DOOR_R);
    },
    parkedCars: () => [...parked.entries()].map(([id, vid]) => ({ id, vid })),
    syncCars: () => syncCars(true),
    sleepFor,
    sleepOptions: () => SLEEP.map((o) => ({ ...o })),
    doing: () => (doing ? { act: doing.a.act, k: doing.a.k, t: round(doing.t), seat: !!doing.seat } : null),
    stats: () => ({ far: stats.far, near: stats.near, interior: I ? I.tris : 0, calls: inside ? 4 : lod === 'near' ? 3 : 1, peek: peekS ? peekS.tris || 0 : 0 }),
    lod: () => lod,
    // ---- בכל צעד (כשהשחקן לא בבית השכן) ----
    update(dt, input, quiet) {
      if (!group) return;
      life.tick(dt); mine.post.tick(dt, inside); mine.days.tick(dt, inside); mine.cars.tick(dt, inside);
      if (peekS) {
        peekS.t += dt;
        if (peekS.t > PEEK_S || (peekS.t > 0.15 && (input.pressed('action') || input.pressed('use')))) endPeek();
        return;
      }
      if (inside) { if (!leaving) updateInside(dt, input); return; }
      if (busy) return; // מסך המעבר — הפנים (או ההצצה) עוד נבנים
      carsT -= dt;
      if (carsT <= 0) { carsT = 1.0; try { syncCars(false); } catch (e) { /* בלי רכבים */ } }
      if (quiet) { if (hintKey) { hintKey = ''; hint(null); } return; }
      const P = api('player');
      const p = P && P.position && P.position();
      if (!p) return;
      if (doorOutW) LOAD.approach(Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z)); // הפנים — ברקע, כשמתקרבים
      if (mine.cars.busy) { mine.cars.step(p, true, input, dt); return; } // רוחצים רכב בחצר, גם ליד השער
      const lx = p.x - cfg.origin[0], lz = p.z - cfg.origin[1];
      if (lx * lx + lz * lz > farR2) {
        if (hintKey) { hintKey = ''; hint(null); }
        doorIn.step(dt, null); if (leaf) leaf.set(doorIn.amount);
        return;
      }
      const mode = call('player', 'mode');
      if (mode === 'foot') {
        if (inBlocked(p.x, p.z, 0.25)) { if (lastValid) call('player', 'teleport', lastValid.x, lastValid.z, p.heading); }
        else lastValid = { x: p.x, z: p.z };
      } else if (mode === 'drive') {
        const vid = call('player', 'vehicle');
        if (vid != null && isAirCar(vid)) lastVeh = null; // מסוק ומטוס: טסים מעל הבית, והקירות נבדקים בטיסה עצמה (vehicles/air)
        else if (vid != null && inBlocked(p.x, p.z, 1.0)) { if (lastVeh) call('vehicles', 'teleport', vid, { x: lastVeh.x, z: lastVeh.z, heading: p.heading }); }
        else lastVeh = { x: p.x, z: p.z };
      }
      // הדלת: נכנסים בהליכה, בלי כפתור (core/walkdoor.js). ברכב שעצר ליד הבית — רק "E, לצאת מהרכב"
      const dDoor = Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z);
      if (hold && (holdT -= dt) <= 0) hold = ''; // holdDoor בלי קריאה חוזרת — נפתחת לבד
      pose.x = p.x; pose.z = p.z; pose.foot = mode === 'foot';
      if (mine.post.step(p, mode === 'foot', input)) { if (busy || inside) return; if (hintKey) hintKey = ''; if (leaf) leaf.set(doorIn.amount); doorIn.step(dt, pose); return; } // ארגזים ליד הדלת
      if (mine.cars.step(p, mode === 'foot', input, dt)) { if (hintKey) hintKey = ''; if (leaf) leaf.set(doorIn.amount); if (!mine.cars.busy) doorIn.step(dt, pose); return; } // מפתחות ורחיצה
      if (mine.days.step(p, mode === 'foot', input)) { if (hintKey) hintKey = ''; if (leaf) leaf.set(doorIn.amount); doorIn.step(dt, pose); return; } // דואר, ציפור והשכן
      if (life.yard.step(dt, p, mode === 'foot' && doorIn.amount < 0.05, input)) { if (life.yard.busy()) return; if (hintKey) hintKey = ''; if (leaf) leaf.set(doorIn.amount); doorIn.step(dt, pose); return; } // גינה, עצי פרי, בריכה
      doorIn.step(dt, pose);
      if (busy || inside) return;
      if (leaf) leaf.set(doorIn.amount);
      const key = mode === 'drive' && dDoor < 16 && Math.abs(p.kmh || 0) < 6 ? 'car' : '';
      if (key !== hintKey) { hintKey = key; hint(key ? { keys: [UK()], text: 'לצאת מהרכב', sub: 'הביתה נכנסים ברגל, בדלת' } : null); }
    },
    life, mine, // המטבח, השולחן והאורחים (home/life) · תמונות וגביעים (home/mine)
    frames: () => mine.frames(cfg.origin, Y0), frameNames: () => mine.names(), cupPlaces: () => mine.cups(cfg.origin, Y0),
    onChoice(e) {
      if (mine.onChoice(e)) return true;
      if (life.onChoice(e)) return true;
      if (e && e.id === 'home8-wear') return e.choice && e.choice !== 'no' ? wear(e.choice) : false;
      if (!e || e.id !== 'home8-door' || e.choice == null || e.choice === 'no') return false;
      return sleepFor(e.choice);
    },
    frame(real) {
      if (!group) return; if (!inside) mine.cars.frame(real || 1 / 60);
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
        wst.seated = false; wst.climb = !!st.climb;
        if (doing && doing.seat) { wst.seated = true; wst.x = doing.seat.x; wst.z = doing.seat.z; }
        else if (doing && doing.run) { wst.speed = 3; wst.x = doing.a.cx; wst.z = doing.a.cz; } // ההליכון: רצים במקום
        showFloors(st); // interior_surf
        life.frame(real || 1 / 60, wst, inner.children.map((q) => q.visible)); // לפני המצלמה: האוכל קובע איפה יושבים
        if (view) view.frame(wst, real || 1 / 60);
        { const pf = mine.frame(real || 1 / 60); if (pf) { inner.children.forEach((L, f) => { L.visible = f === pf - 1; }); if (marks) for (const q of marks) if (q) q.mesh.visible = false; return; } } // מצב ההעמדה: הבית מלמעלה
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
          if (leaf) leaf.group.visible = near.visible;
        }
      }
    },
    save: () => ({ ext, int, cars: [...parked.keys()], outfit: call('player', 'outfit') || null, life: life.save(), mine: mine.save() }),
    load(s) {
      if (!s || typeof s !== 'object') return;
      const e = Number(s.ext) || 1, i = Number(s.int) || 1;
      this.setLevels(e, i, true);
      life.load(s.life); mine.load(s.mine);
      call('player', 'setOutfit', typeof s.outfit === 'string' ? s.outfit : 'white'); // home נטענת אחרי player
    },
    dispose() {
      if (peekS) endPeek();
      if (inside) exit();
      LOAD.drop();
      if (group) group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
      group = null;
    },
  };
}

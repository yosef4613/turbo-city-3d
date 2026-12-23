// מערכת הבית (home) — שני בתים בראש הגבעה:
//   · בית השכן — הבית האמיתי של הבעלים (הנביאים 5, מהמודל haneviim-home גרסה 5). החלטת הבעלים 13.12: "בית מיוחד שתמיד ישאר" —
//     העיצוב (חוץ ופנים) לא משתנה; מבקרים בו (כניסה והליכה בפנים), בלי שינה ושמירה. POI ‏neighbor_home.
//   · בית השחקן — בית חדש ונפרד במגרש הסמוך (house8/*, data/home/house8.json): 8 רמות חוץ + 8 רמות פנים, מוסך 1→12, שינה ושמירה,
//     "הבית שלי" במפה, ב-GPS ובטלפון (POI ‏player_home).
// בית השכן:
// מבחוץ: רמת פירוט רחוקה (רשת אחת) ומעטפת קרובה עד ~150 מ' (אבן, חלונות שמאירים בלילה, גג, חצרות, חניה).
// מבפנים: נכנסים ויוצאים בהליכה דרך הדלת, בלי כפתור (core/walkdoor.js; הדלת נפתחת לבד — doorleaf.js). חדרים, מדרגות, מטבחים, רהיטים, אור חם. נבנה ב-Worker
// כשמתקרבים (core/interior_loader.js) או מאחורי מסך המעבר, וביציאה נשאר בזיכרון לכניסה הבאה.
// בית השכן — בלי שינה ושמירה (רק בבית השחקן). ה-POI ‏neighbor_home; ‏player_home — מבית השחקן.
import * as THREE from 'three';
import { buildPlan, LEVEL } from './plan.js';
import { buildShell, buildFar } from './exterior.js';
import { buildInterior } from './interior.js';
import { createWalker } from './walker.js';
import { createHomeMaterial, createGlassMaterial, HOME_UNIFORMS, nightFactor } from './material.js';
import { pointIn } from './geom.js';
import { buildEntrance } from './entrance.js';
import { createInteriorView, segBoxBlock } from '../../shared/interior_cam.js';
import { EYE } from './walker.js';
import { WALL_H } from './plan.js';
import { createHouse8 } from './house8/index.js';
import { createActionMarks } from '../../shared/interior_surf.js'; // interior_surf
import { INSIDE, mountInside, unmountInside, insideFrame, lightYosef } from './inside.js'; // interior_surf
import { createDoorLeaf } from './doorleaf.js';
import { walkDoor, arrive } from '../../core/walkdoor.js';
import { showOverlay } from '../../core/interior_overlay.js';
import { createInteriorLoader, settled } from '../../core/interior_loader.js';

// בית השכן — ה-POI (במקום player_home של פעם; home.json נשאר כמו שהוא)
const NEIGHBOR_POI = { id: 'neighbor_home', kind: 'place', name: 'בית השכן', radius: 25 };

const NEAR_IN = 140, NEAR_OUT = 165; // מעבר בין רמות הפירוט (עם היסטרזיס)
const DOOR_R = 3.2;                   // nearDoor: השחקן ליד הדלת
const CAR_R = 16;                     // ברכב שעצר (≤ 6 קמ"ש) על השביל/בחניה: ההנחיה "E — לצאת מהרכב"
const MIN_SHOW = 450;                 // מ"ש: מסך המעבר לא מהבהב
const OV_BG = 'radial-gradient(ellipse at 50% 40%,#5a4128 0%,#2c1e12 55%,#150d07 100%)';

export default function create() {
  const isAirCar = (vid) => { const V = api('vehicles'); return !!(V && V.air && V.air.is && V.air.is(vid)); };
  let ctx = null, R = null;
  let cfg = null, plan = null, model = null;
  let group = null, far = null, near = null, nearGlass = null, innerG = null; // innerG — הפנים, רק כשהשחקן בפנים
  let mat = null, glassMat = null;
  let ready = false, lod = 'far', inside = false, entering = false, LOAD = null;
  let walker = null, interiorData = null;
  let view = null, sitT = 0, sitAt = null; // r3-interior-cam: המצלמה מאחור + יוסף בפנים · ישיבה על המיטה
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46, seatBack: 0 };
  let house8 = null; // בית השחקן (house8/index.js)
  let Hb = 0, plinth = 1;
  let doorOut = null, bedSpot = null;
  let pathStart = null, entrance = null; // r2-unstuck: תחילת השביל מול הרחוב (יעד ה-GPS) · השלט, הלוחית וההילות
  let doorIn2 = null, doorOut2 = null, leaf = null, sill = null; // הדלת בהליכה: מבחוץ, מבפנים, הכנף, קו הסף (עולם)
  let prompt = null, promptT = 0;
  let hintKey = ''; // r9-home: ההנחיה הגדולה (ui.prompt)
  let savedNear = null;
  let lastValid = null, lastVeh = null;
  const _pos = {};
  const pose = { x: 0, z: 0, foot: true }, poseIn = { x: 0, z: 0, y: 0 };
  let IN_AT = null, IN_OUT = null; // קו הסף מבפנים (מקומי)
  let stats = { far: 0, near: 0, interior: 0 };
  let blockPolys = [];
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  const api = (id) => (ctx ? ctx.api(id) : null);
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };

  // מקומי → עולם
  function toWorld(x, y, z) {
    const c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY);
    return { x: cfg.origin[0] + x * c + z * s, y: Hb + y, z: cfg.origin[1] - x * s + z * c };
  }
  function toLocal(X, Z) {
    const c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY);
    const dx = X - cfg.origin[0], dz = Z - cfg.origin[1];
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  const headingWorld = (localYaw) => { let h = localYaw - cfg.rotY; h %= Math.PI * 2; if (h < 0) h += Math.PI * 2; return h; };

  function terrain(X, Z) {
    const w = api('world');
    const h = w && w.heightAt ? w.heightAt(X, Z) : 0;
    return Number.isFinite(h) ? h : 0;
  }

  // ה-POI: המיקום שלו (x,z) הוא תחילת השביל מול הרחוב — לשם ה-GPS מוביל (r2-unstuck: היה הדלת, והמסלול נגמר בנקודת
  // הכביש הקרובה לדלת — ברחוב אחר, "באמצע הבניין"). הדלת עצמה — ב-door.
  function poiObj() {
    if (!doorOut) return null;
    const g = pathStart || doorOut;
    return { id: NEIGHBOR_POI.id, kind: NEIGHBOR_POI.kind, name: NEIGHBOR_POI.name, x: round(g.x), z: round(g.z), heading: round(g.heading ?? doorOut.heading), radius: NEIGHBOR_POI.radius, building: null, door: { x: round(doorOut.x), z: round(doorOut.z), heading: round(doorOut.heading) } };
  }
  // תחילת השביל: מבין אמצעי הצלעות של מלבני השביל (cfg.drive) — זו הקרובה ביותר לכביש. מחזיר גם את השלט לידה
  function findPathStart(localGround) {
    const W = api('world');
    if (!W || !W.nearestRoad || !cfg.drive || !cfg.drive.length) return null;
    let best = null;
    for (const q of cfg.drive) {
      const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
      for (const [lx, lz, nx, nz] of [[cx, q.z1, 0, 1], [cx, q.z0, 0, -1], [q.x1, cz, 1, 0], [q.x0, cz, -1, 0]]) {
        const w = toWorld(lx, 0, lz);
        const r = W.nearestRoad(w.x, w.z, 80);
        if (r && (!best || r.dist < best.d)) best = { d: r.dist, lx, lz, nx, nz, q, road: r };
      }
    }
    if (!best || best.d > 40) return null;
    // 1.5 מ' מעבר לקצה השביל, לכיוון הרחוב
    const gx = best.lx + best.nx * 1.5, gz = best.lz + best.nz * 1.5;
    const gw = toWorld(gx, 0, gz);
    // השלט: בצד השביל (מחוץ למלבן), פונה לרחוב; החץ — לצד של הדלת כפי שרואים מהרחוב
    const side = best.nz !== 0 ? [best.q.x0 - 0.9, best.q.x1 + 0.9] : [best.q.z0 - 0.9, best.q.z1 + 0.9];
    const dl = cfg.door;
    let sx, sz;
    if (best.nz !== 0) { sx = Math.abs(side[0] - dl.x) > Math.abs(side[1] - dl.x) ? side[0] : side[1]; sz = best.lz - best.nz * 0.8; }
    else { sz = Math.abs(side[0] - dl.z) > Math.abs(side[1] - dl.z) ? side[0] : side[1]; sx = best.lx - best.nx * 0.8; }
    const ry = Math.atan2(best.nx, best.nz); // ‎+z של השלט → לרחוב
    const fx = -best.nx, fz = -best.nz;     // הצופה מהרחוב מסתכל פנימה
    const rx = -fz, rz = fx;                 // ימין של הצופה
    const arrow = ((dl.x - sx) * rx + (dl.z - sz) * rz) >= 0 ? 1 : -1;
    const hdg = Math.atan2(gw.x - toWorld(best.lx, 0, best.lz).x, -(gw.z - toWorld(best.lx, 0, best.lz).z));
    return {
      gps: { x: gw.x, z: gw.z, heading: (hdg + Math.PI) % (Math.PI * 2) },
      sign: { x: sx, z: sz, y: localGround(sx, sz), ry, arrow },
    };
  }

  // הנחיה קבועה וגדולה (ui.prompt) — רק כשהתוכן משתנה; בלי ui.prompt (ui בגיבוי) — הודעה רגילה
  const HINTS = {
    car: { keys: ['E'], text: 'לצאת מהרכב', sub: 'לבית השכן נכנסים ברגל, בדלת' },
    bed: { keys: ['F'], text: 'לישון עד הבוקר', sub: 'והמשחק נשמר' },
  };
  function hint(key) {
    if (key === hintKey) return;
    hintKey = key;
    const s = api('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(key ? HINTS[key] : null); } catch (e) { /* ui בגיבוי */ } }
    else if (key) say(HINTS[key].keys.join(' / ') + ' — ' + HINTS[key].text, key === 'bed' ? 'bed' : 'home', 2600);
  }

  function say(text, icon = 'home', ms = 2600) {
    if (prompt === text && promptT > 0) return;
    prompt = text; promptT = 4;
    call('ui', 'toast', text, { icon, ms });
  }

  // ---------- כניסה ויציאה ----------
  // הבנייה: הגאומטריה והאור האפוי ב-Worker, ואז העלאה לכרטיס — רשת בכל צעד
  function* buildIn(S) {
    const job = S.job('home.int', { model }, () => buildInterior(plan));
    if (job.catch) job.catch(() => {});
    yield S.CLOSE;
    S.label('גאומטריה (Worker)');
    const data = yield job;
    const g = new THREE.Group(); g.name = 'home-inside';
    const inner = new THREE.Mesh(data.main, INSIDE().mat); // interior_surf
    inner.name = 'home-interior';
    inner.castShadow = false; inner.receiveShadow = false; inner.userData.shadow = false; // interior_surf
    const innerGlass = new THREE.Mesh(data.glass, INSIDE().glass); // interior_surf
    innerGlass.name = 'home-interior-glass';
    innerGlass.renderOrder = 2;
    innerGlass.userData.shadow = false;
    g.add(inner, innerGlass);
    yield 0.7;
    S.label('כרטיס');
    if (!S.sync) yield* S.warm(g);
    return { g, data };
  }
  const dropIn = (V) => V.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });

  // בבדיקות דטרמיניסטיות (ctx.sync) — נכנסים באותה קריאה (מחזיר true). במשחק — מסך מעבר, קצר כשהפנים כבר מוכן (מחזיר Promise)
  function enter() {
    if (!ready || inside || entering) return false;
    if ((call('police', 'wanted') || 0) > 0) { say('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    const t0 = performance.now();
    if (!ctx.sync) return enterSoon(t0);
    let V = null;
    try { V = LOAD.ensureNow(); } catch (e) { ctx.warn('בניית הפנים נכשלה', e && e.message); }
    if (!V) return false;
    mount(V, t0);
    call('ui', 'fade', false, 500);
    return true;
  }
  async function enterSoon(t0) {
    entering = true; hint('');
    call('player', 'setControlEnabled', false);
    const ov = showOverlay('בית השכן', 'הבית של יוסף · נכנסים…', 0.1, { quick: LOAD.ready(), engine: ctx.engine, row: ['סלון', 'מטבח', 'חדרי שינה', 'מרתף'], icon: '🏠', bg: OV_BG });
    let V = null;
    try { V = await LOAD.ensure({ onProgress: ov.progress }); await ov.shown; } catch (e) { ctx.warn('בניית הפנים נכשלה', e && e.message); }
    entering = false;
    if (!V || !group) { if (V) LOAD.release(); ov.close(0); call('player', 'setControlEnabled', true); if (group) say('אי אפשר להיכנס כרגע', 'home'); return false; }
    mount(V, t0);
    ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
    ov.close(Math.max(0, MIN_SHOW - (performance.now() - t0)));
    return true;
  }
  // החלק שאחרי הבנייה: הפנים לסצנה, ההולך, המצלמה והשליטה
  function mount(V, t0) {
    interiorData = V.data;
    innerG = V.g;
    group.add(innerG);
    mountInside(interiorData.bake, group, WALL_H); // interior_surf
    stats.interior = interiorData.tris;
    walker = createWalker(plan, interiorData);
    walker.place(cfg.door.inside[0], cfg.door.inside[1], LEVEL.basement, cfg.door.insideYaw);
    // 1.2 מ' מעבר לסף, בכיוון ההליכה (אם פנוי) — גם המצלמה שמאחור רואה את יוסף כבר ברגע הכניסה (r3-interior-cam)
    {
      const y = cfg.door.insideYaw, { x: ix, z: iz } = arrive(IN_AT, IN_OUT, 'enter');
      if (walker.pick(ix, iz, LEVEL.basement) != null && !walker.blockedBy(ix, iz, LEVEL.basement)) walker.place(ix, iz, LEVEL.basement, y);
    }
    view = makeView(interiorData);
    sitT = 0; sitAt = null;
    inside = true;
    nearGlass.visible = false;
    near.visible = true; far.visible = false; lod = 'near';
    if (leaf) { leaf.group.visible = true; leaf.set(0, true); }
    // השחקן נשאר ליד הדלת מבחוץ, בלי שליטה; המצלמה — שלנו
    call('player', 'teleport', doorOut.x, doorOut.z, doorOut.heading);
    call('player', 'setControlEnabled', false);
    const cam = call('render', 'camera');
    if (cam) { savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    HOME_UNIFORMS.uInterior.value = 1;
    ctx.emit('home:entered', { poi: NEIGHBOR_POI.id, house: 'neighbor', ms: Math.round(performance.now() - t0) });
    hint('');
    say('ביקור אצל השכן · יוצאים בהליכה, דרך הדלת · לישון ולשמור — בבית שלך', 'home', 4200);
  }

  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה)
  let leaving = null;
  function exit({ smooth = false } = {}) {
    if (!inside) return false;
    if (smooth && !ctx.sync) {
      if (leaving) return true;
      hint('');
      const ov = leaving = showOverlay('בית השכן', 'יוצאים…', 0, { quick: true, engine: ctx.engine, row: ['להתראות'], icon: '🏠', bg: OV_BG });
      ov.shown.then(() => { if (leaving === ov) { swapOut(); ov.close(0); } });
      return true;
    }
    swapOut();
    return true;
  }
  function swapOut() {
    if (leaving) { leaving.close(0); leaving = null; }
    inside = false;
    if (view) { view.release(); view = null; }
    sitT = 0; sitAt = null;
    if (innerG) { group.remove(innerG); innerG = null; }
    unmountInside(); // interior_surf
    interiorData = null; walker = null; stats.interior = 0;
    LOAD.release(); // נשאר בזיכרון לכניסה הבאה
    nearGlass.visible = true;
    if (leaf) leaf.set(0);
    HOME_UNIFORMS.uInterior.value = 0;
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); savedNear = null; }
    call('player', 'teleport', doorOut.x, doorOut.z, doorOut.heading); // מעבר לסף, בכיוון ההליכה החוצה
    call('player', 'setControlEnabled', true);
    hint('');
    ctx.emit('home:exited', { poi: NEIGHBOR_POI.id, house: 'neighbor' });
  }

  // r3-interior-cam: המצלמה של הפנים — חסימה לפי הקומה של יוסף (קירות + רהיטים גבוהים), תקרה, רצפה
  function makeView(data) {
    const blockB = segBoxBlock(data.colliders.basement, data.boxes.basement, 0.2);
    const blockG = segBoxBlock(data.colliders.ground, data.boxes.ground, 0.2);
    const S = plan.stair;
    const v3 = new THREE.Vector3();
    return createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.copy(group.localToWorld(v3.set(x, y, z))),
      heading: (yaw) => headingWorld(yaw),
      block: (x, z, y) => (walker && walker.st.h >= 2.0 ? blockG : blockB)(x, z, y),
      ceiling: (x, z) => (!walker || walker.st.h >= 2.0 || S.heightAt(x, z) != null ? LEVEL.ground + WALL_H : WALL_H),
      floor: (x, z, y) => { if (!walker) return null; let b = null; for (const h of walker.surfaces(x, z)) if (h <= y + 0.01 && (b == null || h > b)) b = h; return b; },
      layer: 0,
    });
  }
  function sleep(hour = 7) {
    if (!ready) return false;
    const t = call('core', 'time') || ctx.clock;
    // ישנים עד הבוקר: אם השעה כבר עברה — זה מחר
    const day = t && Number.isFinite(t.day) ? t.day : null;
    const next = day != null && t && Number.isFinite(t.tod) && t.tod >= hour ? day + 1 : day;
    if (next != null) call('core', 'setTime', hour, next); else call('core', 'setTime', hour);
    const saved = call('core', 'save', 'auto');
    ctx.emit('home:slept', { from: t && Number.isFinite(t.tod) ? round(t.tod) : null, to: hour, saved: !!saved });
    say('לילה טוב… בוקר טוב! השעה ‎07:00 — המשחק נשמר', 'bed', 3600);
    return true;
  }
  function saveHere() {
    const ok = !!call('core', 'save', 'auto');
    if (ok) say('המשחק נשמר', 'save', 2000);
    return ok;
  }

  function nearDoor() {
    if (!ready || inside) return false;
    const p = call('player', 'position');
    if (!p) return false;
    return Math.hypot(p.x - doorOut.x, p.z - doorOut.z) < DOOR_R;
  }

  // ---------- בנייה ----------
  function build() {
    plan = buildPlan(model);
    // גובה הבסיס: מעל השטח הגבוה ביותר מתחת לבית (שהדשא והשטח לא יבצבצו מהרצפה)
    let hmax = -1e9, hmin = 1e9;
    for (const F of [plan.floors.basement, plan.floors.ground]) for (const r of F.rooms) {
      const xs = r.poly.map((p) => p[0]), zs = r.poly.map((p) => p[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.8) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.8) {
        if (!pointIn(x, z, r.poly)) continue;
        const ox = cfg.origin[0], oz = cfg.origin[1], c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY);
        const h = terrain(ox + x * c + z * s, oz - x * s + z * c);
        if (r.indoor) hmax = Math.max(hmax, h);
        hmin = Math.min(hmin, h);
      }
    }
    if (!Number.isFinite(hmax) || hmax < -1e8) hmax = 0;
    if (!Number.isFinite(hmin) || hmin > 1e8) hmin = hmax;
    Hb = hmax + (cfg.baseAboveTerrain || 0.45);
    plinth = Math.max(0.6, Hb - hmin + 0.6);

    // החצרות "בגובה הקרקע" (החניה) — לא על הבסיס
    const atGrade = new Set(cfg.atGrade || []);
    for (const r of plan.floors.basement.rooms) r.atGrade = atGrade.has(r.label);
    const localGround = (x, z) => { const w = toWorld(x, 0, z); return terrain(w.x, w.z) - Hb; };

    // דלת הכניסה: מדרגות מהשטח עד הסף
    const d = cfg.door;
    IN_AT = [d.inside[0] - 0.05, d.inside[1]]; IN_OUT = [-1, 0]; // ההולך נעצר בקיר ב-0.4 מ' אחרי הסף
    const dw = toWorld(d.x - 1.2, 0, d.z);
    const drop = Math.max(0, Hb - terrain(dw.x, dw.z));
    const nSteps = Math.max(0, Math.ceil(drop / 0.17));
    // הסף: לרגלי המדרגות, ולא פחות מ-0.4 מ' לפני המקום שבו הקיר עוצר (inBlocked עם 0.25)
    const sillX = Math.min(d.x - 0.75, d.x - 0.55 - Math.max(0, nSteps - 1) * 0.3), wS = toWorld(sillX, 0, d.z), wN = toWorld(sillX - 1, 0, d.z);
    sill = { x: wS.x, z: wS.z, out: [wN.x - wS.x, wN.z - wS.z] };
    const wOut = arrive([sill.x, sill.z], sill.out, 'exit');
    doorOut = { x: wOut.x, z: wOut.z, heading: headingWorld(-Math.PI / 2) }; // 1.2 מ' מהסף, פונה מערבה (מהבית)
    const ps = findPathStart(localGround);
    pathStart = ps ? ps.gps : null;

    const shell = buildShell(plan, {
      plinth, door: { x: d.x, z: d.z, ry: d.ry, steps: nSteps, drop },
      wallLamps: cfg.wallLamps, pots: cfg.pots, ground: localGround,
      pave: cfg.drive, entrySteps: { x: d.x, z: d.z, n: nSteps, drop },
    });
    const farG = buildFar(plan, { plinth });
    doorIn2 = walkDoor(ctx, { id: 'neighbor_home', name: 'בית השכן', at: [sill.x, sill.z], out: sill.out, halfW: 0.85, side: 'enter', open: () => ((call('police', 'wanted') || 0) > 0 ? 'לא עכשיו — המשטרה מחפשת אותך' : true), go: () => { enter(); } });
    doorOut2 = walkDoor(ctx, { id: 'neighbor_home-exit', at: IN_AT, out: IN_OUT, halfW: 0.7, y: LEVEL.basement, side: 'exit', go: () => { exit({ smooth: true }); } });
    stats.near = shell.tris; stats.far = farG.tris;

    mat = createHomeMaterial();
    glassMat = createGlassMaterial();
    group = new THREE.Group();
    group.name = 'home';
    group.position.set(cfg.origin[0], Hb, cfg.origin[1]);
    group.rotation.y = cfg.rotY;
    far = new THREE.Mesh(farG.main, mat); far.name = 'home-far';
    far.userData.shadowMinDist = 0;
    near = new THREE.Mesh(shell.main, mat); near.name = 'home-near';
    nearGlass = new THREE.Mesh(shell.glass, mat); nearGlass.name = 'home-near-glass';
    for (const m of [far, near, nearGlass]) { m.castShadow = true; m.receiveShadow = true; }
    group.add(far, near, nearGlass);
    near.visible = false; nearGlass.visible = false;
    if (shell.leaf) { leaf = createDoorLeaf({ mat, ry: d.ry, ...shell.leaf }); leaf.group.visible = false; group.add(leaf.group); }
    try {
      entrance = buildEntrance({ door: { x: d.x, z: d.z, ry: d.ry }, sign: ps ? ps.sign : null });
      entrance.group.visible = false;
      group.add(entrance.group);
    } catch (e) { entrance = null; ctx.warn('home', 'entrance: ' + (e && e.message)); }
    group.updateMatrixWorld(true);

    // שטחים חוסמים (השחקן ברגל / ברכב לא נכנס לקירות ולבסיס)
    blockPolys = [];
    for (const r of plan.floors.basement.rooms) if (!r.atGrade) blockPolys.push(r.poly);
    for (const r of plan.floors.ground.rooms) if (r.ext) blockPolys.push(r.poly);

    // המיטה לשינה: המיטה הגדולה בקומת הקרקע (יחידת ההורים)
    const beds = plan.floors.ground.furniture.filter((f) => f[0] === 'bed').sort((a, b) => b[5] - a[5]);
    const bd = beds[0];
    bedSpot = bd ? { x: bd[1], z: -bd[2], h: LEVEL.ground } : { x: -1.5, z: 5.5, h: LEVEL.ground };
  }

  function inBlocked(X, Z, pad = 0) {
    // r6-cpu: בלי אובייקטים ומערכים בכל קריאה (נקרא בכל צעד ליד הבית)
    const c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY);
    const dx = X - cfg.origin[0], dz = Z - cfg.origin[1];
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    for (const p of blockPolys) {
      if (pointIn(lx, lz, p)) return true;
      if (pad > 0 && (pointIn(lx + pad, lz, p) || pointIn(lx - pad, lz, p) || pointIn(lx, lz + pad, p) || pointIn(lx, lz - pad, p))) return true;
    }
    return false;
  }
  // המצלמה מבחוץ: כמה רחוק אפשר ללכת מ-o בכיוון d לפני קיר של אחד הבתים (null — אין קיר). בלי הקצאות
  function camHit(o, d, far) {
    if (!ready || inside || (house8 && house8.isInside())) return null;
    const n8 = !!house8, near0 = nearHome(o.x, o.z);
    if (!near0 && !(n8 && house8.solidNear(o.x, o.z))) return null;
    if (o.y > Hb + 9) return null;
    for (let t = 0.3; t < far; t += 0.15) {
      const X = o.x + d.x * t, Z = o.z + d.z * t;
      if ((near0 && inBlocked(X, Z, 0.15)) || (n8 && house8.solidAt(X, Z))) return Math.max(0.3, t - 0.15);
    }
    return null;
  }
  // r6-cpu: רדיוס סביב הבית (במערכת המקומית) — רחוק ממנו אין קירות לבדוק ואין דלת
  let farR2 = -1;
  function nearHome(X, Z) {
    if (farR2 < 0) {
      let r = 0;
      for (const p of blockPolys) for (const q of p) r = Math.max(r, Math.hypot(q[0], q[1]));
      if (doorOut) r = Math.max(r, Math.hypot(doorOut.x - cfg.origin[0], doorOut.z - cfg.origin[1]));
      farR2 = (r + 12) * (r + 12);
    }
    return (X - cfg.origin[0]) ** 2 + (Z - cfg.origin[1]) ** 2 < farR2;
  }

  function compileNow() {
    const r = call('render', 'renderer'), sc = call('render', 'scene'), cam = call('render', 'camera');
    if (!r || !sc || !cam) return;
    // קומפילציה מראש של כל התוכניות (כולל הזכוכית של הפנים) — אין "גמגום" בכניסה
    // (r4-gfx-inside2: חומר הפנים, הזכוכית שלו וסימוני הפעולות — עם אותם מאפיינים כמו הרשתות האמיתיות)
    const probe = new THREE.Group(), pg = new THREE.PlaneGeometry(0.01, 0.01), gg = new THREE.PlaneGeometry(0.01, 0.01), IN = INSIDE();
    pg.setAttribute('color', new THREE.BufferAttribute(new Uint16Array(12), 3, true)); pg.setAttribute('aPar', new THREE.BufferAttribute(new Float32Array(16), 4)); pg.setAttribute('aFac', new THREE.BufferAttribute(new Float32Array(8), 2));
    gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16), 4));
    const mk = createActionMarks([{ x: 0, y: 0, z: 0 }]);
    probe.add(new THREE.Mesh(pg, IN.mat), new THREE.Mesh(gg, IN.glass), mk.mesh);
    const unprobe = () => { group.remove(probe); pg.dispose(); gg.dispose(); mk.dispose(); };
    probe.position.set(0, -50, 0);
    group.add(probe);
    const vis = [far.visible, near.visible, nearGlass.visible];
    far.visible = near.visible = nearGlass.visible = true;
    try {
      if (typeof r.compileAsync === 'function') {
        r.compileAsync(group, cam, sc).catch(() => {}).finally(unprobe);
      } else { r.compile(sc, cam); unprobe(); }
    } catch (e) { unprobe(); }
    [far.visible, near.visible, nearGlass.visible] = vis;
  }

  function round(v) { return Math.round(v * 100) / 100; }

  return {
    id: 'home', needs: ['player'],
    async init(c) {
      ctx = c;
      model = await ctx.data.json('home/model.json');
      cfg = await ctx.data.json('home/home.json');
      if (!model || !cfg) throw new Error('חסרים נתוני הבית (data/home)');
      build();
      R = api('render');
      R.add(group);
      // בית השחקן (במגרש הסמוך) — אותו חומר, בנייה ונתונים נפרדים
      const c8 = await ctx.data.json('home/house8.json');
      if (c8) {
        house8 = createHouse8({ ctx, api, call, hint: (o) => { const s = api('ui'); if (s && typeof s.prompt === 'function') { try { s.prompt(o); } catch (e) { /* */ } } else if (o) say((o.keys || []).join(' / ') + ' — ' + o.text, 'home', 2600); }, say });
        await house8.init(c8, mat, glassMat);
        R.add(house8.group());
        ctx.on('ui:choice', (e) => { if (house8) house8.onChoice(e); });
      }
      LOAD = createInteriorLoader(ctx, { id: 'home', build: buildIn, drop: dropIn });
      compileNow();
      ctx.on('core:system-fallback', (e) => { if (e && e.id === 'render' && group) { const r = api('render'); if (r) { r.add(group); if (house8) r.add(house8.group()); } } });
      ready = true;
      const hp = house8 ? house8.poi() : null;
      ctx.emit('home:ready', { poi: hp ? hp.id : NEIGHBOR_POI.id, x: hp ? hp.x : round(doorOut.x), z: hp ? hp.z : round(doorOut.z), neighbor: NEIGHBOR_POI.id });
    },
    update(dt) {
      if (!ready) return;
      if (promptT > 0) { promptT -= dt; if (promptT <= 0) prompt = null; }
      if (entering || leaving) return; // מסך המעבר
      const input = ctx.input;
      if (!inside && house8) house8.update(dt, input, false);
      if (!inside && house8 && (house8.peeking() || house8.isInside() || house8.busy())) return;
      if (!inside) {
        const P = api('player');
        const p = P && (P.positionInto ? P.positionInto(_pos) : P.position && P.position());
        if (!p) return;
        LOAD.approach(Math.hypot(p.x - doorOut.x, p.z - doorOut.z)); // הפנים — ברקע, כשמתקרבים
        // רחוק מהבית: רק המיקום האחרון (במקום), בלי בדיקות קירות ודלת
        if (!nearHome(p.x, p.z)) {
          const m = call('player', 'mode');
          if (hintKey) hint('');
          doorIn2.step(dt, null); if (leaf) leaf.set(doorIn2.amount);
          if (m === 'foot') { if (lastValid) { lastValid.x = p.x; lastValid.z = p.z; } else lastValid = { x: p.x, z: p.z }; }
          else if (m === 'drive') { if (lastVeh) { lastVeh.x = p.x; lastVeh.z = p.z; } else lastVeh = { x: p.x, z: p.z }; }
          return;
        }
        const mode = call('player', 'mode');
        // לא נכנסים לקירות של הבית (ברגל וברכב)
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
        const dDoor = Math.hypot(p.x - doorOut.x, p.z - doorOut.z);
        pose.x = p.x; pose.z = p.z; pose.foot = mode === 'foot';
        doorIn2.step(dt, pose);
        if (entering || inside) return;
        if (leaf) leaf.set(doorIn2.amount);
        if (mode === 'drive' && dDoor < CAR_R && Math.abs(p.kmh || 0) < 6) hint('car');
        else if (hintKey) hint('');
        return;
      }
      // ---- בפנים ----
      if (view) view.step(); // C — מאחור ↔ גוף ראשון
      const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
      const turnKeys = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
      if (sitT > 0) { sitT -= dt; if (fwd || turnKeys || sitT <= 0) { sitT = 0; sitAt = null; } }
      walker.step(sitT > 0 ? 0 : fwd, 0, input.down('boost') ? 1 : 0, sitT > 0 ? 0 : turnKeys * 2.2 * dt, dt);
      const st = walker.st;
      // בית השכן: בלי שינה ובלי שמירה (החלטת הבעלים 13.12) — רק יציאה, בהליכה דרך הדלת
      poseIn.x = st.x; poseIn.z = st.z; poseIn.y = st.h;
      doorOut2.step(dt, poseIn);
      if (leaf) leaf.set(inside ? doorOut2.amount : 0, inside);
      if (inside && hintKey) hint('');
    },
    frame(alpha, real) {
      if (!ready) return;
      const tod = ctx.clock ? ctx.clock.tod : 12;
      const nf = nightFactor(tod);
      HOME_UNIFORMS.uNight.value = nf;
      HOME_UNIFORMS.uWindowGlow.value = 0.08 + 0.92 * nf;
      const pk8 = house8 ? house8.peeking() : null;
      const in8 = !!(house8 && (house8.isInside() || (pk8 && pk8.kind === 'int')));
      HOME_UNIFORMS.uInterior.value = inside || in8 ? 0.95 + 0.45 * nf : 0;
      if (inside || in8) { insideFrame(nf, real || 1 / 60); lightYosef(call('render', 'scene'), nf); } // interior_surf
      if (house8 && !inside) house8.frame(real);
      const cam = call('render', 'camera');
      if (!inside && cam) {
        group.getWorldPosition(tmp);
        const d = cam.position.distanceTo(tmp);
        if (lod === 'far' && d < NEAR_IN) lod = 'near';
        else if (lod === 'near' && d > NEAR_OUT) lod = 'far';
        far.visible = lod === 'far';
        near.visible = nearGlass.visible = lod === 'near';
        if (leaf) leaf.group.visible = lod === 'near';
      }
      if (entrance) { entrance.group.visible = !inside && lod === 'near'; if (entrance.group.visible) entrance.update(nf); }
      if (inside && walker) {
        // מבט עיניים: עכבר/מקשים
        const m = ctx.input.mouse ? ctx.input.mouse() : null;
        if (m && (m.dx || m.dy)) walker.look(m.dx * 0.0025, -m.dy * 0.0022);
        // r3-interior-cam: מאחור (יוסף נראה) או גוף ראשון — לפי ההגדרה / C
        const st = walker.st;
        wst.x = st.x; wst.z = st.z; wst.y = st.eyeY - EYE; wst.eyeY = st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
        wst.speed = st.speed; wst.run = st.speed > 2.5 ? 1 : 0;
        wst.seated = sitT > 0 && !!sitAt; wst.seatH = sitAt ? sitAt.seatH : 0.46; wst.seatBack = wst.seated ? 0.42 : 0;
        if (view) view.frame(wst, real || 1 / 60);
      }
    },
    save() { return { inside: false, house8: house8 ? house8.save() : null }; },
    load(s) { if (s && s.house8 && house8) house8.load(s.house8); },
    snapshot() {
      const st = walker ? walker.st : null;
      return {
        ready, inside, lod,
        poi: poiObj(),
        base: round(Hb),
        tris: { ...stats },
        house8: house8 ? { ...house8.levels(), lod: house8.lod(), peek: house8.peeking(), stats: house8.stats() } : null,
        walker: st ? { x: round(st.x), z: round(st.z), h: round(st.h), yaw: round(st.yaw) } : null,
      };
    },
    dispose() {
      if (inside) exit();
      hint('');
      if (group) {
        const r = api('render');
        if (r) r.remove(group);
        group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      if (LOAD) LOAD.drop();
      if (entrance) { entrance.dispose(); entrance = null; }
      if (house8) { const r = api('render'); if (r && house8.group()) r.remove(house8.group()); house8.dispose(); house8 = null; }
      if (mat) mat.dispose();
      if (glassMat) glassMat.dispose();
      group = null; ready = false;
    },
    api: {
      // ה-POI של בית השחקן ("הבית שלי"): {id:'player_home', kind, name, x, z, heading, radius, door}
      poi: () => (house8 ? house8.poi() : null),
      // שני הבתים: בית השחקן ובית השכן
      pois: () => [house8 ? house8.poi() : null, doorOut ? poiObj() : null].filter(Boolean),
      // מידע על בית השחקן: מרכז, הבסיס, הדלת, החניות, הרמות (ext — חוץ, int — פנים)
      info: () => (ready && house8 ? { ...house8.info(), inside: inside || house8.isInside() } : null),
      inside: () => inside || !!(house8 && house8.isInside()),
      // הכניסה לבית השחקן (הפנים נבנה עכשיו, ברמת הפנים שנקנתה); לבית השכן — neighbor.enter()
      enter: () => (house8 && !inside && !entering ? house8.enter() : false),
      exit: (o) => (inside ? exit(o) : house8 ? house8.exit(o) : false),
      // r3-interior-cam: מצב מצלמת הפנים (לבדיקות) — בבית השכן או בבית השחקן
      view: () => (view ? view.debug() : house8 && house8.view ? house8.view() : null),
      viewTestHide: (on) => { if (view) { view.testHide(on); return true; } return !!(house8 && house8.viewTestHide && house8.viewTestHide(on)); },
      // לישון עד השעה hour (ברירת מחדל 07:00) ולשמור
      sleep: (hour = 7) => sleep(hour),
      saveHere: () => saveHere(),
      nearDoor: () => (house8 ? house8.nearDoor() : false),
      sill: () => (house8 ? house8.sill() : null),
      // משולשים וקריאות ציור (לבדיקות ביצועים): בית השחקן + בית השכן
      stats: () => {
        const h8 = house8 ? house8.stats() : { far: 0, near: 0, calls: 0 };
        return { far: h8.far, near: h8.near, interior: house8 && house8.isInside() ? h8.interior : stats.interior, calls: h8.calls, neighbor: { far: stats.far, near: stats.near, interior: stats.interior, calls: inside ? 4 : lod === 'near' ? 2 : 1 } };
      },
      // לבדיקות: הזזת ההולך בפנים — בבית השחקן: קואורדינטות עולם וקומה (מספר); בבית השכן: מקומי ו-'basement'/'ground'
      walkTo(x, z, yaw, level) {
        if (house8 && house8.isInside()) return house8.walkTo(x, z, yaw, level);
        if (!inside || !walker) return false;
        const want = level === 'ground' ? LEVEL.ground : level === 'basement' ? LEVEL.basement : walker.st.h;
        const h = walker.pick(x, z, want) ?? walker.surfaces(x, z)[0];
        if (h == null) return false;
        walker.place(x, z, h, Number.isFinite(yaw) ? yaw : walker.st.yaw);
        return true;
      },
      // ---- בית השחקן: רמות, קנייה, הצצה (מעבר לחוזה) ----
      levels: () => (house8 ? house8.levels() : null),
      levelsList: () => (house8 ? house8.levelsList() : []),
      canBuy: (kind) => (house8 ? house8.canBuy(kind) : { ok: false, reason: 'הבית לא מוכן' }),
      buyLevel: (kind) => (house8 ? house8.buy(kind) : false),
      holdDoor: (why) => { if (house8 && house8.holdDoor) house8.holdDoor(why); }, // הדלת סגורה בחצי השנייה הקרובה (קוראים בכל צעד)
      grant: (kind, level) => (house8 ? house8.grant(kind, level) : false), // בלי תשלום, רק כלפי מעלה (הסיפור)
      peek: (kind, n) => (house8 ? house8.peek(kind, n) : false),
      endPeek: () => (house8 ? house8.endPeek() : false),
      peeking: () => (house8 ? house8.peeking() : null),
      sleepFor: (id) => (house8 ? house8.sleepFor(id) : false),
      sleepOptions: () => (house8 ? house8.sleepOptions() : []),
      parkedCars: () => (house8 ? house8.parkedCars() : []),
      syncCars: () => (house8 ? house8.syncCars() : false),
      // לבדיקות ולצילומים: קביעת הרמות בלי תשלום
      camHit,
      padInfo: () => (house8 ? house8.padInfo() : null), // r5-fly: המנחת של הבית (רמות 7–8), או null
      padClear: (on) => (house8 ? house8.padClear(on) : null), // המנחת: לפנות את המסוק החונה (משימות)
      setLevels: (e, i) => (house8 ? (house8.setLevels(e, i), true) : false),
      interior: () => (house8 ? house8.interior() : null),
      goToAction: (k) => (house8 ? house8.goToAction(k) : null),
      doing: () => (house8 ? house8.doing() : null),
      stairsTest: (f) => (house8 ? house8.stairsTest(f) : false),
      // ההולך בפנים (בית השחקן): מצב בעולם (קומה, מיקום, גובה, כיוון, "מטפס במדרגות") ו-free(X, Z, f) — לחסימה. null בחוץ / בבית השכן
      walker: () => (house8 ? house8.walker() : null),
      // ---- בית השכן (הבית של יוסף, הנביאים 5) — ביקור בלבד ----
      neighbor: {
        poi: () => (doorOut ? poiObj() : null),
        info() {
          if (!ready) return null;
          const pk = cfg.parking ? toWorld(cfg.parking.x, 0, cfg.parking.z) : null;
          const c = toWorld(-4, 0, 0);
          const bw = bedSpot ? toWorld(bedSpot.x, bedSpot.h, bedSpot.z) : null;
          return {
            x: round(c.x), z: round(c.z), base: round(Hb), rotY: cfg.rotY,
            door: { x: round(doorOut.x), z: round(doorOut.z), heading: round(doorOut.heading) },
            parking: pk ? { x: round(pk.x), z: round(pk.z), heading: round(headingWorld(cfg.parking.headingLocal || 0)) } : null,
            bed: bw ? { x: round(bw.x), y: round(bw.y), z: round(bw.z) } : null,
            inside, lod,
          };
        },
        enter: () => (house8 && (house8.isInside() || house8.busy()) ? false : enter()),
        exit: (o) => exit(o),
        nearDoor: () => nearDoor(),
        // קו הסף (core/walkdoor.js): מבחוץ — עולם, מבפנים — מקומי; amount — כמה הדלת פתוחה
        sill: () => (sill ? { x: sill.x, z: sill.z, out: sill.out.slice(), inside: { at: IN_AT.slice(), out: IN_OUT.slice() }, amount: inside ? doorOut2.amount : doorIn2.amount } : null),
        stats: () => ({ far: stats.far, near: stats.near, interior: stats.interior, calls: inside ? 4 : lod === 'near' ? 2 : 1 }),
      },
    },
  };
}

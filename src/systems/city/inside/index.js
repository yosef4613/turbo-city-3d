// פנים של עסקים בעיר: לכל חנות עם מותג (city/shops.js) נכנסים ויוצאים בהליכה דרך הדלת. בפנים: חדר אמיתי (rooms/*.js), המצלמה מאחורי יוסף,
// מוכר שפונה אליך ומדבר, קונים, תפריט קנייה עם המלאי והמחירים של המשחק הקודם, ויציאה חזרה לרחוב.
// החיבור: שורה אחת ב-city/index.js (withInside), ו-city.api.inside() לבדיקות. הבנייה במנות (compose.js · run) — בלי קיפאון.
import { homesRow } from './homes_menu.js'; // r9-homes
import * as THREE from 'three';
import { chainRow, buyMenu, manageMenu, standSub } from './chain.js';
import { compose, insideMats } from './compose.js';
import { setBrands, loadLogos, loadArt, deep, accent, brandMeta, shopSign, menuBoard, text } from './labels.js';
import { shell } from './shell.js';
import { levelDef, extras } from './upgrade.js';
import { CATALOG, entryOf, restItems, loadMore, needsMore, hasRoom, roomOf } from './catalog.js';
import { keepMenu } from './keep_menu.js';
import { wearShopMenu } from '../../player/wardrobe_menu.js';
import { createWalker } from './walker.js';
import { crowdSteps } from './crowd.js';
import { createDoors } from './doors.js';
import { takeMaterial, giveMaterial } from '../../player/human_mat.js';
import { createStreetDoor } from './doorway.js';
import { createOwnerSet, findPlaces, stockOf } from './owner.js';
import { seeThrough } from '../../../shared/see_through.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { createInteriorLoader, settled, enterSay, runSteps, warmSteps } from '../../../core/interior_loader.js';
import { nightFactor } from './material.js';
import { skyColors } from '../airport/terminal/outside.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorView } from '../../../shared/interior_cam.js';

export const INSIDE_LAYER = 8;
const POOL = { high: { seller: 2, pax: 6, kid: 2 }, low: { seller: 2, pax: 5, kid: 2 } };
const NEAR_R = 26, TWO_R = 14, MIN_SHOW = 450;

export function createInside({ env, ctx, shops }) {
  setBrands(env.brands || null);
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  let state = 'out', T = null, hintKey = '', menu = null, said = false, sayT = 0, bag = [], lastT = performance.now(), OWN = {}, ownT = 0, shelving = 0; // OWN — עסק → { shelved }: מתי סידרו את הסחורה (owner.js)
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  const toast = (t, icon = 'shop', ms = 3200) => call('ui', 'toast', t, { icon, ms });
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  function hint(h) { const k = h ? h.text + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); }

  // ---------- הדלתות בעיר ----------
  const ELSEWHERE = new Set(['fuel']); // תחנות הדלק: הפנים שלהן במכונה 64 (city/rooms) — כאן לא פותחים דלת
  let testLock = false, testHits = 0, cleared = 0, DOORS = null, near = null, tick = 0, WD = null, SD = null; // WD — הדלת הקרובה (walkdoor), SD — הכנפיים
  function doors() {
    if (DOORS) return DOORS;
    const list = shops() || []; if (!list.length) return [];
    DOORS = [];
    for (const s of list) { const e = entryOf(s.brand); if (!hasRoom(e) || !s.sign || ELSEWHERE.has(s.brand)) continue; const D = { bid: s.bid, brand: s.brand, name: e.name || s.name, x: s.sign.x + s.sign.nx * 1.1, z: s.sign.z + s.sign.nz * 1.1, nx: s.sign.nx, nz: s.sign.nz, biz: s.biz }; if (gapAt(D) >= 1.1) DOORS.push(D); } // פחות מ-1.1 מ' עד הבניין שממול — אי אפשר לעמוד שם: זה קיר, לא דלת
    // המכוניות החונות (street/parked.js) מפנות את המעבר: עד 3.2 מ' מהחזית, גם בדלתות של המבנים הגדולים (city/rooms)
    const pts = []; for (const d of DOORS) for (const k of [0.4, 1.3, 2.1]) pts.push({ x: d.x + d.nx * k, z: d.z + d.nz * k });
    try { const R = call('city', 'rooms'); for (const p of (R && R.places ? R.places() : [])) for (const q of p.doors || []) if (Number.isFinite(q.x)) pts.push({ x: q.x, z: q.z }); } catch { /* */ }
    cleared = call('city', 'parkedClear', pts, 1.1) || 0;
    return DOORS;
  }
  { const R = api('render'); if (R && R.add) SD = createStreetDoor((g) => R.add(g)); } // כבר בטעינה: השיידר של הדלת מתקמפל ב-prewarm, ולא באמצע המשחק
  const _p = {}, _c = new THREE.Vector3();
  const doorY = (d) => (env.H ? env.H(d.x - d.nx * 1.1, d.z - d.nz * 1.1) : 0);
  // בניין שיש לו פנים בערכה של המבנים הגדולים (city/rooms, מכונות 62–64) — הדלת שלו קודמת, לא פותחים שם חנות
  let TAKEN = null;
  function taken(d) {
    if (!TAKEN) { TAKEN = []; try { const R = api('city').rooms && api('city').rooms(); for (const p of (R && R.places ? R.places() : [])) for (const q of p.doors || []) if (Number.isFinite(q.x)) TAKEN.push(q); } catch { /* */ } }
    if (d.tk === undefined) d.tk = TAKEN.some((q) => Math.hypot(q.x - d.x, q.z - d.z) < 12); // הדלתות לא זזות
    return d.tk;
  }
  function stepOut(dt) {
    if (!near && (tick + 1) % 8) { tick++; return; } // אין דלת קרובה: רק החיפוש, פעם ב-8 צעדים
    const Pl = api('player'), p = Pl && (Pl.positionInto ? Pl.positionInto(_p) : Pl.position && Pl.position()); if (!p) return;
    const foot = call('player', 'mode') === 'foot';
    if (near) {
      const d = Math.hypot(near.x - p.x, near.z - p.z);
      if (foot) loader(near).approach(d); // מתחיל לבנות ברקע כשמתקרבים ברגל
      lookIn(near); const w = WD; w.step(dt, { x: p.x, z: p.z, foot }); if (state !== 'out' || w !== WD) return; SD.open(w.amount); // go() נכנס, ומשחרר את הדלת
    }
    if (++tick % 8) return;
    let best = null, bd = NEAR_R * NEAR_R;
    if (foot || Math.abs(p.kmh || 0) < 25) for (const d of doors()) { const q = (d.x - p.x) ** 2 + (d.z - p.z) ** 2; if (q < bd && !taken(d)) { bd = q; best = d; } }
    seconds(p, best);
    if (best === near) return;
    leaveDoor(); near = best; if (!best) return;
    const y = doorY(best);
    if (!SD) SD = createStreetDoor((g) => call('render', 'add', g));
    SD.show(best, y, doorView(best.brand)); SEE.door('shop', { key: seeKey(best), x: best.x - best.nx * 0.985, y, z: best.z - best.nz * 0.985, nx: best.nx, nz: best.nz, w: 2.08, h: 2.55 }); SD.light(tod());
    // הסף: 0.75 מ' לפני החזית (השחקן נעצר בקיר 0.4–0.72 מ' ממנה)
    WD = walkDoor(ctx, { id: 'shop-' + best.bid, name: best.name, at: [best.x - best.nx * 0.35, best.z - best.nz * 0.35], out: [best.nx, best.nz], vis: 2.08, depth: 0.75, side: 'enter', open: () => (testLock === true ? 'סגור' : true), go: () => { if (testLock) testHits++; else enter(best); } });
  }
  const doorView = (brand) => { const e = entryOf(brand) || {}; return e.win ? 'win:' + e.win : e.room; }; // הציור שמבעד לדלת, עד שהחדר מוכן
  // עוד דלת אחת, סגורה: הקרובה ביותר אחרי best, כשהשחקן עומד מול החזית שלה. בלעדיה רואים שם חזית בלי דלת
  let two = null;
  function seconds(p, best) {
    let b = null, bd = TWO_R * TWO_R; if (best && SD) for (const d of doors()) { if (d === best) continue; const dx = p.x - d.x, dz = p.z - d.z, q = dx * dx + dz * dz; if (q < bd && dx * d.nx + dz * d.nz > 0.5 && !taken(d)) { bd = q; b = d; } }
    if (!b) { if (two) { two = null; SD.second(null); SEE.door('shop2', null); } return; }
    const key = 'shop:' + b.brand; if (b !== two) { two = b; b.dy ??= doorY(b); SEE.door('shop2', { key, x: b.x - b.nx * 0.985, y: b.dy, z: b.z - b.nz * 0.985, nx: b.nx, nz: b.nz, w: 2.08, h: 2.55 }); }
    SD.second(b, b.dy, doorView(b.brand), SEE.has(key));
  }
  // החנות עצמה מבעד לדלת, והרחוב האמיתי מבפנים (shared/see_through.js). עד שהחדר מוכן — הציור לפי סוג החנות (doorway.js)
  const SEE = seeThrough(ctx);
  // עסק של השחקן ששודרג או שיש בו עובד נראה אחרת — צילום משלו
  const seeKey = (d) => 'shop:' + d.brand + (levelOf(d) || hiredOf(d) ? ':' + (bizId(d) || '') + ':' + levelOf(d) + (hiredOf(d) ? 'w' : '') : '');
  function lookIn(d) {
    const key = seeKey(d), L = loader(d); if (SEE.off || SEE.has(key) || !L.ready()) return;
    const V = L.value(), def = roomOf(d.brand); if (!V || !def) return;
    const q = place(d), dx = def.doorX || 0, o = q.toWorld(dx, 0.02);
    SEE.inside(key, { objs: [V.group], layer: INSIDE_LAYER, x: o.x, y: q.O.y, z: o.z, nx: -q.v[0], nz: -q.v[1], w: 2.1, h: 2.6, box: [-def.W / 2 - dx, def.W / 2 - dx, def.H, def.D], skip: 0.3,
      alive: () => state === 'out' && L.ready(), pose: () => { V.C.bind(); V.group.position.set(q.O.x, q.O.y, q.O.z); V.group.rotation.y = Math.atan2(-q.u[1], q.u[0]); V.group.updateMatrixWorld(true); lightFor(V); } });
  }
  function leaveDoor() { if (near) loader(near).approach(1e4); if (WD) { WD.dispose(); WD = null; } if (SD) SD.hide(); if (near) SEE.door('shop', null); near = null; }
  // טעינה אחת לכל מותג (core/interior_loader.js): נבנה ברקע ליד הדלת, ונשאר בזיכרון לביקור הבא — גם בסניף אחר
  const LOADERS = new Map();
  // כל סניף ששלך נבנה לפי רמת השדרוג של העסק (upgrade.js), ועם העובד שלו; סניפים שעוד לא קנית נשארים ברמה 0
  let BRAND = null; // מותג → העסק שלו בכלכלה
  function bizId(d) {
    if (!d) return null; if (d.biz) return d.biz;
    if (!BRAND) { const L = call('economy', 'businesses', 'biz') || []; if (!L.length) return null; BRAND = new Map(L.map((b) => [b.brand, b.id])); }
    const id = d.bid != null && BRAND.get(d.brand); return id && call('economy', 'own', id, d.bid) ? id : null;
  }
  const ownsIt = (d) => { const id = bizId(d); return !!id && !!call('economy', 'own', id, d.bid); };
  const ownKey = (d) => { const id = T && T.biz ? T.biz.id : bizId(d); return !T || !T.biz || T.biz.building === d.bid || d.bid == null ? id : id + ':' + d.bid; };
  let forced = null;
  function levelOf(d) { if (forced != null) return forced; return ownsIt(d) ? Math.max(0, Math.min(2, (call('economy', 'level', bizId(d)) | 0) - 1)) : 0; /* בכלכלה 1–3 */ }
  // העובד ששכרו לעסק (economy.worker, מכונה 77) נראה בחנות ומדבר עם יוסף
  const hiredOf = (d) => (ownsIt(d) ? call('economy', 'worker', bizId(d)) || null : null);
  function loader(d) {
    const brand = d.brand, q = bizId(d), k = q ? brand + ':' + q : brand; let L = LOADERS.get(k);
    if (!L) LOADERS.set(k, L = createInteriorLoader(ctx, { id: 'shop:' + k, build: (S) => build(S, brand, levelOf(d), !!hiredOf(d)), drop, variant: () => (call('render', 'quality') === 'low' ? 'low' : 'high') + levelOf(d) + (hiredOf(d) ? 'w' : '') }));
    return L;
  }

  // ---------- כניסה ----------
  /** where — דלת בעיר (אובייקט), או מותג/חדר (לבדיקות ולקפיצה) */
  async function enter(where) {
    if (state !== 'out') return false;
    const d = typeof where === 'string' ? (doors().find((x) => x.brand === where && x.biz) || doors().find((x) => x.brand === where) || { brand: where, name: null, x: null }) : where;
    if (needsMore(d.brand)) { state = 'entering'; try { await loadMore(); } catch (e) { ctx.warn('החנויות החדשות: ' + (e && e.message)); state = 'out'; toast('הדלת תקועה רגע. נסה שוב'); return false; } state = 'out'; } // הקובץ של החנויות החדשות (בדרך כלל כבר נטען בהתקרבות)
    const E = entryOf(d.brand), base = roomOf(d.brand), def = base && levelDef(base, levelOf(d)); if (!def) return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering'; hint(null);
    const name = E.name || d.name || (brandMeta(d.brand) || {}).name || d.brand;
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'setControlEnabled', false);
    const dc = deep(d.brand, '#23404f'), L = loader(d);
    const ov = showOverlay(name, E.say || 'נכנסים…', 0.15, { quick: L.ready() && !ctx.sync, engine: ctx.engine, row: [], icon: '🚪', bg: `radial-gradient(ellipse at 50% 40%,${dc} 0%,#0b0f14 100%)` });
    const t0 = performance.now(); leaveDoor();
    try {
      const V = await L.ensure({ onProgress: ov.progress });
      if (!ctx.sync) await ov.shown;
      if (!V.fresh) V.crowd.attach(); V.fresh = false; V.C.bind();
      T = Object.assign(V, place(d), { d, E, def, name, L, out: null }); T.actions = actions(V.C.K, E, name, d); T.biz = null; ownRefresh(true);
      T.group.position.set(T.O.x, T.O.y, T.O.z); T.group.rotation.y = Math.atan2(-T.u[1], T.u[0]); T.group.updateMatrixWorld(true);
      call('render', 'add', T.group);
    } catch (e) { ctx.warn('העסק: ' + (e && e.stack || e)); T = null; L.fail(e); ov.close(0); state = 'out'; call('player', 'setControlEnabled', true); toast(enterSay(e)); return false; }
    const took = (T.ms.enter = Math.round(performance.now() - t0)); // נשמר בצד: אפשר לצאת (משימה, קפיצה) עוד לפני שהמעבר נגמר, ואז T כבר ריק
    if (d.x != null) await SEE.street({ x: d.x - d.nx * 0.6, y: T.O.y, z: d.z - d.nz * 0.6, nx: d.nx, nz: d.nz });
    call('render', 'setInterior', INSIDE_LAYER);
    { const o = T.toWorld(0, -0.45); SEE.panes(d.x != null ? [{ x: o.x, y: T.O.y - 0.03, z: o.z, nx: -T.v[0], nz: -T.v[1], w: def.W + 9, h: 5 }] : null, INSIDE_LAYER); }
    const cam = call('render', 'camera'); if (cam) { T.near = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(def.doorX || 0, 1.75, Math.PI); // יותר מ-1.5 מ' מהסף: הדלת דרוכה מיד, גם מי שמסתובב ויוצא
    T.view = createInteriorView(ctx, { noShade: true,
      toWorld: (x, y, z, out) => { const w = T.toWorld(x, z); return out.set(w.x, T.O.y + y, w.z); },
      heading: (yaw) => { const lx = Math.sin(yaw), lz = -Math.cos(yaw); return Math.atan2(lx * T.u[0] + lz * T.v[0], -(lx * T.u[1] + lz * T.v[1])); },
      block: (x, z, y) => T.walker.camBlocked(x, z, 0.2, y), ceiling: () => def.H - 0.05, layer: INSIDE_LAYER,
    });
    T.out = walkDoor(ctx, { id: 'shop-exit', name, at: [def.doorX || 0, 0.12], out: [0, -1], halfW: 0.9, side: 'exit', go: () => exit({ smooth: true }) });
    T.crowd.place(0, 1); state = 'in'; said = false; sayT = 0; frameIn(0);
    ov.uncover(); await settled(ctx);
    ov.close(Math.max(0, MIN_SHOW - (performance.now() - t0)));
    call('ui', 'preloadShop'); ctx.emit('inside:entered', { brand: d.brand, name, ms: took });
    return true;
  }
  // איפה החדר עומד בעולם: בתוך הבניין (מאחורי הדלת), בגובה הרצפה. v — פנימה
  function place(d) {
    const o = d.x != null ? d : { x: 0, z: 0, nx: 0, nz: -1 }, v = [-o.nx, -o.nz], u = [v[1], -v[0]], O = { x: o.x - o.nx * 1.1, z: o.z - o.nz * 1.1, y: 0 }; O.y = (env.H ? env.H(O.x, O.z) : 0) + 0.05;
    return { O, u, v, toWorld: (x, z) => ({ x: O.x + x * u[0] + z * v[0], z: O.z + x * u[1] + z * v[1] }) };
  }
  // הבנייה בצעדים (yield — נשימה). תלויה רק במותג, לא בסניף
  function* build(S, id, level = 0, hired = false) {
    if (needsMore(id)) { yield loadMore(); }
    const E = entryOf(id), def = levelDef(roomOf(id), level), name = E.name || (brandMeta(id) || {}).name || id, tA = performance.now(), logos = Promise.all([loadLogos(), loadArt(id)]);
    yield S.CLOSE; yield logos; S.label('חדר');
    const C = yield* compose({ bounds: { x0: -def.W / 2 - 0.4, x1: def.W / 2 + 0.4, z0: -0.4, z1: def.D + 0.4 }, px: 0.045, labels: [1024, level ? 1536 : 1024], cap: 26000 }, (K) => {
      K.label('brand', 768, 144, (g, w, h) => shopSign(g, id, w, h, name)); K.label('menu', 512, 440, (g, w, h) => menuBoard(g, w, h, E.items, { title: 'מחירון', ac: accent(id) }));
      K.label('welcome', 512, 110, (g, w, h) => { g.fillStyle = dcOf(id); g.fillRect(0, 0, w, h); text(g, 'ברוכים הבאים', w / 2, h / 2, w - 40, 64, '#fff', 'center', 800); });
      K.frame(0, 0, 0, { W: def.W, D: def.D, H: def.H, tag: 'shop', seed: 3, lv: 0 }, () => { shell(K, def, {}); const o = { brand: id, name, items: E.items, logo: 'brand', menu: 'menu', city: true, level, hired }; def.build(K, o); extras(K, o, level, def); });
    }, S);
    yield 0.5; S.label('הרכבה');
    const group = new THREE.Group(); group.name = 'inside-shop';
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x8a7458, 1.5), sun = new THREE.DirectionalLight(0xffe2ba, 1.1); sun.position.set(-3, 6, -4); sun.target.position.set(0, 0, def.D * 0.5);
    const M = insideMats(), drs = createDoors(C.K.doors, M.glass);
    group.add(C.main, C.glass, ...drs.meshes, hemi, sun, sun.target);
    const walker = createWalker({ segs: C.K.segs, boxes: C.K.boxes }, { levels: [{ y: 0, bounds: { x0: -def.W / 2, x1: def.W / 2, z0: -1.6, z1: def.D } }] });
    // קניית החנות (owner.js): לוח "למכירה" ליד הדלפק, ארגזי הסחורה והעובד של הבעלים. מקום פנוי — לפי ההולך, אחרי שכל הרהיטים במקום
    yield; const places = findPlaces(C.K, def, walker.blocked), flag = { on: false }, set = createOwnerSet({ brand: id, name, places, steams: C.K.steams, layer: INSIDE_LAYER }); group.add(set.group);
    if (places && places.staff) C.K.spots.push({ kind: 'worker', act: 'stock', tag: 'owned', owned: true, ...places.staff, lv: 0, y: 0 });
    for (const b of set.boxes) walker.addBox(b);
    yield; S.label('דמויות');
    const crowd = yield* crowdSteps(S, group, C.K.spots, { spotActive: (s) => !s.owned || flag.on, quality: call('render', 'quality') === 'low' ? 'low' : 'high', layer: INSIDE_LAYER, pool: def.pool || POOL, workerRole: 'seller', eager: 4 });
    yield 0.8;
    group.traverse((q) => { q.layers.set(INSIDE_LAYER); if (q.isMesh) { q.castShadow = q.receiveShadow = false; q.userData.shadow = false; q.userData.tcShadowSet = true; } });
    group.updateMatrixWorld(true); yield; S.label('כרטיס');
    for (const tx of [C.goods, C.signs, C.mapTex, set.mat.map]) yield* S.texture(tx);
    yield* S.warm(group, { layer: INSIDE_LAYER });
    return { C, group, crowd, doors: drs, walker, hemi, sun, set, flag, fresh: true, ms: { ...C.ms, total: Math.round(performance.now() - tA) } };
  }
  const dcOf = (id) => deep(id, '#23404f');
  function drop(V) { try { V.crowd.dispose(); } catch { /* */ } V.doors.dispose(); V.set.dispose(); V.C.dispose(); }
  // smooth — דרך הדלת: קודם המעבר נסגר ואז מחליפים מקום; בלי — מיד (קפיצה במפה, משימה)
  function exit({ smooth = false } = {}) {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null); closeMenu();
    const ov = showOverlay(T.name, 'להתראות!', 0.5, { quick: !ctx.sync, engine: ctx.engine, row: [], icon: '🚪' });
    if (smooth && !ctx.sync) ov.shown.then(() => { if (state === 'exiting') swapOut(ov); }); else swapOut(ov);
    return true;
  }
  // כמה מ' פנויים מנקודה בכיוון (dx, dz) עד הקיר של בניין אחר
  function freeWay(x, z, dx, dz, max) {
    for (let k = 0.15; k < max; k += 0.1) { const px = x + dx * k, pz = z + dz * k; for (const b of call('city', 'polysNear', px, pz, 0.3) || []) { let ins = false; const R = b.ring; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[j][1] > pz) !== (R[i][1] > pz) && px < (R[i][0] - R[j][0]) * (pz - R[j][1]) / (R[i][1] - R[j][1]) + R[j][0]) ins = !ins; if (ins) return k; } }
    return max;
  }
  // המרווח שלפני הדלת: כמה מ' מהחזית עד הבניין שממול (עד 3.7)
  const gapAt = (d) => { const fx = d.x - d.nx * 1.1, fz = d.z - d.nz * 1.1; return freeWay(fx, fz, d.nx, d.nz, 3.7); };
  // איפה עומדים אחרי היציאה. בעיר העתיקה יש סמטאות של 2–3 מ': שם עומדים באמצע ופונים לצד הפתוח, ולא אל הקיר שממול
  function outAt(d) {
    const fx = d.x - d.nx * 1.1, fz = d.z - d.nz * 1.1, w = gapAt(d), k = w >= 3.6 ? 2.35 : w / 2, x = fx + d.nx * k, z = fz + d.nz * k;
    if (w >= 3.6) return { x, z, h: Math.atan2(d.nx, -d.nz), narrow: false };
    const s = freeWay(x, z, -d.nz, d.nx, 8) >= freeWay(x, z, d.nz, -d.nx, 8) ? 1 : -1, tx = -d.nz * s, tz = d.nx * s;
    return { x, z, h: Math.atan2(tx, -tz), narrow: true };
  }
  function swapOut(ov) {
    call('render', 'setInterior', 0); SEE.panes(null); call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera'); if (cam && T.near != null) { cam.near = T.near; cam.updateProjectionMatrix(); }
    const d = T.d, V = T; T = null;
    if (V.out) V.out.dispose(); if (V.view) { V.view.release(); V.view = null; } V.crowd.detach(); call('render', 'remove', V.group); V.L.release();
    if (d.x != null) { const o = outAt(d); call('player', 'teleport', o.x, o.z, o.h); } // 1.6 מ' מעבר לסף, בכיוון ההליכה (הדלת דרוכה מיד); בסמטה צרה — לאורכה
    call('player', 'setControlEnabled', true); state = 'out'; ov.close(200); ctx.emit('inside:exited', {});
  }

  // ---------- פעולות ----------
  const fishItem = (shop, item) => (/fishing$/.test(shop) ? call('fishing', 'shopItem', item) : null); // ציוד דיג: מה הוא עושה, ואם כבר יש או שאין מקום
  // כרטיס במסך הקנייה (ui/shop): לציוד דיג — הקבוצה, ההסבר וכמה כבר יש; לשאר — כמה כבר קנית
  const cardOf = (shop, it) => { const q = fishItem(shop, it[0]), n = q ? 0 : bag.filter((b) => b.item === it[0]).length; return q ? { group: q.group, note: q.block ? '' : q.note, count: q.count } : { count: n, ...(it[2] ? { art: { kind: it[2], ...it[3] } } : {}) }; };
  const priced = (shop, it) => { const q = fishItem(shop, it[0]); return q && q.block ? `${it[0]} · ${q.note}` : `${it[0]} · ₪${it[1]}${q && q.note ? ` — ${q.note}` : ''}`; };
  function buy(shop, item, price) { { const q = fishItem(shop, item); if (q && q.block) { toast(q.block === 'owned' ? `${item} — כבר בבעלותך` : `${item} — ${q.note}`, 'shop'); return false; } } if (call('economy', 'spend', price, 'shop:' + shop)) { bag.push({ shop, item, price }); toast(`קנית ${item} · ₪${price}`, 'shop'); ctx.emit('inside:bought', { shop, item, price }); return true; } toast(`אין מספיק כסף — ${item} עולה ₪${price}`, 'coin'); return false; }
  function skip(min, t) { const c = call('core', 'time') || {}; let h = (Number.isFinite(c.tod) ? c.tod : tod()) + min / 60, day = Number.isFinite(c.day) ? c.day : null; if (h >= 24) { h -= 24; if (day != null) day++; } if (day != null) call('core', 'setTime', h, day); else call('core', 'setTime', h); if (t) toast(t, 'clock'); }
  function sit(tag) { const st = T.walker.st, free = T.C.K.spots.filter((s) => s.kind === 'sit' && (!tag || s.tag === tag) && !T.crowd.people.some((p) => p.spot && Math.hypot(p.spot.x - s.x, p.spot.z - s.z) < 0.1)).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0]; if (!free) return false; T.walker.place(free.x, free.z, free.yaw); T.walker.sit(true); return true; }
  const ACTS = {
    balance: () => ({ stay: true, label: 'לבדוק את היתרה', run: () => toast(`היתרה שלך: ₪${call('economy', 'money') || 0}`, 'coin') }),
    deals: () => ({ label: 'נכסים למכירה בעיר', run: () => call('ui', 'openPhone', 'business') }),
    repair: () => ({ stay: true, label: 'לתקן את הרכב שבחוץ', run: () => { const r = call('economy', 'repair'); toast(r ? 'הרכב תוקן — כמו חדש!' : 'הרכב תקין, או שאין מספיק כסף', 'wrench'); } }),
    fly: () => ({ label: 'לנווט לנמל התעופה', run: () => { const s = (call('city', 'terminal') || {}).sills, q = s && s()[0]; if (q) { call('ui', 'setGps', { x: q.x, z: q.z, kind: 'user', label: 'נמל התעופה' }); toast('ה-GPS מכוון אל נמל התעופה', 'nav'); } } }),
    rent: () => ({ label: 'איפה הרכבים? בנמל התעופה', run: ACTS.fly().run }),
    homes: () => ({ label: 'דירות ומשרדים להשקעה', run: () => call('ui', 'openPhone', 'business') }), // הבתים שגרים בהם — homes_menu.js
    taxi: () => ({ label: 'לבדוק עבודות נהג', run: () => call('ui', 'openPhone', 'jobs') }),
    night: () => ({ label: 'חדר ללילה · ₪120', run: () => { if (call('economy', 'spend', 120, 'hotel:night')) { const h = tod(); skip((h < 7 ? 7 - h : 31 - h) * 60, 'בוקר טוב! ישנת מצוין במלון'); } else toast('אין מספיק כסף — חדר עולה ₪120', 'coin'); } }),
  };
  function actions(K, E, name, d) {
    const A = [];
    for (const s of K.services.slice().sort((p, q) => (p.id === 'steam') - (q.id === 'steam'))) if (s.id === 'steam') A.push({ id: 'steam', x: s.x, z: s.z, r: s.r, text: 'לעצב את המגבעת בקיטור', menu: () => steamMenu(name, d) }); else A.push({ id: s.id, x: s.x, z: s.z, r: s.r, text: E.service ? `${name} — לבחור` : `לקנות — ${name}`, menu: () => topMenu(E, name, d) });
    return A;
  }
  // ---------- קניית החנות עצמה (owner.js) ----------
  // העסק שבבניין הזה (הכלכלה קובעת איזה בניין), ובכל סניף אחר — העסק של אותו מותג: גם שם עומד הלוח, קונים ומנהלים (בקשת הבעלים, 30.12)
  function bizOf(d) { const L = call('economy', 'businesses') || []; return (d.bid != null && L.find((b) => b.building === d.bid)) || (d.biz && L.find((b) => b.id === d.biz)) || L.find((b) => b.group === 'biz' && b.brand === d.brand) || null; }
  const absH = () => (Number.isFinite(ctx.clock && ctx.clock.day) ? ctx.clock.day : 0) * 24 + tod();
  const d0 = (b) => (b.building == null ? b.id : T.d.bid != null ? T.d.bid : b.building); // החנות שנכנסים אליה בלי דלת (בדיקות) — הסניף הראשי. לחנות החווה אין בניין, והסניף היחיד שלה הוא המזהה (כמו holdings.js · home)
  function ownRefresh(first = false) {
    const b = bizOf(T.d), S0 = T.set; T.biz = b; const mine = T.mine = !!(b && call('economy', 'own', b.id, d0(b))); T.flag.on = mine; if (T.flag.on) for (const p of T.crowd.people) if (p.role === 'seller' && !p.spot) p.late = false; // העובד של הבעלים מתחיל מיד
    if (!b || !S0.places) { S0.show(null); T.crates = 0; return; }
    const q = stockOf(OWN[ownKey(T.d)], absH()), one = mine ? null : call('economy', 'branchDeal', b.id, d0(b)) || call('economy', 'branchDeal', b.id, 'all') || {}, crates = mine ? (shelving > 0 ? Math.min(q.crates, Math.ceil(shelving * 2)) : q.crates) : 0;
    if (mine && !first && crates > T.crates && !shelving) toast('הגיעה סחורה לחנות!', 'shop');
    if (!mine && !Number.isFinite(one.price)) { S0.show(null); T.crates = 0; return; } // בלי מחיר אין שלט
    T.crates = crates; S0.show({ owned: mine, price: mine ? 0 : one.price, income: mine ? b.income : one.add, back: mine ? 0 : one.back, reason: mine ? null : one.reason || null, have: b.have, total: b.total, earned: (b.earned || 0) + (b.till || 0), lv: b.level || 1, level: Math.round((b.stock != null ? b.stock : q.level) * 20) / 20, crates, staff: b.worker ? (call('economy', 'worker', b.id) || {}).name || null : null });
  }
  function ownerActions() {
    const b = T.biz, P = T.set.places; if (!b || !P) return []; const at = (p, r) => ({ x: p.x - Math.sin(p.rot) * 0.6, z: p.z - Math.cos(p.rot) * 0.6, r }), L = [{ id: 'owner', ...at(P.stand, 1.05), text: T.mine ? `${T.name} — החנות שלך` : 'לקנות את העסק', sub: T.mine ? '' : standSub({ call }, b, d0(b)), menu: ownerMenu }];
    if (T.crates && P.crates && !shelving) L.push({ id: 'crates', ...at(P.crates, 1.15), text: 'לסדר את הסחורה על המדפים', run: () => { shelving = 3; toast('מסדרים את הסחורה…', 'shop', 2200); } });
    return L;
  }
  function ownerMenu() {
    const b = T.biz, key = ownKey(T.d);
    const H = { call, toast, open, again: () => { if (T) ownRefresh(true); },
      bought: () => { delete OWN[key]; if (call('economy', 'own', b.id, d0(b))) OWN[key] = {}; ownRefresh(true); ctx.emit('inside:owned', { id: b.id, brand: T.d.brand }); },
      sold: (q, all) => { for (const k of Object.keys(OWN)) if (all ? k === q.id || k.startsWith(q.id + ':') : k === key) delete OWN[k]; },
      restock: T.crates ? { label: 'לסדר את הסחורה', run: () => { shelving = 3; } } : null };
    return T.mine ? manageMenu(H, b, d0(b)) : buyMenu(H, b, d0(b));
  }
  // קיטור: רק למגבעת שעל הראש. השוליים מתעצבים, יוצאים אדים, והמראה מראה את התוצאה
  function steamMenu(name, d) {
    const W = (api('player') || {}).wardrobe, on = W && W.worn().hat;
    if (!W || !on || !on.startsWith('hat-')) return { shop: true, title: 'עיצוב מגבעות', opts: [{ label: 'קודם שמים מגבעת — לבחור אחת', run: () => open(shopMenu(entryOf(d.brand), name, d)) }] };
    const H = { W, open, toast, buy: (n, p) => buy(d.brand, 'עיצוב מגבעת: ' + n, p), after: (x, done) => { T.set.puff(3.5); skip(5, `${x.name} — המגבעת כמו חדשה (עברו 5 דקות)`); Promise.resolve(done).then(() => { if (T && T.view) T.view.mirror(4.5, true); }); } };
    return { ...wearShopMenu(H, 'steam', 'עיצוב בקיטור'), again: () => steamMenu(name, d) };
  }
  // חנות לבוש: קונים, יוסף לובש מיד, והמצלמה מראה אותו מלפנים. מספרה: יושבים בכיסא, עוברות כמה דקות, וקמים עם המראה החדש
  function wearMenu(E, name, d) {
    const W = api('player').wardrobe, rest = restItems(E);
    const H = { W, open, toast, buy: (n, p) => buy(d.brand, n, p), after: (x, done) => {
      if (E.service) { sit('service'); skip(E.service, `${x.name} — נראה מצוין! (עברו ${E.service} דקות)`); }
      Promise.resolve(done).then(() => { if (T && T.view) T.view.mirror(E.service ? 4.5 : 3.6, !!E.service || x.slot === 'glasses' || x.slot === 'kippah' || x.slot === 'hat'); });
    } };
    return { ...wearShopMenu(H, E.wear, name, rest.length || T.biz ? shopMenu({ ...E, wear: null, items: rest }, name, d).opts.map((o) => ({ ...o, item: { group: 'עוד בחנות', ...o.item } })) : []), again: () => wearMenu(E, name, d) };
  }
  function fishStage() {
    const s = T && T.C && T.C.K.services.find((q) => q.cx != null);
    return s ? { group: T.group, x: s.cx, z: s.cz, y: 0, yaw: Math.atan2(s.x - s.cx, s.z - s.cz) } : null;
  }
  // חנות דיג: קודם למכור את הדגים מהצידנית (fishing/life) או לקנות ציוד
  function topMenu(E, name, d) {
    const fish = /^(coast)?fishing$/.test(d.brand) ? call('fishing', 'shopOptions', fishStage()) || [] : [];
    if (!fish.length) return shopMenu(E, name, d);
    const m = shopMenu(E, name, d); return { ...m, opts: fish.concat(m.opts), again: () => topMenu(E, name, d) };
  }
  const ownRow = () => (T && T.biz ? chainRow(T.biz, T.mine, () => open(ownerMenu())) : []);
  function shopMenu(E, name, d) {
    if (E.keep) return keepMenu({ toast: (t) => toast(t, 'shop', 4200), buy: (n, p) => buy(d.brand, n, p), after: () => { if (T && T.view) T.view.mirror(3.6, false); } }, E, name, {
      extra: ownRow() });
    if (E.wear && (api('player') || {}).wardrobe) return wearMenu(E, name, d);
    const opts = [], stay = !E.service && !E.sit; // אחרי קנייה רגילה המסך נשאר פתוח, לעוד קניות
    for (const it of /fishing$/.test(d.brand) ? call('fishing', 'shopSort', E.items) || E.items : E.items) opts.push({ label: priced(d.brand, it), item: cardOf(d.brand, it), stay, run: () => { if (!buy(d.brand, it[0], it[1])) return false; if (E.service) { sit('service'); skip(E.service, `${it[0]} — נראה מצוין! (עברו ${E.service} דקות)`); } else if (E.sit) open({ shop: true, title: `${it[0]} — איפה?`, opts: [{ label: 'לשבת כאן (20 דקות)', run: () => { sit(); skip(20, 'בתיאבון!'); ctx.emit('inside:ate', { item: it[0], shop: d.brand }); } }, { label: 'לקחת לדרך', run: () => toast('ארוז לדרך — בתיאבון', 'shop') }] }); } });
    const more = { group: 'עוד בחנות' };
    if ((E.do || []).includes('homes')) { const r = homesRow({ call, toast, open }); if (r) opts.unshift(r); }
    for (const [label, price, min, done] of E.jobs || []) opts.push({ label: price ? `${label} · ₪${price}` : label, item: { group: 'עושים כאן', price: price || undefined, name: label, note: `${min} דקות` }, run: () => { if (price && !call('economy', 'spend', price, 'shop:' + d.brand)) { toast(`אין מספיק כסף — זה עולה ₪${price}`, 'coin'); return false; } T.set.puff(3.5); skip(min, `${done} (עברו ${min} דקות)`); ctx.emit('inside:served', { shop: d.brand, job: label, price }); } });
    for (const a of E.do || []) opts.push({ item: more, ...ACTS[a]() });
    opts.push(...ownRow());
    return { title: name, opts, shop: true, again: () => shopMenu(E, name, d) };
  }
  function open(m) { menu = { id: 'inside:' + Math.random().toString(36).slice(2, 8), ...m }; call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), m.shop ? { shop: true } : undefined); }
  function closeMenu() { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const m = menu; menu = null; const o = m.opts[e.choice]; if (o && state === 'in') { try { const r = o.run(); if ((o.stay || r === false) && m.again && !menu && T) open(m.again()); } catch (err) { ctx.warn('העסק: ' + (err && err.message)); } } });
  const acts = () => (T.biz ? T.actions.concat(ownerActions()) : T.actions);
  const nearest = (x, z) => { let b = null, bd = 1e9; for (const a of acts()) { const q = Math.hypot(x - a.x, z - a.z); if (q < a.r && q < bd) { bd = q; b = a; } } return b; };
  // שדרוג תוך כדי ביקור: מסך קצר, והחנות כבר משופצת
  ctx.on('business:upgraded', (e) => { if (!e || state !== 'in' || !T || bizId(T.d) !== e.id || (T.def.level | 0) === levelOf(T.d)) return; const d = T.d; setTimeout(() => { if (state !== 'in' || !T || T.d !== d) return; exit(); enter(d).then((ok) => { if (ok) toast('השיפוץ הסתיים — תסתכל מסביב', 'shop'); }); }, 700); });

  const who = [];
  function stepIn(dt) {
    const I = ctx.input, W = T.walker, st = W.st;
    T.view.step();
    W.step((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), 0, I.down('boost') ? 1 : 0, ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 2.2 * dt, dt);
    T.crowd.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw));
    who.length = 0; who.push(st); T.doors.update(dt, who);
    T.out.step(dt, st); if (state !== 'in') return; // יוצאים בהליכה דרך הדלת
    sayT += dt; if (!said && sayT > 1.1) { said = true; const w = hiredOf(T.d); if (w) toast(`${w.name}, העובד שלך: "הכול מסודר, בוס. הקופה מלאה והמדפים גם."`, 'chat', 4200); else if (T.E.say) toast(`המוכר: "${T.E.say}"`, 'chat', 4200); }
    ownT += dt; if (shelving > 0) { shelving = Math.max(0, shelving - dt); if (!shelving && T.biz) { const k = ownKey(T.d); (OWN[k] = OWN[k] || {}).shelved = absH(); call('economy', 'restock', T.biz.id); toast('המדפים מלאים', 'shop'); } ownT = 9; }
    if (ownT > (T.mine ? 2 : 6)) { ownT = 0; if (T.d.bid != null) ownRefresh(); }
    if (menu) { hint(null); return; }
    const a = nearest(st.x, st.z);
    if (!a) { hint(null); return; }
    hint({ keys: ['F'], text: a.text, sub: a.sub || '' });
    if (I.pressed('action')) { I.consume('action'); if (a.run) a.run(); else open(a.menu()); }
  }
  function frameIn(dt) {
    lightFor(T);
    const m = ctx.input.mouse ? ctx.input.mouse() : null, W = T.walker, st = W.st; if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated;
    T.view.frame(wst, dt || 1 / 60); const cam = call('render', 'camera'); if (cam) { T.group.worldToLocal(_c.copy(cam.position)); T.set.frame(dt || 0, tod(), _c.x, _c.z, st.x, st.z); } T.crowd.frame(st.seated);
  }
  function lightFor(T) {
    const M = insideMats(), U = M.U, nf = nightFactor(tod()), c = skyColors(tod());
    U.uNight.value = nf; U.uSkyC.value.copy(c.horizon).lerp(c.zenith, 0.4); U.uTime.value = ctx.clock ? ctx.clock.t : 0;
    T.hemi.intensity = 1.5 - 0.35 * nf; T.sun.intensity = 1.1 - 0.4 * nf;
  }
  // החומרים של כל החנויות והקניון (insideMats) ושל האנשים שבתוכם: הציור הראשון של תוכנית עוצר את הכרטיס (inside: ‏240–400 מ"ש, גם אחרי isReady).
  // לכן הוא קורה פעם אחת מאחורי מסך הטעינה, על משולש אחד מכל סוג, מול אותם אורות; בהליכה הראשונה אל חנות התוכניות כבר שם
  function firstDraw() {
    const g = new THREE.Group(), M = insideMats(), sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1), drs = createDoors([{ x: 0, z: 0, w: 1, h: 2, axis: 'x' }], M.glass), hm = takeMaterial();
    const tri = (o) => { const q = new THREE.BufferGeometry(); for (const k in o) q.setAttribute(k, new THREE.BufferAttribute(new o[k][0](3 * o[k][1]), o[k][1], !!o[k][2])); q.setIndex([0, 1, 2]); return q; }, F = Float32Array, B = Int8Array, U = Uint8Array;
    const kit = tri({ position: [F, 3], normal: [B, 4, 1], color: [U, 4, 1], aK: [U, 4], uv: [Uint16Array, 2, 1] }), hg = tri({ position: [F, 3], normal: [B, 4, 1], color: [Uint16Array, 4, 1], uv: [F, 2], aK: [U, 4], skinIndex: [U, 4], skinWeight: [Uint16Array, 4, 1] }), man = new THREE.SkinnedMesh(hg, hm), bone = new THREE.Bone(); man.add(bone); man.bind(new THREE.Skeleton([bone]));
    g.add(new THREE.Mesh(kit, M.mat), new THREE.Mesh(kit, M.glass), ...drs.meshes, man, hemi, sun, sun.target); g.traverse((q) => { q.layers.set(INSIDE_LAYER); if (q.isMesh) { q.castShadow = q.receiveShadow = false; q.userData.shadow = false; q.userData.tcShadowSet = true; } }); g.updateMatrixWorld(true);
    return runSteps(warmSteps(ctx, g, { layer: INSIDE_LAYER })).finally(() => { kit.dispose(); hg.dispose(); man.skeleton.dispose(); giveMaterial(hm); }); // drs נשאר: החומר שלו מחזיק את התוכנית של המסגרות
  }
  return {
    prewarm() { if (!ctx.sync) firstDraw().catch((e) => ctx.warn('חימום החנויות: ' + (e && e.message))); try { doors(); if (DOORS && DOORS.length) taken(DOORS[0]); } catch (e) { ctx.warn('הדלתות: ' + (e && e.message)); } }, // הרשימה (~20 מ"ש) נבנית מאחורי מסך הטעינה, ולא בצעד הראשון של המשחק
    step(dt) { try { if (state === 'out') stepOut(dt); else if (state === 'in' && T) stepIn(dt); } catch (e) { ctx.warn('העסק: ' + (e && e.message)); } },
    frame() { const n = performance.now(), dt = Math.min(0.1, (n - lastT) / 1000); lastT = n; if (state === 'in' && T) { try { frameIn(dt); } catch (e) { ctx.warn('העסק: ' + (e && e.message)); } } },
    api: {
      inside: () => state === 'in', state: () => state, enter, exit,
      kinds: () => { const seen = new Set(), out = []; for (const [b, e] of Object.entries(CATALOG)) if (!e.like && hasRoom(e) && !seen.has(e.room)) { seen.add(e.room); out.push(b); } return out; },
      outAt: (d) => outAt(d),
      level: (v) => { if (v !== undefined) forced = v; return T ? levelOf(T.d) : forced; }, // לצילומים ולבדיקות: level(1) — כל החנויות ברמה הזאת; level(null) — לפי הכלכלה
      testLock(v) { testLock = v === 'count' ? v : !!v; }, testHits: () => testHits, // לבדיקות (tests/inside/walls.mjs): הולכים אל כל הדלתות בלי להיכנס; 'count' — הדלת פתוחה, ורק סופרים כניסות
      doors: () => doors().slice(), parkedCleared: () => cleared, near: () => near,
      // למפה: רק הדלתות שבאמת נפתחות (לא תפוסות על ידי מבנה גדול), עם סוג החדר
      open: () => doors().filter((d) => !taken(d)).map((d) => ({ ...d, room: (entryOf(d.brand) || {}).room })),
      pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
      walkTo(x, z, yaw, pitch) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; return true; },
      blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
      dims: () => (T ? { W: T.def.W, D: T.def.D, H: T.def.H, doorX: T.def.doorX || 0 } : null), // לצילומי הגלריה
      actions: () => (T ? acts().map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
      nearAction: () => { if (!T) return null; const a = nearest(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
      menu: () => (menu ? { title: menu.title, options: menu.opts.map((o) => o.label) } : null),
      show: () => { const q = T && T.C.K.show; if (!q) return null; const e = T.toWorld(q.x, q.z), a = T.toWorld(q.ax, q.az); return { ...q, eye: [e.x, T.O.y + 1.5, e.z], at: [a.x, T.O.y + 1.1, a.z] }; }, // הוויטרינה של השדרוג: איפה עומדים מולה
      views: () => { if (!T) return []; const W = T.def.W, D = T.def.D; return T.def.views || [{ name: '', x: T.def.doorX || 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: W * 0.12, z: D * 0.62, yaw: Math.PI * 0.72, pitch: -0.02 }]; },
      view: () => (T && T.view ? T.view.debug() : null),
      openShop: () => { if (!T || !T.actions.length) return false; open(T.actions[0].menu()); return true; }, choose: (re) => { const i = menu ? menu.opts.findIndex((o) => re.test(o.label)) : -1; if (i < 0) return null; const l = menu.opts[i].label; ctx.emit('ui:choice', { id: menu.id, choice: i }); return l; }, // לבדיקות
      bag: () => bag.slice(),
      shopName: (brand) => (entryOf(brand) || {}).name || (brandMeta(brand) || {}).name || null,
      stats: () => (T ? { brand: T.d.brand, ms: T.ms, tris: T.C.tris, labels: [T.C.labels.used, T.C.labels.H], people: T.crowd.count() } : { inside: false, state }),
      own: () => (T ? { biz: T.biz && T.biz.id, owned: !!T.mine, crates: T.crates, places: T.set.places, staff: T.crowd.people.some((p) => p.spot && p.spot.owned), steams: T.C.K.steams.length } : null), // לבדיקות
      save: () => ({ bag: bag.slice(-200), ...(Object.keys(OWN).length ? { own: OWN } : {}) }), load(s) { OWN = s && s.own && typeof s.own === 'object' ? { ...s.own } : {}; if (s && Array.isArray(s.bag)) bag = s.bag.filter((b) => b && b.item); },
    },
  };
}
/** החיבור לעיר: עוטף את lm.step / lm.frame (כמו withMall) ושם את ה-api ב-lm.inside */
export function withInside(lm, { env, ctx, shops }) {
  const I = createInside({ env, ctx, shops }), s0 = lm.step, f0 = lm.frame;
  lm.step = function (dt) { if (s0) s0.call(lm, dt); I.step(dt); };
  lm.frame = function (...a) { if (f0) f0.apply(lm, a); I.frame(); }; // כל הפרמטרים עוברים הלאה (המגדלור כבוי / דולק)
  lm.inside = I.api;
  lm.insidePrewarm = I.prewarm; // city.prewarm
  return I.api;
}

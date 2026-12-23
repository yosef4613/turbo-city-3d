// הקניון מבפנים (גרסה 2, בקשת הבעלים): נכנסים ויוצאים בהליכה בדלתות הזכוכית שבחזית, בלי כפתור (core/walkdoor.js), מסך מעבר קצר, ובפנים — אטריום עם מזרקה חיה, רחוב פנימי עם גג זכוכית (אור יום נכנס; בלילה — מנורות), 12 חנויות
// עם דלתות הזזה, חלונות ראווה מלאים, שלט מותג אמיתי, דלפק ומוכר; כלבו השדרה, סופר שיבולת ומתחם המזון. ליד דלפק —
// "F — …" ותפריט קנייה עם המלאי והמחירים של המשחק הקודם (הכסף יורד והפריט נכנס לתיק — נשמר עם המשחק).
// אותה שיטה של הטרמינל (city/airport/terminal) ואותם כלים: ההולך, האנשים, החומר, האפייה, מסך המעבר והשלטים.
// בפנים מציירים רק את שכבת הקניון (render.setInterior), בלי מעבר הצל. הבנייה — בצעדים (core/interior_loader.js): מתחילה ברקע
// כשמתקרבים, הגאומטריה והדמויות ב-Worker, וביציאה הקניון נשאר בזיכרון לכניסה הבאה.
// החיבור: שורה אחת ב-city/index.js (withMall), ו-city.api.mall() לבדיקות.
import * as THREE from 'three';
import { makePlan, HALL, FOUNTAIN, MEALS, DEPT_SHOP, SUPER_SHOP, DEPT } from './plan.js';
import { labelSteps, loadLogos, setBrands } from './labels.js';
import { createFountain, createDoors } from './water.js';
import { createEntrance } from './exterior.js';
import { createTerminalMaterial, createTerminalUniforms, createGlass, nightFactor } from '../airport/terminal/material.js';
import { signGeometry } from '../airport/terminal/labels.js';
import { createWalker } from '../airport/terminal/walker.js';
import { peopleSteps } from '../airport/terminal/people.js';
import { createSky, skyColors } from '../airport/terminal/outside.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, cubeSteps, settled } from '../../../core/interior_loader.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { ACTIONS } from '../../../core/input.js';

export const MALL_LAYER = 8;
// שם המקש מתוך ACTIONS (כמו במשחק הקודם: F — מקום/דלת/פעולה, E — רכב); KeyF → "F"
const keyOf = (a) => String((ACTIONS[a] && ACTIONS[a][0]) || '').replace(/^Key/, '');
const KF = keyOf('action'), KE = keyOf('use');
const WARM = new THREE.Color(1, 0.9, 0.78);
let MATS = null;
const CAR_R = 22, MIN_SHOW = 450;
const POOL = { high: { seller: 12, guard: 1, pax: 16, kid: 6 }, low: { seller: 8, guard: 1, pax: 10, kid: 4 } };
const PAGE = 7; // פריטים בעמוד תפריט (מקשים 1–9: 7 + "עוד" + "לסגור")

export function withMall(lm, { world, env, ctx }) {
  const b = (world.buildings || []).find((x) => x.style === 'mall');
  if (!b) return null;
  const poi = (world.poi || []).find((p) => p.id === 'mall') || null;
  const P = makePlan(b, poi, env.H);
  setBrands(env.brands || null);
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };

  let state = 'out', T = null, hintKey = '', menu = null, buildMs = 0;
  const bag = [];                // התיק: מה שנקנה בקניון (נשמר)
  const _pos = {};
  // r3-interior-cam: המצלמה מאחור (יוסף נראה בשכבת הקניון) / גוף ראשון — src/shared/interior_cam.js
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  // הכניסה מבחוץ (בעולם)
  let ent = null;
  try { ent = createEntrance(P); (lm.group || env.group || null)?.add?.(ent.group); if (!ent.group.parent) { const R = api('render'); if (R && R.add) R.add(ent.group); } } catch (e) { ctx.warn('הקניון: הכניסה מבחוץ — ' + (e && e.message)); ent = null; }

  function hint(h) {
    const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : '';
    if (key === hintKey) return;
    hintKey = key;
    const s = api('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(h || null); } catch { /* */ } }
  }
  const toast = (text, icon = 'shop', ms = 3200) => call('ui', 'toast', text, { icon, ms });
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);

  // ================= כניסה =================
  async function enter() {
    if (state !== 'out') return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering';
    hint(null);
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'teleport', P.doorOut.x, P.doorOut.z, Math.PI + P.yaw);
    call('player', 'setControlEnabled', false);
    const quick = LOAD.ready() && !ctx.sync; // כבר נבנה ברקע או מהביקור הקודם — מעבר קצר בלבד
    const ov = showOverlay('קניון טורבו', 'כל העיר תחת גג אחד · נכנסים…', 0.1, { quick, engine: ctx.engine, row: ['כלבו השדרה', '12 חנויות', 'מתחם המזון', 'שיבולת'], icon: '🛍', bg: 'radial-gradient(ellipse at 50% 40%,#4a1a6a 0%,#25083f 55%,#12041f 100%)' });
    const t0 = performance.now();
    try {
      const V = await LOAD.ensure({ onProgress: ov.progress });
      if (!ctx.sync) await ov.shown;
      // הדמויות משותפות עם הטרמינל — חוזרות לכאן; והשתקפות הרצפה — אם השעה השתנתה מאז שצולמה
      if (!V.fresh) V.people.attach();
      V.fresh = false;
      if (Math.abs(V.envTod - tod()) > 0.7) await LOAD.run(envSteps(V));
      T = V;
      const R0 = api('render');
      R0.add(T.group); R0.add(T.bagMesh);
    } catch (e) {
      ctx.warn('הקניון: הבנייה נכשלה — ' + (e && e.message));
      T = null; LOAD.release(); LOAD.drop(); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true);
      return false;
    }
    buildMs = Math.round(performance.now() - t0);
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(MALL_LAYER);
    const cam = call('render', 'camera');
    if (cam) { T.savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    { const a = arrive(IN_AT, IN_OUT, 'enter'); T.walker.place(a.x, a.z, Math.PI); }
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => { const w = P.toWorld(x, z); return out.set(w.x, P.G + y, w.z); },
      // כיוון מקומי → עולם (הקניון מסובב: הצירים u, v)
      heading: (yaw) => { const lx = Math.sin(yaw), lz = -Math.cos(yaw); return Math.atan2(lx * P.u[0] + lz * P.v[0], -(lx * P.u[1] + lz * P.v[1])); },
      block: (x, z) => T.walker.camBlocked(x, z),
      ceiling: () => 5.5, // התקרה הנמוכה ביותר — האגפים והחנויות (6.2)
      layer: MALL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z);
    state = 'in';
    frameIn(0);
    ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait);
    ctx.emit('mall:entered', { ms: buildMs, tris: T.tris });
    setTimeout(() => toast(`ברוכים הבאים לקניון טורבו · חצים/WASD — הליכה, Shift — ריצה, ${KF} — לקנות ליד דלפק`, 'shop', 5200), wait + 300);
    return true;
  }

  // הבנייה בצעדים: yield — נשימה (yield 0..1 — גם התקדמות). רצה ברקע כשמתקרבים, או מאחורי מסך המעבר
  function* build(S) {
    const group = new THREE.Group();
    group.name = 'mall-interior';
    group.position.set(P.OX, P.G, P.OZ);
    group.rotation.y = P.yaw;
    const tA = performance.now(), ms = {};
    const logos = loadLogos();
    // הגאומטריה והאור האפוי — ב-Worker (core/interior_jobs.js). מתחילים אותה, ובינתיים מציירים כאן את השלטים
    const geo = S.job('mall.geo', { b, poi, G: P.G }).then((g) => { ms.geo = Math.round(performance.now() - tA); return g; });
    geo.catch(() => {});
    yield S.CLOSE; // מכאן — עבודה בחוט הראשי: ברקע רק כשהשחקן באמת ליד הקניון
    S.label('שלטים');
    yield logos;
    const labels = yield* labelSteps();
    yield 0.35;
    S.label('גאומטריה (Worker)');
    const G = yield geo;
    P.shops.forEach((s, i) => { s.counter = G.counters[i]; });
    yield 0.45;
    S.label('הרכבה');
    if (!MATS) {
      const U0 = createTerminalUniforms();
      const m0 = createTerminalMaterial(U0, { outside: 'vLoc.z < -0.3', key: 'mall' }); m0.side = THREE.DoubleSide;
      const sm = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0 });
      sm.fog = false;
      MATS = { U: U0, mat: m0, glassMat: createGlass(), signMat: sm };
    }
    const { U, mat, glassMat, signMat } = MATS;
    const main = new THREE.Mesh(G.main, mat); main.name = 'mall-main';
    const glass = new THREE.Mesh(G.glass, glassMat); glass.name = 'mall-glass'; glass.renderOrder = 3;
    signMat.map = signMat.emissiveMap = labels.tex; signMat.needsUpdate = true;
    const signs = new THREE.Mesh(signGeometry(G.signs, labels.uvOf), signMat); signs.name = 'mall-signs';
    yield 0.5;
    const sky = createSky();
    const fountain = createFountain(FOUNTAIN);
    const doors = createDoors(G.doors, glassMat);
    const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x9a8f80, 1.0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.2);
    sun.position.set(-30, 80, 40); sun.target.position.set(0, 0, 30);
    // שקית הקניות ביד (מופיעה אחרי הקנייה הראשונה, בצבע החנות האחרונה)
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 }); bagMat.fog = false;
    const bagMesh = new THREE.Group();
    const bagBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.09), bagMat); bagMesh.add(bagBox);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2b2f36 })); handle.position.y = 0.12; bagMesh.add(handle);
    bagMesh.visible = false; bagMesh.name = 'mall-bag';
    group.add(main, glass, signs, sky.mesh, fountain.group, ...doors.meshes, hemi, sun, sun.target);
    ms.labels = Math.round(performance.now() - tA) - ms.geo;
    yield;
    const walker = createWalker(G.colliders, [], null, HALL);
    yield 0.55;
    S.label('דמויות');
    const q = call('render', 'quality');
    const people = yield* peopleSteps(S, group, G.spots, { quality: q === 'low' ? 'low' : 'high', layer: MALL_LAYER, pool: POOL, workerRole: 'seller' });
    ms.people = Math.round(performance.now() - tA) - ms.geo - ms.labels;
    yield 0.75;
    group.traverse((obj) => { obj.layers.set(MALL_LAYER); if (obj.isMesh || obj.isPoints) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    // השקית ביד — מחוץ לקבוצה המסובבת (במרחב העולם, צמודה למצלמה)
    bagMesh.traverse((o) => o.layers.set(MALL_LAYER));
    group.updateMatrixWorld(true);
    yield;
    const V = { group, G, U, mat, main, glass, labels, signs, signMat, sky, fountain, doors, hemi, sun, walker, people, cubeRT: null, bagMesh, bagMat, ms, tris: G.tris, actions: makeActions(G), envTod: -9, fresh: true };
    // הכרטיס: מאגרים, האטלס ברצועות, תוכניות — ואז ההשתקפות, פאה בכל צעד
    S.label('כרטיס');
    yield* S.warm(group, { layer: MALL_LAYER });
    yield 0.9;
    S.label('השתקפות');
    yield* envSteps(V);
    yield* S.warm(group, { layer: MALL_LAYER }); // התוכניות עם מפת הסביבה
    ms.total = Math.round(performance.now() - tA);
    return V;
  }
  // מפת הסביבה של הרצפה המבריקה: 6 פאות, אחת בכל צעד — מצלמים את הקבוצה לבדה (היא לא חייבת להיות בסצנה)
  function* envSteps(V) {
    const renderer = call('render', 'renderer'), scene = call('render', 'scene');
    if (!renderer || !scene) return;
    try {
      if (!V.cubeRT) V.cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
      const cw = P.toWorld(0, 30);
      applyLight(V, tod());
      V.people.frame();
      yield* cubeSteps(renderer, scene, V.group, V.cubeRT, { x: cw.x, y: P.G + 4.5, z: cw.z, far: 900, layer: MALL_LAYER, ctx });
      V.mat.envMap = V.cubeRT.texture; V.mat.envMapIntensity = 0.8;
      V.envTod = tod();
    } catch (e) { ctx.warn('הקניון: מפת הסביבה — ' + (e && e.message)); }
  }

  // שחרור מהזיכרון (המקום הישן ביותר, או איכות אחרת)
  function dropAll(V) {
    try { V.people.detach(); } catch { /* */ }
    for (const m of [V.main, V.glass, V.signs]) if (m && m.geometry) m.geometry.dispose();
    if (V.mat && V.cubeRT && V.mat.envMap === V.cubeRT.texture) V.mat.envMap = null;
    if (V.labels) V.labels.dispose();
    if (V.sky) V.sky.dispose && V.sky.dispose();
    if (V.fountain) V.fountain.dispose();
    if (V.doors) V.doors.dispose();
    if (V.cubeRT) V.cubeRT.dispose();
    if (V.bagMesh) V.bagMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  const LOAD = createInteriorLoader(ctx, { id: 'mall', build, drop: dropAll, variant: () => (call('render', 'quality') === 'low' ? 'low' : 'high') });
  // היציאה: יורד מהסצנה, ונשאר בזיכרון לכניסה הבאה
  function leave() {
    if (!T) return;
    const R = api('render');
    if (T.view) { T.view.release(); T.view = null; }
    try { T.people.detach(); } catch { /* */ }
    if (R) { R.remove(T.group); R.remove(T.bagMesh); }
    T = null;
    LOAD.release();
  }

  // ================= הדלת: נכנסים ויוצאים בהליכה (core/walkdoor.js) =================
  const outN = [-P.v[0], -P.v[1]], sill = P.toWorld(0, -1.2), IN_AT = [0, 0.6], IN_OUT = [0, -1];
  const doorIn = walkDoor(ctx, { id: 'mall', name: 'קניון טורבו', at: [sill.x, sill.z], out: outN, halfW: 2.3, side: 'enter',
    open: () => ((call('police', 'wanted') || 0) > 0 ? 'לא עכשיו — המשטרה מחפשת אותך' : true), go: () => { enter(); } });
  const doorOut = walkDoor(ctx, { id: 'mall-exit', at: IN_AT, out: IN_OUT, halfW: 2.3, side: 'exit', go: () => { exit({ smooth: true }); } });
  const pose = { x: 0, z: 0, foot: true };

  // ================= יציאה =================
  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה: מי שקורא מזיז את השחקן אחר כך)
  function exit({ smooth = false } = {}) {
    if (state !== 'in') return false;
    state = 'exiting';
    hint(null); closeMenu();
    const ov = showOverlay('קניון טורבו', 'יוצאים לחניה…', 0, { quick: !ctx.sync, engine: ctx.engine, row: ['תודה ולהתראות'], icon: '🛍', bg: 'radial-gradient(ellipse at 50% 40%,#4a1a6a 0%,#25083f 55%,#12041f 100%)' });
    if (smooth && !ctx.sync) { ov.shown.then(() => { if (state === 'exiting') swapOut(ov); }); return true; }
    swapOut(ov);
    return true;
  }
  function swapOut(ov) {
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(0);
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    leave();
    const o = P.toWorld(0, -2.6); // מעבר לסף, בכיוון ההליכה החוצה
    call('player', 'teleport', o.x, o.z, P.yaw);
    call('player', 'setControlEnabled', true);
    state = 'out';
    ov.close(450);
    ctx.emit('mall:exited', {});
  }

  // ================= קנייה ופעולות =================
  const money = () => call('economy', 'money') || 0;
  function buy(shop, item, price, color) {
    const ok = call('economy', 'spend', price, 'mall:' + shop);
    if (ok) {
      bag.push({ shop, item, price });
      if (T && T.bagMat && color) T.bagMat.color.set(color);
      toast(`קנית ${item} · ₪${price} — נכנס לתיק (${bag.length})`, 'shop');
      ctx.emit('mall:bought', { shop, item, price });
    } else toast(`אין מספיק כסף — ${item} עולה ₪${price}`, 'coin');
    return !!ok;
  }
  function skip(minutes, text) {
    const t = call('core', 'time') || {};
    let h = (Number.isFinite(t.tod) ? t.tod : tod()) + minutes / 60, day = Number.isFinite(t.day) ? t.day : null;
    if (h >= 24) { h -= 24; if (day != null) day++; }
    if (day != null) call('core', 'setTime', h, day); else call('core', 'setTime', h);
    if (text) toast(text, 'clock');
  }
  const brandColor = { books: '#3c0812', antenna: '#032a6b', brand: '#25083f', sole: '#f39a1e', eyes: '#04214f', fishing: '#35b2e8', post: '#a31f1f', bay: '#1a4785', vine: '#07582c', flowers: '#ef6b98', haircut: '#e8473e', cellar: '#5a1a2e', table: '#490f0e', cafe: '#d99a4e', icecream: '#f4c7a0', dept: '#f5c518', shibolet: '#f2b705' };
  // תפריט קנייה (עם עמודים כשיש יותר מ-7 פריטים)
  function shopMenu(id, title, items, extra = [], page = 0, after = null) {
    const opts = [];
    const n = Math.ceil(items.length / PAGE), list = items.slice(page * PAGE, page * PAGE + PAGE);
    for (const it of list) opts.push({ label: `${it[0]} · ₪${it[1]}`, run: () => { const ok = buy(id, it[0], it[1], brandColor[id]); if (ok && after) after(it); } });
    if (n > 1) opts.push({ label: page + 1 < n ? `עוד… (עמוד ${page + 2} מתוך ${n})` : 'חזרה לעמוד הראשון', run: () => openMenu(id, () => shopMenu(id, title, items, extra, (page + 1) % n, after)) });
    for (const e of extra) if (opts.length < 8) opts.push(e);
    return { title: n > 1 ? `${title} · עמוד ${page + 1}/${n}` : title, opts };
  }
  function sitNear(tag, maxD = 30) {
    const st = T.walker.st;
    const seats = T.G.spots.filter((s) => s.kind === 'sit' && (!tag || s.tag === tag));
    const free = seats.filter((s) => !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z)).sort((a, c) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(c.x - st.x, c.z - st.z))[0];
    if (free && Math.hypot(free.x - st.x, free.z - st.z) < maxD) { T.walker.place(free.x, free.z, free.yaw); T.walker.sit(true); return true; }
    T.walker.sit(true); return false;
  }

  function makeActions(G) {
    const A = [];
    const add = (id, x, z, r, text, menuFn, keys = [KF]) => A.push({ id, x, z, r, text, menu: menuFn, keys });
    add('directory', 5.6, 4.6, 1.8, 'מפת הקניון', () => { toast('מערב: כלבו השדרה · מזרח: שיבולת · צפון הרחוב: דף ועט, אנטנה, חנות המותג, סוליה, משקפי המגדלים, קרס וחכה · דרום: דואר, בנק, בית מרקחת, מתחם המזון, פרחים, מספרה, מרתף הכרם', 'map', 8000); return null; });
    add('fountain', FOUNTAIN.x, FOUNTAIN.z - FOUNTAIN.r - 1.0, 1.7, 'לזרוק מטבע למזרקה', () => ({ title: 'המזרקה', opts: [{ label: 'לזרוק מטבע ולבקש משאלה · ₪1', run: () => { if (call('economy', 'spend', 1, 'mall:fountain')) { toast('פלופ! המטבע שקע במים — שתתגשם המשאלה', 'coin'); ctx.emit('mall:coin', {}); } } }] }));
    for (const s of P.shops) {
      const c = s.counter || { x: s.x, z: (s.z0 + s.z1) / 2 };
      if (s.type === 'barber') add('shop-' + s.id, c.x, c.z, 2.8, `${s.name} — לבחור תספורת`, () => shopMenu(s.id, s.name, s.items, [], 0, (it) => { sitNear('barber-chair', 12); skip(20, `${it[0]} — נראה מצוין! (עברו 20 דקות)`); }));
      else if (s.type === 'bank') add('shop-' + s.id, c.x, c.z, 3.4, `${s.name} — לדלפק`, () => shopMenu(s.id, s.name, s.items, [{ label: 'לבדוק את היתרה', run: () => toast(`היתרה שלך: ₪${money()}`, 'coin') }]));
      else add('shop-' + s.id, c.x, c.z, 2.8, `לקנות ב${s.name.split(' — ')[0]}`, () => shopMenu(s.id, s.name, s.items));
    }
    for (const f of P.foods) add('food-' + f.id, f.x, 55.0, 2.8, `${f.name} — להזמין`, () => shopMenu(f.id, f.name, f.items, [], 0, (it) => {
      if (!MEALS.has(it[0])) return;
      openMenu('eat', () => ({ title: `${it[0]} — איפה לאכול?`, opts: [
        { label: 'לשבת לאכול כאן (20 דקות)', run: () => { sitNear('food', 20); skip(20, 'בתיאבון! ישבת לאכול במתחם המזון'); ctx.emit('mall:ate', { item: it[0] }); } },
        { label: 'לקחת איתי', run: () => toast('ארוז לדרך — בתיאבון', 'shop') },
      ] }));
    }));
    const dx = DEPT.x1 - 4.2;
    add('dept-clothes', dx, 23.9, 2.6, 'כלבו השדרה — קופת הביגוד', () => shopMenu('dept', DEPT_SHOP.counters.clothes.name, DEPT_SHOP.counters.clothes.items));
    add('dept-home', dx, 40.1, 2.6, 'כלבו השדרה — קופת הבית', () => shopMenu('dept', DEPT_SHOP.counters.home.name, DEPT_SHOP.counters.home.items));
    add('super', 51.2, 16.0, 4.4, 'שיבולת — לשלם בקופה', () => shopMenu('shibolet', SUPER_SHOP.name, SUPER_SHOP.items));
    // ספסלים — לשבת לנוח
    for (const s of G.spots) if (s.kind === 'sit' && (s.tag === 'atrium' || s.tag === 'street')) {
      if (A.some((a) => a.id.startsWith('bench') && Math.hypot(a.x - s.x, a.z - s.z) < 1.5)) continue;
      add('bench-' + A.length, s.x, s.z, 1.3, 'לשבת על הספסל', () => { sitNear(s.tag, 3); toast('נחים רגע… המזרקה והאנשים מסביב', 'clock', 2500); return null; });
    }
    return A;
  }
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    for (const a of T.actions) { const d = Math.hypot(x - a.x, z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
    return best;
  }
  function openMenu(id, fn) {
    const m = fn();
    if (!m) return;
    menu = { id: 'mall:' + id + ':' + Math.random().toString(36).slice(2, 6), action: id, opts: m.opts, title: m.title };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }]));
    ctx.emit('mall:menu', { id, title: m.title, options: m.opts.map((o) => o.label) });
  }
  function openAction(a) {
    openMenu(a.id, a.menu);
  }
  function closeMenu() { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } }
  ctx.on('ui:choice', (e) => {
    if (!menu || !e || e.id !== menu.id) return;
    const m = menu; menu = null;
    const o = m.opts[e.choice];
    if (o && state === 'in') { try { o.run(); } catch (err) { ctx.warn('הקניון: פעולה — ' + (err && err.message)); } }
  });

  // ================= בכל צעד =================
  function stepOut(dt) {
    const Pl = api('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    const d = Math.hypot(p.x - P.doorOut.x, p.z - P.doorOut.z);
    LOAD.approach(d);
    const mode = call('player', 'mode');
    pose.x = p.x; pose.z = p.z; pose.foot = mode === 'foot';
    doorIn.step(dt, d < 60 ? pose : null);
    if (ent) ent.update(d, doorIn.amount);
    if (state !== 'out') return;
    // ברכב שעצר ליד הכניסה: יוצאים מהרכב ונכנסים ברגל
    if (mode === 'drive' && d < CAR_R && Math.abs(p.kmh || 0) < 6) hint({ keys: [KE], text: 'לצאת מהרכב', sub: 'הכניסה לקניון — ברגל, בדלת' });
    else if (hintKey) hint(null);
  }
  const who = [];
  function stepIn(dt) {
    const input = ctx.input, W = T.walker;
    if (T.view) T.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    const st = W.st;
    doorOut.step(dt, st);
    if (state !== 'in') return;
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw));
    // דלתות ההזזה: השחקן והאנשים שקרובים
    who.length = 0; who.push(st);
    for (const p of T.people.people) if (p.spot && p.walk) who.push(p);
    T.doors.update(dt, who);
    if (menu) { if (hintKey) hint(null); return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: a.text, sub: '' });
      if (input.pressed('action')) { input.consume('action'); openAction(a); }
    } else if (hintKey) hint(null);
  }

  // ================= בכל פריים =================
  function applyLight(o, t) {
    const nf = nightFactor(t), c = skyColors(t);
    o.U.uNight.value = nf; o.U.uSky.value.copy(c.horizon).lerp(c.zenith, 0.4);
    o.U.uTime.value = ctx.clock ? ctx.clock.t : 0;
    o.hemi.intensity = 0.42 + 0.5 * (1 - nf);
    o.hemi.color.copy(c.zenith).lerp(WARM, 0.55 + 0.45 * nf);
    o.sun.intensity = 1.0 * (1 - nf);
    o.sky.set(c);
    o.signMat.emissiveIntensity = 0.45 + 0.5 * nf;
  }
  function frameIn(dt) {
    if (!T) return;
    applyLight(T, tod());
    T.fountain.update(ctx.clock ? ctx.clock.t : performance.now() / 1000);
    const W = T.walker;
    const m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    wst.x = st.x; wst.z = st.z; wst.y = 0; wst.eyeY = st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
    wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    const behind = T.view && T.view.mode() === 'behind';
    T.sky.mesh.position.set(st.x, 0, st.z);
    // השקית ביד: מימין למטה, מתנדנדת קצת בהליכה
    if (bag.length && !st.seated) {
      const rx = Math.cos(st.yaw), rz = Math.sin(st.yaw); // ימין מקומי
      const fx = Math.sin(st.yaw), fz = -Math.cos(st.yaw);
      const sw = Math.sin((ctx.clock ? ctx.clock.t : 0) * 7) * 0.012 * Math.min(1, st.speed / 2);
      // מאחור: השקית ביד הימנית של יוסף (גובה היד); גוף ראשון — מימין למטה מול העיניים
      const bx = st.x + rx * (behind ? 0.27 : 0.3) + fx * (behind ? 0.04 : 0.46), bz = st.z + rz * (behind ? 0.27 : 0.3) + fz * (behind ? 0.04 : 0.46);
      const bw = P.toWorld(bx, bz);
      T.bagMesh.position.set(bw.x, P.G + (behind ? 0.62 : st.eyeY - 0.5) + sw, bw.z);
      T.bagMesh.rotation.y = P.yaw - st.yaw;
      T.bagMesh.visible = true;
    } else T.bagMesh.visible = false;
    T.people.frame();
  }

  const prevStep = lm.step, prevFrame = lm.frame;
  let lastFrameT = performance.now();
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    try {
      if (state === 'out') stepOut(dt);
      else if (state === 'in' && T) stepIn(dt);
    } catch (e) { ctx.warn('הקניון: ' + (e && e.message)); }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    const now = performance.now(), dt = Math.min(0.1, (now - lastFrameT) / 1000); lastFrameT = now;
    if (state === 'in' && T) { try { frameIn(dt); } catch (e) { ctx.warn('הקניון: ' + (e && e.message)); } }
  };

  // ================= ה-api (לבדיקות ולמערכות אחרות) =================
  const mapi = {
    inside: () => state === 'in',
    state: () => state,
    enter: () => enter(),
    exit: (o) => exit(o),
    door: () => ({ x: P.doorOut.x, z: P.doorOut.z }),
    plan: () => ({ shops: P.shops.map((s) => ({ id: s.id, name: s.name, x: s.x, front: s.front, side: s.side, counter: s.counter || null, items: s.items.length })), foods: P.foods.map((f) => ({ id: f.id, x: f.x })), OX: P.OX, OZ: P.OZ, G: P.G, yaw: P.yaw }),
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (T && T.view ? T.view.debug() : null),
    viewTestHide: (on) => { if (T && T.view) T.view.testHide(on); return !!(T && T.view); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    walkTo(x, z, yaw, pitch) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
    nearAction: () => { if (!T) return null; const a = nearestAction(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    menu: () => (menu ? { id: menu.action, title: menu.title, options: menu.opts.map((o) => o.label) } : null),
    doors: () => (T ? T.doors.state() : []),
    entranceOpen: () => (ent ? ent.open() : null),
    sill: () => ({ x: sill.x, z: sill.z, out: outN.slice(), inside: { at: IN_AT.slice(), out: IN_OUT.slice() } }),
    bag: () => bag.slice(),
    stats() {
      if (!T) return { inside: false, state };
      const r = call('render', 'renderer');
      return { inside: state === 'in', buildMs, ms: T.ms, tris: T.tris, people: T.people.count(), signs: T.G.signs.length, atlas: T.labels.used, doors: T.G.doors.length, calls: r ? r.info.render.calls : null, frameTris: r ? r.info.render.triangles : null };
    },
    save: () => ({ bag: bag.slice(-200) }),
    load(s) { if (s && Array.isArray(s.bag)) { bag.length = 0; for (const it of s.bag) if (it && it.item) bag.push({ shop: String(it.shop || ''), item: String(it.item), price: Number(it.price) || 0 }); } },
  };
  lm.mall = mapi;
  return mapi;
}

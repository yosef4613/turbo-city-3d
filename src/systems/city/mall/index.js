// הקניון מבפנים (גרסה 2, בקשת הבעלים): נכנסים ברגל בדלתות הזכוכית שבחזית (בהליכה, בלי כפתור — core/walkdoor.js), מעבר קצר, ובפנים — אטריום עם מזרקה חיה, רחוב פנימי עם גג זכוכית (אור יום נכנס; בלילה — מנורות), 12 חנויות
// עם דלתות הזזה, חלונות ראווה מלאים, שלט מותג אמיתי, דלפק ומוכר; כלבו השדרה, סופר שיבולת ומתחם המזון. ליד דלפק —
// "F — …" ותפריט קנייה עם המלאי והמחירים של המשחק הקודם (הכסף יורד והפריט נכנס לתיק — נשמר עם המשחק).
// אותה שיטה של הטרמינל (city/airport/terminal) ואותם כלים: ההולך, האנשים, החומר, האפייה, מסך המעבר והשלטים.
// בפנים מציירים רק את שכבת הקניון (render.setInterior), בלי מעבר הצל. הבנייה — בצעדים (core/interior_loader.js): מתחילה ברקע
// כשמתקרבים, הגאומטריה והדמויות ב-Worker, וביציאה הקניון נשאר בזיכרון לכניסה הבאה.
// החיבור: שורה אחת ב-city/index.js (withMall), ו-city.api.mall() לבדיקות.
import { farSleep } from '../../../shared/far_sleep.js';
import * as THREE from 'three';
import { makePlan, HALL, FOUNTAIN, MEALS, DEPT_SHOP, SUPER_SHOP, DEPT, Y2, GALLERY, ESCALATORS, UP_D, SHOP_H, WING_H, STREET, ATRIUM, FRONT } from './plan.js';
import { buildMall } from './build.js';
import { levelOf, dealOptions, dealText } from '../rooms/biz_props.js';
import { createFountain } from './water.js';
import { createEntrance, SILL } from './exterior.js';
import { compose, insideMats } from '../inside/compose.js';
import { loadLogos, setBrands } from '../inside/labels.js';
import { nightFactor } from '../inside/material.js';
import { createWalker } from '../inside/walker.js';
import { crowdSteps } from '../inside/crowd.js';
import { primePeople } from '../airport/terminal/people.js';
import { createDoors } from '../inside/doors.js';
import { CATALOG, restItems } from '../inside/catalog.js';
import { keepMenu } from '../inside/keep_menu.js';
import { wearShopMenu } from '../../player/wardrobe_menu.js';
import { seeThrough } from '../../../shared/see_through.js';
import { buildMallGrounds } from './grounds.js';
import { skyColors } from '../airport/terminal/outside.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, settled, enterSay } from '../../../core/interior_loader.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { ACTIONS } from '../../../core/input.js';

export const MALL_LAYER = 8;
// שם המקש מתוך ACTIONS (כמו במשחק הקודם: F — מקום/דלת/פעולה, E — רכב); KeyF → "F"
// השלטים שרואים מהאטריום בכניסה; הגלריה, הכלבו, הסופר ופנים החנויות — מצוירים שנייה אחרי הכניסה
const EARLY = /^(welcome|banner|p-|exit|upstairs|directory|foodcourt|food-|shop-|juice|pretzel|dept$|super$)/;
const keyOf = (a) => String((ACTIONS[a] && ACTIONS[a][0]) || '').replace(/^Key/, '');
const KF = keyOf('action');
const WARM = new THREE.Color(1, 0.9, 0.78);
const MIN_SHOW = 450;
const POOL = { high: { seller: 12, guard: 1, pax: 18, kid: 6 }, low: { seller: 8, guard: 1, pax: 12, kid: 4 } };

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
  let bagT = 0;                  // כמה שניות השקית עוד ביד אחרי קנייה. קודם היא נשארה ביד לתמיד, גם בכל ביקור חדש אחרי שמירה
  const _pos = {};
  // r3-interior-cam: המצלמה מאחור (יוסף נראה בשכבת הקניון) / גוף ראשון — src/shared/interior_cam.js
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };
  // הכניסה מבחוץ (בעולם)
  let ent = null, gate = 0; // gate — הדלת שנכנסו בה
  const _door = { x: 0, z: 0, foot: true };
  let entTick = 0;
  try { ent = createEntrance(P); (lm.group || env.group || null)?.add?.(ent.group); if (!ent.group.parent) { const R = api('render'); if (R && R.add) R.add(ent.group); } } catch (e) { ctx.warn('הקניון: הכניסה מבחוץ — ' + (e && e.message)); ent = null; }

  // מבחוץ רואים את הקניון עצמו בכל ארבע הדלתות, ומבפנים את הרחוב של הדלת שנכנסו בה (shared/see_through.js)
  const SEE = seeThrough(ctx);
  P.gates.forEach((f, i) => { const o = f.toWorld(0, -FRONT - 0.09); SEE.door('mall-' + i, { key: 'mall', x: o.x, y: f.G + 0.02, z: o.z, nx: -f.v[0], nz: -f.v[1], w: 5.44, h: 3.38 }); });
  function lookIn() {
    if (SEE.off || SEE.has('mall') || !LOAD.ready()) return;
    const V = LOAD.value(), o = P.toWorld(0, 0.02);
    if (V) SEE.inside('mall', { objs: [V.group], layer: MALL_LAYER, x: o.x, y: P.G, z: o.z, nx: -P.v[0], nz: -P.v[1], w: 5.44, h: 3.38, box: [ATRIUM.x0, ATRIUM.x1, 9, 34], skip: 0.5, alive: () => state === 'out' && LOAD.ready(), pose: () => { V.C.bind(); applyLight(V, tod()); } });
  }
  let grounds = null; try { grounds = buildMallGrounds({ world, env }); } catch (e) { ctx.warn('הפיתוח סביב הקניון: ' + (e && e.message)); }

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
      T = V; V.C.bind(); // האטלסים ומפת האור של הקניון — לחומר המשותף
      const R0 = api('render');
      R0.add(T.group); R0.add(T.bagMesh);
    } catch (e) {
      ctx.warn('הקניון: הבנייה נכשלה — ' + (e && e.message));
      T = null; LOAD.fail(e); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true); toast(enterSay(e));
      return false;
    }
    buildMs = Math.round(performance.now() - t0);
    const R = api('render');
    { const q = P.gates[gate], o = q.toWorld(0, -SILL - 1); await SEE.street({ x: o.x, y: q.G, z: o.z, nx: -q.v[0], nz: -q.v[1] }); }
    if (R && typeof R.setInterior === 'function') R.setInterior(MALL_LAYER);
    { const o = P.toWorld(0, -0.75); SEE.panes([{ x: o.x, y: P.G - 0.04, z: o.z, nx: -P.v[0], nz: -P.v[1], w: 24.4, h: 14 }], MALL_LAYER); }
    const cam = call('render', 'camera');
    if (cam) { T.savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(P.door.x, 2.4, Math.PI);
    T.view = createInteriorView(ctx, { noShade: true,
      toWorld: (x, y, z, out) => { const w = P.toWorld(x, z); return out.set(w.x, P.G + y, w.z); },
      // כיוון מקומי → עולם (הקניון מסובב: הצירים u, v)
      heading: (yaw) => { const lx = Math.sin(yaw), lz = -Math.cos(yaw); return Math.atan2(lx * P.u[0] + lz * P.v[0], -(lx * P.u[1] + lz * P.v[1])); },
      block: (x, z, y) => T.walker.camBlocked(x, z, 0.2, y),
      ceiling: camCeil,
      layer: MALL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z, 0);
    state = 'in';
    frameIn(0);
    ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait); if (!T) return true; // יצאו כבר בזמן הפריימים הראשונים
    call('ui', 'preloadShop'); ctx.emit('mall:entered', { ms: buildMs, tris: T.tris });
    setTimeout(() => toast(`ברוכים הבאים לקניון טורבו · חצים/WASD — הליכה, Shift — ריצה, ${KF} — לקנות ליד דלפק`, 'shop', 5200), wait + 300);
    return true;
  }

  // גובה התקרה מעל המצלמה: חנויות 4.2, אגפים 5, מתחת לגלריה 6.2, ובאמצע הרחוב והאטריום — גג הזכוכית
  function camCeil(x, z, y) {
    if (y > Y2 - 0.6) return (z < 22.4 && Math.abs(x) > 12) || z > 41.6 ? Y2 + 3.5 : STREET.h - 0.5;
    if (Math.abs(x) > 48) return WING_H - 0.06;
    if (z > 38) return Math.abs(x) < 14 ? 5.8 : SHOP_H - 0.06;
    if (z < 26 && Math.abs(x) > 12) return SHOP_H - 0.06;
    for (const g of GALLERY) if (x > g.x0 - 0.2 && x < g.x1 + 0.2 && z > g.z0 - 0.2 && z < g.z1 + 0.2) return Y2 - 0.45;
    return z < 26 ? ATRIUM.h : STREET.h;
  }

  // הבנייה בצעדים (core/interior_loader.js): yield — נשימה (yield 0..1 — גם התקדמות). רצה ברקע כשמתקרבים, או מאחורי מסך המעבר.
  // הכול בחוט הראשי אבל קל: גאומטריה + מפת אור + שלטים ≈ 0.6 שנ' מעבד בסך הכול, בצעדים קצרים (בלי Worker — הצבעים מגיעים מהמותגים שנטענו)
  function* build(S) {
    const tA = performance.now(), ms = {}, logos = loadLogos();
    yield S.CLOSE;
    const crowdO = { quality: call('render', 'quality') === 'low' ? 'low' : 'high', pool: POOL, eager: 3 }; primePeople(S, crowdO); // ב-Worker, במקביל לגאומטריה
    S.label('סמלים'); yield logos; yield 0.1;
    S.label('גאומטריה, אור ושלטים');
    const C = yield* compose({ bounds: { x0: -74.5, x1: 74.5, z0: -1, z1: 60.5 }, px: 0.145, levels: 2, y2: Y2 - 0.05, labels: [2048, 3840], early: EARLY, cap: 150000 }, (K) => buildMall(K, P, levelOf(ctx, 'mall')), S);
    Object.assign(ms, C.ms); yield 0.55;
    S.label('הרכבה');
    const M = insideMats(), group = new THREE.Group();
    group.name = 'mall-interior'; group.position.set(P.OX, P.G, P.OZ); group.rotation.y = P.yaw;
    const fountain = createFountain(FOUNTAIN), doors = createDoors(C.K.doors, M.glass);
    // אורות לדמויות ולמים בלבד (המבנה עצמו מואר ממפת האור)
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x9a8468, 1.5), sun = new THREE.DirectionalLight(0xffe6c4, 1.0);
    sun.position.set(-30, 80, 10); sun.target.position.set(0, 0, 30);
    // שקית הקניות ביד (כמה שניות אחרי כל קנייה, בצבע החנות)
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 }); bagMat.fog = false;
    const bagMesh = new THREE.Group();
    bagMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.09), bagMat));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), bagMat); handle.position.y = 0.12; bagMesh.add(handle);
    bagMesh.visible = false; bagMesh.name = 'mall-bag';
    C.main.name = 'mall-main'; C.glass.name = 'mall-glass';
    group.add(C.main, C.glass, fountain.group, ...doors.meshes, hemi, sun, sun.target);
    const areas = GALLERY.concat(P.upper.filter((u) => u.room).map((u) => (u.side === 'N' ? { x0: u.x0, x1: u.x1, z0: u.front - UP_D, z1: u.front + 0.1 } : { x0: u.x0, x1: u.x1, z0: u.front - 0.1, z1: u.front + UP_D })));
    const walker = createWalker({ segs: C.K.segs, boxes: C.K.boxes }, { levels: [{ y: 0, bounds: HALL }, { y: Y2, bounds: HALL, areas }], ramps: ESCALATORS });
    yield 0.6;
    S.label('דמויות');
    const tP = performance.now();
    const people = yield* crowdSteps(S, group, keepSeats(C.K.spots), { ...crowdO, layer: MALL_LAYER, workerRole: 'seller' });
    ms.people = Math.round(performance.now() - tP); yield 0.75;
    group.traverse((obj) => { obj.layers.set(MALL_LAYER); if (obj.isMesh || obj.isPoints) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    bagMesh.traverse((o) => o.layers.set(MALL_LAYER)); // השקית ביד — מחוץ לקבוצה המסובבת (במרחב העולם)
    group.updateMatrixWorld(true); yield;
    S.label('כרטיס');
    for (const tx of [C.goods, C.signs, C.mapTex]) yield* S.texture(tx, tx === C.signs ? { until: C.labels.until } : undefined);
    yield 0.9;
    yield* S.warm(group, { layer: MALL_LAYER });
    ms.total = Math.round(performance.now() - tA);
    return { group, C, K: C.K, U: M.U, fountain, doors, hemi, sun, walker, people, bagMesh, bagMat, ms, tris: C.tris, actions: makeActions(C.K), fresh: true };
  }
  // שחרור מהזיכרון (המקום הישן ביותר, או איכות אחרת)
  function dropAll(V) {
    try { V.people.dispose(); } catch { /* */ }
    V.bagMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); V.bagMat.dispose();
    V.C.dispose(); V.fountain.dispose(); V.doors.dispose();
  }
  const LOAD = createInteriorLoader(ctx, { id: 'mall', build, drop: dropAll, variant: () => (call('render', 'quality') === 'low' ? 'low' : 'high') + levelOf(ctx, 'mall') });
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

  // ================= יציאה =================
  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה: מי שקורא מזיז את השחקן אחר כך)
  let exitX = 0; // יוצאים מול אותו צד של הדלת
  function exit({ smooth = false } = {}) {
    if (state !== 'in') return false;
    exitX = T && Math.abs(T.walker.st.x) < 2.2 ? T.walker.st.x : 0;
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
    SEE.panes(null);
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    leave();
    const q = P.gates[gate], o = q.toWorld(Math.max(-1.6, Math.min(1.6, exitX)), -SILL - 1.65); // יוצאים מהדלת שנכנסו בה
    call('player', 'teleport', o.x, o.z, Math.atan2(-q.v[0], q.v[1])); // הגב אל הדלת. (q.yaw הוא סיבוב של רשת: בדלתות הצד הוא פונה אל הבניין, ו-W החזיר פנימה)
    call('player', 'setControlEnabled', true);
    state = 'out';
    ov.close(450);
    ctx.emit('mall:exited', {});
  }

  // ================= קנייה ופעולות =================
  const money = () => call('economy', 'money') || 0;
  const fishItem = (shop, item) => (shop === 'fishing' ? call('fishing', 'shopItem', item) : null); // ציוד דיג: מה הוא עושה, ואם כבר יש או שאין מקום
  const cardOf = (shop, it) => { const q = fishItem(shop, it[0]), n = q ? 0 : bag.filter((b) => b.item === it[0]).length; return q ? { group: q.group, note: q.block ? '' : q.note, count: q.count } : { count: n }; };
  const priced = (shop, it) => { const q = fishItem(shop, it[0]); return q && q.block ? `${it[0]} · ${q.note}` : `${it[0]} · ₪${it[1]}${q && q.note ? ` — ${q.note}` : ''}`; };
  function buy(shop, item, price, color) {
    { const q = fishItem(shop, item); if (q && q.block) { toast(q.block === 'owned' ? `${item} — כבר בבעלותך` : `${item} — ${q.note}`, 'shop'); return false; } }
    const ok = call('economy', 'spend', price, 'mall:' + shop);
    if (ok) {
      bag.push({ shop, item, price }); bagT = 7;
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
  // חנות לבוש ומספרה (player/wardrobe.js): מה שקונים נראה על יוסף, והמצלמה מראה אותו מלפנים
  function wearMenu(id, name, cat) {
    const W = (api('player') || {}).wardrobe, E = CATALOG[cat]; if (!W) return shopMenu(id, name, E.items);
    const rest = restItems(E), H = { W, toast, open: (m) => openMenu(id, () => m), buy: (n, p) => buy(id, n, p, brandColor[id]), after: (x, done) => {
      if (E.service) { sitNear('service', 14); skip(E.service, `${x.name} — נראה מצוין! (עברו ${E.service} דקות)`); }
      Promise.resolve(done).then(() => { if (T && T.view) T.view.mirror(E.service ? 4.5 : 3.6, !!E.service || x.slot === 'glasses' || x.slot === 'kippah' || x.slot === 'hat'); });
    } };
    return { ...wearShopMenu(H, E.wear, name, shopMenu(id, name, rest).opts.map((o) => ({ ...o, item: { group: 'עוד בחנות', ...o.item } }))), again: () => wearMenu(id, name, cat) };
  }
  // "קרס וחכה": בראש התפריט — למכור את הדגים מהצידנית (fishing/life); הדגים עוברים אל הדלפק
  function fishMenu(s, c) {
    const gear = () => shopMenu(s.id, s.name, s.items);
    const at = c.cx != null && T ? { group: T.group, x: c.cx, z: c.cz, y: 0, yaw: Math.atan2(c.x - c.cx, c.z - c.cz) } : null;
    const fish = call('fishing', 'shopOptions', at) || [];
    if (!fish.length) return gear();
    const m = gear(); return { ...m, opts: fish.concat(m.opts), again: () => fishMenu(s, c) };
  }
  // מסך הקנייה הגדול (ui/shop). אחרי קנייה רגילה הוא נשאר פתוח; אוכל (after) — קודם שואלים איפה לאכול
  function shopMenu(id, title, items, extra = [], after = null) {
    const opts = [];
    for (const it of id === 'fishing' ? call('fishing', 'shopSort', items) || items : items) opts.push({ label: priced(id, it), item: cardOf(id, it), stay: !(after && MEALS.has(it[0])), run: () => { const ok = buy(id, it[0], it[1], brandColor[id]); if (ok && after) after(it); return ok ? undefined : false; } });
    for (const e of extra) opts.push({ item: { group: 'עוד כאן' }, ...e });
    opts.push(...chainRow(id));
    return { title, opts, shop: true, again: () => shopMenu(id, title, items, extra, after) };
  }
  // העסק עצמו (הרשת כולה): קונים ומנהלים גם מהסניף שבקניון — הכסף והמחיר רק מהכלכלה
  const nis = (n) => '₪' + Math.round(n || 0).toLocaleString('en-US');
  const chainOf = (id) => (call('economy', 'businesses', 'biz') || []).find((b) => b.brand === id) || null;
  function chainRow(id) {
    const b = chainOf(id); if (!b) return [];
    return [{ item: { group: 'עוד בחנות' }, label: b.owned ? 'העסק שלך — לנהל' : `לקנות את העסק · ${nis(b.price)}`, run: () => openMenu(id, () => chainMenu(id)) }];
  }
  function chainMenu(id) {
    const b = chainOf(id), again = () => openMenu(id, () => chainMenu(id)); if (!b) return null;
    if (!b.owned) {
      if (!b.available) return { shop: true, title: `${b.name} · ${nis(b.price)}`, opts: [{ label: b.reason || 'עוד לא למכירה', run: () => toast(b.reason || 'עוד לא למכירה', 'coin') }] };
      return { shop: true, title: `${b.name} · ${nis(b.price)} · מכניס ${nis(b.income)} לשעה`, opts: [{ label: `לקנות את העסק · ${nis(b.price)}`, run: () => { const r = call('economy', 'buy', b.id) || {}; toast(r.ok ? `מזל טוב! ${b.name} — שלך` : r.reason || 'אין מספיק כסף', r.ok ? 'shop' : 'coin'); if (r.ok) again(); } }] };
    }
    return { shop: true, title: `${b.name} — שלך`, opts: [
      { label: b.till > 0 ? `לקחת את הקופה · ${nis(b.till)}` : 'הקופה ריקה כרגע', item: b.till > 0 ? { gain: true, verb: 'לקחת את הכסף' } : { name: 'הקופה', state: 'ריקה כרגע', note: `כל שעה במשחק נכנסים ${nis(b.income)}. אפשר לחזור אחר כך`, verb: 'הקופה עוד מתמלאת' }, run: () => { const n = call('economy', 'collect', b.id) || 0; toast(n ? `לקחת ${nis(n)} מהקופה` : 'עוד אין מה לקחת', 'coin'); } },
      { label: 'שדרוג, עובד וכל העסקים שלי', run: () => call('ui', 'openPhone', 'business') }] };
  }
  function sitNear(tag, maxD = 30) {
    const st = T.walker.st;
    const seats = T.K.spots.filter((s) => s.kind === 'sit' && (!tag || s.tag === tag) && (s.lv || 0) === st.lv);
    const free = seats.filter((s) => !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z)).sort((a, c) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(c.x - st.x, c.z - st.z))[0];
    if (free && Math.hypot(free.x - st.x, free.z - st.z) < maxD) { T.walker.place(free.x, free.z, free.yaw, free.lv || 0); T.walker.sit(true); return true; }
    return false;
  }

  // ספסלים: בכל ספסל שני נשאר מקום פנוי ליוסף (השאר — גם זוגות שמדברים). keep — הדמויות לא מתיישבות שם
  const BENCH = new Set(['atrium', 'street', 'gallery']);
  function keepSeats(spots) {
    const heads = [];
    for (const s of spots) if (s.kind === 'sit' && BENCH.has(s.tag)) { let h = heads.find((q) => q.lv === (s.lv || 0) && Math.hypot(q.x - s.x, q.z - s.z) < 1.5); if (!h) { h = { x: s.x, z: s.z, lv: s.lv || 0, keep: heads.length % 2 === 0 }; heads.push(h); s.keep = h.keep; } }
    return spots.filter((s) => !s.keep);
  }
  const seatFree = (a) => T.K.spots.some((s) => s.kind === 'sit' && (s.lv || 0) === a.lv && Math.hypot(s.x - a.x, s.z - a.z) < 1.5 && !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z));

  function makeActions(K) {
    const A = [];
    const add = (id, x, z, r, text, menuFn, keys = [KF], lv = 0) => A.push({ id, x, z, r, text, menu: menuFn, keys, lv });
    const svc = (tag) => K.services.find((s) => s.tag === tag) || null; // נקודת השירות שהחדר עצמו רשם (K.counter)
    add('directory', 4.4, 2.9, 1.5, 'מפת הקניון', () => { toast('מערב: כלבו השדרה · מזרח: שיבולת · צפון הרחוב: דף ועט, אנטנה, חנות המותג, סוליה, משקפי המגדלים, קרס וחכה · דרום: דואר, בנק, בית מרקחת, מתחם המזון, פרחים, מספרה, מרתף הכרם · במדרגות הנעות: הגלריה — חליפות, צעצועים, יודאיקה, כלים, מאפייה וקפה', 'map', 9000); return null; });
    add('fountain', FOUNTAIN.x, FOUNTAIN.z - FOUNTAIN.r - 1.0, 1.7, 'לזרוק מטבע למזרקה', () => ({ title: 'המזרקה', opts: [{ label: 'לזרוק מטבע ולבקש משאלה · ₪1', run: () => { if (call('economy', 'spend', 1, 'mall:fountain')) { toast('פלופ! המטבע שקע במים — שתתגשם המשאלה', 'coin'); ctx.emit('mall:coin', {}); } } }] }));
    // הנהלת הקניון (upgrade.js): לקנות את הקניון, לאסוף, לשדרג ולמכור. אחרי שדרוג — יוצאים ונכנסים, והקניון כבר אחר
    { const c = svc('mall-office'); if (c) add('office', c.x, c.z, 2.0, () => 'הנהלת הקניון · ' + dealText(ctx, 'mall'), () => {
      const again = () => { if (state !== 'in') return; const st = T.walker.st, q = [st.x, st.z, st.yaw]; exit(); enter().then((ok) => { if (ok && T) T.walker.place(q[0], q[1], q[2]); }); };
      const d = dealOptions(ctx, 'mall', { name: 'קניון טורבו', toast, confirm: (title, opts) => openMenu('office', () => ({ title, opts })), changed: () => setTimeout(again, 700) });
      if (typeof d === 'string') { toast(d, 'info'); return null; } return d;
    }); }
    for (const s of P.shops) {
      const c = svc('shop-' + s.id) || { x: s.x, z: (s.z0 + s.z1) / 2, r: 3 }; s.counter = { x: c.x, z: c.z };
      if (CATALOG[s.id] && CATALOG[s.id].wear) add('shop-' + s.id, c.x, c.z, 2.8, s.type === 'barber' ? `${s.name} — לבחור תספורת` : `לקנות ב${s.name.split(' — ')[0]}`, () => wearMenu(s.id, s.name, s.id));
      else if (s.type === 'bank') add('shop-' + s.id, c.x, c.z, 3.4, `${s.name} — לדלפק`, () => shopMenu(s.id, s.name, s.items, [{ stay: true, label: 'לבדוק את היתרה', run: () => toast(`היתרה שלך: ₪${money()}`, 'coin') }, { label: 'נכסים למכירה בעיר', run: () => call('ui', 'openPhone', 'business') }]));
      else add('shop-' + s.id, c.x, c.z, 2.8, `לקנות ב${s.name.split(' — ')[0]}`, () => (s.id === 'fishing' ? fishMenu(s, c) : shopMenu(s.id, s.name, s.items)));
    }
    // הגלריה העליונה: המלאי והמחירים מהקטלוג של העסקים (inside/catalog.js)
    for (const u of P.upper) {
      const c = u.room && svc('shop-' + u.id); if (!c) continue;
      const E = CATALOG[u.cat];
      add('shop-' + u.id, c.x, c.z, 2.8, `לקנות ב${u.name}`, () => (E.keep ? keepMenu({ toast, buy: (n, p) => buy(u.id, n, p), after: () => { if (T && T.view) T.view.mirror(3.6, false); } }, E, u.name, { extra: chainRow(u.id) }) : E.wear ? wearMenu(u.id, u.name, u.cat) : shopMenu(u.id, u.name, E.items)), [KF], 1);
    }
    const eat = (it) => {
      if (!MEALS.has(it[0])) return;
      openMenu('eat', () => ({ shop: true, title: `${it[0]} — איפה לאכול?`, opts: [
        { label: 'לשבת לאכול כאן (20 דקות)', run: () => { sitNear('food', 20); skip(20, 'בתיאבון! ישבת לאכול במתחם המזון'); ctx.emit('mall:ate', { item: it[0] }); } },
        { label: 'לקחת איתי', run: () => toast('ארוז לדרך — בתיאבון', 'shop') },
      ] }));
    };
    for (const f of P.foods) add('food-' + f.id, f.x, 55.2, 2.8, `${f.name} — להזמין`, () => shopMenu(f.id, f.name, f.items, [], eat));
    for (const [id, name] of [['clothes', 'כלבו השדרה — קופת הביגוד'], ['home', 'כלבו השדרה — קופת הבית']]) { const c = svc('dept-' + id) || { x: DEPT.x1 - 4, z: 32 }; add('dept-' + id, c.x, c.z, 2.6, name, () => (id === 'clothes' ? wearMenu('dept', DEPT_SHOP.counters[id].name, 'dept') : shopMenu('dept', DEPT_SHOP.counters[id].name, DEPT_SHOP.counters[id].items))); }
    { const c = svc('super') || { x: 51, z: 17 }; add('super', c.x, c.z, 4.4, 'שיבולת — לשלם בקופה', () => shopMenu('shibolet', SUPER_SHOP.name, SUPER_SHOP.items)); }
    // ספסלים — לשבת לנוח
    for (const s of K.spots) if (s.kind === 'sit' && (s.tag === 'atrium' || s.tag === 'street' || s.tag === 'gallery')) {
      if (A.some((a) => a.id.startsWith('bench') && a.lv === (s.lv || 0) && Math.hypot(a.x - s.x, a.z - s.z) < 1.5)) continue;
      add('bench-' + A.length, s.x, s.z, 1.3, 'לשבת על הספסל', () => { if (!sitNear(s.tag, 3)) return null; toast('נחים רגע… המזרקה והאנשים מסביב', 'clock', 2500); return null; }, [KF], s.lv || 0);
    }
    return A;
  }
  function nearestAction(x, z) {
    let best = null, bd = 1e9; const lv = T.walker.st.lv;
    for (const a of T.actions) { if (a.lv !== lv || T.walker.st.ramp) continue; const d = Math.hypot(x - a.x, z - a.z); if (d < a.r && d < bd && (!a.id.startsWith('bench-') || seatFree(a))) { bd = d; best = a; } }
    return best;
  }
  function openMenu(id, fn) {
    const m = fn();
    if (!m) return;
    menu = { id: 'mall:' + id + ':' + Math.random().toString(36).slice(2, 6), action: id, opts: m.opts, title: m.title, again: m.again };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), m.shop ? { shop: true } : undefined);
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
    if (o && state === 'in') { try { const r = o.run(); if ((o.stay || r === false) && m.again && !menu && T) openMenu(m.action, m.again); } catch (err) { ctx.warn('הקניון: פעולה — ' + (err && err.message)); } }
  });

  // ================= בכל צעד =================
  // הדלתות בהליכה (core/walkdoor.js): הסף בחוץ — כ-0.6 מ' לפני החזית; בפנים — מיד אחרי הדלתות
  // דלת בכל צד של הבניין (P.gates; 0 — החזית): מי שמגיע מכל רחוב נכנס מהצד שלו, ויוצא באותה דלת
  const dIn = P.gates.map((q, i) => {
    const at = q.toWorld(0, -SILL), out = [-q.v[0], -q.v[1]];
    return { x: at.x, z: at.z, out, door: walkDoor(ctx, { id: i ? 'mall-' + i : 'mall', name: 'קניון טורבו', at: [at.x, at.z], out, vis: 5.44, spots: () => dIn, side: 'enter', go: () => { gate = i; enter(); } }) };
  });
  const dOut = walkDoor(ctx, { id: 'mall-exit', at: [0, 0.75], out: [0, -1], halfW: 2, side: 'exit', go: () => exit({ smooth: true }) });
  const Z = farSleep();
  function stepOut(dt) {
    if (Z.skip()) return;
    const Pl = api('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    const foot = call('player', 'mode') === 'foot';
    let near = Infinity;
    for (let i = 0; i < dIn.length; i++) {
      const q = dIn[i], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d < near) near = d;
      if (ent) ent.update(i, d, dx * q.out[0] + dz * q.out[1], q.door.amount); // הדלת נפתחת לפי walkdoor
      _door.x = p.x; _door.z = p.z; _door.foot = foot;
      q.door.step(dt, _door); // נכנסים בהליכה, בלי כפתור
    }
    if (ent && near < 260 && ++entTick % 60 === 1) ent.light(nightFactor(tod()));
    LOAD.approach(near); if (near < 60) lookIn();
    if (hintKey) hint(null);
    if (state === 'out' && dIn.every((q) => q.door.amount === 0)) Z.seen(near);
  }
  const who = [];
  function stepIn(dt) {
    const input = ctx.input, W = T.walker;
    if (T.view) T.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    const st = W.st;
    dOut.step(dt, st); if (state !== 'in') return;
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw), st.lv, st.y);
    // דלתות ההזזה: השחקן והאנשים שקרובים
    who.length = 0; who.push(st);
    for (const p of T.people.people) if (p.spot && p.walk) who.push(p);
    T.doors.update(dt, who);
    if (menu) { if (hintKey) hint(null); return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: typeof a.text === 'function' ? a.text() : a.text, sub: '' });
      if (input.pressed('action')) { input.consume('action'); openAction(a); }
    } else if (hintKey) hint(null);
  }

  // ================= בכל פריים =================
  function applyLight(o, t) {
    const nf = nightFactor(t), c = skyColors(t);
    o.U.uNight.value = nf; o.U.uSkyC.value.copy(c.horizon).lerp(c.zenith, 0.4);
    o.U.uTime.value = ctx.clock ? ctx.clock.t : 0;
    o.hemi.intensity = 1.55 - 0.45 * nf; o.hemi.color.copy(c.zenith).lerp(WARM, 0.6 + 0.4 * nf);
    o.sun.intensity = 1.0 - 0.45 * nf;
  }
  function frameIn(dt) {
    if (!T) return;
    applyLight(T, tod());
    T.fountain.update(ctx.clock ? ctx.clock.t : performance.now() / 1000);
    const W = T.walker;
    const m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
    wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    const behind = T.view && T.view.mode() === 'behind';
    // השקית ביד: מימין למטה, מתנדנדת קצת בהליכה
    if (bagT > 0 && !menu) bagT -= dt || 1 / 60;
    if (bagT > 0 && !st.seated) {
      const rx = Math.cos(st.yaw), rz = Math.sin(st.yaw); // ימין מקומי
      const fx = Math.sin(st.yaw), fz = -Math.cos(st.yaw);
      const sw = Math.sin((ctx.clock ? ctx.clock.t : 0) * 7) * 0.012 * Math.min(1, st.speed / 2);
      // מאחור: השקית ביד הימנית של יוסף (גובה היד); גוף ראשון — מימין למטה מול העיניים
      const bx = st.x + rx * (behind ? 0.27 : 0.3) + fx * (behind ? 0.04 : 0.46), bz = st.z + rz * (behind ? 0.27 : 0.3) + fz * (behind ? 0.04 : 0.46);
      const bw = P.toWorld(bx, bz);
      T.bagMesh.position.set(bw.x, P.G + st.y + (behind ? 0.62 : st.eyeY - 0.5) + sw, bw.z);
      T.bagMesh.rotation.y = P.yaw - st.yaw;
      T.bagMesh.visible = true;
    } else T.bagMesh.visible = false;
    T.people.frame(st.seated);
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
    enter: () => { if (state === 'out') gate = 0; return enter(); },
    // הדלתות בחוץ, אחת לכל צד: הסף, הכיוון החוצה, וכמה פתוחה
    gates: () => dIn.map((q, i) => ({ x: q.x, z: q.z, out: q.out, amount: q.door.amount, locked: q.door.locked, open: ent ? ent.open(i) : null })),
    exit: (o) => exit(o),
    grounds: () => (grounds ? grounds.sides : []), // הפיתוח בחוץ: ארבעת הצדדים של הבניין (לבדיקות)
    door: () => ({ x: P.doorOut.x, z: P.doorOut.z, nx: -P.v[0], nz: -P.v[1] }), // nx, nz — החוצה
    plan: () => ({ shops: P.shops.map((s) => ({ id: s.id, name: s.name, x: s.x, front: s.front, side: s.side, counter: s.counter || null, items: s.items.length })), foods: P.foods.map((f) => ({ id: f.id, x: f.x })), OX: P.OX, OZ: P.OZ, G: P.G, yaw: P.yaw }),
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (T && T.view ? T.view.debug() : null),
    viewTestHide: (on) => { if (T && T.view) T.view.testHide(on); return !!(T && T.view); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, y: T.walker.st.y, lv: T.walker.st.lv, yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    walkTo(x, z, yaw, pitch, lv = T ? T.walker.st.lv : 0) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw, lv); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: typeof a.text === 'function' ? a.text() : a.text })) : []),
    nearAction: () => { if (!T) return null; const a = nearestAction(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    menu: () => (menu ? { id: menu.action, title: menu.title, options: menu.opts.map((o) => o.label) } : null),
    doors: () => (T ? T.doors.state() : []),
    entranceOpen: () => (ent ? ent.open() : null),
    bag: () => bag.slice(),
    shopName: (id) => [...P.shops, ...P.upper, ...P.foods, DEPT_SHOP, SUPER_SHOP].find((s) => s && s.id === id)?.name || null,
    stats() {
      if (!T) return { inside: false, state };
      const r = call('render', 'renderer');
      return { inside: state === 'in', buildMs, ms: T.ms, tris: T.tris, people: T.people.count(), signs: T.C.labels.count, atlas: T.C.labels.used, atlasH: T.C.labels.H, doors: T.K.doors.length, calls: r ? r.info.render.calls : null, frameTris: r ? r.info.render.triangles : null };
    },
    save: () => ({ bag: bag.slice(-200) }),
    load(s) { if (s && Array.isArray(s.bag)) { bag.length = 0; for (const it of s.bag) if (it && it.item) bag.push({ shop: String(it.shop || ''), item: String(it.item), price: Number(it.price) || 0 }); } },
  };
  lm.mall = mapi;
  return mapi;
}

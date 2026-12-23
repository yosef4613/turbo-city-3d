// הקניון מבפנים (גרסה 2, בקשת הבעלים): נכנסים ברגל בדלתות הזכוכית שבחזית (E ליד הכניסה; גם מרכב שעצר בחניה מול
// הכניסה), מסך מעבר קצר, ובפנים — אטריום עם מזרקה חיה, רחוב פנימי עם גג זכוכית (אור יום נכנס; בלילה — מנורות), 12 חנויות
// עם דלתות הזזה, חלונות ראווה מלאים, שלט מותג אמיתי, דלפק ומוכר; כלבו השדרה, סופר שיבולת ומתחם המזון. ליד דלפק —
// "F — …" ותפריט קנייה עם המלאי והמחירים של המשחק הקודם (הכסף יורד והפריט נכנס לתיק — נשמר עם המשחק).
// אותה שיטה של הטרמינל (city/airport/terminal) ואותם כלים: ההולך, האנשים, החומר, האפייה, מסך המעבר והשלטים.
// בפנים מציירים רק את שכבת הקניון (render.setInterior), בלי מעבר הצל; ביציאה הכול משתחרר.
// החיבור: שורה אחת ב-city/index.js (withMall), ו-city.api.mall() לבדיקות.
import * as THREE from 'three';
import { makePlan, HALL, FOUNTAIN, MEALS, DEPT_SHOP, SUPER_SHOP, DEPT, Y2, GALLERY, ESCALATORS, UP_D, SHOP_H, WING_H, STREET, ATRIUM } from './plan.js';
import { buildMall } from './build.js';
import { createFountain } from './water.js';
import { createEntrance } from './exterior.js';
import { compose, run, insideMats } from '../inside/compose.js';
import { loadLogos, setBrands } from '../inside/labels.js';
import { nightFactor } from '../inside/material.js';
import { createWalker } from '../inside/walker.js';
import { createCrowd } from '../inside/crowd.js';
import { createDoors } from '../inside/doors.js';
import { CATALOG } from '../inside/catalog.js';
import { skyColors } from '../airport/terminal/outside.js';
import { showOverlay } from '../airport/terminal/overlay.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { ACTIONS } from '../../../core/input.js';

export const MALL_LAYER = 8;
// שם המקש מתוך ACTIONS (כמו במשחק הקודם: F — מקום/דלת/פעולה, E — רכב); KeyF → "F"
const keyOf = (a) => String((ACTIONS[a] && ACTIONS[a][0]) || '').replace(/^Key/, '');
const KF = keyOf('action'), KE = keyOf('use');
const WARM = new THREE.Color(1, 0.9, 0.78);
const DOOR_R = 4.0, CAR_R = 22, MIN_SHOW = 1000;
const POOL = { high: { seller: 12, guard: 1, pax: 18, kid: 6 }, low: { seller: 8, guard: 1, pax: 12, kid: 4 } };
const PAGE = 7; // פריטים בעמוד תפריט (מקשים 1–9: 7 + "עוד" + "לסגור")

export function withMall(lm, { world, env, ctx }) {
  const b = (world.buildings || []).find((x) => x.style === 'mall');
  if (!b) return null;
  const poi = (world.poi || []).find((p) => p.id === 'mall') || null;
  const P = makePlan(b, poi, env.H);
  setBrands(env.brands || null);
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };

  let state = 'out', T = null, hintKey = '', prevMode = null, menu = null, buildMs = 0;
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
    const ov = showOverlay('קניון טורבו', 'כל העיר תחת גג אחד · נכנסים…', 0.1, { row: ['כלבו השדרה', '12 חנויות', 'מתחם המזון', 'שיבולת'], icon: '🛍', bg: 'radial-gradient(ellipse at 50% 40%,#4a1a6a 0%,#25083f 55%,#12041f 100%)' });
    const t0 = performance.now();
    try {
      await new Promise((r) => setTimeout(r, 30));
      T = await buildAll(ov);
    } catch (e) {
      ctx.warn('הקניון: הבנייה נכשלה — ' + (e && e.message));
      disposeAll(); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true);
      return false;
    }
    buildMs = Math.round(performance.now() - t0);
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(MALL_LAYER);
    const cam = call('render', 'camera');
    if (cam) { T.savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(P.door.x, P.door.z + 1.4, Math.PI);
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => { const w = P.toWorld(x, z); return out.set(w.x, P.G + y, w.z); },
      // כיוון מקומי → עולם (הקניון מסובב: הצירים u, v)
      heading: (yaw) => { const lx = Math.sin(yaw), lz = -Math.cos(yaw); return Math.atan2(lx * P.u[0] + lz * P.v[0], -(lx * P.u[1] + lz * P.v[1])); },
      block: (x, z, y) => T.walker.camBlocked(x, z, 0.2, y),
      ceiling: camCeil,
      layer: MALL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z);
    state = 'in';
    frameIn(0);
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait);
    ctx.emit('mall:entered', { ms: buildMs, tris: T.tris });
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

  async function buildAll(ov) {
    const tA = performance.now(), ms = {};
    await loadLogos();
    ov.progress(0.2);
    // הבנייה עצמה — במנות של עד 7 מ"ש (compose.js): גאומטריה, מפת האור, אטלס הסחורה והשלטים
    let k = 0;
    const C = await run(compose({ bounds: { x0: -74.5, x1: 74.5, z0: -1, z1: 60.5 }, px: 0.145, levels: 2, y2: Y2 - 0.05, labels: [2048, 3072], cap: 150000 }, (K) => buildMall(K, P)), 12, () => { ov.progress(Math.min(0.68, 0.2 + 0.012 * ++k)); });
    Object.assign(ms, C.ms, { cpu: Math.round(run.last.cpu), slice: Math.round(run.last.max) });
    const M = insideMats(), group = new THREE.Group();
    group.name = 'mall-interior'; group.position.set(P.OX, P.G, P.OZ); group.rotation.y = P.yaw;
    const fountain = createFountain(FOUNTAIN), doors = createDoors(C.K.doors, M.glass);
    // אורות לדמויות ולמים בלבד (המבנה עצמו מואר ממפת האור)
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x9a8468, 1.5), sun = new THREE.DirectionalLight(0xffe6c4, 1.0);
    sun.position.set(-30, 80, 10); sun.target.position.set(0, 0, 30);
    // שקית הקניות ביד (מופיעה אחרי הקנייה הראשונה, בצבע החנות האחרונה)
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 }); bagMat.fog = false;
    const bagMesh = new THREE.Group();
    bagMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.09), bagMat));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), bagMat); handle.position.y = 0.12; bagMesh.add(handle);
    bagMesh.visible = false; bagMesh.name = 'mall-bag';
    C.main.name = 'mall-main'; C.glass.name = 'mall-glass';
    group.add(C.main, C.glass, fountain.group, ...doors.meshes, hemi, sun, sun.target);
    const areas = GALLERY.concat(P.upper.filter((u) => u.room).map((u) => (u.side === 'N' ? { x0: u.x0, x1: u.x1, z0: u.front - UP_D, z1: u.front + 0.1 } : { x0: u.x0, x1: u.x1, z0: u.front - 0.1, z1: u.front + UP_D })));
    const walker = createWalker({ segs: C.K.segs, boxes: C.K.boxes }, { levels: [{ y: 0, bounds: HALL }, { y: Y2, bounds: HALL, areas }], ramps: ESCALATORS });
    ov.progress(0.72);
    const tP = performance.now(), q = call('render', 'quality');
    const people = await createCrowd(group, C.K.spots, { quality: q === 'low' ? 'low' : 'high', layer: MALL_LAYER, pool: POOL, workerRole: 'seller' });
    ms.people = Math.round(performance.now() - tP);
    ov.progress(0.95);
    group.traverse((obj) => { obj.layers.set(MALL_LAYER); if (obj.isMesh || obj.isPoints) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    const R = api('render');
    R.add(group);
    bagMesh.traverse((o) => o.layers.set(MALL_LAYER)); // השקית ביד — מחוץ לקבוצה המסובבת (במרחב העולם)
    R.add(bagMesh);
    group.updateMatrixWorld(true); C.bind();
    ov.progress(1);
    ms.total = Math.round(performance.now() - tA);
    return { group, C, K: C.K, U: M.U, fountain, doors, hemi, sun, walker, people, bagMesh, bagMat, ms, tris: C.tris, actions: makeActions(C.K) };
  }

  function disposeAll() {
    if (!T) return;
    const R = api('render');
    if (T.view) { T.view.release(); T.view = null; }
    try { T.people.detach(); } catch { /* */ }
    if (R && T.group) R.remove(T.group);
    if (R && T.bagMesh) { R.remove(T.bagMesh); T.bagMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); T.bagMat.dispose(); }
    if (T.C) T.C.dispose();
    if (T.fountain) T.fountain.dispose();
    if (T.doors) T.doors.dispose();
    T = null;
  }

  // ================= יציאה =================
  function exit() {
    if (state !== 'in') return false;
    state = 'exiting';
    hint(null); closeMenu();
    const ov = showOverlay('קניון טורבו', 'יוצאים לחניה…', 0, { row: ['תודה ולהתראות'], icon: '🛍', bg: 'radial-gradient(ellipse at 50% 40%,#4a1a6a 0%,#25083f 55%,#12041f 100%)' });
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(0);
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    disposeAll();
    const o = P.toWorld(0, -2.6);
    call('player', 'teleport', o.x, o.z, P.yaw);
    call('player', 'setControlEnabled', true);
    prevMode = 'foot';
    state = 'out';
    ov.close(450);
    ctx.emit('mall:exited', {});
    return true;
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
    const seats = T.K.spots.filter((s) => s.kind === 'sit' && (!tag || s.tag === tag) && (s.lv || 0) === st.lv);
    const free = seats.filter((s) => !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z)).sort((a, c) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(c.x - st.x, c.z - st.z))[0];
    if (free && Math.hypot(free.x - st.x, free.z - st.z) < maxD) { T.walker.place(free.x, free.z, free.yaw, free.lv || 0); T.walker.sit(true); return true; }
    return false;
  }

  function makeActions(K) {
    const A = [];
    const add = (id, x, z, r, text, menuFn, keys = [KF], lv = 0) => A.push({ id, x, z, r, text, menu: menuFn, keys, lv });
    const svc = (tag) => K.services.find((s) => s.tag === tag) || null; // נקודת השירות שהחדר עצמו רשם (K.counter)
    add('exit', P.door.x, P.door.z + 0.9, 3.0, 'לצאת לחניה', 'exit', [KF, KE]);
    add('directory', 4.4, 2.9, 1.5, 'מפת הקניון', () => { toast('מערב: כלבו השדרה · מזרח: שיבולת · צפון הרחוב: דף ועט, אנטנה, חנות המותג, סוליה, משקפי המגדלים, קרס וחכה · דרום: דואר, בנק, בית מרקחת, מתחם המזון, פרחים, מספרה, מרתף הכרם · במדרגות הנעות: הגלריה — חליפות, צעצועים, יודאיקה, כלים, מאפייה וקפה', 'map', 9000); return null; });
    add('fountain', FOUNTAIN.x, FOUNTAIN.z - FOUNTAIN.r - 1.0, 1.7, 'לזרוק מטבע למזרקה', () => ({ title: 'המזרקה', opts: [{ label: 'לזרוק מטבע ולבקש משאלה · ₪1', run: () => { if (call('economy', 'spend', 1, 'mall:fountain')) { toast('פלופ! המטבע שקע במים — שתתגשם המשאלה', 'coin'); ctx.emit('mall:coin', {}); } } }] }));
    for (const s of P.shops) {
      const c = svc('shop-' + s.id) || { x: s.x, z: (s.z0 + s.z1) / 2, r: 3 }; s.counter = { x: c.x, z: c.z };
      if (s.type === 'barber') add('shop-' + s.id, c.x, c.z, 2.8, `${s.name} — לבחור תספורת`, () => shopMenu(s.id, s.name, s.items, [], 0, (it) => { sitNear('service', 14); skip(20, `${it[0]} — נראה מצוין! (עברו 20 דקות)`); }));
      else if (s.type === 'bank') add('shop-' + s.id, c.x, c.z, 3.4, `${s.name} — לדלפק`, () => shopMenu(s.id, s.name, s.items, [{ label: 'לבדוק את היתרה', run: () => toast(`היתרה שלך: ₪${money()}`, 'coin') }]));
      else add('shop-' + s.id, c.x, c.z, 2.8, `לקנות ב${s.name.split(' — ')[0]}`, () => shopMenu(s.id, s.name, s.items));
    }
    // הגלריה העליונה: המלאי והמחירים מהקטלוג של העסקים (inside/catalog.js)
    for (const u of P.upper) {
      const c = u.room && svc('shop-' + u.id); if (!c) continue;
      const E = CATALOG[u.cat];
      add('shop-' + u.id, c.x, c.z, 2.8, `לקנות ב${u.name}`, () => shopMenu(u.id, u.name, E.items), [KF], 1);
    }
    const eat = (it) => {
      if (!MEALS.has(it[0])) return;
      openMenu('eat', () => ({ title: `${it[0]} — איפה לאכול?`, opts: [
        { label: 'לשבת לאכול כאן (20 דקות)', run: () => { sitNear('food', 20); skip(20, 'בתיאבון! ישבת לאכול במתחם המזון'); ctx.emit('mall:ate', { item: it[0] }); } },
        { label: 'לקחת איתי', run: () => toast('ארוז לדרך — בתיאבון', 'shop') },
      ] }));
    };
    for (const f of P.foods) add('food-' + f.id, f.x, 55.2, 2.8, `${f.name} — להזמין`, () => shopMenu(f.id, f.name, f.items, [], 0, eat));
    for (const [id, name] of [['clothes', 'כלבו השדרה — קופת הביגוד'], ['home', 'כלבו השדרה — קופת הבית']]) { const c = svc('dept-' + id) || { x: DEPT.x1 - 4, z: 32 }; add('dept-' + id, c.x, c.z, 2.6, name, () => shopMenu('dept', DEPT_SHOP.counters[id].name, DEPT_SHOP.counters[id].items)); }
    { const c = svc('super') || { x: 51, z: 17 }; add('super', c.x, c.z, 4.4, 'שיבולת — לשלם בקופה', () => shopMenu('shibolet', SUPER_SHOP.name, SUPER_SHOP.items)); }
    // ספסלים — לשבת לנוח
    for (const s of K.spots) if (s.kind === 'sit' && (s.tag === 'atrium' || s.tag === 'street' || s.tag === 'gallery')) {
      if (A.some((a) => a.id.startsWith('bench') && a.lv === (s.lv || 0) && Math.hypot(a.x - s.x, a.z - s.z) < 1.5)) continue;
      add('bench-' + A.length, s.x, s.z, 1.3, 'לשבת על הספסל', () => { sitNear(s.tag, 3); toast('נחים רגע… המזרקה והאנשים מסביב', 'clock', 2500); return null; }, [KF], s.lv || 0);
    }
    return A;
  }
  function nearestAction(x, z) {
    let best = null, bd = 1e9; const lv = T.walker.st.lv;
    for (const a of T.actions) { if (a.lv !== lv || T.walker.st.ramp) continue; const d = Math.hypot(x - a.x, z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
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
    if (a.menu === 'exit') { exit(); return; }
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
    if (ent) ent.update(d, dt);
    const mode = call('player', 'mode');
    const was = prevMode; prevMode = mode;
    if (d > 60) { if (hintKey) hint(null); return; }
    if (mode === 'foot' && d < DOOR_R) {
      hint({ keys: [KF], text: 'להיכנס לקניון', sub: 'קניון טורבו' });
      if (ctx.input.pressed('action') && was === 'foot') { ctx.input.consume('action'); enter(); }
    } else if (mode === 'drive' && d < CAR_R && Math.abs(p.kmh || 0) < 6) {
      hint({ keys: [KF], text: 'להיכנס לקניון', sub: `הרכב יחכה בחניה · ${KE} — לצאת מהרכב` });
      if (ctx.input.pressed('action')) { ctx.input.consume('action'); enter(); }
    } else if (hintKey) hint(null);
  }
  const who = [];
  function stepIn(dt) {
    const input = ctx.input, W = T.walker;
    if (T.view) T.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    const st = W.st;
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw), st.lv, st.y);
    // דלתות ההזזה: השחקן והאנשים שקרובים
    who.length = 0; who.push(st);
    for (const p of T.people.people) if (p.spot && p.walk) who.push(p);
    T.doors.update(dt, who);
    if (menu) { if (hintKey) hint(null); return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: a.text, sub: '' });
      if (input.pressed('action') || (a.menu === 'exit' && input.pressed('use'))) { input.consume('action'); if (a.menu === 'exit') input.consume('use'); openAction(a); }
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
    if (bag.length && !st.seated) {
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
    enter: () => enter(),
    exit: () => exit(),
    door: () => ({ x: P.doorOut.x, z: P.doorOut.z }),
    plan: () => ({ shops: P.shops.map((s) => ({ id: s.id, name: s.name, x: s.x, front: s.front, side: s.side, counter: s.counter || null, items: s.items.length })), foods: P.foods.map((f) => ({ id: f.id, x: f.x })), OX: P.OX, OZ: P.OZ, G: P.G, yaw: P.yaw }),
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (T && T.view ? T.view.debug() : null),
    viewTestHide: (on) => { if (T && T.view) T.view.testHide(on); return !!(T && T.view); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, y: T.walker.st.y, lv: T.walker.st.lv, yaw: T.walker.st.yaw, seated: T.walker.st.seated } : null),
    walkTo(x, z, yaw, pitch, lv = 0) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw, lv); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
    nearAction: () => { if (!T) return null; const a = nearestAction(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    menu: () => (menu ? { id: menu.action, title: menu.title, options: menu.opts.map((o) => o.label) } : null),
    doors: () => (T ? T.doors.state() : []),
    entranceOpen: () => (ent ? ent.open() : null),
    bag: () => bag.slice(),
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

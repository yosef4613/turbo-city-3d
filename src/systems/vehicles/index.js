// כלי רכב — המערכת המלאה (PLAN.md סעיף 12.5): 19 דגמי כביש + 3 סירות, מודלים בקוד, פיזיקה משלנו (physics.js),
// התנגשויות (collide.js), אפקטים (fx.js), ומגרש ניסוי ב-?test=vehicles (testground.js).
// "רכב אחד, שני נהגים": הרכב לא קורא מקלדת — מי שנוהג (player / traffic / police / missions) כותב setControls.
// דרגות סימולציה: full (השחקן + 8 הקרובים אליו) · simple (קינמטי, רחוקים) · sleep (חונים בלי תנועה). הכול דטרמיניסטי.
//
// ---- החוזה המלא (12.5 + התוספות שנסגרו בסבב 3) ----
// telemetry(vid) → {
//   rpm, gear (‎-1 רוורס, 0 ניוטרל), load 0..1, onGround, airborne, kmh, speed (מ"ש, עם סימן),
//   nitro    — כמות הניטרו שנשארה 0..1 (לא "פועל"!) · nitroOn — הניטרו פועל עכשיו (בוליאני; ללהבה, לקול, לממשק)
//   siren    — הצופר פועל (רק לרכבי חירום) · lights — הפנסים דולקים
//   brake    — עוצמת הבלימה 0..1 · braking — brake > 0.1 · handbrake — בלם יד
//   slip     — עוצמת ההחלקה של הצמיגים 0..1 (המרבית) · slipMs — מהירות ההחלקה במ"ש
//   drift    — זווית ההחלקה של הגוף במעלות (חיובי/שלילי לפי הצד; |drift| > 15 ≈ דריפט)
//   damage 0..1, inWater, ev, kind, tier ('full'|'simple'|'sleep'), redline,
//   pitch, roll — נטיית המרכב במעלות (סבב 4; pitch חיובי = האף למעלה) }
// state(vid) → get(vid) + telemetry(vid) במיזוג (תמונת מצב אחת לממשק/לקול).
// foot: 1 — בלם הרגל (רווח אצל השחקן): בולם ישר לשני הכיוונים, ואף פעם לא נכנס לרוורס
// setControls(vid, {..., keys}) — סבב 4: keys: 1 = הקלט מהמקלדת של השחקן (player כותב אותו): S בעמידה = רוורס (והדוושות
//   מתחלפות), ומודל ההגה של המקלדת (חד באיטי, יציב במהיר). בלי keys — סמנטיקה של נהג מחשב גם ברכב של השחקן:
//   רוורס רק עם reverse: 1, בלם הוא תמיד בלם, וגבול ההגה הקבוע ש-traffic/police מחשבים לפיו.
// doors(vid) → [{role:'driver'|'passenger', x,y,z, heading}] — נקודות העמידה ליד הדלתות בעולם (driver = שמאל).
// openTrunk(vid, {free}) → 0..1 או null — תא המטען נפתח ונשאר פתוח כל עוד השחקן לידו ברגל; closeTrunk(vid, שניות) — נסגר. trunkOf(vid) — המידות (trunk_plan.js).
// setDoor(vid, 'left'|'right'|'rearL'|'rearR'|'trunk', 0..1) → bool — פתיחת דלת (אנימציה בשיידר; false — אין דלת כזאת). מי שפותח — סוגר (0).
// seat(vid, 'driver'|'passenger') → {x,y,z, eye:{x,y,z}} — המושב ונקודת העין במערכת המקומית של object3d(vid)
//   (x ימינה, y למעלה מהקרקע, z אחורה; החרטום ב-‎-len/2).
// setColor(vid, '#rrggbb'|number) — צבע המרכב (המוסך, קניית רכב). setSiren/setLights כמו בחוזה.
// חזותי: להבת ניטרו (2 חרוטים אדיטיביים לכל פליטה, צבע HDR ל-bloom) מוצגת כש-nitroOn — קריאת ציור אחת, רק בזמן הניטרו.
import { inLiveStack, STACK_POLY } from '../port/plan.js';
import * as THREE from 'three';
import { tractorWheel, EXHAUST } from './mesh_tractor.js';
import { tukSeats } from './looks_a_tuk.js';
import { ownPaint, TYPES, mkInfo, cabSeatD, resolveType, baseOf, PRIVATE, SERVICE, BOATS, FISHING_BOATS, BIKES, catOf } from './specs.js';
import { buildCar, buildWheel, buildGlow, LG, setL1Job } from './mesh_car.js';
import { offload } from '../../core/interior_offload.js';
import { takePrebuilt } from '../../core/prebuild.js';
import { buildBoat } from './mesh_boat.js';
import { lookOf, LOOK } from './geo.js';
import { deser } from './geo_unpack.js';
import { carPhoto } from './photo.js';
import { trunkLimit } from './trunk_plan.js';
import { paintMaterial, glassMaterial, detailMaterial, lightMaterial, glowMaterial, flameMaterial, fallbackEnv, setEnv, sharedEnvIntensity, MAX_DENTS, setVehicleQuality, tuneLook, bindDoors, moveDoors, DOOR_MAX, DOOR_MAX_R } from './materials.js';
import { tuneOf, styled, fitsOf } from './tune.js';
import { createLiftShow } from './lift_show.js';
import { derive, initDyn, place, stepFull, stepSimple, headingOfQ, waves } from './physics.js';
import { createStatic, collideStatic, collidePair, railPoly, boxHits } from './collide.js';
import { createGround } from './ground.js';
import { edgeAt, EDGE } from '../../shared/world_edge.js';
import { createTestGround } from './testground.js';
import { createFx } from './fx.js';
import { createCockpit, cabinEye } from './cockpit.js';
import { flightView as FV } from '../../shared/flight_view.js';
import { createAir } from './air/index.js'; // r5-fly: מסוק ומטוס קל — kind 'air' (החוזה: api.air)

// keys — ההגה מגיע ממקשים (השחקן): הפיזיקה משתמשת במודל ההגה של המקלדת (physics.js). בלי keys — העקומה הקבועה
// שנהגים אוטומטיים (traffic, police, missions, תסריטים) מחשבים לפיה.
import { GARAGE_RIMS } from './mesh_wheel.js';
import { placeList, STICKERS, STICKER_CATS, drawSticker, stickerAspect, byId as stickerById } from './stickers.js';
const _rc = new THREE.Color();
const ZERO = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0, keys: 0, foot: 0 };
const FULL_N = 8;
const FULL_R = 320;
// קצב נמוך (r8-bikes, אותו עיקרון כמו בנמל): רכב תנועה רגיל שמעל SLOW.R מ' מהשחקן, או מחוץ לתמונה ומעל SLOW.RB — מחושב 10 פעמים בשנייה
// בפיזיקה הפשוטה. הצעד הגס (SLOW.N צעדים) מחושב מראש, ובצעדים הבאים הרכב זז בקו ישר מהמקום הקודם אל החדש, אז אין קפיצה. מי רגיל —
// התנועה אומרת (api.easy, לשנייה וחצי). ניידות, רכבי משימה, גרר ומי שנפגע עכשיו — אף פעם לא
const SLOW = { N: 6, R: 90, RB: 45, hyst: 8 };
const LOD_FAR = 70;
const DRAW_MAX = 900;
// איכות נמוכה (סבב 3, מהירות שלב 2 — HD 620: החוט הראשי הוא הצוואר): פחות רכבים בפיזיקה המלאה, רכבים פשוטים
// רחוקים מתעדכנים בחצי מהצעדים (בצעד שבין לבין — המשך בקו ישר לפי המהירות, בלי שאילתות קרקע ובלי התנגשויות),
// וטווח ציור קצר יותר (הערפל והגודל על המסך מסתירים)
const LOW = { fullN: 4, fullR: 200, halfR: 140, drawMax: 560 };
const KMH = 3.6;
const r3 = (x) => Math.round(x * 1000) / 1000;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(1, 1, 1), _cam = new THREE.Vector3();
const _qL = new THREE.Quaternion(), Z_AX = new THREE.Vector3(0, 0, 1), X_AX = new THREE.Vector3(1, 0, 0);
const LEAN_SIGN = -1;
const _pm = new THREE.Matrix4(), _frus = new THREE.Frustum(), _sph = new THREE.Sphere();
// הרכב בתוך חרוט הראייה? (כדור סביבו, עם שוליים — הצל של הגלגלים נופל גם קצת מחוץ לתמונה)
function inView(p, info) {
  _sph.center.set(p.x, p.y + info.h * 0.5, p.z);
  _sph.radius = info.len * 0.5 + 2.5;
  return _frus.intersectsSphere(_sph);
}

const ZEEV = '#2f6fb0';
export default function create() {
  let ctx = null;
  let nextId = 1;
  const list = new Map();
  // סבב 4 (הקצאות): אותם רכבים ובאותו סדר, במערך — ללולאות החמות (איטרטור של Map מקצה אובייקט לכל רכב בכל מעבר, ~10
  // מעברים בצעד). סמנטיקה כמו של Map גם כשרכב נוסף/נמחק באמצע לולאה: נוסף — בסוף, נמחק — null (מדלגים); הדחיסה — בתחילת update
  const VL = [];
  let vlHoles = false;
  function packVL() {
    if (!vlHoles) return;
    let n = 0;
    for (let i = 0; i < VL.length; i++) if (VL[i]) VL[n++] = VL[i];
    VL.length = n; vlHoles = false;
  }
  const root = new THREE.Group();
  root.name = 'vehicles';
  const geoCache = new Map();
  const wheelCache = new Map();
  let env = null;
  let ground = null;
  let tg = null;
  const statics = createStatic();
  const fx = createFx();
  root.add(fx.root);
  let simT = 0;
  let realT = 0;
  const perf = { n: 0, ring: new Float64Array(240) };
  // זמן העדכון: חציון ואחוזון 90 של 240 הצעדים האחרונים (עמיד לקפיצות של המחשב)
  function perfStats() {
    const k = Math.min(perf.n, perf.ring.length);
    const a = Array.from(perf.ring.subarray(0, k)).sort((x, y) => x - y);
    const q = (f) => (k ? a[Math.min(k - 1, Math.floor(k * f))] : 0);
    return { ms: Math.round(q(0.5) * 1000) / 1000, p90: Math.round(q(0.9) * 1000) / 1000, max: Math.round((k ? a[k - 1] : 0) * 1000) / 1000 };
  }
  let spot = null, spotTarget = null, loan = null;
  const boxCache = new Map();
  let colorRng = null;
  const reAdd = (e) => { if (e.id === 'render') { const R = ctx.api('render'); R.add(root); env = null; } };

  // ---------- גאומטריה ----------
  const wheelStyle = (info) => info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy');
  const wheelKey = (info, lod) => `${info.r.toFixed(3)}:${info.tw}:${wheelStyle(info)}:${lod ? 1 : 0}`;
  // r5-careers: חישוקים שהותקנו במוסך — גאומטריה לפי הרכב ולא לפי הדגם (מאותו מטמון; עד אז — של הדגם)
  function wheelsOf(v, G, far) {
    if (!v.rim || !G.wheelGeo || (v.custom && v.custom.st && v.custom.st.rim)) return G.wheelGeo; // חישוק ממסך השדרוגים (tune.js) קודם לזה שנקנה בלשונית של גרסה 3
    const k = `${v.info.r.toFixed(3)}:${v.info.tw}:${v.rim}:${far ? 1 : 0}`;
    if (!wheelCache.has(k)) wheelCache.set(k, buildWheel(v.info.r, v.info.tw, v.rim, far));
    return wheelCache.get(k);
  }
  const canStyle = (info) => info.kind === 'car' && !info.form && !info.livery && !info.cabOnly;
  // גג בצבע אחר: uRoof — הצבע, ו-w הגובה שממנו ומעלה הוא "גג" (0 — כבוי)
  function roofOn(v) {
    if (!v.vis) return;
    const u = v.vis.paint.userData.U.uRoof.value;
    const st = v.custom && v.custom.st; if (st && (st.roof === 'black' || st.roofC)) { if (!st.roofC) u.w = 0; return; } // מסך השדרוגים קובע (materials.js · tuneLook)
    if (!v.roof) { u.w = 0; return; }
    _rc.set(v.roof); u.set(_rc.r, _rc.g, _rc.b, v.info.h * 0.87);
  }
  function geomsFor(type, lod) {
    type = baseOf(type); // סירה במידות אחרות — אותה גאומטריה (makeVisual מותח)
    const key = type + (lod ? ':far' : '');
    if (geoCache.has(key)) return geoCache.get(key);
    const info = mkInfo(type);
    const g = info.kind === 'boat' ? (lod ? geomsFor(type, false) : buildBoat(info)) : buildCar(info, lod);
    if (!g.glowGeo) g.glowGeo = buildGlow(g.glows, info);
    if (info.kind !== 'boat') {
      const wk = wheelKey(info, lod);
      if (!wheelCache.has(wk)) wheelCache.set(wk, buildWheel(info.r, info.tw, wheelStyle(info), lod));
      g.wheelGeo = wheelCache.get(wk);
    }
    shareGeo(info, lod, g);
    if (geoW) { geoW.built++; (geoW.syncKeys || (geoW.syncKeys = [])).push(key); }
    geoCache.set(key, g);
    return g;
  }

  // r6-cpu: בניית כל הדגמים ברקע (geo_worker.js) מיד בעלייה — כדי שהופעה ראשונה של דגם בתנועה לא תתקע את הפריים
  // (buildCar: ‏40–100 מ"ש לדגם). דגם שנדרש לפני שהגיע מה-Worker — נבנה כמו קודם, מיד; מה שמגיע אחר כך לא מחליף אותו.
  let geoW = null;
  const GEO_IDLE = 3000;
  function startGeoWorker(order) {
    if (typeof Worker === 'undefined') return;
    // נסגר אחרי GEO_IDLE בלי עבודה ונפתח שוב בבקשה הבאה: המטמון שלו החזיק ~115 מ"ב לכל אורך המשחק (tests/perf/memsum.mjs)
    const open = () => {
      const w = new Worker(new URL('./geo_worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => {
        if (!geoW || geoW.w !== w) return;
        geoW.inflight--;
        const d = e.data || {};
        if (d.key) { customAsked.delete(d.key); try { if (d.ok && d.G) adoptCustom(d); else customBad.add(d.key); } catch { customBad.add(d.key); } } // r5-boats
        else if (d.ok && d.G) { try { adoptGeo(d.type, d.lod, d.G); geoW.got++; } catch { geoW.failed++; } } else geoW.failed++;
        geoW.pump();
      };
      w.onerror = () => { if (geoW && geoW.w === w) { geoW.failed++; geoW.queue.length = 0; geoW.inflight = 0; geoW.dead = true; try { w.terminate(); } catch { /* */ } } };
      return w;
    };
    let w0;
    try { w0 = open(); } catch { return; }
    geoW = { w: w0, queue: [], inflight: 0, got: 0, built: 0, failed: 0, asked: new Set(), pump: null, idle: 0, opened: 1 };
    // r3-car-types: 51 דגמים — הגאומטריה הקרובה של כולם יחד ~78 מ"ב. מראש: הרחוקה של כל דגמי הכביש, והקרובה רק לנפוצים
    // (order.near) ולסירות; השאר — לפי דרישה (nearReady), ועד שמגיעה מה-Worker הרכב מוצג ברמה הרחוקה.
    // בלי כפילויות: כינוי (van → minivan) היה מכניס את אותו דגם פעמיים, והשני נכשל ב-postMessage (המטמון של buildCar
    // ב-Worker מחזיר את אותם מערכים שכבר הועברו)
    const queued = new Set();
    const add = (t, lod) => {
      const info = mkInfo(t);
      // סירה — רק הרמה הקרובה (הרחוקה של סירה היא אותה גאומטריה, geomsFor)
      if (!info || (info.kind === 'boat' && lod) || queued.has(info.id + lod)) return;
      queued.add(info.id + lod);
      if (!lod) geoW.asked.add(info.id);
      geoW.queue.push({ type: info.id, lod });
    };
    for (const t of order) add(t, true);
    for (const t of order.near || order) add(t, false);
    for (const t of order) if (mkInfo(t) && mkInfo(t).kind === 'boat' && !mkInfo(t).shop) add(t, false); // הדגמים של החנות (r5-boats) — כשמתקרבים אליהם (boatGeo)
    const pump = geoW.pump = () => {
      if (!geoW) return;
      clearTimeout(geoW.idle);
      if (!geoW.w && geoW.queue.length) { try { geoW.w = open(); geoW.opened++; } catch { geoW.dead = true; geoW.queue.length = 0; return; } }
      while (geoW && geoW.inflight < 2 && geoW.queue.length) {
        const q = geoW.queue.shift();
        if (q.custom ? customCache.has(q.key) : geoCache.has(q.type + (q.lod ? ':far' : ''))) continue;
        geoW.inflight++;
        const qi = mkInfo(q.type);
        geoW.w.postMessage({ type: q.type, lod: q.lod, custom: q.custom || null, key: q.key || null, style: qi.kind === 'boat' ? null : wheelStyle(qi) });
      }
      if (!geoW.inflight && !geoW.queue.length) {
        geoW.done = true;
        geoW.idle = setTimeout(() => { if (geoW && geoW.w && !geoW.inflight && !geoW.queue.length) { geoW.w.terminate(); geoW.w = null; } }, GEO_IDLE);
      }
    };
    pump();
  }
  // הגאומטריה הקרובה של הדגם מוכנה? אם לא ויש Worker — מבקשים אותה (בראש התור) ומחזירים false (בינתיים — הרחוקה).
  // בלי Worker (או אחרי תקלה בו) — true: נבנית מיד בחוט הראשי, כמו קודם
  function nearReady(type) {
    type = baseOf(type);
    if (geoCache.has(type)) return true;
    if (!geoW || geoW.dead) return true;
    if (!geoW.asked.has(type)) { geoW.asked.add(type); geoW.queue.unshift({ type, lod: false }); geoW.done = false; geoW.pump(); }
    return false;
  }
  // r4-stall-drive: גם הרכב של השחקן מחכה ל-Worker (עד אז — הרמה הרחוקה, כמה עשיריות שנייה): בנייה מיידית בחוט הראשי
  // היא 40–100 מ"ש, פי 4 במחשב חלש — קיפאון בכל פעם שעבודה או משימה נותנת רכב חדש. בבדיקה רגילה — מיד, כמו קודם
  const nearNow = (v) => (v.driver === 'player' && (ctx.sync ?? ctx.test)) || nearReady(v.type);
  function adoptGeo(type, lod, D) {
    const key = type + (lod ? ':far' : '');
    if (D.look && !LOOK.has(type)) LOOK.set(type, D.look); else if (D.look && D.look.places && !LOOK.get(type).places) LOOK.get(type).places = D.look.places;
    if (!lod && D.look && D.look.places) for (const v of list.values()) if (v.vis && baseOf(v.type) === type && v.custom && v.custom.st && v.custom.st.stk) tuneVis(v); // המקומות של המדבקות הגיעו
    if (geoCache.has(key)) return; // כבר נבנה כאן (נדרש לפני שהגיע)
    const info = mkInfo(type);
    const glows = D.glows;
    if (D.glowsMore) glows.ex = D.glowsMore;
    const g = {
      shell: deser(D.shell), glass: deser(D.glass), detail: deser(D.detail), lights: deser(D.lights), glows, wheels: D.wheels,
      sail: D.sail ? { geo: deser(D.sail.geo), pivot: D.sail.pivot } : null, S: null, door: D.door, hinge: D.hinge, flame: deser(D.flame), glowGeo: deser(D.glowGeo),
    };
    if (info.kind !== 'boat') {
      const wk = wheelKey(info, lod);
      if (!wheelCache.has(wk)) wheelCache.set(wk, deser(D.wheelGeo));
      g.wheelGeo = wheelCache.get(wk);
    }
    shareGeo(info, lod, g);
    geoCache.set(key, g);
  }
  // דגם בעיטוף אחר (turbo_*, carrier_empty — info.base): החלקים שזהים לדגם הבסיס (פרטים, זכוכית, ולפעמים הפנסים) — אותה גאומטריה
  // בזיכרון ובכרטיס. הזיהוי: אותו מספר קודקודים ואותו כדור תוחם
  const kinGeo = new Map();
  function shareGeo(info, lod, g) {
    if (info.kind === 'boat') return;
    const fam = (info.base || info.id) + (lod ? ':far' : '');
    for (const p of ['detail', 'glass', 'lights']) {
      const a = g[p]; if (!a || !a.attributes.position || !a.boundingSphere) continue;
      const k = `${fam}:${p}:${a.attributes.position.count}:${a.boundingSphere.radius.toFixed(5)}:${a.boundingSphere.center.z.toFixed(5)}`, b = kinGeo.get(k);
      if (!b) kinGeo.set(k, a); else if (b !== a) { g[p] = b; a.dispose(); }
    }
  }

  function envMap() {
    if (env) return env;
    const R = ctx.api('render');
    env = (R && R.envMap()) || fallbackEnv(R && R.renderer());
    setEnv(env);
    return env;
  }

  // ---------- r5-boats: סירה קשורה, וסירה עם צבע פס ושדרוגים ----------
  const MOOR_FAR2 = 160 * 160;
  const customOf = (c) => {
    if (!c) return null;
    const u = c.up || {}, up = { engine: u.engine | 0, tank: u.tank | 0, fishing: u.fishing | 0, elec: u.elec | 0, design: u.design | 0 };
    return { stripe: c.stripe || null, gel: c.gel || null, up, key: `${c.gel ? c.gel + '/' : ''}${c.stripe || ''}:${up.engine}${up.tank}${up.fishing}${up.elec}${up.design}` };
  };
  // כמו מהמפעל (פס וציוד) — הגאומטריה המשותפת של הדגם, שנבנתה ב-Worker
  const FACTORY = (info) => `${info.b.lv.stripe}:00${info.fish0 | 0}00`;
  // r8-tuning: רכב כביש עם שדרוגים מהמוסך — v.custom = { st, gkey, key } (tune.js). gkey ריק: רק צבע (עטיפה, חלונות, לוחית), בגאומטריה של המפעל
  const TUNE_FAR = 130; // עד כאן רכב עם חלקים נשאר בגאומטריה שלו (הרחוקה של הדגם — בלי החלקים)
  const geoKey = (v) => baseOf(v.type) + '|' + (v.custom.st ? v.custom.gkey : v.custom.key);
  const customCache = new Map(); // הגאומטריה של הסירות והרכבים של השחקן (עד 12 — אחר כך נזרקת הישנה שאין לה רכב)
  function buildTuned(info, st) {
    const q = styled(info, st), g = { ...buildCar(q, false) };
    g.glowGeo = buildGlow(g.glows, q); g.wheelGeo = buildWheel(info.r, info.tw, wheelStyle(q), false);
    return g;
  }
  function customGeo(v) {
    const key = geoKey(v);
    let g = customCache.get(key);
    if (g) return g;
    if (v.custom.st) return keepCustom(key, buildTuned(v.info, v.custom.st), v.info);
    return keepCustom(key, buildBoat(v.info.sc ? mkInfo(baseOf(v.type)) : v.info, v.custom), v.info);
  }
  function keepCustom(key, g, info) {
    if (!g.glowGeo) g.glowGeo = buildGlow(g.glows, info);
    if (customCache.size >= 12) for (const [k, o] of customCache) {
      if ([...list.values()].some((q) => q.custom && geoKey(q) === k)) continue;
      for (const m of [o.shell, o.glass, o.detail, o.lights, o.glowGeo, o.wheelGeo, o.flame, o.sail && o.sail.geo]) if (m) m.dispose();
      customCache.delete(k); break;
    }
    customCache.set(key, g);
    return g;
  }
  // סירה עם שדרוגים נבנית ב-Worker (40–55 מ"ש בחוט הראשי = תקיעה): עד שהיא מגיעה רואים את מה שהיה, ואז מתחלפת
  const customAsked = new Set(), customBad = new Set();
  function customReady(info, c) {
    const id = baseOf(info.id), key = id + '|' + (c.st ? c.gkey : c.key);
    if (customCache.has(key) || ctx.sync || !geoW || geoW.dead || customBad.has(key)) return true;
    if (!customAsked.has(key)) { customAsked.add(key); geoW.queue.unshift({ type: id, lod: false, key, custom: c.st || { stripe: c.stripe, gel: c.gel, up: c.up } }); geoW.done = false; geoW.pump(); }
    return false;
  }
  function adoptCustom(d) {
    if (d.G.look && d.G.look.places) { const lk = LOOK.get(baseOf(d.type)); if (!lk) LOOK.set(baseOf(d.type), d.G.look); else if (!lk.places) lk.places = d.G.look.places; }
    const D = d.G, glows = D.glows; if (D.glowsMore) glows.ex = D.glowsMore;
    if (!customCache.has(d.key)) keepCustom(d.key, { shell: deser(D.shell), glass: deser(D.glass), detail: deser(D.detail), lights: deser(D.lights), glows, wheels: D.wheels, glowGeo: deser(D.glowGeo), door: D.door, hinge: D.hinge, flame: deser(D.flame), wheelGeo: deser(D.wheelGeo), sail: D.sail ? { geo: deser(D.sail.geo), pivot: D.sail.pivot } : null }, mkInfo(d.type));
    for (const v of list.values()) if (v.custom && v.vis && geoKey(v) === d.key) { if (v.custom.st) { swapGeo(v); if (v.custom.st.stk) tuneVis(v); } else redraw(v); }
  }
  const redraw = (v) => { disposeVisual(v); makeVisual(v); applyFrame(v, 1); };
  const plain = (v) => !v.custom || (v.custom.st ? !v.custom.gkey : v.custom.key === FACTORY(v.info));
  // הגאומטריה של רכב כביש ברמה הזאת: עם החלקים אם הגיעו מה-Worker, אחרת — של המפעל
  const carGeo = (v, far) => (!far && !plain(v) && customReady(v.info, v.custom) ? customGeo(v) : geomsFor(v.type, far));
  // החלפה במקום, בלי לבנות את הרכב מחדש (כמו מעבר בין רמות הפירוט)
  function swapGeo(v) {
    const vis = v.vis; if (!vis || vis.lod) return;
    const G = carGeo(v, false);
    vis.shell.geometry = G.shell; vis.glass.geometry = G.glass; vis.lights.geometry = G.lights; vis.detail.geometry = G.detail; vis.glow.geometry = G.glowGeo;
    if (vis.wheels) vis.wheels.geometry = wheelsOf(v, G, false);
    if (vis.flame && G.flame) vis.flame.geometry = G.flame;
  }
  function tuneVis(v) {
    const vis = v.vis, st = v.custom && v.custom.st;
    tuneLook(st || null, baseOf(v.type), { paint: vis.paint, glass: vis.glassM, lights: vis.lightM });
    roofOn(v);
    vis.paint.userData.type = plain(v) ? baseOf(v.type) : null; // look.js: רמת הביניים היא של המפעל, בלי החלקים
  }
  // סירה קשורה: בלי פיזיקה — עולה, יורדת ומתנודדת על אותו גל שמצויר (waves + render.waveAt). קטנה מתנודדת יותר
  // bobAt — הגובה, העלרוד והגלגול של סירה שעוגנת בנקודה (גם ל-boats/fleet.js: אותה תנועה בדיוק לתמונה ולרכב)
  function bobAt(x, z, heading, L, B, ph, out) {
    const H = (a, b) => waves(a, b, simT) + (E.swell ? E.swell(a, b) : 0);
    const s = Math.sin(heading), c = Math.cos(heading), l = L * 0.35, w = B * 0.4, k = Math.min(1.6, 5 / L);
    const yb = H(x + s * l, z - c * l), ys = H(x - s * l, z + c * l), yr = H(x + c * w, z + s * w), yl = H(x - c * w, z - s * w);
    out.y = (yb + ys + yr + yl) / 4;
    out.pitch = Math.atan2(yb - ys, 2 * l) * 0.9 + Math.sin(simT * 0.67 + ph * 2.3) * 0.012 * k;
    out.roll = Math.atan2(yl - yr, 2 * w) * 0.6 + Math.sin(simT * 0.83 + ph) * 0.022 * k;
    return out;
  }
  const _bob = { y: 0, pitch: 0, roll: 0 };
  function stepMoor(v) {
    const m = v.moor, b = v.info.b;
    if (v._d2 > MOOR_FAR2) { v.p.x = m.x; v.p.z = m.z; v.heading = m.heading; return; } // רחוק — רק המקום, בלי התנודה
    const q = bobAt(m.x, m.z, m.heading, b.L, b.B, m.ph, _bob);
    v.q.setFromAxisAngle(_yAx, -m.heading).multiply(_mq.setFromAxisAngle(_xAx, q.pitch)).multiply(_mq.setFromAxisAngle(_zAx, q.roll));
    // הראשית של המודל — על קו המים (כמו originOf: ההיסט של מרכז המסה)
    _w.set(0, v.ph.comY, v.ph.comZ).applyQuaternion(v.q);
    v.p.set(m.x + _w.x, q.y * (m.lift ? Math.max(0, 1 - m.lift) : 1) + m.lift + _w.y, m.z + _w.z);
    v.vel.set(0, 0, 0); v.w.set(0, 0, 0); v.speed = 0; v.heading = m.heading; v.onGround = true;
  }
  const _yAx = new THREE.Vector3(0, 1, 0), _xAx = new THREE.Vector3(1, 0, 0), _zAx = new THREE.Vector3(0, 0, 1), _mq = new THREE.Quaternion();

  function makeVisual(v) {
    const info = v.info;
    if (info.kind === 'air') { air.makeVisual(v); return; }
    const near0 = info.kind === 'boat' || nearNow(v);
    const G = info.kind !== 'boat' ? carGeo(v, !near0) : !plain(v) && customReady(info, v.custom) ? customGeo(v) : geomsFor(v.type, !near0);
    const grp = new THREE.Group();
    grp.rotation.order = 'YXZ';
    grp.name = 'vehicle-' + v.id;
    const e = envMap();
    const paint = paintMaterial(v.color, e, baseOf(v.type));
    const lightM = lightMaterial(e, v.plate || v.id);
    const glowM = glowMaterial(lightM.userData.U);
    const shell = new THREE.Mesh(G.shell, paint);
    const glass = new THREE.Mesh(G.glass, glassMaterial(e, baseOf(v.type)));
    // (r6-bikes) אופניים: חומר פרטים משלו עם זווית הדוושות
    const crank = info.id === 'bicycle' ? { value: new THREE.Vector4(v.crank || 0, info.r - 0.05, info.zR - 0.43, 1) } : null;
    const detail = new THREE.Mesh(G.detail, detailMaterial(e, crank));
    const lights = new THREE.Mesh(G.lights, lightM);
    const glow = new THREE.Mesh(G.glowGeo, glowM);
    glow.renderOrder = 4;
    shell.castShadow = glass.castShadow = detail.castShadow = true;
    shell.receiveShadow = detail.receiveShadow = true;
    grp.add(shell, glass, detail, lights, glow);
    let sail = null; // מפרש ומנור על ציר התורן — מסתובבים לפי הרוח (r5-boats)
    if (G.sail) { sail = new THREE.Mesh(G.sail.geo, detailMaterial(e)); sail.position.set(...G.sail.pivot); sail.castShadow = sail.receiveShadow = true; grp.add(sail); }
    let wheels = null;
    if (G.wheelGeo && info.id !== 'horse') {
      wheels = new THREE.InstancedMesh(wheelsOf(v, G, !near0), detailMaterial(e), info.tandem ? 6 : 4); // סרן אחורי כפול: 6 גלגלים, הפיזיקה — 4
      wheels.castShadow = true;
      wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // צבע מופע לבן מראש: render/variants.js מוסיף אותו גם ככה, אבל כשזה קורה באמצע הציור הראשון three כבר דילג על העלאת
      // המאגר, שומר VAO בלעדיו — והגלגלים נשארים שחורים לתמיד (כל רכב שנולד באמצע המשחק)
      wheels.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(info.tandem ? 18 : 12).fill(1), 3);
      // r6-cpu: גלגלים עם חיתוך לפי חרוט הראייה (גם במעבר הצל) — כדור קבוע סביב הרכב (במערכת המקומית של הקבוצה),
      // כי מטריצות המופעים זזות כל פריים ו-computeBoundingSphere מחושב רק פעם אחת
      wheels.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, info.r, 0), Math.hypot(info.len / 2, info.w / 2) + info.r + 0.3);
      wheels.frustumCulled = true;
      if (info.form === 'bike' || info.form === 'tuk') wheels.count = info.form === 'tuk' ? 3 : 2; // דו־גלגלי: שני גלגלים על הציר (הפיזיקה — 4 במסלול רחב)
      grp.add(wheels);
    }
    // להבת ניטרו (קריאת ציור אחת, רק כשהניטרו פועל)
    let flame = null;
    if (G.flame) {
      flame = new THREE.Mesh(G.flame, flameMaterial());
      flame.visible = false;
      flame.renderOrder = 5;
      flame.frustumCulled = false;
      grp.add(flame);
    }
    const glassM = glass.material;
    bindDoors(G.hinge, paint, glassM, lightM);
    v.vis = { grp, shell, glass, detail, lights, glow, wheels, flame, paint, lightM, glowM, glassM, crank, lod: !near0, dents: [], burnt: false, _acc: 0.5 };
    if (!near0) detail.visible = false;
    if (v.roof) roofOn(v);
    if (v.doors) moveDoors(paint, detail, v.doors);
    v.vis._acc = 0;
    // r6-cpu: החלקים יושבים בראשית של הקבוצה ולא זזים בתוכה — בלי חישוב מטריצה מקומית בכל פריים (updateMatrixWorld
    // עדיין מכפיל אותם במטריצה של הקבוצה)
    for (const ch of grp.children) { ch.updateMatrix(); ch.matrixAutoUpdate = false; }
    v.vis.sail = sail;
    if (info.sc) grp.scale.set(info.sc[0], info.sc[1], info.sc[2]); // r6-moored: sizedBoat
    if (v.custom && v.custom.st) tuneVis(v);
    root.add(grp);
  }

  function disposeVisual(v) {
    if (!v.vis) return;
    if (v.info.kind === 'air') { air.disposeVisual(v); return; }
    if (v.driver === 'player') cockpit.off();
    root.remove(v.vis.grp);
    if (v.doors) moveDoors(v.vis.paint, v.vis.detail, {}); // מחזיר את החומר למאגר
    if (v.vis.crank) v.vis.detail.material.dispose();
    v.vis.paint.dispose(); v.vis.lightM.dispose(); v.vis.glowM.dispose(); v.vis.glassM.dispose();
    if (v.vis.wheels) v.vis.wheels.dispose();
    v.vis = null;
  }

  // ---------- סביבה לפיזיקה ----------
  const E = {
    get ground() { return ground; },
    get t() { return simT; },
    sea: 0, // בלימה נוספת של הים הגבוה (setWave) — בלי תלות בגל המצויר
    wind: null, // {x, z, k} — הרוח (render.wind), למפרשית
    swell: null, // (x, z) → גובה גל־העל (render.waveAt), או null כשאין גל — נקבע פעם אחת בצעד (update)
    emit: (type, p) => { if (!warming) ctx.emit(type, p); },
    hit(v, kind, otherVid, dv, x, z, dir) {
      if (warming) return;
      if (v.sleep) wake(v);
      if (dv > 3 && (simT - (v.lastHitT || -9) > 0.25 || dv > (v.lastHitDv || 0) + 4)) {
        const p = { vid: v.id, other: kind, impulse: Math.round(dv * 10) / 10, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
        if (otherVid) p.otherVid = otherVid;
        ctx.emit('vehicle:collision', p);
        v.lastHitT = simT; v.lastHitDv = dv;
      }
      if (dv > 4.5) {
        // סבב 4 (משוב הבעלים: "התחיל לצאת עשן שחור ואש, ואין לי איך להמשיך"): נזק רק מעל ~22 קמ"ש מכה, ומתון יותר —
        // נגיחה ב-70 קמ"ש ≈ 0.12 (היה 0.20), ב-36 קמ"ש ≈ 0.02 (היה 0.06). עשן רק אחרי כמה מכות חזקות, אש — רק כשהרכב הושבת.
        // (המקדם 260 → 340: מאז שהמכה הישרה לא "מתבזבזת" על סיבוב הרכב, dv גדול יותר — אותו נזק כמו שהבעלים אישר)
        if (dv > 6) damage(v, (Math.pow(dv - 6, 1.3) / 340) * (v.ph.m > 3000 ? 0.45 : 1));
        if (dir) addDent(v, x, z, dir, dv);
      }
    },
    damage: (v, a) => { if (!warming) damage(v, a); },
  };
  let warming = false, warmMs = 0;
  // r5-fly: כלי הטיס — המארח נותן להם את הרשימה, הנזק והאירועים של הרכבים
  const air = createAir({
    get ctx() { return ctx; }, list, VL, root, spawn: (t, p, o) => spawn(t, p, o), despawn: (id) => despawn(id), wake: (v) => wake(v), damage: (v, a) => damage(v, a), repair: (id) => api.repair(id),
    lift: (v, x, z) => roadLift(v, x, z),
    emitHit(v, dv, x, z) {
      if (dv < 3 || simT - (v.lastHitT || -9) < 0.25) return;
      ctx.emit('vehicle:collision', { vid: v.id, other: 'building', impulse: Math.round(dv * 10) / 10, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
      v.lastHitT = simT; v.lastHitDv = dv;
    },
  });

  function damage(v, amt) {
    if (amt <= 0 || v.destroyed || v.ph.horse) return; // אף חיה לא נפגעת
    amt *= v.damageMul != null ? v.damageMul : 1; // setDamageMul (משימות: 0.3 בהדרכה)
    if (amt <= 0) return;
    const before = v.damage;
    v.damage = Math.min(1, v.damage + amt);
    if (Math.floor(before * 20) !== Math.floor(v.damage * 20) || v.damage >= 1) ctx.emit('vehicle:damaged', { vid: v.id, damage: Math.round(v.damage * 100) / 100 });
    if (v.damage >= 1 && !v.destroyed) {
      v.destroyed = true;
      ctx.emit('vehicle:destroyed', { vid: v.id });
    }
  }

  function addDent(v, x, z, dir, dv) {
    // נקודת המכה במערכת המקומית של המודל (הראשית — על הקרקע במרכז)
    const o = originOf(v, _v);
    _q.copy(v.q).invert();
    const lp = _w.set(x - o.x, 0, z - o.z).applyQuaternion(_q);
    const ld = new THREE.Vector3(-dir.x, 0, -dir.z).applyQuaternion(_q).normalize();
    lp.y = v.info.kind === 'car' ? Math.min(v.info.h * 0.55, (v.info.d.nose + v.info.d.gc) * 0.6) : 0.9;
    // מכה עמוקה יותר באותו מקום, או מכה חדשה
    const depth = Math.min(0.16, dv * 0.0055);
    const rad = Math.min(1.1, 0.45 + dv * 0.02);
    const ds = v.dents;
    let best = null;
    for (const d of ds) if (d.p.distanceTo(lp) < 0.45) best = d;
    if (best) { best.depth = Math.min(0.2, best.depth + depth * 0.6); best.rad = Math.max(best.rad, rad); }
    else {
      if (ds.length >= MAX_DENTS) { ds.sort((a, b) => b.depth - a.depth); ds.pop(); }
      ds.push({ p: lp.clone(), d: ld, depth, rad });
    }
    syncDents(v);
  }
  function syncDents(v) {
    if (!v.vis || v.vis.air) return;
    const U = v.vis.paint.userData.U;
    for (let i = 0; i < MAX_DENTS; i++) {
      const d = v.dents[i];
      if (d) { U.uDentP.value[i].set(d.p.x, d.p.y, d.p.z, d.depth); U.uDentD.value[i].set(d.d.x, d.d.y, d.d.z, d.rad); }
      else { U.uDentP.value[i].set(0, 0, 0, 0); U.uDentD.value[i].set(0, 0, 0, 0); }
    }
  }

  function originOf(v, out, p = v.p, q = v.q) {
    return out.set(0, -v.ph.comY, -v.ph.comZ).applyQuaternion(q).add(p);
  }

  function wake(v) {
    if (!v.sleep || v.moor) return;
    v.sleep = false;
    v.still = 0;
  }

  // ---------- הרשמה ----------
  const pub = (v) => pubInto(v, {});
  // r6-cpu: אותה רשומה כמו get, לתוך אובייקט של הקורא (בלי הקצאה) — getInto(vid, out)
  function pubInto(v, out) {
    const o = originOf(v, _v);
    out.id = v.id; out.type = v.type; out.x = o.x; out.y = o.y; out.z = o.z; out.heading = v.heading; out.speed = v.speed;
    out.kmh = Math.round(Math.abs(v.speed) * KMH); out.driver = v.driver; out.damage = Math.round(v.damage * 1000) / 1000;
    return out;
  }

  function colorHex(c) {
    if (c == null) return null;
    if (typeof c === 'number') return '#' + c.toString(16).padStart(6, '0');
    return String(c);
  }

  // הרשומה של רכב — תמיד מכאן (צורה אחת ב-V8), גם לרכבי החימום (warmJit)
  function record(id, type, info, driver, color, livery, plate, hd) {
    const v = {
      id, type, info, driver, color, livery, plate,
      controls: { ...ZERO }, damage: 0, destroyed: false, dents: [], upg: { engine: 0, brakes: 0, grip: 0, nitro: 0 },
      sleep: false, still: 0, knockT: 0, tier: 'full', forced: null, siren: false, sirenQuiet: false, lightsMode: null, heading: 0, speed: 0,
      // r6-cpu: כל השדות שנוספו בדרך (בסדר שונה לכל רכב → עשרות "צורות" ב-V8, גישה מגה־מורפית, deopt של stepFull
      // וקופסה לכל מספר — ~30 ק"ב לצעד) — מראש, באותו סדר, ועם ערך מספרי לשדות המספריים
      moor: null, custom: null, // r5-boats: סירה קשורה (moor) · צבע פס ושדרוגים של סירה (setCustom)
      ph: null, vis: null, rig: null, gnd: null, _gi: null, _bp: null, _outline: null, _seen: null, _sx: null, _sxRes: null, hold: null, locked: false, work: false, cap: 0.5,
      towing: null, towedBy: null, towK: 1, towZ0: 0, towX0: 0, towBack: 0, towRoll: 0, towRX: 0, towRZ: 0, towRH: 0, towFlip: false, towP0: null, towQ0: null, doors: null, damageMul: null, lastJump: null,
      waterKill: false, _rest: false, _coast: false, _sxOk: false,
      rpmT: 0.5, lastHitT: -9.5, lastHitDv: 0.5, flips: 0, _d2: -1.5, _num: 0, _gn: 0, _gx: 0.5, _gz: 0.5, _pitch: 0.5,
      _sxX: 0.5, _sxZ: 0.5, _restX: NaN, _restZ: NaN, _restY: NaN, _acc: 0.5, _skipDt: 0.5, easyT: 0.5, _slow: false, _fine: false, _sk: 0, _s0: null, _s1: null, _ux: 0.5, _uz: 0.5, _lh: 0.5, _lean: 0.5, _lt: 0.5,
      kin: null, lockWhy: null, keen: true, mud: 0.5, washed: false, splashT: 0.5, // mud: ‎-1 — עוד לא נמדד (כמו 1)
      hoist: 0, flashT: -1.5, _wind: 0, _up: 0.05, _upT: -1.5, _upX: 0.5, _upZ: 0.5, _upRev: 0, _cabEye: null, _cabEyeT: null,
    };
    v._lh = hd; v._lean = 0; v._lt = simT;
    v.rpmT = 0; v.lastHitT = -9; v.lastHitDv = 0; v._d2 = -1; v._gx = 0; v._gz = 0; v._pitch = 0; v._sxX = 0; v._sxZ = 0; v._acc = 0; v._skipDt = 0; v.easyT = -1; v._ux = 0; v._uz = 0; v.cap = 0; v.mud = -1; v.splashT = 0;
    return v;
  }

  function spawn(type, pose = {}, opts = {}) {
    let id0 = resolveType(type) || 'sedan';
    if (id0 === 'pickup' && colorHex(opts.color) === ZEEV) id0 = 'pickup_old'; // שמירה מלפני 3.5: הטנדר של זאב נשמר כ-pickup בצבע שלו (הצבע הזה לא קיים בטנדר הרגיל)
    const info = mkInfo(id0);
    const id = 'v' + nextId++;
    const color = colorHex(opts.color) || (info.colors.length === 1 || info.ds?.own?.first ? info.colors[0] : colorRng.pick(info.colors)); // own.first — הצבע הראשון הוא ברירת המחדל (הסטיישן: שחור)
    const v = record(id, id0, info, normDriver(opts.driver || 'none'), color, opts.livery || null, opts.plate || null, Number(pose.heading) || 0);
    const isAir = info.kind === 'air';
    if (opts.custom && !isAir) v.custom = info.kind === 'boat' ? customOf(opts.custom) : tuneOf(info, opts.custom);
    v.ph = isAir ? air.derive(info) : derive(info, v.upg);
    let ps = { x: Number.isFinite(pose.x) ? pose.x : 2000, z: Number.isFinite(pose.z) ? pose.z : 2000, heading: Number(pose.heading) || 0 };
    if (tg && v.driver === 'player' && !tg.inside(ps.x, ps.z)) ps = { ...tg.spots.player };
    if (v.driver === 'none') { v.controls.handbrake = 1; v.controls.brake = 1; }
    if (isAir) { v.A = null; air.init(v, { ...ps, y: pose.y, alt: pose.alt }); } else { groundFor(ps.x, ps.z); initDyn(v, ps, ground); }
    v.heading = ps.heading;
    makeVisual(v);
    list.set(id, v);
    VL.push(v);
    applyFrame(v, 1);
    ctx.emit('vehicle:spawned', { vid: id, type: id0, driver: v.driver });
    return id;
  }
  function groundFor(x, z) { if (ground) ground.info(x, z, null); }
  const normDriver = (d) => (d === 'input' ? 'player' : d === 'player' || d === 'ai' ? d : 'none');

  function despawn(id) {
    const v = list.get(id);
    if (!v) return false;
    if (v.towing) detachTow(id);
    if (v.towedBy) { const t = list.get(v.towedBy); if (t) t.towing = null; }
    disposeVisual(v);
    list.delete(id);
    { const i = VL.indexOf(v); if (i >= 0) { VL[i] = null; vlHoles = true; } }
    ctx.emit('vehicle:despawned', { vid: id });
    return true;
  }

  // ---------- תא המטען (r8-trunk) ----------
  // מי שמעמיס מבקש openTrunk בכל צעד. המכסה נפתח ב-0.6 שנ', נשאר פתוח בין ארגז לארגז, ונסגר: closeTrunk (החפץ האחרון), 6 מ' ממנו,
  // 25 שנ' בלי בקשה, או כשנכנסים לנהוג. לא נשמר: אחרי טעינה השלב מבקש שוב.
  const trunks = new Map(), TRUNK_SEC = 0.6, TRUNK_FAR = 6, _tp = { x: 0, y: 0, z: 0 };
  const trunkInfoOf = (v) => { if (!v || v.info.form || v.info.kind === 'boat' || v.info.kind === 'air') return null; const G = geoCache.get(v.type) || geomsFor(v.type, true); return (G.hinge && G.hinge.t) || null; };
  function tickTrunks(dt) {
    for (const [id, q] of trunks) {
      const v = list.get(id);
      if (!v) { trunks.delete(id); continue; }
      const P = ctx.api('player'), p = P && P.positionInto ? P.positionInto(_tp) || _tp : P && P.position ? P.position() : null, back = (v.info.len / 2) * (v.info.ds && v.info.ds.frunk ? -1 : 1), moving = Math.abs(v.speed || 0) > 0.5, drv = v.driver !== 'none';
      q.idle += dt; if (q.shut > 0 && (q.shut -= dt) <= 0) q.want = 0;
      const o = originOf(v, _v), lx = p ? p.x - o.x : 99, lz = p ? p.z - o.z : 99, far = Math.hypot(lx + Math.sin(v.heading) * back, lz - Math.cos(v.heading) * back);
      if (q.want && (drv || moving || far > TRUNK_FAR || q.idle > 25)) q.want = 0;
      const to = q.want ? q.max : 0, was = q.k;
      q.k = to > q.k ? Math.min(to, q.k + dt / TRUNK_SEC) : Math.max(to, q.k - dt / (drv || moving ? 0.2 : TRUNK_SEC));
      if (was === 0 && q.k > 0) ctx.emit('vehicle:door', { vid: id, open: true, trunk: true });
      if (was > 0 && q.k === 0) { ctx.emit('vehicle:door', { vid: id, open: false, trunk: true }); }
      if (q.k !== was) api.setDoor(id, 'trunk', q.k * q.k * (3 - 2 * q.k) || 0);
      if (!q.k && !q.want) trunks.delete(id);
    }
  }

  function setDriver(id, driver) {
    const v = list.get(id);
    if (!v) return;
    driver = normDriver(driver);
    if (v.driver === driver) return;
    const prev = v.driver;
    v.driver = driver;
    if (v.moor && driver !== 'none') { v.moor = null; v.sleep = false; v.still = 0; v.tier = 'full'; } // עלו לסירה — החבל משתחרר
    v.revHold = 0;
    if (driver === 'none') Object.assign(v.controls, ZERO, { handbrake: 1, brake: 1 });
    else Object.assign(v.controls, ZERO);
    wake(v);
    ctx.emit('vehicle:driver', { vid: id, driver, prev });
  }

  function detachTow(towId) {
    const t = list.get(towId);
    if (!t || !t.towing) return;
    const v = list.get(t.towing);
    t.towing = null;
    if (!v) return;
    v.towedBy = null;
    const o = originOf(t, _v);
    const back = t.towBack || t.info.len / 2 + v.info.len / 2 + 1.2, h = t.towFlip ? t.heading + Math.PI : t.heading;
    groundFor(o.x - Math.sin(t.heading) * back, o.z + Math.cos(t.heading) * back);
    place(v, { x: o.x - Math.sin(t.heading) * back, z: o.z + Math.cos(t.heading) * back, heading: h }, ground);
    v.heading = h; t.towK = 1; t.towQ0 = null; t.towFlip = false; t.towBack = 0; t.towRoll = 0;
    wake(v);
    ctx.emit('vehicle:towed', { vid: v.id, by: null });
  }

  // ---------- api ----------
  const aloft = (v) => v.info.kind === 'air' && v.A.agl > 2.5;
  const api = {
    types: () => TYPES.slice(),
    spec(type) {
      const info = mkInfo(type);
      if (!info) return null;
      return { frunk: !!(info.ds && info.ds.frunk), colors: info.colors, ownPaint: ownPaint(type), hitch: info.hitch || null, tandem: info.tandem || 0, draft: info.b ? info.b.draft : undefined, len: info.len, w: info.w, h: info.h, wb: info.wb, mass: info.mass, vmax: info.vmax, seats: info.seats, kind: info.kind, name: info.name, power: info.power, drive: info.drive, bed: info.tow ? { gc: info.d.gc, w: info.d.W, head: info.d.hood + info.d.ws + info.d.roof + 0.1 - info.d.L / 2 } : undefined, group: PRIVATE.includes(info.id) ? 'private' : SERVICE.includes(info.id) ? 'service' : BOATS.includes(baseOf(info.id)) ? 'boat' : 'other', form: info.form || null, cat: catOf(info.id), base: info.base || null };
    },
    liftShow: (o) => createLiftShow({ ...o, gc: (mkInfo(resolveType(o.type) || o.type) || { d: {} }).d.gc }), // מתקן ההרמה והמכונאי של ההתקנה (lift_show.js)
    // r8-tuning: customFits(type) — מה המוסך יכול להתקין על הדגם (tune.js · fitsOf), או null
    /** r9-mygarage: 0–100 ובלימה מהפיזיקה עצמה, לפי רמות השדרוג: { goal, sec, stop } או null */
    runTest: (type, upg) => runTest(type, upg),
    /** r9-mygarage: קטלוג המדבקות (stickers.js): stickers() → { cats, list, draw, aspect } · sticker(id) */
    stickers: () => ({ cats: STICKER_CATS, list: STICKERS, draw: drawSticker, aspect: stickerAspect }), sticker: (id) => stickerById(id),
    /** r9-mygarage: המקומות למדבקות שנמדדו על הפח של הדגם (stickers.js), או null כשהוא עוד לא נבנה */
    stickerPlaces: (type) => { const id = baseOf(resolveType(type) || type), lk = LOOK.get(id); return lk && lk.places ? placeList(lk.places) : null; },
    customFits: (type) => fitsOf(mkInfo(resolveType(type) || type)),
    customState: (id) => { const v = list.get(id); return v ? { st: v.custom ? v.custom.st || null : null, ready: !v.custom || plain(v) || customCache.has(geoKey(v)), wheels: !!(v.vis && v.vis.wheels) } : null; },
    // hoist(vid, y) — הרכב מצויר מורם ב-y מטרים (מתקן ההרמה); הפיזיקה נשארת על הקרקע. 0 — למטה
    hoist(id, y) { const v = list.get(id); if (!v) return false; v.hoist = y > 0 ? Number(y) : 0; if (v.vis) applyFrame(v, 1); return true; },
    // r8-seasons: יש שמשה מול הנהג (render מצייר עליה טיפות ומגבים במבט הנהג)
    windshield: (vid) => { const v = list.get(vid), i = v && v.info; return !!i && i.kind !== 'boat' && !i.form && !(i.ds && (i.ds.feat || []).includes('openTop')); },
    photo: () => carPhoto(ctx), // צילום של הרכבים עצמם לתפריטים (photo.js). חלק מהמערכת ולא קובץ נפרד — אותם בונים וחומרים בדיוק
    spawn,
    despawn,
    // ready(type) → הדגם המלא כבר בנוי? אם לא — נכנס לתור ב-Worker (כלי חונה מתחלף באמיתי רק כשהוא מוכן: city/street/parked.js)
    ready: (type) => { const id = resolveType(type); return !id || !!ctx.sync || nearReady(id); },
    get: (id) => (list.has(id) ? pub(list.get(id)) : null),
    // ---- r6-cpu: גרסאות בלי הקצאה (מעבר לחוזה; גם בגיבוי). הקורא מחזיק אובייקט out ומשתמש בו שוב ושוב ----
    // getInto(vid, out) → out|null — אותם שדות כמו get · telemetryInto(vid, out) → out|null — אותם שדות כמו telemetry
    getInto(id, out) { const v = list.get(id); return v && out ? pubInto(v, out) : null; },
    // floating(vid) → באוויר או במים (צל המגע שואל בכל פריים על כל רכב קרוב — בלי למלא את כל הטלמטריה)
    floating(id) { const v = list.get(id); return !!v && (!!v.air || !!v.inWater || !!(v.A && v.A.water)); },
    telemetryInto(id, out) { const v = list.get(id); return v && out ? telInto(v, out) : null; },
    // כלי טיס באוויר לא ברשימה (r5-fly) — שהתנועה, הולכי הרגל והפנסים שמתחתיו לא יתייחסו אליו כמו לרכב בכביש. all = true — הכול (שמע)
    list: (all) => [...list.values()].filter((v) => all || !aloft(v)).map(pub),
    // listInto(arr) → arr — כמו list, לתוך מערך של הקורא: הרשומות שבו נשמרות ומתעדכנות (בלי הקצאה בקריאות הבאות)
    listInto(arr, all) {
      if (!arr) return null;
      let n = 0;
      for (let i = 0; i < VL.length; i++) { const v = VL[i]; if (!v || (!all && aloft(v))) continue; const o = arr[n] || (arr[n] = {}); pubInto(v, o); n++; }
      arr.length = n;
      return arr;
    },
    nearest(x, z, r = 6, filter) {
      let best = null, bd = r * r;
      for (let i = 0; i < VL.length; i++) {
        const v = VL[i];
        if (!v) continue;
        const o = originOf(v, _v);
        const d = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d > bd) continue;
        if (filter && !filter(pub(v))) continue;
        bd = d; best = v.id;
      }
      return best;
    },
    /** רכב תנועה רגיל: מותר לחשב אותו בקצב נמוך כשהוא רחוק (SLOW). תקף לשנייה וחצי; on=false — מיד לא; 'simple' — רק פיזיקה פשוטה, בכל צעד (ניידת: צעד גס מכניס אותה לקירות בפנייה) */
    easy(id, on = true) { const v = list.get(id); if (v) { v.easyT = on ? simT + 1.5 : -1; v._fine = on === 'simple'; } },
    // (r8-bikes) רכב חירום רחוק באיכות נמוכה: false — מדלג על כל צעד שני כמו תנועה רגילה. בלי קריאה — לא מדלג. לא נשמר בשמירה
    keen(id, on) { const v = list.get(id); if (v) v.keen = !!on; },
    slowStats() { let n = 0, full = 0; for (const v of list.values()) { if (v._slow) n++; if (v.tier === 'full' && !v.sleep) full++; } return { slow: n, full }; },
    setControls(id, c) {
      const v = list.get(id);
      if (!v || !c) return;
      // r6-cpu: שדה־שדה (במקום Object.assign(controls, ZERO, c)) — אותה תוצאה לשדות של החוזה, בלי מעבר על המפתחות
      const k = v.controls;
      k.throttle = c.throttle || 0; k.brake = c.brake || 0; k.steer = c.steer || 0; k.handbrake = c.handbrake || 0;
      k.boost = c.boost || 0; k.reverse = c.reverse || 0; k.keys = c.keys || 0; k.foot = c.foot || 0;
      if (v.sleep && (c.throttle > 0 || Math.abs(c.steer || 0) > 0 || c.boost || c.reverse)) wake(v);
    },
    setDriver,
    // סרט הפתיחה: הרכב זז על מסלול של הסרט — בלי פיזיקה (ישן), הגוף צמוד לכביש והגלגלים מסתובבים. pose: {x, z, heading, speed}, dt
    ride(id, pose, dt = 0) {
      const v = list.get(id);
      if (!v || !Number.isFinite(pose.x + pose.z + pose.heading)) return false;
      groundFor(pose.x, pose.z);
      place(v, pose, ground);
      v.heading = pose.heading; v.speed = pose.speed || 0; v.air = false; v.still = 0; v.sleep = true;
      for (const w of v.wheels) w.spin += (v.speed / Math.max(0.2, w.r || v.info.wr || 0.35)) * dt;
      if (v.vis) applyFrame(v, 1);
      return true;
    },
    // r5-careers: כלי עם נהיגה משלו (המלגזה — missions/jobs/careers/forklift.js): rig = { step(v, dt, E), seat: {x, y, z, eye} }.
    // step מזיז את v במקום הפיזיקה; ההתנגשויות עם קירות ורכבים נשארות כאן. null — חוזר להיות רכב רגיל
    setRig(id, rig) { const v = list.get(id); if (!v) return false; v.rig = rig || null; v.forced = rig ? 'simple' : null; wake(v); return true; },
    teleport(id, pose) {
      const v = list.get(id);
      if (!v || !pose) return;
      const ps = { x: Number(pose.x), z: Number(pose.z), heading: pose.heading != null ? Number(pose.heading) : v.heading };
      if (!Number.isFinite(ps.x) || !Number.isFinite(ps.z)) return;
      if (v.info.kind === 'air') { air.place(v, { ...ps, y: pose.y, alt: pose.alt }); wake(v); if (v.vis) applyFrame(v, 1); return; }
      groundFor(ps.x, ps.z);
      place(v, ps, ground);
      v.heading = ps.heading; v.speed = 0; v.air = false; v.airGap = 0; v.flipT = 0;
      v.gear = 1; v.dir = 1;
      wake(v);
      if (v.vis) applyFrame(v, 1);
    },
    // r8-ch8: nudge(vid, dx, dz, dh) — מזיזים רכב נוסע מעט הצידה ומסובבים אותו מעט, בלי לעצור אותו (הכוונה עדינה על הגשר הצף)
    nudge(id, dx, dz, dh = 0) {
      const v = list.get(id); if (!v || v.kin || v.sleep) return false; v.p.x += dx; v.p.z += dz;
      if (dh) { const h = Math.sin(-dh / 2), w = Math.cos(-dh / 2), q = v.q, x = q.x, y = q.y, z = q.z, u = q.w; q.set(w * x + h * z, w * y + h * u, w * z - h * x, w * u - h * y); const c = Math.cos(dh), s = Math.sin(dh), a = v.vel.x, b = v.vel.z; v.vel.x = a * c - b * s; v.vel.z = a * s + b * c; v.heading += dh; }
      return true;
    },
    // r5-port: carry(vid, {x, z, heading, speed}, dt) — הרכב "על מסילה": המיקום נקבע מבחוץ בכל צעד (משאית מכולות בתוך הנמל,
    // בכניסה למחסן), בלי פיזיקה ובלי התנגשות בבניינים, והגלגלים מסתובבים. carry(vid, null) — חוזר לפיזיקה, במהירות שנשארה
    carry(id, pose, dt = 1 / 60) {
      const v = list.get(id);
      if (!v) return false;
      if (!pose) { if (v.kin) { v.kin = null; wake(v); v.vel.set(Math.sin(v.heading) * v.speed, 0, -Math.cos(v.heading) * v.speed); } return true; }
      const W = ctx.api('world'), gy = W.raycastGround ? W.raycastGround(pose.x, pose.z) : W.heightAt(pose.x, pose.z);
      if (!v.kin) {
        const sp = v.speed;
        groundFor(pose.x, pose.z);
        const ox = v.p.x, oy = v.p.y, oz = v.p.z, q0 = v.q.clone();
        place(v, { x: pose.x, z: pose.z, heading: pose.heading }, ground);
        v.kin = { dy: v.p.y - gy };
        v.prevP.set(ox, oy, oz); v.prevQ.copy(q0); // בלי קפיצה בציור
        v.speed = sp; v.air = false; v.airGap = 0; wake(v);
      }
      const c = Math.cos(pose.heading), sn = Math.sin(pose.heading);
      // מרכז המסה: מוסט לאורך הרכב (comZ) מהמרכז
      v.p.set(pose.x - sn * v.ph.comZ, gy + v.kin.dy, pose.z + c * v.ph.comZ);
      v.q.setFromAxisAngle(_v.set(0, 1, 0), -pose.heading);
      v.heading = pose.heading; v.speed = pose.speed || 0;
      v.vel.set(sn * v.speed, 0, -c * v.speed); v.w.set(0, 0, 0);
      for (let i = 0; i < v.wheels.length; i++) { const w = v.wheels[i]; w.spinV = v.speed / v.ph.r; w.spin = (w.spin + w.spinV * dt) % (Math.PI * 2); }
      return true;
    },
    // כלי עבודה של משמרת (מלגזה): לא נשמר בקובץ השמירה — אחרי טעינה יוסף עומד ברגל לידו (player.save)
    setShiftTool(id, on) { const v = list.get(id); if (v) v.tool = !!on; return !!v; },
    isTool: (id) => { const v = list.get(id); return !!(v && v.tool); },
    // r5-boats: moor(vid, {x, z, heading, lift?, v?, lock?}) — קושר סירה: עומדת במקום ומתנודדת על הגל, בלי פיזיקה. moor(vid, null) — משחרר.
    // lift — מורמת מעל המים (מ') · v — זזה לבד במהירות הזאת (לשובל) · lock — טקסט: אי אפשר לעלות עליה עם E, והוא מוצג לשחקן.
    // משתחררת לבד כשנהג עולה (setDriver / player.enter). moored(vid) → התנוחה או null
    moor(id, pose) {
      const v = list.get(id);
      if (!v || !v.ph.boat) return false;
      if (!pose) { if (v.moor) { v.moor = null; v.sleep = false; v.still = 0; } return true; }
      const M = v.moor, fresh = !M || Math.abs(M.x - pose.x) + Math.abs(M.z - pose.z) > 5, m = M || { x: 0, z: 0, heading: 0, ph: numOf(v) * 1.7, lift: 0, v: 0, lock: null };
      m.x = Number(pose.x); m.z = Number(pose.z); m.heading = Number(pose.heading) || 0; m.lift = Number(pose.lift) || 0; m.v = Number(pose.v) || 0; m.lock = pose.lock || null; if (Number.isFinite(pose.ph)) m.ph = pose.ph;
      v.moor = m; v.sleep = true;
      if (fresh) { v._d2 = 0; stepMoor(v); v.prevP.copy(v.p); v.prevQ.copy(v.q); if (v.vis) applyFrame(v, 1); }
      return true;
    },
    bobAt,
    // boatGeo(type, custom) → {shell, glass, detail} — הגאומטריה המשותפת של הסירה (לקריאה בלבד), או null כשהיא עוד נבנית ב-Worker
    boatGeo(type, c) { const n = customOf(c), info = mkInfo(type); if (!info || info.kind !== 'boat') return null; if (n && n.key !== FACTORY(info)) return customReady(info, n) ? customGeo({ type: info.id, info, custom: n }) : null; return !ctx.sync && !nearReady(info.id) ? null : geomsFor(info.id, false); },
    moored: (id) => { const v = list.get(id); return v && v.moor ? { x: v.moor.x, z: v.moor.z, heading: v.moor.heading, lock: v.moor.lock, v: v.moor.v } : null; },
    // tuneBoat(vid, {v, a}) — מקדם מהירות ותאוצה של סירה (שדרוגי חנות הסירות); null — לפי המפעל
    tuneBoat(id, t) {
      const v = list.get(id);
      if (!v || !v.ph.boat) return false;
      v.upg.tune = t ? { v: Number(t.v) || 1, a: Number(t.a) || 1 } : null;
      const old = v.ph; v.ph = derive(v.info, v.upg); v.ph.comY = old.comY; v.ph.comZ = old.comZ;
      return true;
    },
    // setCustom(vid, {stripe, up, gel}) — gel: צבע הגוף במקום לבן (הסירה השחורה של גדעון) · צבע הפס והשדרוגים שרואים על הסירה; null — כמו מהמפעל
    setCustom(id, c) {
      const v = list.get(id);
      if (!v) return false;
      if (!v.ph.boat) { // רכב: st של tune.js, או null — כמו מהמפעל
        const n = tuneOf(v.info, c); if ((n && n.key) === (v.custom && v.custom.key)) return true;
        const was = plain(v) ? '' : v.custom.gkey; v.custom = n;
        if (v.vis) { tuneVis(v); if ((plain(v) ? '' : n.gkey) !== was) swapGeo(v); }
        return true;
      }
      const n = customOf(c);
      if ((n && n.key) === (v.custom && v.custom.key)) return true;
      v.custom = n;
      if (v.vis && (plain(v) || customReady(v.info, v.custom))) redraw(v);
      return true;
    },
    // r4-ch34 (m20): push(vid, dvx, dvz) — תוספת מהירות קטנה (זרם בים, רוח). עד 1 מ"ש בקריאה
    push(id, dvx, dvz) {
      const v = list.get(id), c = (q) => Math.max(-1, Math.min(1, Number(q) || 0));
      if (!v || v.sleep) return false;
      v.vel.x += c(dvx); v.vel.z += c(dvz);
      return true;
    },
    // סירות הדיג (systems/fishing/sea): setHold(vid, {x, z, heading?, k?, ky?, slack?}|null) — חבל קשירה, עוגן, או הצמדה למזח: קפיץ
    // מרוסן במישור המים (physics.js holdBoat); הגלים ממשיכים לנדנד. אותו אובייקט נשמר — מותר לשנות את x/z/heading שלו בכל צעד
    setHold(id, H) {
      const v = list.get(id);
      if (!v || !v.ph.boat) return false;
      if (!H) { v.hold = null; return true; }
      if (!Number.isFinite(H.x) || !Number.isFinite(H.z)) return false;
      if (!(H.k > 0)) H.k = 0.6;
      if (!(H.slack >= 0)) H.slack = 0;
      if (!Number.isFinite(H.heading)) H.heading = null;
      v.hold = H; wake(v);
      return true;
    },
    // סירה של מועדון השייט: לא נכנסים אליה ב-E (נכנסים בהליכה, אחרי ששוכרים)
    setLocked(id, on, why = '') { const v = list.get(id); if (v) { v.locked = !!on; v.lockWhy = on ? why : ''; } return !!v; }, // why — מה לומר למי שלוחץ E לידו
    towedBy: (id) => { const v = list.get(id); return (v && v.towedBy) || null; }, // הגרר שמושך את הרכב עכשיו, או null
    lockWhy: (id) => { const v = list.get(id); return (v && v.locked && v.lockWhy) || ''; },
    isLocked: (id) => { const v = list.get(id); return !!(v && v.locked); },
    setSpeedCap(id, v) { const q = list.get(id); if (q) q.cap = v > 0 ? Number(v) : 0; return !!q; },
    /** r9-trawler: הזרקור היחיד של המשחק, כשיוסף לא נוהג. o — אובייקט חי {k עוצמה, x, y, z, tx, ty, tz, angle}; null — מחזירים */
    lendSpot(o) { loan = o || null; },
    passenger(id) { passIn = id || null; },
    flash(id, sec = 2) { const v = list.get(id); if (v) { v.flashT = realT + sec; } return !!v; }, // r9-mygarage: ארבעה איתותים יחד לכמה שניות (הרכב שהזמנת הגיע)
    /** r9-mygarage: הדגם עם החלקים שלו מוכן לציור? אם לא — נבנה עכשיו ב-Worker (הזמנת רכב: שלא יגיע ברמה הרחוקה) */
    prep(type, c) { const id = resolveType(type); if (!id || ctx.sync) return true; const t = c ? tuneOf(mkInfo(id), c) : null, a = nearReady(id), b = !t || !t.gkey || customReady(mkInfo(id), t); return a && b; },
    setWorkLights(id, on) { const v = list.get(id); if (v) v.work = !!on; return !!v; },
    // רק ב-?test (tests/player/unstuck.mjs): _testPose(vid, {dy, roll}) — הזזה אנכית (dy, מטרים) והיפוך סביב ציר האורך (roll, מעלות)
    _testPose(id, o = {}) {
      if (!ctx.test) return false;
      const v = list.get(id);
      if (!v) return false;
      if (Number.isFinite(o.dy)) v.p.y += o.dy;
      if (Number.isFinite(o.damage)) damage(v, o.damage); // נזק ישיר (tests/save)
      // hole: r — בור ברדיוס r סביב הרכב (0 — ביטול); הרכב נופל דרכו
      if (o.hole != null && ground) ground.hole = o.hole ? { x: v.p.x, z: v.p.z, r: o.hole } : null;
      if (Number.isFinite(o.roll) && o.roll) {
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(v.q).normalize();
        v.q.premultiply(new THREE.Quaternion().setFromAxisAngle(fwd, (o.roll * Math.PI) / 180));
        v.p.y += 1.2;
      }
      v.vel.set(0, 0, 0); v.w.set(0, 0, 0);
      wake(v);
      if (v.vis) applyFrame(v, 1);
      return true;
    },
    // repair(vid) → bool: כמו חדש — destroyed=false, נזק 0, בלי שקעים, בלי עשן ואש (הם נגזרים מהנזק), האורות חוזרים, נוסע
    repair(id) {
      const v = list.get(id);
      if (!v) return false;
      v.damage = 0; v.destroyed = false; v.dents = []; v.inWater = false; v.waterKill = false; v.waterT = 0;
      v.flipT = 0; v.lastHitDv = 0;
      syncDents(v);
      if (v.vis) { v.vis.paint.color.set(v.color); v.vis.burnt = false; }
      wake(v);
      ctx.emit('vehicle:damaged', { vid: id, damage: 0 });
      return true;
    },
    // wash(vid) → bool: הלכלוך של הדרך יורד מהצבע (המכות נשארות), וחוזר לאט בנסיעה · dirt(vid) — 0 נקי, 1 רגיל, עד 1.35 (r9-depots)
    wash(id) { const v = list.get(id); if (!v || v.ph.boat) return false; v.mud = 0; v.washed = true; return true; },
    // soil(vid, 0–1) — כמה לכלוך עכשיו (רחיצה בהדרגה: home/mine/yardcars.js)
    soil(id, k) { const v = list.get(id); if (!v || v.ph.boat || !Number.isFinite(k)) return false; v.mud = Math.max(0, Math.min(1.35, k)); return true; },
    dirt: (id) => { const v = list.get(id); return v ? (v.mud < 0 ? 1 : v.mud) : null; },
    // saveState(vid) → {type,x,z,heading,damage,color,livery,plate}|null — כל מה שהשמירה צריכה כדי להקים את הרכב מחדש (player)
    saveState(id) {
      const v = list.get(id);
      if (!v) return null;
      const o = pub(v);
      return { type: v.type, x: Math.round(o.x * 100) / 100, z: Math.round(o.z * 100) / 100, heading: Math.round(v.heading * 1000) / 1000, damage: o.damage, color: v.color, livery: typeof v.livery === 'string' ? v.livery : null, plate: typeof v.plate === 'string' ? v.plate : v.id, rim: v.rim || null, roof: v.roof || null, ...(v.custom ? { custom: v.custom.st || { stripe: v.custom.stripe, up: v.custom.up } } : null) };
    },
    // r5-careers — עיצוב מהמוסך: setStyle(vid, {rim: 'chrome'|null, roof: '#rrggbb'|null}) → bool · style(vid) → {rim, roof, ok}
    setStyle(id, s) {
      const v = list.get(id);
      if (!v || !s || !canStyle(v.info)) return false;
      if (s.rim !== undefined) { v.rim = GARAGE_RIMS.some((r) => r[0] === s.rim) ? s.rim : null; if (v.vis && v.vis.wheels) v.vis.wheels.geometry = wheelsOf(v, geomsFor(v.type, v.vis.lod), v.vis.lod); }
      if (s.roof !== undefined) { v.roof = /^#[0-9a-f]{6}$/i.test(s.roof || '') ? s.roof : null; roofOn(v); }
      return true;
    },
    style(id) { const v = list.get(id); return v ? { rim: v.rim || null, roof: v.roof || null, own: wheelStyle(v.info), ok: canStyle(v.info) } : null; },
    rims: () => GARAGE_RIMS.map(([id, name]) => ({ id, name })),
    // setLimp(vid, מ"ש|0): המנוע לא מושך מעבר למהירות הזאת (מיכל ריק — economy/fuel.js); 0 — רגיל
    setLimp(id, ms) { const v = list.get(id); if (v) v.limp = Math.max(0, Number(ms) || 0); },
    // setDamage(vid, d) → bool: נזק 0–1 (טעינת שמירה), בלי אירועי פגיעה
    setDamage(id, d) {
      const v = list.get(id);
      if (!v || !Number.isFinite(d)) return false;
      v.damage = Math.max(0, Math.min(1, d));
      ctx.emit('vehicle:damaged', { vid: id, damage: Math.round(v.damage * 100) / 100 });
      return true;
    },
    // setDamageMul(vid, k) → bool: מקדם נזק לרכב (ברירת מחדל 1; 0 — בלי נזק; עד 5). המשימות: 0.3 בהדרכה
    setDamageMul(id, k) {
      const v = list.get(id);
      if (!v || !Number.isFinite(Number(k))) return false;
      v.damageMul = Math.max(0, Math.min(5, Number(k)));
      return true;
    },
    // respawnNear(vid, {x,z}?) → {x,z,heading}|null: "גרר" — הרכב מתוקן ומוצב על הכביש הקרוב (ליד הנקודה, או ליד הרכב),
    // בכיוון הכביש, במקום פנוי מרכבים אחרים. פולט vehicle:respawned {vid,x,z,heading}
    respawnNear(id, at) {
      const v = list.get(id);
      if (!v) return null;
      if (v.info.kind === 'air') return air.api.recover(id);
      const o = at && Number.isFinite(Number(at.x)) ? { x: Number(at.x), z: Number(at.z) } : originOf(v, new THREE.Vector3());
      const C = ctx.api('city');
      let pose = v.ph.boat ? waterSpot(v, o.x, o.z) : null; // סירה — למים, לא לכביש
      if (!v.ph.boat) for (const r of [0, 12, -12, 24, -24, 40, -40, 60]) {
        const base = C && C.nearestRoad ? C.nearestRoad(o.x, o.z, 250) : null;
        if (!base) break;
        const nr = r ? C.nearestRoad(base.x + Math.sin(base.heading) * r, base.z - Math.cos(base.heading) * r, 60) : base;
        if (!nr || !Number.isFinite(nr.x)) continue;
        let free = true;
        for (const u of list.values()) {
          if (u === v) continue;
          const uo = originOf(u, _v);
          if ((uo.x - nr.x) ** 2 + (uo.z - nr.z) ** 2 < (u.info.len * 0.5 + v.info.len * 0.5 + 1.5) ** 2) { free = false; break; }
        }
        if (free) { pose = { x: nr.x, z: nr.z, heading: Number.isFinite(nr.heading) ? nr.heading : v.heading }; break; }
      }
      if (!pose) pose = { x: o.x, z: o.z, heading: v.heading };
      api.repair(id);
      api.teleport(id, pose);
      v.vel.set(0, 0, 0); v.w.set(0, 0, 0);
      const out = { x: Math.round(pose.x * 10) / 10, z: Math.round(pose.z * 10) / 10, heading: Math.round(pose.heading * 1000) / 1000 };
      ctx.emit('vehicle:respawned', { vid: id, ...out });
      return out;
    },
    setUpgrades(id, u = {}) {
      const v = list.get(id);
      if (!v || v.info.kind === 'air') return;
      for (const k of ['engine', 'brakes', 'grip', 'nitro']) if (u[k] != null) v.upg[k] = Math.max(0, Math.min(3, Math.round(u[k])));
      const old = v.ph;
      v.ph = derive(v.info, v.upg);
      v.ph.comY = old.comY; v.ph.comZ = old.comZ;
    },
    /** מעלה רכב (עד 6 מ', ועד 6.6 מ' על משטח ארוך) על המשטח של הגרר. opts.slide — מהקרקע, בהדרגה (towSlide); בלי זה — ישר על המשטח */
    attachTow(towId, id, opts) {
      const t = list.get(towId), v = list.get(id);
      if (!t || !v || t === v || !t.info.tow || t.towing || v.towedBy) return false;
      if (v.info.kind !== 'car' || v.info.len > bedMax(t)) return false;
      const a = originOf(t, new THREE.Vector3()), b = originOf(v, _v);
      if (Math.hypot(a.x - b.x, a.z - b.z) > 18) return false;
      t.towing = id; v.towedBy = towId;
      t.towK = 1; t.towQ0 = null; t.towFlip = !!(opts && opts.slide) && Math.cos(v.heading - t.heading) < 0; t.towBack = 0; t.towRoll = 0;
      if (opts && opts.slide) { // העלאה: towSlide(towId, 0…1) מקדם אותה
        const c = new THREE.Vector3().copy(b).sub(a).applyQuaternion(t.q.clone().invert());
        t.towK = 0; t.towX0 = c.x; t.towZ0 = Math.max(c.z, towEndZ(t, v)); t.towP0 = b.clone(); t.towQ0 = v.q.clone();
      }
      wake(t);
      ctx.emit('vehicle:towed', { vid: id, by: towId });
      return true;
    },
    detachTow,
    /** כמה הרכב כבר על המשטח: 0 — על הקרקע מאחור, 1 — למעלה וקשור. down — מורידים: יורד ישר לאחור, ו-detachTow משאיר אותו שם */
    // roll — כמה מטרים הגרר מתקדם לאט בזמן ההורדה (towRoom), כך שהרכב נשאר במקומו והמשטח יוצא מתחתיו
    towSlide(towId, k, down, roll) {
      const t = list.get(towId), v = t && t.towing ? list.get(t.towing) : null;
      if (!v) return false;
      if (down && !t.towBack) {
        const o = originOf(t, _v); t.towRoll = roll > 0 ? roll : 0; t.towRX = o.x; t.towRZ = o.z; t.towRH = t.heading; t.towBack = towEndZ(t, v); t.towZ0 = t.towBack; t.towX0 = 0; t.towQ0 = null; }
      t.towK = Math.max(0, Math.min(1, k)); wake(t);
      return true;
    },
    /** יש מקום להוריד את הרכב? 0 — כן, מאחור; מספר — הגרר צריך להתקדם כך וכך מטרים (ויש מקום מלפנים); ‎-1 — אין מקום לשום צד */
    towRoom(towId) { const t = list.get(towId), v = t && t.towing ? list.get(t.towing) : null; return v ? towRoom(t, v) : 0; },
    object3d: (id) => (list.has(id) && list.get(id).vis ? list.get(id).vis.grp : null),
    /** ענן עשן/קיטור אחד בעולם (הארובה של רכבת הקיטור): מקום, מהירות, וגוון 0..1 */
    puff(x, y, z, vx, vy, vz, c = 0.9) { if (fx) fx.smoke.spawn({ x: x + (Math.random() - 0.5) * 0.3, y, z: z + (Math.random() - 0.5) * 0.3, vx: vx + (Math.random() - 0.5) * 0.7, vy: vy + Math.random() * 0.8, vz: vz + (Math.random() - 0.5) * 0.7, life: 0, max: 3 + Math.random() * 1.8, s0: 0.8, s1: 6.4, a0: 0.85, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.8, r: c, g: c, b: c * 1.02, seed: Math.random(), drag: 0.7, lift: 0.7 }); },
    telemetry(id) {
      const v = list.get(id);
      return v ? telInto(v, {}) : null;
    },
    /** quiet — האורות מהבהבים בלי צפירה (כבאית שעומדת ליד שריפה) */
    setSiren(id, on, quiet = false) { const v = list.get(id); if (v) { v.siren = !!on && !!v.info.siren; v.sirenQuiet = !!quiet; } },
    setLights(id, on) { const v = list.get(id); if (v) v.lightsMode = on == null ? null : !!on; },
    // ---- תוספות (מעבר לחוזה; ראו הדיווח) ----
    state(id) { const g = api.get(id); return g ? { ...g, ...api.telemetry(id) } : null; },
    doors(id) {
      const v = list.get(id);
      if (!v) return [];
      const info = v.info, o = originOf(v, new THREE.Vector3());
      const L = info.len;
      let d = info.kind === 'car' ? info.d.hood + info.d.ws * 0.6 + 0.45 : info.kind === 'boat' ? L * 0.5 : 1.2;
      if (info.doors) d = L - (info.doors[0][0] + info.doors[0][1]) / 2;
      const lz = d - L / 2;
      const side = info.w / 2 + 0.55;
      const out = [];
      for (const [role, sx] of [['driver', -1], ['passenger', 1]]) {
        const p = new THREE.Vector3(sx * side, 0, lz).applyQuaternion(v.q).add(o);
        out.push({ role, x: p.x, y: p.y, z: p.z, heading: v.heading + (sx < 0 ? -Math.PI / 2 : Math.PI / 2) });
      }
      return out;
    },
    // אדים ממכסה המנוע (הטנדר של זאב, m01) — מראה בלבד, בלי נזק
    setSteam(id, on) { const v = list.get(id); if (v) v.steam = on ? 1 : 0; return !!v; },
    // פתיחת דלת קדמית (0..1) — לאנימציית הכניסה/היציאה של player
    setDoor(id, side, amount) {
      const v = list.get(id);
      if (!v || !v.vis || v.info.form || v.info.kind === 'boat' || v.info.kind === 'air') return false;
      const k = side === 'right' || side === 'rearL' || side === 'rearR' || side === 'trunk' ? side : 'left', G = geoCache.get(v.type) || geomsFor(v.type, true);
      if (!G.hinge || ((k === 'rearL' || k === 'rearR') && !G.hinge.r) || (k === 'trunk' && !G.hinge.t) || (k !== 'left' && v.info.kind === 'bus')) return false;
      v.doors = v.doors || { left: 0, right: 0, rearL: 0, rearR: 0, trunk: 0 };
      v.doors[k] = Math.max(0, Math.min(1, Number(amount) || 0));
      moveDoors(v.vis.paint, v.vis.detail, v.doors);
      return true;
    },
    trunkOf: (id) => trunkInfoOf(list.get(id)),
    trunkAt: (id) => { const q = trunks.get(id); return q ? q.k : 0; },
    openTrunk(id, o = {}) {
      const v = list.get(id), t = trunkInfoOf(v); if (!t) return null;
      let q = trunks.get(id);
      if (v.driver !== 'none' || Math.abs(v.speed || 0) > 0.5) return q ? q.k : 0;
      if (!q) { const max = trunkLimit(t, o.free == null ? 99 : o.free); if (max < 0.12) return 0; trunks.set(id, (q = { k: 0, want: 0, max, idle: 0, shut: 0 })); }
      q.want = 1; q.idle = 0; q.shut = 0;
      return q.k;
    },
    closeTrunk(id, wait = 0.5) { const q = trunks.get(id); if (q) q.shut = Math.max(0.01, wait); return !!q; },
    // הדלת של הדגם (מקומי, לצד ימין): z/x הציר, z1 הקצה, hx/hy/hz הידית, max הזווית המלאה. null — אין דלת נפתחת
    doorAt(id, side = 'left') {
      const v = list.get(id); if (!v || v.info.form || v.info.kind === 'boat' || v.info.kind === 'air') return null;
      const H = (geoCache.get(v.type) || geomsFor(v.type, true)).hinge, rear = side === 'rearL' || side === 'rearR', q = H && (side === 'left' || v.info.kind !== 'bus') && (rear ? H.r : H.f);
      return q ? { ...q, max: rear ? DOOR_MAX_R : DOOR_MAX } : null;
    },
    // המושב (במערכת המקומית של object3d: x ימינה, y למעלה מהקרקע, z אחורה) ונקודת העין
    seat(id, which = 'driver') {
      const v = list.get(id);
      if (!v) return null;
      if (v.rig && v.rig.seat) return v.rig.seat; // r5-careers
      const info = v.info, L = info.len;
      const sx = which === 'passenger' ? 1 : -1;
      if (info.kind === 'air') { const S = air.seat(v.type), k = which === 'passenger' ? -1 : 1; return { x: S.seat.x * k, y: S.seat.y, z: S.seat.z, eye: { x: S.eye.x * k, y: S.eye.y, z: S.eye.z } }; }
      if (info.form) {
        // דו־גלגלי / טרקטורון: על האוכף (השורש של יוסף בישיבה — 0.42 מ' מתחת לירכיים), בלי צד
        const lk = lookOf(v.type), s = lk ? lk.seat : [0, info.d.gc + 0.7, 0];
        return { x: 0, y: s[1] - 0.42, z: s[2], eye: { x: 0, y: s[1] + 0.72, z: s[2] - 0.05 } };
      }
      if (info.seatAt) { // r5-boats: המושב האמיתי ליד ההגה. הנוסע — בצד השני, באופנוע ים — מאחור על האוכף
        const bx = info.seatAt[0], by = info.seatAt[1], bz = info.seatAt[2] + (info.lift || 0), back = info.jet && sx > 0 ? 0.46 : 0, x = info.jet ? 0 : -sx * by, z = -bx + back;
        return { x, y: bz, z, eye: { x, y: bz + 1.14, z: z - 0.03 } };
      }
      if (info.kind === 'boat') return { x: sx * info.w * 0.18, y: info.b.fb, z: -L * 0.05, eye: { x: sx * info.w * 0.18, y: info.b.fb + 1.15, z: -L * 0.05 } };
      const G = geoCache.get(v.type) || geomsFor(v.type, true); // מיקום הדלת זהה בשתי הרמות — לא בונים את הקרובה בשביל זה
      // (הגרר — 1.5 מ' מהחרטום: מכסה המנוע שלו 0.68 מ' — בקשת r7-cars)
      const d = G.door ? (G.door[0] + G.door[1]) / 2 + 0.1 : info.kind === 'car' ? info.d.hood + info.d.ws * 0.6 + 0.5 : cabSeatD(info);
      const big = info.kind !== 'car' || info.h > 2.2;
      const y = big ? Math.max(0.6, info.d.gc + 0.75) : info.d.gc + 0.1;
      const z = d - L / 2;
      const eyeY = Math.min(y + (big ? 1.2 : 1.05) + Math.max(0, (info.ds.sit || 0.42) - 0.42), info.h - 0.12); // ds.sit — מושב גבוה (looks_b.js), כמו mesh_cabin.js
      return { x: sx * info.w * 0.22, y, z, eye: { x: sx * info.w * 0.22, y: eyeY, z: z + 0.1 } };
    },
    // (r6-bikes) הדוושות של האופניים — לרגלי הרוכב (player): זווית, ציר הארכובה (מקומי), רגל על הקרקע 0..1
    pedals(id, out = {}) {
      const v = list.get(id);
      if (v && v.info.id === 'horse') { out.horse = true; out.a = v.crank; out.y = 0; out.z = 0; out.foot = 0; out.on = v.pedaling; out.kmh = Math.abs(v.speed) * 3.6; out.air = !v.onGround; out.vy = v.vel ? v.vel.y : 0; return out; }
      if (!v || v.info.id !== 'bicycle') return null;
      out.a = v.crank; out.y = v.info.r - 0.05; out.z = v.info.zR - 0.43; out.foot = v.footDown; out.on = v.pedaling; out.kmh = Math.abs(v.speed) * 3.6;
      return out;
    },
    // cabinEye(vid) — העין של מצלמת הנהג (hood): כמו seat().eye, מעט אחורה (שההגה והשעונים בתמונה) ומתחת לגג
    cabinEye(id) {
      const v = list.get(id);
      if (!v) return null;
      if (v.info.kind === 'air') return { ...air.seat(v.type).eye };
      if (v.rig && v.rig.seat) return v.rig.seat.eye; // r5-careers
      if (!v._cabEye || v._cabEyeT !== v.type) { v._cabEye = cabinEye(v.info, api.seat(id, 'driver').eye, v.info.kind === 'boat' || v.info.form ? null : geomsFor(v.type, false).detail); v._cabEyeT = v.type; }
      return v._cabEye;
    },
    // seats(vid) → [{id, x, y, z, door}] — כל המושבים בדגם (בקשת r3-companion-riders), באותה מערכת כמו seat():
    // id: 'driver' | 'front' | 'rearL' | 'rearR' | 'rearM' | 'pillion' · door: 'left' | 'right' | null (הדלת שנכנסים בה).
    // דו־גלגלי: driver + pillion (בלי דלת; spec.form = 'bike'); טרקטורון: driver; ספורט דו־מושבי/משאית/גרר: בלי אחורי
    seats(id) {
      const v = list.get(id);
      if (!v) return [];
      const info = v.info, d = api.seat(id, 'driver');
      if (!d) return [];
      // open — הדלת שנפתחת (setDoor), dz — איפה עומדים לידה (מאחורי הקצה שלה)
      const F = api.doorAt(id, 'left'), Q = api.doorAt(id, 'rearL'), way = (door, rear) => { const q = rear ? Q : F; return !door || !q ? {} : { open: rear ? (door === 'left' ? 'rearL' : 'rearR') : door, dz: q.z1 + 0.18 }; };
      const S0 = (k, q, door) => ({ id: k, x: q.x, y: q.y, z: q.z, door, ...way(door, false) });
      if (info.form) {
        const out = [S0('driver', d, null)];
        if (info.form === 'bike' && info.seats >= 2) out.push({ id: 'pillion', x: 0, y: d.y + 0.06, z: d.z + 0.42, door: null });
        if (info.form === 'tuk') out.push(...tukSeats(info, d));
        return out;
      }
      if (info.kind === 'boat' || info.kind === 'air') { const p = api.seat(id, 'passenger'); return [S0('driver', d, null), S0('front', p, null)]; }
      const out = [S0('driver', d, 'left')];
      if (info.seats >= 2) out.push(S0('front', api.seat(id, 'passenger'), 'right'));
      if (info.kind === 'car' && info.seats >= 4 && !info.ds.feat.includes('vanBox') && info.h < 2.2) {
        const rz = d.z + (info.id === 'limo' ? 2.2 : info.len > 4.9 ? 1.0 : info.len < 4.1 ? 0.78 : 0.9);
        const rx = info.w * 0.24;
        out.push({ id: 'rearL', x: -rx, y: d.y, z: rz, door: 'left', ...way('left', !!Q) }, { id: 'rearR', x: rx, y: d.y, z: rz, door: 'right', ...way('right', !!Q) });
        if (info.seats >= 5 && info.w >= 1.75) out.push({ id: 'rearM', x: 0, y: d.y, z: rz, door: 'right', ...way('right', !!Q) });
      }
      return out;
    },
    setColor(id, c) { const v = list.get(id); if (v && v.vis) { v.color = colorHex(c); v.vis.paint.color.set(v.color); v.vis.burnt = false; } },
    physicsMode(id, mode) { const v = list.get(id); if (v) { v.forced = mode === 'full' || mode === 'simple' ? mode : null; wake(v); } },
    airState: () => { const id = air.api.current(); return id ? air.api.state(id) : null; },
    air: air.api, // כלי הטיס (air/index.js — החוזה המלא בראש הקובץ)
    perf: () => ({ ...perfStats(), warmMs: Math.round(warmMs), geo: geoW ? { worker: geoW.got, sync: geoW.built, syncKeys: geoW.syncKeys || [], queue: geoW.queue.length, open: !!geoW.w, opened: geoW.opened, done: !!geoW.done, failed: geoW.failed } : null, count: list.size, full: [...list.values()].filter((v) => !v.sleep && v.tier === 'full').length, simple: [...list.values()].filter((v) => !v.sleep && v.tier === 'simple').length, sleep: [...list.values()].filter((v) => v.sleep).length }),
    // גל נוסף מעל הים: fn(x, z, t) → מטרים; null — מבטלים. המצייר אחראי לצייר את אותה פונקציה (missions/actions/ch5_island.js).
    // sea — כמה הים בולם סירות: 0 רגיל · 0.6 ים גבוה (~30 קמ"ש) · 2.5 גל שנשבר על הסירה. משימה שמשנה — מחזירה ל-0
    setWave(fn, sea) { waveX = typeof fn === 'function' ? fn : null; E.sea = Number(sea) > 0 ? Number(sea) : 0; },
    testGround: () => (tg ? { spots: tg.spots, ramp: tg.ramp } : null),
    // growth (מוסך טורבו גדל): קירות של בניינים שנבנים בזמן המשחק — מצולע [[x,z]…], גובה, id (מחרוזת), גובה הבסיס
    addStatic(pts, h, id, base = 0) { if (!Array.isArray(pts) || pts.length < 3) return false; statics.add(pts, h, id, 'building', base); boxCache.clear(); return true; },
    // כלי שמחובר מאחורי הרכב (r5-farm): חצי רוחב, ומ-z0 עד z1 מאחורי המרכז (מ'). null — בלי כלי. הוא נתקע בקירות, בגדרות וברכבים כמו הרכב עצמו
    setTool(id, t) {
      const v = list.get(id); if (!v) return false;
      v._tool = t && t.hw > 0 && t.z1 > t.z0 ? { hw: t.hw, z0: t.z0, z1: t.z1, r: Math.hypot(t.hw, t.z1) } : null;
      v._outline = null; v._sxOk = false; return true;
    },
    // r6-moored: solid(pts, h, id, base) → ידית של מצולע כבוי; solidOn(ידית, on) — מדליק ומכבה (סירות חונות ורציפים כשהשחקן שט)
    solid(pts, h, id, base = 0) { const P = statics.add(pts, h, id, 'building', base); statics.toggle(P, false); return P; },
    solidOn(P, on) { statics.toggle(P, !!on); },
    staticList: () => statics.all(),
    removeStatic: (id) => { const n = statics.remove(id); for (const v of list.values()) v._sxOk = false; return n; },
  };

  // נקודה במים עמוקים ופנויים הכי קרובה, עם החרטום אל המים הפתוחים (respawnNear של סירה). אין ב-400 מ' — null
  // רציפים, סירות חונות ואוניות נחשבים קרקע: קודם החרטום נקבע רק לפי העומק, והסירה "חזרה" כשהיא צמודה לרציף של וילה ולא זזה
  const SAIL_OUT = 60, SAIL_MIN = 30; // כמה בודקים קדימה, וכמה חייב להיות פנוי
  function waterSpot(v, x, z) {
    const W = ctx.api('world'), R = v.info.len * 0.6 + 2, hw = v.info.w * 0.5 + 0.8;
    const deep = (px, pz) => W.isWater(px, pz) && W.heightAt(px, pz) < -1.2 && !(W.deckAt && W.deckAt(px, pz) != null) && !(W.raycastGround && W.raycastGround(px, pz) > 0.05);
    const solid = (px, pz, h, hl) => boxHits(statics.near(px - hl - 2, px + hl + 2, pz - hl - 2, pz + hl + 2, _pn), px, pz, h, hw, hl, 0.3);
    const sail = (px, pz, a) => { // מ' פנויים בכיוון a
      const s = Math.sin(a), c = Math.cos(a);
      for (let d = 4; d <= SAIL_OUT; d += 4) {
        const qx = px + s * d, qz = pz - c * d;
        if (!deep(qx + c * hw, qz + s * hw) || !deep(qx - c * hw, qz - s * hw) || solid(qx, qz, a, 2.2) || shipAt(qx, qz, 5)) return d - 4;
      }
      return SAIL_OUT;
    };
    let best = null;
    for (let d = 0; d <= 400; d += d < 60 ? 5 : 15) for (let k = 0; k < (d ? 16 : 1); k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.sin(a) * d, pz = z - Math.cos(a) * d;
      if (!deep(px, pz) || shipAt(px, pz, v.info.len * 0.6 + 3)) continue;
      let ok = true, ax = 0, az = 0;
      for (let i = 0; i < 8 && ok; i++) { const b = (i / 8) * Math.PI * 2; ok = deep(px + Math.sin(b) * R, pz - Math.cos(b) * R); if (deep(px + Math.sin(b) * 40, pz - Math.cos(b) * 40)) { ax += Math.sin(b); az -= Math.cos(b); } }
      if (!ok) continue;
      for (const u of list.values()) if (u !== v && (u.p.x - px) ** 2 + (u.p.z - pz) ** 2 < ((u.info.len + v.info.len) * 0.5 + 2) ** 2) { ok = false; break; }
      if (!ok) continue;
      // הכיוון: הכי הרבה מים פנויים קדימה; בשוויון — הרחק מהיבשה
      const away = Math.hypot(ax, az) > 0.5 ? Math.atan2(ax, -az) : v.heading;
      let h = away, free = -1;
      for (let i = 0; i < 16; i++) { const b = away + (i & 1 ? -1 : 1) * ((i + 1) >> 1) * (Math.PI / 8), m = sail(px, pz, b); if (m > free) { free = m; h = b; if (m >= SAIL_OUT) break; } }
      h = Math.atan2(Math.sin(h), Math.cos(h));
      if (solid(px, pz, h, v.info.len * 0.5 + 0.8)) continue;
      if (!best || free > best.free) best = { x: px, z: pz, heading: h, free };
      if (free >= SAIL_MIN) return { x: px, z: pz, heading: h };
    }
    return best && { x: best.x, z: best.z, heading: best.heading };
  }

  function telInto(v, o) {
    o.rpm = Math.round(v.rpm); o.gear = v.gear; o.load = Math.round(v.load * 100) / 100; o.slip = Math.round(skidOf(v) * 100) / 100; o.slipMs = Math.round(v.slip * 100) / 100;
    o.nitro = Math.round((v.nitro / v.ph.nitroCap) * 100) / 100; o.nitroOn = !!v.nitroOn; o.onGround = !!v.onGround; o.brake = Math.round(Math.max(0, Math.min(1, v.controls.foot || v.controls.brake || 0)) * 100) / 100;
    o.speed = v.speed; o.kmh = Math.round(Math.abs(v.speed) * KMH); o.drift = Math.round((v.beta * 180) / Math.PI); o.airborne = !!v.air;
    o.braking = v.controls.brake > 0.1 || !!v.controls.foot; o.brakeLight = brakeLit(v); o.handbrake = !!v.controls.handbrake; o.damage = v.damage; o.inWater = !!v.inWater;
    o.ev = !!v.info.ev; o.kind = v.info.kind; o.ship = v._shipN > 0; o.lights = lightsOn(v); o.siren = !!v.siren && !v.sirenQuiet; o.tier = v.sleep ? 'sleep' : v.tier; o.redline = v.ph.redline;
    // סבב 4: נטיית המרכב במעלות — pitch חיובי = האף למעלה (עלייה), roll חיובי = הצד הימני גבוה יותר
    o.pitch = Math.round(Math.asin(Math.max(-1, Math.min(1, -2 * (v.q.y * v.q.z - v.q.w * v.q.x)))) * 573) / 10;
    o.roll = Math.round(Math.asin(Math.max(-1, Math.min(1, -2 * (v.q.x * v.q.y - v.q.w * v.q.z)))) * 573) / 10;
    // r2-unstuck: upY — רכיב ה-Y של ציר ה"למעלה" של המרכב (1 = ישר, 0 = על הצד, ‎-1 = על הגג). pitch/roll (asin) לא מבחינים
    // בין רכב ישר לרכב הפוך לגמרי (שניהם 0)
    o.upY = Math.round((1 - 2 * (v.q.x * v.q.x + v.q.z * v.q.z)) * 100) / 100;
    return o;
  }
  // עוצמת ההחלקה של הצמיגים 0..1 (המרבית מבין הגלגלים)
  function skidOf(v) {
    let m = 0;
    for (const w of v.wheels || []) if (w.contact && w.skid > m) m = w.skid;
    return Math.max(0, Math.min(1, m));
  }
  // הפנסים "האוטומטיים" (לילה / מזג אוויר) — r6-cpu: נשאל את render פעם אחת בפריים/צעד, לא לכל רכב
  let autoLights = false, autoLightsAt = -1;
  function autoLightsNow() {
    const key = stepNo * 4096 + (frameNo & 4095);
    if (key === autoLightsAt) return autoLights;
    autoLightsAt = key;
    const R = ctx.api('render');
    const w = R && R.weather();
    autoLights = !!(R && (R.isNight() || w === 'fog' || w === 'storm' || w === 'rain' || w === 'snow'));
    return autoLights;
  }
  // אורות הבלם: בלם הרגל (רווח), בלם היד (S בנסיעה), וברוורס — W, שעוצר את הנסיעה לאחור (אצל השחקן הדוושות מתחלפות, physics.js).
  // handbrake בלי keys ובעמידה = רכב מוחזק (שיחה, תסריט) ולא בלימה; במסוק, בסירה ובסוס handbrake הוא לא בלם
  function brakeLit(v) {
    const c = v.controls;
    if (v.destroyed || v.driver === 'none') return false;
    if (c.foot) return true;
    if (c.handbrake && v.info.kind !== 'boat' && v.info.kind !== 'air' && (c.keys || Math.abs(v.speed) > 0.5)) return true;
    return (v.dir < 0 && v.driver === 'player' && c.keys ? c.throttle : c.brake) > 0.1;
  }
  function lightsOn(v) {
    if (v.ph.horse) return false; // לסוס אין פנסים
    if (v.lightsMode != null) return v.lightsMode;
    return autoLightsNow();
  }

  // ---------- עדכון ----------
  function chooseTiers() {
    let fx0 = null, fz0 = null;
    for (let i = 0; i < VL.length; i++) { const v = VL[i]; if (!v || v.driver !== 'player') continue; fx0 = v.p.x; fz0 = v.p.z; break; }
    if (fx0 == null) {
      const P = ctx.api('player');
      const pp = P && (P.positionInto ? P.positionInto(_ppos) : P.position());
      if (pp && Number.isFinite(pp.x)) { fx0 = pp.x; fz0 = pp.z; }
    }
    const cand = _cand;
    cand.length = 0;
    let cx = 0, cz = 0, cl = 0; { const R = ctx.api('render'), c = R && R.camera ? R.camera() : null; if (c && c.matrixWorld) { const e = c.matrixWorld.elements; cx = -e[8]; cz = -e[10]; cl = Math.sqrt(cx * cx + cz * cz); if (cl > 0.3) { cx /= cl; cz /= cl; } else cl = 0; } } // המבט, במישור הרחוב
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      v._d2 = -1;
      if (v.towedBy) { v.tier = 'towed'; continue; }
      if (v.moor) { v._d2 = fx0 == null ? 0 : (v.p.x - fx0) ** 2 + (v.p.z - fz0) ** 2; continue; } // r5-boats: קשורה — בלי פיזיקה, לא תופסת מקום
      let want;
      if (v.forced) want = v.forced;
      else if (v.driver === 'player') want = 'full';
      else if (fx0 == null) want = 'full';
      else { v._d2 = (v.p.x - fx0) ** 2 + (v.p.z - fz0) ** 2; cand.push(v); continue; }
      setTier(v, want);
    }
    // מיון הכנסה במקום Array.sort (מקצה מערך עבודה בכל צעד); byD2 — סדר מלא (בלי שוויון), אז התוצאה אחת
    for (let i = 1; i < cand.length; i++) {
      const v = cand[i];
      let j = i - 1;
      while (j >= 0 && byD2(v, cand[j]) < 0) { cand[j + 1] = cand[j]; j--; }
      cand[j + 1] = v;
    }
    const fullN = FV.k > 0.6 ? 0 : lowQ ? LOW.fullN : FULL_N, // r5-fly: מגובה 45 מ' — אין פיזיקה מלאה לרכבים ברחוב
       fullR = lowQ ? LOW.fullR : FULL_R;
    let n = 0;
    for (let i = 0; i < cand.length; i++) {
      const v = cand[i];
      // r4: רכב שנפגע עכשיו (knockT) נשאר בפיזיקה מלאה עד שנרגע — בפשוטה (קינמטית) הדחיפה הצידה נמחקת, והרכב החונה כמעט לא זז
      // קצב נמוך? מחוץ לתמונה — יותר מ-~70 מעלות מכיוון המבט
      let slow = v.easyT > simT && v.driver === 'ai' && !(v.knockT > simT) && !v.towing && !v.rig && !v.siren && !v.ph.boat && v.info.kind !== 'air';
      if (slow) {
        const h = v._slow ? SLOW.hyst : 0, dx = v.p.x - fx0, dz = v.p.z - fz0, out = cl > 0 && dx * cx + dz * cz < 0.34 * Math.sqrt(v._d2), r = (out ? SLOW.RB : SLOW.R) - h;
        slow = v._d2 > r * r;
      }
      v._slow = slow;
      // רכב בקצב נמוך עדיין תופס את המקום שלו במכסה: אחרת ניידת במרדף רחוק הייתה עוברת לפיזיקה מלאה במקומו, ונוסעת אחרת
      const slot = !v.sleep && (v.knockT > simT || (n < fullN && v._d2 < fullR * fullR)), full = slot && !slow;
      if (slot) n++;
      setTier(v, full || v.sleep ? 'full' : 'simple');
    }
  }
  const KNOCK_T = 3; // שנ' בפיזיקה מלאה אחרי התנגשות רכב ברכב
  const _cand = [];
  const _ppos = {};
  // r6-cpu: מחזירים -1/1 (מספר שלם) — הפרש של מספרים עשרוניים הוקצה כ"קופסה" בכל השוואה של המיון
  const byD2 = (a, b) => (a._d2 < b._d2 ? -1 : a._d2 > b._d2 ? 1 : a.id < b.id ? -1 : 1);
  // מפתח מספרי לזוג (במקום מחרוזת 'v1|v2' בכל בדיקה)
  const numOf = (v) => v._num || (v._num = Number(String(v.id).slice(1)) || 0);
  function setTier(v, t) {
    if (v.tier === t) return;
    if (t === 'full' && v.tier === 'simple') {
      for (const w of v.wheels) { w.c = v.ph.comp0; w.contact = true; }
      v.w.set(0, v.w.y, 0);
    }
    v.tier = t;
  }

  // הרכב על המשטח של הגרר (2.3.3): towK — כמה הוא כבר עלה. 1 — יושב על המשטח וקשור; פחות — בדרך: מהקרקע שמאחור, ברמפות, אל המשטח.
  // הציר הקדמי עולה ראשון, והרכב נוטה לפי שני הצירים. חיבור בלי slide — ישר על המשטח
  const RAMP = 3.1, _tw = { p: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion() };
  const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
  // האורך הגדול ביותר שנכנס: רגיל — 6 מ'. גרר עם משטח ארוך (turbo_flatbed, ‏6.3 מ' מהכננת ועד הקצה) נושא גם אמבולנס, עד 6.6 מ'
  // BED_NOSE — מהתחלת המשטח ועד חזית הרכב הטעון (לפי האורך הרשום). פגושים בולטים עד 15 ס"מ ממנו, ולכן נשאר רווח של 10 ס"מ לפחות מהכננת ומהארגזים
  const BED_NOSE = 0.86;
  const bedMax = (t) => { const d = t.info.d, room = d.L - (d.hood + d.ws + d.roof + 0.1 + 0.62); return room >= 6.2 ? Math.min(6.6, room + 0.3) : 6; };
  const towEndZ = (t, v) => t.info.len / 2 + RAMP + v.info.wb / 2 + 0.25; // המרכז של הרכב כשהוא עוד כולו על הקרקע, מאחורי הרמפות
  // מלבן פנוי? hw, hl — חצי רוחב וחצי אורך. קירות, מעקות, עצים, רכבים אחרים, מים ומדרגה בקרקע
  const _probe = { p: { x: 0.5, z: 0.5 }, info: { len: 0.5 }, driver: 'player', _tool: null, _sx: null }, _pn = [];
  function boxFree(x, z, h, hw, hl, y, a, b) {
    const R = Math.hypot(hw, hl) + 0.2, W = ctx.api('world');
    if (boxHits(statics.near(x - R, x + R, z - R, z + R, _pn), x, z, h, hw, hl, y)) return false;
    _probe.p.x = x; _probe.p.z = z; _probe.info.len = R * 2;
    const ex = tg && tg.inside(x, z) ? null : queryExtra(_probe);
    if (ex && boxHits(ex, x, z, h, hw, hl, y)) return false;
    for (const o of list.values()) {
      if (o === a || o === b || o.towedBy) continue;
      const q = originOf(o, _v), r = R + o.info.len; if ((q.x - x) ** 2 + (q.z - z) ** 2 > r * r || Math.abs(q.y - y) > 3) continue;
      const c = Math.cos(o.heading), s = Math.sin(o.heading), w = o.info.w / 2, l = o.info.len / 2;
      const P = { pts: [[w, l], [-w, l], [-w, -l], [w, -l]].flatMap(([i, j]) => [q.x + i * c - j * s, q.z + i * s + j * c]), base: y, top: y + 2 };
      P.minX = Math.min(P.pts[0], P.pts[2], P.pts[4], P.pts[6]); P.maxX = Math.max(P.pts[0], P.pts[2], P.pts[4], P.pts[6]); P.minZ = Math.min(P.pts[1], P.pts[3], P.pts[5], P.pts[7]); P.maxZ = Math.max(P.pts[1], P.pts[3], P.pts[5], P.pts[7]);
      if (boxHits([P], x, z, h, hw, hl, y)) return false;
    }
    if (W.isWater) for (const k of [-1, 0, 1]) { const px = x + Math.sin(h) * hl * k, pz = z - Math.cos(h) * hl * k; if (W.isWater(px, pz) && !(W.deckAt && W.deckAt(px, pz) != null)) return false; }
    return true;
  }
  // כמה הגרר צריך להתקדם כדי שהרכב ירד על קרקע פנויה (api.towRoom). המשטח יוצא מתחת לרכב, ולכן לא יותר מאורך ההחלקה (ועוד מה שרכב ארוך בולט מאחור)
  function towRoom(t, v) {
    const o = originOf(t, new THREE.Vector3()), h = t.heading, fx = Math.sin(h), fz = -Math.cos(h), half = t.info.len / 2, d = t.info.d;
    const end = towEndZ(t, v), tail = end + v.info.len / 2 + 0.3, zs = d.hood + d.ws + d.roof + 0.1 - half + BED_NOSE + (d.bedNose || 0) + v.info.len / 2, max = end - zs + Math.max(0, zs + v.info.len / 2 - half - 0.5); // רכב ארוך בולט מהמשטח: הגרר מתקדם גם את הבליטה
    const back = (r) => { const m = (half + tail) / 2 - r; return boxFree(o.x - fx * m, o.z - fz * m, h, v.info.w / 2 + 0.15, (tail - half) / 2, o.y, t, v); };
    if (back(0)) return 0;
    for (let r = 0.5; r < max + 0.5; r += 0.5) {
      const q = Math.min(r, max), m = half + (q + 0.5) / 2;
      if (!boxFree(o.x + fx * m, o.z + fz * m, h, t.info.w / 2 + 0.1, (q + 0.5) / 2, o.y, t, v)) return -1;
      if (q === max || back(q)) return q;
    }
    return -1;
  }
  // הורדה ליד קיר: הגרר מתקדם ישר לפי ההתקדמות של ההורדה (towK), בלי קשר לדוושות
  function rollTow(t, dt) {
    const fx = Math.sin(t.towRH), fz = -Math.cos(t.towRH), o = originOf(t, _tw.c), k = t.towK == null ? 1 : t.towK;
    const at = (o.x - t.towRX) * fx + (o.z - t.towRZ) * fz, sp = Math.max(0, Math.min(3, (t.towRoll * (1 - k) - at) / dt));
    setTier(t, 'full'); t.vel.x = fx * sp; t.vel.z = fz * sp; t.w.y = 0; t.still = 0; // הצעד הפשוט נוסע לפי speed ולא לפי vel
  }
  function stepTow(t, v) {
    const d = t.info.d, deckY = d.gc + 1.02, half = d.L / 2;
    const zs = d.hood + d.ws + d.roof + 0.1 - half + BED_NOSE + (d.bedNose || 0) + v.info.len / 2; // החזית — מאחורי מגן הראש והכננת
    const k = t.towK == null ? 1 : t.towK, wb = v.info.wb;
    let x = 0, y = deckY, z = zs, pitch = 0;
    if (k < 1) {
      z = t.towZ0 + (zs - t.towZ0) * k; x = t.towX0 * Math.max(0, 1 - k * 4);
      const h = (q) => deckY * Math.max(0, Math.min(1, (half + RAMP - q) / RAMP));
      const zf = z + (t.towFlip ? -v.info.zR : v.info.zF), yf = h(zf), yr = h(zf + wb); // הציר שקרוב לגרר, והשני
      y = yf + ((yr - yf) * (z - zf)) / wb; pitch = Math.atan2(yf - yr, wb);
    }
    const o = originOf(t, _tw.c), q = _tw.q.copy(t.q);
    if (pitch) q.multiply(_tw.q2.setFromAxisAngle(AX, pitch));
    if (t.towFlip) q.multiply(_tw.q2.setFromAxisAngle(AY, Math.PI));
    _tw.p.set(x, y, z).applyQuaternion(t.q).add(o);
    if (k < 0.2 && t.towQ0) { // מהמקום שבו הרכב עמד — מתיישרים בהדרגה
      const w = k / 0.2, u = w * w * (3 - 2 * w);
      _tw.p.lerpVectors(t.towP0, _tw.p, u); q.slerpQuaternions(t.towQ0, q, u);
    }
    v.q.copy(q);
    v.p.set(0, v.ph.comY, v.ph.comZ).applyQuaternion(v.q).add(_tw.p);
    v.vel.copy(t.vel); v.w.copy(t.w);
    v.speed = t.speed; v.heading = t.towFlip ? t.heading + Math.PI : t.heading;
    for (const w of v.wheels) { w.contact = false; w.sLen = v.ph.susp; w.spinV = 0; }
  }

  // r9-mygarage: מבחן אמיתי לשדרוגים — אותה פיזיקה שנוהגים בה, על כביש ישר וריק בזיכרון: 0–100 בשניות ובלימה מ-100 במטרים. ~10 מ"ש, ונשמר
  const runs = new Map(), FLAT = { begin() {}, hole: null, height: () => 0, heights(B, n) { for (let i = 0; i < n; i++) B[i * 4 + 3] = 0; }, info(x, z, y, out) { const o = out || {}; o.nx = 0; o.ny = 1; o.nz = 0; o.mu = 1; o.surf = 'road'; o.bridge = null; o.water = null; o.fakeFloor = false; return o; }, water: () => null, setCurrent() {}, onBridgeRoad: () => false, deck: () => null };
  function runTest(type, upg = {}) {
    const id = resolveType(type), info = id && mkInfo(id); if (!info || info.kind === 'boat' || info.kind === 'air' || info.form === 'tractor') return null;
    const u = { engine: upg.engine || 0, brakes: upg.brakes || 0, grip: upg.grip || 0, nitro: 0 }, key = id + ':' + u.engine + u.brakes + u.grip; if (runs.has(key)) return runs.get(key);
    let out = null; const was = warming; warming = true;
    try {
      const v = record('run', id, info, 'player', '#ffffff', null, null, 0), S = { ground: FLAT, t: 0, sea: 0, wind: null, swell: null, emit() {}, hit() {}, damage() {}, emitHit() {}, lift: () => 0 }; v.upg = u; v.ph = derive(info, u); initDyn(v, { x: 0, z: 0, heading: 0 }, FLAT);
      const step = (c, end, max) => { Object.assign(v.controls, ZERO, c); let k = 0; for (; k < max && !end(); k++) { S.t += 1 / 60; stepFull(v, 1 / 60, S); v.heading = headingOfQ(v.q); } return k / 60; };
      step({}, () => false, 30); const goal = info.vmax * 3.6 > 235 ? 200 : info.vmax * 3.6 > 112 ? 100 : 50, /* ספורט: 0–100 מוגבל באחיזה, הכוח מורגש עד 200 */ t = step({ throttle: 1, keys: 1 }, () => v.speed * 3.6 >= goal, 2400); if (v.speed * 3.6 < goal) out = null; else { const x = v.p.x, z = v.p.z, k = (goal / 3.6 / v.speed) ** 2; step({ brake: 1, keys: 1 }, () => v.speed < 0.4, 900); out = { goal, sec: Math.round(t * 10) / 10, stop: Math.round(Math.hypot(v.p.x - x, v.p.z - z) * k * 10) / 10 }; }
    } catch (e) { ctx.warn && ctx.warn('runTest', e && e.message); } warming = was; runs.set(key, out); return out;
  }

  // סבב 4 (GC): "חימום" של הפיזיקה — פעם אחת, במסך הטעינה (prewarm). V8 ממטב את הצעד המלא לפי הענפים שכבר רצו בו; ענף שרץ
  // לראשונה באמצע המשחק (קפיצה, בלם יד, ניטרו, גשר, מים, מכה…) זרק את הקוד הממוטב, והרכב חזר לשניות של קוד מפורש שמקצה
  // כל מספר (נמדד: 8 פעמים ב-15 שנ' נהיגה). כאן כמה רכבים זמניים, מחוץ לרשימה ובלי אירועים (warming), עוברים בכל הענפים.
  // לא נוגע במצב המשחק: בלי מספרי רכב, בלי אקראיות ובלי ציור
  function warmJit() {
    const W = ctx.api('world'), D = W && W.data && W.data();
    const spots = [[2000, 2000]];
    const br = D && D.roads && Array.isArray(D.roads.edges) ? D.roads.edges.find((e) => e.bridge && e.pts && e.pts.length > 1) : null;
    if (br) { const a = br.pts[(br.pts.length - 1) >> 1], b = br.pts[((br.pts.length - 1) >> 1) + 1]; spots.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
    spots.push([200, 1400]); // המפרץ — מים
    const wall = [[-3, -9], [3, -9], [3, -6], [-3, -6]];
    warming = true;
    try {
      const mk = (type, driver) => {
        const v = record('w' + type, type, mkInfo(type), driver, '#ffffff', null, null, 0);
        v.ph = derive(v.info, v.upg);
        initDyn(v, { x: 2000, z: 2000, heading: 0 }, ground);
        return v;
      };
      const cars = [mk('sedan', 'player'), mk('truck', 'ai'), mk('ev', 'ai'), mk('sport', 'none'), mk(BIKES[0], 'player')];
      const C0 = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0, keys: 0 };
      const P = [ // הדוושות: גז, גז+הגה+ניטרו, בלם יד בפנייה, דריפט, בלם, רוורס, בלם יד ישר, בלי כלום, הפוך על הצד
        { throttle: 1, keys: 1 }, { throttle: 1, steer: 0.7, boost: 1, keys: 1 }, { handbrake: 1, steer: 0.8, keys: 1 }, { throttle: 0.8, steer: 0.9, keys: 1 },
        { brake: 1, keys: 1 }, { brake: 0.6, steer: -0.4 }, { handbrake: 1 }, { reverse: 1, throttle: 0.5 }, {}, { keys: 1 },
      ];
      for (const at of spots) for (const v of cars) for (let k = 0; k < P.length; k++) {
        if (at !== spots[0] && v !== cars[0]) continue; // גשר ומים — רכב אחד מספיק
        ground.setCurrent(null); ground.info(at[0], at[1], null);
        place(v, { x: at[0], z: at[1], heading: 0.4 * k }, ground);
        Object.assign(v.controls, C0, P[k]);
        const sp = k === 7 ? -2 : k >= 8 ? 0.5 : 9 + k * 2;
        v.speed = sp; v.vel.set(Math.sin(v.heading) * sp + (k === 3 ? 6 : 0), 0, -Math.cos(v.heading) * sp);
        v.dir = 1; v.gear = 1 + (k % 3); v.shift = 0; v.inWater = false; v.waterKill = false; v.damage = 0;
        if (k === 1) { v.p.y += 1.2; v.w.set(0.3, 0.2, 0.4); } // באוויר ונחיתה
        if (k === 9) { v.q.set(0, 0, 0.8, 0.6); v.flipT = 1.98; } // על הצד — מתיישר
        for (let n = 0; n < (k === 1 ? 26 : k === 3 ? 9 : 3); n++) {
          if (k === 3) { // החלקה לשני הצדדים, עם סיבוב לתוכה ונגדה (דריפט, ESC)
            const lat = n & 1 ? 16 : 6, sd = n & 2 ? -1 : 1;
            v.vel.set(Math.sin(v.heading) * sp + Math.cos(v.heading) * lat * sd, 0, -Math.cos(v.heading) * sp + Math.sin(v.heading) * lat * sd);
            v.w.set(0, n % 3 ? sd : -sd, 0); v.driftT = 0;
          }
          ground.setCurrent(null);
          stepFull(v, 1 / 60, E);
          const ox = v.p.x, oz = v.p.z;
          if (n === 2) collideStatic(v, statics, E, [{ pts: new Float64Array(wall.flatMap(([a, b]) => [ox + a, oz + b + 5])), minX: ox - 3, maxX: ox + 3, minZ: oz - 4, maxZ: oz - 1, h: 9, base: v.p.y - 2, top: v.p.y + 7, id: 'w', kind: 'building', _mk: 0 }]);
          else collideStatic(v, statics, E, null);
          v.heading = headingOfQ(v.q);
        }
        v.tier = 'simple'; v.w.set(0, 0, 0);
        for (let n = 0; n < 3; n++) { ground.setCurrent(null); stepSimple(v, 1 / 60, E); }
        v.tier = 'full';
        const o = cars[(cars.indexOf(v) + 1) % cars.length];
        o.p.copy(v.p); o.p.x += 1; collidePair(v, o, E);
        o.p.x += 30; collidePair(v, o, E);
      }
    } catch (e) { console.warn('vehicles: warmJit', e); }
    warming = false;
    ground.setCurrent(null);
  }

  // הרשת של התנגשויות רכב־רכב: ‏-1400..5600 מ' בשני הצירים (העיר 0..4000 + ים), תאים של 14 מ' (מיושרים ל-0 כמו קודם)
  const G_CELL = 14, G_OFF = 100, G_N = 500;
  const gI = (x) => { const i = Math.floor(x / G_CELL) + G_OFF; return i < 0 ? 0 : i >= G_N ? G_N - 1 : i; };
  const gCell = (i, j) => i * G_N + j;
  const _gHead = new Int32Array(G_N * G_N), _gTail = new Int32Array(G_N * G_N), _gStamp = new Int32Array(G_N * G_N).fill(-1);
  let _gNext = new Int32Array(256);
  const _gV = [];
  // גל־העל של הסערה לסירות: מה ש-render מצייר (waveAt לפי clock.t), ועוד גל של משימה (setWave — "גל ענק" של m23)
  let waveR = null, waveT = 0, waveX = null;
  const swellFn = (x, z) => (waveR ? Number(waveR.waveAt(x, z, waveT)) || 0 : 0) + (waveX ? Number(waveX(x, z, waveT)) || 0 : 0);
  const readSlow = (v, b) => { b[0] = v.p.x; b[1] = v.p.y; b[2] = v.p.z; b[3] = v.q._x; b[4] = v.q._y; b[5] = v.q._z; b[6] = v.q._w; b[7] = v.heading; };
  function showSlow(v, n) { // n מתוך SLOW.N: בין המקום הקודם לחדש. באחרון — בדיוק המחושב
    const a = v._s0, b = v._s1, k = n / SLOW.N;
    if (n >= SLOW.N) { v.p.set(b[0], b[1], b[2]); v.q.set(b[3], b[4], b[5], b[6]); v.heading = b[7]; } else {
      v.p.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
      const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -k : k, x = a[3] * (1 - k) + b[3] * s, y = a[4] * (1 - k) + b[4] * s, z = a[5] * (1 - k) + b[5] * s, w = a[6] * (1 - k) + b[6] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
      v.q.set(x * l, y * l, z * l, w * l);
      let d = b[7] - a[7]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; v.heading = a[7] + d * k;
    }
    v._ux = v.p.x; v._uz = v.p.z;
  }
  let lowQ = false, stepNo = 0, testMode = false, frameNo = 0;
  // קצה העולם (r8-north, shared/world_edge.js): לפני חגורת היער מאטים את מה שנוסע החוצה, ומסובבים את הרכב בעדינות חזרה. בלי הקצאות
  const _edge = { d: 0, nx: 0, nz: 0 }, _eq = new THREE.Quaternion(), _eu = new THREE.Vector3(0, 1, 0), _ef = new THREE.Vector3(); let edgeT = -99;
  function holdEdge(v, dt) {
    const E1 = _edge, k = Math.min(1, (EDGE.soft - E1.d) / (EDGE.soft - EDGE.stop)), out = -(v.vel.x * E1.nx + v.vel.z * E1.nz), max = 16 * (1 - k), sp = Math.sqrt(v.vel.x * v.vel.x + v.vel.z * v.vel.z);
    if (out > max) { const c = (out - max) * Math.min(1, dt * 9); v.vel.x += E1.nx * c; v.vel.z += E1.nz * c; }
    if (E1.d < EDGE.stop) { const c = dt * Math.min(9, 2 + (EDGE.stop - E1.d) * 1.5); v.vel.x += E1.nx * c; v.vel.z += E1.nz * c; }
    // הכיוון של החרטום מול הכיוון פנימה: מסתובבים לצד הקרוב, לפי המהירות (רכב עומד לא מסתובב במקום)
    _ef.set(0, 0, -1).applyQuaternion(v.q); const face = _ef.x * E1.nx + _ef.z * E1.nz;
    if (out > 0.4 && face < 0.35 && sp > 0.8) { const side = _ef.x * E1.nz - _ef.z * E1.nx > 0 ? -1 : 1, a = side * 1.5 * k * Math.min(1, sp / 5) * dt; _eq.setFromAxisAngle(_eu, a); v.q.premultiply(_eq); const c = Math.cos(a), s = Math.sin(a), vx = v.vel.x; v.vel.x = vx * c + v.vel.z * s; v.vel.z = -vx * s + v.vel.z * c; }
    if (out > 1 && k > 0.25 && simT - edgeT > 12) { edgeT = simT; ctx.emit('world:edge', { x: v.p.x, z: v.p.z }); }
  }
  function update(dt) {
    const t0 = performance.now();
    simT += dt;
    if (trunks.size) tickTrunks(dt);
    ground.begin();
    stepNo++;
    packVL();
    { const R = ctx.api('render'); lowQ = !!(R && R.quality && R.quality() === 'low') && !testMode;
      waveR = R && typeof R.waveAt === 'function' ? R : null; waveT = ctx.clock ? ctx.clock.t : simT; E.wind = R && typeof R.wind === 'function' ? R.wind(E.wind || {}) : null; E.swell = waveR || waveX ? swellFn : null; }
    chooseTiers();
    air.update(dt);
    // 1) צעד לכל רכב פעיל
    const halfR2 = LOW.halfR * LOW.halfR;
    // r6-cpu (בקשת המתאם, clock.catchUp של r6-flow): בצעד "השלמה" (עוד צעד באותו פריים — מחשב איטי) רכב פשוט רחוק
    // מ-140 מ' לא מחושב; הזמן נצבר ומשולב בצעד האמיתי הבא (האחרון בפריים), כך שהתנועה רציפה — הציור מאנטרפל בין
    // הצעדים. בבדיקות (צעדים ידניים) catchUp תמיד false — אין שינוי
    const catchUp = !!(ctx.clock && ctx.clock.catchUp);
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      v.prevP.copy(v.p); v.prevQ.copy(v.q);
      v._coast = false; v._rest = false;
      if (v.moor) { stepMoor(v); continue; }
      if (v.towRoll > 0 && v.towing) { v.sleep = false; rollTow(v, dt); }
      if (v.sleep || v.kin || v.tier === 'towed') continue;
      if (v.info.kind === 'air') { air.stepOne(v, dt); if (!(v.p.x - v.p.x === 0 && v.p.y - v.p.y === 0 && v.p.z - v.p.z === 0)) { v.p.copy(v.prevP); v.vel.set(0, 0, 0); } continue; }
      if (v._sk > 0) { // באמצע צעד גס: ממשיכים אל המקום שחושב. הוזז מבחוץ, נפגע או הוחלף נהג — ממשיכים מהמקום שבו הוא נראה
        if (v.p.x === v._ux && v.p.z === v._uz && v.tier === 'simple' && v.driver === 'ai') { showSlow(v, ++v._sk); if (v._sk >= SLOW.N) v._sk = 0; v._coast = true; continue; }
        v._sk = 0;
      }
      if (catchUp && v.tier === 'simple' && !v._slow && v._d2 > halfR2 && !v.towing && v._skipDt < 0.2) {
        v._skipDt += dt;
        v._coast = true;
        continue;
      }
      // איכות נמוכה: רכב פשוט רחוק — כל צעד שני (לפי הזוגיות של המספר שלו) רק ממשיך לפי המהירות. לא ניידת: בצעד המדולג אין בלימה
      // ואין היגוי, כלומר חצי מהכוח של שניהם — ניידת במרדף נכנסה בכל פנייה חדה לפינת הבניין, ולא הגיעה אף פעם
      if (lowQ && v.tier === 'simple' && !v._slow && v._d2 > halfR2 && !v.towing && !(v.info.siren && v.keen !== false) && ((stepNo + numOf(v)) & 1)) {
        v.p.x += v.vel.x * dt; v.p.z += v.vel.z * dt;
        v._coast = true;
        continue;
      }
      ground.setCurrent(null);
      if (v.rig) v.rig.step(v, dt, E); // r5-careers: רכב עם נהיגה משלו (setRig)
      else if (v.tier === 'full') stepFull(v, dt, E);
      else if (v._slow && !v._fine && (stepNo + numOf(v)) % SLOW.N === 0) { // הצעדים מפוזרים: כל רכב בתורו
        readSlow(v, v._s0 || (v._s0 = new Float64Array(8))); stepSimple(v, dt * SLOW.N + v._skipDt, E); v._sk = v._rest ? 0 : 1;
      } else { const sdt = dt + v._skipDt; stepSimple(v, sdt, E); }
      v._skipDt = 0;
      if (v.driver === 'player' && !v.ph.boat && edgeAt(v.p.x, v.p.z, _edge) && _edge.d < EDGE.soft) holdEdge(v, dt); // קצה העולם (r8-north)
      if (!(v.p.x - v.p.x === 0 && v.p.y - v.p.y === 0 && v.q._w - v.q._w === 0)) { // לא סופי (Number.isFinite מקצה)
        // הגנה: מצב לא תקין → חוזרים לנקודה האחרונה
        v.p.copy(v.prevP); v.q.copy(v.prevQ); v.vel.set(0, 0, 0); v.w.set(0, 0, 0); v._sk = 0;
      }
    }
    for (let vi = 0; vi < VL.length; vi++) { const v = VL[vi]; if (!v || !v.towing) continue; const c = list.get(v.towing); if (c) stepTow(v, c); }
    // 2) התנגשויות: סטטי
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      if (v.sleep || v.kin || v.tier === 'towed' || v._coast || v._rest || v.info.kind === 'air') continue;
      collideStatic(v, statics, E, staticExtra(v));
      if (v.driver === 'player') { if (v.ph.boat) hitShips(v); else { hitTrains(v); if (v.speed) { const m = v.mud < 0 ? 1 : v.mud; v.mud = Math.min(1.35, m + (Math.abs(v.speed) * dt) / (m < 1 ? 4000 : 20000)); } } }
      if (v.tier === 'full') v.heading = headingOfQ(v.q);
      else if (v._sk === 1) { readSlow(v, v._s1 || (v._s1 = new Float64Array(8))); showSlow(v, 1); }
    }
    // 3) רכב מול רכב (רשת מרחבית, תאים של 14 מ')
    // r6-cpu: רשת שטוחה במערכים קבועים (ראש/זנב/stamp לכל תא, "הבא" לכל רכב) — במקום Map של רשימות (9 חיפושים במפה
    // לכל רכב בכל צעד). אותם תאים ואותו סדר מעבר (לפי סדר הרכבים), כמו קודם; מחוץ לגבולות הרשת — התא שבקצה (הבדיקה
    // המדויקת של המרחק אחר כך ממילא)
    const vArr = _gV;
    vArr.length = 0;
    if (_gNext.length < list.size) _gNext = new Int32Array(Math.max(256, list.size * 2));
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      if (v.tier === 'towed' || (v.info.kind === 'air' && (v.driver !== 'none' || !v.A.ground))) continue; // כלי טיס בטיסה — לא פוגע ברכבים; חונה — מכשול רגיל
      const idx = vArr.length;
      vArr.push(v);
      const c = gCell(gI(v.p.x), gI(v.p.z));
      _gNext[idx] = -1;
      if (_gStamp[c] !== stepNo) { _gStamp[c] = stepNo; _gHead[c] = idx; } else _gNext[_gTail[c]] = idx;
      _gTail[c] = idx;
    }
    // זוג שכבר נבדק בצעד הזה: r6-cpu — במקום Set של מפתחות (מספרים גדולים → הקצאה לכל זוג), כל רכב זוכר את מי
    // שכבר בדק אותו מהצד השני (v בודק את o → v נכנס ל-o._seen; כש-o יבדוק — ידלג על v). אותה סמנטיקה בדיוק.
    for (let i = 0; i < VL.length; i++) { const v = VL[i]; if (!v) continue; if (v._seen) v._seen.length = 0; else v._seen = []; }
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      if (v.sleep || v.kin || v.tier === 'towed' || v.info.kind === 'air') continue;
      if (v._sk > 1) continue; // באמצע צעד גס: בודק בצעד המחושב שלו (מי שקרוב ומחושב בכל צעד — בודק מולו בכל צעד)
      const ci = gI(v.p.x), cj = gI(v.p.z);
      const seen = v._seen;
      const i0 = ci > 0 ? ci - 1 : 0, i1 = ci < G_N - 1 ? ci + 1 : G_N - 1, j0 = cj > 0 ? cj - 1 : 0, j1 = cj < G_N - 1 ? cj + 1 : G_N - 1;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const c = gCell(i, j);
        if (_gStamp[c] !== stepNo) continue;
        for (let k = _gHead[c]; k >= 0; k = _gNext[k]) {
          const o = vArr[k];
          if (o === v) continue;
          if (seen.length && seen.includes(o)) continue;
          o._seen.push(v);
          const rr = (v.info.len + o.info.len) * 0.5 + 0.5 + (v._tool ? v._tool.r : 0) + (o._tool ? o._tool.r : 0);
          if ((v.p.x - o.p.x) ** 2 + (v.p.z - o.p.z) ** 2 > rr * rr) continue;
          const dv = collidePair(v, o, E);
          if (dv > 0 && o.sleep) wake(o);
          if (dv > 1) {
            if (o.tier === 'simple') setTier(o, 'full');
            if (v.tier === 'simple') setTier(v, 'full');
            o.knockT = v.knockT = simT + KNOCK_T;
          } else if (o.tier === 'simple' && dv > 0) o.tier = 'full';
        }
      }
    }
    // 4) שינה: חונים שעצרו
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      if (v.sleep || v.kin || v.tier === 'towed') continue;
      const c = v.controls;
      const idle = v.driver === 'none' && !c.throttle && v.vel.lengthSq() < 0.0025 && v.w.lengthSq() < 0.0004 && !v.air && !v.towing;
      v.still = idle ? (v.still || 0) + dt : 0;
      if (v.still > 0.6) { v.sleep = true; v.vel.set(0, 0, 0); v.w.set(0, 0, 0); v.speed = 0; }
    }
    const ms = performance.now() - t0;
    perf.ring[perf.n++ % perf.ring.length] = ms;
  }

  // קרון רכבת מול הרכב של השחקן (קודם נסעו דרך הצד של הרכבת): קופסה מסובבת שזזה — פותרים במערכת הייחוס של הקרון
  // (מחסירים את מהירותו ומחזירים אחרי), כך שרכבת נוסעת גוררת ודוחפת, ורכבת עומדת היא קיר
  const _wag = [], NO_STATIC = { near: (a, b, c, d, out) => { out.length = 0; return out; } };
  const _wagP = { pts: new Float64Array(8), minX: 0, maxX: 0, minZ: 0, maxZ: 0, h: 4, base: 0, top: 0, id: 'train', kind: 'train' }, _wagL = [_wagP];
  function hitTrains(v) {
    const Tr = ctx.api('traffic');
    if (!Tr.trainsNear || v.ph.boat) return;
    _wag.length = 0;
    Tr.trainsNear(v.p.x, v.p.z, v.info.len * 0.5 + 16, _wag);
    for (let i = 0; i < _wag.length; i++) {
      const w = _wag[i], yb = v.p.y - v.ph.comY;
      if (yb + v.info.h < w.y + 0.3 || yb > w.y + w.h) continue; // מתחת לגשר הרכבת / מעליה
      const c = Math.cos(w.heading), s = Math.sin(w.heading), a = w.w / 2, b = w.len / 2, P = _wagP, q = P.pts;
      q[0] = w.x + a * c - b * s; q[1] = w.z + a * s + b * c; q[2] = w.x + a * c + b * s; q[3] = w.z + a * s - b * c;
      q[4] = w.x - a * c + b * s; q[5] = w.z - a * s - b * c; q[6] = w.x - a * c - b * s; q[7] = w.z - a * s + b * c;
      P.minX = Math.min(q[0], q[2], q[4], q[6]); P.maxX = Math.max(q[0], q[2], q[4], q[6]);
      P.minZ = Math.min(q[1], q[3], q[5], q[7]); P.maxZ = Math.max(q[1], q[3], q[5], q[7]);
      P.base = w.y; P.top = w.y + w.h;
      const tx = s * (w.v || 0), tz = -c * (w.v || 0);
      v.vel.x -= tx; v.vel.z -= tz;
      collideStatic(v, NO_STATIC, E, _wagL);
      v.vel.x += tx; v.vel.z += tz;
    }
  }
  // סירה של השחקן מול אונייה או המעבורת (קודם שטו דרך הסיפון): כמו קרון, אבל המתאר צר בחרטום
  const _shipP = { pts: new Float64Array(12), minX: 0, maxX: 0, minZ: 0, maxZ: 0, h: 9, base: -3, top: 9, id: 'ship', kind: 'ship' }, _shipL = [_shipP], _shipF = [0.5, -0.5, 0.5, 0.32, 0.28, 0.5, -0.28, 0.5, -0.5, 0.32, -0.5, -0.5]; // (ימין, קדימה) ביחידות רוחב / אורך. חרטום קטום: על חוד הסירה "רכבה" והאונייה עלתה עליה
  // יש מים עמוקים ופנויים בצד הזה, מהדופן של הסירה והלאה? (רציף, מזח, שובר גלים, חוף — לא)
  function openSide(v, nx, nz) {
    const W = ctx.api('world'), r = v.heading, e = Math.abs(nx * Math.cos(r) + nz * Math.sin(r)) * v.info.w * 0.5 + Math.abs(nx * Math.sin(r) - nz * Math.cos(r)) * v.info.len * 0.5;
    for (const q of [-0.4, 0, 0.4]) for (const d of [e + 0.5, e + 1.4]) { // שלוש נקודות לרוחב, קרוב וקצת רחוק יותר
      const x = v.p.x + nx * d - nz * q * v.info.len, z = v.p.z + nz * d + nx * q * v.info.len;
      if (!W.isWater(x, z) || W.heightAt(x, z) > -0.7 || (W.deckAt && W.deckAt(x, z) != null)) return false;
    }
    return true;
  }
  const BOW_PUSH = 0.07; // מ' לצעד (עד 4 מ'/שנ', מתחיל בעדינות)
  function hitShips(v) {
    const Tr = ctx.api('traffic');
    if (!Tr.shipsNear) return;
    if (v._shipN > 0) v._shipN--; // צעדים מאז המגע האחרון (telemetry.ship — ההנחיה "R" של rescue)
    _wag.length = 0;
    Tr.shipsNear(v.p.x, v.p.z, v.info.len * 0.5 + 2, _wag);
    for (let i = 0; i < _wag.length; i++) {
      const w = _wag[i], c = Math.cos(w.heading), s = Math.sin(w.heading), P = _shipP, q = P.pts;
      P.minX = P.minZ = Infinity; P.maxX = P.maxZ = -Infinity;
      for (let k = 0; k < 6; k++) {
        const a = _shipF[k * 2] * w.w, b = _shipF[k * 2 + 1] * w.len, x = w.x + a * c + b * s, z = w.z + a * s - b * c;
        q[k * 2] = x; q[k * 2 + 1] = z;
        if (x < P.minX) P.minX = x; if (x > P.maxX) P.maxX = x; if (z < P.minZ) P.minZ = z; if (z > P.maxZ) P.maxZ = z;
      }
      const tx = s * w.v, tz = -c * w.v, px = v.p.x, pz = v.p.z;
      v.vel.x -= tx; v.vel.z -= tz;
      collideStatic(v, NO_STATIC, E, _shipL);
      v.vel.x += tx; v.vel.z += tz;
      // נגיעה בחרטום: גל החרטום מסיט הצידה (לצד שאליו כבר נוטים), אחרת אונייה בתנועה דוחפת את הסירה לפניה ואין איך לצאת
      if (v.p.x !== px || v.p.z !== pz) { if (!(v._shipN > 0)) v._bowK = 0; v._shipN = 30; } // הסירה מקפצת — ממשיכים גם בין מגע למגע
      if (v._shipN > 0) {
        const dx = v.p.x - w.x, dz = v.p.z - w.z, side = dx * c + dz * s, al = dx * s - dz * c;
        if (al > w.len * 0.32 && al < w.len * 0.5 + v.info.len && Math.abs(side) < w.w * 0.5 + v.info.w) {
          const d0 = side < 0 ? -1 : 1, d = openSide(v, c * d0, s * d0) ? d0 : openSide(v, -c * d0, -s * d0) ? -d0 : 0;
          if (d) { v._bowK = Math.min(1, (v._bowK || 0) + 0.04); const k = d * BOW_PUSH * v._bowK; v.p.x += c * k; v.p.z += s * k; } else v._bowK = 0; // רציף משני הצדדים: לא מזיזים — האונייה עומדת, ויש R
        }
      }
    }
  }
  // נקודה במים שלא על אונייה ולא ממש לפניה (R, חילוץ): קודם הסירה חזרה צמודה לאותו דופן
  const _shq = [];
  function shipAt(x, z, r) {
    const Tr = ctx.api('traffic'); if (!Tr.shipsNear) return false;
    _shq.length = 0; Tr.shipsNear(x, z, r + 40, _shq);
    return _shq.some((w) => { const c = Math.cos(w.heading), s = Math.sin(w.heading), dx = x - w.x, dz = z - w.z, al = dx * s - dz * c; return Math.abs(dx * c + dz * s) < w.w / 2 + r && al > -w.len / 2 - r && al < w.len / 2 + r + (w.v > 0.3 ? 30 : 4); });
  }
  // מכשולים מ-city (כשאין בניינים ב-world.json)
  // r6-cpu: מטמון לכל רכב — שאילתה חדשה רק אחרי תזוזה של 2 מ' (ברדיוס גדול ב-2 מ'), כך שכל מכשול בטווח len+4
  // מהמיקום הנוכחי כבר ברשימה; הבדיקה המדויקת (collideStatic) — כמו קודם
  const SX_MOVE = 2;
  function staticExtra(v) {
    if (tg && tg.inside(v.p.x, v.p.z)) return null;
    const mx = v.p.x - v._sxX, mz = v.p.z - v._sxZ;
    if (v._sxOk && mx * mx + mz * mz < SX_MOVE * SX_MOVE) return v._sxRes;
    v._sxOk = true; v._sxX = v.p.x; v._sxZ = v.p.z;
    v._sxRes = queryExtra(v);
    return v._sxRes;
  }
  function queryExtra(v) {
    const C = ctx.api('city');
    // יש מצולעי בניינים מ-world.json → מ-city רק מעקות הגשרים (B09)
    const boxes = C && C.collidersNear(v.p.x, v.p.z, v.info.len + 4 + SX_MOVE, statics.count() > 0 ? 'rail' : undefined);
    const out = v._sx || (v._sx = []);
    out.length = 0;
    // גזעי עצים — רק לרכב של השחקן (קודם נסעו דרך כל עץ כאילו איננו). התנועה והמשטרה לא יורדות מהכביש
    if (v.driver === 'player') {
      const Wd = ctx.api('world');
      _trunks.length = 0;
      if (Wd.trunksNear) Wd.trunksNear(v.p.x, v.p.z, (v._tool ? v._tool.r : v.info.len * 0.5) + 1 + SX_MOVE, _trunks);
      if (C && C.solidsNear) C.solidsNear(v.p.x, v.p.z, (v._tool ? v._tool.r : v.info.len * 0.5) + 1 + SX_MOVE, _trunks); // עמודי רמזור ושלטי חוצות
      for (const t of _trunks) {
        let P = boxCache.get(t.id);
        if (!P) {
          const a = new Float64Array(12);
          for (let i = 0; i < 6; i++) { a[i * 2] = t.x + Math.cos((i * Math.PI) / 3) * t.r; a[i * 2 + 1] = t.z + Math.sin((i * Math.PI) / 3) * t.r; }
          P = { pts: a, minX: t.x - t.r, maxX: t.x + t.r, minZ: t.z - t.r, maxZ: t.z + t.r, h: 3, base: t.y, top: t.y + 3, id: t.id, kind: 'tree' };
          boxCache.set(t.id, P);
        }
        out.push(P);
      }
    }
    if (!boxes) return out.length ? out : null;
    for (const b of boxes) {
      const key = b.id != null ? b.id : `${b.minX},${b.minZ}`;
      let P = boxCache.get(key);
      if (!P && b.seg) { P = railPoly(b.seg, b.y0, b.y1, b.id); boxCache.set(key, P); }
      if (!P) {
        const a = new Float64Array([b.minX, b.minZ, b.maxX, b.minZ, b.maxX, b.maxZ, b.minX, b.maxZ]);
        const base = b.rail ? b.y0 : 0, top = b.rail ? b.y1 : b.h || 8;
        P = { pts: a, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, h: top - base, base, top, id: b.id, kind: b.rail ? 'rail' : 'building', _mk: 0 };
        if (boxCache.size > 4000) boxCache.clear();
        boxCache.set(key, P);
      }
      out.push(P);
    }
    return out.length ? out : null;
  }
  const _trunks = [];
  // עמוד / פח / ספסל שנשבר (city:prop-broken): קודם הרכב לא הרגיש כלום. מעט מהירות הולכת לאיבוד לפי המסה (מכונית ששוברת עמוד
  // תאורה — כ-7%, אופנוע — כשליש), והמצלמה רועדת (player מאזין ל-vehicle:collision)
  function onPropBroken(e) {
    const v = e && e.by && list.get(e.by);
    if (!v || v.driver !== 'player') return;
    const J = e.kind === 'lamp' ? 1400 : 300, sp = v.vel.length();
    const dv = Math.min(sp * 0.35, J / v.ph.m * Math.min(1, sp / 10));
    if (sp < 1 || v.tier !== 'full') return;
    v.vel.multiplyScalar(1 - dv / sp);
    ctx.emit('vehicle:prop-hit', { vid: v.id, kind: e.kind, dv: Math.round(dv * 10) / 10 });
  }

  // ---------- ציור ----------
  // הכביש מצויר 10 ס"מ מעל קרקע הפיזיקה (city/roads.js ROAD_LIFT) — בלי הפיצוי הזה כל רכב בעיר "טובע" ורואים חצי גלגל.
  // רק הציור מורם (הפיזיקה, המיקום ב-API וההתנגשויות — כמו קודם). הבדיקה "על כביש?" רק אחרי שהרכב זז 1.5 מ' (רחוק — 6 מ').
  const ROAD_LIFT = 0.1;
  let liftK = 0.1, surfRev = 0; // surfRev — העיר קיבלה משטחים חדשים סביב השחקן (city.surfaceRev)
  function roadLift(v, x, z) {
    if (v.info.kind === 'boat' || testMode || (v.info.kind === 'air' && v.A.floorKind !== 'ground' && v.A.floorKind !== 'deck')) return 0;
    const dx = x - v._upX, dz = z - v._upZ, m = v._d2 > 6400 ? 36 : 2.25, rev = v._d2 < 2500 ? surfRev : v._upRev;
    if (v._upT < 0 || rev !== v._upRev || dx * dx + dz * dz > m || (v._upT === 0 && (frameNo + numOf(v)) % 90 === 0)) {
      const first = v._upT < 0;
      const C = ctx.api('city');
      let up = 0;
      // כביש — גובה האספלט; מדרכה / כיכר מרוצפת / רחבה — הגובה המצויר שלהן (אחרת תחתית הגלגל נחתכת בריצוף)
      try { if (C && !(tg && tg.inside(x, z))) up = C.onRoad && C.onRoad(x, z) ? ROAD_LIFT : C.standLift ? C.standLift(x, z) || 0 : 0; } catch { /* העיר עוד לא מוכנה */ }
      v._upX = x; v._upZ = z; v._upT = up; v._upRev = rev;
      if (first) v._up = v._upT;
    }
    v._up += (v._upT - v._up) * liftK;
    return v._up;
  }
  // הרכב של השחקן: כל סרן בגובה המשטח שמתחתיו, והמרכב נוטה ביניהם. מדידה במרכז בלבד השקיעה את הגלגל הקדמי בכל עלייה על מדרכה
  // (כניסה לחניון הרכבל: 10–19 ס"מ לאורך 2 מ')
  function paintedAt(x, z) {
    try {
      const C = ctx.api('city');
      if (!C || (tg && tg.inside(x, z))) return 0;
      const s = C.standLift ? C.standLift(x, z) || 0 : 0;
      return C.onRoad && C.onRoad(x, z) ? Math.max(ROAD_LIFT, s) : s;
    } catch { return 0; /* העיר עוד לא מוכנה */ }
  }
  const _pitch = new THREE.Quaternion(), _axX = new THREE.Vector3(1, 0, 0);
  function axleLift(v, o, q, grp) {
    const wb = v.info.wb, A = v._ax || (v._ax = { at: -9, x: 1e9, z: 0, rev: -1, f: 0, r: 0, F: v._up, R: v._up });
    if (A.at < frameNo - 1) { A.x = 1e9; A.F = A.R = v._up; } // נכנסו לרכב עכשיו: ממשיכים מהגובה שכבר מצויר
    A.at = frameNo;
    const dx = o.x - A.x, dz = o.z - A.z;
    if (dx * dx + dz * dz > 0.04 || A.rev !== surfRev || frameNo % 90 === 0) {
      const fx = -2 * (q.x * q.z + q.w * q.y), fz = -1 + 2 * (q.x * q.x + q.y * q.y), l = Math.hypot(fx, fz) || 1, k = wb / 2 / l;
      A.f = paintedAt(o.x + fx * k, o.z + fz * k); A.r = paintedAt(o.x - fx * k, o.z - fz * k);
      A.x = o.x; A.z = o.z; A.rev = surfRev;
    }
    const s = Math.min(1, liftK * 2.5);
    A.F += (A.f - A.F) * s; A.R += (A.r - A.R) * s;
    v._up = (A.F + A.R) / 2; v._upT = -1.5; // מי שיוצא מהרכב: הדגימה הרגילה מתחילה מכאן
    grp.position.y += v._up;
    if (Math.abs(A.F - A.R) > 1e-3) grp.quaternion.multiply(_pitch.setFromAxisAngle(_axX, Math.atan2(A.F - A.R, wb)));
  }
  function applyFrame(v, alpha) {
    const vis = v.vis;
    if (!vis) return;
    const p = _v.copy(v.prevP).lerp(v.p, alpha);
    const q = _q.copy(v.prevQ).slerp(v.q, alpha);
    const o = originOf(v, _w, p, q);
    vis.grp.position.copy(o);
    vis.grp.quaternion.copy(q);
    if (v.driver === 'player' && v.info.kind !== 'boat' && !testMode && v.info.wb > 1) axleLift(v, o, q, vis.grp);
    else vis.grp.position.y += roadLift(v, o.x, o.z);
    if (v.hoist) vis.grp.position.y += v.hoist;
  }

  function frame(alpha, real) {
    const R = ctx.api('render'), Ct = ctx.api('city');
    surfRev = Ct && Ct.surfaceRev ? Ct.surfaceRev() : 0;
    const cam = R && R.camera();
    const dtR = Math.min(0.1, real || 1 / 60);
    realT += dtR;
    liftK = Math.min(1, dtR * 7);
    frameNo++;
    flameMaterial().uniforms.uT.value = realT % 1000;
    if (cam) {
      _cam.copy(cam.position);
      // r6-cpu: חרוט הראייה (פעם אחת לפריים) — גלגלים של רכב מחוץ לתמונה לא מתעדכנים
      cam.updateMatrixWorld();
      _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      _frus.setFromProjectionMatrix(_pm, cam.coordinateSystem, cam.reversedDepth);
    }
    const night = !!(R && R.isNight());
    roadWet = (R && R.wetness && R.wetness()) || 0; dayLight = night ? 0 : 1; // לרסס (emitFx)
    const sd = R && R.sunDirection();
    const day = sd ? Math.max(0, Math.min(1, sd.y * 2.2 + 0.1)) : 1;
    const eI = 0.12 + 0.95 * day;
    sharedEnvIntensity(eI);
    if (tg) tg.setNight(night);
    let spotV = null, spotD = Infinity, inCab = null;
    for (let vi = 0; vi < VL.length; vi++) {
      const v = VL[vi];
      if (!v) continue;
      const vis = v.vis;
      if (!vis) continue;
      if (v.info.kind === 'air') { if (cam) air.frameOne(v, v.sleep ? 1 : alpha, dtR, cam, night); if (vis.grp.visible && (v.damage > 0.6 || v.destroyed)) emitFx(v, dtR); if (v.info.amph && vis.grp.visible) seaSpray(v, dtR); continue; }
      applyFrame(v, v.sleep && !v.moor ? 1 : alpha);
      const d = vis.grp.position.distanceTo(_cam);
      vis.grp.visible = d < (lowQ ? LOW.drawMax : DRAW_MAX) || v.driver === 'player';
      if (!vis.grp.visible) continue;
      if (vis.sail) { // המנור נפתח אל הצד שאליו הרוח נושבת, חצי מהזווית שלה; קשורה — באמצע
        const s = Math.sin(v.heading), c = Math.cos(v.heading), lx = E.wind ? E.wind.x * c + E.wind.z * s : 0, lz = E.wind ? -E.wind.x * s + E.wind.z * c : 1;
        const from = Math.atan2(Math.abs(lx), lz), want = v.moor ? 0 : Math.sign(lx || 1) * Math.max(0.12, Math.min(1.25, from * 0.5)) + Math.sin(simT * 2.3) * 0.02;
        vis.sail.rotation.y += (want - vis.sail.rotation.y) * Math.min(1, dtR * 1.6); vis.sail.scale.x = vis.sail.rotation.y < 0 ? -1 : 1; vis.sail.updateMatrix(); // הבטן של הבד — לצד שאליו הרוח נושבת
      }
      // דו־גלגלי: נטייה בפנייה — atan(v·ω/g) לפי שינוי הכיוון, מוחלק (גם יוסף נוטה — הוא יושב במערכת של הרכב)
      if (v.info.form === 'bike') {
        // קצב הסיבוב לפי זמן הסימולציה (לא זמן הפריים — בכמה צעדים לפריים הוא היה מוטה)
        const dts = simT - v._lt;
        if (dts > 1e-4) {
          let dh = v.heading - v._lh;
          dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          v._lh = v.heading; v._lt = simT;
          const tgt = v.destroyed ? 0 : Math.max(-0.82, Math.min(0.82, Math.atan((v.speed * dh) / dts / 9.81)));
          v._lean += (tgt - v._lean) * Math.min(1, dts * 8);
        }
        _qL.setFromAxisAngle(Z_AX, LEAN_SIGN * v._lean);
        vis.grp.quaternion.multiply(_qL);
        if (v.ph.horse) { // (r8-herd) הסוס, האוכף והרוכב יחד: נדנוד הדהירה, החזה למעלה בזינוק ולמטה בנחיתה. lift — הצל נשאר על הקרקע
          const kv = Math.abs(v.speed), ga = Math.max(0, Math.min(1, (kv - 6) / 3)), air = !v.onGround, sn = Math.sin(v.crank), tgt = air ? Math.max(-0.22, Math.min(0.24, v.vel.y * 0.05)) : 0;
          v._rear = (v._rear || 0) + (tgt - (v._rear || 0)) * Math.min(1, dtR * 9); if (!air) v._gy = vis.grp.position.y;
          const up = air ? 0 : 0.02 * Math.min(1, kv / 3) * Math.abs(sn) + 0.05 * ga * Math.max(0, sn);
          vis.grp.userData.lift = up + (air && v._gy !== undefined ? Math.max(0, Math.min(3, vis.grp.position.y - v._gy)) : 0); vis.grp.position.y += up;
          const ti = vis.grp.userData.tilt = v._rear - (air ? 0 : ga * 0.055 * Math.sin(v.crank + 0.6)); vis.grp.quaternion.multiply(_qL.setFromAxisAngle(X_AX, ti));
        }
      }
      if (vis.crank) vis.crank.value.x = v.crank;
      // רמת פירוט
      const far = v.info.kind !== 'boat' && (d > (v.custom && !plain(v) ? TUNE_FAR : LOD_FAR) || !nearNow(v));
      if (far !== vis.lod) {
        const G = carGeo(v, far);
        vis.shell.geometry = G.shell; vis.glass.geometry = G.glass; vis.lights.geometry = G.lights;
        // רכב שנולד לפני שהדגם הקרוב היה מוכן נוצר עם הפרטים של הרחוק (ריקים) — בלי ההחלפה הזאת הוא נשאר "קופסה חלקה" לתמיד
        if (!far) { vis.detail.geometry = G.detail; if (G.glowGeo) vis.glow.geometry = G.glowGeo; }
        vis.detail.visible = !far;
        if (vis.wheels) vis.wheels.geometry = wheelsOf(v, G, far);
        vis.lod = far;
      }
      // (כתיבת מספר עשרוני ל-value של uniform מקצה — כותבים רק כשהערך השתנה)
      if (vis.paint.envMapIntensity !== eI) vis.paint.envMapIntensity = eI;
      const wear = Math.max(0, v.damage - 0.3) * (v.destroyed ? 2 : 1), uw = vis.paint.userData.U.uWear;
      if (uw.value !== wear) uw.value = wear;
      if (v.mud >= 0) { const L = vis.paint.userData.U.uLook.value; if (L.w > 0 || v.washed) { const q = Math.round(v.mud * 40) / 40; if (L.w !== q) L.w = q; } }
      if (v.destroyed && !vis.burnt) { vis.paint.color.set('#2a2624'); vis.burnt = true; }
      // גלגלים — r6-cpu: רחוק מ-150 מ' (כמה פיקסלים על המסך) מספיק כל פריים שלישי
      if (vis.wheels && d < 260 && (d < 150 || (frameNo + numOf(v)) % 3 === 0) && (!cam || d < 15 || inView(vis.grp.position, v.info))) {
        const form = v.info.form, hw = v.info.w / 2 - v.info.tw / 2;
        let j = 0;
        // רכב שעומד: אותם גלגלים בדיוק — לא מחשבים ולא מעלים לכרטיס שוב
        let sig = v.steer * 97 + v.ph.susp - v.ph.comp0;
        for (let i = 0; i < v.wheels.length; i++) { const w = v.wheels[i]; sig += (w.spin * 13 - w.sLen) * (i + 1); }
        if (sig !== vis.wheelSig) for (let i = 0; i < v.wheels.length; i++) {
          const w = v.wheels[i];
          if (w.left && (form === 'bike' || (form === 'tuk' && w.front))) continue; // טוק־טוק: גלגל קדמי אחד באמצע
          const y = v.info.r + v.ph.susp - v.ph.comp0 - w.sLen;
          if (form === 'tractor') { vis.wheels.setMatrixAt(j++, tractorWheel(_m, w, y, v)); continue; } // קדמי קטן, אחורי גדול
          const steer = w.front ? -v.steer : 0;
          _e.set(0, steer + (w.left ? Math.PI : 0), 0);
          _m.makeRotationFromEuler(_e);
          _m2.makeRotationX(w.left ? w.spin : -w.spin);
          _m.multiply(_m2);
          _m.setPosition(form === 'bike' ? 0 : form === 'tuk' ? (w.front ? 0 : w.left ? -v.info.ds.wx : v.info.ds.wx) : form === 'atv' ? (w.left ? -hw : hw) : w.lx, y, w.lz + v.ph.comZ);
          if (v.info.tandem && !w.front) { // שני הסרנים האחוריים: הגלגל הפיזיקלי באמצע ביניהם
            _m.elements[14] -= v.info.tandem / 2; vis.wheels.setMatrixAt(j++, _m); _m.elements[14] += v.info.tandem;
          }
          vis.wheels.setMatrixAt(j++, _m);
        }
        if (sig !== vis.wheelSig) { vis.wheelSig = sig; vis.wheels.instanceMatrix.needsUpdate = true; }
      }
      // אורות
      const L = vis.lightM.userData.U.uL.value;
      // רכב חונה בלי נהג — הפנסים כבויים גם בגשם/בלילה (אלא אם הודלקו במפורש); אחרת גם "נהג" מופיע בו (look.js)
      const on = v.driver === 'none' ? v.lightsMode === true : lightsOn(v);
      const brake = brakeLit(v);
      L[LG.head] = v.destroyed ? 0 : on ? 1.15 : v.driver !== 'none' ? 0.18 : 0;
      L[LG.tail] = v.destroyed ? 0 : brake ? 1.25 : on ? 0.4 : 0;
      L[LG.rev] = v.gear < 0 && !v.destroyed ? 1 : 0;
      const blink = (realT * 1.6) % 1 < 0.5 ? 1 : 0;
      const hazard = (v.damage >= 0.85 || v.flashT > realT) && !v.destroyed;
      const st = v.controls.steer || 0;
      L[LG.indL] = (hazard || (v.driver === 'ai' && st < -0.35 && Math.abs(v.speed) < 9)) ? blink : 0;
      L[LG.indR] = (hazard || (v.driver === 'ai' && st > 0.35 && Math.abs(v.speed) < 9)) ? blink : 0;
      if (v.siren) {
        const ph = (realT * 2.2) % 1;
        const a = ph < 0.5 ? (ph % 0.25 < 0.12 ? 2.2 : 0) : 0, b = ph >= 0.5 ? (ph % 0.25 < 0.12 ? 2.2 : 0) : 0;
        L[LG.sirA] = a; L[LG.sirB] = b;
      } else { L[LG.sirA] = v.work && !v.destroyed ? 1.0 : 0; L[LG.sirB] = 0; } // בסירת דיג — פנסי העבודה (mesh_fishing.js)
      const tow = v.info.tow && (v.towing || v.driver === 'ai');
      L[LG.aux] = v.info.kind === 'boat' ? (on ? 1.2 : 0) : v.info.taxiSign ? (on ? 1.4 : 0.5) : tow ? ((realT * 1.4) % 1 < 0.5 ? 1.6 : 0.1) : on ? 0.9 : 0.25;
      { const g = v.driver !== 'none' || on || v.siren || v.work || hazard; if (vis.glow.visible !== g) vis.glow.visible = g; } // (r8-bikes) רכב חונה וכבוי: בלי רשת ההילות — קריאת ציור אחת פחות
      vis.glowM.uniforms.uBeam.value = on && !v.destroyed ? 1 : 0;
      { const un = vis.glowM.uniforms.uNight, nv = night ? 1 : 0.45; if (un.value !== nv) un.value = nv; }
      if (vis.flame) {
        const fOn = !!v.nitroOn && !v.destroyed;
        vis.flame.visible = fOn;
      }
      if (on && v.driver === 'player' && d < spotD) { spotD = d; spotV = v; }
      if ((v.driver === 'player' || v.id === passIn) && cam && (d < 9 || v.info.kind === 'boat') && !far && v.info.id !== 'bicycle' && camInCab(v)) inCab = v;
      // אפקטים (r6-cpu: רק כשיש מה לפלוט — אחרת בלי updateMatrixWorld נוסף לכל רכב)
      if (d < 140) {
        if (needsFx(v)) emitFx(v, dtR);
        else if (v.wheels) for (let i = 0; i < v.wheels.length; i++) v.wheels[i].skidLast = null;
      }
    }
    air.frame(dtR, cam, night);
    // תא נהג חי (cockpit.js): הגה, מחטים וספרות — רק ברכב של השחקן וכשהמצלמה בתוכו
    if (inCab) {
      _cabSt.steer = inCab.steer; _cabSt.speed = inCab.speed; _cabSt.vmax = inCab.info.vmax; _cabSt.rpm = inCab.rpm; _cabSt.redline = inCab.ph.redline;
      { const o = originOf(inCab, _cabP); _cabSt.x = o.x; _cabSt.z = o.z; _cabSt.heading = inCab.heading; _cabSt.dt = dtR; } // לניווט שעל המסך
      _cabHit.wide = !!inCab.info.ev; _cabHit.sea = inCab.info.kind === 'boat'; _cabHit.mid = !!inCab.info.jet || inCab.type === 'boat_r380';
      _cabHit.bike = inCab.info.form || _cabHit.sea ? inCab.type : null; _cabHit.eye = inCab._cabEye; // אופנוע (לא אופניים) וסירה — רק הניווט
      _cabHit.grp = inCab.vis.grp; _cabHit.detail = inCab.vis.detail; _cabHit.glass = inCab.vis.glass; _cabHit.lightM = inCab.vis.lightM;
      cockpit.frame(_cabHit, _cabSt);
    } else if (cockpit.on()) cockpit.off();
    // near קטן בתוך התא (כמו בקניון ובטרמינל) — אחרת התקרה, העמודים והדלת נחתכים; חוזר ביציאה מהמבט
    const closeCab = !!inCab && inCab.info.kind !== 'boat'; // בסירה אין תקרה ועמודים קרובים, ובים הפתוח חשוב הדיוק הרחוק
    if (cam && closeCab !== (cabNear != null)) {
      if (closeCab) { cabNear = cam.near; cam.near = Math.min(cam.near, CAB_NEAR); } else { if (cam.near === CAB_NEAR) cam.near = cabNear; cabNear = null; }
      cam.updateProjectionMatrix();
    }
    updateSpot(spotV && spotV.lightsMode === false ? null : spotV); // m45: פנסים כבויים — גם האלומה
    fx.smoke.update(dtR, _cam);
    fx.fire.update(dtR, null);
  }

  const navSrc = () => { const u = ctx.api('ui'); return u && u.carNav ? u.carNav() : null; };
  const CAB_NEAR = 0.12;
  let cabNear = null;
  const cockpit = createCockpit(), _cabSt = { steer: 0, speed: 0, vmax: 50, rpm: 0, redline: 6500, x: 0, z: 0, heading: 0, dt: 0 }, _cabHit = { grp: null, detail: null, glass: null, lightM: null, wide: false, bike: null, eye: null, sea: false, mid: false }, _cabP = new THREE.Vector3();
  const cabAt = { id: null, x: 0, z: 0 };
  let passIn = null; // הרכב שהמצלמה יושבת בו כנוסע (המונית: systems/taxi) — אותו תא חי: הגה, שעונים, ניווט ובלי הכהיית הזכוכית
  function camInCab(v) {
    if (v.id === passIn) return true;
    const e = api.cabinEye(v.id);
    if (!e) return false;
    v.vis.grp.updateMatrixWorld();
    v.vis.grp.worldToLocal(_cabP.copy(_cam));
    const d = Math.hypot(_cabP.x - e.x, _cabP.y - e.y, _cabP.z - e.z), g = v.vis.grp.position;
    const lag = cabAt.id === v.id ? Math.hypot(g.x - cabAt.x, g.z - cabAt.z) : 0;
    cabAt.id = v.id; cabAt.x = g.x; cabAt.z = g.z;
    if (d < 0.8) return true;
    // r7-carnav: המצלמה כאן היא של הפריים הקודם. במהירות הרכב כבר התקדם (ב-30 fps וב-100 קמ"ש — 0.93 מ'), והתא "החי" נכבה באמצע
    // הנסיעה, או לא נדלק בכלל. לכן במצלמת הנהג מוסיפים את מה שהרכב זז מאז הפריים הקודם
    if (d > 0.8 + Math.min(8, lag * 1.2)) return false;
    const P = ctx.api('player');
    return !!(P && P.cameraMode && P.cameraMode() === 'hood');
  }

  function updateSpot(v) {
    if (!spot) return;
    // הפנס תמיד "גלוי" (בעוצמה 0 כשכבוי): מספר האורות קבוע — אחרת כל החומרים המוארים עוברים קומפילציה מחדש
    if (!v) { // יוסף לא ברכב: הזרקור פנוי, ואפשר להשאיל אותו (api.lendSpot) — פנסי הסיפון של ספינת הדיג
      if (loan && loan.k > 0) { spot.position.set(loan.x, loan.y, loan.z); spotTarget.position.set(loan.tx, loan.ty, loan.tz); spotTarget.updateMatrixWorld(); spot.angle = loan.angle; spot.intensity = loan.k; } else { spot.intensity = 0; spot.angle = 0.62; }
      return;
    }
    spot.angle = 0.62;
    const g = v.vis.grp;
    g.updateMatrixWorld();
    const L = v.info.len;
    spot.position.set(0, v.info.kind === 'car' ? v.info.d.nose : 1, -L / 2 - 0.2).applyMatrix4(g.matrixWorld);
    spotTarget.position.set(0, -1.5, -L / 2 - 26).applyMatrix4(g.matrixWorld);
    spotTarget.updateMatrixWorld();
    spot.intensity = 900;
  }

  // ---------- אפקטים ----------
  const _p = new THREE.Vector3();
  let roadWet = 0, dayLight = 1; // פעם בפריים, לפני emitFx
  // יש משהו לפלוט? (אותם תנאים כמו ב-emitFx: החלקה מעל 0.22 בגלגל נוגע, נזק/הרוס, ניטרו, סירה בתנועה)
  function needsFx(v) {
    if (v.damage > 0.6 || v.destroyed) return true;
    if (v.info.kind === 'boat') return Math.abs(v.speed) > 2;
    if (v.nitroOn) return true;
    if (v.sleep || v.tier !== 'full') return false;
    if (roadWet > 0.25 && Math.abs(v.speed) > 6) return true; // רסס
    if (v.info.form === 'tractor' && v.driver !== 'none') return true; // עשן קל מהארובה
    if (v.gnd && v.gnd.surf === 'dirt' && Math.abs(v.speed) > 5) return true; // אבק על דרך עפר (r8-north)
    const W = v.wheels;
    if (W) for (let i = 0; i < W.length; i++) { const w = W[i]; if (w.skid > 0.22 && w.contact) return true; }
    return false;
  }
  // r9-planes: מטוס ים על המים — רסס משני צדי הגוף וקצף מאחור, באותם חלקיקים של הסירה; נגיעה במים (splashT) — התזה גדולה
  function seaSpray(v, dt) {
    const A = v.A, sp = Math.abs(v.speed); v.splashT = Math.max(0, (v.splashT || 0) - dt); if (!A.ground || !A.water || (sp < 2 && !v.splashT)) return;
    const g = v.vis.grp; g.updateMatrixWorld(); const M = g.matrixWorld, k = Math.min(1, sp / 16), big = v.splashT > 0 ? 1 : 0, n = poissonish((sp * 3 + big * 110) * dt, g), wl = v.info.amph.wl;
    for (let i = 0; i < n; i++) {
      const s = Math.random() < 0.5 ? -1 : 1, back = Math.random() < 0.4; _p.set(back ? (Math.random() - 0.5) * 0.7 : s * 0.95, wl + 0.02, back ? 2 + Math.random() : 0.1 + Math.random() * 1.2).applyMatrix4(M); _w.set(s, 0, 0.35).transformDirection(M);
      const o = back ? 0.5 : (1.4 + 2.6 * k + 2 * big) * (0.6 + 0.5 * Math.random());
      fx.smoke.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: v.vel.x * 0.45 + _w.x * o, vy: back ? 0.2 : (0.8 + 1 * k + 1.8 * big) * Math.random(), vz: v.vel.z * 0.45 + _w.z * o, life: 0, max: (back ? 1 : 0.45) + 0.4 * Math.random(), s0: 0.12, s1: (back ? 1.1 : 0.5) + 0.35 * k + 0.8 * big, a0: 0.34 + 0.16 * k, rot: Math.random() * 6, vr: 0.4, r: 0.95, g: 0.98, b: 1, seed: Math.random(), drag: 1.6, lift: back ? -0.15 : -3.2, flat: back });
    }
  }
  function emitFx(v, dt) {
    const g = v.vis.grp;
    g.updateMatrixWorld();
    const M = g.matrixWorld;
    const info = v.info;
    // רסס מכביש רטוב (r8-seasons): שובל דק מאחורי הגלגלים האחוריים, חזק יותר עם המהירות
    const spd = Math.abs(v.speed);
    if (roadWet > 0.25 && spd > 6 && !v.sleep && v.tier === 'full' && info.kind === 'car') {
      const k = Math.min(1, (spd - 6) / 22) * Math.min(1, roadWet * 1.2), n = poissonish((9 + 34 * k) * dt, v.vis.grp), dim = 0.3 + 0.38 * dayLight;
      for (let q = 0; q < n; q++) {
        const sd = Math.random() < 0.5 ? -1 : 1;
        _p.set(sd * (info.w * 0.5 - 0.16 + Math.random() * 0.14), 0.08 + Math.random() * 0.12, info.len * 0.5 - 0.55 + Math.random() * 0.5).applyMatrix4(M);
        fx.smoke.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: v.vel.x * (0.42 + Math.random() * 0.2) + (Math.random() - 0.5) * 1.1, vy: 0.5 + 1.5 * k * Math.random(), vz: v.vel.z * (0.42 + Math.random() * 0.2) + (Math.random() - 0.5) * 1.1,
          life: 0, max: 0.38 + 0.35 * Math.random(), s0: 0.14, s1: 0.5 + 0.75 * k, a0: 0.1 + 0.2 * k, rot: Math.random() * 6, vr: 0, seed: Math.random(), drag: 1.6, lift: -2.2, r: dim * 0.94, g: dim * 0.98, b: dim });
      }
    }
    // אבק על דרכי העפר (r8-north): מהגלגלים האחוריים, לפי המהירות; אחרי גשם — כמעט בלי
    if (v.gnd && v.gnd.surf === 'dirt' && !v.sleep && v.tier === 'full' && Math.abs(v.speed) > 5) {
      const sp = Math.min(26, Math.abs(v.speed)), dry = 1 - 0.9 * Math.min(1, Number(ctx.api('render').wetness()) || 0);
      for (let i = 0; i < v.wheels.length; i++) {
        const w = v.wheels[i]; if (!w.contact || w.lz < 0) continue;
        _p.set(w.lx, 0.12, w.lz + v.ph.comZ + 0.3).applyMatrix4(M);
        for (let n = poissonish(sp * 0.62 * dry * dt, w), k = 0; k < n; k++) fx.smoke.spawn({ x: _p.x + (Math.random() - 0.5) * 0.5, y: _p.y, z: _p.z + (Math.random() - 0.5) * 0.5, vx: v.vel.x * 0.22 + (Math.random() - 0.5) * 1.6, vy: 0.5 + Math.random() * 0.9, vz: v.vel.z * 0.22 + (Math.random() - 0.5) * 1.6, life: 0, max: 1.5 + Math.random() * 1.3, s0: 0.45, s1: 1.7 + sp * 0.06, a0: 0.13 + sp * 0.005, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.8, r: 0.74, g: 0.61, b: 0.44, seed: Math.random(), drag: 1.3, lift: 0.12 });
      }
    }
    // עשן צמיגים + סימני בלימה
    for (let i = 0; i < v.wheels.length; i++) {
      const w = v.wheels[i];
      const sk = v.sleep || v.tier !== 'full' ? 0 : w.skid;
      if (!w.skidLast) w.skidLast = null;
      if (sk > 0.22 && w.contact) {
        const y = info.r + v.ph.susp - v.ph.comp0 - w.sLen;
        _p.set(w.lx, y - info.r + 0.03, w.lz + v.ph.comZ).applyMatrix4(M);
        const rate = (sk - 0.15) * 26;
        const n = poissonish(rate * dt, w);
        for (let k = 0; k < n; k++) {
          fx.smoke.spawn({ x: _p.x + (Math.random() - 0.5) * 0.4, y: _p.y + 0.1, z: _p.z + (Math.random() - 0.5) * 0.4, vx: v.vel.x * 0.15 + (Math.random() - 0.5) * 1.2, vy: 0.4 + Math.random() * 0.6, vz: v.vel.z * 0.15 + (Math.random() - 0.5) * 1.2, life: 0, max: 1.2 + Math.random() * 1.0, s0: 0.25, s1: 1.1 + sk * 0.9, a0: Math.min(0.26, 0.07 + sk * 0.2), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.2, r: 0.86, g: 0.86, b: 0.87, seed: Math.random(), drag: 1.1, lift: 0.25 });
        }
        if (sk > 0.3) {
          const last = w.skidLast;
          if (last && Math.hypot(_p.x - last[0], _p.z - last[2]) > 0.25) {
            if (Math.hypot(_p.x - last[0], _p.z - last[2]) < 4) fx.marks.add(last[0], last[1], last[2], _p.x, _p.y, _p.z, info.tw * 0.9, last[3], Math.min(1, sk));
            w.skidLast = [_p.x, _p.y, _p.z, Math.min(1, sk)];
          } else if (!last) w.skidLast = [_p.x, _p.y, _p.z, Math.min(1, sk)];
        } else w.skidLast = null;
      } else w.skidLast = null;
    }
    // טרקטור: עשן דק מארובת הפליטה, סמיך יותר בגז
    if (info.form === 'tractor' && v.driver !== 'none' && !v.destroyed) {
      const load = v.load || 0, n = poissonish((3 + 13 * load) * dt, v.vis.shell);
      if (n) _p.set(EXHAUST[0], EXHAUST[1], EXHAUST[2]).applyMatrix4(M);
      for (let k = 0; k < n; k++) { const c = 0.5 - 0.28 * load; fx.smoke.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: v.vel.x * 0.35 + (Math.random() - 0.5) * 0.25, vy: 0.9 + load + Math.random() * 0.5, vz: v.vel.z * 0.35 + (Math.random() - 0.5) * 0.25, life: 0, max: 0.8 + Math.random() * 0.7, s0: 0.09, s1: 0.5 + 0.35 * load, a0: 0.16 + 0.2 * load, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.2, r: c, g: c, b: c * 1.03, seed: Math.random(), drag: 0.9, lift: 0.4 }); }
    }
    // עשן נזק ואש: עשן בהיר מ-0.6, עשן כהה מ-0.85, אש — רק כשהרכב הושבת
    if (v.damage > 0.6 || v.destroyed || v.steam > 0) {
      const front = info.kind === 'boat' ? 0 : -info.len / 2 + (info.kind === 'car' ? info.d.hood * 0.45 : 0.8);
      const hy = info.kind === 'car' ? info.d.nose + 0.05 : info.h * 0.6;
      _p.set(0, hy, front).applyMatrix4(M);
      const heavy = v.damage > 0.85 || v.destroyed;
      const n = poissonish((heavy ? 22 : 9) * dt, v);
      for (let k = 0; k < n; k++) {
        const c = heavy ? 0.12 : v.steam > 0 ? 0.92 : 0.55;
        fx.smoke.spawn({ x: _p.x + (Math.random() - 0.5) * 0.5, y: _p.y, z: _p.z + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.6 + v.vel.x * 0.4, vy: 1.4 + Math.random(), vz: (Math.random() - 0.5) * 0.6 + v.vel.z * 0.4, life: 0, max: 2.5 + Math.random() * 1.5, s0: 0.3, s1: heavy ? 3.2 : 2.2, a0: heavy ? 0.6 : 0.38, rot: Math.random() * 6, vr: (Math.random() - 0.5), r: c, g: c, b: c * 1.05, seed: Math.random(), drag: 0.6, lift: 0.5 });
      }
      if (v.destroyed) {
        const nf = poissonish(30 * dt, v.vis);
        for (let k = 0; k < nf; k++) fx.fire.spawn({ x: _p.x + (Math.random() - 0.5) * 0.6, y: _p.y - 0.05, z: _p.z + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 0.3, vy: 1.5 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.3, life: 0, max: 0.35 + Math.random() * 0.35, s0: 0.45, s1: 0.12, a0: 0.9, rot: Math.random() * 6, vr: 2, r: 1, g: 0.42 + Math.random() * 0.2, b: 0.08, seed: Math.random(), drag: 0.5, lift: 1.5 });
      }
    }
    // ניטרו: להבות מהפליטה
    if (v.nitroOn && info.kind !== 'boat') {
      // אותן נקודות פליטה של המודל (mesh_car → glows.ex); בלי — הערכה
      const gx = (geoCache.get(v.type) || geomsFor(v.type, true)).glows.ex;
      const ex = gx ? gx.filter((e, i) => gx.length < 3 || i % 2 === 0).map((e) => [e[0], e[1], e[2] + 0.05])
        : [[-info.w * 0.3, info.d.gc + 0.11, info.len / 2 + 0.05]];
      for (const [x, y, z] of ex) {
        _p.set(x, y, z).applyMatrix4(M);
        _w.set(0, 0, 1).transformDirection(M);
        const n = poissonish(70 * dt, v.vis.lights);
        for (let k = 0; k < n; k++) {
          const sp = 6 + Math.random() * 5;
          const hot = Math.random() < 0.55;
          fx.fire.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: _w.x * sp + v.vel.x, vy: _w.y * sp + v.vel.y + (Math.random() - 0.5) * 0.4, vz: _w.z * sp + v.vel.z, life: 0, max: 0.08 + Math.random() * 0.1, s0: hot ? 0.16 : 0.24, s1: hot ? 0.05 : 0.35, a0: 1, rot: Math.random() * 6, vr: 0, r: hot ? 0.45 : 1, g: hot ? 0.65 : 0.5, b: hot ? 1 : 0.15, seed: Math.random(), drag: 0, lift: 0 });
        }
      }
    }
    // סירה: קצף בירכתיים
    if (info.kind === 'boat' && Math.abs(v.speed) > 2) {
      _p.set(0, 0.1, info.len / 2).applyMatrix4(M);
      const n = poissonish(Math.abs(v.speed) * 2.5 * dt, v);
      for (let k = 0; k < n; k++) fx.smoke.spawn({ x: _p.x + (Math.random() - 0.5) * info.w * 0.6, y: _p.y, z: _p.z + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 1.5, vy: 0.2, vz: (Math.random() - 0.5) * 1.5, life: 0, max: 1.6 + Math.random(), s0: 0.5, s1: 2.4, a0: 0.55, rot: Math.random() * 6, vr: 0.5, r: 0.96, g: 0.98, b: 0.98, seed: Math.random(), drag: 2, lift: -0.15, flat: true });
    }
  }
  // מספר חלקיקים לפריים מתוך קצב (צבירה של השארית, כדי שקצב נמוך עדיין יפלוט)
  function poissonish(x, o) {
    o._acc = (o._acc || 0) + x;
    const n = Math.floor(o._acc);
    o._acc -= n;
    return Math.min(n, 8);
  }

  // ---------- המערכת ----------
  return {
    id: 'vehicles',
    needs: ['world', 'city'],
    async init(c) {
      ctx = c;
      colorRng = ctx.rng('colors');
      testMode = !!(ctx.params && ctx.params.get('test') === 'vehicles');
      if (testMode) {
        tg = createTestGround();
        root.add(tg.root);
        for (const p of tg.polys) statics.add(p.pts, p.h, p.id, p.kind, height(p.pts[0][0], p.pts[0][1]));
      }
      ground = createGround(ctx, tg);
      // הדגמים ברקע: קודם הנפוצים בתנועה ובמשטרה, אחר כך השאר (במגרש הניסוי הכול נבנה מיד ממילא)
      if (!testMode) {
        const first = ['sedan', 'hatch', 'taxi', 'suv', 'ev', 'minivan', 'van', 'police', 'pickup', 'luxury', 'truck', 'bus', 'jeep', 'sport'];
        const order = [...first, ...TYPES.filter((t) => !first.includes(t))];
        order.near = first;
        // הרכב שהשחקן מתחיל בו: הגאומטריה הקרובה הוכנה ב-Worker מתחילת הטעינה (core/main.js) — ה-enter של player צריך אותה מיד
        const nearPre = await takePrebuilt('vehicle.near');
        if (nearPre) { try { adoptGeo(nearPre.type, false, nearPre.G); } catch (e) { ctx.warn('הרכב של השחקן ייבנה כאן: ' + (e && e.message)); } }
        startGeoWorker(order);
        if (typeof Worker !== 'undefined' && !(ctx.sync ?? ctx.test)) setL1Job((type) => offload('vehicle.l1', { type }));
      }
      // הבניינים מ-world.json → מצולעים להתנגשות
      const W = ctx.api('world');
      const data = W && W.data();
      if (data && Array.isArray(data.buildings)) {
        for (const b of data.buildings) {
          if (!b.poly || b.poly.length < 3) continue;
          let cx = 0, cz = 0;
          for (const [x, z] of b.poly) { cx += x; cz += z; }
          cx /= b.poly.length; cz /= b.poly.length;
          if (b.style === 'containers' && inLiveStack(cx, cz)) continue; // הנמל החי: הגוש לא קיים (היה קיר בלתי נראה בנתיב ההעמסה)
          const base = W.heightAt(cx, cz) || 0;
          statics.add(b.poly, b.h || b.floors * 3.2 || 8, b.id, 'building', Number.isFinite(base) ? base : 0);
        }
      }
      statics.add(STACK_POLY, 7.8, 'port-stack', 'building', 2.6);
      const R = ctx.api('render');
      R.add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('city:prop-broken', onPropBroken);
      // בקשת r7-cars: רמת הפירוט של החומרים לפי האיכות בפועל של render (גם 'auto' — מגיע ב-render:quality)
      try { if (R.quality) setVehicleQuality(R.quality()); } catch { /* */ }
      ctx.on('render:quality', (e) => { try { if (e && e.level) setVehicleQuality(e.level); } catch { /* */ } });
      // פנס ראשי אמיתי (אחד) לרכב של השחקן בלילה
      spot = new THREE.SpotLight(0xfff1dc, 0, 75, 0.62, 0.55, 1.6);
      spotTarget = new THREE.Object3D();
      spot.target = spotTarget;
      root.add(spot, spotTarget);
      cockpit.navInit(root, navSrc); // המסך של הניווט: הרשת המוסתרת — שהתוכנית תקומפל במסך הטעינה
      if (testMode) spawnShowroom();
    },
    // בזמן מסך הטעינה, אחרי האתחול של כל המערכות (לא ב-init — עד סוף הטעינה V8 כבר היה זורק את מה שנלמד)
    prewarm() { const t0 = performance.now(); warmJit(); warmMs = performance.now() - t0; return null; },
    update,
    frame,
    save: () => ({ list: [...list.values()].filter((v) => v.driver === 'player').map((v) => { const o = pub(v); return { type: v.type, x: o.x, z: o.z, heading: v.heading, damage: v.damage, color: v.color, upg: v.upg }; }) }),
    // הרכב של השחקן נטען אצל player (player.car: דגם, צבע, נזק, מקום) — vehicles נטענת לפניו, כשהרכב הנכון עוד לא קיים.
    // list נשאר בשמירה לתאימות עם גרסאות קודמות; השדרוגים — economy מחילה על כל רכב שהשחקן נכנס אליו
    load() {},
    snapshot: () => ({
      count: list.size,
      list: [...list.values()].map((v) => { const o = originOf(v, _v); return { id: v.id, type: v.type, x: r3(o.x), z: r3(o.z), heading: r3(v.heading), speed: r3(v.speed), driver: v.driver }; }),
    }),
    dispose() {
      if (geoW) { clearTimeout(geoW.idle); try { if (geoW.w) geoW.w.terminate(); } catch { /* */ } geoW = null; }
      cockpit.dispose();
      if (ctx) ctx.api('render').remove(root);
      for (const v of list.values()) disposeVisual(v);
      for (const g of geoCache.values()) for (const k of ['shell', 'glass', 'detail', 'lights', 'glowGeo']) if (g[k] && g[k].dispose) g[k].dispose();
      for (const g of wheelCache.values()) g.dispose();
      geoCache.clear(); wheelCache.clear(); kinGeo.clear();
    },
    api,
  };

  function height(x, z) { return tg && tg.inside(x, z) ? tg.height(x, z) : 0; }

  // אולם התצוגה במגרש: כל הדגמים חונים בשורה, והסירות באגם
  function spawnShowroom() {
    const s = tg.spots.showroom;
    let x = s.x - 75;
    const show = ['#C8312B', '#F1F1EE', '#2F7FD1', '#15181C', '#F5B700', '#1F8A70', '#AEB4BA', '#E06A1A', '#6E1F2B', '#2AA6B8', '#4A4F55', '#E9DFC8'];
    let k = 0;
    for (const t of [...PRIVATE, ...SERVICE]) {
      const info = mkInfo(t);
      x += info.w / 2 + 1.4;
      const own = info.colors.length <= 4 ? info.colors[0] : show[k++ % show.length];
      spawn(t, { x, z: s.z + (info.len > 6 ? (info.len - 5) / 2 : 0), heading: 0 }, { driver: 'none', color: own });
      x += info.w / 2 + 1.4;
    }
    const lk = tg.spots.lake;
    BOATS.forEach((t, i) => spawn(t, { x: lk.x - 60 + i * 45, z: lk.z + 40, heading: 0 }, { driver: 'none' }));
    FISHING_BOATS.forEach((t, i) => spawn(t, { x: lk.x - 60 + i * 45, z: lk.z + 160, heading: 0 }, { driver: 'none' }));
  }
}

export { waves };

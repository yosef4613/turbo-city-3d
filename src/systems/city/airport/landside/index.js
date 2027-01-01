// הטרמינל — הצד של העיר (landside), מכונה 35 (גרסה 2, סבב 3). חזית הכניסה (כיכר, מזרקה, גגון, מפרצי הורדה/איסוף), תחנות אוטובוס,
// תחנת מוניות עם תור, חניון הטרמינל עם מחסום ולוח "פנוי/מלא", השכרת רכב, מלון השדה, לוח הטיסות הגדול, גינון, שלטים, תאורת לילה.
// החיבור: שורה אחת ב-airport/index.js (buildLandside). הפריסה — layout.js (משותפת עם tools/worldgen/landside.mjs, שמוסיף את נתוני העולם:
// תחנות אוטובוס בקו 2, דקלים, פנסים, רכבים חונים). בנוי כולו בגאומטריית האריחים של city (env.geo), + רשת שלטים אחת, + רכבים מוזמנים
// (5 סוגים), + נקודות אור אחת, + לוח הטיסות (קנבס חי של הטרמינל, createBoard). קריאות ציור: ~12 (בלי אריחים).
import * as THREE from 'three';
import { landsideLayout, lotFree } from './layout.js';
import { createLandsideSignsSteps } from './signs.js';
import { createSignBatch } from './sbatch.js';
import { buildFront } from './front.js';
import { buildBusStops } from './transit.js';
import { buildParking } from './parking.js';
import { buildHotel } from './hotel.js';
import { buildWalkways } from './walkway.js';
import { buildBarriers } from './barrier.js';
import { LAND } from '../../../../shared/landstate.js';
import { buildLotsSteps } from './lots.js'; // חניוני P2–P5 והעובדים (r10-landside)
import { createFarCars } from './lots_far.js';
import { CARS } from '../../street/parked_data.js';
import { CAR_LOTS, LOT_BUSES, LOT_CARS } from '../../../../shared/landlots.js';
import { MEN } from './prims.js';
import { createStanders } from '../../../peds/standers.js';
import { F, STYLE } from '../../../peds/mesh.js';
import { makePlan, liveFlights } from '../terminal/plan.js';
import { createBoard, signGeometry } from '../terminal/labels.js';

const NEAR = 700;   // מ' מהמלבן של הצד של העיר: מעבר לזה — רק ההילות (בלילה)
const FAR = 1500;

// הרשומות של man() (prims.js) → מראה של הולכי הרגל: כובע מצחייה או כיפה; חליפה, סוודר או חולצה; ילדים אין כאן
function standerLook(q, i) {
  const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, vest = q.shirt === '#ff8a1f', r = (k) => ((i * 37 + k * 53) % 100) / 100, kip = !q.hat;
  const top = vest ? F.VEST : r(1) < 0.3 ? F.JACKET : r(1) < 0.55 ? F.SWEATER : F.TUCK, dark = top === F.JACKET;
  return { x: q.x, y: q.y, z: q.z, yaw: q.yaw, L: { kind: r(2) > 0.85 ? 'old' : 'man', h: q.h, skin: lin(q.skin), hair: r(2) > 0.85 ? 0.8 : r(3) < 0.5 ? r(4) * 0.08 : 1 + r(4) * 0.4, pants: lin(q.trousers),
    shirt: vest || top === F.TUCK && !dark ? lin(vest ? '#26303a' : q.shirt) : lin('#eceae4'), coat: lin(vest ? '#ff7a10' : dark ? '#1c2028' : q.shirt), acc: lin(q.hat || (r(5) < 0.5 ? '#101216' : '#1f2a44')), style: vest ? STYLE.HIVIS : 0,
    flags: top | (kip ? F.KIPPAH : F.CAP) | (r(6) < 0.6 ? F.BEARD : 0) | (r(7) < 0.3 ? F.GLASSES : 0) | (kip && r(8) < 0.4 ? F.PEOT : 0) } };
}

export function* buildLandsideSteps(L, world, env, ctx) { // מחולל: yield בין החלקים (shared/slice.js)
  const S = landsideLayout(world, L);
  if (!S) return null;
  const warn = (m) => { try { ctx.warn(m); } catch { /* */ } };
  const t0 = performance.now();
  let buildMs = 0;
  const signs = yield* createLandsideSignsSteps(ctx, S, env.primes);
  const B = createSignBatch(signs.uvOf);
  // מעקב אחרי שכבות האריחים שנוגעים בהן (גאומטריה חדשה באריח שלא היה בו — קריאת ציור נוספת)
  const touched = new Map(), fresh = [];
  const genv = Object.assign(Object.create(env), {
    geo(x, z, layer) {
      const g = env.geo(x, z, layer);
      if (!touched.has(g)) { touched.set(g, g.count); if (!g.count) fresh.push(layer + '@' + Math.floor(x / 500) + ',' + Math.floor(z / 500)); }
      return g;
    },
  });
  const Z = { S, env: genv, B, halos: [], colliders: [], board: null, ledPanel: null, walk: null };
  const parts = {}; MEN.length = 0;
  const safe = (name, fn) => { try { parts[name] = fn(Z); } catch (e) { warn('הצד של העיר: ' + name + ' — ' + (e && e.message)); if (ctx.test) console.error(e); } };
  yield; safe('front', buildFront);
  yield; safe('bus', buildBusStops);
  yield; safe('parking', buildParking);
  yield; safe('hotel', buildHotel);
  yield; safe('walkways', buildWalkways);
  yield; try { if (world.landLots) parts.lots = yield* buildLotsSteps(Z, env); } catch (e) { warn('חניוני השדה: ' + (e && e.message)); if (ctx.test) console.error(e); }
  if (Z.gates && Z.barriers) { LAND.base = Z.barriers.length; LAND.gates = Z.gates; Z.barriers = Z.barriers.concat(Z.gates); }
  let tileTris = 0;
  for (const [g, c0] of touched) tileTris += (g.count - c0) / 3;
  for (const c of Z.colliders) { try { env.addCollider(c); } catch (e) { warn('collider ' + c.id); } }

  const group = new THREE.Group();
  group.name = 'landside';
  // השלטים: רשת אחת
  const signMat = new THREE.MeshStandardMaterial({ map: signs.tex, emissiveMap: signs.tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.55, metalness: 0.05 });
  const signMesh = new THREE.Mesh(B.build(), signMat);
  signMesh.name = 'landside-signs'; signMesh.castShadow = false; signMesh.receiveShadow = true; signMesh.userData.tcShadowSet = true;
  group.add(signMesh);
  yield;
  // הרכבים
  // (r9-realcars) הרכבים בחניונים, בהשכרה ובתור המוניות: הדגמים האמיתיים, ואפשר להיכנס אליהם (street/yard_cars.js)
  const floorAt = (x, z) => (x > S.eastLot.x0 - 2 && x < S.eastLot.x1 && z > S.eastLot.z0 - 1 && z < S.eastLot.z1 + 1 ? S.eastLot.yTop : (x > S.rentLot.x0 - 2 && x < S.rentLot.x1 && z > S.rentLot.z0 - 1 && z < S.rentLot.z1 + 1 ? S.rentLot.yTop : S.G + 0.33));
  const TYPE = { van: 'minivan', taxi: 'turbo_taxi' }, real = S.cars.map((c) => ({ x: c.x, z: c.z, heading: c.h, type: c.taxi ? TYPE.taxi : TYPE[c.type] || c.type || 'sedan', color: c.color || '#cccccc', y: floorAt(c.x, c.z) + 0.03, flat: true, drive: true, ...(c.lot === 'rent' ? { place: 'air_rent', i: c.i } : {}) }));
  // P2–P5 והעובדים: אותם רכבים, עם פירוט מלא רק ממש מקרוב (near) וטווח קצר (cut); מרחוק — lots_far.js
  const lotCars = world.landLots ? LOT_CARS.map((c) => ({ x: c.x, z: c.z, heading: c.h, type: c.type, color: c.hex, drive: true, near: 2.4, cut: 12, place: c.lot, i: c.i })) : [];
  const far = world.landLots ? real.filter((c) => c.type !== TYPE.taxi).concat(lotCars) : []; for (const c of far) c.got = (q) => { c.q = q; };
  const buses = world.landLots ? LOT_BUSES.map((c) => ({ x: c.x, z: c.z, heading: c.h, type: c.type, color: c.hex || CARS[c.type].col[0], drive: true, place: c.lot, i: c.i })) : [];
  env.realCars = (env.realCars || []).concat(real, lotCars, buses);
  const farCars = far.length ? createFarCars(far, env.H) : null; if (farCars) for (const m of farCars.meshes) group.add(m);
  // פנוי / מלא: מקומות פחות מי שעומד שם, לכל חניון. נספר מחדש פעם בשנייה
  const lotKey = { air_staff: 'E1', air_staff_s: 'E1' }, totals = {}; for (const l of CAR_LOTS) { const k = lotKey[l.id] || l.code; totals[k] = (totals[k] || 0) + l.stalls.length; }
  const freeNow = () => { const o = { ...totals }; for (const c of lotCars) { const s = c.q && c.q.slot; if (!s || s.on || s.vid) o[lotKey[c.place] || CAR_LOTS.find((l) => l.id === c.place).code]--; } return o; };
  // לוח הטיסות הגדול (אותו לוח של הטרמינל מבפנים — createBoard)
  yield;
  let board = null, boardMesh = null, boardMat = null, flights = null;
  if (Z.board) {
    try {
      const P = makePlan(L);
      flights = [];
      // הטיסות האמיתיות של השדה — אותן שורות כמו בטרמינל מבפנים
      try { ctx.on('airport:flights', (e) => { const list = liveFlights(e, ctx.clock ? ctx.clock.tod : 12); if (list) api.setFlights(list); }); } catch { /* מתעלמים */ }
      board = createBoard(P, flights, { getRenderer: () => ctx.api('render').renderer(), screens: false, sync: !!(ctx.sync ?? ctx.test) });
      board.update(((ctx.clock && ctx.clock.tod) || 12) * 60); // הציור המלא הראשון — מאחורי מסך הטעינה
      boardMat = new THREE.MeshStandardMaterial({ map: board.tex, emissiveMap: board.tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.05 });
      const b = Z.board, off = 0.36;
      boardMesh = new THREE.Mesh(signGeometry([
        { cell: 'board', x: b.x, y: b.y, z: b.z - off, w: b.w, h: b.h, face: 'n' },
        { cell: 'board', x: b.x, y: b.y, z: b.z + off, w: b.w, h: b.h, face: 's' },
      ], board.uvOf), boardMat);
      boardMesh.name = 'landside-board'; boardMesh.castShadow = false; boardMesh.userData.tcShadowSet = true;
      group.add(boardMesh);
    } catch (e) { warn('לוח הטיסות החיצוני: ' + (e && e.message)); }
  }
  const men = MEN.length ? createStanders(MEN.map(standerLook), 'landside-people') : null; MEN.length = 0;
  if (men) group.add(men.group);
  let barriers = null;
  if (Z.barriers) { try { barriers = buildBarriers(Z.barriers); group.add(barriers.group); } catch (e) { warn('מחסום: ' + (e && e.message)); } }
  const halos = Z.halos;   // הילות האור — מצטרפות לנקודות האור של השדה (airport/lights.js: L.extraHalos) — בלי קריאת ציור נוספת
  env.extra.push(group);
  buildMs = Math.round(performance.now() - t0);

  // ---- חיווי תנועה: מרכז ומידות לבדיקת מרחק ----
  const bx0 = world.landLots ? 1310 : S.hotel.x0 - 20, bx1 = world.landLots ? 2738 : S.eastLot.x1 + 20, bz0 = S.rentLot.z0 - 10, bz1 = S.zN + 6;
  let render = null, lastLot = -1, lastT = 0, lotT = 1e9, lots = null;
  const api = {
    layout: S,
    group,
    halos,
    board: () => board,
    flights: () => flights,
    setFlights(list) { if (flights && list !== flights) { flights.length = 0; flights.push(...list); } },   // (הלוח קורא מאותו מערך)
    barriers: () => (barriers ? barriers.state() : []),
    lots: () => lots, far: farCars,
    stats: () => ({ far: farCars ? farCars.count : 0, lotCars: lotCars.length, gates: Z.gates ? Z.gates.length : 0, cars: S.cars.length, halos: halos.length, signs: B.count() / 3, colliders: Z.colliders.length, buildMs, tileTris: Math.round(tileTris), freshLayers: fresh.slice(), stalls: S.eastLot.stalls.length, rentStalls: S.rentLot.stalls.length }),
    lot: () => lotFree(S, (ctx.clock && ctx.clock.tod) || 12),
    force: null,
  };
  // המחסומים של החניונים (מ-base): systems/landlots מחליט — כרטיס, תשלום, רכבים שנכנסים ויוצאים. בלעדיו — לפי השחקן, כמו P1
  const want = (i, a) => (i < LAND.base ? null : LAND.want ? LAND.want(LAND.gates[i - LAND.base], a) : null);
  function frame(night, t, cam) {
    const px = cam ? cam.x : (bx0 + bx1) / 2, pz = cam ? cam.z : (bz0 + bz1) / 2;
    const dx = Math.max(0, bx0 - px, px - bx1), dz = Math.max(0, bz0 - pz, pz - bz1);
    const d = Math.hypot(dx, dz, cam && Number.isFinite(cam.y) ? Math.max(0, cam.y - 350) : 0);
    const forced = api.force;
    group.visible = forced !== null ? forced : d < FAR;
    if (!group.visible) return;
    const near = forced === true || d < NEAR;
    if (farCars) farCars.frame(cam, S.G);
    signMesh.visible = near; if (men) men.group.visible = near; if (boardMesh) boardMesh.visible = near;
    if (barriers && barriers.group) barriers.group.visible = near && (forced === true || !cam || Z.barriers.some((b) => (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2 < 48400)); // זרוע בעובי 12 ס"מ: מעבר ל-220 מ' היא פחות מפיקסל וקריאת ציור שלמה
    // r3-perf3: זרועות המחסום הן מופעים, ורחוק הן רק עלות
    signMat.emissiveIntensity = 0.12 + 0.95 * Math.max(0, Math.min(1, night));
    if (boardMat) boardMat.emissiveIntensity = 0.5 + 0.5 * Math.max(0, Math.min(1, night));
    if (!near) return;
    if (men) men.frame(night, t, cam);
    const tod = (ctx.clock && ctx.clock.tod) != null ? ctx.clock.tod : 12;
    // לוח "פנוי/מלא": מתעדכן כשהמספר משתנה; הלוח הגדול — פעם בדקה של המשחק
    const lot = lotFree(S, tod);
    if (lot.free !== lastLot) { lastLot = lot.free; signs.setLot(lot.free, lot.total); }
    const MK = env.marks; // ?test&budget — מקטעי זמן
    if (lotCars.length && Math.abs(t - lotT) > 1) { lotT = t; lots = freeNow(); lots.P1 = lot.free; signs.setLots(lots); }
    let tk = MK ? performance.now() : 0;
    signs.frame();
    if (MK) { const t2 = performance.now(); MK.add('city.landside.signs', t2 - tk); tk = t2; }
    if (board) board.update(tod * 60); // תא או רצועה אחת לפריים
    if (MK) { const t2 = performance.now(); MK.add('city.landside.board', t2 - tk); tk = t2; }
    if (barriers) {
      let p = null; try { p = ctx.api('player').position(); } catch { p = null; }
      barriers.update(Math.min(0.1, Math.max(0, t - lastT)), p ? p.x : NaN, p ? p.z : NaN, null, want);
    }
    lastT = t;
  }
  api.frame = frame;
  return api;
}

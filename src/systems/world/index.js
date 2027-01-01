// עולם ושטח (world) — המערכת המלאה. החוזה: PLAN.md סעיף 12.3.
// טוענת את world.json (עם החלקים), בונה את השטח מ-heightAt המשותף (src/shared/terrain.js) באריחים עם LOD,
// חומר קרקע פרוצדורלי לפי המסכות (areas, רובעים, כבישים), רציפים ושובר גלים, צמחייה (עצים, שיחים, דשא),
// ומים בסיסיים עד שהמים של render בסצנה. השאלות על העולם (גובה, מים, רובע, משטח, הכביש הקרוב, אזור) — ב-api.
//
// עדכון רמות הפירוט: בתוך updateMatrixWorld של הקבוצה שלנו — כלומר בתוך renderer.render, אחרי שהמצלמה כבר
// במקומה הסופי לפריים (גם עקיפת המצלמה של render), ולפני הסינון והציור. כך גם הפריים הראשון אחרי קפיצה מדויק.
import { walkMatrices } from '../../shared/matrices.js';
import { applySite } from '../city/synagogue/layout.js';
import { applyDealer } from '../../shared/dealer.js';
import { applyImport, importPoi } from '../../shared/importlot.js'; // מגרש היבוא (r9-import)
import { heavyPois } from '../../shared/importheavy.js';
import { applyShuls } from '../../shared/shuls.js'; // בתי הכנסת בשכונות והישיבה (r8-shuls)
import { applyDepots } from '../../shared/depots.js';
import { applyAirfield } from '../../shared/airfield_ext.js'; // אזור התובלה וחניון המטוסים (r10-cargo)
import { applyLandLots } from '../../shared/landlots.js'; // החניונים של צד העיר בשדה (r10-landside)
import { applyAquarium } from '../../shared/aquarium.js';
import * as THREE from 'three';
import { heightAt, heightFast, fastTick, isWater, inSea, WORLD_SIZE, waterLevelAt } from '../../shared/terrain.js';
import { DEFAULT_POIS, DEFAULT_SPAWN } from './pois.js';
import { buildMasksSteps } from './masks.js';
import { loadMasks, MASKS_FILE } from './baked.js';
import { sliced, breathe } from '../../shared/slice.js';
import { polyIndex, roadIndex, pointGrid } from './query.js';
import { createGroundMaterial } from './ground_material.js';
import { startPrebuild, takePrebuilt } from '../../core/prebuild.js';
import { early, fillWhile } from '../../core/early.js';
import { buildNetSteps, bareNet, relinkLanes } from '../traffic/lanes.js';
import { cached, keepCached } from '../../core/boot_cache.js';
import { roadsArgs } from '../../shared/roads_args.js';
import { createTerrainTiles } from './terrain_tiles.js';
import { createVegetation } from './vegetation.js';
import { createBasicWater } from './water_basic.js';
import { createAreas3d } from './areas3d.js';
import { planCableBridge } from '../../shared/cablebridge.js';
import { airportKeepOut, homeKeepOut, growthKeepOut, railKeepOut, lotKeepOut, museumKeepOut, cruiseKeepOut, quayKeepOut, missionKeepOut, fuelKeepOut, shopKeepOut, depotKeepOut, licenseKeepOut } from './keepout.js';
import { CRUISE_QUAY } from '../port/routes.js';
import { parkPoi } from '../city/funpark/plan.js'; // פארק הטיילת (r8-park)
import { planCablecar } from '../../shared/cablecar.js';
import { extendWorld } from '../../shared/bigbridges.js';
import { towerPoi } from '../../shared/clocktower.js'; // r4-fortress
import { fortPois, fortKeepOut } from '../../shared/fortress.js';
import { farmPoi, farmKeepOut } from '../../shared/farm.js';
import { safariPoi, safariKeepOut, safariDry } from '../../shared/safari.js';
import { clearSignViews } from '../../shared/signview.js';
import { addPalm, palmDist, PALM, PALM_POLYS } from '../../shared/palm.js';
import { PORT } from '../../shared/portstate.js';
import { addFerry, ferryDeck } from '../../shared/ferry.js';
import { addNetpier, netpierKeepOut } from '../../shared/trawl.js';
import { addMallTrees } from '../../shared/mall_grounds.js';
import { addHospitalTrees } from '../../shared/hospital_grounds.js';
import { planParks } from '../../shared/parks.js';
import { addEdge } from '../../shared/world_edge.js'; // r8-north: קצות העולם
import { addNorth, inNorth, northKind } from '../../shared/north.js'; // r8-north

const SIZE = WORLD_SIZE;
// מרחקי רמות הפירוט של השטח לפי האיכות (סבב 3 — GPU משולב: פחות משולשים בכל מעבר)
const LOD_K = { high: 1, medium: 0.8, low: 0.55 };

// בדיקת תקינות בסיסית של world.json — לא תקין → זורקים, והליבה עוברת לגיבוי
export function validateWorld(w) {
  if (w === null || w === undefined) return;
  const bad = (m) => { throw new Error('world.json לא תקין: ' + m); };
  if (typeof w !== 'object' || Array.isArray(w)) bad('לא אובייקט');
  if (w.districts !== undefined && !Array.isArray(w.districts)) bad('districts');
  if (w.areas !== undefined && !Array.isArray(w.areas)) bad('areas');
  if (w.poi !== undefined && !Array.isArray(w.poi)) bad('poi');
  if (w.roads !== undefined && (typeof w.roads !== 'object' || (w.roads.edges !== undefined && !Array.isArray(w.roads.edges)))) bad('roads');
  if (w.props !== undefined && w.props.trees !== undefined && !Array.isArray(w.props.trees)) bad('props.trees');
  for (const t of (w.props && w.props.trees) || []) if (!Array.isArray(t) || !Number.isFinite(t[0]) || !Number.isFinite(t[1])) bad('עץ');
}

export default function create() {
  let ctx = null;
  let world = null;
  let pois = DEFAULT_POIS, basePois = DEFAULT_POIS, homePoi = null;
  let masks = null, districts = null, areas = null, roads = null, poiGrid = null;
  let material = null, terrain = null, veg = null, water = null, areas3d = null;
  let pendingError = null;
  let time = 0, frames = 0, waterMode = 'basic';
  let inRaycast = false;
  const PIER_DECK = 1.7; // פני הרציף (city/areas.js: fixed 1.7)
  const root = new THREE.Group();
  root.name = 'world';
  const lastCam = new THREE.Vector3(1e9, 0, 1e9);
  const camPos = new THREE.Vector3();

  const reAdd = (e) => {
    if (e.id !== 'render') return;
    ctx.api('render').add(root);
    // ההקשר של WebGL התחלף — ה-billboard (render target) צריך להיבנות מחדש
    rebuildVegetation();
  };
  const onQuality = () => { lastCam.set(1e9, 0, 1e9); };
  // ה-POI של הבית (player_home) — מ-home, שעולה אחרי world: באירוע home:ready, ובדיקה מדי פעם ב-update (גם home
  // בגיבוי, או אירוע שהוחמץ). נוסף לרשימת המקומות של world (pois/poi/query) — סבב 4
  let homeTry = 0;
  function syncHomePoi() {
    let p = null;
    try { const h = ctx.api('home'); p = h && typeof h.poi === 'function' ? h.poi() : null; } catch (e) { p = null; }
    if (!p || !p.id || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
    if (homePoi && homePoi.x === p.x && homePoi.z === p.z) return true;
    homePoi = { id: p.id, kind: p.kind || 'place', name: p.name, x: p.x, z: p.z, heading: p.heading, radius: p.radius, building: null };
    mergePois();
    return true;
  }
  const onHomeReady = () => { syncHomePoi(); };
  // מוסך טורבו גדל (growth, גרסה 2 סבב 3): growth.pois() — מקומות שמחליפים (garage_turbo אחרי המעבר למתחם) או נוספים
  // (turbo_branch). באירוע growth:poi. כל מי שקורא poi('garage_turbo') — משימות, גרר, דמויות, המוסך — מקבל את המקום החדש.
  let growthPois = [];
  function mergePois() {
    let list = basePois;
    if (growthPois.length) { const ids = new Set(growthPois.map((q) => q.id)); list = list.filter((q) => !ids.has(q.id)).concat(growthPois); }
    if (homePoi) list = list.filter((q) => q.id !== homePoi.id).concat([homePoi]);
    pois = list;
    poiGrid = pointGrid(pois, (q) => [q.x, q.z], 64);
  }
  const onGrowthPoi = (e) => {
    const l = e && Array.isArray(e.pois) ? e.pois : [];
    growthPois = l.filter((q) => q && q.id && Number.isFinite(q.x) && Number.isFinite(q.z)).map((q) => ({ id: q.id, kind: q.kind || 'place', name: q.name, x: q.x, z: q.z, heading: q.heading, radius: q.radius, building: null }));
    mergePois();
  };
  // שחזור הקשר WebGL: אטלס העצים הרחוקים צויר ל-render target — התוכן שלו אבד, אופים מחדש (סבב 3)
  let glCanvas = null;
  const onGlRestored = () => { try { rebuildVegetation(); } catch (e) { pendingError = e; } };

  function quality() {
    const q = (ctx.api('render') && ctx.api('render').quality()) || (ctx.settings && ctx.settings.get('quality')) || 'high';
    return q === 'low' || q === 'medium' ? q : 'high';
  }

  function rebuildVegetation() {
    if (veg) { root.remove(veg.group); veg.dispose(); veg = null; }
    const r = ctx.api('render');
    veg = createVegetation({ world, masks, renderer: r && r.renderer ? r.renderer() : null, quality: quality() });
    root.add(veg.group);
    lastCam.set(1e9, 0, 1e9);
  }

  const plP = {};
  // רענון לפי המצלמה (נקרא מתוך renderer.render, ומ-frame)
  function refresh() {
    const r = ctx.api('render');
    const cam = r && r.camera ? r.camera() : null;
    if (!cam) return;
    if (cam.parent) cam.getWorldPosition(camPos); else camPos.copy(cam.position);
    const jump = camPos.distanceTo(lastCam) > 120;
    // r4-stall-drive: קפיצת מצלמה (F4, משימה, יציאה מפנים) — לא "הכול מיד": הצמחייה בנתה את כל הבלוקים בפריים אחד (~20 מ"ש,
    // ‎80 במחשב חלש). עכשיו — מנה גדולה יותר בזמן קצוב (vegetation.refresh, boost), והשאר בפריימים הבאים
    const sync = !!(ctx.sync ?? ctx.test); // ?test&budget — כמו במשחק
    // בלי הקצאות בפריים (סבב 4): הפרמטרים בנפרד, לא באובייקט
    const q = quality(), Rk = q === 'high' ? ctx.api('render') : null, hk = Rk && Rk.lodK ? Rk.lodK() : 1; // r4-fast2x: מרחקי הפירוט ב-high
    const M = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (main.js)
    const t0 = M ? performance.now() : 0;
    if (terrain) terrain.update(camPos, sync, (LOD_K[q] || 1) * hk, q === 'low', cam);
    const t1 = M ? performance.now() : 0;
    if (veg) {
      const pl = ctx.api('player'), pp = pl && pl.positionInto ? pl.positionInto(plP) : null; // plP — בלי הקצאה בפריים
      veg.setNear(pp ? Math.hypot(pp.x - camPos.x, pp.y + 1 - camPos.y, pp.z - camPos.z) : 1e9);
      veg.refresh(camPos, sync, q, cam, jump);
    }
    if (M) { M.add('world.terrain', t1 - t0); M.add('world.veg', performance.now() - t1); }
    lastCam.copy(camPos);
  }
  root.updateMatrixWorld = (force) => {
    if (!pendingError) {
      const hk = ctx.engine && ctx.engine.hook; // ?test&budget — מדידה (main.js)
      const t0 = hk ? performance.now() : 0;
      try { refresh(); } catch (e) { pendingError = e; }
      if (hk) hk.world += performance.now() - t0;
    }
    walkMatrices(root, force);
  };

  // מטמון מדויק של heightAt/isWater (אותו x,z בדיוק → אותה תוצאה; heightAt דטרמיניסטי): בכל צעד כל רכב שואל
  // את אותן נקודות כמה פעמים (normalAt + surfaceAt + הגובה עצמו), וכל קריאה — מצולעים, רעש, נהר. ~פי 2.5 פחות חישובים.
  const HC = 4096, HM = HC - 1;
  const hcX = new Float64Array(HC).fill(NaN), hcZ = new Float64Array(HC), hcH = new Float64Array(HC), hcW = new Int8Array(HC);
  const hslot = (x, z) => (Math.imul(Math.floor(x * 8), 73856093) ^ Math.imul(Math.floor(z * 8), 19349663)) & HM;
  let running = false; // מהצעד הראשון: מה שנבנה בטעינה מקבל את החישוב המלא
  function hAt(x, z) {
    const i = hslot(x, z);
    if (hcX[i] === x && hcZ[i] === z) return hcH[i];
    const h = running ? heightFast(x, z) : heightAt(x, z);
    hcX[i] = x; hcZ[i] = z; hcH[i] = h; hcW[i] = -1;
    return h;
  }
  function waterAt(x, z) {
    const i = hslot(x, z);
    if (hcX[i] === x && hcZ[i] === z) {
      if (hcW[i] < 0) hcW[i] = isWater(x, z) ? 1 : 0;
      return hcW[i] === 1;
    }
    return isWater(x, z);
  }

  function normalAt(x, z) {
    const e = 1;
    const nx = hAt(x - e, z) - hAt(x + e, z), nz = hAt(x, z - e) - hAt(x, z + e);
    const l = Math.sqrt(nx * nx + 4 * e * e + nz * nz); // (סבב 4: לא Math.hypot — איטי פי ~12 ומקצה מספר גם בקוד ממוטב)
    return { x: nx / l, y: (2 * e) / l, z: nz / l };
  }

  function surfaceAt(x, z) {
    const h = hAt(x, z); // קודם הגובה (ממלא את המטמון), ואז המים מאותה משבצת — פונקציות טהורות, הסדר לא משנה
    if (waterAt(x, z)) return 'water';
    { const pd = palmDist(x, z); if (pd > 0) return pd < PALM.BEACH ? 'sand' : 'grass'; } // אי הדקל
    const n = normalAt(x, z);
    if (z < 0 && inNorth(x, z)) { const k = northKind(x, z); if (k === 1 || k === 4) return 'ground'; if (k === 2 || k === 3) return 'dirt'; } // כביש סלול, ודרך עפר
    if (Math.sqrt(n.x * n.x + n.z * n.z) / n.y > 0.55) return 'rock';
    if (masks && x >= 0 && z >= 0 && x < SIZE && z < SIZE) {
      if (masks.at(masks.sand, x, z) > 0.5) return 'sand';
      if (masks.coast(x, z) > 0.4 && h < 2.4 && masks.river(x, z) < 0.3) return 'sand';
      if (masks.at(masks.paved, x, z) > 0.5 || masks.at(masks.asphalt, x, z) > 0.5) return 'ground';
      if (masks.at(masks.lawn, x, z) > 0.5) return 'grass';
      if (masks.style(x, z)[1] > 0.5) return 'ground';
      return 'grass';
    }
    return h < 2 ? 'sand' : 'grass';
  }

  function district(x, z) {
    if (!districts) return null;
    const d = districts.first(x, z);
    return d ? { id: d.id, name: d.name, style: d.style } : null;
  }

  const api = {
    data: () => world, // world.json המלא (או null) — קריאה בלבד!
    size: () => [SIZE, SIZE],
    heightAt: hAt,
    heightFn: () => hAt, // הפונקציה עצמה, לקריאות בתוך לולאות (vehicles/ground.js: ‎~130 בצעד) — בלי העטיפה של ctx.api
    normalAt,
    isWater: waterAt,
    waterLevel: (x, z) => (z < 0 ? waterLevelAt(x, z) : 0), // בלי נקודה — הים; עם נקודה — גם אגם הצפון
    surfaceAt,
    district,
    pois: () => pois,
    poi: (id) => pois.find((p) => p.id === id) || null,
    spawn: () => (world && world.spawns && world.spawns.player) || DEFAULT_SPAWN,
    parkedSpawns: () => (world && world.spawns && world.spawns.parked) || [],
    // גובה הדק של רציף (areas kind 'pier') בנקודה, או null — הולכים עליו ברגל אל הסירה (דוח ch4-6, m19)
    deckAt(x, z) {
      if (PORT.ferry) { const f = ferryDeck(x, z); if (f != null) return f; } // סיפון המעבורת — קרקע שזזה (shared/ferry.js)
      if (!areas) return null;
      for (const a of areas.all(x, z)) {
        if (a.kind === 'pier') return PIER_DECK;
        if (a.kind === 'breakwater') return 1.3; // שובר הגלים מצויר כרציף אבן (city/areas.js) — אפשר לעלות אליו מסירה
      }
      return null;
    },
    // כמו heightAt, כולל גשרים (דרך city.heightOnRoad) ורציפים
    raycastGround(x, z) {
      let h = hAt(x, z);
      const dk = api.deckAt(x, z);
      if (dk != null && dk > h) h = dk;
      if (inRaycast) return h;
      inRaycast = true;
      try {
        const c = ctx && ctx.api('city');
        const r = c && c.heightOnRoad ? c.heightOnRoad(x, z) : null;
        return typeof r === 'number' && Number.isFinite(r) && r > h - 0.5 ? r : h;
      } finally { inRaycast = false; }
    },
    // (r4-gfx-nature) העיר מוסרת את המשטחים הקשיחים שציירה (גאומטריה: p, q, count) — בלי עשב, שיחים ופרחים עליהם; paveDone — בסוף
    addPaving(g, low, skipKind) { if (masks && g && g.count) masks.addPaving(g.p, g.q, g.count, low, skipKind, heightAt); },
    paveDone() { if (veg) veg.invalidate(); },
    // ---- תוספות (בקשה לחוזה בדיווח של סבב 2): ----
    // הכביש הקרוב מ-world.roads: {edgeId, x, z, dist, heading, cls, name, width, bridge} | null
    nearestRoad: (x, z, maxDist = 200) => (roads ? roads.nearest(x, z, maxDist) : null),
    districtAt: (x, z) => district(x, z),
    // כמה אריחי שטח סביב הנקודה עוד מוצגים בפירוט גס (מחכים ל-Worker) — מסך הקפיצה מחכה ל-0 (ui/warp.js)
    nearPending: (x, z) => (terrain && terrain.nearPending ? terrain.nearPending(x, z) : 0),
    trunksNear: (x, z, r, out = []) => (veg && veg.trunksNear ? veg.trunksNear(x, z, r, out) : out), // גזעי עצים להתנגשות (vehicles)
    // מה יש באזור: גובה, מים, משטח, רובע, שטחים (areas) שמכילים את הנקודה, מקומות ועצים ברדיוס, הכביש הקרוב
    query(x, z, r = 50) {
      const inside = areas ? areas.all(x, z).map((a) => ({ id: a.id, kind: a.kind, name: a.name })) : [];
      const near = poiGrid ? poiGrid.within(x, z, r).map((i) => pois[i]).map((p) => ({ id: p.id, kind: p.kind, name: p.name, dist: Math.round(Math.hypot(p.x - x, p.z - z) * 10) / 10 })).sort((a, b) => a.dist - b.dist) : [];
      return {
        x, z, r,
        height: Math.round(heightAt(x, z) * 100) / 100,
        water: isWater(x, z),
        sea: inSea(x, z),
        surface: surfaceAt(x, z),
        district: district(x, z),
        areas: inside,
        pois: near,
        road: roads ? roads.nearest(x, z, r) : null,
        trees: veg ? veg.treesNear(x, z, r) : 0,
      };
    },
  };

  return {
    id: 'world',
    needs: ['render'],
    async init(c) {
      ctx = c;
      const t0 = performance.now();
      ctx.data.json(MASKS_FILE); // יורד במקביל
      world = applyImport(applyAquarium(applyShuls(applyDealer(applySite(await ctx.data.parts('world/world')))))); // סוכנות הרכב (r7-dealer) + + המגרש של בית הכנסת הגדול (r4-synagogue)
      validateWorld(world);
      clearSignViews(world); // עצים שהסתירו שלט ודלת של מקום שנכנסים אליו — זזים הצידה (shared/signview.js)
      try { addPalm(world); } catch (e) { ctx.warn('world: אי הדקל לא נוסף — ' + (e && e.message)); } // r4-island
      try { addMallTrees(world); addHospitalTrees(world); } catch (e) { ctx.warn('world: העצים סביב הקניון — ' + (e && e.message)); }
      // גשר המגדלים (r4-bridges): הכביש החדש סביב אגן הנמל — לפני המסכות, אינדקס הכבישים וכל המערכות שקוראות data()
      try { extendWorld(world); } catch (e) { ctx.warn('world: כביש גשר המגדלים לא נוסף — ' + (e && e.message)); }
      try { applyAirfield(world); } catch (e) { ctx.warn('world: אזור התובלה לא נוסף — ' + (e && e.message)); }
      try { applyLandLots(world); } catch (e) { ctx.warn('world: חניוני השדה לא נוספו — ' + (e && e.message)); }
      try { addNorth(world); applyDepots(world); addEdge(world, isWater); } catch (e) { ctx.warn('world: הצפון לא נוסף — ' + (e && e.message)); } // r8-north
      // הרכבל מההר לעיר (r3-cablecar): שני מקומות (F4, מפה, GPS), קו למפה, ושטחים בלי עצים — מתכנן אחד משותף (shared/cablecar.js)
      let cableKeep = [];
      try {
        if (world && world.roads && Array.isArray(world.poi) && !world.cablecar) {
          const cc = planCablecar(world);
          for (const q of cc.poi) if (!world.poi.some((p) => p.id === q.id)) world.poi.push(q);
          world.cablecar = { line: cc.mapLine, pylons: cc.pylons.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]), stations: cc.poi.map((q) => ({ id: q.id, name: q.name, x: q.x, z: q.z })) };
          cableKeep = cc.keepOut;
        }
      } catch (e) { ctx.warn('world: הרכבל לא נטען — ' + (e && e.message)); }
      addFerry(world); // המעבורת לאי (r5-port)
      addNetpier(world); // רציף הרשת בנמל הדייגים (r9-trawler)
      // r4-fortress: מגדל השעון בכיכר ומבצר הצוק — מקומות במפה, ב-F4 וב-GPS
      if (world && world.roads && Array.isArray(world.poi)) for (const q of [towerPoi(), ...fortPois(), farmPoi(), safariPoi(), parkPoi(), importPoi(), ...heavyPois()]) if (!world.poi.some((p) => p.id === q.id)) world.poi.push(q);
      // r5-boats: חנות הסירות — השער של המזח הצפוני במרינה (boats/berths.js GATE)
      if (world && Array.isArray(world.poi) && (world.areas || []).some((a) => a.id === 'pier_0') && !world.poi.some((p) => p.id === 'boat_shop')) world.poi.push({ id: 'boat_shop', kind: 'place', name: 'חנות הסירות', x: 940, z: 1050, heading: -1.571, radius: 14, building: null });
      // r6-cruise: מסוף הנוסעים — הכניסה מהטיילת (city/cruisequay.js)
      if (world && world.roads && Array.isArray(world.poi) && !world.poi.some((p) => p.id === 'cruise_terminal')) world.poi.push({ id: 'cruise_terminal', kind: 'place', name: 'מסוף הנוסעים', x: 936, z: CRUISE_QUAY.gate.z, heading: -1.571, radius: 14, building: null });
      if (world && Array.isArray(world.poi) && world.poi.length) pois = world.poi;
      basePois = pois;
      if (world && world.roads) startPrebuild({ 'city.roads': roadsArgs(world) }); // העיר תצטרך אותם מיד אחרינו; נתוני העולם כבר סופיים
      if (world) {
        masks = await sliced(buildMasksSteps(world, await loadMasks(ctx, world))); // הרסטר מוכן מהבנייה (baked.js); בלעדיו — מחושב כאן, בחתיכות (r4-load)
        // בלי צמחייה (סבב 4): שדה התעופה של city ומגרש הבית — לפני בניית הצמחייה (שיחים, דשא, והסרת עצים)
        for (const poly of airportKeepOut(world)) masks.addKeepOut(poly);
        for (const poly of museumKeepOut(world)) masks.addKeepOut(poly); // (r4-inside-civic) השביל אל המוזיאון
        for (const poly of netpierKeepOut()) masks.addKeepOut(poly); // (r9-trawler) הגישה לרציף הרשת
        for (const poly of cruiseKeepOut()) masks.addKeepOut(poly); // (r6-cruise) רציף הנוסעים והרחבה שלו
        for (const poly of quayKeepOut()) masks.addKeepOut(poly);
        for (const poly of missionKeepOut()) masks.addKeepOut(poly); // m27: חצר הסדנה והקיצורים
        for (const poly of railKeepOut(world, heightAt)) masks.addKeepOut(poly); // (r3-rail) המסילה על הקרקע
        for (const poly of cableKeep) masks.addKeepOut(poly);
        { const cb = planCableBridge(world); if (cb) for (const poly of cb.keep) masks.addKeepOut(poly); } // (r4-bridges) גשר המיתרים: המעבר והרחבה שלרגלי העמוד
        for (const poly of fuelKeepOut(world)) masks.addKeepOut(poly); // (r4-inside-towers) רחבות תחנות הדלק
        for (const poly of licenseKeepOut()) masks.addKeepOut(poly); // מרכז הרישוי (r5c-d)
        for (const poly of shopKeepOut()) masks.addKeepOut(poly); // (r4-gfx-inside1) הריצוף ליד חנות הצעצועים
        for (const poly of farmKeepOut()) masks.addKeepOut(poly); // חוות טורבו (r5-farm)
        for (const poly of safariKeepOut()) masks.addKeepOut(poly); // ספארי טורבו (r8-safari)
        for (const q of safariDry()) masks.addDry(q.poly, q.dry);
        for (const poly of depotKeepOut()) masks.addKeepOut(poly); // (r5-careers) חצר המחסן
        for (const poly of fortKeepOut()) masks.addKeepOut(poly); // מבצר הצוק (r4-fortress)
        if (world.palm) masks.addBuilt(PALM_POLYS); // אי הדקל: בלי שיחים ודשא של השטח (הקרקע שלו — רשת משלה); העצים מהרשימה נשארים
        { const pk = await cached('world.parks'), p = planParks(world, pk); if (!pk) keepCached('world.parks', { ...p, near: null }); }
        try { for (const poly of planParks(world).keepOut) masks.addKeepOut(poly); } catch (e) { ctx.warn('world: הפארקים לא תוכננו — ' + (e && e.message)); } // (r4-gfx-nature) שבילים, אגמים ומתקנים בפארקים
        try {
          for (const poly of homeKeepOut(await ctx.data.json('home/home.json'))) masks.addKeepOut(poly);
        } catch (e) { /* בלי נתוני הבית — בלי מגרש */ }
        try { for (const poly of growthKeepOut(await ctx.data.json('garage/growth.json'))) masks.addKeepOut(poly); } catch (e) { /* בלי נתוני המוסך */ }
        try {
          const c8 = await ctx.data.json('home/house8.json'); // r3-home8: מגרש בית השחקן
          for (const poly of lotKeepOut(c8)) masks.addKeepOut(poly);
        } catch (e) { /* בלי מגרש בית השחקן */ }
        districts = polyIndex(world.districts);
        areas = polyIndex(world.areas);
        roads = roadIndex(world.roads);
      }
      poiGrid = pointGrid(pois, (p) => [p.x, p.z], 64);
      const t1 = performance.now();
      await breathe();
      if (world && world.roads && world.roads.edges && world.roads.edges.length) { // traffic ייקח אותו
        const old = relinkLanes(await cached('traffic.net'), world);
        early('traffic.net', (function* () {
          if (old) return old;
          const net = yield* buildNetSteps(world, { district: (x, z) => { const d = district(x, z); return d ? d.id : null; } });
          keepCached('traffic.net', bareNet(net, world));
          return net;
        })());
      }
      material = createGroundMaterial(masks, await fillWhile(takePrebuilt('world.ground'))); // הפיקסלים של הטקסטורות — מה-Worker
      await breathe();
      // ?test&budget (r3-perf3): ctx.sync=false — Workers ותקציבים כמו במשחק (בבדיקה רגילה — הכול מיד, כמו קודם)
      terrain = createTerrainTiles({ material, masks, test: ctx.sync ?? ctx.test, log: ctx.log, occluder: () => { const c = ctx.api('city'); return (c.occluder && c.occluder()) || null; } });
      root.add(terrain.group);
      water = createBasicWater({ coastTex: material.userData.uniforms.tMaskC.value });
      root.add(water.group);
      if (world) { areas3d = createAreas3d(world); root.add(areas3d.group); }
      await breathe();
      rebuildVegetation();
      await breathe();
      const sp = api.spawn();
      await fillWhile(terrain.prepare(sp, quality() === 'low'));
      const t2 = performance.now();
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('render:quality', onQuality);
      ctx.on('home:ready', onHomeReady);
      ctx.on('growth:poi', onGrowthPoi);
      glCanvas = ctx.api('render').canvas ? ctx.api('render').canvas() : null;
      if (glCanvas) glCanvas.addEventListener('webglcontextrestored', onGlRestored);
      ctx.log(`עולם: מסכות ${Math.round(t1 - t0)} מ"ש, שטח ${Math.round(t2 - t1)} מ"ש, ${veg.count} עצים, Workers: ${terrain.stats.workers}`);
      ctx.emit('world:loaded', { hasData: !!world, pois: pois.length });
    },
    update() {
      running = true; fastTick();
      // ה-POI של הבית — עד שנמצא (כל 30 צעדים; עלות זניחה)
      if (!homePoi && (homeTry++ % 30) === 0) syncHomePoi();
    },
    frame(alpha, real) {
      if (pendingError) { const e = pendingError; pendingError = null; throw e; }
      time += Math.min(0.1, real || 0);
      frames++;
      if (veg) veg.setTime(time);
      if (material && material.userData.season) material.userData.season(); // r8-seasons: צבעי הקרקע לפי העונה
      if (water) {
        water.setTime(time);
        if (frames % 60 === 1) {
          const r = ctx.api('render');
          const sc = r && r.scene ? r.scene() : null;
          const hasRenderWater = !!(sc && sc.getObjectByName('render:water'));
          water.group.visible = !hasRenderWater;
          waterMode = hasRenderWater ? 'render' : 'basic';
          const env = r && r.envMap ? r.envMap() : null;
          if (!hasRenderWater) water.setEnv(env || null);
        }
      }
      // התקדמות של בנייה אסינכרונית גם כשהמצלמה עומדת
      refresh();
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({
      hasData: !!world,
      pois: pois.length,
      tiles: terrain ? terrain.stats.lod.slice() : [0, 0, 0],
      pending: terrain ? terrain.stats.pending : 0,
      trees: veg ? veg.count : 0,
      treesRemoved: veg ? veg.stats.removed : 0, // בשטח בלי צמחייה (שדה התעופה, מגרש הבית)
      treesNear: veg ? veg.stats.near : 0,
      treesMid: veg ? veg.stats.mid : 0,
      treesFar: veg ? veg.stats.far : 0,
      shrubs: veg ? veg.stats.shrubs : 0,
      decor: veg ? veg.stats.decor : 0,
      grass: veg ? veg.stats.grass : 0,
      water: waterMode,
    }),
    dispose() {
      if (ctx) { ctx.off('core:system-fallback', reAdd); ctx.off('render:quality', onQuality); ctx.off('home:ready', onHomeReady); }
      if (glCanvas) { glCanvas.removeEventListener('webglcontextrestored', onGlRestored); glCanvas = null; }
      ctx && ctx.api('render') && ctx.api('render').remove(root);
      if (terrain) terrain.dispose();
      if (veg) veg.dispose();
      if (water) water.dispose();
      if (areas3d) areas3d.dispose();
      if (material) {
        const u = material.userData.uniforms;
        for (const k of ['tMaskA', 'tMaskB', 'tMaskC', 'tNoise', 'tBumpN']) if (u[k].value) u[k].value.dispose();
        material.dispose();
        if (material.userData.lite) material.userData.lite.dispose();
      }
    },
    api,
  };
}

// בניינים וכבישים (city) — המערכת המלאה. החוזה: PLAN.md סעיף 12.4.
// הכול נבנה בקוד מ-world.json: כבישים וצמתים (roads.js), גשרים ומסילה (bridges.js), בניינים (buildings.js),
// בנייני ציון (landmarks.js), שטחים בנויים (areas.js), תפאורה ושלטים (props.js, brands.js).
// הגאומטריה ממוזגת לאריחים של 500×500 מ' — חומר אחד לבניינים, אחד לכבישים, אחד לסימונים (מעט קריאות ציור).
// שכבת הפרטים (מרפסות, דודי שמש, סוככים) נבנית רק לאריחים קרובים למצלמה ונעלמת ברחוקים.
import { flightView as FV } from '../../shared/flight_view.js';
import { ESC } from '../../shared/escape_state.js';
import { colBox } from '../../shared/boxes.js';
import * as THREE from 'three';
import { PADS, padLift, slabLift } from '../../shared/pads.js';
import { driveLift } from '../../shared/villa_cars.js';
import createGraph from 'ngraph.graph';
import { aStar } from 'ngraph.path';
import { MeshBVH } from 'three-mesh-bvh';
import { Geo } from './geo.js';
import { packPair, transfers } from './tiles.js';
import { unify, createFarSheet } from './far_sheet.js';
import { createSurface } from './surface.js';
import { REFL_LAYER } from '../../shared/layers.js';
import { makeMaterials, U, K, skyAt, nightAt, litAt } from './materials.js';
import { districtBoxes, districtIn, piersOf, pointInPoly, tileKeyOf } from '../../shared/roads_args.js';
import { prepareRoadsSteps, buildRoadsSteps, relinkNet, ROAD_LIFT, CURB_H, BANK, BANK_W } from './roads.js';
import { makeDeckFn, buildBridgesSteps, buildRail } from './bridges.js';
import { buildBuildingsSteps, takeLooks } from './buildings.js';
import { buildLandmarksSteps } from './landmarks.js';
import { buildAreasSteps, buildBlocksSteps, surfaceLift } from './areas.js';
import { buildStreetMarks } from './street/marks.js';
import { groundReady } from './street/ground_tex.js';
import { buildProps } from './props.js';
import { seeThrough } from '../../shared/see_through.js';
import { takePrebuilt } from '../../core/prebuild.js';
import { early, fillWhile, takeEarly } from '../../core/early.js';
import { cached } from '../../core/boot_cache.js';
import { goodsTexSteps } from './street/goods_tex.js';
import { RAW as CAR_RAW } from './street/parked_kinds.js';
import { createLeft } from './street/left.js';
import * as brands from './brands.js';
import createFallback from './fallback.js';
import { createRockslide } from './rockslide.js';
import { sliced, breathe } from '../../shared/slice.js';
import { textureSteps, uploadGeometry } from '../../core/interior_loader.js';
import { createOcclusion, cellSet } from './occlusion.js';
import { GRID } from '../../shared/grid.js';
import { createStaticCull } from './static_cull.js';

const TILE = 500;
const LAYERS = ['walls', 'bld', 'bldFar', 'ground', 'marks', 'base']; // שכבות הגאומטריה של אריח בזמן הבנייה
const CELL = 50;
const DETAIL = { high: 540, medium: 400, low: 100 }; // סבב 6: low 140→100 (מרפסות וכרכובים — מעבר ל-100 מ' 1–2 פיקסלים)
// סבב 4: גודל התא של שכבת הפרטים — ב-low תאים של 250 מ' (פחות משולשים), ב-medium/high של 500 מ' (פחות קריאות)
const DCELL = { high: 500, medium: 500, low: 250 };
// סבב 4: רמות הפירוט של האריחים לפי המרחק מהמצלמה למלבן של האריח —
// MID: בניינים מפושטים (ההבדל — מעקה הגג והיסודות — פחות מפיקסל), בלי הפאות האנכיות של הקרקע (אבני שפה של 15 ס"מ)
// FAR: גם בלי "שאר" קטנים (עמודי מעקה וכו') ובלי סימונים
const MID = { high: 520, medium: 360, low: 165 };
const FAR = { high: 900, medium: 650, low: 320 };
// FAR2 (סבב 6): רמה 3 — גם בלי המשולשים ה"דקים" בשאר הקירות (רוחב < THIN: מעקות, כבלים, סריג העגורנים, עמודים) —
// מעבר ל-~600 מ' ב-low הם צרים מפיקסל. פנסים ונורות (LAMP/GLOW) נשארים בכל הרמות.
const FAR2 = { high: 1400, medium: 1000, low: 420 };
const THIN = 0.5; // מ' — רוחב משולש = 2·שטח / הצלע הארוכה
const THIN_G = 1.2; // מ' — בקרקע ברמה 3: בלי רצועות צרות (ראשי אבני שפה, שוליים, איי תנועה צרים); הכבישים והמדרכות נשארים
const LOD_HYST = 25;
// r5-fly: מכלי טיס המרחק לאריח הוא באלכסון (עם הגובה), והספים מתקצרים עד ל-LOD_FLY מהם
const LOD_FLY = 0.65;
// זוג אריחים "קל" מתאחד לאריח אחד: אחד מהם עם פחות מ-MERGE_MIN משולשים (ברמה הקרובה), או שניהם יחד פחות מ-MERGE_SUM
const MERGE_MIN = 3000, MERGE_SUM = 14000;
const SMALL_TRI = 0.8; // מ' — "משולש קטן" ב"שאר הקירות" (לא מצויר באריח רחוק ולא מטיל צל ב-low)
// הצל הקרוב ב-low: תאים של SH_CELL מ'; תא נכנס אם הצל שלו מגיע עד SH_REACH מ' מהמצלמה (שכבת הצל של low:
// עומק ~130 מ' בחרוט הראייה — הפינות הרחוקות ~190 מ' מהמצלמה); נבנית מחדש כל SH_MOVE מ'; צל ארוך לכל היותר SH_MAXLEN
const SH_CELL = 50, SH_REACH = 180, SH_MOVE = 20, SH_MAXLEN = 250, SH_CAP0 = 24000;
// סבב 4: עד איזה מרחק החלונות מקבלים חדר בעומק (interior mapping); ב-low — רק קרוב
// סבב 6: low 110→60 (דוח GPU אמיתי ב-low קבוע: הצוואר הוא מילוי פיקסלים — 49 מ"ש ביום, 56 בלילה; 46 קריאות בלבד)
// ‏?gpuprobe (UHD, ‏low): בגבעות בלילה החזיתות 7.7 מ"ש (29%) — וילות עם זכוכית מהרצפה לתקרה קרוב לתצפית → low 60→35
const INT_DIST = { high: 420, medium: 280, low: 35 };
const FLY_NOSHADOW = 100; // כמו ב-render: מפת הצל של low דועכת 88–125 מ' מהמצלמה, והיא גבוהה מהכלי ב-6–10 מ'
const PREWARM_MS = 12000; // city.prewarm — לא יותר מזה (מסך הטעינה)
// המרחק מנקודה לקטע. בלי אובייקט לכל קריאה (heightOnRoad נקרא לכל גלגל בכל צעד): מחזיר את המרחק, והנקודה הקרובה
// והפרמטר — במערך SD של המודול: [x, z, t] (תקפים עד הקריאה הבאה)
// r3-perf-cpu: במערך קבוע ולא במשתני מודול — מספר עשרוני שנכתב למשתנה מודול מוקצה מחדש (HeapNumber) בכל כתיבה
const SD = new Float64Array(3);
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t, z = az + dz * t, ex = px - x, ez = pz - z;
  SD[0] = x; SD[1] = z; SD[2] = t;
  return Math.sqrt(ex * ex + ez * ez);
}
const SEEN = Symbol('collidersNear'); // חותמת "כבר נאסף בשאילתה הזו" על קופסה (במקום Set חדש לכל קריאה)
let seenStamp = 0;

export default function create() {
  let ctx = null;
  let world = null;
  let areaLift = null; // גובה הרחבות והגושים מעל הקרקע (standLift)
  let surface = null; // המשטח שמצויר באמת ליד השחקן (surface.js)
  let fb = null; // בלי world.json — גרסת הגיבוי עושה את העבודה
  const root = new THREE.Group();
  root.name = 'city';
  const tiles = new Map();
  let sheets = null, sheetOn = true, pairOn = true; const farW = [], farG = []; // האריחים הרחוקים בקריאה אחת (far_sheet.js)
  const pairs = []; // זוגות אריחים (סבב 4): רשת אחת לשני אריחים רחוקים
  const tileList = []; // האריחים עם רשתות (מערך — לולאה בכל פריים בלי איטרטור)
  let nBoxes = 0; // קופסאות ההתנגשות (עצמן — ב-boxGrid)
  const buildingIds = new Set();
  const boxGrid = new Map();
  const segGrid = new Map();
  const bridgeGrid = new Map();
  const nearOut = []; // collidersNear — המערך המשותף
  const polyGrid = new Map(); // הקירות המדויקים של הבניינים הרגילים (polysNear)
  const polyOut = [];
  const railGrid = new Map(); // מעקות הגשרים בלבד (collidersNear(x, z, r, 'rail') — בדיקה זולה לכל רכב)
  const nodeR = new Map();
  const nodeGrid = new Map();
  let graph = { nodes: [], edges: [], classes: {} };
  let net = null;
  let props = null;
  let lhGold = false, lhT = -9, lhOn = false, lhTest; // lhTest: undefined — עוד לא נבדק · null — מחכה לדגל · זמן — מהבהב · false — נגמר (או נטען כבר דלוק)
  const lighthouseLit = () => {
    if (ESC.dark) return false; // רק בלילה של "שומר האור" (keeper/): הדגל של הסיפור לא משתנה
    try {
      const m = ctx.status('missions') === 'ok' ? ctx.api('missions') : null;
      if (m && typeof m.flag === 'function' && m.flag('lighthouse_lit')) return true;
      // m28: שבתאי מסובב את המנגנון — הבהוב בדיקה של ~5 שנ' מהרגע שהדגל נדלק, ואז כבוי שוב
      const tf = !!(m && typeof m.flag === 'function' && m.flag('lighthouse_test'));
      if (lhTest === undefined && m) lhTest = tf ? false : null;
      if (tf && lhTest !== false) {
        if (lhTest == null) lhTest = ctx.clock.t;
        if (ctx.clock.t - lhTest < 5) return 'flicker';
        lhTest = false;
      }
      const e = ctx.status('economy') === 'ok' ? ctx.api('economy') : null;
      if (e && typeof e.unlocked === 'function') return !!e.unlocked('lighthouse_on');
      return false; // לא יודעים שהוא תוקן — כבוי (הבעלים 23.12: "התאורה במגדל כבוי עד שזה מתוקן בסיפור")
    } catch { return false; }
  };
  let mats = null;
  let bvh = null, bvhIds = null;
  let lm = null;
  let civicDoors = null; // r4-inside-civic: הכניסות של המבנים הציבוריים
  let insideSave = null; // מה שנקנה בעסקים (city/inside)
  let homesSave = null; // r9-homes
  let roomsSave = null; // פנים המבנים (rooms): השמירה, אם נטענה לפני שנבנו
  let SEE = null;
  let terminalSave = null; // הטרמינל: מה שנקנה בחנויות שלו (אם נטען לפני שנבנה)
  let parkSave = null; // פארק הטיילת: מה שנקנה ונאסף, אם נטען לפני שנבנה
  let mallSave = null; // הקניון: התיק מהשמירה, אם נטען לפני שהקניון נבנה
  let rockslide = null, rsForce = null; // מפולת הסלעים בגבעות (פרק 3): לפי המשימות; ‎?rockslide=1|0 — בכוח
  let ng = null, finder = null, edgeByPair = null;
  let detailDist = DETAIL.high;
  let farDist = FAR.high, midDist = MID.high, far2Dist = FAR2.high;
  let forceLod = -1; // ?citylod=0|1|2|3 — רמת פירוט קבועה לכל האריחים (להשוואת צילומים)
  let stats = { initMs: 0, tris: 0, layer: {} };
  let brandsP = null; // טעינת קבצי המותגים (prewarm ממתין לה)
  let artNear = null; // לוגואים עשירים לפי הסביבה (brands/art.js)
  let buildP = null;  // אריזת האריחים ב-Worker (packTiles)
  const vlist = []; // vehicles.listInto — הרשומות נשמרות בין הקריאות
  let cheapManual = false; // setCheap נקרא — ברירת המחדל לפי האיכות לא דורסת
  // סבב 6 — מעבר עומק מקדים לקירות: בתוך אריח (500 מ') הבניינים לא ממוינים לפי המרחק, וכל פיקסל של חזית הוצלל בממוצע
  // 2.1–2.2 פעמים (נמדד: s3, s8, s1) — והחזיתות הן 55–60% מעלות המילוי על HD 620 (r6-gpu). לכל רשת קירות — אחות
  // שמציירת רק עומק (אותה גיאומטריה ואותו drawRange), לפני כל השאר (renderOrder); אחריה השיידר היקר רץ רק על הפיקסל
  // הקרוב (וגם הקרקע שמאחורי הבניינים נדחית). ‏polygonOffset דוחף את העומק המקדים מעט אחורה — המעבר הרגיל (LessEqual)
  // תמיד עובר על אותו משטח (three הופך את הסימן בעומק הפוך). ‎?cityprez=0 / api.setPrepass(false) — בלי (להשוואה)
  // רק לאריחים ברמה 0–1 (קרובים — רוב הפיקסלים); אריח רחוק (וזוג) קטן על המסך — קריאה נוספת לא שווה (תצפית s4: +23)
  const prez = []; // [רשת הקירות, רשת העומק, האריח]
  // r4-low (occlusion.js): אריחים שמוסתרים לגמרי מאחורי הבניינים הקרובים — לא מצוירים (כל הרמות). ‏?occl=0 — כבוי
  let occ = null, occOn = true, statics = null;
  // ‏?gpuprobe אמיתי (Intel UHD, ‏low): ברחוב המעבר עולה 0.5–1.3 מ"ש ולא חוסך (השיידר של החזית זול שם); חוסך 2–3 מ"ש
  // רק במבט מגובה על הרבה בניינים (התצפית בגבעות). לכן ב-low — 'auto': רק כשהמצלמה גבוהה מהקרקע (>18 מ', יורד ב-<12);
  // ב-medium/high — תמיד (שם החזית יקרה יותר). setPrepass(true|false|'auto') — בכוח / כבוי / לפי הגובה
  let prezMode = 'auto', prezAlways = true, prezHigh = false, prezWant = true;
  let prezOn = true;
  const prezMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  prezMat.name = 'city-prez';
  // geo — גיאומטריה משלה (אותם מאגרים, טווח אחר): רק החוסמים הגדולים — הבניינים ברמה 0, "שאר רחב"+מפושטים ברמה 1
  // (בלי מעקות, פרטים קטנים ו"שאר דק": מעט פיקסלים, והמשולשים שלהם היו מוכפלים — +60k במשולשי השער)
  function addPrez(m, t, geo) {
    const p = new THREE.Mesh(geo, prezMat);
    p.name = 'city-prez' + m.name.slice('city-walls'.length);
    p.matrixAutoUpdate = false;
    p.castShadow = false; p.receiveShadow = false;
    p.userData.tcShadowSet = true;
    p.renderOrder = -10;
    p.visible = false;
    root.add(p);
    prez.push([m, p, t]);
    return p;
  }
  let tick = 0;
  let districts = [];
  const signs = [];
  const colTris = { pos: [], ids: [] };
  const reAdd = (e) => { if (e && e.id === 'render') { ctx.api('render').add(root); hooked = false; try { installHook(); } catch (err) { hooked = false; } } };
  // מצב הרמזור לזרוע (traffic.signal(nodeId, heading); הגיבוי מחזיר מצב אחד לצומת) — פונקציה אחת (בלי הקצאה בכל פריים)
  let trApi = null;
  const sigOf = (id, heading) => { const st = trApi ? trApi.signal(id, heading) : null; return st === 'red' || st === 'yellow' || st === 'green' ? st : 'green'; };

  let hFn = null; // בזמן הבנייה — פונקציית הגובה של העולם עצמה, בלי העטיפה של ctx.api (מאות אלפי קריאות)
  const H = (x, z) => {
    const h = hFn ? hFn(x, z) : ctx.api('world').heightAt(x, z);
    return Number.isFinite(h) ? h : 0;
  };
  const districtAt = (x, z) => districtIn(districts, x, z);
  const tileKey = (x, z) => {
    return tileKeyOf(x, z, TILE);
  };
  const tileOf = (x, z) => {
    const k = tileKey(x, z);
    let t = tiles.get(k);
    if (!t) {
      t = { key: k, i: 0, j: 0, cx: 0, cz: 0, hx: TILE / 2, hz: TILE / 2, walls: null, ground: null, marks: null, base: null, meshes: [] };
      t.i = Math.max(-2, Math.min(9, Math.floor(x / TILE))); t.j = Math.max(-2, Math.min(9, Math.floor(z / TILE)));
      t.cx = (Math.floor(x / TILE) + 0.5) * TILE; t.cz = (Math.floor(z / TILE) + 0.5) * TILE;
      tiles.set(k, t);
    }
    return t;
  };
  // שתי חלוקות של אותן עבודות פרטים (250 / 500 מ'); פעילה אחת לפי האיכות (dsize)
  const dsets = { 250: new Map(), 500: new Map() };
  const dlists = { 250: [], 500: [] }; // אותם תאים כמערך (לולאה בכל פריים בלי איטרטור)
  let dsize = 500;
  const dcellOf = (map, size, x, z) => {
    const i = Math.floor(x / size), j = Math.floor(z / size), k = i * 1000 + j;
    let c = map.get(k);
    if (!c) { map.set(k, (c = { key: k, size, cx: (i + 0.5) * size, cz: (j + 0.5) * size, jobs: [], detail: null, pg: null, pj: 0 })); dlists[size].push(c); }
    return c;
  };
  // open — פרט שעומד בשטח פתוח, בלי קיר שמתחתיו (טרסות הקצה, r8-north): התא לא מוסתר לפי הקירות
  const addDetail = (x, z, fn, open = false) => { for (const sz of [250, 500]) { const c = dcellOf(dsets[sz], sz, x, z); c.jobs.push(fn); if (open) c.open = true; } };
  // החלפת החלוקה (שינוי איכות): הרשתות של החלוקה הקודמת יוצאות מהזיכרון
  function setDetailSize(sz) {
    if (sz === dsize) return;
    for (const c of dsets[dsize].values()) {
      if (c.detail && !c.detail.dummy) { root.remove(c.detail); c.detail.geometry.dispose(); }
      c.detail = null; c.dc = null; c.pg = null; c.pj = 0; c.pb = null;
    }
    dsize = sz;
  }
  const geo = (x, z, layer) => {
    const t = tileOf(x, z);
    if (!t[layer]) t[layer] = new Geo();
    return t[layer];
  };

  function indexBox(b, grid = boxGrid) {
    const x0 = Math.floor(b.minX / CELL), x1 = Math.floor(b.maxX / CELL);
    const z0 = Math.floor(b.minZ / CELL), z1 = Math.floor(b.maxZ / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i * 1000 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }
  // התנגשות: קופסה לאינדקס + מנסרה ל-BVH
  // קופסאות מדויקות: בניין מסובב מתפרק לרצועות שכולן בתוך המצולע — כך אין קופסה שבולטת לכביש
  function tightBoxes(box, ring) {
    const W = box.maxX - box.minX, D = box.maxZ - box.minZ;
    let area = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    area = Math.abs(area) / 2;
    if (area >= W * D * 0.93 || W * D > 40000) return [box];
    const cell = Math.max(1.5, Math.min(3, Math.sqrt(area) / 8));
    const nx = Math.ceil(W / cell), nz = Math.ceil(D / cell);
    const out = [];
    for (let j = 0; j < nz; j++) {
      const z0 = box.minZ + j * cell, z1 = Math.min(box.maxZ, z0 + cell);
      let run = -1;
      for (let i = 0; i <= nx; i++) {
        const x0 = box.minX + i * cell, x1 = Math.min(box.maxX, x0 + cell);
        // התא בפנים אם כל ארבע פינותיו בפנים
        const inside = i < nx && pointInPoly(x0 + 0.01, z0 + 0.01, ring) && pointInPoly(x1 - 0.01, z0 + 0.01, ring) && pointInPoly(x0 + 0.01, z1 - 0.01, ring) && pointInPoly(x1 - 0.01, z1 - 0.01, ring);
        if (inside && run < 0) run = i;
        if (!inside && run >= 0) {
          out.push({ minX: box.minX + run * cell, maxX: Math.min(box.maxX, box.minX + i * cell), minZ: z0, maxZ: z1, h: box.h, id: box.id, y0: box.y0, y1: box.y1 });
          run = -1;
        }
      }
    }
    return out.length ? out : [];
  }
  // מחזיר את הקופסה שברשת (בלי ring): היא עותק חסכוני (colBox) — מי שמשנה קופסה בזמן המשחק (גשר נפתח, מגדלור) משנה אותה, לא את המקור
  function addCollider(box, ring) {
    if (typeof box.id === 'number') buildingIds.add(box.id);
    const list = ring && ring.length >= 3 && !box.whole ? tightBoxes(box, ring) : [box]; // whole — הקופסה נשארת כמו שהיא, והטבעת היא רק הקיר להולך הרגל
    // הקיר המדויק להולך הרגל (polysNear): הקופסאות למעלה ישרות, ובבניין מסובב נשארים ביניהן ובין הקיר "חורי שיניים" עד 3 מ' —
    // דרכם נכנסו לתוך חנויות; ובבניין שמסובב מעט הקופסה בולטת וחוסמת חצי דלת. לרכבים — הקופסאות, כמו קודם
    if (box.exact && !box.vehOnly && ring && ring.length >= 3) { const rec = { ...box, ring }; indexBox(rec, polyGrid); for (const b of list) b.exact = true; }
    nBoxes += list.length;
    let last = null;
    for (const b0 of list) { const b = last = colBox(b0); b[SEEN] = 0; if (!b.vehOnly) indexBox(b); if (b.rail) indexBox(b, railGrid); } // (r4-stall-gc) המספרים במערך שטוח
    if (!ring || box.whole) return last;
    const id = box.id;
    const y0 = box.y0 != null ? box.y0 : 0, y1 = box.y1 != null ? box.y1 : y0 + box.h;
    const P = colTris.pos, I = colTris.ids;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      P.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
      for (let k = 0; k < 6; k++) I.push(id);
    }
    for (let i = 1; i + 1 < n; i++) {
      P.push(ring[0][0], y1, ring[0][1], ring[i][0], y1, ring[i][1], ring[i + 1][0], y1, ring[i + 1][1]);
      I.push(id, id, id);
    }
  }
  function addColliderTris(tris, id) {
    for (let i = 0; i < tris.length; i += 3) { colTris.pos.push(tris[i], tris[i + 1], tris[i + 2]); colTris.ids.push(id); }
  }

  function indexRoads() {
    const E = net.E;
    E.forEach((q, ei) => {
      const p = q.pts;
      for (let i = 0; i + 1 < p.length; i++) {
        const seg = { ei, ax: p[i][0], az: p[i][1], bx: p[i + 1][0], bz: p[i + 1][1], hw: q.hw, sw: q.sw || 0, bank: q.sw > 0 && !!BANK[q.dist] };
        const x0 = Math.floor(Math.min(seg.ax, seg.bx) / CELL), x1 = Math.floor(Math.max(seg.ax, seg.bx) / CELL);
        const z0 = Math.floor(Math.min(seg.az, seg.bz) / CELL), z1 = Math.floor(Math.max(seg.az, seg.bz) / CELL);
        for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
          const k = a * 1000 + b;
          if (!segGrid.has(k)) segGrid.set(k, []);
          segGrid.get(k).push(seg);
        }
      }
      if (q.e.bridge && q.samples) {
        const S = q.samples;
        for (let i = 0; i + 1 < S.length; i++) {
          if (S[i].gap) continue; // (r4-bridges) הכנפיים הנפתחות — סיפון נע (bigbridges/tower)
          const seg = { ei, ax: S[i].x, az: S[i].z, bx: S[i + 1].x, bz: S[i + 1].z, ya: S[i].deck, yb: S[i + 1].deck, w: q.hw + q.sw + 0.6, ext: !!(S[i].ext || S[i + 1].ext) };
          const x0 = Math.floor((Math.min(seg.ax, seg.bx) - 20) / CELL), x1 = Math.floor((Math.max(seg.ax, seg.bx) + 20) / CELL);
          const z0 = Math.floor((Math.min(seg.az, seg.bz) - 20) / CELL), z1 = Math.floor((Math.max(seg.az, seg.bz) + 20) / CELL);
          for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
            const k = a * 1000 + b;
            if (!bridgeGrid.has(k)) bridgeGrid.set(k, []);
            bridgeGrid.get(k).push(seg);
          }
        }
      }
    });
    for (const j of net.J) {
      let r = 0;
      for (const it of j.list) r = Math.max(r, (it.trim || 0) - (it.margin || 0) * 0.3);
      if (j.type === 'round') r = j.R + 1;
      if (r > 0) {
        nodeR.set(j.ni, r);
        const k = Math.floor(j.n.x / CELL) * 1000 + Math.floor(j.n.z / CELL);
        if (!nodeGrid.has(k)) nodeGrid.set(k, []);
        nodeGrid.get(k).push(j.n);
      }
    }
  }
  function buildGraph() {
    ng = createGraph();
    edgeByPair = new Map();
    for (const n of graph.nodes) ng.addNode(n.id, { x: n.x, z: n.z });
    net.E.forEach((q, ei) => {
      const a = q.e.a, b = q.e.b;
      if (a === b) return;
      const key = a < b ? a + ':' + b : b + ':' + a;
      const prev = edgeByPair.get(key);
      if (prev == null || net.E[prev].L > q.L) edgeByPair.set(key, ei);
      if (!ng.hasLink(a, b) && !ng.hasLink(b, a)) ng.addLink(a, b, { ei });
    });
    finder = aStar(ng, {
      oriented: false,
      distance(from, to) {
        const k = from.id < to.id ? from.id + ':' + to.id : to.id + ':' + from.id;
        const ei = edgeByPair.get(k);
        return ei != null ? net.E[ei].L : Math.hypot(from.data.x - to.data.x, from.data.z - to.data.z);
      },
      heuristic(from, to) { return Math.hypot(from.data.x - to.data.x, from.data.z - to.data.z); },
    });
  }

  function addDeckSeg(g) { const w = g.w; gridCells(Math.min(g.ax, g.bx) - w - 2, Math.max(g.ax, g.bx) + w + 2, Math.min(g.az, g.bz) - w - 2, Math.max(g.az, g.bz) + w + 2, (k) => { if (!bridgeGrid.has(k)) bridgeGrid.set(k, []); bridgeGrid.get(k).push(g); }); }
  // ---------- מפולת הסלעים (rockslide.js): קופסאות ב-boxGrid וב-railGrid, רמפה כ"סיפון" ב-bridgeGrid — בזמן ריצה ----------
  function gridCells(minX, maxX, minZ, maxZ, fn) {
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) fn(i * 1000 + j);
  }
  let solidN = 0;
  const gPut = (grid, k, o) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); };
  const gDrop = (grid, k, o) => { const l = grid.get(k); if (!l) return; const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); };
  function rockslideEnv(env) {
    const put = gPut, drop = gDrop;
    const segBox = (g) => [Math.min(g.ax, g.bx) - g.w - 2, Math.max(g.ax, g.bx) + g.w + 2, Math.min(g.az, g.bz) - g.w - 2, Math.max(g.az, g.bz) + g.w + 2];
    return {
      root,
      H: env.H,
      addBox: (b) => gridCells(b.minX, b.maxX, b.minZ, b.maxZ, (k) => { put(boxGrid, k, b); put(railGrid, k, b); }),
      removeBox: (b) => gridCells(b.minX, b.maxX, b.minZ, b.maxZ, (k) => { drop(boxGrid, k, b); drop(railGrid, k, b); }),
      addDeck: (g) => { const r = segBox(g); gridCells(r[0], r[1], r[2], r[3], (k) => put(bridgeGrid, k, g)); },
      removeDeck: (g) => { const r = segBox(g); gridCells(r[0], r[1], r[2], r[3], (k) => drop(bridgeGrid, k, g)); },
    };
  }
  // החלון: מ-m12 בשלב s3 ("הדרך חסומה") ועד ש-m14 (הקפיצה מעל הסלעים) הושלמה
  // RS_AUTO: החלון לפי המשימות. (r3) הקפיצה נבדקה בפיזיקה: סדאן/טנדר/גרר עם ניטרו עוברים את הערימה (CH3-L-01)
  const RS_AUTO = true;
  function rockslideWanted() {
    if (rsForce != null) return rsForce;
    if (!RS_AUTO) return false;
    let M = null;
    try { M = ctx.api('missions'); } catch { return false; }
    if (!M || typeof M.isDone !== 'function') return false;
    try {
      if (M.flag && M.flag('ss_air.rocks')) return true; // סיפור צד "התרופה מהאוויר": הסלעים ירדו שוב
      if (M.isDone('m14')) return false;
      if (M.isDone('m12') || M.isDone('m13')) return true;
      const a = typeof M.active === 'function' ? M.active() : null;
      return !!(a && ((a.id === 'm12' && a.index >= 2) || a.id === 'm13' || a.id === 'm14'));
    } catch { return false; }
  }

  // ---------- api ----------
  function nearestSeg(x, z, maxDist) {
    let bestD = Infinity, bestS = null, bx = 0, bz = 0, bt = 0;
    const r = Math.min(maxDist, 400);
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    // סריקה בטבעות מתרחבות — עוצרים כשהתא הבא רחוק מהטוב ביותר
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    const maxRing = Math.max(ci - x0, x1 - ci, cj - z0, z1 - cj);
    for (let ring = 0; ring <= maxRing; ring++) {
      if (bestS && bestD < (ring - 1) * CELL) break;
      for (let a = ci - ring; a <= ci + ring; a++) for (let b = cj - ring; b <= cj + ring; b++) {
        if (Math.max(Math.abs(a - ci), Math.abs(b - cj)) !== ring) continue;
        const l = segGrid.get(a * 1000 + b);
        if (!l) continue;
        for (let k = 0; k < l.length; k++) {
          const s = l[k];
        if (s.rect) { const q = s.rect; if (x >= q[0] && x <= q[1] && z >= q[2] && z <= q[3] && -1 - s.pr < bestD) { bestD = -1 - s.pr; y = s.ya + (s.yb - s.ya) * (s.alongX ? (x - q[0]) / (q[1] - q[0]) : (z - q[2]) / (q[3] - q[2])); ext = false; } continue; } // מלבן ישר (funpark/) — בלי קצוות עגולים
        const d = segDist(x, z, s.ax, s.az, s.bx, s.bz);
          if (d <= maxDist && d < bestD) { bestD = d; bestS = s; bx = SD[0]; bz = SD[1]; bt = SD[2]; }
        }
      }
    }
    if (!bestS) return null;
    return { d: bestD, x: bx, z: bz, t: bt, heading: Math.atan2(bestS.bx - bestS.ax, -(bestS.bz - bestS.az)), seg: bestS };
  }
  const api = {
    // לבנות מראש את הפרטים סביב מקום שהמצלמה תקפוץ אליו (סרט הפתיחה); בלי ארגומנטים — מבטל
    focus(x, z) { focus = Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null; },
    // כמה תאי פרטים (מרפסות, כרכובים) סביב הנקודה עוד לא נבנו — מסך הקפיצה מחכה ל-0 (ui/warp.js)
    nearPending(x, z) {
      let n = 0;
      if (fb) return 0;
      for (const t of dlists[dsize]) {
        if (t.detail || !t.jobs.length) continue;
        const ex = Math.max(0, Math.abs(x - t.cx) - t.size / 2), ez = Math.max(0, Math.abs(z - t.cz) - t.size / 2);
        if (ex * ex + ez * ez < Math.min(160, detailDist) ** 2) n++;
      }
      return n;
    },
    // הטרמינל של שדה התעופה מבפנים (airport/terminal) — ה-api שלו, או null
    terminal: () => (lm && lm.airport && lm.airport.terminal) || null,
    // הרכבל מההר לעיר (cablecar/): תכנון, קרונות, נסיעה — או null
    cablecar: () => (lm && lm.cablecar) || null,
    funpark: () => (lm && lm.funpark) || null, // פארק הטיילת (funpark/)
    photoList: (x, z, r) => (lm && lm.funpark ? lm.funpark.photoList(x, z, r) : []), // למצלמת הטלפון
    clocktower: () => (lm && lm.clocktower) || null, // מגדל השעון בכיכר (r4-fortress)
    fortress: () => (lm && lm.fortress) || null, // מבצר הצוק (r4-fortress)
    cruise: () => (lm && lm.cruise) || null, // מסוף הנוסעים (r6-cruise): info(), quay, flap
    // מגדל הרקיע (r3-skytower): info() / show() / startShow(delay) — לבדיקות ולממשק
    skytower: () => (lm && lm.skytower) || null,
    // הגשרים הגדולים (r4-bridges): { cable, tower } — או null
    bigbridges: () => (lm && lm.bigbridges) || null,
    // אי הדקל והגשר האדום (r4-island): info() / dist(x, z) / plan / light() — או null
    island: () => (lm && lm.island) || null,
    // הצפון (north/): info(), look(i) — משקפת, end() (r8-north)
    north: () => (lm && lm.north) || null,
    // הפארקים (parks/): info() — רחבות, אגמים, גני שעשועים וכמה ילדים בתמונה (r4-gfx-nature)
    parks: () => (lm && lm.parks) || null,
    // הקניון מבפנים (city/mall) — ה-api שלו, או null
    see: () => (SEE ? SEE.info() : null), // הצילומים של הפנים והרחוב (shared/see_through.js) — לבדיקות
    mall: () => (lm && lm.mall) || null,
    // בית הכנסת הגדול (city/synagogue): inside(), enter(), exit(), door(), curb(), inLot(x, z), info() — או null
    synagogue: () => (lm && lm.synagogue) || null,
    /** הכניסות מבחוץ של קול טורבו, העירייה, הארכיון, מוזיאון המדע והיכל התערוכות (rooms/entrance_civic.js) */
    civicDoors: () => civicDoors,
    // פנים של עסקים בעיר (city/inside — חדר אמיתי לכל סוג חנות)
    inside: () => (lm && lm.inside) || null,
    // הפנים של שאר המבנים (city/rooms — r4-inside-kit): places(), enter(id, {door, room}), onEnter(id, fn) …; docs/v2/rooms_kit.md
    rooms: () => (lm && lm.rooms) || null,
    homes: () => (lm && lm.homes) || null, // r9-homes: הבתים שקונים כדי לגור בהם (homes/index.js)
    // מרפסות גבוהות בעולם האמיתי (rooms/highdeck.js): open(id, {spot}), close(), active(), list()
    decks: () => (lm && lm.decks) || null,
    /** "שומר האור" (r9-keeper): start({mode}) · stop() · state() · lock() · gold(on) */
    keeper: () => (lm && lm.keeper) || null,
    /** "סוד המבצר" (r9-escape-hard): start({mode, fresh}) · stop() · active() · mem() */
    fortSecret: () => (lm && lm.fortSecret) || null,
    roadGraph: () => (fb ? fb.api.roadGraph() : graph),
    nearestRoad(x, z, maxDist = 200) {
      if (fb) return fb.api.nearestRoad(x, z, maxDist);
      const b = nearestSeg(x, z, maxDist);
      if (!b) return null;
      const e = net.E[b.seg.ei].e;
      return { edgeId: e.id, x: Math.round(b.x * 100) / 100, z: Math.round(b.z * 100) / 100, dist: Math.round(b.d * 100) / 100, heading: b.heading < 0 ? b.heading + Math.PI * 2 : b.heading };
    },
    // כמה המשטח המצויר גבוה מהקרקע של המשחק (world.raycastGround) בנקודה: כביש 0.1, מדרכה 0.25, רחבה 0.13, גוש 0.05.
    // לציור בלבד (דמויות, סימונים, חפצים על הקרקע) — בלי זה הנעליים שקועות במדרכה. הפיזיקה והמיקומים לא משתנים.
    standLift(x, z) {
      if (fb) return 0;
      if (surface) { // ליד השחקן — המשטח שמצויר באמת
        const w = ctx.api('world');
        let g = w.raycastGround(x, z);
        if (!Number.isFinite(g)) g = w.heightAt(x, z);
        const d = Number.isFinite(g) ? surface.lift(x, z, g) : null;
        const dl = driveLift(x, z); // השבילים של הבתים באי הדקל (נבנים מחוץ לאריחים — ה-Worker לא מכיר אותם)
        if (d != null) return dl > 0 ? Math.max(d, dl) : PADS.size ? Math.max(d, padLift(x, z, (a, b) => w.heightAt(a, b))) : d; // חצרות המוסך והמטה — רשת משלהן
      }
      const R = 16, x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL), z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
      let walk = false, bank = 0;
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
        const l = segGrid.get(a * 1000 + b);
        if (!l) continue;
        for (let k = 0; k < l.length; k++) {
          const g = l[k], d = segDist(x, z, g.ax, g.az, g.bx, g.bz);
          if (d <= g.hw) return ROAD_LIFT;
          if (d <= g.hw + g.sw) walk = true; else if (g.bank && d < g.hw + g.sw + BANK_W) bank = Math.max(bank, (ROAD_LIFT + CURB_H) * (1 - (d - g.hw - g.sw) / BANK_W));
        }
      }
      // צומת: האספלט שלו, ואז המדרכה שבפינה (לא לאורך קטע — בלי זה עומדים בה בגובה הגוש והנעליים בתוך הריצוף)
      const h = ctx.api('world').heightAt(x, z) || 0;
      if (net.FP && net.FP.yAt(x, z, h + ROAD_LIFT) != null) return ROAD_LIFT;
      if (!walk && bank > 0) return bank; // על הסוללה שבגב המדרכה — הנעליים על השיפוע
      if (walk || (net.WK && net.WK.yAt(x, z, h + ROAD_LIFT + CURB_H, 1e-3) != null)) return ROAD_LIFT + CURB_H;
      const up = Math.max((areaLift ||= surfaceLift(world))(x, z), slabLift(x, z, h), driveLift(x, z));
      return PADS.size ? Math.max(up, padLift(x, z, (a, b) => ctx.api('world').heightAt(a, b))) : up; // חצרות המוסך והמטה
    },
    surfaceRev: () => (surface ? surface.rev() : 0), // עולה כשמגיע משטח חדש — מי שעומד במקום מודד שוב
    surfaceReady: (x, z) => !surface || surface.covers(x, z), // לבדיקות: המשטח סביב הנקודה כבר הגיע
    onRoad(x, z) {
      if (fb) return fb.api.onRoad(x, z);
      const b = nearestSeg(x, z, 30);
      if (b && b.d <= b.seg.hw + 0.3) return true;
      // בתוך צומת
      const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
      for (let a = ci - 1; a <= ci + 1; a++) for (let c = cj - 1; c <= cj + 1; c++) {
        const l = nodeGrid.get(a * 1000 + c);
        if (l) for (const n of l) { const r = nodeR.get(n.id); if (r && Math.hypot(n.x - x, n.z - z) <= r) return true; }
      }
      return false;
    },
    route(from, to) {
      if (fb || !finder || !from || !to) return [[from.x, from.z], [to.x, to.z]];
      const nearNode = (p) => {
        const b = nearestSeg(p.x, p.z, 400);
        if (!b) return null;
        const e = net.E[b.seg.ei].e;
        const A = graph.nodes[e.a], B = graph.nodes[e.b];
        return Math.hypot(A.x - p.x, A.z - p.z) <= Math.hypot(B.x - p.x, B.z - p.z) ? A.id : B.id;
      };
      const a = nearNode(from), b = nearNode(to);
      if (a == null || b == null) return [[from.x, from.z], [to.x, to.z]];
      let path;
      try { path = finder.find(a, b); } catch (e) { path = []; }
      if (!path || !path.length) return [[from.x, from.z], [to.x, to.z]];
      const ids = path.map((n) => n.id).reverse(); // ngraph מחזיר מהסוף להתחלה
      if (ids[0] !== a) ids.reverse();
      const out = [[from.x, from.z]];
      const push = (p) => { const l = out[out.length - 1]; if (Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) > 0.05) out.push([p[0], p[1]]); };
      if (ids.length === 1) push([graph.nodes[ids[0]].x, graph.nodes[ids[0]].z]);
      for (let i = 0; i + 1 < ids.length; i++) {
        const u = ids[i], v = ids[i + 1];
        const ei = edgeByPair.get(u < v ? u + ':' + v : v + ':' + u);
        if (ei == null) { push([graph.nodes[v].x, graph.nodes[v].z]); continue; }
        const q = net.E[ei];
        const pts = q.e.a === u ? q.pts : q.pts.slice().reverse();
        for (const p of pts) push(p);
      }
      push([to.x, to.z]);
      return out;
    },
    routeLength(path) {
      let L = 0;
      for (let i = 1; i < (path || []).length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      return L;
    },
    // קופסת התנגשות זמנית של משימה (ארגזים בסמטה, מכולה שהמנוף הוריד): לרכבים ולהולך רגל. addSolid({minX,maxX,minZ,maxZ,y0,y1}) → הקופסה; removeSolid(box)
    addSolid(b) {
      if (fb || !b || ![b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite)) return null;
      const box = { kind: 'mission', rail: true, ...b };
      if (box.id == null) box.id = 'solid-' + ++solidN; // הפיזיקה של הרכבים שומרת קופסאות לפי id — לכל קופסה מזהה משלה
      if (box.h == null) box.h = (box.y1 ?? 2) - (box.y0 ?? 0);
      gridCells(box.minX, box.maxX, box.minZ, box.maxZ, (k) => { gPut(boxGrid, k, box); gPut(railGrid, k, box); });
      return box;
    },
    // סיפון זמני (הגשר הצף של כפר הנשר, r8-ch8): אותו מבנה של env.addDeck. ya/yb משתנים במקום
    addDeck(g) { if (fb || !g) return null; const w = g.w + 2; gridCells(Math.min(g.ax, g.bx) - w, Math.max(g.ax, g.bx) + w, Math.min(g.az, g.bz) - w, Math.max(g.az, g.bz) + w, (k) => gPut(bridgeGrid, k, g)); return g; },
    removeDeck(g) { if (fb || !g) return; const w = g.w + 2; gridCells(Math.min(g.ax, g.bx) - w, Math.max(g.ax, g.bx) + w, Math.min(g.az, g.bz) - w, Math.max(g.az, g.bz) + w, (k) => gDrop(bridgeGrid, k, g)); },
    removeSolid(box) {
      if (fb || !box) return;
      gridCells(box.minX, box.maxX, box.minZ, box.maxZ, (k) => { gDrop(boxGrid, k, box); gDrop(railGrid, k, box); });
    },
    // סיפון שנבנה בזמן המשחק (הרמפה של מרכז הרישוי): {ax,az,bx,bz,ya,yb,w} — נוסעים והולכים עליו (heightOnRoad)
    addDeck(g) { if (fb || !g) return false; addDeckSeg(g); return true; },
    removeDeck(g) { if (fb || !g) return; const w = g.w; gridCells(Math.min(g.ax, g.bx) - w - 2, Math.max(g.ax, g.bx) + w + 2, Math.min(g.az, g.bz) - w - 2, Math.max(g.az, g.bz) + w + 2, (k) => gDrop(bridgeGrid, k, g)); },
    // only === 'rail' — רק מעקות הגשרים (רשת נפרדת וקטנה).
    // המערך שחוזר משותף ותקף עד הקריאה הבאה (כל הצרכנים עוברים עליו מיד) — בלי הקצאה לכל רכב בכל צעד
    collidersNear(x, z, r = 10, only) {
      if (fb) return only === 'rail' ? [] : fb.api.collidersNear(x, z, r);
      const grid = only === 'rail' ? railGrid : boxGrid;
      const out = nearOut;
      out.length = 0;
      const stamp = ++seenStamp;
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const l = grid.get(i * 1000 + j);
        if (!l) continue;
        for (let k = 0; k < l.length; k++) {
          const b = l[k];
          if (b[SEEN] === stamp) continue;
          b[SEEN] = stamp;
          if (b.maxX < x - r || b.minX > x + r || b.maxZ < z - r || b.minZ > z + r) continue;
          out.push(b);
        }
      }
      return out;
    },
    // הבניינים (מצולע מדויק) ליד נקודה: [{ ring: [[x, z]…], y0, y1, id }]. המערך משותף — כמו collidersNear
    polysNear(x, z, r = 2) {
      polyOut.length = 0; if (fb) return polyOut;
      const stamp = ++seenStamp, x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const l = polyGrid.get(i * 1000 + j); if (!l) continue;
        for (let k = 0; k < l.length; k++) { const b = l[k]; if (b[SEEN] === stamp) continue; b[SEEN] = stamp; if (b.maxX < x - r || b.minX > x + r || b.maxZ < z - r || b.minZ > z + r) continue; polyOut.push(b); }
      }
      return polyOut;
    },
    raycast(origin, dir, far = 1000) {
      if (fb || !bvh || !origin || !dir) return null;
      _ray.origin.set(origin.x, origin.y, origin.z);
      _ray.direction.set(dir.x, dir.y, dir.z);
      if (_ray.direction.lengthSq() < 1e-12) return null;
      _ray.direction.normalize();
      const hit = bvh.raycastFirst(_ray, THREE.DoubleSide, 0, far);
      if (!hit) return null;
      const n = hit.face ? hit.face.normal : { x: 0, y: 1, z: 0 };
      const vi = bvhIndex[hit.faceIndex * 3];
      return { point: { x: hit.point.x, y: hit.point.y, z: hit.point.z }, normal: { x: n.x, y: n.y, z: n.z }, id: bvhIds[vi], distance: hit.distance };
    },
    grid: () => GRID, // רשת החשמל לפי רובע (grid.js): set(i, 0..1, sec) · all · reset — m54
    lampUniforms: () => (fb ? null : U), // שדה האור של פנסי הרחוב (lamps.js) — לטיפות הגשם של render
    roadHeightFn: () => api.heightOnRoad, // הפונקציה עצמה, לקריאות בתוך לולאות (vehicles/ground.js)
    heightOnRoad(x, z) {
      if (fb) return null;
      const l = bridgeGrid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL));
      if (!l) return null;
      let bestD = Infinity, y = 0, ext = true;
      for (let k = 0; k < l.length; k++) {
        const s = l[k], d = segDist(x, z, s.ax, s.az, s.bx, s.bz);
        if (d <= s.w && d < bestD) { bestD = d; y = s.ya + (s.yb - s.ya) * SD[2]; ext = !!s.ext; }
      }
      // קטעי "המשך" אחרי קצה הגשר (מטר מתחת לקרקע) — רק כדי שקצה הסיפון לא יתפשט כמישור; לצרכנים: אין כביש מוגבה כאן
      return bestD !== Infinity && !ext ? Math.round(y * 1000) / 1000 : null;
    },
    signals: () => (fb ? fb.api.signals() : (graph.nodes || []).filter((n) => n.signal).map((n) => ({ nodeId: n.id, x: n.x, z: n.z }))),
    signalState(nodeId) {
      const s = ctx && ctx.api('traffic').signal(nodeId);
      return s === 'red' || s === 'yellow' || s === 'green' ? s : 'green';
    },
    roofLooks: () => (fb ? null : takeLooks()), // הגגות והקירות כפי שנבנו, פעם אחת — למפה הצבעונית (ui/map)
    buildingCount: () => (fb ? fb.api.buildingCount() : buildingIds.size),
    // גרסה 2 — החנויות של העיר (shops.js): המותג הקבוע של כל בניין, לשלט, לתפריט/לשם ולמפה.
    // shops() → [{ bid, brand, name, kind, place, district, x, z, biz, sign }] · shopAt(x, z, r=40) → החנות הקרובה או null
    // מכוניות חונות: כמה מקומות, כמה תפוסים עכשיו וכמה הפכו לרכב אמיתי
    // (r6-bikes) מתקן אופניים עם זוג פנוי ליד (x, z) · לקיחה: מחזיר את מזהה הרכב החדש · list — לבדיקות
    bikeRackNear: (x, z, r = 2) => (props && props.bikeRacks ? props.bikeRacks.near(x, z, r) : null),
    bikeRackTake: (i) => (props && props.bikeRacks ? props.bikeRacks.take(ctx.api('vehicles'), i) : null),
    bikeRacks: () => (props && props.bikeRacks ? props.bikeRacks.list() : []),
    parkedCars: () => (props && props.parked ? { ...props.parked.count(), ...props.parked.st } : null),
    // מה עומד ברחוב (לבדיקות — tests/city/door_strips.mjs): עמודים, מדחנים, ספסלים, פחים, תמרורים… ועצים
    streetItems: () => ({ moved: props ? props.doorMoves : [], items: props ? props.breakables.map((b) => ({ id: b.id, kind: b.kind, x: b.x, z: b.z, r: b.r, y: b.y, ang: b.ang, poles: b.poles })) : [], trees: ((world && world.props && world.props.trees) || []).map((t) => [t[0], t[1], t[2]]), billboards: ((world && world.props && world.props.billboards) || []).map((t) => [t.x, t.z]), namePoles: lm && lm.brands && lm.brands.poles ? lm.brands.poles() : [] }),
    parkedLook: (x, z, r) => (props && props.parked && props.parked.look ? props.parked.look(x, z, r) : null),
    // הרכב הזה נשמר כאן (street/left.js) — player לא שומר אותו פעם שנייה
    leftHas: (vid) => !!left && left.list().some((e) => e.vid === vid),
    parkedClear: (pts, r) => (props && props.parked && props.parked.keepClear ? props.parked.keepClear(pts, r) : 0),
    /** השלטים "בבעלות טורבו": אילו נכסים בבעלות (economy). מחזיר כמה שלטים רואים, או null כשאין עיר */
    ownerSigns: (ids, more, p) => (props && props.ownerSigns ? props.ownerSigns(ids, more, p) : null),
    parkedSlots: () => (props && props.parked ? props.parked.slots : []),
    // (r9-realcars) הרכבים שבחצרות של מוסך טורבו (growth/world3d.js): הרשימה המלאה → ידית לכל רכב, או null כשהעיר עוד לא מוכנה (street/yard_cars.js)
    yardCars: (id, list) => (props && props.parked && props.parked.yard && !fb ? props.parked.yard(id, list, ctx.api('vehicles')) : null),
    parkedHold: (s, on, now) => (props && props.parked && props.parked.hold ? props.parked.hold(s, on, now) : false),
    // (r8-life) ריהוט הרחוב כמו שהוצב: [{ kind, x, z, y, ang, id }], ו"האם הוא עוד עומד" (לא נשבר)
    streetFurniture: () => (props && props.furniture ? props.furniture.placed : []),
    tuckProp: (id, on) => (props && props.tuckProp ? props.tuckProp(id, on) : false),
    propStands: (id) => (props && props.propStands ? props.propStands(id) : true),
    // (r7-roads) לבדיקות: כל שכבת הפרטים של העיר (במשחק היא נבנית רק ליד המצלמה) — [{ p, count }] לכל תא
    detailScan: () => [...dsets[500].values()].map((c) => { const g = new Geo(); for (const fn of c.jobs) fn(g); return { p: g.p, count: g.count }; }),
    bladeSpots: () => (props ? props.bladeSpots : []), // tools/shop_blades.mjs
    artLogos: (rush) => (artNear ? (rush && artNear.rush(), artNear.stats()) : null), // לוגואים עשירים: כמה נטענו; rush — בלי מנוחות (בדיקות)
    shops() {
      const face = new Map();
      for (const s of signs) {
        const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1], L = Math.hypot(dx, dz) || 1;
        face.set(s.bid, { x: (s.a[0] + s.c[0]) / 2, z: (s.a[1] + s.c[1]) / 2, y: s.y, nx: dz / L, nz: -dx / L, brand: s.brand });
      }
      return [...brands.shopMap().values()].map((r) => { const m = brands.brandMeta(r.brand) || {}; return { ...r, name: m.name || r.brand, kind: m.kind || '', sign: face.get(r.bid) || null }; });
    },
    // המותגים שעל השלטים: לכל מותג — איך הלוגו מצויר ('tcb' נתיבים וקטוריים מ-quarry, 'g7' הסימן של המשחק הקודם, null — אין)
    shopBrands() {
      const n = new Map();
      for (const s of signs) n.set(s.brand, (n.get(s.brand) || 0) + 1);
      return [...n.entries()].map(([id, count]) => { const m = brands.brandMeta(id) || {}; return { id, name: m.name || null, count, logo: brands.hasPart(id, 'logo') ? 'tcb' : brands.hasExtra(id) ? 'g7' : null }; });
    },
    shopAt(x, z, r = 40) {
      let best = null, bd = r;
      for (const s of brands.shopMap().values()) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
      if (!best) return null;
      const m = brands.brandMeta(best.brand) || {};
      return { ...best, name: m.name || best.brand, kind: m.kind || '', dist: Math.round(bd * 10) / 10 };
    },
    solidsNear: (x, z, r, out = []) => (props && props.solidsNear ? props.solidsNear(x, z, r, out) : out), // עמודי רמזור ושלטי חוצות
    breakProp: (id, by) => (props ? props.breakProp(id, by) : false),
    lampsNear: (x, z, r) => (props && props.lampsNear ? props.lampsNear(x, z, r) : []), lampOn: (id, on) => !!(props && props.lampOn && props.lampOn(id, on)), // (r5-careers) החלפת נורה בפנס
    // סבב 6 — מתגי "זול" בשיידרים של העיר (למדידה על GPU משולב, ?diag של render): { noise, env, interior, lamps } —
    // true = מכבה את הרכיב. בלי וריאנט שיידר (uniform אחד); חוזר: המצב הנוכחי. גם ‎?citycheap=noise,env,interior,lamps
    setCheap(o) {
      cheapManual = true;
      const v = U.uCheap.value;
      if (o && typeof o === 'object') {
        if ('noise' in o) v.x = o.noise ? 1 : 0;
        if ('env' in o) v.y = o.env ? 1 : 0;
        if ('interior' in o) v.z = o.interior ? 1 : 0;
        if ('lamps' in o) v.w = o.lamps ? 1 : 0;
      }
      return api.cheap();
    },
    cheap: () => { const v = U.uCheap.value; return { noise: v.x > 0.5, env: v.y > 0.5, interior: v.z > 0.5, lamps: v.w > 0.5 }; },
    // מעבר העומק המקדים של הקירות (ברירת מחדל: פועל) — להשוואה ולמדידה
    setOccl(on) { occOn = !!on; }, // ‏?gpuprobe
    // קו האופק של הבניינים בפריים הזה, למי שמצייר דברים משלו (world/terrain_cull.js): { cam, seen(x0, x1, z0, z1, top) }, או null
    occluder: () => (horizon.cam && occ && occ.active ? horizon : null),
    setPrepass(on) { prezMode = on === 'auto' ? 'auto' : on ? 'on' : 'off'; prezOn = prezMode !== 'off'; syncPrez(); return prezMode; },
    prepass: () => ({ mode: prezMode, active: prezOn && prezWant }),
    // מפולת הסלעים בדרך לראש הגבעה (פרק 3): { on, rocks, tris, ramp: {x, z, endX, endZ, rise} } או null
    rockslide: () => (rockslide ? rockslide.snapshot() : null),
    // (r3-pedestrians) הנתונים להולכי הרגל (src/systems/peds): הקשתות והצמתים, טביעת הרגל של הכבישים, מעברי החצייה
    // שנבנו, הספסלים, הגובה, ו"יש בניין כאן" (קופסת התנגשות של בניין עם מזהה — לדלתות של חנויות)
    pedNet() {
      if (fb || !net) return null;
      const buildingAt = (x, z) => {
        for (const b of api.collidersNear(x, z, 0.6)) if ((typeof b.id === 'number' || b.id === 'vol:clocktower') && !b.rail && x >= b.minX - 0.3 && x <= b.maxX + 0.3 && z >= b.minZ - 0.3 && z <= b.maxZ + 0.3) return true;
        return false;
      };
      return { E: net.E, J: net.J, FP: net.FP, WK: net.WK, crossings: net.crossings || [], benches: net.benches || [], furnitureAt: net.furnitureAt || null, H, buildingAt, lift: (x, z) => api.standLift(x, z) };
    },
    // (r3-pedestrians) הולכי הרגל — קיצור אל ה-api של המערכת peds (count, near, list, snapshot)
    pedestrians() { try { return ctx.api('peds') || null; } catch { return null; } },
  };
  const _ray = new THREE.Ray();
  let bvhIndex = null;

  function buildBVH() {
    const P = colTris.pos;
    if (!P.length) return;
    const pos = new Float32Array(P);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const nV = P.length / 3;
    const idx = nV > 65535 ? new Uint32Array(nV) : new Uint16Array(nV);
    for (let i = 0; i < nV; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    bvhIds = colTris.ids.slice();
    bvh = new MeshBVH(g, { maxLeafSize: 8 });
    bvhIndex = g.index.array;
    colTris.pos = []; colTris.ids = [];
  }

  // סבב 4 (מהירות): שתי רשתות לאריח (היו עד 4) — וכל אחת עם רמות פירוט באותה גיאומטריה (טווח ציור אחר, בלי העלאה):
  //   walls  — [בניינים מלאים | "שאר" — משולשים קטנים | "שאר" | בניינים מפושטים]
  //            "שאר הקירות" — גשרים, מעקות, בנייני ציון, שדה התעופה, שלטי חוצות. קטנים = הצלע הארוכה < SMALL_TRI
  //            (עמודי מעקה, עמודי קשירה, ברגים…; לא פנסים — הם הנקודות הזוהרות בלילה)
  //            קרוב: מלאים + קטנים + שאר · בינוני: קטנים + שאר + מפושטים · רחוק: שאר + מפושטים
  //   ground — [פאות אנכיות (אבני שפה) | סימונים | משטחים אופקיים (כביש, מדרכה, ריצוף, שטחים)]
  //            קרוב: הכול · בינוני: בלי האנכיות (אבן שפה של 15 ס"מ — פחות מפיקסל) · רחוק: רק האופקיים (וקו של 12 ס"מ)
  // הסימונים מקבלים סוג משלהם (K.MARK) — אותו צבע וחספוס כמו בחומר הנפרד שהיה להם.
  // זוגות: שני אריחים שכנים במזרח-מערב (i זוגי ו-i+1) חולקים חוצץ אחד, השני בסדר הפוך (מראה) — כך החלקים הרחוקים של
  // שניהם רצופים באמצע, ורשת שלישית ("הזוג") מציירת את שניהם בקריאה אחת כששניהם רחוקים. בלי שכפול זיכרון: שלוש
  // הגיאומטריות חולקות את אותן תכונות (BufferAttribute — אותו חוצץ ב-GPU), כל אחת עם טווח ציור וכדור חוסם משלה.
  // ובדרך — מטילי הצל הקרובים ל-low (בניינים מפושטים + "שאר" בלי הקטנים) לפי תאים של SH_CELL מ' (shadowProxy).
  // (r4-load) האריזה עצמה (tiles.js) רצה ב-Worker במקביל לעליית שאר המערכות: קודם packTiles שולח את הזוגות (המערכים מועברים
  // בלי העתקה), וכל תוצאה הופכת לרשתות (placePair) לפי הסדר; prewarm מחכה לכולן. בלי Worker — אותה פונקציה כאן, בחתיכות.
  let packer = null, packReady = false;
  function startPacker() {
    if (typeof Worker !== 'function') return;
    try {
      packer = new Worker(new URL('./tiles_worker.js', import.meta.url), { type: 'module' });
      packer.onmessage = (e) => { if (e.data && e.data.ready) packReady = true; };
      packer.onerror = () => { packReady = false; };
    } catch { packer = null; }
  }
  const packOpt = () => ({ small: SMALL_TRI, thin: THIN, thinG: THIN_G, lamp: K.LAMP, glow: K.GLOW, mark: K.MARK, cell: SH_CELL });
  const tileData = (t) => { const o = {}; for (const L of LAYERS) { const g = t[L]; o[L] = g && g.count ? { p: g.p, n: g.n, c: g.c, f: g.f, q: g.q, count: g.count } : null; t[L] = null; } return o; };
  const jobTr = (job) => { const tr = []; for (const t of [...job.A, ...job.B]) for (const L of LAYERS) if (t[L]) tr.push(...transfers({ ...t[L], count: 0 })); return tr; };
  // אריחים שנבנים אחרי הטעינה (north/late.js): אותה אריזה, אותן רמות פירוט ואותו צל כמו אריחי העיר, כל אריח במאגר משלו.
  // finish — מחולל: אריח אחד בכל פעם נארז ב-Worker ועולה לכרטיס
  const lateWait = new Map(); let lateId = 0;
  function lateTiles() {
    const mine = new Map();
    return {
      geo(x, z, layer) {
        const k = tileKey(x, z); let t = mine.get(k);
        if (!t) mine.set(k, (t = { key: 'late-' + k, late: true, i: Math.floor(x / TILE), j: Math.floor(z / TILE), cx: (Math.floor(x / TILE) + 0.5) * TILE, cz: (Math.floor(z / TILE) + 0.5) * TILE, hx: TILE / 2, hz: TILE / 2, walls: null, ground: null, marks: null, base: null, meshes: [] }));
        return t[layer] || (t[layer] = new Geo());
      },
      *finish() {
        for (const t of mine.values()) {
          const job = { A: [tileData(t)], B: [], opt: packOpt() }, id = 'late' + ++lateId;
          const out = packer && surface ? yield new Promise((r) => { lateWait.set(id, r); packer.postMessage({ id, job }, jobTr(job)); }) : packPair(job); if (!out) { ctx.warn('אריח של הצפון לא נארז'); continue; } yield;
          const sh = new Map(); placePair({ A: t, B: null }, out, sh); for (const m of t.meshes) m.visible = false; tileList.pop(); yield; // עד שעלה — לא ברשימה
          const gl = ctx.api('render').renderer(); for (const m of t.meshes) { if (gl) uploadGeometry(gl, m.geometry); yield; }
          for (const m of t.meshes) m.visible = true; tiles.set(t.key, t); tileList.push(t); if (t.wm) t.wm.castShadow = !shadow.on;
          shadow.cells.push(...shadowCells(sh)); shadow.cx = 1e9; yield;
        }
      },
    };
  }
  const shadowCells = (m) => [...m.values()].map((c) => {
    // תא שנחצה בין שני אריחים — החלקים מאוחדים למערך אחד
    let pos = c.parts[0];
    if (c.parts.length > 1) { pos = new Float32Array(c.parts.reduce((x, q) => x + q.length, 0)); let o = 0; for (const q of c.parts) { pos.set(q, o); o += q.length; } }
    return { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, y0: c.y0, y1: c.y1, pos };
  });
  // תאי פרטים שכבר נבנו לפני שהגיעו אליהם פרטים נוספים — נבנים מחדש
  function detailDirty(list) {
    for (const [x, z] of list) for (const sz of [250, 500]) { const c = dcellOf(dsets[sz], sz, x, z); if (!c.detail && !c.pg) continue; if (c.detail && !c.detail.dummy) { root.remove(c.detail); c.detail.geometry.dispose(); } c.detail = null; c.dc = null; c.pg = null; c.pj = 0; c.pb = null; }
  }
  async function packTiles() {
    const opt = packOpt();
    if (ctx.params && ctx.params.get && ctx.params.get('occl') === '0') occOn = false;
    occ = createOcclusion({ H }); // עד finish — לא פעיל (הכול נראה)
    Object.defineProperty(root.userData, 'occl', { value: { get stats() { return { ...occ.stats(), ...(statics ? statics.stats() : {}) }; }, get active() { return occOn && occ.active; }, seen: occ.seen, tiles: tileList, set(on) { occOn = !!on; } }, enumerable: false }); // לבדיקות (low_check, audit)
    const layerTris = (layer, g) => { if (g && g.count) stats.layer[layer] = (stats.layer[layer] || 0) + Math.round(g.count / 3); };
    const cnt = (...l) => l.reduce((n, g) => n + (g ? g.count : 0), 0);
    const byPair = new Map();
    for (const t of tiles.values()) {
      for (const L of LAYERS) layerTris(L, t[L]);
      const i = t.i, j = t.j;
      const pk = Math.floor(i / 2) * 100 + j;
      const p = byPair.get(pk) || { key: pk, A: null, B: null };
      if (i % 2 === 0) p.A = t; else p.B = t;
      byPair.set(pk, p);
    }
    const nearTris = (t) => (cnt(t.bld, t.walls) + cnt(t.ground, t.base, t.marks)) / 3;
    const jobs = [];
    for (const pr of byPair.values()) {
      const list = [pr.A, pr.B].filter(Boolean);
      // זוג "קל" (אחד מהם כמעט ריק — קצה העיר — או שניהם יחד קטנים): אריח אחד של 1000×500 מ' בכל הרמות — קריאה אחת
      // במקום שתיים גם קרוב. רמת הפירוט — לפי המלבן המשותף.
      let merged = false;
      if (pr.A && pr.B) {
        const a = nearTris(pr.A), b = nearTris(pr.B);
        if (Math.min(a, b) < MERGE_MIN || a + b < MERGE_SUM) {
          merged = true;
          pr.A.cx = (pr.A.cx + pr.B.cx) / 2; pr.A.hx = TILE;
          pr.B.mergedInto = pr.A;
          pr.B = null;
        }
      }
      const data = tileData;
      const D = list.map(data);
      jobs.push([pr, { A: merged ? D : pr.A ? [D[0]] : [], B: pr.B ? [D[D.length - 1]] : [], opt }]);
    }
    const outs = new Array(jobs.length);
    const shCells = new Map();
    let tris = 0;
    // קודם כל התוצאות (והקירות החוסמים, תוך כדי), אחר כך מאגר קודקודים אחד לכל העיר (far_sheet.js), ואז הרשתות
    const got = async (k, out) => { packed[k] = out; jobs[k][1] = null; for (const w of out.occ) { occ.addWalls(w); await breathe(); } out.occ = null; };
    const packed = new Array(jobs.length);
    if (packer && packReady) {
      const waits = jobs.map((_, k) => new Promise((r) => { outs[k] = r; }));
      packer.onmessage = (e) => {
        const m = e.data;
        if (m.ready) return;
        if (m.error) ctx.warn('אריזת אריחים ב-Worker: ' + m.error);
        outs[m.id](m.out || packPair(m.job));
      };
      for (let k = 0; k < jobs.length; k++) {
        const job = jobs[k][1], tr = [];
        for (const t of [...job.A, ...job.B]) for (const L of LAYERS) if (t[L]) tr.push(...transfers({ ...t[L], count: 0 }));
        packer.postMessage({ id: k, job }, tr);
      }
      for (let k = 0; k < jobs.length; k++) await got(k, await waits[k]);
    } else for (let k = 0; k < jobs.length; k++) await got(k, packPair(jobs[k][1]));
    if (packer && packReady) {
      // האורז נשאר: הוא שומר את הרצפות ועונה מה מצויר מתחת לרגליים (surface.js)
      const w = packer, sf = (surface = createSurface(w));
      w.onmessage = (e) => { const lw = e.data && lateWait.get(e.data.id); if (lw) { lateWait.delete(e.data.id); lw(e.data.out || (e.data.job ? packPair(e.data.job) : null)); return; } if (e.data && e.data.surf) { stats.surfTris = e.data.tris; sf.got(e.data); } };
      w.onerror = () => { surface = null; };
    } else if (packer) { packer.terminate(); packer = null; }
    const one = {};
    for (const kind of ['w', 'g']) { const it = unify(packed, kind); let r = it.next(); while (!r.done) { await breathe(); r = it.next(); } one[kind] = r.value; }
    if (one.w && one.g) {
      sheets = { w: createFarSheet({ attrs: attrsOf(one.w), name: 'city-walls-sheet', material: mats.facade, tag: 'sw' }), g: createFarSheet({ attrs: attrsOf(one.g), name: 'city-ground-sheet', material: mats.ground, tag: 'sg' }) };
      root.add(sheets.w.mesh, sheets.g.mesh);
    }
    for (let k = 0; k < jobs.length; k++) {
      const pr = jobs[k][0]; tris += placePair(pr, packed[k], shCells); packed[k] = null;
      if (sheets) for (const t of [pr.A, pr.B]) if (t) { if (t.wm) sheets.w.take(t, 'wr', t.wm.geometry); if (t.gm) sheets.g.take(t, 'gr', t.gm.geometry); } // t.swi / t.sgi
      await breathe();
    }
    if (sheets) {
      sheets.w.taken(); sheets.g.taken();
      Object.defineProperty(root.userData, 'farSheet', { value: { set(on, pairs = true) { sheetOn = !!on; pairOn = !!pairs; }, reset() { sheets.w.reset(); sheets.g.reset(); }, stats: () => ({ w: sheets.w.stats(), g: sheets.g.stats() }) }, enumerable: false }); // לבדיקה: tests/city/far_sheet.mjs
    }
    occ.finish();
    stats.tris = Math.round(tris);
    shadow.cells = shadowCells(shCells);
    shadow.tris = shadow.cells.reduce((a, c) => a + c.pos.length / 9, 0);
    setShadowMode(shadow.on);
  }
  // המאפיינים של מאגר (w / g) — פעם אחת לכל מאגר, משותפים לכל הרשתות שלו (אותו חוצץ בכרטיס)
  const attrMemo = new WeakMap();
  function attrsOf(a) {
    if (!a) return null;
    let r = attrMemo.get(a);
    if (!r) attrMemo.set(a, (r = {
      position: new THREE.BufferAttribute(a.p, 3), normal: new THREE.BufferAttribute(a.nor, 3, true),
      color: new THREE.BufferAttribute(a.col, 3, a.col instanceof Uint16Array), aFac: new THREE.BufferAttribute(a.f, 2), aPar: new THREE.BufferAttribute(a.q, 4),
      index: new THREE.BufferAttribute(a.i, 1),
    }));
    return r;
  }
  // הרשתות של זוג ארוז
  function placePair(pr, out, shCells) {
    let tris = 0;
    const wAttr = attrsOf(out.w), gAttr = attrsOf(out.g);
    const share = (src, start, count, box) => {
      const g = new THREE.BufferGeometry();
      for (const k in src) if (k === 'index') g.setIndex(src.index); else g.setAttribute(k, src[k]);
      g.boundingBox = new THREE.Box3(new THREE.Vector3(box[0], box[1], box[2]), new THREE.Vector3(box[3], box[4], box[5]));
      g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      g.setDrawRange(start, count);
      return g;
    };
    const mesh = (kind, name, geo) => {
      if (ctx.api('render').keepGeometry) ctx.api('render').keepGeometry(geo);
      const m = new THREE.Mesh(geo, kind === 'walls' ? mats.facade : mats.ground);
      m.name = `city-${kind}-${name}`;
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      // הטלת הצל — שלנו (setShadowMode): ב-low מטילה רק הרשת של הצל הקרוב (city-shadow), לא האריחים; משטחים שטוחים — רק מקבלים
      m.castShadow = kind === 'walls';
      m.userData.tcShadowSet = true;
      root.add(m);
      return m;
    };
    for (const c of out.cells) {
      let q = shCells.get(c.k);
      if (!q) shCells.set(c.k, (q = { parts: [], x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity }));
      q.parts.push(c.pos);
      q.x0 = Math.min(q.x0, c.b[0]); q.x1 = Math.max(q.x1, c.b[1]); q.y0 = Math.min(q.y0, c.b[2]); q.y1 = Math.max(q.y1, c.b[3]); q.z0 = Math.min(q.z0, c.b[4]); q.z1 = Math.max(q.z1, c.b[5]);
    }
    const MALL = world && world.poi ? world.poi.find((q) => q.id === 'mall') : null;
    for (const s of out.sides) {
      const t = pr[s.which];
      t.lod = -1; t.wr = s.wr; t.gr = s.gr;
      // הכדור החוסם — של האריח עצמו (לא של כל החוצץ)
      if (s.wBox) {
        tris += s.wr[1] / 3;
        const m = mesh('walls', t.key, share(wAttr, s.wr[0], s.wr[1], s.wBox));
        t.wBox = m.geometry.boundingBox; t.wc = cellSet(s.wc);
        m.userData.lodRange = t.wr;
        t.meshes.push(m);
        t.wm = m;
        t.pz = s.pz;
        // r8-light: הקניון אינו "בניין" אלא מבנה ציון, והמעבר המקדים לא כלל אותו: מולו כל פיקסל של חזית הוצלל 3.6 פעמים. כאן כל הקירות של האריח
        t.mall = !!MALL && MALL.x > t.wBox.min.x && MALL.x < t.wBox.max.x && MALL.z > t.wBox.min.z && MALL.z < t.wBox.max.z;
        t.pm = addPrez(m, t, share(wAttr, s.pz[0], s.pz[1], s.wBox));
      }
      if (s.gBox) {
        tris += s.gr[1] / 3;
        const m = mesh('ground', t.key, share(gAttr, s.gr[0], s.gr[1], s.gBox));
        t.gBox = m.geometry.boundingBox; t.gc = cellSet(s.gc);
        m.userData.lodRange = t.gr;
        t.meshes.push(m);
        t.gm = m;
      }
      setTileLod(t, 0);
      if (t.wm || t.gm) tileList.push(t);
    }
    if (out.pair) {
      const p = out.pair, pair = { A: pr.A, B: pr.B, wm: null, gm: null, on: false, lv: 2, r2: p.r2, r3: p.r3, g2: p.g2, g3: p.g3 };
      const name = `${pr.A.key}-${pr.B.key}`;
      if (pr.A.wm && pr.B.wm && p.wBox) { pair.wm = mesh('walls', name, share(wAttr, p.r2[0], p.r2[1], p.wBox)); pair.wm.visible = false; }
      if (pr.A.gm && pr.B.gm && p.gBox) { pair.gm = mesh('ground', name, share(gAttr, p.g2[0], p.g2[1], p.gBox)); pair.gm.visible = false; }
      if (pair.wm || pair.gm) { pairs.push(pair); pr.A.pair = pair; pr.B.pair = pair; }
    }
    return tris;
  }

  // ---------- הצל הקרוב של העיר ב-low (סבב 4) ----------
  // ב-low שכבת צל אחת עד ~110 מ' — אבל כל אריח (500 מ') הטיל צל בשלמותו (32–63k משולשים, 3–4 קריאות). כאן: רשת אחת
  // שמצוירת רק במעבר הצל (layers בלי ביט 0 — המצלמה הראשית לא רואה אותה), עם הבניינים המפושטים ו"שאר הקירות" רק
  // מהתאים שהצל שלהם יכול ליפול עד SH_REACH מ' מהמצלמה (התא נמתח לאורך קרן השמש עד הקרקע — מגדל רחוק עם שמש נמוכה
  // נכנס). נבנית מחדש כשהמצלמה זזה SH_MOVE מ' או השמש זזה — העתקה למערך קבוע והעלאה של החלק המשומש בלבד (בלי הקצאות).
  const shadow = { cells: [], tris: 0, mesh: null, geo: null, arr: null, n: 0, cx: 1e9, cz: 1e9, sx: 0, sy: 0, sz: 0, on: false, builds: 0 };
  function makeShadowMesh() {
    const g = new THREE.BufferGeometry();
    shadow.arr = new Float32Array(SH_CAP0 * 9);
    const attr = new THREE.BufferAttribute(shadow.arr, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', attr);
    // נורמל קבוע (בלי שימוש במעבר הצל): בלי תכונת normal ‏three מקמפל לחומר הבניינים תוכנית נוספת (vertexNormals)
    g.setAttribute('normal', upNormals(SH_CAP0 * 3));
    g.setDrawRange(0, 0);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1));
    const m = new THREE.Mesh(g, mats.facade);
    m.name = 'city-shadow';
    m.matrixAutoUpdate = false;
    m.castShadow = true;
    m.receiveShadow = true; // כמו האריחים (לא משנה — לא מצויר במעבר הראשי)
    m.userData.tcShadowSet = true;
    m.layers.mask = 0; // רק מעבר הצל (render/shadows.js מדליק את ביט השכבה)
    m.visible = false;
    shadow.geo = g; shadow.mesh = m;
    root.add(m);
  }
  function updateShadowProxy(cam, sun) {
    if (!shadow.on || !shadow.mesh) return;
    if (FV.on && Math.min(FV.agl, FV.alt) > FLY_NOSHADOW) { shadow.cx = 1e9; return; } // r5-fly: render לא מצייר את מפת הצל מהגובה הזה
    // בלילה האור המטיל הוא הירח (כיוון אחר) — אז בלי כיוון: התא נכנס לפי המרחק בלבד (פלוס גובהו)
    const day = !!sun && sun.y > 0.05;
    const sy = day ? Math.max(0.08, sun.y) : 1, sx = day ? sun.x : 0, sz = day ? sun.z : 0;
    const moved = Math.hypot(cam.x - shadow.cx, cam.z - shadow.cz) > SH_MOVE;
    const turned = Math.abs(sx - shadow.sx) + Math.abs(sy - shadow.sy) + Math.abs(sz - shadow.sz) > 0.05;
    if (!moved && !turned) return;
    shadow.cx = cam.x; shadow.cz = cam.z; shadow.sx = sx; shadow.sy = sy; shadow.sz = sz;
    // כיוון הצל על הקרקע (הפוך לשמש) ואורך הצל למטר גובה
    const hl = Math.hypot(sx, sz) || 1;
    const dx = -sx / hl, dz = -sz / hl, perM = Math.min(SH_MAXLEN / 10, hl / sy);
    const R = SH_REACH + SH_MOVE;
    let n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < shadow.cells.length; k++) {
      const c = shadow.cells[k];
      // אורך הצל של התא (מהנקודה הגבוהה עד הנמוכה), והמרחק מהמצלמה לתא שנמתח לאורכו (דגימה של 5 נקודות על הקטע)
      const L = day ? Math.min(SH_MAXLEN, (c.y1 - c.y0) * perM) : 0;
      let best = Infinity;
      for (let s = 0; s <= 4; s++) {
        const ox = dx * L * s / 4, oz = dz * L * s / 4;
        const ex = Math.max(c.x0 + ox - cam.x, 0, cam.x - (c.x1 + ox)), ez = Math.max(c.z0 + oz - cam.z, 0, cam.z - (c.z1 + oz));
        const d2 = ex * ex + ez * ez;
        if (d2 < best) best = d2;
      }
      const RR = day ? R : R + Math.min(SH_MAXLEN, c.y1 - c.y0);
      if (best > RR * RR) continue;
      const len = c.pos.length;
      if ((n + len / 9) * 9 > shadow.arr.length) growShadow((n + len / 9) * 2);
      shadow.arr.set(c.pos, n * 9);
      n += len / 9;
      if (c.x0 < x0) x0 = c.x0; if (c.x1 > x1) x1 = c.x1;
      if (c.y0 < y0) y0 = c.y0; if (c.y1 > y1) y1 = c.y1;
      if (c.z0 < z0) z0 = c.z0; if (c.z1 > z1) z1 = c.z1;
    }
    const g = shadow.geo, attr = g.attributes.position;
    shadow.n = n;
    g.setDrawRange(0, n * 3);
    if (n) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * 9);
      attr.needsUpdate = true;
      g.boundingBox.min.set(x0, y0, z0); g.boundingBox.max.set(x1, y1, z1);
      g.boundingBox.getBoundingSphere(g.boundingSphere);
    }
    shadow.mesh.visible = n > 0;
    shadow.builds++;
  }
  function growShadow(tris) {
    const arr = new Float32Array(Math.ceil(tris) * 9);
    arr.set(shadow.arr.subarray(0, shadow.n * 9));
    shadow.arr = arr;
    // מערך חדש = חוצץ חדש ב-GPU (נדיר: רק כשהעיר הצפופה צריכה יותר מהקיבולת)
    const attr = new THREE.BufferAttribute(arr, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    shadow.geo.setAttribute('position', attr);
    shadow.geo.setAttribute('normal', upNormals(arr.length / 3));
  }
  function upNormals(n) {
    const a = new Int8Array(n * 3);
    for (let i = 1; i < a.length; i += 3) a[i] = 127;
    return new THREE.BufferAttribute(a, 3, true);
  }
  // סבב 4: city.frame רץ לפני שהשחקן מזיז את המצלמה (סדר התלויות) — רמות פירוט לפי המצלמה הזו היו באיחור של פריים,
  // ואחרי קפיצה של המצלמה (צילום, טלפורט) — פריים עם אריח קרוב ברמה הרחוקה. לכן: scene.onBeforeRender (three קורא לו
  // בתוך render, אחרי עדכון המטריצות של המצלמה ולפני הסינון לפי החרוט ומעבר הצל), בשרשור — כמו render/shadows.js.
  let hooked = false;
  const sunDir = new THREE.Vector3(0, 1, 0);
  // r5-cpu: בתנועה רצופה רמות הפירוט וההסתרה מחושבות בפריים אחד מתוך שניים, עם שוליים לפי התזוזה בפריים (occ.margin), שמגלים
  // מראש את מה שעומד להיראות. מצלמה עומדת, קפיצה, סיבוב מהיר, זום — בכל פריים, בחישוב המדויק. בבדיקות (sync) — תמיד מדויק.
  const LK = new Float64Array(8).fill(NaN); // המצלמה בפריים הקודם: x, y, z, כיוון (3), פתיחה, far
  let lodFree = 0; // כמה מטרים מכסים השוליים של החישוב האחרון (0 — הוא נכון רק לפריים שלו)
  function lodDue(cam) {
    const e = cam.matrixWorld.elements, p5 = cam.projectionMatrix.elements[5];
    const dx = e[12] - LK[0], dy = e[13] - LK[1], dz = e[14] - LK[2], v = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const c = e[8] * LK[3] + e[9] * LK[4] + e[10] * LK[5];
    const soft = !ctx.sync && v < 2 && c > 0.9998 && (v > 1e-4 || c < 0.9999999) && Math.abs(p5 - LK[6]) < 2e-3 && cam.far === LK[7];
    LK[0] = e[12]; LK[1] = e[13]; LK[2] = e[14]; LK[3] = e[8]; LK[4] = e[9]; LK[5] = e[10]; LK[6] = p5; LK[7] = cam.far;
    if (soft && v <= lodFree) { lodFree = 0; return false; }
    lodFree = soft ? v * 1.3 + 0.1 : 0;
    if (occ) occ.margin(soft ? 3 : 0, lodFree);
    return true;
  }
  function beforeRender(cam) {
    if (!cam) return;
    const M = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (main.js)
    const t0 = M ? performance.now() : 0;
    prezDecide(cam.position);
    if (lodDue(cam)) updateLod(cam.position, cam);
    const t1 = M ? performance.now() : 0;
    updateShadowProxy(cam.position, sunDir);
    if (M) { const t2 = performance.now(); M.add('city.lod', t1 - t0); M.add('city.shadow', t2 - t1); }
  }
  function installHook() {
    const R = ctx.api('render');
    const scene = R && R.scene ? R.scene() : null;
    if (!scene || scene.userData.tcCityLod) { hooked = !!(scene && scene.userData.tcCityLod); return; }
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = function (r, sc, cam, rt) {
      if (!fb && cam && cam === ctx.api('render').camera()) {
        const hk = ctx.engine && ctx.engine.hook; // ?test&budget — מדידה (main.js)
        if (hk) { const t0 = performance.now(); beforeRender(cam); hk.city += performance.now() - t0; } else beforeRender(cam);
      }
      if (prev) prev.call(this, r, sc, cam, rt);
    };
    scene.userData.tcCityLod = true;
    hooked = true;
  }
  // low: הצל של העיר מהרשת הקרובה בלבד · אחרת: כל אריח מטיל צל (כמו קודם)
  function setShadowMode(proxy) {
    shadow.on = proxy && !!shadow.mesh;
    for (const t of tiles.values()) if (t.wm) t.wm.castShadow = !shadow.on;
    for (const p of pairs) if (p.wm) p.wm.castShadow = !shadow.on;
    if (shadow.mesh) { shadow.mesh.visible = shadow.on && shadow.n > 0; shadow.cx = 1e9; }
  }
  // ברמה 0, באריח שרובו "שאר רחב" (הנמל — tiles.js) — הם במעבר המקדים במקום הבניינים. r8-light: גם ב-low (קודם רק ב-medium וב-high): מול ערימות המכולות 273 ← 154 אלף פיקסלים של חזית
  function setPrezRange(t) {
    if (!t.pm) return;
    if (t.lod < 1 && t.mall) { t.pm.geometry.setDrawRange(t.wr[0], t.wr[1]); return; }
    const p = t.lod >= 1 ? 2 : t.pz.length > 4 ? 4 : 0;
    t.pm.geometry.setDrawRange(t.pz[p], t.pz[p + 1]);
  }
  function setTileLod(t, lod) {
    if (t.lod === lod) return;
    t.lod = lod;
    setTileRange(t, lod);
    setPrezRange(t);
  }
  function setTileRange(t, lod) {
    const o = lod * 2;
    t.dl = lod;
    if (t.wm) t.wm.geometry.setDrawRange(t.wr[o], t.wr[o + 1]);
    if (t.gm) t.gm.geometry.setDrawRange(t.gr[o], t.gr[o + 1]);
  }
  // רמת הפירוט של האריחים לפי המרחק מהמצלמה למלבן של האריח (כל האריח רחוק מהסף), עם היסטרזיס
  // אריח שכולו מעבר ל-camera.far (ב-low — טווח הראייה של render, העיר כבר נמזגה לאובך) — מוסתר: three בודק כדור
  // של ~350 מ' סביב אריח של 500 מ', ולכן אריחים עד ~1.7 ק"מ עברו את הבדיקה ונצבעו בצבע האובך (סבב 6: ‎~20–40k משולשים)
  function prezDecide(cam) {
    if (prezMode !== 'auto') { prezWant = prezMode === 'on'; return; }
    if (prezAlways) { prezWant = true; return; }
    let g = 0;
    try { g = ctx.api('world').heightAt(cam.x, cam.z); } catch { g = 0; }
    const h = cam.y - (Number.isFinite(g) ? g : 0);
    if (prezHigh) { if (h < 12) prezHigh = false; } else if (h > 18) prezHigh = true;
    prezWant = prezHigh;
  }
  const NEAR_UP = 120; // מ' — אריחים שעולים לכרטיס עוד מאחורי מסך הטעינה
  function uploadRest(gl, list) {
    const start = ctx.on('core:ready', () => {
      if (start) start();
      let k = 0, wait = 0;
      const next = () => {
        if (fb || k >= list.length) return false;
        if (++wait >= (ctx.engine && ctx.engine.paused ? 1 : 12)) { wait = 0; const m = list[k++]; if (m.parent && m.geometry) uploadGeometry(gl, m.geometry); }
        return k < list.length;
      };
      ctx.defer(next, { key: 'city-upload', maxWaitMs: 400 });
    });
  }
  function syncPrez() {
    const on = prezOn && prezWant;
    for (let k = 0; k < prez.length; k++) { const e = prez[k], v = on && e[0].visible && e[2].lod <= 1; if (e[1].visible !== v) e[1].visible = v; }
  }
  const TH = [0, 0, 0];
  function updateLod(cam, camObj) {
    const far = camObj && camObj.far > 0 ? camObj.far : Infinity;
    const fk = FV.on ? 1 - (1 - LOD_FLY) * FV.k : 1, fh2 = FV.alt * FV.alt; // ברחוב: 1 ו-0
    TH[0] = midDist * fk; TH[1] = farDist * fk; TH[2] = far2Dist * fk;
    for (let ti = 0; ti < tileList.length; ti++) {
      const t = tileList[ti];
      if (!t.wm && !t.gm) continue;
      const dx = Math.max(0, Math.abs(cam.x - t.cx) - t.hx), dz = Math.max(0, Math.abs(cam.z - t.cz) - t.hz);
      const d = Math.sqrt(dx * dx + dz * dz + fh2);
      t.cull = d > far; t.dd = d;
      let lod = t.lod < 0 ? 0 : t.lod;
      if (forceLod >= 0) lod = forceLod;
      else {
        // גבול עולים כשעוברים אותו ב-LOD_HYST, יורדים כשחוזרים ממנו ב-LOD_HYST
        while (lod < 3 && d > TH[lod] + LOD_HYST) lod++;
        while (lod > 0 && d < TH[lod - 1] - LOD_HYST) lod--;
      }
      setTileLod(t, lod);
    }
    // זוג ששני האריחים שלו רחוקים ושניהם בחרוט הראייה — קריאה אחת במקום שתיים. אחד מהם מחוץ לחרוט — כל אחד לבד
    // (three מוריד את מי שבחוץ; הכדור של הזוג גדול מדי לבדיקה הזו). בכל מקרה התמונה זהה — רק מספר הקריאות משתנה.
    const fr = camObj ? camFrustum(camObj) : null;
    // גם כשרואים מים עם השתקפות (medium/high): מצלמת ההשתקפות רואה את מה שהוסתר, דרך REFL_LAYER (r4-fast2x; קודם ההסתרה כבתה שם)
    const oc = !!camObj && occOn && !!occ && occ.begin(camObj, FV.on && FV.alt > 130);
    horizon.cam = oc ? camObj : null; if (oc) horizon.seen = occ.seen;
    for (let ti = 0; ti < tileList.length; ti++) {
      const t = tileList[ti];
      t.ow = oc && !t.cull && occ.hidden(t.wc); t.og = oc && !t.cull && occ.hidden(t.gc);
    }
    for (let k = 0; k < detOn.length; k++) { const t = detOn[k]; if (t.detail && !t.detail.dummy) show0(t.detail, !(oc && t.detail.visible && occ.hidden(detCells(t)))); }
    if (camObj && props && props.view) props.view(camObj, occOn);
    if (camObj && statics) statics.update(camObj, occOn, oc, shadow.on); // r8-light: בכל הרמות (קודם רק ב-low); מה שמוסתר נשאר בהשתקפות של המים
    // כל הרחוקים שבתמונה — רשת אחת לקירות ואחת לקרקע (far_sheet.js). ב-low האריח עצמו לא מצויר (הצל — רשת אחרת, ואין השתקפות);
    // ב-medium/high (r4-fast2x) הוא רק יורד משכבה 0: הצל וההשתקפות ממשיכים לצייר אותו (או את הזוג שלו), והמצלמה הראשית — את הרשת
    const sh = sheets && sheetOn && fr ? sheets : null, low = shadow.on;
    if (sh) {
      let nw = 0, ng = 0;
      for (let ti = 0; ti < tileList.length; ti++) {
        const t = tileList[ti];
        t.nw = t.ng = false;
        if (t.lod < 2 || t.cull) continue;
        // השוליים: בתנועה רכה הבדיקה רצה כל פריים שני (lodDue) — אריח שייכנס לתמונה בפריים שבין לבין כבר בפנים
        if (t.swi) { t.nw = true; if (!t.ow && t.wr[t.lod * 2 + 1] && sphIn(fr, t.wm.geometry.boundingSphere, t.dd * 0.03)) farW[nw++] = t; }
        if (t.sgi) { t.ng = true; if (!t.og && t.gr[t.lod * 2 + 1] && sphIn(fr, t.gm.geometry.boundingSphere, t.dd * 0.03)) farG[ng++] = t; }
      }
      sh.w.update(farW, nw, 'wr'); sh.g.update(farG, ng, 'gr');
    } else if (sheets) { sheets.w.hide(); sheets.g.hide(); for (let ti = 0; ti < tileList.length; ti++) tileList[ti].nw = tileList[ti].ng = false; }
    for (let k = 0; k < pairs.length; k++) {
      const p = pairs[k];
      let on = !(sh && low) && pairOn && p.A.lod >= 2 && p.B.lod >= 2 && !p.A.cull && !p.B.cull;
      if (on && fr) on = inView(fr, p.A) && inView(fr, p.B);
      // אחד מהם מוסתר — רק השני, לבד. ובלי קשר להסתרה כששניהם ברשת המאוחדת: הזוג מצויר רק בצל ובהשתקפות
      const shW = p.A.nw && p.B.nw, shG = p.A.ng && p.B.ng;
      const onW = on && (shW || !(p.A.ow || p.B.ow)), onG = on && (shG || !(p.A.og || p.B.og));
      show0(p.wm, !shW); show0(p.gm, !shG);
      const lv = p.A.lod === 3 && p.B.lod === 3 ? 3 : 2;
      if (lv !== p.lv) {
        if (p.wm) { const r = lv === 3 ? p.r3 : p.r2; p.wm.geometry.setDrawRange(r[0], r[1]); }
        if (p.gm) { const r = lv === 3 ? p.g3 : p.g2; p.gm.geometry.setDrawRange(r[0], r[1]); }
      }
      p.lv = lv; p.near = on;
      if (onW === p.onW && onG === p.onG) continue;
      p.onW = onW; p.onG = onG; p.on = onW || onG;
      if (p.wm) p.wm.visible = onW;
      if (p.gm) p.gm.visible = onG;
    }
    for (let ti = 0; ti < tileList.length; ti++) {
      const t = tileList[ti], p = t.pair && t.pair.on ? t.pair : null;
      // זוג שפוצל כי אחד מהם מוסתר: השני נשאר ברמה של הזוג (אחרת חלקים דקים רחוקים היו נעלמים וחוזרים כשהשכן מוסתר)
      const dl = t.pair && t.pair.near && t.pair.lv === 2 && t.lod === 3 ? 2 : t.lod;
      if (dl !== t.dl) setTileRange(t, dl);
      const vw = !t.cull && !(low && t.nw) && !(p && p.onW && p.wm), vg = !t.cull && !(low && t.ng) && !(p && p.onG && p.gm);
      show0(t.wm, !t.ow && !t.nw); show0(t.pm, !t.ow); show0(t.gm, !t.og && !t.ng);
      if (t.wm && t.wm.visible !== vw) t.wm.visible = vw;
      if (t.gm && t.gm.visible !== vg) t.gm.visible = vg;
    }
    syncPrez();
  }
  // הסתרה (occlusion): דרך שכבה 0 (layers) ולא visible — האריח ממשיך להטיל צל (הביטים של שכבות הצל לא משתנים)
  // REFL_LAYER נדלק בפעם הראשונה ונשאר: מצלמת ההשתקפות ממשיכה לראות אותו, ורק אותה זה משנה
  function show0(m, on) { if (m && !!(m.layers.mask & 1) !== on) { if (on) m.layers.enable(0); else { m.layers.disable(0); m.layers.enable(REFL_LAYER); } } }
  // שכבת הפרטים (occlusion): התאים של קירות האריחים שמתחתיה, מורחבים (מרפסות וכרכובים בולטים עד ~2 מ' מהקיר)
  const horizon = { cam: null, seen: null };
  const detOn = [];
  function detCells(t) {
    if (t.dc) return t.dc;
    const B = t.detail.geometry.boundingBox, out = [];
    if (!B || t.open) return null;
    for (const w of tileList) {
      if (!w.wc) continue;
      const c = w.wc.c;
      for (let i = 0; i < c.length; i += 5) {
        const x0 = Math.max(c[i] - 3, B.min.x), x1 = Math.min(c[i + 1] + 3, B.max.x), z0 = Math.max(c[i + 2] - 3, B.min.z), z1 = Math.min(c[i + 3] + 3, B.max.z);
        if (x0 < x1 && z0 < z1) out.push(x0, x1, z0, z1, Math.min(B.max.y, c[i + 4] + 3));
      }
    }
    return (t.dc = cellSet(Float32Array.from(out)));
  }
  const _frm = new THREE.Matrix4(), _fr = new THREE.Frustum(), _fs = new THREE.Sphere();
  function camFrustum(camObj) {
    _frm.multiplyMatrices(camObj.projectionMatrix, camObj.matrixWorldInverse);
    _fr.setFromProjectionMatrix(_frm, THREE.WebGLCoordinateSystem, !!(camObj.reversedDepth ?? camObj._reversedDepth));
    return _fr;
  }
  // האריח (הכדור של הקירות או של הקרקע) בחרוט של הציור הזה (כמו הבדיקה של three, עם 2 מ' מרווח)
  function inView(fr, t) { return sphIn(fr, t.wm && t.wm.geometry.boundingSphere, 0) || sphIn(fr, t.gm && t.gm.geometry.boundingSphere, 0); }
  function sphIn(fr, sp, more) {
    if (!sp) return false;
    _fs.copy(sp);
    _fs.radius += 2 + more;
    return fr.intersectsSphere(_fs);
  }

  // שכבת הפרטים: נבנית לתאים קרובים (בבדיקה — הכול בבת אחת), מוסתרת ברחוקים. סבב 4: ב-low תאים של 250 מ' (היו
  // אריחים של 500 מ' במרחק בציר הגדול — ארבעה אריחים של פרטים, ~110k משולשים בעיר העתיקה), מרחק אוקלידי למלבן
  // focus — מקום שהמצלמה עומדת לקפוץ אליו (השוט הבא של סרט): הפרטים סביבו נבנים מראש, ומוצגים כשהיא שם
  let focus = null;
  // בונה מנה מהתא (עד התקציב); התא מוצג רק כשהוא שלם
  function buildDetail(t, t0, budgetMs) {
    if (performance.now() - t0 > budgetMs) return;
    // r2-perf1: התא נבנה במנות — עבודה אחר עבודה עד התקציב, וממשיך בפריים הבא מאותה עבודה (t.pg / t.pj).
    // קודם כל התא נבנה בבת אחת: 5–10 מ"ש בפריים אחד (התקציב נבדק רק לפני התחלת תא). אותן עבודות, באותו סדר,
    // לתוך אותו Geo — אותה גאומטריה; התא מוצג רק כשהוא שלם. (בבדיקה — תקציב בלי גבול: הכול בפריים אחד, כמו קודם)
    let g = t.pg;
    if (!g) { g = t.pg = new Geo(); t.pj = 0; }
    let ran = false;
    while (t.pj < t.jobs.length) {
      const fn = t.jobs[t.pj++];
      ran = true;
      try { fn(g); } catch (e) { /* פרט פגום */ }
      if (performance.now() - t0 > budgetMs) break;
    }
    if (t.pj < t.jobs.length) return;
    // הרשת עצמה (g.build — עד ~4 מ"ש לתא צפוף ב-low, עד ~16 ב-medium): אם הפריים הזה כבר עבד על התא — בפריים
    // הבא; r3-perf3: והבנייה עצמה בשלבים (Geo.buildSteps) עד התקציב, וממשיכה בפריים הבא
    if (ran && performance.now() - t0 > budgetMs * 0.5) return;
    let built = null;
    if (g.count) {
      if (!t.pb) t.pb = g.buildSteps();
      let r = t.pb.next();
      while (!r.done && performance.now() - t0 <= budgetMs) r = t.pb.next();
      if (!r.done) return;
      built = r.value; t.pb = null;
    }
    t.pg = null; t.pj = 0;
    if (g.count) {
      const m = new THREE.Mesh(built, mats.facade);
      m.name = 'city-detail-' + t.size + '-' + t.key;
      m.matrixAutoUpdate = false;
      m.castShadow = false; m.receiveShadow = true;
      m.userData.tcShadowSet = true; // פרטים קטנים: בלי הטלת צל (חיסכון)
      root.add(m);
      t.detail = m;
      if (surface) surface.detail(t.size + '-' + t.key, g, t.cx, t.cz, t.size / 2);
    } else t.detail = { visible: false, dummy: true };
  }
  // r5-cpu: בנסיעה התא נבנה 40 מ' לפני שהוא נכנס לטווח (מוצג באותו מרחק כמו קודם), ולכן מספיקה מנה קטנה יותר בכל פריים
  const AHEAD = 40;
  function updateDetail(cam, budgetMs) {
    const pre = budgetMs < 5 ? AHEAD : 0; let ahead = null;
    const t0 = performance.now();
    const dl = dlists[dsize];
    // r5-fly: מכלי טיס — המרחק באלכסון, ובירידה או ברחיפה הרחוב שמתחת ולפנים נבנה מראש (מגובה 130 מ'); חולפים מהר מעל הגגות — לא מתחילים לבנות
    const fly = FV.on, h2 = FV.alt * FV.alt, skim = fly && FV.fast && FV.alt > 40, prep = fly && !skim && FV.alt < 130 && (FV.vs < -0.5 || FV.speed < 15);
    if (fly && budgetMs < 100) budgetMs = Math.min(budgetMs, FV.fast ? 1.2 : 2);
    for (let di = 0; di < dl.length; di++) {
      const t = dl[di];
      if (!t.jobs.length && !t.detail) continue;
      const ex = Math.max(0, Math.abs(cam.x - t.cx) - t.size / 2), ez = Math.max(0, Math.abs(cam.z - t.cz) - t.size / 2);
      const d = Math.sqrt(ex * ex + ez * ez + h2);
      let dn = d;
      if (prep) { const fx = Math.max(0, Math.abs(FV.tx - t.cx) - t.size / 2), fz = Math.max(0, Math.abs(FV.tz - t.cz) - t.size / 2); dn = Math.min(d, Math.sqrt(fx * fx + fz * fz) + 20); }
      if (focus) { const fx = Math.max(0, Math.abs(focus.x - t.cx) - t.size / 2), fz = Math.max(0, Math.abs(focus.z - t.cz) - t.size / 2); dn = Math.min(d, Math.sqrt(fx * fx + fz * fz)); }
      const want = dn < detailDist + pre && (!skim || !!t.pg);
      // תא שבנייתו התחילה והתרחקנו ממנו מאוד — מוותרים על החלק שנבנה (ייבנה מחדש, אותה תוצאה)
      if (!want && t.pg && dn > detailDist * 1.6 + t.size) { t.pg = null; t.pj = 0; t.pb = null; }
      if (want && !t.detail && t.jobs.length) {
        if (dn < detailDist) buildDetail(t, t0, budgetMs); else if (!ahead) ahead = t;
      }
      if (t.detail && !t.detail.dummy) {
        t.detail.visible = d < detailDist * (pre && !t.shown ? 1 : 1.15); t.shown = t.detail.visible;
        if (detOn.indexOf(t) < 0) detOn.push(t);
        // שחרור (סבב 3): תא שהתרחקנו ממנו הרבה — הגיאומטריה יוצאת מזיכרון ה-GPU ותיבנה מחדש כשנחזור
        // (הפרטים דטרמיניסטיים — אותה תוצאה). בלי זה, בנסיעה ארוכה כל העיר נבנית בפירוט מלא ונשארת.
        if (dn > detailDist * 1.6 + t.size) {
          root.remove(t.detail);
          t.detail.geometry.dispose();
          t.detail = null; t.dc = null;
          detOn.splice(detOn.indexOf(t), 1);
          stats.detailFreed = (stats.detailFreed || 0) + 1;
        }
      }
    }
    if (ahead) buildDetail(ahead, t0, budgetMs);
  }

  // סבב 3: גם רדיוס התפאורה הקרובה (עמודי תאורה, רמזורים, ספסלים) — ב-low חצי
  const NEAR_K = { high: 1, medium: 0.8, low: 0.5 };
  // שלוליות האור של הפנסים (lamps.js): [פנסים לכל היותר בתא, מרחק דעיכה מהמצלמה (0 = בלי)]
  // ‏low (סבב 6, מילוי פיקסלים בלילה): 3 פנסים לתא, עד 200 מ' (היה 4 / 300)
  const LAMP_Q = { high: [6, 0], medium: [6, 700], low: [3, 150] };
  function setQuality(q) {
    // r4-fast2x: ב-high המרחקים לפי הרזולוציה שהסצנה מצוירת בה (render.lodK)
    let k = 1; try { const R = ctx.api('render'); if (R.lodK && R.quality() === q) k = R.lodK(); } catch { k = 1; }
    detailDist = (DETAIL[q] || DETAIL.high) * k;
    setDetailSize(DCELL[q] || DCELL.high);
    farDist = (FAR[q] || FAR.high) * k;
    midDist = (MID[q] || MID.high) * k;
    far2Dist = (FAR2[q] || FAR2.high) * k;
    setShadowMode(q === 'low');
    U.uIntDist.value = INT_DIST[q] || INT_DIST.high;
    prezAlways = true; // מדידה אמיתית (pc2, ‏Intel UHD): בלי המעבר המקדים ברחוב ‏+9–11 מ"ש — תמיד פועל, בכל רמה
    // ב-low בלי רעש הטיח/האספלט (vnoise/fbm2 — כמעט בלי הבדל בצילום, 0.1–0.8% פיקסלים); השאר — אחרי מדידה על HD 620.
    // אחרי setCheap (בדיקה, ?diag, ‎?citycheap) — לא נוגעים
    if (!cheapManual) U.uCheap.value.x = q === 'low' ? 1 : 0;
    if (props && props.setNearK) props.setNearK((NEAR_K[q] || 1) * (k < 1 ? 0.85 : 1));
    const lq = LAMP_Q[q] || LAMP_Q.high;
    if (props && props.setLampQuality) props.setLampQuality(lq[0], lq[1]);
  }

  let left = null, leftSave = null;
  // (r6-bikes) אופניים שנלקחו מהמתקן: מתמלא שוב כשהשחקן רחוק
  function stepRacks(V) {
    const P = ctx.api('player');
    const q = P && ((P.positionInto && P.positionInto(pkPos)) || (P.position && P.position()));
    if (!q) return;
    if (!left) { // (r8-bikes) מה שלקחו ועזבו נשאר בעולם, והמקום שלו ריק (street/left.js)
      left = createLeft(ctx, (kind, x, z) => (kind === 'bike' ? props.bikeRacks.spot(x, z) : props.parked ? props.parked.spot(x, z) : null));
      props.bikeRacks.setLeft(left); if (props.parked) props.parked.setLeft(left);
      if (leftSave) { left.load(leftSave); leftSave = null; }
    }
    left.step(q);
    props.bikeRacks.step(V, q, P.lastVehicle ? P.lastVehicle() : null);
  }

  // (r4-gfx-streets) מכוניות חונות (street/parked.js): מתחלפות ברכב אמיתי לפני פגיעה או כשעומדים לידן, ומתמלאות לפי השעה
  const pkArg = { V: null, vlist: null, pos: null, foot: false, hour: 12 }, pkPos = {};
  function stepParked(V, list) {
    if (!props || !props.parked) return;
    const P = ctx.api('player');
    if (!P || !P.position) return;
    pkArg.V = V; pkArg.vlist = list; pkArg.hour = ctx.clock.tod; pkArg.day = ctx.clock.day;
    pkArg.pos = (P.positionInto && P.positionInto(pkPos)) || P.position();
    pkArg.foot = P.mode ? P.mode() === 'foot' : false;
    props.parked.step(pkArg);
  }

  // (r4-gfx-streets) פנסי הרכב של השחקן על הכביש — בשיידר הקרקע (בכל רמת איכות, בלי אור חי): מיקום, כיוון ועוצמה
  const headRec = { on: 0 };
  function headlights(night) {
    const h = U.uHead.value;
    let on = 0;
    if (night > 0.004) {
      const P = ctx.api('player'), id = P && P.vehicle ? P.vehicle() : null;
      const v = id != null && id !== false ? ctx.api('vehicles').get(id && id.id != null ? id.id : id) : null;
      if (v && !v.destroyed && v.kind !== 'boat' && v.lights !== false) {
        const s = Math.sin(v.heading), c = Math.cos(v.heading), L = (v.len || 4.4) * 0.5;
        h.set(v.x + s * L, v.z - c * L, v.y || 0, 1); U.uHeadDir.value.set(s, -c, 0, 0); on = 1;
      }
    }
    if (!on) h.w = 0;
    headRec.on = on;
  }

  return {
    id: 'city',
    needs: ['world'],
    async init(c) {
      ctx = c;
      const t0 = performance.now();
      world = ctx.api('world').data();
      const ok = world && world.roads && Array.isArray(world.roads.edges) && world.roads.edges.length && Array.isArray(world.roads.nodes);
      if (!ok) {
        // בלי עולם — הגיבוי (רשת קבועה)
        fb = createFallback();
        await fb.init(c);
        return;
      }
      graph = world.roads;
      { const f = ctx.params && ctx.params.get ? ctx.params.get('citylod') : null; if (f === '0' || f === '1' || f === '2' || f === '3') forceLod = Number(f); }
      { const f = ctx.params && ctx.params.get ? ctx.params.get('cityprez') : null; if (f === '0') { prezMode = 'off'; prezOn = false; } else if (f === '1') prezMode = 'on'; }
      { const f = ctx.params && ctx.params.get ? ctx.params.get('citycheap') : null; if (f) { const l = f.split(','); api.setCheap({ noise: l.includes('noise'), env: l.includes('env'), interior: l.includes('interior'), lamps: l.includes('lamps') }); } }
      districts = districtBoxes(world.districts);
      hFn = (ctx.status('world') === 'ok' && ctx.api('world').heightFn && ctx.api('world').heightFn()) || null;
      mats = makeMaterials(true);
      if (!U.uGoodsTex.value) early('city.goods', goodsTexSteps(await cached('city.goods')));
      const keep = (t) => { if (t && ctx.api('render').keepTexture) ctx.api('render').keepTexture(t); };
      keep(U.uGndTex.value); // 8 ו-10 מ"ב — אחרי ההעלאה לא נחוצים בזיכרון
      startPacker();
      const T = [performance.now()];
      const mark = () => T.push(performance.now());
      await breathe();
      const ready = await fillWhile(takePrebuilt('city.roads')); // הכבישים נבנו ב-Worker (roads_job.js), או null — נבנים כאן, באותו קוד
      net = ready ? relinkNet(ready.net, world) : await sliced(prepareRoadsSteps(world, { H, district: districtAt, deckY: makeDeckFn(world, H) }));
      mark();
      indexRoads();
      if (!U.uGoodsTex.value) U.uGoodsTex.value = await takeEarly('city.goods');
      keep(U.uGoodsTex.value);
      const roadDist = (x, z) => { const b = nearestSeg(x, z, 60); return b ? { dist: Math.max(0, b.d - b.seg.hw), x: b.x, z: b.z } : null; };
      const dealer = await import('./rooms/dealer_exterior.js').catch((e) => { ctx.warn('סוכנות הרכב לא נטענה: ' + (e && e.message)); return null; }); // קובץ משלו (הגודל של city)
      const shuls = await import('./rooms/shuls_exterior.js').catch((e) => { ctx.warn('בתי הכנסת בשכונות לא נטענו: ' + (e && e.message)); return null; }); // r8-shuls — קובץ משלו
      const aquarium = await import('./rooms/aquarium_exterior.js').catch((e) => { ctx.warn('האקווריום לא נטען: ' + (e && e.message)); return null; }); // r8-reef
      const depots = await import('./depots/exterior.js').catch((e) => { ctx.warn('החניונים לא נטענו: ' + (e && e.message)); return null; }); // r9-depots — קובץ משלו
      const env = {
        H, geo, district: districtAt, roadDist,
        detail: addDetail, detailDirty, lateTiles, root,
        addCollider, addColliderTris, railEnds: [], // קצוות פתוחים של מעקות (bridges.js, gores)
        deckAt: (x, z) => api.heightOnRoad(x, z), // (r7-roads) גובה סיפון הגשר בנקודה — geo.js → standY
        // יש כאן מבנה שאינו בניין (קופסת התנגשות; לבניינים — המצולע שלהם) בגובה הקרקע ברדיוס r — להצבת ריהוט הרחוב (street/furniture.js)
        solidAt: (x, z, r = 0) => { const l = boxGrid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); if (!l) return false; for (const b of l) if (typeof b.id !== 'number' && x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) { const g = H(x, z); if ((b.y0 == null || b.y0 < g + 2.6) && (b.y1 == null || b.y1 > g + 0.2)) return true; } return false; },
        addDeck: addDeckSeg, // סיפון שאפשר ללכת/לנהוג עליו (r3-cablecar: רציפי התחנות והחניה) — כמו קטע גשר
        addSign: (s) => { s.brand = brands.brandForBuilding({ ...s, id: s.bid, brand: s.brand }); signs.push(s); },
        emit: (type, p) => ctx.emit(type, p),
        marks: ctx.engine ? ctx.engine.marks : null, // ?test&budget — מקטעי זמן (core/main.js)
        signs,
        brandForBillboard: brands.brandForBillboard,
        makeBillboardAtlas: brands.makeBillboardAtlas,
        makeSignAtlas: brands.makeSignAtlas,
        renderer: () => ctx.api('render').renderer(), quality: ctx.api('render').quality(),
        textTexture: brands.textTexture,
        brands,
        vehicleSize: (type) => { const V = ctx.api('vehicles'); return V.spec ? V.spec(type) : null; },
        vehiclePos: (vid) => { const v = ctx.api('vehicles').get(vid); return v ? { x: v.x, z: v.z } : null; },
        mats, net, dealer, shuls, aquarium, depots,
        poi: (id) => (world.poi || []).find((p) => p.id === id) || null,
        extra: [],
        primes: [], // אטלסים שעולים לכרטיס ברצועות בסוף הבנייה (airport)
        spots: [],
      };
      brands.setShopWorld(world); // שלט אמיתי לכל חנות: מיפוי קבוע בניין → מותג (shops.js), לפני הבניינים
      // (r4-load) הבנייה בחתיכות (shared/slice.js) — מסך הטעינה זז בין השלבים; אותו סדר ואותה תוצאה
      await breathe();
      // הלוגואים מתחילים להיטען ולהיצייר (ב-Worker) כבר עכשיו, במקביל לבנייה; השלטים עצמם — בסוף (paintSigns)
      const logosP = brands.loadFiles(['city_0.js', 'city_1.js', 'city_2.js', 'city_3.js', 'city_4.js', 'city_5.js', 'street.js'])
        .then(() => sliced(brands.wantLogos(new Set([...brands.shopMap().values()].map((r) => r.brand)), new Set(((world.props && world.props.billboards) || []).map(brands.brandForBillboard)))));
      logosP.catch(() => {});
      if (ctx.engine && ctx.engine.fresh) import('./airport/signs.js').then((m) => m.earlyAirportLogos()).catch(() => {});
      env.trees = (world.props && world.props.trees) || [];
      // מזחים: מעקה הגדה לא חוסם את הכניסה אליהם (roads.js)
      env.piers = piersOf(world);
      env.world = world; // מקומות החניה: תחנות האוטובוס (roads.js: parkBays)
      const { signalHeads } = ready || await sliced(buildRoadsSteps(net, env));
      if (ready) {
        for (const g of ready.geos) tileOf(g.x, g.z)[g.layer] = Geo.of(g);
        for (const b of ready.boxes) addCollider(b, null);
        for (const d of ready.decks) addDeckSeg(d);
        ready.geos = ready.boxes = ready.decks = null;
      }
      stats.street = buildStreetMarks(world, net, env); // (r4-gfx-streets) גומות עצים והנמכות במעברי חצייה
      mark();
      await breathe();
      await sliced(buildBridgesSteps(net, env));
      await breathe();
      env.rail = buildRail(world, env);
      await breathe();
      mark();
      await sliced(buildBuildingsSteps(world, env));
      await breathe();
      mark();
      lm = await sliced(buildLandmarksSteps(world, env));
      await breathe();
      lm = await sliced((await import('./airport/index.js')).withAirportSteps(lm, { world, env, ctx })); // שדה התעופה החי (סבב 3)
      if (terminalSave && lm?.airport?.terminal?.load) lm.airport.terminal.load(terminalSave);
      await breathe();
      lm = (await import('./brands/index.js')).withBrands(lm, { world, env, ctx }); // המותגים: ספורט, שלטים, עטיפות (סבב 4)
      await breathe();
      lm = (await import('./skytower/index.js')).withSkytower(lm, { world, env, ctx }); // מגדל הרקיע ואגם המזרקות (r3-skytower)
      await breathe();
      try { (await import('./mall/index.js')).withMall(lm, { world, env, ctx }); if (mallSave && lm.mall) lm.mall.load(mallSave); } catch (e) { ctx.warn('הקניון מבפנים לא נבנה: ' + (e && e.message)); } // הקניון מבפנים (גרסה 2)
      try { (await import('./inside/index.js')).withInside(lm, { env, ctx, shops: () => ctx.api('city').shops() }); if (insideSave) lm.inside.load(insideSave); } catch (e) { ctx.warn('פנים העסקים: ' + (e && e.message)); } // סבב 4 — r4-gfx-inside1
      await breathe();
      try { (await import('./rooms/index.js')).withRooms(lm, { world, env, ctx }); if (roomsSave && lm.rooms) lm.rooms.load(roomsSave); } catch (e) { ctx.warn('החדרים (פנים המבנים) לא נבנו: ' + (e && e.message)); } // r4-inside-kit
      await breathe();
      try { (await import('./rooms/highdeck.js')).withHighDecks(lm, { world, env, ctx }); } catch (e) { ctx.warn('המרפסות הגבוהות לא נבנו: ' + (e && e.message)); } // גג המלון, מרפסת המגדלור, גשר התאומים
      try { if (lm.rooms) (await import('./keeper/stub.js')).withKeeper(lm, { world, env, ctx }); } catch (e) { ctx.warn('שומר האור לא נרשם: ' + (e && e.message)); } // r9-keeper: חדר בריחה במגדלור
      try { (await import('./homes/index.js')).withHomes(lm, { env, ctx }); if (homesSave && lm.homes) lm.homes.load(homesSave); } catch (e) { ctx.warn('הבתים למכירה לא נבנו: ' + (e && e.message)); } // r9-homes
      await breathe();
      lm = (await import('./cablecar/index.js')).withCablecar(lm, { world, env, ctx }); // הרכבל מההר לעיר (r3-cablecar)
      await breathe();
      try { lm = (await import('./funpark/index.js')).withFunpark(lm, { world, env, ctx }); if (lm.funpark) await lm.funpark.build(); if (parkSave && lm.funpark) lm.funpark.load(parkSave); } catch (e) { ctx.warn('הפארק לא נבנה: ' + (e && e.message)); } // פארק הטיילת (r8-park)
      await breathe();
      try { (await import('../boats/pier_build.js')).buildPier({ env, ctx }); } catch (e) { ctx.warn('המזח של חנות הסירות: ' + (e && e.message)); } // r5-boats
      try { (await import('./ferrypier.js')).buildFerryPiers({ env }); } catch (e) { ctx.warn('מסופי המעבורת: ' + (e && e.message)); } // r5-port
      await breathe();
      try { lm = (await import('./cruisequay.js')).withCruiseQuay(lm, { world, env, ctx }); } catch (e) { ctx.warn('מסוף הנוסעים: ' + (e && e.message)); } // r6-cruise
      await breathe();
      lm = (await import('./synagogue/index.js')).withSynagogue(lm, { world, env, ctx }); // בית הכנסת הגדול (r4-synagogue)
      await breathe();
      try { lm = (await import('./bigbridges/index.js')).withBigBridges(lm, { world, env, ctx }); } catch (e) { ctx.warn('הגשרים הגדולים לא נבנו: ' + (e && e.message)); } // גשר המיתרים וגשר המגדלים (r4-bridges)
      await breathe();
      lm = (await import('./clocktower/index.js')).withClocktower(lm, { world, env, ctx }); // מגדל השעון בכיכר (r4-fortress)
      await breathe();
      lm = (await import('./fortress/index.js')).withFortress(lm, { world, env, ctx }); // מבצר הצוק מעל הרכבל (r4-fortress)
      try { if (lm.rooms && lm.fortress) (await import('./fortsecret/stub.js')).withFortSecret(lm, { world, env, ctx }); } catch (e) { ctx.warn('סוד המבצר לא נרשם: ' + (e && e.message)); } // r9-escape-hard: חדר בריחה במבצר
      try { civicDoors = (await import('./rooms/entrance_civic.js')).buildCivicEntrances({ world, env, ctx }); if (lm && lm.group) lm.group.add(civicDoors.group); } catch (e) { ctx.warn('הכניסות של המבנים הציבוריים: ' + (e && e.message)); } // r4-inside-civic
      await breathe();
      try { lm = (await import('./island/index.js')).withIsland(lm, { world, env, ctx }); } catch (e) { ctx.warn('אי הדקל לא נבנה: ' + (e && e.message)); } // אי הדקל והגשר האדום (r4-island)
      mark();
      await breathe();
      await sliced(buildAreasSteps(world, env));
      await sliced(buildBlocksSteps(world, env));
      await breathe();
      lm = (await import('./parks/index.js')).withParks(lm, { world, env, ctx }); // הפארקים: שבילים, אגמים, גני שעשועים, טיילת הנהר (r4-gfx-nature)
      await breathe();
      try { lm = (await import('./hospital/index.js')).withHospital(lm, { world, env, ctx }); } catch (e) { ctx.warn('בית החולים, האנשים בחוץ: ' + (e && e.message)); } // r9-hospital
      try { lm = await (await import('./north/index.js')).withNorth(lm, { world, env, ctx }); } catch (e) { ctx.warn('הצפון לא נבנה: ' + (e && e.message)); } // האגם, המצפה, הכפר והראלי (r8-north)
      await breathe();
      lm = await (await import('../fishing/places/index.js')).withFishingPlaces(lm, { world, env, ctx }); // בריכת הדיג, מזח הדיג, עמדות ומתלי רשתות (r5-fish-look)
      mark();
      await breathe();
      SEE = seeThrough(ctx); SEE.init(); // רואים את הפנים מבחוץ ואת הרחוב מבפנים: החומר בסצנה לפני הקומפילציה שמאחורי מסך הטעינה
      env.kinds = await takePrebuilt('city.kinds'); // הדגמים של התפאורה — נבנו ב-Worker מתחילת הטעינה (street/kinds_job.js); null — נבנים כאן
      if (env.kinds) for (const t of Object.keys(env.kinds.yard)) CAR_RAW.set(t, env.kinds.yard[t]);
      props = buildProps(world, net, signalHeads, env, mats);
      if (env.pull) { keep(env.pull.tex); if (env.pull.deep) keep(env.pull.deep.tex); } // טבלת החפצים: 43 מ"ב, אחרי ההעלאה לא נחוצה בזיכרון
      env.kinds = null;
      try { rockslide = createRockslide(rockslideEnv(env)); } catch (e) { ctx.warn('המפולת בגבעות לא נבנתה: ' + (e && e.message)); }
      { const f = ctx.params && ctx.params.get ? ctx.params.get('rockslide') : null; if (f === '1' || f === '0') rsForce = f === '1'; }
      mark();
      try { // הצמחייה לא גדלה על שום ריצוף, מדרכה או רחבת כניסה (r4-gfx-nature)
        const WA = ctx.api('world');
        if (WA && WA.addPaving) { for (const t of tiles.values()) { WA.addPaving(t.base, false, K.GRASS); WA.addPaving(t.ground, false, K.GRASS); WA.addPaving(t.walls, true, K.GRASS); } WA.paveDone(); }
      } catch (e) { ctx.warn('הריצוף לא סומן לצמחייה: ' + (e && e.message)); }
      mark();
      await breathe();
      const tilesP = packTiles(); // ברקע (Worker) — prewarm מחכה
      tilesP.catch(() => {});
      makeShadowMesh();
      mark();
      await breathe();
      buildBVH();
      await breathe();
      mark();
      buildGraph();
      mark();
      stats.stages = T.slice(1).map((t, i) => Math.round(t - T[i]));
      root.add(props.group);
      for (const m of env.extra) root.add(m);
      if (lm && lm.group) root.add(lm.group);
      ctx.api('render').add(root);
      statics = createStaticCull({ root, occ, defer: ctx.defer && !(ctx.sync ?? ctx.test) ? (fn) => ctx.defer(fn, { key: 'city-static', maxWaitMs: 300 }) : null });
      const R = ctx.api('render');
      try { installHook(); } catch (e) { hooked = false; }
      R.registerMaterial(mats.ground, { wet: true, kind: 'road' });
      R.registerMaterial(mats.facade, { kind: 'building' });
      if (props.material) R.registerMaterial(props.material, { kind: 'building' }); // רשת התפאורה הקרובה (pull.js)
      ctx.on('core:system-fallback', reAdd);
      // הכרטיס אותחל, או ש-render עבר לגיבוי (renderer חדש): הגיליון עולה מחדש, והקנבס שלו כבר שוחרר
      const signsBack = () => { if (props && props.signBoard) props.signBoard.restore(); };
      ctx.on('render:context-lost', signsBack);
      ctx.on('core:system-fallback', (e) => { if (!e || !e.id || e.id === 'render') signsBack(); });
      // הרמה בפועל — של render (ההגדרה יכולה להיות 'auto'); render:quality מגיע בכל שינוי
      const rq = () => { const q = ctx.api('render').quality(); return DETAIL[q] ? q : ctx.settings.get('quality'); };
      ctx.on('settings:changed', (e) => { if (e && e.key === 'quality') setQuality(rq()); });
      // רכב שלך, ורכב שנלקח מהתנועה — גם הוא נשאר איפה שעזבו אותו (לא באמצע משימה, ולא ניידת)
      ctx.on('vehicle:driver', (e) => { if (!left || !e || e.driver !== 'player') return; if (ctx.api('economy').ownedId && ctx.api('economy').ownedId(e.vid)) { left.add(e.vid); return; } if (e.prev !== 'ai') return; const M = ctx.api('missions'), g = ctx.api('vehicles').get(e.vid); if (g && !/^police/.test(g.type) && !(M && M.active && M.active())) left.add(e.vid); });
      ctx.on('render:quality', (e) => { if (e && e.level) setQuality(e.level); });
      // r4-stall-gc: הדגימות לאורך הכבישים משמשות רק בבנייה (city, ובסוף הטעינה גם גרף הולכי הרגל) — ~320 אלף צמתים בערימה
      ctx.on('core:ready', () => { hFn = null; if (net && net.E) for (const q of net.E) { q.samples = null; q.draw = null; } });
      setQuality(rq());
      await groundReady(); // (r4-gfx-streets) מרקמי הקרקע — נצבעו ב-Worker במקביל לבנייה
      stats.initMs = Math.round(performance.now() - t0);
      buildP = tilesP.then(() => ctx.log(`נבנו ${buildingIds.size} בניינים (${nBoxes} קופסאות), ${net.E.length} קשתות, ${tiles.size} אריחים, ${stats.tris} משולשים ב-${stats.initMs} מ"ש (שלבים: ${stats.stages.join('/')})`));
      ctx.emit('city:ready', { buildings: api.buildingCount(), edges: net.E.length });
      // המותגים: כשהלוגואים והפוסטרים מוכנים (Worker) — השלטים מצוירים, תא אחרי תא, ועולים לכרטיס ברצועות (prewarm מחכה)
      brandsP = logosP.catch((e) => ctx.warn('המותגים לא נטענו', e && e.message))
        .then(() => brands.logosSettled())
        .then(async () => {
          if (lm && lm.onBrands) { lm.onBrands(); await breathe(); }
          await sliced(props.paintSigns(), 20);
          const gl = ctx.api('render').renderer();
          for (const tex of [props.signTex(), ...env.primes]) if (gl && tex) await sliced(textureSteps(gl, tex, { rows: 128 }), 20);
          brands.releaseLogos();
          if (props.signBoard) props.signBoard.release(gl);
          if (props.artCell != null) { artNear = (await import('./brands/art.js')).createArt({ brands, board: props.signBoard, atlas: props.signAtlas, cell: props.artCell, ctx }); await artNear.prewarm(); } // לוגואים עשירים, לפי הסביבה
          // r4-stall-gc: כל התאים סופיים והגיליון בכרטיס — הקנבס משתחרר
        }).catch((e) => ctx.warn('השלטים לא צוירו', e && e.message));
      // (r3-skytower) סמלי הקבוצות לא נטענים — האצטדיון הוחלף בהיכל התערוכות
    },
    // מסך הטעינה (core/systems.prewarmAll): קבצי המותגים, ולוגואי שדה התעופה כשמתחילים ליד הטרמינל — נטענים, מצוירים
    // ועולים לכרטיס כאן, ולא בדקה הראשונה של המשחק (דוח GPU: התקיעות בעלייה — רק מהלוגואים). לכל היותר PREWARM_MS.
    async prewarm() {
      if (fb) return null;
      const t0 = performance.now();
      if (statics) statics.prime(); // static_cull.js
      const jobs = [];
      // כל האריחים לכרטיס כבר עכשיו (קודם: 2–4 מ"ב באמצע נסיעה, בפעם הראשונה שרואים אריח), ואז המערכים יוצאים מהזיכרון
      // לפני מסך הפתיחה — רק מה שליד השחקן (NEAR_UP); השאר אחריו, רשת בכל כמה פריימים: בתפריט מהר, ובמשחק לאט (uploadRest)
      const upload = async () => {
        const gl = ctx.api('render').renderer(); if (!gl || (ctx.sync ?? ctx.test)) return;
        let p = null; try { p = ctx.api('player').position(); } catch { /* */ }
        const far = [], d = (t) => Math.max(0, Math.abs(p.x - t.cx) - t.hx, Math.abs(p.z - t.cz) - t.hz);
        for (const t of tileList) {
          if (p && Number.isFinite(p.x) && d(t) > NEAR_UP) { far.push(t); continue; }
          for (const m of t.meshes) { uploadGeometry(gl, m.geometry); await breathe(); }
        }
        if (lm && lm.funpark) lm.funpark.stash(); // מבני הפארק: למחסן, עד שמתקרבים
        if (far.length) uploadRest(gl, far.sort((a, b) => d(a) - d(b)).flatMap((t) => t.meshes));
      };
      if (buildP) await buildP.then(upload); // האריחים — בלי תקרת זמן: בלעדיהם אין עיר (כשל כאן מגיע ליומן, systems.prewarmAll)
      if (lm && lm.insidePrewarm) lm.insidePrewarm();
      if (brandsP) jobs.push(brandsP.catch(() => null));
      try { const a = lm && lm.airport && lm.airport.preloadIfNear ? lm.airport.preloadIfNear() : null; if (a) jobs.push(Promise.resolve(a).catch(() => null)); } catch { /* מתעלמים */ }
      let timer = null;
      const capped = await Promise.race([Promise.all(jobs).then(() => false), new Promise((r) => { timer = setTimeout(() => r(true), PREWARM_MS); })]);
      clearTimeout(timer);
      return { ms: Math.round(performance.now() - t0), jobs: jobs.length, capped };
    },
    update(dt) {
      if (fb) return;
      tick++;
      props.step(dt); GRID.step(dt);
      if (artNear) artNear.step(dt);
      if (surface && tick % 6 === 0) {
        const P = ctx.api('player'), q = P && P.position && P.position();
        if (q && Number.isFinite(q.x)) surface.follow(q.x, q.z);
      }
      if (rockslide && (tick % 30 === 0 || tick < 3)) rockslide.set(rockslideWanted());
      if (lm && lm.step) lm.step(dt);
      if (tick % 2 === 0) {
        // listInto — לתוך מערך שמור (בלי הקצאה); בגיבוי של vehicles בלי listInto — list
        const V = ctx.api('vehicles');
        const list = typeof V.listInto === 'function' ? V.listInto(vlist) : V.list();
        if (Array.isArray(list) && list.length) props.hits(list);
        stepParked(V, Array.isArray(list) ? list : []);
        if (props.bikeRacks && tick % 30 === 0) stepRacks(V);
      }
    },
    frame() {
      if (fb) return;
      const tod = Math.round(ctx.clock.tod * 240) / 240; // כמו האור של render (lightAt): הצבעים לא נשלחים מחדש בכל פריים
      // עוצמת הלילה: העקומה לפי השעה, מתואמת עם render.isNight() (השמש מתחת לאופק)
      let night = nightAt(tod);
      const isN = ctx.api('render').isNight();
      if (isN === true) night = Math.max(night, 0.6);
      else if (isN === false) night = Math.min(night, 0.4);
      U.uNight.value = night;
      U.uLit.value = litAt(tod);
      skyAt(tod, U.uSkyTop.value, U.uSkyHor.value);
      U.uTime.value = ctx.clock.t;
      const r = ctx.api('render');
      const sd = r.sunDirection();
      if (sd) U.uSun.value.set(sd.x, sd.y, sd.z);
      U.uSunCol.value.set(tod > 16.5 && tod < 19.5 ? 0xffb46b : 0xfff4e5);
      if (r.skyTint) r.skyTint(U.uSkyTop.value, U.uSkyHor.value, U.uSunCol.value); // r4-gfx-light: אותם שמיים כמו בתמונה (גם במזג אוויר)
      const w = r.wetness();
      U.uWet.value = Number.isFinite(w) ? w : 0;
      headlights(night);
      const env = r.envMap();
      if (env) { U.uFakeEnv.value = 0.45; const sc = r.scene(); // r4: הבניינים ב-Lambert — אור השמיים המפוזר מחושב בשיידר. המקדם כויל בצילומים מול החומר הקודם: יום מלא ×1.22, שמש נמוכה ×0.6, לילה ×1
        const sy = Math.max(0, Math.min(1, U.uSun.value.y / 0.5)), dayK = 0.6 + 0.62 * sy * sy * (3 - 2 * sy);
        U.uAmb.value = (sc && sc.environmentIntensity != null ? sc.environmentIntensity : 0.5) * (night + (1 - night) * dayK);
      }
      const cam = r.camera();
      const cp = cam ? cam.position : { x: 2000, z: 2000 };
      const M = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (main.js)
      let tm = M ? performance.now() : 0;
      const tb = performance.now();
      updateDetail(cp, (ctx.sync ?? ctx.test) ? 1e9 : ctx.engine && ctx.engine.prep ? 14 : 1.5); // prep — מאחורי מסך של קפיצה (ui/warp.js); r2-perf1: מנה לפריים (היה תא שלם בבת אחת); r5-cpu: ‏1.5 מ"ש (היה 2.5), כי מתחילים מוקדם יותר
      if (ctx.engine) ctx.engine.busyMs = (ctx.engine.busyMs || 0) + performance.now() - tb;
      if (M) { const t = performance.now(); M.add('city.detail', t - tm); tm = t; }
      if (sd) sunDir.set(sd.x, sd.y, sd.z);
      // רמות הפירוט, הזוגות והצל הקרוב — לפי המצלמה של הציור עצמו (beforeRender); בלי ה-hook — כאן (פריים אחד באיחור)
      if (!hooked) beforeRender(cam);
      trApi = ctx.api('traffic');
      props.armMode(ctx.status('traffic') === 'ok');
      props.frame(night, cp, sigOf);
      if (M) { const t = performance.now(); M.add('city.props', t - tm); tm = t; }
      if (SEE && cam) { if (cam.layers.mask === 1) SEE.frame(cp.x, cp.z); else SEE.frameIn(); }
      if (civicDoors && cp) civicDoors.see(cp.x, cp.z, lm && lm.rooms && lm.rooms.doorOpen ? (id) => lm.rooms.doorOpen(id, 'main') : null);
      if (lm && lm.frame) {
        // אלומת המגדלור — רק אחרי ההדלקה בסוף הסיפור (m30.s3 / lighthouse_on), לא בכל לילה מתחילת המשחק (m28.08 "לא עכשיו")
        if (!(Math.abs(ctx.clock.t - lhT) < (lhOn === 'flicker' ? 0.1 : 1))) { lhT = ctx.clock.t; lhOn = lighthouseLit(); }
        if (ESC.gold !== lhGold) { lhGold = ESC.gold; if (lm.lightTint) lm.lightTint(lhGold ? 0xffb01e : 0xfff4c2); }
        lm.frame(night, ctx.clock.t, cp, lhOn === 'flicker' ? Math.sin(ctx.clock.t * 23) + Math.sin(ctx.clock.t * 7.3) > 0.3 : lhOn);
        if (M) M.add('city.landmarks', performance.now() - tm);
      }
    },
    save: () => ({ ...(lm && lm.cablecar && lm.cablecar.cableTicket() ? { cable: lm.cablecar.cableTicket() } : {}), ...(left ? { left: left.save() } : leftSave ? { left: leftSave } : {}), ...(props ? { broken: props.save() } : {}), ...(lm?.airport?.terminal?.save ? { terminal: lm.airport.terminal.save() } : terminalSave ? { terminal: terminalSave } : {}), ...(lm && lm.mall ? { mall: lm.mall.save() } : {}), ...(lm && lm.funpark ? { funpark: lm.funpark.save() } : parkSave ? { funpark: parkSave } : {}), ...(lm && lm.homes ? { homes: lm.homes.save() } : homesSave ? { homes: homesSave } : {}), ...(lm && lm.rooms ? { rooms: lm.rooms.save() } : roomsSave ? { rooms: roomsSave } : {}), ...(lm && lm.inside ? { inside: lm.inside.save() } : insideSave ? { inside: insideSave } : {}) }),
    load(slice) { if (lm && lm.cablecar) lm.cablecar.restoreTicket(slice && slice.cable); if (lm && lm.funpark) lm.funpark.load(slice && slice.funpark); else parkSave = (slice && slice.funpark) || null; { const l = (slice && slice.left) || []; if (left) left.load(l); else leftSave = l; } if (props && slice && slice.broken) props.restore(slice.broken); if (lm?.airport?.terminal?.load) lm.airport.terminal.load(slice && slice.terminal); else terminalSave = (slice && slice.terminal) || null; if (lm && lm.mall) lm.mall.load((slice && slice.mall) || { bag: [] }); else mallSave = (slice && slice.mall) || null; /* שמירה בלי תיק — בלי הקניות של המשחק הקודם */ if (lm && lm.homes) lm.homes.load((slice && slice.homes) || null); else homesSave = (slice && slice.homes) || null; if (lm && lm.rooms) lm.rooms.load((slice && slice.rooms) || {}); else roomsSave = (slice && slice.rooms) || null; if (lm && lm.inside) lm.inside.load((slice && slice.inside) || { bag: [] }); else insideSave = (slice && slice.inside) || null; },
    snapshot() {
      if (fb) return { ...fb.snapshot(), mode: 'fallback-grid' };
      const c = props.count();
      let det = 0;
      for (const t of dsets[dsize].values()) if (t.detail && !t.detail.dummy) det++;
      let far = 0;
      for (const t of tiles.values()) if (t.lod >= 2) far++;
      return { buildings: api.buildingCount(), edges: net.E.length, tiles: tiles.size, sheets: sheets && { w: sheets.w.stats(), g: sheets.g.stats() }, occl: occ ? { ...occ.stats(), hidden: tileList.reduce((n, t) => n + (t.ow ? 1 : 0) + (t.og ? 1 : 0), 0) } : null, detailTiles: det, farTiles: far, lodHook: hooked, shadowTris: shadow.on ? shadow.n : -1, tris: stats.tris, layers: stats.layer, detailTris: (() => { let n = 0; for (const t of dsets[dsize].values()) if (t.detail && t.detail.geometry) n += t.detail.geometry.attributes.position.count / 3; return Math.round(n); })(), initMs: stats.initMs, lamps: c.lamps, signals: c.signals, billboards: c.billboards, signs: c.signs, broken: c.broken, landmarks: lm ? [...lm.done].join(',') : '', night: Math.round(U.uNight.value * 100) / 100, rockslide: rockslide ? rockslide.on() : null };
    },
    dispose() {
      if (fb) { fb.dispose(); return; }
      ctx && ctx.api('render').remove(root);
      if (packer) { packer.terminate(); packer = null; surface = null; }
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}

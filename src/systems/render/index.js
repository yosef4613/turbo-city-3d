// ציור ואווירה (render) — המערכת המלאה. החוזה: PLAN.md סעיף 12.2; התאורה והפלטה: סעיף 15.
// WebGLRenderer (three r187) · שמיים פיזיקליים (Sky + לילה, ירח, כוכבים — sky.js) · שמש וירח לפי השעון (sun.js) ·
// תאורה לפי השעה (15.2) · צללים מדורגים רכים (CSM — shadows.js) · ערפל עומק עם פיזור לכיוון השמש (atmo.js) ·
// מים: ים, מפרץ ונהר (Gerstner, פרנל, קצף — water.js) · מזג אוויר, גשם, ברקים, כביש רטוב (weather.js) ·
// מפת סביבה (PMREM) מהשמיים · postprocessing: MSAA, bloom, ACES, ויגנט (post.js) · שלוש רמות איכות · אובדן הקשר WebGL.
// איכות אוטומטית (ההגדרה quality='auto', ברירת המחדל): מתחילה בבינונית, עולה/יורדת לפי הקצב, עם רזולוציה דינמית (autoq.js).
// יציבות (סבב 3): pixelRatio מוגבל (1.25 / 1 / 1), קומפילציה מראש של כל השיידרים בטעינה (prewarm), ואובדן הקשר:
// preventDefault, שכבת הודעה, שחזור מלא (שיידרים, מאגרים, צללים, postfx, מפת סביבה) — ואם השחזור לא מגיע — כפתור טעינה מחדש.
import { flightView as FV } from '../../shared/flight_view.js';
import { installMatrices } from '../../shared/matrices.js';
import { createKeep } from './keep.js';
import * as THREE from 'three';
import { lightingAt, smooth, lerp } from './sun.js';
import { installAtmosphere, uninstallAtmosphere, ATMO } from './atmo.js';
import { createSky, applySky } from './sky.js';
import { installTone, uninstallTone, toneConst } from './tone.js';
import { createWater, expectNormal, primeNormal, primeMask, maskReady } from './water.js';
import { takePrebuilt } from '../../core/prebuild.js';
import { SEASON_U, seasonAt, setLook, forceSeason, smooth as sstep, hillsAt, snowAt, dayHash, LOOK, SEASON_NAME, SEASON_DAYS } from '../../shared/season.js'; // r8-seasons
import { createWeatherState, createRain, createLightning, rainbowTarget, BOLT_T, KINDS } from './weather.js';
import { createShadows } from './shadows.js';
import { createContact } from './contact.js';
import { createPost } from './post.js';
import { createPipe, pipeSupported } from './pipe.js';
import { createEnvBake } from './envbake.js';
import { createAutoQuality, AQ } from './autoq.js';
import { createVariants } from './variants.js';
import { createGpuProbe } from './gpuprobe.js';
import { uploadGeometry } from '../../core/interior_loader.js';
import { uploadLate } from '../../core/late_textures.js';
import { warmTreeBake } from '../world/vegetation.js';
import { precompile, waitPrograms, warmDraw, drawables, submitOnly, DRAW_LATE } from './precompile.js';
import { buildName } from '../../core/blackbox.js';
import { createPipeGuard } from './pipeguard.js';
import { createSeen } from './seen.js';
import { heightAt, isWater, SEA_LEVEL } from '../../shared/terrain.js';

const QUALITIES = ['high', 'medium', 'low'];
const AUTO_MIN_ROWS = 540;
// pixelRatio מרבי לפי רמה (מסך 4K / הגדלה של Windows — לא מציירים פי 2 פיקסלים): high 1.25, medium/low — 1
const PIXEL_RATIO = { high: 1.25, medium: 1, low: 1 };
// r4-fast2x: הסצנה ב-high מצוירת בחלק מהקנבס, וההגדלה החדה (pipe.js) משלימה
// כמה מהקנבס מצויר באמת. כרטיס משולב (הבעלים: קנבס 1920×1080): מתחיל ב-62% (‏1190×670, במקום 1536×864 שהדפדפן מתח) — בצילומים
// חד לפחות כמו קודם; יעד ~40 fps. כרטיס חזק: מתחיל ב-85% ועולה ל-100% אם הוא עומד ב-60 fps.
// (r7-fast) היעד של כרטיס חלש 22 מ"ש ולא 25: בלי זה מה שנחסך בציור חוזר לרזולוציה ולא לתמונות בשנייה
const INNER = { weak: { start: 0.62, min: 0.5, max: 0.8, targetMs: 22 }, strong: { start: 0.85, min: 0.6, max: 1, targetMs: 17.5 } };
const HIGH_LOD_K = (ctx, weak) => { const v = Number(ctx && ctx.params.get('lodk')); return v > 0 ? v : weak ? 0.68 : 0.85; };
const LOST_WAIT_MS = 7000; // אחרי זה — מציעים טעינה מחדש
// כרטיס מסך משולב חלש (Intel HD/UHD 6xx וכדומה — אצל הבעלים HD 620: ‏6–11 fps ב-high): האוטומטית מתחילה ב-low
// וברזולוציה 80%, ויכולה לרדת עד 60%. ‏Iris Xe / Radeon משולב — מתחילים בבינונית (כמו כולם).
export const WEAK_GPU = /Intel.*\b(U?HD) Graphics|Intel\(R\) (U?HD)\b|Intel.*\bGMA\b|Mali|Adreno|PowerVR|Mesa Intel.*\b(U?HD|HSW|BDW|SKL|KBL|CFL)\b/i;
const RAIN_COUNT = { high: 6500, medium: 4500, low: 3400 };
const SPLASH_COUNT = { high: 520, medium: 420, low: 340 };
const OVERCAST = new THREE.Color(0x94a3b2);
const WET_DARK = 0.6;
const INTERIOR_EXPOSURE = 0.38;
const WET_ROUGH = 0.2; // היה 0.15: הברק של הירח על אספלט חלק כזה — כתם לבן שרוף (הירח גם נחלש בעננים וברטיבות)
const CAM_FAR = 12000; // העומק המלא (medium/high): העיר עד האופק
// טווח ראייה (סבב 4, רק ב-low): R — האובייקטים מתמזגים בצבע האופק מ-start·R עד R (atmo.js), ו-camera.far = R:
// ה-frustum culling של three מוריד אריחים רחוקים שלמים (פחות קריאות ציור ומשולשים). R לפי גובה המצלמה מעל פני הים
// (או מעל הקרקע כשהיא מתחת לים — נהר, ים): ברחוב near; מגבעה / גשר גבוה עולה בהדרגה עד far (בגובה h1).
// עולה מהר (tauUp), יורד לאט ורק מעבר להיסטרזיס (hyst) — לא "נושם" בעליות וירידות קטנות. ‏?view=0 — כבוי.
// למה 1000 מ' ברחוב: בלי occlusion culling, מגובה הרחוב רוב האריחים שבין 1 ל-3 ק"מ מוסתרים בבניינים הקרובים אבל
// מצוירים (ליד הטרמינל, מבט אל העיר מעבר לשדה: 254 → 110 קריאות; בצילומים מהרחוב — אין הבדל נראה). לגובה —
// הנוף נפתח (תצפית בגבעות ~3 ק"מ: כל העיר נראית).
export const VIEW = { near: 1000, far: 3200, fly: 2200, sky: 1950, h0: 25, h1: 250, start: 0.7, tauUp: 0.8, tauDown: 2.5, hyst: 120, jump: 60 };

// סדר הציור של האטומים (r6-gpu, ‏HD 620 — fill-rate): three ממיין לפי renderOrder ואז לפי מזהה החומר, כך שהשמיים
// (renderOrder ‎-1000) והמים (‎-10) צוירו ראשונים על כל המסך, והקרקע (חומר ותיק — מזהה נמוך) לפני הבניינים: כל פיקסל
// של קרקע/מים/שמיים שמוסתר אחר כך בבניין או ברכב — הוצלל לחינם (ב-SwiftShader: ~15% מהפריים במרכז העסקים).
// כאן: "מחלקה" לכל רשת — קודם המסתירים הקרובים (רכבים, דמויות), אחר כך המוצקים (קירות, תפאורה), הצמחייה (alpha-test),
// המשטחים השטוחים (שטח, כבישים, בסיסים, סימונים), המים, והשמיים אחרונים (העומק שלהם על far — sky.js). רשת אטומה שלא
// כותבת עומק — אחרי השמיים (אחרת השמיים היו מכסים אותה). בתוך מחלקה — כמו three: renderOrder, חומר (פחות החלפות
// תוכנית), ואז מלפנים לאחור. ‏?ro=0 — הסדר הישן.
export const DRAW = { pre: 0, near: 1, solid: 2, veg: 4, flat: 6, water: 8, sky: 9, late: 10 }; // flat + 1 — השטח
const NEAR_OWNERS = /^(veh|car|vehicle|player|yosef|npc|police|traffic|mission|home)/i;
const VEG_RE = /veg|tree|shrub|reed|grass|palm/i;
const FLAT_RE = /ground|terrain|base|marks|road|apron|runway|taxi|areas|pier|beach|sand/i;
const WATER_D = [15, 40, 90, 180, 350], WATER_CS = [-0.5, 0, 0.5].flatMap((a) => [Math.cos(a), Math.sin(a)]);
export function drawClassOf(o, m, sky, water) {
  if (o.userData && o.userData.tcFirst) return DRAW.pre - 1; // הפנים של בית שעומד בתוך העיר: מסתיר כמעט הכול, והעיר מאחורי הקירות נדחית בבדיקת העומק
  if (o === sky) return DRAW.sky;
  if (o === water) return DRAW.water;
  if (m && m.depthWrite === false) return DRAW.late;
  let top = o;
  while (top.parent && !top.parent.isScene) top = top.parent;
  const tn = top.name || '';
  const n = (o.name || '') + ' ' + ((m && m.name) || '');
  // r4-fast2x: העומק המקדים של הקירות — ראשון
  if (/^city/i.test(tn) && /city-prez/.test(n)) return DRAW.pre;
  if (NEAR_OWNERS.test(tn)) return DRAW.near;
  // השטח — אחרון במשטחים: הקרקע שמתחת לכבישים, לבסיסים ולמדרכות (city) נדחית בבדיקת העומק (הכבישים מעליה)
  if (/^world/i.test(tn)) return VEG_RE.test(n) ? DRAW.veg : /terrain|world-ground/i.test(n) ? DRAW.flat + 1 : FLAT_RE.test(n) ? DRAW.flat : DRAW.solid;
  if (/^render:water|^tc-water/i.test(tn)) return DRAW.water;
  // r8-light: הצללית הרחוקה של אי הדקל חבויה מתחת לאי המפורט — אחרי הקרקע שלו (קודם צבעה מסך וחצי ליד המלון, ונשארו ממנה 390 פיקסלים)
  if (/^city/i.test(tn) && /city-island-far/.test(n)) return DRAW.flat + 1;
  if (/^city/i.test(tn) && /city-(ground|base|marks)|apron|runway|taxiway|road/i.test(n)) return DRAW.flat;
  return DRAW.solid;
}

// העלות המוערכת של ה-GPU לפריים (r6-gpu; ‏R.stats().gpu, ‏snapshot().gpuCost — ל-?diag): מודל גס של כרטיס משולב
// (Intel HD 620 ב-ANGLE/D3D11). אין כאן מדידה אמיתית — המקדמים מהערכה (משחקים ב-720p על HD 620 ≈ 20–30 מ"ש), והיחסים
// בין הרכיבים מ-tests/perf/gpu/fill.mjs (ספירת פרגמנטים מוצללים ב-stencil):
//   · fill — פיקסלי הקנבס × overdraw (פרגמנטים שעוברים את בדיקת העומק לכל פיקסל: ~1.8 בסדר הציור החדש, ~2.9 בישן) ×
//     FILL_MS למיליון פרגמנטים (שיידרים של PBR + צל + ערפל) × ‏MSAA
//   · post — כל מעבר מסך מלא (טון/ויגנט/חידוד, bloom) × POST_MS למיליון פיקסלים
//   · צל — טקסלים של מפת הצל (כשהיא מצוירת בפריים) × SHADOW_MS למיליון; משולשים × TRI_MS; קריאות × CALL_MS
export const GPU_COST = { FILL_MS: 10, POST_MS: 1.5, SHADOW_MS: 1.2, TRI_MS: 1.5, CALL_MS: 0.03, OD_SORTED: 1.8, OD_OLD: 2.9 };
export function estimateGpu({ px, msaa = 0, sorted = true, postPasses = 1, bloomLevels = 0, shadowPx = 0, tris = 0, calls = 0 }) {
  const C = GPU_COST;
  const od = sorted ? C.OD_SORTED : C.OD_OLD;
  const fill = (px * od / 1e6) * C.FILL_MS * (msaa > 1 ? 1 + 0.25 * (msaa - 1) : 1);
  // bloom (mipmap blur): הורדה והעלאה בכל רמה — ~⅔ מסך × 2
  const postPx = px * postPasses + (bloomLevels ? px * 1.33 : 0);
  const post = (postPx / 1e6) * C.POST_MS;
  const shadow = (shadowPx / 1e6) * C.SHADOW_MS;
  const geo = (tris / 1e6) * C.TRI_MS + calls * C.CALL_MS;
  const r1 = (v) => Math.round(v * 10) / 10;
  return { px, od, postPx: Math.round(postPx), shadowPx, fillMs: r1(fill), postMs: r1(post), shadowMs: r1(shadow), geoMs: r1(geo), estMs: r1(fill + post + shadow + geo) };
}

// (r7-fast) משתנה flat מקבל את הערך של הקודקוד האחרון במשולש, ול-D3D11 אין את זה: הדפדפן מריץ שם שיידר גאומטריה על כל משולש של החומר
// (הולכי רגל, חנויות, הבית), ומהדר אותו בציור הראשון. עם הקודקוד הראשון אין בו צורך. אצלנו הערך זהה בכל קודקודי המשולש. ‏?prov=0 — כמו קודם
function provoke(gl) {
  if (/[?&]prov=0\b/.test(location.search)) return;
  const e = gl.getExtension('WEBGL_provoking_vertex');
  if (e) e.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL);
}

export default function createRender() {
  let ctx = null;
  let renderer = null, scene = null, camera = null;
  let hemi = null, sky = null, envScene = null, water = null, rain = null, shadows = null, post = null, variants = null, contact = null;
  let envBake = null, cubeRT = null, cubeCam = null, envTarget = null;
  let wx = null;
  let quality = 'high';
  let auto = null; // בקר האיכות האוטומטית (null — איכות קבועה)
  let autoFrozen = false; // במצב בדיקה הבקר לא משנה כלום (דטרמיניזם), אלא אם ?aq
  let resScale = 1; // רזולוציה דינמית (רק באוטומטית)
  let lostCount = 0, lostAt = 0, restoredCount = 0;
  let lostTimer = 0;
  let overlay = null;
  let override = null;
  let envLate = DRAW_LATE, warming = false; // טעינה: מפת הסביבה והשמיים האפויים עוד לא צוירו (רק נשלחו לקומפילציה) · prewarm רץ
  const bakeLate = () => { if (envLate && renderer && !lost) { envLate = false; updateEnv(true); } };
  let skyStale = false; // היינו בפנים: קוביית השמיים לא התעדכנה
  let interior = 0; // טרמינל (city/airport/terminal): שכבת הפנים — המצלמה רואה רק אותה, ובלי מעבר הצל של העיר
  let under = null, inT = 0; // פנים מעל עולם חי: {world()} — ‏drawLive
  let lost = false;
  let autoWeather = false;
  let still = false;
  let soft = false; // GPU בתוכנה (SwiftShader / llvmpipe)
  let softScale = false;
  let lastEnvFrame = -999;
  let time = 0;
  let frames = 0;
  let flash = 0, rainbow = 0;
  const bolts = createLightning();
  let lastWet = -1;
  let envTod = -99, envOvercast = -1, envDirty = true;
  let camKey = '';
  let L = null; // ערכי האור של הפריים האחרון
  let curLight = { dir: { x: 0, y: 1, z: 0 }, int: 0, isSun: true };
  let statsCache = { calls: 0, triangles: 0 };
  // ?gpuprobe (gpuprobe.js): בדיקת GPU לפי רכיבים — הדגלים שהבדיקה מפעילה
  let seen = null; // האם רואים מים (seen.js)
  let probe = null, probeNoPost = false, probeNoShPass = false, probeScale = 1, probeRt16 = false;
  let sortActive = true;
  const wetMats = new Map();
  const listeners = [];
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), tmpC3 = new THREE.Color(), tmpC4 = new THREE.Color(), fogC = new THREE.Color(), lightC = new THREE.Color();
  const sunV = new THREE.Vector3(0, 1, 0);
  const shCam = new THREE.Vector3(1e9, 0, 0), shDirC = new THREE.Vector3(), shDirN = new THREE.Vector3();
  let indoor = false, shAge = 0; // בתוך בית שרואים ממנו את העיר בחלונות (setIndoor): מפת הצל של החוץ מתעדכנת כשהמבט זז, או פעם בשנייה
  const indoorStill = (dt) => { if (!indoor || !shOwn) return false; shAge += dt; camera.getWorldDirection(shDirN); return shAge < 1 && shDirN.dot(shDirC) > 0.985 && camera.position.distanceToSquared(shCam) < 4; };
  let shSkipped = false, shAuto = true, shOwn = true;
  let viewOn = true, viewR = 0, viewOv = null, viewNear = VIEW.near, viewMax = Infinity;
  const viewPrev = new THREE.Vector3(1e9, 0, 0);

  // סדר הציור (ראו DRAW למעלה): המחלקה נשמרת לכל רשת (WeakMap — בלי לגעת באובייקטים של מערכות אחרות)
  const drawCache = new WeakMap();
  function drawClass(item) {
    const o = item.object, m = item.material;
    let e = drawCache.get(o);
    if (!e || e.m !== m || e.dw !== m.depthWrite) {
      e = { m, dw: m.depthWrite, c: drawClassOf(o, m, sky && sky.mesh, water && water.mesh) };
      drawCache.set(o, e);
    }
    return e.c;
  }
  // המים: כשרואים ים/נהר (המצלמה מול מים) — לפני השטח, כך שקרקעית הים (שיידר הקרקע, יקר) נדחית בבדיקת העומק; בלי מים
  // בחזית — אחרי השטח: המישור של המים (שזורק פרגמנטים מעל היבשה) מוסתר כולו ביבשה ובקירות. בדיקה כל 15 פריימים:
  // 15 נקודות על הקרקע לפני המצלמה (15–350 מ', ‎±30°)
  let waterFirst = false;
  const waterFwd = new THREE.Vector3();
  function checkWater() {
    camera.getWorldDirection(waterFwd);
    const p = camera.position;
    let fx = waterFwd.x, fz = waterFwd.z;
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    let hits = 0;
    for (let i = 0; i < WATER_D.length; i++) for (let j = 0; j < WATER_CS.length; j += 2) {
      const d = WATER_D[i], c = WATER_CS[j], sn = WATER_CS[j + 1];
      if (isWater(p.x + (fx * c - fz * sn) * d, p.z + (fz * c + fx * sn) * d)) hits++;
    }
    waterFirst = hits > 0;
  }
  function opaqueSort(a, b) {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    let ca = drawClass(a), cb = drawClass(b);
    if (waterFirst) {
      // r4-low: המים אחרי הכבישים והבסיסים (ולא לפניהם) ולפני השטח — המישור של המים עובר מתחת לכל העיר, וכל פרגמנט
      // שלו מתחת לכביש, למדרכה ולרציף הריץ את תחילת השיידר ונזרק (discard); עכשיו בדיקת העומק פוסלת אותו. אותה תמונה.
      const wc = water.mesh.userData.first ? DRAW.veg + 1 : DRAW.flat + 0.5;
      if (ca === DRAW.water) ca = wc;
      if (cb === DRAW.water) cb = wc;
    }
    if (ca !== cb) return ca - cb;
    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    if (a.material.id !== b.material.id) return a.material.id - b.material.id;
    if (a.z !== b.z) return a.z - b.z;
    return a.id - b.id;
  }

  const viewFov = () => 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); // רוחב שדה הראייה, רדיאנים
  const absHours = () => (ctx.clock.day - 1) * 24 + ctx.clock.tod;
  const setLin = (color, rgb) => color.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);

  // ---------- התאורה לפי השעה ומזג האוויר ----------
  // ערכי האור לשעה — פעם אחת לכל tod (r6-flow מצא ~60 ק"ב לצעד: isNight()/sunDirection() נקראים עשרות פעמים בפריים
  // מ-vehicles/traffic/city/missions/ui, וכל קריאה בנתה את כל הטבלה מחדש)
  let memoTod = NaN, memoL = null;
  const sunDirOut = { x: 0, y: 1, z: 0 };
  function lightAt(tod) {
    // בצעדים של 15 שנ' משחק (השמש זזה ‎0.06°): קודם כל צבע וכיוון השתנו מעט בכל פריים, ונשלחו מחדש לכל תוכנית שיידר
    tod = Math.round(tod * 240) / 240;
    if (tod !== memoTod || !memoL) {
      memoTod = tod; memoL = lightingAt(tod);
      sunDirOut.x = memoL.sun.x; sunDirOut.y = memoL.sun.y; sunDirOut.z = memoL.sun.z;
    }
    return memoL;
  }
  const skyOpt = { time: 0, fog: fogC, overcast: tmpC, flash: 0, rainbow: 0 };
  const shDir = { x: 0, y: -1, z: 0 };
  const shadowDir = () => { shDir.x = -curLight.dir.x; shDir.y = -curLight.dir.y; shDir.z = -curLight.dir.z; return shDir; };

  // ---------- העונות (r8-seasons; הכללים והמדים: shared/season.js) ----------
  let seaKey = -1, seaDust = -1, seaHold = -1, sea = null, seaLast = null, flakeK = 0;
  const manual = () => absHours() < wx.S.manualUntil && !!wx.S.byMission; // משימה קבעה את מזג האוויר: בלי ערפל בוקר ובלי פתיתים במקום גשם
  function seasonNow() { return sea || (sea = seasonAt(ctx.clock.day, ctx.clock.tod)); }
  function seasonStep(force = false) {
    // כל 6 דקות משחק (6 שנ'): המעבר בין עונות נמשך חצי שעה אמיתית, והצעד לא נראה
    const k = Math.floor((ctx.clock.day * 24 + ctx.clock.tod) * 10);
    if (!force && k === seaKey && wx.S.holdK === seaHold && Math.abs(wx.S.dust - seaDust) < 0.004) return;
    seaKey = k; seaDust = wx.S.dust; seaHold = wx.S.holdK;
    sea = seasonAt(ctx.clock.day, ctx.clock.tod);
    setLook(sea.w, sstep(0.3, 0.95, sea.w[3]), wx.S.dust, wx.S.holdK);
  }
  let timedT = -99, timedV = false;
  function timedNow() {
    if (Math.abs(ctx.clock.t - timedT) < 1) return timedV;
    timedT = ctx.clock.t; timedV = false;
    try { const a = ctx.api('missions').active(); timedV = !!a && (a.timeLeft != null || /^(race|stunt|job):/.test(a.id || '')); } catch { /* גיבוי */ }
    return timedV;
  }
  function mistNow() {
    const M = ATMO.mist.value, tod = ctx.clock.tod;
    M.x = 0;
    if (interior || tod < 4 || tod > 9.6 || manual()) return;
    const k = wx.S.kind;
    if (k !== 'clear' && k !== 'cloudy') return;
    const w = seasonNow().w, day = dayHash(ctx.clock.day, 5); // לא בכל בוקר באותה עוצמה; בקיץ חלש
    M.x = 0.0125 * sstep(4, 5.4, tod) * (1 - sstep(7.6, 9.6, tod)) * (w[0] * 0.8 + w[1] * 0.4 + w[2] + w[3]) * (0.45 + 0.75 * day) * (1 - Math.min(1, wx.S.cur.rain * 2));
  }
  // המצלמה במושב הנהג ברכב עם שמשה — שם רואים טיפות ומגבים
  let glassK = 0, glassV = null, glassOk = false, glassLen = 4;
  function windshield(dt) {
    let on = false;
    if (!override && !interior) try {
      const P = ctx.api('player'), vid = P.cameraMode && P.cameraMode() === 'hood' && P.mode() === 'drive' ? P.vehicle() : null;
      if (vid != null) {
        if (vid !== glassV) { const V = ctx.api('vehicles'), v = V.get(vid), q = v && V.spec(v.type); glassV = vid; glassLen = (q && q.len) || 4; glassOk = !!q && V.windshield ? V.windshield(vid) : false; }
        if (glassOk) { // רק כשהמצלמה כבר בתוך התא: בזמן המעבר ממבט המרדף היא עוד מאחורי הרכב
          const v = ctx.api('vehicles').get(vid), c = camera.position, dy = v ? c.y - v.y : 9;
          on = !!v && (c.x - v.x) ** 2 + (c.z - v.z) ** 2 < (glassLen * 0.5 + (glassK > 0 ? 2 : -0.4)) ** 2 && dy > 0.2 && dy < 4.2;
        }
      }
    } catch { /* גיבוי */ }
    glassK = on ? Math.min(1, glassK + dt * 4) : 0;
    return glassK;
  }

  function applyLighting() {
    const tod = ctx.clock.tod;
    L = lightAt(tod);
    const W = wx.S.cur;
    const oc = W.overcast;
    const day = clamp01(L.sunInt / 3);
    const sun = L.sun, moon = L.moon;
    sunV.set(sun.x, sun.y, sun.z);

    // האור הכיווני (עם צללים): השמש ביום, הירח בלילה
    const sunInt = L.sunInt * W.light;
    // מתחת לעננים מלאים אין ירח; ועל כביש רטוב הברק שלו נשרף לכתם לבן — מוחלש גם שם (רטוב = האורות מובילים)
    const moonInt = L.moonInt * Math.pow(1 - oc, 1.5) * (1 - 0.55 * wx.S.wet);
    if (L.sunInt > 0.001) {
      setLin(lightC, L.sunColor);
      curLight.dir = sun; curLight.int = sunInt; curLight.isSun = true;
    } else {
      lightC.set(0xcfe3ff);
      curLight.dir = moon; curLight.int = moonInt; curLight.isSun = false;
    }
    // רסיסי אור שקיעה נבלעים בעננים: הצבע מתקרר
    if (oc > 0) lightC.lerp(tmpC.set(0xdde3ea), oc * 0.6);
    // גוון האור לפי העונה: קיץ חם, סתיו זהוב, חורף קריר ורך
    if (curLight.isSun) { const w = LOOK.w; lightC.r *= 1 + 0.03 * w[1] + 0.05 * w[2] - 0.05 * w[3]; lightC.g *= 1 - 0.01 * w[2] - 0.02 * w[3]; lightC.b *= 1 - 0.06 * w[1] - 0.12 * w[2] + 0.05 * w[3]; curLight.int *= 1 - 0.12 * w[3]; }

    // הערפל / האופק
    setLin(fogC, L.fog);
    const ocBright = (0.075 + 0.925 * Math.pow(day, 0.8)) * (1 - 0.25 * Math.min(1, W.rain)) * (1 - 0.3 * clamp01((oc - 0.8) / 0.12)); // סערה — כהה מגשם רגיל
    tmpC.copy(OVERCAST).multiplyScalar(ocBright);
    if (W.fog > 0.002) tmpC.lerp(tmpC2.set(0xc9cfd3).multiplyScalar(ocBright), 0.6);
    fogC.lerp(tmpC, Math.min(1, oc * 1.05));
    scene.fog.color.copy(fogC);
    // הבזק ברק: גם הערפל הרחוק מואר — אותו צבע שהשמיים מוסיפים באופק (sky.js); fogC עצמו לא משתנה (הוא נאפה לקובייה)
    if (flash > 0) { const k = flash * 0.125, F = scene.fog.color; F.r += 0.62 * k; F.g += 0.7 * k; F.b += k; }
    scene.fog.density = W.fog;

    // אור הסביבה
    setLin(hemi.color, L.hemiSky);
    setLin(hemi.groundColor, L.hemiGround);
    hemi.color.lerp(tmpC, oc * 0.7);
    hemi.intensity = L.hemiInt * (1 + oc * (0.7 + 0.35 * L.night)) + flash * 1.6; // בלילה — העננים מחזירים את אור העיר (במקום הירח)
    scene.environmentIntensity = L.envInt * (1 - oc * 0.25);

    // הערפל לכיוון השמש (aerial perspective)
    const d = curLight.isSun || L.sun.y > -0.2 ? sun : moon;
    ATMO.sunDir.value.x = d.x; ATMO.sunDir.value.y = d.y; ATMO.sunDir.value.z = d.z;
    setLin(tmpC2, L.fogSun);
    tmpC2.lerp(fogC, Math.min(1, oc * 1.2));
    ATMO.sunColor.value.r = tmpC2.r; ATMO.sunColor.value.g = tmpC2.g; ATMO.sunColor.value.b = tmpC2.b;
    ATMO.params.value.w = 0.7 * (1 - oc) * (L.sunInt > 0.001 || L.sun.y > -0.2 ? 1 : 0.2);
    ATMO.params.value.z = lerp(9, 4, L.warm);
    ATMO.night.value = L.night; SEASON_U.tcNight.value = L.night;

    // השמיים (sky.js — אותן עקומות)
    const U = sky.uniforms;
    skyOpt.time = time; skyOpt.flash = flash * 0.5; skyOpt.rainbow = rainbow;
    U.uBolt.value.copy(bolts.L.bolt);
    applySky(sky, L, W, skyOpt);
    // ההחזר מהקרקע במפת הסביבה: קרקע מוארת בשמש (אלבדו ~0.25) — אור חם על קירות בצל
    U.uGroundColor.value.set(0x9a8670).convertSRGBToLinear()
      .multiply(tmpC3.copy(lightC).multiplyScalar(sunInt * Math.max(0, sun.y) * 0.32 + 0.02).add(tmpC4.copy(hemi.color).multiplyScalar(hemi.intensity * 0.18)));

    // החשיפה וה-bloom
    // בפנים (שכבת פנים — קניון, טרמינל, מגדל, מוסך, בית): תאורה אפויה שלא תלויה בשעה — חשיפה קבועה
    renderer.toneMappingExposure = interior && !under ? INTERIOR_EXPOSURE : L.exposure; // under: העיר עצמה בחלונות — החשיפה של החוץ, והפנים מפצה (liveGain)
    if (post) post.setBloom(L.bloom * (0.9 + oc * 0.2) * (interior > 0 ? (under ? 0.4 : 0.22) : 1)); // בפנים (r4-inside-kit): כמעט בלי הילה — רצפה וקירות בהירים נשטפים בה

    // המים
    const WU = water.uniforms;
    WU.uLightDir.value.set(curLight.dir.x, curLight.dir.y, curLight.dir.z);
    WU.uLightCol.value.copy(lightC).multiplyScalar(curLight.int * (curLight.isSun ? 0.42 : 1.6));
    WU.uAmbient.value.copy(hemi.color).multiplyScalar(hemi.intensity * lerp(0.6, 0.26, L.night)); // בלילה — מים כהים שמחזירים שמיים ואורות, לא טורקיז זוהר
    setLin(WU.uSkyZenith.value, L.zenith);
    WU.uSkyZenith.value.lerp(tmpC, oc);
    WU.uSkyHorizon.value.copy(fogC);
    // אותם שמיים כמו sky.js: הקובייה האפויה ב-low, ובלעדיה — רצועות הצבע שלהם
    WU.uSkyCube.value = U.uSkyCube.value; WU.uSkyOn.value = U.uSkyCube.value ? 1 : 0;
    WU.uSkyMid.value.copy(U.uMid.value).lerp(tmpC, U.uOvercast.value);
    WU.uSkyGlow.value.copy(U.uGlowLow.value).multiplyScalar(U.uGlow.value);
    WU.uSkyHaze.value = U.uHaze.value;
    WU.uIrr.value.copy(lightC).multiplyScalar(curLight.int * Math.max(0, curLight.dir.y))
      .add(tmpC4.copy(hemi.color).multiplyScalar(hemi.intensity)).multiplyScalar(0.318)
      .add(tmpC4.copy(WU.uSkyMid.value).lerp(WU.uSkyZenith.value, 0.38).lerp(fogC, 0.2).multiplyScalar(scene.environmentIntensity)); // + מפת הסביבה — כמו הקרקע
    WU.uSwell.value = W.swell; WU.uSwellT.value = ctx.clock.t % 7; // SWELL.T — שעון הסימולציה, כמו waveAt
    WU.uWaveGain.value = W.wave;
    WU.uRain.value = Math.min(1, W.rain);
    WU.uSpecPow.value = curLight.isSun ? lerp(900, 300, oc) : lerp(1400, 0, oc); // ירח מאחורי עננים — בלי שביל
    WU.uWind.value.set(0.82, 0.38).multiplyScalar(0.6 + W.wind);
  }

  // ?rdbg=nosun,nohemi,nofog,noenv,nopost,nowater — לבדיקות ולכיול בלבד
  let dbg = new Set();
  function applyDebug() {
    if (dbg.has('nosun')) curLight.int = 0;
    if (dbg.has('nohemi')) hemi.intensity = 0;
    if (dbg.has('nofog')) scene.fog.density = 0;
    if (dbg.has('noenv')) scene.environmentIntensity = 0;
    if (dbg.has('nowater')) water.mesh.visible = false;
    if (dbg.has('nosky')) sky.mesh.visible = false;
  }

  // הנהג יושב בתוך הרכב — הצל שלו בתוך צל הרכב (shadows.js)
  let plApi = null;
  function driving() { try { if (!plApi) plApi = ctx.api('player'); return plApi.mode() === 'drive'; } catch { return false; } }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---------- טווח ראייה (low) ----------
  function viewTarget(p) {
    const g = heightAt(p.x, p.z);
    const h = p.y - (g < SEA_LEVEL ? g : SEA_LEVEL);
    const k = clamp01((h - VIEW.h0) / (VIEW.h1 - VIEW.h0));
    // ease-out: מתון ליד h0 (כביש מוגבה לא "נושם"), נפתח מהר למעלה (תצפית בגבעות ~194 מ' → ~3 ק"מ)
    // r5-fly: מכלי טיס — עד VIEW.fly (העיר שמעבר נמזגת לאובך; כל ק"מ נוסף הוא עוד ~20 אריחים)
    const F = FV.on ? VIEW.far + ((FV.sky ? VIEW.sky + (VIEW.fly - VIEW.sky) * clamp01((h - 250) / 200) : VIEW.fly) - VIEW.far) * FV.k : VIEW.far; // r9-sky: שדה הראייה שם רחב מזה של המסוק, אז הטווח קצר יותר, ומעל 450 מ' הוא מלא
    return Math.min(FV.on ? Infinity : viewMax, viewNear + Math.max(0, F - viewNear) * (1 - (1 - k) * (1 - k)));
  }
  function updateView(dt) {
    const V = ATMO.view.value;
    if (!viewOn || quality !== 'low') {
      viewR = 0;
      if (V.y) { V.x = 0; V.y = 0; }
      if (camera.far !== CAM_FAR) camera.far = CAM_FAR;
      return;
    }
    const p = camera.position;
    const t = viewTarget(p);
    // קפיצה (טלפורט, צילום, מצלמה מיוחדת) — מיד
    const jump = !viewR || override !== viewOv || p.distanceToSquared(viewPrev) > VIEW.jump * VIEW.jump;
    viewOv = override;
    viewPrev.copy(p);
    if (jump) viewR = t;
    else if (t > viewR) viewR += (t - viewR) * (1 - Math.exp(-dt / VIEW.tauUp));
    else if (t + VIEW.hyst < viewR) viewR += (t + VIEW.hyst - viewR) * (1 - Math.exp(-dt / VIEW.tauDown));
    V.x = viewR * VIEW.start; V.y = viewR;
    // camera.far ≥ R, בקפיצות של 50 מ' (לא מחשבים את ההטלה ואת שכבות הצל מחדש בכל פריים)
    if (viewR > camera.far || viewR < camera.far - 100) camera.far = Math.ceil(viewR / 50) * 50 + 50;
  }

  // ---------- העלות המוערכת (GPU_COST למעלה) ----------
  const sortedDraw = () => ctx.params.get('ro') !== '0';
  function gpuCost(shSkip) {
    const c = renderer.domElement;
    let postPasses = 0, bloomLevels = 0, msaa = 0;
    if (post && post.composer && !dbg.has('nopost')) {
      postPasses = post.fullPasses || 1;
      bloomLevels = post.bloom ? 1 : 0;
      msaa = post.msaa || 0;
    }
    const sq = shadows && shadows.level;
    const shadowPx = sq && curLight.int > 0.002 && !shSkip ? sq.size * sq.size * sq.cascades : 0;
    return estimateGpu({ px: c.width * c.height, msaa, sorted: sortedDraw(), postPasses, bloomLevels, shadowPx, tris: renderer.info.render.triangles, calls: renderer.info.render.calls });
  }

  // ---------- מפת הסביבה (PMREM מהשמיים) ----------
  function updateEnv(force) {
    if (!renderer || lost) return;
    const tod = ctx.clock.tod;
    let dt = Math.abs(tod - envTod); dt = Math.min(dt, 24 - dt);
    const oc = wx.S.cur.overcast;
    // קפיצת שעה / מזג אוויר (שינה, משימה, טעינה) — מיד: אחרת השמיים, ההשתקפויות והאור נשארים שנייה בשעה הקודמת
    // בתוך מבנה — גם קפיצה נפרסת על פני פריימים: השמיים לא על המסך, ו-48 קריאות ציור בפריים אחד הן תקיעה בלי סיבה
    const jump = !envTarget || (interior === 0 && (dt > 0.5 || Math.abs(oc - envOvercast) > 0.3));
    if (envBake.busy && !force && !jump) { envBake.step(); return; }
    // ב-low (סבב 4, m01): כל עדכון = קוביית שמיים + PMREM ‏(~48 קריאות ציור ומעברי טשטוש) — כל ~12 שנ' ולא כל ~5
    const lowQ = quality === 'low';
    if (!force && !envDirty && dt < (lowQ ? 0.2 : 0.14) && Math.abs(oc - envOvercast) < (lowQ ? 0.08 : 0.04)) return;
    // לא יותר מפעם ב-45 פריימים (כשהמחשב איטי השעה "קופצת" בין פריימים)
    if (!force && !envDirty && !jump && frames - lastEnvFrame < 45) return;
    lastEnvFrame = frames;
    envTod = tod; envOvercast = oc; envDirty = false;
    // r4-fast2x: בכפייה (טעינה, קפיצה בשעה, שחזור) — הכול מיד; במשחק — פרוס על ~15 פריימים (envbake.js). הקובייה של
    // השמיים הזולים מתחדשת ממילא פאה אחר פאה (sky.updateCache), ורק בכפייה — כולה מיד
    if (force || jump) {
      envTarget = envBake.full(cubeCam);
      if (sky.bakeAll) sky.bakeAll(renderer);
    } else envTarget = envBake.start(cubeCam);
    scene.environment = dbg.has('noenvmap') ? null : envTarget.texture; // noenvmap — למדידה בלבד (tests/perf/gpu)
  }

  // ---------- גשם ----------
  // הגובה לנתזים: כביש / גשר / רציף / קרקע (world.raycastGround); במים — אין נתזים (המים מציירים טבעות בעצמם)
  let lampsLinked = false, wApi = null;
  const ppos = { x: 0, y: 0, z: 0, heading: 0 };
  function splashY(x, z) {
    const y = wApi.raycastGround ? wApi.raycastGround(x, z) : wApi.heightAt(x, z);
    return !Number.isFinite(y) || (y < 0.6 && wApi.isWater(x, z)) ? null : y;
  }
  const rainOpt = { flake: 0, glass: 0 };
  function updateRain(dt) {
    const W = wx.S.cur, RU = rain.uniforms;
    rain.mesh.visible = W.rain > 0.02;
    if (!rain.mesh.visible) return;
    // המדים של פנסי הרחוב — של city (אותם אובייקטים: כל שינוי שם מגיע לכאן)
    if (!lampsLinked) {
      const C = ctx.api('city'), LU = C && C.lampUniforms ? C.lampUniforms() : null;
      if (LU) for (const k of ['uLampTex', 'uLampGrid', 'uLampCol', 'uLampSlots']) RU[k].value = LU[k].value;
      if (LU && LU.uLampTex.value) lampsLinked = LU;
    } else RU.uLampSlots.value = lampsLinked.uLampSlots.value;
    // פנסי הרכב של השחקן (בחושך)
    const P = ctx.api('player');
    RU.uHead.value.w = 0;
    if (L.night > 0.05 && P && P.vehicle && P.vehicle() != null && P.positionInto) {
      const p = P.positionInto(ppos), h = p.heading || 0;
      RU.uHeadDir.value.set(Math.sin(h), -Math.cos(h));
      RU.uHead.value.set(p.x + Math.sin(h) * 1.9, p.y + 0.7, p.z - Math.cos(h) * 1.9, L.night * 0.9);
    }
    RU.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    RU.uColor.value.copy(fogC).multiplyScalar(1.25).add(tmpC2.copy(hemi.color).multiplyScalar(hemi.intensity * lerp(0.12, 0.3, L.night)));
    wApi = ctx.api('world');
    const cp = camera.position, on = (interior === 0 || under) && wApi && wApi.heightAt;
    // בגבעות בחורף יורד שלג ולא גשם (לפי מקום המצלמה, בהדרגה)
    const hillFl = manual() ? 0 : sstep(0.15, 0.6, snowAt(cp.x, cp.y, cp.z)) * hillsAt(cp.x, cp.z);
    const wantFl = Math.max(W.flakes > 0.5 ? 1 : 0, hillFl);
    flakeK += (wantFl - flakeK) * Math.min(1, dt / 2.5); if (Math.abs(wantFl - flakeK) < 0.01 || still) flakeK = wantFl;
    rainOpt.flake = flakeK; rainOpt.glass = windshield(dt) * (1 - flakeK * 0.6);
    rain.update(dt, camera, Math.min(1.35, W.rain), W.wind, on ? splashY : null, on ? wApi.heightAt(cp.x, cp.z) : 0, rainOpt);
  }

  // ---------- כביש רטוב ----------
  function applyWet() {
    const w = wx.S.wet;
    if (Math.abs(w - lastWet) < 0.002 && lastWet >= 0) return;
    lastWet = w;
    for (const [m, o] of wetMats) {
      if (m.color && o.color) m.color.copy(o.color).multiplyScalar(lerp(1, WET_DARK, w));
      if ('roughness' in m && o.rough != null) m.roughness = lerp(o.rough, Math.min(o.rough, WET_ROUGH), w);
      if ('envMapIntensity' in m && o.env != null) m.envMapIntensity = lerp(o.env, Math.max(o.env, 1.4), w);
    }
  }

  // ---------- איכות ----------
  function applyQuality(level, emit, restored = false) {
    if (!QUALITIES.includes(level)) level = 'high';
    quality = level;
    if (!renderer) return;
    // GPU בתוכנה (בלי ?rq) — חצי רזולוציה: אחרת פריים לוקח שניות
    renderer.setPixelRatio(pixelRatioFor(level));
    resize();
    shadows.build(level, restored);
    if (variants) variants.scan(scene);
    shadows.scan(scene);
    buildPost(level, restored);
    water.setQuality(level, weak);
    // low: השמיים הזולים (אפייה לקובייה — sky.js); ‏?skycache=0 — המלאים
    if (sky.setCache) { const f = () => sky.setCache(renderer, skyCached(level), restored); if (envLate && renderer) submitOnly(renderer, f); else f(); }
    if (rain) { scene.remove(rain.mesh); if (!restored) rain.dispose(); }
    rain = createRain(RAIN_COUNT[level], SPLASH_COUNT[level]);
    lampsLinked = false;
    scene.add(rain.mesh);
    camKey = '';
    if (emit) { ctx.emit('render:quality', { level }); holdForPrograms(); }
  }
  // החלפת איכות באמצע המשחק (r4-stall-gc): כל החומרים מקבלים תוכנית חדשה (מספר שכבות הצל, טון בחומר או ב-postfx). קודם הן
  // קומפלו אחת אחת בתוך הפריים הבא — קיפאון של כל המשחק. עכשיו: מגישים את כולן יחד לקומפילציה ברקע, ועד שהן מוכנות לא מציירים
  // (שכבה "מחליפים איכות…"); הלולאה, הקלט והשמע ממשיכים. במצב בדיקה — מיד, כמו קודם.
  let hold = 0;
  // הגשה חלקית (prewarmPart): האורות של המשחק — הפנסים של השחקן והמסוק, ניידות (2) ואש. מערכת שמוסיפה אור קבוע לסצנה — לעדכן כאן
  const LIGHTS = { PointLight: 3, SpotLight: 2 }, PART_AFTER = new Set(['world', 'city', 'player']);
  let partP = null;
  // התוכניות האיטיות (core/slow_shaders.js) — מוגשות מיד אחרי ה-init, על רשתות דמה. לפניהן: מה שמצויר באמצע הטעינה (העלאת
  // גאומטריה, אטלס העצים) — קצר, וחייב להיות מוכן לפני שהתור מתמלא
  let slowG = null;
  async function submitSlow() {
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3)); // normal — חלק מהמפתח
    try { uploadGeometry(renderer, g); warmTreeBake(renderer); } catch (err) { ctx.warn('תוכניות ההעלאה', err && err.message); }
    slowG = new THREE.Group(); slowG.name = 'tc-slow'; slowG.add(...ctx.engine.slowMeshes(quality)); scene.add(slowG);
    const mine = new Set(slowG.children);
    applyLighting();
    camera.updateMatrixWorld();
    shadows.update(shadowDir(), lightC, curLight.int);
    try { await precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, submitOnly: true, part: { sent: new Set(), depth: new Set(), lights: partState.lights }, pick: (o) => mine.has(o) }); } finally { scene.remove(slowG); }
  }
  // אחרי שכל החומרים האמיתיים קיבלו את התוכניות — הדמה משתחררת
  function dropSlow() { if (!slowG) return; for (const m of slowG.children) { m.material.dispose(); m.geometry.dispose(); if (m.dispose) m.dispose(); } slowG = null; }
  const partState = {
    sent: new Set(), depth: new Set(),
    lights() {
      const n = { PointLight: LIGHTS.PointLight, SpotLight: LIGHTS.SpotLight }, out = [];
      scene.traverseVisible((o) => { if (o.isLight && n[o.type] > 0) n[o.type]--; });
      for (const k in n) for (; n[k] > 0; n[k]--) { const l = new THREE[k](0xffffff, 0); l.castShadow = false; out.push(l); }
      return out;
    },
  };
  let normalP = null, maskP = null, worldIn = false; // מפת הנורמלים של הגלים ומסכת המים, בדרך מה-Worker
  let early = null; // ההגשה המוקדמת (prewarmEarly)
  let live = false; // אחרי prewarm: המשחק רץ (רשת הביטחון של variants.js פעילה)
  // r5-cpu: במסך הטעינה מתקמפל רק מה שנראה בפריים הראשון. השאר (תפאורה של משימות, רכבל, רכבת, אפקטים של משטרה…) — ברקע אחרי
  // שמסך הפתיחה עלה, כמה בכל פריים. יוצאים לשחק לפני שנגמר — ממתינים לסוף מתחת לשכבה, ולכן אין שיידר חדש באמצע נסיעה.
  // בלי מסך פתיחה (‏?nomenu), במצב בדיקה, או בלי KHR_parallel_shader_compile — הכול במסך הטעינה, כמו קודם. ‏?split=0 — כבוי, ‏?split=1 — גם בלי התוסף (בדיקה: tests/review/split_check.mjs).
  let later = 0; // 0 — אין, 1 — מחכה למסך הפתיחה, 2 — רץ, 3 — נגמר
  let laterP = null, laterHold = false;
  const splitLoad = () => !(ctx.sync ?? ctx.test) && !ctx.params.has('nomenu') && ctx.params.get('split') === '1'; // כבוי כברירת מחדל: במחשב האמיתי הדחייה לא קיצרה את הזמן עד התפריט
  // רק מה שברור שאינו בפריים הראשון: מוסתר עכשיו, ושייך לאחד השורשים האלה. קודם נדחה כל מה שמוסתר — אבל את הנראות של חלק מהדברים
  // קובע הפריים עצמו (צמחייה קרובה, רמות פירוט), והתוכניות שלהם התקמפלו אחת אחרי השנייה תוך כדי הציור הראשון, לפני התפריט
  const LATER = /^(ch3-prewarm|ch4-warm|police-fx|lighthouse_beam|cablecar-|cable-bridge|train-|marina-|city-island-beam|airport-(lights|tower-glow|windsock)|skytower-(beacon|fountains)|city-rockslide|city-park-water|slide-doors|bridge-tower-lens|wakes)/;
  const shown = (o) => {
    let hid = false, far = false;
    for (; o; o = o.parent) { if (!o.visible) hid = true; if (LATER.test(o.name)) far = true; }
    return !(hid && far);
  };
  async function compileLater() {
    if (later !== 1 || lost) return;
    later = 2;
    try {
      const res = await precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, timeoutMs: 40000, noPost: true, sliceMs: 8 });
      for (let i = 0; i < 200 && !lost; i++) {
        if (!warmDraw({ renderer, scene, camera, post, limit: laterHold ? 12 : 3 })) break;
        await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 100); });
      }
      ctx.log(`קומפילציה אחרי מסך הפתיחה: ${res.programs} תוכניות, ${res.ms} מ"ש${res.notReady ? `, ${res.notReady} לא מוכנות` : ''}`);
    } catch (err) { ctx.warn('קומפילציה אחרי מסך הפתיחה נכשלה', err && err.message); }
    later = 3;
    variants.setPatient(false);
    dropSlow();
    ctx.emit('render:programs-ready', {}); // הכרטיס פנוי: מסך הפתיחה מכין את הסרט (ui/opening/index.js)
  }
  const startLater = () => (laterP || (laterP = compileLater()));
  // יוצאים ממסך הפתיחה: אם הקומפילציה עוד רצה — שכבה עד שהיא נגמרת (המשחק עומד)
  async function beforePlay() {
    if ((later !== 1 && later !== 2) || laterHold) return;
    laterHold = true;
    showOverlay('ready');
    const E = ctx.engine, was = !!E.covered;
    E.covered = true;
    try { await startLater(); } finally { laterHold = false; if (!was) E.covered = false; if (!lost && !hold) hideOverlay(); }
  }
  async function holdForPrograms() {
    if (!live || lost) return;
    const id = ++hold;
    showOverlay('quality');
    variants.setAsync(false);
    try {
      applyLighting();
      camera.updateMatrixWorld();
      shadows.update(shadowDir(), lightC, curLight.int);
      updateEnv(true); // השיידר של שמי מפת הסביבה תלוי באיכות (sky.js TC_FBM_OCT) — עכשיו, ולא בעדכון הבא באמצע נסיעה
      await precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, timeoutMs: 8000 });
    } catch (err) { ctx.warn('קומפילציה אחרי החלפת איכות נכשלה', err && err.message); }
    if (id !== hold) return; // הוחלפה שוב בינתיים
    hold = 0;
    variants.setAsync(true);
    if (!lost) hideOverlay();
  }

  // ציור ישיר ב-low (r6-gpu, ‏?gpuprobe על Intel UHD אמיתי: ה-postfx — מאגר HDR עם עומק צף, ומעבר מסך מלא — היה 51–77%
  // מזמן ה-GPU; בלעדיו בסמטה 22.5→7.6 מ"ש). ב-low: בלי EffectComposer — הסצנה ישר לקנבס, הטון (ACES / AgX — אותה פונקציה
  // ואותה חשיפה כמו ב-postfx) וה-sRGB בתוך כל חומר. הוויניט (ב-low רק בפינות, ×0.82) — שכבת CSS עדינה מעל הקנבס (המרכיב
  // של הדפדפן, לא ה-GPU של המשחק). אין bloom ב-low ממילא; החידוד של הרזולוציה הדינמית — רק עם postfx.
  // ‏?post=1 — ה-postfx גם ב-low (השוואה); ‏?gpuprobe מודד את שניהם. קנבס בלי עומק צף: עומק 24 ביט (בעומק הפוך — אותו
  // דיוק כמו עומק רגיל; polygonOffset של הכבישים והסימונים ביחידות של המאגר).
  // השמיים האפויים — בכל רמה (r4-fast2x; קודם רק ב-low): השמש, הירח והכוכבים חדים בכל פיקסל, ורק הפיזור והעננים מהקובייה
  const skyCached = () => ctx.params.get('skycache') !== '0' && !probeSkyFull;
  let probePipe = null; // ‏?gpuprobe
  let probeComposer = false, probeSkyFull = false;
  // מצב צילום (ui/photo.js): הפריים הזה מצויר פעם אחת ברוחב w פיקסלים ומועתק לקנבס, ואז הכול חוזר לרזולוציה הרגילה — ומצויר שוב, בלי הבהוב
  let snap = null;
  function snapNow(w, dt) {
    const W = window.innerWidth, H = Math.max(1, window.innerHeight), c = document.createElement('canvas'); let out = null;
    try {
      renderer.setPixelRatio(Math.min(Math.max(1, w / W), 4096 / Math.max(W, H))); if (post) { post.setSize(W, H); if (post.pipe) post.setInner(1); }
      renderer.shadowMap.needsUpdate = true;
      if (post) post.render(dt); else renderer.render(scene, camera);
      const d = renderer.domElement; c.width = d.width; c.height = d.height; c.getContext('2d').drawImage(d, 0, 0); out = c;
    } catch (e) { ctx.warn('צילום: ' + (e && e.message)); }
    renderer.setPixelRatio(pixelRatioFor(quality)); resize(); if (post && post.pipe) post.setInner(innerFor(quality)); syncSharpen();
    return out;
  }
  const offQ = []; let worldOff = false;
  function offOne() { const f = offQ.shift(); try { f(renderer); } catch (e) { ctx.warn('ציור קטן: ' + (e && e.message)); } }
  const bakeQ = []; let shotJob = null; const _bq = new THREE.Vector3(), _bqt = new THREE.Quaternion();
  const photoBack = (j) => { if (camera && j.fov) { camera.fov = j.fov; camera.near = j.near; camera.updateProjectionMatrix(); } };
  function bakeOne(dt) {
    const j = bakeQ.shift(), in0 = interior; if (j.alive && !j.alive()) { j.res(false); return; }
    const sm = renderer.shadowMap, au = sm.autoUpdate, ex = renderer.toneMappingExposure, near = camera.near, fov = camera.fov, L0 = camera.layers.mask, added = [], t0 = performance.now(), hook = scene.onBeforeRender; if (!j.world) scene.onBeforeRender = () => {}; // העיר לא מחשבת רמות פירוט לפי מצלמת הצילום
    _bq.copy(camera.position); _bqt.copy(camera.quaternion); let ok = false;
    try {
      if (j.before) j.before(); if (j.now && override) Object.assign(j.pose, override); // now — מה שרואים עכשיו: המצלמה של המקום ממשיכה לזוז גם כשהעולם לא מצויר
      for (const o of j.objs) if (o && !o.parent) { api.add(o); added.push(o); }
      camera.position.set(j.pose.x, j.pose.y, j.pose.z); camera.lookAt(j.pose.lx, j.pose.ly, j.pose.lz); camera.fov = j.pose.fov; camera.near = j.pose.near; camera.layers.set(j.layer); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.toneMappingExposure = j.layer || !L ? INTERIOR_EXPOSURE : L.exposure; sm.autoUpdate = false; interior = j.layer;
      if (j.world && sky && sky.mesh) { sky.mesh.position.copy(camera.position); sky.mesh.updateMatrixWorld(true); } // השמיים הולכים עם המצלמה; בפריים הבא הם חוזרים לבד
      if (post) drawPost(dt); else renderer.render(scene, camera);
      ok = !!j.grab();
    } catch (e) { ctx.warn('צילום הפנים: ' + (e && e.message)); } finally {
      interior = in0; scene.onBeforeRender = hook; for (const o of added) o.removeFromParent(); if (j.after) { try { j.after(); } catch { /* */ } }
      camera.position.copy(_bq); camera.quaternion.copy(_bqt); camera.near = near; camera.fov = fov; camera.layers.mask = L0; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.toneMappingExposure = ex; sm.autoUpdate = au;
    }
    j.ms = Math.round((performance.now() - t0) * 10) / 10; j.res(ok);
  }
  function directMode(level) { return level === 'low' && ctx.params.get('post') !== '1' && !probeComposer; }
  function buildPost(level, restored = false) {
    if (post) { if (!restored) post.dispose(); post = null; }
    const tm = toneConst(ctx.params.get('tone'));
    if (directMode(level)) {
      renderer.toneMapping = tm;
      renderer.autoClear = true; // ה-EffectComposer (אם היה — medium/high קודם) כיבה את הניקוי האוטומטי
      setVignette(true);
      return;
    }
    try {
      if (pipeLevel(level) && !(probePipe && probePipe.old)) {
        const ms = ctx.params.get('msaa'), ed = Number(ctx.params.get('fsedge'));
        post = createPipe({ renderer, scene, camera, level, tone: ctx.params.get('tone') || 'tc', innerScale: probePipe && probePipe.inner ? probePipe.inner : innerFor(level), msaa: probePipe && probePipe.msaa != null ? probePipe.msaa : ms == null ? null : Number(ms), edge: ed > 0 ? ed : weak ? 0.05 : 0.025, sabotage: ctx.params.get('pipefail') || '' });
        post.setSize();
        if (guard) guard.reset();
        renderer.toneMapping = THREE.NoToneMapping;
        setVignette(false);
        return;
      }
      post = createPost({ renderer, scene, camera, level, tone: ctx.params.get('tone') || 'tc', rgb11: level === 'low' && ctx.params.get('rt16') !== '1' && !probeRt16 });
      post.setSize(window.innerWidth, window.innerHeight);
      syncSharpen();
      renderer.toneMapping = THREE.NoToneMapping;
      setVignette(false);
    } catch (err) {
      post = null;
      renderer.toneMapping = tm;
      renderer.autoClear = true;
      setVignette(true);
      ctx.warn('postprocessing לא זמין — ציור ישיר', err && err.message);
    }
  }
  // הוויניט בציור הישיר: אותה עקומה כמו VignetteEffect (offset 0.32, darkness 0.25 — smoothstep בפינות), מקורבת בגרדיאנט
  // אליפטי (אחוזי המרחק עד הפינה), כהות בפינה ~8% (×0.82 ליניארי ≈ ‎×0.92 ב-sRGB)
  let vignetteEl = null;
  function setVignette(on) {
    if (!ctx.el || !ctx.el.game || ctx.params.get('vig') === '0') return;
    if (!vignetteEl && on) {
      vignetteEl = document.createElement('div');
      vignetteEl.className = 'tc-vignette';
      vignetteEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;'
        + 'background:radial-gradient(ellipse farthest-corner at 50% 50%, rgba(0,0,0,0) 63%, rgba(0,0,0,0.03) 85%, rgba(0,0,0,0.085) 100%)';
      const c = renderer && renderer.domElement;
      if (c && c.parentNode === ctx.el.game) c.after(vignetteEl); else ctx.el.game.appendChild(vignetteEl);
    }
    if (vignetteEl) vignetteEl.style.display = on ? 'block' : 'none';
  }

  function pixelRatioFor(level) {
    if (softScale) return 0.5;
    // כרטיס משולב: תמיד pixelRatio 1 (אצל הבעלים DPR 1.5 = פי 2.25 פיקסלים)
    // r4-fast2x (medium/high — pipe.js): הקנבס תמיד ברזולוציה של המסך (עד 1.25), והרזולוציה הדינמית היא של הסצנה (innerFor)
    if (pipeLevel(level)) return Math.max(0.25, Math.round(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO[level] === 1 ? 1 : 1.25) * probeScale * 100) / 100);
    const base = Math.min(window.devicePixelRatio || 1, weak ? 1 : PIXEL_RATIO[level] || 1);
    return Math.max(0.25, Math.round(base * (auto ? resScale : 1) * probeScale * 100) / 100);
  }
  // ‏?pipe=old (או ?oldpost=1) — הצינור הישן ביד
  const pipeLevel = (level) => level !== 'low' && !pipeOff && ctx.params.get('pipe') !== 'old' && ctx.params.get('oldpost') !== '1' && !!renderer && pipeSupported(renderer);
  // הצינור החדש לא עובד בכרטיס הזה (שיידר שלא נקשר, מאגר לא שלם, חריגה, תמונה שחורה — pipeguard.js): לצינור הישן, עד סוף
  // הריצה. מאגר הסצנה בשניהם ליניארי ובלי טון, כך ששיידרי העולם לא מתקמפלים מחדש.
  let pipeOff = '', guard = null;
  // נכשל פעם אחת בכרטיס הזה ובגרסה הזו — בטעינה הבאה ישר לישן (בלי עשרה פריימים שחורים בכל פעם). גרסה חדשה מנסה שוב;
  // ‏?pipe=new — מנסים שוב עכשיו
  const PIPE_KEY = 'tc3d.pipe.bad';
  const pipeId = () => buildName() + '|' + gpuName;
  function pipeRecall() {
    if (ctx.test && !ctx.params.has('pipemem')) return;
    try {
      if (ctx.params.get('pipe') === 'new') { localStorage.removeItem(PIPE_KEY); return; }
      const v = JSON.parse(localStorage.getItem(PIPE_KEY) || 'null');
      if (v && v.id === pipeId()) pipeOff = 'מהפעם הקודמת: ' + v.why;
    } catch { /* בלי אחסון — מנסים כרגיל */ }
  }
  function pipeFault(reason) {
    pipeOff = String(reason).slice(0, 120);
    ctx.warn('צינור הציור החדש לא עובד כאן — עוברים לישן: ' + pipeOff);
    if (!ctx.test || ctx.params.has('pipemem')) { try { localStorage.setItem(PIPE_KEY, JSON.stringify({ id: pipeId(), why: pipeOff })); } catch { /* */ } }
    if (auto && auto.lock) { auto = null; resScale = 1; }
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shAuto;
    buildPost(quality);
    renderer.setPixelRatio(pixelRatioFor(quality));
    resize();
    ctx.emit('render:pipe', { name: pipeName(), reason: pipeOff });
  }
  const pipeName = () => (!post ? 'direct' : post.pipe ? 'new' : 'old');
  // ---------- פנים מעל עולם חי (rooms/cruise.js): קודם העיר, מהמצלמה הזאת בדיוק; מנקים את העומק; ומעליה הפנים, שהחלונות שלו חורים ----------
  // הפנים מצויר כסצנה משלו (אותם אובייקטים, בלי להעביר הורה): אם שני הציורים היו באותה סצנה, רשימת האורות הייתה מתחלפת פעמיים
  // בפריים, ו-three היה בודק מחדש את התוכנית של כל חומר מואר בעיר
  const inScene = new THREE.Scene(), inKids = []; inScene.name = 'tc-inside'; inScene.matrixWorldAutoUpdate = false;
  const hasLayer = (o, bit) => { if (o.layers.mask & bit) return true; for (const c of o.children) if (hasLayer(c, bit)) return true; return false; };
  function drawLive() {
    const ac = renderer.autoClear, near = camera.near, L0 = camera.layers.mask, bit = 1 << interior, sm = renderer.shadowMap, sa = sm.autoUpdate, sn = sm.needsUpdate;
    renderer.autoClear = false;
    if (under.world()) { camera.near = 0.5; camera.updateProjectionMatrix(); camera.layers.set(0); try { renderer.render(scene, camera); } finally { camera.near = near; camera.updateProjectionMatrix(); camera.layers.mask = L0; } renderer.clearDepth(); }
    else { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
    if (--inT <= 0) { inT = 30; inKids.length = 0; for (const o of scene.children) if (hasLayer(o, bit)) inKids.push(o); }
    inScene.children = inKids; inScene.environment = scene.environment; inScene.environmentIntensity = scene.environmentIntensity; inScene.environmentRotation.copy(scene.environmentRotation); inScene.fog = scene.fog;
    sm.autoUpdate = false; sm.needsUpdate = false;
    try { renderer.render(inScene, camera); } finally { sm.autoUpdate = sa; sm.needsUpdate = sn; renderer.autoClear = ac; inScene.children = []; }
  }
  function drawPost(dt) {
    if (post.pipe) post.setDraw(under && interior > 0 ? drawLive : null); else if (under) { under = null; applyLighting(); } // הצינור הישן: בלי עולם חי (החלונות מציירים ים ושמיים)
    if (!post.pipe) { post.render(dt); return; }
    let why = null;
    try { why = post.render(dt); } catch (err) { why = 'חריגה: ' + (err && err.message); }
    if (!why && !(probe && probe.running)) { if (!guard) guard = createPipeGuard(renderer); why = guard.after(post); }
    if (!why) return;
    pipeFault(why);
    if (post) post.render(dt); else renderer.render(scene, camera); // אותו פריים, בצינור הישן
  }
  // הרזולוציה הפנימית של הסצנה מתוך הקנבס: ‏?inner=0.7 — קבועה (בדיקות)
  function innerFor(level) {
    const f = Number(ctx.params.get('inner'));
    if (f > 0) return Math.min(1, f);
    return auto ? resScale : level === 'high' ? (weak ? INNER.weak : INNER.strong).start : 1;
  }
  function setResScale(s) {
    resScale = s;
    if (!renderer) return;
    if (post && post.pipe) { post.setInner(innerFor(quality)); return; }
    renderer.setPixelRatio(pixelRatioFor(quality));
    resize();
    syncSharpen();
  }
  // חידוד (סבב 4): לפי כמה הקנבס קטן מהמסך — 100% → 0, ‏60% → ~0.8. ?sharp=0 — כבוי
  function scanAll() { if (!renderer || lost) return; variants.scan(scene); shadows.scan(scene); }
  const scanMats = (deadline) => !!renderer && !lost && variants.scanLive(scene, deadline);
  const scanShadows = (deadline) => !!renderer && !lost && shadows.scanLive(deadline);
  function syncSharpen() {
    if (!post || !post.setSharpen || !renderer) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = renderer.getPixelRatio() / dpr;
    post.setSharpen(ctx.params.get('sharp') === '0' ? 0 : Math.max(0, Math.min(0.8, (1 - k) * 2)));
  }
  // הגדרת האיכות: 'auto' (ברירת מחדל) או רמה קבועה
  let weak = false; // GPU משולב חלש (WEAK_GPU)
  let gpuName = '';
  function startAuto(on, fixed = null) {
    if (!on) {
      auto = null; resScale = 1;
      // r4-fast2x: ‏high שנבחר ידנית — הרמה לא משתנה אף פעם, אבל הרזולוציה הפנימית של הסצנה דינמית (יעד ~40 fps): ציור
      // כבד יורד עד min, קל עולה עד max (INNER). ההגדלה החדה (pipe.js) והממשק — תמיד ברזולוציה המלאה.
      if (fixed === 'high' && pipeLevel('high') && !(Number(ctx.params.get('inner')) > 0) && ctx.params.get('dynres') !== '0') {
        const I = weak ? INNER.weak : INNER.strong;
        resScale = I.start;
        auto = createAutoQuality({ start: 'high', scale: resScale, lock: true, minScale: I.min, maxScale: I.max, targetMs: I.targetMs });
      }
      return;
    }
    const from = soft || weak ? 'low' : 'medium';
    const min = autoMinScale(from);
    resScale = Math.max(min, weak ? 0.8 : 1);
    // בכרטיס משולב (HD 620) האוטומטית לא מנסה medium: המעבר הראשי שם 150–280 קריאות (מול ~110–136 ב-low) — ניסיון
    // כזה נגמר בירידה, ולפעמים בחירום (רזולוציה 50%). הבעלים יכול לבחור medium/high ידנית בהגדרות.
    // הרזולוציה (r6-gpu): לפי זמן הפריים (יעד 22 מ"ש), מגודל ה-CSS (pixelRatio ≤ 1 בכרטיס משולב — בלי dpr 1.5) ועד
    // הרצפה של autoMinScale
    auto = createAutoQuality({ start: from, scale: resScale, maxLevel: weak ? 'low' : 'high', minScale: min });
    return from;
  }
  // הרצפה של הרזולוציה הדינמית (דוח הבודק R5-04: ‏640×360 — מדורג ומטושטש מאוד): לפחות AUTO_MIN_ROWS שורות אמיתיות
  // בקנבס, ולא פחות מ-50% (כרטיס משולב) / 70% (השאר). בחלון 1920×953 (‏DPR 1): ‏57% → ‏540 שורות; ‏1280×720: ‏75%.
  function autoMinScale(level) {
    const base = Math.min(window.devicePixelRatio || 1, weak ? 1 : PIXEL_RATIO[level] || 1);
    const rows = Math.max(1, window.innerHeight * base);
    return Math.min(1, Math.max(weak ? 0.5 : 0.7, Math.ceil((AUTO_MIN_ROWS / rows) * 100) / 100));
  }
  // הלולאה חותכת את זמן הפריים ב-0.25 שנ' (חזרה מלשונית); לבקר — זמן הקיר האמיתי (עד 2.5 שנ'), כדי שבפריימים של
  // 300–1000 מ"ש (תחילת משחק כבדה ב-HD 620) החירום יגיב בזמן אמיתי ולא פי כמה לאט. בלולאה ידנית (?test) — real.
  let lastWall = 0;
  function onAutoFrame(real) {
    const now = performance.now();
    const wall = lastWall ? (now - lastWall) / 1000 : real;
    lastWall = now;
    if (!auto || autoFrozen || lost || document.hidden || (probe && probe.running)) return;
    const manualLoop = !!ctx.test && !ctx.params.has('run');
    const r = auto.feed(manualLoop ? real : Math.min(wall, 3));
    if (!r) return;
    if (r.level && r.level !== quality) { resScale = r.scale; applyQuality(r.level, true); ctx.log('איכות אוטומטית → ' + r.level + ' (' + auto.lastFps + ' fps)'); }
    else if (r.scale !== resScale) setResScale(r.scale);
  }

  function resize() {
    if (!camera) return;
    const w = window.innerWidth, h = Math.max(1, window.innerHeight);
    // גודל החלון השתנה — הרצפה של הרזולוציה הדינמית בהתאם (בלי רקורסיה: setResScale קורא ל-resize)
    if (auto && !auto.lock && !probe) {
      const ns = auto.setMinScale(autoMinScale(quality));
      if (ns != null && ns !== resScale) { resScale = ns; if (renderer) renderer.setPixelRatio(pixelRatioFor(quality)); syncSharpen(); }
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (renderer) renderer.setSize(w, h);
    if (post) post.setSize(w, h);
    camKey = '';
  }

  function onSettings(e) {
    if (e.key === 'quality' || e.key === '*') {
      const q = ctx.settings.get('quality');
      if (q === 'auto' || !QUALITIES.includes(q)) {
        if ((auto && !auto.lock) || ctx.params.has('rq')) return;
        const from = startAuto(true);
        if (from !== quality) applyQuality(from, true); else setResScale(1);
      } else {
        const had = !!auto;
        startAuto(false, q);
        if (q !== quality) applyQuality(q, true);
        else if (had) setResScale(auto ? resScale : 1);
      }
    }
  }

  // ---------- אובדן הקשר WebGL ----------
  // three מטפל בעצמו בהקמה מחדש של המצב הפנימי (initGLContext) ומעלה מחדש גיאומטריות וטקסטורות לפי הצורך.
  // אנחנו: preventDefault (בלעדיו הדפדפן לא משחזר), לא מציירים בזמן האובדן, ובשחזור — בונים מחדש את מה שמחזיק
  // מאגרי ציור (צללים, postfx, PMREM, מפת הסביבה, הגשם) בלי לשחרר את האובייקטים של ההקשר הישן (הם כבר לא קיימים).
  function showOverlay(kind) {
    if (!ctx || !ctx.el || !ctx.el.game) return;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'tc-gl-lost';
      overlay.setAttribute('role', 'status');
      overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;'
        + 'background:rgba(6,10,16,0.88);color:#f3f7fa;font:600 20px/1.5 var(--tc-font, system-ui, sans-serif);text-align:center;z-index:5;direction:rtl';
      ctx.el.game.appendChild(overlay);
    }
    overlay.textContent = '';
    const t = document.createElement('div');
    const sub = document.createElement('div');
    sub.style.cssText = 'font-weight:400;font-size:15px;opacity:0.8;max-width:520px';
    if (kind === 'wait') {
      t.textContent = 'הכרטיס הגרפי אותחל — משחזרים את התמונה…';
      sub.textContent = 'זה קורה כשהכרטיס הגרפי עמוס. המשחק ממתין ולא ממשיך בינתיים.';
      overlay.append(t, sub);
    } else if (kind === 'ready') {
      t.textContent = 'עוד רגע והמשחק מתחיל…';
      overlay.append(t);
    } else if (kind === 'quality') {
      t.textContent = 'מחליפים איכות…';
      overlay.append(t);
    } else {
      t.textContent = 'התמונה לא חזרה';
      sub.textContent = 'הדפדפן לא החזיר את הכרטיס הגרפי. אפשר לטעון מחדש — ההתקדמות נשמרת לפני הטעינה. כדאי לבחור איכות נמוכה יותר בהגדרות.';
      const b = document.createElement('button');
      b.textContent = 'טעינה מחדש';
      b.style.cssText = 'font:inherit;padding:10px 28px;border-radius:10px;border:0;background:#ffcf4a;color:#1b1f24;cursor:pointer;pointer-events:auto';
      b.addEventListener('click', () => {
        try { ctx.api('core').save('auto'); } catch { /* */ }
        location.reload();
      });
      overlay.append(t, sub, b);
    }
    overlay.style.display = 'flex';
  }
  function hideOverlay() { if (overlay) overlay.style.display = 'none'; }

  function onLost(e) {
    e.preventDefault();
    if (lost) return;
    lost = true;
    lostCount++;
    lostAt = performance.now();
    ctx.emit('render:context-lost', {});
    ctx.warn('הקשר WebGL אבד — ממתינים לשחזור');
    if (!ctx.test) showOverlay('wait');
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => { if (lost && !ctx.test) showOverlay('fail'); }, LOST_WAIT_MS);
  }
  // המערכים שיצאו מהזיכרון אחרי ההעלאה (keep.js) חוזרים לפני הפריים הבא; משהו חסר — הדף נטען מחדש מהשמירה
  let keep = null;
  async function onRestored() {
    if (keep && keep.pending && !(await keep.restore())) { ctx.warn('הגאומטריה לא חזרה — טוענים מחדש'); try { ctx.api('core').save('auto'); } catch { /* */ } location.reload(); return; }
    lost = false;
    provoke(renderer.getContext());
    restoredCount++;
    clearTimeout(lostTimer);
    hideOverlay();
    // האובייקטים של ההקשר הישן כבר לא קיימים — לא קוראים להם dispose (רק אזהרות "object does not belong to this context")
    envTarget = null;
    envDirty = true;
    post = null;
    cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
    envScene.remove(cubeCam);
    cubeCam = new THREE.CubeCamera(1, 1000, cubeRT);
    envScene.add(cubeCam);
    envBake = createEnvBake(renderer, envScene, cubeRT);
    renderer.info.autoReset = false;
    if (seen) seen.reset();
    if (guard) guard.lost();
    water.refreshTextures();
    sky.refreshTextures();
    applyQuality(quality, false, true);
    if (live) variants.setAsync(true); // כל התוכניות נוצרות מחדש
    updateEnv(true);
    ctx.log('הקשר WebGL שוחזר (' + Math.round(performance.now() - lostAt) + ' מ"ש)');
  }

  // האם יש EXT_clip_control (לעומק הפוך) — בהקשר זמני קטן שמשתחרר מיד
  function hasClipControl() {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const gl = c.getContext('webgl2');
      if (!gl) return false;
      const ok = !!gl.getExtension('EXT_clip_control');
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return ok;
    } catch { return false; }
  }

  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); listeners.push([target, type, fn, opt]); };

  // ---------- ה-api (PLAN 12.2) ----------
  const api = {
    scene: () => scene,
    camera: () => camera,
    renderer: () => renderer,
    canvas: () => (renderer ? renderer.domElement : null),
    // המאגר שהסצנה מצוירת אליו (medium/high), או null — ישר למסך (low). מי שמצייר לחימום בלי זה מהדר תוכנית אחרת (core/interior_loader.js)
    sceneTarget: () => (post && post.composer && post.composer.inputBuffer) || null,
    hasWebGL: () => !!renderer,
    // גאומטריה / טקסטורת נתונים שלא משתנות: אחרי ההעלאה לכרטיס המערכים יוצאים מהזיכרון (keep.js). אחרי זה לא קוראים את attribute.array
    // מקמפל את התוכניות של עצם שנכנס לסצנה באמצע המשחק, לפני שהוא מוצג (מוסתר בינתיים). Promise → true
    async warmObject(root) {
      if (!renderer || lost || !root || (ctx.sync ?? ctx.test)) return true;
      const under = (o) => { for (; o; o = o.parent) if (o === root) return true; return false; };
      try { await precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, timeoutMs: 8000, noPost: true, sliceMs: 4, pick: under }); } catch (err) { ctx.warn('קומפילציה של עצם חדש נכשלה', err && err.message); }
      return true;
    },
    keepGeometry: (g) => (keep ? keep.geometry(g) : g),
    stashGeometry: (g) => (keep ? keep.stash(g) : null), // רחוק: למחסן בלי להעלות. מחזיר פונקציה שמחזירה (Promise)
    keepTexture: (t) => (keep ? keep.texture(t) : t),
    keepStats: () => (keep ? keep.stats() : null),
    add(obj) {
      if (!obj) return obj;
      scene.add(obj);
      if (variants) variants.scan(obj);
      if (shadows) shadows.scan(obj);
      return obj;
    },
    remove(obj) { if (obj && obj.parent) obj.parent.remove(obj); },
    // קומפילציה ברקע של אובייקט לפני שהוא נראה (r4-stall-gc): פנים של מבנה, מקום חדש שנטען בהתקרבות. obj — כבר בסצנה (מוסתר או
    // בשכבה אחרת — בסדר); layer — שכבת הפנים (setInterior): האורות של אותה שכבה, אחרת יוצאות תוכניות של החוץ. האורות שלו צריכים
    // להיות "גלויים" בזמן הקריאה. מחזיר הבטחה: כמה תוכניות עוד לא מוכנות (0 — אפשר להראות בלי קפיצה). במצב בדיקה — מיד.
    async prepare(obj, { layer = 0, timeoutMs = 8000, onProgress = null } = {}) {
      if (!renderer || lost || !obj) return 0;
      if (variants) variants.scan(obj);
      if (shadows) shadows.scan(obj);
      const cam = new THREE.PerspectiveCamera();
      if (renderer.capabilities.reversedDepthBuffer) cam._reversedDepth = true;
      cam.layers.set(layer);
      renderer.compile(drawables(obj), cam, scene);
      if (ctx.sync ?? ctx.test) return 0;
      return waitPrograms(renderer, timeoutMs, onProgress);
    },
    weather: () => wx.S.kind,
    setWeather(kind, transitionSec = 20) {
      const prev = wx.S.kind;
      if (!KINDS.includes(kind)) return;
      wx.S.manualUntil = absHours() + 3; wx.S.byMission = true;
      if (transitionSec <= 0) envDirty = true; // החלפה מיידית — גם השמיים האפויים מיד (בלי תפר בין פאות)
      if (wx.set(kind, Number.isFinite(transitionSec) ? transitionSec : 20)) ctx.emit('weather:changed', { kind, prev });
    },
    wetness: () => Math.round(wx.S.wet * 1000) / 1000,
    // r8-seasons: העונה — { id, name, dayOf (1–7), days, left, next, nextName, year (מ-1), w }, והתחזית — משבצות של 3 שעות (הראשונה: עכשיו, לפי מה שבאמת בחוץ)
    season: () => { const q = seasonAt(ctx.clock.day, ctx.clock.tod); return { ...q, nextName: SEASON_NAME[q.next], days: SEASON_DAYS, snowHills: LOOK.snow, snowCity: LOOK.dust }; },
    forecast(n = 8) {
      const H = absHours(), F = wx.forecast(H, n), hold = wx.S.manualUntil;
      for (const f of F) { const h = (f.day - 1) * 24 + f.hour; if (h <= H || h + 3 <= hold) f.kind = wx.S.kind; }
      return F;
    },
    // משימה מחזיקה שלג מלא בצפון (z < 60, נעלם עד 200), בלי קשר לעונה: k ‏0..1, או null לשחרור; sec — משך ההצטברות. נשמר בשמירה
    holdSnow(k, sec = 0) { wx.S.hold = k == null || !Number.isFinite(+k) ? 0 : clamp01(+k); wx.S.holdSec = Math.max(0, +sec || 0); if (!wx.S.holdSec) wx.S.holdK = wx.S.hold; },
    snowAt, // (x, y, z) → כמה שלג על הנקודה 0..1
    // לבדיקות ולצילומים: עונה קבועה (null — לפי הלוח)
    setSeason(id) { forceSeason(id); wx.S.byMission = false; seasonStep(true); },
    snowing: () => flakeK > 0.5 && wx.S.cur.rain > 0.1, // פתיתים מול המצלמה (גם בגבעות, כשבעיר יורד גשם)
    mist: () => ATMO.mist.value.x,
    // הבזק ברק עכשיו, מול המצלמה (צילומים, משימות); visible=false — רק הבזק בעננים
    strike(visible = true) { camera.getWorldDirection(waterFwd); bolts.strike(Math.atan2(waterFwd.x, waterFwd.z), viewFov(), visible, true); },
    rainbow: () => Math.round(rainbow * 100) / 100,
    // גובה פני המים המצוירים מעל המפלס הרגוע (מ') — גל־העל של הסערה (water.js); 0 ביבשה ובמזג אוויר רגוע
    // r5-boats: wind(out) — הרוח שמצוירת בגלים: לאן היא נושבת (וקטור יחידה x, z) והעוצמה k ‏0–1
    wind(out = {}) { const k = wx && wx.S && wx.S.cur ? Number(wx.S.cur.wind) || 0 : 0.35; out.x = 0.907; out.z = 0.42; out.k = k; return out; },
    waveAt: (x, z, t = ctx.clock.t) => (water ? water.waveAt(x, z, t) : 0),
    // כולל הגלים הקטנים: בדיוק פני המים שרואים (לדברים שצפים). depth — עומק המים שם
    surfaceAt: (x, z, depth = 6) => (water && water.surfaceAt ? water.surfaceAt(x, z, depth, ctx.clock.t) : 0),
    sunDirection: () => { lightAt(ctx.clock.tod); return { x: sunDirOut.x, y: sunDirOut.y, z: sunDirOut.z }; }, // עותק (הקוראים שומרים ערכים)
    isNight: () => lightAt(ctx.clock.tod).sun.elevDeg < 0.5,
    // צבעי השמיים של הרגע (שעה + מזג אוויר) לתוך צבעים קיימים — להשתקפות המזויפת בחלונות ובשלוליות (city), בלי טבלה נפרדת
    skyTint(top, hor, sun) {
      if (!sky || !L) return false;
      const U = sky.uniforms, oc = U.uOvercast.value;
      top.copy(U.uZenith.value).lerp(U.uMid.value, 0.35).lerp(U.uOvercastColor.value, oc);
      hor.copy(fogC);
      if (sun) setLin(sun, L.sunColor).multiplyScalar(1 - Math.min(1, wx.S.cur.overcast * 1.2));
      return true;
    },
    envMap: () => (envTarget ? envTarget.texture : null),
    quality: () => quality,
    // מקדם מרחקי הפירוט ב-high (r4-fast2x): הסצנה מצוירת בפחות שורות מהמסך, ולכן כל פרט מגיע לגודל של פיקסל מוקדם יותר.
    // ‏city, ‏world מכפילים בו את הספים שלהם; medium/low — 1 (הטבלאות שלהם). ‏?lodk=1 — כמו קודם
    lodK: () => (quality === 'high' ? HIGH_LOD_K(ctx, weak) : 1),
    stats: () => ({ ...statsCache }),
    // רואים מים ומצוירת להם השתקפות (city/occlusion.js לא מסתיר אז אריחים: מצלמת ההשתקפות רואה אחרת)
    waterSeen: () => { const s = water && water.reflStats ? water.reflStats() : null; return !!(s && s.gate && (!seen || seen.last().visible)); },
    pipe: () => ({ name: pipeName(), fault: pipeOff }), // new / old / direct (blackbox: הדוח ב-F1)
    // גובה המאגר שהסצנה מצוירת אליו (r4-fast2x) — לגודל של נקודות אור (gl_PointSize); לא גובה הקנבס
    sceneHeight: () => (post && post.pipe ? post.size()[1] : renderer ? renderer.domElement.height : 720),
    cameraPose: () => override, // המצלמה שמערכת אחרת קבעה עכשיו (בית, רכבל, קטע מצולם) או null
    setCameraOverride(pose) { override = pose && [pose.x, pose.y, pose.z, pose.lx, pose.ly, pose.lz].every(Number.isFinite) ? pose : null; }, // ערך לא תקין — המצלמה הרגילה, ולא NaN
    // תקרה לטווח הראייה ב-low (מ'), או null — בלי: בתוך בית שרואים ממנו את העיר רק דרך חלונות (home/n7)
    setViewMax(m) { viewMax = Number.isFinite(m) && m > 0 ? m : Infinity; viewR = 0; },
    // מצב פנים (הטרמינל): layer — שכבת three שרק אותה המצלמה מציירת; 0 — חזרה לעולם. בפנים לא מציירים את מפת הצל
    /** בתוך בית שעומד בתוך העיר (הסצנה הרגילה): חוסכים במפת הצל של מה שבחוץ */
    setIndoor(on) { indoor = !!on; shAge = 9; return indoor; },
    /** o.world — () → האם רואים עכשיו חלון: הפנים מצויר מעל העיר החיה (אוניית הנוסעים, rooms/cruise.js), במקום צילום בחלונות */
    setInterior(layer, o = null) { interior = layer | 0; under = interior && o && o.world ? o : null; inKids.length = 0; inT = 0; if (camera) camera.layers.set(interior || 0); return interior; },
    /** פי כמה להבהיר את הפנים (שמכויל לחשיפה קבועה) כשהחשיפה היא של החוץ */
    liveGain: () => (L ? INTERIOR_EXPOSURE / L.exposure : 1),
    interiorLive: () => !!under,
    // צילום אחד של הפנים מבחוץ (shared/see_through.js): מצויר לקנבס בתוך הפריים, לפני הציור הרגיל (שמוחק אותו) — אותן תוכניות
    // שיידר כמו בכניסה עצמה. j: {objs, layer, pose, before, after, grab}. מחזיר הבטחה: true — צולם. inside: true — גם מתוך מקום פנימי, וגם
    // כשמסך אטום מכסה את המשחק (ui/shop/views.js — צילומי המקום לתפריטים); world: true — העיר מחשבת מה רואים מהמצלמה הזאת
    // ציור קטן לתוך הקנבס לפני הציור של הפריים (vehicles/photo.js — תמונות הרכבים בתפריט): עבודה אחת בכל פריים; fn(renderer) מעתיק
    // את התוצאה ומחזיר את המצב. worldOff — מסך אטום מכסה את כל המשחק: העולם לא מצויר, רק העבודות האלה
    offscreen(fn) { offQ.push(fn); },
    /** תמונה נקייה של מה שהמצלמה רואה, ברוחב w פיקסלים (בלי הממשק) → Promise<canvas | null>. w = 0 — העתק של הפריים הבא כמו שהוא, בלי ציור נוסף (מצלמת הטלפון) */
    capture: (w = 1920) => new Promise((res) => { if (!renderer || lost) res(null); else snap = { w, res }; }),
    hideWorld(on) {
      worldOff = !!on; // low מצייר ישר לקנבס, לפעמים ברזולוציה מופחתת: כשהעולם מוסתר אין עומס, והצילומים לתפריטים יוצאים חדים
      if (renderer && !post && !lost) { const k = worldOff ? 1 : pixelRatioFor(quality); if (Math.abs(renderer.getPixelRatio() - k) > 0.01) renderer.setPixelRatio(k); }
      return worldOff;
    },
    toneMapping: () => toneConst(ctx.params.get('tone')),
    bake(j) { return new Promise((res) => { j.res = res; bakeQ.push(j); }); },
    // צילום העולם ממצלמה אחרת, כמה פריימים מאחורי מסך מעבר (הרחוב שרואים מבפנים): grab() אחרי הפריים השלישי. null — מבטל
    photo(pose, grab) { if (shotJob) { shotJob.res(false); photoBack(shotJob); shotJob = null; } if (!pose) return null; return new Promise((res) => { shotJob = { pose, grab, res, n: 0, fov: camera ? camera.fov : 0, near: camera ? camera.near : 0 }; }); },
    registerMaterial(mat, opts = {}) {
      if (!mat || opts.wet === false || wetMats.has(mat)) return;
      wetMats.set(mat, {
        color: mat.color ? mat.color.clone() : null,
        rough: typeof mat.roughness === 'number' ? mat.roughness : null,
        env: typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : null,
      });
      lastWet = -1;
    },
  };

  function bakeWater(lakes) {
    scene.remove(water.mesh); water.dispose();
    water = createWater({ quality, lakes, weak, refl: ctx.params.get('wrefl'), sectors: ctx.params.get('wsec') !== '0' });
    scene.add(water.mesh);
    if (seen) seen.attach(water.mesh, camera);
  }

  return {
    id: 'render',
    needs: ['core'],
    late: true,
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      installAtmosphere();
      installTone();
      dbg = new Set((ctx.params.get('rdbg') || '').split(',').filter(Boolean));
      // ?view=0 — כבוי (השוואה, בדיקות) · ‏?view=1200 — טווח אחר ברחוב (כוונון)
      const vp = ctx.params.get('view');
      viewOn = vp !== '0';
      if (Number(vp) >= 300) viewNear = Number(vp);
      still = !!ctx.test && ctx.params.has('rstill');
      wx = createWeatherState(ctx.seed);
      const wp = ctx.params.get('weather');
      autoWeather = !ctx.test || wp === 'auto';
      // ?weather=rain — מזג אוויר קבוע (בדיקות וצילומים); בגשם הכביש כבר רטוב
      if (ctx.params.get('season')) forceSeason(ctx.params.get('season')); // ?season=winter — עונה קבועה
      if (KINDS.includes(wp)) { wx.set(wp, 0); autoWeather = false; if (wp === 'rain' || wp === 'storm') wx.S.wet = 1; }
      // משחק חדש מתחיל בבהיר: הלוח האוטומטי נכנס לפעולה אחרי שעתיים של משחק
      if (autoWeather) wx.S.manualUntil = absHours() + 2;
      const qs = ctx.settings.get('quality');
      const wantAuto = !QUALITIES.includes(qs); // 'auto' (ברירת המחדל) או ערך לא מוכר
      quality = wantAuto ? 'medium' : qs;

      keep = createKeep({ off: ctx.params.get('keep') === '0' });
      scene = new THREE.Scene();
      if (ctx.params.get('mw') !== '0') installMatrices(scene); // מה שמוסתר לא עולה זמן (matrices.js)
      scene.name = 'tc-scene';
      scene.fog = new THREE.FogExp2(0xbfe3f5, 0.00035);
      camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.4, CAM_FAR);
      camera.position.set(2000, 30, 2050);
      hemi = new THREE.HemisphereLight(0xc3dcf2, 0x8a7a62, 1);
      hemi.name = 'tc-hemi';
      scene.add(hemi);
      sky = createSky();
      scene.add(sky.mesh);
      envScene = new THREE.Scene();
      envScene.add(sky.envMesh);

      // בלי WebGL — זורקים: הליבה עוברת לגיבוי, שמציג הודעה ומריץ את המשחק בלי ציור
      // העומק: העיר עד האופק (12 ק"מ) בלי הבהוב בקו החוף ובכבישים מרחוק (בקשת world).
      // סבב 3: עומק הפוך (reversed-Z, ‏EXT_clip_control) עם מאגר עומק צף 32 ביט ב-postfx — אותו דיוק כמו
      // העומק הלוגריתמי, אבל בלי כתיבת gl_FragDepth בכל פיקסל, שמבטלת את בדיקת העומק המוקדמת (early-Z) —
      // כלומר כל חזית מוסתרת "נצבעת" עד הסוף. ב-GPU משולב זה חלק גדול מהזמן. בלי ההרחבה — לוגריתמי כמו קודם.
      // ?rz=0 — לוגריתמי בכוח · ?ldb=0 — עומק רגיל (בלי שניהם)
      const ldb = ctx.params.get('ldb') !== '0';
      const rz = ldb && ctx.params.get('rz') !== '0' && hasClipControl();
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, reversedDepthBuffer: rz, logarithmicDepthBuffer: ldb && !rz });
      if (!renderer.capabilities.isWebGL2) throw new Error('נדרש WebGL2');
      // הרחבה שמופעלת בפעם הראשונה מחכה לכל מה שכבר נשלח לכרטיס. three שואל על זו רק ב-BatchedMesh הראשון, באמצע הקומפילציות —
      // שם החוט הראשי עמד 1–2.5 שנ'. כאן התור עוד ריק
      renderer.extensions.has('WEBGL_multi_draw');
      // עומק הפוך: המצלמה מסומנת מההתחלה (three עושה את זה רק בציור הראשון — CSM כבר חישב את השכבות לפני כן)
      if (renderer.capabilities.reversedDepthBuffer) { camera._reversedDepth = true; camera.updateProjectionMatrix(); }
      {
        // GPU בתוכנה → מתחילים באיכות low (אפשר לשנות בהגדרות; ?rq=high כופה רמה התחלתית — לצילומים)
        const gl = renderer.getContext();
        // three שואל את הכרטיס על אלה בהעלאה הראשונה — באמצע ההידור, והחוט הראשי מחכה לו. כאן: ערכי ברירת המחדל נכנסים לזיכרון של three מראש
        for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES]) renderer.state.pixelStorei(k, 0);
        renderer.capabilities.getMaxAnisotropy();
        provoke(gl);
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        // ?rsoft=0 — לבדיקות: GPU בתוכנה כאילו הוא כרטיס אמיתי (המסלול של המשחק האמיתי — האוטומטית, גודל הקנבס)
        soft = /swiftshader|llvmpipe|softpipe|software/i.test(name) && ctx.params.get('rsoft') !== '0';
        gpuName = name;
        pipeRecall();
        weak = (!soft && WEAK_GPU.test(name)) || ctx.params.get('rweak') === '1';
        if (weak) ctx.log('כרטיס מסך משולב (' + name + ') — האוטומטית מתחילה בנמוכה, רזולוציה 80%');
        const rq = ctx.params.get('rq');
        if (QUALITIES.includes(rq)) { quality = rq; startAuto(false, rq); }
        else if (soft && !ctx.params.has('aq')) { quality = 'low'; softScale = true; ctx.log('GPU בתוכנה (' + name + ') — איכות low, חצי רזולוציה'); }
        else if (wantAuto) quality = startAuto(true);
        else startAuto(false, quality);
        // במצב בדיקה הבקר קפוא (דטרמיניזם); ?aq — פעיל גם בבדיקה
        autoFrozen = !!ctx.test && !ctx.params.has('aq');
        // ?test&aq&aqfast — חלונות מדידה קצרים (בדיקה: מאות פריימים ולא אלפים)
        if (ctx.test && ctx.params.has('aqfast')) Object.assign(AQ, { RES_WINDOW: 0.25, RES_SETTLE: 0.1, SETTLE: 0.25, PROBATION: 0.5, UP_TIME: 1, GRACE: 0.1 });
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.info.autoReset = false;
      // בדיקת שגיאות שיידר: 4 שאילתות סינכרוניות לכל תוכנית (מחכות לכרטיס) — רק בבדיקות; במשחק הדפדפן מדווח בעצמו
      renderer.debug.checkShaderErrors = !!ctx.sync || !!(ctx.params && ctx.params.has('diag'));
      sortActive = ctx.params.get('ro') !== '0';
      if (sortActive) renderer.setOpaqueSort(opaqueSort);
      renderer.domElement.classList.add('tc-canvas');
      ctx.el.game.appendChild(renderer.domElement);

      cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
      cubeCam = new THREE.CubeCamera(1, 1000, cubeRT);
      envScene.add(cubeCam);
      envBake = createEnvBake(renderer, envScene, cubeRT);

      // ההשתקפות במים (סבב 4): בכרטיס משולב — זולה בכל רמה; ‏?wrefl=all|full|cheap|off — להשוואה ולבדיקות
      const wrefl = ctx.params.get('wrefl');
      expectNormal();
      normalP = takePrebuilt('water.normal').then(primeNormal);
      maskP = takePrebuilt('water.mask').then((d) => { primeMask(d); if (worldIn && maskP && water.bare && !lost) bakeWater(null); });
      water = createWater({ quality, weak, refl: wrefl, lakes: 'later', sectors: ctx.params.get('wsec') !== '0' }); // המסכה האמיתית — ב-world:loaded (או ב-prewarm)
      scene.add(water.mesh);
      shadows = createShadows({ scene, camera, renderer, dbg: ctx.params.get('shtight') || '', pcf4: ctx.params.get('pcf') !== '5', stagger: ctx.params.get('shstag') !== '0', depthOnly: ctx.params.get('shcolor') !== '1', skipLocal: ctx.params.get('lskip') !== '0' });
      variants = createVariants({ shadows, renderer, scene });
      // השתקפות המים — מעבר נפרד לפני הציור הראשי (water.js renderReflection): אחרי הווים של הצללים ושל העיר (city מוסיף את
      // שלו מאוחר יותר ורץ ראשון), ורק למצלמה הראשית
      {
        const prevHook = scene.onBeforeRender;
        scene.onBeforeRender = function (r, sc, cam, rt) {
          if (prevHook) prevHook.call(this, r, sc, cam, rt);
          if (cam !== camera || !water) return;
          // r4-fast2x: אין אף פיקסל של מים בתמונה (שאילתת הסתרה — seen.js) → בלי מעבר ההשתקפות, ורשת מים דלילה
          const s = !seen || seen.visible(cam);
          if (water.setSeen) water.setSeen(s);
          if (s) water.renderReflection(r, sc, cam);
        };
      }
      if (ctx.params.get('contact') !== '0') contact = createContact({ ctx, scene }); // צל מגע מתחת לרכבים ולאנשים

      if (ctx.params.get('seen') !== '0') { seen = createSeen(renderer); seen.attach(water.mesh, camera); }

      applyQuality(quality, false);

      // קומפילציה מבחוץ (למשל home.compileNow): בלי מאגר יעד three מקמפל לקנבס (sRGB + טון) — תוכנית שהציור
      // האמיתי (למאגר ה-HDR הליניארי של ה-postfx) לא משתמש בה, ועוד קומפילציה בציור הראשון. כמו ב-prewarm:
      // מקמפלים מול מאגר הקלט של ה-postfx. ‏compileAsync קורא ל-this.compile — עובר גם הוא דרך כאן.
      {
        const origCompile = renderer.compile.bind(renderer);
        renderer.compile = function (s, c, t) {
          const buf = post && post.composer && post.composer.inputBuffer;
          if (!buf || renderer.getRenderTarget()) return origCompile(s, c, t);
          renderer.setRenderTarget(buf);
          try { return origCompile(s, c, t); } finally { renderer.setRenderTarget(null); }
        };
      }

      on(window, 'resize', resize);
      on(renderer.domElement, 'webglcontextlost', onLost, false);
      on(renderer.domElement, 'webglcontextrestored', onRestored, false);
      ctx.on('settings:changed', onSettings);
      ctx.on('clock:phase', () => { envDirty = true; });
      if (!(ctx.sync ?? ctx.test) || ctx.params.has('run')) ctx.on('core:ready', () => setTimeout(() => uploadLate(renderer, scene).catch((e) => ctx.warn('אטלסים מאוחרים', e && e.message)), 1000));
      ctx.on('core:ready', () => { if (later === 0 && !(ctx.sync ?? ctx.test)) setTimeout(() => ctx.emit('render:programs-ready', {}), 1500); if (later === 1) setTimeout(() => (ctx.api('core').mode() === 'play' ? beforePlay() : startLater()), 400); }); // אחרי שמסך הפתיחה כבר מצויר
      ctx.on('core:mode', (e) => { if (e && e.mode === 'play') beforePlay(); });
      ctx.on('world:loaded', () => {
        const wd = ctx.api('world').data && ctx.api('world').data();
        const lakes = wd && wd.water && wd.water.lakes;
        const has = Array.isArray(lakes) && lakes.length > 0;
        worldIn = true;
        if (has) maskP = null; else if (!maskReady() && maskP && !(ctx.sync ?? ctx.test)) return; // המסכה עוד ב-Worker: המים ייבנו כשתגיע
        if (water.bare || has) bakeWater(has ? lakes : null);
      });

      applyLighting();
      // בטעינה: רק לקומפילציה. האפייה עצמה — ב-prewarm, אחרי שהתוכניות מוכנות (ואם הוא לא רץ — בפריים הראשון)
      if (envLate) submitOnly(renderer, () => updateEnv(true)); else updateEnv(true);

      // ?gpuprobe — בדיקת GPU לפי רכיבים (gpuprobe.js): לבעלים, על הכרטיס האמיתי
      if (ctx.params.has('gpuprobe')) {
        const sortOn = ctx.params.get('ro') !== '0';
        probe = createGpuProbe({
          ctx, renderer, scene,
          hooks: {
            setOverride: (pose) => { override = pose || null; },
            getTime: () => ctx.clock.tod,
            setTime: (h) => { const c = ctx.api('core'); if (c && c.setTime) c.setTime(h); envDirty = true; },
            setSort: (on) => { sortActive = !!on && sortOn; renderer.setOpaqueSort(sortActive ? opaqueSort : null); },
            city: () => ctx.api('city'),
            setPost: (on) => { probeNoPost = !on; },
            setShadowPass: (on) => { probeNoShPass = !on; },
            setShadows: (on) => shadows.setEnabled(on),
            setShColor: (on) => shadows.setColor(on),
            sceneRT: () => (post && post.pipe ? post.composer.inputBuffer : null),
            setPcf5: (on) => shadows.setPcf4(!on && ctx.params.get('pcf') !== '5'),
            // מאגר הסצנה HalfFloat במקום R11G11B10 (בונים את ה-postfx מחדש)
            // ה-postfx הישן גם ב-low (ההשוואה לציור הישיר)
            // medium/high: הצינור הישן / MSAA אחר / רזולוציה פנימית אחרת (null — בחזרה)
            setPipe: (o) => { probePipe = o; buildPost(quality); },
            setComposer: (on) => { if (probeComposer === !!on) return; probeComposer = !!on; buildPost(quality); },
            setSkyFull: (on) => { probeSkyFull = !!on; if (sky.setCache) sky.setCache(renderer, skyCached(quality)); },
            setRt16: (on) => {
              if (probeRt16 === !!on) return;
              probeRt16 = !!on;
              if (!post || post.pipe) return;
              try {
                post.dispose();
                post = createPost({ renderer, scene, camera, level: quality, tone: ctx.params.get('tone') || 'tc', rgb11: quality === 'low' && ctx.params.get('rt16') !== '1' && !probeRt16 });
                post.setSize(window.innerWidth, window.innerHeight);
                syncSharpen();
              } catch { post = null; }
            },
            // רזולוציה מלאה (כמו "בדיקת ביצועים" ב-?diag) × k; האוטומטית קפואה בזמן הבדיקה
            setScale: (k) => { if (post && post.pipe) { post.setInner(innerFor(quality) * k); return; } resScale = 1; probeScale = k; renderer.setPixelRatio(pixelRatioFor(quality)); resize(); syncSharpen(); },
            meta: () => ({ gpu: gpuName || '?', canvas: renderer.domElement.width + '×' + renderer.domElement.height, pr: renderer.getPixelRatio(), quality }),
            sky: () => sky && sky.mesh,
            water: () => water && water.mesh,
          },
        });
      }
    },
    update(dt) {
      wx.step(dt);
      if (seaLast !== ctx.clock.day) { // החלפת עונה (בחצות): הודעה בטלפון, ברדיו ובחדשות. בטעינה ובקפיצה בזמן — בלי הודעה
        const was = seaLast, q = seasonAt(ctx.clock.day, 12); seaLast = ctx.clock.day;
        if (was != null && ctx.clock.day - was > 0 && ctx.clock.day - was <= 2) { const p = seasonAt(was, 12); if (p.id !== q.id) { if (wx.S.hold > 0) wx.S.seaWait = wx.S.seaWait || p.id; else ctx.emit('season:changed', { id: q.id, name: q.name, prev: p.id }); } }
      }
      // השלג של הסיפור יורד (פרק 8): "מתחיל הקיץ" מחכה עד שהוא נגמר
      if (wx.S.seaWait && !(wx.S.hold > 0)) { const q = seasonAt(ctx.clock.day, 12), prev = wx.S.seaWait; wx.S.seaWait = null; if (q.id !== prev) ctx.emit('season:changed', { id: q.id, name: q.name, prev }); }
      // רק כשיש ממה (כביש רטוב, או קשת שדועכת): lightAt בונה את כל טבלת האור מחדש בכל צעד
      if (rainbow > 0 || wx.S.wet > 0.02) { const t = rainbowTarget(wx.S, lightAt(ctx.clock.tod).sun.elevDeg); rainbow += (t - rainbow) * Math.min(1, dt / 3); if (rainbow < 0.003 && t < 0.003) rainbow = 0; } // תצוגה בלבד
      if (autoWeather) {
        const H = absHours();
        if (H >= wx.S.manualUntil) {
          const k = wx.slot(H); wx.S.byMission = false;
          const prev = wx.S.kind;
          // באמצע מירוץ או משימה על זמן לא מתחיל פתאום גשם: הכביש שמדדו עליו נשאר יבש. הלוח ממשיך כשהיא נגמרת
          if (k !== prev && (k === 'rain' || k === 'storm' || k === 'snow') && timedNow()) return;
          if (k !== prev && wx.set(k, 90)) ctx.emit('weather:changed', { kind: k, prev });
        }
      }
    },
    frame(alpha, real) {
      if (!renderer || lost) return;
      // r4-stall-doors: מסך מעבר אטום מכסה הכול — לא מציירים את העולם מאחוריו (וגם האיכות האוטומטית לא לומדת מהרגע הזה)
      if (ctx.engine && ctx.engine.covered && !ctx.sync) { lastWall = 0; return; }
      if (worldOff && (!ctx.sync || ctx.params.has('hide'))) { // ‎?hide — גם בבדיקות (צילומי התפריטים מהר יותר)
        lastWall = 0; if (bakeQ.length && bakeQ[0].inside) bakeOne(1 / 60); else if (offQ.length) offOne(); return; }
      onAutoFrame(real);
      // ?test&rstill — מציירים רק בצעדים של __TC3D (step/render), לא בכל פריים של הדפדפן: צילומים מהירים ב-SwiftShader
      if (still && real !== ctx.STEP) return;
      if (hold) return; // החלפת איכות: ממתינים לתוכניות (holdForPrograms)
      if (probe) probe.begin(real || ctx.STEP);
      if (envLate && !warming) bakeLate();
      const dt = Math.min(0.1, Math.max(0, real || 0));
      time += dt;
      frames++;

      if (shotJob) { const p = shotJob.pose; camera.position.set(p.x, p.y, p.z); camera.lookAt(p.lx, p.ly, p.lz); if (camera.fov !== p.fov || (p.near && camera.near !== p.near)) { camera.fov = p.fov; if (p.near) camera.near = p.near; camera.updateProjectionMatrix(); } }
      else if (override) {
        camera.position.set(override.x, override.y, override.z);
        if (override.ux !== undefined) camera.up.set(override.ux, override.uy, override.uz); // r8-park: רכבת ההרים — המצלמה נוטה עם הקרון
        camera.lookAt(override.lx, override.ly, override.lz);
        if (override.ux !== undefined) camera.up.set(0, 1, 0);
        if (override.fov && camera.fov !== override.fov) { camera.fov = override.fov; camera.updateProjectionMatrix(); }
      }
      updateView(dt);
      const key = camera.fov + ':' + camera.aspect + ':' + camera.near + ':' + camera.far;
      if (key !== camKey) { camKey = key; camera.updateProjectionMatrix(); shadows.updateFrustums(); }

      // ברקים (קישוט — מותר Math.random ב-frame)
      camera.getWorldDirection(waterFwd);
      bolts.update(dt, wx.S.kind === 'storm' && wx.S.t > BOLT_T && wx.S.cur.rain > 0.8 && interior === 0, Math.atan2(waterFwd.x, waterFwd.z), viewFov(), wx.S.cur.rain < 0.3 || wx.S.cur.flakes > 0.5);
      // גשם רגיל מהלוח: סופת ברקים רחוקה (הבהוב חלש; הרעם — audio/ambience.js)
      if (!ctx.test && wx.S.kind === 'rain' && wx.S.t > BOLT_T && interior === 0 && flakeK < 0.5) bolts.far(dt, Math.atan2(waterFwd.x, waterFwd.z), viewFov());
      flash = bolts.L.flash;

      seasonStep();
      SEASON_U.tcRain.value = wx.S.cur.flakes > 0.5 ? 0 : Math.min(1, wx.S.cur.rain);
      mistNow();
      applyLighting();
      if (dbg.size) applyDebug();
      // סריקת החומרים החדשים (מעבר על כל הסצנה) — כל 20 פריימים, בזמן הפנוי של הפריים (core/idle.js) ולא באמצעו
      // r4-stall-drive: כל סריקה עוברת על כל הסצנה (5–13 מ"ש יחד במחשב חלש, פעמיים בשנייה) — החומרים והצללים בפריימים נפרדים
      if (ctx.defer && !(ctx.sync ?? ctx.test)) {
        if (frames % 20 === 1) ctx.defer(scanMats, { key: 'render-scan', maxWaitMs: 500 });
        else if (frames % 20 === 11) ctx.defer(scanShadows, { key: 'render-scan-sh', maxWaitMs: 500 });
      } else if (frames % 20 === 1) scanAll();
      variants.sync();
      applyWet();

      water.follow(camera);
      if (frames % 15 === 1 || override) checkWater();
      water.uniforms.uTime.value = time;

      updateRain(dt);

      // צל המגע: צל סביבה — נשאר גם בצל, בעננים ובלילה (רק מעט חלש יותר)
      if (contact) contact.update(camera, dt, lerp(0.9, 0.78, L.night), wx.S.cur.fog);

      if (probe) probe.open();
      updateEnv(false);
      // בתוך מבנה (שכבת הפנים) השמיים האלה לא מצוירים — לא אופים; ביציאה, מאחורי מסך המעבר — כל הפאות מיד
      if (interior > 0 && !under) skyStale = true;
      else if (skyStale) { skyStale = false; if (sky.bakeAll) sky.bakeAll(renderer); } else if (sky.updateCache) {
        // במעבר מזג אוויר קצר — פאה בכל פריים (אחרת רואים מדרגת בהירות בין פאות הקובייה)
        for (let i = wx.S.t < 1 && wx.S.dur <= 30 ? 3 : 1; i > 0; i--) sky.updateCache(renderer);
      }
      sky.mesh.position.copy(camera.position);
      // הקופסה של השמיים בתוך camera.far (הפינות ב-0.87·scale; השיידר גם מצמיד את העומק ל-far)
      sky.mesh.scale.setScalar(Math.min(2000, camera.far * 1.1));
      // איכות נמוכה (סבב 3, מהירות): מפת הצל מצוירת כל פריים שני — בפריים שבינתיים גם המטריצות של מצלמת הצל לא
      // זזות, כך שהמפה והמטריצות תואמות (צל של בניין נשאר מדויק; צל של רכב בתנועה מאחר בפריים). רק כשהמצלמה כמעט
      // לא זזה מאז הציור האחרון של המפה (קפיצת מצלמה, טלפורט, צילום — מציירים מיד).
      const sm = renderer.shadowMap;
      if (sm.autoUpdate !== shAuto) shOwn = false; // מישהו מבחוץ (כלי מדידה) שולט — לא מתערבים
      if (probeNoShPass) { sm.autoUpdate = false; sm.needsUpdate = false; shAuto = false; }
      const skipSh = interior > 0 || probeNoShPass || indoorStill(dt) || (shOwn && quality === 'low' && FV.on && Math.min(FV.agl, FV.alt) > 100 && !override) || (shOwn && quality === 'low' && !shSkipped && camera.position.distanceToSquared(shCam) < 16);
      if (skipSh) { shSkipped = true; if (shOwn) { sm.autoUpdate = false; shAuto = false; } }
      else {
        shSkipped = false;
        if (shOwn) { sm.autoUpdate = true; shAuto = true; }
        shCam.copy(camera.position); shAge = 0; if (indoor) camera.getWorldDirection(shDirC);
        camera.updateMatrixWorld(); // CSM והבדיקה של מטילי הצל — לפי המצלמה של הפריים הזה (לא של הקודם)
        shadows.driving = driving();
        shadows.update(shadowDir(), lightC, curLight.int);
      }

      if (offQ.length && !probe) offOne();
      if (bakeQ.length && (interior === 0 || bakeQ[0].inside) && !shotJob && !probe) bakeOne(dt);
      renderer.info.reset();
      const hk = ctx.engine && ctx.engine.hook, hk0 = hk ? hk.city + hk.world : 0;
      const tDraw = hk ? performance.now() : 0;
      if (snap && snap.w) { const j = snap; snap = null; j.res(snapNow(j.w, dt)); }
      if (post && !dbg.has('nopost') && !probeNoPost) drawPost(dt);
      else if (under && interior > 0) { renderer.setRenderTarget(null); renderer.clear(); drawLive(); } else renderer.render(scene, camera);
      // ?test&budget: זמן הציור (ב-SwiftShader — המתנה ל-GPU בתוכנה), בלי עבודת city/world שרצה בתוכו
      if (hk) ctx.engine.drawMs = performance.now() - tDraw - (hk.city + hk.world - hk0);
      if (probe) probe.end();
      if (snap) { const j = snap; snap = null; let c = null; try { const d = renderer.domElement; c = document.createElement('canvas'); c.width = d.width; c.height = d.height; c.getContext('2d').drawImage(d, 0, 0); } catch (e) { ctx.warn('צילום: ' + (e && e.message)); } j.res(c); }
      if (shotJob && ++shotJob.n >= 3) { const j = shotJob; shotJob = null; let ok = false; try { ok = !!j.grab(); } catch (e) { ctx.warn('צילום הרחוב: ' + (e && e.message)); } photoBack(j); j.res(ok); }
      variants.flushAsync(camera); // חומרים שנולדו באמצע המשחק — הקומפילציה שלהם ברקע (variants.js)
      variants.pin(); // תוכניות שהודרו נשארות גם כשהמבנה שלהן משוחרר
      statsCache = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, gpu: gpuCost(skipSh) };
    },
    // קומפילציה מראש (נקרא מהליבה אחרי שכל המערכות עלו, לפני שמסך הטעינה נעלם) — precompile.js: הסצנה (גם אובייקטים
    // מוסתרים), חומרי העומק של הצל, וה-postfx — כדי שלא תהיה קומפילציית שיידר (= "קפיצה") באמצע נסיעה.
    // בכרטיס משולב בפעם הראשונה (המטמון של הדפדפן ריק) הקומפילציה ארוכה מ-15 שנ': מחכים עד 40 מאחורי מסך הטעינה, ולא
    // גומרים אותה בפריימים הראשונים של המשחק
    prewarmMs: 45000,
    // הגשה מוקדמת (r4-load): כל מה שכבר בסצנה נשלח לקומפילציה בזמן שהעיר מחכה ל-Worker; ה-prewarm עצמו מחכה לתוצאה
    // ‏?epart=1 (כבוי — ב-SwiftShader זה מאט; למדידה על כרטיס אמיתי): עוד לפני prewarmEarly, אחרי העולם, העיר והשחקן, מוגש מה שכבר
    // נבנה, והכרטיס מקמפל בזמן שהחוט הראשי בונה את השאר. מפתח התוכנית תלוי במספר האורות, ולכן ההגשה רואה את מספרם הסופי (LIGHTS)
    prewarmPart(id) {
      if (id === 'render') { if (ctx.params.get('slow1') !== '0' && renderer && !lost && !(ctx.sync ?? ctx.test) && ctx.engine.slowMeshes) partP = submitSlow().catch((err) => ctx.warn('הגשת התוכניות האיטיות נכשלה', err && err.message)); return; }
      if (ctx.params.get('epart') !== '1' || !PART_AFTER.has(id) || !renderer || lost || water.bare || !!(ctx.sync ?? ctx.test)) return;
      partP = (partP || Promise.resolve()).then(() => {
        applyLighting();
        camera.updateMatrixWorld();
        shadows.update(shadowDir(), lightC, curLight.int);
        return precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, submitOnly: true, part: partState, pick: splitLoad() ? shown : null });
      }).catch((err) => ctx.warn('קומפילציה חלקית נכשלה', err && err.message));
    },
    prewarmEarly() {
      return (early = (async () => {
        if (partP) await partP;
        if (!renderer || lost || water.bare || !!(ctx.sync ?? ctx.test)) return null;
        applyLighting();
        camera.updateMatrixWorld();
        shadows.update(shadowDir(), lightC, curLight.int);
        return precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, submitOnly: true, pick: splitLoad() ? shown : null });
      })());
    },
    async prewarm(onProgress = null) {
      if (!renderer || lost) return { ms: 0, programs: 0 };
      warming = true;
      try {
      if (early) await early.catch(() => null);
      if (normalP) { await normalP; normalP = null; } // מפת הגלים (water.js)
      if (maskP) { await maskP; maskP = null; }
      if (water.bare) bakeWater(null); // העולם לא הודיע world:loaded
      primeMask(null); // מה שלא נוצל (מצב בדיקה בונה מיד) — משתחרר
      applyLighting();
      camera.updateMatrixWorld();
      shadows.update(shadowDir(), lightC, curLight.int);
      if (post && post.warm) post.warm(); // הטון ישר לקנבס — כשהרזולוציה הדינמית מגיעה ל-100% (לפני ההמתנה של precompile)
      // כל השיידרים נשלחו ומכאן רק מחכים להם — החוט הראשי פנוי לעבודה של מי שרוצה להקדים (הסרט: ui/opening/index.js)
      let told = false;
      const waiting = (p) => { if (!told) { told = true; ctx.emit('render:waiting', {}); } if (onProgress) onProgress(p); };
      const res = await precompile({ renderer, scene, camera, post, variants, shadows, warn: ctx.warn, timeoutMs: 40000, onProgress: waiting, warm: !(ctx.sync ?? ctx.test), pick: splitLoad() ? shown : null });
      bakeLate();
      if (splitLoad()) { later = 1; variants.setPatient(true); } else dropSlow();
      if (!(ctx.sync ?? ctx.test) && ctx.params.get('acomp') !== '0') { live = true; variants.setAsync(true); }
      if (res.notReady) ctx.warn(`קומפילציה מראש: ${res.notReady} תוכניות עוד לא מוכנות אחרי ${res.ms} מ"ש`);
      ctx.log(`קומפילציה מראש: ${res.programs} תוכניות ב-${res.ms} מ"ש (סצנה +${res.scene}, צל +${res.depth}, postfx +${res.post})`);
      return res;
      } finally { warming = false; }
    },
    // אחרי הפריימים הראשונים שמאחורי מסך הטעינה: תוכניות שנוצרו רק בהם ועוד לא צוירו (core/main.js)
    warmRest() { if (!renderer || lost || (ctx.sync ?? ctx.test)) return 0; try { return warmDraw({ renderer, scene, camera, post }); } catch (e) { ctx.warn('ציור ראשון (השאר) — ' + (e && e.message)); return 0; } },
    save: () => wx.save(),
    load(s) { if (s) { const prev = wx.S.kind; wx.load(s); seaLast = null; seaKey = -1; if (wx.S.kind !== prev) ctx.emit('weather:changed', { kind: wx.S.kind, prev }); } },
    snapshot: () => ({
      webgl: !!renderer,
      quality,
      weather: wx ? wx.S.kind : 'clear', season: seasonAt(ctx.clock.day, ctx.clock.tod).id,
      wetness: wx ? Math.round(wx.S.wet * 1000) / 1000 : 0,
      sunElev: L ? Math.round(L.sun.elevDeg * 10) / 10 : 0,
      night: L ? Math.round(L.night * 100) / 100 : 0,
      env: !!envTarget,
      post: !!post,
      soft,
      weak,
      gpu: gpuName,
      logDepth: renderer ? !!renderer.capabilities.logarithmicDepthBuffer : false,
      reversedDepth: renderer ? !!renderer.capabilities.reversedDepthBuffer : false,
      shadowMats: shadows ? shadows.count() : 0,
      shadowCasters: shadows ? shadows.casterStats() : null,
      viewRange: Math.round(viewR),
      far: camera ? camera.far : 0,
      auto: !!(auto && !auto.lock),
      pipe: pipeName(), pipeFault: pipeOff, pipeChecks: guard ? guard.checks() : 0,
      inner: post && post.pipe ? { scale: post.innerScale, size: post.size() } : null,
      resScale: Math.round(resScale * 100) / 100,
      pixelRatio: renderer ? renderer.getPixelRatio() : 0,
      lostCount,
      restoredCount,
      autoHistory: auto ? auto.history() : [],
      calls: statsCache.calls,
      triangles: statsCache.triangles,
      gpuCost: statsCache.gpu || null,
      gpuProbe: probe ? probe.result() : null,
      waterRefl: water && water.reflStats ? water.reflStats() : null,
      waterSeen: seen ? seen.last() : null,
      lost,
    }),
    dispose() {
      for (const [t, type, fn, opt] of listeners) t.removeEventListener(type, fn, opt);
      listeners.length = 0;
      for (const [m, o] of wetMats) {
        if (m.color && o.color) m.color.copy(o.color);
        if (o.rough != null) m.roughness = o.rough;
        if (o.env != null) m.envMapIntensity = o.env;
      }
      wetMats.clear();
      try { probe && probe.dispose(); } catch { /* */ }
      try { shadows && shadows.dispose(); } catch { /* */ }
      try { contact && contact.dispose(); } catch { /* */ }
      try { guard && guard.dispose(); } catch { /* */ }
      try { post && post.dispose(); } catch { /* */ }
      try { water && water.dispose(); } catch { /* */ }
      try { rain && rain.dispose(); } catch { /* */ }
      try { sky && sky.dispose(); } catch { /* */ }
      try { cubeRT && cubeRT.dispose(); envBake && envBake.dispose(); } catch { /* */ }
      if (scene) scene.environment = null;
      uninstallAtmosphere();
      uninstallTone();
      if (keep) keep.dispose();
      clearTimeout(lostTimer);
      if (overlay) { overlay.remove(); overlay = null; }
      if (vignetteEl) { vignetteEl.remove(); vignetteEl = null; }
      if (renderer) {
        renderer.domElement.remove();
        renderer.dispose();
        // משחררים את ההקשר מיד (אחרת הוא נשאר בזיכרון ה-GPU עד איסוף זבל — לצד ההקשר של הגיבוי)
        try { renderer.forceContextLoss(); } catch { /* */ }
        renderer = null;
      }
    },
    api,
  };
}

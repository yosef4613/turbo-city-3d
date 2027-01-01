// השחקן והמצלמה (player) — המערכת המלאה. החוזה: PLAN.md סעיף 12.6.
// יוסף יהודה: דמות בקוד (character.js) עם אנימציה פרוצדורלית (body.js מעל animator.js), תנועה ברגל (foot.js),
// כניסה/יציאה מרכב עם פתיחת דלת (seat.js; הדלת — vehicles.setDoor אם קיים), ומצלמות (camera.js).
// מצבים פנימיים: foot · enter (גישה לדלת → פתיחה → ישיבה) · drive · exit. ‏mode() החוזי: 'drive' מרגע enter, 'foot' מרגע exit.
// הכול בסימולציה (update) דטרמיניסטי; frame — רק ציור ומצלמה. מקשים: WASD, Shift ריצה, רווח קפיצה (ברכב — בלם; S — בלם יד ורוורס),
// E או Enter — כניסה/יציאה (F — תפריט המקום / פעולה במשימה, לא כאן), C מצלמה, Q מבט לאחור, עכבר — סיבוב (נעילת סמן בלחיצה על המשחק).
import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle, angleLerp, headingOf } from '../../core/util.js';
import { takePrebuilt } from '../../core/prebuild.js';
import { buildCharacter, characterSteps, prepHumans, YOSEF } from './character.js';
import { createWardrobe } from './wardrobe.js';
import { closetMenu } from './wardrobe_menu.js';
import { createBag, bagOpts } from './bag.js'; // התיק שקנה: ביד, על הגב או בתא המטען
import { belongings } from '../../shared/belongings.js';
import { offload } from '../../core/interior_offload.js';
import { breathe } from '../../core/interior_loader.js';
import { createSurface } from './surface.js'; // גובה המשטח שרואים (מדרכה, כביש, רחבה) מעל הגובה הפיזי — שהנעליים לא יהיו קבורות
import { SEAT, GAIT } from './animator.js';
import { createBody } from './body.js'; // התנוחה של יוסף: כל המצבים והשכבות (מעברים, נעילת כפות, מבט, דיבור, טלפון)
import { HOLD, ACTION_RATE, CUSTOM, holdAt } from './action_pose.js'; // תנוחות פעולה במשימות (מרימים, בודקים, מתקינים)
import { createFoot, stepFoot, steerTo, savePrev, FOOT } from './foot.js';
import { volumeFloor, volumeMove, volumeRay, volumeAt } from '../../shared/volumes.js'; // r4-fortress: מקומות עם כמה מפלסים (מגדל השעון, המבצר)
import { driveRig, seatGeometry, setDoor, enterFrame, exitFrame, exitDoor, ENTER, EXIT, HURRY } from './seat.js';
import { createCameraRig, DRIVE_MODES } from './camera.js';
import { createFlyover } from './flyover.js';
import { createRescue } from './rescue.js';
import { createOnePass } from './onepass.js'; // r3-interior-cam: יוסף בקריאת ציור אחת בתוך מבנים // r9-wasted: פינוי לבית החולים, R לרכב תקוע
import { meshProxy } from '../../shared/mesh_proxy.js';

const POI_RADIUS = 30;
const ENTER_RADIUS = 5;
const ANIM_ENTER_MAX = 7; // רחוק מזה — כניסה מיידית (api של משימות)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export default function createPlayer() {
  let ctx = null;
  let state = 'drive'; // foot | enter | drive | exit
  let vid = null; // הרכב של השחקן (גם בזמן כניסה/יציאה)
  let controlEnabled = true;
  let hiddenBy = false; // r3-cablecar: הדמות מוסתרת בזמן נסיעה ברכבל (היא בתוך הקרון, והמצלמה שם)
  let geo = null; // גאומטריית המושב של הרכב הנוכחי
  let hatted = false; // כובע עם כתר על הראש: ברכב נמוך יושבים 6 ס"מ נמוך יותר (ראו placeCharacter)
  let seqT = 0, prevSeqT = 0; // זמן ברצף הכניסה/היציאה
  let approach = null; // נקודות דרך אל הדלת
  let pendingExit = false;
  // ממהרים (כוכבי משטרה, או שלב עם שעון): אותה תנועה, מהר — ‏0.8 שנ' עד שאפשר לנסוע. נקבע כשמתחילים להיכנס או לצאת
  let seqRate = 1;
  function hurryRate() {
    try { if ((ctx.api('police').wanted() || 0) > 0) return HURRY; const a = ctx.api('missions').active(); if (a && a.timeLeft != null) return HURRY; } catch { /* מערכת בגיבוי */ }
    return 1;
  }
  // צליל הדלת בזמן התנועה שלה (audio: 'vehicle:door')
  let doorOpenSnd = null;
  function doorSound(id, a) { if (a > 0.02 && doorOpenSnd !== id) { doorOpenSnd = id; ctx.emit('vehicle:door', { vid: id, open: true }); } else if (a <= 0.02 && doorOpenSnd === id) { doorOpenSnd = null; ctx.emit('vehicle:door', { vid: id, open: false }); } }
  const shutDoor = (id, a) => { closingDoor = { vid: id, t: 0, a }; }; // נסגרת ברצף מהמקום שהיא בו
  let closingDoor = null; // הדלת נסגרת לבד אחרי יציאה שנקטעה בהליכה
  let approachT = 0, approachStall = 0, seqStartYaw = 0;
  let yOff = 0;
  let loan = null; // { vid, x, z, heading } — רכב מושאל, והמקום שחוזרים אליו (save)
  let camIdx = 0; // מצב המצלמה ברכב (DRIVE_MODES)
  let lastCamEv = null;
  let simT = 0;
  let steerS = 0, prevSteerS = 0;
  const foot = createFoot();
  const cam = { yaw: 0, pitch: -0.2, mouseDX: 0, mouseDY: 0, idle: 99 };
  let guided = null; // הליכה קצרה לבד אל נקודת עבודה (api.guide)
  const NO_STEP = { jumped: false, landed: 0 };
  let cut = null; // {x,y,z,lx,ly,lz,fov,t,duration,then}
  let fly = null;
  // w68-scene: יוסף בסצנה (missions/scenes.js) — הולך כמה צעדים, מסתובב ומביט. עובד רק כשהשליטה נעולה וברגל
  const stg = { go: false, x: 0, z: 0, t: 0, look: false, lx: 0, ly: 0, lz: 0, turning: false, yaw: 0, pitch: 0 };
  const near = new Set();
  let poiTick = 0, distTick = 0, district = null;
  let char = null, body = null;
  const root = new THREE.Group();
  root.name = 'player';
  const charGroup = new THREE.Group();
  charGroup.name = 'yosef-root';
  const contact = charGroup.userData.contact = { k: 1, y: 0 };
  root.add(charGroup);
  // פעולה במשימה (action_pose.js): kind — התנוחה, k — המשקל (נכנס ויוצא בעדינות), prop — חפץ בידיים (ילד של הקבוצה של יוסף)
  const act = { kind: null, want: null, k: 0, prop: null, box: null, dx: 0, dy: 0, dz: 0, ry: 0 };
  const holdP = { x: 0, y: 0, z: 0 };
  // האוזניות (מכונה 92): on — דלוקות (audio, radio:listening) · shown — על הראש עכשיו · g — תנועת היד (שניות מהתחלתה; ‎-1 — אין)
  const phones = { on: false, shown: false, g: -1 };
  const PH_T = 0.85, PH_AT = 0.36; // משך התנועה, והרגע שבו האוזניות עולות / יורדות
  const onListen = (e) => { phones.on = !!(e && e.headphones); };
  const rig = createCameraRig();
  const rescue = createRescue({ exitNow: () => exit(true) });
  // דיבור ומבט (שיחות, טלפון): speakUntil — יוסף מדבר עד הזמן הזה (sim) · look3 — נקודה בעולם שמסתכלים עליה · phoneUntil — שיחת טלפון ליד האוזן
  let speakUntil = -1, speakVid = null, look3 = null, listening = false, phoneUntil = -1, phone = null, lastBodyT = 0;
  // נהיגה: תאוצה קדימה ולצד (מ/ש², מוחלקות) — לתנועת הגוף
  let accS = 0, latS = 0, prevV = 0, prevVh = 0, wheelS = 0;
  let canvasEl = null;
  let envTex = null, envCheck = 0;
  let crewed = false; // false | true | 'helm' — יוסף על סיפון של סירה שמישהו אחר נוהג בה (api.setCrewed)
  let pup = null; // r3-interior-cam: יוסף בתוך מבנה (api.puppet)
  let bag = null;
  let onePass = null; // החומר האחד של יוסף בתוך מבנים (3 קריאות → 1)
  const matOf = () => char.material;
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };
  const onCollision = (e) => { if (e && e.vid === vid && state === 'drive') rig.kick(clamp(e.impulse / 40, 0.05, 0.8)); };
  const onProp = (e) => { if (e && e.vid === vid && state === 'drive') rig.kick(clamp(e.dv * 0.18, 0.05, 0.4)); };
  const onLanded = (e) => { if (e && e.vid === vid && state === 'drive') rig.kick(clamp((e.airtime || 0) * 0.35, 0.05, 0.5)); };
  const onMouseDown = () => {
    if (ctx.test) return;
    const core = ctx.api('core');
    if (core.mode && core.mode() !== 'play') return;
    ctx.input.requestPointerLock(canvasEl);
  };

  const V = () => ctx.api('vehicles');
  const W = () => ctx.api('world');
  // r4-inside-towers: "מרפסת" גבוהה בעולם האמיתי (גג המלון, מרפסת המגדלור, גשר התאומים): כל עוד היא פעילה, יוסף עומד רק עליה.
  // { ground(x, z) → גובה או null (מחוץ למרפסת — נעצרים בקצה, כמו בשפת המים) } — rooms/highdeck.js
  let platform = null, platY = null;
  let aloft = null; // r9-sky: יוסף במצנח, בסל או בספינת האוויר — המקום שלו נקבע במערכת sky, והוא לא הולך ולא נופל
  let testHole = null; // רק ב-?test (tests/player/unstuck.mjs): "בור" בקרקע — מדמה נפילה מתחת לשטח
  // (r4-bridges) y — גובה הרגליים של מי ששואל: סיפון שגבוה מהן ביותר מ-2.2 מ' הוא "תקרה" — עומדים על מה שמתחתיו (קודם: קפיצה אל הגשר)
  // (r4-fortress) yIn — הגובה לבחירת הרצפה במקום עם כמה מפלסים (המצלמה: הגובה שלה, לא של השחקן); בלי גובה — מפלס הכניסה
  const UNDER = 2.2;
  const ground = (x, z, y, yIn = y) => {
    if (testHole && (x - testHole.x) ** 2 + (z - testHole.z) ** 2 < testHole.r * testHole.r) return -80;
    if (platform && state === 'foot') { const y = platform.ground(x, z); if (y != null) platY = y; if (platY != null) return platY; } // נדחפים אל מעבר לשפה — נשארים בגובה המרפסת, לא נופלים
    const w = W();
    if (y != null) {
      let h = w.heightAt(x, z);
      const top = w.raycastGround(x, z);
      if (Number.isFinite(top) && (top <= y + 1.2 || !Number.isFinite(h))) return volumeFloor(x, z, yIn, top); // גם כאן שואלים את המפלסים: בלי זה אי אפשר לעלות במגדל השעון ובמבצר
      const dk = w.deckAt ? w.deckAt(x, z) : null;
      if (dk != null && dk > h && dk <= y + 1.2) h = dk;
      return volumeFloor(x, z, yIn, Number.isFinite(h) ? h : 0);
    }
    let g = w.raycastGround(x, z);
    if (!Number.isFinite(g)) g = w.heightAt(x, z);
    if (y !== undefined && g > y + UNDER) { const h = w.heightAt(x, z), d = w.deckAt ? w.deckAt(x, z) : null; g = d != null && d > h && d <= y + UNDER ? d : h; }
    return volumeFloor(x, z, yIn, Number.isFinite(g) ? g : 0);
  };
  const NO_BOXES = [];
  const vlist = [], vnear = [], vtall = [];
  const env = {
    ground,
    move: volumeMove,
    water: (x, z, y) => {
      if (platform) return platform.ground(x, z) == null;
      const w = W();
      if (!w.isWater(x, z)) return false;
      { const q = volumeAt(x, z); if (q && q.field && q.field.dry && q.field.dry(x, z, y)) return false; } // r7-trains: רציף, קרון שנוסע מעל הנהר
      // (r4-bridges) על סיפון של גשר (הרגליים בגובה שלו) — הולכים גם מעל מים עמוקים; מתחתיו — לא
      if (y !== undefined) { const b = ctx.api('city').heightOnRoad(x, z); if (b != null && b > (w.waterLevel(x, z) || 0) + 0.6 && y > b - 1.2) return false; }
      if (w.deckAt && w.deckAt(x, z) != null) return false; // על רציף — הולכים
      // מים עמוקים שאין מעליהם משהו לעמוד עליו. y — הגובה הנוכחי: סיפון שגבוה ממנו ביותר מ-1.2 מ' הוא "תקרה" (כמו ב-ground)
      const h = w.heightAt(x, z);
      if (Number.isFinite(h) && h >= (w.waterLevel(x, z) || 0) - 0.45) return false;
      // גשר, אי בנוי, מזח, שובר גלים — raycastGround כולל אותם (city.heightOnRoad ו-deckAt)
      const d = w.raycastGround(x, z);
      return !(d > (w.waterLevel(x, z) || 0) + 0.2 && (y == null || d <= y + 1.2));
    },
    boxes: (x, z, r, y, seg) => { // seg — רק קופסאות שנוגעות במלבן הזה (קרן המצלמה) · y — גובה הרגליים (מתחת לגשר "כאן" הוא הקרקע ולא הסיפון)
      if (platform) return platform.boxes || NO_BOXES;
      const list = ctx.api('city').collidersNear(x, z, r) || [];
      if (!list.length) return NO_BOXES;
      const out = []; let here = NaN;
      for (const b of list) {
        if (seg && (b.minX > seg.x1 || b.maxX < seg.x0 || b.minZ > seg.z1 || b.maxZ < seg.z0)) continue;
        if (typeof b.id === 'string' && b.id.startsWith('vol:')) continue; // הולך הרגל נכנס — הקירות עצמם ב-volumes
        // (r4-bridges) מעקות ועמודים של גשרים (rail) — עם גובה מוחלט: לא חוסמים את מי שהולך מתחת לסיפון או מעל לעמוד
        if (b.rail && Number.isFinite(b.y0) && Number.isFinite(b.y1)) { out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: b.y0, top: b.y1 }); continue; }
        if (here !== here) here = ground(x, z, y);
        if (b.y1 < here - 1) continue; // כולה מתחת למשטח שהולכים עליו (עמוד של גשר מתחת לסיפון)
        const base = ground((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
        out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: base - 5, top: base + (b.h || 8), exact: !!b.exact });
      }
      return out;
    },
    polys: (x, z, r) => { const C = ctx.api('city'); return platform || !C.polysNear ? NO_BOXES : C.polysNear(x, z, r); }, // הקיר המדויק של הבניינים
    vehicles: (x, z) => {
      // כל כלי הרכב שנוגעים בנו (קודם — רק הקרוב ביותר לפי המרכז, עד 7 מ': דרך הקצה של משאית או בין שני רכבים צמודים עברו)
      const Va = V(), list = Va.listInto ? Va.listInto(vlist) : Va.list();
      vnear.length = 0;
      // בלי שליטה (בתוך מבנה, סצנה) הגוף עומד ליד הדלת: רכב לא גורר אותו. קודם ניידת שעלתה על המדרכה הזיזה אותו 6 מ' והוציאה מהמבנה
      if (!controlEnabled) return vnear;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (v.id === vid && state !== 'foot') continue;
        const d2 = (v.x - x) ** 2 + (v.z - z) ** 2;
        if (d2 > 400) continue;
        const s = specOf(v.type);
        if (!s || !(s.len < 40) || d2 > (s.len / 2 + 2) ** 2) continue;
        vnear.push({ x: v.x, y: v.y, z: v.z, heading: v.heading, len: s.len, w: s.w, h: s.h });
      }
      const Tr = ctx.api('traffic');
      if (Tr && Tr.trainsNear) Tr.trainsNear(x, z, 14, vnear); // קרונות הרכבת
      return vnear;
    },
    // רכבים גבוהים ליד המצלמה (camera.js) — גם הרכב שיוסף נכנס אליו עכשיו
    tall: (x, z) => {
      const Va = V(), list = Va.listInto ? Va.listInto(vlist) : Va.list(); vtall.length = 0;
      for (let i = 0; i < list.length; i++) {
        const v = list[i]; if ((v.x - x) ** 2 + (v.z - z) ** 2 > 200) continue;
        const s = specOf(v.type); if (s && s.kind !== 'boat' && s.h > 1.9 && s.len < 20) vtall.push({ x: v.x, y: v.y, z: v.z, heading: v.heading, len: s.len, w: s.w, h: s.h });
      }
      return vtall;
    },
    raycast: (o, d, far) => {
      const r = ctx.api('city').raycast({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }, far);
      const hit = r && r.point && !(typeof r.id === 'string' && r.id.startsWith('vol:')) ? r : null;
      let t = volumeAt(o.x, o.z, far + 1) ? volumeRay(o, d, far) : Infinity;
      // הבתים (home) לא נמצאים ברשת של העיר — שהמצלמה לא תיכנס לקירות שלהם (r4-gfx-inside2)
      let H = null; try { H = ctx.api('home'); } catch (e) { /* */ }
      const h = H && H.camHit ? H.camHit(o, d, Math.min(far, t, hit ? hit.distance : Infinity)) : null;
      if (h != null) t = Math.min(t, h);
      let W = null; try { W = ctx.api('farm'); } catch (e) { /* */ }
      const w = W && W.camHit ? W.camHit(o, d, Math.min(far, t, hit ? hit.distance : Infinity)) : null; if (w != null) t = Math.min(t, w); // מבני החווה
      if (t < Infinity && !(hit && hit.distance <= t)) return { point: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, distance: t };
      return hit;
    },
  };

  // קיר מדויק בכיוון ההליכה (foot.js), או null. בתוך הבניין (גג מעל הראש) — null, כדי לא לחסום יציאה
  const _wo = { x: 0, y: 0, z: 0 }, _wd = { x: 0, y: 0, z: 0 }, UPV = { x: 0, y: 1, z: 0 };
  env.wall = (x, y, z, dx, dz, far) => {
    const C = ctx.api('city');
    _wo.x = x; _wo.y = y; _wo.z = z; _wd.x = dx; _wd.z = dz;
    const h = C.raycast(_wo, _wd, far);
    if (h && typeof h.id === 'string' && h.id.startsWith('vol:')) return null; // מגדל השעון, המבצר: הקירות עצמם ב-volumes, והפתח פתוח
    return h && h.point && !C.raycast(_wo, UPV, 400) ? h : null;
  };

  // ---------- עזרים ----------
  // "חניה" בזמן כניסה/יציאה/בלי שליטה: בולמים רק כשנוסעים. בעמידה — בלם יד בלבד, כי אצל נהג 'player'
  // בלם מוחזק בעמידה = הילוך אחורי (vehicles/physics) — והרכב היה זוחל אחורה מהדמות.
  const PARK_MOVING = Object.freeze({ throttle: 0, brake: 1, steer: 0, handbrake: 1, boost: 0 });
  const PARK_STILL = Object.freeze({ throttle: 0, brake: 0, steer: 0, handbrake: 1, boost: 0 });
  const keyCtl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, keys: 1, foot: 0 };
  function park(v) {
    return v && Math.abs(v.speed) > 0.9 ? PARK_MOVING : PARK_STILL;
  }
  function vehObj() { return vid ? V().object3d(vid) : null; }
  // r6-cpu: מאגרים קבועים לפריים של המצלמה
  const _tel = {}, _car = {}, EYE0 = Object.freeze({ x: -0.4, y: 1.2, z: 0.1 });
  const _cut = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 55 };
  const _info = { mode: '', dt: 0, env: null, lookBack: false, mouse: { dx: 0, dy: 0, active: false }, car: null, foot: {}, cut: null, blendDur: undefined };
  const specs = new Map();
  function specOf(type) {
    if (specs.has(type)) return specs.get(type);
    const sp = V().spec(type) || null;
    if (sp) specs.set(type, sp);
    return sp;
  }
  function carPose() {
    const v = vid && V().get(vid);
    return v || null;
  }
  // נקודה מקומית של הרכב → עולם (לפי מצב הסימולציה, לא לפי האובייקט המצויר)
  function carToWorld(v, lx, lz) {
    const s = Math.sin(v.heading), c = Math.cos(v.heading);
    // מקומי: X ימינה, Z אחורה. ימין בעולם = (cos h, sin h), אחורה = (‎-sin h, cos h)
    return { x: v.x + lx * c - lz * s, z: v.z + lx * s + lz * c };
  }

  // r6-cpu: positionInto(out) — אותם שדות כמו position(), לתוך אובייקט של הקורא (בלי הקצאה; נקרא כמה פעמים בכל צעד
  // מ-traffic, police, missions, audio, ui). הרכב נקרא דרך vehicles.getInto (אם קיים)
  const _pv = {};
  function carNow(id) {
    const Va = V();
    return Va.getInto ? Va.getInto(id, _pv) : Va.get(id);
  }
  function positionInto(o) {
    if (state === 'drive' && vid) {
      const v = carNow(vid);
      if (v) { o.x = v.x; o.y = v.y; o.z = v.z; o.heading = v.heading; o.speed = v.speed; o.kmh = v.kmh; return o; }
    }
    if ((state === 'enter' || state === 'exit') && vid && geo) {
      const v = carNow(vid);
      if (v && (state === 'exit' || !approach)) {
        const fr = state === 'enter' ? enterFrame(geo, seqT) : exitFrame(geo, seqT);
        const w = carToWorld(v, fr.rootX, fr.rootZ);
        o.x = w.x; o.y = lerp(v.y + fr.rootY, ground(w.x, w.z, v.y), fr.ground); o.z = w.z; o.heading = wrapAngle(v.heading + fr.head); o.speed = 0; o.kmh = 0;
        return o;
      }
    }
    o.x = foot.x; o.y = foot.y; o.z = foot.z; o.heading = foot.heading; const go = state === 'enter' ? 0 : foot.speed; /* בדרך אל הדלת: מד המהירות הוא של הרכב, והוא עומד */ o.speed = go; o.kmh = Math.round(Math.abs(go) * 3.6);
    return o;
  }
  function position() { return positionInto({}); }

  function emitCam() {
    const m = cameraMode();
    if (m !== lastCamEv) { lastCamEv = m; ctx.emit('player:camera', { mode: m }); }
  }

  function cameraMode() {
    if (fly || cut) return 'cut';
    if (state === 'foot') return 'foot';
    if (state === 'enter' && (approach || seqT < ENTER.open)) return 'foot';
    if (state === 'exit' && seqT > EXIT.out * 0.7) return 'foot';
    return DRIVE_MODES[camIdx];
  }

  const isAir = (v) => { const sp = v && V().spec(v.type); return !!sp && sp.kind === 'air'; }; // r5-fly (vehicles/air)
  const isBoat = (v) => { const sp = v && V().spec(v.type); return !!sp && sp.kind === 'boat'; };
  // r5-boats: סירה גדולה — המרכז שלה רחוק מהמזח (יאכטה 18 מ' — 9 מ' ויותר): הקרובה שהדופן שלה עד 2.4 מ' מיוסף
  function boatBeside() {
    let best = null, bd = 2.4;
    for (const o of V().list()) {
      if (o.driver !== 'none' || (V().isLocked && V().isLocked(o.id)) || (o.x - foot.x) ** 2 + (o.z - foot.z) ** 2 > 225 || !(isBoat(o) || (isAir(o) && V().air.afloat && V().air.afloat(o.id)))) continue; // r9-planes: גם מטוס ים שצף ליד המזח
      const sp = V().spec(o.type), c = Math.cos(o.heading), s = Math.sin(o.heading), dx = foot.x - o.x, dz = foot.z - o.z;
      const d = Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - sp.w / 2), Math.max(0, Math.abs(-dx * s + dz * c) - sp.len / 2));
      if (d - (isAir(o) ? 1.5 : 0) < bd) { bd = d; best = o.id; } // מטוס ים: החרטום ארוך, עולים אליו מקצה המזח
      // הסירה שירדו ממנה לחוף: landNear מוריד מעד 11 מ', והדרך חזרה במים או מעבר למעקה. בלי זה היא נשארת לנצח מחוץ להישג יד
      else if (!best && (o.id === lastVid || ctx.api('boats').leftHere?.(o.id)) && Math.hypot(o.x - foot.x, o.z - foot.z) < 13) best = o.id;
    }
    return best;
  }
  // יבשה (חוף/מזח) — הקרקע (כולל סיפון/מזח) לא מתחת למים
  const dry = (x, z, y) => ground(x, z, y) > (W().waterLevel(x, z) || 0) + 0.05; // (r4-bridges) y — גובה הסירה: סיפון שמעליה הוא לא חוף
  // נקודת יבשה ליד הסירה (עד 9 מ' מהדופן) — לשם יורדים. אין — null
  // עולים מהסירה אל רציף גבוה (הדק במרינה 1.5 מ׳ מעל המים): המדרגה מותרת עד PIER_UP + 1.2. גשר גבוה יותר — עדיין לא חוף
  const PIER_UP = 1.4;
  function landNear(v) {
    const top = v.y + PIER_UP;
    const sp = specOf(v.type) || { len: 6 }, c = Math.cos(v.heading), s = Math.sin(v.heading), far = Math.max(10, sp.len / 2 + 2.6); // r6-moored: יאכטה ארוכה שהחרטום שלה אל הרציף
    for (let r = 1.5; r <= far; r += 0.75) {
      let best = null;
      for (let k = 0; k < 24; k++) {
        const a = v.heading + (k / 24) * Math.PI * 2;
        const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
        if (r > 10 && Math.abs((x - v.x) * c + (z - v.z) * s) > sp.w / 2 + 2.6) continue;
        if (dry(x, z, top)) { const d = Math.hypot(x - v.x, z - v.z); if (!best || d < best.d) best = { x, z, d }; }
      }
      if (best) {
        // צעד נוסף פנימה — לא על השפה ממש
        const dx = (best.x - v.x) / best.d, dz = (best.z - v.z) / best.d;
        const x2 = best.x + dx * 1.2, z2 = best.z + dz * 1.2;
        return dry(x2, z2, top) ? { x: x2, z: z2 } : best;
      }
    }
    return null;
  }
  let noExitT = -99, landT = -99, landOk = false;
  const mine = []; // הרכבים שנהגו בהם (עד 4, האחרון בסוף): מי מהם שחונה קרוב נשמר גם הוא — קודם רק האחרון, ומי שעבר לגרר של המשימה מצא אחרי הטעינה שהרכב שלו נעלם
  let lastVid = null; // הרכב האחרון שנהגו בו — נשמר גם כשיוסף ברגל לידו

  // ---------- r4 (ביקורת הנהיגה): איפה עומדים כשיוצאים ----------
  // קודם — תמיד הצד השמאלי, גם כשיש שם קיר, מעקה, רכב או מים: יוסף הופיע בתוך הבניין (ונדחף לצד אחר שלו), ובכניסה חזרה
  // הלך 6 שניות אל דלת שחסומה בקיר
  function standable(v, x, z) {
    if (env.water(x, z) || Math.abs(ground(x, z) - v.y) > 1.3) return false;
    // קיר בין הרכב לנקודה (הקירות המדויקים; קופסאות ההתנגשות של בניין מסובב קטנות ממנו בעד 3 מ')
    const rx = x - v.x, rz = z - v.z, rl = Math.hypot(rx, rz) || 1;
    if (env.raycast({ x: v.x, y: v.y + 1, z: v.z }, { x: rx / rl, y: 0, z: rz / rl }, rl + 0.35)) return false;
    for (const b of env.boxes(x, z, 1)) if (v.y < b.top - 0.1 && v.y + 1.9 > b.bottom && x > b.minX - 0.3 && x < b.maxX + 0.3 && z > b.minZ - 0.3 && z < b.maxZ + 0.3) return false;
    for (const o of V().list()) {
      if (o.id === v.id || Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12 || Math.abs(o.y - v.y) > 2.5) continue;
      const sp = V().spec(o.type);
      const c = Math.cos(o.heading), s = Math.sin(o.heading), dx = x - o.x, dz = z - o.z;
      if (sp && Math.abs(dx * c + dz * s) < sp.w / 2 + 0.3 && Math.abs(-dx * s + dz * c) < sp.len / 2 + 0.3) return false;
    }
    return true;
  }
  // המקום שמאחורי קצה הדלת תפוס (רכב שחונה מאחור) — עומדים מול המושב, לפני שמוותרים על הדלת
  const doorFree = (v, g) => {
    const w = carToWorld(v, g.door.x, g.door.z); if (standable(v, w.x, w.z)) return true;
    if (!g.real) return false;
    const z = g.seat.z + 0.12, q = carToWorld(v, g.door.x, z); if (!standable(v, q.x, q.z)) return false;
    g.door.z = z; return true;
  };
  // הנקודה הפנויה הקרובה סביב הרכב כשהדלת חסומה: הצד השני, אחורה, קדימה, ואז בטבעות. null — הכול חסום
  function altExit(v, g) {
    const hx = g.halfW + 0.55, hz = g.len / 2 + 0.7;
    for (const [lx, lz] of [[hx, g.door.z], [-hx, g.len * 0.3], [hx, g.len * 0.3], [0, hz], [0, -hz]]) {
      const w = carToWorld(v, lx, lz);
      if (standable(v, w.x, w.z)) return w;
    }
    for (let r = hz + 1; r < hz + 8; r += 1.2) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = v.x + Math.sin(a) * r, z = v.z - Math.cos(a) * r;
      if (standable(v, x, z)) return { x, z };
    }
    return null;
  }

  // (r6-bikes) מה E יעשה ליד אופניים: {rack: i} — לקחת מהמתקן · {vid} — אופניים שעומדים כאן · null — לא אופניים.
  // רכב אחר שקרוב יותר (או משימה שמחכה כאן) קודם
  const enterable = (v) => (v.driver === 'none' || v.driver === 'ai') && Math.abs(v.y - foot.y) < 3.5 && !(V().isLocked && V().isLocked(v.id));
  const soft = (t) => t === 'bicycle' || t === 'horse'; // בלי דלתות: עולים ויורדים ישר (סוס — r8-herd)
  let bikeAt = 0, bikeShown = false;
  function bikeOffer() {
    const C = ctx.api('city');
    const id = V().nearest(foot.x, foot.z, ENTER_RADIUS, enterable);
    const v = id ? V().get(id) : null;
    let dv = 1e9;
    if (v) { const sp = specOf(v.type); dv = Math.hypot(v.x - foot.x, v.z - foot.z) - (soft(v.type) || !sp ? 0 : (sp.w || 1.85) / 2); }
    const r = C.bikeRackNear ? C.bikeRackNear(foot.x, foot.z, 2.2) : null;
    if (r && Math.abs(r.y - foot.y) < 1.2 && Math.hypot(r.x - foot.x, r.z - foot.z) < dv && !missionHere()) return { rack: r.i };
    return v && soft(v.type) ? { vid: id, horse: v.type === 'horse' } : null;
  }
  // E ייכנס עכשיו לרכב? אותו סדר כמו הכניסה עצמה, בלי ליצור ובלי לשחרר כלום (שורת המקשים)
  function canGetIn() {
    if (state === 'exit') return true; // יורד עכשיו: הרכב לידו
    if (state !== 'foot' || !controlEnabled || guided || pup || cut || fly) return false;
    const id = V().nearest(foot.x, foot.z, ENTER_RADIUS, enterable), v = id && V().get(id);
    if (v && isAir(v)) return V().air.canEnter(id, true).ok ? 'לעלות ולטוס' : false;
    if (id || boatBeside()) return true;
    const C = ctx.api('city'); return !!(!missionHere() && C.parkedLook && C.parkedLook(foot.x, foot.z));
  }
  function missionHere() {
    const M = ctx.api('missions'), a = M && M.active ? M.active() : null;
    if (!a) return false;
    if (a.scene || a.intro) return true;
    if (a.needVid) { const u = V().get(a.needVid); if (u && Math.hypot(u.x - foot.x, u.z - foot.z) < 12) return true; }
    return !!(a.target && Math.hypot(a.target.x - foot.x, a.target.z - foot.z) < 8);
  }
  function bikeHint(on) {
    if (on === bikeShown) return;
    bikeShown = on; const hs = on === 'horse';
    const U = ctx.api('ui');
    if (U.promptLow) U.promptLow(on ? { keys: ['E'], text: hs ? 'לעלות על הסוס' : 'לרכוב על האופניים' } : null);
  }

  // כניסה. instant — בלי אנימציה (משימות, טעינה, התחלה)
  function enter(id, instant = false) {
    const v = id && V().get(id);
    if (!v) return false;
    if (state === 'drive' && vid === id) return true;
    const air = isAir(v);
    if (air && !instant) { const r = V().air.canEnter(id); if (!r.ok) { if (r.why) ctx.api('ui').toast(r.why, { kind: 'warn', ms: 3200 }); return false; } }
    foot.pace = 1;
    if (state === 'drive' || state === 'enter') return false;
    const fromExit = state === 'exit';
    const d = Math.hypot(v.x - foot.x, v.z - foot.z);
    vid = id;
    lastVid = id;
    { const g = V().get(id), i = mine.indexOf(id); if (i >= 0) mine.splice(i, 1); if (g && !isAir(g) && !isBoat(g) && !(V().isTool && V().isTool(id))) mine.push(id); if (mine.length > 4) mine.shift(); }
    geo = seatGeometry(V(), id);
    V().setDriver(id, 'player');
    V().setControls(id, park(v));
    pendingExit = false;
    // סירה — עולים ישר (אין דלת, והדרך "מסביב" עוברת במים)
    // דלת חסומה (צמוד לקיר/לרכב) — נכנסים ישר, מהצד השני
    // (r6-bikes) אופניים: אין דלת — עולים ישר
    if (instant || fromExit || d > ANIM_ENTER_MAX || !geo || air || isBoat(v) || soft(v.type) || !doorFree(v, geo)) {
      state = 'drive';
      approach = null;
      setDoor(V(), id, 0);
    } else {
      state = 'enter'; seqRate = hurryRate(); closingDoor = null; doorOpenSnd = null;
      seqT = prevSeqT = 0;
      // דרך אל הדלת: מסביב לרכב אם צריך (מקומי: X ימינה, Z אחורה)
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      const lx = (foot.x - v.x) * c + (foot.z - v.z) * s, lz = -(foot.x - v.x) * s + (foot.z - v.z) * c;
      const pts = [];
      const cx = geo.halfW + 0.55, cz = geo.len / 2 + 0.6;
      if (lx > -geo.halfW) {
        const zc = lz < geo.seat.z ? -cz : cz;
        if (lx > geo.halfW * 0.5) pts.push([cx, zc]);
        pts.push([-cx, zc]);
      }
      pts.push([geo.door.x, geo.door.z]);
      approach = pts;
      approachT = 0; approachStall = 0;
    }
    ctx.emit('player:enter-vehicle', { vid: id, type: v.type, anim: state === 'enter' });
    if (air) ctx.emit('air:enter', { vid: id, type: v.type });
    return true;
  }
  // r5-fly: יורדים מכלי טיס — רק על הקרקע. במנחת גבוה (גג בית החולים, מגדל הרקיע, המלון) יוצאים אל המרפסת שלו (city/rooms/highdeck.js)
  let airToastT = -9;
  function exitAir(v) {
    const Va = V(), old = vid, r = Va.air.canExit(old);
    if (!r.ok) {
      pendingExit = false;
      if (ctx.api('sky').tryJump(old)) return true; // r9-sky: מצנח על הגב — קופצים
      if (simT - airToastT > 1.5) { airToastT = simT; ctx.api('ui').toast(r.why, { kind: 'warn', ms: 2600 }); }
      ctx.emit('player:exit-blocked', { vid: old, reason: 'air' });
      return false;
    }
    const s = Va.air.exitSpot(old), C = ctx.api('city');
    if (!geo) geo = seatGeometry(Va, old);
    const w = s.deck || s.shore ? s : standable(v, s.x, s.z) ? s : standable(v, s.other.x, s.other.z) ? s.other : altExit(v, geo) || s;
    Va.setDriver(old, 'none');
    state = 'foot'; vid = null; geo = null; approach = null; pendingExit = false;
    foot.x = w.x; foot.z = w.z; foot.heading = headingOf(w.x - v.x, w.z - v.z); foot.y = s.deck || s.shore ? s.y : ground(w.x, w.z, v.y);
    foot.speed = 0; foot.vy = 0; foot.grounded = true; savePrev(foot);
    cam.yaw = v.heading; cam.pitch = -0.2;
    ctx.emit('player:exit-vehicle', { vid: old });
    ctx.emit('air:exit', { vid: old, type: v.type, pad: s.pad });
    if (s.deck) { const D = C.decks && C.decks(); if (D) D.open(s.deck, { at: { x: w.x, z: w.z, heading: foot.heading } }); }
    return true;
  }

  function exit(instant = false) {
    if (!vid || (state !== 'drive' && state !== 'enter')) return false;
    if (!instant) { // (r8-safari) מקום שבו לא יוצאים מהרכב: מי שמאזין ל-player:exit-try רושם ev.blocked — ההסבר לשחקן
      const ev = { vid, blocked: null }; ctx.emit('player:exit-try', ev);
      if (ev.blocked) { pendingExit = false; if (simT - noExitT > 2) { noExitT = simT; ctx.api('ui').toast(ev.blocked, { kind: 'warn', ms: 2600 }); } return false; }
    }
    const v = V().get(vid);
    const old = vid;
    if (v && isAir(v)) return exitAir(v);
    // סירה: יורדים רק ליבשה (חוף/מזח) קרובה — לא בלב ים
    let land = null;
    if (v && isBoat(v)) {
      land = landNear(v);
      if (!land) {
        pendingExit = false;
        const ev = { vid: old, reason: 'water', handled: false }; // handled — מערכת אחרת טיפלה (boats: איש המעגן קושר את הסירה במקום שלה)
        ctx.emit('player:exit-blocked', ev);
        if (!ev.handled && simT - noExitT > 2) { noExitT = simT; ctx.api('ui').toast('אי אפשר לצאת כאן — התקרב לחוף או למזח', { kind: 'warn', ms: 2500 }); }
        return false;
      }
    }
    if (v && !land && !geo) geo = seatGeometry(V(), vid);
    // (הרכב עצמו במים עמוקים — יוצאים לידו כרגיל, ו-rescue.js מחזיר ליבשה)
    const alt = v && !land && geo && !env.water(v.x, v.z) && !doorFree(v, geo) ? altExit(v, geo) : null;
    V().setDriver(vid, 'none');
    if (alt) {
      state = 'foot';
      foot.x = alt.x; foot.z = alt.z; foot.heading = headingOf(alt.x - v.x, alt.z - v.z);
      foot.y = ground(foot.x, foot.z);
      setDoor(V(), old, 0);
    } else if (land) {
      state = 'foot';
      foot.x = land.x; foot.z = land.z; foot.heading = headingOf(land.x - v.x, land.z - v.z);
      foot.y = ground(foot.x, foot.z, v.y + PIER_UP);
      setDoor(V(), old, 0);
    } else if (v && geo && !instant && !soft(v.type) && Math.abs(v.speed) < 2.5) {
      state = 'exit'; seqRate = hurryRate(); closingDoor = null; doorOpenSnd = null;
      seqT = prevSeqT = 0;
      const sp = exitPose(v, 0);
      foot.x = sp.x; foot.z = sp.z; foot.y = sp.y; foot.heading = sp.heading;
    } else {
      state = 'foot';
      if (v) {
        const g = geo || seatGeometry(V(), old);
        const w = carToWorld(v, g ? g.door.x : -2.2, g ? (g.real ? g.seat.z + 0.12 : g.door.z) : 0); // בלי אנימציה: ליד המושב, כמו תמיד
        foot.x = w.x; foot.z = w.z; foot.heading = wrapAngle(v.heading - Math.PI / 2);
        foot.y = ground(foot.x, foot.z, v.y);
      }
      setDoor(V(), old, 0);
    }
    savePrev(foot);
    foot.speed = 0; foot.vy = 0; foot.grounded = true;
    // המצלמה ברגל מתחילה מכיוון הרכב
    if (v) cam.yaw = v.heading;
    cam.pitch = -0.2;
    approach = null;
    pendingExit = false;
    ctx.emit('player:exit-vehicle', { vid: old, anim: state === 'exit' });
    if (state === 'foot') { vid = null; geo = null; }
    return true;
  }

  function exitPose(v, t) {
    const fr = exitFrame(geo, t);
    const w = carToWorld(v, fr.rootX, fr.rootZ);
    return { x: w.x, z: w.z, y: lerp(v.y + fr.rootY, ground(w.x, w.z, v.y), fr.ground), heading: wrapAngle(v.heading + fr.head), fr };
  }

  function teleport(x, z, heading = 0, y = undefined) { // y — המפלס (רק במקום עם כמה מפלסים)
    stg.go = false;
    guided = null;
    if (aloft) { aloft = null; ctx.emit('sky:cut', {}); } // r9-sky: מישהו העביר אותו (מפה, משימה) באמצע האוויר — המצנח, הסל או הספינה משתחררים
    if ((state === 'drive' || state === 'enter') && vid) {
      if (state === 'enter') { state = 'drive'; approach = null; setDoor(V(), vid, 0); }
      V().teleport(vid, { x, z, heading });
    } else {
      if (state === 'exit') { setDoor(V(), vid, 0); state = 'foot'; vid = null; geo = null; }
      foot.x = x; foot.z = z; foot.heading = heading;
      foot.y = ground(x, z, y); foot.vy = 0; foot.grounded = true; foot.speed = 0; foot.slide = null;
      savePrev(foot);
      cam.yaw = heading;
    }
    rig.reset();
  }

  // w68-scene: צעד אחד של ההליכה בסצנה, והמבט (הגוף מסתובב כשהזווית גדולה, הראש משלים)
  const STAGE_STEP = Object.freeze({ jumped: false, landed: 0 });
  function stageWalk(dt) {
    stg.t += dt;
    if (steerTo(foot, stg.x, stg.z, dt, env) || stg.t > 9) stg.go = false;
    return STAGE_STEP;
  }
  function stageGaze(dt) {
    let y = 0, p = 0;
    if (controlEnabled) stg.look = false;
    if (stg.look) {
      const dx = stg.lx - foot.x, dz = stg.lz - foot.z, d = Math.hypot(dx, dz);
      let rel = d > 0.05 ? wrapAngle(headingOf(dx, dz) - foot.heading) : 0;
      if (!stg.go && foot.speed < 0.4) {
        if (Math.abs(rel) > 0.4) stg.turning = true;
        if (stg.turning) {
          const s = Math.min(Math.abs(rel), 3.4 * clamp(Math.abs(rel) / 0.6, 0.25, 1) * dt) * Math.sign(rel);
          foot.heading = wrapAngle(foot.heading + s); rel -= s;
          if (Math.abs(rel) < 0.06) stg.turning = false;
        }
      }
      y = -clamp(rel, -1, 1); p = clamp(Math.atan2(stg.ly - (foot.y + 1.66), d), -0.4, 0.4);
    }
    stg.yaw = damp(stg.yaw, y, 6, dt); stg.pitch = damp(stg.pitch, p, 6, dt);
  }

  // ---------- טעינת שמירה ----------
  // עוזבים את הרכב מיד, בכל מצב (גם סירה בלב ים, גם באמצע כניסה/יציאה) — exit() מסרב לסירה רחוק מהחוף
  function dropVehicle(remove) {
    const id = vid;
    if (id) {
      setDoor(V(), id, 0);
      V().setDriver(id, 'none');
      ctx.emit('player:exit-vehicle', { vid: id });
      if (remove) V().despawn(id);
    }
    state = 'foot'; vid = null; geo = null; approach = null; pendingExit = false; closingDoor = null;
    foot.speed = 0; foot.vy = 0; foot.grounded = true; foot.slide = null;
  }
  // מקום שאפשר לעמוד בו: בתוך העולם, לא במים ולא בתוך בניין. אחרת — הכביש הקרוב (שמירה תוך כדי נפילה, טביעה, מתחת לקרקע…)
  function safePose(x, z, heading, onFoot) {
    const h = Number.isFinite(heading) ? heading : 0;
    if (Number.isFinite(x) && Number.isFinite(z) && !rescue.badSpot(x, z)) return { x, z, heading: h };
    const s = Number.isFinite(x) && Number.isFinite(z) ? { x, z } : W().spawn() || { x: 2000, z: 2000 };
    return rescue.roadSpot(s.x, s.z, onFoot);
  }
  // המקום פנוי: רכב תנועה / חונה שעומד בדיוק שם מתפנה. בלי זה הרכב שנטען נוצר בתוך רכב אחר, ושניהם לא זזים
  function clearSpot(pose, len) {
    for (const u of V().list() || []) {
      if (u.id === vid || u.id === lastVid || u.driver === 'player') continue;
      const sp = specOf(u.type), r = ((sp ? sp.len : 4.6) + len) / 2 + 0.4;
      if ((u.x - pose.x) ** 2 + (u.z - pose.z) ** 2 < r * r) V().despawn(u.id);
    }
  }
  // r5-fly: כלי טיס נטען על מנחת (הקרוב לשמירה) — לא באוויר, לא על גג ולא על כביש
  function airPose(type, x, z, h = 0) {
    const A = V().air, s = A.spec(type); if (s.amph && W().isWater(x, z) && W().heightAt(x, z) < (W().waterLevel(x, z) || 0) - 0.6) return { x, z, y: 0, heading: h }; // r9-planes: מטוס ים נשאר על המים
    const p = A.nearestPad(x, z, s.air) || null;
    return p ? { x: p.x, z: p.z, y: p.y, heading: p.heading } : { x, z, heading: 0 };
  }
  function spawnSaved(car, pose) {
    const sp = specOf(car.type || 'van');
    clearSpot(pose, sp ? sp.len : 4.6);
    const dmg = Number(car.damage) || 0;
    const id = V().spawn(car.type || 'van', pose, { driver: 'none', color: car.color || undefined, livery: car.livery || undefined, plate: car.plate || undefined, custom: car.custom || undefined });
    // רכב הרוס — נטען פגוע קשה אבל נוסע (אחרת הטעינה מתחילה ברכב שלא זז)
    if (id && (car.rim || car.roof) && V().setStyle) V().setStyle(id, { rim: car.rim, roof: car.roof }); // חישוקים וגג מהמוסך (r5-careers)
    if (id && dmg > 0 && V().setDamage) V().setDamage(id, Math.min(0.85, dmg));
    if (id) lastVid = id;
    return id;
  }

  function checkPois() {
    const p = position();
    const pois = W().pois() || [];
    const m = state === 'drive' || state === 'enter' ? 'drive' : 'foot';
    for (const poi of pois) {
      const r = poi.radius || POI_RADIUS;
      const inside = (poi.x - p.x) ** 2 + (poi.z - p.z) ** 2 <= r * r;
      if (inside && !near.has(poi.id)) {
        near.add(poi.id);
        ctx.emit('player:poi-enter', { poi: poi.id, mode: m });
      } else if (!inside && near.has(poi.id)) {
        near.delete(poi.id);
        ctx.emit('player:poi-leave', { poi: poi.id });
      }
    }
  }
  function checkDistrict() {
    const p = position();
    const d = W().district(p.x, p.z);
    const id = d ? d.id : null;
    if (id !== (district ? district.id : null)) {
      const prev = district ? district.id : null;
      district = d ? { id: d.id, name: d.name } : null;
      ctx.emit('player:district', { id, name: d ? d.name : null, prev });
    }
  }

  // ---------- api ----------
  const api = {
    // 'sky' (r9-sky) — במצנח, בסל, בספינת האוויר או על גג אחרי נחיתה: לא 'foot', אחרת דלתות, רכבות וחיות שמתחתיו מגיבות אליו
    mode: () => (state === 'drive' || state === 'enter' ? 'drive' : aloft || (platform && platform.sky) ? 'sky' : 'foot'),
    position,
    positionInto: (o) => (o ? positionInto(o) : null),
    vehicle: () => (state === 'drive' || state === 'enter' ? vid : null),
    /** כבר יושבים ברכב, ולא בדרך אל הדלת */
    seated: () => state === 'drive' && !!vid,
    // הרכב שנשמר עם השחקן: זה שנוהגים בו, או האחרון אם הוא קרוב (save)
    savedVehicle: () => { const v = vid && V().get(vid), p = position(), n = v || (lastVid && V().get(lastVid)); return n && (v || Math.hypot(n.x - p.x, n.z - p.z) < 300) ? n.id : null; },
    lastVehicle: () => (lastVid && V().get(lastVid) ? lastVid : null),
    enter: (id) => enter(id),
    canGetIn,
    /** מרפסת גבוהה (rooms/highdeck.js): p = { ground(x, z) → y | null, boxes?: [{minX, maxX, minZ, maxZ, top}] } או null */
    // r5-port: הקרקע שעומדים עליה זזה (סיפון המעבורת, port/ferry.js): מזיז את יוסף ואת המצלמה איתה, בלי לעצור הליכה. jump — קפיצה בלי החלקה בציור
    drift(dx, dz, dh = 0, jump = false) {
      foot.x += dx; foot.z += dz; foot.heading = wrapAngle(foot.heading + dh); cam.yaw = wrapAngle(cam.yaw + dh);
      if (jump) { foot.y = ground(foot.x, foot.z); savePrev(foot); rig.reset(); }
    },
    setPlatform(p) { platform = p || null; platY = null; return !!platform; },
    platform: () => !!platform,
    /** r9-sky: באוויר בלי כלי רכב. o — אובייקט חי {x, y, z, heading, speed, safe() → {x, z, heading}} שהמערכת מעדכנת; null — חזרה להליכה (מהמקום של teleport) */
    setAloft(o) { aloft = o || null; if (aloft) { if (state !== 'foot') dropVehicle(false); foot.grounded = true; foot.vy = 0; foot.speed = 0; foot.slide = null; guided = null; } else { foot.y = ground(foot.x, foot.z); foot.grounded = true; savePrev(foot); } return !!aloft; },
    aloft: () => !!aloft,
    /** יוצאים מכלי טיס באוויר (קפיצה): הכלי נשאר באוויר, והקורא ממשיך ב-setAloft */
    leaveAir() { const old = vid, v = old && V().get(old); if (!v || !isAir(v) || state !== 'drive') return null; dropVehicle(false); lastVid = null; const i = mine.indexOf(old); if (i >= 0) mine.splice(i, 1); return old; },
    /** אפשר לעמוד כאן? (לא מים, לא בתוך בניין) */
    canStand: (x, z) => !rescue.badSpot(x, z) && !env.water(x, z),
    roadSpot: (x, z) => rescue.roadSpot(x, z, true),
    exit: () => exit(),
    // (m44) מסירה לסירה בלב ים: בלי יבשה, בלי דלת. מי שקרא מצייר את הקפיצה (puppet) וקורא לזה כשיוסף ליד ההגה החדש
    hop(id) {
      const to = id && V().get(id), old = vid; if (!to || !isBoat(to) || state !== 'drive' || old === id) return old === id;
      V().setDriver(old, 'none'); setDoor(V(), old, 0); state = 'foot'; vid = null; geo = null; approach = null; pendingExit = false; foot.x = to.x; foot.z = to.z; savePrev(foot);
      ctx.emit('player:exit-vehicle', { vid: old }); return enter(id, true);
    },
    // הסירה קרובה מספיק ליבשה או למזח כדי לרדת ממנה (E). מתעדכן פעם ב-0.25 שנ'
    canLand() { const v = vid && V().get(vid); if (!v || !isBoat(v)) return true; if (!(Math.abs(simT - landT) < 0.25)) { landT = simT; landOk = !!landNear(v); } return landOk; },
    teleport,
    setControlEnabled(v) { controlEnabled = !!v; },
    setHidden(v) { hiddenBy = !!v; },
    // נוסע על סירה: המקשים לא נוהגים ולא יוצאים (E) — המערכת שקראה (הדיג בים) נוהגת ב-setControls ומציגה את יוסף ב-puppet
    // 'helm' — יוסף נוהג, אבל E שייך למערכת שקראה (לקשור במעגן)
    setCrewed(v) { crewed = v === 'helm' ? 'helm' : !!v; },
    crewed: () => crewed,
    // לאן המצלמה של העכבר פונה עכשיו (לאובייקט של הקורא) — למצלמה של סיפון הסירה
    /** איפה יוסף עומד בפריים הזה (מוחלק), לאן הוא מסתכל, ומה הוא עושה: foot | drive | … | puppet (בתוך מבנה או על סיפון) — מצלמת הטלפון */
    eyeInto(o) { const f = _info.foot; o.x = f.x; o.y = f.y; o.z = f.z; o.heading = foot.heading; o.yaw = cam.yaw; o.pitch = cam.pitch; o.mode = pup ? 'puppet' : state; o.vid = vid; return o; },
    viewInto(o) { o.yaw = cam.yaw; o.pitch = cam.pitch; o.idle = cam.idle; return o; },
    hidden: () => hiddenBy,
    controlEnabled: () => controlEnabled,
    nearPois: () => [...near],
    // r3-interior-cam: "בובה" — יוסף מוצג במקום ההולך של מבנה פנימי (הבית, הטרמינל…), באותו מודל ובאותה אנימציה
    // (עמידה/הליכה/ריצה/מדרגות/ישיבה). p = {x,y,z (עולם), heading, speed, run, seat 0|1, seatH, climb (מ"ש אנכי), layer, visible}.
    // null — חזרה לשחקן הרגיל. הגוף האמיתי (foot) נשאר במקומו ליד הדלת. src/shared/interior_cam.js קורא לזה בכל פריים.
    puppet(p) {
      if (!p) {
        if (pup && pup.layer && char) char.mesh.layers.disable(pup.layer);
        if (pup) charGroup.rotation.order = 'XYZ'; // r4-ch34
        if (pup && char) { char.mesh.material = matOf(); char.mesh.castShadow = true; }
        pup = null; charGroup.userData.rider = false; if (body) body.reset();
        return true;
      }
      if (![p.x, p.y, p.z].every(Number.isFinite)) return false;
      if (!pup && char) {
        try { char.mesh.material = insideMat(); } catch (e) { onePass = null; }
        char.mesh.castShadow = false; // בתוך מבנה הגג מצל ממילא — בלי מעבר צל לדמות (קריאת ציור פחות)
      }
      if (!pup) { if (body) body.reset(); pup = { x: p.x, y: p.y, z: p.z, heading: p.heading || 0, prevH: p.heading || 0, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer: 0, visible: true, phase: 0, moving: 0, runW: 0, seatK: 0, turn: 0, climbK: 0 }; }
      charGroup.userData.rider = !!p.rider; // נוסע ולא נהג (vehicles/look.js)
      const L = p.layer | 0;
      if (L !== pup.layer && char) { if (pup.layer) char.mesh.layers.disable(pup.layer); if (L) char.mesh.layers.enable(L); pup.layer = L; }
      pup.x = p.x; pup.y = p.y; pup.z = p.z; pup.heading = Number.isFinite(p.heading) ? p.heading : pup.heading;
      pup.speed = Math.max(0, p.speed || 0); pup.run = p.run || 0; pup.seat = p.seat ? 1 : 0; pup.seatH = p.seatH || 0.46;
      pup.climb = p.climb || 0; pup.pitch = p.pitch || 0; pup.roll = p.roll || 0; pup.swim = !!p.swim; pup.noShade = !!p.noShade; if (pup.noShade) contact.k = 0; // למקום יש כתם צל משלו
      pup.visible = p.visible !== false;
      // על סיפון של סירה (systems/fishing/sea): vid + נקודה מקומית (lx ימינה, ly למעלה, lz אחורה, lh כיוון ביחס לסירה) — המקום נקבע
      // בזמן הציור לפי הסירה המצוירת, ויוסף נוטה איתה (x, y, z — הערכה, למי ששואל איפה הוא)
      pup.sync = p.sync || null; pup.vid = p.vid || null; pup.lx = p.lx || 0; pup.ly = p.ly || 0; pup.lz = p.lz || 0; pup.lh = p.lh || 0;
      return true;
    },
    puppetOn: () => !!pup,
    // הרשת של יוסף עם החומר שלו בתוך מבנה — לחימום התוכנית לפני הכניסה (core/interior_loader.js · warmSteps, rooms/kit_run.js)
    puppetMesh() {
      if (!char) return null;
      let mat; try { mat = insideMat(); } catch (e) { return null; }
      const m = meshProxy(char.mesh); m.material = mat; m.children = []; m.parent = null; m.visible = true; return m;
    },
    // קטע מצולם: {x,y,z, lx,ly,lz, duration (שניות), then:'back'|'hold', fov}. null — ביטול
    // blend: זמן המעבר אל הקטע (שניות; 0 — חיתוך ישר). cameraCut(null, {jump:true}) — חזרה בלי מעבר (כשהמצלמה רחוקה מאוד)
    cameraCut(c, back) {
      if (!c && back && back.jump) rig.reset();
      if (!c) { cut = null; emitCam(); return true; }
      if (![c.x, c.y, c.z, c.lx, c.ly, c.lz].every(Number.isFinite)) return false;
      cut = { x: c.x, y: c.y, z: c.z, lx: c.lx, ly: c.ly, lz: c.lz, fov: c.fov || 55, t: 0, duration: Number.isFinite(c.duration) ? c.duration : 3, then: c.then || 'back', blend: Number.isFinite(c.blend) ? Math.max(0.001, c.blend) : c.hard ? 0.001 : 0.9, px: c.x, py: c.y, pz: c.z, plx: c.lx, ply: c.ly, plz: c.lz, hard: !!c.hard };
      emitCam();
      return true;
    },
    // ---- w68-scene (missions/scenes.js) — תוספות קטנות לסצנות ----
    // תנועה בתוך שוט: מזיזה את ה-cut הפעיל בלי הקצאה; הציור מחליק בין שני הצעדים האחרונים. בלי cut — false
    cameraMove(x, y, z, lx, ly, lz, fov) {
      if (!cut || !(Number.isFinite(x + y + z + lx + ly + lz))) return false;
      cut.x = x; cut.y = y; cut.z = z; cut.lx = lx; cut.ly = ly; cut.lz = lz;
      if (fov) cut.fov = fov;
      return true;
    },
    // הליכה של צעדים בודדים אל נקודה (ברגל, כשהשליטה נעולה). snap — ישר למקום, בלי לאפס את המצלמה. walkTo(null) — עצירה
    walkTo(x, z, snap) {
      if (x === null || x === undefined) { stg.go = false; return true; }
      if (state !== 'foot' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
      if (snap) { stg.go = false; foot.x = x; foot.z = z; foot.y = ground(x, z); foot.speed = 0; foot.vy = 0; foot.grounded = true; foot.slide = null; savePrev(foot); return true; }
      stg.go = true; stg.x = x; stg.z = z; stg.t = 0;
      return true;
    },
    walking: () => stg.go,
    // לאן יוסף מביט (הראש, ואחריו הגוף). gaze(null) — חזרה לרגיל
    gaze(x, y, z) {
      if (x === null || x === undefined || !Number.isFinite(x + y + z)) { stg.look = false; stg.turning = false; return true; }
      stg.look = true; stg.lx = x; stg.ly = y; stg.lz = z;
      return true;
    },
    // כיוון מצלמת ההליכה (ממשיכים מאיפה שהסצנה נגמרה)
    /** ברגל: פונים אל הכיוון הזה (והמצלמה איתו) — לפני עבודה ביד בשדה */
    turn(h) { if (state !== 'foot' || !Number.isFinite(h)) return false; const d = wrapAngle(h - foot.heading); foot.heading = wrapAngle(h); cam.yaw = wrapAngle(cam.yaw + clamp(wrapAngle(h - cam.yaw), -Math.abs(d) - 0.02, Math.abs(d) + 0.02)); return true; },
    view(yaw, pitch) { if (Number.isFinite(yaw)) cam.yaw = wrapAngle(yaw); if (Number.isFinite(pitch)) cam.pitch = clamp(pitch, -0.9, 0.55); cam.idle = 0; },
    // פעולה במשימה: setAction('carry'|'inspect'|'work'|…, {prop}) — תנוחה וחפץ בידיים; setAction(null) — חזרה לרגיל
    setAction(kind, opts = {}) {
      act.want = kind || null;
      if (kind === 'custom') CUSTOM.fn = opts.pose || null;
      // מתנוחה לתנוחה (הרמה → סחיבה): מיזוג קצר ולא קפיצה
      if (kind && act.kind && kind !== act.kind && act.k > 0.05 && body) body.blend(0.28);
      if (kind) act.kind = kind;
      const prop = opts.prop !== undefined ? opts.prop : kind ? act.prop : null;
      if (prop !== act.prop) {
        if (act.prop && act.prop.parent === charGroup) charGroup.remove(act.prop);
        act.prop = prop || null;
        if (act.prop) {
          act.box = measure(act.prop);
          charGroup.add(act.prop);
          if (HOLD[kind] && act.k > 0.35) act.k = 0.35; // חפץ חדש: מרימים אותו (הידיים יורדות אליו), לא "קופץ" ליד
        }
      }
      if (act.prop) {
        act.dx = opts.dx || 0; act.dy = opts.dy || 0; act.dz = opts.dz || 0; act.ry = opts.ry || 0;
        placeProp();
      }
      return true;
    },
    action: () => (act.want ? act.kind : null),
    // קצב ההליכה: 1 רגיל, 0.55 במים עד הברכיים (missions/actions/ch5_storm.js). כניסה לרכב וטעינה — חזרה ל-1
    setPace(k) { foot.pace = Number.isFinite(k) ? clamp(k, 0.25, 1) : 1; },
    // האנרגיה מארוחה טובה בבית (home/life): כמה מהר יותר רצים, 0..0.25. נשמר אצל הבית
    setVigor(k) { foot.vigor = Number.isFinite(k) ? clamp(k, 0, 0.25) : 0; return foot.vigor; },
    // הולכים לבד אל נקודת העבודה ופונים אליה (פעולות המשימות): {x, z, heading}. null — ביטול. guiding() — עוד בדרך.
    // עד 1.6 שנ' (נחסם — פונים מהמקום); המצלמה לא נקפצת, להבדיל מ-teleport
    guide(o) {
      if (!o || state !== 'foot' || pup) { guided = null; return false; }
      guided = { x: Number.isFinite(o.x) ? o.x : foot.x, z: Number.isFinite(o.z) ? o.z : foot.z, h: Number.isFinite(o.heading) ? o.heading : foot.heading, t: 0, there: false };
      return true;
    },
    guiding: () => !!guided,
    // המקום של יוסף בתוך מבנה (הבובה): {x, y, z, heading, layer} | null — הגוף הרגיל נשאר אז ליד הדלת
    puppetPos: () => (pup ? { x: pup.x, y: pup.y, z: pup.z, heading: pup.heading, layer: pup.layer | 0 } : null),
    cutNow: () => cut, // הקטע המצולם הפעיל (מצלמת הפנים מכבדת אותו — shared/interior_cam.js)
    cameraMode,
    // ---- הפנים של יוסף (שיחות) ----
    // speak(text, sec) — יוסף אומר שורה (פה לפי הטקסט, תנועות ידיים ברגל); בלי text — מפסיק
    speak(text, sec) { speak(text, sec, null); return true; },
    speaking: () => simT < speakUntil,
    // lookAt(x, y, z) — מסתכל על נקודה בעולם (בן השיחה); lookAt(null) — חוזר לרגיל · listen(on) — מקשיב (הנהון קטן)
    lookAt(x, y, z) { if (x === null || x === undefined || !Number.isFinite(x)) { look3 = null; return true; } look3 = look3 || { x: 0, y: 0, z: 0 }; look3.x = x; look3.y = y; look3.z = z; return true; },
    listen(on) { listening = !!on; return true; },
    // phoneCall(sec) — שיחת טלפון: ברגל, בלי פעולה אחרת — הטלפון ליד האוזן (missions/comms.js, שורות 'call'); 0 — סוף
    phoneCall(sec) { phoneUntil = sec > 0 ? simT + sec : Math.min(phoneUntil, simT + 0.1); return true; },
    phoning: () => simT < phoneUntil,
    // מחווה בשם (gestures.js — אותם שמות כמו npc.gesture), ל-sec שניות: רק ברגל וכשאין setAction. null — מפסיקים; שם לא מוכר — false
    gesture(kind, sec) {
      if (!body) return false;
      if (!kind) return body.gesture(null);
      if (state !== 'foot' || act.want) return false;
      return body.gesture(kind, sec);
    },
    // מעוף קולנועי מעל העיר (מסך הפתיחה). בקשת שינוי חוזה: player.flyover(on, {speed}) → bool
    flyover(on = true, opts = {}) {
      if (!on) { fly = null; emitCam(); return true; }
      const top = (x, z) => { let t = 0; for (const b of env.boxes(x, z, 70)) t = Math.max(t, b.top); return t; };
      fly = createFlyover(W(), ground, opts, top);
      emitCam();
      return true;
    },
  };

  // ---------- תנוחה לפריים ----------
  function animKeyFor() {
    if (state === 'drive') return 'sit';
    if (state === 'enter') return approach ? 'foot' : 'enter';
    if (state === 'exit') return 'exit';
    return 'foot';
  }

  const _wp = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  // מידות החפץ בידיים (פעם אחת, כשהוא מגיע): חצי רוחב, גובה, חצי עומק
  function measure(o) {
    try {
      const px = o.position.x, py = o.position.y, pz = o.position.z;
      o.position.set(0, 0, 0); o.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(o);
      o.position.set(px, py, pz);
      if (b.isEmpty()) return null;
      return { hw: clamp((b.max.x - b.min.x) / 2, 0.01, 0.6), h: clamp(b.max.y - b.min.y, 0.01, 1.4), hd: clamp((b.max.z - b.min.z) / 2, 0.01, 0.5) };
    } catch { return null; }
  }
  // החפץ זז עם הידיים: מסלול ההרמה, והתנודה של הגוף בהליכה
  function placeProp() {
    const o = act.prop;
    if (!o) return;
    const kd = HOLD[act.kind] ? act.kind : 'carry';
    holdAt(kd, act.k, act.box, holdP);
    o.position.set(holdP.x + act.dx, holdP.y + act.dy, holdP.z + act.dz);
    o.rotation.set(0, act.ry, 0);
  }
  function speak(text, sec, id) {
    if (!text) { speakUntil = simT; body && body.hush(); speakVid = null; return; }
    const d = sec > 0.2 ? sec : 0.9 + String(text).length * 0.06;
    speakUntil = simT + d; speakVid = id;
    if (body) body.say(text, d);
  }
  // שורות של יוסף — בכל מקום (שיחה פנים אל פנים, טלפון, ברכב)
  const onVoiceStart = (e) => { if (e && e.who === 'yosef' && e.channel !== 'radio') speak(e.text || ' ', Number(e.duration) || 0, e.id); };
  const onVoiceEnd = (e) => { if (e && speakVid && e.id === speakVid) speak(null); if (phoneUntil > simT) phoneUntil = Math.min(phoneUntil, simT + 2.6); };
  // הטלפון שביד: קופסה כהה קטנה מעוגלת, ילדה של עצם כף היד
  function makePhone() {
    const g = new THREE.Group(), s = new THREE.Shape(), w = 0.036, h = 0.074, r = 0.012;
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const geo2 = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 3 });
    geo2.translate(0, 0, -0.004); geo2.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(geo2, new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.35, metalness: 0.1 }));
    m.name = 'yosef-phone'; m.castShadow = false;
    m.position.set(-0.03, -0.085, -0.004);
    g.add(m); g.userData.dispose = () => { geo2.dispose(); m.material.dispose(); };
    char.bones.handR.add(g);
    return g;
  }

  // מה שהגוף צריך לדעת בכל פריים (body.S — אובייקט אחד קבוע)
  function fillBody(t) {
    const S = body.S;
    S.t = t;
    const talkAct = act.kind === 'talk'; // סצנה: יוסף מדבר — הידיים של talker, לא תנוחת עבודה
    S.act = act.k > 0.001 && !talkAct ? act.kind : null; S.actK = talkAct ? 0 : act.k; S.box = act.box; S.prop = !!act.prop;
    if (!S.act && phones.g >= 0) { S.act = 'phones'; S.actK = smooth(0, 0.26, phones.g) * (1 - smooth(PH_T - 0.34, PH_T, phones.g)); S.box = null; }
    S.talk = simT < speakUntil || (talkAct && !!act.want); S.listen = listening;
    S.phone = simT < phoneUntil && state === 'foot' && !pup && !act.want && !listening && !look3;
    const A = ctx.api('audio');
    S.level = S.talk && A.voiceLevel ? A.voiceLevel() : undefined;
    return S;
  }
  // האוזניות על הראש רק מחוץ לרכב. ברגל — תנועת יד קצרה (לא באמצע פעולה או באוויר); אחרת — מיד
  function stepPhones(dt) {
    const want = phones.on && (state === 'foot' || !!pup);
    if (phones.g < 0) {
      if (want === phones.shown) return;
      if (state !== 'foot' || act.k > 0.001 || !(pup || foot.grounded)) { phones.shown = want; char.setPhones(want); return; }
      phones.g = 0;
    }
    phones.g += dt;
    if (want !== phones.shown && (phones.g >= PH_AT || state !== 'foot')) { phones.shown = want; char.setPhones(want); }
    if (phones.g >= PH_T || state !== 'foot') phones.g = -1;
  }
  // המבט: אל בן השיחה; בעמידה — לכיוון שהמצלמה מסתכלת אליו
  function fillLook(S, x, y, z, h) {
    S.lookOn = false; S.lookY = 0; S.lookP = 0;
    if (stg.look && S.key === 'foot' && !pup) { S.lookOn = true; S.lookY = stg.yaw; S.lookP = stg.pitch; } // סצנה (api.gaze)
    else if (look3) {
      const dx = look3.x - x, dz = look3.z - z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const r = wrapAngle(headingOf(dx, dz) - h); if (Math.abs(r) < 2.4) { S.lookOn = true; S.lookY = -clamp(r, -1.2, 1.2); S.lookP = clamp(Math.atan2(look3.y - (y + 1.66), d), -0.45, 0.45); } }
    } else if (S.key === 'foot' && controlEnabled && !act.want && !cut && !fly && !pup) {
      const r = wrapAngle(cam.yaw - h), k = (1 - 0.6 * foot.moving) * smooth(2.5, 1.7, Math.abs(r));
      if (Math.abs(r) > 0.12 && k > 0.02) { S.lookOn = true; S.lookY = -clamp(r * 0.75, -0.95, 0.95) * k; S.lookP = clamp((cam.pitch + 0.2) * 0.5, -0.3, 0.3) * k; }
    }
  }

  // ההרמה מעל המשטח: נמדדת 10 פעמים בשנייה, ומוחלקת (עולים למדרכה — לא קופצים)
  let liftShade = 0; // כניסה/יציאה מרכב: הצל נעלם כשהוא מתיישב
  let surface = null, liftK = 0, liftT = 0, liftWait = 0;
  function liftAt(x, z, h, dt, snap) {
    liftWait -= dt;
    if (liftWait <= 0 || snap) { liftWait = 0.1; if (!surface) surface = createSurface(ctx); liftT = surface.lift(x, z, h); if (snap) liftK = liftT; }
    liftK += (liftT - liftK) * (1 - Math.exp(-dt * 16));
    return liftK;
  }
  let lastX = 1e9, lastZ = 1e9;
  const _ped = {};
  function placeCharacter(alpha) {
    const t = simT + alpha / 60, dt = clamp(t - lastBodyT, 0, 0.1);
    lastBodyT = t;
    const key = animKeyFor(), S = fillBody(t);
    S.key = key; S.seatK = 0; S.climbK = 0; S.fr = null;
    if (key === 'foot') {
      const px = lerp(foot.prev.x, foot.x, alpha), py = lerp(foot.prev.y, foot.y, alpha) + yOff, pz = lerp(foot.prev.z, foot.z, alpha);
      yOff *= Math.exp(-dt * 10.5);
      if (Math.abs(yOff) < 1e-3) yOff = 0;
      const ph = angleLerp(foot.prev.heading, foot.heading, alpha);
      const jump = Math.abs(px - lastX) + Math.abs(pz - lastZ) > 3; lastX = px; lastZ = pz;
      charGroup.position.set(px, py + liftAt(px, pz, foot.grounded ? foot.y : ground(px, pz, foot.y), dt, jump), pz);
      charGroup.rotation.set(0, -ph, 0);
      S.x = px; S.z = pz; S.h = ph;
      S.speed = foot.speed; S.run = foot.runW; S.turn = foot.turn; S.moving = foot.moving; S.phase = lerp(foot.prev.phase, foot.phase, alpha);
      S.grounded = foot.grounded; S.vy = foot.vy; S.airT = foot.airT; S.landK = foot.landK;
      fillLook(S, px, py, pz, ph);
    } else {
      const o = vehObj();
      if (!o || !geo) return false;
      o.updateMatrixWorld();
      if (geo.rig === undefined) { const v = carNow(vid); geo.rig = v ? driveRig(v.type) : null; }
      // רק הירך יורדת; ההגה והידיים במקומם. מתחת ל-1.6 מ' הראש כמעט נוגע בתקרה, והמגבעת עברה את הגג
      if (hatted && geo.rigHat === undefined) geo.rigHat = geo.rig && !geo.rig.bar && geo.h < 1.6 ? { ...geo.rig, hipY: geo.rig.hipY - 0.06 } : geo.rig;
      S.rig = hatted ? geo.rigHat : geo.rig;
      let rx = geo.seat.x, ry = geo.seat.y, rz = geo.seat.z, head = 0, gk = 0;
      S.ped = null;
      if (key === 'sit') {
        const Va = V(), pd = geo.rig && geo.rig.bar && Va.pedals ? Va.pedals(vid, _ped) : null; // (r6-bikes) רגלים על הדוושות
        if (pd) { pd.cy = pd.y - geo.seat.y; pd.cz = pd.z - geo.seat.z; pd.ground = -geo.seat.y; S.ped = pd; }
        S.steer = lerp(prevSteerS, steerS, alpha); S.wheel = wheelS * S.steer; S.acc = accS; S.lat = latS;
      } else {
        const st = lerp(prevSeqT, seqT, alpha);
        const fr = key === 'enter' ? enterFrame(geo, st) : exitFrame(geo, st);
        // בתחילת הכניסה: מסתובבים בעדינות מכיוון ההליכה אל הדלת
        if (key === 'enter' && st < 0.3) fr.head = angleLerp(seqStartYaw, fr.head, smooth(0, 0.3, st));
        S.fr = fr; rx = fr.rootX; ry = fr.rootY; rz = fr.rootZ; head = fr.head; gk = fr.ground; liftShade = gk;
      }
      // מיקום: מקומי לרכב → עולם
      _wp.set(rx, ry, rz).applyMatrix4(o.matrixWorld);
      if (gk > 0) { const g = ground(_wp.x, _wp.z, _wp.y); _wp.y = lerp(_wp.y, g + liftAt(_wp.x, _wp.z, g, dt, false), gk); lastX = _wp.x; lastZ = _wp.z; }
      charGroup.position.copy(_wp);
      o.getWorldQuaternion(_q);
      charGroup.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(UP, -head));
      if (key === 'sit') { const v = carNow(vid); fillLook(S, _wp.x, _wp.y - 0.5, _wp.z, v ? v.heading : 0); } else S.lookOn = false;
    }
    // צל המגע מצויר ב-render/contact.js: כאן רק העוצמה וגובה הקרקע (בקפיצה הצל נשאר למטה ודועך)
    const up = key === 'foot' && !foot.grounded ? Math.max(0, foot.y - ground(foot.x, foot.z, foot.y)) : 0;
    contact.k = key === 'foot' ? 1 - smooth(0.05, 0.9, up) : key === 'sit' ? 0 : liftShade;
    contact.y = charGroup.position.y - up;
    bagStep(dt, key, 0);
    const p = body.run(dt);
    if (act.prop) { placeProp(); const b = p.hy - 0.94; if (state === 'foot' && act.k >= 1) { act.prop.position.y += b; act.prop.position.x += p.hx; } }
    const ph2 = body.phoneK() > 0.35;
    if (ph2 && !phone) phone = makePhone();
    if (phone && phone.visible !== ph2) phone.visible = ph2;
    return true;
  }

  // התיק (bag.js): איך היד מחזיקה אותו בפריים הזה
  const bagIn = { S: null, foot: false, boarding: false, inside: false, speed: 0, seat: 0, act: false, prop: false, swim: false };
  function bagStep(dt, key, seat) {
    if (!bag) return;
    const b = bagIn; b.S = body.S; b.boarding = state === 'enter' && !!approach; b.foot = !!pup || key === 'foot'; b.inside = !!pup; b.speed = pup ? pup.speed : foot.speed; b.seat = seat;
    b.act = act.k > 0.1 && act.kind !== 'talk'; b.prop = !!act.prop && (!!act.want || act.k > 0.1); b.swim = (act.want && act.kind === 'swim') || !!(pup && (pup.pitch || pup.swim));
    bag.pose(b, dt);
  }
  const bagAt = { free: false, x: 0, y: 0, z: 0, vid: null, last: null };
  const bagOut = { char: null, visible: false, inside: false, floor: 0, dt: 0, camera: null };

  // r3-interior-cam: התנוחה והמקום של "הבובה" (יוסף בתוך מבנה) — אותם מחוללים של הליכה/עמידה/ישיבה
  function placePuppet(dt, alpha = 0) {
    const q = pup; if (q.sync) q.sync(q, alpha); // r7-trains: יושבים ברכבת שנוסעת — המקום נקבע ברגע הציור
    dt = clamp(dt || 1 / 60, 0.001, 0.1);
    q.runW = damp(q.runW, smooth(2.7, 4.8, q.speed), 6, dt);
    q.moving = damp(q.moving, smooth(0.05, 0.7, q.speed), 10, dt);
    q.turn = damp(q.turn, clamp(wrapAngle(q.heading - q.prevH) / dt, -6, 6), 10, dt); q.prevH = q.heading;
    const Cy = GAIT.cycle(Math.max(0.6, q.speed), q.runW);
    q.phase += (q.speed / Cy) * dt;
    if (q.speed < 0.25) { const ph = q.phase % 0.5; if (ph > 0.02 && ph < 0.48) q.phase += Math.min(0.5 - ph, dt * 1.2); }
    q.climbK = damp(q.climbK, clamp(Math.abs(q.climb) / 0.6, 0, 1) * smooth(0.2, 0.8, q.speed), 8, dt);
    // ישיבה על כיסא/מושב/מיטה: ידיים על הברכיים, כפות הרגליים על הרצפה
    q.seatK = damp(q.seatK, q.seat, 6, dt);
    const S = fillBody(simT + (q.t = (q.t || 0) + dt));
    S.key = 'foot'; if (q.seatK >= 0.1) { S.act = null; S.actK = 0; } S.phone = false; S.prop = false; S.fr = null;
    S.x = q.x; S.z = q.z; S.h = q.heading; S.speed = q.speed; S.run = q.runW; S.turn = q.turn; S.moving = q.moving; S.phase = q.phase;
    S.grounded = true; S.vy = 0; S.airT = 0; S.landK = 0; S.climb = q.climb; S.climbK = q.climbK; S.seatK = q.seatK; S.seatH = q.seatH;
    fillLook(S, q.x, q.y, q.z, q.heading);
    charGroup.position.set(q.x, q.y + q.seatK * (q.seatH - SEAT.hipH - 0.02), q.z);
    charGroup.rotation.set(q.pitch || 0, -q.heading, q.roll || 0, 'YXZ'); // r4-ch34: pitch — הטיית הגוף (שחייה למעלה/למטה) · r8-reef: roll — גלגול בפנייה
    const deck = q.vid ? V().object3d(q.vid) : null;
    if (deck) {
      deck.updateMatrixWorld(); deck.getWorldQuaternion(_q);
      charGroup.position.copy(_wp.set(q.lx, q.ly + q.seatK * (q.seatH - SEAT.hipH - 0.02), q.lz).applyMatrix4(deck.matrixWorld));
      charGroup.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(UP, -q.lh));
    }
    bagStep(dt, 'foot', q.seatK);
    body.run(dt);
    if (phone) phone.visible = false;
    return true;
  }

  function insideMat() { if (!onePass) { onePass = createOnePass(char); onePass.envMap = envTex; } return onePass; }
  function applyEnvMap() {
    const tex = ctx.api('render').envMap() || null;
    if (tex === envTex) return;
    envTex = tex;
    for (const m of char.materials) { m.envMap = tex; m.needsUpdate = true; }
    if (onePass) { onePass.envMap = tex; onePass.needsUpdate = true; }
  }

  // ---------- בגדים ותספורת (wardrobe.js) ----------
  // יוסף נבנה מחדש במראה החדש: הרשת ב-Worker, השאר בפרוסות קטנות, ואז מחליפים בין שני פריימים. שינוי נוסף באמצע — רק האחרון קובע
  let lookSeq = 0;
  async function setLook(look) {
    const seq = ++lookSeq; if (!char) return false;
    const geos = ctx.sync ? null : await offload('npc.geo', { look, lods: ['y'] });
    const it = characterSteps(look, geos); let r, t = performance.now();
    do { r = it.next(); if (!ctx.sync && !r.done && performance.now() - t > 4) { await breathe(); t = performance.now(); } } while (!r.done);
    if (seq !== lookSeq || !char) { r.value.dispose(); return false; }
    hatted = ((look && look.accessories) || []).some((a) => /hat|cap$/.test(a));
    swapChar(r.value); return true;
  }
  function swapChar(nc) {
    const old = char, S0 = body.S;
    char = nc;
    for (const m of nc.materials) if (m.envMap !== envTex) { m.envMap = envTex; m.needsUpdate = true; }
    nc.setPhones(phones.shown);
    nc.mesh.visible = old.mesh.visible; nc.mesh.layers.mask = old.mesh.layers.mask;
    if (onePass) onePass.map = nc.material.map;
    if (pup) { if (onePass) nc.mesh.material = onePass; nc.mesh.castShadow = false; }
    body = createBody(nc); Object.assign(body.S, S0);
    if (phone) nc.bones.handR.add(phone);
    charGroup.add(nc.mesh); old.mesh.removeFromParent(); old.mesh.material = old.material; old.dispose();
    ctx.emit('player:look', {});
  }
  const wardrobe = createWardrobe(YOSEF, (look) => setLook(look).catch((e) => { ctx.warn('בגדים: ' + (e && e.message)); return false; }));
  api.wardrobe = wardrobe.api;
  // תחפושת עבודה זמנית (חליפת צלילה — sealife/dive): מה שמשתנה במראה מעל הבגדים שהוא לובש. null — חזרה לבגדים שלו. הארון לא משתנה
  api.costume = (c) => { const L = wardrobe.api.look(); return setLook(c ? { ...L, ...c, outfit: { ...L.outfit, ...(c.outfit || {}) } } : L).catch((e) => { ctx.warn('תחפושת: ' + (e && e.message)); return false; }); };
  // עצם שמחובר לגוף (מסכה לראש, בלון אוויר לחזה, סנפירים לרגליים): { headbone: Object3D }. null — מוריד. הקורא משחרר את הגאומטריה
  api.wearParts = (parts) => { for (const o of api._parts || []) o.removeFromParent(); api._parts = null; if (!parts || !char) return false; api._parts = []; for (const [b, o] of Object.entries(parts)) if (char.bones[b]) { char.bones[b].add(o); api._parts.push(o); } return api._parts.length; };
  api.belongings = belongings; // תיקים וכלי בית שקנה (shared/belongings.js)
  api.bag = () => (bag ? bag.debug() : null);
  // הארון בבית (home/house8): outfits() → [{id, name}] של מה שיש לו · outfit() → id · setOutfit(id) → bool
  api.setCrewBadge = (n) => { wardrobe.api.setBadge(n); return wardrobe.api.badge(); }; // goals
  // הבריכה בבית (home/life/yard.js): חולצה ומכנסיים ארוכים קלים, בלי ז׳קט, כובע ונעליים
  api.swimwear = (on) => { wardrobe.api.temp(on ? { shirt: '#2a5f7e', trousers: '#22384f', shoes: '#c99a78', sole: '#b98a68', sneakers: false } : null); return true; };
  api.outfits = wardrobe.api.outfits; api.outfit = wardrobe.api.outfit; api.setOutfit = wardrobe.api.setOutfit;
  // הארון בבית: player.openWardrobe(after, closed) — לוח עם תמונות של כל מה שיש לו (ui/shop, מצב 'side'). אחרי כל החלפה הוא נשאר פתוח; closed() — כשיצאו
  let closet = null;
  api.openWardrobe = (after, closed) => {
    const U = ctx.api('ui'), H = { W: wardrobe.api, toast: (t) => U.toast(t, { icon: 'info', ms: 2200 }), after: (x, p) => { H.toast(x.name); if (after) after(x, p); } };
    const open = () => {
      const m = closetMenu(H, () => bagOpts(H)); closet = { id: 'closet:' + (++lookSeqMenu), opts: m.opts, open, closed };
      U.choice(closet.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' });
    };
    open(); return true;
  };
  let lookSeqMenu = 0;
  const onCloset = (e) => { if (!closet || !e || e.id !== closet.id) return; const c = closet, o = c.opts[e.choice]; closet = null; if (o) { o.run(); c.open(); } else if (c.closed) c.closed(); };

  // ---------- המערכת ----------
  return {
    id: 'player',
    needs: ['vehicles'],
    async init(c) {
      ctx = c;
      await prepHumans(); // בסיס הפנים מה-Worker (התחיל כשהמודול נטען)
      char = buildCharacter({}, await takePrebuilt('npc.all')); // הרשת ופיקסלי הפנים — מה-Worker (core/main.js)
      body = createBody(char);
      phone = makePhone(); // נראה בפריים הראשון בלבד (הקומפילציה מראש של render מכירה אותו), ואז מוסתר עד לשיחה
      charGroup.add(char.mesh);
      bag = createBag({ ctx, group: charGroup });
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('radio:listening', onListen);
      ctx.on('vehicle:collision', onCollision);
      ctx.on('player:loan', (e) => { loan = e && e.vid != null ? { vid: e.vid, x: e.x, z: e.z, heading: e.heading } : null; });
      ctx.on('vehicle:landed', onLanded);
      ctx.on('audio:voice-start', onVoiceStart);
      ctx.on('audio:voice-end', onVoiceEnd);
      ctx.on('ui:choice', onCloset);
      ctx.on('vehicle:prop-hit', onProp);
      rescue.init(ctx);
      if (ctx.test) {
        api._camSettle = () => rig.settle();
        // _testHole(r) — בור ברדיוס r סביב יוסף (ברגל), ויוסף נופל לתוכו · _testHole(0) — ביטול
        api._testHole = (r = 6) => {
          if (!r) { testHole = null; return true; }
          if (state !== 'foot') return false;
          testHole = { x: foot.x, z: foot.z, r };
          foot.grounded = false; foot.vy = 0; foot.y -= 3;
          return true;
        };
      }
      canvasEl = ctx.api('render').canvas();
      if (canvasEl) canvasEl.addEventListener('mousedown', onMouseDown);
      const sp = W().spawn() || { x: 2000, z: 2000, heading: 0 };
      foot.x = sp.x; foot.z = sp.z; foot.heading = sp.heading || 0; foot.y = ground(sp.x, sp.z);
      savePrev(foot);
      cam.yaw = foot.heading;
      state = 'foot';
      const existing = (V().list() || []).find((v) => v.driver === 'player');
      const id = existing ? existing.id : V().spawn('van', sp, { driver: 'player' });
      if (!id || !enter(id, true)) state = 'foot';
      applyEnvMap();
      if (ctx.test && ctx.params.get('test') === 'player') ctx.log('מצב בדיקה של השחקן');
    },
    update(dt) {
      const inp = ctx.input;
      simT += dt;
      // תנוחת הפעולה נכנסת ויוצאת בעדינות (ברכב — לא)
      act.k = clamp(act.k + (act.want && (state === 'foot' || pup) ? ACTION_RATE[act.kind] || 3 : -3) * dt, 0, 1); // r4-ch34: גם לבובה
      if (!act.want && act.k <= 0) act.kind = null;
      if (act.prop) act.prop.visible = state === 'foot' || !!pup;
      if (bag) { const b = bagAt; b.free = state === 'foot' && !pup && !act.want && controlEnabled && !cut && !fly && !guided && !hiddenBy; b.x = foot.x; b.y = foot.y; b.z = foot.z; b.vid = state === 'drive' ? vid : null; b.last = lastVid; bag.step(b); }
      if (phones.g >= 0 || phones.on !== phones.shown || phones.shown) stepPhones(dt);
      rescue.update(dt);
      prevSeqT = seqT;
      prevSteerS = steerS;
      // כניסה/יציאה — רק E/Enter (use), כמו במשחק הקודם. ‏F (action) — תפריט המקום ופעולה במשימה
      const use = inp.pressed('use');
      const st0 = state; // יציאה מיידית (סירה) לא נכנסת שוב באותו צעד
      // מצלמה ברכב: C
      if (inp.pressed('camera') && (state === 'drive' || state === 'enter')) camIdx = (camIdx + 1) % DRIVE_MODES.length;
      // עכבר (נאסף ב-frame) → כיוון המצלמה ברגל
      if (cam.mouseDX || cam.mouseDY) {
        const sens = 0.0028 * (ctx.settings.get('mouseSensitivity') || 1);
        cam.yaw = wrapAngle(cam.yaw + cam.mouseDX * sens);
        cam.pitch = clamp(cam.pitch - cam.mouseDY * sens * (ctx.settings.get('invertY') ? -1 : 1), -0.9, 0.55);
        cam.mouseDX = cam.mouseDY = 0;
        cam.idle = 0;
      } else cam.idle += dt;

      if (state === 'drive') {
        const v = vid && carNow(vid);
        if (!v) { vid = null; geo = null; state = 'foot'; return; }
        // תאוצות (לתנועת הגוף של הנהג בלבד) וכמה ההגה מסתובב: הרבה בחניה, מעט במהירות
        const dv = (v.speed - prevV) / dt, wr = wrapAngle(v.heading - prevVh) / dt;
        prevV = v.speed; prevVh = v.heading;
        accS = damp(accS, clamp(dv, -14, 10), 5, dt); latS = damp(latS, clamp(wr * v.speed, -12, 12), 5, dt);
        wheelS = lerp(2.05, 0.5, smooth(4, 24, Math.abs(v.speed)));
        if (crewed === true) { pendingExit = false; steerS = damp(steerS, 0, 5, dt); } // הסקיפר נוהג (systems/fishing/sea): הפקודות לסירה באות ממנו
        else if (controlEnabled && !pendingExit) {
          const steer = inp.axis('x');
          // r6-cpu: אותו אובייקט בכל צעד (vehicles מעתיק את השדות)
          const k = keyCtl;
          k.throttle = inp.down('up') ? 1 : 0;
          k.steer = steer;
          // רווח — בלם הרגל: עוצר ישר, ואף פעם לא רוורס (foot). S — בלם יד בנסיעה (עם הגה: החלקה לסיבוב), ולאט או בעמידה — בלם ואז רוורס.
          // סוס, סירה, אופניים וכלי טיס — כמו קודם: S מאט או אחורה, ורווח — קפיצה, ירידה
          const S = inp.down('down'), SP = inp.down('handbrake'), land = !(isAir(v) || isBoat(v) || v.type === 'horse' || v.type === 'bicycle');
          k.foot = SP && land ? 1 : 0;
          k.handbrake = land ? (S && !SP && v.speed > 4 ? 1 : 0) : SP ? 1 : 0;
          k.brake = S && !(land && (SP || k.handbrake)) ? 1 : 0;
          k.boost = inp.down('boost') ? 1 : 0;
          k.keys = 1; // הגה ממקשים — מודל ההגה של המקלדת ב-vehicles (חד באיטי, יציב במהיר)
          V().setControls(vid, k);
          steerS = damp(steerS, steer, 7, dt);
          if (use && !crewed) {
            if (Math.abs(v.speed) < 2.5 || isAir(v)) exit();
            else pendingExit = true; // בולמים ואז יוצאים
          }
        } else if (pendingExit) {
          V().setControls(vid, park(v));
          steerS = damp(steerS, 0, 5, dt);
          if (Math.abs(v.speed) < 1.5) exit();
        } else {
          V().setControls(vid, park(v));
          steerS = damp(steerS, 0, 5, dt);
        }
      } else if (state === 'enter') {
        const v = vid && V().get(vid);
        if (!v) { vid = null; geo = null; state = 'foot'; approach = null; return; }
        V().setControls(vid, park(v));
        if (approach) {
          const [lx, lz] = approach[0];
          const w = carToWorld(v, lx, lz);
          // הדרך שנשארה: רחוק — רצים
          let rest = Math.hypot(w.x - foot.x, w.z - foot.z);
          for (let k = 1; k < approach.length; k++) rest += Math.hypot(approach[k][0] - approach[k - 1][0], approach[k][1] - approach[k - 1][1]);
          const arrived = steerTo(foot, w.x, w.z, dt, env, rest > 3.5);
          if (arrived || (approach.length > 1 && Math.hypot(w.x - foot.x, w.z - foot.z) < 0.9)) {
            approach.shift();
            if (!approach.length) {
              approach = null;
              seqT = prevSeqT = 0;
              // מיישרים את הדמות אל הדלת (המיזוג בפריים מחליק את זה)
            }
          }
          // הדרך חסומה (קיר, מעקה) — לא נשארים ללכת במקום: אחרי 0.6 שנ' בלי תזוזה, או 6 שנ' בסך הכול, מתחילים את הכניסה
          approachT += dt;
          approachStall = Math.hypot(foot.x - foot.prev.x, foot.z - foot.prev.z) < 0.25 * dt ? approachStall + dt : 0;
          if (approach && (approachT > 6 || approachStall > 0.6)) { approach = null; seqT = prevSeqT = 0; }
          if (!approach) seqStartYaw = wrapAngle(foot.heading - v.heading);
        } else {
          seqT += dt * seqRate;
          const fr = enterFrame(geo, seqT);
          setDoor(V(), vid, fr.door); doorSound(vid, fr.door);
          if (seqT >= ENTER.close) { state = 'drive'; setDoor(V(), vid, 0); }
          else if (seqT >= ENTER.unlock && controlEnabled && (inp.down('up') || inp.down('down'))) {
            // יוצאים לדרך — הדלת נסגרת תוך כדי
            state = 'drive'; shutDoor(vid, fr.door);
          }
        }
      } else if (state === 'exit') {
        const v = vid && V().get(vid);
        seqT += dt * seqRate;
        const done = !v || seqT >= EXIT.done;
        const moveIn = controlEnabled && (inp.axis('x') !== 0 || inp.axis('y') !== 0 || inp.down('handbrake'));
        if (v) { const a = exitDoor(seqT); setDoor(V(), vid, a); doorSound(vid, a); }
        if (done || (seqT >= EXIT.unlock && moveIn)) {
          // ממשיכים ברגל מהנקודה הנוכחית; את שארית היציאה מהרכב משלימים בהחלקה רכה
          if (v) {
            const now = exitPose(v, seqT), end = geo.real ? carToWorld(v, geo.door.x, geo.seat.z + 0.1) : exitPose(v, EXIT.done); // הולכים מיד — יוצאים ישר החוצה
            foot.x = now.x; foot.z = now.z; foot.heading = now.heading;
            foot.y = ground(now.x, now.z, v.y); foot.vy = 0; foot.grounded = true;
            yOff = now.y - foot.y; // בציור: יורדים מהמושב בהדרגה
            savePrev(foot);
            if (!done) foot.slide = { dx: end.x - now.x, dz: end.z - now.z, t: 0.22 };
            // הדלת נסגרת לבד
            closingDoor = { vid, t: seqT };
          }
          state = 'foot';
          vid = null;
          geo = null;
        } else {
          const sp = exitPose(v, seqT);
          foot.prev.x = foot.x; foot.prev.z = foot.z; foot.prev.y = foot.y; foot.prev.heading = foot.heading;
          foot.x = sp.x; foot.z = sp.z; foot.y = sp.y; foot.heading = sp.heading;
        }
      }
      if (closingDoor) {
        closingDoor.t += dt * seqRate;
        const vv = V().get(closingDoor.vid);
        const a = closingDoor.a != null ? closingDoor.a * (1 - smooth(0, 0.4, closingDoor.t)) : exitDoor(closingDoor.t, true), over = closingDoor.t >= (closingDoor.a != null ? 0.4 : 0.88);
        if (vv) { setDoor(V(), closingDoor.vid, over ? 0 : a); doorSound(closingDoor.vid, over ? 0 : a); }
        if (!vv || over) closingDoor = null;
      }
      if (state === 'foot') {
        if (guided) {
          guided.t += dt;
          if (!guided.there) guided.there = steerTo(foot, guided.x, guided.z, dt, env) || Math.hypot(guided.x - foot.x, guided.z - foot.z) < 0.12 || guided.t > 1.2;
          if (guided.there) {
            savePrev(foot);
            const dh = wrapAngle(guided.h - foot.heading);
            foot.speed = damp(foot.speed, 0, 12, dt); foot.moving = damp(foot.moving, 0, 10, dt);
            foot.heading = wrapAngle(foot.heading + clamp(dh, -7 * dt, 7 * dt));
            if (Math.abs(dh) < 0.03 || guided.t > 1.7) { cam.yaw = guided.h; cam.idle = 0; guided = null; } // בסוף הקטע המצולם המצלמה חוזרת מאחורי הגב
          }
        }
        const ctl = controlEnabled && !guided
          ? { fwd: inp.axis('y'), side: inp.axis('x'), run: inp.down('boost'), jump: inp.pressed('handbrake') }
          : {};
        if (aloft) { savePrev(foot); foot.x = aloft.x; foot.y = aloft.y; foot.z = aloft.z; foot.heading = aloft.heading; foot.speed = 0; }
        const r = aloft || guided ? NO_STEP : stg.go && !controlEnabled ? stageWalk(dt) : stepFoot(foot, dt, ctl, env, cam.yaw);
        stageGaze(dt);
        if (r.jumped) ctx.emit('player:jump', {});
        // המצלמה נגררת בעדינות אל כיוון ההליכה (כשהעכבר לא זז)
        if (cam.idle > 0.9 && foot.speed > 0.8 && !stg.go) {
          const dh = wrapAngle(foot.heading - cam.yaw);
          if (Math.abs(dh) < 2.0) cam.yaw = angleLerp(cam.yaw, foot.heading, 1 - Math.exp(-0.9 * (foot.speed / FOOT.walk) * dt * 0.6));
          cam.pitch = damp(cam.pitch, -0.2, 0.8, dt);
        }
        if (controlEnabled && use && st0 === 'foot') {
          const o = bikeOffer();
          let id = o && o.vid;
          if (o && o.rack != null) id = ctx.api('city').bikeRackTake(o.rack); // הזוג נעלם מהמתקן ואופניים אמיתיים במקומו — באותו צעד
          if (!id) id = V().nearest(foot.x, foot.z, ENTER_RADIUS, enterable) || boatBeside() || ctx.api('moored').take(foot.x, foot.z, foot.y); // r6-moored: סירה חונה הופכת לרכב כשעולים עליה
          if (!id && !missionHere()) { const C = ctx.api('city'); id = C.parkedLook ? C.parkedLook(foot.x, foot.z) : null; if (id) V().setLocked(id, false); } // r8-bikes: כלי חונה שעומדים מולו, לא רק צמוד
          const lk = id && V().moored ? V().moored(id) : null;
          if (lk && lk.lock) ctx.api('ui').toast(lk.lock, { kind: 'info', icon: 'anchor', ms: 2600 }); // r5-boats: סירה למכירה / בעבודה
          else if (id) enter((V().towedBy && V().towedBy(id)) || id); // רכב שמחובר לגרר לא נכנסים אליו — E לידו מכניס לגרר
          else if (V().lockWhy) { const q = V().nearest(foot.x, foot.z, ENTER_RADIUS, (v) => !!V().lockWhy(v.id)); if (q) ctx.api('ui').toast(V().lockWhy(q), { kind: 'info', icon: 'fire', ms: 2600 }); }
        }
      }
      // (r6-bikes) "E — לרכוב על האופניים"
      if (simT >= bikeAt || state !== 'foot') { bikeAt = simT + 0.12; bikeHint(state === 'foot' && controlEnabled && !guided && !pup && !cut && !fly && ((o) => (o ? (o.horse ? 'horse' : true) : false))(bikeOffer())); }
      // קטע מצולם
      if (cut) {
        cut.t += dt;
        cut.px = cut.x; cut.py = cut.y; cut.pz = cut.z; cut.plx = cut.lx; cut.ply = cut.ly; cut.plz = cut.lz;
        if (cut.then !== 'hold' && cut.t >= cut.duration) { cut = null; }
      }
      if (++poiTick >= 12) { poiTick = 0; checkPois(); }
      if (++distTick >= 30) { distTick = 0; checkDistrict(); }
      emitCam();
    },
    frame(alpha, real) {
      const render = ctx.api('render');
      const camera = render.camera();
      if (!camera) return;
      if ((envCheck += real || 0) > 1) { envCheck = 0; applyEnvMap(); }
      const placed = pup ? placePuppet(real, alpha || 0) : placeCharacter(alpha || 0);
      const cm = cameraMode();
      char.mesh.visible = pup ? pup.visible && !hiddenBy : placed && !(cm === 'hood' && state === 'drive') && !fly && !hiddenBy;
      if (bag) { const b = bagOut; b.char = char; b.visible = char.mesh.visible; b.inside = !!pup; b.floor = pup ? pup.y : charGroup.position.y; b.dt = real; b.camera = camera; bag.frame(b); }
      // עכבר
      const ms = ctx.input.mouse();
      const active = !!(ms.locked || ms.buttons);
      if (active && (ms.dx || ms.dy)) {
        if (state === 'foot' || cm === 'foot') { cam.mouseDX += ms.dx; cam.mouseDY += ms.dy; }
      }
      // r6-cpu: אותם אובייקטים בכל פריים (המצלמה לא שומרת אותם); spec של הדגם — במטמון לפי הסוג
      const Va = V();
      const v = vid && carNow(vid);
      const spec = v && specOf(v.type);
      const tel = v && (Va.telemetryInto ? Va.telemetryInto(vid, _tel) : Va.telemetry(vid));
      const info = _info;
      info.mode = cm; info.dt = real || 1 / 60; info.env = env; info.lookBack = ctx.input.down('lookBack') && state === 'drive';
      const mo = info.mouse;
      mo.dx = cm !== 'foot' && active ? ms.dx : 0; mo.dy = cm !== 'foot' && active ? ms.dy : 0; mo.active = active && cm !== 'foot' && (ms.dx !== 0 || ms.dy !== 0);
      if (v) {
        const c = _car;
        c.obj = vehObj(); c.speed = v.speed; c.vmax = spec ? spec.vmax : 45; c.len = spec ? spec.len : 4.6; c.h = spec ? spec.h : 1.45;
        c.bike = soft(v.type); c.horse = v.type === 'horse';
        c.eyeLocal = geo ? geo.eye : EYE0; c.nitro = tel ? !!tel.nitroOn : false; c.steer = steerS; c.airborne = tel ? tel.onGround === false : false;
        c.air = spec && spec.kind === 'air' ? Va.air.state(vid) : null; // r5-fly: מצלמת הטיסה
        info.car = c;
      } else info.car = null;
      const fo = info.foot;
      fo.x = charGroup.position.x; fo.y = state === 'foot' ? lerp(foot.prev.y, foot.y, alpha || 0) : charGroup.position.y; fo.z = charGroup.position.z;
      fo.heading = foot.heading; fo.speed = foot.speed; fo.run = foot.runW; fo.camYaw = cam.yaw; fo.camPitch = cam.pitch;
      { // נכנסים לרכב גבוה: המצלמה מהצד החיצוני, מאחורי יוסף ומול הדלת — לא בתוך התא
        const v = state === 'enter' && V().get(vid), s = v && specOf(v.type); fo.face = null;
        if (s && s.kind !== 'boat' && s.h > 1.9) { const side = (foot.x - v.x) * Math.cos(v.heading) + (foot.z - v.z) * Math.sin(v.heading), front = (foot.x - v.x) * Math.sin(v.heading) - (foot.z - v.z) * Math.cos(v.heading); if (Math.abs(side) > s.w / 2 - 0.35 && Math.abs(front) < s.len / 2 + 0.6) fo.face = v.heading - Math.sign(side) * (Math.PI / 2 - 0.35); }
      }
      info.cut = null; info.blendDur = undefined;
      if (fly) {
        info.cut = fly.frame(real || 1 / 60);
      } else if (cut) {
        // בין שני צעדי סימולציה — מיזוג (תנועה חלקה בכל קצב פריימים)
        const a = clamp(alpha === undefined ? 1 : alpha, 0, 1), q = _cut;
        q.x = lerp(cut.px, cut.x, a); q.y = lerp(cut.py, cut.y, a); q.z = lerp(cut.pz, cut.z, a);
        q.lx = lerp(cut.plx, cut.lx, a); q.ly = lerp(cut.ply, cut.ly, a); q.lz = lerp(cut.plz, cut.lz, a); q.fov = cut.fov;
        info.cut = q;
        info.blendDur = cut.blend;
      }
      rig.update(camera, info);
    },
    save() {
      const p = position();
      if (aloft) { const o = aloft.safe ? aloft.safe() : safePose(p.x, p.z, p.heading, true); p.x = o.x; p.z = o.z; p.heading = o.heading || 0; p.y = o.y ?? ground(o.x, o.z); } // r9-sky: שמירה באוויר — על הקרקע
      { const q = state === 'foot' && volumeAt(p.x, p.z), o = q && q.field && q.field.safe ? q.field.safe() : null; if (o) { p.x = o.x; p.z = o.z; p.heading = o.heading; p.y = ground(o.x, o.z); } } // r7-trains: שמירה בתוך רכבת
      { const C = ctx.api('city').cablecar, c = C && C(), o = c && c.saveSpot && c.saveSpot(); if (o) { p.x = o.x; p.z = o.z; p.heading = o.heading; p.y = ground(o.x, o.z); } } // שמירה בקרון: התחנה שממנה יצאו, והכרטיס נשמר (cableTicket)
      const tool = (id) => !!(id && V().isTool && V().isTool(id)); // המלגזה של משמרת בנמל לא נשמרת
      // רכב שלא שלנו (נסיעת מבחן, האירוע player:loan): אחרי טעינה הנסיעה נגמרה — יוסף ברגל במקום ההחזרה, ולא נשאר עם הרכב
      if (loan && loan.vid === vid) return { mode: 'foot', x: loan.x, z: loan.z, heading: loan.heading, vtype: null, cam: camIdx, car: null, wear: wardrobe.save(), own: bag ? bag.save(null) : null };
      const v = vid && !tool(vid) && V().get(vid);
      // car — הרכב שנוהגים בו, או (ברגל) האחרון שנהגו בו אם הוא קרוב: עם הצבע, הנזק והמקום שלו
      const near = v || (lastVid && !tool(lastVid) && V().get(lastVid));
      const st = near && (v || Math.hypot(near.x - p.x, near.z - p.z) < 300) && V().saveState ? V().saveState(near.id) : null;
      const kept = (id) => { const C = ctx.api('city'); return !!(C && C.leftHas && C.leftHas(id)); }; // כלי שנלקח ברחוב — city/street/left.js
      const cars = V().saveState ? mine.filter((id) => id !== (near && near.id) && !kept(id)).map((id) => V().get(id)).filter((q) => q && q.driver === 'none' && !q.towedBy && Math.hypot(q.x - p.x, q.z - p.z) < 300).map((q) => V().saveState(q.id)).filter(Boolean) : [];
      return { mode: tool(vid) || api.mode() === 'sky' ? 'foot' : api.mode(), x: p.x, y: p.y, z: p.z, heading: p.heading, vtype: v ? v.type : null, cam: camIdx, car: st || null, ...(cars.length ? { cars } : null), wear: wardrobe.save(), own: bag ? bag.save(st ? near.id : null) : null };
    },
    load(s) {
      if (!s) return;
      wardrobe.load(s.wear); // שמירה ישנה בלי wear — הבגדים הרגילים
      if (bag) bag.clear();
      foot.pace = 1;
      controlEnabled = true; // CH2-C01: שמירה נטענת — השליטה חוזרת (גם אם נטענה באמצע רצף שנעל אותה)
      if (Number.isInteger(s.cam)) camIdx = clamp(s.cam, 0, DRIVE_MODES.length - 1);
      cut = null; hiddenBy = false; crewed = false; fly = null; aloft = null;
      api.puppet(null); api.setAction(null);
      // הרכב שלפני הטעינה (המיניוואן של ההתחלה, או מה שנהגו בו עכשיו) — לא חלק מהשמירה: מפנים אותו.
      // קודם הוא נשאר אצל השחקן: אחרי רענון כל רכב — גם ספורט, גם סירה בים — הפך למיניוואן
      if (state !== 'foot' || vid) dropVehicle(true);
      else if (lastVid && V().get(lastVid) && V().get(lastVid).driver === 'none') V().despawn(lastVid);
      lastVid = null;
      for (const id of mine.splice(0)) { const q = V().get(id), C = ctx.api('city'); if (q && q.driver === 'none' && !(C && C.leftHas && C.leftHas(id))) V().despawn(id); } // שאר הרכבים שלו מלפני הטעינה: מה שבשמירה חוזר למטה
      for (const c of Array.isArray(s.cars) ? s.cars.slice(0, 3) : []) {
        if (!c || typeof c.type !== 'string' || !Number.isFinite(c.x) || !Number.isFinite(c.z)) continue;
        const boat = isBoat(c), ok = boat ? rescue.deep(c.x, c.z) : !rescue.badSpot(c.x, c.z);
        const id = ok ? spawnSaved(c, { x: c.x, z: c.z, heading: Number(c.heading) || 0 }) : null;
        if (id) mine.push(id);
      }
      lastVid = null;
      const car = s.car && typeof s.car === 'object' && typeof s.car.type === 'string' ? s.car : null;
      if (s.mode === 'drive' && isAir({ type: (car && car.type) || s.vtype })) {
        const type = (car && car.type) || s.vtype, pose = airPose(type, Number(s.x) || 2560, Number(s.z) || 3462, Number(s.heading) || 0);
        const id = spawnSaved(car || { type }, pose);
        if (id) enter(id, true); else teleport(pose.x, pose.z, pose.heading);
        rig.reset();
      } else if (s.mode === 'drive') {
        const type = (car && car.type) || s.vtype || 'van';
        const boat = isBoat({ type });
        const x = s.x, z = s.z;
        const pose = boat && Number.isFinite(x) && Number.isFinite(z) && rescue.deep(x, z) ? { x, z, heading: s.heading || 0 } : safePose(x, z, s.heading, boat);
        // סירה שנשמרה על היבשה (או בלי מקום תקין) — יוסף ברגל על הכביש; רכב — ממשיך לנסוע
        const id = boat && !rescue.deep(pose.x, pose.z) ? null : spawnSaved(car || { type }, pose);
        if (id) enter(id, true);
        teleport(pose.x, pose.z, pose.heading || 0);
      } else {
        const pose = safePose(s.x, s.z, s.heading, true);
        clearSpot(pose, 0.5); // יוסף לא עומד בתוך רכב
        teleport(pose.x, pose.z, pose.heading || 0);
        if (Number.isFinite(s.y) && pose.x === s.x && pose.z === s.z) { foot.y = ground(s.x, s.z, s.y); savePrev(foot); } // מתחת לגשר — נשארים מתחתיו
        // הרכב שחנה ליד — מחכה שם
        if (car && Number.isFinite(car.x) && Number.isFinite(car.z)) {
          const boat = isBoat(car);
          if (isAir(car)) spawnSaved(car, airPose(car.type, car.x, car.z, Number(car.heading) || 0)); else if (boat ? rescue.deep(car.x, car.z) : !rescue.badSpot(car.x, car.z)) spawnSaved(car, { x: car.x, z: car.z, heading: Number(car.heading) || 0 });
          else if (!boat) spawnSaved(car, rescue.roadSpot(car.x, car.z, false));
        }
      }
      // נשמר על גג גבוה (המלון, המגדלור, גשר השמיים): חוזרים לאותו גג. קודם יוסף מצא את עצמו למטה ליד המים, והמסוק שלו למעלה
      if (s.mode !== 'drive' && Number.isFinite(s.y) && s.y - foot.y > 12) { const D = ctx.api('city').decks?.(); if (D) for (const id of D.list()) { const d = D.def(id), y = d && d.ground ? d.ground(s.x, s.z) : null; if (Number.isFinite(y) && Math.abs(y - s.y) < 2.5) { D.close(); D.open(id, { at: { x: s.x, z: s.z, heading: s.heading || 0 } }); break; } } }
      if (bag) bag.load(s.own, lastVid); // אחרי הרכב: תיק שהיה בתא המטען — בתא של הרכב שנטען. שמירה ישנה — ריק
    },
    snapshot() {
      const p = position();
      return {
        mode: api.mode(), vehicle: api.vehicle(), x: +p.x.toFixed(3), z: +p.z.toFixed(3), y: +p.y.toFixed(3), heading: +p.heading.toFixed(4), speed: +p.speed.toFixed(3),
        near: [...near], state: state === 'foot' ? (!foot.grounded ? 'air' : foot.speed > 3.2 ? 'run' : foot.speed > 0.2 ? 'walk' : 'idle') : state,
        cam: cameraMode(), phones: phones.shown, grounded: foot.grounded, seq: +seqT.toFixed(3), district: district ? district.id : null, rescue: rescue.snapshot(),
      };
    },
    dispose() {
      if (canvasEl) canvasEl.removeEventListener('mousedown', onMouseDown);
      if (vid) setDoor(V(), vid, 0);
      if (bag) { bag.dispose(); bag = null; }
      if (phone) { phone.userData.dispose(); phone.removeFromParent(); phone = null; }
      ctx && ctx.api('render').remove(root);
      if (char) { char.mesh.material = matOf(); char.dispose(); }
      if (onePass) { onePass.dispose(); onePass = null; }
    },
    api,
  };
}

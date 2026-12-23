// השחקן והמצלמה (player) — המערכת המלאה. החוזה: PLAN.md סעיף 12.6.
// יוסף יהודה: דמות בקוד (character.js) עם אנימציה פרוצדורלית (animator.js), תנועה ברגל (foot.js),
// כניסה/יציאה מרכב עם פתיחת דלת (seat.js; הדלת — vehicles.setDoor אם קיים), ומצלמות (camera.js).
// מצבים פנימיים: foot · enter (גישה לדלת → פתיחה → ישיבה) · drive · exit. ‏mode() החוזי: 'drive' מרגע enter, 'foot' מרגע exit.
// הכול בסימולציה (update) דטרמיניסטי; frame — רק ציור ומצלמה. מקשים: WASD, Shift ריצה, רווח קפיצה (ברכב — בלם יד),
// E או Enter — כניסה/יציאה (F — תפריט המקום / פעולה במשימה, לא כאן), C מצלמה, Q מבט לאחור, עכבר — סיבוב (נעילת סמן בלחיצה על המשחק).
import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle, angleLerp, headingOf } from '../../core/util.js';
import { buildCharacter, DIM } from './character.js';
import { createSolver, newPose, blendInto, copyPose, idlePose, gaitPose, airPose, applyLanding, sitPose, SEAT, GAIT } from './animator.js';
import { actionPose, HOLD } from './action_pose.js'; // תנוחות פעולה במשימות (מרימים, בודקים, מתקינים)
import { createFoot, stepFoot, steerTo, savePrev, FOOT } from './foot.js';
import { volumeFloor, volumeMove, volumeRay, volumeAt } from '../../shared/volumes.js'; // r4-fortress: מקומות עם כמה מפלסים (מגדל השעון, המבצר)
import { seatGeometry, setDoor, enterFrame, exitFrame, ENTER, EXIT } from './seat.js';
import { createCameraRig, DRIVE_MODES } from './camera.js';
import { createFlyover } from './flyover.js';
import { createRescue } from './rescue.js';
import { createOnePass } from './onepass.js'; // r3-interior-cam: יוסף בקריאת ציור אחת בתוך מבנים // r9-wasted: פינוי לבית החולים, R לרכב תקוע

const POI_RADIUS = 30;
const ENTER_RADIUS = 5;
const ANIM_ENTER_MAX = 7; // רחוק מזה — כניסה מיידית (api של משימות)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

export default function createPlayer() {
  let ctx = null;
  let state = 'drive'; // foot | enter | drive | exit
  let vid = null; // הרכב של השחקן (גם בזמן כניסה/יציאה)
  let controlEnabled = true;
  let hiddenBy = false; // r3-cablecar: הדמות מוסתרת בזמן נסיעה ברכבל (היא בתוך הקרון, והמצלמה שם)
  let geo = null; // גאומטריית המושב של הרכב הנוכחי
  let seqT = 0, prevSeqT = 0; // זמן ברצף הכניסה/היציאה
  let approach = null; // נקודות דרך אל הדלת
  let pendingExit = false;
  let closingDoor = null; // הדלת נסגרת לבד אחרי יציאה שנקטעה בהליכה
  let approachT = 0, seqStartYaw = 0;
  let yOff = 0;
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
  let char = null, solver = null;
  const root = new THREE.Group();
  root.name = 'player';
  const charGroup = new THREE.Group();
  charGroup.name = 'yosef-root';
  root.add(charGroup);
  // פעולה במשימה (action_pose.js): kind — התנוחה, k — המשקל (נכנס ויוצא בעדינות), prop — חפץ בידיים (ילד של הקבוצה של יוסף)
  const act = { kind: null, want: null, k: 0, prop: null };
  const rig = createCameraRig();
  const rescue = createRescue({ exitNow: () => exit(true) });
  const pose = newPose(), poseA = newPose(), poseB = newPose(), poseFrom = newPose(), lastPose = newPose();
  let fadeT = 1, fadeDur = 0.25, lastAnimKey = '';
  let canvasEl = null;
  let envTex = null, envCheck = 0;
  let pup = null; // r3-interior-cam: יוסף בתוך מבנה (api.puppet)
  let onePass = null; // החומר האחד של יוסף בתוך מבנים (3 קריאות → 1)
  const poseC = newPose();
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };
  const onCollision = (e) => { if (e && e.vid === vid && state === 'drive') rig.kick(clamp(e.impulse / 40, 0.05, 0.8)); };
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
  let testHole = null; // רק ב-?test (tests/player/unstuck.mjs): "בור" בקרקע — מדמה נפילה מתחת לשטח
  // (r4-bridges) y — גובה הרגליים של מי ששואל: סיפון שגבוה מהן ביותר מ-2.2 מ' הוא "תקרה" — עומדים על מה שמתחתיו (קודם: קפיצה אל הגשר)
  // (r4-fortress) yIn — הגובה לבחירת הרצפה במקום עם כמה מפלסים (המצלמה: הגובה שלה, לא של השחקן); בלי גובה — מפלס הכניסה
  const UNDER = 2.2;
  const ground = (x, z, y, yIn = y) => {
    if (testHole && (x - testHole.x) ** 2 + (z - testHole.z) ** 2 < testHole.r * testHole.r) return -80;
    if (platform && state === 'foot') { const y = platform.ground(x, z); if (y != null) platY = y; if (platY != null) return platY; } // נדחפים אל מעבר לשפה — נשארים בגובה המרפסת, לא נופלים
    const w = W();
    let g = w.raycastGround(x, z);
    if (!Number.isFinite(g)) g = w.heightAt(x, z);
    if (y !== undefined && g > y + UNDER) { const h = w.heightAt(x, z), d = w.deckAt ? w.deckAt(x, z) : null; g = d != null && d > h && d <= y + UNDER ? d : h; }
    return volumeFloor(x, z, yIn, Number.isFinite(g) ? g : 0);
  };
  const NO_BOXES = [];
  const env = {
    ground,
    move: volumeMove,
    water: (x, z, y) => {
      if (platform) return platform.ground(x, z) == null;
      const w = W();
      if (!w.isWater(x, z)) return false;
      // (r4-bridges) על סיפון של גשר (הרגליים בגובה שלו) — הולכים גם מעל מים עמוקים; מתחתיו — לא
      if (y !== undefined) { const b = ctx.api('city').heightOnRoad(x, z); if (b != null && b > (w.waterLevel() || 0) + 0.6 && y > b - 1.2) return false; }
      if (w.deckAt && w.deckAt(x, z) != null) return false; // על רציף — הולכים
      const h = w.heightAt(x, z);
      if (Number.isFinite(h) && h >= -0.45) return false;
      // על סיפון מעל המים (גשר, אי בנוי, מזח — env.addDeck) הולכים; קודם גשר מעל ים עמוק עצר את ההליכה (r4-island, r4-inside-towers)
      if (w.raycastGround(x, z) > 0.3) return false;
      const c = ctx.api('city'), dk = c && c.heightOnRoad ? c.heightOnRoad(x, z) : null;
      return !(Number.isFinite(dk) && dk > 0.2);
    },
    boxes: (x, z, r, y) => { // y — גובה הרגליים (מתחת לגשר "כאן" הוא הקרקע ולא הסיפון)
      if (platform) return platform.boxes || NO_BOXES;
      const list = ctx.api('city').collidersNear(x, z, r) || [];
      const out = [], here = ground(x, z, y);
      for (const b of list) {
        if (typeof b.id === 'string' && b.id.startsWith('vol:')) continue; // הולך הרגל נכנס — הקירות עצמם ב-volumes
        // (r4-bridges) מעקות ועמודים של גשרים (rail) — עם גובה מוחלט: לא חוסמים את מי שהולך מתחת לסיפון או מעל לעמוד
        if (b.rail && Number.isFinite(b.y0) && Number.isFinite(b.y1)) { out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: b.y0, top: b.y1 }); continue; }
        if (b.y1 < here - 1) continue; // כולה מתחת למשטח שהולכים עליו (עמוד של גשר מתחת לסיפון)
        const base = ground((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
        out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: base - 5, top: base + (b.h || 8) });
      }
      return out;
    },
    vehicles: (x, z) => {
      const id = V().nearest(x, z, 7, (v) => v.id !== vid || state === 'foot');
      if (!id) return [];
      const v = V().get(id);
      const s = v && V().spec(v.type);
      if (!v || !s) return [];
      return [{ x: v.x, y: v.y, z: v.z, heading: v.heading, len: s.len, w: s.w, h: s.h }];
    },
    raycast: (o, d, far) => {
      const r = ctx.api('city').raycast({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }, far);
      const hit = r && r.point && !(typeof r.id === 'string' && r.id.startsWith('vol:')) ? r : null;
      let t = volumeAt(o.x, o.z, far + 1) ? volumeRay(o, d, far) : Infinity;
      // הבתים (home) לא נמצאים ברשת של העיר — שהמצלמה לא תיכנס לקירות שלהם (r4-gfx-inside2)
      let H = null; try { H = ctx.api('home'); } catch (e) { /* */ }
      const h = H && H.camHit ? H.camHit(o, d, Math.min(far, t, hit ? hit.distance : Infinity)) : null;
      if (h != null) t = Math.min(t, h);
      if (t < Infinity && !(hit && hit.distance <= t)) return { point: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, distance: t };
      return hit;
    },
  };

  // ---------- עזרים ----------
  // "חניה" בזמן כניסה/יציאה/בלי שליטה: בולמים רק כשנוסעים. בעמידה — בלם יד בלבד, כי אצל נהג 'player'
  // בלם מוחזק בעמידה = הילוך אחורי (vehicles/physics) — והרכב היה זוחל אחורה מהדמות.
  const PARK_MOVING = Object.freeze({ throttle: 0, brake: 1, steer: 0, handbrake: 1, boost: 0 });
  const PARK_STILL = Object.freeze({ throttle: 0, brake: 0, steer: 0, handbrake: 1, boost: 0 });
  const keyCtl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, keys: 1 };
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
    o.x = foot.x; o.y = foot.y; o.z = foot.z; o.heading = foot.heading; o.speed = foot.speed; o.kmh = Math.round(Math.abs(foot.speed) * 3.6);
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

  const isBoat = (v) => { const sp = v && V().spec(v.type); return !!sp && sp.kind === 'boat'; };
  // יבשה (חוף/מזח) — הקרקע (כולל סיפון/מזח) לא מתחת למים
  const dry = (x, z, y) => ground(x, z, y) > (W().waterLevel() || 0) + 0.05; // (r4-bridges) y — גובה הסירה: סיפון שמעליה הוא לא חוף
  // נקודת יבשה ליד הסירה (עד 9 מ' מהדופן) — לשם יורדים. אין — null
  function landNear(v) {
    for (let r = 1.5; r <= 10; r += 0.75) {
      let best = null;
      for (let k = 0; k < 24; k++) {
        const a = v.heading + (k / 24) * Math.PI * 2;
        const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
        if (dry(x, z, v.y)) { const d = Math.hypot(x - v.x, z - v.z); if (!best || d < best.d) best = { x, z, d }; }
      }
      if (best) {
        // צעד נוסף פנימה — לא על השפה ממש
        const dx = (best.x - v.x) / best.d, dz = (best.z - v.z) / best.d;
        const x2 = best.x + dx * 1.2, z2 = best.z + dz * 1.2;
        return dry(x2, z2, v.y) ? { x: x2, z: z2 } : best;
      }
    }
    return null;
  }
  let noExitT = -99;

  // כניסה. instant — בלי אנימציה (משימות, טעינה, התחלה)
  function enter(id, instant = false) {
    const v = id && V().get(id);
    if (!v) return false;
    if (state === 'drive' && vid === id) return true;
    foot.pace = 1;
    if (state === 'drive' || state === 'enter') return false;
    const fromExit = state === 'exit';
    const d = Math.hypot(v.x - foot.x, v.z - foot.z);
    vid = id;
    geo = seatGeometry(V(), id);
    V().setDriver(id, 'player');
    V().setControls(id, park(v));
    pendingExit = false;
    // סירה — עולים ישר (אין דלת, והדרך "מסביב" עוברת במים)
    if (instant || fromExit || d > ANIM_ENTER_MAX || !geo || isBoat(v)) {
      state = 'drive';
      approach = null;
      setDoor(V(), id, 0);
    } else {
      state = 'enter';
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
      approachT = 0;
    }
    ctx.emit('player:enter-vehicle', { vid: id, type: v.type });
    return true;
  }

  function exit(instant = false) {
    if (!vid || (state !== 'drive' && state !== 'enter')) return false;
    const v = V().get(vid);
    const old = vid;
    // סירה: יורדים רק ליבשה (חוף/מזח) קרובה — לא בלב ים
    let land = null;
    if (v && isBoat(v)) {
      land = landNear(v);
      if (!land) {
        pendingExit = false;
        if (simT - noExitT > 2) { noExitT = simT; ctx.api('ui').toast('אי אפשר לצאת כאן — התקרב לחוף או למזח', { kind: 'warn', ms: 2500 }); }
        ctx.emit('player:exit-blocked', { vid: old, reason: 'water' });
        return false;
      }
    }
    V().setDriver(vid, 'none');
    if (land) {
      state = 'foot';
      foot.x = land.x; foot.z = land.z; foot.heading = headingOf(land.x - v.x, land.z - v.z);
      foot.y = ground(foot.x, foot.z, v.y);
      setDoor(V(), old, 0);
    } else if (v && geo && !instant && Math.abs(v.speed) < 2.5) {
      state = 'exit';
      seqT = prevSeqT = 0;
      const sp = exitPose(v, 0);
      foot.x = sp.x; foot.z = sp.z; foot.y = sp.y; foot.heading = sp.heading;
    } else {
      state = 'foot';
      if (v) {
        const g = geo || seatGeometry(V(), old);
        const w = carToWorld(v, g ? g.door.x : -2.2, g ? g.door.z : 0);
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
    ctx.emit('player:exit-vehicle', { vid: old });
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
    mode: () => (state === 'drive' || state === 'enter' ? 'drive' : 'foot'),
    position,
    positionInto: (o) => (o ? positionInto(o) : null),
    vehicle: () => (state === 'drive' || state === 'enter' ? vid : null),
    enter: (id) => enter(id),
    /** מרפסת גבוהה (rooms/highdeck.js): p = { ground(x, z) → y | null, boxes?: [{minX, maxX, minZ, maxZ, top}] } או null */
    setPlatform(p) { platform = p || null; platY = null; return !!platform; },
    platform: () => !!platform,
    exit: () => exit(),
    teleport,
    setControlEnabled(v) { controlEnabled = !!v; },
    setHidden(v) { hiddenBy = !!v; },
    hidden: () => hiddenBy,
    controlEnabled: () => controlEnabled,
    nearPois: () => [...near],
    // r3-interior-cam: "בובה" — יוסף מוצג במקום ההולך של מבנה פנימי (הבית, הטרמינל…), באותו מודל ובאותה אנימציה
    // (עמידה/הליכה/ריצה/מדרגות/ישיבה). p = {x,y,z (עולם), heading, speed, run, seat 0|1, seatH, climb (מ"ש אנכי), layer, visible}.
    // null — חזרה לשחקן הרגיל. הגוף האמיתי (foot) נשאר במקומו ליד הדלת. src/shared/interior_cam.js קורא לזה בכל פריים.
    puppet(p) {
      if (!p) {
        if (pup && pup.layer && char) char.mesh.layers.disable(pup.layer);
        if (pup && char) { char.mesh.material = char.materials; char.mesh.castShadow = true; }
        if (pup) charGroup.rotation.order = 'XYZ'; // r4-ch34
        pup = null; lastAnimKey = '';
        return true;
      }
      if (![p.x, p.y, p.z].every(Number.isFinite)) return false;
      if (!pup && char) {
        try { if (!onePass) { onePass = createOnePass(char); onePass.envMap = envTex; } char.mesh.material = onePass; } catch (e) { onePass = null; }
        char.mesh.castShadow = false; // בתוך מבנה הגג מצל ממילא — בלי מעבר צל לדמות (קריאת ציור פחות)
      }
      if (!pup) { pup = { x: p.x, y: p.y, z: p.z, heading: p.heading || 0, prevH: p.heading || 0, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer: 0, visible: true, phase: 0, moving: 0, runW: 0, seatK: 0, turn: 0, climbK: 0 }; }
      const L = p.layer | 0;
      if (L !== pup.layer && char) { if (pup.layer) char.mesh.layers.disable(pup.layer); if (L) char.mesh.layers.enable(L); pup.layer = L; }
      pup.x = p.x; pup.y = p.y; pup.z = p.z; pup.heading = Number.isFinite(p.heading) ? p.heading : pup.heading;
      pup.speed = Math.max(0, p.speed || 0); pup.run = p.run || 0; pup.seat = p.seat ? 1 : 0; pup.seatH = p.seatH || 0.46;
      pup.climb = p.climb || 0; pup.pitch = p.pitch || 0; pup.visible = p.visible !== false;
      return true;
    },
    puppetOn: () => !!pup,
    // קטע מצולם: {x,y,z, lx,ly,lz, duration (שניות), then:'back'|'hold', fov}. null — ביטול
    // blend: זמן המעבר אל הקטע (שניות; 0 — חיתוך ישר). cameraCut(null, {jump:true}) — חזרה בלי מעבר (כשהמצלמה רחוקה מאוד)
    cameraCut(c, back) {
      if (!c && back && back.jump) rig.reset();
      if (!c) { cut = null; emitCam(); return true; }
      if (![c.x, c.y, c.z, c.lx, c.ly, c.lz].every(Number.isFinite)) return false;
      cut = { x: c.x, y: c.y, z: c.z, lx: c.lx, ly: c.ly, lz: c.lz, fov: c.fov || 55, t: 0, duration: Number.isFinite(c.duration) ? c.duration : 3, then: c.then || 'back', blend: Number.isFinite(c.blend) ? Math.max(0.001, c.blend) : 0.9, px: c.x, py: c.y, pz: c.z, plx: c.lx, ply: c.ly, plz: c.lz };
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
    view(yaw, pitch) { if (Number.isFinite(yaw)) cam.yaw = wrapAngle(yaw); if (Number.isFinite(pitch)) cam.pitch = clamp(pitch, -0.9, 0.55); cam.idle = 0; },
    // פעולה במשימה: setAction('carry'|'inspect'|'work'|…, {prop}) — תנוחה וחפץ בידיים; setAction(null) — חזרה לרגיל
    setAction(kind, opts = {}) {
      act.want = kind || null;
      // מתנוחה לתנוחה (הרמה → סחיבה): מיזוג קצר ולא קפיצה
      if (kind && act.kind && kind !== act.kind && act.k > 0.05 && !pup) { copyPose(poseFrom, lastPose); fadeT = 0; fadeDur = 0.28; }
      if (kind) act.kind = kind;
      const prop = opts.prop !== undefined ? opts.prop : kind ? act.prop : null;
      if (prop !== act.prop) {
        if (act.prop && act.prop.parent === charGroup) charGroup.remove(act.prop);
        act.prop = prop || null;
        if (act.prop) charGroup.add(act.prop);
      }
      if (act.prop) {
        const h = HOLD[kind] || HOLD[act.kind] || HOLD.carry;
        act.prop.position.set(h.x + (opts.dx || 0), h.y + (opts.dy || 0), h.z + (opts.dz || 0));
        act.prop.rotation.set(0, opts.ry || 0, 0);
      }
      return true;
    },
    action: () => (act.want ? act.kind : null),
    // קצב ההליכה: 1 רגיל, 0.55 במים עד הברכיים (missions/actions/ch5_storm.js). כניסה לרכב וטעינה — חזרה ל-1
    setPace(k) { foot.pace = Number.isFinite(k) ? clamp(k, 0.25, 1) : 1; },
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

  function footPose(out, t, alpha) {
    const ph = lerp(foot.prev.phase, foot.phase, alpha);
    idlePose(poseA, t);
    if (foot.grounded) {
      gaitPose(poseB, ph, foot.speed, foot.runW, foot.turn, t);
      blendInto(out, poseA, poseB, smooth(0.0, 1, foot.moving));
    } else {
      airPose(out, foot.vy, foot.airT, foot.speed);
    }
    applyLanding(out, foot.landK);
    if (act.k > 0.001) actionPose(out, act.kind, act.k, t);
    // נטייה לתוך הפנייה ובתאוצה
    out.hr -= clamp(foot.turn * foot.speed * 0.022, -0.22, 0.22);
    out.sr -= clamp(foot.turn * foot.speed * 0.01, -0.1, 0.1);
    // w68-scene: הראש אל מי שמדברים איתו
    if (Math.abs(stg.yaw) + Math.abs(stg.pitch) > 0.002) { out.hdy += stg.yaw * 0.6; out.ny += stg.yaw * 0.3; out.cy += stg.yaw * 0.1; out.hdp -= stg.pitch * 0.6; out.np -= stg.pitch * 0.35; }
    return out;
  }

  // הרצף של כניסה/יציאה: מיזוג בין עמידה לישיבה + IK לדלת
  function seqPose(out, fr, t) {
    idlePose(poseA, t);
    sitPose(poseB, 0, t);
    blendInto(out, poseA, poseB, fr.sit);
    // בזמן המעבר הרגליים "נכנסות" — שמאל אחרון
    out.hp += 0.55 * fr.duck;
    out.cp += 0.25 * fr.duck;
    out.hdp += 0.2 * fr.duck;
    out.hy -= 0.12 * fr.duck * (1 - fr.sit);
    out.ikLw = 0; out.ikRw = 0;
    // בישיבה — הידיים על ההגה (IK של sitPose) רק בסוף
    const wheel = smooth(0.85, 1, fr.sit);
    if (wheel > 0) { out.ikLw = wheel; out.ikRw = wheel; }
    for (const [side, w, h] of [['R', fr.ikR, fr.handR], ['L', fr.ikL, fr.handL]]) {
      if (!h || w <= 0.001) continue;
      // מקומי לרכב → מקומי לדמות (השורש ב-root, כיוון head)
      const dx = h.x - fr.rootX, dz = h.z - fr.rootZ;
      const s = Math.sin(fr.head), c = Math.cos(fr.head);
      // הדמות: קדימה ‎-Z, ימינה ‎+X; בכיוון head יחסית לרכב
      const lx = dx * c + dz * s, lz = -dx * s + dz * c;
      const ly = h.y - fr.rootY;
      const k = 'ik' + side;
      const base = out[k + 'w'];
      out[k + 'x'] = lerp(out[k + 'x'], lx, w); out[k + 'y'] = lerp(base > 0 ? out[k + 'y'] : ly, ly, w); out[k + 'z'] = lerp(out[k + 'z'], lz, w);
      if (base <= 0) { out[k + 'x'] = lx; out[k + 'y'] = ly; out[k + 'z'] = lz; }
      out[k + 'w'] = Math.max(base, w);
    }
    return out;
  }

  // המדרכה והכביש מצוירים מעל קרקע המשחק (city.standLift) — רק הציור של יוסף מורם, כמו ברכבים ובדמויות
  const up = { x: NaN, z: 0, t: 0, v: 0 };
  function standLift() {
    if (!(Math.abs(foot.x - up.x) < 0.15 && Math.abs(foot.z - up.z) < 0.15)) {
      const first = !(Math.abs(foot.x - up.x) + Math.abs(foot.z - up.z) < 3), c = ctx.api('city');
      up.x = foot.x; up.z = foot.z;
      up.t = c && c.standLift && Math.abs(foot.y - W().raycastGround(foot.x, foot.z)) < 0.05 ? c.standLift(foot.x, foot.z) : 0; // בקומה או במפלס של מבנה — 0
      if (first) up.v = up.t;
    }
    up.v += (up.t - up.v) * 0.2;
    return up.v;
  }
  function placeCharacter(alpha) {
    const t = simT + alpha / 60;
    const key = animKeyFor();
    if (key !== lastAnimKey) {
      copyPose(poseFrom, lastPose); fadeT = 0; fadeDur = key === 'foot' && lastAnimKey === 'exit' ? 0.3 : 0.2; lastAnimKey = key;
    }
    let px, py, pz, ph;
    if (key === 'foot') {
      footPose(pose, t, alpha);
      px = lerp(foot.prev.x, foot.x, alpha); py = lerp(foot.prev.y, foot.y, alpha) + yOff + standLift(); pz = lerp(foot.prev.z, foot.z, alpha);
      yOff *= 0.84;
      if (Math.abs(yOff) < 1e-3) yOff = 0;
      ph = angleLerp(foot.prev.heading, foot.heading, alpha);
      charGroup.position.set(px, py, pz);
      charGroup.rotation.set(0, -ph, 0);
    } else {
      const o = vehObj();
      if (!o || !geo) return false;
      o.updateMatrixWorld();
      let fr;
      if (key === 'sit') {
        sitPose(pose, lerp(prevSteerS, steerS, alpha), t);
        fr = { rootX: geo.seat.x, rootY: geo.seat.y, rootZ: geo.seat.z, head: 0, ground: 0 };
      } else {
        const st = lerp(prevSeqT, seqT, alpha);
        fr = key === 'enter' ? enterFrame(geo, st) : exitFrame(geo, st);
        seqPose(pose, fr, t);
        // בתחילת הכניסה: מסתובבים בעדינות מכיוון ההליכה אל הדלת
        if (key === 'enter' && st < 0.3) fr = { ...fr, head: angleLerp(seqStartYaw, fr.head, smooth(0, 0.3, st)) };
      }
      // מיקום: מקומי לרכב → עולם
      const wp = new THREE.Vector3(fr.rootX, fr.rootY, fr.rootZ).applyMatrix4(o.matrixWorld);
      if (fr.ground > 0) wp.y = lerp(wp.y, ground(wp.x, wp.z, wp.y), fr.ground);
      charGroup.position.copy(wp);
      const q = new THREE.Quaternion();
      o.getWorldQuaternion(q);
      charGroup.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -fr.head));
    }
    if (fadeT < 1) {
      fadeT = Math.min(1, fadeT + 1 / 60 / fadeDur);
      blendInto(pose, poseFrom, pose, ease(fadeT));
    }
    solver.solve(pose);
    copyPose(lastPose, pose);
    return true;
  }

  // r3-interior-cam: התנוחה והמקום של "הבובה" (יוסף בתוך מבנה) — אותם מחוללים של הליכה/עמידה/ישיבה
  function placePuppet(dt) {
    const t = simT;
    const q = pup;
    dt = clamp(dt || 1 / 60, 0.001, 0.1);
    q.runW = damp(q.runW, smooth(2.7, 4.8, q.speed), 6, dt);
    q.moving = damp(q.moving, smooth(0.05, 0.7, q.speed), 10, dt);
    q.turn = damp(q.turn, clamp(wrapAngle(q.heading - q.prevH) / dt, -6, 6), 10, dt); q.prevH = q.heading;
    const Cy = GAIT.cycle(Math.max(0.6, q.speed), q.runW);
    q.phase += (q.speed / Cy) * dt;
    if (q.speed < 0.25) { const ph = q.phase % 0.5; if (ph > 0.02 && ph < 0.48) q.phase += Math.min(0.5 - ph, dt * 1.2); }
    idlePose(poseA, t);
    gaitPose(poseB, q.phase, q.speed, q.runW, q.turn, t);
    blendInto(pose, poseA, poseB, smooth(0.0, 1, q.moving));
    // מדרגות: הרגל באוויר עולה גבוה יותר, והגוף נוטה קדימה בעלייה
    q.climbK = damp(q.climbK, clamp(Math.abs(q.climb) / 0.6, 0, 1) * smooth(0.2, 0.8, q.speed), 8, dt);
    if (q.climbK > 0.01) {
      const ank = DIM.ankleY;
      pose.ly = ank + (pose.ly - ank) * (1 + 1.6 * q.climbK) + 0.03 * q.climbK * (pose.lz < 0 ? 1 : 0);
      pose.ry = ank + (pose.ry - ank) * (1 + 1.6 * q.climbK) + 0.03 * q.climbK * (pose.rz < 0 ? 1 : 0);
      pose.hp += (q.climb > 0 ? 0.1 : -0.03) * q.climbK;
    }
    pose.hr -= clamp(q.turn * q.speed * 0.022, -0.22, 0.22);
    // ישיבה על כיסא/מושב/מיטה: תנוחת הנהג בלי ההגה — ידיים על הברכיים, כפות הרגליים על הרצפה
    q.seatK = damp(q.seatK, q.seat, 6, dt);
    if (q.seatK > 0.005) {
      sitPose(poseC, 0, t);
      poseC.ikLw = 0; poseC.ikRw = 0; poseC.elbL = 0; poseC.elbR = 0;
      poseC.lz = -0.46; poseC.rz = -0.44; poseC.ly = DIM.ankleY; poseC.ry = DIM.ankleY; poseC.lp = 0; poseC.rp = 0; poseC.lx = -0.13; poseC.rx = 0.13;
      for (const s of ['L', 'R']) { poseC[`a${s}sp`] = 0.62; poseC[`a${s}ab`] = 0.12; poseC[`a${s}tw`] = 0.15; poseC[`a${s}el`] = 0.95; poseC[`a${s}ft`] = 0.4; poseC[`a${s}hp`] = 0.15; poseC[`a${s}hr`] = 0.1; }
      poseC.hdy = 0;
      blendInto(pose, pose, poseC, ease(q.seatK));
    }
    if (act.k > 0.001 && q.seatK < 0.1) actionPose(pose, act.kind, act.k, t); // פעולה של משימה בתוך חדר
    charGroup.position.set(q.x, q.y + q.seatK * (q.seatH - SEAT.hipH - 0.02), q.z);
    charGroup.rotation.set(q.pitch || 0, -q.heading, 0, 'YXZ'); // r4-ch34: pitch — הטיית הגוף (שחייה למעלה/למטה)
    solver.solve(pose);
    copyPose(lastPose, pose);
    return true;
  }

  function applyEnvMap() {
    const tex = ctx.api('render').envMap() || null;
    if (tex === envTex) return;
    envTex = tex;
    for (const m of char.materials) { m.envMap = tex; m.needsUpdate = true; }
    if (onePass) { onePass.envMap = tex; onePass.needsUpdate = true; }
  }

  // ---------- המערכת ----------
  return {
    id: 'player',
    needs: ['vehicles'],
    async init(c) {
      ctx = c;
      char = buildCharacter();
      solver = createSolver(char);
      charGroup.add(char.mesh);
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('vehicle:collision', onCollision);
      ctx.on('vehicle:landed', onLanded);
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
      act.k = clamp(act.k + (act.want && (state === 'foot' || pup) ? 1 : -1) * dt * 4, 0, 1); // r4-ch34: גם לבובה (שחייה, עבודה על סיפון הסירה)
      if (!act.want && act.k <= 0) act.kind = null;
      if (act.prop) act.prop.visible = state === 'foot' || !!pup;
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
        if (controlEnabled && !pendingExit) {
          const steer = inp.axis('x');
          // r6-cpu: אותו אובייקט בכל צעד (vehicles מעתיק את השדות)
          const k = keyCtl;
          k.throttle = inp.down('up') ? 1 : 0;
          k.brake = inp.down('down') ? 1 : 0;
          k.steer = steer;
          k.handbrake = inp.down('handbrake') ? 1 : 0;
          k.boost = inp.down('boost') ? 1 : 0;
          k.keys = 1; // הגה ממקשים — מודל ההגה של המקלדת ב-vehicles (חד באיטי, יציב במהיר)
          V().setControls(vid, k);
          steerS = damp(steerS, steer, 7, dt);
          if (use) {
            if (Math.abs(v.speed) < 2.5) exit();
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
          // לא מגיעים תוך 6 שניות — מתחילים את הכניסה מהמקום
          approachT += dt;
          if (approach && approachT > 6) { approach = null; seqT = prevSeqT = 0; }
          if (!approach) seqStartYaw = wrapAngle(foot.heading - v.heading);
        } else {
          seqT += dt;
          const fr = enterFrame(geo, seqT);
          setDoor(V(), vid, fr.door);
          if (seqT >= ENTER.close) { state = 'drive'; setDoor(V(), vid, 0); }
          else if (seqT >= ENTER.unlock && controlEnabled && (inp.down('up') || inp.down('down'))) {
            // יוצאים לדרך — הדלת נסגרת תוך כדי
            state = 'drive'; setDoor(V(), vid, 0);
          }
        }
      } else if (state === 'exit') {
        const v = vid && V().get(vid);
        seqT += dt;
        const done = !v || seqT >= EXIT.done;
        const moveIn = controlEnabled && (inp.axis('x') !== 0 || inp.axis('y') !== 0 || inp.down('handbrake'));
        if (v) setDoor(V(), vid, exitFrame(geo, seqT).door);
        if (done || (seqT >= EXIT.unlock && moveIn)) {
          // ממשיכים ברגל מהנקודה הנוכחית; את שארית היציאה מהרכב משלימים בהחלקה רכה
          if (v) {
            const now = exitPose(v, seqT), end = exitPose(v, EXIT.done);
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
        closingDoor.t += dt;
        const vv = V().get(closingDoor.vid);
        if (!vv || closingDoor.t >= EXIT.done) { if (vv) setDoor(V(), closingDoor.vid, 0); closingDoor = null; }
        else setDoor(V(), closingDoor.vid, Math.max(0, 1 - smooth(EXIT.out + 0.05, EXIT.done, closingDoor.t)));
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
        const r = guided ? NO_STEP : stg.go && !controlEnabled ? stageWalk(dt) : stepFoot(foot, dt, ctl, env, cam.yaw);
        stageGaze(dt);
        if (r.jumped) ctx.emit('player:jump', {});
        // המצלמה נגררת בעדינות אל כיוון ההליכה (כשהעכבר לא זז)
        if (cam.idle > 0.9 && foot.speed > 0.8 && !stg.go) {
          const dh = wrapAngle(foot.heading - cam.yaw);
          if (Math.abs(dh) < 2.0) cam.yaw = angleLerp(cam.yaw, foot.heading, 1 - Math.exp(-0.9 * (foot.speed / FOOT.walk) * dt * 0.6));
          cam.pitch = damp(cam.pitch, -0.2, 0.8, dt);
        }
        if (controlEnabled && use && st0 === 'foot') {
          const id = V().nearest(foot.x, foot.z, ENTER_RADIUS, (v) => v.driver === 'none' || v.driver === 'ai');
          if (id) enter(id);
        }
      }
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
      const placed = pup ? placePuppet(real) : placeCharacter(alpha || 0);
      const cm = cameraMode();
      char.mesh.visible = pup ? pup.visible : placed && !(cm === 'hood' && state === 'drive') && !fly && !hiddenBy;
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
        c.eyeLocal = geo ? geo.eye : EYE0; c.nitro = tel ? !!tel.nitroOn : false; c.steer = steerS; c.airborne = tel ? tel.onGround === false : false;
        info.car = c;
      } else info.car = null;
      const fo = info.foot;
      fo.x = charGroup.position.x; fo.y = state === 'foot' ? lerp(foot.prev.y, foot.y, alpha || 0) : charGroup.position.y; fo.z = charGroup.position.z;
      fo.heading = foot.heading; fo.speed = foot.speed; fo.run = foot.runW; fo.camYaw = cam.yaw; fo.camPitch = cam.pitch;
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
      const v = vid && V().get(vid);
      return { mode: api.mode(), x: p.x, z: p.z, heading: p.heading, vtype: v ? v.type : null, cam: camIdx };
    },
    load(s) {
      if (!s || !Number.isFinite(s.x)) return;
      foot.pace = 1;
      controlEnabled = true; // CH2-C01: שמירה נטענת — השליטה חוזרת (גם אם נטענה באמצע רצף שנעל אותה)
      if (Number.isInteger(s.cam)) camIdx = clamp(s.cam, 0, DRIVE_MODES.length - 1);
      const m = api.mode();
      if (s.mode === 'foot' && m === 'drive') exit(true);
      else if (s.mode === 'drive' && m === 'foot') {
        const id = V().spawn(s.vtype || 'van', { x: s.x, z: s.z, heading: s.heading || 0 }, { driver: 'none' });
        if (id) enter(id, true);
      }
      teleport(s.x, s.z, s.heading || 0);
    },
    snapshot() {
      const p = position();
      return {
        mode: api.mode(), vehicle: api.vehicle(), x: +p.x.toFixed(3), z: +p.z.toFixed(3), y: +p.y.toFixed(3), heading: +p.heading.toFixed(4), speed: +p.speed.toFixed(3),
        near: [...near], state: state === 'foot' ? (!foot.grounded ? 'air' : foot.speed > 3.2 ? 'run' : foot.speed > 0.2 ? 'walk' : 'idle') : state,
        cam: cameraMode(), grounded: foot.grounded, seq: +seqT.toFixed(3), district: district ? district.id : null, rescue: rescue.snapshot(),
      };
    },
    dispose() {
      if (canvasEl) canvasEl.removeEventListener('mousedown', onMouseDown);
      if (vid) setDoor(V(), vid, 0);
      ctx && ctx.api('render').remove(root);
      if (char) { char.mesh.material = char.materials; char.dispose(); }
      if (onePass) { onePass.dispose(); onePass = null; }
    },
    api,
  };
}

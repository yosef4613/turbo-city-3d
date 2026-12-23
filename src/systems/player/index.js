// השחקן והמצלמה (player) — המערכת המלאה. החוזה: PLAN.md סעיף 12.6.
// יוסף יהודה: דמות בקוד (character.js) עם אנימציה פרוצדורלית (animator.js), תנועה ברגל (foot.js),
// כניסה/יציאה מרכב עם פתיחת דלת (seat.js; הדלת — vehicles.setDoor אם קיים), ומצלמות (camera.js).
// מצבים פנימיים: foot · enter (גישה לדלת → פתיחה → ישיבה) · drive · exit. ‏mode() החוזי: 'drive' מרגע enter, 'foot' מרגע exit.
// הכול בסימולציה (update) דטרמיניסטי; frame — רק ציור ומצלמה. מקשים: WASD, Shift ריצה, רווח קפיצה (ברכב — בלם יד),
// E או Enter — כניסה/יציאה (F — תפריט המקום / פעולה במשימה, לא כאן), C מצלמה, Q מבט לאחור, עכבר — סיבוב (נעילת סמן בלחיצה על המשחק).
import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle, angleLerp, headingOf } from '../../core/util.js';
import { buildCharacter, DIM, OUTFITS } from './character.js';
import { createSolver, newPose, blendInto, copyPose, idlePose, gaitPose, airPose, applyLanding, sitPose, SEAT, GAIT } from './animator.js';
import { actionPose, HOLD } from './action_pose.js'; // תנוחות פעולה במשימות (מרימים, בודקים, מתקינים)
import { createFoot, stepFoot, steerTo, savePrev, FOOT } from './foot.js';
import { seatGeometry, setDoor, enterFrame, exitFrame, ENTER, EXIT } from './seat.js';
import { createCameraRig, DRIVE_MODES } from './camera.js';
import { createFlyover } from './flyover.js';
import { createRescue } from './rescue.js';
import { createOnePass } from './onepass.js'; // r3-interior-cam: יוסף בקריאת ציור אחת בתוך מבנים // r9-wasted: פינוי לבית החולים, R לרכב תקוע
import { meshProxy } from '../../shared/mesh_proxy.js';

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
  let approachT = 0, approachStall = 0, seqStartYaw = 0;
  let yOff = 0;
  let camIdx = 0; // מצב המצלמה ברכב (DRIVE_MODES)
  let lastCamEv = null;
  let simT = 0;
  let steerS = 0, prevSteerS = 0;
  const foot = createFoot();
  const cam = { yaw: 0, pitch: -0.2, mouseDX: 0, mouseDY: 0, idle: 99 };
  let cut = null; // {x,y,z,lx,ly,lz,fov,t,duration,then}
  let fly = null;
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
  // האוזניות (מכונה 92): on — דלוקות (audio, radio:listening) · shown — על הראש עכשיו · g — תנועת היד (0..1, שניות מהתחלתה; ‎-1 — אין)
  const phones = { on: false, shown: false, g: -1 };
  const PH_T = 0.85, PH_AT = 0.36; // משך התנועה, והרגע שבו האוזניות עולות / יורדות
  const onListen = (e) => { phones.on = !!(e && e.headphones); };
  const rig = createCameraRig();
  const rescue = createRescue({ exitNow: () => exit(true) });
  const pose = newPose(), poseA = newPose(), poseB = newPose(), poseFrom = newPose(), lastPose = newPose();
  let fadeT = 1, fadeDur = 0.25, lastAnimKey = '';
  let canvasEl = null;
  let envTex = null, envCheck = 0;
  let pup = null; // r3-interior-cam: יוסף בתוך מבנה (api.puppet)
  let outfitId = OUTFITS[0].id;
  let onePass = null; // החומר האחד של יוסף בתוך מבנים (3 קריאות → 1)
  const poseC = newPose();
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
  let testHole = null; // רק ב-?test (tests/player/unstuck.mjs): "בור" בקרקע — מדמה נפילה מתחת לשטח
  // y (לא חובה) — הגובה שבו עומדים: סיפון / גשר שגבוה ממנו ביותר מ-1.2 מ' הוא "תקרה" ולא קרקע (הולכים מתחתיו)
  const ground = (x, z, y) => {
    if (testHole && (x - testHole.x) ** 2 + (z - testHole.z) ** 2 < testHole.r * testHole.r) return -80;
    const w = W();
    if (y != null) {
      let h = w.heightAt(x, z);
      const top = w.raycastGround(x, z);
      if (Number.isFinite(top) && (top <= y + 1.2 || !Number.isFinite(h))) return top;
      const dk = w.deckAt ? w.deckAt(x, z) : null;
      if (dk != null && dk > h && dk <= y + 1.2) h = dk;
      return Number.isFinite(h) ? h : 0;
    }
    let g = w.raycastGround(x, z);
    if (!Number.isFinite(g)) g = w.heightAt(x, z);
    return Number.isFinite(g) ? g : 0;
  };
  const vlist = [], vnear = [];
  const env = {
    ground,
    // מים עמוקים שאין מעליהם משהו לעמוד עליו. y — הגובה הנוכחי: סיפון שגבוה ממנו ביותר מ-1.2 מ' הוא "תקרה"
    // (כמו ב-ground), ולכן מתחתיו עדיין מים
    water: (x, z, y) => {
      const w = W();
      if (!w.isWater(x, z)) return false;
      const h = w.heightAt(x, z);
      if (Number.isFinite(h) && h >= -0.45) return false;
      // גשר, אי בנוי, מזח, שובר גלים — raycastGround כולל אותם (city.heightOnRoad ו-deckAt)
      const d = w.raycastGround(x, z);
      return !(d > 0.2 && (y == null || d <= y + 1.2));
    },
    boxes: (x, z, r) => {
      const list = ctx.api('city').collidersNear(x, z, r) || [];
      const out = [];
      for (const b of list) {
        // קופסה עם גבהים מוחלטים (מעקה של גשר, מפולת): רק מי שבגובה שלה נתקע בה — מתחת לגשר עוברים
        if (b.y0 != null && b.y1 != null) { out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: b.y0, top: b.y1 }); continue; }
        const base = ground((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
        out.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottom: base - 5, top: base + (b.h || 8) });
      }
      return out;
    },
    vehicles: (x, z) => {
      // כל כלי הרכב שנוגעים בנו (קודם — רק הקרוב ביותר לפי המרכז, עד 7 מ': דרך הקצה של משאית או בין שני רכבים צמודים עברו)
      const Va = V(), list = Va.listInto ? Va.listInto(vlist) : Va.list();
      vnear.length = 0;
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
    raycast: (o, d, far) => {
      const r = ctx.api('city').raycast({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }, far);
      return r && r.point ? r : null;
    },
  };

  // קיר מדויק בכיוון ההליכה (foot.js), או null. בתוך הבניין (גג מעל הראש) — null, כדי לא לחסום יציאה
  const _wo = { x: 0, y: 0, z: 0 }, _wd = { x: 0, y: 0, z: 0 }, UPV = { x: 0, y: 1, z: 0 };
  env.wall = (x, y, z, dx, dz, far) => {
    const C = ctx.api('city');
    _wo.x = x; _wo.y = y; _wo.z = z; _wd.x = dx; _wd.z = dz;
    const h = C.raycast(_wo, _wd, far);
    return h && h.point && !C.raycast(_wo, UPV, 400) ? h : null;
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
        o.x = w.x; o.y = lerp(v.y + fr.rootY, ground(w.x, w.z), fr.ground); o.z = w.z; o.heading = wrapAngle(v.heading + fr.head); o.speed = 0; o.kmh = 0;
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
  const dry = (x, z) => ground(x, z) > (W().waterLevel() || 0) + 0.05;
  // נקודת יבשה ליד הסירה (עד 9 מ' מהדופן) — לשם יורדים. אין — null
  function landNear(v) {
    for (let r = 1.5; r <= 10; r += 0.75) {
      let best = null;
      for (let k = 0; k < 24; k++) {
        const a = v.heading + (k / 24) * Math.PI * 2;
        const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
        if (dry(x, z)) { const d = Math.hypot(x - v.x, z - v.z); if (!best || d < best.d) best = { x, z, d }; }
      }
      if (best) {
        // צעד נוסף פנימה — לא על השפה ממש
        const dx = (best.x - v.x) / best.d, dz = (best.z - v.z) / best.d;
        const x2 = best.x + dx * 1.2, z2 = best.z + dz * 1.2;
        return dry(x2, z2) ? { x: x2, z: z2 } : best;
      }
    }
    return null;
  }
  let noExitT = -99;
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
  const doorFree = (v, g) => { const w = carToWorld(v, g.door.x, g.door.z); return standable(v, w.x, w.z); };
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

  // כניסה. instant — בלי אנימציה (משימות, טעינה, התחלה)
  function enter(id, instant = false) {
    const v = id && V().get(id);
    if (!v) return false;
    if (state === 'drive' && vid === id) return true;
    if (state === 'drive' || state === 'enter') return false;
    const fromExit = state === 'exit';
    const d = Math.hypot(v.x - foot.x, v.z - foot.z);
    vid = id;
    lastVid = id;
    geo = seatGeometry(V(), id);
    V().setDriver(id, 'player');
    V().setControls(id, park(v));
    pendingExit = false;
    // סירה — עולים ישר (אין דלת, והדרך "מסביב" עוברת במים)
    // דלת חסומה (צמוד לקיר/לרכב) — נכנסים ישר, מהצד השני
    if (instant || fromExit || d > ANIM_ENTER_MAX || !geo || isBoat(v) || !doorFree(v, geo)) {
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
      approachT = 0; approachStall = 0;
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
      foot.y = ground(foot.x, foot.z);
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
        foot.y = ground(foot.x, foot.z);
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
    return { x: w.x, z: w.z, y: lerp(v.y + fr.rootY, ground(w.x, w.z), fr.ground), heading: wrapAngle(v.heading + fr.head), fr };
  }

  function teleport(x, z, heading = 0) {
    if ((state === 'drive' || state === 'enter') && vid) {
      if (state === 'enter') { state = 'drive'; approach = null; setDoor(V(), vid, 0); }
      V().teleport(vid, { x, z, heading });
    } else {
      if (state === 'exit') { setDoor(V(), vid, 0); state = 'foot'; vid = null; geo = null; }
      foot.x = x; foot.z = z; foot.heading = heading;
      foot.y = ground(x, z); foot.vy = 0; foot.grounded = true; foot.speed = 0; foot.slide = null;
      savePrev(foot);
      cam.yaw = heading;
    }
    rig.reset();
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
  function spawnSaved(car, pose) {
    const sp = specOf(car.type || 'van');
    clearSpot(pose, sp ? sp.len : 4.6);
    const dmg = Number(car.damage) || 0;
    const id = V().spawn(car.type || 'van', pose, { driver: 'none', color: car.color || undefined, livery: car.livery || undefined, plate: car.plate || undefined });
    // רכב הרוס — נטען פגוע קשה אבל נוסע (אחרת הטעינה מתחילה ברכב שלא זז)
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
    mode: () => (state === 'drive' || state === 'enter' ? 'drive' : 'foot'),
    position,
    positionInto: (o) => (o ? positionInto(o) : null),
    vehicle: () => (state === 'drive' || state === 'enter' ? vid : null),
    lastVehicle: () => (lastVid && V().get(lastVid) ? lastVid : null),
    enter: (id) => enter(id),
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
      pup.climb = p.climb || 0; pup.visible = p.visible !== false;
      return true;
    },
    puppetOn: () => !!pup,
    // הרשת של יוסף עם החומר שלו בתוך מבנה — לחימום התוכנית לפני הכניסה (core/interior_loader.js · warmSteps)
    puppetMesh() {
      if (!char) return null;
      try { if (!onePass) { onePass = createOnePass(char); onePass.envMap = envTex; } } catch (e) { return null; }
      const m = meshProxy(char.mesh); m.material = onePass; return m;
    },
    // קטע מצולם: {x,y,z, lx,ly,lz, duration (שניות), then:'back'|'hold', fov}. null — ביטול
    cameraCut(c) {
      if (!c) { cut = null; emitCam(); return true; }
      if (![c.x, c.y, c.z, c.lx, c.ly, c.lz].every(Number.isFinite)) return false;
      cut = { x: c.x, y: c.y, z: c.z, lx: c.lx, ly: c.ly, lz: c.lz, fov: c.fov || 55, t: 0, duration: Number.isFinite(c.duration) ? c.duration : 3, then: c.then || 'back' };
      emitCam();
      return true;
    },
    // פעולה במשימה: setAction('carry'|'inspect'|'work'|…, {prop}) — תנוחה וחפץ בידיים; setAction(null) — חזרה לרגיל
    setAction(kind, opts = {}) {
      act.want = kind || null;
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
    // הבגדים של יוסף (הארון בבית): outfits() → [{id,name}] · outfit() → id · setOutfit(id) → bool. נשמר אצל home
    outfits: () => OUTFITS.map((o) => ({ id: o.id, name: o.name })),
    outfit: () => outfitId,
    setOutfit(id) {
      const o = OUTFITS.find((q) => q.id === id);
      if (!o || !char) return false;
      if (id !== outfitId) { char.setOutfit(o); outfitId = id; }
      return true;
    },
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
  function phonesPose(out, t) {
    if (phones.g >= 0) actionPose(out, 'phones', smooth(0, 0.26, phones.g) * (1 - smooth(PH_T - 0.34, PH_T, phones.g)), t);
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
    phonesPose(out, t);
    // נטייה לתוך הפנייה ובתאוצה
    out.hr -= clamp(foot.turn * foot.speed * 0.022, -0.22, 0.22);
    out.sr -= clamp(foot.turn * foot.speed * 0.01, -0.1, 0.1);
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
  const up = { x: NaN, z: 0, t: 0, v: 0, rev: 0 };
  function standLift() {
    const c = ctx.api('city'), rev = c && c.surfaceRev ? c.surfaceRev() : 0;
    if (rev !== up.rev || !(Math.abs(foot.x - up.x) < 0.15 && Math.abs(foot.z - up.z) < 0.15)) {
      const first = !(Math.abs(foot.x - up.x) + Math.abs(foot.z - up.z) < 3);
      up.x = foot.x; up.z = foot.z; up.rev = rev;
      up.t = c && c.standLift && Math.abs(foot.y - ground(foot.x, foot.z)) < 0.05 ? c.standLift(foot.x, foot.z) : 0;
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
      if (fr.ground > 0) wp.y = lerp(wp.y, ground(wp.x, wp.z), fr.ground);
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
    if (act.k > 0.001) actionPose(pose, act.kind, act.k, t); // פעולה בפנים (הארון, המטבח, המשקולות)
    phonesPose(pose, t);
    charGroup.position.set(q.x, q.y + q.seatK * (q.seatH - SEAT.hipH - 0.02), q.z);
    charGroup.rotation.set(0, -q.heading, 0);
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
      ctx.on('radio:listening', onListen);
      ctx.on('vehicle:collision', onCollision);
      ctx.on('vehicle:landed', onLanded);
      ctx.on('vehicle:prop-hit', onProp);
      rescue.init(ctx);
      if (ctx.test) {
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
      act.k = clamp(act.k + (act.want && (state === 'foot' || pup) ? 1 : -1) * dt * 4, 0, 1);
      if (!act.want && act.k <= 0) act.kind = null;
      if (act.prop) act.prop.visible = state === 'foot';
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
          // הדרך חסומה (קיר, מעקה) — לא נשארים ללכת במקום: אחרי 0.6 שנ' בלי תזוזה, או 6 שנ' בסך הכול, מתחילים את הכניסה
          approachT += dt;
          approachStall = Math.hypot(foot.x - foot.prev.x, foot.z - foot.prev.z) < 0.25 * dt ? approachStall + dt : 0;
          if (approach && (approachT > 6 || approachStall > 0.6)) { approach = null; seqT = prevSeqT = 0; }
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
            foot.y = ground(now.x, now.z); foot.vy = 0; foot.grounded = true;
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
        const ctl = controlEnabled
          ? { fwd: inp.axis('y'), side: inp.axis('x'), run: inp.down('boost'), jump: inp.pressed('handbrake') }
          : {};
        const r = stepFoot(foot, dt, ctl, env, cam.yaw);
        if (r.jumped) ctx.emit('player:jump', {});
        // המצלמה נגררת בעדינות אל כיוון ההליכה (כשהעכבר לא זז)
        if (cam.idle > 0.9 && foot.speed > 0.8) {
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
        info.cut = cut;
        info.blendDur = 0.9;
      }
      rig.update(camera, info);
    },
    save() {
      const p = position();
      const v = vid && V().get(vid);
      // car — הרכב שנוהגים בו, או (ברגל) האחרון שנהגו בו אם הוא קרוב: עם הצבע, הנזק והמקום שלו
      const near = v || (lastVid && V().get(lastVid));
      const st = near && (v || Math.hypot(near.x - p.x, near.z - p.z) < 300) && V().saveState ? V().saveState(near.id) : null;
      return { mode: api.mode(), x: p.x, y: p.y, z: p.z, heading: p.heading, vtype: v ? v.type : null, cam: camIdx, car: st || null };
    },
    load(s) {
      if (!s) return;
      controlEnabled = true; // CH2-C01: שמירה נטענת — השליטה חוזרת (גם אם נטענה באמצע רצף שנעל אותה)
      if (Number.isInteger(s.cam)) camIdx = clamp(s.cam, 0, DRIVE_MODES.length - 1);
      cut = null; hiddenBy = false; fly = null;
      api.puppet(null); api.setAction(null);
      // הרכב שלפני הטעינה (המיניוואן של ההתחלה, או מה שנהגו בו עכשיו) — לא חלק מהשמירה: מפנים אותו.
      // קודם הוא נשאר אצל השחקן: אחרי רענון כל רכב — גם ספורט, גם סירה בים — הפך למיניוואן
      if (state !== 'foot' || vid) dropVehicle(true);
      else if (lastVid && V().get(lastVid) && V().get(lastVid).driver === 'none') V().despawn(lastVid);
      lastVid = null;
      const car = s.car && typeof s.car === 'object' && typeof s.car.type === 'string' ? s.car : null;
      if (s.mode === 'drive') {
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
          if (boat ? rescue.deep(car.x, car.z) : !rescue.badSpot(car.x, car.z)) spawnSaved(car, { x: car.x, z: car.z, heading: Number(car.heading) || 0 });
          else if (!boat) spawnSaved(car, rescue.roadSpot(car.x, car.z, false));
        }
      }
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
      ctx && ctx.api('render').remove(root);
      if (char) { char.mesh.material = char.materials; char.dispose(); }
      if (onePass) { onePass.dispose(); onePass = null; }
    },
    api,
  };
}

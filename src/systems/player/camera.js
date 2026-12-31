// המצלמה — היחידה שמזיזה את render.camera(). רצה ב-frame (זמן אמיתי), לא משפיעה על הסימולציה.
// מצבים: chase (ברירת מחדל) · far · near · hood (מושב הנהג, בלי גוף) · foot (מאחורי הדמות) · cut (קטע מצולם / מעוף).
// chase: עוקבת בהשהיה קלה, מתרחקת עם המהירות, "נמשכת" אחורה בתאוצה, נוטה בסיבובים, FOV עולה במהירות ובניטרו,
// לא נכנסת לקירות (city.raycast, ובגיבוי — קרן מול קופסאות הבניינים), לא יורדת מתחת לקרקע. עכבר — סיבוב, חזרה אוטומטית.
// מעבר בין מצבים — מיזוג רך יחסית למטרה (כך שהמצלמה לא "נשארת מאחור" כשהרכב נוסע).
import * as THREE from 'three';
import { clamp, damp, wrapAngle, angleLerp } from '../../core/util.js';
import { createAirCam } from '../vehicles/air/camera.js'; // r5-fly

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const angDamp = (a, b, lambda, dt) => angleLerp(a, b, 1 - Math.exp(-lambda * dt));

export const DRIVE_MODES = ['chase', 'far', 'near', 'hood'];
// סבב 4 (משוב הבעלים: "המצלמה נמוכה מדי. אני לא רואה אם יש בכלל רכב לפניי"): chase גבוהה יותר — ‎1.9 + 0.85·H מעל
// הקרקע (≈ 3.1 מ' ברכב רגיל, ≈ 4.5 מ' באוטובוס), ומסתכלת מעל הגג (H + 0.4), ‏4 מ' קדימה ועד 12 מ' במהירות: הרכב בשליש
// התחתון, ורואים מעליו את הכביש ואת הרכב שלפנינו. far — גבוה ורחוק יותר; near — נשארת נמוכה (up: 0 — המבט הישן)
// 23.12 (הבעלים: "קצת להגביה ואולי גם קצת להרחיק… שיהיה יותר ראייה מרחבית"): chase ‏3.1 → 3.8 מ' גובה, ‏7.1 → 8.4 מ' מאחור; far באותו יחס
const MODE = {
  chase: { dist: 1.18, height: 1.22, fov: 62, look: 1.0, up: 1 },
  far: { dist: 1.62, height: 1.56, fov: 60, look: 1.0, up: 1 },
  near: { dist: 0.72, height: 0.82, fov: 66, look: 0.95, up: 0 },
};

export function createCameraRig() {
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  let fov = 62;
  let mode = null; // המצב האפקטיבי האחרון
  let inited = false;
  // מעבר
  const blend = { on: false, t: 0, dur: 0.6, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60, anchor: new THREE.Vector3() };
  // מצב הרדיפה
  const ch = { yaw: 0, pitch: 0, dist: 7, y: 0, lag: 0, roll: 0, acc: 0, lastSpeed: 0, lastYaw: null, yawRate: 0, coll: 99, lookBack: 0, orbitY: 0, orbitP: 0, idle: 99, look: new THREE.Vector3(), vy: 0, cpitch: 0 };
  const ft = { yaw: 0, pitch: -0.2, coll: 99, dist: 3.5, open: 1, up: 0, roof: false, roofT: 0, sh: 0.32, wall: false };
  const hood = { q: new THREE.Quaternion(), init: false, yaw: 0, pitch: 0 };
  const airCam = createAirCam();
  let shake = 0, shakeT = 0;
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const lastCut = new THREE.Vector3(); // w68-scene: המקום של הקטע המצולם בפריים הקודם
  const dPos = new THREE.Vector3(), dQuat = new THREE.Quaternion();
  const fwd = new THREE.Vector3(), pivotV = new THREE.Vector3();
  const eul = new THREE.Euler();
  const rollQ = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);

  function lookQuat(out, eye, target, roll = 0) {
    tmpM.lookAt(eye, target, up);
    out.setFromRotationMatrix(tmpM);
    if (roll) out.multiply(rollQ.setFromAxisAngle(zAxis, roll));
    return out;
  }

  // המלבן של הקרן: קופסה שלא נוגעת בו לא יכולה לחסום, ולכן גובה הקרקע שלה לא מחושב (r5-cpu)
  const seg = { x0: 0, x1: 0, z0: 0, z1: 0 };
  function segOf(a, b) { seg.x0 = Math.min(a.x, b.x) - 0.01; seg.x1 = Math.max(a.x, b.x) + 0.01; seg.z0 = Math.min(a.z, b.z) - 0.01; seg.z1 = Math.max(a.z, b.z) + 0.01; return seg; }
  // קרן מהציר אל המצלמה — כמה רחוק מותר (מטרים)
  function clearance(env, from, to) {
    tmpV.subVectors(to, from);
    const L = tmpV.length();
    if (L < 1e-3) return L;
    tmpV.multiplyScalar(1 / L);
    let best = L;
    const hit = env.raycast ? env.raycast(from, tmpV, L) : null;
    if (hit && hit.point) best = Math.min(best, Math.hypot(hit.point.x - from.x, hit.point.y - from.y, hit.point.z - from.z));
    else if (env.boxes) {
      // גיבוי: קופסאות הבניינים (AABB עם גובה)
      for (const b of env.boxes((from.x + to.x) / 2, (from.z + to.z) / 2, L / 2 + 2, from.y, segOf(from, to))) {
        const t = rayBox(from, tmpV, b, L);
        if (t !== null && t < best) best = t;
      }
    }
    return best;
  }

  // רכב גבוה (אמבולנס, משאית, אוטובוס) ליד יוסף: המצלמה לא נכנסת לתוך המרכב. env.tall(x, z) → [{x, y, z, heading, len, w, h}]
  const lo = new THREE.Vector3(), ld = new THREE.Vector3(), tb = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, bottom: 0, top: 0 };
  function local(b, p, out) { const c = Math.cos(b.heading), s = Math.sin(b.heading), x = p.x - b.x, z = p.z - b.z; return out.set(x * c + z * s, p.y, z * c - x * s); }
  function tallClear(env, from, to, best) {
    const L = env.tall ? env.tall(from.x, from.z) : null; if (!L || !L.length) return best;
    for (const b of L) {
      local(b, from, lo); local(b, to, ld).sub(lo);
      const n = ld.length(); if (n < 1e-3) continue; ld.multiplyScalar(1 / n);
      tb.minX = -b.w / 2 - 0.1; tb.maxX = b.w / 2 + 0.1; tb.minZ = -b.len / 2 - 0.1; tb.maxZ = b.len / 2 + 0.1; tb.bottom = b.y - 1; tb.top = b.y + b.h;
      const t = rayBox(lo, ld, tb, n); if (t !== null && t < best) best = t;
    }
    return best;
  }
  // המעבר מהליכה לנהיגה עובר מעל הגג ולא דרך התא: הגובה המותר יורד בהדרגה ככל שמתרחקים מהמרכב
  function overRoof(env, p, k) {
    const L = env.tall ? env.tall(p.x, p.z) : null; if (!L) return;
    for (const b of L) {
      local(b, p, lo);
      const dx = Math.max(0, Math.abs(lo.x) - b.w / 2), dz = Math.max(0, Math.abs(lo.z) - b.len / 2), need = b.y + b.h + 0.4 - 2.2 * Math.hypot(dx, dz);
      if (p.y < need) p.y += (need - p.y) * k;
    }
  }

  function startBlend(anchor) {
    blend.on = true; blend.t = 0;
    blend.pos.copy(pos); blend.quat.copy(quat); blend.fov = fov;
    blend.anchor.copy(anchor);
  }

  // info: { mode, dt, car:{obj, speed, vmax, len, h, eyeLocal, nitro, steer}, foot:{x,y,z,heading,speed,run, camYaw, camPitch}, cut:{...}, mouse:{dx,dy,active}, lookBack, env }
  function update(camera, info) {
    const dt = clamp(info.dt || 1 / 60, 0.0005, 0.1);
    const m = info.mode;
    const anchor = tmpV2;
    let dFov = 60;
    // ---- המצב הרצוי ----
    if (m === 'cut' && info.cut) {
      dPos.set(info.cut.x, info.cut.y, info.cut.z);
      tmpV.set(info.cut.lx, info.cut.ly, info.cut.lz);
      lookQuat(dQuat, dPos, tmpV, info.cut.roll || 0);
      anchor.set(0, 0, 0);
      dFov = info.cut.fov || 55;
    } else if (m === 'foot' && info.foot) {
      const f = info.foot;
      anchor.set(f.x, f.y, f.z);
      const wantYaw = f.face != null ? f.face : f.camYaw;
      ft.yaw = ft.yaw === null ? wantYaw : angDamp(ft.yaw, wantYaw, f.face != null ? 7 : 14, dt);
      ft.pitch = damp(ft.pitch, f.camPitch, 14, dt);
      // בחוץ המצלמה גבוהה ורחוקה יותר (‎2.6 מ' מעל הקרקע, ‎4.4 מ' מאחור); מתחת לגג — קרובה, כדי שתישאר בתוך החדר
      if ((ft.roofT -= dt) <= 0) {
        ft.roofT = 0.2;
        const hit = info.env.raycast ? info.env.raycast(pivotV.set(f.x, f.y + 1.5, f.z), up, 9) : null;
        ft.roof = !!(hit && hit.point);
        // הולכים צמוד לקיר מימין — עוברים לכתף השמאלית, כדי שחלון הראווה לא יכסה חצי מסך
        const side = info.env.raycast ? info.env.raycast(pivotV.set(f.x, f.y + 1.5, f.z), tmpV.set(Math.cos(f.camYaw), 0, Math.sin(f.camYaw)), 1.5) : null;
        ft.wall = !!(side && side.point);
      }
      ft.open = damp(ft.open, ft.roof ? 0 : 1, 3, dt);
      const wantDist = 3.35 + 0.75 * f.run + (1.05 + 0.1 * f.run) * ft.open;
      ft.dist = damp(ft.dist, wantDist, 3, dt);
      const tilt = ft.pitch - 0.03 * ft.open, cp = Math.cos(tilt), sp = Math.sin(tilt);
      fwd.set(Math.sin(ft.yaw) * cp, sp, -Math.cos(ft.yaw) * cp);
      // כתף: מעט ימינה מהמרכז
      const sh = ft.sh = damp(ft.sh, ft.wall ? -0.4 : 0.32, 3, dt);
      const pivot = pivotV.set(f.x + Math.cos(ft.yaw) * sh, f.y + 1.5 + 0.22 * ft.open - 0.06 * f.run, f.z + Math.sin(ft.yaw) * sh);
      dPos.copy(pivot).addScaledVector(fwd, -ft.dist);
      const wallAt = clearance(info.env, pivot, dPos), allow = tallClear(info.env, pivot, dPos, wallAt);
      // גב אל רכב גבוה: מבט מעל הכתף, לא צמוד לעורף. גב אל קיר: מעל הראש — אחרת המצלמה בתוך הגוף ורואים את הזקן והחולצה מבפנים
      const tight = Math.max(0.6, Math.min(allow, ft.coll) - 0.25);
      ft.up = damp(ft.up, Math.max(allow < wallAt ? clamp((1.7 - allow) * 0.3, 0, 0.36) : 0, clamp((1.2 - tight) * 1.05, 0, 0.62)), tight < 0.9 ? 14 : 6, dt);
      ft.coll = allow < ft.coll ? allow : damp(ft.coll, allow, 4, dt);
      if (ft.coll < ft.dist) dPos.copy(pivot).addScaledVector(fwd, -Math.max(0.6, ft.coll - 0.25));
      dPos.y += ft.up;
      const gy = info.env.ground(dPos.x, dPos.z, f.y, dPos.y) + 0.3; // (r4-bridges) f.y — מתחת לגשר המצלמה לא קופצת אל הסיפון; dPos.y — הרצפה בתוך מבנה עם מפלסים (r4-fortress)
      if (dPos.y < gy) dPos.y = gy;
      tmpV.copy(pivot).addScaledVector(fwd, 6);
      lookQuat(dQuat, dPos, tmpV);
      dFov = 57 + 5 * f.run;
    } else if (info.car && info.car.obj) {
      const c = info.car;
      const o = c.obj;
      o.updateMatrixWorld();
      anchor.setFromMatrixPosition(o.matrixWorld);
      o.getWorldQuaternion(tmpQ);
      fwd.set(0, 0, -1).applyQuaternion(tmpQ);
      const heading = Math.atan2(fwd.x, -fwd.z);
      const sp = c.speed || 0;
      const sf = smooth(0, Math.max(20, (c.vmax || 45) * 0.9), Math.abs(sp));
      // מבט מהמושב
      if (m === 'hood') {
        const e = c.eyeLocal;
        dPos.set(e.x, e.y, e.z).applyMatrix4(o.matrixWorld);
        if (!hood.init) { hood.q.copy(tmpQ); hood.init = true; } else hood.q.slerp(tmpQ, 1 - Math.exp(-18 * dt));
        // מבט קל לתוך הפנייה, ועכבר
        hood.yaw = damp(hood.yaw, -(c.steer || 0) * 0.16 * smooth(1, 8, Math.abs(sp)), 5, dt);
        if (info.mouse.active) { ch.orbitY -= info.mouse.dx * 0.0032; ch.orbitP -= info.mouse.dy * 0.0026; ch.idle = 0; } else ch.idle += dt;
        if (ch.idle > 1.0) { ch.orbitY = damp(ch.orbitY, 0, 3, dt); ch.orbitP = damp(ch.orbitP, 0, 3, dt); }
        ch.orbitY = clamp(ch.orbitY, -2.2, 2.2); ch.orbitP = clamp(ch.orbitP, -0.6, 0.5);
        const lb = info.lookBack ? Math.PI : 0;
        ch.lookBack = damp(ch.lookBack, lb, 14, dt);
        dQuat.copy(hood.q).multiply(tmpQ.setFromEuler(eul.set((c.air ? -0.13 : -0.05) + ch.orbitP, hood.yaw + ch.orbitY + ch.lookBack, 0, 'YXZ')));
        dFov = 72 + 6 * sf;
      } else if (c.air) {
        // r5-fly: מסוק / מטוס — מצלמה משלהם (vehicles/air/camera.js); קירות וקרקע — כמו ברכב
        hood.init = false; ch.lastYaw = null;
        const w = airCam.update(c.air, anchor, m, info, dt), pivot = pivotV.set(w.px, w.py, w.pz);
        dPos.set(w.x, w.y, w.z);
        const allow = clearance(info.env, pivot, dPos), full = pivot.distanceTo(dPos);
        ch.coll = allow < ch.coll ? allow : damp(ch.coll, allow, 2.5, dt);
        if (ch.coll < full) { tmpV.subVectors(dPos, pivot).normalize(); dPos.copy(pivot).addScaledVector(tmpV, Math.max(4, ch.coll - 0.5)); }
        const gy = info.env.ground(dPos.x, dPos.z, anchor.y, dPos.y) + 1; if (dPos.y < gy) dPos.y = gy;
        ch.look.set(w.lx, w.ly, w.lz);
        lookQuat(dQuat, dPos, ch.look, w.roll);
        dFov = w.fov;
      } else {
        hood.init = false;
        const md = MODE[m] || MODE.chase;
        // כיוון: עוקב אחרי הרכב בהשהיה שתלויה במהירות; ברוורס — לא מסתובב
        if (ch.lastYaw === null) { ch.yaw = heading; ch.lastYaw = heading; ch.y = anchor.y; }
        const yr = wrapAngle(heading - ch.lastYaw) / dt;
        ch.lastYaw = heading;
        ch.yawRate = damp(ch.yawRate, clamp(yr, -3, 3), 6, dt);
        const follow = 2.6 + 4.2 * smooth(2, 30, Math.abs(sp));
        const yaw0 = ch.yaw; ch.yaw = angDamp(ch.yaw, heading, follow, dt); const aim = c.turret && ch.idle < 6; if (aim) ch.orbitY -= wrapAngle(ch.yaw - yaw0); // r9-base: בטנק המבט נשאר על המטרה גם כשהגוף מסתובב
        // עכבר: סיבוב חופשי, וחזרה אוטומטית אחרי רגע
        if (info.mouse.active) { ch.orbitY -= info.mouse.dx * 0.0032; ch.orbitP = clamp(ch.orbitP - info.mouse.dy * 0.0024, -0.35, 0.75); ch.idle = 0; } else ch.idle += dt;
        if (!aim && ch.idle > 1.2 && Math.abs(sp) > 2) { ch.orbitY = damp(ch.orbitY, 0, 2.2, dt); ch.orbitP = damp(ch.orbitP, 0, 2.2, dt); }
        ch.orbitY = wrapAngle(ch.orbitY);
        ch.lookBack = damp(ch.lookBack, info.lookBack ? Math.PI : 0, 12, dt);
        // תאוצה → "משיכה" של המרחק
        const acc = (sp - ch.lastSpeed) / dt;
        ch.lastSpeed = sp;
        ch.acc = damp(ch.acc, clamp(acc, -25, 25), 4, dt);
        ch.lag = damp(ch.lag, clamp(ch.acc * 0.055, -0.7, 1.1), 3.5, dt);
        const L = c.len || 4.6, H = c.h || 1.45;
        // (r6-bikes) אופניים: קרוב ונמוך — הרוכב ממלא את המסך כמו שצריך, ורואים מעל הראש את הדרך
        const baseDist = (c.horse ? 4.9 : c.bike ? 3.5 : L * 0.9 + 3.0) * md.dist;
        const wantDist = baseDist + (c.bike ? 0.5 : md.up ? 1.8 : 2.3) * sf * md.dist + ch.lag;
        ch.dist = damp(ch.dist, wantDist, 3, dt);
        const height = (c.horse ? (md.up ? 3.3 : 2.9) : c.bike ? (md.up ? 2.15 : 1.9) : md.up ? 1.9 + H * 0.85 : 1.25 + H * 0.55) * md.height;
        const yaw = ch.yaw + ch.orbitY + ch.lookBack;
        // סבב 4: עוקבים בעדינות אחרי הנטייה של הרכב (עלייה/ירידה, רמפת גשר) — המצלמה נשארת "על קו השיפוע" מאחור.
        // באוויר — מחזיקים את הערך (בלי לטלטל את המצלמה עם הסיבוב של הרכב)
        if (!c.airborne) ch.cpitch = damp(ch.cpitch, clamp(Math.asin(clamp(fwd.y, -1, 1)), -0.45, 0.45), 2.5, dt);
        const pitch = ch.orbitP - ch.cpitch * 0.85;
        // גובה: מסנן איטי (קפיצות ומהמורות לא מטלטלות)
        const vyRate = c.airborne ? 2.2 : 7;
        ch.y = damp(ch.y, anchor.y, vyRate, dt);
        const pivot = pivotV.set(anchor.x, ch.y + H * 0.72, anchor.z);
        const cp = Math.cos(pitch);
        dPos.set(pivot.x - Math.sin(yaw) * ch.dist * cp, pivot.y + height - H * 0.72 + Math.sin(pitch) * ch.dist, pivot.z + Math.cos(yaw) * ch.dist * cp);
        const allow = clearance(info.env, pivot, dPos);
        ch.coll = allow < ch.coll ? allow : damp(ch.coll, allow, 2.5, dt);
        const full = pivot.distanceTo(dPos);
        if (ch.coll < full) { tmpV.subVectors(dPos, pivot).normalize(); dPos.copy(pivot).addScaledVector(tmpV, Math.max(1.2, ch.coll - 0.35)); }
        // קיר מאחורי הרכב (רוורס אל קיר, סמטה): המצלמה נדחפת קדימה עד לתוך הרכב — רואים משענות ראש מבפנים. מתרוממים אל מעל הגג
        const near = L * 0.5 + 1.8 - Math.hypot(dPos.x - anchor.x, dPos.z - anchor.z);
        if (near > 0) dPos.y = Math.max(dPos.y, ch.y + H + 0.35 + 0.9 * Math.min(1, near / 1.2));
        const gy = info.env.ground(dPos.x, dPos.z, anchor.y, dPos.y) + 0.4; // (r4-bridges) dPos.y — רכב שעובר מתחת לסיפון
        if (dPos.y < gy) dPos.y = gy;
        // נקודת מבט: מעט קדימה לפי המהירות
        const ahead = (md.up ? 4 + clamp(sp * 0.3, -1, 8) : 1.5 + clamp(sp * 0.13, -1, 4.5)) * (info.lookBack ? -1 : 1);
        const lookY = c.horse ? 1.95 : c.bike ? (md.up ? 1.4 : 1.2) : md.up ? H + 0.4 : H * 0.62 * md.look + 0.55;
        ch.look.set(anchor.x + fwd.x * ahead, ch.y + lookY + Math.sin(ch.cpitch) * ahead, anchor.z + fwd.z * ahead);
        // נטייה בסיבובים
        ch.roll = damp(ch.roll, clamp(-ch.yawRate * Math.abs(sp) * 0.0035, -0.065, 0.065), 4, dt);
        lookQuat(dQuat, dPos, ch.look, ch.roll);
        dFov = md.fov + 11 * sf + (c.nitro ? 6 : 0);
      }
    } else return false;

    // ---- רעידות (התנגשות, מהירות גבוהה) ----
    if (shake > 0.001) {
      shakeT += dt;
      const a = shake;
      dPos.x += Math.sin(shakeT * 47) * a * 0.12; dPos.y += Math.sin(shakeT * 61 + 1) * a * 0.1;
      dQuat.multiply(tmpQ.setFromEuler(eul.set(Math.sin(shakeT * 53) * a * 0.03, Math.sin(shakeT * 41) * a * 0.03, 0, 'XYZ')));
      shake *= Math.exp(-5 * dt);
    }

    // ---- מעבר בין מצבים ----
    if (!inited) { pos.copy(dPos); quat.copy(dQuat); fov = dFov; inited = true; mode = m; }
    if (m !== mode) {
      blend.dur = info.blendDur || (m === 'hood' || mode === 'hood' ? 0.35 : DRIVE_MODES.includes(m) && DRIVE_MODES.includes(mode) ? 0.55 : 0.9);
      startBlend(anchor);
      mode = m;
      if (m !== 'foot') ft.yaw = null;
      if (m === 'foot') airCam.reset();
    }
    // w68-scene: חיתוך לשוט אחר באמצע הכניסה — חותכים ישר, לא ממשיכים "לטוס" אל המקום החדש
    if (m === 'cut') { if (blend.on && blend.t > 0 && lastCut.distanceTo(dPos) > 2.5) blend.on = false; lastCut.copy(dPos); }
    if (blend.on) {
      blend.t += dt;
      const e = easeIO(clamp(blend.t / blend.dur, 0, 1));
      // נקודת המוצא נעה עם המטרה
      tmpV.copy(blend.pos).add(anchor).sub(blend.anchor);
      if (m === 'cut') tmpV.copy(blend.pos);
      pos.lerpVectors(tmpV, dPos, e);
      if (DRIVE_MODES.includes(m) && m !== 'hood') overRoof(info.env, pos, Math.min(1, blend.t / 0.2));
      quat.slerpQuaternions(blend.quat, dQuat, e);
      fov = blend.fov + (dFov - blend.fov) * e;
      if (blend.t >= blend.dur) blend.on = false;
    } else {
      pos.copy(dPos); quat.copy(dQuat); fov = dFov;
    }
    if (ft.yaw === null && info.foot) ft.yaw = info.foot.camYaw;
    camera.position.copy(pos);
    camera.quaternion.copy(quat);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return true;
  }

  return {
    update,
    airView: () => airCam.state, // לבדיקות
    kick(amount) { shake = Math.min(1.2, shake + amount); },
    reset() { inited = false; ch.lastYaw = null; blend.on = false; ft.yaw = null; ch.coll = 99; ft.coll = 99; ft.roofT = 0; airCam.reset(); },
    mode: () => mode,
    settle() { blend.t = blend.dur; }, // לצילומי בדיקה: המעבר נגמר מיד
    // לבדיקות: הזווית הנוכחית של מצלמת הרדיפה ביחס לרכב
    debug: () => ({ dist: +ch.dist.toFixed(2), roll: +ch.roll.toFixed(3), fov: +fov.toFixed(1), coll: +Math.min(ch.coll, 99).toFixed(2), lag: +ch.lag.toFixed(2) }),
  };
}

// קרן מול קופסה: b = {minX,maxX,minZ,maxZ,bottom,top}. מחזיר מרחק או null
export function rayBox(o, d, b, maxT) {
  let t0 = 0, t1 = maxT;
  const ax = [['x', b.minX, b.maxX], ['y', b.bottom ?? -50, b.top], ['z', b.minZ, b.maxZ]];
  for (const [k, lo, hi] of ax) {
    const dv = d[k], ov = o[k];
    if (Math.abs(dv) < 1e-9) { if (ov < lo || ov > hi) return null; continue; }
    let ta = (lo - ov) / dv, tb = (hi - ov) / dv;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  return t0 > 0 ? t0 : null;
}

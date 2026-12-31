// הטיסה: מסוק ומטוס קל. מקשים (כמו FLY במשחק הקודם, 074zv_flight.js): W/S — קדימה/אחורה (במטוס: מצערת), A/D — פנייה,
// Shift — עלייה, רווח — ירידה. מגיעים דרך vehicles.setControls הרגיל: throttle, brake, steer, boost, handbrake.
// מצב קל (ברירת מחדל): עוזבים את המקשים — המסוק מרחף והמטוס שומר גובה; הנחיתה תמיד רכה; לפני בניין מאטים / פונים לבד.
// מצב אמיתי: תנע ונטייה, הזדקרות, נחיתה קשה ונזק מלא.
// v.p — הנקודה על הקרקע מתחת למרכז (כמו הראשית של המודל); v.vel — מהירות בעולם; v.A — מצב הטיסה.
import * as THREE from 'three';
import { skimStep } from './water.js'; // r9-planes: מטוס ים

const G = 9.81, UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const step = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
export const CEIL = 620; // תקרת הטיסה (מעל מגדל הרקיע, 484 מ')
import { NORTH } from '../../../shared/north.js'; // מעל הצפון העולם ממשיך מעבר ל-0
export const BOUND = 650; // כמה אפשר לטוס מעבר לקצה המפה (0..4000)

export function newState(info) {
  return {
    air: info.air, spool: 0.01, thr: 0.01, yaw: 0.01, pitch: 0.01, roll: 0.01, yawR: 0.01, vf: 0.01, vs: 0.01, agl: 0.01, floor: 0.01, airT: 0.01, blockT: 0.01, stuckT: 0.01, deadT: 0.01, wetT: 0.01, burn: false,
    ground: true, water: false, floorKind: 'ground', padId: null, from: null, warn: null, skim: 0.01, nose: 0.01, ahead: 1e9, load: 0.01, revOk: true, hurtT: 0.01, safe: { x: 0, y: 0, z: 0, yaw: 0, t: 0 }, lastDv: 0, hold: false,
  };
}

/** env: { floor(x, z, y, out) → out{y, kind, water}, ray(o, d, far) → {distance, normal} | null, mode() → 'easy'|'real', hit(v, dv, x, z, n), touch(v, vs, side), takeoff(v), size } */
export function createFlight(env) {
  const F = { y: 0, kind: 'ground', water: false }, F2 = { y: 0, kind: 'ground', water: false };
  const o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };

  function place(v, pose) {
    const k = v.controls; k.throttle = k.brake = k.steer = k.boost = k.handbrake = 0;
    v.A.padId = null; v.A.revOk = true; v.A.hurtT = 0;
    const A = v.A, h = Number(pose.heading) || 0;
    const y = Number.isFinite(pose.y) ? pose.y : null;
    A.skim = A.nose = 0; env.floor(pose.x, pose.z, y == null ? 1e4 : y + 1, F, v);
    // pose.alt — מתחילים באוויר (בדיקות, משימות): מטרים מעל המשטח
    const alt = Number(pose.alt) || 0;
    v.p.set(pose.x, F.y + alt, pose.z);
    A.yaw = h; A.pitch = A.roll = A.yawR = 0; A.agl = alt; A.floor = F.y; A.floorKind = F.kind; A.water = F.water;
    A.ground = alt <= 0; A.airT = 0; A.blockT = A.stuckT = A.deadT = A.wetT = 0; A.vs = 0;
    A.vf = alt > 0 && v.info.air === 'plane' ? Math.max(45, v.ph.feel.vStall + 14) : 0; A.thr = alt > 0 ? 0.7 : 0;
    if (alt > 0) A.spool = 1;
    v.vel.set(Math.sin(h) * A.vf, 0, -Math.cos(h) * A.vf); v.w.set(0, 0, 0); v.speed = A.vf; v.heading = h; v.air = alt > 0;
    orient(v); v.prevP.copy(v.p); v.prevQ.copy(v.q);
    keepSafe(v);
  }
  function orient(v) { const A = v.A; _e.set(A.pitch, -A.yaw, A.roll); v.q.setFromEuler(_e); v.heading = wrap(A.yaw); }
  function keepSafe(v) { const s = v.A.safe; s.x = v.p.x; s.y = v.p.y; s.z = v.p.z; s.yaw = v.A.yaw; }

  // המרחק עד המכשול הראשון בכיוון (sin yaw, −cos yaw), בגובה הגוף
  // כמו look, אבל לרוחב כל הכנף — שלא ייתפס קצה כנף בפינה של מגדל
  function lookWide(v, yaw, far) {
    const w = v.info.a.reach + 1.5, cx = Math.cos(yaw), sz = Math.sin(yaw), x = v.p.x, z = v.p.z; let m = Infinity;
    for (let i = -1; i <= 1; i++) { v.p.x = x + cx * w * i; v.p.z = z + sz * w * i; m = Math.min(m, look(v, yaw, far, 1)); }
    v.p.x = x; v.p.z = z; return m;
  }
  function look(v, yaw, far, dy = 1.4) {
    o.x = v.p.x; o.y = v.p.y + dy; o.z = v.p.z; d.x = Math.sin(yaw); d.y = 0; d.z = -Math.cos(yaw);
    const h = env.ray(o, d, far);
    return h && Math.abs(h.normal.y) < 0.7 ? h.distance : Infinity;
  }

  function update(v, dt) {
    const A = v.A, c = v.controls, info = v.info, easy = env.mode() === 'easy';
    // בלי keys (השליטה נעולה: סרטון, תפריט, אין טייס) — טייס אוטומטי: מרחף / שומר גובה
    const on = v.driver === 'player' && !!c.keys && !v.destroyed;
    const f = on ? (c.throttle || 0) - (c.brake || 0) : 0, t = on ? c.steer || 0 : 0, u = on ? (c.boost ? 1 : 0) - (c.handbrake ? 1 : 0) : 0;
    const crew = v.driver !== 'none' && !(v.destroyed && A.ground);
    A.spool = clamp(A.spool + (crew ? dt / 2.4 : -dt / 5), 0, 1);
    A.warn = null; A.hold = !on; A.hurtT = Math.max(0, A.hurtT - dt);
    if (v.driver === 'none' && A.ground && v.vel.lengthSq() < 0.01) { v.vel.set(0, 0, 0); v.speed = 0; A.vf = 0; A.vs = 0; A.load = 0; settle(v, dt); return; }
    if (info.air === 'heli') heli(v, A, dt, f, t, u, easy); else plane(v, A, dt, f, t, u, easy, on);
    move(v, A, dt, easy);
    A.airT = A.ground ? 0 : A.airT + dt;
    v.speed = info.air === 'plane' ? A.vf : v.vel.x * Math.sin(A.yaw) - v.vel.z * Math.cos(A.yaw);
    v.air = !A.ground; v.onGround = A.ground;
    orient(v);
  }
  function settle(v, dt) {
    const A = v.A;
    A.pitch = damp(A.pitch, 0, 6, dt); A.roll = damp(A.roll, 0, 6, dt); A.yawR = 0; v.air = false; v.onGround = true; orient(v);
  }

  // ---------- מסוק ----------
  function heli(v, A, dt, f, t, u, easy) {
    const info = v.info, Q = v.ph.feel, vmax = v.ph.vmax, s = Math.sin(A.yaw), c = -Math.cos(A.yaw);
    let fw = v.vel.x * s + v.vel.z * c, lt = v.vel.x * -c + v.vel.z * s; // קדימה, ולצד ימין
    const ready = A.spool > 0.8;
    A.load = A.ground ? A.spool * 0.35 : 0.55 + 0.3 * Math.abs(f) + 0.2 * Math.max(0, u);
    if (v.destroyed || !ready) { u = v.destroyed ? -1 : Math.min(0, u); f = 0; if (!ready) t = 0; }
    // מצב קל: W על הקרקע מרים לבד לגובה בטוח ואז קדימה
    if (easy && ready && f > 0 && A.agl < 3 && u >= 0) u = 1;
    if (A.ground && u <= 0) { fw = damp(fw, 0, 8, dt); lt = damp(lt, 0, 8, dt); A.vs = 0; A.yawR = damp(A.yawR, 0, 8, dt); A.pitch = damp(A.pitch, 0, 6, dt); A.roll = damp(A.roll, 0, 6, dt); } else {
      A.yawR = damp(A.yawR, t * Q.yaw * (1 - 0.44 * clamp(Math.abs(fw) / vmax, 0, 1)), Q.resp * (easy ? 1 : 0.6), dt);
      if (v.destroyed) A.yawR = damp(A.yawR, 1.6, 1.5, dt);
      A.yaw = wrap(A.yaw + A.yawR * dt);
      if (easy) {
        // היעד: מהירות לפי W/S; נמוך — לאט; לפני קיר — מאטים לפניו
        let want = f > 0 ? vmax * f : f < 0 ? 12 * f : 0;
        want = Math.min(want, 7 + Math.max(0, A.agl) * 3.2);
        if (fw > 3 || want > 0) {
          A.ahead = look(v, A.yaw, Math.max(24, fw * 3.2 + 12));
          const lim = Math.max(0, (A.ahead - 7) / 1.5);
          if (lim < want) { want = lim; if (A.ahead < fw * 2.4 + 14) A.warn = 'wall'; }
        } else A.ahead = Infinity;
        fw = step(fw, want, (want < fw ? (A.warn ? 24 : Q.brake) : Q.acc) * dt);
        lt = damp(lt, 0, 2.6, dt);
        // הסיבוב לוקח איתו את המהירות (פונים כמו רכב, לא מחליקים הצידה)
        let up = u * (u > 0 ? info.climb : info.sink);
        // כמעט על הקרקע ובלי מקשים — מתיישבים (לא מרחפים בגובה כמה ס"מ, שאי אפשר לצאת ממנו)
        if (u === 0 && f === 0 && A.agl < 0.7 && !A.water) up = -0.7;
        // רכות: קצב הירידה קטן ככל שמתקרבים לקרקע
        if (up < 0) up = Math.max(up, -(0.75 + Math.max(0, A.agl) * 0.5));
        // קרקע עולה לפנים — מטפסים לבד
        env.floor(v.p.x + s * fw * 1.6, v.p.z + c * fw * 1.6, v.p.y + 60, F2);
        const need = F2.y + (F2.kind === 'roof' ? 0 : 5) - v.p.y;
        if (fw > 6 && need > 0 && F2.kind !== 'roof') up = Math.max(up, clamp(need * 1.6, 0, 14));
        A.vs = damp(A.vs, up, u === 0 && Math.abs(up) < 0.01 ? 3.2 : 1 + Q.resp * 0.32, dt);
        if (A.ground && u > 0) A.vs = Math.max(A.vs, 0.5); // r9-planes: גם מסוק כבד ואיטי בתגובה מתנתק מהקרקע
        A.pitch = damp(A.pitch, clamp(-fw / vmax * 0.2 - clamp((want - fw) * 0.02, -0.16, 0.12), -0.34, 0.3), 3, dt);
        A.roll = damp(A.roll, clamp(-A.yawR * Q.bank * (0.12 + Math.abs(fw) * 0.011), -0.6, 0.6), 1.4 + Q.resp * 0.4, dt);
        // מעל מנחת ובלי מקשים — נמשכים בעדינות אל המרכז
        const p = f === 0 && t === 0 && A.agl < 16 && Math.abs(fw) < 5 ? env.padAt(v.p.x, v.p.z, null) : null;
        if (p && v.p.y > p.y - 1) { const dx = p.x - v.p.x, dz = p.z - v.p.z, q = Math.hypot(dx, dz); if (q > 0.25) { const k = Math.min(1.6, q * 0.6) / q; fw = damp(fw, (dx * s + dz * c) * k, 2, dt); lt = damp(lt, (dx * -c + dz * s) * k, 2, dt); } }
      } else {
        // תנע: הנטייה מאיצה, הגרר מאזן במהירות המרבית; אין ריחוף אוטומטי
        const tilt = f * 0.36, side = t * clamp(Math.abs(fw) / 25, 0, 1) * 0.5;
        A.pitch = damp(A.pitch, -tilt, 1.8, dt); A.roll = damp(A.roll, -side, 2, dt);
        const kd = (G * Math.tan(0.36)) / (vmax * vmax);
        fw += (-G * Math.tan(A.pitch) * A.spool - kd * fw * Math.abs(fw) - 0.05 * fw) * dt;
        lt += (-G * Math.tan(A.roll) * 0.35 - 0.7 * lt) * dt;
        const ge = A.agl < 5 ? (5 - A.agl) * 0.25 : 0; // אפקט קרקע
        const lift = u * (3.4 + Q.acc * 0.2) - A.vs * 0.55 - (1 - Math.cos(A.pitch) * Math.cos(A.roll)) * 6 + (u < 0 || A.ground ? 0 : ge);
        A.vs = clamp(A.vs + lift * dt, -14, 11);
        if (A.ground && u > 0 && ready) A.vs = Math.max(A.vs, 0.5); // מתנתקים מהקרקע
        A.ahead = look(v, A.yaw, Math.max(20, fw * 2.5));
        if (A.ahead < fw * 2.5) A.warn = 'wall';
      }
      if (v.destroyed) { A.vs = damp(A.vs, -Math.min(12, 1.5 + A.agl * 0.5), 1.4, dt); fw = damp(fw, 4, 0.6, dt); }
    }
    const s2 = Math.sin(A.yaw), c2 = -Math.cos(A.yaw);
    v.vel.set(s2 * fw - c2 * lt, A.vs, c2 * fw + s2 * lt);
    A.vf = fw;
  }

  // ---------- מטוס קל ----------
  function plane(v, A, dt, f, t, u, easy, on) {
    const info = v.info, Q = v.ph.feel;
    const ready = A.spool > 0.6 && !v.destroyed;
    // r9-base: מבער — מחזיקים W כשהמצערת כבר מלאה
    A.burn = !!info.v2 && ready && on && f > 0 && A.thr > 0.985; const vmax = A.burn ? info.v2 : v.ph.vmax, acc = Q.acc * (A.burn ? 1.35 : 1);
    if (on) A.thr = clamp(A.thr + f * 0.62 * dt, 0, 1);
    else if (v.driver !== 'player') A.thr = damp(A.thr, 0, 2, dt);
    else if (!A.ground) A.thr = damp(A.thr, 0.62, 1.5, dt); // טייס אוטומטי
    if (v.destroyed) A.thr = 0;
    A.load = 0.25 + 0.75 * A.thr;
    let V = A.vf;
    const thrust = ready ? A.thr * acc : 0;
    if (A.ground) {
      const wet = A.water && info.amph; // מטוס ים על המים (water.js)
      let brk = (f < 0 && A.thr < 0.03) || (on && u < 0) ? Q.brake : 0;
      if (on && u < 0) A.thr = Math.max(0, A.thr - dt);
      if (f >= 0) A.revOk = Math.abs(V) < 0.4; // רוורס רק בלחיצה חדשה על S, אחרי שעצרנו
      if (!on) brk = v.driver === 'player' && V > 1 ? 4 : 7;
      // S בעמידה — נדחפים אחורה (כשעומדים מול קיר)
      if (wet) V = skimStep(v, A, V, dt, { thrust, f, u, on });
      else if (on && f < 0 && A.revOk && V < 0.4 && A.thr < 0.03) V = step(V, -2.6, 3 * dt);
      else { V += (thrust - acc * (V / vmax) * Math.abs(V / vmax) - 0.25 * Math.sign(V)) * dt; if (brk) V = step(V, 0, brk * dt); else if (thrust < 0.3) V = step(V, 0, 0.5 * dt); if (thrust < 0.05 && Math.abs(V) < 0.15) V = 0; }
      const rate = t * Math.min(0.95, 9 / Math.max(4, Math.abs(V))) * clamp(Math.abs(V) / 2.5, 0, 1) * Math.sign(V || 1);
      A.yawR = damp(A.yawR, rate, 5, dt);
      A.yaw = wrap(A.yaw + A.yawR * dt);
      A.roll = damp(A.roll, 0, 5, dt);
      const nose = V > Q.vR * 0.8 && u > 0 ? 0.13 : wet ? A.nose : 0;
      A.pitch = damp(A.pitch, nose, 3, dt);
      A.vs = 0;
      if (V > Q.vR && (u > 0 || (easy && V > Q.vR + 5 && A.thr > 0.5))) { A.vs = 1.4; A.ground = false; v.p.y += 0.05; env.takeoff(v); }
      else if (u > 0 && V > 4) A.warn = 'speed';
    } else {
      if (easy) {
        let up = u * (u > 0 ? info.climb : info.sink);
        // מיד אחרי ההמראה — מטפסים לבד לגובה בטוח; נגיעה רכה בנחיתה
        if (u === 0 && A.airT < 6 && A.agl < 25 && A.thr > 0.45) up = 4.5;
        if (up < 0) up = Math.max(up, -(0.8 + Math.max(0, A.agl) * 0.32));
        // נמוך ובלי מצערת — ממשיכים לרדת לבד אל הקרקע
        if (u === 0 && A.thr < 0.12 && A.agl < 40) up = -Math.min(3, 0.8 + A.agl * 0.3);
        const s = Math.sin(A.yaw), c = -Math.cos(A.yaw);
        for (let k = 1; k <= 3; k++) { env.floor(v.p.x + s * V * k, v.p.z + c * V * k, v.p.y + 200, F2, v); const need = F2.y + 12 - v.p.y; if (need > 0 && F2.kind !== 'roof' && !(A.agl < 30 && (u < 0 || A.thr < 0.35) && F2.y - A.floor < 6)) up = Math.max(up, clamp(need / k * 1.2, 0, 14)); }
        // בניין לפנים: עולים, ואם אין פנייה מהשחקן — פונים לצד הפנוי
        A.ahead = lookWide(v, A.yaw, V * 5 + 10);
        if (A.ahead < Infinity) {
          A.warn = 'wall';
          up = Math.max(up, 12);
          if (t === 0) { let best = 0, bd = A.ahead; for (const a of [0.35, -0.35, 0.8, -0.8, 1.3, -1.3]) { const q = lookWide(v, A.yaw + a, V * 5 + 10); if (q > bd + 5) { best = Math.sign(a); bd = q; if (q === Infinity) break; } } t = best; }
        }
        A.vs = damp(A.vs, up, 1.9, dt);
        // המנוע שומר לבד על מהירות מינימום; יורדים לנחיתה — מאטים
        const low = A.agl < 45 && (u < 0 || A.thr < 0.2);
        const want = Math.max(low ? Q.vStall + 5 : Q.vStall + 11, A.thr * vmax);
        V = step(V, want, (V < want ? (Q.airAcc || 6) * (A.burn ? 1.3 : 1) : Q.airBrk || 4.5) * dt);
      } else {
        const q = clamp((V - Q.vStall * 0.7) / (Q.vStall * 0.6), 0, 1); // יעילות ההגאים
        const stall = V < Q.vStall;
        if (stall) A.warn = 'stall';
        const pt = u !== 0 ? u * 0.42 : 0.02;
        A.pitch = damp(A.pitch, stall ? -0.32 : pt, stall ? 1.1 : 0.9 + q, dt);
        V += (thrust - acc * (V / vmax) ** 2 * (1 + Math.abs(A.roll) * 0.5) - G * Math.sin(A.pitch) * 0.75) * dt;
        const vs = V * Math.sin(A.pitch) - (stall ? (Q.vStall - V) * 0.9 + 2 : 0) - (1 - Math.cos(A.roll)) * 5;
        A.vs = damp(A.vs, vs, 2.4, dt);
        A.ahead = look(v, A.yaw, V * 3, 1);
        if (A.ahead < Infinity) A.warn = A.warn || 'wall';
      }
      if (v.destroyed) { A.vs = damp(A.vs, -Math.min(15, 1.5 + A.agl * 0.5), 1.2, dt); V = step(V, Q.vStall, 5 * dt); }
      const bank = t * Q.bank * (easy ? 1 : 1.3);
      A.roll = damp(A.roll, -bank, Q.roll * (easy ? 1 : 0.7), dt);
      // מצב קל: פנייה חדה ואחידה (רדיוס ~120 מ' במהירות מלאה); מצב אמיתי — לפי ההטיה והמהירות
      A.yawR = easy ? (-A.roll / Q.bank) * Q.turn * (A.warn === 'wall' ? 1.65 : 1) : (G * Math.tan(-A.roll) / Math.max(18, V)) * 1.25;
      A.yaw = wrap(A.yaw + A.yawR * dt);
      if (easy) A.pitch = damp(A.pitch, clamp(A.vs / Math.max(20, V) * 1.3 + (A.agl < 8 && A.vs < 0 ? 0.09 : 0.015), -0.3, 0.35), 3, dt);
      if (easy && A.agl < 45 && t === 0 && (u < 0 || A.thr < 0.2)) align(v, A, dt);
    }
    A.vf = V;
    v.vel.set(Math.sin(A.yaw) * V, A.vs, -Math.cos(A.yaw) * V);
  }
  // עזרת נחיתה: נמוך מול המסלול ובלי הגה — מתיישרים איתו בעדינות
  function align(v, A, dt) {
    const p = env.runway(v.p.x, v.p.z, 60);
    if (!p) return;
    const east = Math.sin(A.yaw) > 0, h = east ? Math.PI / 2 : -Math.PI / 2, dh = wrap(h - A.yaw);
    if (Math.abs(dh) > 0.7) return;
    const off = clamp((v.p.z - p.z) * 0.012, -0.22, 0.22) * (east ? 1 : -1); // חזרה אל קו האמצע
    A.yaw = wrap(A.yaw + clamp(wrap(h - off - A.yaw), -0.35, 0.35) * dt * 1.6);
  }

  // ---------- התנועה וההתנגשויות ----------
  const RAY = [0, 0.85, -0.85];
  function move(v, A, dt, easy) {
    let vx = v.vel.x, vz = v.vel.z; const amph = v.info.amph;
    if (amph && A.ground && A.water && Math.abs(A.vf) > 0.05 && env.wall(v, Math.sign(A.vf))) { if (Math.abs(A.vf) > 6 && A.hurtT <= 0) { A.hurtT = 0.8; env.hit(v, Math.abs(A.vf) * (easy ? 0.32 : 1), v.p.x, v.p.z, 0, 0); } A.vf = 0; vx = vz = 0; } // מזח או קיר: נעצרים צמוד אליו
    const sp = Math.hypot(vx, vz), R = v.info.len * (v.info.air === 'heli' ? 0.35 : 0.5), x0 = v.p.x, z0 = v.p.z;
    let hit = null;
    if (sp > 0.05) {
      const ux = vx / sp, uz = vz / sp;
      for (let i = 0; i < 3; i++) {
        const s = RAY[i] * R;
        o.x = v.p.x - uz * s; o.z = v.p.z + ux * s; o.y = v.p.y + 1.5; d.x = ux; d.y = 0; d.z = uz;
        const h = env.ray(o, d, R + sp * dt + 0.3);
        if (h && Math.abs(h.normal.y) < 0.7 && (!hit || h.distance < hit.distance)) hit = h;
      }
    }
    if (hit) {
      let nx = hit.normal.x, nz = hit.normal.z; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      if (nx * vx + nz * vz > 0) { nx = -nx; nz = -nz; }
      const vn = -(nx * vx + nz * vz), pen = Math.max(0, R - hit.distance);
      // מחליקים לאורך הקיר ונהדפים ממנו מעט — אף פעם לא נתקעים בו
      vx += nx * vn * 1.25; vz += nz * vn * 1.25;
      v.p.x += nx * Math.min(pen, 6 * dt + 0.02); v.p.z += nz * Math.min(pen, 6 * dt + 0.02);
      A.blockT += dt;
      if (v.info.air === 'plane') {
        // המטוס: פונים לאורך הקיר ושומרים על מהירות (באוויר), עוצרים (על הקרקע)
        if (A.ground) { A.vf = Math.min(0, A.vf); vx = vz = 0; } else {
          const side = -nz * Math.sin(A.yaw) - nx * Math.cos(A.yaw) > 0 ? 1 : -1, wx = -nz * side, wz = nx * side; // המשיק הקרוב לכיוון הטיסה
          const h = Math.atan2(wx + nx * 0.25, -(wz + nz * 0.25)); A.yaw = wrap(A.yaw + clamp(wrap(h - A.yaw), -4 * dt, 4 * dt)); if (!v.destroyed) A.vs = Math.max(A.vs, 5);
          A.vf = Math.max(v.ph.feel.vStall + 3, A.vf * (1 - 1.2 * dt)); vx += nx * 4; vz += nz * 4;
        }
      } else { const s = Math.sin(A.yaw), c = -Math.cos(A.yaw); A.vf = vx * s + vz * c; }
      // פגיעה אחת בכל פעם — ולא נזק בכל צעד שנוגעים בקיר
      if (vn > 3 && A.hurtT <= 0) { A.hurtT = 0.8; env.hit(v, vn * (easy ? 0.32 : 1), hit.point.x, hit.point.z, nx, nz); }
    } else A.blockT = Math.max(0, A.blockT - dt * 2);
    // קצה המפה: רוח נגדית עדינה ופנייה חזרה
    const S = env.size, ox = v.p.x < -BOUND ? -BOUND - v.p.x : v.p.x > S + BOUND ? S + BOUND - v.p.x : 0, zb = v.p.x > NORTH.x0 - 200 && v.p.x < NORTH.x1 + 200 ? NORTH.z0 - BOUND * 0.6 : -BOUND, oz = v.p.z < zb ? zb - v.p.z : v.p.z > S + BOUND ? S + BOUND - v.p.z : 0;
    if (ox || oz) {
      A.warn = 'edge';
      const h = Math.atan2(S / 2 - v.p.x, -(S / 2 - v.p.z));
      A.yaw = wrap(A.yaw + clamp(wrap(h - A.yaw), -1.1, 1.1) * dt * 1.4);
      if (Math.abs(ox) > 60) vx = Math.sign(ox) * Math.max(0, Math.sign(ox) * vx); if (Math.abs(oz) > 60) vz = Math.sign(oz) * Math.max(0, Math.sign(oz) * vz);
    }
    v.p.x += vx * dt; v.p.z += vz * dt;
    v.vel.x = vx; v.vel.z = vz;
    // גובה
    env.floor(v.p.x, v.p.z, v.p.y + 1.4, F, v);
    let y = v.p.y + A.vs * dt;
    if (y > CEIL) { y = CEIL; A.vs = Math.min(0, A.vs); A.warn = 'ceil'; }
    // מעל מים — לא נוחתים (מצב קל: מרחפים 2 מ' מעל; מצב אמיתי: צוללים, והכלי חוזר למנחת)
    const wet = F.water;
    if (wet && easy && !amph && !v.destroyed && !A.ground && y < F.y + 2) { y = Math.max(y, Math.min(v.p.y + 3 * dt, F.y + 2)); A.vs = Math.max(0, A.vs); A.warn = 'water'; }
    if (A.ground) {
      const drop = v.p.y - F.y;
      if (A.vs > 0.3) { A.ground = false; env.takeoff(v); } else if (drop > 0.7) { A.ground = false; } else { y = F.y; A.vs = 0; }
    }
    if (!A.ground && y <= F.y) {
      const vs = A.vs, side = v.info.air === 'heli' ? Math.hypot(vx, vz) : 0;
      y = F.y; A.vs = 0; A.ground = true;
      env.touch(v, vs, side, F);
      A.airT = 0;
      if (v.info.air === 'heli') { v.vel.x *= 0.4; v.vel.z *= 0.4; }
    }
    v.p.y = y; v.vel.y = A.vs;
    A.floor = F.y; A.floorKind = F.kind; A.water = wet; A.agl = y - F.y;
    if (amph && !(wet && A.ground)) A.skim = 0;
    A.wetT = wet && A.ground && !amph ? A.wetT + dt : 0;
    // תקוע (מבקשים לזוז ולא זזים כי משהו חוסם): מתרוממים מעל המכשול
    const moved = Math.hypot(v.p.x - x0, v.p.z - z0);
    A.stuckT = !A.ground && A.blockT > 0.6 && moved < 0.6 * dt ? A.stuckT + dt : Math.max(0, A.stuckT - dt);
    if (A.stuckT > 1.2) { v.p.y += 7 * dt; A.vs = Math.max(A.vs, 0); }
    A.deadT = v.destroyed ? A.deadT + dt : 0;
    if (!hit && !v.destroyed && !wet && A.blockT <= 0) { A.safe.t += dt; if (A.safe.t > 0.5) { A.safe.t = 0; keepSafe(v); } }
  }
  return { place, update, orient, up: UP };
}

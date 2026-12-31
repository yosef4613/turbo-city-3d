// נהיגה על זחלים: שישה גלגלי מתלה בכל צד, כל אחד עם קפיץ ובולם. הגוף עולה על סוללות, נוטה ומתנדנד; הסיבוב — בהפרש מהירות בין הזחלים, גם במקום.
// v.rig.step (vehicles/index.js) — במקום הפיזיקה של המכוניות. ההתנגשויות עם קירות ורכבים נשארות של vehicles.
import * as THREE from 'three';
import { TANK } from './tank_model.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), to = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _o = new THREE.Vector3();
const W = TANK.wheels, N = W.length, C0 = 0.1, KS = 9.81 / (2 * N * C0), DS = 1.55, STOP = 0.3; // C0 — השקיעה במנוחה
const IP = 5.4, IR = 1.7; // אינרציה לכל ק"ג: עלרוד, גלגול

export function createTracked(v) {
  const A = v.info.army || {}, S = { y: NaN, vy: 0, p: 0, wp: 0, r: 0, wr: 0, dl: 0, dr: 0, yaw: 0, sp: 0, lift: [new Float32Array(N), new Float32Array(N)], tyaw: 0, tpitch: 0, wantYaw: null, wantPitch: 0, recoil: 0, kick: 0, air: 0, g: new Float64Array(2 * N) };
  const seat = { x: 0, y: 0.34, z: 0.7, eye: { x: -0.34, y: 3.12, z: 0.62 } };
  return {
    S, seat,
    /** היעד של הצריח בעולם: כיוון (0 צפון, עם השעון) וזווית הגבהה. null — מיישרים קדימה */
    aim(yaw, pitch) { S.wantYaw = yaw; S.wantPitch = pitch || 0; },
    fire() { S.recoil = 1; S.kick = 1; },
    step(v, dt, E) {
      const s = v.ph, c = v.controls, on = v.driver !== 'none' && !v.destroyed, keys = v.driver === 'player';
      let sp = v.vel.x * Math.sin(v.heading) - v.vel.z * Math.cos(v.heading); // אחרי ההתנגשויות: מה שנשאר מהמהירות
      if (Math.abs(sp - v.speed) < 1e-3) sp = v.speed;
      const drive = on ? (c.throttle || 0) - (keys || c.reverse ? c.brake || 0 : 0) : 0, brk = !on || c.handbrake || (!keys && c.brake > 0.05) ? 1 : 0, st = on ? clamp(c.steer || 0, -1, 1) : 0;
      const mud = v.gnd && v.gnd.mu ? clamp(0.55 + 0.45 * v.gnd.mu, 0.6, 1) : 1, top = drive >= 0 ? v.info.vmax * (0.8 + 0.2 * mud) : A.rev;
      const want = brk ? 0 : drive * top * (1 - 0.3 * Math.abs(st) * clamp(Math.abs(sp) / 10, 0, 1)), pow = A.acc * (1 - 0.62 * clamp(Math.abs(sp) / v.info.vmax, 0, 1));
      const slope = 9.81 * Math.sin(S.p), hold = Math.abs(sp) < 0.3 && !drive, sp0 = sp;
      if (S.air < 0.12) sp = to(sp, want, (brk || want * sp < 0 ? A.brk : drive ? pow + 1.2 : 2.6) * dt) - (hold ? 0 : slope * 0.55 * dt); if (hold && Math.abs(sp) < 0.12) sp = 0;
      const acc = (sp - sp0) / dt, rate = st * A.turn * (1 - 0.45 * clamp(Math.abs(sp) / v.info.vmax, 0, 1)) * (drive < 0 && sp < -0.5 ? -1 : 1);
      S.yaw += (rate - S.yaw) * Math.min(1, dt * 5); if (Math.abs(S.yaw) < 1e-4) S.yaw = 0;
      const h = wrap(v.heading + S.yaw * dt), fx = Math.sin(h), fz = -Math.cos(h); _o.set(0, -s.comY, -s.comZ).applyQuaternion(v.q).add(v.p); const x = _o.x + fx * sp * dt, z = _o.z + fz * sp * dt;
      // הקרקע מתחת לכל גלגל
      v._gn = (v._gn || 0) + 1; if (!v.gnd || v._gn > 8) { v.gnd = E.ground.info(x, z, v.p.y - s.comY, v._gi || (v._gi = {})); v._gn = 0; } else E.ground.setCurrent(v.gnd);
      const br = v.gnd.bridge, up = br != null && (!(S.y === S.y) || S.y > br - 1.2); let sum = 0;
      for (let q = 0; q < 2; q++) for (let k = 0; k < N; k++) { const lx = (q ? 1 : -1) * TANK.track, lz = W[k].z, wx = x - fz * lx - fx * lz, wz = z + fx * lx - fz * lz; let g = E.ground.height(wx, wz); if (up) { const d = E.ground.deck(wx, wz); if (d != null && d > g) g = d; } S.g[q * N + k] = g; sum += g; }
      if (!(S.y === S.y) || Math.abs(S.y - sum / (2 * N)) > 6) { S.y = sum / (2 * N); S.vy = S.p = S.wp = S.r = S.wr = 0; }
      // קפיצים: ארבעה תתי־צעדים
      const n = 4, d = dt / n; let touch = 0;
      for (let i = 0; i < n; i++) {
        let F = -9.81, tp = acc * 0.16 * (S.air < 0.12 ? 1 : 0) + S.kick * 1.6, tr = -S.yaw * sp * 0.28; touch = 0;
        for (let q = 0; q < 2; q++) for (let k = 0; k < N; k++) { const lx = (q ? 1 : -1) * TANK.track, lz = W[k].z, py = S.y - lz * S.p + lx * S.r, comp = S.g[q * N + k] - py + C0; if (comp <= 0) continue; touch++; const vy = S.vy - lz * S.wp + lx * S.wr; let f = KS * comp - DS * vy; if (comp > STOP) f += (comp - STOP) * 160; if (f < 0) f = 0; F += f; tp += (-lz * f) / IP; tr += (lx * f) / IR; }
        S.vy += F * d; S.wp += tp * d; S.wr += tr * d; S.y += S.vy * d; S.p = clamp(S.p + S.wp * d, -0.8, 0.8); S.r = clamp(S.r + S.wr * d, -0.6, 0.6);
      }
      S.kick = Math.max(0, S.kick - dt * 9); S.air = touch ? 0 : S.air + dt; S.recoil = Math.max(0, S.recoil - dt * (S.recoil > 0.7 ? 6 : 1.5));
      for (let q = 0; q < 2; q++) for (let k = 0; k < N; k++) { const lx = (q ? 1 : -1) * TANK.track, w = clamp(S.g[q * N + k] - (S.y - W[k].z * S.p + lx * S.r), -0.17, 0.27), L = S.lift[q]; L[k] += (w - L[k]) * Math.min(1, dt * 30); }
      S.dl += (sp + S.yaw * TANK.track) * dt; S.dr += (sp - S.yaw * TANK.track) * dt;
      // הצריח: מסתובב אל היעד בקצב קבוע
      const ty = S.wantYaw == null || !on ? S.tyaw : wrap(S.wantYaw - h), dy = wrap(ty - S.tyaw); S.tyaw = wrap(S.tyaw + clamp(dy * 6, -1.15, 1.15) * dt - (S.wantYaw != null && on ? S.yaw * dt : 0)); S.tpitch += clamp((clamp(S.wantPitch - S.p * Math.cos(S.tyaw), -0.15, 0.36) - S.tpitch) * 6, -0.6, 0.6) * dt * (on ? 1 : 0);
      // כתיבה לרשומה
      _e.set(S.p, -h, S.r); v.q.setFromEuler(_e); _o.set(0, s.comY, s.comZ).applyQuaternion(v.q); v.p.set(x + _o.x, S.y + _o.y, z + _o.z);
      v.heading = h; v.speed = sp; v.vel.set(fx * sp, 0, fz * sp); v.w.set(0, -S.yaw, 0); v.dir = sp < -0.05 ? -1 : 1; v.gear = v.dir; v.slip = 0; v.beta = 0; v.onGround = touch > 0; v.air = touch === 0; v.load = on ? clamp(Math.abs(drive) * 0.7 + Math.abs(st) * 0.5, 0, 1) : 0; v._pitch = S.p; v.steer = st * 0.3;
      const f = clamp(Math.max(Math.abs(sp) / v.info.vmax, Math.abs(S.yaw) / A.turn * 0.6), 0, 1); v.rpm += (s.idle + (s.redline - s.idle) * (on ? 0.2 * v.load + 0.7 * f : 0) - v.rpm) * Math.min(1, dt * 4);
    },
  };
}

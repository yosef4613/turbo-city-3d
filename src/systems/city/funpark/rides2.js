// שאר המתקנים (r8-park): קרוסלה, ספינת נדנדה, מכוניות מתנגשות, מגלשת מים, הרכבת הקטנה, ושני המתקנים שקונים — כיסאות מעופפים ומגדל הנפילה.
// אותו מבנה כמו ב-rides.js: zone (איפה עומדים בתור), out (איפה יורדים), step, draw, ready, begin / go, done, end, eye.
import * as THREE from 'three';
import { F, PARK, TRAIN, flumeTrack, trainTrack } from './plan.js';
import { trackAt } from './track.js';
import * as P from './parts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), MM = new THREE.Matrix4(), E = new THREE.Euler();

/** מחזור עם זמן קבוע: עומד dwell שניות → פועל len שניות → עומד. השחקן עולה רק כשעומד, והסיבוב יוצא רק כשהוא ישב */
function cycle(len, dwell = 12) {
  const c = { t: -dwell * 0.6, mine: false, fin: false, k: 0,
    step(dt, hold) { if (c.t < 0) { c.t += dt; if (c.t >= 0 && (hold || c.mine)) c.t = -0.01; } else { c.t += dt; if (c.t >= len) { c.t = -dwell; if (c.mine) c.fin = true; } } c.k = c.t < 0 ? 0 : c.t; },
    ready: () => c.t < 0, wait: () => (c.t < 0 ? 0 : len - c.t), begin() { c.mine = true; c.fin = false; }, go() { c.t = 0; }, done: () => c.fin, end() { c.mine = false; c.fin = false; if (c.t >= 0 && c.t < len - 6) c.t = len - 6; }, jump(f) { c.t = f * len; } };
  return c;
}
const ramp = (t, len, a, b) => smooth(t / a) * smooth((len - t) / b); // עולה בהתחלה ויורד בסוף
const base = (c) => ({ ready: c.ready, wait: c.wait, begin: c.begin, go: c.go, done: c.done, end: c.end, jump: c.jump });

// ---------- קרוסלה ----------
export function carouselRide({ M, crowd }) {
  const A = PARK.carousel, LEN = 62, c = cycle(LEN), kB = M.add('carousel', 1, P.carouselBody), kH = M.add('horse', P.HORSES, P.horse); let a = 0;
  const w = () => (c.k > 0 ? 0.5 * ramp(c.k, LEN, 6, 7) : 0), bob = (i) => 0.42 + 0.34 + Math.sin(a * 5 + i * 2.1) * 0.3;
  const pos = (i, o) => { const h = P.horseAt(i), q = h.a + a; o.x = A.x + Math.cos(q) * h.r; o.z = A.z + Math.sin(q) * h.r; o.y = F + bob(i) - 0.42 + 0.2; o.h = q + Math.PI; return o; }, o = {};
  crowd.addRiders((m) => M.get(kH + 1, m), [], () => true);
  for (let i = 0; i < P.HORSES; i++) crowd.addRiders((m) => M.get(kH + i, m), [[0, 1.24, 0.02]], () => !(c.mine && i === 0), { kind: i % 4 === 3 ? 'man' : 'kid', full: 0.85 });
  return { id: 'carousel', name: 'קרוסלת הסוסים', what: 'הקרוסלה', price: 10, near: 260, hint: '14 סוסים שעולים ויורדים', ...base(c), far: 13,
    zone: { x0: A.x + 6, x1: A.x + 10.4, z0: A.z - 3, z1: A.z + 3 }, at: { x: A.x + 8.9, z: A.z, y: F }, out: { x: A.x - 9.4, z: A.z, h: -Math.PI / 2 },
    step(dt, hold) { c.step(dt, hold); a = (a + w() * dt) % (TAU * 100); }, draw() { M.stand(kB, A.x, F, A.z, a); for (let i = 0; i < P.HORSES; i++) { pos(i, o); M.stand(kH + i, o.x, o.y, o.z, o.h); } },
    eye(e) { pos(0, o); e.x = o.x; e.y = o.y + 2.0; e.z = o.z; e.fx = Math.sin(o.h); e.fz = -Math.cos(o.h); e.fy = -0.12; e.ux = 0; e.uy = 1; e.uz = 0; e.fov = 66; e.shake = 0; return e; }, side(q) { q.x = A.x; q.y = F + 2; q.z = A.z; return q; }, info: () => ({ a, t: c.t }) };
}

// ---------- ספינת הנדנדה ----------
export const SHIP_Y = F + 10.1;
export function shipRide({ M, crowd }) {
  const A = PARK.ship, LEN = 56, c = cycle(LEN, 11), k = M.add('ship', 1, P.shipBody); let th = 0, ph = 0;
  crowd.addRiders((m) => M.get(k, m), P.SHIP_SEATS, (n) => !(c.mine && n === 1), { full: 0.75 });
  return { id: 'ship', name: 'ספינת הסערה', what: 'ספינת הנדנדה', price: 15, near: 320, hint: 'עד 62 מעלות לכל צד', ...base(c), far: 17,
    zone: { x0: A.x + 1.6, x1: A.x + 6, z0: A.z - 3, z1: A.z + 3 }, at: { x: A.x + 3.6, z: A.z, y: F }, out: { x: A.x - 4.6, z: A.z, h: -Math.PI / 2 },
    step(dt, hold) { c.step(dt, hold); if (c.k > 0) { ph += dt * (TAU / 6.1); th = Math.sin(ph) * 1.08 * ramp(c.k, LEN, 17, 13); } else { ph = 0; th = 0; } },
    draw() { E.set(th, 0, 0); M.set(k, MM.compose(V.set(A.x, SHIP_Y, A.z), Q.setFromEuler(E), S1)); },
    eye(e) { // השורה הראשונה בחרטום, פונים אל מרכז הספינה: רואים את כולם מולנו ואת הים מעליהם
      const s = P.SHIP_SEATS[1], y = s[1] + 1.05, z = s[2] - 0.05, cs = Math.cos(th), sn = Math.sin(th); e.x = A.x; e.y = SHIP_Y + y * cs - z * sn; e.z = A.z + y * sn + z * cs; e.fx = 0; e.fy = sn * -1 - 0.1 * cs; e.fz = cs - 0.1 * sn; e.ux = 0; e.uy = cs; e.uz = sn; e.fov = 74; e.shake = 0; return e; },
    side(q) { q.x = A.x; q.y = F + 4; q.z = A.z; return q; }, info: () => ({ th, t: c.t }) };
}

// ---------- מכוניות מתנגשות: נוהגים באמת ----------
export function bumperRide({ M, crowd, ctx, call }) {
  const A = PARK.bumper, N = 8, LEN = 75, c = cycle(LEN, 14), k = M.add('bumper', N, P.bumperCar), R = 1.0, cars = [], r = crowd.rnd; let hits = 0, jolt = 0, inp = { t: 0, s: 0 }, cd = 0;
  for (let i = 0; i < N; i++) cars.push({ x: A.x + ((i % 4) - 1.5) * 5.2, z: A.z + (i < 4 ? -3.6 : 3.6), h: i < 4 ? Math.PI : 0, vx: 0, vz: 0, w: r() * 6, tgt: 0, b: 0 });
  for (let i = 0; i < N; i++) crowd.addRiders((m) => M.get(k + i, m), [[0, 0.62, 0.4]], () => !(c.mine && i === 0), { kind: i % 3 === 2 ? 'man' : 'kid', full: 1 });
  const HX = A.hx - 1.15, HZ = A.hz - 1.15;
  function sub(dt) {
    const on = c.k > 0 && c.k < LEN - 2.5;
    cars.forEach((q, i) => {
      let gas = 0, st = 0;
      if (on) {
        if (i === 0 && c.mine) { gas = inp.t; st = inp.s; }
        else { // נהג אחר: רודף אחרי מכונית אחרת, ומתרחק מהקיר
          q.w -= dt; if (q.w <= 0) { q.w = 1.5 + r() * 2.5; q.tgt = Math.floor(r() * N); if (q.tgt === i) q.tgt = (i + 1) % N; }
          const g = cars[q.tgt], wall = Math.abs(q.x - A.x) > HX - 1.4 || Math.abs(q.z - A.z) > HZ - 1.4, dx = (wall ? A.x : g.x) - q.x, dz = (wall ? A.z : g.z) - q.z; let d = Math.atan2(dx, -dz) - q.h; d = Math.atan2(Math.sin(d), Math.cos(d)); st = clamp(d * 1.8, -1, 1); gas = 0.8;
        }
      }
      q.h += st * 2.3 * dt * (gas < 0 ? -1 : 1); const fx = Math.sin(q.h), fz = -Math.cos(q.h), v = q.vx * fx + q.vz * fz, sx = q.vx - fx * v, sz = q.vz - fz * v;
      const nv = v + (gas * 7.5 - v * 1.7) * dt, gr = Math.exp(-3.4 * dt); q.vx = fx * nv + sx * gr; q.vz = fz * nv + sz * gr; if (!on) { q.vx *= Math.exp(-2.5 * dt); q.vz *= Math.exp(-2.5 * dt); } q.b *= Math.exp(-5 * dt);
      q.x += q.vx * dt; q.z += q.vz * dt;
      for (const [p, v2, h, o] of [['x', 'vx', HX, A.x], ['z', 'vz', HZ, A.z]]) { const e = q[p] - o; if (Math.abs(e) > h) { q[p] = o + Math.sign(e) * h; if (q[v2] * e > 0) { if (Math.abs(q[v2]) > 1.2) bang(q, i, Math.abs(q[v2])); q[v2] *= -0.7; } } }
    });
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = cars[i], b = cars[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3; if (d >= 2 * R) continue; const nx = dx / d, nz = dz / d, o = (2 * R - d) / 2; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel < 0) { const J = -rel * 0.95 + 0.6; a.vx -= nx * J; a.vz -= nz * J; b.vx += nx * J; b.vz += nz * J; if (-rel > 0.8) { bang(a, i, -rel); bang(b, j, -rel); if (c.mine && i === 0) hits++; } } }
  }
  function bang(q, i, v) { q.b = Math.min(0.12, v * 0.03); if (i === 0 && c.mine) jolt = Math.min(1, v / 5); if (cd <= 0 && (c.mine || Math.random() < 0.3)) { cd = 0.18; call('audio', 'play', 'clank', { volume: clamp(v / 6, 0.15, 0.7), pos: { x: q.x, y: F + 0.5, z: q.z } }); } }
  void ctx;
  return { id: 'bumper', name: 'מכוניות מתנגשות', what: 'המכוניות המתנגשות', price: 15, near: 260, hint: 'W / S — נוסעים, A / D — הגה', keys: 'W S — גז ורוורס · A D — הגה · C — מבט מבחוץ', ...base(c), far: 14,
    zone: { x0: A.x + 5, x1: A.x + 12.4, z0: A.z + A.hz + 0.3, z1: A.z + A.hz + 3.4 }, at: { x: A.x + 9, z: A.z + A.hz + 1.7, y: F }, out: { x: A.x - 9, z: A.z + A.hz + 1.8, h: Math.PI },
    drive(i2, dt) { const g = (i2.down('up') ? 1 : 0) - (i2.down('down') ? 1 : 0), s = (i2.down('right') ? 1 : 0) - (i2.down('left') ? 1 : 0); inp.t += clamp(g - inp.t, -5 * dt, 5 * dt); inp.s += clamp(s - inp.s, -6 * dt, 6 * dt); },
    step(dt, hold) { c.step(dt, hold); cd -= dt; jolt *= Math.exp(-6 * dt); if (c.t === 0 || (c.k > 0 && c.k <= dt * 1.5)) hits = 0; const n = Math.max(1, Math.ceil(dt / 0.02)); for (let i = 0; i < n; i++) sub(dt / n); },
    draw() { cars.forEach((q, i) => { M.stand(k + i, q.x, F + 0.06 + q.b, q.z, q.h); }); },
    eye(e) { const q = cars[0], fx = Math.sin(q.h), fz = -Math.cos(q.h); e.x = q.x - fx * 0.45; e.y = F + 1.62 + jolt * 0.06; e.z = q.z - fz * 0.45; e.fx = fx; e.fy = -0.13 - jolt * 0.1; e.fz = fz; e.ux = 0; e.uy = 1; e.uz = 0; e.fov = 76; e.shake = jolt * 0.02; return e; },
    side(q) { q.x = cars[0].x; q.y = F + 1; q.z = cars[0].z; return q; }, info: () => ({ hits, t: c.t, cars: cars.map((q) => [q.x, q.z, q.vx, q.vz]) }), cars, doneText: () => `ירדת! ${hits} התנגשויות` };
}

// ---------- מגלשת המים ----------
export function flumeRide({ M, crowd, call }) {
  const T = flumeTrack(), N = 4, STOP = 8, k = M.add('flume', N, P.flumeBoat), kS = M.add('splash', 4, P.splashFan), p = {}, q = {}, boats = [], wet = { t: 9, x: 0, z: 0 }; let mine = false, fin = false, lap = 0, hold = false;
  let splashS = 0; for (let i = 1; i < T.N; i++) if (T.tag[i] === 'basin' && T.tag[i - 1] !== 'basin') splashS = i * T.ds;
  // 4 סירות במרחק זמן שווה; הסירה שבתחנה (0 — של השחקן) עוצרת ב-STOP
  for (let i = 0; i < N; i++) { const t = T.T[Math.floor(STOP / T.ds)] + (i * T.T[T.N]) / N; let j = 0; while (j < T.N && T.T[j] < t % T.T[T.N]) j++; boats.push({ s: j * T.ds, wait: i ? 0 : 5, v: 0 }); }
  let me = -1; const at = (b) => Math.abs(b.s - STOP) < 0.35 && b.wait > 0, gap = (a, b) => ((b.s - a.s) % T.L + T.L) % T.L;
  for (let i = 0; i < N; i++) crowd.addRiders((m) => M.get(k + i, m), P.FLUME_SEATS.slice(1), () => me !== i || !mine, { full: 0.9 }), crowd.addRiders((m) => M.get(k + i, m), P.FLUME_SEATS.slice(0, 1), () => me !== i, { kind: 'kid', full: 0.8 });
  return { id: 'flume', name: 'מפל הטיילת', what: 'מגלשת המים', price: 20, near: 300, rush: 2, hint: 'מגלשת מים בסירה · נרטבים!', track: T, splashS, far: 13,
    zone: { x0: 817, x1: 828, z0: 1457.4, z1: 1460.4 }, at: { x: 822, z: 1458.6, y: F + 0.35 }, out: { x: 811.5, z: 1458.6, h: -Math.PI / 2, y: F + 0.35 },
    step(dt, h) {
      hold = h; wet.t += dt;
      for (let i = 0; i < N; i++) { const b = boats[i]; trackAt(T, b.s, p); let near = 1e9; for (let j = 0; j < N; j++) if (j !== i) near = Math.min(near, gap(b, boats[j]));
        if (at(b)) { b.wait -= dt; if (b.wait <= 0.1 && ((hold && !mine) || (mine && me === i && !b.go))) b.wait = 0.2; if (b.wait > 0) continue; b.go = false; b.s = STOP + 0.4; }
        let v = p.v; const pre = ((STOP - b.s) % T.L + T.L) % T.L; if (near < 4.4) v = 0; else if (near < 7) v = Math.min(v, 0.6); if (pre < 3) v = Math.min(v, 0.35 + pre * 0.4); b.v += clamp(v - b.v, -9 * dt, 9 * dt); const s0 = b.s, ds = b.v * dt; b.s += ds;
        if (pre > 0 && pre <= ds + 0.02) { b.s = STOP; b.wait = 4.5; b.v = 0; if (mine && me === i) { fin = true; } }
        if (s0 < splashS + 0.5 && b.s >= splashS + 0.5) { trackAt(T, b.s + 1.4, q); wet.t = 0; wet.x = q.x; wet.z = q.z; wet.mine = mine && me === i; call('audio', 'play', 'plop', { volume: 0.8, pos: { x: q.x, y: F + 1, z: q.z } }); }
        if (b.s >= T.L) b.s -= T.L; if (mine && me === i) lap += ds; }
    },
    draw(night, t) { boats.forEach((b, i) => { trackAt(T, b.s, p); p.y += Math.sin(t * 2 + i) * 0.02; M.frame(k + i, p, 0.05); });
      for (let i = 0; i < 4; i++) { const u = wet.t - i * 0.07; if (u < 0 || u > 1.15) { M.hide(kS + i); continue; } const h = Math.sin(Math.min(1, u / 1.15) * Math.PI), w = 1.2 + u * 3.4; MM.makeScale(w, h * (4.6 - i * 0.7), w); MM.setPosition(wet.x + (i % 2 ? 0.7 : -0.7), F + 0.7, wet.z + (i - 1.5) * 0.4); M.set(kS + i, MM); } },
    ready: () => boats.some(at), wait: () => { let w = 99; for (const b of boats) { const c = T.T[Math.floor(b.s / T.ds) % T.N], e = T.T[Math.floor(STOP / T.ds)]; w = Math.min(w, (e - c + T.T[T.N]) % T.T[T.N]); } return w + 1; },
    begin() { me = boats.findIndex(at); if (me < 0) me = 0; mine = true; fin = false; lap = 0; }, go() { boats[me].go = true; boats[me].wait = 0.05; }, done: () => fin, end() { mine = false; fin = false; me = -1; },
    eye(e) { const b = boats[Math.max(0, me)]; trackAt(T, b.s - 0.4, p); trackAt(T, b.s + 2.5, q); e.x = p.x + p.ux * 1.42; e.y = p.y + p.uy * 1.42; e.z = p.z + p.uz * 1.42; e.fx = (p.tx + q.tx) / 2; e.fy = (p.ty + q.ty) / 2 - 0.12; e.fz = (p.tz + q.tz) / 2; e.ux = p.ux; e.uy = p.uy; e.uz = p.uz; e.fov = 72 + clamp(b.v - 4, 0, 8); e.shake = wet.mine && wet.t < 0.6 ? 0.02 : 0; return e; },
    side(o) { trackAt(T, boats[Math.max(0, me)].s, p); o.x = p.x; o.y = p.y; o.z = p.z; return o; }, info: () => ({ me, lap, wet: wet.t, boats: boats.map((b) => +b.s.toFixed(1)) }), wetNow: () => wet.mine && wet.t < 1, jump(s) { boats[Math.max(0, me)].s = s; }, doneText: () => 'נרטבת עד הכובע!' };
}

// ---------- הרכבת הקטנה ----------
export function trainRide({ M, crowd, call }) {
  const T = trainTrack(), N = 5, GAP = 3.15, k = M.add('train', N, P.trainCar), p = {}, q = {}; let STOP = 0, best = 1e9; for (let i = 0; i < T.N; i++) { const d = Math.hypot(T.x[i] - TRAIN.stop.x, T.z[i] - (TRAIN.stop.z - 5)); if (d < best) { best = d; STOP = i * T.ds; } }
  let s = STOP, v = 0, dwell = 12, gone = 0, mine = false, fin = false, bell = 0; const at = () => gone === 0;
  for (let i = 1; i < N; i++) crowd.addRiders((m) => M.get(k + i, m), P.TRAIN_SEATS, (n) => !(mine && i === 1 && n < 2), { full: 0.6 });
  crowd.addRiders((m) => M.get(k, m), [[0, 0.72, 1.0]], () => true, { kind: 'man' });
  return { id: 'train', name: 'רכבת הפארק', what: 'הרכבת הקטנה', price: 10, near: 300, rush: 3, hint: 'סיבוב סביב כל המתקנים', track: T, far: 14,
    zone: { x0: TRAIN.stop.x - 3.6, x1: TRAIN.stop.x - 1.05, z0: TRAIN.stop.z - 6.6, z1: TRAIN.stop.z + 2.6 }, at: { x: TRAIN.stop.x - 2, z: TRAIN.stop.z - 1.5, y: F + 0.24 }, out: { x: TRAIN.stop.x + 2, z: TRAIN.stop.z - 2, h: Math.PI / 2 },
    step(dt, hold, who) {
      bell -= dt; if (at()) { v = 0; dwell -= dt; if (dwell <= 0 && !hold && !mine) gone = 0.01; return; }
      let want = T.v[0]; const left = T.L - gone; if (left < 8) want = Math.min(want, 0.3 + left * 0.55); trackAt(T, s + 1.4, p); // מישהו על הפסים לפני הקטר (לא על הרציף שלידם) — מצפצפים ועוצרים
      const dx = who ? who.x - p.x : 99, dz = who ? who.z - p.z : 99, ahead = dx * p.tx + dz * p.tz;
      if (who && who.on && Math.abs(dx * p.rx + dz * p.rz) < 1.05 && ahead > -0.6 && ahead < 3.4 && gone > 0.5) { want = 0; if (bell <= 0) { bell = 1.4; call('audio', 'play', 'ding', { volume: 0.5, pos: { x: p.x, y: F + 1, z: p.z } }); } }
      v += clamp(want - v, -6 * dt, 1.4 * dt); const ds = v * dt; s = (s + ds) % T.L; gone += ds; if (gone >= T.L - 0.05) { gone = 0; s = STOP; dwell = 16; if (mine) fin = true; }
    },
    draw() { for (let i = 0; i < N; i++) { trackAt(T, s - i * GAP + (i ? -0.25 : 0), p); M.frame(k + i, p, 0.1); } },
    ready: at, wait: () => (at() ? 0 : (T.L - gone) / T.v[0] + 1), begin() { mine = true; fin = false; }, go() { gone = 0.01; dwell = 0; }, done: () => fin, end() { mine = false; fin = false; },
    eye(e) { trackAt(T, s - GAP - 0.25 + 0.25, p); trackAt(T, s + 1, q); e.x = p.x - p.rx * 0.1; e.y = p.y + 1.62; e.z = p.z - p.rz * 0.1; e.fx = p.tx * 0.6 + q.tx * 0.4 + p.rx * -0.25; e.fy = -0.06; e.fz = p.tz * 0.6 + q.tz * 0.4 + p.rz * -0.25; e.ux = 0; e.uy = 1; e.uz = 0; e.fov = 70; e.shake = 0.002; return e; },
    side(o) { trackAt(T, s - 5, p); o.x = p.x; o.y = p.y + 1; o.z = p.z; return o; }, info: () => ({ s, gone, dwell, v }), jump(d) { s = (STOP + d) % T.L; gone = d; }, head: () => trackAt(T, s, {}) };
}

// ---------- מתקנים שקונים ----------
export function chairsRide({ M, crowd, owned }) {
  const A = PARK.chairs, LEN = 58, c = cycle(LEN, 12), kB = M.add('chairsbase', 1, P.chairsBase), kT = M.add('chairstop', 1, P.chairsTop), kC = M.add('chair', P.CHAIRS, P.chair), H = 7.9; let a = 0, w = 0;
  const on = () => owned('chairs'), lift = () => H + 1.6 * smooth(w / 1.05), out = () => Math.atan((w * w * (4.9 + P.CHAIR_LEN * Math.sin(Math.min(0.9, w * 0.75)))) / 9.81);
  const place = (i) => { const q = (i / P.CHAIRS) * TAU + a, o = out(); E.set(0, -q, 0); return { q, o }; };
  for (let i = 0; i < P.CHAIRS; i++) crowd.addRiders((m) => M.get(kC + i, m), [[0, -P.CHAIR_LEN + 0.1, 0]], () => on() && !(c.mine && i === 0), { kind: i % 3 ? 'kid' : 'bochur', full: 0.8 });
  const B = new THREE.Vector3(), T1 = new THREE.Vector3(), U1 = new THREE.Vector3();
  const frame = (i) => { const { q, o } = place(i); B.set(Math.cos(q), 0, Math.sin(q)); T1.set(-Math.sin(q), 0, Math.cos(q)); U1.set(-B.x * Math.sin(o), Math.cos(o), -B.z * Math.sin(o)); return { x: A.x + B.x * 4.9, y: F + lift() - 0.4, z: A.z + B.z * 4.9 }; }; // T1 — כיוון התנועה, U1 — למעלה
  const f = { rx: 0 };
  return { id: 'chairs', name: 'כיסאות מעופפים', what: 'הכיסאות המעופפים', price: 20, near: 300, buyable: 1, on, hint: 'עפים מעל הפארק', ...base(c), far: 18,
    zone: { x0: A.x - 3, x1: A.x + 3, z0: A.z + 6.4, z1: A.z + 10.2 }, at: { x: A.x, z: A.z + 8.6, y: F }, out: { x: A.x + 3, z: A.z - 9.4, h: 0 },
    step(dt, hold) { c.step(dt, hold); w = c.k > 0 ? 1.12 * ramp(c.k, LEN, 14, 13) : 0; a = (a + w * dt) % (TAU * 100); },
    draw() { if (!on()) { for (let i = 0; i < P.CHAIRS + 2; i++) M.hide(i < 2 ? (i ? kT : kB) : kC + i - 2); return; } M.stand(kB, A.x, F, A.z, 0); M.stand(kT, A.x, F + lift(), A.z, a); for (let i = 0; i < P.CHAIRS; i++) { const o = frame(i); f.tx = T1.x; f.ty = 0; f.tz = T1.z; f.ux = U1.x; f.uy = U1.y; f.uz = U1.z; f.rx = f.ty * f.uz - f.tz * f.uy; f.ry = f.tz * f.ux - f.tx * f.uz; f.rz = f.tx * f.uy - f.ty * f.ux; f.x = o.x; f.y = o.y; f.z = o.z; M.frame(kC + i, f); } },
    eye(e) { const o = frame(0), d = -P.CHAIR_LEN + 0.95; e.x = o.x + U1.x * d; e.y = o.y + U1.y * d; e.z = o.z + U1.z * d; e.fx = T1.x + B.x * 0.35; e.fy = -0.16; e.fz = T1.z + B.z * 0.35; e.ux = U1.x * 0.45; e.uy = U1.y * 0.45 + 0.55; e.uz = U1.z * 0.45; e.fov = 74; e.shake = 0; return e; }, // הראש מתיישר חצי דרך
    side(o) { o.x = A.x; o.y = F + 5; o.z = A.z; return o; }, info: () => ({ a, w, t: c.t }) };
}
export function towerRide({ M, crowd, owned, call }) {
  const A = PARK.tower, TOP = P.TOWER_H - 4.5, LEN = 47, c = cycle(LEN, 12), kM = M.add('towermast', 1, P.towerMast), kR = M.add('towerring', 1, P.towerRing); let y = 0.6, vy = 0, drop = false; const on = () => owned('tower');
  // גובה לפי הזמן: עלייה 14 שנ' → המתנה 3 → נפילה (עד 26 מ"ש, בלם מגנטי) → עלייה לחצי → נפילה → ירידה
  const fall = (t, h0, h1) => { const g = 9.6, d = h0 - h1, tb = Math.sqrt((2 * d * 0.62) / g), vb = g * tb, tb2 = (2 * d * 0.38) / vb; if (t < tb) return h0 - (g * t * t) / 2; const u = Math.min(t - tb, tb2); return h0 - d * 0.62 - vb * u + (vb / tb2 / 2) * u * u; };
  const at = (t) => { if (t <= 0) return 0.6; if (t < 14) return 0.6 + (TOP - 0.6) * smooth(t / 14) ** 0.9; if (t < 17) return TOP; if (t < 23) return Math.max(5, fall(t - 17, TOP, 5)); if (t < 30) return 5 + (TOP * 0.72 - 5) * smooth((t - 23) / 7); if (t < 31.2) return TOP * 0.72; if (t < 37) return Math.max(4, fall(t - 31.2, TOP * 0.72, 4)); return 4 + (0.6 - 4) * smooth((t - 37) / 8); };
  const seats = []; for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; seats.push(a); }
  seats.forEach((a, i) => { const m2 = new THREE.Matrix4(); crowd.addRiders((m) => { M.get(kR, m); m.multiply(m2.makeRotationY(-a - Math.PI / 2).setPosition(Math.cos(a) * 2.02, 0.44, Math.sin(a) * 2.02)); }, [[0, 0, 0]], () => on() && !(c.mine && i === 5), { full: 0.8, kind: i % 2 ? 'bochur' : 'man' }); });
  return { id: 'tower', name: 'מגדל הנפילה', what: 'מגדל הנפילה', price: 25, near: 520, rush: 2.5, buyable: 1, on, hint: '38 מטר למעלה, ואז נופלים', ...base(c), far: 22,
    zone: { x0: A.x - 3, x1: A.x + 3, z0: A.z + 3.9, z1: A.z + 7.6 }, at: { x: A.x, z: A.z + 5.8, y: F }, out: { x: A.x + 5.6, z: A.z - 1, h: Math.PI / 2 },
    step(dt, hold) { c.step(dt, hold); const n = at(c.k); vy = (n - y) / Math.max(dt, 1e-3); y = n; const d = vy < -8; if (d && !drop) call('audio', 'play', 'whoosh', { volume: 0.7, pos: { x: A.x, y: F + 10, z: A.z } }); drop = d; },
    draw() { if (!on()) { M.hide(kM); M.hide(kR); return; } M.stand(kM, A.x, F, A.z); M.stand(kR, A.x, F + y, A.z); },
    eye(e) { const a = seats[5]; e.x = A.x + Math.cos(a) * 2.25; e.y = F + y + 1.35; e.z = A.z + Math.sin(a) * 2.25; e.fx = Math.cos(a); e.fy = -0.22; e.fz = Math.sin(a); e.ux = 0; e.uy = 1; e.uz = 0; e.fov = 74 + clamp(-vy, 0, 24) * 0.4; e.shake = clamp(-vy, 0, 26) * 0.0008; return e; },
    side(o) { o.x = A.x; o.y = F + y; o.z = A.z; return o; }, info: () => ({ y, vy, t: c.t }) };
}

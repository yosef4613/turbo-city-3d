// המתקנים (r8-park): איך כל אחד זז, ומה רואים מתוכו. כל מתקן — אובייקט אחד: step(dt), draw(M), ready(), begin(), eye(out), done().
// הזמן של המתקנים מתקדם רק כשהשחקן קרוב (index.js). eye ממלא { x,y,z, fx,fy,fz (לאן מביטים), ux,uy,uz (למעלה), fov }.
import * as THREE from 'three';
import { F, PARK, coasterTrack } from './plan.js';
import { trackAt } from './track.js';
import { coasterCar, COASTER_SEATS, C, PL, LIT, BULB } from './parts.js';
import { K } from '../materials.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const N = 2 * Math.PI;

// ---------- רכבת ההרים ----------
export function coasterRide({ M, crowd, call }) {
  const T = coasterTrack(), CARS = 5, GAP = 2.72, STOP = 21.5, k0 = M.add('coaster', CARS, coasterCar), p = {}, q = {}, S = { s: STOP, v: 0, dwell: 14, hold: false, gone: 0 };
  const run = () => S.s < STOP - 0.01 || S.gone > 0;
  let mine = false, fin = false, stuck = false, snd = 0;
  const R = {
    id: 'coaster', name: 'סופת הים', what: 'רכבת ההרים', price: 25, near: 450, rush: 2.5, track: T, cars: CARS,
    at: { x: PARK.station.x1 - 6.6, z: PARK.station.z + 2.6, y: F + 1.05, r: 3.2 }, zone: { x0: PARK.station.x0, x1: PARK.station.x1, z0: PARK.station.z + 0.9, z1: PARK.station.z + 8.6 },
    out: { x: PARK.station.x1 - 9, z: PARK.station.z - 2.4, h: Math.PI / 2, y: F + 1.05 }, hint: '37 מטר, לולאה וסליל מעל הים',
    draw() { for (let i = 0; i < CARS; i++) { trackAt(T, S.s - i * GAP, p); M.frame(k0 + i, p, 0.02); } },
    /** תקלה בסיפור: הרכבת עומדת באמצע העלייה עד שמתקנים */
    stall(on) { stuck = on; if (on) { S.s = 92; S.gone = 92 - STOP; S.v = 0; } }, stuck: () => stuck,
    step(dt, hold) {
      if (stuck) return;
      if (!run()) { S.v = 0; if (S.dwell > 0) S.dwell -= dt; if (S.dwell <= 0 && !hold && !mine) R.leave(); return; }
      trackAt(T, S.s - GAP * 2, p); let v = p.v; const left = STOP - S.s;
      if (S.gone > 0 && S.gone < 6) v = Math.min(v, 0.5 + S.gone * 0.8);
      if (S.gone > 40 && left > 0 && left < 9) v = Math.min(v, Math.max(0.25, Math.sqrt(2 * 0.75 * left)));
      S.v += clamp(v - S.v, -14 * dt, 12 * dt); if (Math.abs(v - S.v) > 3) S.v = v; const ds = S.v * dt; S.gone += ds; S.s += ds;
      if (mine && (snd -= dt) <= 0) { const up = p.tag === 'lift'; if (up || S.v > 15) call('audio', 'play', up ? 'clockTick' : 'whoosh', { volume: up ? 0.5 : clamp(S.v / 40, 0.2, 0.6) }); snd = up ? 0.42 : 1.5; } // נקישות השרשרת, ואחר כך הרוח
      if (S.s >= T.L) S.s -= T.L;
      if (S.gone > T.L - 12 && S.s >= STOP - 0.03 && S.s < STOP + 6) { S.s = STOP; S.gone = 0; S.v = 0; S.dwell = 22; if (mine) fin = true; }
    },
    leave() { S.gone = 0.01; S.dwell = 0; },
    ready: () => !run(), wait: () => { if (!run()) return 0; const c = T.T[Math.floor(S.s / T.ds) % T.N], e = T.T[Math.floor(STOP / T.ds)]; return ((e - c + T.T[T.N]) % T.T[T.N]) + 1; },
    begin() { mine = true; fin = false; }, go() { R.leave(); }, done: () => fin, end() { mine = false; fin = false; S.dwell = 14; },
    eye(o) { // המושב הקדמי: העין 1.32 מ' מעל המסילה, מביטים קצת קדימה לתוך הפנייה
      trackAt(T, S.s + 0.05, p); trackAt(T, S.s + 4.5, q); const e = 1.56, b = 0.5; o.x = p.x + p.ux * e - p.tx * -b - p.tx * 0.1; o.y = p.y + p.uy * e + p.ty * b; o.z = p.z + p.uz * e + p.tz * b;
      o.fx = p.tx * 0.45 + q.tx * 0.55 - p.ux * 0.07; o.fy = p.ty * 0.45 + q.ty * 0.55 - p.uy * 0.07; o.fz = p.tz * 0.45 + q.tz * 0.55 - p.uz * 0.07; o.ux = p.ux; o.uy = p.uy; o.uz = p.uz; o.fov = 72 + clamp(S.v - 10, 0, 14) * 0.7; o.shake = clamp(S.v - 9, 0, 16) * 0.0011; return o;
    },
    side(o) { trackAt(T, S.s - 5, p); o.x = p.x; o.y = p.y; o.z = p.z; return o; },
    info: () => ({ s: S.s, v: S.v, gone: S.gone, dwell: S.dwell, run: run(), h: p.y }), speed: () => S.v,
    jump(s) { S.s = s % T.L; S.gone = Math.max(1, s - STOP); trackAt(T, S.s, p); S.v = p.v; },
  };
  for (let i = 0; i < CARS; i++) crowd.addRiders((m) => M.get(k0 + i, m), COASTER_SEATS, (n) => !(mine && i === 0 && n < 2), { full: i ? 0.9 : 1 });
  return R;
}

// ---------- הגלגל הענק: החישוק והתאים — skytower/extras.js; כאן הקצב, התא של השחקן והפנים שלו ----------
export function wheelRide({ M, wheel }) {
  const W = PARK.wheel, NC = 24, k0 = M.add('wheelcab', 1, (g) => {
    // פנים התא: רצפה, שני ספסלים, מסגרות החלון (פינות בלבד — בלי קורה באמצע) ותקרה עם נורה
    const y = -3.02; g.box(0, y, 0, 2.3, 2.4, 0.06, 0, C.woodL, PL); g.box(0, -0.62, 0, 2.36, 2.46, 0.06, 0, C.red, PL, { bottom: true }); g.quadAuto([-1.15, -0.64, -1.2], [1.15, -0.64, -1.2], [1.15, -0.64, 1.2], [-1.15, -0.64, 1.2], C.cream, LIT);
    for (const x of [-1.14, 1.14]) for (const z of [-1.19, 1.19]) g.box(x, y, z, 0.09, 0.09, 2.4, 0, C.white, LIT);
    for (const z of [-1.2, 1.2]) { g.quadAuto([-1.15, y, z], [1.15, y, z], [1.15, y + 0.82, z], [-1.15, y + 0.82, z], C.teal, LIT); g.quadAuto([1.15, y, z], [-1.15, y, z], [-1.15, y + 0.82, z], [1.15, y + 0.82, z], C.cream, LIT); g.box(0, y + 0.82, z, 2.3, 0.1, 0.07, 0, C.woodL, PL); }
    for (const x of [-1.15, 1.15]) { g.quadAuto([x, y, -1.2], [x, y, 1.2], [x, y + 0.82, 1.2], [x, y + 0.82, -1.2], C.cream, LIT); g.quadAuto([x, y, 1.2], [x, y, -1.2], [x, y + 0.82, -1.2], [x, y + 0.82, 1.2], C.teal, LIT); g.box(x, y + 0.82, 0, 0.1, 2.4, 0.07, 0, C.woodL, PL); }
    for (const x of [-0.8, 0.8]) g.box(x, y + 0.06, 0, 0.5, 2.1, 0.42, 0, C.wood, PL); g.box(0, -0.76, 0, 0.3, 0.3, 0.1, 0, BULB[0], [K.GLOW, 0, 3, 0], { bottom: true });
  });
  const S = { cab: -1, from: 0, th: 0 }, pos = new THREE.Vector3(), ca = Math.cos(W.ang), sa = Math.sin(W.ang);
  const y0 = () => wheel.y; // גובה הרכזת
  const angle = (k) => (k / NC) * N - wheel.th;
  const cabin = (k, o) => { const a = angle(k), v = Math.cos(a) * W.r; return o.set(W.x - v * sa, y0() + Math.sin(a) * W.r, W.z + v * ca); };
  const off = (k) => { let d = angle(k) + Math.PI / 2; return Math.atan2(Math.sin(d), Math.cos(d)); }; // כמה רחוק מהתחתית
  const lowest = () => { let b = 0, e = 9; for (let k = 0; k < NC; k++) { const d = Math.abs(off(k)); if (d < e) { e = d; b = k; } } return [b, e]; };
  const SLOW = N / 300;
  const R = {
    id: 'wheel', name: 'גלגל הטיילת', what: 'הגלגל הענק', price: 20, near: 500, rush: 1, hint: '70 מטר מעל החוף · סיבוב של דקה וחצי',
    at: { x: W.x + 3, z: W.z, y: F + 2.75, r: 2.6 }, zone: { x0: W.x + 1.5, x1: W.x + 4.6, z0: W.z - 2.8, z1: W.z + 8 }, out: { x: W.x - 3, z: W.z - 1, h: 0, y: F + 2.75 },
    step(dt) { let rate = SLOW; if (S.cab >= 0) { const d = Math.abs(off(S.cab)); rate = (N / 82) * (S.fast ? 2.4 : 1) * clamp(0.16 + d * 1.6, 0.16, 1); } wheel.th = (wheel.th + rate * dt) % (N * 1000); if (S.cab >= 0) S.th += rate * dt; },
    draw() { if (S.cab < 0) { M.hide(k0); return; } cabin(S.cab, pos); M.stand(k0, pos.x, pos.y, pos.z, W.ang); },
    ready: () => lowest()[1] < 0.075, wait: () => 3,
    /** בסיפור: כבר ראינו מה שחיפשנו — יורדים מהר יותר */ hurry() { S.fast = true; },
    begin() { S.cab = lowest()[0]; S.th = 0; S.fast = false; wheel.hide = S.cab; }, done: () => S.th >= N - 0.03, end() { S.cab = -1; wheel.hide = -1; },
    eye(o) { cabin(S.cab, pos); o.x = pos.x + 0.55; o.y = pos.y - 1.48; o.z = pos.z; o.fx = -1; o.fy = -0.1 - 0.12 * Math.max(0, Math.sin(angle(S.cab))); o.fz = 0.12; o.ux = 0; o.uy = 1; o.uz = 0; o.fov = 64; o.shake = 0; return o; },
    side(o) { cabin(S.cab, pos); o.x = pos.x; o.y = pos.y; o.z = pos.z; return o; },
    info: () => ({ cab: S.cab, turned: S.th / N, th: wheel.th, y: S.cab >= 0 ? cabin(S.cab, pos).y : null }), speed: () => 1,
    jump(f) { const d = f * N - S.th; wheel.th += d; S.th += d; },
  };
  return R;
}

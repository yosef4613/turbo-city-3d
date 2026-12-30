// סימולטור קטן לבדיקות הפיזיקה ב-Node (בלי דפדפן, בלי ציור): רכב אחד על קרקע שטוחה, אותו קוד של physics.js.
// משמש את tests/vehicles/handling.mjs (יעדים מספריים לתחושת הנהיגה) ואת המדידות "לפני/אחרי".
// TC3D_PHYSICS=<קובץ> — להשוואה "לפני/אחרי" מול גרסה אחרת של physics.js (חייב לשבת בתוך המאגר, כדי ש-three יימצא)
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkInfo, TYPES } from '../../src/systems/vehicles/specs.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PH = await import(pathToFileURL(path.resolve(ROOT, process.env.TC3D_PHYSICS || 'src/systems/vehicles/physics.js')).href);
const { derive, initDyn, stepFull, stepSimple, headingOfQ } = PH;

export const DT = 1 / 60;
export const KMH = 3.6;

// קרקע: שטוחה (y=0, אספלט). אפשרויות:
//   ramp:{z0,z1,h} — רמפה לקפיצה: עלייה לאורך ‎-z (צפונה) ואחריה ירידה חדה
//   incline:k — כל הקרקע משופעת: גובה = k·(‎-z) (עולה צפונה, k=0.08 → 8%)
//   bridge:{z0,z1,h,w} — גשר מעל ערוץ (הקרקע מתחתיו ב-0): סיפון שעולה מ-0.1 ל-h ברמפות חלקות (כמו city/bridges) — דרך deck()
export const smooth = (x) => (x >= 1 ? 1 : x <= 0 ? 0 : x * x * (3 - 2 * x));
export function deckY(b, z) { const t = (b.z0 - z) / (b.z0 - b.z1); return 0.1 + b.h * smooth(t / 0.3) * smooth((1 - t) / 0.3); }
export function flatGround(opt = {}) {
  const res = { nx: 0, ny: 1, nz: 0, mu: opt.mu || 1, surf: 'asphalt', bridge: null, water: null, fakeFloor: false };
  const rp = opt.ramp, k = opt.incline || 0, br = opt.bridge;
  const onBr = (x, z) => br && z <= br.z0 && z >= br.z1 && Math.abs(x - (br.x || 0)) < (br.w || 5);
  const height = (x, z) => {
    if (k) return -k * z;
    if (!rp) return 0;
    // הרמפה: מ-z0 (גובה 0) עד z1 (גובה h), עולה צפונה (z יורד); אחריה קרקע בגובה 0
    if (z <= rp.z0 && z >= rp.z1 && Math.abs(x - (rp.x || 0)) < 6) return rp.h * (rp.z0 - z) / (rp.z0 - rp.z1);
    return 0;
  };
  return {
    height,
    info(x, z) {
      const o = { ...res };
      if (k) { const l = Math.hypot(1, k); o.nx = 0; o.ny = 1 / l; o.nz = k / l; }
      if (rp && z <= rp.z0 && z >= rp.z1 && Math.abs(x - (rp.x || 0)) < 6) {
        const s = rp.h / (rp.z0 - rp.z1), l = Math.hypot(1, s);
        o.nx = 0; o.ny = 1 / l; o.nz = s / l;
      }
      if (onBr(x, z)) o.bridge = deckY(br, z);
      return o;
    },
    deck: (x, z) => (onBr(x, z) ? deckY(br, z) : null),
    water: () => null,
    setCurrent() {},
  };
}
// נטיית הרכב (pitch, ברדיאנים; חיובי = האף למעלה)
export const pitchOf = (v) => { const fy = 2 * (v.q.y * v.q.z - v.q.w * v.q.x); return Math.asin(Math.max(-1, Math.min(1, -fy))); };

export function makeEnv(ground = flatGround()) {
  const events = [];
  return {
    t: 0, ground, events,
    emit: (type, payload) => events.push({ type, payload }),
    hit: () => {},
    damage: () => {},
  };
}

let nid = 1;
export function makeCar(type, pose = { x: 0, z: 0, heading: 0 }, opt = {}) {
  const info = mkInfo(type);
  const v = { id: nid++, info, ph: derive(info, opt.upg || {}), controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0 }, driver: opt.driver || 'player', upg: {} };
  v.env = opt.env || makeEnv(opt.ground);
  initDyn(v, pose, v.env.ground);
  v.heading = pose.heading || 0;
  return v;
}

// השחקן "לוחץ על מקשים" (keys: 1 — מודל ההגה של המקלדת); נהג מחשב — בלי
export function set(v, c) { Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0, keys: v.driver === 'player' ? 1 : 0 }, c); }
export function step(v, n = 1, simple = false) {
  for (let i = 0; i < n; i++) {
    if (simple) stepSimple(v, DT, v.env); else { stepFull(v, DT, v.env); v.heading = headingOfQ(v.q); }
    v.env.t += DT;
  }
}
export const kmh = (v) => Math.abs(v.speed) * KMH;
export const upY = (v) => 1 - 2 * (v.q.x * v.q.x + v.q.z * v.q.z);
export const LAND = TYPES.filter((t) => mkInfo(t).kind !== 'boat' && mkInfo(t).form !== 'tractor'); // טרקטור (32 קמ"ש) — הבדיקה שלו: tests/farm/tractor.mjs
export const BOAT = TYPES.filter((t) => mkInfo(t).kind === 'boat');

// עד מהירות (גז מלא, ישר) — מחזיר צעדים או ‎-1
export function accelTo(v, target, max = 60 * 60) {
  set(v, { throttle: 1 });
  for (let i = 0; i < max; i++) { step(v); if (kmh(v) >= target) return i + 1; }
  return -1;
}
// מהירות התחלתית "נקייה": מאיצים עם ניטרו מלא כדי לא לבזבז זמן, ואז שתי שניות של שיוט
export function cruise(v, target) {
  const n = accelTo(v, target);
  return n;
}
export function stopFrom(v, kmhStart, ctl, max = 60 * 30) {
  // מתייצבים במהירות ואז מפעילים את הבקרה עד עצירה (|v|<0.3 מ"ש)
  if (accelTo(v, kmhStart) < 0) return null;
  const x0 = v.p.x, z0 = v.p.z, h0 = v.heading;
  set(v, ctl);
  let n = 0, maxBeta = 0, minUp = 1;
  for (; n < max; n++) {
    step(v);
    maxBeta = Math.max(maxBeta, Math.abs(v.beta));
    minUp = Math.min(minUp, upY(v));
    if (Math.abs(v.speed) < 0.3 && v.vel.length() < 0.5) break;
  }
  const dist = Math.hypot(v.p.x - x0, v.p.z - z0);
  // סטייה צידית מקו הנסיעה
  const fx = Math.sin(h0), fz = -Math.cos(h0);
  const lat = Math.abs((v.p.x - x0) * fz - (v.p.z - z0) * fx);
  let dh = v.heading - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  return { dist, t: n * DT, lat, yaw: Math.abs(dh) * 180 / Math.PI, maxBeta: maxBeta * 180 / Math.PI, minUp, done: n < max };
}

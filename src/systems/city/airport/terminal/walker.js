// הטרמינל מבפנים — הליכה במבט עיניים (כמו ההולך של הבית, src/systems/home/house8/walker8.js — אותם קדימה/ימינה,
// אותה החלקה לאורך קירות, אותו גובה עיניים), עם התנגשות בקירות (קטעים עם עובי) ובדלפקים/מושבים/מדפים (מלבנים),
// רשת חיפוש לפי תאים של 8 מ' (מאות מלבנים), ומסועי הליכה שמזיזים את מי שעומד עליהם.
// משותף גם לקניון (city/mall): הארגומנט הרביעי — גבולות האולם (מלבן אחד), או {bounds:[…לפי מפלס], ramps}.
// שני מפלסים (שלב 2 — צד הנחיתה): מפלס 0 (האולם, y=0) ומפלס הנחיתות (lv 1, y=LOWER_Y). לכל מכשול יש מפלס (lv, ברירת מחדל 0),
// ולכל מפלס גבולות משלו. בין המפלסים — מדרגות נעות (ramps): מלבן שבו גובה הרצפה עולה/יורד לאורך x, עם משטח ישר בכל קצה.
// נכנסים למדרגות רק מהקצה שבגובה הנוכחי (|הפרש גובה| < 0.5 מ'), וכשעומדים עליהן הן מסיעות (0.55 מ'/ש') בכיוון שלהן.
import { EYE } from '../../../home/geom.js';
import { HALL } from './plan.js';

const R = 0.28;
const CS = 8;
export const LOWER_Y = -7;   // רצפת מפלס הנחיתות (מקומי)
const MID = LOWER_Y / 2;

/** גובה הרצפה על מדרגות נעות בנקודה x (ramp: x0,x1,yA (ב-x0),yB (ב-x1),land — אורך המשטח הישר בכל קצה) */
export function rampY(r, x) {
  const a = r.x0 + r.land, b = r.x1 - r.land;
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-6, b - a)));
  return r.yA + (r.yB - r.yA) * t;
}

/**
 * createWalker(colliders {segs, boxes}, walkways, extraBlock, opts { bounds:[{x0,x1,z0,z1}…] לפי מפלס, ramps:[…] })
 * segs: [ax, az, bx, bz, halfT, lv?] · boxes: {x, z, hw, hd, lv?}
 */
export function createWalker(colliders, walkways = [], extraBlock = null, opts = {}) {
  // תאימות: הקניון (city/mall) מעביר כארגומנט הרביעי מלבן גבולות אחד {x0, x1, z0, z1}
  if (opts && Number.isFinite(opts.x0)) opts = { bounds: [opts] };
  const st = { x: 0, z: 0, y: 0, lv: 0, yaw: 0, pitch: -0.04, eyeY: EYE, speed: 0, belt: 0, seated: false, ramp: null };
  // גבולות לפי מפלס; הקניון מעביר אובייקט גבולות אחד ({x0,x1,z0,z1}) — מפלס יחיד (אחרת הוא מקבל בטעות את גבולות אולם הטרמינל)
  const bounds = opts.bounds || (Number.isFinite(opts.x0) ? [opts] : [HALL]);
  const ramps = opts.ramps || [];
  const grid = new Map();
  const cams = new Map(); // חפצים גבוהים (עמודים, צמחים, קירות דלפק) — רק המצלמה נתקלת בהם: {x, z, hw, hd, top, lv?} (top — מעל רצפת המפלס)
  const key = (i, j, lv) => (i * 4099 + j) * 2 + lv;
  const addTo = (x0, z0, x1, z1, item, lv, map = grid) => {
    for (let i = Math.floor((x0 - R) / CS); i <= Math.floor((x1 + R) / CS); i++)
      for (let j = Math.floor((z0 - R) / CS); j <= Math.floor((z1 + R) / CS); j++) { const k = key(i, j, lv); let a = map.get(k); if (!a) map.set(k, a = []); a.push(item); }
  };
  for (const s of colliders.segs) addTo(Math.min(s[0], s[2]) - s[4], Math.min(s[1], s[3]) - s[4], Math.max(s[0], s[2]) + s[4], Math.max(s[1], s[3]) + s[4], { seg: s }, s[5] || 0);
  for (const b of colliders.boxes) addTo(b.x - b.hw, b.z - b.hd, b.x + b.hw, b.z + b.hd, { box: b }, b.lv || 0);
  for (const b of colliders.cams || []) addTo(b.x - b.hw, b.z - b.hd, b.x + b.hw, b.z + b.hd, b, b.lv || 0, cams);

  const rampAt = (x, z) => { for (const r of ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r; return null; };
  const lvOfY = (y) => (y < MID ? 1 : 0);

  // חסום? (x, z) במפלס lv (ברירת מחדל — המפלס הנוכחי)
  function blockedLv(x, z, lv) {
    const bd = bounds[lv] || bounds[0];
    if (x < bd.x0 + R || x > bd.x1 - R || z < bd.z0 + 0.5 || z > bd.z1 - 0.5) return true;
    if (extraBlock && extraBlock(x, z, lv)) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS), lv));
    if (!list) return false;
    for (const it of list) {
      if (it.seg) {
        const [ax, az, bx, bz, t] = it.seg;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
        if (Math.hypot(x - ax - dx * u, z - az - dz * u) < R + t) return true;
      } else {
        const b = it.box;
        const qx = Math.max(Math.abs(x - b.x) - b.hw, 0), qz = Math.max(Math.abs(z - b.z) - b.hd, 0);
        if (qx * qx + qz * qz < R * R * 0.81) return true;
      }
    }
    return false;
  }
  // r3-interior-cam: חסימה למצלמה — רק קירות (רדיוס r), בלי דלפקים/מושבים (המצלמה עוברת מעליהם) ובלי גבולות לוגיים; במפלס lv (ברירת מחדל — הנוכחי)
  function camBlocked(x, z, r = 0.2, lv = st.lv, h = 0) {
    const bd = bounds[lv] || bounds[0];
    if (x < bd.x0 + r || x > bd.x1 - r || z < bd.z0 + r || z > bd.z1 - r) return true;
    const tall = h ? cams.get(key(Math.floor(x / CS), Math.floor(z / CS), lv)) : null; // h — גובה המצלמה מעל הרצפה
    if (tall) for (const b of tall) if (h < b.top && Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS), lv));
    if (!list) return false;
    for (const it of list) {
      if (!it.seg) continue;
      const [ax, az, bx, bz, t] = it.seg;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
      if (Math.hypot(x - ax - dx * u, z - az - dz * u) < r + t) return true;
    }
    return false;
  }
  // מעבר לנקודה: על מדרגות — רק מהקצה בגובה הנוכחי ובתוך המעקות; מחוץ להן — המכשולים של המפלס
  function canGo(nx, nz) {
    const r = rampAt(nx, nz);
    if (r) {
      if (nz < r.z0 + R || nz > r.z1 - R) return null;
      const y = rampY(r, nx);
      if (Math.abs(y - st.y) >= 0.5) return null;
      // עולים על מדרגות נעות רק בקצה שבו הן מתחילות (לא נגד הכיוון)
      if (st.ramp !== r && r.dir) { const west = Math.abs(nx - r.x0) < Math.abs(nx - r.x1); if ((r.dir > 0) !== west) return null; }
      return { r, y };
    }
    const lv = lvOfY(st.y);
    if (st.ramp && Math.abs(st.y - (lv ? LOWER_Y : 0)) > 0.3) return null; // לא יורדים מהמדרגות באמצע
    return blockedLv(nx, nz, lv) ? null : { r: null, y: lv ? LOWER_Y : 0 };
  }
  function tryMove(nx, nz) {
    const g = canGo(nx, nz);
    if (!g) return false;
    st.x = nx; st.z = nz; st.y = g.y; st.ramp = g.r; st.lv = lvOfY(g.y);
    return true;
  }
  function beltAt(x, z) {
    if (st.lv !== 0) return null;
    for (const w of walkways) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return w;
    return null;
  }

  return {
    st,
    ramps,
    place(x, z, yaw, lv = null) {
      st.x = x; st.z = z; st.yaw = yaw; st.pitch = -0.04; st.eyeY = EYE; st.seated = false;
      const r = rampAt(x, z);
      if (r) { st.ramp = r; st.y = rampY(r, x); } else { st.ramp = null; st.y = (lv != null ? lv : st.lv) ? LOWER_Y : 0; }
      st.lv = lvOfY(st.y);
    },
    // fwd/side ‎-1..1, run 0|1, turn — רדיאנים, dt
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      const len = Math.hypot(fwd, side);
      if (st.seated && len > 0.01) {
        st.seated = false;
        // r3-interior-cam: קמים מהמושב — צעד קדימה מחוץ למלבן של הספסל (אחרת כל צעד חסום)
        for (let d = 0.1; d <= 1.3 && blockedLv(st.x, st.z, st.lv); d += 0.1) {
          const nx = st.x + Math.sin(st.yaw) * 0.1, nz = st.z - Math.cos(st.yaw) * 0.1;
          st.x = nx; st.z = nz;
        }
      }
      const sp = (run ? 5.2 : 2.3) * dt;
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp;
        const dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
      // מסוע הליכה: 1.6 מ'/ש' בכיוון שלו
      const w = beltAt(st.x, st.z);
      st.belt = w ? w.dir : 0;
      if (w) tryMove(st.x + w.dir * 1.6 * dt, st.z);
      // מדרגות נעות: מסיעות בכיוון שלהן (וגם יורדים מהן בסוף)
      if (st.ramp && st.ramp.dir) tryMove(st.x + st.ramp.dir * (st.ramp.speed || 0.55) * dt, st.z);
      const target = (st.seated ? 1.18 : EYE) + (w ? 0.07 : 0);
      st.eyeY += (target - st.eyeY) * Math.min(1, dt * 8);
    },
    look(dyaw, dpitch) { st.yaw += dyaw; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dpitch)); },
    sit(on = true) { st.seated = !!on; },
    // חסום? במפלס הנוכחי (או במפלס lv)
    blocked: (x, z, lv = null) => { const r = rampAt(x, z); if (r && lv == null) return !canGo(x, z); return blockedLv(x, z, lv != null ? lv : st.lv); },
    rampAt,
    camBlocked,
  };
}

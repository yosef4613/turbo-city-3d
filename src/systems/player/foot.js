// תנועה ברגל — סימולציה דטרמיניסטית (רק ב-update, dt קבוע): הליכה/ריצה יחסית למצלמה, סיבוב חלק, קפיצה ונחיתה,
// הליכה על פני השטח, התנגשות בבניינים (קופסאות city.collidersNear) ובכלי רכב, בלי כניסה לים.
import { NORTH } from '../../shared/north.js';
import { edgeAt, EDGE } from '../../shared/world_edge.js';
const _eg = { d: 0, nx: 0, nz: 0 };
import { clamp, damp, wrapAngle, headingOf } from '../../core/util.js';
import { GAIT } from './animator.js';

export const FOOT = {
  walk: 2.2, // מ"ש — הליכה נמרצת
  run: 6.4, // Shift
  jumpV: 4.1,
  gravity: 10.8,
  radius: 0.32,
  turnWalk: 10.5,
  turnRun: 6.5,
};
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createFoot() {
  return {
    x: 2000, y: 0, z: 2000, heading: 0, speed: 0, vy: 0,
    grounded: true, airT: 0, landK: 0, landT: 0, phase: 0, runW: 0, turn: 0, moving: 0,
    prev: { x: 2000, y: 0, z: 2000, heading: 0, phase: 0 },
    slide: null, // השלמת יציאה מהרכב: {dx, dz, t}
    lastMouse: 99,
  };
}

export function savePrev(f) {
  f.prev.x = f.x; f.prev.y = f.y; f.prev.z = f.z; f.prev.heading = f.heading; f.prev.phase = f.phase;
}

// הבניינים לפי הקיר עצמו (city.polysNear): מחוץ לקיר — לפחות r ממנו; מי שנמצא בפנים — יוצא דרך הקיר הקרוב.
// שני סבבים (פינה בין שני בניינים); אם גם אז לא יוצא (סמטה צרה מהגוף) — נשארים במקום
const _w = { x: 0, z: 0 };
function wallPush(f, env, x, z, r) {
  let hit = false;
  for (let it = 0; it < 3; it++) {
    let any = false; const L = env.polys(x, z, r + 0.1);
    for (let k = 0; k < L.length; k++) {
      const b = L[k], R = b.ring, n = R.length; if (f.y > b.y1 - 0.1 || f.y + 1.75 < b.y0 - 5) continue;
      let ins = false, bd = 1e9, qx = 0, qz = 0, ex = 0, ez = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = R[j][0], az = R[j][1], dx = R[i][0] - ax, dz = R[i][1] - az;
        if ((az > z) !== (R[i][1] > z) && x < dx * (z - az) / dz + ax) ins = !ins;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < bd) { bd = d; qx = px; qz = pz; ex = dx; ez = dz; }
      }
      if (!ins && bd >= r - 1e-4) continue; // המרווח: בלי זה שגיאת עיגול אחרי הדחיפה נראית כמו חדירה, ונדבקים לקיר
      let ux = (x - qx) * (ins ? -1 : 1), uz = (z - qz) * (ins ? -1 : 1), l = Math.hypot(ux, uz);
      if (l < 1e-5) { l = Math.hypot(ex, ez) || 1; ux = ez; uz = -ex; } // בדיוק על הקו
      x = qx + (ux / l) * r; z = qz + (uz / l) * r; any = hit = true;
    }
    if (!any) break;
    if (it === 2) { x = f.x; z = f.z; }
  }
  _w.x = x; _w.z = z; return hit;
}

// env: { ground(x,z,y), boxes(x,z,r), vehicles(x,z) → [{x,y,z,heading,len,w,h,side}], water(x,z,y) → bool }
// ground ו-water מקבלים את הגובה הנוכחי: מתחת לגשר עומדים על מה שמתחתיו ולא "קופצים" אל הסיפון. מדרגה גבוהה מ-STEP — קיר.
const STEP = 0.6, TALL = 1.75;
export function stepFoot(f, dt, ctl, env, camYaw) {
  savePrev(f);
  const { fwd = 0, side = 0, run = false, jump = false } = ctl || {};
  const mag = Math.min(1, Math.hypot(fwd, side));
  let targetSpeed = 0;
  let dh = 0;
  if (mag > 0.01) {
    // כיוון יחסית למצלמה: קדימה = מהמצלמה החוצה
    const fx = Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = Math.sin(camYaw);
    const dx = fx * fwd + rx * side, dz = fz * fwd + rz * side;
    const th = headingOf(dx, dz);
    dh = wrapAngle(th - f.heading);
    const rate = (f.grounded ? 1 : 0.35) * (FOOT.turnWalk + (FOOT.turnRun - FOOT.turnWalk) * f.runW);
    const step = clamp(dh, -rate * dt, rate * dt);
    f.heading = wrapAngle(f.heading + step);
    f.turn = step / dt;
    targetSpeed = mag * (run ? FOOT.run * (1 + (f.vigor || 0)) : FOOT.walk) * (f.pace > 0 ? f.pace : 1); // pace — הליכה איטית במים, בבוץ (player.setPace)
    // פנייה חדה: מאטים כדי לא לעשות קשת רחבה
    targetSpeed *= Math.abs(dh) > 2.3 ? 0.2 : 1 - 0.45 * (Math.abs(dh) / Math.PI);
  } else f.turn = 0;
  if (f.landT > 0) { f.landT -= dt; targetSpeed *= 0.35; }
  if (f.grounded) {
    const up = targetSpeed > f.speed;
    f.speed = damp(f.speed, targetSpeed, up ? (f.speed < 1.2 ? 13 : 8) : 10, dt);
    if (f.speed < 0.02 && targetSpeed === 0) f.speed = 0;
  }
  f.runW = damp(f.runW, smooth(2.7, 4.8, f.speed), 6, dt);
  f.moving = damp(f.moving, smooth(0.05, 0.7, f.speed), 10, dt);

  // תנועה + התנגשויות
  let nx = f.x + Math.sin(f.heading) * f.speed * dt;
  let nz = f.z - Math.cos(f.heading) * f.speed * dt;
  if (f.slide) {
    const k = Math.min(1, dt / Math.max(dt, f.slide.t));
    nx += f.slide.dx * k; nz += f.slide.dz * k;
    f.slide.dx -= f.slide.dx * k; f.slide.dz -= f.slide.dz * k; f.slide.t -= dt;
    if (f.slide.t <= 0) f.slide = null;
  }
  // לא נכנסים למים עמוקים — מחליקים לאורך החוף
  if (env.water(nx, nz, f.y)) { // (r4-bridges) f.y — על סיפון של גשר מותר גם מעל מים
    if (!env.water(nx, f.z, f.y)) nz = f.z;
    else if (!env.water(f.x, nz, f.y)) nx = f.x;
    else { nx = f.x; nz = f.z; }
  }
  const r = FOOT.radius;
  // r4 (ביקורת): הקיר המדויק. קופסאות ההתנגשות של בניין מסובב (כל מרכז העיר — מסובב ב-3°) קטנות ממנו בעד 3 מ', ויוסף נכנס לתוך
  // הקיר ונעלם. קרן אחת בכיוון ההליכה: נעצרים ברדיוס מהקיר ומחליקים לאורכו. מי שכבר בפנים (פתח, כניסה) — לא נחסם
  if (env.wall) for (let k = 0; k < 2; k++) {
    const mx = nx - f.x, mz = nz - f.z, L = Math.hypot(mx, mz);
    if (L < 1e-5) break;
    const h = env.wall(f.x, f.y + 0.9, f.z, mx / L, mz / L, L + r + 0.05);
    if (!h || Math.abs(h.normal.y) > 0.5) break;
    const nl = Math.hypot(h.normal.x, h.normal.z) || 1, sg = (h.normal.x * mx + h.normal.z * mz > 0 ? -1 : 1) / nl;
    const wx = h.normal.x * sg, wz = h.normal.z * sg, s = (nx - h.point.x) * wx + (nz - h.point.z) * wz;
    if (s >= r) break;
    nx += wx * (r - s); nz += wz * (r - s);
    if (f.grounded) f.speed *= 0.96;
  }
  for (const b of env.boxes(nx, nz, r + 1.5, f.y)) {
    if (b.exact && env.polys) continue; // בניין עם קיר מדויק — למטה
    if (f.y > b.top - 0.1 || (b.bottom != null && f.y + TALL < b.bottom)) continue; // מעל הגג / מתחת (מעקה של גשר מעלינו)
    const cx = clamp(nx, b.minX, b.maxX), cz = clamp(nz, b.minZ, b.maxZ);
    const ddx = nx - cx, ddz = nz - cz;
    const d = Math.hypot(ddx, ddz);
    if (d < r) {
      if (d > 1e-6) { nx += (ddx / d) * (r - d); nz += (ddz / d) * (r - d); } else {
        // בתוך הקופסה — יוצאים בציר הקרוב
        const pen = [[nx - b.minX, -1, 0], [b.maxX - nx, 1, 0], [nz - b.minZ, 0, -1], [b.maxZ - nz, 0, 1]].sort((a, c) => a[0] - c[0])[0];
        nx += pen[1] * (pen[0] + r); nz += pen[2] * (pen[0] + r);
      }
      if (f.grounded) f.speed *= 0.96;
    }
  }
  if (env.polys) { if (wallPush(f, env, nx, nz, r)) { nx = _w.x; nz = _w.z; if (f.grounded) f.speed *= 0.96; } }
  if (!f.slide) for (const v of env.vehicles(nx, nz)) {
    // מלבן מסובב של הרכב
    const s = Math.sin(v.heading), c = Math.cos(v.heading);
    const lx0 = nx - v.x, lz0 = nz - v.z;
    const ax = lx0 * c + lz0 * s; // ימינה
    const az = -lx0 * s + lz0 * c; // אחורה
    const hx = v.w / 2 + r * 0.8, hz = v.len / 2 + r * 0.8;
    if (Math.abs(ax) < hx && Math.abs(az) < hz && f.y < v.y + v.h - 0.2 && f.y + TALL > v.y) {
      const px = hx - Math.abs(ax), pz = hz - Math.abs(az);
      let ox = ax, oz = az;
      if (px < pz || v.side) ox = Math.sign(ax || 1) * hx; else oz = Math.sign(az || 1) * hz;
      nx = v.x + ox * c - oz * s;
      nz = v.z + ox * s + oz * c;
    }
  }
  if (env.move) { const q = env.move(f.x, f.z, nx, nz, f.y, r); nx = q.x; nz = q.z; } // מקום עם מפלסים (shared/volumes.js)
  f.x = clamp(nx, 1, 3999);
  f.z = clamp(nz, nx > NORTH.x0 + 2 && nx < NORTH.x1 - 2 ? NORTH.z0 + 2 : Math.min(1, f.z), 3999); // הצפון (r8-north): שם העולם ממשיך מעבר ל-0
  if (edgeAt(f.x, f.z, _eg) && _eg.d < EDGE.foot) { f.x += _eg.nx * (EDGE.foot - _eg.d); f.z += _eg.nz * (EDGE.foot - _eg.d); } // לא עוברים את חגורת היער

  // קרקע, קפיצה, נפילה
  let g = env.ground(f.x, f.z, f.y);
  if (g > f.y + STEP) {
    // מדרגה גבוהה מדי (קיר תומך, סיפון שמתחיל מולנו): לא "מטפסים" עליה בבת אחת — מחליקים לאורכה או נעצרים.
    // אם גם במקום הקודם הקרקע גבוהה (הקרקע עצמה השתנתה מתחתינו) — עולים אליה כמו קודם
    const px = f.prev.x, pz = f.prev.z;
    if (env.ground(px, pz, f.y) <= f.y + STEP) {
      const gx = env.ground(f.x, pz, f.y), gz = env.ground(px, f.z, f.y);
      if (gx <= f.y + STEP) { f.z = pz; g = gx; } else if (gz <= f.y + STEP) { f.x = px; g = gz; } else { f.x = px; f.z = pz; g = env.ground(px, pz, f.y); }
      if (f.grounded) f.speed *= 0.9;
    }
  }
  let jumped = false, landed = 0;
  if (f.grounded) {
    if (jump && f.landT <= 0.05) {
      f.vy = FOOT.jumpV; f.grounded = false; f.airT = 0; jumped = true;
    } else if (g < f.y - 0.35) {
      f.grounded = false; f.vy = 0; f.airT = 0;
    } else f.y = g;
  }
  if (!f.grounded) {
    f.airT += dt;
    f.vy -= FOOT.gravity * dt;
    f.y += f.vy * dt;
    if (f.y <= g && f.vy <= 0) {
      landed = -f.vy;
      f.y = g; f.vy = 0; f.grounded = true;
      f.landK = clamp((landed - 1.5) / 6, 0.28, 1);
      f.landT = landed > 7 ? 0.45 : 0.06;
      f.airT = 0;
    }
  }
  f.landK = Math.max(0, f.landK - dt * (f.landK > 0.5 ? 2.4 : 3.2));

  // מחזור הצעד — לפי המרחק שעברנו (אין החלקה של כפות הרגליים)
  if (f.grounded) {
    const C = GAIT.cycle(Math.max(0.6, f.speed), f.runW);
    f.phase += (f.speed / C) * dt;
    // בעצירה — המחזור נגמר ברגליים צמודות (עמידה)
    if (f.speed < 0.25) {
      const p = f.phase % 0.5;
      if (p > 0.02 && p < 0.48) f.phase += Math.min(0.5 - p, dt * 1.2);
    }
  }
  return { jumped, landed };
}

// הגוף נע ל-(x,z) ומפנה אליו את הפנים — לתנועה אוטומטית (גישה לדלת הרכב). מחזיר true בהגעה.
export function steerTo(f, tx, tz, dt, env, run = false) {
  const dx = tx - f.x, dz = tz - f.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.06) { savePrev(f); f.speed = damp(f.speed, 0, 12, dt); return true; }
  // "מצלמה" וירטואלית שכיוונה אל המטרה; מאטים בסוף
  const cam = headingOf(dx, dz);
  const slow = Math.min(1, d / 0.9);
  stepFoot(f, dt, { fwd: Math.max(0.35, slow), side: 0, run: run && d > 1.2 }, { ...env, vehicles: () => [] }, cam);
  if (d < 0.3) {
    // הצמדה רכה למטרה
    f.x += (tx - f.x) * 0.25; f.z += (tz - f.z) * 0.25;
  }
  return false;
}

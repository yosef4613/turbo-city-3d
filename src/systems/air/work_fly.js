// r9-planes: הטייס האוטומטי של מסוקי העבודה (טהור: בלי three ובלי DOM). הבדיקה: tests/air/work_node.mjs
// H = { x, y, z, vx, vy, vz, h, pitch, roll, spool }. fly(H, to, dt, env) → המרחק שנשאר; to: { x, y, z, v (מ"ש), h? (כיוון בסוף), cruise (גובה שיוט מעל הים) }
// env: { ground(x, z) — גובה הקרקע או המים, ray(o, d, far) → מרחק או Infinity }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const newHeli = (x, y, z, h = 0) => ({ x, y, z, h, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, spool: 0, v: 0, dodge: 0, dodgeT: 0, up: 0, look: 0, top: -1e9 });

export function fly(H, to, dt, env) {
  const dx = to.x - H.x, dz = to.z - H.z, d = Math.hypot(dx, dz), acc = 5.5, near = d < 70;
  let want = Math.min(to.v || 45, Math.sqrt(2 * acc * 0.55 * d) * 0.9); if (d < 1.2) want = d * 0.8;
  let dir = Math.atan2(dx, -dz);
  // מבט קדימה פעם ברבע שנייה: בניין בדרך — עוקפים לצד הפנוי, ואם אין — עולים
  if ((H.look -= dt) <= 0 && d > 25) {
    H.look = 0.25; H.top = env.top ? Math.max(env.top(H.x, H.z), env.top(H.x + H.vx * 1.6, H.z + H.vz * 1.6), env.top(H.x + H.vx * 3.2, H.z + H.vz * 3.2)) : -1e9; const far = Math.min(d, 60 + Math.hypot(H.vx, H.vz) * 3), test = (a) => env.ray({ x: H.x, y: H.y + 1.5, z: H.z }, { x: Math.sin(a), y: 0, z: -Math.cos(a) }, far);
    if (test(dir) < far) { let best = null; for (const a of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) if (test(dir + a) >= far) { best = a; break; } if (best != null) { H.dodge = best; H.dodgeT = 1.4; } if (best == null || near) H.up = 2; }
  }
  if (H.top + 5 > H.y && d > 25) want = Math.min(want, 5); // גג לפנינו: קודם מתרוממים
  if (H.dodgeT > 0) { H.dodgeT -= dt; dir += H.dodge; want = Math.min(want, 26); } if (H.up > 0) { H.up -= dt; want = Math.min(want, 8); }
  const ax = Math.sin(dir) * want - H.vx, az = -Math.cos(dir) * want - H.vz, al = Math.hypot(ax, az) || 1, k = Math.min(al, acc * dt) / al; H.vx += ax * k; H.vz += az * k; H.v = Math.hypot(H.vx, H.vz);
  // גובה: שיוט, ואל היעד יורדים בשיפוע של כ-35 מעלות. לא נמוך מ-28 מ' מעל הקרקע בדרך
  const g = env.ground(H.x + H.vx * 1.5, H.z + H.vz * 1.5), slope = to.y + Math.max(0, d - 7) * 0.72; let ty = Math.min(Math.max(to.cruise || 90, g + 45), slope); if (d > 30) ty = Math.max(ty, Math.min(g + 28, slope + 20)); if (d > 25 && H.top > g) ty = Math.max(ty, H.top + 14); if (H.up > 0) ty = H.y + 14;
  const lo = H.y - env.ground(H.x, H.z), vmax = ty < H.y ? Math.min(6.5, 0.7 + Math.max(0, lo) * 0.45) : 7, vy = clamp((ty - H.y) * 0.8, -vmax, vmax); H.vy += clamp(vy - H.vy, -3.2 * dt, 3.2 * dt);
  // בהמראה עולים קודם ישר, ורק אחר כך קדימה
  if (lo < 9 && d > 20 && H.vy > 0) { H.vx *= 1 - 1.5 * dt; H.vz *= 1 - 1.5 * dt; }
  const h1 = H.v > 3 && !near ? Math.atan2(H.vx, -H.vz) : to.h != null && d < 40 ? to.h : d > 6 ? Math.atan2(dx, -dz) : H.h, dh = clamp(wrap(h1 - H.h), -0.8, 0.8), yr = dh * (H.v > 12 ? 0.9 : 0.7); H.h = wrap(H.h + yr * dt);
  const s = Math.sin(H.h), c = -Math.cos(H.h), fa = (ax * s + az * c) * k / Math.max(dt, 1e-3), e = 1 - Math.exp(-2.2 * dt); H.pitch += (clamp(-0.035 * fa - H.v * 0.0032, -0.32, 0.22) - H.pitch) * e; H.roll += (clamp(-yr * H.v * 0.016, -0.45, 0.45) - H.roll) * e;
  H.x += H.vx * dt; H.z += H.vz * dt; H.y += H.vy * dt; if (H.y < env.ground(H.x, H.z)) { H.y = env.ground(H.x, H.z); H.vy = Math.max(0, H.vy); }
  return Math.hypot(d, to.y - H.y);
}
/** ריחוף או עמידה: spin — הרוטור עובד */
export function rest(H, dt, spin, y = null) { H.vx = H.vz = H.vy = H.v = 0; if (y != null) H.y = y; const e = 1 - Math.exp(-3 * dt); H.pitch -= H.pitch * e; H.roll -= H.roll * e; H.spool = clamp(H.spool + (spin ? dt / 5 : -dt / 9), 0, 1); }

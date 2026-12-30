// הליכה לבד בתוך הבית (r8-homelife): דרך על רשת צפופה לפי ההולך (walker8 · free), מיושרת לקווים ישרים. ליוסף (אל המשטח, אל השולחן) ולאורחים.
const G = 0.2;
export function findPath(free, f, ax, az, bx, bz, max = 9000) {
  const key = (i, j) => i * 4096 + j, I0 = Math.round(ax / G), J0 = Math.round(az / G), I1 = Math.round(bx / G), J1 = Math.round(bz / G);
  const ok = (i, j) => (i === I0 && j === J0) || (i === I1 && j === J1) || free(f, i * G, j * G);
  const from = new Map([[key(I0 + 1024, J0 + 1024), null]]), D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let q = [[I0, J0]], n = 0, end = null;
  while (q.length && !end) {
    const nx = [];
    for (const [i, j] of q) {
      if (i === I1 && j === J1) { end = [i, j]; break; }
      for (const [a, b] of D) { const x = i + a, y = j + b, k = key(x + 1024, y + 1024); if (from.has(k)) continue; if (++n > max) { q = []; break; } if (!ok(x, y) || (a && b && (!ok(i + a, j) || !ok(i, j + b)))) continue; from.set(k, [i, j]); nx.push([x, y]); }
    }
    if (!end) q = nx;
  }
  if (!end) return null;
  const P = []; for (let p = end; p; p = from.get(key(p[0] + 1024, p[1] + 1024))) P.push([p[0] * G, p[1] * G]);
  P.reverse(); P[0] = [ax, az]; P[P.length - 1] = [bx, bz];
  const see = (p, q2) => { const d = Math.hypot(q2[0] - p[0], q2[1] - p[1]), m = Math.ceil(d / 0.1); for (let i = 1; i < m; i++) if (!free(f, p[0] + (q2[0] - p[0]) * i / m, p[1] + (q2[1] - p[1]) * i / m)) return false; return true; };
  const out = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !see(P[i], P[j])) j--; out.push(P[j]); i = j; }
  return out;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** הולך לאורך דרך: step(dt, o) מזיז את o ({x, z, yaw, speed}); true — הגיע ופנה לכיוון */
export function follow(path, yaw, speed = 1.35) {
  let i = 1;
  return (dt, o) => {
    if (i < path.length) {
      const [x, z] = path[i], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), s = Math.min(d, speed * dt);
      if (d > 1e-4) { o.x += (dx / d) * s; o.z += (dz / d) * s; o.yaw += wrap(Math.atan2(dx, -dz) - o.yaw) * Math.min(1, dt * 9); }
      o.speed = speed; if (d - s < 0.02) i++;
      return false;
    }
    o.speed = 0; if (yaw == null) return true;
    const q = wrap(yaw - o.yaw); o.yaw += q * Math.min(1, dt * 9); return Math.abs(q) < 0.06;
  };
}

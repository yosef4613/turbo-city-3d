// הפס שמול דלת של חנות נשאר פנוי: ברוחב הדלת, ועד 2 מ' מהמקום שבו עומדים מולה (0.75 מ' מהחזית).
// ריהוט הרחוב לא מוצב בו מלכתחילה (furniture.js). כאן — פנסים ורמזורים, שמקומם נקבע לפני שיודעים איפה הדלתות:
// מי שעומד בפס זז לאורך החזית, הכי מעט שאפשר, ורק למקום שאינו כביש, פס של דלת אחרת או עמוד אחר. הבדיקה: tests/city/door_strips.mjs
export const STRIP_W = 1, STRIP_D = 2.75;
/** הדלתות: אמצע השלט של כל חנות, והכיוון החוצה */
export const shopDoors = (env) => (env.signs || []).map((s) => { const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1], L = Math.hypot(dx, dz) || 1; return { x: (s.a[0] + s.c[0]) / 2, z: (s.a[1] + s.c[1]) / 2, nx: dz / L, nz: -dx / L, w: STRIP_W }; });
/** עיגול ברדיוס r נוגע בפס של הדלת d */
export function inStrip(d, x, z, r) { const X = x - d.x, Z = z - d.z, o = X * d.nx + Z * d.nz; return o > -0.2 && o < STRIP_D + r && Math.abs(-X * d.nz + Z * d.nx) < d.w + r; }

// דלתות של מבנים שהחזית שלהם לא ברשימת השלטים: מגה־מוטורס (פנס עמד באמצע השער), ומועדון המרינה (פח עמד בפתח)
export const BIG = [{ x: 2429.79, z: 1729.02, nx: 0.06, nz: 0.998, w: 1.6 }, { x: 969.54, z: 1210.99, nx: 0.993, nz: 0.119, w: 0.65 }];

export function clearDoors(world, net, env, signalHeads) {
  const doors = shopDoors(env).concat(BIG), C = 16, grid = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  for (const d of doors) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(d.x + i * C, d.z + j * C), l = grid.get(k); if (l) l.push(d); else grid.set(k, [d]); }
  const near = (x, z) => grid.get(key(x, z)) || [], lamps = (world.props && world.props.lamps) || [], out = [];
  const onRoad = (x, z, r) => {
    for (const q of net.E) {
      const D = q.draw || q.samples; if (!D || D.length < 2) continue;
      for (let i = 0; i + 1 < D.length; i++) {
        const a = D[i], b = D[i + 1]; if (Math.min(a.x, b.x) - 20 > x || Math.max(a.x, b.x) + 20 < x || Math.min(a.z, b.z) - 20 > z || Math.max(a.z, b.z) + 20 < z) continue;
        const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < q.hw + r) return true;
      }
    }
    return false;
  };
  const trees = (world.props && world.props.trees) || [];
  const taken = (x, z, self) => lamps.some((l) => l !== self && Math.hypot(l[0] - x, l[1] - z) < 0.9) || signalHeads.some((h) => h !== self && Math.hypot(h.x - x, h.z - z) < 0.9) || trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1);
  const place = (x, z, r, self, ok = () => true) => {
    const d = near(x, z).find((q) => inStrip(q, x, z, r)); if (!d) return null;
    const a = -(x - d.x) * d.nz + (z - d.z) * d.nx, wasRoad = onRoad(x, z, 0.1), L = [];
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const to = s * (d.w + r + 0.1 + k * 0.3); L.push([Math.abs(to - a), to - a]); }
    for (const [, m] of L.sort((p, q) => p[0] - q[0])) { const X = x - d.nz * m, Z = z + d.nx * m; if (!near(X, Z).some((q) => inStrip(q, X, Z, r)) && (wasRoad || !onRoad(X, Z, 0.1)) && !taken(X, Z, self) && ok(X - x, Z - z)) return [X, Z]; }
    return null;
  };
  for (const l of lamps) { const p = place(l[0], l[1], 0.35, l); if (p) { out.push(['lamp', l[0], l[1], ...p]); l[0] = p[0]; l[1] = p[1]; } }
  // רמזור — רק לכיוון הצומת (tx, tz — הכיוון החוצה ממנו): מי שעומד על קו העצירה רואה אותו לפניו
  for (const h of signalHeads) { const p = place(h.x, h.z, 0.3, h, (dx, dz) => dx * h.tx + dz * h.tz <= 0.05); if (p) { out.push(['signal', h.x, h.z, ...p]); h.x = p[0]; h.z = p[1]; } }
  return out;
}

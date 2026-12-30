// שלט ודלת שנראים מהכביש (גרסה 2.3): עץ שעומד בין הכביש לבין השלט של מקום שנכנסים אליו זז הצידה לאורך המדרכה, אל מחוץ לשדה הראייה.
// פונקציה טהורה על world.props.trees, פעם אחת בטעינה (world/index.js). מספר העצים והסדר שלהם לא משתנים.
// מקום חדש: שורה [x, z, nx, nz] — אמצע השלט על הקיר, והכיוון החוצה אל הכביש. half — חצי הרוחב שנשאר פנוי.
export const SIGN_VIEWS = [
  { id: 'metal', x: 1288.34, z: 2467.49, nx: 0.341, nz: 0.94 },
  { id: 'customs', x: 1434.06, z: 2817.57, nx: -0.017, nz: -1 },
  { id: 'choco', x: 2667.3, z: 3189.55, nx: -0.996, nz: -0.084 }, { id: 'icefactory', x: 1884, z: 3255.95, nx: 1, nz: 0 }, { id: 'aircargo', x: 1834.35, z: 3331.5, nx: 0, nz: 1 },
  { id: 'community', x: 1416.7, z: 2420.4, nx: 0.349, nz: 0.937 }, { id: 'printhouse', x: 1893.15, z: 1868.3, nx: -0.058, nz: -0.998 },
  { id: 'port', x: 1403.86, z: 2786, nx: 0.009, nz: 1 },
];
const OUT = 26, HALF = 13.5, GAP = 5.5;
export function clearSignViews(world, views = SIGN_VIEWS) {
  const T = world && world.props && world.props.trees; if (!Array.isArray(T)) return 0;
  let moved = 0;
  for (const v of views) {
    const tx = -v.nz, tz = v.nx, loc = (t) => [(t[0] - v.x) * v.nx + (t[1] - v.z) * v.nz, (t[0] - v.x) * tx + (t[1] - v.z) * tz];
    for (const t of T) {
      const [u, s] = loc(t); if (u < -1 || u > OUT || Math.abs(s) >= HALF) continue;
      const d = s < 0 ? -1 : 1; let best = null;
      for (let k = HALF; k < 30 && !best; k += 0.75) { const x = v.x + v.nx * u + tx * d * k, z = v.z + v.nz * u + tz * d * k; if (!T.some((q) => q !== t && Math.hypot(q[0] - x, q[1] - z) < GAP)) best = [x, z]; }
      if (best) { t[0] = Math.round(best[0] * 10) / 10; t[1] = Math.round(best[1] * 10) / 10; moved++; }
    }
  }
  return moved;
}

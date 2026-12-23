// משטחי קרקע שנבנים במשך המשחק (חצרות המוסך והמטה — city/growth/world3d.js) ומצוירים מעט מעל הקרקע של הפיזיקה.
// city.standLift קורא מכאן, כדי שהנעליים והצל של כל הדמויות יהיו על הריצוף ולא בתוכו.
// pad: { fr: {cx, cz, r, f}, u0, v0, u1, v1, nu, nv, lift } — אותה רשת אריחים כמו בציור
export const PADS = new Set();
export function padLift(x, z, H) {
  let best = 0;
  for (const p of PADS) {
    const dx = x - p.fr.cx, dz = z - p.fr.cz, u = dx * p.fr.r[0] + dz * p.fr.r[1], v = dx * p.fr.f[0] + dz * p.fr.f[1];
    if (u < p.u0 || u > p.u1 || v < p.v0 || v > p.v1) continue;
    const su = (p.u1 - p.u0) / p.nu, sv = (p.v1 - p.v0) / p.nv, i = Math.min(p.nu - 1, Math.floor((u - p.u0) / su)), j = Math.min(p.nv - 1, Math.floor((v - p.v0) / sv));
    const a = (u - p.u0) / su - i, b = (v - p.v0) / sv - j;
    const at = (m, n) => { const q = p.fr.p(p.u0 + su * m, p.v0 + sv * n); return H(q[0], q[1]); };
    const y = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    best = Math.max(best, Math.min(0.4, y + p.lift - H(x, z)));
  }
  return best;
}

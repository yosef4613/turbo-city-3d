// משטחי קרקע שנבנים במשך המשחק (חצרות המוסך והמטה — city/growth/world3d.js) ומצוירים מעט מעל הקרקע של הפיזיקה.
// city.standLift קורא מכאן, כדי שהנעליים והצל של כל הדמויות יהיו על הריצוף ולא בתוכו.
// pad: { fr: {cx, cz, r, f}, u0, v0, u1, v1, nu, nv, lift } — אותה רשת אריחים כמו בציור
export const PADS = new Set();
// לוחות ריצוף ואספלט שמצוירים גבוה מהקרקע (רחבת הטרמינל, מפרצי ההורדה, חניון P1, השכרת רכב, המלון — airport/landside): {x0,z0,x1,z1,y}
export const SLABS = [];
export function slabLift(x, z, h) {
  let best = 0;
  for (const s of SLABS) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { const d = s.y - h; if (d > best && d < 0.62) best = d; }
  return best;
}
export function padLift(x, z, H) {
  let best = 0;
  for (const p of PADS) {
    const dx = x - p.fr.cx, dz = z - p.fr.cz, u = dx * p.fr.r[0] + dz * p.fr.r[1], v = dx * p.fr.f[0] + dz * p.fr.f[1];
    if (u < p.u0 || u > p.u1 || v < p.v0 || v > p.v1) continue;
    if (p.y != null) { best = Math.max(best, Math.min(0.5, p.y - H(x, z))); continue; } // משטח ישר בגובה קבוע (מפתן סוכנות הרכב)
    const su = (p.u1 - p.u0) / p.nu, sv = (p.v1 - p.v0) / p.nv, i = Math.min(p.nu - 1, Math.floor((u - p.u0) / su)), j = Math.min(p.nv - 1, Math.floor((v - p.v0) / sv));
    const a = (u - p.u0) / su - i, b = (v - p.v0) / sv - j;
    const at = (m, n) => { const q = p.fr.p(p.u0 + su * m, p.v0 + sv * n); return H(q[0], q[1]); };
    const y = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    best = Math.max(best, Math.min(0.4, y + p.lift - H(x, z)));
  }
  return best;
}

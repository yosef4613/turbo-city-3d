// נסיעה על מסלול: הגלגל האחורי על הקו, היגוי מוגבל, קדימה או אחורה (כמו systems/depots/live.js), דרך vehicles.carry. קוד בלי תלות במקום.
const TAU = Math.PI * 2, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Catmull-Rom במרווחים של ~0.8 מ' */
export function smooth(P) {
  const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], L = D(b, c), n = Math.max(1, Math.round(L / 0.8)), da = Math.max(0.1, D(a, b)), dc = Math.max(0.1, D(c, d)), m = [0, 1].map((k) => (i ? ((c[k] - a[k]) / (da + L)) * L : c[k] - b[k])), w = [0, 1].map((k) => (i + 2 < P.length ? ((d[k] - b[k]) / (L + dc)) * L : c[k] - b[k])); for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m[k] + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * w[k])); } }
  o.push(P[P.length - 1]); return o;
}
export const headOf = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])); };
/** r: { x, z, h, v, i, wb, half, w } — מתקדם צעד על P בכיוון d (1 / ‎-1). want — המהירות הרצויה. loop — המסלול מעגלי */
export function advance(r, P, d, want, dt, loop = false) {
  const rear = (r.wb / 2) * 0.92, n = P.length, at = (i) => P[loop ? ((i % n) + n) % n : Math.min(n - 1, i)]; let ax = r.x - Math.sin(r.h) * rear, az = r.z + Math.cos(r.h) * rear, bd = 1e9, bi = r.i;
  for (let i = r.i; i < r.i + 16 && (loop || i < n); i++) { const p = at(i), q = (p[0] - ax) ** 2 + (p[1] - az) ** 2; if (q < bd) { bd = q; bi = i; } } r.i = loop ? bi % n : bi;
  let look = 2.6 + r.v * 0.55, j = r.i; for (let k = 0; k < 40 && look > 0 && (loop || j + 1 < n); k++) { look -= D(at(j), at(j + 1)); j++; }
  const T = at(j), dx = T[0] - ax, dz = T[1] - az, ld = Math.max(0.6, Math.hypot(dx, dz)), al = wrap(Math.atan2(dx, -dz) - r.h - (d < 0 ? Math.PI : 0)), kap = cl((2 * Math.sin(al)) / ld, -0.95 / r.wb, 0.95 / r.wb); r.steer = Math.abs(Math.atan(kap * r.wb));
  r.v += cl(want - r.v, -4.2 * dt, 1.9 * dt); if (r.v < 0) r.v = 0; const m = r.v * d * dt; r.h = wrap(r.h + Math.abs(m) * kap); ax += Math.sin(r.h) * m; az -= Math.cos(r.h) * m; r.x = ax + Math.sin(r.h) * rear; r.z = az - Math.cos(r.h) * rear;
}
/** המהירות שמותרת בגלל הפנייה שבהמשך: כמה הקו מסתובב ב-14 המטרים הבאים */
export function bendSpeed(P, i, loop, vmax) { const n = P.length, h0 = headOf(P, loop ? i % n : Math.min(n - 1, i)); let w = 0; for (const k of [5, 10, 16]) { const j = loop ? (i + k) % n : Math.min(n - 1, i + k); w = Math.max(w, Math.abs(wrap(headOf(P, j) - h0)) * (1 - k * 0.02)); } return Math.max(2.6, vmax / (1 + w * 3.2)); }
export const pose = (r, d = 1) => ({ x: r.x, z: r.z, heading: (r.h + TAU) % TAU, speed: r.v * d });
/** מי שעומד בתיבה שלפני הרכב: המרחק אליו, או Infinity */
export function ahead(r, d, list, foot, extra = null) {
  const s = Math.sin(r.h) * d, c = -Math.cos(r.h) * d, far = r.half + 4 + r.v * 1.5; let best = Infinity;
  const hit = (x, z, R, half) => { const dx = x - r.x, dz = z - r.z, a = dx * s + dz * c, b = Math.abs(dx * c - dz * s); if (a > 0 && a < far + R && b < r.w / 2 + half) best = Math.min(best, a - r.half - R); };
  if (foot) hit(foot.x, foot.z, 0.5, 0.6);
  for (let k = 0; k < list.length; k++) { const v = list[k]; if (v.id === r.vid || (extra && extra(v)) || Math.abs(v.x - r.x) > 30 || Math.abs(v.z - r.z) > 30) continue; const al = Math.abs(Math.sin(v.heading - r.h)) > 0.7; hit(v.x, v.z, al ? 1 : 2.2, al ? 1.9 : 0.85); }
  return best;
}

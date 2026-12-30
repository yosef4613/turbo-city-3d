// הפחחות של מטרו: איזה רכב, כמה עולה וכמה נזק נשאר. והשקעים בדגם שעומד בתא.
import { mkInfo } from '../../vehicles/specs.js';

export const NEAR = 90, KEEP = 0.4, SHARE = 0.5; // מ' מהדלת · 40% מהנזק נשאר למוסך · חצי ממחיר המוסך
/** הצעת המחיר לרכב האחרון של השחקן: {ok, vid, type, name, color, damage, full, price, left, fits} או {ok: false, why, …} */
export function tinQuote(R) {
  const call = R.call, no = (why, o = {}) => ({ ok: false, why, ...o });
  const vid = call('player', 'lastVehicle') || call('player', 'vehicle'), v = vid && call('vehicles', 'get', vid), me = call('player', 'position');
  if (!v || !me || Math.hypot(v.x - me.x, v.z - me.z) > NEAR) return no('לא ראיתי רכב שלך ליד הכניסה. תחנה כאן, ונדבר עם הפח.');
  let info = null; try { info = mkInfo(v.type); } catch { /* */ } const spec = call('vehicles', 'spec', v.type) || {}, st = call('vehicles', 'saveState', vid) || {}, base = { vid, type: v.type, name: spec.name || v.type, color: st.color, damage: v.damage };
  if (!info || info.kind !== 'car' || info.len > 6.3) return no('זה לא נכנס לי לתא. את הגדולים והקטנים לוקחים למוסך של זאב.', base);
  base.fits = true;
  if (v.damage >= 1 || v.inWater) return no('הרכב הזה צריך גרר לפני שהוא צריך פחח.', base);
  const T = R.mem.tin, floor = T && T.type === v.type && (T.vid === vid || Math.abs(T.left - v.damage) < 0.03) ? T.left : 0;
  if (floor && v.damage <= floor + 0.04) return no('הפח כבר ישר. מה שנשאר זה מכניקה, וזה של המוסך.', base);
  const full = call('economy', 'repairCost', vid) || 0; if (!(full > 0)) return no('ישר כמו סרגל. אין לי מה לקחת ממך, וזה כואב לי.', base);
  // מכה חדשה אחרי יישור: משלמים רק על מה שנוסף
  const part = floor ? (v.damage - floor) / v.damage : 1, left = Math.round((floor + (v.damage - floor) * KEEP) * 1000) / 1000;
  return { ok: true, ...base, full, price: Math.max(10, Math.round((full * SHARE * part) / 10) * 10), left };
}

const rng = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** שקעים בגאומטריה של הדגם: מזיז קודקודים פנימה, מטה את הנורמל ומכהה. set(1) — מעוקם, set(0) — ישר. at(i) — מרכז שקע */
export function dentCar(geo, damage, seed = 1) {
  const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.aTint, r = rng(seed * 977 + 13), n = P.count, p0 = P.array.slice(), n0 = N.array.slice(), c0 = C.array.slice(), spots = [], K = Math.max(2, Math.round(3 + damage * 9));
  geo.computeBoundingBox(); const b = geo.boundingBox, hx = (b.max.x - b.min.x) / 2, hz = (b.max.z - b.min.z) / 2;
  for (let k = 0, g = 0; k < K && g < 4000; g++) { const i = Math.floor(r() * n) * 3, x = p0[i], y = p0[i + 1], z = p0[i + 2]; if (y < 0.45 || y > 1.05 || (Math.abs(x) < hx * 0.72 && Math.abs(z) < hz * 0.86) || spots.some((s) => Math.hypot(s[0] - x, s[1] - y, s[2] - z) < 0.45)) continue; const side = Math.abs(x) >= hx * 0.72 ? [-Math.sign(x), 0, 0] : [0, 0, -Math.sign(z)]; spots.push([x, y, z, side, 0.26 + r() * 0.22, 0.05 + damage * 0.1 * (0.6 + r() * 0.6)]); k++; }
  const list = []; for (let i = 0; i < n; i++) { let w = 0, dx = 0, dy = 0, dz = 0, ex = 0, ey = 0, ez = 0; const x = p0[i * 3], y = p0[i * 3 + 1], z = p0[i * 3 + 2]; for (const s of spots) { const d = Math.hypot(x - s[0], y - s[1], z - s[2]) / s[4]; if (d > 1) continue; const e = (1 - d * d) ** 2; w = Math.max(w, e); dx += s[3][0] * s[5] * e; dz += s[3][2] * s[5] * e; const q = d * (1 - d) * 3; ex += ((s[0] - x) / s[4]) * q; ey += ((s[1] - y) / s[4]) * q; ez += ((s[2] - z) / s[4]) * q; } if (w > 0) list.push([i, dx, dy, dz, ex, ey, ez, w]); }
  let was = -1;
  const set = (k) => {
    if (Math.abs(k - was) < 0.015 && k > 0) return; if (k === was) return; was = k;
    for (const [i, dx, dy, dz, ex, ey, ez, w] of list) { const j = i * 3, q = i * 4; P.array[j] = p0[j] + dx * k; P.array[j + 1] = p0[j + 1] + dy * k; P.array[j + 2] = p0[j + 2] + dz * k; let a = n0[q] / 127 + ex * k, b2 = n0[q + 1] / 127 + ey * k, c = n0[q + 2] / 127 + ez * k; const l = Math.hypot(a, b2, c) || 1; N.array[q] = (a / l) * 127; N.array[q + 1] = (b2 / l) * 127; N.array[q + 2] = (c / l) * 127; const f = 1 - 0.38 * w * k; for (let h = 0; h < 3; h++) C.array[q + h] = c0[q + h] * f; }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
  };
  set(1); return { set, at: (i) => { const s = spots[i % Math.max(1, spots.length)]; return s ? [s[0] - s[3][0] * 0.05, s[1], s[2] - s[3][2] * 0.05] : [0, 0.8, 0]; }, count: spots.length };
}

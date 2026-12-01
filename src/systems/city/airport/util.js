// שדה התעופה החי — עזרים משותפים למבנים: פס סימון, מצולע שטוח, גופן קווים לצביעה על הבטון.
// (stripe — עותק מותאם מ-areas.js, שם הוא לא מיוצא.)
import { K } from '../materials.js';

const PLAIN = [K.PLAIN, 0, 3, 0];

// פס סימון ישר על הקרקע (מ-a ל-b, רוחב w, בגובה y קבוע), פונה למעלה. ext — הארכה בשני הקצוות (לחיבור פינות)
export function stripe(g, ax, az, bx, bz, w, y, colr, ext = 0) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
  const ux = dx / L, uz = dz / L;
  ax -= ux * ext; az -= uz * ext; bx += ux * ext; bz += uz * ext;
  const nx = -uz * (w / 2), nz = ux * (w / 2);
  const A = [ax - nx, y, az - nz], B = [bx - nx, y, bz - nz], C = [bx + nx, y, bz + nz], D = [ax + nx, y, az + nz];
  // הנורמל למעלה: הסדר נגד כיוון השעון כשמסתכלים מלמעלה
  const cr = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
  if (cr >= 0) g.quad(A, B, C, D, [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], [0, 0], PLAIN);
  else g.quad(A, D, C, B, [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], [0, 0], PLAIN);
}

// קו שבור (מערך [x,z]) כפסים מחוברים
export function polyStripe(g, pts, w, y, colr) {
  for (let i = 0; i + 1 < pts.length; i++) stripe(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, y, colr, w * 0.5);
}

// קו מקווקו לאורך a→b
export function dashed(g, ax, az, bx, bz, w, y, colr, on, off) {
  const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
  for (let s = 0; s < L; s += on + off) {
    const e = Math.min(L, s + on);
    stripe(g, ax + ux * s, az + uz * s, ax + ux * e, az + uz * e, w, y, colr);
  }
}

// מצולע קמור/פשוט שטוח (מניפה מהקודקוד הראשון) בגובה y, פונה למעלה
export function flatFan(g, ring, y, colr, par) {
  for (let i = 1; i + 1 < ring.length; i++) {
    const A = [ring[0][0], y, ring[0][1]], B = [ring[i][0], y, ring[i][1]], C = [ring[i + 1][0], y, ring[i + 1][1]];
    const cr = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
    if (cr >= 0) g.tri(A, B, C, [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], par);
    else g.tri(A, C, B, [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], par);
  }
}

// מלבן שטוח מחולק לרשת (כדי שהמשטח לא יהיה משולש ענק אחד), בגובה y
export function flatRect(g, x0, z0, x1, z1, y, colr, par, cell = 48) {
  for (let x = x0; x < x1 - 1e-6; x += cell) {
    const xe = Math.min(x1, x + cell);
    for (let z = z0; z < z1 - 1e-6; z += cell) {
      const ze = Math.min(z1, z + cell);
      g.quad([x, y, z], [x, y, ze], [xe, y, ze], [xe, y, z], [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], [0, 0], par);
    }
  }
}

// גופן קווים: רשת 4×6 (x ימינה, y למעלה). כל תו — רשימת קווים שבורים
const GLYPH = {
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]],
  R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]],
  K: [[[0, 0], [0, 6]], [[4, 6], [0, 2]], [[1.4, 3.1], [4, 0]]],
  0: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  1: [[[0.8, 4.8], [2, 6], [2, 0]], [[0.8, 0], [3.2, 0]]],
  2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]],
  3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]], [[1.5, 3], [3, 3]]],
  4: [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  5: [[[4, 6], [0, 6], [0, 3.4], [3, 3.6], [4, 2.6], [4, 1], [3, 0], [1, 0], [0, 1]]],
  6: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [1, 3.5], [0, 2.5]]],
  7: [[[0, 6], [4, 6], [1.5, 0]]],
  8: [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
  9: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3.5], [1, 2.5], [4, 2.5]]],
};

// כתב על הקרקע: str (משמאל לימין), מרכז (cx,cz), גובה אות h; (rx,rz) — כיוון "ימינה" של הקורא, (ux,uz) — "למעלה"
export function paintText(g, str, cx, cz, h, rx, rz, ux, uz, y, colr) {
  const sc = h / 6, adv = 5.6 * sc, w = h * 0.13;
  const total = str.length * adv - 1.6 * sc;
  let x0 = -total / 2;
  for (const ch of str) {
    const gl = GLYPH[ch];
    if (gl) {
      for (const line of gl) {
        const pts = line.map(([gx, gy]) => {
          const lx = x0 + gx * sc, ly = gy * sc - h / 2;
          return [cx + rx * lx + ux * ly, cz + rz * lx + uz * ly];
        });
        polyStripe(g, pts, w, y, colr);
      }
    }
    x0 += adv;
  }
}

// דגימה לאורך קו שבור כל step מטר (כולל הקצוות) → [{x, z, tx, tz}]
export function samplePolyline(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue;
    const tx = (bx - ax) / L, tz = (bz - az) / L;
    for (let s = carry; s <= L + 1e-6; s += step) out.push({ x: ax + tx * s, z: az + tz * s, tx, tz });
    carry = step - ((L - carry) % step);
    if (carry >= step - 1e-6) carry = 0;
  }
  const last = pts[pts.length - 1], q = out[out.length - 1];
  if (q && Math.hypot(q.x - last[0], q.z - last[1]) > step * 0.4) out.push({ x: last[0], z: last[1], tx: q.tx, tz: q.tz });
  return out;
}

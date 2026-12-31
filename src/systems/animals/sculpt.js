// בעלי החיים — פיסול (r8-herd, 3.5): אחרי שהחלקים נמשכו, מאחים אותם לגוף אחד.
//   muscles — כיפות ושקעים בעור (שרירים, מפרקים, לחי): הקודקודים זזים, וההצללה האפויה מתעגלת סביבם
//   weld    — במקום שבו שני חלקים נפגשים (צוואר־גוף, רגל־גוף) יש מעבר חלק: גם המקום וגם הנורמלים מתמזגים, ובלי קו תפר
// הכול בזמן הבנייה בלבד: אותם קודקודים, אותו חומר, ואין שום עלות בזמן הציור.
import { clamp, ss, normals, isThin } from './kit.js';

const sm = (d, k) => { const h = Math.max(0, k - Math.abs(d)) / k; return (h * h * k) / 4; }; // כמה המיזוג מתרומם מעל שני המשטחים

// חלק: שרשרת חתכים אליפטיים [z, y, חצי עובי במישור הצד, חצי רוחב, x] → מקטעים מוכנים לחישוב, ותיבה שמחוץ לה אין מה לחשב
function chain(T, lim) {
  const n = T.length - 1, S = new Float64Array(n * 11), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) { const p = T[i], q = T[i + 1], ax = p[4] || 0, ux = (q[4] || 0) - ax, uy = q[1] - p[1], uz = q[0] - p[0]; S.set([ax, p[1], p[0], ux, uy, uz, 1 / (ux * ux + uy * uy + uz * uz || 1e-9), p[2], q[2] - p[2], p[3], q[3] - p[3]], i * 11); }
  for (const p of T) { const r = Math.max(p[2], p[3]) + lim, c = [p[4] || 0, p[1], p[0]]; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], c[k] - r); b[k + 3] = Math.max(b[k + 3], c[k] + r); } }
  return { S, n, b };
}
// מרחק מסומן (בקירוב) מחלק; רחוק מהתיבה — "הרבה"
function dist({ S, n, b }, x, y, z) {
  if (x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) return 1e9;
  let best = 1e9;
  for (let i = 0, o = 0; i < n; i++, o += 11) {
    const ex = x - S[o], ey = y - S[o + 1], ez = z - S[o + 2]; let t = (ex * S[o + 3] + ey * S[o + 4] + ez * S[o + 5]) * S[o + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t;
    let r = S[o + 7] + S[o + 8] * t, w = S[o + 9] + S[o + 10] * t; if (r < 0.002) r = 0.002; if (w < 0.002) w = 0.002;
    const dx = ex - S[o + 3] * t, dy = ey - S[o + 4] * t, dz = ez - S[o + 5] * t, p2 = (dy * dy + dz * dz) / (r * r), x2 = (dx * dx) / (w * w), q = Math.sqrt(p2 + x2);
    const d = q < 1e-4 ? -Math.min(r, w) : (q * (q - 1)) / Math.sqrt(p2 / (r * r) + x2 / (w * w)); if (d < best) best = d;
  }
  return best;
}

/**
 * m — Body. parts: ‏[{ s, e (טווח קודקודים), A, B (טבלאות), k? (רוחב המעבר, מ'), solid? (לא זז, רק משפיע) }]
 * o: muscles ‏[[x, y, z, rx, ry, rz, גובה, הצללה? (0–1)], …] (סימטרי בציר x; גובה שלילי — שקע), k, ao (0–1), aoR (מ')
 */
export function sculpt(m, parts, o = {}) {
  const nv = m.a.length / 3, M = o.muscles || [], k0 = o.k || 0.08, ao = o.ao ?? 0.5, aoR = o.aoR || k0 * 1.3, sameB = m.a.every((v, i) => v === m.b[i]);
  const lift = new Float32Array(nv), shade = new Float32Array(nv).fill(1);
  for (const p of parts) if (!p.solid) for (let i = p.s; i < p.e; i++) {
    const x = Math.abs(m.a[i * 3]), y = m.a[i * 3 + 1], z = m.a[i * 3 + 2]; let h = 0, s = 0;
    for (const q of M) { if (q[8] && q[8] !== p.name) continue; const d2 = ((x - q[0]) / q[3]) ** 2 + ((y - q[1]) / q[4]) ** 2 + ((z - q[2]) / q[5]) ** 2; if (d2 > 2.2) continue; const t = Math.max(0, 1 - d2), g = q[7] ?? 0.12, r = Math.sqrt(d2) - 1; h += q[6] * t * t * (3 - 2 * t); s += q[6] < 0 ? -1.6 * g * t : g * (0.45 * t - Math.exp(-(r * r) / 0.05)); }
    lift[i] = h; shade[i] = Math.max(0.45, 1 + s);
  }
  for (const pose of sameB ? ['a'] : ['a', 'b']) {
    const P = m[pose], N = normals(P, m.i), out = P.slice(), G = new Float32Array(nv * 4); // G — הנורמל של השכן ומשקלו
    for (let i = 0; i < nv; i++) if (lift[i]) for (let c = 0; c < 3; c++) out[i * 3 + c] += N[i * 3 + c] * lift[i];
    for (const p of parts) if (!p.solid) {
      const others = parts.filter((q) => q !== p && !(p.skip || []).includes(q.name)).map((q) => chain(q[pose === 'a' ? 'A' : 'B'] || q.A, (p.k || k0) + aoR)), k = p.k || k0;
      const D = (x, y, z) => { let d = 1e9; x = Math.abs(x); for (const T of others) { const e = dist(T, x, y, z); if (e < 1e8) d = d > 1e8 ? e : Math.min(d, e) - sm(d - e, k * 0.6); } return d; };
      for (let i = p.s; i < p.e; i++) {
        const x = out[i * 3], y = out[i * 3 + 1], z = out[i * 3 + 2], d = D(x, y, z), nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        if (d > 1e8) continue;
        if (pose === 'a' && ao) { const q = D(x + nx * aoR, y + ny * aoR, z + nz * aoR); shade[i] *= 1 - ao * (1 - ss(-aoR * 0.2, aoR, q)) * ss(-k, 0, d); }
        if (Math.abs(d) >= k) continue;
        const e = k * 0.02, g = [D(x + e, y, z) - d, D(x, y + e, z) - d, D(x, y, z + e) - d], l = Math.hypot(...g) || 1, w = 0.5 - (0.5 * d) / k, h = sm(d, k);
        G[i * 4] = g[0] / l; G[i * 4 + 1] = g[1] / l; G[i * 4 + 2] = g[2] / l; G[i * 4 + 3] = w;
        const v = [nx + (g[0] / l - nx) * w, ny + (g[1] / l - ny) * w, nz + (g[2] / l - nz) * w], q = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) out[i * 3 + c] += (v[c] / q) * h;
      }
    }
    m[pose] = out; (m.soft || (m.soft = {}))[pose] = G; if (sameB) { m.b = out.slice(); m.soft.b = G; }
  }
  for (const p of parts) if (!p.solid) for (let i = p.s; i < p.e; i++) { const s = Math.min(1.12, shade[i]), c = i * 4; if (m.c[c + 3] < 0.25) m.c[c + 2] = clamp(m.c[c + 2] * s); else for (let q = 0; q < 3; q++) m.c[c + q] = clamp(m.c[c + q] * s); }
  return m;
}

/** שיער מסורק: הנורמלים של קודקודים s…e נוטים לכיוון אחד (fn(x, y, z) → כיוון), כדי שקווצות שכנות יוארו כמשטח רך ולא כקרשים */
export function comb(m, s, e, w, fn) {
  if (isThin()) return; if (!m.soft) m.soft = { a: new Float32Array(0), b: new Float32Array(0) };
  for (const k of ['a', 'b']) { const P = m[k], G = new Float32Array(m.n * 4); G.set(m.soft[k]); for (let i = s; i < e; i++) { const d = fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), l = Math.hypot(...d) || 1; G[i * 4] = d[0] / l; G[i * 4 + 1] = d[1] / l; G[i * 4 + 2] = d[2] / l; G[i * 4 + 3] = w; } m.soft[k] = G; }
}

/** טבלת התנוחה השנייה לטבלה צפופה יותר: old/J — הטבלה הישנה והמקום [z, y] שלה בתנוחה B, לפי הגובה */
export function remap(T, old, J) {
  return T.map((s) => { let i = 0; while (i < old.length - 2 && s[1] < old[i + 1][1]) i++; const t = clamp((old[i][1] - s[1]) / (old[i][1] - old[i + 1][1] || 1)); return [J[i][0] + (J[i + 1][0] - J[i][0]) * t, J[i][1] + (J[i + 1][1] - J[i][1]) * t, s[2], s[3], s[4] || 0]; });
}

/**
 * לוח שריון (צב): מצולע [[x, z], …] על המשטח H(x, z) → y, מורם מעט מעליו, עם שוליים שיורדים אל החריץ שבין הלוחות.
 * מחזיר { P: [[x, y, z, e]…], I } — e: ‏0 במרכז … 1 בשפה. lift — כמה הוא בולט, gap — הרווח מהשכן (מ')
 */
export function scute(poly, H, lift, gap, k = 2) {
  const L = [], n = poly.length, cx = poly.reduce((a, p) => a + p[0], 0) / n, cz = poly.reduce((a, p) => a + p[1], 0) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = poly[i], b = poly[(i + 1) % n], t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x - cx, z - cz) || 1, f = (d - gap) / d; L.push([cx + (x - cx) * f, cz + (z - cz) * f]); }
  const N = L.length, P = [[cx, H(cx, cz) + lift * 1.15, cz, 0]], I = [];
  for (const [t, q] of [[0.55, 1], [0.88, 0.8], [1, -0.25]]) for (const [x, z] of L) { const X = cx + (x - cx) * t, Z = cz + (z - cz) * t; P.push([X, H(X, Z) + lift * q, Z, t]); }
  for (let j = 0; j < N; j++) { const b = (j + 1) % N; I.push(0, 1 + b, 1 + j); for (let r = 0; r < 2; r++) { const o = 1 + r * N; I.push(o + j, o + b, o + N + j, o + b, o + N + b, o + N + j); } }
  const area = L.reduce((a, p, i) => a + p[0] * L[(i + 1) % N][1] - L[(i + 1) % N][0] * p[1], 0); if (area < 0) for (let i = 0; i < I.length; i += 3) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; } // תמיד כלפי מעלה
  return { P, I };
}
/** 13 הלוחות של שריון צב: zs — הגבולות של שורת האמצע (6), zc — של שורות הצד (5), w(z) — חצי רוחב שורת האמצע, W(z) — חצי רוחב השריון */
export function carapace(zs, zc, w, W) {
  const L = [];
  for (let i = 0; i < 5; i++) { const a = zs[i], b = zs[i + 1], m = (a + b) / 2, k = 1.16; L.push([[-w(a), a], [w(a), a], [w(m) * k, m], [w(b), b], [-w(b), b], [-w(m) * k, m]]); }
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const a = zc[i], b = zc[i + 1], m = zs[i + 1], q = (z) => W(z) * 0.93; L.push([[s * w((zs[i] + zs[i + 1]) / 2) * 1.16, Math.min(a, (zs[i] + zs[i + 1]) / 2)], [s * q(a), a], [s * q((a + b) / 2), (a + b) / 2], [s * q(b), b], [s * w((zs[i + 1] + zs[i + 2]) / 2) * 1.16, Math.max(b, (zs[i + 1] + zs[i + 2]) / 2)], [s * w(m), m]]); }
  return L;
}

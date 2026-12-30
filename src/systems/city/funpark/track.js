// מסלולי הנסיעה של הפארק (r8-park): רכבת ההרים, מגלשת המים והרכבת הקטנה — בלי three, אותו קוד במשחק ובבדיקות.
// מסלול נבנה מקטעים (ישר, קשת, לולאה אנכית) עם גובה לאורך הדרך, ומוחלק ב-B-spline ממעלה 3 (העיקול רציף — בלי מכות).
// לכל נקודה: מקום, כיוון, "למעלה" (כולל הטיה בעיקול) ומהירות מחושבת מהגובה (אנרגיה + חיכוך + שרשרת + בלמים).
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** parts: { L } ישר · { r, a } קשת אופקית (a במעלות, חיובי = ימינה) · { loop: r, side } לולאה אנכית שיוצאת side מ' הצידה.
 *  y בכל קטע — הגובה בסופו (מעבר חלק); start: { x, y, z, h } — h: 0 צפון (‎-Z), 90 מזרח */
export function layPath(start, parts, step = 3) {
  const P = []; // {x,y,z,rx,rz,tag}
  let { x, y, z } = start, h = (start.h * Math.PI) / 180;
  const put = (tag) => P.push({ x, y, z, rx: Math.cos(h), rz: Math.sin(h), tag });
  put(parts[0].tag || '');
  for (const q of parts) {
    const y0 = y, y1 = q.y == null ? y : q.y;
    if (q.loop) { // לולאה אנכית בצורת טיפה: העיקול רך בכניסה (מהר) וחד למעלה (לאט)
      const R = q.loop, c = 0.5, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), x0 = x, z0 = z;
      let f = 0, u = 0, a = 0, l = 0; const D = 0.05, all = (2 * Math.PI * R) / Math.sqrt(1 - c * c);
      let next = step * 0.8;
      while (a < 2 * Math.PI) {
        a += (D / R) * (1 - c * Math.cos(a)); f += Math.cos(a) * D; u += Math.sin(a) * D; l += D;
        if (l >= next || a >= 2 * Math.PI) { next += step * 0.8; const t = Math.min(1, l / all), s = t * t * (3 - 2 * t); x = x0 + fx * f + rx * s * (q.side || 0); z = z0 + fz * f + rz * s * (q.side || 0); y = y0 + u; put(q.tag || 'loop'); }
      }
      y = y0;
      continue;
    }
    const L = q.L != null ? q.L : (Math.abs(q.a) * Math.PI / 180) * q.r, n = Math.max(1, Math.round(L / step)), dh = q.a ? ((q.a * Math.PI) / 180) / n : 0, ds = L / n;
    for (let i = 1; i <= n; i++) {
      const hm = h + dh / 2; // מיתר
      x += Math.sin(hm) * ds; z -= Math.cos(hm) * ds; h += dh;
      const t = i / n;
      y = q.ease === 'lin' ? lerp(y0, y1, t) : lerp(y0, y1, t * t * (3 - 2 * t));
      if (q.hump) y += q.hump * Math.sin(Math.PI * t) ** 2;
      put(q.tag || '');
    }
  }
  const e = P[P.length - 1]; // הסגירה: השגיאה מתחלקת לאורך כל המסלול
  const err = { x: P[0].x - e.x, y: P[0].y - e.y, z: P[0].z - e.z };
  P.gap = Math.hypot(err.x, err.y, err.z);
  P.forEach((p, i) => { const t = i / (P.length - 1); p.x += err.x * t; p.y += err.y * t; p.z += err.z * t; });
  P.pop();
  return P;
}

/** P סגור → דגימות צפופות: Float64Array לכל שדה, במרחק ds קבוע */
export function smoothPath(P, ds = 0.5, opts = {}) {
  const n = P.length, raw = [], SUB = 12;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], c = P[(i + 2) % n], d = P[(i + 3) % n];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB, t2 = t * t, t3 = t2 * t;
      const w0 = (1 - 3 * t + 3 * t2 - t3) / 6, w1 = (4 - 6 * t2 + 3 * t3) / 6, w2 = (1 + 3 * t + 3 * t2 - 3 * t3) / 6, w3 = t3 / 6;
      const m = (f) => a[f] * w0 + b[f] * w1 + c[f] * w2 + d[f] * w3;
      raw.push([m('x'), m('y'), m('z'), m('rx'), m('rz'), (t < 0.5 ? b : c).tag]);
    }
  }
  const cum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  const L = cum[raw.length], N = Math.round(L / ds), d = L / N;
  const T = { N, L, ds: d, x: new Float64Array(N), y: new Float64Array(N), z: new Float64Array(N), t: new Float64Array(N * 3), u: new Float64Array(N * 3), r: new Float64Array(N * 3), v: new Float64Array(N), T: new Float64Array(N + 1), bank: new Float64Array(N), g: new Float64Array(N), tag: new Array(N) };
  let j = 0; const R0 = new Float64Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = i * d; while (cum[j + 1] < s) j++;
    const k = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[(j + 1) % raw.length];
    T.x[i] = lerp(a[0], b[0], k); T.y[i] = lerp(a[1], b[1], k); T.z[i] = lerp(a[2], b[2], k); R0[i * 2] = lerp(a[3], b[3], k); R0[i * 2 + 1] = lerp(a[4], b[4], k); T.tag[i] = k < 0.5 ? a[5] : b[5];
  }
  for (let i = 0; i < N; i++) {
    const p = (i + N - 1) % N, q = (i + 1) % N; let tx = T.x[q] - T.x[p], ty = T.y[q] - T.y[p], tz = T.z[q] - T.z[p]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    T.t[i * 3] = tx; T.t[i * 3 + 1] = ty; T.t[i * 3 + 2] = tz;
    let rx = R0[i * 2], ry = 0, rz = R0[i * 2 + 1]; const c = rx * tx + rz * tz; rx -= c * tx; ry -= c * ty; rz -= c * tz; const m = Math.hypot(rx, ry, rz) || 1;
    T.r[i * 3] = rx / m; T.r[i * 3 + 1] = ry / m; T.r[i * 3 + 2] = rz / m;
  }
  speeds(T, opts);
  banks(T, opts);
  return T;
}

// המהירות: chain — מהירות השרשרת / הנעה בקטעים מתויגים 'lift' ו-'station'; brake — יעד המהירות בקטע 'brake'
function speeds(T, o) {
  const { N, ds } = T, lift = o.lift || 4, st = o.station || 2.2, br = o.brake || 4, drag = o.drag == null ? 0.0011 : o.drag, roll = o.roll == null ? 0.011 : o.roll, min = o.min || 1.6, cap = o.cap || 99;
  let v = st;
  for (let turn = 0; turn < 2; turn++) for (let i = 0; i < N; i++) {
    const tag = T.tag[i], dy = T.y[(i + 1) % N] - T.y[i];
    if (tag === 'basin') v = lerp(v, o.basin || 1.5, 1 - Math.exp(-0.3 * ds)); // המים עוצרים את הסירה
    else if (tag === 'station') v = lerp(v, st, 0.06 * ds * 2);
    else if (tag === 'lift') v = v > lift ? Math.max(lift, v - 0.6 * ds) : Math.min(lift, v + 0.5 * ds);
    else { v = Math.sqrt(Math.max(min * min, v * v - 2 * G * dy - 2 * (roll * G + drag * v * v) * ds)); if (tag === 'brake') v = Math.max(Math.min(v, br), Math.sqrt(Math.max(0, v * v - 2 * 5.5 * ds))); v = Math.min(v, cap); }
    T.v[i] = v;
  }
  T.T[0] = 0; for (let i = 0; i < N; i++) T.T[i + 1] = T.T[i] + ds / Math.max(0.4, (T.v[i] + T.v[(i + 1) % N]) / 2);
}

// ההטיה: מאזנת את הכוח הצידי; הלולאה — בלי הטיה (ה"ימין" קבוע). g — הכוח שמרגישים (ליציבות הנוסעים ולבדיקה)
function banks(T, o) {
  const { N, ds } = T, B = new Float64Array(N), max = ((o.maxBank == null ? 70 : o.maxBank) * Math.PI) / 180, W = Math.max(1, Math.round((o.bankSoft || 5) / ds)), A = [0, 0, 0];
  const acc = (i) => { const p = (i + N - 2) % N, q = (i + 2) % N, v2 = T.v[i] * T.v[i]; for (let k = 0; k < 3; k++) A[k] = (v2 * (T.t[q * 3 + k] - T.t[p * 3 + k])) / (4 * ds); return A; };
  for (let i = 0; i < N; i++) { const a = acc(i), tag = T.tag[i]; const lat = a[0] * T.r[i * 3] + a[1] * T.r[i * 3 + 1] + a[2] * T.r[i * 3 + 2]; B[i] = tag === 'loop' || tag === 'station' || tag === 'lift' ? 0 : clamp(Math.atan2(lat, G) * (o.bankK || 1), -max, max); }
  for (let pass = 0; pass < 3; pass++) { const C = B.slice(); let s = 0; for (let k = -W; k <= W; k++) s += C[(k + N * 2) % N]; for (let i = 0; i < N; i++) { B[i] = s / (2 * W + 1); s += C[(i + W + 1) % N] - C[(i - W + N * 2) % N]; } }
  for (let i = 0; i < N; i++) {
    const c = Math.cos(B[i]), s = Math.sin(B[i]), I = i * 3, tx = T.t[I], ty = T.t[I + 1], tz = T.t[I + 2], rx = T.r[I], ry = T.r[I + 1], rz = T.r[I + 2];
    const ux = ry * tz - rz * ty, uy = rz * tx - rx * tz, uz = rx * ty - ry * tx; // r × t = למעלה
    T.u[I] = ux * c + rx * s; T.u[I + 1] = uy * c + ry * s; T.u[I + 2] = uz * c + rz * s;
    T.r[I] = rx * c - ux * s; T.r[I + 1] = ry * c - uy * s; T.r[I + 2] = rz * c - uz * s;
    T.bank[i] = B[i];
    const a = acc(i); T.g[i] = (a[0] * T.u[I] + (a[1] + G) * T.u[I + 1] + a[2] * T.u[I + 2]) / G;
  }
}

/** הנקודה במרחק s (מ') לאורך המסלול */
export function trackAt(T, s, out) {
  s = ((s % T.L) + T.L) % T.L; const f = s / T.ds, i = Math.floor(f) % T.N, j = (i + 1) % T.N, k = f - Math.floor(f), I = i * 3, J = j * 3;
  out.x = lerp(T.x[i], T.x[j], k); out.y = lerp(T.y[i], T.y[j], k); out.z = lerp(T.z[i], T.z[j], k); out.v = lerp(T.v[i], T.v[j], k); out.tag = T.tag[i]; out.i = i;
  out.tx = lerp(T.t[I], T.t[J], k); out.ty = lerp(T.t[I + 1], T.t[J + 1], k); out.tz = lerp(T.t[I + 2], T.t[J + 2], k);
  out.ux = lerp(T.u[I], T.u[J], k); out.uy = lerp(T.u[I + 1], T.u[J + 1], k); out.uz = lerp(T.u[I + 2], T.u[J + 2], k);
  out.rx = lerp(T.r[I], T.r[J], k); out.ry = lerp(T.r[I + 1], T.r[J + 1], k); out.rz = lerp(T.r[I + 2], T.r[J + 2], k);
  return out;
}
/** זמן (שניות מתחילת המסלול) → מרחק, לפי טבלת הזמנים */
export function distAt(T, t) {
  const A = T.T, N = T.N, all = A[N]; t = ((t % all) + all) % all; let a = 0, b = N;
  while (b - a > 1) { const m = (a + b) >> 1; if (A[m] <= t) a = m; else b = m; }
  return (a + (t - A[a]) / (A[b] - A[a] || 1)) * T.ds;
}
export const timeAt = (T, s) => { s = ((s % T.L) + T.L) % T.L; const f = s / T.ds, i = Math.floor(f); return lerp(T.T[i], T.T[i + 1], f - i); };

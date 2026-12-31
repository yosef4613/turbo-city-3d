// פנים (הקניון והעסקים) — בונה גאומטריה מהיר: מערכים מוקלדים שגדלים, אינדקסים, ותכונות דחוסות (צבע 4 בתים, סוג חומר
// ופרמטרים 4 בתים, UV ‏16 ביט). רשת אחת = קריאת ציור אחת. מחליף את הבונה של הבית (home/geom.js) שיצר מטריצה לכל קופסה.
// תכונות לקודקוד: position · normal (i8) · color (sRGB + AO ב-a) · aK [סוג חומר, פרמטר, זוהר, —] · uv (אטלס הסחורה / השלטים)
import * as THREE from 'three';

const COL = new Map();
/** '#rrggbb' → [r,g,b] ‏0..255 (sRGB, השיידר ממיר ללינארי) */
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = COL.get(c);
  if (!v) { const h = String(c).replace('#', ''); const s = h.length === 3 ? h.replace(/./g, '$&$&') : h; const n = parseInt(s, 16) || 0; v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; COL.set(c, v); }
  return v;
}
/** הבהרה/הכהיה: shade('#aabbcc', 1.2) */
export function shade(c, k) { const [r, g, b] = rgb(c), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return [f(r), f(g), f(b)]; }
export function mixc(a, b, t) { const x = rgb(a), y = rgb(b); return [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * t)); }

export function createGeo(cap = 60000) {
  let P = new Float32Array(cap * 3), N = new Int8Array(cap * 4), C = new Uint8Array(cap * 4), KA = new Uint8Array(cap * 4), UV = new Uint16Array(cap * 2);
  let I = new Uint32Array(cap * 2);
  let nv = 0, ni = 0;
  // המעבר למערכת מקומית: סיבוב סביב y והזזה (ערימה)
  let T = { x: 0, y: 0, z: 0, c: 1, s: 0, r: 0 };
  const stack = [];
  function grow(n) {
    if ((nv + n) * 3 > P.length) {
      const m = Math.max(nv + n, Math.ceil(P.length / 3 * 1.7));
      const g = (A, k) => { const B = new A.constructor(m * k); B.set(A.subarray(0, nv * k)); return B; };
      P = g(P, 3); N = g(N, 4); C = g(C, 4); KA = g(KA, 4); UV = g(UV, 2);
    }
    if (ni + n * 2 > I.length) { const B = new Uint32Array(Math.ceil((ni + n * 2) * 1.7)); B.set(I.subarray(0, ni)); I = B; }
  }
  function v(x, y, z, nx, ny, nz, c, ao, k, p = 0, e = 0, u = 0, w = 0) {
    const i3 = nv * 3, i4 = nv * 4;
    P[i3] = T.x + x * T.c + z * T.s; P[i3 + 1] = T.y + y; P[i3 + 2] = T.z - x * T.s + z * T.c;
    N[i4] = (nx * T.c + nz * T.s) * 127; N[i4 + 1] = ny * 127; N[i4 + 2] = (-nx * T.s + nz * T.c) * 127;
    C[i4] = c[0]; C[i4 + 1] = c[1]; C[i4 + 2] = c[2]; C[i4 + 3] = ao < 0 ? 0 : ao > 1 ? 255 : ao * 255;
    KA[i4] = k; KA[i4 + 1] = p; KA[i4 + 2] = e;
    UV[nv * 2] = u * 65535; UV[nv * 2 + 1] = w * 65535;
    return nv++;
  }
  function tri(a, b, c) { I[ni++] = a; I[ni++] = b; I[ni++] = c; }
  // מרובע מ-4 נקודות (נגד השעון מול הנורמל). ao — מספר או [4]
  function quad(p0, p1, p2, p3, n, c, k, ao = 1, o = null) {
    grow(4);
    const cc = rgb(c), a = typeof ao === 'number' ? null : ao, uv = o && o.uv, p = (o && o.p) || 0, e = (o && o.e) || 0;
    const q = nv;
    v(p0[0], p0[1], p0[2], n[0], n[1], n[2], cc, a ? a[0] : ao, k, p, e, uv ? uv[0] : 0, uv ? uv[1] : 0);
    v(p1[0], p1[1], p1[2], n[0], n[1], n[2], cc, a ? a[1] : ao, k, p, e, uv ? uv[2] : 0, uv ? uv[1] : 0);
    v(p2[0], p2[1], p2[2], n[0], n[1], n[2], cc, a ? a[2] : ao, k, p, e, uv ? uv[2] : 0, uv ? uv[3] : 0);
    v(p3[0], p3[1], p3[2], n[0], n[1], n[2], cc, a ? a[3] : ao, k, p, e, uv ? uv[0] : 0, uv ? uv[3] : 0);
    tri(q, q + 1, q + 2); tri(q, q + 2, q + 3);
  }
  // קופסה לפי גבולות. ao — הצללה אפויה: בתחתית aoB ולמעלה aoT (ברירת מחדל: מעט כהה למטה — נותן נפח גם ב-low)
  // skip: מחרוזת מהאותיות l r t b f k (שמאל ‎-x, ימין ‎+x, למעלה, למטה, קדימה ‎-z, אחורה ‎+z). ברירת מחדל: בלי תחתית כשהיא על הרצפה
  function box(x0, y0, z0, x1, y1, z1, c, k = 0, o = null) {
    if (x0 > x1) { const t = x0; x0 = x1; x1 = t; } if (z0 > z1) { const t = z0; z0 = z1; z1 = t; } if (y0 > y1) { const t = y0; y0 = y1; y1 = t; }
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    const skip = (o && o.skip) || (y0 <= 0.02 ? 'b' : ''), p = (o && o.p) || 0, e = (o && o.e) || 0;
    const tall = Math.min(1, (y1 - y0) / 0.5);
    const B = o && o.aoB != null ? o.aoB : y0 <= 0.03 ? 1 - 0.42 * tall : 1 - 0.18 * tall, U = o && o.aoT != null ? o.aoT : 1;
    const cc = rgb(c), top = o && o.top ? rgb(o.top) : cc;
    grow(24);
    const f = (a, b, c2, d, n, col, aa, ab, ac, ad) => {
      const q = nv;
      v(a[0], a[1], a[2], n[0], n[1], n[2], col, aa, k, p, e); v(b[0], b[1], b[2], n[0], n[1], n[2], col, ab, k, p, e);
      v(c2[0], c2[1], c2[2], n[0], n[1], n[2], col, ac, k, p, e); v(d[0], d[1], d[2], n[0], n[1], n[2], col, ad, k, p, e);
      tri(q, q + 1, q + 2); tri(q, q + 2, q + 3);
    };
    if (!skip.includes('r')) f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], cc, B, B, U, U);
    if (!skip.includes('l')) f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], cc, B, B, U, U);
    if (!skip.includes('t')) f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top, U, U, U, U);
    if (!skip.includes('b')) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], cc, B * 0.8, B * 0.8, B * 0.8, B * 0.8);
    if (!skip.includes('k')) f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], cc, B, B, U, U);
    if (!skip.includes('f')) f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], cc, B, B, U, U);
  }
  // גליל אנכי: רדיוס למטה r, למעלה r2; o.caps ‏'t' / 'b' / 'tb' / ''
  function cyl(x, y0, z, r, h, c, k = 0, o = null) {
    const seg = (o && o.seg) || 10, r2 = o && o.r2 != null ? o.r2 : r, caps = o && o.caps != null ? o.caps : 't', p = (o && o.p) || 0, e = (o && o.e) || 0;
    const B = o && o.aoB != null ? o.aoB : y0 <= 0.03 ? 1 - 0.42 * Math.min(1, h / 0.5) : 1 - 0.15 * Math.min(1, h / 0.5), U = o && o.aoT != null ? o.aoT : 1;
    const cc = rgb(c), top = o && o.top ? rgb(o.top) : cc, sl = (r - r2) / Math.max(h, 1e-4), y1 = y0 + h;
    grow((seg + 1) * 2 + seg * 2 + 4);
    const q = nv;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), l = Math.hypot(1, sl);
      v(x + ca * r, y0, z + sa * r, ca / l, sl / l, sa / l, cc, B, k, p, e); v(x + ca * r2, y1, z + sa * r2, ca / l, sl / l, sa / l, cc, U, k, p, e);
    }
    for (let i = 0; i < seg; i++) { const a = q + i * 2; tri(a, a + 1, a + 3); tri(a, a + 3, a + 2); }
    const cap = (yy, rr, ny, col, ao) => {
      const m = nv; v(x, yy, z, 0, ny, 0, col, ao, k, p, e);
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; v(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, 0, ny, 0, col, ao, k, p, e); }
      for (let i = 0; i < seg; i++) { const a = m + 1 + i, b = m + 1 + (i + 1) % seg; if (ny > 0) tri(m, b, a); else tri(m, a, b); }
    };
    if (caps.includes('t') && r2 > 1e-3) cap(y1, r2, 1, top, U);
    if (caps.includes('b') && r > 1e-3) cap(y0, r, -1, cc, B * 0.8);
  }
  // מוט בין שתי נקודות
  function rod(a, b, r, c, k = 0, o = null) {
    const seg = (o && o.seg) || 5, cc = rgb(c), ao = (o && o.ao) || 0.95, p = (o && o.p) || 0, e = (o && o.e) || 0;
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz); if (L < 1e-4) return;
    dx /= L; dy /= L; dz /= L;
    let ux, uy, uz; if (Math.abs(dy) < 0.9) { ux = dz; uy = 0; uz = -dx; } else { ux = 1; uy = 0; uz = 0; }
    let wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux; const wl = Math.hypot(wx, wy, wz); wx /= wl; wy /= wl; wz /= wl;
    ux = wy * dz - wz * dy; uy = wz * dx - wx * dz; uz = wx * dy - wy * dx;
    grow((seg + 1) * 2);
    const q = nv;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t), nx = ux * ca + wx * sa, ny = uy * ca + wy * sa, nz = uz * ca + wz * sa;
      v(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, cc, ao, k, p, e); v(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, cc, ao, k, p, e);
    }
    for (let i = 0; i < seg; i++) { const j = q + i * 2; tri(j, j + 3, j + 1); tri(j, j + 2, j + 3); }
  }
  // כדור / אליפסואיד (פרות, כדורי אור, צמחים)
  function ball(x, y, z, r, c, k = 0, o = null) {
    const sx = (o && o.sx) || 1, sy = (o && o.sy) || 1, sz = (o && o.sz) || 1, su = (o && o.seg) || 7, sv = (o && o.rings) || 5, cc = rgb(c), p = (o && o.p) || 0, e = (o && o.e) || 0;
    const y0 = o && o.half ? 0.5 : 1; // half — חצי עליון בלבד
    grow((su + 1) * (sv + 1));
    const q = nv;
    for (let j = 0; j <= sv; j++) { const f = j / sv * Math.PI * y0, sf = Math.sin(f), cf = Math.cos(f); for (let i = 0; i <= su; i++) { const a = i / su * Math.PI * 2, nx = Math.cos(a) * sf, nz = Math.sin(a) * sf; v(x + nx * r * sx, y + cf * r * sy, z + nz * r * sz, nx, cf, nz, cc, 0.68 + 0.32 * (cf * 0.5 + 0.5), k, p, e); } }
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) { const a = q + j * (su + 1) + i, b = a + su + 1; tri(a, a + 1, b + 1); tri(a, b + 1, b); }
  }
  // טבעת אופקית / צינור עגול (שפת אגן, נברשת)
  function torus(x, y, z, R, r, c, k = 0, o = null) {
    const n = (o && o.seg) || 28; let p = [x + R, y, z];
    for (let i = 1; i <= n; i++) { const a = i / n * Math.PI * 2, q = [x + Math.cos(a) * R, y, z + Math.sin(a) * R]; rod(p, q, r, c, k, { seg: (o && o.tube) || 5, e: o && o.e, p: o && o.p }); p = q; }
  }
  return {
    quad, box, cyl, rod, ball, torus, rgb,
    /** משולשים מוכנים: n קודקודים, fn(i, put) */
    soup(n, fn) { grow(n); const q = nv; for (let i = 0; i < n; i++) fn(i, v); for (let i = 0; i < n; i += 3) tri(q + i, q + i + 1, q + i + 2); },
    /** מערכת מקומית: (x, y, z) וסיבוב r סביב y (r חיובי — כמו rotation.y של three) */
    push(x = 0, y = 0, z = 0, r = 0) {
      stack.push(T);
      const c = Math.cos(r), s = Math.sin(r);
      T = { x: T.x + x * T.c + z * T.s, y: T.y + y, z: T.z - x * T.s + z * T.c, c: T.c * c - T.s * s, s: T.s * c + T.c * s, r: T.r + r };
    },
    pop() { T = stack.pop() || T; },
    // נקודה/זווית מקומית → של הרשת
    pt: (x, z) => [T.x + x * T.c + z * T.s, T.z - x * T.s + z * T.c],
    rot: () => T.r, y0: () => T.y,
    get tris() { return ni / 3; }, get verts() { return nv; },
    build() { const it = this.buildSteps(); let r; do r = it.next(); while (!r.done); return r.value; },
    // בצעדים: כל מאגר — צעד (רשת גדולה: מיליוני מספרים). תיבת הגבול — מתוך סריקה אחת
    * buildSteps() {
      const g = new THREE.BufferGeometry(), A = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a.slice(0, nv * k), k, norm));
      A('position', P, 3, false); yield; A('normal', N, 4, true); A('color', C, 4, true); yield; A('aK', KA, 4, false); A('uv', UV, 2, true); yield;
      g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(I.subarray(0, ni)) : I.slice(0, ni), 1)); yield;
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < nv * 3; i++) { const k = i % 3, q = P[i]; if (q < a[k]) a[k] = q; if (q > b[k]) b[k] = q; }
      g.boundingBox = new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      return g;
    },
  };
}

// הבתים מבפנים — הבונה, החומר והאור (r4-gfx-inside2). משותף לבית יוסף (house8/interior8.js) ולבית השכן (interior.js):
//  · createInside() — בונה מהיר עם אותן פונקציות כמו geom.js (quad, box, segBox, cyl, flat, prism, rod, at/push/pop), שכותב ישר את
//    המאפיינים של interior_surf: סוג חומר לכל קודקוד, מידות הפאה ל"שפה מעוגלת", ומידות שליליות לקירות ותקרות (הצללת פינות).
//    ועוד: soft (כרית — קופסה עם קצוות רכים), lathe (גוף סיבוב), ball, tri, quadC (צבע לכל פינה), pane (זכוכית שקופה), wall (קיר של חדר).
//  · INSIDE — חומר אחד וזכוכית אחת לשני הבתים, נשמרים לכל אורך המשחק (התוכנית לא מתקמפלת שוב).
import * as THREE from 'three';
import { K } from './geom.js';
import { SURF, createSurfMaterial, createSurfUniforms, applyBake } from '../../shared/interior_surf.js';

export { SURF };
// סוג חומר של interior_surf בתור k של הבונה: S.marble, S.books…
export const S = Object.fromEntries(Object.entries(SURF).map(([k, v]) => [k, 100 + v]));

const KM = [];
KM[K.plain] = SURF.paint; KM[K.stone] = SURF.stone; KM[K.plaster] = SURF.plaster; KM[K.wood] = SURF.wood; KM[K.tile] = SURF.tile; KM[K.paving] = SURF.concrete;
KM[K.grass] = SURF.carpet; KM[K.fabric] = SURF.fabric; KM[K.metal] = SURF.metal; KM[K.glass] = SURF.glass; KM[K.roof] = SURF.concrete; KM[K.soil] = SURF.carpet;
KM[K.lamp] = SURF.glow; KM[K.lacquer] = SURF.paint; KM[K.marble] = SURF.marble; KM[K.leaf] = SURF.leaf; KM[K.asphalt] = SURF.rubber;
const GRAIN = new Uint8Array(64); for (const k of [SURF.wood, SURF.metal, SURF.chrome, SURF.gold]) GRAIN[k] = 1;

const COL = new Map();
function rgb(c) {
  let r = COL.get(c);
  if (!r) { const q = new THREE.Color(c); r = [q.r, q.g, q.b, 0]; const h = typeof c === 'number' ? c : q.getHex(); const R = (h >> 16) & 255, G = (h >> 8) & 255, B = h & 255; r[3] = R > G && G > B && R - B > 70 && R > 140 ? 2 : Math.min(R, G, B) > 165 ? 1 : 0; COL.set(c, r); }
  return r;
}

// מאגרי העבודה עוברים מקומה לקומה (reuse) ומשתחררים בסוף הבנייה (freeScratch)
let SCRATCH = null;
export const freeScratch = () => { SCRATCH = null; };
export function createInside(cap0 = 60000, reuse = false) {
  let cap = cap0, n = 0;
  const A = reuse && SCRATCH ? SCRATCH : { p: new Float32Array(cap * 3), n: new Float32Array(cap * 3), c: new Float32Array(cap * 3), f: new Float32Array(cap * 2), q: new Float32Array(cap * 4) };
  const glass = { p: [], a: [] };
  cap = A.p.length / 3; if (reuse) SCRATCH = null;
  function grow() { cap *= 2; for (const [k, s] of [['p', 3], ['n', 3], ['c', 3], ['f', 2], ['q', 4]]) { const o = new Float32Array(cap * s); o.set(A[k]); A[k] = o; } }
  // המטריצה הנוכחית: עמודות X, Y, Z, T
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const st = [];
  let cr = 1, cg = 1, cb = 1, k = 0, edge = 1;
  let lacq = SURF.paint; // למה K.lacquer הופך (חזיתות ארונות — עץ או צבע מבריק)
  function mat(c, kk) {
    const q = c && c.isColor ? [c.r, c.g, c.b, 0] : rgb(c); cr = q[0]; cg = q[1]; cb = q[2];
    k = kk >= 100 ? kk - 100 : kk === K.lacquer ? lacq : KM[kk] ?? 0;
    if (kk === K.metal) k = q[3] === 2 ? SURF.gold : q[3] === 1 ? SURF.chrome : SURF.metal;
  }
  const tx = (x, y, z) => m[0] * x + m[3] * y + m[6] * z + m[9], ty = (x, y, z) => m[1] * x + m[4] * y + m[7] * z + m[10], tz = (x, y, z) => m[2] * x + m[5] * y + m[8] * z + m[11];
  // קודקוד בעולם (כבר אחרי המטריצה)
  function vw(x, y, z, nx, ny, nz, u, v, su, sv, w) {
    if (n >= cap) grow();
    let i = n * 3; const { p, n: N, c, f, q } = A;
    p[i] = x; p[i + 1] = y; p[i + 2] = z; N[i] = nx; N[i + 1] = ny; N[i + 2] = nz; c[i] = cr; c[i + 1] = cg; c[i + 2] = cb;
    i = n * 2; f[i] = u; f[i + 1] = v; i = n * 4; q[i] = k; q[i + 1] = su; q[i + 2] = sv; q[i + 3] = w; n++;
  }
  // קודקוד מקומי בלי שפה (עיגולים, כריות)
  function vl(x, y, z, nx, ny, nz) {
    let X = m[0] * nx + m[3] * ny + m[6] * nz, Y = m[1] * nx + m[4] * ny + m[7] * nz, Z = m[2] * nx + m[5] * ny + m[8] * nz; const L = Math.hypot(X, Y, Z) || 1; X /= L; Y /= L; Z /= L;
    vw(tx(x, y, z), ty(x, y, z), tz(x, y, z), X, Y, Z, 0, 0, 0, 0, 0);
  }
  // פאה מלבנית לפי ארבע פינות בעולם (a→b רוחב, a→d גובה)
  function face(ax, ay, az, bx, by, bz, qx, qy, qz, dx, dy, dz, nx, ny, nz) {
    const su = Math.hypot(bx - ax, by - ay, bz - az), sv = Math.hypot(dx - ax, dy - ay, dz - az);
    let w = 0;
    if (GRAIN[k]) { if (Math.abs(ny) > 0.6) { const e = su >= sv; w = Math.abs(e ? bz - az : dz - az) > Math.abs(e ? bx - ax : dx - ax) ? 1 : 0; } else w = sv > su ? 1 : 0; }
    const Su = edge ? Math.max(0.011, su) : 0, Sv = edge ? Math.max(0.011, sv) : 0;
    vw(ax, ay, az, nx, ny, nz, 0, 0, Su, Sv, w); vw(bx, by, bz, nx, ny, nz, su, 0, Su, Sv, w); vw(qx, qy, qz, nx, ny, nz, su, sv, Su, Sv, w);
    vw(ax, ay, az, nx, ny, nz, 0, 0, Su, Sv, w); vw(qx, qy, qz, nx, ny, nz, su, sv, Su, Sv, w); vw(dx, dy, dz, nx, ny, nz, 0, sv, Su, Sv, w);
  }
  function quad(a, b, c, d, nn, col, kk) {
    mat(col, kk);
    let X = m[0] * nn[0] + m[3] * nn[1] + m[6] * nn[2], Y = m[1] * nn[0] + m[4] * nn[1] + m[7] * nn[2], Z = m[2] * nn[0] + m[5] * nn[1] + m[8] * nn[2]; const L = Math.hypot(X, Y, Z) || 1; X /= L; Y /= L; Z /= L;
    face(tx(a[0], a[1], a[2]), ty(a[0], a[1], a[2]), tz(a[0], a[1], a[2]), tx(b[0], b[1], b[2]), ty(b[0], b[1], b[2]), tz(b[0], b[1], b[2]), tx(c[0], c[1], c[2]), ty(c[0], c[1], c[2]), tz(c[0], c[1], c[2]), tx(d[0], d[1], d[2]), ty(d[0], d[1], d[2]), tz(d[0], d[1], d[2]), X, Y, Z);
  }
  // מרובע עם צבע לכל פינה (שמיים בתמונה)
  function quadC(a, b, c, d, nn, cols, kk = K.plain) {
    const V = [a, b, c, a, c, d], I = [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < 6; i++) { mat(cols[I[i]], kk); vl(V[i][0], V[i][1], V[i][2], nn[0], nn[1], nn[2]); }
  }
  function tri(a, b, c, nn, col, kk = K.plain) { mat(col, kk); for (const p of [a, b, c]) vl(p[0], p[1], p[2], nn[0], nn[1], nn[2]); }
  function box(w, h, d, x, y, z, c, kk = K.plain, ry = 0, skip = null) {
    if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return;
    mat(c, kk);
    const cs = Math.cos(ry), sn = Math.sin(ry), X = w / 2, Y = h / 2, Z = d / 2, cx = tx(x, y, z), cy = ty(x, y, z), cz = tz(x, y, z);
    // צירי הקופסה בעולם
    const ux = m[0] * cs - m[6] * sn, uy = m[1] * cs - m[7] * sn, uz = m[2] * cs - m[8] * sn, wx = m[0] * sn + m[6] * cs, wy = m[1] * sn + m[7] * cs, wz = m[2] * sn + m[8] * cs, vx = m[3], vy = m[4], vz = m[5];
    const F = (a, b, e, g, h1, i1, j, k1, l, o, p, q, nx, ny, nz) => { // 4 פינות בסימנים
      const f = (sx, sy, sz) => [cx + ux * sx * X + vx * sy * Y + wx * sz * Z, cy + uy * sx * X + vy * sy * Y + wy * sz * Z, cz + uz * sx * X + vz * sy * Y + wz * sz * Z];
      const P0 = f(a, b, e), P1 = f(g, h1, i1), P2 = f(j, k1, l), P3 = f(o, p, q);
      let NX = ux * nx + vx * ny + wx * nz, NY = uy * nx + vy * ny + wy * nz, NZ = uz * nx + vz * ny + wz * nz; const L = Math.hypot(NX, NY, NZ) || 1;
      face(P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], P2[0], P2[1], P2[2], P3[0], P3[1], P3[2], NX / L, NY / L, NZ / L);
    };
    if (!skip || !skip.px) F(1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1, 1, 0, 0);
    if (!skip || !skip.nx) F(-1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 0, 0);
    if (!skip || !skip.top) F(-1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1, 0, 1, 0);
    if (!skip || !skip.bottom) F(-1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1, 0, -1, 0);
    if (!skip || !skip.pz) F(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1, 0, 0, 1);
    if (!skip || !skip.nz) F(1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 0, 0, -1);
  }
  function segBox(ax, az, bx, bz, y0, y1, t, c, kk, skip = null) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L > 0.001) box(L, y1 - y0, t, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, c, kk, Math.atan2(-dz, dx), skip);
  }
  // גוף סיבוב סביב Y: פרופיל [[r, y, צבע?], …] מלמטה למעלה, נורמל חלק (שבירה חדה — לכפול נקודה)
  function lathe(x, y, z, prof, seg, c, kk = K.plain) {
    mat(c, kk);
    const N = prof.length, nr = [];
    for (let i = 0; i + 1 < N; i++) { const dr = prof[i + 1][0] - prof[i][0], dh = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dh); nr.push(l < 1e-6 ? null : [dh / l, -dr / l]); }
    const nv = (i) => { const a = nr[i - 1], b = nr[i]; return !a ? b : !b ? a : a[0] * b[0] + a[1] * b[1] < 0.3 ? null : [a[0] + b[0], a[1] + b[1]]; };
    for (let i = 0; i + 1 < N; i++) {
      if (!nr[i]) continue;
      if (prof[i][2] != null) mat(prof[i][2], kk);
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], n0 = nv(i) || nr[i], n1 = nv(i + 1) || nr[i];
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * 6.283185, b = ((s + 1) / seg) * 6.283185, ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(b), sc = Math.sin(b);
        const V = (r, h, q, C, S1) => vl(x + C * r, y + h, z + S1 * r, C * q[0], q[1], S1 * q[0]);
        if (r1 > 1e-4) { V(r0, h0, n0, ca, sa); V(r1, h1, n1, ca, sa); V(r1, h1, n1, cc, sc); }
        if (r0 > 1e-4) { V(r0, h0, n0, ca, sa); V(r1, h1, n1, cc, sc); V(r0, h0, n0, cc, sc); }
      }
    }
  }
  function cyl(r, h, x, y, z, c, kk = K.plain, seg = 10, caps = true, r2 = r) {
    const p = [[r, -h / 2], [r2, h / 2]];
    if (caps) { p.push([r2, h / 2], [0, h / 2]); if (r > 0.001) p.unshift([0, -h / 2], [r, -h / 2]); }
    lathe(x, y, z, p, seg, c, kk);
  }
  const ball = (r, x, y, z, c, kk = K.plain, seg = 10, rings = 5) => { const p = []; for (let i = 0; i <= rings; i++) { const a = (i / rings - 0.5) * Math.PI; p.push([Math.cos(a) * r, Math.sin(a) * r]); } lathe(x, y, z, p, seg, c, kk); };
  // קופסה רכה (כרית, מזרן, משענת): קצוות משופעים ונורמלים חלקים. r — רוחב השיפוע, puff — התפחת המרכז למעלה. y0 — תחתית
  function soft(w, h, d, x, y0, z, c, kk = K.fabric, r = 0.03, puff = 0, o = null) {
    mat(c, kk);
    r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
    const X = w / 2, Z = d / 2, y1 = y0 + h, xi = X - r, zi = Z - r, yl = y0 + r, yh = y1 - r, V = (px, py, pz, nx, ny, nz) => vl(x + px, py, z + pz, nx, ny, nz);
    const q = (a, b, c1, d1) => { for (const p of [a, b, c1, a, c1, d1]) V(...p); };
    // למעלה
    if (puff > 0) { const T = [[-xi, y1, zi], [xi, y1, zi], [xi, y1, -zi], [-xi, y1, -zi]]; for (let i = 0; i < 4; i++) { const a = T[i], b = T[(i + 1) % 4]; V(a[0], a[1], a[2], Math.sign(a[0]) * 0.25, 1, Math.sign(a[2]) * 0.25); V(b[0], b[1], b[2], Math.sign(b[0]) * 0.25, 1, Math.sign(b[2]) * 0.25); V(0, y1 + puff, 0, 0, 1, 0); } } else q([-xi, y1, zi, 0, 1, 0], [xi, y1, zi, 0, 1, 0], [xi, y1, -zi, 0, 1, 0], [-xi, y1, -zi, 0, 1, 0]);
    if (o && o.bottom) q([-xi, y0, -zi, 0, -1, 0], [xi, y0, -zi, 0, -1, 0], [xi, y0, zi, 0, -1, 0], [-xi, y0, zi, 0, -1, 0]);
    // 4 צדדים, שיפוע עליון ותחתון, פינות
    const D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (let i = 0; i < 4; i++) {
      if (o && o.nz && i === 2) continue;
      const [nx, nz] = D[i], ux = nz, uz = -nx, H = nz ? xi : zi, E = nz ? Z : X, Ei = nz ? zi : xi;
      const P = (s, e) => [ux * s * H + nx * e, uz * s * H + nz * e];
      const a = P(-1, E), b = P(1, E), ai = P(-1, Ei), bi = P(1, Ei);
      q([a[0], yl, a[1], nx, 0, nz], [b[0], yl, b[1], nx, 0, nz], [b[0], yh, b[1], nx, 0, nz], [a[0], yh, a[1], nx, 0, nz]);
      q([a[0], yh, a[1], nx, 0, nz], [b[0], yh, b[1], nx, 0, nz], [bi[0], y1, bi[1], 0, 1, 0], [ai[0], y1, ai[1], 0, 1, 0]);
      if (!(o && o.flatB)) q([ai[0], y0, ai[1], 0, -1, 0], [bi[0], y0, bi[1], 0, -1, 0], [b[0], yl, b[1], nx, 0, nz], [a[0], yl, a[1], nx, 0, nz]);
      // הפינה בין הצד הזה לבא (נגד כיוון השעון)
      const [mx, mz] = D[(i + 1) % 4], H2 = mz ? xi : zi, E2 = mz ? Z : X, c0 = [mz * -H2 + mx * E2, -mx * -H2 + mz * E2];
      q([b[0], yl, b[1], nx, 0, nz], [c0[0], yl, c0[1], mx, 0, mz], [c0[0], yh, c0[1], mx, 0, mz], [b[0], yh, b[1], nx, 0, nz]);
      V(b[0], yh, b[1], nx, 0, nz); V(c0[0], yh, c0[1], mx, 0, mz); V(bi[0], y1, bi[1], 0, 1, 0);
    }
  }
  function flat(poly, y, c, kk, up = true, holes = [], b0 = 0, grid = 0, room = null) {
    if (poly.length < 3) return;
    mat(c, kk);
    const all = poly.map((p) => new THREE.Vector2(p[0], p[1])), hs = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
    const fs = THREE.ShapeUtils.triangulateShape(all, hs), V = all.concat(...hs), ny = up ? 1 : -1;
    for (const f of fs) {
      const P = V[f[0]], Q = V[f[1]], R = V[f[2]], cross = (Q.x - P.x) * (R.y - P.y) - (Q.y - P.y) * (R.x - P.x);
      for (const p of (cross < 0) === up ? [P, Q, R] : [P, R, Q]) {
        if (room) vw(tx(p.x, y, p.y), ty(p.x, y, p.y), tz(p.x, y, p.y), 0, ny, 0, p.x - room[0], p.y - room[1], -(room[2] - room[0]), -(room[3] - room[1]), 0);
        else vl(p.x, y, p.y, 0, ny, 0);
      }
    }
  }
  function prism(poly, y0, y1, c, kk, sides = true, bottom = false) {
    flat(poly, y1, c, kk, true);
    if (bottom) flat(poly, y0, c, kk, false);
    if (!sides) return;
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    const P = area > 0 ? poly.slice().reverse() : poly;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
      if (L < 1e-4) continue;
      quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [-dz / L, 0, dx / L], c, kk);
    }
  }
  function push(M4) { st.push(m); if (M4) { const e = M4.elements, o = m; const X = (a, b, c) => [o[0] * a + o[3] * b + o[6] * c, o[1] * a + o[4] * b + o[7] * c, o[2] * a + o[5] * b + o[8] * c]; const c0 = X(e[0], e[1], e[2]), c1 = X(e[4], e[5], e[6]), c2 = X(e[8], e[9], e[10]), t = X(e[12], e[13], e[14]); m = [...c0, ...c1, ...c2, t[0] + o[9], t[1] + o[10], t[2] + o[11]]; } else m = m.slice(); }
  function pop() { m = st.pop(); }
  function at(x, y, z, ry = 0) {
    st.push(m); const c = Math.cos(ry), s = Math.sin(ry), o = m;
    m = [o[0] * c - o[6] * s, o[1] * c - o[7] * s, o[2] * c - o[8] * s, o[3], o[4], o[5], o[0] * s + o[6] * c, o[1] * s + o[7] * c, o[2] * s + o[8] * c, tx.call(null, x, y, z), ty(x, y, z), tz(x, y, z)];
  }
  // הטיה סביב X או Z (כריות, תמונות, ספרים נשענים)
  function tilt(x, y, z, a, axis = 'x') { push((axis === 'x' ? new THREE.Matrix4().makeRotationX(a) : new THREE.Matrix4().makeRotationZ(a)).setPosition(x, y, z)); }
  function rod(a, b, r, c, kk = K.metal, seg = 6, caps = false) {
    const P = new THREE.Vector3(...a), Q = new THREE.Vector3(...b), D = Q.clone().sub(P), L = D.length();
    if (L < 1e-4) return;
    push(new THREE.Matrix4().compose(P.add(Q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1)));
    cyl(r, L, 0, 0, 0, c, kk, seg, caps); pop();
  }
  // לוח אנכי מול +Z המקומי, בלי שפה: לקישוטים שטוחים (תמונות, אריחים, פסים)
  function plate(x0, x1, y0, y1, z, c, kk = K.plain) { const e = edge; edge = 0; quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c, kk); edge = e; }
  // משטח של קיר בחדר מ-(ax,az) ל-(bx,bz), פונה שמאלה-פנימה (nx,nz); u0 — ההתחלה לאורך הקיר השלם (אורך L), v0 — הגובה, H — גובה החדר
  function wall(ax, az, bx, bz, y0, y1, nx, nz, c, kk, u0, L, v0, H) {
    mat(c, kk);
    const l = Math.hypot(bx - ax, bz - az), h = y1 - y0;
    const V = (x, y, z, u, v) => vw(tx(x, y, z), ty(x, y, z), tz(x, y, z), nx, 0, nz, u0 + u, v0 + v, -L, -H, 0);
    // הסדר לפי הנורמל
    const f = (bz - az) * -nx + (bx - ax) * nz > 0;
    const A0 = f ? [ax, az, 0] : [bx, bz, l], B0 = f ? [bx, bz, l] : [ax, az, 0];
    V(A0[0], y0, A0[1], A0[2], 0); V(B0[0], y0, B0[1], B0[2], 0); V(B0[0], y1, B0[1], B0[2], h);
    V(A0[0], y0, A0[1], A0[2], 0); V(B0[0], y1, B0[1], B0[2], h); V(A0[0], y1, A0[1], A0[2], h);
  }
  // זכוכית שקופה (רשת נפרדת, קריאת ציור אחת): לוח w×h סביב (x,y,z) מול ±Z, ועליו שני פסי ברק אלכסוניים
  function pane(w, h, x, y, z, a = 0.1, streak = 0.2) {
    const Q = (pts, al) => { for (const i of [0, 1, 2, 0, 2, 3]) { const p = pts[i]; glass.p.push(tx(p[0], p[1], p[2]), ty(p[0], p[1], p[2]), tz(p[0], p[1], p[2])); glass.a.push(al[i]); } };
    const X = w / 2, Y = h / 2;
    Q([[x - X, y - Y, z], [x + X, y - Y, z], [x + X, y + Y, z], [x - X, y + Y, z]], [a, a, a, a]);
    if (streak > 0) for (const [s, t] of [[-0.55, 0.3], [0.05, 0.12]]) { const sk = Math.min(w * 0.35, h * 0.35), a0 = x + s * X, b0 = a0 + t * w; Q([[a0 - sk * 0.5, y - Y, z + 0.001], [b0 - sk * 0.5, y - Y, z + 0.001], [Math.min(x + X, b0 + sk * 0.5), y + Y, z + 0.001], [Math.min(x + X, a0 + sk * 0.5), y + Y, z + 0.001]].map((p) => [Math.max(x - X, p[0]), p[1], p[2]]), [streak * 0.3, streak * 0.3, streak, streak]); }
  }
  // הגאומטריה הסופית: חפצים קודם, משטחים גדולים (קירות, רצפה, תקרה) בסוף — פחות פיקסלים שמחושבים פעמיים (כמו buildSorted),
  // ובאותו מעבר גם הדחיסה: נורמל ב-Int8 וצבע ב-Uint16
  function build(big = 2.6) {
    const T = n / 3, b2 = big * big, tag = new Uint8Array(T), { p, n: N, c, f, q } = A; let nb = 0;
    for (let t = 0, i = 0; t < T; t++, i += 9) {
      let x = p[i] - p[i + 3], y = p[i + 1] - p[i + 4], z = p[i + 2] - p[i + 5], m2 = x * x + y * y + z * z;
      x = p[i + 3] - p[i + 6]; y = p[i + 4] - p[i + 7]; z = p[i + 5] - p[i + 8]; m2 = Math.max(m2, x * x + y * y + z * z);
      x = p[i + 6] - p[i]; y = p[i + 7] - p[i + 1]; z = p[i + 8] - p[i + 2]; if (Math.max(m2, x * x + y * y + z * z) > b2) { tag[t] = 1; nb++; }
    }
    const P = new Float32Array(n * 3), N8 = new Int8Array(n * 3), C16 = new Uint16Array(n * 3), Fc = new Float32Array(n * 2), Q = new Float32Array(n * 4);
    let a = 0, b = (T - nb) * 3, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let t = 0, i = 0; t < T; t++) {
      let o = tag[t] ? b : a; if (tag[t]) b += 3; else a += 3;
      for (let k3 = 0; k3 < 3; k3++, i++, o++) {
        const i3 = i * 3, o3 = o * 3, i4 = i * 4, o4 = o * 4, X = p[i3], Y = p[i3 + 1], Z = p[i3 + 2];
        P[o3] = X; P[o3 + 1] = Y; P[o3 + 2] = Z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
        N8[o3] = Math.round(N[i3] * 127); N8[o3 + 1] = Math.round(N[i3 + 1] * 127); N8[o3 + 2] = Math.round(N[i3 + 2] * 127);
        C16[o3] = c[i3] * 65535; C16[o3 + 1] = c[i3 + 1] * 65535; C16[o3 + 2] = c[i3 + 2] * 65535;
        Fc[o * 2] = f[i * 2]; Fc[o * 2 + 1] = f[i * 2 + 1]; Q[o4] = q[i4]; Q[o4 + 1] = q[i4 + 1]; Q[o4 + 2] = q[i4 + 2]; Q[o4 + 3] = q[i4 + 3];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N8, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C16, 3, true));
    g.setAttribute('aFac', new THREE.BufferAttribute(Fc, 2)); g.setAttribute('aPar', new THREE.BufferAttribute(Q, 4));
    if (!n) { x0 = y0 = z0 = x1 = y1 = z1 = 0; }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    if (reuse) { SCRATCH = A; n = 0; } // הקומה הבאה כותבת לאותם מאגרים
    return g;
  }
  return {
    quad, quadC, tri, box, segBox, lathe, cyl, ball, soft, flat, prism, rod, push, pop, at, tilt, plate, wall, pane,
    get tris() { return n / 3 + glass.p.length / 9; }, get count() { return n; },
    set lacquer(v) { lacq = v == null ? SURF.paint : v; }, set edge(v) { edge = v ? 1 : 0; },
    // הנקודה המקומית (0,0,0) במרחב הבית — לרישום מנורות וצללים מתוך רהיט
    origin: (x = 0, y = 0, z = 0) => [tx(x, y, z), ty(x, y, z), tz(x, y, z)],
    build,
    buildGlass() {
      const g = new THREE.BufferGeometry(), N = glass.a.length, c = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = glass.a[i]; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(glass.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4));
      g.computeBoundingSphere();
      return g;
    },
  };
}

// ---------- החומר: אחד לשני הבתים, לכל אורך המשחק ----------
let IN = null;
export function INSIDE() {
  if (!IN) {
    const u = createSurfUniforms();
    const glass = new THREE.MeshBasicMaterial({ color: 0xdcecf2, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    glass.fog = false;
    IN = { u, mat: createSurfMaterial(u), glass };
  }
  return IN;
}
// אחרי בנייה: המפה האפויה והמקום של הבית בעולם. הקומות — הרצפה של כל קומה; מהקומה השנייה הסף מוזז כך שהתקרה
// (15 ס"מ מתחת לרצפה הבאה) שייכת לקומה שלה
export const bakeFloors = (ys) => ys.map((y, i) => (i ? y + 0.225 : y));
// קוד הבנייה טהור (רץ גם ב-Worker): האפייה חוזרת כנתונים פשוטים, והטקסטורה נוצרת כאן, בחיבור
export function bakeData(Bk) { const b = Bk.build(), im = b.tex.image; return { data: im.data, W: im.width, H: im.height, x0: b.x0, z0: b.z0, SX: b.SX, SZ: b.SZ, nf: b.nf, floors: b.floors }; }
let TEX = null;
export function mountInside(b, group, ceil) {
  const { u } = INSIDE();
  unmountInside();
  TEX = new THREE.DataTexture(b.data, b.W, b.H, THREE.RGBAFormat); TEX.magFilter = TEX.minFilter = THREE.LinearFilter; TEX.generateMipmaps = false; TEX.needsUpdate = true;
  applyBake(u, { ...b, tex: TEX }, { ceil });
  group.updateMatrixWorld(true);
  u.uInv.value.copy(group.matrixWorld).invert();
}
export function unmountInside() { yosefBack(); if (TEX) { TEX.dispose(); TEX = null; } }
const DAY = { amb: [0.7, 0.69, 0.67], ambG: [0.54, 0.495, 0.44], lamp: [0.66, 0.56, 0.41], day: [1.3, 1.2, 1.02] }, NIGHT = { amb: [0.72, 0.61, 0.49], ambG: [0.54, 0.42, 0.31], lamp: [1.18, 0.88, 0.57], day: [0, 0, 0] };
export function insideFrame(nf, dt = 0.016) {
  const { u, glass } = INSIDE(), L = (a, b, i) => a[i] + (b[i] - a[i]) * nf;
  u.uDay.value = 1 - nf; u.uTime.value = (u.uTime.value + dt) % 1000;
  u.uAmb.value.setRGB(L(DAY.amb, NIGHT.amb, 0), L(DAY.amb, NIGHT.amb, 1), L(DAY.amb, NIGHT.amb, 2));
  u.uAmbG.value.setRGB(L(DAY.ambG, NIGHT.ambG, 0), L(DAY.ambG, NIGHT.ambG, 1), L(DAY.ambG, NIGHT.ambG, 2));
  u.uLampC.value.setRGB(L(DAY.lamp, NIGHT.lamp, 0), L(DAY.lamp, NIGHT.lamp, 1), L(DAY.lamp, NIGHT.lamp, 2));
  u.uDayC.value.setRGB(L(DAY.day, NIGHT.day, 0), L(DAY.day, NIGHT.day, 1), L(DAY.day, NIGHT.day, 2)); u.uGain.value = 0.9 - 0.24 * nf; // לפי עקומת הטונים של tone.js (בהירה מ-ACES באמצע)
  const g = 1 - 0.55 * nf; glass.color.setRGB(0.72 * g, 0.84 * g, 0.89 * g);
}

// האור על יוסף בפנים: החומר שלו (player/onepass.js) מואר רק מאור השמיים, ולכן בלילה הוא כמעט שחור בחדר מואר.
// אם החומר חושף את "המילוי" שלו (mat.userData.fill — Color), הוא מקבל את אור המנורות
let YM = null, ymT = 0, YF = null;
const yosefMat = () => { const m = YM && YM.parent ? YM.material : null; return m && !Array.isArray(m) && m.name === 'yosef-onepass' ? m : null; };
export function lightYosef(scene, nf) {
  if (!scene) return;
  if (!yosefMat() && ++ymT % 90 === 1) { YM = null; scene.traverse((o) => { if (!YM && o.isMesh && o.material && o.material.name === 'yosef-onepass') YM = o; }); } // חיפוש נדיר (פעם ב-90 פריימים)
  const m = yosefMat(), f = m && m.userData.fill; if (!f || !f.isColor) return;
  if (!YF) YF = { f, was: f.clone() };
  f.setRGB(0.12 + 0.36 * nf, 0.1 + 0.27 * nf, 0.08 + 0.17 * nf);
}
const yosefBack = () => { if (YF) { YF.f.copy(YF.was); YF = null; } }; // ביציאה — כמו שהיה

// ---------- צבעים ----------
export const hex = (s) => (typeof s === 'string' ? parseInt(s.slice(1), 16) : s);
export const mul = (c, k) => { const f = (s) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k))); return (f(16) << 16) | (f(8) << 8) | f(0); };
export const mix = (a, b, k) => { const f = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };
export const rnd = (seed) => { let a = (Math.round(seed * 1000) * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

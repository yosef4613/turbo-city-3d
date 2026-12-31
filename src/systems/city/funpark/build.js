// הבנייה הקבועה של הפארק (r8-park): המזח, השער, המסילות והעמודים, תחנות, גגות, מעקות, פנסים, שלטים וקופסאות ההתנגשות.
// שתי רשתות: הריצוף (חומר הקרקע של העיר) וכל השאר (חומר החזיתות) — שתי קריאות ציור, בלי חומר חדש. נבנה במסך הטעינה.
// בלי צורה של צלב: עמודים בצורת Λ, מעקות עם לוח מלא ולא עם קורה חוצה, ואין קורה אופקית שעוברת עמוד באמצע.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { F, PARK, TRAIN, coasterTrack, trainTrack } from './plan.js';
import { C, PL, LIT, LAMP, GLOW, BULB, HUES, slab, drop } from './parts.js';

const PAV = [K.PAVERS, 0, 3, 0];

/** צינור מרובע לאורך מסלול, מחובר בלי רווחים: (a, b) — ימינה ולמעלה מהציר, w/h — חצי עובי */
function sweep(g, T, a, b, w, h, cl, par, stepM, from = 0, to = T.L) {
  const st = Math.max(1, Math.round(stepM / T.ds)), i0 = Math.round(from / T.ds), i1 = Math.round(to / T.ds);
  const ring = (i) => { i = ((i % T.N) + T.N) % T.N; const I = i * 3, P = (s, t) => [T.x[i] + T.r[I] * (a + s) + T.u[I] * (b + t), T.y[i] + T.r[I + 1] * (a + s) + T.u[I + 1] * (b + t), T.z[i] + T.r[I + 2] * (a + s) + T.u[I + 2] * (b + t)]; return [P(-w, -h), P(w, -h), P(w, h), P(-w, h)]; };
  let A = ring(i0);
  for (let i = i0; i < i1; i += st) { const B = ring(Math.min(i + st, i1)); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; g.quadAuto(A[j], A[k], B[k], B[j], cl, par); } A = B; }
}
const at = (T, i, a, b) => { i = ((i % T.N) + T.N) % T.N; const I = i * 3; return [T.x[i] + T.r[I] * a + T.u[I] * b, T.y[i] + T.r[I + 1] * a + T.u[I + 1] * b, T.z[i] + T.r[I + 2] * a + T.u[I + 2] * b]; };

export function buildPark({ env, ctx, world, H }) {
  void ctx; void world;
  const g = new Geo(65536), d = new Geo(8192), board = env.signBoard, lights = [], solids = [], stat = { decks: 0, supports: 0, colliders: 0 };
  const box = (x, y, z, w, dd, h, c, par = PL, o) => g.box(x, y, z, w, dd, h, 0, c, par, o);
  // קופסת התנגשות מדויקת (ring — מצולע לרכבים ולהולך)
  const solid = (x0, x1, z0, z1, y0, y1, id, ring = null) => { const r = ring || [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id: 'funpark-' + id, y0, y1 }, r); solids.push([r, y1 - y0, 'funpark-' + id, y0]); stat.colliders++; };
  const disc = (x, z, r, y0, y1, id, n = 12) => { const R = []; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; R.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } solid(x - r, x + r, z - r, z + r, y0, y1, id, R); };
  // סיפון הליכה: מלבן ישר, מגובה y0 בתחילתו עד y1 בסופו. pr — מי שמוגבה מעל הדק קודם לו
  const deck = (x0, x1, z0, z1, y0, y1 = y0, alongX = false, pr = 1) => { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, w = Math.min(x1 - x0, z1 - z0) / 2, X = x1 - x0 > z1 - z0; env.addDeck({ ei: -1, ax: X ? x0 : mx, az: X ? mz : z0, bx: X ? x1 : mx, bz: X ? mz : z1, ya: y0, yb: y1, w, ext: false, rect: [x0, x1, z0, z1], alongX, pr }); stat.decks++; };
  // קרשים: גלי החומר METAL לרוחב הקרש (42 ס"מ), בצבע עץ
  const wood = (x0, x1, z0, z1, y, c) => g.quadAuto([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, [K.METAL, 0, 3, 0], [x0 / 0.42, 0], [x1 / 0.42, 0], [x1 / 0.42, 9], [x0 / 0.42, 9]);
  const flat = (x0, x1, z0, z1, y, c, par) => d.quadAuto([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, par);
  const sign = (draw, w, h, x, y, z, rot, pw = 512, em = [0.12, 0.95]) => { const cell = board.cell(pw, Math.round((pw * h) / w), draw, 1024, Math.max(4, 1.2 * (y - F - 1.7))); board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, rot, em); }; // near: המזח גבוה מהקרקע שהגיליון מכיר, ובלי זה השלטים מטושטשים
  const text = (t, sub, bg, fg = '#FFF6DF', edge = '#F5B51E') => (x2, w, h) => {
    x2.fillStyle = bg; x2.fillRect(0, 0, w, h); x2.strokeStyle = edge; x2.lineWidth = h * 0.05; x2.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillStyle = fg;
    let s = h * (sub ? 0.46 : 0.6); x2.font = `900 ${s}px ${FONT}`; while (x2.measureText(t).width > w * 0.88 && s > 8) { s *= 0.92; x2.font = `900 ${s}px ${FONT}`; }
    x2.fillText(t, w / 2, sub ? h * 0.38 : h * 0.53); if (sub) { let q = h * 0.24; x2.font = `700 ${q}px ${FONT}`; while (x2.measureText(sub).width > w * 0.86 && q > 6) { q *= 0.92; x2.font = `700 ${q}px ${FONT}`; } x2.fillStyle = edge; x2.fillText(sub, w / 2, h * 0.74); }
  };
  const bulbs = (x0, y0, z0, x1, y1, z1, n, sag = 0, size = 0.13) => { const Y = (t) => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) + size * 1.1; if (sag) for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6; g.beam(x0 + (x1 - x0) * a, Y(a), z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, Y(b), z0 + (z1 - z0) * b, 0.035, C.dark, PL); } for (let k = 0; k <= n; k++) { const t = k / n; drop(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) - size * 0.3, z0 + (z1 - z0) * t, size * 1.25, size * 1.5, BULB[k % 5]); } };
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = PARK;

  // ---------- הדק: קרשים, רחוב מרוצף באמצע, שוליים ועמודים בים ----------
  const plank = [col('#B98A5C'), col('#B48558'), col('#BE8F60'), col('#B6885A')], st = PARK.gate, tr = TRAIN;
  {
    const ST = [st.z - 6.2, st.z + 2.6];
    for (let x = X0, i = 0; x < X1 - 0.01; x += 4, i++) { const b = Math.min(X1, x + 4); for (const [a, c] of [[Z0, ST[0]], [ST[1], Z1]]) for (let z = a, j = 0; z < c - 0.01; z += 12, j++) wood(x, b, z, Math.min(c, z + 12), F, plank[(i * 3 + j) % 4]); }
    for (let x = X0; x < X1 - 0.01; x += 12.125) flat(x, x + 12.125, ST[0], ST[1], F, col('#D9CDB4'), PAV);
    for (const z of ST) g.quadAuto([X0, F + 0.012, z + 0.18], [X1, F + 0.012, z + 0.18], [X1, F + 0.012, z - 0.18], [X0, F + 0.012, z - 0.18], C.woodD, PL);
    // פאה חיצונית ועמודי הסמך במים
    const edge = (ax, az, bx, bz) => { slab(g, [ax, F - 0.55, az], [bx, F - 0.55, bz], [bx, F, bz], [ax, F, az], C.woodD); };
    edge(X0, Z0, X1, Z0); edge(X1, Z1, X0, Z1); edge(X0, Z1, X0, Z0); edge(X1, Z0, X1, Z1);
    for (let x = X0 + 2; x < PARK.shore + 4; x += 11.5) for (let z = Z0 + 1.5; z < Z1; z += 13.7) { const b = Math.max(-7, H(x, z) - 0.5); if (F - b > 1) g.cyl(x, b, z, 0.36, 0.32, F - 0.4 - b, 7, C.woodD, PL, { noTop: true, smooth: true }); }
    for (let z = Z0 + 1.5; z < Z1; z += 13.7) slab(g, [X0, F - 0.95, z], [PARK.shore + 6, F - 0.95, z], [PARK.shore + 6, F - 0.4, z], [X0, F - 0.4, z], C.woodD);
    // הכבש מהמדרכה אל השער
    const x2 = 903.5, zz = [st.z - 5.6, st.z + 5.6]; let yw = H(x2, st.z) + 0.05;
    d.quadAuto([X1, F, zz[1]], [x2, yw, zz[1]], [x2, yw, zz[0]], [X1, F, zz[0]], col('#D9CDB4'), PAV); deck(X1 - 0.2, x2, zz[0], zz[1], F, yw, true);
  }
  // ---------- מעקה: עמודונים, לוח צבעוני ומאחז — לכל ההיקף, חוץ מהשער ומרציף הרכבת ----------
  const fence = (ax, az, bx, bz, id = 'rail', y = F, hue = null) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4)), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let k = 0; k <= n; k++) { const x = ax + ux * L * (k / n), z = az + uz * L * (k / n); box(x, y, z, 0.12, 0.12, 1.12, C.white, LIT); if (k < n) { const x3 = ax + ux * L * ((k + 1) / n), z3 = az + uz * L * ((k + 1) / n); slab(g, [x, y + 0.12, z], [x3, y + 0.12, z3], [x3, y + 0.82, z3], [x, y + 0.82, z], hue || [C.teal, C.cream][k % 2], LIT); } }
    g.beam(ax, y + 1.1, az, bx, y + 1.1, bz, 0.11, C.woodL, PL);
    const p = 0.12; solid(Math.min(ax, bx) - p, Math.max(ax, bx) + p, Math.min(az, bz) - p, Math.max(az, bz) + p, y - 0.4, y + 1.15, id);
  };
  const S = PARK.station;
  fence(X0, Z0, S.x0 - 6, Z0); fence(S.x1 + 9, Z0, X1, Z0); fence(X0, Z0, X0, Z1); fence(X0, Z1, X1, Z1); fence(X1, Z0, X1, st.z - 6.4); fence(X1, st.z + 6.4, X1, Z1);

  // ---------- השער ----------
  {
    const x = X1 - 0.5;
    for (const s of [-1, 1]) {
      const z = st.z + s * 7.6;
      for (let k = 0; k < 5; k++) g.cyl(x, F + k * 1.7, z, 1.25, 1.25, 1.7, 12, k % 2 ? C.cream : C.red, LIT, { noTop: true });
      g.cyl(x, F + 8.5, z, 1.7, 1.7, 0.4, 12, C.gold, LIT); g.cyl(x, F + 8.9, z, 1.55, 0.08, 3.1, 12, C.teal, LIT); g.cyl(x, F + 11.9, z, 0.16, 0.16, 0.36, 8, BULB[0], LAMP);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; box(x + Math.cos(a) * 1.72, F + 8.62, z + Math.sin(a) * 1.72, 0.18, 0.18, 0.18, BULB[k % 5], LAMP); }
      disc(x, z, 1.3, F - 0.5, F + 8, 'gate');
      lights.push({ x, z, y: F + 6.5, h: 6.5, sel: 1, r: 17 });
    }
    // הקשת: שני סרטים ונורות ביניהם
    const n = 18, P = (t, r) => { const a = Math.PI * t; return [x, F + 6.6 + Math.sin(a) * r * 0.62, st.z - Math.cos(a) * r]; };
    for (let k = 0; k < n; k++) for (const xx of [-0.3, 0.3]) { const a = P(k / n, 6.6), b = P((k + 1) / n, 6.6), c = P((k + 1) / n, 7.9), e = P(k / n, 7.9); const o = (p) => [p[0] + xx, p[1], p[2]]; slab(g, o(a), o(b), o(c), o(e), k % 2 ? C.yellow : C.red, LIT); }
    for (let k = 0; k <= 26; k++) { const p = P(k / 26, 7.25); box(p[0], p[1], p[2], 0.86, 0.2, 0.2, BULB[k % 5], LAMP, { bottom: true }); }
    box(x, F + 5.9, st.z, 0.34, 11.4, 2.3, C.navy, PL, { bottom: true });
    for (const [o, r] of [[0.19, Math.PI / 2], [-0.19, -Math.PI / 2]]) sign(text(PARK.name, 'ברוכים הבאים', '#1E3A70'), 11, 2.1, x + o, F + 7.05, st.z, r, 1024);
    for (let i = 0; i < 9; i++) { const z = -5.6 + i * 1.4; // רווח של מטר: אנשים עוברים, רכב לא
      g.cyl(x + 1.4, F, st.z + z, 0.2, 0.17, 0.95, 10, C.navy, PL, { topCol: C.gold }); disc(x + 1.4, st.z + z, 0.2, F - 0.4, F + 0.95, 'bollard', 6); }
    // הקופה
    const kx = X1 - 6, kz = st.z - 9.6; box(kx, F, kz, 3.4, 3, 1.05, C.teal, LIT); for (const [a, b] of [[-1.55, -1.35], [1.55, -1.35], [-1.55, 1.35], [1.55, 1.35]]) box(kx + a, F + 1.05, kz + b, 0.16, 0.16, 1.5, C.cream, LIT); g.quadAuto([kx + 1.5, F + 1.1, kz - 1.35], [kx - 1.5, F + 1.1, kz - 1.35], [kx - 1.5, F + 2.55, kz - 1.35], [kx + 1.5, F + 2.55, kz - 1.35], C.navy, PL);
    g.cyl(kx, F + 2.55, kz, 2.7, 0.2, 1.7, 8, C.red, LIT, { flat: true }); g.cyl(kx, F + 4.25, kz, 0.14, 0.14, 0.3, 8, BULB[0], LAMP); bulbs(kx - 1.6, F + 2.62, kz + 1.9, kx + 1.6, F + 2.62, kz + 1.9, 8);
    sign(text('קופה', 'כרטיסים · מפת הפארק', '#129A94'), 3, 0.8, kx, F + 2.05, kz + 1.45, 0, 512); solid(kx - 1.7, kx + 1.7, kz - 1.5, kz + 1.5, F - 0.4, F + 3, 'booth'); lights.push({ x: kx, z: kz + 2.6, y: F + 3, h: 3, sel: 1, r: 8 });
  }

  // ---------- מסילת רכבת ההרים ----------
  const T = coasterTrack();
  {
    for (const s of [-0.52, 0.52]) sweep(g, T, s, -0.12, 0.075, 0.075, C.red, LIT, 1.5);
    sweep(g, T, 0, -0.62, 0.17, 0.17, C.redD, LIT, 1.5);
    for (let i = 0; i < T.N; i += 5) { const m = at(T, i, 0, -0.6); for (const s of [-1, 1]) { const p = at(T, i, s * 0.52, -0.16); g.beam(m[0], m[1], m[2], p[0], p[1], p[2], 0.1, C.redD, PL); } }
    for (let i = 0; i < T.N; i += 6) for (const s of [-1, 1]) { const p = at(T, i, s * 0.64, -0.12); drop(g, p[0], p[1] - 0.18, p[2], 0.3, 0.34, BULB[(i / 6) % 5 | 0]); }
    // שביל שירות ליד העלייה
    const inLift = []; for (let i = 0; i < T.N; i++) if (T.tag[i] === 'lift') inLift.push(i);
    const L0 = inLift[0] * T.ds + 6, L1 = inLift[inLift.length - 1] * T.ds - 2; sweep(g, T, 1.25, -0.3, 0.32, 0.03, C.steel, PL, 3, L0, L1); sweep(g, T, 1.6, 0.65, 0.03, 0.03, C.yellow, PL, 3, L0, L1); sweep(g, T, 0, -0.1, 0.06, 0.05, C.dark, PL, 3, L0, L1);
    for (let s = L0; s < L1; s += 3) { const i = Math.round(s / T.ds), a = at(T, i, 1.6, -0.3), b = at(T, i, 1.6, 0.65); g.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.05, C.yellow, PL); }
    // העמודים
    const clear = (x, z, y, own) => { for (let j = 0; j < T.N; j += 2) { let q = Math.abs(j - own); q = Math.min(q, T.N - q); if (q < 14) continue; if (T.y[j] - 1 < y && Math.hypot(T.x[j] - x, T.z[j] - z) < 1.9) return false; } return !(x > X0 - 0.6 && x < X1 && z > Z0 - 0.6); };
    const beams = [], column = (x, z, y) => { beams.push([[x, -3, z], [x, y, z]]); const b = Math.max(-8, H(x, z) - 0.6), w = 0.24 + (y - b) * 0.006; g.cyl(x, b, z, w * 1.25, w, y - b, 10, C.white, LIT, { noTop: true }); if (H(x, z) < 0) g.cyl(x, Math.max(-3, b), z, 0.85, 0.85, 0.9 - Math.max(-3, b), 8, col('#B7B2A6'), PL); stat.supports++; };
    let last = -99, first = null;
    for (let i = 0; i < T.N; i++) {
      const s = i * T.ds, uy = T.u[i * 3 + 1], tag = T.tag[i]; if (tag === 'loop' || tag === 'station') continue;
      const every = T.y[i] > 20 ? 11 : 8; if (s - last < every || uy < 0.3) continue;
      const c = at(T, i, 0, -0.75), hx = T.r[i * 3], hz = T.r[i * 3 + 2], hl = Math.hypot(hx, hz) || 1;
      let ok = false;
      const lean = -(T.u[i * 3] * hx + T.u[i * 3 + 2] * hz) / hl, sg = Math.sign(lean) || 1; // מוטה — העמוד רק מתחת לבטן המסילה, לא בצד של הנוסעים
      for (const o of Math.abs(lean) > 0.2 ? [1.7, 2.8, 4, 5.4].map((v) => v * sg) : [0, 1.6, -1.6, 2.8, -2.8, 4, -4]) {
        const x = c[0] + (hx / hl) * o, z = c[2] + (hz / hl) * o; if (!clear(x, z, c[1], i)) continue;
        if (o === 0) column(x, z, c[1] + 0.12);
        else { const yb = c[1] - Math.abs(o) * 0.55; column(x, z, yb + 0.1); beams.push([[x, yb, z], [c[0], c[1] + 0.1, c[2]]]); g.beam(x, yb, z, c[0], c[1] + 0.1, c[2], 0.34, C.white, LIT); }
        if (T.y[i] > 16) { const q = (T.y[i] - 3) * 0.24, x5 = c[0] + (hx / hl) * q, z5 = c[2] + (hz / hl) * q; if (clear(x5, z5, 4, i)) { const b5 = Math.max(-8, H(x5, z5) - 0.6); beams.push([[x5, b5, z5], [c[0], c[1] - 0.4, c[2]]]); g.beam(x5, b5, z5, c[0], c[1] - 0.4, c[2], 0.3, C.white, LIT); } }
        ok = true; break;
      }
      if (ok) { last = s; if (first == null) first = s; }
    }
    // הלולאה: שער גדול בצורת Λ מכל צד, שנפגש מעל ראש הלולאה
    let top = 0; for (let i = 0; i < T.N; i++) if (T.tag[i] === 'loop' && T.y[i] > T.y[top]) top = i;
    const c = at(T, top, 0, -0.8), rx = T.r[top * 3], rz = T.r[top * 3 + 2];
    { const P = (o, y) => [c[0] + rx * o, y, c[2] + rz * o], y = c[1] + 0.35, A = P(-3.2, y), Z = P(3.2, y); g.beam(...A, ...Z, 0.5, C.white, LIT); beams.push([A, Z]); for (const s of [-1, 1]) { const q = P(s * 7, 0), b = Math.max(-8, H(q[0], q[2]) - 0.6), t = P(s * 3.2, y); g.beam(q[0], b, q[2], ...t, 0.5, C.white, LIT); beams.push([[q[0], b, q[2]], t]); } }
    stat.beams = beams;
  }
  // ---------- תחנת רכבת ההרים: רציף עלייה (דרום), רציף ירידה (צפון), וגג גלי ----------
  {
    const y = F + 1.05, x0 = S.x0, x1 = S.x1, zS = S.z + 0.95, zN = S.z - 0.95;
    const plat = (a, b, z0, z1) => { box((a + b) / 2, F - 0.5, (z0 + z1) / 2, b - a, z1 - z0, y - F + 0.5, C.navy, PL, { topCol: C.woodL }); deck(a, b, z0, z1, y); };
    plat(x0, x1, zS, zS + 3.4); plat(x0, x1, zN - 3.2, zN);
    for (const z of [zS + 0.1, zN - 0.1]) box((x0 + x1) / 2, y, z, x1 - x0, 0.16, 0.02, C.yellow, LIT);
    // הרציף הצפוני מעל המים, והכבש ממנו חזרה אל הפארק (מזרחה)
    for (let x = x0 + 1; x <= x1; x += 9) { const b = Math.max(-7, H(x, zN - 2.6) - 0.5); g.cyl(x, b, zN - 2.6, 0.32, 0.3, F - 0.5 - b, 7, C.woodD, PL, { noTop: true, smooth: true }); }
    const rx1 = x1 + 8.2; // רמפת היציאה: מהרציף הצפוני מזרחה, ומשם דרומה אל הדק
    g.quadAuto([x1, y, zN], [rx1, F + 0.02, zN], [rx1, F + 0.02, zN - 3.2], [x1, y, zN - 3.2], C.woodL, PL); slab(g, [x1, F - 0.5, zN], [rx1, F - 0.5, zN], [rx1, F + 0.02, zN], [x1, y, zN], C.navy); slab(g, [rx1, F - 0.5, zN - 3.2], [x1, F - 0.5, zN - 3.2], [x1, y, zN - 3.2], [rx1, F + 0.02, zN - 3.2], C.navy); deck(x1 - 0.1, rx1, zN - 3.2, zN, y, F, true);
    // רמפת העלייה מהפארק (דרום)
    const ux0 = x1 - 4.6, uz = zS + 3.4; g.quadAuto([ux0, F + 0.02, uz + 4.2], [x1, F + 0.02, uz + 4.2], [x1, y, uz], [ux0, y, uz], C.woodL, PL); for (const x of [ux0, x1]) slab(g, [x, F, uz], [x, F, uz + 4.2], [x, F + 0.02, uz + 4.2], [x, y, uz], C.navy); deck(ux0, x1, uz - 0.1, uz + 4.2, y, F);
    fence(x0, uz, ux0 - 0.1, uz, 'station', y, C.yellow); fence(x0, zN - 3.15, x1, zN - 3.15, 'station', y, C.yellow); fence(x0, zS + 0.4, x0, uz, 'station', y, C.yellow); fence(x0, zN - 3.1, x0, zN - 0.4, 'station', y, C.yellow); fence(x1, zN - 3.15, rx1 + 0.8, zN - 3.15, 'station', F, C.yellow);
    // הגג: שלושה גלים, על עמודים בצדדים
    const n = 24, rz = [zN - 3.4, zS + 3.7], yy = (t) => F + 5.3 + Math.sin(t * Math.PI * 3) ** 2 * 1.1;
    for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n, xa = x0 - 1.5 + (x1 - x0 + 3) * a, xb = x0 - 1.5 + (x1 - x0 + 3) * b, c = [C.red, C.cream, C.teal, C.cream][k % 4]; g.quadAuto([xa, yy(a), rz[1]], [xb, yy(b), rz[1]], [xb, yy(b), rz[0]], [xa, yy(a), rz[0]], c, LIT); g.quadAuto([xa, yy(a) - 0.06, rz[0]], [xb, yy(b) - 0.06, rz[0]], [xb, yy(b) - 0.06, rz[1]], [xa, yy(a) - 0.06, rz[1]], C.cream, LIT); for (const z of rz) { slab(g, [xa, yy(a) - 0.45, z], [xb, yy(b) - 0.45, z], [xb, yy(b), z], [xa, yy(a), z], C.gold, LIT); box(xa, yy(a) - 0.2, z + (z > S.z ? 0.12 : -0.12), 0.15, 0.15, 0.16, BULB[k % 5], LAMP, { bottom: true }); } }
    for (let k = 0; k <= 3; k++) for (const z of [rz[0] + 0.5, rz[1] - 0.5]) { const x = x0 + 0.6 + ((x1 - x0 - 1.2) * k) / 3; g.cyl(x, F, z, 0.15, 0.13, 3.6 + 0.0 + yy((x - x0 + 1.5) / (x1 - x0 + 3)) - F - 3.6, 8, C.white, LIT, { noTop: true, smooth: true }); }
    box(x0 + 7, F + 7.1, rz[1] - 0.2, 12.4, 0.3, 2.3, C.navy, PL, { bottom: true }); sign(text('סופת הים', 'רכבת ההרים', '#9E1F1B'), 12, 2.05, x0 + 7, F + 8.25, rz[1] - 0.03, 0, 1024); bulbs(x0 + 0.9, F + 9.5, rz[1] - 0.1, x0 + 13.1, F + 9.5, rz[1] - 0.1, 16, 0, 0.18);
    // תא המפעיל
    box(x0 + 2, y, uz - 1, 2.4, 1.5, 1, C.teal, LIT); box(x0 + 2, y + 1, uz - 1, 2.2, 0.5, 0.08, C.dark, PL); for (let k = 0; k < 4; k++) box(x0 + 1.3 + k * 0.45, y + 1.08, uz - 1, 0.16, 0.16, 0.06, BULB[k], GLOW); solid(x0 + 0.8, x0 + 3.2, uz - 1.75, uz - 0.25, y - 0.2, y + 1.1, 'panel');
    solid(x0 - 1, x1, S.z - 0.75, S.z + 0.75, F - 0.6, F + 0.75, 'pit'); lights.push({ x: x0 + 6, z: S.z + 3, y: F + 5, h: 4.6, sel: 1, r: 13 }, { x: x1 - 5, z: S.z + 3, y: F + 5, h: 4.6, sel: 1, r: 13 });
  }

  // ---------- הגלגל הענק: רציף עלייה (מזרח) ורציף ירידה (מערב), 3 מ' מעל הדק, עם מדרגות ----------
  {
    const W = PARK.wheel, y = F + 2.75;
    for (const s of [-1, 1]) {
      const xa = W.x + (s > 0 ? 1.55 : -4.35), xb = W.x + (s > 0 ? 4.35 : -1.55), zz0 = W.z - 2.6, zz1 = W.z + 2.6, dir = s > 0 ? 1 : -1; // מדרגות: מזרח — דרומה (אל השער), מערב — צפונה
      box((xa + xb) / 2, y - 0.22, W.z, xb - xa, 5.2, 0.22, C.navy, PL, { topCol: C.woodL, bottom: true }); deck(xa, xb, zz0, zz1, y);
      for (const x of [xa + 0.2, xb - 0.2]) for (const z of [zz0 + 0.3, zz1 - 0.3]) box(x, F - 0.1, z, 0.2, 0.2, y - F - 0.1, C.white, LIT, { noTop: true });
      const n = 14, zS = dir > 0 ? zz1 : zz0, run = 4.9;
      for (let k = 0; k < n; k++) { const h = y - ((k + 1) * (y - F)) / (n + 0), z = zS + dir * ((k + 0.5) * run) / n; box((xa + xb) / 2, h, z, 2.2, run / n + 0.02, 0.2, k % 2 ? C.cream : C.woodL, PL, { bottom: true }); }
      deck((xa + xb) / 2 - 1.1, (xa + xb) / 2 + 1.1, dir > 0 ? zS - 0.05 : zS - run, dir > 0 ? zS + run : zS + 0.05, dir > 0 ? y : F, dir > 0 ? F : y);
      for (const x of [(xa + xb) / 2 - 1.15, (xa + xb) / 2 + 1.15]) { slab(g, [x, y - 0.1, zS], [x, F - 0.1, zS + dir * run], [x, F + 0.95, zS + dir * run], [x, y + 0.95, zS], C.teal, LIT); solid(x - 0.08, x + 0.08, Math.min(zS, zS + dir * run), Math.max(zS, zS + dir * run), F - 0.2, y + 0.95, 'wheel'); }
      const xo = s > 0 ? xb : xa; fence(xo, zz0, xo, zz1, 'wheel', y, C.red); const zf = dir > 0 ? zz0 : zz1; fence(xa, zf, xb, zf, 'wheel', y, C.red);
    }
    sign(text('גלגל הטיילת', 'עולים כאן · הנוף הכי גבוה בטיילת', '#1E3A70'), 4.6, 1.1, W.x + 3, F + 1.9, W.z + 2.68 + 0.02, 0, 512);
    lights.push({ x: W.x + 3, z: W.z + 6, y: F + 5, h: 5, sel: 2, r: 13 }, { x: W.x - 3, z: W.z - 6, y: F + 5, h: 5, sel: 2, r: 13 });
  }

  // ---------- פנסים עם דגלונים לאורך הרחוב ----------
  {
    const post = (x, z, k) => { g.cyl(x, F, z, 0.16, 0.09, 4.6, 8, C.navy, PL, { noTop: true, smooth: true }); g.cyl(x, F + 4.6, z, 0.24, 0.34, 0.5, 8, BULB[0], LAMP); g.cyl(x, F + 5.1, z, 0.42, 0.05, 0.35, 8, C.red, LIT); for (const s of [-1, 1]) g.triAuto([x + s * 0.1, F + 4.2, z], [x + s * 0.72, F + 3.95, z], [x + s * 0.1, F + 3.5, z], HUES[k % 8], LIT), g.triAuto([x + s * 0.72, F + 3.95, z], [x + s * 0.1, F + 4.2, z], [x + s * 0.1, F + 3.5, z], HUES[k % 8], LIT); lights.push({ x, z, y: F + 4.8, h: 4.8, sel: 1, r: 14 }); disc(x, z, 0.16, F - 0.3, F + 4, 'lamp', 6); };
    const Z = [st.z - 7, st.z + 3.2]; let k = 0;
    for (let x = 799; x < 880; x += 13) { for (const z of Z) if (!(x > 861 && x < 867)) post(x, z, k++); }
    for (const [x, z] of [[834, 1463], [834, 1433], [834, 1415], [797.5, 1463], [797.5, 1433], [860, 1463], [860, 1433], [868, 1410], [881, 1410], [868, 1488]]) post(x, z, k++);
    // שרשראות נורות מעל הרחוב
    for (let x = 799; x < 860; x += 13) { bulbs(x, F + 4.7, Z[0], x, F + 4.7, Z[1], 14, 0.55, 0.12); if (x + 13 < 860) for (const z of Z) bulbs(x, F + 4.7, z, x + 13, F + 4.7, z, 16, 0.6, 0.12); }
  }

  // ---------- פסי הרכבת הקטנה, תחנה ומעברים ----------
  {
    const R = trainTrack();
    for (const s of [-0.42, 0.42]) sweep(g, R, s, 0.03, 0.035, 0.04, C.steelD, PL, 2);
    for (let i = 0; i < R.N; i += 3) { const I = i * 3; g.box(R.x[i], F, R.z[i], 1.3, 0.2, 0.045, Math.atan2(R.r[I + 2], R.r[I]), C.woodD, PL); }
    const q = tr.stop; box(q.x - 2.3, F, q.z - 2, 2.4, 9, 0.24, C.navy, PL, { topCol: C.woodL }); deck(q.x - 3.5, q.x - 1.1, q.z - 6.5, q.z + 2.5, F + 0.24);
    for (const z of [q.z - 5.6, q.z + 1.6]) box(q.x - 3.2, F, z, 0.16, 0.16, 2.9, C.white, LIT); g.quadAuto([q.x - 3.9, F + 2.7, q.z + 2.6], [q.x - 0.9, F + 3.25, q.z + 2.6], [q.x - 0.9, F + 3.25, q.z - 6.6], [q.x - 3.9, F + 2.7, q.z - 6.6], C.green, LIT); g.quadAuto([q.x - 3.9, F + 2.64, q.z - 6.6], [q.x - 0.9, F + 3.19, q.z - 6.6], [q.x - 0.9, F + 3.19, q.z + 2.6], [q.x - 3.9, F + 2.64, q.z + 2.6], C.cream, LIT);
    sign(text('רכבת הפארק', 'סיבוב מסביב לכל המתקנים', '#2C6E36'), 3.6, 0.9, q.x - 3.35, F + 2.1, q.z - 2, -Math.PI / 2, 512); bulbs(q.x - 0.95, F + 3.1, q.z - 6.5, q.x - 0.95, F + 3.1, q.z + 2.5, 14);
  }
  deck(X0, X1, Z0, Z1, F, F, false, 0);
  return { g, d, board, lights, solids, stat, tools: { g, d, wood, box, solid, disc, deck, flat, sign, text, bulbs, fence, slab, sweep, at, H, lights } };
}

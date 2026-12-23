// גני השעשועים: המתקנים (נדנדות, מגלשה, קרוסלה, ארגז חול, כיפת טיפוס / קטר, קפיצים) והילדים שמשחקים בהם.
// הקבוע — דרך env.geo (בלי קריאות). הנעים (מושבי הנדנדות והקרוסלות) — פריטים ברשת התפאורה המשותפת (env.pull): גם בלי קריאות.
// הילדים — בנים בלבד, עם כיפה וחולצות צבעוניות, ושני סבים/אבות על הספסלים: InstancedMesh אחד עם הרשת והחומר של הולכי הרגל
// (peds/mesh.js — אותה תוכנית שיידר, נטענת מאחורי מסך הטעינה), רק בגן הקרוב, רק ביום ורק עד RANGE מ' מהמצלמה.
// כל תנועה היא פונקציה של הזמן (בלי מצב ובלי הקצאות בפריים).
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { K } from '../materials.js';
import { partOf } from '../pull.js';
import { makePedMeshes, pedBody, putPed, F } from '../../peds/mesh.js';
import { parkRng } from '../../../shared/parks.js';
import { PL, C, mul, quadC, triOut, blob, tube } from './prims.js';

const TAU = Math.PI * 2, RANGE = 120, OPEN = 8, CLOSE = 19;
const SW = { u: -5.4, L: 1.78, top: 2.36, v: [-1.9, 0, 1.9] }; // הנדנדות: הקורה לאורך v, מתנדנדים לאורך u
const TOWER = { u: 3.4, v: -4.4, h: 1.65 }, CAR = { u: 4.4, v: 4.2, r: 1.45 }, SAND = { u: -0.6, v: 6.0, r: 1.6 }, DOME = { u: -1.2, v: -6.2, r: 1.75 };
const PAL = {
  city: { floor: '#D8754A', c: ['#2F7FD1', '#F2C230', '#3DAA5C'], post: '#E23D30', deck: '#F2C230', slide: '#F7B500', roof: '#2F7FD1', bar: '#2F7FD1' },
  wood: { floor: '#C9A46C', c: ['#A9804C', '#B98F58', '#8E6A3E'], post: '#8A5A32', deck: '#C08A52', slide: '#D8412F', roof: '#3F7A45', bar: '#8A5A32' },
  train: { floor: '#4E8FB8', c: ['#F2C230', '#E2603A', '#7FBF4D'], post: '#2E7D4F', deck: '#F2C230', slide: '#E23D30', roof: '#E23D30', bar: '#F2C230' },
};

export function buildPlaygrounds(plan, env) {
  const H = env.H, sites = [], pull = env.pull;
  const part = (fn) => { const g = new Geo(256); fn(g); const geo = g.build(); const a = partOf(geo); geo.dispose(); return a; };
  let kSwing = -1; const kCar = {};
  if (pull) kSwing = pull.kindOf('park-swing', () => [part((g) => {
    const rope = C('#D9DCDE');
    for (const s of [-0.24, 0.24]) g.beam(s, 0, 0, s, -SW.L, 0, 0.045, rope, PL);
    g.box(0, -SW.L - 0.05, 0, 0.6, 0.26, 0.06, 0, C('#1E2A33'), PL, { bottom: true });
  })]);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

  for (const pk of plan.parks) {
    const p = pk.play, P = PAL[p.kind] || PAL.city, ca = Math.cos(p.a), sa = Math.sin(p.a), rnd = parkRng(p.x * 7 + p.z);
    const L = (u, v) => [p.x + u * ca - v * sa, p.z + u * sa + v * ca];
    const g = env.geo(p.x, p.z, 'walls'), gg = env.geo(p.x, p.z, 'ground');
    const at = (u, v, up = 0) => { const [x, z] = L(u, v); return [x, H(x, z) + up, z]; };
    const col = (u, v, hx, hz, h) => { const [x, y, z] = at(u, v), c = Math.abs(ca), s = Math.abs(sa), X = hx * c + hz * s, Z = hx * s + hz * c; env.addCollider({ minX: x - X, maxX: x + X, minZ: z - Z, maxZ: z + Z, h, y0: y - 0.5, y1: y + h }); };
    const lbox = (u, v, up, w, d, h, c, o, a = 0) => { const [x, y, z] = at(u, v, up); g.box(x, y, z, w, d, h, p.a + a, c, PL, o); };
    const lbeam = (a, b, t, c) => g.beam(a[0], a[1], a[2], b[0], b[1], b[2], t, c, PL);

    // ---------- הרצפה: גומי צבעוני ועיגולים, ושפה נמוכה של לוחות צבעוניים (פתוחה איפה ששביל נכנס) ----------
    const n = 26, fl = C(P.floor), FL = [K.MARK, 0, 3, 0], ring = (u, v, r, up, c, m) => {
      const [cx, cz] = L(u, v), O = [cx, H(cx, cz) + up, cz];
      for (let i = 0; i < m; i++) { const t0 = (i / m) * TAU, t1 = ((i + 1) / m) * TAU, x0 = cx + Math.cos(t0) * r, z0 = cz + Math.sin(t0) * r, x1 = cx + Math.cos(t1) * r, z1 = cz + Math.sin(t1) * r; triOut(gg, [x0, H(x0, z0) + up, z0], [x1, H(x1, z1) + up, z1], O, [cx, O[1] - 20, cz], c, FL); }
    };
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU, R = (t, r) => { const x = p.x + Math.cos(t) * r, z = p.z + Math.sin(t) * r; return [x, H(x, z) + 0.13, z]; };
      const c0 = mul(fl, 1.05), c1 = mul(fl, 0.93), O = [p.x, H(p.x, p.z) + 0.13, p.z];
      triOut(gg, R(t0, p.r * 0.5), R(t1, p.r * 0.5), O, [p.x, -99, p.z], c0, FL);
      quadC(gg, R(t0, p.r * 0.5), R(t1, p.r * 0.5), R(t1, p.r), R(t0, p.r), c0, c0, c1, c1, FL);
    }
    ring(SW.u + 0.2, 0, 3.1, 0.145, C(P.c[0]), 16); ring(CAR.u, CAR.v, 2.5, 0.145, C(P.c[1]), 14); ring(TOWER.u, TOWER.v + 1.9, 2.6, 0.145, C(P.c[2]), 14);
    const m = 26, len = (TAU * p.r) / m;
    for (let i = 0; i < m; i++) {
      const t = ((i + 0.5) / m) * TAU, x = p.x + Math.cos(t) * p.r, z = p.z + Math.sin(t) * p.r, near = plan.near(x, z);
      if (near && near.d < near.p.w / 2 + 1.3) continue;
      const c = C([P.post, P.deck, P.c[0], P.c[2]][i % 4]), y = H(x, z);
      g.box(x, y - 0.1, z, len * 0.86, 0.09, 0.56, t + Math.PI / 2, c, PL);
    }

    // ---------- נדנדות ----------
    const bar = C(P.bar), wh = C('#F4F1E8'), y0 = Math.max(at(SW.u, -3.1)[1], at(SW.u, 3.1)[1]) + 0.1, top = y0 + SW.top;
    const V = (u, v, y) => { const [x, z] = L(u, v); return [x, y, z]; };
    lbeam(V(SW.u, -3.1, top), V(SW.u, 3.1, top), 0.13, bar);
    for (const s of [-3.1, 3.1]) { for (const o of [-1, 1]) lbeam(V(SW.u + o * 0.95, s, at(SW.u + o * 0.95, s)[1] - 0.1), V(SW.u, s, top), 0.12, C(P.post)); col(SW.u, s, 0.9, 0.12, 2); }
    // ---------- מגדל ומגלשה ----------
    const ty = at(TOWER.u, TOWER.v)[1] + 0.1, dk = ty + TOWER.h, half = 0.75;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, , z] = at(TOWER.u + a * half, TOWER.v + b * half); g.box(x, ty - 0.3, z, 0.13, 0.13, TOWER.h + 1.75, p.a, C(P.post), PL, { noTop: true }); }
    { const [x, z] = L(TOWER.u, TOWER.v); g.box(x, dk - 0.1, z, 1.62, 1.62, 0.12, p.a, C(P.deck), PL, { bottom: true });
      const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => V(TOWER.u + a * 1.05, TOWER.v + b * 1.05, dk + 1.4)), T = [x, dk + 2.25, z];
      for (let i = 0; i < 4; i++) { triOut(g, A[i], A[(i + 1) % 4], T, [x, dk, z], i % 2 ? C(P.roof) : mul(C(P.roof), 0.85)); }
      triOut(g, A[0], A[1], A[2], [x, dk + 9, z], mul(C(P.roof), 0.6)); triOut(g, A[0], A[2], A[3], [x, dk + 9, z], mul(C(P.roof), 0.6));
      // קירות הצד (לוחות צבעוניים) והסולם מאחור
      for (const s of [-1, 1]) { const [qx, qz] = L(TOWER.u + s * half, TOWER.v); g.box(qx, dk, qz, 0.07, 1.4, 0.62, p.a, C(P.c[0]), PL, { bottom: true }); }
      for (const s of [-0.32, 0.32]) lbeam(V(TOWER.u + s, TOWER.v - 1.35, ty - 0.1), V(TOWER.u + s, TOWER.v - half, dk + 0.7), 0.07, wh);
      for (let k = 0; k < 5; k++) { const f = (k + 0.6) / 5.6; lbeam(V(TOWER.u - 0.32, TOWER.v - 1.35 + 0.42 * f, ty + (TOWER.h) * f), V(TOWER.u + 0.32, TOWER.v - 1.35 + 0.42 * f, ty + TOWER.h * f), 0.06, wh); }
      // המגלשה: משטח בגלגול עדין, שתי דפנות
      const S = slideProfile(), sl = C(P.slide), sd = mul(sl, 0.8);
      for (let i = 0; i + 1 < S.length; i++) {
        const [v0, h0] = S[i], [v1, h1] = S[i + 1], Q = (u, v, h) => V(TOWER.u + u, TOWER.v + half + v, ty + h);
        quadC(g, Q(-0.32, v0, h0), Q(0.32, v0, h0), Q(0.32, v1, h1), Q(-0.32, v1, h1), sl, sl, sl, sl, PL);
        for (const s of [-1, 1]) { const o = Q(0, (v0 + v1) / 2, h0 - 0.1); triOut(g, Q(s * 0.36, v0, h0 - 0.12), Q(s * 0.36, v1, h1 - 0.12), Q(s * 0.36, v0, h0 + 0.22), o, sd); triOut(g, Q(s * 0.36, v1, h1 - 0.12), Q(s * 0.36, v1, h1 + 0.22), Q(s * 0.36, v0, h0 + 0.22), o, sd);
          const far = Q(s * 6, (v0 + v1) / 2, h0 + 0.2); triOut(g, Q(s * 0.32, v0, h0), Q(s * 0.32, v1, h1), Q(s * 0.36, v0, h0 + 0.22), far, sl); triOut(g, Q(s * 0.32, v1, h1), Q(s * 0.36, v1, h1 + 0.22), Q(s * 0.36, v0, h0 + 0.22), far, sl); }
      }
      col(TOWER.u, TOWER.v, 0.85, 0.85, 3.2); col(TOWER.u, TOWER.v + 2.3, 0.4, 1.3, 1.0);
    }
    // ---------- ארגז חול ----------
    { const [x, z] = L(SAND.u, SAND.v), y = H(x, z), w = C('#B98352'), R = SAND.r;
      for (const s of [-1, 1]) { lbox(SAND.u + s * R, SAND.v, -0.1, 0.3, 2 * R + 0.3, 0.42, w); lbox(SAND.u, SAND.v + s * R, -0.1, 2 * R - 0.3, 0.3, 0.42, w); }
      g.box(x, y - 0.1, z, 2 * R - 0.3, 2 * R - 0.3, 0.3, p.a, C('#F0D9A0'), PL);
      // ארמון חול ודלי
      for (const [u, v, h] of [[0.5, 0.4, 0.42], [0.85, 0.75, 0.3], [0.2, 0.85, 0.28]]) { const [a, , b] = at(SAND.u + u, SAND.v + v); g.cyl(a, y + 0.2, b, 0.2, 0.13, h, 6, C('#E2C486'), PL); }
      const [a, , b] = at(SAND.u - 0.8, SAND.v + 0.5); g.cyl(a, y + 0.2, b, 0.09, 0.13, 0.22, 7, C('#E23D30'), PL); }
    // ---------- מתקן הטיפוס: כיפת צינורות, או קטר (גן הרכבת) ----------
    if (p.kind === 'train') {
      const Y = at(DOME.u, DOME.v)[1] + 0.1, B = (u, v, y) => V(DOME.u + u, DOME.v + v, Y + y), red = C('#D8362B'), blk = C('#23282C'), yel = C('#F2C230'), grn = C('#2E7D4F');
      const bx = (u, up, w, d, h, c) => { const q2 = B(u, 0, up); g.box(q2[0], q2[1], q2[2], w, d, h, p.a, c, PL, { bottom: up > 0.3 }); };
      bx(0.2, 0.35, 5.0, 1.15, 0.22, blk); tube(g, B(0.0, 0, 1.12), B(2.6, 0, 1.12), 0.56, 10, grn, red); tube(g, B(2.55, 0, 1.12), B(2.68, 0, 1.12), 0.6, 10, yel, blk);
      bx(-1.0, 0.57, 1.5, 1.3, 0.75, red); for (const s of [-1, 1]) for (const u of [-1.62, -0.38]) { const q2 = B(u, s * 0.55, 1.3); g.box(q2[0], q2[1], q2[2], 0.1, 0.1, 0.95, p.a, yel, PL, { noTop: true }); }
      bx(-1.0, 2.25, 1.8, 1.6, 0.12, red);
      const ch = B(2.1, 0, 1.6); g.cyl(ch[0], ch[1], ch[2], 0.13, 0.24, 0.75, 8, blk, PL); const dm = B(1.1, 0, 1.6); g.cyl(dm[0], dm[1], dm[2], 0.22, 0.12, 0.35, 8, yel, PL);
      for (const u of [-1.5, -0.4, 0.8, 1.9]) for (const s of [-1, 1]) tube(g, B(u, s * 0.5, 0.36), B(u, s * 0.72, 0.36), u < 0 ? 0.42 : 0.34, 9, blk, yel);
      col(DOME.u + 0.2, DOME.v, 2.5, 0.75, 2.2);
      // קרון פתוח
      bx(-3.1, 0.35, 1.9, 1.15, 0.2, blk); for (const s of [-1, 1]) { const q2 = B(-3.1, s * 0.55, 0.55); g.box(q2[0], q2[1], q2[2], 1.9, 0.08, 0.5, p.a, C('#2F7FD1'), PL); }
      for (const u of [-3.7, -2.5]) for (const s of [-1, 1]) tube(g, B(u, s * 0.5, 0.3), B(u, s * 0.7, 0.3), 0.3, 8, blk, yel);
    } else {
      const Y = at(DOME.u, DOME.v)[1], R = DOME.r, N = 7, V3 = (i, lv) => { const el = [0, 0.62, 1.12][lv], t = ((i + lv * 0.5) / N) * TAU; return V(DOME.u + Math.cos(t) * R * Math.cos(el), DOME.v + Math.sin(t) * R * Math.cos(el), Y + Math.sin(el) * R * 0.95); };
      const topP = V(DOME.u, DOME.v, Y + R * 0.97);
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, a = V3(i, 0), b = V3(i, 1), c = V3(i, 2), c1 = C(P.c[0]), c2 = C(P.deck);
        lbeam(a, b, 0.07, c1); lbeam(V3(j, 0), b, 0.07, c2); lbeam(b, V3(j, 1), 0.07, c1); lbeam(b, c, 0.07, c2); lbeam(V3(j, 1), c, 0.07, c1); lbeam(c, V3(j, 2), 0.07, c2); lbeam(c, topP, 0.07, c1);
      }
      col(DOME.u, DOME.v, 1.4, 1.4, 1.5);
    }
    // ---------- רכיבות קפיץ ----------
    for (const [u, v, c, t] of [[-0.8, 1.2, '#E23D30', 0.4], [0.6, -1.2, '#3DAA5C', 2.6]]) {
      const [x, y, z] = at(u, v), cx = Math.cos(t), sx = Math.sin(t), B = (k, h) => [x + cx * k, y + h, z + sx * k];
      g.cyl(x, y, z, 0.16, 0.16, 0.42, 6, C('#30353A'), PL, { noTop: true }); blob(g, x, y + 0.5, z, 0.42, 0.3, 0.3, rnd, C(c), 6, 0.7); tube(g, B(0.22, 0.6), B(0.44, 1.0), 0.11, 5, C(c), C(c)); g.box(B(0.5, 0.96)[0], y + 0.92, B(0.5, 0.96)[2], 0.32, 0.18, 0.2, t, C(c), PL, { bottom: true });
    }
    // ---------- שני ספסלים בשוליים (לסבים) ----------
    const seats = [];
    for (const t of [2.35, -0.05]) {
      const [x, z] = L(Math.cos(t) * (p.r - 1.0), Math.sin(t) * (p.r - 1.0)), y = H(x, z), f = Math.atan2(p.z - z, p.x - x), a = f + Math.PI / 2, wd = C('#A9693A');
      for (const s of [-0.7, 0.7]) g.box(x + Math.cos(a) * s, y - 0.1, z + Math.sin(a) * s, 0.07, 0.45, 0.52, a, C('#2F4A3C'), PL, { noTop: true });
      g.box(x, y + 0.42, z, 1.8, 0.46, 0.06, a, wd, PL); g.box(x - Math.cos(f) * 0.26, y + 0.56, z - Math.sin(f) * 0.26, 1.8, 0.06, 0.4, a, wd, PL);
      env.addCollider({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8, h: 0.9, y0: y - 0.5, y1: y + 0.9 });
      seats.push([x, y + 0.48, z, Math.atan2(Math.cos(f), Math.sin(f)), Math.cos(a), Math.sin(a)]);
    }

    // ---------- החלקים הנעים: מושבי הנדנדות והקרוסלה ----------
    const S = { x: p.x, z: p.z, r: p.r, y: H(p.x, p.z), kind: p.kind, uYaw: Math.atan2(ca, sa), a: p.a, swings: [], car: null, tower: null, sand: null, dome: null, seats, L };
    for (const v of SW.v) { const [x, z] = L(SW.u, v); const it = pull ? pull.add(kSwing, M.compose(p3.set(x, top, z), q.setFromEuler(e.set(0, S.uYaw, 0)), one), null, 1, false) : -1; S.swings.push({ x, y: top, z, it }); }
    if (pull) {
      const key = 'park-car-' + p.kind;
      if (kCar[key] === undefined) kCar[key] = pull.kindOf(key, () => [part((k) => {
        const cs = [C(P.c[0]), C(P.c[1]), C(P.post), C('#F4F1E8')], R = CAR.r;
        for (let i = 0; i < 12; i++) { const t0 = (i / 12) * TAU, t1 = ((i + 1) / 12) * TAU, a = [Math.cos(t0) * R, 0.3, Math.sin(t0) * R], b = [Math.cos(t1) * R, 0.3, Math.sin(t1) * R], c = cs[(i >> 1) % 4]; triOut(k, a, b, [0, 0.3, 0], [0, -1, 0], c); triOut(k, a, b, [a[0], 0.16, a[2]], [0, 0.2, 0], mul(c, 0.8)); triOut(k, b, [b[0], 0.16, b[2]], [a[0], 0.16, a[2]], [0, 0.2, 0], mul(c, 0.8)); }
        k.cyl(0, 0.3, 0, 0.07, 0.07, 0.85, 6, cs[2], PL);
        for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU, x = Math.cos(t), z = Math.sin(t); k.beam(0, 1.05, 0, x * R * 0.8, 1.05, z * R * 0.8, 0.055, cs[3], PL); k.beam(x * R * 0.8, 1.05, z * R * 0.8, x * R * 0.8, 0.3, z * R * 0.8, 0.055, cs[3], PL); }
      })]);
      const [x, z] = L(CAR.u, CAR.v); S.car = { x, y: H(x, z) + 0.1, z, it: pull.add(kCar[key], M.compose(p3.set(x, H(x, z) + 0.1, z), q.identity(), one), null, 1, false) };
    }
    if (!S.car) { const [x, z] = L(CAR.u, CAR.v); S.car = { x, y: H(x, z) + 0.1, z, it: -1 }; }
    col(CAR.u, CAR.v, 1.0, 1.0, 1.1);
    S.tower = { y: ty, dk };
    S.sandY = H(...L(SAND.u, SAND.v)); S.domeY = at(DOME.u, DOME.v)[1];
    sites.push(S);
  }
  return sites;
}
// המגלשה: [מרחק מהמשטח, גובה] — שטוח, יורד ומתיישר
function slideProfile() { return [[0, TOWER.h], [0.35, TOWER.h - 0.06], [0.9, TOWER.h - 0.42], [2.2, 0.62], [2.8, 0.36], [3.35, 0.3]]; }

// ---------- הילדים ----------
const SHIRT = ['#F2C230', '#E2452F', '#2F7FE0', '#35B36B', '#FF8A2A', '#8A4FD0', '#F4F4F0', '#23B5C4'], PANTS = ['#26334D', '#1F232A', '#3C5A86', '#6B5B3E'], SKIN = ['#e6c0a0', '#d8a988', '#c99673', '#e0b494'], KIP = ['#1f2a44', '#14161a', '#f4f4f0', '#2F7FD1', '#8a1f2a'];
// תפקיד: 0–1 נדנדה, 2 מגלשה, 3–4 קרוסלה, 5–6 תופסת סביב הגן, 7 טיפוס / קטר, 8 ארגז חול · 9–10 מבוגרים על הספסלים
const ROLES = [[0, 0], [0, 2], [1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [5, 0], [6, 0], [6, 1]];

export function createKids(sites) {
  const N = ROLES.length, set = makePedMeshes(N, 1, 'park-kids'), mesh = set.near;
  set.far.geometry.dispose(); set.far.dispose && set.far.dispose();
  mesh.name = 'city-park-kids'; mesh.count = N; mesh.visible = false;
  mesh.matrixAutoUpdate = false; mesh.frustumCulled = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 15);
  mesh.userData.tcShadowSet = true; mesh.receiveShadow = true;
  { // בלי המשולשים של אביזרים שאין כאן (עגלה, מטרייה, תיקים, מצחייה)
    const use = F.HAT | F.KIPPAH | F.BEARD | F.PEOT, ix = mesh.geometry.index.array, D = mesh.geometry.attributes.aData, fl = (v) => D.getZ(v), keep = [];
    for (let i = 0; i < ix.length; i += 3) if (fl(ix[i]) <= 0 || (fl(ix[i]) & use)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    mesh.geometry.setIndex(keep);
  }
  const at = mesh.geometry.attributes, lin = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => v * v * 0.9 + v * 0.1; return [f(((n >> 16) & 255) / 255), f(((n >> 8) & 255) / 255), f((n & 255) / 255)]; };
  const sc = new Float32Array(N), PH = new Float32Array(N), HIP = new Float32Array(N); // HIP — כמה הישבן מעל כף הרגל (ביחידות הדמות)
  ROLES.forEach(([role, k], i) => {
    const adult = role === 6;
    sc[i] = adult ? 0.97 : 0.6 + ((i * 37) % 11) * 0.014; PH[i] = i * 1.7;
    const L = pedBody({
      kind: adult ? (k ? 'old' : 'man') : 'kid', h: sc[i] * 1.75, style: 0, pat: adult ? 0 : [0, 3, 1, 0][i % 4],
      shirt: lin(adult ? (k ? '#F4F4F0' : '#A9C6E0') : SHIRT[i % SHIRT.length]), coat: lin(adult ? '#1d1f24' : SHIRT[(i * 3 + 2) % SHIRT.length]), pants: lin(adult ? '#1d1f24' : PANTS[i % PANTS.length]),
      skin: lin(SKIN[i % SKIN.length]), hair: adult ? (k ? 0.85 : 0.1) : 0.04 + (i % 3) * 0.05,
      acc: lin(adult ? '#14161a' : KIP[i % KIP.length]), flags: adult ? F.BEARD | (k ? F.HAT | F.JACKET : F.KIPPAH | F.TUCK) : F.KIPPAH | (i % 3 ? 0 : F.TUCK) | (i % 2 ? F.PEOT : 0),
    });
    HIP[i] = L.hip - 0.06; putPed(at, i, L);
  });
  const arr = mesh.instanceMatrix.array, anim = at.iAnim.array;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const prof = slideProfile();
  const slideH = (d) => { for (let i = 0; i + 1 < prof.length; i++) if (d <= prof[i + 1][0]) return prof[i][1] + ((prof[i + 1][1] - prof[i][1]) * (d - prof[i][0])) / (prof[i + 1][0] - prof[i][0]); return 0.3; };
  let cur = null;
  const put = (i, x, y, z, yaw, pitch, ph, amp, pose, head) => {
    e.set(pitch, yaw, 0); m.compose(p.set(x, y, z), q.setFromEuler(e), s.set(sc[i], sc[i], sc[i])); m.toArray(arr, i * 16);
    const o = i * 4; anim[o] = ph; anim[o + 1] = amp; anim[o + 2] = pose; anim[o + 3] = head;
  };
  const angSw = (k, t) => (0.48 + 0.1 * Math.sin(t * 0.13 + k * 2)) * Math.sin(t * 2.25 + k * 1.9), angCar = (t) => t * 1.5 + 0.8 * Math.sin(t * 0.21);
  // נקודה מקומית של הגן → עולם
  let ca = 1, sa = 0;
  const X = (u, v) => cur.x + u * ca - v * sa, Z = (u, v) => cur.z + u * sa + v * ca, yawL = (du, dv) => Math.atan2(du * ca - dv * sa, du * sa + dv * ca);
  let H = null;

  function kids(t) {
    const S = cur; ca = Math.cos(S.a); sa = Math.sin(S.a);
    for (let i = 0; i < N; i++) {
      const role = ROLES[i][0], k = ROLES[i][1], c = sc[i];
      if (role === 0) { // נדנדה: הישבן על המושב, הגוף נוטה עם החבל
        const w = S.swings[k], a = angSw(k, t), up = -SW.L + 0.03 - HIP[i] * c, cy = Math.cos(a) * up, cz = Math.sin(a) * up;
        put(i, w.x + Math.sin(S.uYaw) * cz, w.y + cy, w.z + Math.cos(S.uYaw) * cz, S.uYaw, a, 0, 0, 1, 0.2 * Math.sin(t + k));
      } else if (role === 1) { // מגלשה: סולם → ישיבה → גלישה → ריצה חזרה לסולם
        const T = ((t + 2) % 11), d0 = TOWER.v + 0.75;
        if (T < 3) { const f = T / 3, v = TOWER.v - 1.55 + 0.6 * f; put(i, X(TOWER.u, v), S.tower.y + (TOWER.h + 0.05) * f, Z(TOWER.u, v), yawL(0, 1), 0.12, t * 7, 0.7, 2, 0); }
        else if (T < 4.2) { const f = (T - 3) / 1.2, v = TOWER.v - 0.9 + 1.5 * f; put(i, X(TOWER.u, v), S.tower.dk + 0.02 - (f > 0.6 ? HIP[i] * c * (f - 0.6) * 2.5 - 0.0 : 0), Z(TOWER.u, v), yawL(0, 1), 0, t * 7, f > 0.6 ? 0 : 0.6, f > 0.6 ? 1 : 0, 0); }
        else if (T < 5.9) { const f = (T - 4.2) / 1.7, d = 0.1 + 3.2 * f * f * 0.75 + 0.8 * f, dd = Math.min(3.3, d), v = d0 + dd, sl = f < 0.12 || f > 0.85 ? 0.05 : 0.5; put(i, X(TOWER.u, v), S.tower.y + slideH(dd) + 0.07 - HIP[i] * c, Z(TOWER.u, v), yawL(0, 1), -sl * 0.35, 0, 0, f > 0.25 && f < 0.8 ? 1 : 1, 0); }
        else { // ריצה חזרה בקשת סביב המגלשה
          const f = (T - 5.9) / 5.1, a = -Math.PI / 2 + Math.PI * (1 - f), R = 1.9, vm = TOWER.v + 1.35, v = vm + Math.sin(a) * 2.95, u = TOWER.u + Math.cos(a) * R;
          put(i, X(u, v), H(X(u, v), Z(u, v)) + 0.12, Z(u, v), yawL(Math.sin(a) * R, -Math.cos(a) * 2.95), 0.08, t * 10, 1.15, 0, 0);
        }
      } else if (role === 2) { // קרוסלה
        const a = angCar(t) + k * Math.PI + 0.5, r = 0.95, x = S.car.x + Math.cos(a) * r, z = S.car.z + Math.sin(a) * r;
        if (k === 0) put(i, x, S.car.y + 0.3 + 0.12 - HIP[i] * c + 0.25, z, Math.atan2(Math.cos(a), Math.sin(a)), 0, 0, 0, 1, 0.4 * Math.sin(t * 0.8));
        else put(i, x, S.car.y + 0.3, z, Math.atan2(-Math.cos(a), -Math.sin(a)), 0, 0, 0, 3, 0.5 * Math.sin(t * 0.7));
      } else if (role === 3) { // תופסת: שניים רצים סביב המתקנים, המרחק ביניהם משתנה
        const w = 0.34, a = t * w + k * (0.42 + 0.16 * Math.sin(t * 0.5)), R = S.r - 2.3 + 0.35 * Math.sin(a * 3), u = Math.cos(a) * R, v = Math.sin(a) * R, x = X(u, v), z = Z(u, v);
        put(i, x, H(x, z) + 0.12 + Math.abs(Math.sin(t * 11 + k)) * 0.04, z, yawL(-Math.sin(a), Math.cos(a)), 0.1, t * 11 + k * 2, 1.25, 0, k === 0 ? 0.5 * Math.sin(t * 1.3) : 0);
      } else if (role === 4) { // טיפוס על הכיפה / נהג הקטר
        if (S.kind === 'train') put(i, X(DOME.u - 1.0, DOME.v), S.domeY + 0.1 + 1.3 - 0.35, Z(DOME.u - 1.0, DOME.v), yawL(1, 0), 0, t * 1.2, 0, 4, 0.3 * Math.sin(t));
        else { const f = 0.5 - 0.5 * Math.cos(t * 0.35), a = 0.9, r = DOME.r * (1.02 - 0.42 * f); put(i, X(DOME.u + Math.cos(a) * r, DOME.v + Math.sin(a) * r), S.domeY + 0.15 + 0.85 * f, Z(DOME.u + Math.cos(a) * r, DOME.v + Math.sin(a) * r), yawL(-Math.cos(a), -Math.sin(a)), 0.45, t * 3, 0.55, 2, 0); }
      } else if (role === 5) { // ארגז חול: יושב על השפה וחופר
        put(i, X(SAND.u - 0.1, SAND.v - SAND.r), S.sandY + 0.34 - HIP[i] * c, Z(SAND.u - 0.1, SAND.v - SAND.r), yawL(0, 1), 0.22 + 0.1 * Math.sin(t * 2.4), 0, 0, 1, 0.35 * Math.sin(t * 0.9));
      } else { const b = S.seats[k]; put(i, b[0], b[1] - (HIP[i] + 0.02) * c, b[2], b[3], 0, 0, 0, 1, 0.5 * Math.sin(t * 0.4 + k * 2)); }
    }
    const M4 = mesh.instanceMatrix; M4.needsUpdate = true; at.iAnim.needsUpdate = true;
  }
  // הנדנדות והקרוסלה זזות רק כשיש ילדים (בלילה — כמעט עומדות)
  function gear(pull, t, live) {
    const S = cur;
    for (let k = 0; k < 3; k++) { const w = S.swings[k], a = live && k !== 1 ? angSw(k, t) : 0.05 * Math.sin(t * 1.7 + k); if (w.it < 0) continue; e.set(a, S.uYaw, 0); pull.setMatrix(w.it, m.compose(p.set(w.x, w.y, w.z), q.setFromEuler(e), one).elements); }
    if (S.car.it >= 0) { e.set(0, live ? -angCar(t) : 0, 0); pull.setMatrix(S.car.it, m.compose(p.set(S.car.x, S.car.y, S.car.z), q.setFromEuler(e), one).elements); }
  }
  return {
    mesh, material: set.material,
    frame(night, t, cx, cz, tod, wet, pull, HF) {
      H = HF;
      let b = null, bd = RANGE + 25;
      for (let i = 0; i < sites.length; i++) { const S = sites[i], d = Math.hypot(S.x - cx, S.z - cz); if (d < bd) { bd = d; b = S; } }
      if (!b) { mesh.visible = false; return; }
      if (b !== cur) { cur = b; mesh.boundingSphere.center.set(b.x, b.y + 1, b.z); }
      const live = tod >= OPEN && tod < CLOSE && !(wet > 0.35);
      mesh.visible = live && bd < RANGE;
      if (bd < RANGE && pull) gear(pull, t, live);
      if (mesh.visible) kids(t);
    },
    count: () => (mesh.visible ? N : 0), site: () => (cur ? { x: cur.x, z: cur.z, kind: cur.kind } : null),
    kidsIn: ROLES.filter((r) => r[0] !== 6).length,
  };
}

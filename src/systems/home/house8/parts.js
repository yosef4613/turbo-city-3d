// בית השחקן — חלקי בנייה קטנים (על הבונה של home/geom.js): משטח לפי השטח, קיר עם פתחים, חלון, דלת, גגות (גמלון, ארבעה
// שיפועים, שטוח עם מעקה), מעקות, עצים, ערוגות, ספסל, פנס, גדר, נדנדה, מסוק חונה, דגל. הכול בקוד — בלי תמונות.
import { K } from '../geom.js';

export const K8 = { ...K, tiles: 17, water: 18 };

export const C = {
  stoneRustic: 0xd8c69c, stoneLight: 0xf3ebdc, paving: 0xd2c7b2, pavingDark: 0xa99f8e, asphalt: 0x4a4d50, concrete: 0xb9b6ae,
  grass: 0x7f9a52, grass2: 0x6f8c48, soil: 0x5a4632, leaf: 0x4f7a3e, leaf2: 0x6f8f4a, olive: 0x8a9a6a, trunk: 0x6b5640,
  glass: 0x3f5560, metal: 0x3a3f44, white: 0xf3f1ec, wood: 0x8a6a48, woodDark: 0x5a3e28, water: 0x2aa3c4, tileBlue: 0x8fd0de,
  gold: 0xc9a24a, iron: 0x22262a, hedge: 0x3f6a34, lamp: 0xfff1d0, red: 0xb33a2e, blue: 0x1f4ea8,
};

const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export { hash };

// מרובע עם נורמל מחושב; out — וקטור "החוצה" (המשולשים יפנו אליו)
export function Q(B, a, b, c, d, out, col, k, bake = 0) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const L = Math.hypot(nx, ny, nz) || 1;
  nx /= L; ny /= L; nz /= L;
  if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { B.quad(a, d, c, b, [-nx, -ny, -nz], col, k, bake); return; }
  B.quad(a, b, c, d, [nx, ny, nz], col, k, bake);
}
export const T3 = (B, a, b, c, out, col, k) => Q(B, a, b, c, c, out, col, k);

// משטח שצמוד לשטח: רשת תאים, כל פינה בגובה ground + lift. skip(cx, cz) — תא שלא מציירים
export function paveGrid(B, x0, z0, x1, z1, ground, col, k, lift = 0.05, cell = 1.5, skip = null, col2 = null, edge = null) { // edge(z) → ה-x של קצה הרשת בצד x0 (כשהוא לא ישר)
  const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell));
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, X = (i, j) => (i === 0 && edge ? edge(z0 + j * dz) : x0 + i * dx);
  const H = [];
  for (let j = 0; j <= nz; j++) { const row = []; for (let i = 0; i <= nx; i++) row.push(ground(X(i, j), z0 + j * dz) + lift); H.push(row); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + 0.5) * dx, cz = z0 + (j + 0.5) * dz;
    if (skip && skip(cx, cz)) continue;
    const c = col2 && hash(i * 13.1 + j * 7.7) > 0.5 ? col2 : col;
    B.quad([X(i, j), H[j][i], z0 + j * dz], [X(i, j + 1), H[j + 1][i], z0 + (j + 1) * dz], [x0 + (i + 1) * dx, H[j + 1][i + 1], z0 + (j + 1) * dz], [x0 + (i + 1) * dx, H[j][i + 1], z0 + j * dz], [0, 1, 0], c, k);
  }
}

// קיר ישר מ-(ax,az) ל-(bx,bz), עובי t (הצד החיצוני = הנורמל nx,nz), מגובה y0 עד y1, עם פתחים [{a,b,lo,hi}] (מרחק לאורך הקיר, גובה מ-y0)
export function wallHoles(B, ax, az, bx, bz, y0, y1, t, holes, col, k, ext = 0) {
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 0.01) return;
  const ux = (bx - ax) / L, uz = (bz - az) / L;
  const seg = (s, e, lo, hi) => {
    if (e - s < 0.005 || hi - lo < 0.005) return;
    B.segBox(ax + ux * s, az + uz * s, ax + ux * e, az + uz * e, lo, hi, t, col, k);
  };
  const hs = holes.slice().sort((p, q) => p.a - q.a);
  let cur = -ext;
  for (const h of hs) {
    const a = Math.max(cur, h.a), b = Math.min(L, h.b);
    if (b <= a) continue;
    seg(cur, a, y0, y1);
    if (h.lo > 0.001) seg(a, b, y0, y0 + h.lo);
    if (y0 + h.hi < y1 - 0.001) seg(a, b, y0 + h.hi, y1);
    cur = b;
  }
  seg(cur, L + ext, y0, y1);
}

// חלון / דלת בפתח: מסגרת, זכוכית (בבונה G), אדן, משקוף, תריסים פתוחים. o: {frame, sill, shut, lit, kind, modern, grand, door}
export function opening(B, G, ax, az, ux, uz, nx, nz, a, b, y0, lo, hi, t, o) {
  const w = b - a, h = hi - lo;
  const cx = ax + ux * (a + b) / 2, cz = az + uz * (a + b) / 2;
  const ry = Math.atan2(-uz, ux);
  const fo = o.modern ? 0.06 : 0.1; // המסגרת שקועה מהפנים החיצוניות
  const fx = cx + nx * (t / 2 - fo), fz = cz + nz * (t / 2 - fo);
  const fw = o.modern ? 0.06 : 0.07;
  const fc = o.frame;
  const yb = y0 + lo, yt = y0 + hi;
  if (o.kind === 'door') {
    // דלת עץ עם מסגרת ומשקוף, חלון עליון קטן
    B.box(w, 0.06, 0.12, fx, yt - 0.03, fz, fc, K.lacquer, ry);
    B.box(0.06, h, 0.12, fx - ux * (w / 2 - 0.03), yb + h / 2, fz - uz * (w / 2 - 0.03), fc, K.lacquer, ry);
    B.box(0.06, h, 0.12, fx + ux * (w / 2 - 0.03), yb + h / 2, fz + uz * (w / 2 - 0.03), fc, K.lacquer, ry);
    const lw = w - 0.12, lh = h - 0.42;
    const lx = fx - nx * 0.02, lz = fz - nz * 0.02;
    // הכנף של הדלת הראשית — רשת נפרדת שנפתחת (home/doorleaf.js)
    if (!o.noLeaf) B.box(lw, lh, 0.06, lx, yb + lh / 2, lz, o.door, K.lacquer, ry);
    // לוחות דקורטיביים
    if (!o.noLeaf) for (const yy of [0.35, 0.95, 1.5]) B.box(lw - 0.2, 0.36, 0.02, lx + nx * 0.035, yb + yy, lz + nz * 0.035, o.door, K.wood, ry);
    if (!o.noLeaf) B.box(0.04, 0.14, 0.05, lx + nx * 0.06 + ux * (lw / 2 - 0.12), yb + 1.0, lz + nz * 0.06 + uz * (lw / 2 - 0.12), C.gold, K.metal, ry);
    G.box(lw, 0.32, 0.03, lx, yb + lh + 0.2, lz, C.glass, K.glass, ry, null, o.lit ? 1 : 0);
    // סף אבן
    B.box(w + 0.2, 0.05, t * 0.5 + 0.15, cx + nx * 0.1, yb - 0.02, cz + nz * 0.1, C.stoneLight, K.marble, ry);
    return;
  }
  // מסגרת
  B.box(w, fw, 0.08, fx, yt - fw / 2, fz, fc, K.lacquer, ry);
  B.box(w, fw, 0.08, fx, yb + fw / 2, fz, fc, K.lacquer, ry);
  B.box(fw, h, 0.08, fx - ux * (w / 2 - fw / 2), yb + h / 2, fz - uz * (w / 2 - fw / 2), fc, K.lacquer, ry);
  B.box(fw, h, 0.08, fx + ux * (w / 2 - fw / 2), yb + h / 2, fz + uz * (w / 2 - fw / 2), fc, K.lacquer, ry);
  // חלוקה: מוט אנכי אחד בלבד (בלי מוט רוחבי — שלא תיווצר צורת צלב; אותו כלל בעיר)
  if (w > 0.8) B.box(0.045, h, 0.07, fx, yb + h / 2, fz, fc, K.lacquer, ry);
  G.box(w - fw, h - fw, 0.025, fx - nx * 0.01, yb + h / 2, fz - nz * 0.01, C.glass, K.glass, ry, null, o.lit ? 1 : 0);
  // אדן אבן (חלון) / סף (דלת)
  if (o.kind === 'win' && lo > 0.05) B.box(w + 0.16, 0.06, t / 2 + 0.1, cx + nx * (t / 4 + 0.03), yb - 0.03, cz + nz * (t / 4 + 0.03), o.sill, K.marble, ry);
  if (o.grand) {
    // משקוף מעוטר
    B.box(w + 0.24, 0.16, 0.08, cx + nx * (t / 2 + 0.03), yt + 0.1, cz + nz * (t / 2 + 0.03), o.sill, K.stone, ry);
    B.box(w + 0.36, 0.05, 0.12, cx + nx * (t / 2 + 0.05), yt + 0.2, cz + nz * (t / 2 + 0.05), o.sill, K.stone, ry);
  } else if (o.stone) B.box(w + 0.18, 0.18, 0.04, cx + nx * (t / 2 + 0.015), yt + 0.09, cz + nz * (t / 2 + 0.015), o.sill, K.stone, ry);
  // תריסים פתוחים (עץ צבוע) — לא בדלתות ולא במודרני
  if (o.shut && o.kind === 'win' && !o.modern) {
    const sw = w / 2;
    for (const sgn of [-1, 1]) {
      const sx = cx + ux * sgn * (w / 2 + sw / 2 + 0.04) + nx * (t / 2 + 0.03), sz = cz + uz * sgn * (w / 2 + sw / 2 + 0.04) + nz * (t / 2 + 0.03);
      B.box(sw, h, 0.035, sx, yb + h / 2, sz, o.shut, K.lacquer, ry);
      for (let i = 1; i < 6; i++) B.box(sw - 0.06, 0.02, 0.015, sx + nx * 0.02, yb + (h * i) / 6, sz + nz * 0.02, o.shut, K.wood, ry);
    }
  }
  // דלת זכוכית לגינה / למרפסת — סף
  if (o.kind !== 'win') B.box(w + 0.1, 0.04, t / 2 + 0.1, cx + nx * (t / 4 + 0.03), y0 + 0.02, cz + nz * (t / 4 + 0.03), o.sill, K.marble, ry);
}

// גג גמלון: הרכס לאורך הצד הארוך. גובה הבסיס y (ראש הקיר), overhang o, שיפוע p
export function roofGable(B, x0, z0, x1, z1, y, col, wallCol, wallK, o = 0.45, p = 0.6, k = K8.tiles) {
  const alongX = x1 - x0 >= z1 - z0;
  const half = (alongX ? z1 - z0 : x1 - x0) / 2;
  const h = half * Math.tan(p);
  const drop = o * Math.tan(p);
  const ye = y - drop, yr = y + h;
  if (alongX) {
    const zm = (z0 + z1) / 2;
    Q(B, [x0 - o, ye, z1 + o], [x1 + o, ye, z1 + o], [x1 + o, yr, zm], [x0 - o, yr, zm], [0, 1, 1], col, k);
    Q(B, [x0 - o, ye, z0 - o], [x1 + o, ye, z0 - o], [x1 + o, yr, zm], [x0 - o, yr, zm], [0, 1, -1], col, k);
    // משולשי הגמלון (בקיר)
    for (const [x, s] of [[x0, -1], [x1, 1]]) T3(B, [x, y, z0], [x, y, z1], [x, yr, zm], [s, 0, 0], wallCol, wallK);
    // תחתית הבליטה
    B.flat([[x0 - o, z0 - o], [x1 + o, z0 - o], [x1 + o, z1 + o], [x0 - o, z1 + o]], ye - 0.01, 0xe9e2d4, K.plaster, false, [[[x0, z0], [x0, z1], [x1, z1], [x1, z0]]]);
    // רכס
    B.box(x1 - x0 + 2 * o + 0.05, 0.12, 0.22, (x0 + x1) / 2, yr + 0.02, zm, col, k);
    // שוליים (פאנלים) בקצוות
    for (const x of [x0 - o, x1 + o]) for (const [za, zb] of [[z0 - o, zm], [zm, z1 + o]]) {
      const ya = za === zm ? yr : ye, yb2 = zb === zm ? yr : ye;
      B.segBox(x, za, x, zb, Math.min(ya, yb2) - 0.12, Math.max(ya, yb2), 0.06, 0xf1ede6, K.lacquer);
    }
  } else {
    const xm = (x0 + x1) / 2;
    Q(B, [x1 + o, ye, z0 - o], [x1 + o, ye, z1 + o], [xm, yr, z1 + o], [xm, yr, z0 - o], [1, 1, 0], col, k);
    Q(B, [x0 - o, ye, z0 - o], [x0 - o, ye, z1 + o], [xm, yr, z1 + o], [xm, yr, z0 - o], [-1, 1, 0], col, k);
    for (const [z, s] of [[z0, -1], [z1, 1]]) T3(B, [x0, y, z], [x1, y, z], [xm, yr, z], [0, 0, s], wallCol, wallK);
    B.flat([[x0 - o, z0 - o], [x1 + o, z0 - o], [x1 + o, z1 + o], [x0 - o, z1 + o]], ye - 0.01, 0xe9e2d4, K.plaster, false, [[[x0, z0], [x0, z1], [x1, z1], [x1, z0]]]);
    B.box(0.22, 0.12, z1 - z0 + 2 * o + 0.05, xm, yr + 0.02, (z0 + z1) / 2, col, k);
  }
  return yr;
}

// גג ארבעה שיפועים (הרכס לאורך הצד הארוך)
export function roofHip(B, x0, z0, x1, z1, y, col, o = 0.5, p = 0.52, k = K8.tiles) {
  const X0 = x0 - o, X1 = x1 + o, Z0 = z0 - o, Z1 = z1 + o;
  const W = X1 - X0, D = Z1 - Z0;
  const drop = o * Math.tan(p);
  const ye = y - drop;
  const alongX = W >= D;
  const half = (alongX ? D : W) / 2;
  const yr = ye + half * Math.tan(p);
  if (alongX) {
    const zm = (Z0 + Z1) / 2, ra = X0 + half, rb = X1 - half;
    Q(B, [X0, ye, Z1], [X1, ye, Z1], [rb, yr, zm], [ra, yr, zm], [0, 1, 1], col, k);
    Q(B, [X0, ye, Z0], [X1, ye, Z0], [rb, yr, zm], [ra, yr, zm], [0, 1, -1], col, k);
    T3(B, [X0, ye, Z0], [X0, ye, Z1], [ra, yr, zm], [-1, 1, 0], col, k);
    T3(B, [X1, ye, Z0], [X1, ye, Z1], [rb, yr, zm], [1, 1, 0], col, k);
    B.box(rb - ra + 0.1, 0.12, 0.22, (ra + rb) / 2, yr + 0.02, zm, col, k);
  } else {
    const xm = (X0 + X1) / 2, ra = Z0 + half, rb = Z1 - half;
    Q(B, [X1, ye, Z0], [X1, ye, Z1], [xm, yr, rb], [xm, yr, ra], [1, 1, 0], col, k);
    Q(B, [X0, ye, Z0], [X0, ye, Z1], [xm, yr, rb], [xm, yr, ra], [-1, 1, 0], col, k);
    T3(B, [X0, ye, Z0], [X1, ye, Z0], [xm, yr, ra], [0, 1, -1], col, k);
    T3(B, [X0, ye, Z1], [X1, ye, Z1], [xm, yr, rb], [0, 1, 1], col, k);
    B.box(0.22, 0.12, rb - ra + 0.1, xm, yr + 0.02, (ra + rb) / 2, col, k);
  }
  B.flat([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], ye - 0.01, 0xe9e2d4, K.plaster, false, [[[x0, z0], [x0, z1], [x1, z1], [x1, z0]]]);
  // מרזב / קרניז
  for (const [a, b] of [[[X0, Z0], [X1, Z0]], [[X1, Z0], [X1, Z1]], [[X1, Z1], [X0, Z1]], [[X0, Z1], [X0, Z0]]]) B.segBox(a[0], a[1], b[0], b[1], ye - 0.16, ye, 0.1, 0xf1ede6, K.lacquer);
  return yr;
}

// גג שטוח: לוח + מעקה (parapet) עם קופינג
export function roofFlat(B, x0, z0, x1, z1, y, wallCol, wallK, par = 0.55, coping = C.stoneLight) {
  B.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y + 0.05, 0xb8b2a6, K.roof, true);
  const t = 0.22;
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) {
    B.segBox(a[0], a[1], b[0], b[1], y, y + par, t, wallCol, wallK);
    B.segBox(a[0], a[1], b[0], b[1], y + par, y + par + 0.06, t + 0.08, coping, K.stone);
  }
}

// מעקה: זכוכית (מודרני), סורג ברזל, או עמודוני אבן (ארמון)
export function railing(B, G, ax, az, bx, bz, y, type, col = C.iron) {
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 0.05) return;
  const ux = (bx - ax) / L, uz = (bz - az) / L;
  if (type === 'glass') {
    G.segBox(ax, az, bx, bz, y + 0.05, y + 1.0, 0.03, 0x9fc3cc, K.glass);
    B.segBox(ax, az, bx, bz, y + 0.98, y + 1.04, 0.06, 0x9aa2a8, K.metal);
    return;
  }
  if (type === 'spindle') {
    B.segBox(ax, az, bx, bz, y, y + 0.12, 0.3, C.stoneLight, K.stone);
    B.segBox(ax, az, bx, bz, y + 0.86, y + 0.98, 0.32, C.stoneLight, K.stone);
    const n = Math.max(2, Math.floor(L / 0.28));
    for (let i = 0; i <= n; i++) { const t = i / n; B.cyl(0.06, 0.74, ax + ux * L * t, y + 0.49, az + uz * L * t, C.stoneLight, K.stone, 6, false, 0.045); }
    return;
  }
  B.segBox(ax, az, bx, bz, y + 0.95, y + 1.0, 0.05, col, K.metal);
  B.segBox(ax, az, bx, bz, y + 0.12, y + 0.15, 0.03, col, K.metal);
  const n = Math.max(2, Math.floor(L / 0.13));
  for (let i = 0; i <= n; i++) { const t = i / n; B.box(0.022, 0.83, 0.022, ax + ux * L * t, y + 0.55, az + uz * L * t, col, K.metal); }
}

// עצים: זית, ברוש, הדר, אורן, דקל
export function tree(B, x, y, z, s, type) {
  if (type === 'cypress') {
    B.cyl(0.1 * s, 0.8 * s, x, y + 0.4 * s, z, C.trunk, K.wood, 6, false);
    B.cyl(0.62 * s, 4.6 * s, x, y + 3.0 * s, z, 0x35552e, K.leaf, 8, true, 0.12 * s);
    return;
  }
  if (type === 'palm') {
    B.cyl(0.2 * s, 5.4 * s, x, y + 2.7 * s, z, 0x7a6448, K.wood, 7, false, 0.15 * s);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      B.at(x, y + 5.4 * s, z, a);
      B.box(0.5 * s, 0.05, 2.6 * s, 0, -0.3 * s, 1.15 * s, i % 2 ? 0x5f8a3a : 0x4f7a32, K.leaf, 0);
      B.pop();
    }
    B.cyl(0.32 * s, 0.6 * s, x, y + 5.3 * s, z, 0x6a5a3a, K.wood, 7, true, 0.2 * s);
    return;
  }
  const crown = type === 'olive' ? C.olive : type === 'pine' ? 0x3f6436 : C.leaf;
  const th = type === 'pine' ? 3.0 : 1.6;
  B.cyl(0.13 * s, th * s, x, y + (th / 2) * s, z, C.trunk, K.wood, 7, false, 0.09 * s);
  if (type === 'pine') {
    B.cyl(1.7 * s, 1.1 * s, x, y + 3.4 * s, z, crown, K.leaf, 9, true, 1.1 * s);
    B.cyl(1.2 * s, 0.8 * s, x + 0.2 * s, y + 4.1 * s, z, crown, K.leaf, 9, true, 0.5 * s);
    return;
  }
  B.cyl(1.25 * s, 1.0 * s, x, y + 2.0 * s, z, crown, K.leaf, 9, true, 0.9 * s);
  B.cyl(0.95 * s, 0.8 * s, x + 0.2 * s, y + 2.75 * s, z - 0.1 * s, crown, K.leaf, 9, true, 0.35 * s);
  if (type === 'citrus') for (let i = 0; i < 7; i++) { const a = i * 0.9; B.box(0.11, 0.11, 0.11, x + Math.cos(a) * 1.15 * s, y + (1.8 + (i % 3) * 0.35) * s, z + Math.sin(a) * 1.15 * s, 0xe8a23a, K.lacquer, a); }
}

// ערוגת פרחים: מסגרת אבן, אדמה, שיחים ופרחים
export function flowerPlot(B, x, y, z, w, d, ry, seed) {
  B.at(x, y, z, ry);
  B.box(w, 0.22, d, 0, 0.11, 0, C.stoneLight, K.stone, 0, { bottom: true });
  B.box(w - 0.1, 0.02, d - 0.1, 0, 0.225, 0, C.soil, K.soil);
  const n = Math.max(2, Math.floor(w / 0.4));
  const cols = [0xd8456a, 0xf2c640, 0xf4f0e8, 0xa463c9, 0xef7d3a];
  for (let i = 0; i < n; i++) {
    const px = -w / 2 + 0.25 + (i * (w - 0.5)) / Math.max(1, n - 1);
    const hgt = 0.2 + hash(seed + i) * 0.25;
    B.box(0.3, hgt, d - 0.35, px, 0.22 + hgt / 2, 0, i % 2 ? C.leaf : C.leaf2, K.leaf, 0);
    B.box(0.14, 0.08, 0.14, px + 0.05, 0.25 + hgt, -0.12, cols[(seed + i) % cols.length], K.fabric, 0);
    B.box(0.12, 0.07, 0.12, px - 0.06, 0.24 + hgt, 0.14, cols[(seed + i + 2) % cols.length], K.fabric, 0);
  }
  B.pop();
}

export function bench(B, x, y, z, ry) {
  B.at(x, y, z, ry);
  for (const s of [-0.7, 0.7]) { B.box(0.06, 0.42, 0.42, s, 0.21, 0, C.iron, K.metal); B.box(0.06, 0.5, 0.06, s, 0.66, 0.2, C.iron, K.metal); }
  for (let i = 0; i < 3; i++) B.box(1.6, 0.035, 0.12, 0, 0.44, -0.15 + i * 0.14, C.wood, K.wood);
  for (let i = 0; i < 2; i++) B.box(1.6, 0.11, 0.03, 0, 0.62 + i * 0.16, 0.22, C.wood, K.wood);
  B.pop();
}

// פנס גינה: עמוד וראש מאיר
export function lampPost(B, x, y, z, h = 3.2, grand = false) {
  B.cyl(0.07, h, x, y + h / 2, z, C.iron, K.metal, 7, false, 0.05);
  B.cyl(0.14, 0.2, x, y + 0.1, z, C.iron, K.metal, 8);
  if (grand) {
    B.box(0.32, 0.42, 0.32, x, y + h + 0.2, z, C.lamp, K.lamp);
    B.cyl(0.26, 0.14, x, y + h + 0.48, z, C.iron, K.metal, 4, true, 0.04);
  } else {
    B.cyl(0.16, 0.32, x, y + h + 0.1, z, C.lamp, K.lamp, 8, true, 0.12);
    B.cyl(0.22, 0.08, x, y + h + 0.3, z, C.iron, K.metal, 8);
  }
}

// מסוק חונה (רוטור עומד — D-373: "המסוק חונה על המנחת"), צבע מנהלים
export function helicopter(B, G, x, y, z, ry) {
  // (r4-crit-look) היה בנוי מעשר קופסאות. עכשיו גוף מעוגל אחד לאורך תחנות [z, חצי רוחב, למעלה, למטה], ובו חלונות ופס לפי המקום
  B.at(x, y, z, ry);
  const body = 0x1d2a44, stripe = 0xc9a24a, dark = 0x23272c, NS = 18;
  const loft = (st, nz, pick) => {
    const at = (t) => { let i = 0; while (i < st.length - 2 && t > st[i + 1][0]) i++; const a = st[i], b = st[i + 1], k = (t - a[0]) / (b[0] - a[0]), e = k * k * (3 - 2 * k); return [t, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e]; };
    const rings = [];
    for (let i = 0; i <= nz; i++) { const z0 = st[0][0], z1 = st[st.length - 1][0], q = at(z0 + (z1 - z0) * (i / nz)); rings.push(Array.from({ length: NS }, (_, j) => { const a = ((j + 0.5) / NS) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), p = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.86); return [q[1] * p(c), (q[2] + q[3]) / 2 + ((q[2] - q[3]) / 2) * p(n), q[0]]; })); }
    for (let i = 0; i < nz; i++) for (let j = 0; j < NS; j++) {
      const a = rings[i][j], b = rings[i][(j + 1) % NS], c = rings[i + 1][(j + 1) % NS], d = rings[i + 1][j], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], r = pick(m);
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = n[0] * m[0] + n[1] * (m[1] - 1.3) >= 0 ? 1 : -1; n = n.map((k) => (k * s) / l);
      if (s > 0) B.quad(a, b, c, d, n, r[0], r[1]); else B.quad(a, d, c, b, n, r[0], r[1]);
    }
  };
  loft([[-2.5, 0.05, 1.2, 1.02], [-2.2, 0.46, 1.5, 0.74], [-1.55, 0.74, 1.86, 0.58], [-0.6, 0.82, 2.04, 0.54], [0.6, 0.8, 2.02, 0.56], [1.4, 0.58, 1.94, 0.84], [2.2, 0.28, 1.84, 1.26], [5.5, 0.13, 1.74, 1.5]], 34, ([X, Y, Z]) => {
    if (Z < -1.0 && Y > 1.12 && Math.abs(X) > 0.05) return [C.glass, K.glass];
    if (Z > -0.82 && Z < 0.86 && Y > 1.18 && Y < 1.74 && !(Z > 0.0 && Z < 0.16)) return [C.glass, K.glass];
    if (Y > 0.86 && Y < 1.08 && Z > -1.9) return [stripe, K.lacquer];
    if (Z > 4.4 && Z < 4.75) return [stripe, K.lacquer];
    return [body, K.lacquer];
  });
  loft([[-0.9, 0.12, 2.06, 1.96], [-0.45, 0.4, 2.3, 1.9], [0.8, 0.42, 2.34, 1.9], [1.7, 0.16, 2.06, 1.86]], 9, ([X, Y, Z]) => (Math.abs(X) > 0.24 && Z > -0.1 && Z < 0.5 && Y > 2.02 && Y < 2.24 ? [dark, K.metal] : [body, K.lacquer]));
  for (const s of [-0.24, 0.24]) B.rod([s, 2.1, 1.05], [s, 2.16, 1.75], 0.085, dark, K.metal, 8, true);
  // מגלשים עם קצה מורם
  for (const s of [-1, 1]) {
    const p = [[s * 1.0, 0.26, -1.95], [s * 1.0, 0.1, -1.6], [s * 1.0, 0.05, -1.2], [s * 1.0, 0.05, 1.55]]; for (let i = 0; i < 3; i++) B.rod(p[i], p[i + 1], 0.045, C.metal, K.metal, 6, true);
    for (const q of [-0.85, 0.85]) B.rod([s * 0.5, 0.68, q], [s * 1.0, 0.06, q], 0.035, C.metal, K.metal, 6);
  }
  // סנפיר, מייצב ורוטור זנב
  for (const s of [-1, 1]) { const f = [[s * 0.045, 1.6, 4.95], [s * 0.045, 1.6, 5.6], [s * 0.03, 2.75, 6.05], [s * 0.03, 2.75, 5.7]]; if (s > 0) B.quad(f[3], f[2], f[1], f[0], [1, 0, 0], body, K.lacquer); else B.quad(f[0], f[1], f[2], f[3], [-1, 0, 0], body, K.lacquer); }
  B.quad([-0.045, 1.6, 4.95], [-0.03, 2.75, 5.7], [0.03, 2.75, 5.7], [0.045, 1.6, 4.95], [0, 0.54, -0.84], stripe, K.lacquer); B.quad([0.045, 1.6, 5.6], [0.03, 2.75, 6.05], [-0.03, 2.75, 6.05], [-0.045, 1.6, 5.6], [0, -0.36, 0.93], body, K.lacquer);
  B.box(1.7, 0.045, 0.42, 0, 1.68, 4.55, body, K.lacquer); for (const s of [-0.85, 0.85]) B.box(0.04, 0.34, 0.5, s, 1.7, 4.55, stripe, K.lacquer);
  B.rod([0.04, 2.0, 5.62], [0.2, 2.0, 5.62], 0.05, C.metal, K.metal, 6, true); B.box(0.02, 1.5, 0.12, 0.2, 2.0, 5.62, dark, K.metal);
  // רוטור עומד: ציר, ראש, ארבעה להבים דקים שנוטים מעט מטה
  B.cyl(0.1, 0.42, 0, 2.5, 0.1, C.metal, K.metal, 8); B.cyl(0.24, 0.12, 0, 2.7, 0.1, dark, K.metal, 10);
  for (let i = 0; i < 4; i++) { const a = 0.4 + (i * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a), P = (r, w, h) => [c * r - n * w, 2.72 - r * r * 0.006 + h, 0.1 + n * r + c * w];
    for (const [r0, r1, k] of [[0.2, 0.9, 0.06], [0.9, 2.9, 0.13], [2.9, 4.7, 0.13], [4.7, 5.05, 0.13]]) { const col = r0 > 4 ? stripe : dark; B.quad(P(r0, k, 0.02), P(r1, k, 0.02), P(r1, -k, 0.02), P(r0, -k, 0.02), [0, 1, 0], col, K.metal); B.quad(P(r0, -k, -0.01), P(r1, -k, -0.01), P(r1, k, -0.01), P(r0, k, -0.01), [0, -1, 0], col, K.metal); } }
  B.pop();
}

// דגל ישראל על תורן
export function flag(B, x, y, z, ry) {
  B.cyl(0.06, 7, x, y + 3.5, z, 0xd9dcdf, K.metal, 8, false, 0.04);
  B.cyl(0.11, 0.12, x, y + 7.05, z, C.gold, K.metal, 8);
  B.at(x, y, z, ry);
  const w = 1.8, h = 1.3, y0 = 5.6;
  B.box(w, h, 0.02, w / 2 + 0.06, y0 + h / 2, 0, 0xffffff, K.fabric);
  for (const yy of [0.17, h - 0.17]) B.box(w, 0.14, 0.03, w / 2 + 0.06, y0 + yy, 0, C.blue, K.fabric);
  // מגן דוד: שני משולשים מקווים דקים
  const cx = w / 2 + 0.06, cy = y0 + h / 2, r = 0.3;
  for (const rot of [Math.PI / 2, -Math.PI / 2]) {
    const P = [0, 1, 2].map((i) => [cx + Math.cos(rot + (i * 2 * Math.PI) / 3) * r, cy + Math.sin(rot + (i * 2 * Math.PI) / 3) * r]);
    for (let i = 0; i < 3; i++) {
      const a = P[i], b = P[(i + 1) % 3];
      for (const zz of [-0.016, 0.016]) B.rod([a[0], a[1], zz], [b[0], b[1], zz], 0.022, C.blue, K.fabric, 4, true);
    }
  }
  B.pop();
}

// נדנדה לילדים (בלי דמויות)
export function swing(B, x, y, z, ry) {
  B.at(x, y, z, ry);
  for (const s of [-1.1, 1.1]) for (const d of [-0.7, 0.7]) B.rod([s, 0, d], [s, 2.2, 0], 0.05, 0xc0502f, K.lacquer, 6);
  B.rod([-1.15, 2.2, 0], [1.15, 2.2, 0], 0.06, 0xc0502f, K.lacquer, 6);
  for (const s of [-0.45, 0.45]) {
    for (const e of [-0.2, 0.2]) B.rod([s + e, 2.2, 0], [s + e, 0.5, 0], 0.012, C.metal, K.metal, 4);
    B.box(0.5, 0.04, 0.22, s, 0.5, 0, 0xe0b040, K.lacquer);
  }
  B.pop();
}

// גינת ירק, מחסן כלים, פרגולה
export function vegPatch(B, x, y, z, w, d) {
  B.box(w, 0.28, d, x, y + 0.14, z, C.woodDark, K.wood, 0, { bottom: true });
  B.box(w - 0.12, 0.02, d - 0.12, x, y + 0.28, z, C.soil, K.soil);
  for (let r = 0; r < 3; r++) for (let i = 0; i < Math.floor(w / 0.45); i++) {
    const px = x - w / 2 + 0.3 + i * 0.45, pz = z - d / 2 + 0.4 + r * ((d - 0.8) / 2);
    B.box(0.22, 0.2 + hash(i + r * 9) * 0.15, 0.22, px, y + 0.38, pz, r === 1 ? 0x5f9a3a : 0x7aa548, K.leaf, i);
    if (r === 0 && i % 2) B.box(0.09, 0.09, 0.09, px, y + 0.52, pz, 0xd8402a, K.lacquer);
  }
}
export function shed(B, x, y, z, w, d) {
  B.box(w, 2.1, d, x, y + 1.05, z, 0x8b6b48, K.wood, 0, { bottom: true });
  B.box(0.9, 1.8, 0.04, x, y + 0.9, z + d / 2 + 0.02, 0x6b4f34, K.wood);
  roofGable(B, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + 2.1, 0x5a5550, 0x8b6b48, K.wood, 0.2, 0.45, K.roof);
}
export function pergola(B, x, y, z, w, d) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.14, 2.5, 0.14, x + sx * (w / 2 - 0.1), y + 1.25, z + sz * (d / 2 - 0.1), C.wood, K.wood);
  for (const sz of [-1, 1]) B.box(w + 0.3, 0.16, 0.1, x, y + 2.45, z + sz * (d / 2 - 0.1), C.wood, K.wood);
  for (let i = 0; i <= Math.floor(w / 0.35); i++) B.box(0.06, 0.1, d + 0.3, x - w / 2 + i * 0.35, y + 2.58, z, C.wood, K.wood);
  B.box(w - 0.6, 0.06, d - 0.8, x, y + 0.08, z, C.paving, K.paving, 0, { bottom: true });
  // שולחן גינה וכיסאות
  B.cyl(0.55, 0.04, x, y + 0.74, z, C.white, K.lacquer, 12);
  B.cyl(0.04, 0.7, x, y + 0.38, z, C.metal, K.metal, 6);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; B.box(0.42, 0.45, 0.42, x + Math.cos(a) * 0.85, y + 0.23, z + Math.sin(a) * 0.85, C.white, K.lacquer, a); }
}
// מיטת שיזוף ושמשייה
export function lounger(B, x, y, z, ry, i) {
  B.at(x, y, z, ry);
  B.box(0.65, 0.08, 1.9, 0, 0.3, 0, C.white, K.lacquer);
  B.box(0.6, 0.06, 0.6, 0, 0.5, -0.75, C.white, K.lacquer, 0);
  for (const s of [-0.28, 0.28]) for (const d of [-0.8, 0.8]) B.box(0.04, 0.28, 0.04, s, 0.14, d, C.metal, K.metal);
  B.box(0.6, 0.05, 1.3, 0, 0.36, 0.25, i % 2 ? 0x1f9aa6 : 0xe6e1d6, K.fabric);
  B.pop();
}
export function umbrella(B, x, y, z) {
  B.cyl(0.03, 2.3, x, y + 1.15, z, C.metal, K.metal, 6, false);
  B.cyl(1.3, 0.35, x, y + 2.25, z, 0xf2efe6, K.fabric, 10, false, 0.05);
}

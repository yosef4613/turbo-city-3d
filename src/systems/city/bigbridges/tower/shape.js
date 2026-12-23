// גשר המגדלים — הגאומטריה: הגרסה הרחוקה (farGeo — כל הגשר הקבוע, רשת אחת), הכנף הנפתחת, המחסום והרמזור.
// הגרסה הקרובה המלאה — near.js (מחליפה את הרחוקה). המידות, הצבעים ואבני הבניין — parts.js.
// קואורדינטות עולם, חוץ מהכנף, המחסום והעמוד (מקומיות לציר).
import { Geo } from '../../geo.js';
import { ROAD_LIFT } from '../../roads.js';
import { TB } from '../../../../shared/bigbridges.js';
import {
  B, C, D, SEED, TOWERS, SPANS, VIA, plain, lamp, glow, ash, tiles, flood, mix, ngon, rect, frame, wash, hull, roofAt, chainAt,
  wrect, wbox, arch, archWall, reveal, ring, disc, hoop, plaques,
} from './parts.js';

const FACES = [[0, -1], [0, 1], [1, 0], [-1, 0]]; // נורמלים: הצד של הכביש, הפתח, והצדדים

function farTower(b) {
  // מרחוק הסיתות לא נראה — הקירות באבן מוארת (בקרוב מאירים אותם פנסי ההצפה של floodLamps)
  const wall = flood(mix(C.stone, C.stone2, 0.6), (y) => (y < 40 ? 0.34 : wash(0.42, 0.13)(y))), li = flood(C.light, wash(0.46, 0.2)), tur = flood(C.stone, wash(0.42, 0.13)), win = lamp(C.warm), cop = flood(C.copper, 0.05, SEED.COOL), sl = tiles(C.slate, 5);
  const { HX, HZ, TX, TZ, TR, Y0, S1, S2, S3, S4, TT, GO, GR, GI, GIR, SP } = D, body = (o) => rect(HX + o, HZ + o), G = (k) => frame(0, 0, FACES[k][0], FACES[k][1]);
  // הבסיס
  b.mold((o) => hull(o, 0), [[1.3, -4, 0.5], [1.2, 1.9, 1]], [ash(C.deep, 33, 2.2, 1)]); b.mold((o) => hull(o, 0), [[1.2, 1.9], [0.15, 2.9], [0.12, Y0]], [li, flood(C.stone2, 0.3)]);
  b.cap(plain(C.stone2), hull(0.12, 0), Y0);
  // החזיתות: שער, חלונות, אומנות, גמלון עם שעון
  const P = arch(0, GO, Y0, SP, GR, 5), Q = arch(0, GI, Y0, SP, GIR, 5);
  for (const k of [0, 1]) {
    const F = G(k); archWall(b, F, wall, -9.4, 9.4, Y0, S1, P, HZ); ring(b, F, li, Q, P, HZ, HZ, false);
    for (const u of [-6.2, 0, 6.2]) { wrect(b, F, win, u - 1.3, 25.4, u + 1.3, 30.4, HZ + 0.04); wrect(b, F, win, u - 1.15, 35.3, u + 1.15, 40.3, HZ + 0.04); }
    for (const u of k ? [0] : [-7.44, -3.72, 0, 3.72, 7.44]) wrect(b, F, win, u - 0.75, 45.5, u + 0.75, 49.3, HZ + 0.04);
    for (const u of [-3.1, 3.1]) wrect(b, F, li, u - 0.3, S1 + 1, u + 0.3, S4, HZ + 0.06);
    farGable(b, F, 1, 3.2, 58.6, 61.6, HZ + 0.8, li, cop, true);
  }
  reveal(b, G(1), flood(C.stone, 0.3), Q, HZ, -HZ, 0.8, 0.8);
  // הצדדים: חלונות, תא המפעיל (בצד אחד) וגמלון קטן
  for (const k of [2, 3]) {
    const F = G(k); wrect(b, F, wall, -5, Y0, 5, S1, HX);
    for (const u of [-2.45, 2.45]) { wrect(b, F, win, u - 1.1, 25.4, u + 1.1, 30.7, HX + 0.04); wrect(b, F, win, u - 0.95, 35.3, u + 0.95, 40.2, HX + 0.04); }
    wrect(b, F, win, -1.2, Y0, 1.2, 12, HX + 0.04); wrect(b, F, li, -0.3, S1 + 1, 0.3, S4, HX + 0.06);
    if (k === 3) wrect(b, F, li, -2.3, 14.6, 2.3, 20.2, HX + 0.15);
    farGable(b, F, 0, 2.2, 56.8, 59.4, HX + 0.8, li, cop, false);
  }
  { const p = (r) => ngon(HX + 0.35, 0, r, 6, 0.5); b.mold(p, [[1, 12.6, 0.6], [2.75, 14], [2.75, 15.6], [2.75, 17.8], [0.1, 20.8]], [li, li, win, cop], (i) => i < 3 || i > 4); }
  // הגוף, הכרכובים והגג
  b.band(wall, body(0), S1, body(0), S4 + 0.2, 1, 0.85);
  for (const y of [S1, S2, S3]) b.mold(body, [[0, y, 0.55], [0.38, y + 0.4], [0, y + 0.95]], li);
  b.mold(body, [[0, S4 - 0.1, 0.5], [0.72, S4 + 0.9], [0.72, S4 + 3.3]], [tur, li]);
  const R = D.ROOF; b.band(sl, rect(R[0][0], R[0][1]), R[0][2], rect(R[1][0], R[1][1]), R[1][2], 0.8, 0.9); b.band(sl, rect(R[1][0], R[1][1]), R[1][2], rect(R[2][0], R[2][1]), R[2][2] + 0.6, 0.85, 1.1);
  b.quad(cop, [-3.3, 66.6, 0.4], [3.3, 66.6, 0.4], [3.3, 66.6, -0.4], [-3.3, 66.6, -0.4]);
  b.lathe(0, 0, [[1, 66.4], [1, 68.4], [1.35, 68.5], [0.08, 74]], [win, cop, cop], 4);
  // הצריחונים
  for (const x of [-TX, TX]) for (const z of [-TZ, TZ]) {
    const out = (i) => { const t = ((i + 1) / 8) * Math.PI * 2, nx = Math.sin(t) * Math.sign(x), nz = Math.cos(t) * Math.sign(z); return !(nx < -0.5 && nz < 0.5); }, L = (p, m) => b.lathe(x, z, p, m, 8, 0.5, out);
    L([[2.32, Y0, 0.8], [2.32, 11.4]], li); L([[TR, 11.4], [TR, S1 + 0.8]], tur); L([[TR, S1 + 1], [TR, S3 + 0.7]], tur); L([[TR, S3 + 0.8], [TR, S4 + 0.6]], tur);
    L([[2.4, S4 + 0.6, 0.8], [2.4, S4 + 1.6]], li); b.lathe(x, z, [[1.8, S4 + 1.6], [1.8, TT - 0.5]], win, 4);
    b.lathe(x, z, [[2.45, TT - 0.6, 0.9], [1.5, TT + 2.5]], cop, 8); for (let i = 0; i < 8; i++) { const A = ngon(x, z, 1.5, 8); b.tri(cop, [A[i][0], TT + 2.5, A[i][1]], [A[(i + 1) % 8][0], TT + 2.5, A[(i + 1) % 8][1]], [x, TT + 8.6, z]); }
  }
}
function farGable(b, F, k, w, ys, ya, d, li, cop, clock) {
  b.quad(li, F(-w, 53, d), F(w, 53, d), F(w, ys, d), F(-w, ys, d)); b.tri(li, F(-w, ys, d), F(w, ys, d), F(0, ya, d));
  const vc = (53 + ys) / 2 + 0.75; disc(b, F, clock ? flood([0.95, 0.95, 0.9], 0.48, SEED.SOFT) : plain('#1F4A63'), 0, vc, clock ? 1.8 : 1.3, clock ? 7 : 4, d + 0.05);
  for (const s of [-1, 1]) { const e = F(s * w, 53.6, d), f = F(s * w, 53.6, roofAt(k, 53.7) - 0.5), g = F(s * w, ys, roofAt(k, ys) - 0.4), h = F(s * w, ys, d), r0 = F(0, ya, d), r1 = F(0, ya, roofAt(k, ya) - 0.6); if (s > 0) { b.quad(li, e, f, g, h, 0.8); b.quad(cop, h, g, r1, r0); } else { b.quad(li, f, e, h, g, 0.8); b.quad(cop, g, h, r0, r1); } }
}

function farPylon(b, y, water) {
  const li = flood(C.light, 0.3), st = flood(C.stone, 0.22), cop = flood(C.copper, 0.05, SEED.COOL), { PX, PH, PZ } = D;
  for (const s of [-1, 1]) {
    const p = (o) => rect(PH + o, PZ + o).map(([x, z]) => [x + s * PX, z]);
    b.mold(p, [[water ? 1.4 : 0.8, water ? -4 : -1, 0.5], [0.6, y - 0.4], [0, y + 1.4], [0, y + 11, 0.8], [0.55, y + 11.8], [0.55, y + 13.3], [-1.5, y + 16.8], [-2.3, y + 19.8]], [flood(C.stone2, 0.26), li, st, li, li, cop, cop]);
  }
  const P = arch(0, D.GI + 0.35, y + 6.2, y + 6.6, 3.5, 5);
  for (const n of [-1, 1]) { const F = frame(0, 0, 0, n); archWall(b, F, st, -8.7, 8.7, y + 6.2, y + 13, P, 1.6); wrect(b, F, plain('#17384C'), -4.4, y + 11.32, 4.4, y + 12.74, 1.66); }
  reveal(b, frame(0, 0, 0, 1), li, P, 1.6, -1.6); b.quad(li, [-8.7, y + 13, 1.6], [8.7, y + 13, 1.6], [8.7, y + 13, -1.6], [-8.7, y + 13, -1.6]);
}

/** הגרסה הפשוטה — כל הגשר הקבוע, רשת אחת. deck(z) — גובה הסיפון (הכביש המצויר גבוה ממנו ב-ROAD_LIFT) */
export function farGeo(deck) {
  const g = new Geo(12288), w = new B(g, TB.x, 0, 1), dk = (z) => deck(z) + ROAD_LIFT;
  for (const [x, z, s] of TOWERS(TB)) { const b = new B(g, x, z, s); farTower(b); bulkhead(b, dk(TB.hingeN)); }
  const spans = SPANS(TB);
  spans.forEach(([, , z], i) => farPylon(new B(g, TB.x, z, i ? -1 : 1), dk(z), i === 0));
  // גשרוני הראש
  const zN = TB.hingeN - 1.5, zS = TB.hingeS + 1.5, bl = flood(C.blue, 0.2, SEED.COOL), y0 = TB.walkY, y1 = y0 + D.WH;
  for (const s of [-1, 1]) {
    const x0 = s * D.WX - D.WW, x1 = s * D.WX + D.WW;
    w.box(bl, x0, x1, y0, y0 + 1.2, zN, zS, 'nst'); w.box(lamp(C.warm), x0 + 0.1, x1 - 0.1, y0 + 1.2, y1 - 0.6, zN, zS, 'nstb'); w.box(bl, x0, x1, y1 - 0.6, y1, zN, zS, 'nst');
    for (let k = 1; k < 8; k++) { const z = zN + ((zS - zN) * k) / 8; for (const e of [-1, 1]) { const F = frame(s * D.WX, z, e, 0); wrect(w, F, bl, -0.35, y0 + 1.2, 0.35, y1 - 0.6, D.WW + 0.02); } }
    for (const e of [-1, 1]) { const a = [s * D.WX + e * (D.WW + 0.2), y1, 0], r = [s * D.WX, y1 + 0.9, 0]; const p = (q, z) => [q[0], q[1], z], m = plain(C.copperD); if (e > 0) w.quad(m, p(a, zS), p(a, zN), p(r, zN), p(r, zS)); else w.quad(m, p(a, zN), p(a, zS), p(r, zS), p(r, zN)); }
    w.box(lamp(C.ledCool), s * D.WX + s * D.WW - 0.12, s * D.WX + s * D.WW + 0.12, y0 - 0.12, y0 + 0.06, zN, zS, 'ns');
  }
  // השרשראות, קורת השפה והמתלים
  const ch = flood(C.blue, 0.24, SEED.COOL), wh = flood(C.sky, 0.2, SEED.COOL), led = lamp(C.lamp), N = 6;
  for (const [za, zb, zp] of spans) {
    const dir = Math.sign(zb - za), yP = dk(zp) + 10.4, yL = dk(za + (zb - za) * 0.67) + 3.1, at = (s) => chainAt(s, 41.8, yP, yL), Z = (s) => za + (zb - za) * s;
    const S = []; for (let i = 0; i <= N; i++) S.push(i / N); if (dir < 0) S.reverse();
    for (const sd of [-1, 1]) {
      const x = sd * D.CX, up = S.map((s) => [Z(s), at(s)[0]]), lo = S.map((s) => [Z(s), at(s)[1]]);
      w.sweepV(ch, x, 0.32, 0.4, up); w.sweepV(ch, x, 0.3, 0.36, lo); w.sweepZ(led, x, 0.33, 0.07, up.map(([z, y]) => [z, y + 0.34]), 'tb');
      for (let i = 0; i < N; i++) { const f = i % 2; flat(w, wh, [x, (f ? lo : up)[i][1], up[i][0]], [x, (f ? up : lo)[i + 1][1], up[i + 1][0]], 0.3); }
      for (let i = 1; i < N; i++) { const [z, y] = lo[i], q = dk(z) + 0.3; if (y > q + 0.6) flat(w, wh, [x, q, z], [x, y, z], 0.24, true); }
      // קורת השפה
      const e = [za, za + (zb - za) / 3, za + ((zb - za) * 2) / 3, zb].sort((p, q) => p - q).map((z) => [z, dk(z) - 0.62]);
      w.sweepZ(ch, sd * 8.6, 0.16, 0.98, e, sd > 0 ? 'w' : 'e'); w.sweepZ(led, sd * 8.72, 0.08, 0.06, e.map(([z, y]) => [z, y + 0.55]), sd > 0 ? 'wtb' : 'etb');
    }
  }
  viaduct(w, dk, false);
  return g;
}
// פס דק דו־צדדי במישור x קבוע
function flat(w, m, a, c, t, vert = false) {
  const x = a[0], k = t / 2, A = vert ? [[x, a[1], a[2] - k], [x, a[1], a[2] + k], [x, c[1], c[2] + k], [x, c[1], c[2] - k]] : [[x, a[1] - k * 1.3, a[2]], [x, c[1] - k * 1.3, c[2]], [x, c[1] + k * 1.3, c[2]], [x, a[1] + k * 1.3, a[2]]];
  w.quad(m, A[0], A[1], A[2], A[3]); w.quad(m, A[1], A[0], A[3], A[2]);
}

/** הקיר שבקצה הסיפון הקבוע, מול הכנף: פלדה כהה, קשתות השיניים של מנגנון הפתיחה. y — פני הכביש */
export function bulkhead(b, y, near = false) {
  const F = frame(0, 0, 0, 1), d = TB.pier / 2 - 0.03, m = plain(C.iron);
  wrect(b, F, m, -8.42, 7.5, 8.42, y + 0.02, d, [0.7, 0.7, 1, 1]);
  if (near) for (const s of [-1, 1]) wrect(b, F, plain('#A9A59D'), s * 6.95 - 1.45, y + 0.02, s * 6.95 + 1.45, y + 0.13, d);
}

/** גשר הקשתות מאבן בין הגדה הצפונית למגדלון (משותף: near = עם אומנות מפורטות, כרכוב ופנסים) */
export function* viaductSteps(w, dk, near) {
  const V = VIA(TB), seg = near ? 8 : 5, X = D.VX, wall = near ? ash(C.stone, 51, 1.2, 0.56) : flood(C.stone, 0.26), li = flood(C.light, 0.16), li2 = near ? ash(C.stone2, 52) : li, inn = flood(C.stone, 0.2), alga = plain(C.alga), wet = plain(C.wet);
  const top = (z) => dk(z) + 0.36;
  for (let i = 0; i < V.n; i++) {
    const z0 = V.zA + V.p * i, z1 = z0 + V.p, zc = (z0 + z1) / 2, hw = V.p / 2 - V.w, crown = Math.min(dk(z0 + V.w), dk(z1 - V.w)) - 1.72, sp = -0.35;
    for (const s of [-1, 1]) {
      // F: ימינה = -z בצד המזרחי, +z במערבי
      const F = frame(0, zc, s, 0), P = arch(0, hw, sp - 0.4, sp, crown - sp, seg), Q = arch(0, hw + 0.75, sp - 0.4, sp, crown - sp + 0.72, seg), t = (u) => top(zc - s * u);
      archWall(w, F, wall, -V.p / 2, V.p / 2, sp - 0.4, t, P, X, 0.95, 1);
      if (near) ring(w, F, (k) => (k & 1 ? li : li2), P, Q, X, X + 0.07, false);
    }
    reveal(w, frame(0, zc, 1, 0), inn, arch(0, hw, sp - 0.4, sp, crown - sp, seg), X + 0.07, -X - 0.07, 0.8, 0.8);
    if (near) yield;
  }
  for (let i = 0; i <= V.n; i++) {
    const z = V.zA + V.p * i, yt = Math.max(1.1, dk(z) - 2.6), first = i === 0, last = i === V.n; if (last) continue;
    for (const s of [-1, 1]) {
      // שובר מים: מנסרה מחודדת עם כיפה משופעת
      const F = frame(0, z, s, 0), k = V.w - 0.05, n = 2.6, A = (y, f, o = 0) => [F(-k - o, y, X), F(0, y, X + n * f + o), F(k + o, y, X)], pr = (m, a, c, a0 = 1, a1 = 1) => { w.quad(m, a[0], a[1], c[1], c[0], [a0, a0, a1, a1]); w.quad(m, a[1], a[2], c[2], c[1], [a0, a0, a1, a1]); };
      if (near) { pr(alga, A(-4, 1, 0.3), A(0.45, 1, 0.3), 0.6, 0.9); w.tri(wet, ...A(0.45, 1, 0.3)); pr(li, A(yt, 1, 0.12), A(yt + 0.3, 1, 0.12)); } pr(wall, A(near ? 0.45 : -4, 1), A(yt, 1), near ? 0.8 : 0.6); pr(li2, A(yt + (near ? 0.3 : 0), 1, 0.12), A(yt + 1.5, 0));
      // אומנה מעל שובר המים עד הכרכוב, ועמוד פנס
      if (!first && near) { wbox(w, F, li, -0.8, 0.8, yt + 0.6, top(z) + (near ? 0.95 : 0.6), X - (near ? 0.4 : 0), X + 0.34, near ? 'tB' : 'b'); }
      if (near) { wbox(w, F, li, -0.98, 0.98, top(z) + 0.95, top(z) + 1.2, X - 0.5, X + 0.5, 'B'); lantern(w, s * (X - 0.05), top(z) + 1.2, z, 2.9); } else w.lathe(s * (X - 0.05), z, [[0.1, top(z)], [0.1, top(z) + 4.1], [0.28, top(z) + 4.8]], [plain(C.iron), lamp(C.lamp)], 3);
    }
    if (near) yield;
  }
  { const z = V.zB, y = top(z) - 0.1; w.quad(wall, [-X, -4, z], [X, -4, z], [X, y, z], [-X, y, z], [0.6, 0.6, 1, 1]); } // הקצה שמול המגדלון
  // הכרכוב: מכסה את דופן הסיפון
  const pts = []; for (let i = 0, n = near ? 14 : 4; i <= n; i++) { const z = V.zA - 1.5 + ((V.zB + 0.4 - V.zA + 1.5) * i) / n; pts.push([z, top(z) - 0.2]); }
  for (const s of [-1, 1]) { w.sweepZ(li, s * 8.51, 0.41, 0.22, pts, near ? '' : 'b', [1, 0.8]); w.sweepZ(lamp(C.warm), s * 8.72, 0.05, 0.04, pts.map(([z, y]) => [z, y - 0.3]), s > 0 ? 'wtb' : 'etb'); }
}
function viaduct(w, dk, near) { for (const _ of viaductSteps(w, dk, near)) void _; }

/** פנס עירוני קלאסי על עמוד: בסיס ב-y */
export function lantern(b, x, y, z, h = 3.2, seg = 4) {
  const ir = plain(C.iron);
  b.lathe(x, z, [[0.14, y], [0.05, y + h], [0.2, y + h + 0.12]], ir, seg);
  b.lathe(x, z, [[0.17, y + h + 0.12], [0.24, y + h + 0.62]], lamp(C.lamp), seg);
  b.lathe(x, z, [[0.35, y + h + 0.62], [0.02, y + h + 1.15]], ir, seg);
}

/** לוחיות השם דרך לוח השלטים של העיר: PlaneGeometry — מחלקת three (כדי לא לייבא כאן). מחזיר כמה נוספו */
export function addPlaques(board, PlaneGeometry, deck) {
  if (!board || board.mesh) return 0;
  const cell = board.cell(1024, 160, (g, w, h) => {
    g.fillStyle = '#17384C'; g.fillRect(0, 0, w, h); g.strokeStyle = '#D9B66A'; g.lineWidth = 7; g.strokeRect(11, 11, w - 22, h - 22);
    g.fillStyle = '#F2E2B8'; g.font = 'bold 104px Heebo, Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('גשר המגדלים', w / 2, h / 2 + 5);
  });
  const L = plaques(TB, deck); for (const [x, y, z, r, w, h] of L) board.add(cell, new PlaneGeometry(w, h), x, y + ROAD_LIFT, z, r, [0.06, 0.75]);
  return L.length;
}

/** פנסי הצפה ופנסי הגשר לשדה הפנסים של העיר (lamps.js): { x, z, y (ראש, עולם), h, r, sel }. sel 1 = חם. בלי אור חי */
export function floodLamps(deck) {
  const o = [], V = VIA(TB);
  for (const [x, z, s] of TOWERS(TB)) for (const [lx, lz] of [[-14, -10.5], [14, -10.5], [-14, 10.5], [14, 10.5]]) o.push({ x: x + s * lx, z: z + s * lz, y: 42, h: 30, r: 17.5, sel: 1 });
  for (const [za, zb, zp] of SPANS(TB)) { for (const t of [0.32, 0.62, 0.9]) for (const s of [-1, 1]) { const z = za + (zb - za) * t; o.push({ x: TB.x + s * 8.6, z, y: deck(z) + 6.5, h: 6.5, r: 15, sel: 1 }); } for (const s of [-1, 1]) o.push({ x: TB.x + s * 15, z: zp, y: deck(zp) + 14, h: 12, r: 14, sel: 1 }); }
  for (let i = 1; i < V.n; i++) for (const s of [-1, 1]) { const z = V.zA + V.p * i; o.push({ x: TB.x + s * 8.55, z, y: deck(z) + 4.7, h: 4.7, r: 16, sel: 1 }); }
  return o;
}

/** תיבות התנגשות מומלצות, קואורדינטות עולם: [minX, maxX, minZ, maxZ, y0, y1] — רגלי השער, הבסיסים, המגדלונים ואומנות הקשתות */
export function colliderBoxes(deck) {
  const o = [], X = TB.x, V = VIA(TB), top = D.Y0 + 0.95;
  for (const [, z, s] of TOWERS(TB)) {
    const zz = (a, b) => (s > 0 ? [z + a, z + b] : [z - b, z - a]);
    for (const k of [-1, 1]) {
      const xx = (a, b) => (k > 0 ? [X + a, X + b] : [X - b, X - a]);
      o.push([...xx(D.GI, 13.3), ...zz(-8.9, 8.9), D.Y0 - 0.4, D.TT]); // רגל השער עם הצריחונים
      o.push([...xx(17, 24.5), ...zz(-8.7, 5.6), -5, top], [...xx(24.5, 29.8), ...zz(-4.6, 2.6), -5, top]); // החרטום
    }
    o.push([X - 17, X + 17, ...zz(-12.2, 8.75), -5, D.Y0]); // הבסיס (מתחת לכביש)
  }
  SPANS(TB).forEach(([, , z], i) => { for (const k of [-1, 1]) { const a = X + k * 8.5, b = X + k * 13.7; o.push([Math.min(a, b), Math.max(a, b), z - 2.9, z + 2.9, i ? -1 : 3, deck(z) + 13.3]); if (!i) { const c = X + k * 8.2, d = X + k * 17; o.push([Math.min(c, d), Math.max(c, d), z - 3.7, z + 3.7, -5, 4]); } } });
  for (let i = 1; i < V.n; i++) { const z = V.zA + V.p * i; o.push([X - 11.5, X + 11.5, z - V.w, z + V.w, -5, deck(z) - 1.6]); }
  return o;
}

// ---------- הכנף הנפתחת ----------
/** כנף אחת: הציר בראשית, פני הכביש ב-y=0, הכנף נמשכת אל ‎+z עד TB.half. הכנף השנייה — סיבוב 180° סביב y */
export function leafGeo() {
  const g = new Geo(4096), b = new B(g), L = TB.half - 0.03, z0 = 0.05, W = 8.1;
  const blue = flood(C.blue, 0.16, SEED.COOL), skyC = flood(C.sky, 0.18, SEED.COOL), dk = plain('#3B4045'), under = plain('#54636E'), white = plain('#E6E6E0'), yel = plain('#F2B90F'), blk = plain('#17181A'), walk = plain('#8D9094');
  const dep = (z) => 0.95 + 2.15 * (1 - z / L) ** 1.8; // עומק הקורה: 3.1 מ' בציר, 0.95 בקצה
  // פני הכביש והסימון
  b.quad(dk, [-TB.hw, 0, L], [TB.hw, 0, L], [TB.hw, 0, z0], [-TB.hw, 0, z0]);
  for (let i = 0; i < 6; i++) { const z = 0.9 + i * 3.4; b.quad(white, [-0.08, 0.012, z + 1.8], [0.08, 0.012, z + 1.8], [0.08, 0.012, z], [-0.08, 0.012, z]); }
  for (const s of [-1, 1]) b.quad(white, [s * 5.15 - 0.07, 0.012, L - 1], [s * 5.15 + 0.07, 0.012, L - 1], [s * 5.15 + 0.07, 0.012, z0], [s * 5.15 - 0.07, 0.012, z0]);
  b.box(plain('#8A8F92'), -TB.hw, TB.hw, -0.02, 0.02, z0, 0.35, 'bnew');
  // קצה הכנף: פסים צהובים־שחורים אלכסוניים, גם על הפאה הקדמית
  { const n = 16, w = (2 * TB.hw) / n; for (let i = 0; i < n; i++) { const x = -TB.hw + i * w, m = i & 1 ? blk : yel, k = i < n - 1 ? w * 0.9 : 0, k0 = i ? w * 0.9 : 0; b.quad(m, [x, 0.012, L], [x + w, 0.012, L], [x + w + k, 0.012, L - 0.85], [x + k0, 0.012, L - 0.85]); } }
  { const n = 14, w = 16.8 / n; for (let i = 0; i < n; i++) { const x = -8.4 + i * w; b.quad(i & 1 ? blk : yel, [x, -0.55, L], [x + w, -0.55, L], [x + w, 0, L], [x, 0, L]); } b.quad(under, [-8.4, -0.95, L], [8.4, -0.95, L], [8.4, -0.55, L], [-8.4, -0.55, L], 0.7); b.quad(under, [8.4, -0.95, L - 0.03], [-8.4, -0.95, L - 0.03], [-8.4, -0.45, L - 0.03], [8.4, -0.45, L - 0.03], 0.8); }
  // מדרכות, שפה ופס אור
  for (const s of [-1, 1]) {
    const a = s > 0 ? TB.hw : -W, c = s > 0 ? W : -TB.hw;
    b.box(walk, a, c, 0, 0.15, z0, L, 'b'); b.quad(plain('#D8D5CC'), [s * 5.6 - 0.1, 0.155, L], [s * 5.6 + 0.1, 0.155, L], [s * 5.6 + 0.1, 0.155, z0], [s * 5.6 - 0.1, 0.155, z0]);
    b.sweepZ(blue, s * 8.25, 0.16, 0.3, [[z0, -0.3], [L, -0.3]]); b.sweepZ(lamp(C.ledCool), s * 8.43, 0.03, 0.05, [[0.8, -0.3], [L, -0.3]], s > 0 ? 'w' : 'e');
    // המעקה: נמוך ליד הציר (כדי לא להיכנס למגדל כשהכנף למעלה)
    const x = s * 7.98, H = (z) => Math.min(1.1, 0.3 + z * 0.26), n = 13, Z = (i) => 0.5 + ((L - 0.75) * i) / n, pt = [0, 1.05, 3.2, L - 0.12].map((z) => [z || 0.45, 0.15 + H(z || 0.45)]);
    b.sweepZ(skyC, x, 0.055, 0.045, pt); b.sweepZ(blue, x, 0.03, 0.03, [[0.45, 0.36], [L - 0.12, 0.36]], 'b'); b.sweepZ(blue, x, 0.03, 0.03, [[3.2, 0.78], [L - 0.12, 0.78]], 'b');
    for (let i = 0; i <= n; i++) { const z = Z(i), h = H(z); b.box(i % 4 === 0 ? skyC : blue, x - 0.06, x + 0.06, 0.15, 0.15 + h, z - 0.06, z + 0.06, 'tb'); }
    // אורות אדומים ונעילה בקצה
    b.box(plain(C.iron), s * 8.12 - 0.16, s * 8.12 + 0.16, 0.15, 1.5, L - 0.36, L - 0.04, 'b'); b.box(glow('#FF1A10'), s * 8.12 - 0.13, s * 8.12 + 0.13, 1.5, 1.86, L - 0.33, L - 0.07, 'b');
    b.box(glow('#FF1A10'), s * 7.2 - 0.16, s * 7.2 + 0.16, -0.86, -0.62, L - 0.05, L + 0.02, 'n');
    b.box(plain('#B9BEC2'), s * 2.9 - 0.22, s * 2.9 + 0.22, -0.52, -0.2, L - 0.02, L + 0.02, 'n');
  }
  // התחתית: לוח, ארבע קורות קשת מתחדדות עם אוגן, קורות רוחב
  b.quad(under, [-8.1, -0.45, z0], [8.1, -0.45, z0], [8.1, -0.45, L], [-8.1, -0.45, L], [0.65, 0.65, 1, 1]);
  b.quad(under, [8.1, -2.6, z0], [-8.1, -2.6, z0], [-8.1, 0, z0], [8.1, 0, z0], 0.6); b.quad(under, [-8.1, -2.6, z0 + 0.04], [8.1, -2.6, z0 + 0.04], [8.1, -0.45, z0 + 0.04], [-8.1, -0.45, z0 + 0.04], 0.6);
  const N = 9, zz = (i) => z0 + ((L - z0) * i) / N;
  for (const x of [-7.7, -2.7, 2.7, 7.7]) {
    for (let i = 0; i < N; i++) {
      const p = zz(i), q = zz(i + 1), a = -dep(p), c = -dep(q), t = 0.14, f = 0.36;
      b.quad(blue, [x + t, c, q], [x + t, a, p], [x + t, -0.45, p], [x + t, -0.45, q], [1, 1, 0.7, 0.7]); b.quad(blue, [x - t, a, p], [x - t, c, q], [x - t, -0.45, q], [x - t, -0.45, p], [1, 1, 0.7, 0.7]);
      b.quad(skyC, [x - f, a - 0.1, p], [x + f, a - 0.1, p], [x + f, c - 0.1, q], [x - f, c - 0.1, q]);
      for (const s of [-1, 1]) { const X = x + s * f, F = s > 0 ? [[X, c - 0.1, q], [X, a - 0.1, p], [X, a + 0.04, p], [X, c + 0.04, q]] : [[X, a - 0.1, p], [X, c - 0.1, q], [X, c + 0.04, q], [X, a + 0.04, p]]; b.quad(skyC, ...F, 0.9); }
    }
  }
  for (let i = 1; i <= N; i++) {
    const z = zz(i) - (i === N ? 0.25 : 0), d = Math.min(dep(z) * 0.72, 1.5);
    for (const [a, c] of [[-7.56, -2.84], [-2.56, 2.56], [2.84, 7.56]]) b.box(blue, a, c, -d, -0.45, z - 0.1, z + 0.1, 'tew', 0.85, 1);
  }
  // קשתות אלכסון בין הקורות (חיזוק רוח) — קו אחד לכל שדה
  for (let i = 1; i < N - 1; i += 2) for (const s of [-1, 1]) b.beam(skyC, [s * 2.84, -0.7, zz(i)], [s * 7.5, -0.7, zz(i + 1)], 0.13);
  return g;
}

// ---------- המחסום והרמזור ----------
/** זרוע המחסום: הציר בראשית, נמשכת אל ‎+x באורך 7.6 מ' (סגורה = אופקית). עדשות אדומות משני הצדדים, משקולת מאחור */
export function armGeo() {
  const g = new Geo(512), b = new B(g), n = 8, L = 7.6, red = flood('#D3121F', 0.12), wh = flood('#F6F5F0', 0.14, SEED.SOFT), ir = plain(C.iron);
  for (let i = 0; i < n; i++) { const x = 0.25 + ((L - 0.25) * i) / n, q = 0.25 + ((L - 0.25) * (i + 1)) / n, h0 = 0.13 - 0.05 * (i / n), h1 = 0.13 - 0.05 * ((i + 1) / n), m = i & 1 ? wh : red, t = 0.05; b.quad(m, [x, -h0, t], [q, -h1, t], [q, h1, t], [x, h0, t]); b.quad(m, [q, -h1, -t], [x, -h0, -t], [x, h0, -t], [q, h1, -t]); b.quad(m, [x, h0, t], [q, h1, t], [q, h1, -t], [x, h0, -t]); b.quad(m, [x, -h0, -t], [q, -h1, -t], [q, -h1, t], [x, -h0, t], 0.7); }
  b.quad(wh, [L, -0.08, 0.05], [L, -0.08, -0.05], [L, 0.08, -0.05], [L, 0.08, 0.05]);
  b.box(ir, -0.75, 0.28, -0.17, 0.17, -0.09, 0.09); b.box(plain('#5B6166'), -1.05, -0.62, -0.32, 0.32, -0.17, 0.17); // המשקולת
  for (const x of [1.6, 4.2, 7.35]) { b.box(ir, x - 0.13, x + 0.13, 0.08, 0.2, -0.09, 0.09, 'b'); b.box(glow('#FF2015'), x - 0.1, x + 0.1, 0.2, 0.42, -0.07, 0.07, 'b'); }
  for (const s of [-1, 1]) { const F = frame(0, 0, 0, s); disc(b, F, ir, s * 5.6, 0, 0.3, 8, 0.055); disc(b, F, glow('#E8160E'), s * 5.6, 0, 0.22, 8, 0.062); }
  return g;
}
/** מידות העמוד: גובה ציר הזרוע, מרכזי בתי העדשות (y) והפאה הקדמית שלהן (z), הרדיוס. העדשות עצמן — ב-index.js */
export const POST = { pivotY: 1.12, lensY: [3.75, 3.2], lensZ: 0.24, lensR: 0.19 };
/** עמוד הרמזור ותיבת המנגנון: הבסיס ב-y=0, ציר הזרוע ב-(0, POST.pivotY, 0), הרמזור פונה אל ‎+z (הנהגים) */
export function postGeo() {
  const g = new Geo(1024), b = new B(g), ir = plain(C.iron), body = flood(C.blue, 0.1, SEED.COOL), F = frame(0, 0, 0, 1), Fb = frame(0, 0, 0, -1), yel = plain('#F2B90F');
  b.box(plain('#B7B2A6'), -0.62, 0.62, 0, 0.16, -0.72, 0.42, 'b', 1, 0.75);
  b.box(body, -0.42, 0.42, 0.16, 1.42, -0.62, -0.12, 'b', 1, 0.75); b.box(plain(C.sky), -0.48, 0.48, 1.42, 1.52, -0.68, -0.06, 'b'); // תיבת המנגנון מאחורי הזרוע
  wrect(b, Fb, plain('#1F6A9C'), -0.32, 0.3, 0.32, 1.28, 0.63); wrect(b, Fb, yel, -0.12, 0.72, 0.12, 0.96, 0.64);
  hoop(b, F, yel, 0, POST.pivotY, 0.1, 0.24, 8, -0.12, -0.095, 1, false);
  b.lathe(0, -0.34, [[0.13, 1.5], [0.085, 1.75], [0.075, 4.5], [0.13, 4.56], [0.02, 4.8]], ir, 6);
  // בית הרמזור: שתי עדשות, מגן אור ולוח רקע עם שפה לבנה
  wbox(b, F, plain('#E9E7DF'), -0.42, 0.42, 2.74, 4.2, -0.14, -0.1, 'B'); wbox(b, F, plain('#111314'), -0.36, 0.36, 2.8, 4.14, -0.1, -0.07);
  wbox(b, F, plain('#1B1E20'), -0.27, 0.27, 2.9, 4.05, -0.07, 0.2);
  for (const y of POST.lensY) { hoop(b, F, ir, 0, y, POST.lensR, POST.lensR + 0.05, 8, 0.2, 0.26); wbox(b, F, ir, -0.25, 0.25, y + 0.22, y + 0.25, 0.2, 0.44, 'B'); }
  b.box(glow('#FF3018'), -0.09, 0.09, 4.82, 5, -0.43, -0.25, 'b'); // נורת אזהרה בראש
  return g;
}

// החווה — חנות התוצרת (הלוגו farmmarket), חנות הכפר ובית האריזה. מבחוץ ומבפנים באותו חלל; האור בפנים אפוי.
import { BUILD } from '../../shared/farm.js';
import { P0, RIB, SLAT, SHINGLE, LAMP, GLOW, AWN, AWN_IN, C, col, hash1, roomLight } from './site_kit.js';

// 11 הגידולים: שם, צבע, צורה (r — כדור, l — ארוך, s — שק, h — ראש חמנייה, m — מלון)
export const PRODUCE = [
  ['wheat', 'חיטה', '#d8b04a', 's'], ['corn', 'תירס', '#f0c02e', 'l'], ['sunflower', 'חמנייה', '#f2b61c', 'h'], ['veg', 'ירקות', '#4f9a3c', 'v'], ['tomato', 'עגבנייה', '#d8321f', 'r'], ['cucumber', 'מלפפון', '#3f8a35', 'l'],
  ['pepper', 'פלפל', '#e4791c', 'r'], ['strawberry', 'תות', '#d61f33', 'r'], ['melon', 'מלון', '#d9b65a', 'm'], ['onion', 'בצל', '#b9763c', 'r'], ['potato', 'תפוח אדמה', '#b08a55', 'r'],
];
const BY = Object.fromEntries(PRODUCE.map((p) => [p[0], p]));

// ארגז תוצרת עם ערמה: (u, v) מרכז, y תחתית; w לאורך u, d לאורך v
export function crop(k, id, u, v, y, w = 0.7, d = 0.5, h = 0.28, seed = 1, n = 0.75) {
  const P = BY[id] || ['apple', '', '#c9281c', 'r'], cw = '#b89c78', c = P[2], r = (i) => hash1(seed * 97 + i * 13 + Math.round(u * 31 + v * 17));
  for (const e of [-1, 1]) { for (const q of h > 0.25 ? [0.02, h * 0.55] : [h * 0.3]) { const b = h > 0.25 ? h * 0.4 : h * 0.62; k.box(u, v + e * (d / 2 - 0.012), y + q, w, 0.026, b, cw); k.box(u + e * (w / 2 - 0.012), v, y + q, 0.026, d, b, col(cw, 0.86)); } }
  const top = y + h * 0.82, kind = P[3];
  k.box(u, v, y + h * 0.3, w - 0.05, d - 0.05, h * 0.38, col(c, 0.4)); // המילוי שמתחת
  if (kind === 's') { for (const e of [-0.22, 0.2]) k.box(u + e * w, v, y + 0.05, w * 0.42, d * 0.7, h + 0.08, '#e3d1a4', P0, { topCol: col('#efe2bd') }); return; }
  if (kind === 'l') { for (let i = 0; i < 9 * n; i++) { const x = u + (r(i) - 0.5) * (w - 0.36), z = v - d / 2 + 0.08 + ((i % 5) / 4.4) * (d - 0.16), a = (r(i + 40) - 0.5) * 0.5, L = 0.15, cc = col(id === 'corn' && i % 3 === 0 ? '#7fae48' : c, 0.85 + r(i + 9) * 0.3); k.beam([x - Math.cos(a) * L, top + (i > 4 ? 0.07 : 0), z - Math.sin(a) * L], [x + Math.cos(a) * L, top + (i > 4 ? 0.07 : 0), z + Math.sin(a) * L], 0.075, cc); } return; }
  const R = kind === 'm' ? 0.13 : kind === 'h' ? 0.12 : id === 'strawberry' ? 0.045 : 0.068, N = Math.round(Math.min(id === 'strawberry' ? 24 : 16, ((w - 0.08) * (d - 0.08)) / (R * R * 3.2)) * n);
  for (let i = 0; i < N; i++) {
    const q = Math.sqrt((i + 0.5) / N), a = i * 2.399963, x = u + Math.cos(a) * q * (w / 2 - R), z = v + Math.sin(a) * q * (d / 2 - R), t = top + (1 - q) * h * 0.42;
    if (kind === 'h') { k.cyl(x, z, t, R * 1.15, R * 0.8, 0.03, 7, c); k.cyl(x, z, t + 0.02, R * 0.55, R * 0.5, 0.03, 6, '#5a3518'); } else k.ball(x, z, t, R, col(kind === 'v' ? ['#4f9a3c', '#7fb850', '#e07a2a', '#8e3a62'][i % 4] : id === 'pepper' ? ['#d8321f', '#f0b020', '#3f8a35'][i % 3] : c, 0.88 + r(i) * 0.26), R < 0.05 ? 4 : 5, kind === 'm' ? 0.9 : 0.95);
  }
}
const shade = (k, u, v, y, c = C.green) => { k.box(u, v, y + 0.2, 0.025, 0.025, 0.75, C.dark); k.cyl(u, v, y, 0.24, 0.06, 0.2, 9, c); k.box(u, v, y - 0.03, 0.2, 0.2, 0.03, '#ffe9b8', GLOW, { bottom: true, noTop: true }); };

// סוכך פסים משופע: מהקיר (v0, y0) אל השפה (v1, y1), לאורך u0..u1
function awning(k, u0, u1, v0, y0, v1, y1, c, n) {
  const F = (a, b) => [[0, 0], [n, 0], [n, b], [0, b]], s = Math.sign(v1 - v0);
  k.face([[u0, y0, v0], [u1, y0, v0], [u1, y1, v1], [u0, y1, v1]], [0, 1, 0], c, AWN, F(0, 1)); k.face([[u0, y0 - 0.02, v0], [u1, y0 - 0.02, v0], [u1, y1 - 0.02, v1], [u0, y1 - 0.02, v1]], [0, -1, 0], c, AWN_IN, F(0, 1));
  k.face([[u0, y1, v1], [u1, y1, v1], [u1, y1 - 0.26, v1], [u0, y1 - 0.26, v1]], [0, 0, s], c, AWN, F(0, 1)); k.face([[u0, y1, v1 - s * 0.01], [u1, y1, v1 - s * 0.01], [u1, y1 - 0.26, v1 - s * 0.01], [u0, y1 - 0.26, v1 - s * 0.01]], [0, 0, -s], c, AWN_IN, F(0, 1));
}
// גג דו־שיפועי לאורך u עם בליטה
function gable(k, U0, U1, V0, V1, yE, yR, ov, c, par, under = true) {
  const vc = (V0 + V1) / 2, sl = (yR - yE) / (vc - V0), y0 = yE - sl * ov, a = U0 - ov, b = U1 + ov, L = Math.hypot(vc - V0 + ov, yR - y0);
  for (const s of [-1, 1]) {
    const v = vc + s * (vc - V0 + ov), q = [[a, y0, v], [b, y0, v], [b, yR, vc], [a, yR, vc]], f = par === RIB ? [[0, 0], [(b - a) / 0.4, 0], [(b - a) / 0.4, L], [0, L]] : [[0, 0], [b - a, 0], [b - a, L], [0, L]];
    k.face(q.map((p) => [p[0], p[1] + 0.12, p[2]]), [0, 1, 0], c, par, f); if (under) k.face(q, [0, -1, 0], '#8d7a62');
    k.box((a + b) / 2, v, y0 - 0.02, b - a, 0.08, 0.17, C.white); for (const u of [a, b]) k.beam([u, y0 + 0.05, v], [u, yR + 0.05, vc], 0.17, C.white);
  }
}

export function* buildShop(k, S, data) {
  const b = BUILD.shop, U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, HL = k.HL, uc = b.u, yg = HL(b.u, b.v), Y = (h) => yg + h, low = yg - 0.65, FL = (u, v) => HL(u, v) + 0.08;
  const D = [uc - b.dw / 2, uc + b.dw / 2], cr = '#dfd2b4', gr = C.green, DH = 2.5;
  const nw = [[U0 + 0.8, U0 + 4.5], [U1 - 4.5, U1 - 0.8]], sw = [[U0 + 1.1, U0 + 4.4], [U1 - 4.4, U1 - 1.1]], ew = [[2.2, 4.2]];
  const gab = [[0, Y(b.h), b.d / 2, Y(b.top)], [b.d / 2, Y(b.top), b.d, Y(b.h)]];
  k.use('walls'); {
    const o = { bays: 0.32, yg: yg + 0.12 };
    k.wall([U0, V0], [U1, V0], low, Y(b.h), cr, RIB, { ...o, holes: nw.map(([p, q]) => [p - U0, q - U0, Y(0.85), Y(2.65)]) });
    k.wall([U1, V1], [U0, V1], low, Y(b.h), cr, RIB, { ...o, holes: [[U1 - D[1], U1 - D[0], low, Y(DH)], ...sw.map(([p, q]) => [U1 - q, U1 - p, Y(0.95), Y(2.45)])] });
    k.wall([U1, V0], [U1, V1], low, gab, cr, RIB, { ...o, holes: ew.map(([p, q]) => [p, q, Y(1.0), Y(2.4)]) }); k.wall([U0, V1], [U0, V0], low, gab, cr, RIB, o); yield;
    gable(k, U0, U1, V0, V1, Y(b.h), Y(b.top), 0.6, '#4e6b48', SHINGLE(9), false);
    for (const u of [U0, U1]) for (const v of [V0, V1]) k.box(u, v, low, 0.24, 0.24, Y(b.h) - low, C.white);
    const fr = (p, q, y0, y1, v) => { for (const u of [p, q]) k.box(u, v, y0, 0.14, 0.14, y1 - y0, gr); for (const y of [y0 - 0.08, y1 - 0.02]) k.box((p + q) / 2, v, y, q - p + 0.26, 0.2, 0.12, gr); for (const e of [1 / 3, 2 / 3]) k.box(p + (q - p) * e, v, y0, 0.06, 0.08, y1 - y0, gr); };
    for (const [p, q] of nw) fr(p, q, Y(0.85), Y(2.65), V0); for (const [p, q] of sw) fr(p, q, Y(0.95), Y(2.45), V1); yield;
    for (const u of D) k.box(u, V1, low, 0.16, 0.26, Y(DH) - low, gr); k.box(uc, V1, Y(DH), b.dw + 0.3, 0.28, 0.16, gr);
    // סוכך פסים לאורך החזית הדרומית, ועל חלון הראווה מצפון
    awning(k, U0 + 0.2, U1 - 0.2, V1 + 0.05, Y(3.15), V1 + 2.2, Y(2.55), '#2f6b38', 15); awning(k, U0 + 0.4, U1 - 0.4, V0 - 0.05, Y(3.2), V0 - 1.3, Y(2.8), '#2f6b38', 14);
    for (const u of [U0 + 0.35, D[0] - 1.1, D[1] + 1.1, U1 - 0.35]) k.box(u, V1 + 2.1, HL(u, V1 + 2) - 0.3, 0.11, 0.11, Y(2.55) - HL(u, V1 + 2) + 0.3, C.white); yield;
    // לוח השלט הגדול אל הדרך, על הגג, עם גופי תאורה
    k.box(uc, V0 - 0.35, Y(3.55), 10.4, 0.16, 2.2, C.deep); for (const e of [-4, 4]) k.beam([uc + e, Y(5.2), V0 - 0.3], [uc + e, Y(4.5), V0 + 2], 0.1, C.dark);
    for (const e of [-3.6, 0, 3.6]) { k.beam([uc + e, Y(5.75), V0 - 0.35], [uc + e, Y(6.0), V0 - 1.05], 0.05, C.dark); k.box(uc + e, V0 - 1.1, Y(5.9), 0.5, 0.18, 0.12, '#fff0c4', LAMP, { bottom: true }); }
    for (const e of [-1.7, 1.7]) k.box(uc + e, V1 + 0.14, Y(2.75), 0.16, 0.16, 0.26, '#ffe2a6', LAMP, { bottom: true }); yield;
  }
  yield;
  S.put(S.liveCell(1024, 208, S.art.shop()), uc, V0 - 0.45, Y(3.62), 10.2, 2.07, 'n', [0.1, 0.85]);
  S.put(S.liveCell(896, 160, S.art.shop('נכנסים! · ירקות, פירות וזרעים'), 896), uc, V1 + 0.62, Y(3.42), 7.6, 1.36, 's', [0.1, 0.85]);
  k.on('walls', () => { k.box(uc, V1 + 0.52, Y(3.36), 7.8, 0.12, 1.5, C.deep); for (const e of [-3, 3]) k.beam([uc + e, Y(3.4), V1 + 0.5], [uc + e, Y(3.2), V1], 0.1, C.dark); });
  S.put(S.liveCell(300, 256, S.art.logoOnly, 300), uc, V0 - 0.03, Y(0.9), 2.0, 1.72, 'n', [0.1, 0.8]);
  const own = S.put(S.cell(448, 112, S.art.owned, 448), uc, V1 + 2.24, Y(2.62), 2.6, 0.65, 's', [0.18, 0.9]);

  k.use('inner'); {
    const g = k.g, from = g.count, i0 = U0 + 0.1, i1 = U1 - 0.1, j0 = V0 + 0.1, j1 = V1 - 0.1, wc = '#e6dfd0', wood = '#a68c6c';
    const fa = col('#a38d72'); k.pad(i0, j0, i1, j1, [1.75, 0.4], () => fa, P0, 0.08, (i, j) => 0.84 + 0.26 * hash1(j * 17 + (i >> 1) * 3));
    const io = { flip: true, step: 0.9 };
    k.wall([U0, j0], [U1, j0], low, Y(b.h), wc, P0, { ...io, holes: nw.map(([p, q]) => [p - U0, q - U0, Y(0.85), Y(2.65)]) });
    k.wall([U1, j1], [U0, j1], low, Y(b.h), wc, P0, { ...io, holes: [[U1 - D[1], U1 - D[0], low, Y(DH)], ...sw.map(([p, q]) => [U1 - q, U1 - p, Y(0.95), Y(2.45)])] }); yield;
    k.wall([i1, V0], [i1, V1], low, gab, wc, P0, { ...io, holes: ew.map(([p, q]) => [p, q, Y(1.0), Y(2.4)]) }); k.wall([i0, V1], [i0, V0], low, gab, wc, P0, io);
    for (const u of D) k.box(u, (V1 + j1) / 2, low, 0.1, 0.3, Y(DH) - low, '#d8c8a4');
    // תקרת הגג עם קורות
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const v = (e) => b.v + s * (b.d / 2 + 0.6) * (1 - e), sl = (b.top - b.h) / (b.d / 2), y = (e) => Y(b.h - sl * 0.6 + (b.top - b.h + sl * 0.6) * e); k.face([[U0 - 0.6, y(i / 5), v(i / 5)], [U1 + 0.6, y(i / 5), v(i / 5)], [U1 + 0.6, y((i + 1) / 5), v((i + 1) / 5)], [U0 - 0.6, y((i + 1) / 5), v((i + 1) / 5)]], [0, -1, 0], col('#bda98c', 0.86 + 0.24 * hash1(i * 3 + s))); } yield;
    for (const e of [-4.6, -1.5, 1.5, 4.6]) { k.box(uc + e, b.v, Y(3.45), 0.16, b.d - 0.2, 0.2, '#8a6038', P0, { bottom: true }); }
    // הדלפק: עץ עם לוח ירוק, משקל, קופה וצנצנות
    const cv = 22.6, cy = FL(uc, cv);
    k.box(uc, cv, cy - 0.05, 4.4, 0.7, 1.0, '#85694c'); k.box(uc, cv, cy + 0.95, 4.7, 0.92, 0.07, '#c4ab88'); for (let i = 0; i < 9; i++) k.box(uc - 2.05 + i * 0.5125, cv + 0.36, cy + 0.02, 0.44, 0.03, 0.84, col(i % 2 ? '#3a6e40' : '#2f5d34'));
    k.box(uc + 1.55, cv - 0.05, cy + 1.02, 0.46, 0.4, 0.2, '#3a4147'); k.box(uc + 1.55, cv - 0.16, cy + 1.2, 0.4, 0.06, 0.28, '#20262b'); // קופה
    k.box(uc - 1.5, cv, cy + 1.02, 0.36, 0.34, 0.1, '#d9dde0'); k.cyl(uc - 1.5, cv, cy + 1.12, 0.05, 0.05, 0.08, 6, '#8b949a'); k.cyl(uc - 1.5, cv, cy + 1.2, 0.2, 0.25, 0.04, 10, '#c9ced2'); for (const [x, z, c] of [[-0.06, 0, '#d8321f'], [0.09, 0.05, '#d8321f'], [0.01, -0.09, '#e4791c']]) k.ball(uc - 1.5 + x, cv + z, cy + 1.28, 0.07, c); yield;
    for (let i = 0; i < 5; i++) { const u = uc - 0.75 + i * 0.24; k.cyl(u, cv - 0.2, cy + 1.02, 0.08, 0.08, 0.17, 7, ['#b5281c', '#e0a020', '#8e3a62', '#d9772a', '#b5281c'][i]); k.cyl(u, cv - 0.2, cy + 1.19, 0.085, 0.085, 0.035, 7, '#f1ead8'); }
    // ארגזי התוצרת: שני מדפים משופעים לאורך הקירות (מערב ומזרח), וחלון הראווה מצפון — כל 11 הגידולים
    const ids = PRODUCE.map((p) => p[0]);
    const stand = (u, dir, list) => { for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) { const v = j0 + 1.75 + j * 1.48, uu = u + dir * (0.3 + r * 0.55), y = FL(uu, v) + 0.86 - r * 0.32; crop(k, list[(j + r * 2) % list.length], uu, v, y, 0.52, 1.36, 0.2, r * 7 + j, 0.8); } for (let r = 0; r < 3; r++) k.box(u + dir * (0.3 + r * 0.55), j0 + 1.6 + 2.36, FL(u, b.v) - 0.05, 0.5, 5.86, 0.9 - r * 0.32, '#85694c'); }; yield;
    stand(i0, 1, [ids[4], ids[5], ids[6], ids[9], ids[10], ids[3]]); stand(i1, -1, [ids[7], ids[8], ids[1], ids[2], ids[0], ids[4]]);
    for (const [p, q, L] of [[nw[0][0], nw[0][1], [4, 8, 1, 6]], [nw[1][0], nw[1][1], [7, 2, 5, 10]]]) { k.box((p + q) / 2, j0 + 0.42, FL(p, V0) - 0.05, q - p, 0.8, 0.74, '#98795a'); for (let i = 0; i < 4; i++) crop(k, ids[L[i]], p + 0.45 + i * ((q - p - 0.9) / 3), j0 + 0.42, FL(p, V0) + 0.69, 0.8, 0.66, 0.2, 40 + i); }
    // מדף הזרעים מאחורי הדלפק (קיר צפוני, בין החלונות) עם לוח המחירים מעליו
    for (const y of [0.35, 0.95]) { k.box(uc - 0.0, j0 + 0.2, FL(uc, V0) + y, 3.5, 0.36, 0.05, wood); } for (const e of [-1.75, 0, 1.75]) k.box(uc + e, j0 + 0.2, FL(uc, V0) - 0.05, 0.06, 0.38, 1.35, wood); yield;
    // סלים תלויים, צמות בצל, ומנורות
    for (const [u, v] of [[uc - 4.6, 25.4], [uc + 4.6, 25.4]]) { k.cyl(u, v, Y(2.75), 0.17, 0.26, 0.22, 9, '#c39a5a', P0, { topCol: col('#7a5a30') }); k.box(u, v, Y(2.95), 0.02, 0.02, 0.5, C.dark); }
    for (const i of [0, 3]) for (let j = 0; j < 4; j++) k.ball(uc - 2.4 + i * 1.6, j0 + 0.22, Y(3.2) - j * 0.11, 0.06, ['#b9763c', '#f0e6d2'][i % 2], 4);
    // ארגזי ריצפה במרכז: שולחן מבצעים עגול
    for (const e of [-3.1, 3.1]) { const y = FL(uc + e, 25.8); k.cyl(uc + e, 25.8, y - 0.05, 0.5, 0.62, 0.7, 12, '#98795a'); for (let i = 0; i < 3; i++) { const a = i * 2.094 + e; crop(k, ids[e < 0 ? [8, 4, 6][i] : [10, 7, 9][i]], uc + e + Math.cos(a) * 0.42, 25.8 + Math.sin(a) * 0.42, y + 0.65, 0.56, 0.5, 0.2, 60 + i); } } yield;
    const L = [[uc - 4.4, Y(2.9), 23.2], [uc, Y(2.9), 23.4], [uc + 4.4, Y(2.9), 23.2], [uc - 2.4, Y(2.9), 26.4], [uc + 2.4, Y(2.9), 26.4]]; for (const [u, y, v] of L) shade(k, u, v, y);
    yield* k.bake(from, roomLight({ amb: 0.46, reach: 2.8, floor: FL, lamps: L.map(([u, y, v]) => [u, y - 0.3, v, 0.56]), days: [[uc, Y(1.6), V1 + 0.3, 0, -1, 0.7, 3.4], [U0 + 2.7, Y(1.8), V1 + 0.2, 0, -1, 0.45, 2.6], [U1 - 2.7, Y(1.8), V1 + 0.2, 0, -1, 0.45, 2.6], [U0 + 2.6, Y(1.8), V0 - 0.2, 0, 1, 0.45, 2.6], [U1 - 2.6, Y(1.8), V0 - 0.2, 0, 1, 0.45, 2.6]] })); yield;
  }
  yield;
  const IN = [0.62, 0.1];
  S.put(S.liveCell(560, 360, S.art.prices(data.crops), 560), uc, V0 + 0.14, Y(1.52), 2.5, 1.6, 's', IN);
  const sl = S.cell(512, 128, S.art.seeds([['חיטה', '#d8b04a', '#fff'], ['תירס', '#4f8a35', '#f0c02e'], ['עגבנייה', '#3a7a3a', '#d8321f'], ['מלפפון', '#cfe3a0', '#3f8a35'], ['תות', '#f3c7cf', '#d61f33'], ['בצל', '#6b4a7a', '#e0c090']]), 512);
  for (const y of [0.41, 1.01]) for (const e of [-0.88, 0.88]) S.put(sl, uc + e, V0 + 0.42, k.HL(uc, V0) + 0.08 + y, 1.62, 0.4, 's', IN, -0.12);
  // מכירה בחוץ, מתחת לסוכך: ארגזים משופעים משני צידי הדלת
  k.on('detail', () => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = uc + s * (2.55 + i * 0.98), v = V1 + 0.75, y = HL(u, v); k.box(u, v, y - 0.1, 0.94, 0.9, 0.62, '#85694c'); crop(k, PRODUCE[(s < 0 ? [4, 8, 5, 6] : [1, 7, 10, 9])[i]][0], u, v, y + 0.52, 0.9, 0.84, 0.24, 80 + i); } });
  const q = 0.17, so = k.solid;
  so('shop-n', U0, V0 - q, U1, V0 + q, 4); so('shop-w', U0 - q, V0, U0 + q, V1, 4); so('shop-e', U1 - q, V0, U1 + q, V1, 4); so('shop-s1', U0, V1 - q, D[0], V1 + q, 4); so('shop-s2', D[1], V1 - q, U1, V1 + q, 4);
  so('shop-parrot', uc + 3.15, 22.5, uc + 3.55, 22.9, 1.4); so('shop-counter', uc - 2.35, 22.15, uc + 2.35, 23.05, 1.05); so('shop-bw', U0, V0 + 0.9, U0 + 1.7, V0 + 7.1, 1); so('shop-be', U1 - 1.7, V0 + 0.9, U1, V0 + 7.1, 1);
  for (const e of [-3.1, 3.1]) so('shop-t' + e, uc + e - 0.55, 25.25, uc + e + 0.55, 26.35, 0.9); so('shop-out1', uc - 6, V1 + 0.2, uc - 2.05, V1 + 1.2, 0.9); so('shop-out2', uc + 2.05, V1 + 0.2, uc + 6, V1 + 1.2, 0.9);
  k.roof(U0, V0, U1, b.v, Y(b.h), Y(b.top)); k.roof(U0, b.v, U1, V1, Y(b.top), Y(b.h));
  return { own, seller: [uc, 21.5, Math.PI] };
}

export function* buildVillage(k, S) {
  const b = BUILD.village, U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, HL = k.HL, yg = HL(b.u, b.v), Y = (h) => yg + h, uc = b.u, wd = '#98795a';
  k.use('walls'); {
    k.box(uc, b.v, yg - 0.4, b.w, b.d, 0.52, '#8f7350'); // במת עץ
    k.wall([U1, V1], [U0, V1], Y(0.1), Y(b.h), '#b98a56', RIB, { bays: 0.3, yg: yg - 5 }); k.wall([U0, V1 - 0.1], [U1, V1 - 0.1], Y(0.1), Y(b.h), '#b98a56', RIB, { bays: 0.3, yg: yg - 5 });
    for (const [u, f] of [[U0, false], [U1, true]]) { k.wall([u, V1], [u, V0 + 1.4], Y(0.1), Y(b.h), '#ad7f4e', RIB, { bays: 0.3, yg: yg - 5, flip: f }); k.wall([u + (f ? -0.1 : 0.1), V1], [u + (f ? -0.1 : 0.1), V0 + 1.4], Y(0.1), Y(b.h), '#ad7f4e', RIB, { bays: 0.3, yg: yg - 5, flip: !f }); } yield;
    for (const u of [U0, U1]) for (const v of [V0, V1]) k.box(u, v, yg - 0.3, 0.18, 0.18, b.h + 0.4, '#6b4e33');
    const q = [[U0 - 0.4, Y(b.h + 0.75), V0 - 0.5], [U1 + 0.4, Y(b.h + 0.75), V0 - 0.5], [U1 + 0.4, Y(b.h), V1 + 0.4], [U0 - 0.4, Y(b.h), V1 + 0.4]]; k.face(q.map((p) => [p[0], p[1] + 0.12, p[2]]), [0, 1, 0], '#4e6b48', RIB, [[0, 0], [22, 0], [22, 5], [0, 5]]); k.face(q, [0, -1, 0], '#8d6a45');
    k.box(uc, V0 - 0.5, Y(b.h + 0.72), b.w + 0.9, 0.1, 0.18, C.white);
    awning(k, U0, U1, V0 - 0.05, Y(2.75), V0 - 1.35, Y(2.35), '#b5321f', 9); yield;
    k.box(uc, V0 - 0.12, Y(2.72), 5.2, 0.12, 0.98, '#5b3d22'); for (const e of [-3.1, 3.1]) k.box(uc + e, V0 - 0.1, Y(2.9), 0.2, 0.2, 0.26, '#ffe2a6', LAMP);
  }
  yield;
  S.put(S.cell(640, 116, S.art.wood('חנות הכפר', '', { bg: '#7a4a26' }), 640), uc, V0 - 0.2, Y(2.76), 5.0, 0.9, 'n', [0.12, 0.85]);
  k.use('detail'); {
    k.box(uc, V0 + 0.45, Y(0.1), b.w - 0.5, 0.8, 0.72, '#85694c'); k.box(uc, V0 + 0.42, Y(0.82), b.w - 0.3, 0.95, 0.06, '#c4ab88');
    ['tomato', 'corn', 'melon', 'cucumber', 'strawberry', 'pepper', 'onion'].forEach((id, i) => crop(k, id, U0 + 0.62 + i * 0.96, V0 + 0.42, Y(0.88), 0.86, 0.72, 0.2, 120 + i));
    for (const y of [0.9, 1.5, 2.1]) { k.box(uc, V1 - 0.32, Y(y), b.w - 0.6, 0.4, 0.05, '#c4ab88'); for (let i = 0; i < 9; i++) { const u = U0 + 0.7 + i * 0.7; if ((i + Math.round(y * 5)) % 3 === 0) crop(k, PRODUCE[(i * 3 + Math.round(y)) % 11][0], u, V1 - 0.32, Y(y + 0.05), 0.6, 0.36, 0.16, i + y); else k.cyl(u, V1 - 0.32, Y(y + 0.05), 0.09, 0.09, 0.26, 7, ['#b5281c', '#e0a020', '#d9772a', '#8e3a62'][(i + Math.round(y * 3)) % 4]); } } yield;
    for (const e of [-1, 1]) { const u = uc + e * 4.3, y = HL(u, V0 - 0.4); k.cyl(u, V0 - 0.4, y - 0.1, 0.34, 0.4, 0.62, 10, '#98795a', P0, { topCol: col('#4a3a24') }); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.ball(u + Math.cos(a) * 0.24, V0 - 0.4 + Math.sin(a) * 0.24, y + 0.66 + (i % 3) * 0.1, 0.15, ['#e24b3a', '#f4c430', '#4f8a35'][i % 3], 5); } }
  }
  yield;
  k.solid('village-back', U0, V1 - 0.2, U1, V1, 3); k.solid('village-w', U0 - 0.1, V0 + 1.4, U0 + 0.12, V1, 3); k.solid('village-e', U1 - 0.12, V0 + 1.4, U1 + 0.1, V1, 3); k.solid('village-counter', U0 + 0.1, V0, U1 - 0.1, V0 + 0.9, 1.2);
  return { seller: [uc, V0 + 1.6, 0], y: Y(0.12) };
}

export function* buildPack(k, S) {
  const b = BUILD.pack, U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, HL = k.HL, yg = HL(b.u, b.v), Y = (h) => yg + h, low = yg - 0.7, vc = b.v, uc = b.u, FL = (u, v) => HL(u, v) + 0.08;
  const D = [vc - b.dw / 2, vc + b.dw / 2], DH = 4.0, wc = '#efe7d3', gab = [[0, Y(b.h), b.d / 2, Y(b.top)], [b.d / 2, Y(b.top), b.d, Y(b.h)]];
  const sideW = [[2, 6.4], [7.4, 11.8], [12.6, 16.4]].map(([p, q]) => [p, q, Y(3.1), Y(4.2)]);
  k.use('walls'); {
    const o = { bays: 0.45, yg: yg + 0.3 };
    k.wall([U0, V1], [U0, V0], low, gab, wc, RIB, { ...o, holes: [[V1 - D[1], V1 - D[0], low, Y(DH)]] }); k.wall([U1, V0], [U1, V1], low, gab, wc, RIB, o);
    k.wall([U0, V0], [U1, V0], low, Y(b.h), wc, RIB, { ...o, holes: sideW }); k.wall([U1, V1], [U0, V1], low, Y(b.h), wc, RIB, { ...o, holes: sideW });
    gable(k, U0, U1, V0, V1, Y(b.h), Y(b.top), 0.5, '#4d7a62', RIB, false);
    for (const [p, q, e] of [[V0, D[0], 0], [D[1], V1, 0]]) k.box(U0 - 0.02, (p + q) / 2, Y(4.15), 0.06, q - p, 0.5, C.green); for (const v of [V0 - 0.02, V1 + 0.02]) k.box(uc, v, Y(4.4), b.w, 0.06, 0.4, C.green); yield;
    for (const v of D) k.box(U0, v, low, 0.3, 0.26, Y(DH) - low, '#f2c230'); k.box(U0, vc, Y(DH), 0.3, b.dw + 0.26, 0.24, '#f2c230');
    k.box(U0 - 0.22, vc, Y(DH + 0.22), 0.5, b.dw + 0.2, 0.46, '#aeb4ba', SLAT); // תריס הגלילה המורם
    for (const v of [V0 - 0.02, V1 + 0.02]) for (const [p, q, y0, y1] of sideW) { k.box(U0 + (p + q) / 2, v, y0 - 0.06, q - p + 0.12, 0.1, 0.08, C.white); for (let i = 0; i <= 3; i++) k.box(U0 + p + ((q - p) * i) / 3, v, y0, 0.07, 0.08, y1 - y0, C.white); }
    for (const u of [U0 + 4, U1 - 4]) { k.cyl(u, vc, Y(b.top + 0.05), 0.45, 0.45, 0.35, 10, '#aeb4ba'); k.cyl(u, vc, Y(b.top + 0.4), 0.62, 0.2, 0.3, 10, '#c3c9cc'); } yield;
    for (const v of [D[0] - 1.4, D[1] + 1.4]) k.box(U0 - 0.25, v, Y(4.0), 0.4, 0.3, 0.14, '#fff0c4', LAMP, { bottom: true });
    k.box(U0 - 0.1, vc, Y(4.72), 0.1, 6.2, 1.0, C.deep);
    // שער גלילה סגור במזרח ורמפה
    k.box(U1 + 0.05, vc, yg - 0.2, 0.1, 4, 3.7, '#aeb4ba', SLAT); for (const v of [vc - 2.1, vc + 2.1]) k.box(U1 + 0.08, v, yg - 0.2, 0.16, 0.2, 3.8, '#f2c230');
  }
  yield;
  S.put(S.cell(640, 100, S.art.panel('בית האריזה', ''), 640), U0 - 0.17, vc, Y(4.76), 6.0, 0.92, 'w', [0.12, 0.85]);
  k.use('inner'); {
    const g = k.g, from = g.count, i0 = U0 + 0.1, i1 = U1 - 0.1, j0 = V0 + 0.1, j1 = V1 - 0.1, iw = '#cfd5cc';
    const f0 = col('#a8aaa4'); k.pad(i0, j0, i1, j1, [1.5, 1.4], () => f0, P0, 0.08, (i, j) => 0.9 + 0.14 * hash1(i * 7 + j * 31));
    k.pad(i0, D[0], i0 + 7, D[0] + 0.14, [1.4, 0.14], () => col('#f2c230'), P0, 0.095); k.pad(i0, D[1] - 0.14, i0 + 7, D[1], [1.4, 0.14], () => col('#f2c230'), P0, 0.095);
    const io = { flip: true, step: 0.9 };
    k.wall([i0, V1], [i0, V0], low, gab, iw, P0, { ...io, holes: [[V1 - D[1], V1 - D[0], low, Y(DH)]] }); k.wall([i1, V0], [i1, V1], low, gab, iw, P0, io); k.wall([U0, j0], [U1, j0], low, Y(b.h), iw, P0, { ...io, holes: sideW }); k.wall([U1, j1], [U0, j1], low, Y(b.h), iw, P0, { ...io, holes: sideW }); yield;
    for (const s of [-1, 1]) { const n = 6; for (let i = 0; i < n; i++) { const e0 = i / n, e1 = (i + 1) / n, v = (e) => vc + s * (b.d / 2 + 0.5) * (1 - e), sl = (b.top - b.h) / (b.d / 2), y = (e) => Y(b.h - sl * 0.5 + (b.top - b.h + sl * 0.5) * e), sky = i === 3; k.face([[U0 - 0.5, y(e0), v(e0)], [U1 + 0.5, y(e0), v(e0)], [U1 + 0.5, y(e1), v(e1)], [U0 - 0.5, y(e1), v(e1)]], [0, -1, 0], sky ? '#eef6f8' : i % 2 ? '#b9c2bb' : '#c6cec7', sky ? GLOW : P0); } }
    for (const u of [U0 + 0.2, U0 + 6, U0 + 12, U1 - 0.2]) { for (const v of [j0 + 0.12, j1 - 0.12]) k.box(u, v, low, 0.22, 0.24, Y(b.h) - low, '#5c7f93'); for (const s of [-1, 1]) k.beam([u, Y(b.h) - 0.15, s < 0 ? j0 : j1], [u, Y(b.top) - 0.15, vc], 0.2, '#5c7f93'); k.box(u, vc, Y(b.h) - 0.2, 0.12, b.d - 0.3, 0.12, '#5c7f93', P0, { bottom: true }); } yield;
    // פס האריזה: שולחן מיון, מסוע עם ארגזים, ומכונת סגירה
    const bv = V0 + 3.1, by = FL(uc, bv) + 0.82, b0 = U0 + 4.2, b1 = U1 - 2.2;
    k.box((b0 + b1) / 2, bv, by - 0.12, b1 - b0, 0.96, 0.2, '#2f6fb0'); k.box((b0 + b1) / 2, bv, by + 0.08, b1 - b0, 0.74, 0.025, '#2b2f33'); for (const e of [-0.45, 0.45]) k.box((b0 + b1) / 2, bv + e, by + 0.06, b1 - b0, 0.06, 0.1, '#c9d0d4');
    for (let u = b0 + 0.3; u < b1; u += 1.85) for (const e of [-0.4, 0.4]) k.box(u, bv + e, by - 0.9, 0.09, 0.09, 0.8, '#5d666c'); for (let i = 0; i < 24; i++) k.box(b0 + 0.25 + i * ((b1 - b0 - 0.5) / 23), bv, by + 0.1, 0.05, 0.72, 0.012, '#454b50'); yield;
    ['tomato', 'cucumber', 'pepper', 'strawberry', 'onion', 'tomato'].forEach((id, i) => { if (i !== 3) crop(k, id, b0 + 0.9 + i * 1.75, bv, by + 0.1, 0.72, 0.5, 0.26, 200 + i); });
    k.box(b0 + 6.15, bv, by + 0.12, 1.1, 1.24, 1.05, '#e8ebe6'); k.box(b0 + 6.15, bv, by + 0.1, 1.14, 0.74, 0.52, '#22282c'); k.box(b0 + 6.15, bv + 0.64, by + 0.72, 0.5, 0.04, 0.26, '#7fd6a0', GLOW); k.box(b0 + 6.15, bv, by + 1.17, 0.5, 0.5, 0.18, '#f2c230');
    k.box(b0 - 0.95, bv, by - 0.02, 1.5, 1.3, 0.07, '#c9d0d4'); for (const [x, z] of [[-1.6, -0.55], [-1.6, 0.55], [-0.3, -0.55], [-0.3, 0.55]]) k.box(b0 + x, bv + z, by - 0.9, 0.07, 0.07, 0.9, '#5d666c'); for (let i = 0; i < 14; i++) k.ball(b0 - 0.95 + (hash1(i) - 0.5) * 1.2, bv + (hash1(i + 50) - 0.5) * 1, by + 0.12, 0.07, i % 4 ? '#d8321f' : '#6fa043', 5); yield;
    // משטחים וארגזים
    const pallet = (u, v, id, h, s) => { const y = FL(u, v); for (const e of [-0.42, 0, 0.42]) k.box(u, v + e, y - 0.02, 1.2, 0.1, 0.12, '#98795a'); k.box(u, v, y + 0.1, 1.24, 1.02, 0.04, '#c39a66'); for (let r = 0; r < h; r++) for (const [x, z] of [[-0.31, -0.26], [0.31, -0.26], [-0.31, 0.26], [0.31, 0.26]]) { if (r === h - 1 && z < 0) crop(k, id, u + x, v + z, y + 0.14 + r * 0.3, 0.59, 0.49, 0.28, s + x * 3 + z, 0.7); else { const c = hash1(s + r * 3 + x * 5 + z * 7) > 0.5 ? '#c39a66' : '#b4895a'; k.box(u + x, v + z, y + 0.14 + r * 0.3, 0.59, 0.49, 0.13, c, P0, { noTop: true }); k.box(u + x, v + z, y + 0.29 + r * 0.3, 0.59, 0.49, 0.11, col(c, 0.93)); k.box(u + x, v + z, y + 0.26 + r * 0.3, 0.55, 0.45, 0.05, '#4a3520'); } } }; yield;
    pallet(U0 + 6.2, V1 - 1.3, 'tomato', 4, 1); pallet(U0 + 8, V1 - 1.3, 'melon', 3, 2); pallet(U0 + 9.8, V1 - 1.3, 'corn', 5, 3); pallet(U0 + 11.6, V1 - 1.3, 'potato', 4, 4); pallet(U1 - 1.5, V1 - 1.5, 'pepper', 5, 5); pallet(U1 - 1.5, V1 - 3.4, 'onion', 3, 6); pallet(U1 - 1.4, vc + 0.6, 'cucumber', 4, 7);
    // משקל רצפה, ערמת ארגזים ריקים, גלילי ניילון ולוח מודעות
    k.box(U0 + 2.6, V1 - 1.6, FL(U0 + 2.6, V1 - 1.6) - 0.02, 1.3, 1.1, 0.1, '#8b949a'); k.box(U0 + 2.6, V1 - 0.95, FL(U0 + 2.6, V1) + 0.05, 0.08, 0.08, 1.2, '#5d666c'); k.box(U0 + 2.6, V1 - 0.98, FL(U0 + 2.6, V1) + 1.15, 0.42, 0.1, 0.28, '#22282c'); k.box(U0 + 2.6, V1 - 1.04, FL(U0 + 2.6, V1) + 1.2, 0.32, 0.02, 0.16, '#e4503a', GLOW); yield;
    for (let r = 0; r < 7; r++) k.box(U0 + 1.1, V0 + 1.1, FL(U0 + 1, V0 + 1) + r * 0.27, 0.62, 0.46, 0.25, r % 2 ? '#2f6fb0' : '#2a639e'); for (let r = 0; r < 5; r++) k.box(U0 + 1.85, V0 + 1.1, FL(U0 + 1, V0 + 1) + r * 0.27, 0.62, 0.46, 0.25, r % 2 ? '#3f8a4a' : '#387c42');
    for (const e of [0, 0.4]) k.cyl(U1 - 0.6, V0 + 1.2 + e, FL(U1, V0), 0.16, 0.16, 0.95, 9, '#e8f0f2');
    const L = []; for (const u of [U0 + 3, U0 + 9, U0 + 15]) for (const v of [vc - 3.2, vc + 3.2]) { L.push([u, Y(4.3), v]); k.box(u, v, Y(4.45), 1.6, 0.26, 0.08, '#d9dde0'); k.box(u, v, Y(4.41), 1.5, 0.16, 0.04, '#fff4d8', GLOW, { bottom: true, noTop: true }); } yield;
    yield* k.bake(from, roomLight({ amb: 0.46, reach: 4.2, floor: FL, lamps: L.map(([u, y, v]) => [u, y - 0.2, v, 0.5]), days: [[U0 - 0.6, Y(2.2), vc, 1, 0, 1.0, 4.6]] }));
  }
  yield;
  const q = 0.18, so = k.solid;
  so('pack-n', U0, V0 - q, U1, V0 + q, 5); so('pack-s', U0, V1 - q, U1, V1 + q, 5); so('pack-e', U1 - q, V0, U1 + q, V1, 5); so('pack-w1', U0 - q, V0, U0 + q, D[0], 5); so('pack-w2', U0 - q, D[1], U0 + q, V1, 5);
  so('pack-belt', U0 + 2.4, V0 + 2.45, U1 - 2.1, V0 + 3.75, 1.1); so('pack-pal1', U0 + 5.5, V1 - 1.9, U0 + 12.3, V1, 1.6); so('pack-pal2', U1 - 2.2, vc, U1, V1, 1.6); so('pack-boxes', U0, V0, U0 + 2.3, V0 + 1.45, 1.9);
  k.roof(U0, V0, U1, vc, Y(b.h), Y(b.top)); k.roof(U0, vc, U1, V1, Y(b.top), Y(b.h));
  return { worker: [U0 + 6.5, V0 + 4.15, 0], sorter: [U0 + 3.3, V0 + 4.2, 0], y: FL };
}

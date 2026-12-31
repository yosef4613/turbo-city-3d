// הפיתוח סביב בית החולים (r9-hospital): כביש גישה ומפרץ הורדה, רחבת מיון, חניון, גינת ילדים, גדר, שילוט ותאורה.
// הכול יושב על הקרקע האמיתית (רשת של ~4 מ'), באריחים של העיר. המידות: shared/hospital_grounds.js.
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { LAMP_LED, LAMP_SODIUM } from '../lamps.js';
import { LANE, TURN, ER, DROP, LOT, GARDEN, lotBays } from '../../../shared/hospital_grounds.js';
import { SIGN } from './signs.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], ASPH = [K.ASPHALT, 0, 3, 0], PAVE = [K.PAVERS, 0, 3, 2], GRASS = [K.GRASS, 0, 3, 0], MARK = [K.MARK, 0, 3, 0];
/** מה שעוצר רכב (vehicles.addStatic) — נרשם ב-rooms/hospital.place.js */
export const STATICS = [];

export function buildGrounds(L, T) {
  STATICS.length = 0;
  const { env, board } = T, X = L.x0, Z = L.z0, H = env.H, gh = (x, z) => H(X + x, Z + z);
  const at = (x, z, layer) => env.geo(X + x, Z + z, layer), p3 = (x, z, k) => [X + x, gh(x, z) + k, Z + z];
  // משטח שנצמד לקרקע
  const lay = (x0, x1, z0, z1, k, c, par, layer = 'ground', st = 8) => { const n = Math.max(1, Math.round((x1 - x0) / st)), m = Math.max(1, Math.round((z1 - z0) / st)), q = col(c); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, e = z0 + ((z1 - z0) * j) / m, f = z0 + ((z1 - z0) * (j + 1)) / m; at((a + b) / 2, (e + f) / 2, layer).quad(p3(a, e, k), p3(a, f, k), p3(b, f, k), p3(b, e, k), [0, 1, 0], q, [X + a, Z + e], [X + a, Z + f], [X + b, Z + f], [X + b, Z + e], par); } };
  const line = (x0, x1, z0, z1, c = '#F1F1EC') => lay(x0, x1, z0, z1, 0.135, c, MARK, 'marks', 12);
  const box = (x, z, y, w, d, h, c, par = PL, o) => at(x, z, 'walls').box(X + x, gh(x, z) + y, Z + z, w, d, h, 0, typeof c === 'string' ? col(c) : c, par, o);
  const cyl = (x, z, y, a, b, h, n, c, par = PL) => at(x, z, 'walls').cyl(X + x, gh(x, z) + y, Z + z, a, b, h, n, typeof c === 'string' ? col(c) : c, par);
  const solid = (x0, x1, z0, z1, h, id, car = true) => { const y = Math.min(gh(x0, z0), gh(x1, z1)); env.addCollider({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1, h, id, y0: y - 0.3, y1: y + h }, null); if (car) STATICS.push({ id: `hosp:${STATICS.length}`, h, base: y - 0.3, pts: [[X + x0, Z + z0], [X + x1, Z + z0], [X + x1, Z + z1], [X + x0, Z + z1]] }); };
  const spot = (x, z, r, c = 0xfff0d8, k = 0.7, y = 5, t = LAMP_SODIUM) => { if (env.spots) env.spots.push([X + x, Z + z, r, c, k, t, y]); };
  // אבן שפה נמוכה: פס בהיר (בלי מדרגה — הולכים ונוסעים מעליה)
  const kerb = (x0, x1, z0, z1) => lay(x0, x1, z0, z1, 0.14, '#D8D5CC', PL, 'ground', 14);

  // ---------- כביש הגישה, מפרץ ההורדה ורחבת המיון ----------
  const A = '#4B4E51'; lay(LANE.x0, LANE.x1, LANE.z0, LANE.z1, 0.115, A, ASPH); lay(LANE.x1, TURN.x1, TURN.z0, LANE.z1, 0.115, A, ASPH); lay(TURN.x0, TURN.x1, LANE.z1, TURN.z1, 0.115, A, ASPH); lay(DROP.x0, DROP.x1, DROP.z0, DROP.z1, 0.115, '#565A5D', ASPH); lay(ER.x0, ER.x1, ER.z0, ER.z1, 0.115, '#5A5450', ASPH);
  for (let x = LANE.x0 + 14; x < 92; x += 6) line(x, x + 3, -16.06, -15.94);
  kerb(LANE.x0 + 14, 0.4, LANE.z0 - 0.3, LANE.z0); kerb(9, 81, LANE.z0 - 0.3, LANE.z0); kerb(93.6, TURN.x1, LANE.z0 - 0.3, LANE.z0); kerb(-1, ER.x0, LANE.z1, LANE.z1 + 0.3); kerb(ER.x1, DROP.x0, LANE.z1, LANE.z1 + 0.3); kerb(DROP.x0, DROP.x1, DROP.z1, DROP.z1 + 0.3); kerb(TURN.x0, TURN.x1, TURN.z1, TURN.z1 + 0.3); kerb(TURN.x1, TURN.x1 + 0.3, TURN.z0, TURN.z1); cyl(101.5, -12.2, 0, 1.9, 1.9, 0.135, 16, '#D8D5CC'); cyl(101.5, -12.2, 0.1, 1.5, 1.5, 0.045, 16, '#6FA055');
  for (const x of [71, 78, 85]) line(x, x + 0.12, DROP.z0, DROP.z1); line(DROP.x0, DROP.x1, DROP.z0 - 0.06, DROP.z0 + 0.06, '#E9B41C');
  for (let k = 0; k < 6; k++) line(75.2 + k * 1.05, 75.75 + k * 1.05, LANE.z0 + 0.4, LANE.z1 - 0.4); // מעבר חצייה אל הכניסה
  for (const x of [22, 26.6, 31.2]) { for (const e of [-1.75, 1.75]) line(x + e - 0.07, x + e + 0.07, -10.4, -2.6, '#D8442F'); line(x - 1.75, x + 1.75, -2.7, -2.56, '#D8442F'); SIGN.floor(board, X + x, gh(x, -11.5) + 0.15, Z - 11.5, Math.PI, 2.9, 1.3, 'amb'); }
  for (let k = 0; k < 7; k++) { const z = -11.6 + k * 1.5; line(39.2, 40.4, z, z + 0.7, '#E9B41C'); line(59 - 0.9, 59 - 0.1, z, z + 0.7, '#E9B41C'); } // שול צהוב: לא חונים מול המיון

  // סופי הרחובות (המנגו והלימון) נפתחים אל כביש הגישה: האספלט ממשיך מעל המדרכה שסגרה את הסוף
  for (const [ex, ez, dx, dz, len] of [[87.2, -21.9, -0.128, 0.992, 9.8], [2.2, -23.6, -0.66, 0.751, 11]]) {
    const hw = 4.3, rows = [[-3.4, 0.125], [1.5, 0.15], [3.2, 0.29], [len - 1.1, 0.29], [len, 0.125]], P = (d, s, k) => { const x = ex + dx * d - dz * s, z = ez + dz * d + dx * s; return p3(x, z, k); }, G = at(ex, ez, 'ground'), q = col(A);
    for (let i = 0; i + 1 < rows.length; i++) for (const s of [-1, 0]) { const [d0, k0] = rows[i], [d1, k1] = rows[i + 1], a = P(d0, s * hw, k0), b = P(d0, (s + 1) * hw, k0), c = P(d1, (s + 1) * hw, k1), e = P(d1, s * hw, k1); G.quadAuto(a, b, c, e, q, ASPH, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]], [e[0], e[2]]); }
  }

  // ---------- חניון המבקרים ----------
  lay(LOT.x0, LOT.x1, LOT.z0, LOT.z1, 0.115, A, ASPH);
  const zE = LOT.from + LOT.n * LOT.bay;
  for (let i = 0; i <= LOT.n; i++) { const z = LOT.from + i * LOT.bay; line(LOT.x0 + 0.3, LOT.x0 + 5.3, z - 0.05, z + 0.05); line(LOT.x1 - 5.3, LOT.x1 - 0.3, z - 0.05, z + 0.05); }
  for (const [x, z] of lotBays().slice(0, 4)) line(x - 1, x + 1, z - 0.9, z + 0.9, '#2F6FB5'); // מקומות נכים
  for (let z = -4; z < zE; z += 7) { line(-10.36, -10.24, z, z + 2.6); }
  kerb(LOT.x0 - 0.3, LOT.x0, LOT.z0, LOT.z1); kerb(LOT.x1, LOT.x1 + 0.3, LOT.z0 + 2, LOT.z1); kerb(LOT.x0, LOT.x1, LOT.z1, LOT.z1 + 0.3);

  // ---------- גינת הילדים ----------
  const g = GARDEN, gx = (g.x0 + g.x1) / 2; lay(g.x0, g.x1, g.z0, g.z1, 0.115, '#7DA35A', GRASS); lay(gx - 1.3, gx + 1.3, g.z0, g.z1, 0.135, '#D9C7A2', PAVE); lay(g.x0, g.x1, 5.6, 7.6, 0.13, '#D9C7A2', PAVE);
  lay(g.x0 + 1, g.x0 + 7, 25, 33.4, 0.135, '#D8754A', PL); // משטח המשחקים: מגלשה, קפיץ ונדנדת עלה
  { const x = g.x0 + 3.2, z = 30.6, y = 0.14, B = '#2F7FD1', Yl = '#F2C230', Rd = '#E2603A';
    for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) cyl(x + a, z + b, y, 0.07, 0.07, 2.5, 6, B); box(x, z, y + 1.15, 1.3, 1.3, 0.1, Yl, PL, { bottom: true }); box(x, z, y + 2.5, 1.6, 1.6, 0.14, Rd, PL, { bottom: true });
    const G = at(x, z, 'walls'), a = p3(x, z - 0.7, y + 1.2), b = p3(x, z - 3.6, y + 0.3); for (const o of [-0.22, 0, 0.22]) G.beam(a[0] + o, a[1], a[2], b[0] + o, b[1], b[2], 0.2, col(Yl), PL); for (const o of [-0.38, 0.38]) G.beam(a[0] + o, a[1] + 0.2, a[2], b[0] + o, b[1] + 0.2, b[2], 0.08, col(Rd), PL);
    for (let k = 0; k < 4; k++) box(x, z + 0.8, y + 0.2 + k * 0.28, 0.9, 0.08, 0.06, Rd, PL, { bottom: true });
    cyl(g.x0 + 5.8, 27.2, y, 0.12, 0.12, 0.4, 8, '#3a3f44'); box(g.x0 + 5.8, 27.2, y + 0.4, 0.4, 1.1, 0.35, '#3DAA5C'); box(g.x0 + 5.8, 26.75, y + 0.75, 0.3, 0.34, 0.4, '#3DAA5C'); solid(x - 0.7, x + 0.7, z - 3.6, z + 0.9, 2.2, 'hosp-slide', false); }
  const FL = ['#F2C14E', '#E8806A', '#FFFFFF', '#B77FD0']; // ערוגות פרחים לאורך השביל
  for (const [x, z] of [[gx - 2.2, 11.6], [gx + 2.2, 14], [gx - 2.2, -4.5], [gx + 2.2, 0.6], [gx + 2.2, 33]]) { box(x, z, 0.1, 1.3, 3.4, 0.24, '#8A6A48', PL, { topCol: col('#5C4632') }); for (let i = 0; i < 7; i++) { const px = x + ((i * 3) % 5 - 2) * 0.2, pz = z - 1.4 + i * 0.46; cyl(px, pz, 0.3, 0.3, 0.16, 0.24, 5, i % 2 ? '#4F8A45' : '#5F9A4C'); box(px, pz, 0.5, 0.24, 0.24, 0.1, FL[(i + (z > 5 ? 1 : 0)) % 4]); } }

  // ---------- גדר נמוכה: קיר אבן, עמודונים ומסעד; פתחים בכבישים ובגינה ----------
  const fence = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 11)), v = x0 === x1; for (let i = 0; i < n; i++) { const a = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n], b = [x0 + ((x1 - x0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02, G = at(cx, cz, 'walls'), yl = Math.min(gh(...a), gh(...b)) - 0.2, yh = Math.max(gh(...a), gh(...b)) + 0.5;
      G.box(X + cx, yl, Z + cz, v ? 0.3 : l, v ? l : 0.3, yh - yl, 0, col('#D9CDB6'), PL); const A3 = [X + a[0], yh + 0.45, Z + a[1]], B3 = [X + b[0], yh + 0.45, Z + b[1]]; G.beam(...A3, ...B3, 0.06, col('#2C7F92'), PL); for (const p of [a]) G.beam(X + p[0], yh, Z + p[1], X + p[0], yh + 0.45, Z + p[1], 0.05, col('#2C7F92'), PL); solid(cx - (v ? 0.16 : l / 2), cx + (v ? 0.16 : l / 2), cz - (v ? l / 2 : 0.16), cz + (v ? l / 2 : 0.16), 1.1, 'hosp-fence'); } };
  const N = LANE.z0 - 0.9, E = 130, W = LOT.x0 - 0.9;
  fence(W, N, -5.4, N); fence(12, N, 70, N); fence(111, N, E, N); /* סביב סוף רחוב המנגו אין גדר: אמבולנס שמסתובב שם נתקע בקצוות שלה (m22) */ fence(W, N, W, LOT.z1 + 0.9); fence(W, LOT.z1 + 0.9, LOT.x1 + 0.6, LOT.z1 + 0.9); fence(E, N, E, 34.6); fence(E, 48.4, E, 72);
  // ---------- שילוט: שני עמודי הכוונה, חניון, גינה ----------
  const post = (x, z, yaw, w, h, y, k, c = '#173F5F') => { const cs = Math.abs(Math.cos(yaw)) > 0.7; for (const s of [-1, 1]) box(x + (cs ? s * (w / 2 - 0.12) : 0), z + (cs ? 0 : s * (w / 2 - 0.12)), 0, 0.14, 0.14, y + h, c); box(x, z, y, cs ? w : 0.16, cs ? 0.16 : w, h, c, PL, { bottom: true }); for (const s of [0, Math.PI]) if (!s || k !== 'east' && k !== 'west') SIGN.at(board, X + x + Math.sin(yaw + s) * 0.1, gh(x, z) + y + h / 2, Z + z + Math.cos(yaw + s) * 0.1, yaw + s, w - 0.06, h - 0.06, k); solid(x - (cs ? w / 2 : 0.1), x + (cs ? w / 2 : 0.1), z - (cs ? 0.1 : w / 2), z + (cs ? 0.1 : w / 2), 2.4, 'hosp-sign'); };
  post(89.6, -8.2, Math.PI, 2.4, 3, 0.7, 'east'); post(11.6, -10.6, Math.PI, 2.4, 3, 0.7, 'west'); post(LOT.x1 + 1.5, -10.4, Math.PI, 1.5, 1.9, 1.7, 'parking', '#1F5FB0'); post(61.4, -8.4, Math.PI, 2.2, 0.9, 2, 'taxi', '#F2C230'); post(gx + 3.6, g.z0 + 0.4, Math.PI, 2.6, 1.3, 1.2, 'garden', '#2F6E47');
  // ---------- דרום: חצר שירות — מכל חמצן, גנרטור וגדר חיה ----------
  cyl(56, 73.4, 0.1, 1.1, 1.1, 5.2, 14, '#F1F3F3'); cyl(56, 73.4, 5.3, 1.1, 0.3, 0.6, 14, '#F1F3F3'); solid(54.9, 57.1, 72.3, 74.5, 5, 'hosp-tank'); box(50, 73.2, 0.1, 5, 2.4, 2.4, '#A7ADB0', [K.LOUVER, 1, 3, 0]); solid(47.5, 52.5, 72, 74.4, 2.4, 'hosp-gen');
  for (let x = 62; x < 106; x += 4) box(x + 1.9, 76.6, 0, 3.8, 0.9, 1.05, '#4F7D42', PL, { topCol: mixCol(col('#4F7D42'), [1, 1, 0.8], 0.2) });
  // ---------- עמודי תאורה בחניון ובגינה, ואור על כביש הגישה ----------
  const lamp = (x, z, h, dx, r = 15) => { cyl(x, z, 0, 0.1, 0.06, h, 6, '#3C464C'); box(x + dx * 0.6, z, h - 0.05, 1.3, 0.16, 0.1, '#3C464C'); box(x + dx * 1.0, z, h - 0.12, 0.6, 0.24, 0.08, '#FFF3DC', LAMP, { bottom: true }); spot(x + dx * 1.2, z, r, 0xf4f8ff, 0.7, h, LAMP_LED); solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1, h, 'hosp-lamp'); };
  for (const z of [-1.5, 20.5, 41.5]) lamp(LOT.x1 + 0.4, z, 6.5, -1); for (const [x, z] of [[14.4, -11.4], [62.4, -11.4], [111.8, -4.2]]) lamp(x, z, 6, -1); for (const z of [-1, 12, 25]) { cyl(gx + 1.8, z, 0, 0.07, 0.05, 3, 6, '#3C464C'); cyl(gx + 1.8, z, 3, 0.2, 0.26, 0.3, 8, '#FFE9C2', LAMP); spot(gx + 1.8, z, 9, 0xffe2b0, 0.7, 3); }
}

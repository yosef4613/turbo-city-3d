// בית החולים מבחוץ (r9-hospital): ארבעה אגפים במקום מלבן אחד של 110×70 — אותו שטח בנתוני העולם (poly לא השתנה), צללית של בית חולים.
//   מגדל האשפוז (צפון־מערב, 8 קומות, הגג עם המנחת) · אגף הכניסה (צפון־מזרח, 3 קומות בגובה של הפנים) · אגף המחלקות (דרום־מזרח, 5) · המכונים (דרום־מערב, 3).
// הכול גאומטריה של האריח ותאים באטלס השלטים — בלי קריאות ציור. T — אבני הבניין של landmarks.js.
import * as THREE from 'three';
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { DOORS, WING } from '../../../shared/hospital_grounds.js';
import { hospitalLayout } from './layout.js';
import { buildHospitalRoof, roofScopes } from './roof.js';
import { buildGrounds } from './grounds.js';
import { SIGN } from './signs.js';

const PL = [K.PLAIN, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0];
const WHITE = '#F3F1EB', TEAL = '#2C7F92', SAND = '#D8B98E', PALE = '#E3EAEA', RED = '#C8312B';

export function buildHospital(b, T) {
  const { env, world, block, mass, bump, portal, canopy, frameOf, gear, pane, board, helipad } = T;
  const L = hospitalLayout(world, env.H), R = L.roof, X = L.x0, Z = L.z0, id = b.id;
  const rect = (x0, x1, z0, z1) => [[X + x0, Z + z0], [X + x1, Z + z0], [X + x1, Z + z1], [X + x0, Z + z1]];
  const solid = (x0, x1, z0, z1, y0, y1) => env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id, y0, y1 }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  // הקיר של אגף שפונה לכיוון (nx, nz), ו-s על הקיר לפי x או z מקומי
  const side = (info, nx, nz) => { for (let i = 0; i < info.ring.length; i++) { const F = frameOf(info, i), a = F.P(0, 0), o = F.P(0, 1); if (Math.abs(o[0] - a[0] - nx) + Math.abs(o[1] - a[1] - nz) < 0.02) { const u = F.P(1, 0); F.at = (x, z) => (X + x - a[0]) * (u[0] - a[0]) + (Z + z - a[1]) * (u[1] - a[1]); return F; } } return frameOf(info); };
  const span = (F, x0, x1, ax = 'x') => { const a = ax === 'x' ? F.at(x0, 0) : F.at(0, x0), c = ax === 'x' ? F.at(x1, 0) : F.at(0, x1); return [Math.min(a, c), Math.max(a, c)]; };
  const yT = env.H(X + WING.x0, Z) + 0.05;
  const lobby = { h: 4.4, bay: 2.6, kind: K.CURTAIN, ex: 20, color: '#8FB4C8' }, trim = (c = TEAL, out = 0.5, h = 1.3) => ({ out, h, color: c });
  const part = (x0, x1, z0, z1, y0, h, o) => block({ id, poly: rect(x0, x1, z0, z1), h }, { color: WHITE, kind: K.RIBBON, flH: 3.8, bay: 3.2, ex: 2, cornice: trim(), y0, ...o });

  // ---------- המגדל: שמונה קומות, הגג בדיוק בגובה של layout.js ----------
  const tower = part(0, WING.x0, 0, WING.d, yT, L.roofTop - yT, { flH: 3.8, lobby });
  const tW = side(tower, -1, 0), tN = side(tower, 0, -1), tE = side(tower, 1, 0), tS = side(tower, 0, 1), top = L.roofTop - 1.6, WG = [K.PUNCHED, id + 20, 3.8, 170 + 3.75], GL = [K.CURTAIN, id + 30, 3.8, 22];
  const bay = (F, x0, x1, ax, y0 = yT + 4.6, y1 = top, d = 1.8, c = PALE) => { const [a, c1] = span(F, x0, x1, ax); bump(F, a, c1, 0, d, y0, y1, c, WG, { bay: 3.2, bot: [PL, '#8E9496'], top: '#C9C3B8' }); };
  bay(tW, 3, 14, 'z'); bay(tW, 22, 33, 'z'); bay(tN, 24, 38, 'x');
  { const [a, c] = span(tN, 3, 9, 'x'); bump(tN, a, c, 0, 1.6, yT, top + 0.6, '#7FB7C8', GL, { bay: 1.6, top: TEAL }); // פיר המעליות: זכוכית מהקרקע ועד הגג
    for (const s of [a - 0.35, c + 0.35]) bump(tN, s - 0.35, s + 0.35, 0, 1.9, yT, top + 0.6, TEAL); }
  { const [a, c] = span(tW, 15.6, 20.4, 'z'); bump(tW, a, c, 0, 0.5, yT + 4.6, top, SAND, [K.LOUVER, 1, 3, 0]); }
  { const [a, c] = span(tE, 14, 26, 'z'); bump(tE, a, c, 0, 1.4, WING.y + 15, top, PALE, WG, { bay: 3.2, bot: [PL, '#8E9496'], top: '#C9C3B8' }); }

  // ---------- אגף הכניסה: שלוש קומות של 4.4 מ', כמו בפנים ----------
  const wing = part(WING.x0, WING.x1, 0, WING.d, WING.y, 14.3, { flH: WING.fl, color: '#EFE6D6', lobby });
  const wN = side(wing, 0, -1), wE = side(wing, 1, 0), wT = wing.roofTop, G = (x) => env.H(X + x, Z - 1), at = (F, x) => F.at(x, 0);
  { // הכניסה הראשית: שער זכוכית בגובה כל האגף, מסגרת טורקיז וגגון רחב על עמודים
    const s = at(wN, DOORS.main), F = { ...wN, y0: G(DOORS.main) - 0.02 };
    portal(F, s, 20, 4.3, WHITE, { D: 0 });
    bump(wN, s - 10, s + 10, 0, 1.1, F.y0 + 5.2, wT + 1.6, '#8CC2D2', [K.CURTAIN, id + 41, 4.4, 26], { bay: 2, top: TEAL });
    for (const e of [-1, 1]) bump(wN, s + e * 10.5 - 0.6, s + e * 10.5 + 0.6, 0, 1.6, F.y0 - 0.4, wT + 2.2, TEAL);
    bump(wN, s - 11.1, s + 11.1, 0, 1.6, wT + 1.6, wT + 2.6, TEAL);
    const d = canopy(F, s - 11, s + 11, 6, F.y0 + 4.5, 0.5, WHITE, { lamp: '#FFF3DC', pool: 16 });
    for (const e of [-9.6, 9.6]) { const p = wN.P(s + e, d - 0.5); wN.g.cyl(p[0], env.H(p[0], p[1]), p[1], 0.24, 0.2, F.y0 + 4.5 - env.H(p[0], p[1]), 10, col(TEAL), PL); solid(p[0] - 0.24, p[0] + 0.24, p[1] - 0.24, p[1] + 0.24, F.y0 - 0.5, F.y0 + 4.5); }
    SIGN.wall(board, wN, s, 1.75, wT - 3.4, 17, 2.7, 'name'); SIGN.wall(board, wN, s, d + 0.06, F.y0 + 4.52, 9, 0.46, 'main');
  }
  { // המיון: גגון אדום ארוך, שלט אדום שדולק ורואים אותו מסוף הרחוב
    const s = at(wN, DOORS.er), F = { ...wN, y0: G(DOORS.er) - 0.02 };
    portal(F, s, 14, 4.3, WHITE, { D: 0 });
    const d = canopy(F, s - 8, s + 8, 8, F.y0 + 4.6, 0.6, RED, { lamp: '#F4F8FF', cool: 1, pool: 20 });
    for (const e of [-7.4, 7.4]) { const p = wN.P(s + e, d - 0.4); wN.g.cyl(p[0], env.H(p[0], p[1]), p[1], 0.22, 0.2, F.y0 + 4.6 - env.H(p[0], p[1]), 10, col('#D8DCDF'), PL); solid(p[0] - 0.22, p[0] + 0.22, p[1] - 0.22, p[1] + 0.22, F.y0 - 0.5, F.y0 + 4.6); }
    SIGN.wall(board, wN, s, d + 0.06, F.y0 + 5.25, 9, 2.1, 'er', [0.35, 1.25]); for (const e of [-1, 1]) wN.g.box(...[wN.P(s + e * 5.6, d - 0.1)].flatMap((p) => [p[0], F.y0 + 5.2, p[1]]), 0.5, 0.5, 0.35, 0, col('#FF4A36'), GLOW);
    bump(wN, s - 7.2, s + 7.2, 0, 0.6, F.y0 + 8.8, wT - 1.6, SAND, [K.PUNCHED, id + 9, 4.4, 170 + 3.75], { bay: 2.9, top: SAND, bot: [PL, '#8E9496'] });
  }
  for (const [a, c] of [[90, 107]]) { const [s0, s1] = span(wN, a, c); bump(wN, s0, s1, 0, 0.7, WING.y + 4.7, wT - 1.6, SAND, [K.PUNCHED, id + 7, 4.4, 170 + 3.75], { bay: 3.2, top: SAND, bot: [PL, '#8E9496'] }); }
  { const [s0, s1] = span(wE, 5, 30, 'z'); bump(wE, s0, s1, 0, 0.7, WING.y + 5.2, wT - 1.6, SAND, [K.PUNCHED, id + 8, 4.4, 170 + 3.75], { bay: 3.2, top: SAND, bot: [PL, '#8E9496'] }); }

  // ---------- אגף המחלקות והמכונים ----------
  const ward = part(WING.x0, WING.x1, WING.d, 70, WING.y, 20.2, { flH: 3.8 }), inst = part(0, WING.x0, WING.d, 70, yT - 0.2, 12.6, { flH: 3.8, color: '#EFE6D6' });
  const dE = side(ward, 1, 0), dS = side(ward, 0, 1), iS = side(inst, 0, 1), iW = side(inst, -1, 0);
  bay(dE, 40, 52, 'z', WING.y + 4.6, ward.roofTop - 1.6, 1.5); bay(dE, 56, 66, 'z', WING.y + 4.6, ward.roofTop - 1.6, 1.5);
  for (const [a, c] of [[48, 62], [68, 84], [90, 104]]) bay(dS, a, c, 'x', WING.y + 4.2, ward.roofTop - 1.6, 1.5);
  { const [a, c] = span(dS, 63, 67); bump(dS, a, c, 0, 1.2, WING.y, ward.roofTop + 1.2, '#7FB7C8', GL, { bay: 1.6, top: TEAL }); }
  { const [a, c] = span(iS, 6, 36); bump(iS, a, c, 0, 0.8, yT + 4.2, inst.roofTop - 1.6, SAND, WG, { bay: 3.2, top: SAND, bot: [PL, '#8E9496'] }); }
  { const [a, c] = span(iW, 42, 64, 'z'); bump(iW, a, c, 0, 0.8, yT + 4.2, inst.roofTop - 1.6, SAND, WG, { bay: 3.2, top: SAND, bot: [PL, '#8E9496'] }); }
  // הגגות הנמוכים: רואים אותם מהמרפסת — גינה מעל המכונים, ציוד מסודר מעל השאר
  const roofAt = (info, x, z, w, d, h, c, k = PL, tc) => info.g.box(X + x, info.roofTop - 0.9, Z + z, w, d, h, 0, col(c), k, { topCol: tc || mixCol(col(c), [1, 1, 1], 0.15) });
  const green = col('#6E9E58'); for (const [x, z, w, d] of [[11, 45, 14, 10], [30, 45, 16, 10], [11, 60, 14, 12], [30, 60, 16, 12]]) roofAt(inst, x, z, w, d, 0.35, '#D9D4C8', PL, green);
  roofAt(ward, 60, 52, 16, 9, 2.8, '#B5B1AA', [K.LOUVER, 1, 3, 0]); roofAt(ward, 84, 58, 12, 8, 2.4, '#A7ADB0', [K.LOUVER, 1, 3, 0]); roofAt(ward, 99, 50, 9, 14, 3.2, PALE, [K.RIBBON, 3, 3.8, 1]);
  roofAt(wing, 56, 22, 14, 8, 2.2, '#B5B1AA', [K.LOUVER, 1, 3, 0]); roofAt(wing, 98, 18, 9, 12, 2.4, '#A7ADB0', [K.LOUVER, 1, 3, 0]); for (let i = 0; i < 4; i++) roofAt(wing, 72 + i * 5, 24, 3.6, 12, 0.9, '#4A6478', [K.GLASS, id + i, 1.2, 1], col('#5F86A0'));

  // ---------- הגג, השלטים הגבוהים, הקרקע ----------
  buildHospitalRoof(tower.g, L, roofScopes(L, world));
  board.add(helipad(), new THREE.CircleGeometry(L.pad.r, 32).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), L.pad.x, R.y + 0.03, L.pad.z, 0, [0.02, 0.35]);
  solid(L.x0, R.x1, R.z0, R.z1, R.y - 1, R.y); solid(L.lift.x - L.lift.w / 2, L.lift.x + L.lift.w / 2, L.lift.z - L.lift.d / 2, L.lift.z + L.lift.d / 2, R.y, R.y + 3.85);
  SIGN.wall(board, tN, at(tN, 16.5), 0.12, L.roofTop - 8.6, 11.5, 7.2, 'emblem'); SIGN.wall(board, tE, tE.at(0, 7), 0.12, L.roofTop - 8.4, 10.5, 6.6, 'emblem'); SIGN.wall(board, tW, tW.at(0, 18), 0.56, L.roofTop - 7.4, 4.6, 4.6, 'star');
  buildGrounds(L, T); void gear; void mass; void pane; void tS;
}

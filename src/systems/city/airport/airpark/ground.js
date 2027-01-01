// חניון המטוסים — הקרקע (189): הבטון של העמדות, האספלט של הציר והדרך ההיקפית, הקווים, המספרים, קווי ההמתנה, דרכי הגוררים ומגרש הכלים.
// הכול בגאומטריית האריחים (בלי קריאות ציור). הפריסה — shared/airfield_ext.js. ‏ground.js של השדה מדלג על מה שמצויר כאן (inPark).
import { PARK, RING, MAINT } from '../../../../shared/airfield_ext.js';
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { PLANE_INFO } from '../layout.js';
import { stripe, polyStripe, dashed, flatRect, paintText } from '../util.js';

const ASP = [K.ASPHALT, 0, 3, 0], CON = [K.CONCRETE, 0, 3, 0], PL = [K.PLAIN, 0, 3, 0], TILE = 500;
const LINE = [K.MARK, 0, 3, 0];
/** מה שמצויר כאן ולא ב-ground.js: כל מה שמדרום למסלול, והדרך ההיקפית */
export const inPark = (pts) => pts.some((p) => p[1] > 3602);

export function buildParkGround(L, env) {
  const G = L.ground, y0 = G + 0.05, yC = G + 0.07, yM = G + 0.135, hw = PARK.w / 2, lane = PARK.lane, B = PARK.box, S = L.park.stands;
  const yellow = col('#F2C230'), red = col('#C8312B'), white = col('#EDEDE6', 1.02), asph = col('#383b3f'), asphD = col('#303337'), conc = col('#B9B5AD'), black = col('#1c1d1f');
  const at = (x, z, l) => env.geo(x, z, l), mk = (x, z) => at(x, z, 'marks');
  // מלבן, מחולק לפי אריחי העיר
  const fill = (x0, z0, x1, z1, y, c, par) => { for (let a = x0; a < x1 - 1e-6;) { const b = Math.min(x1, (Math.floor(a / TILE + 1e-9) + 1) * TILE); flatRect(at((a + b) / 2, (z0 + z1) / 2, 'ground'), a, z0, b, z1, y, c, par); a = b; } };
  const line = (ax, az, bx, bz, w, c, y = yM) => stripe(mk((ax + bx) / 2, (az + bz) / 2), ax, az, bx, bz, w, y, c);
  const long = (x0, x1, z, w, c) => { for (let a = x0; a < x1; a += 250) line(a, z, Math.min(x1, a + 250), z, w, c); };

  // ---------- המשטחים ----------
  fill(B.x0, B.z0, B.x1, lane - hw, yC, conc, CON); fill(B.x0, lane + hw, B.x1, B.z1, yC, conc, CON);            // העמדות — בטון
  fill(RING.w - hw, lane - hw, RING.e + hw, lane + hw, yC, asph, ASP);                                             // ציר החניון
  const zN = L.taxi.zH + L.taxi.w / 2 - 0.5; for (const x of [RING.w, RING.e]) fill(x - hw, zN, x + hw, lane - hw, yC, asph, ASP); // סביב קצות המסלול
  // הפינות הפנימיות של הדרך ההיקפית: משולש אספלט, כדי שהגלגלים של הארוכים לא ירדו לדשא
  for (const [x, s] of [[RING.w + hw, 1], [RING.e - hw, -1]]) for (const [z, t] of [[lane - hw, -1], [zN, 1]]) { const g = at(x, z, 'ground'), A = [x, yC, z], P = [x + s * 15, yC, z], Q = [x, yC, z + t * 15]; if (s * t > 0) g.tri(A, Q, P, [0, 1, 0], asph, [0, 0], [0, 0], [0, 0], ASP); else g.tri(A, P, Q, [0, 1, 0], asph, [0, 0], [0, 0], [0, 0], ASP); }
  const sh = PARK.shoulder, N = PARK.tugN, V = PARK.service, H = PARK.head, gate = PARK.gate, lot = L.gse && L.gse.find((q) => q.id === 'park');
  fill(RING.w + hw + 14, sh.z - sh.hw - 3.2, N.x1 + 2, sh.z + sh.hw, y0, asphD, ASP); fill(N.x0, N.z0, N.x1, L.taxi.z - L.taxi.w / 2 + 0.3, y0, asph, ASP);   // השול, והמשטח של הגורר
  fill(B.x0, H.z - H.hw, B.x1, B.z0 + 0.02, y0, asphD, ASP); fill(lot ? lot.x0 : B.x0, V.z - V.hw, gate.x + gate.half, V.z + V.hw, y0, asphD, ASP); // דרכי הגוררים
  if (lot) fill(lot.x0, lane + hw, B.x0, V.z - V.hw + 0.02, y0, asph, ASP);

  // ---------- הקווים ----------
  for (const l of L.lines) if (inPark(l)) { const m = l[l.length >> 1]; polyStripe(mk(m[0], m[1]), l, 0.3, yM, yellow); }
  // השפה הכפולה של הציר ושל הדרך ההיקפית, פנימה מהקצה
  for (const [x, s] of [[RING.w - hw, 1], [RING.w + hw, -1], [RING.e - hw, 1], [RING.e + hw, -1]]) { const out = (x < RING.w) || (x > RING.e), za = out ? L.taxi.z + 12 : zN + 15, zb = out ? lane - 14 : lane - hw - 15; for (const o of [0.45, 0.95]) line(x + s * o, za, x + s * o, zb, 0.16, yellow); }
  for (const [za, s] of [[lane - hw, 1], [lane + hw, -1]]) for (const o of [0.45, 0.95]) {
    const a = s > 0 ? RING.w + hw + 15 : RING.w + 14, b = s > 0 ? RING.e - hw - 15 : RING.e - 14;
    long(a, B.x0 - 2, za + s * o, 0.16, yellow); long(B.x1 + 2, b, za + s * o, 0.16, yellow);
    for (let x = B.x0; x < B.x1; x += 9) line(x, za + s * o, x + 4.5, za + s * o, 0.16, yellow);           // ליד העמדות — מקווקו (מותר לחצות)
  }
  // חיצי הכיוון: התנועה חד־סטרית
  const arrow = (x, z, dx, dz) => { const g = mk(x, z), rx = -dz, rz = dx, P = (a, b) => [x + dx * a + rx * b, yM + 0.004, z + dz * a + rz * b], up = [0, 1, 0], o = [0, 0]; for (const t of [[P(-4.5, -0.45), P(1, -0.45), P(1, 0.45)], [P(-4.5, -0.45), P(1, 0.45), P(-4.5, 0.45)], [P(1, -1.7), P(4.5, 0), P(1, 1.7)]]) { const [a, b, c] = t, k = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); g.tri(a, k > 0 ? b : c, k > 0 ? c : b, up, yellow, o, o, o, LINE); } };
  for (const x of [985, 1275, 1660, 1900, 2115, 2400, 2640]) for (const o of [-6.4, 6.4]) arrow(x, lane + o, 1, 0);
  for (const z of [3580, 3725]) { arrow(RING.w + 6.4, z, 0, 1); arrow(RING.w - 6.4, z, 0, 1); arrow(RING.e + 6.4, z, 0, -1); arrow(RING.e - 6.4, z, 0, -1); }
  // קווי ההמתנה: שני רצופים בצד שעוצרים בו, ושניים מקווקווים; וריבוע אדום "קצה המסלול"
  for (const [x, z, s] of [[RING.w, RING.holdW.z + 1.2, 1], [RING.e, RING.holdE.z - 1.2, -1]]) {
    const a = x - hw + 1.3, b = x + hw - 1.3, g = mk(x, z);
    for (const o of [0, 0.5]) stripe(g, a, z + s * o, b, z + s * o, 0.22, yM, yellow); for (const o of [1, 1.5]) dashed(g, a, z + s * o, b, z + s * o, 0.22, yM, yellow, 1, 1);
    for (const q of [-7.2, 7.2]) { for (let k = 0; k < 10; k++) stripe(g, x + q - 2.1, z - s * (3.4 + k * 0.3), x + q + 2.1, z - s * (3.4 + k * 0.3), 0.31, yM, red); paintText(g, s > 0 ? '09' : '27', x + q, z - s * 4.75, 2, s > 0 ? -1 : 1, 0, 0, s > 0 ? 1 : -1, yM + 0.006, white); }
  }

  // ---------- העמדות ----------
  S.forEach((s, i) => {
    const c = Math.cos(s.h), g = mk(s.x, s.zNose), Z = (d) => s.zNose + c * d, seen = new Set();
    for (const t of s.types) { const d = Math.round(-PLANE_INFO[t].noseZ * 2) / 2; if (seen.has(d)) continue; seen.add(d); stripe(g, s.x - 2, Z(d), s.x + 2, Z(d), 0.4, yM + 0.002, yellow); stripe(g, s.x - 2, Z(d) + 0.3 * c, s.x + 2, Z(d) + 0.3 * c, 0.16, yM + 0.003, black); }
    // המספר: גדול, צהוב על לוח שחור, ליד הכניסה מהציר — לקריאה מתא הטייס שנכנס
    { const z = lane - c * (hw + 7.2), x = s.x + c * 7.4, w = String(s.n).length > 1 ? 7.6 : 4.6; stripe(mk(x, z), x - w / 2, z, x + w / 2, z, 6.4, yM, black); paintText(mk(x, z), String(s.n), x, z, 4.9, c, 0, 0, -c, yM + 0.006, yellow); }
    // קו הביטחון האדום בין העמדות, וקו הזנב
    const a = Z(-0.5), b = lane - c * (hw + 2.6), e = s.x + s.w / 2, prev = S[i - 1];
    line(e, a, e, b, 0.22, red); if (!prev || prev.h !== s.h || Math.abs(prev.x + prev.w / 2 - (s.x - s.w / 2)) > 1) line(s.x - s.w / 2, a, s.x - s.w / 2, b, 0.22, red);
    stripe(g, s.x - s.w / 2, b, s.x + s.w / 2, b, 0.22, yM, red);
    // אזור הציוד: מלבן מקווקו לבן לצד האף
    const ex = s.x + c * s.w * 0.27, ew = s.w * 0.15, ez0 = Z(1.5), ez1 = Z(8.5); for (const [p, q, u, v] of [[ex - ew, ez0, ex + ew, ez0], [ex - ew, ez1, ex + ew, ez1], [ex - ew, ez0, ex - ew, ez1], [ex + ew, ez0, ex + ew, ez1]]) dashed(g, p, q, u, v, 0.14, yM, white, 1, 0.8);
  });
  // דרכי הגוררים: שוליים לבנים וקו אמצע; מעבר מסומן על הציר בשני הקצוות
  const road = (x0, x1, z, h) => { for (let x = x0; x < x1; x += 6) line(x, z, Math.min(x1, x + 3), z, 0.12, white); for (const q of [-1, 1]) long(x0, x1, z + q * (h - 0.2), 0.12, white); };
  road(B.x0, B.x1, H.z, H.hw); road(lot ? lot.x1 : B.x0, gate.x - 5, V.z, V.hw);
  for (const x of PARK.side) for (const q of [-2.2, 2.2]) { dashed(mk(x, lane), x + q, lane - hw, x + q, lane + hw, 0.4, yM, white, 0.6, 0.6); line(x + q, B.z0, x + q, lane - hw, 0.12, white); line(x + q, lane + hw, x + q, B.z1, 0.12, white); }
  // האזור הפנוי שבצפון־מערב: פסים אלכסוניים "לא לחנות" סביב מעבר הגורר, ועמדות המתנה לכלים
  for (const [hx, hz] of PARK.tugs) for (const o of [0, 6]) { const x = hx + (hx < 1900 ? o : -o); for (const q of [-1.9, 1.9]) line(x + q, hz - 4, x + q, hz + 4, 0.14, white); line(x - 1.9, hz + 4, x + 1.9, hz + 4, 0.14, white); }
  if (lot) for (const r of lot.rows) for (const q of r.slots) { const w = r.slots.length > 1 ? Math.abs(r.slots[1].x - r.slots[0].x) : 3.8; for (const s of [-1, 1]) line(q.x + s * w / 2, q.z - 5.4, q.x + s * w / 2, q.z + 5.4, 0.12, white); }
  // רחבת ההאנגרים: קו אדום בגבול הציר
  long(MAINT.box.x0, MAINT.box.x1, MAINT.box.z0 - 1, 0.3, red);
  void PL;
}

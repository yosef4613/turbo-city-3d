// (r4-gfx-streets) דגמי המכוניות החונות: נבנים מהחתכים שנאפו מהרכבים האמיתיים (parked_data.js, tools/bake_parked.mjs), כך שהצללית
// זהה לרכב שמחליף אותם כשפוגעים בהם. קדימה = −z. הגרסה הקרובה (עד 42 מ') — אותו דגם בדיוק של הרכבים בתנועה (רמת הביניים של
// vehicles/mesh_car.js: קשתות, דלתות, פנסים, חישוקים), והרחוקה — מהחתכים (~70 משולשים). הגוף — K.CARPAINT (צבע המופע), הזכוכית — K.CARGLASS (street/shader.js).
import { lineup } from '../../../shared/dealer.js';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { ATLAS_H, Fb } from './furniture_kinds.js';
import { CARS } from './parked_data.js';
import { CAR_SIZE } from '../../../shared/villa_cars.js';
import { mkInfo } from '../../vehicles/specs.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';
import { buildMoto } from '../../vehicles/mesh_moto.js';
import { liveryBands } from '../../vehicles/trim.js';
import { LG } from '../../vehicles/geo.js';
import { DECAL_Y, PLATE_PX, PLATE_ROWS, decalUV } from '../../vehicles/plates.js';
import { heavyFar } from '../depots/heavy_far.js';

const PAINT = [K.CARPAINT, 0, 3, 0], GLASS = [K.CARGLASS, 0, 3, 0], PL = [K.PLAIN, 0, 3, 0];
const g3 = (v) => [v, v, v];
const WIN = [0.022, 0.027, 0.035]; // שמשה של הצללית הרחוקה: כהה תמיד (כזכוכית היא החזירה שמיים, והרכב נראה לוח לבן)
const DARK = g3(0.012), RUB = g3(0.014), HUB = g3(0.34), PLATE = col('#F2C21B'), HEAD = g3(0.72), TAIL = col('#A3130F'), GL = [0.010, 0.013, 0.017];
// (r8-bikes) הלוחיות והכיתובים באטלס של התפאורה (props.js propAtlas): לוחית 0, והמספר של כל מופע — ב-pull.js (aFac.x = PLF). decal — UV של
// האטלס של vehicles (plates.js, משורת הכיתובים, DECAL_Y) → כאן
export const PLF = 77;
const PF = [PLF, 0], PX = 2, plateUV = (u, v) => [(PX + u * (128 - PX * 2)) / 512, 1 - (512 + 32 - 1 - v * 30) / ATLAS_H];
const plateCellUV = [...plateUV(0, 0), ...plateUV(1, 1)], decal = (u, v) => [u, 1 - (768 + ((1 - v) * PLATE_PX - DECAL_Y) / 2) / ATLAS_H];
// שלטי האוטובוס העירוני (שורות 20–23 אצל vehicles, מעל שלטי העסקים) לא נכנסו לאטלס של התפאורה: במקומם הלוגו הגדול של טורבו, מצד ומאחור
const busDecal = (u, v) => { const x = u * 1024, y = (v * PLATE_PX - (PLATE_ROWS - 24) * 64) / 256, rear = x > 704; return decal(...decalUV(rear ? 'turboRear' : 'turbo', rear ? (x - 707) / 314 : (x - 3) / 698, (y - 0.012) / 0.976)); };

// (r9-import-heavy) הפנסים של כלי חונה: שני תאים בשורה הפנויה שבתחתית האטלס (props.js · lampCells), לפי ה-UV של הפנס בדגם עצמו (u לרוחב, v לגובה) — אותו
// מראה כמו השיידר של הרכב הנוסע (materials.js LIGHT_COLOR): בית כהה, שתי קערות ופס אור יום. קודם הם היו לוח אפור
export const LAMP_CELL = { y: 992, h: 32, head: [0, 128], tail: [128, 128] };
const lampUV = (k, u, v) => { const [x, w] = LAMP_CELL[k]; return [(x + 2 + u * (w - 4)) / 512, 1 - (LAMP_CELL.y + 2 + (1 - v) * (LAMP_CELL.h - 4)) / ATLAS_H]; };
const headCell = [...lampUV('head', 1, 0), ...lampUV('head', 0, 1)], tailCell = [...lampUV('tail', 1, 0), ...lampUV('tail', 0, 1)];
const lampOf = (A, i, k) => { if ((k !== LG.head && k !== LG.tail) || !A.uv) return null; const t = i - (i % 3), u0 = A.uv.getX(t), v0 = A.uv.getY(t), d = (A.uv.getX(t + 1) - u0) * (A.uv.getY(t + 2) - v0) - (A.uv.getX(t + 2) - u0) * (A.uv.getY(t + 1) - v0); return Math.abs(d) > 1e-6 ? lampUV(k === LG.head ? 'head' : 'tail', A.uv.getX(i), A.uv.getY(i)) : null; };

// חתכים נקיים: חלון אמיתי רק בתא הנוסעים; near — כל החתכים, far — רק נקודות השבירה
function sections(c, tol) {
  const S = c.sec.map(([z, b, be, w, t, x0, x1, x2]) => {
    const win = w - be > 0.14 && be > c.H * 0.42 && t > c.H * 0.72;
    return { z, b, be: win ? be : t, w: win ? w : t, t, x0: Math.max(x0, c.W * 0.4), x1: win ? x1 : x0, x2: win ? x2 : x0, win };
  });
  const keep = S.map((s, i) => i === 0 || i === S.length - 1 || s.win !== S[i - 1].win || s.win !== S[i + 1].win);
  const dp = (a, b) => {
    let m = -1, d = tol;
    for (let k = a + 1; k < b; k++) { const f = (S[k].z - S[a].z) / (S[b].z - S[a].z), e = Math.max(Math.abs(S[k].t - S[a].t - (S[b].t - S[a].t) * f), Math.abs(S[k].x0 - S[a].x0 - (S[b].x0 - S[a].x0) * f)); if (e > d) { d = e; m = k; } }
    if (m > 0) { keep[m] = true; dp(a, m); dp(m, b); }
  };
  dp(0, S.length - 1);
  return S.filter((s, i) => keep[i]);
}

// (r9-realcars) הארגז הלבן של משאיות טורבו והכיתובים שעל הדופן — גם בצללית הרחוקה, שהמשאית לא תחליף צבע כשמתקרבים
const BOXED = { turbo_truck: 1, turbo_light: 1 };
function farDecals(b, type) {
  const A = buildCar(mkInfo(type), true).lights.attributes, g = b.g, P = A.position, N = A.normal, f = [0, 0], p = [0, 0, 0];
  if (!A.uv) return;
  while (g.count + P.count > g.cap) g.grow();
  for (let i = 0; i < P.count; i++) {
    if (Math.round(A.aGrp.getX(i)) !== 10) continue;
    p[0] = P.getX(i) + N.getX(i) * 0.03; p[1] = P.getY(i); p[2] = P.getZ(i) + N.getZ(i) * 0.03;
    b._w(); b.uv.push(decal(A.uv.getX(i), A.uv.getY(i))); g._pv(p, f, N.getX(i), N.getY(i), N.getZ(i), 1, 1, 1, ...PL);
  }
  b._w();
}
function car(b, type, near, wheels = false) {
  if (!near && FAR_HEAVY.has(type)) return heavyFar(b, type, CARS[type], sections(CARS[type], 0.07), (n) => n === 'plate' ? plateCellUV : [...decal(...decalUV(n, 0, 0)), ...decal(...decalUV(n, 1, 1))]);
  const c = CARS[type], S = sections(c, near ? 0.03 : 0.07), turbo = type.startsWith('turbo'), tn = mkInfo(type).ds.tone, tone = tn ? col(tn) : null; // tone — הגוון השני (מכסה, גג ותא מטען)
  const L2 = c.L / 2, sill = S[0].b + 0.16, W1 = g3(1), W8 = g3(0.72);
  const v = (s, x, y, z) => [s * x, y, z];
  for (let i = 0; i + 1 < S.length; i++) {
    const p = S[i], q = S[i + 1], bx = BOXED[type] && Math.min(p.t, q.t) > c.H * 0.9 && !p.win && !q.win, win = p.win && q.win, half = !win && (p.win || q.win);
    for (const s of [1, -1]) {
      const n = [s, 0, 0];
      if (near) {
        b.q(v(s, p.x0 - 0.05, p.b, p.z), v(s, q.x0 - 0.05, q.b, q.z), v(s, q.x0, sill, q.z), v(s, p.x0, sill, p.z), [s, -0.35, 0], g3(0.03), null, PL);
        b.q(v(s, p.x0, sill, p.z), v(s, q.x0, sill, q.z), v(s, q.x0, Math.max(sill, q.be), q.z), v(s, p.x0, Math.max(sill, p.be), p.z), n, W1, null, PAINT);
      } else b.q(v(s, p.x0, p.b, p.z), v(s, q.x0, q.b, q.z), v(s, q.x0, q.be, q.z), v(s, p.x0, p.be, p.z), n, bx ? g3(0.78) : g3(0.9), null, bx ? PL : PAINT);
      // פס החלונות (ובקצוות התא — משולש הקורה)
      if (win || half) b.q(v(s, p.x0, p.be, p.z), v(s, q.x0, q.be, q.z), v(s, q.x1, q.w, q.z), v(s, p.x1, p.w, p.z), [s, 0.4, 0], win ? GL : W8, null, win ? GLASS : PAINT);
      if (near && win) b.q(v(s, p.x1, p.w, p.z), v(s, q.x1, q.w, q.z), v(s, q.x2, q.t, q.z), v(s, p.x2, p.t, p.z), [s, 0.5, 0], W8, null, PAINT);
    }
    // למעלה: מכסה / גג / שמשה (משטח משופע ליד החלונות)
    const sl = Math.abs(q.t - p.t) / Math.max(0.05, q.z - p.z), ws = sl > 0.3 && Math.max(p.t, q.t) > c.H * 0.7 && Math.min(p.t, q.t) > c.H * 0.5;
    b.q(v(-1, p.x2, p.t, p.z), v(1, p.x2, p.t, p.z), v(1, q.x2, q.t, q.z), v(-1, q.x2, q.t, q.z), [0, 1, (p.t - q.t) * 0.6], ws ? WIN : bx ? g3(0.8) : tone || W1, null, ws ? PL : tone || bx ? PL : PAINT);
  }
  // חזית ואחור: פגוש כהה, גוף, ופנסים
  for (const e of [-1, 1]) {
    const p = e < 0 ? S[0] : S[S.length - 1], x = p.x0, z = p.z, n = [0, 0, e], m = Math.min(sill + 0.12, p.t - 0.1);
    const Q = (x0, x1, y0, y1, dz, k, par = PL, cell = null) => b.q([x0, y0, z + e * dz], [x1, y0, z + e * dz], [x1, y1, z + e * dz], [x0, y1, z + e * dz], n, k, cell, par);
    if (near) Q(-x, x, p.b, m, 0, g3(0.035));
    Q(-x, x, near ? m : p.b, p.t, 0, W1, PAINT);
    const tall = p.t > c.H * 0.7, yl = tall ? c.H * 0.42 : Math.max(m + 0.04, p.t - 0.26), yh = tall ? yl + 0.3 : Math.max(yl + 0.1, p.t - 0.08);
    if (tall) Q(-x + 0.12, x - 0.12, c.H * 0.6, p.t - 0.14, 0.008, WIN); // דופן אחורית זקופה — חלון
    if (e < 0 && !near) Q(-x + 0.46, x - 0.46, yl + 0.01, yh + 0.02, 0.01, DARK); // הגריל
    for (const s of [1, -1]) Q(s * (x - 0.03), s * (x - 0.42), yl, yh, 0.012, W1, PL, e < 0 ? headCell : tailCell);
    if (near) { Q(-0.26, 0.26, Math.max(p.b + 0.05, m - 0.06), Math.max(p.b + 0.16, m + 0.05), 0.02, PLATE); if (e < 0) Q(-x + 0.5, x - 0.5, yl - 0.01, yh - 0.03, 0.01, DARK); }
  }
  // גלגלים
  for (const [wx, r, z] of c.wh) {
    const s = Math.sign(wx), xo = Math.max(...S.filter((q) => Math.abs(q.z - z) < 0.9).map((q) => q.x0), Math.abs(wx) + 0.08) + 0.012, P = (k, R, X) => { const a = (k + 0.5) * Math.PI / 4; return [s * X, r - Math.cos(a) * R, z + Math.sin(a) * R]; };
    if (wheels) { // צמיג מתומן, ועליו חמישה חישורים (מניפה)
      for (let j = 1; j < 7; j += 2) b.q(P(0, r, xo), P(j, r, xo), P(j + 1, r, xo), P(Math.min(j + 2, 7), r, xo), [s, 0, 0], RUB);
      for (let j = 0; j < 5; j++) { const t = (j / 5) * 6.2832, w = 0.3, X = s * (xo + 0.01), A = (R, u) => [X, r + Math.cos(u) * R, z + Math.sin(u) * R]; b.q(A(0, t), A(r * 0.64, t - w), A(r * 0.68, t), A(r * 0.64, t + w), [s, 0, 0], g3(0.5)); }
      continue;
    }
    if (!near) { b.q([s * xo, 0.01, z - r * 0.85], [s * xo, 0.01, z + r * 0.85], [s * xo, r * 1.8, z + r * 0.7], [s * xo, r * 1.8, z - r * 0.7], [s, 0, 0], RUB); continue; }
    for (const [R, X, k, N] of [[r, xo, RUB, 8], [r * 0.6, xo + 0.008, HUB, 8]]) for (let j = 1; j < N - 2; j += 2) b.q(P(0, R, X), P(j, R, X), P(j + 1, R, X), P(j + 2, R, X), [s, 0, 0], k);
    for (const j of [6, 7, 0]) b.q(P(j, r, xo - 0.2), P(j + 1, r, xo - 0.2), P(j + 1, r, xo), P(j, r, xo), [0, -Math.cos((j + 1) * Math.PI / 4), Math.sin((j + 1) * Math.PI / 4)], RUB);
  }
  // צל מגע מתחת לרכב
  b.q([-c.W / 2 - 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, L2 - 0.1], [-c.W / 2 - 0.02, 0.025, L2 - 0.1], [0, 1, 0], g3(0.012));
  const cab = S.filter((s) => s.win);
  if (near && cab.length > 1) {
    const at = (z, f) => { let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++; const p = S[i], q = S[i + 1], t = Math.max(0, Math.min(1, (z - p.z) / (q.z - p.z || 1))); return p[f] + (q[f] - p[f]) * t; };
    const z0 = cab[0].z, z1 = cab[cab.length - 1].z, zm = z0 + (z1 - z0) * 0.46;
    for (const s of [1, -1]) {
      const strip = (z, w, y0, y1, xb, xt, k, par, o) => b.q([s * (xb + o), y0, z - w], [s * (xb + o), y0, z + w], [s * (xt + o), y1, z + w], [s * (xt + o), y1, z - w], [s, 0, 0], k, null, par);
      strip(zm, 0.045, at(zm, 'be'), at(zm, 'w'), at(zm, 'x0'), at(zm, 'x1'), W8, PAINT, 0.006);           // קורה אמצעית
      for (const z of [zm, z0 + 0.12]) strip(z, 0.008, sill + 0.05, at(z, 'be'), at(z, 'x0'), at(z, 'x0'), DARK, PL, 0.004); // חריצי דלת
      strip(zm - 0.16, 0.09, at(zm, 'be') - 0.13, at(zm, 'be') - 0.09, at(zm, 'x0'), at(zm, 'x0'), g3(0.1), PL, 0.01);  // ידית
      // מראה
      const mz = z0 + 0.3, mx = at(mz, 'x0'), my = at(mz, 'be');
      b.q([s * mx, my - 0.02, mz], [s * (mx + 0.17), my, mz], [s * (mx + 0.17), my + 0.13, mz], [s * mx, my + 0.13, mz], [0, 0, 1], g3(0.05));
      b.q([s * mx, my - 0.02, mz - 0.06], [s * (mx + 0.17), my, mz - 0.03], [s * (mx + 0.17), my + 0.13, mz - 0.03], [s * mx, my + 0.13, mz - 0.06], [0, 0, -1], W1, null, PAINT);
    }
  }
  // צי טורבו: פס כהה לאורך הצד; במונית — שלט על הגג
  if (turbo && !near && !wheels) farDecals(b, type);
  else if (turbo) {
    for (const s of [1, -1]) { const y = sill + 0.16, x = c.W / 2 + 0.004; b.q([s * x, y, -L2 * 0.42], [s * x, y, L2 * 0.42], [s * x, y + 0.14, L2 * 0.42], [s * x, y + 0.14, -L2 * 0.42], [s, 0, 0], DARK); }
  }
  if (type === 'turbo_taxi') { b.box(0, c.H - 0.01, 0.05, 0.62, 0.16, 0.2, col('#F6F1DC'), near ? 'fblrt' : 'fb');
  }
}
// הגרסה הקרובה: הרשתות של הדגם האמיתי, מועתקות לרשת התפאורה (צבע הגוף — מהמופע; פסי הצבע של צי טורבו — כאן, כי אצל vehicles
// הם בשיידר; הכיתובים והלוגו מגיעים מהאטלס שלהם ולכן מוחלפים בלוח כהה / צהוב)
// (r6-luxury) רכבי היוקרה והספורט — מרמת הביניים (גריל, להב, כנף, תריסי מנוע, חישוקים מלאים): מסתכלים עליהם מקרוב, והם הופכים לרכב אמיתי
// (r9-depots) הכבדים שבחניונים: בלי רמה 'hi' (הרבה קודקודים, ומ-5.5 מ' הם ממילא רכב אמיתי)
export const HEAVY = new Set(['semi', 'tanker', 'truck', 'conttruck', 'lighttruck', 'carrier', 'tow', 'bus', 'turbo_citybus', 'longvan']); // בלי משאית ואוטובוס טורבו: בחצרות המוסך (yard_cars.js) רואים אותם מקרוב
// (r9-import-heavy) הכבדים שעומדים במגרש היבוא: שם הדגם המלא מוצג לקרובים ביותר (pull.js · VIP)
export const LOT_HI = new Set(['semi', 'tanker', 'truck', 'conttruck', 'lighttruck', 'tow', 'bus', 'longvan']);
// ומרחוק — דגם רחוק משלהם (depots/heavy_far.js): פס חלונות, גלגלים, ארגז. המיניבוסים — הצללית הרגילה, יש לה חלונות
const FAR_HEAVY = new Set([...HEAVY].filter((t) => t !== 'turbo_bus' && t !== 'longvan'));
export const HI = new Set(Object.keys(CAR_SIZE).filter((t) => t !== 'ev'));
// פס האורות שעל הגג (ניידת, אמבולנס, גרר, כבאית): בדגם הנוסע הוא רק ברמה הקרובה ביותר (vehicles/trim.js, beacon) — אותו מקום ואותן מידות
export function beacon(b, info, S) {
  const feat = info.ds.feat || [], amber = feat.includes('beaconAmber');
  if (!S || (!amber && !feat.includes('beacon')) || (info.kind === 'truck' && info.ds.xb)) return; // xb — גרר או כבאית שבונים את הפנס בעצמם בכל רמה (looks_b_2.js); כאן הוא היה כפול וצף מעל הגג
  const amb = (info.base || info.id) === 'ambulance' || info.id === 'turbo_ambulance', d = info.kind === 'car' && !amb ? S.k1 + 0.22 : Math.max(S.k1 + 0.15, 0.4), y = S.ytop(d) + 0.012, z = d - S.L / 2, w = Math.min(info.w * 0.72, 1.3);
  b.box(0, y, z, w + 0.04, 0.04, 0.24, DARK, 'fblrt');
  for (const s of [-1, 1]) b.box(s * w * 0.25, y + 0.04, z, w * 0.46, 0.1, 0.2, col(amber ? '#ff9a1a' : s < 0 ? '#e0201a' : '#1f55e0'), 'fblrt');
}
// מה שבדגם המלא הוא שיידר או פרט קטן: פסי הצי, פסי הספורט, שלט המונית, לוחיות וגריל (ברמה הבינונית), חריצי דלתות וידיות. גם לרכבים שבתוך המוסך (growth/interior/cars.js)
export function trim(b, type, info, G, hi) {
  beacon(b, info, G.S);
  const c = CARS[type], L2 = c.L / 2, turbo = type.startsWith('turbo'), white = [1, 1, 1];
  if (turbo && G.S) for (const B of liveryBands(G.S, info)) { // פסי הצי: רצועות על הדופן, בחתכים של הגוף
    if (B.mode || B.y0 < c.sec[0][1] + 0.05) continue; // הפס שבתחתית: שם הדופן כבר נוטה פנימה, והרצועה בלטה כמו קופסה שחורה
    const S = sections(c, 0.03).filter((s) => s.z > -L2 + 0.3 && s.z < L2 - 0.3), k = col(B.c), y1 = Math.max(B.y0 + 0.02, B.y1);
    for (let i = 0; i + 1 < S.length; i++) {
      const u = S[i], v = S[i + 1]; if (y1 > u.be || y1 > v.be || c.wh.some((w) => B.y0 < w[1] * 2.3 && v.z > w[2] - w[1] * 1.25 && u.z < w[2] + w[1] * 1.25)) continue;
      for (const s of [1, -1]) b.q([s * (u.x0 + 0.012), B.y0, u.z], [s * (v.x0 + 0.012), B.y0, v.z], [s * (v.x0 + 0.012), y1, v.z], [s * (u.x0 + 0.012), y1, u.z], [s, 0, 0], k);
    }
  }
  // מה שאין ברמה הזאת ונראה מהמדרכה: לוחיות, גריל, פגוש תחתון, חריצי דלתות וידיות
  const S = sections(c, 0.03), sill = S[0].b + 0.16, cab = S.filter((s) => s.win);
  const at = (z, f) => { let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++; const p = S[i], q2 = S[i + 1], t = Math.max(0, Math.min(1, (z - p.z) / (q2.z - p.z || 1))); return p[f] + (q2[f] - p[f]) * t; };
  // עטיפה: פסי הספורט לאורך (כמו trim.js) ושלט המונית על הגג
  const feat = info.ds.feat || [];
  if (feat.includes('stripes')) {
    const w = col('#f1f1ee'), Z = sections(c, 0.01);
    for (let i = 0; i + 1 < Z.length; i++) {
      const u = Z[i], v = Z[i + 1], ws = Math.abs(v.t - u.t) / Math.max(0.05, v.z - u.z) > 0.3 && Math.max(u.t, v.t) > c.H * 0.7; // שמשה — בלי פס
      if (!ws) for (const s of [1, -1]) b.q([s * 0.1, u.t + 0.012, u.z], [s * 0.24, u.t + 0.012, u.z], [s * 0.24, v.t + 0.012, v.z], [s * 0.1, v.t + 0.012, v.z], [0, 1, 0], w);
    }
  }
  if (feat.includes('taxiSign') && cab.length) {
    const z = (cab[0].z + cab[cab.length - 1].z) / 2 - 0.1, y = at(z, 't'), k = col('#ffcf2a'), A = decalUV('sign', 0, 0), D = decalUV('sign', 1, 1), cell = [...decal(A[0], A[1]), ...decal(D[0], D[1])];
    b.box(0, y, z, 0.5, 0.05, 0.2, DARK, 'fblrt'); b.box(0, y + 0.05, z, 0.42, 0.14, 0.16, k, 'fblrt');
    if (hi) for (const e of [-1, 1]) b.q([-e * 0.18, y + 0.065, z + e * 0.082], [e * 0.18, y + 0.065, z + e * 0.082], [e * 0.18, y + 0.175, z + e * 0.082], [-e * 0.18, y + 0.175, z + e * 0.082], [0, 0, e], white, cell);
  }
  // תחתית הגוף בכל קצה (‎±z), ליד המרכז: באוטובוסים ובמשאיות הפגוש גבוה מהסף, ופס תחתון שם היה צף באוויר
  const low = (e) => { const P = G.shell.attributes.position; let y = 9; for (let i = 0; i < P.count; i++) if (P.getZ(i) * e > L2 - 0.12 && Math.abs(P.getX(i)) < c.W * 0.4) y = Math.min(y, P.getY(i)); return y; };
  if (!hi) for (const e of [-1, 1]) {
    const Q = (x, y0, y1, dz, k, pl) => b.q([-x * e, y0, e * (L2 + dz)], [x * e, y0, e * (L2 + dz)], [x * e, y1, e * (L2 + dz)], [-x * e, y1, e * (L2 + dz)], [0, 0, e], k, pl ? plateCellUV : null, PL, pl ? [PF, PF, PF, PF] : null);
    const yp = sill + 0.1; Q(0.27, yp, yp + 0.12, 0.016, white, true); if (!HEAVY.has(type) || low(e) < sill - 0.07) Q(c.W * 0.33, sill - 0.09, sill + 0.03, 0.004, DARK);
    if (e < 0) Q(c.W * 0.2, yp + 0.15, Math.min(yp + 0.27, at(-L2, 't') + 0.08), 0.004, DARK);
  }
  if (cab.length > 1) {
    const z0 = cab[0].z, z1 = cab[cab.length - 1].z, zm = z0 + (z1 - z0) * 0.46;
    for (const s of [1, -1]) {
      const strip = (z, w, y0, y1, k) => { const x = s * (at(z, 'x0') + 0.007); b.q([x, y0, z - w], [x, y0, z + w], [x, y1, z + w], [x, y1, z - w], [s, 0, 0], k); };
      for (const z of [z0 + 0.12, zm]) strip(z, 0.008, sill + 0.05, at(z, 'be') - 0.02, DARK);
      strip(zm - 0.17, 0.09, at(zm, 'be') - 0.14, at(zm, 'be') - 0.105, g3(0.1));
    }
  }
}
function model(b, type, near = HI.has(type)) {
  const hi = near,  c = CARS[type], info = mkInfo(type), G = buildCar(info, hi ? 1 : true), g = b.g, L2 = c.L / 2, turbo = type.startsWith('turbo');
  const put = (geo, par, tint, at) => {
    const A = geo.attributes, P = A.position, N = A.normal, I = geo.index, n = I ? I.count : P.count;
    while (g.count + n > g.cap) g.grow();
    const f = [0, 0], p = [0, 0, 0], nr = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      const i = I ? I.getX(k) : k, q = tint(A, i, P, N);
      p[0] = P.getX(i); p[1] = P.getY(i); p[2] = P.getZ(i); nr[0] = N.getX(i); nr[1] = N.getY(i); nr[2] = N.getZ(i);
      if (at) { if (at.flip) { p[0] = -p[0]; p[2] = -p[2]; nr[0] = -nr[0]; nr[2] = -nr[2]; } p[0] += at.x; p[1] += at.y; p[2] += at.z; }
      if (q.out) p[2] += q.out;
      const m = q.par || par; f[0] = q.uv && q.pl ? PLF : 0; if (q.uv) { b._w(); b.uv.push(q.uv); } g._pv(p, f, nr[0], nr[1], nr[2], q[0], q[1], q[2], m[0], m[1], m[2], m[3]);
    }
    b._w();
  };
  const q = [0, 0, 0];
  // (r9-import-heavy) 'full' — מה שעומדים מולו במגרש היבוא: המטר הקדמי של הדגם שנוהגים בו (גוף, גריל, מגבים, פגוש, מסגרות, פנסים, מראות), והשאר מרמה 1
  const G0 = near === 'full' ? buildCar(info, 0) : null, CUT = -L2 + 1;
  const only = (geo, fn) => { const A = geo.attributes, P = A.position, I = geo.index, n = I ? I.count : P.count, keep = []; for (let k = 0; k < n; k += 3) { const v = [0, 1, 2].map((j) => (I ? I.getX(k + j) : k + j)); if (fn((P.getZ(v[0]) + P.getZ(v[1]) + P.getZ(v[2])) / 3, Math.abs(P.getX(v[0]) + P.getX(v[1]) + P.getX(v[2])) / 3, A, v[0])) keep.push(...v); } return { attributes: A, index: { count: keep.length, getX: (k) => keep[k] } }; };
  const skin = (A, i) => { const a = A.aAO ? A.aAO.getX(i) : 1, w = A.aPaint.getW(i) > 0.5; q[0] = (w ? 1 : A.aPaint.getX(i)) * a; q[1] = (w ? 1 : A.aPaint.getY(i)) * a; q[2] = (w ? 1 : A.aPaint.getZ(i)) * a; q.par = w ? PAINT : PL; return q; };
  if (G0) { put(only(G.shell, (z) => z > CUT), PAINT, skin); put(only(G0.shell, (z) => z <= CUT + 0.04), PAINT, skin); } else put(G.shell, PAINT, skin);
  if (G.glass) put(G0 && G0.glass ? G0.glass : G.glass, GLASS, () => { q[0] = GL[0]; q[1] = GL[1]; q[2] = GL[2]; q.par = GLASS; return q; });
  const white = [1, 1, 1];
  if (G0 && G0.detail) put(only(G0.detail, (z, x, A, v) => Math.round(A.aGrp.getX(v)) % 100 === 0 && (z < CUT || (z < CUT + 1.6 && x > c.W / 2 - 0.12))), PL, (B, i) => { q[0] = B.color.getX(i); q[1] = B.color.getY(i); q[2] = B.color.getZ(i); q.par = PL; return q; });
  const LT = G0 && G0.lights ? G0.lights : G.lights;
  if (LT) put(LT, PL, (A, i, P, N) => {
    const k = Math.round(A.aGrp.getX(i)), pl = k === LG.plateF || k === LG.plateR, U = A.uv && (hi ? pl || k === 10 : k === 10 && (turbo || HEAVY.has(type))) ? A.uv : null; // הכבדים וצי טורבו: הכיתובים כבר ברמה הזאת
    q.pl = pl; q.uv = U ? (pl ? plateUV(U.getX(i), U.getY(i)) : (type === 'turbo_citybus' ? busDecal : decal)(U.getX(i), U.getY(i))) : pl ? plateUV(0.5, 0.04) : lampOf(A, i, k); // בלי כיתוב: צבע הלוחית מהאטלס, כדי שברכב יבוא היא תהיה ריקה
    const t = q.uv ? white : k === 10 ? (turbo ? DARK : g3(0.6)) : null;
    q.out = U && type === 'turbo_citybus' && U.getX(i) > 0.6875 && N.getZ(i) > 0.5 ? 0.1 : 0; // שלט הגב: מלבן אחד על דופן מעוגלת — מורחק ממנה
    q[0] = t ? t[0] : A.color.getX(i); q[1] = t ? t[1] : A.color.getY(i); q[2] = t ? t[2] : A.color.getZ(i); q.par = PL; return q;
  });
  q.uv = null; q.pl = false; q.out = 0;
  const W = buildWheel(info.r, info.tw, info.ds.rim || 'alloy', hi ? 1 : true, info);
  for (const w of G.wheels) put(W, PL, (A, i) => { q[0] = A.color.getX(i); q[1] = A.color.getY(i); q[2] = A.color.getZ(i); q.par = PL; return q; }, { x: w.x, y: w.y, z: w.z, flip: w.left });
  trim(b, type, info, G, hi);
  b.q([-c.W / 2 - 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, L2 - 0.1], [-c.W / 2 - 0.02, 0.025, L2 - 0.1], [0, 1, 0], g3(0.012)); // צל מגע
}
// רכב תצוגה מאחורי חלון ראווה (מגה־מוטורס): אותו דגם, אבל הצבע והאור אפויים (K.INDOOR) — מואר אותו דבר ביום ובלילה
export const showPart = (type, hex, near, P) => { let b = null, i = 0; return [P((g) => {
  const s0 = g.count, c = col(hex); b = new Fb(g); if (near) model(b, type, HI.has(type)); else car(b, type, false); b._w();
  for (let v = s0; v < g.count; v++) {
    const k = g.q[v * 4], ny = g.n[v * 3 + 1], l = 0.6 + 0.42 * Math.max(0, ny) - 0.25 * Math.max(0, -ny), sp = k === K.PLAIN ? 0 : k === K.CARGLASS ? 0.05 + 0.16 * Math.max(0, ny) : 0.22 * Math.max(0, ny) ** 6 + 0.03;
    for (let j = 0; j < 3; j++) g.c[v * 3 + j] = g.c[v * 3 + j] * (k === K.CARPAINT ? c[j] : 1) * l + sp;
    g.q[v * 4] = K.INDOOR;
  }
}, () => b.uv[i++])]; };
// רכבי התצוגה של מגה־מוטורס (landmarks.js: vitrine): [דגם, צבע]
export const SHOW = [['sport', '#C8312B'], ['luxury', '#23272C'], ['suv', '#F1F1EE'], ['ev', '#2F7FD1'], ['crossover', '#AEB4BA'], ['hatch', '#E0A020']];
// הגאומטריה הגולמית של הדגמים הקרובים (סוג → {count, p, n, c, q}) — לחצר של המוסך (growth/yard.js); מתמלאת מה-Worker (kinds_job.js) או כשצריך
export const RAW = new Map();
export const CAR_TYPES = Object.keys(CARS);
// near: true — מקרוב (לרכבי היוקרה רמה 1, לשאר רמה 2) · 'hi' — צמוד: רמה 1 של הדגם האמיתי, עם לוחית וכיתובים · 'wheels' · false — רחוק
export const carPart = (type, near, P) => { let b = null, i = 0; return [P((g) => { b = new Fb(g); if (near === true || near === 'hi' || near === 'full') model(b, type, near === 'full' ? near : near === 'hi' || HI.has(type)); else car(b, type, false, near === 'wheels'); b._w(); }, () => b.uv[i++])]; };
// רכבי התצוגה שבאולם של סוכנות הרכב (shared/dealer.js: חלון הראווה והבמה), ארבע תצוגות. מה שכבר ברשימה של מגה־מוטורס — אותו דגם
export const SHOW_DEALER = [...new Map([0, 1, 2, 3].flatMap((n) => lineup(n)).filter((s) => s.zone === 'window' || s.zone === 'hero').map((s) => [s.type + s.color, [s.type, s.color]])).values()].filter(([t, c]) => !SHOW.some((q) => q[0] === t && q[1] === c));

// (r8-bikes) האופניים שבמתקן: אותה גאומטריה שרוכבים עליה (vehicles/mesh_moto.js), בלי הרוכב. level 0 — הדגם המלא, 1 — הקל. קדימה = ‎+x (כמו המתקן)
export const BIKE_COLORS = ['#1f9aa6', '#C8312B', '#15181C', '#F5B700', '#F1F1EE', '#2F7FD1', '#1F8A70', '#E06A1A'];
export const bikePart = (level, P) => { let b = null, i = 0; return [P((g) => {
  b = new Fb(g);
  const info = mkInfo('bicycle'), G = buildMoto(info, level), W = buildWheel(info.r, info.tw, info.ds.rim, level, info), f = [0, 0], p = [0, 0, 0];
  const put = (geo, paint, dy = 0, dz = 0) => {
    const A = geo.attributes, V = A.position, N = A.normal, I = geo.index, n = I ? I.count : V.count, C = A.color, Q = A.aPaint;
    while (g.count + n > g.cap) g.grow();
    for (let k = 0; k < n; k += 3) {
      if (paint && A.aDoor.getX(I ? I.getX(k) : k) === 3) continue; // הרוכב
      for (let j = k; j < k + 3; j++) {
        const v = I ? I.getX(j) : j, w = paint && Q.getW(v) > 0.5, a = paint ? A.aAO.getX(v) : 1, m = w ? PAINT : PL;
        p[0] = -(V.getZ(v) + dz); p[1] = V.getY(v) + dy; p[2] = V.getX(v);
        const r = w ? 1 : paint ? Q.getX(v) : C.getX(v), gg = w ? 1 : paint ? Q.getY(v) : C.getY(v), bb = w ? 1 : paint ? Q.getZ(v) : C.getZ(v);
        g._pv(p, f, -N.getZ(v), N.getY(v), N.getX(v), r * a, gg * a, bb * a, m[0], m[1], m[2], m[3]);
      }
    }
    b._w();
  };
  put(G.shell, true); put(G.detail, false); put(G.lights, false);
  for (const w of G.wheels) put(W, false, w.y, w.z);
}, () => b.uv[i++])]; };

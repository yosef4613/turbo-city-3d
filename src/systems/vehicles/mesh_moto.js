// כלי רכב — דו־גלגליים וטרקטורון (r3-car-types; W17 של המשחק הישן — 074zd_w17_kit.js: W17K.TYPES / dims / lamps, רוכב עם קסדה).
// סבב 4 (r4-moto): הצורות נבנו מחדש מגופים מעוגלים (GeoBuilder.sweep / cbox) במקום קופסאות וביצים — מיכל מפוסל, מנוע עם צלעות
// קירור וצינורות פליטה, מזלג הפוך, קפיץ, כנפיים מעוקלות, פיירינג עם מגן רוח; והרוכב בתנוחה טבעית (מרפק וברך לפי אורך איבר אמיתי).
// אותו מבנה כמו buildCar (mesh_car.js): shell (צבע + הרוכב ב-aDoor = 3, מוסתר כשאין נהג או כשיוסף רוכב), glass (מגן רוח),
// detail (שלדה, מנוע, מושב, כרום), lights (פנסים, איתותים, לוחית — אותן קבוצות אור, נדלקים בלילה) ו-glow. הגלגלים — mesh_wheel.js
// (InstancedMesh של index.js; באופנוע 2 על הציר, בטרקטורון 4). הצירים המקומיים: x ימינה, y למעלה, z אחורה (החרטום ב-‎-L/2).
// סגנונות (ds.bk): bicycle — אופניים · naked — אופנוע · tourer — אופנוע משטרה עם פיירינג, מגן רוח וארגזים · scooter — קטנוע (גם השליח, topBox) · atv.
// רמות פירוט: 0 — מלא · 1 — קרוב (פחות קטעים, בלי פרטים קטנים) · 2 — רחוק (גושים בלבד, בלי רוכב).
import * as THREE from 'three';
import { GeoBuilder, lin, LG, LIGHT_COLORS } from './geo.js';
import { tuneMoto } from './mesh_tune.js';
import { tuk, tukWheels } from './looks_a_tuk.js'; // טוק־טוק

const paint = { c: [1, 1, 1], m: 1 };
const paintLo = { c: [1, 1, 1], m: 1, ao: 0.5 }; // צבע מוצל (חלק תחתון) — הסתרה אפויה
const fx = (c, mr) => ({ c: lin(c), m: 0, mr: mr || [0, 0.6] });
const dim = (a, k) => ({ ...a, c: [a.c[0] * k, a.c[1] * k, a.c[2] * k] });
const M = {
  black: fx('#17181a', [0, 0.5]), gloss: fx('#0e0f11', [0.05, 0.15]), chrome: fx('#dfe4e8', [1, 0.1]),
  alu: fx('#bcc2c8', [0.9, 0.3]), engine: fx('#4a4e54', [0.65, 0.42]), engineD: fx('#1d1f22', [0.5, 0.5]), seat: fx('#232427', [0, 0.72]), seatD: fx('#121314', [0, 0.8]),
  rubber: fx('#1c1d1f', [0, 0.84]), steel: fx('#9aa2a8', [0.8, 0.4]), housing: fx('#1d2126', [0.85, 0.24]), gold: fx('#b8862f', [0.95, 0.28]),
  frame: fx('#33363b', [0.6, 0.38]), pipe: fx('#c2bdb4', [1, 0.2]), can: fx('#8d9298', [0.95, 0.3]), spring: fx('#c9202a', [0.2, 0.35]), void: fx('#050506', [0, 0.8]),
};
const L_HEAD = { c: lin('#e9eef2'), mr: [0.3, 0.1], g: LG.head };
const L_TAIL = { c: lin('#c0161e'), mr: [0.02, 0.25], g: LG.tail };
const amber = (sx) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
const PLATE_R = { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR };
const SX = [-1, 1], BLUE = fx('#1f4fa8');

const _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// גליל בין שתי נקודות (צינור ישר, עם מכסים)
const TREF = [[1, 0, 0], [0, 1, 0]];
function tube(B, p0, p1, r, a, seg = 8, r1 = r) {
  const dx = Math.abs(p1[0] - p0[0]), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  if (l < 1e-4) return;
  B.sweep([p0, p1], [r, r1], a, { seg, cap0: 'flat', cap1: 'flat', ref: TREF[dx > l * 0.8 ? 1 : 0] });
}
function ell(B, c, rx, ry, rz, a, su = 12, sv = 8, rotX = 0, part = null) {
  _m.compose(_a.set(c[0], c[1], c[2]), _q.setFromEuler(new THREE.Euler(rotX, 0, 0)), _s.set(rx, ry, rz));
  B.addGeom(part ? new THREE.SphereGeometry(1, su, sv, part[0], part[1], part[2], part[3]) : new THREE.SphereGeometry(1, su, sv), _m, a);
}
// דיסקה שפונה ל-n (פנס עגול)
function disc(B, c, n, r, a, seg = 14) {
  const g = new THREE.CircleGeometry(r, seg);
  _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[0], n[1], n[2]).normalize());
  B.addGeom(g, _m.compose(_a.set(c[0], c[1], c[2]), _q, _s.set(1, 1, 1)), a);
}
// משטח רשת (u × v) עם נורמלים חלקים, פונה לכיוון want; two — גם הצד השני (חומר two)
function sheet(B, f, nu, nv, a, want, two = null, uv = false) {
  const G = [];
  for (let i = 0; i <= nu; i++) { const w = []; for (let j = 0; j <= nv; j++) w.push(f(i / nu, j / nv)); G.push(w); }
  let sgn = 0;
  const V = G.map((w, i) => w.map((p, j) => {
    const a0 = G[Math.max(0, i - 1)][j], a1 = G[Math.min(nu, i + 1)][j], b0 = G[i][Math.max(0, j - 1)], b1 = G[i][Math.min(nv, j + 1)];
    const ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = b1[0] - b0[0], vy = b1[1] - b0[1], vz = b1[2] - b0[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1;
    sgn += (n[0] * want[0] + n[1] * want[1] + n[2] * want[2]) / l;
    return [p, [n[0] / l, n[1] / l, n[2] / l], i / nu, j / nv];
  }));
  const s = sgn < 0 ? -1 : 1;
  const put = (q, k, m) => B.vert(q[0][0], q[0][1], q[0][2], q[1][0] * k, q[1][1] * k, q[1][2] * k, m, uv ? q[2] : 0, uv ? q[3] : 0);
  for (const [k, m] of two ? [[s, a], [-s, two]] : [[s, a]]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]];
    for (const t of k > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(q[t], k, m);
  }
}
// כנף מעוקלת סביב גלגל: חתך קמור (רוחב w, crown — קימור), מזווית a0 עד a1 (0 — קדימה, π/2 — למעלה), תחתית כהה. dx — הזזה לצד
function fender(B, cz, cy, R, a0, a1, w, a, o = {}) {
  const seg = o.seg || 10, crown = o.crown != null ? o.crown : 0.028, x = o.x || 0, lift = o.lift || 0, nx = o.nx || 4;
  const f = (d) => (u, v) => {
    const t = lerp(a0, a1, u), s = v * 2 - 1, taper = o.taper ? 1 - o.taper * Math.abs(u * 2 - 1) ** 3 : 1;
    const rr = R - d - crown * s * s * (1 + 0.6 * s * s) + lift * Math.abs(u * 2 - 1) ** 2;
    return [x + (s * w * taper) / 2 * (1 - (d ? 0.01 : 0)), cy + Math.sin(t) * rr, cz - Math.cos(t) * rr];
  };
  sheet(B, f(0), seg, nx, a, [0, Math.sin((a0 + a1) / 2), -Math.cos((a0 + a1) / 2)]);
  sheet(B, f(0.004), Math.max(3, seg >> 1), 1, o.under || M.void, [0, -Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]);
}
// לוח דק ממצולע קמור (נקודות [x, y, z]) — פונה ל-want, עם שפה בעובי th פנימה; back — גם גב
function panel(B, pts, want, th, a, back = null) {
  const wl = Math.hypot(want[0], want[1], want[2]) || 1, d = want.map((q) => (-q / wl) * th);
  const face = (P, w, m) => { for (let i = 1; i < P.length - 1; i++) triH(B, P[0], P[i], P[i + 1], m, w); };
  face(pts, want, a);
  const c = [0, 1, 2].map((q) => pts.reduce((s, p) => s + p[q], 0) / pts.length);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], p2 = p.map((v, k) => v + d[k]), q2 = q.map((v, k) => v + d[k]);
    const out = [(p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1], (p[2] + q[2]) / 2 - c[2]];
    triH(B, p, q, q2, a, out); triH(B, p, q2, p2, a, out);
  }
  if (back) face(pts.map((p) => p.map((v, k) => v + d[k])), want.map((q) => -q), back);
}
function triH(B, p0, p1, p2, a, w) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const s = (ay * bz - az * by) * w[0] + (az * bx - ax * bz) * w[1] + (ax * by - ay * bx) * w[2];
  if (s >= 0) B.tri(p0, p1, p2, a); else B.tri(p0, p2, p1, a);
}
const quad = (B, p0, p1, p2, p3, a, uv) => {
  // ריבוע עם UV (ללוחית)
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const P = [p0, p1, p2, p0, p2, p3], U = uv ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : null;
  for (let i = 0; i < 6; i++) B.vert(P[i][0], P[i][1], P[i][2], nx, ny, nz, a, U ? U[i][0] : 0, U ? U[i][1] : 0);
};
// קפיץ (בולם זעזועים): ליבה, ועליה טבעות צבעוניות
function shock(B, p0, p1, r, a, lod, n = 7) {
  tube(B, p0, p1, r * 0.45, M.chrome, lod ? 5 : 8);
  if (lod) { tube(B, mix3(p0, p1, 0.2), mix3(p0, p1, 0.85), r, a, 6); return; }
  for (let k = 0; k < n; k++) { const t = 0.16 + (0.7 * k) / n; tube(B, mix3(p0, p1, t), mix3(p0, p1, t + 0.055), r, a, 8); }
  tube(B, mix3(p0, p1, 0.86), p1, r * 1.05, M.black, 8);
}
// לוחית אחורית על לוח שחור
function plate(B, py, pz) {
  B.detail.cbox(0, py, pz - 0.008, 0.2, 0.15, 0.012, 0.004, M.black);
  quad(B.lights, [-0.09, py - 0.065, pz], [0.09, py - 0.065, pz], [0.09, py + 0.065, pz], [-0.09, py + 0.065, pz], PLATE_R, true); // הפנים לאחור (קודם פנתה קדימה, ונשאר לוח שחור)
}
// ידית כידון: גומי, קצה, ידית בלם; ומראה על זרוע
function grip(B, sx, x, y, z, lod, r = 0.0175) {
  tube(B.detail, [sx * (x - 0.115), y, z], [sx * x, y, z], r, M.rubber, lod ? 6 : 10);
  if (lod) return;
  tube(B.detail, [sx * x, y, z], [sx * (x + 0.014), y, z], r * 1.1, M.alu, 8);
  B.detail.cbox(sx * (x - 0.14), y, z, 0.045, 0.045, 0.05, 0.01, M.black);
  B.detail.sweep([[sx * (x - 0.14), y, z - 0.03], [sx * (x - 0.09), y - 0.002, z - 0.062], [sx * (x - 0.005), y - 0.006, z - 0.055]], [0.007, 0.006, 0.005], M.alu, { seg: 5, cap1: true, ref: [0, 1, 0] });
}
function mirror(B, p0, p1, lod) {
  if (lod === 2) return;
  if (!lod) tube(B.detail, p0, p1, 0.006, M.gloss, 5);
  B.detail.sweep([[p1[0], p1[1], p1[2] - 0.018], [p1[0], p1[1], p1[2] + 0.004]], [[0.045, 0.028, 2.6], [0.062, 0.038, 2.8]], M.gloss, { seg: lod ? 6 : 10, cap0: true, capK: 0.6 });
  const c = M.chrome, n = lod ? 6 : 10;
  for (let k = 0; k < n; k++) { // הזכוכית: אליפסה שפונה לרוכב
    const t0 = (k / n) * 6.2832, t1 = ((k + 1) / n) * 6.2832, z = p1[2] + 0.0045;
    B.detail.tri([p1[0], p1[1], z], [p1[0] + Math.cos(t0) * 0.06, p1[1] + Math.sin(t0) * 0.036, z], [p1[0] + Math.cos(t1) * 0.06, p1[1] + Math.sin(t1) * 0.036, z], c);
  }
}

// ---------- הרוכב (גבר עם קסדה; בגוף, aDoor = 3) ----------
// מפרק אמצעי (מרפק/ברך) לפי אורכי האיברים: a — ההתחלה, b — הסוף, l1/l2 — האורכים, pole — לאן הוא מתכופף
function joint(a, b, l1, l2, pole) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1e-6;
  const D = Math.min(L, (l1 + l2) * 0.985), u = d.map((q) => q / L);
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const k = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const v = pole.map((q, i) => q - u[i] * k), vl = Math.hypot(v[0], v[1], v[2]) || 1;
  const f = L / D; // יעד רחוק מדי — האיבר נמתח מעט, במקום להתנתק
  return [0, 1, 2].map((i) => a[i] + u[i] * x * f + (v[i] / vl) * h);
}
// o: hip [y,z] (מרכז הישבן על המושב), hand [x,y,z], foot [x,y,z] (כף הרגל), lean — הטיית הגו קדימה (רדיאנים), knee — כיוון הברך החוצה,
// col: { jacket, pants, helmet, trim — פס בז'קט ובקסדה, shoe }, open — קסדת אופניים פתוחה (רואים פנים)
function rider(B, o, lod) {
  const R = (c, k = 1, mr) => ({ c: lin(c).map((q) => q * k), m: 0, mr: mr || [0, 0.7], g: 3 });
  const J = o.col.jacket, jacket = R(J), jackD = R(J, 0.55), trim = R(o.col.trim || '#d8dade'), pants = R(o.col.pants), pantD = R(o.col.pants, 0.6);
  const helmet = R(o.col.helmet), visor = R('#465361'), glove = R('#2a2b2e'), boot = R(o.col.shoe || '#26272a'), sole = R('#0e0f10'), skin = R('#d9a47c');
  const n1 = lod ? 5 : 9, n2 = lod ? 7 : 12;
  const [hy, hz] = o.hip, lean = o.lean, S = Math.sin(lean), C = Math.cos(lean);
  // עמוד השדרה: מהאגן, גב תחתון מעט קמור לאחור, חזה וכתפיים (t — לאורך הגו, b — לאחור)
  const sp = (t, b = 0) => [0, hy + 0.06 + t * C + b * S, hz + 0.01 - t * S + b * C];
  const neck = sp(0.53, 0.0);
  // אגן ומכנסיים, ואז הז'קט: מותן, גב, חזה, כתפיים, צווארון
  B.sweep([sp(-0.055, 0.0), sp(0.0, 0.01), sp(0.1, 0.015)], [[0.135, 0.12, 2.4], [0.175, 0.14, 2.4], [0.16, 0.115, 2.3]], pants, { seg: n2, cap0: true, capK: 0.4 });
  B.sweep([sp(0.05, 0.012), sp(0.12, 0.02), sp(0.24, 0.028), sp(0.36, 0.02), sp(0.44, 0.01), sp(0.487, 0.002), sp(0.545, -0.008)],
    [[0.172, 0.13, 2.5], [0.162, 0.12, 2.5], [0.176, 0.128, 2.6], [0.196, 0.13, 2.6], [0.19, 0.118, 2.5], [0.14, 0.095, 2.2], [0.066, 0.066, 2]],
    [jackD, jacket, jacket, jacket, jacket, jacket, jackD], { seg: n2, cap0: 'flat', cap1: 'flat' });
  // פס בהיר על הגב והחזה (מחזיר אור)
  if (!lod) B.sweep([sp(0.285, 0.026), sp(0.32, 0.024)], [[0.186, 0.133, 2.6], [0.193, 0.135, 2.6]], trim, { seg: n2 });
  // ראש: מעט קדימה מהצוואר, מסתכל קדימה
  const hd = [0, neck[1] + 0.155, neck[2] - 0.055 - 0.05 * S];
  tube(B, sp(0.5), [0, hd[1] - 0.06, hd[2] + 0.01], 0.055, skin, 8);
  if (o.open) {
    // קסדת אופניים: פנים, זקן קצר, וקסדה עם פתחי אוורור
    ell(B, [0, hd[1] - 0.02, hd[2]], 0.082, 0.115, 0.1, skin, n1, lod ? 6 : 8);
    ell(B, [0, hd[1] - 0.074, hd[2] - 0.016], 0.07, 0.056, 0.084, R('#7d5a40'), n1, 6);
    if (!lod) { ell(B, [0, hd[1] - 0.022, hd[2] - 0.1], 0.014, 0.022, 0.018, skin, 6, 4); for (const s of SX) ell(B, [s * 0.032, hd[1] + 0.004, hd[2] - 0.09], 0.012, 0.008, 0.01, visor, 5, 4); }
    if (o.cap) { // בלי קסדה (טוק־טוק): שיער וכיפה
      ell(B, [0, hd[1] + 0.012, hd[2] + 0.014], 0.09, 0.092, 0.1, R('#3a2a1c'), n2, lod ? 4 : 6, 0.45, [0, Math.PI * 2, 0, Math.PI * 0.5]);
      ell(B, [0, hd[1] + 0.05, hd[2] + 0.022], 0.081, 0.064, 0.086, helmet, n2, lod ? 3 : 5, 0.3, [0, Math.PI * 2, 0, Math.PI * 0.5]);
    } else {
    ell(B, [0, hd[1] + 0.018, hd[2] + 0.012], 0.112, 0.108, 0.145, helmet, n2, lod ? 5 : 8, -0.12, [0, Math.PI * 2, 0, Math.PI * 0.5]);
    ell(B, [0, hd[1] + 0.018, hd[2] + 0.012], 0.108, 0.02, 0.141, visor, n2, 4, -0.12, [0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]);
    if (!lod) for (const x of [-0.055, 0, 0.055]) B.sweep([[x, hd[1] + 0.09 - Math.abs(x) * 0.35, hd[2] - 0.085], [x, hd[1] + 0.128 - Math.abs(x) * 0.3, hd[2] - 0.01], [x, hd[1] + 0.112 - Math.abs(x) * 0.35, hd[2] + 0.085]], [[0.008, 0.004], [0.012, 0.006], [0.008, 0.004]], visor, { seg: 5, cap0: true, cap1: true });
    }
  } else {
    // קסדה מלאה: כיפה, סנטר בולט, משקף כהה עוטף ופס צבע
    ell(B, [0, hd[1] + 0.012, hd[2] + 0.008], 0.126, 0.137, 0.15, helmet, n2, lod ? 7 : 11);
    B.sweep([[0, hd[1] - 0.058, hd[2] + 0.07], [0, hd[1] - 0.068, hd[2] - 0.02], [0, hd[1] - 0.07, hd[2] - 0.09], [0, hd[1] - 0.068, hd[2] - 0.122]], [[0.1, 0.055, 2.4], [0.115, 0.062, 2.6], [0.102, 0.05, 2.5], [0.072, 0.036, 2.4]], [helmet, helmet, helmet, R(o.col.helmet, 0.75)], { seg: n1, cap0: true, cap1: true, capK: 0.3 });
    // המשקף: חלק מכדור מעט גדול יותר, מצח עד סנטר, ‎±75°
    ell(B, [0, hd[1] + 0.012, hd[2] + 0.006], 0.1275, 0.139, 0.153, visor, lod ? 6 : 10, lod ? 2 : 4, 0, [Math.PI * 1.5 - 1.3, 2.6, 1.08, 0.72]);
    if (!lod) for (const x of [-0.034, 0.034]) B.sweep([0.55, 1.0, 1.5, 2.1, 2.7].map((t) => [x, hd[1] + 0.012 + Math.sin(t) * 0.1355, hd[2] + 0.008 - Math.cos(t) * 0.1485]), [[0.009, 0.002], [0.012, 0.002], [0.013, 0.002], [0.012, 0.002], [0.008, 0.002]], R(o.col.trim || '#d8dade'), { seg: 4 });
  }
  for (const sx of SX) {
    // זרוע: כתף → מרפק (למטה והחוצה) → פרק היד על הכידון; כפפה שאוחזת
    const s0 = sp(0.425, 0.01); s0[0] = sx * 0.17;
    const hnd = [sx * o.hand[0], o.hand[1] + 0.018, o.hand[2] + 0.012], wr = [hnd[0] - sx * 0.004, hnd[1] + 0.018, hnd[2] + 0.06];
    const el = joint(s0, wr, 0.29, 0.255, [sx * 0.75, -1, 0.35]);
    if (lod) B.sweep([s0, mix3(s0, el, 0.9), mix3(el, wr, 0.15), wr], [0.062, 0.049, 0.047, 0.036], jacket, { seg: n1, cap0: true, ref: [0, 0.3, 1] });
    else B.sweep([s0, mix3(s0, el, 0.45), mix3(s0, el, 0.88), mix3(el, wr, 0.12), mix3(el, wr, 0.45), wr], [0.062, 0.056, 0.047, 0.047, 0.045, 0.035], [jacket, jacket, jacket, jackD, jacket, jackD], { seg: n1, cap0: true, ref: [0, 0.3, 1] });
    B.sweep([[wr[0], wr[1], wr[2] + 0.012], hnd, [hnd[0], hnd[1] - 0.022, hnd[2] - 0.04]], [[0.034, 0.03, 2.4], [0.047, 0.032, 2.8], [0.045, 0.022, 2.8]], glove, { seg: lod ? 6 : 8, cap0: true, cap1: true, capK: 0.7 });
    // רגל: ירך → ברך (קדימה ולמעלה, מעט החוצה) → קרסול; נעל עם סוליה
    const fo = sx < 0 && o.footL ? o.footL : o.foot, ft = [sx * fo[0], fo[1], fo[2]], an = [ft[0], ft[1] + 0.105, ft[2] + 0.055];
    const hp = sp(-0.005, 0.0); hp[0] = sx * 0.095;
    const kn = joint(hp, an, 0.42, 0.41, [sx * (o.knee || 0.25), 0.7, -1]);
    if (lod) { // רחוק מעט: פחות טבעות, ונעל אחת
      B.sweep([hp, mix3(hp, kn, 0.9), mix3(kn, an, 0.12), an], [0.09, 0.066, 0.062, 0.046], pants, { seg: n1, ref: [1, 0, 0] });
      B.box(ft[0], ft[1] + 0.04, ft[2] - 0.02, 0.09, 0.085, 0.25, boot);
      continue;
    }
    B.sweep([hp, mix3(hp, kn, 0.4), mix3(hp, kn, 0.9), mix3(kn, an, 0.12), mix3(kn, an, 0.42), an], [0.09, 0.083, 0.064, 0.062, 0.06, 0.045], [pants, pants, pants, pantD, pants, pantD], { seg: n1, cap0: true, ref: [1, 0, 0] });
    B.sweep([[an[0], an[1] + 0.03, an[2] + 0.004], [an[0], an[1] - 0.045, an[2] + 0.006]], [0.052, 0.054], boot, { seg: lod ? 6 : 8 });
    B.sweep([[ft[0], ft[1] + 0.045, ft[2] + 0.085], [ft[0], ft[1] + 0.052, ft[2] + 0.02], [ft[0], ft[1] + 0.034, ft[2] - 0.07], [ft[0], ft[1] + 0.022, ft[2] - 0.13]], [[0.036, 0.04, 2.6], [0.045, 0.048, 2.8], [0.048, 0.034, 2.8], [0.042, 0.022, 2.6]], boot, { seg: lod ? 6 : 8, cap0: true, cap1: true, capK: 0.6 });
    B.cbox(ft[0], ft[1] + 0.002, ft[2] - 0.022, 0.094, 0.022, 0.25, 0.008, sole);
  }
}

// ---------- הבנייה ----------
export function buildMoto(info, level = 0) {
  const lod = level | 0;
  const B = { shell: new GeoBuilder(lod ? 6000 : 14000), glass: new GeoBuilder(300), detail: new GeoBuilder(lod ? 5000 : 14000), lights: new GeoBuilder(900) };
  // ברמות הקלות — קופסאות פשוטות (12 משולשים) במקום משופעות (44)
  if (lod) for (const b of lod === 2 ? [B.shell, B.detail, B.lights] : [B.detail, B.lights]) b.cbox = (x, y, z, sx, sy, sz, r0, a, o = {}) => b.box(x, y, z, sx, sy, sz, a, o.ry || 0, o.rx || 0, o.rz || 0);
  const glows = [];
  const W = info.w, r = info.r, ds = info.ds, bk = ds.bk;
  const zF = info.zF, zR = info.zR;
  const flare = (p, n, size, g, col, omni) => glows.push({ p, n, size, g, col: col || LIGHT_COLORS[g], omni });
  const X = { B, flare, info, W, r, zF, zR, lod, bk, feat: new Set(ds.feat || []), police: info.livery === 'police', courier: info.livery === 'courier' };
  const wheels = [];
  if (bk === 'atv') {
    const wx = W / 2 - info.tw / 2;
    for (const [z, front] of [[zF, true], [zR, false]]) for (const sx of SX) wheels.push({ x: sx * wx, y: r, z, r, front, left: sx < 0 });
  } else if (bk === 'tuk') wheels.push(...tukWheels(info)); else for (const [z, front] of [[zF, true], [zR, false]]) wheels.push({ x: 0, y: r, z, r, front, left: false });
  const seat = bk === 'scooter' ? scooter(X) : bk === 'bicycle' ? bicycle(X) : bk === 'atv' ? atv(X) : bk === 'tuk' ? tuk(X) : bk === 'horse' ? horse(X) : motorcycle(X); // [y, z] — הישבן של הרוכב
  if (info.tune && !lod && bk !== 'horse') tuneMoto(X, seat, { sheet, tube });
  return {
    shell: B.shell.build('paint'), glass: B.glass.build('plain'), detail: B.detail.build('detail'), lights: lightsOf(B.lights),
    glows, wheels, S: null, door: null, flame: null, seat,
  };
}

// ---------- אופנוע (naked) ואופנוע משטרה (tourer) ----------
function motorcycle(X) {
  const { B, flare, info, r, zF, zR, lod, police } = X, D = B.detail, P = B.shell, tour = X.bk === 'tourer';
  const s2 = lod === 2 ? 6 : 8, sg = (a, b, c) => (lod === 2 ? a : lod ? b : c);
  const head = [0, r + 0.62, zF + 0.3]; // צינור ההיגוי
  const bar = [0.36, head[1] + 0.16, head[2] + 0.12];
  const hw = info.tw / 2, fX = hw + 0.036; // המזלג — מחוץ לצמיג
  // --- מזלג הפוך: רגל דקה מבריקה למטה, צינור עבה זהוב למעלה; גשרים, ציר וקליפר ---
  const F = (sx, t) => [sx * fX, lerp(r, head[1] + 0.05, t), lerp(zF, head[2] + 0.01, t)];
  for (const sx of SX) {
    tube(D, F(sx, 0.02), F(sx, 0.44), 0.02, M.chrome, s2);
    tube(D, F(sx, 0.4), F(sx, 1.0), 0.0285, police ? M.housing : M.gold, lod ? s2 : 12);
    if (lod === 2) continue;
    D.cbox(sx * fX, r + 0.005, zF + 0.006, 0.045, 0.1, 0.06, 0.012, M.engineD, { rx: 0.4 });
    if (!lod) {
      D.cbox(sx * (hw * 0.62), r + 0.095, zF + 0.112, 0.05, 0.105, 0.055, 0.012, police ? M.steel : M.spring, { rx: -0.7 });
      tube(D, [sx * (hw * 0.62), r + 0.07, zF + 0.09], F(sx, 0.1), 0.012, M.engineD, 6);
      D.sweep([[sx * (hw * 0.7), r + 0.14, zF + 0.13], [sx * fX, r + 0.3, zF + 0.17], [sx * 0.08, head[1] - 0.04, head[2] - 0.03]], [0.0045, 0.0045, 0.0045], M.black, { seg: 4 }); // צינור הבלם
    }
  }
  tube(D, [-fX - 0.03, r, zF], [fX + 0.03, r, zF], 0.014, M.steel, s2);
  D.cbox(0, head[1] + 0.045, head[2] + 0.008, fX * 2 + 0.075, 0.03, 0.075, 0.01, M.frame, { rx: 0.42 });
  if (lod < 2) D.cbox(0, head[1] - 0.11, head[2] - 0.055, fX * 2 + 0.075, 0.035, 0.07, 0.01, M.frame, { rx: 0.42 });
  // כנף קדמית, צמודה לצמיג
  fender(P, zF, r, r + 0.03, tour ? 0.25 : 0.5, 2.55, info.tw + 0.02, paint, { seg: sg(5, 7, 12), crown: 0.03, nx: lod ? 2 : 4, taper: 0.35 });
  if (!lod) for (const sx of SX) tube(D, [sx * (hw - 0.004), r + 0.2, zF + 0.16], F(sx, 0.34), 0.008, M.black, 5);
  // --- כידון: צינור מכופף, ידיות, מנופי בלם ומראות ---
  if (lod === 2) tube(D, [-bar[0], bar[1] - 0.05, bar[2] - 0.04], [bar[0], bar[1] - 0.05, bar[2] - 0.04], 0.018, M.gloss, 5);
  else {
    const hb = [[-bar[0] + 0.09, bar[1], bar[2]], [-0.17, bar[1] - 0.012, bar[2] - 0.03], [-0.07, bar[1] - 0.07, bar[2] - 0.07], [0.07, bar[1] - 0.07, bar[2] - 0.07], [0.17, bar[1] - 0.012, bar[2] - 0.03], [bar[0] - 0.09, bar[1], bar[2]]];
    D.sweep(hb, hb.map(() => 0.012), M.frame, { seg: lod ? 5 : 8, ref: [0, 1, 0] });
    for (const sx of SX) { grip(B, sx, bar[0], bar[1], bar[2], lod); mirror(B, [sx * 0.22, bar[1] + 0.005, bar[2] - 0.01], [sx * 0.31, bar[1] + 0.21, bar[2] + 0.03], lod); }
  }
  // --- מיכל הדלק: כתפיים רחבות מלפנים, מותניים לברכיים מאחור ---
  const ty = r + 0.6, tz = zF + 0.62;
  const T = [[-0.285, -0.015, 0.075, 0.05, 2.4], [-0.225, 0.012, 0.14, 0.085, 2.7], [-0.11, 0.022, 0.172, 0.108, 2.8], [0.03, 0.006, 0.16, 0.104, 2.6], [0.14, -0.022, 0.112, 0.084, 2.4], [0.25, -0.055, 0.082, 0.052, 2.3]];
  P.sweep(T.map((q) => [0, ty + q[1], tz + q[0]]), T.map((q) => [q[2], q[3], q[4]]), [paintLo, paint, paint, paint, paint, paintLo], { seg: sg(8, 10, tour ? 14 : 18), cap0: true, cap1: true });
  if (lod < 2) for (const sx of SX) panel(P, [[sx * 0.174, ty + 0.05, tz - 0.17], [sx * 0.174, ty + 0.012, tz - 0.17], [sx * 0.1655, ty - 0.012, tz + 0.03], [sx * 0.1655, ty + 0.018, tz + 0.03]], [sx, 0, 0], 0.006, police ? BLUE : fx('#e9e9e6')); // פס גרפי
  if (!lod) { D.cyl(0, ty + 0.133, tz - 0.06, 0.042, 0.038, 0.012, 'y', M.alu, 14); D.cyl(0, ty + 0.14, tz - 0.06, 0.024, 0.022, 0.012, 'y', M.gloss, 10); }
  // --- מושב, חיפוי זנב ---
  const sY = r + 0.5, sZ0 = zF + 0.86, seat = [sY + 0.04, sZ0 + 0.14], tailZ = zR + 0.15;
  const se = [[-0.06, 0.035, 0.07, 0.03], [0.05, 0.004, 0.122, 0.045], [0.2, 0.0, 0.142, 0.045], [0.3, 0.022, 0.135, 0.046], [0.37, 0.062, 0.115, 0.042], [0.54, 0.078, 0.082, 0.032]];
  D.sweep(se.map((q) => [0, sY + q[1], sZ0 + q[0]]), se.map((q) => [q[2], q[3], 3]), [M.seat, M.seat, M.seat, M.seatD, M.seat, M.seat], { seg: sg(6, 8, 14), cap0: true, cap1: true });
  const tl = [[0.18, -0.045, 0.118, 0.035], [0.34, -0.012, 0.13, 0.055], [0.52, 0.03, 0.105, 0.05], [tailZ + 0.08 - sZ0, 0.066, 0.062, 0.027]];
  P.sweep(tl.map((q) => [0, sY + q[1], sZ0 + q[0]]), tl.map((q) => [q[2], q[3], 2.8]), [paintLo, paint, paint, paint], { seg: sg(6, 8, 14), cap0: true, cap1: true, capK: 0.5 });
  // --- שלדה: קורות משני הצדדים מראש ההיגוי אל ציר הזרוע, ומוטות זנב ---
  const piv = [0, r + 0.15, zF + 0.98];
  for (const sx of SX) {
    const fr = [[sx * 0.045, head[1] - 0.04, head[2] + 0.03], [sx * 0.135, r + 0.49, zF + 0.52], [sx * 0.15, r + 0.36, zF + 0.8], [sx * 0.13, piv[1], piv[2]]];
    D.sweep(fr, [[0.028, 0.045, 2.6], [0.022, 0.046, 3], [0.02, 0.042, 3], [0.024, 0.05, 2.6]], [M.frame, M.frame, M.frame, dim(M.frame, 0.6)], { seg: lod ? 6 : 10, cap1: true });
    if (lod < 2) {
      tube(D, [sx * 0.13, r + 0.4, zF + 0.86], [sx * 0.07, sY, zR], 0.013, M.frame, 6);
      tube(D, [sx * 0.12, piv[1] + 0.03, piv[2]], [sx * 0.09, sY - 0.03, zR - 0.1], 0.011, M.frame, 6);
      // כיסוי צד בצבע, מתחת למושב
      panel(P, [[sx * 0.152, r + 0.47, zF + 0.86], [sx * 0.135, r + 0.46, zF + 1.13], [sx * 0.14, r + 0.35, zF + 1.06], [sx * 0.158, r + 0.32, zF + 0.93]], [sx, 0.1, 0], 0.03, paint);
    }
    // זרוע אחורית
    D.sweep([[sx * 0.12, piv[1], piv[2] - 0.02], [sx * 0.128, r + 0.09, (piv[2] + zR) / 2], [sx * 0.125, r, zR + 0.01]], [[0.018, 0.04, 3], [0.016, 0.036, 3], [0.017, 0.03, 3]], M.frame, { seg: lod ? 6 : 8, cap0: true, cap1: true });
    if (!lod) { D.cyl(sx * 0.146, r, zR, 0.022, 0.018, 0.02, 'x', M.steel, 8); D.cyl(sx * 0.158, piv[1], piv[2], 0.03, 0.026, 0.02, 'x', M.steel, 10); }
  }
  if (lod < (tour ? 1 : 2)) shock(D, [0, r + 0.14, zF + 1.1], [0, r + 0.44, zF + 0.98], 0.036, police ? M.steel : M.spring, lod, 6);
  // --- מנוע: בית ארכובה, צילינדר עם צלעות קירור, ראש, מכסי צד, רדיאטור ---
  const ez = zF + 0.76, ey = r;
  D.cbox(0, ey + 0.1, ez, 0.27, 0.23, 0.42, 0.05, M.engine, { bot: dim(M.engine, 0.35) });
  D.cbox(0, ey + 0.345, ez - 0.155, 0.23, 0.27, 0.17, 0.02, dim(M.engine, lod ? 1 : 0.45), { rx: -0.28, bot: M.engineD });
  if (!lod) {
    for (let k = 0; k < 6; k++) { const t = k / 5; D.box(0, ey + 0.262 + 0.125 * t, ez - 0.132 - 0.036 * t, 0.275, 0.0115, 0.215, k % 2 ? M.alu : M.steel, 0, -0.28); }
    D.cbox(0, ey + 0.455, ez - 0.187, 0.255, 0.075, 0.2, 0.02, M.alu, { rx: -0.28 });
    for (const sx of SX) D.cyl(sx * 0.131, ey + 0.462, ez - 0.19, 0.028, 0.024, 0.014, 'x', M.engineD, 8);
  }
  if (lod < 2) {
    // מכסה המצמד (ימין) והאלטרנטור (שמאל): טבעת, פנים וברגים
    for (const [sx, dz, rr] of [[1, 0.06, 0.106], [-1, -0.07, 0.085]]) {
      D.cyl(sx * 0.147, ey + 0.095, ez + dz, sx > 0 ? rr : rr * 0.84, sx > 0 ? rr * 0.84 : rr, 0.036, 'x', M.alu, lod ? 9 : 18);
      if (!lod) {
        D.cyl(sx * 0.167, ey + 0.095, ez + dz, rr * 0.52, rr * 0.52, 0.006, 'x', M.engineD, 14);
        if (!tour) for (let k = 0; k < 6; k++) { const t = (k / 6) * 6.283 + 0.4; D.cyl(sx * 0.164, ey + 0.095 + Math.cos(t) * rr * 0.72, ez + dz + Math.sin(t) * rr * 0.72, 0.0075, 0.0075, 0.012, 'x', M.steel, 5); }
      }
    }
    if (!lod) D.cbox(-0.148, ey + 0.12, ez + 0.12, 0.03, 0.14, 0.13, 0.02, M.engineD); // כיסוי גלגל השיניים
    D.cbox(0, r + 0.32, zF + 0.355, 0.27, 0.27, 0.04, 0.01, M.engineD, { rx: -0.12 });
    if (!lod) for (let k = 0; k < 7; k++) D.box(0, r + 0.215 + k * 0.035, zF + 0.329 + (k - 3) * 0.004, 0.235, 0.012, 0.006, M.steel, 0, -0.12);
  }
  // שרשרת וגלגל שיניים (שמאל)
  if (!lod) {
    D.cyl(-0.1, r, zR, 0.102, 0.102, 0.007, 'x', M.steel, 20);
    for (const dy of [0.1, -0.098]) tube(D, [-0.1, r + dy, zR], [-0.1, r + 0.14 + dy * 0.45, ez + 0.13], 0.0075, M.engineD, 4);
  }
  // --- פליטה: צינורות מהראש, מתחת למנוע, ודוד בצד ימין ---
  if (lod < 2) {
    for (const x of [-0.065, 0.065]) {
      const hp = [[x, r + 0.41, ez - 0.27], [x * 1.05, r + 0.35, ez - 0.335], [x * 1.05, r + 0.18, ez - 0.35], [x, r, ez - 0.285], [x * 0.8, r - 0.075, ez - 0.16], [x * 0.5 + 0.02, r - 0.09, ez + 0.05]];
      D.sweep(hp, hp.map(() => 0.021), [M.pipe, M.pipe, M.pipe, M.pipe, dim(M.pipe, 0.7), dim(M.pipe, 0.5)], { seg: lod ? 5 : 9 });
    }
    D.sweep([[0.03, r - 0.09, ez + 0.03], [0.09, r - 0.08, ez + 0.17], [0.155, r - 0.045, ez + 0.3], [0.175, r + 0.015, ez + 0.42]], [0.032, 0.027, 0.025, 0.027], M.pipe, { seg: lod ? 5 : 9 });
  }
  const ex = [[0.175, r + 0.005, ez + 0.4], [0.182, r + 0.03, ez + 0.45], [0.196, r + 0.13, ez + 0.66], [0.2, r + 0.165, ez + 0.735]];
  D.sweep(ex, [[0.026, 0.03], [0.047, 0.06, 2.6], [0.05, 0.066, 2.6], [0.042, 0.054, 2.6]], [M.engineD, M.can, M.can, M.engineD], { seg: lod ? 6 : 12, cap1: 'flat' });
  if (!lod) { const a = ex[3]; D.cyl(a[0], a[1] + 0.002, a[2] + 0.004, 0.024, 0.024, 0.012, 'z', M.void, 10); D.cbox(0.247, r + 0.085, ez + 0.555, 0.006, 0.075, 0.17, 0.002, M.engineD, { rx: -0.42 }); }
  // רגליות, רגלית צד
  if (lod < 2) for (const sx of SX) { tube(D, [sx * 0.13, r + 0.05, zF + 0.995], [sx * 0.245, r + 0.05, zF + 0.995], 0.013, M.rubber, 6); if (!lod) tube(D, [sx * 0.15, r + 0.12, zF + 0.95], [sx * 0.14, r + 0.045, zF + 1.0], 0.012, M.alu, 6); }
  if (!lod) tube(D, [-0.13, r + 0.02, zF + 0.9], [-0.2, 0.09, zF + 1.1], 0.011, M.black, 6);
  // כנף אחורית צמודה, ומחזיק הלוחית
  fender(D, zR, r, r + 0.028, 1.15, 2.2, info.tw + 0.012, M.black, { seg: lod ? 4 : 8, crown: 0.03, nx: lod ? 1 : 3 });
  const pz = tailZ + 0.16, py = sY - 0.14;
  D.sweep([[0, sY + 0.005, tailZ - 0.1], [0, sY - 0.03, tailZ + 0.06], [0, py + 0.07, pz - 0.014], [0, py - 0.04, pz - 0.012]], [[0.05, 0.02, 3], [0.04, 0.014, 3], [0.06, 0.008, 3], [0.06, 0.006, 3]], M.black, { seg: lod ? 5 : 8 });
  plate(B, py, pz);
  // --- פנסים ---
  const hl = [0, head[1] - 0.04, head[2] - 0.17];
  if (info.ds.fair === 'keel') keelFairing(X, hl, head); else if (tour) fairing(X, hl, head);
  else {
    D.sweep([[0, hl[1] + 0.015, hl[2] + 0.13], [0, hl[1] + 0.008, hl[2] + 0.08], [0, hl[1], hl[2] + 0.02], [0, hl[1], hl[2] - 0.008]], [0.045, 0.082, 0.101, 0.1], M.gloss, { seg: sg(6, 8, 14), cap0: true });
    disc(B.lights, [0, hl[1], hl[2] - 0.012], [0, 0, -1], 0.088, L_HEAD, lod ? 10 : 20);
    if (!lod) { D.cyl(0, hl[1], hl[2] - 0.008, 0.104, 0.098, 0.018, 'z', M.chrome, 20, true); D.cbox(0, hl[1], hl[2] - 0.0135, 0.17, 0.008, 0.004, 0.0015, M.housing); }
    flare([0, hl[1], hl[2] - 0.03], [0, 0, -1], 0.55, LG.head);
    // מגן רוח קצר בצבע, לוח שעונים, וחיפויי רדיאטור — הצללית הרחבה של אופנוע מודרני
    if (lod < 2) {
      sheet(P, (u, v) => { const s = u * 2 - 1; return [s * (0.105 - 0.035 * v), hl[1] + 0.095 + 0.15 * v, hl[2] + 0.1 * v + 0.05 * s * s]; }, lod ? 2 : 6, lod ? 1 : 3, paint, [0, 0.4, -1], M.black);
      if (!lod) { D.cbox(0, hl[1] + 0.185, hl[2] + 0.115, 0.13, 0.07, 0.025, 0.008, M.black, { rx: 0.7 }); D.cbox(0, hl[1] + 0.194, hl[2] + 0.126, 0.105, 0.05, 0.01, 0.003, fx('#1c2a33', [0.2, 0.12]), { rx: 0.7 }); }
      for (const sx of SX) {
        panel(P, [[sx * 0.15, r + 0.63, zF + 0.3], [sx * 0.19, r + 0.6, zF + 0.27], [sx * 0.196, r + 0.45, zF + 0.32], [sx * 0.17, r + 0.36, zF + 0.41], [sx * 0.168, r + 0.5, zF + 0.52], [sx * 0.166, r + 0.62, zF + 0.52]], [sx, 0.12, -0.25], 0.012, paint, M.black);
      }
    }
  }
  for (const sx of SX) {
    if (!tour) { if (lod < 2) tube(D, [sx * 0.09, hl[1] - 0.02, hl[2] + 0.07], [sx * 0.15, hl[1] - 0.02, hl[2] + 0.06], 0.007, M.black, 5); B.lights.cbox(sx * 0.165, hl[1] - 0.02, hl[2] + 0.055, 0.055, 0.03, 0.04, 0.01, amber(sx)); }
    B.lights.cbox(sx * 0.1, sY - 0.055, tailZ + 0.1, 0.05, 0.026, 0.035, 0.009, amber(sx));
    if (!lod) tube(D, [sx * 0.03, sY - 0.045, tailZ + 0.08], [sx * 0.08, sY - 0.055, tailZ + 0.095], 0.006, M.black, 5);
  }
  B.lights.cbox(0, sY + 0.066, tailZ + 0.1, 0.12, 0.036, 0.03, 0.012, L_TAIL);
  flare([0, sY + 0.06, tailZ + 0.17], [0, 0, 1], 0.35, LG.tail);
  if (tour) panniers(X, sY);
  if (lod < 2) {
    const col = police ? { jacket: '#35558c', pants: '#2c3a58', helmet: '#f2f2f0', trim: '#f0f03a' } : { jacket: '#5b6069', pants: '#4a628c', helmet: '#d92c32', trim: '#e8e8e4' };
    rider(P, { hip: seat, hand: [bar[0] - 0.06, bar[1] + 0.01, bar[2] + 0.01], foot: [0.2, r + 0.066, zF + 1.0], knee: 0.35, lean: tour ? 0.24 : 0.36, col }, lod);
  }
  return seat;
}
// פיירינג של אופנוע המשטרה: חרטום מעוגל, שני פנסים, מגן רוח שקוף מעוקל, וכיסויי צד
function fairing(X, hl, head) {
  const { B, flare, r, zF, lod } = X, P = B.shell, D = B.detail;
  const S = [[-0.262, -0.045, 0.158, 0.078, 3.2], [-0.225, -0.035, 0.192, 0.112, 2.9], [-0.13, -0.005, 0.248, 0.155, 2.7], [0.0, 0.02, 0.296, 0.185, 2.8], [0.13, 0.04, 0.31, 0.18, 3]];
  const Sp = S.map((q) => [0, hl[1] + q[1], hl[2] + q[0]]), Sr = S.map((q) => [q[2], q[3], q[4]]), ns = lod ? 10 : 16;
  P.sweep(Sp, Sr, paint, { seg: ns });
  // חרטום: מסכה שחורה מבריקה, ובה שני פנסים בטבעות כרום
  D.sweep([[0, Sp[0][1], Sp[0][2] - 0.012], Sp[0]], [[0.146, 0.066, 3.2], Sr[0]], M.gloss, { seg: ns, cap0: 'flat' });
  const e = S[4], er = [e[2] + 0.004, e[3] + 0.004, 3];
  D.sweep([[0, hl[1] + e[1], hl[2] + e[0] - 0.012], [0, hl[1] + e[1], hl[2] + e[0] + 0.004]], [er, er], M.black, { seg: ns, cap1: 'flat' });
  for (const sx of SX) {
    if (!lod) D.cyl(sx * 0.078, hl[1] - 0.045, hl[2] - 0.277, 0.062, 0.055, 0.014, 'z', M.chrome, 16);
    disc(B.lights, [sx * 0.078, hl[1] - 0.045, hl[2] - 0.2855], [0, 0, -1], 0.052, L_HEAD, lod ? 8 : 16);
    flare([sx * 0.078, hl[1] - 0.045, hl[2] - 0.3], [0, 0, -1], 0.5, LG.head);
    B.lights.cbox(sx * 0.228, hl[1] - 0.02, hl[2] - 0.145, 0.045, 0.05, 0.055, 0.015, amber(sx));
    // כיסוי צד יורד אל המנוע, עם פס כחול
    panel(P, [[sx * 0.3, hl[1] + 0.06, hl[2] + 0.02], [sx * 0.275, r + 0.36, zF + 0.27], [sx * 0.235, r + 0.09, zF + 0.5], [sx * 0.22, r + 0.1, zF + 0.72], [sx * 0.225, r + 0.34, zF + 0.66], [sx * 0.265, hl[1] - 0.06, hl[2] + 0.28]], [sx, 0.05, -0.1], 0.02, paint, M.black);
    if (lod < 2) panel(P, [[sx * 0.293, r + 0.42, zF + 0.285], [sx * 0.287, r + 0.33, zF + 0.32], [sx * 0.252, r + 0.27, zF + 0.68], [sx * 0.256, r + 0.34, zF + 0.66]], [sx, 0.05, -0.1], 0.004, BLUE);
    if (!lod) D.sweep([[sx * 0.2, r + 0.36, zF + 0.6], [sx * 0.31, r + 0.3, zF + 0.6], [sx * 0.32, r + 0.1, zF + 0.62], [sx * 0.2, r, zF + 0.66]], [0.014, 0.014, 0.014, 0.014], M.chrome, { seg: 7, ref: [0, 0, 1] });
  }
  // מגן הרוח: זכוכית שקופה מעוקלת עם מסגרת דקה
  const g = (u, v) => { const s = u * 2 - 1; return [s * (0.235 - 0.05 * v), hl[1] + 0.17 + 0.37 * v - 0.05 * s * s * (1 - v), hl[2] - 0.06 + 0.2 * v + 0.13 * s * s]; };
  sheet(B.glass, g, lod ? 4 : 8, lod ? 1 : 2, { t: 0 }, [0, 0.4, -1]);
  if (lod < 2) { const ed = []; for (let i = 0; i <= 3; i++) ed.push(g(0, i / 3)); for (let i = 1; i <= 7; i++) ed.push(g(i / 8, 1)); for (let i = 3; i >= 0; i--) ed.push(g(1, i / 3)); D.sweep(ed, ed.map(() => 0.0055), M.black, { seg: 4, ref: [0, 0.3, 1] }); }
  D.cbox(0, head[1] + 0.1, head[2] - 0.09, 0.26, 0.09, 0.05, 0.015, M.black, { rx: 0.6 });
}
// עקומה חלקה דרך נקודות (t בין 0 ל-1, הנקודות במרווחים שווים)
const thru = (Q) => (t) => {
  const n = Q.length - 1, k = Math.min(n - 1, Math.floor(t * n + 1e-6)), f = t * n - k, a = Q[Math.max(0, k - 1)], b = Q[k], c = Q[k + 1], d = Q[Math.min(n, k + 2)];
  return b.map((v, i) => v + 0.5 * f * (c[i] - a[i] + f * (2 * a[i] - 5 * v + 4 * c[i] - d[i] + f * (3 * (v - c[i]) + d[i] - a[i]))));
};
// פיירינג מחודד של אופנוע המשטרה (ds.fair = 'keel'): רכס במרכז החרטום, פנס רחב משני חלקים אלכסוניים בשקע כהה, קפל לאורך הדופן,
// ומגן רוח כהה שממשיך את קו הפיירינג. הנקודות יחסית לפנס (hl); כל לוח נגמר בדיוק על הקצה של שכנו, והקפל הוא הגבול ביניהם
const KEEL = {
  top: thru([[0.016, -0.04, -0.322], [0.105, 0.0, -0.262], [0.205, 0.06, -0.16]]), // שפת הפנס העליונה
  bot: thru([[0.016, -0.118, -0.326], [0.112, -0.084, -0.258], [0.212, -0.018, -0.138]]), // שפת הפנס התחתונה
  base: thru([[0, 0.13, -0.15], [0.085, 0.138, -0.128], [0.165, 0.152, -0.07], [0.235, 0.17, 0.03]]), // בסיס מגן הרוח
  rim: thru([[0.205, 0.06, -0.16], [0.224, 0.122, -0.06], [0.235, 0.17, 0.03], [0.262, 0.15, 0.12], [0.268, 0.1, 0.22], [0.24, 0.05, 0.32]]), // שפת הפיירינג
  fold: thru([[0.212, -0.018, -0.138], [0.264, 0.015, -0.05], [0.302, 0.02, 0.07], [0.314, 0, 0.2], [0.292, -0.03, 0.33], [0.25, -0.06, 0.46]]), // הקפל שלאורך הדופן
  mid: thru([[0.216, -0.074, -0.089], [0.262, -0.075, 0.02], [0.292, -0.1, 0.13], [0.296, -0.135, 0.25], [0.276, -0.165, 0.39], [0.248, -0.19, 0.52]]),
  low: thru([[0.22, -0.13, -0.04], [0.246, -0.21, 0.07], [0.254, -0.33, 0.17], [0.246, -0.435, 0.28], [0.236, -0.475, 0.4], [0.228, -0.42, 0.53]]),
  chin: thru([[0, -0.175, -0.24], [0.115, -0.16, -0.17], [0.22, -0.13, -0.04]]),
};
function keelFairing(X, hl, head) {
  const { B, flare, lod } = X, P = B.shell, D = B.detail, K = KEEL, L = B.lights, nx = lod ? 2 : 6, nz = lod ? 5 : 10;
  const add = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
  for (const sx of SX) {
    const at = (p) => [sx * p[0], hl[1] + p[1], hl[2] + p[2]], S = (T, f, nu, n, a, want, two) => sheet(T, (u, v) => at(f(u, v)), nu, n, a, [sx * want[0], want[1], want[2]], two);
    // מכסה החרטום: מהפנס עד מגן הרוח, עם רכס במרכז
    S(P, (u, v) => {
      const a = u < 1e-6 ? [0, -0.036, -0.334] : K.top(u), b = K.base(u), e = K.rim(0.4 * v), s = mix3(K.top(1), K.base(1), v), q = mix3(a, b, v), h = Math.sin(Math.PI * v) * (1 - u) * 0.026;
      return q.map((t, i) => t + u * (e[i] - s[i]) + (i === 1 ? h : 0));
    }, nx, lod ? 2 : 4, paint, [0, 1, -0.6]);
    // הדופן: מעל הקפל, מתחתיו, והלוח התחתון שיורד אל המנוע
    S(P, (u, v) => mix3(K.rim(u), K.fold(u), v), nz, 1, paint, [1, 0.3, 0], M.black);
    S(P, (u, v) => mix3(K.fold(u), K.mid(u), v), nz, 1, paint, [1, -0.2, 0], M.black);
    S(P, (u, v) => mix3(K.mid(u), K.low(u), v), nz, 1, paint, [1, 0, 0], M.black);
    // הסנטר והאף שבין שני חלקי הפנס
    S(P, (u, v) => mix3(u < 1e-6 ? [0, -0.128, -0.338] : K.bot(u), K.chin(u), v), nx, 1, paintLo, [0.2, -0.6, -1], M.black);
    S(P, (u, v) => (u < 0.5 ? mix3([0, -0.036, -0.334], [0, -0.128, -0.338], v) : mix3(K.top(0), K.bot(0), v)), 1, 1, paint, [0.3, 0, -1]);
    // הפנס: שקע כהה, שני תאי עדשה אלכסוניים, פס יום למעלה ובקצה החיצוני, וכיסוי שקוף
    const deep = lod === 2 ? 0 : 0.034, back = (u, v) => add(mix3(K.top(u), K.bot(u), 0.08 + 0.84 * v), -0.004, 0, deep);
    S(D, back, lod ? 1 : 3, 1, M.gloss, [0.4, 0, -1]);
    if (lod < 2) for (const [k, w] of [[0, -1], [1, 1]]) S(D, (u, v) => mix3(k ? K.bot(u) : K.top(u), back(u, k), v), nx, 1, M.black, [0, w, -0.2]);
    if (!lod) S(D, (u, v) => mix3(mix3(K.top(1), K.bot(1), u), back(1, u), v), 1, 1, M.black, [-1, 0, -0.4]);
    const cell = (u0, u1, v0, v1, dz) => (u, v) => add(back(lerp(u0, u1, u), lerp(v0, v1, v)), -dz * 0.4, 0, -dz), DRL = { ...L_HEAD, c: [1, 1, 1] };
    for (const [a, b] of lod ? [[0.12, 0.88]] : [[0.12, 0.47], [0.54, 0.86]]) {
      if (!lod) S(D, cell(a - 0.02, b + 0.02, 0.34, 0.95, 0.007), 1, 1, M.steel, [0.4, 0, -1]);
      S(L, cell(a, b, 0.4, 0.89, 0.013), 1, 1, L_HEAD, [0.4, 0, -1]);
    }
    if (lod < 2) S(L, cell(0.04, 0.96, 0.06, 0.18, 0.018), lod ? 1 : 4, 1, DRL, [0.4, 0, -1]);
    if (!lod) S(L, cell(0.915, 0.96, 0.18, 0.78, 0.018), 1, 1, DRL, [0.4, 0, -1]);
    if (!lod) S(B.glass, (u, v) => mix3(K.top(u), K.bot(u), v), 3, 1, { t: 0 }, [0.4, 0, -1]);
    flare(at([0.1, -0.03, -0.29]), [0, 0, -1], 0.5, LG.head);
    // איתות על הקפל, פתח אוורור כהה, ופס כחול על הלוח התחתון
    S(L, (u, v) => add(mix3(K.rim(0.03 + 0.17 * u), K.fold(0.03 + 0.17 * u), 0.62 + 0.26 * v), 0.006, 0, -0.004), lod ? 1 : 2, 1, amber(sx), [1, 0.3, -0.5]);
    if (lod < 2) {
      S(D, (u, v) => add(mix3(K.fold(0.4 + 0.4 * u), K.mid(0.4 + 0.4 * u), 0.26 + 0.5 * v * (1 - 0.6 * u)), 0.004, 0, 0), lod ? 2 : 4, 1, M.black, [1, -0.1, 0]);
      S(P, (u, v) => add(mix3(K.mid(0.2 + 0.8 * u), K.low(0.2 + 0.8 * u), 0.14 + 0.34 * v), 0.004, 0, 0), lod ? 4 : 8, 1, BLUE, [1, 0, 0]);
      // מדף לוח השעונים, שסוגר את הפיירינג מצד הרוכב
      S(D, (u, v) => { const e = [0.262 * u, 0.115 + 0.035 * u, 0.12]; return v < 0.6 ? mix3(K.base(u), e, v * 2) : add(e, 0, -0.13, 0.05); }, lod ? 2 : 4, lod ? 1 : 2, M.black, [0, 1, 0.5]);
    }
    if (!lod) D.sweep([[0.2, -0.22, 0.47], [0.31, -0.28, 0.47], [0.32, -0.48, 0.49], [0.2, -0.58, 0.53]].map(at), [0.014, 0.014, 0.014, 0.014], M.chrome, { seg: 6, ref: [0, 0, 1] });
  }
  // מגן הרוח: כהה, עולה ישר משפת הפיירינג
  const g = (u, v) => { const s = u * 2 - 1, b = K.base(Math.abs(s)), q = mix3(b, [0.185 * Math.abs(s), 0.5 - 0.05 * s * s, 0.075 + 0.09 * s * s], v); return [Math.sign(s) * q[0], hl[1] + q[1] - 0.006 * (1 - v), hl[2] + q[2] - 0.03 * Math.sin(Math.PI * v)]; };
  sheet(B.glass, g, lod ? 4 : 8, lod ? 1 : 3, { t: 1 }, [0, 0.4, -1]);
  if (!lod) sheet(B.glass, (u, v) => { const q = g(u, v * 0.62); return [q[0] * 0.985, q[1], q[2] + 0.005]; }, 8, 1, { t: 1 }, [0, 0.4, -1]); // חלק תחתון כהה יותר
  if (lod < 2) { const ed = []; for (let i = 0; i <= 3; i++) ed.push(g(0, i / 3)); for (let i = 1; i <= 7; i++) ed.push(g(i / 8, 1)); for (let i = 3; i >= 0; i--) ed.push(g(1, i / 3)); D.sweep(ed, ed.map(() => 0.005), M.black, { seg: 4, ref: [0, 0.3, 1] }); }
  D.cbox(0, head[1] + 0.1, head[2] - 0.09, 0.26, 0.09, 0.05, 0.015, M.black, { rx: 0.6 });
  if (!lod) D.cbox(0, head[1] + 0.123, head[2] - 0.075, 0.2, 0.06, 0.008, 0.002, fx('#1c2a33', [0.2, 0.12]), { rx: 0.6 });
}
// ארגזי צד, אורות משטרה ותורן
function panniers(X, sY) {
  const { B, flare, r, zF, zR, lod, police } = X, P = B.shell, D = B.detail;
  for (const sx of SX) {
    P.cbox(sx * 0.315, r + 0.32, zR - 0.08, 0.19, 0.34, 0.5, 0.045, paint, { bot: { ...paint, ao: 0.6 }, top: [0.9, 0.96] });
    if (!lod) {
      D.cbox(sx * 0.4, r + 0.41, zR - 0.08, 0.02, 0.045, 0.08, 0.004, M.black);
      for (const dz of [-0.2, 0.04]) tube(D, [sx * 0.1, r + 0.38, zR + dz], [sx * 0.24, r + 0.34, zR + dz], 0.012, M.black, 6);
    }
    if (police) {
      const xs = (y) => sx * (0.095 * (1 - 0.1 * (y - 0.15) / 0.34) + 0.002) + sx * 0.315; // הדופן נוטה מעט פנימה
      const st = (y0, y1, a) => panel(P, [[xs(y0), r + y0, zR - 0.28], [xs(y0), r + y0, zR + 0.12], [xs(y1), r + y1, zR + 0.12], [xs(y1), r + y1, zR - 0.28]], [sx, 0, 0], 0.002, a);
      st(0.27, 0.345, BLUE);
      if (lod < 2) st(0.235, 0.254, fx('#e8e23a'));
    }
  }
  if (!police) return;
  for (const sx of SX) {
    const g = sx < 0 ? LG.sirA : LG.sirB, col = lin(sx < 0 ? '#a01010' : '#1030a8');
    if (X.info.ds.fair === 'keel') { // על הסנטר, מתחת לפנס
      B.lights.cbox(sx * 0.135, r + 0.462, zF - 0.052, 0.08, 0.034, 0.04, 0.008, { c: col, mr: [0, 0.1], g }, { ry: -sx * 0.6 });
      flare([sx * 0.14, r + 0.46, zF - 0.09], [0, 0, -1], 0.5, g, null, true);
    } else {
      B.lights.cbox(sx * 0.255, r + 0.5, zF + 0.19, 0.055, 0.05, 0.035, 0.01, { c: col, mr: [0, 0.1], g });
      flare([sx * 0.24, r + 0.48, zF + 0.15], [0, 0, -1], 0.55, g, null, true);
    }
    B.lights.cbox(sx * 0.1, r + 0.85, zR - 0.12, 0.09, 0.06, 0.07, 0.015, { c: col, mr: [0, 0.1], g });
    flare([sx * 0.1, r + 0.88, zR - 0.12], [0, 1, 0], 0.6, g, null, true);
  }
  D.cbox(0, r + 0.815, zR - 0.12, 0.3, 0.02, 0.08, 0.006, M.black);
  tube(D, [0, sY + 0.05, zR - 0.12], [0, r + 0.81, zR - 0.12], 0.014, M.gloss, 6);
}

// ---------- קטנוע (וקטנוע השליח) ----------
function scooter(X) {
  const { B, flare, info, r, zF, zR, lod, feat, courier } = X, D = B.detail, P = B.shell;
  const hw = info.tw / 2, sg = (a, b, c) => (lod === 2 ? a : lod ? b : c), s2 = lod ? 6 : 8;
  // מזלג קדמי, קליפר וכנף
  for (const sx of SX) {
    tube(D, [sx * (hw + 0.026), r, zF], [sx * (hw + 0.02), r + 0.32, zF + 0.1], 0.021, lod === 2 ? M.black : M.alu, s2);
    if (!lod) { tube(D, [sx * (hw + 0.026), r - 0.01, zF], [sx * (hw + 0.024), r + 0.16, zF + 0.05], 0.028, M.black, 8); D.cyl(sx * (hw + 0.05), r, zF, 0.016, 0.014, 0.02, 'x', M.steel, 6); }
  }
  if (!lod) D.cbox(hw * 0.75, r + 0.075, zF + 0.075, 0.045, 0.08, 0.05, 0.01, M.spring, { rx: -0.7 });
  fender(P, zF, r, r + 0.034, 0.12, 2.75, 0.155, paint, { seg: sg(6, 7, 13), crown: 0.04, nx: lod ? 2 : 4, taper: 0.3 });
  // מגן הרגליים: גוף פנימי כהה ומעליו חזית בצבע, מעוקלת לאחור בצדדים, עם "אף" בולט
  const zc = (v) => zF + 0.315 - 0.12 * v, yc = (v) => r + 0.1 + 0.64 * v, wd = (v) => 0.165 + 0.055 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.1)) - 0.03 * v * v;
  const ap = [0, 0.25, 0.55, 0.85, 1];
  D.sweep(ap.map((v) => [0, yc(v), zc(v) + 0.09]), ap.map((v) => [wd(v) - 0.022, 0.045, 3]), M.black, { seg: lod ? 8 : 14, cap0: 'flat', cap1: true, capK: 0.5 });
  const front = (u, v) => { const s = u * 2 - 1, a = Math.abs(s); return [s * wd(v), yc(v) + 0.015 * (1 - a), zc(v) + 0.1 * a ** 2.4 - (0.02 + 0.15 * smooth(0.12, 0.46, v) * (1 - 0.35 * v)) * (1 - a * a) ** 1.3]; };
  sheet(P, front, sg(4, 6, 14), sg(2, 3, 8), paint, [0, 0.1, -1], M.black);
  // פנס ראשי כפול באף, במסכה כהה, ואיתותים בצדדים
  const on = (u, v, d) => { const p = front(u, v); return [p[0], p[1], p[2] - d]; };
  for (const sx of SX) {
    const U = (t) => 0.5 + sx * t;
    if (lod < 2) sheet(D, (u, v) => on(U(0.045 + 0.29 * u), 0.62 + 0.21 * v + 0.05 * u, 0.004), lod ? 2 : 4, 1, M.gloss, [0, 0, -1]);
    sheet(B.lights, (u, v) => on(U(0.065 + 0.24 * u), 0.645 + 0.15 * v + 0.05 * u, 0.0085), lod ? 2 : 4, 1, L_HEAD, [0, 0, -1]);
    if (!lod) { sheet(B.lights, (u, v) => on(U(0.06 + 0.29 * u), 0.838 + 0.022 * v + 0.05 * u, 0.009), 4, 1, { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }, [0, 0, -1]); sheet(D, (u, v) => on(U(0.04 + 0.31 * u), 0.6 + 0.018 * v + 0.05 * u, 0.007), 4, 1, M.chrome, [0, 0, -1]); } // פס יום מעל הפנס, ושפת כרום מתחתיו
    flare([sx * 0.07, yc(0.74), zc(0.74) - 0.13], [0, 0, -1], 0.42, LG.head);
    sheet(B.lights, (u, v) => on(U(0.35 + 0.1 * u), 0.7 + 0.09 * v + 0.04 * u, 0.007), 2, 1, amber(sx), [0, 0, -1]);
  }
  if (!lod) for (let k = 0; k < 3; k++) sheet(D, (u, v) => on(0.36 + 0.28 * u, 0.3 + k * 0.06 + 0.025 * v, 0.004), 4, 1, M.black, [0, 0, -1]); // פתחי אוויר
  // כידון: כיסוי בצבע, תצוגה, מגן רוח קצר, ידיות ומראות
  const bar = [0.32, r + 0.86, zF + 0.32];
  const cv = [[-0.12, -0.035, 0.055, 0.03], [-0.07, -0.01, 0.12, 0.052], [0.0, 0.0, 0.13, 0.05], [0.055, -0.005, 0.1, 0.034]];
  P.sweep(cv.map((q) => [0, bar[1] + q[1], bar[2] + q[0]]), cv.map((q) => [q[2], q[3], 2.7]), paint, { seg: sg(7, 9, 16), cap0: true, cap1: true, capK: 0.6 });
  if (!lod) D.cbox(0, bar[1] + 0.042, bar[2] + 0.018, 0.13, 0.02, 0.07, 0.006, M.gloss, { rx: 0.35 });
  if (lod < 2) sheet(D, (u, v) => { const s = u * 2 - 1; return [s * (0.12 - 0.03 * v), bar[1] + 0.02 + 0.15 * v, bar[2] - 0.11 + 0.055 * v + 0.05 * s * s]; }, lod ? 2 : 6, 1, M.gloss, [0, 0.3, -1], M.black);
  for (const sx of SX) {
    if (lod === 2) { tube(D, [sx * 0.1, bar[1], bar[2]], [sx * bar[0], bar[1] + 0.01, bar[2] + 0.02], 0.018, M.rubber, 5); continue; }
    tube(D, [sx * 0.1, bar[1], bar[2]], [sx * (bar[0] - 0.11), bar[1] + 0.008, bar[2] + 0.015], 0.014, M.black, 6);
    grip(B, sx, bar[0] + 0.01, bar[1] + 0.01, bar[2] + 0.02, lod, 0.019);
    mirror(B, [sx * 0.17, bar[1] + 0.01, bar[2] + 0.01], [sx * 0.25, bar[1] + 0.24, bar[2] + 0.04], lod);
  }
  // רצפה עם שטיח גומי, וסף בצבע בכל צד
  D.cbox(0, r + 0.075, zF + 0.64, 0.33, 0.06, 0.52, 0.02, M.black, { bot: M.void });
  if (!lod) for (let k = 0; k < 7; k++) D.box(0, r + 0.108, zF + 0.46 + k * 0.055, 0.27, 0.007, 0.022, M.rubber);
  for (const sx of SX) P.sweep([[sx * 0.165, r + 0.1, zF + 0.37], [sx * 0.178, r + 0.055, zF + 0.5], [sx * 0.175, r + 0.05, zF + 0.75], [sx * 0.158, r + 0.12, zF + 0.93]], [[0.014, 0.03, 2.6], [0.018, 0.036, 2.8], [0.018, 0.036, 2.8], [0.014, 0.05, 2.6]], [paint, paintLo, paintLo, paint], { seg: s2, cap0: true, cap1: true });
  // הגוף האחורי: ציר אחד מתחת המושב אל הזנב, וחיפוי תחתון כהה
  const bd = [[-0.6, 0.3, 0.1, 0.18], [-0.53, 0.32, 0.148, 0.2], [-0.36, 0.35, 0.178, 0.19], [-0.14, 0.39, 0.178, 0.15], [0.08, 0.45, 0.135, 0.1], [0.25, 0.495, 0.075, 0.055]];
  P.sweep(bd.map((q) => [0, r + q[1], zR + q[0]]), bd.map((q) => [q[2], q[3], 2.7]), [paintLo, paint, paint, paint, paint, paint], { seg: sg(8, 10, 20), cap0: true, cap1: true, capK: 0.6 });
  D.cbox(0, r + 0.17, zR - 0.4, 0.27, 0.2, 0.36, 0.04, M.black, { bot: M.void });
  if (lod < 2) for (const sx of SX) panel(D, [[sx * 0.1775, r + 0.42, zR - 0.42], [sx * 0.181, r + 0.36, zR - 0.42], [sx * 0.181, r + 0.375, zR - 0.18], [sx * 0.15, r + 0.445, zR + 0.05]], [sx, 0.05, 0], 0.006, M.black); // קו גרפי כהה
  // מושב מדורג וידית אחיזה
  const sY = r + 0.56, seat = [sY + 0.05, zR - 0.42];
  const se = [[-0.62, -0.005, 0.065, 0.03], [-0.54, 0.0, 0.12, 0.045], [-0.4, 0.002, 0.15, 0.05], [-0.26, 0.012, 0.152, 0.052], [-0.18, 0.045, 0.142, 0.05], [0.04, 0.055, 0.112, 0.036]];
  D.sweep(se.map((q) => [0, sY + q[1], zR + q[0]]), se.map((q) => [q[2], q[3], 3]), [M.seat, M.seat, M.seat, M.seatD, M.seat, M.seat], { seg: sg(6, 8, 14), cap0: true, cap1: true });
  if (lod < 2) D.sweep([[-0.12, sY - 0.04, zR - 0.06], [-0.13, sY + 0.02, zR + 0.05], [-0.07, sY + 0.05, zR + 0.17], [0.07, sY + 0.05, zR + 0.17], [0.13, sY + 0.02, zR + 0.05], [0.12, sY - 0.04, zR - 0.06]], [0.011, 0.011, 0.012, 0.012, 0.011, 0.011], M.alu, { seg: lod ? 5 : 7, ref: [0, 1, 0] });
  // מנוע ותיבת הילוכים (שמאל), דוד פליטה עם מגן חום (ימין), בולם
  D.sweep([[-0.115, r + 0.02, zR - 0.44], [-0.12, r + 0.02, zR - 0.34], [-0.12, r + 0.005, zR - 0.1], [-0.115, r, zR + 0.05]], [[0.04, 0.06, 3], [0.046, 0.08, 3], [0.042, 0.07, 3], [0.036, 0.052, 3]], [M.engineD, M.engine, M.engine, M.engine], { seg: lod ? 6 : 10, cap0: true, cap1: true, capK: 0.6 });
  if (!lod) { D.cyl(-0.166, r + 0.015, zR - 0.31, 0.05, 0.058, 0.012, 'x', M.alu, 14); D.cyl(-0.162, r, zR - 0.02, 0.04, 0.046, 0.012, 'x', M.alu, 12); for (let k = 0; k < 4; k++) D.box(-0.164, r + 0.01, zR - 0.21 + k * 0.03, 0.01, 0.07 - k * 0.004, 0.01, M.alu); }
  if (lod < 2) {
    D.sweep([[0.08, r + 0.02, zR - 0.46], [0.11, r - 0.03, zR - 0.38], [0.122, r - 0.005, zR - 0.28]], [0.017, 0.017, 0.02], M.pipe, { seg: 6 });
    shock(D, [-0.12, r + 0.06, zR], [-0.12, r + 0.33, zR - 0.06], 0.027, M.spring, lod, 6);
  }
  D.sweep([[0.125, r, zR - 0.31], [0.13, r + 0.01, zR - 0.25], [0.132, r + 0.05, zR + 0.02], [0.13, r + 0.06, zR + 0.1]], [[0.03, 0.035], [0.05, 0.064, 2.6], [0.05, 0.062, 2.6], [0.036, 0.044, 2.4]], [M.engineD, M.can, M.can, M.engineD], { seg: lod ? 6 : 12, cap0: true, cap1: 'flat' });
  if (!lod) { D.cyl(0.13, r + 0.06, zR + 0.108, 0.03, 0.03, 0.02, 'z', M.chrome, 12); D.cyl(0.13, r + 0.06, zR + 0.111, 0.022, 0.022, 0.02, 'z', M.void, 10); D.cbox(0.183, r + 0.03, zR - 0.12, 0.007, 0.07, 0.2, 0.002, M.black, { rx: -0.15 }); }
  fender(D, zR, r, r + 0.026, 1.3, 2.45, 0.135, M.black, { seg: lod ? 4 : 7, crown: 0.03, nx: lod ? 1 : 3 });
  // פנס אחורי, איתותים, לוחית
  const tz = zR + 0.28, ty = r + 0.485;
  B.lights.cbox(0, ty, tz, 0.13, 0.05, 0.05, 0.016, L_TAIL);
  if (!lod) { D.cbox(0, ty, tz - 0.036, 0.29, 0.075, 0.045, 0.018, M.gloss); D.cbox(0, ty + 0.043, tz - 0.005, 0.16, 0.012, 0.05, 0.004, M.chrome); // בית כהה סביב הפנסים, ופס כרום
    for (const sx of SX) { const k = [[sx * 0.176, r + 0.3, zR - 0.44], [sx * 0.182, r + 0.33, zR - 0.2], [sx * 0.158, r + 0.38, zR + 0.04], [sx * 0.105, r + 0.43, zR + 0.2]]; D.sweep(k, k.map(() => 0.0045), M.black, { seg: 4 }); } } // קו חיבור לאורך הגוף
  flare([0, ty, tz + 0.05], [0, 0, 1], 0.33, LG.tail);
  for (const sx of SX) B.lights.cbox(sx * 0.1, ty - 0.012, tz - 0.035, 0.055, 0.034, 0.06, 0.012, amber(sx));
  const pz = zR + 0.32, py = r + 0.2;
  D.sweep([[0, r + 0.42, zR + 0.12], [0, r + 0.34, zR + 0.25], [0, py + 0.05, pz - 0.013], [0, py - 0.05, pz - 0.012]], [[0.06, 0.02, 3], [0.05, 0.014, 3], [0.06, 0.008, 3], [0.06, 0.006, 3]], M.black, { seg: lod ? 5 : 8 });
  plate(B, py, pz);
  if (feat.has('topBox')) {
    // "שליח טורבו": ארגז משלוחים כתום על מתלה, עם מכסה, פס לבן, ברק צהוב ופנס ענבר מהבהב
    const bx = [0, sY + 0.32, zR - 0.02], T = fx('#ffd21a'), Wh = fx('#f1f1ee');
    for (const sx of SX) tube(D, [sx * 0.1, sY + 0.03, zR + 0.02], [sx * 0.12, bx[1] - 0.2, bx[2]], 0.012, M.black, 6);
    P.cbox(bx[0], bx[1] - 0.045, bx[2], 0.46, 0.31, 0.44, 0.03, paint, { bot: { ...paint, ao: 0.6 } });
    P.cbox(bx[0], bx[1] + 0.155, bx[2], 0.475, 0.09, 0.455, 0.035, paint);
    if (lod < 2) {
      const bolt = [[[-0.02, 0.1], [-0.075, -0.02], [0.025, -0.01]], [[-0.025, -0.01], [0.05, -0.105], [0.07, 0.012]]];
      for (const sx of SX) {
        P.box(sx * 0.2305, bx[1] - 0.135, bx[2], 0.003, 0.05, 0.38, Wh);
        for (const t of bolt) triH(P, ...t.map(([a, b]) => [sx * 0.2325, bx[1] + b, bx[2] - a * sx]), T, [sx, 0, 0]);
      }
      const zb = bx[2] + 0.2205;
      P.box(0, bx[1] - 0.135, zb, 0.4, 0.05, 0.003, Wh);
      for (const t of bolt) triH(P, ...t.map(([a, b]) => [a, bx[1] + b, zb + 0.002]), T, [0, 0, 1]);
      if (!lod) D.cbox(0, bx[1] + 0.13, zb + 0.008, 0.07, 0.05, 0.014, 0.004, M.black);
    }
    B.lights.cbox(0, bx[1] + 0.225, bx[2], 0.09, 0.055, 0.09, 0.018, { c: lin('#e08a1a'), mr: [0, 0.1], g: LG.aux });
    flare([0, bx[1] + 0.26, bx[2]], [0, 1, 0], 0.45, LG.aux, '#ffa020', true);
  }
  if (lod < 2) {
    const col = courier ? { jacket: '#f0792a', pants: '#4b515b', helmet: '#f2f2f0', trim: '#f4f4ee' } : { jacket: '#5f86c0', pants: '#5a5f68', helmet: '#e9e9e6', trim: '#2f4f86' };
    rider(P, { hip: seat, hand: [bar[0] - 0.045, bar[1] + 0.012, bar[2] + 0.02], foot: [0.115, r + 0.118, zF + 0.63], knee: 0.16, lean: 0.1, col }, lod);
  }
  return seat;
}

// ---------- סוס (r8-herd): רק מה ששמים עליו — שמיכה בצבע, אוכף, חגורה, ארכופים, רתמת ראש ומושכות. הסוס: animals/farm.js · horse(), קדימה ‎-Z ----------
export const SADDLE = { y: 1.6, z: 0.02 };
function horse(X) {
  const { B, lod } = X, P = B.shell, D = lod === 2 ? P : B.detail, n = lod === 2 ? 6 : 14, LEA = fx('#5a3520', [0, 0.5]), LEAD = fx('#3a2114', [0, 0.55]), WHITE = fx('#f1ead8', [0, 0.8]);
  // חתך הגוף בנקודה z (כמו BACK ב-animals/horse.js, עם הכתף): מרכז, חצי גובה וחצי רוחב
  const T = [[-0.42, 1.185, 0.312, 0.262], [-0.28, 1.155, 0.316, 0.283], [-0.1, 1.14, 0.309, 0.291], [0.1, 1.155, 0.292, 0.279], [0.28, 1.185, 0.277, 0.264], [0.45, 1.205, 0.296, 0.276]], at = (z) => { let i = 0; while (i < T.length - 2 && z > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t); };
  const on = (z, a, r) => { const [y, h, w] = at(z); return [Math.sin(a) * (w + r), y + Math.cos(a) * (h + r), z]; };
  const wrap = (G, z0, z1, a1, r, m, k = 4) => { const N = k; for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const u = z0 + ((z1 - z0) * i) / N, v = z0 + ((z1 - z0) * (i + 1)) / N, a = -a1 + (2 * a1 * j) / n, b = -a1 + (2 * a1 * (j + 1)) / n; G.quad(on(u, a, r), on(v, a, r), on(v, b, r), on(u, b, r), m); } };
  wrap(P, -0.36, 0.42, 1.5, 0.018, paint); wrap(P, -0.4, -0.36, 1.5, 0.019, WHITE, 1); wrap(P, 0.42, 0.46, 1.5, 0.019, WHITE, 1); // השמיכה והשוליים
  // האוכף: כנפות, מושב עם קרבוס וגב
  wrap(D, -0.24, 0.2, 1.25, 0.034, LEA, 3);
  D.sweep([[0, 1.62, -0.26], [0, 1.545, -0.16], [0, 1.51, 0.0], [0, 1.545, 0.16], [0, 1.62, 0.25]], [[0.05, 0.03], [0.11, 0.04], [0.15, 0.045], [0.17, 0.045], [0.15, 0.03]], LEAD, { seg: lod ? 6 : 12, cap0: true, cap1: true, ref: [1, 0, 0] });
  if (lod === 2) return [SADDLE.y, SADDLE.z];
  { const L = []; for (let j = 0; j <= 12; j++) L.push(on(-0.22, 1.2 + (3.883 * j) / 12, 0.012)); D.sweep(L, L.map(() => [0.012, 0.045]), LEAD, { seg: 5, ref: [0, 0, 1] }); }
  for (const s of SX) { // ארכופים
    tube(D, [s * 0.325, 1.42, -0.08], [s * 0.37, 1.0, -0.14], 0.011, LEAD, 5); D.sweep([[s * 0.32, 0.86, -0.14], [s * 0.32, 0.96, -0.14], [s * 0.37, 1.005, -0.14], [s * 0.42, 0.96, -0.14], [s * 0.42, 0.86, -0.14]], [0.008, 0.008, 0.008, 0.008, 0.008], M.steel, { seg: 5, ref: [0, 0, 1] }); D.cbox(s * 0.37, 0.86, -0.14, 0.1, 0.014, 0.06, 0.004, M.steel);
    // רצועות החזה והלחי, והמושכות אל הידיים
    D.sweep([[s * 0.26, 1.3, -0.3], [s * 0.2, 1.22, -0.55], [0, 1.16, -0.68]], [0.012, 0.012, 0.012], LEAD, { seg: 5 });
    D.sweep([[0, 2.03, -0.87], [s * 0.098, 1.96, -0.92], [s * 0.1, 1.72, -1.12], [s * 0.072, 1.56, -1.26]], [0.01, 0.01, 0.01, 0.01], LEAD, { seg: 5 }); tube(D, [s * 0.072, 1.56, -1.26], [0, 1.625, -1.31], 0.01, LEAD, 5); tube(D, [s * 0.1, 1.86, -1.01], [0, 1.93, -1.06], 0.01, LEAD, 5);
    D.sweep([[s * 0.078, 1.53, -1.25], [s * 0.15, 1.66, -0.9], [s * 0.1, 1.86, -0.42]], [0.007, 0.007, 0.007], LEAD, { seg: 4 }); D.cyl(s * 0.082, 1.54, -1.25, 0.022, 0.022, 0.008, 'x', M.steel, 8);
  }
  return [SADDLE.y, SADDLE.z];
}

// ---------- אופניים ----------
function bicycle(X) {
  const { B, flare, r, zF, zR, lod } = X, D = B.detail, P = B.shell;
  // שלדת יהלום: צינורות בצבע (עבה בתחתון), מזלג מעוקל, כידון, אוכף, ארכובה, מתלה וכנפיים דקות
  const n = lod === 2 ? 5 : lod ? 6 : 9, tR = 0.0185;
  const bb = [0, r - 0.05, zR - 0.43], sc = [0, r + 0.5, bb[2] + 0.17], ht = [0, r + 0.6, zF + 0.18], hb = [0, r + 0.43, zF + 0.23];
  tube(P, [0, sc[1] - 0.02, sc[2] - 0.005], ht, tR, paint, n);
  P.sweep([hb, mix3(hb, bb, 0.5), bb], [[tR * 1.15, tR * 1.55], [tR * 1.25, tR * 1.7], [tR * 1.3, tR * 1.4]], paint, { seg: n });
  tube(P, bb, sc, tR * 1.05, paint, n);
  P.sweep([[0, hb[1] - 0.035, hb[2] + 0.01], hb, ht, [0, ht[1] + 0.02, ht[2] - 0.006]], [tR * 1.55, tR * 1.45, tR * 1.45, tR * 1.6], paint, { seg: n, cap0: 'flat', cap1: 'flat' });
  if (!lod) P.sweep([mix3(hb, bb, 0.3), mix3(hb, bb, 0.55)], [[tR * 1.26, tR * 1.69], [tR * 1.31, tR * 1.75]], fx('#f1f1ee'), { seg: n }); // פס לבן על הצינור
  for (const sx of SX) {
    const s3 = lod ? 5 : 7;
    P.sweep([[sx * 0.014, bb[1], bb[2]], [sx * 0.036, lerp(bb[1], r, 0.4), lerp(bb[2], zR, 0.4)], [sx * 0.056, r, zR]], [0.012, 0.0105, 0.009], paint, { seg: s3 });
    P.sweep([[sx * 0.012, sc[1] - 0.03, sc[2]], [sx * 0.036, lerp(sc[1], r, 0.4), lerp(sc[2], zR, 0.4)], [sx * 0.056, r, zR]], [0.01, 0.009, 0.0085], paint, { seg: s3 });
    P.sweep([[sx * 0.022, hb[1] - 0.045, hb[2] + 0.012], [sx * 0.046, hb[1] - 0.1, hb[2] - 0.004], [sx * 0.05, r + 0.14, zF + 0.055], [sx * 0.05, r, zF]], [0.013, 0.014, 0.012, 0.009], paint, { seg: s3, cap0: true });
  }
  if (lod < 2) D.cbox(0, hb[1] - 0.05, hb[2] + 0.012, 0.085, 0.03, 0.045, 0.01, M.black);
  // כידון מכופף, ידיות, מנופים וכבלים
  const bar = [0.29, ht[1] + 0.12, ht[2] - 0.04];
  tube(D, ht, [0, bar[1] - 0.005, bar[2] + 0.012], 0.014, M.black, 6);
  D.sweep([[-bar[0] + 0.08, bar[1], bar[2]], [-0.09, bar[1] - 0.012, bar[2] - 0.012], [0.09, bar[1] - 0.012, bar[2] - 0.012], [bar[0] - 0.08, bar[1], bar[2]]], [0.0115, 0.013, 0.013, 0.0115], M.alu, { seg: lod ? 5 : 8, ref: [0, 1, 0] });
  for (const sx of SX) {
    grip(B, sx, bar[0] + 0.01, bar[1], bar[2], lod, 0.0165);
    if (!lod) D.sweep([[sx * 0.15, bar[1], bar[2] - 0.03], [sx * 0.07, bar[1] - 0.05, bar[2] - 0.09], [sx * 0.02, ht[1] - 0.05, ht[2] - 0.05]], [0.0035, 0.0035, 0.0035], M.black, { seg: 4 });
  }
  // אוכף: אף צר ומושב רחב
  const sd = [0, sc[1] + 0.13, sc[2] + 0.05], seat = [sd[1] + 0.06, sd[2]];
  tube(D, sc, sd, 0.0135, M.alu, lod ? 5 : 8);
  D.sweep([[0, sd[1] + 0.028, sd[2] - 0.16], [0, sd[1] + 0.032, sd[2] - 0.07], [0, sd[1] + 0.036, sd[2] + 0.03], [0, sd[1] + 0.045, sd[2] + 0.1]], [[0.018, 0.014], [0.03, 0.02], [0.07, 0.024, 2.6], [0.078, 0.022, 2.6]], M.seat, { seg: lod ? 6 : 12, cap0: true, cap1: true });
  // ארכובה: גלגל שיניים, זרועות ודוושות, שרשרת
  // (r6-bikes) g: 5 — מסתובב עם הארכובה, 6/7 — דוושה ימנית/שמאלית (materials.js CRANK_P)
  const crankA = { ...M.alu, g: 5 }, crankD = { ...M.engineD, g: 5 };
  D.cyl(0.05, bb[1], bb[2], 0.096, 0.096, 0.006, 'x', crankA, lod ? 10 : 22);
  if (!lod) {
    D.cyl(0.0535, bb[1], bb[2], 0.074, 0.074, 0.004, 'x', crankD, 16);
    for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.283; tube(D, [0.058, bb[1], bb[2]], [0.058, bb[1] + Math.cos(t) * 0.082, bb[2] + Math.sin(t) * 0.082], 0.007, crankA, 4); }
    D.cyl(0.05, r, zR, 0.04, 0.034, 0.02, 'x', M.steel, 12);
    for (const s of [1, -1]) tube(D, [0.05, bb[1] + s * 0.094, bb[2]], [0.05, r + s * 0.036, zR], 0.0045, M.engineD, 4);
  }
  const pf = [bb[1] - 0.06, bb[2] - 0.15], pb = [bb[1] + 0.06, bb[2] + 0.15];
  for (const [sx, pp] of [[1, pf], [-1, pb]]) {
    tube(D, [sx * 0.07, bb[1], bb[2]], [sx * 0.08, pp[0], pp[1]], 0.011, crankA, 6);
    D.cbox(sx * 0.125, pp[0], pp[1], 0.09, 0.02, 0.07, 0.006, { ...M.black, g: sx > 0 ? 6 : 7 });
  }
  // מתלה אחורי וכנפיים
  if (lod < 2) for (const sx of SX) {
    tube(D, [sx * 0.07, r + 0.385, zR - 0.12], [sx * 0.062, r + 0.01, zR], 0.005, M.black, 4);
    tube(D, [sx * 0.07, r + 0.385, zR + 0.16], [sx * 0.062, r + 0.01, zR], 0.005, M.black, 4);
    tube(D, [sx * 0.07, r + 0.39, zR - 0.18], [sx * 0.07, r + 0.39, zR + 0.2], 0.007, M.black, 5);
  }
  if (!lod) for (let k = 0; k < 5; k++) tube(D, [-0.07, r + 0.39, zR - 0.17 + k * 0.09], [0.07, r + 0.39, zR - 0.17 + k * 0.09], 0.005, M.black, 4);
  for (const [z, a0, a1] of [[zF, 0.75, 2.75], [zR, 0.7, 2.9]]) fender(D, z, r, r + 0.022, a0, a1, 0.056, M.gloss, { seg: lod ? 5 : 12, crown: 0.012, nx: lod ? 1 : 2 });
  // פנס קדמי (לבן) ופנס אחורי (אדום) — נדלקים בלילה
  D.sweep([[0, bar[1] - 0.05, bar[2] - 0.05], [0, bar[1] - 0.055, bar[2] - 0.09], [0, bar[1] - 0.06, bar[2] - 0.11]], [0.018, 0.028, 0.03], M.black, { seg: lod ? 6 : 10, cap0: true });
  disc(B.lights, [0, bar[1] - 0.06, bar[2] - 0.112], [0, 0, -1], 0.027, L_HEAD, 10);
  flare([0, bar[1] - 0.06, bar[2] - 0.13], [0, 0, -1], 0.35, LG.head);
  B.lights.cbox(0, sd[1] - 0.06, sd[2] + 0.03, 0.045, 0.035, 0.022, 0.008, L_TAIL);
  flare([0, sd[1] - 0.06, sd[2] + 0.06], [0, 0, 1], 0.25, LG.tail);
  if (lod < 2) rider(P, { hip: seat, hand: [bar[0] - 0.05, bar[1] + 0.004, bar[2] + 0.008], foot: [0.125, pf[0] + 0.022, pf[1] + 0.05], footL: [0.125, pb[0] + 0.022, pb[1] + 0.05], knee: 0.12, lean: 0.42, open: true, col: { jacket: '#4f9fc0', pants: '#4b515b', helmet: '#f0f0ec', trim: '#f4f4ee', shoe: '#8a8d92' } }, lod);
  return seat;
}

// ---------- טרקטורון ----------
function atv(X) {
  const { B, flare, info, W, r, zF, zR, lod } = X, D = B.detail, P = B.shell;
  const fy = r + 0.42, zm = (zF + zR) / 2, wx = W / 2 - info.tw / 2, s2 = lod ? 6 : 8, sg = (a, b, c) => (lod === 2 ? a : lod ? b : c);
  // כנפיים: מעוקלות ורחבות מעל כל גלגל, עם שפה כהה
  for (const [z, a] of [[zF, [0.35, 2.72]], [zR, [0.42, 2.8]]]) for (const sx of SX) {
    fender(P, z, r + 0.02, r + 0.115, a[0], a[1], 0.4, paint, { seg: sg(5, 7, 12), crown: 0.035, nx: lod ? 2 : 4, x: sx * (wx - 0.08), lift: 0.02 });
    if (!lod) { const ed = []; for (let k = 0; k <= 8; k++) { const t = lerp(a[0], a[1], k / 8), R = r + 0.059 + 0.02 * Math.abs(k / 4 - 1) ** 2; ed.push([sx * (wx + 0.121), r + 0.02 + Math.sin(t) * R, z - Math.cos(t) * R]); } D.sweep(ed, ed.map(() => [0.009, 0.014]), M.black, { seg: 5, cap0: true, cap1: true }); }
  }
  // מכסה קדמי עם חרטום, וסיפון אחורי
  const hd = [[-0.37, -0.09, 0.16, 0.06], [-0.3, -0.035, 0.27, 0.095], [-0.12, 0.045, 0.31, 0.105], [0.1, 0.1, 0.27, 0.1], [0.3, 0.135, 0.17, 0.095], [0.5, 0.115, 0.125, 0.07]];
  P.sweep(hd.map((q) => [0, fy + q[1], zF + q[0]]), hd.map((q) => [q[2], q[3], 3]), [paintLo, paint, paint, paint, paint, paint], { seg: sg(8, 10, 18), cap0: true, cap1: true, capK: 0.5 });
  const rd = [[-0.28, 0.04, 0.2, 0.05], [-0.1, 0.05, 0.3, 0.07], [0.15, 0.045, 0.31, 0.07], [0.33, 0.01, 0.27, 0.055]];
  P.sweep(rd.map((q) => [0, fy + q[1], zR + q[0]]), rd.map((q) => [q[2], q[3], 3]), [paintLo, paint, paint, paint], { seg: sg(8, 8, 16), cap0: true, cap1: true, capK: 0.5 });
  if (!lod) for (let k = 0; k < 4; k++) D.cbox(0, fy + 0.045 - k * 0.028, zF - 0.335 - k * 0.012, 0.2, 0.012, 0.03, 0.003, M.void); // גריל
  // מתלים: מסגרת צינורות ומוטות אורך
  if (lod < 2) for (const [z0, z1, y] of [[zF - 0.36, zF + 0.09, fy + 0.215], [zR - 0.2, zR + 0.36, fy + 0.16]]) {
    const w = 0.36, lp = [[-w + 0.05, y, z0], [w - 0.05, y, z0], [w, y, z0 + 0.06], [w, y, z1 - 0.06], [w - 0.05, y, z1], [-w + 0.05, y, z1], [-w, y, z1 - 0.06], [-w, y, z0 + 0.06], [-w + 0.05, y, z0]];
    D.sweep(lp, lp.map(() => 0.0135), M.black, { seg: lod ? 4 : 6, ref: [0, 1, 0] });
    const m = lod ? 4 : 7;
    for (let k = 1; k < m; k++) { const x = lerp(-w, w, k / m); tube(D, [x, y, z0], [x, y, z1], 0.009, M.black, lod ? 4 : 5); }
    if (!lod) for (const sx of SX) for (const z of [z0 + 0.1, z1 - 0.1]) tube(D, [sx * 0.24, y, z], [sx * 0.24, y - 0.12, z], 0.01, M.black, 5);
  }
  // מושב מעוצב
  const seat = [fy + 0.1, zm + 0.05];
  const se = [[-0.24, 0.085, 0.085, 0.04], [-0.12, 0.05, 0.13, 0.055], [0.06, 0.045, 0.16, 0.055], [0.24, 0.062, 0.165, 0.055], [0.4, 0.1, 0.15, 0.045]];
  D.sweep(se.map((q) => [0, fy + q[1], zm + q[0]]), se.map((q) => [q[2], q[3], 3]), [M.seatD, M.seat, M.seat, M.seat, M.seat], { seg: sg(6, 8, 14), cap0: true, cap1: true });
  // שלדה, מנוע, פליטה
  D.cbox(0, r + 0.02, zm, 0.3, 0.12, 1.1, 0.03, M.black, { bot: M.void });
  D.cbox(0, r + 0.2, zm, 0.32, 0.3, 0.46, 0.04, M.engine, { bot: dim(M.engine, 0.4) });
  if (!lod) {
    for (let k = 0; k < 5; k++) D.box(0, r + 0.2 + k * 0.032, zm - 0.02, 0.36, 0.011, 0.26, k % 2 ? M.alu : M.steel);
    D.cyl(0.175, r + 0.13, zm + 0.08, 0.1, 0.085, 0.04, 'x', M.alu, 16); D.cyl(-0.175, r + 0.13, zm + 0.05, 0.095, 0.11, 0.04, 'x', M.engineD, 16);
  }
  if (lod < 2) D.sweep([[0.14, r + 0.28, zm + 0.14], [0.2, r + 0.27, zm + 0.28], [0.22, r + 0.26, zm + 0.42], [0.22, r + 0.27, zm + 0.78], [0.22, r + 0.27, zm + 0.85]], [0.022, 0.024, 0.055, 0.058, 0.04], [M.pipe, M.pipe, M.can, M.can, M.engineD], { seg: lod ? 6 : 10, cap1: 'flat' });
  if (!lod) { D.cyl(0.22, r + 0.27, zm + 0.86, 0.042, 0.042, 0.03, 'z', M.chrome, 12); D.cyl(0.22, r + 0.27, zm + 0.864, 0.03, 0.03, 0.03, 'z', M.void, 10); }
  // משטחי רגליים וכיסויי צד
  for (const sx of SX) {
    D.cbox(sx * 0.3, r + 0.115, zm - 0.03, 0.27, 0.03, 0.56, 0.01, M.black, { bot: M.void });
    if (!lod) for (let k = 0; k < 6; k++) D.box(sx * 0.31, r + 0.134, zm - 0.22 + k * 0.075, 0.2, 0.01, 0.02, M.steel);
    if (lod < 2) panel(D, [[sx * 0.17, fy - 0.02, zm - 0.28], [sx * 0.19, r + 0.17, zm - 0.22], [sx * 0.19, r + 0.17, zm + 0.2], [sx * 0.2, fy - 0.02, zm + 0.28]], [sx, 0.1, 0], 0.02, M.black);
  }
  // זרועות משולשות, בולמים אדומים וציר לכל גלגל
  for (const z of [zF, zR]) for (const sx of SX) {
    const ox = sx * (W / 2 - info.tw);
    tube(D, [sx * 0.13, r + 0.03, z], [ox, r, z], 0.02, M.steel, s2);
    if (lod === 2) continue;
    for (const dz of [-0.13, 0.13]) tube(D, [sx * 0.13, r, z + dz], [ox, r - 0.05, z], 0.014, M.black, 5);
    if (!lod) for (const dz of [-0.1, 0.1]) tube(D, [sx * 0.13, r + 0.16, z + dz], [ox, r + 0.08, z], 0.012, M.black, 5);
    shock(D, [sx * 0.29, r + 0.02, z], [sx * 0.19, r + 0.36, z], 0.034, M.spring, lod, 6);
  }
  // כידון: עמוד, צינור מכופף, ריפוד, ידיות
  const bar = [0.38, fy + 0.4, zF + 0.32];
  tube(D, [0, fy + 0.18, zF + 0.27], [0, bar[1] - 0.05, bar[2] - 0.01], 0.026, M.black, s2);
  if (lod === 2) tube(D, [-bar[0], bar[1], bar[2]], [bar[0], bar[1], bar[2]], 0.018, M.gloss, 5);
  else {
    const hb = [[-0.28, bar[1], bar[2]], [-0.18, bar[1] - 0.01, bar[2] - 0.01], [-0.08, bar[1] - 0.05, bar[2] - 0.02], [0.08, bar[1] - 0.05, bar[2] - 0.02], [0.18, bar[1] - 0.01, bar[2] - 0.01], [0.28, bar[1], bar[2]]];
    D.sweep(hb, hb.map(() => 0.0135), M.frame, { seg: lod ? 5 : 8, ref: [0, 1, 0] });
    D.cbox(0, bar[1] - 0.025, bar[2] - 0.03, 0.17, 0.09, 0.09, 0.025, M.gloss, { rx: 0.4 });
    for (const sx of SX) grip(B, sx, bar[0], bar[1], bar[2], lod, 0.0195);
  }
  // פנסים בחרטום, אחוריים בקצה הסיפון, פגוש צינורות, מגן גחון ולוחית
  const fz = zF - 0.35, bz = zR + 0.35;
  for (const sx of SX) {
    D.cbox(sx * 0.195, fy - 0.03, fz + 0.012, 0.15, 0.085, 0.07, 0.02, M.gloss, { ry: sx * -0.32 });
    B.lights.cbox(sx * 0.198, fy - 0.03, fz - 0.018, 0.12, 0.056, 0.02, 0.008, L_HEAD, { ry: sx * -0.32 });
    flare([sx * 0.2, fy - 0.03, fz - 0.05], [0, 0, -1], 0.5, LG.head);
    B.lights.cbox(sx * 0.29, fy - 0.035, fz + 0.06, 0.04, 0.04, 0.05, 0.01, amber(sx));
    if (!lod) { D.cbox(sx * 0.222, fy + 0.012, bz - 0.02, 0.2, 0.078, 0.035, 0.012, M.gloss, {}); sheet(B.lights, (u, v) => [sx * (0.14 + 0.115 * u), fy + 0.004 + 0.01 * v - 0.004 * u, fz - 0.031 + 0.037 * u], 3, 1, { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }, [0, 0, -1]); // בית כהה לפנס האחורי, פס יום בקדמי
      const s = [[sx * 0.215, fy + 0.085, zF - 0.28], [sx * 0.25, fy + 0.135, zF - 0.1], [sx * 0.21, fy + 0.185, zF + 0.12], [sx * 0.13, fy + 0.215, zF + 0.3]]; D.sweep(s, s.map(() => 0.005), M.black, { seg: 4, ref: [0, 1, 0] }); } // קו מכסה
    B.lights.cbox(sx * 0.2, fy + 0.012, bz + 0.004, 0.11, 0.05, 0.03, 0.01, L_TAIL);
    flare([sx * 0.2, fy + 0.012, bz + 0.03], [0, 0, 1], 0.33, LG.tail);
    B.lights.cbox(sx * 0.285, fy + 0.012, bz - 0.01, 0.045, 0.045, 0.03, 0.01, amber(sx));
  }
  if (lod < 2) {
    const bb = [[-0.2, r + 0.02, zF - 0.1], [-0.22, r + 0.03, zF - 0.37], [-0.2, r + 0.22, zF - 0.415], [0.2, r + 0.22, zF - 0.415], [0.22, r + 0.03, zF - 0.37], [0.2, r + 0.02, zF - 0.1]];
    D.sweep(bb, bb.map(() => 0.0165), M.black, { seg: lod ? 5 : 8, ref: [0, 1, 0] });
    tube(D, [-0.21, r + 0.12, zF - 0.393], [0.21, r + 0.12, zF - 0.393], 0.013, M.black, 6);
    D.cbox(0, r + 0.05, zF - 0.32, 0.26, 0.012, 0.16, 0.004, M.frame, { rx: -0.6 });
  }
  const pz = bz + 0.02, py = fy - 0.14;
  D.cbox(0, py + 0.02, pz - 0.02, 0.21, 0.19, 0.012, 0.004, M.black);
  plate(B, py, pz);
  if (lod < 2) rider(P, { hip: seat, hand: [bar[0] - 0.055, bar[1] + 0.006, bar[2] + 0.01], foot: [0.31, r + 0.14, zm - 0.1], knee: 0.42, lean: 0.2, col: { jacket: '#6a8a5a', pants: '#6b6857', helmet: '#5a646c', trim: '#e2572a' } }, lod);
  return seat;
}
function lightsOf(b) {
  const g = b.build('detail');
  g.setAttribute('uv', new THREE.BufferAttribute(b.uv.slice(), 2));
  return g;
}
// הכלים של mesh_tractor.js
export { tube, ell, disc, sheet, fender, panel, plate, rider, lightsOf, dim, amber, M as MAT, L_HEAD, L_TAIL };

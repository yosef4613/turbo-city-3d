// קפה הפסגה מבחוץ: מגדל תצפית קטן על שפת רחבת התצפית, ליד התחנה העליונה של הרכבל — מסד אבן, גוף עץ, ותיבת בית קפה מזכוכית מעל הבתים והעצים.
// הצבעים של התחנה (ירוק, חול, אדום). הכול בתוך הגאומטריה של העיר (env.geo) — אפס קריאות ציור. המסגרת של התחנה: a — אל העיר, b — לצד הרחבה.
import { planCablecar } from '../../../shared/cablecar.js';
import { heightAt } from '../../../shared/terrain.js';
import { col } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0], ASH = [K.ASHLAR, 0, 1, 0], MET = [K.METAL, 1, 3, 0], LAMP = [K.LAMP, 0, 3, 0], PAV = [K.PAVERS, 0, 3, 0];
export const A0 = 5.6, A1 = 20.4, B0 = 26.4, B1 = 39, CAFE = 18.6; // המסד בציר התחנה, וגובה רצפת בית הקפה מעל הדלת

/** המידות: W(a, b) → [x, z] · floor — רצפת הכניסה · door — קו הדלת · eye — העין בחלון בית הקפה, וכיוון העיר */
export function summitSite(world) {
  const st = planCablecar(world).top, W = st.W, da = (A0 + A1) / 2, [wx, wz] = W(da, B0), nx = -st.b[0], nz = -st.b[1];
  const floor = Math.round((heightAt(...W(da, B0 - 1.4)) + 0.16) * 100) / 100, low = Math.min(...[[A0, B0], [A1, B0], [A1, B1], [A0, B1]].map((q) => heightAt(...W(...q)))) - 1, e = W(A1 + 3, (B0 + B1) / 2);
  return { st, W, floor, low, ang: Math.atan2(st.a[1], st.a[0]), door: { wx, wz, nx, nz, x: wx + nx * 2, z: wz + nz * 2, y: floor, heading: (Math.atan2(-nx, nz) + Math.PI * 2) % (Math.PI * 2) }, eye: { x: e[0], z: e[1], y: floor + CAFE + 1.7 }, yaw: Math.atan2(st.a[0], -st.a[1]) };
}

export function buildSummit(env, S) {
  const { W, floor: Y, low, ang, st } = S, C = W((A0 + A1) / 2, (B0 + B1) / 2), g = env.geo(C[0], C[1], 'walls'), gr = env.geo(C[0], C[1], 'ground');
  const stone = col('#cdbd9c'), stoneD = col('#a8987a'), wood = col('#9a6236'), woodD = col('#7a4a28'), teal = col('#04514e'), tealL = col('#0b6a64'), sand = col('#f2d28e'), cream = col('#efe6d2'), dark = col('#2a2e32'), red = col('#b3261e'), glass = col('#86a9b8'), lamp = col('#ffe2a8');
  const box = (a, b, y, la, lb, h, c, par = PL, o) => { const p = W(a, b); g.box(p[0], y, p[1], la, lb, h, ang, c, par, o); }, P = (a, b, y) => { const p = W(a, b); return [p[0], y, p[1]]; };
  const Am = (A0 + A1) / 2, Bm = (B0 + B1) / 2, La = A1 - A0, Lb = B1 - B0, base = 5.0, T = Y + CAFE - 0.5;
  // המסד: אבן מסותתת עד הקרקע (הגבעה יורדת מאחור), קורת חול, וחלונות גבוהים לאולם
  box(Am, Bm, low, La, Lb, Y + base - low, stone, ASH, { topCol: stoneD, topPar: PL });
  box(Am, Bm, low, La + 0.5, Lb + 0.5, Y - 0.6 - low, stoneD, ASH); box(Am, Bm, Y + base, La + 0.7, Lb + 0.7, 0.36, sand); box(Am, Bm, Y + base + 0.36, La + 0.3, Lb + 0.3, 0.12, teal, MET);
  const GL = [K.CURTAIN, 9, 3.4, 22];
  for (const s of [-1, 1]) { box(Am + s * (La / 2 + 0.05), Bm, Y + 1.7, 0.16, 6.6, 2.7, glass, GL, { bays: 1.65 }); box(Am + s * (La / 2 + 0.12), Bm, Y + 1.5, 0.34, 7, 0.2, sand); box(Am + s * 5.4, B0 - 0.05, Y + 0.9, 2.2, 0.16, 3.0, glass, GL, { bays: 1.1 }); box(Am + s * 5.4, B0 - 0.1, Y + 0.72, 2.6, 0.32, 0.18, sand); }
  // הגוף: עץ עם פסים אנכיים, פינות אבן, ורצועת זכוכית לכל הגובה — שם עולה המעלית
  const hw = 4.3, y0 = Y + base + 0.4, H = T - y0;
  box(Am, Bm, y0, hw * 2, hw * 2, H, wood);
  for (let i = 0; i < 9; i++) { const u = -hw + 0.55 + (i * (hw * 2 - 1.1)) / 8; for (const s of [-1, 1]) { if (Math.abs(u) > 1.4) box(Am + s * (hw + 0.06), Bm + u, y0, 0.16, 0.24, H, woodD); box(Am + u, Bm + s * (hw + 0.06), y0, 0.24, 0.16, H, woodD); } }
  for (const s of [-1, 1]) for (const q of [-1, 1]) box(Am + s * hw, Bm + q * hw, y0, 0.9, 0.9, H, stone, ASH);
  for (const s of [-1, 1]) box(Am + s * (hw + 0.08), Bm, y0 + 0.2, 0.2, 2.1, H - 0.4, glass, [K.CURTAIN, 4, 3.4, 22], { bays: 1.05 });
  for (const k of [0.34, 0.68]) box(Am, Bm, y0 + H * k, hw * 2 + 0.5, hw * 2 + 0.5, 0.3, sand);
  // תמוכות אלכסוניות אל תיבת בית הקפה
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const a = P(Am + s * hw, Bm + q * hw, T - 4.6), b = P(Am + s * 7.4, Bm + q * 6.4, T); g.beam(...a, ...b, 0.42, woodD, PL); }
  // תיבת בית הקפה: רצפה בולטת, מעקה נמוך, זכוכית סביב, ועמודונים
  const ca = 8.6, cb = 7.6, yc = T + 0.5; box(Am, Bm, T - 0.1, ca * 2, cb * 2, 0.62, sand, PL, { bottom: true }); box(Am, Bm, yc, ca * 2 - 0.3, cb * 2 - 0.3, 0.7, tealL, PL);
  box(Am, Bm, yc + 0.7, ca * 2 - 0.5, cb * 2 - 0.5, 3.5, glass, [K.CURTAIN, 6, 4.2, 24], { bays: 2.1, noTop: true }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { box(Am + s * (ca - 0.2), Bm - cb + 0.3 + (i * (cb * 2 - 0.6)) / 4, yc, 0.26, 0.26, 4.2, cream); box(Am - ca + 0.3 + (i * (ca * 2 - 0.6)) / 4, Bm + s * (cb - 0.2), yc, 0.26, 0.26, 4.2, cream); }
  box(Am, Bm, T - 0.18, ca * 2 - 2, cb * 2 - 2, 0.08, lamp, LAMP, { noTop: true, bottom: true });
  // הגג: ארבעה שיפועים ירוקים כמו גג התחנה, קורת שפה, ארובת האח ותורן
  const yr = yc + 4.2, ra = ca + 1.3, rb = cb + 1.3, rh = 3.1; box(Am, Bm, yr - 0.05, ra * 2, rb * 2, 0.42, sand, PL, { bottom: true });
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => P(Am + s * ra, Bm + t * rb, yr + 0.37)), top = [P(Am - 2.2, Bm, yr + rh), P(Am + 2.2, Bm, yr + rh)];
  const face = (a, b, c, d) => { const cy = (a[1] + c[1]) / 2, v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; void cy; if (v[2] * w[0] - v[0] * w[2] >= 0) g.quadAuto(a, b, c, d, teal, MET); else g.quadAuto(a, d, c, b, teal, MET); };
  face(q[0], q[1], top[1], top[0]); face(q[2], q[3], top[0], top[1]); face(q[1], q[2], top[1], top[1]); face(q[3], q[0], top[0], top[0]);
  box(Am - 4.6, Bm + 3.2, yr + 0.6, 1.5, 1.3, 3.4, stone, ASH, { topCol: dark }); box(Am - 4.6, Bm + 3.2, yr + 4.0, 1.8, 1.6, 0.22, sand);
  { const p = P(Am + 2.2, Bm, 0); g.cyl(p[0], yr + rh - 0.1, p[2], 0.09, 0.05, 3.2, 8, cream, PL); g.box(p[0], yr + rh + 3.0, p[2], 0.34, 0.34, 0.34, 0, col('#ff2a1a'), LAMP); }
  // רחבה קטנה מהרחבה הגדולה אל הדלת, צמודה לקרקע, ושני פנסי אבן
  const up = (a, b, c, d, k, par) => { const n = (c[0] - a[0]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[0] - b[0]); if (n < 0) gr.quadAuto(a, b, c, d, k, par); else gr.quadAuto(a, d, c, b, k, par); }, on = (a, b) => { const p = W(a, b); return [p[0], heightAt(p[0], p[1]) + 0.15, p[1]]; };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const a = Am - 3.5 + i * 1.4, b = B0 - 4.2 + j * 1.45; up(on(a, b), on(a + 1.4, b), on(a + 1.4, b + 1.45), on(a, b + 1.45), col('#d8c49c'), PAV); }
  for (const s of [-1, 1]) { const [x, z] = W(Am + s * 3.6, B0 - 3.6), y = heightAt(x, z); g.box(x, y - 0.3, z, 0.6, 0.6, 1.3, ang, stone, ASH); g.box(x, y + 1.0, z, 0.42, 0.42, 0.42, ang, lamp, LAMP); g.box(x, y + 1.42, z, 0.66, 0.66, 0.1, ang, teal, PL); env.addCollider({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, h: 1.5, id: 'summit-lamp', y0: y - 0.2, y1: y + 1.5 }); }
  // השלטים: "קפה הפסגה" אל העיר, אל הרחבה ואל הדרך, והלוגו של הרכבל על המסד
  const sign = (a, b, na, nb, y, w, h, draw) => { const p = W(a, b), nx = st.a[0] * na + st.b[0] * nb, nz = st.a[1] * na + st.b[1] * nb; env.signBoard && env.signBoard.add(env.signBoard.cell(1024, Math.round((1024 * h) / w), draw, 512), new S.THREE.PlaneGeometry(w, h), p[0], y, p[1], Math.atan2(nx, nz), [0.35, 1.0]); };
  const name = (x, w, h) => { x.fillStyle = '#0b4c47'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F2D28E'; x.lineWidth = h * 0.05; x.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#FFF4DA'; x.font = `900 ${h * 0.6}px Rubik, "Arial Hebrew", Arial, sans-serif`; x.fillText('קפה הפסגה', w / 2, h * 0.53); };
  sign(Am + ra + 0.05, Bm, 1, 0, yr + 0.95, 8.6, 1.5, name); sign(Am, Bm - rb - 0.05, 0, -1, yr + 0.95, 8.6, 1.5, name); for (const s of [-1, 1]) box(Am + s * 3.6, Bm - rb + 0.1, yr + 0.3, 0.16, 0.16, 1.3, dark); for (const s of [-1, 1]) box(Am + ra - 0.1, Bm + s * 3.6, yr + 0.3, 0.16, 0.16, 1.3, dark);
  const cx = W(A1 + 0.06, Bm); void cx; sign(A1 + 0.45, Bm, 1, 0, Y + base + 0.95, 5.6, 0.95, name);
  const ring = [W(A0, B0), W(A1, B0), W(A1, B1), W(A0, B1)], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: yr + 3 - low, id: 'summit-cafe', y0: low, y1: yr + 3, exact: true }, ring);
  void red;
}

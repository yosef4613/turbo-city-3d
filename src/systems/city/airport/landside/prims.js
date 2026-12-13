// הצד של העיר — אבני בניין לגאומטריה (בגאומטריית האריחים של city, בלי קריאות ציור נוספות): לוחות ריצוף עם שפה,
// דיסקים, ספסלים, בולארדים, עמודים, גגונים. כל הפונקציות מקבלות g = env.geo(x, z, שכבה) ומוסיפות משולשים.
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { flatRect, stripe } from '../util.js';

export const PL = [K.PLAIN, 0, 3, 0];
export const MET = [K.METAL, 1, 3, 0];
export const GLOW = [K.GLOW, 0, 3, 0];
export const LAMPK = [K.LAMP, 0, 3, 0];
export const GLS = [K.GLASS, 5, 4.2, 0];
export const PAV = [K.PAVERS, 0, 3, 0];
export const ASP = [K.ASPHALT, 0, 3, 0];
export const CON = [K.CONCRETE, 0, 3, 0];
export const GRS = [K.GRASS, 0, 3, 0];
export const CRB = [K.CURB, 0, 3, 0];
export const MARK = [K.MARK, 0, 3, 0];

export const C = {
  pavers: col('#BDB6A8'), paversD: col('#a29b8d'), stone: col('#CDBB98'), curb: col('#D6D0C3'), asphalt: col('#383b3f'), asphaltL: col('#43474c'),
  concrete: col('#B8B3AA'), grass: col('#6F9A4E'), grassD: col('#5b8741'), white: col('#EDEDE6', 1.02), yellow: col('#F2C230'), red: col('#C8312B'),
  steel: col('#C9CDD0'), steelD: col('#8E9499'), dark: col('#2a2d30'), black: col('#1c1d1f'), glass: col('#9fc3d6'), cream: col('#E9E4DA'),
  blue: col('#1f4f8a'), teal: col('#0d6b73'), bronze: col('#7d6a52'), planter: col('#8a7f6e'), soil: col('#4b3a2a'), water: col('#3fa3c2'),
};

// לוח שטוח (מלבן) עם שפה אנכית סביבו: פני העליון ב-y, הצלעות יורדות עד yBase (אם נתון). edges: [N,E,S,W] — אילו צלעות לבנות
export function slab(g, x0, z0, x1, z1, y, colr, par, yBase = null, curbCol = C.curb, edges = [1, 1, 1, 1], cell = 48) {
  flatRect(g, x0, z0, x1, z1, y, colr, par, cell);
  if (yBase == null || y - yBase < 0.01) return;
  const h = y - yBase;
  const side = (ax, az, bx, bz, nx, nz) => {
    g.quad([ax, yBase, az], [bx, yBase, bz], [bx, y, bz], [ax, y, az], [nx, 0, nz], curbCol, [0, 0], [1, 0], [1, h], [0, h], CRB);
  };
  // כל הצלעות מבחוץ (נגד כיוון השעון מהצד של הנורמל)
  if (edges[0]) side(x1, z0, x0, z0, 0, -1);    // צפון
  if (edges[1]) side(x1, z1, x1, z0, 1, 0);     // מזרח
  if (edges[2]) side(x0, z1, x1, z1, 0, 1);     // דרום
  if (edges[3]) side(x0, z0, x0, z1, -1, 0);    // מערב
}

// דיסק שטוח (מניפה) — מרכז, רדיוס, גובה
export function disc(g, cx, cz, r, y, colr, par, seg = 28) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    g.tri([cx, y, cz], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], par);
  }
}

// טבעת שטוחה (בין r0 ל-r1) — מדרך עגול, שפת מזרקה
export function annulus(g, cx, cz, r0, r1, y, colr, par, seg = 32) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    g.quad([cx + c0 * r1, y, cz + s0 * r1], [cx + c1 * r1, y, cz + s1 * r1], [cx + c1 * r0, y, cz + s1 * r0], [cx + c0 * r0, y, cz + s0 * r0], [0, 1, 0], colr, [0, 0], [0, 0], [0, 0], [0, 0], par);
  }
}

// קופסה מיושרת-צירים לפי פינות (x0..x1, z0..z1) מ-yb בגובה h
export function block(g, x0, z0, x1, z1, yb, h, colr, par = PL, opts = {}) {
  g.box((x0 + x1) / 2, yb, (z0 + z1) / 2, x1 - x0, z1 - z0, h, 0, colr, par, opts);
}

// ספסל: מושב + משענת + רגליים. ang — כיוון הציר הארוך (0 = לאורך x); הגב מול הכיוון ‎+nz (בציר המקומי)
export function bench(g, x, y, z, len = 1.8, ang = 0, wood = col('#8a5a34'), frame = C.steelD) {
  g.box(x, y + 0.42, z, len, 0.46, 0.06, ang, wood, PL);
  const c = Math.cos(ang), s = Math.sin(ang);
  const lz = -0.22;
  g.box(x - s * lz, y + 0.66, z + c * lz, len, 0.05, 0.38, ang, wood, PL);          // משענת
  for (const k of [-0.42, 0.42]) {
    const px = x + c * len * k, pz = z + s * len * k;
    g.box(px, y, pz, 0.06, 0.4, 0.44, ang, frame, PL);
  }
}

// בולארד
export function bollard(g, x, y, z, h = 0.8, colr = C.steel) {
  g.cyl(x, y, z, 0.12, 0.12, h, 8, colr, PL, { noTop: false });
  g.cyl(x, y + h - 0.06, z, 0.125, 0.125, 0.06, 8, col('#F2C230'), PL);
}

// עמוד דק
export function post(g, x, y0, z, h, r = 0.07, colr = C.steel) {
  g.cyl(x, y0, z, r, r, h, 8, colr, MET);
}

// מעקה/קו עמודים: בין שתי נקודות — עמוד כל step ומאחז בגובה h
export function railing(g, ax, az, bx, bz, y, h = 1.0, step = 2.4, colr = C.steelD) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step));
  for (let i = 0; i <= n; i++) g.cyl(ax + ((bx - ax) * i) / n, y, az + ((bz - az) * i) / n, 0.035, 0.035, h, 6, colr, MET);
  g.beam(ax, y + h, az, bx, y + h, bz, 0.06, colr, MET);
  g.beam(ax, y + h * 0.5, az, bx, y + h * 0.5, bz, 0.04, colr, MET);
}

// פס צבוע על הקרקע — קיצור
export const line = (g, ax, az, bx, bz, w, y, colr, ext = 0) => stripe(g, ax, az, bx, bz, w, y, colr, ext);

// סימון חניה: מלבן (קווי U) — x,z מרכז הבסיס, כיוון הרכב h (0 = צפון), רוחב w, עומק d
export function stallLines(g, s, w, d, y, colr = C.white) {
  const c = Math.sin(s.h), v = -Math.cos(s.h);   // כיוון הרכב (קדימה)
  const rx = Math.cos(s.h), rz = Math.sin(s.h);  // ימינה
  const bx = s.x - c * d / 2, bz = s.z - v * d / 2;    // מאחור (קצה המקום)
  const fx = s.x + c * d / 2, fz = s.z + v * d / 2;    // מקדימה (קצה השביל)
  // שני הקווים הצדדיים
  for (const k of [-1, 1]) stripe(g, bx + rx * k * w / 2, bz + rz * k * w / 2, fx + rx * k * w / 2, fz + rz * k * w / 2, 0.1, y, colr);
}

/** פס רב־צבע (ריבועים) לשער/מחסום: מ-(ax,az) ל-(bx,bz) בגובה y — פסים אדום/לבן באורך seg */
export function candyBeam(g, ax, ay, az, bx, by, bz, t, seg, c1 = C.red, c2 = C.white) {
  const L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.round(L / seg));
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n;
    g.beam(ax + (bx - ax) * a, ay + (by - ay) * a, az + (bz - az) * a, ax + (bx - ax) * b, ay + (by - ay) * b, az + (bz - az) * b, t, i % 2 ? c2 : c1, PL);
  }
}

// צינור/קיר אנכי (מעגל) עם נורמלים פנימה או החוצה — קיר פנימי של מזרקה/עציץ
export function tube(g, cx, cz, r, y0, y1, colr, par, seg = 28, inward = false) {
  const h = y1 - y0;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const am = (a0 + a1) / 2, n = inward ? [-Math.cos(am), 0, -Math.sin(am)] : [Math.cos(am), 0, Math.sin(am)];
    if (inward) g.quad([x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z1], n, colr, [0, 0], [1, 0], [1, h], [0, h], par);
    else g.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], n, colr, [0, 0], [1, 0], [1, h], [0, h], par);
  }
}

// איש (גוף בלוקי, ללא פרצוף): אדם בוגר, גברי — חולצה, מכנסיים, ראש, כובע. ang — לאן הוא פונה (0 = ציר ‎+z המקומי → עולם ‎+Z)
// shirt/trousers/skin/hat — צבעי hex. h — גובה (מ')
export function man(g, x, y, z, ang, shirt = '#2f5b9a', trousers = '#2b2e33', hat = null, h = 1.76, skin = '#c99673', bag = false) {
  const k = h / 1.76, c = Math.cos(ang), s = Math.sin(ang);
  const L = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
  const part = (lx, lz, w, d, y0, hh, colr, par = PL) => { const p = L(lx, lz); g.box(p[0], y + y0 * k, p[1], w * k, d * k, hh * k, ang, colr, par); };
  part(-0.12, 0, 0.17, 0.22, 0, 0.82, col(trousers));
  part(0.12, 0, 0.17, 0.22, 0, 0.82, col(trousers));
  part(0, 0, 0.46, 0.26, 0.82, 0.62, col(shirt));
  part(-0.3, 0, 0.12, 0.16, 0.86, 0.56, col(shirt));
  part(0.3, 0, 0.12, 0.16, 0.86, 0.56, col(shirt));
  part(0, 0, 0.22, 0.22, 1.44, 0.26, col(skin));
  if (hat) part(0, 0, 0.26, 0.26, 1.66, 0.1, col(hat));
  if (bag) part(0.5, 0.05, 0.4, 0.26, 0.0, 0.56, col('#33415c'));     // מזוודה בצד
}

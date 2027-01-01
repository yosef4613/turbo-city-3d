// שירותי הקרקע — הדגמים: 14 הכלים והחלקים הנעים שלהם. כל דגם נבנה פעמיים מאותו קוד: קרוב (b.hi) ורחוק (שם + '~') ומרוחק מאוד (שם + '^').
// המידות — VEH ב-plan.js. ‎-Z קדימה, ‎+X ימינה, y=0 הקרקע.
import { C, M } from './kit.js';
import { VEH } from './plan.js';
import { REG, FLOOR } from './atlas.js';

export const DIM = { ...{ water: { L: 7.0, W: 2.4, H: 2.9 }, lav: { L: 6.5, W: 2.3, H: 2.7 }, clean: { L: 8.0, W: 2.5, H: 3.4 }, loader: { L: 9.5, W: 3.6, H: 2.6 }, crew: { L: 6.0, W: 2.1, H: 2.6 } }, ...VEH };

// ---------- חלקים משותפים ----------
/** תא נהג של משאית: חזית קמורה, שמשה עם נהג, דלתות, מראות, פגוש, פנסים ומדרגה.
 *  z — הקצה הקדמי, w רוחב, y0 תחתית הגוף, yt הגג, len אורך, col צבע, low — צבע החלק התחתון */
function cab(b, { z, w, y0, yt, len, col = C.white, low = C.navy, beacon = true, num = true }) {
  const zb = z + len, h = yt - y0, ym = y0 + h * 0.47, sl = 0.24, hw = w / 2, tw = (y) => 1 - 0.07 * Math.max(0, (y - ym) / (yt - ym));
  b.prof([[zb, y0], [z + 0.07, y0], [z, y0 + 0.16], [z, ym], [z + sl, yt - 0.2], [z + sl + 0.11, yt - 0.05], [z + sl + 0.3, yt], [zb - 0.08, yt], [zb, yt - 0.08]], w, col, 0.09, 0, tw);
  const G = (y) => z + sl * (y - ym) / (yt - 0.2 - ym), a = ym + 0.03, c = yt - 0.24, xa = hw - 0.1, xc = hw * tw(c) - 0.1;
  b.patch([[xa, a, G(a) - 0.012], [-xa, a, G(a) - 0.012], [-xc, c, G(c) - 0.012], [xc, c, G(c) - 0.012]], C.glass, [0, 0.3, -1], 'wind');
  for (const sd of [-1, 1]) {
    const S = sd > 0 ? 'R' : 'L', X = sd * (hw + 0.007), Xt = sd * (hw * tw(c) + 0.009), za = z + 0.2, zc = z + sl + 0.13, ze = zb - 0.3;
    const pf = [X, a, za], pb = [X, a, ze], tb = [Xt, c + 0.03, ze], tf = [Xt, c + 0.03, zc];
    b.patch(sd > 0 ? [pb, pf, tf, tb] : [pf, pb, tb, tf], C.glass, [sd, 0.1, 0], sd < 0 ? 'sideD' : 'sideE');
    b.quad(S, X, z + 0.1, zb - 0.03, y0 + 0.02, y0 + 0.2, low);
    b.quad(S, sd * (hw + 0.006), z + 0.16, zb - 0.06, ym - 0.17, ym - 0.12, C.orange);
    if (b.hi) {
      for (const q of [z + 0.16, zb - 0.22]) b.quad(S, X + sd * 0.003, q, q + 0.014, y0 + 0.02, a, C.trim, null, M.flat);       // תפרי הדלת
      b.box(X + sd * 0.012, ym - 0.09, zb - 0.42, 0.03, 0.045, 0.15, C.dark);                                               // ידית
      b.pipe([[sd * (hw - 0.02), yt - 0.28, z + 0.3], [sd * (hw + 0.1), yt - 0.3, z + 0.08]], 0.035, C.dark);
      b.quad(S, X + sd * 0.004, z + 0.34, zb - 0.28, y0 + 0.3, y0 + 0.48, col, 'brand');
      b.cbox(sd * (hw - 0.1), y0 - 0.26, z + len * 0.3, 0.3, 0.05, 0.42, C.trim, 0.02); b.pipe([[sd * (hw - 0.06), ym + 0.1, zb - 0.1], [sd * (hw + 0.035), ym + 0.08, zb - 0.1], [sd * (hw + 0.035), y0 + 0.25, zb - 0.1]], 0.03, C.chrome);
    }
    b.cbox(sd * (hw + 0.11), yt - 0.74, z + 0.06, 0.09, 0.44, 0.15, C.dark, 0.03); b.quad('B', z + 0.142, sd * (hw + 0.11) - 0.036, sd * (hw + 0.11) + 0.036, yt - 0.71, yt - 0.34, C.chrome);
    const x0 = sd * (hw - 0.34) - 0.2, x1 = sd * (hw - 0.34) + 0.2;
    b.quad('F', z - 0.012, x0, x1, y0 + 0.2, y0 + 0.4, C.lamp, 'lamps', M.head);
  }
  b.cbox(0, y0 - 0.24, z + 0.04, w * 0.99, 0.32, 0.3, C.trim, 0.06, true);                                                  // פגוש
  b.quad('F', z - 0.116, -0.26, 0.26, y0 - 0.14, y0 - 0.02, C.plate, 'plate');
  b.quad('F', z - 0.008, -hw + 0.6, hw - 0.6, y0 + 0.17, y0 + 0.47, C.dark, 'grille');
  if (b.hi) {
    b.quad('F', z - 0.012, -0.55, 0.55, ym - 0.215, ym - 0.045, col, 'brand');
    for (const x of [-0.42, 0.22]) b.rod([x, a + 0.01, G(a) - 0.03], [x + 0.34, a + 0.34, G(a + 0.34) - 0.03], 0.022, C.black, 3);
    b.cbox(0, yt - 0.16, z + sl - 0.06, w * 0.84, 0.06, 0.26, C.dark, 0.02);                                                // סוכך שמש
    for (const sd of [-1, 1]) b.cyl(sd * (hw - 0.3), y0 - 0.09, z - 0.115, 0.055, 0.02, 'z', C.lamp, 8, 3, M.head);
  }
  if (num) b.num('B', zb + 0.005, 0, yt - 0.5, 0.3, col);
  if (beacon) { b.cbox(0, yt - 0.01, z + len * 0.58, w * 0.52, 0.05, 0.2, C.dark, 0.02); for (const x of [-w * 0.21, w * 0.21]) b.beacon(x, yt + 0.03, z + len * 0.58, 0.95); }
}
/** שלדה: קורות, ארגז מצברים, מכל סולר וצמיג רזרבי */
function frame(b, z0, z1, y = 0.56) {
  if (!b.hi) return b.box(0, y, (z0 + z1) / 2, 0.95, 0.24, z1 - z0, C.black);
  for (const sd of [-1, 1]) b.box(sd * 0.42, y, (z0 + z1) / 2, 0.11, 0.24, z1 - z0, C.black);
  for (let z = z0 + 0.5; z < z1; z += 1.1) b.box(0, y + 0.05, z, 0.84, 0.14, 0.09, C.black);
}
/** ירכתיים: פגוש עם פסים, פנסים ולוחית */
function rear(b, z, w, y) {
  b.cbox(0, y - 0.16, z - 0.07, w, 0.3, 0.16, C.trim, 0.03);
  b.quad('B', z + 0.018, -w / 2 + 0.44, w / 2 - 0.44, y - 0.14, y - 0.02, C.white, 'hazR');
  for (const sd of [-1, 1]) b.quad('B', z + 0.02, sd * (w / 2 - 0.235) - 0.19, sd * (w / 2 - 0.235) + 0.19, y - 0.13, y + 0.06, C.tail, sd < 0 ? 'tailL' : 'tailR', M.tail);
  b.quad('B', z + 0.022, -0.24, 0.24, y, y + 0.115, C.plate, 'plate');
}
/** סולם אנכי על הדופן האחורי */
function ladder(b, x, z, y0, y1, w = 0.36) { for (const sd of [-1, 1]) b.pipe([[x + sd * w / 2, y0, z], [x + sd * w / 2, y1, z], [x + sd * w / 2, y1 + 0.02, z - 0.3]], 0.045, C.alu, 5); if (b.hi) for (let y = y0 + 0.12; y < y1; y += 0.27) b.rod([x - w / 2, y, z], [x + w / 2, y, z], 0.035, C.alu); }
/** גלגלת צינור: תוף עם צינור מלופף, דפנות וארכובה. ציר x */
function reel(b, x, y, z, r, w, hose = C.hose, sd = -1) {
  b.cyl(x, y, z, r * 0.8, w * 0.9, 'x', hose, 14, 0, M.rubber);
  if (b.hi) for (let k = 0; k < 5; k++) b.cyl(x + (k - 2) * w * 0.17, y, z, r * 0.84, w * 0.1, 'x', hose, 14, 0, M.rubber);
  for (const e of [-1, 1]) { b.cyl(x + e * w / 2, y, z, r, 0.03, 'x', C.yellow, 16); }
  if (b.hi) { b.cyl(x + sd * (w / 2 + 0.05), y, z, 0.07, 0.1, 'x', C.trim, 8); b.rod([x + sd * (w / 2 + 0.09), y, z], [x + sd * (w / 2 + 0.09), y + r * 0.6, z], 0.03, C.chrome); }
}
/** מעקה בטיחות צהוב סביב מלבן; open — צד פתוח */
function rail(b, x0, x1, z0, z1, y, h, color = C.yellow, open = '') {
  const S = { F: [[x0, z0], [x1, z0]], R: [[x1, z0], [x1, z1]], B: [[x1, z1], [x0, z1]], L: [[x0, z1], [x0, z0]] };
  for (const [k, [p, q]] of Object.entries(S)) { if (open.includes(k)) continue; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.1)); for (const e of [h, h * 0.52]) b.rod([p[0], y + e, p[1]], [q[0], y + e, q[1]], e === h ? 0.05 : 0.04, color, 5); for (let i = 0; i <= n; i++) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; b.rod([x, y, z], [x, y + h, z], 0.048, color, 5); } }
}



const treadUv = () => { const r = REG.tread; return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; };
const BUS_DOORS = [-2.5, 0, 2.4];
/** כנף דלת של אוטובוס: זכוכית במסגרת כהה */
function leaf(b, S, x, z) { b.quad(S, x, z - 0.345, z + 0.345, 0.44, 2.58, C.dark, null, M.matte); b.quad(S, x + Math.sign(x) * 0.006, z - 0.3, z + 0.3, 1.02, 2.5, C.glass, 'sideE'); b.quad(S, x + Math.sign(x) * 0.006, z - 0.3, z + 0.3, 0.52, 0.98, C.white); b.quad(S, x + Math.sign(x) * 0.01, z + 0.16, z + 0.2, 1.05, 1.9, C.yellow, null, M.matte); }
const rodrail = (b, x, z0, z1, y, h) => { b.pipe([[x, y, z0], [x, y + h, z0 + 0.05], [x, y + h, z1 - 0.05], [x, y, z1]], 0.045, C.chrome, 6); b.rod([x, y, (z0 + z1) / 2], [x, y + h, (z0 + z1) / 2], 0.04, C.chrome, 5); };
/** משאית עם תא מתרומם (קייטרינג, ניקיון): שלדה, תא נהג, רגלי ייצוב, בוכנות */
function lifter(b, L, W, col, name, ytop) {
  const F = -L / 2, B = L / 2;
  frame(b, F + 0.5, B - 0.1, 0.62);
  cab(b, { z: F + 0.13, w: W - 0.24, y0: 0.72, yt: ytop + 0.34 > 2.3 ? 2.3 : 2.24, len: 1.62, low: col });
  b.cbox(0, 0.98, (F + 1.95 + B) / 2, W * 0.95, 0.13, B - F - 2.05, C.trim, 0.03);
  for (const sd of [-1, 1]) {
    const S = sd > 0 ? 'R' : 'L';
    b.cbox(sd * (W / 2 - 0.27), 0.5, 0.35, 0.46, 0.44, 1.5, C.white2, 0.05); b.quad(S, sd * (W / 2 - 0.034), -0.3, 1.0, 0.58, 0.84, C.white2, name === 'clean' ? 'brand' : 'brand');
    for (const z of [F + 2.25, B - 0.62]) { b.cyl(sd * (W / 2 - 0.1), 0.62, z, 0.075, 0.62, 'y', C.yellow, 8); b.cyl(sd * (W / 2 - 0.1), 0.24, z, 0.05, 0.3, 'y', C.chrome, 7); b.cyl(sd * (W / 2 - 0.1), 0.1, z, 0.18, 0.05, 'y', C.trim, 10); }
    if (b.hi) { b.rod([sd * 0.55, 1.12, 2.3], [sd * 0.55, 1.18, 0.4], 0.12, C.trim, 7); b.rod([sd * 0.55, 1.14, 0.9], [sd * 0.55, 1.2, -0.8], 0.075, C.chrome, 7); b.box(sd * (W / 2 - 0.03), 0.84, 0.35, 0.03, 0.05, 0.16, C.chrome); for (const z of [-0.2, 1.4, B - 0.3]) b.quad(S, sd * (W * 0.475 + 0.006), z, z + 0.1, 1.02, 1.08, C.orange, null, M.mark); }
  }
  rear(b, B, W * 0.95, 0.72);
  b.axles([F + 1.05, B - 1.6], W, 0.46, 0.26, { steer: [0], dual: [1] });
  b.soil(0.55, 1.1);
}
/** התא המתרומם: z מ-zf עד zb, במה ומעקה מקדימה, דלתות תריס */
function liftBox(b, { w, h, zf, zb, col, reg }) {
  b.cbox(0, 0, (zf + zb) / 2, w, h, zb - zf, C.white, 0.07);
  for (const sd of [-1, 1]) {
    const S = sd > 0 ? 'R' : 'L', X = sd * (w / 2 + 0.006), zm = (zf + zb) / 2, n = 4;
    for (let k = 0; k < n; k++) { const a = zf + 0.14 + (zb - zf - 0.28) * k / n, c = zf + 0.14 + (zb - zf - 0.28) * (k + 1) / n; b.quad(S, X - sd * 0.002, a, c, 0.1, h * 0.36, C.white, 'ribs'); if (b.hi) b.quad(S, X - sd * 0.002, a, c, h * 0.83, h - 0.1, C.white, 'ribs'); }
    b.quad(S, X, zf + 0.1, zb - 0.1, h * 0.38, h * 0.8, col); b.quad(S, X + sd * 0.005, zm - 1.05, zm + 1.05, h * 0.45, h * 0.74, col, reg); b.quad(S, X + sd * 0.003, zf + 0.1, zb - 0.1, h * 0.355, h * 0.38, C.orange);
    b.num(S, X + sd * 0.006, sd > 0 ? zf + 0.55 : zb - 0.55, h * 0.5, 0.3, C.white);
    b.cbox(sd * (w / 2 - 0.02), 0.0, zm, 0.06, 0.09, zb - zf, C.trim, 0.02);
    if (b.hi) for (const e of [zf + 0.05, zb - 0.05]) b.cbox(sd * (w / 2 - 0.02), 0, e, 0.07, h - 0.03, 0.09, C.white2, 0.02);
  }
  b.quad('F', zf - 0.006, -w * 0.37, w * 0.37, 0.12, h - 0.2, C.white2, 'shutter'); b.quad('B', zb + 0.006, -w * 0.4, w * 0.4, 0.1, h - 0.22, C.white2, 'shutter');
  for (const sd of [-1, 1]) b.quad('B', zb + 0.008, sd * (w / 2 - 0.09) - 0.05, sd * (w / 2 - 0.09) + 0.05, h - 0.3, h - 0.1, C.tail, null, M.tail);
  b.box(0, 0, zf - 0.53, w - 0.14, 0.1, 1.04, C.alu); b.quad('T', 0.104, -w / 2 + 0.1, w / 2 - 0.1, zf - 1.02, zf - 0.02, C.alu, 'tread'); b.box(0, -0.02, zf - 1.07, w - 0.2, 0.15, 0.08, C.black, M.rubber);
  for (const sd of [-1, 1]) { const x = sd * (w / 2 - 0.1); b.pipe([[x, 0.1, zf - 0.03], [x, 1.14, zf - 0.03], [x, 1.14, zf - 0.98], [x, 0.1, zf - 0.98]], 0.05, C.yellow, 5); b.rod([x, 0.62, zf - 0.03], [x, 0.62, zf - 0.98], 0.045, C.yellow, 5); }
  b.cbox(0, h - 0.02, zb - 1.3, 1.2, 0.2, 1.0, C.white2, 0.06); if (b.hi) { b.cyl(0, h + 0.19, zb - 1.3, 0.34, 0.03, 'y', C.dark, 12); b.box(0, h - 0.13, zf - 0.03, 1.0, 0.05, 0.06, C.lamp, M.work); }
  b.soil(0.75, 0.5);
}

// ---------- הכלים ----------
const V = {
  // משאית מי שתייה: מכל נירוסטה מלבני־מעוגל, ארון שירות מאחור עם גלגלת כחולה, שעונים וידיות, סולם ומעבר למעלה
  water(b) {
    const { L, W } = DIM.water, F = -L / 2, B = L / 2, z0 = F + 2.02, z1 = B - 1.12, cy = 1.82, rx = W / 2 - 0.05, ry = 0.84;
    frame(b, F + 0.5, B - 0.1);
    cab(b, { z: F + 0.13, w: W - 0.24, y0: 0.74, yt: 2.5, len: 1.72 });
    const st = [[z0, 0.84], [z0 + 0.1, 0.96], [z0 + 0.24, 1], [z1 - 0.24, 1], [z1 - 0.1, 0.96], [z1, 0.84]];
    b.barrel(b.hi ? st : [st[0], st[2], st[3], st[5]], cy, rx, ry, C.chrome, 0, 0.42, 0, M.alu);
    if (b.hi) for (const z of [z0 + 0.34, z1 - 0.34]) b.barrel([[z - 0.045, 1.006], [z - 0.03, 1.016], [z + 0.03, 1.016], [z + 0.045, 1.006]], cy, rx + 0.006, ry, C.trim, 0, 0.42, 0, M.chrome, 0);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (rx + 0.006), zm = (z0 + z1) / 2;
      b.quad(S, X, z0 + 0.44, z1 - 0.44, cy - 0.24, cy + 0.3, C.white);                                                    // לוח השם
      b.quad(S, X + sd * 0.005, zm - 1.02, zm + 1.02, cy - 0.16, cy + 0.23, C.white, 'water');
      b.quad(S, X, z0 + 0.44, z1 - 0.44, cy - 0.33, cy - 0.24, C.blue);
      b.num(S, X + sd * 0.005, sd > 0 ? z0 + 0.5 - 0.04 + 0.2 : z1 - 0.66, cy - 0.06, 0.24, C.white);
      // ארגזי צד וחצאית
      b.cbox(sd * (W / 2 - 0.25), 0.5, z0 + 0.62, 0.44, 0.46, 0.95, C.navy, 0.04); b.cbox(sd * (W / 2 - 0.25), 0.5, z1 - 2.1 + 0.0, 0.44, 0.46, 0.1, C.trim, 0.03);
      b.box(sd * (W / 2 - 0.09), 0.93, (z0 + z1) / 2, 0.1, 0.09, z1 - z0, C.trim);
      if (b.hi) { const q = sd * (W / 2 - 0.025); b.box(q, 0.7, z0 + 0.62, 0.03, 0.05, 0.16, C.chrome); for (const e of [z0 + 0.2, z0 + 1.04]) b.quad(S, q + sd * 0.0, e - 0.03, e + 0.03, 0.56, 0.62, C.orange, null, M.mark); }
    }
    b.cyl(W / 2 + 0.0, 0.72, -0.86, 0.07, 0.1, 'x', C.chrome, 9); b.cyl(W / 2 + 0.05, 0.72, -0.86, 0.045, 0.1, 'x', '#1c62ad', 8);                     // חיבור הצינור בצד ימין
    // המעבר שעל המכל, מכסי המילוי והמעקה
    b.box(0, cy + ry - 0.005, (z0 + z1) / 2, 0.74, 0.035, z1 - z0 - 0.5, C.alu); b.quad('T', cy + ry + 0.034, -0.35, 0.35, z0 + 0.3, z1 - 0.3, C.alu, 'tread');
    for (const z of [z0 + 0.75, z1 - 0.85]) { b.cyl(0, cy + ry + 0.06, z, 0.25, 0.09, 'y', C.chrome, 12); if (b.hi) b.rod([-0.3, cy + ry + 0.12, z], [0.3, cy + ry + 0.12, z], 0.035, C.trim); }
    if (b.hi) for (const sd of [-1, 1]) { b.pipe([[sd * 0.44, cy + ry - 0.02, z0 + 0.25], [sd * 0.44, cy + ry + 0.16, z0 + 0.3], [sd * 0.44, cy + ry + 0.16, z1 - 0.3], [sd * 0.44, cy + ry - 0.02, z1 - 0.25]], 0.035, C.yellow, 5); }
    // ארון השירות האחורי: גוף, גומחה פתוחה, גלגלת, לוח שעונים, ברזים
    const zs = z1 + 0.06, ze = B - 0.12, yb = 0.8, yt = 2.32;
    b.cbox(0, yb, zs + 0.17, W - 0.12, yt - yb, 0.3, C.white, 0.04);                                                       // הגב
    for (const sd of [-1, 1]) b.cbox(sd * (W / 2 - 0.1), yb, (zs + ze) / 2 + 0.1, 0.08, yt - yb, ze - zs - 0.1, C.white, 0.025); // הצדדים
    b.cbox(0, yt - 0.02, (zs + ze) / 2 + 0.06, W - 0.1, 0.09, ze - zs + 0.06, C.white, 0.03); b.box(0, yb - 0.05, (zs + ze) / 2 + 0.06, W - 0.12, 0.07, ze - zs, C.alu);
    const zi = zs + 0.33;
    b.quad('B', zi, -W / 2 + 0.16, W / 2 - 0.16, yb + 0.02, yt - 0.04, C.trim);
    reel(b, -0.5, yb + 0.52, zi + 0.34, 0.4, 0.5, '#1c62ad');
    b.quad('B', zi + 0.012, 0.06, 0.98, yb + 0.86, yb + 1.32, C.trim, 'panel');
    if (b.hi) {
      for (const [x, c] of [[0.22, C.chrome], [0.52, C.chrome], [0.82, C.red]]) { b.pipe([[x, yb + 0.02, zi + 0.2], [x, yb + 0.5, zi + 0.2], [x, yb + 0.58, zi + 0.02]], 0.085, C.chrome, 7); b.cyl(x, yb + 0.36, zi + 0.2, 0.075, 0.07, 'y', C.trim, 8); b.rod([x - 0.09, yb + 0.36, zi + 0.28], [x + 0.09, yb + 0.36, zi + 0.28], 0.035, c); }
      b.quad('B', zi + 0.012, 0.14, 0.44, yb + 0.62, yb + 0.8, C.white, 'drop');
      b.box(0.3, yt - 0.11, ze - 0.06, 1.2, 0.045, 0.09, C.lamp, M.work);                                                  // תאורת הארון
      for (const sd of [-1, 1]) b.quad(sd > 0 ? 'R' : 'L', sd * (W / 2 - 0.055), zs + 0.12, ze - 0.06, yb + 0.12, yb + 0.3, C.white, 'hazY');
    }
    b.quad('B', ze + 0.155, -W / 2 + 0.1, W / 2 - 0.1, yt - 0.01, yt + 0.06, C.orange);
    rear(b, B, W - 0.1, 0.66); ladder(b, W / 2 - 0.34, B - 0.02, 0.62, 2.62);
    b.beacon(-W / 2 + 0.35, yt + 0.06, ze - 0.12, 0.85);
    b.axles([F + 1.12, B - 1.62], W, 0.46, 0.26, { steer: [0], dual: [1] });
    b.soil(0.55, 1.15);
  },
  // משאית שפכים: מכל כחול כהה עם פסי חיזוק, צינור עבה בתעלת צד, ומאחור במה שעולה (lavlift) עם העובד
  lav(b) {
    const { L, W } = DIM.lav, F = -L / 2, B = L / 2, z0 = F + 1.98, z1 = B - 1.16, w = W - 0.08, y0 = 0.92, y1 = 2.36;
    frame(b, F + 0.5, B - 0.1);
    cab(b, { z: F + 0.13, w: W - 0.24, y0: 0.72, yt: 2.36, len: 1.66 });
    b.barrel(b.hi ? [[z0, 0.94], [z0 + 0.07, 1], [z1 - 0.07, 1], [z1, 0.94]] : [[z0, 1], [z1, 1]], (y0 + y1) / 2, w / 2, (y1 - y0) / 2, C.navy, 0, 0.2);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * w / 2, zm = (z0 + z1) / 2;
      if (b.hi) for (const z of [z0 + 0.16, z1 - 0.16]) b.cbox(X, y0 + 0.16, z, 0.07, y1 - y0 - 0.34, 0.1, C.navy, 0.025);
      b.quad(S, X + sd * 0.007, zm - 0.95, zm + 0.95, 1.62, 1.99, C.navy, 'lav'); b.quad(S, X + sd * 0.006, z0 + 0.24, z1 - 0.24, 1.47, 1.53, C.orange);
      b.quad(S, X + sd * 0.006, z0 + 0.24, z1 - 0.24, 1.38, 1.44, C.white);
      b.cbox(sd * (W / 2 - 0.24), 0.5, z0 + 0.55, 0.42, 0.4, 0.8, C.trim, 0.04);
      if (b.hi) { b.box(sd * (W / 2 - 0.02), 0.68, z0 + 0.55, 0.03, 0.05, 0.16, C.chrome); b.quad(S, sd * (W / 2 - 0.02), z0 + 0.2, z0 + 0.26, 0.55, 0.61, C.orange, null, M.mark); }
    }
    // הצינור העבה בתעלה הימנית, וקשיחי החיבור
    b.box(-W / 2 + 0.12, 0.64, 0.35, 0.22, 0.05, 1.5, C.alu);
    b.pipe([[-W / 2 + 0.12, 0.77, -0.4], [-W / 2 + 0.12, 0.77, 1.12]], 0.15, '#7d868d', b.hi ? 9 : 5, M.rubber);
    if (b.hi) for (let z = -0.34; z < 1.1; z += 0.16) b.cyl(-W / 2 + 0.12, 0.77, z, 0.087, 0.05, 'z', '#59626a', 8, 0, M.rubber);
    for (const z of [-0.4, 1.12]) b.cyl(-W / 2 + 0.12, 0.77, z, 0.095, 0.08, 'z', C.chrome, 9);
    b.quad('T', y1 + 0.008, -0.5, 0.5, z0 + 0.2, z1 - 0.2, C.alu, 'tread');
    for (const z of [z0 + 0.5, z1 - 0.5]) b.cyl(0, y1 + 0.05, z, 0.23, 0.1, 'y', C.alu, 12);
    if (b.hi) rail(b, -0.56, 0.56, z0 + 0.15, z1 - 0.1, y1, 0.24, C.yellow, 'FB');
    // עמוד ההרמה ולוח הפיקוד
    for (const x of [-0.55, 0.55]) b.box(x, 0.7, z1 + 0.1, 0.12, 1.62, 0.12, C.yellow);
    b.cbox(-W / 2 + 0.3, 0.98, z1 + 0.14, 0.44, 0.86, 0.2, C.white, 0.03); b.quad('B', z1 + 0.248, -W / 2 + 0.1, -W / 2 + 0.5, 1.4, 1.76, C.trim, 'panel');
    if (b.hi) { b.cyl(W / 2 - 0.5, 1.02, z1 + 0.34, 0.13, 0.12, 'z', C.chrome, 10); b.pipe([[0.1, 0.9, z1 + 0.16], [0.1, 1.5, z1 + 0.16], [0.1, 1.6, z1 + 0.02]], 0.1, C.alu, 7); b.cyl(0.1, 1.2, z1 + 0.16, 0.09, 0.08, 'y', C.red, 8); }
    rear(b, B, W - 0.1, 0.62); b.beacon(W / 2 - 0.3, y1 + 0.02, z1 - 0.2, 0.85);
    b.axles([F + 1.08, B - 1.5], W, 0.44, 0.25, { steer: [0], dual: [1] });
    b.soil(0.5, 1.1);
  },
  // משאית ניקיון: כמו קייטרינג, בטורקיז; התא המתרומם — cbox בחלקים
  clean(b) { const { L, W } = DIM.clean; lifter(b, L, W, C.teal, 'clean', 1.95); },
  cater(b) { const { L, W } = VEH.cater; lifter(b, L, W, C.red, 'cater', 2.06); },
  // מעמיס מטען: בסיס נמוך על ארבעה סרנים קטנים, שתי תחנות מספריים; המשטחים — deck ו-bridge בחלקים
  loader(b) {
    const { L, W } = DIM.loader, F = -L / 2, B = L / 2, w = W - 0.24;
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', x = sd * (w / 2 - 0.14);
      b.prof([[B, 0.34], [F + 0.55, 0.34], [F + 0.3, 0.46], [F + 0.3, 0.74], [B, 0.74]], 0.28, C.white, 0.05, x);
      b.quad(S, sd * (w / 2 + 0.006), F + 0.5, B - 0.15, 0.4, 0.5, C.orange);
      b.quad(S, sd * (w / 2 + 0.006), -0.95, 0.75, 0.52, 0.72, C.white, 'loader'); b.num(S, sd * (w / 2 + 0.008), sd > 0 ? -1.3 : 1.15, 0.52, 0.2, C.white);
      if (b.hi) { b.cbox(sd * (w / 2 + 0.05), 0.36, 2.55, 0.16, 0.32, 1.1, C.trim, 0.03); b.quad(S, sd * (w / 2 + 0.136), 2.1, 3.0, 0.4, 0.64, C.trim, 'louver'); for (const z of [F + 0.9, B - 0.5]) { b.cyl(sd * (w / 2 + 0.03), 0.34, z, 0.06, 0.5, 'y', C.chrome, 7); b.cyl(sd * (w / 2 + 0.03), 0.07, z, 0.17, 0.05, 'y', C.trim, 10); } }
    }
    for (const z of [F + 0.5, -1.55, 1.1, B - 0.14]) b.box(0, 0.4, z, w - 0.4, 0.28, 0.2, C.trim);
    b.box(0, 0.36, 0.4, w - 0.5, 0.06, L - 1.2, C.black);
    if (b.hi) { b.cbox(0, 0.42, B - 1.3, 1.6, 0.3, 1.3, C.dark, 0.05); for (const x of [-0.5, 0.5]) b.rod([x, 0.5, 2.2], [x, 0.62, 0.4], 0.12, C.chrome, 7); b.pipe([[-0.9, 0.56, 2.4], [-0.9, 0.56, -1.4], [-0.5, 0.56, -2.4]], 0.05, C.black, 5); }
    b.cbox(0, 0.36, F + 0.3, w, 0.34, 0.16, C.trim, 0.04); b.quad('F', F + 0.216, -w / 2 + 0.5, w / 2 - 0.5, 0.42, 0.62, C.white, 'hazY');
    for (const sd of [-1, 1]) b.quad('F', F + 0.214, sd * (w / 2 - 0.25) - 0.18, sd * (w / 2 - 0.25) + 0.18, 0.43, 0.61, C.lamp, 'lamps', M.head);
    rear(b, B, w, 0.56);
    b.axles([F + 1.15, F + 1.85], W - 0.06, 0.31, 0.26, { steer: [0], arch: null }); b.axles([B - 2.0, B - 1.3], W - 0.06, 0.31, 0.26, { arch: null });
    b.soil(0.55, 1.0);
  },
  // מיניבוס צוות: גוף טנדר עם אף קצר, חלונות לכל האורך ודלת הזזה מימין (cdoor)
  crew(b) {
    const { L, W } = DIM.crew, F = -L / 2, B = L / 2, hw = W / 2, yt = 2.42, tw = (y) => 1 - 0.1 * Math.max(0, (y - 1.2) / 1.25);
    b.prof([[B, 0.42], [F + 0.12, 0.42], [F, 0.58], [F + 0.02, 0.98], [F + 0.16, 1.14], [F + 0.72, 1.3], [F + 1.42, 2.24], [F + 1.66, 2.38], [F + 1.95, yt], [B - 0.12, yt], [B, yt - 0.14]], W, C.white, 0.1, 0, tw);
    const gz = (y) => F + 0.72 + (y - 1.3) / 0.94 * 0.7, c = 2.18, n = (y) => hw * tw(y);
    b.patch([[n(1.33) - 0.1, 1.34, gz(1.34) - 0.014], [-n(1.33) + 0.1, 1.34, gz(1.34) - 0.014], [-n(c) + 0.1, c, gz(c) - 0.014], [n(c) - 0.1, c, gz(c) - 0.014]], C.glass, [0, 1, -1], 'wind');
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', q = (za, zb, ya, yb, reg, fr = 0) => { const P = (y, z) => [sd * (n(y) + 0.008), y, z], lb = P(ya, za), rb = P(ya, zb), rt = P(yb, zb), lt = P(yb, za + fr); b.patch(sd > 0 ? [rb, lb, lt, rt] : [lb, rb, rt, lt], C.glass, [sd, 0.1, 0], reg, reg === 'busW' ? M.busglass : undefined); };
      q(F + 1.02, F + 1.98, 1.36, 2.12, sd < 0 ? 'sideD' : 'sideE', 0.52);
      q(F + 2.12, B - 0.34, 1.36, 2.12, 'busW');
      b.quad(S, sd * (hw + 0.007), F + 0.9, B - 0.08, 0.96, 1.03, C.orange); b.quad(S, sd * (hw + 0.007), F + 0.3, B - 0.08, 0.5, 0.7, C.navy);
      if (sd < 0) b.quad(S, sd * (hw + 0.008), F + 3.45, F + 4.75, 1.06, 1.3, C.white, 'crew'); else b.quad(S, hw + 0.01, F + 2.08, F + 3.28, 0.5, 2.1, C.black, 'seats', M.cabin); b.num(S, sd * (hw + 0.008), sd > 0 ? F + 1.3 : F + 1.3, 0.72, 0.2, C.white);
      if (b.hi) {
        for (const z of sd < 0 ? [F + 1.0, F + 2.04, F + 3.3] : [F + 1.0]) b.quad(S, sd * (hw + 0.009), z, z + 0.014, 0.55, 1.3, C.trim, null, M.flat);
        b.box(sd * (hw + 0.012), 1.16, F + 1.86, 0.03, 0.05, 0.16, C.dark); if (sd > 0) b.box(hw + 0.01, 1.12, F + 4.6, 0.025, 0.03, 2.2, C.trim);
        b.quad(S, sd * (hw + 0.009), sd < 0 ? F + 1.5 : F + 4.1 - 0.7, sd < 0 ? F + 3.1 : F + 4.1, 0.72, 0.94, C.white, 'brand');
        for (const z of [F + 3.3, F + 4.35]) q(z - 0.035, z + 0.035, 1.34, 2.14, null);
      }
      b.cbox(sd * (hw + 0.13), 1.3, F + 1.02, 0.14, 0.34, 0.12, C.dark, 0.03);
      b.patch(sd > 0 ? [[hw - 0.06, 0.78, F - 0.002], [hw - 0.42, 0.78, F - 0.014], [hw - 0.42, 0.97, F + 0.008], [hw - 0.06, 1.0, F + 0.01]] : [[-hw + 0.42, 0.78, F - 0.014], [-hw + 0.06, 0.78, F - 0.002], [-hw + 0.06, 1.0, F + 0.01], [-hw + 0.42, 0.97, F + 0.008]], C.lamp, [0, 0, -1], 'lamps', M.head);
      b.quad('B', B + 0.008, sd * (hw - 0.17) - 0.1, sd * (hw - 0.17) + 0.1, 0.96, 1.36, C.tail, sd < 0 ? 'tailL' : 'tailR', M.tail);
    }
    b.quad('F', F - 0.008, -0.56, 0.56, 0.62, 0.94, C.dark, 'grille'); b.quad('F', F - 0.07, -0.24, 0.24, 0.47, 0.58, C.plate, 'plate');
    b.cbox(0, 0.36, F + 0.1, W * 0.98, 0.26, 0.3, C.trim, 0.06, true); b.cbox(0, 0.38, B - 0.04, W * 0.96, 0.24, 0.2, C.trim, 0.05, true);
    b.quad('B', B + 0.008, -hw + 0.34, hw - 0.34, 1.36, 2.1, C.glass, 'sideE'); b.quad('B', B + 0.009, -0.24, 0.24, 1.0, 1.11, C.plate, 'plate'); b.quad('B', B + 0.009, -0.007, 0.007, 0.5, 2.2, C.trim, null, M.flat);
    b.cbox(0, yt - 0.01, F + 1.95, 1.1, 0.05, 0.2, C.dark, 0.02); for (const x of [-0.42, 0.42]) b.beacon(x, yt + 0.03, F + 1.95, 0.85);
    b.cbox(0, yt - 0.02, 1.1, 1.2, 0.12, 1.0, C.white2, 0.04);
    b.axles([F + 0.98, B - 1.2], W + 0.11, 0.36, 0.24, { steer: [0], arch: C.dark, well: W });
    b.soil(0.6, 1.0);
  },
  // טרקטור מזוודות: אף מעוגל, סבכה, מושב, הגה, נהג (בחלקים), חופה על ארבעה עמודים ווו גרירה
  tug(b) {
    const { L, W } = VEH.tug, F = -L / 2, B = L / 2;
    b.prof([[B - 0.05, 0.28], [F + 0.1, 0.28], [F, 0.4], [F, 0.6], [B, 0.6], [B, 0.34]], W, C.yellow, 0.06);
    b.prof([[F + 1.12, 0.58], [F + 0.03, 0.58], [F + 0.03, 0.86], [F + 0.1, 0.99], [F + 0.3, 1.08], [F + 1.12, 1.16]], W * 0.82, C.yellow, 0.1);
    b.prof([[F + 1.26, 0.58], [F + 1.1, 0.58], [F + 1.1, 1.3], [F + 1.2, 1.3]], W * 0.8, C.dark, 0.03);
    b.prof([[B, 0.58], [B - 0.78, 0.58], [B - 0.78, 0.94], [B - 0.7, 1.02], [B - 0.1, 1.02], [B, 0.92]], W * 0.96, C.yellow, 0.07);
    b.box(0, 0.58, 0.1, W * 0.9, 0.025, 1.2, C.trim);
    b.cbox(0, 0.62, 0.42, 0.56, 0.3, 0.5, C.seat, 0.06, true); b.prof([[0.72, 0.86], [0.6, 0.86], [0.66, 1.46], [0.76, 1.46]], 0.52, C.seat, 0.05);
    b.quad('F', F - 0.006, -0.3, 0.3, 0.64, 0.86, C.dark, 'grille'); b.quad('B', B + 0.008, -0.62, 0.62, 0.64, 0.76, C.white, 'hazY'); b.num('B', B + 0.008, 0, 0.78, 0.17, C.yellow);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', x = sd * (W / 2 - 0.07);
      b.pipe([[x, 0.6, F + 1.14], [x * 0.95, 1.86, F + 1.34]], 0.06, C.dark, 6); b.pipe([[x, 0.98, B - 0.14], [x * 0.95, 1.86, B - 0.3]], 0.06, C.dark, 6);
      b.quad('F', F - 0.008, sd * 0.47 - 0.13, sd * 0.47 + 0.13, 0.66, 0.82, C.lamp, 'lamps', M.head);
      b.quad('B', B + 0.009, sd * 0.56 - 0.1, sd * 0.56 + 0.1, 0.8, 0.9, C.tail, sd < 0 ? 'tailL' : 'tailR', M.tail);
      b.quad(S, sd * (W * 0.41 + 0.008), F + 0.36, F + 0.94, 0.66, 0.9, C.dark, 'louver');
      b.quad(S, sd * (W / 2 + 0.006), F + 0.86, F + 1.68, 0.34, 0.56, C.yellow, 'brand'); b.quad(S, sd * (W * 0.48 + 0.008), B - 0.66, B - 0.12, 0.68, 0.9, C.yellow, 'tug');
      if (b.hi) { b.cbox(sd * (W / 2 - 0.04), 0.3, 0.06, 0.2, 0.05, 0.6, C.dark, 0.02); b.pipe([[x * 0.97, 1.3, F + 1.25], [x * 1.12, 1.34, F + 1.16]], 0.03, C.dark); b.cbox(x * 1.18, 1.24, F + 1.14, 0.13, 0.2, 0.04, C.dark, 0.015); }
    }
    if (b.hi) {
      b.rod([0, 1.16, F + 1.18], [0, 1.3, F + 1.42], 0.05, C.dark, 6); b.cyl(0, 1.33, F + 1.43, 0.19, 0.035, 'y', C.black, 12); b.cyl(0, 1.335, F + 1.43, 0.14, 0.04, 'y', C.trim, 12);
      b.pipe([[-0.6, 1.02, B - 0.3], [-0.6, 1.2, B - 0.3], [0.6, 1.2, B - 0.3], [0.6, 1.02, B - 0.3]], 0.04, C.dark, 5); b.cyl(0.36, 1.05, F + 0.7, 0.03, 0.3, 'y', C.chrome, 7);
      b.cyl(0, 0.42, B + 0.17, 0.04, 0.2, 'y', C.chrome, 7); b.cbox(0, 0.3, B + 0.08, 0.28, 0.05, 0.28, C.dark, 0.02); b.cbox(0, 0.48, B + 0.08, 0.28, 0.05, 0.28, C.dark, 0.02);
    }
    b.cbox(0, 1.84, (F + 1.3 + B - 0.3) / 2, W, 0.08, B - 0.3 - F - 1.3 + 0.4, C.white, 0.05, true); b.beacon(0.0, 1.92, B - 0.5, 0.9);
    b.axles([-L * 0.3, L * 0.31], W + 0.13, 0.3, 0.24, { steer: [0], arch: C.dark, well: W });
    b.soil(0.6, 0.9);
  },
  // מסוע: שלדה נמוכה, תא נהג סגור משמאל מאחור, תיבת מנוע; הרצועה עצמה — ramp
  belt(b) {
    const { L, W } = VEH.belt, F = -L / 2, B = L / 2, cz = B - 1.15, cx = -0.86, cw = 0.64;
    b.prof([[B, 0.32], [F + 0.3, 0.32], [F, 0.46], [F, 0.62], [F + 0.2, 0.7], [B, 0.76]], W, C.white, 0.07);
    b.cbox(0, 0.68, -0.4, W * 0.5, 0.14, L * 0.72, C.trim, 0.03);
    b.prof([[cz + 0.8, 0.72], [cz - 0.82, 0.72], [cz - 0.84, 1.18], [cz - 0.56, 1.86], [cz - 0.42, 1.95], [cz + 0.66, 1.95], [cz + 0.78, 1.84]], cw, C.white, 0.05, cx);
    b.patch([[cx + 0.25, 1.22, cz - 0.834], [cx - 0.25, 1.22, cz - 0.834], [cx - 0.25, 1.8, cz - 0.596], [cx + 0.25, 1.8, cz - 0.596]], C.glass, [0, 0.3, -1], 'sideD');
    for (const e of [-1, 1]) { const X = cx + e * (cw / 2 + 0.008), pf = [X, 1.22, cz - 0.7], pb = [X, 1.22, cz + 0.6], tb = [X, 1.82, cz + 0.6], tf = [X, 1.82, cz - 0.46]; b.patch(e > 0 ? [pb, pf, tf, tb] : [pf, pb, tb, tf], C.glass, [e, 0, 0], 'sideE'); }
    b.quad('B', cz + 0.806, cx - 0.24, cx + 0.24, 1.24, 1.78, C.glass, 'sideE');
    b.cbox(W / 2 - 0.22, 0.72, cz, 0.44, 0.46, 1.66, C.navy, 0.05); b.quad('R', W / 2 + 0.006, cz - 0.6, cz + 0.6, 0.8, 1.08, C.dark, 'louver'); if (b.hi) b.cyl(W / 2 - 0.2, 1.3, cz + 0.62, 0.045, 0.34, 'y', C.chrome, 8);
    b.beacon(cx, 1.95, cz + 0.3, 0.9);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (W / 2 + 0.006);
      b.quad(S, X, F + 0.34, B - 0.1, 0.42, 0.5, C.orange); b.quad(S, X + sd * 0.002, -1.0, 0.5, 0.51, 0.71, C.white, 'brand'); b.num(S, X + sd * 0.002, sd > 0 ? 1.05 : 1.05, 0.52, 0.18, C.white);
      if (b.hi) { b.rod([sd * 0.44, 0.74, 0.3], [sd * 0.44, 0.96, F + 1.9], 0.1, C.trim, 7); b.rod([sd * 0.44, 0.85, F + 2.7], [sd * 0.44, 0.97, F + 1.5], 0.06, C.chrome, 7); b.box(X, 1.0, cz + 0.28, 0.03, 0.05, 0.14, C.dark); for (const z of [F + 0.8, 0.9]) b.quad(S, X, z, z + 0.1, 0.58, 0.64, C.orange, null, M.mark); }
      b.quad('F', F - 0.008, sd * 0.74 - 0.18, sd * 0.74 + 0.18, 0.47, 0.61, C.lamp, 'lamps', M.head);
    }
    b.cbox(0, 0.3, F + 0.02, W, 0.2, 0.2, C.black, 0.05, true); b.quad('F', F - 0.086, -W / 2 + 0.16, W / 2 - 0.16, 0.34, 0.46, C.white, 'hazY');
    rear(b, B, W, 0.5);
    b.axles([-L * 0.28, L * 0.25], W + 0.12, 0.34, 0.25, { steer: [0], well: W });
    b.soil(0.6, 0.95);
  },
  // מכלית דלק: מכל אלומיניום עגול, ארון מדידה, גלגלת צינור משמאל מקדימה, סולם, מעבר ושלטי אזהרה
  fuel(b) {
    const { L, W } = VEH.fuel, F = -L / 2, B = L / 2, z0 = F + 2.95, z1 = B - 0.3, cy = 1.98, rx = 1.19, ry = 0.98;
    frame(b, F + 0.5, B - 0.1, 0.6);
    cab(b, { z: F + 0.13, w: W - 0.24, y0: 0.78, yt: 2.66, len: 1.84 });
    b.barrel(b.hi ? [[z0, 0.4], [z0 + 0.07, 0.7], [z0 + 0.2, 0.9], [z0 + 0.38, 1], [z1 - 0.38, 1], [z1 - 0.2, 0.9], [z1 - 0.07, 0.7], [z1, 0.4]] : [[z0, 0.6], [z0 + 0.3, 1], [z1 - 0.3, 1], [z1, 0.6]], cy, rx, ry, C.chrome, 28, 2, 0, M.alu);
    if (b.hi) for (const z of [z0 + 1.35, z0 + 2.9, z1 - 1.3]) b.barrel([[z - 0.05, 1.002], [z - 0.03, 1.014], [z + 0.03, 1.014], [z + 0.05, 1.002]], cy, rx, ry, C.alu, 28, 2, 0, M.chrome, 0);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (W / 2 - 0.008), zc = (z0 + z1) / 2;
      b.cbox(sd * (W / 2 - 0.24), 0.84, zc + 0.25, 0.46, 0.5, z1 - z0 - 0.7, C.white, 0.05, true);                                // ארגזי הצד לאורך
      b.quad(S, X + sd * 0.006, zc - 1.2, zc + 1.1, 0.96, 1.25, C.white, 'jet'); b.quad(S, X + sd * 0.004, z0 + 0.62, z1 - 0.14, 0.87, 0.94, C.orange);
      b.num(S, X + sd * 0.006, sd > 0 ? zc - 1.7 : zc + 1.7, 0.99, 0.24, C.white); b.quad(S, X + sd * 0.006, zc + sd * -2.15 - 0.16, zc + sd * -2.15 + 0.16, 0.97, 1.27, C.white, 'flame');
      const P = (a) => [sd * Math.cos(a) * (rx + 0.045), cy + Math.sin(a) * (ry + 0.045)], [xa, ya] = P(0.02), [xb, yb] = P(0.42);                 // לוח הכיתוב מונח על עקמומיות המכל
      const f = [xa, ya, zc - 1.15], g = [xa, ya, zc + 1.15], h = [xb, yb, zc + 1.15], i = [xb, yb, zc - 1.15]; b.patch(sd > 0 ? [g, f, i, h] : [f, g, h, i], C.white, [sd, 0.2, 0], 'flam');
      if (b.hi) { for (const z of [z0 + 1.2, zc + 1.7]) b.quad(S, X + sd * 0.005, z, z + 0.014, 0.86, 1.32, C.trim, null, M.flat); for (const z of [F + 3.4, zc, B - 0.6]) b.quad(S, X + sd * 0.006, z, z + 0.1, 0.8, 0.85, C.orange, null, M.mark); b.cyl(sd * (W / 2 - 0.2), 0.68, z0 - 0.3, 0.13, 0.5, 'z', C.red, 9); }
    }
    b.box(0, cy + ry - 0.02, (z0 + z1) / 2, 0.66, 0.04, z1 - z0 - 0.9, C.trim); b.quad('T', cy + ry + 0.024, -0.31, 0.31, z0 + 0.5, z1 - 0.5, C.alu, 'tread');
    for (const z of [z0 + 1.0, (z0 + z1) / 2, z1 - 1.0]) b.cyl(0, cy + ry + 0.05, z, 0.27, 0.1, 'y', C.chrome, 12);
    if (b.hi) for (const sd of [-1, 1]) b.pipe([[sd * 0.4, cy + ry - 0.03, z0 + 0.5], [sd * 0.4, cy + ry + 0.14, z0 + 0.55], [sd * 0.4, cy + ry + 0.14, z1 - 0.55], [sd * 0.4, cy + ry - 0.03, z1 - 0.5]], 0.035, C.yellow, 5);
    // תחנת התדלוק שמאחורי התא: גלגלת (שמאל), מונה ושעונים
    b.cbox(0, 0.84, F + 2.45, W - 0.5, 1.5, 0.46, C.white, 0.04); reel(b, -W / 2 + 0.22, 1.62, F + 2.45, 0.46, 0.4);
    b.quad('L', -W / 2 + 0.22, F + 2.26, F + 2.64, 0.95, 1.14, C.dark); b.quad('R', W / 2 - 0.243, F + 2.26, F + 2.66, 1.66, 2.0, C.trim, 'panel');
    if (b.hi) { b.pipe([[W / 2 - 0.2, 0.9, F + 2.35], [W / 2 - 0.2, 1.4, F + 2.35], [W / 2 - 0.3, 1.52, F + 2.35]], 0.1, C.chrome, 7); b.cyl(W / 2 - 0.2, 1.16, F + 2.35, 0.1, 0.09, 'y', C.red, 9); b.quad('B', z1 - 0.06, -0.3, 0.3, cy - 0.2, cy + 0.34, C.white, 'warn'); }
    ladder(b, 0.62, B - 0.02, 0.66, 2.86); rear(b, B, W - 0.06, 0.72); b.beacon(-0.7, cy + ry - 0.32, z1 - 0.5, 0.9);
    b.axles([F + 1.2], W, 0.48, 0.28, { steer: [0] }); b.axles([B - 2.5, B - 1.35], W, 0.48, 0.28, { dual: [0, 1] });
    b.soil(0.55, 1.2);
  },
  // מדרגות ניידות: שלדה משופעת, תא נהג מלא, רגלי ייצוב; הגרם — flight
  stairs(b) {
    const { L, W } = VEH.stairs, F = -L / 2, B = L / 2, cz = B - 1.15, w = W * 0.9;
    b.prof([[B, 0.36], [F + 0.34, 0.36], [F, 0.5], [F, 0.7], [F + 0.3, 0.78], [B, 0.92]], W * 0.94, C.white, 0.08);
    b.prof([[B - 0.06, 0.88], [cz - 0.95, 0.88], [cz - 0.98, 1.24], [cz - 0.7, 1.9], [cz - 0.55, 2.02], [B - 0.2, 2.02], [B - 0.06, 1.9]], w, C.white, 0.08, 0, (y) => 1 - 0.05 * Math.max(0, (y - 1.3) / 0.7));
    const z = (y) => cz - 0.98 + (y - 1.24) / 0.66 * 0.28 - 0.012; b.patch([[w / 2 - 0.1, 1.28, z(1.28)], [-w / 2 + 0.1, 1.28, z(1.28)], [-w / 2 + 0.13, 1.84, z(1.84)], [w / 2 - 0.13, 1.84, z(1.84)]], C.glass, [0, 0.3, -1], 'wind');
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (w / 2 + 0.006), Xt = sd * (w / 2 * 0.962 + 0.006), pf = [X, 1.28, cz - 0.82], pb = [X, 1.28, cz + 0.5], tb = [Xt, 1.84, cz + 0.5], tf = [Xt, 1.84, cz - 0.6];
      b.patch(sd > 0 ? [pb, pf, tf, tb] : [pf, pb, tb, tf], C.glass, [sd, 0.05, 0], sd < 0 ? 'sideD' : 'sideE');
      b.quad(S, sd * (W * 0.47 + 0.006), F + 0.4, B - 0.1, 0.44, 0.52, C.orange); b.quad(S, sd * (W * 0.47 + 0.008), -0.9, 0.7, 0.53, 0.75, C.white, 'brand'); b.num(S, X + sd * 0.002, cz + 0.05, 0.96, 0.24, C.white);
      for (const q of [F + 0.7, 0.9]) { b.cyl(sd * (W / 2 - 0.1), 0.48, q, 0.065, 0.6, 'y', C.yellow, 8); b.cyl(sd * (W / 2 - 0.1), 0.15, q, 0.17, 0.05, 'y', C.trim, 10); }
      if (b.hi) { b.rod([sd * 0.72, 0.8, 1.3], [sd * 0.72, 1.06, 0.1], 0.13, C.trim, 7); b.rod([sd * 0.72, 1.0, 0.4], [sd * 0.72, 1.2, -0.9], 0.08, C.chrome, 7); b.box(X, 1.14, cz + 0.28, 0.03, 0.05, 0.15, C.dark); for (const q of [cz - 0.7, cz + 0.55]) b.quad(S, X + sd * 0.002, q, q + 0.014, 0.94, 1.27, C.trim, null, M.flat); b.pipe([[X, 1.66, cz - 0.7], [X + sd * 0.17, 1.66, cz - 0.84]], 0.035, C.dark); }
      b.cbox(sd * (w / 2 + 0.2), 1.3, cz - 0.86, 0.11, 0.4, 0.14, C.dark, 0.03);
      b.quad('F', F - 0.008, sd * 0.82 - 0.2, sd * 0.82 + 0.2, 0.51, 0.67, C.lamp, 'lamps', M.head);
    }
    b.quad('B', B - 0.052, -w / 2 + 0.25, w / 2 - 0.25, 1.3, 1.82, C.glass, 'sideE');
    b.cbox(0, 0.32, F + 0.03, W * 0.94, 0.2, 0.22, C.black, 0.05, true); b.quad('F', F - 0.086, -W * 0.4, W * 0.4, 0.36, 0.48, C.white, 'hazY');
    b.grp(); b.face([[0.95, 0.79, F + 0.5], [-0.95, 0.79, F + 0.5], [-0.95, 0.882, cz - 1.05], [0.95, 0.882, cz - 1.05]], C.alu, null, [0, 1, 0], treadUv());
    b.beacon(W * 0.28, 2.02, cz + 0.4); b.beacon(-W * 0.28, 2.02, cz + 0.4); rear(b, B, W * 0.94, 0.6);
    b.axles([-L * 0.3, L * 0.27], W + 0.06, 0.42, 0.28, { steer: [0], well: W * 0.94 });
    b.soil(0.6, 1.0);
  },
  // אוטובוס רחבה: חזית קמורה, זיגוג רציף, שלט יעד מואר, דלתות כפולות (leaf) ומזגנים
  bus(b) {
    const { L, W, H } = VEH.bus, F = -L / 2, B = L / 2, hw = W / 2, g0 = 1.14, g1 = H - 0.4;
    b.prof([[B, 0.36], [F + 0.16, 0.36], [F + 0.02, 0.52], [F, 1.1], [F + 0.1, 2.2], [F + 0.24, H - 0.16], [F + 0.5, H], [B - 0.26, H], [B - 0.04, H - 0.18], [B, 1.1]], W, C.white, 0.12);
    const z = (y) => F + (y < 2.2 ? (y - 1.1) / 1.1 * 0.1 : 0.1 + (y - 2.2) / 0.59 * 0.14) - 0.014;
    b.patch([[hw - 0.14, 1.12, z(1.12)], [-hw + 0.14, 1.12, z(1.12)], [-hw + 0.14, 2.2, z(2.2)], [hw - 0.14, 2.2, z(2.2)]], C.glass, [0, 0, -1], 'wind');
    b.patch([[hw - 0.14, 2.2, z(2.2)], [-hw + 0.14, 2.2, z(2.2)], [-hw + 0.16, 2.68, z(2.68)], [hw - 0.16, 2.68, z(2.68)]], C.dark, [0, 0, -1]);
    b.patch([[0.78, 2.28, z(2.28) - 0.01], [-0.78, 2.28, z(2.28) - 0.01], [-0.78, 2.6, z(2.6) - 0.01], [0.78, 2.6, z(2.6) - 0.01]], C.black, [0, 0, -1], 'arrows', M.led);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (hw + 0.008), n = 3, a = F + 0.5, c = B - 0.45;
      for (let k = 0; k < n; k++) b.quad(S, X, a + (c - a) * k / n, a + (c - a) * (k + 1) / n, g0, g1, C.glass, 'busW', M.busglass);
      if (b.hi) for (let k = 1; k < 9; k++) b.quad(S, X + sd * 0.004, a + (c - a) * k / 9 - 0.03, a + (c - a) * k / 9 + 0.03, g0, g1, C.black, null, M.matte);
      b.quad(S, X, F + 0.3, B - 0.15, 0.62, 0.98, C.navy); b.quad(S, X, F + 0.3, B - 0.15, 1.0, 1.06, C.orange);
      b.quad(S, X + sd * 0.004, 4.72, 6.35, 0.66, 0.94, C.white, 'brand'); b.num(S, X + sd * 0.004, F + 0.8, 0.67, 0.26, C.white);
      for (const q of BUS_DOORS) { b.quad(S, X + sd * 0.006, q - 0.72, q + 0.72, 0.42, g1 + 0.06, C.black, 'seats', M.cabin); if (sd > 0) for (const e of [-1, 1]) leaf(b, S, X + sd * 0.03, q + e * 0.35); }
      b.quad('F', F - 0.008, sd * (hw - 0.34) - 0.21, sd * (hw - 0.34) + 0.21, 0.66, 0.9, C.lamp, 'lamps', M.head);
      if (b.hi) b.pipe([[sd * (hw - 0.12), H - 0.22, F + 0.3], [sd * (hw + 0.16), H - 0.3, F - 0.16], [sd * (hw + 0.18), H - 0.55, F - 0.18]], 0.045, C.dark, 5);
      b.cbox(sd * (hw + 0.18), H - 1.02, F - 0.18, 0.2, 0.48, 0.1, C.dark, 0.04);
    }
    b.quad('B', B - 0.012, -hw + 0.3, hw - 0.3, 1.5, H - 0.42, C.glass, 'sideE'); b.quad('B', B + 0.008, -0.72, 0.72, 0.84, 1.3, C.dark, 'louver');
    b.cbox(0, 0.3, F + 0.12, W * 0.97, 0.24, 0.3, C.trim, 0.07, true); b.quad('F', F - 0.036, -0.26, 0.26, 0.36, 0.48, C.plate, 'plate'); rear(b, B + 0.02, W * 0.98, 0.56);
    for (const q of [-L * 0.22, L * 0.24]) { b.cbox(0, H - 0.02, q, 1.7, 0.26, 2.4, C.white2, 0.09); if (b.hi) for (const e of [-0.6, 0.6]) { b.cyl(0, H + 0.25, q + e, 0.4, 0.03, 'y', C.dark, 14); } }
    b.beacon(0, H, F + 0.95); b.axles([F + 2.55, B - 2.75], W + 0.1, 0.48, 0.28, { steer: [0], arch: C.dark, dual: [1], well: W });
    b.soil(0.62, 1.1);
  },
  // יחידת חשמל: ארגז מעוגל עם תריסים, לוח שעונים, כבל על גלגלת, ארובה ומוט גרירה
  gpu(b) {
    const { L, W, H } = VEH.gpu, F = -L / 2, B = L / 2;
    b.box(0, 0.24, 0.1, W * 0.86, 0.13, L - 0.2, C.black);
    b.prof([[B - 0.08, 0.36], [F + 0.3, 0.36], [F + 0.22, 0.5], [F + 0.28, H - 0.2], [F + 0.42, H - 0.04], [B - 0.16, H - 0.04], [B - 0.02, H - 0.18], [B - 0.02, 0.44]], W, C.yellow, 0.1);
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = sd * (W / 2 + 0.007);
      b.quad(S, X, 0.18, 1.28, 0.62, 1.16, C.dark, 'louver'); b.quad(S, X, F + 0.42, B - 0.12, 0.43, 0.5, C.white);
      if (sd > 0) { b.quad(S, X, -1.0, 0.05, 0.86, 1.1, C.yellow, 'brand'); b.num(S, X, -0.5, 0.58, 0.22, C.yellow); b.quad(S, X, 1.34, 1.52, 0.9, 1.1, C.yellow, 'warn'); }
      if (b.hi) { for (const q of [-1.1, 0.1]) b.quad(S, X + sd * 0.001, q, q + 0.014, 0.54, 1.22, C.trim, null, M.flat); b.box(X, 0.72, 0.03, 0.03, 0.12, 0.05, C.chrome); }
    }
    b.quad('F', F + 0.236, -0.62, 0.3, 0.66, 1.1, C.trim, 'panel'); b.box(0.56, 0.84, F + 0.24, 0.12, 0.12, 0.03, '#3fdc6a', M.led);
    b.quad('B', B - 0.012, -0.6, 0.6, 0.66, 1.1, C.dark, 'grille'); b.quad('B', B - 0.01, -0.7, 0.7, 0.47, 0.57, C.white, 'hazR');
    reel(b, -W / 2 - 0.12, 0.8, -0.55, 0.34, 0.2); b.pipe([[0, 0.34, F + 0.3], [0, 0.34, F - 0.2], [0, 0.3, F - 0.72]], 0.08, C.dark, 6); b.cyl(0, 0.3, F - 0.78, 0.09, 0.05, 'y', C.chrome, 10);
    if (b.hi) { b.cyl(0.55, H + 0.1, 0.95, 0.055, 0.3, 'y', C.chrome, 9); for (const q of [-0.5, 0.6]) b.pipe([[-0.3, H - 0.05, q], [-0.3, H + 0.06, q], [0.3, H + 0.06, q], [0.3, H - 0.05, q]], 0.04, C.trim, 5); b.cyl(0, 0.2, F - 0.5, 0.035, 0.34, 'y', C.chrome, 7); }
    b.beacon(-0.5, H - 0.04, 0.9, 0.9); b.axles([-L * 0.27, L * 0.3], W + 0.13, 0.26, 0.19, { arch: C.dark, steer: [0], well: W });
    b.soil(0.6, 0.9);
  },
  // גורר דחיפה: שלדה כבדה ונמוכה, תא מזוגג מכל הצדדים, גריל, מעקות, זרקורי עבודה ומוט גרירה
  push(b) {
    const { L, W } = VEH.push, F = -L / 2, B = L / 2, cz = B - 1.35, w = W * 0.72;
    b.prof([[B - 0.06, 0.32], [F + 0.26, 0.32], [F, 0.5], [F, 0.92], [F + 0.12, 1.06], [F + 0.4, 1.12], [B - 0.16, 1.18], [B, 1.04], [B, 0.42]], W, C.yellow, 0.12);
    b.cbox(0, 1.1, -0.85, W * 0.62, 0.11, 2.2, C.yellow, 0.05); b.quad('T', 1.218, -W * 0.25, W * 0.25, -1.7, -0.9, C.dark, 'louver'); b.quad('T', 1.218, -0.6, 0.6, -0.62, -0.28, C.yellow, 'noStep');
    b.prof([[cz + 0.86, 1.12], [cz - 0.9, 1.12], [cz - 0.9, 1.36], [cz - 0.66, 1.96], [cz - 0.52, 2.06], [cz + 0.66, 2.06], [cz + 0.78, 1.96], [cz + 0.9, 1.36]], w, C.white, 0.07, 0, (y) => 1 - 0.1 * Math.max(0, (y - 1.36) / 0.7));
    const hx = (y) => w / 2 * (1 - 0.1 * (y - 1.36) / 0.7), zf = (y) => cz - 0.9 + (y - 1.36) / 0.6 * 0.24 - 0.012, zb = (y) => cz + 0.9 - (y - 1.36) / 0.6 * 0.12 + 0.012, a = 1.38, c = 1.92;
    b.patch([[hx(a) - 0.09, a, zf(a)], [-hx(a) + 0.09, a, zf(a)], [-hx(c) + 0.09, c, zf(c)], [hx(c) - 0.09, c, zf(c)]], C.glass, [0, 0.3, -1], 'wind');
    b.patch([[-hx(a) + 0.09, a, zb(a)], [hx(a) - 0.09, a, zb(a)], [hx(c) - 0.09, c, zb(c)], [-hx(c) + 0.09, c, zb(c)]], C.glass, [0, 0.2, 1], 'sideE');
    for (const sd of [-1, 1]) {
      const S = sd > 0 ? 'R' : 'L', X = (y) => sd * (hx(y) + 0.009), pf = [X(a), a, cz - 0.72], pb = [X(a), a, cz + 0.74], tb = [X(c), c, cz + 0.64], tf = [X(c), c, cz - 0.5]; b.patch(sd > 0 ? [pb, pf, tf, tb] : [pf, pb, tb, tf], C.glass, [sd, 0.1, 0], sd < 0 ? 'sideD' : 'sideE');
      b.cbox(sd * 0.62, 2.06, cz + 0.62, 0.3, 0.14, 0.1, C.trim, 0.02); b.quad('B', cz + 0.676, sd * 0.62 - 0.13, sd * 0.62 + 0.13, 2.08, 2.18, C.lamp, null, M.work);
      b.quad(S, sd * (W / 2 + 0.007), F + 0.5, B - 0.2, 0.44, 0.52, C.white); b.quad(S, sd * (W / 2 + 0.007), -0.75, 0.85, 0.64, 0.9, C.yellow, 'bag'); b.num(S, sd * (W / 2 + 0.007), sd > 0 ? 1.55 : 1.55, 0.64, 0.26, C.yellow); b.quad(S, sd * (W / 2 + 0.007), F + 0.35, F + 0.6, 0.6, 0.85, C.yellow, 'warn');
      if (b.hi) { rodrail(b, sd * (W / 2 - 0.12), F + 0.5, 0.3, 1.12, 0.3); b.cbox(sd * (W / 2 + 0.0), 0.38, cz - 0.1, 0.18, 0.05, 0.6, C.trim, 0.02); b.cbox(sd * (W / 2 + 0.0), 0.72, cz - 0.1, 0.16, 0.05, 0.5, C.trim, 0.02); b.pipe([[X(a) + sd * 0.01, 1.5, cz - 0.78], [X(a) + sd * 0.2, 1.52, cz - 0.95]], 0.035, C.dark); b.cbox(X(a) + sd * 0.24, 1.38, cz - 0.96, 0.1, 0.32, 0.1, C.dark, 0.03); }
      b.quad('F', F - 0.008, sd * 0.98 - 0.22, sd * 0.98 + 0.22, 0.68, 0.88, C.lamp, 'lamps', M.head);
    }
    b.quad('F', F - 0.007, -0.66, 0.66, 0.62, 0.9, C.dark, 'grille'); b.cbox(0, 0.34, F - 0.04, W, 0.26, 0.24, C.black, 0.05, true); b.quad('F', F - 0.166, -W / 2 + 0.12, W / 2 - 0.12, 0.38, 0.56, C.white, 'hazY');
    rear(b, B, W, 0.72); b.cbox(0, 0.4, B + 0.1, 0.34, 0.12, 0.26, C.dark, 0.03); b.beacon(0, 2.06, cz - 0.05);
    b.rod([0, 0.52, F - 0.1], [0, 0.52, F - 2.66], 0.13, C.yellow, 8); b.cbox(0, 0.4, F - 2.68, 0.46, 0.2, 0.18, C.red, 0.04, true);
    if (b.hi) { for (const sd of [-1, 1]) { b.rod([sd * 0.02, 0.52, F - 1.9], [sd * 0.28, 0.52, F - 0.16], 0.06, C.yellow, 5); b.cyl(sd * 0.2, 0.14, F - 1.5, 0.14, 0.09, 'x', C.tyre, 10); } b.rod([-0.2, 0.15, F - 1.5], [0.2, 0.15, F - 1.5], 0.05, C.dark, 5); b.rod([0, 0.16, F - 1.5], [0, 0.5, F - 1.5], 0.06, C.dark, 5); }
    b.axles([-L * 0.27, L * 0.27], W + 0.13, 0.5, 0.36, { steer: [0], arch: C.dark, well: W });
    b.soil(0.6, 1.0);
  },
};

// ---------- החלקים הנעים והקטנים ----------
const RL = VEH.belt.L - 0.3;
const P = {
  // רצועת המסוע: הציר ברגל (z=0), נמשכת ל-‎-Z
  ramp(b) {
    b.box(0, 0.0, -RL / 2, 0.8, 0.17, RL, C.trim);
    b.grp(); b.face([[0.39, 0.2, 0.05], [-0.39, 0.2, 0.05], [-0.39, 0.2, -RL - 0.05], [0.39, 0.2, -RL - 0.05]], C.belt, null, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], M.belt);
    for (const z of [0.02, -RL - 0.02]) b.cyl(0, 0.1, z, 0.105, 0.82, 'x', C.black, 10);
    for (const sd of [-1, 1]) {
      b.prof([[0.12, -0.05], [-RL - 0.1, -0.05], [-RL - 0.1, 0.24], [0.12, 0.24]], 0.09, C.yellow, 0.02, sd * 0.46);
      b.quad(sd > 0 ? 'R' : 'L', sd * 0.512, -RL + 0.3, -0.3, 0.05, 0.12, C.dark);
      const n = 6; for (let k = 0; k <= n; k++) b.rod([sd * 0.47, 0.22, -0.35 - k * (RL - 0.7) / n], [sd * 0.47, 0.56, -0.35 - k * (RL - 0.7) / n], 0.04, C.alu, 5);
      b.rod([sd * 0.47, 0.56, -0.3], [sd * 0.47, 0.56, -RL + 0.3], 0.055, C.yellow, 6);
    }
    for (let k = 1; k < 5; k++) b.box(0, -0.06, -k * RL / 5, 0.9, 0.07, 0.1, C.dark);
    b.cbox(0, 0.0, -RL - 0.16, 0.9, 0.2, 0.1, C.black, 0.04, true, M.rubber);
  },
  box: (b) => liftBox(b, { w: 2.4, h: 2.45, zf: -2.25, zb: 3.3, col: C.red, reg: 'cater' }),
  cbox: (b) => liftBox(b, { w: 2.36, h: 2.2, zf: -2.15, zb: 3.0, col: C.teal, reg: 'clean' }),
  // גרם המדרגות: גובה 0.94 (נמתח לפי הדלת), מהרגל (z=0) אל הבמה
  flight(b) {
    const n = b.hi ? 15 : 8, len = 4.6, f = (x, y, h, c, mat) => { b.grp(); b.face([[x, y, 0], [x, y + h, 0], [x, y + h + 0.92, -len], [x, y + 0.92, -len]], c, null, [Math.sign(x), 0, 0], null, mat); b.face([[x * 0.95, y, 0], [x * 0.95, y + h, 0], [x * 0.95, y + h + 0.92, -len], [x * 0.95, y + 0.92, -len]], c, null, [-Math.sign(x), 0, 0], null, mat); };
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, y = t * 0.92 + 0.012, z = -t * len; b.quad('T', y + 0.02, -0.6, 0.6, z - len / n / 2 - 0.03, z + len / n / 2 + 0.02, C.alu, 'tread'); b.quad('B', z + len / n / 2 + 0.022, -0.6, 0.6, y - 0.001, y + 0.02, C.yellow); b.quad('B', z + len / n / 2 + 0.012, -0.6, 0.6, y - 0.04, y, C.trim); }
    for (const sd of [-1, 1]) {
      f(sd * 0.63, -0.07, 0.13, C.white); f(sd * 0.635, 0.13, 0.1, C.glass, M.glass);
      const m = b.hi ? 8 : 4; for (let k = 0; k < m; k++) { const t = k / (m - 1); b.rod([sd * 0.62, t * 0.92, -t * len], [sd * 0.62, t * 0.92 + 0.3, -t * len], 0.045, C.alu, 5); }
      b.rod([sd * 0.62, 0.3, 0.04], [sd * 0.62, 1.22, -len], 0.06, C.yellow, 6);
      for (const z of [-len - 0.62, -len - 1.2]) b.rod([sd * 0.68, 0.95, z], [sd * 0.68, 1.25, z], 0.05, C.alu, 5);
      b.rod([sd * 0.68, 1.24, -len], [sd * 0.68, 1.24, -len - 1.22], 0.06, C.yellow, 6); b.quad(sd > 0 ? 'R' : 'L', sd * 0.69, -len - 1.2, -len, 0.98, 1.16, C.white, 'brand');
    }
    b.box(0, 0.91, -len - 0.62, 1.44, 0.03, 1.3, C.alu); b.quad('T', 0.945, -0.7, 0.7, -len - 1.24, -len, C.alu, 'tread'); b.box(0, 0.9, -len - 1.3, 1.46, 0.05, 0.1, C.black, M.rubber);
  },
  // עגלת מזוודות: משטח, דפנות סורג, גג כחול, וילונות מגולגלים, מחזירי אור ומוט גרירה
  cart(b) {
    const { L, W } = VEH.cart, F = -L / 2, B = L / 2;
    b.cbox(0, 0.38, 0, W, 0.16, L, C.trim, 0.04, true); b.quad('T', 0.548, -W / 2 + 0.05, W / 2 - 0.05, F + 0.05, B - 0.05, C.alu, 'tread');
    for (const sd of [-1, 1]) {
      const x = sd * (W / 2 - 0.05), S = sd > 0 ? 'R' : 'L';
      for (const sz of [-1, 1]) b.rod([x, 0.54, sz * (B - 0.05)], [x, 1.8, sz * (B - 0.05)], 0.07, C.alu, 5);
      b.quad(S, sd * (W / 2 + 0.01), F + 0.02, B - 0.02, 1.5, 1.78, C.blue, 'curtain'); b.quad(sd > 0 ? 'L' : 'R', sd * (W / 2 + 0.008), F + 0.02, B - 0.02, 1.5, 1.78, C.blue, 'curtain');
      for (const y of [0.72, 0.92]) b.rod([x, y, F + 0.05], [x, y, B - 0.05], 0.045, C.alu, 5);
      b.quad(S, sd * (W / 2 + 0.006), F + 0.15, F + 0.4, 0.43, 0.49, C.orange, null, M.mark); b.quad(S, sd * (W / 2 + 0.006), B - 0.4, B - 0.15, 0.43, 0.49, C.red, null, M.mark); b.num(S, sd * (W / 2 + 0.006), 0, 0.4, 0.13, C.white);
      if (b.hi) for (const q of [-0.7, 0, 0.7]) b.rod([x, 0.55, q], [x, 0.92, q], 0.035, C.alu, 4);
    }
    for (const z of [F + 0.05, B - 0.05]) for (const y of [0.8, 1.1]) b.rod([-W / 2 + 0.05, y, z], [W / 2 - 0.05, y, z], 0.045, C.alu, 5);
    b.prof([[B + 0.05, 1.78], [F - 0.05, 1.78], [F - 0.05, 1.84], [F + 0.5, 1.92], [B - 0.5, 1.92], [B + 0.05, 1.84]], W + 0.1, C.blue, 0.04); if (b.hi) b.quad('T', 1.926, -0.5, 0.5, -0.3, 0.3, C.blue, 'brand');
    b.pipe([[0, 0.4, F + 0.1], [0, 0.34, F - 0.86]], 0.09, C.dark, 6); b.cyl(0, 0.34, F - 0.92, 0.08, 0.05, 'y', C.chrome, 9); b.box(0, 0.36, B + 0.08, 0.2, 0.06, 0.18, C.dark);
    b.axles([-L * 0.32, L * 0.32], W - 0.02, 0.21, 0.15, { arch: null, steer: [0] }); b.soil(0.6, 0.6);
  },
  // המשטח הראשי של המעמיס (מרכזו z=0, אורך 6.1): גלילים, מובילי צד ומעצור
  deck(b) {
    const w = 3.2, l = 6.1, n = b.hi ? 15 : 0;
    b.box(0, 0, 0, w, 0.16, l, C.trim); b.quad('T', 0.162, -w / 2 + 0.1, w / 2 - 0.1, -l / 2 + 0.05, l / 2 - 0.05, C.alu, 'grid');
    for (let k = 0; k < n; k++) for (const x of [-0.78, 0.78]) b.cyl(x, 0.17, -l / 2 + 0.25 + k * (l - 0.5) / (n - 1), 0.055, 1.38, 'x', C.chrome, 7, 0);
    for (const sd of [-1, 1]) { b.cbox(sd * (w / 2 - 0.04), 0.02, 0, 0.14, 0.34, l, C.yellow, 0.04); b.quad(sd > 0 ? 'R' : 'L', sd * (w / 2 + 0.036), -l / 2 + 0.2, l / 2 - 0.2, 0.1, 0.24, C.white, 'hazY'); if (b.hi) for (const z of [-2.2, 0, 2.2]) b.cyl(sd * (w / 2 - 0.2), 0.3, z, 0.07, 0.2, 'y', C.orange, 8); }
    b.box(0, 0.16, l / 2 - 0.07, w - 0.3, 0.16, 0.08, C.red); b.soil(0.8, 0.3);
  },
  // הגשר הקדמי (מרכז z=0, אורך 2.5; השפה הקדמית ל-‎-Z) עם תא המפעיל משמאל
  bridge(b) {
    const w = 3.3, l = 2.5, x = -w / 2 + 0.4;
    b.box(0, 0, 0, w, 0.16, l, C.trim); b.quad('T', 0.162, -0.85, w / 2 - 0.1, -l / 2 + 0.05, l / 2 - 0.05, C.alu, 'grid');
    if (b.hi) for (let k = 0; k < 6; k++) b.cyl(0.4, 0.17, -l / 2 + 0.3 + k * 0.38, 0.055, 2.3, 'x', C.chrome, 7, 0);
    b.box(0, 0.02, -l / 2 - 0.05, w, 0.15, 0.1, C.black, M.rubber);
    b.cbox(w / 2 - 0.05, 0.02, 0, 0.13, 0.32, l, C.yellow, 0.04); b.pipe([[w / 2 - 0.05, 0.3, l / 2 - 0.1], [w / 2 - 0.05, 1.2, l / 2 - 0.1], [w / 2 - 0.05, 1.2, -l / 2 + 0.1], [w / 2 - 0.05, 0.3, -l / 2 + 0.1]], 0.055, C.yellow, 5); b.rod([w / 2 - 0.05, 0.75, l / 2 - 0.1], [w / 2 - 0.05, 0.75, -l / 2 + 0.1], 0.045, C.yellow, 5);
    b.prof([[0.9, 0.16], [-0.62, 0.16], [-0.66, 0.66], [-0.5, 1.5], [-0.4, 1.58], [0.78, 1.58], [0.9, 1.48]], 0.76, C.white, 0.05, x);
    b.patch([[x + 0.32, 0.7, -0.668], [x - 0.32, 0.7, -0.668], [x - 0.32, 1.42, -0.53], [x + 0.32, 1.42, -0.53]], C.glass, [0, 0.2, -1], 'sideD');
    for (const e of [-1, 1]) { const X = x + e * 0.388, q = [[X, 0.7, -0.52], [X, 0.7, 0.68], [X, 1.42, 0.68], [X, 1.42, -0.4]]; b.patch(e > 0 ? [q[1], q[0], q[3], q[2]] : q, C.glass, [e, 0, 0], e > 0 ? 'sideD' : 'sideE'); b.quad(e > 0 ? 'R' : 'L', X + e * 0.001, -0.56, 0.84, 0.5, 0.56, C.orange); }
    b.quad('B', 0.907, x - 0.3, x + 0.3, 0.7, 1.4, C.glass, 'sideE'); b.beacon(x, 1.58, 0.5); b.quad('L', -w / 2 - 0.006, -1.1, 1.1, 0.03, 0.14, C.white, 'hazY');
    if (b.hi) b.box(x, 1.5, -0.56, 0.5, 0.06, 0.06, C.lamp, M.work);
  },
  // מכולת אוויר: חתך קטום בתחתית, דפנות אלומיניום ווילון
  uld(b) {
    const R = (z) => [[-1.0, 0, z], [1.0, 0, z], [1.5, 0.5, z], [1.5, 1.6, z], [-1.5, 1.6, z], [-1.5, 0.5, z]]; b.loft([R(-0.75), R(0.75)], C.alu, 3);
    for (const sd of [-1, 1]) { b.quad(sd > 0 ? 'R' : 'L', sd * 1.506, -0.72, 0.72, 0.52, 1.56, C.alu, 'ulda'); b.quad(sd > 0 ? 'B' : 'F', sd * 0.756, -1.42, 0, 0.52, 1.56, C.alu, 'ulda'); b.quad(sd > 0 ? 'B' : 'F', sd * 0.756, 0, 1.42, 0.52, 1.56, C.alu, 'curtain'); }
  },
  // במת העובד של משאית השפכים: רצפה ומעקה
  lavlift(b) { b.box(0, 0, 0, 1.5, 0.07, 0.86, C.alu); b.quad('T', 0.074, -0.73, 0.73, -0.41, 0.41, C.alu, 'tread'); rail(b, -0.72, 0.72, -0.4, 0.4, 0.07, 1.0, C.yellow, 'F'); b.quad('B', 0.44, -0.7, 0.7, 0.0, 0.07, C.white, 'hazY'); },
  // דלת ההזזה של המיניבוס (ימין; x=0 על הדופן)
  cdoor(b) { b.cbox(0.02, 0.5, 0, 0.05, 1.66, 1.22, C.white, 0.02); b.quad('R', 0.048, -0.52, 0.52, 1.3, 2.05, C.glass, 'sideE'); b.quad('R', 0.048, -0.6, 0.6, 0.96, 1.03, C.orange); b.box(0.06, 1.1, 0.46, 0.03, 0.14, 0.05, C.dark); },
  leaf: (b) => leaf(b, 'L', -0.01, 0),
};
// הקטנים: נכנסים לערכה של המנות הקטנות
const Q = {
  scissor(b) { b.box(0, 0, 0, 0.11, 1, 0.17, C.yellow); for (const y of [0.01, 0.485, 0.96]) b.box(0, y, 0, 0.2, 0.03, 0.1, C.chrome); },
  chock(b) { b.prof([[0.17, 0], [-0.17, 0], [-0.04, 0.2], [0.04, 0.2]], 0.5, C.yellow, 0); },
  cone(b) { b.box(0, 0, 0, 0.42, 0.04, 0.42, C.orange, M.hivis); const r = (y) => Array.from({ length: 8 }, (_, s) => [Math.cos(s * 0.7854) * (0.155 - y * 0.18), y, Math.sin(s * 0.7854) * (0.155 - y * 0.18)]), ys = [0.04, 0.3, 0.5, 0.7]; for (let k = 0; k < 3; k++) b.loft([r(ys[k]), r(ys[k + 1])], k === 1 ? C.white : C.orange, k === 2 ? 2 : 0, M.hivis); },
  hose(b) { b.cyl(0, 0, -0.5, 0.06, 1, 'z', C.hose, 8, 0); },
  hoseW(b) { b.cyl(0, 0, -0.5, 0.035, 1, 'z', '#1c62ad', 7, 0, M.rubber); },
  hoseL(b) { b.cyl(0, 0, -0.5, 0.08, 1, 'z', '#7d868d', 9, 0, M.rubber); },
  wand(b) { b.cyl(0, -0.06, 0, 0.022, 0.14, 'y', C.dark, 5); b.cyl(0, -0.32, 0, 0.03, 0.4, 'y', C.wand, 6, 3, M.led); },
  // מזוודות: קשיחה, תיק ספורט, ותרמיל־ארגז (הגוון — של המופע)
  bag(b) { b.cbox(0, 0, 0, 0.58, 0.34, 0.4, '#ffffff', 0.05, false, M.tint); b.box(0, 0.34, 0, 0.18, 0.035, 0.04, C.dark); b.box(0, 0.1, 0.203, 0.4, 0.02, 0.006, C.dark); },
  bag2(b) { b.cyl(0, 0.16, 0, 0.17, 0.58, 'x', '#ffffff', 8, 3, M.tint); b.rod([-0.12, 0.31, 0], [0.12, 0.31, 0], 0.04, C.dark, 4); },
};
export const PARTS = Object.keys(P), BITS = Object.keys(Q);
/** הערכה הגדולה: כל הכלים והחלקים, קרוב, בינוני (שם + '~') ורחוק (שם + '^') */
export function buildBig(b) { for (const set of [V, P]) for (const k of Object.keys(set)) { b.model(k); set[k](b); b.model(k + '~', 1); set[k](b); b.model(k + '^', 2); set[k](b); } }
export function buildBits(b) {
  for (const k of BITS) { b.model(k); Q[k](b); }
  b.model('bay'); for (const sd of [-1, 1]) b.quad('T', 0, sd * 1.56 - 0.05, sd * 1.56 + 0.05, -4, 4, '#e9e9e4', null, M.flat);   // קווי המקום (אורך 8, נמתח לפי הכלי)
  for (const k of Object.keys(FLOOR)) { b.model('fl_' + k); b.quad('T', 0, -2.3, 2.3, -0.5, 0.5, C.dark, 'fl_' + k, M.flat); }   // שם על האספלט: נקרא למי שעומד מדרום
}
export { BUS_DOORS };
export const KINDS = Object.keys(V);

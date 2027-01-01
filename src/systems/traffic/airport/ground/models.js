// שירותי הקרקע — הדגמים: 14 הכלים והחלקים הנעים שלהם. כל דגם נבנה פעמיים מאותו קוד: קרוב (b.hi) ורחוק (שם + '~').
// המידות — VEH ב-plan.js. ‎-Z קדימה, ‎+X ימינה, y=0 הקרקע.
import { C, M } from './kit.js';
import { VEH } from './plan.js';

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
      b.pipe([[sd * (hw - 0.02), yt - 0.28, z + 0.3], [sd * (hw + 0.17), yt - 0.3, z + 0.1]], 0.035, C.dark);
      b.quad(S, X + sd * 0.004, z + 0.34, zb - 0.28, y0 + 0.3, y0 + 0.48, col, 'brand');
      b.cbox(sd * (hw - 0.1), y0 - 0.26, z + len * 0.3, 0.3, 0.05, 0.42, C.trim, 0.02); b.pipe([[sd * (hw - 0.06), ym + 0.1, zb - 0.1], [sd * (hw + 0.035), ym + 0.08, zb - 0.1], [sd * (hw + 0.035), y0 + 0.25, zb - 0.1]], 0.03, C.chrome);
    }
    b.cbox(sd * (hw + 0.19), yt - 0.74, z + 0.08, 0.1, 0.44, 0.17, C.dark, 0.03); b.quad('B', z + 0.172, sd * (hw + 0.19) - 0.04, sd * (hw + 0.19) + 0.04, yt - 0.71, yt - 0.34, C.chrome);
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

// ---------- הכלים ----------
const V = {
  // משאית מי שתייה: מכל נירוסטה מלבני־מעוגל, ארון שירות מאחור עם גלגלת כחולה, שעונים וידיות, סולם ומעבר למעלה
  water(b) {
    const { L, W } = DIM.water, F = -L / 2, B = L / 2, z0 = F + 2.02, z1 = B - 1.12, cy = 1.82, rx = W / 2 - 0.05, ry = 0.84;
    frame(b, F + 0.5, B - 0.1);
    cab(b, { z: F, w: W - 0.06, y0: 0.74, yt: 2.5, len: 1.82 });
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
};

export const KINDS = Object.keys(V);
export function buildVehicles(b) { for (const k of KINDS) { b.model(k); V[k](b); b.model(k + '~', false); V[k](b); } }

// טוק־טוק חשמלי (r9-cars-a): שלושה גלגלים, נהג מקדימה באמצע, ספסל נוסעים, גג בד ושמשה קדמית. form: 'tuk' — הולך בכל מקום בדרך של הטרקטורון
// (mesh_moto.js · buildMoto קורא ל-tuk). בפיזיקה ארבעה גלגלים במסלול רחב (pTrack) — יציב; בציור שלושה: הקדמי על הציר, האחוריים ב-ds.wx.
// ברמה הרחוקה (2) רשת הפרטים לא מצוירת (index.js), ולכן שם הכול נבנה בגוף. הצירים: x ימינה, y למעלה, z אחורה.
import { lin, LG, LIGHT_COLORS } from './geo.js';
import { tube, ell, disc, sheet, fender, rider, dim, amber, MAT as M, L_HEAD, L_TAIL } from './mesh_moto.js';

const fx = (c, mr) => ({ c: lin(c), m: 0, mr: mr || [0, 0.6] });
const paint = { c: [1, 1, 1], m: 1 }, lerp = (a, b, t) => a + (b - a) * t, SX = [-1, 1], FW = [0, 0, -1], UP = [0, 1, 0];
const CLOTH = fx('#efe6cf', [0, 0.85]), IN = fx('#5b574e', [0, 0.9]), SEAT = fx('#7b4326', [0, 0.6]), SEATD = fx('#4f2a17', [0, 0.7]), DARK = fx('#1b1d20', [0, 0.75]), GLOSS = fx('#0c0d0f', [0.05, 0.2]);
const PLATE_R = { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR };
const DRL = { c: [1, 1, 1], mr: [0, 0.3], g: LG.head };

/** הגלגלים: אחד קדמי באמצע, שניים מאחור (buildMoto) */
export const tukWheels = (info) => [[0, info.zF, true, false], [info.ds.wx, info.zR, false, false], [-info.ds.wx, info.zR, false, true]].map(([x, z, front, left]) => ({ x, y: info.r, z, r: info.r, front, left }));
/** מושבי הנוסעים (vehicles.seats): שניים על הספסל. d — המושב של הנהג */
export const tukSeats = (info, d) => [['rearL', -0.28], ['rearR', 0.28]].map(([id, x]) => ({ id, x, y: d.y - 0.03, z: info.zR - 0.07, door: null }));

export function tuk(X) {
  const { flare, info, r, zF, zR, lod } = X, B = X.B, P = B.shell, D = lod === 2 ? P : B.detail, far = lod === 2, k = (a, b, c) => (far ? c : lod ? b : a);
  const L = info.len / 2, fy = 0.36, W = 0.66, yR = 1.72; // fy — הרצפה, W — חצי הרוחב, yR — שפת הגג
  const skin = (f, nu, nv, want, mu, mv, a = paint, b = DARK) => { sheet(P, f, nu, nv, a, want); if (!far) sheet(P, f, mu, mv, b, want.map((q) => -q)); }; // פח מבחוץ, ובטנה גסה מבפנים
  const box = (T, x, y, z, sx, sy, sz, rr, a, o) => (lod ? T.box(x, y, z, sx, sy, sz, a, 0, (o && o.rx) || 0) : T.cbox(x, y, z, sx, sy, sz, rr, a, o || {}));

  // ---------- החרטום: מגן אחד עטוף מהרצפה עד לוח השעונים ----------
  const nw = (v) => lerp(0.4, 0.57, Math.sin(Math.min(1, v * 1.35) * Math.PI * 0.5)), nz = (v) => -L + 0.02 + 0.09 * (1 - v) ** 3 + 0.2 * v ** 2.2, ny = (v) => lerp(0.31, 1.02, v);
  const nose = (e = 0) => (u, v) => { const t = (u * 2 - 1) * 1.45, K = 1 - Math.cos(1.45); return [(Math.sin(t) / Math.sin(1.45)) * (nw(v) + e), ny(v), nz(v) - e + (0.34 * (1 - Math.cos(t))) / K]; };
  const onNose = (x, y, e) => { const v = (y - 0.31) / 0.71, u = Math.asin(Math.max(-1, Math.min(1, (x / nw(v)) * Math.sin(1.45)))) / 1.45 / 2 + 0.5; return nose(e)(u, v); };
  skin(nose(), k(14, 7, 5), k(6, 3, 2), FW, k(8, 4), k(3, 1));
  // לוח השעונים סוגר את ראש המגן
  sheet(P, (u, v) => { const p = nose()(u, 1); return [p[0] * lerp(1, 0.96, v), p[1] + 0.02 * Math.sin(v * Math.PI), lerp(p[2], -0.8, v)]; }, k(10, 6, 3), k(2, 1, 1), GLOSS, UP);
  if (!far) box(D, 0, 0.955, -0.8, 1.04, 0.13, 0.03, 0.01, DARK);
  // פס פגוש כהה, פה תחתון, ופס בהיר באמצע המגן
  if (!far) sheet(P, (u, v) => { const p = nose(0.012)(lerp(0.04, 0.96, u), lerp(0.02, 0.16, v)); return p; }, k(10, 5), 1, DARK, FW);
  if (!lod) sheet(D, (u, v) => onNose(lerp(-0.15, 0.15, u) * lerp(0.75, 1, v), lerp(0.47, 0.6, v), 0.007), 6, 2, M.void, FW);
  if (!lod) for (const q of [0.33, 0.66]) sheet(D, (u, v) => onNose(lerp(-0.14, 0.14, u), lerp(0.47, 0.6, q) + (v - 0.5) * 0.012, 0.012), 4, 1, M.alu, FW);
  if (!lod) disc(D, [0, 0.84, onNose(0, 0.84, 0.012)[2]], [0, 0.15, -1], 0.042, M.chrome, 18);
  // ---------- פנסים קדמיים ----------
  for (const s of SX) {
    const p = onNose(s * 0.33, 0.74, 0.012), n = [s * 0.36, 0.1, -1];
    const at = (o) => [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o];
    if (lod) disc(B.lights, at(0.02), n, 0.1, L_HEAD, lod === 1 ? 10 : 6);
    else { disc(D, at(0.012), n, 0.122, M.chrome, 22); disc(D, at(0.016), n, 0.108, M.gloss, 22); disc(B.lights, at(0.021), n, 0.1, DRL, 22); disc(D, at(0.024), n, 0.086, M.housing, 20); disc(B.lights, at(0.029), n, 0.062, L_HEAD, 18); }
    flare(at(0.06), [s * 0.2, 0, -1], 0.42, LG.head, LIGHT_COLORS[0]);
    if (!far) sheet(B.lights, (u, v) => onNose(s * lerp(0.27, 0.37, u), lerp(0.555, 0.59, v), 0.014), 2, 1, amber(s), FW);
  }
  // ---------- הגלגל הקדמי: כנף צמודה ומזלג ----------
  if (!far) {
    fender(P, zF, r, r + 0.055, 0.5, 2.9, 0.17, paint, { seg: k(10, 5), nx: k(4, 1), crown: 0.02 });
    for (const s of SX) { tube(D, [s * 0.085, r, zF], [s * 0.075, 0.62, zF + 0.1], 0.021, M.black, k(8, 4)); if (!lod) tube(D, [s * 0.06, r, zF], [s * 0.1, r, zF], 0.03, M.alu, 8); }
  }
  // ---------- רצפה, ספים ובית הסוללה ----------
  box(P, 0, fy - 0.05, 0.02, 1.16, 0.08, 2.0, 0.02, lod ? DARK : fx('#26282b', [0, 0.8]), { bot: M.void });
  for (const s of SX) box(P, s * 0.6, fy - 0.045, -0.16, 0.1, 0.13, 1.12, 0.03, paint, { bot: dim(paint, 0.4) });
  if (!lod) for (let i = 0; i < 6; i++) D.box(0, fy - 0.006, -0.62 + i * 0.12, 0.86, 0.01, 0.035, M.rubber);

  // ---------- הגוף האחורי: דפנות מעל הגלגלים, וגב מעוגל ----------
  const z0 = 0.36, ze = L - 0.05, ra = r + 0.075;
  const lowY = (z) => { const q = Math.abs(z - zR); return Math.max(fy - 0.08, q < ra ? r + Math.sqrt(ra * ra - q * q) : 0); };
  const topY = (z) => 0.86 + 0.1 * Math.min(1, Math.max(0, (z - z0) / 0.4)), wx = (y) => W - 0.05 * Math.max(0, (y - 0.7) / 0.3) ** 2 - 0.02 * Math.max(0, (0.5 - y) / 0.25);
  const nU = k(14, 7, 5), zs = far ? [z0, zR - ra, zR - ra * 0.5, zR + ra * 0.5, zR + ra, ze - 0.12] : null;
  for (const s of SX) {
    const zAt = (u) => (zs ? zs[Math.round(u * 5)] : lod ? lerp(z0, ze - 0.12, u) : u < 0.12 ? lerp(z0, zR - ra, u / 0.12) : u > 0.88 ? lerp(zR + ra, ze - 0.12, (u - 0.88) / 0.12) : zR - Math.cos(((u - 0.12) / 0.76) * Math.PI) * ra);
    const side = (Z) => (u, v) => { const z = Z(u), y = lerp(lowY(z), topY(z), v); return [s * wx(y), y, z]; };
    sheet(P, side(zAt), nU, k(3, 1, 1), paint, [s, 0, 0]); if (!far) sheet(P, side((u) => lerp(z0, ze - 0.12, u)), k(8, 3), 1, DARK, [-s, 0, 0]);
    if (!lod) { // שפת הקשת, ופס בהיר לאורך הדופן
      const arc = Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return [s * (wx(r + Math.sin(t) * ra) + 0.004), r + Math.sin(t) * ra, zR - Math.cos(t) * ra]; });
      D.sweep(arc, arc.map(() => [0.012, 0.014]), M.black, { seg: 4 });
      sheet(P, (u, v) => { const z = lerp(z0 + 0.03, ze - 0.12, u), y = lerp(0.74, 0.775, v); return [s * (wx(y) + 0.006), y, z]; }, 3, 1, CLOTH, [s, 0, 0]);
    }
    if (!far) { tube(P, [s * 0.625, topY(z0) - 0.005, z0 - 0.005], [s * 0.605, topY(ze), ze - 0.12], 0.02, GLOSS, k(8, 4)); box(D, s * 0.4, 0.36, zR, 0.03, 0.4, 0.5, 0.01, M.void); }
  }
  // הגב: עטוף בפינות (כמו החרטום), מהרצפה עד מתחת לחלון הבד
  const back = (e = 0) => (u, v) => { const t = (u * 2 - 1) * 1.5, y = lerp(0.3, 0.96, v), c = (1 - Math.cos(t)) / (1 - Math.cos(1.5)); return [(Math.sin(t) / Math.sin(1.5)) * (wx(y) + e), y, ze + e + 0.02 - 0.14 * c ** 1.6 - 0.03 * v]; };
  const onBack = (x, y, e) => { const v = (y - 0.3) / 0.66; return back(e)(Math.asin(Math.max(-1, Math.min(1, (x / wx(y)) * Math.sin(1.5)))) / 1.5 / 2 + 0.5, v); };
  skin(back(), k(14, 7, 5), k(3, 1, 1), [0, 0, 1], k(6, 3), 1);
  if (!far) sheet(P, (u, v) => back(0.02)(lerp(0.03, 0.97, u), lerp(0, 0.17, v)), k(10, 5), 1, DARK, [0, 0, 1]);
  if (!lod) { // קו מכסה תא המטען, ידית, ומאווררי הסוללה
    const li = [[-0.36, 0.5], [-0.36, 0.9], [0.36, 0.9], [0.36, 0.5], [-0.36, 0.5]].map(([x, y]) => onBack(x, y, 0.003));
    for (let i = 0; i < 4; i++) tube(D, li[i], li[i + 1], 0.004, M.void, 4);
    box(D, 0, 0.845, onBack(0, 0.845, 0.012)[2], 0.13, 0.025, 0.02, 0.006, M.chrome);
  }
  for (const s of SX) {
    const q = (y, hh, a, x0 = 0.44, x1 = 0.56) => sheet(B.lights, (u, v) => onBack(s * lerp(x0, x1, u), y + (v - 0.5) * hh, 0.014), lod ? 1 : 3, 1, a, [0, 0, 1], null, true);
    if (!lod) sheet(D, (u, v) => onBack(s * lerp(0.425, 0.575, u), lerp(0.475, 0.885, v), 0.006), 4, 2, M.gloss, [0, 0, 1]);
    q(0.8, 0.13, L_TAIL); if (!far) { q(0.665, 0.09, amber(s)); q(0.555, 0.09, L_TAIL); }
    flare(onBack(s * 0.5, 0.79, 0.04), [0, 0, 1], 0.3, LG.tail);
  }
  { const pz = onBack(0, 0.62, 0.014)[2]; box(D, 0, 0.62, pz - 0.006, 0.46, 0.13, 0.012, 0.004, M.black); sheet(B.lights, (u, v) => [(u - 0.5) * 0.42, 0.57 + v * 0.1, pz + 0.002], 1, 1, PLATE_R, [0, 0, 1], null, true); }
  if (!lod) { const bb = [[-0.5, 0.37, ze - 0.02], [-0.42, 0.37, ze + 0.055], [0.42, 0.37, ze + 0.055], [0.5, 0.37, ze - 0.02]]; D.sweep(bb, bb.map(() => 0.018), M.chrome, { seg: 8, ref: UP, cap0: true, cap1: true }); }

  // ---------- ספסל הנוסעים ----------
  const by = 0.72;
  box(P, 0, 0.5, zR + 0.03, k(0.78, 0.9, 1.2), 0.34, 0.5, 0.02, DARK);
  if (!far) box(D, 0, 0.635, zR + 0.0, 1.22, 0.03, 0.6, 0.01, DARK);
  box(P, 0, by, zR - 0.03, 1.14, 0.14, 0.52, 0.05, SEAT, { bot: SEATD });
  box(P, 0, by + 0.32, zR + (lod ? 0.2 : 0.255), 1.04, 0.5, 0.11, 0.045, SEAT, { rx: -0.13 });
  if (!lod) for (const x of [-0.285, 0, 0.285]) { D.box(x, by + 0.073, zR - 0.03, 0.012, 0.006, 0.46, SEATD); D.box(x, by + 0.32, zR + 0.198, 0.012, 0.42, 0.008, SEATD, 0, -0.13); }

  // ---------- מושב הנהג, כידון ושעונים ----------
  const seat = [0.79, -0.26];
  box(P, 0, 0.5, seat[1] + 0.03, 0.34, 0.3, 0.34, 0.03, DARK);
  box(P, 0, seat[0] - 0.06, seat[1] + 0.02, 0.46, 0.11, 0.42, 0.045, SEAT, { bot: SEATD });
  box(P, 0, seat[0] + 0.21, seat[1] + 0.25, 0.44, 0.34, 0.075, 0.035, SEAT, { rx: -0.1 });
  const rod = [0.32, 1.03, -0.68];
  if (!far) {
    tube(D, [0, 0.42, zF + 0.17], [0, rod[1] - 0.03, rod[2] - 0.03], 0.03, M.black, k(10, 5));
    const hb = [[-0.24, rod[1], rod[2]], [-0.1, rod[1] - 0.03, rod[2] - 0.05], [0.1, rod[1] - 0.03, rod[2] - 0.05], [0.24, rod[1], rod[2]]];
    D.sweep(hb, hb.map(() => 0.015), M.frame, { seg: k(8, 4), ref: UP });
    for (const s of SX) tube(D, [s * 0.22, rod[1], rod[2]], [s * rod[0], rod[1], rod[2]], 0.019, M.rubber, k(10, 5));
    if (!lod) { box(D, 0, rod[1] + 0.005, rod[2] - 0.075, 0.24, 0.1, 0.08, 0.025, M.gloss, { rx: 0.5 }); for (const s of SX) box(D, s * 0.2, rod[1], rod[2] - 0.005, 0.05, 0.05, 0.05, 0.012, M.black); }
  }

  // ---------- השמשה, העמודים והגג ----------
  const g0 = [0.53, 1.02, -1.05], g1 = [0.5, yR - 0.02, -0.76], zB = 0.12, roofZ = [-0.84, L - 0.05];
  const gl = (u, v) => { const x = (u * 2 - 1); return [x * lerp(g0[0], g1[0], v), lerp(g0[1], g1[1], v), lerp(g0[2], g1[2], v) - 0.05 * (1 - x * x)]; };
  sheet(B.glass, gl, k(8, 4, 2), k(2, 1, 1), { t: 0 }, FW);
  const post = (a, b, rr, m) => (far ? P.sweep([a, b], [rr, rr], m, { seg: 3, ref: [1, 0, 0] }) : tube(P, a, b, rr, m, k(6, 4)));
  for (const s of SX) {
    post([s * g0[0], g0[1] - 0.04, g0[2] + 0.01], [s * g1[0], g1[1] + 0.03, g1[2]], 0.024, GLOSS);
    post([s * 0.6, fy - 0.02, zB], [s * 0.565, yR + 0.02, zB - 0.02], 0.022, GLOSS);
    post([s * 0.59, 0.94, ze - 0.12], [s * 0.565, yR + 0.02, ze - 0.14], 0.024, GLOSS);
  }
  if (!lod) {
    for (const v of [0.02, 0.98]) { const e = Array.from({ length: 7 }, (_, i) => gl(i / 6, v)); D.sweep(e, e.map(() => 0.014), M.gloss, { seg: 6, ref: UP }); }
    tube(D, [0.05, 1.04, -1.115], [-0.3, 1.3, -1.025], 0.007, M.black, 5); // מגב
    for (const s of SX) { // מעקה אחיזה מאחורי הנהג, וזרוע המראה
      tube(D, [s * 0.6, 0.9, zB], [0, 0.93, zB + 0.02], 0.016, M.chrome, 8); 
      tube(D, [s * 0.5, 1.52, -0.82], [s * 0.64, 1.42, -0.86], 0.008, M.black, 6);
      box(D, s * 0.7, 1.38, -0.86, 0.13, 0.17, 0.03, 0.014, M.gloss); box(D, s * 0.7, 1.38, -0.842, 0.105, 0.145, 0.004, 0.002, M.chrome);
    }
  } else if (!far) for (const s of SX) D.box(s * 0.7, 1.38, -0.86, 0.13, 0.17, 0.03, M.black);
  // גג הבד: קמור לרוחב, נופל מעט בקצוות, ומתחתיו בטנה
  const roof = (dy = 0) => (u, v) => { const a = u * 2 - 1, c = v * 2 - 1; return [a * 0.655, yR + 0.115 - 0.095 * Math.abs(a) ** 2.6 - 0.05 * Math.abs(c) ** 4 + dy, lerp(roofZ[0], roofZ[1], v)]; };
  sheet(P, roof(), k(10, 6, 4), k(6, 2, 2), CLOTH, UP); if (!far) sheet(P, roof(-0.012), k(6, 4), k(3, 1), IN, [0, -1, 0]);
  if (!lod) for (const v of [0.02, 0.27, 0.51, 0.75]) sheet(P, (u, w) => { const p = roof(0.004)(u, v + (w - 0.5) * 0.01); return [p[0], p[1], p[2]]; }, 10, 1, dim(CLOTH, 0.62), UP); // הקשתות שמתחת לבד
  // השפה התלויה: פסים בצבע הרכב ולבן, בדפנות ומלפנים
  const strip = (n, f, want) => { for (let i = 0; i < n; i++) sheet(P, (u, v) => { const t = (i + u) / n, p = f(t); return [p[0], p[1] - v * (0.085 + (lod ? 0 : 0.028 * Math.sin(u * Math.PI))), p[2]]; }, lod ? 1 : 3, 1, lod || i % 2 ? CLOTH : paint, want, lod ? null : i % 2 ? CLOTH : paint); };
  if (!far) { for (const s of SX) strip(k(12, 1), (t) => { const p = roof()(s > 0 ? 1 : 0, t); return [p[0] + s * 0.004, p[1] + 0.006, p[2]]; }, [s, 0, 0]); }
  sheet(P, (u, v) => { const p = roof()(u, 0); return [p[0] * 0.99, p[1] + 0.004 - v * 0.1, p[2] - 0.004 - 0.02 * v]; }, k(8, 4, 2), 1, paint, FW); // מצחייה מעל השמשה
  if (!lod) sheet(B.lights, (u, v) => { const p = roof()(lerp(0.36, 0.64, u), 0); return [p[0], p[1] - 0.034 - v * 0.034, p[2] - 0.022]; }, 4, 1, DRL, FW); // פס אור במצחייה
  // גב הבד עם חלון
  const cl = (e) => (u, v) => { const a = u * 2 - 1, y = lerp(0.95, yR + 0.02 + 0.095 * (1 - Math.abs(a) ** 2.6), v); return [a * lerp(0.6, 0.64, v), y, ze - 0.02 - 0.1 * Math.abs(a) ** 5 + e]; };
  skin(cl(0), k(10, 5, 4), k(2, 1, 1), [0, 0, 1], k(5, 3), 1, CLOTH, IN);
  if (!far) sheet(P, (u, v) => cl(0.006)(lerp(0.17, 0.83, u), lerp(0.27, 0.8, v)), k(8, 3), 1, GLOSS, [0, 0, 1]);
  if (!lod) sheet(B.glass, (u, v) => cl(0.012)(lerp(0.19, 0.81, u), lerp(0.3, 0.77, v)), 8, 1, { t: 2 }, [0, 0, 1]);

  const who = { hip: seat, hand: [rod[0] - 0.045, rod[1] + 0.004, rod[2] + 0.006], foot: [0.17, fy + 0.012, -0.7], knee: 0.35, lean: 0.03, open: true, cap: true, col: { jacket: '#f0efe9', pants: '#23262c', helmet: '#15161a', trim: '#f0efe9', shoe: '#17181a' } };
  if (!lod) rider(P, who, 0); else if (!far) mini(P, who);
  return seat;
}

// הנהג מרחוק (רמה 1): אותה תנוחה, ~150 משולשים
function mini(P, o) {
  const R = (c) => ({ c: lin(c), m: 0, mr: [0, 0.8], g: 3 }), J = R(o.col.jacket), Q = R(o.col.pants), skin = R('#d9a47c'), hat = R(o.col.helmet), [hy, hz] = o.hip;
  P.sweep([[0, hy, hz], [0, hy + 0.36, hz], [0, hy + 0.55, hz]], [[0.17, 0.13], [0.19, 0.12], [0.08, 0.07]], J, { seg: 6, cap1: true });
  ell(P, [0, hy + 0.72, hz - 0.05], 0.085, 0.115, 0.1, skin, 6, 4); ell(P, [0, hy + 0.76, hz - 0.03], 0.095, 0.09, 0.105, hat, 6, 3, 0.3, [0, Math.PI * 2, 0, Math.PI * 0.5]);
  for (const s of SX) {
    P.sweep([[s * 0.19, hy + 0.47, hz], [s * 0.27, hy + 0.2, hz - 0.12], [s * o.hand[0], o.hand[1], o.hand[2]]], [0.055, 0.05, 0.04], J, { seg: 4, ref: [0, 0.3, 1] });
    P.sweep([[s * 0.1, hy + 0.05, hz], [s * 0.15, hy + 0.09, hz - 0.4], [s * o.foot[0], o.foot[1] + 0.04, o.foot[2] + 0.03]], [0.085, 0.07, 0.05], Q, { seg: 4 });
  }
}

// פנים שלב 4 — "המתחם של טורבו" (המוסך הגדול). בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד" ו"לא יכול לרדת בכמות התאים והגודל והעיצוב".
// מידות מהחוץ (city/growth/world3d.js, frames.js): האולם x ‎-38..38, ‏z 0..28, גובה 9.5, ‏9 פתחים של 8.44 מ' בחזית (תאים 1–8 + תא צבע בתא 9, x 29.6..38);
// בניין הקבלה x 44..88, ‏z 6..28; מעבר הקישור x 38..44 (משרד מנהל העבודה). הכול על קומת קרקע אחת (המנוע שטוח): הקומה העליונה שבחוץ — אטריום גבוה לקבלה.
// התאים: 1 תיקון ושדרוגים (מתקן הרמה, רכב מורם 1.6 מ') · 2 שירות (בור) · 3 קבלת רכב גרור · 4 מנוע וגיר (מנוף מנועים, ריתוך) · 5 אבחון ממוחשב · 6 ליטוש וניקיון
// · 7 צמיגים וחישוקים · 8 מבחן כוח (דינמומטר) · 9 תא צבע (סגור, זכוכית). מאחור: מחסן חלקים עם מדפים ומלגזה, קיר כלים, חדר צמיגים. קבלה, לקוחות, קפה, קיר "לוח עבודות".
// הפריסה המלאה: data/garage/interiors.json, docs/v2/garage_interiors/LAYOUTS.md. כל הדמויות גברים/ילד אחד.
import { FACE } from './kit.js';
import {
  C, at, THREE, mbox, solid, foldAll, sofa, chair, officeChair, table, desk, counter, plant, clock, noticeBoard, lockerRow, showerStall, basin, pillar, gateFrame, bayLabel, drain,
  toolTrolley, compressor, hoseReel, forklift, addSparks,
} from './lib.js';
import { ext, unit, man, engine, extinguisher, pipe, wheel, carOnStands, rollingChassis, carDoor, monitor, mug, coffeeMachine, fridge, frame, pendant, highbay, tireStack, toolBoard } from './props45.js';

const BAYS = ['תיקון ושדרוגים', 'שירות', 'קבלת רכב גרור', 'מנוע וגיר', 'אבחון ממוחשב', 'ליטוש וניקיון', 'צמיגים וחישוקים', 'מבחן כוח', 'תא צבע'];
const bx = (i) => -33.78 + 8.44 * i;                    // מרכז תא i (0..8)
const CARTONS = ['#c49a5a', '#b98f55', '#2f6fb0', '#c9a24a', '#c49a5a', '#8d969c', '#b98f55', '#c8312b'];
// מתקן ההרמה של הערכה — עם רכב ברמת הפירוט הנמוכה (הוא רשת נפרדת ורחוק מהכניסה)
export function liftLow(K, x, z, yaw, color, H, period, type, lod = 2) { const cg = K.carGeo; K.carGeo = (c, o) => cg(c, { ...o, type, lod }); const g = K.lift(x, z, yaw, color, H, period); K.carGeo = cg; return g; }
// אדם יושב על ספה/כיסא (הפנים של הרהיט ל-‎+lz): lx — הסטה לאורך הספה
export function sitOn(K, x, z, yaw, lx = 0, o = {}, lz = 0.14) { const [px, pz] = at(x, z, yaw)(lx, lz); return man(K, px, pz, yaw + Math.PI, { pose: 'sit', col: false, ...o }); }
// פאנל קיר תחתון (צבוע, עם פס) לאורך קטע; הקיר עצמו כבר קיים — בלי התנגשות נוספת. inward — הנורמל כמו ב-K.wall
export function dado(K, ax, az, bx2, bz, h, c, o = {}) {
  const L = Math.hypot(bx2 - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx2 - ax) / L, e = 0.018, mx = (ax + bx2) / 2, mz = (az + bz) / 2, yaw = Math.atan2(nx, nz), u = unit(K, mx, mz, yaw);
  K.wall(ax + nx * e, az + nz * e, bx2 + nx * e, bz + nz * e, 0.31, h, c, { solid: false, mat: o.mat || 'block', full: [0, L, 0.31, 1000] });
  u.box(0, 0, 0.02, L, 0.05, 0.31, o.foot || '#23272b', o.footMat || 'rubber'); if (o.line !== null) u.box(0, h, 0.012, L, 0.035, o.lineH || 0.09, o.line || C.yel, o.lineMat || 'carpaint');
}
// פסי אזהרה צהוב־שחור על הרצפה (מלבן לאורך x)
function hazard(K, x, z, w, d = 0.3) { const u = unit(K, x, z), n = Math.round(w / 0.45); for (let i = 0; i < n; i++) { const a = -w / 2 + i * w / n, q = w / n; u.quad([a, 0.008, d / 2], [a + q / 2, 0.008, d / 2], [a + q, 0.008, -d / 2], [a + q / 2, 0.008, -d / 2], C.yel, 'epoxy'); u.quad([a + q / 2, 0.008, d / 2], [a + q, 0.008, d / 2], [a + q * 1.5, 0.008, -d / 2], [a + q, 0.008, -d / 2], '#1d2023', 'epoxy'); } }
// אי עבודה בין תאים: ארון פלדה כפול, משטח עץ, כלים ומסך. לאורך z
function island(K, x, z, k) {
  const u = unit(K, x, z, Math.PI / 2), c = k % 2 ? '#b3261e' : '#2563a5';
  u.box(0, 0, 0, 2.3, 0.5, 0.1, '#1d2023', 'rubber'); u.box(0, 0.1, 0, 2.4, 0.6, 0.74, c, 'carpaint'); u.box(0, 0.84, 0, 2.5, 0.7, 0.06, '#8a6238', 'wood');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let q = 0; q < 3; q++) { u.box((i - 1) * 0.79, 0.14 + q * 0.23, s * 0.305, 0.74, 0.016, 0.21, c, 'carpaint'); u.quad([(i - 1) * 0.79 - s * 0.25, 0.3 + q * 0.23, s * 0.316], [(i - 1) * 0.79 + s * 0.25, 0.3 + q * 0.23, s * 0.316], [(i - 1) * 0.79 + s * 0.25, 0.325 + q * 0.23, s * 0.316], [(i - 1) * 0.79 - s * 0.25, 0.325 + q * 0.23, s * 0.316], '#d5dade', 'chrome'); }
  monitor(u, 0.7, 0.9, 0, 0.5, k % 2 ? 1 : -1, k); u.rbox(-0.2, 0.9, 0.05, 0.42, 0.2, 0.18, '#c8312b', 'carpaint', 0.03); u.tube([[-0.34, 1.08, 0.05], [-0.3, 1.14, 0.05], [-0.1, 1.14, 0.05], [-0.06, 1.08, 0.05]], 0.012, '#23272b', 'rubber', 4);
  for (let i = 0; i < 4; i++) u.rod(-1.05 + i * 0.13, 0.9, -0.15 + (i % 2) * 0.2, 0.045, 0.045, 0.16 + (i % 2) * 0.05, ['#e0a020', '#2f6fb0', '#c8312b', '#3f8f5a'][i], 'carpaint', 8); u.beam([-0.7, 0.915, 0.2], [-0.42, 0.915, 0.24], 0.025, '#d5dade', 'chrome'); u.beam([-0.72, 0.915, -0.2], [-0.5, 0.915, -0.16], 0.02, '#d5dade', 'chrome');
  K.col.box(x, z, 0.32, 1.24);
}
// שטיח / משטח על הרצפה עם שוליים
export function rug(K, x, z, w, d, c = '#243a58', edge = C.yel, y = 0.004) { K.box(x, y, z, w, d, 0.01, edge, { mat: 'carpet', noAO: true }); K.box(x, y + 0.004, z, w - 0.24, d - 0.24, 0.01, c, { mat: 'carpet', noAO: true }); }

// האולם הראשי (9 פתחים: 8 תאים + תא צבע). hq=true — המטה (שלב 5): אפוקסי בהיר עם תאים בכחול־טורבו, פסי לד, מצלמות, דגלים, פתח רחב אל המגדל
export function* buildHall(K, hq = false) {
  const HX0 = -38, HX1 = 38, HZ1 = 28, HH = 9.5, CZ = 11.5, U = unit(K, 0, 0); ext(K).cur.slice = true;

  // ===== האולם הראשי: 9 פתחים, רצפה מחולקת (בור שירות בתא 2) =====
  const gates = Array.from({ length: 9 }, (_, i) => ({ side: 'front', a: bx(i) - 2.7, b: bx(i) + 2.7, h: 4.8 }));
  const right = hq ? [{ side: 'right', a: 22.3, b: 25.3, h: 3.0 }, { side: 'right', a: 7, b: 21, h: 3.2 }] : [{ side: 'right', a: 22.5, b: 24.1, h: 2.3 }, { side: 'right', a: 6, b: 20, h: 3.2 }];
  yield;
  K.room(HX0, 0, HX1, HZ1, HH, { wall: hq ? '#eef1f3' : '#e9e8e3', wallMat: 'block', ceil: hq ? '#aeb8c0' : '#b9bcba', ceilMat: 'rib', floor: false, doors: [...gates, ...right] });
  yield;
  // קיר תחתון צבוע עם פס: אחורי, צד שמאל, וקטעי הקיר שבין השערים
  { const D = hq ? '#1f4c86' : '#3d5a70', L = { line: C.yel };
    dado(K, HX1, HZ1, HX0, HZ1, 2.1, D, L); dado(K, HX0, HZ1, HX0, 0, 2.1, D, L); if (hq) { dado(K, HX1, 25.3, HX1, HZ1, 2.1, D, L); dado(K, HX1, 21, HX1, 22.3, 2.1, D, L); dado(K, HX1, 0, HX1, 7, 2.1, D, L); }
    yield;
    for (let i = 0; i <= 9; i++) { const a = i ? bx(i - 1) + 3.0 : HX0, b = i < 9 ? bx(i) - 3.0 : HX1; if (b - a > 0.3) dado(K, a, 0, b, 0, 2.1, D, L); } }
  yield;
  // רצפת אפוקסי: תאים בגוון אחד, מסביב גוון אחר; חור לבור שירות בתא 2 (x = bx(1) ± 0.6, z 8.2..13.8)
  { const px = bx(1), a = px - 0.6, b = px + 0.6, z0 = 8.2, z1 = 13.8, A = hq ? '#a4aeb6' : '#a9aeb0', B = hq ? '#3a6ca8' : '#7f888e', E = { mat: 'epoxy' }, F0 = 5.4, F1 = 17.4;
    K.flat(HX0, 0, HX1, F0, 0, A, true, E); K.flat(HX0, F1, HX1, HZ1, 0, A, true, E);
    K.flat(HX0, F0, HX1, z0, 0, B, true, E); K.flat(HX0, z1, HX1, F1, 0, B, true, E); K.flat(HX0, z0, a, z1, 0, B, true, E); K.flat(b, z0, HX1, z1, 0, B, true, E);
    yield;
    // בור: קירות פנימיים, תחתית, מדרגות ברזל, מעקה צהוב וסורגים
    for (const [ax, az, cx, cz] of [[b, z0, a, z0], [b, z1, b, z0], [a, z1, b, z1], [a, z0, a, z1]]) K.wall(ax, az, cx, cz, -1.5, 0, '#c9d2d6', { solid: false, mat: 'tile' });
    K.flat(a, z0, b, z1, -1.5, '#3b4146', true, E); K.box(px, -1.45, (z0 + z1) / 2, 0.5, 5.4, 0.04, '#4a5058', { mat: 'metal' });
    yield;
    for (let k = 0; k < 5; k++) K.box(px - 0.42, -1.3 + k * 0.3, z1 - 0.25, 0.3, 0.3, 0.04, C.steel, { metal: true });
    yield;
    for (const s of [-1, 1]) { K.box(px + s * 0.7, 0, (z0 + z1) / 2, 0.14, 5.9, 0.05, C.yel, { mat: 'carpaint' }); K.box(px, 0, s < 0 ? z0 - 0.08 : z1 + 0.08, 1.5, 0.14, 0.05, C.yel, { mat: 'carpaint' }); K.box(px + s * 0.57, -0.5, (z0 + z1) / 2, 0.04, 3.4, 0.09, '#fff2cf', { glow: true }); }
    K.light(px, -0.3, (z0 + z1) / 2, { w: 0.2, d: 3.4, I: 0.5, r: 5 }); K.col.box(px, (z0 + z1) / 2, 0.62, 2.8); K.part('pit'); }

  // קווי תאים, שמות, דלתות, שלטים תלויים, מספרים, תעלות; פסי תאורה ו"חלונות גג"
  for (let i = 0; i <= 9; i++) U.quad([-38 + 8.44 * i - 0.07, 0.008, 17.4], [-38 + 8.44 * i + 0.07, 0.008, 17.4], [-38 + 8.44 * i + 0.07, 0.008, 1.2], [-38 + 8.44 * i - 0.07, 0.008, 1.2], C.yel, 'epoxy');
  U.quad([HX0, 0.007, 17.5], [HX1, 0.007, 17.5], [HX1, 0.007, 17.38], [HX0, 0.007, 17.38], C.yel, 'epoxy');
  yield;
  for (let k = 0; k < 20; k++) U.quad([-37.9 + k * 3.8, 0.007, 19.56], [-36 + k * 3.8, 0.007, 19.56], [-36 + k * 3.8, 0.007, 19.44], [-37.9 + k * 3.8, 0.007, 19.44], '#f4f3ea', 'epoxy');                 // נתיב נסיעה פנימי מקווקו
  yield;
  for (let i = 0; i < 9; i++) {
    const x = bx(i);
    gateFrame(K, x, 0, 5.4, 4.8); hazard(K, x, 0.5, 5.2);
    K.sign(x, 5.75, 0.72, 3.4, 0.9, K.text(`תא ${i + 1}\n${BAYS[i]}`, { bg: '#0a141d', fg: C.yel, frame: i === 8 ? '#2fe08a' : C.turbo }), FACE.back, [0.6, 0.7], 512);
    bayLabel(K, x, 3.0, i + 1, BAYS[i]);
    if (i < 8) drain(K, x, 6.6, 5.4);
    yield;
    // שלט התקדמות (GSVC: תיקון 4 שנ׳, צבע 5, חישוקים 4, שדרוג 3) מעל סוף התא — מסגרת פלדה על שני מוטות
    K.sign(x, 3.5, 17.84, 3.0, 0.55, (g, w, h) => {
      g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = '#183a55'; g.fillRect(w * 0.06, h * 0.55, w * 0.88, h * 0.28);
      const pr = [0.7, 0.45, 0.25, 0.9, 0.55, 0.8, 0.35, 0.65, 0.5][i]; g.fillStyle = i === 8 ? '#2fe08a' : C.yel; g.fillRect(w * 0.06, h * 0.55, w * 0.88 * pr, h * 0.28);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.4}px Arial`; g.fillText(`${['תיקון', 'שירות', 'גרירה', 'שדרוג', 'אבחון', 'ליטוש', 'צמיגים', 'בדיקה', 'צבע'][i]} — ${Math.round(pr * 100)}%`, w / 2, h * 0.28);
    }, FACE.door, [0.5, 0.6], 384);
    U.box(x, 3.46, 17.92, 3.1, 0.12, 0.63, '#23282d', 'metal'); for (const s of [-1.3, 1.3]) U.box(x + s, 4.09, 17.92, 0.035, 0.035, HH - 4.4, '#6d747a', 'metal');
    yield;
    // פס לד תלוי מעל כל תא: גוף מתכת, נורה, כבלים
    U.box(x, 6.62, 11, 0.36, 5.2, 0.1, '#5a6268', 'metal'); U.box(x, 6.58, 11, 0.26, 5.1, 0.04, '#fffaf0', 'glow'); for (const z of [8.8, 13.2]) U.box(x, 6.72, z, 0.015, 0.015, HH - 7.0, '#3a4046', 'metal'); K.light(x, 6.6, 11, { w: 0.3, d: 5, I: 0.95, r: 7.5 });
    K.box(x, HH - 0.06, 14, 3.2, 18, 0.05, '#ffffff', { mat: 'sky', bottom: true }); for (const s of [-1.65, 1.65]) K.box(x + s, HH - 0.2, 14, 0.12, 18.2, 0.2, '#c4c9cd', { metal: true });   // חלון גג
  }
  yield;
  for (const x of [-26, -9, 9, 26]) { highbay(K, x, 6.5, 23.6, HH); K.light(x, 6.5, 23.6, { w: 0.7, d: 0.7, I: 0.95, r: 8 }); }
  yield;
  for (const x of [-38 + 8.44 * 3, -38 + 8.44 * 6]) for (const z of [3.6, 18]) pillar(K, x, z, HH - 0.9);
  yield;
  // קורות מסבך: אגד עליון ותחתון ואלכסונים; צינור כיבוי אדום, תעלת אוויר עגולה, מגש כבלים, קו אוויר דחוס כחול
  for (const z of [3.6, 18]) { K.box(0, HH - 0.3, z, 76, 0.26, 0.16, '#8a939a', { metal: true }); K.box(0, HH - 1.0, z, 76, 0.2, 0.14, '#8a939a', { metal: true }); for (let k = 0; k < 24; k++) { const a = -38 + k * 3.1667; U.beam([a, HH - 0.95, z], [a + 1.583, HH - 0.25, z], 0.08, '#98a1a8'); U.beam([a + 1.583, HH - 0.25, z], [a + 3.1667, HH - 0.95, z], 0.08, '#98a1a8'); } }
  yield;
  for (const z of [10.8, 24.6]) K.box(0, HH - 0.55, z, 76, 0.22, 0.45, '#98a1a8', { metal: true });
  pipe(K, [[HX0, 8.2, 4.6], [HX1, 8.2, 4.6]], 0.06, '#c4231d', 'carpaint', 6, 7.6); for (let i = 0; i < 9; i++) { U.beam([bx(i) + 2.4, 8.2, 4.6], [bx(i) + 2.4, 8.2, 15], 0.05, '#c4231d', 'carpaint'); for (const z of [7, 13]) U.box(bx(i) + 2.4, 8.05, z, 0.06, 0.06, 0.12, '#d9b04a', 'metal'); }
  pipe(K, [[-37.5, 7.5, 21.2], [28.8, 7.5, 21.2]], 0.4, '#b9c1c7', 'metal', 10, 6); for (const x of [-30, -17, -4, 9, 22]) U.box(x, 7.02, 21.2, 0.7, 0.45, 0.12, '#8b939a', 'metal');
  U.box(-4, 5.6, 27.55, 66, 0.35, 0.05, '#7b838a', 'metal'); for (const [o, c] of [[-0.1, '#1d2023'], [0, '#2f6fb0'], [0.09, '#d9711c']]) U.tube([[-37, 5.68, 27.55 + o], [29, 5.68, 27.55 + o]], 0.035, c, 'rubber', 5, { caps: false });
  U.tube([[-11.6, 3.3, 27.86], [28.6, 3.3, 27.86]], 0.035, '#2f7fe0', 'carpaint', 6); for (const x of [-9, -3, 0, 5, 12, 27]) { U.tube([[x, 3.3, 27.86], [x, 1.5, 27.86]], 0.022, '#2f7fe0', 'carpaint', 5); U.box(x, 1.42, 27.84, 0.07, 0.08, 0.1, C.yel, 'metal'); }
  yield;
  // צינורות פליטה גמישים יורדים מהתקרה
  for (const i of [1, 4, 7]) { const x = bx(i) + 1.0; U.lathe(x, 6.3, CZ + 3.4, [[0.3, -0.16], [0.34, -0.16], [0.34, 0.16], [0.3, 0.16]], '#c8312b', 'carpaint', 12, 'x'); U.tube([[x, 6.1, CZ + 3.4], [x + 0.1, 4.2, CZ + 3.5], [x - 0.1, 2.2, CZ + 3.6], [x - 0.3, 0.75, CZ + 3.2], [x - 0.35, 0.4, CZ + 2.75]], [0.11, 0.11, 0.11, 0.11, 0.13], '#d98a1c', 'rib', 7); U.box(x, 6.55, CZ + 3.4, 0.5, 0.1, HH - 7.1, '#6d747a', 'metal'); }
  yield;
  for (const [i, z] of [[2, 14.8], [4, 14.8], [5, 14.8], [7, 14.8]]) island(K, -38 + 8.44 * i, z, i);
  yield;
  for (const x of [-25.34, 0, 25.3]) { extinguisher(K, x + 3.9, 0.9, 0.16, Math.PI); K.sign(x + 3.9, 1.6, 0.05, 0.4, 0.4, K.text('מטף', { bg: '#c4161c', fg: '#fff' }), FACE.back, [0.6, 0.7], 96); }
  yield;
  for (const [y, h, c] of [[6.25, 0.34, C.turbo], [6.62, 0.1, C.yel]]) { K.box(0, y, HZ1 - 0.012, 76, 0.02, h, c, { mat: 'block' }); K.box(HX0 + 0.012, y, 14, 0.02, 28, h, c, { mat: 'block' }); }   // פסי טורבו לאורך הקיר
  yield;
  K.part('hall');

  // ===== תא 1: תיקון ושדרוגים — מתקן הרמה, רכב מורם, שני מכונאים =====
  { const x = bx(0); liftLow(K, x, CZ, 0, '#c8312b', 1.75, 26, 'sedan'); man(K, x + 0.7, CZ - 1.5, Math.PI, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'work', moving: true, aim: 1.9 }); man(K, x - 2.7, CZ + 2.2, 1.2, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'hold' }); toolTrolley(K, x + 2.7, CZ + 0.2, -Math.PI / 2); hoseReel(K, HX0 + 0.3, 3.4, 6); U.lathe(x + 2.6, 0, CZ + 2.4, [[0, 0], [0.29, 0], [0.29, 0.3], [0.27, 0.32], [0.29, 0.34], [0.29, 0.6], [0.27, 0.62], [0.29, 0.64], [0.29, 0.9], [0, 0.88]], '#2563a5', 'carpaint', 14); K.col.box(x + 2.6, CZ + 2.4, 0.3, 0.3); }
  yield;
  // ===== תא 2: שירות — רכב מעל הבור, מכונאי בבור =====
  { const x = bx(1); K.car(x, CZ + 0.2, 0, '#f5b700', { hood: true, type: 'hatch', lod: 2 }); man(K, x, CZ - 2.4, Math.PI, { y: -1.45, overall: true, hat: 'cap', shirt: '#3f5a78', pose: 'work', moving: true, aim: 2.2, col: false }); toolTrolley(K, x + 2.5, CZ - 1.0, -Math.PI / 2); K.box(x - 2.2, 0.0, CZ + 1.4, 0.9, 0.55, 0.1, '#23272b', { mat: 'rubber' }); for (let k = 0; k < 4; k++) U.rbox(x - 2.5 + (k % 2) * 0.34, 0, CZ - 1.2 + (k >> 1) * 0.34, 0.24, 0.16, 0.32, ['#1d5fa8', '#c8312b', '#e0a020', '#2f8f4a'][k], 'carpaint', 0.03); }
  yield;
  // ===== תא 3: קבלת רכב גרור — ג'יפ עם נזק קל, דולי, קונוסים, מכונאי עם לוח רישום =====
  { const x = bx(2); K.car(x, CZ + 0.3, 0, '#2f7fd1', { kind: 'pickup', lod: 2 }); U.quad([x - 0.93, 0.55, CZ - 2.3], [x - 0.4, 0.6, CZ - 2.42], [x - 0.42, 0.95, CZ - 2.34], [x - 0.9, 0.9, CZ - 2.2], '#1a1416', 'rubber', true); U.box(x - 0.1, 0.0, CZ - 3.2, 1.7, 0.16, 0.2, '#2563a5', 'carpaint', 0.25);
    U.box(x, 0.14, CZ + 4.0, 1.9, 0.12, 0.08, C.yel, 'carpaint'); U.box(x, 0.16, CZ + 4.6, 0.1, 1.2, 0.08, C.yel, 'carpaint'); for (const s of [-0.85, 0.85]) U.lathe(x + s, 0.16, CZ + 4.0, [[0, -0.06], [0.16, -0.06], [0.16, 0.06], [0, 0.06]], '#17191c', 'rubber', 12, 'x');
    yield;
    for (let i = 0; i < 3; i++) { const cx = x - 2.7 + i * 0.5, cz = CZ + 3.2 + (i % 2) * 0.3; U.box(cx, 0, cz, 0.36, 0.36, 0.03, '#e2611a', 'rubber'); U.lathe(cx, 0.03, cz, [[0.13, 0], [0.095, 0.22, '#f4f4f1'], [0.075, 0.34], [0.03, 0.62], [0, 0.62]], '#e8651c', 'carpaint', 10); }
    yield;
    man(K, x + 2.2, CZ + 0.5, 1.6, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'hold' });
    K.floorText(x, 5.0, 1.6, 0.5, K.text('חיבור גרר', { bg: null, fg: '#151516', size: 38 }), Math.PI, 0.016); }
  yield;
  // ===== תא 4: מנוע וגיר — רכב מפורק עד השלדה, המנוע שלו תלוי על מנוף, דלתות וכנפיים על מתלה, ריתוך =====
  { const x = bx(3); rollingChassis(K, x, CZ + 0.7, 0, { motor: false });
    yield;
    // מנוף מנועים: רגליים על גלגלים, תורן, זרוע, בוכנה וקרס; מנוע V8 תלוי ומתנדנד
    const H = '#d9421e'; for (const s of [-1, 1]) { U.box(x + s * 0.95, 0.09, CZ - 2.6, 0.1, 3.0, 0.1, H, 'carpaint'); for (const z of [-4.0, -1.2]) U.lathe(x + s * 0.95, 0.05, CZ + z, [[0, -0.03], [0.055, -0.03], [0.055, 0.03], [0, 0.03]], '#17191c', 'rubber', 8, 'x'); }
    U.box(x, 0.09, CZ - 4.1, 2.0, 0.14, 0.12, H, 'carpaint'); U.box(x, 0.2, CZ - 4.1, 0.14, 0.14, 2.0, H, 'carpaint'); U.beam([x, 2.2, CZ - 4.2], [x, 2.62, CZ - 1.4], 0.13, H, 'carpaint'); U.beam([x, 1.0, CZ - 4.0], [x, 2.35, CZ - 3.0], 0.07, '#c9ced2', 'chrome'); U.beam([x - 0.5, 0.2, CZ - 4.1], [x, 1.2, CZ - 4.1], 0.06, H, 'carpaint'); U.beam([x + 0.5, 0.2, CZ - 4.1], [x, 1.2, CZ - 4.1], 0.06, H, 'carpaint');
    const eng = new THREE.Group(); eng.add(solid((u) => { engine(u, 0, -0.3, 0, 1, '#c8312b'); for (const s of [-1, 1]) u.tube([[s * 0.18, 0.2, s * 0.2], [0, 0.98, 0]], 0.012, '#9aa2a8', 'chrome', 4); u.box(0, 0.96, 0, 0.1, 0.05, 0.18, '#d9b04a', 'metal'); }));
    eng.position.set(x, 1.4, CZ - 1.5); K.moving(eng, (t) => { eng.position.y = 1.4 + Math.sin(t * 0.3) * 0.05; eng.rotation.y = Math.sin(t * 0.2) * 0.16; });
    K.col.box(x, CZ - 4.1, 1.05, 0.3); K.col.box(x, CZ - 1.5, 0.5, 0.45);
    yield;
    // שולחן ריתוך: פלטת פלדה, רתכת על גלגלים, רתך במסכה, ניצוצות
    { const u = unit(K, x - 3.0, CZ + 0.6); u.box(0, 0.84, 0, 1.5, 0.8, 0.07, '#7d858d', 'metal'); for (const a of [-1, 1]) for (const b of [-1, 1]) u.box(a * 0.66, 0, b * 0.32, 0.07, 0.07, 0.84, '#3a4046', 'metal'); u.box(0, 0.2, 0, 1.36, 0.7, 0.04, '#5a6268', 'metal'); u.tube([[-0.4, 0.96, 0.1], [0.3, 0.96, 0.1], [0.45, 1.1, 0.1]], 0.05, '#9aa2a8', 'metal', 7); u.box(0.45, 0.91, -0.2, 0.2, 0.16, 0.12, '#28609a', 'carpaint'); K.col.box(x - 3.0, CZ + 0.6, 0.78, 0.42); }
    addSparks(K, x - 3.0, 1.0, CZ + 0.62, 9); man(K, x - 3.0, CZ - 0.3, Math.PI, { overall: true, hat: 'mask', shirt: '#5a4632', pose: 'work', moving: true, tool: 'gun', beard: false }); U.rbox(x - 3.5, 0.1, CZ + 1.9, 0.42, 0.7, 0.62, '#d9711c', 'carpaint', 0.05); K.col.box(x - 3.5, CZ + 1.9, 0.25, 0.4);
    yield;
    man(K, x + 1.9, CZ + 0.2, 1.4, { overall: true, hat: 'cap', shirt: '#3f5a78', pose: 'work', moving: true });
    yield;
    // מתלה חלקי מרכב: שתי דלתות, פגוש ומכסה מנוע
    { const u = unit(K, x + 3.0, CZ + 2.9, -Math.PI / 2); u.box(0, 0.1, 0.18, 2.4, 0.06, 0.06, '#5a6268', 'metal'); u.box(0, 1.5, 0.3, 2.4, 0.05, 0.05, '#5a6268', 'metal'); for (const s of [-1, 1]) { u.beam([s * 1.15, 0, -0.1], [s * 1.15, 1.55, 0.32], 0.06, '#5a6268'); u.box(s * 1.15, 0, 0.1, 0.08, 0.7, 0.05, '#5a6268', 'metal'); } carDoor(u, -0.58, 0.18, 0.08, '#c33a22', 0, 0.12); carDoor(u, 0.56, 0.18, 0.08, '#c33a22', 0, 0.12); K.col.box(x + 3.0, CZ + 2.9, 0.4, 1.25); } }
  yield;
  // ===== תא 5: אבחון ממוחשב — עגלה עם מסך, מטען סוללות, מנורת בדיקה =====
  { const x = bx(4); K.car(x, CZ + 0.3, 0, '#aeb4ba', { hood: true, type: 'suv' });
    yield;
    { const u = unit(K, x + 2.7, CZ + 1.0); u.rbox(0, 0.1, 0, 0.8, 0.56, 0.86, '#2f353b', 'carpaint', 0.04); for (let k = 0; k < 3; k++) { u.box(0, 0.18 + k * 0.25, -0.286, 0.7, 0.014, 0.22, '#c8312b', 'carpaint'); u.box(0, 0.34 + k * 0.25, -0.3, 0.4, 0.02, 0.02, '#c9ced2', 'chrome'); } for (const a of [-1, 1]) for (const b of [-1, 1]) u.lathe(a * 0.32, 0.055, b * 0.2, [[0, -0.02], [0.055, -0.02], [0.055, 0.02], [0, 0.02]], '#17191c', 'rubber', 8, 'x');
      u.box(0, 0.96, 0.2, 0.06, 0.05, 0.6, '#30353a', 'metal'); u.rbox(0, 1.2, 0.17, 0.94, 0.05, 0.68, '#15171a', 'rubber', 0.02); u.tube([[-0.3, 0.97, -0.1], [-0.7, 0.9, -0.6], [-1.3, 0.3, -1.2], [-1.75, 0.9, -1.7]], 0.014, '#17191c', 'rubber', 5); K.col.box(x + 2.7, CZ + 1.0, 0.42, 0.32);
      K.sign(x + 2.7, 1.25, CZ + 1.138, 0.86, 0.58, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#38e0a0'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 40; k++) { const px = k / 39 * w, py = h * (0.5 + Math.sin(k * 0.7) * 0.25); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.fillStyle = '#9fd3ea'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.14}px Arial`; g.fillText('OBD · אבחון מנוע', w / 2, h * 0.12); }, FACE.door, [0.8, 0.9], 256); }
    { const u = unit(K, x - 2.8, CZ + 2.0); u.rbox(0, 0.12, 0, 0.5, 0.36, 0.7, '#d9421e', 'carpaint', 0.04); u.box(0, 0.5, -0.185, 0.34, 0.01, 0.2, '#15171a', 'rubber'); u.box(0, 0.56, -0.192, 0.2, 0.01, 0.08, '#38e06a', 'glow'); u.tube([[0.2, 0.3, -0.15], [0.7, 0.1, -0.8], [1.3, 0.2, -2.2]], 0.014, '#c8312b', 'rubber', 4); K.col.box(x - 2.8, CZ + 2.0, 0.27, 0.2); }
    yield;
    { const u = unit(K, x - 3.0, CZ + 0.4, -1.1); for (let k = 0; k < 3; k++) { const a = k * 2.094; u.tube([[0, 0.5, 0], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4]], 0.014, C.yel, 'carpaint', 4); } u.rod(0, 0.4, 0, 0.018, 0.018, 1.3, '#30353a', 'metal', 6); u.box(0, 1.66, 0, 0.7, 0.05, 0.05, '#30353a', 'metal'); for (const s of [-0.2, 0.2]) { u.rbox(s, 1.7, 0, 0.3, 0.1, 0.24, '#e0a020', 'carpaint', 0.02); u.box(s, 1.73, 0.053, 0.25, 0.01, 0.18, '#fff6df', 'glow'); } }
    yield;
    man(K, x + 1.7, CZ + 0.1, 1.5, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'work', moving: true }); }
  yield;
  // ===== תא 6: ליטוש וניקיון — רכב לבן, מלטש, מנורות בדיקה =====
  { const x = bx(5); K.car(x, CZ + 0.3, 0, '#f1f1ee', { type: 'luxury', lod: 2 });
    yield;
    for (const s of [-2.15, 2.15]) { U.box(x + s, 0.02, CZ + 0.3, 0.12, 4.6, 0.08, '#30353a', 'metal'); for (const z of [-2.0, 0, 2.0]) { U.box(x + s, 0.1, CZ + 0.3 + z, 0.05, 0.05, 2.3, '#8b939a', 'metal'); U.box(x + s - Math.sign(s) * 0.05, 0.5, CZ + 0.3 + z, 0.03, 0.08, 1.7, '#fffaf0', 'glow'); } U.box(x + s, 2.36, CZ + 0.3, 0.08, 4.3, 0.08, '#8b939a', 'metal'); }
    yield;
    man(K, x - 1.45, CZ - 0.4, -Math.PI / 2, { overall: true, hat: 'cap', shirt: '#3f5a78', pose: 'work', moving: true, tool: 'gun' });
    yield;
    for (const [a, c] of [[0, '#1f6fb0'], [0.55, '#d9a21e']]) U.lathe(x + 2.9, 0, CZ + 2.4 + a, [[0.17, 0], [0.21, 0.32], [0.225, 0.33], [0.2, 0.33], [0.18, 0.24, '#d6f0fb'], [0, 0.25]], c, 'carpaint', 12); K.col.box(x + 2.9, CZ + 2.7, 0.25, 0.55);
    yield;
    { const u = unit(K, x - 3.0, CZ + 2.4, Math.PI / 2); for (const s of [-1, 1]) u.box(s * 0.6, 0, 0, 0.05, 0.05, 1.7, '#8b939a', 'metal'); for (const y of [0.7, 1.2, 1.66]) u.box(0, y, 0, 1.2, 0.04, 0.04, '#8b939a', 'metal'); for (let k = 0; k < 5; k++) u.tube([[-0.46 + k * 0.23, 1.68, 0.02], [-0.46 + k * 0.23, 1.16, 0.05]], [0.085, 0.1], k % 2 ? C.yel : C.white, 'fabric', 5, { flat: 0.25 }); for (let k = 0; k < 5; k++) u.lathe(-0.46 + k * 0.22, 0.74, 0, [[0.05, 0], [0.05, 0.17], [0.02, 0.2], [0.02, 0.24], [0, 0.24]], ['#c8312b', '#2f7fe0', '#38a05a', '#f1f1ee', '#e0a020'][k], 'carpaint', 7); K.col.box(x - 3.0, CZ + 2.4, 0.1, 0.62); } }
  yield;
  // ===== תא 7: צמיגים וחישוקים — רכב על כנים בלי גלגלים, מכונת פירוק צמיגים ומאזנת =====
  { const x = bx(6); carOnStands(K, x, CZ + 0.3, 0, 'coupesuv', '#8fa0ad', { y: 0.38, lod: 2 }); tireStack(K, x - 2.6, CZ - 2.2, 4); tireStack(K, x - 2.6, CZ - 1.4, 3); tireMachine(K, x - 2.7, CZ + 3.4); balancer(K, x + 2.9, CZ + 3.6);
    yield;
    man(K, x - 1.55, CZ + 1.6, -Math.PI / 2, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'work', moving: true, tool: 'gun' }); }
  yield;
  // ===== תא 8: מבחן כוח — דינמומטר עם גלילים מסתובבים, מאוורר, מסך =====
  { const x = bx(7); K.car(x, CZ + 0.3, 0, '#c8312b', { sport: true, y: 0.14, lod: 2 });
    yield;
    for (const s of [-1, 1]) { U.box(x + s * 1.45, 0, CZ + 0.5, 0.5, 6.0, 0.12, '#3a3f44', 'metal'); U.box(x + s * 1.72, 0, CZ + 0.5, 0.08, 6.0, 0.14, C.yel, 'carpaint'); } for (const z of [-2.2, 0.45, 3.1]) U.box(x, 0, CZ + z, 2.4, z === 0.45 ? 1.9 : 0.7, 0.12, '#4a5157', 'metal'); hazard(K, x, CZ - 2.75, 3.4, 0.2);
    yield;
    for (const dz of [-1.15, 1.75]) for (const s of [-0.7, 0.7]) { const g = new THREE.Group(); g.add(solid((u) => { u.lathe(0, 0, 0, [[0, -0.42], [0.2, -0.42], [0.2, 0.42], [0, 0.42]], '#a8b0b6', 'chrome', 12, 'x'); for (let k = 0; k < 3; k++) { const a = k * 2.094; u.box(0, Math.cos(a) * 0.2 - 0.01, Math.sin(a) * 0.2, 0.8, 0.05, 0.02, C.red, 'carpaint'); } })); g.position.set(x + s, 0.0, CZ + dz); K.moving(g, (t) => { g.rotation.x = t * 12; }); }
    yield;
    // מאוורר קירור גדול מול הרכב: מנהרה עגולה על רגליים, רשת, להבים מסתובבים
    { const fz = CZ - 4.0; U.lathe(x, 1.05, fz, [[0.92, -0.25], [0.8, -0.22], [0.78, 0.2], [0.92, 0.25]], '#2563a5', 'carpaint', 20, 'z'); U.lathe(x, 1.05, fz, [[0.92, 0.25], [0.9, -0.25]], '#2563a5', 'carpaint', 20, 'z'); U.lathe(x, 1.05, fz, [[0.9, -0.25], [0.92, 0.25]], '#2563a5', 'carpaint', 20, 'z'); for (const s of [-1, 1]) { U.beam([x + s * 0.6, 0.45, fz], [x + s * 0.85, 0, fz - 0.4], 0.07, '#30353a'); U.beam([x + s * 0.6, 0.45, fz], [x + s * 0.85, 0, fz + 0.4], 0.07, '#30353a'); } for (let k = 0; k < 6; k++) { const a = k * 0.5236; U.beam([x + Math.cos(a) * 0.86, 1.05 + Math.sin(a) * 0.86, fz - 0.26], [x - Math.cos(a) * 0.86, 1.05 - Math.sin(a) * 0.86, fz - 0.26], 0.014, '#8b939a'); }
      const rot = new THREE.Group(); rot.add(solid((u) => { u.lathe(0, 0, 0, [[0, -0.14], [0.13, -0.08], [0.14, 0.1], [0, 0.1]], '#23272b', 'metal', 10, 'z'); for (let k = 0; k < 6; k++) { const a = k * 1.0472, c1 = Math.cos(a), s1 = Math.sin(a), Pq = (r, w, o) => [c1 * r - s1 * w, s1 * r + c1 * w, o]; u.quad(Pq(0.12, -0.07, -0.05), Pq(0.74, -0.15, -0.08), Pq(0.74, 0.12, 0.08), Pq(0.12, 0.07, 0.05), '#c9ced2', 'metal', true); } })); rot.position.set(x, 1.05, fz); K.moving(rot, (t) => { rot.rotation.z = t * 9; }); K.col.box(x, fz, 0.9, 0.45); }
    { const u = unit(K, x + 2.95, CZ + 1.5, -Math.PI / 2); u.rbox(0, 0, 0, 1.3, 0.55, 0.86, '#2f353b', 'carpaint', 0.04); u.quad([-0.64, 0.87, 0.28], [0.64, 0.87, 0.28], [0.64, 1.0, -0.14], [-0.64, 1.0, -0.14], '#4a5157', 'metal'); for (let k = 0; k < 6; k++) u.box(-0.45 + k * 0.18, 0.9, 0.12, 0.05, 0.05, 0.05, ['#38e06a', '#ff5a3a', '#f5b700'][k % 3], 'glow'); u.rbox(0, 1.06, -0.18, 1.3, 0.06, 0.88, '#15171a', 'rubber', 0.02); u.box(0, 0.86, -0.18, 0.1, 0.08, 0.24, '#30353a', 'metal');
      K.sign(x + 2.95 + 0.145, 1.12, CZ + 1.5, 1.2, 0.76, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff6a2a'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k < 50; k++) { const t = k / 49, px = t * w * 0.9 + w * 0.05, py = h * (0.85 - Math.sin(t * 3.0) * 0.55 * (1 - t * 0.2)); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.13}px Arial`; g.fillText('מבחן כוח · 375 כ"ס', w / 2, h * 0.1); }, FACE.left, [0.9, 1.0], 384); K.col.box(x + 2.95, CZ + 1.5, 0.3, 0.68); }
    man(K, x + 1.95, CZ + 1.5, -Math.PI / 2, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'hold' }); }

  // ===== תא 9: תא צבע — תא סגור: קירות לבנים, חלונות זכוכית, תקרת מסננים, ארובה, חדר ערבוב =====
  { const x0 = 29.8, x1 = 37.8, z0 = 2.4, z1 = 21.6, xm = (x0 + x1) / 2, W = { both: true, mat: 'metal' };
    K.room(x0, z0, x1, z1, 5.6, { wall: '#f4f6f7', floor: '#b4bcc0', floorMat: 'epoxy', floorY: 0.012, ceil: '#e6f7ee', both: true, outer: '#d9e0e4', doors: [{ side: 'front', a: xm - 2.4, b: xm + 2.4, h: 4.2 }, { side: 'left', a: 6, b: 16, h: 3.4 }, { side: 'right', a: 6, b: 16, h: 3.4 }] });
    yield;
    // חלונות הזכוכית: אדן נמוך + זכוכית + משקופים (הצד המערבי רואה את האולם, המזרחי את המשרד)
    for (const x of [x0, x1]) { K.wall(x, 6, x, 16, 0, 1.0, '#e9edef', W); K.glassPane(x, 1.0, 11, 10, 2.4, Math.PI / 2); for (const z of [6, 8.5, 11, 13.5, 16]) K.box(x, 1.0, z, 0.1, 0.08, 2.4, '#6d757c', { metal: true }); for (const y of [0.98, 3.36]) K.box(x, y, 11, 0.14, 10, 0.07, '#6d757c', { metal: true }); K.box(x, 0.45, 11, 0.13, 10, 0.12, '#2fae6a', { mat: 'carpaint' }); }
    K.glassPane(xm, 0, z0 + 0.05, 4.8, 4.2, 0); for (const s of [-2.4, 2.4]) K.box(xm + s, 0, z0 + 0.05, 0.1, 0.1, 4.2, '#6d757c', { metal: true }); K.box(xm, 4.16, z0 + 0.05, 4.9, 0.12, 0.12, '#6d757c', { metal: true }); for (const s of [-0.16, 0.16]) U.tube([[xm + s, 1.0, z0 - 0.02], [xm + s, 1.0, z0 - 0.08], [xm + s, 1.7, z0 - 0.08], [xm + s, 1.7, z0 - 0.02]], 0.018, '#c9ced2', 'chrome', 5);
    yield;
    // מסנני תקרה (רשת) + פסי אור, סבכת רצפה, ארובת פליטה אל הגג, מד לחץ ליד הדלת
    for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) K.box(x0 + 1.4 + a * 2.6, 5.5, z0 + 2.2 + b * 4.6, 2.4, 4.3, 0.07, (a + b) % 2 ? '#eef4f1' : '#dfe9e4', { mat: 'fabric' });
    yield;
    for (const s of [-1.3, 1.3]) K.box(xm + s, 5.44, 11.5, 0.22, 16, 0.05, '#f2fff6', { glow: true }); for (const s of [-1, 1]) { K.box(xm + s * 1.6, 0.014, 11.0, 0.8, 11, 0.012, '#7d868c', { mat: 'peg', noAO: true }); U.box(x0 + (s > 0 ? 7.9 : 0.1), 4.1, 11, 0.12, 9.6, 0.14, '#f2fff6', 'glow'); }
    U.lathe(xm, 5.6, z1 - 1.5, [[0.55, 0], [0.45, 0.2], [0.45, 3.7]], '#b0b8be', 'metal', 14);
    K.sign(x0 + 0.1, 1.6, z0 + 1.0, 0.8, 0.6, K.text('לחץ\nתקין', { bg: '#0a141d', fg: '#38e06a' }), FACE.right, [0.8, 0.9], 128);
    yield;
    for (const z of [6, 12, 18]) K.light(xm, 5.4, z, { w: 3.4, d: 1.2, I: 0.85, r: 7 });
    yield;
    // הרכב: שכבת פריימר אפורה, נייר הסוואה על החלונות והגלגלים, ופס כחול־טורבו ראשון
    K.car(xm, 12.6, 0, '#8e9498', { type: 'sedan', lod: 2 }); for (const s of [-1, 1]) { U.quad([xm + s * 0.965, 0.52, 11.4], [xm + s * 0.965, 0.52, 13.6], [xm + s * 0.95, 0.78, 13.6], [xm + s * 0.95, 0.78, 11.4], C.turbo, 'carpaint', true); }
    yield;
    man(K, xm - 1.9, 11.4, -Math.PI / 2, { overall: true, stripe: false, hat: 'mask', shirt: '#f1f1ee', pose: 'work', moving: true, tool: 'gun', beard: false });
    yield;
    { const fog = mbox(0.34, 0.28, 0.34, '#dcebfa', { glow: true }); fog.position.set(xm - 1.15, 1.05, 11.4); K.moving(fog, (t) => { fog.visible = (t * 3) % 1 < 0.5; fog.scale.setScalar(0.4 + ((t * 3) % 1) * 0.9); fog.rotation.y = t * 5; }); }
    yield;
    // חדר ערבוב בקצה האחורי: מדפים עם פחיות צבע, מערבל, משקל
    K.wall(x0 + 0.2, z1 - 2.8, x1 - 0.2, z1 - 2.8, 0, 3.4, '#f4f6f7', { both: true });
    yield;
    { const u = unit(K, xm, z1 - 0.4, Math.PI); for (const y of [0.5, 1.05, 1.6, 2.15]) u.box(0, y, 0, 6.4, 0.42, 0.04, '#8b939a', 'metal'); for (const s of [-3.2, -1.07, 1.07, 3.2]) u.box(s, 0, 0, 0.05, 0.42, 2.5, '#5a6268', 'metal'); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) u.lathe(-2.85 + k * 0.7, 0.54 + r * 0.55, 0, [[0.14, 0], [0.14, 0.24, '#c9ced2'], [0, 0.25]], ['#c8312b', '#2f7fe0', '#f5b700', '#2fa84a', '#f1f1ee', '#7a3fa0'][(k + r * 2) % 6], 'carpaint', 6); K.col.box(xm, z1 - 0.4, 3.2, 0.25); }
    K.part('paintbooth'); }

  // ===== האזור האחורי של האולם (z 22..28): מחסן חלקים, קיר כלים וספסלים, חדר צמיגים =====
  // — מחסן חלקים (x ‎-38..-12): מדפים גבוהים לאורך הקיר האחורי ושורה כפולה, דלפק חלקים עם חלון, מלגזה, משטחים
  {
    for (let i = 0; i < 4; i++) rack(K, -35 + i * 6.2, HZ1 - 0.55, 6, 0.9, 5.7, 4, i);
    yield;
    for (let i = 0; i < 3; i++) if (i !== 1) rack(K, -34 + i * 6.2, HZ1 - 3.6, 5.2, 0.9, 3.0, 2, i + 5); K.part('shelf');
    yield;
    // גדר רשת לאורך חזית המחסן, עם שער רחב
    for (let k = 0; k < 18; k++) if (k < 9 || k > 11) K.box(-37.5 + k * 1.4, 0, 21.4, 0.06, 0.06, 1.8, C.yel, { mat: 'carpaint' });
    yield;
    for (const [a, b] of [[-38, -26.3], [-22.1, -13.2]]) { for (const y of [0.12, 0.95, 1.76]) K.box((a + b) / 2, y, 21.4, b - a, 0.04, 0.05, C.yel, { mat: 'carpaint' }); const n = Math.round((b - a) / 0.35); for (let k = 0; k < n; k++) U.quad([a + k * 0.35, 0.15, 21.4], [a + k * 0.35 + 0.02, 0.15, 21.4], [a + k * 0.35 + 0.02, 1.76, 21.4], [a + k * 0.35, 1.76, 21.4], '#8b939a', 'metal', true); }
    K.col.seg(-38, 21.4, -26.3, 21.4, 0.1); K.col.seg(-22.1, 21.4, -12, 21.4, 0.1);
    counter(K, -16.4, 22.6, 3.6, 0.9, 0, '#7a5a3a', '#caa56b', 1.0, { mat: 'wood', topMat: 'wood' }); { const u = unit(K, -16.4, 22.6, Math.PI); monitor(u, 0.9, 1.05, 0, 0.5, -1, 1); u.box(-0.6, 1.05, 0, 0.42, 0.3, 0.2, '#c49a5a', 'card'); u.lathe(-1.2, 1.05, 0.1, [[0.1, 0], [0.12, 0.06], [0.05, 0.08], [0, 0.08]], '#9aa2a8', 'chrome', 10); } man(K, -16.0, 23.7, 0, { shirt: '#2d5f8a', hat: 'cap', pose: 'work' }); K.sign(-16.4, 2.5, 22.2, 2.4, 0.6, K.text('מסירת חלקים', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 256); for (const s of [-1.1, 1.1]) K.box(-16.4 + s, 3.1, 22.24, 0.03, 0.03, 5.4, '#6d747a', { metal: true });
    const f = forklift(K, -24.2, 24, Math.PI, { load: true, driver: true }); K.moving(f.group, (t) => { const c = Math.sin(t * 0.16); f.group.position.z = 20.6 + c * 1.6; f.group.rotation.y = Math.PI + (c > 0.95 ? 0.15 : 0); f.carriage.position.y = 0.15 + (Math.sin(t * 0.32) + 1) * 0.6; }); K.col.box(-24.2, 21, 0.6, 1.4);
    yield;
    for (let k = 0; k < 3; k++) { const px = -34 + k * 1.5; for (let q = 0; q < 5; q++) U.box(px - 0.46 + q * 0.23, 0.1, 22.7, 0.17, 1.1, 0.03, '#a5794a', 'wood'); for (const q of [-0.48, 0, 0.48]) U.box(px + q, 0, 22.7, 0.09, 1.1, 0.1, '#8a6238', 'wood'); for (let q = 0; q < 4 + k; q++) U.box(px - 0.26 + (q % 2) * 0.52, 0.13 + (q >> 2) * 0.42, 22.43 + ((q >> 1) % 2) * 0.54, 0.5, 0.52, 0.42, CARTONS[(q + k) % 2 ? 1 : 0], 'card'); K.col.box(px, 22.7, 0.58, 0.55); }
    K.sign(-26, 5.95, HZ1 - 0.06, 7, 0.9, K.text('מחסן חלקים — מדפים A–F', { bg: '#0a141d', frame: '#e0a020' }), FACE.door, [0.6, 0.7], 768); K.part('parts'); }
  yield;
  // — קיר כלים וספסלי עבודה (x ‎-10..8), מדחסים, מתקן מים
  { toolBoard(K, -5.4, 1.2, HZ1 - 0.08, 7.4, 1.75, FACE.door); toolBoard(K, 2.4, 1.2, HZ1 - 0.08, 4.6, 1.75, FACE.door); K.bench(-7.2, HZ1 - 0.6, 3.6, 0); K.bench(2.4, HZ1 - 0.6, 4.0, 0); K.bench(-3.2, HZ1 - 0.6, 3.4, 0);
    compressor(K, 7.4, 26.4); compressor(K, 9.2, 26.4); waterCooler(K, -10.9, 27.4, Math.PI); toolTrolley(K, 0.2, 25.6, 0); man(K, -5.6, 26.3, Math.PI, { overall: true, hat: 'cap', shirt: '#2d5f8a', pose: 'work', moving: true });
    yield;
    { const u = unit(K, 5.4, 25.2); for (const s of [-1, 1]) { u.box(s * 0.3, 0, 0, 0.06, 0.8, 0.06, '#c8312b', 'carpaint'); } u.box(0, 0.06, 0, 0.1, 0.1, 0.62, '#c8312b', 'carpaint'); u.lathe(0, 0.72, 0.1, [[0, -0.02], [0.16, -0.02], [0.16, 0.05], [0, 0.05]], '#c8312b', 'carpaint', 10, 'z'); engine(u, 0, 0.45, -0.25, 0.95, '#2f7fe0'); K.col.box(5.4, 25.1, 0.45, 0.6); }
    K.sign(-2, 4.2, HZ1 - 0.06, 6, 0.8, K.text('סדנה — כל כלי במקומו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 512); clock(K, 5.2, 4.6, HZ1 - 0.06, 'z-'); }
  yield;
  // — חדר צמיגים (x 12..28): מתלי צמיגים בקומות, קיר חישוקים מואר, מכונה ומאזנת
  { const u = unit(K, 20, HZ1 - 0.5, Math.PI); for (const y of [0.35, 1.3]) for (const s of [-0.18, 0.18]) u.tube([[-7.6, y, s], [7.6, y, s]], 0.025, C.yel, 'carpaint', 5); for (const x of [-7.6, -3.8, 0, 3.8, 7.6]) for (const s of [-0.24, 0.24]) u.box(x, 0, s, 0.06, 0.06, 2.0, '#30353a', 'metal'); K.col.box(20, HZ1 - 0.5, 7.7, 0.4);
    yield;
    for (let r = 0; r < 2; r++) for (let k = 0; k < 22; k++) { if ((k * 5 + r * 3) % 13 === 0) continue; const X = -7.3 + k * 0.69, y = 0.35 + r * 0.95 + 0.29; if (Math.abs((X + 7.6) % 3.8) < 0.2) continue; u.lathe(X, y, 0, [[0.26, -0.11], [0.33, -0.05], [0.33, 0.05], [0.26, 0.11]], '#212326', 'rubber', 8, 'x'); }
    yield;
    // קיר חישוקים אמיתיים: לוח כהה עם פס אור וחישוקים
    u.box(0, 2.35, -0.38, 15.2, 0.06, 2.9, '#1b2228', 'paint'); u.box(0, 5.27, -0.3, 15.2, 0.12, 0.06, '#fff6df', 'glow'); u.box(0, 2.3, -0.3, 15.4, 0.2, 0.06, C.yel, 'carpaint');
    const RC = ['#c9ced2', '#e0b040', '#c9ced2', '#3a4046', '#b87a4a', '#c9ced2', '#d8dde0']; for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) wheel(u, -6.4 + k * 1.83, 3.05 + r * 1.35, -0.2, 0.55, 'z', RC[(k + r * 3) % 7], 5 + ((k + r) % 3) * 2, false);
    K.light(20, 5, 26, { w: 14, d: 0.3, I: 0.5, r: 4 }); tireMachine(K, 14.4, 24.2); balancer(K, 25.6, 24.4); man(K, 13.3, 24.4, -Math.PI / 2, { overall: true, hat: 'cap', shirt: '#3f5a78', pose: 'work', moving: true }); tireStack(K, 17.6, 24.6, 5); tireStack(K, 18.4, 24.9, 3); tireStack(K, 22.4, 24.8, 4);
    K.sign(20, 5.75, HZ1 - 0.06, 7.4, 0.9, K.text('חישוקים וצמיגים', { bg: '#0a141d', frame: '#9aa4ad' }), FACE.door, [0.6, 0.7], 768);
    K.part('tires'); }
  yield;
  hoseReel(K, HX0 + 0.3, 3.4, 20); K.shelf(HX0 + 0.45, 14, 5, 0.6, 2.4, 4, Math.PI / 2, CARTONS); tireStack(K, HX0 + 1.2, 3.5, 5);

  if (hq) {
    // המעבר אל המגדל (דלת פתוחה מאחורי תא הצבע): מסגרת, שלט ופס מוביל על הרצפה
    for (const z of [22.24, 25.36]) K.box(HX1 - 0.02, 0, z, 0.2, 0.12, 3.06, C.yel, { mat: 'carpaint' }); K.box(HX1 - 0.02, 3.0, 23.8, 0.2, 3.24, 0.12, C.yel, { mat: 'carpaint' }); K.sign(HX1 - 0.06, 3.3, 23.8, 3.4, 0.7, K.text('אל המגדל — מטה טורבו', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.left, [0.8, 0.9], 384); U.quad([10, 0.009, 23.95], [37.8, 0.009, 23.95], [37.8, 0.009, 23.65], [10, 0.009, 23.65], '#2f7fe0', 'epoxy');
    yield;
    // המטה: פסי אור כחולים על הרצפה לאורך קווי התאים, מצלמות בקרה, דגלי טורבו על העמודים
    for (let i = 0; i <= 9; i++) K.box(-38 + 8.44 * i + (i === 0 ? 0.06 : i === 9 ? -0.06 : 0), 0.012, 9.6, 0.05, 15.4, 0.008, '#62C8F4', { glow: true });
    yield;
    for (const [x, z] of [[-36, 2], [36, 2], [-36, 26], [28, 26], [0, 26]]) { U.rbox(x, 5.9, z, 0.16, 0.34, 0.16, '#e9ecee', 'carpaint', 0.04); U.box(x, 5.96, z - 0.18, 0.06, 0.02, 0.06, '#ff3a2a', 'glow'); U.box(x, 6.06, z, 0.04, 0.04, 3.4, '#8b939a', 'metal'); }
    yield;
    for (const x of [-38 + 8.44 * 3, -38 + 8.44 * 6]) for (const s of [-1, 1]) { K.box(x + s * 0.72, 3.5, 3.6, 0.9, 0.03, 2.2, C.turbo, { mat: 'fabric' }); K.box(x + s * 0.72, 4.2, 3.6, 0.9, 0.04, 0.5, C.yel, { mat: 'fabric' }); K.box(x + s * 0.72, 5.7, 3.6, 1.0, 0.05, 0.05, '#c9ced2', { metal: true }); }
    K.sign(-2, 6.9, HZ1 - 0.06, 14, 1.3, K.text('מטה צוות טורבו — האולם הראשי', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.door, [0.8, 0.9], 1024);
  }
}
// מדף משטחים תעשייתי: עמודים כחולים מחוררים, קורות כתומות, קרטונים גדולים ומיכלי פלסטיק. w לאורך x
function rack(K, x, z, w, d, h, n, seed) {
  const u = unit(K, x, z), B = '#1f56a0', O = '#e8651c', bays = 2, bw = w / bays, sh = (h - 0.35) / n;
  for (let b = 0; b <= bays; b++) { for (const s of [-1, 1]) u.box(-w / 2 + b * bw, 0, s * (d / 2 - 0.04), 0.08, 0.07, h, B, 'carpaint'); for (let k = 0; k < 3; k++) u.beam([-w / 2 + b * bw, 0.2 + k * h / 3.2, -d / 2 + 0.06], [-w / 2 + b * bw, 0.2 + (k + 0.9) * h / 3.2, d / 2 - 0.06], 0.035, B, 'carpaint'); }
  for (let i = 0; i < n; i++) { const y = 0.22 + i * sh; for (const s of [-1, 1]) u.box(0, y - 0.1, s * (d / 2 - 0.03), w, 0.045, 0.1, O, 'carpaint'); u.box(0, y - 0.01, 0, w - 0.1, d - 0.1, 0.02, '#8a6238', 'wood');
    for (let b = 0; b < bays; b++) { const cx = -w / 2 + (b + 0.5) * bw, q = (seed * 7 + i * 5 + b * 3) % 5, top = sh - 0.28;
      if (q === 4) { for (let k = 0; k < 4; k++) for (let r = 0; r < 2; r++) u.box(cx - bw * 0.36 + k * bw * 0.24, y + 0.01 + r * 0.24, -0.02, bw * 0.22, d * 0.72, 0.22, ['#2f6fb0', '#c8312b', '#e0a020', '#3f8f5a'][(k + r + seed) % 4], 'carpaint'); continue; }   // מיכלי פלסטיק
      const m = 2 + (q % 2); let lx = -bw * 0.44; for (let k = 0; k < m; k++) { const cw = bw * 0.86 / m - 0.03, ch = top * (0.55 + ((k * 3 + q) % 4) * 0.14); u.box(cx + lx + cw / 2, y + 0.01, ((k + q) % 2) * 0.06 - 0.03, cw, d * 0.78, ch, CARTONS[(k + q + i) % 3 === 2 ? 3 : (k + q) % 2], 'card'); if ((k + q) % 3 === 0) u.box(cx + lx + cw * 0.45, y + 0.01 + ch, 0, cw * 0.6, d * 0.5, Math.max(0.12, top - ch - 0.12), CARTONS[1], 'card'); lx += cw + 0.03; } } }
  K.col.box(x, z, w / 2, d / 2);
}
// מכונת פירוק צמיגים: ארון אדום, שולחן סיבוב עם גלגל, עמוד וזרוע, דוושות
function tireMachine(K, x, z) { const u = unit(K, x, z); u.rbox(0, 0.04, 0, 0.8, 0.8, 0.66, '#c8312b', 'carpaint', 0.05); u.lathe(0, 0.7, 0, [[0.14, 0], [0.3, 0.06], [0.3, 0.1], [0, 0.1]], '#9aa2a8', 'metal', 14); wheel(u, 0, 0.92, 0, 0.33, 'y'); u.box(0, 0.04, 0.48, 0.2, 0.2, 1.8, '#b3261e', 'carpaint'); u.box(0, 1.72, 0.2, 0.12, 0.6, 0.12, '#30353a', 'metal'); u.rod(0, 1.1, -0.04, 0.025, 0.025, 0.7, '#c9ced2', 'chrome', 6); for (let k = 0; k < 3; k++) u.box(-0.2 + k * 0.2, 0.06, -0.46, 0.1, 0.18, 0.03, '#23272b', 'metal'); K.col.box(x, z, 0.42, 0.55); }
// מאזנת גלגלים: ארון כחול, ציר עם גלגל, מכסה מגן, מסך
function balancer(K, x, z) { const u = unit(K, x, z); u.rbox(0, 0.02, 0, 0.56, 0.76, 0.94, '#2563a5', 'carpaint', 0.06); wheel(u, 0.42, 0.78, -0.02, 0.33, 'x'); u.tube([[0.14, 0.9, 0.36], [0.4, 1.2, 0.36], [0.5, 1.24, 0.0], [0.5, 1.05, -0.36]], 0.03, '#2a2e33', 'metal', 5); u.rbox(-0.1, 0.96, -0.1, 0.4, 0.08, 0.34, '#15171a', 'rubber', 0.02); u.box(-0.1, 1.0, -0.145, 0.34, 0.01, 0.26, '#8fe0ff', 'glow'); K.col.box(x + 0.1, z, 0.5, 0.42); }
// מתקן מים: גוף, ברזים, בקבוק כחול
export function waterCooler(K, x, z, yaw = 0) { const u = unit(K, x, z, yaw); u.rbox(0, 0, 0, 0.34, 0.34, 0.98, '#eef1f2', 'carpaint', 0.04); u.box(0, 0.62, 0.165, 0.24, 0.03, 0.22, '#2a2e33', 'rubber'); for (const [s, c] of [[-0.06, '#2f7fe0'], [0.06, '#c8312b']]) u.box(s, 0.76, 0.19, 0.03, 0.05, 0.04, c, 'carpaint'); u.lathe(0, 0.98, 0, [[0.06, 0], [0.07, 0.05], [0.135, 0.1], [0.135, 0.36], [0.1, 0.42], [0, 0.42]], '#6fb8e8', 'glass', 12); K.col.box(x, z, 0.2, 0.2); }

export function* build(K, opt = {}) {
  const HX1 = 38, HZ1 = 28, W = 1;
  foldAll(K); K.outside(25, -14, 160); K.exits = [{ x: 59.75, z: 6.75, halfW: 1.5 }]; // הדלת השנייה: מהקבלה החוצה, בהליכה
  yield* buildHall(K, false);
  yield;
  // קירות רחוקים שנראים מהאולם מבעד למעבר (אגף הקבלה מצויר רק כשמתקרבים אליו)
  K.wall(45.5, 28, 45.5, 6, 0, 5.8, '#e6e2d8', { solid: false });
  yield;
  // אגף הקבלה — רמת ציור משלו: מצויר רק כשההולך קרוב, והאולם — רק כשהוא לא עמוק באגף (חוסך משולשים ופיקסלים)
  K.onWalk = (st) => K.showLevels((n) => (n === W ? st.x > 24 : n === 2 ? st.x >= 47 : st.x < 47));
  yield;
  K.level(2); hallBackdrop(K, 6, 20); K.level(W);

  // ===== מעבר הקישור = משרד מנהל העבודה (x 38..44, z 6..28): חלון זכוכית אל תא הצבע והאולם =====
  K.room(38, 6, 44, HZ1, 4.4, { wall: '#e9e4d8', floor: '#7a5a3a', floorMat: 'planks', ceil: '#e4e3de', doors: [{ side: 'left', a: 22.5, b: 24.1, h: 2.3 }, { side: 'left', a: 6.5, b: 20, h: 3.2 }, { side: 'right', a: 12.5, b: 14.5, h: 2.6 }] });
  yield;
  K.wall(38.02, 6.5, 38.02, 20, 0, 1.0, '#3d5a70', { both: true, mat: 'wood' }); K.glassPane(38.04, 1.0, 13.25, 13.5, 2.2, Math.PI / 2); for (let z = 6.5; z <= 20; z += 3.375) K.box(38, 1.0, z, 0.1, 0.1, 2.2, '#4a5158', { metal: true }); K.box(38.1, 0.98, 13.25, 0.3, 13.5, 0.05, '#e9e3d6', { mat: 'marble' });
  yield;
  for (let k = 0; k < 5; k++) K.box(38.12, 2.3 + k * 0.18, 13.25, 0.02, 13.4, 0.09, '#e9e3d6', { noAO: true });            // תריסי חלון מורמים
  desk(K, 41.2, 22.4, 2.2, 1.0, Math.PI / 2, C.wood, { screens: 2 }); officeChair(K, 42.25, 22.4, -Math.PI / 2, '#1d2126', { high: true }); man(K, 42.6, 24.2, 1.2, { shirt: '#e9e3d6', pose: 'hold', tie: C.turbo, hat: 'kippa', beard: true });
  yield;
  { const u = unit(K, 41, 9.5, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) u.box(a * 0.5, 0, b * 0.95, 0.06, 0.06, 0.92, '#5a3a22', 'wood'); u.box(0, 0.92, 0, 1.2, 2.2, 0.05, '#caa56b', 'wood'); u.box(0, 0.97, 0, 1.05, 1.9, 0.008, '#2a5a94', 'paint'); for (let k = 0; k < 6; k++) u.box(0, 0.978, -0.7 + k * 0.27, 0.8 - (k % 2) * 0.3, 0.012, 0.003, '#d5e8f8', 'paint'); u.beam([-0.3, 0.99, 0.2], [0.3, 0.99, -0.2], 0.022, '#c9ced2', 'chrome'); for (let k = 0; k < 4; k++) u.tube([[0.42, 1.0, 0.5 + k * 0.1], [-0.3, 1.0, 0.55 + k * 0.1]], 0.035, ['#f4f3ee', '#cfe0ee'][k % 2], 'paint', 6, { caps: true }); K.col.box(41, 9.5, 0.6, 1.1); pendant(K, 41, 2.5, 9.5, { drop: 1.75, r: 0.26, c: '#1f4f7a', m: 'carpaint', I: 0.5 }); }
  yield;
  K.shelf(43.6, 26.2, 3.2, 0.5, 2.2, 5, -Math.PI / 2, CARTONS); { const u = unit(K, 43.66, 17, -Math.PI / 2); for (let k = 0; k < 2; k++) { u.box(-0.42 + k * 0.84, 0, 0, 0.8, 0.6, 1.32, '#5f7080', 'carpaint'); for (let q = 0; q < 4; q++) { u.box(-0.42 + k * 0.84, 0.05 + q * 0.32, 0.305, 0.72, 0.016, 0.29, '#6d8090', 'carpaint'); u.box(-0.42 + k * 0.84, 0.24 + q * 0.32, 0.32, 0.2, 0.02, 0.025, '#d5dade', 'chrome'); } } plantTop(K, 43.6, 1.32, 17.4); K.col.box(43.66, 17, 0.32, 0.84); }
  yield;
  { const u = unit(K, 38.12, 26.1, Math.PI / 2); u.box(0, 1.0, 0, 2.4, 0.04, 1.3, '#6b4a2e', 'wood'); for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { u.box(-1.0 + k * 0.4, 1.1 + r * 0.6, 0.03, 0.26, 0.02, 0.42, '#8a5a32', 'wood'); u.box(-1.0 + k * 0.4, 1.12 + r * 0.6, 0.043, 0.22, 0.008, 0.34, (k + r) % 3 ? '#f4f3ee' : '#ffe9a8', 'paint'); u.box(-1.0 + k * 0.4, 1.47 + r * 0.6, 0.05, 0.09, 0.014, 0.04, '#c9ced2', 'chrome'); } }                       // לוחות שיבוץ
  frame(K, 43.93, 1.2, 9.6, 0.9, 1.4, FACE.left); K.sign(43.9, 1.2, 9.6, 0.9, 1.4, K.text('תורים\nתא 1–9', { bg: '#caa56b', fg: '#2a1a0a', fg2: '#4a2f12' }), FACE.left, [0.3, 0.4], 256); rug(K, 41.3, 21.8, 4.2, 5.4, '#2b3a52', '#8a6a46');
  yield;
  K.lamp(41, 4.3, 13, 0.3, 2.4, '#fff2d8', 10, 9); K.lamp(41, 4.3, 22, 0.3, 2.4, '#fff2d8', 10, 9); K.part('foreman');

  // ===== בניין הקבלה (x 44..88, z 6..28): אטריום, קבלה ולקוחות, קפה, לוח עבודות, חדר אוכל, מלתחה =====
  K.room(44, 6, 76, HZ1, 5.8, { wall: '#f0ece3', floor: '#cfcac0', floorMat: 'marble', ceil: '#efede8', doors: [
    { side: 'front', a: 58, b: 61.5, h: 2.7 }, { side: 'front', a: 46, b: 55, h: 3.9 }, { side: 'front', a: 64, b: 74, h: 3.9 },
    { side: 'left', a: 12.5, b: 14.5, h: 2.6 }, { side: 'right', a: 11, b: 13, h: 2.4 }, { side: 'right', a: 22, b: 24, h: 2.4 }] });
  yield;
  // חזית זכוכית: אדני חלון + זכוכית + עמודי חלון, ודלת זכוכית כפולה עם ידיות
  for (const [a, b] of [[46, 55], [64, 74]]) { K.wall(a, 6.03, b, 6.03, 0, 0.6, '#5a3a22', { both: true, mat: 'wood' }); K.box((a + b) / 2, 0.6, 6.1, b - a, 0.4, 0.05, '#efece4', { mat: 'marble' }); K.glassPane((a + b) / 2, 0.6, 6.05, b - a, 3.3, 0); for (let x = a; x <= b + 0.1; x += (b - a) / 4) K.box(x, 0.65, 6.06, 0.08, 0.08, 3.25, '#3a4046', { metal: true }); K.box((a + b) / 2, 3.86, 6.06, b - a, 0.08, 0.1, '#3a4046', { metal: true }); K.day(a, 6, b, 6, 0, 1, { depth: 5, sun: 0.7, len: 3.2, sill: 0.6 }); }
  yield;
  K.day(58, 6, 61.5, 6, 0, 1, { depth: 5, sun: 0.7, len: 2.4 });
  yield;
  K.glassPane(59.75, 0, 6.05, 3.5, 2.7, 0); K.box(59.75, 2.7, 6.07, 3.7, 0.12, 0.12, '#3a4046', { metal: true }); { const u = unit(K, 59.75, 6.06); for (const s of [-1.72, 1.72]) u.box(s, 0, 0, 0.09, 0.08, 2.7, '#3a4046', 'metal'); for (const s of [-0.2, 0.2]) u.tube([[s, 0.7, 0.06], [s, 0.72, 0.12], [s, 1.78, 0.12], [s, 1.8, 0.06]], 0.02, '#d9b04a', 'gold', 6); u.box(0, 0, 1.0, 3.2, 1.7, 0.012, '#2a2e33', 'carpet'); }
  yield;
  K.sign(59.75, 4.1, 6.15, 8.0, 1.0, K.text('מוסך טורבו — המתחם', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.back, [0.7, 0.8], 768);
  yield;
  // קיר הקבלה: לוחות עץ אנכיים, לוגו גדול ופס אור
  { const u = unit(K, 55.2, HZ1, Math.PI), n = 46; u.box(0, 0, 0.04, 21.6, 0.06, 5.2, '#4a2f1c', 'wood'); for (let k = 0; k < n; k++) u.box(-10.7 + k * 0.4755, 0.1, 0.09, 0.2, 0.05, 5.0, k % 7 === 3 ? '#8a5a34' : '#77492a', 'wood'); u.box(0, 5.2, 0.12, 21.6, 0.2, 0.06, '#ffe9bd', 'glow'); u.box(-0.3, 1.28, 0.16, 9.3, 0.06, 3.3, '#0a141d', 'paint'); }
  yield;
  K.sign(55.5, 1.33, HZ1 - 0.24, 9, 3.2, (g, w, h) => {
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.82, w, h * 0.18); g.fillStyle = C.yel; g.fillRect(0, h * 0.78, w, h * 0.04);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.46}px Arial`; g.fillText('טורבו', w / 2, h * 0.38); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.12}px Arial`; g.fillText('מוסך · שירות · חילוץ · צוות', w / 2, h * 0.66);
  }, FACE.door, [0.7, 0.8], 1024);
  yield;
  // לוח מפתחות: ארון עץ עם תאים ומפתחות תלויים
  { const u = unit(K, 47.3, HZ1 - 0.16, Math.PI); u.box(0, 1.0, 0, 3.2, 0.14, 1.6, '#5a3a22', 'wood'); u.box(0, 1.06, 0.06, 3.0, 0.04, 1.48, '#23344a', 'fabric'); for (let r = 0; r < 4; r++) { u.box(0, 1.38 + r * 0.35, 0.09, 3.0, 0.03, 0.02, '#c9a24a', 'gold'); for (let k = 0; k < 12; k++) { if ((k * 5 + r * 3) % 7 === 0) continue; const X = -1.38 + k * 0.25; u.box(X, 1.25 + r * 0.35, 0.095, 0.05, 0.012, 0.07, ['#1b1d20', '#2f7fe0', '#c8312b', C.yel][(k + r) % 4], 'rubber'); u.box(X, 1.18 + r * 0.35, 0.095, 0.02, 0.008, 0.08, '#d5dade', 'chrome'); } } }
  yield;
  // דלפק קבלה: שלושה קטעים, מסכים, שלט, שני פקידים
  { const dz = 17.8, o = { panel: '#8a5a34', panelMat: 'wood', trim: '#d9b04a', led: '#ffe2a0' }; counter(K, 54.8, dz, 4.6, 1.2, 0, '#14284a', '#f1ece2', 1.05, o); counter(K, 58.6, dz + 0.9, 3.4, 1.2, 0.5, '#14284a', '#f1ece2', 1.05, o); counter(K, 51.2, dz + 0.9, 3.4, 1.2, -0.5, '#14284a', '#f1ece2', 1.05, o);
    yield;
    { const u = unit(K, 54.8, dz, 0, 1.095); monitor(u, -1.3, 0, 0.1, 0.55, 1, 1); monitor(u, 1.2, 0, 0.1, 0.55, 1, 2); u.lathe(0.2, 0, -0.35, [[0.05, 0], [0.05, 0.02], [0.02, 0.03], [0.045, 0.05], [0.02, 0.08], [0, 0.085]], '#e0b040', 'gold', 10); u.rbox(-0.2, 0, 0.2, 0.3, 0.28, 0.12, '#30343a', 'rubber', 0.03); mug(u, 0.6, 0, 0.25, C.turbo); u.lathe(-2.05, 0, -0.1, [[0.09, 0], [0.12, 0.16], [0.1, 0.16], [0, 0.12]], '#f4f3ee', 'carpaint', 10); for (let k = 0; k < 7; k++) { const a = k * 0.9; u.tube([[-2.05, 0.12, -0.1], [-2.05 + Math.cos(a) * 0.09, 0.34 + (k % 3) * 0.05, -0.1 + Math.sin(a) * 0.09]], 0.007, '#3f8a3a', 'leaf', 4); u.ell(-2.05 + Math.cos(a) * 0.09, 0.36 + (k % 3) * 0.05, -0.1 + Math.sin(a) * 0.09, 0.035, 0.035, 0.035, ['#f5b700', '#e8651c', '#f4f3ee'][k % 3], 'leaf', 5, 2); } }
    K.sign(54.8, 0.42, dz - 0.635, 3.2, 0.42, K.text('קבלה — מוסך טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 512);
    yield;
    man(K, 53.5, dz + 1.15, 0, { shirt: '#f1f1ee', tie: C.turbo, pose: 'work', hat: 'kippa' }); man(K, 56.0, dz + 1.15, 0, { shirt: '#9fc3e6', pose: 'work', hat: 'kippa', beard: false }); officeChair(K, 57.6, dz + 2.4, 2.4); for (const x of [52.4, 54.8, 57.2]) pendant(K, x, 2.75, dz, { drop: 2.9, r: 0.24, c: '#d9b04a', m: 'gold', I: 0.55 }); K.part('reception'); }
  yield;
  // קיר לוח עבודות גדול (פונה אל הלקוחות): כרטיסי הרכבים בתור — דגם, מס' רכב, עבודה, תא
  K.sign(70.6, 1.0, HZ1 - 0.1, 7.6, 3.4, (g, w, h) => {
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.13); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${h * 0.09}px Arial`; g.fillText('לוח עבודות — הרכבים בתור', w / 2, h * 0.065);
    const jobs = [['מיני ירוק', '48-221-07', 'תיקון', 1, 70], ['סדאן כחול', '12-908-55', 'שירות', 2, 45], ['ג׳יפ כחול', '73-114-90', 'קבלת גרור', 3, 20], ['ספורט שחור', '90-007-12', 'מנוע וגיר', 4, 60], ['סדאן כסוף', '35-662-18', 'אבחון', 5, 55], ['יוקרה לבן', '21-410-03', 'ליטוש', 6, 80], ['ג׳יפ כסוף', '64-531-72', 'צמיגים', 7, 35], ['שביט אדום', '08-880-44', 'מבחן כוח', 8, 65], ['סדאן אפור', '57-309-61', 'צבע', 9, 50], ['טנדר צהוב', '29-743-30', 'בתור', 0, 0]];
    jobs.forEach(([car, pl, job, bay, pr], i) => { const y = h * (0.17 + i * 0.083); g.fillStyle = i % 2 ? '#0f2230' : '#122a3b'; g.fillRect(w * 0.02, y, w * 0.96, h * 0.075); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.045}px Arial`; g.fillText(car, w * 0.84, y + h * 0.04); g.fillStyle = '#9fd3ea'; g.fillText(pl, w * 0.66, y + h * 0.04); g.fillStyle = C.yel; g.fillText(job, w * 0.48, y + h * 0.04); g.fillStyle = '#fff'; g.fillText(bay ? `תא ${bay}` : '—', w * 0.31, y + h * 0.04); if (pr) { g.fillStyle = '#183a55'; g.fillRect(w * 0.06, y + h * 0.02, w * 0.2, h * 0.035); g.fillStyle = bay === 9 ? '#2fe08a' : C.yel; g.fillRect(w * 0.06, y + h * 0.02, w * 0.2 * pr / 100, h * 0.035); } });
  }, FACE.door, [0.6, 0.7], 1024); frame(K, 70.6, 1.0, HZ1 - 0.07, 7.6, 3.4, FACE.door, '#23282d', 'metal', 0.1); K.part('jobsboard');
  yield;
  // פינת המתנה: שלוש ספות, שולחן, שטיח, מגזינים, ארבעה לקוחות וילד
  sofa(K, 49.5, 24.4, 3.0, Math.PI, '#2a4f7c'); sofa(K, 46.2, 21.2, 2.8, Math.PI / 2, '#7a4a2c', { mat: 'leather' }); rug(K, 49.2, 21.8, 4.6, 3.8, '#243a58', '#c9a24a');
  table(K, 49.2, 21.8, 1.5, 0.9, 0.42, '#6b4a2e'); { const u = unit(K, 49.2, 21.8, 0, 0.42); u.box(-0.3, 0, 0.1, 0.24, 0.32, 0.015, C.turbo, 'paint', 0.3); u.box(-0.26, 0.015, 0.06, 0.24, 0.32, 0.012, '#f2f2ee', 'paint', -0.2); mug(u, 0.35, 0, -0.1); u.lathe(0.05, 0, 0.2, [[0.05, 0], [0.13, 0.06], [0.12, 0.07], [0, 0.03]], '#c9ced2', 'chrome', 10); for (let k = 0; k < 4; k++) u.ell(0.02 + (k % 2) * 0.07, 0.08, 0.17 + (k >> 1) * 0.06, 0.036, 0.036, 0.036, ['#c8312b', '#e0a020', '#4f9a47'][k % 3], 'carpaint', 6, 3); }
  sitOn(K, 49.5, 24.4, Math.PI, -0.75, { shirt: '#5d7486', hat: 'kippa' }); sitOn(K, 49.5, 24.4, Math.PI, 0.75, { shirt: '#f1f1ee', pants: '#1a1d22', hat: 'kippa', beard: true }); sitOn(K, 46.2, 21.2, Math.PI / 2, -0.7, { shirt: '#3a5f8f', beard: false });
  man(K, 47.3, 23.2, 2.0, { shirt: '#e6a23c', s: 0.68, hat: 'kippa', beard: false, kippa: '#2f7fe0' });
  frame(K, 44.08, 2.4, 20.4, 3.6, 0.7, FACE.right, '#c9a24a', 'gold', 0.05); K.sign(44.1, 2.4, 20.4, 3.6, 0.7, K.text('לקוחות ממתינים — קפה בשמחה', { bg: '#0a141d', frame: C.yel }), FACE.right, [0.6, 0.7], 512);
  sofa(K, 75.4, 17.4, 3.0, -Math.PI / 2, '#7a4a2c', { mat: 'leather' }); table(K, 74.0, 17.4, 0.7, 1.3, 0.42, '#5a3a22'); sitOn(K, 75.4, 17.4, -Math.PI / 2, 0.7, { shirt: '#9fc3e6', beard: true, hat: 'kippa' }); plant(K, 75.2, 20.4, 1.5, 0); plant(K, 75.2, 14.4, 1.4, 1);
  yield;
  { const u = unit(K, 0, 0), G2 = '#8a6a3a', q = (x0, z0, x1, z1, c, y = 0.006) => u.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, 'marble'); for (const [o, c, t] of [[0, '#3a332c', 0.34], [0.5, G2, 0.1]]) { const a = 46.4 + o, b = 73.6 - o, e = 8.4 + o, f = 25.8 - o; q(a, e, b, e + t, c); q(a, f - t, b, f, c); q(a, e + t, a + t, f - t, c); q(b - t, e + t, b, f - t, c); } }   // פס שיש כהה וזהב סביב האולם
  dado(K, 44, 28, 44, 14.5, 1.1, '#6b4326', { mat: 'wood', line: '#c9a24a', lineMat: 'gold', lineH: 0.05, foot: '#3a2415', footMat: 'wood' }); dado(K, 44, 12.5, 44, 6, 1.1, '#6b4326', { mat: 'wood', line: '#c9a24a', lineMat: 'gold', lineH: 0.05, foot: '#3a2415', footMat: 'wood' }); dado(K, 76, 13, 76, 22, 1.1, '#6b4326', { mat: 'wood', line: '#c9a24a', lineMat: 'gold', lineH: 0.05, foot: '#3a2415', footMat: 'wood' });
  yield;
  for (const [x, z, f, c, t] of [[44.06, 16.8, FACE.right, '#c8312b', 'סדאן · 1978'], [44.06, 24.6, FACE.right, '#f5b700', 'הגרר הראשון'], [75.94, 15.4, FACE.left, '#2f7fe0', 'השביט'], [75.94, 19.2, FACE.left, '#2f8f4a', 'הטנדר']]) { frame(K, x, 1.75, z, 1.9, 1.15, f, '#c9a24a', 'gold', 0.06); K.sign(x + (f === FACE.right ? 0.02 : -0.02), 1.75, z, 1.9, 1.15, carPicture(c, t), f, [0.6, 0.6], 256); }
  yield;
  // בר קפה: דלפק, מכונה, ספלים, מתקן מים, מכונת חטיפים, עציצים, רכב תצוגה על במה, שעון
  counter(K, 72.0, 9.0, 2.4, 0.8, Math.PI / 2, '#3c2618', '#f1ece2', 0.95, { mat: 'wood', panel: '#5a3a22', panelMat: 'wood', led: '#ffe2a0' }); { const u = unit(K, 72.05, 9.0, Math.PI / 2, 0.995); coffeeMachine(u, -0.4, 0, 0.02); for (let k = 0; k < 6; k++) mug(u, 0.25 + (k % 3) * 0.13, 0, -0.05 + (k > 2 ? 0.14 : 0), ['#f2f2ee', C.turbo, C.yel, '#c8312b'][k % 4]); u.lathe(0.85, 0, 0.1, [[0.09, 0], [0.09, 0.2], [0.05, 0.24], [0.05, 0.27], [0, 0.27]], '#a5794a', 'glass', 10); }
  waterCooler(K, 72.2, 11.2, -Math.PI / 2); vending(K, 73.4, 6.9 + 0.1); for (const [x, z] of [[69.6, 9.4], [69.4, 11.6]]) { const u = unit(K, x, z); u.rod(0, 0, 0, 0.24, 0.24, 0.02, '#23282d', 'metal', 12); u.rod(0, 0, 0, 0.03, 0.03, 1.02, '#c9ced2', 'chrome', 6); u.lathe(0, 1.02, 0, [[0.36, 0], [0.36, 0.035], [0, 0.035]], '#5a3a22', 'wood', 16); mug(u, 0.1, 1.055, 0.05, C.turbo); K.col.box(x, z, 0.26, 0.26); }
  man(K, 68.7, 9.9, -1.6, { shirt: '#4a6a4a', pose: 'hold', hat: 'kippa' });
  plant(K, 45.6, 7.6, 1.4, 0); plant(K, 63.2, 7.4, 1.5, 1); plant(K, 61, 26.8, 1.3, 2); plant(K, 56.4, 7.4, 1.3, 1); clock(K, 66, 3.6, HZ1 - 0.06, 'z-');
  yield;
  { const u = unit(K, 65.5, 15.0); u.lathe(0, 0, 0, [[2.75, 0], [2.75, 0.12], [2.6, 0.16], [0, 0.16]], '#23282d', 'metal', 28); u.lathe(0, 0.035, 0, [[2.76, 0], [2.76, 0.05]], '#ffe2a0', 'glow', 28); u.lathe(0, 0.162, 0, [[2.5, 0], [0, 0.0]], '#e9e4da', 'marble', 28); K.car(65.5, 15.0, 3.9, '#2f7fe0', { sport: true, y: 0.165, solid: false }); K.col.box(65.5, 15, 1.9, 1.9); for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.3, b = a + 1.0472, X = Math.cos(a) * 3.05, Z = Math.sin(a) * 3.05, X1 = Math.cos(b) * 3.05, Z1 = Math.sin(b) * 3.05; u.rod(X, 0, Z, 0.13, 0.12, 0.03, '#d9b04a', 'gold', 8); u.rod(X, 0.03, Z, 0.022, 0.022, 0.87, '#d9b04a', 'gold', 6); u.ell(X, 0.93, Z, 0.04, 0.04, 0.04, '#d9b04a', 'gold', 6, 3); if (k !== 3) u.tube([[X, 0.84, Z], [(X + X1) / 2, 0.62, (Z + Z1) / 2], [X1, 0.84, Z1]], 0.018, '#1f4f7a', 'fabric', 5); } }
  yield;
  K.sign(65.5, 0.24, 11.95, 1.8, 0.5, K.text('השביט — הצי של טורבו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 256); K.box(65.5, 0, 12.02, 0.1, 0.1, 0.24, '#23282d', { metal: true });
  yield;
  // תקרה: לוחות עץ תלויים עם פסי אור
  for (const x of [48, 53.5, 59.5, 65.5, 71.5]) { K.box(x, 5.35, 16.5, 2.6, 17, 0.1, '#7a4e2e', { mat: 'wood', bottom: true }); for (const s of [-1.36, 1.36]) K.box(x + s, 5.38, 16.5, 0.08, 17, 0.05, '#fff1d6', { glow: true }); for (const z of [11, 19.5]) K.light(x, 5.3, z, { w: 2.2, d: 5, I: 0.6, r: 6 }); }
  yield;
  for (const s of [47.5, 58, 72.5]) for (const z of [12.2]) { const u = unit(K, s, z); if (s !== 58) { u.lathe(0, 0, 0, [[0.34, 0], [0.34, 0.12], [0.25, 0.2], [0.24, 5.4], [0.32, 5.6], [0.32, 5.8]], '#efe9dd', 'marble', 14); u.lathe(0, 0.2, 0, [[0.265, 0], [0.265, 0.06]], '#d9b04a', 'gold', 14); K.col.box(s, z, 0.3, 0.3); } }
  yield;
  K.part('waiting');

  // — חדר אוכל לצוות (x 76..88, z 6..20; דלת בקיר המערבי של האגף)
  K.room(76, 6, 88, 20, 3.8, { wall: '#efe9dc', floor: '#d3ccbd', floorMat: 'tile', ceil: '#eceae5', doors: [{ side: 'left', a: 11, b: 13, h: 2.4 }, { side: 'back', a: 80, b: 82, h: 2.3 }] });
  dado(K, 88, 20, 82, 20, 1.2, '#2f6f78', { mat: 'tile', line: '#e9e3d6', lineMat: 'marble' }); dado(K, 80, 20, 76, 20, 1.2, '#2f6f78', { mat: 'tile', line: '#e9e3d6', lineMat: 'marble' }); dado(K, 76, 20, 76, 13, 1.2, '#2f6f78', { mat: 'tile', line: '#e9e3d6', lineMat: 'marble' });
  yield;
  for (let t = 0; t < 2; t++) { const z = 10.5 + t * 3.6; table(K, 81.6, z, 4.6, 1.0, 0.76, '#d9b98a'); for (let k = 0; k < 4; k++) { chair(K, 79.9 + k * 1.1, z - 0.8, 0, '#2f6f78'); chair(K, 79.9 + k * 1.1, z + 0.8, Math.PI, '#c98a2c'); }
    const u = unit(K, 81.6, z, 0, 0.76); for (let k = 0; k < 4; k++) { const X = -1.7 + k * 1.1, Z = k % 2 ? 0.26 : -0.26; u.lathe(X, 0, Z, [[0.08, 0], [0.13, 0.02], [0, 0.012]], '#f6f6f2', 'carpaint', 12); u.lathe(X, 0.012, Z, [[0.085, 0], [0.05, 0.035], [0, 0.04]], ['#c98a3c', '#5f9a3c', '#e0c890'][k % 3], 'leaf', 8); u.rod(X + 0.2, 0, Z, 0.03, 0.035, 0.11, '#bfe0ee', 'glass', 7); } u.lathe(0, 0, 0, [[0.07, 0], [0.08, 0.16], [0.05, 0.22], [0.055, 0.25], [0, 0.25]], '#8ec8e0', 'glass', 10); u.box(0.5, 0, 0, 0.26, 0.16, 0.07, '#a5794a', 'wood'); }
  sitOn(K, 79.9, 9.7, 0, 0, { shirt: '#2d5f8a', overall: true, hat: 'cap' }, 0.02); sitOn(K, 81.0, 11.3, Math.PI, 0, { shirt: '#3f5a78', overall: true, hat: 'cap' }, 0.02); sitOn(K, 83.2, 13.3, 0, 0, { shirt: '#2d5f8a', overall: true, hat: 'cap' }, 0.02);
  yield;
  // מטבח: ארונות תחתונים ועליונים, כיור, כיריים, מיקרוגל, מקרר, מדיח
  { const u = unit(K, 87.6, 12.8, -Math.PI / 2); u.box(0, 0, 0, 11, 0.6, 0.1, '#23282d', 'rubber'); u.box(0, 0.1, 0, 11, 0.66, 0.78, '#efece4', 'paint'); u.box(0, 0.88, 0.02, 11.1, 0.72, 0.05, '#3a3f45', 'marble'); u.box(0, 1.5, -0.14, 11, 0.4, 0.8, '#efece4', 'paint'); u.box(0, 0.93, -0.32, 11, 0.02, 0.57, '#7fb0b4', 'tile'); u.box(0, 1.48, -0.02, 10.8, 0.05, 0.02, '#fff1d6', 'glow');
    yield;
    for (let k = 0; k < 14; k++) { const X = -5.1 + k * 0.785; u.box(X, 0.14, 0.338, 0.75, 0.016, 0.7, k % 5 === 2 ? '#d8d3c6' : '#f6f4ee', 'paint'); u.box(X + 0.28, 0.7, 0.355, 0.02, 0.02, 0.12, '#8b939a', 'chrome'); u.box(X, 1.53, 0.068, 0.75, 0.016, 0.74, '#f6f4ee', 'paint'); u.box(X + 0.28, 1.58, 0.085, 0.02, 0.02, 0.12, '#8b939a', 'chrome'); }
    u.box(-3.0, 0.915, 0.02, 0.9, 0.46, 0.02, '#aeb6bc', 'chrome'); u.box(-3.0, 0.936, 0.02, 0.8, 0.38, 0.004, '#5a6268', 'metal'); u.tube([[-3.0, 0.93, -0.24], [-3.0, 1.2, -0.24], [-3.0, 1.24, -0.06], [-3.0, 1.16, -0.02]], 0.014, '#d5dade', 'chrome', 6); u.rbox(0.6, 0.93, -0.05, 0.52, 0.4, 0.3, '#23282d', 'metal', 0.02); u.box(0.52, 0.98, 0.156, 0.32, 0.01, 0.2, '#5a7480', 'glass'); u.box(0.78, 1.08, 0.156, 0.09, 0.01, 0.05, '#8fe0ff', 'glow');
    u.box(2.4, 0.93, 0, 0.7, 0.5, 0.012, '#15171a', 'glass'); u.lathe(2.25, 0.945, 0, [[0.13, 0], [0.13, 0.16], [0.12, 0.17], [0, 0.17]], '#c8312b', 'carpaint', 12); u.tube([[2.12, 1.06, 0], [2.02, 1.07, 0]], 0.014, '#17191c', 'rubber', 4); for (let k = 0; k < 5; k++) u.rod(-1.8 + k * 0.14, 0.93, -0.1, 0.04, 0.04, 0.14 + (k % 2) * 0.06, ['#c98a2c', '#c8312b', '#f4f3ee', '#4f9a47', '#8a5a32'][k], 'carpaint', 7); u.tube([[-0.5, 0.95, 0.0], [-0.5, 1.12, 0.0]], 0.05, '#c9ced2', 'chrome', 8, { caps: true });
    K.col.box(87.6, 12.8, 0.36, 5.5); } fridge(unit(K, 87.5, 19.1, Math.PI / 2), 0, 0, 1.95); fridge(unit(K, 87.5, 6.75, Math.PI / 2), 0, 0, 1.95);
  clock(K, 83, 2.9, 6.06, 'z+'); noticeBoard(K, 76.1, 1.45, 16.5, 2.4, 1.2, 'תפריט היום\nשניצל · אורז · סלט · תה', FACE.right); plant(K, 77, 19.1, 1.2, 1);
  yield;
  for (const z of [10.5, 14.1]) for (const x of [80.2, 83]) pendant(K, x, 2.1, z, { drop: 1.55, r: 0.24, c: '#c98a2c', m: 'carpaint', I: 0.5 }); K.lamp(86, 3.74, 13, 0.3, 6, '#fff2d8', 6, 6); K.part('canteen');
  yield;
  // — מלתחה ושירותים (x 76..88, z 20..28)
  K.room(76, 20, 88, HZ1, 3.6, { wall: '#dfe8ea', wallMat: 'tile', floor: '#aab6bb', floorMat: 'tile', ceil: '#eef0f0', doors: [{ side: 'front', a: 80, b: 82, h: 2.3 }, { side: 'left', a: 22, b: 24, h: 2.3 }] });
  lockerRow(K, 77.2, 27.68, 87.4, 27.68, 14, '#4a5058', 'z-'); { const u = unit(K, 81.2, 25.2); for (const s of [-2.5, 0, 2.5]) { u.box(s, 0, 0, 0.06, 0.4, 0.4, '#30353a', 'metal'); } for (let k = 0; k < 4; k++) u.box(0, 0.4, -0.165 + k * 0.11, 5.6, 0.09, 0.045, '#a5794a', 'wood'); u.rbox(1.6, 0.445, 0, 0.5, 0.26, 0.26, C.turbo, 'fabric', 0.08); u.tube([[-1.2, 0.46, -0.1], [-0.8, 0.47, 0], [-0.7, 0.2, 0.22]], 0.1, '#f1f1ee', 'fabric', 5, { flat: 0.2 }); K.col.box(81.2, 25.2, 2.8, 0.24); }
  showerStall(K, 86.9, 21.4, Math.PI); showerStall(K, 85.6, 21.4, Math.PI); basin(K, 77.2, 20.45, Math.PI); basin(K, 78.4, 20.45, Math.PI); for (const x of [79, 85]) K.lamp(x, 3.54, 24.4, 2.4, 0.3, '#f2fbff', 9, 6); K.part('lockers');
  yield;
  K.level(0);

  return {
    title: 'המתחם של טורבו',
    bounds: [-38, 0, 88, HZ1],
    spawn: { x: 0, z: 2.6, yaw: Math.PI },
    actions: [
      { id: 'reception', x: 54.8, z: 19.4, r: 2.4, text: 'דלפק הקבלה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'paint', x: 33.8, z: 8.0, r: 2.6, text: 'תא הצבע — לבחור צבע', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'dyno', x: bx(7), z: 6.0, r: 2.6, text: 'מבחן כוח (דינמומטר)', run: () => 'הדינמומטר: הרכב על גלילים, המאוורר מקרר, והמסך מציג את עקומת ההספק. 375 כוחות סוס.' },
      { id: 'pit', x: bx(1), z: 6.2, r: 2.4, text: 'בור שירות', run: () => 'בור השירות: מכונאי מתחת לרכב, מדרגות ברזל ומעקה. עומק 1.5 מטר.' },
      { id: 'lift', x: bx(0), z: 6.2, r: 2.6, text: 'תא 1 — תיקון ושדרוגים', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'engine', x: bx(3), z: 6.2, r: 2.6, text: 'מנוף המנועים', run: () => 'מנוע V8 תלוי על המנוף. תיבת ההילוכים על העגלה. הריתוך בשולחן הצדדי.' },
      { id: 'parts', x: -16.4, z: 20.4, r: 2.4, text: 'מסירת חלקים', run: () => 'מחסן החלקים: שישה מדפים גבוהים A–F, ברקוד לכל חלק, ומלגזה שמביאה משטחים.' },
      { id: 'jobs', x: 70.6, z: 25.6, r: 3.2, text: 'לוח העבודות', run: () => 'לוח העבודות: כל הרכבים בתור, התא של כל אחד והתקדמות העבודה.' },
      { id: 'coffee', x: 70.9, z: 9.0, r: 1.6, text: 'מכונת קפה', run: () => 'קפה שחור חם. הלקוחות ממתינים בספות מול לוח העבודות.' },
      { id: 'foreman', x: 41.0, z: 21.0, r: 2.0, text: 'מנהל העבודה', run: () => 'מנהל העבודה: "כל תא עם עבודה פתוחה. אם חסר חלק — המחסן מאחור."' },
      { id: 'canteen', x: 82, z: 15.4, r: 2.2, text: 'חדר אוכל לצוות', run: () => 'חדר האוכל: ארוחת צוות בצהריים, תה חם וקפה בכל שעה.' },
    ],
  };
}
// עציץ קטן על ארון
function plantTop(K, x, y, z) { const u = unit(K, x, z, 0, y); u.lathe(0, 0, 0, [[0.08, 0], [0.11, 0.16], [0.09, 0.16], [0, 0.14]], '#f0efe9', 'carpaint', 10); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 3) * 0.05; u.quad([0, 0.15, 0], [Math.cos(a - 0.3) * r * 0.6, 0.28 + (i % 3) * 0.05, Math.sin(a - 0.3) * r * 0.6], [Math.cos(a) * r, 0.24 + (i % 2) * 0.06, Math.sin(a) * r], [Math.cos(a + 0.3) * r * 0.6, 0.28 + (i % 3) * 0.05, Math.sin(a + 0.3) * r * 0.6], i % 2 ? '#4f9c45' : '#3f8a3a', 'leaf', true); } }
// מכונת חטיפים ושתייה: גוף אדום, חלון מואר עם שורות מוצרים, לוח לחצנים. החזית ל-‎-x
function vending(K, x, z) { const u = unit(K, x, z, -Math.PI / 2); u.rbox(0, 0.04, 0, 0.95, 0.76, 1.84, '#c8312b', 'carpaint', 0.05); u.box(-0.12, 0.62, 0.375, 0.6, 0.02, 1.12, '#14181c', 'glass'); for (let r = 0; r < 5; r++) { u.box(-0.12, 0.66 + r * 0.21, 0.39, 0.58, 0.01, 0.012, '#fff1d6', 'glow'); for (let k = 0; k < 6; k++) u.box(-0.36 + k * 0.096, 0.675 + r * 0.21, 0.392, 0.062, 0.012, 0.13, ['#2f7fe0', '#f5b700', '#38a05a', '#e8651c', '#f1f1ee', '#7a3fa0'][(k + r * 2) % 6], 'carpaint'); } u.box(0.33, 1.1, 0.385, 0.16, 0.02, 0.3, '#23282d', 'rubber'); u.box(0.33, 1.3, 0.398, 0.11, 0.01, 0.05, '#8fe0ff', 'glow'); u.box(-0.12, 0.25, 0.385, 0.6, 0.02, 0.2, '#15171a', 'rubber'); K.col.box(x, z, 0.4, 0.5); }
// תמונת רכב מצוירת לקיר: שמיים, כביש, צללית רכב בצבע וכיתוב
// תפאורה דקה במקום האולם, כשעומדים עמוק באגף ורואים את הפתח מרחוק: דופן תא הצבע עם החלון
export function hallBackdrop(K, z0, z1) { const u = unit(K, 37.86, 0), q = (a, y, b, y1, c, m, o = 0) => u.quad([o, y, b], [o, y, a], [o, y1, a], [o, y1, b], c, m); q(z0 - 1.5, 0, 26.5, 4.4, '#d9e0e4', 'metal'); q(6, 1.0, 16, 3.4, '#8fa6b0', 'glass', 0.02); for (const z of [6, 8.5, 11, 13.5, 16]) q(z - 0.05, 1, z + 0.05, 3.4, '#6d757c', 'metal', 0.04); q(z0, 0.45, z1, 0.57, '#2fae6a', 'carpaint', 0.03); K.light(37, 4, (z0 + z1) / 2, { w: 1, d: 8, I: 0.8, r: 6 }); }
export function carPicture(c, t) { return (g, w, h) => { g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fc6d8'; g.fillRect(w * 0.05, h * 0.07, w * 0.9, h * 0.5); g.fillStyle = '#c9a878'; g.beginPath(); g.moveTo(w * 0.05, h * 0.57); g.quadraticCurveTo(w * 0.3, h * 0.3, w * 0.55, h * 0.57); g.quadraticCurveTo(w * 0.75, h * 0.38, w * 0.95, h * 0.57); g.fill(); g.fillStyle = '#5a5d62'; g.fillRect(w * 0.05, h * 0.57, w * 0.9, h * 0.25); g.fillStyle = c; g.beginPath(); g.moveTo(w * 0.17, h * 0.66); g.lineTo(w * 0.19, h * 0.53); g.lineTo(w * 0.35, h * 0.49); g.lineTo(w * 0.44, h * 0.36); g.lineTo(w * 0.64, h * 0.36); g.lineTo(w * 0.74, h * 0.5); g.lineTo(w * 0.83, h * 0.54); g.lineTo(w * 0.84, h * 0.66); g.closePath(); g.fill(); g.fillStyle = '#22313c'; g.beginPath(); g.moveTo(w * 0.4, h * 0.49); g.lineTo(w * 0.46, h * 0.395); g.lineTo(w * 0.62, h * 0.395); g.lineTo(w * 0.69, h * 0.49); g.closePath(); g.fill(); for (const x of [0.31, 0.7]) { g.fillStyle = '#17191c'; g.beginPath(); g.arc(w * x, h * 0.67, h * 0.085, 0, 7); g.fill(); g.fillStyle = '#c9ced2'; g.beginPath(); g.arc(w * x, h * 0.67, h * 0.045, 0, 7); g.fill(); } g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a2f1c'; g.font = `700 ${h * 0.1}px Arial`; g.fillText(t, w / 2, h * 0.91); }; }

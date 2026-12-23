// הקניון מבפנים — הבנייה (סבב 4: נכתב מחדש על ערכת הפנים המשותפת, city/inside): אטריום עם מזרקה ומדרגות נעות, רחוב עם גג זכוכית,
// 12 חנויות, גלריה עליונה עם 12 חנויות וחלונות ראווה, כלבו, סופר ומתחם מזון. generator — כל yield = אפשר לשחרר את הדפדפן.
// הכול בלי אורות חיים: מפת האור (inside/roommap.js) + הצללה לקודקוד. רשת אחת אטומה ורשת זכוכית אחת.
import { S, STEP } from '../inside/material.js';
import { shade } from '../inside/geom.js';
import { deep, accent } from '../inside/labels.js';
import { ROOMS } from '../inside/rooms/index.js';
import { CATALOG } from '../inside/catalog.js';
import { HALL, ATRIUM, STREET, SHOP_H, Y2, GALLERY, ESCALATORS, FOUNTAIN, FOOD, UP_D, UP_H } from './plan.js';
import { addSigns } from './signs.js';
import { buildDept } from './dept.js';
import { buildSuper } from './super.js';
import { buildFood } from './food.js';
import { mallUpgrade } from './upgrade.js';

const WARM = '#ead9bd', STONE = '#dcc8a6', DARK = '#3b2f26', WOOD = '#a9713f', BRASS = '#c79a45';
const up = { lv: 1, y: 0, clip: false };

export function* buildMall(K, P, level = 0) {
  addSigns(K, P);
  yield* K.frameSteps(0, 0, 0, { W: 148, D: 60, H: 6, lv: 0, tag: 'hall', seed: 5, clip: false }, () => atrium(K)); yield;
  yield* K.frameSteps(0, 0, 0, { W: 148, D: 60, H: 6, lv: 0, tag: 'street', seed: 6, clip: false }, () => street(K, P)); yield;
  yield* K.frameSteps(0, 0, 0, { W: 148, D: 60, H: 6, lv: 0, tag: 'gallery', seed: 7, clip: false }, () => gallery(K, P)); yield;
  for (const s of P.shops) { yield* shop(K, s); yield; }
  for (const u of P.upper) { yield* upper(K, u); yield; }
  yield* buildFood(K, P); yield;
  yield* buildDept(K, P); yield;
  yield* buildSuper(K, P); yield;
  outside(K); yield; walkers(K); yield* mallUpgrade(K, level, planter);
}

// ================= האטריום =================
function* atrium(K) {
  const { geo, map } = K, A = ATRIUM, F = FOUNTAIN;
  // הרצפה: אבן חמה, שוליים כהים, ורוזטה סביב המזרקה
  K.floor(A.x0, 0, A.x1, A.z1, '#e9dcc3', S.stone, 12, A.h);
  yield;
  for (const [a, b, c, d] of [[-11.4, 0.6, 11.4, 0.95], [-11.4, 0.6, -11.05, 25.4], [11.05, 0.6, 11.4, 25.4]]) K.floor(a, b, c, d, '#7a5a40', S.stone, 12, A.h, 0.004);
  ring(K, F.x, F.z, 4.3, 5.0, '#7a5a40'); ring(K, F.x, F.z, 5.0, 5.25, '#c79a45');
  K.mat(0, 1.7, 5, 2.2, '#3a3230');
  yield;
  // קירות הצד: אבן למטה, לוחות עץ, קיר ירוק חי, ובאנר מותג
  for (const s of [-1, 1]) K.at(s * 12, 13, s < 0 ? -Math.PI / 2 : Math.PI / 2, () => {
    const L = 13;                                    // x מקומי: לאורך הקיר; פונה פנימה (‎-z)
    K.wall(L, 0, -L, 0, 0, 1.0, '#8a6a4c', S.marble); const q = s < 0 ? -1 : 1, wl = (a, b, y0, y1) => K.wall(Math.max(a, b), 0, Math.min(a, b), 0, y0, y1, WARM, S.plaster, { edge: 0.9 });
    wl(q * L, -q * 9.4, 1.0, A.h); wl(-q * 9.4, -q * L, 1.0, Y2 - 0.3); wl(-q * 9.4, -q * L, STREET.h - 0.4, A.h); // פתח למעבר הגלריה העליונה; q — הצד של הכניסה (z קטן)
    geo.box(q * 1.6, 0.25, -0.12, q * 12.4, 6.0, 0, WOOD, S.slats, { aoB: 0.75 }); geo.box(q * 1.6, 6.0, -0.16, q * 12.4, 6.14, 0, BRASS, S.metal);
    for (let i = 0; i < 3; i++) { const cx = q * (3.6 + i * 3.4); geo.box(cx - 1.32, 1.0, -0.22, cx + 1.32, 5.2, -0.1, '#2b2018', S.plain); for (let a = 0; a < 2; a++) K.card('ivy', cx, 1.1 + a * 2.0, -0.225, 2.5, 2.0); K.led(cx - 1.25, 5.26, -0.24, cx + 1.25, '#ffd9a0', 0.9); K.light(cx, -0.8, 1.6, 0.45); }
    K.sign(s < 0 ? 'banner-w' : 'banner-e', q * 6, 7.0, -0.2, 3.5, 5.7, 0.7); geo.box(q * 6 - 1.85, 12.7, -0.24, q * 6 + 1.85, 12.85, -0.1, BRASS, S.metal);
    // החלק שליד הרחוב: גלריית תמונות על לוחות עץ, מנורות תמונה וספסל
    geo.box(-q * 1.2, 0.25, -0.12, -q * 12.4, 5.9, 0, '#8a5a34', S.slats, { aoB: 0.75 }); geo.box(-q * 1.2, 5.9, -0.16, -q * 12.4, 6.04, 0, BRASS, S.metal);
    for (let i = 0; i < 3; i++) K.at(-q * (3.1 + i * 3.7), -0.12, 0, () => { K.picture('pic' + ((i + (s > 0 ? 1 : 0)) % 3), 3.1, 3.0, 2.1); K.rod([-0.6, 4.45, -0.42], [0.6, 4.45, -0.42], 0.045, '#ffe9c0', S.lamp, { seg: 5 }); geo.box(-0.03, 4.44, -0.42, 0.03, 4.48, 0, BRASS, S.metal); K.light(0, -0.8, 1.5, 0.6); });
    K.seg(-L, 0, L, 0, 0.3); K.shadow(-L, -0.1, L, 0.1, 0.6);
    for (const x of [q * 1.2, q * 12.6, -q * 12.6]) { geo.box(x - 0.35, 0, -0.4, x + 0.35, x * q < 0 ? 6.1 : A.h, 0, STONE, S.marble); geo.box(x - 0.42, 0, -0.47, x + 0.42, 0.4, 0, '#6b5038', S.marble); }
  });
  yield;
  // התקרה: מסגרות עץ סביב צוהר הזכוכית
  for (const [a, b, c, d] of [[-12, 0, 12, 3], [-12, 23, 12, 26], [-12, 3, -8, 23], [8, 3, 12, 23]]) K.ceil(a, b, c, d, A.h, '#f0e6d2', S.plaster, { edge: 0.8 });
  geo.quad([-8, A.h + 0.4, 3], [8, A.h + 0.4, 3], [8, A.h + 0.4, 23], [-8, A.h + 0.4, 23], [0, -1, 0], '#ffffff', S.sky);
  yield;
  for (let x = -8; x <= 8; x += 4) geo.box(x - 0.09, A.h - 0.35, 3, x + 0.09, A.h + 0.35, 23, '#8a6a48', S.wood); for (let z = 3; z <= 23; z += 4) geo.box(-8, A.h - 0.35, z - 0.09, 8, A.h + 0.35, z + 0.09, '#8a6a48', S.wood);
  yield;
  for (const lv of [0, 1]) map.day(-8, 3, 8, 23, 0.95, 5, lv);
  yield;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const x = -7.7 + i * 4 + 2.2, z = 3.3 + j * 4 + 1.6; map.sun([[x, z], [x + 3.4, z], [x + 4.5, z + 3.2], [x + 1.1, z + 3.2]], 0.8); }
  yield;
  // נברשת: שלוש טבעות עם כדורי אור
  for (const [r, y, n] of [[3.6, 9.6, 18], [2.5, 10.7, 12], [1.4, 11.7, 8]]) { K.torus(F.x, y, F.z, r, 0.06, BRASS, S.metal, { seg: 26, tube: 4 }); for (let i = 0; i < n; i++) { const a = i / n * 6.283; K.ball(F.x + Math.cos(a) * r, y - 0.18, F.z + Math.sin(a) * r, 0.15, '#fff0d0', S.lamp, { seg: 6, rings: 4 }); } for (let i = 0; i < 3; i++) { const a = i * 2.094 + r; K.rod([F.x + Math.cos(a) * r, y, F.z + Math.sin(a) * r], [F.x, A.h + 0.3, F.z], 0.018, DARK, S.plain, { seg: 3 }); } }
  yield;
  for (const lv of [0, 1]) map.lamp({ x: F.x, z: F.z, r: 7.5, i: 0.85, c: [1, 0.84, 0.6], w: 5, d: 5, lv });
  yield;
  for (const [x, z] of [[-10, 4], [10, 4], [-10, 18], [10, 18], [0, 3.5], [-4, 23.6], [4, 23.6]]) K.light(x, z, 3.2, 0.6, null, 0.5, 0.5);
  yield;
  for (const s of [-1, 1]) for (const lv of [0, 1]) for (const z of [3, 8, 13, 18, 23]) map.lamp({ x: s * 11.2, z, r: 2.6, i: 0.55, c: [1, 0.8, 0.52], lv, clip: [-12.2, 0, 12.2, 26] }); // שוטפי קיר חמים
  yield;
  // חזית הזכוכית הצפונית והדלת הראשית
  for (let x = A.x0; x < A.x1 - 0.01; x += 3) { geo.box(x - 0.08, 0, -0.14, x + 0.08, A.h, 0.14, DARK, S.metal); const m = x + 1.5; if (Math.abs(m) < 2.9) { K.glass.box(x, 3.6, -0.02, x + 3, A.h, 0.02, '#fff'); K.glass.box(m < 0 ? x : x + 2.2, 0.08, -0.02, m < 0 ? x + 0.8 : x + 3, 3.6, 0.02, '#fff'); } else K.glass.box(x, 0.08, -0.02, x + 3, A.h, 0.02, '#fff'); }
  geo.box(11.92, 0, -0.14, 12.08, A.h, 0.14, DARK, S.metal);
  yield;
  for (const y of [3.6, 7.6, 11.4]) geo.box(-12, y - 0.07, -0.14, 12, y + 0.07, 0.14, DARK, S.metal);
  map.day(-12, 0, 12, 1.5, 0.8, 5);
  K.F.tag = 'main'; K.door(0, 0.05, 4.4, 3.2, 'main'); K.F.tag = 'hall'; K.seg(-12, 0, 12, 0, 0.3);
  yield;
  K.at(0, 0.18, Math.PI, () => K.sign('exit', 0, 3.72, 0, 1.75, 0.49, 0.95));
  yield;
  // הקורה שמעל הכניסה לרחוב, והשלט הגדול
  geo.box(-12, STREET.h, 25.8, 12, A.h, 26.2, WARM, S.plaster); K.sign('welcome', 0, 11.9, 25.75, 15, 2.46, 0.75); geo.box(-7.8, 11.6, 25.6, 7.8, 11.75, 25.8, BRASS, S.metal);
  fountain(K); escalators(K);
  yield;
  // עצים גדולים בפינות, ספסלים, מודיעין
  for (const [x, z] of [[-10.3, 2.6], [10.3, 2.6]]) K.at(x, z, 0, () => planter(K, 1.45));
  yield;
  for (const s of [-1, 1]) K.at(s * 2.7, 6.9, 0, () => K.bench(2.2, { tag: 'atrium', act: 'chat', n: 2 }));
  yield;
  for (const s of [-1, 1]) K.at(s * 10.6, 13.5, s < 0 ? -Math.PI / 2 : Math.PI / 2, () => K.bench(2.4, { tag: 'atrium', act: 'chat', n: 2 }));
  yield;
  K.at(4.4, 3.9, 0, () => { geo.box(-1.0, 0, -0.06, 1.0, 2.55, 0.12, DARK, S.metal); K.sign('directory', 0, 0.35, -0.075, 1.8, 2.05, 0.8); K.led(-0.95, 2.5, -0.09, 0.95, '#ffd9a0', 1); K.solid(-1.0, -0.1, 1.0, 0.15, 2.4); K.light(0, -0.8, 1.1, 0.4); });
  K.person(-3.6, 2.6, { kind: 'worker', role: 'guard', yaw: Math.PI, tag: 'guard', act: 'wave' });
  K.person(F.x + 1.6, F.z + F.r + 0.8, { kind: 'kid', yaw: 0, tag: 'fountain', act: 'browse' }); K.person(F.x - 2.4, F.z + F.r + 0.6, { kind: 'kid', yaw: 0.4, tag: 'fountain', act: 'wave' }); K.person(F.x - 3.4, F.z + F.r + 1.2, { yaw: 0.4, tag: 'fountain', act: 'chat' });
}
function ring(K, cx, cz, r0, r1, c, y = 0.005, H = ATRIUM.h) { const n = 40; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, r) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]; K.geo.quad(p(b, r0), p(b, r1), p(a, r1), p(a, r0), [0, 1, 0], c, S.stone, H / 16, { p: 12 }); } }
export function planter(K, s = 1) { K.cyl(0, 0, 0, 0.72 * s, 0.62 * s, '#5b4636', S.gloss, { r2: 0.82 * s, seg: 14, top: '#3a2a1c' }); K.torus(0, 0.62 * s, 0, 0.82 * s, 0.045, BRASS, S.metal, { seg: 14, tube: 4 }); K.at(0, 0, 0.4, () => K.plant({ kind: 'tree', s: 1.35 * s, solid: 0 }), 0.12 * s); for (let i = 0; i < 6; i++) { const a = i * 1.047; K.at(Math.sin(a) * 0.5 * s, Math.cos(a) * 0.5 * s, a + Math.PI, () => K.card('flowers', 0, 0.44 * s, 0, 0.62 * s, 0.42 * s, { u0: (i * 0.166) % 1, u1: (i * 0.166) % 1 + 0.16 })); } K.solid(-0.8 * s, -0.8 * s, 0.8 * s, 0.8 * s, 0.8); }
function fountain(K) { // האגן והקערות; המים — water.js (אותן מידות)
  const { x, z, r } = FOUNTAIN, c = '#d8c39c', { geo } = K;
  geo.cyl(x, 0, z, r + 0.55, 0.14, '#8a6a4c', S.marble, { seg: 40 }); geo.cyl(x, 0.14, z, r + 0.38, 0.4, c, S.marble, { seg: 40, caps: '' });
  K.torus(x, 0.55, z, r + 0.17, 0.2, shade(c, 1.1), S.marble, { seg: 40, tube: 7 });
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, b = (i + 1) / 40 * 6.2832, p = (t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; geo.quad(p(b, 0.08), p(a, 0.08), p(a, 0.55), p(b, 0.55), [-Math.cos(a), 0, -Math.sin(a)], '#5f97a8', S.tile, 0.9, { p: 12 }); }
  ringUp(geo, x, z, r); geo.cyl(x, 0, z, 0.62, 0.5, c, S.marble, { seg: 14, r2: 0.42 }); geo.cyl(x, 0.5, z, 0.34, 1.05, c, S.marble, { seg: 14, r2: 0.3 });
  geo.cyl(x, 1.5, z, 0.45, 0.24, c, S.marble, { seg: 24, r2: 1.52, caps: '' }); K.torus(x, 1.74, z, 1.47, 0.06, shade(c, 1.1), S.marble, { seg: 24, tube: 5 }); geo.cyl(x, 1.62, z, 1.35, 0.02, '#4a8296', S.gloss, { seg: 24 });
  geo.cyl(x, 1.7, z, 0.17, 0.8, c, S.marble, { seg: 10, r2: 0.12 }); geo.ball(x, 2.56, z, 0.17, BRASS, S.metal, { seg: 8 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; geo.ball(x + Math.cos(a) * (r - 0.35), 0.4, z + Math.sin(a) * (r - 0.35), 0.075, '#bfeaff', S.lamp, { seg: 5, rings: 3 }); }
  K.solid(x - r - 0.35, z - r - 0.35, x + r + 0.35, z + r + 0.35, 0.6);
}
function ringUp(geo, x, z, r) { geo.cyl(x, 0.06, z, r, 0.02, '#2f7f96', S.gloss, { seg: 40, aoB: 1, aoT: 0.95 }); }
// מדרגות נעות: המדרגות זזות בשיידר; מעקה זכוכית, מאחז יד, לדים בצד, וציפוי מתכת משופע
function escalators(K) {
  const { geo } = K, slope = STEP.rise / STEP.run;
  for (const e of ESCALATORS) {
    const za = e.z0 + e.land, zb = e.z1 - e.land, y = (z) => Math.max(0, Math.min(Y2, (z - za) * slope)), k = e.dir > 0 ? S.stepUp : S.stepDown, a = e.x0 + 0.12, b = e.x1 - 0.12;
    const n0 = Math.ceil(e.land / STEP.run), n = Math.round((zb - za) / STEP.run);
    for (let i = -n0; i < n + n0 - 1; i++) {
      const z = za + i * STEP.run, y0 = Math.max(0, Math.min(n, i)) * STEP.rise, r = i >= 0 && i < n ? 1 : 0;
      const c = '#5a6068', lc = '#e8c23a';
      geo.quad([a, y0 + 0.03, z + STEP.run], [b, y0 + 0.03, z + STEP.run], [b, y0 + 0.03, z + 0.035], [a, y0 + 0.03, z + 0.035], [0, 1, 0], c, k, r);
      geo.quad([a, y0 + 0.031, z + 0.035], [b, y0 + 0.031, z + 0.035], [b, y0 + 0.031, z], [a, y0 + 0.031, z], [0, 1, 0], lc, k, r);
      geo.quad([b, y0 - STEP.rise + 0.03, z], [a, y0 - STEP.rise + 0.03, z], [a, y0 + 0.03, z], [b, y0 + 0.03, z], [0, 0, -1], '#3a3f46', k, r);
    }
    // צדדים: ציפוי, זכוכית, מאחז
    const Z = [e.z0 - 0.35, za, zb, e.z1 + 0.25];
    for (const s of [-1, 1]) {
      const x = s < 0 ? e.x0 : e.x1, xo = x + s * 0.07;
      for (let i = 0; i < 3; i++) {
        const z0 = Z[i], z1 = Z[i + 1], y0 = y(z0), y1 = y(z1), side = (xx, nx, lo, hi, c, kk) => { const p = [[xx, y0 + lo, z0], [xx, y1 + lo, z1], [xx, y1 + hi, z1], [xx, y0 + hi, z0]]; if (nx < 0) geo.quad(p[0], p[1], p[2], p[3], [-1, 0, 0], c, kk, [0.7, 0.7, 1, 1]); else geo.quad(p[1], p[0], p[3], p[2], [1, 0, 0], c, kk, [0.7, 0.7, 1, 1]); };
        side(xo, s, i === 0 ? 0 : -0.55, 0.16, '#b9b2a6', S.metal); side(x - s * 0.05, -s, -0.1, 0.16, '#8a8478', S.metal);
        K.rod([xo + s * 0.012, y0 + 0.02, z0], [xo + s * 0.012, y1 + 0.02, z1], 0.02, '#ffd9a0', S.glow, { seg: 4, e: 160 });
        K.rod([x, y0 + 1.0, z0], [x, y1 + 1.0, z1], 0.045, '#17181b', S.gloss, { seg: 6 });
        const g = K.glass, p = [[x, y0 + 0.16, z0], [x, y1 + 0.16, z1], [x, y1 + 0.97, z1], [x, y0 + 0.97, z0]]; g.quad(p[0], p[1], p[2], p[3], [1, 0, 0], '#fff', 0);
        geo.quad([x, y0 + 0.17, z0], [x + s * 0.07, y0 + 0.17, z0], [x + s * 0.07, y1 + 0.17, z1], [x, y1 + 0.17, z1], [0, 1, 0], '#d0c8ba', S.metal);
      }
      K.rod([x, 0.1, Z[0]], [x, 1.0, Z[0]], 0.045, '#17181b', S.gloss, { seg: 6 });
    }
    // הבטן
    for (let i = 0; i < 3; i++) { const z0 = Z[i], z1 = Z[i + 1], y0 = y(z0) - 0.55, y1 = y(z1) - 0.55; if (i > 0) geo.quad([e.x0 - 0.07, y0, z0], [e.x1 + 0.07, y0, z0], [e.x1 + 0.07, y1, z1], [e.x0 - 0.07, y1, z1], [0, -0.87, 0.5], '#a39b8d', S.metal, 0.8); }
    geo.box(e.x0, 0, e.z0 - 0.5, e.x1, 0.035, za, '#8a9098', S.metal, { aoB: 1 }); geo.box(e.x0, Y2 - 0.02, zb, e.x1, Y2 + 0.02, e.z1 + 0.15, '#8a9098', S.metal, { aoB: 1 });
    K.shadow(e.x0, za + 1, e.x1, zb, 1);
  }
}

// ================= הרחוב =================
function* street(K, P) {
  const { geo, map } = K, T = STREET, zc = 32, x0 = T.x0, x1 = T.x1;
  K.floor(x0, T.z0, x1, T.z1, '#e6d7bc', S.stone, 12, T.h);
  yield;
  for (const z of [26.35, 37.15]) K.floor(x0, z, x1, z + 0.5, '#7a5a40', S.stone, 12, T.h, 0.004);
  yield;
  for (let x = -42; x <= 42; x += 12) { ring(K, x, zc, 1.75, 2.1, '#7a5a40', 0.005, T.h); ring(K, x, zc, 0, 1.75, '#cdb488', 0.004, T.h); }
  yield;
  // גג הזכוכית: שמיים, קשתות פלדה־עץ, רכס
  for (const [za, zb, ya, yb] of [[26, zc, T.h, T.top], [zc, 38, T.top, T.h]]) geo.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], [0, -1, 0], '#ffffff', S.sky);
  yield;
  for (let x = x0; x <= x1; x += 6) { K.rod([x, T.h, 26], [x, T.top, zc], 0.1, '#8a6a48', S.wood, { seg: 4 }); K.rod([x, T.top, zc], [x, T.h, 38], 0.1, '#8a6a48', S.wood, { seg: 4 }); K.rod([x, T.h - 0.05, 26], [x, T.h - 0.05, 38], 0.05, DARK, S.metal, { seg: 4 }); }
  yield;
  for (let x = x0 + 2; x < x1; x += 2) if (Math.round(x - x0) % 6) for (const [a, b] of [[26, zc], [38, zc]]) K.rod([x, T.h + 0.03, a], [x, T.top + 0.03, b], 0.035, '#cfc6b6', S.metal, { seg: 3 });
  geo.box(x0, T.top - 0.2, zc - 0.12, x1, T.top, zc + 0.12, '#8a6a48', S.wood);
  yield;
  for (const z of [26, 38]) geo.box(x0, T.h - 0.5, z - 0.22, x1, T.h, z + 0.22, '#8a6a48', S.wood);
  yield;
  for (const lv of [0, 1]) map.day(x0, 27.2, x1, 36.8, 0.95, 3.4, lv);
  yield;
  for (let x = x0; x < x1; x += 2) map.sun([[x + 0.3 + 1.2, 28.6], [x + 1.75 + 1.2, 28.6], [x + 1.75 + 2.8, 33.4], [x + 0.3 + 2.8, 33.4]], 0.62);
  yield;
  // מנורות תלויות גדולות
  for (let x = -42; x <= 42; x += 12) { K.torus(x, 8.6, zc, 1.15, 0.07, '#fff0d0', S.lamp, { seg: 20, tube: 4 }); K.torus(x, 8.72, zc, 1.15, 0.08, BRASS, S.metal, { seg: 20, tube: 4 }); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([x + Math.cos(a) * 1.15, 8.7, zc + Math.sin(a) * 1.15], [x, T.top - 0.2, zc], 0.015, DARK, S.plain, { seg: 3 }); } for (const lv of [0, 1]) map.lamp({ x, z: zc, r: 4.2, i: 0.62, c: [1, 0.85, 0.62], w: 2.2, d: 2.2, lv }); }
  yield;
  for (let x = -45; x <= 45; x += 6) if (Math.abs(x) > 12) for (const z of [27.1, 36.9]) K.light(x, z, 1.9, 0.5, [1, 0.84, 0.6], 0.25, 0.25);
  yield;
  // עמודים בין החנויות: אבן עם פס עץ ומנורת קיר
  const cols = [[-48, 26], [-36, 26], [-24, 26], [-12, 26], [12, 26], [24, 26], [36, 26], [48, 26], [-48, 38], [-36.6, 38], [-25.3, 38], [-14, 38], [14, 38], [25.3, 38], [36.6, 38], [48, 38]];
  yield;
  for (const [x, z] of cols) K.at(x, z, z < zc ? Math.PI : 0, () => { geo.box(-0.42, 0, -0.34, 0.42, 6.1, 0.2, STONE, S.marble); geo.box(-0.5, 0, -0.42, 0.5, 0.45, 0.2, '#6b5038', S.marble); geo.box(-0.16, 0.45, -0.37, 0.16, 6.1, -0.34, WOOD, S.wood); geo.box(-0.11, 2.5, -0.47, 0.11, 3.1, -0.36, '#fff0d0', S.lamp); geo.box(-0.14, 2.42, -0.49, 0.14, 2.5, -0.35, BRASS, S.metal); geo.box(-0.14, 3.1, -0.49, 0.14, 3.18, -0.35, BRASS, S.metal); K.shadow(-0.5, -0.4, 0.5, 0.2, 1); });
  yield;
  // קו האמצע: עצים, ספסלים גב אל גב, דוכנים
  for (const x of [-42, -24, 24, 42]) K.at(x, zc, 0, () => planter(K, 1.1));
  yield;
  for (const x of [-37, -19, 19, 37]) { K.at(x, zc - 0.32, 0, () => K.bench(2.4, { tag: 'street', act: 'chat' })); K.at(x, zc + 0.32, Math.PI, () => K.bench(2.4, { tag: 'street', act: 'chat' })); }
  yield;
  K.at(-31, zc, 0, () => kiosk(K, 'juice', '#e0761c', 'juice', 'fruit')); K.at(31, zc, 0, () => kiosk(K, 'pretzel', '#8a5a2a', 'pastry', 'bread'));
  yield;
  // מעמדי פוסטרים
  for (const [i, n, x] of [[0, 'p-sale', -13.6], [1, 'p-coffee', 13.6], [2, 'p-sefer', -27.5], [3, 'p-gift', 27.5]]) K.at(x, i < 2 ? 32 : 32.2, i % 2 ? Math.PI / 2 : -Math.PI / 2, () => { geo.box(-0.62, 0, -0.07, 0.62, 2.2, 0.07, DARK, S.metal); K.sign(n, 0, 0.28, -0.08, 1.14, 1.66, 0.75); K.at(0, 0, Math.PI, () => K.sign(n, 0, 0.28, -0.08, 1.14, 1.66, 0.75)); K.solid(-0.62, -0.1, 0.62, 0.1, 2); });
  void P;
}
function kiosk(K, sign, c, g1, g2) {
  const { geo } = K, w = 1.35;
  geo.box(-w, 0, -0.95, w, 0.95, 0.95, c, S.gloss, { top: '#e9e0cf' }); geo.box(-w - 0.05, 0.95, -1.0, w + 0.05, 1.0, 1.0, '#e9e0cf', S.marble);
  K.row(g1, -w + 0.1, w - 0.1, 1.0, -0.75, { sc: 0.9 }); K.at(0, 0, Math.PI, () => K.row(g2, -w + 0.1, w - 0.1, 1.0, -0.75, { sc: 0.9 }));
  for (const x of [-w + 0.05, w - 0.05]) for (const z of [-0.9, 0.9]) geo.cyl(x, 1.0, z, 0.03, 1.5, BRASS, S.metal, { seg: 5 });
  for (let i = 0; i < 6; i++) { const a = -w - 0.25 + i * (2 * w + 0.5) / 6, b = a + (2 * w + 0.5) / 6, col = i % 2 ? '#f7f1e4' : c; for (const s of [-1, 1]) { const p = [[a, 2.5, s * 1.25], [b, 2.5, s * 1.25], [b, 2.95, 0], [a, 2.95, 0]]; if (s > 0) geo.quad(p[0], p[1], p[2], p[3], [0, 0.94, 0.34], col, S.fabric); else geo.quad(p[1], p[0], p[3], p[2], [0, 0.94, -0.34], col, S.fabric); geo.box(a, 2.3, s * 1.25 - 0.01, b, 2.5, s * 1.25 + 0.01, col, S.fabric, { aoB: 0.8 }); } geo.quad([a, 2.49, -1.25], [b, 2.49, -1.25], [b, 2.49, 1.25], [a, 2.49, 1.25], [0, -1, 0], shade(col, 0.7), S.fabric); }
  K.sign(sign, 0, 0.3, -0.96, 1.7, 0.45, 0.5); K.at(0, 0, Math.PI, () => K.sign(sign, 0, 0.3, -0.96, 1.7, 0.45, 0.5));
  K.ball(0, 2.25, 0, 0.13, '#fff0d0', S.lamp, { seg: 6 }); K.light(0, 0, 2.0, 0.7, [1, 0.82, 0.55]); K.solid(-w - 0.05, -1, w + 0.05, 1, 1);
  K.person(0, 0, { kind: 'worker', act: 'serve', tag: 'kiosk' }); K.person(0.5, -1.7, { yaw: Math.PI, kind: 'queue', act: 'wait', tag: 'kiosk' });
}

// ================= הגלריה העליונה =================
function* gallery(K, P) {
  const { geo } = K;
  K.frame(0, 0, 0, { ...up, H: STREET.h, tag: 'gallery' }, () => {
    for (const a of GALLERY) { // משטח עליון, תחתון, ושפה
      const br = a.x1 - a.x0 < 4;
      K.floor(a.x0, a.z0, a.x1, a.z1, br ? '#b98a5a' : '#d9c6a4', br ? S.parquet : S.stone, 10, STREET.h - Y2, Y2 + (br ? 0.008 : 0.004) + (a.z1 < 23 ? 0.002 : 0));
      geo.quad([a.x0, Y2 - 0.32, a.z0], [a.x1, Y2 - 0.32, a.z0], [a.x1, Y2 - 0.32, a.z1], [a.x0, Y2 - 0.32, a.z1], [0, -1, 0], '#f3ead8', S.plaster, 0.85);
    }
  });
  yield;
  // שפות ומעקות זכוכית
  const rail = (ax, az, bx, bz, o = {}) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.6)), dx = (bx - ax) / L, dz = (bz - az) / L;
    if (dx) geo.box(ax, Y2 - 0.34, az - 0.09, bx, Y2 + 0.1, az + 0.09, '#8a6a48', S.wood, { aoB: 0.85 }); else geo.box(ax - 0.09, Y2 - 0.34, az, ax + 0.09, Y2 + 0.1, bz, '#8a6a48', S.wood, { aoB: 0.85 });
    if (dx) K.led(Math.min(ax, bx), Y2 - 0.37, az, Math.max(ax, bx), '#ffd9a0', 0.9); else K.rod([ax, Y2 - 0.36, az], [ax, Y2 - 0.36, bz], 0.018, '#ffd9a0', S.glow, { seg: 4, e: 220 });
    K.glass.box(Math.min(ax, bx) - (dx ? 0 : 0.012), Y2 + 0.12, Math.min(az, bz) - (dx ? 0.012 : 0), Math.max(ax, bx) + (dx ? 0 : 0.012), Y2 + 1.0, Math.max(az, bz) + (dx ? 0.012 : 0), '#fff');
    for (let i = 0; i <= n; i++) { const t = L * i / n; geo.box(ax + dx * t - 0.022, Y2 + 0.1, az + dz * t - 0.022, ax + dx * t + 0.022, Y2 + 1.06, az + dz * t + 0.022, '#cfd4d8', S.metal); }
    K.rod([ax, Y2 + 1.08, az], [bx, Y2 + 1.08, bz], 0.04, WOOD, S.wood, { seg: 6 });
    if (o.col !== 0) K.segs.push([ax, az, bx, bz, 0.05, 1]);
  };
  const B = [-32.7, -29.3, 29.3, 32.7];
  const line = (z, x0, x1, gaps) => { let x = x0; for (const [a, b] of gaps) { if (a > x) rail(x, z, a, z); x = b; } if (x1 > x) rail(x, z, x1, z); };
  line(26, -48, 48, [[B[0], B[1]], [B[2], B[3]]]);
  line(38, -48, -14, [[B[0], B[1]]]); line(38, 14, 48, [[B[2], B[3]]]);
  yield;
  for (const x of B) rail(x, 26, x, 38);
  yield;
  // רחבת המדרגות: מעקה בין הזוגות ולצדדים
  for (const [a, b] of [[-12, -8.7], [-5.9, 5.9], [8.7, 12]]) rail(a, 20.95, b, 20.95);
  yield;
  // קצות הגלריה (מול הכלבו והסופר) — מעקה; קירות עליונים מעל הכלבו/הסופר
  for (const s of [-1, 1]) {
    const x = s * 48; geo.box(x - 0.15, Y2 - 0.3, 26, x + 0.15, STREET.h, 38, s < 0 ? deep('dept', '#2c0a3c') : deep('shibolet', '#0f3a14'), S.gloss); K.segs.push([x, 22.4, x, 41.6, 0.1, 1]);
    K.at(x - s * 0.17, 32, s < 0 ? -Math.PI / 2 : Math.PI / 2, () => { K.sign(s < 0 ? 'dept' : 'super', 0, 7.3, 0, 10, 2.1, 0.8); K.led(-5.8, 6.9, -0.03, 5.8, s < 0 ? '#f5c518' : '#f2b705', 1); });
    for (const [a, b] of [[22.4, 26], [38, 41.6]]) geo.box(x - 0.1, Y2, a, x + 0.1, STREET.h, b, WARM, S.plaster);
  }
  yield;
  // מעל מתחם המזון: קיר ירוק ושלט
  K.at(0, 38, 0, () => { geo.box(-14, 5.9, -0.12, 14, STREET.h, 0.2, '#4a3020', S.slats); for (let i = -3; i <= 3; i++) if (i) K.card('ivy', i * 3.6, 8.7, -0.14, 3.4, 2.1); K.sign('foodcourt', 0, 6.35, -0.16, 9.5, 1.37, 0.85); K.led(-5, 6.2, -0.18, 5, '#ffb45a', 1); K.led(-5, 7.8, -0.18, 5, '#ffb45a', 1); });
  yield;
  for (const s of [-1, 1]) K.segs.push([s * 14, 38, s * 14, 41.6, 0.1, 1]);
  yield;
  // קיר ימין־שמאל של הרחבה באטריום
  for (const s of [-1, 1]) K.segs.push([s * 12, 20.9, s * 12, 22.4, 0.1, 1]);
  yield;
  // ריהוט קל: ספסלים ועציצים ליד המעקה, מנורות תקרה
  K.frame(0, 0, 0, { ...up, y: Y2, H: 4, tag: 'gallery' }, () => {
    for (const x of [-42, -24, 24, 42]) K.at(x, 25.1, Math.PI, () => K.bench(1.9, { tag: 'gallery', n: 1 }));
    for (const x of [-36, -14.5, 14.5, 36]) K.at(x, 25.35, 0, () => K.plant({ kind: 'bush', s: 1.15 }));
    for (const x of [-25, 25]) K.at(x, 38.7, 0, () => K.plant({ kind: 'palm', s: 1.1 }));
    for (let x = -45; x <= 45; x += 6) for (const z of [24, 39.8]) if (z < 30 || Math.abs(x) > 14) { K.light(x, z, 2.3, 0.62, [1, 0.86, 0.64], 0.3, 0.3); }
    K.person(-4, 21.9, { yaw: 0, act: 'chat' }); K.person(-3.1, 21.9, { yaw: 0.2, act: 'chat' }); K.person(4.4, 21.9, { kind: 'kid', yaw: 0, act: 'wave' });
    K.person(-20, 25.2, { yaw: Math.PI, act: 'chat' }); K.person(22, 25.2, { yaw: Math.PI, act: 'browse' }); K.person(31, 31, { yaw: -Math.PI / 2, act: 'browse' });
  });
  yield;
  // התקרה שמעל הגלריות (עד שפת הגג) — עץ עם ספוטים
  for (const [a, b] of [[22.4, 26], [38, 41.6]]) for (const [x0, x1] of a < 30 ? [[-48, 48]] : [[-48, -14], [14, 48]]) { geo.quad([x0, STREET.h - 0.4, a], [x1, STREET.h - 0.4, a], [x1, STREET.h - 0.4, b], [x0, STREET.h - 0.4, b], [0, -1, 0], '#b07a48', S.slats, 0.95); for (let x = x0 + 3; x < x1; x += 6) { const z = (a + b) / 2; geo.cyl(x, STREET.h - 0.46, z, 0.15, 0.05, '#fff0d0', S.lamp, { seg: 8, caps: 'b' }); } }
  void P;
}

// ================= חנות בקומת הקרקע =================
const FRONT = { h: 3.45 };
function facade(K, o) { // חזית משותפת: זכוכית, דלת, פס שלט ולד. בתוך מסגרת החנות (החזית ב-z=0, הרחוב ב-‎-z)
  const { geo } = K, w = K.W / 2 - 0.4;
  K.storefront({ h: FRONT.h - (o.up ? 0.35 : 0), dw: 2.4, sill: 0.12, c: o.frame || '#24282d' });
  const y0 = FRONT.h + 0.12 - (o.up ? 0.35 : 0), y1 = o.top;
  geo.box(-w, y0, -0.2, w, y1, 0.02, o.deep, S.gloss, { aoB: 0.8 }); geo.box(-K.W / 2, y0, 0.0, K.W / 2, Math.max(y1, K.H), 0.04, o.wall, S.plaster);
  K.led(-w, y0 + 0.02, -0.215, w, o.accent, 0.9); K.led(-w, y1 - 0.05, -0.215, w, o.accent, 0.6);
  K.sign(o.sign, 0, y0 + (y1 - y0) / 2 - o.sh / 2, -0.225, o.sw, o.sh, 0.8);
  K.light(0, -0.9, 1.3, 0.55, [1, 0.88, 0.68], K.W * 0.6, 0.1);
}
const WINDOW = { books: ['books0', 'books1'], phones: ['phones', 'cases'], gadgets: ['bags', 'gadgets'], shoes: ['shoes0', 'shoes1'], optics: ['glasses', 'glasses'], fishing: ['fishing', 'fishing'], post: ['parcels', 'parcels'], bank: ['files', 'files'], pharmacy: ['pharm0', 'pharm1'], flowers: ['flowers', 'flowers'], barber: ['pharm1', 'cleaning'], cellar: ['wine0', 'wine1'], toys: ['toys', 'toys'], judaica: ['silver', 'sefarim'], tools: ['tools', 'paint'], clothes: ['hats', 'folded'], bakery: ['bread', 'pastry'], cafe: ['coffee', 'pastry'], bags: ['suitcases', 'leather'], homeware: ['kettles', 'plates'], hats: ['hats', 'caps'] };
function windows(K, type, c) { // במות חלון הראווה: שתי מדרגות סחורה מוארות שפונות לרחוב
  const g = WINDOW[type] || ['gifts', 'gifts'], { geo } = K, W = K.W;
  for (const s of [-1, 1]) { const x0 = s < 0 ? -W / 2 + 0.35 : 1.55, x1 = s < 0 ? -1.55 : W / 2 - 0.35, xc = (x0 + x1) / 2, w = x1 - x0; geo.box(x0, 0, 0.18, x1, 0.38, 1.3, c, S.gloss); geo.box(x0 + 0.1, 0.38, 0.72, x1 - 0.1, 0.8, 1.25, shade(c, 1.15), S.gloss); K.row(g[0], x0 + 0.15, x1 - 0.15, 0.38, 0.34, { sc: 0.95 }); K.row(g[1], x0 + 0.2, x1 - 0.2, 0.8, 0.85, { sc: 0.95 }); K.solid(x0, 0.15, x1, 1.32, 0.8); K.led(x0, 0.35, 0.165, x1, '#ffe2b0', 0.9); K.light(xc, 0.7, 1.0, 0.7, [1, 0.9, 0.72], w * 0.8, 0.3); }
}
function* shop(K, s) {
  const N = s.side === 'N', W = s.x1 - s.x0 - 0.16, def = ROOMS[s.type], cd = deep(s.brand, '#23404f'), ca = accent(s.brand, '#ffe2b0');
  yield* K.frameSteps((s.x0 + s.x1) / 2, s.front, N ? Math.PI : 0, { W, D: s.z1 - s.z0, H: SHOP_H, lv: 0, tag: 'shop-' + s.id, seed: 11 + s.id.length * 7 + (s.x | 0), y: 0 }, function* () {
    yield* room(K, def, s.type, { brand: s.brand, name: s.name, items: s.items, logo: 'shop-' + s.id, menu: null, city: false }); yield;
    facade(K, { deep: cd, accent: ca, wall: (def && def.wall) || WARM, sign: 'shop-' + s.id, sw: 8.4, sh: 1.15, top: Y2 - 0.4 });
    windows(K, s.type, shade(cd, 1.5));
    K.person(-W * 0.3, -1.5, { yaw: Math.PI, act: 'browse', tag: 'window' });
  });
}
function* room(K, def, type, o) {
  const w = K.W / 2, d = K.D;
  if (!def) { K.floor(-w, 0, w, d, '#d9cbb2', S.tile, 40); K.ceil(-w, 0, w, d, K.H, '#efe6d6'); K.walls({ c: WARM }); K.back(0, () => K.shelf(K.W - 4, WINDOW[type] || 'gifts', { h: 2.3 })); K.at(0, d - 2.2, 0, () => K.counter(2.6, { logo: o.logo })); for (const z of [3.5, 7.5, 11]) if (z < d) K.lampPanel(0, z, 2.4, 0.4); return; }
  const f = def.floor || ['#d9cfbd', S.tile, 40]; K.floor(-w, 0, w, d, f[0], f[1], f[2] || 0); K.ceil(-w, 0, w, d, K.H, def.ceil || '#efebe2', def.ceilK == null ? S.plaster : def.ceilK);
  K.walls({ c: def.wall || WARM, k: def.wallK == null ? S.plaster : def.wallK, back: def.back, kb: def.backK, wains: def.wains, trim: def.trim });
  yield; const it = def.build(K, o); if (it && it.next) yield* it; yield; // חדר יכול להיות גם generator
  for (let z = 2; z < d; z += 4) for (const x of [-w * 0.55, w * 0.55]) K.light(x, z, 3.2, 0.42, [1, 0.9, 0.76]); // מילוי — החדר גדול מזה שבעיר
}
// ================= חנות בגלריה =================
function* upper(K, u) {
  const N = u.side === 'N', W = u.w - 0.16, [a, b] = u.colors || [deep(u.brand, '#23404f'), accent(u.brand, '#ffe2b0')], real = !!u.room, D = real ? UP_D : 2.0, def = real ? ROOMS[u.room] : null;
  yield* K.frameSteps(u.x, u.front, N ? Math.PI : 0, { W, D, H: UP_H, lv: 1, y: Y2 + 0.004, tag: 'shop-' + u.id, seed: 31 + (u.x | 0) }, function* () {
    const { geo } = K, w = W / 2;
    if (real) { yield* room(K, def, u.room, { brand: u.brand || u.cat, name: u.name, items: CATALOG[u.cat].items, logo: u.id, menu: null, city: false }); yield; windows(K, u.room, shade(a, 1.4)); K.person(-W * 0.3, -1.2, { yaw: Math.PI, act: 'browse', tag: 'window' }); } else {
      K.floor(-w, 0, w, D, shade(a, 1.4), S.carpet); K.ceil(-w, 0, w, D, UP_H, '#e9dfcc'); K.walls({ c: shade(a, 1.7), back: shade(a, 1.35) });
      for (const s of [-1, 1]) K.at(s * (w / 2 + 0.35), D - 0.1, 0, () => K.shelf(w - 1.5, u.window, { h: 2.6, n: 3, d: 0.5, c: '#d9c9ad', led: '#ffe2b0', solid: 0 }));
      geo.box(-1.15, 0, 0.12, 1.15, 2.9, 0.2, shade(a, 0.8), S.slats); K.sign('closed', 0, 1.5, -0.09, 0.85, 0.47, 0.5); K.seg(-w, 0, w, 0, 0.3); K.light(0, 1.0, 2.2, 0.9, null, W * 0.7, 0.3);
    }
    facade(K, { deep: a, accent: b, wall: WARM, sign: u.id, sw: 7.2, sh: 0.98, top: STREET.h - Y2 - 0.4, up: true });
  });
}

// ================= בחוץ ואנשים =================
function outside(K) {
  const { geo } = K, U = S.out;
  geo.quad([-130, -0.15, -5], [130, -0.15, -5], [130, -0.15, -110], [-130, -0.15, -110], [0, 1, 0], '#53575c', U, 1, { e: 12 });
  geo.quad([-260, -5, -190], [260, -5, -190], [260, 150, -190], [-260, 150, -190], [0, 0, 1], '#ffffff', S.sky); // השמיים שמאחורי הבניינים
  geo.box(-130, -0.15, -5, 130, 0, -0.3, '#c4baa6', U, { e: 25 }); geo.box(-7, 4.4, -4.2, 7, 4.8, -0.2, '#2a0f47', U, { e: 40 }); geo.box(-6.8, 4.37, -4.0, 6.8, 4.41, -0.3, '#ffe2b0', S.lamp);
  for (const x of [-6.6, 6.6]) geo.cyl(x, 0, -3.8, 0.15, 4.4, '#c79a45', U, { seg: 8 });
  const CAR = ['#c8392b', '#f2f2ee', '#23262b', '#2f6fd0', '#8a929b', '#b9c0c7', '#1f2a44', '#e6c93a'];
  for (const zr of [-14, -27, -40]) { for (let x = -47; x <= 47; x += 2.9) geo.quad([x - 0.06, -0.14, zr + 2.6], [x + 0.06, -0.14, zr + 2.6], [x + 0.06, -0.14, zr - 2.6], [x - 0.06, -0.14, zr - 2.6], [0, 1, 0], '#f2f2ee', U, 1, { e: 20 });
    for (let i = 0; i < 32; i++) { const h = (i * 37 - zr * 7) % 10; if (h < 4) continue; const x = -45.5 + i * 2.9, c = CAR[(i * 5 - zr) % 8]; geo.box(x - 0.88, 0.12, zr - 2.1, x + 0.88, 0.72, zr + 2.1, c, U, { e: 10 }); geo.box(x - 0.78, 0.72, zr - 1.2, x + 0.78, 1.32, zr + 1.0, '#26323c', U, { top: c, e: 8 }); for (const dx of [-0.88, 0.88]) for (const dz of [-1.35, 1.35]) geo.box(x + dx - 0.09, -0.15, zr + dz - 0.32, x + dx + 0.09, 0.42, zr + dz + 0.32, '#141518', U); } }
  for (let x = -40; x <= 40; x += 20) for (const z of [-20.5, -33.5]) { geo.cyl(x, 0, z, 0.1, 7, '#5a6068', U, { seg: 5 }); geo.box(x - 0.8, 6.9, z - 0.25, x + 0.8, 7.1, z + 0.25, '#ffe2b0', U, { e: 255 }); K.at(x + 3, z, 0, () => { geo.cyl(0, 0, 0, 0.14, 2.2, '#5a4028', U, { seg: 5 }); geo.ball(0, 3.4, 0, 1.5, '#4f8a3a', U, { seg: 7, rings: 5 }); }); }
  for (let i = 0; i < 14; i++) { const x = -190 + i * 28 + ((i * 37) % 11), z = -118 - ((i * 53) % 50), w = 18 + ((i * 29) % 14), h = 16 + ((i * 41) % 46); geo.box(x - w / 2, -0.2, z - 8, x + w / 2, h, z + 8, ['#d8cdb8', '#c7cfd6', '#e1d2b8', '#b9c2c9'][i % 4], S.facade); }
  for (const s of [-1, 1]) geo.box(s * 12.2, 0, -0.6, s * 76, 16, -0.25, '#e9dcc0', U);
}
function walkers(K) {
  const W = (x, z, dir, o) => K.person(x, z, { kind: 'walk', yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, tag: 'street', ...o });
  K.frame(0, 0, 0, { lv: 0, tag: 'street', clip: false }, () => {
    W(-20, 28.7, 1, { span: 24 }); W(20, 35.4, -1, { span: 24 }); W(-24, 34.8, -1, { span: 20, sp: 1.05 }); W(-24, 35.7, -1, { span: 20, sp: 1.05, role: 'kid' }); W(24, 29.2, 1, { span: 20, sp: 1.1 }); W(24, 28.3, 1, { span: 20, sp: 1.1, role: 'kid' }); W(0, 29.9, 1, { span: 40 }); W(0, 34.4, -1, { span: 40 });
  });
  K.frame(0, 0, 0, { lv: 1, y: Y2, tag: 'gallery', clip: false }, () => { W(0, 24.2, 1, { span: 40 }); W(-31, 39.7, -1, { span: 14 }); });
  void HALL; void FOOD;
}

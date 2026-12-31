// היכל התערוכות מבפנים (מכונה 63) — על ערכת החדרים. התוכנית: expo_data.js, המצבים: expo_logic.js, הציורים: expo_art.js,
// הרכבים (מתוך דגמי המשחק): expo_cars.js. ההמרה לצירי הערכה — civic_build.js.
// למשימות: rooms().onEnter('expo', (R) => { R.command('theme', 1); R.anchor('stage') … }). האירועים: rooms:action {building:'expo', id}.
//
// תקציב: הרכבים והמכונות נכתבים בחומר של החדר (בלי שיידר חדש). שמונה רכבי התצוגה — רשת אחת; רכב קרוב/נבחן — רשת מלאה במקומו;
// כל החלקים הנעים של המכונות — ארבע רשתות מופעים; שלט התערוכה ועמודי המפרט (מתחלפים עם היום) — אטלס אחד משלהם.
import * as THREE from 'three';
import { m } from './civic_mat.js';
import { RoomGeo } from './kit_geo.js';
import { expMat } from './kit_signs.js';
import * as D from './expo_data.js';
import * as L from './expo_logic.js';
import * as Art from './expo_art.js';
import { FONT } from './archive_font.js';
import { expoCar } from './expo_cars.js';
import { mkInfo } from '../../vehicles/specs.js';
import { toStoreys, furnisher, placeOf, pt, at, M, art, flatArt, sheet, sheetStep, effects } from './civic_build.js';

const C = D.PAL;
const WALL = m('plaster', '#c3ced8'), LOW = m('plaster', '#5f7f9f'), TRIM = m('metal', '#c79a3e', { gloss: 0.7 }), BASE = m('flat', '#33475c');
const FLOOR = m('epoxy', '#8d98a3', { gloss: 0.62, scale: 5 }), CEIL = m('plaster', '#b4c0cb');
const TRUSS = m('metal', '#e3e7ea', { gloss: 0.5 }), TRUSSY = m('flat', '#f2b92c', { gloss: 0.3 }), NAVY = m('plaster', '#1d3148'), NAVY2 = m('plaster', '#2a4361');
const WHITE = m('flat', '#d4d3cc', { gloss: 0.45 }), PADTOP = m('flat', '#c3c7ca', { gloss: 0.7 }), STEELD = m('metal', '#59636d', { gloss: 0.5 }), STEEL = M.steel, CHROME = M.chrome, DARK = M.dark;
const GLOW_SKY = m('flat', '#7fd4ff', { glow: 1 }), GLOW_WARM = m('flat', '#ffe7b8', { glow: 1 }), GLOW_GOLD = m('flat', '#ffc94d', { glow: 0.9 }), GLOW_RED = m('flat', '#ff5a48', { glow: 0.9 });
const CARPET = m('carpet', '#a03a42'), GOLD = m('flat', '#e0b25a', { gloss: 0.6 }), OAK = m('veneer', '#c08a50', { gloss: 0.35 }), WOODD = m('veneer', '#7a4e2e', { gloss: 0.25 });
const FLAT = m('flat', '#ffffff');
const DECK = 1.05; // גובה הפודיום שעל הבמה המסתובבת
/** רכב הדגל מוגדל מעט (כמה שהבמה מרשה), כדי שיראו אותו מהדלת */
const flagScale = (car) => Math.max(1, Math.min(1.4, 10.8 / mkInfo(car.id).len));
const slotT = (s) => { const p = pt(s.x, s.z, s.ry); return { x: p.x, z: p.z, yaw: p.yaw }; };
const item = (id) => D.FURNITURE.find((q) => q.id === id);
/** מקומי (x ימינה, z אחורה, הפנים אל ‎-z) → קומה */
const local = (t, lx, lz) => { const c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + lx * c - lz * s, t.z + lx * s + lz * c]; };

/* ===================== ריהוט קבוע ===================== */
function ring(g, r, y, w, h, mt, n = 40) { // טבעת מקטעים סביב (0,0)
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, c = g.yaw, X = Math.cos(a) * r, Z = Math.sin(a) * r, ox = g.ox, oz = g.oz; const [wx, wz] = g.P(X, Z); g.at(wx, wz, c + a + Math.PI / 2, g.oy); g.box(0, y, 0, (Math.PI * 2 * r) / n + 0.02, h, w, mt, { ao: 1 }); g.at(ox, oz, c, g.oy); }
}
const DRAW = {
  ticket_desk(K, p) {
    K.put(p, p.w, p.d, 1.1, (g) => {
      g.box(0, 0, 0.05, p.w - 0.1, 1.02, p.d - 0.2, NAVY, { front: m('slats', '#2f5070') }); g.box(0, 1.02, -0.05, p.w + 0.1, 0.07, p.d + 0.1, m('marble', '#f1ece1'), { bev: 0.015, bottom: true }); g.box(0, 0.92, -p.d / 2 + 0.06, p.w - 0.1, 0.04, 0.03, GLOW_GOLD);
      for (const x of [-0.8, 0.8]) { g.box(x, 1.09, 0.12, 0.42, 0.3, 0.05, DARK, { bev: 0.01 }); g.box(x, 1.09, 0.2, 0.1, 0.12, 0.1, DARK); }
      g.box(0.05, 1.09, -0.15, 0.3, 0.09, 0.22, m('flat', '#c8312b'), { bev: 0.02 });
      for (const x of [-p.w / 2 + 0.06, p.w / 2 - 0.06]) g.box(x, 1.09, 0.1, 0.08, 1.55, 0.08, STEEL);
    });
  },
  sign(K, p, q) {
    const n = q.booth;
    const draw = q.art === 'boothSign' ? (g, w, h) => Art.boothSign(g, w, h, { i: n }) : q.art === 'techBoard' ? (g, w, h) => Art.techBoard(g, w, h, { tech: q.tech }) : q.art === 'cafeSign' ? Art.cafeSign : q.art === 'cafeMenu' ? Art.cafeMenu : Art.ticketsSign;
    K.put(p, 0, 0, 0, (g) => g.box(0, q.y - 0.05, 0, p.w + 0.1, q.h + 0.1, 0.06, q.art === 'cafeMenu' || q.art === 'cafeSign' ? WOODD : STEELD, { ao: 1, bottom: true, bev: 0.015 }), {});
    art(K, p, q.y, p.w, q.h, draw, { out: 0.045, px: q.art === 'cafeSign' ? 640 : q.art === 'techBoard' ? 420 : 440, glow: q.art === 'boothSign' ? 1 : 0 });
  },
  map_stand(K, p) {
    K.put(p, p.w, p.d, 2.3, (g) => { for (const x of [-1.15, 1.15]) { g.box(x, 0, 0, 0.1, 2.2, 0.14, STEEL, { bev: 0.02 }); g.box(x, 0, 0, 0.3, 0.05, 0.6, STEELD); } g.box(0, 0.42, 0.02, 2.4, 1.9, 0.08, NAVY, { bev: 0.02, bottom: true }); g.box(0, 2.34, 0, 2.5, 0.07, 0.16, GLOW_SKY, { bottom: true }); });
    art(K, p, 0.47, 2.24, 1.8, Art.hallMap, { out: 0.035, px: 560, glow: 1 });
  },
  turnstile(K, p) {
    K.put(p, p.w, p.d, 1.05, (g) => { g.box(0, 0, 0, 0.3, 0.98, 1.15, m('metal', '#c3cad0', { gloss: 0.6 }), { bev: 0.05 }); g.box(0, 0.98, 0, 0.34, 0.06, 1.2, DARK, { bev: 0.015 }); g.box(0, 1.042, -0.35, 0.16, 0.012, 0.16, m('flat', '#43d17a', { glow: 1 })); for (const s of [-1, 1]) { g.box(s * 0.155, 0.3, 0, 0.012, 0.04, 0.9, GLOW_SKY); g.box(s * 0.4, 0.62, 0.1, 0.5, 0.06, 0.04, CHROME, { bottom: true }); } });
  },
  bench: (K, p) => K.bench(p, { n: 4, color: '#2f5d7c' }),
  plant: (K, p) => K.plant(p, { s: 1.7, pot: '#f1ede4' }),
  carpet(K, p, q) {
    if (q.id === 'kids_mat') { K.rug(p.x, p.z, p.w, p.d, { color: '#3b8f86', tex: 'carpet' }); return; }
  },
  hanging_sign(K, p, q) {
    K.put(p, 0, 0, 0, (g) => { g.box(0, q.y - 0.08, 0, p.w + 0.16, q.h + 0.16, 0.1, NAVY, { ao: 1, bottom: true, bev: 0.02 }); g.box(0, q.y - 0.12, 0, p.w + 0.2, 0.05, 0.14, GLOW_GOLD, { bottom: true }); for (const x of [-p.w / 2 + 0.6, p.w / 2 - 0.6]) g.rod([x, q.y + q.h, 0], [x, 13.9, 0], 0.025, STEELD, 4); });
  },
  turntable(K, p) {
    const R = D.STAGE.r;
    K.put(p, 0, 0, 0, (g) => { g.cyl(0, 0, 0, R + 0.45, R + 0.3, 0.12, STEELD, 40); g.cyl(0, 0.12, 0, R + 0.2, R + 0.12, 0.3, NAVY, 40, { top: DARK }); ring(g, R + 0.2, 0.18, 0.06, 0.09, GLOW_SKY, 48); ring(g, R + 0.46, 0.0, 0.05, 0.03, GLOW_GOLD, 48); });
    // ההתנגשות בקטעים: שישה מלבנים מסובבים — מצולע בן 12 צלעות
    for (let i = 0; i < 6; i++) K.solid(p.x, p.z, 2 * (R + 0.3) * Math.cos(Math.PI / 12), 2 * (R + 0.3) * Math.sin(Math.PI / 12), i * Math.PI / 6, 0.6, { noShadow: i !== 0 && i !== 3 });
    K.prop('turntable', [p.x, p.z, 0], (g) => {
      g.cyl(0, 0.42, 0, R - 0.1, R - 0.15, 0.16, STEELD, 40, { top: m('metal', '#dfe3e6', { gloss: 0.8 }) });
      g.cyl(0, DECK, 0, R * 0.2, R * 0.2, 0.006, GOLD, 24);
      g.cyl(0, 0.58, 0, R * 0.66, R * 0.62, DECK - 0.58, m('metal', '#59636d', { gloss: 0.6 }), 36, { top: m('flat', '#2a3b52', { gloss: 0.8 }) }); ring(g, R * 0.64, DECK - 0.09, 0.05, 0.05, GLOW_WARM, 36);
      ring(g, R - 0.45, 0.575, 0.12, 0.012, GOLD, 40);
      for (let i = 0; i < 12; i++) { g.at(0, 0, (i / 12) * Math.PI * 2, 0); g.box(0, 0.582, -(R - 1.15), 0.09, 0.008, 0.8, i % 3 ? STEELD : GLOW_GOLD); } g.at(0, 0, 0, 0);
    });
  },
  truss_post(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) g.box(x, 0, z, 0.06, p.h, 0.06, TRUSS); for (let y = 0.2; y < p.h - 0.6; y += 0.6) { g.rod([-0.14, y, -0.14], [0.14, y + 0.6, -0.14], 0.018, TRUSS, 4); g.rod([0.14, y, 0.14], [-0.14, y + 0.6, 0.14], 0.018, TRUSS, 4); } g.box(0, 0, 0, 0.6, 0.08, 0.6, STEELD); }); },
  screen(K, p, q) {
    K.put(p, 0, 0, 0, (g) => {
      g.box(0, q.y - 0.18, 0.02, p.w + 0.36, q.h + 0.36, 0.16, DARK, { ao: 1, bottom: true, bev: 0.03 });
      g.box(0, q.y - 0.26, -0.02, p.w + 0.4, 0.07, 0.2, GLOW_SKY, { bottom: true }); g.box(0, q.y + q.h + 0.19, -0.02, p.w + 0.4, 0.07, 0.2, GLOW_SKY, { bottom: true });
      // רקע כהה מאחורי המסך, עם סנפירי אור
      g.box(0, 3.4, 0.55, 17, 7.6, 0.12, NAVY, { ao: 1, bottom: true });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (6.45 + i * 0.58); g.box(x, 3.5 + i * 0.35, 0.45, 0.12, 7.2 - i * 0.7, 0.08, i % 2 ? GLOW_WARM : GLOW_SKY, { ao: 1 }); }
      g.box(0, 11, 0.45, 17.2, 0.16, 0.2, TRUSSY, { bottom: true });
    });
    const f = K.pt(p, 0, -0.08);
    K.screen({ id: 'stage', x: f.x, z: f.z, y: q.y, w: p.w, h: q.h, yaw: p.yaw, px: 768, fps: 3, draw: (g, w, h, t, R) => { const ex = R && R.ex; if (!ex) { g.fillStyle = '#0b1e2d'; g.fillRect(0, 0, w, h); return; } const sp = L.stagePose(ex.stage, R.t()); Art.stageScreen(g, w, h, { theme: L.themeNow(ex), car: sp.car ?? ex.stage.pick, t }); } });
  },
  lectern(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.05, 0.5, 1.02, 0.4, NAVY2, { bev: 0.03 }); g.box(0, 1.02, 0, 0.78, 0.07, 0.56, OAK, { bev: 0.02, bottom: true }); g.box(0, 0.55, -0.18, 0.3, 0.3, 0.02, GLOW_GOLD, { bottom: true }); g.rod([0.2, 1.09, 0.1], [0.12, 1.35, -0.08], 0.012, CHROME, 5); g.ball(0.11, 1.38, -0.1, 0.045, 0.045, 0.045, DARK, 8, 6); }); },
  car_pad(K, p) {
    const w = p.w, d = p.d;
    K.put(p, w, d, D.PAD.h, (g) => {
      g.box(0, 0, 0, w, 0.1, d, STEELD, { bev: 0.02 }); g.box(0, 0.1, 0, w - 0.14, 0.08, d - 0.14, PADTOP, { bev: 0.035 });
      for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.02), 0.03, 0, 0.05, 0.05, d, GLOW_SKY, { bottom: true }); g.box(0, 0.03, s * (d / 2 + 0.02), w + 0.09, 0.05, 0.05, GLOW_SKY, { bottom: true }); }
    }, { a: 0.3 });
  },
  spec_post(K, p, q) {
    K.put(p, p.w, p.d, 1.62, (g) => { g.cyl(0, 0, 0, 0.3, 0.26, 0.05, STEELD, 16); g.box(0, 0.05, 0.02, 0.1, 0.45, 0.08, CHROME); g.box(0, 0.42, 0.02, 0.92, 1.45, 0.06, NAVY, { bev: 0.02, bottom: true }); g.box(0, 1.88, 0.02, 0.96, 0.04, 0.09, GLOW_SKY, { bottom: true }); g.box(0, 1.55, 0.055, 0.66, 0.16, 0.012, GOLD, { bottom: true }); g.box(0, 0.62, 0.055, 0.66, 0.05, 0.012, GLOW_SKY, { bottom: true }); });
  },
  engine_cut(K, p) {
    K.put(p, p.w, p.d, 2.3, (g) => {
      g.box(0, 0, 0.05, p.w, 0.22, p.d - 0.1, NAVY2, { bev: 0.04 }); g.box(0, 0.22, -0.05, p.w - 0.2, 0.03, p.d - 0.35, STEEL); g.box(0, 0.04, -p.d / 2 + 0.06, p.w - 0.3, 0.06, 0.04, GLOW_GOLD);
      g.box(0, 0.22, p.d / 2 - 0.14, p.w, 2.1, 0.08, NAVY, { ao: 0.95 }); g.box(0, 2.3, p.d / 2 - 0.17, p.w, 0.05, 0.05, GLOW_SKY, { bottom: true });
      for (let k = 0; k < 4; k++) {
        const x = -1.875 + k * 1.25;
        g.cyl(x, 0.25, 0.18, 0.1, 0.08, 0.3, STEELD, 8); g.box(x, 0.55, 0.32, 0.45, 0.42, 0.1, STEELD, { bev: 0.04, bottom: true });
        for (const b of [-1, 1]) {
          const a = b * Math.PI / 4, ux = Math.sin(a), uy = Math.cos(a), P = (s, o, z) => [x + ux * s + uy * o, 0.75 + uy * s - ux * o, z];
          for (const o of [-0.155, 0.155]) { g.rod(P(0.27, o, -0.04), P(0.72, o, -0.04), 0.022, STEEL, 6); g.rod(P(0.27, o, 0.2), P(0.72, o, 0.2), 0.03, m('metal', '#7a858f'), 6); }
          g.rod(P(0.73, -0.19, -0.02), P(0.73, 0.19, -0.02), 0.035, m('metal', '#c8312b', { gloss: 0.6 }), 8);
        }
      }
      g.rod([-2.3, 0.75, 0.24], [2.3, 0.75, 0.24], 0.055, CHROME, 8);
    });
    const f = K.pt(p, 0, p.d / 2 - 0.19);
    K.screen({ id: 'engine', x: f.x, z: f.z, y: 2.34, w: 2.7, h: 1.77, yaw: p.yaw, px: 512, fps: 4, draw: (g, w, h, t, R) => Art.engineScreen(g, w, h, R && R.ex ? { theta: R.ex.engine.theta, speed: R.ex.engine.speed } : {}) });
    K.put(p, 0, 0, 0, (g) => { g.box(0, 2.3, p.d / 2 - 0.12, 2.82, 1.86, 0.06, DARK, { bottom: true, ao: 1 }); });
  },
  chassis(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0, p.w, 0.08, p.d, NAVY2, { bev: 0.03 }); for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.05), 0.08, 0, 0.05, 0.025, p.d - 0.2, GLOW_SKY);
      const red = m('flat', '#c8312b', { gloss: 0.6 });
      for (const s of [-1, 1]) { g.box(s * 0.5, 0.42, 0, 0.11, 0.14, 4.3, red, { bev: 0.02, bottom: true }); for (const z of [-1.4, 1.4]) { g.box(s * 0.5, 0.08, z * 0.9, 0.1, 0.34, 0.1, STEELD); g.rod([s * 0.5, 0.5, z], [s * 0.95, 0.42, z], 0.035, CHROME, 6); g.cyl(s * 0.66, 0.46, z, 0.09, 0.09, 0.34, TRUSSY, 8); } }
      for (const z of [-2.1, -0.5, 0.9, 2.1]) g.box(0, 0.45, z, 1.02, 0.08, 0.1, red);
      g.box(0, 0.55, -1.45, 0.62, 0.34, 0.78, STEEL, { bev: 0.06, bottom: true }); for (const s of [-1, 1]) g.box(s * 0.22, 0.86, -1.45, 0.2, 0.14, 0.7, m('metal', '#c8312b', { gloss: 0.6 }), { bev: 0.04 });
      for (let i = 0; i < 4; i++) g.cyl(0, 0.9, -1.72 + i * 0.18, 0.06, 0.06, 0.1, CHROME, 8);
      g.box(0, 0.48, -0.75, 0.42, 0.26, 0.55, STEELD, { bev: 0.06, bottom: true }); g.ball(0, 0.45, 1.4, 0.22, 0.2, 0.22, STEELD, 12, 8);
      for (const z of [-1.4, 1.4]) g.rod([-0.95, 0.42, z], [0.95, 0.42, z], 0.028, CHROME, 6);
      for (const s of [-1, 1]) g.box(s * 0.28, 0.5, 0.45, 0.42, 0.14, 0.45, m('leather', '#2b323b'), { bev: 0.04 });
      for (let i = 0; i < 2; i++) g.rod([0.3 - i * 0.6, 0.55, 2.0], [0.3 - i * 0.6, 0.55, 2.45], 0.05, CHROME, 8);
      g.rod([-0.3, 0.55, -0.55], [-0.3, 1.05, -0.2], 0.025, CHROME, 6);
    }, { a: 0.35 });
  },
  gearbox_stand(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0, p.w, 0.14, p.d, NAVY2, { bev: 0.04 }); g.box(0, 0.14, 0.12, 2.7, 0.28, 0.6, STEELD, { bev: 0.05 }); g.box(0, 0.04, -p.d / 2 - 0.01, p.w - 0.3, 0.05, 0.03, GLOW_GOLD);
      g.box(0, 0.42, 0.42, 2.8, 1.38, 0.07, NAVY, { bottom: true }); g.box(0, 1.8, 0.4, 2.8, 0.05, 0.05, GLOW_SKY, { bottom: true });
      for (const x of [-1.35, 1.6 - 0.2]) { g.box(x, 0.42, 0.12, 0.1, 0.95, 0.4, STEEL, { bev: 0.02 }); }
      g.rod([-1.4, 1.25, 0.1], [-0.88, 1.25, 0.1], 0.03, CHROME, 8); g.rod([-0.78, 1.25, 0.1], [1.42, 1.25, 0.1], 0.03, CHROME, 8); g.rod([-1.3, 0.72, 0.1], [1.42, 0.72, 0.1], 0.03, CHROME, 8);
      for (const x of [-0.95, -0.5, -0.02, 0.44, 0.92, 1.25]) g.box(x, 1.72, 0.37, 0.3, 0.06, 0.02, x === -0.5 ? GOLD : STEEL);
      g.box(0, 0.42, -0.42, 0.36, 0.3, 0.24, DARK, { bev: 0.04 });
    }, { a: 0.3 });
  },
  susp_rig(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0, p.w, 0.1, p.d, NAVY2, { bev: 0.03 });
      for (const x of [-0.8, 0.8]) { g.box(x, 0.1, 0.4, 0.12, 2.15, 0.12, STEEL, { bev: 0.02 }); g.rod([x, 0.12, -0.1], [x, 1.1, 0.4], 0.03, STEELD, 6); }
      g.box(0, 2.18, 0.4, 1.72, 0.12, 0.14, TRUSSY, { bev: 0.02, bottom: true }); g.box(0, 0.1, 0.45, 1.6, 1.9, 0.05, NAVY); g.box(0, 2.0, 0.43, 1.6, 0.05, 0.05, GLOW_SKY);
      g.box(0, 0.1, -0.05, 1.5, 0.08, 0.5, DARK); for (const x of [-0.66, 0.66]) g.cyl(x, 0.1, -0.05, 0.1, 0.1, 0.12, STEEL, 12);
    }, { a: 0.3 });
  },
  tool_cart: (K, p) => K.cart(p, { color: '#c8372d' }),
  post_rope(K, p) { K.put(p, p.w, p.d, 1, (g) => { g.cyl(0, 0, 0, 0.16, 0.14, 0.04, CHROME, 12); g.cyl(0, 0.04, 0, 0.025, 0.025, 0.92, CHROME, 8); g.ball(0, 0.98, 0, 0.05, 0.05, 0.05, GOLD, 8, 6); }); },
  booth_back(K, p, q) {
    const B = D.BOOTHS[q.booth], col = m('plaster', B.bg), acc = m('flat', B.fg, { glow: 0.45 });
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0, p.w, 3.35, p.d, col, { bev: 0.03 }); g.box(0, 3.35, -0.06, p.w + 0.12, 0.14, p.d + 0.16, acc, { bottom: true });
      for (const s of [-1, 1]) { g.box(s * (p.w / 2 - 0.08), 0, -0.55, 0.16, 2.7, 0.9, col, { bev: 0.04 }); g.box(s * (p.w / 2 - 0.08), 2.7, -0.55, 0.18, 0.06, 0.94, acc); }
      // מדף תצוגה עם דגמים קטנים
      g.box(0, 1.15, -0.32, p.w - 0.7, 0.06, 0.34, WOODD, { bottom: true });
      for (let i = 0; i < 4; i++) { const x = -1.7 + i * 1.13; if ((i + q.booth) % 3 === 0) { g.cyl(x, 1.21, -0.3, 0.24, 0.24, 0.14, DARK, 14); g.cyl(x, 1.35, -0.3, 0.13, 0.13, 0.02, CHROME, 14); } else if ((i + q.booth) % 3 === 1) { g.box(x, 1.29, -0.3, 0.55, 0.14, 0.22, acc, { bev: 0.04 }); g.box(x - 0.03, 1.43, -0.3, 0.28, 0.12, 0.2, DARK, { bev: 0.04 }); for (const s of [-1, 1]) g.box(x + s * 0.17, 1.21, -0.3, 0.12, 0.12, 0.26, DARK, { bev: 0.04 }); } else { g.cyl(x, 1.21, -0.3, 0.09, 0.06, 0.1, GOLD, 10); g.ball(x, 1.4, -0.3, 0.1, 0.1, 0.1, CHROME, 10, 8); } }
    });
  },
  booth_counter(K, p, q) {
    const B = D.BOOTHS[q.booth], col = m('flat', B.bg, { gloss: 0.4 }), acc = m('flat', B.fg, { glow: 0.45 });
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.02, p.w - 0.06, 0.98, p.d - 0.08, col, { bev: 0.04 }); g.box(0, 0.98, 0, p.w + 0.06, 0.07, p.d + 0.04, m('marble', '#f1ece1'), { bev: 0.015, bottom: true }); g.box(0, 0.7, -p.d / 2 + 0.01, p.w - 0.2, 0.07, 0.03, acc); g.box(0, 0.08, -p.d / 2 + 0.01, p.w - 0.2, 0.025, 0.03, acc); g.box(0.65, 1.05, 0.05, 0.36, 0.24, 0.05, DARK, { bev: 0.01 }); });
  },
  leaflet_stack(K, p, q) { const B = D.BOOTHS[q.booth]; K.put(p, 0, 0, 0, (g) => { for (let i = 0; i < 3; i++) g.box((i - 1) * 0.015, p.y + i * 0.025, (i - 1) * 0.01, 0.3, 0.022, 0.38, i === 2 ? m('flat', B.bg) : M.paper); g.box(0.02, p.y + 0.074, 0.03, 0.18, 0.004, 0.06, m('flat', B.fg)); }); },
  lamp(K, p, q) { K.put(p, 0, 0, 0, (g) => { g.box(0, q.y, 0, p.w, 0.14, 0.26, STEELD, { bev: 0.03, bottom: true }); g.box(0, q.y - 0.012, 0, p.w - 0.1, 0.012, 0.18, GLOW_WARM, { bottom: true }); for (const s of [-1, 1]) g.rod([s * (p.w / 2 - 0.1), q.y + 0.1, 0], [s * (p.w / 2 - 0.1), q.y + 0.1, 2.9], 0.02, STEELD, 4); }); },
  cafe_counter(K, p) {
    K.counter(p, { w: p.w, d: p.d, h: p.h, color: '#8a5a33', body: '#5a3820', n: 4, pcs: 0, glow: '#ffc94d' });
    K.put(p, 0, 0, 0, (g) => { for (let i = 0; i < 5; i++) { g.cyl(-3 + i * 0.34, 1.1, -0.15, 0.06, 0.07, 0.12, WHITE, 10); } g.box(1.6, 1.1, -0.1, 1.5, 0.04, 0.5, STEEL); for (let i = 0; i < 6; i++) g.ball(1.05 + i * 0.22, 1.19, -0.1 + (i % 2) * 0.1, 0.09, 0.06, 0.09, m('flat', i % 2 ? '#c98f4a' : '#e0b06a'), 10, 6); g.box(1.6, 1.42, -0.34, 1.56, 0.03, 0.03, CHROME); });
    const f = K.pt(p, 1.6, -0.36); K.glass(f.x, 1.12, f.z, 1.5, 0.32, p.yaw);
  },
  fridge: (K, p) => K.fridge(p),
  coffee_shelf(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0, p.w, 0.92, p.d, m('veneer', '#7a4e2e'), { bev: 0.02 }); g.box(0, 0.92, 0, p.w + 0.04, 0.05, p.d + 0.04, m('marble', '#4a4f55')); for (const x of [-0.6, 0.5]) { g.box(x, 0.97, 0.02, 0.6, 0.46, 0.4, CHROME, { bev: 0.08 }); g.box(x, 1.02, -0.2, 0.3, 0.06, 0.08, DARK); g.cyl(x, 0.98, -0.2, 0.04, 0.05, 0.08, WHITE, 8); } for (let y = 1.75; y < 2.6; y += 0.42) { g.box(0, y, 0.18, p.w, 0.04, 0.24, WOODD, { bottom: true }); for (let i = 0; i < 9; i++) g.cyl(-1.15 + i * 0.29, y + 0.04, 0.18, 0.06, 0.07, 0.13, m('flat', ['#f3f4f2', '#d99a4e', '#2f5588'][i % 3]), 8); } }); },
  cafe_table: (K, p) => K.table(p, { round: true, w: p.w, d: p.d, color: '#c08a50', metal: true }),
  chair: (K, p) => K.chair(p, { kind: 'wood', color: '#a03a42' }),
  kids_table(K, p) { K.table(p, { w: p.w, d: p.d, h: p.h, color: '#e0b25a' }); },
  model_shelf(K, p) { K.shelf(p, { w: p.w, h: p.h, d: p.d, kind: 'shelves', n: 3, color: '#2f5588', fill: ['#c8312b', '#f5b700', '#2f7fd1', '#1f8a70', '#f1f1ee'] }); },
  model_cars(K, p, q) {
    K.put(p, 0, 0, 0, (g) => {
      const cols = ['#c8312b', '#f5b700', '#2f7fd1', '#1f8a70', '#e06a1a'];
      for (let i = 0; i < 5; i++) { const x = -1 + i * 0.5, z = (i % 2 ? 0.25 : -0.2), c = m('flat', cols[i], { gloss: 0.6 }); g.box(x, q.y + 0.04, z, 0.18, 0.08, 0.36, c, { bev: 0.025, bottom: true }); g.box(x, q.y + 0.12, z + 0.02, 0.16, 0.07, 0.18, m('flat', '#22303a', { gloss: 0.6 }), { bev: 0.025 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * 0.09, q.y, z + sz * 0.11, 0.04, 0.08, 0.08, DARK, { bev: 0.015 }); }
    });
  },
  roof_truss(K, p, q) {
    K.put(p, 0, 0, 0, (g) => {
      const y0 = q.y, y1 = q.y + 1.5, hw = p.w / 2, n = 28, dx = p.w / n;
      for (const y of [y0, y1]) g.box(0, y, 0, p.w, 0.2, 0.24, TRUSS, { bottom: true, ao: 1 });
      g.box(0, y0 - 0.03, 0, p.w, 0.035, 0.1, TRUSSY, { bottom: true, ao: 1 });
      for (let i = 0; i < n; i++) { const x = -hw + i * dx; g.rod([x, y0 + 0.2, 0], [x + dx / 2, y1, 0], 0.055, TRUSS, 4); g.rod([x + dx / 2, y1, 0], [x + dx, y0 + 0.2, 0], 0.055, TRUSS, 4); }
    });
  },
  flag(K, p, q) {
    const B = D.BOOTHS[q.booth];
    K.put(p, 0, 0, 0, (g) => { g.box(0, q.y, 0, p.w, q.h, 0.04, m('fabric', B.bg), { ao: 1, bottom: true }); g.box(0, q.y + 0.18, -0.025, p.w, 0.1, 0.01, m('flat', B.fg, { glow: 0.4 })); g.rod([-p.w / 2 - 0.08, q.y + q.h, 0], [p.w / 2 + 0.08, q.y + q.h, 0], 0.035, CHROME, 6); for (const s of [-1, 1]) g.rod([s * 0.5, q.y + q.h, 0], [s * 0.5, 13.9, 0], 0.012, STEELD, 4); });
    art(K, p, q.y + 0.6, 1.2, 1.2, (g, w, h) => Art.logo(g, w, h, { i: q.booth }), { out: 0.04, px: 160 });
  },
};

/* ===================== מה שאינו רהיט: שטיח השדרה, קירות, פסי אור, זרקורים ===================== */
function after(K) {
  const R = K.R;
  // שטיח השדרה מהשערים עד הבמה, עם שוליים זהובים
  const strip = (x0, x1, z0, z1, mt, y) => { K.G.at(0, 0, 0, 0); K.G.flat(Math.min(-x0, -x1), -z1, Math.max(-x0, -x1), -z0, y, mt, true); };
  strip(-2.6, 2.6, 9.2, 26.4, CARPET, 0.012); for (const s of [-1, 1]) { strip(s * 2.6, s * 2.75, 9.2, 26.4, GOLD, 0.014); strip(s * 3.1, s * 3.18, 9.2, 26.4, GLOW_WARM, 0.013); }
  for (let z = 10.5; z < 26; z += 2.6) for (const s of [-1, 1]) strip(s * 2.2, s * 2.45, z, z + 0.9, GOLD, 0.015);
  // אזור הטכנולוגיה והקפה — משטחים בצבע משלהם
  // המבואה: שיש בהיר במסגרת זהב. איי התצוגה: שטיח כחול עמוק משני צדי השדרה, ומספר גדול לכל משטח
  strip(-14, 14, 0.6, 9, m('marble', '#c9c0ae', { gloss: 0.6 }), 0.008); for (const [a, b, c, e] of [[-14, 14, 8.86, 9], [-14, -13.86, 0.6, 9], [13.86, 14, 0.6, 9]]) strip(a, b, c, e, GOLD, 0.011);
  K.G.at(0, -5, 0, 0); K.G.cyl(0, 0, 0, 2.5, 2.5, 0.011, GOLD, 40); K.G.cyl(0, 0, 0, 2.36, 2.36, 0.013, NAVY, 40); K.G.at(0, 0, 0, 0);
  flatArt(K, 0, -5, 0.018, 3.2, 3.2, 0, (g, w, h) => { g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.clip(); Art.logo(g, w, h, { i: 0 }); g.restore(); }, { px: 256, key: 'floor_logo' });
  const ISLE = m('carpet', '#274a6e'), LANE = m('flat', '#d9dde0', { gloss: 0.3 });
  for (const s of [-1, 1]) { const q = (a, b) => (s < 0 ? [-b, -a] : [a, b]); strip(...q(10.2, 23.4), 9.4, 47, ISLE, 0.007); strip(...q(10.06, 10.2), 9.4, 47, GOLD, 0.01); strip(...q(23.4, 23.54), 9.4, 47, GOLD, 0.01);
    for (let z = 10; z < 46; z += 3.2) strip(...q(6.4, 6.56), z, z + 1.7, LANE, 0.01); }
  D.SLOTS.forEach((sl, i) => flatArt(K, -sl.side * 11.5, -(sl.z - 3.4), 0.016, 1.5, 1.5, sl.side > 0 ? -Math.PI / 2 : Math.PI / 2, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffe6a6'; g.font = `800 ${h * 0.86}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), w / 2, h * 0.54); }, { px: 128, key: 'num' + i }));
  // לכל דוכן שטיח בצבע היצרן, ונתיב הליכה מסומן לאורכם
  D.BOOTHS.forEach((b, i) => { const z = D.BOOTH_Z[i]; strip(-41.8, -35.4, z - 2.85, z + 2.85, m('carpet', b.bg), 0.008); strip(-35.4, -35.26, z - 2.85, z + 2.85, GOLD, 0.011); });
  strip(-34.2, -34.04, 9.4, 47.6, LANE, 0.01);
  for (const z of D.ISLANDS) { K.G.at(29.4, -z, 0, 0); K.G.cyl(0, 0, 0, 3.5, 3.5, 0.009, GOLD, 36); K.G.cyl(0, 0, 0, 3.36, 3.36, 0.011, ISLE, 36); K.G.at(0, 0, 0, 0); }
  strip(26.5, 41.8, 10, 45.5, m('checker', '#7f8f9e', { gloss: 0.45, scale: 4 }), 0.008); strip(26.3, 26.5, 10, 45.5, GLOW_SKY, 0.012);
  strip(-20, 22, 47, 57.8, m('wood', '#99683c', { gloss: 0.3, scale: 1.6 }), 0.008); strip(-15, 15, 48.6, 54.6, m('carpet', '#2f5570'), 0.012);
  // קירות: עמודונים, פסי אור ושני פסים אופקיים
  K.G.at(0, 0, 0, 0);
  const G = K.G, w = R.x1 - R.x0, d = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  for (const y of [3.22, 11.0]) { for (const z of [R.z0 + 0.12, R.z1 - 0.12]) G.box(cx, y, z, w - 0.3, 0.09, 0.08, y < 5 ? GLOW_SKY : GLOW_WARM, { bottom: true }); for (const x of [R.x0 + 0.12, R.x1 - 0.12]) G.box(x, y, cz, 0.08, 0.09, d - 0.3, y < 5 ? GLOW_SKY : GLOW_WARM, { bottom: true }); }
  for (const x of [R.x0 + 0.2, R.x1 - 0.2]) for (const z of [8, 18, 28, 38, 48]) { G.box(x, 0, -z, 0.3, 12.8, 0.8, NAVY2, { bev: 0.05 }); G.box(x + (x < 0 ? 0.16 : -0.16), 3.6, -z, 0.04, 7, 0.16, GLOW_SKY); }
  for (const x of [-36, -27, -18, -11, 11, 18, 27, 36]) { G.box(x, 0, R.z0 + 0.2, 0.7, 12.8, 0.3, NAVY2, { bev: 0.05 }); G.box(x, 3.6, R.z0 + 0.37, 0.14, 7, 0.04, x % 18 ? GLOW_WARM : GLOW_SKY); }
  // גשרי תאורה וזרקורים מעל כל משטח ומעל הבמה
  const can = (px, pz, tx, tz) => { const x = -px, z = -pz, dx = -tx - x, dz = -tz - z, l = Math.hypot(dx, dz) || 1; G.rod([x, 9.45, z], [x, 11.2, z], 0.025, STEELD, 4); G.rod([x, 9.45, z], [x + (dx / l) * 0.45, 8.9, z + (dz / l) * 0.45], 0.2, DARK, 8); G.ball(x + (dx / l) * 0.47, 8.87, z + (dz / l) * 0.47, 0.17, 0.06, 0.17, GLOW_WARM, 8, 6); };
  for (const s of D.SLOTS) { can(s.x - s.side * 3.6, s.z - 2, s.x, s.z); can(s.x - s.side * 3.6, s.z + 2, s.x, s.z); }
  for (const x of [-6, -2, 2, 6]) can(x, 28, 0, 33);
  for (const x of [-18.8, -12.4, 12.4, 18.8]) G.box(x, 11.05, -28.4, 0.18, 0.16, 37, STEELD, { bottom: true });
  // שלט יציאה מעל הדלת
  K.sign({ x: 0, z: R.z1 - 0.1, y: 3.75, w: 3.2, h: 0.55, yaw: 0, text: 'יציאה · להתראות', bg: '#0b1e2d', fg: '#ffe6a6' });
}

/* ===================== תאורה אפויה ===================== */
const lamp = (x, z, o = {}) => ({ x: -x, z: -z, y: 13.9, w: 0.5, d: 0.5, round: true, power: 1, range: 4.5, ...o });
const LAMPS = [
  ...D.SLOTS.flatMap((s) => [lamp(s.x, s.z - 1.6, { power: 1.25, range: 4.4 }), lamp(s.x, s.z + 1.6, { power: 0.9, range: 4 })]),
  lamp(0, 33, { power: 1.5, range: 8 }), lamp(0, 29, { power: 0.9, range: 5 }), lamp(0, 40, { power: 0.7, range: 6 }),
  lamp(0, 4, { power: 0.9, range: 6 }), lamp(9.5, 4, { range: 3.5 }), lamp(-9, 4, { range: 3.5 }), lamp(0, 14, { power: 0.45, range: 5 }), lamp(0, 21, { power: 0.45, range: 5 }),
  ...D.BOOTH_Z.map((z) => lamp(-38.8, z, { power: 1, range: 3.6 })),
  ...[15, 24.6, 33.4, 41].map((z) => lamp(32.4, z, { power: 0.95, range: 4.6 })),
  lamp(-12, 51, { power: 0.8, range: 5 }), lamp(0, 53, { power: 1, range: 6 }), lamp(12, 51, { power: 0.8, range: 5 }), lamp(20, 53, { power: 0.8, range: 4 }),
];
const STYLE = { hall: { style: 'lobby', floor: FLOOR, wall: WALL, dado: LOW, dadoH: 3.2, rail: TRIM, base: BASE, ceil: CEIL, light: 1.4, lamps: LAMPS, windows: [{ side: 'w', a: 3, b: 13, y0: 7, y1: 10.2 }, { side: 'w', a: 23, b: 33, y0: 7, y1: 10.2 }, { side: 'w', a: 43, b: 53, y0: 7, y1: 10.2 }, { side: 'e', a: 3, b: 13, y0: 7, y1: 10.2 }, { side: 'e', a: 23, b: 33, y0: 7, y1: 10.2 }, { side: 'e', a: 43, b: 53, y0: 7, y1: 10.2 }] } };

/* ===================== חלקים נעים: ארבע רשתות מופעים בחומר של החדר ===================== */
function unit(draw) { const g = new RoomGeo(600); g.room('*'); g.at(0, 0, 0, 0); draw(g); return g.build().geo; }
const UNIT = {
  box: () => unit((g) => g.box(0, -0.5, 0, 1, 1, 1, FLAT, { bev: 0.08, bottom: true, ao: 1 })),
  glow: () => unit((g) => g.box(0, -0.5, 0, 1, 1, 1, m('flat', '#ffffff', { glow: 1 }), { bottom: true, ao: 1 })),
  cyl: () => unit((g) => g.cyl(0, -0.5, 0, 1, 1, 1, FLAT, 18, { bottom: true })),
  gear: () => unit((g) => { g.cyl(0, -0.5, 0, 0.86, 0.86, 1, FLAT, 18, { bottom: true }); for (let i = 0; i < 16; i++) { g.at(0, 0, (i / 16) * Math.PI * 2, 0); g.box(0.92, -0.5, 0, 0.17, 1, 0.17, FLAT, { bottom: true, ao: 1 }); } g.at(0, 0, 0, 0); g.cyl(0, 0.5, 0, 0.3, 0.3, 0.12, m('flat', '#8f99a2'), 12); g.box(0, 0.62, 0, 0.9, 0.05, 0.12, m('flat', '#5a646c'), { ao: 1 }); }),
};
const _M = new THREE.Matrix4(), _B = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color();
const tint = (hex) => { _c.set(hex); return _c.setRGB(Math.sqrt(_c.r), Math.sqrt(_c.g), Math.sqrt(_c.b)); };
function machines(R, parent, mat) {
  const caps = { box: 120, glow: 24, cyl: 40, gear: 14 }, mesh = {};
  for (const k in caps) { const im = new THREE.InstancedMesh(UNIT[k](), mat, caps[k]); im.name = 'rooms-expo-dyn-' + k; im.frustumCulled = false; for (let i = 0; i < caps[k]; i++) im.setColorAt(i, tint('#ffffff')); im.layers.mask = parent.layers.mask; im.userData.shadow = false; im.userData.tcShadowSet = true; parent.add(im); mesh[k] = im; }
  const n = {};
  const T = {}; for (const id of ['engine', 'chassis', 'gearbox', 'suspension']) { const q = item(id), p = pt(q.x, q.z, q.ry); T[id] = new THREE.Matrix4().compose(_p.set(p.x, 0, p.z), _q.setFromEuler(_e.set(0, -p.yaw, 0)), _s.set(1, 1, 1)); }
  // חלק: רשת, בסיס (המוצג), מקום מקומי, מידה, סיבוב (rx, ry, rz), צבע
  const P = (kind, base, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
    const i = n[kind] = (n[kind] ?? -1) + 1, im = mesh[kind]; if (i >= caps[kind]) return;
    _M.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); _B.multiplyMatrices(T[base], _M); im.setMatrixAt(i, _B); im.setColorAt(i, tint(color));
  };
  function engine(ex) {
    const th = ex.engine.theta, S = 3;
    for (let k = 0; k < 4; k++) {
      const x = -1.875 + k * 1.25, pin = L.cylinder(2 * k + 1, th).pin, px = Math.sin(pin) * L.ENGINE.r * S, py = Math.cos(pin) * L.ENGINE.r * S;
      P('cyl', 'engine', x, 0.75, 0.13, 0.17, 0.07, 0.17, '#8d99a4', Math.PI / 2);
      P('box', 'engine', x + px / 2, 0.75 + py / 2, 0.06, 0.12, Math.hypot(px, py) + 0.1, 0.05, '#cfd5da', 0, 0, -pin);
      P('cyl', 'engine', x + px, 0.75 + py, 0.02, 0.05, 0.2, 0.05, '#f2b92c', Math.PI / 2);
      for (let j = 0; j < 2; j++) {
        const c = 2 * k + 1 + j, q = L.cylinder(c, th), a = L.bankOf(c) * Math.PI / 180, ux = Math.sin(a), uy = Math.cos(a), s = q.s * S, z = j ? 0.07 : -0.03;
        const bx = x + ux * s, by = 0.75 + uy * s, dx = bx - (x + px), dy = by - (0.75 + py);
        P('box', 'engine', x + px + dx / 2, 0.75 + py + dy / 2, z, 0.075, Math.hypot(dx, dy), 0.045, '#aab4bd', 0, 0, -Math.atan2(dx, dy));
        P('box', 'engine', bx, by, 0.05, 0.27, 0.15, 0.2, q.stroke === 'power' ? '#ff8a3c' : '#e6eaed', 0, 0, -a);
        for (const [v, open, colr] of [[-0.075, q.intake, '#3f9be0'], [0.075, q.exhaust, '#7d868d']]) { const h = 0.8 - open * 0.05; P('box', 'engine', x + ux * h + uy * v, 0.75 + uy * h - ux * v, -0.05, 0.085, 0.045, 0.085, colr, 0, 0, -a); P('box', 'engine', x + ux * (h + 0.07) + uy * v, 0.75 + uy * (h + 0.07) - ux * v, -0.05, 0.02, 0.12, 0.02, colr, 0, 0, -a); }
        const sp = q.spark > 0 ? 0.05 + 0.13 * q.spark : 0.001; P('glow', 'engine', x + ux * 0.69, 0.75 + uy * 0.69, -0.09, sp, sp, 0.02, '#ffe66b', 0, 0, Math.PI / 4);
      }
    }
  }
  function gearbox(ex, t) {
    const g = ex.gear, p = L.gearPose(g, t), MOD = 0.5 / 55, angC = -g.angIn * L.GEARS.drive[0] / L.GEARS.drive[1];
    const gear = (x, y, teeth, ang, color, w = 0.12) => P('gear', 'gearbox', x, y, 0.1, teeth * MOD, w, teeth * MOD, color, ang, 0, Math.PI / 2);
    const hi = (k) => (p.engaged === k && p.clutch < 0.99 ? '#f2b92c' : '#b9c2ca');
    gear(-0.95, 1.25, L.GEARS.drive[0], g.angIn, '#c8312b'); gear(-0.95, 0.72, L.GEARS.drive[1], angC, '#d9786f');
    for (const [k, x] of [['1', 0.92], ['2', 0.44], ['3', -0.02], ['5', -0.5]]) { const [tc, to] = L.GEARS.pairs[k]; gear(x, 0.72, tc, angC, '#8d99a4'); gear(x, 1.25, to, -angC * tc / to, hi(k)); }
    const [rc, ro] = L.GEARS.pairs.R; gear(1.25, 0.72, rc, angC, '#8d99a4'); gear(1.25, 1.25, ro, angC * rc / ro, hi('R')); P('gear', 'gearbox', 1.25, 0.95, -0.02, 0.08, 0.08, 0.08, '#6fb4e0', -angC * 2, 0, Math.PI / 2);
    const POS = { N: 0.2, 1: 0.8, 2: 0.56, 3: 0.1, 4: -0.72, 5: -0.38, R: 1.12 }, cx = POS[p.lever] * p.slide + POS[g.from] * (1 - p.slide);
    P('cyl', 'gearbox', cx, 1.25, 0.1, 0.085, 0.07, 0.085, '#2f7fd1', g.angOut, 0, Math.PI / 2); P('box', 'gearbox', cx, 1.55, 0.1, 0.045, 0.42, 0.045, '#2f7fd1');
    P('box', 'gearbox', 1.52, 1.25, 0.1, 0.06, 0.26, 0.06, '#f2b92c', g.angOut); P('cyl', 'gearbox', -1.35, 1.25, 0.1, 0.1, 0.08, 0.1, p.clutch > 0.5 ? '#7d868d' : '#c8312b', g.angIn, 0, Math.PI / 2); P('box', 'gearbox', -1.35, 1.25, 0.1, 0.09, 0.22, 0.04, '#f3f4f2', g.angIn);
    const order = L.GEARS.order.indexOf(p.lever), lx = (order - 3) * 0.035; P('box', 'gearbox', lx / 2, 0.86, -0.5, 0.035, 0.36, 0.035, '#e6eaed', 0, 0, -lx * 3); P('cyl', 'gearbox', lx, 1.06, -0.5, 0.065, 0.07, 0.065, '#1b1e22', Math.PI / 2);
  }
  function suspension(ex) {
    const s = L.suspPose(ex.susp), k = 3.2, wy = 0.52 + s.wheel * k, by = 1.62 + s.body * k, spin = ex.susp.t * L.SUSP.speed / 0.34;
    P('cyl', 'suspension', 0, wy, -0.12, 0.34, 0.22, 0.34, '#22252a', Math.PI / 2); P('cyl', 'suspension', 0, wy, -0.24, 0.2, 0.03, 0.2, '#d9dee2', Math.PI / 2);
    for (let i = 0; i < 3; i++) P('box', 'suspension', 0, wy, -0.26, 0.05, 0.36, 0.02, '#59636d', 0, 0, spin + i * Math.PI / 3);
    P('box', 'suspension', 0, by, 0.05, 1.25, 0.3, 0.4, '#c8312b'); P('box', 'suspension', 0, by + 0.19, 0.05, 0.9, 0.08, 0.34, '#f3f4f2');
    const lo = wy + 0.12, hi = by - 0.15;
    for (let i = 0; i < 9; i++) P('cyl', 'suspension', -0.2, lo + ((hi - lo) * (i + 0.5)) / 9, 0.14, 0.14, 0.032, 0.14, ex.susp.mode === 'stiff' ? '#c8312b' : '#f2b92c', 0, 0, i % 2 ? 0.12 : -0.12);
    P('cyl', 'suspension', 0.22, lo + (hi - lo) * 0.28, 0.14, 0.075, (hi - lo) * 0.55, 0.075, ex.susp.mode === 'worn' ? '#8a6a4a' : '#2f7fd1'); P('cyl', 'suspension', 0.22, lo + (hi - lo) * 0.72, 0.14, 0.035, (hi - lo) * 0.55, 0.035, '#e6eaed');
    for (const x of [-0.2, 0.22]) P('box', 'suspension', x / 2, lo, 0.06, 0.34, 0.06, 0.1, '#aab4bd');
    // הכביש: מהמורות שנעות אל הגלגל
    for (let i = -1; i <= 1; i++) { const u = i * L.SUSP.bumpEvery - (s.phase - L.SUSP.bumpLen / 2); const x = u * 0.75; if (Math.abs(x) < 0.72) P('cyl', 'suspension', x, 0.18, -0.12, 0.08 + 0.13, 0.3, L.SUSP.bumpH * k, '#f2b92c', Math.PI / 2); }
    for (let i = 0; i < 6; i++) { const x = ((((i * 0.25 - ex.susp.t * L.SUSP.speed * 0.75) % 1.5) + 1.5) % 1.5) - 0.75; P('box', 'suspension', x, 0.19, -0.3, 0.09, 0.02, 0.02, '#e6eaed'); }
  }
  function chassis(ex) {
    const s = ex.chassis, [al, ar] = L.ackermann(s.steer);
    [[-1.06, -1.4, al, 0], [1.06, -1.4, ar, 1], [-1.06, 1.4, 0, 2], [1.06, 1.4, 0, 3]].forEach(([x, z, a, i]) => {
      P('cyl', 'chassis', x, 0.42, z, 0.34, 0.24, 0.34, '#22252a', 0, -a, Math.PI / 2);
      const ox = Math.sign(x) * 0.135; P('cyl', 'chassis', x + ox * Math.cos(a), 0.42, z + ox * Math.sin(a), 0.19, 0.03, 0.19, '#d9dee2', 0, -a, Math.PI / 2);
      for (let k = 0; k < 2; k++) P('box', 'chassis', x + ox * 1.15 * Math.cos(a), 0.42, z + ox * 1.15 * Math.sin(a), 0.02, 0.36, 0.05, '#f2b92c', s.roll[i] + (k * Math.PI) / 2, -a, 0);
    });
    P('cyl', 'chassis', -0.3, 1.1, -0.14, 0.2, 0.03, 0.2, '#1b1e22', Math.PI / 2 - 0.6); P('box', 'chassis', -0.3, 1.11, -0.11, 0.36, 0.04, 0.04, '#e6eaed', 0, 0, -s.steer * 3);
    P('box', 'chassis', 0, 0.45, 0.35, 0.09, 0.09, 1.75, '#f3f4f2', 0, 0, (s.roll[0] * 3) % (Math.PI * 2));
  }
  return {
    update(ex, t) {
      for (const k in caps) n[k] = -1;
      engine(ex); gearbox(ex, t); suspension(ex); chassis(ex);
      for (const k in caps) { const im = mesh[k]; im.count = n[k] + 1; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    },
    dispose() { for (const k in mesh) { mesh[k].removeFromParent(); mesh[k].geometry.dispose(); mesh[k].dispose(); } },
  };
}

/* ===================== הרכבים ===================== */
const yieldNow = () => new Promise((r) => { if (typeof MessageChannel === 'undefined') { setTimeout(r, 0); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
function cars(R, parent, mat, glassMat) {
  let far = null, ranges = [], saved = null, theme = -1, hidden = -1, gen = 0;
  const nearCache = new Map(); // slot → קבוצה
  const nearRoot = new THREE.Group(); nearRoot.name = 'rooms-expo-near'; parent.add(nearRoot);
  const setFar = (slot, on) => {
    if (!far || !ranges[slot]) return; const [a, b] = ranges[slot], P = far.geometry.attributes.position;
    for (let i = a; i < b; i++) P.array[i * 3 + 1] = on ? saved[i] : -60;
    P.clearUpdateRanges(); P.addUpdateRange(a * 3, (b - a) * 3); P.needsUpdate = true;
  };
  /** רכב מלא (L0) עם דלתות וזגוגיות, בקבוצה משלו */
  function full(id, color) {
    const car = expoCar(id, color, { lod: 'near' }), grp = new THREE.Group(), doors = [];
    const add = (name, to, pivot) => {
      if (!car.parts[name] || !car.parts[name].g.length) return;
      const g = new RoomGeo(car.parts[name].g.length + 8); g.room('*'); car.emit(g, FLAT, name, {}, pivot);
      const geo = g.build().geo;
      if (name.startsWith('glass')) { if (!glassMat) { geo.dispose(); return; } const im = new THREE.InstancedMesh(geo, glassMat, 1); im.setMatrixAt(0, _M.identity()); im.renderOrder = 4; im.frustumCulled = false; to.add(im); } else to.add(new THREE.Mesh(geo, mat));
    };
    add('body', grp); add('glass', grp);
    if (car.hinge) for (const s of [-1, 1]) {
      const d = new THREE.Group(), piv = { x: s * car.hinge.x, z: car.hinge.z }; d.position.set(piv.x, 0, piv.z); grp.add(d);
      add(s < 0 ? 'doorL' : 'doorR', d, piv); add(s < 0 ? 'glassL' : 'glassR', d, piv); doors.push({ d, s, max: car.hinge.max });
    }
    grp.traverse((o) => { o.layers.mask = parent.layers.mask; o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; });
    return { grp, id, setDoor(k) { for (const q of doors) q.d.rotation.y = q.max * k * q.s; }, dispose() { grp.removeFromParent(); grp.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); } };
  }
  return {
    full,
    async build(t, pause = true) {
      const my = ++gen, show = D.showOf(t), g = new RoomGeo(80000), rg = []; g.room('*');
      for (const c of show.cars) {
        const s = slotT(c.slot), a = g.n;
        expoCar(c.id, c.color).emit(g, FLAT, 'body', { x: s.x, z: s.z, y: D.PAD.h, yaw: s.yaw }); rg.push([a, g.n]);
        if (pause) { await yieldNow(); if (my !== gen) return; }
      }
      const geo = g.build().geo;
      for (const n of nearCache.values()) n.dispose(); nearCache.clear(); hidden = -1;
      if (far) { far.geometry.dispose(); far.geometry = geo; } else { far = new THREE.Mesh(geo, mat); far.name = 'rooms-expo-cars'; far.layers.mask = parent.layers.mask; far.userData.shadow = false; far.userData.tcShadowSet = true; far.frustumCulled = false; parent.add(far); }
      const P = geo.attributes.position; saved = new Float32Array(P.count); for (let i = 0; i < P.count; i++) saved[i] = P.array[i * 3 + 1]; ranges = rg; theme = t;
    },
    /** רכב מפורט במקום הרחוק: slot 0..7 או ‎-1 */
    near(slot, door = 0) {
      if (slot !== hidden) {
        if (hidden >= 0) { setFar(hidden, true); const o = nearCache.get(hidden); if (o) o.grp.visible = false; }
        hidden = slot;
        if (slot >= 0) {
          let o = nearCache.get(slot);
          if (!o) { const c = D.showOf(theme).cars[slot], s = slotT(c.slot); o = full(c.id, c.color); o.grp.position.set(s.x, D.PAD.h, s.z); o.grp.rotation.y = -s.yaw; nearRoot.add(o.grp); nearCache.set(slot, o); if (nearCache.size > 3) { const k = [...nearCache.keys()].find((q) => q !== slot); nearCache.get(k).dispose(); nearCache.delete(k); } }
          o.grp.visible = true; setFar(slot, false);
        }
      }
      const o = hidden >= 0 && nearCache.get(hidden); if (o) o.setDoor(door);
    },
    state: () => ({ theme, near: hidden, tris: far ? far.geometry.index.count / 3 : 0 }),
    dispose() { gen++; for (const n of nearCache.values()) n.dispose(); nearCache.clear(); nearRoot.removeFromParent(); if (far) { far.removeFromParent(); far.geometry.dispose(); far = null; } },
  };
}

/* ===================== שלט התערוכה ועמודי המפרט (מתחלפים עם היום) ===================== */
function boards(R, parent) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 900; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.4 }); mat.fog = false; mat.name = 'rooms-signs'; expMat(mat, R.U); // אותה תוכנית שיידר כמו שלטי הערכה
  const Pn = [], Uv = [], Col = [], I = [], cells = [];
  const quad = (id, y, w, h, px, py, pw, ph, b) => {
    const q = item(id), p = placeOf(q, R.plan.roomOf.get('hall')), n = Pn.length / 3, rx = Math.cos(p.yaw), rz = Math.sin(p.yaw), out = p.d / 2 + 0.02, ox = p.x + Math.sin(p.yaw) * out, oz = p.z - Math.cos(p.yaw) * out;
    for (const [a, dy] of [[w / 2, 0], [-w / 2, 0], [-w / 2, h], [w / 2, h]]) { Pn.push(ox + rx * a, y + dy, oz + rz * a); Col.push(b, b, b); }
    const u0 = px / 1024, u1 = (px + pw) / 1024, v0 = 1 - (py + ph) / 900, v1 = 1 - py / 900; Uv.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); cells.push([px, py, pw, ph]);
  };
  { const q = item('theme_banner'); quad('theme_banner', q.y, q.w, q.h, 0, 0, 1024, 166, 1.35); }
  D.SLOTS.forEach((s, i) => quad('post_' + (i + 1), 0.46, 0.86, 1.4, (i % 5) * 200, 180 + Math.floor(i / 5) * 330, 192, 312, 1.1));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3)); geo.setIndex(I); geo.computeBoundingSphere();
  const me = new THREE.Mesh(geo, mat); me.name = 'rooms-expo-boards'; me.renderOrder = 1; me.layers.mask = parent.layers.mask; me.frustumCulled = false; me.userData.shadow = false; me.userData.tcShadowSet = true; parent.add(me);
  return {
    draw(theme) {
      cells.forEach(([x, y, w, h], i) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); if (i === 0) Art.themeSign(g, w, h, { theme }); else Art.specPost(g, w, h, { theme, slot: i - 1 }); g.restore(); });
      tex.needsUpdate = true;
    },
    dispose() { me.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}

/* ===================== מצב, תצוגות ופעולות ===================== */
const save = (R) => { R.mem.s = L.expoSave(R.ex); };
const vehicleCatalog = (R) => R.call('economy', 'vehicles') || [];
function myModel(R) {
  const vid = R.call('player', 'vehicle'), v = vid && R.call('vehicles', 'get', vid);
  if (v && v.type) return v.type;
  const own = (R.call('economy', 'ownedVehicles') || []).filter((o) => !o.boat && o.type); return own.length ? own[own.length - 1].type : 'pickup_old';
}
const SOUNDS = { turntable: 'clank', shift: 'clank', paper: 'click', coin: 'coin', eat: 'place' };
const VIEWS = {
  sounds: SOUNDS,
  leaflet: (R, e) => sheet(R, { w: 420, h: 580, title: D.BOOTHS[e.booth].name, draw: (g, w, h) => Art.leaflet(g, w, h, { i: e.booth }) }),
};
const run = (R, r) => { effects(R, 'expo', r.out, VIEWS); save(R); };
const host = (R) => { const line = L.hostLine(L.themeNow(R.ex), R.ex.host++); const P = R.people.get('host'); if (P && !R.ex.host_hidden) R.say(P, line, 5); else R.toast('המציג: ' + line, 'talk', 5200); };

// תפריט משלנו (ולא R.menu של הערכה): אם המסך נסגר בלי בחירה (משימה, שיחה) או שהשחקן הוזז, לא נשארים נעולים
let menuSeq = 0;
function menu(R, title, options) {
  const id = 'expo:' + ++menuSeq;
  R.menuQ = { id, title, options, at: { x: R.st.x, z: R.st.z } }; R.locked = true;
  R.call('ui', 'choice', id, title, options.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'auto' });
}
function onChoice(R, e) {
  const q = R.menuQ; if (!q || !e || e.id !== q.id) return;
  R.menuQ = null; R.locked = !!R.insp; const o = q.options[e.choice]; if (o) o.run();
}
function closeMenu(R) { if (!R.menuQ) return; R.call('ui', 'closeChoice', R.menuQ.id); R.menuQ = null; R.locked = !!R.insp; }

function stageMenu(R, page = 0) {
  const T = D.THEMES[L.themeNow(R.ex)], N = 5, list = T.cars.slice(page * N, page * N + N);
  menu(R, D.UI.stagePick, [
    ...list.map((c, i) => ({ label: (page * N + i === R.ex.stage.pick ? '✓ ' : '') + L.specOf(c.id).name, item: { name: L.specOf(c.id).name, verb: 'להעלות לבמה', art: { car: { type: c.id, color: c.color || c.c || '#c8281e' } } }, run: () => pickStage(R, page * N + i) })),
    { label: page ? 'חזרה לעמוד הראשון' : 'עוד רכבים…', run: () => stageMenu(R, page ? 0 : 1) },
  ]);
}
function pickStage(R, i) { const r = L.stageSelect(R.ex.stage, i, R.t()); R.ex.stage = r.s; effects(R, 'expo', r.out, VIEWS); save(R); if (r.out.length) { R.after(L.SWAP_T / 2 + 0.05, () => R.redraw('stage')); R.after(L.SWAP_T, () => host(R)); } }

function startInspect(R, slot) {
  const c = D.showOf(L.themeNow(R.ex)).cars[slot]; if (!c) return;
  R.insp = { slot, id: c.id, cam: L.camInit(c.id), promptT: 0, t0: R.t(), at: { x: R.st.x, z: R.st.z } };
  R.locked = true; R.call('player', 'setHidden', true); R.cars.near(slot, 0);
  const r = L.seeCar(R.ex, c.id); R.ex.seen = r.s.seen; effects(R, 'expo', r.out, VIEWS); save(R);
}
function endInspect(R) {
  if (!R.insp) return; closeMenu(R); R.insp = null; R.locked = false; if (R._sheet) R._sheet.close(true);
  R.call('player', 'setHidden', false); R.call('render', 'setCameraOverride', null); R.call('ui', 'prompt', null); R.nearT = 0;
}
function inspectMenu(R) {
  const I = R.insp; if (!I) return;
  const next = L.STATIONS[(L.STATIONS.indexOf(I.cam.station) + 1) % L.STATIONS.length];
  menu(R, L.specOf(I.id).name, [
    { label: 'לעבור אל: ' + D.UI.stations[next], run: () => { if (R.insp) R.insp.cam = L.camStation(R.insp.cam, next); } },
    ...(I.cam.dims.door ? [{ label: I.cam.doorWant ? D.UI.doorClose : D.UI.doorOpen, run: () => { if (R.insp) { R.insp.cam = L.camDoor(R.insp.cam); R.sfx(R.insp.cam.doorWant ? 'doorOpen' : 'doorClose', { volume: 0.6 }); } } }] : []),
    { label: D.UI.card, run: () => sheet(R, { w: 760, h: 500, title: D.UI.card, draw: (g, w, h) => Art.specSheet(g, w, h, { id: I.id, catalog: vehicleCatalog(R) }) }) },
    { label: D.UI.compare, run: () => sheet(R, { w: 760, h: 500, title: D.UI.compare, draw: (g, w, h) => Art.compareSheet(g, w, h, { id: I.id, mine: myModel(R), catalog: vehicleCatalog(R) }) }) },
    { label: 'לסיים', run: () => endInspect(R) },
  ]);
}
function engineSound(R) {
  const k = R.ex.engine.speed;
  if (R.hum) { R.call('audio', 'stop', R.hum); R.hum = null; }
  if (k) R.hum = R.call('audio', 'play', 'engine', { volume: [0, 0.14, 0.22, 0.34][k], loop: true });
  R.sfx(k ? 'clank' : 'airBrake', { volume: 0.5 });
}
const takeLeaflet = (R, i) => { const r = L.takeLeaflet(R.ex.leaflets, i); R.ex.leaflets = r.s; run(R, { out: r.out }); };

const RUN = {
  ticket: (R) => { R.ex.ticket = true; save(R); R.sfx('coin', { volume: 0.4 }); sheet(R, { w: 640, h: 290, title: D.HALL.ticketTitle, draw: (g, w, h) => Art.ticket(g, w, h, { theme: L.themeNow(R.ex), day: R.ex.day }) }); },
  hall_map: (R) => sheet(R, { w: 780, h: 640, title: D.HALL.mapTitle, draw: (g, w, h) => Art.hallMap(g, w, h) }),
  stage: (R) => stageMenu(R),
  host: (R) => host(R),
  engine_cut: (R) => { const r = L.engineCycle(R.ex.engine); R.ex.engine = r.s; run(R, { out: r.out }); engineSound(R); },
  gearbox: (R) => { const r = L.gearShift(R.ex.gear, null, R.t()); R.ex.gear = r.s; run(R, { out: r.out }); if (r.out.length) R.toast(D.TECH.gearbox.title + ' · ' + D.TECH.gearbox.names[r.s.gear === 'R' ? 0 : r.s.gear === 'N' ? 1 : +r.s.gear + 1], 'info', 2600); },
  suspension: (R) => { const r = L.suspCycle(R.ex.susp); R.ex.susp = r.s; run(R, { out: r.out }); R.sfx('clank', { volume: 0.5 }); },
  chassis: (R) => { const r = L.chassisCycle(R.ex.chassis); R.ex.chassis = r.s; run(R, { out: r.out }); R.sfx('click', { volume: 0.6 }); R.toast(D.TECH.chassis.lines[(r.s.k || 0) % 3], 'info', 5200); },
  cafe: (R) => menu(R, D.CAFE.name, L.CAFE_MENU.map((it, i) => ({ label: `${it.name} · ₪${it.price}`, run: () => { if (!R.pay(it.price, 'cafe')) return; const r = L.cafeBuy(i, Infinity); R.sfx(it.meal ? 'place' : 'coin'); effects(R, 'expo', r.out.filter((o) => o.type !== 'sound'), VIEWS); } }))),
  cafe_sit: (R) => { const q = item('chair_3a'), p = placeOf(q, R.plan.roomOf.get('hall')); R.sit({ x: p.x, z: p.z, yaw: p.yaw, sit: true }); R.toast(D.CAFE.lines[1], 'talk', 3600); },
};
for (let i = 0; i < 8; i++) RUN['car_' + (i + 1)] = (R) => startInspect(R, i);
for (let i = 0; i < 6; i++) RUN['booth_' + (i + 1)] = (R) => menu(R, 'דוכן ' + D.BOOTHS[i].name, [
  { label: D.UI.leaflet, run: () => takeLeaflet(R, i) },
  { label: 'לשמוע את איש המכירות', run: () => { const n = R.sellN || (R.sellN = {}); const line = L.sellerLine(i, n[i] = (n[i] ?? -1) + 1, R.api('missions')?.progress?.()); const P = R.people.get('seller_' + (i + 1)); if (P) R.say(P, line, 4.5); else R.toast(D.BOOTHS[i].seller + ': ' + line, 'talk', 4600); } },
]);

const ACTIONS = D.ACTIONS.map((a) => {
  const n = D.ANCHORS[a.anchor], p = pt(n.x, n.z);
  return {
    id: a.id, room: 'hall', at: [p.x, p.z], r: a.kind === 'inspect' || a.kind === 'leaflet' ? 1.6 : 1.4, text: a.label,
    sub: a.kind === 'inspect' ? (R) => (R.ex ? L.specOf(D.showOf(L.themeNow(R.ex)).cars[a.slot].id).name : '') : undefined,
    run: (R) => { RUN[a.id](R); },
  };
});

/* ===================== אנשים ===================== */
const DO = { host: 'point', mechanic: 'type', father: 'point', kid: 'point' };
const PEOPLE = D.PEOPLE.map((p, i) => {
  const [x, z, yaw] = at(p.at.x, p.at.z, p.at.face);
  return {
    id: p.id, role: p.look, v: i % 4, room: 'hall', at: [x, z, yaw], do: DO[p.id], name: p.name, extra: !!p.extra,
    lines: p.id.startsWith('seller_') ? (R) => [0, 1].map((n) => L.sellerLine(p.booth, n, R.api('missions')?.progress?.())) : L.personLines(p.id),
    ...(p.id === 'photographer' ? { roam: [[x, z, yaw], (() => { const q = at(-7.6, 30, '+x'); return q; })(), (() => { const q = at(-7.6, 17, '+x'); return q; })()], wait: [6, 10] } : {}),
  };
});

/* ===================== המבנה ===================== */
export default (place) => ({
  style: 'lobby', world: place.world,
  storeys: toStoreys(D, { style: STYLE, door: { entry: { kind: 'slide' } } }),
  furnish: furnisher(D.FURNITURE, DRAW, D.ROOMS, { after: { hall: after } }),
  actions: ACTIONS, people: PEOPLE, ambience: [{ id: 'crowd', volume: 0.07 }],
  async start(R) {
    R.menuQ = null; R.offChoice = R.ctx.on('ui:choice', (e) => onChoice(R, e));
    R.toWorld = (p) => ({ x: place.x + p.x, y: place.y + (p.y || 0), z: place.z + p.z });
    R.anchor = (id) => { const a = D.ANCHORS[id]; if (!a) return null; const p = pt(a.x, a.z, a.face), w = R.toWorld({ x: p.x, y: 0, z: p.z }); return { ...p, y: 0, storey: 0, room: 'hall', world: { x: w.x, y: w.y, z: w.z, heading: p.yaw } }; };
    const day = R.ctx.clock ? R.ctx.clock.day : 1;
    R.ex = L.expoDay(L.expoInit(R.mem.s), day); R.insp = null; R.hum = null; R.nearT = 0;
    const deck = R.props.turntable, parent = deck.parent, mat = deck.material;
    const glassMesh = parent.children.find((o) => o.isInstancedMesh && o.material && o.material.name === 'rooms-glass');
    R.cars = cars(R, parent, mat, glassMesh && glassMesh.material);
    await R.cars.build(L.themeNow(R.ex));
    R.boards = boards(R, parent); R.boards.draw(L.themeNow(R.ex));
    R.mech = machines(R, parent, mat); R.mech.update(R.ex, 0);
    // הרכב שעל הבמה — ילד של הבמה המסתובבת
    let stageCar = null, stageKey = '';
    R.stageCar = (theme, idx) => {
      const key = theme + ':' + idx; if (key === stageKey) return stageCar; stageKey = key;
      if (stageCar) stageCar.dispose();
      const c = D.THEMES[theme].cars[idx]; stageCar = R.cars.full(c.id, c.color); deck.add(stageCar.grp); return stageCar;
    };
    R.dropStage = () => { if (stageCar) stageCar.dispose(); stageCar = null; stageKey = ''; };
    { const c = R.stageCar(L.themeNow(R.ex), R.ex.stage.pick); c.grp.position.y = DECK; c.grp.scale.setScalar(flagScale(c)); }
    R.retheme = () => {
      endInspect(R); const t = L.themeNow(R.ex);
      R.cars.build(t).then(() => { if (R.boards) { R.boards.draw(t); R.redraw('stage'); } });
    };
    R.command = (id, v) => {
      if (id === 'inspect') { if (v === null || v === undefined) endInspect(R); else startInspect(R, v); return true; }
      if (id === 'stage') { pickStage(R, v); return true; }
      const was = L.themeNow(R.ex), r = L.expoCommand(R.ex, id, v, R.t()); Object.assign(R.ex, r.s); save(R);
      if (id === 'theme' && was !== L.themeNow(R.ex)) R.retheme();
      if (id === 'host_hidden') R.people.hide('host', !!v);
      return true;
    };
    save(R);
    // פתח רחב: מי שנכנס מהדלת נעמד כמה צעדים פנימה, כדי שהמצלמה שמאחוריו תהיה בתוך האולם ויראה את הבמה
    if (R.st.z > -3 && Math.abs(R.st.x) < 3) R.walker.place(R.st.x, -5.2, 0, 0);
    R.toast(D.THEMES[L.themeNow(R.ex)].title + ' — ' + D.THEMES[L.themeNow(R.ex)].sub, 'info', 4200);
  },
  step(R, dt) {
    const ex = R.ex; if (!ex) return; const t = R.t(), I = R.ctx.input;
    // יום חדש בזמן שאנחנו בפנים — תערוכה חדשה
    const day = R.ctx.clock ? R.ctx.clock.day : ex.day; if (day !== ex.day) { R.ex = L.expoDay(ex, day); save(R); R.retheme(); return; }
    ex.engine = L.engineStep(ex.engine, dt); ex.gear = L.gearStep(ex.gear, t, dt); ex.susp = L.suspStep(ex.susp, dt); ex.chassis = L.chassisStep(ex.chassis, dt);
    if (R.st.x < 6) R.mech.update(ex, t); // אזור הטכנולוגיה (‎+x בתוכנית = ‎-x בערכה)
    // הבמה
    const sp = L.stagePose(ex.stage, t), car = R.stageCar(L.themeNow(ex), sp.car ?? ex.stage.pick), k = Math.max(0.02, 1 - sp.drop);
    R.props.turntable.rotation.y = sp.angle; car.grp.scale.setScalar(k * flagScale(car)); car.grp.position.y = DECK;
    // מי שהוזז מהמקום (משימה, סצנה) — הדף והבחינה נסגרים, כדי שלא יישאר נעול
    if (R._sheet && !R.sheetAt) R.sheetAt = { x: R.st.x, z: R.st.z }; else if (!R._sheet) R.sheetAt = null;
    if (R.sheetAt && Math.hypot(R.st.x - R.sheetAt.x, R.st.z - R.sheetAt.z) > 1.5) { R._sheet.close(true); R.sheetAt = null; }
    if (R.insp && Math.hypot(R.st.x - R.insp.at.x, R.st.z - R.insp.at.z) > 1.5) endInspect(R);
    if (R.menuQ && Math.hypot(R.st.x - R.menuQ.at.x, R.st.z - R.menuQ.at.z) > 1.5) closeMenu(R);
    sheetStep(R, false);
    const In = R.insp;
    if (In) {
      R.locked = true;
      if (!R._sheet && !R.menuQ) {
        const yaw = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0), zoom = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0);
        In.cam = L.camStep(In.cam, { yaw, zoom }, dt);
        if (I.pressed('use')) { I.consume('use'); endInspect(R); return; }
        if (I.pressed('action') && t - In.t0 > 0.2) { I.consume('action'); inspectMenu(R); }
        if (t >= In.promptT) { In.promptT = t + 0.5; R.call('ui', 'prompt', { keys: ['F'], text: L.specOf(In.id).name + ' · ' + D.UI.stations[In.cam.station], sub: '← → להקיף · ↑ ↓ לקרב · F אפשרויות · E לסיום' }); }
      } else In.cam = L.camStep(In.cam, {}, dt);
      R.cars.near(In.slot, L.camPose(In.cam).door);
    } else if ((R.nearT -= dt) <= 0) {
      R.nearT = 0.25;
      let best = -1, bd = 7.5; for (const s of D.SLOTS) { const p = slotT(s), d = Math.hypot(R.st.x - p.x, R.st.z - p.z); if (d < bd) { bd = d; best = s.i; } }
      R.cars.near(best, 0);
    }
  },
  frame(R) {
    const In = R.insp; if (!In) return;
    const s = slotT(D.SLOTS[In.slot]), p = L.camPose(In.cam), [ex, ez] = local(s, p.eye[0], p.eye[2]), [lx, lz] = local(s, p.look[0], p.look[2]);
    const e = R.toWorld({ x: ex, y: p.eye[1] + D.PAD.h, z: ez }), l = R.toWorld({ x: lx, y: p.look[1] + D.PAD.h, z: lz });
    R.U.uCamL.value.set(ex, p.eye[1] + D.PAD.h, ez);
    R.call('render', 'setCameraOverride', { x: e.x, y: e.y, z: e.z, lx: l.x, ly: l.y, lz: l.z, fov: 50 });
  },
  stop(R) {
    if (!R.ex) return; endInspect(R); closeMenu(R); if (R.offChoice) R.offChoice(); if (R.hum) R.call('audio', 'stop', R.hum); if (R._sheet) R._sheet.close(true); save(R);
    if (R.dropStage) R.dropStage();
    for (const k of ['cars', 'boards', 'mech']) if (R[k]) { R[k].dispose(); R[k] = null; }
  },
});

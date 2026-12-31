// העירייה מבפנים (מכונה 63) — על ערכת החדרים. התוכנית: cityhall_data.js, המצבים: cityhall_logic.js, הציורים: cityhall_art.js.
// קומה 0: האולם הגבוה, דלפקי השירות ודגם העיר. קומה 1 (4.2): היציע, אולם המועצה, לשכת ראש העיר והמזכירות.
// למשימות: rooms().onEnter('cityhall', (R) => { R.command('signing', 'ready'); R.anchor('council_table') … }). האירועים: rooms:action, ‏deed_placed.
import { m } from './civic_mat.js';
import { RoomGeo } from './kit_geo.js';
import * as D from './cityhall_data.js';
import * as L from './cityhall_logic.js';
import * as T from './cityhall_text.js';
import * as Art from './cityhall_art.js';
import { toStoreys, furnisher, pt, M, art, flatArt, sheet, sheetStep } from './civic_build.js';
import BRANDS from '../../../../quarry/brands/data/city_1.js';

const UP = D.UP, PAL = D.PAL, PI = Math.PI, part = BRANDS['cityhall/logo'];
// הגוונים מכוונים לאור של int-21: שיש שבור ולא לבן, עץ בינוני, זהב עדין
const WHITE = m('marble', '#cfc8b8', { gloss: 0.4 }), CREAM = m('marble', '#bcab8b', { gloss: 0.35 }), DKM = m('marble', '#6f604d', { gloss: 0.45 }), GOLD = m('metal', '#b8913f', { gloss: 0.85, glow: 0.07 }), GOLDD = m('metal', '#8f6c28', { gloss: 0.75 });
const WOOD = m('veneer', '#7d5030', { gloss: 0.28 }), WOODD = m('veneer', '#5c3820', { gloss: 0.25 }), WOODL = m('veneer', '#99683c', { gloss: 0.3 });
const WINE = m('carpet', '#631320'), WINEF = m('fabric', '#681522'), BLUE = m('carpet', '#213d60'), GREEN = m('leather', '#2a503a'), PAPER = M.paper, LAMP = m('flat', '#ffecc0', { glow: 0.85 }), STONE = m('plaster', '#bfac87'), PLAST = m('plaster', '#d9d4c8');
const BOOKS = m('books', '#ffffff'), CRYSTAL = m('flat', '#d6e6f0', { gloss: 1, glow: 0.5 });
const item = (id) => D.ITEMS.find((i) => i.id === id);
const flagOf = (R, id) => { try { return !!R.api('missions').flag(id); } catch { return false; } };
const flags = (R) => { const o = {}; if (R) for (const f of Object.values(T.FLAGS)) o[f] = flagOf(R, f); return o; };
const activeId = (R) => { try { return R.api('missions').active()?.id || null; } catch { return null; } };
// ציור קנבס מעומעם: המסכים החיים של הערכה בהירים, ונייר בהיר נשרף בלי זה
const dim = (g, w, h, k) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(30,18,6,${k})`; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); };
/** מסך חי על קיר: p — מקום (x,z,yaw), y תחתית */
const live = (K, p, id, y, w, h, out, draw, o = {}) => { const f = K.pt(p, 0, -out); return K.screen({ id, x: f.x, z: f.z, y, w, h, yaw: p.yaw, px: o.px || 512, fps: o.fps || 0.5, draw: (g, W, H, t, R) => { if (!R || !R.city) return; draw(g, W, H, R, t); dim(g, W, H, o.dim ?? 0.26); } }); };

/* ================= אדריכלות ================= */
function baluster(g, x, y, z, h = 0.8) {
  g.box(x, y, z, 0.13, 0.05, 0.13, CREAM, { noTop: true });
  g.cyl(x, y + 0.05, z, 0.035, 0.075, h * 0.32, WHITE, 6, { noTop: true }); g.cyl(x, y + 0.05 + h * 0.32, z, 0.075, 0.03, h * 0.38, WHITE, 6, { noTop: true }); g.cyl(x, y + 0.05 + h * 0.7, z, 0.03, 0.05, h * 0.3 - 0.05, WHITE, 6, { noTop: true });
}
/** מעקה ישר לאורך x */
function railing(g, x0, x1, y, z) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.34));
  for (let i = 0; i <= n; i++) baluster(g, x0 + ((x1 - x0) * i) / n, y, z);
  g.box((x0 + x1) / 2, y + 0.8, z, x1 - x0 + 0.1, 0.06, 0.2, CREAM, { bottom: true }); g.box((x0 + x1) / 2, y + 0.86, z, x1 - x0 + 0.1, 0.1, 0.16, WOODD, { bev: 0.035 });
  for (const x of [x0, x1]) { g.box(x, y, z, 0.26, 1.02, 0.26, CREAM, { bev: 0.03 }); g.ball(x, y + 1.12, z, 0.1, 0.1, 0.1, GOLD, 10, 7); }
}
/** עמוד קלאסי: בסיס, גזע, טבעות זהב וכותרת */
function columnG(g, h) {
  g.box(0, 0, 0, 0.92, 0.24, 0.92, DKM, { bev: 0.04 }); g.cyl(0, 0.24, 0, 0.44, 0.42, 0.14, CREAM, 18); g.cyl(0, 0.38, 0, 0.4, 0.4, 0.05, GOLD, 18);
  g.cyl(0, 0.43, 0, 0.35, 0.31, h - 1.05, WHITE, 18, { noTop: true });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; g.rod([Math.cos(a) * 0.352, 0.55, Math.sin(a) * 0.352], [Math.cos(a) * 0.314, h - 0.75, Math.sin(a) * 0.314], 0.016, CREAM, 4); }
  g.cyl(0, h - 0.62, 0, 0.33, 0.34, 0.07, GOLD, 18); g.cyl(0, h - 0.55, 0, 0.32, 0.47, 0.34, CREAM, 18, { noTop: true });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; g.ball(Math.cos(a) * 0.4, h - 0.3, Math.sin(a) * 0.4, 0.07, 0.11, 0.07, GOLD, 7, 5); }
  g.box(0, h - 0.21, 0, 0.98, 0.09, 0.98, GOLDD, { bottom: true, noTop: true }); g.box(0, h - 0.12, 0, 1.06, 0.12, 1.06, WHITE, { bottom: true });
}
/** פס כרכוב לאורך קיר: מ-a ל-b (צירי x,z), הנורמל (nx,nz) אל החדר */
function band(g, x0, z0, x1, z1, nx, nz, y, h, depth, mt) {
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  if (len < 0.05) return;
  g.box((x0 + x1) / 2 + nx * depth / 2, y, (z0 + z1) / 2 + nz * depth / 2, along ? len : depth, h, along ? depth : len, mt, { bottom: true });
}
function cornice(g, x0, z0, x1, z1, y) {
  for (const [a, b, c, d, nx, nz] of [[x0, z0, x1, z0, 0, 1], [x0, z1, x1, z1, 0, -1], [x0, z0, x0, z1, 1, 0], [x1, z0, x1, z1, -1, 0]]) {
    band(g, a, b, c, d, nx, nz, y - 0.46, 0.12, 0.1, CREAM); band(g, a, b, c, d, nx, nz, y - 0.34, 0.05, 0.14, GOLD); band(g, a, b, c, d, nx, nz, y - 0.29, 0.29, 0.26, WHITE);
  }
}
/** קורות תקרה (קסטות) עם פסי זהב */
function coffers(g, x0, z0, x1, z1, y, nx, nz, mt = WHITE) {
  for (let i = 1; i < nx; i++) { const x = x0 + ((x1 - x0) * i) / nx; g.box(x, y - 0.26, (z0 + z1) / 2, 0.34, 0.26, z1 - z0 - 0.5, mt, { bottom: true, noTop: true }); g.box(x, y - 0.285, (z0 + z1) / 2, 0.1, 0.025, z1 - z0 - 0.5, GOLDD, { bottom: true, noTop: true }); }
  for (let j = 1; j < nz; j++) { const z = z0 + ((z1 - z0) * j) / nz; g.box((x0 + x1) / 2, y - 0.25, z, x1 - x0 - 0.5, 0.25, 0.34, mt, { bottom: true, noTop: true }); g.box((x0 + x1) / 2, y - 0.275, z, x1 - x0 - 0.5, 0.025, 0.1, GOLDD, { bottom: true, noTop: true }); }
}
function pilaster(g, x, z, nx, nz, y0, y1) {
  const along = nz !== 0, w = 0.62, d = 0.16, bx = (s) => x + nx * s / 2, bz = (s) => z + nz * s / 2;
  const b = (y, h, W, DD, mt, o) => g.box(bx(DD), y, bz(DD), along ? W : DD, h, along ? DD : W, mt, o);
  b(y0, 0.3, w + 0.14, d + 0.06, DKM, { bev: 0.02 }); b(y0 + 0.3, y1 - y0 - 0.62, w, d, WHITE, { noTop: true }); b(y0 + 0.5, y1 - y0 - 1.1, w - 0.3, d + 0.025, CREAM, { noTop: true });
  b(y1 - 0.32, 0.08, w + 0.06, d + 0.04, GOLD, { bottom: true }); b(y1 - 0.24, 0.24, w + 0.16, d + 0.08, CREAM, { bottom: true });
}
/** נברשת: נתלית מ-y=0 (המקומי) כלפי מטה */
function chandelierG(g, drop, R, lite = false) { // lite — הקטנות (מועצה, לשכה): חצי מהנרות, בגלל תקציב המשולשים
  g.cyl(0, -0.08, 0, 0.3, 0.2, 0.08, GOLD, 16, { bottom: true }); g.rod([0, -0.05, 0], [0, -drop, 0], 0.03, GOLDD, 6);
  for (let i = 1; i < drop / 0.3 - 1; i++) g.ball(0, -i * 0.3, 0, 0.06, 0.1, 0.06, GOLD, 8, 5);
  const tiers = lite ? [[R, -drop - 0.5, 8], [R * 0.6, -drop + 0.1, 5]] : [[R, -drop - 0.5, 16], [R * 0.66, -drop + 0.1, 10], [R * 0.36, -drop + 0.62, 6]];
  for (const [r, y, n] of tiers) {
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * PI * 2, b = ((i + 1) / (n * 2)) * PI * 2; g.rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.04, GOLD, 5); }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, a2 = a + PI / n;
      g.cyl(x, y + 0.02, z, 0.09, 0.05, 0.04, GOLD, 6, { bottom: true }); g.cyl(x, y + 0.06, z, 0.022, 0.022, 0.17, M.white, 4); g.ball(x, y + 0.29, z, 0.045, 0.085, 0.045, LAMP, 5, 4);
      g.rod([x, y, z], [x, y - 0.14, z], 0.006, CRYSTAL, 4); g.ball(x, y - 0.2, z, 0.035, 0.07, 0.035, CRYSTAL, 4, 3);
      const dx = Math.cos(a2) * r, dz = Math.sin(a2) * r; g.ball(dx, y - 0.13 - (i % 2) * 0.03, dz, 0.028, 0.05, 0.028, CRYSTAL, 4, 3);
      if (i % 2 === 0) g.rod([0, y + 0.45, 0], [x, y, z], 0.014, GOLD, 4);
    }
  }
  g.ball(0, -drop - 0.5, 0, 0.22, 0.26, 0.22, GOLD, 14, 9); g.ball(0, -drop - 0.86, 0, 0.1, 0.16, 0.1, CRYSTAL, 10, 7); g.ball(0, -drop + 0.6, 0, 0.16, 0.2, 0.16, GOLD, 10, 7);
}
function sconce(g, x, y, z, nx, nz) { g.box(x + nx * 0.02, y - 0.18, z + nz * 0.02, nz ? 0.16 : 0.04, 0.36, nz ? 0.04 : 0.16, GOLD, { bottom: true }); g.rod([x + nx * 0.03, y, z + nz * 0.03], [x + nx * 0.2, y + 0.02, z + nz * 0.2], 0.018, GOLD, 5); g.cyl(x + nx * 0.2, y + 0.02, z + nz * 0.2, 0.05, 0.12, 0.17, LAMP, 10, { bottom: true }); }
/** מסגרת זהב ובתוכה ציור */
function painting(K, p, y, w, h, draw, key) { K.put(p, 0, 0, 0, (g) => { g.box(0, y - 0.12, 0.0, w + 0.24, h + 0.24, 0.08, GOLD, { bottom: true, bev: 0.025 }); g.box(0, y - 0.04, -0.035, w + 0.08, h + 0.08, 0.03, WOODD, { bottom: true }); }); art(K, p, y, w, h, draw, { out: 0.056, key, px: 384 }); }

/* הנוף המצויר לתמונות הגדולות: המפרץ והמגדלור */
function bayPicture(g, w, h, sunset) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, sunset ? '#5a6fa8' : '#6fb1dd'); sky.addColorStop(1, sunset ? '#f4b76a' : '#f6ecd0'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f7690'; g.fillRect(0, h * 0.58, w, h); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = h * 0.006; for (let i = 0; i < 26; i++) { const y = h * (0.61 + i * 0.015), x = (i * 131) % w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.07, y); g.stroke(); }
  g.fillStyle = '#6f8f5a'; g.beginPath(); g.moveTo(w * 0.55, h * 0.6); g.quadraticCurveTo(w * 0.78, h * 0.4, w, h * 0.55); g.lineTo(w, h * 0.62); g.fill();
  g.fillStyle = '#f4efe2'; g.fillRect(w * 0.76, h * 0.27, w * 0.035, h * 0.24); g.fillStyle = '#b8322a'; g.fillRect(w * 0.752, h * 0.22, w * 0.051, h * 0.06); g.fillStyle = '#ffd766'; g.fillRect(w * 0.766, h * 0.235, w * 0.023, h * 0.03);
  g.fillStyle = '#7b4a2a'; g.beginPath(); g.moveTo(w * 0.18, h * 0.66); g.lineTo(w * 0.44, h * 0.66); g.lineTo(w * 0.4, h * 0.74); g.lineTo(w * 0.22, h * 0.74); g.fill(); g.fillStyle = '#fbf6e8'; for (const [x, t] of [[0.25, 0.3], [0.34, 0.24]]) { g.beginPath(); g.moveTo(w * x, h * t); g.quadraticCurveTo(w * (x + 0.12), h * (t + 0.18), w * x, h * 0.63); g.fill(); g.fillRect(w * x - w * 0.004, h * t, w * 0.008, h * (0.66 - t)); }
  g.fillStyle = '#d9c48c'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.82); g.quadraticCurveTo(w * 0.3, h * 0.88, w * 0.55, h); g.fill();
}
const emblemRound = (g, w, h) => { g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); g.clip(); Art.emblem(g, w, h, { round: true, part }); g.restore(); };
const emblemFlat = (g, w, h) => Art.emblem(g, w, h, { part });

/* האולם: רצפת השיש, המדרגות, הקירות והתקרה */
function hallArch(K) {
  const g = K.G, S = D.STAIR; g.at(0, 0, 0, 0);
  // שיבוצי שיש ברצפה
  for (const s of [-1, 1]) { g.flat(s * 11.3 - 0.25, -21.6, s * 11.3 + 0.25, -0.6, 0.004, DKM, true); g.flat(s * 10.8 - 0.05, -21.1, s * 10.8 + 0.05, -1.1, 0.006, GOLD, true); g.flat(s * 4.6 - 0.14, -19.4, s * 4.6 + 0.14, -3, 0.005, DKM, true); }
  g.flat(-11.55, -0.95, 11.55, -0.55, 0.0045, DKM, true); g.flat(-11.55, -21.65, 11.55, -21.25, 0.0045, DKM, true);
  for (const x of [-8, 8]) for (const z of [-4.6, -10.2, -15.8]) { g.at(x, z, PI / 4); g.flat(-1.05, -1.05, 1.05, 1.05, 0.005, DKM, true); g.flat(-0.82, -0.82, 0.82, 0.82, 0.007, GOLD, true); g.flat(-0.72, -0.72, 0.72, 0.72, 0.009, CREAM, true); g.flat(-0.34, -0.34, 0.34, 0.34, 0.011, DKM, true); g.at(0, 0, 0, 0); }
  // סביב הסמל: טבעות וקרניים
  g.cyl(0, 0, -5.2, 3.25, 3.25, 0.008, DKM, 48); g.cyl(0, 0, -5.2, 2.98, 2.98, 0.01, GOLD, 48); g.cyl(0, 0, -5.2, 2.9, 2.9, 0.012, WHITE, 48);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, r0 = 2.6, r1 = i % 2 ? 3.6 : 4.1, c = Math.cos(a), s = Math.sin(a); if (Math.abs(c * r1) > 4.1) continue; g.quad([c * r0 - s * 0.16, 0.013, -5.2 + s * r0 + c * 0.16], [c * r1, 0.013, -5.2 + s * r1], [c * r0 + s * 0.16, 0.013, -5.2 + s * r0 - c * 0.16], [c * 2.3, 0.013, -5.2 + s * 2.3], [0, 1, 0], i % 2 ? GOLD : DKM, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  flatArt(K, 0, -5.2, 0.018, 5.3, 5.3, 0, emblemRound, { key: 'emblem_floor', px: 512 });
  // שטיח כחול מהכניסה אל הסמל, ומהסמל אל המדרגות
  for (const [z0, z1] of [[-2.2, -0.35], [-8.85, -8.2]]) { g.flat(-1.45, z0, 1.45, z1, 0.014, BLUE, true); for (const s of [-1, 1]) g.flat(s * 1.28 - 0.04, z0, s * 1.28 + 0.04, z1, 0.016, GOLD, true); }

  // ---- גרם המדרגות ----
  const n = S.steps, rise = UP / n, run = 8 / n;
  for (let i = 0; i < n; i++) {
    const top = i * rise + rise / 2, z1 = -9 - i * run, z = z1 - run / 2;
    g.box(0, 0, z, 5, top - 0.05, run, CREAM, { noTop: true, ao: 0.95 });
    g.box(0, top - 0.05, z + 0.02, 5.04, 0.05, run + 0.05, WHITE, { bottom: true });
    g.flat(-1.55, z - run / 2, 1.55, z + run / 2 + 0.045, top + 0.004, WINE, true);
    g.quad([-1.55, top - rise, z1 + 0.012], [1.55, top - rise, z1 + 0.012], [1.55, top - 0.05, z1 + 0.012], [-1.55, top - 0.05, z1 + 0.012], [0, 0, 1], WINE, [[0, 0], [3.1, 0], [3.1, 0.15], [0, 0.15]], 0.85);
    g.quad([-1.55, top - 0.052, z1 + 0.047], [1.55, top - 0.052, z1 + 0.047], [1.55, top + 0.002, z1 + 0.047], [-1.55, top + 0.002, z1 + 0.047], [0, 0, 1], WINE, [[0, 0], [3.1, 0], [3.1, 0.05], [0, 0.05]], 0.95);
    for (const s of [-1, 1]) g.flat(s * 1.42 - 0.045, z - run / 2, s * 1.42 + 0.045, z + run / 2 + 0.047, top + 0.006, GOLD, true);
    g.rod([-1.66, top - rise + 0.02, z1 + 0.03], [1.66, top - rise + 0.02, z1 + 0.03], 0.016, GOLD, 5);
  }
  // דפנות משופעות, עמודוני מעקה ומאחז יד
  const Y = (z) => L.stairY(-z), zA = -8.95, zB = -17;
  for (const s of [-1, 1]) {
    const x0 = s * 2.5, x1 = s * 2.76, a = [zA, 0.36], b = [zB, UP + 0.2];
    for (const [x, nx] of [[x0, -s], [x1, s]]) { const q = [[x, 0, a[0]], [x, 0, b[0]], [x, b[1], b[0]], [x, a[1], a[0]]], P = nx > 0 ? q : [q[1], q[0], q[3], q[2]]; g.quad(P[0], P[1], P[2], P[3], [nx, 0, 0], STONE, P.map((p) => [p[2], p[1]])); }
    const c = s > 0 ? [[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]] : [[x1, a[1], a[0]], [x0, a[1], a[0]], [x0, b[1], b[0]], [x1, b[1], b[0]]];
    g.quad(c[0], c[1], c[2], c[3], [0, 0.89, 0.46], WHITE, [[0, 0], [0.26, 0], [0.26, 9], [0, 9]]);
    g.quad(s > 0 ? [x0, 0, zA] : [x1, 0, zA], s > 0 ? [x1, 0, zA] : [x0, 0, zA], s > 0 ? [x1, a[1], zA] : [x0, a[1], zA], s > 0 ? [x0, a[1], zA] : [x1, a[1], zA], [0, 0, 1], WHITE, [[0, 0], [0.26, 0], [0.26, 0.36], [0, 0.36]]);
    const xm = s * 2.63;
    g.rod([x1 + s * 0.012, 0.24, zA], [x1 + s * 0.012, UP + 0.05, zB], 0.03, GOLD, 5);
    for (let z = zA - 0.45; z > zB + 0.2; z -= 0.36) baluster(g, xm, 0.36 + (UP - 0.16) * ((zA - z) / (zA - zB)) - 0.03, z, 0.72);
    g.rod([xm, a[1] + 0.8, zA], [xm, b[1] + 0.8, zB], 0.07, WOODD, 8); g.rod([xm, a[1] + 0.74, zA], [xm, b[1] + 0.74, zB], 0.04, GOLD, 6);
    // עמוד פתיחה עם פנס
    g.box(s * 2.68, 0, -8.72, 0.56, 0.2, 0.56, DKM, { bev: 0.03 }); g.box(s * 2.68, 0.2, -8.72, 0.44, 1.12, 0.44, WHITE, { bev: 0.02 }); g.box(s * 2.68, 0.4, -8.49, 0.28, 0.7, 0.02, CREAM); g.box(s * 2.68, 1.32, -8.72, 0.54, 0.1, 0.54, CREAM, { bev: 0.03, bottom: true });
    g.cyl(s * 2.68, 1.42, -8.72, 0.12, 0.07, 0.12, GOLD, 12); g.rod([s * 2.68, 1.5, -8.72], [s * 2.68, 1.8, -8.72], 0.025, GOLD, 6); g.cyl(s * 2.68, 1.8, -8.72, 0.05, 0.11, 0.06, GOLD, 10); g.ball(s * 2.68, 2.03, -8.72, 0.19, 0.2, 0.19, LAMP, 14, 10); g.ball(s * 2.68, 2.26, -8.72, 0.05, 0.07, 0.05, GOLD, 8, 6);
    K.solid(s * 2.68, -8.72, 0.56, 0.56, 0, 1.4);
  }
  K.solid(0, -16.95, 5.5, 0.1, 0, 1, { noShadow: true });
  // גב גרם המדרגות (נראה מאחורי היציע): בסיס אבן, פילסטרים, כרכוב ותמונה במסגרת זהב
  g.box(0, 0, -17.06, 5.5, 1.2, 0.1, STONE, { bev: 0.02 }); g.box(0, 1.2, -17.08, 5.5, 0.09, 0.14, GOLDD, { bottom: true });
  for (const x of [-2.62, -1.7, 1.7, 2.62]) pilaster(g, x, -17.0, 0, -1, 0, UP - 0.34);
  painting(K, { x: 0, z: -17.02, yaw: 0 }, 1.55, 2.6, 1.7, (c, w, h) => bayPicture(c, w, h, true), 'bay1');
  g.at(0, 0, 0, 0);

  // ---- רצפת היציע (התקרה של אחורי האולם) והקיר האחורי שמתחתיה ----
  g.box(0, UP - 0.34, -19.6, 24.3, 0.32, 5.2, PLAST, { bottom: true, noTop: true, ao: 0.95 });
  for (const s of [-1, 1]) { g.box(s * 7.48, UP - 0.44, -17.02, 9.44, 0.44, 0.12, WHITE, { bottom: true }); g.box(s * 7.48, UP - 0.34, -16.95, 9.44, 0.06, 0.06, GOLD, { bottom: true }); g.box(s * 7.48, UP - 0.16, -16.95, 9.44, 0.04, 0.05, GOLD, { bottom: true }); }
  for (let x = -10.5; x <= 10.5; x += 3.5) g.box(x, UP - 0.46, -19.6, 0.24, 0.13, 5, WHITE, { bottom: true, noTop: true });
  g.quad([-12.12, 0, -22.12], [12.12, 0, -22.12], [12.12, UP - 0.34, -22.12], [-12.12, UP - 0.34, -22.12], [0, 0, 1], PLAST, [[0, 0], [24, 0], [24, 3.8], [0, 3.8]], [0.85, 0.85, 1, 1]);
  g.box(0, 0, -22.06, 24.2, 1.2, 0.12, STONE, { bev: 0.02 }); g.box(0, 1.2, -22.04, 24.2, 0.09, 0.16, GOLD, { bottom: true });
  K.solid(0, -22.14, 24.4, 0.14, 0, 3, { noShadow: true });
  for (const [x, sun] of [[-7.6, false], [7.6, true]]) painting(K, { x, z: -22.02, yaw: PI }, 1.55, 3.4, 1.85, (c, w, h) => bayPicture(c, w, h, sun), 'bay' + (sun ? 1 : 0));
  g.at(0, 0, 0, 0); for (const x of [-10.6, -4.6, 4.6, 10.6]) sconce(g, x, 2.4, -22.1, 0, 1);

  // ---- קירות: אומנות, כרכובים, פילסטרים ----
  for (const s of [-1, 1]) {
    const X = s * 12.12, nx = -s;
    for (const z of [-0.45, -5.6, -10.4, -14.3, -17.3]) pilaster(g, X, z, nx, 0, 0, 9.14);
    for (const [a, b] of [[-0.1, -6.25], [-9.75, -22.1]]) { band(g, X, a, X, b, nx, 0, UP - 0.28, 0.24, 0.2, WHITE); band(g, X, a, X, b, nx, 0, UP - 0.04, 0.05, 0.23, GOLD); }
    band(g, X, -6.25, X, -9.75, nx, 0, UP - 0.28, 0.24, 0.2, WHITE);
    // מסגרת אבן לקשת אל האגף, עם אבן ראשה
    for (const z of [-6.14, -9.86]) g.box(X + nx * 0.1, 0, z, 0.2, 3.3, 0.34, CREAM, { bev: 0.02 });
    g.box(X + nx * 0.11, 3.22, -8, 0.22, 0.14, 4.06, CREAM, { bottom: true }); g.box(X + nx * 0.14, 3.14, -8, 0.28, 0.36, 0.42, GOLD, { bottom: true, bev: 0.05 });
    for (const z of [-2.8, -12.4, -15.8]) sconce(g, X, 2.5, z, nx, 0);
  }
  for (const s of [-1, 1]) for (const x of [1.9, 6.5, 11.5]) pilaster(g, s * x, -0.08, 0, -1, 0, x < 2 ? 4.1 : 9.14);
  for (const s of [-1, 1]) band(g, s * 1.5, -0.1, s * 4.9, -0.1, 0, -1, UP - 0.28, 0.24, 0.16, WHITE);
  g.box(0, 3.62, -0.18, 3.3, 0.16, 0.2, CREAM, { bottom: true }); for (const s of [-1, 1]) g.box(s * 1.45, 0, -0.16, 0.26, 3.62, 0.16, CREAM, { noTop: true });
  cornice(g, -12.12, -22.12, 12.12, -0.08, 9.6);
  coffers(g, -12.1, -22.1, 12.1, -0.1, 9.6, 5, 6);
  // רוזטה מעל הנברשת
  g.cyl(0, 9.3, -8.2, 1.5, 1.5, 0.05, GOLD, 32, { bottom: true, noTop: true }); g.cyl(0, 9.28, -8.2, 1.32, 1.32, 0.05, WHITE, 32, { bottom: true, noTop: true }); g.cyl(0, 9.24, -8.2, 0.55, 0.55, 0.06, GOLD, 24, { bottom: true, noTop: true });
  // דגלים תלויים מעל הקשתות
  for (const s of [-1, 1]) { const p = { x: s * 12.02, z: -8, yaw: s > 0 ? -PI / 2 : PI / 2 }; K.put(p, 0, 0, 0, (q) => { q.rod([-0.8, 8.05, -0.08], [0.8, 8.05, -0.08], 0.03, GOLD, 8); for (const e of [-0.8, 0.8]) q.ball(e, 8.05, -0.08, 0.06, 0.06, 0.06, GOLD, 8, 6); q.box(0, 5.0, -0.04, 1.24, 3.05, 0.04, WINEF, { bottom: true }); }); art(K, p, 5.05, 1.14, 2.95, Art.flag, { out: 0.07, key: 'flag', px: 140 }); }
  K.prop('mop', { x: 8.6, z: -11.6, yaw: 0 }, (q) => { q.rod([0.14, 1.05, -0.16], [0.02, 0.06, -0.75], 0.018, WOODL, 6); q.box(0.02, 0, -0.8, 0.42, 0.07, 0.18, m('fabric', '#d8d2c4'), { bev: 0.025 }); for (let i = 0; i < 7; i++) q.rod([-0.17 + i * 0.065, 0.05, -0.76], [-0.19 + i * 0.07, 0.012, -0.64], 0.014, m('fabric', '#bdb6a4'), 4); });
  // דלת המועצה הסגורה כפי שרואים אותה מלמטה (הערכה לא מציבה כנפי דלתות של קומה אחרת)
  K.prop('doorShade', { x: 0, z: -22.14, yaw: 0 }, (q) => { for (const s of [-1, 1]) { q.box(s * 0.65, 0, 0, 1.27, 3.38, 0.06, WOOD); for (const [y, h] of [[0.25, 1.2], [1.7, 1.45]]) q.box(s * 0.65, y, 0.04, 0.9, h, 0.03, WOODL, { bev: 0.012 }); q.ball(s * 0.14, 1.5, 0.08, 0.06, 0.06, 0.04, GOLD, 8, 6); } }, { y: UP });
  // מהיציע לא מציירים את האגפים: בתוך הקשתות נראה קיר של חדר מואר ולא חור שחור
  for (const [id, s, wall] of [['shadeS', -1, '#a8997a'], ['shadeM', 1, '#8f9a89']]) K.prop(id, { x: s * 12.2, z: -8, yaw: 0 }, (q) => { q.box(0, 0, 0, 0.02, 3.2, 3.4, m('plaster', wall)); q.box(-s * 0.02, 0, 0, 0.02, 1.1, 3.4, WOOD); q.box(-s * 0.035, 1.1, 0, 0.02, 0.06, 3.4, GOLDD); });
  K.prop('chandelier', { x: 0, z: -8.2, yaw: 0 }, (q) => chandelierG(q, 4.15, 1.65), { y: 9.3 });
}

/* דלפקי השירות ודגם העיר: כרכוב, עמודים שטוחים ותקרה */
function wingTrim(K, x0, x1, z0, z1, h, n) { const g = K.G; g.at(0, 0, 0, 0); cornice(g, x0 + 0.08, z0 + 0.08, x1 - 0.08, z1 - 0.08, h); coffers(g, x0, z0, x1, z1, h, n, 3); }
const BEFORE = {
  hall: hallArch,
  services(K) {
    const g = K.G; wingTrim(K, -29, -12.2, -16, 0, 4.2, 4);
    g.flat(-28.4, -11.9, -13.6, -2.6, 0.006, BLUE, true); for (const z of [-11.9, -2.66]) g.flat(-28.4, z, -13.6, z + 0.06, 0.008, GOLD, true);
    // שורת הדלפקים: קיר עץ מאחור ושמשות ביניהם
    for (const x of [-27.6, -24.2, -17.4, -14]) { g.box(x, 0, -15.84, 0.36, 3.6, 0.16, WOODD, { bev: 0.02 }); g.box(x, 3.6, -15.82, 0.5, 0.12, 0.22, GOLD, { bottom: true }); }
    K.prop('marker', { x: -17.4, z: -12.8, yaw: 0 }, (q) => { const c = m('flat', '#3dff86', { glow: 1 }); q.cyl(0, 0, 0, 0.001, 0.14, 0.2, c, 4, { bottom: false }); }, { y: 2.1 });
    for (const x of [-22.5, -19.1, -25.9, -15.7]) { K.shelf({ x, z: -15.66, yaw: PI }, { w: 2.6, h: 1.9, d: 0.34, kind: x % 2 ? 'files' : 'books', color: '#7d5030' }); }
    g.at(0, 0, 0, 0); for (const x of [-27.6, -24.2, -20.8, -17.4, -14]) g.box(x, 1.15, -12.6, 0.06, 0.95, 0.5, m('flat', '#cfe6ee', { gloss: 1, glow: 0.15 }), { bev: 0.01 });
    K.plant([-13, -15.2, 0], { s: 1.3 }); K.picture(K.wall('w', 6, 0), { w: 2.2, h: 1.2, y: 1.6, kind: 'city' }); K.picture(K.wall('w', 11, 0), { w: 2.2, h: 1.2, y: 1.6, kind: 'sea' });
  },
  mini(K) {
    const g = K.G; wingTrim(K, 12.2, 29, -16, 0, 4.2, 4);
    // שטיח עגול מתחת לדגם ותאורה מעליו
    g.at(0, 0, 0, 0); g.cyl(21, 0, -8.3, 5.1, 5.1, 0.008, GOLD, 40); g.cyl(21, 0, -8.3, 4.95, 4.95, 0.012, m('carpet', '#264b37'), 40);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2, b = ((i + 1) / 40) * PI * 2; g.rod([21 + Math.cos(a) * 3.4, 3.75, -8.3 + Math.sin(a) * 3.4], [21 + Math.cos(b) * 3.4, 3.75, -8.3 + Math.sin(b) * 3.4], 0.04, GOLDD, 5); if (i % 4 === 0) g.ball(21 + Math.cos(a) * 3.4, 3.66, -8.3 + Math.sin(a) * 3.4, 0.11, 0.12, 0.11, LAMP, 10, 7); g.rod([21 + Math.cos(a) * 3.4, 3.69, -8.3 + Math.sin(a) * 3.4], [21 + Math.cos(b) * 3.4, 3.69, -8.3 + Math.sin(b) * 3.4], 0.025, LAMP, 4); }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; g.rod([21 + Math.cos(a) * 3.4, 3.75, -8.3 + Math.sin(a) * 3.4], [21 + Math.cos(a) * 3.4, 4.2, -8.3 + Math.sin(a) * 3.4], 0.012, GOLDD, 4); }
  },
  gallery(K) {
    const g = K.G; g.at(0, 0, 0, 0);
    for (const s of [-1, 1]) { railing(g, s > 0 ? 2.88 : -12.0, s > 0 ? 12.0 : -2.88, 0, -17.14); K.solid(s * 7.45, -17.1, 9.5, 0.14, 0, 1.05, { noShadow: true }); }
    for (const s of [-1, 1]) K.solid(s * 12.2, -19.6, 0.16, 5.2, 0, 3, { noShadow: true });
    g.at(0, 0, 0, 0);
    for (const x of [-10.9, -5.4, 5.4, 10.9]) pilaster(g, x, -22.12, 0, 1, 0, 4.9);
    for (const x of [-1.85, 1.85]) pilaster(g, x, -22.12, 0, 1, 0, 3.4);
    g.box(0, 3.4, -21.98, 4.4, 0.14, 0.3, CREAM, { bottom: true });
    g.flat(-1.3, -22.1, 1.3, -17, 0.008, WINE, true); for (const s of [-1, 1]) g.flat(s * 1.15 - 0.035, -22.1, s * 1.15 + 0.035, -17, 0.01, GOLD, true);
    for (const x of [-8.2, 8.2]) painting(K, { x, z: -22.04, yaw: PI }, 1.35, 2.6, 1.55, (c, w, h) => bayPicture(c, w, h, x > 0), 'bayg' + (x > 0 ? 1 : 0));
    for (const s of [-1, 1]) K.plant([s * 11.4, -21.5, 0], { s: 1.3 });
  },
  council(K) {
    const g = K.G; g.at(0, 0, 0, 0);
    cornice(g, -14.12, -38.92, 14.12, -22.28, 6); coffers(g, -14.1, -38.9, 14.1, -22.3, 6, 5, 4, PLAST);
    for (const s of [-1, 1]) for (const z of [-23, -27.2, -31.6, -38.3]) pilaster(g, s * 14.12, z, -s, 0, 0, 5.5);
    for (const x of [-13.4, -8.6, -3, 3, 8.6, 13.4]) pilaster(g, x, -38.92, 0, 1, 0, 5.5);
    // פאנלים מעץ לאורך הקירות
    for (const s of [-1, 1]) for (let z = -24.4; z > -37.5; z -= 1.7) g.box(s * 14.06, 0.18, z, 0.06, 0.95, 1.4, WOODL, { bev: 0.02 });
    // הבימה: שתי מדרגות נמוכות
    g.flat(-5.6, -38.9, 5.6, -36.0, 0.02, m('carpet', '#5c101c'), true); for (const [x0, z0, x1, z1] of [[-5.6, -36.04, 5.6, -35.96], [-5.64, -38.9, -5.56, -36], [5.56, -38.9, 5.64, -36]]) g.flat(x0, z0, x1, z1, 0.022, GOLD, true);
    // וילונות משני צדי הסמל
    for (const x of [-2.5, 2.5]) { for (let i = 0; i < 6; i++) g.cyl(x + (i - 2.5) * 0.17, 0.05, -38.8, 0.11, 0.09, 4.9, WINEF, 8, { noTop: true }); g.box(x, 4.9, -38.78, 1.15, 0.24, 0.26, GOLD, { bev: 0.04, bottom: true }); g.cyl(x, 1.7, -38.72, 0.56, 0.56, 0.06, GOLD, 14); }
    for (const x of [-6.5, 6.5]) for (const z of [-27.5, -34]) { g.at(x, z, 0, 6); chandelierG(g, 0.6, 0.62, true); g.at(0, 0, 0, 0); }
    for (const s of [-1, 1]) for (const z of [-25, -29.4]) sconce(g, s * 14.12, 2.6, z, -s, 0);
  },
  office(K) {
    const g = K.G; g.at(0, 0, 0, 0); cornice(g, -28.92, -38.92, -14.28, -22.48, 4);
    for (let z = -23.4; z > -38.6; z -= 1.9) { g.box(-14.3, 0.2, z, 0.06, 0.85, 1.5, WOODL, { bev: 0.02 }); }
    g.at(0, -31.6, 0, 4); chandelierG(g, 0.35, 0.62, true); g.at(0, 0, 0, 0);
    g.at(-21.4, -30, 0, 4); chandelierG(g, 0.3, 0.55, true); g.at(0, 0, 0, 0);
    K.picture({ x: -14.34, z: -26, yaw: -PI / 2 }, { w: 2.0, h: 1.2, y: 1.6, kind: 'hills' }); K.picture({ x: -14.34, z: -36, yaw: -PI / 2 }, { w: 2.0, h: 1.2, y: 1.6, kind: 'sea' });
    painting(K, { x: -18.6, z: -22.44, yaw: 0 }, 1.45, 2.8, 1.5, (c, w, h) => bayPicture(c, w, h, true), 'bay1'); painting(K, { x: -23.4, z: -22.44, yaw: 0 }, 1.45, 2.2, 1.5, (c, w, h) => bayPicture(c, w, h, false), 'bay0');
    K.plant([-15, -38.2, 0], { s: 1.4 }); K.plant([-28.2, -23.3, 0], { s: 1.4 });
  },
  secretariat(K) {
    const g = K.G; g.at(0, 0, 0, 0); cornice(g, 14.28, -38.92, 28.92, -22.48, 4);
    g.flat(16.5, -37, 26.5, -24, 0.006, m('carpet', '#335656'), true);
    K.shelf({ x: 25.6, z: -38.6, yaw: PI }, { w: 2.8, h: 2.6, kind: 'files' }); K.shelf({ x: 16.9, z: -38.6, yaw: PI }, { w: 3, h: 2.6, kind: 'books', color: '#7d5030' });
    K.picture(K.wall('n', 2, 0), { w: 1.4, h: 0.9, y: 2.75, kind: 'tree' }); K.clock(K.wall('s', 7, 0), { y: 2.6 });
    K.plant([28.2, -23.4, 0], { s: 1.2 }); K.bin([22.4, -23.4, 0]);
    g.at(0, 0, 0, 0); for (const [x, z] of [[24.4, -32.4], [25.2, -30.2]]) { g.box(x, 0, z, 0.7, 0.45, 0.5, m('flat', '#b98a58'), { bev: 0.02 }); g.box(x, 0.45, z, 0.72, 0.08, 0.52, m('flat', '#a87a48'), { bev: 0.01 }); }
  },
};

/* ================= הרהיטים לפי סוג ================= */
const legs = (g, w, d, h, t, mt) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - t), 0, z * (d / 2 - t), t, h, t, mt, { noTop: true }); };
const panels = (g, w, h, d, n, y, mt) => { for (let i = 0; i < n; i++) g.box(-w / 2 + (w * (i + 0.5)) / n, y, -d / 2 - 0.008, w / n - 0.16, h, 0.025, mt, { bev: 0.008 }); };
function flagPole(K, p, h) {
  K.put(p, 0.4, 0.4, h, (g) => {
    g.cyl(0, 0, 0, 0.24, 0.2, 0.07, DKM, 16); g.cyl(0, 0.07, 0, 0.16, 0.06, 0.1, GOLD, 14); g.cyl(0, 0.17, 0, 0.024, 0.024, h - 0.17, GOLD, 8); g.ball(0, h + 0.05, 0, 0.07, 0.1, 0.07, GOLD, 10, 7);
    g.rod([-0.34, h - 0.06, -0.04], [0.34, h - 0.06, -0.04], 0.018, GOLD, 6); g.box(0, h - 1.62, -0.045, 0.6, 1.55, 0.02, WINEF, { bottom: true });
    for (let i = 0; i < 7; i++) g.box(-0.26 + i * 0.087, h - 1.7, -0.045, 0.035, 0.08, 0.014, GOLD, { bottom: true });
  });
  art(K, p, h - 1.6, 0.56, 1.5, Art.flag, { out: 0.062, key: 'flag', px: 140 });
}
const SIGN_ID = (q) => q.art?.[1]?.id;
const DRAW = {
  medallion() {}, chandelier() {}, window() {},
  column(K, p) { K.put(p, 0.72, 0.72, p.h, (g) => columnG(g, p.h)); },
  reception_desk(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0.02, p.w - 0.1, 0.12, p.d - 0.08, DKM); g.box(0, 0.12, 0, p.w, p.h - 0.2, p.d, WOOD, { bev: 0.015 }); panels(g, p.w, p.h - 0.42, p.d, 4, 0.23, WOODL); g.box(0, p.h - 0.14, 0, p.w + 0.02, 0.035, p.d + 0.02, GOLD);
      g.box(0, p.h - 0.08, -0.02, p.w + 0.16, 0.08, p.d + 0.14, WHITE, { bev: 0.025, bottom: true });
      g.box(0.5, p.h, 0.1, 0.34, 0.05, 0.26, PAPER); g.box(-0.7, p.h, 0.05, 0.05, 0.2, 0.05, GOLD); g.box(-0.62, p.h + 0.2, 0.05, 0.22, 0.14, 0.02, M.dark);
    });
    art(K, p, 0.46, 1.3, 0.34, (g, w, h) => Art.sign(g, w, h, { id: 'info' }), { out: p.d / 2 + 0.03, key: 'sign_info' });
  },
  bell(K, p) { K.put(p, 0, 0, 0, (g) => { g.cyl(0, p.y, 0, 0.065, 0.065, 0.015, WOODD, 12); g.ball(0, p.y + 0.02, 0, 0.055, 0.05, 0.055, GOLD, 12, 8); g.cyl(0, p.y + 0.065, 0, 0.008, 0.008, 0.025, M.chrome, 6); }); },
  lectern(K, p, q) {
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0, p.w * 0.85, 0.08, p.d, WOODD, { bev: 0.02 }); g.box(0, 0.08, 0.02, p.w * 0.52, p.h - 0.16, p.d * 0.52, WOOD, { bev: 0.015 }); g.box(0, p.h - 0.08, 0, p.w, 0.08, p.d, WOODL, { bev: 0.02, bottom: true }); g.box(0, p.h - 0.11, 0, p.w + 0.02, 0.03, p.d + 0.02, GOLD); if (q.id === 'podium') { g.rod([0.22, p.h, 0.12], [0.18, p.h + 0.3, -0.04], 0.012, M.dark, 5); g.ball(0.18, p.h + 0.32, -0.05, 0.035, 0.035, 0.045, M.black, 8, 6); g.cyl(-0.25, p.h, 0.05, 0.04, 0.045, 0.13, CRYSTAL, 8); } });
    if (q.id === 'podium') art(K, p, 0.42, 0.36, 0.3, emblemFlat, { out: p.d * 0.27 + 0.012, key: 'emblem_small', px: 192 });
  },
  open_book(K, p) {
    K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { g.box(0, p.y, 0, p.w, 0.012, p.d, m('leather', '#6e2430')); for (const s of [-1, 1]) g.box(s * p.w * 0.245, p.y + 0.012, 0, p.w * 0.47, 0.024, p.d * 0.94, PAPER, { bev: 0.008 }); g.rod([p.w * 0.55, p.y + 0.01, -0.1], [p.w * 0.55, p.y + 0.01, 0.12], 0.008, GOLD, 5); });
    K.screen({ id: 'guest', flat: true, x: p.x, z: p.z, y: p.y + 0.04, w: p.w * 0.93, h: p.d * 0.9, yaw: p.yaw + PI, px: 360, fps: 0.5, draw: (g, w, h, t, R) => { if (!R || !R.city) return; Art.guestBook(g, w, h, { entries: L.guestEntries(R.city.st) }); dim(g, w, h, 0.3); } });
  },
  flag: (K, p) => flagPole(K, p, p.h),
  plant: (K, p) => K.plant(p, { s: p.h / 1.3, pot: '#c9a460', n: 20 }),
  bench(K, p) { K.put(p, p.w, p.d, p.h, (g) => { for (const s of [-1, 0, 1]) { g.box(s * (p.w / 2 - 0.18), 0, 0, 0.09, p.h - 0.08, p.d - 0.1, WOODD, { bev: 0.02 }); } g.box(0, p.h - 0.08, 0, p.w, 0.06, p.d, WOOD, { bev: 0.015, bottom: true }); g.box(0, p.h - 0.02, 0, p.w - 0.08, 0.08, p.d - 0.06, WINEF, { bev: 0.035 }); g.box(0, p.h - 0.1, -p.d / 2 - 0.004, p.w - 0.1, 0.025, 0.01, GOLD); }); },
  mop_bucket(K, p) { K.put(p, 0.4, 0.4, 0.4, (g) => { g.cyl(0, 0.04, 0, 0.19, 0.23, 0.36, m('flat', '#d8a528', { gloss: 0.5 }), 14, { top: m('flat', '#7fb4cc', { gloss: 1 }) }); for (const x of [-0.14, 0.14]) g.cyl(x, 0, 0, 0.04, 0.04, 0.05, M.dark, 8); g.rod([-0.22, 0.4, 0], [0, 0.58, 0], 0.012, M.steel, 5); g.rod([0, 0.58, 0], [0.22, 0.4, 0], 0.012, M.steel, 5); g.box(0.62, 0, 0.1, 0.24, 0.34, 0.02, m('flat', '#f2c200'), { bev: 0.01 }); g.box(0.62, 0, -0.08, 0.24, 0.34, 0.02, m('flat', '#f2c200'), { bev: 0.01 }); }); },
  sign(K, p, q) {
    const id = SIGN_ID(q), svc = q.id.startsWith('counter_sign_'), welcome = q.art?.[0] === 'welcome';
    const draw = svc ? (g, w, h) => Art.counterSign(g, w, h, { id }) : welcome ? Art.welcome : (g, w, h) => Art.sign(g, w, h, { id });
    const key = (svc ? 'counter_' : 'sign_') + (id || 'welcome');
    if (q.hang) { K.put(p, 0, 0, 0, (g) => { g.box(0, p.y - 0.04, 0, p.w + 0.08, p.h + 0.08, 0.07, GOLDD, { bottom: true, bev: 0.012 }); for (const s of [-0.8, 0.8]) g.rod([s, p.y + p.h, 0], [s, 4.2, 0], 0.009, M.dark, 4); }); for (const yaw of [p.yaw, p.yaw + PI]) art(K, { x: p.x, z: p.z, yaw }, p.y, p.w, p.h, draw, { out: 0.04, key, px: 384 }); return; }
    K.put(p, 0, 0, 0, (g) => g.box(0, p.y - 0.05, 0.0, p.w + 0.1, p.h + 0.1, 0.05, GOLD, { bottom: true, bev: 0.015 }));
    art(K, p, p.y, p.w, p.h, draw, { out: 0.033, key, px: welcome ? 640 : 384 });
  },
  wall_clock(K, p) {
    const cy = p.y + p.h / 2; K.put(p, 0, 0, 0, (g) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, b = ((i + 1) / 24) * PI * 2; g.rod([Math.cos(a) * 0.52, cy + Math.sin(a) * 0.52, -0.04], [Math.cos(b) * 0.52, cy + Math.sin(b) * 0.52, -0.04], 0.055, GOLD, 6); } });
    live(K, p, 'clock', cy - 0.5, 1.0, 1.0, 0.04, (g, w, h, R) => { const tod = R.tod(); g.clearRect(0, 0, w, h); g.fillStyle = '#fbf6e6'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, 7); g.fill(); g.fillStyle = '#2b1a0c'; g.strokeStyle = '#2b1a0c'; g.font = `800 ${w * 0.11}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i * PI / 6; g.fillText(String(i), w / 2 + Math.sin(a) * w * 0.37, h / 2 - Math.cos(a) * h * 0.37); } const hand = (a, l, lw) => { g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * w * l, h / 2 - Math.cos(a) * h * l); g.stroke(); }; hand((tod % 12) * PI / 6, 0.22, w * 0.035); hand((tod % 1) * PI * 2, 0.31, w * 0.022); }, { px: 256, fps: 0.5 });
    const s = K.S.screens[K.S.screens.length - 1]; s.round = true;
  },
  counter(K, p, q) {
    const n = Number(q.id.slice(-1));
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0.03, p.w - 0.14, 0.1, p.d - 0.1, M.dark); g.box(0, 0.1, 0, p.w - 0.04, p.h - 0.16, p.d - 0.06, WOOD); panels(g, p.w - 0.04, p.h - 0.42, p.d - 0.06, 4, 0.22, WOODL); g.box(0, p.h - 0.17, -p.d / 2 + 0.01, p.w - 0.04, 0.035, 0.03, GOLD, { bottom: true });
      g.box(0, p.h - 0.06, -0.04, p.w, 0.06, p.d + 0.12, WHITE, { bev: 0.02, bottom: true });
      // מחשב, טפסים, חותמת ומגש
      g.box(-0.6, p.h, 0.12, 0.2, 0.02, 0.14, M.dark); g.box(-0.6, p.h + 0.02, 0.15, 0.04, 0.14, 0.03, M.dark); g.box(-0.6, p.h + 0.12, 0.13, 0.5, 0.32, 0.035, M.dark, { bev: 0.01, back: m('screen', '#ffffff', { glow: 0.8 }) });
      g.box(0.35, p.h, 0.08, 0.3, 0.06 + (n % 3) * 0.03, 0.24, PAPER, { bev: 0.004 }); g.cyl(0.75, p.h, 0.02, 0.05, 0.055, 0.04, WOODD, 10); g.cyl(0.75, p.h + 0.04, 0.02, 0.022, 0.028, 0.1, WOODD, 8); g.box(1.15, p.h, 0, 0.36, 0.05, 0.28, m('flat', ['#3b6fa0', '#3f7a4c', '#8a3a6a', '#b07a20'][n - 1]), { bev: 0.01 }); g.box(1.15, p.h + 0.05, 0, 0.3, 0.02, 0.22, PAPER);
      // מחיצות זכוכית נמוכות בין הדלפקים
      g.box(p.w / 2 - 0.03, p.h, 0, 0.04, 0.46, 0.5, m('flat', '#d5ecf4', { gloss: 1, glow: 0.2 }), { bev: 0.012 });
    });
  },
  partition(K, p) { K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0, p.w, p.h - 0.1, p.d, WOOD, { bev: 0.02 }); panels(g, p.w, p.h - 0.5, p.d, 2, 0.2, WOODL); g.box(0, p.h - 0.1, 0, p.w + 0.08, 0.1, p.d + 0.08, WHITE, { bev: 0.03, bottom: true }); }); },
  filing(K, p, q) { K.shelf(p, { w: p.w, h: p.h, d: p.d, kind: 'files', color: q.room === 'secretariat' ? '#8fa39a' : '#b9a37c' }); K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { g.box(0, p.h, 0, p.w + 0.05, 0.05, p.d + 0.04, WOODD, { bev: 0.012 }); for (let i = 0; i < Math.floor(p.w / 1.3); i++) { const x = -p.w / 2 + 0.6 + i * 1.3; g.box(x, p.h + 0.05, 0, 0.45, 0.16, 0.3, m('flat', ['#c9a24a', '#8fa39a', '#a8584a'][i % 3]), { bev: 0.012 }); g.box(x, p.h + 0.21, 0, 0.4, 0.05, 0.28, PAPER); } }); },
  ticket_machine(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { g.cyl(0, 0, 0, 0.24, 0.24, 0.05, GOLD, 18); g.box(0, 0.05, 0, 0.16, 0.8, 0.16, M.steel, { bev: 0.02 }); g.box(0, 0.85, 0, p.w, p.h - 0.85, 0.4, m('flat', '#a3281c', { gloss: 0.5 }), { bev: 0.04, bottom: true }); g.box(0, 0.98, -0.205, 0.3, 0.06, 0.02, M.black); g.box(0.03, 0.9, -0.22, 0.14, 0.09, 0.008, PAPER, { bottom: true }); g.cyl(0, p.h, 0, 0.09, 0.09, 0.06, m('flat', '#ffb020', { glow: 0.8 }), 14); });
    art(K, p, 1.1, 0.5, 0.26, (g, w, h) => Art.sign(g, w, h, { id: 'ticket' }), { out: 0.212, key: 'sign_ticket', px: 192 });
  },
  screen(K, p, q) {
    K.put(p, 0, 0, 0, (g) => g.box(0, p.y - 0.07, 0.01, p.w + 0.14, p.h + 0.14, 0.07, q.id === 'vote_board' ? GOLDD : M.black, { bottom: true, bev: 0.02 }));
    if (q.id === 'queue_board') live(K, p, 'queue', p.y, p.w, p.h, 0.035, (g, w, h, R) => Art.queueBoard(g, w, h, { view: L.queueView(R.city.st, R.t()) }), { px: 768, fps: 2, dim: 0.12 });
    else live(K, p, 'vote', p.y, p.w, p.h, 0.04, (g, w, h, R) => Art.voteBoard(g, w, h, { rows: L.boardRows(R.city.st) }), { px: 512 });
  },
  chair_row(K, p, q) {
    const audience = q.room === 'council', n = Math.round(p.w / 0.62), sw = p.w / n, c = audience ? WINEF : m('leather', '#2c5a78');
    K.put(p, p.w, 0.56, 0.5, (g) => {
      for (let i = 0; i < n; i++) { const x = -p.w / 2 + sw * (i + 0.5); g.box(x, 0.4, -0.02, sw - 0.09, 0.09, 0.46, c, { bev: 0.035, bottom: true }); g.box(x, 0.55, 0.22, sw - 0.09, 0.4, 0.07, c, { bev: 0.03, bottom: true }); g.box(x, 0.94, 0.23, sw - 0.12, 0.05, 0.06, audience ? WOODD : M.chrome, { bev: 0.02 }); }
      for (let i = 0; i <= n; i++) { const x = -p.w / 2 + sw * i; g.box(x, 0, 0.02, 0.05, 0.62, 0.4, audience ? WOODD : M.iron, { bev: 0.012 }); g.box(x, 0.62, 0, 0.08, 0.035, 0.42, audience ? WOODL : M.chrome, { bottom: true, bev: 0.01 }); }
    });
  },
  forms_stand(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { legs(g, p.w, p.d, p.h - 0.08, 0.07, WOODD); g.box(0, 0.35, 0, p.w - 0.1, 0.03, p.d - 0.1, WOOD, { bottom: true }); g.box(0, p.h - 0.08, 0, p.w, 0.08, p.d, WOODL, { bev: 0.02, bottom: true }); for (let i = 0; i < 3; i++) { const x = -0.5 + i * 0.5; g.box(x, p.h, 0.2, 0.38, 0.22, 0.12, m('flat', ['#3b6fa0', '#b8453a', '#4f8a63'][i]), { bev: 0.01 }); g.box(x, p.h + 0.08, 0.17, 0.3, 0.24, 0.02, PAPER, { bottom: true }); } g.box(-0.2, p.h, -0.2, 0.26, 0.008, 0.34, PAPER); g.rod([0.1, p.h + 0.02, -0.25], [0.28, p.h + 0.02, -0.15], 0.01, M.dark, 5); });
    art(K, p, 0.5, 0.9, 0.32, (g, w, h) => Art.sign(g, w, h, { id: 'forms' }), { out: p.d / 2 + 0.01, key: 'sign_forms', px: 256 });
  },
  water_cooler: (K, p) => K.cooler(p),
  city_model(K, p) {
    // שולחן עגול גדול עם מעקה זהב; הדגם עצמו הוא חפץ מסתובב (נבנה ברקע אחרי הכניסה)
    K.put(p, 0, 0, 0, (g) => {
      g.cyl(0, 0, 0, 3.0, 3.0, 0.16, DKM, 32, { noTop: true }); g.cyl(0, 0.16, 0, 2.6, 2.9, 0.56, WOOD, 32, { noTop: true });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + 0.1; g.rod([Math.cos(a) * 2.93, 0.18, Math.sin(a) * 2.93], [Math.cos(a) * 2.66, 0.72, Math.sin(a) * 2.66], 0.045, WOODD, 5); }
      g.cyl(0, 0.72, 0, 3.0, 3.95, 0.1, WOODD, 40, { noTop: true, bottom: true }); g.cyl(0, 0.82, 0, 3.95, 3.95, 0.09, WOODL, 40, { noTop: true }); g.cyl(0, 0.9, 0, 3.97, 3.97, 0.02, GOLD, 40);
      for (let i = 0; i < 32; i++) { const a = (i / 32) * PI * 2, b = ((i + 1) / 32) * PI * 2, x = Math.cos(a) * 4.02, z = Math.sin(a) * 4.02; if (i % 2 === 0) { g.cyl(x, 0, z, 0.08, 0.07, 0.03, GOLD, 8); g.cyl(x, 0.03, z, 0.025, 0.025, 1.02, GOLD, 6); g.ball(x, 1.08, z, 0.045, 0.045, 0.045, GOLD, 6, 5); } g.rod([x, 1.02, z], [Math.cos(b) * 4.02, 1.02, Math.sin(b) * 4.02], 0.022, GOLD, 5); }
    });
    for (const a of [0, PI / 4, PI / 2, -PI / 4]) K.solid(p.x, p.z, 8.0, 3.3, a, 1, { noShadow: true });
    K.shadow(p.x, p.z, 6, 6, 0, 0.5); K.shadow(p.x, p.z, 6, 6, PI / 4, 0.3);
    K.prop('cityModel', { x: p.x, z: p.z, yaw: 0 }, (g) => g.box(0, -0.02, 0, 0.1, 0.01, 0.1, M.dark), { y: MODEL_Y });
    K.prop('pin', { x: p.x, z: p.z, yaw: 0 }, (g) => { const Y = m('flat', '#ffd21f', { glow: 1 }); g.cyl(0, 0, 0, 0.012, 0.012, 0.55, Y, 6); g.ball(0, 0.66, 0, 0.13, 0.13, 0.13, m('flat', '#ff4a2a', { glow: 0.9 }), 12, 9); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, b = ((i + 1) / 20) * PI * 2; g.rod([Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22], [Math.cos(b) * 0.22, 0.04, Math.sin(b) * 0.22], 0.022, Y, 4); } }, { y: MODEL_Y });
  },
  panel(K, p, q) {
    const id = q.id.replace('history_', '');
    K.put(p, 0, 0, 0, (g) => { g.box(0, p.y - 0.09, 0.0, p.w + 0.18, p.h + 0.18, 0.06, WOODD, { bottom: true, bev: 0.02 }); g.box(0, p.y - 0.025, -0.02, p.w + 0.05, p.h + 0.05, 0.03, GOLD, { bottom: true }); g.rod([-0.35, p.y + p.h + 0.3, -0.12], [0.35, p.y + p.h + 0.3, -0.12], 0.035, LAMP, 6); for (const s of [-0.3, 0.3]) g.rod([s, p.y + p.h + 0.09, -0.02], [s, p.y + p.h + 0.3, -0.12], 0.012, GOLDD, 4); });
    live(K, p, 'history_' + id, p.y, p.w, p.h, 0.038, (g, w, h, R) => Art.history(g, w, h, { id, flags: flags(R) }), { px: 448, fps: 0.2, dim: 0.3 });
  },
  rug(K, p, q) { const g = K.G; g.at(0, 0, 0, 0); const c = m('carpet', q.id === 'office_rug' ? '#65211b' : '#631320'); if (q.id === 'dais') return; g.flat(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2, 0.012, c, true); for (const [i, t] of [[0.12, 0.07], [0.3, 0.025]]) { g.flat(p.x - p.w / 2 + i, p.z - p.d / 2 + i, p.x - p.w / 2 + i + t, p.z + p.d / 2 - i, 0.015, GOLD, true); g.flat(p.x + p.w / 2 - i - t, p.z - p.d / 2 + i, p.x + p.w / 2 - i, p.z + p.d / 2 - i, 0.015, GOLD, true); g.flat(p.x - p.w / 2 + i + t, p.z - p.d / 2 + i, p.x + p.w / 2 - i - t, p.z - p.d / 2 + i + t, 0.015, GOLD, true); g.flat(p.x - p.w / 2 + i + t, p.z + p.d / 2 - i - t, p.x + p.w / 2 - i - t, p.z + p.d / 2 - i, 0.015, GOLD, true); } if (q.id === 'office_rug') { g.cyl(p.x, 0, p.z, 1.5, 1.5, 0.016, GOLDD, 28); g.cyl(p.x, 0, p.z, 1.38, 1.38, 0.018, m('carpet', '#213d60'), 28); } },
  chair(K, p) { K.put(p, 0.55, 0.55, 1.1, (g) => { legs(g, 0.5, 0.48, 0.42, 0.055, WOODD); g.box(0, 0.4, 0, 0.52, 0.07, 0.5, WOOD, { bev: 0.015, bottom: true }); g.box(0, 0.45, -0.01, 0.44, 0.045, 0.42, GREEN, { bev: 0.018 }); g.box(0, 0.47, 0.24, 0.5, 0.68, 0.06, WOODD, { bev: 0.025, bottom: true }); g.box(0, 0.6, 0.205, 0.36, 0.44, 0.03, GREEN, { bev: 0.015, bottom: true }); for (const s of [-0.22, 0.22]) g.ball(s, 1.17, 0.24, 0.035, 0.035, 0.035, GOLD, 8, 6); }); },
  council_desk(K, p, q) {
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, -0.04, p.w - 0.06, p.h - 0.07, p.d - 0.16, WOOD, { bev: 0.012 }); panels(g, p.w - 0.06, p.h - 0.34, p.d - 0.08, q.id === 'desk_m6' ? 3 : 2, 0.16, WOODL); g.box(0, p.h - 0.07, 0, p.w, 0.07, p.d, WOODD, { bev: 0.022, bottom: true }); g.box(0, p.h - 0.15, -p.d / 2 + 0.05, p.w - 0.06, 0.028, 0.03, GOLD, { bottom: true });
      g.box(0.1, p.h, 0.1, 0.24, 0.006, 0.32, PAPER); g.box(-0.22, p.h, 0.12, 0.2, 0.025, 0.26, m('leather', '#5a2430')); g.cyl(-p.w / 2 + 0.2, p.h, 0.08, 0.04, 0.035, 0.12, CRYSTAL, 8); g.rod([0.3, p.h + 0.012, 0], [0.38, p.h + 0.012, 0.16], 0.008, GOLD, 5); g.rod([p.w * 0.3, p.h, -0.1], [p.w * 0.3, p.h + 0.2, -0.02], 0.009, M.dark, 4); g.ball(p.w * 0.3, p.h + 0.22, -0.01, 0.028, 0.028, 0.035, M.black, 7, 5); g.box(-0.08, p.h, -p.d / 2 + 0.12, 0.3, 0.09, 0.03, GOLDD, { bev: 0.008 }); });
  },
  signing_table(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { for (const s of [-1, 1]) { g.box(s * (p.w / 2 - 0.25), 0, 0, 0.3, 0.1, p.d - 0.1, WOODD, { bev: 0.03 }); g.cyl(s * (p.w / 2 - 0.25), 0.1, 0, 0.13, 0.08, 0.3, WOOD, 12); g.cyl(s * (p.w / 2 - 0.25), 0.4, 0, 0.08, 0.14, p.h - 0.5, WOOD, 12); g.cyl(s * (p.w / 2 - 0.25), 0.38, 0, 0.1, 0.1, 0.04, GOLD, 12); } g.rod([-p.w / 2 + 0.3, 0.28, 0], [p.w / 2 - 0.3, 0.28, 0], 0.04, WOODD, 8); g.box(0, p.h - 0.1, 0, p.w - 0.1, 0.06, p.d - 0.08, WOOD, { bottom: true }); g.box(0, p.h - 0.04, 0, p.w, 0.04, p.d, WOODD, { bev: 0.015, bottom: true }); g.box(0, p.h - 0.075, 0, p.w - 0.02, 0.02, p.d - 0.02, GOLD); g.box(0.1, p.h, 0, 1.5, 0.004, 0.7, GREEN); g.cyl(-0.9, p.h, -0.2, 0.07, 0.08, 0.04, M.black, 10); g.cyl(-0.9, p.h + 0.04, -0.2, 0.03, 0.03, 0.04, GOLD, 8); });
  },
  paper(K, p, q) {
    if (q.id === 'speech_page') { K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => g.box(0, p.y, 0, p.w, 0.012, p.d, PAPER)); flatArt(K, p.x, p.z, p.y + 0.004, p.w * 0.96, p.d * 0.96, p.yaw + PI, Art.speech, { key: 'speech', px: 192 }); return; }
    const deed = q.id === 'deed_on_table';
    const s = K.screen({ id: q.id, flat: true, x: p.x, z: p.z, y: p.y + 0.012, w: p.w, h: p.d, yaw: p.yaw + PI, px: 300, fps: 1, draw: (g, w, h, t, R) => { if (!R || !R.city) return; const v = L.deskView(R.city.st, flags(R)); if (deed) Art.deed(g, w, h, {}); else Art.contract(g, w, h, { folder: v.contract === 'folder', torn: v.contract === 'torn' }); dim(g, w, h, 0.3); } });
    s.item = q.id;
  },
  gold_pen(K, p) { K.prop('pen', { x: p.x, z: p.z, yaw: p.yaw }, (g) => { g.rod([-0.11, 0.015, 0], [0.09, 0.015, 0], 0.016, GOLD, 8); g.cyl(-0.11, 0, 0, 0.018, 0.018, 0.03, GOLDD, 8); g.rod([0.09, 0.015, 0], [0.13, 0.012, 0], 0.008, M.chrome, 5); g.rod([-0.08, 0.034, 0], [-0.01, 0.034, 0], 0.004, GOLD, 4); }, { y: p.y }); },
  emblem(K, p, q) {
    K.put(p, 0, 0, 0, (g) => { g.box(0, p.y - 0.1, 0.0, p.w + 0.2, p.h + 0.2, 0.08, GOLD, { bottom: true, bev: 0.03 }); g.box(0, p.y - 0.035, -0.035, p.w + 0.07, p.h + 0.07, 0.025, WOODD, { bottom: true }); });
    art(K, p, p.y, p.w, p.h, emblemFlat, { out: 0.055, key: q.id === 'emblem_council' ? 'emblem_big' : 'emblem_wall', px: 512 });
  },
  frame(K, p, q) {
    const big = q.id === 'deed_frame', s = K.screen({ id: q.id, x: K.pt(p, 0, -0.04).x, z: K.pt(p, 0, -0.04).z, y: p.y, w: p.w, h: p.h, yaw: p.yaw, px: 336, fps: 0.3, draw: (g, w, h, t, R) => { if (!R) return; if (big) Art.deed(g, w, h, { framed: true }); else Art.contract(g, w, h, { torn: true, framed: true }); dim(g, w, h, 0.26); } });
    s.item = q.id;
    K.prop(q.id, p, (g) => { g.box(0, p.y - 0.06, 0, p.w + 0.12, p.h + 0.12, 0.05, GOLD, { bottom: true, bev: 0.015 }); });
  },
  heavy_desk(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { for (const s of [-1, 1]) { g.box(s * (p.w / 2 - 0.38), 0, 0, 0.66, p.h - 0.09, p.d - 0.1, WOOD, { bev: 0.015 }); for (let j = 0; j < 3; j++) { g.box(s * (p.w / 2 - 0.38), 0.08 + j * 0.23, p.d / 2 - 0.045, 0.52, 0.19, 0.02, WOODL, { bev: 0.008 }); g.box(s * (p.w / 2 - 0.38), 0.17 + j * 0.23, p.d / 2 - 0.025, 0.12, 0.025, 0.025, GOLD); } } g.box(0, 0.1, -p.d / 2 + 0.12, p.w - 1.3, p.h - 0.2, 0.05, WOOD); panels(g, p.w, p.h - 0.34, p.d - 0.1, 3, 0.14, WOODL); g.box(0, p.h - 0.09, 0, p.w + 0.12, 0.09, p.d + 0.1, WOODD, { bev: 0.03, bottom: true }); g.box(0, p.h, 0.12, 1.1, 0.006, 0.66, GREEN);
      g.box(-p.w / 2 + 0.35, p.h, -0.1, 0.34, 0.1, 0.26, m('leather', '#5a2430'), { bev: 0.01 }); g.box(-p.w / 2 + 0.35, p.h + 0.1, -0.1, 0.3, 0.07, 0.23, m('leather', '#2c4a6a'), { bev: 0.01 }); g.cyl(0.55, p.h, -0.3, 0.05, 0.055, 0.15, CRYSTAL, 10); g.cyl(0.72, p.h, -0.25, 0.04, 0.04, 0.09, CRYSTAL, 8); g.box(-0.45, p.h, -0.35, 0.3, 0.08, 0.04, GOLD, { bev: 0.01 }); });
  },
  armchair(K, p, q) {
    const big = q.id === 'mayor_chair', c = m('leather', big ? '#7a1a26' : '#2f5d44'), s = p.w / 0.9;
    K.put(p, p.w, p.d, p.h, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * 0.32 * s, 0, z * 0.32 * s, 0.035, 0.05, 0.14, WOODD, 8); g.box(0, 0.14, 0, p.w - 0.04, 0.2, p.d - 0.06, c, { bev: 0.04 }); g.box(0, 0.34, -0.05, p.w - 0.34, 0.14, p.d - 0.24, c, { bev: 0.05 }); g.box(0, 0.34, p.d / 2 - 0.14, p.w - 0.14, p.h - 0.36, 0.2, c, { bev: 0.09 }); for (const x of [-1, 1]) { g.box(x * (p.w / 2 - 0.1), 0.3, -0.02, 0.18, 0.34, p.d - 0.08, c, { bev: 0.075 }); g.ball(x * (p.w / 2 - 0.1), 0.56, -p.d / 2 + 0.05, 0.03, 0.03, 0.015, GOLD, 8, 6); } if (big) { for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) g.ball(i * 0.17, 0.85 + j * 0.2, p.d / 2 - 0.245, 0.018, 0.018, 0.012, GOLD, 6, 4); g.box(0, p.h - 0.04, p.d / 2 - 0.14, 0.34, 0.1, 0.14, GOLD, { bev: 0.04 }); } });
  },
  green_lamp(K, p) { K.put(p, 0, 0, 0, (g) => { g.cyl(0, p.y, 0, 0.1, 0.08, 0.03, GOLD, 12); g.cyl(0, p.y + 0.03, 0, 0.015, 0.015, 0.3, GOLD, 6); g.cyl(0, p.y + 0.3, 0, 0.17, 0.08, 0.14, m('flat', '#1f7a52', { gloss: 0.8, glow: 0.3 }), 14); g.cyl(0, p.y + 0.295, 0, 0.15, 0.15, 0.008, LAMP, 14, { bottom: true }); }); },
  bookcase(K, p) {
    K.shelf(p, { w: p.w, h: p.h, d: p.d, kind: 'books', color: '#6a4226', n: 6 });
    K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { g.box(0, p.h, 0, p.w + 0.16, 0.14, p.d + 0.1, WOODD, { bev: 0.04, bottom: true }); g.box(0, p.h - 0.04, -p.d / 2 - 0.01, p.w, 0.03, 0.03, GOLD, { bottom: true }); for (let i = 0; i <= 4; i++) g.box(-p.w / 2 + (p.w * i) / 4, 0, -p.d / 2 - 0.015, 0.14, p.h, 0.05, WOOD, { bev: 0.015 }); for (const x of [-3, 0, 3]) { g.cyl(x, p.h + 0.14, 0, 0.06, 0.1, 0.05, GOLD, 10); g.ball(x, p.h + 0.33, 0, 0.13, 0.16, 0.13, m('flat', '#3b6f9a', { gloss: 0.9 }), 12, 8); } });
  },
  sofa: (K, p) => K.sofa(p, { w: p.w, color: '#2f5d44' }),
  low_table(K, p) { K.put(p, p.w, p.d, p.h, (g) => { legs(g, p.w, p.d, p.h - 0.05, 0.07, WOODD); g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, WOOD, { bev: 0.018, bottom: true }); g.cyl(0, p.h, 0, 0.2, 0.24, 0.03, M.chrome, 16); g.cyl(-0.06, p.h + 0.03, 0.02, 0.06, 0.08, 0.16, M.chrome, 10); for (const x of [0.09, 0.17]) g.cyl(x, p.h + 0.03, -0.06, 0.03, 0.025, 0.08, CRYSTAL, 8); g.cyl(0.42, p.h, 0.1, 0.13, 0.09, 0.07, GOLD, 14); for (let i = 0; i < 4; i++) g.ball(0.42 + Math.cos(i * 1.6) * 0.06, p.h + 0.1, 0.1 + Math.sin(i * 1.6) * 0.06, 0.045, 0.045, 0.045, m('flat', ['#e08a1a', '#c8372d', '#6f9a2a', '#e0b01a'][i], { gloss: 0.6 }), 8, 6); }); },
  lighthouse_model(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => {
      g.box(0, 0, 0, 0.9, 0.62, 0.9, WOODD, { bev: 0.03 }); g.box(0, 0.62, 0, 1.0, 0.07, 1.0, WOODL, { bev: 0.02, bottom: true });
      g.cyl(0, 0.69, 0, 0.44, 0.38, 0.14, m('stone', '#9a8a6c'), 12); let r = 0.2; for (let i = 0; i < 5; i++) { g.cyl(0, 0.83 + i * 0.13, 0, r, r - 0.016, 0.13, m('flat', i % 2 ? '#b8322a' : '#f6f2e8', { gloss: 0.4 }), 14, { noTop: true }); r -= 0.016; }
      g.cyl(0, 1.48, 0, 0.17, 0.17, 0.035, M.dark, 14); for (let i = 0; i < 10; i++) { const a = i * PI / 5; g.rod([Math.cos(a) * 0.16, 1.51, Math.sin(a) * 0.16], [Math.cos(a) * 0.16, 1.57, Math.sin(a) * 0.16], 0.006, M.dark, 4); }
      g.cyl(0, 1.51, 0, 0.085, 0.085, 0.14, m('flat', '#fff0b0', { glow: 0.8 }), 12); g.cyl(0, 1.65, 0, 0.13, 0.02, 0.11, m('flat', '#b8322a'), 12); g.ball(0, 1.78, 0, 0.025, 0.025, 0.025, GOLD, 8, 6);
      for (let i = 0; i < 9; i++) { const a = i * 2.4; g.ball(Math.cos(a) * 0.42, 0.72, Math.sin(a) * 0.42, 0.06, 0.035, 0.07, m('stone', '#7d7262'), 6, 4); }
    });
    K.prop('beam', { x: p.x, z: p.z, yaw: 0 }, (g) => { const c = m('flat', '#ffe98a', { glow: 1 }); g.rod([0.09, 0, 0], [0.34, -0.015, 0], 0.012, c, 5); g.ball(0.09, 0, 0, 0.03, 0.03, 0.03, c, 8, 6); }, { y: 1.58 });
  },
  work_desk(K, p, q) {
    K.desk(p, { w: p.w, d: p.d, color: '#99683c', chair: null, lamp: true, pcx: q.id === 'work_b' ? 0.2 : -0.1 });
    if (q.id !== 'work_a') K.chair(K.pt(p, 0, p.d / 2 + 0.4), { kind: 'office', color: '#3f5a5a' });
  },
  office_chair: (K, p) => K.chair(p, { kind: 'office', color: '#3f5a5a' }),
  coffee_corner(K, p) {
    K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0.08, 0, p.w, 0.78, p.d - 0.04, WOOD, { bev: 0.012 }); g.box(0, 0, 0.04, p.w - 0.1, 0.08, p.d - 0.14, M.dark); panels(g, p.w, 0.64, p.d - 0.04, 4, 0.15, WOODL); g.box(0, 0.86, 0, p.w + 0.06, 0.06, p.d, WHITE, { bev: 0.018, bottom: true });
      g.box(-0.7, 0.92, 0.05, 0.4, 0.46, 0.34, m('metal', '#c3cad0', { gloss: 0.8 }), { bev: 0.04 }); g.box(-0.7, 1.02, -0.13, 0.26, 0.2, 0.02, M.black); g.cyl(-0.7, 0.92, -0.17, 0.055, 0.045, 0.08, M.white, 10); g.box(-0.82, 1.28, -0.125, 0.05, 0.03, 0.008, m('flat', '#50e080', { glow: 1 }));
      g.cyl(0.05, 0.92, 0, 0.09, 0.11, 0.24, M.chrome, 14); g.rod([0.14, 1.12, 0], [0.22, 1.02, 0], 0.014, M.black, 5); for (let i = 0; i < 4; i++) g.cyl(0.45 + i * 0.14, 0.92, -0.05 + (i % 2) * 0.12, 0.045, 0.038, 0.1, m('flat', ['#c8372d', '#2f7fd1', '#f4f2ec', '#3f8a4a'][i], { gloss: 0.4 }), 10); g.cyl(0.85, 0.92, 0.18, 0.1, 0.1, 0.16, CRYSTAL, 10, { top: GOLD });
      g.box(0, 1.55, p.d / 2 - 0.12, p.w - 0.2, 0.04, 0.24, WOODD, { bottom: true }); for (let i = 0; i < 7; i++) g.cyl(-0.85 + i * 0.28, 1.59, p.d / 2 - 0.12, 0.08, 0.08, 0.14 + (i % 3) * 0.05, m('flat', ['#8a5a2a', '#d8b45a', '#3b6fa0'][i % 3], { gloss: 0.5 }), 10, { top: M.white }); });
  },
  board(K, p) {
    K.put(p, 0, 0, 0, (g) => { g.box(0, p.y - 0.08, 0.0, p.w + 0.16, p.h + 0.16, 0.06, WOODD, { bottom: true, bev: 0.02 }); g.box(0, p.y + p.h + 0.08, -0.02, p.w * 0.6, 0.06, 0.12, GOLD, { bottom: true }); });
    live(K, p, 'events', p.y, p.w, p.h, 0.035, (g, w, h, R) => Art.events(g, w, h, { flags: flags(R) }), { px: 640, fps: 0.2, dim: 0.3 });
  },
};
const MODEL_Y = 0.99, MODEL_K = 0.78;

/* ================= דגם העיר: חישוב ברקע ובניית הרשת ================= */
let MODEL = null;
function buildModelGeo(mini) {
  const g = new RoomGeo(mini.triangles * 3 + 8); g.room('*'); g.at(0, 0, 0, 0);
  const P = mini.positions, mats = mini.palette.map((c) => m('flat', c)), K = MODEL_K;
  for (let i = 0; i < mini.triangles; i++) {
    const o = i * 9, mt = mats[mini.colors[i]];
    // סיבוב ב-180° (צירי הערכה)
    const v = [0, 3, 6].map((d) => [-P[o + d] * K, P[o + d + 1] * K, -P[o + d + 2] * K]);
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const a = v.map((q) => g.v(q[0], q[1], q[2], nx, ny, nz, 0, 0, mt, 1, 1)); g.tri(a[0], a[1], a[2]);
  }
  return g.build().geo;
}
function startModel(R) {
  const done = (mini) => { if (!R.city) return; R.city.mini = mini; const me = R.props.cityModel; if (!me) return; const geo = buildModelGeo(mini); me.geometry.dispose(); me.geometry = geo; aim(R, true); };
  if (MODEL) { R.after(0.05, () => done(MODEL)); return; }
  const it = L.cityModelSteps(R.cityWorld);
  const step = () => { if (!R.city) return; const t0 = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t0 < 5); if (r.done) { MODEL = r.value; R.after(0.05, () => done(MODEL)); } else R.after(0.02, step); };
  R.after(0.3, step);
}
/** הדגם מסתובב אל המקום שנבחר (snap — בלי אנימציה) */
function aim(R, snap) { const c = R.city; if (!c.mini) return; const p = c.mini.places[c.st.mini.place], a = L.modelYaw(p); let d = a - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.goal = c.yaw + d; if (snap) c.yaw = c.goal; }

/* ================= האנשים ================= */
const LOOKS_BY = { info: ['clerk', 1], guard: ['guard', 0], cleaner: ['worker', 2], clerk_a: ['clerk', 0], clerk_b: ['clerk', 3], waiter_a: ['elder', 1], waiter_b: ['visitor', 4], visitor: ['boy', 0], member_talk_a: ['elder', 2], member_talk_b: ['visitor', 1], secretary: ['visitor', 2], nehemia: ['elder', 0], zelig: ['visitor', 5], efraim: ['visitor', 1], tuvia: ['clerk', 2], hillel: ['visitor', 4], pinchas: ['elder', 3], meir: ['visitor', 3] };
const DO = { stamp: 'talk', type: 'type', sit: 'sit', point: 'point', argue: 'talk', greet: 'stand', mop: 'stand', stand: 'stand', listen: 'stand', speech: 'stand' };
function seatedAt(p, x, z, ry, seat) { const q = pt(x, z, ry); return seat ? { x: q.x, z: q.z, yaw: q.yaw, sit: true, seatH: 0.47 } : [q.x, q.z, q.yaw]; }
const PEOPLE = D.PEOPLE.map((p) => {
  const [role, v] = LOOKS_BY[p.id] || ['visitor', 0], s = p.spots ? p.spots[0] : p, seat = p.spots ? s.seat : p.seat;
  const d = { id: p.id, name: p.name, room: p.room, at: seatedAt(p, s.x, s.z, s.ry, seat), do: p.pose === 'type' && !seat ? 'stand' : DO[p.pose] };
  if (p.id === 'mayor') return { ...d, char: 'mayor' }; // המראה המלא מ-npc_looks.json
  const lines = T.PEOPLE_LINES[p.id] || (p.member ? ['אני ' + p.name + ', ' + T.MEMBERS.find((x) => x.id === p.id).role + '. מציעים מהבימה, ואנחנו מצביעים.'] : null);
  return { ...d, role, v, lines };
});

/* ================= דפים, תפריטים ופעולות ================= */
const show = (R, title, w, h, draw, o = {}) => sheet(R, { title, w, h, draw, ...o });
const redraw = (R, ...ids) => { for (const id of ids) R.redraw(id); };
const keep = (R) => { R.mem.state = L.save(R.city.st); };
const set = (R, st) => { R.city.st = st; keep(R); };

function infoMenu(R) { R.menu(T.INFO.title, T.INFO.rows.map(([q, a], i) => ({ label: q, item: { say: a, verb: 'לשאול איך מגיעים', art: { view: { room: ['services', 'mini', 'council', 'office', 'secretariat'][i] } } }, run: () => { R.say('info', a, 5.5); R.people.get('info')?.anim.point(true); R.after(2.5, () => R.people.get('info')?.anim.point(false)); } }))); }
function guestSign(R) {
  const r = L.signGuest(R.city.st); set(R, r.st); redraw(R, 'guest'); R.sfx('uiClick');
  show(R, T.GUEST_BOOK.title, 900, 660, (g, w, h) => Art.guestBook(g, w, h, { entries: L.guestEntries(R.city.st) })); R.toast(r.text, 'info', 3600);
}
function ticket(R) {
  if (R.city.st.ticket) return T.QUEUE_TEXT.has;
  R.menu(T.QUEUE_TEXT.pick, T.SERVICES.map((s) => ({ label: s.counter + ' · ' + s.name, item: { name: s.name, note: 'דלפק ' + s.counter, verb: 'לקחת מספר', art: { kind: { map: 'map', biz: 'sign', permit: 'stamp', lost: 'crate2' }[s.id] || 'desk' } }, run: () => { const r = L.takeTicket(R.city.st, s.id, R.t()); if (!r.ok) return R.toast(r.text); set(R, r.st); redraw(R, 'queue'); R.sfx('ding', { volume: 0.4 }); show(R, r.text, 320, 400, (g, w, h) => Art.ticketSlip(g, w, h, { n: r.st.ticket.n, counter: r.st.ticket.counter })); } })));
}
function counter(R, n, choice = null) {
  const r = L.serve(R.city.st, n, R.t(), { choice, flags: flags(R) });
  if (r.why === 'choose') { R.menu(T.BIZ_ASK, r.options.map((name) => ({ label: name, run: () => counter(R, n, name) }))); return; }
  if (!r.ok) { R.toast(r.text, 'info', 3800); return; }
  set(R, r.st); redraw(R, 'queue'); const who = n <= 2 ? 'clerk_a' : 'clerk_b';
  R.work(1.6, 'חותמים…', () => { R.sfx('ding', { volume: 0.5 }); R.say(who, r.text, 5); if (r.gives === 'map' && R.city.mini) show(R, 'מפת טורבו סיטי', 900, 900, (g, w, h) => Art.modelTop(g, w, h, { mini: R.city.mini })); });
}
function modelMenu(R) {
  const c = R.city; if (!c.mini) return 'הדגם עוד מתעורר. רגע אחד.';
  const p = c.mini.places[c.st.mini.place], turn = (dir) => () => { set(R, L.spinModel(c.st, c.mini, dir)); aim(R); R.sfx('uiClick'); const q = c.mini.places[c.st.mini.place]; R.toast(q.name + ' · ' + q.note, 'info', 4200); R.after(0.05, () => modelMenu(R)); };
  R.menu(T.MODEL_TEXT.title + ' · ' + p.name, [
    { label: 'המקום הבא', item: { art: { kind: 'next' } }, run: turn(1) }, { label: 'המקום הקודם', item: { art: { kind: 'back' } }, run: turn(-1) },
    { label: T.MODEL_TEXT.gps, item: { art: { kind: 'pin' } }, run: () => { R.call('ui', 'setGps', L.gpsTarget(c.mini, c.st)); set(R, L.markPlace(c.st, c.mini)); R.sfx('ding', { volume: 0.4 }); R.toast(T.MODEL_TEXT.marked.replace('{name}', c.mini.places[c.st.mini.place].name), 'info', 4000); } },
    { label: 'להסתכל מלמעלה', item: { art: { kind: 'map' } }, run: () => show(R, p.name, 900, 900, (g, w, h) => Art.modelTop(g, w, h, { mini: c.mini, selected: c.st.mini.place })) },
  ]);
}
function propose(R) {
  const open = L.openProposals(R.city.st); if (!open.length) return T.COUNCIL_TEXT.already;
  R.menu(T.COUNCIL_TEXT.ask, open.map((p) => ({ label: p.title, run: () => R.menu(p.text, ['yes', 'no'].map((ch) => ({ label: T.COUNCIL_TEXT[ch], run: () => vote(R, p, ch) }))) })));
}
function vote(R, p, choice) {
  const r = L.vote(R.city.st, p.id, choice, 1); if (!r.ok) return R.toast(T.COUNCIL_TEXT.already);
  set(R, r.st); const who = T.MEMBERS.map((q) => q.id);
  R.work(2.4, 'המועצה מצביעה…', () => {
    redraw(R, 'vote'); R.sfx(r.result.passed ? 'ding' : 'uiDeny', { volume: 0.5 });
    const sw = r.result.swing || who[0]; R.say(sw, r.result.why[sw], 5);
    R.after(5.2, () => { R.toast((r.result.passed ? T.COUNCIL_TEXT.passed : T.COUNCIL_TEXT.failed) + ' · ' + r.result.yes.length + ' : ' + r.result.no.length, 'info', 4600); const other = (choice === 'yes' ? r.result.no : r.result.yes)[0]; if (other) R.say(other, r.result.why[other], 5); });
  });
  for (const id of r.result.yes) R.after(1 + Math.random() * 0.8, () => { const q = R.people.get(id); if (!q) return; q.anim.point(true); R.after(1.6, () => q.anim.point(false)); });
}
function mayorMenu(R) {
  if (!R.people.get('mayor') || R.people.get('mayor').hidden) return 'ראש העיר לא בלשכה עכשיו.';
  R.menu(T.MAYOR_TEXT.ask, L.mayorQuestions(flags(R)).map((q) => ({ label: q.q, run: () => { const r = L.mayorAsk(R.city.st, q.id, flags(R)); if (r.ok) { set(R, r.st); mayorTalk(R); } } })));
}
function mayorTalk(R) {
  const v = L.mayorView(R.city.st); if (!v) return;
  R.say('mayor', v.text, 30);
  R.menu('ראש העיר · ' + v.n + ' / ' + v.of, [{ label: v.last ? T.MAYOR_TEXT.end : T.MAYOR_TEXT.next, run: () => { R.city.st = L.mayorNext(R.city.st); mayorTalk(R); } }, { label: T.MAYOR_TEXT.leave, run: () => { R.city.st = L.mayorExit(R.city.st); R.say('mayor', v.last ? 'בהצלחה!' : T.MAYOR_TEXT.left, 3); } }]);
}
function deskLook(R) {
  const v = L.deskView(R.city.st, flags(R)), text = L.deskText(v); R.toast(text, 'info', 5200);
  show(R, 'שולחן החתימה', v.deed === 'table' ? 640 : 600, v.deed === 'table' ? 840 : 780, (g, w, h) => (v.deed === 'table' ? Art.deed(g, w, h, {}) : v.contract ? Art.contract(g, w, h, { folder: v.contract === 'folder', torn: v.contract === 'torn' }) : Art.deed(g, w, h, { framed: true })));
}
const RUN = {
  info: infoMenu, guestbook: guestSign, ticket,
  city_model: modelMenu,
  council: propose,
  vote_board: (R) => show(R, T.COUNCIL_TEXT.board, 960, 630, (g, w, h) => Art.voteBoard(g, w, h, { rows: L.boardRows(R.city.st) })),
  sign_table: deskLook,
  deed_frame: (R) => show(R, T.DEED.title, 672, 880, (g, w, h) => Art.deed(g, w, h, { framed: true })),
  ask_mayor: mayorMenu,
  gallery_view: (R) => { R.toast(T.EXTRA.view, 'info', 5200); R.shot({ x: 5.5, y: 7.4, z: -18.6, fov: 62 }, { x: -1.5, y: 0.6, z: -5.5 }, 4.5); },
  gallery_rest: (R) => { R.sit({ x: 7.4, z: -21.55, yaw: PI, seatH: 0.52, outX: 7.4, outZ: -20.8 }); return T.EXTRA.rest; },
  coffee: (R) => R.work(2, T.EXTRA.pouring, () => { R.sfx('uiClick'); R.toast(T.EXTRA.coffee, 'info', 4200); }),
  speech: (R) => show(R, T.SPEECH.title, 750, 1000, Art.speech),
  events: (R) => show(R, T.EVENTS.title, 960, 594, (g, w, h) => Art.events(g, w, h, { flags: flags(R) })),
  ...Object.fromEntries(T.SERVICES.map((s) => ['counter_' + s.counter, (R) => counter(R, s.counter)])),
  ...Object.fromEntries(T.HISTORY.map((q) => ['history_' + q.id, (R) => show(R, q.title, 800, 560, (g, w, h) => Art.history(g, w, h, { id: q.id, flags: flags(R) }))])),
};
const ACTIONS = D.ACTIONS.map((a) => { const p = pt(a.at.x, a.at.z); return { id: a.id, room: a.room, at: [p.x, p.z], r: /^counter|^history/.test(a.id) ? 1.2 : 1.4, text: a.label, run: RUN[a.id], when: (R) => L.actionOpen(a, flags(R)) && (a.who !== 'mayor' || !R.people.get('mayor')?.hidden) }; });

/* ================= הבניין ================= */
const UPC = m('veneer', '#7d5030', { gloss: 0.2 });
const pools = (room) => D.POOLS.filter((q) => q.room === room).map((q) => { const p = pt(q.x, q.z); return { x: p.x, z: p.z, w: 0.3, d: 0.3, power: 0.5 + q.k, range: q.r * 1.3, hide: true }; });
const spot = (x, z, o = {}) => ({ x, z, w: 0.34, d: 0.34, round: true, power: 0.9, range: 3.6, color: '#fff0cc', ...o });
const gridL = (x0, x1, z0, z1, nx, nz, o) => Array.from({ length: nx * nz }, (_, i) => spot(x0 + ((x1 - x0) * ((i % nx) + 0.5)) / nx, z0 + ((z1 - z0) * (Math.floor(i / nx) + 0.5)) / nz, o));
const win = (side, list, y0, y1) => list.map(([a, b]) => ({ side, a, b, y0, y1 }));
function plan() {
  const wallW = m('plaster', '#cdc3ac'), hallDado = m('stone', '#ae9970'), base = m('marble', '#6f604d');
  const storeys = toStoreys(D, {
    levels: [{ id: 'g', y: 0, h: 9.6 }, { id: 'u', y: UP, h: 6 }],
    // המתאם חושב שקיר ב-x שלילי הוא חזית (mid=0), ולכן את שני הפתחים האלה מוסיפים ישר בצירי הערכה
    skip: ['arch_model', 'door_secretariat'],
    extraDoors: [{ level: 'g', at: [12.2, -8], w: 3.4, h: 3.2, kind: 'open', hSet: true, id: 'arch_model' }, { level: 'u', at: [14.2, -30], w: 1.4, h: 2.6, kind: 'swing', color: '#7d5030', id: 'door_secretariat' }],
    style: {
      hall: { wall: wallW, floor: m('marble', '#b9ae97', { gloss: 0.45 }), dado: hallDado, dadoH: 1.2, rail: GOLDD, base, ceil: PLAST, light: 1.06, noWall: ['n'], link: 'gallery', lamps: [...pools('hall'), spot(0, -8.2, { power: 1.3, range: 7, hide: true }), spot(-7, -13, { hide: true, range: 5 }), spot(7, -13, { hide: true, range: 5 }), spot(-6, -19.6, { hide: true, range: 4 }), spot(6, -19.6, { hide: true, range: 4 })], windows: [...win('s', [[1.7, 4.3], [6.3, 8.9], [15.5, 18.1], [20.1, 22.7]], 1.5, 8.2), ...win('w', [[1.8, 4.2], [11.2, 13.5], [14.8, 16.8]], 4.9, 8.4), ...win('e', [[18, 20.4], [8.7, 11], [5.4, 7.4]], 4.9, 8.4)] },
      services: { wall: m('plaster', '#cabb9a'), dado: m('veneer', '#8d5d36'), dadoH: 1.15, rail: WOODD, base: WOODD, ceil: PLAST, floor: m('terrazzo', '#a99d83', { gloss: 0.35 }), light: 1.06, lamps: gridL(-29, -12.2, -16, 0, 5, 4), windows: [{ side: 's', n: 5, y0: 1.1, y1: 3.2 }] },
      mini: { wall: m('plaster', '#aebaa8'), dado: m('veneer', '#7d5030'), dadoH: 1.0, rail: GOLDD, base: WOODD, ceil: PLAST, floor: m('herring', '#94673e', { gloss: 0.3 }), light: 1.05, lamps: [...gridL(12.2, 29, -16, 0, 4, 4), spot(21, -8.3, { hide: true, power: 1.2, range: 5 })], windows: [{ side: 's', n: 4, y0: 1.1, y1: 3.2 }] },
      gallery: { wall: wallW, floor: m('marble', '#b0a48c', { gloss: 0.35 }), dado: hallDado, dadoH: 1.2, rail: GOLDD, base, ceil: null, light: 1.06, noWall: ['w', 'e', 's'], link: 'hall', lamps: [spot(-7, -19.6, { hide: true, range: 4.5 }), spot(0, -19.6, { hide: true, range: 4.5 }), spot(7, -19.6, { hide: true, range: 4.5 })] },
      council: { wall: m('plaster', '#c6b797'), dado: UPC, dadoH: 1.3, rail: GOLDD, base: WOODD, ceil: PLAST, floor: m('carpet', '#5a1a26'), light: 1.08, lamps: [...gridL(-14.2, 14.2, -39, -22.2, 4, 3), spot(0, -34.6, { hide: true, power: 1.2, range: 4 })], windows: win('n', [[2.8, 5.4], [8.2, 10], [18.4, 20.2], [23, 25.6]], 1.6, 4.6) },
      office: { wall: m('plaster', '#c4ae86'), dado: m('veneer', '#5c3820'), dadoH: 1.2, rail: GOLDD, base: WOODD, ceil: PLAST, floor: m('herring', '#875c36', { gloss: 0.32 }), light: 1.03, lamps: [...gridL(-29, -14.2, -39, -22.2, 3, 3), spot(-24.4, -31.6, { hide: true, range: 3.4 })], windows: win('w', [[7.6, 12.0]], 0.9, 3.2), frameDark: false },
      secretariat: { wall: m('plaster', '#b9c2b6'), dado: m('veneer', '#8d5d36'), dadoH: 1.0, rail: WOODD, base: WOODD, ceil: PLAST, floor: m('wood', '#946339', { gloss: 0.22 }), light: 1.03, lamps: gridL(14.2, 29, -39, -22.2, 3, 4), windows: [{ side: 'e', n: 4, y0: 1.0, y1: 3.0 }] },
    },
    door: {
      door_main: { kind: 'double', color: '#7d5030', frame: true },
      arch_services: { hSet: true },
      door_council: { kind: 'double', color: '#7d5030', frameColor: '#5c3820' },
      door_office: { color: '#7d5030' },
    },
  });
  const fix = (i, id, r) => { storeys[i].rooms.find((q) => q.id === id).r = r; };
  fix(0, 'hall', [-12.2, -22.2, 12.2, 0]); fix(1, 'gallery', [-12.2, -22.2, 12.2, -17]);
  // גרם המדרגות: ההליכה של הערכה. הציור שלה מוסתר (חדר שלא קיים) ובמקומו גרם השיש ב-hallArch
  const S = D.STAIR; storeys[0].stairs.push({ r: [-S.x1, -S.z1, -S.x0, -S.z0], dir: 'n', rise: UP, room: 'hidden_stairs' });
  return storeys;
}

export default (place) => ({
  style: 'lobby', storeys: plan(), furnish: furnisher(D.ITEMS, DRAW, D.ROOMS, { before: BEFORE }), actions: ACTIONS, people: PEOPLE,
  start(R) {
    R.cityWorld = place.world;
    R.city = { st: L.load(R.mem.state), mini: null, yaw: 0, goal: 0, spot: {}, mop: null };
    R.toWorld = (p) => ({ x: place.x + p.x, y: place.y + (p.y || 0), z: place.z + p.z });
    R.anchor = (id) => { const a = D.ANCHORS[id]; if (!a) return null; const p = pt(a.x, a.z, a.ry), w = R.toWorld({ x: p.x, y: a.y, z: p.z }); return { ...p, y: a.y, storey: a.y > 1 ? 1 : 0, room: a.room, world: { x: w.x, y: w.y, z: w.z, heading: p.yaw } }; };
    R.command = (id, value) => { const before = R.city.st, after = L.command(before, id, value, R.t()); if (after === before) return false; R.city.st = after; for (const e of L.commandEvents(before, after)) R.emit(e, { building: R.B.id, room: R.room(), id: e }); redraw(R, 'contract', 'deed_on_table', 'deed_frame', 'torn_frame'); apply(R); return true; };
    R.city.counters = [1, 2, 3, 4].map((n) => { const q = item('counter_' + n); return pt(q.x, q.z); });
    startModel(R);
    if (R.st.si === 0 && R.st.z > -4 && R.room() === 'hall') R.st.pitch = 0.3; // בכניסה מהדלת: המבט מורם אל הנברשת והמדרגות
    apply(R);
  },
  step(R, dt) {
    const c = R.city; if (!c) return;
    sheetGuard(R, dt); sheetStep(R, false);
    apply(R, dt);
  },
  frame(R, dt) { otherFloor(R, dt); },
  stop(R) { if (!R.city) return; if (R._sheet) R._sheet.close(true); R.city.st = L.leave(R.city.st); keep(R); R.city = null; },
});

/* דף פתוח נועל את יוסף: משתחרר לבד אם מישהו העביר אותו, או אחרי 40 שניות בלי לגעת */
function sheetGuard(R, dt) {
  const c = R.city, S = R._sheet; if (!S) { c.open = null; return; }
  if (!c.open || c.open.S !== S) { c.open = { S, x: R.st.x, z: R.st.z, si: R.st.si, idle: 0 }; return; }
  c.open.idle += dt;
  if (c.open.si !== R.st.si || Math.hypot(R.st.x - c.open.x, R.st.z - c.open.z) > 0.6 || c.open.idle > 40) S.close(true);
}
/* מה שזז ומה שרואים, לפי המצב */
function apply(R, dt = 0) {
  const c = R.city, t = R.t(), P = R.props, st = c.st, F = flags(R), v = L.deskView(st, F), act = activeId(R);
  // תור: כשהמספר עולה — צלצול
  const q = L.queueView(st, t); if (q.ready && !c.called && st.ticket) { c.called = true; R.sfx('ding', { volume: 0.5 }); R.toast(T.QUEUE_TEXT.ready.replace('{n}', q.mine).replace('{c}', q.mineCounter), 'info', 4200); R.redraw('queue'); } if (!st.ticket) c.called = false;
  if (P.marker) { const d = c.counters?.[q.counter - 1]; if (d) { P.marker.position.set(d.x, 2.12 + Math.sin(t * 4) * 0.05, d.z); P.marker.rotation.y = t * 1.5; } }
  // שולחן החתימה
  const screen = (id, on, room) => { const s = c.screens?.[id]; if (s) s.room = on ? room : '_'; };
  if (!c.screens) { c.screens = {}; for (const S of R.plan.storeys) for (const s of S.screens) if (s.item) c.screens[s.item] = s; }
  screen('contract', v.contract !== null, 'council'); screen('deed_on_table', v.deed === 'table', 'council');
  for (const [id, item] of [['deed_frame', 'deed_frame'], ['torn_frame', 'torn_frame']]) { const on = F.island_saved; screen(id, on, 'council'); if (P[item]) P[item].scale.setScalar(on ? 1 : 0.0001); }
  if (P.pen) { const up = v.pen === 'hand', m0 = D.ANCHORS.council_mayor, home = item('gold_pen'), p = up ? pt(m0.x - 0.32, m0.z - 0.4) : pt(home.x, home.z); P.pen.position.set(p.x, up ? 1.18 : home.y, p.z); P.pen.rotation.z = up ? 0.9 : 0; P.pen.scale.setScalar(v.pen ? 1 : 0.0001); }
  // נברשת, מגדלור, דגם
  if (P.doorShade) P.doorShade.scale.setScalar(R.st.si === 0 ? 1 : 0.0001);
  for (const id of ['shadeS', 'shadeM']) if (P[id]) P[id].scale.setScalar(R.st.si === 1 ? 1 : 0.0001);
  if (P.chandelier) P.chandelier.rotation.z = L.chandelierSway(t);
  if (P.beam) P.beam.rotation.y = t * 1.3;
  if (c.mini && P.cityModel) {
    const d = c.goal - c.yaw; c.yaw += Math.abs(d) < 0.002 ? d : d * Math.min(1, dt * 3.2); P.cityModel.rotation.y = c.yaw;
    const p = c.mini.places[st.mini.place], base = pt(item('city_table').x, item('city_table').z), x = -p.x * MODEL_K, z = -p.z * MODEL_K, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    if (P.pin) { P.pin.position.set(base.x + x * cs + z * sn, MODEL_Y + p.y * MODEL_K + 0.02 + Math.sin(t * 3) * 0.02, base.z - x * sn + z * cs); }
  }
  // אנשים: מסתירים לפי הפקודות, ומזיזים את מי שעובר בין נקודות
  for (const p of D.PEOPLE) {
    const o = R.people.get(p.id); if (!o) continue;
    const hide = p.id === 'mayor' ? !L.mayorShown(st, act) : p.staff && st.ext.staffHidden; if (o.hidden !== hide) R.people.hide(o, hide);
    if (p.spots && !o.talkT) { const s = L.spotAt(p, t); if (c.spot[p.id] === undefined) c.spot[p.id] = s.i; else if (c.spot[p.id] !== s.i) { c.spot[p.id] = s.i; const q = s.spot, k = pt(q.x, q.z, q.ry); R.people.go(o, { x: k.x, z: k.z, yaw: k.yaw, do: q.seat ? 'type' : DO[p.pose] }); } }
  }
  // ראש העיר מתאמן על הנאום
  const may = R.people.get('mayor');
  if (may && !may.hidden && !may.talkT) { const g = L.mayorGesture(t), q = D.PEOPLE.find((p) => p.id === 'mayor'), base = pt(q.x, q.z, q.ry); may.yaw = base.yaw + g.turn; const up = !g.pause && g.k > 0.62; if (up !== c.mayorUp) { c.mayorUp = up; may.anim.point(up); } const talk = !g.pause; if (talk !== c.mayorTalk) { c.mayorTalk = talk; may.anim.talk(talk); } }
  // הסמרטוט של איש הניקיון
  if (P.mop) { const o = R.people.get('cleaner'); if (o) { const sw = o.path ? 0 : Math.sin(t * 2.4) * 0.5; P.mop.position.set(o.x, 0, o.z); P.mop.rotation.y = -o.yaw + sw * 0.6; P.mop.scale.setScalar(o.hidden ? 0.0001 : 1); } }
}
/* הערכה מציירת דמויות רק בקומה של השחקן; מהיציע רואים את האולם ומהאולם את היציע, אז מציגים גם אותן */
function otherFloor(R, dt) {
  const room = R.room(); if (room !== 'hall' && room !== 'gallery') return;
  for (const P of R.people.list) {
    if (P.si === R.st.si || P.hidden || (P.d.room !== 'hall' && P.d.room !== 'gallery')) continue;
    P.anim.update(Math.min(0.1, dt)); P.anim.apply(); P.holder.visible = true; P.holder.position.set(P.x, P.y, P.z); P.holder.rotation.set(0, -P.yaw, 0);
  }
}

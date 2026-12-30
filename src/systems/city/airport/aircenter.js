// "טורבו אוויר" — מרכז התעופה הפרטי (מכונה 75): אולם המכירה, ההאנגר של השחקן, הרחבה, המנחתים, והכניסה מצד העיר.
// הפריסה: src/shared/air_plan.js. הכול בגאומטריית האריחים ובאטלס השלטים של העיר — אפס קריאות ציור נוספות.
// הפנים של האולם: rooms/airhall.js. הכלים עצמם, הגורר, המבחן והטבעות: src/systems/air.
import * as THREE from 'three';
import { AIR } from '../../../shared/air_plan.js';
import { addDry } from '../../../shared/dry.js';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { stripe, polyStripe, dashed, paintText, flatRect } from './util.js';
import { filletPath } from './layout.js';
import { PL, MET, CON, ASP, PAV, C, slab, block, bench, bollard, disc, stallLines, post } from './landside/prims.js';

const LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0];
const N = { navy: col('#12293A'), navyL: col('#1d3f58'), white: col('#F2F1EC'), whiteD: col('#D9DAD6'), gold: col('#F5B700'), sky: col('#62C8F4'), glass: col('#9CC6DA'), roof: col('#E3E7E9'), under: col('#C3CACF'), floor: col('#B9BDBF'), warm: col('#FFF1D2') };

/** קיר: קופסה דקה עם התנגשות */
function solid(env, id, x0, z0, x1, z1, y1) { env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - AIR.G, id, y0: AIR.G - 0.5, y1, rail: true }); }

/** גג קשתי לרוחב x, עם שוליים; קורות מתחת כשהמבנה פתוח */
function archRoof(g, b, over, seg, open) {
  const y0 = AIR.G + b.h, x0 = b.x0 - over, x1 = b.x1 + over, z0 = b.z0 - over, z1 = b.z1 + over, W = x1 - x0;
  const Y = (x) => { const t = (x - x0) / W; return y0 + b.rise * 4 * t * (1 - t); };
  const T = 0.45;
  if (open) addDry('air-' + Math.round(b.x0) + ',' + Math.round(b.z0), [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], AIR.G - 1, y0 + b.rise);
  for (let i = 0; i < seg; i++) {
    const a = x0 + (W * i) / seg, c = x0 + (W * (i + 1)) / seg, ya = Y(a), yc = Y(c), sky = !open && i > 0 && i < seg - 1 && i % 4 === 2;
    g.quadAuto([a, ya + T, z1], [c, yc + T, z1], [c, yc + T, z0], [a, ya + T, z0], sky ? N.glass : N.roof, sky ? [K.CURTAIN, 7811, 3, 1] : [K.METAL, 0, 3, 0], [a, z1], [c, z1], [c, z0], [a, z0]);
    g.quadAuto([a, ya, z0], [c, yc, z0], [c, yc, z1], [a, ya, z1], open ? N.whiteD : N.under, open ? IN : PL);
    for (const [z, s] of [[z0, -1], [z1, 1]]) { // שפת הגג
      const q = [[a, ya, z], [c, yc, z], [c, yc + T, z], [a, ya + T, z]];
      if (s > 0) g.quadAuto(q[0], q[1], q[2], q[3], N.navy, PL); else g.quadAuto(q[3], q[2], q[1], q[0], N.navy, PL);
    }
  }
  for (const [x, s] of [[x0, -1], [x1, 1]]) { const q = [[x, y0, z0], [x, y0, z1], [x, y0 + T, z1], [x, y0 + T, z0]]; if (s < 0) g.quadAuto(q[0], q[1], q[2], q[3], N.navy, PL); else g.quadAuto(q[3], q[2], q[1], q[0], N.navy, PL); }
  return Y;
}
/** משולשי התנגשות לקרן של כלי הטיס (city.raycast): קירות וגג קשתי — נוחתים על הגג ולא עוברים דרכו */
function shellTris(env, id, b, Y, over, seg, walls) {
  const t = [], q = (a, c, d, e) => t.push(a, c, d, a, d, e), G = AIR.G, y = G + b.h;
  for (let i = 0; i < seg; i++) { const x0 = b.x0 - over + ((b.x1 - b.x0 + over * 2) * i) / seg, x1 = b.x0 - over + ((b.x1 - b.x0 + over * 2) * (i + 1)) / seg; q([x0, Y(x0) + 0.45, b.z0 - over], [x1, Y(x1) + 0.45, b.z0 - over], [x1, Y(x1) + 0.45, b.z1 + over], [x0, Y(x0) + 0.45, b.z1 + over]); }
  for (const [ax, az, bx, bz] of walls) q([ax, G, az], [bx, G, bz], [bx, y, bz], [ax, y, az]);
  env.addColliderTris(t.flat(), id);
}
/** השלמת הקיר עד הקשת (משולשים), בקו z; s — לאן הפנים */
function gable(g, Y, x0, x1, yTop, z, s, c, par, seg) {
  for (let i = 0; i < seg; i++) {
    const a = x0 + ((x1 - x0) * i) / seg, b = x0 + ((x1 - x0) * (i + 1)) / seg, q = [[a, yTop, z], [b, yTop, z], [b, Y(b), z], [a, Y(a), z]], f = [[a, 0], [b, 0], [b, Y(b) - yTop], [a, Y(a) - yTop]];
    if (s > 0) g.quadAuto(q[0], q[1], q[2], q[3], c, par, ...f); else g.quadAuto(q[1], q[0], q[3], q[2], c, par, f[1], f[0], f[3], f[2]);
  }
}

// ---------- השלטים ----------
function text(x, w, h, t, sub, bg, fg, fg2) {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = h * (sub ? 0.5 : 0.66); x.font = `900 ${fs}px ${FONT}`; const tw = x.measureText(t).width; if (tw > w * 0.92) { fs *= (w * 0.92) / tw; x.font = `900 ${fs}px ${FONT}`; }
  x.fillStyle = fg; x.fillText(t, w / 2, h * (sub ? 0.38 : 0.53));
  if (sub) { let s2 = h * 0.2; x.font = `700 ${s2}px ${FONT}`; const t2 = x.measureText(sub).width; if (t2 > w * 0.92) { s2 *= (w * 0.92) / t2; x.font = `700 ${s2}px ${FONT}`; } x.fillStyle = fg2; x.fillText(sub, w / 2, h * 0.8); }
}
/** הסמל: מדחף זהב בתוך עיגול כחול עם כנף */
export function airLogo(x, cx, cy, r) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#12293A'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.lineWidth = r * 0.09; x.strokeStyle = '#F5B700'; x.beginPath(); x.arc(0, 0, r * 0.9, 0, 7); x.stroke();
  x.fillStyle = '#F5B700';
  for (let i = 0; i < 3; i++) { x.save(); x.rotate((i * Math.PI * 2) / 3 + 0.35); x.beginPath(); x.moveTo(-r * 0.07, 0); x.quadraticCurveTo(-r * 0.24, -r * 0.42, -r * 0.02, -r * 0.74); x.quadraticCurveTo(r * 0.17, -r * 0.5, r * 0.09, 0); x.closePath(); x.fill(); x.restore(); }
  x.fillStyle = '#62C8F4'; x.beginPath(); x.arc(0, 0, r * 0.17, 0, 7); x.fill(); x.restore();
}
// מה רואים בחלונות הראווה: מסוק או מטוס בפרופיל על רצפה מבריקה
function windowArt(x, w, h, kind, body, band) {
  const G = (a, b, y0, y1) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  x.fillStyle = G('#e8eef1', '#cfd8dd', 0, h * 0.72); x.fillRect(0, 0, w, h * 0.72); x.fillStyle = G('#aab4ba', '#7f8b93', h * 0.72, h); x.fillRect(0, h * 0.72, w, h * 0.28);
  x.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) x.fillRect(w * (0.06 + i * 0.155), h * 0.06, w * 0.1, h * 0.03);
  x.fillStyle = 'rgba(18,41,58,.10)'; for (let i = 0; i < 9; i++) x.fillRect((w * i) / 9, h * 0.14, w * 0.004, h * 0.58);
  const cx = w * 0.5, gy = h * 0.83, L = w * 0.62, P = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(cx + a * L, gy - b * L) : x.moveTo(cx + a * L, gy - b * L))); x.closePath(); x.fill(); };
  x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(cx, gy, L * 0.44, h * 0.03, 0, 0, 7); x.fill();
  if (kind === 'heli') {
    x.fillStyle = '#2b3238'; P([-0.3, 0.005], [0.16, 0.005], [0.16, 0.017], [-0.3, 0.017]); P([-0.2, 0.01], [-0.18, 0.07], [-0.17, 0.07], [-0.185, 0.01]); P([0.06, 0.01], [0.05, 0.07], [0.065, 0.07], [0.08, 0.01]);
    x.fillStyle = body; x.beginPath(); x.ellipse(cx - L * 0.1, gy - L * 0.125, L * 0.21, L * 0.078, 0, 0, 7); x.fill(); P([0.02, 0.15], [0.46, 0.175], [0.46, 0.155], [0.04, 0.085]); P([0.43, 0.15], [0.5, 0.27], [0.53, 0.27], [0.48, 0.15]);
    x.fillStyle = band; P([-0.3, 0.115], [0.44, 0.165], [0.44, 0.158], [-0.3, 0.095]);
    x.fillStyle = '#22394a'; x.beginPath(); x.ellipse(cx - L * 0.2, gy - L * 0.145, L * 0.095, L * 0.05, -0.12, 0, 7); x.fill();
    x.fillStyle = '#2b3238'; P([-0.09, 0.2], [-0.09, 0.262], [-0.07, 0.262], [-0.07, 0.2]); P([-0.56, 0.262], [0.42, 0.262], [0.42, 0.27], [-0.56, 0.27]);
    x.lineWidth = L * 0.012; x.strokeStyle = '#2b3238'; x.beginPath(); x.arc(cx + L * 0.5, gy - L * 0.21, L * 0.06, 0, 7); x.stroke();
  } else {
    x.fillStyle = '#2b3238'; for (const a of [-0.3, 0.02]) { x.beginPath(); x.arc(cx + a * L, gy - L * 0.03, L * 0.03, 0, 7); x.fill(); } P([-0.31, 0.04], [-0.3, 0.1], [-0.285, 0.1], [-0.29, 0.04]); P([0.01, 0.04], [-0.05, 0.12], [-0.03, 0.12], [0.03, 0.04]);
    x.fillStyle = body; P([-0.42, 0.1], [-0.4, 0.165], [-0.24, 0.18], [-0.14, 0.24], [0.1, 0.24], [0.42, 0.185], [0.5, 0.18], [0.5, 0.155], [0.12, 0.09], [-0.36, 0.075]); P([0.38, 0.18], [0.47, 0.32], [0.53, 0.32], [0.5, 0.17]);
    x.fillStyle = band; P([-0.41, 0.125], [0.49, 0.17], [0.49, 0.16], [-0.41, 0.108]); P([0.45, 0.29], [0.47, 0.32], [0.53, 0.32], [0.525, 0.29]);
    x.fillStyle = '#22394a'; P([-0.23, 0.18], [-0.14, 0.232], [0.08, 0.232], [0.1, 0.185]); x.fillStyle = body; P([-0.1, 0.18], [-0.1, 0.235], [-0.085, 0.235], [-0.085, 0.18]);
    x.fillStyle = band; P([-0.2, 0.238], [-0.18, 0.262], [0.08, 0.262], [0.1, 0.238]); x.fillStyle = '#2b3238'; P([-0.445, 0.02], [-0.445, 0.24], [-0.43, 0.24], [-0.43, 0.02]);
  }
  x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.moveTo(w * 0.1, 0); x.lineTo(w * 0.24, 0); x.lineTo(w * 0.05, h); x.lineTo(-w * 0.09, h); x.fill();
}

export function buildAircenter(L, env0) {
  // הכול באריח אחד משלנו (ולא של הטרמינל): אחרת הסימונים והפרטים נעלמים לפי המרחק מהטרמינל
  const env = Object.assign(Object.create(env0), { geo: (x, z, ly) => env0.geo(AIR.doorS.x, AIR.doorS.z, ly === 'base' ? 'ground' : ly) });
  const A = AIR, G = A.G, H = A.hall, R = A.hangar, gg = (x, z) => env.geo(x, z, 'ground'), gm = (x, z) => env.geo(x, z, 'marks'), g = env.geo(H.x0, H.z0, 'walls'), board = env.signBoard;
  const yT = G + 0.1, yM = yT + 0.045;
  const sign = (cell, w, h, x, y, z, ry, em = [0.3, 0.9]) => board && board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, ry, em);
  const cell = (w, h, fn) => (board ? board.cell(w, h, fn, 512) : null);

  // ========== הקרקע: דרך גישה מהחניון, חניה, רחבת כניסה, רחבת הכלים ==========
  slab(gg(A.road.x0, A.road.z), A.road.x0 - 0.5, A.road.z - A.road.hw, A.road.x1, A.road.z + A.road.hw, yT, C.asphalt, ASP, G, C.curb, [1, 1, 0, 0]);
  for (let x = A.road.x0 + 2; x < A.road.x1 - 4; x += 6) stripe(gm(x, A.road.z), x, A.road.z, x + 3, A.road.z, 0.18, yM, N.gold);
  const F = A.forecourt;
  slab(gg(F.x0, F.z0), F.x0, A.road.z + A.road.hw, F.x1, 3370, yT, C.asphaltL, ASP, G, C.curb, [0, 1, 0, 1]);
  for (let i = 0; i < 24; i++) { const x = F.x0 + 4 + i * 2.9; if (x > F.x1 - 3) break; if (Math.abs(x - A.doorN.x) < 5) continue; stallLines(gm(x, 3366.6), { x, z: 3366.6, h: Math.PI }, 2.8, 5.2, yM); }
  slab(gg(F.x0, 3380), F.x0, 3370, F.x1, H.z0, yT + 0.05, C.pavers, PAV, G, C.curb, [1, 1, 0, 1]);
  slab(gg(A.apron.x0, A.apron.z0), A.apron.x0, H.z1, A.apron.x1, A.apron.z1, yT, col('#BDB9B1'), CON, G, C.curb, [1, 1, 0, 1]);
  slab(gg(R.x0, R.z0), R.x0 - 1, R.z0 - 1, R.x1 + 1, H.z1, yT + 0.004, col('#8f979c'), CON, G, C.curb, [1, 1, 0, 1]);

  // ========== אולם המכירה ==========
  const yW = G + H.h, seg = 24, Y = archRoof(g, H, 1.6, seg, false);
  // הקיר הדרומי, המזרחי והמערבי: פח לבן עם בסיס כחול
  const mid = (H.z0 + H.z1) / 2, D = H.z1 - H.z0, W = H.x1 - H.x0;
  g.box((H.x0 + H.x1) / 2, G, mid, W, D, H.h, 0, N.white, [K.METAL, 0, 3, 0], { noTop: true });
  g.box((H.x0 + H.x1) / 2, G, mid, W + 0.16, D + 0.16, 0.9, 0, N.navy, PL);
  g.box((H.x0 + H.x1) / 2, G + H.h - 0.7, mid, W + 0.2, D + 0.2, 0.7, 0, N.navy, PL);
  gable(g, Y, H.x0, H.x1, yW, H.z0, -1, N.white, [K.METAL, 0, 3, 0], seg); gable(g, Y, H.x0, H.x1, yW, H.z1, 1, N.white, [K.METAL, 0, 3, 0], seg);
  // חלונות הראווה בחזית: ארבעה, שניים מכל צד של הדלת, ועמודים לבנים ביניהם
  const win = [['heli', '#F2F1EC', '#F5B700', -25.4], ['plane', '#F2F1EC', '#C8312B', -12.6], ['plane', '#12293A', '#F5B700', 12.6], ['heli', '#A92E27', '#F2F1EC', 25.4]];
  for (const [k, b1, b2, u] of win) {
    const x = A.doorN.x + u, c = cell(640, 336, (q, w, h) => windowArt(q, w, h, k, b1, b2)), ww = 11.4, wh = 6;
    g.box(x, G + 1.0, H.z0 - 0.02, ww + 0.5, 0.24, wh + 0.5, 0, N.navy, PL);
    sign(c, ww, wh, x, G + 1.25 + wh / 2, H.z0 - 0.16, Math.PI, [0.38, 0.62]);
    for (const s of [-1 / 6, 1 / 6]) g.box(x + s * ww, G + 1.25, H.z0 - 0.2, 0.12, 0.1, wh, 0, N.navy, PL);
  }
  for (const u of [-32.6, -19, -6.2, 6.2, 19, 32.6]) g.box(A.doorN.x + u, G, H.z0 - 0.35, 0.7, 0.7, H.h - 0.6, 0, N.white, PL);
  // השלט הגדול, הסמל, והפס הזוהר
  const main = cell(1024, 200, (q, w, h) => { text(q, w, h, 'טורבו אוויר', 'מסוקים · מטוסים · בית ספר לטיסה', '#12293A', '#F5B700', '#CFE6F2'); airLogo(q, w * 0.09, h * 0.5, h * 0.42); airLogo(q, w * 0.91, h * 0.5, h * 0.42); });
  g.box(A.doorN.x, yW - 0.45, H.z0 - 0.5, 23.6, 0.8, 4.7, 0, N.navy, PL, { bottom: true }); sign(main, 23, 4.5, A.doorN.x, yW + 1.9, H.z0 - 0.92, Math.PI, [0.35, 1]);
  g.box(A.doorN.x, G + H.h - 0.75, H.z0 - 0.42, W - 2, 0.1, 0.12, 0, N.gold, LAMP);
  // הצד הדרומי: שני שערי הזזה גדולים מציור פח (סגורים), זכוכית עליונה ושלט אל הרחבה
  for (const u of [-20, 20]) {
    for (let i = 0; i < 4; i++) g.box(A.doorS.x + u - 9 + i * 6, G + 0.1, H.z1 + 0.08 + (i % 2) * 0.1, 5.9, 0.12, 6.6, 0, i % 2 ? N.whiteD : N.white, [K.METAL, 0, 3, 0]);
    for (let i = 0; i < 4; i++) g.box(A.doorS.x + u - 9 + i * 6, G + 4.2, H.z1 + 0.16 + (i % 2) * 0.1, 4.8, 0.1, 1.5, 0, N.glass, [K.CURTAIN, 7815, 1.6, 1]);
    g.box(A.doorS.x + u, G + 6.7, H.z1 + 0.25, 25, 0.5, 0.35, 0, N.navy, PL);
  }
  sign(cell(768, 128, (q, w, h) => text(q, w, h, 'טורבו אוויר · הכניסה מהרחבה', '', '#12293A', '#F5B700')), 12, 2, A.doorS.x, G + 7.95, H.z1 + 0.14, 0);
  solid(env, 'air-hall', H.x0, H.z0, H.x1, H.z1, yW + 1); shellTris(env, 'air-hall', H, Y, 1.6, 8, [[H.x0, H.z0, H.x1, H.z0], [H.x1, H.z0, H.x1, H.z1], [H.x1, H.z1, H.x0, H.z1], [H.x0, H.z1, H.x0, H.z0]]);
  // הרחבה שלפני הכניסה: ספסלים, עמודוני אור, דגלים
  for (const s of [-1, 1]) {
    bench(g, A.doorN.x + s * 11, yT + 0.05, H.z0 - 5, 2.4, 0); bench(g, A.doorN.x + s * 17, yT + 0.05, H.z0 - 5, 2.4, 0);
    for (let k = 0; k < 4; k++) { const z = 3373 + k * 6; g.cyl(A.doorN.x + s * 4.4, yT, z, 0.09, 0.09, 0.75, 8, C.dark, PL); g.cyl(A.doorN.x + s * 4.4, yT + 0.75, z, 0.13, 0.13, 0.17, 8, N.warm, LAMP); }
    for (let k = 0; k < 3; k++) { const x = A.doorN.x + s * (22 + k * 4); post(g, x, yT, 3376, 8.5, 0.07); g.quadAuto([x, yT + 8.3, 3376], [x + 2.1, yT + 8.15, 3376.25], [x + 2.1, yT + 6.95, 3376.25], [x, yT + 7.0, 3376], [N.navy, N.gold, N.sky][k], PL); g.quadAuto([x, yT + 7.0, 3376], [x + 2.1, yT + 6.95, 3376.25], [x + 2.1, yT + 8.15, 3376.25], [x, yT + 8.3, 3376], [N.navy, N.gold, N.sky][k], PL); }
  }
  // שלט הכוונה ליד הדרך מהחניון
  { const x = 2279, z = 3336.5; g.box(x, G, z, 0.5, 0.5, 2.2, 0, N.navy, PL); g.box(x, G + 2.2, z, 5.4, 0.36, 2.1, 0, N.navy, PL, { bottom: true });
    const c = cell(512, 192, (q, w, h) => { text(q, w, h, '← טורבו אוויר', 'אולם מכירה · האנגר · טיסות', '#12293A', '#F5B700', '#CFE6F2'); }); sign(c, 5.1, 1.9, x, G + 3.25, z + 0.2, 0); sign(cell(512, 192, (q, w, h) => { text(q, w, h, 'טורבו אוויר →', 'אולם מכירה · האנגר · טיסות', '#12293A', '#F5B700', '#CFE6F2'); }), 5.1, 1.9, x, G + 3.25, z - 0.2, Math.PI); }

  // ========== ההאנגר של השחקן: פתוח דרומה, ארבעה מקומות, אור תמיד דולק ==========
  const RY = archRoof(g, R, 1.0, 20, true), T = 0.35, rw = R.x1 - R.x0, rm = (R.x0 + R.x1) / 2, rh = R.h;
  const wallIn = col('#D5DBDE'), wallB = col('#BFC8CD');
  g.box(rm, G, R.z0 + T / 2, rw, T, rh, 0, N.white, [K.METAL, 0, 3, 0]); gable(g, RY, R.x0, R.x1, G + rh, R.z0, -1, N.white, [K.METAL, 0, 3, 0], 20); gable(g, RY, R.x0, R.x1, G + rh, R.z0 + T, 1, wallB, IN, 20);
  for (const s of [-1, 1]) { const x = s < 0 ? R.x0 + T / 2 : R.x1 - T / 2; g.box(x, G, (R.z0 + R.z1) / 2, T, R.z1 - R.z0, rh, 0, N.white, [K.METAL, 0, 3, 0]); g.box(x - s * 0.2, G, (R.z0 + R.z1) / 2, 0.06, R.z1 - R.z0 - 1, rh, 0, wallIn, IN); g.box(x - s * 0.24, G, (R.z0 + R.z1) / 2, 0.06, R.z1 - R.z0 - 1, 1.2, 0, N.navyL, IN); g.box(x, G, R.z1 - 0.3, 0.8, 0.8, rh + 0.2, 0, N.navy, PL); }
  g.box(rm, G, R.z0 + T + 0.04, rw - 1, 0.06, rh, 0, wallIn, IN); g.box(rm, G, R.z0 + T + 0.08, rw - 1, 0.06, 1.2, 0, N.navyL, IN);
  // הקיר האחורי (r4-crit-look): היה לוח לבן ריק — עמודי פלדה, פס בצבע המותג, חלונות גבוהים ומספר לכל מקום
  { const zi = R.z0 + T + 0.11; g.box(rm, G + 4.15, zi, rw - 1, 0.05, 0.42, 0, N.gold, IN, { bottom: true }); g.box(rm, G + 3.55, zi, rw - 1, 0.05, 0.6, 0, N.navyL, IN, { bottom: true });
    for (let i = 0; i <= 8; i++) { const x = R.x0 + 0.8 + ((rw - 1.6) * i) / 8; g.box(x, G, zi + 0.08, 0.34, 0.26, RY(x) - G - 0.5, 0, col('#8d979d'), IN); }
    for (const b of A.bays) for (const s of [-3.4, 0, 3.4]) { g.box(b.x + s, G + 5.25, zi + 0.02, 2.9, 0.06, 1.5, 0, col('#5e6b73'), IN); g.box(b.x + s, G + 5.35, zi + 0.05, 2.7, 0.06, 1.3, 0, col('#BFE0EE'), IN); g.box(b.x + s, G + 5.35, zi + 0.09, 0.07, 0.05, 1.3, 0, col('#5e6b73'), IN); }
    A.bays.forEach((b, i) => sign(cell(128, 128, (q, w, h) => { q.fillStyle = '#12293A'; q.fillRect(0, 0, w, h); q.fillStyle = '#F5B700'; q.font = `900 ${h * 0.8}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(i + 1), w / 2, h * 0.54); }), 1.3, 1.3, b.x + 4.6, G + 2.6, zi + 0.06, 0, [0.5, 0.8])); }
  flatRect(gg(rm, 3425), R.x0 + T, R.z0 + T, R.x1 - T, R.z1, yT + 0.012, col('#8E989E'), CON, 24);
  // קורות, מנורות, מדפי כלים
  for (let z = R.z0 + 5; z < R.z1; z += 7) { for (let i = 0; i < 10; i++) { const a = R.x0 + (rw * i) / 10, b = R.x0 + (rw * (i + 1)) / 10; g.beam(a, RY(a) - 0.25, z, b, RY(b) - 0.25, z, 0.22, col('#8d979d'), IN); } for (const q of A.bays) g.box(q.x, RY(q.x) - 0.62, z + 2.6, 5.4, 0.5, 0.1, 0, N.warm, GLOW, { bottom: true }); }
  const tools = [col('#A92E27'), col('#2B5F86'), col('#F5B700')];
  A.bays.forEach((q, i) => {
    stripe(gm(q.x - 7.3, 3427), q.x - 7.3, R.z0 + 3, q.x - 7.3, R.z1 - 0.5, 0.14, yM + 0.02, N.gold); if (i === 3) stripe(gm(q.x + 7.3, 3427), q.x + 7.3, R.z0 + 3, q.x + 7.3, R.z1 - 0.5, 0.14, yM + 0.02, N.gold);
    polyStripe(gm(q.x, 3450), [[q.x, 3416], [q.x, 3470]], 0.16, yM + 0.02, N.gold);
    paintText(gm(q.x + 5.2, 3439), String(i + 1), q.x + 5.2, 3439, 2.2, 1, 0, 0, -1, yM + 0.02, C.white);
    g.box(q.x - 3.4, G + 0.1, R.z0 + 0.9, 2.2, 0.7, 1.05, 0, tools[i % 3], IN); g.box(q.x - 0.4, G + 0.1, R.z0 + 0.9, 3.2, 0.8, 0.92, 0, col('#7d5a38'), IN); g.box(q.x - 0.4, G + 1.5, R.z0 + 0.5, 3.2, 0.08, 1.1, 0, col('#39464f'), IN); for (let k = 0; k < 5; k++) g.box(q.x - 1.6 + k * 0.6, G + 1.7, R.z0 + 0.58, 0.09, 0.06, 0.62, 0, tools[k % 3], IN); g.cyl(q.x + 3.1, G + 0.1, R.z0 + 1.0, 0.32, 0.32, 0.95, 10, tools[(i + 1) % 3], IN);
  });
  sign(cell(768, 128, (q, w, h) => { text(q, w, h, 'ההאנגר של יוסף יהודה', '', '#12293A', '#F5B700'); }), 15, 2.5, rm, G + rh + 0.9, R.z1 + 1.06, 0, [0.35, 1]);
  g.box(rm, G + rh - 0.42, R.z1 + 0.85, 15.8, 0.3, 2.7, 0, N.navy, PL, { bottom: true });
  shellTris(env, 'air-hg', R, RY, 1, 8, [[R.x0, R.z0, R.x1, R.z0], [R.x1, R.z0, R.x1, R.z1], [R.x0, R.z1, R.x0, R.z0]]);
  solid(env, 'air-hg-n', R.x0, R.z0, R.x1, R.z0 + 1.4, G + rh + 2); solid(env, 'air-hg-w', R.x0, R.z0, R.x0 + 0.5, R.z1, G + rh); solid(env, 'air-hg-e', R.x1 - 0.5, R.z0, R.x1, R.z1, G + rh);

  // ========== הרחבה: מנחתים, קו הסעה, שרוול תדלוק ==========
  for (const p of A.pads) {
    const m = gm(p.x, p.z), wh = C.white;
    disc(gg(p.x, p.z), p.x, p.z, p.r + 0.6, yT + 0.012, col('#5a6166'), CON); for (const [r, w, c] of [[p.r - 0.2, 0.35, wh], [p.r + 0.38, 0.3, N.gold]]) polyStripe(m, Array.from({ length: 49 }, (_, i) => [p.x + Math.cos((i / 48) * Math.PI * 2) * r, p.z + Math.sin((i / 48) * Math.PI * 2) * r]), w, yM + 0.02, c);
    for (const s of [-1, 1]) stripe(m, p.x + s * 1.7, p.z - 2.8, p.x + s * 1.7, p.z + 2.8, 0.75, yM + 0.016, wh); stripe(m, p.x - 1.7, p.z, p.x + 1.7, p.z, 0.75, yM + 0.016, wh);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.cyl(p.x + Math.cos(a) * (p.r + 0.95), yT, p.z + Math.sin(a) * (p.r + 0.95), 0.13, 0.1, 0.14, 6, i % 2 ? N.sky : N.warm, LAMP); }
  }
  // מועדון הטיסה (r5-fly, pads.js: ‏airport_heli ו-airport_ga): הכלים עמדו על הדשא. רחבת בטון, עיגול H, עמדת חניה, ונתיב אל ציר ההסעה
  {
    const x0 = 2544, x1 = 2614, z0 = 3446, z1 = 3480, gd = gg(2579, 3463), m = gm(2579, 3463), wh = C.white, p = { x: 2560, z: 3462, r: 7.6 }, q = { x: 2598, z: 3466 };
    slab(gd, x0, z0, x1, z1, yT, col('#BDB9B1'), CON, G, C.curb, [1, 1, 1, 1]);
    slab(gd, q.x - 6, z1, q.x + 6, L.taxi.z - 8, yT - 0.002, C.asphalt, ASP, G, C.curb, [0, 1, 0, 1]);
    disc(gd, p.x, p.z, p.r + 0.6, yT + 0.012, col('#5a6166'), CON);
    for (const [r, w, c] of [[p.r - 0.2, 0.35, wh], [p.r + 0.38, 0.3, N.gold]]) polyStripe(m, Array.from({ length: 49 }, (_, i) => [p.x + Math.cos((i / 48) * Math.PI * 2) * r, p.z + Math.sin((i / 48) * Math.PI * 2) * r]), w, yM + 0.012, c);
    for (const s of [-1, 1]) stripe(m, p.x + s * 1.7, p.z - 2.8, p.x + s * 1.7, p.z + 2.8, 0.75, yM + 0.016, wh); stripe(m, p.x - 1.7, p.z, p.x + 1.7, p.z, 0.75, yM + 0.016, wh);
    polyStripe(m, [[q.x, q.z - 6], [q.x, L.taxi.z - 8]], 0.22, yM, N.gold); stripe(m, q.x - 3, q.z - 6, q.x + 3, q.z - 6, 0.22, yM, N.gold); for (const s of [-1, 1]) stripe(m, q.x + s * 7.5, z0 + 3, q.x + s * 7.5, z1 - 2, 0.16, yM, wh);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.cyl(p.x + Math.cos(a) * (p.r + 0.95), yT, p.z + Math.sin(a) * (p.r + 0.95), 0.13, 0.1, 0.14, 6, i % 2 ? N.sky : N.warm, LAMP); }
    g.box(2579, yT, z0 + 0.6, 0.3, 0.3, 1.7, 0, N.navy, PL); g.box(2579, yT + 1.3, z0 + 0.6, 6.4, 0.2, 1.5, 0, N.navy, PL, { bottom: true }); sign(cell(512, 112, (c, w, h) => text(c, w, h, 'מועדון הטיסה', '', '#12293A', '#F5B700')), 6.1, 1.3, 2579, yT + 2.05, z0 + 0.72, 0);
  }
  // זרקורי רחבה (r4-crit-look): בלילה הרחבה הייתה שחורה. פנסים על קצה הגג של האולם וההאנגר ועל שני עמודים במועדון — בשכבת כתמי האור הקיימת
  for (const [x, z, r, h] of [[2292, H.z1 + 1.7, 27, 9.1], [2318, H.z1 + 1.7, 27, 9.6], [2344, H.z1 + 1.7, 27, 9.1], [2377, R.z1 + 1.1, 27, 8.4], [2407, R.z1 + 1.1, 27, 8.4], [2569.5, 3447.2, 27, 9], [2606, 3447.2, 27, 9]]) {
    if (z > 3446) { post(g, x, yT, z, 9, 0.09); } g.box(x, G + h - 0.1, z, 1.1, 0.45, 0.22, 0, N.warm, LAMP, { bottom: true }); g.box(x, G + h + 0.12, z, 1.2, 0.5, 0.08, 0, C.dark, PL, { bottom: true });
    if (env.spots) env.spots.push([x, z + 0.3, r, 0xe8f0ff, 0.75, 0, h - 0.15]);
  }
  // קו ההסעה מההאנגר אל הציר, וממנו ימינה ושמאלה
  const yellow = N.gold, zL = 3490; polyStripe(gm(2392, zL), [[2294, zL], [2414.5, zL]], 0.22, yM, yellow); for (const q of A.bays) stripe(gm(q.x, 3480), q.x, 3470, q.x, zL, 0.16, yM, yellow);
  for (const s of [-1, 1]) polyStripe(gm(2354, 3510), filletPath([[2354, zL], [2354, L.taxi.z], [2354 + s * 40, L.taxi.z]], 22, 2).map((p) => [p.x, p.z]), 0.25, s < 0 ? yM + 0.001 : yM, yellow);
  dashed(gm(2354, 3508), 2340, 3508.5, 2368, 3508.5, 0.2, yM + 0.002, C.red, 1.2, 0.8);
  // עמדת התדלוק: מכל, משאבה, צינור
  { const x = 2424.6, z = 3466; block(g, x - 1.6, z - 4, x + 1.6, z + 4, yT, 0.25, C.concrete, PL); g.box(x, yT + 0.5, z, 2.1, 6.4, 2.1, 0, N.white, MET); g.box(x - 1.07, yT + 1.35, z, 0.04, 6.2, 0.35, 0, C.red, PL); g.box(x - 1.4, yT + 0.25, z + 3.2, 0.5, 0.8, 1.5, 0, C.red, PL); g.box(x - 1.67, yT + 1.1, z + 3.2, 0.04, 0.5, 0.35, 0, col('#CFE6F2'), GLOW); for (const s of [-1, 1]) bollard(g, x - 2.1, yT, z + s * 4.4); solid(env, 'air-fuel', x - 1.6, z - 4, x + 1.6, z + 4, G + 2.9);
    sign(cell(256, 96, (q, w, h) => text(q, w, h, 'דלק תעופתי', '', '#C8312B', '#ffffff')), 2.6, 0.98, x - 1.1, yT + 2.1, z - 1.2, -Math.PI / 2); }
  // קונוסים בפינות הרחבה
  for (const [x, z] of [[2286, 3508], [2286, 3444], [2356, 3444], [2426, 3508]]) { g.cyl(x, yT, z, 0.26, 0.05, 0.72, 10, col('#E8682B'), PL); g.box(x, yT, z, 0.6, 0.6, 0.05, 0, col('#E8682B'), PL); }
  return { door: A.doorN };
}

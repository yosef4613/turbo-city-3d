// הטרמינל מבפנים — שלב 2: הגאומטריה הקבועה של צד הנחיתה. נבנה בכניסה לטרמינל ומשתחרר ביציאה (כמו האולם).
//   lower — מפלס הנחיתות (רצפה, תקרה, קירות, ביקורת גבולות, אולם הכבודה (הגוף של 3 הסרטים, ההזנות, העגלות), המכס, אולם היוצאים,
//           חדר הצוות וחדר העובדים) · esc — המדרגות הנעות ושולי הבארות (נראות משני המפלסים)
//   colliders עם מפלס (lv 1 — מפלס הנחיתות; lv 0 — מעקות הבארות באולם) · spots עם y ו-lv · signs (אטלס צד הנחיתה) · dyn (לוחות חיים)
// r4-gfx-inside2: הכול ב-createSurfBuilder (material.js) — חומר interior_surf, מידות פאה, צל מגע; האור במפה האפויה (build.js · bakeTerminal).
import { SURF as S, createSurfBuilder, fixtures, BAGS } from '../material.js';
import { LOW, ZB, XBC, XCUS, XCDIV, ZPRE, LOWER_Y } from './plan.js';

const C = {
  steel: '#a9b0b5', dark: '#2a2e33', black: '#121416', mullion: '#737b82', wood: '#9a6c42', woodDark: '#5d3f28', oak: '#b58a5a', slab: '#3a3733',
  stone: '#c0b39c', stoneDark: '#776b5c', wall: '#cfc7b8', ceil: '#cbc5ba', floor: '#a89f90', floorBag: '#a09a90', brass: '#a8823f', carpet: '#34465c',
  green: '#1e7a34', red: '#a3161b', rubber: '#1c1e21', locker: '#5f7488', booth: '#1f3750',
};

/** מלבן פחות חור (מלבן) → עד 4 מלבנים [x0,z0,x1,z1] */
export function rectMinus(r, h) {
  const [x0, z0, x1, z1] = r;
  if (h.x1 <= x0 || h.x0 >= x1 || h.z1 <= z0 || h.z0 >= z1) return [r];
  const out = [];
  if (h.z0 > z0) out.push([x0, z0, x1, h.z0]);
  if (h.z1 < z1) out.push([x0, h.z1, x1, z1]);
  const za = Math.max(z0, h.z0), zb = Math.min(z1, h.z1);
  if (h.x0 > x0) out.push([x0, za, h.x0, zb]);
  if (h.x1 < x1) out.push([h.x1, za, x1, zb]);
  return out;
}
const minusAll = (r, holes) => { let L = [r]; for (const h of holes) L = L.flatMap((q) => rectMinus(q, h)); return L.filter((q) => q[2] - q[0] > 1e-3 && q[3] - q[1] > 1e-3); };

/** up — הבונה של האולם (build.js): גב שלטי הכיוון של המפלס העליון נכנס לרשת שלו */
export function buildArrivals(P, A, up) {
  const Y = LOWER_Y, HC = LOW.h;
  const B = createSurfBuilder({ y0: Y, f: 0, cap: 65536 });   // מפלס הנחיתות — אטום (y יחסי לרצפת המפלס)
  const Gb = createSurfBuilder({ y0: Y, cap: 2048 });          // מפלס הנחיתות — זכוכית
  const E = createSurfBuilder({ y0: 0, f: 1, cap: 8192 });     // המדרגות הנעות ושולי הבארות (y מוחלט)
  const Eg = createSurfBuilder({ cap: 2048 });                 // זכוכית המעקות
  const F = fixtures(B);
  const signs = [], dyn = [], segs = [], boxes = [], cams = [], lamps = [], spots = [], days = [];

  // ---------- עזרים ----------
  const bench = (x, z, yaw, w = 3.2) => { at(x, 0, z, yaw, () => { for (let i = 0; i < 3; i++) box(-w / 2, 0.42, -0.2 + i * 0.16, w / 2, 0.47, -0.06 + i * 0.16, C.wood, S.wood, { bot: true, ao: 0.4 }); for (let i = 0; i < 2; i++) box(-w / 2, 0.6 + i * 0.17, -0.27, w / 2, 0.74 + i * 0.17, -0.23, C.wood, S.wood, { ao: 0 }); for (const e of [-w / 2 + 0.3, w / 2 - 0.3]) { box(e - 0.04, 0, -0.22, e + 0.04, 0.42, 0.24, '#3a3e43', S.metal, { skip: 't' }); box(e - 0.03, 0.42, -0.25, e + 0.03, 0.93, -0.2, '#3a3e43', S.metal, { ao: 0 }); } }); const l = Math.abs(Math.cos(yaw)) > 0.7; block(x - (l ? w / 2 : 0.3), z - (l ? 0.3 : w / 2), x + (l ? w / 2 : 0.3), z + (l ? 0.3 : w / 2)); };
  const { box, bx, flat, at } = B;
  const block = (x0, z0, x1, z1, lv = 1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, lv });
  const tall = (x0, z0, x1, z1, top = 9) => cams.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, top, lv: 1 }); // רק למצלמה
  const wallSeg = (ax, az, x1, z1, t = 0.2, lv = 1) => segs.push([ax, az, x1, z1, t / 2, lv]);
  const sign = (cell, x, y, z, w, h, face, glow = 1) => signs.push({ cell, x, y: Y + y, z, w, h, face, glow });
  const lamp = (x, z, I = 0.7, r = 6, o = {}) => lamps.push({ x, z, I, r, f: 0, w: 0.4, d: 0.4, h: 3, ...o });
  const spot = (kind, x, z, yaw, tag, extra = {}) => spots.push({ kind, x, z, yaw, tag, y: Y, lv: 1, ...extra });
  const gbox = (x0, y0, z0, x1, y1, z1) => Gb.box(x0, y0, z0, x1, y1, z1, '#ffffff', 0, { skip: 'b' });
  const gx = (x0, x1, y0, y1, z) => Gb.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], '#ffffff', 0, { flat: true });
  const gz = (z0, z1, y0, y1, x) => Gb.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [-1, 0, 0], '#ffffff', 0, { flat: true });
  const planter = (x, z, s = 1) => { F.palm(x, z, s); block(x - 0.7 * s, z - 0.7 * s, x + 0.7 * s, z + 0.7 * s); tall(x - 1.4 * s, z - 1.4 * s, x + 1.4 * s, z + 1.4 * s, 2.7 * s); };
  // שלט תלוי מהתקרה (שני צדדים או צד אחד), עם לוח אחורי ומוטות
  const hang = (cell, x, y, z, w, h, faces = ['n', 's'], axis = 'x') => {
    const t = 0.12, W = w / 2 + 0.08, Hh = h / 2 + 0.08;
    if (axis === 'x') box(x - W, y - Hh, z - t, x + W, y + Hh, z + t, C.black, S.paint, { bot: true }); else box(x - t, y - Hh, z - W, x + t, y + Hh, z + W, C.black, S.paint, { bot: true });
    for (const f of faces) { const o = t + 0.015; sign(cell, x + (f === 'e' ? o : f === 'w' ? -o : 0), y, z + (f === 's' ? o : f === 'n' ? -o : 0), w, h, f); }
    for (const d of [-w / 2 + 0.3, w / 2 - 0.3]) { const px = axis === 'x' ? x + d : x, pz = axis === 'x' ? z : z + d; B.beam([px, y + Hh, pz], [px, HC, pz], 0.035, C.steel, S.metal); }
  };
  // תמונה של העיר (cityart.js): מסגרת פליז על לוח עץ, ומנורת תמונה. face — לאן היא פונה; (x, z) — על פני הקיר
  const pic = (kind, x, y, z, w, h0, face) => {
    const h = w / 2.55; void h0; // יחס אחד לכל התמונות — תא אחד לכל תמונה באטלס
    const n = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face], W = w / 2 + 0.1, Hh = h / 2 + 0.1, bar = (o0, o1, y0, y1, g, c, k) => { const a = n[0] * o0, b = n[0] * o1, d = n[1] * o0, e = n[1] * o1; if (n[1]) box(x - g, y0, z + Math.min(d, e), x + g, y1, z + Math.max(d, e), c, k, { bot: true, ao: 0 }); else box(x + Math.min(a, b), y0, z - g, x + Math.max(a, b), y1, z + g, c, k, { bot: true, ao: 0 }); };
    bar(0, 0.05, y - Hh, y + Hh, W, C.brass, S.gold); bar(0.05, 0.06, y - h / 2 - 0.02, y + h / 2 + 0.02, w / 2 + 0.02, C.black, S.paint); sign('pic-' + kind, x + n[0] * 0.07, y, z + n[1] * 0.07, w, h, face, 1);
    bar(0.1, 0.22, y + Hh + 0.12, y + Hh + 0.18, w * 0.3, C.dark, S.metal); bar(0.12, 0.2, y + Hh + 0.1, y + Hh + 0.12, w * 0.29, '#ffe9c6', S.glow); lamp(x + n[0] * 0.8, z + n[1] * 0.8, 0.45, 3.4, { w: n[1] ? w * 0.7 : 0.3, d: n[1] ? 0.3 : w * 0.7, h: 3 });
  };
  // קיר עבה (קופסה) עם פאנל תחתון, והתנגשות
  const wall = (x0, z0, x1, z1, c = C.wall, h = HC, k = S.plaster) => { tall(x0, z0, x1, z1); box(x0, 0, z0, x1, h, z1, c, k, { skip: 't' }); box(x0 - 0.015, 0, z0 - 0.015, x1 + 0.015, 0.14, z1 + 0.015, C.slab, S.marble, { ao: 0 }); block(x0, z0, x1, z1); };
  function wallX(z, xa, xb, gaps, c = C.wall, t = 0.24, k = S.plaster) {
    let x = xa;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0]).concat([[xb, xb]])) {
      if (a > x + 1e-3) wall(x, z - t / 2, a, z + t / 2, c, HC, k);
      if (b > a) box(a, 2.7, z - t / 2, b, HC, z + t / 2, c, k, { bot: true });
      x = Math.max(x, b);
    }
  }
  function wallZ(x, za, zb, gaps, c = C.wall, t = 0.24, k = S.plaster) {
    let z = za;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0]).concat([[zb, zb]])) {
      if (a > z + 1e-3) wall(x - t / 2, z, x + t / 2, a, c, HC, k);
      if (b > a) box(x - t / 2, 2.7, a, x + t / 2, HC, b, c, k, { bot: true });
      z = Math.max(z, b);
    }
  }
  function seatRow(x0, z, n, face, tag) { F.seats(x0, z, n, face, { seat: '#3f6472', alt: '#8a5a34' }); for (let i = 0; i < n; i++) spot('sit', x0 + 0.62 * (i + 0.5), z + face * 0.02, face > 0 ? Math.PI : 0, tag); block(x0, z - 0.32, x0 + n * 0.62, z + 0.32); }
  // כיסא: yaw — הסיבוב של הבונה הקודם (גב ב-‎+z המקומי) → הגב של F.chair ב-‎-z
  const chair = (x, z, yaw, c = '#2b4a5e', k = S.leather) => F.chair(x, z, yaw + Math.PI, c, k);

  // ================= רצפה, תקרה, קירות חיצוניים =================
  const laid = [];
  function floor(x0, z0, x1, z1, color, k) { let parts = [[x0, z0, x1, z1]]; for (const h of laid) parts = parts.flatMap((r) => rectMinus(r, h)); for (const r of parts) if (r[2] - r[0] > 1e-3 && r[3] - r[1] > 1e-3) flat(r[0], r[1], r[2], r[3], 0, color, k); laid.push({ x0, z0, x1, z1 }); }
  const Rm = A.rooms;
  floor(27, 9.1, 37, 14.5, '#53677f', S.carpet); floor(26.8, 8.9, 37.2, 14.7, '#1e2c3d', S.carpet); floor(Rm.crew.x0, 5.52, Rm.crew.x1, ZB - 0.12, C.carpet, S.carpet); floor(Rm.staff.x0, 5.52, Rm.staff.x1, ZB - 0.12, '#97a19f', S.tile);
  for (const r of [Rm.wcBag, Rm.wcArr]) floor(r.x0, r.z0, r.x1, r.z1, '#97a19f', S.tile);
  floor(152, ZB + 0.4, 154, ZPRE + 2, '#2a8a45', S.epoxy); floor(165, ZB + 0.4, 167, ZPRE + 2, '#a8302c', S.epoxy);
  for (const c of A.carousels) { floor(c.x - 4.6, c.z0 - 4.9, c.x + 4.6, c.z1 + 4.4, '#73777a', S.polish); floor(c.x - 4.72, c.z0 - 5.02, c.x + 4.72, c.z1 + 4.52, '#d9a72a', S.paint); }
  floor(97, 9.6, 113, ZB, '#7d5737', S.planks);
  // הציר של הנוסע הנוחת: שביל אבן בהיר עם שוליים כהים — מהביקורת דרך הסרטים, לפני המכס, ובאולם היוצאים אל דלתות המוניות
  const path = (x0, z0, x1, z1) => { floor(x0, z0, x1, z1, '#c0b7a7', S.polish); floor(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, C.brass, S.gold); };
  path(69, 19.3, 137.2, 21.9); path(134, 22, 137.2, 47.8); path(137.3, 45, 162, 47.8); path(155, 6.6, 159, 17); path(122, 5, 154.9, 7.8); path(42, 36.9, 62.2, 40);
  floor(45, 21, 62.4, 38, '#8b8274', S.polish);
  floor(LOW.x0, LOW.z0, 68, 5.4, '#8b9391', S.tile);                       // מסדרון הצוות
  floor(LOW.x0, ZB, LOW.x1, LOW.z1, C.floorBag, S.polish); floor(68, LOW.z0, LOW.x1, ZB, C.floor, S.polish); flat(LOW.x0, LOW.z0, LOW.x1, LOW.z1, -0.03, C.floor, S.paint);
  const ceilHoles = Object.values(A.wells);
  for (const r of minusAll([LOW.x0, LOW.z0, LOW.x1, LOW.z1], ceilHoles)) flat(r[0], r[1], r[2], r[3], HC, C.ceil, S.plaster, false);
  const ex = A.exitTaxi, XW = [[LOW.x0, LOW.z1, LOW.x1, LOW.z1, [0, 0, -1]], [LOW.x0, LOW.z0, LOW.x0, LOW.z1, [1, 0, 0]], [LOW.x1, LOW.z0, LOW.x1, LOW.z1, [-1, 0, 0]], [LOW.x0, LOW.z0, ex.x - ex.w / 2, LOW.z0, [0, 0, 1]], [ex.x + ex.w / 2, LOW.z0, LOW.x1, LOW.z0, [0, 0, 1]]];
  for (const [ax, az, x1, z1, n] of XW) {
    const Q = (y0, y1, c, k, o) => B.wall(ax + n[0] * (o && o.d || 0), az + n[2] * (o && o.d || 0), x1 + n[0] * (o && o.d || 0), z1 + n[2] * (o && o.d || 0), y0, y1, c, k, n, o);
    Q(0, 2.6, C.stone, S.stone); Q(2.6, HC, C.wall, S.plaster); Q(2.55, 2.68, C.woodDark, S.wood, { d: 0.02 }); Q(0, 0.14, C.slab, S.marble, { d: 0.02 });
  }
  B.wall(ex.x - ex.w / 2, LOW.z0, ex.x + ex.w / 2, LOW.z0, 3.2, HC, C.wall, S.plaster, [0, 0, 1]);
  // תקרה: פסי אור ארוכים, צלעות עץ באולם הכבודה ובאולם היוצאים
  const roomOf = (x, z) => (z < 5.4 && x < 68 ? [LOW.x0, LOW.z0, 68, 5.4] : z < ZB && x < 44.3 ? [LOW.x0, 5.4, 44.3, ZB] : z < ZB && x < 68 ? [44.3, 5.4, 68, ZB] : z < ZB ? [68, LOW.z0, LOW.x1, ZB] : x > XCUS && z < ZPRE ? (x < XCDIV ? [XCUS, ZB, XCDIV, ZPRE] : [XCDIV, ZB, LOW.x1, ZPRE]) : [LOW.x0, ZB, LOW.x1, LOW.z1]);
  for (let x = 24; x <= 172; x += 8) for (const z of [3.7, 8.6, 14.5, 21.5, 27.5, 33.5, 40, 46.5]) {
    if (ceilHoles.some((h) => x + 4 > h.x0 && x - 4 < h.x1 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
    box(x - 4, HC - 0.05, z - 0.1, x + 4, HC - 0.005, z + 0.1, '#fff0d4', S.glow, { bot: true, skip: 'tew' }); lamp(x, z, 0.5, 6.5, { w: 7.9, d: 0.2, h: 3.8, room: roomOf(x, z) });
  }
  for (let x = 70; x < 150; x += 2) for (const [za, zb] of [[ZB + 0.2, LOW.z1 - 0.1], [LOW.z0 + 0.1, ZB - 0.2]]) { if (za < 5 && ((x > 86.5 && x < 105.5) || x < 87)) continue; box(x - 0.04, HC - 0.5, za, x + 0.04, HC - 0.14, zb, C.oak, S.wood, { bot: true, skip: 'tns' }); }

  // ================= אזור הנחיתה (מתחתית מדרגות A) וביקורת גבולות =================
  wallX(ZB, LOW.x0, LOW.x1, [A.customs.doorsG, A.customs.doorsR]);
  box(LOW.x0, 0.14, ZB + 0.12, 62, 2.2, ZB + 0.16, C.wood, S.rib, { g: 1 });
  box(32, 2.3, ZB + 0.12, 54, 4.7, ZB + 0.22, '#0d2f37', S.carpaint, { bot: true }); box(32, 2.22, ZB + 0.12, 54, 2.3, ZB + 0.26, '#c9a24a', S.gold, { bot: true });
  sign('arr-welcome', 43, 3.5, ZB + 0.24, 21, 2.2, 's', 1.2);
  planter(20.75, 18.95); planter(20.75, 49.2); planter(38, 49.25);
  // הקו: תאים (4 מ' ביניהם) ושערים אוטומטיים; קירות בין הפתחים
  const bx0 = XBC - 1.1, bx1 = XBC + 1.5;
  let zc = ZB + 0.12;
  const closeTo = (z) => { if (z > zc + 0.05) { box(bx0 + 0.4, 0, zc, bx1 - 0.4, 2.4, z, C.stone, S.stone); box(bx0 + 0.36, 2.4, zc, bx1 - 0.36, 2.5, z, C.dark, S.metal, { bot: true }); block(bx0 + 0.4, zc, bx1 - 0.4, z); wallSeg(XBC, zc, XBC, z, 0.4); } };
  for (const b of A.booths) {
    const z0 = b.z - 1.1, z1 = b.z + 1.1;
    closeTo(z0);
    // התא: בסיס כחול עם לוחות עץ, משטח אבן, זכוכית במסגרת, גג עם פס אור
    box(bx0 + 0.06, 0, z0 + 0.06, bx1 - 0.06, 0.1, z1 - 0.06, '#1d1f22', S.metal); box(bx0, 0.1, z0, bx1, 1.12, z1, C.booth, S.carpaint);
    box(bx0 - 0.025, 0.2, z0 + 0.1, bx0, 1.0, z1 - 0.1, C.wood, S.rib, { g: 1, ao: 0 }); box(bx0 + 0.1, 0.2, z1, bx1 - 0.1, 1.0, z1 + 0.02, C.wood, S.rib, { g: 1, ao: 0 });
    box(bx0 - 0.08, 1.12, z0 - 0.06, bx1 + 0.06, 1.19, z1 + 0.06, C.slab, S.marble, { bot: true, ao: 0 });
    gz(z0, z1, 1.2, 2.3, bx0 + 0.02); gx(bx0, bx1, 1.2, 2.3, z1 - 0.02); gx(bx0, bx1, 1.2, 2.3, z0 + 0.02);
    for (const px of [bx0, bx1]) for (const pz of [z0, z1]) box(px - 0.035, 1.19, pz - 0.035, px + 0.035, 2.3, pz + 0.035, C.steel, S.chrome, { skip: 'tb' });
    box(bx0 - 0.15, 2.3, z0 - 0.1, bx1 + 0.05, 2.52, z1 + 0.1, C.dark, S.metal, { bot: true }); box(bx0 - 0.1, 2.27, z0, bx0 + 0.02, 2.3, z1, b.crew ? '#c79af0' : '#ffe2ae', S.glow, { bot: true });
    F.monitor(bx0 + 0.7, 1.19, b.z - 0.3, Math.PI / 2); bx(bx0 + 0.32, 1.19, b.z + 0.45, 0.2, 0.1, 0.16, '#a5303a', S.leather); bx(bx0 + 0.3, 1.19, b.z + 0.1, 0.26, 0.03, 0.18, '#17181a', S.glass);
    box(bx0 - 0.4, 0.95, z1 + 0.06, bx0 + 0.6, 1.0, z1 + 0.3, C.slab, S.marble, { bot: true });        // מדף לדרכון בנתיב
    block(bx0 - 0.4, z1, bx0 + 0.6, z1 + 0.3);
    sign(b.crew ? 'bc-crew' : 'bc-' + (b.i + 1), XBC + 0.2, 2.75, z0 - 0.06, 1.8, 0.42, 'n', 1.2);
    block(bx0, z0, bx1, z1); wallSeg(XBC, z0, XBC, z1, 0.6);
    spot('worker', XBC + 0.8, b.z, -Math.PI / 2, 'bc');
    for (let q = 0; q < 3; q++) spot('queue', XBC - 1.6 - q * 1.1, z1 + 0.6, Math.PI / 2, 'bc');
    zc = z1 + 1.25;  // הנתיב
    lamp(XBC - 0.6, b.z, 0.4, 3.4, { w: 0.3, d: 2 });
  }
  // ארונית שער אוטומטי: גוף מעוגל, מסך, קורא דרכונים, חץ ירוק
  const egate = (za, zb) => {
    box(XBC - 1.14, 0, za + 0.04, XBC + 1.14, 0.12, zb - 0.04, '#1d1f22', S.metal); box(XBC - 1.2, 0.12, za, XBC + 1.2, 0.98, zb, '#cbc8bf', S.carpaint); box(XBC - 1.22, 0.98, za - 0.02, XBC + 1.22, 1.05, zb + 0.02, '#2a2e33', S.glass, { ao: 0 });
    for (const zz of [za - 0.006, zb + 0.006]) box(XBC - 1.0, 0.72, zz - 0.004, XBC + 1.0, 0.77, zz + 0.004, '#57d27a', S.glow, { ao: 0 });
    box(XBC - 1.21, 0.24, za + 0.12, XBC - 1.2, 0.9, zb - 0.12, '#22272c', S.glass, { ao: 0 }); { const m = (za + zb) / 2; for (const e of [-1, 1]) B.beam([XBC - 1.22, 0.57 + e * 0.13, m - 0.12], [XBC - 1.22, 0.57, m + 0.12], 0.045, '#57d27a', S.glow); }
    F.monitor(XBC - 0.85, 1.05, (za + zb) / 2 - 0.15, -Math.PI / 2, 0.4, 0.34, '#7fd0ff'); bx(XBC - 0.6, 1.05, (za + zb) / 2 + 0.35, 0.3, 0.05, 0.22, '#17181a', S.glass); bx(XBC - 0.6, 1.1, (za + zb) / 2 + 0.35, 0.2, 0.006, 0.12, '#57d27a', S.glow);
    box(XBC + 0.94, 1.05, (za + zb) / 2 - 0.05, XBC + 1.04, 1.7, (za + zb) / 2 + 0.05, C.steel, S.chrome); box(XBC + 0.9, 1.7, (za + zb) / 2 - 0.12, XBC + 1.06, 1.94, (za + zb) / 2 + 0.12, '#57d27a', S.glow, { bot: true });
  };
  for (const e of A.egates) {
    const zl = 40.6 + e.i * 2.2;           // תחילת הנתיב
    closeTo(zl);
    const za = zl + 1.0, zb = za + 1.2;
    egate(za, zb);
    block(XBC - 1.2, za, XBC + 1.2, zb); wallSeg(XBC - 1.2, za, XBC + 1.2, za, 0.1); wallSeg(XBC - 1.2, zb, XBC + 1.2, zb, 0.1);
    zc = zb;
  }
  if (zc < LOW.z1) { closeTo(LOW.z1); }
  egate(39.4, 40.6); block(XBC - 1.2, 39.4, XBC + 1.2, 40.6);   // ארונית לפני השער הראשון (מימין לנתיב 1)
  box(XBC - 1.24, 2.45, 42.0, XBC - 1.12, 3.15, 46.8, C.dark, S.metal, { bot: true }); for (const z of [42.1, 46.7]) box(XBC - 1.22, 3.15, z - 0.04, XBC - 1.14, HC, z + 0.04, C.steel, S.metal);
  sign('bc-egates', XBC - 1.25, 2.8, 44.4, 4.6, 0.6, 'w', 1.2);
  // קורה מוארת מעל כל התאים עם השלט הגדול
  box(XBC - 1.5, 3.25, 21.6, XBC - 1.15, 4.35, 38.8, '#14324a', S.carpaint, { bot: true }); box(XBC - 1.54, 3.18, 21.6, XBC - 1.1, 3.25, 38.8, '#ffe2ae', S.glow, { bot: true }); for (const z of [22, 30.2, 38.4]) box(XBC - 1.36, 4.35, z - 0.05, XBC - 1.28, HC, z + 0.05, C.steel, S.metal); sign('bc-main', XBC - 1.52, 3.8, 30.2, 13.5, 0.92, 'w', 1.2); lamp(XBC - 2, 30.2, 0.75, 5, { w: 0.4, d: 16, h: 3.4 });
  hang('ops:S15J-WAY-12', XBC - 9, 3.7, 30, 6.8, 1.0, ['w', 'e'], 'z');
  // תור מתפתל לתאים (סרטים בין עמודים)
  for (let r = 0; r < 5; r++) {
    const z = 22.5 + r * 3, a = r % 2 ? 46 : 48.4, b = r % 2 ? 58.6 : 61;
    for (let x = a; x <= b + 1e-3; x += (b - a) / 4) F.post(x, z);
    box(a, 0.86, z - 0.01, b, 0.925, z + 0.01, '#1f5aa6', S.fabric, { bot: true });
    block(a, z - 0.06, b, z + 0.06);
  }
  for (let k = 0; k < 12; k++) spot('queue', 59.6 - (k % 6) * 1.5, 24 + Math.floor(k / 6) * 3, k < 6 ? Math.PI / 2 : -Math.PI / 2, 'bcq'); // תור אחרי תור, קרוב לתאים
  hang('ops:S15-PLATE-TERMINAL-BAGS', 45, 3.6, 39, 5.4, 0.8, ['w'], 'z');

  // ================= אולם הכבודה =================
  // עגלות במתקנים
  for (const t of A.trolleys.slice(0, 2)) {
    for (let z = t.z0; z <= t.z1; z += 0.42) F.trolley(t.x, z, 0);
    for (const e of [-0.42, 0.42]) B.beam([t.x + e, 0.08, t.z0 - 0.5], [t.x + e, 0.08, t.z1 + 0.5], 0.05, C.steel, S.chrome);
    box(t.x - 0.45, 0, t.z0 - 0.62, t.x + 0.45, 1.2, t.z0 - 0.52, '#b02a2a', S.carpaint);
    block(t.x - 0.35, t.z0 - 0.6, t.x + 0.35, t.z1 + 0.5);
  }
  sign('arr-trolley', A.trolleys[0].x + 0.42, 1.55, A.trolleys[0].z0 - 0.4, 1.6, 0.42, 'e', 1.1); box(A.trolleys[0].x + 0.34, 1.2, A.trolleys[0].z0 - 1.22, A.trolleys[0].x + 0.41, 1.78, A.trolleys[0].z0 + 0.42, '#7a1c1c', S.carpaint, { bot: true });
  // הסרטים: שפת נירוסטה מלוטשת, פגוש גומי, מסלול גומי, ואי באמצע עם מדרגה מוארת
  for (const c of A.carousels) {
    const { x, z0, z1, r } = c, R0 = r - 0.62, R1 = r + 0.62, seg = 14;
    // טבעת "אצטדיון": דופן אנכית חיצונית/פנימית + שפה עליונה
    const ring = (rad, wd, yb, yt, col, k) => {
      for (const s of [-1, 1]) box(x + s * rad - wd / 2, yb, z0, x + s * rad + wd / 2, yt, z1, col, k, { skip: 'ns', ao: yb < 0.01 ? 0.9 : 0 });
      for (const [zc0, sg] of [[z0, -1], [z1, 1]]) for (let i = 0; i < seg; i++) {
        const a0 = sg * i / seg * Math.PI, a1 = sg * (i + 1) / seg * Math.PI, pt = (q, a, y) => [x + Math.cos(a) * q, y, zc0 + Math.sin(a) * q], am = (a0 + a1) / 2, n = [Math.cos(am), 0, Math.sin(am)], ri = rad - wd / 2, ro = rad + wd / 2;
        const [b0, b1] = sg > 0 ? [a1, a0] : [a0, a1];
        B.quad(pt(ro, b0, yb), pt(ro, b1, yb), pt(ro, b1, yt), pt(ro, b0, yt), n, col, k, { flat: true }); B.quad(pt(ri, b1, yb), pt(ri, b0, yb), pt(ri, b0, yt), pt(ri, b1, yt), [-n[0], 0, -n[2]], col, k, { flat: true }); B.quad(pt(ro, b0, yt), pt(ro, b1, yt), pt(ri, b1, yt), pt(ri, b0, yt), [0, 1, 0], col, k, { flat: true });
      }
    };
    ring(R1 + 0.06, 0.1, 0, 0.1, '#17181a', S.rubber); ring(R1 + 0.05, 0.12, 0.1, 0.4, '#b9c0c5', S.chrome); ring(R1 + 0.06, 0.18, 0.4, 0.48, '#1c1e21', S.rubber);
    ring(R0 - 0.04, 0.1, 0.36, 0.52, '#b9c0c5', S.chrome);
    // תחתית מסלול הלוחות (בין השפות)
    for (const s of [-1, 1]) box(x + s * r - 0.62, 0, z0, x + s * r + 0.62, 0.34, z1, C.rubber, S.rubber, { skip: 'nsew' });
    for (const zc0 of [z0, z1]) B.lathe(x, 0, zc0, [[R1, 0.34], [0, 0.34]], 22, C.rubber, S.rubber, { ao: 0 });
    // האי: בסיס כהה, מדרגה מוארת, משטח אבן ועציצים נמוכים
    const isl = (rad, y0, y1, col, k) => { box(x - rad, y0, z0, x + rad, y1, z1, col, k, { skip: 'ns' }); for (const zc0 of [z0, z1]) B.lathe(x, 0, zc0, [[rad, y0], [rad, y1], [0, y1]], 22, col, k, { ao: 0 }); };
    isl(R0 - 0.09, 0.34, 0.62, '#3b4147', S.metal); isl(R0 - 0.16, 0.62, 0.66, '#ffe2ae', S.glow); isl(R0 - 0.12, 0.66, 0.74, '#7d6c57', S.stone);
    // אדנית לאורך האי: שפת אבן, אדמה, שרכים וצמחי עלים; באמצע — עמוד מואר עם מספר הסרט לכל הכיוונים
    box(x - 0.72, 0.74, z0 + 0.4, x + 0.72, 1.0, z1 - 0.4, '#8f8371', S.stone, { ao: 0 }); box(x - 0.62, 1.0, z0 + 0.5, x + 0.62, 1.012, z1 - 0.5, '#3a2c20', S.fabric, { ao: 0 });
    for (let i = 0; i < 13; i++) { const zz = z0 + 1.0 + i * (z1 - z0 - 2.0) / 12; if (Math.abs(zz - (z0 + z1) / 2) < 1) continue; F.fern(x + (i % 2 ? 0.22 : -0.22), 1.0, zz, i % 3 === 1 ? 1.1 : 0.95, i * 3 + c.n, i % 3 === 1 ? 1 : 0); }
    { const zm = (z0 + z1) / 2; box(x - 0.42, 0.74, zm - 0.42, x + 0.42, 3.0, zm + 0.42, '#15304a', S.carpaint, { bot: true, ao: 0 }); box(x - 0.46, 3.0, zm - 0.46, x + 0.46, 3.08, zm + 0.46, C.brass, S.gold, { bot: true, ao: 0 }); box(x - 0.45, 1.88, zm - 0.45, x + 0.45, 1.93, zm + 0.45, '#ffe2ae', S.glow, { bot: true, ao: 0 });
      for (const [f, ox, oz] of [['n', 0, -0.435], ['s', 0, 0.435], ['e', 0.435, 0], ['w', -0.435, 0]]) sign('arr-num-' + c.n, x + ox, 2.46, zm + oz, 0.8, 0.95, f, 1.2); }
    // טבעת אור תלויה מעל הסרט, בצורת הסרט
    { const yy = 4.55, rr = r + 0.1, arc = (zc0, sg) => { for (let i = 0; i < 12; i++) { const a0 = sg * i / 12 * Math.PI, a1 = sg * (i + 1) / 12 * Math.PI; B.beam([x + Math.cos(a0) * rr, yy, zc0 + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, yy, zc0 + Math.sin(a1) * rr], 0.13, '#fff0d4', S.glow); B.beam([x + Math.cos(a0) * rr, yy + 0.12, zc0 + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, yy + 0.12, zc0 + Math.sin(a1) * rr], 0.2, C.dark, S.metal); } };
      for (const s of [-1, 1]) { box(x + s * rr - 0.065, yy - 0.065, z0, x + s * rr + 0.065, yy + 0.03, z1, '#fff0d4', S.glow, { bot: true }); box(x + s * rr - 0.1, yy + 0.03, z0, x + s * rr + 0.1, yy + 0.22, z1, C.dark, S.metal, { ao: 0 }); lamp(x + s * rr, (z0 + z1) / 2, 0.42, 4.5, { w: 0.13, d: z1 - z0, h: 3.6 }); for (const zz of [z0 + 1, z1 - 1]) B.beam([x + s * rr, yy + 0.2, zz], [x + s * rr, HC, zz], 0.03, C.steel, S.metal); }
      arc(z0, -1); arc(z1, 1); lamp(x, z0 - rr, 0.35, 4, { w: 3, d: 0.2, h: 3.6 }); lamp(x, z1 + rr, 0.35, 4, { w: 3, d: 0.2, h: 3.6 }); }
    // עגלות עם מזוודות ליד הסרט
    for (const [ox, oz, yw, k] of [[-4.0, 3.2, 0.5, 0], [3.9, 9.5, -2.4, 3], [-3.9, 12.6, 2.2, 5]]) { const X = x + ox, Z = z0 + oz; F.trolley(X, Z, yw); at(X, 0, Z, yw, () => { F.suitcase(0, 0.2, -0.02, Math.PI / 2, BAGS[(c.n * 3 + k) % 8], 1, true); F.suitcase(0.02, 0.45, 0, Math.PI / 2 + 0.1, BAGS[(c.n * 5 + k + 2) % 8], 0.86, true); }); block(X - 0.45, Z - 0.45, X + 0.45, Z + 0.45); }
    { const q = R1 + 0.12; block(x - q, z0, x + q, z1); for (const [zz, e] of [[z0, -1], [z1, 1]]) for (let i = 0; i < 6; i++) { const a = q * i / 6, b = q * (i + 1) / 6, h = Math.sqrt(q * q - ((a + b) / 2) ** 2); block(x - h, Math.min(zz + e * a, zz + e * b), x + h, Math.max(zz + e * a, zz + e * b)); } } // הקצוות עגולים — גם ההתנגשות
    // ההזנה: מסוע משופע מהפתח בקיר (z=50, גובה 2.1) עד הקצה הדרומי
    const fz0 = z1 + R1 - 0.2, fz1 = LOW.z1 - 0.1, fy0 = 0.72, fy1 = 2.1;
    for (const s of [-1, 1]) {
      const X0 = x + s * 0.62, X1 = x + s * 0.72, sd = (px, nn) => { const q = [[px, fy0 - 0.35, fz0], [px, fy1 - 0.35, fz1], [px, fy1 + 0.18, fz1], [px, fy0 + 0.18, fz0]]; if (nn > 0) B.quad(q[1], q[0], q[3], q[2], [1, 0, 0], '#b9c0c5', S.chrome); else B.quad(q[0], q[1], q[2], q[3], [-1, 0, 0], '#b9c0c5', S.chrome); };
      sd(X1, s); sd(X0, -s); const xa = Math.min(X0, X1), xb = Math.max(X0, X1); B.quad([xa, fy0 + 0.18, fz0], [xa, fy1 + 0.18, fz1], [xb, fy1 + 0.18, fz1], [xb, fy0 + 0.18, fz0], [0, 1, -0.2], '#1c1e21', S.rubber);
    }
    B.quad([x - 0.72, fy0 - 0.35, fz0], [x + 0.72, fy0 - 0.35, fz0], [x + 0.72, fy1 - 0.35, fz1], [x - 0.72, fy1 - 0.35, fz1], [0, -1, 0], '#6b7278', S.metal);
    for (const t of [0.35, 0.75]) { const zz = fz0 + (fz1 - fz0) * t, yy = fy0 + (fy1 - fy0) * t; for (const s of [-1, 1]) { box(x + s * 0.55 - 0.05, 0, zz - 0.05, x + s * 0.55 + 0.05, yy - 0.35, zz + 0.05, C.steel, S.metal); box(x + s * 0.55 - 0.12, 0, zz - 0.12, x + s * 0.55 + 0.12, 0.02, zz + 0.12, C.dark, S.metal); } }
    block(x - 0.7, fz0, x + 0.7, fz1); tall(x - 0.75, fz0 + 1.5, x + 0.75, fz1, 2.3);
    // הפתח בקיר: מסגרת צהובה־שחורה, וילון גומי (רצועות)
    box(x - 0.75, fy1 - 0.4, LOW.z1 - 0.1, x + 0.75, fy1 + 0.85, LOW.z1 - 0.02, '#0b0c0d', S.rubber, { bot: true });
    for (const e of [-1, 1]) box(x + e * 0.85 - 0.1, fy1 - 0.5, LOW.z1 - 0.2, x + e * 0.85 + 0.1, fy1 + 0.95, LOW.z1 - 0.02, '#c99a2e', S.carpaint, { bot: true }); box(x - 0.95, fy1 + 0.8, LOW.z1 - 0.2, x + 0.95, fy1 + 0.98, LOW.z1 - 0.02, '#c99a2e', S.carpaint, { bot: true });
    for (let i = 0; i < 8; i++) box(x - 0.6 + i * 0.15, fy1 - 0.3, LOW.z1 - 0.2, x - 0.47 + i * 0.15, fy1 + 0.8, LOW.z1 - 0.18, i % 2 ? '#26292d' : '#1b1d20', S.rubber);
    box(x - 1.3, fy1 + 1.05, LOW.z1 - 0.16, x + 1.3, fy1 + 1.6, LOW.z1 - 0.04, '#14324a', S.carpaint, { bot: true });
    sign('arr-beltno-' + c.n, x, fy1 + 1.33, LOW.z1 - 0.18, 2.4, 0.5, 'n', 1.2);
    // הלוח מעל הקצה הצפוני (חי)
    const bz = z0 - R1 - 0.9;
    box(x - 1.5, 2.6, bz - 0.1, x + 1.5, 4.1, bz + 0.1, C.black, S.paint, { bot: true }); box(x - 1.56, 2.54, bz - 0.12, x + 1.56, 2.6, bz + 0.12, C.steel, S.chrome, { bot: true });
    for (const d of [-1.2, 1.2]) B.beam([x + d, 4.1, bz], [x + d, HC, bz], 0.05, C.steel, S.metal);
    dyn.push({ cell: 'belt-' + c.n, x, y: Y + 3.35, z: bz - 0.115, w: 2.86, h: 1.36, face: 'n', glow: 1.4, dynamic: true });
    dyn.push({ cell: 'belt-' + c.n, x, y: Y + 3.35, z: bz + 0.115, w: 2.86, h: 1.36, face: 's', glow: 1.4, dynamic: true });
    // נוסעים שמחכים למזוודה לאורך הסרט (חלק עם עגלה)
    let k = 0;
    for (let z = z0 + 0.6; z <= z1 - 0.4; z += 2.1) for (const s of [-1, 1]) {
      spot('bagwait', x + s * (R1 + 0.75), z + (s > 0 ? 0.9 : 0), s > 0 ? -Math.PI / 2 : Math.PI / 2, 'belt-' + c.n, { belt: c.n, carry: (k++ % 4 === 1) ? 'trolley' : null });
    }
    lamp(x, (z0 + z1) / 2, 0.3, 4, { w: 1, d: z1 - z0, h: 3 });
  }
  // קירות אולם הכבודה: תמונות גדולות של העיר במסגרת פליז, עם פס אור מעל כל תמונה
  pic('bridge', 97, 3.35, LOW.z1, 7.2, 2.7, 'n'); pic('marina', 119, 3.35, LOW.z1, 7.2, 2.7, 'n'); pic('cable', 76.5, 3.35, LOW.z1, 5.4, 2.7, 'n'); pic('night', 133.4, 3.35, LOW.z1, 5.4, 2.7, 'n');
  pic('old', 78, 3.1, ZB + 0.12, 7.2, 2.8, 's'); pic('port', 97, 3.1, ZB + 0.12, 7.2, 2.8, 's'); pic('fields', 119, 3.1, ZB + 0.12, 7.2, 2.8, 's');
  hang('ops:S15J-WAY-23', 70.5, 3.6, 34, 6.4, 0.9, ['w', 'e'], 'z');
  // עמודים באולם הכבודה
  for (const x of [98, 120]) for (const z of [26, 40]) { B.lathe(x, 0, z, [[0.5, 0, C.slab, S.marble], [0.5, 0.14, C.stoneDark, S.stone], [0.47, 0.16, C.stoneDark, S.stone], [0.47, 2.2, C.steel, S.chrome], [0.5, 2.22, C.steel, S.chrome], [0.5, 2.3], [0.42, 2.32], [0.42, HC - 0.5], [0.8, HC]], 14, '#d3cabb', S.plaster); block(x - 0.45, z - 0.45, x + 0.45, z + 0.45); tall(x - 0.5, z - 0.5, x + 0.5, z + 0.5); }
  F.bin(74.2, 33.2, Math.PI / 2); block(73.9, 32.55, 74.5, 33.85); F.bin(131.6, 48.9, Math.PI); block(130.9, 48.6, 132.3, 49.3);
  // אבידות ומציאות / דיווח על כבודה (בקצה הסרטים)
  {
    const d = A.lostBag;
    F.desk(d.x, d.z - 0.12, d.w, 0.65, Math.PI, { panel: '#566573', body: '#3a444d' }); F.monitor(d.x - 1.2, 1.05, d.z - 0.05, 0); F.monitor(d.x + 1.4, 1.05, d.z - 0.05, 0);
    box(d.x - d.w / 2, 2.2, LOW.z1 - 0.2, d.x + d.w / 2, 3.0, LOW.z1 - 0.1, '#14324a', S.carpaint, { bot: true });
    sign('ops:S15J-COUNTER-2', d.x, 2.6, LOW.z1 - 0.22, d.w - 0.3, 0.6, 'n', 1.2);
    for (let i = 0; i < 6; i++) F.suitcase(d.x - 2.3 + i * 0.9, 0, LOW.z1 - 0.3, 0.1 * (i % 3 - 1), BAGS[(i * 5 + 1) % 8], 0.9 + (i % 3) * 0.1);
    block(d.x - d.w / 2, d.z - 0.45, d.x + d.w / 2, d.z + 0.2); tall(d.x - d.w / 2, d.z - 0.5, d.x + d.w / 2, LOW.z1, 3);
    spot('worker', d.x, d.z + 0.75, 0, 'lostbag'); lamp(d.x, d.z, 0.45, 4, { w: 4, d: 0.2 });
  }
  room(Rm.wcBag, 'w', { wc: true });
  hang('ops:S15J-WAY-10', Rm.wcBag.x0 - 2.5, 3.5, 21.2, 3.0, 0.75, ['w', 'e'], 'z');

  // ================= המכס =================
  wallZ(XCUS, ZB, LOW.z1, [[ZPRE, LOW.z1]]);
  box(XCUS - 0.18, 0.14, 24.4, XCUS - 0.12, 2.5, ZPRE - 0.2, C.wood, S.rib, { g: 1 });
  box(XCUS - 0.2, 2.6, 26, XCUS - 0.12, 4.4, 38, '#0e2a1c', S.carpaint, { bot: true });
  sign('arr-customs', XCUS - 0.22, 3.5, 32, 11.4, 1.6, 'w', 1.2);
  // מול המכס: ספסל, מכונות, עציצים ותמונה; קיר השירותים — חיפוי עץ מבחוץ
  F.vending(149.36, 25.4, -Math.PI / 2, { body: '#a5303a' }); F.vending(149.36, 26.6, -Math.PI / 2, { pal: ['#e0a23a', '#7a4f9e', '#c2672a', '#3f8a4a'], pw: 0.13 }); block(148.9, 24.9, 149.9, 27.1); tall(148.9, 24.8, 150, 27.2, 2);
  planter(149.1, 29.2); for (const z of [32.4, 37.2]) { bench(149.1, z, -Math.PI / 2, 3.2); }
  pic('sunset', XCUS - 0.12, 3.5, 41.2, 4.6, 2.0, 'w');
  for (const [a, b] of [[Rm.wcBag.x0 - 0.1, Rm.wcBag.x1 + 0.2]]) { box(a, 0.14, Rm.wcBag.z1 + 0.1, b, 2.6, Rm.wcBag.z1 + 0.15, C.wood, S.rib, { g: 1 }); box(a, 2.6, Rm.wcBag.z1 + 0.1, b, 2.68, Rm.wcBag.z1 + 0.18, C.brass, S.gold, { bot: true }); box(a, 2.68, Rm.wcBag.z1 + 0.1, b, HC, Rm.wcBag.z1 + 0.13, C.wall, S.plaster); }
  for (const [a, b] of [[18.4, 20.0], [22.0, 24.1]]) { box(Rm.wcBag.x0 - 0.15, 0.14, a, Rm.wcBag.x0 - 0.1, 2.6, b, C.wood, S.rib, { g: 1 }); box(Rm.wcBag.x0 - 0.13, 2.6, a, Rm.wcBag.x0 - 0.1, HC, b, C.wall, S.plaster); }
  pic('cable', 143.6, 3.95, Rm.wcBag.z1 + 0.14, 5.6, 2.0, 's');
  // הנתיב הירוק: דלפק של שוטר המכס, תמונות ועציץ. האדום: תמונה
  F.desk(160.4, 30, 2.6, 0.8, -Math.PI / 2, { panel: '#1e5a34', pk: S.carpaint, body: '#2c3338' }); F.monitor(160.5, 1.05, 30.4, Math.PI / 2); block(160, 28.7, 160.8, 31.3);
  pic('port', XCUS + 0.12, 3.2, 24.6, 5.2, 2.4, 'e'); pic('bridge', XCUS + 0.12, 3.2, 35, 7.2, 2.4, 'e'); planter(150.86, 41.6); planter(150.86, 20.4); pic('fields', LOW.x1, 3.7, 22.6, 5.2, 2.0, 'w'); pic('old', LOW.x1, 3.7, 40.4, 5.2, 2.0, 'w'); planter(175.24, 41.8);
  // המחיצה בין הנתיבים (עד גובה 2.6, זכוכית מעליה)
  box(XCDIV - 0.1, 0, ZB, XCDIV + 0.1, 1.0, ZPRE, C.stone, S.stone); box(XCDIV - 0.1, 1.0, ZB, XCDIV + 0.1, 2.6, ZPRE, C.wood, S.wood); box(XCDIV - 0.13, 2.6, ZB, XCDIV + 0.13, 2.66, ZPRE, C.steel, S.chrome); gz(ZB, ZPRE, 2.66, HC - 0.3, XCDIV);
  block(XCDIV - 0.1, ZB, XCDIV + 0.1, ZPRE); tall(XCDIV - 0.1, ZB, XCDIV + 0.1, ZPRE); wallSeg(XCDIV, ZB, XCDIV, ZPRE, 0.2);
  hang('ops:S15J-WAY-14', 156.5, 3.4, ZPRE, 6.0, 1.0, ['s', 'n']);
  hang('ops:S15J-WAY-15', 169.5, 3.4, ZPRE, 6.0, 1.0, ['s', 'n']);
  // הנתיב האדום: שולחן בדיקה עם מזוודה פתוחה, שני שוטרי מכס, נוסע שנעצר
  {
    const t = A.customs.table, sz = (t.z0 + t.z1) / 2;
    for (let z = t.z0 + 0.3; z <= t.z1; z += 1.88) for (const e of [-0.9, 0.9]) box(t.x + e - 0.05, 0, z - 0.05, t.x + e + 0.05, 0.8, z + 0.05, '#6b7278', S.metal);
    box(t.x - 1.0, 0.8, t.z0, t.x + 1.0, 0.86, t.z1, '#8d959b', S.metal, { bot: true, ao: 0.75 }); box(t.x - 0.95, 0.86, t.z0 + 0.05, t.x + 0.95, 0.9, t.z1 - 0.05, '#aab1b6', S.chrome, { ao: 0 }); box(t.x - 0.9, 0.25, t.z0 + 0.2, t.x + 0.9, 0.29, t.z1 - 0.2, '#6b7278', S.metal, { ao: 0.5 });
    box(t.x - 0.32, 0.9, sz - 0.42, t.x + 0.32, 1.08, sz + 0.42, '#2a5f8f', S.rib); box(t.x - 0.28, 1.08, sz - 0.38, t.x + 0.28, 1.09, sz + 0.38, '#cfc4ae', S.fabric);        // מזוודה פתוחה
    box(t.x + 0.32, 1.02, sz - 0.42, t.x + 0.46, 1.62, sz + 0.42, '#2a5f8f', S.rib, { leanX: 0.18 });
    for (let i = 0; i < 6; i++) bx(t.x - 0.17 + (i % 3) * 0.17, 1.09, sz - 0.18 + Math.floor(i / 3) * 0.34, 0.15, 0.06 + (i % 2) * 0.04, 0.26, ['#a5303a', '#e6e2d8', '#33373d', '#c99a2e', '#2f6b45', '#5f4a78'][i], S.fabric);
    F.suitcase(t.x, 0.9, t.z1 - 1.4, 0.2, BAGS[5], 1, true); F.monitor(t.x + 0.6, 0.9, t.z0 + 1.0, Math.PI / 2);
    box(t.x + 1.4, 0, t.z0 + 1, t.x + 2.4, 0.5, t.z0 + 2.4, '#6b7278', S.metal); box(t.x + 1.4, 0.5, t.z0 + 1, t.x + 2.4, 1.2, t.z0 + 2.4, '#cbc8bf', S.carpaint); box(t.x + 1.39, 0.62, t.z0 + 1.35, t.x + 1.4, 1.08, t.z0 + 2.05, '#0b0c0d', S.rubber); // מכונת שיקוף קטנה
    block(t.x - 1.0, t.z0, t.x + 1.0, t.z1); block(t.x + 1.4, t.z0 + 1, t.x + 2.4, t.z0 + 2.4);
    spot('worker', t.x + 1.7, sz - 2.2, -Math.PI / 2, 'cus'); spot('worker', t.x + 1.7, sz + 2.0, -Math.PI / 2, 'cus');
    spot('stand', t.x - 1.5, sz, Math.PI / 2, 'cusred');
    lamp(t.x, sz, 0.4, 4, { w: 0.4, d: 8 });
  }
  spot('worker', XCDIV - 1.4, 30, -Math.PI / 2, 'cus');
  // דלתות המכס (זכוכית, הזזה — פתוחות למחצה)
  for (const [a, b] of [A.customs.doorsG, A.customs.doorsR]) {
    const m = (a + b) / 2;
    box(a - 0.2, 0, ZB - 0.25, a, 2.7, ZB + 0.25, C.wood, S.wood); box(b, 0, ZB - 0.25, b + 0.2, 2.7, ZB + 0.25, C.wood, S.wood);
    box(a - 0.2, 2.7, ZB - 0.28, b + 0.2, 3.04, ZB + 0.28, C.wood, S.wood, { bot: true, g: 0 }); box(a, 2.67, ZB - 0.2, b, 2.7, ZB - 0.12, '#ffe2ae', S.glow, { bot: true });
    for (const [p, q, zz] of [[a, a + (m - a) * 0.45, ZB - 0.1], [m + (b - m) * 0.55, b, ZB + 0.1]]) { gx(p, q, 0.1, 2.62, zz); box(p, 0.02, zz - 0.03, q, 0.1, zz + 0.03, C.steel, S.chrome); block(p, zz - 0.05, q, zz + 0.05); const ee = p === a ? q : p; box(ee - 0.03, 0.1, zz - 0.03, ee + 0.03, 2.65, zz + 0.03, C.steel, S.chrome); }
    box(a + 0.3, 0.004, ZB - 1.2, b - 0.3, 0.014, ZB + 1.2, '#2d2f31', S.carpet, { ao: 0 });
    box(m - 1.68, 3.06, ZB - 0.27, m + 1.68, 3.64, ZB - 0.12, C.black, S.paint, { bot: true }); sign('arr-exitdoor', m, 3.35, ZB - 0.285, 3.2, 0.5, 'n', 1.2);
  }

  // ================= אולם היוצאים =================
  // מעקה מקבלי הפנים
  {
    const rl = A.greet.rail;
    for (let i = 0; i + 1 < rl.length; i++) {
      const [ax, az] = rl[i], [x2, z2] = rl[i + 1];
      const n = Math.ceil(Math.hypot(x2 - ax, z2 - az) / 1.5);
      for (let k = 0; k <= n; k++) { const t = k / n; B.lathe(ax + (x2 - ax) * t, 0, az + (z2 - az) * t, [[0.09, 0], [0.09, 0.02], [0.03, 0.03], [0.03, 1.0]], 8, C.steel, S.chrome); }
      B.beam([ax, 1.02, az], [x2, 1.02, z2], 0.07, C.woodDark, S.wood);
      if (ax === x2) gz(Math.min(az, z2), Math.max(az, z2), 0.15, 0.9, ax); else gx(Math.min(ax, x2), Math.max(ax, x2), 0.15, 0.9, az);
      wallSeg(ax, az, x2, z2, 0.12);
    }
    // מקבלי הפנים: לאורך המעקה המזרחי (מביטים מזרחה אל דלתות המכס) ולאורך המעקה הצפוני (מביטים צפונה)
    let k = 0;
    for (let z = 10.9; z <= 17; z += 1.15) { const kid = k % 4 === 2; spot(kid ? 'kidgreet' : 'greet', 149.25, z, Math.PI / 2, 'greet', { carry: kid ? null : 'sign', sign: k++ }); }
    for (let x = 123; x <= 148.5; x += 1.25) { const kid = k % 4 === 2; spot(kid ? 'kidgreet' : 'greet', x, 11.25, 0, 'greet', { carry: kid ? null : 'sign', sign: k++ }); }
  }
  // לוח הנחיתות (הלוח החי של האולם — גם כאן)
  {
    const b = A.board, BY = 3.66;   // התחתית מעל הראש
    box(b.x - b.w / 2 - 0.2, BY - b.h / 2 - 0.12, b.z - 0.18, b.x + b.w / 2 + 0.2, BY + b.h / 2 + 0.1, b.z + 0.18, C.black, S.paint, { bot: true }); box(b.x - b.w / 2 - 0.26, BY - b.h / 2 - 0.18, b.z - 0.22, b.x + b.w / 2 + 0.26, BY - b.h / 2 - 0.12, b.z + 0.22, C.steel, S.chrome, { bot: true });
    dyn.push({ cell: 'board', x: b.x, y: Y + BY, z: b.z - 0.2, w: b.w, h: b.h, face: 'n', glow: 1.4, dynamic: true });
    dyn.push({ cell: 'board', x: b.x, y: Y + BY, z: b.z + 0.2, w: b.w, h: b.h, face: 's', glow: 1.4, dynamic: true });
    box(b.x - 2.2, BY + b.h / 2 + 0.1, b.z - 0.12, b.x + 2.2, BY + b.h / 2 + 0.46, b.z + 0.12, '#10161e', S.paint);
    sign('ops:S15J-FIDS-09', b.x, BY + b.h / 2 + 0.28, b.z - 0.135, 3.2, 0.33, 'n', 1.3);
    sign('ops:S15J-FIDS-09', b.x, BY + b.h / 2 + 0.28, b.z + 0.135, 3.2, 0.33, 's', 1.3);
  }
  // יציאה לתחנת המוניות: דלתות זכוכית בקיר הצפוני, ומאחוריהן אור היום של המדרכה
  {
    const x0 = ex.x - ex.w / 2, x1 = ex.x + ex.w / 2, z = LOW.z0;
    for (const [a, b] of [[x0 - 0.3, x0], [x1, x1 + 0.3]]) box(a, 0, z - 0.3, b, 3.2, z + 0.25, C.wood, S.wood); box(x0 - 0.3, 3.0, z - 0.3, x1 + 0.3, 3.4, z + 0.25, C.wood, S.wood, { bot: true, g: 0 });
    // כנפי הזכוכית: נפתחות באמת (shared/slide_doors.js, index.js)
    // בחוץ: מדרכה, כביש ותחנת המוניות מול השמיים
    B.solid(() => { flat(x0 - 6, z - 9, x1 + 6, z - 0.3, 0, '#a9a69d', S.asphalt); flat(x0 - 6, z - 16, x1 + 6, z - 9, -0.08, '#4a4c50', S.asphalt); B.quad([x0 - 6, -0.1, z - 16], [x1 + 6, -0.1, z - 16], [x1 + 6, 7, z - 16], [x0 - 6, 7, z - 16], [0, 0, 1], '#ffffff', S.sky, { flat: true }); for (const e of [-1, 1]) B.quad(e < 0 ? [x0 - 6, -0.1, z - 0.3] : [x1 + 6, -0.1, z - 16], e < 0 ? [x0 - 6, -0.1, z - 16] : [x1 + 6, -0.1, z - 0.3], e < 0 ? [x0 - 6, 7, z - 16] : [x1 + 6, 7, z - 0.3], e < 0 ? [x0 - 6, 7, z - 0.3] : [x1 + 6, 7, z - 16], [-e, 0, 0], '#ffffff', S.sky, { flat: true });
      for (let i = 0; i < 3; i++) { const X = x0 + 0.4 + i * 4.2; at(X, -0.05, z - 11, 0, () => { box(-1.9, 0.25, -0.8, 1.9, 0.75, 0.8, '#d9b02a', S.asphalt, { bot: true, ao: 0 }); box(-1.1, 0.75, -0.7, 1.0, 1.28, 0.7, '#26323c', S.asphalt, { ao: 0 }); box(-0.95, 1.28, -0.62, 0.85, 1.32, 0.62, '#d9b02a', S.asphalt, { ao: 0 }); bx(0, 1.32, 0, 0.4, 0.14, 0.2, '#ffe9a0', S.glow); for (const e of [-1.2, 1.2]) box(e - 0.32, 0, 0.72, e + 0.32, 0.6, 0.84, '#17181a', S.asphalt, { ao: 0 }); }); } });
    floor(x0 + 0.3, z + 0.2, x1 - 0.3, z + 2.6, '#2d2f31', S.carpet); box(x0 + 0.3, 0.003, z + 0.3, x1 - 0.3, 0.012, z + 2.5, '#2d2f31', S.carpet, { ao: 0 });
    days.push([x0, z + 0.05, x1, z + 0.05, 0, 1, { f: 0, depth: 3.2, I: 0.6, sun: 0.4, len: 3, sill: 0.1 }]);
    hang('ops:S15J-WAY-07', ex.x, 3.65, z + 1.6, 7.6, 0.85, ['s', 'n']);
    wallSeg(x0, z + 0.05, x1, z + 0.05, 0.2);
  }
  // דלפק השכרת רכב · מוניות, כספומט
  {
    const r = A.rental;
    F.desk(r.x, r.z + 0.4, r.w, 0.8, 0, { panel: '#b8641f', pk: S.carpaint, body: '#3a3e43' }); for (const e of [-2.2, 1.6]) F.monitor(r.x + e, 1.05, r.z + 0.35, Math.PI);
    box(r.x - r.w / 2, 2.0, LOW.z0 + 0.04, r.x + r.w / 2, 3.0, LOW.z0 + 0.2, '#14324a', S.carpaint, { bot: true }); box(r.x - r.w / 2, 1.93, LOW.z0 + 0.04, r.x + r.w / 2, 2.0, LOW.z0 + 0.22, '#ffb765', S.glow, { bot: true });
    sign('ops:S15J-COUNTER-1', r.x, 2.5, LOW.z0 + 0.22, r.w - 0.4, 0.8, 's', 1.2);
    block(r.x - r.w / 2, LOW.z0, r.x + r.w / 2, r.z + 0.8);
    spot('worker', r.x - 1.5, LOW.z0 + 0.6, Math.PI, 'rental2'); spot('worker', r.x + 1.8, LOW.z0 + 0.6, Math.PI, 'rental2');
    const ax = 147, z = LOW.z0;
    box(ax - 0.5, 0, z + 0.05, ax + 0.5, 0.9, z + 0.98, '#22496e', S.carpaint); box(ax - 0.5, 0.9, z + 0.05, ax + 0.5, 2.05, z + 0.72, '#22496e', S.carpaint); box(ax - 0.34, 1.12, z + 0.72, ax + 0.34, 1.6, z + 0.76, '#15171a', S.paint); box(ax - 0.28, 1.18, z + 0.76, ax + 0.28, 1.54, z + 0.77, '#8fcaf2', S.glow); box(ax - 0.38, 0.9, z + 0.72, ax + 0.38, 0.95, z + 1.04, C.steel, S.chrome); box(ax - 0.84, 2.05, z + 0.05, ax + 0.84, 2.5, z + 0.92, '#16304a', S.carpaint, { bot: true });
    block(ax - 0.5, LOW.z0, ax + 0.5, LOW.z0 + 1.0);
    sign('arr-atm', ax, 2.3, LOW.z0 + 0.95, 1.6, 0.36, 's', 1.1);
  }
  // אולם היוצאים: תמונות לאורך שני הקירות, דוכן פרחים למקבלי הפנים, מכונות, עציצים ועגלות ליד היציאה
  pic('marina', 132.6, 4.0, LOW.z0, 4.6, 2.0, 's'); pic('bridge', 153.4, 3.95, LOW.z0, 5.6, 2.2, 's'); pic('night', 161, 3.95, LOW.z0, 5.6, 2.2, 's'); pic('cable', 168.6, 3.95, LOW.z0, 5.6, 2.2, 's'); pic('sunset', 112, 3.95, LOW.z0, 5.6, 2.2, 's');
  pic('port', 121, 3.4, ZB - 0.12, 6.2, 2.4, 'n'); pic('old', 130, 3.4, ZB - 0.12, 6.2, 2.4, 'n'); pic('sunset', 139, 3.4, ZB - 0.12, 6.2, 2.4, 'n'); pic('marina', LOW.x1, 3.2, 10, 7.2, 2.8, 'w');
  box(114, 0.14, ZB - 0.18, 149.8, 1.15, ZB - 0.12, C.wood, S.rib, { g: 1 }); box(114, 1.15, ZB - 0.2, 149.8, 1.2, ZB - 0.12, C.brass, S.gold, { bot: true });
  F.flowers(141.5, 16.7, Math.PI); block(139.9, 15.9, 143.1, 17.6); tall(139.8, 15.8, 143.2, 17.8, 2.7); sign('arr-flowers', 141.5, 2.78, 15.92, 2.6, 0.42, 'n', 1.1); box(140.1, 2.54, 15.94, 142.9, 3.02, 16.0, '#2a5a3a', S.carpaint, { bot: true });
  F.vending(156.4, LOW.z0 + 0.5, 0, { body: '#a5303a' }); F.vending(157.6, LOW.z0 + 0.5, 0, { pal: ['#e0a23a', '#7a4f9e', '#c2672a', '#3f8a4a'], pw: 0.13 }); block(155.8, LOW.z0, 158.2, LOW.z0 + 1.0); tall(155.8, LOW.z0, 158.2, LOW.z0 + 1, 2); planter(151, 2.7, 0.9); planter(164, 2.7, 0.9); planter(175.24, 2.8); planter(175.24, 16.4); planter(145.4, 17.2, 0.8);
  { const t = A.trolleys[2]; for (let x = t.x0; x <= t.x1; x += 0.4) F.trolley(x, 3.1, Math.PI / 2); for (const e of [-0.42, 0.42]) B.beam([t.x0 - 0.6, 0.08, 3.1 + e], [t.x1 + 0.6, 0.08, 3.1 + e], 0.05, C.steel, S.chrome); block(t.x0 - 0.7, 2.7, t.x1 + 0.6, 3.5); }
  // קפה הנחיתות: דלפק לאורך הקיר הדרומי של האולם, שולחנות לפניו
  {
    const cx0 = 98, cx1 = 112, z = ZB - 0.12, xc = (cx0 + cx1) / 2;
    box(cx0, 0, z - 0.3, cx1, 4.2, z, '#5a3d28', S.rib, { g: 1 }); box(cx0 - 0.1, 4.2, z - 2.3, cx1 + 0.1, 4.34, z, '#3b2a1d', S.wood, { bot: true }); box(cx0 + 0.2, 4.17, z - 2.2, cx1 - 0.2, 4.2, z - 2.1, '#ffe2ae', S.glow, { bot: true });
    F.desk(xc, z - 1.7, cx1 - cx0 - 0.1, 0.85, Math.PI, { panel: '#6b4529', body: '#3b2a1d', n: 12 });
    F.rack(xc - 3, z - 0.52, 4.4, Math.PI, { h: 1.7, lv: 3, d: 0.36, y: 1.0, pal: ['#6d4326', '#c9b28a', '#8a2f2a', '#3b5a48'], pw: 0.14, frame: '#3b2a1d' }); F.rack(xc + 3, z - 0.52, 4.4, Math.PI, { h: 1.7, lv: 3, d: 0.36, y: 1.0, pal: ['#d8cbb0', '#7d5734', '#a5752f'], pw: 0.1, frame: '#3b2a1d' });
    sign('arr-cafe', xc, 3.55, z - 0.32, 7, 1.0, 'n', 1.2);
    bx(xc - 3.4, 1.05, z - 1.65, 0.86, 0.46, 0.5, '#b9bfc3', S.chrome); bx(xc - 3.4, 1.51, z - 1.65, 0.9, 0.05, 0.54, '#8a2f2a', S.carpaint); for (let i = 0; i < 6; i++) B.cyl(xc - 2.7 + (i % 3) * 0.11, 1.05 + Math.floor(i / 3) * 0.09, z - 1.7, 0.045, 0.085, '#efe7d6', S.tile, 7);
    Gb.box(xc + 0.6, 1.05, z - 2.05, xc + 4.4, 1.6, z - 1.35, '#ffffff', 0, { skip: 'b' }); box(xc + 0.55, 1.6, z - 2.08, xc + 4.45, 1.64, z - 1.32, '#2a1d14', S.wood, { bot: true }); for (let i = 0; i < 14; i++) B.lathe(xc + 0.85 + i * 0.255, 1.06, z - 1.72, [[0.06, 0], [0.1, 0.03], [0.08, 0.075], [0, 0.09]], 6, ['#c98a45', '#5a3018', '#e8d7b9'][Math.floor(i / 3) % 3], S.fabric, { ao: 0 });
    block(cx0, z - 2.15, cx1, z);
    spot('worker', cx0 + 5, z - 0.8, 0, 'arrcafe');
    for (let x = 97.5; x < 114; x += 4.2) {
      const tz = 13.6;
      F.roundTable(x, tz); B.cyl(x - 0.2, 0.75, tz + 0.1, 0.045, 0.09, '#efe7d6', S.tile, 8);
      for (const [dx, yaw] of [[-0.95, -Math.PI / 2], [0.95, Math.PI / 2]]) { F.chair(x + dx, tz, -yaw, '#8a5a34'); spot('sit', x + dx * 0.98, tz, -yaw, 'arrcafe', { table: true }); }
      block(x - 1.3, tz - 0.6, x + 1.3, tz + 0.6);
    }
    lamp(xc, z - 2, 0.6, 5, { w: 12, d: 0.3, room: [68, LOW.z0, LOW.x1, ZB] });
  }
  // ספסלי עץ לאורך הקירות (כבודה ואולם היוצאים), עם עציץ בקצה
  for (const [x, z, yaw] of [[80, 49.2, Math.PI], [101, 49.2, Math.PI], [124, 49.2, Math.PI], [160, 2.6, 0], [168, 2.6, 0]]) {
    at(x, 0, z, yaw, () => { for (let i = 0; i < 3; i++) box(-1.6, 0.42, -0.24 + i * 0.165, 1.6, 0.47, -0.1 + i * 0.165, C.wood, S.wood, { bot: true, ao: 0.4 }); for (const e of [-1.3, 1.3]) box(e - 0.04, 0, -0.22, e + 0.04, 0.42, 0.22, '#3a3e43', S.metal, { skip: 't' }); });
    block(x - 1.6, z - 0.28, x + 1.6, z + 0.28);
  }
  // מושבי המתנה ליד הלוח
  seatRow(116.5, 15.4, 16, -1, 'arrseat');
  seatRow(116.5, 16.9, 16, 1, 'arrseat'); block(116.5, 17, 126.4, ZB);
  planter(114.5, 4.2); planter(134, 7); planter(71.5, 15.5); F.bin(133, 16.6, Math.PI); block(132.3, 16.35, 133.7, 16.85);
  hang('ops:S15J-WAY-19', 96, 3.7, 6.2, 7.2, 0.85, ['n', 's']);
  hang('ops:S15J-WAY-16', 70.5, 3.6, 3.7, 3.6, 0.8, ['e', 'w'], 'z');
  hang('ops:S15J-WAY-13', 80, 3.6, 7.8, 3.0, 0.75, ['n', 's']);
  hang('ops:S15J-WAY-17', 150, 3.7, 4.6, 3.0, 0.75, ['w', 'e'], 'z');
  room(Rm.wcArr, 's', { wc: true });

  // ================= חדר הצוות וחדר העובדים =================
  wallX(5.4, LOW.x0, 68, [[Rm.crew.door - 0.8, Rm.crew.door + 0.8], [Rm.staff.door - 0.8, Rm.staff.door + 0.8]]);
  wallZ(44.3, 5.4, ZB, []);
  wallZ(68, 5.4, ZB, []);
  const lockers = (x0, n) => { for (let i = 0; i < n; i++) { const x = x0 + i * 0.62; box(x, 0.08, ZB - 0.62, x + 0.6, 2.0, ZB - 0.14, C.locker, S.carpaint); for (let k = 0; k < 3; k++) box(x + 0.14, 1.6 + k * 0.08, ZB - 0.626, x + 0.46, 1.63 + k * 0.08, ZB - 0.62, '#2f3b46', S.metal, { ao: 0 }); box(x + 0.48, 0.95, ZB - 0.65, x + 0.51, 1.12, ZB - 0.62, C.steel, S.chrome, { ao: 0 }); } };
  for (const rk of ['crew', 'staff']) { const r = Rm[rk]; sign('arr-door-' + rk, r.door, 3.0, 5.4 - 0.14, 2.4, 0.42, 'n', 1.1); for (const e of [-1, 1]) box(r.door + e * 0.85 - 0.06, 0, 5.24, r.door + e * 0.85 + 0.06, 2.7, 5.56, C.wood, S.wood); }
  {
    const r = Rm.crew;
    // שולחן התדריך האליפטי (כמו בקוד הישן), 10 כיסאות
    const cx = (r.x0 + r.x1) / 2, cz = 11.8, rx = 4.4, rz = 1.7, N = 28, el = (i, k = 1) => [cx + Math.cos(i / N * 6.28319) * rx * k, cz + Math.sin(i / N * 6.28319) * rz * k];
    for (let i = 0; i < N; i++) {
      const p = el(i), q = el(i + 1), a = (i + 0.5) / N * 6.28319, n = [Math.cos(a) * rz, 0, Math.sin(a) * rx], l = Math.hypot(n[0], n[2]);
      B.quad([cx, 0.78, cz], [q[0], 0.78, q[1]], [p[0], 0.78, p[1]], [cx, 0.78, cz], [0, 1, 0], C.wood, S.wood, { flat: true });
      B.quad([q[0], 0.7, q[1]], [p[0], 0.7, p[1]], [p[0], 0.78, p[1]], [q[0], 0.78, q[1]], [n[0] / l, 0, n[2] / l], C.woodDark, S.wood, { flat: true });
    }
    box(cx - 2.6, 0, cz - 0.25, cx + 2.6, 0.72, cz + 0.25, C.dark, S.metal, { ao: 0.9 });
    for (let i = 0; i < 6; i++) { bx(cx - 2.5 + i, 0.78, cz + (i % 2 ? 0.7 : -0.7), 0.3, 0.012, 0.21, '#e6e2d8', S.paint); if (i % 2) B.cyl(cx - 2.2 + i, 0.78, cz + 0.45, 0.045, 0.09, '#2a5f8f', S.tile, 8); }
    block(cx - rx, cz - rz, cx + rx, cz + rz); block(cx - rx - 0.85, cz - 0.95, cx + rx + 0.85, cz + 0.95); block(cx - 3.2, cz - 2.05, cx + 3.2, cz + 2.05); block(cx - 0.3, cz - 2.5, cx + 0.3, cz + 2.5); // עם הכיסאות
    for (let i = 0; i < 10; i++) {
      const a = (i + 0.5) / 10 * Math.PI * 2, px = cx + Math.cos(a) * (rx + 0.55), pz = cz + Math.sin(a) * (rz + 0.5);
      const yaw = Math.atan2(cx - px, -(cz - pz));
      chair(px, pz, -yaw + Math.PI + Math.PI, '#2a3a52');
      spot(i % 3 === 0 ? 'crewsit' : 'sitx', px, pz, yaw, 'crew', { table: true });
    }
    // קיר הדלת: חיפוי עץ, לוח טיסות חי, שעוני עולם ותמונה; פינת ישיבה, מנורות מעל השולחן, מזוודות הצוות ומתלה כובעים
    const zn = 5.52;
    for (const [a, b] of [[r.x0, r.door - 0.92], [r.door + 0.92, r.x1]]) { box(a, 0.12, zn, b, 1.2, zn + 0.05, C.wood, S.rib, { g: 1 }); box(a, 1.2, zn, b, 1.25, zn + 0.07, C.brass, S.gold, { bot: true }); }
    for (const [x, w] of [[r.x0 + 0.02, 1], [r.x1 + 0.12, -1]]) { void w; box(x, 0.12, 5.6, x + 0.05, 1.2, ZB - 0.7, C.wood, S.rib, { g: 1 }); }
    box(22.6, 1.62, zn, 28.2, 4.28, zn + 0.1, C.black, S.paint, { bot: true }); dyn.push({ cell: 'board', x: 25.4, y: Y + 2.95, z: zn + 0.115, w: 5.4, h: 2.52, face: 's', glow: 1.4, dynamic: true });
    box(r.door - 2.6, 3.42, zn, r.door + 2.6, 4.38, zn + 0.1, '#10161e', S.paint, { bot: true }); sign('arr-clocks', r.door, 3.9, zn + 0.115, 5.0, 0.86, 's', 1.2);
    pic('sunset', 38.6, 2.9, zn, 5.6, 2.2, 's'); pic('night', 25.5, 3.75, ZB - 0.12, 5.6, 2.2, 'n'); pic('cable', 33.5, 3.75, ZB - 0.12, 5.6, 2.2, 'n'); pic('bridge', r.x1 + 0.1, 3.2, 11.8, 5.6, 2.2, 'w');
    F.sofa(37.6, 6.2, 0, 2.6, '#6b3f2e'); F.sofa(40.3, 8.2, -Math.PI / 2, 1.7, '#6b3f2e'); F.roundTable(38.2, 7.9, 0.45, '#5a3a22', S.wood, 0.45); bx(38.1, 0.45, 7.9, 0.24, 0.02, 0.3, '#2a5f8f', S.paint); B.cyl(38.4, 0.45, 7.75, 0.045, 0.09, '#efe7d6', S.tile, 8); block(36.2, 5.6, 39, 6.7); block(39.8, 7.3, 40.8, 9.1); block(37.8, 7.5, 38.6, 8.3);
    for (const dx of [-2.6, 0, 2.6]) { F.pendant(cx + dx, 2.75, cz, HC, '#23384f', 0.34); lamp(cx + dx, cz, 0.5, 4, { h: 2.6, room: [r.x0, 5.4, r.x1, ZB] }); }
    for (let i = 0; i < 5; i++) F.suitcase(29.2 + i * 0.62, 0, 16.75, 0.12 * ((i % 3) - 1), i % 2 ? '#1c2a3f' : '#23262b', 0.92); block(28.8, 16.5, 32.1, 17.1);
    B.lathe(21.4, 0, 15.6, [[0.3, 0], [0.28, 0.03], [0.03, 0.05], [0.03, 1.75], [0, 1.76]], 10, C.woodDark, S.wood); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, hx = 21.4 + Math.cos(a) * 0.24, hz = 15.6 + Math.sin(a) * 0.24; B.beam([21.4, 1.55, 15.6], [hx, 1.68, hz], 0.025, C.woodDark, S.wood); B.lathe(hx, 1.6, hz, [[0.12, 0, '#0f1114'], [0.12, 0.03, '#c9a24a', S.gold], [0.13, 0.05, '#152238'], [0.15, 0.11, '#152238'], [0, 0.13]], 10, '#152238', S.fabric, { ao: 0 }); } block(21.1, 15.3, 21.7, 15.9);
    planter(20.75, 6.3);
    // לוח התדריך על הקיר המערבי: מפה ציורית + "מזג אוויר · נתיבים · NOTAM"
    box(r.x0 + 0.05, 1.1, cz - 2.6, r.x0 + 0.2, 3.3, cz + 2.6, C.black, S.paint, { bot: true });
    sign('arr-crewmap', r.x0 + 0.22, 2.15, cz, 5.0, 2.0, 'e', 1.3);
    sign('ops:S15J-CREW-BRIEFING', r.x0 + 0.22, 3.05, cz, 4.4, 0.42, 'e', 1.3);
    lockers(r.x0 + 1, 35); tall(r.x0, ZB - 0.7, r.x1, ZB, 2.1);
    block(r.x0, ZB - 0.65, r.x1, ZB);
    F.desk(r.x1 - 1.35, 6.4, 1.7, 0.8, 0, { h: 0.95 }); bx(r.x1 - 1.3, 0.95, 6.4, 0.6, 0.6, 0.5, '#1c1f24', S.metal); bx(r.x1 - 1.3, 1.3, 6.655, 0.4, 0.12, 0.01, '#7fb4dd', S.glow);                         // מכונת קפה
    block(r.x1 - 2.2, 5.6, r.x1 - 0.5, 6.8);
  }
  {
    const r = Rm.staff;
    // 3 שולחנות × 4 כיסאות (12 מושבים, כמו בקוד הישן)
    [49, 55.5, 62].forEach((tx, ti) => {
      const tz = 12.6;
      box(tx - 0.8, 0.72, tz - 0.8, tx + 0.8, 0.77, tz + 0.8, C.oak, S.wood, { bot: true, ao: 0.6 }); B.lathe(tx, 0, tz, [[0.4, 0], [0.36, 0.03], [0.05, 0.06], [0.05, 0.72]], 12, C.dark, S.metal);
      B.cyl(tx + 0.3, 0.77, tz - 0.2, 0.045, 0.1, '#efe7d6', S.tile, 8); bx(tx - 0.3, 0.77, tz + 0.2, 0.26, 0.02, 0.26, '#efe7d6', S.tile); B.ball(tx, 0.84, tz, 0.07, ti ? '#a5303a' : '#7fae3a', S.leather, 7);
      block(tx - 0.8, tz - 0.8, tx + 0.8, tz + 0.8); block(tx - 1.5, tz - 0.25, tx + 1.5, tz + 0.25); block(tx - 0.25, tz - 1.5, tx + 0.25, tz + 1.5);
      [[0, -1.25, 0], [0, 1.25, Math.PI], [-1.25, 0, -Math.PI / 2], [1.25, 0, Math.PI / 2]].forEach(([dx, dz, yaw], k) => {
        F.chair(tx + dx, tz + dz, -yaw, '#a5472f', S.paint);
        spot((ti + k) % 3 === 0 ? 'staffsit' : 'sitx', tx + dx, tz + dz, yaw + Math.PI, 'staff', { table: true });
      });
    });
    // קיר הדלת וקיר הלוקרים: חיפוי עץ, תמונות, לוח מודעות; ספה, מכונות, מים קרים, עציצים, מנורות מעל השולחנות
    const zn = 5.52, RM = [44.3, 5.4, 68, ZB];
    for (const [a, b] of [[44.42, r.door - 0.92], [r.door + 0.92, r.x1 - 0.1]]) { box(a, 0.12, zn, b, 1.2, zn + 0.05, C.oak, S.rib, { g: 1 }); box(a, 1.2, zn, b, 1.25, zn + 0.07, C.brass, S.gold, { bot: true }); } box(48.4, 0.12, ZB - 0.17, r.x1 - 0.1, 1.2, ZB - 0.12, C.oak, S.rib, { g: 1 });
    pic('fields', 49.6, 2.9, zn, 5.6, 2.2, 's'); pic('marina', 61.8, 2.9, zn, 5.6, 2.2, 's'); pic('old', 63.4, 3.2, ZB - 0.12, 5.6, 2.2, 'n');
    box(51.2, 1.55, ZB - 0.2, 55.0, 3.45, ZB - 0.12, C.woodDark, S.wood, { bot: true }); sign('arr-notice', 53.1, 2.5, ZB - 0.215, 3.6, 1.7, 'n', 1);
    F.sofa(53, 17.3, Math.PI, 3.0, '#3f6472'); F.roundTable(53, 15.9, 0.42, C.oak, S.wood, 0.45); bx(53, 0.45, 15.9, 0.3, 0.015, 0.22, '#e6e2d8', S.paint); block(51.4, 16.8, 54.6, ZB); block(52.6, 15.5, 53.4, 16.3);
    F.vending(56.6, ZB - 0.6, Math.PI, { body: '#a5303a' }); F.vending(57.8, ZB - 0.6, Math.PI, { pal: ['#e0a23a', '#7a4f9e', '#c2672a', '#3f8a4a'], pw: 0.13 }); F.cooler(59, ZB - 0.45, Math.PI); block(56, ZB - 1.1, 59.3, ZB); tall(56, ZB - 1.1, 59.3, ZB, 2);
    planter(45.05, 6.15, 0.85); planter(60.4, 17.2, 0.75);
    for (const tx of [49, 55.5, 62]) { F.pendant(tx, 2.55, 12.6, HC, '#c98a2a', 0.3); lamp(tx, 12.6, 0.6, 3.6, { h: 2.4, room: RM }); }
    for (const [tx, tz] of [[52.2, 8.7], [58.9, 8.7]]) { box(tx - 0.7, 0.72, tz - 0.7, tx + 0.7, 0.77, tz + 0.7, C.oak, S.wood, { bot: true, ao: 0.6 }); B.lathe(tx, 0, tz, [[0.4, 0], [0.36, 0.03], [0.05, 0.06], [0.05, 0.72]], 12, C.dark, S.metal); for (let i = 0; i < 2; i++) { B.cyl(tx - 0.2 + i * 0.4, 0.77, tz + 0.2, 0.045, 0.1, '#efe7d6', S.tile, 8); bx(tx + 0.2 - i * 0.4, 0.77, tz - 0.2, 0.26, 0.02, 0.26, '#efe7d6', S.tile); } block(tx - 0.7, tz - 0.7, tx + 0.7, tz + 0.7); block(tx - 1.36, tz - 0.25, tx + 1.36, tz + 0.25); for (const e of [-1, 1]) { F.chair(tx + e * 1.1, tz, -e * Math.PI / 2, '#a5472f', S.paint); spot('staffsit', tx + e * 1.08, tz, e * -Math.PI / 2, 'staff', { table: true }); } }
    // מטבחון לאורך הקיר המזרחי: ארונות עם ידיות, ארון עליון, מיקרוגל, מקרר, כיור
    const X = r.x1 - 0.8;
    box(X, 0.1, 7.2, r.x1 - 0.12, 0.92, 15.8, '#d8cfbd', S.wood); box(X - 0.05, 0.92, 7.15, r.x1 - 0.12, 0.97, 15.85, C.slab, S.marble, { bot: true }); box(r.x1 - 0.48, 1.6, 7.2, r.x1 - 0.12, 1.98, 15.8, '#d8cfbd', S.wood, { bot: true });
    for (let i = 0; i < 10; i++) { const z = 7.25 + i * 0.86; box(X - 0.015, 0.14, z, X, 0.88, z + 0.82, '#e0d8c8', S.paint, { ao: 0 }); box(X - 0.035, 0.76, z + 0.3, X - 0.015, 0.785, z + 0.52, C.steel, S.chrome, { ao: 0 }); }
    box(X + 0.1, 0.97, 9.0, r.x1 - 0.2, 1.3, 9.6, '#2a2e33', S.metal); box(X + 0.09, 1.02, 9.05, X + 0.1, 1.25, 9.42, '#0f1114', S.glass); box(X + 0.12, 0.972, 12.2, r.x1 - 0.25, 0.98, 12.9, C.steel, S.chrome);
    box(r.x1 - 0.85, 0, 16.0, r.x1 - 0.12, 1.95, 16.9, '#c9ccce', S.metal); box(r.x1 - 0.86, 1.25, 16.0, r.x1 - 0.85, 1.27, 16.9, C.dark, S.paint, { ao: 0 }); box(r.x1 - 0.9, 1.35, 16.08, r.x1 - 0.86, 1.75, 16.12, C.steel, S.chrome, { ao: 0 });
    box(r.x1 - 0.2, 2.0, 9.5, r.x1 - 0.12, 2.6, 13.5, '#14324a', S.carpaint, { bot: true });
    sign('ops:S15J-COUNTER-3', r.x1 - 0.215, 2.3, 11.5, 3.6, 0.54, 'w', 1.2);
    block(r.x1 - 0.85, 7.15, r.x1, 16.9);
    lockers(r.x0 + 0.6, 5); tall(r.x0 + 0.5, ZB - 0.7, r.x0 + 3.8, ZB, 2.1);
    block(r.x0 + 0.5, ZB - 0.65, r.x0 + 3.8, ZB);
    spot('worker', r.x1 - 1.4, 11.5, Math.PI / 2, 'staffk');
  }

  // מסדרון הצוות: תמונות, ספסלים, עגלות ומים לאורך הקיר, ודלת מחסן בקצה
  for (const [k, x] of [['port', 26], ['fields', 38], ['old', 50], ['cable', 61]]) pic(k, x, 2.7, LOW.z0, 4.6, 1.8, 's');
  for (const x of [32, 56]) bench(x, 2.55, 0, 3.0); for (let i = 0; i < 6; i++) F.trolley(42.6 + i * 0.4, 2.75, Math.PI / 2); block(42, 2.2, 45.4, 3.3); F.cooler(21, 2.4, 0); block(20.6, 2, 21.4, 2.8); F.vending(65.2, LOW.z0 + 0.5, 0, { body: '#a5303a' }); block(64.6, LOW.z0, 65.8, LOW.z0 + 1); tall(64.6, LOW.z0, 65.8, LOW.z0 + 1, 2);
  for (const [a, b] of [[LOW.x0, Rm.crew.door - 0.95], [Rm.crew.door + 0.95, Rm.staff.door - 0.95], [Rm.staff.door + 0.95, 68]]) { box(a, 0.14, 5.23, b, 1.2, 5.28, C.oak, S.rib, { g: 1, ao: 0 }); box(a, 1.2, 5.21, b, 1.25, 5.28, C.brass, S.gold, { bot: true, ao: 0 }); }
  pic('marina', Rm.wcArr.x0 - 0.1, 3, 4.6, 3.8, 1.5, 'w'); for (const [k, x] of [['night', 74], ['bridge', 89]]) pic(k, x, 3.4, ZB - 0.12, 6.4, 2.5, 'n'); pic('sunset', LOW.x0, 3.5, 32, 7, 2.7, 'e'); pic('cable', LOW.x0, 3.5, 43.6, 7, 2.7, 'e');
  // ================= חדרים קטנים (שירותים) =================
  function room(r, face, opt) {
    const dw = 0.9, d = r.door;
    const walls = { n: [r.x0, r.z0, r.x1, r.z0], s: [r.x0, r.z1, r.x1, r.z1], w: [r.x0, r.z0, r.x0, r.z1], e: [r.x1, r.z0, r.x1, r.z1] };
    for (const f of Object.keys(walls)) {
      const [ax, az, x2, z2] = walls[f], along = ax === x2 ? 'z' : 'x', gaps = f === face ? [[d - dw, d + dw]] : [];
      if (along === 'x') { if ((f === 'n' && r.z0 <= LOW.z0 + 0.2) || (f === 's' && r.z1 >= LOW.z1 - 0.2)) continue; wallX(az, ax, x2, gaps, '#b9c2be', 0.2, S.tile); } else { if (f === 'e' && r.x1 >= XCUS - 0.5) continue; wallZ(ax, az, z2, gaps, '#b9c2be', 0.2, S.tile); }
    }
    if (face === 's') { sign('wc', d, 3.0, r.z1 + 0.13, 2.2, 0.55, face, 1.2); for (const e of [-1, 1]) box(d + e * dw - 0.06, 0, r.z1 - 0.14, d + e * dw + 0.06, 2.7, r.z1 + 0.14, C.wood, S.wood); } else { sign('wc', r.x0 - 0.13, 3.0, d, 2.2, 0.55, 'w', 1.2); for (const e of [-1, 1]) box(r.x0 - 0.14, 0, d + e * dw - 0.06, r.x0 + 0.14, 2.7, d + e * dw + 0.06, C.wood, S.wood); }
    if (opt.wc) {
      const s = face === 's', zb = s ? r.z0 + 0.12 : r.z1 - 0.12, dir = s ? 1 : -1, Z = (a, b) => [Math.min(zb + dir * a, zb + dir * b), Math.max(zb + dir * a, zb + dir * b)];
      let q = Z(0, 0.62); box(r.x0 + 0.8, 0.8, q[0], r.x0 + 5.2, 0.9, q[1], C.slab, S.marble, { bot: true }); q = Z(0, 0.03); box(r.x0 + 0.8, 1.25, q[0], r.x0 + 5.2, 2.2, q[1], '#a9b6ba', S.mirror); q = Z(0, 0.08); box(r.x0 + 0.8, 2.22, q[0], r.x0 + 5.2, 2.28, q[1], '#fff0d4', S.glow, { bot: true });
      for (let i = 0; i < 3; i++) B.lathe(r.x0 + 1.6 + i * 1.3, 0.9, zb + dir * 0.32, [[0.16, 0], [0.2, 0.09], [0.17, 0.09, '#c9d2d2'], [0.03, 0.02, '#c9d2d2'], [0, 0.02]], 12, '#e6e6e0', S.tile, { ao: 0 });
      { const [q0, q1] = Z(0, 0.66); block(r.x0 + 0.7, q0, r.x0 + 5.3, q1); }
      lamp(r.x0 + 3, zb + dir * 0.6, 0.6, 3.6, { w: 4, room: [r.x0, r.z0, r.x1, r.z1] });
    }
  }

  // ================= המדרגות הנעות והבארות =================
  const YC = Y + HC;
  for (const w of Object.values(A.wells)) {
    // שולי הבאר בין המפלסים (קירות פנימיים מ-YC עד 0), ומעקה זכוכית באולם (צדדים + הקצה התחתון)
    const t = 0.25;
    for (const [ax, az, x2, z2, n] of [[w.x0, w.z0, w.x1, w.z0, [0, 0, 1]], [w.x1, w.z1, w.x0, w.z1, [0, 0, -1]], [w.x0, w.z1, w.x0, w.z0, [1, 0, 0]], [w.x1, w.z0, w.x1, w.z1, [-1, 0, 0]]]) E.wall(ax, az, x2, z2, YC, 0, C.wood, S.wood, n, { g: 0 });
    for (const [ax, az, x2, z2] of [[w.x0, w.z0 - t / 2, w.x1, w.z0 - t / 2], [w.x0, w.z1 + t / 2, w.x1, w.z1 + t / 2], [w.x1 + t / 2, w.z0, w.x1 + t / 2, w.z1]]) {
      const hx = Math.abs(x2 - ax) / 2, hz = Math.abs(z2 - az) / 2, cx = (ax + x2) / 2, cz = (az + z2) / 2;
      if (hx > hz) Eg.quad([cx - hx, 0.12, cz], [cx + hx, 0.12, cz], [cx + hx, 1.05, cz], [cx - hx, 1.05, cz], [0, 0, 1], '#ffffff', 0, { flat: true }); else Eg.quad([cx, 0.12, cz - hz], [cx, 0.12, cz + hz], [cx, 1.05, cz + hz], [cx, 1.05, cz - hz], [-1, 0, 0], '#ffffff', 0, { flat: true });
      E.box(cx - hx - 0.04, 1.05, cz - hz - 0.04, cx + hx + 0.04, 1.11, cz + hz + 0.04, C.woodDark, S.wood, { bot: true, ao: 0 });
      E.box(cx - hx - 0.06, 0, cz - hz - 0.06, cx + hx + 0.06, 0.14, cz + hz + 0.06, C.stoneDark, S.stone);
      for (let k = 0, m = Math.max(1, Math.round((hx + hz) / 1.3)); k <= m; k++) { const px = cx - hx + 2 * hx * k / m, pz = cz - hz + 2 * hz * k / m; E.box(px - 0.02, 0.14, pz - 0.02, px + 0.02, 1.05, pz + 0.02, C.steel, S.chrome, { skip: 'tb', ao: 0 }); }
      boxes.push({ x: cx, z: cz, hw: hx + 0.06, hd: hz + 0.06, lv: 0 });
    }
    // במפלס הנחיתות: הקצה המערבי סגור (גוף המדרגות)
    { const za = w.z0 + 0.3, zb = w.z1 - 0.3; box(w.x0 - 0.06, 0, za - 0.02, w.x0 + 0.02, HC, zb + 0.02, C.wood, S.rib, { g: 1, ao: 0 }); box(w.x0 - 0.1, 0, za - 0.02, w.x0 - 0.06, 0.14, zb + 0.02, C.slab, S.marble, { ao: 0 }); } // קודם ראו מכאן את החלל שמתחת למדרגות
    boxes.push({ x: w.x0 - 0.1, z: (w.z0 + w.z1) / 2, hw: 0.12, hd: (w.z1 - w.z0) / 2, lv: 1 });
    lamps.push({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, I: 0.45, r: 7, f: 0, w: 12, d: 1, h: 3.6 });
  }
  for (const r of A.ramps) {
    const xa = r.x0 + r.land, xb = r.x1 - r.land, zi0 = r.z0 + 0.12, zi1 = r.z1 - 0.12;
    const pts = [[r.x0, r.yA], [xa, r.yA], [xb, r.yB], [r.x1, r.yB]];
    // משטחי מסרק ישרים בקצוות, ומדרגות אמיתיות על השיפוע (מדרך מחורץ + חזית, קו צהוב)
    for (const i of [0, 2]) { const [x0, y0] = pts[i], [x1] = pts[i + 1]; E.quad([x0, y0 + 0.004, zi1], [x1, y0 + 0.004, zi1], [x1, y0 + 0.004, zi0], [x0, y0 + 0.004, zi0], [0, 1, 0], '#8a9197', S.rib, { flat: true, g: 0 }); }
    const n = 32, dx = (xb - xa) / n, dy = (r.yB - r.yA) / n;
    for (let k = 0; k < n; k++) {
      const x0 = xa + k * dx, x1 = x0 + dx, y = r.yA + (k + 0.5) * dy, yn = y + dy, up1 = dy < 0;
      E.quad([x0, y, zi1], [x1, y, zi1], [x1, y, zi0], [x0, y, zi0], [0, 1, 0], '#5a6066', S.rib, { flat: true, g: 0 });
      if (up1) E.quad([x1, yn, zi1], [x1, yn, zi0], [x1, y, zi0], [x1, y, zi1], [1, 0, 0], '#33383d', S.rib, { flat: true, g: 1 });
      const ex2 = up1 ? x1 - 0.045 : x0; E.quad([ex2, y + 0.004, zi1], [ex2 + 0.045, y + 0.004, zi1], [ex2 + 0.045, y + 0.004, zi0], [ex2, y + 0.004, zi0], [0, 1, 0], '#d9a72a', S.paint, { flat: true });
    }
    for (let i = 0; i < 3; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L2 = Math.hypot(x1 - x0, y1 - y0); E.quad([x0, y0 - 0.6, zi0 - 0.12], [x1, y1 - 0.6, zi0 - 0.12], [x1, y1 - 0.6, zi1 + 0.12], [x0, y0 - 0.6, zi1 + 0.12], [(y1 - y0) / L2, -(x1 - x0) / L2, 0], '#737b82', S.metal, { flat: true }); }
    // דפנות: חיפוי מתכת עד רצפת המפלס התחתון, פס אור, זכוכית ומאחז יד שחור
    for (const zs of [r.z0, r.z1]) {
      const nz = zs === r.z0 ? -1 : 1, zg = zs - nz * 0.06;
      for (let i = 0; i < 3; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const b0 = i < 2 ? LOWER_Y : Math.max(LOWER_Y, y0 - 0.6), b1 = i < 2 ? LOWER_Y : Math.max(LOWER_Y, y1 - 0.6); // סגור עד הרצפה גם מתחת למשטח העליון
        const side = (lo0, lo1, h0, h1, c, k, off) => { const z = zs + nz * off, q = [[x0, lo0, z], [x1, lo1, z], [x1, h1, z], [x0, h0, z]]; if (nz > 0) E.quad(q[0], q[1], q[2], q[3], [0, 0, 1], c, k, { flat: true }); else E.quad(q[1], q[0], q[3], q[2], [0, 0, -1], c, k, { flat: true }); };
        side(b0, b1, y0 + 0.12, y1 + 0.12, '#8d959b', S.metal, 0); side(y0 - 0.02, y1 - 0.02, y0 + 0.02, y1 + 0.02, '#ffe2ae', S.glow, 0.004);
        // הצד הפנימי (מול הנוסע) של הדופן הנמוכה
        { const z = zs - nz * 0.12, q = [[x0, y0 - 0.12, z], [x1, y1 - 0.12, z], [x1, y1 + 0.12, z], [x0, y0 + 0.12, z]]; if (nz < 0) E.quad(q[0], q[1], q[2], q[3], [0, 0, 1], '#a9b0b5', S.chrome, { flat: true }); else E.quad(q[1], q[0], q[3], q[2], [0, 0, -1], '#a9b0b5', S.chrome, { flat: true }); const za = Math.min(zs, z), zb = Math.max(zs, z); E.quad([x0, y0 + 0.12, zb], [x1, y1 + 0.12, zb], [x1, y1 + 0.12, za], [x0, y0 + 0.12, za], [0, 1, 0], '#a9b0b5', S.chrome, { flat: true }); }
        Eg.quad([x0, y0 + 0.14, zg], [x1, y1 + 0.14, zg], [x1, y1 + 1.0, zg], [x0, y0 + 1.0, zg], [0, 0, 1], '#ffffff', 0, { flat: true });
        E.beam([x0, y0 + 1.02, zg], [x1, y1 + 1.02, zg], 0.062, '#3a4046', S.rubber);
      }
    }
    // בחלל שמתחת לשיפוע — חוסם במפלס הנחיתות (מלבד המשטח התחתון)
    boxes.push({ x: (r.x0 + xb) / 2 - 0.3, z: (r.z0 + r.z1) / 2, hw: (xb - r.x0) / 2 - 0.3, hd: (r.z1 - r.z0) / 2 + 0.1, lv: 1 });
  }
  // הרצועות שבין המדרגות שבכל באר — חסומות בשני המפלסים, עם כיסוי נירוסטה
  for (const wk of Object.keys(A.wells)) {
    const w = A.wells[wk], rs = A.ramps.filter((r) => r.well === wk).sort((a, b) => a.z0 - b.z0);
    const cuts = [w.z0].concat(...rs.map((r) => [r.z0, r.z1]), [w.z1]);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const za = cuts[i], zb = cuts[i + 1];
      if (zb - za < 0.02) continue;
      for (const lv of [0, 1]) boxes.push({ x: (w.x0 + w.x1) / 2, z: (za + zb) / 2, hw: (w.x1 - w.x0) / 2, hd: (zb - za) / 2 + 0.05, lv });
      const r0 = rs[0], pts = [[w.x0, 0], [w.x0 + r0.land, 0], [w.x1 - r0.land, LOWER_Y], [w.x1, LOWER_Y]];
      for (let k = 0; k < 3; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; E.quad([x0, y0 + 0.12, zb], [x1, y1 + 0.12, zb], [x1, y1 + 0.12, za], [x0, y0 + 0.12, za], [0, 1, 0], '#8d959b', S.metal, { flat: true }); }
    }
  }

  // ================= שלטי התפעול מהקטלוג באולם (מפלס 0) — במדרגות, בצ'ק-אין, בצד המטוסים, בשערים =================
  // hangE — שלט תלוי (y מוחלט) עם לוח אחורי ומוטות עד הקורות. הגב — ברשת של האולם (up)
  const sgnE = (cell, x, y, z, w, h, face, glow = 1.2) => signs.push({ cell, x, y, z, w, h, face, glow });
  const back = (x, y, z, w, h, d, c = C.black, k = S.paint) => up.box(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, c, k, { bot: true, ao: 0 });
  function hangE(cell, x, y, z, w, h, faces = ['n', 's'], axis = 'x', top = 13.5) {
    const t = 0.1;
    if (axis === 'x') back(x, y, z, w + 0.16, h + 0.16, 2 * t); else back(x, y, z, 2 * t, h + 0.16, w + 0.16);
    for (const f of faces) { const o = t + 0.015; sgnE(cell, x + (f === 'e' ? o : f === 'w' ? -o : 0), y, z + (f === 's' ? o : f === 'n' ? -o : 0), w, h, f); }
    for (const d of [-w / 2 + 0.3, w / 2 - 0.3]) { const px = axis === 'x' ? x + d : x, pz = axis === 'x' ? z : z + d; up.beam([px, y + h / 2 + 0.08, pz], [px, top, pz], 0.035, C.steel, S.metal); }
  }
  const OPS_UP = [
    ['S15J-WAY-11', A.wells.A.x0 - 1.2, 4.6, (A.wells.A.z0 + A.wells.A.z1) / 2, 7.4, 1.0, ['w', 'e'], 'z'],
    ['S15-PLATE-TERMINAL-ARR', A.wells.B.x0 - 1.2, 4.4, (A.wells.B.z0 + A.wells.B.z1) / 2, 4.6, 1.2, ['w', 'e'], 'z'],
    ['S15J-WAY-01', 139, 4.4, 14.2, 3.0, 0.75],
    ['S15J-WAY-02', -71.5, 6.4, 13.0, 4.2, 1.1], ['S15J-WAY-03', -41.5, 6.4, 13.0, 4.2, 1.1], ['S15J-WAY-04', 41.5, 6.4, 13.0, 4.2, 1.1],
    ['S15J-WAY-06', -25.1, 4.9, 17.6, 5.6, 0.65, ['n']], // שלט הבידוק הגדול — על הקורה שמעל המסלולים; זה — למי שיוצא מדלפקי המערב
    ['S15-PLATE-TERMINAL-CHECKIN', 0, 4.4, 4.2, 5.2, 1.1],
    ['S15J-WAY-09', 150, 6.2, 36.3, 6.6, 1.0],
    ['S15J-WAY-17', -139, 4.5, 36.2, 3.0, 0.75], ['S15J-WAY-18', -163, 4.5, 36.2, 3.6, 0.9],
    ['S15J-WAY-20', 0, 7.6, 35.4, 9.0, 1.0],
    ['S15J-WAY-21', 75, 6.2, 36.3, 9.0, 1.0], ['S15J-WAY-22', 112, 6.2, 36.3, 7.4, 1.0],
    ['S15J-WAY-24', 186, 4.8, 39.6, 4.4, 1.0],
  ];
  for (const [id, x, y, z, w, h, faces, axis] of OPS_UP) hangE('ops:' + id, x, y, z, w, h, faces || ['n', 's'], axis || 'x');
  // תמונות של העיר גם באולם ההמראות: קירות הצד של החנויות ושל הדיוטי פרי, ומעל דלפקי הצד
  const picUp = (kind, x, y, z, w, face) => { const h = w / 2.55, e = face === 'e' ? 1 : -1; up.box(Math.min(x, x + e * 0.05), y - h / 2 - 0.1, z - w / 2 - 0.1, Math.max(x, x + e * 0.05), y + h / 2 + 0.1, z + w / 2 + 0.1, C.brass, S.gold, { bot: true, ao: 0 }); sgnE('pic-' + kind, x + e * 0.07, y, z, w, h, face, 1); up.box(Math.min(x + e * 0.1, x + e * 0.22), y + h / 2 + 0.2, z - w * 0.3, Math.max(x + e * 0.1, x + e * 0.22), y + h / 2 + 0.27, z + w * 0.3, '#ffe9c6', S.glow, { bot: true, ao: 0 }); };
  picUp('marina', 33.86, 3.4, 29.8, 7.2, 'w'); picUp('night', -33.86, 3.4, 29.8, 7.2, 'e'); picUp('bridge', 22.14, 3.6, 29.4, 7.2, 'e'); picUp('old', -22.14, 3.6, 29.4, 7.2, 'w'); 
  picUp('fields', -207.38, 3.2, 42, 9, 'e'); picUp('old', 146.14, 2.9, 6, 6, 'e');
  const picS = (kind, x, y, z, w, f) => { const h = w / 2.55, e = f === 's' ? 1 : -1; up.box(x - w / 2 - 0.1, y - h / 2 - 0.1, Math.min(z, z + e * 0.06), x + w / 2 + 0.1, y + h / 2 + 0.1, Math.max(z, z + e * 0.06), C.brass, S.gold, { bot: true, ao: 0 }); sgnE('pic-' + kind, x, y, z + e * 0.075, w, h, f, 1); };
  for (const [k, x, w] of [['sunset', -200, 6.4], ['bridge', -181, 6.4], ['cable', -149, 4.6], ['marina', -101, 4.6], ['old', 175.6, 6.4]]) picS(k, x, 3.1, 33.6, w, 's'); picS('port', -128.9, 3.4, 33.6, 3.6, 's'); picS('night', 102, 3.4, 33.6, 3.6, 's');
  for (const [k, x, w] of [['port', -141, 6.4], ['fields', -112, 6.4], ['night', -100, 6.4], ['cable', 100, 6.4], ['marina', 113, 6.4], ['bridge', 141, 6.4]]) picS(k, x, 2.6, 21.7, w, 'n');
  // מעל הלוח הגדול ומעל לוח היציאות בצד המטוסים — כותרות FIDS מהקטלוג
  back(P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z, 6.4, 0.95, 0.2);
  sgnE('ops:S15J-FIDS-01', P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z - 0.115, 6.0, 0.8, 'n', 1.4);
  sgnE('ops:S15J-FIDS-01', P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z + 0.115, 6.0, 0.8, 's', 1.4);
  back(0, 12.75, 38.1, 5.4, 0.8, 0.3);
  sgnE('ops:S15J-FIDS-10', 0, 12.75, 38.27, 5.0, 0.66, 's', 1.4); sgnE('ops:S15J-FIDS-11', 0, 12.75, 37.93, 5.0, 0.66, 'n', 1.4);
  // מודיעין — על חזית הדלפק עצמו (לא תלוי מול לוח הטיסות); אגף השערים — בטיילת, למי שהולך לאורכה
  up.box(-1.0, 0.24, P.counters.info.z - 0.475, 1.0, 0.84, P.counters.info.z - 0.45, C.black, S.paint, { ao: 0 }); sgnE('ops:S15J-WAY-05', 0, 0.54, P.counters.info.z - 0.48, 1.6, 0.55, 'n', 1.3);
  hangE('ops:S15-PLATE-GATE-WING', -98, 5.6, 36.6, 5.0, 0.55, ['e', 'w'], 'z');
  // השערים: "שער N" מעל דלת השרוול (מסכי השרוול מהקטלוג) ובחזית דלפק השער (לוחות FIDS של השערים)
  for (const g of P.gates) {
    if (!g.rot) continue;
    const zw = 52 - 0.62;
    back(g.rot.x, 3.38, zw + 0.06, 2.0, 0.55, 0.12);
    sgnE(g.gate <= 6 ? 'ops:S15GR-BRIDGE-0' + g.gate : 'opsx:bridge-' + g.gate, g.rot.x, 3.38, zw - 0.005, 1.86, 0.46, 'n', 1.4);
    if (g.gate <= 5) sgnE('ops:S15J-FIDS-0' + (g.gate + 1), g.rot.x + 3.6, 0.62, 49.6 - 0.43, 1.5, 0.4, 'n', 1.3);
  }
  // שער ההסעות לחניות המרוחקות (R1–R3) בקיר המזרחי
  back(207.42, 1.5, 45, 0.12, 3.0, 2.6, C.dark, S.metal);
  back(207.35, 3.45, 45, 0.18, 0.7, 2.2);
  sgnE('ops:S15J-FIDS-08', 207.24, 3.45, 45, 2.0, 0.6, 'w', 1.4);
  // סרט 1: כותרת "סרט 1" מהקטלוג מעל הלוח (ובאותו סגנון לסרטים 2–3)
  for (const c of A.carousels) {
    const bz = c.z0 - (c.r + 0.62) - 0.9;
    box(c.x - 0.9, 4.15, bz - 0.08, c.x + 0.9, 4.75, bz + 0.08, C.black, S.paint);
    for (const f of ['n', 's']) sign(c.n === 1 ? 'ops:S15J-FIDS-07' : 'opsx:belt-' + c.n, c.x, 4.45, bz + (f === 'n' ? -0.095 : 0.095), 1.7, 0.5, f, 1.4);
  }

  return { B, Gb, E, Eg, signs, dyn, colliders: { segs, boxes, cams }, spots, lamps, days };
}

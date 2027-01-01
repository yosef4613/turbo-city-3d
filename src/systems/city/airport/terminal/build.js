// הטרמינל מבפנים — הגאומטריה הקבועה: האולם (רצפה, תקרה, קירות זכוכית, עמודים, קורות), האזורים, הדלפקים, החנויות, השערים
// והנוף שבחוץ (הרחבה, המסלול, הדשא, בניינים רחוקים). הכול נבנה בכניסה ומשתחרר ביציאה.
// r4-gfx-inside2: הכול בחומר המשותף של הפנים (shared/interior_surf) דרך createSurfBuilder (material.js): סוג חומר + מידות פאה לכל
// קודקוד, והאור (מנורות, צל מגע, אור יום ופסי שמש) במפה אפויה (bakeTerminal). המבנה הגדול — רשת אחת; החפצים הקטנים (מוצרים,
// ידיות, מושבים) — ברשתות נפרדות לאורך x שמוצגות רק מקרוב (index.js · levelVis).
// buildTerminalAll(P, L, A) → { main, parts [{i, geo}], glass, signs, colliders {segs, boxes}, spots, bake (נתוני המפה), arr (צד הנחיתה), tris }.
import { SURF as S, createSurfBuilder, fixtures, BAGS, CHUNK } from './material.js';
import { createBake } from '../../../../shared/interior_surf.js';
import { AIR, isOurs } from '../../../../shared/turbo_air.js';
import { HALL, ZSEC, LAND_X, ZSHOP, ZWIN, AIRLINES } from './plan.js';
import { LOWER_Y } from './walker.js';
import { rectMinus, buildArrivals } from './arrivals/build.js';
import { buildBagHall } from './baghall/build.js';
import { HALLBOX, ANNEX, RAMP, DOORS as BDOOR } from '../../../../shared/bag_hall.js';

// הרשתות הקרובות: לאורך x
export { CHUNK }; // material.js — index.js צריך אותו בלי לטעון את הבנייה

const C = {
  steel: '#a9b0b5', dark: '#2a2e33', black: '#121416', mullion: '#737b82', wood: '#9a6c42', woodDark: '#5d3f28', oak: '#b58a5a',
  stone: '#c0b39c', stoneDark: '#776b5c', wall: '#d2cabc', ceil: '#cfc9be', slab: '#3a3733', cream: '#e6dcc8', yellow: '#d9a72a',
  floorLand: '#a89f90', floorAir: '#a59d90', inlay: '#bdb4a4', band: '#8b8274', edge: '#45403a', brass: '#a8823f', carpet: '#2c4654', carpetEdge: '#1c2e38',
};

function buildTerminal(P, L, holes = []) {
  const B = createSurfBuilder({ y0: 0, f: 1, chunks: CHUNK, fine: 1.35, cap: 196608 });
  const Gb = createSurfBuilder({ cap: 4096 });  // זכוכית
  const F = fixtures(B);
  const signs = [], segs = [], boxes = [], cams = [], lamps = [], spots = [], days = [];
  const H = HALL.h;

  // ---------- עזרים ----------
  const { box, bx, flat, at } = B;
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, c: 1, s: 0 });
  // חפץ גבוה שהמצלמה לא נכנסת אליו (top — הגובה)
  const tall = (x0, z0, x1, z1, top = 9) => cams.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, top });
  const wallSeg = (ax, az, x1, z1, t = 0.2) => segs.push([ax, az, x1, z1, t / 2]);
  const sign = (cell, x, y, z, w, h, face, glow = 1) => signs.push({ cell, x, y, z, w, h, face, glow });
  // מנורה לאפייה: מרכז, מידות, גובה, עוצמה, רדיוס, החדר שהאור לא יוצא ממנו
  const lamp = (x, z, I = 0.8, r = 7, o = {}) => lamps.push({ x, z, I, r, f: 1, w: 0.4, d: 0.4, h: 3.4, ...o });
  // זכוכית: מישור אחד (לאורך x או z)
  const gx = (x0, x1, y0, y1, z) => Gb.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], '#ffffff', 0, { flat: true });
  const gz = (z0, z1, y0, y1, x) => Gb.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [-1, 0, 0], '#ffffff', 0, { flat: true });
  const gbox = (x0, y0, z0, x1, y1, z1) => Gb.box(x0, y0, z0, x1, y1, z1, '#ffffff', 0, { skip: 'b' });
  const planter = (x, z, s = 1) => { F.palm(x, z, s * 1.15); block(x - 0.75 * s, z - 0.75 * s, x + 0.75 * s, z + 0.75 * s); tall(x - 1.5 * s, z - 1.5 * s, x + 1.5 * s, z + 1.5 * s, 2.9 * s); };
  function seatRow(x0, z, n, face, tag, o) {
    F.seats(x0, z, n, face, o);
    for (let i = 0; i < n; i++) spots.push({ kind: 'sit', x: x0 + 0.62 * (i + 0.5), z: z + face * 0.02, yaw: face > 0 ? Math.PI : 0, tag });
    block(x0, z - 0.32, x0 + n * 0.62, z + 0.32);
  }
  // שורת מנורות תקרה שקועות + אור
  const downlights = (x0, x1, z, y, I, r, room, step = 3.2, w = 0.9, d = 0.28) => {
    const n = Math.max(1, Math.round((x1 - x0) / step)), st = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const x = x0 + st * (i + 0.5); box(x - w / 2, y - 0.03, z - d / 2, x + w / 2, y, z + d / 2, '#ffe9c6', S.glow, { bot: true, skip: 't' }); lamp(x, z, I, r, { w, d, h: Math.min(3.6, y), room }); }
  };

  // ================= הרצפה — מלבנים שלא חופפים (הראשון קודם), פחות הבארות של המדרגות =================
  const laid = holes.concat([ANNEX, { ...RAMP, x1: RAMP.x1 - 0.2, z1: ZWIN }]).map((h) => ({ x0: h.x0, z0: h.z0, x1: h.x1, z1: h.z1 }));   // באולם המיון — רצפה משלו (baghall/build.js)
  function floor(x0, z0, x1, z1, color, k) {
    let parts = [[x0, z0, x1, z1]];
    for (const h of laid) parts = parts.flatMap((r) => rectMinus(r, h));
    for (const r of parts) if (r[2] - r[0] > 1e-3 && r[3] - r[1] > 1e-3) flat(r[0], r[1], r[2], r[3], 0, color, k);
    laid.push({ x0, z0, x1, z1 });
  }
  // מרצפה עם שוליים
  const inlay = (x0, z0, x1, z1, color, k, edge = C.edge, e = 0.22, ek = S.marble) => { floor(x0 + e, z0 + e, x1 - e, z1 - e, color, k); floor(x0, z0, x1, z1, edge, ek); };

  // ---- רצפות החנויות והחדרים ----
  const SHOPF = { 'apt-books': ['#7a5233', S.planks], 'apt-toys': ['#b98f55', S.planks], 'apt-pharmacy': ['#a9b3b0', S.tile], 'apt-gifts': ['#6d4a30', S.planks], 'apt-electronics': ['#4b4f55', S.epoxy], 'apt-bakery': ['#8a5a3a', S.tile] };
  for (const s of P.shops) { const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2; if (s.id === 'apt-dutyfree') inlay(x0, s.z0, x1, s.z1, '#a39072', S.polish, '#2f2a26', 0.3, S.polish); else floor(x0, s.z0, x1, s.z1, ...SHOPF[s.id]); }
  const R = P.rooms;
  floor(R.wcAir.x0, R.wcAir.z0, R.wcAir.x1, R.wcAir.z1, '#97a19f', S.tile); floor(R.wcLand.x0, R.wcLand.z0, R.wcLand.x1, R.wcLand.z1, '#97a19f', S.tile);
  floor(R.prayer.x0, R.prayer.z0, R.prayer.x1, R.prayer.z1, '#8a5f38', S.planks);
  inlay(R.lounge.x0, R.lounge.z0, R.lounge.x1, R.lounge.z1, '#4f6267', S.carpet, '#8a6240', 0.6, S.planks);
  floor(R.kids.x0, R.kids.z0, R.kids.x1, R.kids.z1, '#4d8fa8', S.carpet);
  floor(R.cafe.x0, R.cafe.z0 - 2, R.cafe.x1, R.cafe.z1, '#7d5737', S.planks);
  inlay(P.food[0].x - 6.5, ZSEC, P.food[4].x + 6.5, ZSEC + 13.6, '#9a6a48', S.tile, '#54402f', 0.3);
  // ---- שטיחי הכניסה, הציר המרכזי, אזורי התור ----
  for (const d of [-9, 0, 9]) floor(d - 1.8, 0.3, d + 1.8, 2.6, '#2d2f31', S.carpet);
  // הדרך של הנוסע: שדרה בהירה בין שני פסי פליז — מהדלתות אל הבידוק, רצועה רוחבית אל דלפקי הצ'ק-אין, ובצד המטוסים טיילת לאורך החנויות
  const band = (x0, z0, x1, z1, c = C.inlay, e = 0.06) => inlay(x0, z0, x1, z1, c, S.polish, C.brass, e, S.gold);
  // חץ כיוון שקוע ברצפה (dir: n/s/e/w)
  const chevron = (x, z, dir, c = '#d9a72a', s = 0.42) => { const [ux, uz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], px = -uz, pz = ux, t = 0.36 * s, Y = 0.007;
    for (const e of [-1, 1]) { const a = [x + px * e * s - ux * s * 0.6, Y, z + pz * e * s - uz * s * 0.6], b = [x + ux * s * 0.4, Y, z + uz * s * 0.4], b2 = [b[0] + ux * t * 1.5, Y, b[2] + uz * t * 1.5], a2 = [a[0] + ux * t * 1.5, Y, a[2] + uz * t * 1.5]; if (e > 0) B.quad(a, b, b2, a2, [0, 1, 0], c, S.paint, { flat: true }); else B.quad(b, a, a2, b2, [0, 1, 0], c, S.paint, { flat: true }); } };
  band(-3.6, 3.0, 3.6, 18.8);
  for (const ck of P.checkin) band(ck.x - ck.w / 2 - 0.2, 11.4, ck.x + ck.w / 2 + 0.2, 18.5, C.band);
  band(-104, 8.4, 104, 10.8);
  inlay(-22, 18.9, 22, 25.0, '#8d9092', S.polish, '#4b5257', 0.14, S.polish);
  for (const z of [12.4, 15.2]) for (const e of [-1.6, 1.6]) chevron(e, z, 's'); for (const x of [-24, 24, -58, 58, -88, 88]) chevron(x, 9.6, x < 0 ? 'w' : 'e');
  for (const s of [-1, 1]) band(s < 0 ? -195.4 : 22.6, 35.0, s < 0 ? -22.6 : 200, 38.2);
  for (const x of [-36, 48, -78, 84, -128, 132, -168, 172]) chevron(x, 36.6, x < 0 ? 'w' : 'e');
  // לכל שער: פס צהוב מהמסוע עד דלת השרוול
  for (const g of P.gates) if (g.rot) { floor(g.rot.x - 0.95, 42.6, g.rot.x - 0.83, 48.8, C.yellow, S.paint); floor(g.rot.x + 0.83, 42.6, g.rot.x + 0.95, 48.8, C.yellow, S.paint); for (const z of [43.8, 45.8, 47.8]) chevron(g.rot.x, z, 's'); }
  // ---- שערים: שטיח עם שוליים ----
  for (const g of P.gates) { const a = g.x - (g.cls === 'E' ? 8 : 5) - 1, b = g.x + (g.cls === 'E' ? 20 : 15) + 1; inlay(a, 43.0, b, 48.9, C.carpet, S.carpet, C.carpetEdge, 0.28, S.carpet); }
  // ---- מסועי ההליכה ----
  for (const w of P.walkways) {
    for (const xe of [w.x0, w.x1]) floor(xe - 0.6, w.z0 - 0.1, xe + 0.6, w.z1 + 0.1, '#8a9197', S.metal);
    floor(w.x0, w.z0, w.x1, w.z0 + 0.08, C.yellow, S.paint); floor(w.x0, w.z1 - 0.08, w.x1, w.z1, C.yellow, S.paint);
    B.quad([w.x0, 0.004, w.z1 - 0.08], [w.x1, 0.004, w.z1 - 0.08], [w.x1, 0.004, w.z0 + 0.08], [w.x0, 0.004, w.z0 + 0.08], [0, 1, 0], '#4a4f55', S.rib, { flat: true, g: 1 });
    laid.push({ x0: w.x0, z0: w.z0, x1: w.x1, z1: w.z1 });
    for (const zz of [w.z0 - 0.09, w.z1 + 0.02]) box(w.x0, 0, zz, w.x1, 0.02, zz + 0.07, '#cfe6f2', S.glow, { skip: 'new' });
  }
  floor(HALL.x0, 50.9, HALL.x1, ZWIN, '#6b5d4d', S.polish);                                  // פס אבן לאורך החלון
  floor(-LAND_X, 0, LAND_X, 1.4, '#6b5d4d', S.polish);
  floor(-LAND_X, 0, LAND_X, ZSEC, C.floorLand, S.polish);
  floor(HALL.x0, ZSEC, HALL.x1, ZWIN, C.floorAir, S.polish);
  for (const r of holes.reduce((q, h) => q.flatMap((r) => rectMinus(r, h)), [[HALL.x0, 0, HALL.x1, ZWIN]])) flat(r[0], r[1], r[2], r[3], -0.03, C.floorAir, S.paint); // מתחת לתפרים שבין המלבנים

  // ================= התקרה: לוחות, חלונות גג, צלעות עץ, קורות פלדה ופסי אור =================
  flat(HALL.x0, 0, HALL.x1, ZWIN, H, C.ceil, S.plaster, false);
  for (const zc of [7, 30, 45]) {
    flat(HALL.x0 + 2, zc - 1.6, HALL.x1 - 2, zc + 1.6, H - 0.03, '#ffffff', S.sky, false);
    for (const e of [-1, 1]) box(HALL.x0 + 2, H - 0.5, zc + e * 1.68 - 0.08, HALL.x1 - 2, H - 0.02, zc + e * 1.68 + 0.08, C.mullion, S.metal, { skip: 't', ao: 0 });
  }
  for (let x = HALL.x0 + 3; x < HALL.x1; x += 4) if (Math.abs(((x + 204.5) % 24)) > 1) box(x - 0.07, 13.5, 0.4, x + 0.07, 14.35, ZWIN - 0.4, C.oak, S.wood, { skip: 'tns', bot: true });
  for (const x of P.columnsX.concat([HALL.x0 + 12, HALL.x1 - 12])) {
    box(x - 0.35, 14.4, 0.3, x + 0.35, H - 0.05, ZWIN - 0.3, C.steel, S.metal, { skip: 'tns', bot: true });
    box(x - 0.1, 13.1, 0.3, x + 0.1, 14.4, ZWIN - 0.3, C.mullion, S.metal, { skip: 'tns', bot: true });
    for (let z = 3; z < ZWIN - 3; z += 4) B.beam([x, 13.2, z], [x, 14.4, z + 2], 0.09, C.steel, S.metal);
  }
  // פסי אור תלויים לאורך האולם
  const LAND = [-LAND_X, 0, LAND_X, ZSEC], AIRSIDE = [HALL.x0, ZSHOP, HALL.x1, ZWIN];
  for (let x = -198; x <= 198; x += 12) for (const z of [5, 13, 20, 29, 37, 46]) {
    if (z < ZSEC && Math.abs(x) > LAND_X - 4) continue;
    if (x < RAMP.x1 + 4) continue;   // המסדרון של אולם המיון
    if (z === 29 && !(x > 104 && x < 172)) continue;
    box(x - 6, 11.5, z - 0.14, x + 6, 11.66, z + 0.14, C.dark, S.metal, { skip: 'bew' });
    box(x - 6, 11.46, z - 0.1, x + 6, 11.5, z + 0.1, '#fff0d4', S.glow, { bot: true, skip: 't' });
    for (const e of [-3.6, 3.6]) B.beam([x + e, 11.66, z], [x + e, 13.5, z], 0.02, C.dark, S.metal);
    lamp(x, z, z > 42 ? 0.34 : 0.44, 8.5, { w: 11.8, d: 0.2, h: 4.2, room: z < ZSEC ? LAND : z === 29 ? null : AIRSIDE });
  }

  // ================= הקיר הצפוני (חזית הנוסעים): זכוכית עם הדלתות =================
  const doors = [-9, 0, 9];
  const inDoor = (x) => doors.some((d) => Math.abs(x - d) < 2.1);
  for (let x = -LAND_X; x < LAND_X + 0.01; x += 3) if (!inDoor(x)) box(x - 0.06, 0, -0.14, x + 0.06, 12, 0.14, C.mullion, S.metal, { skip: 'tb', ao: 0.4 }); else box(x - 0.06, 3.4, -0.14, x + 0.06, 12, 0.14, C.mullion, S.metal, { skip: 'tb' });
  { let a = -LAND_X; for (const d of doors.concat([LAND_X + 2.2])) { gx(a, Math.min(LAND_X, d - 2.2), 0.3, 12, 0); a = d + 2.2; } for (const d of doors) gx(d - 2.2, d + 2.2, 3.4, 12, 0); }
  { let a = -LAND_X; for (const d of doors.concat([LAND_X + 2.2])) { box(a, 0, -0.18, Math.min(LAND_X, d - 2.2), 0.32, 0.2, C.stoneDark, S.stone, { ao: 0.5 }); a = d + 2.2; } }
  for (const y of [4.2, 8.2]) box(-LAND_X, y - 0.07, -0.14, LAND_X, y + 0.07, 0.14, C.mullion, S.metal, { bot: true });
  // מעל הזכוכית: חיפוי עץ אנכי עד התקרה
  B.wall(-LAND_X, 0.02, LAND_X, 0.02, 12, H, C.wood, S.rib, [0, 0, 1], { g: 1 });
  box(-LAND_X, 11.8, -0.25, LAND_X, 12.05, 0.3, C.dark, S.metal, { bot: true });
  days.push([-LAND_X, 0.1, LAND_X, 0.1, 0, 1, { depth: 4.2, I: 0.42, sun: 0 }]);
  for (const d of doors) {
    box(d - 2.3, 3.0, -0.35, d + 2.3, 3.42, 0.5, C.dark, S.metal, { bot: true });
    for (const e of [-1, 1]) box(d + e * 2.2 - 0.1, 0, -0.35, d + e * 2.2 + 0.1, 3.0, 0.5, C.dark, S.metal, { ao: 0.7 });
    // כנפי הזכוכית: נפתחות באמת (shared/slide_doors.js, index.js)
    box(d - 1.9, 2.97, 0.1, d + 1.9, 3.0, 0.42, '#fff0d4', S.glow, { bot: true, skip: 't' }); lamp(d, 0.7, 0.5, 4, { w: 3.6, h: 3 });
    sign('exit', d, 3.75, 0.55, 1.6, 0.5, 's'); box(d - 0.86, 3.44, 0.4, d + 0.86, 4.04, 0.54, C.black, S.paint, { bot: true });
    days.push([d - 2, 0.1, d + 2, 0.1, 0, 1, { depth: 3, I: 0.25, sun: 0 }]);
  }
  box(-9.1, 5.24, 0.3, 9.1, 7.56, 0.48, C.black, S.paint, { bot: true }); sign('welcome', 0, 6.4, 0.5, 18, 2.2, 's');
  // הקירות הצדדיים של צד הנוסעים: אבן למטה, חיפוי עץ למעלה, לוח גדול במסגרת מוארת
  for (const s of [-1, 1]) {
    const x = s * LAND_X, n = [-s, 0, 0];
    const D = BDOOR.land, za = D.z - D.w / 2, zb = D.z + D.w / 2, west = s < 0, far = west ? ANNEX.x1 : s * HALL.x1;   // במערב — הדלת אל אולם מיון המזוודות
    for (const [p, q] of west ? [[0, za], [zb, ZSEC]] : [[0, ZSEC]]) { B.wall(x, p, x, q, 0, 9.6, C.stone, S.stone, n); box(Math.min(x, x - s * 0.1), 0, p, Math.max(x, x - s * 0.1), 0.16, q, C.slab, S.marble); wallSeg(x, p, x, q, 0.4); }
    if (west) { B.wall(x, za, x, zb, D.h, 9.6, C.stone, S.stone, n); for (const e of [za, zb]) box(x - 0.1, 0, e - 0.1, x + 0.16, D.h + 0.1, e + 0.1, C.dark, S.metal, { ao: 0.6 }); box(x - 0.1, D.h, za, x + 0.16, D.h + 0.1, zb, C.dark, S.metal, { bot: true }); box(x, D.h + 0.14, D.z - 1.62, x + 0.14, D.h + 0.94, D.z + 1.62, C.black, S.paint, { bot: true }); sign('baghall', x + 0.15, D.h + 0.54, D.z, 3.2, 0.76, 'e', 1.2); lamp(x + 0.8, D.z, 0.5, 3.4, { w: 0.3, d: 1.6, room: LAND }); }
    B.wall(x, 0, x, ZSEC, 9.6, H, C.wood, S.rib, n, { g: 1 }); box(Math.min(x, x - s * 0.12), 9.5, 0, Math.max(x, x - s * 0.12), 9.72, ZSEC, C.dark, S.metal, { bot: true });
    B.wall(far, ZSEC, x, ZSEC, 0, H, C.wall, S.plaster, [0, 0, 1]); B.wall(far, ZSEC + 0.02, x, ZSEC + 0.02, 0, 1.2, C.wood, S.wood, [0, 0, 1], { g: 1 });
    wallSeg(far, ZSEC, x, ZSEC, 0.4); // בלי זה הלכו דרך הקיר אל שטח בלי רצפה
    const a = x - s * 0.02, b = x - s * 0.2; box(Math.min(a, b), 3.7, ZSEC / 2 - 7.2, Math.max(a, b), 9.3, ZSEC / 2 + 7.2, C.black, S.paint, { bot: true });
    box(Math.min(a, b), 3.5, ZSEC / 2 - 7.2, Math.max(a, b), 3.62, ZSEC / 2 + 7.2, '#ffe2ae', S.glow, { bot: true });
    sign(s < 0 ? 'ad-w' : 'ad-e', x - s * 0.22, 6.5, ZSEC / 2, 14, 5.2, s < 0 ? 'e' : 'w');
    lamp(x - s * 1.2, ZSEC / 2, 0.5, 5, { w: 0.4, d: 12, room: LAND });
  }
  // הקירות החיצוניים מזרח/מערב (צד המטוסים)
  for (const s of [-1, 1]) {
    const x = s * HALL.x1, n = [-s, 0, 0];
    B.wall(x, ZSEC, x, ZWIN, 0, 5.2, C.stone, S.stone, n); B.wall(x, ZSEC, x, ZWIN, 5.2, H, C.wood, S.rib, n, { g: 1 });
    box(Math.min(x, x - s * 0.12), 5.1, ZSEC, Math.max(x, x - s * 0.12), 5.32, ZWIN, C.dark, S.metal, { bot: true });
    wallSeg(x, ZSEC, x, ZWIN, 0.4);
  }
  wallSeg(-LAND_X, 0, LAND_X, 0, 0.3); // החזית הצפונית (הדלתות — נקודת יציאה; לא עוברים דרכה)

  // ================= הקיר הדרומי: זכוכית ענק מול הרחבה =================
  const doorsS = P.gates.filter((g) => g.rot).map((g) => g.rot.x);
  for (let x = HALL.x0; x < HALL.x1 + 0.01; x += 3) {
    box(x - 0.08, Math.abs(x - BDOOR.apron.x) < BDOOR.apron.w / 2 ? BDOOR.apron.h : doorsS.some((d) => Math.abs(x - d) < 1.5) ? 3.05 : 0, ZWIN - 0.22, x + 0.08, H - 0.4, ZWIN + 0.15, C.mullion, S.metal, { skip: 'tb', ao: 0.4 });
    if (x > RAMP.x1 && x < HALL.x1 - 1 && !doorsS.some((d) => Math.abs(x + 1.5 - d) < 2.4)) days.push([x + 0.14, ZWIN - 0.1, x + 2.86, ZWIN - 0.1, 0, -1, { depth: 3.6, I: 0, sun: 0.42, len: 5.0, sill: 0.35, skew: 0.5 }]);
  }
  days.push([RAMP.x1, ZWIN - 0.1, HALL.x1, ZWIN - 0.1, 0, -1, { depth: 5.5, I: 0.46, sun: 0 }], [BDOOR.apron.x - 3.2, ZWIN - 0.1, BDOOR.apron.x + 3.2, ZWIN - 0.1, 0, -1, { depth: 6, I: 0.5, sun: 0 }]);
  gx(RAMP.x1, HALL.x1, 3.05, H - 0.4, ZWIN); gx(HALL.x0, RAMP.x1, RAMP.h, H - 0.4, ZWIN);
  { const cut = [RAMP.x1, ...[...doorsS].sort((a, b) => a - b).flatMap((d) => [d - 1.3, d + 1.3]), HALL.x1];   // פתוח בדלתות השרוולים
    for (let i = 0; i < cut.length; i += 2) { const a = cut[i], b = cut[i + 1]; gx(a, b, 0.42, 3.05, ZWIN); box(a, 0, ZWIN - 0.5, b, 0.42, ZWIN + 0.1, C.stoneDark, S.stone, { ao: 0.6 });   // אדן אבן נמוך
      box(a, 0.42, ZWIN - 0.55, b, 0.47, ZWIN - 0.05, C.wood, S.wood, { ao: 0 }); } }
  for (const y of [5.2, 10.4]) box(HALL.x0, y - 0.08, ZWIN - 0.2, HALL.x1, y + 0.08, ZWIN + 0.15, C.mullion, S.metal, { bot: true });
  box(HALL.x0, H - 0.4, ZWIN - 0.3, HALL.x1, H, ZWIN + 0.2, C.dark, S.metal, { bot: true });
  wallSeg(HALL.x0, ZWIN - 0.2, HALL.x1, ZWIN - 0.2, 0.3);
  // דלתות העלייה לשרוולים: פורטל עץ, משקוף מואר, דלת זכוכית ושטיח
  for (const x of doorsS) {
    for (const e of [-1, 1]) { box(x + e * 1.3 - 0.2, 0, ZWIN - 0.95, x + e * 1.3 + 0.2, 3.0, ZWIN - 0.1, C.wood, S.wood, { ao: 0.7 }); box(x + e * 1.08 - 0.02, 0.05, ZWIN - 0.96, x + e * 1.08 + 0.02, 2.62, ZWIN - 0.92, '#ffe2ae', S.glow, { ao: 0 }); }
    box(x - 1.5, 2.62, ZWIN - 0.95, x + 1.5, 3.1, ZWIN - 0.1, C.wood, S.wood, { bot: true, g: 0 });
    // הדלתות עצמן — כנפיים שנפתחות לנוסעים (index.js · gateDoors); מאחוריהן מבואה עם מדרגות אל השרוול
    { const z0 = ZWIN - 0.1, z1 = ZWIN + 3.4; for (const e of [-1, 1]) box(x + e * 1.34 - 0.1, 0, z0, x + e * 1.34 + 0.1, 3.0, z1, '#d8d2c6', S.plaster, { ao: 0.5 }); box(x - 1.44, 2.9, z0, x + 1.44, 3.05, z1, '#e9e5dc', S.plaster, { bot: true }); box(x - 1.3, 2.86, z0 + 0.7, x + 1.3, 2.9, z0 + 0.84, '#ffe9c6', S.glow, { bot: true }); box(x - 1.44, 0, z1 - 0.1, x + 1.44, 3.0, z1, '#b9b0a0', S.plaster);
      box(x - 1.24, 0.004, z0, x + 1.24, 0.014, z1 - 0.1, '#6b2230', S.carpet, { ao: 0 }); for (let k = 0; k < 5; k++) box(x - 1.24, k * 0.17, z0 + 1.9 + k * 0.28, x + 1.24, (k + 1) * 0.17, z1 - 0.1, '#8d8578', S.stone, { ao: 0.3 }); }
    block(x - 1.5, ZWIN - 0.95, x + 1.5, ZWIN); lamp(x, ZWIN - 1.4, 0.6, 3.6, { w: 2.2, h: 2.6 });
    box(x - 1.1, 0.004, ZWIN - 3.2, x + 1.1, 0.014, ZWIN - 0.6, '#6b2230', S.carpet, { ao: 0 });
    // החבלים של התור (crowd.js · gateWays): שלושה טורים, פתוחים לסירוגין בקצה, והכניסה מהטיילת
    for (const [dx, za, zb] of [[0.8, 43.7, 48.0], [-0.8, 44.5, 49.1], [-2.4, 43.7, 47.5], [-4.0, 43.7, 48.2]]) {
      const n = 3, X = x + dx; for (let k = 0; k <= n; k++) { const z = za + (zb - za) * k / n; B.cyl(X, 0, z, 0.15, 0.03, '#2b2f33', S.metal, 10); B.cyl(X, 0.03, z, 0.026, 0.94, C.steel, S.chrome, 6); B.cyl(X, 0.95, z, 0.045, 0.06, '#2b2f33', S.metal, 6); }
      box(X - 0.012, 0.86, za, X + 0.012, 0.92, zb, '#a5262c', S.paint, { ao: 0, bot: true }); block(X - 0.05, za, X + 0.05, zb);
    }
  }

  // ================= עמודים: בסיס אבן, טבעת פלדה ואור, גוף בהיר שנפתח למעלה =================
  for (const x of P.columnsX) for (const z of [ZSEC, 37.2]) {
    if (Math.abs(x) < 26) continue;
    B.lathe(x, 0, z, [[0.64, 0, '#38332d', S.marble], [0.64, 0.16, C.stoneDark, S.stone], [0.6, 0.18, C.stoneDark, S.stone], [0.6, 2.5, C.steel, S.chrome], [0.64, 2.52, C.steel, S.chrome], [0.64, 2.6, '#ffe2ae', S.glow], [0.57, 2.61, '#ffe2ae', S.glow], [0.57, 2.68, '#d9d0c0', S.plaster], [0.52, 2.7, '#d9d0c0', S.plaster], [0.52, 12.2, '#d9d0c0', S.plaster], [1.5, 14.4]], 16, '#d9d0c0', S.plaster, { ao: 0.85 });
    block(x - 0.6, z - 0.6, x + 0.6, z + 0.6); tall(x - 0.64, z - 0.64, x + 0.64, z + 0.64);
    if (z > 30 && Math.abs(x) % 48 === 0) { F.bin(x + 1.35, z, 0); block(x + 0.75, z - 0.22, x + 1.97, z + 0.22); }
  }

  // ================= צד הנוסעים =================
  // ---- מודיעין: דלפק עם קצוות עגולים, חיפוי עץ, פס אור, משטח אבן ----
  {
    const { x, z } = P.counters.info;
    box(x - 2.55, 0, z - 0.4, x + 2.55, 0.1, z + 0.4, '#1d1f22', S.metal); box(x - 2.55, 0.1, z - 0.45, x + 2.55, 0.98, z + 0.45, C.wood, S.rib, { g: 1, skip: 'ew' });
    for (const e of [-1, 1]) B.lathe(x + e * 2.55, 0, z, [[0.4, 0, '#1d1f22'], [0.4, 0.1, C.woodDark, S.wood], [0.45, 0.1, C.woodDark, S.wood], [0.45, 0.88, '#ffdca0', S.glow], [0.45, 0.94, C.woodDark, S.wood], [0.45, 0.98, C.slab, S.marble], [0.53, 1.0, C.slab, S.marble], [0.53, 1.08, C.slab, S.marble], [0, 1.08]], 16, C.woodDark, S.wood);
    for (const e of [-1, 1]) box(x - 2.55, 0.88, z + e * 0.455 - 0.006, x + 2.55, 0.94, z + e * 0.455 + 0.006, '#ffdca0', S.glow);
    box(x - 2.55, 1.0, z - 0.53, x + 2.55, 1.08, z + 0.53, C.slab, S.marble, { bot: true, ao: 0 });
    for (const dx of [-1.4, 1.4]) { F.monitor(x + dx, 1.08, z + 0.12, 0); bx(x + dx + 0.02, 1.08, z + 0.36, 0.4, 0.02, 0.14, '#22252a', S.rubber); }
    // מעמד עלונים ופעמון
    for (let i = 0; i < 4; i++) box(x - 0.42 + i * 0.22, 1.08, z - 0.36, x - 0.24 + i * 0.22, 1.34, z - 0.3, ['#2f6f9e', '#c08a24', '#3f8a4a', '#a5303a'][i], S.paint, { lean: 0.05 });
    B.lathe(x + 0.7, 1.08, z - 0.25, [[0.06, 0], [0.06, 0.02], [0.045, 0.05], [0, 0.065]], 8, '#c9a24a', S.gold, { ao: 0 });
    B.cyl(x + 3.4, 0, z, 0.09, 4.9, C.steel, S.chrome, 10); B.cyl(x + 3.4, 0, z, 0.2, 0.05, C.steel, S.chrome, 12);
    box(x + 2.4, 4.85, z - 0.18, x + 4.4, 5.55, z + 0.18, C.dark, S.metal, { bot: true });
    for (const f of ['n', 's']) sign('info', x + 3.4, 5.2, z + (f === 'n' ? -0.2 : 0.2), 1.9, 0.62, f);
    block(x - 3, z - 0.45, x + 3, z + 0.45); block(x + 3.25, z - 0.15, x + 3.55, z + 0.15);
    spots.push({ kind: 'worker', x: x - 1.4, z: z + 1.0, yaw: 0, tag: 'info' }, { kind: 'worker', x: x + 1.4, z: z + 1.0, yaw: 0, tag: 'info' });
    lamp(x, z, 0.5, 4.5, { w: 5, h: 3 });
    planter(-11, 6); planter(11, 6); planter(-24, 3); planter(24, 3);
  }
  // ---- עגלות מזוודות ליד הכניסות ----
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) F.trolley(s * (14.2 + i * 0.36), 1.15, s * Math.PI / 2);
    B.beam([s * 13.4, 0.1, 0.62], [s * 18.2, 0.1, 0.62], 0.05, C.steel, S.chrome); B.beam([s * 13.4, 0.1, 1.68], [s * 18.2, 0.1, 1.68], 0.05, C.steel, S.chrome);
    for (const z of [0.6, 1.7]) box(s * 13.36 - 0.04, 0, z - 0.04, s * 13.36 + 0.04, 1.2, z + 0.04, C.steel, S.chrome); box(s * 13.36 - 0.03, 0.82, 0.6, s * 13.36 + 0.03, 1.16, 1.7, '#a12c2c', S.carpaint, { bot: true }); box(s * 13.36 - 0.035, 0.74, 0.6, s * 13.36 + 0.035, 0.78, 1.7, '#d9d0c0', S.paint, { bot: true });
    block(s * 13.3, 0.5, s * 17.7, 1.8);
  }
  // ---- לוח הטיסות הראשי (מושעה מהתקרה, שני צדדים) ----
  {
    const b = P.board, x0 = b.x - b.w / 2 - 0.3, x1 = b.x + b.w / 2 + 0.3;
    box(x0, b.y - b.h / 2 - 0.3, b.z - 0.25, x1, b.y + b.h / 2 + 0.5, b.z + 0.25, C.black, S.paint, { bot: true });
    for (const e of [x0, x1]) box(e - 0.06, b.y - b.h / 2 - 0.35, b.z - 0.3, e + 0.06, b.y + b.h / 2 + 0.55, b.z + 0.3, C.steel, S.metal, { bot: true });
    box(x0, b.y - b.h / 2 - 0.4, b.z - 0.3, x1, b.y - b.h / 2 - 0.3, b.z + 0.3, C.steel, S.metal, { bot: true });
    for (const dx of [-b.w / 2 + 1, b.w / 2 - 1]) B.beam([b.x + dx, b.y + b.h / 2 + 0.5, b.z], [b.x + dx, H - 1.6, b.z], 0.08, C.steel, S.metal);
    signs.push({ cell: 'board', x: b.x, y: b.y, z: b.z - 0.27, w: b.w, h: b.h, face: 'n', glow: 1.4, dynamic: true });
    signs.push({ cell: 'board', x: b.x, y: b.y, z: b.z + 0.27, w: b.w, h: b.h, face: 's', glow: 1.4, dynamic: true });
  }
  // ---- דלפקי הצ'ק-אין: 3 עמדות, מאזניים, ומאחור מסוע עם מזוודות שנכנס לקיר ----
  P.checkin.forEach((ck, ci) => {
    const { x, w } = ck, x0 = x - w / 2, x1 = x + w / 2, col = isOurs(ck.airline) ? AIR.body : AIRLINES[ck.airline] ? AIRLINES[ck.airline].color : '#335';
    // הקיר: בסיס, גומחת המסוע (0.4–1.5), חיפוי עץ מעל, גגון עם אור
    box(x0, 0, 21.4, x1, 0.4, 22.1, C.dark, S.metal, { ao: 0.9 }); box(x0, 1.55, 21.4, x1, 4.6, 22.1, C.wood, S.rib, { g: 1, bot: true });
    box(x0, 0.4, 21.95, x1, 1.55, 22.1, '#1b1d20', S.paint, { skip: 'tew' }); box(x0, 0.4, 21.92, x1, 1.55, 21.95, '#202327', S.paint, { skip: 'stew' });
    for (const e of [x0, x1]) box(e - 0.18, 0, 21.2, e + 0.18, 4.6, 22.2, C.stone, S.stone, { ao: 0.7 });
    box(x0 - 0.25, 4.6, 19.7, x1 + 0.25, 4.95, 22.3, '#e0d7c6', S.plaster, { bot: true }); box(x0 - 0.27, 4.62, 19.66, x1 + 0.27, 4.93, 19.72, col, S.carpaint);
    for (let i = 0; i < 3; i++) box(x0 + 0.9 + i * 3.8, 4.57, 20.15, x0 + 3.7 + i * 3.8, 4.6, 20.35, '#fff0d4', S.glow, { bot: true });
    lamp(x, 20.2, 0.62, 5, { w: w - 1, d: 0.3, h: 3.4, room: LAND });
    sign('ck-' + ck.airline, x, 3.55, 21.33, w - 0.6, 1.8, 'n', 1.2);
    // המסוע: גומי שחור בין שפות נירוסטה, ומזוודות
    box(x0 + 0.18, 0.4, 21.3, x1 - 0.18, 0.62, 21.36, C.steel, S.chrome, { ao: 0 }); box(x0 + 0.18, 0.4, 21.36, x1 - 0.18, 0.56, 21.95, '#1f2124', S.rubber, { ao: 0, skip: 'n' });
    for (let i = 0; i < 6; i++) if ((i + ci) % 4 !== 3) F.suitcase(x0 + 1.2 + i * 1.75 + ((i * 7 + ci) % 5) * 0.1, 0.56, 21.62, Math.PI / 2 + ((i * 3 + ci) % 3 - 1) * 0.12, BAGS[(i * 3 + ci) % 8], 0.95, i % 3 === 1);
    for (let i = 0; i < 3; i++) {
      const dx = x0 + 0.6 + i * 3.8, cx = dx + 1.7;
      F.desk(cx + 0.55, 20.0, 2.3, 0.8, Math.PI, { body: '#cfc6b6', panel: i % 2 ? '#ded6c8' : '#ded6c8', pk: S.marble, n: 2, glow: '#ffdca0' });
      box(cx - 0.55, 0.42, 19.565, cx + 1.65, 0.6, 19.6, col, S.carpaint, { ao: 0 });
      F.monitor(cx + 0.35, 1.05, 20.12, 0); bx(cx + 0.35, 1.05, 20.3, 0.36, 0.02, 0.13, '#22252a', S.rubber); bx(cx + 1.15, 1.05, 20.05, 0.26, 0.16, 0.3, '#3a3e43', S.paint); bx(cx + 1.15, 1.2, 19.95, 0.18, 0.012, 0.12, '#f2efe6', S.paint);
      // המשקל: מסגרת נירוסטה, משטח גלילים, עמודון עם תצוגה
      const sx = dx + 0.58;
      box(sx - 0.62, 0, 19.1, sx + 0.62, 0.34, 20.4, '#8d959b', S.metal, { ao: 0.9 }); box(sx - 0.5, 0.34, 19.14, sx + 0.5, 0.38, 20.36, '#26282b', S.rib, { g: 0 });
      for (const e of [-1, 1]) box(sx + e * 0.58 - 0.04, 0.34, 19.1, sx + e * 0.58 + 0.04, 0.46, 20.4, C.steel, S.chrome, { ao: 0 });
      box(sx + 0.52, 0.46, 19.62, sx + 0.6, 1.12, 19.7, C.steel, S.chrome, { ao: 0 }); box(sx + 0.36, 1.1, 19.58, sx + 0.76, 1.3, 19.68, '#15171a', S.paint, { ao: 0 }); box(sx + 0.42, 1.15, 19.57, sx + 0.7, 1.25, 19.578, '#7be08f', S.glow);
      if ((i + ci) % 2 === 0) F.suitcase(sx, 0.38, 19.7, 0.2, BAGS[(ci * 3 + i) % 8], 1);
      spots.push({ kind: 'worker', x: cx, z: 20.9, yaw: 0, tag: 'ck-' + ck.airline });
      for (let q = 0; q < 4; q++) { const qx = cx + (q % 2 ? 0.25 : -0.15), qz = 18.3 - q * 1.15; spots.push({ kind: 'queue', x: qx, z: qz, yaw: Math.PI, tag: 'ck-' + ck.airline }); }
    }
    block(x0 - 0.18, 20.3, x1 + 0.18, ZSEC); for (let i = 0; i < 3; i++) { const dx = x0 + 0.6 + i * 3.8; block(dx + 1.05, 19.55, dx + 3.4, 20.5); block(dx - 0.06, 19.08, dx + 1.22, 20.5); } tall(x0 - 0.2, 21.2, x1 + 0.2, 22.3, 5);
    // עמודי תור עם סרט (זיגזג)
    for (let r = 0; r < 3; r++) {
      const zr = 16.8 - r * 2.2;
      for (let px = x0 + 0.4; px <= x1 - 0.4 + 1e-3; px += (w - 0.8) / 4) F.post(px, zr);
      const a = r % 2 ? x0 + 0.4 : x0 + 2.5, b = r % 2 ? x1 - 2.5 : x1 - 0.4;
      box(a, 0.86, zr - 0.01, b, 0.925, zr + 0.01, col, S.fabric, { bot: true });
      block(a, zr - 0.06, b, zr + 0.06);
    }
  });
  // ---- קפה הטרמינל (צד הנוסעים, מערב) ----
  {
    const r = R.cafe, z = r.z0;
    box(r.x0, 0, z, r.x1, 4.2, z + 0.3, '#8a6242', S.rib, { g: 1 }); box(r.x0 + 1, 4.2, z - 0.1, r.x1, 4.34, z + 2.9, '#3b2a1d', S.wood, { bot: true });
    F.rack(r.x0 + 4.4, z + 0.5, 4.6, 0, { h: 1.9, lv: 3, d: 0.36, y: 1.0, pal: ['#6d4326', '#c9b28a', '#8a2f2a', '#3b5a48'], pw: 0.14, frame: '#3b2a1d' });
    F.rack(r.x0 + 13.4, z + 0.5, 4.6, 0, { h: 1.9, lv: 3, d: 0.36, y: 1.0, pal: ['#d8cbb0', '#7d5734', '#a5752f'], pw: 0.1, frame: '#3b2a1d' });
    sign('cafe', r.x0 + 9, 3.6, z + 0.36, 8, 1.1, 's');
    F.desk(r.x0 + 9, z + 1.95, 14, 0.9, 0, { panel: '#6b4529', body: '#3b2a1d', n: 14 });
    coffeeBar(r.x0 + 4.2, z + 1.9, 0); vitrine(r.x0 + 11.6, z + 1.95, 4.2, 0);
    for (let i = 0; i < 5; i++) { const lx = r.x0 + 3.4 + i * 2.8; B.beam([lx, 2.75, z + 1.95], [lx, 4.2, z + 1.95], 0.015, C.dark, S.metal); B.lathe(lx, 2.45, z + 1.95, [[0, 0.02, '#ffe2ae', S.glow], [0.17, 0.02], [0.2, 0], [0.06, 0.26], [0, 0.3]], 10, '#1f2226', S.metal, { ao: 0 }); lamp(lx, z + 2.2, 0.42, 4.2, { h: 2.4 }); }
    block(r.x0 + 2, z, r.x0 + 16, z + 2.45); block(r.x0, 0, r.x1, z + 0.3); for (const xx of [r.x0, r.x1]) box(xx - 0.1, 0, 0.2, xx + 0.1, 4.2, z + 0.3, '#8a6242', S.rib, { g: 1 }); // מאחורי הקיר — סגור
    spots.push({ kind: 'worker', x: r.x0 + 6, z: z + 0.95, yaw: Math.PI, tag: 'cafe' });
    cafeTables(r.x0 + 3, z + 4, r.x1 - 2, r.z1, 'cafe');
  }
  // מכונת אספרסו, מטחנה וכוסות (על דלפק בגובה 1.05)
  function coffeeBar(x, z, yaw, h = 1.05) {
    at(x, h, z, yaw, () => B.quiet(() => {
      bx(0, 0.06, -0.05, 0.86, 0.4, 0.5, '#b9bfc3', S.chrome); bx(0, 0, -0.05, 0.8, 0.06, 0.46, '#22252a', S.metal); bx(0, 0.46, -0.05, 0.9, 0.05, 0.54, '#8a2f2a', S.carpaint); bx(0, 0.06, 0.24, 0.7, 0.04, 0.16, '#3a3e43', S.metal);
      for (const e of [-0.2, 0.2]) { bx(e, 0.24, 0.24, 0.09, 0.07, 0.12, '#22252a', S.rubber); B.beam([e, 0.24, 0.28], [e, 0.23, 0.42], 0.03, '#17181a', S.rubber); }
      B.lathe(0.72, 0, 0, [[0.11, 0], [0.11, 0.3], [0.05, 0.34], [0.13, 0.52, '#5a3a22', S.glass], [0.13, 0.6]], 10, '#2a2e33', S.metal, { ao: 0 });
      for (let i = 0; i < 6; i++) B.cyl(-0.62 - (i % 3) * 0.1, Math.floor(i / 3) * 0.09, (i % 2) * 0.1, 0.045, 0.085, '#efe7d6', S.tile, 7);
    }));
  }
  // ויטרינה: בסיס עץ, מדפי זכוכית, מאפים בצורות שונות (על דלפק או עומדת)
  function vitrine(x, z, w, yaw, h = 1.05, base = false) {
    at(x, 0, z, yaw, () => {
      if (base) F.desk(0, 0, w, 0.95, 0, { h, panel: '#6b4529', body: '#3b2a1d' });
      Gb.at(x, 0, z, yaw, () => { gbox(-w / 2, h, -0.34, w / 2, h + 0.62, 0.36); });
      for (const e of [-w / 2, w / 2]) box(e - 0.015, h, -0.34, e + 0.015, h + 0.62, 0.36, C.steel, S.chrome, { skip: 'ew', ao: 0 });
      box(-w / 2, h + 0.62, -0.36, w / 2, h + 0.66, 0.38, '#2a1d14', S.wood, { bot: true, ao: 0 }); box(-w / 2 + 0.05, h + 0.6, 0.28, w / 2 - 0.05, h + 0.615, 0.32, '#ffe2ae', S.glow, { bot: true });
      B.quiet(() => { for (let l = 0; l < 2; l++) {
        const y = h + 0.02 + l * 0.3; if (l) box(-w / 2 + 0.03, y - 0.015, -0.3, w / 2 - 0.03, y, 0.22, '#cfd8da', S.glass, { bot: true });
        const n = Math.floor((w - 0.2) / 0.24);
        for (let i = 0; i < n; i++) { const px = -w / 2 + 0.2 + i * 0.24, t = Math.floor(i / 3 + l * 2) % 4;
          for (const pz of [-0.14, 0.1]) {
            if (t === 0) B.lathe(px, y, pz, [[0.06, 0, '#9a5a2a'], [0.1, 0.03, '#c98a45'], [0.08, 0.075, '#c98a45'], [0, 0.09]], 6, '#c98a45', S.fabric, { ao: 0 });
            else if (t === 1) { bx(px, y, pz, 0.18, 0.05, 0.1, '#6b3b1e', S.fabric); bx(px, y + 0.05, pz, 0.18, 0.04, 0.1, '#f0dfc0', S.paint); bx(px, y + 0.09, pz, 0.05, 0.03, 0.05, '#a5303a', S.paint); }
            else if (t === 2) B.lathe(px, y, pz, [[0.05, 0, '#e8d7b9', S.paint], [0.075, 0.07, '#5a3018'], [0.09, 0.09, '#5a3018'], [0.05, 0.13, '#5a3018'], [0, 0.14]], 7, '#5a3018', S.fabric, { ao: 0 });
            else bx(px, y, pz, 0.2, 0.06, 0.12, '#d8a65a', S.fabric);
          } }
      } });
    });
  }
  function cafeTables(x0, z0, x1, z1, tag) {
    let q = 0;
    for (let x = x0 + 1.6; x < x1 - 1.2; x += 4.2) for (let z = z0 + 1.4; z < z1 - 1.0; z += 3.6) {
      F.roundTable(x, z); q++;
      B.quiet(() => { if (q % 2) { B.cyl(x - 0.2, 0.75, z + 0.1, 0.045, 0.09, '#efe7d6', S.tile, 8); B.cyl(x - 0.2, 0.75, z + 0.1, 0.08, 0.012, '#efe7d6', S.tile, 8); } bx(x + 0.12, 0.75, z - 0.14, 0.13, 0.09, 0.09, '#2a2e33', S.metal); if (q % 3 === 0) bx(x + 0.18, 0.75, z + 0.18, 0.2, 0.015, 0.2, '#a5303a', S.paint); });
      for (const [dx, yaw] of [[-0.95, -Math.PI / 2], [0.95, Math.PI / 2]]) {
        F.chair(x + dx, z, -yaw, tag === 'food' ? (q % 2 ? '#a5472f' : '#c08a3a') : '#8a5a34', tag === 'food' ? S.paint : S.wood);
        spots.push({ kind: 'sit', x: x + dx * 0.98, z, yaw: -yaw, tag, table: true }); // פונים אל השולחן
      }
      block(x - 1.3, z - 0.6, x + 1.3, z + 0.6);
    }
  }
  // ---- דלפק מלון השדה ----
  {
    const { x, z, w } = P.counters.hotel;
    box(x - w / 2, 0, z + 1.4, x + w / 2, 4.2, z + 1.8, '#4a3550', S.rib, { g: 1, ao: 0.8 }); box(x - w / 2 - 0.1, 4.2, z + 0.2, x + w / 2 + 0.1, 4.36, z + 1.9, C.woodDark, S.wood, { bot: true });
    for (const e of [-1, 1]) box(x + e * (w / 2) - 0.14, 0, z + 1.2, x + e * (w / 2) + 0.14, 4.2, z + 1.85, C.stone, S.stone);
    F.desk(x, z + 0.35, w - 1.2, 0.7, Math.PI, { h: 1.1, panel: '#d8c7a4', pk: S.marble, body: '#6b4a2e', top: '#c9a24a', tk: S.gold });
    F.monitor(x + 1.2, 1.1, z + 0.45, 0); B.lathe(x - 1.6, 1.1, z + 0.35, [[0.07, 0], [0.12, 0.12], [0.06, 0.26], [0.08, 0.3]], 10, '#2f5f7a', S.carpaint, { ao: 0 });
    for (let i = 0; i < 7; i++) B.ball(x - 1.6 + Math.cos(i * 0.9) * 0.1, 1.5 + (i % 3) * 0.06, z + 0.35 + Math.sin(i * 0.9) * 0.1, 0.06, i % 2 ? '#f0e6d0' : '#4d7d3a', S.leaf, 6);
    B.quiet(() => { for (let i = 0; i < 10; i++) bx(x - 2.9 + (i % 5) * 0.3, 1.5 + Math.floor(i / 5) * 0.32, z + 1.37, 0.2, 0.24, 0.05, '#c9a24a', S.gold); }); // לוח המפתחות
    sign('hotel', x, 2.9, z + 1.38, 4.6, 1.6, 'n');
    box(x - 3, 4.17, z + 0.5, x + 3, 4.2, z + 0.62, '#ffe2ae', S.glow, { bot: true }); lamp(x, z + 0.2, 0.75, 4.6, { w: 6, room: LAND });
    block(x - w / 2, z, x + w / 2, ZSEC); tall(x - w / 2, z + 1.2, x + w / 2, z + 1.9, 4.3);
    spots.push({ kind: 'worker', x, z: z + 1.05, yaw: 0, tag: 'hotel' });
  }
  // ---- השכרת רכב · מוניות + כספומטים + אבידות ----
  {
    const { x, z, w } = P.counters.rental;
    F.desk(x, z - 0.2, w, 0.8, 0, { panel: '#b8641f', pk: S.carpaint, body: '#3a3e43' });
    box(x - w / 2, 0, 0.3, x + w / 2, 4.2, 0.6, '#3d4248', S.block); box(x - w / 2, 3.72, 0.6, x + w / 2, 3.8, 0.7, '#ffb765', S.glow, { bot: true });
    sign('rental', x, 3.0, 0.62, 8, 1.2, 's');
    for (const e of [-3, 0.6, 4]) { F.monitor(x + e, 1.05, z - 0.3, Math.PI); bx(x + e + 0.7, 1.05, z - 0.1, 0.24, 0.03, 0.32, '#f2efe6', S.paint); }
    lamp(x, z + 0.2, 0.6, 4.6, { w: w - 2, room: LAND });
    block(x - w / 2, 0.3, x + w / 2, z + 0.25);
    spots.push({ kind: 'worker', x: x - 2, z: z - 1.2, yaw: Math.PI, tag: 'rental' }, { kind: 'worker', x: x + 2.5, z: z - 1.2, yaw: Math.PI, tag: 'rental' });
    for (const a of P.counters.atm) {
      box(a.x - 0.5, 0, a.z - 0.4, a.x + 0.5, 0.9, a.z + 0.62, '#22496e', S.carpaint, { ao: 0.9 }); box(a.x - 0.5, 0.9, a.z - 0.4, a.x + 0.5, 2.1, a.z + 0.36, '#22496e', S.carpaint);
      box(a.x - 0.34, 1.12, a.z + 0.36, a.x + 0.34, 1.6, a.z + 0.4, '#15171a', S.paint, { ao: 0 }); box(a.x - 0.28, 1.18, a.z + 0.4, a.x + 0.28, 1.54, a.z + 0.41, '#8fcaf2', S.glow);
      box(a.x - 0.38, 0.9, a.z + 0.36, a.x + 0.38, 0.95, a.z + 0.7, C.steel, S.chrome, { ao: 0 });
      B.quiet(() => { for (let i = 0; i < 12; i++) bx(a.x - 0.12 + (i % 3) * 0.08, 0.95, a.z + 0.44 + Math.floor(i / 3) * 0.06, 0.055, 0.02, 0.04, '#e6e2d8', S.paint); });
      box(a.x - 0.2, 1.7, a.z + 0.36, a.x + 0.2, 1.75, a.z + 0.4, '#f2c230', S.glow, { ao: 0 }); box(a.x - 0.5, 2.1, a.z - 0.4, a.x + 0.5, 2.72, a.z + 0.44, '#16304a', S.carpaint, { bot: true });
      block(a.x - 0.5, a.z - 0.4, a.x + 0.5, a.z + 0.7);
    }
    block(121, 0, 124, 1.9); sign('atm', 122.5, 2.41, 1.66, 2.9, 0.56, 's'); lamp(122.5, 2.3, 0.4, 3);
    const lf = P.counters.lost;
    F.desk(lf.x, lf.z + 0.35, lf.w, 0.7, Math.PI, { panel: '#566573', pk: S.wood, body: '#3a444d' });
    box(lf.x - lf.w / 2, 0, lf.z + 1.4, lf.x + lf.w / 2, 3.6, lf.z + 1.7, '#5b6874', S.block);
    sign('lost', lf.x, 2.95, lf.z + 1.38, 4.2, 0.8, 'n');
    // מדף עם מציאות: מזוודות ומטריות
    box(lf.x - 2.2, 1.35, lf.z + 1.0, lf.x + 2.2, 1.4, lf.z + 1.4, C.oak, S.wood, { bot: true });
    for (let i = 0; i < 6; i++) F.suitcase(lf.x - 1.8 + i * 0.72, 1.4, lf.z + 1.2, 0, BAGS[(i * 5 + 2) % 8], 0.62 + (i % 3) * 0.1);
    F.monitor(lf.x + 1.2, 1.05, lf.z + 0.4, 0); lamp(lf.x, lf.z + 0.2, 0.55, 4, { w: 3, room: LAND });
    block(lf.x - lf.w / 2, lf.z, lf.x + lf.w / 2, ZSEC);
    spots.push({ kind: 'worker', x: lf.x, z: lf.z + 1.05, yaw: 0, tag: 'lost' });
  }
  // ---- שירותים בצד הנוסעים ----
  room(R.wcLand, 'wc', 's', { wc: true });
  for (const z of [3.2, 8.2]) { box(149.2, 0.42, z - 1.5, 149.7, 0.48, z + 1.5, C.wood, S.wood, { bot: true, ao: 0.4 }); for (const e of [-1.2, 1.2]) box(149.24, 0, z + e - 0.04, 149.66, 0.42, z + e + 0.04, '#3a3e43', S.metal, { skip: 't' }); block(149.15, z - 1.5, 150, z + 1.5); }
  // ספסלי עץ עם משענת, פחים ועציצים בצד הנוסעים
  for (const x of [-60, -40, 40, 60]) {
    for (let i = 0; i < 4; i++) box(x - 2, 0.42, 5.6 + i * 0.155, x + 2, 0.47, 5.73 + i * 0.155, C.wood, S.wood, { bot: true, ao: 0.4 });
    for (const e of [-1.7, 0, 1.7]) { box(x + e - 0.03, 0, 5.62, x + e + 0.03, 0.42, 6.18, '#3a3e43', S.metal, { skip: 't' }); }
    block(x - 2, 5.6, x + 2, 6.2); F.palm(x + 3.2, 5.9, 0.85); block(x + 2.62, 5.32, x + 3.78, 6.48); tall(x + 2, 4.7, x + 4.4, 7.1, 2.3);
    F.bin(x - 3.1, 5.9, Math.PI); block(x - 3.72, 5.68, x - 2.48, 6.12);
    for (const dx of [-1.2, 0, 1.2]) spots.push({ kind: 'sit', x: x + dx, z: 5.9, yaw: Math.PI, tag: 'bench', bench: true });
  }
  for (const x of [-96, 96, -120, 120]) planter(x, 3.5, 1.15);

  // ================= הבידוק =================
  {
    // מחיצה: בסיס אבן, זכוכית עד 3.2 מ', עם פתח של 4 המסלולים
    for (const s of [-1, 1]) {
      const a = Math.min(s * 22, s * LAND_X), b = Math.max(s * 22, s * LAND_X);
      box(a, 0, ZSEC - 0.14, b, 1.1, ZSEC + 0.14, C.stone, S.stone); box(a, 1.1, ZSEC - 0.17, b, 1.15, ZSEC + 0.17, C.slab, S.marble, { ao: 0 });
      for (let x = a; x < b + 0.01; x += 2.5) box(x - 0.04, 1.15, ZSEC - 0.06, x + 0.04, 3.2, ZSEC + 0.06, C.mullion, S.metal, { skip: 'tb' });
      gx(a, b, 1.15, 3.2, ZSEC); box(a, 3.2, ZSEC - 0.1, b, 3.32, ZSEC + 0.1, C.mullion, S.metal, { bot: true });
      wallSeg(s * 22, ZSEC, s * LAND_X, ZSEC, 0.3);
    }
    box(-22.5, 4.2, ZSEC - 0.3, 22.5, 6.2, ZSEC + 0.3, '#152f45', S.carpaint, { bot: true }); box(-22.5, 4.1, ZSEC - 0.34, 22.5, 4.2, ZSEC + 0.34, C.steel, S.chrome, { bot: true });
    for (const e of [-22.2, 22.2]) box(e - 0.3, 0, ZSEC - 0.34, e + 0.3, 4.1, ZSEC + 0.34, C.stone, S.stone, { ao: 0.8 });
    sign('security', 0, 5.2, ZSEC - 0.32, 20, 1.6, 'n'); sign('dutyfree-in', 0, 5.2, ZSEC + 0.32, 20, 1.6, 's');
    P.lanes.forEach((ln, li) => {
      const X = ln.belt;
      // מסוע: מסגרת על רגליים, גלילים, שפות
      for (const [za, zb] of [[19.2, 23.0], [26.0, 29.4]]) {
        for (let z = za + 0.25; z < zb; z += 1.55) for (const e of [-0.42, 0.42]) box(X + e - 0.04, 0, z - 0.04, X + e + 0.04, 0.62, z + 0.04, '#6b7278', S.metal, { skip: 'tb' });
        box(X - 0.5, 0.58, za, X + 0.5, 0.74, zb, '#565d64', S.metal, { bot: true, ao: 0.75 }); box(X - 0.42, 0.74, za, X + 0.42, 0.765, zb, '#8e969c', S.rib, { ao: 0, skip: 'nsew', g: 0 });
        for (const e of [-0.46, 0.46]) box(X + e - 0.04, 0.74, za, X + e + 0.04, 0.82, zb, C.steel, S.chrome, { ao: 0 });
        box(X - 0.45, 0.2, za + 0.2, X + 0.45, 0.24, zb - 0.2, '#6b7278', S.metal, { ao: 0.4 });
      }
      // מכונת השיקוף: גוף, מנהרה, וילונות עופרת, פס כחול, נורית
      box(X - 0.75, 0, 23.0, X + 0.75, 0.6, 26.0, '#8f979d', S.metal, { ao: 0.95 }); box(X - 0.75, 1.42, 23.0, X + 0.75, 2.0, 26.0, '#d5d2ca', S.carpaint, { bot: true });
      for (const e of [-1, 1]) box(X + e * 0.625 - 0.125, 0.6, 23.0, X + e * 0.625 + 0.125, 1.42, 26.0, '#d5d2ca', S.carpaint, { ao: 0 });
      box(X - 0.76, 1.55, 23.2, X + 0.76, 1.68, 25.8, '#1f5f96', S.carpaint, { ao: 0 }); box(X - 0.5, 0.6, 24.4, X + 0.5, 1.42, 24.6, '#0b0c0d', S.rubber, { ao: 0 });
      box(X - 0.5, 0.74, 23.0, X + 0.5, 0.765, 26.0, '#1f2124', S.rubber, { ao: 0, skip: 'nsew' });
      for (const z of [23.02, 25.98]) for (let i = 0; i < 6; i++) box(X - 0.48 + i * 0.16, 0.8, z - 0.01, X - 0.335 + i * 0.16, 1.42, z + 0.01, i % 2 ? '#26292d' : '#1c1f22', S.rubber, { ao: 0 });
      B.cyl(X + 0.55, 2.0, 23.3, 0.06, 0.14, '#ffb03a', S.glow, 8); box(X - 0.4, 1.78, 22.985, X + 0.1, 1.9, 23.0, '#7be08f', S.glow, { ao: 0 });
      // עמדת המפענח: מסכים על זרוע
      box(X + 0.62, 0, 21.6, X + 0.72, 1.15, 21.7, '#6b7278', S.metal); F.monitor(X + 0.67, 1.05, 21.66, Math.PI / 2, 0.62, 0.38, li % 2 ? '#d08a4a' : '#5f9fc9');
      // מגשים: ערמה בתחילת המסוע, ומגשים עם חפצים בדרך
      const tray = (z, y, it) => { box(X - 0.3, y, z - 0.21, X + 0.3, y + 0.03, z + 0.21, '#5d6b78', S.paint, { ao: 0 }); for (const e of [-1, 1]) { box(X + e * 0.29 - 0.012, y, z - 0.21, X + e * 0.29 + 0.012, y + 0.1, z + 0.21, '#6d7b88', S.paint, { ao: 0 }); box(X - 0.3, y, z + e * 0.2 - 0.012, X + 0.3, y + 0.1, z + e * 0.2 + 0.012, '#6d7b88', S.paint, { ao: 0 }); }
        if (it === 1) { bx(X - 0.05, y + 0.03, z, 0.34, 0.02, 0.24, '#8d959b', S.metal, { ao: 0 }); bx(X + 0.2, y + 0.03, z, 0.09, 0.02, 0.16, '#17181a', S.glass, { ao: 0 }); } else if (it === 2) { bx(X, y + 0.03, z, 0.36, 0.2, 0.22, BAGS[(li + 2) % 8], S.leather, { ao: 0 }); bx(X, y + 0.23, z, 0.12, 0.05, 0.03, '#17181a', S.leather, { ao: 0 }); } else if (it === 3) { bx(X - 0.1, y + 0.03, z, 0.32, 0.09, 0.3, '#33404e', S.fabric, { ao: 0 }); bx(X + 0.17, y + 0.03, z, 0.09, 0.08, 0.26, '#3a2a1e', S.leather, { ao: 0 }); } };
      B.fine(() => { for (let k = 0; k < 7; k++) tray(19.45, 0.77 + k * 0.045, 0); }); // המגשים שנוסעים — props.js · createSecurity
      const ax = ln.arch;                                                                       // גלאי המתכות
      for (const e of [-1, 1]) { box(ax + e * 0.55 - 0.08, 0, 24.2, ax + e * 0.55 + 0.08, 2.2, 24.9, '#cfccc3', S.carpaint, { ao: 0.8 });  box(ax + e * 0.55 - 0.1, 0, 24.16, ax + e * 0.55 + 0.1, 0.12, 24.94, '#33383d', S.metal); }
      box(ax - 0.63, 2.2, 24.2, ax + 0.63, 2.42, 24.9, '#cfccc3', S.carpaint, { bot: true }); box(ax - 0.4, 2.26, 24.18, ax + 0.4, 2.36, 24.2, '#57d27a', S.glow);
      box(ax - 0.45, 0.004, 22.9, ax + 0.45, 0.016, 24.1, '#2d2f31', S.rubber, { ao: 0 });
      block(X - 0.75, 19.2, X + 0.5, 29.4);
      block(ax - 0.64, 24.25, ax - 0.46, 24.85); block(ax + 0.46, 24.25, ax + 0.64, 24.85);
      const dx = ln.x + 2.5;                                                                    // מחיצת מסלול
      if (dx < 21) { for (const z of [21.5, 24.5, 27.5]) box(dx - 0.04, 0, z - 0.04, dx + 0.04, 1.05, z + 0.04, C.steel, S.chrome); box(dx - 0.05, 1.02, 21.5, dx + 0.05, 1.07, 27.5, C.steel, S.chrome, { ao: 0 }); box(dx - 0.03, 0.05, 21.5, dx + 0.03, 0.11, 27.5, C.steel, S.chrome); gz(21.5, 27.5, 0.11, 1.02, dx); block(dx - 0.1, 21.5, dx + 0.1, 27.5); }
      spots.push({ kind: 'worker', x: X + 1.6, z: 21.2, yaw: Math.PI / 2, tag: 'sec' }, { kind: 'worker', x: ax + 0.75, z: 26.0, yaw: 0, tag: 'sec', act: 'beckon' });
      for (let q = 0; q < 3; q++) spots.push({ kind: 'queue', x: ax + 0.1, z: 22.6 - q * 1.1, yaw: Math.PI, tag: 'sec' });
      box(ln.x - 3, 4.06, 23.2, ln.x + 3, 4.1, 23.4, '#fff0d4', S.glow, { bot: true }); lamp(ln.x, 23.4, 0.5, 5.5, { w: 6, d: 0.3 });
    });
    for (const [a, b] of [[-22.3, -22.0], [22.0, 22.3]]) { box(a, 0, 21.5, b, 1.0, 27.5, C.stone, S.stone); block(a - 0.1, 21.5, b + 0.1, 27.5); }
  }

  // ================= צד המטוסים =================
  // ---- החנויות ----
  const SHOP = {
    'apt-books': { wall: '#4f3a2a', k: S.wood, fascia: '#3a2a1d', ceil: '#c9bca6' }, 'apt-toys': { wall: '#c7a24a', k: S.plaster, fascia: '#a5472f', ceil: '#d8d2c4' },
    'apt-pharmacy': { wall: '#a9bdb2', k: S.plaster, fascia: '#1f6b3f', ceil: '#d6dbd6' }, 'apt-gifts': { wall: '#6d3f3a', k: S.plaster, fascia: '#5a2a35', ceil: '#cdbfae' },
    'apt-electronics': { wall: '#33383e', k: S.paint, fascia: '#16181b', ceil: '#3a3e43' }, 'apt-bakery': { wall: '#8a5a3a', k: S.brick, fascia: '#4a2f1d', ceil: '#c9bca6' },
  };
  for (const s of P.shops) {
    const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z0, z1 = s.z1;
    if (s.id === 'apt-dutyfree') { dutyFree(s, x0, x1, z0, z1); continue; }
    const hgt = 4.6, D = SHOP[s.id], RM = [x0, z0, x1, z1 + 0.4], dg = 2.5;
    for (const [xx, e] of [[x0, 1], [x1, -1]]) { box(xx - 0.12, 0, z0, xx + 0.12, hgt + 0.9, z1, D.wall, D.k); box(xx - 0.22, 0, z1 - 0.35, xx + 0.22, hgt + 1.5, z1 + 0.1, C.stone, S.stone); wallSeg(xx, z0, xx, z1, 0.3); void e; }
    box(x0, 0, z0, x1, hgt + 0.9, z0 + 0.25, D.wall, D.k);
    flat(x0, z0, x1, z1, hgt, D.ceil, S.plaster, false); flat(x0, z0, x1, z1, hgt + 0.9, '#4a4743', S.concrete);
    box(x0, hgt - 0.1, z1 - 0.4, x1, hgt + 1.5, z1 + 0.05, D.fascia, S.wood, { bot: true, g: 0 }); box(x0, hgt - 0.16, z1 - 0.1, x1, hgt - 0.1, z1 + 0.09, '#ffe2ae', S.glow, { bot: true });
    sign('shop-' + s.id, s.x, hgt + 0.82, z1 + 0.07, Math.min(10, s.w - 2), 1.15, 's', 1.3);
    // חזית זכוכית עם פתח 5 מ' באמצע, אדן עץ ותצוגת ראווה
    for (const [a, b, e] of [[x0 + 0.12, s.x - dg, -1], [s.x + dg, x1 - 0.12, 1]]) {
      gx(a, b, 0.4, hgt - 0.1, z1); box(a, 0, z1 - 0.1, b, 0.4, z1 + 0.1, D.fascia, S.wood, { g: 0 });
      for (let x = a; x <= b + 0.01; x += (b - a) / 3) box(x - 0.03, 0.4, z1 - 0.05, x + 0.03, hgt - 0.1, z1 + 0.05, C.dark, S.metal, { skip: 'tb' });
      wallSeg(a, z1, b, z1, 0.15); void e;
    }
    for (const e of [-1, 1]) { box(s.x + e * dg - 0.1, 0, z1 - 0.14, s.x + e * dg + 0.1, hgt - 0.1, z1 + 0.12, C.dark, S.metal); box(s.x + e * (dg - 0.25) - 0.05, 0, z1 - 0.1, s.x + e * (dg - 0.25) + 0.05, 1.5, z1 + 0.3, '#d5d2ca', S.carpaint, { ao: 0.5 }); }
    for (const zz of [z0 + 1.6, z0 + 4.7, z0 + 7.8]) downlights(x0 + 0.8, x1 - 0.8, zz, hgt, 0.78, 5, RM, 4.6, 1.3, 0.2);
    shopInterior(s, x0, x1, z0, z1, D);
    lamp(s.x, z1 + 0.7, 0.4, 3.5, { w: 16, d: 0.2, h: 3 });
  }
  // קופה: דלפק, מסך, מסוף אשראי, שקיות
  function register(kx, kz, id, o = {}) {
    F.desk(kx, kz, 2.4, 0.9, 0, { h: 1.0, ...o });
    F.monitor(kx, 1.0, kz - 0.1, Math.PI, 0.4, 0.3, '#9fd3a8'); bx(kx + 0.5, 1.0, kz + 0.1, 0.1, 0.05, 0.18, '#1c1f22', S.rubber); bx(kx + 0.5, 1.05, kz + 0.06, 0.07, 0.01, 0.06, '#7fe0a0', S.glow);
    bx(kx - 0.75, 1.0, kz, 0.28, 0.34, 0.14, '#b98f5a', S.card); B.beam([kx - 0.83, 1.34, kz], [kx - 0.67, 1.34, kz], 0.02, '#6b4a2e', S.wood); bx(kx - 0.75, 1.0, kz + 0.2, 0.2, 0.24, 0.12, '#a5303a', S.card);
    block(kx - 1.2, kz - 0.5, kx + 1.2, kz + 0.5);
    spots.push({ kind: 'worker', x: kx, z: kz - 1.0, yaw: Math.PI, tag: 'shop-' + id });
  }
  function shopInterior(s, x0, x1, z0, z1, D) {
    const W = x1 - x0, zm = (z0 + 1.2 + z1 - 1.5) / 2, dl = z1 - 1.5 - z0 - 1.2, wz = z0 + 0.5, id = s.id, tz = z0 + 4.4;
    const CFG = {
      'apt-books': { kind: S.books, pal: ['#5a2b26', '#26415f', '#2f4a33', '#6d5a2a', '#43304f'], frame: '#5d3f28', back: '#33241a', lv: 6, h: 2.7, seg: 1.0, ph: 0.8 },
      'apt-toys': { kind: S.goods, pal: ['#b03a30', '#2f6fa5', '#d0a22c', '#3f8a4a', '#c2672a'], frame: '#e0d3b8', back: '#c9a24a', lv: 4, h: 2.5, pw: 2.36, ph: 0.86 },
      'apt-pharmacy': { pal: ['#dfe4df', '#4f9a68', '#7fb0c4', '#e6dcc8'], frame: '#e3e6e2', back: '#c9d6cd', lv: 5, h: 2.4, kind: S.goods, pw: 4.13, k: S.paint },
      'apt-gifts': { pal: ['#a5752f', '#7d2f35', '#2a5f7a', '#d8c7a4'], frame: '#4a3022', back: '#8a4a42', lv: 4, h: 2.4, kind: S.goods, pw: 5.26, ph: 0.82 },
      'apt-electronics': { pal: ['#2b2f34', '#d9dbdc', '#1f3f5f', '#5c646b'], frame: '#1f2225', back: '#2b2f33', lv: 4, h: 2.4, kind: S.goods, pw: 3.3, k: S.metal },
      'apt-bakery': { pal: ['#c98a45', '#8a5a2b', '#d8b06a', '#6b3b1e'], frame: '#6b4a2e', back: '#4a3526', lv: 4, h: 2.2, kind: S.goods, pw: 6.26 },
    }[id];
    F.rack(s.x, wz, W - 1.2, 0, CFG);
    F.rack(x0 + 0.42, zm, dl, Math.PI / 2, CFG); F.rack(x1 - 0.42, zm, dl, -Math.PI / 2, CFG);
    block(x0, z0, x1, z0 + 0.8); block(x0, z0, x0 + 0.8, z1 - 1.4); block(x1 - 0.8, z0, x1, z1 - 1.4);
    // שני אי־מדפים דו־צדדיים (לא במאפייה — שם שולחנות)
    if (id !== 'apt-bakery') for (const e of [-1, 1]) {
      const gx0 = s.x + e * 5.7, gz0 = z0 + 4.1;
      for (const f of [-1, 1]) F.rack(gx0 + f * 0.24, gz0, 3.4, f * Math.PI / 2, { ...CFG, h: 1.45, lv: Math.max(2, CFG.lv - 2), d: 0.46, light: false });
      box(gx0 - 0.5, 1.51, gz0 - 1.72, gx0 + 0.5, 1.55, gz0 + 1.72, CFG.frame, S.wood); block(gx0 - 0.5, gz0 - 1.75, gx0 + 0.5, gz0 + 1.75);
      B.fine(() => B.quiet(() => { for (let i = 0; i < 5; i++) hero(id, gx0, 1.55, gz0 - 1.35 + i * 0.67, i + (e > 0 ? 3 : 0)); }));
    }
    if (id === 'apt-bakery') {
      vitrine(s.x, z0 + 3.5, 6, 0, 0.95, true); block(s.x - 3, z0 + 3.0, s.x + 3, z0 + 4.0);
      for (const e of [-1, 1]) { const px = s.x + e * 6.3, pz = z0 + 5.6; F.roundTable(px, pz, 0.45); F.chair(px - 0.8, pz, Math.PI / 2, '#8a5a34'); F.chair(px + 0.8, pz, -Math.PI / 2, '#8a5a34'); block(px - 1.05, pz - 0.45, px + 1.05, pz + 0.45); B.cyl(px, 0.75, pz, 0.045, 0.09, '#efe7d6', S.tile, 8); }
      for (let i = 0; i < 6; i++) B.fine(() => { const px = s.x - 2.5 + i, y = 1.61; B.lathe(px, y, z0 + 3.45, [[0.14, 0], [0.2, 0.12], [0.18, 0.12]], 10, '#8a6238', S.fabric, { ao: 0 }); for (let q = 0; q < 4; q++) B.at(px, y + 0.06, z0 + 3.45, q * 0.8, () => bx(0.03 * q, 0, 0, 0.07, 0.07, 0.34, q % 2 ? '#c98a45' : '#b3702f', S.fabric)); });
    } else {
      // שולחן תצוגה באמצע: משטח עץ, רגליים, שלט, מוצרים בקבוצות מסודרות
      const tw = 2.2;
      box(s.x - tw, 0.78, z0 + 3.6, s.x + tw, 0.85, z0 + 5.2, C.oak, S.wood, { bot: true, ao: 0.6 }); box(s.x - tw + 0.15, 0.24, z0 + 3.75, s.x + tw - 0.15, 0.28, z0 + 5.05, C.woodDark, S.wood, { ao: 0.6 });
      for (const ex of [-1, 1]) for (const ez of [3.7, 5.1]) box(s.x + ex * (tw - 0.1) - 0.05, 0, z0 + ez - 0.05, s.x + ex * (tw - 0.1) + 0.05, 0.78, z0 + ez + 0.05, C.woodDark, S.wood, { skip: 'tb' });
      B.fine(() => B.quiet(() => { for (let i = 0; i < 7; i++) for (const q of [0, 1, 2]) hero(id, s.x - 1.86 + i * 0.62, 0.85, z0 + 3.95 + q * 0.45, i); for (let i = 0; i < 5; i++) bx(s.x - 1.7 + i * 0.85, 0.28, tz, 0.6, 0.34, 0.8, CFG.pal[i % CFG.pal.length], id === 'apt-books' ? S.books : S.packs, { g: 0.18 }); }));
      block(s.x - 2.2, z0 + 3.6, s.x + 2.2, z0 + 5.2);
      lamp(s.x, tz, 0.35, 3, { w: 3, h: 3 });
    }
    // תצוגת הראווה מאחורי הזכוכית
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const px = s.x + e * (3.6 + i * 1.55); if (e < 0 && i < 0) continue; bx(px, 0, z1 - 0.62, 0.62, 0.42 + (i % 2) * 0.22, 0.62, i % 2 ? '#d8cdb8' : D.fascia, S.wood); B.fine(() => B.quiet(() => hero(id, px, 0.42 + (i % 2) * 0.22, z1 - 0.62, i + (e > 0 ? 2 : 0), 2.5))); }
    // כוכב החלון: מה שמזהים מרחוק — מטוסי צעצוע ודובי ענק, ספר פתוח ענק, גלובוס, אוזניות ענק, לחמים
    B.fine(() => B.quiet(() => {
      for (const e of [-1, 1]) { const px = s.x + e * 6.1, pz = z1 - 1.5;
        if (id === 'apt-toys') { at(px, 2.7, pz, e * 0.7, () => hero(id, 0, 0, 0, e > 0 ? 0 : 4, 3.6)); B.beam([px, 3.3, pz], [px, 4.6, pz], 0.01, C.steel, S.metal); hero(id, px + e * 1.4, 0, pz - 0.2, 1, 3.4); block(px + e * 1.4 - 0.5, pz - 0.7, px + e * 1.4 + 0.5, pz + 0.3); }
        else if (id === 'apt-books') { box(px - 0.5, 0, pz - 0.3, px + 0.5, 1.0, pz + 0.3, '#5d3f28', S.wood); for (const q of [-1, 1]) { B.quad([px, 1.02, pz + 0.3], [px + q * 0.85, 1.28, pz + 0.3], [px + q * 0.85, 1.6, pz - 0.35], [px, 1.34, pz - 0.35], [-q * 0.3, 0.8, 0.5], '#f2ead6', S.paint, { both: true, flat: true }); for (let l = 0; l < 6; l++) { const t = 0.12 + l * 0.14, y0 = 1.05 + 0.32 * t, z0b = pz + 0.3 - 0.65 * t; B.quad([px + q * 0.12, y0 + 0.045, z0b], [px + q * 0.72, y0 + 0.23, z0b], [px + q * 0.72, y0 + 0.25, z0b - 0.03], [px + q * 0.12, y0 + 0.065, z0b - 0.03], [0, 0.8, 0.5], '#5a5248', S.paint, { both: true, flat: true }); } } block(px - 0.6, pz - 0.4, px + 0.6, pz + 0.4); }
        else if (id === 'apt-gifts') { B.lathe(px, 0, pz, [[0.34, 0, '#4a3022', S.wood], [0.3, 0.06, '#4a3022', S.wood], [0.06, 0.12, '#c9a24a', S.gold], [0.06, 0.8, '#c9a24a', S.gold], [0.03, 0.86, '#c9a24a', S.gold]], 12, '#c9a24a', S.gold); B.ball(px, 1.32, pz, 0.46, '#2f6f9e', S.carpaint, 16); for (let q = 0; q < 7; q++) { const a = q * 0.9, y = Math.sin(q * 2.1) * 0.24, rr = Math.sqrt(0.46 * 0.46 - y * y) * 0.93; B.ball(px + Math.cos(a) * rr * 0.78, 1.32 + y, pz + Math.sin(a) * rr * 0.78, 0.13, q % 2 ? '#5a9a4e' : '#b9a45a', S.fabric, 7, 0.9); } block(px - 0.45, pz - 0.45, px + 0.45, pz + 0.45); }
        else if (id === 'apt-electronics') { box(px - 0.35, 0, pz - 0.35, px + 0.35, 0.9, pz + 0.35, '#e6e8ea', S.carpaint); hero(id, px, 0.9, pz, 1, 4.6); block(px - 0.4, pz - 0.4, px + 0.4, pz + 0.4); }
        else if (id === 'apt-pharmacy') { for (let q = 0; q < 3; q++) for (let w = 0; w < 3 - q; w++) bx(px - 0.5 + w * 0.5 + q * 0.25, q * 0.42, pz, 0.46, 0.4, 0.34, q % 2 ? '#dfe4df' : '#3f8a5a', S.card); hero(id, px, 1.26, pz, 2, 2.2); block(px - 0.8, pz - 0.3, px + 0.8, pz + 0.3); }
      }
    }));
    block(x0, z1 - 3.1, x0 + 3.6, z1 - 0.9); // הקופה עד החלון
    for (const e of [-1, 1]) { block(Math.min(s.x + e * 3.2, s.x + e * 9.7), z1 - 1.0, Math.max(s.x + e * 3.2, s.x + e * 9.7), z1); block(s.x + e * 2.25 - 0.1, z1 - 0.1, s.x + e * 2.25 + 0.1, z1 + 0.32); }
    register(x0 + 2.4, z1 - 2.6, id, { panel: D.fascia, body: '#3a3029' });
    if (id === 'apt-electronics') for (let i = 0; i < 3; i++) { box(s.x - 5.4 + i * 3.8, 2.62, z0 + 0.26, s.x - 2.2 + i * 3.8, 4.3, z0 + 0.36, '#101214', S.paint, { bot: true }); const X = s.x - 5.3 + i * 3.8, q = (a, b, c, d, cc, o) => box(X + a, 2.7 + b, z0 + 0.36, X + c, 2.7 + d, z0 + 0.37 + o, cc, S.glow, { skip: 'tew' }), T3 = [['#3f86c4', '#7fb6dd', '#3f7a48', '#2c5a36', '#ffe9a8'], ['#c2683a', '#e8a55a', '#6b4a3a', '#46332c', '#ffe2a0'], ['#1d3a5f', '#3f6a94', '#24476b', '#162f4a', '#e6eef4']][i]; q(0, 0, 3, 1.52, T3[0], 0); q(0, 0, 3, 0.85, T3[1], 0.002); for (let h = 0; h < 10; h++) { q(h * 0.3, 0, h * 0.3 + 0.3, 0.42 + 0.2 * Math.sin(h * 0.9 + i), T3[2], 0.004); q(h * 0.3, 0, h * 0.3 + 0.3, 0.2 + 0.12 * Math.sin(h * 0.7 + i * 2 + 1), T3[3], 0.006); } q(2.2, 1.0, 2.5, 1.3, T3[4], 0.003); }
    // שלט ניאון: מכתש, עלי ושני עלים (בלי צורת פלוס — בקשת הבעלים)
    if (id === 'apt-pharmacy') { const b = (x0, y0, x1, y1, c, o = 0) => box(s.x + x0, 2.75 + y0, z0 + 0.25, s.x + x1, 2.75 + y1, z0 + 0.36 + o, c, S.glow, { bot: true }), G = '#2fae5a', L = '#9bd34a'; b(-0.34, 0, 0.34, 0.12, G); b(-0.16, 0.12, 0.16, 0.24, G); b(-0.44, 0.24, 0.44, 0.44, G); b(-0.56, 0.44, 0.56, 0.7, G); b(-0.66, 0.7, 0.66, 0.84, G, 0.01); for (let i = 0; i < 5; i++) b(0.16 + i * 0.1, 0.84 + i * 0.11, 0.34 + i * 0.1, 0.99 + i * 0.11, G); b(-0.34, 0.84, -0.2, 0.96, L); b(-0.44, 0.96, -0.16, 1.2, L); b(-0.38, 1.2, -0.24, 1.34, L); b(-0.62, 0.84, -0.46, 1.04, L); }
    spots.push({ kind: 'stand', x: s.x + 1.4, z: z0 + 2.4, yaw: 0, tag: 'shop-' + id });
  }
  // מוצר אחד בצורה מוכרת — לפי החנות
  function hero(id, x, y, z, i, s = 1) {
    const P5 = ['#a5303a', '#2a5f8f', '#c99a2e', '#2f6b45', '#c2672a'], c = P5[i % 5];
    at(x, y, z, (i * 1.3) % 0.5 - 0.25, () => {
      if (id === 'apt-books') { for (let q = 0; q < 2 + i % 3; q++) { const o = (q % 2) * 0.014 * s; bx(o, q * 0.052 * s, 0, 0.24 * s, 0.05 * s, 0.32 * s, P5[(i + q) % 5], S.leather); bx(o + 0.03 * s, q * 0.052 * s + 0.012 * s, 0.012 * s, 0.19 * s, 0.026 * s, 0.32 * s, '#d9cfba', S.paint, { skip: 'tewn' }); } if (s > 1) { bx(0, 0.2, -0.1, 0.34, 0.46, 0.05, c, S.leather, { lean: -0.08 }); bx(0, 0.4, -0.085, 0.22, 0.04, 0.045, '#d8b25a', S.gold, { lean: -0.01 }); } } else if (id === 'apt-toys') {
        const t = i % 4;
        if (t === 0) { bx(0, 0.06 * s, 0, 0.09 * s, 0.1 * s, 0.42 * s, '#e6e2d8', S.carpaint); bx(0, 0.09 * s, 0, 0.5 * s, 0.02 * s, 0.11 * s, c, S.carpaint); bx(0, 0.16 * s, -0.18 * s, 0.02 * s, 0.12 * s, 0.08 * s, c, S.carpaint); bx(0, 0.1 * s, 0.215 * s, 0.03, 0.05 * s, 0.01, '#17181a', S.glass); } // מטוס צעצוע
        else if (t === 1) { const f = '#9a6a3a'; B.ball(0, 0.12 * s, 0, 0.11 * s, f, S.fabric, 8); B.ball(0, 0.29 * s, 0, 0.085 * s, f, S.fabric, 8); for (const e of [-1, 1]) { B.ball(e * 0.07 * s, 0.36 * s, 0, 0.032 * s, f, S.fabric, 6); B.ball(e * 0.11 * s, 0.14 * s, 0.04, 0.042 * s, f, S.fabric, 6); B.ball(e * 0.07 * s, 0.04 * s, 0.08 * s, 0.045 * s, f, S.fabric, 6); } bx(0, 0.33 * s, 0.01, 0.15 * s, 0.05 * s, 0.15 * s, '#2a3f5f', S.fabric); } // דובי טייס
        else if (t === 2) { for (let q = 0; q < 4; q++) bx((q % 2 - 0.5) * 0.13 * s, Math.floor(q / 2) * 0.12 * s, 0, 0.115 * s, 0.115 * s, 0.115 * s, P5[(i + q) % 5], S.paint); } else { bx(0, 0.05 * s, 0, 0.16 * s, 0.07 * s, 0.32 * s, c, S.carpaint); bx(0, 0.12 * s, -0.01, 0.14 * s, 0.06 * s, 0.16 * s, '#26323c', S.glass); for (const ex of [-1, 1]) for (const ez of [-1, 1]) bx(ex * 0.08 * s, 0, ez * 0.1 * s, 0.03 * s, 0.07 * s, 0.07 * s, '#17181a', S.rubber); }
      } else if (id === 'apt-pharmacy') {
        if (i % 3 === 0) B.lathe(0, 0, 0, [[0.045 * s, 0], [0.045 * s, 0.15 * s], [0.02 * s, 0.17 * s, '#f0ece2'], [0.02 * s, 0.21 * s, '#f0ece2'], [0, 0.21 * s]], 8, i % 2 ? '#c2803f' : '#e6e2d8', S.carpaint, { ao: 0 });
        else if (i % 3 === 1) { bx(0, 0, 0, 0.16 * s, 0.1 * s, 0.07 * s, '#e6e6e0', S.card); bx(0, 0.03 * s, 0.002, 0.162 * s, 0.03 * s, 0.07 * s, '#3f8a5a', S.paint); } else { for (let q = 0; q < 7; q++) { const a = 0.6 + q * 0.72; B.ball(Math.sin(a) * 0.12 * s, 0.06 * s, Math.cos(a) * 0.12 * s, 0.06 * s, '#4a6f8a', S.fabric, 6); } }
      } else if (id === 'apt-gifts') {
        if (i % 3 === 0) { B.lathe(0, 0, 0, [[0.045 * s, 0], [0.05 * s, 0.11 * s], [0.042 * s, 0.11 * s, '#3a2a1e'], [0, 0.1 * s, '#3a2a1e']], 9, c, S.tile, { ao: 0 }); bx(0.065 * s, 0.03 * s, 0, 0.025 * s, 0.06 * s, 0.014, c, S.tile); } // ספל
        else if (i % 3 === 1) B.lathe(0, 0, 0, [[0.06 * s, 0], [0.035 * s, 0.04 * s], [0.028 * s, 0.26 * s, '#4a7a8f', S.glass], [0.07 * s, 0.29 * s, '#4a7a8f', S.glass], [0.075 * s, 0.35 * s, '#e6e2d8'], [0.05 * s, 0.37 * s], [0.006, 0.38 * s], [0.004, 0.45 * s]], 9, '#e0d9c8', S.paint, { ao: 0 }); // דגם מגדל הפיקוח
        else { B.lathe(0, 0, 0, [[0.07 * s, 0], [0.06 * s, 0.04 * s, '#8fb6c9', S.glass], [0.085 * s, 0.1 * s, '#8fb6c9', S.glass], [0.05 * s, 0.17 * s, '#8fb6c9', S.glass], [0, 0.185 * s]], 9, '#6b4a2e', S.wood, { ao: 0 }); }
      } else if (id === 'apt-electronics') {
        if (i % 3 === 0) { bx(0, 0, 0, 0.1 * s, 0.05, 0.1 * s, '#e6e2d8', S.paint); bx(0, 0.05, 0, 0.085 * s, 0.17 * s, 0.012, '#17181a', S.glass, { lean: -0.05 }); bx(0, 0.06, 0.013, 0.07 * s, 0.14 * s, 0.003, '#6fb6e0', S.glow, { lean: -0.041 }); } else if (i % 3 === 1) { B.lathe(0, 0, 0, [[0.06 * s, 0], [0.012, 0.015], [0.012, 0.22 * s]], 8, C.steel, S.chrome, { ao: 0 }); for (const e of [-1, 1]) B.ball(e * 0.075 * s, 0.12 * s, 0, 0.045 * s, i % 2 ? '#22252a' : '#a5303a', S.leather, 7); B.beam([-0.08 * s, 0.15 * s, 0], [-0.04 * s, 0.24 * s, 0], 0.02, '#22252a'); B.beam([0.08 * s, 0.15 * s, 0], [0.04 * s, 0.24 * s, 0], 0.02, '#22252a'); B.beam([-0.04 * s, 0.24 * s, 0], [0.04 * s, 0.24 * s, 0], 0.02, '#22252a'); } else { bx(0, 0, 0, 0.32 * s, 0.015, 0.22 * s, '#8d959b', S.metal); bx(0, 0.015, -0.11 * s, 0.32 * s, 0.21 * s, 0.012, '#22252a', S.metal, { lean: -0.05 }); bx(0, 0.03, -0.1 * s, 0.29 * s, 0.17 * s, 0.004, '#5f9fd0', S.glow, { lean: -0.041 }); }
      } else { B.lathe(0, 0, 0, [[0.08 * s, 0], [0.13 * s, 0.04 * s], [0.1 * s, 0.1 * s], [0, 0.12 * s]], 8, '#c98a45', S.fabric, { ao: 0 }); }
    });
  }
  function dutyFree(s, x0, x1, z0, z1) {
    const RM = [x0, z0, x1, z1 + 0.6];
    box(x0, 5.4, z1 - 0.4, x1, 6.9, z1 + 0.05, '#101f38', S.carpaint, { bot: true }); box(x0, 5.32, z1 - 0.44, x1, 5.4, z1 + 0.09, '#c9a24a', S.gold, { bot: true }); box(x0, 5.28, z1 - 0.1, x1, 5.32, z1 + 0.06, '#ffe2ae', S.glow, { bot: true });
    sign('shop-' + s.id, s.x, 6.15, z1 + 0.07, 14, 1.3, 's', 1.3);
    for (const xx of [x0, x1]) { box(xx - 0.12, 0, z0, xx + 0.12, 6.9, z1, '#8f6a48', S.rib, { g: 1 }); box(xx - 0.25, 0, z1 - 0.4, xx + 0.25, 6.9, z1 + 0.1, C.stone, S.stone); wallSeg(xx, z0, xx, z1, 0.3); }
    flat(x0, z0, x1, z1, 5.4, '#b9ae9e', S.plaster, false); flat(x0, z0, x1, z1, 5.55, '#4a4743', S.concrete);
    // תקרה מונמכת עגולה באמצע וטבעות אור
    for (const lx of [-15, -7.5, 0, 7.5, 15]) { box(s.x + lx - 2.6, 5.1, z0 + 2.6, s.x + lx + 2.6, 5.4, z1 - 2.6, '#5d4630', S.wood, { bot: true, skip: 't' }); box(s.x + lx - 2.3, 5.07, z0 + 2.9, s.x + lx + 2.3, 5.1, z0 + 3.0, '#ffe9c6', S.glow, { bot: true }); box(s.x + lx - 2.3, 5.07, z1 - 3.0, s.x + lx + 2.3, 5.1, z1 - 2.9, '#ffe9c6', S.glow, { bot: true }); lamp(s.x + lx, z0 + 3.0, 0.5, 5, { w: 4.6, d: 0.1, room: RM, shape: false }); lamp(s.x + lx, z1 - 3.0, 0.5, 5, { w: 4.6, d: 0.1, room: RM }); }
    // קירות הצד: מדפי בשמים מוארים
    for (const [xx, e] of [[x0 + 0.36, 1], [x1 - 0.36, -1]]) { F.rack(xx, (z0 + z1) / 2 - 1.2, 5.4, e * Math.PI / 2, { h: 2.7, lv: 5, d: 0.42, pal: ['#c9a24a', '#8a2f45', '#2a4f7a', '#d8cbb0'], kind: S.goods, pw: 1.14, frame: '#1f2328', k: S.metal, back: '#7a6458' }); block(xx - 0.3, (z0 + z1) / 2 - 3.95, xx + 0.3, (z0 + z1) / 2 + 1.55); }
    // איים: בשמים, שוקולד, משקפי שמש — גוף נמוך, מדרגות תצוגה, כותרת מוארת
    const KIND = [['בושם', ['#c9a24a', '#8a2f45', '#2a4f7a', '#d8cbb0']], ['שוקולד', ['#6b2f1e', '#c08a24', '#3a1f16', '#a5303a']], ['משקפיים', ['#22252a', '#7d5734', '#2a5f8f', '#a5303a']], ['מתוקים', ['#c2672a', '#3f8a4a', '#d0a22c', '#8a2f45']]];
    for (const side of [-1, 1]) [5, 9.5, 14, 18.5].forEach((gx0, gi) => {
      const cx = s.x + side * gx0, za = z0 + 3.0, zb = z1 - 2.6, zc = (za + zb) / 2, dl = zb - za, t = (gi + (side > 0 ? 1 : 0)) % 4, pal = KIND[t][1];
      for (const f of [-1, 1]) F.rack(cx + f * 0.72, zc, dl, f * Math.PI / 2, { h: 0.92, lv: 2, d: 0.7, pal, kind: S.goods, pw: [1.13, 3.24, 3.18, 1.17][t], frame: '#2a2320', k: S.wood, back: '#2a2320', light: false, seg: 0.9 });
      box(cx - 1.1, 0.98, za - 0.02, cx + 1.1, 1.03, zb + 0.02, '#d8cdb8', S.marble, { bot: true }); box(cx - 0.42, 1.03, za + 0.15, cx + 0.42, 1.22, zb - 0.15, '#2a2320', S.wood); box(cx - 0.44, 1.22, za + 0.13, cx + 0.44, 1.25, zb - 0.13, '#d8cdb8', S.marble, { bot: true });
      B.quiet(() => B.fine(() => { for (let z = za + 0.35, q = 0; z < zb - 0.25; z += 0.42, q++) for (const f of [-1, 1]) { df(t, cx + f * 0.72, 1.03, z, q + gi, pal); df(t, cx + f * 0.2, 1.25, z + 0.1, q + gi + 2, pal); } }));
      // כותרת האי
      box(cx - 0.03, 1.25, zc - 0.03, cx + 0.03, 1.95, zc + 0.03, C.steel, S.chrome); box(cx - 0.05, 1.8, zc - 0.7, cx + 0.05, 2.1, zc + 0.7, pal[0], S.carpaint, { bot: true }); box(cx - 0.06, 1.76, zc - 0.7, cx + 0.06, 1.8, zc + 0.7, '#ffe2ae', S.glow, { bot: true });
      block(cx - 1.1, za, cx + 1.1, zb);
      lamp(cx, zc, 0.3, 3.4, { w: 0.4, d: 3, h: 3, room: RM });
    });
    for (const side of [-1, 1]) {
      const kx = s.x + side * 20, kz = z1 - 1.6;
      F.desk(kx, kz, 2, 0.9, 0, { h: 1.0, panel: '#101f38', pk: S.carpaint, body: '#22262c', top: '#c9a24a', tk: S.gold }); F.monitor(kx, 1.0, kz - 0.1, Math.PI, 0.4, 0.3, '#9fd3a8'); bx(kx + 0.6, 1, kz, 0.28, 0.34, 0.14, '#101f38', S.card);
      block(kx - 1, kz - 0.5, kx + 1, kz + 0.5);
      spots.push({ kind: 'worker', x: kx, z: kz - 1.0, yaw: Math.PI, tag: 'shop-apt-dutyfree' });
    }
    spots.push({ kind: 'stand', x: s.x - 7.2, z: z0 + 5, yaw: Math.PI / 2, tag: 'shop-apt-dutyfree' }, { kind: 'stand', x: s.x + 11.7, z: z0 + 6, yaw: -Math.PI / 2, tag: 'shop-apt-dutyfree' });
  }
  // מוצרי הדיוטי פרי: בקבוק בושם, קופסת שוקולד, משקפיים על מעמד, צנצנת ממתקים
  function df(t, x, y, z, i, pal) {
    const c = pal[i % 4];
    if (t === 0) { bx(x, y, z, 0.1, 0.12, 0.05, c, S.glass); bx(x, y + 0.12, z, 0.035, 0.05, 0.035, '#c9a24a', S.gold); } else if (t === 1) { bx(x, y, z, 0.26, 0.05, 0.18, c, S.card); bx(x, y + 0.05, z, 0.24, 0.05, 0.16, pal[(i + 1) % 4], S.card); bx(x, y + 0.1, z, 0.03, 0.006, 0.165, '#d8b25a', S.gold); } else if (t === 2) { bx(x, y, z, 0.12, 0.02, 0.08, '#d8cdb8', S.marble); bx(x, y + 0.02, z, 0.02, 0.12, 0.02, C.steel, S.chrome); for (const e of [-1, 1]) bx(x, y + 0.1, z + e * 0.045, 0.02, 0.05, 0.07, '#0f1114', S.glass); bx(x - 0.05, y + 0.135, z, 0.11, 0.012, 0.155, c, S.carpaint); } else { B.lathe(x, y, z, [[0.06, 0], [0.07, 0.02], [0.07, 0.13, '#c9a24a', S.gold], [0.055, 0.16, '#c9a24a', S.gold], [0, 0.16]], 7, c, S.carpaint, { ao: 0 }); }
  }
  // ---- מתחם המזון ----
  for (const f of P.food) {
    const x0 = f.x - f.w / 2 + 0.3, x1 = f.x + f.w / 2 - 0.3, z0 = f.z0, z1 = f.z1, RM = [x0, z0, x1, z1 + 1.5];
    box(x0, 0, z0, x1, 5.4, z0 + 0.3, f.id === 'pizza' ? '#8a4a35' : f.id === 'gatecafe' ? '#5a3d28' : '#b9b3a6', f.id === 'pizza' ? S.brick : f.id === 'gatecafe' ? S.rib : S.tile, { g: f.id === 'gatecafe' ? 1 : 0 });
    for (const xx of [x0, x1]) { box(xx - 0.1, 0, z0, xx + 0.1, 4.0, z1 - 0.05, '#b58a5a', S.rib, { g: 1 }); box(xx - 0.1, 4.0, z0, xx + 0.1, 5.4, z1 - 0.05, '#4a3a2c', S.wood); }
    flat(x0, z0, x1, z1 - 0.5, 4.0, '#c9b89c', S.plaster, false);
    F.desk(f.x, z1 - 0.5, x1 - x0, 1.0, 0, { h: 1.1, panel: f.color, pk: S.tile, body: '#33373c', n: 10 });
    box(x0, 4.0, z1 - 0.5, x1, 5.4, z1, '#1d2126', S.carpaint, { bot: true }); box(x0, 3.94, z1 - 0.3, x1, 4.0, z1 + 0.04, f.color, S.glow, { bot: true });
    sign('food-' + f.id, f.x, 4.7, z1 + 0.02, f.w - 1.6, 1.15, 's', 1.3);
    box(x0 + 0.5, 1.92, z0 + 0.32, x1 - 0.5, 3.82, z0 + 0.36, C.woodDark, S.wood, { bot: true }); sign('menu-' + f.id, f.x, 2.87, z0 + 0.38, f.w - 1.8, 1.72, 's', 1.1); box(x0 + 0.6, 3.84, z0 + 0.34, x1 - 0.6, 3.88, z0 + 0.5, '#ffe2ae', S.glow, { bot: true });
    // סוכך פסים מעל הדלפק
    for (let i = 0; i < 12; i++) { const a = x0 + (x1 - x0) * i / 12, b = x0 + (x1 - x0) * (i + 1) / 12; B.quad([a, 3.5, z1 + 0.75], [b, 3.5, z1 + 0.75], [b, 3.96, z1 + 0.02], [a, 3.96, z1 + 0.02], [0, 0.85, 0.53], i % 2 ? '#f0e6d2' : f.color, S.fabric, { both: true, flat: true }); B.quad([a, 3.3, z1 + 0.76], [b, 3.3, z1 + 0.76], [b, 3.5, z1 + 0.75], [a, 3.5, z1 + 0.75], [0, 0, 1], i % 2 ? '#f0e6d2' : f.color, S.fabric, { flat: true }); }
    // דלפק אחורי עם ציוד, לפי המזנון
    box(x0 + 0.2, 0, z0 + 0.3, x1 - 0.2, 0.9, z0 + 1.0, '#8d959b', S.metal); box(x0 + 0.2, 0.9, z0 + 0.3, x1 - 0.2, 0.94, z0 + 1.04, C.steel, S.chrome, { ao: 0 });
    B.quiet(() => equip(f.id, f.x, z0 + 0.68, z1 - 0.5));
    for (let i = 0; i < 4; i++) { const lx = x0 + 1.4 + i * (x1 - x0 - 2.8) / 3; B.beam([lx, 2.5, z1 - 0.5], [lx, 4, z1 - 0.5], 0.015, C.dark, S.metal); B.lathe(lx, 2.25, z1 - 0.5, [[0, 0.02, '#ffe2ae', S.glow], [0.16, 0.02], [0.18, 0], [0.12, 0.18], [0.03, 0.25], [0, 0.25]], 10, f.color, S.carpaint, { ao: 0 }); lamp(lx, z1 - 0.4, 0.7, 4, { h: 2.4 }); }
    box(x0 + 1, 3.96, z0 + 1.6, x1 - 1, 4.0, z0 + 1.8, '#fff0d4', S.glow, { bot: true }); lamp(f.x, z0 + 1.7, 1.0, 4.5, { w: 8, d: 0.2, room: RM });
    F.monitor(f.x + 3.4, 1.1, z1 - 0.55, Math.PI, 0.42, 0.3, '#9fd3a8');
    block(x0, z0, x1, z1);
    spots.push({ kind: 'worker', x: f.x - 1.8, z: z1 - 1.7, yaw: Math.PI, tag: 'food-' + f.id }, { kind: 'queue', x: f.x, z: z1 + 0.9, yaw: 0, tag: 'food-' + f.id });
  }
  function equip(id, x, zb, zf) {
    const Y = 0.94, T = 1.1;
    if (id === 'pizza') { // תנור לבנים עם אש, מגשי פיצה
      B.lathe(x - 2.6, Y, zb, [[0.62, 0], [0.64, 0.34], [0.5, 0.66], [0.2, 0.82], [0.16, 0.82, '#33373c', S.metal], [0.16, 2.6, '#33373c', S.metal]], 14, '#9a5a3f', S.brick, { ao: 0 }); bx(x - 2.6, Y + 0.12, zb + 0.6, 0.5, 0.26, 0.08, '#ff8a2a', S.glow); bx(x - 2.6, Y + 0.38, zb + 0.6, 0.62, 0.08, 0.12, '#6b3a28', S.brick);
      for (let i = 0; i < 4; i++) { const px = x - 2.4 + i * 0.95; B.lathe(px, T, zf + 0.05, [[0.34, 0, C.steel, S.chrome], [0.34, 0.015, '#c98a45', S.fabric], [0.31, 0.035, '#c98a45', S.fabric], [0.27, 0.03, '#c2452a', S.leather], [0, 0.03]], 14, '#c98a45', S.fabric, { ao: 0 }); for (let q = 0; q < 6; q++) B.cyl(px + Math.cos(q * 1.05) * 0.17, T + 0.03, zf + 0.05 + Math.sin(q * 1.05) * 0.17, 0.035, 0.012, q % 2 ? '#e8d79a' : '#3f6b33', S.paint, 6); }
      for (let i = 0; i < 6; i++) bx(x + 1.6, Y + i * 0.05, zb, 0.42, 0.045, 0.42, '#c9a26a', S.card);
    } else if (id === 'shawarma') { // שיפוד מסתובב מול גחלים, תוספות
      for (const e of [-1.6, 0.2]) { B.lathe(x + e, Y, zb + 0.1, [[0.2, 0, C.steel, S.chrome], [0.2, 0.03, '#8a4a22'], [0.14, 0.1, '#8a4a22'], [0.27, 0.55, '#a85e2a'], [0.25, 0.85, '#8a4a22'], [0.1, 0.95, C.steel], [0.02, 0.96, C.steel, S.chrome], [0.02, 1.2, C.steel, S.chrome]], 12, '#a85e2a', S.leather, { ao: 0 }); bx(x + e, Y, zb - 0.28, 0.62, 1.1, 0.08, '#33373c', S.metal); for (let q = 0; q < 3; q++) bx(x + e, Y + 0.15 + q * 0.3, zb - 0.235, 0.5, 0.18, 0.02, '#ff6a24', S.glow); }
      trays(x, T, zf, ['#c2452a', '#5f9a3a', '#e0d3a0', '#8a4a7a', '#d8a65a', '#3f6b33', '#c99a2e', '#b04a3a']);
    } else if (id === 'salads') {
      trays(x, T, zf, ['#5f9a3a', '#c2452a', '#e0c23a', '#7a3f6a', '#3f7034', '#d8773a', '#e6e2cf', '#8ab04a']);
      for (let i = 0; i < 7; i++) B.lathe(x - 3 + i, Y, zb, [[0.1, 0], [0.2, 0.14], [0.17, 0.13, ['#5f9a3a', '#c2452a', '#e0c23a'][i % 3], S.leaf], [0, 0.2]], 10, '#e6dcc8', S.tile, { ao: 0 });
    } else if (id === 'juice') { // מסחטות, ערמות תפוזים
      for (const e of [-1.5, 1.5]) for (let r = 0; r < 3; r++) for (let q = 0; q < 5 - r; q++) for (let p = 0; p < 2; p++) B.ball(x + e - 0.32 + q * 0.16 + r * 0.08, T + 0.08 + r * 0.12, zf - 0.08 + p * 0.16, 0.08, (q + r + p) % 4 === 3 ? '#c9b02e' : '#dd7a1e', S.leather, 7);
      for (let i = 0; i < 4; i++) { bx(x - 2.4 + i * 1.3, Y, zb, 0.36, 0.5, 0.36, '#b9bfc3', S.chrome); B.lathe(x - 2.4 + i * 1.3, Y + 0.5, zb, [[0.17, 0], [0.19, 0.42], [0, 0.43]], 10, ['#dd7a1e', '#e0c23a', '#b03a50', '#7fae3a'][i], S.glass, { ao: 0 }); }
    } else { coffeeBar(x - 2.2, zb, 0, Y); coffeeBar(x + 0.6, zb, 0, Y); vitrine(x + 0.2, zf + 0.02, 3.4, 0, T); }
  }
  // ויטרינת תוספות: מגשי נירוסטה עם אוכל ומגן זכוכית
  function trays(x, y, z, cols) {
    const n = cols.length, w = n * 0.56; box(x - w / 2 - 0.05, y, z - 0.32, x + w / 2 + 0.05, y + 0.06, z + 0.32, C.steel, S.chrome, { ao: 0 });
    cols.forEach((c, i) => { for (const e of [-0.15, 0.15]) { const px = x - w / 2 + 0.28 + i * 0.56, cc = e > 0 ? c : cols[(i + 3) % n]; box(px - 0.24, y + 0.06, z + e - 0.13, px + 0.24, y + 0.1, z + e + 0.13, cc, S.leaf, { ao: 0 }); box(px - 0.15, y + 0.1, z + e - 0.08, px + 0.15, y + 0.13, z + e + 0.08, cc, S.leaf, { ao: 0 }); } });
    gx(x - w / 2, x + w / 2, y + 0.06, y + 0.5, z + 0.38); box(x - w / 2, y + 0.5, z + 0.1, x + w / 2, y + 0.53, z + 0.42, C.steel, S.chrome, { bot: true, ao: 0 });
    for (const e of [-w / 2, 0, w / 2]) B.beam([x + e, y, z + 0.38], [x + e, y + 0.5, z + 0.38], 0.025, C.steel, S.chrome);
  }
  cafeTables(P.food[0].x - 6, ZSEC + 7.4, P.food[P.food.length - 1].x + 6, ZSEC + 13.4, 'food');
  { const fx = (P.food[0].x + P.food[4].x) / 2; box(fx - 8.2, 6.5, ZSEC + 0.2, fx + 8.2, 8.3, ZSEC + 0.38, C.black, S.paint, { bot: true }); sign('foodcourt', fx, 7.4, ZSEC + 0.4, 16, 1.6, 's'); }
  // ---- פינת ילדים, שירותים, חדר תפילה, טרקלין ----
  {
    const r = R.kids;
    const Q = ['#b8443a', '#d0a22c', '#3f8a4a', '#2f6fa5', '#7a5596'];
    for (const [a, b, c2, d] of [[r.x0, r.z1, r.x0 + 9, r.z1], [r.x1 - 9, r.z1, r.x1, r.z1], [r.x0, r.z0, r.x0, r.z1], [r.x1, r.z0, r.x1, r.z1]]) {
      const n = Math.max(1, Math.round(Math.hypot(c2 - a, d - b) / 1.5));
      for (let i = 0; i < n; i++) { const xa = a + (c2 - a) * i / n, xb = a + (c2 - a) * (i + 1) / n, za = b + (d - b) * i / n, zb = b + (d - b) * (i + 1) / n; box(Math.min(xa, xb) - 0.08, 0, Math.min(za, zb) - 0.08, Math.max(xa, xb) + 0.08, 0.85, Math.max(za, zb) + 0.08, Q[i % 5], S.leather); }
      wallSeg(a, b, c2, d, 0.2);
    }
    for (let i = 0; i < 9; i++) { const x = r.x0 + 2 + (i % 5) * 3.4, z = r.z0 + 2 + Math.floor(i / 5) * 3.2, h = 0.5 + (i % 2) * 0.3; if (i % 3 === 2) B.lathe(x, 0, z, [[0.5, 0], [0.52, h * 0.5], [0.48, h], [0, h]], 14, Q[i % 5], S.leather); else box(x - 0.5, 0, z - 0.5, x + 0.5, h, z + 0.5, Q[i % 5], S.leather); block(x - 0.5, z - 0.5, x + 0.5, z + 0.5); }
    // מתקן: מגדל עץ עם גג, סולם ומגלשה
    const mx = r.x1 - 5, mz = r.z0 + 2; for (const ex of [-0.9, 0.9]) for (const ez of [-0.9, 0.9]) box(mx + ex - 0.07, 0, mz + ez - 0.07, mx + ex + 0.07, 2.5, mz + ez + 0.07, '#b8443a', S.carpaint);
    box(mx - 1, 1.1, mz - 1, mx + 1, 1.2, mz + 1, C.oak, S.wood, { bot: true }); box(mx - 1.15, 2.5, mz - 1.15, mx + 1.15, 2.62, mz + 1.15, '#2f6fa5', S.carpaint, { bot: true }); box(mx - 0.7, 2.62, mz - 0.7, mx + 0.7, 2.8, mz + 0.7, '#2f6fa5', S.carpaint);
    for (const ex of [-0.95, 0.95]) box(mx + ex - 0.03, 1.2, mz - 0.9, mx + ex + 0.03, 1.8, mz + 0.9, '#d0a22c', S.carpaint);
    B.quad([mx - 0.5, 0.15, mz + 5.2], [mx + 0.5, 0.15, mz + 5.2], [mx + 0.5, 1.2, mz + 1], [mx - 0.5, 1.2, mz + 1], [0, 0.97, 0.24], '#d0a22c', S.carpaint, { both: true });
    for (const e of [-0.5, 0.5]) B.beam([mx + e, 0.25, mz + 5.2], [mx + e, 1.35, mz + 1], 0.1, '#b8443a', S.carpaint);
    for (let i = 0; i < 4; i++) box(mx - 1.4, 0.2 + i * 0.26, mz - 0.4, mx - 1.3, 0.26 + i * 0.26, mz + 0.4, C.oak, S.wood, { bot: true }); for (const e of [-0.4, 0.4]) B.beam([mx - 1.6, 0, mz + e], [mx - 1, 1.3, mz + e], 0.06, C.oak, S.wood);
    block(r.x0 + 3.8, r.z0, r.x0 + 13.2, r.z0 + 0.7);
    block(r.x1 - 6, r.z0 + 1, r.x1 - 4, r.z0 + 7.4);
    for (let i = 0; i < 16; i++) B.ball(r.x0 + 4 + (i * 1.7) % 9, 0.12, r.z0 + 0.28 + (i * 2.3) % 0.3, 0.12, Q[i % 5], S.carpaint, 8);
    sign('kids', (r.x0 + r.x1) / 2, 3.4, r.z1 + 0.2, 6, 1.0, 's'); box((r.x0 + r.x1) / 2 - 3.1, 2.8, r.z1 + 0.06, (r.x0 + r.x1) / 2 + 3.1, 4.0, r.z1 + 0.18, '#5a2f72', S.carpaint, { bot: true });
    for (const e of [-3, 3]) B.cyl((r.x0 + r.x1) / 2 + e, 0, r.z1 + 0.12, 0.05, 4.0, C.steel, S.chrome, 8);
    for (let k = 0; k < 4; k++) spots.push({ kind: 'kid', x: r.x0 + 3 + k * 4.5, z: r.z0 + 6.5 + (k % 2), yaw: k, tag: 'kids' });
    lamp((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0.7, 8, { w: 16, d: 2 });
  }
  room(R.wcAir, 'wc', 's', { wc: true });
  room(R.prayer, 'prayer', 's', { prayer: true });
  room(R.lounge, 'lounge', 's', { lounge: true });
  function room(r, cell, face, opt) {
    const hgt = 4.4, dw = 1.4, d = r.door != null ? r.door : (r.x0 + r.x1) / 2, zf = r.z1, RM = [r.x0, r.z0, r.x1, r.z1 + 0.3];
    const [wc, wk] = opt.lounge ? ['#a07c56', S.wood] : opt.prayer ? [C.stone, S.stone] : ['#c4c8c2', S.tile];
    for (const xx of [r.x0, r.x1]) { box(xx - 0.12, 0, r.z0, xx + 0.12, hgt, r.z1, wc, wk); wallSeg(xx, r.z0, xx, r.z1, 0.3); }
    box(r.x0, 0, r.z0 - 0.12, r.x1, hgt, r.z0 + 0.12, wc, wk); wallSeg(r.x0, r.z0, r.x1, r.z0, 0.3);
    for (const [a, b] of [[r.x0, d - dw], [d + dw, r.x1]]) {
      if (opt.lounge) { gx(a, b, 0.12, hgt, zf); box(a, 0, zf - 0.06, b, 0.12, zf + 0.06, C.dark, S.metal); for (let x = a; x <= b + 0.01; x += (b - a) / Math.max(1, Math.round((b - a) / 3))) box(x - 0.04, 0.12, zf - 0.05, x + 0.04, hgt, zf + 0.05, '#7d5734', S.wood, { skip: 'tb' }); } else box(a, 0, zf - 0.12, b, hgt, zf + 0.12, wc, wk);
      wallSeg(a, zf, b, zf, 0.3);
    }
    box(d - dw, 2.5, zf - 0.12, d + dw, hgt, zf + 0.12, wc, wk, { bot: true });
    flat(r.x0, r.z0, r.x1, r.z1, hgt, opt.lounge ? '#c9bda8' : C.ceil, S.plaster, false); flat(r.x0, r.z0 - 0.12, r.x1, r.z1 + 0.12, hgt + 0.15, '#4a4743', S.concrete); box(r.x0 - 0.12, hgt, zf, r.x1 + 0.12, hgt + 0.15, zf + 0.14, C.dark, S.metal);
    for (const e of [-1, 1]) box(d + e * (dw + 0.02) - 0.09, 0, zf - 0.18, d + e * (dw + 0.02) + 0.09, 2.55, zf + 0.18, C.woodDark, S.wood); box(d - dw - 0.1, 2.5, zf - 0.18, d + dw + 0.1, 2.68, zf + 0.18, C.woodDark, S.wood, { bot: true });
    sign(cell, d, 3.3, zf + 0.16, 3.4, 0.9, face, 1.2); lamp(d, zf + 0.8, 0.4, 3, { w: 3, h: 3 });
    downlights(r.x0 + 0.5, r.x1 - 0.5, (r.z0 + r.z1) / 2, hgt, opt.prayer ? 0.75 : opt.lounge ? 0.95 : 0.62, opt.lounge ? 8 : 6, RM, opt.lounge ? 3.2 : 4.2, 1.1, 0.5);
    if (opt.lounge) for (const zz of [r.z0 + 2, r.z1 - 2]) downlights(r.x0 + 0.5, r.x1 - 0.5, zz, hgt, 0.6, 6, RM, 4.4, 1.1, 0.24);
    if (opt.wc) {
      box(d - 3, 0, zf - 2.2, d + 3, 2.6, zf - 2.0, '#8aa0a3', S.tile); block(d - 3, zf - 2.2, d + 3, zf - 2.0);
      box(r.x0 + 0.8, 0.8, r.z0 + 0.15, r.x0 + 5.2, 0.9, r.z0 + 0.75, C.slab, S.marble, { bot: true }); box(r.x0 + 0.8, 0.4, r.z0 + 0.15, r.x0 + 5.2, 0.8, r.z0 + 0.6, C.wood, S.wood, { bot: true });
      for (let i = 0; i < 3; i++) { const x = r.x0 + 1.6 + i * 1.3; B.lathe(x, 0.9, r.z0 + 0.45, [[0.16, 0], [0.2, 0.09], [0.17, 0.09, '#c9d2d2'], [0.03, 0.02, '#c9d2d2'], [0, 0.02]], 12, '#e6e6e0', S.tile, { ao: 0 }); B.beam([x, 0.9, r.z0 + 0.24], [x, 1.15, r.z0 + 0.24], 0.035, C.steel, S.chrome); B.beam([x, 1.14, r.z0 + 0.24], [x, 1.1, r.z0 + 0.42], 0.03, C.steel, S.chrome); }
      box(r.x0 + 0.8, 1.25, r.z0 + 0.13, r.x0 + 5.2, 2.3, r.z0 + 0.16, '#a9b6ba', S.mirror); box(r.x0 + 0.8, 2.32, r.z0 + 0.13, r.x0 + 5.2, 2.38, r.z0 + 0.2, '#fff0d4', S.glow, { bot: true });
      // תאים
      for (let x = r.x0 + 7; x < r.x1 - 0.5; x += 1.2) { box(x, 0.12, r.z0 + 1.7, x + 1.1, 2.1, r.z0 + 1.74, '#5d7f86', S.paint); box(x - 0.05, 0.12, r.z0 + 0.12, x - 0.02, 2.1, r.z0 + 1.74, '#6d8f96', S.paint); bx(x + 0.95, 1.05, r.z0 + 1.76, 0.05, 0.1, 0.03, C.steel, S.chrome); }
      block(r.x0 + 6.9, r.z0, r.x1, r.z0 + 1.76);
      block(r.x0 + 0.5, r.z0, r.x0 + 5.5, r.z0 + 0.8);
    }
    if (opt.prayer) {
      // ארון הקודש בקיר הצפוני, פרוכת, בימה, ספסלים, מדף ספרים
      const cx = (r.x0 + r.x1) / 2, zb = r.z0 + 0.3, G = '#c9a24a';
      box(cx - 2.4, 0, zb - 0.1, cx + 2.4, 4.1, zb + 0.1, '#6e4a2c', S.wood); box(cx - 1.6, 0.25, zb, cx + 1.6, 3.1, zb + 0.7, '#6e4a2c', S.wood); box(cx - 1.75, 3.1, zb, cx + 1.75, 3.3, zb + 0.8, '#5a3a22', S.wood, { bot: true }); box(cx - 1.75, 3.3, zb, cx + 1.75, 3.36, zb + 0.82, G, S.gold);
      for (const e of [-1, 1]) { B.cyl(cx + e * 1.42, 0.25, zb + 0.72, 0.1, 2.85, '#b9a27a', S.marble, 10); B.cyl(cx + e * 1.42, 2.95, zb + 0.72, 0.14, 0.14, G, S.gold, 10); }
      box(cx - 1.2, 0.45, zb + 0.7, cx + 1.2, 2.95, zb + 0.76, '#1d2f5e', S.fabric, { bot: true }); for (let i = 0; i < 9; i++) box(cx - 1.14 + i * 0.27, 0.47, zb + 0.76, cx - 1.04 + i * 0.27, 2.75, zb + 0.785, '#233a72', S.fabric, { ao: 0 });
      for (const [y0, y1] of [[2.72, 2.82], [0.47, 0.55]]) box(cx - 1.2, y0, zb + 0.78, cx + 1.2, y1, zb + 0.8, G, S.gold, { bot: true });
      B.lathe(cx, 3.5, zb + 0.95, [[0.03, 0], [0.09, 0.08], [0.07, 0.16, '#ff9a3d', S.glow], [0.04, 0.24, '#ff9a3d', S.glow], [0, 0.26]], 8, G, S.gold, { ao: 0 }); B.beam([cx, 3.76, zb + 0.95], [cx, 4.4, zb + 0.95], 0.015, G, S.gold);  // נר תמיד
      box(cx - 1.9, 0, zb, cx + 1.9, 0.12, zb + 1.5, '#7d5a3a', S.wood); box(cx - 1.7, 0.12, zb, cx + 1.7, 0.25, zb + 1.2, '#8a6a4a', S.wood);
      block(cx - 1.9, zb, cx + 1.9, zb + 1.5);
      const bz = r.z0 + 4.2;
      box(cx - 1.0, 0, bz - 0.7, cx + 1.0, 0.95, bz + 0.7, '#7a5232', S.wood); for (const e of [-1, 1]) box(cx + e * 0.5 - 0.4, 0.15, bz + 0.7, cx + e * 0.5 + 0.4, 0.8, bz + 0.72, '#8f6540', S.wood); box(cx - 1.08, 0.95, bz - 0.78, cx + 1.08, 1.05, bz + 0.78, '#5a3a22', S.wood, { bot: true }); box(cx - 1.0, 1.05, bz - 0.7, cx + 1.0, 1.2, bz + 0.7, '#1d2f5e', S.fabric, { lean: 0 }); box(cx - 1.01, 1.05, bz + 0.7, cx + 1.01, 1.1, bz + 0.71, G, S.gold);
      block(cx - 1.0, bz - 0.7, cx + 1.0, bz + 0.7);
      for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
        const z = r.z0 + 3.2 + row * 1.6, xa = Math.min(cx + side * 2.2, cx + side * 8.6), xb = Math.max(cx + side * 2.2, cx + side * 8.6);
        box(xa, 0.4, z - 0.22, xb, 0.46, z + 0.22, '#8a5a2b', S.wood, { bot: true }); box(xa, 0.46, z + 0.2, xb, 1.0, z + 0.26, '#8a5a2b', S.wood, { ao: 0 }); box(xa, 0.88, z + 0.24, xb, 0.92, z + 0.42, '#7a4f28', S.wood, { bot: true, ao: 0 });
        for (const e of [xa, (xa + xb) / 2, xb]) box(e - 0.04, 0, z - 0.24, e + 0.04, 0.95, z + 0.26, '#6b4322', S.wood);
        B.fine(() => B.quiet(() => { for (let k = 0; k < 4; k++) bx(xa + 0.8 + k * 1.6, 0.92, z + 0.33, 0.2, 0.05, 0.15, ['#5b2c2c', '#1d2f5e', '#2d3e2d'][(k + row) % 3], S.leather); }));
        block(xa, z - 0.26, xb, z + 0.4);
        for (let k = 0; k < 4; k++) spots.push({ kind: 'sit', x: xa + 0.8 + k * 1.6, z, yaw: Math.PI, tag: 'prayer' });
      }
      F.rack(r.x1 - 0.34, r.z0 + 4, 6, -Math.PI / 2, { h: 2.4, lv: 5, d: 0.4, kind: S.books, pal: ['#4a2622', '#22304f', '#2a3a2a', '#3a2a1e'], frame: '#5a3a22', back: '#2e2018', seg: 1.5, ph: 0.8 });
      block(r.x1 - 0.9, r.z0 + 1, r.x1 - 0.5, r.z0 + 7);
    }
    if (opt.lounge) {
      for (let i = 0; i < 6; i++) {
        const x = r.x0 + 3 + (i % 3) * 7, z = r.z0 + 3 + Math.floor(i / 3) * 4.5, cc = i % 2 ? '#7a3b2e' : '#3f5a5f';
        for (const dx of [-0.9, 0.9]) {
          at(x + dx, 0, z, 0, () => { box(-0.4, 0.1, -0.4, 0.4, 0.3, 0.42, cc, S.leather, { bot: true }); box(-0.3, 0.3, -0.25, 0.3, 0.45, 0.44, cc, S.leather, { ao: 0 }); box(-0.42, 0.1, -0.5, 0.42, 1.0, -0.26, cc, S.leather, { lean: -0.08 }); for (const e of [-1, 1]) { box(e * 0.38 - 0.08, 0.1, -0.42, e * 0.38 + 0.08, 0.62, 0.42, cc, S.leather, { bot: true }); for (const ez of [-0.36, 0.34]) bx(e * 0.36, 0, ez, 0.05, 0.1, 0.05, C.oak, S.wood); } });
          spots.push({ kind: 'sit', x: x + dx, z, yaw: Math.PI, tag: 'lounge' });
        }
        F.roundTable(x, z + 1.0, 0.4, '#3b2a1a', S.wood, 0.5); B.cyl(x, 0.5, z + 1.0, 0.045, 0.08, '#efe7d6', S.tile, 8);
        block(x - 1.4, z - 0.5, x + 1.4, z + 1.4);
      }
      // הבר: דלפק עץ ושיש, מדף אחורי, מכונת קפה, ויטרינה, פירות
      const zb0 = r.z0 + 1, zb1 = r.z1 - 3, zc = (zb0 + zb1) / 2;
      F.desk(r.x1 - 2.6, zc, zb1 - zb0, 0.8, -Math.PI / 2, { panel: '#5a3a22', body: '#2a1d14', top: '#d8cdb8' });
      F.rack(r.x1 - 0.36, zc, zb1 - zb0, -Math.PI / 2, { h: 2.6, lv: 5, d: 0.42, pal: ['#8a5a2b', '#c9b28a', '#4a6b5a', '#7d2f35'], pw: 0.12, frame: '#3b2a1a', back: '#6b4a2e' });
      coffeeBar(r.x1 - 2.5, zc - 1.2, -Math.PI / 2); vitrine(r.x1 - 2.6, zc + 1.4, 2, -Math.PI / 2);
      B.lathe(r.x1 - 2.6, 1.05, zc - 2.9, [[0.08, 0], [0.22, 0.12]], 12, '#c9a24a', S.gold, { ao: 0 }); for (let i = 0; i < 7; i++) B.ball(r.x1 - 2.6 + Math.cos(i) * 0.11, 1.18 + (i % 2) * 0.06, zc - 2.9 + Math.sin(i) * 0.11, 0.065, ['#a5303a', '#dd7a1e', '#7fae3a'][i % 3], S.leather, 7);
      block(r.x1 - 3, r.z0, r.x1, r.z1 - 3);
      spots.push({ kind: 'worker', x: r.x1 - 1.5, z: (r.z0 + r.z1) / 2 - 1, yaw: -Math.PI / 2, tag: 'lounge' });
      F.palm(r.x0 + 0.9, r.z0 + 0.9, 0.8); block(r.x0, r.z0, r.x0 + 1.4, r.z0 + 1.4);
    }
  }

  // פינות ישיבה בין הדיוטי פרי לחנויות: ספות, שולחן, מכונות ועציץ (התמונות על הקירות — arrivals/build.js)
  for (const s of [-1, 1]) {
    const x = s * 28; F.sofa(x, 26.0, 0, 3.2, s < 0 ? '#3f6472' : '#8a4a34'); F.sofa(x - 2.9, 28.6, Math.PI / 2, 2.2, s < 0 ? '#3f6472' : '#8a4a34'); F.roundTable(x, 28.2, 0.6, '#7d5734', S.wood, 0.45); B.cyl(x + 0.1, 0.45, 28.1, 0.045, 0.09, '#efe7d6', S.tile, 8); bx(x - 0.2, 0.45, 28.3, 0.24, 0.02, 0.3, '#2a5f8f', S.paint);
    F.vending(s * 32.2, 25.7, 0, { body: '#a5303a' }); F.vending(s * 33.3, 25.7, 0, { pal: ['#e0a23a', '#7a4f9e', '#c2672a', '#3f8a4a'], pw: 0.13 }); planter(s * 24, 26.4, 0.9); lamp(x, 28, 0.6, 5, { w: 4 });
    block(x - 1.7, 24.5, x + 1.7, 26.6); block(x - 3.5, 27.4, x - 2.3, 29.8); block(x - 0.6, 27.6, x + 0.6, 28.8); block(Math.min(s * 31.6, s * 33.9), 24.5, Math.max(s * 31.6, s * 33.9), 26.3); tall(Math.min(s * 31.6, s * 33.9), 25.2, Math.max(s * 31.6, s * 33.9), 26.2, 2);
    for (const e of [-0.8, 0.8]) spots.push({ kind: 'sit', x: x + e, z: 26.08, yaw: Math.PI, tag: 'corner' });
  }

  // ================= המקומות שמאחור ובצדדים: סוגרים יפה (סריקה: tests/airport/terminal_scan.mjs) =================
  // קיר סגירה בקו z (הפנים ל-face): אבן, חיפוי עץ, פס פליז ופס אור; door — דלת צוות (x), אחרת חלק. מאחוריו — חסום עד zb
  const closeBay = (x0, x1, z, zb, face, h = 4.6, door = null) => {
    const f = face === 's' ? 1 : -1, a = Math.min(z, z - f * 0.2), b = Math.max(z, z - f * 0.2), front = (o0, o1, X0, X1, y0, y1, c, k, o) => box(X0, y0, Math.min(z + f * o0, z + f * o1), X1, y1, Math.max(z + f * o0, z + f * o1), c, k, { ao: 0, bot: y0 > 0.1, ...o });
    box(x0, 0, a, x1, 1.05, b, C.stone, S.stone); box(x0, 1.05, a, x1, h, b, C.wood, S.rib, { g: 1 }); box(x0, h, a - 0.05, x1, h + 0.3, b + 0.05, C.dark, S.metal, { bot: true }); front(0, 0.04, x0, x1, 1.05, 1.11, C.brass, S.gold); front(0, 0.1, x0, x1, h - 0.06, h, '#ffe2ae', S.glow);
    block(x0, Math.min(z, zb), x1, Math.max(z, zb)); wallSeg(x0, z - f * 0.1, x1, z - f * 0.1, 0.2); lamp((x0 + x1) / 2, z + f * 0.8, 0.4, 3.4, { w: Math.max(0.5, x1 - x0 - 1) });
    if (door != null) { front(0, 0.03, door - 0.56, door + 0.56, 0, 2.3, C.dark, S.metal); front(0.03, 0.05, door - 0.48, door + 0.48, 0.04, 2.22, '#5d6d78', S.carpaint); front(0.05, 0.1, door + 0.32, door + 0.36, 0.95, 1.15, C.steel, S.chrome); front(0.05, 0.06, door - 0.48, door + 0.48, 0.04, 0.3, C.steel, S.metal); front(0, 0.03, door - 0.62, door + 0.62, 2.46, 2.84, C.black, S.paint); signs.push({ cell: 'staff-only', x: door, y: 2.65, z: z + f * 0.045, w: 1.16, h: 0.31, face: face, glow: 1.1 }); }
  };
  // בין החנויות (2 מ'): דלת מחסן. בין החדרים ובקצות האולם: קיר עם תמונה (arrivals/build.js · picUp), ספסל או מכונות
  for (const x of [-77, -55, 55, 77]) closeBay(x - 1.02, x + 1.02, 33.6, ZSEC, 's', 4.9, x);
  { // אולם מיון המזוודות (baghall): הקיר עם דלת הצוות שנפתחת, המחיצה של מסדרון הרכבות, והגג שמעליהם
    const D = BDOOR.air, xa = D.x - D.w / 2, xb = D.x + D.w / 2, X = RAMP.x1, z = 33.6, top = HALLBOX.h + 0.12, rt = RAMP.h + 0.1;
    closeBay(X, xa - 0.1, z, 33.45, 's', 4.9); closeBay(xb + 0.1, -174, z, 33.45, 's', 4.9); box(xa - 0.1, D.h, z - 0.2, xb + 0.1, 5.2, z, C.wood, S.rib, { g: 1, bot: true });
    for (const e of [xa - 0.05, xb + 0.05]) box(e - 0.07, 0, z - 0.22, e + 0.07, D.h + 0.1, z + 0.06, C.dark, S.metal); box(xa, D.h, z - 0.22, xb, D.h + 0.1, z + 0.06, C.dark, S.metal, { bot: true });
    box(D.x - 1.62, D.h + 0.16, z, D.x + 1.62, D.h + 0.96, z + 0.08, C.black, S.paint, { bot: true }); sign('baghall', D.x, D.h + 0.56, z + 0.09, 3.2, 0.76, 's', 1.2);
    B.wall(X, z - 0.1, -174, z - 0.1, 5.1, top, C.wood, S.rib, [0, 0, 1], { g: 1 }); flat(HALL.x0, ZSEC - 0.2, -174, z - 0.1, top, '#4a4743', S.concrete); flat(HALL.x0, z - 0.1, X, ZWIN - 0.2, rt, '#4a4743', S.concrete); B.wall(-174, ZSEC, -174, z, 4.9, top, C.wood, S.rib, [1, 0, 0], { g: 1 });
    B.wall(X, z - 0.1, X, ZWIN - 0.2, 0, 1.05, C.stone, S.stone, [1, 0, 0]); B.wall(X, z - 0.1, X, ZWIN - 0.2, 1.05, rt, C.wood, S.rib, [1, 0, 0], { g: 1 }); box(X - 0.1, rt, z - 0.1, X + 0.1, rt + 0.3, ZWIN - 0.2, C.dark, S.metal, { bot: true }); box(X, 1.05, z, X + 0.04, 1.11, ZWIN - 0.5, C.brass, S.gold, { ao: 0 }); box(X, rt - 0.06, z, X + 0.1, rt, ZWIN - 0.5, '#ffe2ae', S.glow, { bot: true, ao: 0 });
    wallSeg(X, 33.4, X, ZWIN, 0.2); lamp(X + 0.9, 42, 0.4, 3.4, { w: 0.5, d: 14 });
  }
  for (const [a, b, d] of [[-152, -146, null], [-132, -126, null], [-104, -98, null], [98, 105.8, null], [170.2, 180, 171.4]]) closeBay(a, b, 33.6, ZSEC, 's', 4.9, d);
  for (const x of [-181]) { F.sofa(x, 34.3, 0, 3.2, '#3f6472'); block(x - 1.6, 33.6, x + 1.6, 34.8); }
  for (const x of [-128.9, 102]) { F.vending(x - 0.6, 34.06, 0, { body: '#a5303a' }); F.vending(x + 0.6, 34.06, 0, { pal: ['#e0a23a', '#7a4f9e', '#c2672a', '#3f8a4a'], pw: 0.13 }); block(x - 1.2, 33.6, x + 1.2, 34.6); tall(x - 1.2, 33.6, x + 1.2, 34.5, 2); }
  // מאחורי דלפקי הצ'ק-אין, המלון והאבידות: קיר אחד רצוף לאורך צד הנוסעים, עם דלתות צוות ותמונות
  { const edge = [-LAND_X]; for (const [x, hw] of [[P.counters.hotel.x, P.counters.hotel.w / 2], ...P.checkin.map((c) => [c.x, c.w / 2 + 0.18]).sort((p, q) => p[0] - q[0]), [P.counters.lost.x, P.counters.lost.w / 2]].sort((p, q) => p[0] - q[0])) edge.push(x - hw, x + hw); edge.push(LAND_X);
    for (let i = 0; i < edge.length; i += 2) { let a = edge[i], b = edge[i + 1]; if (b - a < 0.1) continue; for (const [p, q] of a < -22 && b > 22 ? [[a, -22.3], [22.3, b]] : [[a, b]]) closeBay(p, q, 21.7, ZSEC, 'n', 4.0, q - p > 2.5 && q - p < 3.6 ? (p + q) / 2 : q - p > 8 ? p + 1.4 : null); } }

  // ================= השערים =================
  for (const g of P.gates) {
    const rx = g.rot ? g.rot.x : g.x - 12, col = isOurs(g.airline) ? AIR.body : AIRLINES[g.airline] ? AIRLINES[g.airline].color : '#335', dx = rx + 3.6, dz = 49.6;
    // דלפק השער ליד דלת השרוול
    F.desk(dx, dz, 2.8, 0.8, Math.PI, { panel: C.wood, body: '#cfc6b6' }); box(dx - 1.4, 0.4, dz - 0.415, dx + 1.4, 0.84, dz - 0.4, col, S.carpaint, { ao: 0 });
    F.monitor(dx - 0.4, 1.05, dz + 0.05, 0); bx(dx + 0.5, 1.05, dz + 0.05, 0.26, 0.15, 0.3, '#3a3e43', S.paint);
    // סורק כרטיסי עלייה
    box(dx - 1.75, 0, dz - 0.2, dx - 1.5, 1.0, dz + 0.1, '#8d959b', S.metal); box(dx - 1.76, 1.0, dz - 0.22, dx - 1.49, 1.06, dz + 0.12, '#17181a', S.glass, { ao: 0 }); bx(dx - 1.62, 1.06, dz - 0.08, 0.12, 0.01, 0.08, '#57d27a', S.glow);
    block(dx - 1.4, dz - 0.4, dx + 1.4, dz + 0.4);
    spots.push({ kind: 'worker', x: dx, z: dz + 0.95, yaw: 0, tag: 'gate-' + g.gate });
    // שלט השער על עמוד + מסך השער
    for (const e of [0.75, 4.05]) B.cyl(dx + e, 0, dz, 0.06, 5.4, C.steel, S.chrome, 8);
    box(dx + 0.6, 4.0, dz - 0.15, dx + 4.2, 5.4, dz + 0.15, C.black, S.paint, { bot: true });
    sign('gate-' + g.gate, dx + 2.4, 4.7, dz - 0.17, 3.4, 1.27, 'n', 1.3);
    signs.push({ cell: 'gscreen-' + g.gate, x: dx + 2.4, y: 3.2, z: dz - 0.12, w: 1.8, h: 0.9, face: 'n', glow: 1.4, dynamic: true });
    box(dx + 1.45, 2.7, dz - 0.1, dx + 3.35, 3.7, dz + 0.0, C.black, S.paint, { bot: true });
    for (const e of [1.6, 3.2]) B.beam([dx + e, 3.7, dz], [dx + e, 4.0, dz], 0.05, C.steel, S.chrome);
    // מושבים
    const sx0 = g.x - (g.cls === 'E' ? 8 : 5), sx1 = g.x + (g.cls === 'E' ? 20 : 15), n = Math.floor((sx1 - sx0 - 2) / 0.62 / 2);
    const SC = g.gate % 2 ? { seat: '#7d5230', alt: '#33404a' } : { seat: '#3f6472', alt: '#8a5a34' };
    for (const z of [43.9, 45.6, 47.3]) { seatRow(sx0, z, n, 1, 'gate-' + g.gate, SC); seatRow(sx0 + n * 0.62 + 1.6, z, n, 1, 'gate-' + g.gate, SC); }
    // מזוודות של הנוסעים ליד המושבים, עמדת טעינה
    for (let i = 0; i < 4; i++) { const X = i < 2 ? sx0 - 0.36 : sx0 + n * 1.24 + 1.96, Z = [43.9, 47.3, 45.6, 43.9][i]; F.suitcase(X, 0, Z, (i * 1.7) % 0.8 - 0.4, BAGS[(g.gate * 3 + i * 5) % 8], 0.85 + (i % 3) * 0.08); block(X - 0.28, Z - 0.3, X + 0.28, Z + 0.3); }
    { const px = sx0 + n * 0.62 + 0.8, pz = 47.3; box(px - 0.2, 0, pz - 0.2, px + 0.2, 1.1, pz + 0.2, '#33383d', S.metal); box(px - 0.24, 1.1, pz - 0.24, px + 0.24, 1.14, pz + 0.24, C.oak, S.wood, { ao: 0 }); for (const e of [-1, 1]) box(px - 0.08, 0.86, pz + e * 0.203 - 0.004, px + 0.08, 0.96, pz + e * 0.203 + 0.004, '#6fd0ff', S.glow); block(px - 0.22, pz - 0.22, px + 0.22, pz + 0.22); }
    if (g.gate % 2 === 0) planter(g.x - (g.cls === 'E' ? 11 : 8), 46, 1);
  }
  // שלטי כיוון בצד המטוסים
  sign('to-west', -30, 6.2, 36.5, 10, 1.3, 's'); sign('to-east', 30, 6.2, 36.5, 10, 1.3, 's');
  sign('to-west', -120, 6.2, 36.5, 10, 1.3, 's'); sign('to-east', 134, 6.2, 36.5, 10, 1.3, 's');
  for (const x of [-30, 30, -120, 134]) { box(x - 5.2, 5.5, 36.35, x + 5.2, 6.95, 36.45, C.black, S.paint, { bot: true }); for (const e of [-4, 4]) B.beam([x + e, 6.95, 36.4], [x + e, 13.5, 36.4], 0.05, C.steel, S.metal); }
  // לוח היציאות בצד המטוסים
  box(-6.3, 6.3, 37.95, 6.3, 12.2, 38.25, C.black, S.paint, { bot: true }); box(-6.4, 6.2, 37.9, 6.4, 6.3, 38.3, C.steel, S.metal, { bot: true });
  signs.push({ cell: 'board', x: 0, y: 9.25, z: 38.27, w: 12, h: 5.6, face: 's', glow: 1.4, dynamic: true });
  for (const e of [-5, 5]) B.beam([e, 12.2, 38.1], [e, 14.4, 38.1], 0.08, C.steel, S.metal);
  // עציצים בצד המטוסים
  for (const x of [-99, 104.7, -175.2, 178.8]) planter(x, 34.24, 0.82); // צמוד לקיר, לא באמצע הטיילת
  // נוסעים שהולכים לאורך המעבר (מסלולים)
  for (let k = 0; k < 6; k++) spots.push({ kind: 'walk', x: (k ? -180 : -164) + k * 70, z: 35.6 + (k % 3) * 0.9, yaw: k % 2 ? Math.PI / 2 : -Math.PI / 2, tag: 'walk' });
  for (let k = 0; k < 3; k++) spots.push({ kind: 'walk', x: -60 + k * 60, z: 9 + k * 2.5, yaw: k % 2 ? Math.PI / 2 : -Math.PI / 2, tag: 'walkLand' });

  // נוסעים שעוברים בבידוק: מהדלת, דרך הגלאי (arch), ואל השערים. צוות טיסה בדרך לשער, משפחות, ומנקה
  for (const [li, path] of [[1, [[-9, 1.6], [-7.4, 9.6], [-3.9, 18.6], [-3.9, 27.7], [0.4, 28.8], [0.4, 35], [-24, 36.4], [-70, 36.8]]], [2, [[9, 1.6], [7.6, 9.6], [6.1, 18.6], [6.1, 27.2], [2.4, 27.9], [1.6, 35.4], [26, 36.2], [74, 36.6]]]]) spots.push({ kind: 'route', x: path[0][0], z: path[0][1], yaw: Math.PI, tag: 'sec-walk', path, arch: li, sp: li === 1 ? 1.25 : 1.05, carry: li === 1 ? 'suitcase' : 'none' });
  for (let k = 0; k < 3; k++) for (const [x, z] of [[-56, 37.4], [40, 37.6]]) spots.push({ kind: 'walk', role: 'crew', x, z: z - (k % 2) * 0.75, yaw: Math.PI / 2, tag: 'crew', fam: x < 0 ? 5 : 9, off: -k * 0.62, sp: 1.3, span: 40, carry: 'suitcase', color: '#1c2430' });
  for (const [x, z, fam] of [[-30, 9.6, 2], [30, 9.9, 3], [-90, 35.7, 6], [90, 35.6, 7]]) { spots.push({ kind: 'walk', x, z, yaw: Math.PI / 2, tag: 'fam', fam, sp: 0.95, span: 24, carry: fam % 2 ? 'trolley' : 'suitcase' }, { kind: 'walk', role: 'kid', x, z: z + 0.72, yaw: Math.PI / 2, tag: 'fam', fam, off: -0.15, sp: 0.95, span: 24, carry: 'none' }); }
  for (const [x, z] of [[-12, 12.6], [58, 37.6], [-140, 37.4]]) spots.push({ kind: 'walk', role: 'clean', x, z, yaw: Math.PI / 2, tag: 'clean', sp: 0.5, span: 9, carry: 'mop' });
  for (const ck of P.checkin) spots.push({ kind: 'stand', role: 'kid', x: ck.x + 0.75, z: 15.9, yaw: Math.PI * 0.8, tag: 'ck-kid', carry: 'none' }, { kind: 'stand', x: ck.x - ck.w / 2 - 1.2, z: 13.4, yaw: Math.PI * 0.6, tag: 'ck-wait' });
  for (const g of P.gates) { const sx = g.x - (g.cls === 'E' ? 8 : 5); spots.push({ kind: 'stand', role: 'kid', x: sx + 2.5, z: 49.7, yaw: Math.PI, tag: 'gate-kid', carry: 'none' }, { kind: 'stand', x: sx + 3.4, z: 49.8, yaw: Math.PI * 1.06, tag: 'gate-look' }, { kind: 'stand', x: sx + 11, z: 42.7, yaw: 0.4, tag: 'gate-look' }); }

  // ================= בחוץ =================
  outside(B, P, L);
  return { B, Gb, signs, colliders: { segs, boxes, cams }, spots, lamps, days };
}

// הנוף מבעד לחלונות: הרחבה (בטון), קווי ההסעה הצהובים, המסלול, הדשא, ההאנגרים ומגדל הפיקוח, עמודי תאורה;
// מצפון — הכביש, החניה ובניינים רחוקים. סוגי החומר של "בחוץ" (asphalt, grass, facade) מחשיכים לבד בלילה. הכול פשוט וזול.
function outside(B, P, L) {
  const OZ = P.OZ, OX = P.OX, O = { ao: 0 };
  const box = (x0, y0, z0, x1, y1, z1, c, k) => B.box(x0, y0, z0, x1, y1, z1, c, k, O);
  const up = (x0, z0, x1, z1, y, c, k) => B.flat(x0, z0, x1, z1, y, c, k);
  const zTaxi = L.taxi.z - OZ, zRw = L.runway.z - OZ, rwW = L.runway.w, zA1 = zTaxi + L.taxi.w / 2;
  B.solid(() => {
    // הרחבה בלוחות של 25 מ' בגוונים קרובים
    for (let x = -300; x < 300; x += 25) for (let z = ZWIN + 0.3, j = 0; z < zA1; z += 25, j++) up(x, z, x + 25, Math.min(zA1, z + 25), -0.05, ['#8d8c87', '#96958f', '#868580'][Math.abs(Math.round(x / 25) * 5 + j * 3) % 3], S.asphalt);
    up(-900, zA1, 900, zRw - rwW / 2 - 1, -0.06, '#7f9a5c', S.grass);
    up(-900, zRw - rwW / 2 - 1, 900, zRw + rwW / 2 + 1, -0.05, '#4a4c50', S.asphalt);
    up(-900, zRw + rwW / 2 + 1, 900, 1500, -0.06, '#7f9a5c', S.grass);
    up(-900, ZWIN + 0.3, -300, zA1, -0.06, '#7f9a5c', S.grass); up(300, ZWIN + 0.3, 900, zA1, -0.06, '#7f9a5c', S.grass);
    // מסלול: קו אמצע מקווקו וקווי שוליים
    for (let x = -880; x < 880; x += 60) up(x, zRw - 0.45, x + 30, zRw + 0.45, -0.035, '#f2f2f0', S.asphalt);
    for (const s of [-1, 1]) up(-880, zRw + s * (rwW / 2 - 1.5) - 0.4, 880, zRw + s * (rwW / 2 - 1.5) + 0.4, -0.035, '#f2f2f0', S.asphalt);
    // קווי ההסעה הצהובים (מהפריסה של שדה התעופה)
    for (const ln of L.lines) for (let i = 0; i + 1 < ln.length; i++) {
      const ax = ln[i][0] - OX, az = ln[i][1] - OZ, bx = ln[i + 1][0] - OX, bz = ln[i + 1][1] - OZ;
      if (az < ZWIN && bz < ZWIN) continue;
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.01) continue;
      const px = -(bz - az) / len * 0.15, pz = (bx - ax) / len * 0.15;
      B.quad([ax + px, -0.025, az + pz], [bx + px, -0.025, bz + pz], [bx - px, -0.025, bz - pz], [ax - px, -0.025, az - pz], [0, 1, 0], '#e0b02c', S.asphalt, { flat: true });
    }
    for (const g of P.gates) up(g.x - 3, ZWIN + 6, g.x + 3, ZWIN + 6.4, -0.025, '#f2f2f0', S.asphalt);
    // עמודי תאורה ברחבה, ואורות כחולים בשולי מסלול ההסעה
    for (let x = -260; x <= 260; x += 65) { const z = zTaxi - 16; B.cyl(x, 0, z, 0.25, 24, '#9aa3ab', S.asphalt, 8, O); box(x - 2.6, 23.4, z - 0.6, x + 2.6, 24.8, z + 0.6, '#fff1d0', S.glow); }
    for (let x = -290; x <= 290; x += 20) box(x - 0.5, 0, zA1 + 0.6, x + 0.5, 0.9, zA1 + 1.6, '#3f7fff', S.glow);
    // אורות המסלול: שוליים לבנים, קו אמצע, וירוק/אדום בקצוות
    for (let x = -600; x <= 600; x += 30) for (const s of [-1, 1]) box(x - 0.8, 0, zRw + s * (rwW / 2) - 0.8, x + 0.8, 1.3, zRw + s * (rwW / 2) + 0.8, '#fff0cf', S.glow);
    for (let x = -585; x <= 585; x += 30) box(x - 0.4, 0, zRw - 0.4, x + 0.4, 0.25, zRw + 0.4, '#fff6e0', S.glow); for (let i = -6; i <= 6; i++) { box(-610, 0, zRw + i * 3 - 0.6, -608.6, 0.9, zRw + i * 3 + 0.6, '#3fe07a', S.glow); box(608.6, 0, zRw + i * 3 - 0.6, 610, 0.9, zRw + i * 3 + 0.6, '#ff4a38', S.glow); }
    // ההאנגרים ומגדל הפיקוח (מהפריסה), בניינים רחוקים מצפון
    if (L.tower) {
      const tx = L.tower.x - OX, tz = L.tower.z - OZ, th = L.tower.h || 44;
      B.lathe(tx, 0, tz, [[2.6, 0], [2.2, th - 9], [5.6, th - 6.2, '#3c6072', S.asphalt], [7, th - 2, '#e0dace', S.asphalt], [7.6, th - 1.9, '#e0dace', S.asphalt], [7.6, th - 0.8, '#e0dace', S.asphalt], [0, th - 0.8]], 14, '#d8d2c6', S.asphalt, O);
      box(tx - 0.3, th + 6.5, tz - 0.3, tx + 0.3, th + 7.1, tz + 0.3, '#ff2a1a', S.glow); B.beam([tx, th - 0.8, tz], [tx, th + 6.6, tz], 0.2, '#9aa3ab', S.asphalt);
    }
    for (let i = 0; i < 3; i++) box(-420 - i * 75, 0, 20, -360 - i * 75, 22, 110, '#c9ccd0', S.asphalt);
    // צפון: כביש הגישה, מדרכה, חניה ובניינים רחוקים
    up(-900, -400, 900, -7.5, -0.04, '#55585c', S.asphalt); box(-900, -0.04, -7.5, 900, 0.02, -0.3, '#b3ada1', S.asphalt);
    for (let x = -880; x < 880; x += 12) up(x, -16.2, x + 6, -15.9, -0.025, '#f2f2f0', S.asphalt);
    for (let i = 0; i < 26; i++) { const x = -560 + i * 45 + ((i * 37) % 17), z = -150 - ((i * 53) % 100), w = 26 + ((i * 29) % 22), h = 18 + ((i * 41) % 60); box(x - w / 2, 0, z - 12, x + w / 2, h, z + 12, ['#d8d2c4', '#c7cfd6', '#e1d6c2', '#b9c2c9'][i % 4], S.facade); }
    for (let x = -120; x <= 120; x += 40) { B.cyl(x, 0, -9, 0.15, 9, '#7d868e', S.asphalt, 6, O); box(x - 0.8, 8.8, -9.4, x + 0.8, 9.1, -8.6, '#fff1d0', S.glow); }
    // עצי דקל לאורך המדרכה
    for (let x = -140; x <= 140; x += 20) { B.lathe(x, 0, -5.6, [[0.2, 0], [0.13, 5]], 7, '#8a7250', S.asphalt, O); for (let i = 0; i < 7; i++) { const a = i * 0.9, c = Math.cos(a), s = Math.sin(a); B.quad([x - s * 0.25, 5, -5.6 + c * 0.25], [x + s * 0.25, 5, -5.6 - c * 0.25], [x + c * 2 + s * 0.05, 4.7, -5.6 + s * 2 - c * 0.05], [x + c * 2 - s * 0.05, 4.7, -5.6 + s * 2 + c * 0.05], [0, 1, 0], '#6a8f45', S.grass, { both: true, flat: true }); } }
  });
}

/**
 * האפייה: מנורות, צל מגע ואור יום של שני המפלסים → מפה אחת בשתי קומות [מפלס הנחיתות, האולם]. נתונים בלבד (הטקסטורה — material.js · bakeMap).
 * אותן נוסחאות ואותו פורמט כמו createBake (shared/interior_surf); המפה כאן ענקית (415 מ' × שתי קומות), ולכן אור המנורות וצל המגע
 * בלולאות צמודות על התחום המדויק של כל חפץ (פי ~5 מהר), ורק אור היום דרך createBake עצמו.
 */
function bakeTerminal(lowerY, lists) {
  const B = createBake({ x0: HALL.x0 - 1.5, z0: HALL.z0 - 1.5, x1: HALL.x1 + 1.5, z1: ZWIN + 1.5, floors: [lowerY, 0], cell: 0.2, max: 2100 });
  for (const q of lists) for (const d of q.days) B.day(d[0], d[1], d[2], d[3], d[4], d[5], { f: 1, ...d[6] });
  const r = B.build(), im = r.tex.image, D = im.data, W = im.width, H = im.height / r.nf, x0 = r.x0, z0 = r.z0, cx = r.SX / W, cz = r.SZ / H, cell = Math.max(cx, cz);
  const L = new Float32Array(W * im.height), A = new Float32Array(W * im.height).fill(1), E = new Float32Array(W * im.height);
  const lo = (v, o, c) => Math.max(0, Math.floor((v - o) / c)), hi = (v, o, c, m) => Math.min(m - 1, Math.ceil((v - o) / c));
  function lamp(l) {
    const hh = Math.max(1.3, Math.min(4.2, l.h)), h2 = hh * hh, hw = l.w / 2, hd = l.d / 2, rr = l.r, r2 = rr * rr, room = l.room, off = l.f * W * H;
    const i0 = lo(l.x - hw - rr, x0, cx), i1 = hi(l.x + hw + rr, x0, cx, W), j0 = lo(l.z - hd - rr, z0, cz), j1 = hi(l.z + hd + rr, z0, cz, H);
    for (let j = j0; j <= j1; j++) {
      const pz = z0 + (j + 0.5) * cz, qz = Math.max(Math.abs(pz - l.z) - hd, 0), qz2 = qz * qz; if (qz2 > r2) continue;
      const oz = room ? Math.max(room[1] - pz, pz - room[3], 0) : 0; if (oz > 3) continue;
      for (let i = i0, o = off + j * W + i0; i <= i1; i++, o++) {
        const px = x0 + (i + 0.5) * cx, qx = Math.max(Math.abs(px - l.x) - hw, 0), d2 = qx * qx + qz2; if (d2 > r2) continue;
        const e = h2 / (h2 + d2); let v = l.I * e * Math.sqrt(e) * (1 - d2 / r2);
        if (room) { const ox = Math.max(room[0] - px, px - room[2], 0), od = ox + oz; if (od > 0.02) v *= od > 3 ? 0 : 0.35 * Math.exp(-od * 0.9); }
        L[o] += v;
      }
    }
    if (l.shape === false) return;
    const s = Math.max(0.12, cell * 0.8) * 2, k = Math.min(1, 0.16 + l.I * 0.42);
    for (let j = lo(l.z - hd - s, z0, cz); j <= hi(l.z + hd + s, z0, cz, H); j++) for (let i = lo(l.x - hw - s, x0, cx); i <= hi(l.x + hw + s, x0, cx, W); i++) {
      const v = 1 - Math.hypot(Math.max(Math.abs(x0 + (i + 0.5) * cx - l.x) - hw, 0), Math.max(Math.abs(z0 + (j + 0.5) * cz - l.z) - hd, 0)) / s, o = l.f * W * H + j * W + i;
      if (v > 0) E[o] = Math.max(E[o], v * v * k);
    }
  }
  // צל מגע: [x, z, חצי רוחב, חצי עומק, yaw, עוצמה, רכות, קומה]
  function box([x, z, hw, hd, yaw, k, soft, f]) {
    const c = Math.cos(yaw), s = Math.sin(yaw), ex = Math.abs(c) * hw + Math.abs(s) * hd + soft, ez = Math.abs(s) * hw + Math.abs(c) * hd + soft, off = f * W * H;
    const i0 = lo(x - ex, x0, cx), i1 = hi(x + ex, x0, cx, W), j1 = hi(z + ez, z0, cz, H);
    for (let j = lo(z - ez, z0, cz); j <= j1; j++) {
      const dz = z0 + (j + 0.5) * cz - z;
      for (let i = i0, o = off + j * W + i0; i <= i1; i++, o++) {
        const dx = x0 + (i + 0.5) * cx - x, lx = Math.max(Math.abs(dx * c - dz * s) - hw, 0), lz = Math.max(Math.abs(dx * s + dz * c) - hd, 0), d2 = lx * lx + lz * lz;
        if (d2 >= soft * soft) continue;
        const q = d2 ? 1 - Math.sqrt(d2) / soft : 1; A[o] *= 1 - k * q * q;
      }
    }
  }
  for (const q of lists) { q.lamps.forEach(lamp); q.contacts.forEach(box); }
  for (let i = 0; i < L.length; i++) { D[i * 4] = Math.min(255, L[i] * 127); D[i * 4 + 1] = Math.round((1 - A[i]) * 255); D[i * 4 + 3] = Math.min(255, E[i] * 255); }
  return { data: D, w: W, h: im.height, x0, z0, SX: r.SX, SZ: r.SZ, nf: r.nf, floors: r.floors };
}

/**
 * כל הטרמינל בקריאה אחת: הגאומטריה של שני המפלסים והאפייה. קוד טהור — רץ גם ב-Worker (core/interior_jobs.js):
 * בלי document/canvas/ctx/Math.random, לא כותב לתוך P/L/A, ומחזיר רק BufferGeometry ונתונים פשוטים.
 */
export function buildTerminalAll(P, L, A) {
  const G = buildTerminal(P, L, [A.wells.A, A.wells.B]), R = buildArrivals(P, A, G.B);
  const BH = buildBagHall(); for (const k of ['segs', 'boxes', 'cams']) G.colliders[k].push(...BH.colliders[k]); G.spots.push(...BH.spots);   // הרשת של האולם — בנפרד, כשמתקרבים (baghall/index.js)
  const up = G.B.build(), glass = (b) => b.build().main;
  const arr = { lower: R.B.build().main, lowerGlass: glass(R.Gb), esc: R.E.build().main, escGlass: glass(R.Eg), signs: R.signs, dyn: R.dyn, colliders: R.colliders, spots: R.spots, tris: R.B.tris + R.Gb.tris + R.E.tris + R.Eg.tris };
  const bake = bakeTerminal(LOWER_Y, [{ lamps: G.lamps, days: G.days, contacts: G.B.contacts }, { lamps: BH.lamps, days: [], contacts: BH.B.contacts }, { lamps: R.lamps, days: R.days, contacts: R.B.contacts.concat(R.E.contacts) }]);
  return { main: up.main, parts: up.parts, glass: glass(G.Gb), signs: G.signs, colliders: G.colliders, spots: G.spots, bake, arr, tris: G.B.tris + G.Gb.tris };
}

// אור אפוי לקודקודים (aBake) — לקניון (city/mall) בלבד; הטרמינל עבר למפה האפויה
// משותף לקניון (city/mall): isOut(z, x) — האם הקודקוד "בחוץ" (מקבל רק מנורות out)
// r4-stall-doors: רשת צפופה יותר (8 מ'), מערכי Float64 במקום אובייקטים, וקודקודים עם אותה נקודה (פינות משותפות של קופסה,
// למעלה ולמטה) — מחושבים פעם אחת. אותה תוצאה, פי כמה מהר.
export function bakeLamps(g, lamps, isOut = () => false, yHi = 6) {
  const pos = g.attributes.position.array, bk = g.attributes.aBake.array, nor = g.attributes.normal.array;
  const CS = 8, REACH = Math.sqrt(2.6), grid = new Map();
  const key = (i, j) => (i + 4096) * 16384 + (j + 4096);
  lamps.forEach((l, idx) => {
    const r = l.r * REACH;
    for (let i = Math.floor((l.x - r) / CS); i <= Math.floor((l.x + r) / CS); i++) for (let j = Math.floor((l.z - r) / CS); j <= Math.floor((l.z + r) / CS); j++) {
      const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(idx);
    }
  });
  const N = lamps.length, LX = new Float64Array(N), LZ = new Float64Array(N), L2 = new Float64Array(N), LI = new Float64Array(N), LO = new Uint8Array(N);
  lamps.forEach((l, i) => { LX[i] = l.x; LZ[i] = l.z; L2[i] = l.r * l.r; LI[i] = l.i; LO[i] = l.out ? 1 : 0; });
  // סכום האור בנקודה (x, z) — זיכרון קטן לפי הנקודה (קופסה: 4 נקודות שונות ל-36 קודקודים)
  const MEM = 64, mx = new Float64Array(MEM).fill(NaN), mz = new Float64Array(MEM), ms = new Float64Array(MEM); let mi = 0;
  const sumAt = (x, z) => {
    for (let i = 0; i < MEM; i++) if (mx[i] === x && mz[i] === z) return ms[i];
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    let s = 0;
    if (list) {
      const out = isOut(z, x) ? 1 : 0;
      for (let q = 0; q < list.length; q++) {
        const i = list[q];
        if (LO[i] !== out) continue;
        const dx = x - LX[i], dz = z - LZ[i], d2 = dx * dx + dz * dz, r2 = L2[i];
        if (d2 > r2 * 2.6) continue;
        s += Math.exp(-d2 / r2) * LI[i];
      }
    }
    mx[mi] = x; mz[mi] = z; ms[mi] = s; mi = (mi + 1) % MEM;
    return s;
  };
  for (let v = 0, n = bk.length; v < n; v++) {
    const s = sumAt(pos[v * 3], pos[v * 3 + 2]);
    if (s) bk[v] = Math.min(1.6, s * (nor[v * 3 + 1] > 0.5 ? 1 : 0.55) * (pos[v * 3 + 1] > yHi ? 0.4 : 1)); // בלי מנורה קרובה — נשאר כמו שהיה
    else if (grid.has(key(Math.floor(pos[v * 3] / CS), Math.floor(pos[v * 3 + 2] / CS)))) bk[v] = 0;
  }
  g.attributes.aBake.needsUpdate = true;
}

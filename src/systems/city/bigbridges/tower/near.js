// גשר המגדלים — הגרסה הקרובה המלאה (מחליפה את farGeo). מחולל: yield אחרי כל חלק קטן, כדי שהבנייה תתחלק בין פריימים.
// הצללית, המידות והצבעים — אותם D ו-C של parts.js, כך שההחלפה רחוק/קרוב לא קופצת.
import { Geo, hash1 } from '../../geo.js';
import { ROAD_LIFT } from '../../roads.js';
import { TB } from '../../../../shared/bigbridges.js';
import {
  B, C, D, SEED, TOWERS, SPANS, plain, lamp, glow, ash, tiles, flood, glass, tint, ngon, rect, frame, wash, hull, roofAt, chainAt, ball, balustrade, anchor, strip,
  wrect, wbox, arch, archWall, reveal, ring, pane, disc, hoop, mix as mixC,
} from './parts.js';
import { bulkhead, viaductSteps, lantern } from './shape.js';

const FACES = [[0, -1], [0, 1], [1, 0], [-1, 0]]; // הצד של הכביש, הפתח, והצדדים

const mats = () => ({
  wall: ash(C.stone, 31), wall4: flood(C.stone, wash(0.42, 0.16), SEED.WARM), wall2: ash(C.stone2, 32), base: ash(C.stone2, 33, 2.2, 1), li: flood(C.light, wash(0.46, 0.2), SEED.WARM), li2: flood(mixC(C.light, C.stone2, 0.55), wash(0.34, 0.12), SEED.WARM),
  tur: flood(C.stone, wash(0.42, 0.13), SEED.WARM), turB: flood(C.light, wash(0.46, 0.2), SEED.WARM), warm: flood(C.stone, 0.38), warmL: flood(C.light, 0.45), dark: plain(C.deep), vault: flood(C.light, 0.4),
  cop: flood(C.copper, 0.05, SEED.COOL), copD: plain(C.copperD), copT: tiles(C.copper, 9, 0.8), slate: tiles(C.slate, 5), iron: plain(C.iron), gold: plain(C.gold), wood: plain(C.wood), strip: lamp(C.warm),
  blue: flood(C.blue, 0.24, SEED.COOL), sky: flood(C.sky, 0.2, SEED.COOL), white: flood(C.white, 0.22, SEED.COOL), led: lamp(C.lamp), cool: lamp(C.ledCool),
});

let gi = 0; // מונה לזרעי הזכוכית
/** חלון כפול (ביפורה): קשת גדולה, לוח אבן שקוע עם שתי קשתות קטנות ועמודון, זכוכית, מסגרת אבנים מתחלפות, אדן */
function bifora(b, M, F, uc, hw, sill, spring, d, o = {}) {
  const rise = hw * 1.08, P = arch(uc, hw, sill, spring, rise, 6), t = 0.44, Q = arch(uc, hw + t, sill, spring, rise + t, 6);
  archWall(b, F, o.m || M.wall, o.u0, o.u1, o.v0, o.v1, P, d);
  ring(b, F, (i) => (i & 1 ? M.li : M.li2), P, Q, d, d + 0.05, false);
  reveal(b, F, M.li2, P, d + 0.05, d - 0.45, 0.95, 0.5, true);
  // הלוח השקוע: שתי קשתות; השוליים והזכוכית נמשכים מאחורי הקיר (לא נראים)
  const w = hw / 2, sp = spring - w * 0.4, top = spring + rise;
  for (const s of [-1, 1]) { const c = uc + s * w; archWall(b, F, M.li2, s < 0 ? uc - hw : uc, s < 0 ? uc : uc + hw, sill, top, arch(c, w - 0.13, sill, sp, w * 1.05, 3), d - 0.45, 0.8, 0.62); }
  disc(b, F, M.dark, uc, spring + rise * 0.5, hw * 0.17, 6, d - 0.43);
  b.quad(glass(gi++), F(uc - hw, sill, d - 0.62), F(uc + hw, sill, d - 0.62), F(uc + hw, top, d - 0.62), F(uc - hw, top, d - 0.62), 1, UV4);
  const [x, , z] = F(uc, 0, d - 0.36); b.lathe(x, z, [[0.14, sill, 0.8], [0.13, sp - 0.3], [0.27, sp + 0.05]], M.li, 4);
  if (o.sill !== false) wbox(b, F, M.li, uc - hw - 0.55, uc + hw + 0.55, sill - 0.4, sill, d, d + 0.36);
  wbox(b, F, M.li, uc - 0.24, uc + 0.24, spring + rise - 0.06, spring + rise + t + 0.24, d, d + 0.3, 'b');
}
const UV4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** חלון קטן: קשת, מסגרת, זכוכית; mull — עמודון באמצע */
function lancet(b, M, F, uc, hw, sill, spring, d, o) {
  const P = arch(uc, hw, sill, spring, hw, 4), Q = arch(uc, hw + 0.3, sill, spring, hw + 0.3, 4), top = spring + hw;
  archWall(b, F, o.m || M.wall, o.u0, o.u1, o.v0, o.v1, P, d); ring(b, F, (i) => (i & 1 ? M.li : M.li2), P, Q, d, d + 0.05, false);
  reveal(b, F, M.li2, P, d + 0.05, d - 0.42, 0.9, 0.5, true);
  b.quad(glass(gi++), F(uc - hw, sill, d - 0.42), F(uc + hw, sill, d - 0.42), F(uc + hw, top, d - 0.42), F(uc - hw, top, d - 0.42), 1, UV4);
  if (o.mull) { wbox(b, F, M.li, uc - 0.09, uc + 0.09, sill, top, d - 0.42, d - 0.2, 'tb', 0.85); wbox(b, F, M.li, uc - 0.24, uc + 0.24, top - 0.06, top + 0.55, d, d + 0.28, 'b'); }
  if (o.sill) wbox(b, F, M.li, uc - hw - 0.4, uc + hw + 0.4, sill - 0.28, sill, d, d + 0.28, o.mull ? '' : 'lr');
}

function* tower(b, y, id) {
  const M = mats(), { HX, HZ, Y0, S1, S2, S3, S4, TT } = D, body = (o) => rect(HX + o, HZ + o), Fz = FACES.slice(0, 2).map(([a, c]) => frame(0, 0, a, c)), Fx = FACES.slice(2).map(([a, c]) => frame(0, 0, a, c));
  gi = id * 7;
  yield* pierIsland(b, M);
  // ---------- השער ----------
  const P = arch(0, D.GO, Y0, D.SP, D.GR, 12), Q = arch(0, D.GI, Y0, D.SP, D.GIR, 12), R = arch(0, D.GO + 0.95, Y0, D.SP, D.GR + 0.95, 12);
  for (let k = 0; k < 2; k++) {
    const F = Fz[k];
    archWall(b, F, M.wall, -9.45, 9.45, Y0, S1, P, HZ, 1, 0.7);
    ring(b, F, (i) => (i & 1 ? M.warmL : M.warm), P, R, HZ, HZ + 0.22);
    reveal(b, F, M.warmL, P, HZ + 0.22, HZ - 0.55, 1, 0.7);
    ring(b, F, M.warm, Q, P, HZ - 0.55, HZ - 0.55, false, 0.78);
    reveal(b, F, (i) => (i & 1 ? M.warm : M.warmL), Q, HZ - 0.55, HZ - 1.6, 0.85, 0.7);
    // אבן הראשה עם סמל העוגן, ומדליונים בזוויות הקשת
    wbox(b, F, M.li, -0.75, 0.75, D.SP + D.GR - 0.35, S1 + 0.1, HZ, HZ + 0.55); anchor(b, F, M.gold, 0, 21.95, 0.62, HZ + 0.55, HZ + 0.6, true);
    for (const s of [-1, 1]) { disc(b, F, M.li, s * 7.75, 21.35, 0.85, 8, HZ + 0.06); disc(b, F, plain('#1F4A63'), s * 7.75, 21.35, 0.62, 8, HZ + 0.1); anchor(b, F, M.gold, s * 7.75, 21.35, 0.44, HZ + 0.1, HZ + 0.15, true); }
    yield;
  }
  // המעבר: קמרון עם צלעות, דדו, פנסי קיר ושני פתחים צרים דולקים
  {
    const F = Fz[1], zr = HZ - 1.6, wide = arch(0, D.GI + 0.38, y + 1.35, D.SP, D.GIR + 0.34, 12), rib = arch(0, D.GI, y + 1.35, D.SP, D.GIR, 12), n = 3, rw = 0.42, step = (2 * zr) / n;
    for (let i = 0; i < n; i++) {
      const a = zr - i * step - rw / 2, c = zr - (i + 1) * step + rw / 2;
      reveal(b, F, (q) => (q === 0 || q === 13 ? M.vault : M.warm), wide, a, c, 0.85, 0.85);
      for (const [dd, dir] of [[a, -1], [c, 1]]) { const G = dir > 0 ? F : Fz[0]; ring(b, G, M.li, rib, wide, dir > 0 ? dd : -dd, dir > 0 ? dd : -dd, false, 0.7); }
      if (i) reveal(b, F, M.warmL, rib, a + rw, a, 0.85, 0.85);
    }
    reveal(b, F, M.warmL, rib, zr, zr - rw / 2, 0.85, 0.85); reveal(b, F, M.warmL, rib, -zr + rw / 2, -zr, 0.85, 0.85);
    for (const s of [-1, 1]) {
      const G = frame(0, 0, -s, 0); // הקיר הפנימי: פונה אל הכביש
      wrect(b, G, M.wall2, -zr, Y0, zr, y + 1.35, -D.GI, [0.6, 0.6, 1, 1]); b.quad(M.li, G(-zr, y + 1.35, -D.GI), G(zr, y + 1.35, -D.GI), G(zr, y + 1.35, -D.GI - 0.4), G(-zr, y + 1.35, -D.GI - 0.4));
      for (const u of [-step, 0, step]) { const e = -D.GI - 0.38; wbox(b, G, M.led, u - 0.17, u + 0.17, y + 3.95, y + 4.5, e + 0.06, e + 0.36); wbox(b, G, M.iron, u - 0.22, u + 0.22, y + 4.5, y + 4.62, e, e + 0.4); }
    }
    yield;
  }
  // ---------- קומות 2–4, חזית ואחור ----------
  for (let k = 0; k < 2; k++) {
    const F = Fz[k], a = S1 + 0.95, z2 = S2 + 0.65, z3 = S3 + 0.8;
    for (const u of [-6.2, 0, 6.2]) {
      const c = u === 0; bifora(b, M, F, u, c ? 1.6 : 1.4, c ? a + 0.35 : 25.4, c ? 29.3 : 29.1, HZ, { u0: u < 0 ? -9.45 : u - 3.1, u1: u > 0 ? 9.45 : u + 3.1, v0: a, v1: S2, sill: !c }); yield;
      lancet(b, M, F, u, 1.25, 35.3, 39.3, HZ, { u0: u < 0 ? -9.45 : u - 3.1, u1: u > 0 ? 9.45 : u + 3.1, v0: z2, v1: S3, mull: true, sill: true }); yield;
    }
    // המרפסת שמעל השער
    for (const u of [-2, 0, 2]) { wbox(b, F, M.li, u - 0.2, u + 0.2, a - 0.85, a - 0.1, HZ, HZ + 0.7, 't'); }
    wbox(b, F, M.li, -2.7, 2.7, a - 0.12, a + 0.12, HZ, HZ + 1.25); balustrade(b, F, M.li, -2.6, 2.6, a + 0.12, 1, HZ + 1.08, 0.86, 0.22);
    // קומת הראש: חלונות קטנים; בצד הפתח — החלון האמצעי, והגשרונים נכנסים משני צדיו
    if (k === 0) for (const u of [-7.44, -3.72, 0, 3.72, 7.44]) lancet(b, M, F, u, 0.78, 45.5, 48.7, HZ, { u0: u < -7 ? -9.45 : u - 1.86, u1: u > 7 ? 9.45 : u + 1.86, v0: z3, v1: S4, sill: true, m: M.wall4 });
    else { lancet(b, M, F, 0, 1.25, 45.5, 48.4, HZ, { u0: -3.1, u1: 3.1, v0: z3, v1: S4, m: M.wall4, mull: true, sill: true }); for (const s of [-1, 1]) wrect(b, F, M.wall4, s > 0 ? 3.1 : -9.45, z3, s > 0 ? 9.45 : -3.1, S4, HZ); }
    // אומנות בין החלונות
    for (const u of [-3.1, 3.1]) for (const [v0, v1] of [[a, S2], [z2, S3], [z3, S4]]) wbox(b, F, M.li, u - 0.3, u + 0.3, v0, v1, HZ, HZ + 0.24, 'tb');
    yield;
  }
  // ---------- הצדדים ----------
  for (let k = 0; k < 2; k++) {
    const F = Fx[k], a = S1 + 0.95, z2 = S2 + 0.65, z3 = S3 + 0.8, d = HX;
    // קומת הרציף: דלת עץ מקושתת ושני חלונות צרים
    const p = arch(0, 1.25, Y0, 11, 1.25, 6); archWall(b, F, M.wall, -1.8, 1.8, Y0, S1, p, d, 1, 0.75); ring(b, F, (i) => (i & 1 ? M.warmL : M.warm), p, arch(0, 1.7, Y0, 11, 1.7, 6), d, d + 0.05, false); reveal(b, F, M.warm, p, d + 0.05, d - 0.4, 0.9, 0.5); pane(b, F, M.wood, p, d - 0.4);
    for (const u of [-0.62, 0.62]) wbox(b, F, M.iron, u - 0.5, u + 0.5, 9.1, 9.2, d - 0.4, d - 0.36, 'lr'); wbox(b, F, M.led, -0.16, 0.16, 12.95, 13.35, d + 0.1, d + 0.4); wbox(b, F, M.iron, -0.24, 0.24, 13.35, 13.45, d, d + 0.46);
    for (const s of [-1, 1]) { wrect(b, F, M.wall, s > 0 ? 1.8 : -5, Y0, s > 0 ? 5 : -1.8, S1, d, [1, 1, 0.75, 0.75]); for (const v of [9.8, 17.6]) { wbox(b, F, M.li, s * 3.4 - 0.55, s * 3.4 + 0.55, v - 0.3, v + 2.6, d, d + 0.1, 'b'); wrect(b, F, M.led, s * 3.4 - 0.26, v, s * 3.4 + 0.26, v + 2.2, d + 0.11); } }
    for (const u of [-2.45, 2.45]) { lancet(b, M, F, u, 1.15, 25.4, 29.6, d, { u0: u < 0 ? -5 : 0, u1: u < 0 ? 0 : 5, v0: a, v1: S2, mull: true, sill: true }); yield; lancet(b, M, F, u, 1, 35.3, 39.3, d, { u0: u < 0 ? -5 : 0, u1: u < 0 ? 0 : 5, v0: z2, v1: S3, mull: true, sill: true }); yield; }
    for (const u of [-3.3, 0, 3.3]) lancet(b, M, F, u, 0.7, 45.5, 48.7, d, { u0: u - (u < 0 ? 1.8 : 1.65), u1: u + (u > 0 ? 1.8 : 1.65), v0: z3, v1: S4, sill: true, m: M.wall4 });
    wbox(b, F, M.li, -0.27, 0.27, a, S2, d, d + 0.2, 'tb'); wbox(b, F, M.li, -0.27, 0.27, z2, S3, d, d + 0.2, 'tb');
    if (k === 0) yield* cabin(b, M, d); else { wbox(b, F, M.li, -2.3, 2.3, 14.6, 20.2, d, d + 0.18); wbox(b, F, M.li2, -2, 2, 14.9, 19.9, d + 0.18, d + 0.22); anchor(b, F, M.gold, 0, 17.4, 2.1, d + 0.22, d + 0.3, true); }
    yield;
  }
  yield* cornices(b, M, body);
  yield* roof(b, M, Fz, Fx);
  for (const x of [-D.TX, D.TX]) for (const z of [-D.TZ, D.TZ]) yield* turret(b, M, x, z, TT);
  bulkhead(b, y, true); yield* machinery(b, M, y);
}

/** הבסיס במים: חרטומים, נדבכי אבן, שוברי מים, קורות מגן, מעקה, סולמות ופנסים */
function* pierIsland(b, M) {
  const alga = plain(C.alga), wet = plain(C.wet);
  b.mold((o) => hull(o, 0), [[1.5, -4, 0.45], [1.3, 0.1, 0.75], [1.2, 0.8, 0.9]], [alga, wet]); b.mold((o) => hull(o, 0), [[1.2, 0.8], [1.2, 1.9, 1], [0.15, 2.9, 1.05]], [M.base, M.li]);
  b.mold((o) => hull(o, 0), [[0.15, 2.9, 0.75], [0, 6.7, 0.95]], M.base);
  b.mold((o) => hull(o, 0), [[0, 6.7, 0.6], [0.22, 7], [0.12, D.Y0]], M.warmL);
  b.cap(ash(C.stone2, 36, 1.2, 1.2), hull(0.12, 0), D.Y0, 0.92); yield;
  // מעקה אבן נמוך (פתוח בצד הפתח — שם קורות המגן)
  const o = hull(-0.35, -0.3), i2 = hull(-0.75, -0.7);
  const solid = (i) => i !== 0 && i !== 5;
  b.band(M.li2, o, D.Y0, o, D.Y0 + 0.95, 0.9, 1, solid); 
  for (let i = 0; i < 10; i++) { if (!solid(i)) continue; const j = (i + 1) % 10, a = o[i], c = o[j], e = i2[i], f = i2[j]; b.quad(M.li, [a[0], D.Y0 + 0.95, a[1]], [c[0], D.Y0 + 0.95, c[1]], [f[0], D.Y0 + 0.95, f[1]], [e[0], D.Y0 + 0.95, e[1]]); b.quad(M.li2, [f[0], D.Y0, f[1]], [e[0], D.Y0, e[1]], [e[0], D.Y0 + 0.95, e[1]], [f[0], D.Y0 + 0.95, f[1]], 0.8); }
  for (const [k, f] of [[1, 1], [0, 0], [5, 0], [6, 1]]) { const a = o[k], c = i2[k], e = [[a[0], D.Y0, a[1]], [c[0], D.Y0, c[1]], [c[0], D.Y0 + 0.95, c[1]], [a[0], D.Y0 + 0.95, a[1]]]; if (f) b.quad(M.li2, e[1], e[0], e[3], e[2]); else b.quad(M.li2, ...e); } // קצות המעקה
  // קורות מגן מעץ בצד הפתח, עם ראשי מתכת
  for (let x = -15; x <= 15; x += 5) b.box(M.wood, x - 0.2, x + 0.2, -1.5, 6.2, 8.55, 8.93, 'nb', 1, 0.5);
  for (const h of [1.2, 4.6]) b.box(plain('#5A4433'), -16.4, 16.4, h, h + 0.4, 8.6, 8.97, 'n');
  yield;
  for (const s of [-1, 1]) {
    // כיפת החרטום: חצי פירמידה, עליה פנס ניווט
    const x = s * 25.4, z = -1, p = ngon(x, z, 1.7, 6, 0), t = ngon(x, z, 1.35, 6, 0); b.band(M.li, p, D.Y0, t, D.Y0 + 1.5, 0.8, 1); b.lathe(x, z, [[1.55, D.Y0 + 1.5, 0.8], [1.55, D.Y0 + 1.8], [0.5, D.Y0 + 2.7]], [M.li, M.copT], 6, 0);
    b.lathe(x, z, [[0.12, D.Y0 + 2.6], [0.1, D.Y0 + 4.6]], M.white, 4); b.lathe(x, z, [[0.24, D.Y0 + 4.6], [0.24, D.Y0 + 5.1]], glow(s * b.s > 0 ? '#12D85A' : '#FF2415'), 5); b.lathe(x, z, [[0.3, D.Y0 + 5.1], [0.02, D.Y0 + 5.45]], M.iron, 5);
    // סולם פלדה למים, בצד הרחוק מהפתח
    for (const e of [-0.28, 0.28]) b.box(M.sky, s * 13 + e - 0.04, s * 13 + e + 0.04, -0.6, 9.1, -11.75, -11.67, 'b'); for (let y = 0; y < 9; y++) b.quad(M.sky, [s * 13 + 0.26, y * 0.8 - 0.2, -11.74], [s * 13 - 0.26, y * 0.8 - 0.2, -11.74], [s * 13 - 0.26, y * 0.8 - 0.12, -11.74], [s * 13 + 0.26, y * 0.8 - 0.12, -11.74]);
    for (const [lx, lz] of [[15.3, 5.6], [15.3, -8.4]]) lantern(b, s * lx, D.Y0, lz, 3.3); yield;
    // עמודי קשירה וגלגל הצלה
    for (const [lx, lz] of [[21.4, 4.4]]) b.lathe(s * lx, lz, [[0.22, D.Y0], [0.22, D.Y0 + 0.6], [0.38, D.Y0 + 0.75], [0.01, D.Y0 + 0.95]], M.iron, 5);
    const F = frame(0, 0, s, 0); hoop(b, F, (i) => (i & 1 ? M.white : plain('#E2511E')), 4.3 * s, 14.6, 0.36, 0.6, 8, D.HX, D.HX + 0.12, 1, false);
  }
  yield;
}

/** תא המפעיל: מרפסת סגורה מתומנת על מדף אבן, זכוכית סביב סביב, גג נחושת */
function* cabin(b, M, d) {
  const x = d + 0.35, y0 = 14.4, R = 2.75, seg = 8, vis = (i) => i < 4 || i > 6, poly = (r) => ngon(x, 0, r, seg);
  b.mold(poly, [[0.3, 12.1, 0.6], [1.2, 13, 0.75], [1.35, 13.2], [2.5, 14], [R, 14.1], [R, y0 + 0.2]], [M.warmL, M.li, M.warm, M.li, M.li], vis);
  b.mold(poly, [[R - 0.1, y0 + 0.2], [R - 0.1, y0 + 1.1]], M.wall2, vis); b.mold(poly, [[R, y0 + 1.1, 0.8], [R, y0 + 1.28]], M.li, vis);
  const a = poly(R - 0.2), G = plain('#15344A');
  for (let i = 0; i < seg; i++) { if (!vis(i)) continue; const p = a[i], q = a[(i + 1) % seg], v0 = y0 + 1.25, v1 = y0 + 3.5; b.quad({ ...glass(3) }, [p[0], v0, p[1]], [q[0], v0, q[1]], [q[0], v1, q[1]], [p[0], v1, p[1]], 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); for (const t of i % 2 ? [0, 0.5] : [0]) { const u = p[0] + (q[0] - p[0]) * t, w = p[1] + (q[1] - p[1]) * t, k = t ? 0.07 : 0.13; b.lathe(u, w, [[k, v0 - 0.1], [k, v1 + 0.1]], G, 4); } }
  yield;
  b.mold(poly, [[R - 0.2, y0 + 3.45, 0.6], [R + 0.3, y0 + 3.75], [R + 0.3, y0 + 4], [R - 0.1, y0 + 4.05], [0.9, y0 + 5.5], [0.12, y0 + 6.4]], [M.li, M.li, M.cop, M.copT, M.cop], vis);
  b.mold(poly, [[R + 0.05, y0 + 3.52], [R + 0.05, y0 + 3.6]], M.led); ball(b, M.gold, x, y0 + 6.6, 0, 0.26);
  // אנטנה, מצלמה ורמקול
  b.lathe(x + 1.2, 1.2, [[0.04, y0 + 5], [0.02, y0 + 8]], M.iron, 4); b.box(M.white, x + 2.6, x + 3.05, y0 + 3.9, y0 + 4.15, -0.12, 0.12); yield;
}

function* cornices(b, M, body) {
  const { HX, HZ, S1, S2, S3, S4 } = D;
  for (const [y, w] of [[S1, 0.42], [S2, 0.34], [S3, 0.38]]) {
    b.mold(body, [[0.06, y - 0.55, 0.8], [0.06, y, 0.65]], M.li2);
    b.mold(body, [[0.06, y, 0.45], [w, y + 0.36, 0.95], [w, y + 0.72], [0.05, y + 0.96]], M.li);
    yield;
  }
  // הכרכוב העליון: זיזים, קורה ומעקה עם שיני אבן
  b.mold(body, [[0.05, S4 - 0.2, 0.55], [0.72, S4 + 1, 0.8], [0.8, S4 + 1.15], [0.8, S4 + 1.55], [0.62, S4 + 1.7], [0.62, S4 + 2.7], [0.72, S4 + 2.75], [0.72, S4 + 2.95], [0.2, S4 + 2.95]], [M.li2, M.li, M.li, M.li, M.tur, M.li, M.li, M.li]);
  b.mold(body, [[0.2, S4 + 2.95], [0.2, S4 + 2.2]], M.li2); b.mold(body, [[0.66, S4 + 1.62], [0.66, S4 + 1.7]], M.strip); yield;
  for (const [F, L, d, gap] of [[frame(0, 0, 0, -1), 9, HZ, 3.6], [frame(0, 0, 0, 1), 9, HZ, 3.6], [frame(0, 0, 1, 0), 4.6, HX, 2.4], [frame(0, 0, -1, 0), 4.6, HX, 2.4]]) {
    const n = Math.round((2 * L) / 2); for (let i = 0; i < n; i++) { const u = -L + (2 * L * (i + 0.5)) / n; wbox(b, F, M.li, u - 0.32, u + 0.32, S4 - 0.75, S4 + 0.95, d, d + 0.68, 't', 0.92); }
    const m = Math.round((L - gap) / 1.9); for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const u = s * (gap + 0.6 + ((L - gap) * i) / m); wbox(b, F, M.li, u - 0.55, u + 0.55, S4 + 2.95, S4 + 3.8, d + 0.22, d + 0.72, 'bB'); }
    yield;
  }
}

/** הגג: צפחה עם רכסי נחושת, ארבעה גמלונים (שעון לכיוון הכביש והפתח, עוגן בצדדים), מגדלור קטן ושבשבת־אונייה */
function* roof(b, M, Fz, Fx) {
  const R = D.ROOF, P = R.map(([a, c]) => rect(a, c));
  for (let i = 0; i < 2; i++) for (let k = 0; k < (i ? 3 : 1); k++) { const n = i ? 3 : 1, f = (t) => [rect(R[i][0] + (R[i + 1][0] - R[i][0]) * t, R[i][1] + (R[i + 1][1] - R[i][1]) * t), R[i][2] + (R[i + 1][2] - R[i][2]) * t]; const [A, ya] = f(k / n), [Bq, yb] = f((k + 1) / n); b.band(M.slate, A, ya, Bq, yb, 0.8 + 0.1 * k, 0.9 + 0.1 * k); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) b.beam(M.cop, [P[i][j][0], R[i][2] + 0.05, P[i][j][1]], [P[i + 1][j][0], R[i + 1][2] + 0.05, P[i + 1][j][1]], 0.34);
  b.band(M.copD, rect(10.7, 7.1), 53.75, rect(10.4, 6.8), 54); b.mold((o) => rect(3.4 + o, 0.5 + o), [[0.1, 65.5, 0.7], [0.25, 65.9], [0.25, 66.3], [0, 66.5]], M.cop); b.cap(M.copD, rect(3.4, 0.5), 66.5); yield;
  for (const x of [-3.2, -2, 2, 3.2]) { b.lathe(x, 0, [[0.14, 66.45], [0.05, 67.3], [0.01, 67.9]], M.cop, 4); }
  // מגדלור קטן בראש
  b.lathe(0, 0, [[1.25, 66.2, 0.8], [1.25, 66.8], [1.05, 66.9]], [M.cop, M.li]); b.lathe(0, 0, [[0.85, 66.9], [0.85, 68.5]], lamp(C.lamp)); for (const [x, z] of ngon(0, 0, 0.98, 8)) b.box(M.cop, x - 0.07, x + 0.07, 66.8, 68.6, z - 0.07, z + 0.07, 'tb');
  b.lathe(0, 0, [[1.05, 68.45, 0.7], [1.4, 68.65], [1.05, 69], [0.4, 70.2], [0.1, 71.3]], M.cop); ball(b, M.gold, 0, 71.5, 0, 0.36, 8); b.lathe(0, 0, [[0.06, 71.7], [0.05, 74.4]], M.gold, 5); yield;
  // שבשבת: אוניית מפרש קטנה
  { const F = frame(0, 0, 1, 0), sh = (p) => { for (const [d, r] of [[0.05, 1], [-0.05, -1]]) for (let i = 1; i + 1 < p.length; i++) { const t = [p[0], p[i], p[i + 1]].map(([u, v]) => F(u, 73.1 + v, d)); if (r > 0) b.tri(M.gold, ...t); else b.tri(M.gold, t[0], t[2], t[1]); } }; sh([[-0.85, 0], [0.8, 0], [1.15, 0.42], [-1.05, 0.36]]); sh([[0.1, 0.5], [0.95, 0.55], [0.1, 1.75]]); sh([[-0.85, 0.5], [0, 0.5], [0, 1.5]]); }
  // גמלונים
  const gable = function* (F, k, w, ys, ya, D0, face) {
    const zb = roofAt(k, 53.7), zs = roofAt(k, ys), za = roofAt(k, ya), y0 = 53;
    b.quad(M.li, F(-w, y0, D0), F(w, y0, D0), F(w, ys, D0), F(-w, ys, D0)); b.tri(M.li, F(-w, ys, D0), F(w, ys, D0), F(0, ya, D0), [1, 1, 0.9]);
    for (const s of [-1, 1]) {
      const e = F(s * w, y0, D0), f = F(s * w, y0, zb - 0.5), g = F(s * w, ys, zs - 0.4), h = F(s * w, ys, D0); if (s > 0) b.quad(M.tur, e, f, g, h, 0.85); else b.quad(M.tur, f, e, h, g, 0.85);
      const o = 0.42, q = (ya - ys) / w, A = F(s * (w + o), ys - o * q + 0.12, D0 + 0.3), Bq = F(s * (w + o), ys - o * q + 0.12, zs - 1), Cc = F(0, ya + 0.12, za - 0.8), Dd = F(0, ya + 0.12, D0 + 0.3); if (s > 0) b.quad(M.copT, A, Bq, Cc, Dd); else b.quad(M.copT, Bq, A, Dd, Cc);
      strip(b, F, M.li, s * (w + o), ys - o * q - 0.1, 0, ya - 0.1, 0.2, 0.2, D0, D0 + 0.34);
      wbox(b, F, M.li, s * w - 0.42, s * w + 0.42, y0, ys + 0.3, D0 - 0.5, D0 + 0.22, 'b', 1); const p = F(s * w, 0, D0 - 0.1); b.lathe(p[0], p[2], [[0.55, ys + 0.3], [0.02, ys + 2]], M.cop, 4);
    }
    const t = F(0, 0, D0 + 0.1); b.lathe(t[0], t[2], [[0.3, ya], [0.14, ya + 0.6], [0.06, ya + 1.2]], M.cop, 6); ball(b, M.gold, t[0], ya + 1.45, t[2], 0.28); yield;
    const vc = (y0 + ys) / 2 + 0.75;
    if (face) { // שעון
      hoop(b, F, (i) => (i & 1 ? M.li2 : M.li), 0, vc, 1.92, 2.3, 12, D0, D0 + 0.24); disc(b, F, M.gold, 0, vc, 1.92, 12, D0 + 0.04); disc(b, F, flood([0.95, 0.95, 0.9], 0.49, SEED.SOFT), 0, vc, 1.8, 12, D0 + 0.07);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r0 = i % 3 ? 1.5 : 1.3; strip(b, F, M.iron, Math.sin(a) * r0, vc + Math.cos(a) * r0, Math.sin(a) * 1.7, vc + Math.cos(a) * 1.7, i % 3 ? 0.035 : 0.075, i % 3 ? 0.035 : 0.075, 0, D0 + 0.1); }
      for (const [h, L, w0] of [[(10 + 9 / 60) / 12, 0.95, 0.1], [9 / 60, 1.45, 0.07]]) { const a = h * Math.PI * 2; strip(b, F, M.iron, -Math.sin(a) * 0.25, vc - Math.cos(a) * 0.25, Math.sin(a) * L, vc + Math.cos(a) * L, w0, 0.02, 0, D0 + 0.13); }
      disc(b, F, M.gold, 0, vc, 0.13, 5, D0 + 0.15);
    } else { hoop(b, F, (i) => (i & 1 ? M.li2 : M.li), 0, vc, 1.3, 1.62, 10, D0, D0 + 0.22); disc(b, F, plain('#1F4A63'), 0, vc, 1.3, 10, D0 + 0.05); anchor(b, F, M.gold, 0, vc, 1, D0 + 0.05, D0 + 0.12, true); }
    yield;
  };
  for (const F of Fz) { yield* gable(F, 1, 3.2, 58.6, 61.6, D.HZ + 0.8, true); }
  for (const F of Fx) { yield* gable(F, 0, 2.2, 56.8, 59.4, D.HX + 0.8, false); }
  // צוהרים קטנים בגג
  for (const F of Fz) for (const s of [-1, 1]) { const u = s * 5.4, y = 56.3, z0 = roofAt(1, y) + 0.12; wbox(b, F, M.cop, u - 0.62, u + 0.62, y - 0.7, y + 0.9, z0 - 1.6, z0 + 0.2, 't'); wrect(b, F, glass(5), u - 0.42, y - 0.45, u + 0.42, y + 0.7, z0 + 0.23, 1); b.tri(M.cop, F(u - 0.62, y + 0.9, z0 + 0.2), F(u + 0.62, y + 0.9, z0 + 0.2), F(u, y + 1.7, z0 + 0.2)); for (const e of [-1, 1]) { const a = F(u + e * 0.8, y + 0.72, z0 + 0.4), c = F(u + e * 0.8, y + 0.72, z0 - 1.9), g = F(u, y + 1.75, z0 - 1.9), h = F(u, y + 1.75, z0 + 0.4); if (e > 0) b.quad(M.copD, a, c, g, h); else b.quad(M.copD, c, a, h, g); } }
  yield;
}

function* turret(b, M, x, z, TT) {
  const { TR: r, Y0, S1, S2, S3, S4 } = D, sx = Math.sign(x), sz = Math.sign(z), fd = r * Math.cos(Math.PI / 8);
  const out = (i) => { const t = ((i + 1) / 8) * Math.PI * 2, nx = Math.sin(t) * sx, nz = Math.cos(t) * sz; return !(nx < -0.5 && nz < 0.5); }; // הפאות שבתוך גוף המגדל לא מצוירות
  const L = (prof, m) => b.lathe(x, z, prof, m, 8, 0.5, out);
  // מסד: שני נדבכים בולטים ומדף משופע
  L([[2.34, Y0, 0.65], [2.34, Y0 + 3.05], [r, Y0 + 3.6]], [M.base, M.li]);
  let c = Y0 + 3.6; yield;
  // הגוף: פסי אבן בהירה, וטבעות בגובה הכרכובים
  for (const top of [S1 - 0.2, S2 - 0.2, S3 - 0.2, S4 + 0.2]) {
    const n = top > S3 ? 1 : 2, h = (top - c) / n;
    for (let i = 0; i < n; i++) { const a = c + i * h; L([[r, a], [r, a + h - 1]], tint(M.tur, 0.94 + 0.1 * hash1(i * 7 + Math.round(top) + sx * 3))); L([[r + 0.02, a + h - 1], [r + 0.02, a + h, i === n - 1 ? 0.7 : 1]], M.turB); }
    if (top < S4) L([[r, top, 0.55], [r + 0.24, top + 0.5], [r, top + 1.15]], M.li);
    c = top < S4 ? top + 1.15 : top;
  }
  yield;
  // חרכי אור צרים בשתי הפאות החיצוניות
  for (const [nx, nz] of [[sx, 0], [0, sz]]) { const F = frame(x, z, nx, nz); for (const v of [16.6, 27, 37]) { wrect(b, F, M.li, -0.4, v - 0.25, 0.4, v + 2.35, fd + 0.03); wrect(b, F, M.led, -0.17, v, 0.17, v + 2, fd + 0.05); } }
  // קומת הפנס: עמודים ופתחים דולקים
  L([[r, S4 + 0.2, 0.55], [r + 0.42, S4 + 0.95], [r + 0.42, S4 + 1.45], [r - 0.3, S4 + 1.6]], M.li); b.lathe(x, z, [[1.6, S4 + 1.6], [1.6, TT - 1]], M.led);
  for (const [px, pz] of ngon(x, z, r - 0.12, 8)) b.lathe(px, pz, [[0.24, S4 + 1.55], [0.3, TT - 0.3]], M.li, 4);
  b.lathe(x, z, [[1.55, TT - 1, 0.6], [r, TT - 0.5]], M.li); yield;
  b.lathe(x, z, [[r, TT - 0.5, 0.6], [r + 0.45, TT - 0.05], [r + 0.45, TT + 0.2], [1.5, TT + 2.5], [0.1, TT + 7.4]], [M.li, M.cop, M.copT, M.copT]);
  ball(b, M.gold, x, TT + 7.75, z, 0.36, 5); b.lathe(x, z, [[0.07, TT + 8], [0.01, TT + 9.4]], M.gold, 3); yield;
}

/** מנגנון הפתיחה שרואים מתחת לכביש: גלגלי שיניים, צירים ופנסי עבודה */
function* machinery(b, M, y) {
  const F = frame(0, 0, 0, 1), d = TB.pier / 2 - 0.03;
  for (const s of [-1, 1]) for (const u of [2.7, 7.4]) wrect(b, F, M.sky, s * u - 0.3, y - 1.35, s * u + 0.3, y - 0.35, d + 0.02);
  for (let i = 0; i < 9; i++) wrect(b, F, i & 1 ? M.iron : plain('#F2B90F'), -8.4 + i * 1.8667, y - 0.32, -8.4 + (i + 1) * 1.8667, y - 0.05, d + 0.01);
  yield;
}

function* pylon(b, y, water) {
  const M = mats(), { PX, PH, PZ } = D, st = flood(C.stone, (v) => 0.3 - 0.018 * Math.max(0, v - y), SEED.WARM), li = flood(C.light, 0.28), wall = ash(C.stone, 41), base = ash(C.stone2, 43, 1.6, 0.8);
  for (const s of [-1, 1]) {
    const p = (o) => rect(PH + o, PZ + o).map(([x, z]) => [x + s * PX, z]), lo = water ? 0.7 : 2.2;
    if (water) { const h = (o) => [[-PH - o, PZ + 0.8 + o], [PH + o, PZ + 0.8 + o], [PH + 3.4 + o * 1.3, 0], [PH + o, -PZ - 0.8 - o], [-PH - o, -PZ - 0.8 - o]].map(([x, z]) => [s * (PX + x), z]).sort(() => 0), q = s > 0 ? h : (o) => h(o).reverse(); b.mold(q, [[0.5, -4, 0.45], [0.4, lo, 0.85]], plain(C.alga)); b.mold(q, [[0.4, lo], [0, 3.4]], base); b.mold(q, [[0.15, 3.4, 0.7], [0.15, 3.9], [-1.1, 5]], li); } else b.mold(p, [[0.8, -1, 0.5], [0.8, lo, 0.8], [0.6, y - 0.4]], [plain(C.dark), base]);
    b.mold(p, [[0.35, water ? 4.2 : y - 0.6, 0.8], [0.35, y + 1.2], [0, y + 1.5]], [base, li]); yield;
    for (let i = 0; i < 3; i++) { const a = y + 1.5 + i * 3.13; b.mold(p, [[0, a], [0, a + 2.4]], wall); b.mold(p, [[0.05, a + 2.4], [0.05, a + 3.13]], li); }
    b.mold(p, [[0, y + 10.9, 0.55], [0.3, y + 11.3, 0.8], [0.55, y + 11.8], [0.55, y + 12.3], [0.35, y + 12.45], [0.35, y + 13.3], [0.1, y + 13.3]], [li, li, li, li, st, li]); b.mold(p, [[0.4, y + 12.38], [0.4, y + 12.45]], M.strip);
    for (const F of [frame(s * PX, 0, 0, 1), frame(s * PX, 0, 0, -1)]) { wrect(b, F, li, -0.6, y + 4.1, 0.6, y + 7.5, PZ + 0.07); wrect(b, F, M.led, -0.3, y + 4.4, 0.3, y + 7.1, PZ + 0.09); for (const u of [-1.7, 1.7]) wbox(b, F, li, u - 0.35, u + 0.35, y + 13.3, y + 13.9, PZ - 0.1, PZ + 0.35, 'bB'); }
    { const F = frame(s * PX, 0, s, 0); disc(b, F, li, 0, y + 6.6, 1.2, 10, PH + 0.08); disc(b, F, plain('#1F4A63'), 0, y + 6.6, 0.9, 10, PH + 0.1); anchor(b, F, M.gold, 0, y + 6.6, 0.72, PH + 0.05, PH + 0.14, true); }
    b.mold(p, [[0.05, y + 13.3, 0.8], [-0.5, y + 14.2], [-1.5, y + 16.8], [-2.25, y + 19.2]], [M.cop, M.copT, M.copT]); ball(b, M.gold, s * PX, y + 19.6, 0, 0.42); b.lathe(s * PX, 0, [[0.07, y + 20], [0.01, y + 21.2]], M.gold, 4); yield;
  }
  // הקשת שמעל הכביש
  const P = arch(0, D.GI + 0.35, y + 6.2, y + 6.6, 3.5, 10), Q = arch(0, D.GI + 1, y + 6.2, y + 6.6, 4.15, 10);
  for (const n of [-1, 1]) {
    const F = frame(0, 0, 0, n); archWall(b, F, wall, -8.7, 8.7, y + 6.2, y + 11.3, P, 1.45); ring(b, F, (i) => (i & 1 ? li : st), P, Q, 1.45, 1.6, false);
    wbox(b, F, li, -8.7, 8.7, y + 11, y + 11.3, 1.45, 1.75); wbox(b, F, st, -8.7, 8.7, y + 11.3, y + 12.75, 1.45, 1.55, 'lrb'); wbox(b, F, li, -8.7, 8.7, y + 12.75, y + 13.1, 0, 1.8, 'lr');
    wbox(b, F, plain('#17384C'), -4.4, 4.4, y + 11.32, y + 12.74, 1.55, 1.65); wrect(b, F, M.strip, -4.3, y + 12.68, 4.3, y + 12.74, 1.7);
    for (const s of [-1, 1]) { wbox(b, F, li, s * 6.6 - 0.5, s * 6.6 + 0.5, y + 13.1, y + 13.75, 0, 1.5, 'b'); wbox(b, F, li, s * 3.4 - 0.5, s * 3.4 + 0.5, y + 13.1, y + 13.75, 0, 1.5, 'b'); }
    yield;
  }
  reveal(b, frame(0, 0, 0, 1), li, P, 1.6, -1.6, 0.9, 0.9);
  wbox(b, frame(0, 0, 0, 1), li, -1.5, 1.5, y + 13.1, y + 14.6, -0.6, 0.6, 'bB'); anchor(b, frame(0, 0, 0, 1), M.gold, 0, y + 13.85, 0.55, 0.6, 0.63, true); anchor(b, frame(0, 0, 0, -1), M.gold, 0, y + 13.85, 0.55, 0.6, 0.63, true); yield;
}

/** גשרון הולכי רגל עילי: קורות פלדה, שדות עם אלכסון אחד, זכוכית, גג נחושת, קשתות זיז ופס אור */
function* walkway(b, M, xc) {
  const zN = TB.hingeN - 1.5, zS = TB.hingeS + 1.5, y0 = TB.walkY, y1 = y0 + D.WH, W = D.WW, N = 10, Z = (i) => zN + ((zS - zN) * i) / N;
  b.box(M.blue, xc - W, xc + W, y0, y0 + 0.5, zN, zS, 'ns', 1, 0.85); b.box(M.blue, xc - W, xc + W, y1 - 0.45, y1, zN, zS, 'ns'); b.box(plain('#3B4852'), xc - W + 0.1, xc + W - 0.1, y0 + 0.5, y0 + 0.52, zN, zS, 'nsewb');
  for (const e of [-1, 1]) {
    const F = frame(xc, (zN + zS) / 2, e, 0), U = (i) => (e > 0 ? -1 : 1) * (Z(i) - (zN + zS) / 2);
    wrect(b, F, M.sky, -23.5, y0 + 0.5, 23.5, y0 + 1.45, W - 0.06, 0.85);
    for (let i = 0; i < N; i++) {
      const a = Math.min(U(i), U(i + 1)), c = Math.max(U(i), U(i + 1)); b.quad(glass(i), F(a, y0 + 1.45, W - 0.14), F(c, y0 + 1.45, W - 0.14), F(c, y1 - 0.45, W - 0.14), F(a, y1 - 0.45, W - 0.14), 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      wbox(b, F, M.blue, a - 0.13, a + 0.13, y0 + 0.5, y1 - 0.45, W - 0.14, W + 0.1, 'tb'); const f = i % 2 === 0; strip(b, F, M.white, a + 0.13, f ? y0 + 1.5 : y1 - 0.5, c - 0.13, f ? y1 - 0.5 : y0 + 1.5, 0.07, 0.07, 0, W + 0.04);
    }
    wbox(b, F, M.sky, -23.5, 23.5, y0 + 0.42, y0 + 0.56, W, W + 0.16, 'lr'); wbox(b, F, M.sky, -23.5, 23.5, y0 + 1.38, y0 + 1.5, W - 0.06, W + 0.1, 'lr'); wbox(b, F, M.sky, -23.5, 23.5, y1 - 0.5, y1 - 0.38, W, W + 0.16, 'lr');
    wbox(b, F, M.cool, -23.5, 23.5, y0 + 0.02, y0 + 0.14, W, W + 0.05, 'lr');
    // הגג
    const p = (z, o) => [xc + e * (W + 0.35) * o, o ? y1 : y1 + 1.05, z]; if (e > 0) b.quad(M.copT, p(zS, 1), p(zN, 1), p(zN, 0), p(zS, 0)); else b.quad(M.copT, p(zN, 1), p(zS, 1), p(zS, 0), p(zN, 0));
    b.box(M.cop, xc + e * (W + 0.3) - 0.1, xc + e * (W + 0.3) + 0.1, y1 - 0.1, y1 + 0.08, zN, zS, 'ns'); yield;
  }
  b.box(M.cop, xc - 0.12, xc + 0.12, y1 + 0.95, y1 + 1.2, zN, zS, 'nsb'); for (let i = 1; i < N; i += 2) b.lathe(xc, Z(i), [[0.15, y1 + 1.15], [0.01, y1 + 2]], M.cop, 4);
  // קורות רוחב בתחתית, וזיזי קשת ליד המגדלים (לא מתחת ל-43)
  for (let i = 1; i < N; i++) b.box(M.sky, xc - W, xc + W, y0 - 0.16, y0, Z(i) - 0.1, Z(i) + 0.1, 't');
  for (const [z, s] of [[TB.hingeN - 1.4, 1], [TB.hingeS + 1.4, -1]]) for (const e of [-1, 1]) { const x = xc + e * (W - 0.2); let pz = 0, py = y0 - 1.75; for (let k = 1; k <= 5; k++) { const a = (k / 5) * Math.PI * 0.5, qz = 3.6 * (1 - Math.cos(a)), qy = y0 - 1.75 + 1.7 * Math.sin(a); b.beam(M.blue, [x, py, z + s * pz], [x, qy, z + s * qz], 0.24, 0.24); pz = qz; py = qy; } }
  yield;
}

/** מפתח צדדי: שתי שרשראות קשיחות (מיתר עליון ותחתון, אלכסונים וזקפים), מוטות תלייה, קורת שפה ופנסים */
function* span(b, M, dk, [za, zb, zp]) {
  const N = 14, yP = dk(zp) + 10.4, yL = dk(za + (zb - za) * 0.67) + 3.1, Z = (s) => za + (zb - za) * s, S = []; for (let i = 0; i <= N; i++) S.push(i / N); if (zb < za) S.reverse();
  for (const sd of [-1, 1]) {
    const x = sd * D.CX, up = S.map((s) => [Z(s), chainAt(s, 41.8, yP, yL)[0]]), lo = S.map((s) => [Z(s), chainAt(s, 41.8, yP, yL)[1]]);
    b.sweepZ(M.blue, x, 0.24, 0.24, up, 't'); b.sweepZ(M.blue, x, 0.24, 0.22, lo); b.sweepZ(M.sky, x, 0.33, 0.05, up.map(([z, y]) => [z, y + 0.27])); b.sweepZ(M.led, sd * (D.CX + 0.27), 0.03, 0.06, up, (sd > 0 ? 'w' : 'e') + 'tb'); b.sweepZ(M.led, sd * (D.CX - 0.27), 0.03, 0.06, up, (sd > 0 ? 'e' : 'w') + 'tb'); yield;
    for (let i = 0; i <= N; i++) {
      const [z, y] = up[i], [, q] = lo[i];
      if (y - q > 1) b.box(M.sky, x - 0.11, x + 0.11, q + 0.2, y - 0.2, z - 0.13, z + 0.13, 'tb');
      if (i < N) { const f = i % 2 === 0; if (y - q > 0.95 || up[i + 1][1] - lo[i + 1][1] > 0.95) b.beam(M.white, [x, f ? q : y, z], [x, f ? up[i + 1][1] : lo[i + 1][1], up[i + 1][0]], 0.13, 0.17); }
      // פין בצומת, ומוט תלייה עד מאחז בקורת השפה
            const g = dk(z) + 0.36; if (i > 0 && i < N && q > g + 0.5) { b.beam(M.white, [x, g - 0.5, z], [x, q, z], 0.1); b.box(M.blue, Math.min(sd * 8.5, x + sd * 0.2), Math.max(sd * 8.5, x + sd * 0.2), g - 0.62, g - 0.2, z - 0.16, z + 0.16, sd > 0 ? 'w' : 'e'); }
    }
    yield;
    // קורת השפה: לוח כחול, אוגנים, צלעות וגב אור
    const e = []; for (let i = 0; i <= 7; i++) e.push(Math.min(za, zb) + (Math.abs(zb - za) * i) / 7); const pt = (o) => e.map((z) => [z, dk(z) + o]), sk = sd > 0 ? 'w' : 'e';
    b.sweepZ(M.blue, sd * 8.56, 0.14, 0.95, pt(-0.62), sk + 't', [1, 0.7]); b.sweepZ(M.sky, sd * 8.5, 0.4, 0.15, pt(0.29)); // סוגר גם את החריץ שבין המדרכה לשפת הסיפון
    b.sweepZ(M.sky, sd * 8.62, 0.24, 0.07, pt(-1.55), sk + 't'); b.sweepZ(M.led, sd * 8.74, 0.05, 0.05, pt(0.18), sk + 't');
    for (let i = 0; i < 9; i++) { const z = Math.min(za, zb) + (Math.abs(zb - za) * (i + 0.5)) / 9; const y = dk(z); b.box(M.sky, Math.min(sd * 8.7, sd * 8.82), Math.max(sd * 8.7, sd * 8.82), y - 1.5, y + 0.12, z - 0.07, z + 0.07, sk + 'tb'); }
    yield;
  }
  // קורות רוחב מתחת לסיפון
  for (let i = 0; i < 10; i++) { const z = Math.min(za, zb) + (Math.abs(zb - za) * (i + 0.5)) / 10, y = dk(z) - 1.6; if (y > 1.4) b.box(M.blue, -8.3, 8.3, y - 0.55, y + 0.12, z - 0.16, z + 0.16, 't', 0.8, 0.8); }
  yield;
}

/** הגשר הקבוע המלא. מחולל: yield כל כמה מאות משולשים; הערך המוחזר — Geo */
export function* nearGeo(deck) {
  const g = new Geo(98304), w = new B(g, TB.x, 0, 1), dk = (z) => deck(z) + ROAD_LIFT, M = mats(), spans = SPANS(TB); yield;
  let id = 0; for (const [x, z, s] of TOWERS(TB)) yield* tower(new B(g, x, z, s), dk(s > 0 ? TB.hingeN : TB.hingeS), id++);
  for (const s of [-1, 1]) yield* walkway(w, M, s * D.WX);
  for (let i = 0; i < 2; i++) { yield* pylon(new B(g, TB.x, spans[i][2], i ? -1 : 1), dk(spans[i][2]), i === 0); yield* span(w, M, dk, spans[i]); }
  yield* viaductSteps(w, dk, true);
  return g;
}

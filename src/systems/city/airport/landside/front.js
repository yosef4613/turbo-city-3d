// הצד של העיר — חזית הכניסה: כיכר עם מזרקה ופסל, גגון הכניסה עם שלטי כיוון תלויים (יציאות, נחיתות, מוניות, חניון, מלון, השכרה —
// ובצד השני, ליוצאים: אוטובוסים, רכבת, ...), מפרצי הורדה (מערב) ואיסוף (מזרח) עם שלטים תלויים, תחנת המוניות (סככה, סדרן, שלט),
// ערוגות, ספסלים, בולארדים, מעברי חצייה, לוח הטיסות הגדול על עמודים. הכול בגאומטריית האריחים (env.geo) + רשת שלטים אחת.
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { stripe } from '../util.js';
import { C, PL, MET, GLOW, LAMPK, GLS, PAV, ASP, MARK, CRB, GRS, slab, disc, annulus, block, bench, bollard, tube, man } from './prims.js';
import { flower } from '../../parks/prims.js';
import { addDry } from '../../../../shared/dry.js';

export function buildFront(Z) {
  const { S, env, B } = Z;
  const G = S.G, cx = S.cx, zN = S.zN, curbS = S.curbS;
  const gg = (x, z) => env.geo(x, z, 'ground'), gm = (x, z) => env.geo(x, z, 'marks'), gw = (x, z) => env.geo(x, z, 'walls');
  const yW = G + 0.30, yB = G + 0.33, yM = G + 0.36;
  const T0 = 1692, T1 = 2108;
  const bayD = S.west.z1 - S.west.z0;                         // עומק מפרץ (7)
  const zWalk = S.west.z1;                                    // תחילת אזור ההולכים (3357.5)
  const stone = C.stone, pav = C.pavers;

  // ---------- ריצוף ----------
  slab(gg(cx, zN - 10), T0, curbS, T1, zN, yW, pav, PAV, G, C.curb, [0, 1, 0, 1]);
  // הכיכר (אבן חמה) — מעט מעל
  const P0 = S.plaza;
  slab(gg(cx, zN - 10), P0.x0, P0.z0, P0.x1, zN, yB, stone, PAV, yW, C.curb, [0, 1, 0, 1]);
  // טבעת כהה סביב המזרמה + פס הציר + פסי רוחב
  const F = S.fountain;
  annulus(gm(F.x, F.z), F.x, F.z, F.r + 1.1, F.r + 2.7, yM, C.paversD, PAV, 40);
  stripe(gm(cx, zN - 8), cx, P0.z0, cx, zN - 0.5, 3.2, yM, C.paversD);
  for (let z = P0.z0 + 8; z < zN - 2; z += 7) stripe(gm(cx, z), P0.x0 + 1, z, P0.x1 - 1, z, 0.35, yM, C.paversD);
  for (const sd of [-1, 1]) stripe(gm(cx, zN - 8), cx + sd * 12, P0.z0 + 1, cx + sd * 12, zN - 1, 0.35, yM, C.paversD);

  // ---------- המזרקה והפסל ----------
  const fy = yB;
  gw(F.x, F.z).cyl(F.x, fy, F.z, F.r, F.r, 0.72, 36, col('#d9d2c2'), PL, { noTop: true });
  annulus(gw(F.x, F.z), F.x, F.z, F.r - 0.65, F.r, fy + 0.72, col('#e9e3d4'), PL, 36);
  tube(gw(F.x, F.z), F.x, F.z, F.r - 0.65, fy + 0.4, fy + 0.72, col('#bdb6a6'), PL, 36, true);
  disc(gw(F.x, F.z), F.x, F.z, F.r - 0.64, fy + 0.4, C.water, [K.GLASS, 3, 4.2, 0], 36);
  // עמוד מרכזי ושלושה סנפירי נירוסטה
  const gF = gw(F.x, F.z);
  gF.cyl(F.x, fy + 0.4, F.z, 0.95, 0.7, 1.5, 14, col('#d9d2c2'), PL);
  gF.cyl(F.x, fy + 1.9, F.z, 0.45, 0.3, 2.2, 10, C.steel, MET);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    const P = (r, y, da = 0) => [F.x + Math.cos(a + da) * r, y, F.z + Math.sin(a + da) * r];
    const base0 = P(0.5, fy + 1.9), base1 = P(1.9, fy + 2.6, 0.55), top = P(0.35, fy + 6.6, 0.25), mid = P(1.3, fy + 4.4, 0.45);
    gF.quadAuto(base0, base1, mid, top, C.steel, MET);
    gF.quadAuto(top, mid, base1, base0, C.steel, MET);
  }
  // סילוני מים (חרוטים לבנים) סביב + אורות מתחת למים (נדלקים בלילה)
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2, r = 2.9;
    gF.cyl(F.x + Math.cos(a) * r, fy + 0.4, F.z + Math.sin(a) * r, 0.1, 0.02, 1.7, 5, col('#eaf6fb'), PL);
    const lx = F.x + Math.cos(a + 0.31) * 3.7, lz = F.z + Math.sin(a + 0.31) * 3.7;
    gF.box(lx, fy + 0.44, lz, 0.28, 0.28, 0.14, 0, col('#46d4ff'), LAMPK);
    Z.halos.push([lx, fy + 0.7, lz, 0x46d4ff, 1.4]);
  }
  Z.colliders.push({ minX: F.x - F.r, maxX: F.x + F.r, minZ: F.z - F.r, maxZ: F.z + F.r, h: 1.1, id: 'ls-fountain', y0: G, y1: G + 1.1 });

  // ---------- ערוגות ----------
  const beds = [[cx - 56, cx - 34], [cx + 34, cx + 56]];
  for (const [bx0, bx1] of beds) {
    const bz0 = curbS + 5, bz1 = zN - 8;
    slab(gg((bx0 + bx1) / 2, (bz0 + bz1) / 2), bx0, bz0, bx1, bz1, yB + 0.32, C.grass, GRS, yB, col('#c9c2b2'));
    // שטיחי פרחים בפסים (כמו בכיכרות): משטח צבע נמוך עם דופן ירוקה, ועליו פרחים קטנים כמעט שטוחים. מעט משולשים, ונקרא גם מרחוק
    const palette = [['#c9a93e', '#f3d465'], ['#d9d5c6', '#fbf8ee']]; // שני צבעים מתחלפים
    const rows = Math.floor((bz1 - bz0 - 0.6) / 1.7), w0 = (bz1 - bz0 - 0.6) / rows;
    for (let k = 0, n = 0; k < rows; k++) {
      const z0 = bz0 + 0.5 + k * w0, z1 = z0 + w0 - 0.4, yF = yB + 0.46, [c0, c1] = palette[k % 2].map((c) => col(c));
      gm(bx0, z0).box((bx0 + bx1) / 2, yB + 0.3, (z0 + z1) / 2, bx1 - bx0 - 1, z1 - z0, yF - yB - 0.3, 0, col('#4a7f36'), GRS, { topCol: c0, bottom: false });
      for (let x = bx0 + 0.7; x < bx1 - 0.6; x += 0.62) for (let q = 0; q < 2; q++) {
        n++;
        const a = ((n * 37) % 23) / 23, b = ((n * 53) % 19) / 19;
        flower(gm(x, z0), x + (b - 0.5) * 0.4, yF + 0.03 + 0.03 * a, z0 + (z1 - z0) * (0.12 + 0.5 * q + 0.3 * a), 0.07 + 0.04 * b, a * 6.283, 0.06 + 0.1 * b, c1);
      }
    }
    // שני ספסלים בין הערוגה לציר, פונים אליו
    const west = bx0 < cx, bxc = west ? bx1 + 2.2 : bx0 - 2.2, ang = west ? -Math.PI / 2 : Math.PI / 2;
    bench(gw(bxc, F.z), bxc, yB, F.z - 3.5, 2.0, ang);
    bench(gw(bxc, F.z), bxc, yB, F.z + 4.5, 2.0, ang);
  }
  // ספסלים סביב המזרקה (פונים אליה)
  for (const k of [2, 6]) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8, r = F.r + 3.2; // (r7-roads) ב-3.9 הספסל הצפוני בלט אל הכביש
    const bx = F.x + Math.cos(a) * r, bz = F.z + Math.sin(a) * r, fx = F.x - bx, fz = F.z - bz;
    bench(gw(bx, bz), bx, yB, bz, 1.9, Math.atan2(-fx, fz));
  }
  // ---------- הגגון של הכניסה ----------
  const PO = S.porch, py = PO.y;
  const gP = gw(cx, PO.z0 + 6);
  addDry('air-porch', [[PO.x0, PO.z0], [PO.x1, PO.z0], [PO.x1, PO.z1 + 0.9], [PO.x0, PO.z1 + 0.9]], G - 1, py + 0.2);
  const roofC = col('#E9ECEE'), steelC = C.steel, deep = col('#0d2f37');
  // לוח הגג (מעט משופע החוצה: עבה בקצה האחורי)
  block(gP, PO.x0, PO.z0, PO.x1, PO.z1 + 0.9, py, 0.5, roofC, [K.METAL, 2, 3, 0], { topCol: roofC, topPar: [K.METAL, 1, 3, 0], bottom: true });
  // סרט קדמי: כהה עם פס זהב
  block(gP, PO.x0, PO.z0 - 0.3, PO.x1, PO.z0 + 0.2, py - 0.5, 1.2, deep, PL);
  block(gP, PO.x0, PO.z0 - 0.32, PO.x1, PO.z0 - 0.28, py - 0.1, 0.12, col('#d4b376'), PL);
  // רצועות תאורה מתחת לגג (זוהרות) + עמודים
  const nCol = 1;
  for (let i = 0; i <= nCol; i++) {
    const x = PO.x0 + (i * (PO.x1 - PO.x0)) / nCol;
    gP.cyl(x, G + 0.3, PO.z0 + 0.8, 0.36, 0.24, py - 0.3, 12, col('#F1F1EE'), MET, { noTop: true });
    gP.cyl(x, G + 0.3, PO.z0 + 0.8, 0.5, 0.5, 0.25, 12, steelC, MET);
  }
  for (const zz of [PO.z0 + 3, PO.z0 + 8]) gP.box(cx, py - 0.07, zz, PO.x1 - PO.x0 - 6, 0.5, 0.12, 0, col('#fff3d6'), GLOW);
  for (let x = PO.x0 + 4; x < PO.x1; x += 8) for (const zz of [PO.z0 + 3, PO.z0 + 8]) Z.halos.push([x, py - 0.3, zz, 0xffe6b8, 3.2]);
  Z.colliders.push(...Array.from({ length: nCol + 1 }, (_, i) => { const x = PO.x0 + (i * (PO.x1 - PO.x0)) / nCol; return { minX: x - 0.4, maxX: x + 0.4, minZ: PO.z0 + 0.4, maxZ: PO.z0 + 1.2, h: py, id: 'ls-col' + i, y0: G, y1: G + py }; }));
  // שלטי כיוון תלויים (פונים צפונה — למגיעים; ליוצאים — אחורה, פונים דרומה). הגגון צר (28 מ'): ארבעה שלטים בכל צד
  const frontSigns = ['way-dep', 'way-arr', 'way-taxi', 'way-park'];
  const backSigns = ['way-bus-b', 'way-rail-b', 'way-taxi-b', 'way-park-b'];
  const sx = (i) => cx - 9 + i * 6;
  frontSigns.forEach((c, i) => {
    const x = sx(i), hang = G + 6.6, zz = PO.z0 - 0.55;
    B.panel(x, hang, zz, 5.6, 1.4, 0, -1, c, 0.2);
    for (const dx of [-2.2, 2.2]) B.box(x + dx, (hang + py - 0.4) / 2 + 0.4, zz + 0.4, 0.06, py - hang - 0.1, 0.06, 0, 'metal');
  });
  backSigns.forEach((c, i) => {
    const x = sx(i), hang = G + 6.6, zz = PO.z1 + 0.5;
    B.panel(x, hang, zz, 5.6, 1.4, 0, 1, c, 0.2);
    for (const dx of [-2.2, 2.2]) B.box(x + dx, (hang + py - 0.4) / 2 + 0.4, zz - 0.4, 0.06, py - hang - 0.1, 0.06, 0, 'metal');
  });
  // עמוד כיוון מערבי (מלון והשכרה): בין מפרץ ההורדה לכיכר; דו־צדדי — צפון למגיעים, דרום ליוצאים
  {
    const px = S.west.x1 + 4, pz = S.west.z1 + 0.8;
    gw(px, pz).cyl(px, G + 0.3, pz, 0.12, 0.15, 5.6, 8, C.steel, MET);
    for (const [cell, y] of [['hotel', 5.0], ['rent', 3.6]]) {
      B.panel(px, G + y, pz, 4.2, 1.05, 0, -1, 'way-' + cell, 0.12);
      B.panel(px, G + y, pz, 4.2, 1.05, 0, 1, 'way-' + cell + '-b', 0.12);
    }
    Z.halos.push([px, G + 5.9, pz - 0.5, 0xffffff, 1.6]);
  }
  // "ברוכים הבאים" על הגג — ברוחב הכניסה
  B.panel(cx, py + 1.9, PO.z0 + 1.5, 11, 2.75, 0, -1, 'welcome', 0.3);
  for (const dx of [-4.5, 4.5]) B.box(cx + dx, py + 1.0, PO.z0 + 1.6, 0.3, 1.8, 0.3, 0, 'metal');
  Z.halos.push([cx, py + 0.3, PO.z0 + 0.4, 0xfff3d6, 5], [cx - 4, py + 0.3, PO.z0 + 0.4, 0xfff3d6, 3.2], [cx + 4, py + 0.3, PO.z0 + 0.4, 0xfff3d6, 3.2]);

  // ---------- לוח הטיסות הגדול: על שני עמודים, ליד הגגון ----------
  const bx = cx + 52, bz = zN - 10.5, bw = 12.5, bh = 6.25, by = G + 3.4 + bh / 2 + 0.6;
  for (const dx of [-5, 5]) gw(bx, bz).box(bx + dx, G + 0.3, bz, 0.5, 0.5, by - G - 0.3 - bh / 2 + 0.6, 0, C.steelD, MET);
  gw(bx, bz).box(bx, by, bz, bw + 0.5, bh + 0.5, 0.6, 0, col('#15181b'), PL);
  Z.board = { x: bx, y: by, z: bz, w: bw, h: bh };
  Z.halos.push([bx - 5, by + bh / 2 + 0.8, bz - 0.8, 0xffffff, 2.2], [bx + 5, by + bh / 2 + 0.8, bz - 0.8, 0xffffff, 2.2]);
  Z.colliders.push({ minX: bx - 5.4, maxX: bx + 5.4, minZ: bz - 0.4, maxZ: bz + 0.4, h: 5, id: 'ls-board', y0: G, y1: G + 5 });

  // ---------- מפרצי ההורדה והאיסוף ----------
  const bays = [[S.west, 'bay-drop'], [S.east, 'bay-pick']];
  for (const [b, sign] of bays) {
    slab(gg((b.x0 + b.x1) / 2, b.z0 + 3), b.x0, b.z0, b.x1, b.z1, yB, C.asphalt, ASP, null);
    // שפת המדרכה (פס בהיר) וקו כניסה לאורך הכביש
    stripe(gm(b.x0, b.z1), b.x0, b.z1, b.x1, b.z1, 0.34, yM, C.curb);
    for (let x = b.x0 + 3; x < b.x1 - 3; x += 9) stripe(gm(x, b.z0), x, b.z0 + 0.9, x + 5, b.z0 + 0.9, 0.16, yM, C.white);
    // חצים אחרי השער: שני חצים לבנים מרוכזים (בלי טקסט על הקרקע)
    for (const x of [b.x0 + 12, (b.x0 + b.x1) / 2, b.x1 - 12]) {
      const zc = b.z0 + 3.7;
      stripe(gm(x, zc), x - 2.2, zc, x + 1.4, zc, 0.35, yM, C.white);
      gm(x, zc).tri([x + 2.8, yM, zc], [x + 1.0, yM, zc - 0.9], [x + 1.0, yM, zc + 0.9], [0, 1, 0], C.white, [0, 0], [0, 0], [0, 0], MARK);
    }
    // שלטים תלויים: עמוד מהמדרכה עם זרוע מעל הנתיב; הנהגים מגיעים ממערב ← הלוח פונה מערבה
    const xs = [b.x0 + 14, (b.x0 + b.x1) / 2, b.x1 - 14];
    for (const x of xs) {
      const zp = zWalk + 0.5, ya = G + 5.2;
      gw(x, zp).cyl(x, G + 0.3, zp, 0.13, 0.16, ya - G, 8, C.steel, MET);
      gw(x, zp).beam(x, ya, zp, x, ya, b.z0 + 2.4, 0.16, C.steel, MET);
      B.panel(x, ya - 0.95, b.z0 + 2.6, 3.8, 1.5, -1, 0, sign, 0.14);
      Z.halos.push([x - 1.2, ya - 0.1, zp - 0.4, 0xffffff, 1.4]);
    }
    // בולארדים בקו הגבול (כל 4.5 מ'), חוץ משני מעברי חצייה
    for (let x = b.x0 + 2; x < b.x1; x += 4.5) bollard(gw(x, zWalk), x, yW, zWalk + 0.55, 0.78);
  }
  // סימון "אזור הכניסה לרכב" בין המפרץ לכיכר: מעברי חצייה פנימיים (על מפרצי ההורדה, בקו הכיכר)
  for (const x0 of [S.west.x1 - 6, S.east.x0 + 2]) for (let k = 0; k < 6; k++) stripe(gm(x0 + k, zWalk - 3), x0 + k * 1.0 + 0.5, S.west.z0 + 0.4, x0 + k * 1.0 + 0.5, S.west.z1 - 0.1, 0.5, yM, C.white);

  // ---------- תחנת המוניות ----------
  const TX = S.taxi, sh = TX.shelter;
  {
    // נתיב המוניות: חצים צהובים לאורך הנתיב (תור פונה מזרחה)
    for (let x = TX.x0 + 8; x < TX.x1 - 52; x += 13) {
      stripe(gm(x, TX.laneZ), x, TX.laneZ, x + 3.2, TX.laneZ, 0.3, yM, col('#F5B700'));
      gm(x, TX.laneZ).tri([x + 4.6, yM, TX.laneZ], [x + 3.0, yM, TX.laneZ - 0.8], [x + 3.0, yM, TX.laneZ + 0.8], [0, 1, 0], col('#F5B700'), [0, 0], [0, 0], [0, 0], MARK);
    }
    // קו עצירה לפני ראש התור, ותיבה צהובה לפני הסדרן
    stripe(gm(TX.x1, TX.laneZ), TX.x1 - 1.2, curbS + 0.6, TX.x1 - 1.2, S.east.z1 - 0.3, 0.3, yM, col('#F5B700'));
    // הסככה: גג שטוח על עמודים, קיר זכוכית אחורי, שלושה ספסלים, שלט "מוניות" על הסרט הקדמי, פס אור
    const x0 = sh.x - sh.w / 2, x1 = sh.x + sh.w / 2, z0 = sh.z - sh.d / 2, z1 = sh.z + sh.d / 2, hy = 3.6;
    const gS = gw(sh.x, sh.z);
    block(gS, x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.5, G + hy, 0.3, col('#2b2e33'), MET, { topCol: col('#d8dde1'), topPar: MET });
    block(gS, x0 - 0.3, z0 - 0.3, x1 + 0.3, z0 - 0.1, G + hy - 0.5, 0.5, col('#F5B700'), PL);
    for (let x = x0 + 1; x <= x1 + 0.1; x += (x1 - x0 - 2) / 4) gS.cyl(x, G + 0.3, z0 + 0.4, 0.09, 0.09, hy - 0.2, 8, C.steel, MET);
    block(gS, x0 + 0.5, z1 - 0.12, x1 - 0.5, z1 - 0.06, G + 0.8, 2.6, col('#9fc3d6'), GLS);
    for (let i = 0; i < 3; i++) bench(gS, x0 + 4 + i * 8, yW, z1 - 0.9, 2.2, 0);
    gS.box(sh.x, G + hy - 0.05, z0 + 1.6, sh.w - 3, 0.5, 0.14, 0, col('#fff6dd'), GLOW);
    B.panel(sh.x, G + hy - 0.15, z0 - 0.45, 6.4, 1.2, 0, -1, 'taxi-big', 0.12);
    // עמוד שלט "מוניות" גבוה לפני הסככה (נראה מהכביש)
    const px = sh.x - sh.w / 2 - 3.5, pz = curbS + bayD + 0.6;
    gw(px, pz).cyl(px, G + 0.3, pz, 0.14, 0.17, 5.6, 8, C.steel, MET);
    B.panel(px, G + 6.2, pz, 3.6, 1.35, 0, -1, 'taxi-pole', 0.18, true);
    // הסדרן: ביתן קטן + סדרן בווסט כתום; שלושה נוסעים בסככה
    const bo = TX.booth;
    block(gw(bo.x, bo.z), bo.x - 1.2, bo.z - 1.2, bo.x + 1.2, bo.z + 1.2, G + 0.3, 2.5, col('#f1e7c8'), PL);
    block(gw(bo.x, bo.z), bo.x - 1.5, bo.z - 1.5, bo.x + 1.5, bo.z + 1.5, G + 2.8, 0.22, col('#2b2e33'), MET);
    block(gw(bo.x, bo.z), bo.x - 1.22, bo.z - 1.22, bo.x - 0.1, bo.z - 1.18, G + 1.2, 1.0, col('#9fc3d6'), GLS);
    Z.halos.push([bo.x, G + 2.6, bo.z - 1.0, 0xffe6b8, 2.2]);
    man(gw(bo.x, bo.z), bo.x - 2.6, G + 0.3, bo.z - 0.6, Math.PI, '#ff8a1f', '#26303a', '#26303a');                  // הסדרן
    man(gS, sh.x - 7, G + 0.3, sh.z + 0.9, Math.PI, '#4a6a8a', '#2b2e33', null, 1.78, '#b98262', true);
    man(gS, sh.x - 3.5, G + 0.3, sh.z + 0.2, Math.PI, '#d8d2c0', '#3a3f48', '#1f2a3a', 1.74, '#c99673', true);
    man(gS, sh.x + 5.5, G + 0.3, sh.z - 0.4, Math.PI, '#7a8a5a', '#2b2e33', null, 1.70, '#d2a487', true);
    Z.halos.push([sh.x - 6, G + hy - 0.4, z0 + 1.6, 0xfff3d6, 2.4], [sh.x + 6, G + hy - 0.4, z0 + 1.6, 0xfff3d6, 2.4], [bo.x, G + 3.0, bo.z, 0xffe6b8, 1.4]);
    Z.colliders.push({ minX: bo.x - 1.2, maxX: bo.x + 1.2, minZ: bo.z - 1.2, maxZ: bo.z + 1.2, h: 3, id: 'ls-booth', y0: G, y1: G + 3 });
  }

  // אנשים בכיכר ובגגון: נוסעים עם מזוודות, עומדים או בדרכם אל הדלת (גברים בלבד)
  for (const [x, z, ang, sh, tr, hat, bag] of [[cx + 7, zN - 5.5, 0, '#3a6a8a', '#2b2e33', null, true], [cx - 6, zN - 8, 0.3, '#d8d2c0', '#3a3f48', '#2b2e33', true], [cx + 12, curbS + 5.5, -0.5, '#8a5a34', '#2b2e33', null, false], [cx - 17, curbS + 9.5, Math.PI / 2, '#4a5a7a', '#2b2e33', '#1f2a3a', true], [cx + 3.2, zN - 2.6, Math.PI, '#7a8a5a', '#26303a', null, true]]) man(gw(x, z), x, yB, z, ang, sh, tr, hat, 1.74 + ((x * 7) % 5) * 0.02, '#c99673', bag);

  // שלטי הגג של המוניות (אור לילה) — הילה לכל מונית בתור
  for (const q of TX.queue) Z.halos.push([q.x, G + 2.2, q.z, 0xfff1b0, 1.3]);

  // ---------- מעברי חצייה בדרך הטרמינל (מול הכיכר) ----------
  for (const xc of [cx - 34, cx + 34]) {
    for (let k = 0; k < 9; k++) stripe(gm(xc + k, S.road.z), xc - 4 + k * 1.0, S.road.z - S.road.hw + 0.2, xc - 4 + k * 1.0, S.road.z + S.road.hw - 0.2, 0.55, G + 0.125, C.white); // ס"מ מעל קו הנתיב (0.115), לא יותר: גבוה מזה הנעליים שקועות בצבע
  }
  // שלט הולכים אל התחנות (בצד הכיכר של מעבר החצייה): "אוטובוסים / רכבת" פונה דרומה ליוצאים — כבר בגגון; כאן עמוד שפה עם פנס
  return {};
}

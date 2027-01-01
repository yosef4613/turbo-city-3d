// הצד של העיר — חניון הטרמינל (מזרח, ~160 מקומות), מתחם השכרת הרכב (מערב) והדרך אל המלון וההשכרה.
// החניון: משטח אספלט עם קווי חנייה (כל מקום), שבילי נסיעה, מצללות סולאריות, מחסום כניסה עם כרטיס (גגון, אי, מכונת כרטיסים, זרוע),
// שלט "פנוי/מלא" חי ותעריפים. ההשכרה: מגרש עם שורות רכבים מוכנים, קיוסק עם גג בולט, עמוד שלטי החברות (המותג המקורי rental + שתי חברות מצוירות).
// הרכבים עצמם — cars.js (מוזמנים); הפנסים והעצים — נתוני עולם (tools/worldgen/landside.mjs).
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { stripe } from '../util.js';
import { C, PL, MET, GLOW, GLS, ASP, CON, GRS, PAV, slab, block, man, candyBeam } from './prims.js';

// רצועה משופעת (רמפה) בין שתי גבהים: מלבן x0..x1 × z0..z1, y עולה מ-ya (בקצה a) ל-yb (בקצה b) לאורך x
function rampX(g, x0, x1, z0, z1, ya, yb, colr, par) {
  g.quadAuto([x0, ya, z0], [x0, ya, z1], [x1, yb, z1], [x1, yb, z0], colr, par);
}
function rampZ(g, x0, x1, z0, z1, ya, yb, colr, par) {   // y עולה מ-z0 (ya) ל-z1 (yb)
  g.quadAuto([x0, ya, z0], [x1, ya, z0], [x1, yb, z1], [x0, yb, z1], colr, par);
}
const hMaxOf = (env, x0, x1, z0, z1) => { let m = -1e9; for (let x = x0; x <= x1; x += 4) for (let z = z0; z <= z1; z += 4) m = Math.max(m, env.H(x, z)); return m; };

export function buildParking(Z) {
  const { S, env, B } = Z;
  const G = S.G, rz = S.road.z;
  const gg = (x, z) => env.geo(x, z, 'ground'), gm = (x, z) => env.geo(x, z, 'marks'), gw = (x, z) => env.geo(x, z, 'walls');
  const white = C.white, asp = C.asphalt;

  // ================= החניון הארוך =================
  const E = S.eastLot;
  const yT = hMaxOf(env, E.x0, E.x1, E.z0, E.z1) + 0.07, yL = yT + 0.032;
  E.yTop = yT;
  slab(gg(E.x0, E.z0), E.x0, E.z0, E.x1, E.z1, yT, asp, ASP, G, C.curb);
  // רמפת הכניסה: מקצה הכביש (x=כביש.x1) עד המגרש; רוחב הכביש
  const rx1 = S.road.x1, hw = S.road.hw;
  rampX(gg(rx1, rz), rx1 - 1, E.x0, rz - hw, rz + hw, G + 0.115, yT, asp, ASP);
  // קווי חנייה: מפרידים בין מקומות (שורות לפי row+צד)
  const rows = new Map();
  for (const s of E.stalls) { const k = s.row + ':' + (s.z < rz ? 'n' : 's'); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(s); }
  for (const list of rows.values()) {
    list.sort((a, b) => a.z - b.z);
    const dir = Math.sin(list[0].h) > 0 ? 1 : -1;       // כיוון הרכב (מזרחה/מערבה): הקצה הקדמי של המקום
    for (let i = 0; i <= list.length; i++) {
      const z = i < list.length ? list[i].z - 1.3 : list[list.length - 1].z + 1.3, xc = (i < list.length ? list[i] : list[list.length - 1]).x;
      stripe(gm(xc, z), xc - dir * 2.6, z, xc + dir * 2.6, z, 0.1, yL, white);
    }
  }
  // חצים בשבילי הנסיעה + קו אמצע מקווקו בכניסה
  for (const a of E.aisles) {
    for (let z = E.z0 + 8; z < E.z1 - 6; z += 22) {
      if (Math.abs(z - rz) < 9) continue;
      const dir = z < rz ? -1 : 1;
      stripe(gm(a.x, z), a.x, z - 2, a.x, z + 2, 0.25, yL, white);
      gm(a.x, z).tri([a.x, yL, z + 3.4 * dir], [a.x - 0.8, yL, z + 2 * dir], [a.x + 0.8, yL, z + 2 * dir], [0, 1, 0], white, [0, 0], [0, 0], [0, 0], [K.MARK, 0, 3, 0]);
    }
  }
  for (let x = rx1; x < E.x0 + E.mods.length * 17; x += 6) stripe(gm(x, rz), x, rz, x + 3, rz, 0.2, x < E.x0 ? G + 0.14 : yL, col('#F2C230'));
  // כביש רוחבי בכניסה לחניון: נתיב אספלט מאחד את האגפים
  slab(gg(E.x0, rz), E.x0 + 0.01, rz - 7.5, E.x1 - 0.01, rz + 7.5, yT + 0.008, col('#40444a'), ASP, null);
  for (let x = E.x0 + 3; x < E.x1 - 3; x += 6) stripe(gm(x, rz), x, rz, x + 3, rz, 0.2, yL + 0.01, col('#F2C230'));
  // מצללות סולאריות: מודול אחד (שורות מקורות)
  for (const pv of E.pv) {
    const gp = gw(pv.x0, pv.z0), pw = pv.x1 - pv.x0, step = 7.8, n = Math.max(1, Math.round((pv.z1 - pv.z0) / step));
    const zs = (pv.z1 - pv.z0) / n;
    const yLo = G + 3.5, yHi = G + 4.6;
    for (let i = 0; i < n; i++) {
      const za = pv.z0 + i * zs, zb = za + zs - 0.12;
      gp.quadAuto([pv.x0, yLo, za], [pv.x0, yLo, zb], [pv.x1, yHi, zb], [pv.x1, yHi, za], col('#1b2f55'), [K.METAL, 3, 3, 0]);
      gp.quadAuto([pv.x1, yHi, za], [pv.x1, yHi, zb], [pv.x0, yLo, zb], [pv.x0, yLo, za], col('#6b747c'), MET);
      // מסגרת + קורה
      gp.beam(pv.x0, yLo, za, pv.x1, yHi, za, 0.14, C.steelD, MET);
    }
    gp.beam(pv.x0, yLo, pv.z1, pv.x1, yHi, pv.z1, 0.14, C.steelD, MET);
    for (let i = 0; i <= n; i++) {
      const z = pv.z0 + i * zs;
      gp.cyl(pv.x0 + 0.3, yT, z, 0.12, 0.12, yLo - yT, 8, C.steel, MET);
      gp.cyl(pv.x1 - 0.3, yT, z, 0.12, 0.12, yHi - yT, 8, C.steel, MET);
    }
    Z.halos.push([pv.x0 + pw / 2, yLo + 0.4, pv.z0 + 6, 0xffe9c4, 2.5], [pv.x0 + pw / 2, yLo + 0.4, (pv.z0 + pv.z1) / 2, 0xffe9c4, 2.5], [pv.x0 + pw / 2, yLo + 0.4, pv.z1 - 6, 0xffe9c4, 2.5]);
  }
  // המחסום: אי באמצע, גגון על פני שני הנתיבים, זרועות, מכונות, שלטים
  {
    const bx = E.entry.boothX, g = gw(bx, rz), yI = G + 0.115 + (yT - G - 0.115) * ((bx - rx1) / (E.x0 - rx1));
    block(g, bx - 4.5, rz - 0.9, bx + 4.5, rz + 0.9, yI, 0.16, C.curb, PL);
    // מכונת כרטיסים (צד הנכנסים, דרומה), עמדת תשלום (צד היוצאים, צפונה)
    block(g, bx - 0.4, rz + 0.1, bx + 0.4, rz + 0.62, yI + 0.16, 1.35, col('#f2f0ea'), PL);
    block(g, bx - 0.3, rz + 0.62, bx + 0.3, rz + 0.66, yI + 0.9, 0.35, col('#2a7de1'), GLOW);
    block(g, bx - 0.4, rz - 0.62, bx + 0.4, rz - 0.1, yI + 0.16, 1.35, col('#f2f0ea'), PL);
    block(g, bx - 0.3, rz - 0.66, bx + 0.3, rz - 0.62, yI + 0.9, 0.35, col('#2a7de1'), GLOW);
    // זרועות המחסום — מצוירות ומונפשות ב-barrier.js (נפתחות כשרכב השחקן מתקרב)
    Z.barriers = [{ x: bx + 1.6, y: yI + 1.15, z: rz + 0.65, dir: 1 }, { x: bx + 1.6, y: yI + 1.15, z: rz - 0.65, dir: -1 }];
    block(g, bx + 1.4, rz + 0.12, bx + 1.8, rz + 0.62, yI + 0.16, 1.1, col('#d6342b'), PL);
    block(g, bx + 1.4, rz - 0.62, bx + 1.8, rz - 0.12, yI + 0.16, 1.1, col('#d6342b'), PL);
    // גגון
    const gc = gw(bx, rz), ry = G + 4.9;
    block(gc, bx - 4.5, rz - 6.8, bx + 4.5, rz + 6.8, ry, 0.45, col('#e9ecee'), [K.METAL, 2, 3, 0], { topCol: col('#e9ecee'), topPar: MET, bottom: true });
    block(gc, bx - 4.5, rz - 6.8, bx - 4.3, rz + 6.8, ry - 0.5, 0.95, col('#0d2f37'), PL);
    for (const z of [rz - 6.5, rz + 6.5]) gc.cyl(bx - 3.8, yI, z, 0.3, 0.24, ry - yI, 10, col('#F1F1EE'), MET);
    for (const x of [bx - 0.3]) gc.cyl(x, yI, rz, 0.16, 0.16, ry - yI, 10, C.steel, MET);
    gc.box(bx, ry - 0.05, rz, 7, 0.35, 0.1, 0, col('#fff6dd'), GLOW);
    for (const z of [rz - 3, rz + 3]) Z.halos.push([bx - 1, ry - 0.35, z, 0xfff3d6, 3]);
    // שלטים: "חניון הטרמינל" על הגגון (פונה מערבה), תעריפים על האי, "פנוי/מלא" על עמוד לפני הכניסה
    B.panel(bx - 4.6, ry + 1.5, rz, 6.6, 2.2, -1, 0, 'lot-gate', 0.25);
    for (const dz of [-2.6, 2.6]) B.box(bx - 4.5, ry + 0.4, rz + dz, 0.25, 0.8, 0.25, 0, 'metal');
    B.panel(bx - 0.9, yI + 1.9, rz - 0.0, 1.9, 0.95, -1, 0, 'lot-rates', 0.1);
    gc.cyl(bx - 0.9, yI + 0.16, rz, 0.06, 0.06, 1.5, 8, C.steel, MET);
    const lx = rx1 - 8, lz = rz + hw + 2.6, lg = gw(lx, lz);
    lg.cyl(lx, G + 0.3, lz, 0.11, 0.14, 4.2, 8, C.steel, MET);
    B.panel(lx, G + 4.5, lz, 3.6, 1.35, -1, 0, 'lot-led', 0.2);
    Z.ledPanel = { x: lx, y: G + 4.5, z: lz };
    Z.halos.push([lx - 0.5, G + 5.4, lz - 0.2, 0x7affa0, 2]);
    Z.colliders.push({ minX: bx - 0.7, maxX: bx + 2, minZ: rz - 0.9, maxZ: rz + 0.9, h: 1.5, id: 'ls-lot-island', y0: G, y1: G + 1.5 });
  }
  // גדר חיה נמוכה בצד הדרומי (בין החניון לאזור המסלול) ובצד המזרחי
  const hedge = (x0, z0, x1, z1) => block(gw(x0, z0), x0, z0, x1, z1, yT, 0.9, col('#3f6b34'), PL);
  hedge(E.x1 - 0.8, E.z0, E.x1, rz - 5.4); hedge(E.x1 - 0.8, rz + 5.4, E.x1, E.z1); // הפתח באמצע: הדרך ל"טורבו אוויר" (aircenter.js)
  hedge(E.x0 + 1, E.z1 - 0.8, E.x1, E.z1);

  // ================= השכרת רכב =================
  const R = S.rentLot;
  const yR = hMaxOf(env, R.x0, R.x1, R.z0, R.z1) + 0.07, yRL = yR + 0.032;
  R.yTop = yR;
  slab(gg(R.x0, R.z0), R.x0, R.z0, R.x1, R.z1, yR, col('#4b4e51'), ASP, G, C.curb, [1, 1, 0, 1]);
  const dr = S.drive;
  // הדרך אל ההשכרה והמלון היא עכשיו כביש אמיתי (דרך המטענים, shared/airfield_ext.js) — כאן רק הרמפה מהמגרש, על המדרכה, אל שפת הכביש
  const yD = G + 0.12;
  if (!dr.road) slab(gg(dr.x0, dr.z), dr.x0, dr.z - dr.w / 2, S.road.x0 + 2, dr.z + dr.w / 2, yD, asp, ASP, null);
  if (!dr.road) for (let x = dr.x0 + 2; x < S.road.x0; x += 7) stripe(gm(x, dr.z), x, dr.z, x + 3.5, dr.z, 0.18, yD + 0.03, col('#F2C230'));
  // חיבור המגרש לדרך (רמפה קצרה בצד הדרומי)
  rampZ(gg(R.x0, R.z1), R.x0, R.x1, R.z1, dr.z - (dr.road ? 5.4 : dr.w / 2), yR, yD, col('#4b4e51'), ASP);
  // קווי חנייה בהשכרה
  const rrows = new Map();
  for (const s of R.stalls) { if (!rrows.has(s.row)) rrows.set(s.row, []); rrows.get(s.row).push(s); }
  for (const list of rrows.values()) {
    list.sort((a, b) => a.x - b.x);
    const dir = Math.cos(list[0].h) < 0 ? 1 : -1;   // h=π (דרום): הקצה הקדמי בדרום (+z) ; h=0: צפון (‎-z)
    for (let i = 0; i <= list.length; i++) {
      const x = i < list.length ? list[i].x - 1.4 : list[list.length - 1].x + 1.4, zc = (i < list.length ? list[i] : list[list.length - 1]).z;
      stripe(gm(x, zc), x, zc - dir * 2.5, x, zc + dir * 2.5, 0.1, yRL, col('#ffd25a'));
    }
  }
  // קיוסק: חזית זכוכית פונה דרומה, גג בולט, שלטים
  {
    const k = R.kiosk, x0 = k.x - k.w / 2, x1 = k.x + k.w / 2, z0 = k.z - k.d / 2, z1 = k.z + k.d / 2, g = gw(k.x, k.z);
    block(g, x0, z0, x1, z1, yR, k.h, col('#efe6d6'), PL);
    block(g, x0 + 0.6, z1, x1 - 0.6, z1 + 0.06, yR + 0.5, 2.5, col('#9fc3d6'), GLS);
    block(g, x0 + 0.6, z1 + 0.06, x1 - 0.6, z1 + 0.5, yR, 1.0, col('#7a1f12'), PL);       // דלפק חיצוני
    // גג בולט (לכיוון הלקוחות — דרום) על עמודים
    block(g, x0 - 0.6, z0 - 0.4, x1 + 0.6, z1 + 3.6, yR + k.h, 0.3, col('#7a1f12'), [K.METAL, 1, 3, 0], { topCol: col('#e9e3d6'), topPar: MET });
    for (const x of [x0 + 0.4, k.x, x1 - 0.4]) g.cyl(x, yR, z1 + 3.2, 0.1, 0.1, k.h, 8, C.steel, MET);
    g.box(k.x, yR + k.h - 0.04, z1 + 1.8, k.w - 1.5, 0.4, 0.1, 0, col('#fff6dd'), GLOW);
    // שלטי הקיוסק: על הגג, פונים דרומה ומזרחה
    B.panel(k.x, yR + k.h + 1.8, z1 + 1.2, 9, 2.62, 0, 1, 'rent-main', 0.3);
    B.panel(x1 - 0.5, yR + k.h + 1.6, k.z, 6.4, 1.6, 1, 0, 'rent-a', 0.3);
    for (const dx of [-3.6, 3.6]) B.box(k.x + dx, yR + k.h + 0.8, z1 + 1.2, 0.25, 1.4, 0.25, 0, 'metal');
    B.box(x1 - 0.5, yR + k.h + 0.8, k.z, 0.3, 1.4, 0.3, 0, 'metal');
    Z.halos.push([k.x - 3, yR + k.h - 0.3, z1 + 1.8, 0xfff3d6, 2.6], [k.x + 3, yR + k.h - 0.3, z1 + 1.8, 0xfff3d6, 2.6], [k.x, yR + k.h + 3.3, z1 + 1.3, 0xffd9c0, 2.6]);
    Z.colliders.push({ minX: x0 - 0.4, maxX: x1 + 0.4, minZ: z0 - 0.4, maxZ: z1 + 0.6, h: 4, id: 'ls-rent-kiosk', y0: G, y1: G + 4 });
    man(g, k.x - 2, yR, z1 + 2.6, 0, '#e8e8e4', '#2b2e33', '#7a1f12', 1.76, '#c99673');                    // עובד ההשכרה (מדים לבנים)
    man(g, k.x + 3.2, yR, z1 + 3.0, Math.PI / 2, '#4a6a8a', '#2b2e33', null, 1.74, '#d2a487', true);
  }
  // עמוד שלטי החברות בכניסה (פונה מזרחה ודרומה)
  {
    const p = R.pylon, g = gw(p.x, p.z);
    g.box(p.x, G + 0.12, p.z, 0.6, 0.6, 8.6, 0, col('#3a3f45'), MET);
    const items = [['rent-main', 3.6, 1.05, 7.7], ['rent-a', 3.6, 0.9, 6.55], ['rent-b', 3.6, 0.9, 5.55]];
    for (const [cell, w, h, y] of items) { B.panel(p.x + 0.05, G + y, p.z, w, h, 1, 0, cell, 0.18); B.panel(p.x, G + y, p.z + 0.05, w, h, 0, 1, cell, 0.18); }
    Z.halos.push([p.x + 0.8, G + 8.7, p.z, 0xfff0d0, 2.4]);
    Z.colliders.push({ minX: p.x - 0.4, maxX: p.x + 0.4, minZ: p.z - 0.4, maxZ: p.z + 0.4, h: 8, id: 'ls-rent-pylon', y0: G, y1: G + 8 });
  }
  // דגלוני הנהגים: שורת תורנים עם דגלים בחזית המגרש (צד הדרך)
  for (let x = R.x0 + 8; x < R.x1 - 10; x += 8) {
    const z = R.z1 - 0.8, g = gw(x, z), fc = [col('#c8312b'), col('#1f4f8a'), col('#f2c230')][Math.round(x / 8) % 3];
    g.cyl(x, yR, z, 0.05, 0.05, 6, 6, C.steel, MET);
    g.quadAuto([x, yR + 5.9, z], [x + 1.5, yR + 5.7, z], [x + 1.5, yR + 4.8, z], [x, yR + 5.0, z], fc, PL);
    g.quadAuto([x, yR + 5.0, z], [x + 1.5, yR + 4.8, z], [x + 1.5, yR + 5.7, z], [x, yR + 5.9, z], fc, PL);
  }
  return {};
}

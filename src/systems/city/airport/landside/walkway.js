// הצד של העיר — גשר הולכי הרגל AIR-1 (S16-AIR1 במשחק הישן): גשר סגור וזכוכית מעל דרך הטרמינל, בין שני מגדלי מדרגות — צפוני ליד תחנות האוטובוס
// (בין המחסן לשפת הכביש) ודרומי בכיכר הכניסה, במזרח הגגון. גובה התחתית 5.2 מ' (אוטובוס עובר מתחת), תאורת לילה, שלט.
// (המעבר המקורה מתחנת הרכבת אל הטרמינל — בנייה של מכונה 34, בצד המערבי, מרכז x=1885: הרצועה x 1880–1887.5 נשמרת פנויה מעל 4.5 מ׳.)
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { C, PL, MET, GLOW, slab, block } from './prims.js';
import { PAV } from './prims.js';

export function buildWalkways(Z) {
  const { S, env, B } = Z;
  const G = S.G, cx = S.cx;
  const gw = (x, z) => env.geo(x, z, 'walls'), gg = (x, z) => env.geo(x, z, 'ground');
  const bx = cx + 28, rz = S.road.z, hw = S.road.hw;
  const zN0 = rz - hw - 7.3, zN1 = rz - hw - 1.7;        // המגדל הצפוני (3332.2–3337.8)
  const zS0 = rz + hw + 1.5, zS1 = rz + hw + 6.9;        // המגדל הדרומי (3352–3357.4)
  const wT = 5, hT = 8.6, yBot = G + 5.2, hDeck = 3.4, wD = 3.6;
  const steel = col('#8f9aa3'), glass = col('#7fa0b4');
  // מגדלי המדרגות
  for (const [z0, z1] of [[zN0, zN1], [zS0, zS1]]) {
    const g = gw(bx, (z0 + z1) / 2);
    g.box(bx, G + 0.3, (z0 + z1) / 2, wT, z1 - z0, hT - 0.3, 0, glass, [K.CURTAIN, 41, 4.2, 2], { bays: 2.5, topCol: col('#d9dde0'), topPar: MET });
    // שלד פלדה בפינות
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(bx + sx * wT / 2, G + 0.3, (z0 + z1) / 2 + sz * (z1 - z0) / 2, 0.15, 0.15, hT - 0.3, 6, steel, MET);
    block(g, bx - wT / 2 - 0.2, z0 - 0.2, bx + wT / 2 + 0.2, z1 + 0.2, G + hT, 0.28, col('#2b2e33'), MET, { topCol: col('#d9dde0'), topPar: MET });
    Z.colliders.push({ minX: bx - wT / 2 - 0.3, maxX: bx + wT / 2 + 0.3, minZ: z0 - 0.3, maxZ: z1 + 0.3, h: hT, id: 'ls-air1-tower-' + Math.round(z0), y0: G, y1: G + hT });
    // דלת/פתח מוארים בבסיס (הכניסה: צד הכביש/הכיכר)
    g.box(bx, G + 0.3, z0 < rz ? z1 + 0.05 : z0 - 0.05, 2.4, 0.1, 2.4, 0, col('#ffe9c0'), GLOW);
  }
  // הגשר עצמו: מארז זכוכית על שלד, מעל הכביש
  const g = gw(bx, rz);
  g.box(bx, yBot, (zN0 + zS1) / 2, wD, zS1 - zN0, hDeck, 0, glass, [K.CURTAIN, 42, 3.4, 2], { bays: 2.5, topCol: col('#d9dde0'), topPar: MET, bottom: true });
  block(g, bx - wD / 2 - 0.15, zN0, bx + wD / 2 + 0.15, zS1, yBot - 0.22, 0.4, col('#2b2e33'), MET);              // תחתית
  block(g, bx - wD / 2 - 0.15, zN0, bx + wD / 2 + 0.15, zS1, yBot + hDeck, 0.3, col('#2b2e33'), MET);              // גג
  g.box(bx, yBot + hDeck - 0.1, (zN0 + zS1) / 2, 1.2, zS1 - zN0 - 4, 0.1, 0, col('#fff6dd'), GLOW);               // פס אור
  for (let z = zN0 + 4; z < zS1; z += 7) Z.halos.push([bx, yBot + hDeck - 0.3, z, 0xfff3d6, 2.8]);
  Z.halos.push([bx, G + hT + 0.4, (zN0 + zN1) / 2, 0xffe6b8, 2.4], [bx, G + hT + 0.4, (zS0 + zS1) / 2, 0xffe6b8, 2.4]);
  // שלט AIR-1 על דופן הגשר (פונה מערבה ומזרחה)
  B.panel(bx - wD / 2 - 0.25, yBot + 1.5, rz - 2.5, 4.0, 1.0, -1, 0, 'way-ped', 0.1);
  B.panel(bx + wD / 2 + 0.25, yBot + 1.5, rz - 2.5, 4.0, 1.0, 1, 0, 'way-ped', 0.1);
  // ריצוף בבסיס המגדל הצפוני (המדרכה שבין המחסן לכביש) ומעבר חצייה ליד המגדל הדרומי כבר קיימים
  slab(gg(bx, (zN0 + zN1) / 2), bx - 4, zN0 - 0.5, bx + 4, zN1 + 2.4, G + 0.27, C.pavers, PAV, null);
  return {};
}

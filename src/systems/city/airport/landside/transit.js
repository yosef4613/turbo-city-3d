// הצד של העיר — תחנות האוטובוס של הטרמינל (קו 2, שדרות שדה התעופה): שני גגונים (הורדה בצד המערבי, איסוף בצד המזרחי) עם גג, קיר זכוכית אחורי,
// ספסלים, לוח הקו (הקו, התחנות והזמנים), לוח פרסומת של חברת תעופה, עמוד שלט "אוטובוס", פס אור, ומדרכה מרוצפת.
// מקומות התחנות — מ-layout.bus ('bus_2_term_in/out' ב-world.bus.loops[bus_2].stops, מוספים ב-tools/worldgen/landside.mjs) — האוטובוסים עוצרים בהן.
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { C, PL, MET, GLOW, GLS, PAV, slab, block, bench, man } from './prims.js';

export function buildBusStops(Z) {
  const { S, env, B } = Z;
  const G = S.G;
  const gg = (x, z) => env.geo(x, z, 'ground'), gw = (x, z) => env.geo(x, z, 'walls');
  const teal = col('#0d5f6b'), glass = col('#9fc3d6');
  for (const st of S.bus) {
    const side = st.side;                        // -1 מערב (הגג מאחור ב-‎-x), ‎+1 מזרח
    const zc = st.z + 0.9, L = 6.6, D = 2.5;
    const xr = st.x + side * 0.4;                // קו הקצה הקרוב לכביש (המדרכה)
    const xb = xr + side * D;                    // הקיר האחורי
    const x0 = Math.min(xr, xb), x1 = Math.max(xr, xb), z0 = zc - L / 2, z1 = zc + L / 2;
    const g = gw(xb, zc);
    slab(gg(xb, zc), x0 - 0.5, z0 - 0.4, x1 + 0.9, z1 + 0.4, G + 0.29, C.pavers, PAV, null);
    // גג + סרט
    block(g, x0 - 0.2, z0 - 0.3, x1 + 0.2, z1 + 0.3, G + 2.7, 0.18, col('#2b2e33'), MET, { topCol: col('#d8dde1'), topPar: MET });
    block(g, x0 - 0.2, z0 - 0.3, x1 + 0.2, z1 + 0.3, G + 2.56, 0.14, teal, PL);
    // עמודים בקצה הקרוב לכביש
    for (const z of [z0 + 0.1, zc, z1 - 0.1]) g.cyl(xr, G + 0.3, z, 0.06, 0.06, 2.4, 8, C.steel, MET);
    // קיר אחורי: זכוכית, ופרסומת על חלק ממנו (פונה אל העוברים: הצד שמאחורי הקיר)
    block(g, Math.min(xb, xb + side * 0.05), z0, Math.max(xb, xb + side * 0.05), z1, G + 0.5, 2.1, glass, GLS);
    // קירות צד
    for (const z of [z0, z1 - 0.05]) block(g, x0, z, x1, z + 0.05, G + 0.5, 2.1, glass, GLS);
    // ספסלים (פונים לכביש): שניים
    const ang = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    bench(g, xb - side * 0.6, G + 0.3, zc - 1.3, 1.8, ang);
    bench(g, xb - side * 0.6, G + 0.3, zc + 1.3, 1.8, ang);
    // תאורה
    g.box((x0 + x1) / 2, G + 2.5, zc, D - 0.4, L - 1, 0.06, 0, col('#fff6dd'), GLOW);
    Z.halos.push([(x0 + x1) / 2, G + 2.45, zc - 1.8, 0xfff3d6, 2.4], [(x0 + x1) / 2, G + 2.45, zc + 1.8, 0xfff3d6, 2.4]);
    // לוח הקו (בצד הקצר הצפוני) ולוח פרסומת (על גב הקיר, פונה אל הולכי הרגל מאחור)
    B.panel((x0 + x1) / 2, G + 1.55, z0 - 0.45, 0.9, 0.68, 0, -1, 'bus-line', 0.08);
    B.panel((x0 + x1) / 2, G + 1.55, z1 + 0.45, 0.9, 0.68, 0, 1, 'bus-line', 0.08);
    B.panel(xb + side * 0.3, G + 1.55, zc, 1.3, 1.72, side, 0, st.id.endsWith('in') ? 'bus-ad1' : 'bus-ad2', 0.1);
    // עמוד שלט "אוטובוס" בשפת המדרכה (דו־צדדי, פונה לכיוון הנסיעה)
    const px = st.x + side * 0.1, pz = st.z - 3.2;
    g.cyl(px, G + 0.3, pz, 0.05, 0.05, 3.1, 8, C.steel, MET);
    B.panel(px, G + 3.2, pz, 0.9, 0.68, 0, 1, 'bus-pole', 0.06, true);
    // אנשים מחכים
    man(g, xb - side * 1.0, G + 0.3, zc - 2.4, side < 0 ? Math.PI / 2 : -Math.PI / 2, '#3a6a4a', '#2b2e33', null, 1.76, '#b98262', true);
    man(g, xb - side * 1.1, G + 0.3, zc + 2.2, side < 0 ? Math.PI / 2 : -Math.PI / 2, '#8a5a34', '#323840', '#1f2a3a', 1.7, '#c99673');
    Z.colliders.push({ minX: x0 - 0.3, maxX: x1 + 0.3, minZ: z0 - 0.3, maxZ: z1 + 0.3, h: 2.8, id: 'ls-bus-' + st.id, y0: G, y1: G + 2.8 });
  }
  // שלטי כיוון בצידי השדרות, לנוסעים שמגיעים דרומה אל הטרמינל: מערב (מלון, השכרה) — "→"; מזרח (חניון, מוניות) — "←"; ישר — יציאות
  for (const [px, pz, cells] of [[S.bus[0].x - 0.3, 3328, ['way-hotel', 'way-rent']], [S.bus[1].x + 2.1, 3328, ['way-park', 'way-taxi', 'way-dep']]]) {
    const g = gw(px, pz);
    g.cyl(px, G + 0.3, pz, 0.08, 0.1, 6.4, 8, C.steel, MET);
    cells.forEach((cell, i) => B.panel(px, G + 6.0 - i * 1.25, pz, 3.8, 0.95, 0, -1, cell, 0.1));
    Z.halos.push([px, G + 6.9, pz - 0.4, 0xffffff, 1.5]);
  }
  return {};
}

// הצד של העיר — מלון השדה (S16-HOTEL במשחק הקודם: קבלה, גגון, מזוודות): בניין של 5 קומות (podium של זכוכית וקומות מעל), גגון כניסה
// (porte-cochère) עם שלט המלון, קבלה מוארת, שלט על הגג ועמוד בצד הכביש, גינה ודקלים. הלוגו — המותג המקורי apt-hotel.
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { stripe } from '../util.js';
import { C, PL, MET, GLOW, GLS, ASP, GRS, PAV, slab, block, man } from './prims.js';
import { addDry } from '../../../../shared/dry.js';

export function buildHotel(Z) {
  const { S, env, B } = Z;
  const G = S.G, H = S.hotel, rz = S.road.z;
  const gg = (x, z) => env.geo(x, z, 'ground'), gm = (x, z) => env.geo(x, z, 'marks'), gw = (x, z) => env.geo(x, z, 'walls');
  const cxH = (H.x0 + H.x1) / 2, w = H.x1 - H.x0, d = H.z1 - H.z0;
  const bronze = col('#6b5a44'), cream = col('#d9cdb8');
  // מגרש: מדרכה/ריצוף מסביב ללובי, ופס אספלט (מפרץ המוניות והנוסעים) לפני הגגון
  slab(gg(cxH, 3353), H.x0 - 6, S.curbS - 0.4, H.x1 + 8, H.z0, G + 0.29, C.pavers, PAV, G, C.curb, [0, 0, 0, 1]);
  const dz0 = rz + 4.5, yD = G + 0.12;
  slab(gg(H.canopy.x0, 3353), H.canopy.x0 - 6, dz0 - 0.1, H.canopy.x1 + 4, H.z0 - 1.2, G + 0.31, col('#3a3e43'), ASP, null);
  // גינה: דשא מערבית לגגון, בשולי ריצוף
  slab(gg(H.x0, 3354), H.x0 - 4, S.curbS + 1.2, H.canopy.x0 - 8, H.z0 - 1.2, G + 0.45, C.grass, GRS, G + 0.29, col('#c9c2b2'));
  // podium: קומת קרקע זכוכית (קיר מסך) ומעליה ארבע קומות עם פסי ספנדרל
  const g = gw(cxH, H.z0 + 4);
  g.box(cxH, G, (H.z0 + H.z1) / 2, w, d, 4.7, 0, col('#7e6d57'), [K.CURTAIN, 21, 4.7, 1], { bays: 3.0, topCol: cream, topPar: PL });
  g.box(cxH, G + 4.7, (H.z0 + H.z1) / 2 + 1.5, w - 6, d - 3, H.h - 4.7, 0, col('#c8bea9'), [K.CURTAIN, 22, 3.45, 3], { bays: 3.2, topCol: cream, topPar: PL });
  // פרפט וקופסאות על הגג
  block(g, H.x0 + 3, H.z0 + 1.5, H.x1 - 3, H.z1 - 0.2, G + H.h, 0.7, cream, PL);
  block(g, H.x0 + 22, H.z0 + 6, H.x0 + 38, H.z0 + 14, G + H.h + 0.7, 2.6, col('#aaa49a'), PL);
  g.box(cxH + 6, G + H.h + 1.2, H.z0 + 9, 5, 5, 0.5, 0, col('#3a3f45'), MET);
  // שלט על הגג (פונה צפונה לכביש) על שני עמודים
  const sy = G + H.h + 3.2;
  B.panel(cxH - 8, sy, H.z0 + 3.2, 15, 3.5, 0, -1, 'hotel-name', 0.4);
  for (const dx of [-14, -2]) B.box(cxH - 8 + dx + 1, sy - 2.3, H.z0 + 3.2, 0.4, 3.0, 0.4, 0, 'metal');
  Z.halos.push([cxH - 8 - 6, sy + 2.2, H.z0 + 2.8, 0xfff0d0, 3], [cxH - 8 + 6, sy + 2.2, H.z0 + 2.8, 0xfff0d0, 3]);
  // גגון הכניסה (porte-cochère)
  const K0 = H.canopy, ky = K0.y;
  addDry('air-hotel', [[K0.x0, K0.z0], [K0.x1, K0.z0], [K0.x1, K0.z1], [K0.x0, K0.z1]], G - 1, G + ky + 0.2);
  block(g, K0.x0, K0.z0, K0.x1, K0.z1, G + ky, 0.42, col('#e8e4dc'), [K.METAL, 2, 3, 0], { topCol: cream, topPar: MET, bottom: true });
  block(g, K0.x0 - 0.1, K0.z0 - 0.2, K0.x1 + 0.1, K0.z0 + 0.2, G + ky - 0.55, 1.0, col('#2b2440'), PL);
  block(g, K0.x0 - 0.12, K0.z0 - 0.22, K0.x1 + 0.12, K0.z0 - 0.2, G + ky + 0.1, 0.08, col('#e2c27a'), PL);
  for (const x of [K0.x0 + 1.2, (K0.x0 + K0.x1) / 2, K0.x1 - 1.2]) { g.cyl(x, G + 0.3, K0.z0 + 0.8, 0.3, 0.3, ky - 0.2, 12, col('#efe9dc'), MET); }
  g.box((K0.x0 + K0.x1) / 2, G + ky - 0.07, (K0.z0 + K0.z1) / 2, K0.x1 - K0.x0 - 3, K0.z1 - K0.z0 - 2.4, 0.1, 0, col('#fff2d0'), GLOW);
  B.panel((K0.x0 + K0.x1) / 2, G + ky - 0.05, K0.z0 - 0.32, 8.4, 1.0, 0, -1, 'hotel-name', 0.1);
  for (const x of [K0.x0 + 5, (K0.x0 + K0.x1) / 2, K0.x1 - 5]) Z.halos.push([x, G + ky - 0.35, K0.z0 + 3, 0xfff0d0, 3.2], [x, G + ky - 0.35, K0.z1 - 1.6, 0xfff0d0, 2.6]);
  // דלת כניסה זוהרת (קבלה מוארת) בלובי
  g.box((K0.x0 + K0.x1) / 2, G + 0.3, H.z0 - 0.05, 8, 0.3, 3.6, 0, col('#ffe9c0'), GLOW);
  // עמוד שלט המלון בצד הכביש (נראה מהרחוק)
  const px = H.x1 + 6, pz = S.curbS + 3.6;
  g.cyl(px, G + 0.3, pz, 0.16, 0.2, 6.2, 8, C.steel, MET);
  B.panel(px, G + 6.9, pz, 3.2, 2.56, 0, -1, 'hotel-pylon', 0.22, true);
  Z.halos.push([px, G + 8.4, pz - 0.5, 0xfff0d0, 2]);
  // אנשי צוות ואורחים: סבל עם עגלה, שוער, אורח עם מזוודה
  man(g, K0.x0 + 12, G + 0.3, K0.z1 + 0.6, 0, '#2b2440', '#1f1f26', '#2b2440', 1.78, '#c99673');
  man(g, K0.x0 + 17, G + 0.3, K0.z1 + 1.2, Math.PI, '#d8d2c0', '#3a3f48', null, 1.74, '#b98262', true);
  man(g, K0.x0 + 20, G + 0.3, K0.z1 + 1.0, -Math.PI / 2, '#7a8a5a', '#2b2e33', '#1f2a3a', 1.72, '#d2a487', true);
  Z.colliders.push({ minX: H.x0, maxX: H.x1, minZ: H.z0, maxZ: H.z1, h: H.h, id: 'ls-hotel', y0: G, y1: G + H.h });
  for (const x of [K0.x0 + 1.2, (K0.x0 + K0.x1) / 2, K0.x1 - 1.2]) Z.colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: K0.z0 + 0.4, maxZ: K0.z0 + 1.2, h: ky, id: 'ls-hotel-col' + Math.round(x), y0: G, y1: G + ky });
  return {};
}

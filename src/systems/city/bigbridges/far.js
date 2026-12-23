// הגרסה הרחוקה של שני הגשרים — רשת אחת, קריאת ציור אחת (r4-bridges).
// סדר הקודקודים: [מגדלים זעירים | גשר המיתרים בפשטות | גשר המגדלים הפשוט | הכנפיים הסגורות]. כל צירוף שצריך הוא טווח רציף:
//   שניהם רחוקים מאוד: זעיר + מיתרים · הנמל: מיתרים + מגדלים + כנפיים · גשר המיתרים קרוב: רק המגדלים · וכן הלאה (set).
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { TB } from '../../../shared/bigbridges.js';
import { farGeo } from './tower/shape.js';
import { B, C, flood, lamp, plain } from './tower/parts.js';

const LIFT = 0.1;
// צללית המגדלים מרחק קילומטר: שני מגדלים עם גג, גשרון, סיפון ומגדלוני הקצה
function tiny(g, deck) {
  const b = new B(g, TB.x, 0, 1), st = flood(C.stone, 0.2), li = flood(C.light, 0.24), roof = plain(C.slate), cu = plain(C.copper), lp = lamp(C.lamp);
  const cone = (m, x, z, r, y0, y1) => { const q = [[-r, -r], [r, -r], [r, r], [-r, r]]; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; b.quad(m, [x + n[0], y0, z + n[1]], [x + p[0], y0, z + p[1]], [x, y1, z], [x + 0.01, y1, z + 0.01]); } };
  const box = (m, x0, x1, y0, y1, z0, z1) => b.box(m, x0, x1, y0, y1, z0, z1, 'b');
  for (const z of [TB.towerN, TB.towerS]) {
    box(li, -24, 24, -2, 7.9, z - 8.7, z + 8.7);
    for (const s of [-1, 1]) box(st, s < 0 ? -13.2 : 8.3, s < 0 ? -8.3 : 13.2, 7.9, 19, z - 8.8, z + 8.8);
    box(st, -13.2, 13.2, 19, 57, z - 8.8, z + 8.8);
    box(li, -13.6, 13.6, 56, 57.6, z - 9.2, z + 9.2);
    cone(roof, 0, z, 8.4, 57.4, 72);
    for (const x of [-11.4, 11.4]) for (const d of [-7, 7]) { box(lp, x - 1.5, x + 1.5, 57.5, 60, z + d - 1.5, z + d + 1.5); cone(cu, x, z + d, 2.2, 60, 69); }
  }
  for (const s of [-1, 1]) { box(plain(C.blue), s * 6.5 - 1.6, s * 6.5 + 1.6, TB.walkY, TB.walkY + 4, TB.towerN + 8.8, TB.towerS - 8.8); }
  for (const z of [TB.hingeN - TB.pier - TB.side, TB.hingeS + TB.pier + TB.side]) for (const s of [-1, 1]) { box(st, s * 11 - 2.6, s * 11 + 2.6, -2, deck(z) + 11, z - 2.8, z + 2.8); cone(cu, s * 11, z, 3, deck(z) + 11, deck(z) + 17); }
}
// כנף סגורה מרחוק: סיפון, מדרכות ומעקה
function leafLite(g, y) {
  const b = new B(g, TB.x, 0, 1), W = TB.hw + TB.sw;
  b.box(plain(C.blue), -W - 0.2, W + 0.2, y - 1.6, y, TB.hingeN, TB.hingeS);
  b.box(plain('#3B4045'), -TB.hw, TB.hw, y, y + 0.03, TB.hingeN, TB.hingeS);
  for (const s of [-1, 1]) { b.box(plain('#A9A59D'), s * (W - TB.sw / 2) - TB.sw / 2, s * (W - TB.sw / 2) + TB.sw / 2, y, y + 0.14, TB.hingeN, TB.hingeS); b.box(plain(C.blue), s * W - 0.05, s * W + 0.05, y + 0.95, y + 1.1, TB.hingeN, TB.hingeS); }
}

export function createFar({ mat, deck, cable }) {
  const g = new Geo(16384), n = [0];
  if (deck) tiny(g, deck); n.push(g.count);
  if (cable) cable(g); n.push(g.count);
  if (deck) g.append(farGeo(deck)); n.push(g.count);
  if (deck) leafLite(g, deck(TB.zc) + LIFT); n.push(g.count);
  const mesh = new THREE.Mesh(g.build(), mat);
  mesh.name = 'bigbridges-far'; mesh.castShadow = false; mesh.receiveShadow = true;
  void K; void col;
  let key = -1;
  return {
    mesh,
    /** tower: 0 — לא כאן (הקרוב מצויר), 1 — זעיר, 2 — פשוט עם כנפיים סגורות, 3 — פשוט בלי הכנפיים · lite — גשר המיתרים כאן · shadow */
    set(tower, lite, shadow) {
      const k = tower * 4 + (lite ? 2 : 0) + (shadow ? 1 : 0);
      if (k === key) return;
      key = k;
      const a = tower === 1 ? n[0] : lite ? n[1] : tower ? n[2] : n[1];
      const b = tower === 2 ? n[4] : tower === 3 ? n[3] : lite ? n[2] : tower ? n[1] : a;
      mesh.visible = b > a; mesh.castShadow = !!shadow;
      mesh.geometry.setDrawRange(a, b - a);
    },
    counts: () => n.map((v) => v / 3),
  };
}

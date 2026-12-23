// גשר המגדלים — הגאומטריה (גרסה זמנית; העיצוב המלא בענף wt-tower). קואורדינטות עולם, חוץ מהכנף ומהמחסום (מקומיות לציר).
import { Geo, col } from '../../geo.js';
import { K } from '../../materials.js';
import { TB } from '../../../../shared/bigbridges.js';

const P = [K.PLAIN, 0, 3, 0];
/** הגרסה הפשוטה — כל הגשר, רשת אחת. deck(z) — גובה פני הכביש */
export function farGeo(deck) {
  const g = new Geo();
  const stone = col('#CDBE9F');
  for (const z of [TB.towerN, TB.towerS]) {
    for (const s of [-1, 1]) g.box(TB.x + s * 11.5, -4, z, 6, TB.pier, TB.top + 4, 0, stone, P);
    g.box(TB.x, deck(z) + 8, z, 18, TB.pier, TB.top - deck(z) - 8, 0, stone, P, { bottom: true });
  }
  for (const s of [-1, 1]) g.box(TB.x + s * 5, TB.walkY, TB.zc, 3, TB.half * 2, 4, 0, stone, P, { bottom: true });
  return g;
}
/** כנף אחת: הציר בראשית, פני הכביש ב-y=0, הכנף נמשכת אל ‎+z עד TB.half */
export function leafGeo() {
  const g = new Geo(), W = TB.hw + TB.sw;
  g.box(0, -1.4, TB.half / 2, W * 2 + 0.6, TB.half - 0.06, 1.4, 0, col('#5E7C93'), P, { bottom: true, topCol: col('#3A3D40') });
  for (const s of [-1, 1]) g.box(s * (TB.hw + TB.sw / 2), 0, TB.half / 2, TB.sw, TB.half - 0.06, 0.14, 0, col('#A9A59D'), P);
  return g;
}
/** זרוע מחסום: הציר בראשית, נמשכת אל ‎+x באורך 7.6 מ' (סגורה = אופקית) */
export function armGeo() {
  const g = new Geo();
  for (let i = 0; i < 8; i++) g.box(0.2 + i * 0.95 + 0.47, -0.09, 0, 0.95, 0.1, 0.18, 0, col(i % 2 ? '#F4F4F0' : '#C8102E'), P, { bottom: true });
  return g;
}

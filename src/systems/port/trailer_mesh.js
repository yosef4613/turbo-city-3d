// נמל — הנגרר לכביש, ומה שיורד מהמשאיות בעיר (r7-port): מכונית חדשה, משטח עם ארגזים, עובד, צינור דלק, ודלת רחבה של מחסן.
// חלקי גאומטריה לשכבה המשותפת: [{ g, tint, glow }] (farcars.shape)
import * as THREE from 'three';
import { mk, C } from './mesh.js';
import { TR } from './trailer.js';
import { carInfo, carSoup } from '../growth/interior/cars.js';
import { buildWheel } from '../vehicles/mesh_car.js';
import { SURF } from '../../shared/interior_surf.js';

const SIDES = [-1, 1];
/** שלדת מכולות לכביש, הראשית בפין הגרירה על הקרקע: צוואר, שתי קורות, נועלי פינה, שלושה סרנים כפולים, רגליים, מיכל אוויר, פגוש */
export function roadTrailer() {
  const b = mk(), a = mk(), t = mk(), z0 = TR.front, z1 = TR.back, T = TR.y, F = '#2b3036'; a.flat = t.flat = true;
  for (const s of SIDES) {
    b.box(s * 0.46 - 0.08, s * 0.46 + 0.08, 0.86, T - 0.04, 1.5, z1 - 0.08, F, { ao: 0.6, skip: 'fk' });
    b.box(s * 0.46 - 0.08, s * 0.46 + 0.08, 1.07, T - 0.04, z0 + 0.1, 1.5, F, { ao: 0.7, skip: 'k' });
    b.box(s * 1.2 - 0.02, s * 1.2 + 0.02, 0.56, 0.68, 2.9, 7.0, C.steel); b.box(s * 1.2 - 0.02, s * 1.2 + 0.02, 0.82, 0.92, 2.9, 7.0, C.steel); // מעקי צד
    for (const z of [3.0, 5.0, 6.9]) b.box(s * 1.17 - 0.02, s * 1.17 + 0.02, 0.56, T - 0.12, z - 0.04, z + 0.04, C.dark, { skip: 'tb' });
    b.box(s * 0.78 - 0.07, s * 0.78 + 0.07, 0.18, 1.08, 1.9, 2.06, C.steel, { skip: 't' }); b.box(s * 0.78 - 0.17, s * 0.78 + 0.17, 0.12, 0.18, 1.82, 2.14, C.dark); // רגלי עמידה
    // פנסי סימון ענבר ומחזירי אור לאורך הצד
    for (const z of [0.2, 3.4, 6.2, 11.3]) { const X = s * 1.232; b.box(s * 1.2 - 0.03, s * 1.2 + 0.03, T - 0.2, T - 0.05, z - 0.15, z + 0.15, '#b06a10', { ao: 1 }); a.plate(s > 0 ? 'x+' : 'x-', X, z - 0.13, z + 0.13, T - 0.18, T - 0.07, C.amber); }
    t.plate('z+', z1 + 0.012, s * 0.92 - 0.2, s * 0.92 + 0.2, 0.74, 0.88, C.tail); b.plate('z+', z1 + 0.006, s * 0.92 - 0.24, s * 0.92 + 0.24, 0.71, 0.91, C.black);
    b.plate('z+', z1 + 0.01, s * 0.62 - 0.08, s * 0.62 + 0.08, 0.74, 0.88, C.amber);
  }
  for (const z of [z0 + 0.14, z1 - 0.14]) { b.box(-1.21, 1.21, T - 0.18, T, z - 0.12, z + 0.12, '#d9a514', { ao: 0.75 }); for (const s of SIDES) b.box(s * 1.08 - 0.05, s * 1.08 + 0.05, T, T + 0.05, z - 0.07, z + 0.07, C.steel); }
  for (const z of [3.2, 5.6, 8.0]) b.box(-0.9, 0.9, T - 0.16, T - 0.05, z - 0.06, z + 0.06, F, { ao: 0.7, skip: 'b' });
  b.cyl(0, 0.92, 2.5, 0.17, 1.1, 'z', C.grey, 7); b.box(-0.2, 0.2, 0.98, 1.08, -0.2, 0.2, C.dark, { skip: 't' });
  for (const z of [7.3, 8.62, 9.94]) {
    b.box(-0.95, 0.95, 0.42, 0.58, z - 0.07, z + 0.07, C.dark, { ao: 0.6, skip: 'lr' });
    for (const s of SIDES) { b.wheel(s * 0.94, 0.5, z, 0.5, 0.58, 12, C.rim); b.box(s * 0.94 - 0.31, s * 0.94 + 0.31, 1.04, 1.07, z - 0.5, z + 0.5, C.black, { ao: 1 }); }
  }
  for (const s of SIDES) b.box(s * 0.94 - 0.29, s * 0.94 + 0.29, 0.3, 1.0, 10.56, 10.58, C.black); // מגני בוץ
  b.box(-1.2, 1.2, 0.68, 0.94, z1 - 0.09, z1, F, { ao: 0.8 }); b.box(-1.15, 1.15, 0.46, 0.56, z1 - 0.14, z1 - 0.04, C.dark);
  for (let k = 0; k < 8; k++) b.plate('z+', z1 - 0.035, -1.12 + k * 0.28, -0.84 + k * 0.28, 0.475, 0.545, k % 2 ? '#d5201f' : '#f2f2ee');
  b.plate('z+', z1 + 0.012, -0.26, 0.26, 0.75, 0.87, '#f0c419');
  return [{ g: b.build('road-trailer') }, { g: a.build('road-trailer-amber'), glow: 3 }, { g: t.build('road-trailer-tail'), glow: 2 }];
}
/** הדגם האמיתי (vehicles/mesh_car.js) מקטן מעט, כדי ששניים בטור ייכנסו על המוביל: צבע הגוף — צבע המופע, והשאר בצבעים שלו */
export const DECK = ['polo', 'hatch', 'minisuv'];
export function deckCar(type, len = 3.92) {
  const s = carSoup(type, '#ffffff'), k = len / carInfo(type).len, out = [[], []];
  for (let i = 0; i < s.n; i++) out[s.k[i] === SURF.carpaint ? 0 : 1].push(i);
  return out.map((L, t) => { const g = new THREE.BufferGeometry(), f = (a, m) => { const v = new Float32Array(L.length * 3); L.forEach((i, j) => { for (let q = 0; q < 3; q++) v[j * 3 + q] = a[i * 3 + q] * m; }); return new THREE.BufferAttribute(v, 3); };
    g.setAttribute('position', f(s.p, k)); g.setAttribute('normal', f(s.no, 1)); g.setAttribute('color', f(s.c, 1)); g.computeBoundingSphere(); g.name = 'port-deck-' + type; return { g, tint: t ? 0 : 1 }; });
}
/** גלגל אמיתי שמסתובב, מעל הגלגל של הדגם (הרכב שיורד מהאונייה) */
export function spinWheel(type) {
  const info = carInfo(type), w = buildWheel(info.r, info.tw, info.ds.rim || 'alloy', 1, info), g = w.index ? w.toNonIndexed() : w.clone();
  for (const n of Object.keys(g.attributes)) if (!/^(position|normal|color)$/.test(n)) g.deleteAttribute(n);
  g.scale(1.03, 1.012, 1.012); g.computeBoundingSphere(); g.name = 'port-wheel'; return [{ g }];
}
/** מרחוק: מכונית חדשה על המוביל ובמגרש: גוף בצבע המופע, חלונות, גלגלים, פלסטיק מגן לבן על מכסה המנוע */
export function newCar() {
  const p = mk(), f = mk();
  p.prof([[-2.15, 0.28], [-2.18, 0.62], [-1.98, 0.8], [-0.95, 0.94], [2.05, 0.94], [2.15, 0.72], [2.1, 0.28]], -0.88, 0.88, '#ffffff', { 6: null });
  p.prof([[-0.2, 1.42], [-0.05, 1.45], [1.15, 1.43], [1.25, 1.4]], -0.62, 0.62, '#ffffff');
  f.prof([[-1.0, 0.93], [-0.2, 1.43], [1.2, 1.41], [1.85, 0.93]], -0.76, 0.76, C.glass, { 3: null });
  for (const s of SIDES) { for (const z of [-1.35, 1.32]) f.wheel(s * 0.8, 0.32, z, 0.32, 0.2, 9); f.lamp('z-', -2.185, s * 0.62 - 0.17, s * 0.62 + 0.17, 0.56, 0.7, C.lamp); f.lamp('z+', 2.155, s * 0.66 - 0.15, s * 0.66 + 0.15, 0.62, 0.78, C.tail); }
  f.quad([-0.6, 0.955, -0.98], [0.6, 0.955, -0.98], [0.6, 0.835, -1.86], [-0.6, 0.835, -1.86], '#f4f6f6');
  const P = [{ g: p.build('new-car'), tint: 1 }, { g: f.build('new-car-fix') }]; for (const q of P) q.g.scale(0.94, 0.96, 0.89); // שתיים בטור נכנסות על המוביל
  return P;
}
/** משטח עץ עם ארגזים עטופים, על עגלת משטחים */
export function palletLoad() {
  const b = mk(), t = mk();
  for (const x of [-0.5, 0, 0.5]) b.box(x - 0.06, x + 0.06, 0.08, 0.2, -0.6, 0.6, '#8a6236'); b.box(-0.58, 0.58, 0.2, 0.24, -0.6, 0.6, '#a97b46', { skip: 'b' });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const x = -0.28 + i * 0.56, z = -0.29 + j * 0.58, y = 0.24 + k * 0.45; t.box(x - 0.265, x + 0.265, y, y + 0.44, z - 0.275, z + 0.275, k + i & 1 ? '#ffffff' : '#d9d2c6', { ao: 0.75, skip: 'b' }); }
  b.box(-0.54, 0.54, 0.62, 0.66, -0.56, 0.56, '#e8edf0', { skip: 'tb' });
  b.box(-0.05, 0.05, 0.1, 1.15, 0.72, 0.8, '#c3271f'); b.box(-0.2, 0.2, 1.13, 1.2, 0.72, 0.82, C.black);
  return [{ g: b.build('pallet') }, { g: t.build('pallet-boxes'), tint: 1 }];
}
/** עובד: מכנסיים כהים, אפוד זוהר עם פסים, קסדה. step — הפישוק של הרגליים (שתי צורות נותנות הליכה) */
export function worker(step = 0) {
  const b = mk(), skin = '#c98f68', navy = '#26313f', vest = '#e2661a';
  for (const s of SIDES) {
    b.beam([s * 0.1, 0.84, 0], [s * 0.1, 0.1, s * step], 0.15, 0.16, navy); b.box(s * 0.1 - 0.06, s * 0.1 + 0.06, 0, 0.11, s * step - 0.2, s * step + 0.09, C.black);
    b.beam([s * 0.27, 1.4, 0], [s * 0.29, 1.12, -0.06 - s * step * 0.3], 0.1, 0.11, navy); b.beam([s * 0.29, 1.12, -0.06 - s * step * 0.3], [s * 0.25, 0.98, -0.36], 0.085, 0.085, skin);
  }
  b.box(-0.21, 0.21, 0.82, 1.45, -0.12, 0.12, vest, { ao: 0.8, tx: 0.02 }); for (const y of [1.0, 1.2]) b.box(-0.216, 0.216, y, y + 0.055, -0.127, 0.127, '#eef2c8', { ao: 1, skip: 'tb' });
  b.box(-0.05, 0.05, 1.43, 1.52, -0.05, 0.05, skin); b.box(-0.09, 0.09, 1.5, 1.72, -0.11, 0.09, skin, { ao: 0.95 }); b.box(-0.092, 0.092, 1.5, 1.57, -0.115, -0.05, '#4a3527'); // זקן
  b.box(-0.12, 0.12, 1.68, 1.83, -0.13, 0.13, '#f2f4f4', { tx: 0.04, tzf: 0.04, tzk: 0.04, ao: 0.95 }); b.box(-0.1, 0.1, 1.68, 1.7, -0.21, -0.12, '#e6e9ea');
  return [{ g: b.build('worker') }];
}
/** צינור דלק: מהארון שבצד הימני של המכלית אל פתח המילוי במדרכה (x — 2.6 מ' ימינה) */
export function hose() {
  const b = mk(); let p = null;
  for (let i = 0; i <= 10; i++) { const u = i / 10, q = [1.2 + u * 2.6, Math.max(0.07, 0.85 * (1 - u * 2.2) ** 2 * (u < 0.45 ? 1 : 0)), Math.sin(u * 5) * 0.45]; if (p) b.beam(p, q, 0.13, 0.13, i % 5 === 0 ? '#c9a21a' : C.black); p = q; }
  b.cyl(3.8, 0.02, p[2], 0.22, 0.05, 'y', '#c3271f', 8); b.cyl(3.8, 0.07, p[2], 0.09, 0.22, 'y', C.steel, 6);
  for (const s of SIDES) { b.box(3.8 + s * 0.8 - 0.16, 3.8 + s * 0.8 + 0.16, 0, 0.04, -0.16, 0.16, C.black); b.box(3.8 + s * 0.8 - 0.1, 3.8 + s * 0.8 + 0.1, 0.04, 0.62, -0.1, 0.1, '#e2541a', { tx: 0.08, tzf: 0.08, tzk: 0.08 }); }
  return [{ g: b.build('fuel-hose') }];
}
/** דלת הזזה רחבה (13.2 מ') במחסן: נכנסת בה מכולת 40 לרוחב. מסגרת, פסי אזהרה, חלל כהה עם פס אור */
export function wideDoor() {
  const b = mk(); b.flat = true; const w = 6.6, h = 5.6;
  b.plate('y+', 0.075, -w - 0.7, w + 0.7, 0.05, 7.4, '#8f8b83'); for (const s of SIDES) b.plate('y+', 0.085, s * (w + 0.45) - 0.08, s * (w + 0.45) + 0.08, 0.1, 7.4, '#efb310'); // רחבת בטון עד המדרכה
  b.plate('z+', 0.05, -w, w, 0, h, '#101316', [1.6, 1.6, 0.7, 0.7]); b.plate('z+', 0.07, -w + 0.6, w - 0.6, h - 0.7, h - 0.58, '#c9d6de');
  for (const s of SIDES) for (let k = 0; k < 8; k++) b.plate('z+', 0.12, s * (w + 0.16) - 0.2, s * (w + 0.16) + 0.2, k * 0.7, k * 0.7 + 0.7, k % 2 ? C.black : C.yellow);
  b.box(-w - 0.5, w + 0.5, h, h + 0.45, 0, 0.3, '#c2c9ce'); for (let k = 0; k < 9; k++) b.plate('z+', 0.31, -w + k * 1.5, -w + k * 1.5 + 0.05, h, h + 0.45, C.steel);
  return [{ g: b.build('wide-door') }];
}
void THREE;

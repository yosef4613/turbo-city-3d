// (r9-realcars) הרכב האמיתי (vehicles/mesh_car.js, רמה 1, עם הפסים) בתוך ערכות הפנים של העיר — במקום רכבים שצוירו ביד.
//   roomCar(g, type, color, {hood}) — RoomGeo של rooms/kit_geo.js (במצב העט הנוכחי) · insideCar(geo, type, color, {hood, e, y}) — inside/geom.js
// בשתיהן: החזית ל-‎-z, הראשית על הקרקע במרכז. הדגם תמיד לפי type, כך שעיצוב חדש מופיע גם כאן.
import { SURF } from '../../../shared/interior_surf.js';
import { carSoup } from '../../growth/interior/cars.js';

const GLOSS = { [SURF.carpaint]: 0.7, [SURF.glass]: 0.95, [SURF.chrome]: 0.8, [SURF.metal]: 0.6, [SURF.paint]: 0.35 };
const mat = { layer: 0, tile: 1, r: 0, g: 0, b: 0, gloss: 0, glow: 0, kind: 0 };
export function roomCar(g, type, color, o = {}, flat) {
  const s = carSoup(type, color, o), q = (v) => Math.min(255, Math.sqrt(Math.max(0, v)) * 255);
  mat.layer = flat.layer; mat.tile = flat.tile;
  for (let i = 0; i < s.n; i++) {
    const a = i * 3; mat.r = q(s.c[a]); mat.g = q(s.c[a + 1]); mat.b = q(s.c[a + 2]); mat.gloss = Math.round((GLOSS[s.k[i]] ?? 0.15) * 255);
    g.cur.push(g.v(s.p[a], s.p[a + 1], s.p[a + 2], s.no[a], s.no[a + 1], s.no[a + 2], 0, 0, mat, 1, 1));
  }
}
const srgb = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** S — סוגי החומר של inside/material.js; out — עומד ברחוב שמחוץ לחלון */
export function insideCar(geo, S, type, color, o = {}) {
  const s = carSoup(type, color, o), K = { [SURF.carpaint]: S.gloss, [SURF.glass]: S.gloss, [SURF.chrome]: S.chrome, [SURF.metal]: S.metal };
  geo.soup(s.n, (i, put) => { const a = i * 3; put(s.p[a], s.p[a + 1], s.p[a + 2], s.no[a], s.no[a + 1], s.no[a + 2], [srgb(s.c[a]), srgb(s.c[a + 1]), srgb(s.c[a + 2])], 1, o.out ? S.out : K[s.k[i]] ?? S.plain, 0, o.out ? 75 : 0); });
}

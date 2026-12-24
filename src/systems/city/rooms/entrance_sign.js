// שלט קיר גדול לכניסה של מקום: לוח בצבע המותג, הלוגו מ-quarry/brands מימין, והשם. תא באטלס השלטים של העיר — בלי קריאת ציור נוספת.
import * as THREE from 'three';

/** מעל הגגון של כניסה למגדל עם חנות: עם r5-see-through הגגון עצמו עולה (buildings.js: 4.5 מ'), ובלעדיו הוא נמוך יותר */
export const OVER_CANOPY = Object.keys(import.meta.glob('../../../shared/see_through.js')).length ? 4.84 : 4.12;
const F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
const fit = (g, s, x, y, px, max, c) => { g.font = `800 ${px}px ${F}`; const t = g.measureText(s).width; if (t > max) g.font = `800 ${(px * max) / t}px ${F}`; g.fillStyle = c; g.fillText(s, x, y); };

/** הציור עצמו (גם לשלט בפנים): o — {logo(g, x, y, w, h) → bool, text, sub, bg, fg, ac} */
export const signArt = (o) => (g, w, h) => {
  g.fillStyle = o.bg; g.fillRect(0, 0, w, h); g.fillStyle = o.ac; g.fillRect(0, h * 0.93, w, h * 0.07);
  const lw = h * 1.14; g.fillStyle = o.fg; g.fillRect(w - lw - h * 0.05, h * 0.05, lw, h * 0.83);
  if (!o.logo || !o.logo(g, w - lw - h * 0.02, h * 0.07, lw - h * 0.06, h * 0.79)) { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, o.text[0], w - lw / 2 - h * 0.05, h * 0.48, h * 0.7, lw, o.ac); }
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = (w - lw - h * 0.05) / 2, max = (w - lw) * 0.9;
  fit(g, o.text, cx, o.sub ? h * 0.36 : h * 0.47, h * 0.4, max, o.fg); if (o.sub) fit(g, o.sub, cx, h * 0.72, h * 0.2, max, o.fg2 || o.fg);
};
/** הלוגו של המותג — אותו ציור מבחוץ ומבפנים */
export const brandLogo = (env, id) => (g, x, y, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(g, id, 'logo', x, y, w, h, 'contain'));

/** על הקיר שמעל הדלת d (מ-edgeDoor): u — הזזה לאורך הקיר, y — התחתית מעל הקרקע, w × h במטרים */
export function wallSign(env, d, o) {
  if (!env.signBoard) return;
  const y0 = env.H(d.wx + d.nx * 1.2, d.wz + d.nz * 1.2), a = Math.atan2(-d.nx, d.nz), out = o.out ?? 0.3, u = o.u || 0;
  const cell = env.signBoard.cell(768, Math.round((768 * o.h) / o.w), signArt(o), 768);
  env.signBoard.add(cell, new THREE.PlaneGeometry(o.w, o.h), d.wx + Math.cos(a) * u + d.nx * out, y0 + o.y + o.h / 2, d.wz + Math.sin(a) * u + d.nz * out, Math.atan2(d.nx, d.nz), [0.5, 0.8]);
}

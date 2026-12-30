// הקניון של השחקן (r5-biz-inside): דלפק "הנהלת הקניון" באטריום — שם קונים, אוספים ומשדרגים — ומה שמשתנה לפי הרמה.
// 1 — מתחדשים: שרשראות אור לרוחב הרחוב, עצים בשדרת האטריום, פסי אור לאורך הגלריה. 2 — יוקרה: שטיח אדום עם פליז, מפל קריסטלים מעל המזרקה, קשתות זהב, ופסלי זהב.
import { S } from '../inside/material.js';
import { FOUNTAIN, GALLERY, Y2, STREET } from './plan.js';

const BRASS = '#c79a45', GOLD = '#e0b04a';
export function* mallUpgrade(K, level, planter) {
  const { geo } = K, F = FOUNTAIN, fr = (tag, fn) => K.frame(0, 0, 0, { W: 148, D: 60, H: 6, lv: 0, tag, seed: 77, clip: false }, fn);
  // הדלפק קיים בכל רמה
  fr('mall-office', () => K.at(-6.9, 3.7, 0, () => {
    K.counter(2.3, { c: '#25083f', k: S.gloss, top: '#efe6d2', accent: BRASS, till: 0.7, r: 2.4 });
    K.label('up_office', 420, 84, (g, w, h) => { g.fillStyle = '#25083f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.font = '800 50px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('הנהלת הקניון', w / 2, h / 2 + 3); });
    for (const x of [-1.05, 1.05]) geo.rod([x, 1.05, 0.2], [x, 2.35, 0.2], 0.025, BRASS, S.metal, { seg: 5 }); geo.box(-1.15, 2.2, 0.17, 1.15, 2.62, 0.23, '#25083f', S.gloss); K.sign('up_office', 0, 2.22, 0.16, 1.95, 0.39, 0.95);
  }));
  if (!level) return; yield;
  fr('street', () => {
    // שרשראות אור לרוחב הרחוב
    for (let i = 0; i < 9; i++) { const x = -44 + i * 11, n = 11; let p = null; for (let k = 0; k <= n; k++) { const t = k / n, z = STREET.z0 + 0.3 + t * 11.4, y = 9.4 - Math.sin(t * Math.PI) * 1.5; if (p) geo.rod(p, [x, y, z], 0.012, '#2a2118', S.plain, { seg: 3 }); p = [x, y, z]; if (k && k < n) geo.ball(x, y - 0.09, z, 0.085, '#ffdf9c', S.lamp, { seg: 5, rings: 3 }); } K.light(x, 32, 5, 0.32, [1, 0.84, 0.56]); }
  }); yield;
  fr('hall', () => {
    for (const [x, z] of [[-10.3, 8.2], [10.3, 8.2], [-10.3, 18.6], [10.3, 18.6]]) K.at(x, z, 0, () => planter(K, level > 1 ? 1.3 : 1.1));
    // פסי אור בשפת הגלריה
    for (const a of GALLERY.slice(0, 4)) { const c = level > 1 ? '#ffd98a' : '#fff0d0'; for (const z of [a.z0, a.z1]) geo.box(a.x0 + 0.1, Y2 - 0.42, z - 0.06, a.x1 - 0.1, Y2 - 0.35, z + 0.06, c, S.glow, { e: 240 }); }
  }); yield;
  if (level < 2) return;
  fr('hall', () => {
    const z1 = F.z - F.r - 1.3; K.floor(-1.35, 0.9, 1.35, z1, BRASS, S.gloss, 0, 15, 0.016); K.floor(-1.25, 1.0, 1.25, z1 - 0.1, '#7c1622', S.carpet, 0, 15, 0.02);
    // עמודוני פליז עם חבל לאורך השטיח
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = 1.9 + i * 1.7, x = s * 1.75; if (z > z1) continue; geo.cyl(x, 0, z, 0.16, 0.03, BRASS, S.metal, { seg: 10 }); geo.cyl(x, 0.03, z, 0.025, 0.9, BRASS, S.metal, { seg: 6 }); geo.ball(x, 0.97, z, 0.055, BRASS, S.metal, { seg: 7 }); if (i < 3 && z + 1.7 <= z1) { geo.rod([x, 0.86, z], [x, 0.66, z + 0.85], 0.026, '#7c1622', S.fabric, { seg: 5 }); geo.rod([x, 0.66, z + 0.85], [x, 0.86, z + 1.7], 0.026, '#7c1622', S.fabric, { seg: 5 }); } }
    // מפל קריסטלים מעל המזרקה
    for (let r = 0; r < 3; r++) { const n = 14 - r * 3, R = 3.0 - r * 0.95; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r * 0.3, x = F.x + Math.cos(a) * R, z = F.z + Math.sin(a) * R, L = 2.2 + r * 0.8 + (i % 3) * 0.35; geo.rod([x, 9.6 + r, z], [x, 9.6 + r - L, z], 0.007, '#efe2bf', S.metal, { seg: 3 }); for (let k = 1; k <= 4; k++) geo.ball(x, 9.6 + r - L * k / 4, z, 0.07 + (k === 4 ? 0.04 : 0), k % 2 ? '#fff3d2' : '#ffe0a0', S.lamp, { seg: 5, rings: 3 }); } }
    // קשת זהב מעל תחילת הרחוב
    for (const s of [-1, 1]) { geo.box(s * 5.4 - 0.22, 0, 25.0, s * 5.4 + 0.22, 5.2, 25.44, GOLD, S.metal); geo.box(s * 5.4 - 0.34, 0, 24.88, s * 5.4 + 0.34, 0.5, 25.56, '#3b2f26', S.marble); K.solid(s * 5.4 - 0.34, 24.88, s * 5.4 + 0.34, 25.56, 5); geo.ball(s * 5.4, 5.5, 25.22, 0.34, '#ffe9b0', S.lamp, { seg: 9 }); }
  }); yield;
  // כדורי זהב ענקיים לאורך הרחוב, על כנים
  fr('street', () => { for (const x of [-37, -25, 25, 37]) { const z = STREET.z0 + 1.6; geo.cyl(x, 0, z, 0.5, 0.7, '#efe6d2', S.marble, { seg: 16 }); K.torus(x, 0.7, z, 0.5, 0.05, BRASS, S.metal, { seg: 16, tube: 4 }); geo.ball(x, 1.28, z, 0.58, GOLD, S.metal, { seg: 16, rings: 10 }); K.solid(x - 0.55, z - 0.55, x + 0.55, z + 0.55, 1.8); K.light(x, z, 2, 0.4, [1, 0.85, 0.55]); } });
}

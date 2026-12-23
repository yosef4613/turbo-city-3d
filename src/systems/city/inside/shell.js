// פנים — המעטפת של עסק בודד בעיר: רצפה, תקרה, קירות, חזית עם חלון גדול ודלת, והרחוב שנראה בחוץ. החדר עצמו — rooms/*.js.
import { S } from './material.js';
import { shade } from './geom.js';

/** מצייר את מה שמחוץ לחלון: מדרכה, כביש, ותמונת הרחוב (מהאטלס) — מואר ביום, חשוך עם אורות בלילה */
export function street(K, w = 40) {
  const { geo } = K, U = { ao: 1 };
  geo.quad([-w, -0.12, 0], [w, -0.12, 0], [w, -0.12, -6], [-w, -0.12, -6], [0, 1, 0], '#b9b2a4', S.out, 1, { e: 30 });
  geo.quad([-w, -0.2, -6], [w, -0.2, -6], [w, -0.2, -16], [-w, -0.2, -16], [0, 1, 0], '#4c5056', S.out, 1, { e: 20 });
  // תמונת הרחוב — פונה פנימה (‎+z)
  K.at(0, -16, Math.PI, () => { for (let i = -1; i <= 1; i++) K.card('street', i * 30, -0.6, 0, 30, 7.5 * 1.35, U); });
  geo.quad([-w, 9, -16.2], [w, 9, -16.2], [w, 30, -16.2], [-w, 30, -16.2], [0, 0, 1], '#ffffff', S.sky, 1);
  for (const x of [-7, 6.5]) { geo.cyl(x, -0.12, -5.2, 0.07, 4.4, '#3a4046', S.out, { seg: 6 }); geo.ball(x, 4.4, -5.2, 0.24, '#ffe2b0', S.out, { seg: 7, e: 255 }); }
}
/** def — הגדרת החדר: {W,D,H, floor:[צבע, חומר, גודל], wall, back, wains, ceil} */
export function shell(K, def, o) {
  const w = K.W / 2, d = K.D, h = K.H, { geo } = K;
  const f = def.floor || ['#d9cfbd', S.tile, 40];
  K.floor(-w, 0, w, d, f[0], f[1], f[2] || 0);
  K.ceil(-w, 0, w, d, h, def.ceil || '#efebe2', def.ceilK == null ? S.plaster : def.ceilK);
  K.walls({ c: def.wall || '#e9e0cf', k: def.wallK == null ? S.plaster : def.wallK, back: def.back, kb: def.backK, wains: def.wains, trim: def.trim });
  // החזית מבפנים: אדן, זכוכית, משקוף עם שם העסק
  const fh = Math.min(2.9, h - 0.5);
  K.storefront({ h: fh, dw: 1.8, dx: def.doorX || 0, sill: def.sill == null ? 0.5 : def.sill, c: def.frame || '#2a2e33' });
  geo.box(-w, fh + 0.12, -0.1, w, h, 0.02, def.wall || '#e9e0cf', S.plaster, { aoT: 0.8, aoB: 0.95 });
  K.at((def.doorX || 0), 0.03, Math.PI, () => { K.label('exit', 256, 72, (g, W, H) => { g.fillStyle = '#0f7a3b'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '800 44px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('יציאה', W / 2, H / 2 + 2); }); K.sign('exit', 0, fh + 0.16, 0, 0.82, 0.23, 0.9); });
  K.mat(def.doorX || 0, 0.75, 1.9, 0.95, shade(f[0], 0.35));
  street(K);
  // אור יום מהחלון על הרצפה, ושמש אלכסונית בחלונות
  const a = K.geo.pt(-w, 0), b = K.geo.pt(w, 2.2);
  K.map.day(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), 0.55, 2.6);
  for (const [x0, x1] of [[-w + 0.4, -1.1], [1.1, w - 0.4]]) if (x1 - x0 > 0.6) K.map.sun([K.geo.pt(x0, 0.5), K.geo.pt(x1, 0.5), K.geo.pt(x1 + 1.1, 2.7), K.geo.pt(x0 + 1.1, 2.7)], 0.7);
  void o;
}

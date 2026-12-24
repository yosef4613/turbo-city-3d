// הפיתוח סביב הקניון — הגאומטריה: שבילים, ערוגות עם פרחים ושיחים, עמודי תאורה ועמודי השילוט ליד הרחוב. התכנון: src/shared/mall_grounds.js.
// הכול נכנס לאריחי העיר (env.geo) ולאטלס השלטים: בלי קריאות ציור נוספות, ובלי אורות (הכתמים בלילה — env.spots, כמו בפארקים).
import * as THREE from 'three';
import { K } from '../materials.js';
import { LAMP_SODIUM } from '../lamps.js';
import { FONT } from '../brands.js';
import { planMall } from '../../../shared/mall_grounds.js';
import { parkRng } from '../../../shared/parks.js';
import { PL, LAMP, C, mul, quadC, blob, flower } from '../parks/prims.js';

const PAVE = [K.PAVERS, 0, 3, 0], STONE = [K.STONE, 0, 3, 0], FLAT = [K.MARK, 0, 3, 0];
const LIFT = 0.085;
const TONES = [['#E8337F', '#FFD83B', '#FFFFFF'], ['#F2C230', '#FFFFFF', '#7E3FC4'], ['#FF6FA8', '#FFFFFF', '#D61F5E'], ['#3E6BE0', '#FFFFFF', '#FFC02E']];

export function buildMallGrounds({ world, env }) {
  const plan = planMall(world); if (!plan) return null;
  const H = env.H, stat = { sides: plan.map(({ id, x, z, nx, nz, ux, uz, depth }) => ({ id, x, z, nx, nz, ux, uz, depth })), plots: 0, lamps: 0, totems: 0, boxes: 0 };
  let id = 0;
  // קופסאות ישרות קצרות (הקניון מסובב ב-3.4 מעלות): rail — כי הרכבים בודקים מול העיר רק את הרשת הזו (כמו בפארקים)
  const solid = (s, u0, u1, o0, o1, y, h) => {
    const n = Math.max(1, Math.round((u1 - u0) / 4)), d = (u1 - u0) / n;
    for (let i = 0; i < n; i++) {
      const a = u0 + i * d, R = [s.at(a, o0), s.at(a + d, o0), s.at(a + d, o1), s.at(a, o1)], X = R.map((p) => p[0]), Z = R.map((p) => p[1]);
      env.addCollider({ minX: Math.min(...X), maxX: Math.max(...X), minZ: Math.min(...Z), maxZ: Math.max(...Z), h, y0: y - 0.5, y1: y + h, id: 'mallg:' + id++, rail: true }, null); stat.boxes++;
    }
  };
  for (const s of plan) {
    const P = (u, o, up) => { const p = s.at(u, o); return [p[0], H(p[0], p[1]) + up, p[1]]; }, ang = Math.atan2(s.uz, s.ux);
    const band = (u0, u1, o0, o1, c, up = LIFT, par = PAVE) => { const m = P((u0 + u1) / 2, (o0 + o1) / 2, 0); const k = C(c); quadC(env.geo(m[0], m[2], 'ground'), P(u0, o0, up), P(u1, o0, up), P(u1, o1, up), P(u0, o1, up), k, k, k, k, par); };
    // --- השבילים: אמצע חם, שוליים כהים ופסים רוחביים בהירים שמובילים אל הדלת ---
    for (const [u, o0, o1, w] of s.path) {
      const h = w / 2, e = 0.45, big = w > 5;
      for (let a = o0; a < o1 - 0.01; a += 5) { const b = Math.min(o1, a + 5); band(u - h + e, u + h - e, a, b, big ? '#D98E62' : '#DDA27A'); for (const q of [-1, 1]) band(u + q * (h - e / 2) - e / 2, u + q * (h - e / 2) + e / 2, a, b, '#6E4A3A'); }
      if (big) for (let a = o0 + 3; a < o1 - 1; a += 4) band(u - h + e, u + h - e, a, a + 0.5, '#F6E7CB', LIFT + 0.012);
    }
    for (const [u0, u1, o, w] of s.walk) {
      const h = w / 2, e = 0.3, n = Math.ceil((u1 - u0) / 12), d = (u1 - u0) / n;
      for (let i = 0; i < n; i++) { const a = u0 + i * d; band(a, a + d, o - h + e, o + h - e, '#DDA27A'); for (const q of [-1, 1]) band(a, a + d, o + q * (h - e / 2) - e / 2, o + q * (h - e / 2) + e / 2, '#6E4A3A'); }
    }
    // --- ערוגה: שפת אבן מוגבהת, אדמה ירוקה, שורות פרחים ושיחים כדוריים ---
    s.plots.forEach(([u, o, lu, lo, tone], bi) => {
      const c = P(u, o, 0), g = env.geo(c[0], c[2], 'walls'), y = c[1], rnd = parkRng(s.id.charCodeAt(0) * 131 + bi * 977), hu = lu / 2, ho = lo / 2, hh = 0.42, t = 0.22, st = C('#EADBBB');
      const wall = (du, dO, w, d) => { const p = s.at(u + du, o + dO); g.box(p[0], y - 0.1, p[1], w, d, hh + 0.1, ang, st, STONE); };
      for (const q of [-1, 1]) { wall(0, q * (ho - t / 2), lu, t); wall(q * (hu - t / 2), 0, t, lo - t * 2); }
      const q = (a, b, up) => { const p = s.at(u + a, o + b); return [p[0], y + up, p[1]]; }, iu = hu - t, io = ho - t, nu = Math.max(2, Math.round(lu / 1.6)), no = Math.max(1, Math.round(lo / 1.6)), top = hh - 0.05;
      // הדשא: משבצות בגוון משתנה, שלא ייראה כלוח אחיד
      for (let i = 0; i < nu; i++) for (let j = 0; j < no; j++) { const a = -iu + (2 * iu * i) / nu, b = -io + (2 * io * j) / no, a1 = a + (2 * iu) / nu, b1 = b + (2 * io) / no, k = mul(C('#4C8A38'), 0.82 + rnd() * 0.34), k1 = mul(k, 1.12); quadC(g, q(a, b, top), q(a1, b, top), q(a1, b1, top), q(a, b1, top), k, k1, k, k1, FLAT); }
      // הפרחים: שתי שורות צפופות לאורך השפה, בפסי צבע; שיחים באמצע
      const F3 = TONES[tone % TONES.length].map(C), rows = lo > 3 ? 3 : 2;
      for (let r = 0; r < rows; r++) {
        const a0 = iu - 0.22 - r * 0.34, b0 = io - 0.22 - r * 0.34; if (b0 < 0.1) break;
        const ring = [[-a0, -b0, a0, -b0], [a0, -b0, a0, b0], [a0, b0, -a0, b0], [-a0, b0, -a0, -b0]]; let k = 0;
        for (const [x0, z0, x1, z1] of ring) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.33)); for (let i = 0; i < n; i++, k++) { const e = i / n, p = q(x0 + (x1 - x0) * e + (rnd() - 0.5) * 0.14, z0 + (z1 - z0) * e + (rnd() - 0.5) * 0.14, top + 0.16 + rnd() * 0.12 + r * 0.05); flower(g, p[0], p[1], p[2], 0.13 + rnd() * 0.05, rnd() * 6.28, 0.35 + rnd() * 0.4, F3[(r + Math.floor(k / 6)) % 3]); } }
      }
      const bush = C('#3E7F36'), nb = Math.max(2, Math.round((lu * lo) / 11)); for (let i = 0; i < nb; i++) { const k = (i + 0.5) / nb, z = lo > 3 ? (i % 2 ? 0.8 : -0.8) * (0.7 + rnd() * 0.4) : 0, p = lu >= lo ? q((-iu + 1.1) + (2 * iu - 2.2) * k, z, top - 0.05) : q((rnd() - 0.5) * 0.3, (-io + 0.9) + (2 * io - 1.8) * k, top - 0.05), r = 0.42 + rnd() * 0.26; blob(g, p[0], p[1], p[2], r, r * 1.15, r, rnd, mul(i % 3 === 1 ? C('#7FA63C') : bush, 0.9 + rnd() * 0.3), 7, 0.72); }
      solid(s, u - hu, u + hu, o - ho, o + ho, y, 0.75); stat.plots++;
    });
    // --- עמודי תאורה: עמוד דק וכדור אור כפול ---
    for (const [u, o] of s.lamps) {
      const p = P(u, o, 0), g = env.geo(p[0], p[2], 'walls'), dk = C('#1b2a4a'), gold = C('#d9a441');
      g.cyl(p[0], p[1] - 0.1, p[2], 0.13, 0.13, 0.5, 6, dk, PL); g.cyl(p[0], p[1] + 0.4, p[2], 0.06, 0.05, 2.9, 5, dk, PL, { noTop: true }); g.cyl(p[0], p[1] + 3.2, p[2], 0.09, 0.2, 0.12, 6, gold, PL);
      g.cyl(p[0], p[1] + 3.32, p[2], 0.17, 0.2, 0.42, 6, C('#FFE2B0'), LAMP); g.cyl(p[0], p[1] + 3.74, p[2], 0.27, 0.05, 0.16, 6, dk, PL);
      env.spots.push([p[0], p[2], 10, 0xffb35c, 0.6, LAMP_SODIUM, 3.5]); solid(s, u - 0.14, u + 0.14, o - 0.14, o + 0.14, p[1], 3); stat.lamps++;
    }
  }
  // --- עמודי השילוט ליד הרחוב: ארבע פאות עם אותו ציור (תא אחד באטלס), נראים מכל כיוון נסיעה ---
  const cell = env.signBoard.cell(256, 576, (x, w, h) => {
    x.fillStyle = '#25083f'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2c230'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10);
    if (!(env.brands && env.brands.drawBrand && env.brands.drawBrand(x, 'mall', 'logo', 28, 26, w - 56, 150, 'contain'))) { x.beginPath(); x.arc(w / 2, 100, 62, 0, 7); x.fill(); }
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = `900 78px ${FONT}`; x.fillText('קניון', w / 2, 236); x.fillText('טורבו', w / 2, 318);
    x.fillStyle = '#f2c230'; x.fillRect(16, 380, w - 32, 96); x.fillStyle = '#25083f'; x.font = `900 66px ${FONT}`; x.fillText('כניסה', w / 2, 430);
    x.fillStyle = '#ffffff'; x.font = `700 34px ${FONT}`; x.fillText('חניה · רכבת', w / 2, 524);
  });
  for (const s of plan) {
    const [u, o, k] = s.totem, p = s.at(u, o), y = H(p[0], p[1]), g = env.geo(p[0], p[1], 'walls'), W = 2.6 * k, hs = W * 2.25, y0 = y + 1.5 * k, ang = Math.atan2(s.uz, s.ux);
    g.box(p[0], y - 0.2, p[1], W + 0.9 * k, W + 0.9 * k, 0.55, ang, C('#EADBBB'), STONE);
    g.box(p[0], y + 0.35, p[1], W * 0.5, W * 0.5, 1.5 * k - 0.3, ang, C('#1b2a4a'), PL); g.box(p[0], y0, p[1], W, W, hs, ang, C('#25083f'), PL); g.box(p[0], y0 + hs, p[1], W + 0.16, W + 0.16, 0.22, ang, C('#d9a441'), PL);
    for (const [nx, nz] of [[s.nx, s.nz], [-s.nx, -s.nz], [s.ux, s.uz], [-s.ux, -s.uz]]) env.signBoard.add(cell, new THREE.PlaneGeometry(W * 0.96, hs * 0.97), p[0] + nx * (W / 2 + 0.02), y0 + hs / 2, p[1] + nz * (W / 2 + 0.02), Math.atan2(nx, nz), [0.45, 0.95]);
    solid(s, u - W / 2 - 0.4 * k, u + W / 2 + 0.4 * k, o - W / 2 - 0.4 * k, o + W / 2 + 0.4 * k, y, hs + 2); stat.totems++;
  }
  return stat;
}

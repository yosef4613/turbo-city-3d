// הפיתוח סביב הקניון — הגאומטריה: שבילים, ערוגות עם פרחים ושיחים, עמודי תאורה ועמודי השילוט ליד הרחוב. התכנון: src/shared/mall_grounds.js.
// הכול נכנס לאריחי העיר (env.geo) ולאטלס השלטים: בלי קריאות ציור נוספות, ובלי אורות (הכתמים בלילה — env.spots, כמו בפארקים).
import * as THREE from 'three';
import { K } from '../materials.js';
import { LAMP_SODIUM } from '../lamps.js';
import { FONT } from '../brands.js';
import { planMall } from '../../../shared/mall_grounds.js';
import { parkRng } from '../../../shared/parks.js';
import { PL, LAMP, C, mul, quadC, triOut, blob } from '../parks/prims.js';

const PAVE = [K.PAVERS, 0, 3, 0], STONE = [K.STONE, 0, 3, 0];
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
  // המרקם של הערוגה: דשא מנומר וארבע שורות פרחים בפסי צבע לאורך השפה. תא לכל שלישיית צבעים, משותף לכל הערוגות
  const cells = new Map();
  function bloom(tone) {
    const k = tone % TONES.length; if (cells.has(k)) return cells.get(k);
    const id = env.signBoard.cell(512, 224, (x, w, h) => {
      const r = parkRng(77 + k), dot = (px, py, q, c) => { x.fillStyle = c; x.beginPath(); x.arc(px, py, q, 0, 7); x.fill(); };
      x.fillStyle = '#3f7a31'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = ['#4c8a38', '#35692a', '#5c9a43', '#2f5f26'][i & 3]; x.fillRect(r() * w, r() * h, 3 + r() * 5, 2 + r() * 4); }
      for (let ring = 0; ring < 4; ring++) { const e = 12 + ring * 15, W = w - e * 2, H2 = h - e * 2, L = 2 * (W + H2), n = Math.round(L / 11); for (let i = 0; i < n; i++) { let d = (i / n) * L, px, py; if (d < W) { px = e + d; py = e; } else if ((d -= W) < H2) { px = w - e; py = e + d; } else if ((d -= H2) < W) { px = w - e - d; py = h - e; } else { px = e; py = h - e - (d - W); } px += (r() - 0.5) * 7; py += (r() - 0.5) * 7; const c = TONES[k][(ring + Math.floor(i / 7)) % 3]; dot(px + 1, py + 2, 5.4, 'rgba(20,45,15,.45)'); for (let p = 0; p < 4; p++) dot(px + Math.cos(p * 1.57 + i) * 2.6, py + Math.sin(p * 1.57 + i) * 2.6, 2.9, c); dot(px, py, 1.6, '#ffe9a0'); } }
    });
    cells.set(k, id); return id;
  }
  for (const s of plan) {
    const P = (u, o, up) => { const p = s.at(u, o); return [p[0], H(p[0], p[1]) + up, p[1]]; }, ang = Math.atan2(s.uz, s.ux);
    const band = (u0, u1, o0, o1, c, up = LIFT, par = PAVE) => { const m = P((u0 + u1) / 2, (o0 + o1) / 2, 0); const k = C(c); quadC(env.geo(m[0], m[2], 'ground'), P(u0, o0, up), P(u1, o0, up), P(u1, o1, up), P(u0, o1, up), k, k, k, k, par); };
    // --- השבילים: אמצע חם, שוליים כהים ופסים רוחביים בהירים שמובילים אל הדלת ---
    for (const [u, o0, o1, w] of s.path) {
      const h = w / 2, e = 0.45, big = w > 5;
      for (let a = o0; a < o1 - 0.01; a += 12) { const b = Math.min(o1, a + 12); band(u - h + e, u + h - e, a, b, big ? '#D98E62' : '#DDA27A'); for (const q of [-1, 1]) band(u + q * (h - e / 2) - e / 2, u + q * (h - e / 2) + e / 2, a, b, '#6E4A3A'); }
      if (big) for (let a = o0 + 3; a < o1 - 1; a += 5.5) band(u - h + e, u + h - e, a, a + 0.5, '#F6E7CB', LIFT + 0.012);
    }
    for (const [u0, u1, o, w] of s.walk) {
      const h = w / 2, e = 0.3, n = Math.ceil((u1 - u0) / 24), d = (u1 - u0) / n;
      for (let i = 0; i < n; i++) { const a = u0 + i * d; band(a, a + d, o - h + e, o + h - e, '#DDA27A'); for (const q of [-1, 1]) band(a, a + d, o + q * (h - e / 2) - e / 2, o + q * (h - e / 2) + e / 2, '#6E4A3A'); }
    }
    // --- ערוגה: שפת אבן מוגבהת, משטח אחד עם דשא ופרחים (תא באטלס השלטים), ושיחים כדוריים ---
    s.plots.forEach(([u, o, lu, lo, tone], bi) => {
      const c = P(u, o, 0), g = env.geo(c[0], c[2], 'walls'), y = c[1], rnd = parkRng(s.id.charCodeAt(0) * 131 + bi * 977), hu = lu / 2, ho = lo / 2, hh = 0.42, t = 0.22, st = C('#EADBBB'), sd = C('#CDBE9C');
      const q = (a, b, up) => { const p = s.at(u + a, o + b); return [p[0], y + up, p[1]]; }, mid = q(0, 0, 0), O = [[-hu, -ho], [hu, -ho], [hu, ho], [-hu, ho]], I = [[-hu + t, -ho + t], [hu - t, -ho + t], [hu - t, ho - t], [-hu + t, ho - t]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, A = O[i], B = O[j], a1 = q(...A, hh), b1 = q(...B, hh), a0 = q(...A, -0.1), b0 = q(...B, -0.1);
        quadC(g, a1, b1, q(...I[j], hh), q(...I[i], hh), st, st, st, st, STONE); triOut(g, a0, b0, b1, mid, sd, STONE); triOut(g, a0, b1, a1, mid, sd, STONE);
      }
      env.signBoard.add(bloom(tone), new THREE.PlaneGeometry(lu - t * 2 + 0.02, lo - t * 2 + 0.02).rotateX(-Math.PI / 2), mid[0], y + hh - 0.04, mid[2], -ang, [0.22, 0.03]);
      const bush = C('#3E7F36'), nb = lu * lo > 30 ? 2 : 1;
      for (let i = 0; i < nb; i++) { const k = (i + 0.5) / nb, p = lu >= lo ? q(-hu + 1.2 + (lu - 2.4) * k, (rnd() - 0.5) * Math.max(0, lo - 2.2), hh - 0.08) : q(0, -ho + 0.9 + (lo - 1.8) * k, hh - 0.08), r = 0.5 + rnd() * 0.25; blob(g, p[0], p[1], p[2], r, r * 1.1, r, rnd, mul(i % 2 ? C('#7FA63C') : bush, 0.9 + rnd() * 0.3), 5, 0.72); }
      solid(s, u - hu, u + hu, o - ho, o + ho, y, 0.75); stat.plots++;
    });
    // --- עמודי תאורה: עמוד דק וכדור אור כפול ---
    for (const [u, o] of s.lamps) {
      { const q = s.at(u, o), t = (q[0] - 2192.6) * 0.99828 - (q[1] - 1272.4) * 0.05863, w = (q[0] - 2192.6) * 0.05863 + (q[1] - 1272.4) * 0.99828; if (t > 22 && t < 128 && w > 0 && w < 12.5) continue; } // לאורך החזית הדרומית עוברים ברכב ב-m18 (ch4_police.js: AT, T0–T1): שני עמודים עמדו באמצע הנתיב, ומי שנסע ישר נתפס
      const p = P(u, o, 0), g = env.geo(p[0], p[2], 'walls'), dk = C('#1b2a4a'), gold = C('#d9a441');
      g.cyl(p[0], p[1] - 0.1, p[2], 0.12, 0.06, 3.3, 3, dk, PL, { noTop: true }); g.cyl(p[0], p[1] + 3.2, p[2], 0.16, 0.22, 0.46, 4, C('#FFE2B0'), LAMP, { noTop: true }); g.cyl(p[0], p[1] + 3.66, p[2], 0.3, 0.04, 0.18, 4, gold, PL, { noTop: true });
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

// בנייני ציון נוספים (r3-skytower, שלב 2) — כל אחד ייחודי ונראה מרחוק, בשמות בדויים:
//   מגדלי התאומים — שני מגדלי פלדה בתוכנית כוכב של 8 קצוות, נסיגות, צריחים, וגשר שמיים בקומה 30 עם רגלי V
//   מוזיאון המדע — כיפת זכוכית על תוף אבן בצפון פארק העיר, שביל מהרחוב ושלט
//   גלגל הטיילת — גלגל ענק (64 מ') על רצועת החוף; מסתובב לאט, התאים נשארים זקופים; בלילה — אורות צבעוניים על החישוק
//   מלון המפרש — מלון בצורת מפרש על אי קטן בים, עם גשר אל הטיילת, מנחת מסוקים ותורן; בלילה המפרש מואר בלבן חם ובתכלת
// הגאומטריה הקבועה — בשכבת הקירות של האריח (רמות הפירוט של העיר). רשתות משלנו: הגלגל המסתובב (+ התאים, instanced)
// והמפרש (שיידר משלו) — מוצגים רק עד ~1.8 ק"מ.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K, U } from '../materials.js';
import { normRing, wall, flatPoly } from '../buildings.js';
import { FONT } from '../brands.js';
import { EXTRA, twinCenters, starPlan } from './layout.js';
import { buildSailHotel } from '../rooms/hotel_exterior.js';

const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function upQuad(g, a, b, c, d, colr, par) {
  const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
function outQuad(g, a, b, c, d, colr, par, px, pz, inv = false) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx;
  const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2;
  if ((nx * (mx - px) + nz * (mz - pz) >= 0) !== inv) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
const bbox = (ring) => { let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity; for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); } return { minX, maxX, minZ, maxZ }; };

export function buildExtras({ world, env, ctx, safe }) {
  const byLm = new Map(), byId = new Map();
  for (const b of world.buildings || []) { if (b.lm) byLm.set(b.lm, b); byId.set(b.id, b); }
  const board = env.signBoard;
  const SIGN_EM = [0.1, 0.95];
  const parts = {};
  const sign = (title, sub, bg = '#12293a') => board.cell(1024, 220, (x2, w, h) => {
    x2.fillStyle = bg; x2.fillRect(0, 0, w, h);
    x2.strokeStyle = '#E9D6A8'; x2.lineWidth = 6; x2.strokeRect(8, 8, w - 16, h - 16);
    x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
    x2.font = `900 ${sub ? 96 : 120}px ${FONT}`; x2.fillStyle = '#F6F2E8'; x2.fillText(title, w / 2, sub ? h / 2 - 26 : h / 2 + 4);
    if (sub) { x2.font = `700 52px ${FONT}`; x2.fillStyle = '#FFD98A'; x2.fillText(sub, w / 2, h / 2 + 56); }
  });

  // ---------- מגדלי התאומים ----------
  safe('twins', () => {
    const T = EXTRA.twins;
    if (!T.ids.every((id) => byId.get(id) && byId.get(id).style === 'twin')) return null;
    const cs = twinCenters();
    const steel = col('#B9C3CC'), led = col('#E4EEFF'), ledge = col('#D3D8DC'), crown = col('#DDE3E8');
    const R = T.R;
    const tiers = [[0, 150, 1], [150, 172, 0.88], [172, 192, 0.76], [192, 207, 0.62], [207, 219, 0.48], [219, 227, 0.34]];
    const out = [];
    cs.forEach((c, i) => {
      const g = env.geo(c[0], c[1], 'walls');
      const y0 = env.H(c[0], c[1]) + 0.05;
      tiers.forEach(([ya, yb, f], k) => {
        const ring = normRing(starPlan(c[0], c[1], R * f, T.ang));
        for (let j = 0; j < ring.length; j++) {
          const a = ring[j], b = ring[(j + 1) % ring.length];
          wall(g, a, b, y0 + ya, y0 + yb - 0.6, ya, yb - 0.6, Math.max(1, Math.round(edgeLen(a, b) / 1.4)), steel, [K.CURTAIN, 7201 + i, 4.0, 3]);
          wall(g, a, b, y0 + yb - 0.6, y0 + yb, 0, 0.6, 1, led, [K.LAMP, 0, 3, 0]);
        }
        // המדף אל הנסיגה הבאה (או הגג)
        const nf = k + 1 < tiers.length ? tiers[k + 1][2] : 0;
        const inner = starPlan(c[0], c[1], R * nf, T.ang), outer = starPlan(c[0], c[1], R * f, T.ang);
        for (let j = 0; j < 16; j++) {
          const j2 = (j + 1) % 16, y = y0 + yb;
          upQuad(g, [outer[j][0], y, outer[j][1]], [outer[j2][0], y, outer[j2][1]], [inner[j2][0], y, inner[j2][1]], [inner[j][0], y, inner[j][1]], ledge, [K.ROOF, 0, 3, 0]);
        }
      });
      // הצריח: טבעות וכדורים, מחודד
      const yc = y0 + 227;
      g.cyl(c[0], yc, c[1], 2.6, 1.6, 6, 12, crown, [K.PLAIN, 0, 3, 0], { noTop: true });
      for (let k = 0; k < 5; k++) g.cyl(c[0], yc + 6 + k * 3.2, c[1], 2.0 - k * 0.3, 2.0 - k * 0.3, 0.5, 12, led, [K.LAMP, 0, 3, 0]);
      g.cyl(c[0], yc + 6, c[1], 1.2, 0.12, T.H - 233, 8, crown, [K.PLAIN, 0, 3, 0]);
      // לובי: חופת כניסה צפונה (אל הרחוב)
      g.box(c[0], y0 + 5.2, c[1] - R - 3, 9, 6, 0.4, -T.ang, col('#E2E6E9'), [K.PLAIN, 0, 3, 0], { topCol: col('#C9D6E0') });
      g.box(c[0], y0 + 5.05, c[1] - R - 3, 8.6, 5.6, 0.12, -T.ang, col('#FFF0D2'), [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
      const b = byId.get(T.ids[i]);
      const ring = normRing(b.poly);
      env.addCollider({ ...bbox(ring), h: 228, id: b.id, y0: y0 - 0.6, y1: y0 + 227 }, ring);
      out.push({ c, y0 });
    });
    // גשר השמיים (שתי קומות) ורגלי V
    const [A, B] = cs, y0 = out[0].y0, yb = y0 + T.bridgeY;
    const ux = (B[0] - A[0]) / edgeLen(A, B), uz = (B[1] - A[1]) / edgeLen(A, B), ang = Math.atan2(uz, ux);
    const g = env.geo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 'walls');
    const len = edgeLen(A, B) - 2 * R * 0.86, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    g.box(mx, yb, mz, len, 3.6, 8.4, ang, col('#AEB9C3'), [K.CURTAIN, 7203, 4.2, 1], { topCol: ledge, topPar: [K.ROOF, 0, 3, 0], bottom: true, bays: 1.4 });
    g.box(mx, yb - 0.25, mz, len, 3.0, 0.2, ang, led, [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
    for (const s of [-1, 1]) {
      const ex = mx + ux * s * (len / 2), ez = mz + uz * s * (len / 2);
      const tx = mx + ux * s * (len / 2 + 0.2), tz = mz + uz * s * (len / 2 + 0.2);
      for (const side of [-1.2, 1.2]) g.beam(mx - uz * side, yb, mz + ux * side, tx - uz * side, yb - 34, tz + ux * side, 0.9, col('#C3CBD2'), [K.PLAIN, 0, 3, 0]);
      void ex; void ez;
    }
    // שלט ליד הכניסה של המגדל המערבי
    const c0 = A;
    board.add(sign(T.name, 'מגדלי משרדים · גשר השמיים'), new THREE.PlaneGeometry(8, 1.72), c0[0] + 9, out[0].y0 + 6.4, c0[1] - R - 6.2, Math.PI, SIGN_EM);
    return true;
  });

  // ---------- מוזיאון המדע: כיפת זכוכית ----------
  safe('dome', () => {
    const b = byLm.get('dome'); if (!b) return null;
    const D = EXTRA.dome, [cx, cz] = D.C;
    const g = env.geo(cx, cz, 'walls');
    let gMax = -Infinity, gMin = Infinity; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, h = env.H(cx + Math.cos(a) * D.R, cz + Math.sin(a) * D.R); gMax = Math.max(gMax, h); gMin = Math.min(gMin, h); }
    const y0 = gMax + 0.05;
    // התוף: אבן בהירה עם פס חלונות
    g.cyl(cx, gMin - 0.6, cz, D.R + 0.4, D.R + 0.4, y0 - gMin + 0.6 + 2.2, 36, col('#E6DFD0'), [K.STONE, 0, 3, 0], { noTop: true });
    g.cyl(cx, y0 + 2.2, cz, D.R + 0.2, D.R + 0.2, D.drum - 3.2, 36, col('#C9D9E4'), [K.CURTAIN, 7301, D.drum - 3.2, 1], { noTop: true, bays: 3.2 });
    g.cyl(cx, y0 + D.drum - 1.0, cz, D.R + 0.6, D.R + 0.6, 1.0, 36, col('#ECE6DA'), [K.PLAIN, 0, 3, 0], { topCol: col('#ECE6DA') });
    g.cyl(cx, y0 + D.drum - 1.15, cz, D.R + 0.65, D.R + 0.65, 0.3, 36, col('#D8E8FF'), [K.LAMP, 0, 3, 0], { noTop: true });
    // הכיפה: רשת זכוכית (קווי רוחב ואורך)
    const nLat = 10, nLon = 32, yb = y0 + D.drum, glass = col('#A8C8DA');
    const P = (i, j) => { const th = (i / nLat) * (Math.PI / 2) * 0.96, ph = (j / nLon) * Math.PI * 2; const r = D.R * Math.cos(th); return [cx + Math.cos(ph) * r, yb + D.R * Math.sin(th) * 0.92, cz + Math.sin(ph) * r]; };
    for (let i = 0; i < nLat; i++) for (let j = 0; j < nLon; j++) {
      const a = P(i, j), b2 = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
      const v0 = (i / nLat) * D.R * 1.4, v1 = ((i + 1) / nLat) * D.R * 1.4;
      // פונה החוצה (מהמרכז)
      const nx = (a[0] + c[0]) / 2 - cx, ny = (a[1] + c[1]) / 2 - yb + 2, nz = (a[2] + c[2]) / 2 - cz;
      const ux2 = c[0] - a[0], uy2 = c[1] - a[1], uz2 = c[2] - a[2], wx2 = d[0] - b2[0], wy2 = d[1] - b2[1], wz2 = d[2] - b2[2];
      const qx = uy2 * wz2 - uz2 * wy2, qy = uz2 * wx2 - ux2 * wz2, qz = ux2 * wy2 - uy2 * wx2;
      if (qx * nx + qy * ny + qz * nz >= 0) g.quadAuto(a, b2, c, d, glass, [K.CURTAIN, 7302, 2.6, 1], [0, v0], [2, v0], [2, v1], [0, v1]);
      else g.quadAuto(a, d, c, b2, glass, [K.CURTAIN, 7302, 2.6, 1], [0, v0], [0, v1], [2, v1], [2, v0]);
    }
    // הכיפה העליונה (עין) ופנס קטן
    const top = P(nLat, 0)[1];
    g.cyl(cx, top - 0.2, cz, D.R * Math.cos(Math.PI / 2 * 0.96) + 0.6, 1.6, 1.4, 16, col('#ECE6DA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, top + 1.2, cz, 1.4, 1.4, 2.4, 12, col('#FFF2CF'), [K.LAMP, 0, 3, 0], { topCol: col('#ECE6DA') });
    // שער הכניסה צפונה, ושביל אל הרחוב
    const ex = cx, ez = cz - D.R - 2.5;
    g.box(ex, y0, ez, 14, 6, 8.5, 0, col('#ECE6DA'), [K.STONE, 0, 3, 0], { topCol: col('#DCD4C4') });
    g.box(ex, y0, ez - 3.05, 8, 0.12, 5.5, 0, col('#9FC0D2'), [K.CURTAIN, 7303, 5.5, 1], { noTop: true, bays: 2 });
    board.add(sign(D.name, 'כיפת הזכוכית · כניסה חופשית'), new THREE.PlaneGeometry(10, 2.15), ex, y0 + 6.1, ez - 3.15, Math.PI, SIGN_EM);
    const gg = env.geo(cx, cz, 'ground');
    const poi = (world.poi || []).find((p) => p.id === 'science_museum');
    if (poi) {
      const n = 16, x0 = poi.x, z0 = poi.z + 4, x1 = ex, z1 = ez - 3.5, hw = 3.2;
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const xa = x0 + (x1 - x0) * t0, za = z0 + (z1 - z0) * t0, xb = x0 + (x1 - x0) * t1, zb = z0 + (z1 - z0) * t1;
        const ya = env.H(xa, za) + 0.12, yb2 = env.H(xb, zb) + 0.12;
        upQuad(gg, [xa - hw, ya, za], [xa + hw, ya, za], [xb + hw, yb2, zb], [xb - hw, yb2, zb], col('#D9CDB4'), [K.PAVERS, 0, 3, 0]);
      }
    }
    const ring = normRing(b.poly);
    env.addCollider({ ...bbox(ring), h: D.drum + D.R, id: b.id, y0: gMin - 0.6, y1: y0 + D.drum + D.R }, ring);
    return true;
  });

  // ---------- גלגל הטיילת ----------
  safe('wheel', () => {
    const b = byLm.get('wheel'); if (!b) return null;
    const Wd = EXTRA.wheel, [cx, cz] = Wd.C, ca = Math.cos(Wd.ang), sa = Math.sin(Wd.ang);
    const L = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca]; // u — לרוחב (ציר הסיבוב), v — לאורך החוף
    const y0 = Math.max(env.H(cx, cz), 0.6) + 0.05, hy = y0 + Wd.hub, Rr = Wd.D / 2;
    const g = env.geo(cx, cz, 'walls');
    const white = col('#F1F2F0'), steel = col('#CFD5DA');
    // בסיס: רחבה ותא כרטיסים
    g.box(cx, y0 - 1, cz, 14, 22, 1.25, Wd.ang, col('#DCD3C1'), [K.STONE, 0, 3, 0]);
    const [kx, kz] = L(4, -13.5);
    g.box(kx, y0, kz, 4.5, 3, 3.2, Wd.ang, col('#E8463C'), [K.STORE, 77 + 4.5 / 16, 3.2, 0], { topCol: col('#F4F1EA') });
    // רגלי A משני הצדדים + הציר
    for (const u of [-4.6, 4.6]) {
      const [hx, hz] = L(u, 0);
      for (const v of [-10, 10]) { const [fx, fz] = L(u * 1.25, v); g.beam(fx, y0, fz, hx, hy, hz, 1.1, white, [K.PLAIN, 0, 3, 0]); }
      const [m1x, m1z] = L(u * 1.15, -5), [m2x, m2z] = L(u * 1.15, 5);
      g.beam(m1x, y0 + Wd.hub * 0.48, m1z, m2x, y0 + Wd.hub * 0.48, m2z, 0.6, white, [K.PLAIN, 0, 3, 0]);
    }
    const [a1x, a1z] = L(-5.4, 0), [a2x, a2z] = L(5.4, 0);
    g.beam(a1x, hy, a1z, a2x, hy, a2z, 1.4, steel, [K.PLAIN, 0, 3, 0]);
    // בלי התנגשות לבסיס: פארק הטיילת (funpark/grounds.js) רושם לבד את הרגליים, המנוע והמעקות, והקופסה הישנה (14×22 מ') חסמה את הדרך ברגל אל המדרגות
    // החלק המסתובב (רשת משלנו, מקומית סביב הרכזת): שני חישוקים, חישורים, אורות
    const IN = Rr - 3.7; // החישוק הפנימי: בשיא הגובה עובר מתחת לרצפת התא ולא מול החלון
    const R = new Geo(8192), N = 48, rimC = col('#F4F4F2');
    const loc = (u, ang, r) => [u, Math.sin(ang) * r, Math.cos(ang) * r]; // x=u, y/z במישור הגלגל (z לאורך החוף)
    for (const u of [-1.7, 1.7]) {
      for (let k = 0; k < N; k++) {
        const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
        const p0 = loc(u, a0, Rr), p1 = loc(u, a1, Rr);
        R.beam(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.62, rimC, [K.PLAIN, 0, 3, 0]);
        const q0 = loc(u, a0, IN), q1 = loc(u, a1, IN);
        R.beam(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], 0.3, rimC, [K.PLAIN, 0, 3, 0]);
        if (k % 2 === 0) R.beam(p0[0], p0[1], p0[2], q1[0], q1[1], q1[2], 0.18, rimC, [K.PLAIN, 0, 3, 0]);
      }
      for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, p = loc(u, a, IN); R.beam(Math.sign(u) * 2.5, Math.sin(a) * 1.9, Math.cos(a) * 1.9, p[0], p[1], p[2], 0.27, steel, [K.PLAIN, 0, 3, 0.12]); }
    }
    // צירי התאים: מוט בין שני החישוקים, ותושבת בכל צד
    for (let k = 0; k < 24; k++) { const p = loc(0, (k / 24) * Math.PI * 2, Rr); R.beam(-1.95, p[1], p[2], 1.95, p[1], p[2], 0.2, steel, [K.PLAIN, 0, 3, 0]); }
    // הרכזת: תוף אופקי, שני אוגנים עבים וכיפות
    const drum = (x0, x1, r0, r1, c, w = 0) => { for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, b = ((k + 1) / 20) * Math.PI * 2, P = (x, q, r) => [x, Math.sin(q) * r, Math.cos(q) * r]; R.quadAuto(P(x0, a, r0), P(x0, b, r0), P(x1, b, r1), P(x1, a, r1), c, [K.PLAIN, 0, 3, w]); } };
    drum(2.3, -2.3, 1.45, 1.45, col('#E9EDEF'), 0.2); for (const q of [-1, 1]) { const o = (a, b) => (q > 0 ? [b, a] : [a, b]); drum(...o(2.25 * q, 2.85 * q), 2.25, 2.25, col('#EF7A1C'), 0.4); const d = o(2.85 * q, 3.1 * q); drum(d[0], d[1], q > 0 ? 1.1 : 2.25, q > 0 ? 2.25 : 1.1, col('#1E3A70'), 0.4); const f = o(3.1 * q, 3.5 * q); drum(f[0], f[1], q > 0 ? 0.1 : 1.1, q > 0 ? 1.1 : 0.1, col('#F5B51E'), 0.5); const b0 = o(2.24 * q, 2.25 * q); drum(b0[0], b0[1], q > 0 ? 2.25 : 1.4, q > 0 ? 1.4 : 2.25, col('#EF7A1C'), 0.4); }
    const nBase = R.count; // האורות הקבועים — אחרונים: מקרוב מחליפה אותם התאורה הרצה של הפארק (funpark/rides.js)
    // אורות צבעוניים על החישוק (K.LAMP — בלילה בלבד)
    const LC = ['#FF5A5A', '#FFC23D', '#5AE0FF', '#7DFF8A', '#D07BFF', '#FFFFFF'].map((h) => col(h));
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      for (const u of [-2.1, 2.1]) { const p = loc(u, a, Rr + 0.1); R.box(p[0], p[1] - 0.22, p[2], 0.4, 0.4, 0.44, 0, LC[Math.floor(k / 4) % LC.length], [K.LAMP, 0, 3, 0]); }
    }
    const rg = R.build();
    const rim = new THREE.Mesh(rg, env.mats.facade);
    rim.name = 'beach-wheel'; rim.matrixAutoUpdate = false; rim.castShadow = true; rim.receiveShadow = false; rim.userData.tcShadowSet = true;
    // התאים (24, instanced) — תלויים מתחת לנקודה על החישוק, תמיד זקופים
    const mkCab = (hue) => { const C = new Geo(1024);
    C.box(0, -3.1, 0, 2.4, 2.6, 2.5, 0, col('#E8F0F6'), [K.CURTAIN, 7401, 2.5, 1], { topCol: hue, bottom: true, bays: 1.2 }); C.box(0, -3.3, 0, 2.5, 2.9, 0.62, 0, hue, [K.PLAIN, 0, 3, 0.3], { bottom: true });
    C.box(0, -0.6, 0, 0.25, 0.25, 0.6, 0, steel, [K.PLAIN, 0, 3, 0]);
    C.box(0, -3.25, 0, 2.2, 2.3, 0.12, 0, col('#FFF0C8'), [K.LAMP, 0, 3, 0], { noTop: true });
    return C; };
    // רשת אחת רגילה (לא instanced — בלי תוכנית שיידר נוספת): 24 עותקים של התא; בכל פריים רק המיקומים זזים (התאים זקופים)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Wd.ang);
    const tpls = ['#EF7A1C', '#1E3A70', '#F5B51E', '#129A94'].map((h) => { const g2 = mkCab(col(h)).build(); g2.applyQuaternion(q); return g2; }), tpl = tpls[0]; // הצבעים כמו בקפסולות הקרובות (funpark/parts.js)
    const NC = 24, nv = tpl.attributes.position.count;
    const cg = new THREE.BufferGeometry();
    for (const name of Object.keys(tpl.attributes)) {
      const a = tpl.attributes[name], arr = new a.array.constructor(a.array.length * NC);
      for (let k = 0; k < NC; k++) arr.set(tpls[k % 4].attributes[name].array, k * a.array.length);
      cg.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    const cpos = cg.attributes.position, base = tpl.attributes.position.array;
    cpos.setUsage(THREE.DynamicDrawUsage);
    const hub = new THREE.Vector3(cx, hy, cz);
    cg.boundingSphere = new THREE.Sphere(hub.clone(), Rr + 6);
    const cabins = new THREE.Mesh(cg, env.mats.facade);
    cabins.name = 'beach-wheel-cabins'; cabins.castShadow = false; cabins.receiveShadow = false; cabins.userData.tcShadowSet = true;
    cabins.matrixAutoUpdate = false;
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), rx = new THREE.Matrix4();
    const set = (th) => {
      // החישוק: סיבוב סביב הציר (u בעולם), מסביב לרכזת
      m.compose(hub, q, s1).multiply(rx.makeRotationX(th));
      rim.matrix.copy(m); rim.matrixWorldNeedsUpdate = true;
      const P = cpos.array;
      for (let k = 0; k < NC; k++) {
        const a = (k / NC) * Math.PI * 2 - th; // אותו כיוון כמו החישוק (RotX)
        v.set(0, Math.sin(a) * Rr, Math.cos(a) * Rr).applyQuaternion(q).add(hub);
        const o = k * nv * 3;
        for (let i = 0; i < nv * 3; i += 3) { P[o + i] = base[i] + v.x; P[o + i + 1] = base[i + 1] + v.y; P[o + i + 2] = base[i + 2] + v.z; }
      }
      cpos.needsUpdate = true;
    };
    set(0);
    parts.wheel = { rim, cabins, set, x: cx, z: cz, r: Rr, drawn: NaN, nBase, ride: { th: 0, y: hy, own: false, near: false, lights: false } }; // ride — הפארק מסובב (r8-park)
    return true;
  });

  // ---------- מלון המפרש (r4-inside-towers: city/rooms/hotel_*.js — חוץ, לובי, גשר ואי) ----------
  safe('sail', () => {
    if (!(world.poi || []).some((p) => p.id === 'sail_hotel')) return null; // רק כשהנתונים כוללים את שלב 2
    parts.hotel = buildSailHotel({ env, ctx });
    return true;
  });

  const group = new THREE.Group();
  group.name = 'skytower-extras';
  if (parts.wheel) { group.add(parts.wheel.rim); group.add(parts.wheel.cabins); }
  if (parts.hotel) for (const m of parts.hotel.meshes) group.add(m);
  return {
    group,
    wheel: () => (parts.wheel ? parts.wheel.ride : null),
    frame(night, t, cam) {
      const px = cam ? cam.x : 0, pz = cam ? cam.z : 0;
      if (parts.wheel) {
        const W = parts.wheel, d = Math.hypot(px - W.x, pz - W.z);
        const on = d < 1800;
        W.rim.visible = on; W.cabins.visible = on && d < 1200 && !W.ride.near; // near — הקפסולות המפורטות מצוירות בפארק
        if (W.lit !== W.ride.lights) { W.lit = W.ride.lights; W.rim.geometry.setDrawRange(0, W.lit ? W.nBase : Infinity); }
        // סיבוב אחד ב-5 דקות. מרחוק — רק כשהשפה זזה יותר משליש פיקסל בערך
        if (on) { const base = (t / 300) * Math.PI * 2; if (W.ride.own) { W.th = W.ride.show ?? W.ride.th; W.off = W.th - base; } else W.ride.th = W.th = base + (W.off || 0); if (!(Math.abs(W.th - W.drawn) * W.r < d * 3e-4)) { W.drawn = W.th; W.set(W.th); } }
      }
      if (parts.hotel) parts.hotel.frame(night, t, cam);
    },
    state: () => ({ wheel: !!parts.wheel, wheelAngle: parts.wheel ? parts.wheel.th || 0 : null, wheelVisible: parts.wheel ? parts.wheel.rim.visible : null, sail: !!parts.hotel, sailVisible: parts.hotel ? parts.hotel.meshes[2].visible : null, hotel: parts.hotel ? parts.hotel.state() : null }),
  };
}

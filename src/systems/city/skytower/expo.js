// היכל התערוכות של טורבו סיטי (r3-skytower, בהוראת המתאם) — במגרש של האצטדיון מגרסה 1 (המזהה הפנימי נשאר 'stadium').
// מרכז תערוכות רכב: אולם סגלגל עם חזית זכוכית, גג קשתי ענק עם צלעות ופס חלונות גג, רחבת כניסה מול השדרה עם חופה,
// שלט מואר, רכבים מוצגים על במות עגולות, ודגלי יצרנים בדויים. בלי קבוצות, בלי לוחות תוצאות ובלי קהל.
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { normRing, wall } from '../buildings.js';
import { FONT } from '../brands.js';

const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function upQuad(g, a, b, c, d, colr, par) {
  const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
const MAKERS = [['טורבו', '#0E3A5C', '#F5B700'], ['מגה־מוטורס', '#C8312B', '#FFFFFF'], ['ברק', '#1E1E24', '#62C8F4'], ['אופק', '#1F7A5A', '#FFFFFF'], ['סער', '#F2F2EE', '#C8312B'], ['נחשון', '#3B2A6E', '#FFD98A']];

export function buildExpo({ world, env }) {
  const b = (world.buildings || []).find((q) => q.poi === 'stadium');
  if (!b) return null;
  const ring = normRing(b.poly);
  let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length;
  const g = env.geo(cx, cz, 'walls');
  const y0 = env.H(cx, cz) + 0.05;
  const WH = 14, RH = 30; // גובה הקיר, גובה הגג מעל הקיר
  const n = ring.length;
  const at = (k, s) => { const p = ring[((k % n) + n) % n]; return [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]; };
  // הכיוון אל השדרה (המקום של ה-POI)
  const poi = (world.poi || []).find((p) => p.id === 'stadium');
  const fa = poi ? Math.atan2(poi.z - cz, poi.x - cx) : 0;
  // הקיר: בסיס אבן, זכוכית, פס אור
  for (let k = 0; k < n; k++) {
    const a = ring[k], c = ring[(k + 1) % n], L = edgeLen(a, c);
    wall(g, a, c, y0 - 0.6, y0 + 1.2, -0.6, 1.2, 1, col('#BFB6A6'), [K.STONE, 0, 3, 0]);
    wall(g, a, c, y0 + 1.2, y0 + WH - 1.2, 1.2, WH - 1.2, Math.max(1, Math.round(L / 2.4)), col('#BFD3E0'), [K.CURTAIN, 7601, 6.4, 1]);
    wall(g, a, c, y0 + WH - 1.2, y0 + WH - 0.4, 0, 0.8, 1, col('#ECEFF1'), [K.PLAIN, 0, 3, 0]);
    wall(g, a, c, y0 + WH - 0.4, y0 + WH, 0, 0.4, 1, col('#D6E8FF'), [K.LAMP, 0, 3, 0]);
  }
  // הגג: קליפה סגלגלה (טבעות), פס חלונות גג, וצלעות
  const NR = 9, prof = (s) => y0 + WH + RH * Math.sqrt(Math.max(0, 1 - s * s));
  const roofC = col('#E6EAED'), skyl = col('#A9C6D8');
  for (let r = 0; r < NR; r++) {
    const s0 = 1 - r / NR, s1 = 1 - (r + 1) / NR;
    const glassBand = r === 5;
    for (let k = 0; k < n; k++) {
      const A = at(k, s0), B = at(k + 1, s0), C = at(k + 1, s1), D = at(k, s1);
      upQuad(g, [A[0], prof(s0), A[1]], [B[0], prof(s0), B[1]], [C[0], prof(s1), C[1]], [D[0], prof(s1), D[1]], glassBand ? skyl : roofC, glassBand ? [K.CURTAIN, 7602, 3, 1] : [K.METAL, 0, 3, 0]);
    }
  }
  for (let k = 0; k < n; k += 2) {
    for (let r = 0; r < NR; r++) {
      const s0 = 1 - r / NR, s1 = 1 - (r + 1) / NR, A = at(k, s0), D = at(k, s1);
      g.beam(A[0], prof(s0) + 0.35, A[1], D[0], prof(s1) + 0.35, D[1], 0.7, col('#C9CED3'), [K.PLAIN, 0, 3, 0]);
    }
  }
  // פס אור בשפת הגג ונורה בראש
  g.cyl(cx, prof(0) - 0.2, cz, 6, 6, 1.0, 16, col('#ECEFF1'), [K.PLAIN, 0, 3, 0], { topCol: col('#ECEFF1') });
  g.cyl(cx, prof(0) + 0.8, cz, 6.1, 6.1, 0.3, 16, col('#D6E8FF'), [K.LAMP, 0, 3, 0], { noTop: true });
  // הרחבה והחופה מול השדרה
  let rr = 0; for (const p of ring) rr = Math.max(rr, (p[0] - cx) * Math.cos(fa) + (p[1] - cz) * Math.sin(fa));
  const ex = cx + Math.cos(fa) * rr, ez = cz + Math.sin(fa) * rr, ang = fa + Math.PI / 2;
  const ox = Math.cos(fa), oz = Math.sin(fa); // החוצה
  const gg = env.geo(ex, ez, 'ground');
  const P = (u, v) => [ex + ox * u + Math.cos(ang) * v, ez + oz * u + Math.sin(ang) * v];
  {
    const a = P(-4, -42), b2 = P(-4, 42), c = P(34, 42), d = P(34, -42), y = y0 + 0.12;
    upQuad(gg, [a[0], y, a[1]], [b2[0], y, b2[1]], [c[0], y, c[1]], [d[0], y, d[1]], col('#D9D2C2'), [K.PAVERS, 0, 3, 0]);
  }
  const [kx, kz] = P(9, 0);
  g.box(kx, y0 + 9.5, kz, 40, 22, 0.9, ang, col('#ECEFF1'), [K.PLAIN, 0, 3, 0], { topCol: col('#DDE2E6'), bottom: true });
  g.box(kx, y0 + 9.35, kz, 39, 21, 0.15, ang, col('#FFF2D6'), [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
  for (const v of [-18, -6, 6, 18]) { const [px, pz] = P(19.5, v); g.cyl(px, y0, pz, 0.45, 0.45, 9.5, 12, col('#D6DADD'), [K.PLAIN, 0, 3, 0]); }
  // השלט המואר מעל החופה
  const board = env.signBoard;
  const cell = board.cell(1024, 200, (x2, w, h) => {
    x2.fillStyle = '#0B1E2D'; x2.fillRect(0, 0, w, h);
    x2.fillStyle = '#62C8F4'; x2.fillRect(0, h - 16, w, 8);
    x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
    x2.font = `900 104px ${FONT}`; x2.fillStyle = '#FFE6A6'; x2.fillText('היכל התערוכות', w / 2, h / 2 - 18);
    x2.font = `700 44px ${FONT}`; x2.fillStyle = '#E8F1F6'; x2.fillText('תערוכת הרכב של טורבו סיטי', w / 2, h / 2 + 58);
  });
  const [sx, sz] = P(20.2, 0);
  board.add(cell, new THREE.PlaneGeometry(30, 5.9), sx, y0 + 10.6, sz, Math.atan2(ox, oz), [0.15, 1.0]);
  // רכבים מוצגים על במות עגולות (צורה פשוטה: גוף, תא, גלגלים)
  const CAR = ['#C8312B', '#F5B700', '#1F5FD1', '#F2F2EE', '#1E1E24', '#1F7A5A'];
  const car = (x, z, a, c) => {
    g.cyl(x, y0, z, 3.4, 3.4, 0.45, 20, col('#E4E1DA'), [K.STONE, 0, 3, 0], { topCol: col('#3A3F44') });
    g.cyl(x, y0 + 0.3, z, 3.45, 3.45, 0.12, 20, col('#D6E8FF'), [K.LAMP, 0, 3, 0], { noTop: true });
    const yb = y0 + 0.45, ca = Math.cos(a), sa = Math.sin(a);
    g.box(x, yb + 0.35, z, 4.5, 1.85, 0.7, a, col(c), [K.PLAIN, 0, 3, 0]);
    g.box(x - ca * 0.3, yb + 1.05, z - sa * 0.3, 2.3, 1.6, 0.6, a, col('#22303A'), [K.GLASS, 0, 3, 0], { topCol: col(c) });
    for (const u of [-1.45, 1.45]) for (const v of [-0.85, 0.85]) g.box(x + ca * u - sa * v, yb, z + sa * u + ca * v, 0.75, 0.3, 0.75, a, col('#151719'), [K.PLAIN, 0, 3, 0]);
  };
  [[26, -32], [26, -20], [26, 20], [26, 32], [2, -32], [2, 32]].forEach(([u, v], i) => { const [x, z] = P(u, v); car(x, z, ang + 0.6 * (i % 2 ? 1 : -1), CAR[i]); });
  // דגלי היצרנים (בדויים) לאורך הרחבה
  MAKERS.forEach(([name, bg, fg], i) => {
    const flag = board.cell(256, 384, (x2, w, h) => {
      x2.fillStyle = bg; x2.fillRect(0, 0, w, h);
      x2.fillStyle = fg; x2.fillRect(0, h - 40, w, 14);
      x2.save(); x2.translate(w / 2, h / 2 - 10); x2.rotate(-Math.PI / 2);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.font = `900 ${name.length > 6 ? 58 : 78}px ${FONT}`; x2.fillStyle = fg;
      x2.fillText(name, 0, 0); x2.restore();
    });
    for (const side of [-1, 1]) {
      const [x, z] = P(32, side * (8 + i * 5.5));
      g.cyl(x, y0, z, 0.1, 0.07, 12, 6, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
      board.add(flag, new THREE.PlaneGeometry(1.6, 2.4), x + ox * 0.15, y0 + 10.2, z + oz * 0.15, Math.atan2(ox, oz), [0.1, 0.5]);
    }
  });
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  env.addCollider({ minX, maxX, minZ, maxZ, h: WH + RH, id: b.id, y0: y0 - 0.6, y1: y0 + WH + RH }, ring);
  return { x: cx, z: cz, entrance: [ex, ez] };
}

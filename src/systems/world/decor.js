// תפאורה טבעית (r4-gfx-nature): סלעים, פרחים, גידולים בשדות, חוף — כל הסוגים מצוירים ברשת הצמחייה המשותפת
// ("שליפת קודקודים", vegetation.js) — אפס קריאות ציור נוספות. כאן: הגאומטריה של כל סוג, ומה עומד איפה (דטרמיניסטי, לפי בלוק).
//
// DECOR_KINDS — { id, shadow: מטיל צל ב-medium/high, r: חלק מטווח התפאורה (1 = כל הטווח; קטן — פריטים קטנים) }
// buildDecorGeometries() — BufferGeometry לכל סוג, באותו סדר (Builder מ-trees.js; עד 114 קודקודים = 38 משולשים = מופע אחד;
//   כל 38 משולשים נוספים — עוד מופע מהמכסה). צבע הקודקוד × צבע המופע; aSway — 0 נייח, 1 מתנדנד ברוח.
// createDecor({ world, masks, hash, groundY }).block(bx, bz, SB, push) — push(kind, x, y, z, scale, rotY, r, g, b) לכל פריט בבלוק
//   [bx*SB, (bx+1)*SB) (הצבע ליניארי). נקרא פעם אחת לבלוק של 128 מ', עד 2 בלוקים בפריים — עד ~2 מ"ש.
// סוג צפוף (חיטה, ירק, כרם, מטע) מוגדר פעמיים-שלוש עם r שונה ואותה גאומטריה: מקרוב כל השורות, ומרחוק הן מתדללות
// בהדרגה — כך המכסה של low (‏420 חתיכות) מספיקה, ואין "קו" שבו השדה נגמר.
import { inNorth, northField, northLevel } from '../../shared/north.js';
import * as THREE from 'three';
import { Builder, CELL, cellUV, UV_BLOOM, UV_SPIKE } from './trees.js';
import { heightAt, isWater, coastSigned, noise2 } from '../../shared/terrain.js';
import { NB, MAP } from './masks.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const col = (h) => new THREE.Color(h);
const mul = (c, k) => new THREE.Color(c.r * k, c.g * k, c.b * k);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- אבני בניין ----------
// משולש שטוח (פאה חדה). הנורמל מוטה מעט למעלה — אור שמיים גם בצד המוצל
function tri(b, p, q, r, c0, c1 = c0, c2 = c0, up = 0.35, sway = 0) {
  const n = V(0, 0, 0).subVectors(q, p).cross(V(0, 0, 0).subVectors(r, p)).normalize();
  n.addScaledVector(UP, up).normalize();
  b.tri(p, q, r, n, n, n, c0, c1, c2, sway, sway, sway);
}
// מרובע (p0..p3 בסדר היקפי, נגד השעון מבחוץ); cA — הצבע של p0,p1 (למטה), cB — של p2,p3
function quad(b, p0, p1, p2, p3, cA, cB = cA, up = 0.35, sway = 0) {
  tri(b, p0, p1, p2, cA, cA, cB, up, sway);
  tri(b, p0, p2, p3, cA, cB, cB, up, sway);
}
// תיבה בלי תחתית (10 משולשים): מרכז הבסיס, מידות, סיבוב; הצדדים כהים יותר למטה
function box(b, x, y, z, sx, sy, sz, c, { rot = 0, lo = 0.62, top = c, low = null } = {}) {
  const C = Math.cos(rot), S = Math.sin(rot);
  const P = (u, v, w) => V(x + (u * C + w * S) * sx / 2, y + v * sy, z + (-u * S + w * C) * sz / 2);
  const k = [[-1, 1], [1, 1], [1, -1], [-1, -1]], cl = low || mul(c, lo);
  for (let i = 0; i < 4; i++) { const [a, d] = k[i], [e, f] = k[(i + 1) % 4]; quad(b, P(a, 0, d), P(e, 0, f), P(e, 1, f), P(a, 1, d), cl, c); }
  quad(b, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), top, top, 0.8);
}
// מוט דק (רצועה אחת או שתיים מוצלבות)
function pole(b, p, q, w, c0, c1 = c0, cross = true) {
  const d = V(0, 0, 0).subVectors(q, p).normalize();
  const ref = Math.abs(d.y) < 0.9 ? UP : V(1, 0, 0);
  const s = V(0, 0, 0).crossVectors(d, ref).normalize().multiplyScalar(w / 2), t = V(0, 0, 0).crossVectors(d, s).normalize().multiplyScalar(w / 2);
  for (const k of cross ? [s, t] : [s]) quad(b, p.clone().sub(k), p.clone().add(k), q.clone().add(k), q.clone().sub(k), c0, c1, 0.6);
}
// כרטיס מסוג תא באטלס: מרכז, שני חצאי צירים (a1 לרוחב, a2 לגובה), צבע למטה ולמעלה, נורמל; base < 1 — צר למטה (מניפה)
function card(b, c, a1, a2, cell, c0, c1, n, s0 = 0, s1 = 0, base = 1, u0 = 0.02, u1 = 0.98) {
  const q = [[-base, -1], [base, -1], [1, 1], [-1, 1]].map(([x, y]) => c.clone().addScaledVector(a1, x).addScaledVector(a2, y));
  const uv = [cellUV(cell, u0, 0.02), cellUV(cell, u1, 0.02), cellUV(cell, u1, 0.98), cellUV(cell, u0, 0.98)];
  b.tri(q[0], q[1], q[2], n, n, n, c0, c0, c1, s0, s0, s1, uv[0], uv[1], uv[2]);
  b.tri(q[0], q[2], q[3], n, n, n, c0, c1, c1, s0, s1, s1, uv[0], uv[2], uv[3]);
}
// כרטיס עומד על הקרקע: מקום הבסיס, כיוון הרוחב, רוחב, גובה, הטיה
function stand(b, x, z, a, w, h, cell, c0, c1, { lean = 0, y = -0.05, sway = 0.6, base = 1 } = {}) {
  const ox = -Math.sin(a), oz = Math.cos(a);
  const up = V(ox * lean * 0.5, h / 2, oz * lean * 0.5);
  card(b, V(x + up.x, y + up.y, z + up.z), V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2), up, cell, c0, c1, V(ox * 0.3, 1, oz * 0.3).normalize(), 0, sway, base);
}

// ---------- סלעים ----------
// לוח סלע: מצולע לא סדיר עם צד כהה למטה ופנים עליונות בהירות (‏3n-2 משולשים). הצבע אפור-לבן: הגוון מהמופע
const W = col('#FFFFFF');
function slab(b, rnd, x, z, y0, y1, rx, rz, n, { inset = 0.82, tilt = 0.12, rot = rnd() * 6.28, lo = 0.42 } = {}) {
  const lower = [], upper = [], tx = (rnd() - 0.5) * tilt, tz = (rnd() - 0.5) * tilt;
  for (let i = 0; i < n; i++) {
    const a = rot + (i + (rnd() - 0.5) * 0.55) / n * Math.PI * 2, k = 0.82 + rnd() * 0.36;
    const ux = Math.cos(a) * rx * k, uz = Math.sin(a) * rz * k, q = inset + (rnd() - 0.5) * 0.14;
    lower.push(V(x + ux, y0, z + uz));
    upper.push(V(x + ux * q, y1 + ux * tx + uz * tz + (rnd() - 0.5) * 0.1 * (y1 - y0), z + uz * q));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, f = 0.76 + rnd() * 0.36;
    quad(b, lower[j], lower[i], upper[i], upper[j], mul(W, lo * f), mul(W, 0.82 * f), 0.25);
  }
  const t = 0.98 + rnd() * 0.12;
  for (let i = 1; i + 1 < n; i++) tri(b, upper[0], upper[i + 1], upper[i], mul(W, t), mul(W, t * 0.95), mul(W, t * 1.04), 0.5);
}
// אבן קטנה חצי־קבורה (n משולשים)
function stone(b, rnd, x, z, r, h, n = 5) {
  const top = V(x + (rnd() - 0.5) * r * 0.6, h, z + (rnd() - 0.5) * r * 0.6), a0 = rnd() * 6.28, ring = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i + (rnd() - 0.5) * 0.5) / n * Math.PI * 2, k = r * (0.8 + rnd() * 0.4); ring.push(V(x + Math.cos(a) * k, -0.08, z + Math.sin(a) * k)); }
  const t = 0.92 + rnd() * 0.2;
  for (let i = 0; i < n; i++) tri(b, ring[(i + 1) % n], ring[i], top, mul(W, 0.5), mul(W, 0.5), mul(W, t), 0.55);
}
// שני לוחות זה על זה + אבן: ‏16 + 16 + 5 = 37
function rockSlabs(seed) {
  const b = new Builder(), r = rng(seed);
  slab(b, r, 0, 0, -0.55, 0.42, 1.15, 0.9, 6, { inset: 0.9 });
  slab(b, r, -0.16 + r() * 0.2, 0.05, 0.36, 0.86, 0.86, 0.64, 6, { inset: 0.78, lo: 0.36 });
  stone(b, r, 1.25, 0.5, 0.34, 0.24);
  return b.geometry();
}
// גוש אחד זקוף ומחודד + לוח נמוך לידו + אבנים: ‏19 + 13 + 5 = 37
function rockCrag(seed) {
  const b = new Builder(), r = rng(seed);
  slab(b, r, 0, 0, -0.6, 1.15, 0.95, 0.8, 7, { inset: 0.62, tilt: 0.45 });
  slab(b, r, 0.95, 0.35, -0.5, 0.42, 0.72, 0.6, 5, { inset: 0.8, tilt: 0.25 });
  stone(b, r, -1.05, 0.6, 0.36, 0.28);
  return b.geometry();
}
// קבוצת אבנים מפוזרת ברדיוס ~1.3 מ': ‏2 × 10 + 3 × 6 = 38
function rockScatter(seed) {
  const b = new Builder(), r = rng(seed);
  slab(b, r, -0.35, 0.1, -0.3, 0.34, 0.46, 0.38, 4, { inset: 0.75, tilt: 0.3 });
  slab(b, r, 0.6, -0.35, -0.3, 0.22, 0.36, 0.3, 4, { inset: 0.75, tilt: 0.3 });
  stone(b, r, 0.35, 0.65, 0.24, 0.17, 6); stone(b, r, -1.05, -0.5, 0.2, 0.15, 6); stone(b, r, 1.25, 0.4, 0.16, 0.1, 6);
  return b.geometry();
}
// מדרגת סלע לאורך קו הגובה: ‏x — לאורך (6 מ'), ‏+z — במורד. חזית בשתי שכבות עם סדק כהה, וגג שנכנס למדרון: ‏6 × 6 = 36
function rockLedge(seed) {
  const b = new Builder(), r = rng(seed), N = 6, rows = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = (u - 0.5) * 6.2, e = Math.pow(Math.sin(Math.PI * (0.06 + u * 0.88)), 0.5), z0 = 0.55 + (r() - 0.5) * 0.55, h = (0.62 + r() * 0.34) * e;
    rows.push([V(x, -0.75, z0 + 0.12), V(x + (r() - 0.5) * 0.3, h * 0.5 - 0.06, z0), V(x, h * 0.55, z0 - 0.2), V(x + (r() - 0.5) * 0.3, h, z0 - 0.26 - r() * 0.15), V(x, h * 0.75 - 0.05, -1.35 - r() * 0.7)]);
  }
  for (let i = 0; i < N; i++) {
    const A = rows[i], B = rows[i + 1], f = 0.78 + r() * 0.34;
    quad(b, A[0], B[0], B[1], A[1], mul(W, 0.42 * f), mul(W, 0.86 * f), 0.25);
    quad(b, A[2], B[2], B[3], A[3], mul(W, 0.36 * f), mul(W, 0.95 * f), 0.25);
    quad(b, A[3], B[3], B[4], A[4], mul(W, 1.05 * f), mul(W, 0.86 * f), 0.5);
  }
  return b.geometry();
}

// ---------- צמחי בר ----------
// גוש עשב גבוה: ‏19 כרטיסי גבעולים בעיגול ברדיוס R; הבסיס כהה
function bladeClump(seed, R, w, h, c0, c1, { lean = 0.3, n = 19, sway = 0.7 } = {}) {
  const b = new Builder(), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963, d = Math.sqrt((i + 0.4) / n) * R, k = 0.7 + r() * 0.5, f = 0.88 + r() * 0.24;
    stand(b, Math.cos(a) * d, Math.sin(a) * d, r() * 3.14, w * (0.85 + r() * 0.4), h * k, CELL.BLADES, mul(c0, f), mul(c1, f), { lean: (r() - 0.5) * lean * 2, sway, y: -0.12 * h, base: 0.42 });
  }
  return b.geometry();
}
// כתם פרחים: ‏4 כרטיסי עלים, 4 צרורות ו-11 ראשי פרחים: ‏8 + 8 + 22 = 38 (תורמוס: ‏16 + 22)
function flowerPatch(seed, petal, { h = 0.3, spike = false, leaf = '#6E9A45' } = {}) {
  const b = new Builder(), r = rng(seed), g = col(leaf), p = col(petal);
  const nb = spike ? 8 : 4;
  for (let i = 0; i < nb; i++) {
    const a = i * 2.399963, d = 0.15 + Math.sqrt(i / nb) * 0.75;
    stand(b, Math.cos(a) * d, Math.sin(a) * d, r() * 3.14, 0.75, h * (0.8 + r() * 0.35), CELL.BLADES, mul(g, 0.6), mul(g, 1.1), { lean: (r() - 0.5) * 0.5, sway: 0.3, base: 0.5 });
  }
  if (spike) { // תורמוס: שיבולי פרחים זקופות
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399963 + 1, d = Math.sqrt((i + 0.3) / 11) * 0.85, H = h * (1.25 + r() * 0.5), x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.078, q = r() * 3.14;
      // (r8-beauty) שיבולת מצוירת באטלס (UV_SPIKE) במקום מעוין חלק — אותם 2 משולשים
      const u = V(Math.cos(q) * w, 0, Math.sin(q) * w), k = 0.85 + r() * 0.3, y0 = h * 0.22, y1 = H + 0.08, le = (r() - 0.5) * 0.12;
      const P = [V(x - u.x, y0, z - u.z), V(x + u.x, y0, z + u.z), V(x + u.x + le, y1, z + u.z), V(x - u.x + le, y1, z - u.z)], c0 = mul(p, 0.8 * k), c1 = mul(p, 1.45 * k), U = UV_SPIKE;
      b.tri(P[0], P[1], P[2], UP, UP, UP, c0, c0, c1, 0.2, 0.2, 0.4, U[0], U[1], U[2]);
      b.tri(P[0], P[2], P[3], UP, UP, UP, c0, c1, c1, 0.2, 0.4, 0.4, U[0], U[2], U[3]);
    }
    return b.geometry();
  }
  // 4 צמחים זקופים (כרטיסים עומדים: עלים ירוקים ופרחים) ו-11 ראשי פרח בודדים, בגבהים שונים
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.5 + r() * 0.6, d = 0.4 + r() * 0.35, k = 0.9 + r() * 0.2;
    stand(b, Math.cos(a) * d, Math.sin(a) * d, a + 0.8 + r(), 0.62, h * 1.5, CELL.FLOWER, mul(p, 0.85 * k), mul(p, 1.12 * k), { lean: (r() - 0.5) * 0.3, sway: 0.3, y: -0.1 });
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399963 + 0.7, d = Math.sqrt((i + 0.3) / 11) * 1.05, x = Math.cos(a) * d, z = Math.sin(a) * d, y = h * (0.5 + r() * 0.5), q = r() * 6.28, w = 0.13 + r() * 0.05, k = 0.9 + r() * 0.25;
    const e = (j) => V(x + Math.cos(q + j * 1.571) * w, y + (j % 2 ? 0.05 : 0.005), z + Math.sin(q + j * 1.571) * w);
    const E = [e(0), e(1), e(2), e(3)], c0 = mul(p, k), c1 = mul(p, 1.25 * k), U = UV_BLOOM;
    b.tri(E[0], E[1], E[2], UP, UP, UP, c0, c1, c0, 0.3, 0.3, 0.3, U[0], U[1], U[2]);
    b.tri(E[0], E[2], E[3], UP, UP, UP, c0, c0, c1, 0.3, 0.3, 0.3, U[0], U[2], U[3]);
  }
  return b.geometry();
}
// גוש עלים + כרטיסים: ליבה (אוקטהדרון, 8) ו-n כרטיסים (2 כל אחד). cells — רשימת [תא, צבע, משקל אור]
function leafBall(b, r, c, s, n, pick, core, { size = 1, sway = 0.35, up = 0.9, lowDark = 0.5, span = 1.55, deep = 0.7 } = {}) {
  const ax = [V(s.x, 0, 0), V(0, 0, s.z), V(-s.x, 0, 0), V(0, 0, -s.z)].map((v) => v.multiplyScalar(0.8).add(c)), T = V(c.x, c.y + s.y * 0.8, c.z), D = V(c.x, c.y - s.y * deep, c.z);
  const uv = [cellUV(CELL.SOLID, 0.1, 0.55), cellUV(CELL.SOLID, 0.6, 0.55), cellUV(CELL.SOLID, 0.35, 0.95)];
  const nn = (p) => V(p.x - c.x, (p.y - c.y) * 1.2, p.z - c.z).normalize().addScaledVector(UP, up).normalize();
  for (let i = 0; i < 4; i++) {
    const A = ax[i], B = ax[(i + 1) % 4];
    b.tri(B, A, T, nn(B), nn(A), nn(T), mul(core, 0.62), mul(core, 0.62), mul(core, 0.9), sway, sway, sway, uv[0], uv[1], uv[2]);
    b.tri(A, B, D, nn(A), nn(B), nn(D), mul(core, 0.62), mul(core, 0.62), mul(core, 0.55), sway, sway, sway, uv[0], uv[1], uv[2]);
  }
  for (let i = 0; i < n; i++) {
    const [cell, cc] = pick(i), y = 1 - span * (i + 0.5) / n, q = Math.sqrt(1 - y * y), a = i * 2.399963 + r() * 0.5;
    const d = V(Math.cos(a) * q, y, Math.sin(a) * q), p = d.clone().multiply(s).multiplyScalar(0.8 + r() * 0.15).add(c);
    const N = d.clone().add(V(r() - 0.5, r() * 0.6, r() - 0.5)).normalize(), t1 = V(0, 0, 0).crossVectors(N, Math.abs(N.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), t2 = V(0, 0, 0).crossVectors(t1, N).normalize();
    const h = size * (0.42 + r() * 0.14) * (0.62 + 0.38 * smooth(-0.35, 0.35, y)), k = lowDark + (1.08 - lowDark) * smooth(-0.7, 0.8, y);
    card(b, p, t1.multiplyScalar(h), t2.multiplyScalar(h), cell, mul(cc, k * 0.88), mul(cc, k * 1.08), nn(p), sway, sway);
  }
}
// כרית קוצנית / מלוח / מרווה (הגוון מהמופע): ‏8 + 15 כרטיסים = 38
function cushion() {
  const b = new Builder(), r = rng(31), a = col('#FFFFFF');
  leafBall(b, r, V(0, 0.2, 0), V(0.72, 0.42, 0.68), 15, () => [CELL.SMALL, a], mul(a, 0.8), { size: 0.78, sway: 0.1, up: 1 });
  return b.geometry();
}
// שיח פורח (הרדוף, בוגנוויליה): כיפה ירוקה שיושבת על הקרקע (12), ו-13 כרטיסים מסביב — כולם עלים ופרחים יחד (26) = 38
function flowerBush(seed, petal, leaf = '#4F7F36') {
  const b = new Builder(), r = rng(seed), g = col(leaf), p = col(petal);
  const ring = (y, rad, t) => Array.from({ length: 4 }, (_, i) => V(Math.cos(i * 1.571 + t) * rad, y, Math.sin(i * 1.571 + t) * rad));
  const lo = ring(-0.12, 0.6, 0.3), mi = ring(0.62, 0.66, 0.5), T = V(0, 1.12, 0), uv = [cellUV(CELL.SOLID, 0.08, 0.55), cellUV(CELL.SOLID, 0.58, 0.55), cellUV(CELL.SOLID, 0.33, 0.95), cellUV(CELL.SOLID, 0.83, 0.95)];
  const nn = (q) => V(q.x, q.y * 0.5, q.z).normalize().addScaledVector(UP, 0.8).normalize();
  const c = [mul(g, 0.5), mul(g, 0.8), mul(g, 1.0)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.tri(lo[j], lo[i], mi[i], nn(lo[j]), nn(lo[i]), nn(mi[i]), c[0], c[0], c[1], 0.05, 0.05, 0.25, uv[0], uv[1], uv[2]);
    b.tri(lo[j], mi[i], mi[j], nn(lo[j]), nn(mi[i]), nn(mi[j]), c[0], c[1], c[1], 0.05, 0.25, 0.25, uv[0], uv[2], uv[3]);
    b.tri(mi[j], mi[i], T, nn(mi[j]), nn(mi[i]), nn(T), c[1], c[1], c[2], 0.25, 0.25, 0.35, uv[0], uv[1], uv[2]);
  }
  for (let i = 0; i < 13; i++) { // כיפה אחידה: מהקרקע ועד הראש, בכל הכיוונים
    const y = 0.97 - 0.92 * (i / 12), q = Math.sqrt(1 - y * y), a = i * 2.399963 + r() * 0.4, d = V(Math.cos(a) * q, y, Math.sin(a) * q);
    const pt = V(d.x * 0.78, 0.2 + d.y * 0.92, d.z * 0.78), N = d.clone().add(V(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(0.7)).normalize();
    const t1 = V(0, 0, 0).crossVectors(N, Math.abs(N.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), t2 = V(0, 0, 0).crossVectors(t1, N).normalize(), h = 0.4 + r() * 0.1, k = 0.72 + 0.36 * y;
    card(b, pt, t1.multiplyScalar(h), t2.multiplyScalar(h), CELL.FLOWER, mul(p, k * 0.9), mul(p, k * 1.08), nn(pt), 0.3, 0.3);
  }
  return b.geometry();
}
// צבר: ‏11 כפות (‏6 משולשים) + 10 פירות = 76
function cactus() {
  const b = new Builder(), r = rng(8), g = col('#7F9C5C'), fr = [col('#D8492F'), col('#E58A2E')];
  const pads = [[0, 0, 0, 0.2, 0], [0.5, 0, 0.2, 1.1, 0.25], [-0.5, 0, -0.1, -0.5, -0.25]], tips = [];
  const pad = (x, y, z, a, tl, s) => {
    const u = V(Math.cos(a), 0, Math.sin(a)), up = V(Math.sin(tl) * u.x, Math.cos(tl), Math.sin(tl) * u.z), sd = V(u.x * Math.cos(tl), -Math.sin(tl), u.z * Math.cos(tl)), n = V(-u.z, 0.7, u.x).normalize();
    const P = [], K = [];
    for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * 6.283, h = 0.33 - 0.33 * Math.cos(t); P.push(V(x, y, z).addScaledVector(up, h * s * 1.05).addScaledVector(sd, Math.sin(t) * 0.25 * s * (0.75 + h * 0.5))); K.push(mul(g, (0.62 + 0.62 * h) * (0.9 + 0.12 * Math.min(1, y)))); }
    for (let i = 1; i < 7; i++) b.tri(P[0], P[i], P[i + 1], n, n, n, K[0], K[i], K[i + 1], 0, 0, 0);
    return { p: V(x, y, z).addScaledVector(up, 0.62 * s), sd, up, s };
  };
  const lv = pads.map(([x, y, z, a, t]) => pad(x, y - 0.08, z, a, t, 1.25));
  let k = 0;
  for (let i = 0; i < 8; i++) {
    const q = i < 6 ? lv[i % 3] : tips[i - 6], sgn = i % 2 ? 1 : -1;
    const o = q.p.clone().addScaledVector(q.sd, sgn * 0.14 * q.s);
    tips.push(pad(o.x, o.y - 0.02, o.z, r() * 3.14, sgn * (0.35 + r() * 0.4), 0.95 + r() * 0.2));
  }
  for (let i = 0; i < 10; i++) {
    const q = tips[i % 8], o = q.p.clone().addScaledVector(q.sd, (i % 3 - 1) * 0.11), w = 0.055, c = fr[k++ % 2];
    b.tri(o.clone().addScaledVector(q.sd, -w).add(V(0, -0.02, 0)), o.clone().addScaledVector(q.sd, w).add(V(0, -0.02, 0)), o.clone().add(V(0, 0.13, 0)), UP, UP, UP, mul(c, 0.8), mul(c, 0.8), mul(c, 1.2), 0, 0, 0);
  }
  return b.geometry();
}

// ---------- שדות (‏x — לאורך השורה) ----------
// חיטה: ‏7 × 5.2 מ', ארבע שורות (כל 1.3 מ', כמו בקרקע), ‏19 כרטיסים
function wheat() {
  const b = new Builder(), r = rng(12), c0 = col('#8D6A2C'), c1 = col('#F0C765');
  const per = [5, 5, 5, 4];
  per.forEach((n, j) => {
    for (let i = 0; i < n; i++) {
      const w = 7 / n, x = (i + 0.5) * w - 3.5, z = (j - 1.5) * 1.3 + (r() - 0.5) * 0.2, f = 0.88 + r() * 0.22;
      stand(b, x, z, (r() - 0.5) * 0.35, w * 1.18, 0.82 + r() * 0.2, CELL.BLADES, mul(c0, f), mul(c1, f), { lean: (r() - 0.5) * 0.5, sway: 0.8 });
    }
  });
  return b.geometry();
}
// ירק: ‏6.8 × 5.1 מ', שלוש ערוגות (כל 1.7 מ'), ‏18 כרטיסי עלים נוטים לסירוגין + צרור
function cropRows() {
  const b = new Builder(), r = rng(15), g = col('#FFFFFF');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * 1.133 - 3.4 + (r() - 0.5) * 0.15, z = (j - 1) * 1.7, sg = i % 2 ? 1 : -1, w = 0.74, h = 0.36 + r() * 0.08, f = 0.88 + r() * 0.24;
    card(b, V(x, 0.24 + r() * 0.05, z - sg * 0.1), V(w, 0, (r() - 0.5) * 0.35), V(0, h * 0.86, sg * h * 0.55), i % 3 ? CELL.BROAD : CELL.SMALL, mul(g, 0.62 * f), mul(g, 1.08 * f), V(0, 1, -sg * 0.25).normalize(), 0.05, 0.12);
  }
  return b.geometry();
}
// כרם: שורה אחת באורך 6.8 מ', עמודי עץ, חוט, גפנים: ‏2 × 2 + 2 + 16 × 2 = 38
function vineRow() {
  const b = new Builder(), r = rng(19), wd = col('#8A6B4A'), g = col('#6E9A3E'), y = col('#A9C257');
  for (const x of [-3.2, 0.2]) pole(b, V(x, -0.2, 0), V(x, 1.75, 0), 0.11, mul(wd, 0.6), wd, false);
  pole(b, V(-3.4, 1.5, 0), V(3.4, 1.5, 0), 0.035, col('#777777'), col('#777777'), false);
  for (let i = 0; i < 16; i++) {
    const hi = i % 2, x = (i + 0.5) * 0.425 - 3.4, sg = i % 4 < 2 ? 1 : -1, f = 0.85 + r() * 0.3, c = g.clone().lerp(y, r() * 0.7), t = (r() - 0.5) * 1.2, h = 0.6;
    card(b, V(x, hi ? 1.28 + r() * 0.15 : 0.82, sg * (0.1 + r() * 0.1)), V(Math.cos(t) * 0.68, Math.sin(t) * 0.62, sg * 0.2 * (r() - 0.3)), V(-Math.sin(t) * h, Math.cos(t) * h, -sg * 0.14), CELL.BROAD, mul(c, (hi ? 0.8 : 0.5) * f), mul(c, (hi ? 1.12 : 0.85) * f), V(0, 0.9, sg * 0.45).normalize(), 0.1, 0.25);
  }
  return b.geometry();
}
// עץ פרי קטן: גזע 4, ליבה 8, ‏8 כרטיסים, ‏5 פירות (מעוינים) = 38
function fruitTree(seed, fruit, leaf) {
  const b = new Builder(), r = rng(seed), bark = col('#7A6248'), g = col(leaf), f = col(fruit), c = V(0, 1.75, 0), s = V(1.12, 0.98, 1.12);
  pole(b, V(0, -0.15, 0), V(0.05, 1.25, 0.04), 0.17, mul(bark, 0.55), mul(bark, 0.8));
  leafBall(b, r, c, s, 8, () => [CELL.BROAD, g], g, { size: 1.75, sway: 0.25, up: 0.85, lowDark: 0.6, span: 1.42, deep: 0.5 });
  for (let i = 0; i < 5; i++) {
    const y = 0.55 - 0.95 * (i + 0.5) / 5, q = Math.sqrt(1 - y * y), a = i * 2.399963 + 0.8, d = V(Math.cos(a) * q, y, Math.sin(a) * q), p = d.clone().multiply(s).multiplyScalar(1.12).add(c), w = 0.095;
    const t = V(-d.z, 0, d.x).normalize().multiplyScalar(w), u = V(0, w * 1.05, 0), n = d.clone().add(V(0, 0.5, 0)).normalize();
    b.tri(p.clone().sub(t), p.clone().add(t), p.clone().add(u), n, n, n, f, f, mul(f, 1.25), 0.25, 0.25, 0.25);
    b.tri(p.clone().add(t), p.clone().sub(t), p.clone().sub(u), n, n, n, f, f, mul(f, 0.7), 0.25, 0.25, 0.25);
  }
  return b.geometry();
}
// חבילת קש עגולה ששוכבת על הצד (ציר z): ‏9 צלעות — 18 + שתי פאות מהמרכז 18 = 36, ושני גבעולים
function hayBale() {
  const b = new Builder(), c = col('#E2BE6A'), R = 0.72, D = 0.62, n = 9;
  const P = (i, z) => V(Math.cos(i / n * 6.2832) * R, R - 0.06 + Math.sin(i / n * 6.2832) * R, z);
  for (let i = 0; i < n; i++) {
    const h = (q) => 0.55 + 0.5 * (0.5 + 0.5 * Math.sin(q / n * 6.2832)), k = i % 2 ? 0.94 : 1.05;
    b.tri(P(i, -D), P(i + 1, -D), P(i + 1, D), ...[i, i + 1, i + 1].map((q) => V(Math.cos(q / n * 6.2832), Math.sin(q / n * 6.2832) + 0.4, 0).normalize()), mul(c, h(i) * k), mul(c, h(i + 1) * k), mul(c, h(i + 1) * k), 0, 0, 0);
    b.tri(P(i, -D), P(i + 1, D), P(i, D), ...[i, i + 1, i].map((q) => V(Math.cos(q / n * 6.2832), Math.sin(q / n * 6.2832) + 0.4, 0).normalize()), mul(c, h(i) * k), mul(c, h(i + 1) * k), mul(c, h(i) * k), 0, 0, 0);
    for (const s of [-1, 1]) { const N = V(0, 0.35, s).normalize(); b.tri(V(0, R - 0.06, s * (D + 0.03)), P(i, s * D), P(i + 1, s * D), N, N, N, mul(c, 0.6), mul(c, 0.98 * k), mul(c, 0.98 * k), 0, 0, 0); }
  }
  return b.geometry();
}
// גדר עץ: מקטע של 6 מ' — שני עמודים (‏8 + 2) ושלושה קורות (‏6 כל אחד) = 38
function fence() {
  const b = new Builder(), r = rng(23), c = col('#A98C66');
  for (const x of [-3, 0]) box(b, x, -0.35, 0, 0.16, 1.5 + r() * 0.12, 0.16, mul(c, 0.86), { lo: 0.5, top: c });
  for (const y of [0.42, 0.72, 1.0]) {
    const d = (r() - 0.5) * 0.08, a = V(-3, y + d, 0.09), e = V(3, y - d, 0.09), h = V(0, 0.12, 0), t = V(0, 0, -0.06), f = 0.9 + r() * 0.2;
    quad(b, a, e, e.clone().add(h), a.clone().add(h), mul(c, 0.7 * f), mul(c, f));
    quad(b, a.clone().add(h), e.clone().add(h), e.clone().add(h).add(t), a.clone().add(h).add(t), mul(c, 1.1 * f), mul(c, 1.1 * f), 1);
    quad(b, e.clone().add(t), a.clone().add(t), a.clone().add(t).add(h), e.clone().add(t).add(h), mul(c, 0.7 * f), mul(c, f));
  }
  return b.geometry();
}
// משברת רוח: שלושה ברושים צעירים במקטע של 6 מ': ‏3 × (4 + 4 × 2) = 36
function windbreak() {
  const b = new Builder(), r = rng(29), d = col('#2C5530'), l = col('#6A9448');
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 2.05 + (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3, H = 2.9 + r() * 0.9, T = V(x, H, z), R = 0.5, a0 = r();
    for (let i = 0; i < 4; i++) {
      const A = V(x + Math.cos(a0 + i * 1.571) * R, 0, z + Math.sin(a0 + i * 1.571) * R), B = V(x + Math.cos(a0 + (i + 1) * 1.571) * R, 0, z + Math.sin(a0 + (i + 1) * 1.571) * R);
      const n = (p) => V(p.x - x, 0.35, p.z - z).normalize();
      b.tri(B, A, T, n(B), n(A), UP, mul(d, 0.55), mul(d, 0.55), mul(d, 1.1), 0.05, 0.05, 0.7, cellUV(CELL.SOLID, 0.05, 0.55), cellUV(CELL.SOLID, 0.5, 0.55), cellUV(CELL.SOLID, 0.3, 0.97));
      const y = 0.2 + i * 0.22 * H, a = a0 + i * 2.4, w = 0.72 * (1 - i * 0.17), h = H * 0.42;
      card(b, V(x + Math.cos(a) * 0.12, y + h / 2, z + Math.sin(a) * 0.12), V(-Math.sin(a) * w, 0, Math.cos(a) * w), V(0, h / 2 * 1.15, 0), CELL.NEEDLE, mul(l, 0.6 + i * 0.1), mul(l, 0.9 + i * 0.08), V(Math.cos(a), 0.8, Math.sin(a)).normalize(), 0.1 + i * 0.1, 0.2 + i * 0.15);
    }
  }
  return b.geometry();
}
// ארגזי יבול: שלושה ארגזי עץ, ובשניים — ערימת פרי/ירק
function crates() {
  const b = new Builder(), w = col('#C39A62');
  const at = [[0, 0, 0, 0.1], [0.98, 0, 0.12, -0.2], [0.12, 0.42, 0.02, 0.32]], heap = [null, '#7FA83C', '#E07B27'];
  at.forEach(([x, y, z, a], i) => {
    if (heap[i]) { // בלי מכסה: ארבעה צדדים, וערימה
      const C = Math.cos(a), S = Math.sin(a), P = (u, v, q) => V(x + (u * C + q * S), y + v, z + (-u * S + q * C)), k = [[-0.45, 0.3], [0.45, 0.3], [0.45, -0.3], [-0.45, -0.3]], h = col(heap[i]);
      for (let j = 0; j < 4; j++) { const p = k[j], q = k[(j + 1) % 4]; quad(b, P(p[0], 0, p[1]), P(q[0], 0, q[1]), P(q[0], 0.42, q[1]), P(p[0], 0.42, p[1]), mul(w, 0.6), w); b.tri(P(p[0], 0.38, p[1]), P(q[0], 0.38, q[1]), P(0.06, 0.62, 0), UP, UP, UP, mul(h, 0.65), mul(h, 0.65), mul(h, 1.15), 0, 0, 0); }
    } else box(b, x, y, z, 0.9, 0.42, 0.6, w, { rot: a, lo: 0.55 });
  });
  return b.geometry();
}
// טרקטור קטן (‏x — קדימה): ‏3 חתיכות = 114
function tractor() {
  const b = new Builder(), red = col('#C8402A'), dk = col('#2B2B2B'), rim = col('#E3B83C'), gl = col('#5C7C86');
  const wheel = (x, z, R, w, n) => {
    const s = Math.sign(z), P = (i, zz) => V(x + Math.cos(i / n * 6.2832) * R, R - 0.04 + Math.sin(i / n * 6.2832) * R, zz), zi = z - s * w;
    for (let i = 0; i < n; i++) {
      if (s > 0) quad(b, P(i, z), P(i, zi), P(i + 1, zi), P(i + 1, z), mul(dk, 0.9), dk, 0.2); else quad(b, P(i, zi), P(i, z), P(i + 1, z), P(i + 1, zi), mul(dk, 0.9), dk, 0.2);
      const N = V(0, 0.3, s).normalize(); b.tri(V(x, R - 0.04, z + s * 0.02), P(i, z), P(i + 1, z), N, N, N, rim, mul(dk, 1.1), mul(dk, 1.1), 0, 0, 0);
    }
  };
  wheel(-0.85, 0.85, 0.78, 0.4, 8); wheel(-0.85, -0.85, 0.78, 0.4, 8);
  wheel(1.15, 0.66, 0.42, 0.26, 6); wheel(1.15, -0.66, 0.42, 0.26, 6); // 84
  box(b, 0.75, 0.62, 0, 1.7, 0.66, 0.66, red, { lo: 0.6 });           // 94
  box(b, -0.75, 0.75, 0, 1.15, 1.35, 1.0, mul(gl, 1.4), { low: mul(red, 0.8), top: red }); // 104 — התא
  quad(b, V(-1.5, 2.12, 0.68), V(0.02, 2.12, 0.68), V(0.02, 2.12, -0.68), V(-1.5, 2.12, -0.68), red, mul(red, 1.1), 2);
  pole(b, V(1.2, 1.2, 0.2), V(1.2, 1.95, 0.2), 0.09, dk, dk);
  pole(b, V(-1.75, 0.55, 0), V(-1.2, 0.6, 0), 0.16, dk, dk); // 114 = 38 × 3
  return b.geometry();
}

// ---------- חוף ----------
// שמשייה עם שני כיסאות נוח ומגבת: מוט 2, כיפה 8, שני כיסאות (‏2 × 12), מגבות 4 = 38. ‏+z — אל הים
function parasol(cA, cB, bed = '#F2EFE6', towel = cA) {
  const b = new Builder(), A = col(cA), B = col(cB), wh = col(bed), T = col(towel), H = 2.25, R = 1.45;
  pole(b, V(0, -0.2, 0), V(0, H, 0), 0.07, col('#D8D2C4'), col('#F0ECE2'), false);
  const P = (i) => V(Math.cos((i + 0.5) / 8 * 6.2832) * R, H - 0.42, Math.sin((i + 0.5) / 8 * 6.2832) * R), top = V(0, H + 0.12, 0);
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? A : B, p = P(i), q = P(i + 1), n = V(p.x + q.x, 2.6, p.z + q.z).normalize();
    b.tri(q, p, top, n, n, n, mul(c, 0.92), mul(c, 0.92), mul(c, 1.12), 0, 0, 0);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.95, w = 0.33, y = 0.34, bd = mul(wh, 1), z0 = 1.05, z1 = -0.25, z2 = -0.8;
    const c = bd;
    quad(b, V(x - w, y, z0), V(x + w, y, z0), V(x + w, y, z1), V(x - w, y, z1), c, c, 1.5);
    quad(b, V(x - w, y, z1), V(x + w, y, z1), V(x + w, y + 0.45, z2), V(x - w, y + 0.45, z2), mul(c, 0.9), mul(c, 1.05), 0.8);
    for (const e of [-1, 1]) quad(b, V(x + e * w, y - 0.12, z0), V(x + e * w, y - 0.12, z1), V(x + e * w, y, z1), V(x + e * w, y, z0), mul(c, 0.6), mul(c, 0.8), 0.6);
    for (const z of [0.85, -0.15]) quad(b, V(x - w * 0.95, -0.1, z), V(x + w * 0.95, -0.1, z), V(x + w * 0.8, y, z), V(x - w * 0.8, y, z), mul(c, 0.3), mul(c, 0.42), 0.6);
  }
  quad(b, V(0.95 - 0.27, 0.36, 1.0), V(0.95 + 0.27, 0.36, 1.0), V(0.95 + 0.27, 0.36, -0.22), V(0.95 - 0.27, 0.36, -0.22), T, T, 1.5);
  quad(b, V(-0.95 - 0.27, 0.36, -0.1), V(-0.95 + 0.27, 0.36, -0.1), V(-0.95 + 0.27, 0.37, -0.25), V(-0.95 - 0.27, 0.37, -0.25), T, T, 1.5);
  return b.geometry();
}
// מגבות על החול, כדור ים ודלי: ‏2 × 10 + 8 + 10 = 38
function towels(c1, c2) {
  const b = new Builder(), wh = col('#F6F1E4'), a = col(c1), d = col(c2);
  const tw = (x, z, rot, c) => { const C = Math.cos(rot), S = Math.sin(rot), P = (u, v) => V(x + u * C + v * S, 0.05, z - u * S + v * C); for (let i = 0; i < 5; i++) { const z0 = 0.9 - i * 0.36, k = i % 2 ? wh : c; quad(b, P(-0.45, z0), P(0.45, z0), P(0.45, z0 - 0.36), P(-0.45, z0 - 0.36), k, k, 3); } };
  tw(0, 0, 0.1, a); tw(1.3, 0.2, -0.15, d);
  const B = V(-0.95, 0.24, 0.5), r = 0.26, e = [V(r, 0, 0), V(0, 0, r), V(-r, 0, 0), V(0, 0, -r)].map((v) => v.add(B)), t = V(B.x, B.y + r, B.z), u = V(B.x, B.y - r, B.z), cs = [col('#E8452F'), wh, col('#2F7FD0'), wh];
  for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; const n = (v) => v.clone().sub(B).normalize().add(V(0, 0.4, 0)).normalize(); b.tri(q, p, t, n(q), n(p), n(t), cs[i], cs[i], cs[i], 0, 0, 0); b.tri(p, q, u, n(p), n(q), n(u), mul(cs[i], 0.6), mul(cs[i], 0.6), mul(cs[i], 0.4), 0, 0, 0); }
  box(b, 0.65, 0, -0.95, 0.24, 0.26, 0.24, d, { rot: 0.5, lo: 0.7, top: mul(wh, 0.9) });
  return b.geometry();
}
// סירת חוף הפוכה (אורך 3.8 מ', x): ארבעה חתכים, שלוש רצועות לכל צד, גב ופס — 36
function boat(hull, stripe) {
  const b = new Builder(), h = col(hull), s = col(stripe), st = [[-1.9, 0.5, 0.42], [-0.8, 0.78, 0.62], [0.7, 0.7, 0.64], [1.95, 0.05, 0.5]];
  const sec = st.map(([x, w, y]) => [V(x, 0, w), V(x, y * 0.42, w * 0.92), V(x, y, w * 0.12), V(x, y, -w * 0.12), V(x, y * 0.42, -w * 0.92), V(x, 0, -w)]);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) {
    const A = sec[i], B = sec[i + 1], c = k === 0 || k === 4 ? s : h;
    quad(b, A[k], B[k], B[k + 1], A[k + 1], mul(c, k === 0 ? 0.7 : 1), mul(c, k === 4 ? 0.7 : 1), 0.4);
  }
  const t = sec[0]; quad(b, t[5], t[0], t[1], t[4], mul(h, 0.5), mul(h, 0.8)); quad(b, t[4], t[1], t[2], t[3], mul(h, 0.8), h); // הירכתיים
  pole(b, V(-1.5, 0.03, 1.2), V(1.3, 0.05, 1.05), 0.1, col('#C9A26B'), col('#C9A26B')); // משוט על החול
  return b.geometry();
}
// סוכת מציל על רגליים (‏+z — אל הים): 76
function lifeguardHut() {
  const b = new Builder(), wh = col('#F3EEE0'), bl = col('#3E8FC4'), wd = col('#A98458'), dk = col('#2E4652'), rd = col('#D9452F');
  for (const x of [-1.05, 1.05]) for (const z of [-0.95, 0.95]) pole(b, V(x * 1.12, -0.4, z * 1.12), V(x, 1.55, z), 0.17, mul(wd, 0.6), wd);           // 16
  box(b, 0, 1.5, 0.15, 2.9, 0.14, 3.0, wd, { lo: 0.8 });                                                                                                // 26
  box(b, 0, 1.64, -0.25, 2.1, 1.75, 1.9, wh, { lo: 0.8 });                                                                                              // 36
  const win = (p, u, w, h) => quad(b, p.clone().addScaledVector(u, -w), p.clone().addScaledVector(u, w), p.clone().addScaledVector(u, w).add(V(0, h, 0)), p.clone().addScaledVector(u, -w).add(V(0, h, 0)), dk, mul(dk, 1.5), 0.2);
  win(V(0, 2.35, 0.72), V(1, 0, 0), 0.8, 0.72); win(V(1.07, 2.35, -0.25), V(0, 0, -1), 0.55, 0.7); win(V(-1.07, 2.35, -0.25), V(0, 0, 1), 0.55, 0.7); // 42
  const R = [V(-1.45, 3.35, 1.15), V(1.45, 3.35, 1.15), V(1.45, 3.35, -1.45), V(-1.45, 3.35, -1.45)], T = [V(-0.35, 4.0, -0.15), V(0.35, 4.0, -0.15)];
  quad(b, R[0], R[1], T[1], T[0], bl, mul(bl, 1.15)); quad(b, R[2], R[3], T[0], T[1], bl, mul(bl, 1.15)); tri(b, R[1], R[2], T[1], bl); tri(b, R[3], R[0], T[0], bl); // 48
  quad(b, R[3], R[2], R[1], R[0], mul(wh, 0.45), mul(wh, 0.45), 0);                                                                                      // 50
  for (const x of [-0.35, 0.35]) pole(b, V(x, 0, 2.6), V(x, 1.65, 1.62), 0.09, wd, wd);                                                                 // 58
  for (let i = 0; i < 4; i++) { const y = 0.3 + i * 0.36, z = 2.6 - 0.98 * (y / 1.65); quad(b, V(-0.35, y, z), V(0.35, y, z), V(0.35, y + 0.06, z - 0.14), V(-0.35, y + 0.06, z - 0.14), wd, wd, 1); } // 66
  quad(b, V(-1.4, 2.4, 1.6), V(-0.45, 2.4, 1.6), V(-0.45, 2.5, 1.6), V(-1.4, 2.5, 1.6), wh, wh); quad(b, V(0.45, 2.4, 1.6), V(1.4, 2.4, 1.6), V(1.4, 2.5, 1.6), V(0.45, 2.5, 1.6), wh, wh); // 70 מעקה
  pole(b, V(1.35, 1.6, 1.55), V(1.35, 4.7, 1.55), 0.07, wh, wh, false);                                                                                 // 72
  quad(b, V(1.35, 4.15, 1.55), V(2.2, 4.1, 1.6), V(2.2, 4.6, 1.6), V(1.35, 4.65, 1.55), rd, mul(rd, 1.15), 0.4, 0.5);                                    // 74 דגל
  quad(b, V(-0.3, 1.8, 0.74), V(0.3, 1.8, 0.74), V(0.3, 2.2, 0.74), V(-0.3, 2.2, 0.74), rd, rd);                                                         // 76 גלגל הצלה (פס אדום)
  return b.geometry();
}
// עץ סחף: גזע מפותל וענף
function driftwood() {
  const b = new Builder(), c = col('#FFFFFF');
  b.tube([V(-1.3, 0.04, 0.1), V(-0.4, 0.14, -0.08), V(0.5, 0.1, 0.1), V(1.4, 0.2, -0.05)], [0.13, 0.15, 0.11, 0.04], 4, (p) => mul(c, 0.6 + p.y * 1.7), () => 0);
  b.tube([V(0.2, 0.12, 0), V(0.55, 0.42, 0.35), V(0.7, 0.62, 0.4)], [0.07, 0.045, 0.015], 3, (p) => mul(c, 0.7 + p.y * 0.6), () => 0);
  return b.geometry();
}
// אצות וסחף: כרטיסים כמעט שטוחים בפס של 3 מ' (x)
function seaweed() {
  const b = new Builder(), r = rng(37), c = col('#FFFFFF');
  for (let i = 0; i < 19; i++) {
    const a = r() * 6.28, w = 0.22 + r() * 0.2, k = 0.65 + r() * 0.5;
    card(b, V((i / 18 - 0.5) * 3, 0.05 + r() * 0.05, Math.sin(i * 0.7) * 0.15 + (r() - 0.5) * 0.3), V(Math.cos(a) * w, 0.05 * (r() - 0.3), Math.sin(a) * w), V(-Math.sin(a) * w, 0.06, Math.cos(a) * w), i % 3 ? CELL.SMALL : CELL.NEEDLE, mul(c, k * 0.8), mul(c, k), UP);
  }
  return b.geometry();
}

// ---------- הסוגים ----------
const GOLD0 = col('#A88C50'), GOLD1 = col('#EED189');
const once = (f) => { let g = null; return () => (g || (g = f())); };
const gWheat = once(wheat), gCrop = once(cropRows), gVine = once(vineRow), gOrange = once(() => fruitTree(41, '#F08A1C', '#4F8636')), gApple = once(() => fruitTree(43, '#D8352A', '#5E8F3E'));
const TABLE = [
  ['rockA', () => rockSlabs(3), 1, 1], ['rockB', () => rockSlabs(77), 1, 1], ['crag', () => rockCrag(5), 1, 1], ['crag2', () => rockCrag(58), 1, 1],
  ['scatter', () => rockScatter(9), 0, 0.5], ['ledge', () => rockLedge(13), 1, 1], ['ledge2', () => rockLedge(64), 1, 1],
  ['gold', () => bladeClump(21, 1.25, 0.72, 0.8, GOLD0, GOLD1), 0, 0.55], ['goldFar', () => bladeClump(22, 1.5, 0.85, 0.9, GOLD0, GOLD1), 0, 0.9],
  ['tuft', () => bladeClump(24, 1.0, 0.7, 0.42, col('#4F7230'), col('#A9C765')), 0, 0.5],
  ['cane', () => bladeClump(26, 1.1, 0.95, 2.5, col('#5D6B35'), col('#C9C884'), { lean: 0.35, sway: 1 }), 0, 1],
  ['cushion', cushion, 0, 0.65], ['cactus', cactus, 1, 1],
  ['anemone', () => flowerPatch(51, '#D93A2E'), 0, 0.55], ['daisy', () => flowerPatch(52, '#F2D25A'), 0, 0.55], ['lupin', () => flowerPatch(53, '#5B45C8', { spike: true, h: 0.42 }), 0, 0.55], ['lily', () => flowerPatch(54, '#F8F4EA', { h: 0.34, leaf: '#6F9660' }), 0, 0.5],
  ['oleander', () => flowerBush(61, '#EE6F9E'), 1, 1], ['bougain', () => flowerBush(62, '#D0218F'), 1, 1], ['oleanderW', () => flowerBush(63, '#FBF3EE'), 1, 1],
  ['wheat', gWheat, 0, 0.36], ['wheatM', gWheat, 0, 0.6], ['wheatF', gWheat, 0, 1],
  ['crop', gCrop, 0, 0.36], ['cropM', gCrop, 0, 0.6], ['cropF', gCrop, 0, 1],
  ['vine', gVine, 1, 0.42], ['vineF', gVine, 1, 0.72], ['orange', gOrange, 1, 0.45], ['orangeF', gOrange, 1, 0.75], ['apple', gApple, 1, 0.45], ['appleF', gApple, 1, 0.75],
  ['bale', hayBale, 1, 1], ['fence', fence, 1, 0.8], ['windbreak', windbreak, 1, 1], ['crates', crates, 0, 0.6], ['tractor', tractor, 1, 1],
  ['parasol0', () => parasol('#1F78C8', '#FAF6EA'), 1, 1], ['parasol1', () => parasol('#E4452C', '#FAF6EA'), 1, 1], ['parasol2', () => parasol('#F4B21D', '#FAF6EA'), 1, 1], ['parasol3', () => parasol('#16A39A', '#FAF6EA'), 1, 1], ['parasol4', () => parasol('#D9B676', '#C49C5C', '#B98F5E', '#2FA7B8'), 1, 1],
  ['towelA', () => towels('#E4452C', '#1F78C8'), 0, 0.6], ['towelB', () => towels('#F4B21D', '#16A39A'), 0, 0.6],
  ['boatA', () => boat('#2C74B8', '#F4EFE2'), 1, 1], ['boatB', () => boat('#F1EADB', '#C8402A'), 1, 1], ['hut', lifeguardHut, 1, 1],
  ['driftwood', driftwood, 0, 0.6], ['seaweed', seaweed, 0, 0.45],
];
export const DECOR_KINDS = TABLE.map(([id, , shadow, r]) => ({ id, shadow: !!shadow, r }));
const K = Object.fromEntries(TABLE.map(([id], i) => [id, i]));
export function buildDecorGeometries() { return TABLE.map(([, f]) => f()); }

// ---------- החלקות (זהה לבלוק "שדות" בשיידר של ground_material.js) ----------
const F_SX = 150, F_SZ = 95, FS = Math.sin(0.31), FC = Math.cos(0.31);
const f32 = Math.fround, fr = (v) => f32(v - Math.floor(v));
// tcHash של השיידר בדיוק float32 ובאותו סדר פעולות
export function tcHash(px, py) {
  const m = (v) => f32(v - 509 * Math.floor(v / 509)), k = f32(0.1031), a = f32(33.33);
  let q0 = fr(f32(m(px) * k)), q1 = fr(f32(m(py) * k)), q2 = q0;
  const d = f32(f32(f32(q0 * f32(q1 + a)) + f32(q1 * f32(q2 + a))) + f32(q2 * f32(q0 + a)));
  q0 = f32(q0 + d); q1 = f32(q1 + d); q2 = f32(q2 + d);
  return fr(f32(f32(q0 + q1) * q2));
}

// מקומות בחוף ששומרים פנויים (משימות, מרוצים, גלגל הטיילת, הגשר למלון המפרש): ‏[x, z, רדיוס]
const BEACH_FREE = [[912, 1420, 12], [925, 1560, 12], [915, 1480, 12], [935, 1605, 12], [925, 1900, 12], [880, 1452, 27], [918, 1704, 14], [905, 1704, 13], [893, 1702, 12], [881, 1702, 12], [877, 1590, 6], [888, 1590, 5], [899, 1590, 4]]; // השלושה האחרונים: הכניסה למזח הדיג (r5-fish-look)

export function createDecor({ world, masks, hash, groundY }) {
  if (!masks) return { block() {} };
  const pois = ((world && world.poi) || []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
  const texB = masks.texB;
  const chB = (x, z, c) => { if (z < 0 && inNorth(x, z)) return c === 1 ? northField(x, z) : c === 0 ? masks.dryness(x, z) : 0; const i = Math.floor((x / MAP) * NB), j = Math.floor((z / MAP) * NB); return i < 0 || j < 0 || i >= NB || j >= NB ? 0 : texB[(j * NB + i) * 4 + c] / 255; };
  const off = (x, z) => x < 3 || x > MAP - 3 || z > MAP - 3 || (z < 3 && !inNorth(x, Math.min(z, -1)));
  const PAL = (list) => list.map((h) => { const c = col(h); return [c.r, c.g, c.b]; });
  const P = {
    rock: PAL(['#EFE2C6', '#E0D0AF', '#F6EBD3', '#D6C5A3', '#E8D8BA']), wet: PAL(['#A8977A', '#8F8067', '#B8A584']),
    crop: PAL(['#6FA043', '#86B24C', '#5C9150']), maquis: PAL(['#8FA05C', '#A79E63', '#7E9468', '#9C8C58']), salt: PAL(['#A9B79A', '#93A886', '#B8BC97']),
    drift: PAL(['#CDBFA9', '#B5A48B', '#D8CCB8']), weed: PAL(['#8A7040', '#9A8248', '#74763F']), clod: PAL(['#C09A72', '#B08A66', '#CFA97E']), white: [[1, 1, 1]],
  };
  // מקום פנוי: בלי כביש/בניין/ריצוף/keepOut ובלי מים
  const free = (x, z, pad) => !off(x, z) && !masks.occupied(x, z, pad) && !isWater(x, z);
  let near = []; // המקומות (poi) שליד הבלוק
  const farPoi = (x, z, d) => { for (const p of near) if ((p.x - x) ** 2 + (p.z - z) ** 2 < d * d) return false; return true; };

  function block(bx, bz, SB, push) {
    const X0 = bx * SB, Z0 = bz * SB, X1 = X0 + SB, Z1 = Z0 + SB;
    near = pois.filter((p) => p.x > X0 - 20 && p.x < X1 + 20 && p.z > Z0 - 20 && p.z < Z1 + 20);
    const inB = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;
    // פריט: פלטה, שונות בהירות וגוון לפי המקום
    const put = (kind, x, z, s, rot, pal, seed, dy = -0.03) => {
      const gi = Math.floor(x * 7), gj = Math.floor(z * 7), c = pal[Math.floor(hash(gi, gj, seed + 90) * pal.length)], f = 0.88 + hash(gi, gj, seed + 91) * 0.24, w = (hash(gi, gj, seed + 92) - 0.5) * 0.12;
      push(K[kind], x, groundY(x, z) + dy, z, s, rot, c[0] * f * (1 + w), c[1] * f, c[2] * f * (1 - w));
    };
    wild(bx, bz, SB, put);
    fields(X0, Z0, X1, Z1, inB, put);
    if (X0 < 960 && X1 > 820 && Z0 < 2000 && Z1 > 1280) beach(X0, Z0, X1, Z1, inB, put);
  }

  // רצועת הגינון של כביש הטבעת: תאי 8 מ' במרחק 15–23 מ' מאמצע הכביש
  const ringGreen = new Set();
  for (const e of (world && world.roads && world.roads.edges) || []) {
    if (e.cls !== 'highway' || e.bridge || !e.pts) continue;
    for (let i = 0; i + 1 < e.pts.length; i++) {
      const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L;
      for (let s = 0; s < L; s += 4) for (const o of [-22, -17, 17, 22]) ringGreen.add(Math.floor((ax + tx * s - tz * o) / 8) * 1000 + Math.floor((az + tz * s + tx * o) / 8));
    }
  }

  // ---------- טבע חופשי: רשת של 8 מ' ----------
  function wild(bx, bz, SB, put) {
    const ST = 8, N = SB / ST;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const gi = bx * N + i, gj = bz * N + j, h1 = hash(gi, gj, 201), h2 = hash(gi, gj, 202), h3 = hash(gi, gj, 203), h4 = hash(gi, gj, 204);
      const x = (gi + 0.1 + h1 * 0.8) * ST, z = (gj + 0.1 + h2 * 0.8) * ST;
      if (off(x, z)) continue;
      const verge = chB(x, z, 3), fld = chB(x, z, 1);
      if (masks.occupied(x, z, 0.9)) continue;
      const lawn = masks.at(masks.lawn, x, z) > 0.5, sand = masks.at(masks.sand, x, z) > 0.4;
      const riv = masks.river(x, z), coast = masks.coast(x, z), dry = masks.dryness(x, z);
      const rot = hash(gi, gj, 205) * 6.283;
      if (sand) { continue; }
      if (riv > 0.25 || coast > 0.55) {
        if (isWater(x, z)) continue;
        const h = heightAt(x, z) - (z < 0 ? northLevel(x, z) - 0.3 : 0); // מעל פני המים שלידם
        if (riv > 0.25) { bank(x, z, h, gi, gj, h3, h4, rot, lawn, put); continue; }
        if (h < 2.4) { shore(x, z, h, gi, gj, h3, h4, rot, put); continue; }
      }
      // כתמי פריחה: רעש רחב קובע איפה יש, וסוג אחד לכל כתם
      const bloom = noise2(x * 0.021 + 40, z * 0.021);
      if (lawn) { if (bloom > 0.3 && h3 < 0.7) flower(x, z, gi, gj, rot, put, 1.05); else if (h3 < 0.06) put('oleander', x, z, 0.75 + h4 * 0.4, rot, P.white, 1); continue; }
      if (ringGreen.size && ringGreen.has(Math.floor(x / 8) * 1000 + Math.floor(z / 8))) { // קטעי שיחים פורחים וקטעים פתוחים לסירוגין
        const n = noise2(x * 0.011 + 7, z * 0.011);
        if (n > 0.02 && h3 < 0.62) { put(n > 0.3 ? 'bougain' : h4 < 0.5 ? 'oleander' : 'oleanderW', x, z, 0.8 + h4 * 0.5, rot, P.white, 1); continue; }
      }
      if (dry > 0.6 && fld < 0.3 && !(masks.style(x, z)[2] > 0.3)) { hill(x, z, gi, gj, h3, h4, rot, verge, bloom, put); continue; }
      if (fld > 0.5 && verge < 0.2) continue; // בתוך החלקות — fields()
      // שולי כביש, חצרות ושטחים ירוקים
      if (bloom > 0.12 && h3 < 0.6) flower(x, z, gi, gj, rot, put, 1.1 + h4 * 0.3);
      else if (h3 < 0.76 && h3 > 0.6) { if (farPoi(x, z, 9)) put(h4 < 0.45 ? 'oleander' : h4 < 0.75 ? 'bougain' : 'oleanderW', x, z, 0.75 + hash(gi, gj, 206) * 0.55, rot, P.white, 1); }
      else if (h3 > 0.93) put('scatter', x, z, 0.6 + h4 * 0.5, rot, P.rock, 2);
      else if (h3 > 0.76 && h3 < 0.92) put(dry > 0.4 ? 'gold' : 'tuft', x, z, 0.7 + h4 * 0.5, rot, P.white, 3);
    }
  }
  function flower(x, z, gi, gj, rot, put, s) {
    const t = hash(Math.floor(x / 46), Math.floor(z / 46), 211), kind = t < 0.36 ? 'anemone' : t < 0.72 ? 'daisy' : 'lupin';
    put(kind, x, z, s, rot, P.white, 4);
    const a = rot * 2.7, x2 = x + Math.cos(a) * 1.9, z2 = z + Math.sin(a) * 1.9;
    if (hash(gi, gj, 212) < 0.5 && !masks.occupied(x2, z2, 0.8)) put(kind, x2, z2, s * 0.8, rot + 1.3, P.white, 5);
  }
  // גבעה יבשה וצוק: טרשים במקבצים (רעש), מדרגות לאורך קו הגובה, עשב זהוב, כריות, צבר
  function hill(x, z, gi, gj, h3, h4, rot, verge, bloom, put) {
    if (isWater(x, z)) return;
    const e = 3, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), sl = Math.hypot(gx, gz);
    const rn = noise2(x * 0.017, z * 0.017) * 0.5 + 0.5, pr = 0.08 + 0.38 * smooth(0.45, 0.72, rn) + 0.3 * smooth(0.22, 0.5, sl), h5 = hash(gi, gj, 207);
    const wide = !masks.occupied(x, z, 7) && farPoi(x, z, 14); // רחוק מכביש ומבניין — מותר גדול
    if (h3 < pr) {
      if (wide && sl > 0.13 && h4 < 0.5) {
        const s = 0.8 + h5 * 0.6 + sl * 0.5;
        put(h5 < 0.5 ? 'ledge' : 'ledge2', x, z, s, Math.atan2(-gx, -gz) + (h2n(gi, gj) - 0.5) * 0.3, P.rock, 6, -0.12 - sl * 0.25);
      } else if (h4 < 0.86 && wide) {
        const big = h5 * h5, s = 0.45 + big * 1.15 + (sl > 0.35 ? 0.4 : 0);
        put(['rockA', 'crag', 'rockB', 'crag2'][Math.floor(h2n(gi, gj) * 4)], x, z, s, rot, P.rock, 7, -0.05 - sl * s * 0.7);
      } else put('scatter', x, z, 0.8 + h5 * 0.6, rot, P.rock, 8, -0.04 - sl * 0.3);
      if (h5 < 0.45) { const a = rot * 3.1, x2 = x + Math.cos(a) * 2.4, z2 = z + Math.sin(a) * 2.4; if (!masks.occupied(x2, z2, 1)) put('gold', x2, z2, 0.8 + h4 * 0.5, a, P.white, 9); }
      return;
    }
    const q = (h3 - pr) / (1 - pr);
    // לאורך כבישי ההר: פרחים והרדופים (מה שרואים מהרכב)
    if (verge > 0.1 && q > 0.62) {
      if (q < 0.86) flower(x, z, gi, gj, rot, put, 1.05); else if (farPoi(x, z, 9)) put(h4 < 0.5 ? 'oleander' : h4 < 0.8 ? 'bougain' : 'oleanderW', x, z, 0.7 + h5 * 0.5, rot, P.white, 26, -0.05 - sl * 0.4);
      return;
    }
    if (q < 0.17) put('goldFar', x, z, 0.8 + h4 * 0.6, rot, P.white, 10, -0.05 - sl * 0.4);
    else if (q < 0.5) put('gold', x, z, 0.75 + h4 * 0.7, rot, P.white, 11, -0.05 - sl * 0.4);
    else if (q < 0.68) put('cushion', x, z, 0.7 + h4 * 0.7, rot, P.maquis, 12, -0.03 - sl * 0.3);
    else if (q < 0.695 && wide && sl < 0.35) put('cactus', x, z, 1.0 + h4 * 0.7, rot, P.white, 13);
    else if (q < 0.9 && bloom > 0.22) flower(x, z, gi, gj, rot, put, 1);
    else if (q > 0.95) put('scatter', x, z, 0.6 + h4 * 0.7, rot, P.rock, 14, -0.04 - sl * 0.3);
  }
  const h2n = (gi, gj) => hash(gi, gj, 208);
  // גדות הנהר: סוף גבוה ליד המים, אבנים, עשב
  function bank(x, z, h, gi, gj, h3, h4, rot, lawn, put) {
    const wet = 1 - smooth(1.2, 2.6, h);
    if (h3 < (lawn ? 0.4 : 0.62) * wet) { put('cane', x, z, 0.75 + h4 * 0.45, rot, P.white, 15, -0.1); if (h4 < 0.5) { const x2 = x + Math.cos(rot) * 2.1, z2 = z + Math.sin(rot) * 2.1; if (free(x2, z2, 1)) put('cane', x2, z2, 0.65 + h4 * 0.6, rot + 1, P.white, 16, -0.1); } } else if (h3 < 0.74) put('scatter', x, z, 0.7 + h4 * 0.7, rot, P.wet, 17);
    else if (h3 < 0.86) put('tuft', x, z, 0.9 + h4 * 0.5, rot, P.white, 18);
    else if (h3 < 0.92) flower(x, z, gi, gj, rot, put, 1);
  }
  // חוף טבעי: סלעים ליד המים, אצות ועץ סחף, מלוח וחבצלות מאחור
  function shore(x, z, h, gi, gj, h3, h4, rot, put) {
    const d = coastSigned(x, z), rn = noise2(x * 0.02 + 9, z * 0.02) * 0.5 + 0.5, open = !masks.occupied(x, z, 8) && farPoi(x, z, 14);
    if (d < 16) {
      if (open && h3 < 0.1 + 0.5 * smooth(0.45, 0.7, rn)) put(['rockA', 'crag', 'rockB', 'scatter', 'scatter'][Math.floor(h4 * 5)], x, z, 0.5 + h2n(gi, gj) * 0.8, rot, d < 6 ? P.wet : P.rock, 19, -0.1);
      else if (h3 < 0.72) put('seaweed', x, z, 0.8 + h4 * 0.6, rot, P.weed, 20, 0.01);
      else if (h3 < 0.8) put('driftwood', x, z, 0.8 + h4 * 0.7, rot, P.drift, 21, -0.02);
      return;
    }
    if (h3 < 0.2) put('cushion', x, z, 0.7 + h4 * 0.6, rot, P.salt, 22);
    else if (h3 < 0.32) put('goldFar', x, z, 0.7 + h4 * 0.4, rot, P.salt, 23);
    else if (h3 < 0.4) put('lily', x, z, 0.8 + h4 * 0.4, rot, P.white, 24);
    else if (h3 < 0.46) put('scatter', x, z, 0.6 + h4 * 0.6, rot, P.rock, 25);
  }

  // ---------- שדות: שורות לפי כיוון החלקה ----------
  function fields(X0, Z0, X1, Z1, inB, put) {
    let any = 0;
    for (let k = 0; k < 25; k++) any = Math.max(any, chB(X0 + (k % 5) * 31.9 + 0.2, Z0 + Math.floor(k / 5) * 31.9 + 0.2, 1));
    if (any < 0.5) return;
    const pxs = [], pzs = [];
    for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) { pxs.push(FC * x - FS * z); pzs.push(FS * x + FC * z); }
    const a0 = Math.min(...pxs), a1 = Math.max(...pxs), b0 = Math.min(...pzs), b1 = Math.max(...pzs);
    const wx = (p, q) => FC * p + FS * q, wz = (p, q) => -FS * p + FC * q;
    // השדה מצויר רק במישור ורחוק מהכביש (כמו בשיידר)
    const inField = (x, z) => chB(x, z, 1) > 0.7 && chB(x, z, 3) < 0.2 && masks.at(masks.lawn, x, z) < 0.5 && masks.at(masks.sand, x, z) < 0.4 && masks.coast(x, z) < 0.5;
    const flat = (x, z) => { const h = heightAt(x, z); return Math.abs(heightAt(x + 4, z) - h) + Math.abs(heightAt(x, z + 4) - h) < 0.6; };
    for (let cz = Math.floor(b0 / F_SZ); cz <= Math.floor(b1 / F_SZ); cz++) for (let cx = Math.floor(a0 / F_SX); cx <= Math.floor(a1 / F_SX); cx++) {
      const hs = tcHash(cx + 7, cz + 7), tone = hash(cx, cz, 221), along = hs > 0.5; // along — השורות לאורך ציר z של החלקה
      const U0 = cx * F_SX, V0 = cz * F_SZ;
      const rowRot = along ? 0.31 - Math.PI / 2 : 0.31;
      // סריקה של סריג (לאורך השורה × בין השורות) בתוך החלקה והבלוק: ‏(rc, t) → העולם
      const scan = (dT, dR, fn, margin = 5) => {
        const r0 = along ? Math.max(a0, U0 + margin) : Math.max(b0, V0 + margin), r1 = along ? Math.min(a1, U0 + F_SX - margin) : Math.min(b1, V0 + F_SZ - margin);
        const t0 = along ? Math.max(b0, V0 + margin) : Math.max(a0, U0 + margin), t1 = along ? Math.min(b1, V0 + F_SZ - margin) : Math.min(a1, U0 + F_SX - margin);
        for (let n = Math.ceil(r0 / dR - 0.5); (n + 0.5) * dR < r1; n++) for (let m = Math.ceil(t0 / dT - 0.5); (m + 0.5) * dT < t1; m++) {
          const rc = (n + 0.5) * dR, t = (m + 0.5) * dT, x = along ? wx(rc, t) : wx(t, rc), z = along ? wz(rc, t) : wz(t, rc);
          if (inB(x, z)) fn(x, z, n, m);
        }
      };
      const flip = (n, m) => (hash(n, m, 222) < 0.5 ? Math.PI : 0);
      if (hs < 0.28) scan(7, 5.2, (x, z, n, m) => {
        if (!inField(x, z) || !free(x, z, 3) || !flat(x, z)) return;
        const h = hash(n, m, 223); put(h < 0.16 ? 'wheatF' : h < 0.45 ? 'wheatM' : 'wheat', x, z, 0.96 + hash(n, m, 224) * 0.12, rowRot + flip(n, m), P.white, 30);
      });
      else if (hs < 0.52 && tone < 0.5) scan(6.8, 5.1, (x, z, n, m) => {
        if (!inField(x, z) || !free(x, z, 3) || !flat(x, z)) return;
        const h = hash(n, m, 223); put(h < 0.16 ? 'cropF' : h < 0.45 ? 'cropM' : 'crop', x, z, 1, rowRot + flip(n, m), [P.crop[Math.floor(tone * 6)]], 31);
      });
      else if (hs < 0.52) scan(6.8, 5.1, (x, z, n, m) => {
        if (!inField(x, z) || !free(x, z, 3) || !flat(x, z)) return;
        put(n & 1 ? 'vineF' : 'vine', x, z, 1, rowRot, P.white, 32);
      });
      else if (hs < 0.72) scan(11, 11, (x, z, n, m) => {
        if (hash(n, m, 225) > 0.25 || !inField(x, z) || !free(x, z, 2)) return;
        put('scatter', x, z, 0.55 + hash(n, m, 226) * 0.4, hash(n, m, 227) * 6.28, P.clod, 33);
      });
      else if (hs < 0.9) scan(17, 15, (x, z, n, m) => {
        if (!inField(x, z) || !flat(x, z)) return;
        const h = hash(n, m, 228);
        if (h < 0.62 && free(x, z, 9) && farPoi(x, z, 16)) put('bale', x, z, 0.95 + h * 0.25, rowRot + (h < 0.12 ? 1.2 : 0) + (h - 0.3) * 0.5, P.white, 34);
        else if (free(x, z, 2)) put('gold', x + 3, z + 2, 0.6 + h * 0.2, h * 20, P.white, 35);
      });
      else scan(5.6, 6, (x, z, n, m) => {
        if (!inField(x, z) || !free(x, z, 3) || !flat(x, z)) return;
        put((tone < 0.55 ? 'orange' : 'apple') + ((n + m) & 1 ? 'F' : ''), x, z, 0.88 + hash(n, m, 229) * 0.3, hash(n, m, 230) * 6.28, P.white, 36);
      });
      // טרקטור בחלק מהחלקות החרושות והקצורות, ארגזים ליד הירק והמטע
      const one = (u, v, fn) => { const x = wx(U0 + u, V0 + v), z = wz(U0 + u, V0 + v); if (inB(x, z) && inField(x, z) && flat(x, z)) fn(x, z); };
      if (hs >= 0.52 && hs < 0.9 && tone < 0.4) one(30 + tone * 200, 22 + tone * 110, (x, z) => { if (free(x, z, 11) && farPoi(x, z, 20)) put('tractor', x, z, 1.15, rowRot + (tone < 0.2 ? Math.PI : 0), P.white, 37, 0); });
      if (hs < 0.52 || hs >= 0.9) for (let k = 0; k < 3; k++) one(F_SX * (0.2 + 0.3 * k), 4.1, (x, z) => { if (free(x, z, 3)) put('crates', x, z, 1.1, 0.31 + k, P.white, 38, 0); });
      // הגבול (הצד הצפוני והמערבי של כל חלקה): גדר עץ / משברת רוח / תעלה עם קנים
      for (let sd = 0; sd < 2; sd++) {
        const L = sd ? F_SZ : F_SX, t = hash(cx, cz, 231 + sd), n = Math.floor((L - 8) / 6);
        if (t > 0.8) continue;
        for (let k = 0; k < n; k++) {
          const s = 4 + (k + 0.5) * 6, off = t < 0.42 ? 2.3 : 3.0, x = sd ? wx(U0 + off, V0 + s) : wx(U0 + s, V0 + off), z = sd ? wz(U0 + off, V0 + s) : wz(U0 + s, V0 + off);
          if (!inB(x, z) || !inField(x, z) || !free(x, z, 3.2)) continue;
          const r = sd ? 0.31 - Math.PI / 2 : 0.31, h = hash(cx * 40 + k, cz, 233 + sd);
          if (t < 0.42) { if (h > 0.08) put('fence', x, z, 1, r, P.white, 40, 0); } else if (t < 0.62) { if (h > 0.12) put('windbreak', x, z, 0.9 + h * 0.35, r + (h < 0.5 ? Math.PI : 0), P.white, 41); } else if (h > 0.45) put('cane', x, z, 0.6 + h * 0.35, h * 9, P.white, 42, -0.1);
        }
      }
    }
  }

  // ---------- רצועת החוף של הטיילת: שלוש שורות שמשיות, מגבות, סירות, סוכות מציל ----------
  // המידה לרוחב — המרחק מקו המים (coastSigned); לאורך — z. פנוי: פס ליד המים, פס ליד הטיילת ומקומות המשימה
  function beach(X0, Z0, X1, Z1, inB, put) {
    const clear = (x, z, m) => { if (x < 904 + m && z > 1395 - m && z < 1508 + m) return false; /* פארק הטיילת (city/funpark) */ for (const [a, c, r] of BEACH_FREE) if ((a - x) ** 2 + (c - z) ** 2 < (r + m) ** 2) return false; return farPoi(x, z, 12 + m); };
    const okS = (x, z, m = 1.5) => inB(x, z) && masks.at(masks.sand, x, z) > 0.5 && clear(x, z, m) && !masks.occupied(x, z, 2);
    // x של קו המים בשורה z: חיפוש חצייה
    const shoreX = (z) => { let a = 780, c = 960; for (let k = 0; k < 9; k++) { const m = (a + c) / 2; if (coastSigned(m, z) > 0) c = m; else a = m; } return (a + c) / 2; };
    const S = 6.6;
    for (let n = Math.floor(Math.max(Z0, 1296) / S); n * S < Math.min(Z1, 1986); n++) {
      const z = n * S, sx = shoreX(z), g = Math.floor(n / 7), gap = n % 7 >= 6, dir = -Math.PI / 2; // ‏+z המקומי — מערבה, אל הים
      const hg = hash(g, 5, 241);
      if (!gap && hg < 0.88) for (let r = 0; r < 3; r++) {
        const x = sx + 15 + r * 6.2 + (hash(n, r, 242) - 0.5) * 0.5, zz = z + (r % 2) * 0.9;
        if (hash(n, r, 243) < (r === 2 ? 0.45 : 0.1) || !okS(x, zz)) continue;
        put('parasol' + [0, 2, 4, 1, 3][((g % 5) + 5) % 5], x, zz, 1, dir + (hash(n, r, 245) - 0.5) * 0.22, P.white, 50, 0);
      }
      const h = hash(n, 7, 246), xt = sx + 10.5 + h * 1.5; // מגבות לפני השמשיות
      if (h < 0.4 && okS(xt, z + 2, 1)) put(h < 0.2 ? 'towelA' : 'towelB', xt, z + 2, 1, dir + (h - 0.2) * 3, P.white, 51, 0.01);
      if (gap && okS(sx + 9.5, z, 1) && hg < 0.45) put(hg < 0.22 ? 'boatA' : 'boatB', sx + 10, z, 1, 0.35 + hg * 2, P.white, 52, -0.03);
      const xw = sx + 6 + hash(n, 8, 247) * 5; // קו הסחף: אצות, אבנים, עץ
      if (okS(xw, z + 3, 0)) put(h < 0.6 ? 'seaweed' : h < 0.8 ? 'scatter' : 'driftwood', xw, z + 3, h < 0.8 ? 0.6 + h * 0.5 : 0.8, -Math.PI / 2 + h * 0.6, h < 0.6 ? P.weed : h < 0.8 ? P.wet : P.drift, 53, 0);
    }
    for (const z of [1345, 1765]) { const x = shoreX(z) + 11; if (okS(x, z, 0)) put('hut', x, z, 1, -Math.PI / 2, P.white, 54, 0); }
  }

  return { block };
}

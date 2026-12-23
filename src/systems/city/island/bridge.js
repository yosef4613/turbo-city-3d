// הגשר האדום — גשר תלוי גדול (בהשראת הגשרים התלויים המפורסמים) מעל המפרץ, מהחוף הצפוני אל אי הדקל.
// הסיפון, המדרכות והמעקה (עם ההתנגשות) נבנים ב-city/bridges.js כמו כל גשר (bridgeType 'golden'); כאן: שני המגדלים המדורגים,
// הכבלים, המיתרים, המסבך שמתחת לסיפון, גושי העיגון והפנסים. אותה פונקציה בונה גם את הצללית הרחוקה (far: מעט משולשים, מעט צרה יותר
// — כך שהיא תמיד בתוך הגרסה הקרובה ואין צורך להחליף ביניהן).
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';

const RED = col('#DA4B2C'), RED_D = col('#A83521'), CONC = col('#C9C2B4'), AMB = col('#FFC36B'), STEEL = col('#CC4428');
export const BRIDGE = { t0: 0.225, t1: 0.775, H: 84, off: 14.6 };

/** הקו של הסיפון מהדגימות של הרשת: at(u) → { x, y, z, tx, tz } (u — מ' מהחוף הצפוני), L */
export function deckLine(net) {
  const q = net.E.find((e) => e.e.bridgeType === 'golden');
  const S = q && (q.draw || q.samples);
  if (!S || S.length < 2) return null;
  const s0 = S[0].s, L = S[S.length - 1].s - s0;
  const at = (u) => {
    const s = s0 + Math.max(0, Math.min(L, u));
    let i = 0, j = S.length - 1;
    while (j - i > 1) { const m = (i + j) >> 1; if (S[m].s <= s) i = m; else j = m; }
    const a = S[i], b = S[j], t = (s - a.s) / (b.s - a.s || 1);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: (a.deck ?? 2) + ((b.deck ?? 2) - (a.deck ?? 2)) * t, tx: a.tx, tz: a.tz };
  };
  return { q, L, at };
}

/** הגובה של הכבל הראשי ב-u */
export function cableY(D, u) {
  const { L, at } = D, a = L * BRIDGE.t0, b = L * BRIDGE.t1;
  const ya = at(a).y + BRIDGE.H, yb = at(b).y + BRIDGE.H;
  if (u <= a) { const e = at(6).y + 1.6, t = Math.max(0, (u - 6) / (a - 6)); return e + (ya - e) * (t * 0.8 + t * t * 0.2); }
  if (u >= b) { const e = at(L - 6).y + 1.6, t = Math.max(0, (L - 6 - u) / (L - 6 - b)); return e + (yb - e) * (t * 0.8 + t * t * 0.2); }
  const t = (u - a) / (b - a), low = at((a + b) / 2).y + 4.2, lin = ya + (yb - ya) * t, mid = (ya + yb) / 2;
  return lin - (mid - low) * 4 * t * (1 - t);
}

export function buildBridge(g, D, opt) { const it = bridgeSteps(g, D, opt); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
/** אותה בנייה בפרוסות — לבנייה תוך כדי נסיעה */
export function* bridgeSteps(g, D, { far = false, water = () => true, H = () => 0, range = [0, 1] } = {}) {
  if (!D) return null;
  const { L, at } = D, off = BRIDGE.off;
  const u0 = L * range[0], u1 = L * range[1], IN = (u) => u >= u0 && u < u1 + (range[1] >= 1 ? 1 : 0); // רק החלק הזה של הגשר (גוש ציור)
  const P = (c, l, y) => [c.x - c.tz * l, y, c.z + c.tx * l]; // l — ימינה מקו האמצע
  const lit = (a) => [K.PLAIN, 0, 3, a], par = lit(0);
  const towers = [];
  const k = far ? 0.86 : 1;
  for (const f of [BRIDGE.t0, BRIDGE.t1]) {
    if (!IN(L * f)) continue;
    const c = at(L * f), ang = Math.atan2(c.tz, c.tx), dk = c.y;
    const top = dk + BRIDGE.H;
    // בסיס בטון במים: גוש ארוך עם שפה
    if (!far) {
      g.box(c.x, -4, c.z, 17, off * 2 + 13, 8.2, ang, CONC, lit(0.12), { topCol: mixCol(CONC, [1, 1, 1], 0.2) });
      g.box(c.x, 4.2, c.z, 12, off * 2 + 8.6, 1.6, ang, CONC, lit(0.2));
    } else g.box(c.x, -4, c.z, 13, off * 2 + 9, 8, ang, CONC, lit(0.12));
    // הרגליים: ארבע דרגות שמצטמצמות כלפי מעלה; בלילה מוארות מלמטה (עוצמה יורדת)
    const T = BRIDGE.H / 62, tiers = [[5.6, dk + 2, 7.4, 4.8, 0.9], [dk + 2, dk + 21 * T, 6.5, 4.3, 0.75], [dk + 21 * T, dk + 38 * T, 5.7, 3.8, 0.5], [dk + 38 * T, dk + 52 * T, 4.9, 3.3, 0.36], [dk + 52 * T, top + 1.6, 4.2, 2.9, 0.28]];
    for (const sd of [-1, 1]) {
      const b = P(c, off * sd, 0);
      for (const [y0, y1, w, d, a] of tiers) {
        g.box(b[0], y0, b[2], w * k, d * k, y1 - y0, ang, RED, lit(a));
        // צלעות אנכיות (הסגנון המדורג): פסים בולטים בפאות שפונות לכביש
        if (!far) for (const e of [-1, 1]) {
          g.box(b[0] + c.tx * (w / 2) * e, y0, b[2] + c.tz * (w / 2) * e, 0.5, d * 0.42, y1 - y0 - 0.9, ang, RED_D, lit(a * 0.8));
          g.box(b[0] - c.tz * (d / 2) * e, y0, b[2] + c.tx * (d / 2) * e, w * 0.42, 0.4, y1 - y0 - 0.9, ang, RED_D, lit(a * 0.8));
        }
      }
      // ראש הרגל: אוכף הכבל ואור אדום
      if (!far) g.box(b[0], top + 1.6, b[2], 4.4, 2.2, 1.1, ang, RED_D, lit(0.3));
      g.box(b[0], top + (far ? 1.4 : 2.7), b[2], 0.8, 0.8, 0.8, ang, col('#ff3020'), [K.GLOW, 0, 3, 0]);
    }
    // קורות הרוחב: מתחת לסיפון ועוד ארבע מעליו, הולכות ונמוכות; עם שיבוץ של פסים אנכיים (ארט־דקו)
    const beams = [[dk - 5.6, 4.0, 2.6, 0.6], [dk + 19 * T, 7, 3, 0.7], [dk + 36.4 * T, 6, 2.7, 0.5], [dk + 50.6 * T, 5.2, 2.4, 0.36], [top - 4.4, 5.4, 2.4, 0.3]];
    for (const [y, h, w, a] of beams) {
      g.box(c.x, y, c.z, w * k, off * 2 - 2.6, h * (far ? 0.9 : 1), ang, RED, lit(a), { bottom: !far });
      if (!far && y > dk) for (let j = -4; j <= 4; j++) { const q = P(c, j * 2.5, 0); g.box(q[0], y + 0.5, q[2], w + 0.5, 0.8, h - 1, ang, RED_D, lit(a * 0.8), { noTop: true }); }
      // פינות משופעות מתחת לקורות
      if (!far && y > dk) for (const sd of [-1, 1]) { const q0 = P(c, (off - 2) * sd, y - 3.4), q1 = P(c, (off - 5.4) * sd, y + 0.3); g.beam(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], 1.2, RED, lit(a)); }
    }
    towers.push({ x: c.x, z: c.z, y: top, u: L * f });
    yield;
  }
  // הכבלים הראשיים והמיתרים
  const step = far ? 20 : 7.5, n = Math.round(L / step), cab = far ? 0.75 : 0.95;
  const a0 = 6, a1 = L - 6;
  for (const sd of [-1, 1]) {
    let prev = null;
    const us = [];
    for (let i = 0; i <= n; i++) us.push(a0 + ((a1 - a0) * i) / n);
    for (const t of [BRIDGE.t0, BRIDGE.t1]) us.push(L * t);
    us.sort((x, y) => x - y);
    for (let i = 0; i < us.length; i++) {
      const u = us[i];
      if (i % 16 === 15) yield;
      const c = at(u), y = cableY(D, u), q = P(c, off * sd, y);
      if (prev && u - prev.u > 0.05 && IN(prev.u)) g.beam(prev.q[0], prev.q[1], prev.q[2], q[0], q[1], q[2], cab, STEEL, lit(0.35));
      prev = { u, q };
      if (far || !IN(u)) continue;
      const near = Math.min(Math.abs(u - L * BRIDGE.t0), Math.abs(u - L * BRIDGE.t1));
      if (near > 4 && y - c.y > 2.4) g.beam(q[0], c.y + 0.1, q[2], q[0], y, q[2], 0.16, STEEL, lit(0.2));
      // נורות לאורך הכבל — שרשרת אור בלילה
      if (i % 2 === 0) g.box(q[0], y + 0.5, q[2], 0.42, 0.42, 0.42, 0, AMB, [K.LAMP, 0, 3, 0]);
    }
    yield;
    if (far) continue;
    // המסבך לאורך הסיפון: מיתר תחתון, אלכסונים לסירוגין, ועמודונים
    const m = Math.round((a1 - a0) / 7.5);
    for (let i = 0; i < m; i++) {
      if (i % 10 === 9) yield;
      if (!IN(a0 + ((a1 - a0) * i) / m)) continue;
      const c0 = at(a0 + ((a1 - a0) * i) / m), c1 = at(a0 + ((a1 - a0) * (i + 1)) / m);
      const lo = 3.7, hi = 0.15, l = (off - 1.6) * sd;
      const A = P(c0, l, c0.y - lo), B = P(c1, l, c1.y - lo), A1 = P(c0, l, c0.y - hi), B1 = P(c1, l, c1.y - hi);
      if (A[1] < 1.2 || (!water(A[0], A[2]) && A[1] < H(A[0], A[2]) + 1)) continue;
      g.beam(A[0], A[1], A[2], B[0], B[1], B[2], 0.5, RED, lit(0.25));
      if (i % 2) g.beam(A[0], A[1], A[2], B1[0], B1[1], B1[2], 0.34, RED, par); else g.beam(A1[0], A1[1], A1[2], B[0], B[1], B[2], 0.34, RED, par);
      g.beam(A[0], A[1], A[2], A1[0], A1[1], A1[2], 0.28, RED, par);
      if (sd > 0) { const C0 = P(c0, -l, c0.y - lo); g.beam(A[0], A[1], A[2], C0[0], C0[1], C0[2], 0.4, RED_D, par); }
    }
    // פנסים בסגנון: עמוד אדום עם זרוע וראש ענבר, כל 30 מ', בשפה החיצונית של המדרכה
    for (let u = 24, i = 0; u < L - 20; u += 30, i++) {
      if (Math.min(Math.abs(u - L * BRIDGE.t0), Math.abs(u - L * BRIDGE.t1)) < 6 || !IN(u)) continue;
      const c = at(u), b = P(c, 11.35 * sd, c.y + 0.25), h = P(c, 9.3 * sd, 0), ang = Math.atan2(c.tz, c.tx);
      g.cyl(b[0], b[1], b[2], 0.17, 0.11, 8, 6, RED, lit(0.15), { noTop: true });
      g.beam(b[0], b[1] + 8, b[2], h[0], b[1] + 8.5, h[2], 0.14, RED, lit(0.15));
      g.box(h[0], b[1] + 8.0, h[2], 0.95, 0.5, 0.34, ang, AMB, [K.LAMP, 0, 3, 0], { bottom: true });
    }
  }
  if (far) { // רצועת הסיפון הרחוקה (מתחת לאריחי העיר — נראית רק מעבר לטווח שלהם)
    const m = 24;
    for (let i = 0; i < m; i++) { const c0 = at((L * i) / m), c1 = at((L * (i + 1)) / m); g.beam(c0.x, c0.y - 1.6, c0.z, c1.x, c1.y - 1.6, c1.z, 2.2, RED, lit(0.1)); }
    for (let u = 40; u < L - 30; u += 40) for (const sd of [-1, 1]) { const c = at(u), y = cableY(D, u), q = P(c, off * sd, y); if (y - c.y > 6) g.beam(q[0], c.y, q[2], q[0], y, q[2], 0.3, STEEL, lit(0.2)); if (sd > 0) { const w = P(c, 11 * sd, c.y + 7); g.box(w[0], w[1], w[2], 1, 1, 1, 0, AMB, [K.LAMP, 0, 3, 0]); } }
  } else {
    // גושי העיגון בשני הקצוות: בטון מדורג משני צדי הכביש
    for (const [u, dir] of [[5, 1], [L - 5, -1]]) for (const sd of [-1, 1]) {
      if (!IN(u)) continue;
      const c = at(u), b = P(c, (off + 0.6) * sd, 0), ang = Math.atan2(c.tz, c.tx), y0 = -1.5;
      if (H(b[0], b[2]) < -3) continue;
      g.box(b[0], y0, b[2], 9, 4.2, c.y + 1.4 - y0, ang, CONC, lit(0.15));
      g.box(b[0] - c.tx * 1.5 * dir, c.y + 1.4, b[2] - c.tz * 1.5 * dir, 5, 3, 1.5, ang, RED, lit(0.3));
    }
  }
  return { towers };
}
/** תיבות ההתנגשות של רגלי המגדלים (מעל הסיפון — מחוץ למדרכה; ובמים — הבסיס) */
export function bridgeColliders(D, add) {
  if (!D) return;
  for (const f of [BRIDGE.t0, BRIDGE.t1]) {
    const c = D.at(D.L * f);
    const R = (l0, l1, a) => [[-a, l0], [a, l0], [a, l1], [-a, l1]].map(([q, l]) => [c.x + c.tx * q - c.tz * l, c.z + c.tz * q + c.tx * l]);
    const box = (ring, y0, y1, id) => { let a = Infinity, b = Infinity, p = -Infinity, q = -Infinity; for (const [x, z] of ring) { a = Math.min(a, x); p = Math.max(p, x); b = Math.min(b, z); q = Math.max(q, z); } add({ minX: a, maxX: p, minZ: b, maxZ: q, h: y1 - y0, y0, y1, id }, ring); };
    for (const sd of [-1, 1]) box(R(sd > 0 ? BRIDGE.off - 1.6 : -BRIDGE.off - 2.3, sd > 0 ? BRIDGE.off + 2.3 : -BRIDGE.off + 1.6, 3), 0, c.y + BRIDGE.H, 'redbridge:t' + (f < 0.5 ? 0 : 1) + sd);
    // הבסיס במים (לסירות): משני צדי הסיפון בלבד — קופסה שמרכזה מתחת לסיפון נחשבת אצל הולך הרגל לקיר בגובה הכביש
    for (const sd of [-1, 1]) box(R(sd > 0 ? 13 : -BRIDGE.off - 6.5, sd > 0 ? BRIDGE.off + 6.5 : -13, 8.5), -5, 5.6, 'redbridge:p' + (f < 0.5 ? 0 : 1) + sd);
  }
}

/** שלוליות האור של פנסי הגשר (city/lamps.js) — אותם מקומות כמו הפנסים שב-buildBridge */
export function bridgeLights(D) {
  const out = [];
  if (!D) return out;
  for (let u = 24; u < D.L - 20; u += 30) {
    if (Math.min(Math.abs(u - D.L * BRIDGE.t0), Math.abs(u - D.L * BRIDGE.t1)) < 6) continue;
    const c = D.at(u);
    for (const sd of [-1, 1]) out.push({ x: c.x - c.tz * 9.3 * sd, z: c.z + c.tx * 9.3 * sd, y: c.y + 8.25, h: 8, sel: 1, r: 19 });
  }
  return out;
}

// בית השחקן — הצדדים של חדר (r4-gfx-inside2): לכל חדר ארבעה קירות מבפנים, עם הפתחים שבהם (דלתות פנימיות, חלונות ודלתות של
// המעטפת, וגבול פתוח בלי קיר). על הצדדים האלה בונים את פני הקיר, החיפויים, הפנלים, הווילונות והתמונות.
import { WT, EXT_IN } from './plan8.js';

const eq = (a, b) => Math.abs(a - b) < 1e-6;

// צד: { id, r, lo, hi — תחום לאורך הקיר (מטרים במרחב הבניין), inward — הכיוון פנימה, pt(u) → [x, z] על פני הקיר, holes: [{a, b, lo, hi, o?, open?}] }
export function sidesOf(g, site, f, r) {
  const out = [];
  // בפינה שהצד הסמוך שלה פתוח (בלי קיר) — פני הקיר ממשיכים עד הגבול
  const openAt = (id, u) => g.edges.some((e) => e.k === 'open' && (e.a === r || e.b === r) && !!e.v === (id === 'E' || id === 'W') && eq(e.v ? e.x : e.y, id === 'N' ? r.y0 : id === 'S' ? r.y1 : id === 'W' ? r.x0 : r.x1) && u > (e.v ? e.y0 : e.x0) - 0.02 && u < (e.v ? e.y1 : e.x1) + 0.02);
  const mg = (id, u) => (openAt(id, u) ? 0 : r['m' + id] - 0.004);
  for (const id of ['N', 'E', 'S', 'W']) {
    const v = id === 'E' || id === 'W', line = id === 'N' ? r.y0 : id === 'S' ? r.y1 : id === 'W' ? r.x0 : r.x1, m = r['m' + id], ext = m > WT;
    const plane = line + (id === 'N' || id === 'W' ? 1 : -1) * (ext ? EXT_IN - 0.006 : WT / 2 + 0.002);
    const a0 = v ? r.y0 : r.x0, a1 = v ? r.y1 : r.x1, lo = a0 + mg(v ? 'N' : 'W', line), hi = a1 - mg(v ? 'S' : 'E', line), holes = [];
    if (ext) {
      const X = !eq(line, 0) && !eq(line, v ? site.W : site.D); // קיר חיצוני שאינו על קו הבניין (מרפסת הגג בארמון)
      if (X) { if (id === 'S') for (const c of [2.2, 6.2, 10.2]) if (c + 0.75 > a0 && c - 0.75 < a1) holes.push({ a: Math.max(lo, c - 0.75), b: Math.min(hi, c + 0.75), lo: 0, hi: 2.5, o: { kind: 'french' } }); }
      else for (const o of site.openings) if (o.side === id && o.f === f && o.b > a0 && o.a < a1) holes.push({ a: Math.max(lo, o.a), b: Math.min(hi, o.b), lo: o.lo, hi: o.hi, o });
    } else {
      const iv = [];
      for (const w of g.walls) { const wv = eq(w.x0, w.x1); if (wv !== v || !eq(v ? w.x0 : w.y0, line)) continue; iv.push(v ? [Math.min(w.y0, w.y1), Math.max(w.y0, w.y1)] : [Math.min(w.x0, w.x1), Math.max(w.x0, w.x1)]); }
      for (const q of g.gaps) if (!!q.v === v && eq(q.v ? q.x : q.y, line) && q.r.includes(r)) { iv.push([q.a, q.b]); holes.push({ a: q.a, b: q.b, lo: 0, hi: 2.16, door: true }); }
      iv.sort((p, q) => p[0] - q[0]); let c = a0; for (const [p, q] of iv) { if (p > c + 0.02 && p <= a1) holes.push({ a: c, b: Math.min(p, a1), lo: 0, hi: 99, open: true }); c = Math.max(c, q); } if (c < a1 - 0.02) holes.push({ a: c, b: a1, lo: 0, hi: 99, open: true });
    }
    const x = site.x0, z = site.z0, back = (it) => (id === 'N' ? it.y0 : id === 'S' ? it.y1 : id === 'W' ? it.x0 : it.x1);
    out.push({
      id, r, v, line, plane, lo, hi, ext, holes: holes.sort((p, q) => p.a - q.a), inward: id === 'N' ? [0, 1] : id === 'S' ? [0, -1] : id === 'W' ? [1, 0] : [-1, 0],
      ry: id === 'N' ? 0 : id === 'S' ? Math.PI : id === 'W' ? Math.PI / 2 : -Math.PI / 2, pt: (u) => (v ? [x + plane, z + u] : [x + u, z + plane]),
      near: (it, d) => Math.abs(back(it) - plane) < d, u0: (it) => (v ? it.y0 : it.x0), u1: (it) => (v ? it.y1 : it.x1),
    });
  }
  return out;
}
// הקטעים הפנויים מפתחים ברצועת הגובה y0..y1 (pad — שוליים מכל פתח)
export function spans(s, y0, y1, pad = 0) {
  const out = []; let c = s.lo;
  for (const h of s.holes.filter((q) => q.lo < y1 && q.hi > y0).sort((p, q) => p.a - q.a)) { if (h.a - pad > c + 0.02) out.push([c, h.a - pad]); c = Math.max(c, h.b + pad); }
  if (s.hi > c + 0.02) out.push([c, s.hi]);
  return out.map(([a, b]) => [a, Math.min(b, s.hi)]).filter(([a, b]) => b - a > 0.02); // פתח שמעבר לקצה הקיר (מדרגות) לא מאריך אותו לחדר השכן
}
// פני הקיר בין הגבהים y0..y1 (מהרצפה), עם החורים. off — הבלטה מהקיר
export function cover(X, s, y0, y1, c, k, off = 0) {
  const { B, ih } = X, Y = X.y0, L = s.hi - s.lo, n = s.inward, us = [s.lo, s.hi];
  const piece = (a, b, lo, hi) => { if (b - a < 0.004 || hi - lo < 0.004) return; const p = s.pt(a), q = s.pt(b); B.wall(p[0] + n[0] * off, p[1] + n[1] * off, q[0] + n[0] * off, q[1] + n[1] * off, Y + lo, Y + hi, n[0], n[1], c, k, a - s.lo, L, lo, ih); };
  const H = s.holes.filter((h) => h.lo < y1 && h.hi > y0 && h.b > s.lo && h.a < s.hi); for (const h of H) us.push(Math.max(s.lo, h.a), Math.min(s.hi, h.b));
  us.sort((a, b) => a - b);
  let run = null; const flush = () => { if (run) { piece(run[0], run[1], y0, y1); run = null; } };
  for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1]; if (b - a < 1e-4) continue; const m = (a + b) / 2, hs = H.filter((h) => m > h.a && m < h.b).sort((p, q) => p.lo - q.lo);
    if (!hs.length) { if (run) run[1] = b; else run = [a, b]; continue; }
    flush(); let y = y0; for (const h of hs) { if (h.lo > y) piece(a, b, y, Math.min(h.lo, y1)); y = Math.max(y, h.hi); } if (y < y1) piece(a, b, y, y1);
  }
  flush();
}
// פס לאורך הקיר (פנל, כרכוב, מעקה): חזית + מדף עליון (mode 0/1) או תחתון (2); 1 — שניהם
export function trim(X, s, y, h, d, c, k, mode = 0) {
  const { B } = X, n = s.inward, Y = X.y0; B.edge = 0;
  for (const [a, b] of spans(s, y + 0.001, y + h - 0.001, 0)) {
    const p = s.pt(a), q = s.pt(b), o = (e, z) => [e[0] + n[0] * z, e[1] + n[1] * z], flip = (q[1] - p[1]) * -n[0] + (q[0] - p[0]) * n[1] < 0, A = flip ? q : p, E = flip ? p : q, A1 = o(A, d), E1 = o(E, d), y0 = Y + y, y1 = y0 + h;
    B.quad([A1[0], y0, A1[1]], [E1[0], y0, E1[1]], [E1[0], y1, E1[1]], [A1[0], y1, A1[1]], [n[0], 0, n[1]], c, k);
    if (mode !== 2) B.quad([A1[0], y1, A1[1]], [E1[0], y1, E1[1]], [E[0], y1, E[1]], [A[0], y1, A[1]], [0, 1, 0], c, k);
    if (mode) B.quad([A[0], y0, A[1]], [E[0], y0, E[1]], [E1[0], y0, E1[1]], [A1[0], y0, A1[1]], [0, -1, 0], c, k);
  }
  B.edge = 1;
}
// מערכת מקומית על הקיר: המקור בנקודה u לאורך הקיר ובגובה y, ‎+Z פונה אל תוך החדר
export function onWall(X, s, u, y, fn) { const p = s.pt(u); X.B.at(p[0], X.y0 + y, p[1], s.ry); fn(); X.B.pop(); }

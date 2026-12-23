// החווה — שתי החממות: שלדת צינורות עם חמש קשתות (האמצעית — מעל המעבר), יריעה שקופה ברשת אחת, טפטוף, מאווררים ומנורות גידול.
// נכנסים ממערב (מהחצר) אל המעבר שבין שתי החלקות, ויוצאים ממזרח.
import { BUILD, PLOTS } from '../../shared/farm.js';
import { P0, LAMP, C, col } from './site_kit.js';

const SEG = 6;
export function* buildGreenhouses(k) {
  for (const id of ['ghW', 'ghE']) yield* one(k, id, BUILD[id]);
}
function* one(k, id, b) {
  const U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, HL = k.HL, yg = HL(b.u, b.v), Y = (h) => yg + h, vc = b.v;
  const E = [V0, V0 + 9.3, vc - 3.35, vc + 3.35, V1 - 9.3, V1], pipe = '#dfe5e6', eave = Y(b.h), rise = [2.0, 2.0, 1.75, 2.0, 2.0];
  const arc = (i, t) => { const a = Math.PI * t; return [E[i] + (E[i + 1] - E[i]) * (0.5 - Math.cos(a) / 2), eave + Math.sin(a) * rise[i]]; };
  const low = (u, v) => HL(u, v) - 0.4, D = [vc - b.dw / 2, vc + b.dw / 2], DH = 2.9;
  // ---------- שלדה (רחוק): קשתות הקצה וכל שנייה, מרזבים, קורות ועמודים ----------
  const ribs = 8, ru = (i) => U0 + ((U1 - U0) * i) / ribs;
  const rib = (u, t) => { for (let i = 0; i < 5; i++) for (let s = 0; s < SEG; s++) { const [v0, y0] = arc(i, s / SEG), [v1, y1] = arc(i, (s + 1) / SEG); k.beam([u, y0, v0], [u, y1, v1], t, pipe); } };
  const post = (u, t) => { for (const v of E) k.box(u, v, low(u, v), t, t, eave - low(u, v), pipe); };
  k.use('walls'); {
    for (let i = 0; i <= ribs; i += 2) { rib(ru(i), i % ribs ? 0.09 : 0.13); post(ru(i), 0.12); }
    for (const v of E) k.box(b.u, v, eave - 0.08, b.w, 0.2, 0.14, '#c3cbce', P0, { bottom: true });
    for (let i = 0; i < 5; i++) { const [v, y] = arc(i, 0.5); k.box(b.u, v, y - 0.05, b.w, 0.08, 0.1, pipe, P0, { bottom: true }); }
    // מסד בטון נמוך וקורת אמצע לאורך הקירות
    for (const v of [V0, V1]) { k.box(b.u, v, low(b.u, v) - 0.3, b.w, 0.22, HL(b.u, v) + 0.35 - low(b.u, v) + 0.3, '#b8b4aa'); k.box(b.u, v, Y(1.7), b.w, 0.07, 0.08, pipe); }
    for (const u of [U0, U1]) for (const [p, q] of [[V0, D[0]], [D[1], V1]]) { k.box(u, (p + q) / 2, low(u, vc) - 0.3, 0.22, q - p, HL(u, vc) + 0.35 - low(u, vc) + 0.3, '#b8b4aa'); k.box(u, (p + q) / 2, Y(1.7), 0.07, q - p, 0.08, pipe); } yield;
    for (const u of [U0, U1]) { for (const v of D) k.box(u, v, low(u, v), 0.18, 0.18, Y(DH) - low(u, v), '#4d7a62'); k.box(u, vc, Y(DH), 0.2, b.dw + 0.18, 0.18, '#4d7a62'); }
  }
  yield;
  // ---------- היריעה: גג, קירות צד, חזיתות ----------
  const g = k.pane, y0 = (u, v) => HL(u, v) + 0.33;
  for (let i = 0; i < 5; i++) for (let s = 0; s < SEG; s++) { const [v0, a] = arc(i, s / SEG), [v1, c] = arc(i, (s + 1) / SEG); g([U0, a, v0], [U1, a, v0], [U1, c, v1], [U0, c, v1]); for (const u of [U0, U1]) g([u, eave, v0], [u, eave, v1], [u, c, v1], [u, a, v0]); }
  for (const v of [V0, V1]) g([U0, y0(U0, v), v], [U1, y0(U1, v), v], [U1, eave, v], [U0, eave, v]);
  for (const u of [U0, U1]) { for (const [p, q] of [[V0, D[0]], [D[1], V1]]) g([u, y0(u, p), p], [u, y0(u, q), q], [u, eave, q], [u, eave, p]); g([u, Y(DH), D[0]], [u, Y(DH), D[1]], [u, eave, D[1]], [u, eave, D[0]]); }
  // ---------- פרטים (קרוב) ----------
  k.use('detail'); {
    for (let i = 1; i <= ribs; i += 2) { rib(ru(i), 0.07); for (const v of E) if (v === V0 || v === V1) k.box(ru(i), v, low(ru(i), v), 0.09, 0.09, eave - low(ru(i), v), pipe); }
    for (const i of [2, 4, 6]) k.box(ru(i), vc, eave - 0.25, 0.07, b.d, 0.07, pipe, P0, { bottom: true }); // קורות קשר
    // דלתות הזזה פתוחות
    for (const u of [U0, U1]) for (const s of [-1, 1]) { const v = vc + s * (b.dw * 0.75), o = u + (u < b.u ? -0.12 : 0.12), y = HL(u, v) + 0.05; for (const e of [-0.76, 0.76]) k.box(o, v + e, y, 0.06, 0.08, 2.75, '#4d7a62'); for (const h of [0, 1.0, 2.7]) k.box(o, v, y + h, 0.06, 1.6, 0.08, '#4d7a62'); g([o, y, v - 0.76], [o, y, v + 0.76], [o, y + 2.7, v + 0.76], [o, y + 2.7, v - 0.76]); } yield;
    // שביל המעבר: לוחות בטון לאורך u
    k.pad(U0 - 0.6, vc - 1.35, U1 + 0.6, vc + 1.35, [1.45, 1.35], () => col('#b9b4a6'), P0, 0.05, (i, j) => 0.9 + ((i * 7 + j * 3) % 5) * 0.035);
    for (const e of [-1.45, 1.45]) for (let i = 0; i < 10; i++) { const a = U0 + 0.4 + (i * (b.w - 0.8)) / 10, c = a + (b.w - 0.8) / 10; k.beam([a, HL(a, vc + e) + 0.06, vc + e], [c, HL(c, vc + e) + 0.06, vc + e], 0.12, '#8f8b80'); }
    // השקיה: צינור ראשי לאורך כל חלקה, קווי טפטוף תלויים ומסנן ליד הדלת
    for (const p of PLOTS) if (p.gh === id) {
      const v = p.v < vc ? p.v1 + 0.35 : p.v0 - 0.35, s = p.v < vc ? -1 : 1;
      for (let i = 0; i < 8; i++) { const a = p.u0 + (i * p.w) / 8, c = a + p.w / 8; k.beam([a, HL(a, v) + 0.12, v], [c, HL(c, v) + 0.12, v], 0.085, '#23282b'); k.box(a + 0.3, v, HL(a, v) + 0.1, 0.07, 0.07, 0.3, '#2f6fb0'); }
      for (const f of [0.26, 0.74]) k.beam([p.u0, Y(2.55), p.v0 + p.d * f], [p.u1, Y(2.55), p.v0 + p.d * f], 0.045, '#23282b');
      for (let i = 0; i < 12; i++) for (const f of [0.26, 0.74]) k.box(p.u0 + ((i + 0.5) * p.w) / 12, p.v0 + p.d * f, Y(2.36), 0.05, 0.05, 0.2, '#4d9ad0');
      void s;
    } yield;
    { const u = U0 + 0.9, v = vc - 2.4, y = HL(u, v); k.cyl(u, v, y, 0.3, 0.3, 0.85, 10, '#2f6fb0'); k.cyl(u, v, y + 0.85, 0.3, 0.08, 0.16, 10, '#2f6fb0'); k.cyl(u + 0.75, v, y, 0.2, 0.2, 0.6, 9, '#e9ede9'); k.beam([u, y + 0.5, v], [u + 0.75, y + 0.5, v], 0.07, '#23282b'); }
    // מאווררים: בחזית המזרחית מעל הדלת (קיר) ותלויים במעבר
    for (const u of [U0, U1]) for (const v of [vc - 7.4, vc + 7.4]) { const y = Y(2.0); k.box(u, v, y, 0.3, 1.3, 1.3, '#aeb7ba'); for (const e of [-0.16, 0.16]) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; k.quad([u + e, y + 0.65, v], [u + e, y + 0.65 + Math.sin(a) * 0.55, v + Math.cos(a) * 0.55], [u + e, y + 0.65 + Math.sin(a + 0.7) * 0.55, v + Math.cos(a + 0.7) * 0.55], [u + e, y + 0.65, v], '#4a5357'); } } yield;
    for (const f of [0.28, 0.72]) { const u = U0 + b.w * f, y = Y(3.2); k.box(u, vc, y + 0.35, 0.03, 0.03, 0.6, C.dark); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, c = ((i + 1) / 10) * 6.283; k.beam([u, y + Math.sin(a) * 0.38, vc + Math.cos(a) * 0.38], [u, y + Math.sin(c) * 0.38, vc + Math.cos(c) * 0.38], 0.09, '#8b979c'); } for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; k.beam([u, y, vc], [u, y + Math.sin(a) * 0.32, vc + Math.cos(a) * 0.32], 0.12, '#5a656a'); } }
    // מנורות גידול לאורך כל חלקה (נדלקות בלילה)
    for (const i of [1, 3, 5, 7]) for (const v of [vc - 11.5, vc + 11.5]) { k.box(ru(i), v, Y(3.12), 0.24, 5.2, 0.12, '#e6eaea'); k.box(ru(i), v, Y(3.08), 0.18, 5, 0.05, '#ffdca8', LAMP, { bottom: true, noTop: true }); } yield;
    // מדפי שתילים ועגלת ארגזים ליד הכניסה
    for (let j = 0; j < 3; j++) { const u = U1 - 1.6, v = vc - 2.35, y = HL(u, v); k.box(u, v, y + 0.35 + j * 0.5, 2.2, 0.5, 0.04, '#c9d0d4'); for (let i = 0; i < 7; i++) k.ball(u - 0.95 + i * 0.31, v, y + 0.5 + j * 0.5, 0.11, ['#5f9a3e', '#7fb850', '#4a8534'][(i + j) % 3], 5); } for (const e of [-1.08, 1.08]) k.box(U1 - 1.6 + e, vc - 2.35, HL(U1, vc) - 0.05, 0.05, 0.5, 1.6, '#8b979c');
  }
  yield;
  const w = 0.15;
  k.solid(id + '-n', U0, V0 - w, U1, V0 + w, 3.4); k.solid(id + '-s', U0, V1 - w, U1, V1 + w, 3.4);
  for (const [n, u] of [['w', U0], ['e', U1]]) { k.solid(`${id}-${n}1`, u - w, V0, u + w, D[0], 3.4); k.solid(`${id}-${n}2`, u - w, D[1], u + w, V1, 3.4); }
}

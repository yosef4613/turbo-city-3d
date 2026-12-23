// החווה — המתבן: אולם מרכזי עם גג גמלון שבור ושתי סככות צד, דלתות הזזה, ופנים אמיתי באותו חלל (האור אפוי בקודקודים).
import { BUILD } from '../../shared/farm.js';
import { P0, RIB, SHINGLE, LAMP, GLOW, NIGHT, C, col, hash1, roomLight } from './site_kit.js';

export const BARN = (() => {
  const b = BUILD.barn, U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, N = 6.5;
  return { U0, U1, V0, V1, vc: b.v, N0: b.v - N, N1: b.v + N, eave: 3.3, lean: 5.3, nave: 6.5, knee: 9.4, top: b.top, dw: b.dw, dh: 4.5 };
})();

// דלת הזזה אחת (מרכזה ב-v, צמודה לחזית המזרחית): לוחות אדומים, מסגרת לבנה וקורה אלכסונית. לרשת הדלתות
export function barnLeaf(k, y0, side) {
  const B = BARN, w = B.dw / 2 + 0.12, u = B.U1 + 0.2, v = B.vc + (side * w) / 2, h = B.dh + 0.05, g = k.g;
  g.box(u, y0 + 0.06, v, 0.09, w, h, 0, col(C.red), RIB, { bays: 0.24 });
  for (const e of [-1, 1]) k.box(u + 0.06, v + e * (w / 2 - 0.12), y0 + 0.08, 0.07, 0.24, h - 0.04, C.white);
  for (const y of [0.08, h - 0.22]) k.box(u + 0.06, v, y0 + y, 0.07, w, 0.24, C.white);
  k.beam([u + 0.06, y0 + 0.3, v + side * (w / 2 - 0.25)], [u + 0.06, y0 + h - 0.24, v - side * (w / 2 - 0.25)], 0.16, C.white);
  k.box(u + 0.13, v - side * (w / 2 - 0.34), y0 + 1.0, 0.08, 0.07, 0.42, C.dark);
}

export function* buildBarn(k, S) {
  const B = BARN, { U0, U1, V0, V1, N0, N1, vc } = B, HL = k.HL, yg = HL((U0 + U1) / 2, vc), Y = (h) => yg + h;
  const low = Math.min(HL(U0, V0), HL(U1, V0), HL(U0, V1), HL(U1, V1)) - 0.4;
  const D0 = vc - B.dw / 2, D1 = vc + B.dw / 2;
  // ---------- המעטפת ----------
  k.use('walls'); {
    // קו הגמלון לאורך v (מהצפון): סככה, אולם, סככה
    const prof = [[V0, Y(B.eave), N0, Y(B.lean)], [N0, Y(B.nave), N0 + 2.1, Y(B.knee)], [N0 + 2.1, Y(B.knee), vc, Y(B.top)], [vc, Y(B.top), N1 - 2.1, Y(B.knee)], [N1 - 2.1, Y(B.knee), N1, Y(B.nave)], [N1, Y(B.lean), V1, Y(B.eave)]];
    const E = prof.map(([a, y, b, z]) => [a - V0, y, b - V0, z]), W = [...prof].reverse().map(([a, y, b, z]) => [V1 - b, z, V1 - a, y]);
    const win = (v, w, y, h) => [v - w / 2 - V0, v + w / 2 - V0, Y(y), Y(y + h)];
    const o = { bays: 0.26, yg: yg + 0.35 }; yield;
    const eastH = [[D0 - V0, D1 - V0, low, Y(B.dh)], win(vc, 1.9, 6.7, 1.9), win(V0 + 3.2, 1.5, 1.2, 1.3), win(V1 - 3.2, 1.5, 1.2, 1.3)];
    k.wall([U1, V0], [U1, V1], low, E, C.red, RIB, { ...o, holes: eastH });
    k.wall([U0, V1], [U0, V0], low, W, C.red, RIB, { ...o, holes: [win(V0 + 3.2, 1.5, 1.2, 1.3), win(V1 - 3.2, 1.5, 1.2, 1.3)].map(([a, b, y, z]) => [V1 - V0 - b, V1 - V0 - a, y, z]) });
    const side = [4, 13].map((s) => [s - 0.8, s + 0.8, Y(1.2), Y(2.5)]);
    k.wall([U0, V0], [U1, V0], low, Y(B.eave), C.red, RIB, { ...o, holes: side }); yield;
    k.wall([U1, V1], [U0, V1], low, Y(B.eave), C.red, RIB, { ...o, holes: side });
    k.wall([U0, N0], [U1, N0], Y(B.lean), Y(B.nave), C.red, RIB, o); k.wall([U1, N1], [U0, N1], Y(B.lean), Y(B.nave), C.red, RIB, o);
    // הגגות: רעפי עץ אפורים, בליטה של חצי מטר, ופח לבן בקצה
    const a = U0 - 0.55, b = U1 + 0.55, roof = (v0, y0, v1, y1) => { const L = Math.hypot(v1 - v0, y1 - y0); k.face([[a, y0, v0], [b, y0, v0], [b, y1, v1], [a, y1, v1]], [0, 1, 0], C.roof, SHINGLE(5), [[0, 0], [b - a, 0], [b - a, L], [0, L]]); }; yield;
    const t = 0.16, ov = 0.5;
    for (const s of [-1, 1]) {
      const n = s < 0 ? N0 : N1, V = s < 0 ? V0 : V1, sl = (B.lean - B.eave) / (n === N0 ? N0 - V0 : V1 - N1);
      roof(V + s * ov, Y(B.eave - sl * ov) + t, n, Y(B.lean) + t);
      const s1 = (B.knee - B.nave) / 2.1;
      roof(n + s * 0.35, Y(B.nave - 0.35 * s1) + t, n - s * 2.1, Y(B.knee) + t);
      roof(n - s * 2.1, Y(B.knee) + t, vc, Y(B.top) + t);
      // לוחות רוח לבנים לאורך קו הגמלון, בשתי החזיתות
      for (const u of [U1 + 0.5, U0 - 0.5]) {
        k.beam([u, Y(B.eave - sl * ov) + 0.06, V + s * ov], [u, Y(B.lean) + 0.06, n], 0.26, C.white);
        k.beam([u, Y(B.nave - 0.35 * s1) + 0.06, n + s * 0.35], [u, Y(B.knee) + 0.08, n - s * 2.1], 0.26, C.white); k.beam([u, Y(B.knee) + 0.06, n - s * 2.1], [u, Y(B.top) + 0.06, vc], 0.26, C.white);
      }
      k.box((U0 + U1) / 2, V + s * ov, Y(B.eave - sl * ov) - 0.04, U1 - U0 + 1.1, 0.1, 0.2, C.white);
      k.box((U0 + U1) / 2, n + s * 0.36, Y(B.nave - 0.35 * s1) - 0.04, U1 - U0 + 1.1, 0.1, 0.2, C.white);
      for (const u of [U0, U1]) k.box(u, V, low, 0.3, 0.3, Y(B.eave) - low, C.white); // פינות
    } yield;
    // מסגרות: הפתח הגדול, הסילון של דלת עליית הגג, והחלונות
    const trimE = (v0, v1, y0, y1, u, w = 0.2, bottom = true) => { for (const v of [v0, v1]) k.box(u, v, y0, 0.14, w, y1 - y0, C.white); k.box(u, (v0 + v1) / 2, y1 - 0.02, 0.16, v1 - v0 + w, w, C.white); if (bottom) k.box(u, (v0 + v1) / 2, y0 - 0.12, 0.26, v1 - v0 + w + 0.1, 0.12, C.white); };
    trimE(D0, D1, low, Y(B.dh), U1 + 0.04, 0.26, false);
    k.box(U1 + 0.2, vc, Y(B.dh + 0.12), 0.18, B.dw * 2 + 0.9, 0.16, C.dark); // מסילת ההזזה
    trimE(vc - 0.95, vc + 0.95, Y(6.7), Y(8.6), U1 + 0.05, 0.18); yield;
    k.box(U1 + 0.9, vc, Y(9.75), 2.1, 0.22, 0.24, C.woodD); k.box(U1 + 1.6, vc, Y(9.3), 0.12, 0.12, 0.45, C.dark); // קורת המנוף
    for (const v of [V0 + 3.2, V1 - 3.2]) for (const u of [U1 + 0.04, U0 - 0.04]) { trimE(v - 0.75, v + 0.75, Y(1.2), Y(2.5), u, 0.16); k.box(u, v, Y(1.2), 0.08, 0.07, 1.3, C.white); }
    for (const s of [4, 13]) for (const v of [V0 - 0.04, V1 + 0.04]) { const u = v < vc ? U0 + s : U1 - s; for (const e of [-0.8, 0.8]) k.box(u + e, v, Y(1.2), 0.16, 0.14, 1.3, C.white); k.box(u, v, Y(2.48), 1.76, 0.16, 0.16, C.white); k.box(u, v, Y(1.08), 1.9, 0.26, 0.12, C.white); k.box(u, v, Y(1.2), 0.07, 0.08, 1.3, C.white); } yield;
    // כיפת האוורור על הרכס, ושבשבת חץ
    const cu = (U0 + U1) / 2; k.box(cu, vc, Y(B.top - 0.25), 1.7, 1.7, 1.55, C.white, [13, 0, 3, 0]); k.g.cyl(cu, Y(B.top + 1.3), vc, 1.55, 0.05, 1.1, 4, col(C.roof), P0); k.box(cu, vc, Y(B.top + 2.3), 0.06, 0.06, 0.6, C.dark); k.ball(cu, vc, Y(B.top + 3.0), 0.17, C.gold, 7, 1, true);
    // פנסי חצר מעל הפתח
    for (const v of [D0 - 1.1, D1 + 1.1]) { k.beam([U1 + 0.1, Y(5.35), v], [U1 + 0.75, Y(5.45), v], 0.07, C.dark); k.g.cyl(U1 + 0.8, Y(5.08), v, 0.34, 0.1, 0.32, 8, col(C.green), P0); k.box(U1 + 0.8, v, Y(5.02), 0.26, 0.26, 0.08, '#ffe2a6', LAMP, { bottom: true }); } yield;
  }
  yield;
  // ---------- הפנים ----------
  k.use('inner'); {
    const g = k.g, from = g.count, iu0 = U0 + 0.12, iu1 = U1 - 0.12, iv0 = V0 + 0.12, iv1 = V1 - 0.12, FL = (u, v) => HL(u, v) + 0.08;
    const wd = '#9c8468', wd2 = '#85705a';
    // הרצפה: לוחות עץ לאורך u, ותערובת קש לפי רעש
    const fc = col('#94806a'), st = col('#c4b184');
    k.pad(iu0, iv0, iu1, iv1, [2.1, 0.42], (u, v) => { const m = Math.min(0.75, Math.max(0, 0.75 * (0.5 + 0.5 * Math.sin(u * 0.9 + v * 0.7) * Math.sin(v * 0.55 - u * 0.4)) + (Math.abs(v - vc) > 6 ? 0.25 : -0.1))); return [fc[0] + (st[0] - fc[0]) * m, fc[1] + (st[1] - fc[1]) * m, fc[2] + (st[2] - fc[2]) * m]; }, P0, 0.08, (i, j) => 0.8 + 0.3 * hash1(j * 13 + (i >> 2) * 5)); yield;
    // הקירות מבפנים: לוחות אנכיים בגוונים מתחלפים, עם אותם פתחים
    const prof = [[V0, B.eave, N0, B.lean], [N0, B.nave, N0 + 2.1, B.knee], [N0 + 2.1, B.knee, vc, B.top], [vc, B.top, N1 - 2.1, B.knee], [N1 - 2.1, B.knee, N1, B.nave], [N1, B.lean, V1, B.eave]].map(([a, y, b, z]) => [a - V0, Y(y), b - V0, Y(z)]);
    const win = (v, w, y, h) => [v - w / 2 - V0, v + w / 2 - V0, Y(y), Y(y + h)], io = { flip: true, step: 0.55 };
    const wins = [win(V0 + 3.2, 1.5, 1.2, 1.3), win(V1 - 3.2, 1.5, 1.2, 1.3)]; yield;
    k.wall([iu1, V0], [iu1, V1], low, prof, wd, P0, { ...io, holes: [[D0 - V0, D1 - V0, low, Y(B.dh)], win(vc, 1.9, 6.7, 1.9), ...wins] });
    k.wall([iu0, V0], [iu0, V1], low, prof, wd, P0, { step: 0.55, holes: wins });
    const side = [4, 13].map((s) => [s - 0.8, s + 0.8, Y(1.2), Y(2.5)]);
    k.wall([U0, iv0], [U1, iv0], low, Y(B.eave), wd, P0, { ...io, holes: side }); k.wall([U1, iv1], [U0, iv1], low, Y(B.eave), wd, P0, { ...io, holes: side });
    k.wall([U0, N0], [U1, N0], Y(B.lean), Y(B.nave), wd2, P0, io); k.wall([U1, N1], [U0, N1], Y(B.lean), Y(B.nave), wd2, P0, io); yield;
    // עובי הקיר בפתח הגדול
    for (const v of [D0, D1]) k.box((U1 + iu1) / 2, v + (v < vc ? -0.06 : 0.06), low, 0.3, 0.14, Y(B.dh) - low, wd2);
    // הצד התחתון של הגגות: לוחות לאורך u, בגוונים
    const ceil = (v0, y0, v1, y1, n) => { for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, t = 0.8 + 0.35 * hash1(i * 7 + Math.round(v0 * 10)), L = (e) => [v0 + (v1 - v0) * e, y0 + (y1 - y0) * e], [va, ya] = L(p), [vb, yb] = L(q), c = col('#8a745c', t), m = (U0 + U1) / 2; for (const [x0, x1] of [[U0 - 0.55, m], [m, U1 + 0.55]]) k.face([[x0, ya, va], [x1, ya, va], [x1, yb, vb], [x0, yb, vb]], [0, -1, 0], c); } }; yield;
    for (const s of [-1, 1]) {
      const n = s < 0 ? N0 : N1, V = s < 0 ? V0 : V1, sl = (B.lean - B.eave) / 6.5, s1 = (B.knee - B.nave) / 2.1;
      ceil(V + s * 0.5, Y(B.eave - sl * 0.5), n, Y(B.lean), 7); ceil(n + s * 0.35, Y(B.nave - 0.35 * s1), n - s * 2.1, Y(B.knee), 5); ceil(n - s * 2.1, Y(B.knee), vc, Y(B.top), 5);
    }
    // שלד: עמודים, קורות אורך, קורות קשר ומרישים
    const bays = [U0 + 0.35, U0 + 5.7, U0 + 11.2, U1 - 0.35], bm = '#66503c';
    for (const v of [N0, N1]) {
      for (const u of bays) { k.box(u, v, low, 0.3, 0.3, Y(B.nave) - low, bm); }
      k.box((U0 + U1) / 2, v, Y(5.0), U1 - U0 - 0.3, 0.26, 0.32, bm, P0, { bottom: true });
      for (const u of bays.slice(1, 3)) for (const e of [-1, 1]) k.beam([u, Y(3.9), v], [u + e * 1.15, Y(5.05), v], 0.17, bm);
    } yield;
    for (const u of bays) {
      k.box(u, vc, Y(6.05), 0.24, 13, 0.3, bm, P0, { bottom: true });
      for (const s of [-1, 1]) { const n = s < 0 ? N0 : N1; k.beam([u, Y(B.nave) - 0.1, n], [u, Y(B.knee) - 0.16, n - s * 2.1], 0.2, bm); k.beam([u, Y(B.knee) - 0.16, n - s * 2.1], [u, Y(B.top) - 0.16, vc], 0.2, bm); k.beam([u, Y(B.eave) - 0.05, s < 0 ? iv0 : iv1], [u, Y(B.lean) - 0.12, n], 0.18, bm); }
      k.box(u, vc, Y(B.knee - 0.35), 0.18, 8.9, 0.2, bm, P0, { bottom: true });
    }
    // עליית הגג (בצד המערבי): רצפה, קורות, מעקה וסולם, וחבילות קש בערמות
    const lu = U0 + 5.6, ly = Y(3.45); yield;
    k.box((iu0 + lu) / 2, vc, ly - 0.14, lu - iu0, 12.8, 0.14, '#8f785e', P0, { bottom: true });
    for (let v = N0 + 0.8; v < N1; v += 1.45) k.box((iu0 + lu) / 2, v, ly - 0.34, lu - iu0, 0.14, 0.2, bm, P0, { bottom: true, noTop: true });
    k.box(lu, vc, ly - 0.36, 0.2, 13, 0.42, bm, P0, { bottom: true });
    for (let v = N0 + 0.5; v < N1; v += 2) if (Math.abs(v - (vc + 3.95)) > 0.7) k.box(lu, v, ly, 0.1, 0.1, 1.05, bm);
    for (const y of [0.5, 0.98]) { k.box(lu, (N0 + vc + 3.4) / 2, ly + y, 0.07, vc + 3.4 - N0, 0.1, wd); k.box(lu, (N1 + vc + 4.5) / 2, ly + y, 0.07, N1 - vc - 4.5, 0.1, wd); } yield;
    // מדרגות עץ אל העלייה: עולים בהליכה (הרמפה נרשמת ב-walk)
    const su = lu + 4.1, sv = vc + 3.95, sy = FL(su, sv); for (const e of [-0.48, 0.48]) { k.beam([su, sy - 0.1, sv + e], [lu + 0.05, ly - 0.16, sv + e], 0.2, bm); k.beam([su - 0.2, sy + 0.95, sv + e], [lu, ly + 0.98, sv + e], 0.08, wd); for (const f of [0.06, 0.5]) k.box(su + (lu - su) * f, sv + e, sy + (ly - sy) * f - 0.05, 0.08, 0.08, 1.0, bm); }
    for (let i = 0; i < 13; i++) { const f = (i + 0.7) / 13.4; k.box(su + (lu - su) * f, sv, sy + (ly - sy) * f - 0.02, 0.32, 0.92, 0.06, '#a99072', P0, { bottom: true }); }
    k.walk.push(['ramp', su + 0.1, sv, sy - 0.05, lu, sv, ly, 0.46], ['floor', [[iu0, N0], [lu, N0], [lu, N1], [iu0, N1]], ly], ['wall', lu, N0, lu, sv - 0.55, ly, 1.1], ['wall', lu, sv + 0.55, lu, N1, ly, 1.1], ['wall', iu0 + 1.85, N0, iu0 + 1.85, vc + 2.6, ly, 1.5]);
    for (const e of [-0.55, 0.55]) k.walk.push(['wall', su - 1.3, sv + e, lu, sv + e, FL(lu, sv), 6, 0.05]);
    k.roof(U0, V0, U1, N0, Y(B.eave), Y(B.lean)); k.roof(U0, N1, U1, V1, Y(B.lean), Y(B.eave)); k.roof(U0, N0, U1, N0 + 2.1, Y(B.nave), Y(B.knee)); k.roof(U0, N0 + 2.1, U1, vc, Y(B.knee), Y(B.top)); k.roof(U0, vc, U1, N1 - 2.1, Y(B.top), Y(B.knee)); k.roof(U0, N1 - 2.1, U1, N1, Y(B.knee), Y(B.nave));
    const bale = (u, v, y, along = true, s = 1) => {
      const n = hash1(Math.round(u * 91 + v * 37 + y * 53)), c = col(n > 0.5 ? '#d8c48c' : '#c9b277', 0.85 + n * 0.25), w = 1.08 * s, d = 0.5 * s, h = 0.45 * s;
      k.box(u, v, y, along ? w : d, along ? d : w, h, c, P0, { topCol: [c[0] * 1.12, c[1] * 1.12, c[2] * 1.05] });
      for (const e of [-0.27, 0.27]) k.box(u + (along ? e * w : 0), v + (along ? 0 : e * w), y - 0.004, along ? 0.035 : d + 0.02, along ? d + 0.02 : 0.035, h + 0.012, '#8f7a4c');
    }; yield;
    for (let r = 0; r < 4; r++) for (let j = 0; j < 9 - r; j++) for (let i = 0; i < (r < 2 ? 3 : 2); i++) { const v = N0 + 1.0 + r * 0.55 + j * 1.13; if (v < vc + 2.6 || r < 1) bale(iu0 + 0.35 + i * 0.56, v, ly + r * 0.47, false); }
    // ערמות מתחת לעלייה ובסככה הצפונית; קש מפוזר
    for (let r = 0; r < 5; r++) for (let j = 0; j < 6 - (r > 2 ? r - 2 : 0); j++) bale(iu0 + 0.7, N0 + 1.1 + j * 1.13 + (r % 2) * 0.25, FL(iu0 + 1, N0 + 2) + r * 0.47, false, 1.0);
    for (let r = 0; r < 3; r++) for (let j = 0; j < 4 - r; j++) for (let i = 0; i < 2; i++) bale(U0 + 7.2 + j * 1.13 + r * 0.56, iv0 + 0.55 + i * 0.56, FL(U0 + 9, V0 + 1) + r * 0.47); yield;
    for (const [u, v, r, h] of [[U0 + 3.2, V0 + 3.0, 1.9, 1.35], [U0 + 6.1, N1 - 1.4, 0.9, 0.5], [U1 - 3.2, V0 + 1.7, 1.2, 0.7]]) {
      const y = FL(u, v) - 0.05, c = '#dcb75f'; k.loft([[u, y, v, r, r * 0.9], [u + 0.1, y + h * 0.45, v, r * 0.72, r * 0.66], [u, y + h * 0.82, v + 0.05, r * 0.36, r * 0.34], [u, y + h, v, 0.02, 0.02]], 11, c, { up: true, color: (i, j) => col(hash1(i * 31 + j * 7) > 0.5 ? '#d6c188' : '#c2a96c', 0.9 + 0.2 * hash1(i + j * 13)) });
    }
    // תאי הסככה הצפונית: מחיצות נמוכות ודליים
    for (const u of [U0 + 6.3, U1 - 5.4]) { for (const y of [0.35, 0.8, 1.2]) k.box(u, (V0 + N0) / 2 - 0.4, FL(u, V0 + 3) + y, 0.08, 5.2, 0.2, wd); for (const v of [V0 + 0.5, V0 + 2.8, N0 - 0.9]) k.box(u, v, FL(u, v) - 0.05, 0.16, 0.16, 1.5, bm); } yield;
    for (const [u, v, c] of [[U1 - 6.4, N0 - 1.2, '#9aa4a8'], [U1 - 6.9, N0 - 0.8, '#9aa4a8'], [U1 - 1.2, N0 - 1.4, '#3f6f9a']]) k.cyl(u, v, FL(u, v), 0.17, 0.22, 0.36, 9, c, P0, { topCol: col('#4a4f52') });
    // הסככה הדרומית: שולחן עבודה, קיר כלים, מדפים, חביות, ארגזים ושקי זרעים
    const wv = iv1 - 0.42, wy = FL(U0 + 8, wv), tu = U0 + 8.5; // בין שני החלונות
    k.box(tu, wv, wy + 0.86, 6.2, 0.78, 0.1, '#a99072'); for (const e of [-2.9, -1, 1, 2.9]) k.box(tu + e, wv, wy - 0.05, 0.12, 0.66, 0.92, bm); k.box(tu, wv, wy + 0.3, 6, 0.66, 0.06, wd); yield;
    k.box(tu, iv1 - 0.05, wy + 1.25, 6.4, 0.06, 1.35, '#6f5b47'); // לוח הכלים
    const hv = iv1 - 0.13, T = (i) => tu - 2.8 + i * 0.52, hy = wy + 1.35;
    for (let i = 0; i < 11; i++) { // מברג, פטיש, מסור, מפתחות… צלליות פשוטות
      const u = T(i), q = i % 5;
      if (q === 0) { k.box(u, hv, hy + 0.2, 0.05, 0.04, 0.62, '#b39c80'); k.box(u, hv, hy + 0.78, 0.26, 0.06, 0.11, '#5d666c'); } else if (q === 1) { k.box(u, hv, hy + 0.25, 0.4, 0.02, 0.18, '#b9c1c5'); k.box(u + 0.22, hv, hy + 0.2, 0.12, 0.04, 0.26, '#b5402c'); } else if (q === 2) { k.box(u, hv, hy + 0.15, 0.06, 0.03, 0.66, '#aeb6ba'); k.box(u, hv, hy + 0.74, 0.15, 0.03, 0.12, '#aeb6ba'); } else if (q === 3) { k.beam([u - 0.05, hy + 0.2, hv], [u + 0.1, hy + 0.8, hv], 0.05, '#c8312b'); k.beam([u + 0.05, hy + 0.2, hv], [u - 0.1, hy + 0.8, hv], 0.05, '#c8312b'); } else { k.box(u, hv, hy + 0.3, 0.05, 0.04, 0.5, '#b39c80'); k.box(u, hv, hy + 0.2, 0.17, 0.05, 0.15, '#2f6fb0'); }
    } yield;
    k.box(tu - 2.3, wv, wy + 0.96, 0.5, 0.3, 0.26, '#c8312b'); k.box(tu + 0.4, wv, wy + 0.96, 0.32, 0.2, 0.22, '#3b4247'); k.cyl(tu + 2.2, wv, wy + 0.96, 0.12, 0.12, 0.24, 8, '#e0ae2a'); k.cyl(tu + 2.5, wv - 0.1, wy + 0.96, 0.09, 0.09, 0.2, 8, '#2f6fb0');
    // כלי גינה ארוכים נשענים על הקיר המזרחי: קלשון, את, מגרפה, מעדר
    for (let i = 0; i < 4; i++) {
      const v = V1 - 5.6 + i * 0.5, y = FL(iu1, v), u = iu1 - 0.45, x1 = iu1 - 0.08; k.beam([u, y, v], [x1, y + 1.75, v], 0.055, '#b39c80');
      if (i === 0 || i === 2) { k.box(x1, v, y + 1.72, 0.05, 0.36, 0.05, '#5d666c'); for (let j = 0; j < 4; j++) k.box(x1, v - 0.16 + j * 0.107, y + 1.74, 0.03, 0.025, 0.3, '#5d666c'); } else k.box(x1, v, y + 1.72, 0.04, i === 1 ? 0.24 : 0.34, i === 1 ? 0.34 : 0.14, '#5d666c');
    } yield;
    const sack = (u, v, y, a, c) => { k.box(u, v, y, 0.78, 0.46, 0.2, c, P0, { topCol: col(c, 1.08) }, a); k.box(u, v, y + 0.03, 0.86, 0.38, 0.13, col(c, 0.92), P0, {}, a); };
    for (let r = 0; r < 5; r++) for (let j = 0; j < (r > 3 ? 1 : 2); j++) for (const q of [0, 1]) if (r < 4 || !q) sack(U0 + 1.3 + j * 0.92, N1 + 1.2 + q * 0.56, FL(U0 + 2, N1 + 1.5) + r * 0.2, (hash1(r * 5 + j + q * 3) - 0.5) * 0.25, ['#d8c39a', '#e6d9b8', '#c9ad7c'][(r + j + q) % 3]);
    const crate = (u, v, y, c = '#a99072') => { k.box(u, v, y, 0.62, 0.44, 0.05, c); for (const e of [-1, 1]) { for (const h of [0.03, 0.17]) { k.box(u, v + e * 0.21, y + h, 0.62, 0.025, 0.11, c); k.box(u + e * 0.3, v, y + h, 0.025, 0.42, 0.11, col(c, 0.88)); } } }; yield;
    for (let r = 0; r < 4; r++) for (let j = 0; j < 3 - (r > 2 ? 1 : 0); j++) crate(U1 - 1.0 - j * 0.7, N1 + 1.0, FL(U1 - 2, N1 + 1) + r * 0.31, r % 2 ? '#988066' : '#b39c80');
    for (const [u, v, c] of [[U1 - 0.8, N1 + 2.4, '#2f6fb0'], [U1 - 0.85, N1 + 3.1, '#c8312b']]) { const y = FL(u, v); k.cyl(u, v, y, 0.3, 0.3, 0.9, 11, c, P0, { topCol: col(c, 0.7) }); for (const h of [0.28, 0.58]) k.cyl(u, v, y + h, 0.315, 0.315, 0.035, 11, col(c, 0.75)); }
    // גלגל עגלה על העמוד, חבל, ופרסה
    { const u = U0 + 11.2, v = N1 - 0.24, y = Y(2.4); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283; k.beam([u + Math.cos(a) * 0.55, y + Math.sin(a) * 0.55, v], [u + Math.cos(b) * 0.55, y + Math.sin(b) * 0.55, v], 0.09, '#7a5230'); if (i % 2 === 0 && i < 12) k.beam([u, y, v], [u + Math.cos(a + 0.26) * 0.52, y + Math.sin(a + 0.26) * 0.52, v], 0.045, '#8d6138'); } k.ball(u, v, y - 0.02, 0.1, '#4a4f52', 6); } yield;
    // מנורות תלויות
    const L = [[U0 + 8.4, Y(5.2), vc], [U1 - 3, Y(5.2), vc], [U0 + 8.5, Y(3.5), V1 - 3.1], [U0 + 8.5, Y(3.5), V0 + 3.1], [U0 + 3, Y(3.0), vc - 1.5], [U0 + 3, Y(6.4), vc + 1]];
    for (const [u, y, v] of L) { k.box(u, v, y + 0.2, 0.03, 0.03, 0.8, C.dark); k.cyl(u, v, y, 0.3, 0.08, 0.24, 9, '#2f5d34'); k.cyl(u, v, y - 0.03, 0.17, 0.17, 0.05, 8, '#ffe9b8', GLOW); k.box(u, v, y - 0.05, 0.24, 0.24, 0.03, '#ffe9b8', GLOW, { bottom: true, noTop: true }); }
    const fY = (u, v) => HL(u, v) + 0.08; yield;
    yield* k.bake(from, roomLight({ amb: 0.34, reach: 3.6, floor: fY, lamps: [...L.map(([u, y, v]) => [u, y - 0.35, v, 0.75]), [U0 + 4, Y(8.4), vc, 0.4]], days: [[U1 + 0.6, Y(2.6), vc, -1, 0, 1.15, 5], [U1 + 0.4, Y(7.6), vc, -1, 0, 0.5, 3], [U1 + 0.2, Y(1.9), V0 + 3.2, -1, 0, 0.4, 2.4], [U1 + 0.2, Y(1.9), V1 - 3.2, -1, 0, 0.4, 2.4], [U0 + 4, Y(1.9), V1 + 0.2, 0, -1, 0.4, 2.2], [U0 + 13, Y(1.9), V1 + 0.2, 0, -1, 0.4, 2.2], [U0 + 4, Y(1.9), V0 - 0.2, 0, 1, 0.4, 2.2], [U0 + 13, Y(1.9), V0 - 0.2, 0, 1, 0.4, 2.2]] })); yield;
  }
  yield;
  // כתם האור של הפתח על החצר בלילה (בלי אור חי): משטח חלק שמואר בלילה — בחזית המסד
  S.put(S.cell(384, 96, S.art.wood('המתבן', '', { bg: '#f3efe4', fg: '#7d1d17', frame: '#7d1d17', n: 2 }), 384), U1 + 0.16, vc, Y(5.05), 3.4, 0.85, 'e', [0.06, 0.8]);
  // ---------- התנגשות: קירות דקים, עמודים, וערמות ----------
  const w = 0.2, sl = k.solid;
  sl('barn-w', U0 - w, V0, U0 + w, V1, 6.5); sl('barn-n', U0, V0 - w, U1, V0 + w, 4); sl('barn-s', U0, V1 - w, U1, V1 + w, 4);
  sl('barn-e1', U1 - w, V0, U1 + w, D0, 6.5); sl('barn-e2', U1 - w, D1, U1 + w, V1, 6.5);
  for (const v of [N0, N1]) for (const u of [U0 + 5.7, U0 + 11.2]) sl('barn-post' + Math.round(u) + Math.round(v), u - 0.17, v - 0.17, u + 0.17, v + 0.17, 6);
  sl('barn-bench', U0 + 5.3, V1 - 1, U0 + 11.7, V1, 1.1); sl('barn-hay1', U0, N0 + 0.5, U0 + 1.2, N0 + 7.5, 2.4); sl('barn-hay2', U0 + 6.5, V0, U0 + 11.4, V0 + 1.5, 1.6); sl('barn-hay3', U0 + 1.6, V0 + 1.6, U0 + 4.8, V0 + 4.4, 1.2);
  sl('barn-sacks', U0 + 0.8, N1 + 0.9, U0 + 2.8, N1 + 2.1, 1); sl('barn-crates', U1 - 2.8, N1 + 0.7, U1, N1 + 1.3, 1.3);
  return { yg };
}

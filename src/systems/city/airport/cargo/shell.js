// מסוף המטען האווירי מבחוץ (r10-cargo): אולם פח 74×48 מ'. בצפון שישה רציפים למשאיות, בדרום שלושה שערים אל רחבת המטוסים (האמצעי פתוח),
// ושתי דלתות להולכי רגל שעוברים בהן בהליכה. האולם הוא חלק מהעולם עצמו: אין חדר נפרד, ורואים ממנו החוצה. הפנים — inside.js.
import { CARGO } from '../../../../shared/airfield_ext.js';
import { addDry } from '../../../../shared/dry.js';
import { SLABS } from '../../../../shared/pads.js';
import { LAMP_LED } from '../../lamps.js';
import { flatRect } from '../util.js';
import { C, CUR, IN, LAMP, MET, PL, bake } from './kit.js';

const H = CARGO.hall;
/** עובי הקיר, גובה הרציף, הרוחב והגובה של פתחי הרציפים, השערים והדלתות */
export const S = { T: 0.3, dockY: 1.15, dockOW: 3.3, dockOH: 3.4, gateW: 9, gateH: 6.4, doorW: 2.2, doorH: 2.7, roof: 12.2, open: 1, docked: [1, 4] };

/** מלבני הקיר שנשארים סביב הפתחים: [a0, a1, y0, y1] */
function pieces(a0, a1, y0, y1, holes) {
  const out = [], L = holes.slice().sort((p, q) => p[0] - q[0]); let a = a0;
  for (const [h0, h1, b0, b1] of L) { if (h0 > a) out.push([a, h0, y0, y1]); if (b0 > y0) out.push([h0, h1, y0, b0]); if (b1 < y1) out.push([h0, h1, b1, y1]); a = h1; }
  if (a < a1) out.push([a, a1, y0, y1]); return out;
}

export function buildShell(kit) {
  const { G, walls: g, bx, solid, plate, num, title, env } = kit, { x0, x1, z0, z1 } = H, T = S.T, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, top = H.h;
  const dN = H.doorN[0], dS = H.doorS[0], dw = S.doorW / 2, ow = S.dockOW / 2, gw = S.gateW / 2, inner = [];
  // ---------- הקירות: פח לבן, ובפנים לוח מואר ----------
  const holesN = [...S.docked.map((i) => [H.docks[i] - ow, H.docks[i] + ow, S.dockY, S.dockY + S.dockOH]), [dN - dw, dN + dw, 0, S.doorH]];
  const holesS = [[H.ramps[S.open] - gw, H.ramps[S.open] + gw, 0, S.gateH], [dS - dw, dS + dw, 0, S.doorH]];
  for (const [holes, zo, s] of [[holesN, z0, 1], [holesS, z1, -1]]) for (const [a, b, y0, y1] of pieces(x0, x1, -0.1, top, holes)) {
    bx(g, a, b, y0, y1, Math.min(zo, zo + s * T), Math.max(zo, zo + s * T), C.shell, MET); inner.push([a, b, y0, Math.min(y1, S.roof), zo + s * (T + 0.02), s]);
  }
  for (const [x, s] of [[x0, 1], [x1, -1]]) bx(g, Math.min(x, x + s * T), Math.max(x, x + s * T), -0.1, top, z0, z1, C.shell, MET);
  const from = g.count;
  for (const [a, b, y0, y1, z, s] of inner) { for (const [ya, yb, c] of [[y0, 1.5, C.blue], [1.5, 1.62, C.yellow], [1.62, 12.2, C.off]]) { const p = Math.max(y0, ya), q = Math.min(y1, yb); if (q - p < 0.01) continue; const P = [[a, G + p, z], [b, G + p, z], [b, G + q, z], [a, G + q, z]]; if (s > 0) g.quadAuto(...P, c, IN); else g.quadAuto(P[1], P[0], P[3], P[2], c, IN); } }
  for (const [x, s] of [[x0 + T + 0.02, 1], [x1 - T - 0.02, -1]]) for (const [ya, yb, c] of [[0, 1.5, C.blue], [1.5, 1.62, C.yellow], [1.62, S.roof, C.off]]) { const P = [[x, G + ya, z1], [x, G + ya, z0], [x, G + yb, z0], [x, G + yb, z1]]; if (s > 0) g.quadAuto(...P, c, IN); else g.quadAuto(P[1], P[0], P[3], P[2], c, IN); }
  flatRect(g, x0 + T, z0 + T, x1 - T, z1 - T, kit.yT, C.epoxy, IN, 9.3); SLABS.push({ x0, z0, x1, z1, y: kit.yT });
  g.quad([x0 + T, G + S.roof, z0 + T], [x1 - T, G + S.roof, z0 + T], [x1 - T, G + S.roof, z1 - T], [x0 + T, G + S.roof, z1 - T], [0, -1, 0], C.off, [0, 0], [0, 0], [0, 0], [0, 0], IN);
  bake(g, from, G, true);
  // ---------- הגג: לבן, מעקה, חלונות גג ומפוחים ----------
  g.box(xm, G + S.roof + 0.2, zm, W - 0.5, D - 0.5, 0.2, 0, C.roof, PL); bx(g, x0 - 0.1, x1 + 0.1, top, top + 0.16, z0 - 0.1, z0 + 0.4, C.navy); bx(g, x0 - 0.1, x1 + 0.1, top, top + 0.16, z1 - 0.4, z1 + 0.1, C.navy); for (const [a, b] of [[x0 - 0.1, x0 + 0.4], [x1 - 0.4, x1 + 0.1]]) bx(g, a, b, top, top + 0.16, z0 + 0.4, z1 - 0.4, C.navy);
  for (let i = 0; i < 6; i++) { const x = x0 + 8 + i * 11.6; for (const z of [3432, 3457]) { bx(g, x - 1.1, x + 1.1, 12.5, 13.0, z - 6, z + 6, C.white, PL, { topCol: C.glass }); for (let k = -2; k <= 2; k++) bx(g, x - 1.12, x + 1.12, 13.0, 13.04, z + k * 2.9 - 0.06, z + k * 2.9 + 0.06, C.steelL); } }
  for (const [x, z] of [[1414, 3445], [1440, 3444], [1466, 3446]]) { bx(g, x - 2, x + 2, 12.5, 14.1, z - 1.4, z + 1.4, C.off); for (const e of [-1, 1]) g.cyl(x + e * 0.95, G + 14.1, z, 0.72, 0.72, 0.16, 10, C.dark, PL, { topCol: C.steel }); bx(g, x + 2, x + 5.4, 12.5, 13.1, z - 0.45, z + 0.45, C.steelL); }
  // ---------- הפס הכהה, הבסיס, והעמודים הכחולים ----------
  for (const [a, b, c, d] of [[x0 - 0.07, x1 + 0.07, z0 - 0.07, z0], [x0 - 0.07, x1 + 0.07, z1, z1 + 0.07], [x0 - 0.07, x0, z0, z1], [x1, x1 + 0.07, z0, z1]]) { bx(g, a, b, 11.2, 12.7, c, d, C.navy); bx(g, a, b, 11.02, 11.2, c, d, C.amber); }
  for (const x of [x0 - 0.08, x1 + 0.02]) bx(g, x, x + 0.06, -0.1, 1.0, z0, z1, C.concD); for (let i = 0; i <= 4; i++) for (const e of [-1, 1]) { const z = z0 + 0.3 + ((D - 0.6) * i) / 4, x = e < 0 ? x0 : x1; bx(g, x - 0.22, x + 0.22, -0.1, 11.02, z - 0.3, z + 0.3, C.blue); }

  // ---------- צפון: רציפי המשאיות ----------
  const dx0 = H.docks[0] - 4.4, dx1 = H.docks[5] + 4.4;
  bx(g, x0 - 0.06, dN - 2.4, -0.1, S.dockY - 0.02, z0 - 0.1, z0, C.concD);
  // פס החלונות של המשרדים
  bx(g, dx0 - 0.3, x1 - 2, 7.5, 9.9, z0 - 0.12, z0, C.navy); g.box((dx0 + x1 - 2.3) / 2, G + 7.7, z0 - 0.1, x1 - 2.3 - dx0, 0.16, 2.0, 0, C.glass, CUR(7819, 2)); for (let x = dx0 + 4; x < x1 - 3; x += 4) bx(g, x - 0.07, x + 0.07, 7.7, 9.7, z0 - 0.24, z0 - 0.1, C.white);
  // הגגון ומתחתיו אור
  bx(g, dx0, dx1, 6.35, 6.7, z0 - 3.4, z0, C.navy, PL, { bottom: true, topCol: C.roof }); bx(g, dx0, dx1, 6.42, 6.55, z0 - 3.46, z0 - 3.4, C.amber, LAMP);
  for (let i = 0; i <= 6; i++) { const x = dx0 + ((dx1 - dx0) * i) / 6; g.beam(x, G + 8.3, z0 - 0.1, x, G + 6.7, z0 - 3.1, 0.1, C.steel, PL); }
  H.docks.forEach((x, i) => {
    const y0 = S.dockY, y1 = y0 + S.dockOH, docked = S.docked.includes(i), o = ow, hw = H.dockW / 2;
    if (!docked) { bx(g, x - o, x + o, y0, y1, z0 - 0.05, z0, C.white); for (let k = 1; k < 5; k++) bx(g, x - o, x + o, y0 + k * 0.68 - 0.02, y0 + k * 0.68 + 0.02, z0 - 0.07, z0 - 0.05, C.steel); for (const e of [-0.8, 0.8]) bx(g, x + e - 0.34, x + e + 0.34, y0 + 1.55, y0 + 1.9, z0 - 0.08, z0 - 0.05, C.dark); }
    else bx(g, x - o, x + o, y1 - 0.62, y1, z0 - 0.02, z0 + 0.12, C.white, PL, { bottom: true }); // הדלת מגולגלת למעלה
    // שרוול האיטום: שתי כריות וכרית עליונה, עם פסים צהובים
    for (const e of [-1, 1]) { const a = x + e * o, b = x + e * hw; bx(g, Math.min(a, b), Math.max(a, b), y0 - 0.1, y1 + 0.45, z0 - 0.62, z0, C.black); bx(g, x + e * (o + 0.16) - 0.06, x + e * (o + 0.16) + 0.06, y0, y1, z0 - 0.64, z0 - 0.62, C.yellow); }
    bx(g, x - o, x + o, y1, y1 + 0.45, z0 - 0.62, z0, C.black, PL, { bottom: true });
    // הרמפה המתכווננת, הפגושים והרמזור
    bx(g, x - 1.1, x + 1.1, y0 - 0.12, y0, z0 - 0.42, z0, C.steel); for (let k = 0; k < 4; k++) bx(g, x - 1.1 + k * 0.55, x - 0.55 + k * 0.55, y0 - 0.14, y0 - 0.02, z0 - 0.45, z0 - 0.42, k % 2 ? C.black : C.yellow); for (const e of [-1, 1]) bx(g, x + e * 1.45 - 0.16, x + e * 1.45 + 0.16, 0.5, 1.0, z0 - 0.4, z0, C.black);
    bx(g, x + hw + 0.2, x + hw + 0.5, 2.1, 2.75, z0 - 0.16, z0, C.black); bx(g, x + hw + 0.26, x + hw + 0.44, docked ? 2.47 : 2.18, docked ? 2.65 : 2.36, z0 - 0.18, z0 - 0.16, docked ? C.red : C.greenL, LAMP);
    bx(g, x - 0.62, x + 0.62, 5.06, 6.3, z0 - 0.14, z0, C.navy); plate(num(i + 1), 1.1, 1.1, x, 5.68, z0 - 0.16, Math.PI, [0.3, 0.9]);
    bx(g, x - 0.9, x + 0.9, 6.28, 6.35, z0 - 2.0, z0 - 1.6, C.cool, LAMP, { bottom: true });
    for (const e of i ? [1] : [-1, 1]) g.cyl(x + e * 4, G, z0 - 0.75, 0.13, 0.13, 1.0, 8, C.yellow, PL); // עמודוני מגן בין הרציפים
    if (env.spots && i % 2 === 0) env.spots.push([x + 4, z0 - 4, 15, 0xf4f8ff, 0.8, LAMP_LED, 6.2]);
  });
  // ---------- דלת הכניסה להולכי רגל ----------
  for (const [x, z, s, name] of [[dN, z0, -1, 'כניסה'], [dS, z1, 1, 'אל הרחבה']]) {
    const zz = (a, b) => [Math.min(z + s * a, z + s * b), Math.max(z + s * a, z + s * b)], B = (a, b, y0, y1, p, q, c, par = PL, o) => { const [u, v] = zz(p, q); bx(g, a, b, y0, y1, u, v, c, par, o); };
    for (const e of [-1, 1]) { B(x + e * (dw + 0.11) - 0.11, x + e * (dw + 0.11) + 0.11, 0, S.doorH + 0.2, -0.05 - T, 0.12, C.navy); const a = x + e * (dw + 0.22), b = a + e * 1.05; B(Math.min(a, b), Math.max(a, b), 0.05, S.doorH, 0.14, 0.2, C.glass, CUR(7823, 2.7)); B(Math.min(a, b), Math.max(a, b), 0, 0.16, 0.13, 0.22, C.navy); B(b - 0.05, b + 0.05, 0, S.doorH + 0.05, 0.13, 0.22, C.navy); } // הכנפיים פתוחות לצדדים
    B(x - dw - 0.22, x + dw + 0.22, S.doorH, S.doorH + 0.24, -0.05 - T, 0.12, C.navy, PL, { bottom: true }); B(x - 2.5, x + 2.5, 3.05, 3.25, 0, 2.2, C.navy, PL, { bottom: true, topCol: C.roof }); B(x - 2.5, x + 2.5, 3.08, 3.2, 2.2, 2.25, C.amber, LAMP); B(x - 0.7, x + 0.7, 3.0, 3.05, 0.9, 1.2, C.cool, LAMP, { bottom: true });
    B(x - 1.9, x + 1.9, 3.5, 4.3, 0, 0.1, C.navy); plate(title(name, '', '#123C6B', '#ffffff', '#F5A623', 512, 108, 320), 3.7, 0.78, x, 3.9, z + s * 0.13, s < 0 ? Math.PI : 0, [0.25, 1]);
    if (env.spots) env.spots.push([x, z + s * 1.5, 8, 0xfff2d6, 0.9, LAMP_LED, 3]);
  }
  // ---------- דרום: שלושה שערים אל הרחבה ----------
  H.ramps.forEach((x, i) => {
    const h = S.gateH, open = i === S.open;
    for (const e of [-1, 1]) { const a = x + e * gw; bx(g, a - 0.22, a + 0.22, 0, h + 0.3, z1 - T - 0.04, z1 + 0.16, C.navy); for (let k = 0; k < 4; k++) bx(g, a - 0.24, a + 0.24, k * 0.35, k * 0.35 + 0.35, z1 + 0.16, z1 + 0.18, k % 2 ? C.black : C.yellow); g.cyl(x + e * (gw + 0.75), G, z1 + 0.9, 0.16, 0.16, 1.1, 8, C.yellow, PL); solid('bol' + i + e, x + e * (gw + 0.75) - 0.16, x + e * (gw + 0.75) + 0.16, z1 + 0.74, z1 + 1.06, 1.1); }
    bx(g, x - gw - 0.22, x + gw + 0.22, h, h + 0.34, z1 - T - 0.04, z1 + 0.16, C.navy, PL, { bottom: true });
    if (!open) { bx(g, x - gw + 0.22, x + gw - 0.22, 0, h, z1, z1 + 0.06, C.white); for (let k = 1; k < 8; k++) bx(g, x - gw + 0.22, x + gw - 0.22, k * 0.8 - 0.025, k * 0.8 + 0.025, z1 + 0.06, z1 + 0.08, C.steel); g.box(x, G + 3.32, z1 + 0.05, 8, 0.08, 0.66, 0, C.glass, CUR(7829, 0.66)); for (let k = 0; k < 6; k++) bx(g, x - 4 + k * 1.6 - 0.06, x - 4 + k * 1.6 + 0.06, 3.3, 4.0, z1 + 0.08, z1 + 0.11, C.white); }
    else { bx(g, x - gw + 0.22, x + gw - 0.22, h - 0.55, h, z1 - T, z1 - T + 0.12, C.white, PL, { bottom: true }); for (let k = 0; k < 9; k++) bx(g, x - gw + 0.22 + k * 0.951, x - gw + 0.22 + (k + 1) * 0.951, h - 0.6, h - 0.5, z1 - T - 0.02, z1 - T + 0.14, k % 2 ? C.black : C.yellow, PL, { bottom: true }); }
    bx(g, x - 0.75, x + 0.75, h + 0.55, h + 2.05, z1, z1 + 0.1, C.navy); plate(num(i + 1), 1.34, 1.34, x, h + 1.3, z1 + 0.13, 0, [0.3, 0.9]);
    bx(g, x - 1.1, x + 1.1, h + 2.35, h + 2.6, z1, z1 + 0.7, C.dark, PL); bx(g, x - 1.0, x + 1.0, h + 2.3, h + 2.36, z1 + 0.25, z1 + 0.65, C.cool, LAMP, { bottom: true }); if (env.spots) env.spots.push([x, z1 + 5, 20, 0xf4f8ff, 0.85, LAMP_LED, 8.6]);
  });
  // ---------- השלטים הגדולים, והקירות שבצדדים ----------
  const big = title(CARGO.name, 'רציפים 1–6 · יבוא ויצוא', '#123C6B', '#ffffff', '#F5B700', 1400, 210, 1000);
  bx(g, xm - 13.4, xm + 13.4, 10.35, 14.45, z0 - 0.34, z0 - 0.07, C.navy); plate(big, 26, 3.9, xm, 12.4, z0 - 0.37, Math.PI, [0.22, 1]); plate(big, 16, 2.4, x1 - T - 0.06, 7.9, 3447, -Math.PI / 2, [0.7, 0.1]); plate(big, 16, 2.4, x0 + T + 0.06, 10.6, 3447, Math.PI / 2, [0.7, 0.1]); bx(g, xm - 13.4, xm + 13.4, 10.35, 14.45, z1 + 0.07, z1 + 0.34, C.navy); plate(big, 26, 3.9, xm, 12.4, z1 + 0.37, 0, [0.22, 1]);
  for (const [x, s] of [[x0, -1], [x1, 1]]) { bx(g, Math.min(x, x + s * 0.14), Math.max(x, x + s * 0.14), 6.2, 8.8, zm - 7.4, zm + 7.4, C.navy); plate(big, 14.4, 2.16, x + s * 0.17, 7.5, zm, s * Math.PI / 2, [0.2, 1]); for (const z of [zm - 15, zm + 15]) { bx(g, Math.min(x, x + s * 0.55), Math.max(x, x + s * 0.55), 7.6, 7.85, z - 0.45, z + 0.45, C.dark); bx(g, Math.min(x + s * 0.1, x + s * 0.5), Math.max(x + s * 0.1, x + s * 0.5), 7.55, 7.6, z - 0.4, z + 0.4, C.cool, LAMP, { bottom: true }); if (env.spots) env.spots.push([x + s * 2.5, z, 12, 0xf4f8ff, 0.7, LAMP_LED, 7.5]); } }

  // ---------- התנגשויות, גג לכלי טיס, ומקום יבש ----------
  solid('w', x0, x0 + T, z0, z1, top); solid('e', x1 - T, x1, z0, z1, top);
  solid('n1', x0, dN - dw, z0 - 0.1, z0 + T, top); solid('n2', dN + dw, x1, z0, z0 + T, top); solid('s1', x0, H.ramps[S.open] - gw, z1 - T, z1, top); solid('s2', H.ramps[S.open] + gw, dS - dw, z1 - T, z1, top); solid('s3', dS + dw, x1, z1 - T, z1, top);
  H.docks.forEach((x, i) => { for (const e of [-1, 1]) solid('seal' + i + e, x + e * (ow + 0.2) - 0.24, x + e * (ow + 0.2) + 0.24, z0 - 0.62, z0, 5); }); for (let i = 0; i < 7; i++) solid('post' + i, H.docks[0] - 4.15 + i * 8, H.docks[0] - 3.85 + i * 8, z0 - 0.9, z0 - 0.6, 1);
  for (const [x, z, s] of [[dN, z0, -1], [dS, z1, 1]]) for (const e of [-1, 1]) { const a = x + e * (dw + 0.2), b = x + e * (dw + 1.3); solid('leaf' + z + e, Math.min(a, b), Math.max(a, b), Math.min(z, z + s * 0.22), Math.max(z, z + s * 0.22), S.doorH); }
  const t = [], q = (a, b, c, d) => t.push(a, b, c, a, c, d), y = G + top, V = (x, h, z) => [x, h, z], wall = (ax, az, bxx, bz) => q(V(ax, G, az), V(bxx, G, bz), V(bxx, y, bz), V(ax, y, az));
  q(V(x0, G + 12.45, z0), V(x1, G + 12.45, z0), V(x1, G + 12.45, z1), V(x0, G + 12.45, z1)); wall(x0, z0, x0, z1); wall(x1, z0, x1, z1); wall(x0, z0, dN - dw, z0); wall(dN + dw, z0, x1, z0); wall(x0, z1, H.ramps[S.open] - gw, z1); wall(H.ramps[S.open] + gw, z1, dS - dw, z1); wall(dS + dw, z1, x1, z1); env.addColliderTris(t.flat(), 'cargo-hall');
  addDry('cargo-hall', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], G - 1, G + S.roof); addDry('cargo-docks', [[dx0, z0 - 3.4], [dx1, z0 - 3.4], [dx1, z0], [dx0, z0]], G - 1, G + 6.3);
  // שתי משאיות ברציפים: הדגמים של המשחק (street/yard_cars.js) — תפאורה מרחוק, ורכב אמיתי מקרוב
  const R = env.realCars || (env.realCars = []); S.docked.forEach((d, i) => { R.push({ x: H.docks[d], z: z0 - 4.74, heading: 0, type: 'truck', color: i ? '#1F6FB0' : '#F1F1EE', y: kit.yT + 0.02, flat: true, drive: true }); });
}

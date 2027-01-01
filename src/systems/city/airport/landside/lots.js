// חניוני המכוניות של צד העיר (r10-landside): P2–P5 וחניון העובדים — סימונים, שערים, שדרה, גינון, סככות סולאריות, עמדות תשלום ושלטים.
// הפריסה: shared/landlots.js. הרכבים: street/yard_cars.js (דרך env.realCars), ומרחוק lots_far.js. מה שזז: landlots_live.
import { AVE, CANOPIES, CAR_LOTS, LOT_CARS, LOT_MASTS, SPINE, STALL, mastIsle, medianParts } from '../../../../shared/landlots.js';
import { C, M, createKit } from './lots_kit.js';
import { buildBusLots } from './lots_bus.js';
import { buildRentRows } from './lots_rent.js';
import { man } from './prims.js';

const ALEF = ['א', 'ב', 'ג', 'ד'];
export function* buildLotsSteps(Z, env0) {
  const T = createKit(Z, env0), { H, Y, low, box, cyl, rod, rect, lineX, lineZ, arrow, zebra, solid, spot, flood, mast, hedge, fence, bush, stop, txt, cell, sign, floor, letter, cross, geo, c3 } = T, B = Z.B;
  Z.gates = [];
  const P = { bus: false };
  for (const l of CAR_LOTS) {
    const { cx, x0, x1, z0, z1, gate: g, hue, staff } = l, dir = g.dir, mw = AVE.median / 2, north = dir > 0, road = north ? (staff ? 3350.5 : SPINE + 5.5) : 3339.5;
    // ---------- הכניסה: חוצה את המדרכה ----------
    if (north) cross(cx - AVE.w / 2, cx + AVE.w / 2, road - 0.2, road + 2.9); else cross(cx - AVE.w / 2, cx + AVE.w / 2, road - 2.9, road + 0.2);
    // ---------- המקומות: קווים ועוצרי גלגלים ----------
    const by = new Map(); for (const s of l.stalls) { const k = s.row + ':' + s.side; if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
    for (const L of by.values()) {
      const r = l.rows[L[0].row], back = r.open > 0 ? r.z - STALL.d / 2 : r.z + STALL.d / 2, front = r.open > 0 ? r.z + STALL.d / 2 : r.z - STALL.d / 2; let last = -9;
      for (const s of L) { if (s.i !== last + 1) lineZ(s.x - STALL.w / 2, Math.min(back, front), Math.max(back, front), 0.1); lineZ(s.x + STALL.w / 2, Math.min(back, front), Math.max(back, front), 0.1); last = s.i;
        stop(s.x, back + r.open * 0.42, 1.66, s.i % 2 ? '#d2cec4' : '#c6c2b8'); }
      const a = L[0].x - STALL.w / 2, b = L[L.length - 1].x + STALL.w / 2; lineX(a, b, back, 0.1);
      // קצות השורה: אי משופה עם שיחים
      for (const [e, s] of [[a, -1], [b, 1]]) { const w = 0.62, x = e + s * (w / 2 + 0.06), zc = r.z, y = H(x, zc); low(x, zc, y - 0.25, w, STALL.d - 0.5, 0.48, C.curb, M.CONC, { topCol: C.lawn, topPar: M.GRASS }); for (const q of [-1.35, 1.2]) bush(x, zc + q, y + 0.2, 0.33, Math.round(zc + q + x)); }
    }
    yield;
    // ---------- המעברים: חצים, וסימון חד־סטרי אל השדרה ----------
    l.aisles.forEach((z, i) => { for (const [a, b] of l.halves) { const s = a > cx ? 1 : -1; arrow((a + b) / 2 - 10, z + 1.5, 1, 0); arrow((a + b) / 2 + 10, z - 1.5, -1, 0); const xe = s > 0 ? a + 0.5 : b - 0.5; rect(xe - 0.16, s > 0 ? z - 2.7 : z + 0.15, xe + 0.16, s > 0 ? z - 0.15 : z + 2.7, C.white); } zebra(cx - mw, z - 1.5, cx + mw, z + 1.5, true); void i; });
    // ---------- השדרה: קו מפריד, חצים, ואי עם ריצוף, דקלים ושיחים ----------
    for (const [za, zb] of medianParts(l)) {
      const n = Math.max(1, Math.round((zb - za) / 6)); for (let i = 0; i < n; i++) { const a = za + ((zb - za) * i) / n, b = za + ((zb - za) * (i + 1)) / n, z = (a + b) / 2, y = H(cx, z); low(cx, z, y - 0.25, AVE.median, b - a, 0.47, C.curb, M.CONC, { topCol: C.pav, topPar: M.PAV }); low(cx + 0.75, z, y + 0.1, 1.5, b - a - 0.5, 0.18, C.curb, M.CONC, { topCol: C.lawn, topPar: M.GRASS }); for (const q of [-0.36, -0.2, 0.22, 0.38]) bush(cx + 0.75 + q * 0.5, z + q * (b - a), y + 0.24, 0.42, Math.round(z * 3 + q * 10)); }
      solid(cx + 0.1, za, cx + 1.5, zb, 0.5, 'bed');
      // פנסים נמוכים לאורך השביל
      for (let z = za + 1; z < zb; z += 4.6) { const y = H(cx, z) + 0.22; cyl(cx - 1.35, z, y, 0.055, 0.055, 0.8, C.dark, 6); cyl(cx - 1.35, z, y + 0.72, 0.075, 0.075, 0.1, C.warm, 6, M.LAMP); }
    }
    for (const z of l.aisles.map((a) => a - 7.2).filter((z) => z > z0 + 8 && z < z1 - 3)) { arrow(g.in, z, 0, dir); arrow(g.out, z, 0, -dir); }
    // ---------- השער ----------
    { const zb = g.z + dir * 3.3, y = Y(cx, zb), zi = zb + dir * 0.6; // האי: מונפק כרטיס, קורא כרטיסים, ארונות המחסום
      box(cx, zi, y - 0.3, AVE.median - 0.7, 6.2, 0.46, C.curb, M.CONC); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) box(cx + e * (mw - 0.33), zi - 2.58 + i * 1.03, y - 0.05, 0.05, 1.03, 0.2, i % 2 ? C.dark : C.yellow);
      const k = y + 0.16; for (const e of [-1, 1]) { const x = cx + e * 0.95, zt = zb - dir * 1.5 * (e * dir < 0 ? 1 : -1); box(x, zb, k, 0.36, 0.42, 1.0, hue); box(x, zb, k + 1.0, 0.42, 0.48, 0.07, C.dark); box(x, zb, k + 1.07, 0.14, 0.14, 0.12, C.yellow, M.GLOW); box(x, zt, k, 0.42, 0.5, 1.3, C.white); box(x + e * 0.215, zt, k + 0.72, 0.02, 0.36, 0.3, staff ? '#7fe6f0' : '#58b6ff', M.GLOW); box(x + e * 0.22, zt, k + 0.5, 0.02, 0.3, 0.06, C.dark); box(x, zt, k + 1.3, 0.5, 0.58, 0.06, hue); Z.gates.push({ lot: l.id, x: x + e * 0.1, y: k + 0.86, z: zb, yaw: e > 0 ? Math.PI / 2 : -Math.PI / 2, dir: 1, kind: e * dir < 0 ? 'in' : 'out' }); }
      solid(cx - 1.25, Math.min(zi - 3.1, zi + 3.1), cx + 1.25, Math.max(zi - 3.1, zi + 3.1), 1.4, 'isle');
      // הגגון: לוח לבן דק, פס בצבע החניון, עמודים אלכסוניים
      const ry = y + 4.7, W = AVE.w + 1.4; box(cx, zb, ry, W, 5.0, 0.3, C.white, M.PL, { bottom: true, topCol: C.off }); for (const s of [-1, 1]) { box(cx, zb + s * 2.53, ry + 0.02, W + 0.06, 0.08, 0.26, hue, M.GLOW); box(cx + s * (W / 2 + 0.03), zb, ry + 0.02, 0.08, 5.1, 0.26, hue, M.GLOW); for (const q of [-1, 1]) { const px = cx + s * (AVE.w / 2 + 0.3), pz = zb + q * 1.4; rod([px, H(px, pz) - 0.1, pz], [px, ry, pz + q * 0.5], 0.17, C.off); solid(px - 0.14, pz - 0.14, px + 0.14, pz + 0.14, 3, 'post'); } box(cx + s * 3.9, zb, ry - 0.06, 2.6, 0.36, 0.06, C.cool, M.LAMP, { bottom: true }); }
      cyl(cx, zb, k, 0.11, 0.11, ry - k, C.off, 8, M.PL, { noTop: true }); spot(cx, zb, 14, 4.6); Z.halos.push([cx - 3.9, ry - 0.15, zb, 0xf2f6ff, 0.8], [cx + 3.9, ry - 0.15, zb, 0xf2f6ff, 0.8]);
      // השלט שעל הגגון, משני הצדדים
      const title = staff ? 'חניון עובדים' : `חניון ${l.code}`, sub = staff ? 'כניסה בכרטיס עובד · הסעה לשער' : l.code === 'P2' ? 'חניה קצרה · ליד טורבו אוויר' : l.code === 'P5' ? 'החניון הזול · הסעה לטרמינל' : 'חניה ארוכה · הסעה לטרמינל';
      const head = cell(1024, 192, (c, W2, H2) => { c.fillStyle = C.ink; c.fillRect(0, 0, W2, H2); c.fillStyle = hue; c.fillRect(W2 - H2, 0, H2, H2); txt(c, staff ? '★' : 'P', W2 - H2 / 2, H2 * 0.55, 150, '#ffffff'); txt(c, title, W2 - H2 - 30, H2 * 0.38, 104, '#ffffff', 900, W2 - H2 - 60, 'right'); txt(c, sub, W2 - H2 - 30, H2 * 0.79, 42, '#ffd24a', 700, W2 - H2 - 60, 'right'); }, 768);
      box(cx, zb, ry + 0.3, 8.4, 0.24, 1.62, C.ink); for (const s of [-1, 1]) sign(head, 8.2, 1.54, cx, ry + 1.11, zb + s * 0.13, 0, s);
      // שלט להב על המדרכה: האות הגדולה, ומתחתיה "פנוי 42 / מלא" חי
      const bx = cx - 7.9, bz = north ? road + 1.5 : road - 1.5, by2 = H(bx, bz); cyl(bx, bz, by2, 0.1, 0.1, 6.5, C.dark, 8); box(bx, bz, by2 + 2.85, 0.2, 2.06, 3.3, C.ink); solid(bx - 0.12, bz - 0.12, bx + 0.12, bz + 0.12, 3, 'blade');
      const big = letter(l.code.startsWith('E') ? 'עובדים' : l.code, hue, '#ffffff', 256), led = 'led-' + (staff ? 'E1' : l.code); for (const s of [-1, 1]) { sign(big, 1.9, 1.9, bx + s * 0.105, by2 + 5.1, bz, s, 0); B.panel(bx + s * 0.08, by2 + 3.5, bz, 1.9, 0.76, s, 0, led, 0); }
      // האות על האספלט, למי שנכנס
      floor(letter(staff ? 'ע' : l.code, hue, '#ffffff', 256), 2.7, 3.4, g.in, zb + dir * 9.2 > z1 - 2 ? zb + dir * 5 : zb + dir * 6.4, 0, dir);
      for (const q of [0, 1, 2]) for (const s of [-1, 1]) rect(cx + s * 3.9 - 2.1, zb + dir * (4.2 + q * 0.5) - 0.1, cx + s * 3.9 + 2.1, zb + dir * (4.2 + q * 0.5) + 0.1, C.yellow, 0.03); // פסי האטה
    }
    // ---------- עמודי אות בקצה כל מעבר ----------
    l.aisles.forEach((z, i) => { for (const s of [-1, 1]) { const x = cx + s * (AVE.w / 2 + 0.38), zz = z - 3.55, y = H(x, zz); cyl(x, zz, y + 0.1, 0.05, 0.05, 2.9, C.off, 6); const c = letter(ALEF[i], hue, '#ffffff', 128); box(x, zz, y + 2.95, 0.09, 0.9, 0.9, C.ink); for (const e of [-1, 1]) sign(c, 0.82, 0.82, x + e * 0.05, y + 3.4, zz, e, 0); } });
    yield;
    // ---------- עמדת תשלום, עגלות מזוודות, ספסל (לא בחניון העובדים) ----------
    if (!staff) {
      const [pa] = medianParts(l)[0], zp = pa + 2.2, x = cx - 0.62, y = H(x, zp) + 0.22; box(x, zp, y, 0.62, 0.9, 1.72, hue); box(x - 0.32, zp, y + 0.95, 0.03, 0.62, 0.5, '#8fd6ff', M.GLOW); box(x - 0.33, zp, y + 0.62, 0.04, 0.5, 0.14, C.dark); box(x - 0.2, zp, y + 2.35, 1.7, 2.1, 0.1, C.white, M.PL, { bottom: true }); for (const s of [-1, 1]) cyl(x + 0.3, zp + s * 0.9, y, 0.05, 0.05, 2.35, C.off, 6); box(x - 0.2, zp, y + 2.3, 0.9, 1.2, 0.05, C.warm, M.LAMP, { bottom: true }); solid(x - 0.35, zp - 0.48, x + 0.35, zp + 0.48, 1.8, 'pay'); spot(x, zp, 6, 2.3, 0xfff2d6);
      const pay = cell(384, 96, (c, W, Q) => { c.fillStyle = hue; c.fillRect(0, 0, W, Q); txt(c, 'תשלום כאן', W / 2, Q / 2 + 4, 64, '#ffffff', 900, W - 20); }, 256); for (const s of [-1, 1]) sign(pay, 1.9, 0.44, x - 0.2, y + 2.66, zp + s * 1.02, 0, s); box(x - 0.2, zp, y + 2.45, 1.96, 2.0, 0.44, C.ink);
      (Z.payAt || (Z.payAt = [])).push({ lot: l.id, x: x - 0.9, z: zp });
      // עגלות מזוודות נעוצות זו בזו, בין שני מעקים
      const zc = zp + 3.4, yc = H(cx, zc) + 0.22; for (const s of [-1, 1]) rod([cx - 1.25 + (s + 1) * 0.35, yc + 0.5, zc - 1.1], [cx - 1.25 + (s + 1) * 0.35, yc + 0.5, zc + 2.0], 0.05, C.yellow); for (let i = 0; i < 6; i++) { const z = zc - 0.9 + i * 0.42, X = cx - 0.9; rod([X - 0.24, yc + 0.18, z], [X - 0.24, yc + 0.18, z + 0.8], 0.035, C.steel); rod([X + 0.24, yc + 0.18, z], [X + 0.24, yc + 0.18, z + 0.8], 0.035, C.steel); rod([X - 0.24, yc + 0.95, z], [X + 0.24, yc + 0.95, z], 0.045, hue); for (const s of [-1, 1]) rod([X + s * 0.24, yc + 0.18, z + 0.05], [X + s * 0.24, yc + 0.95, z], 0.03, C.steel); } solid(cx - 1.3, zc - 1.1, cx - 0.5, zc + 2.1, 1, 'trolleys');
      man(geo(x, zp), x - 0.95, y, zp, Math.PI / 2, '#3c5a7a', '#2a2d33', null, 1.77, '#c99673', true);
    }
    // ---------- הגבולות: גדר חיה בצפון ובדרום ----------
    const zn = z0 - 0.45, zs = z1 + 0.55; if (north) { hedge(x0, zn - 0.3, cx - AVE.w / 2 - 1.1, zn + 0.3); hedge(cx + AVE.w / 2 + 1.1, zn - 0.3, x1, zn + 0.3); fence(x0, zs, x1, zs, 1.7); } else { hedge(x0, zs - 0.3, cx - AVE.w / 2 - 1.1, zs + 0.3); hedge(cx + AVE.w / 2 + 1.1, zs - 0.3, x1, zs + 0.3); fence(x0, zn, x1, zn, 1.7); }
    if (staff || l.code === 'P2') for (const x of [x0 - 0.3, x1 + 0.3]) fence(x, z0 - 0.4, x, z1 + 0.4, 1.7);
    // איים עם עץ או עמוד תאורה
    for (const q of l.isles) { const y = H(q.x, q.z), t = !mastIsle(l, q); low(q.x, q.z, y - 0.3, STALL.w - 0.5, 9.0, 0.52, C.curb, M.CONC, { topCol: C.lawn, topPar: M.GRASS }); for (const s of [-3.6, -2.5, -1.5, 1.4, 2.6, 3.6]) bush(q.x + (Math.round(s * 7) % 2 ? 0.32 : -0.32), q.z + s, y + 0.2, 0.42 + (Math.abs(s) % 1) * 0.16, Math.round(s * 10)); if (t) solid(q.x - 0.9, q.z - 4.3, q.x + 0.9, q.z + 4.3, 0.5, 'isle-t'); }
    yield;
  }
  // ---------- הכתם הכהה שמתחת לכל רכב (מי שיוצא משאיר כתם שמן קל) ----------
  for (const c of LOT_CARS) rect(c.x - 0.82, c.z - 2.0, c.x + 0.82, c.z + 2.0, '#303133', 0.012, M.ASPH);
  // ---------- התפר בין חניון לחניון: אדנית עם שיחים ----------
  for (const [x, a, b] of [[2358.5, 3306.4, 3336], [2358.5, 3341, 3370], [2484.5, 3306.4, 3370], [2610.5, 3306.4, 3370], [2736.6, 3306.4, 3370]]) hedge(x - 0.7, a, x + 0.7, b, 0.9, 7);
  for (const [x, z] of LOT_MASTS) mast(x, z);
  for (const l of CAR_LOTS) for (const z of l.aisles) { for (const [a, b] of l.halves) flood((a + b) / 2, z, 27, 10); flood(l.cx, z, 24, 10); }
  // ---------- הסככות הסולאריות: כנף שחף על עמודי Y ----------
  const ev = cell(256, 256, (c, W) => { c.fillStyle = '#1e9a63'; c.fillRect(0, 0, W, W); c.fillStyle = '#ffffff'; c.beginPath(); for (const [i, p] of [[146, 24], [70, 142], [120, 142], [104, 232], [186, 108], [134, 108]].entries()) (i ? c.lineTo : c.moveTo).call(c, p[0], p[1]); c.fill(); }, 128);
  for (const q of CANOPIES) {
    const L = q.x1 - q.x0, n = Math.round(L / 10), ym = Y((q.x0 + q.x1) / 2, q.z) + 3.0, D = 5.1, up = 0.75, top = (v) => ym + 0.2 + (Math.abs(v) / D) * up;
    for (let i = 0; i < n * 2; i++) for (const s of [-1, 1]) for (const [v0, v1] of [[0.12, 2.5], [2.6, D]]) { const a = q.x0 + (L * i) / (n * 2) + 0.05, b = q.x0 + (L * (i + 1)) / (n * 2) - 0.05, g2 = geo((a + b) / 2, q.z), y0 = top(v0) + 0.07, y1 = top(v1) + 0.07; g2.quadAuto(...(s > 0 ? [[a, y0, q.z + v0], [a, y1, q.z + v1], [b, y1, q.z + v1], [b, y0, q.z + v0]] : [[b, y0, q.z - v0], [b, y1, q.z - v1], [a, y1, q.z - v1], [a, y0, q.z - v0]]), c3(i % 2 ? C.pv : C.pv2), M.METAL); }
    for (const s of [-1, 1]) { const g2 = geo((q.x0 + q.x1) / 2, q.z), zz = q.z + s * D, yt = top(D); g2.quadAuto(...(s > 0 ? [[q.x0, top(0), q.z], [q.x1, top(0), q.z], [q.x1, yt, zz], [q.x0, yt, zz]] : [[q.x1, top(0), q.z], [q.x0, top(0), q.z], [q.x0, yt, zz], [q.x1, yt, zz]]), c3('#dfe4e6'), M.PL); rod([q.x0, yt + 0.02, zz], [q.x1, yt + 0.02, zz], 0.14, C.white); for (const x of [q.x0, q.x1]) rod([x, top(0) + 0.02, q.z], [x, yt + 0.02, zz], 0.14, C.white); }
    rod([q.x0, top(0) + 0.03, q.z], [q.x1, top(0) + 0.03, q.z], 0.2, C.off);
    for (let i = 0; i <= n; i++) { const x = q.x0 + 0.5 + ((L - 1) * i) / n, y = H(x, q.z); cyl(x, q.z, y - 0.1, 0.2, 0.2, 0.55, C.conc, 8, M.CONC); cyl(x, q.z, y + 0.4, 0.11, 0.11, ym - y - 1.1, C.off, 8, M.PL, { noTop: true }); for (const s of [-1, 1]) rod([x, ym - 0.75, q.z], [x, top(3.4) - 0.06, q.z + s * 3.4], 0.1, C.off); solid(x - 0.2, q.z - 0.2, x + 0.2, q.z + 0.2, 3, 'pv'); }
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = q.x0 + (L * (i + 0.5)) / n; box(x, q.z + s * 2.3, top(2.3) - 0.1, 3.4, 0.14, 0.05, C.cool, M.LAMP, { bottom: true }); if (i % 2 === 0 && s > 0) spot(x, q.z, 11, 3.1); }
    // עמדות טעינה: שש בקצה שליד השדרה
    const near = Math.abs(q.x0 - 2421) < 20 || [2428, 2554, 2680].some((v) => Math.abs(q.x0 - v) < 2); if (near) for (let i = 0; i < 3; i++) { const x = q.x0 + 1.9 + i * 5, y = Y(x, q.z); box(x, q.z, y, 0.42, 0.34, 1.5, C.white); box(x, q.z, y + 1.5, 0.46, 0.38, 0.08, '#1e9a63', M.GLOW); for (const s of [-1, 1]) { box(x, q.z + s * 0.175, y + 0.95, 0.26, 0.02, 0.34, '#7dffc0', M.GLOW); sign(ev, 0.3, 0.3, x, y + 0.62, q.z + s * 0.19, 0, s); rod([x + 0.22, y + 1.2, q.z + s * 0.1], [x + 0.26, y + 0.35, q.z + s * 0.3], 0.035, C.dark); } solid(x - 0.25, q.z - 0.2, x + 0.25, q.z + 0.2, 1.5, 'ev'); }
  }
  yield;
  // ---------- תחנות ההסעה, על המדרכה הדרומית ----------
  for (const l of CAR_LOTS) if (!l.staff) {
    const x = l.cx + 15.5, z = SPINE + 7.15, y = H(x, z) + 0.26, W = 5.4; box(x, z + 0.05, y + 2.45, W + 0.5, 1.9, 0.12, C.white, M.PL, { bottom: true }); box(x, z - 0.92, y + 2.46, W + 0.54, 0.06, 0.12, l.hue, M.GLOW); for (const s of [-1, 1]) { box(x + s * W / 2, z + 0.55, y, 0.08, 0.08, 2.45, C.dark, M.PL, { noTop: true }); box(x + s * W / 2, z - 0.3, y, 0.08, 0.08, 2.45, C.dark, M.PL, { noTop: true }); }
    box(x, z + 0.6, y + 0.35, W - 0.1, 0.05, 1.95, C.glass, M.GLASS, { noTop: true }); box(x - 0.6, z + 0.3, y + 0.42, 2.8, 0.42, 0.06, C.wood); for (const s of [-1.1, 1.1]) box(x - 0.6 + s, z + 0.3, y, 0.07, 0.36, 0.42, C.dark); box(x, z, y + 2.4, 3, 0.2, 0.05, C.cool, M.LAMP, { bottom: true }); solid(x - W / 2, z + 0.1, x + W / 2, z + 0.7, 2.3, 'stop'); spot(x, z, 8, 2.5);
    const s1 = P.stop || (P.stop = cell(512, 128, (c, W2, Q) => { c.fillStyle = '#0d5f6b'; c.fillRect(0, 0, W2, Q); txt(c, 'הסעה לטרמינל', W2 / 2, Q * 0.38, 62, '#ffffff', 900, W2 - 20); txt(c, 'חינם · כל כמה דקות', W2 / 2, Q * 0.78, 32, '#ffd25a', 700); }, 384)); sign(s1, 2.5, 0.62, x, y + 2.9, z - 0.9, 0, -1); box(x, z - 0.86, y + 2.57, 2.56, 0.06, 0.66, C.ink); sign(s1, 2.5, 0.62, x, y + 2.9, z - 0.82, 0, 1);
    man(geo(x, z), x - 1.6, y, z - 0.35, Math.PI, '#6b4a3a', '#2b2e33', l.code === 'P4' ? '#1f2a3a' : null, 1.75, '#b98262', true); if (l.code !== 'P2') man(geo(x, z), x + 1.5, y, z - 0.2, Math.PI + 0.4, '#3d6a52', '#33373d', null, 1.72, '#d2a487', l.code === 'P3');
  }
  // ---------- שתי תחנות ההסעה שליד הטרמינל: עמוד שלט על המדרכה ----------
  { const t = cell(384, 448, (c, W2, Q) => { c.fillStyle = '#0d5f6b'; c.fillRect(0, 0, W2, Q); c.fillStyle = '#ffd25a'; c.fillRect(0, 0, W2, 18); txt(c, 'הסעה', W2 / 2, Q * 0.2, 96, '#ffffff'); txt(c, 'לחניונים', W2 / 2, Q * 0.41, 78, '#ffffff', 900, W2 - 24); txt(c, 'P2 · P3 · P4 · P5', W2 / 2, Q * 0.63, 46, '#ffd25a', 800, W2 - 20); txt(c, 'עובדים · השכרת רכב', W2 / 2, Q * 0.8, 36, '#cfe9ee', 700, W2 - 20); txt(c, 'חינם', W2 / 2, Q * 0.92, 34, '#8fe0a8', 800); }, 384);
    for (const [x, z] of [[1876.5, 3351.4], [1931.5, 3338.6]]) { const y = H(x, z); cyl(x, z, y, 0.07, 0.07, 3.7, C.dark, 8); box(x, z, y + 2.1, 0.12, 1.28, 1.5, C.ink); for (const s of [-1, 1]) sign(t, 1.2, 1.4, x + s * 0.065, y + 2.85, z, s, 0); solid(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 3, 'tstop'); } }
  // ---------- לוח המצב בתחילת דרך החניונים: כל החניונים, פנוי או מלא ----------
  { const x = 2166.2, z = 3309.5, y = H(x, z), names = ['P2', 'P3', 'P4', 'P5']; for (const s of [-1, 1]) { cyl(x + s * 1.9, z, y - 0.1, 0.11, 0.11, 6.2, C.dark, 8); solid(x + s * 1.9 - 0.12, z - 0.12, x + s * 1.9 + 0.12, z + 0.12, 3, 'sum'); } box(x, z, y + 1.9, 4.5, 0.22, 4.3, C.ink);
    const hd = cell(640, 112, (c, W, Q) => { c.fillStyle = '#14324a'; c.fillRect(0, 0, W, Q); txt(c, 'חניונים · ישר', W / 2, Q / 2 + 4, 66, '#ffffff', 900, W - 20); }, 384); sign(hd, 4.3, 0.75, x, y + 5.75, z + 0.12, 0, 1);
    names.forEach((n, i) => { const l = CAR_LOTS.find((q) => q.code === n), yy = y + 4.9 - i * 0.86; sign(letter(n, l.hue, '#ffffff', 256), 0.78, 0.78, x + 1.7, yy, z + 0.12, 0, 1); B.panel(x - 0.55, yy, z + 0.1, 1.95, 0.78, 0, 1, 'led-' + n, 0); }); spot(x, z + 2, 9, 5); }
  yield;
  buildBusLots(T);
  buildRentRows(T, Z.S.rentLot);
  return T;
}

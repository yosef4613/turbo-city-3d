// הרכבל — הגאומטריה הקבועה: שתי התחנות (אולם עם גג, רציפים, גלגל, חדר מכונות, קופה, ספסלים, שלטים), עמודי הפלדה
// (עם אורות אזהרה אדומים בגבוהים), תצפית עם מעקה ומשקפות בראש ההר, וחניה קטנה.
// הכול נכנס לשכבת הקירות של האריחים (קריאות ציור: 0), והרציפים — "סיפונים" שאפשר ללכת ולנהוג עליהם (env.addDeck).
// כל המידות מגיעות מהמתכנן (src/shared/cablecar.js): מסגרת מקומית לכל תחנה — a לאורך הכבלים (אל הקו), b לרוחב.
import * as THREE from 'three';
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { heightAt } from '../../../shared/terrain.js';
import { addDry } from '../../../shared/dry.js';

const PL = [K.PLAIN, 0, 3, 0];
const MET = [K.METAL, 1, 3, 0];
const LAMP = [K.LAMP, 0, 3, 0];
const GLS = [K.GLASS, 0, 3, 0];
const CC = {
  steel: col('#5f736f'), steelL: col('#93a39e'), conc: col('#b4b0a4'), concD: col('#8e8b83'), concTop: col('#c4c0b4'),
  teal: col('#0b6a64'), tealD: col('#04514e'), red: col('#b3261e'), sand: col('#f2d28e'), white: col('#ebe8de'),
  dark: col('#2a2e32'), yellow: col('#e8b923'), wood: col('#8a5a34'), glass: col('#86a9b8'), lampW: col('#ffe2a8'), lampR: col('#ff2a1a'), amber: col('#ffb347'),
};

// מרובע שפונה לכיוון dir (כך שלא תלוי בסדר הנקודות)
function face(g, a, b, c, d, colr, par, dir) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
function triFace(g, a, b, c, colr, par, dir) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) g.triAuto(a, b, c, colr, par); else g.triAuto(a, c, b, colr, par);
}

export function buildStatic(plan, { env, ctx, world }) {
  const C = plan.C;
  const out = { decks: [], colliders: 0, signs: 0, tris: 0, pylons: 0 };
  const H = (x, z) => heightAt(x, z);
  const board = env.signBoard;
  const SIGN_EM = [0.12, 0.95];
  const addCol = (minX, maxX, minZ, maxZ, y0, y1, id, ring) => { env.addCollider({ minX, maxX, minZ, maxZ, h: y1 - y0, id, y0, y1 }, ring); out.colliders++; };
  const addDeck = (a, b, ya, yb, w) => { const d = { ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya, yb, w, ext: false, cablecar: true }; if (env.addDeck) env.addDeck(d); out.decks.push(d); };

  // תיבה בכיוון מקומי של תחנה; ring למתאם ההתנגשות (פינות)
  function station(st, kind) {
    const ang = Math.atan2(st.a[1], st.a[0]);
    const W = st.W, F = st.floor, g = env.geo(st.x, st.z, 'walls');
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const lbox = (a, b, y0, la, lb, h, colr, par = PL, opts) => { const p = W(a, b); g.box(p[0], y0, p[1], la, lb, h, ang, colr, par, opts); };
    const P = (a, b, y) => { const p = W(a, b); return [p[0], y, p[1]]; };
    const id = 'cablecar-' + kind;
    const ringOf = (a0, a1, b0, b1) => [W(a0, b0), W(a1, b0), W(a1, b1), W(a0, b1)];
    const colBox = (a0, a1, b0, b1, y0, y1) => {
      const r = ringOf(a0, a1, b0, b1);
      const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
      addCol(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), y0, y1, id, r);
    };
    const hallA0 = -C.hallBack, hallA1 = C.hallFront, hh = C.hallHalf, gy = st.gmin - 1.2;

    // --- היסוד והרציף ---
    lbox((hallA0 + hallA1) / 2, 0, gy, hallA1 - hallA0 + 0.6, hh * 2 + 0.6, F - gy, CC.conc, PL, { topCol: CC.concTop, topPar: [K.CONCRETE, 0, 3, 0] });
    // פס בטיחות צהוב ליד נתיבי הקרונות
    for (const s of [-1, 1]) lbox(9.5, s * 4.35, F, 14, 0.2, 0.03, CC.yellow, PL, { noTop: false });
    // סיפון הליכה: הרציף כולו + רמפה בקצה הקדמי (מקרקע לרצפה) — הכניסה מהחזית; החדר האחורי סגור
    addDeck(W(hallA0, 0), W(hallA1, 0), F, F, hh + 0.2);
    {
      const aF = hallA1 + 0.3, aE = aF + 13;
      const yFar = Math.min(F, Math.min(H(...W(aE, 0)), H(...W(aE, -hh)), H(...W(aE, hh))));
      addDeck(W(aE, 0), W(aF, 0), yFar, F, hh + 0.2);
      const yBot = Math.min(gy, yFar - 0.6);
      face(g, P(aF, -hh - 0.3, F), P(aF, hh + 0.3, F), P(aE, hh + 0.3, yFar), P(aE, -hh - 0.3, yFar), CC.concTop, [K.CONCRETE, 0, 3, 0], [0, 1, 0]);
      for (const s of [-1, 1]) face(g, P(aF, s * (hh + 0.3), F), P(aE, s * (hh + 0.3), yFar), P(aE, s * (hh + 0.3), yBot), P(aF, s * (hh + 0.3), yBot), CC.conc, PL, [st.b[0] * s, 0, st.b[1] * s]);
    }

    // --- חדר מכונות בקצה האחורי ---
    const houseA0 = hallA0 + 0.3, houseA1 = -3.9;
    lbox((houseA0 + houseA1) / 2, 0, F, houseA1 - houseA0, hh * 2 - 0.4, 5.4, CC.teal, PL, { topCol: CC.tealD, topPar: MET });
    lbox((houseA0 + houseA1) / 2, 0, F + 5.4, houseA1 - houseA0 + 0.5, hh * 2 + 0.2, 0.28, CC.tealD, PL);
    // סרט אדום־חול לאורך החדר
    lbox((houseA0 + houseA1) / 2, 0, F + 1.0, houseA1 - houseA0 + 0.1, hh * 2 - 0.3, 0.28, CC.red, PL);
    // חלונות אוורור ודלת
    for (const s of [-1, 1]) {
      lbox(houseA0 + 0.1, s * 4.8, F + 3.0, 0.1, 1.8, 0.9, CC.dark, [K.LOUVER, 0, 3, 0]);
      lbox((houseA0 + houseA1) / 2, s * (hh - 0.3) + 0, F + 2.9, 3.4, 0.1, 0.9, CC.dark, [K.LOUVER, 0, 3, 0]);
    }
    lbox(houseA1 + 0.05, -4.4, F, 0.12, 1.5, 2.2, CC.dark, PL);
    colBox(houseA0, houseA1, -hh + 0.2, hh - 0.2, F - 0.1, F + 5.7);

    // --- הגלגל (מסתובב אופקית — הכבל עוטף אותו ברדיוס R) ---
    const wc = W(0, 0);
    g.cyl(wc[0], F, wc[1], 0.9, 0.7, st.rope - 0.3 - F, 12, CC.steel, PL, { noTop: true });
    g.cyl(wc[0], st.rope - 0.55, wc[1], C.R - 0.1, C.R - 0.1, 0.55, 22, CC.steelL, PL, { topCol: CC.concD, topPar: PL });
    g.cyl(wc[0], st.rope - 0.58, wc[1], C.R + 0.18, C.R + 0.18, 0.12, 22, CC.dark, PL, { noTop: true });
    // תושבת הגלגל: ארבע קורות אל החדר
    for (const s of [-1, 1]) g.beam(...P(-4, s * 2.0, F + 3.6), ...P(0, s * 0.8, st.rope - 0.6), 0.28, CC.steel, PL);

    // --- גג: שתי משטחים משופעים, קורות שוליים ומנורות ---
    const eaveY = F + 6.8, ridgeY = F + 7.9, ov = hh + 0.9;
    const a0 = hallA0 - 0.4, a1 = hallA1 + 0.4;
    addDry(id, ringOf(a0, a1, -ov, ov), gy, ridgeY - 0.3);
    for (const s of [-1, 1]) {
      face(g, P(a0, s * ov, eaveY), P(a1, s * ov, eaveY), P(a1, 0, ridgeY), P(a0, 0, ridgeY), CC.tealD, MET, [0, 1, 0]);
      face(g, P(a0, s * ov, eaveY - 0.28), P(a1, s * ov, eaveY - 0.28), P(a1, 0, ridgeY - 0.28), P(a0, 0, ridgeY - 0.28), CC.white, PL, [0, -1, 0]);
      lbox((a0 + a1) / 2, s * ov, eaveY - 0.32, a1 - a0, 0.3, 0.46, CC.sand, PL); // קורת שפה
    }
    for (const e of [a0, a1]) { // משולשי חזית
      for (const s of [-1, 1]) triFace(g, P(e, 0, ridgeY - 0.28), P(e, s * ov, eaveY - 0.28), P(e, s * ov, eaveY - 0.4), CC.white, PL, [Math.sign(e) * st.a[0], 0, Math.sign(e) * st.a[1]]);
    }
    // עמודים
    for (const a of [-7.5, 1.5, 10.5, 19.5, 28.5]) for (const s of [-1, 1]) {
      const p = W(a, s * (hh - 0.15));
      g.cyl(p[0], F, p[1], 0.2, 0.17, eaveY - F - 0.3, 10, CC.sand, PL);
      colBox(a - 0.22, a + 0.22, s * (hh - 0.15) - 0.22, s * (hh - 0.15) + 0.22, F - 0.1, F + 4);
    }
    // מנורות תקרה (זוהרות בלילה)
    for (const a of [-1, 6, 13, 20, 27]) for (const s of [-1, 1]) lbox(a, s * 6.0, eaveY - 0.62, 2.8, 0.3, 0.07, CC.lampW, LAMP, { noTop: true, bottom: true });

    // --- מעקות ושערים ---
    const rail = (aS, aE, s) => {
      const nP = Math.max(1, Math.round((aE - aS) / 2));
      for (let i = 0; i <= nP; i++) { const a = aS + ((aE - aS) * i) / nP, p = W(a, s * (hh - 0.05)); g.cyl(p[0], F, p[1], 0.04, 0.04, 1.1, 6, CC.steelL, PL); }
      g.beam(...P(aS, s * (hh - 0.05), F + 1.08), ...P(aE, s * (hh - 0.05), F + 1.08), 0.07, CC.steelL, PL);
      g.beam(...P(aS, s * (hh - 0.05), F + 0.55), ...P(aE, s * (hh - 0.05), F + 0.55), 0.045, CC.steelL, PL);
      colBox(aS, aE, s * (hh - 0.05) - 0.12, s * (hh - 0.05) + 0.12, F - 0.1, F + 1.3);
    };
    for (const s of [-1, 1]) rail(-3.6, 31.0, s);
    // מעקה פנימי בין הרציף לנתיב הקרונות — מחוץ לחלון העלייה (a<2.6 או a>16.4)
    for (const s of [-1, 1]) {
      for (const [x0, x1] of [[-3, 2.6], [16.4, 30]]) {
        g.beam(...P(x0, s * 4.45, F + 1.0), ...P(x1, s * 4.45, F + 1.0), 0.06, CC.yellow, PL);
        const nP = Math.max(1, Math.round((x1 - x0) / 2.2));
        for (let i = 0; i <= nP; i++) { const p = W(x0 + ((x1 - x0) * i) / nP, s * 4.45); g.cyl(p[0], F, p[1], 0.035, 0.035, 1.0, 6, CC.steelL, PL); }
      }
    }

    // --- קופה (שתי העמדות, בכל צד) ---
    for (const s of [-1, 1]) {
      lbox(6.8, s * 7.15, F, 2.3, 1.7, 2.7, CC.teal, PL, { topCol: CC.tealD, topPar: MET });
      lbox(6.8, s * 7.15, F + 2.7, 2.9, 2.2, 0.16, CC.sand, PL);
      lbox(8.0, s * 7.15, F + 1.05, 0.12, 1.2, 0.95, CC.glass, GLS);
      lbox(8.12, s * 7.15, F + 0.95, 0.4, 1.5, 0.1, CC.wood, PL);
      colBox(5.6, 8.0, s * 7.15 - 0.85, s * 7.15 + 0.85, F - 0.1, F + 2.9);
    }
    // ספסלים לאורך הרציף (פונים אל הקרונות)
    const bench = (a, b, ry) => {
      const p = W(a, b), c = Math.cos(ang + ry), s2 = Math.sin(ang + ry);
      g.box(p[0], F + 0.42, p[1], 1.7, 0.45, 0.08, ang + ry, CC.wood, PL);
      g.box(p[0] - s2 * 0.2, F + 0.78, p[1] + c * 0.2, 1.7, 0.08, 0.5, ang + ry, CC.wood, PL);
      for (const k of [-0.7, 0.7]) g.box(p[0] + c * k, F, p[1] + s2 * k, 0.08, 0.4, 0.42, ang + ry, CC.dark, PL);
      addCol(p[0] - 1, p[0] + 1, p[1] - 1, p[1] + 1, F - 0.1, F + 0.9, id, null);
    };
    for (const s of [-1, 1]) { bench(22.5, s * 6.9, s > 0 ? Math.PI / 2 : -Math.PI / 2); bench(-1.0, s * 6.9, s > 0 ? Math.PI / 2 : -Math.PI / 2); }
    // פנסי רציף (ארבעה) — K.LAMP על עמוד
    for (const a of [2, 24]) for (const s of [-1, 1]) { const p = W(a, s * 5.8); g.cyl(p[0], F, p[1], 0.05, 0.05, 2.6, 6, CC.dark, PL); g.box(p[0], F + 2.55, p[1], 0.4, 0.2, 0.1, ang, CC.lampW, LAMP); }
    // פיר הגלגל בחדר: ארגז בקרה
    lbox(-2.4, -6.9, F, 0.9, 0.7, 1.4, CC.dark, PL);

    // --- שלטים: לוגו "הרכבל" (המותג cable) על החדר ועל קורות השפה, ולוחות הוראות ---
    const faceSign = (px, pz, ny0, nz0, y, w, h, brand) => { // שלט על קיר שפונה (ny0, nz0)
      const ux = -nz0, uz = ny0; // טבעת חיובית: n = (uz, -ux)
      const a = [px - ux * w / 2, pz - uz * w / 2], c = [px + ux * w / 2, pz + uz * w / 2];
      env.addSign({ bid: 'cablecar-' + kind, brand, use: 'commercial', district: kind === 'top' ? 'hills' : 'suburbs', a, c, y, h, w, style: 'cable' });
      out.signs++;
    };
    const wA = W(houseA0 - 0.12, 0); // קיר אחורי של החדר (פונה אחורה)
    faceSign(wA[0], wA[1], -st.a[0], -st.a[1], F + 2.9, 8.4, 1.37, 'cable');
    for (const s of [-1, 1]) { const q = W(11.5, s * (ov + 0.17)); faceSign(q[0], q[1], st.b[0] * s, st.b[1] * s, eaveY - 1.38, 6.0, 0.98, 'cable'); }
    const plate = board.cell(1024, 300, (x2, w, h) => {
      x2.fillStyle = '#0b4c47'; x2.fillRect(0, 0, w, h);
      x2.strokeStyle = '#F2D28E'; x2.lineWidth = 8; x2.strokeRect(10, 10, w - 20, h - 20);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
      x2.font = `900 96px ${FONT}`; x2.fillStyle = '#FFF4DA'; x2.fillText('הרכבל · ' + (kind === 'top' ? 'התצפית בגבעות' : 'פארק העיר'), w / 2, 78);
      x2.font = `700 58px ${FONT}`; x2.fillStyle = '#F2D28E'; x2.fillText('כרטיס ₪' + C.fare + ' · פתוח 06:00–24:00', w / 2, 168);
      x2.font = `600 46px ${FONT}`; x2.fillStyle = '#E6EEE9'; x2.fillText(kind === 'top' ? 'הנסיעה למטה כ-3 דקות · הכרטיס בתחנה' : 'תחנת הרכבת "תחנת הפארק" — 200 מ\' צפון־מזרחה', w / 2, 238);
    });
    for (const s of [-1, 1]) {
      const q = W(15, s * (hh - 0.35)), nn = [st.b[0] * s, st.b[1] * s];
      board.add(plate, new THREE.PlaneGeometry(2.9, 0.85), q[0] + nn[0] * 0.05, F + 1.75, q[1] + nn[1] * 0.05, Math.atan2(nn[0], nn[1]), SIGN_EM);
      out.signs++;
    }
    out.tris = 0;
    return { st, F };
  }

  // ------------------- עמודי הפלדה -------------------
  function pylon(p, k) {
    const g = env.geo(p.x, p.z, 'walls');
    const y0 = p.ground - 0.7, yT = p.top, Hh = yT - p.ground;
    // כיוון הקו בעמוד
    const o = plan.ropeAt(p.S, 0, {}), o2 = plan.sampleLine(p.S, {});
    const dx = o2.dx, dz = o2.dz, nx = o2.nx, nz = o2.nz; // dx,dz — לאורך הקו · nx,nz — לרוחב
    const L = (a, b, y) => [p.x + dx * a + nx * b, y, p.z + dz * a + nz * b];
    const bw = Math.min(5.0, Math.max(2.3, 0.115 * Hh + 1.5));
    const tw = 0.62;
    const levels = Math.max(3, Math.round(Hh / 6));
    const yAt = (i) => p.ground + ((Hh - 3.2) * i) / levels;
    const wAt = (i) => bw + (tw - bw) * (i / levels);
    const colr = Hh > 25 ? CC.red : CC.steel; // החלק העליון בגבוהים — אדום־לבן
    const painted = (i) => (Hh > 25 && i >= levels - 2 ? (i === levels - 1 ? CC.white : CC.red) : CC.steel);
    // יסוד
    g.box(p.x, y0, p.z, bw * 2 + 1.4, bw * 2 + 1.4, 1.1, Math.atan2(dz, dx), CC.concD, PL, { topCol: CC.conc, topPar: [K.CONCRETE, 0, 3, 0] });
    for (let i = 0; i < levels; i++) {
      const w0 = wAt(i), w1 = wAt(i + 1), ya = yAt(i), yb = yAt(i + 1), cl = painted(i);
      for (const sa of [-1, 1]) for (const sb of [-1, 1]) g.beam(...L(sa * w0, sb * w0 * 0.85, ya), ...L(sa * w1, sb * w1 * 0.85, yb), 0.3 - 0.02 * i, cl, PL);
      // מסגרת אופקית
      for (const sa of [-1, 1]) g.beam(...L(sa * w1, -w1 * 0.85, yb), ...L(sa * w1, w1 * 0.85, yb), 0.14, cl, PL);
      for (const sb of [-1, 1]) g.beam(...L(-w1, sb * w1 * 0.85, yb), ...L(w1, sb * w1 * 0.85, yb), 0.14, cl, PL);
      // אלכסונים בארבע הפאות
      const flip = i % 2 ? 1 : -1;
      for (const sa of [-1, 1]) g.beam(...L(sa * w0, -w0 * 0.85 * flip, ya), ...L(sa * w1, w1 * 0.85 * flip, yb), 0.1, cl, PL);
      for (const sb of [-1, 1]) g.beam(...L(-w0 * flip, sb * w0 * 0.85, ya), ...L(w1 * flip, sb * w1 * 0.85, yb), 0.1, cl, PL);
    }
    // הראש: קורה לרוחב, תמיכות ושני "רכבות גלגלות" שהכבלים נשענים עליהן
    const yh = yT - 1.2, half = C.gauge / 2 + 1.0;
    g.beam(...L(0, -half, yh), ...L(0, half, yh), 0.5, CC.steel, PL);
    for (const s of [-1, 1]) {
      g.beam(...L(0, s * 0.55, yAt(levels)), ...L(0, s * half, yh - 0.1), 0.2, CC.steel, PL);
      const c = L(0, s * (C.gauge / 2), yT - 0.5);
      g.box(c[0], c[1] - 0.45, c[2], 2.4, 0.95, 0.8, Math.atan2(dz, dx), CC.dark, PL, { topCol: CC.steelL, topPar: PL });
      g.box(c[0], c[1] - 0.15, c[2], 0.35, 0.2, 0.5, Math.atan2(dz, dx), CC.steelL, PL);
    }
    g.box(...L(0, 0, yAt(levels)).map((v, i) => (i === 1 ? v - 0.1 : v)), 1.6, 1.4, 0.2, Math.atan2(dz, dx), CC.dark, PL); // משטח שירות
    // אורות בלילה: ענבר בכל עמוד (קצות הקורה), ואזהרה אדומה בעמודים הגבוהים (למעלה)
    if (Hh <= 22) for (const s of [-1, 1]) { const c = L(0, s * half, yh + 0.35); g.box(c[0], c[1], c[2], 0.34, 0.34, 0.34, 0, CC.amber, LAMP); }
    if (Hh > 22) {
      for (const s of [-1, 1]) { const c = L(0, s * half, yh + 0.5); g.box(c[0], c[1], c[2], 0.4, 0.4, 0.4, 0, CC.lampR, LAMP); }
      const c = L(0, 0, yT + 0.7); g.cyl(c[0], c[1] - 0.7, c[2], 0.05, 0.05, 1.5, 6, CC.dark, PL); g.box(c[0], c[1] + 0.8, c[2], 0.5, 0.5, 0.5, 0, CC.lampR, LAMP);
    }
    // התנגשות: בסיס העמוד (פינות)
    const r = bw + 0.6, ring = [L(-r, -r, 0), L(r, -r, 0), L(r, r, 0), L(-r, r, 0)].map((q) => [q[0], q[2]]);
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
    addCol(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), y0, p.ground + Math.min(9, Hh * 0.5), 'cablecar-pylon-' + k, ring);
    out.pylons++;
  }

  // ------------------- התצפית בראש ההר: מעקה, משקפות, ספסלים, חניה -------------------
  function lookout() {
    const pl = (world.areas || []).find((a) => a.id === 'lookout');
    if (!pl) return;
    let cx = 0, cz = 0; for (const q of pl.poly) { cx += q[0]; cz += q[1]; } cx /= pl.poly.length; cz /= pl.poly.length;
    const g = env.geo(cx, cz, 'walls');
    const R = 24.6;
    const base = Math.atan2(plan.u[1], plan.u[0]); // לכיוון העיר
    const a0 = base - 1.15, a1 = base + 1.15, n = 26;
    const pt = (t, r = R) => { const a = a0 + (a1 - a0) * t; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
    // מעקה קשת (עם פתח של 4 מ' בכל קצה לאורך הקשת) — עמודים וצינורות
    for (let i = 0; i <= n; i++) {
      const [x, z] = pt(i / n), y = H(x, z);
      g.cyl(x, y, z, 0.06, 0.06, 1.15, 6, CC.steelL, PL);
      if (i < n) {
        const [x2, z2] = pt((i + 1) / n), y2 = H(x2, z2);
        g.beam(x, y + 1.12, z, x2, y2 + 1.12, z2, 0.08, CC.steelL, PL);
        g.beam(x, y + 0.6, z, x2, y2 + 0.6, z2, 0.05, CC.steelL, PL);
        const xs = [x, x2], zs = [z, z2];
        addCol(Math.min(...xs) - 0.12, Math.max(...xs) + 0.12, Math.min(...zs) - 0.12, Math.max(...zs) + 0.12, Math.min(y, y2) - 0.3, Math.max(y, y2) + 1.3, 'cablecar-lookout-rail', null);
      }
    }
    // משקפות (3): עמוד + גוף + צינור מופנה אל העיר
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, z] = pt(t, R - 1.2), y = H(x, z), ang = base;
      g.cyl(x, y, z, 0.14, 0.1, 1.45, 8, CC.dark, PL);
      g.box(x, y + 1.35, z, 0.55, 0.3, 0.3, ang, CC.red, PL);
      g.beam(x - Math.cos(ang) * 0.1, y + 1.5, z - Math.sin(ang) * 0.1, x + Math.cos(ang) * 0.55, y + 1.46, z + Math.sin(ang) * 0.55, 0.13, CC.dark, PL);
      addCol(x - 0.4, x + 0.4, z - 0.4, z + 0.4, y - 0.2, y + 1.7, 'cablecar-scope', null);
    }
    // ספסלים (3) מאחורי המשקפות, פונים אל העיר
    for (const t of [0.12, 0.5, 0.88]) {
      const [x, z] = pt(t, R - 4.2), y = H(x, z), ang = base + Math.PI / 2; // אורך הספסל ניצב לכיוון הנוף
      g.box(x, y + 0.42, z, 1.8, 0.45, 0.08, ang, CC.wood, PL);
      const bx = Math.cos(base) * -0.2, bz = Math.sin(base) * -0.2;
      g.box(x + bx, y + 0.78, z + bz, 1.8, 0.08, 0.5, ang, CC.wood, PL);
      addCol(x - 1, x + 1, z - 1, z + 1, y - 0.2, y + 0.95, 'cablecar-bench', null);
    }
    // שלט התצפית
    const sx = cx + Math.cos(base) * (R - 7), sz = cz + Math.sin(base) * (R - 7), sy = H(sx, sz);
    g.cyl(sx - 1.0, sy, sz, 0.07, 0.07, 2.0, 6, CC.dark, PL); g.cyl(sx + 1.0, sy, sz, 0.07, 0.07, 2.0, 6, CC.dark, PL);
    const lookPlate = board.cell(1024, 360, (x2, w, h) => {
      x2.fillStyle = '#10342f'; x2.fillRect(0, 0, w, h);
      x2.strokeStyle = '#F2D28E'; x2.lineWidth = 8; x2.strokeRect(10, 10, w - 20, h - 20);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
      x2.font = `900 104px ${FONT}`; x2.fillStyle = '#FFF4DA'; x2.fillText('התצפית בגבעות', w / 2, 90);
      x2.font = `700 56px ${FONT}`; x2.fillStyle = '#F2D28E'; x2.fillText('גובה ' + Math.round(sy) + ' מ\' מעל פני הים', w / 2, 190);
      x2.font = `600 48px ${FONT}`; x2.fillStyle = '#E6EEE9'; x2.fillText('כל העיר לרגליכם — מרכז העסקים, הנהר והנמל', w / 2, 270);
    });
    board.add(lookPlate, new THREE.PlaneGeometry(2.6, 0.91), sx, sy + 1.6, sz, Math.atan2(-Math.cos(base), -Math.sin(base)) + Math.PI, SIGN_EM);
    out.signs++;
  }

  function parking() {
    // חניה קטנה (8 מקומות) מדרום לכיכר. המשטח יושב על המדרון בשיפוע הקרקע (קודם — לוח ישר, גבוה עד 9 מ' בקצה), ולכן נוסעים בו על
    // הקרקע עצמה, בלי סיפון; כניסה רחבה מקצה הדרך המפותלת (hills_road_top) עולה על המדרכה ויורדת אליו, כמו כל כניסה לרכב
    const road = world.poi.find((q) => q.id === 'hills_road_top');
    if (!road) return;
    const x0 = 3430, x1 = 3464, z0 = 583.5, z1 = 594.5, NX = 16, NZ = 5, AS = [K.ASPHALT, 0, 3, 0], colr = col('#5a5752');
    const g = env.geo((x0 + x1) / 2, 589, 'ground'), m = env.geo((x0 + x1) / 2, 589, 'marks'), w = env.geo((x0 + x1) / 2, 589, 'walls');
    const Y = (p, e) => [p[0], H(p[0], p[1]) + 0.12 + e, p[1]];
    const at = (i, j) => [x0 + ((x1 - x0) * i) / NX, z0 + ((z1 - z0) * j) / NZ];
    const quad = (a, b, c, d) => face(g, a, b, c, d, colr, AS, [0, 1, 0]);
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) quad(Y(at(i, j), 0), Y(at(i + 1, j), 0), Y(at(i + 1, j + 1), 0), Y(at(i, j + 1), 0));
    // הכניסה: מהאספלט של הקצה העגול (רדיוס 5.5, ואחריו מדרכה של 1.6 מ' בגובה השפה הפנימית שלה), מעל המדרכה, ואל הצלע המערבית
    const arc = (r, j) => { const a = 0.14 + (0.94 * j) / NZ; return [road.x + Math.cos(a) * r, road.z + Math.sin(a) * r]; };
    const mix = (j, t) => { const p = arc(7.3, j), q = at(0, j); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const walk = (r, j) => { const p = arc(r, j); return [p[0], Math.max(H(p[0], p[1]), H(...arc(5.5, j))) + 0.29, p[1]]; };
    const rows = [(j) => Y(arc(4.6, j), 0), (j) => walk(5.4, j), (j) => walk(7.3, j), (j) => Y(mix(j, 0.35), 0), (j) => Y(mix(j, 0.68), 0), (j) => Y(at(0, j), 0)];
    for (let r = 0; r + 1 < rows.length; r++) for (let j = 0; j < NZ; j++) quad(rows[r](j), rows[r + 1](j), rows[r + 1](j + 1), rows[r](j + 1));
    // אבן שפה מסביב: מהמדרכה, לאורך הצפון, המזרח והדרום, וחזרה אל המדרכה
    const edge = [mix(0, 0.1), mix(0, 0.5)]; for (let i = 0; i <= NX; i += 2) edge.push(at(i, 0)); edge.push(at(NX, 2.5)); for (let i = NX; i >= 0; i -= 2) edge.push(at(i, NZ)); edge.push(mix(NZ, 0.5), mix(NZ, 0.1));
    for (let i = 0; i + 1 < edge.length; i++) { const a = Y(edge[i], -0.02), b = Y(edge[i + 1], -0.02); w.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.26, CC.concTop, PL); }
    // הסימון: קו לאורך החניה, ו-9 קווים בין המקומות
    const line = (ax, az, bx, bz, hx, hz) => { const n = 4, P = (t, s) => Y([ax + (bx - ax) * t + hx * s, az + (bz - az) * t + hz * s], 0.02); for (let i = 0; i < n; i++) face(m, P(i / n, -1), P((i + 1) / n, -1), P((i + 1) / n, 1), P(i / n, 1), CC.white, PL, [0, 1, 0]); };
    for (let i = 0; i <= 8; i++) { const x = x0 + 1 + (i * (x1 - x0 - 2)) / 8; line(x, 589.4, x, z1 - 0.3, 0.07, 0); if (i < 8) line(x, 589.4, x + (x1 - x0 - 2) / 8, 589.4, 0, 0.07); }
    // שלט "חניה" בצד הכניסה, פונה אל מי שבא מהדרך
    const sx = x0 + 0.8, lz = z0 - 0.9, y = H(sx, lz);
    w.cyl(sx, y, lz, 0.06, 0.06, 2.5, 6, CC.dark, PL);
    const pk = board.cell(256, 256, (x2, w, h) => { x2.fillStyle = '#1b4f9c'; x2.fillRect(0, 0, w, h); x2.strokeStyle = '#fff'; x2.lineWidth = 10; x2.strokeRect(10, 10, w - 20, h - 20); x2.fillStyle = '#fff'; x2.font = `900 170px ${FONT}`; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText('P', w / 2, h / 2 + 8); });
    board.add(pk, new THREE.PlaneGeometry(0.9, 0.9), sx + 0.08, y + 2.1, lz, Math.PI / 2, SIGN_EM);
    board.add(pk, new THREE.PlaneGeometry(0.9, 0.9), sx - 0.08, y + 2.1, lz, -Math.PI / 2, SIGN_EM);
    out.signs += 2;
    out.lot = { x0, x1, z0, z1 };
  }

  const res = { top: station(plan.top, 'top'), bottom: station(plan.bottom, 'bottom') };
  plan.pylons.forEach((p, k) => pylon(p, k));
  try { lookout(); } catch (e) { ctx.warn('הרכבל: התצפית — ' + (e && e.message)); }
  try { parking(); } catch (e) { ctx.warn('הרכבל: החניה — ' + (e && (e.stack || e.message))); }
  void res; void mixCol;
  return out;
}
